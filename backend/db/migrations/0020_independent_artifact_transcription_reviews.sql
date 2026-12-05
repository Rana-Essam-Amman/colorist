-- Independent, append-only visual review of a transcriber-submitted Oxi-Cream cell.
-- A match records agreement between two authenticated reviewers; it does not
-- establish professional qualification, manufacturer authority, source revision,
-- market applicability, technical interpretation, or execution safety.

BEGIN;

-- Limit both event paths to the finite set of literal values printed in the
-- selector. NOT VALID avoids assuming historical rows are absent while still
-- enforcing the constraint for all new writes and updates.
ALTER TABLE app.evidence_artifact_transcription_events
  ADD CONSTRAINT evidence_artifact_transcription_printed_content_allowlist
  CHECK (printed_content IN (
    'R', 'S', 'D', '3% / 10 Vol', '3-6% / 10-20 Vol', '6% / 20 Vol', '9% / 30 Vol'
  )) NOT VALID;

CREATE TABLE app.evidence_artifact_transcription_review_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transcription_event_id uuid NOT NULL
    REFERENCES app.evidence_artifact_transcription_events(event_id) ON DELETE RESTRICT,
  source_id text NOT NULL CHECK (source_id = 'SRC-ELGON-MODA-ITALY-PDF'),
  source_artifact_sha256 text NOT NULL
    CHECK (source_artifact_sha256 = 'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e'),
  product_line_id text NOT NULL CHECK (product_line_id = 'Moda&Styling'),
  source_market_code text NOT NULL CHECK (source_market_code = 'IT'),
  page_number integer NOT NULL CHECK (page_number = 12),
  section_name text NOT NULL CHECK (section_name = 'Oxi-Cream selector'),
  cell_id text NOT NULL CHECK (cell_id ~ '^NL-[1-9]-DL-[1-9]$'),
  natural_level smallint NOT NULL CHECK (natural_level BETWEEN 1 AND 9),
  desired_lift smallint NOT NULL CHECK (desired_lift BETWEEN 1 AND 9),
  transcribed_printed_content text NOT NULL
    CHECK (transcribed_printed_content IN (
      'R', 'S', 'D', '3% / 10 Vol', '3-6% / 10-20 Vol', '6% / 20 Vol', '9% / 30 Vol'
    )),
  independently_observed_content text NOT NULL
    CHECK (independently_observed_content IN (
      'R', 'S', 'D', '3% / 10 Vol', '3-6% / 10-20 Vol', '6% / 20 Vol', '9% / 30 Vol'
    )),
  review_outcome text NOT NULL CHECK (review_outcome IN ('MATCHED', 'DISCREPANCY')),
  reviewer_ref text NOT NULL
    REFERENCES app.evidence_reviewer_identities(reviewer_ref) ON DELETE RESTRICT,
  identity_issuer text NOT NULL CHECK (length(trim(identity_issuer)) BETWEEN 1 AND 500),
  identity_subject_ref text NOT NULL CHECK (length(trim(identity_subject_ref)) BETWEEN 1 AND 200),
  reviewer_role text NOT NULL DEFAULT 'independent_reviewer'
    CHECK (reviewer_role = 'independent_reviewer'),
  review_method text NOT NULL DEFAULT 'independent_original_artifact_visual_inspection'
    CHECK (review_method = 'independent_original_artifact_visual_inspection'),
  reviewed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  idempotency_key text NOT NULL CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{16,160}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  execution_status text NOT NULL DEFAULT 'not_executable'
    CHECK (execution_status = 'not_executable'),
  CHECK (cell_id = 'NL-' || natural_level::text || '-DL-' || desired_lift::text),
  UNIQUE (reviewer_ref, idempotency_key),
  UNIQUE (transcription_event_id, reviewer_ref)
);

CREATE INDEX evidence_artifact_transcription_review_source_cell_idx
  ON app.evidence_artifact_transcription_review_events
    (source_id, source_artifact_sha256, cell_id, reviewed_at DESC);

ALTER TABLE app.evidence_artifact_transcription_review_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_artifact_transcription_review_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON app.evidence_artifact_transcription_review_events
  FROM PUBLIC, colorist_api_runtime, colorist_membership_resolver;

CREATE TRIGGER evidence_artifact_transcription_review_events_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_artifact_transcription_review_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_transcription_review_events_no_truncate
  BEFORE TRUNCATE ON app.evidence_artifact_transcription_review_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_transcription_review_events_provenance
  BEFORE INSERT ON app.evidence_artifact_transcription_review_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();

CREATE FUNCTION app.append_evidence_artifact_transcription_review_event(
  p_transcription_event_id uuid,
  p_cell_id text,
  p_independently_observed_content text,
  p_reviewer_ref text,
  p_identity_issuer text,
  p_identity_subject_ref text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS TABLE(result text, event_id uuid, review_outcome text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  source_event app.evidence_artifact_transcription_events%ROWTYPE;
  existing app.evidence_artifact_transcription_review_events%ROWTYPE;
  inserted_id uuid;
  outcome text;
BEGIN
  IF p_transcription_event_id IS NULL
     OR p_cell_id IS NULL
     OR p_cell_id !~ '^NL-[1-9]-DL-[1-9]$'
     OR p_independently_observed_content IS NULL
     OR length(btrim(p_independently_observed_content)) NOT BETWEEN 1 AND 300
     OR p_reviewer_ref IS NULL
     OR p_identity_issuer IS NULL
     OR length(trim(p_identity_issuer)) NOT BETWEEN 1 AND 500
     OR p_identity_subject_ref IS NULL
     OR length(trim(p_identity_subject_ref)) NOT BETWEEN 1 AND 200
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[a-f0-9]{64}$' THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  SELECT * INTO source_event
  FROM app.evidence_artifact_transcription_events AS event
  WHERE event.event_id = p_transcription_event_id
    AND event.cell_id = p_cell_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'not_found'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF source_event.printed_content NOT IN (
    'R', 'S', 'D', '3% / 10 Vol', '3-6% / 10-20 Vol', '6% / 20 Vol', '9% / 30 Vol'
  ) OR p_independently_observed_content NOT IN (
    'R', 'S', 'D', '3% / 10 Vol', '3-6% / 10-20 Vol', '6% / 20 Vol', '9% / 30 Vol'
  ) THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  -- The same registered reviewer cannot transcribe and independently review one cell.
  IF p_reviewer_ref = source_event.reviewer_ref
     OR NOT app.verify_evidence_artifact_reviewer(
       p_reviewer_ref, p_identity_issuer, p_identity_subject_ref,
       'independent_reviewer', source_event.source_market_code,
       source_event.product_line_id, statement_timestamp()
     ) THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid, NULL::text;
    RETURN;
  END IF;

  SELECT * INTO existing
  FROM app.evidence_artifact_transcription_review_events AS event
  WHERE event.reviewer_ref = p_reviewer_ref
    AND event.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.event_id, existing.review_outcome;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::text;
    END IF;
    RETURN;
  END IF;

  outcome := CASE
    WHEN p_independently_observed_content = source_event.printed_content THEN 'MATCHED'
    ELSE 'DISCREPANCY'
  END;

  INSERT INTO app.evidence_artifact_transcription_review_events (
    transcription_event_id, source_id, source_artifact_sha256, product_line_id,
    source_market_code, page_number, section_name, cell_id, natural_level,
    desired_lift, transcribed_printed_content, independently_observed_content,
    review_outcome, reviewer_ref, identity_issuer, identity_subject_ref,
    idempotency_key, request_fingerprint
  ) VALUES (
    source_event.event_id, source_event.source_id, source_event.source_artifact_sha256,
    source_event.product_line_id, source_event.source_market_code, source_event.page_number,
    source_event.section_name, source_event.cell_id, source_event.natural_level,
    source_event.desired_lift, source_event.printed_content,
    p_independently_observed_content, outcome, p_reviewer_ref, p_identity_issuer,
    p_identity_subject_ref, p_idempotency_key, p_request_fingerprint
  )
  RETURNING app.evidence_artifact_transcription_review_events.event_id INTO inserted_id;

  RETURN QUERY SELECT 'created'::text, inserted_id, outcome;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing
  FROM app.evidence_artifact_transcription_review_events AS event
  WHERE event.reviewer_ref = p_reviewer_ref
    AND event.idempotency_key = p_idempotency_key;
  IF FOUND AND existing.request_fingerprint = p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text, existing.event_id, existing.review_outcome;
  ELSE
    RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::text;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_evidence_artifact_transcription_review_event(
  uuid,text,text,text,text,text,text,text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_evidence_artifact_transcription_review_event(
  uuid,text,text,text,text,text,text,text
) TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_artifact_transcription_review_events IS
  'Append-only independent visual comparison events for a specific transcriber claim. MATCHED means exact text agreement only; it is not professional approval or manufacturer confirmation.';
COMMENT ON FUNCTION app.append_evidence_artifact_transcription_review_event(
  uuid,text,text,text,text,text,text,text
) IS
  'Checks a distinct authenticated reviewer with active independent_reviewer scope, compares their original-artifact transcription to one exact transcriber event, and appends MATCHED or DISCREPANCY. No source or execution promotion occurs.';

COMMIT;
