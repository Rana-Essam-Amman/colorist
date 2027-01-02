BEGIN;
INSERT INTO app.tenants(id,name,status) VALUES
 ('e1111111-1111-4111-8111-111111111111','Shadow Event Test','active');
INSERT INTO app.tenant_memberships(tenant_id,user_subject,role,status) VALUES
 ('e1111111-1111-4111-8111-111111111111','shadow-event-colorist','colorist','active');
INSERT INTO app.consultation_cases(id,tenant_id,client_ref,diagnosis_id,service_key,
 diagnosis_schema_version,market,diagnosis_snapshot,status,salon_record_consent,
 secondary_learning_consent,consent_policy_version,consented_by_user_subject,consented_at,
 created_by_user_subject)
VALUES('eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','e1111111-1111-4111-8111-111111111111',
 'shadow-client-01','diag-shadow-01','DYE',2,'JO','{}'::jsonb,'active','granted',
 'denied','policy-v1','shadow-event-colorist',now(),'shadow-event-colorist');
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject','shadow-event-colorist',true);
SELECT set_config('app.tenant_id','e1111111-1111-4111-8111-111111111111',true);

DO $$
DECLARE a record; b record; c record; valid_consult record; visible_count integer;
BEGIN
 SELECT * INTO a FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222',
  'e3333333-3333-4333-8333-333333333333',NULL,'CASE_CREATED',1,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","snapshot":"complete"}'::jsonb,repeat('a',64),
  'shadow-create-idempotency-0001',repeat('b',64),NULL);
 IF a.result <> 'created' OR a.returned_sequence <> 1 THEN
  RAISE EXCEPTION 'shadow case create failed: %',a.result;
 END IF;
 SELECT * INTO b FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222',
  'e4444444-4444-4444-8444-444444444444',NULL,'CASE_CREATED',1,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","snapshot":"complete"}'::jsonb,repeat('a',64),
  'shadow-create-idempotency-0001',repeat('b',64),NULL);
 IF b.result <> 'replayed' OR b.returned_event_id <> a.returned_event_id THEN
  RAISE EXCEPTION 'shadow case idempotency replay failed';
 END IF;
 SELECT * INTO c FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222',
  'e5555555-5555-4555-8555-555555555555',NULL,'EXPERT_DECISION_RECORDED',1,'shadow-event-colorist',
  '{"decision":{"choice":"accept"}}'::jsonb,repeat('c',64),
  'shadow-event-idempotency-0002',repeat('d',64),NULL);
 IF c.result <> 'created' OR c.returned_sequence <> 2 THEN
  RAISE EXCEPTION 'shadow event append failed';
 END IF;
 SELECT count(*) INTO visible_count FROM app.salon_shadow_case_events;
 IF visible_count <> 2 THEN RAISE EXCEPTION 'expected two immutable events, found %',visible_count; END IF;
 IF has_table_privilege('colorist_api_runtime','app.salon_shadow_case_events','UPDATE')
    OR has_table_privilege('colorist_api_runtime','app.salon_shadow_case_events','DELETE') THEN
  RAISE EXCEPTION 'runtime role can mutate or delete shadow events';
 END IF;
END $$;
DO $$
DECLARE conflict_row record; correction_row record; invalid_consult record; original_count integer;
BEGIN
 SELECT * INTO conflict_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222',
  'e6666666-6666-4666-8666-666666666666',NULL,'CASE_CREATED',1,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","snapshot":"changed"}'::jsonb,repeat('e',64),
  'shadow-create-idempotency-0001',repeat('f',64),NULL);
 IF conflict_row.result <> 'conflict' THEN RAISE EXCEPTION 'changed payload reused an idempotency key'; END IF;

 SELECT * INTO correction_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222',
  'e7777777-7777-4777-8777-777777777777',NULL,'EXPERT_DECISION_RECORDED',1,'shadow-event-colorist',
  '{"decision":{"outcome":"REJECTED"}}'::jsonb,repeat('1',64),
  'shadow-event-correction-0003',repeat('2',64),'e5555555-5555-4555-8555-555555555555');
 IF correction_row.result <> 'created' OR correction_row.returned_sequence <> 3 THEN
  RAISE EXCEPTION 'append-only correction event failed';
 END IF;
 SELECT count(*) INTO original_count FROM app.salon_shadow_case_events
  WHERE event_id='e5555555-5555-4555-8555-555555555555';
 IF original_count <> 1 THEN RAISE EXCEPTION 'original event was changed or removed'; END IF;

 SELECT * INTO invalid_consult FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','e8888888-8888-4888-8888-888888888888',
  'e9999999-9999-4999-8999-999999999999','eddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'CASE_CREATED',1,'shadow-event-colorist','{"caseKind":"REAL_SALON"}'::jsonb,
  repeat('3',64),'shadow-invalid-consultation-0004',repeat('4',64),NULL);
 IF invalid_consult.result <> 'consultation_not_found' THEN
  RAISE EXCEPTION 'nonexistent consultation link was accepted';
 END IF;
 IF EXISTS(SELECT 1 FROM app.salon_shadow_cases
  WHERE case_id='e8888888-8888-4888-8888-888888888888') THEN
  RAISE EXCEPTION 'failed consultation link left a partial shadow case';
 END IF;
END $$;

DO $v082$
DECLARE baseline_row record; blocked_row record; reveal_row record; duplicate_reveal record; decision_row record; correction_row record; baseline_schema_version integer;
BEGIN
 SELECT * INTO baseline_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'ebbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',NULL,'CASE_CREATED',2,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","expertBaseline":{"mode":"BLIND_RECORDED","serviceRoute":"DIRECT_COLOR","components":[{"shadeCode":"7/43","percentage":100}],"developerVolume":20,"confidence":4}}'::jsonb,
  repeat('5',64),'shadow-baseline-case-0001',repeat('6',64),NULL);
 IF baseline_row.result<>'created' OR baseline_row.returned_sequence<>1 THEN
  RAISE EXCEPTION 'V0.8.2 baseline event failed: %',baseline_row.result;
 END IF;
 SELECT schema_version INTO baseline_schema_version FROM app.salon_shadow_case_events
  WHERE event_id='ebbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 IF baseline_schema_version<>2 THEN RAISE EXCEPTION 'baseline schema version was %',baseline_schema_version; END IF;
 SELECT * INTO blocked_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'eccccccc-cccc-4ccc-8ccc-cccccccccccc',NULL,'EXPERT_DECISION_RECORDED',1,'shadow-event-colorist',
  '{"decision":{"outcome":"ACCEPTED"}}'::jsonb,repeat('7',64),
  'shadow-decision-before-reveal-0001',repeat('8',64),NULL);
 IF blocked_row.result<>'invalid' THEN RAISE EXCEPTION 'pre-reveal decision returned % with baseline schema %',blocked_row.result,baseline_schema_version; END IF;
 SELECT * INTO blocked_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'e1313131-1313-4131-8131-131313131313',NULL,'PACKET_REVEALED',2,'shadow-event-colorist',
  '{"caseKind":"TEST_FIXTURE","packet":{"status":"READY_FOR_EMPLOYEE_REVIEW"}}'::jsonb,
  repeat('2',64),'shadow-packet-kind-mismatch-0001',repeat('3',64),NULL);
 IF blocked_row.result<>'invalid' THEN RAISE EXCEPTION 'Packet reveal changed the original case kind'; END IF;
 SELECT * INTO reveal_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'eddddddd-dddd-4ddd-8ddd-dddddddddddd',NULL,'PACKET_REVEALED',2,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","packet":{"status":"READY_FOR_EMPLOYEE_REVIEW"}}'::jsonb,
  repeat('9',64),'shadow-packet-reveal-0001',repeat('a',64),NULL);
 IF reveal_row.result<>'created' OR reveal_row.returned_sequence<>2 THEN
  RAISE EXCEPTION 'server-ordered Packet reveal failed';
 END IF;
 SELECT * INTO duplicate_reveal FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',NULL,'PACKET_REVEALED',2,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","packet":{"status":"READY_FOR_EMPLOYEE_REVIEW"}}'::jsonb,
  repeat('b',64),'shadow-packet-reveal-0002',repeat('c',64),NULL);
 IF duplicate_reveal.result<>'invalid' THEN RAISE EXCEPTION 'second Packet reveal was accepted'; END IF;
 SELECT * INTO decision_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'efffffff-ffff-4fff-8fff-ffffffffffff',NULL,'EXPERT_DECISION_RECORDED',1,'shadow-event-colorist',
  '{"decision":{"outcome":"ACCEPTED"}}'::jsonb,repeat('d',64),
  'shadow-decision-after-reveal-0001',repeat('e',64),NULL);
 IF decision_row.result<>'created' OR decision_row.returned_sequence<>3 THEN
  RAISE EXCEPTION 'post-reveal expert decision failed';
 END IF;
 SELECT * INTO correction_row FROM app.append_salon_shadow_case_event(
  'e1111111-1111-4111-8111-111111111111','eaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'e1212121-1212-4121-8121-121212121212',NULL,'EXPERT_BASELINE_CORRECTED',2,'shadow-event-colorist',
  '{"caseKind":"REAL_SALON","expertBaseline":{"mode":"BLIND_RECORDED","serviceRoute":"DIRECT_COLOR","components":[{"shadeCode":"7/43","percentage":100}],"developerVolume":20,"confidence":5},"replacesEventId":"ebbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}'::jsonb,
  repeat('f',64),'shadow-baseline-correction-0001',repeat('1',64),'ebbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
 IF correction_row.result<>'created' OR correction_row.returned_sequence<>4 THEN
  RAISE EXCEPTION 'append-only baseline correction failed';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM app.salon_shadow_case_events WHERE event_id='ebbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') THEN
  RAISE EXCEPTION 'original baseline event was rewritten or removed';
 END IF;
END $v082$;

ROLLBACK;
