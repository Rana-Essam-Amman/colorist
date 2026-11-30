-- Operator-managed reviewer identity and credential registry.
-- Runtime receives EXECUTE on one boolean verifier; registry rows remain private.
CREATE TABLE app.evidence_reviewer_identities (
  reviewer_ref text PRIMARY KEY
    CHECK (reviewer_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$'),
  identity_issuer text NOT NULL
    CHECK (length(trim(identity_issuer)) BETWEEN 1 AND 160),
  identity_subject_ref text NOT NULL
    CHECK (identity_subject_ref ~ '^(subject|ref):[A-Za-z0-9._:/-]{1,140},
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
  verification_reference text NOT NULL CHECK (verification_reference ~ '^[A-Za-z][A-Za-z0-9._-]{1,39}:[A-Za-z0-9._:/-]{1,200},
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^(credential|ref):[A-Za-z0-9._:/-]{1,140},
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$'),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$'),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^(credential|ref):[A-Za-z0-9._:/-]{1,140},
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$'),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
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
  credential_reference text NOT NULL CHECK (credential_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$'),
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
  verification_reference text NOT NULL CHECK (length(trim(verification_reference)) BETWEEN 1 AND 240),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);
CREATE INDEX evidence_reviewer_credential_events_latest_idx
  ON app.evidence_reviewer_credential_events (credential_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_reviewer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_identity_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_reviewer_credential_events FORCE ROW LEVEL SECURITY;

CREATE FUNCTION app.reject_evidence_reviewer_registry_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'evidence_reviewer_registry_is_append_only'
    USING ERRCODE = '55000';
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

CREATE FUNCTION app.stamp_evidence_reviewer_registry_provenance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  NEW.recorded_by_database_role := session_user;
  RETURN NEW;
END;
$function$;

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
  p_reviewed_at timestamptz,
  p_as_of timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM app.evidence_reviewer_identities AS identity
    INNER JOIN app.evidence_reviewer_credentials AS credential
      ON credential.reviewer_ref = identity.reviewer_ref
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_identity_events AS event
      WHERE event.reviewer_ref = identity.reviewer_ref
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_reviewer_credential_events AS event
      WHERE event.credential_id = credential.credential_id
        AND event.effective_at <= p_as_of
        AND event.recorded_at <= p_as_of
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS credential_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND credential.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('qualified_colorist', 'manufacturer_representative', 'regulatory_reviewer')
      AND p_market = ANY (credential.market_codes)
      AND p_product_line = ANY (credential.product_line_ids)
      AND p_review_scope = 'market=' || p_market || ';productLine=' || p_product_line
      AND identity_at_review.decision = 'verified'
      AND identity_now.decision = 'verified'
      AND credential_at_review.decision = 'verified'
      AND credential_now.decision = 'verified'
      AND identity.recorded_at <= p_reviewed_at
      AND identity.recorded_at <= p_as_of
      AND credential.recorded_at <= p_reviewed_at
      AND credential.recorded_at <= p_as_of
      AND p_reviewed_at <= p_as_of
      AND p_as_of <= statement_timestamp()
      AND credential.valid_from <= p_reviewed_at
      AND (credential.valid_until IS NULL OR credential.valid_until > p_reviewed_at)
      AND credential.valid_from <= p_as_of
      AND (credential.valid_until IS NULL OR credential.valid_until > p_as_of)
  );
$function$;

REVOKE ALL ON FUNCTION app.reject_evidence_reviewer_registry_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_evidence_reviewer_registry_provenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_reviewer_identities IS
  'Operator-provisioned opaque reviewer identity references. No personal names or contact details belong here; runtime has no direct table access.';
COMMENT ON COLUMN app.evidence_reviewer_identities.identity_subject_ref IS
  'Opaque issuer subject reference only; never store an email, legal name, national ID, or raw identity document here.';
COMMENT ON COLUMN app.evidence_reviewer_credentials.credential_reference IS
  'Opaque pointer to restricted credential evidence; never store a raw license number, personal identifier, or credential document.';
COMMENT ON COLUMN app.evidence_reviewer_identity_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON COLUMN app.evidence_reviewer_credential_events.verification_reference IS
  'Opaque pointer to restricted verification evidence; no personal data, document contents, or access tokens.';
COMMENT ON TABLE app.evidence_reviewer_credentials IS
  'Operator-provisioned credential metadata and exact market/product-line scope. Issuer references are evidence pointers, not independent proof by themselves.';
COMMENT ON FUNCTION app.verify_evidence_reviewer_credential(text,text,text,text,text,timestamptz,timestamptz) IS
  'Returns only a boolean after checking identity and credential verification events, role, exact review scope, market/product scope, and validity at review and current assessment time. Operator events record externally checked evidence; this function does not contact issuers.';
