-- Regression coverage for the operator-managed reviewer credential trust boundary.
-- Run after migrations 0001-0015 on disposable PostgreSQL 17. All fixtures roll back.
BEGIN;

INSERT INTO app.evidence_reviewer_identities (
  reviewer_ref, identity_issuer, identity_subject_ref
) VALUES
  ('reviewer:qualified-001', 'https://identity.example', 'subject:opaque-qualified-001'),
  ('reviewer:revoked-001', 'https://identity.example', 'subject:opaque-revoked-001'),
  ('reviewer:expired-001', 'https://identity.example', 'subject:opaque-expired-001'),
  ('reviewer:late-verify-001', 'https://identity.example', 'subject:opaque-late-verify-001'),
  ('reviewer:credential-revoked-001', 'https://identity.example', 'subject:opaque-credential-revoked-001');

INSERT INTO app.evidence_reviewer_credentials (
  credential_id, reviewer_ref, reviewer_role, credential_issuer, credential_reference,
  market_codes, product_line_ids, valid_from, valid_until
) VALUES
  ('81000000-0000-4000-8000-000000000001', 'reviewer:qualified-001',
   'qualified_colorist', 'National Colorist Registry', 'credential:qualified-001',
   ARRAY['IT','JO'], ARRAY['Moda&Styling'], statement_timestamp() - interval '1 year', statement_timestamp() + interval '1 year'),
  ('81000000-0000-4000-8000-000000000002', 'reviewer:revoked-001',
   'qualified_colorist', 'National Colorist Registry', 'credential:revoked-001',
   ARRAY['IT'], ARRAY['Moda&Styling'], statement_timestamp() - interval '1 year', statement_timestamp() + interval '1 year'),
  ('81000000-0000-4000-8000-000000000003', 'reviewer:expired-001',
   'qualified_colorist', 'National Colorist Registry', 'credential:expired-001',
   ARRAY['IT'], ARRAY['Moda&Styling'], statement_timestamp() - interval '2 years', statement_timestamp() - interval '1 day'),
  ('81000000-0000-4000-8000-000000000004', 'reviewer:late-verify-001',
   'qualified_colorist', 'National Colorist Registry', 'credential:late-verify-001',
   ARRAY['IT'], ARRAY['Moda&Styling'], statement_timestamp() - interval '1 year', statement_timestamp() + interval '1 year'),
  ('81000000-0000-4000-8000-000000000005', 'reviewer:credential-revoked-001',
   'qualified_colorist', 'National Colorist Registry', 'credential:credential-revoked-001',
   ARRAY['IT'], ARRAY['Moda&Styling'], statement_timestamp() - interval '1 year', statement_timestamp() + interval '1 year');

INSERT INTO app.evidence_reviewer_identity_events (
  reviewer_ref, decision, verification_method, verification_reference, effective_at
) VALUES
  ('reviewer:qualified-001', 'verified', 'issuer_public_registry', 'identity-check:qualified-001', statement_timestamp() - interval '30 days'),
  ('reviewer:revoked-001', 'verified', 'issuer_public_registry', 'identity-check:revoked-001', statement_timestamp() - interval '30 days'),
  ('reviewer:revoked-001', 'revoked', 'issuer_direct', 'identity-revocation:revoked-001', statement_timestamp() - interval '1 day'),
  ('reviewer:expired-001', 'verified', 'issuer_public_registry', 'identity-check:expired-001', statement_timestamp() - interval '30 days'),
  ('reviewer:late-verify-001', 'verified', 'issuer_public_registry', 'identity-check:late-verify-001', statement_timestamp() - interval '30 days'),
  ('reviewer:credential-revoked-001', 'verified', 'issuer_public_registry', 'identity-check:credential-revoked-001', statement_timestamp() - interval '30 days');

INSERT INTO app.evidence_reviewer_identities (
  reviewer_ref, identity_issuer, identity_subject_ref, recorded_at, recorded_by_database_role
) VALUES (
  'reviewer:provenance-001', 'https://identity.example', 'subject:opaque-provenance-001',
  '2000-01-01T00:00:00Z', 'forged_operator'
);
INSERT INTO app.evidence_reviewer_identity_events (
  reviewer_ref, decision, verification_method, verification_reference,
  effective_at, recorded_at, recorded_by_database_role
) VALUES (
  'reviewer:provenance-001', 'verified', 'issuer_public_registry',
  'identity-check:provenance-001', statement_timestamp(),
  '2000-01-01T00:00:00Z', 'forged_operator'
);

INSERT INTO app.evidence_reviewer_credential_events (
  credential_id, decision, verification_method, verification_reference, effective_at
) VALUES
  ('81000000-0000-4000-8000-000000000001', 'verified', 'credential_document_review', 'credential-check:qualified-001', statement_timestamp() - interval '30 days'),
  ('81000000-0000-4000-8000-000000000002', 'verified', 'issuer_direct', 'credential-check:revoked-001', statement_timestamp() - interval '30 days'),
  ('81000000-0000-4000-8000-000000000003', 'verified', 'issuer_direct', 'credential-check:expired-001', statement_timestamp() - interval '30 days'),
  ('81000000-0000-4000-8000-000000000004', 'verified', 'issuer_direct', 'credential-check:late-verify-001', statement_timestamp() - interval '30 days'),
  ('81000000-0000-4000-8000-000000000005', 'verified', 'issuer_direct', 'credential-check:credential-revoked-001', statement_timestamp() - interval '30 days'),
  ('81000000-0000-4000-8000-000000000005', 'revoked', 'issuer_direct', 'credential-revocation:credential-revoked-001', statement_timestamp() - interval '1 day');

DO $block$
BEGIN
  BEGIN
    INSERT INTO app.evidence_reviewer_identities (
      reviewer_ref, identity_issuer, identity_subject_ref
    ) VALUES (
      'reviewer:pii-rejected-001', 'https://identity.example', 'person@example.com'
    );
    RAISE EXCEPTION 'raw personal identity reference unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO app.evidence_reviewer_credentials (
      reviewer_ref, reviewer_role, credential_issuer, credential_reference,
      market_codes, product_line_ids, valid_from
    ) VALUES (
      'reviewer:qualified-001', 'qualified_colorist', 'National Colorist Registry',
      '123456789', ARRAY['IT'], ARRAY['Moda&Styling'], statement_timestamp()
    );
    RAISE EXCEPTION 'raw credential number unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$block$;

DO $block$
DECLARE
  table_name text;
  rls_enabled boolean;
  rls_forced boolean;
  policy_count integer;
  is_definer boolean;
  function_config text[];
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app.evidence_reviewer_identities',
    'app.evidence_reviewer_identity_events',
    'app.evidence_reviewer_credentials',
    'app.evidence_reviewer_credential_events'
  ] LOOP
    SELECT relrowsecurity, relforcerowsecurity
      INTO rls_enabled, rls_forced
      FROM pg_class WHERE oid = table_name::regclass;
    SELECT count(*) INTO policy_count
      FROM pg_policies
      WHERE schemaname = 'app' AND tablename = split_part(table_name, '.', 2);
    IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
      RAISE EXCEPTION 'reviewer registry table % must have forced RLS and no direct policies', table_name;
    END IF;
    IF has_table_privilege('colorist_api_runtime', table_name, 'SELECT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'INSERT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'UPDATE')
       OR has_table_privilege('colorist_api_runtime', table_name, 'DELETE')
       OR has_table_privilege('colorist_membership_resolver', table_name, 'SELECT') THEN
      RAISE EXCEPTION 'runtime/resolver must not have direct access to %', table_name;
    END IF;
  END LOOP;

  IF NOT has_function_privilege(
       'colorist_api_runtime',
       'app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)', 'EXECUTE'
     )
     OR has_function_privilege(
       'colorist_membership_resolver',
       'app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)', 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'reviewer verifier function grants are not least-privilege';
  END IF;

  SELECT prosecdef, proconfig
    INTO is_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)'::regprocedure;
  IF NOT is_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'reviewer verifier must be SECURITY DEFINER with pinned search_path';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM app.evidence_reviewer_identities
    WHERE reviewer_ref = 'reviewer:provenance-001'
      AND recorded_at > transaction_timestamp() - interval '1 minute'
      AND recorded_by_database_role = session_user
  ) OR NOT EXISTS (
    SELECT 1 FROM app.evidence_reviewer_identity_events
    WHERE reviewer_ref = 'reviewer:provenance-001'
      AND recorded_at > transaction_timestamp() - interval '1 minute'
      AND recorded_by_database_role = session_user
  ) THEN
    RAISE EXCEPTION 'reviewer identity and event provenance must be database-stamped';
  END IF;
END;
$block$;

-- Runtime receives only a boolean; all registry rows remain inaccessible directly.
SET LOCAL ROLE colorist_api_runtime;
DO $block$
DECLARE
  verified boolean;
  review_time timestamptz := statement_timestamp();
  as_of_time timestamptz := statement_timestamp();
BEGIN
  verified := app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  );
  IF NOT verified THEN
    RAISE EXCEPTION 'current, verified reviewer with exact scope should pass';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'manufacturer_representative',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'credential role must match the asserted reviewer role';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'qualified_colorist',
    'market=JO;productLine=Moda&Styling', 'JO', 'Moda&Styling',
    review_time, as_of_time
  ) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'market must be explicitly present in credential scope';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'qualified_colorist',
    'market=IT;productLine=OtherLine', 'IT', 'OtherLine',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'product line must be explicitly present in credential scope';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'qualified_colorist',
    'IT:Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'non-canonical or mismatched review scope must fail closed';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:revoked-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'revoked reviewer identity must fail closed';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:expired-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'expired credential must fail closed';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:late-verify-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    statement_timestamp() - interval '2 days', as_of_time
  ) THEN
    RAISE EXCEPTION 'identity verified after review cannot retroactively validate that review';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:credential-revoked-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time
  ) THEN
    RAISE EXCEPTION 'revoked credential must fail closed even when identity remains verified';
  END IF;

  IF app.verify_evidence_reviewer_credential(
    'reviewer:qualified-001', 'qualified_colorist',
    'market=IT;productLine=Moda&Styling', 'IT', 'Moda&Styling',
    review_time, as_of_time + interval '1 minute'
  ) THEN
    RAISE EXCEPTION 'future assessment timestamp must fail closed';
  END IF;

  IF (SELECT count(*) FROM app.evidence_reviewer_identities) <> 0
     OR (SELECT count(*) FROM app.evidence_reviewer_credentials) <> 0 THEN
    RAISE EXCEPTION 'runtime must not read reviewer identity or credential rows directly';
  END IF;
END;
$block$;

RESET ROLE;

DO $block$
BEGIN
  BEGIN
    UPDATE app.evidence_reviewer_identities
      SET identity_subject_ref = 'subject:tampered'
      WHERE reviewer_ref = 'reviewer:qualified-001';
    RAISE EXCEPTION 'identity registry mutation unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM app.evidence_reviewer_credential_events
      WHERE credential_id = '81000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'credential event deletion unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$block$;

ROLLBACK;
\echo 'PASS: reviewer identity and credential verification is scoped, time-aware, append-only, and least-privilege'
