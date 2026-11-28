-- Dedicated least-privilege application role and membership-aware tenant RLS.
-- The role is intentionally NOLOGIN: an API login is provisioned separately only
-- after an identity provider and secret-delivery path are approved.
CREATE ROLE colorist_api_runtime NOLOGIN NOINHERIT NOBYPASSRLS;

-- The API can assume this narrow role only for the pre-tenant membership lookup.
GRANT colorist_membership_resolver TO colorist_api_runtime;

GRANT USAGE ON SCHEMA app, audit TO colorist_api_runtime;

-- Read-only identity context is needed by RLS policy predicates and tenant-scoped
-- application authorization. The membership table's own RLS remains active.
GRANT SELECT ON app.tenants, app.tenant_memberships TO colorist_api_runtime;

-- Private operational writes are append-only at the database privilege layer.
GRANT SELECT, INSERT ON app.service_cases, app.case_consent_events TO colorist_api_runtime;
GRANT INSERT ON audit.events TO colorist_api_runtime;

-- Do not grant UPDATE/DELETE, tenant bootstrap, ingestion receipts, or any
-- access to learning.contributions. Those capabilities require separate review.

DROP POLICY tenant_context_read ON app.tenants;
CREATE POLICY tenant_member_context_read ON app.tenants
  FOR SELECT TO colorist_api_runtime
  USING (
    id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = tenants.id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
  );

DROP POLICY service_cases_tenant_scope ON app.service_cases;
CREATE POLICY service_cases_member_scope ON app.service_cases
  FOR ALL TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = service_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
  )
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = service_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND created_by_user_subject = nullif(current_setting('app.user_subject', true), '')
  );

DROP POLICY consent_events_tenant_scope ON app.case_consent_events;
CREATE POLICY consent_events_member_scope ON app.case_consent_events
  FOR ALL TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = case_consent_events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
  )
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = case_consent_events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND actor_user_subject = nullif(current_setting('app.user_subject', true), '')
  );

DROP POLICY audit_events_tenant_scope ON audit.events;
CREATE POLICY audit_events_member_scope ON audit.events
  FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = audit.events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND actor_user_subject = nullif(current_setting('app.user_subject', true), '')
  );

-- Ingestion receipts remain closed to the API runtime until trusted ingestion is
-- implemented and reviewed. Keep the existing tenant-context policy unchanged.
