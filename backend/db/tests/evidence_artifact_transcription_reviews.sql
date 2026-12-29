-- Independent second-person comparison of a transcriber-submitted source cell.
-- Run after migrations 0001-0020 on disposable PostgreSQL 17. All fixtures roll back.
BEGIN;

INSERT INTO app.evidence_reviewer_identities (
  reviewer_ref, identity_issuer, identity_subject_ref
) VALUES
  ('reviewer:review-event-transcriber-001', 'https://identity.example', 'subject:review-event-transcriber-001'),
  ('reviewer:review-event-matcher-001', 'https://identity.example', 'subject:review-event-matcher-001'),
  ('reviewer:review-event-mismatch-001', 'https://identity.example', 'subject:review-event-mismatch-001');

INSERT INTO app.evidence_reviewer_identity_events (
  reviewer_ref, decision, verification_method, verification_reference, effective_at
) VALUES
  ('reviewer:review-event-transcriber-001', 'verified', 'issuer_public_registry', 'identity-check:review-event-transcriber-001', statement_timestamp() - interval '30 days'),
  ('reviewer:review-event-matcher-001', 'verified', 'issuer_public_registry', 'identity-check:review-event-matcher-001', statement_timestamp() - interval '30 days'),
  ('reviewer:review-event-mismatch-001', 'verified', 'issuer_public_registry', 'identity-check:review-event-mismatch-001', statement_timestamp() - interval '30 days');

INSERT INTO app.evidence_artifact_reviewer_scope_grants (
  scope_grant_id, reviewer_ref, reviewer_role, market_code, product_line_id, valid_from
) VALUES
  ('84000000-0000-4000-8000-000000000001', 'reviewer:review-event-transcriber-001',
   'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days'),
  ('84000000-0000-4000-8000-000000000002', 'reviewer:review-event-matcher-001',
   'independent_reviewer', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days'),
  ('84000000-0000-4000-8000-000000000003', 'reviewer:review-event-mismatch-001',
   'independent_reviewer', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days');

INSERT INTO app.evidence_artifact_reviewer_scope_events (
  scope_grant_id, decision, effective_at
) VALUES
  ('84000000-0000-4000-8000-000000000001', 'granted', statement_timestamp() - interval '30 days'),
  ('84000000-0000-4000-8000-000000000002', 'granted', statement_timestamp() - interval '30 days'),
  ('84000000-0000-4000-8000-000000000003', 'granted', statement_timestamp() - interval '30 days');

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
    FROM pg_class WHERE oid = 'app.evidence_artifact_transcription_review_events'::regclass;
  SELECT count(*) INTO policy_count
    FROM pg_policies
    WHERE schemaname = 'app' AND tablename = 'evidence_artifact_transcription_review_events';
  IF NOT rls_enabled OR NOT rls_forced OR policy_count <> 0 THEN
    RAISE EXCEPTION 'transcription review events must use forced RLS and no direct policies';
  END IF;

  IF has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_review_events', 'SELECT')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_review_events', 'INSERT')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_review_events', 'UPDATE')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_review_events', 'DELETE')
     OR has_table_privilege('colorist_api_runtime', 'app.evidence_artifact_transcription_review_events', 'TRUNCATE') THEN
    RAISE EXCEPTION 'API runtime must not access transcription review rows directly';
  END IF;

  IF NOT has_function_privilege(
    'colorist_api_runtime',
    'app.append_evidence_artifact_transcription_review_event(uuid,text,text,text,text,text,text,text)',
    'EXECUTE'
  ) OR has_function_privilege(
    'colorist_membership_resolver',
    'app.append_evidence_artifact_transcription_review_event(uuid,text,text,text,text,text,text,text)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'independent review function grants are not least-privilege';
  END IF;

  SELECT prosecdef, proconfig INTO is_definer, function_config
    FROM pg_proc
    WHERE oid = 'app.append_evidence_artifact_transcription_review_event(uuid,text,text,text,text,text,text,text)'::regprocedure;
  IF NOT is_definer OR NOT (function_config @> ARRAY['search_path=pg_catalog']) THEN
    RAISE EXCEPTION 'independent review function must pin SECURITY DEFINER search_path';
  END IF;
END;
$block$;

SET LOCAL ROLE colorist_api_runtime;
DO $block$
DECLARE
  transcription_result text;
  transcription_id uuid;
  match_result text;
  match_id uuid;
  match_outcome text;
  replay_result text;
  replay_id uuid;
  replay_outcome text;
  mismatch_result text;
  mismatch_id uuid;
  mismatch_outcome text;
  same_reviewer_result text;
  same_reviewer_id uuid;
  not_found_result text;
  not_found_id uuid;
  conflict_result text;
  conflict_id uuid;
BEGIN
  SELECT result, event_id INTO transcription_result, transcription_id
  FROM app.append_evidence_artifact_transcription_event(
    'SRC-ELGON-MODA-ITALY-PDF',
    'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e',
    'Moda&Styling', 'IT', 12, 'Oxi-Cream selector',
    'NL-1-DL-1', 1, 1, '3% / 10 Vol',
    'reviewer:review-event-transcriber-001', 'https://identity.example',
    'subject:review-event-transcriber-001',
    'review-event-transcription-001', repeat('a', 64)
  );
  IF transcription_result <> 'created' OR transcription_id IS NULL THEN
    RAISE EXCEPTION 'test transcriber event should be created';
  END IF;

  SELECT result, event_id, review_outcome
    INTO match_result, match_id, match_outcome
  FROM app.append_evidence_artifact_transcription_review_event(
    transcription_id, 'NL-1-DL-1', '3% / 10 Vol',
    'reviewer:review-event-matcher-001', 'https://identity.example',
    'subject:review-event-matcher-001',
    'review-event-match-key-001', repeat('b', 64)
  );
  IF match_result <> 'created' OR match_id IS NULL OR match_outcome <> 'MATCHED' THEN
    RAISE EXCEPTION 'exact independent visual transcription should record MATCHED';
  END IF;

  SELECT result, event_id, review_outcome
    INTO replay_result, replay_id, replay_outcome
  FROM app.append_evidence_artifact_transcription_review_event(
    transcription_id, 'NL-1-DL-1', '3% / 10 Vol',
    'reviewer:review-event-matcher-001', 'https://identity.example',
    'subject:review-event-matcher-001',
    'review-event-match-key-001', repeat('b', 64)
  );
  IF replay_result <> 'replayed' OR replay_id IS DISTINCT FROM match_id OR replay_outcome <> 'MATCHED' THEN
    RAISE EXCEPTION 'identical review retry must replay original result';
  END IF;

  SELECT result, event_id, review_outcome
    INTO conflict_result, conflict_id, mismatch_outcome
  FROM app.append_evidence_artifact_transcription_review_event(
    transcription_id, 'NL-1-DL-1', '3% / 10 Vol',
    'reviewer:review-event-matcher-001', 'https://identity.example',
    'subject:review-event-matcher-001',
    'review-event-match-key-001', repeat('c', 64)
  );
  IF conflict_result <> 'conflict' OR conflict_id IS NOT NULL THEN
    RAISE EXCEPTION 'same idempotency key with changed payload must conflict';
  END IF;

  SELECT result, event_id, review_outcome
    INTO mismatch_result, mismatch_id, mismatch_outcome
  FROM app.append_evidence_artifact_transcription_review_event(
    transcription_id, 'NL-1-DL-1', '3-6% / 10-20 Vol',
    'reviewer:review-event-mismatch-001', 'https://identity.example',
    'subject:review-event-mismatch-001',
    'review-event-mismatch-key-001', repeat('d', 64)
  );
  IF mismatch_result <> 'created' OR mismatch_id IS NULL OR mismatch_outcome <> 'DISCREPANCY' THEN
    RAISE EXCEPTION 'different independent observation must record DISCREPANCY';
  END IF;

  SELECT result, event_id INTO same_reviewer_result, same_reviewer_id
  FROM app.append_evidence_artifact_transcription_review_event(
    transcription_id, 'NL-1-DL-1', '3% / 10 Vol',
    'reviewer:review-event-transcriber-001', 'https://identity.example',
    'subject:review-event-transcriber-001',
    'review-event-same-person-key', repeat('e', 64)
  );
  IF same_reviewer_result <> 'forbidden' OR same_reviewer_id IS NOT NULL THEN
    RAISE EXCEPTION 'transcriber cannot independently review their own event';
  END IF;

  SELECT result, event_id INTO not_found_result, not_found_id
  FROM app.append_evidence_artifact_transcription_review_event(
    '99999999-9999-4999-8999-999999999999', 'NL-1-DL-1', '3% / 10 Vol',
    'reviewer:review-event-matcher-001', 'https://identity.example',
    'subject:review-event-matcher-001',
    'review-event-missing-key-001', repeat('f', 64)
  );
  IF not_found_result <> 'not_found' OR not_found_id IS NOT NULL THEN
    RAISE EXCEPTION 'review must reference an existing exact transcription event';
  END IF;

  BEGIN
    PERFORM 1 FROM app.evidence_artifact_transcription_events;
    RAISE EXCEPTION 'runtime unexpectedly read transcription rows directly';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$block$;
RESET ROLE;

DO $block$
BEGIN
  IF (SELECT count(*) FROM app.evidence_artifact_transcription_review_events) <> 2 THEN
    RAISE EXCEPTION 'expected exactly one matched and one discrepancy event';
  END IF;

  IF (SELECT count(*) FROM app.evidence_artifact_transcription_events
      WHERE independent_review_status <> 'NOT_REVIEWED'
         OR execution_status <> 'not_executable'
         OR technical_interpretation IS NOT NULL) <> 0 THEN
    RAISE EXCEPTION 'independent review events must not mutate or promote transcription claims';
  END IF;

  BEGIN
    UPDATE app.evidence_artifact_transcription_review_events
      SET review_outcome = 'MATCHED'
      WHERE event_id = (
        SELECT event_id
        FROM app.evidence_artifact_transcription_review_events
        ORDER BY recorded_at
        LIMIT 1
      );
    RAISE EXCEPTION 'transcription review event unexpectedly mutable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM app.evidence_artifact_transcription_review_events;
    RAISE EXCEPTION 'transcription review events unexpectedly deletable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    TRUNCATE app.evidence_artifact_transcription_review_events;
    RAISE EXCEPTION 'transcription review events unexpectedly truncatable';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$block$;

ROLLBACK;
