-- Trusted learning evidence: operator approvals and tenant-scoped professional review.
-- Runtime has no direct table access; evidence is exposed through one read function
-- and quality reviews through one narrow SECURITY DEFINER write function.

CREATE TABLE app.learning_staff_governance_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  policy_version text NOT NULL CHECK (policy_version ~ '^[A-Za-z0-9._:-]{1,80} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160} timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX learning_staff_governance_latest_idx
  ON app.learning_staff_governance_approval_events (event_sequence DESC);

CREATE TABLE app.learning_catalog_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (service_key, catalog_version, approval_version)
);
CREATE INDEX learning_catalog_approval_latest_idx
  ON app.learning_catalog_approval_events (service_key, catalog_version, event_sequence DESC);

CREATE TABLE app.case_learning_quality_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'blocked')),
  review_version text NOT NULL CHECK (review_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  reviewer_user_subject text NOT NULL CHECK (length(reviewer_user_subject) BETWEEN 1 AND 200),
  reviewed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.service_cases (tenant_id, id) ON DELETE CASCADE,
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX case_learning_quality_review_latest_idx
  ON app.case_learning_quality_review_events (tenant_id, case_id, event_sequence DESC);

ALTER TABLE app.learning_staff_governance_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_staff_governance_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_catalog_approval_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_learning_quality_review_events FORCE ROW LEVEL SECURITY;

-- No policies or direct runtime/resolver grants are intentional for all three tables.
CREATE FUNCTION app.reject_learning_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_evidence_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER learning_staff_governance_append_only
  BEFORE UPDATE OR DELETE ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();
CREATE TRIGGER learning_catalog_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_evidence_mutation();

CREATE FUNCTION app.stamp_learning_evidence_operator_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_staff_governance_server_provenance
  BEFORE INSERT ON app.learning_staff_governance_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();
CREATE TRIGGER learning_catalog_approval_server_provenance
  BEFORE INSERT ON app.learning_catalog_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_evidence_operator_provenance();

CREATE FUNCTION app.read_case_learning_evidence(p_tenant_id uuid, p_case_id uuid)
RETURNS TABLE (
  case_created_at timestamptz,
  service_key text,
  schema_version integer,
  catalog_version text,
  salon_record_decision text,
  salon_record_policy_version text,
  salon_record_decided_at timestamptz,
  secondary_learning_decision text,
  secondary_learning_policy_version text,
  secondary_learning_decided_at timestamptz,
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  staff_governance_decision text,
  staff_governance_policy_version text,
  staff_governance_effective_at timestamptz,
  staff_governance_recorded_at timestamptz,
  catalog_approval_decision text,
  catalog_approval_version text,
  catalog_approval_effective_at timestamptz,
  catalog_approval_recorded_at timestamptz,
  quality_review_decision text,
  quality_review_version text,
  quality_reviewed_at timestamptz,
  has_photo_references boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    service_case.created_at,
    service_case.service_key,
    service_case.schema_version,
    nullif(service_case.planned_snapshot ->> 'catalogVersion', ''),
    salon_record.decision,
    salon_record.policy_version,
    salon_record.decided_at,
    secondary_learning.decision,
    secondary_learning.policy_version,
    secondary_learning.decided_at,
    participation.decision,
    participation.agreement_version,
    participation.decided_at,
    jurisdiction.jurisdiction_code,
    jurisdiction.recorded_at,
    jurisdiction_approval.decision,
    jurisdiction_approval.approval_version,
    jurisdiction_approval.effective_at,
    jurisdiction_approval.recorded_at,
    staff_governance.decision,
    staff_governance.policy_version,
    staff_governance.effective_at,
    staff_governance.recorded_at,
    catalog_approval.decision,
    catalog_approval.approval_version,
    catalog_approval.effective_at,
    catalog_approval.recorded_at,
    quality_review.decision,
    quality_review.review_version,
    quality_review.reviewed_at,
    CASE
      WHEN jsonb_typeof(service_case.observed_result -> 'photoReferences') = 'array'
        THEN jsonb_array_length(service_case.observed_result -> 'photoReferences') > 0
      ELSE false
    END
  FROM app.service_cases AS service_case
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'salon_record'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS salon_record ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.decided_at
    FROM app.case_consent_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
      AND event.scope = 'secondary_learning'
    ORDER BY event.recorded_at DESC, event.id DESC
    LIMIT 1
  ) AS secondary_learning ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS participation ON true
  LEFT JOIN LATERAL (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = jurisdiction.jurisdiction_code
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS jurisdiction_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.policy_version, event.effective_at, event.recorded_at
    FROM app.learning_staff_governance_approval_events AS event
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS staff_governance ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at
    FROM app.learning_catalog_approval_events AS event
    WHERE event.service_key = service_case.service_key
      AND event.catalog_version = nullif(service_case.planned_snapshot ->> 'catalogVersion', '')
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS catalog_approval ON true
  LEFT JOIN LATERAL (
    SELECT event.decision, event.review_version, event.reviewed_at
    FROM app.case_learning_quality_review_events AS event
    WHERE event.tenant_id = p_tenant_id AND event.case_id = p_case_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ) AS quality_review ON true
  WHERE service_case.tenant_id = p_tenant_id
    AND service_case.id = p_case_id
  LIMIT 1;
END;
$function$;

CREATE FUNCTION app.record_case_learning_quality_review(
  p_tenant_id uuid,
  p_case_id uuid,
  p_decision text,
  p_review_version text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'blocked')
     OR p_review_version IS NULL
     OR p_review_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_quality_review_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin', 'colorist')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.service_cases AS service_case
    WHERE service_case.tenant_id = p_tenant_id
      AND service_case.id = p_case_id
      AND jsonb_typeof(service_case.observed_result) = 'object'
      AND service_case.observed_result <> '{}'::jsonb
      AND jsonb_typeof(service_case.observed_result -> 'observedAt') = 'string'
      AND pg_input_is_valid(service_case.observed_result ->> 'observedAt', 'timestamptz')
      AND (service_case.observed_result ->> 'observedAt')::timestamptz <= clock_timestamp()
  ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-quality:' || p_case_id::text, 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.case_learning_quality_review_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.case_learning_quality_review_events (
    tenant_id, case_id, decision, review_version, reviewer_user_subject,
    reviewed_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_case_id, p_decision, p_review_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'case.learning_quality_review.recorded', 'service_case',
    p_case_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_evidence_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_evidence_operator_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_case_learning_evidence(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_case_learning_evidence(uuid, uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.learning_staff_governance_approval_events IS
  'Operator-managed, append-only global staff governance policy approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.learning_catalog_approval_events IS
  'Operator-managed, append-only exact service/catalog-version approvals. No application role can read or write this table directly.';
COMMENT ON TABLE app.case_learning_quality_review_events IS
  'Tenant-scoped professional quality reviews are immutable to runtime roles and cascade with explicit parent-case retention deletion; reviewer identity is server-derived.';
COMMENT ON FUNCTION app.read_case_learning_evidence(uuid, uuid) IS
  'Returns minimal current consent and trusted learning governance evidence for one case after active tenant membership verification.';
COMMENT ON FUNCTION app.record_case_learning_quality_review(uuid, uuid, text, text, text, text) IS
  'Records an idempotent post-outcome professional quality review by an active owner, admin, or colorist using transaction-local verified identity.';
