-- Per-stylist formula-request lifecycle lock.
-- This migration adds request/outcome records only. It does not generate or authorize formulas.
CREATE TABLE app.formula_requests (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  requested_by_user_subject text NOT NULL,
  client_ref text NOT NULL CHECK (client_ref ~ '^[A-Za-z0-9._:-]{8,120}$'),
  diagnosis_id text NOT NULL CHECK (length(trim(diagnosis_id)) BETWEEN 1 AND 120),
  service_key text NOT NULL CHECK (length(trim(service_key)) BETWEEN 1 AND 100),
  diagnosis_schema_version integer NOT NULL CHECK (diagnosis_schema_version > 0),
  market text NOT NULL CHECK (market IN ('IT', 'JO')),
  product_line_id text NOT NULL CHECK (product_line_id = 'moda-styling-125ml'),
  catalog_version text NOT NULL CHECK (length(trim(catalog_version)) BETWEEN 1 AND 100),
  rule_set_version text NOT NULL CHECK (length(trim(rule_set_version)) BETWEEN 1 AND 100),
  diagnosis_snapshot jsonb NOT NULL CHECK (jsonb_typeof(diagnosis_snapshot) = 'object'),
  request_key_hash text NOT NULL CHECK (request_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  requested_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, request_key_hash),
  UNIQUE (tenant_id, id, requested_by_user_subject),
  FOREIGN KEY (tenant_id, requested_by_user_subject)
    REFERENCES app.tenant_memberships (tenant_id, user_subject) ON DELETE RESTRICT
);

CREATE TABLE app.formula_request_locks (
  tenant_id uuid NOT NULL,
  requested_by_user_subject text NOT NULL,
  formula_request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, requested_by_user_subject),
  UNIQUE (tenant_id, formula_request_id),
  FOREIGN KEY (tenant_id, formula_request_id, requested_by_user_subject)
    REFERENCES app.formula_requests (tenant_id, id, requested_by_user_subject)
    ON DELETE RESTRICT
);

CREATE TABLE app.formula_request_outcomes (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  formula_request_id uuid NOT NULL,
  recorded_by_user_subject text NOT NULL,
  disposition text NOT NULL CHECK (disposition IN ('applied', 'not_applied')),
  actual_work jsonb,
  observed_result jsonb,
  not_applied_reason text,
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, formula_request_id)
    REFERENCES app.formula_requests (tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, formula_request_id),
  UNIQUE (tenant_id, idempotency_key_hash),
  CHECK (
    (disposition = 'applied'
      AND actual_work IS NOT NULL
      AND jsonb_typeof(actual_work) = 'object'
      AND observed_result IS NOT NULL
      AND jsonb_typeof(observed_result) = 'object'
      AND not_applied_reason IS NULL)
    OR
    (disposition = 'not_applied'
      AND actual_work IS NULL
      AND observed_result IS NULL
      AND not_applied_reason IS NOT NULL
      AND not_applied_reason IN (
        'client_cancelled', 'professional_declined',
        'product_unavailable', 'service_deferred', 'formula_not_issued', 'administrative_closure'
      ))
  )
);

CREATE INDEX formula_requests_tenant_stylist_recent_idx
  ON app.formula_requests (tenant_id, requested_by_user_subject, requested_at DESC);

ALTER TABLE app.formula_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.formula_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE app.formula_request_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.formula_request_locks FORCE ROW LEVEL SECURITY;
ALTER TABLE app.formula_request_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.formula_request_outcomes FORCE ROW LEVEL SECURITY;

CREATE POLICY formula_requests_member_read
  ON app.formula_requests FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND requested_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = formula_requests.tenant_id
        AND membership.user_subject = formula_requests.requested_by_user_subject
        AND membership.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = formula_requests.tenant_id AND tenant.status = 'active'
    )
  );

CREATE POLICY formula_requests_member_insert
  ON app.formula_requests FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND requested_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = formula_requests.tenant_id
        AND membership.user_subject = formula_requests.requested_by_user_subject
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = formula_requests.tenant_id AND tenant.status = 'active'
    )
  );

CREATE POLICY formula_request_locks_member_read
  ON app.formula_request_locks FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND requested_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = formula_request_locks.tenant_id
        AND membership.user_subject = formula_request_locks.requested_by_user_subject
        AND membership.status = 'active'
    )
  );

CREATE POLICY formula_request_locks_member_insert
  ON app.formula_request_locks FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND requested_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = formula_request_locks.tenant_id
        AND membership.user_subject = formula_request_locks.requested_by_user_subject
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
  );

-- Request and lock rows are append-only for the API runtime. Only the narrowly
-- scoped outcome function may release a lock.
GRANT SELECT, INSERT ON app.formula_requests, app.formula_request_locks TO colorist_api_runtime;

CREATE ROLE colorist_formula_lifecycle_writer NOLOGIN NOINHERIT BYPASSRLS;
GRANT USAGE ON SCHEMA app, audit TO colorist_formula_lifecycle_writer;
GRANT SELECT ON app.tenants, app.tenant_memberships, app.formula_requests,
  app.formula_request_locks, app.formula_request_outcomes
  TO colorist_formula_lifecycle_writer;
GRANT INSERT ON app.formula_request_outcomes, audit.events
  TO colorist_formula_lifecycle_writer;
GRANT DELETE ON app.formula_request_locks TO colorist_formula_lifecycle_writer;
GRANT CREATE ON SCHEMA app TO colorist_formula_lifecycle_writer;

SET ROLE colorist_formula_lifecycle_writer;
CREATE FUNCTION app.record_formula_request_outcome(
  p_outcome_id uuid,
  p_audit_event_id uuid,
  p_tenant_id uuid,
  p_formula_request_id uuid,
  p_disposition text,
  p_actual_work jsonb,
  p_observed_result jsonb,
  p_not_applied_reason text,
  p_idempotency_key_hash text,
  p_request_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_role text;
  v_requester text;
  v_existing_fingerprint text;
  v_existing_request uuid;
  v_deleted_count integer;
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN 'not_found';
  END IF;

  IF p_idempotency_key_hash IS NULL OR p_idempotency_key_hash !~ '^[0-9a-f]{64}$'
     OR p_request_fingerprint IS NULL OR p_request_fingerprint !~ '^[0-9a-f]{64}$'
     OR p_disposition IS NULL
     OR p_disposition NOT IN ('applied', 'not_applied') THEN
    RAISE EXCEPTION 'invalid_formula_outcome_request' USING ERRCODE = '22023';
  END IF;

  IF p_disposition = 'applied' THEN
    IF p_actual_work IS NULL
       OR jsonb_typeof(p_actual_work) IS DISTINCT FROM 'object'
       OR p_observed_result IS NULL
       OR jsonb_typeof(p_observed_result) IS DISTINCT FROM 'object'
       OR p_not_applied_reason IS NOT NULL THEN
      RAISE EXCEPTION 'invalid_applied_formula_outcome' USING ERRCODE = '22023';
    END IF;
  ELSIF p_actual_work IS NOT NULL OR p_observed_result IS NOT NULL
     OR p_not_applied_reason IS NULL
     OR p_not_applied_reason NOT IN (
       'client_cancelled', 'professional_declined',
       'product_unavailable', 'service_deferred', 'formula_not_issued', 'administrative_closure'
     ) THEN
    RAISE EXCEPTION 'invalid_not_applied_formula_outcome' USING ERRCODE = '22023';
  END IF;

  SELECT membership.role INTO v_role
  FROM app.tenant_memberships AS membership
  INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
  WHERE membership.tenant_id = p_tenant_id
    AND membership.user_subject = v_subject
    AND membership.status = 'active'
    AND tenant.status = 'active'
  LIMIT 1;

  IF v_role IS NULL OR v_role NOT IN ('owner', 'admin', 'colorist', 'assistant') THEN
    RETURN 'not_found';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':formula-outcome:' || p_idempotency_key_hash, 0)
  );

  SELECT request_fingerprint, formula_request_id
    INTO v_existing_fingerprint, v_existing_request
  FROM app.formula_request_outcomes
  WHERE tenant_id = p_tenant_id
    AND idempotency_key_hash = p_idempotency_key_hash
  LIMIT 1;

  IF FOUND THEN
    RETURN CASE
      WHEN v_existing_fingerprint = p_request_fingerprint
        AND v_existing_request = p_formula_request_id THEN 'replayed'
      ELSE 'conflict'
    END;
  END IF;

  SELECT requested_by_user_subject INTO v_requester
  FROM app.formula_requests
  WHERE tenant_id = p_tenant_id AND id = p_formula_request_id;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  IF v_requester <> v_subject THEN
    IF NOT (v_role IN ('owner', 'admin')
      AND p_disposition = 'not_applied'
      AND p_not_applied_reason = 'administrative_closure') THEN
      RETURN 'not_found';
    END IF;
  END IF;

  -- Serialize outcome recording with request creation using the same per-stylist
  -- transaction advisory lock. This avoids granting UPDATE solely for row locks.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      p_tenant_id::text || ':formula-request-stylist:' || v_requester,
      0
    )
  );

  IF EXISTS (
    SELECT 1 FROM app.formula_request_outcomes
    WHERE tenant_id = p_tenant_id AND formula_request_id = p_formula_request_id
  ) THEN
    RETURN 'conflict';
  END IF;

  PERFORM 1
  FROM app.formula_request_locks
  WHERE tenant_id = p_tenant_id
    AND requested_by_user_subject = v_requester
    AND formula_request_id = p_formula_request_id;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  INSERT INTO app.formula_request_outcomes (
    id, tenant_id, formula_request_id, recorded_by_user_subject,
    disposition, actual_work, observed_result, not_applied_reason,
    idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_outcome_id, p_tenant_id, p_formula_request_id, v_subject,
    p_disposition, p_actual_work, p_observed_result, p_not_applied_reason,
    p_idempotency_key_hash, p_request_fingerprint
  );

  DELETE FROM app.formula_request_locks
  WHERE tenant_id = p_tenant_id
    AND requested_by_user_subject = v_requester
    AND formula_request_id = p_formula_request_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count <> 1 THEN
    RAISE EXCEPTION 'formula_request_lock_release_failed' USING ERRCODE = '40001';
  END IF;

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    p_audit_event_id, p_tenant_id, v_subject,
    CASE WHEN p_disposition = 'applied'
      THEN 'formula_request.outcome_recorded'
      ELSE 'formula_request.not_applied'
    END,
    'formula_request', p_formula_request_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;
RESET ROLE;

REVOKE CREATE ON SCHEMA app FROM colorist_formula_lifecycle_writer;
REVOKE ALL ON FUNCTION app.record_formula_request_outcome(
  uuid, uuid, uuid, uuid, text, jsonb, jsonb, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.record_formula_request_outcome(
  uuid, uuid, uuid, uuid, text, jsonb, jsonb, text, text, text
) TO colorist_api_runtime;

COMMENT ON TABLE app.formula_requests IS
  'Immutable, tenant-scoped formula request envelope. It records diagnosis and source versions; it does not assert that a formula was generated or approved.';
COMMENT ON TABLE app.formula_request_locks IS
  'One active pending-outcome request per tenant and stylist. Only the controlled outcome function can release the lock.';
COMMENT ON TABLE app.formula_request_outcomes IS
  'Append-only actual-work and observed-result record, or an explicit not-applied terminal exception. No recommendation snapshot is overwritten.';
COMMENT ON FUNCTION app.record_formula_request_outcome(
  uuid, uuid, uuid, uuid, text, jsonb, jsonb, text, text, text
) IS
  'Atomically appends an actual outcome or explicit not-applied exception, audits the action, and releases exactly one stylist lock. The API runtime has EXECUTE only.';
