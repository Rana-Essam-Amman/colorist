-- Regression checks for trusted learning ingestion and automatic withdrawal.
-- Run after migrations 0001-0008 on disposable PostgreSQL 17. All fixtures roll back.

BEGIN;

INSERT INTO app.tenants (id, name)
VALUES ('81111111-1111-4111-8111-111111111111', 'Ingestion Test Salon');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status)
VALUES
  ('81111111-1111-4111-8111-111111111111', 'ingestion-owner', 'owner', 'active'),
  ('81111111-1111-4111-8111-111111111111', 'ingestion-colorist', 'colorist', 'active'),
  ('81111111-1111-4111-8111-111111111111', 'ingestion-viewer', 'viewer', 'active');

-- Operator approvals are recorded before the case; database triggers stamp recorded_at.
INSERT INTO app.learning_jurisdiction_approval_events (
  jurisdiction_code, decision, approval_version, approval_reference, effective_at
) VALUES (
  'JO', 'approved', 'jo-transfer-v1', 'legal-review:jo-v1', '2026-11-01T00:00:00Z'
);
INSERT INTO app.learning_staff_governance_approval_events (
  decision, policy_version, approval_reference, effective_at
) VALUES (
  'approved', 'staff-policy-v1', 'staff-governance:v1', '2026-11-01T00:00:00Z'
);
INSERT INTO app.learning_catalog_approval_events (
  service_key, catalog_version, decision, approval_version, approval_reference, effective_at
) VALUES (
  'fullColor', 'elgon-catalog-v1', 'approved', 'elgon-approval-v1',
  'catalog-approval:elgon-v1', '2026-11-01T00:00:00Z'
);

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-owner', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
DO $governance$
DECLARE
  participation text;
  jurisdiction text;
BEGIN
  participation := app.record_tenant_learning_participation(
    '81111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v1', 'ingestion-participation-key-0001', repeat('a', 64)
  );
  jurisdiction := app.record_tenant_learning_jurisdiction(
    '81111111-1111-4111-8111-111111111111',
    'JO', 'ingestion-jurisdiction-key-0001', repeat('b', 64)
  );
  IF participation <> 'created' OR jurisdiction <> 'created' THEN
    RAISE EXCEPTION 'tenant governance setup failed: %, %', participation, jurisdiction;
  END IF;
END;
$governance$;

RESET ROLE;
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);

INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version, catalog_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
  idempotency_key, request_fingerprint, created_at
) VALUES (
  '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '81111111-1111-4111-8111-111111111111',
  'pseudonymous-ingestion-case', 'fullColor', 1, 'elgon-catalog-v1',
  '{"zones":{"roots":{"naturalLevel":5,"artificialLevel":null}}}',
  '{"planId":"plan-1","planVersion":"1","diagnosisId":"diagnosis-1","sourceRuleIds":["rule-1"],"zones":["roots"]}',
  '{"recordedAt":"2026-11-29T09:00:00Z","recordedBy":"staff-ref-1","zones":[{"zone":"roots","products":[{"productCode":"ELGON-1","amountGrams":30,"purpose":"actual use"}],"developerLabel":"recorded-label","processingMinutes":30,"applicationOrder":1}]}',
  '{"observedAt":"2026-11-29T10:00:00Z","zones":[{"zone":"roots","observedLevel":6,"evenness":"even","conditionAfterService":"unchanged"}],"clientSatisfaction":"satisfied","professionalAssessment":"metTarget"}',
  'ingestion-colorist', 'ingestion-case-create-key-0001', repeat('c', 64), clock_timestamp()
);

INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key, request_fingerprint
) VALUES
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'salon_record', 'granted',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    'ingestion-salon-consent-0001', repeat('d', 64)
  ),
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'secondary_learning', 'granted',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    'ingestion-learning-consent-0001', repeat('e', 64)
  ),
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'photography', 'denied',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
    'ingestion-photo-consent-0001', repeat('f', 64)
  );

DO $pending$
DECLARE
  result text;
  candidate jsonb := jsonb_build_object(
    'jurisdictionCode', 'JO',
    'serviceKey', 'fullColor',
    'catalogVersion', 'elgon-catalog-v1',
    'startingLevelBand', '4-6',
    'observedMonth', '2026-11',
    'targetResult', 'metTarget',
    'evenness', 'even'
  );
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    candidate, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'awaiting_review' THEN
    RAISE EXCEPTION 'missing quality review must remain retryable, got %', result;
  END IF;
END;
$pending$;

DO $quality$
DECLARE
  result text;
BEGIN
  result := app.record_case_learning_quality_review(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'approved', 'quality-review-v1',
    'ingestion-quality-review-key-0001', repeat('1', 64)
  );
  IF result <> 'created' THEN
    RAISE EXCEPTION 'expected quality review created, got %', result;
  END IF;
END;
$quality$;

DO $ingestion$
DECLARE
  result text;
  candidate jsonb := jsonb_build_object(
    'jurisdictionCode', 'JO',
    'serviceKey', 'fullColor',
    'catalogVersion', 'elgon-catalog-v1',
    'startingLevelBand', '4-6',
    'observedMonth', '2026-11',
    'targetResult', 'metTarget',
    'evenness', 'even'
  );
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    candidate, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'accepted' THEN
    RAISE EXCEPTION 'expected accepted ingestion, got %', result;
  END IF;

  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    candidate, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'replayed_accepted' THEN
    RAISE EXCEPTION 'expected accepted replay, got %', result;
  END IF;

  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    candidate, repeat('2', 64), repeat('4', 64), 'ingestion-policy-v1'
  );
  IF result <> 'conflict' THEN
    RAISE EXCEPTION 'same key with a different fingerprint must conflict, got %', result;
  END IF;

  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    candidate, repeat('4', 64), repeat('5', 64), 'ingestion-policy-v1'
  );
  IF result <> 'already_processed' THEN
    RAISE EXCEPTION 'expected one-case guard, got %', result;
  END IF;
END;
$ingestion$;

-- Missing secondary-learning consent must be withheld, never accepted by SQL NULL semantics.
INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version, catalog_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
  idempotency_key, request_fingerprint, created_at
) VALUES (
  '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '81111111-1111-4111-8111-111111111111',
  'pseudonymous-no-learning-consent', 'fullColor', 1, 'elgon-catalog-v1',
  '{"zones":{"roots":{"naturalLevel":5,"artificialLevel":null}}}',
  '{"planId":"plan-2","planVersion":"1","diagnosisId":"diagnosis-2","sourceRuleIds":["rule-1"],"zones":["roots"]}',
  '{"recordedAt":"2026-11-29T09:00:00Z","recordedBy":"staff-ref-2","zones":[{"zone":"roots","products":[{"productCode":"ELGON-1","amountGrams":30,"purpose":"actual use"}],"developerLabel":"recorded-label","processingMinutes":30,"applicationOrder":1}]}',
  '{"observedAt":"2026-11-29T10:00:00Z","zones":[{"zone":"roots","observedLevel":6,"evenness":"even","conditionAfterService":"unchanged"}],"clientSatisfaction":"satisfied","professionalAssessment":"metTarget"}',
  'ingestion-colorist', 'ingestion-case-create-key-0002', repeat('7', 64), clock_timestamp()
);

INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key, request_fingerprint
) VALUES (
  gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
  '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'salon_record', 'granted',
  'consent-v1', 'ingestion-colorist',
  (SELECT created_at FROM app.service_cases WHERE id = '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  'ingestion-salon-consent-0002', repeat('8', 64)
);

DO $missing_consent$
DECLARE
  result text;
  candidate jsonb := jsonb_build_object(
    'jurisdictionCode', 'JO',
    'serviceKey', 'fullColor',
    'catalogVersion', 'elgon-catalog-v1',
    'startingLevelBand', '4-6',
    'observedMonth', '2026-11',
    'targetResult', 'metTarget',
    'evenness', 'even'
  );
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    candidate, repeat('9', 64), repeat('a', 64), 'ingestion-policy-v1'
  );
  IF result <> 'withheld' THEN
    RAISE EXCEPTION 'missing learning consent must be withheld, got %', result;
  END IF;

  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    candidate, repeat('9', 64), repeat('a', 64), 'ingestion-policy-v1'
  );
  IF result <> 'replayed_withheld' THEN
    RAISE EXCEPTION 'withheld receipt must replay without a contribution, got %', result;
  END IF;
END;
$missing_consent$;

-- A formally reviewed but professionally unassessed outcome is not learning evidence.
INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version, catalog_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
  idempotency_key, request_fingerprint, created_at
) VALUES (
  '8ccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '81111111-1111-4111-8111-111111111111',
  'pseudonymous-unassessed-case', 'fullColor', 1, 'elgon-catalog-v1',
  '{"zones":{"roots":{"naturalLevel":5,"artificialLevel":null}}}',
  '{"planId":"plan-3","planVersion":"1","diagnosisId":"diagnosis-3","sourceRuleIds":["rule-1"],"zones":["roots"]}',
  '{"recordedAt":"2026-11-29T09:00:00Z","recordedBy":"staff-ref-3","zones":[{"zone":"roots","products":[{"productCode":"ELGON-1","amountGrams":30,"purpose":"actual use"}],"developerLabel":"recorded-label","processingMinutes":30,"applicationOrder":1}]}',
  '{"observedAt":"2026-11-29T10:00:00Z","zones":[{"zone":"roots","observedLevel":6,"evenness":"even","conditionAfterService":"unchanged"}],"clientSatisfaction":"notRecorded","professionalAssessment":"notAssessed"}',
  'ingestion-colorist', 'ingestion-case-create-key-0003', repeat('b', 64), clock_timestamp()
);

INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key, request_fingerprint
) VALUES
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8ccccccc-cccc-4ccc-8ccc-cccccccccccc', 'salon_record', 'granted',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8ccccccc-cccc-4ccc-8ccc-cccccccccccc'),
    'ingestion-salon-consent-0003', repeat('c', 64)
  ),
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8ccccccc-cccc-4ccc-8ccc-cccccccccccc', 'secondary_learning', 'granted',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8ccccccc-cccc-4ccc-8ccc-cccccccccccc'),
    'ingestion-learning-consent-0003', repeat('d', 64)
  ),
  (
    gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
    '8ccccccc-cccc-4ccc-8ccc-cccccccccccc', 'photography', 'denied',
    'consent-v1', 'ingestion-colorist',
    (SELECT created_at FROM app.service_cases WHERE id = '8ccccccc-cccc-4ccc-8ccc-cccccccccccc'),
    'ingestion-photo-consent-0003', repeat('e', 64)
  );

DO $unassessed_quality$
DECLARE
  result text;
BEGIN
  result := app.record_case_learning_quality_review(
    '81111111-1111-4111-8111-111111111111',
    '8ccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'approved', 'quality-review-v1',
    'ingestion-quality-review-key-0003', repeat('f', 64)
  );
  IF result <> 'created' THEN
    RAISE EXCEPTION 'expected review record for unassessed outcome, got %', result;
  END IF;
END;
$unassessed_quality$;

DO $unassessed_ingestion$
DECLARE
  result text;
  candidate jsonb := jsonb_build_object(
    'jurisdictionCode', 'JO',
    'serviceKey', 'fullColor',
    'catalogVersion', 'elgon-catalog-v1',
    'startingLevelBand', '4-6',
    'observedMonth', '2026-11',
    'targetResult', 'notAssessed',
    'evenness', 'even'
  );
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8ccccccc-cccc-4ccc-8ccc-cccccccccccc',
    candidate, repeat('1', 64), repeat('2', 64), 'ingestion-policy-v1'
  );
  IF result <> 'withheld' THEN
    RAISE EXCEPTION 'professionally unassessed outcome must be withheld, got %', result;
  END IF;
END;
$unassessed_ingestion$;

SELECT set_config('app.user_subject', 'ingestion-viewer', true);
DO $viewer_denied$
DECLARE
  result text;
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    NULL, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'not_found' THEN
    RAISE EXCEPTION 'viewer must not ingest learning, got %', result;
  END IF;
END;
$viewer_denied$;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '82222222-2222-4222-8222-222222222222', true);
DO $tenant_context_denied$
DECLARE
  result text;
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    NULL, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'not_found' THEN
    RAISE EXCEPTION 'mismatched tenant context must not ingest learning, got %', result;
  END IF;
END;
$tenant_context_denied$;
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);

RESET ROLE;
DO $assert$
BEGIN
  IF (
    SELECT count(*)
    FROM learning.contributions AS contribution
    JOIN audit.ingestion_receipts AS receipt
      ON receipt.contribution_id = contribution.id
    WHERE receipt.tenant_id = '81111111-1111-4111-8111-111111111111'
      AND receipt.case_id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      AND receipt.result = 'accepted'
  ) <> 1 THEN
    RAISE EXCEPTION 'accepted ingestion must create exactly one contribution';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = '81111111-1111-4111-8111-111111111111'
      AND case_id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      AND result = 'accepted' AND contribution_id IS NOT NULL
      AND contribution_id <> '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) THEN
    RAISE EXCEPTION 'accepted receipt must reference the minimized contribution';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM learning.contributions AS contribution
    JOIN audit.ingestion_receipts AS receipt
      ON receipt.contribution_id = contribution.id
    WHERE receipt.tenant_id = '81111111-1111-4111-8111-111111111111'
      AND receipt.case_id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      AND contribution.jurisdiction_code = 'JO'
      AND contribution.service_key = 'fullColor'
      AND contribution.catalog_version = 'elgon-catalog-v1'
      AND contribution.starting_level_band_label = '4-6'
      AND contribution.observed_month = '2026-11'
      AND contribution.target_result = 'metTarget'
      AND contribution.evenness = 'even'
      AND contribution.target_level_band IS NULL
      AND contribution.created_at = '2026-11-01T00:00:00Z'::timestamptz
  ) THEN
    RAISE EXCEPTION 'contribution must persist only the governed minimized projection';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = '81111111-1111-4111-8111-111111111111'
      AND case_id = '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      AND result = 'withheld' AND contribution_id IS NULL
  ) OR EXISTS (
    SELECT 1
    FROM learning.contributions AS contribution
    JOIN audit.ingestion_receipts AS receipt
      ON receipt.contribution_id = contribution.id
    WHERE receipt.tenant_id = '81111111-1111-4111-8111-111111111111'
      AND receipt.case_id = '8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  ) THEN
    RAISE EXCEPTION 'missing consent must never create a learning contribution';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = '81111111-1111-4111-8111-111111111111'
      AND case_id = '8ccccccc-cccc-4ccc-8ccc-cccccccccccc'
      AND result = 'withheld' AND contribution_id IS NULL
  ) THEN
    RAISE EXCEPTION 'notAssessed outcomes must not create contributions';
  END IF;
  IF has_table_privilege('colorist_api_runtime', 'learning.contributions', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'learning.contributions', 'INSERT')
     OR has_table_privilege('colorist_api_runtime', 'audit.ingestion_receipts', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'audit.ingestion_receipts', 'INSERT')
     OR has_function_privilege(
       'colorist_membership_resolver',
       'app.ingest_case_learning_contribution(uuid,uuid,jsonb,text,text,text)', 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'ingestion must remain a narrow SECURITY DEFINER capability';
  END IF;
END;
$assert$;

-- A later client learning-consent change atomically withdraws the contribution.
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key, request_fingerprint
) VALUES (
  gen_random_uuid(), '81111111-1111-4111-8111-111111111111',
  '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'secondary_learning', 'revoked',
  'consent-v2', 'ingestion-colorist', clock_timestamp(),
  'ingestion-learning-revocation-0001', repeat('6', 64)
);

RESET ROLE;
DO $withdrawal$
BEGIN
  IF (
    SELECT count(*)
    FROM learning.contributions AS contribution
    JOIN audit.ingestion_receipts AS receipt
      ON receipt.contribution_id = contribution.id
    WHERE receipt.tenant_id = '81111111-1111-4111-8111-111111111111'
      AND receipt.case_id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) <> 0 THEN
    RAISE EXCEPTION 'revoked learning consent must delete the contribution';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = '81111111-1111-4111-8111-111111111111'
      AND case_id = '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      AND result = 'accepted' AND contribution_id IS NULL
      AND withdrawn_at IS NOT NULL
      AND withdrawal_reason = 'client_consent_changed'
  ) THEN
    RAISE EXCEPTION 'withdrawal must preserve a minimized audit receipt';
  END IF;
END;
$withdrawal$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
DO $replay$
DECLARE
  result text;
BEGIN
  result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111',
    '8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    NULL, repeat('2', 64), repeat('3', 64), 'ingestion-policy-v1'
  );
  IF result <> 'replayed_withdrawn' THEN
    RAISE EXCEPTION 'withdrawn receipt replay must not recreate contribution, got %', result;
  END IF;
END;
$replay$;

-- Exercise every automatic withdrawal trigger on a fresh accepted contribution.
RESET ROLE;
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
CREATE TEMP TABLE learning_ingestion_test_scope (id integer) ON COMMIT DROP;

CREATE FUNCTION pg_temp.create_accepted_learning_case(p_case_id uuid, p_suffix text)
RETURNS text
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_created_at timestamptz;
  v_result text;
  v_candidate jsonb := jsonb_build_object(
    'jurisdictionCode', 'JO',
    'serviceKey', 'fullColor',
    'catalogVersion', 'elgon-catalog-v1',
    'startingLevelBand', '4-6',
    'observedMonth', '2026-11',
    'targetResult', 'metTarget',
    'evenness', 'even'
  );
BEGIN
  INSERT INTO app.service_cases (
    id, tenant_id, client_ref, service_key, schema_version, catalog_version,
    diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
    idempotency_key, request_fingerprint, created_at
  ) VALUES (
    p_case_id, '81111111-1111-4111-8111-111111111111',
    'pseudonymous-' || p_suffix, 'fullColor', 1, 'elgon-catalog-v1',
    '{"zones":{"roots":{"naturalLevel":5,"artificialLevel":null}}}',
    jsonb_build_object(
      'planId', 'plan-' || p_suffix, 'planVersion', '1',
      'diagnosisId', 'diagnosis-' || p_suffix,
      'sourceRuleIds', jsonb_build_array('rule-1'),
      'zones', jsonb_build_array('roots')
    ),
    '{"recordedAt":"2026-11-29T09:00:00Z","recordedBy":"staff-ref","zones":[{"zone":"roots","products":[{"productCode":"ELGON-1","amountGrams":30,"purpose":"actual use"}],"developerLabel":"recorded-label","processingMinutes":30,"applicationOrder":1}]}',
    '{"observedAt":"2026-11-29T10:00:00Z","zones":[{"zone":"roots","observedLevel":6,"evenness":"even","conditionAfterService":"unchanged"}],"clientSatisfaction":"satisfied","professionalAssessment":"metTarget"}',
    'ingestion-colorist', 'case-create-key-' || p_suffix, repeat('1', 64), clock_timestamp()
  ) RETURNING created_at INTO v_created_at;

  INSERT INTO app.case_consent_events (
    id, tenant_id, case_id, scope, decision, policy_version,
    actor_user_subject, decided_at, idempotency_key, request_fingerprint
  ) VALUES
    (gen_random_uuid(), '81111111-1111-4111-8111-111111111111', p_case_id,
      'salon_record', 'granted', 'consent-v1', 'ingestion-colorist', v_created_at,
      'consent-salon-' || p_suffix, repeat('2', 64)),
    (gen_random_uuid(), '81111111-1111-4111-8111-111111111111', p_case_id,
      'secondary_learning', 'granted', 'consent-v1', 'ingestion-colorist', v_created_at,
      'consent-learning-' || p_suffix, repeat('3', 64)),
    (gen_random_uuid(), '81111111-1111-4111-8111-111111111111', p_case_id,
      'photography', 'denied', 'consent-v1', 'ingestion-colorist', v_created_at,
      'consent-photo-' || p_suffix, repeat('4', 64));

  v_result := app.record_case_learning_quality_review(
    '81111111-1111-4111-8111-111111111111', p_case_id,
    'approved', 'quality-review-v1', 'quality-review-key-' || p_suffix, repeat('5', 64)
  );
  IF v_result <> 'created' THEN
    RAISE EXCEPTION 'test case quality review failed: %', v_result;
  END IF;

  v_result := app.ingest_case_learning_contribution(
    '81111111-1111-4111-8111-111111111111', p_case_id, v_candidate,
    encode(sha256(convert_to('learning-ingestion-key-' || p_suffix, 'UTF8')), 'hex'),
    encode(sha256(convert_to('learning-ingestion-fingerprint-' || p_suffix, 'UTF8')), 'hex'),
    'ingestion-policy-v1'
  );
  IF v_result <> 'accepted' THEN
    RAISE EXCEPTION 'test case ingestion failed: %', v_result;
  END IF;
  RETURN v_result;
END;
$function$;

RESET ROLE;
CREATE FUNCTION pg_temp.assert_learning_withdrawn(p_case_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM audit.ingestion_receipts
    WHERE tenant_id = '81111111-1111-4111-8111-111111111111'
      AND case_id = p_case_id AND result = 'accepted'
      AND contribution_id IS NULL AND withdrawn_at IS NOT NULL
      AND withdrawal_reason = p_reason
  ) THEN
    RAISE EXCEPTION 'expected case % withdrawal reason %, not found', p_case_id, p_reason;
  END IF;
  IF EXISTS (
    SELECT 1 FROM learning.contributions AS contribution
    JOIN audit.ingestion_receipts AS receipt ON receipt.contribution_id = contribution.id
    WHERE receipt.tenant_id = '81111111-1111-4111-8111-111111111111'
      AND receipt.case_id = p_case_id
  ) THEN
    RAISE EXCEPTION 'withdrawn case % still has a learning contribution', p_case_id;
  END IF;
END;
$function$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('8ddddddd-dddd-4ddd-8ddd-dddddddddddd', 'participation');
SELECT set_config('app.user_subject', 'ingestion-owner', true);
DO $participation_withdrawal$
DECLARE
  result text;
BEGIN
  result := app.record_tenant_learning_participation(
    '81111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v2', 'ingestion-participation-key-0002', repeat('6', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'participation update failed: %', result; END IF;
END;
$participation_withdrawal$;
RESET ROLE;
SELECT pg_temp.assert_learning_withdrawn('8ddddddd-dddd-4ddd-8ddd-dddddddddddd', 'salon_participation_changed');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('8eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'jurisdiction');
SELECT set_config('app.user_subject', 'ingestion-owner', true);
DO $jurisdiction_withdrawal$
DECLARE
  result text;
BEGIN
  result := app.record_tenant_learning_jurisdiction(
    '81111111-1111-4111-8111-111111111111',
    'JO', 'ingestion-jurisdiction-key-0002', repeat('7', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'jurisdiction update failed: %', result; END IF;
END;
$jurisdiction_withdrawal$;
RESET ROLE;
SELECT pg_temp.assert_learning_withdrawn('8eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'tenant_jurisdiction_changed');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('8fffffff-ffff-4fff-8fff-ffffffffffff', 'legal-approval');
RESET ROLE;
INSERT INTO app.learning_jurisdiction_approval_events (
  jurisdiction_code, decision, approval_version, approval_reference, effective_at
) VALUES (
  'JO', 'approved', 'jo-transfer-v2', 'legal-review:jo-v2', clock_timestamp()
);
SELECT pg_temp.assert_learning_withdrawn('8fffffff-ffff-4fff-8fff-ffffffffffff', 'jurisdiction_approval_changed');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('87777777-7777-4777-8777-777777777777', 'staff-governance');
RESET ROLE;
INSERT INTO app.learning_staff_governance_approval_events (
  decision, policy_version, approval_reference, effective_at
) VALUES (
  'approved', 'staff-policy-v2', 'staff-governance:v2', clock_timestamp()
);
SELECT pg_temp.assert_learning_withdrawn('87777777-7777-4777-8777-777777777777', 'staff_governance_changed');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('88888888-8888-4888-8888-888888888888', 'catalog-approval');
RESET ROLE;
INSERT INTO app.learning_catalog_approval_events (
  service_key, catalog_version, decision, approval_version, approval_reference, effective_at
) VALUES (
  'fullColor', 'elgon-catalog-v1', 'approved', 'elgon-approval-v2',
  'catalog-approval:elgon-v2', clock_timestamp()
);
SELECT pg_temp.assert_learning_withdrawn('88888888-8888-4888-8888-888888888888', 'catalog_approval_changed');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
SELECT set_config('app.tenant_id', '81111111-1111-4111-8111-111111111111', true);
SELECT pg_temp.create_accepted_learning_case('89999999-9999-4999-8999-999999999999', 'quality-review');
SELECT set_config('app.user_subject', 'ingestion-colorist', true);
DO $quality_withdrawal$
DECLARE
  result text;
BEGIN
  result := app.record_case_learning_quality_review(
    '81111111-1111-4111-8111-111111111111',
    '89999999-9999-4999-8999-999999999999',
    'blocked', 'quality-review-v2',
    'quality-review-blocked-key-quality-review', repeat('8', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'quality block failed: %', result; END IF;
END;
$quality_withdrawal$;
RESET ROLE;
SELECT pg_temp.assert_learning_withdrawn('89999999-9999-4999-8999-999999999999', 'quality_review_blocked');

ROLLBACK;
