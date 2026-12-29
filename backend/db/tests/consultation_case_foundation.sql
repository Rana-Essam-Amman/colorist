BEGIN;

INSERT INTO app.tenants (id, name, status) VALUES
  ('c1111111-1111-4111-8111-111111111111', 'Consultation Foundation A', 'active'),
  ('d2222222-2222-4222-8222-222222222222', 'Consultation Foundation B', 'active');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('c1111111-1111-4111-8111-111111111111', 'consultation-owner-a', 'owner', 'active'),
  ('c1111111-1111-4111-8111-111111111111', 'consultation-colorist-a', 'colorist', 'active'),
  ('c1111111-1111-4111-8111-111111111111', 'consultation-viewer-a', 'viewer', 'active'),
  ('d2222222-2222-4222-8222-222222222222', 'consultation-owner-b', 'owner', 'active');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'consultation-colorist-a', true);
SELECT set_config('app.tenant_id', 'c1111111-1111-4111-8111-111111111111', true);

INSERT INTO app.consultation_cases (
  id, tenant_id, client_ref, diagnosis_id, service_key,
  diagnosis_schema_version, market, diagnosis_snapshot,
  salon_record_consent, secondary_learning_consent,
  consent_policy_version, consented_by_user_subject, consented_at,
  created_by_user_subject
) VALUES (
  'c3333333-3333-4333-8333-333333333333',
  'c1111111-1111-4111-8111-111111111111',
  'client-consult-001',
  'diagnosis-consult-001',
  'fullColor',
  2,
  'JO',
  '{"schemaVersion":2,"zones":{"roots":{"naturalLevel":6}}}',
  'granted',
  'denied',
  'consultation-consent-v1',
  'consultation-colorist-a',
  now(),
  'consultation-colorist-a'
);

DO $$
DECLARE
  v_visible integer;
BEGIN
  SELECT count(*) INTO v_visible FROM app.consultation_cases;
  IF v_visible <> 1 THEN
    RAISE EXCEPTION 'consultation owner could not read its tenant consultation';
  END IF;

  IF has_table_privilege('colorist_api_runtime', 'app.consultation_cases', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.consultation_cases', 'DELETE') THEN
    RAISE EXCEPTION 'consultation runtime role has direct mutation or delete privileges';
  END IF;
END $$;

-- A different active tenant must not see the first tenant's consultation.
SELECT set_config('app.user_subject', 'consultation-owner-b', true);
SELECT set_config('app.tenant_id', 'd2222222-2222-4222-8222-222222222222', true);
DO $$
DECLARE
  v_visible integer;
BEGIN
  SELECT count(*) INTO v_visible FROM app.consultation_cases;
  IF v_visible <> 0 THEN
    RAISE EXCEPTION 'cross-tenant consultation read was allowed';
  END IF;
END $$;

-- A viewer cannot create a consultation even with a valid tenant context.
SELECT set_config('app.user_subject', 'consultation-viewer-a', true);
SELECT set_config('app.tenant_id', 'c1111111-1111-4111-8111-111111111111', true);
DO $$
BEGIN
  BEGIN
    INSERT INTO app.consultation_cases (
      id, tenant_id, client_ref, diagnosis_id, service_key,
      diagnosis_schema_version, market, diagnosis_snapshot,
      salon_record_consent, secondary_learning_consent,
      consent_policy_version, consented_by_user_subject, consented_at,
      created_by_user_subject
    ) VALUES (
      'c4444444-4444-4444-8444-444444444444',
      'c1111111-1111-4111-8111-111111111111',
      'client-viewer-001',
      'diagnosis-viewer-001',
      'fullColor',
      2,
      'JO',
      '{"schemaVersion":2}',
      'granted',
      'denied',
      'consultation-consent-v1',
      'consultation-viewer-a',
      now(),
      'consultation-viewer-a'
    );
    RAISE EXCEPTION 'viewer was allowed to create a consultation';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- Existing formula requests remain representable without inventing a parent.
DO $$
DECLARE
  v_nullable text;
BEGIN
  SELECT is_nullable INTO v_nullable
  FROM information_schema.columns
  WHERE table_schema = 'app'
    AND table_name = 'formula_requests'
    AND column_name = 'consultation_case_id';
  IF v_nullable IS DISTINCT FROM 'YES' THEN
    RAISE EXCEPTION 'legacy formula requests must remain unlinked until safely reconciled';
  END IF;
END $$;


-- Restore the authorized staff context after the negative viewer test.
SELECT set_config('app.user_subject', 'consultation-colorist-a', true);
SELECT set_config('app.tenant_id', 'c1111111-1111-4111-8111-111111111111', true);

-- A tenant-scoped idempotency digest may identify only one consultation.
INSERT INTO app.consultation_cases (
  id, tenant_id, client_ref, diagnosis_id, service_key,
  diagnosis_schema_version, market, diagnosis_snapshot,
  salon_record_consent, secondary_learning_consent,
  consent_policy_version, consented_by_user_subject, consented_at,
  created_by_user_subject, idempotency_key_hash, request_fingerprint
) VALUES (
  'c5555555-5555-4555-8555-555555555555',
  'c1111111-1111-4111-8111-111111111111',
  'client-idempotency-001',
  'diagnosis-idempotency-001',
  'fullColor',
  2,
  'JO',
  '{"schemaVersion":2,"zones":{"roots":{"naturalLevel":6}}}',
  'granted',
  'denied',
  'consultation-consent-v1',
  'consultation-colorist-a',
  now(),
  'consultation-colorist-a',
  repeat('a', 64),
  repeat('b', 64)
);

DO $$
BEGIN
  BEGIN
    INSERT INTO app.consultation_cases (
      id, tenant_id, client_ref, diagnosis_id, service_key,
      diagnosis_schema_version, market, diagnosis_snapshot,
      salon_record_consent, secondary_learning_consent,
      consent_policy_version, consented_by_user_subject, consented_at,
      created_by_user_subject, idempotency_key_hash, request_fingerprint
    ) VALUES (
      'c6666666-6666-4666-8666-666666666666',
      'c1111111-1111-4111-8111-111111111111',
      'client-idempotency-002',
      'diagnosis-idempotency-002',
      'fullColor',
      2,
      'JO',
      '{"schemaVersion":2}',
      'granted',
      'denied',
      'consultation-consent-v1',
      'consultation-colorist-a',
      now(),
      'consultation-colorist-a',
      repeat('a', 64),
      repeat('c', 64)
    );
    RAISE EXCEPTION 'duplicate tenant consultation idempotency key was accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO app.consultation_cases (
      id, tenant_id, client_ref, diagnosis_id, service_key,
      diagnosis_schema_version, market, diagnosis_snapshot,
      salon_record_consent, secondary_learning_consent,
      consent_policy_version, consented_by_user_subject, consented_at,
      created_by_user_subject, idempotency_key_hash
    ) VALUES (
      'c7777777-7777-4777-8777-777777777777',
      'c1111111-1111-4111-8111-111111111111',
      'client-idempotency-003',
      'diagnosis-idempotency-003',
      'fullColor',
      2,
      'JO',
      '{"schemaVersion":2}',
      'granted',
      'denied',
      'consultation-consent-v1',
      'consultation-colorist-a',
      now(),
      'consultation-colorist-a',
      repeat('d', 64)
    );
    RAISE EXCEPTION 'partial consultation idempotency metadata was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END $$;

ROLLBACK;
