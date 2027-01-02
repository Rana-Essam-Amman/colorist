-- V0.8.2 blind expert baseline and server-ordered Packet reveal.
BEGIN;
ALTER TABLE app.salon_shadow_case_events DROP CONSTRAINT salon_shadow_case_events_event_type_check;
ALTER TABLE app.salon_shadow_case_events ADD CONSTRAINT salon_shadow_case_events_event_type_check CHECK (event_type IN (
  'CASE_CREATED','PACKET_REVEALED','EXPERT_BASELINE_CORRECTED','EXPERT_DECISION_RECORDED','STRAND_RESULT_RECORDED',
  'ACTUAL_OUTCOME_RECORDED','CASE_ABORTED'
));
CREATE OR REPLACE FUNCTION app.append_salon_shadow_case_event(
  p_tenant_id uuid,p_case_id uuid,p_event_id uuid,p_consultation_id uuid,
  p_event_type text,p_schema_version integer,p_actor_user_subject text,
  p_payload jsonb,p_payload_sha256 text,p_idempotency_key text,
  p_request_fingerprint text,p_replaces_event_id uuid DEFAULT NULL
)
RETURNS TABLE(result text,returned_case_id uuid,returned_event_id uuid,returned_sequence integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog
AS $function$
DECLARE
  actor_role text;
  existing app.salon_shadow_case_events%ROWTYPE;
  next_sequence integer;
  baseline_version integer;
  revealed boolean;
BEGIN
  IF p_tenant_id IS NULL OR p_case_id IS NULL OR p_event_id IS NULL OR p_event_type IS NULL
    OR p_event_type NOT IN ('CASE_CREATED','PACKET_REVEALED','EXPERT_BASELINE_CORRECTED','EXPERT_DECISION_RECORDED',
      'STRAND_RESULT_RECORDED','ACTUAL_OUTCOME_RECORDED','CASE_ABORTED')
    OR p_schema_version IS NULL OR p_schema_version < 1 OR p_actor_user_subject IS NULL
    OR p_payload IS NULL OR jsonb_typeof(p_payload)<>'object'
    OR p_payload_sha256 IS NULL OR p_payload_sha256 !~ '^[a-f0-9]{64}$'
    OR p_idempotency_key IS NULL OR p_idempotency_key !~ '^[A-Za-z0-9._:-]{16,160}$'
    OR p_request_fingerprint IS NULL OR p_request_fingerprint !~ '^[a-f0-9]{64}$'
  THEN RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
  SELECT m.role::text INTO actor_role FROM app.tenant_memberships m JOIN app.tenants t ON t.id=m.tenant_id
   WHERE m.tenant_id=p_tenant_id AND m.user_subject=p_actor_user_subject AND m.status='active'
     AND t.status='active' AND m.role IN ('owner','admin','colorist','assistant') LIMIT 1;
  IF actor_role IS NULL THEN RETURN QUERY SELECT 'forbidden'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_tenant_id::text||':shadow-event:'||p_actor_user_subject||':'||p_idempotency_key,0));
  SELECT * INTO existing FROM app.salon_shadow_case_events e WHERE e.tenant_id=p_tenant_id
    AND e.actor_user_subject=p_actor_user_subject AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND THEN
    IF existing.request_fingerprint=p_request_fingerprint THEN
      RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
    ELSE RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer; END IF;
    RETURN;
  END IF;
  IF p_event_type='CASE_CREATED' THEN
    IF p_schema_version NOT IN (1,2) OR EXISTS(SELECT 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id) THEN
      RETURN QUERY SELECT 'case_conflict'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
    IF p_consultation_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.consultation_cases c WHERE c.tenant_id=p_tenant_id AND c.id=p_consultation_id) THEN
      RETURN QUERY SELECT 'consultation_not_found'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
    INSERT INTO app.salon_shadow_cases(case_id,tenant_id,consultation_id,created_by_user_subject)
      VALUES(p_case_id,p_tenant_id,p_consultation_id,p_actor_user_subject);
    next_sequence:=1;
  ELSE
    PERFORM 1 FROM app.salon_shadow_cases c WHERE c.tenant_id=p_tenant_id AND c.case_id=p_case_id AND c.status='ACTIVE' FOR UPDATE;
    IF NOT FOUND THEN RETURN QUERY SELECT 'case_not_found'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
    SELECT MAX(e.schema_version) FILTER (WHERE e.event_type='CASE_CREATED'),
      bool_or(e.event_type='PACKET_REVEALED') INTO baseline_version,revealed
      FROM app.salon_shadow_case_events e WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF baseline_version=2 THEN
      IF p_event_type='PACKET_REVEALED' AND (
        revealed OR p_schema_version<>2 OR NOT EXISTS(
          SELECT 1 FROM app.salon_shadow_case_events original
          WHERE original.tenant_id=p_tenant_id AND original.case_id=p_case_id
            AND original.event_type='CASE_CREATED'
            AND original.payload->>'caseKind'=p_payload->>'caseKind'
        )
      ) THEN
        RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN;
      END IF;
      IF p_event_type NOT IN ('PACKET_REVEALED','EXPERT_BASELINE_CORRECTED','CASE_ABORTED') AND NOT COALESCE(revealed,false) THEN
        RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN;
      END IF;
      IF p_event_type='EXPERT_BASELINE_CORRECTED' AND (
        p_schema_version<>2 OR p_replaces_event_id IS NULL OR NOT COALESCE(revealed,false) OR NOT EXISTS(
          SELECT 1 FROM app.salon_shadow_case_events original
          WHERE original.tenant_id=p_tenant_id AND original.case_id=p_case_id
            AND original.event_type='CASE_CREATED'
            AND original.payload->>'caseKind'=p_payload->>'caseKind'
        )
      ) THEN
        RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN;
      END IF;
    ELSIF p_event_type='PACKET_REVEALED' THEN
      RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN;
    END IF;
    SELECT COALESCE(MAX(e.sequence_number),0)+1 INTO next_sequence FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id;
    IF p_replaces_event_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.salon_shadow_case_events e
      WHERE e.tenant_id=p_tenant_id AND e.case_id=p_case_id AND e.event_id=p_replaces_event_id
        AND (e.event_type=p_event_type OR (p_event_type='EXPERT_BASELINE_CORRECTED' AND e.event_type IN ('CASE_CREATED','EXPERT_BASELINE_CORRECTED')))
        AND p_event_type<>'CASE_ABORTED') THEN
      RETURN QUERY SELECT 'replacement_not_found'::text,NULL::uuid,NULL::uuid,NULL::integer; RETURN; END IF;
  END IF;
  INSERT INTO app.salon_shadow_case_events(event_id,tenant_id,case_id,sequence_number,event_type,schema_version,
    actor_user_subject,actor_role,payload,payload_sha256,idempotency_key,request_fingerprint,replaces_event_id)
  VALUES(p_event_id,p_tenant_id,p_case_id,next_sequence,p_event_type,p_schema_version,p_actor_user_subject,
    actor_role,p_payload,p_payload_sha256,p_idempotency_key,p_request_fingerprint,p_replaces_event_id);
  IF p_event_type='CASE_ABORTED' THEN UPDATE app.salon_shadow_cases SET status='ABORTED' WHERE tenant_id=p_tenant_id AND case_id=p_case_id; END IF;
  RETURN QUERY SELECT 'created'::text,p_case_id,p_event_id,next_sequence;
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO existing FROM app.salon_shadow_case_events e WHERE e.tenant_id=p_tenant_id
    AND e.actor_user_subject=p_actor_user_subject AND e.idempotency_key=p_idempotency_key LIMIT 1;
  IF FOUND AND existing.request_fingerprint=p_request_fingerprint THEN
    RETURN QUERY SELECT 'replayed'::text,existing.case_id,existing.event_id,existing.sequence_number;
  ELSE RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::uuid,NULL::integer; END IF;
END;
$function$;
COMMENT ON FUNCTION app.append_salon_shadow_case_event(uuid,uuid,uuid,uuid,text,integer,text,jsonb,text,text,text,uuid)
 IS 'Appends idempotent shadow events. V0.8.2 schemaVersion 2 requires CASE_CREATED baseline first, exactly one server-timestamped PACKET_REVEALED second, then downstream events; baseline corrections are append-only and reference the prior baseline event; V0.8.1 schemaVersion 1 remains readable.';
COMMIT;
