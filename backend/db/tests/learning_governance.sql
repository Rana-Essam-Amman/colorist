-- Regression checks for persistent tenant learning governance.
-- Run after migrations 0001-0006 on disposable PostgreSQL 17.
-- All fixture data is rolled back.

BEGIN;

DO $block$
BEGIN
  IF EXISTS (SELECT 1 FROM app.learning_jurisdiction_approval_events) THEN
    RAISE EXCEPTION 'new environments must start with an empty jurisdiction approval allow-list';
  END IF;
END;
$block$;

INSERT INTO app.tenants (id, name) VALUES
  ('61111111-1111-4111-8111-111111111111', 'Learning Governance Salon A'),
  ('62222222-2222-4222-8222-222222222222', 'Learning Governance Salon B');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('61111111-1111-4111-8111-111111111111', 'learning-owner-a', 'owner', 'active'),
  ('61111111-1111-4111-8111-111111111111', 'learning-admin-a', 'admin', 'active'),
  ('61111111-1111-4111-8111-111111111111', 'learning-viewer-a', 'viewer', 'active'),
  ('61111111-1111-4111-8111-111111111111', 'learning-revoked-a', 'owner', 'revoked'),
  ('62222222-2222-4222-8222-222222222222', 'learning-owner-b', 'owner', 'active');

DO $block$
DECLARE
  table_name text;
  rls_enabled boolean;
  rls_forced boolean;
  policy_count integer;
  function_oid regprocedure;
  function_config text[];
  function_security_definer boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app.tenant_learning_participation_events',
    'app.tenant_jurisdiction_events',
    'app.learning_jurisdiction_approval_events'
  ] LOOP
    SELECT relrowsecurity, relforcerowsecurity
      INTO rls_enabled, rls_forced
      FROM pg_class WHERE oid = table_name::regclass;
    SELECT count(*) INTO policy_count
      FROM pg_policies
      WHERE schemaname = split_part(table_name, '.', 1)
        AND tablename = split_part(table_name, '.', 2);
    IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
      RAISE EXCEPTION 'governance table % must have forced RLS and no direct policies', table_name;
    END IF;
    IF has_table_privilege('colorist_api_runtime', table_name, 'SELECT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'INSERT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'UPDATE')
       OR has_table_privilege('colorist_api_runtime', table_name, 'DELETE')
       OR has_table_privilege('colorist_membership_resolver', table_name, 'SELECT') THEN
      RAISE EXCEPTION 'runtime or resolver role has direct access to %', table_name;
    END IF;
  END LOOP;

  IF NOT has_function_privilege(
       'colorist_api_runtime',
       'app.read_tenant_learning_governance(uuid)',
       'EXECUTE'
     )
     OR NOT has_function_privilege(
       'colorist_api_runtime',
       'app.record_tenant_learning_participation(uuid,text,text,text,text)',
       'EXECUTE'
     )
     OR NOT has_function_privilege(
       'colorist_api_runtime',
       'app.record_tenant_learning_jurisdiction(uuid,text,text,text)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'colorist_membership_resolver',
       'app.read_tenant_learning_governance(uuid)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'governance function execution grants are not least-privilege';
  END IF;

  FOREACH function_oid IN ARRAY ARRAY[
    'app.read_tenant_learning_governance(uuid)'::regprocedure,
    'app.record_tenant_learning_participation(uuid,text,text,text,text)'::regprocedure,
    'app.record_tenant_learning_jurisdiction(uuid,text,text,text)'::regprocedure
  ] LOOP
    SELECT prosecdef, proconfig INTO function_security_definer, function_config
    FROM pg_proc WHERE oid = function_oid;
    IF NOT function_security_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
      RAISE EXCEPTION 'security-definer function % must pin search_path', function_oid;
    END IF;
  END LOOP;
END;
$block$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'learning-owner-a', true);
SELECT set_config('app.tenant_id', '61111111-1111-4111-8111-111111111111', true);

DO $block$
DECLARE
  result text;
  governance record;
BEGIN
  IF (SELECT count(*) FROM app.read_tenant_learning_governance(
    '61111111-1111-4111-8111-111111111111'
  )) <> 1 THEN
    RAISE EXCEPTION 'active tenant owner should receive one governance projection';
  END IF;

  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v1',
    'learning-participation-test-001', repeat('a', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected participation creation, got %', result; END IF;

  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v1',
    'learning-participation-test-001', repeat('a', 64)
  );
  IF result <> 'replayed' THEN RAISE EXCEPTION 'expected idempotent replay, got %', result; END IF;

  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v1',
    'learning-participation-test-001', repeat('b', 64)
  );
  IF result <> 'conflict' THEN RAISE EXCEPTION 'expected idempotency conflict, got %', result; END IF;

  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'denied', 'salon-agreement-v1',
    'learning-participation-test-002', repeat('c', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected denied event, got %', result; END IF;

  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v2',
    'learning-participation-test-003', repeat('d', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected new version grant, got %', result; END IF;

  BEGIN
    PERFORM app.record_tenant_learning_participation(
      '61111111-1111-4111-8111-111111111111',
      NULL, 'salon-agreement-v2',
      'learning-participation-null-001', repeat('9', 64)
    );
    RAISE EXCEPTION 'NULL participation decision unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  PERFORM set_config('app.user_subject', 'learning-admin-a', true);
  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'denied', 'salon-agreement-v2',
    'learning-admin-participation-01', repeat('8', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'active admin should append participation, got %', result; END IF;

  PERFORM set_config('app.user_subject', 'learning-owner-a', true);
  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'granted', 'salon-agreement-v3',
    'learning-owner-participation-04', repeat('7', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'owner should append later grant, got %', result; END IF;

  result := app.record_tenant_learning_jurisdiction(
    '61111111-1111-4111-8111-111111111111',
    'JO', 'learning-jurisdiction-test-001', repeat('e', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected jurisdiction declaration, got %', result; END IF;

  result := app.record_tenant_learning_jurisdiction(
    '61111111-1111-4111-8111-111111111111',
    NULL, 'learning-jurisdiction-test-002', repeat('f', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected jurisdiction clear event, got %', result; END IF;

  result := app.record_tenant_learning_jurisdiction(
    '61111111-1111-4111-8111-111111111111',
    'JO', 'learning-jurisdiction-test-003', repeat('1', 64)
  );
  IF result <> 'created' THEN RAISE EXCEPTION 'expected latest jurisdiction declaration, got %', result; END IF;

  SELECT * INTO governance
  FROM app.read_tenant_learning_governance('61111111-1111-4111-8111-111111111111');
  IF governance.participation_decision <> 'granted'
     OR governance.participation_agreement_version <> 'salon-agreement-v3'
     OR governance.participation_decided_at IS NULL
     OR governance.jurisdiction_code <> 'JO'
     OR governance.jurisdiction_declared_at IS NULL
     OR governance.jurisdiction_approval_decision IS NOT NULL THEN
    RAISE EXCEPTION 'latest participation/jurisdiction or closed-by-default approval state is incorrect';
  END IF;

  PERFORM set_config('app.tenant_id', '62222222-2222-4222-8222-222222222222', true);
  IF (SELECT count(*) FROM app.read_tenant_learning_governance(
    '62222222-2222-4222-8222-222222222222'
  )) <> 0 THEN
    RAISE EXCEPTION 'caller-selected cross-tenant context must not reveal governance';
  END IF;

  result := app.record_tenant_learning_participation(
    '62222222-2222-4222-8222-222222222222',
    'granted', 'salon-agreement-v1',
    'learning-cross-tenant-0001', repeat('2', 64)
  );
  IF result <> 'not_found' THEN RAISE EXCEPTION 'cross-tenant write must be hidden'; END IF;
END;
$block$;

-- A viewer may read the minimal governance projection but cannot change it.
SELECT set_config('app.tenant_id', '61111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.user_subject', 'learning-viewer-a', true);
DO $block$
DECLARE
  result text;
BEGIN
  IF (SELECT count(*) FROM app.read_tenant_learning_governance(
    '61111111-1111-4111-8111-111111111111'
  )) <> 1 THEN
    RAISE EXCEPTION 'active viewer should read minimal governance state';
  END IF;
  result := app.record_tenant_learning_participation(
    '61111111-1111-4111-8111-111111111111',
    'revoked', 'salon-agreement-v2',
    'learning-viewer-write-0001', repeat('3', 64)
  );
  IF result <> 'not_found' THEN RAISE EXCEPTION 'viewer participation write must be denied'; END IF;
END;
$block$;

SELECT set_config('app.user_subject', 'learning-revoked-a', true);
DO $block$
BEGIN
  IF (SELECT count(*) FROM app.read_tenant_learning_governance(
    '61111111-1111-4111-8111-111111111111'
  )) <> 0 THEN
    RAISE EXCEPTION 'revoked membership must not read governance';
  END IF;
END;
$block$;

RESET ROLE;

-- Only an operator-controlled owner context can append legal/transfer approval.
INSERT INTO app.learning_jurisdiction_approval_events (
  jurisdiction_code, decision, approval_version, approval_reference, effective_at, recorded_at
) VALUES ('JO', 'approved', 'jo-review-v1', 'legal-review:jo-v1',
          clock_timestamp() - interval '10 years', '2000-01-01T00:00:00Z');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'learning-owner-a', true);
SELECT set_config('app.tenant_id', '61111111-1111-4111-8111-111111111111', true);
DO $block$
DECLARE
  governance record;
BEGIN
  SELECT * INTO governance
  FROM app.read_tenant_learning_governance('61111111-1111-4111-8111-111111111111');
  IF governance.jurisdiction_approval_decision <> 'approved'
     OR governance.jurisdiction_approval_version <> 'jo-review-v1'
     OR governance.jurisdiction_approval_effective_at IS NULL
     OR governance.jurisdiction_approval_recorded_at <= transaction_timestamp() - interval '1 minute'
     OR governance.jurisdiction_approval_effective_at >= governance.jurisdiction_approval_recorded_at THEN
    RAISE EXCEPTION 'operator approval history was not projected for the matching jurisdiction';
  END IF;
END;
$block$;

RESET ROLE;

-- Append-only triggers reject updates/deletes even in an owner context.
DO $block$
BEGIN
  BEGIN
    UPDATE app.tenant_learning_participation_events
    SET decision = 'denied'
    WHERE tenant_id = '61111111-1111-4111-8111-111111111111';
    RAISE EXCEPTION 'participation event update unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM app.tenant_jurisdiction_events
    WHERE tenant_id = '61111111-1111-4111-8111-111111111111';
    RAISE EXCEPTION 'jurisdiction event delete unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    UPDATE app.learning_jurisdiction_approval_events
    SET decision = 'revoked'
    WHERE jurisdiction_code = 'JO';
    RAISE EXCEPTION 'jurisdiction approval update unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$block$;

DO $block$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM audit.events
    WHERE tenant_id = '61111111-1111-4111-8111-111111111111'
      AND actor_user_subject = 'learning-owner-a'
      AND action = 'tenant.learning_participation.recorded'
  ) OR NOT EXISTS (
    SELECT 1 FROM audit.events
    WHERE tenant_id = '61111111-1111-4111-8111-111111111111'
      AND actor_user_subject = 'learning-owner-a'
      AND action = 'tenant.learning_jurisdiction.recorded'
  ) THEN
    RAISE EXCEPTION 'governance writes must create minimal audit events with verified actor';
  END IF;
END;
$block$;

ROLLBACK;

\echo 'PASS: learning governance closed-by-default, tenant/role isolation, idempotency, append-only history, and operator-only jurisdiction approval'
