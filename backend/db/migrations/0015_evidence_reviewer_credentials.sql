-- Operator-managed reviewer identity and qualification registry.
-- No personal data or raw credential documents are stored in this schema.
-- Runtime can execute one boolean verifier and cannot read or mutate registry rows.

CREATE TABLE app.evidence_reviewer_identities (
  reviewer_ref text PRIMARY KEY
    CHECK (reviewer_ref ~ '^reviewer:[A-Za-z0-9._:-]{1,112}$'),
  identity_issuer text NOT NULL CHECK (length(trim(identity_issuer)) BETWEEN 1 AND 160),
  identity_subject_ref text NOT NULL
    CHECK (identity_subject_ref ~ '^(subject|ref):[A-Za-z0-9._:/-]{1,140}$'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  UNIQUE (identity_issuer, identity_subject_ref)
);

CREATE TABLE app.evidence_reviewer_identity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  reviewer_ref text NOT NULL REFERENCES app.evidence_reviewer_identities(reviewer_ref) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('verified', 'rejected', 'suspended', 'revoked')),
  verification_method text NOT NULL CHECK (verification_method IN (
    'issuer_direct', 'issuer_public_registry', 'credential_document_review',
    'contractual_authority_confirmation'
  )),
  verification_reference text NOT NULL
    CHECK (verification_reference ~ '^[A-Za-z][A-Za-z0-9._-]{1,39}:[A-Za-z0-9._:/-]{1,200}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_identity_events_latest_idx
  ON app.evidence_reviewer_identity_events (reviewer_ref, effective_at DESC, event_sequence DESC);

CREATE TABLE app.evidence_reviewer_credentials (
  credential_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_ref text NOT NULL REFERENCES app.evidence_reviewer_identities(reviewer_ref) ON DELETE RESTRICT,
  reviewer_role text NOT NULL CHECK (reviewer_role IN (
    'qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer'
  )),
  credential_issuer text NOT NULL CHECK (length(trim(credential_issuer)) BETWEEN 1 AND 160),
  credential_reference text NOT NULL
    CHECK (credential_reference ~ '^(credential|ref):[A-Za-z0-9._:/-]{1,140}$'),
  market_codes text[] NOT NULL CHECK (
    cardinality(market_codes) > 0
    AND array_position(market_codes, NULL) IS NULL
    AND market_codes <@ ARRAY['JO','SA','PS','LB','SY','KW','IT']::text[]
  ),
  product_line_ids text[] NOT NULL CHECK (
    cardinality(product_line_ids) > 0
    AND array_position(product_line_ids, NULL) IS NULL
    AND array_position(product_line_ids, '') IS NULL
  ),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  CHECK (valid_until IS NULL OR valid_until > valid_from),
  UNIQUE (credential_issuer, credential_reference)
);
CREATE INDEX evidence_reviewer_credentials_reviewer_idx
  ON app.evidence_reviewer_credentials (reviewer_ref, reviewer_role);

CREATE TABLE app.evidence_reviewer_credential_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  credential_id uuid NOT NULL REFERENCES app.evidence_reviewer_credentials(credential_id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('verified', 'rejected', 'suspended', 'revoked')),
  verification_method text NOT NULL CHECK (verification_method IN (
    'issuer_direct', 'issuer_public_registry', 'credential_document_review',
    'contractual_authority_confirmation'
  )),
  verification_reference text NOT NULL
    CHECK (verification_reference ~ '^[A-Za-z][A-Za-z0-9._-]{1,39}:[A-Za-z0-9._:/-]{1,200}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

DO $block$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app.evidence_reviewer_identities',
    'app.evidence_reviewer_identity_events',
    'app.evidence_reviewer_credentials',
    'app.evidence_reviewer_credential_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', table_name);
  END LOOP;
END;
$block$;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only' USING ERRCODE = '55000';
END;
$function$;

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER evidence_reviewer_identity_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_reviewer_identities
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_reviewer_identity_events_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_reviewer_identity_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_reviewer_credentials_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_reviewer_credentials
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_reviewer_credential_events_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_reviewer_credential_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();

CREATE TRIGGER evidence_reviewer_identity_provenance
  BEFORE INSERT ON app.evidence_reviewer_identities
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();
CREATE TRIGGER evidence_reviewer_identity_event_provenance
  BEFORE INSERT ON app.evidence_reviewer_identity_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();
CREATE TRIGGER evidence_reviewer_credential_provenance
  BEFORE INSERT ON app.evidence_reviewer_credentials
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();
CREATE TRIGGER evidence_reviewer_credential_event_provenance
  BEFORE INSERT ON app.evidence_reviewer_credential_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();

CREATE FUNCTION app.verify_evidence_reviewer_credential(
  p_reviewer_ref text,
  p_reviewer_role text,
  p_review_scope text,
  p_market text,
  p_product_line text,
  p_reviewed_at timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT COALESCE((
    SELECT
      identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_reviewed_at
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= statement_timestamp()
      AND (credential.valid_until IS NULL OR credential.valid_until > statement_timestamp())
    FROM app.evidence_reviewer_identities AS identity
    JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= statement_timestamp()
        AND event.recorded_at <= statement_timestamp()
      ORDER BY event.effective_at DESC, event.event_sequence DESC LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= statement_timestamp()
        AND event.recorded_at <= statement_timestamp()
      ORDER BY event.effective_at DESC, event.event_sequence DESC LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND p_reviewed_at <= statement_timestamp()
  ), false);
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz) IS
  'Boolean-only verifier for identity and credential status at review and current database time, exact role/scope and validity. It does not contact issuers.';
