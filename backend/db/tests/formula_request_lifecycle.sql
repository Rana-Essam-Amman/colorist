BEGIN;

INSERT INTO app.tenants (id, name, status) VALUES
  ('a1111111-1111-4111-8111-111111111111', 'Formula Lifecycle A', 'active'),
  ('b2222222-2222-4222-8222-222222222222', 'Formula Lifecycle B', 'active');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('a1111111-1111-4111-8111-111111111111', 'formula-owner-a', 'owner', 'active'),
  ('a1111111-1111-4111-8111-111111111111', 'formula-colorist-a', 'colorist', 'active'),
  ('a1111111-1111-4111-8111-111111111111', 'formula-viewer-a', 'viewer', 'active'),
  ('b2222222-2222-4222-8222-222222222222', 'formula-owner-b', 'owner', 'active');

INSERT INTO app.formula_requests (
  id, tenant_id, requested_by_user_subject, client_ref, diagnosis_id,
  service_key, diagnosis_schema_version, market, product_line_id,
  catalog_version, rule_set_version, diagnosis_snapshot,
  request_key_hash, request_fingerprint
) VALUES
  ('a3333333-3333-4333-8333-333333333333',
   'a1111111-1111-4111-8111-111111111111', 'formula-colorist-a',
   'client-formula-001', 'diagnosis-formula-001', 'fullColor', 2, 'JO',
   'moda-styling-125ml', 'catalog-review-v1', 'rules-disabled-v1',
   '{"schemaVersion":2,"zones":{"roots":{"naturalLevel":6}}}',
   repeat('a', 64), repeat('b', 64)),
  ('a4444444-4444-4444-8444-444444444444',
   'a1111111-1111-4111-8111-111111111111', 'formula-colorist-a',
   'client-formula-002', 'diagnosis-formula-002', 'rootRetouch', 2, 'JO',
   'moda-styling-125ml', 'catalog-review-v1', 'rules-disabled-v1',
   '{"schemaVersion":2,"zones":{"roots":{"naturalLevel":5}}}',
   repeat('c', 64), repeat('d', 64));

INSERT INTO app.formula_request_locks (
  tenant_id, requested_by_user_subject, formula_request_id
) VALUES (
  'a1111111-1111-4111-8111-111111111111',
  'formula-colorist-a',
  'a3333333-3333-4333-8333-333333333333'
);

DO $$
BEGIN
  BEGIN
    INSERT INTO app.formula_request_locks (
      tenant_id, requested_by_user_subject, formula_request_id
    ) VALUES (
      'a1111111-1111-4111-8111-111111111111',
      'formula-colorist-a',
      'a4444444-4444-4444-8444-444444444444'
    );
    RAISE EXCEPTION 'a stylist was allowed to hold two pending formula requests';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;

DO $$
BEGIN
  IF has_table_privilege('colorist_api_runtime', 'app.formula_requests', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.formula_requests', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'app.formula_request_locks', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.formula_request_locks', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'app.formula_request_outcomes', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'app.formula_request_outcomes', 'INSERT')
     OR has_table_privilege('colorist_formula_lifecycle_writer', 'app.formula_requests', 'UPDATE')
     OR has_table_privilege('colorist_formula_lifecycle_writer', 'app.formula_request_locks', 'UPDATE')
     OR NOT has_function_privilege(
       'colorist_api_runtime',
       'app.record_formula_request_outcome(uuid,uuid,uuid,uuid,text,jsonb,jsonb,text,text,text)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'formula lifecycle runtime privileges are not least-privilege';
  END IF;
END $$;

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'formula-colorist-a', true);
SELECT set_config('app.tenant_id', 'a1111111-1111-4111-8111-111111111111', true);

DO $$
DECLARE
  v_lock_count integer;
  v_request_count integer;
  v_membership_count integer;
  v_tenant_count integer;
BEGIN
  SELECT count(*) INTO v_lock_count FROM app.formula_request_locks;
  SELECT count(*) INTO v_request_count FROM app.formula_requests;
  SELECT count(*) INTO v_membership_count FROM app.tenant_memberships;
  SELECT count(*) INTO v_tenant_count FROM app.tenants;
  IF v_lock_count <> 1 OR v_request_count <> 2
     OR v_membership_count <> 1 OR v_tenant_count <> 1 THEN
    RAISE EXCEPTION
      'formula RLS visibility mismatch: expected one active lock and two owned request envelopes; got locks %, requests %, memberships %, tenants %, subject %, tenant %',
      v_lock_count, v_request_count, v_membership_count, v_tenant_count,
      current_setting('app.user_subject', true), current_setting('app.tenant_id', true);
  END IF;
END $$;

SELECT app.record_formula_request_outcome(
  'a5555555-5555-4555-8555-555555555555',
  'a6666666-6666-4666-8666-666666666666',
  'a1111111-1111-4111-8111-111111111111',
  'a3333333-3333-4333-8333-333333333333',
  'applied',
  '{"zones":[{"zone":"roots","products":[{"productCode":"fixture","amountGrams":1,"purpose":"shade"}],"processingMinutes":10,"applicationOrder":1}]}',
  '{"zones":[{"zone":"roots","observedLevel":6,"coverage":"notAssessed"}],"professionalAssessment":"notAssessed","clientSatisfaction":"notRecorded"}',
  NULL,
  repeat('e', 64),
  repeat('f', 64)
);
SELECT app.record_formula_request_outcome(
  'a7777777-7777-4777-8777-777777777777',
  'a8888888-8888-4888-8888-888888888888',
  'a1111111-1111-4111-8111-111111111111',
  'a3333333-3333-4333-8333-333333333333',
  'applied',
  '{"zones":[{"zone":"roots","products":[{"productCode":"fixture","amountGrams":1,"purpose":"shade"}],"processingMinutes":10,"applicationOrder":1}]}',
  '{"zones":[{"zone":"roots","observedLevel":6,"coverage":"notAssessed"}],"professionalAssessment":"notAssessed","clientSatisfaction":"notRecorded"}',
  NULL,
  repeat('e', 64),
  repeat('f', 64)
);

DO $$
BEGIN
  IF (SELECT count(*) FROM app.formula_request_locks) <> 0 THEN
    RAISE EXCEPTION 'applied outcome did not release the stylist lock';
  END IF;
END $$;

-- The original stylist can start a new request only after the prior outcome exists.
INSERT INTO app.formula_request_locks (
  tenant_id, requested_by_user_subject, formula_request_id
) VALUES (
  'a1111111-1111-4111-8111-111111111111',
  'formula-colorist-a',
  'a4444444-4444-4444-8444-444444444444'
);

-- A salon owner can close a departed stylist's request only as an explicit exception.
SELECT set_config('app.user_subject', 'formula-owner-a', true);
SELECT app.record_formula_request_outcome(
  'a9999999-9999-4999-8999-999999999999',
  'b1111111-1111-4111-8111-111111111111',
  'a1111111-1111-4111-8111-111111111111',
  'a4444444-4444-4444-8444-444444444444',
  'not_applied',
  NULL,
  NULL,
  'administrative_closure',
  repeat('1', 64),
  repeat('2', 64)
);

DO $$
BEGIN
  IF (SELECT count(*) FROM app.formula_request_locks) <> 0 THEN
    RAISE EXCEPTION 'administrative not-applied closure did not release the lock';
  END IF;
END $$;

-- A viewer cannot create a formula request, even with a valid tenant context.
SELECT set_config('app.user_subject', 'formula-viewer-a', true);
DO $$
BEGIN
  BEGIN
    INSERT INTO app.formula_requests (
      id, tenant_id, requested_by_user_subject, client_ref, diagnosis_id,
      service_key, diagnosis_schema_version, market, product_line_id,
      catalog_version, rule_set_version, diagnosis_snapshot,
      request_key_hash, request_fingerprint
    ) VALUES (
      'b3333333-3333-4333-8333-333333333333',
      'a1111111-1111-4111-8111-111111111111', 'formula-viewer-a',
      'client-viewer-001', 'diagnosis-viewer-001', 'fullColor', 2, 'JO',
      'moda-styling-125ml', 'catalog-review-v1', 'rules-disabled-v1',
      '{"schemaVersion":2}', repeat('3', 64), repeat('4', 64)
    );
    RAISE EXCEPTION 'viewer was allowed to create a formula request';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

ROLLBACK;
