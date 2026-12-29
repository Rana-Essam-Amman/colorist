-- Authenticated, append-only transcription claims for the Oxi-Cream selector.
-- This records what an authorized transcriber reports seeing; it does not
-- independently verify the source bytes, transcription, technical meaning, or execution safety.

BEGIN;

CREATE TABLE app.evidence_artifact_transcription_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id text NOT NULL CHECK (source_id = 'SRC-ELGON-MODA-ITALY-PDF'),
  source_artifact_sha256 text NOT NULL
    CHECK (source_artifact_sha256 = 'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e'),
  product_line_id text NOT NULL CHECK (product_line_id = 'Moda&Styling'),
  source_market_code text NOT NULL CHECK (source_market_code = 'IT'),
  target_market_code text CHECK (target_market_code IS NULL),
  revision_status text NOT NULL CHECK (revision_status = 'unknown'),
  page_number integer NOT NULL CHECK (page_number = 12),
  section_name text NOT NULL CHECK (section_name = 'Oxi-Cream selector'),
  cell_id text NOT NULL CHECK (cell_id ~ '^NL-[1-9]-DL-[1-9]$'),
  natural_level smallint NOT NULL CHECK (natural_level BETWEEN 1 AND 9),
  desired_lift smallint NOT NULL CHECK (desired_lift BETWEEN 1 AND 9),
  printed_content text NOT NULL CHECK (length(btrim(printed_content)) BETWEEN 1 AND 300),
  technical_interpretation text CHECK (technical_interpretation IS NULL),
  transcription_status text NOT NULL DEFAULT 'TRANSCRIBED'
    CHECK (transcription_status = 'TRANSCRIBED'),
  independent_review_status text NOT NULL DEFAULT 'NOT_REVIEWED'
    CHECK (independent_review_status = 'NOT_REVIEWED'),
  execution_status text NOT NULL DEFAULT 'not_executable'
    CHECK (execution_status = 'not_executable'),
  reviewer_ref text NOT NULL
    REFERENCES app.evidence_reviewer_identities(reviewer_ref) ON DELETE RESTRICT,
  identity_issuer text NOT NULL CHECK (length(trim(identity_issuer)) BETWEEN 1 AND 500),
  identity_subject_ref text NOT NULL CHECK (length(trim(identity_subject_ref)) BETWEEN 1 AND 200),
  reviewer_role text NOT NULL DEFAULT 'transcriber' CHECK (reviewer_role = 'transcriber'),
  review_method text NOT NULL DEFAULT 'self_attested_original_artifact_visual_inspection'
    CHECK (review_method = 'self_attested_original_artifact_visual_inspection'),
  reviewed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  idempotency_key text NOT NULL CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{16,160}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  CHECK (cell_id = 'NL-' || natural_level::text || '-DL-' || desired_lift::text),
  UNIQUE (reviewer_ref, idempotency_key)
);

CREATE INDEX evidence_artifact_transcription_source_cell_idx
  ON app.evidence_artifact_transcription_events
    (source_id, source_artifact_sha256, cell_id, reviewed_at DESC);

ALTER TABLE app.evidence_artifact_transcription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_artifact_transcription_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON app.evidence_artifact_transcription_events
  FROM PUBLIC, colorist_api_runtime, colorist_membership_resolver;

CREATE TRIGGER evidence_artifact_transcription_events_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_artifact_transcription_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_transcription_events_no_truncate
  BEFORE TRUNCATE ON app.evidence_artifact_transcription_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_transcription_events_provenance
  BEFORE INSERT ON app.evidence_artifact_transcription_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();

CREATE FUNCTION app.append_evidence_artifact_transcription_event(
  p_source_id text,
  p_source_artifact_sha256 text,
  p_product_line_id text,
  p_source_market_code text,
  p_page_number integer,
  p_section_name text,
  p_cell_id text,
  p_natural_level integer,
  p_desired_lift integer,
  p_printed_content text,
  p_reviewer_ref text,
  p_identity_issuer text,
  p_identity_subject_ref text,
  p_idempotency_key text,
  p_request_fingerprint text
)
RETURNS TABLE(result text, event_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  existing app.evidence_artifact_transcription_events%ROWTYPE;
  inserted_id uuid;
BEGIN
  IF p_source_id IS DISTINCT FROM 'SRC-ELGON-MODA-ITALY-PDF'
     OR p_source_artifact_sha256 IS DISTINCT FROM 'c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e'
     OR p_product_line_id IS DISTINCT FROM 'Moda&Styling'
     OR p_source_market_code IS DISTINCT FROM 'IT'
     OR p_page_number IS DISTINCT FROM 12
     OR p_section_name IS DISTINCT FROM 'Oxi-Cream selector'
     OR p_natural_level NOT BETWEEN 1 AND 9
     OR p_desired_lift NOT BETWEEN 1 AND 9
     OR p_cell_id IS DISTINCT FROM ('NL-' || p_natural_level::text || '-DL-' || p_desired_lift::text)
     OR p_printed_content IS NULL
     OR length(btrim(p_printed_content)) NOT BETWEEN 1 AND 300
     OR p_reviewer_ref IS NULL
     OR p_identity_issuer IS NULL
     OR length(trim(p_identity_issuer)) NOT BETWEEN 1 AND 500
     OR p_identity_subject_ref IS NULL
     OR length(trim(p_identity_subject_ref)) NOT BETWEEN 1 AND 200
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[a-f0-9]{64}$' THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid;
    RETURN;
  END IF;

  IF NOT app.verify_evidence_artifact_reviewer(
    p_reviewer_ref, p_identity_issuer, p_identity_subject_ref,
    'transcriber', 'IT', 'Moda&Styling', statement_timestamp()
  ) THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO existing
  FROM app.evidence_artifact_transcription_events AS event
  WHERE event.reviewer_ref = p_reviewer_ref
    AND event.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.event_id;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid;
    END IF;
    RETURN;
  END IF;

  INSERT INTO app.evidence_artifact_transcription_events (
    source_id, source_artifact_sha256, product_line_id, source_market_code,
    revision_status, page_number, section_name, cell_id, natural_level, desired_lift,
    printed_content, reviewer_ref, identity_issuer, identity_subject_ref,
    idempotency_key, request_fingerprint
  ) VALUES (
    p_source_id, p_source_artifact_sha256, p_product_line_id, p_source_market_code,
    'unknown', p_page_number, p_section_name, p_cell_id, p_natural_level, p_desired_lift,
    p_printed_content, p_reviewer_ref, p_identity_issuer, p_identity_subject_ref,
    p_idempotency_key, p_request_fingerprint
  )
  RETURNING app.evidence_artifact_transcription_events.event_id INTO inserted_id;

  RETURN QUERY SELECT 'created'::text, inserted_id;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing
  FROM app.evidence_artifact_transcription_events AS event
  WHERE event.reviewer_ref = p_reviewer_ref
    AND event.idempotency_key = p_idempotency_key;
  IF FOUND AND existing.request_fingerprint = p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text, existing.event_id;
  ELSE
    RETURN QUERY SELECT 'conflict'::text, NULL::uuid;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_evidence_artifact_transcription_event(
  text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_evidence_artifact_transcription_event(
  text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text
) TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_artifact_transcription_events IS
  'Append-only transcriber-submitted text claims for the fixed Oxi-Cream source locator. Does not assert independent verification, source-byte possession, technical interpretation, or execution safety.';
COMMENT ON FUNCTION app.append_evidence_artifact_transcription_event(
  text,text,text,text,integer,text,text,integer,integer,text,text,text,text,text,text
) IS
  'Atomically checks the authenticated reviewer identity and active transcriber scope, then appends an idempotent transcription claim. Returns only created/replayed/conflict/forbidden/invalid and an opaque event UUID.';

COMMIT;
