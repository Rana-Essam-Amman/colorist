-- Authenticated artifact transcription write boundary.
-- Run after migrations 0001-0019 on disposable PostgreSQL 17. All fixtures roll back.
BEGIN;

INSERT INTO app.evidence_reviewer_identities (
  reviewer_ref, identity_issuer, identity_subject_ref
) VALUES (
  'reviewer:artifact-transcription-001',
  'https://identity.example',
  'subject:opaque-artifact-transcription-001'
);

INSERT INTO app.evidence_reviewer_identity_events (
  reviewer_ref, decision, verification_method, verification_reference, effective_at
) VALUES (
  'reviewer:artifact-transcription-001',
  'verified',
  'issuer_public_registry',
  'identity-check:artifact-transcription-001',
  statement_timestamp() - interval '30 days'
);

INSERT INTO app.evidence_artifact_reviewer_scope_grants (
  scope_grant_id, reviewer_ref, reviewer_role, market_code, product_line_id, valid_from
) VALUES (
  '83000000-0000-4000-8000-000000000001',
  'reviewer:artifact-transcription-001',
  'transcriber',
  'IT',
  'Moda&Styling',
  statement_timestamp() - interval '30 days'
);

INSERT INTO app.evidence_artifact_reviewer_scope_events (
  scope_grant_id, decision, effective_at
) VALUES (
  '83000000-0000-4000-8000-000000000001',
  'granted',
  statement_timestamp() - interval '30 days'
);

DO $block$
DECLARE
  rls_enabled boolean;
  rls_forced boolean;
  policy_count integer;
  is_definer boolean;
  function_config text[];
BEGIN
  SELECT relrowsecurity, relforcerowsecurity
    INTO rls_enabled, rls_forced
    FROM pg_class WHERE oid = 'app.evidence_artifact_transcription_events'::regclass;
  SELECT count(*) INTO policy_count
    FROM pg_policies
    WHERE schemaname = 'app' AND tablename = 'evidence_artifact_transcription_events';
  IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
    RAISE EXCEPTION 'transcription events must use forced RLS with no direct policies';
  END IF;

  IF has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_events', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_events', 'INSERT')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_events', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_events', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_events', 'TRUNCATE') THEN
    RAISE EXCEPTION 'API runtime must not access transcription event rows directly';
  END IF;

  IF NOT has_function_privilege(
    'colorist_api_runtime',
    'app.append_evidence_artifact_transcription_event(text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text)',
    'EXECUTE'
  ) OR has_function_privilege(
    'colorist_membership_resolver',
    'app.append_evidence_artifact_transcription_event(text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'transcription append function grants are not least-privilege';
  END IF;

  SELECT prosecdef, proconfig INTO is_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.append_evidence_artifact_transcription_event(text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text)'::regprocedure;
  IF NOT is_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'transcription append function must pin SECURITY DEFINER search_path';
  END IF;
END;
$block$;

-- Runtime receives only the function result and an opaque event UUID.
SET LOCAL ROLE colorist_api_runtime;
DO $block$
DECLARE
  first_result text;
  first_event uuid;
  replay_result text;
  replay_event uuid;
  conflict_result text;
  conflict_event uuid;
  forbidden_result text;
  forbidden_event uuid;
  invalid_result text;
  invalid_event uuid;
  invalid_digest_result text;
  invalid_digest_event uuid;
BEGIN
  SELECT result, event_id INTO first_result, first_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-1', 1, 1, 'source transcription sample',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:opaque-artifact-transcription-001',
    'artifact-transcription-001', repeat('a', 64)
  );
  IF first_result <> 'created' OR first_event IS NULL THEN
    RAISE EXCEPTION 'authorized transcription should be appended';
  END IF;

  SELECT result, event_id INTO replay_result, replay_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-1', 1, 1, 'source transcription sample',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:opaque-artifact-transcription-001',
    'artifact-transcription-001', repeat('a', 64)
  );
  IF replay_result <> 'replayed' OR replay_event IS DISTINCT FROM first_event THEN
    RAISE EXCEPTION 'identical idempotent retry must return the original event';
  END IF;

  SELECT result, event_id INTO conflict_result, conflict_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-1', 1, 1, 'different transcription payload',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:opaque-artifact-transcription-001',
    'artifact-transcription-001', repeat('b', 64)
  );
  IF conflict_result <> 'conflict' OR conflict_event IS NOT NULL THEN
    RAISE EXCEPTION 'idempotency key reuse with a different payload must conflict';
  END IF;

  SELECT result, event_id INTO forbidden_result, forbidden_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-2', 1, 2, 'forged identity attempt',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:forged-subject',
    'artifact-transcription-forged-001', repeat('c', 64)
  );
  IF forbidden_result <> 'forbidden' OR forbidden_event IS NOT NULL THEN
    RAISE EXCEPTION 'mismatched verified subject must fail closed';
  END IF;

  SELECT result, event_id INTO invalid_result, invalid_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-2-DL-1', 1, 1, 'mismatched cell coordinates',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:opaque-artifact-transcription-001',
    'artifact-transcription-invalid-001', repeat('d', 64)
  );
  IF invalid_result <> 'invalid' OR invalid_event IS NOT NULL THEN
    RAISE EXCEPTION 'mismatched cell coordinates must fail closed';
  END IF;

  SELECT result, event_id INTO invalid_digest_result, invalid_digest_event
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    repeat('0', 64),
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-2', 1, 2, 'wrong digest attempt',
    'reviewer:artifact-transcription-001', 'https://identity.example',
    'subject:opaque-artifact-transcription-001',
    'artifact-transcription-digest-001', repeat('e', 64)
  );
  IF invalid_digest_result <> 'invalid' OR invalid_digest_event IS NOT NULL THEN
    RAISE EXCEPTION 'source digest mismatch must fail closed';
  END IF;

  BEGIN
    SELECT count(*) FROM app.evidence_artifact_transcription_events;
    RAISE EXCEPTION 'runtime unexpectedly read transcription event rows';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$block$;
RESET ROLE;

DO $block$
BEGIN
  BEGIN
    UPDATE app.evidence_artifact_transcription_events
      SET printed_content = 'mutated'
      WHERE reviewer_ref = 'reviewer:artifact-transcription-001';
    RAISE EXCEPTION 'transcription event unexpectedly mutable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM app.evidence_artifact_transcription_events
      WHERE reviewer_ref = 'reviewer:artifact-transcription-001';
    RAISE EXCEPTION 'transcription event unexpectedly deletable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    TRUNCATE app.evidence_artifact_transcription_events;
    RAISE EXCEPTION 'transcription event unexpectedly truncatable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$block$;

ROLLBACK;
