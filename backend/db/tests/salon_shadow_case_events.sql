BEGIN;
INSERT INTO app.tenants(id,name,status) VALUES
 ('e1111111-1111-4111-8111-111111111111','Shadow Event Test','active');
INSERT INTO app.tenant_memberships(tenant_id,user_subject,role,status) VALUES
 ('e1111111-1111-4111-8111-111111111111','shadow-event-colorist','colorist','active');
SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject','shadow-event-colorist',true);
SELECT set_config('app.tenant_id','e1111111-1111-4111-8111-111111111111',true);

DO $$
DECLARE a record; b record; c record; visible_count integer;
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
ROLLBACK;
