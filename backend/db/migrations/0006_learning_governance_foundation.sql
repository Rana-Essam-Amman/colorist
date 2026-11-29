-- Persistent, versioned salon learning participation and jurisdiction governance.
-- All three tables are closed to application roles. The API receives only narrowly
-- scoped SECURITY DEFINER functions that re-check the verified tenant subject and role.

CREATE TABLE app.tenant_learning_participation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('granted', 'denied', 'revoked')),
  agreement_version text NOT NULL CHECK (agreement_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  actor_user_subject text NOT NULL CHECK (length(actor_user_subject) BETWEEN 1 AND 200),
  decided_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX tenant_learning_participation_latest_idx
  ON app.tenant_learning_participation_events (tenant_id, event_sequence DESC);

CREATE TABLE app.tenant_jurisdiction_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  event_kind text NOT NULL CHECK (event_kind IN ('set', 'cleared')),
  jurisdiction_code text,
  actor_user_subject text NOT NULL CHECK (length(actor_user_subject) BETWEEN 1 AND 200),
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  idempotency_key_hash text NOT NULL CHECK (idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  CHECK (
    (event_kind = 'set' AND jurisdiction_code IS NOT NULL AND jurisdiction_code ~ '^[A-Z]{2}
    OR (event_kind = 'cleared' AND jurisdiction_code IS NULL)
  ),
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX tenant_jurisdiction_latest_idx
  ON app.tenant_jurisdiction_events (tenant_id, event_sequence DESC);

-- This is an operator-managed legal/transfer approval history, not a country
-- auto-allowlist. It is intentionally empty after migration and inaccessible to
-- all application runtime roles.
CREATE TABLE app.learning_jurisdiction_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  jurisdiction_code text NOT NULL CHECK (jurisdiction_code ~ '^[A-Z]{2}$'),
  decision text NOT NULL CHECK (decision IN ('approved', 'suspended', 'revoked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  UNIQUE (jurisdiction_code, approval_version)
);
CREATE INDEX learning_jurisdiction_approval_latest_idx
  ON app.learning_jurisdiction_approval_events (jurisdiction_code, event_sequence DESC);

ALTER TABLE app.tenant_learning_participation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_learning_participation_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_jurisdiction_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_jurisdiction_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_jurisdiction_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_jurisdiction_approval_events FORCE ROW LEVEL SECURITY;

-- No RLS policies and no table grants are intentional. Access is only through the
-- explicit functions below; global jurisdiction approvals remain operator-only.
CREATE FUNCTION app.reject_learning_governance_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_governance_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER tenant_learning_participation_append_only
  BEFORE UPDATE OR DELETE ON app.tenant_learning_participation_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();
CREATE TRIGGER tenant_jurisdiction_append_only
  BEFORE UPDATE OR DELETE ON app.tenant_jurisdiction_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();
CREATE TRIGGER learning_jurisdiction_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_jurisdiction_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();

CREATE FUNCTION app.stamp_learning_jurisdiction_approval_recorded_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.recorded_at := clock_timestamp();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER learning_jurisdiction_approval_server_timestamp
  BEFORE INSERT ON app.learning_jurisdiction_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.stamp_learning_jurisdiction_approval_recorded_at();

CREATE FUNCTION app.read_tenant_learning_governance(p_tenant_id uuid)
RETURNS TABLE (
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_declared_at timestamptz,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_recorded_at timestamptz,
  jurisdiction_approval_reference text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH participation AS (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ),
  jurisdiction AS (
    SELECT event.jurisdiction_code, event.recorded_at
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ),
  approval AS (
    SELECT event.decision, event.approval_version, event.effective_at, event.recorded_at, event.approval_reference
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = (SELECT jurisdiction.jurisdiction_code FROM jurisdiction)
    ORDER BY event.event_sequence DESC
    LIMIT 1
  )
  SELECT participation.decision,
         participation.agreement_version,
         participation.decided_at,
         jurisdiction.jurisdiction_code,
         jurisdiction.recorded_at,
         approval.decision,
         approval.approval_version,
         approval.effective_at,
         approval.recorded_at,
         approval.approval_reference
  FROM (SELECT 1) AS singleton
  LEFT JOIN participation ON true
  LEFT JOIN jurisdiction ON true
  LEFT JOIN approval ON true;
END;
$function$;

CREATE FUNCTION app.record_tenant_learning_participation(
  p_tenant_id uuid,
  p_decision text,
  p_agreement_version text,
  p_idempotency_key text,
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
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('granted', 'denied', 'revoked')
     OR p_agreement_version IS NULL
     OR p_agreement_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_participation_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-participation', 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.tenant_learning_participation_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.tenant_learning_participation_events (
    tenant_id, decision, agreement_version, actor_user_subject,
    decided_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_decision, p_agreement_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'tenant.learning_participation.recorded', 'tenant_learning_governance',
    p_tenant_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

CREATE FUNCTION app.record_tenant_learning_jurisdiction(
  p_tenant_id uuid,
  p_jurisdiction_code text,
  p_idempotency_key text,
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
  v_key_hash text;
  v_existing_fingerprint text;
  v_event_kind text;
BEGIN
  IF (p_jurisdiction_code IS NOT NULL AND p_jurisdiction_code !~ '^[A-Z]{2}$')
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_jurisdiction_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-jurisdiction', 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.tenant_jurisdiction_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  v_event_kind := CASE WHEN p_jurisdiction_code IS NULL THEN 'cleared' ELSE 'set' END;
  INSERT INTO app.tenant_jurisdiction_events (
    tenant_id, event_kind, jurisdiction_code, actor_user_subject,
    recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, v_event_kind, p_jurisdiction_code, v_subject,
    clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'tenant.learning_jurisdiction.recorded', 'tenant_learning_governance',
    p_tenant_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_governance_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.stamp_learning_jurisdiction_approval_recorded_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_tenant_learning_governance(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_tenant_learning_governance(uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text)
  TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.tenant_learning_participation_events IS
  'Append-only, versioned salon participation decisions. Idempotency keys are stored only as SHA-256 hashes.';
COMMENT ON TABLE app.tenant_jurisdiction_events IS
  'Append-only tenant jurisdiction declarations. A declaration does not imply legal or learning eligibility.';
COMMENT ON TABLE app.learning_jurisdiction_approval_events IS
  'Operator-managed, append-only legal/transfer approval history. Empty by default; no country is approved by migration.';
COMMENT ON FUNCTION app.read_tenant_learning_governance(uuid) IS
  'Returns minimal current governance state only for the active tenant membership in transaction-local verified context.';
COMMENT ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text) IS
  'Appends an idempotent owner/admin salon participation decision using the verified transaction-local subject and server time.';
COMMENT ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text) IS
  'Appends an idempotent owner/admin tenant jurisdiction declaration or clear event; it never grants legal approval.';
)
    OR (event_kind = 'cleared' AND jurisdiction_code IS NULL)
  ),
  UNIQUE (tenant_id, idempotency_key_hash)
);
CREATE INDEX tenant_jurisdiction_latest_idx
  ON app.tenant_jurisdiction_events (tenant_id, event_sequence DESC);

-- This is an operator-managed legal/transfer approval history, not a country
-- auto-allowlist. It is intentionally empty after migration and inaccessible to
-- all application runtime roles.
CREATE TABLE app.learning_jurisdiction_approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  jurisdiction_code text NOT NULL CHECK (jurisdiction_code ~ '^[A-Z]{2}$'),
  decision text NOT NULL CHECK (decision IN ('approved', 'suspended', 'revoked')),
  approval_version text NOT NULL CHECK (approval_version ~ '^[A-Za-z0-9._:-]{1,80}$'),
  approval_reference text NOT NULL CHECK (approval_reference ~ '^[A-Za-z0-9._:/-]{1,160}$'),
  effective_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  UNIQUE (jurisdiction_code, approval_version)
);
CREATE INDEX learning_jurisdiction_approval_latest_idx
  ON app.learning_jurisdiction_approval_events (jurisdiction_code, event_sequence DESC);

ALTER TABLE app.tenant_learning_participation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_learning_participation_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_jurisdiction_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_jurisdiction_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.learning_jurisdiction_approval_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.learning_jurisdiction_approval_events FORCE ROW LEVEL SECURITY;

-- No RLS policies and no table grants are intentional. Access is only through the
-- explicit functions below; global jurisdiction approvals remain operator-only.
CREATE FUNCTION app.reject_learning_governance_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'learning_governance_events_are_append_only'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER tenant_learning_participation_append_only
  BEFORE UPDATE OR DELETE ON app.tenant_learning_participation_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();
CREATE TRIGGER tenant_jurisdiction_append_only
  BEFORE UPDATE OR DELETE ON app.tenant_jurisdiction_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();
CREATE TRIGGER learning_jurisdiction_approval_append_only
  BEFORE UPDATE OR DELETE ON app.learning_jurisdiction_approval_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_learning_governance_mutation();

CREATE FUNCTION app.read_tenant_learning_governance(p_tenant_id uuid)
RETURNS TABLE (
  participation_decision text,
  participation_agreement_version text,
  participation_decided_at timestamptz,
  jurisdiction_code text,
  jurisdiction_approval_decision text,
  jurisdiction_approval_version text,
  jurisdiction_approval_effective_at timestamptz,
  jurisdiction_approval_reference text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
BEGIN
  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND tenant.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH participation AS (
    SELECT event.decision, event.agreement_version, event.decided_at
    FROM app.tenant_learning_participation_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ),
  jurisdiction AS (
    SELECT event.jurisdiction_code
    FROM app.tenant_jurisdiction_events AS event
    WHERE event.tenant_id = p_tenant_id
    ORDER BY event.event_sequence DESC
    LIMIT 1
  ),
  approval AS (
    SELECT event.decision, event.approval_version, event.effective_at, event.approval_reference
    FROM app.learning_jurisdiction_approval_events AS event
    WHERE event.jurisdiction_code = (SELECT jurisdiction.jurisdiction_code FROM jurisdiction)
    ORDER BY event.event_sequence DESC
    LIMIT 1
  )
  SELECT participation.decision,
         participation.agreement_version,
         participation.decided_at,
         jurisdiction.jurisdiction_code,
         approval.decision,
         approval.approval_version,
         approval.effective_at,
         approval.approval_reference
  FROM (SELECT 1) AS singleton
  LEFT JOIN participation ON true
  LEFT JOIN jurisdiction ON true
  LEFT JOIN approval ON true;
END;
$function$;

CREATE FUNCTION app.record_tenant_learning_participation(
  p_tenant_id uuid,
  p_decision text,
  p_agreement_version text,
  p_idempotency_key text,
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
  v_key_hash text;
  v_existing_fingerprint text;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('granted', 'denied', 'revoked')
     OR p_agreement_version IS NULL
     OR p_agreement_version !~ '^[A-Za-z0-9._:-]{1,80}$'
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_participation_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-participation', 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.tenant_learning_participation_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  INSERT INTO app.tenant_learning_participation_events (
    tenant_id, decision, agreement_version, actor_user_subject,
    decided_at, recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, p_decision, p_agreement_version, v_subject,
    clock_timestamp(), clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'tenant.learning_participation.recorded', 'tenant_learning_governance',
    p_tenant_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

CREATE FUNCTION app.record_tenant_learning_jurisdiction(
  p_tenant_id uuid,
  p_jurisdiction_code text,
  p_idempotency_key text,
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
  v_key_hash text;
  v_existing_fingerprint text;
  v_event_kind text;
BEGIN
  IF (p_jurisdiction_code IS NOT NULL AND p_jurisdiction_code !~ '^[A-Z]{2}$')
     OR p_idempotency_key IS NULL
     OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
     OR p_request_fingerprint IS NULL
     OR p_request_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_learning_jurisdiction_request' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NULL OR v_context_tenant IS NULL
     OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id
     OR NOT EXISTS (
       SELECT 1
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = p_tenant_id
         AND membership.user_subject = v_subject
         AND membership.status = 'active'
         AND membership.role IN ('owner', 'admin')
         AND tenant.status = 'active'
     ) THEN
    RETURN 'not_found';
  END IF;

  v_key_hash := encode(sha256(convert_to(p_idempotency_key, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':learning-jurisdiction', 0)
  );

  SELECT event.request_fingerprint INTO v_existing_fingerprint
  FROM app.tenant_jurisdiction_events AS event
  WHERE event.tenant_id = p_tenant_id
    AND event.idempotency_key_hash = v_key_hash;

  IF FOUND THEN
    RETURN CASE WHEN v_existing_fingerprint = p_request_fingerprint
      THEN 'replayed' ELSE 'conflict' END;
  END IF;

  v_event_kind := CASE WHEN p_jurisdiction_code IS NULL THEN 'cleared' ELSE 'set' END;
  INSERT INTO app.tenant_jurisdiction_events (
    tenant_id, event_kind, jurisdiction_code, actor_user_subject,
    recorded_at, idempotency_key_hash, request_fingerprint
  ) VALUES (
    p_tenant_id, v_event_kind, p_jurisdiction_code, v_subject,
    clock_timestamp(), v_key_hash, p_request_fingerprint
  );

  INSERT INTO audit.events (
    id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
  ) VALUES (
    gen_random_uuid(), p_tenant_id, v_subject,
    'tenant.learning_jurisdiction.recorded', 'tenant_learning_governance',
    p_tenant_id::text, 'success'
  );

  RETURN 'created';
END;
$function$;

REVOKE ALL ON FUNCTION app.reject_learning_governance_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.read_tenant_learning_governance(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.read_tenant_learning_governance(uuid) TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text)
  TO colorist_api_runtime;
GRANT EXECUTE ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE app.tenant_learning_participation_events IS
  'Append-only, versioned salon participation decisions. Idempotency keys are stored only as SHA-256 hashes.';
COMMENT ON TABLE app.tenant_jurisdiction_events IS
  'Append-only tenant jurisdiction declarations. A declaration does not imply legal or learning eligibility.';
COMMENT ON TABLE app.learning_jurisdiction_approval_events IS
  'Operator-managed, append-only legal/transfer approval history. Empty by default; no country is approved by migration.';
COMMENT ON FUNCTION app.read_tenant_learning_governance(uuid) IS
  'Returns minimal current governance state only for the active tenant membership in transaction-local verified context.';
COMMENT ON FUNCTION app.record_tenant_learning_participation(uuid, text, text, text, text) IS
  'Appends an idempotent owner/admin salon participation decision using the verified transaction-local subject and server time.';
COMMENT ON FUNCTION app.record_tenant_learning_jurisdiction(uuid, text, text, text) IS
  'Appends an idempotent owner/admin tenant jurisdiction declaration or clear event; it never grants legal approval.';
