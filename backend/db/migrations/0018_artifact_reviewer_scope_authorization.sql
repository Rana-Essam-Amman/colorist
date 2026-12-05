-- Operator-managed artifact reviewer role/scope authorization.
-- This authorizes an authenticated identity to submit a bounded review event;
-- it does not assert professional qualification or manufacturer authority.

BEGIN;

CREATE TABLE app.evidence_artifact_reviewer_scope_grants (
  scope_grant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_ref text NOT NULL
    REFERENCES app.evidence_reviewer_identities(reviewer_ref) ON DELETE RESTRICT,
  reviewer_role text NOT NULL CHECK (reviewer_role IN ('transcriber', 'independent_reviewer')),
  market_code text NOT NULL CHECK (market_code IN ('JO', 'SA', 'PS', 'LB', 'SY', 'KW', 'IT')),
  product_line_id text NOT NULL CHECK (length(trim(product_line_id)) BETWEEN 1 AND 120),
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user,
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE INDEX evidence_artifact_reviewer_scope_lookup_idx
  ON app.evidence_artifact_reviewer_scope_grants
    (reviewer_ref, reviewer_role, market_code, product_line_id, valid_from DESC);

CREATE TABLE app.evidence_artifact_reviewer_scope_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  scope_grant_id uuid NOT NULL
    REFERENCES app.evidence_artifact_reviewer_scope_grants(scope_grant_id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('granted', 'revoked')),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by_database_role name NOT NULL DEFAULT session_user
);

CREATE INDEX evidence_artifact_reviewer_scope_events_latest_idx
  ON app.evidence_artifact_reviewer_scope_events
    (scope_grant_id, effective_at DESC, event_sequence DESC);

ALTER TABLE app.evidence_artifact_reviewer_scope_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_artifact_reviewer_scope_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_artifact_reviewer_scope_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.evidence_artifact_reviewer_scope_events FORCE ROW LEVEL SECURITY;

REVOKE ALL ON app.evidence_artifact_reviewer_scope_grants FROM PUBLIC, colorist_api_runtime, colorist_membership_resolver;
REVOKE ALL ON app.evidence_artifact_reviewer_scope_events FROM PUBLIC, colorist_api_runtime, colorist_membership_resolver;

CREATE TRIGGER evidence_artifact_reviewer_scope_grants_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_artifact_reviewer_scope_grants
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_reviewer_scope_events_immutable
  BEFORE UPDATE OR DELETE ON app.evidence_artifact_reviewer_scope_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();

CREATE TRIGGER evidence_artifact_reviewer_scope_grants_no_truncate
  BEFORE TRUNCATE ON app.evidence_artifact_reviewer_scope_grants
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();
CREATE TRIGGER evidence_artifact_reviewer_scope_events_no_truncate
  BEFORE TRUNCATE ON app.evidence_artifact_reviewer_scope_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_evidence_reviewer_registry_mutation();

CREATE TRIGGER evidence_artifact_reviewer_scope_grants_provenance
  BEFORE INSERT ON app.evidence_artifact_reviewer_scope_grants
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();
CREATE TRIGGER evidence_artifact_reviewer_scope_events_provenance
  BEFORE INSERT ON app.evidence_artifact_reviewer_scope_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_evidence_reviewer_registry_provenance();

CREATE FUNCTION app.verify_evidence_artifact_reviewer(
  p_reviewer_ref text,
  p_identity_issuer text,
  p_identity_subject_ref text,
  p_reviewer_role text,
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
      AND scope_at_review.decision = 'granted'
      AND scope_now.decision = 'granted'
      AND identity.recorded_at <= p_reviewed_at
      AND scope_grant.recorded_at <= p_reviewed_at
      AND scope_grant.valid_from <= p_reviewed_at
      AND (scope_grant.valid_until IS NULL OR scope_grant.valid_until > p_reviewed_at)
      AND scope_grant.valid_from <= statement_timestamp()
      AND (scope_grant.valid_until IS NULL OR scope_grant.valid_until > statement_timestamp())
    FROM app.evidence_reviewer_identities AS identity
    JOIN app.evidence_artifact_reviewer_scope_grants AS scope_grant
      ON scope_grant.reviewer_ref = identity.reviewer_ref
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
        AND event.effective_at <= statement_timestamp()
        AND event.recorded_at <= statement_timestamp()
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS identity_now
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_artifact_reviewer_scope_events AS event
      WHERE event.scope_grant_id = scope_grant.scope_grant_id
        AND event.effective_at <= p_reviewed_at
        AND event.recorded_at <= p_reviewed_at
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS scope_at_review
    CROSS JOIN LATERAL (
      SELECT event.decision
      FROM app.evidence_artifact_reviewer_scope_events AS event
      WHERE event.scope_grant_id = scope_grant.scope_grant_id
        AND event.effective_at <= statement_timestamp()
        AND event.recorded_at <= statement_timestamp()
      ORDER BY event.effective_at DESC, event.event_sequence DESC
      LIMIT 1
    ) AS scope_now
    WHERE identity.reviewer_ref = p_reviewer_ref
      AND identity.identity_issuer = p_identity_issuer
      AND identity.identity_subject_ref = p_identity_subject_ref
      AND scope_grant.reviewer_role = p_reviewer_role
      AND p_reviewer_role IN ('transcriber', 'independent_reviewer')
      AND scope_grant.market_code = p_market
      AND p_market IN ('JO', 'SA', 'PS', 'LB', 'SY', 'KW', 'IT')
      AND scope_grant.product_line_id = p_product_line
      AND length(trim(p_product_line)) BETWEEN 1 AND 120
      AND p_reviewed_at <= statement_timestamp()
    LIMIT 1
  ), false);
$function$;

REVOKE ALL ON FUNCTION app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz)
  TO colorist_api_runtime;

COMMENT ON TABLE app.evidence_artifact_reviewer_scope_grants IS
  'Operator-provisioned artifact-review role and exact market/product-line scope. Role assignment is not professional qualification or manufacturer authority.';
COMMENT ON TABLE app.evidence_artifact_reviewer_scope_events IS
  'Append-only grant/revocation history for artifact-review role scopes; effective and recorded times are both evaluated.';
COMMENT ON FUNCTION app.verify_evidence_artifact_reviewer(text,text,text,text,text,text,timestamptz) IS
  'Boolean-only check that the supplied verified identity matches the reviewer reference and held an active artifact-review role/scope at review time and now. Does not verify that source bytes were viewed or that a review event was submitted.';

COMMIT;
