-- Append-only salon shadow case timeline. No consultation aggregate contract is changed.
BEGIN;

CREATE TABLE app.salon_shadow_cases (
  case_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  consultation_id uuid NULL,
  created_by_user_subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ABORTED')),
  UNIQUE (tenant_id, case_id),
  FOREIGN KEY (tenant_id, created_by_user_subject)
    REFERENCES app.tenant_memberships(tenant_id, user_subject) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, consultation_id)
    REFERENCES app.consultation_cases(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE app.salon_shadow_case_events (
  event_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  case_id uuid NOT NULL,
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  event_type text NOT NULL CHECK (event_type IN (
    'CASE_CREATED','EXPERT_DECISION_RECORDED','STRAND_RESULT_RECORDED',
    'ACTUAL_OUTCOME_RECORDED','CASE_ABORTED'
  )),
  schema_version integer NOT NULL CHECK (schema_version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_user_subject text NOT NULL,
  actor_role text NOT NULL CHECK (actor_role IN ('owner','admin','colorist','assistant')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  idempotency_key text NOT NULL CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{16,160}$'),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  replaces_event_id uuid NULL,
  UNIQUE (tenant_id, case_id, sequence_number),
  UNIQUE (tenant_id, case_id, event_id),
  UNIQUE (tenant_id, actor_user_subject, idempotency_key),
  FOREIGN KEY (tenant_id, case_id)
    REFERENCES app.salon_shadow_cases(tenant_id, case_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, actor_user_subject)
    REFERENCES app.tenant_memberships(tenant_id, user_subject) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, case_id, replaces_event_id)
    REFERENCES app.salon_shadow_case_events(tenant_id, case_id, event_id) ON DELETE RESTRICT
);

CREATE INDEX salon_shadow_case_events_timeline_idx
  ON app.salon_shadow_case_events(tenant_id, case_id, sequence_number);
CREATE INDEX salon_shadow_cases_recent_idx
  ON app.salon_shadow_cases(tenant_id, created_at DESC, case_id DESC);

ALTER TABLE app.salon_shadow_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.salon_shadow_cases FORCE ROW LEVEL SECURITY;
ALTER TABLE app.salon_shadow_case_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.salon_shadow_case_events FORCE ROW LEVEL SECURITY;

CREATE POLICY salon_shadow_cases_member_read ON app.salon_shadow_cases
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships m
      WHERE m.tenant_id = salon_shadow_cases.tenant_id
        AND m.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND m.status = 'active'
    )
  );
CREATE POLICY salon_shadow_events_member_read ON app.salon_shadow_case_events
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships m
      WHERE m.tenant_id = salon_shadow_case_events.tenant_id
        AND m.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND m.status = 'active'
    )
  );

REVOKE ALL ON app.salon_shadow_cases, app.salon_shadow_case_events
  FROM PUBLIC, colorist_api_runtime, colorist_membership_resolver;
GRANT SELECT ON app.salon_shadow_cases, app.salon_shadow_case_events TO colorist_api_runtime;

CREATE FUNCTION app.append_salon_shadow_case_event(
  p_tenant_id uuid,
  p_case_id uuid,
  p_event_id uuid,
  p_consultation_id uuid,
  p_event_type text,
  p_schema_version integer,
  p_actor_user_subject text,
  p_payload jsonb,
  p_payload_sha256 text,
  p_idempotency_key text,
  p_request_fingerprint text,
  p_replaces_event_id uuid DEFAULT NULL
)
RETURNS TABLE(result text, returned_case_id uuid, returned_event_id uuid, returned_sequence integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  actor_role text;
  existing app.salon_shadow_case_events%ROWTYPE;
  next_sequence integer;
BEGIN
  IF p_tenant_id IS NULL OR p_case_id IS NULL OR p_event_id IS NULL
     OR p_event_type IS NULL
     OR p_event_type NOT IN ('CASE_CREATED,'EXPERT_DECISION_RECORDED',
       'STRAND_RESULT_RECORDED','ACTUAL_OUTCOME_RECORDED','CASE_ABORTED')
     OR p_schema_version < 1 OR p_actor_user_subject IS NULL
     OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object'
     OR p_payload_sha256 IS NULL OR p_payload_sha256 !~ '^[a-f0-9]{64}
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  SELECT m.role::text INTO actor_role
  FROM app.tenant_memberships m
  JOIN app.tenants t ON t.id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.user_subject = p_actor_user_subject
    AND m.status = 'active' AND t.status = 'active'
    AND m.role IN ('owner','admin','colorist','assistant')
  LIMIT 1;
  IF actor_role IS NULL THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_tenant_id::text || ':shadow-event:' || p_actor_user_subject || ':' || p_idempotency_key, 0
  ));
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id = p_tenant_id AND e.actor_user_subject = p_actor_user_subject
     AND e.idempotency_key = p_idempotency_key LIMIT 1;
  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.case_id, existing.event_id, existing.sequence_number;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
    END IF;
    RETURN;
  END IF;

  IF p_event_type = 'CASE_CREATED' THEN
    IF EXISTS (SELECT 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id) THEN
      RETURN QUERY SELECT 'case_conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    IF p_consultation_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.consultation_cases c
      WHERE c.tenant_id=p_tenant_id AND c.id=p_consultation_id
    ) THEN
      RETURN QUERY SELECT 'consultation_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    INSERT INTO app.salon_shadow_cases(case_id,tenant_id,consultation_id,created_by_user_subject)
    VALUES(p_case_id,p_tenant_id,p_consultation_id,p_actor_user_subject);
    next_sequence := 1;
  ELSE
    PERFORM 1 FROM app.salon_shadow_cases c
      WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id AND c.status='ACTIVE' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'case_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    SELECT COALESCE(MAX(e.sequence_number),0)+1 INTO next_sequence
      FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF p_replaces_event_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id AND e.event_id=p_replaces_event_id
        AND e.event_type=p_event_type AND p_event_type <> 'CASE_ABORTED'
    ) THEN
      RETURN QUERY SELECT 'replacement_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
  END IF;

  INSERT INTO app.salon_shadow_case_events(
    event_id,tenant_id,case_id,sequence_number,event_type,schema_version,
    actor_user_subject,actor_role,payload,payload_sha256,idempotency_key,
    request_fingerprint,replaces_event_id
  ) VALUES (
    p_event_id,p_tenant_id,p_case_id,next_sequence,p_event_type,p_schema_version,
    p_actor_user_subject,actor_role,p_payload,p_payload_sha256,p_idempotency_key,
    p_request_fingerprint,p_replaces_event_id
  );
  IF p_event_type='CASE_ABORTED' THEN
    UPDATE app.salon_shadow_cases SET status='ABORTED'
      WHERE tenant_id=p_tenant_id AND case_id=p_case_id;
  END IF;
  RETURN QUERY SELECT 'created'::text,p_case_id,p_event_id,next_sequence;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id=p_tenant_id AND e.actor_user_subject=p_actor_user_subject
     AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND AND existing.request_fingerprint=p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
  ELSE
    RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) TO colorist_api_runtime;

CREATE FUNCTION app.reject_salon_shadow_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $function$
BEGIN
  RAISE EXCEPTION 'salon_shadow_events_are_append_only';
END;
$function$;
REVOKE ALL ON FUNCTION app.reject_salon_shadow_event_mutation() FROM PUBLIC;
CREATE TRIGGER salon_shadow_case_events_immutable
  BEFORE UPDATE OR DELETE ON app.salon_shadow_case_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();
CREATE TRIGGER salon_shadow_case_events_no_truncate
  BEFORE TRUNCATE ON app.salon_shadow_case_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();

COMMENT ON TABLE app.salon_shadow_cases IS
  'Tenant-scoped shadow-only expert case. It contains no client name, phone, or image.';
COMMENT ON TABLE app.salon_shadow_case_events IS
  'Append-only immutable event history for salon shadow cases. Corrections append a new event referencing the event they supersede.';
COMMENT ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) IS
  'Atomically appends an idempotent shadow case event after active staff membership and optional consultation FK validation. Application validates domain payloads before invocation.';

COMMIT;

     OR p_idempotency_key IS NULL OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  SELECT m.role::text INTO actor_role
  FROM app.tenant_memberships m
  JOIN app.tenants t ON t.id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.user_subject = p_actor_user_subject
    AND m.status = 'active' AND t.status = 'active'
    AND m.role IN ('owner','admin','colorist','assistant')
  LIMIT 1;
  IF actor_role IS NULL THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_tenant_id::text || ':shadow-event:' || p_actor_user_subject || ':' || p_idempotency_key, 0
  ));
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id = p_tenant_id AND e.actor_user_subject = p_actor_user_subject
     AND e.idempotency_key = p_idempotency_key LIMIT 1;
  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.case_id, existing.event_id, existing.sequence_number;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
    END IF;
    RETURN;
  END IF;

  IF p_event_type = 'CASE_CREATED' THEN
    IF EXISTS (SELECT 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id) THEN
      RETURN QUERY SELECT 'case_conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    IF p_consultation_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.consultation_cases c
      WHERE c.tenant_id=p_tenant_id AND c.id=p_consultation_id
    ) THEN
      RETURN QUERY SELECT 'consultation_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    INSERT INTO app.salon_shadow_cases(case_id,tenant_id,consultation_id,created_by_user_subject)
    VALUES(p_case_id,p_tenant_id,p_consultation_id,p_actor_user_subject);
    next_sequence := 1;
  ELSE
    PERFORM 1 FROM app.salon_shadow_cases c
      WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id AND c.status='ACTIVE' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'case_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    SELECT COALESCE(MAX(e.sequence_number),0)+1 INTO next_sequence
      FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF p_replaces_event_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id AND e.event_id=p_replaces_event_id
        AND e.event_type=p_event_type AND p_event_type <> 'CASE_ABORTED'
    ) THEN
      RETURN QUERY SELECT 'replacement_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
  END IF;

  INSERT INTO app.salon_shadow_case_events(
    event_id,tenant_id,case_id,sequence_number,event_type,schema_version,
    actor_user_subject,actor_role,payload,payload_sha256,idempotency_key,
    request_fingerprint,replaces_event_id
  ) VALUES (
    p_event_id,p_tenant_id,p_case_id,next_sequence,p_event_type,p_schema_version,
    p_actor_user_subject,actor_role,p_payload,p_payload_sha256,p_idempotency_key,
    p_request_fingerprint,p_replaces_event_id
  );
  IF p_event_type='CASE_ABORTED' THEN
    UPDATE app.salon_shadow_cases SET status='ABORTED'
      WHERE tenant_id=p_tenant_id AND case_id=p_case_id;
  END IF;
  RETURN QUERY SELECT 'created'::text,p_case_id,p_event_id,next_sequence;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id=p_tenant_id AND e.actor_user_subject=p_actor_user_subject
     AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND AND existing.request_fingerprint=p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
  ELSE
    RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) TO colorist_api_runtime;

CREATE FUNCTION app.reject_salon_shadow_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $function$
BEGIN
  RAISE EXCEPTION 'salon_shadow_events_are_append_only';
END;
$function$;
REVOKE ALL ON FUNCTION app.reject_salon_shadow_event_mutation() FROM PUBLIC;
CREATE TRIGGER salon_shadow_case_events_immutable
  BEFORE UPDATE OR DELETE ON app.salon_shadow_case_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();
CREATE TRIGGER salon_shadow_case_events_no_truncate
  BEFORE TRUNCATE ON app.salon_shadow_case_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();

COMMENT ON TABLE app.salon_shadow_cases IS
  'Tenant-scoped shadow-only expert case. It contains no client name, phone, or image.';
COMMENT ON TABLE app.salon_shadow_case_events IS
  'Append-only immutable event history for salon shadow cases. Corrections append a new event referencing the event they supersede.';
COMMENT ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) IS
  'Atomically appends an idempotent shadow case event after active staff membership and optional consultation FK validation. Application validates domain payloads before invocation.';

COMMIT;

     OR p_request_fingerprint IS NULL OR p_request_fingerprint !~ '^[a-f0-9]{64}
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  SELECT m.role::text INTO actor_role
  FROM app.tenant_memberships m
  JOIN app.tenants t ON t.id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.user_subject = p_actor_user_subject
    AND m.status = 'active' AND t.status = 'active'
    AND m.role IN ('owner','admin','colorist','assistant')
  LIMIT 1;
  IF actor_role IS NULL THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_tenant_id::text || ':shadow-event:' || p_actor_user_subject || ':' || p_idempotency_key, 0
  ));
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id = p_tenant_id AND e.actor_user_subject = p_actor_user_subject
     AND e.idempotency_key = p_idempotency_key LIMIT 1;
  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.case_id, existing.event_id, existing.sequence_number;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
    END IF;
    RETURN;
  END IF;

  IF p_event_type = 'CASE_CREATED' THEN
    IF EXISTS (SELECT 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id) THEN
      RETURN QUERY SELECT 'case_conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    IF p_consultation_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.consultation_cases c
      WHERE c.tenant_id=p_tenant_id AND c.id=p_consultation_id
    ) THEN
      RETURN QUERY SELECT 'consultation_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    INSERT INTO app.salon_shadow_cases(case_id,tenant_id,consultation_id,created_by_user_subject)
    VALUES(p_case_id,p_tenant_id,p_consultation_id,p_actor_user_subject);
    next_sequence := 1;
  ELSE
    PERFORM 1 FROM app.salon_shadow_cases c
      WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id AND c.status='ACTIVE' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'case_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    SELECT COALESCE(MAX(e.sequence_number),0)+1 INTO next_sequence
      FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF p_replaces_event_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id AND e.event_id=p_replaces_event_id
        AND e.event_type=p_event_type AND p_event_type <> 'CASE_ABORTED'
    ) THEN
      RETURN QUERY SELECT 'replacement_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
  END IF;

  INSERT INTO app.salon_shadow_case_events(
    event_id,tenant_id,case_id,sequence_number,event_type,schema_version,
    actor_user_subject,actor_role,payload,payload_sha256,idempotency_key,
    request_fingerprint,replaces_event_id
  ) VALUES (
    p_event_id,p_tenant_id,p_case_id,next_sequence,p_event_type,p_schema_version,
    p_actor_user_subject,actor_role,p_payload,p_payload_sha256,p_idempotency_key,
    p_request_fingerprint,p_replaces_event_id
  );
  IF p_event_type='CASE_ABORTED' THEN
    UPDATE app.salon_shadow_cases SET status='ABORTED'
      WHERE tenant_id=p_tenant_id AND case_id=p_case_id;
  END IF;
  RETURN QUERY SELECT 'created'::text,p_case_id,p_event_id,next_sequence;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id=p_tenant_id AND e.actor_user_subject=p_actor_user_subject
     AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND AND existing.request_fingerprint=p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
  ELSE
    RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) TO colorist_api_runtime;

CREATE FUNCTION app.reject_salon_shadow_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $function$
BEGIN
  RAISE EXCEPTION 'salon_shadow_events_are_append_only';
END;
$function$;
REVOKE ALL ON FUNCTION app.reject_salon_shadow_event_mutation() FROM PUBLIC;
CREATE TRIGGER salon_shadow_case_events_immutable
  BEFORE UPDATE OR DELETE ON app.salon_shadow_case_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();
CREATE TRIGGER salon_shadow_case_events_no_truncate
  BEFORE TRUNCATE ON app.salon_shadow_case_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();

COMMENT ON TABLE app.salon_shadow_cases IS
  'Tenant-scoped shadow-only expert case. It contains no client name, phone, or image.';
COMMENT ON TABLE app.salon_shadow_case_events IS
  'Append-only immutable event history for salon shadow cases. Corrections append a new event referencing the event they supersede.';
COMMENT ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) IS
  'Atomically appends an idempotent shadow case event after active staff membership and optional consultation FK validation. Application validates domain payloads before invocation.';

COMMIT;
 THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  SELECT m.role::text INTO actor_role
  FROM app.tenant_memberships m
  JOIN app.tenants t ON t.id = m.tenant_id
  WHERE m.tenant_id = p_tenant_id
    AND m.user_subject = p_actor_user_subject
    AND m.status = 'active' AND t.status = 'active'
    AND m.role IN ('owner','admin','colorist','assistant')
  LIMIT 1;
  IF actor_role IS NULL THEN
    RETURN QUERY SELECT 'forbidden'::text, NULL::uuid, NULL::uuid, NULL::integer;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_tenant_id::text || ':shadow-event:' || p_actor_user_subject || ':' || p_idempotency_key, 0
  ));
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id = p_tenant_id AND e.actor_user_subject = p_actor_user_subject
     AND e.idempotency_key = p_idempotency_key LIMIT 1;
  IF FOUND THEN
    IF existing.request_fingerprint = p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text, existing.case_id, existing.event_id, existing.sequence_number;
    ELSE
      RETURN QUERY SELECT 'conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
    END IF;
    RETURN;
  END IF;

  IF p_event_type = 'CASE_CREATED' THEN
    IF EXISTS (SELECT 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id) THEN
      RETURN QUERY SELECT 'case_conflict'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    IF p_consultation_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.consultation_cases c
      WHERE c.tenant_id=p_tenant_id AND c.id=p_consultation_id
    ) THEN
      RETURN QUERY SELECT 'consultation_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    INSERT INTO app.salon_shadow_cases(case_id,tenant_id,consultation_id,created_by_user_subject)
    VALUES(p_case_id,p_tenant_id,p_consultation_id,p_actor_user_subject);
    next_sequence := 1;
  ELSE
    PERFORM 1 FROM app.salon_shadow_cases c
      WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id AND c.status='ACTIVE' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'case_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
    SELECT COALESCE(MAX(e.sequence_number),0)+1 INTO next_sequence
      FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF p_replaces_event_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id AND e.event_id=p_replaces_event_id
        AND e.event_type=p_event_type AND p_event_type <> 'CASE_ABORTED'
    ) THEN
      RETURN QUERY SELECT 'replacement_not_found'::text, NULL::uuid, NULL::uuid, NULL::integer;
      RETURN;
    END IF;
  END IF;

  INSERT INTO app.salon_shadow_case_events(
    event_id,tenant_id,case_id,sequence_number,event_type,schema_version,
    actor_user_subject,actor_role,payload,payload_sha256,idempotency_key,
    request_fingerprint,replaces_event_id
  ) VALUES (
    p_event_id,p_tenant_id,p_case_id,next_sequence,p_event_type,p_schema_version,
    p_actor_user_subject,actor_role,p_payload,p_payload_sha256,p_idempotency_key,
    p_request_fingerprint,p_replaces_event_id
  );
  IF p_event_type='CASE_ABORTED' THEN
    UPDATE app.salon_shadow_cases SET status='ABORTED'
      WHERE tenant_id=p_tenant_id AND case_id=p_case_id;
  END IF;
  RETURN QUERY SELECT 'created'::text,p_case_id,p_event_id,next_sequence;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing FROM app.salon_shadow_case_events e
   WHERE e.tenant_id=p_tenant_id AND e.actor_user_subject=p_actor_user_subject
     AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND AND existing.request_fingerprint=p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
  ELSE
    RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) TO colorist_api_runtime;

CREATE FUNCTION app.reject_salon_shadow_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $function$
BEGIN
  RAISE EXCEPTION 'salon_shadow_events_are_append_only';
END;
$function$;
REVOKE ALL ON FUNCTION app.reject_salon_shadow_event_mutation() FROM PUBLIC;
CREATE TRIGGER salon_shadow_case_events_immutable
  BEFORE UPDATE OR DELETE ON app.salon_shadow_case_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();
CREATE TRIGGER salon_shadow_case_events_no_truncate
  BEFORE TRUNCATE ON app.salon_shadow_case_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.reject_salon_shadow_event_mutation();

COMMENT ON TABLE app.salon_shadow_cases IS
  'Tenant-scoped shadow-only expert case. It contains no client name, phone, or image.';
COMMENT ON TABLE app.salon_shadow_case_events IS
  'Append-only immutable event history for salon shadow cases. Corrections append a new event referencing the event they supersede.';
COMMENT ON FUNCTION app.append_salon_shadow_case_event(
  uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid
) IS
  'Atomically appends an idempotent shadow case event after active staff membership and optional consultation FK validation. Application validates domain payloads before invocation.';

COMMIT;
