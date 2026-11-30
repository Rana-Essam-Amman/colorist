-- Behavioral regression checks for retention deletion after migrations 0001-0008.
-- Run on disposable PostgreSQL 17. All fixtures are rolled back.
BEGIN;
INSERT INTO app.tenants (id,name,status) VALUES
('91111111-1111-4111-8111-111111111111','Retention Salon A','active'),
('92222222-2222-4222-8222-222222222222','Retention Salon B','active');
INSERT INTO app.tenant_memberships (tenant_id,user_subject,role,status) VALUES
('91111111-1111-4111-8111-111111111111','retention-owner-a','owner','active'),
('91111111-1111-4111-8111-111111111111','retention-viewer-a','viewer','active'),
('92222222-2222-4222-8222-222222222222','retention-owner-b','owner','active');
INSERT INTO app.service_cases (
 id,tenant_id,client_ref,service_key,schema_version,catalog_version,
 diagnosis,planned_snapshot,actual_work,observed_result,created_by_user_subject,
 idempotency_key,request_fingerprint
) VALUES
('9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','91111111-1111-4111-8111-111111111111',
 'retention-case-a','fullColor',1,'catalog-v1','{}','{}','{}','{}','retention-owner-a',
 'retention-case-create-0001',repeat('a',64)),
('9bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','91111111-1111-4111-8111-111111111111',
 'retention-case-b','fullColor',1,'catalog-v1','{}','{}','{}','{}','retention-owner-a',
 'retention-case-create-0002',repeat('b',64)),
('9ccccccc-cccc-4ccc-8ccc-cccccccccccc','92222222-2222-4222-8222-222222222222',
 'retention-case-c','fullColor',1,'catalog-v1','{}','{}','{}','{}','retention-owner-b',
 'retention-case-create-0003',repeat('c',64));
INSERT INTO app.case_consent_events (
 id,tenant_id,case_id,scope,decision,policy_version,actor_user_subject,decided_at,
 idempotency_key,request_fingerprint
) VALUES
('9d000001-0000-4000-8000-000000000001','91111111-1111-4111-8111-111111111111',
 '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','salon_record','granted','consent-v1',
 'retention-owner-a',now(),'retention-consent-0001',repeat('d',64)),
('9d000002-0000-4000-8000-000000000002','91111111-1111-4111-8111-111111111111',
 '9bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','salon_record','granted','consent-v1',
 'retention-owner-a',now(),'retention-consent-0002',repeat('e',64));
INSERT INTO app.case_learning_quality_review_events (
 tenant_id,case_id,decision,review_version,reviewer_user_subject,reviewed_at,recorded_at,
 idempotency_key_hash,request_fingerprint
) VALUES ('91111111-1111-4111-8111-111111111111',
 '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','approved','review-v1','retention-owner-a',
 now(),now(),repeat('f',64),repeat('1',64));
INSERT INTO learning.contributions (
 id,jurisdiction_code,service_key,catalog_version,starting_level_band,
 starting_level_band_label,target_level_band,evenness,quality_band,
 contribution_version,observed_month,target_result,created_at
) VALUES ('9eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','JO','fullColor','catalog-v1',
 4,'4-6',NULL,'even','accepted',1,'2026-11','metTarget','2026-11-01T00:00:00Z');
INSERT INTO audit.ingestion_receipts (
 id,tenant_id,case_id,contribution_id,idempotency_key,policy_version,result,
 rejection_code,request_fingerprint
) VALUES ('9fffffff-ffff-4fff-8fff-ffffffffffff',
 '91111111-1111-4111-8111-111111111111','9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
 '9eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','retention-ingestion-0001','ingestion-v1',
 'accepted',NULL,repeat('2',64));
INSERT INTO audit.events (id,tenant_id,actor_user_subject,action,object_type,object_ref,outcome)
VALUES ('9a000001-0000-4000-8000-000000000001',
 '91111111-1111-4111-8111-111111111111','retention-owner-a','case.created',
 'service_case','9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','success');

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject','retention-viewer-a',true);
SELECT set_config('app.tenant_id','91111111-1111-4111-8111-111111111111',true);
DO $authorization$
DECLARE result text;
BEGIN
 result := app.delete_service_case_for_retention(
  '91111111-1111-4111-8111-111111111111',
  '9bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repeat('3',64),repeat('4',64));
 IF result <> 'not_found' THEN RAISE EXCEPTION 'viewer deletion must be hidden: %',result; END IF;
 PERFORM set_config('app.user_subject','retention-owner-a',true);
 result := app.delete_service_case_for_retention(
  '92222222-2222-4222-8222-222222222222',
  '9ccccccc-cccc-4ccc-8ccc-cccccccccccc',repeat('5',64),repeat('6',64));
 IF result <> 'not_found' THEN RAISE EXCEPTION 'cross-tenant deletion must be hidden: %',result; END IF;
END;
$authorization$;

DO $deletion$
DECLARE result text;
 key_hash text := encode(sha256(convert_to('retention-delete-key-0001','UTF8')),'hex');
 fingerprint text := repeat('7',64);
BEGIN
 result := app.delete_service_case_for_retention(
  '91111111-1111-4111-8111-111111111111',
  '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',key_hash,fingerprint);
 IF result <> 'deleted' THEN RAISE EXCEPTION 'expected deleted: %',result; END IF;
 result := app.delete_service_case_for_retention(
  '91111111-1111-4111-8111-111111111111',
  '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',key_hash,fingerprint);
 IF result <> 'replayed' THEN RAISE EXCEPTION 'expected replayed: %',result; END IF;
 result := app.delete_service_case_for_retention(
  '91111111-1111-4111-8111-111111111111',
  '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  encode(sha256(convert_to('retention-delete-key-0002','UTF8')),'hex'),repeat('8',64));
 IF result <> 'not_found' THEN RAISE EXCEPTION 'deleted case must not be processed twice: %',result; END IF;
 BEGIN
  PERFORM app.delete_service_case_for_retention(
   '91111111-1111-4111-8111-111111111111',
   '9bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','invalid-hash',fingerprint);
  RAISE EXCEPTION 'invalid hash unexpectedly succeeded';
 EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
 END;
END;
$deletion$;
RESET ROLE;

DO $assert$
BEGIN
 IF EXISTS (SELECT 1 FROM app.service_cases WHERE id='9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 OR EXISTS (SELECT 1 FROM app.case_consent_events WHERE case_id='9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 OR EXISTS (SELECT 1 FROM app.case_learning_quality_review_events WHERE case_id='9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 OR EXISTS (SELECT 1 FROM audit.ingestion_receipts WHERE case_id='9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 OR EXISTS (SELECT 1 FROM audit.events WHERE object_type='service_case'
   AND lower(object_ref)='9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
 OR EXISTS (SELECT 1 FROM learning.contributions WHERE id='9eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')
 THEN RAISE EXCEPTION 'retention deletion left linked or unshared learning data'; END IF;

 IF NOT EXISTS (SELECT 1 FROM audit.retention_tombstones
  WHERE tenant_id='91111111-1111-4111-8111-111111111111'
  AND deletion_key_hash=encode(sha256(convert_to('retention-delete-key-0001','UTF8')),'hex')
  AND deletion_fingerprint=repeat('7',64)
  AND case_key_hash=encode(sha256(convert_to('retention-case-create-0001','UTF8')),'hex')
  AND revoked_scope='salon_record')
 THEN RAISE EXCEPTION 'hashed retention tombstone missing or incorrect'; END IF;

 IF EXISTS (SELECT 1 FROM audit.retention_tombstones
  WHERE tenant_id='91111111-1111-4111-8111-111111111111'
  AND (deletion_key_hash='retention-delete-key-0001'
    OR case_key_hash='retention-case-create-0001'))
 THEN RAISE EXCEPTION 'raw idempotency key leaked into tombstone'; END IF;

 IF NOT EXISTS (SELECT 1 FROM app.service_cases
  WHERE id='9bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
 OR NOT EXISTS (SELECT 1 FROM app.service_cases
  WHERE id='9ccccccc-cccc-4ccc-8ccc-cccccccccccc')
 THEN RAISE EXCEPTION 'unauthorized deletion modified a case'; END IF;
END;
$assert$;
ROLLBACK;

-- UUID fixture corrected; CI must execute this test on the updated head.
