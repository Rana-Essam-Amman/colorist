-- Trusted, idempotent one-case/one-contribution ingestion.
-- The API runtime receives one narrow SECURITY DEFINER capability only.
-- Revocation triggers withdraw existing contributions in the same transaction
-- as the consent/governance event that invalidates them.

ALTER TABLE learning.contributions
  DROP CONSTRAINT contributions_evenness_check,
  ALTER COLUMN target_level_band DROP NOT NULL,
  ALTER COLUMN evenness DROP NOT NULL,
  ADD CONSTRAINT contributions_evenness_check
    CHECK (evenness IS NULL OR evenness IN ('even', 'slightlyUneven', 'uneven', 'notAssessed')),
  ADD COLUMN starting_level_band_label text
    CHECK (starting_level_band_label IS NULL OR starting_level_band_label IN ('1-3', '4-6', '7-9', '10-12')),
  ADD COLUMN observed_month text
    CHECK (observed_month IS NULL OR observed_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  ADD COLUMN target_result text
    CHECK (target_result IS NULL OR target_result IN ('metTarget', 'partiallyMetTarget', 'missedTarget', 'notAssessed'));

CREATE INDEX learning_contributions_governed_cohort_idx
  ON learning.contributions
  (jurisdiction_code, service_key, catalog_version, starting_level_band_label, observed_month);

ALTER TABLE audit.ingestion_receipts
  ADD COLUMN request_fingerprint text
    CHECK (request_fingerprint IS NULL OR request_fingerprint ~ '^[0-9a-f]{64}$'),
  ADD COLUMN withdrawn_at timestamptz,
  ADD COLUMN withdrawal_reason text
    CHECK (withdrawal_reason IS NULL OR withdrawal_reason IN (
      'client_consent_changed', 'salon_participation_changed',
      'tenant_jurisdiction_changed', 'jurisdiction_approval_changed',
      'staff_governance_changed', 'catalog_approval_changed',
      'quality_review_blocked'
    )),
  ADD CONSTRAINT ingestion_receipts_withdrawal_pair
    CHECK ((withdrawn_at IS NULL) = (withdrawal_reason IS NULL));

CREATE UNIQUE INDEX ingestion_receipts_one_per_case
  ON audit.ingestion_receipts (tenant_id, case_id);

CREATE FUNCTION app.withdraw_case_learning_contribution(
  p_tenant_id uuid,
  p_case_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  UPDATE audit.ingestion_receipts
  SET withdrawn_at = clock_timestamp(), withdrawal_reason = p_reason
  WHERE tenant_id = p_tenant_id AND case_id = p_case_id
    AND result = 'accepted' AND withdrawn_at IS NULL;

  DELETE FROM learning.contributions AS contribution
  USING audit.ingestion_receipts AS receipt
  WHERE receipt.tenant_id = p_tenant_id
    AND receipt.case_id = p_case_id
    AND receipt.contribution_id = contribution.id;
END;
$function$;

CREATE FUNCTION app.withdraw_old_tenant_learning_contributions(
  p_tenant_id uuid,
  p_before timestamptz,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  UPDATE audit.ingestion_receipts AS receipt
  SET withdrawn_at = clock_timestamp(), withdrawal_reason = p_reason
  FROM app.service_cases AS service_case
  WHERE receipt.tenant_id = p_tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.tenant_id = p_tenant_id
    AND service_case.created_at < p_before
    AND receipt.result = 'accepted'
    AND receipt.withdrawn_at IS NULL;

  DELETE FROM learning.contributions AS contribution
  USING audit.ingestion_receipts AS receipt,
        app.service_cases AS service_case
  WHERE receipt.tenant_id = p_tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.tenant_id = p_tenant_id
    AND service_case.created_at < p_before
    AND receipt.contribution_id = contribution.id;
END;
$function$;

CREATE FUNCTION app.withdraw_old_cohort_learning_contributions(
  p_service_key text,
  p_catalog_version text,
  p_before timestamptz,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  UPDATE audit.ingestion_receipts AS receipt
  SET withdrawn_at = clock_timestamp(), withdrawal_reason = p_reason
  FROM app.service_cases AS service_case
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.service_key = p_service_key
    AND service_case.catalog_version = p_catalog_version
    AND service_case.created_at < p_before
    AND receipt.result = 'accepted'
    AND receipt.withdrawn_at IS NULL;

  DELETE FROM learning.contributions AS contribution
  USING audit.ingestion_receipts AS receipt,
        app.service_cases AS service_case
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.service_key = p_service_key
    AND service_case.catalog_version = p_catalog_version
    AND service_case.created_at < p_before
    AND receipt.contribution_id = contribution.id;
END;
$function$;

CREATE FUNCTION app.withdraw_case_learning_on_consent_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_created_at timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  IF NEW.scope NOT IN ('salon_record', 'secondary_learning') THEN
    RETURN NEW;
  END IF;

  SELECT created_at INTO v_created_at
  FROM app.service_cases
  WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF NEW.decision <> 'granted' OR NEW.decided_at > v_created_at THEN
    PERFORM app.withdraw_case_learning_contribution(
      NEW.tenant_id, NEW.case_id, 'client_consent_changed'
    );
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER case_consent_learning_withdrawal
  AFTER INSERT ON app.case_consent_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_case_learning_on_consent_change();

CREATE FUNCTION app.withdraw_tenant_learning_on_participation_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  PERFORM app.withdraw_old_tenant_learning_contributions(
    NEW.tenant_id, NEW.decided_at, 'salon_participation_changed'
  );
  RETURN NEW;
END;
$function$;

CREATE TRIGGER tenant_participation_learning_withdrawal
  AFTER INSERT ON app.tenant_learning_participation_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_tenant_learning_on_participation_change();

CREATE FUNCTION app.withdraw_tenant_learning_on_jurisdiction_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  PERFORM app.withdraw_old_tenant_learning_contributions(
    NEW.tenant_id, NEW.recorded_at, 'tenant_jurisdiction_changed'
  );
  RETURN NEW;
END;
$function$;

CREATE TRIGGER tenant_jurisdiction_learning_withdrawal
  AFTER INSERT ON app.tenant_jurisdiction_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_tenant_learning_on_jurisdiction_change();

CREATE FUNCTION app.withdraw_learning_on_jurisdiction_approval_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  UPDATE audit.ingestion_receipts AS receipt
  SET withdrawn_at = clock_timestamp(), withdrawal_reason = 'jurisdiction_approval_changed'
  FROM app.service_cases AS service_case
  JOIN LATERAL (
    SELECT event.jurisdiction_code
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = service_case.tenant_id
    ORDER BY event.event_sequence DESC LIMIT 1
  ) AS jurisdiction ON jurisdiction.jurisdiction_code = NEW.jurisdiction_code
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.created_at < GREATEST(NEW.effective_at, NEW.recorded_at)
    AND receipt.result = 'accepted' AND receipt.withdrawn_at IS NULL;

  DELETE FROM learning.contributions AS contribution
  USING audit.ingestion_receipts AS receipt,
        app.service_cases AS service_case,
        LATERAL (
          SELECT event.jurisdiction_code
          FROM app.tenant_jurisdiction_events AS event
          WHERE event.tenant_id = service_case.tenant_id
          ORDER BY event.event_sequence DESC LIMIT 1
        ) AS jurisdiction
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND jurisdiction.jurisdiction_code = NEW.jurisdiction_code
    AND service_case.created_at < GREATEST(NEW.effective_at, NEW.recorded_at)
    AND receipt.contribution_id = contribution.id;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER jurisdiction_approval_learning_withdrawal
  AFTER INSERT ON app.learning_jurisdiction_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_learning_on_jurisdiction_approval_change();

CREATE FUNCTION app.withdraw_learning_on_staff_governance_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  UPDATE audit.ingestion_receipts AS receipt
  SET withdrawn_at = clock_timestamp(), withdrawal_reason = 'staff_governance_changed'
  FROM app.service_cases AS service_case
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.created_at < GREATEST(NEW.effective_at, NEW.recorded_at)
    AND receipt.result = 'accepted' AND receipt.withdrawn_at IS NULL;

  DELETE FROM learning.contributions AS contribution
  USING audit.ingestion_receipts AS receipt, app.service_cases AS service_case
  WHERE receipt.tenant_id = service_case.tenant_id
    AND receipt.case_id = service_case.id
    AND service_case.created_at < GREATEST(NEW.effective_at, NEW.recorded_at)
    AND receipt.contribution_id = contribution.id;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER staff_governance_learning_withdrawal
  AFTER INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_learning_on_staff_governance_change();

CREATE FUNCTION app.withdraw_learning_on_catalog_approval_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  PERFORM app.withdraw_old_cohort_learning_contributions(
    NEW.service_key, NEW.catalog_version,
    GREATEST(NEW.effective_at, NEW.recorded_at), 'catalog_approval_changed'
  );
  RETURN NEW;
END;
$function$;

CREATE TRIGGER catalog_approval_learning_withdrawal
  AFTER INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_learning_on_catalog_approval_change();

CREATE FUNCTION app.withdraw_case_learning_on_quality_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_observed_at timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));
  SELECT CASE
    WHEN pg_input_is_valid(observed_result ->> 'observedAt', 'timestamptz')
      THEN (observed_result ->> 'observedAt')::timestamptz
    ELSE NULL
  END INTO v_observed_at
  FROM app.service_cases
  WHERE tenant_id = NEW.tenant_id AND id = NEW.case_id;

  IF NEW.decision <> 'approved' OR v_observed_at IS NULL OR NEW.reviewed_at < v_observed_at THEN
    PERFORM app.withdraw_case_learning_contribution(
      NEW.tenant_id, NEW.case_id, 'quality_review_blocked'
    );
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER case_quality_review_learning_withdrawal
  AFTER INSERT ON app.case_learning_quality_review_events
  FOR EACH ROW EXECUTE FUNCTION app.withdraw_case_learning_on_quality_change();

CREATE FUNCTION app.ingest_case_learning_contribution(
  p_tenant_id uuid,
  p_case_id uuid,
  p_candidate jsonb,
  p_idempotency_key_hash text,
  p_request_fingerprint text,
  p_policy_version text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_case app.service_cases%ROWTYPE;
  v_contribution_id uuid := gen_random_uuid();
  v_existing_fingerprint text;
  v_existing_result text;
  v_existing_withdrawn_at timestamptz;
  v_salon_decision text;
  v_salon_decided_at timestamptz;
  v_learning_decision text;
  v_learning_decided_at timestamptz;
  v_participation_decision text;
  v_participation_decided_at timestamptz;
  v_jurisdiction_code text;
  v_jurisdiction_declared_at timestamptz;
  v_jurisdiction_approval text;
  v_jurisdiction_effective_at timestamptz;
  v_jurisdiction_recorded_at timestamptz;
  v_staff_decision text;
  v_staff_effective_at timestamptz;
  v_staff_recorded_at timestamptz;
  v_catalog_decision text;
  v_catalog_effective_at timestamptz;
  v_catalog_recorded_at timestamptz;
  v_quality_decision text;
  v_quality_reviewed_at timestamptz;
  v_observed_at timestamptz;
  v_starting_band text;
  v_starting_zone_count integer;
  v_starting_valid_count integer;
  v_starting_band_count integer;
  v_actual_zone_count integer;
  v_observed_zone_count integer;
  v_observed_distinct_zone_count integer;
  v_evenness_distinct_count integer;
  v_evenness_value text;
  v_evenness text;
  v_candidate_valid boolean := false;
  v_pre_quality_eligible boolean := false;
  v_eligible boolean := false;
  v_rejection_code text := 'trusted_eligibility_not_met';
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1 FROM app.tenant_memberships AS membership
       JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF p_idempotency_key_hash IS NULL OR p_idempotency_key_hash !~ '^[0-9a-f]{64}$'
     OR p_request_fingerprint IS NULL OR p_request_fingerprint !~ '^[0-9a-f]{64}$'
     OR p_policy_version IS NULL OR p_policy_version !~ '^[A-Za-z0-9._:-]{1,80}$' THEN
    RAISE EXCEPTION 'invalid_learning_ingestion_request' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0));

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-ingestion:' || p_case_id::text, 0)
  );

  -- Take KEY SHARE before the governance lock. Consent and quality-review
  -- inserts acquire the same compatible FK key-share lock before their triggers
  -- wait on governance. Retention deletion takes FOR UPDATE without governance,
  -- so it waits for ingestion (or makes this read return no row) without a
  -- lock-order inversion.
  SELECT * INTO v_case
  FROM app.service_cases
  WHERE tenant_id = p_tenant_id AND id = p_case_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  SELECT request_fingerprint, result, withdrawn_at
    INTO v_existing_fingerprint, v_existing_result, v_existing_withdrawn_at
  FROM audit.ingestion_receipts
  WHERE tenant_id = p_tenant_id AND idempotency_key = p_idempotency_key_hash;

  IF FOUND THEN
    IF v_existing_fingerprint <> p_request_fingerprint THEN
      RETURN 'conflict';
    END IF;
    IF v_existing_result = 'accepted' AND v_existing_withdrawn_at IS NOT NULL THEN
      RETURN 'replayed_withdrawn';
    END IF;
    RETURN CASE WHEN v_existing_result = 'accepted'
      THEN 'replayed_accepted' ELSE 'replayed_withheld' END;
  END IF;

  IF EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id
  ) THEN
    RETURN 'already_processed';
  END IF;

  SELECT decision, decided_at INTO v_salon_decision, v_salon_decided_at
  FROM app.case_consent_events
  WHERE tenant_id = p_tenant_id AND case_id = p_case_id AND scope = 'salon_record'
  ORDER BY recorded_at DESC, id DESC LIMIT 1;

  SELECT decision, decided_at INTO v_learning_decision, v_learning_decided_at
  FROM app.case_consent_events
  WHERE tenant_id = p_tenant_id AND case_id = p_case_id AND scope = 'secondary_learning'
  ORDER BY recorded_at DESC, id DESC LIMIT 1;

  SELECT decision, decided_at INTO v_participation_decision, v_participation_decided_at
  FROM app.tenant_learning_participation_events
  WHERE tenant_id = p_tenant_id ORDER BY event_sequence DESC LIMIT 1;

  SELECT jurisdiction_code, recorded_at INTO v_jurisdiction_code, v_jurisdiction_declared_at
  FROM app.tenant_jurisdiction_events
  WHERE tenant_id = p_tenant_id
  ORDER BY event_sequence DESC LIMIT 1;

  SELECT decision, effective_at, recorded_at
    INTO v_jurisdiction_approval, v_jurisdiction_effective_at, v_jurisdiction_recorded_at
  FROM app.learning_jurisdiction_approval_events
  WHERE jurisdiction_code = v_jurisdiction_code
  ORDER BY event_sequence DESC LIMIT 1;

  SELECT decision, effective_at, recorded_at
    INTO v_staff_decision, v_staff_effective_at, v_staff_recorded_at
  FROM app.learning_staff_governance_approval_events
  ORDER BY event_sequence DESC LIMIT 1;

  SELECT decision, effective_at, recorded_at
    INTO v_catalog_decision, v_catalog_effective_at, v_catalog_recorded_at
  FROM app.learning_catalog_approval_events
  WHERE service_key = v_case.service_key AND catalog_version = v_case.catalog_version
  ORDER BY event_sequence DESC LIMIT 1;

  SELECT decision, reviewed_at INTO v_quality_decision, v_quality_reviewed_at
  FROM app.case_learning_quality_review_events
  WHERE tenant_id = p_tenant_id AND case_id = p_case_id
  ORDER BY event_sequence DESC LIMIT 1;

  IF pg_input_is_valid(v_case.observed_result ->> 'observedAt', 'timestamptz') THEN
    v_observed_at := (v_case.observed_result ->> 'observedAt')::timestamptz;
  END IF;

  SELECT count(*) INTO v_actual_zone_count
  FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(v_case.actual_work -> 'zones') = 'array'
      THEN v_case.actual_work -> 'zones' ELSE '[]'::jsonb END
  ) AS actual(zone);

  SELECT count(*), count(*) FILTER (WHERE level_value BETWEEN 1 AND 12),
         count(DISTINCT CASE
           WHEN level_value BETWEEN 1 AND 3 THEN '1-3'
           WHEN level_value BETWEEN 4 AND 6 THEN '4-6'
           WHEN level_value BETWEEN 7 AND 9 THEN '7-9'
           WHEN level_value BETWEEN 10 AND 12 THEN '10-12'
           ELSE NULL END),
         min(CASE
           WHEN level_value BETWEEN 1 AND 3 THEN '1-3'
           WHEN level_value BETWEEN 4 AND 6 THEN '4-6'
           WHEN level_value BETWEEN 7 AND 9 THEN '7-9'
           WHEN level_value BETWEEN 10 AND 12 THEN '10-12'
           ELSE NULL END)
    INTO v_starting_zone_count, v_starting_valid_count, v_starting_band_count, v_starting_band
  FROM (
    SELECT COALESCE(
      CASE WHEN pg_input_is_valid(v_case.diagnosis #>> ARRAY['zones', actual.zone ->> 'zone', 'artificialLevel'], 'integer')
        THEN (v_case.diagnosis #>> ARRAY['zones', actual.zone ->> 'zone', 'artificialLevel'])::integer END,
      CASE WHEN pg_input_is_valid(v_case.diagnosis #>> ARRAY['zones', actual.zone ->> 'zone', 'naturalLevel'], 'integer')
        THEN (v_case.diagnosis #>> ARRAY['zones', actual.zone ->> 'zone', 'naturalLevel'])::integer END
    ) AS level_value
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(v_case.actual_work -> 'zones') = 'array'
        THEN v_case.actual_work -> 'zones' ELSE '[]'::jsonb END
    ) AS actual(zone)
  ) AS levels;

  SELECT count(*), count(DISTINCT zone ->> 'zone'),
         count(DISTINCT zone ->> 'evenness'), min(zone ->> 'evenness')
    INTO v_observed_zone_count, v_observed_distinct_zone_count,
         v_evenness_distinct_count, v_evenness_value
  FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(v_case.observed_result -> 'zones') = 'array'
      THEN v_case.observed_result -> 'zones' ELSE '[]'::jsonb END
  ) AS observed(zone);

  IF v_observed_zone_count = v_actual_zone_count
     AND v_observed_zone_count = v_observed_distinct_zone_count
     AND NOT EXISTS (
       SELECT 1
       FROM jsonb_array_elements(
         CASE WHEN jsonb_typeof(v_case.observed_result -> 'zones') = 'array'
           THEN v_case.observed_result -> 'zones' ELSE '[]'::jsonb END
       ) AS observed(zone)
       WHERE NOT EXISTS (
         SELECT 1
         FROM jsonb_array_elements(v_case.actual_work -> 'zones') AS actual(zone)
         WHERE actual.zone ->> 'zone' = observed.zone ->> 'zone'
       )
     ) THEN
    v_evenness := CASE WHEN v_evenness_distinct_count = 1
      THEN v_evenness_value ELSE 'notAssessed' END;
  END IF;

  v_candidate_valid := COALESCE((
    p_candidate IS NOT NULL
    AND jsonb_typeof(p_candidate) = 'object'
    AND CASE WHEN jsonb_typeof(p_candidate) = 'object'
      THEN (SELECT count(*) FROM jsonb_object_keys(p_candidate)) = 7 AND p_candidate ?& ARRAY[
      'jurisdictionCode', 'serviceKey', 'catalogVersion', 'startingLevelBand',
      'observedMonth', 'targetResult', 'evenness'
    ] ELSE false END
    AND p_candidate ->> 'jurisdictionCode' = v_jurisdiction_code
    AND p_candidate ->> 'serviceKey' = v_case.service_key
    AND p_candidate ->> 'catalogVersion' = v_case.catalog_version
    AND p_candidate ->> 'startingLevelBand' = v_starting_band
    AND p_candidate ->> 'observedMonth' =
      CASE WHEN v_observed_at IS NOT NULL
        THEN to_char(v_observed_at AT TIME ZONE 'UTC', 'YYYY-MM') ELSE NULL END
    AND p_candidate ->> 'targetResult' = v_case.observed_result ->> 'professionalAssessment'
    AND p_candidate ->> 'targetResult' IN ('metTarget', 'partiallyMetTarget', 'missedTarget')
    AND ((p_candidate ->> 'evenness') IS NULL OR
      p_candidate ->> 'evenness' IN ('even', 'slightlyUneven', 'uneven', 'notAssessed'))
    AND (p_candidate ->> 'evenness') IS NOT DISTINCT FROM v_evenness
    AND v_actual_zone_count > 0
    AND v_starting_zone_count = v_actual_zone_count
    AND v_starting_valid_count = v_actual_zone_count
    AND v_starting_band_count = 1
    AND v_case.catalog_version IS NOT NULL
    AND v_case.service_key IN (
      'fullColor', 'rootRetouch', 'colorUnification', 'greyCoverage',
      'colorWithHighlights', 'highlightsOnly', 'babylights', 'balayage',
      'partialHighlights', 'fullHighlights', 'lowlights', 'tonerAfterLightening',
      'colorCorrection', 'lightening', 'bleachAndColor', 'repigmentation'
    )
    AND p_candidate ->> 'observedMonth' ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
    AND p_candidate ->> 'startingLevelBand' IN ('1-3', '4-6', '7-9', '10-12')
    AND p_candidate ->> 'jurisdictionCode' ~ '^[A-Z]{2}$'
    AND NOT CASE
      WHEN jsonb_typeof(v_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(v_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  ), false);

  v_pre_quality_eligible := COALESCE(
    v_candidate_valid
    AND v_salon_decision = 'granted' AND v_salon_decided_at <= v_case.created_at
    AND v_learning_decision = 'granted' AND v_learning_decided_at <= v_case.created_at
    AND v_participation_decision = 'granted'
    AND v_participation_decided_at <= v_case.created_at
    AND v_jurisdiction_code IS NOT NULL
    AND v_jurisdiction_declared_at <= v_case.created_at
    AND v_jurisdiction_approval = 'approved'
    AND GREATEST(v_jurisdiction_effective_at, v_jurisdiction_recorded_at) <= v_case.created_at
    AND v_staff_decision = 'approved'
    AND GREATEST(v_staff_effective_at, v_staff_recorded_at) <= v_case.created_at
    AND v_catalog_decision = 'approved'
    AND GREATEST(v_catalog_effective_at, v_catalog_recorded_at) <= v_case.created_at
    AND v_observed_at IS NOT NULL
    AND v_observed_at <= clock_timestamp(),
    false
  );

  v_eligible := COALESCE(
    v_pre_quality_eligible
    AND v_quality_decision = 'approved'
    AND v_quality_reviewed_at >= v_observed_at,
    false
  );

  IF NOT v_eligible AND v_pre_quality_eligible AND v_quality_decision IS NULL THEN
    RETURN 'awaiting_review';
  END IF;

  IF NOT v_eligible THEN
    INSERT INTO audit.ingestion_receipts (
      id, tenant_id, case_id, contribution_id, idempotency_key,
      request_fingerprint, policy_version, result, rejection_code
    ) VALUES (
      gen_random_uuid(), p_tenant_id, p_case_id, NULL, p_idempotency_key_hash,
      p_request_fingerprint, p_policy_version, 'withheld', 'trusted_eligibility_not_met'
    );
    RETURN 'withheld';
  END IF;

  INSERT INTO learning.contributions (
    id, jurisdiction_code, service_key, catalog_version,
    starting_level_band, starting_level_band_label, target_level_band,
    evenness, quality_band, contribution_version, observed_month, target_result,
    created_at
  ) VALUES (
    v_contribution_id, v_jurisdiction_code, v_case.service_key, v_case.catalog_version,
    CASE v_starting_band WHEN '1-3' THEN 1 WHEN '4-6' THEN 4
      WHEN '7-9' THEN 7 ELSE 10 END,
    v_starting_band, NULL,
    v_evenness, 'accepted', 1,
    p_candidate ->> 'observedMonth', p_candidate ->> 'targetResult',
    date_trunc('month', v_observed_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
  );

  INSERT INTO audit.ingestion_receipts (
    id, tenant_id, case_id, contribution_id, idempotency_key,
    request_fingerprint, policy_version, result, rejection_code
  ) VALUES (
    gen_random_uuid(), p_tenant_id, p_case_id, v_contribution_id, p_idempotency_key_hash,
    p_request_fingerprint, p_policy_version, 'accepted', NULL
  );

  RETURN 'accepted';
END;
$function$;

REVOKE ALL ON FUNCTION app.withdraw_case_learning_contribution(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_old_tenant_learning_contributions(uuid, timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_old_cohort_learning_contributions(text, text, timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_case_learning_on_consent_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_tenant_learning_on_participation_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_tenant_learning_on_jurisdiction_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_learning_on_jurisdiction_approval_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_learning_on_staff_governance_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_learning_on_catalog_approval_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.withdraw_case_learning_on_quality_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.ingest_case_learning_contribution(uuid, uuid, jsonb, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.ingest_case_learning_contribution(uuid, uuid, jsonb, text, text, text)
  TO colorist_api_runtime;

COMMENT ON FUNCTION app.ingest_case_learning_contribution(uuid, uuid, jsonb, text, text, text) IS
  'Atomically records one minimized contribution per tenant case after rechecking current database evidence. The only caller-controlled inputs are tenant/case scope, an idempotency hash, and a server-built minimized candidate; no browser-supplied authorization is accepted.';
COMMENT ON COLUMN audit.ingestion_receipts.withdrawn_at IS
  'Server-stamped time when a later consent/governance/quality event invalidated an accepted contribution; the receipt remains as an audit record.';
COMMENT ON COLUMN audit.ingestion_receipts.withdrawal_reason IS
  'Stable non-identifying reason why an accepted contribution was withdrawn.';

COMMENT ON COLUMN learning.contributions.created_at IS
  'UTC month bucket derived from observed_month; intentionally not an exact ingestion or service timestamp.';
