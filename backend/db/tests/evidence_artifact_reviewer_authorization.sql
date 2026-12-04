-- Regression coverage for artifact reviewer identity and role/scope authorization.
-- Run after migrations 0001-0018 on disposable PostgreSQL 17. All fixtures roll back.
BEGIN;

INSERT INTO app.evidence_reviewer_identities (
  reviewer_ref, identity_issuer, identity_subject_ref
) VALUES
  ('reviewer:artifact-transcriber-001', 'https://identity.example', 'subject:opaque-artifact-transcriber-001'),
  ('reviewer:artifact-independent-001', 'https://identity.example', 'subject:opaque-artifact-independent-001'),
  ('reviewer:artifact-identity-revoked-001', 'https://identity.example', 'subject:opaque-artifact-identity-revoked-001'),
  ('reviewer:artifact-scope-revoked-001', 'https://identity.example', 'subject:opaque-artifact-scope-revoked-001'),
  ('reviewer:artifact-late-scope-001', 'https://identity.example', 'subject:opaque-artifact-late-scope-001'),
  ('reviewer:artifact-expired-scope-001', 'https://identity.example', 'subject:opaque-artifact-expired-scope-001');

INSERT INTO app.evidence_reviewer_identity_events (
  reviewer_ref, decision, verification_method, verification_reference, effective_at
) VALUES
  ('reviewer:artifact-transcriber-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-transcriber-001', statement_timestamp() - interval '30 days'),
  ('reviewer:artifact-independent-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-independent-001', statement_timestamp() - interval '30 days'),
  ('reviewer:artifact-identity-revoked-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-identity-revoked-001', statement_timestamp() - interval '30 days'),
  ('reviewer:artifact-identity-revoked-001', 'revoked', 'issuer_direct', 'identity-revocation:artifact-identity-revoked-001', statement_timestamp() - interval '1 day'),
  ('reviewer:artifact-scope-revoked-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-scope-revoked-001', statement_timestamp() - interval '30 days'),
  ('reviewer:artifact-late-scope-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-late-scope-001', statement_timestamp() - interval '30 days'),
  ('reviewer:artifact-expired-scope-001', 'verified', 'issuer_public_registry', 'identity-check:artifact-expired-scope-001', statement_timestamp() - interval '30 days');

INSERT INTO app.evidence_artifact_reviewer_scope_grants (
  scope_grant_id, reviewer_ref, reviewer_role, market_code, product_line_id, valid_from, valid_until
) VALUES
  ('82000000-0000-4000-8000-000000000001', 'reviewer:artifact-transcriber-001',
   'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', NULL),
  ('82000000-0000-4000-8000-000000000002', 'reviewer:artifact-independent-001',
   'independent_reviewer', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', NULL),
  ('82000000-0000-4000-8000-000000000003', 'reviewer:artifact-identity-revoked-001',
   'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', NULL),
  ('82000000-0000-4000-8000-000000000004', 'reviewer:artifact-scope-revoked-001',
   'independent_reviewer', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', NULL),
  ('82000000-0000-4000-8000-000000000005', 'reviewer:artifact-late-scope-001',
   'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', NULL),
  ('82000000-0000-4000-8000-000000000006', 'reviewer:artifact-expired-scope-001',
   'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days', statement_timestamp() - interval '1 second');

INSERT INTO app.evidence_artifact_reviewer_scope_events (
  scope_grant_id, decision, effective_at
) VALUES
  ('82000000-0000-4000-8000-000000000001', 'granted', statement_timestamp() - interval '30 days'),
  ('82000000-0000-4000-8000-000000000002', 'granted', statement_timestamp() - interval '30 days'),
  ('82000000-0000-4000-8000-000000000003', 'granted', statement_timestamp() - interval '30 days'),
  ('82000000-0000-4000-8000-000000000004', 'granted', statement_timestamp() - interval '30 days'),
  ('82000000-0000-4000-8000-000000000004', 'revoked', statement_timestamp() - interval '1 day'),
  ('82000000-0000-4000-8000-000000000005', 'granted', statement_timestamp() - interval '30 days'),
  ('82000000-0000-4000-8000-000000000006', 'granted', statement_timestamp() - interval '30 days');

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
    'app.evidence_artifact_reviewer_scope_grants',
    'app.evidence_artifact_reviewer_scope_events'
  ] LOOP
    SELECT relrowsecurity, relforcerowsecurity
      INTO rls_enabled, rls_forced
      FROM pg_class WHERE oid = table_name::regclass;
    SELECT count(*) INTO policy_count
      FROM pg_policies
      WHERE schemaname = 'app' AND tablename = split_part(table_name, '.', 2);
    IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
      RAISE EXCEPTION 'artifact reviewer scope table % must have forced RLS and no direct policies', table_name;
    END IF;
    IF has_table_privilege('colorist_api_runtime', table_name, 'SELECT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'INSERT')
       OR has_table_privilege('colorist_api_runtime', table_name, 'UPDATE')
       OR has_table_privilege('colorist_api_runtime', table_name, 'DELETE')
       OR has_table_privilege('colorist_api_runtime', table_name, 'TRUNCATE')
       OR has_table_privilege('colorist_membership_resolver', table_name, 'SELECT') THEN
      RAISE EXCEPTION 'runtime/resolver must not have direct access to %', table_name;
    END IF;
  END LOOP;

  IF NOT has_function_privilege(
       'colorist_api_runtime',
       'app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz)', 'EXECUTE'
     )
     OR has_function_privilege(
       'colorist_membership_resolver',
       'app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz)', 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'artifact reviewer verifier grants are not least-privilege';
  END IF;

  SELECT prosecdef, proconfig
    INTO is_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz)'::regprocedure;
  IF NOT is_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'artifact reviewer verifier must be SECURITY DEFINER with pinned search_path';
  END IF;

  IF has_table_privilege('colorist_api_runtime', 'app.evidence_reviewer_identities', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_reviewer_identity_events', 'SELECT') THEN
    RAISE EXCEPTION 'artifact verifier must not expand direct access to identity records';
  END IF;
END;
$block$;

DO $block$
BEGIN
  BEGIN
    UPDATE app.evidence_artifact_reviewer_scope_grants
      SET product_line_id = 'OtherLine'
      WHERE scope_grant_id = '82000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'artifact reviewer scope grant unexpectedly mutable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM app.evidence_artifact_reviewer_scope_events
      WHERE scope_grant_id = '82000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'artifact reviewer scope events unexpectedly deletable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    TRUNCATE app.evidence_artifact_reviewer_scope_events;
    RAISE EXCEPTION 'artifact reviewer scope events unexpectedly truncatable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$block$;

-- Runtime receives only a boolean; all identity and scope rows remain inaccessible directly.
SET LOCAL ROLE colorist_api_runtime;
DO $block$
DECLARE
  review_time timestamptz := statement_timestamp();
BEGIN
  IF NOT app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:opaque-artifact-transcriber-001', 'transcriber',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'verified transcriber with exact active scope should pass';
  END IF;

  IF NOT app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-independent-001', 'https://identity.example',
    'subject:opaque-artifact-independent-001', 'independent_reviewer',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'verified independent reviewer with exact active scope should pass';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:forged-subject', 'transcriber', 'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'authenticated subject mismatch must fail closed';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://wrong-issuer.example',
    'subject:opaque-artifact-transcriber-001', 'transcriber',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'identity issuer mismatch must fail closed';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:opaque-artifact-transcriber-001', 'independent_reviewer',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'reviewer role must match the operator grant';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:opaque-artifact-transcriber-001', 'transcriber',
    'JO', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'market must match the operator grant';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:opaque-artifact-transcriber-001', 'transcriber',
    'IT', 'OtherLine', review_time
  ) THEN
    RAISE EXCEPTION 'product line must match the operator grant';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-identity-revoked-001', 'https://identity.example',
    'subject:opaque-artifact-identity-revoked-001', 'transcriber',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'revoked reviewer identity must fail closed';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-scope-revoked-001', 'https://identity.example',
    'subject:opaque-artifact-scope-revoked-001', 'independent_reviewer',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'revoked reviewer scope must fail closed';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-late-scope-001', 'https://identity.example',
    'subject:opaque-artifact-late-scope-001', 'transcriber',
    'IT', 'Moda&Styling', review_time - interval '1 minute'
  ) THEN
    RAISE EXCEPTION 'scope recorded after the review cannot retroactively authorize it';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-expired-scope-001', 'https://identity.example',
    'subject:opaque-artifact-expired-scope-001', 'transcriber',
    'IT', 'Moda&Styling', review_time
  ) THEN
    RAISE EXCEPTION 'expired reviewer scope must fail closed';
  END IF;

  IF app.verify_evidence_artifact_reviewer(
    'reviewer:artifact-transcriber-001', 'https://identity.example',
    'subject:opaque-artifact-transcriber-001', 'transcriber',
    'IT', 'Moda&Styling', review_time + interval '1 minute'
  ) THEN
    RAISE EXCEPTION 'future review timestamps must fail closed';
  END IF;
END;
$block$;

ROLLBACK;
