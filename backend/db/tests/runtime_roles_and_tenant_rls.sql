-- Integration regression tests for migrations 0001-0008.
-- Run after applying migrations 0001-0008 to an empty PostgreSQL 17 database:
-- psql -v ON_ERROR_STOP=1 -f backend/db/tests/runtime_roles_and_tenant_rls.sql
-- All fixtures are rolled back; this script never leaves test rows behind.

BEGIN;

INSERT INTO app.tenants (id, name, status) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Colorist Test Salon A', 'active'),
  ('22222222-2222-4222-8222-222222222222', 'Colorist Test Salon B', 'active'),
  ('33333333-3333-4333-8333-333333333333', 'Colorist Suspended Salon', 'suspended');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('11111111-1111-4111-8111-111111111111', 'principal-a', 'owner', 'active'),
  ('22222222-2222-4222-8222-222222222222', 'principal-b', 'owner', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'principal-revoked', 'owner', 'revoked'),
  ('11111111-1111-4111-8111-111111111111', 'principal-viewer', 'viewer', 'active'),
  ('33333333-3333-4333-8333-333333333333', 'principal-suspended', 'owner', 'active');

INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject
) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
   'fixture-a', 'color', 1, '{}', '{}', '{}', '{}', 'principal-a'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222',
   'fixture-b', 'color', 1, '{}', '{}', '{}', '{}', 'principal-b'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '33333333-3333-4333-8333-333333333333',
   'fixture-suspended', 'color', 1, '{}', '{}', '{}', '{}', 'principal-suspended');

DO $$
DECLARE
  runtime_role record;
  contribution_policy_count integer;
  contribution_rls boolean;
  contribution_force_rls boolean;
  retention_policy_count integer;
  retention_rls boolean;
  retention_force_rls boolean;
  retention_function_security_definer boolean;
  retention_function_config text[];
  contribution_receipt_index boolean;
BEGIN
  SELECT rolcanlogin, rolinherit, rolbypassrls
    INTO runtime_role
    FROM pg_roles WHERE rolname = 'colorist_api_runtime';

  IF runtime_role.rolcanlogin OR runtime_role.rolinherit OR runtime_role.rolbypassrls THEN
    RAISE EXCEPTION 'runtime role must be NOLOGIN, NOINHERIT, NOBYPASSRLS';
  END IF;

  SELECT relrowsecurity, relforcerowsecurity
    INTO contribution_rls, contribution_force_rls
    FROM pg_class WHERE oid = 'learning.contributions'::regclass;

  SELECT count(*) INTO contribution_policy_count
    FROM pg_policies
    WHERE schemaname = 'learning' AND tablename = 'contributions';

  IF NOT contribution_rls OR NOT contribution_force_rls OR contribution_policy_count <> 0 THEN
    RAISE EXCEPTION 'learning contributions must have forced RLS and no policies';
  END IF;

  SELECT relrowsecurity, relforcerowsecurity
    INTO retention_rls, retention_force_rls
    FROM pg_class WHERE oid = 'audit.retention_tombstones'::regclass;
  SELECT count(*) INTO retention_policy_count
    FROM pg_policies
    WHERE schemaname = 'audit' AND tablename = 'retention_tombstones';
  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'audit' AND tablename = 'ingestion_receipts'
      AND indexname = 'ingestion_receipts_contribution_unique'
  ) INTO contribution_receipt_index;

  SELECT prosecdef, proconfig
    INTO retention_function_security_definer, retention_function_config
    FROM pg_proc
    WHERE oid = 'app.delete_service_case_for_retention(uuid,uuid,text,text)'::regprocedure;

  IF NOT retention_rls OR NOT retention_force_rls OR retention_policy_count <> 1
     OR NOT contribution_receipt_index
     OR NOT retention_function_security_definer
     OR NOT (retention_function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'retention tombstones or constrained security-definer function are not hardened';
  END IF;

  IF NOT has_table_privilege('colorist_api_runtime', 'audit.retention_tombstones', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'audit.retention_tombstones', 'INSERT')
     OR has_table_privilege('colorist_api_runtime', 'audit.retention_tombstones', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'audit.retention_tombstones', 'DELETE')
     OR NOT has_function_privilege(
       'colorist_api_runtime',
       'app.delete_service_case_for_retention(uuid,uuid,text,text)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'runtime retention access must be read-only plus one constrained function';
  END IF;

  IF has_table_privilege('colorist_api_runtime', 'app.service_cases', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.service_cases', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'app.case_consent_events', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.case_consent_events', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'audit.events', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'audit.events', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'audit.ingestion_receipts', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'learning.contributions', 'SELECT')
     OR has_schema_privilege('colorist_api_runtime', 'learning', 'USAGE') THEN
    RAISE EXCEPTION 'runtime role has a forbidden privilege';
  END IF;
END $$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'principal-a', true);
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);

DO $$
DECLARE
  visible_cases integer;
  visible_tenants integer;
  visible_memberships integer;
BEGIN
  SELECT count(*) INTO visible_cases FROM app.service_cases;
  SELECT count(*) INTO visible_tenants FROM app.tenants;
  SELECT count(*) INTO visible_memberships FROM app.tenant_memberships;
  IF visible_cases <> 1 OR visible_tenants <> 1 OR visible_memberships <> 1 THEN
    RAISE EXCEPTION 'principal A should see exactly its own tenant, membership, and case';
  END IF;
END $$;

-- A caller-selected tenant ID must not reveal another tenant.
SELECT set_config('app.tenant_id', '22222222-2222-4222-8222-222222222222', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.service_cases) <> 0
     OR (SELECT count(*) FROM app.tenants) <> 0
     OR (SELECT count(*) FROM app.tenant_memberships) <> 0 THEN
    RAISE EXCEPTION 'forged tenant context leaked cross-tenant rows';
  END IF;
END $$;

-- A revoked membership must stop access immediately.
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.user_subject', 'principal-revoked', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.service_cases) <> 0
     OR (SELECT count(*) FROM app.tenants) <> 0 THEN
    RAISE EXCEPTION 'revoked membership retained tenant access';
  END IF;
END $$;

-- An active membership must not bypass a suspended tenant status.
SELECT set_config('app.tenant_id', '33333333-3333-4333-8333-333333333333', true);
SELECT set_config('app.user_subject', 'principal-suspended', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.service_cases) <> 0 THEN
    RAISE EXCEPTION 'suspended tenant retained case access';
  END IF;
END $$;

-- Restore principal A and verify caller identity cannot be forged in inserted rows.
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.user_subject', 'principal-a', true);
DO $$
BEGIN
  BEGIN
    INSERT INTO app.service_cases (
      id, tenant_id, client_ref, service_key, schema_version,
      diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject
    ) VALUES (
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      '11111111-1111-4111-8111-111111111111',
      'forged-actor', 'color', 1, '{}', '{}', '{}', '{}', 'principal-b'
    );
    RAISE EXCEPTION 'forged case actor was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO app.service_cases (
      id, tenant_id, client_ref, service_key, schema_version,
      diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject
    ) VALUES (
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      '22222222-2222-4222-8222-222222222222',
      'forged-tenant', 'color', 1, '{}', '{}', '{}', '{}', 'principal-a'
    );
    RAISE EXCEPTION 'forged tenant insert was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- Valid writes must work, while forged consent/audit actors must fail.
INSERT INTO app.service_cases (
  id, tenant_id, client_ref, service_key, schema_version,
  diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject
) VALUES (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  '11111111-1111-4111-8111-111111111111',
  'valid-case', 'color', 1, '{}', '{}', '{}', '{}', 'principal-a'
);

INSERT INTO app.case_consent_events (
  id, tenant_id, case_id, scope, decision, policy_version,
  actor_user_subject, decided_at, idempotency_key
) VALUES (
  'ffffffff-ffff-4fff-8fff-ffffffffffff',
  '11111111-1111-4111-8111-111111111111',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'salon_record', 'granted', 'test-v1', 'principal-a',
  now(), 'test-consent-key-0001'
);
DO $$
BEGIN
  IF (SELECT capture_method FROM app.case_consent_events
      WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff') <> 'staff_attested' THEN
    RAISE EXCEPTION 'consent capture provenance must default to staff_attested';
  END IF;
END $$;


DO $$
BEGIN
  BEGIN
    INSERT INTO audit.events (
      id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
    ) VALUES (
      '12121212-1212-4212-8212-121212121212',
      '11111111-1111-4111-8111-111111111111',
      'principal-b', 'create', 'case', 'fixture', 'success'
    );
    RAISE EXCEPTION 'forged audit actor was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

INSERT INTO audit.events (
  id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
) VALUES (
  '13131313-1313-4313-8313-131313131313',
  '11111111-1111-4111-8111-111111111111',
  'principal-a', 'create', 'case', 'valid-case', 'success'
);

-- Viewer memberships remain read-only even though they are active tenant members.
SELECT set_config('app.user_subject', 'principal-viewer', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.service_cases) <> 2 THEN
    RAISE EXCEPTION 'viewer should be able to read tenant cases';
  END IF;

  BEGIN
    INSERT INTO app.service_cases (
      id, tenant_id, client_ref, service_key, schema_version,
      diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject
    ) VALUES (
      '14141414-1414-4414-8414-141414141414',
      '11111111-1111-4111-8111-111111111111',
      'viewer-write', 'color', 1, '{}', '{}', '{}', '{}', 'principal-viewer'
    );
    RAISE EXCEPTION 'viewer case insert was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO app.case_consent_events (
      id, tenant_id, case_id, scope, decision, policy_version,
      actor_user_subject, decided_at, idempotency_key
    ) VALUES (
      '15151515-1515-4515-8515-151515151515',
      '11111111-1111-4111-8111-111111111111',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      'secondary_learning', 'revoked', 'test-v1', 'principal-viewer',
      now(), 'viewer-consent-key-0001'
    );
    RAISE EXCEPTION 'viewer consent insert was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;


-- The API runtime may assume the resolver role only for the subject-scoped lookup.
SELECT set_config('app.tenant_id', '', true);
SET LOCAL ROLE colorist_membership_resolver;
SELECT set_config('app.user_subject', 'principal-a', true);

DO $$
BEGIN
  IF (SELECT count(*) FROM app.tenant_memberships) <> 1
     OR (SELECT count(*) FROM app.tenants) <> 1 THEN
    RAISE EXCEPTION 'resolver returned memberships outside the verified subject';
  END IF;

  IF has_table_privilege(current_user, 'app.service_cases', 'SELECT')
     OR has_schema_privilege(current_user, 'learning', 'USAGE') THEN
    RAISE EXCEPTION 'resolver role has privileges beyond membership discovery';
  END IF;
END $$;

RESET ROLE;
ROLLBACK;

-- Transaction-local identity and role context must not survive connection reuse.
BEGIN;
SELECT set_config('app.user_subject', 'principal-a', true);
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);
SET LOCAL ROLE colorist_api_runtime;
COMMIT;

DO $$
BEGIN
  IF current_user <> session_user
     OR coalesce(nullif(current_setting('app.user_subject', true), ''), '') <> ''
     OR coalesce(nullif(current_setting('app.tenant_id', true), ''), '') <> '' THEN
    RAISE EXCEPTION 'transaction-local security context leaked after commit';
  END IF;
END $$;

\echo 'PASS: Colorist runtime role, tenant RLS, resolver, forged identity, and transaction reset checks'
