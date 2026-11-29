-- Regression checks for trusted learning evidence persistence.
-- Run after applying migrations 0001-0007 to a disposable PostgreSQL 17 database.
-- All fixture data is rolled back.

BEGIN;

INSERT INTO app.tenants (id, name) VALUES
  ('71111111-1111-4111-8111-111111111111', 'Evidence Salon A'),
  ('72222222-2222-4222-8222-222222222222', 'Evidence Salon B');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('71111111-1111-4111-8111-111111111111', 'evidence-owner', 'owner', 'active'),
  ('71111111-1111-4111-8111-111111111111', 'evidence-colorist', 'colorist', 'active'),
  ('71111111-1111-4111-8111-111111111111', 'evidence-viewer', 'viewer', 'active'),
  ('71111111-1111-4111-8111-111111111111', 'evidence-revoked', 'colorist', 'revoked'),
  ('72222222-2222-4222-8222-222222222222', 'evidence-other-owner', 'owner', 'active');

INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version, catalog_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
  idempotency_key, request_fingerprint
) VALUES
  (
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '71111111-1111-4111-8111-111111111111',
    'pseudonymous-case-a', 'color', 1, 'elgon-catalog-v1',
    '{}', '{"catalogVersion":"elgon-catalog-v1"}', '{}',
    '{"observedAt":"2026-11-29T10:00:00Z","photoReferences":[]}',
    'evidence-colorist', 'case-create-idempotency-a1', repeat('f', 64)
  ),
  (
    '7bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '71111111-1111-4111-8111-111111111111',
    'pseudonymous-case-b', 'color', 1, 'elgon-catalog-v2',
    '{}', '{"catalogVersion":"elgon-catalog-v1"}', '{}',
    '{}',
    'evidence-colorist', 'case-create-idempotency-b1', repeat('b', 64)
  ),
  (
    '7ccccccc-cccc-4ccc-8ccc-cccccccccccc',
    '72222222-2222-4222-8222-222222222222',
    'pseudonymous-case-c', 'color', 1, 'elgon-catalog-v1',
    '{}', '{"catalogVersion":"elgon-catalog-v1"}', '{}',
    '{"observedAt":"2026-11-29T10:00:00Z"}',
    'evidence-other-owner', 'case-create-idempotency-c1', repeat('c', 64)
  ),
  (
    '7ddddddd-dddd-4ddd-8ddd-dddddddddddd',
    '71111111-1111-4111-8111-111111111111',
    'pseudonymous-case-d', 'color', 1, 'elgon-catalog-v1',
    '{}', '{"catalogVersion":"elgon-catalog-v1"}', '{}',
    '{"observedAt":"2026-11-29T10:00:00Z"}',
    'evidence-colorist', 'case-create-idempotency-d1', repeat('d', 64)
  );

INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key
) VALUES
  (
    '7d000001-0000-4000-8000-000000000001',
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'salon_record', 'granted', 'consent-v1',
    'evidence-colorist', '2026-11-29T09:00:00Z', 'evidence-consent-salon-0001'
  ),
  (
    '7d000002-0000-4000-8000-000000000002',
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'secondary_learning', 'granted', 'consent-v2',
    'evidence-colorist', '2026-11-29T09:01:00Z', 'evidence-consent-learn-0001'
  );

-- Operator-only approvals are deliberately inserted outside the runtime role.
INSERT INTO app.learning_staff_governance_approval_events (
  decision, policy_version, approval_reference, effective_at, recorded_at
) VALUES ('approved', 'staff-policy-v1', 'governance-review:staff-v1',
          '2026-11-01T00:00:00Z', '2000-01-01T00:00:00Z');

INSERT INTO app.learning_catalog_approval_events (
  service_key, catalog_version, decision, approval_version, approval_reference, effective_at, recorded_at
) VALUES (
  'color', 'elgon-catalog-v1', 'approved', 'catalog-review-v1', 'catalog-evidence:elgon-v1',
  '2026-11-01T00:00:00Z', '2000-01-01T00:00:00Z'
);

DO $block$
DECLARE
  table_name text;
  rls_enabled boolean;
  rls_forced boolean;
  policy_count integer;
  function_config text[];
  function_security_definer boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app.learning_staff_governance_approval_events',
    'app.learning_catalog_approval_events',
    'app.case_learning_quality_review_events'
  ] LOOP
    SELECT relrowsecurity, relforcerowsecurity
      INTO rls_enabled, rls_forced
      FROM pg_class WHERE oid = table_name::regclass;
    SELECT count(*) INTO policy_count
      FROM pg_policies
      WHERE schemaname = 'app' AND tablename = split_part(table_name, '.', 2);
    IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
      RAISE EXCEPTION 'evidence table % must have forced RLS and no direct policies', table_name;
    END IF;
    IF has_table_privilege('colorist_api_runtime', table_name, 'SELECT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'INSERT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'UPDATE')
       OR has_table_privilege('colorist_api_runtime', table_name, 'DELETE')
       OR has_table_privilege('colorist_membership_resolver', table_name, 'SELECT') THEN
      RAISE EXCEPTION 'runtime/resolver has direct privileges on %', table_name;
    END IF;
  END LOOP;

  IF NOT has_function_privilege(
       'colorist_api_runtime',
       'app.read_case_learning_evidence(uuid,uuid)', 'EXECUTE'
     )
     OR NOT has_function_privilege(
       'colorist_api_runtime',
       'app.record_case_learning_quality_review(uuid,uuid,text,text,text,text)', 'EXECUTE'
     )
     OR has_function_privilege(
       'colorist_membership_resolver',
       'app.read_case_learning_evidence(uuid,uuid)', 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'trusted evidence function grants are not least-privilege';
  END IF;

  SELECT prosecdef, proconfig
    INTO function_security_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.read_case_learning_evidence(uuid,uuid)'::regprocedure;
  IF NOT function_security_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'evidence read function must be SECURITY DEFINER with pinned search_path';
  END IF;

  SELECT prosecdef, proconfig
    INTO function_security_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.record_case_learning_quality_review(uuid,uuid,text,text,text,text)'::regprocedure;
  IF NOT function_security_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'quality review function must be SECURITY DEFINER with pinned search_path';
  END IF;

  IF (SELECT recorded_at <= transaction_timestamp() - interval '1 minute'
      FROM app.learning_staff_governance_approval_events LIMIT 1)
     OR (SELECT recorded_at <= transaction_timestamp() - interval '1 minute'
         FROM app.learning_catalog_approval_events LIMIT 1)
     OR (SELECT recorded_by_database_role <> session_user
         FROM app.learning_staff_governance_approval_events LIMIT 1) THEN
    RAISE EXCEPTION 'operator approval timestamps/provenance must be database-stamped';
  END IF;
END;
$block$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'evidence-colorist', true);
SELECT set_config('app.tenant_id', '71111111-1111-4111-8111-111111111111', true);

DO $block$
DECLARE
  result text;
  evidence record;
BEGIN
  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'approved', 'quality-review-v1',
    'quality-review-idempotency-0001', repeat('a', 64)
  );
  IF result <> 'created' THEN
    RAISE EXCEPTION 'active colorist should record a post-outcome review, got %', result;
  END IF;

  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'approved', 'quality-review-v1',
    'quality-review-idempotency-0001', repeat('a', 64)
  );
  IF result <> 'replayed' THEN
    RAISE EXCEPTION 'quality review retry should replay, got %', result;
  END IF;

  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'blocked', 'quality-review-v1',
    'quality-review-idempotency-0001', repeat('b', 64)
  );
  IF result <> 'conflict' THEN
    RAISE EXCEPTION 'reused quality idempotency key should conflict, got %', result;
  END IF;

  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'approved', 'quality-review-v1',
    'quality-review-empty-outcome-0001', repeat('c', 64)
  );
  IF result <> 'not_found' THEN
    RAISE EXCEPTION 'quality review must require an observed outcome, got %', result;
  END IF;

  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7ddddddd-dddd-4ddd-8ddd-dddddddddddd',
    'approved', 'quality-review-v1',
    'quality-review-idempotency-0001', repeat('f', 64)
  );
  IF result <> 'conflict' THEN
    RAISE EXCEPTION 'idempotency keys are tenant-scoped and must conflict across cases, got %', result;
  END IF;

  SELECT * INTO evidence
  FROM app.read_case_learning_evidence(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  );

  SELECT * INTO evidence
  FROM app.read_case_learning_evidence(
    '71111111-1111-4111-8111-111111111111',
    '7bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  );
  IF evidence.catalog_version <> 'elgon-catalog-v2'
     OR evidence.catalog_approval_decision IS NOT NULL THEN
    RAISE EXCEPTION 'catalog approval must match the immutable case catalog version, not client snapshot metadata';
  END IF;

  SELECT * INTO evidence
  FROM app.read_case_learning_evidence(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  );
  IF evidence.case_created_at IS NULL
     OR evidence.service_key <> 'color'
     OR evidence.catalog_version <> 'elgon-catalog-v1'
     OR evidence.salon_record_decision <> 'granted'
     OR evidence.salon_record_policy_version <> 'consent-v1'
     OR evidence.secondary_learning_decision <> 'granted'
     OR evidence.secondary_learning_policy_version <> 'consent-v2'
     OR evidence.participation_decision IS NOT NULL
     OR evidence.jurisdiction_code IS NOT NULL
     OR evidence.staff_governance_decision <> 'approved'
     OR evidence.staff_governance_policy_version <> 'staff-policy-v1'
     OR evidence.catalog_approval_decision <> 'approved'
     OR evidence.catalog_approval_version <> 'catalog-review-v1'
     OR evidence.quality_review_decision <> 'approved'
     OR evidence.quality_review_version <> 'quality-review-v1'
     OR evidence.quality_reviewed_at IS NULL
     OR evidence.has_photo_references THEN
    RAISE EXCEPTION 'trusted evidence projection omitted or mis-mapped a source record';
  END IF;

  IF evidence.staff_governance_recorded_at <= transaction_timestamp() - interval '1 minute'
     OR evidence.catalog_approval_recorded_at <= transaction_timestamp() - interval '1 minute' THEN
    RAISE EXCEPTION 'approval evidence must use server-recorded timestamps, not supplied historical timestamps';
  END IF;

  result := app.record_case_learning_quality_review(
    '72222222-2222-4222-8222-222222222222',
    '7ccccccc-cccc-4ccc-8ccc-cccccccccccc',
    'approved', 'quality-review-v1',
    'quality-review-cross-tenant-0001', repeat('d', 64)
  );
  IF result <> 'not_found' THEN
    RAISE EXCEPTION 'cross-tenant quality review must be hidden';
  END IF;
END;
$block$;

-- Viewers may read the evidence projection but cannot submit professional reviews.
SELECT set_config('app.user_subject', 'evidence-viewer', true);
DO $block$
DECLARE
  result text;
BEGIN
  IF (SELECT count(*) FROM app.read_case_learning_evidence(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  )) <> 1 THEN
    RAISE EXCEPTION 'active viewer should read the minimal evidence projection';
  END IF;

  result := app.record_case_learning_quality_review(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'approved', 'quality-review-v1',
    'quality-review-viewer-0001', repeat('e', 64)
  );
  IF result <> 'not_found' THEN
    RAISE EXCEPTION 'viewer must not approve a professional quality review';
  END IF;
END;
$block$;

SELECT set_config('app.user_subject', 'evidence-revoked', true);
DO $block$
BEGIN
  IF (SELECT count(*) FROM app.read_case_learning_evidence(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  )) <> 0 THEN
    RAISE EXCEPTION 'revoked member must not read trusted evidence';
  END IF;
END;
$block$;

RESET ROLE;

-- Runtime cannot directly delete quality-review evidence.
DO $block$
BEGIN
  IF has_table_privilege(
    'colorist_api_runtime', 'app.case_learning_quality_review_events', 'DELETE'
  ) THEN
    RAISE EXCEPTION 'runtime must not have direct quality-review delete privilege';
  END IF;
END;
$block$;

-- The existing retention function remains the only runtime deletion path.
-- Its parent-case DELETE must cascade the new quality-review evidence.
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'evidence-colorist', true);
SELECT set_config('app.tenant_id', '71111111-1111-4111-8111-111111111111', true);
DO $block$
DECLARE
  result text;
BEGIN
  result := app.delete_service_case_for_retention(
    '71111111-1111-4111-8111-111111111111',
    '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    repeat('1', 64),
    repeat('2', 64)
  );
  IF result <> 'deleted' THEN
    RAISE EXCEPTION 'retention deletion should remove the reviewed case, got %', result;
  END IF;
END;
$block$;
RESET ROLE;

DO $block$
BEGIN
  IF EXISTS (
    SELECT 1 FROM app.case_learning_quality_review_events
    WHERE tenant_id = '71111111-1111-4111-8111-111111111111'
      AND case_id = '7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) THEN
    RAISE EXCEPTION 'retention deletion must cascade the case quality review';
  END IF;
END;
$block$;


ROLLBACK;

\echo 'PASS: trusted evidence approvals, server provenance, consent projection, quality-review authorization, idempotency, and tenant isolation'
