-- Tenant-scoped append-only service-case and consent API hardening.
-- Applied only after the reviewed API PR is merged; never run against live data without approval.

ALTER TABLE app.service_cases
  ADD COLUMN idempotency_key text,
  ADD COLUMN request_fingerprint text;

ALTER TABLE app.service_cases
  ADD CONSTRAINT service_cases_idempotency_key_length
    CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 16 AND 160),
  ADD CONSTRAINT service_cases_request_fingerprint_format
    CHECK (request_fingerprint IS NULL OR request_fingerprint ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT service_cases_idempotency_pair
    CHECK ((idempotency_key IS NULL) = (request_fingerprint IS NULL));

CREATE UNIQUE INDEX service_cases_tenant_idempotency_idx
  ON app.service_cases (tenant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE app.case_consent_events
  ADD COLUMN request_fingerprint text,
  ADD COLUMN capture_method text NOT NULL DEFAULT 'staff_attested'
    CHECK (capture_method IN ('staff_attested'));

ALTER TABLE app.case_consent_events
  ADD CONSTRAINT consent_request_fingerprint_format
    CHECK (request_fingerprint IS NULL OR request_fingerprint ~ '^[0-9a-f]{64}$');

-- Tenant-scoped RLS predicates query memberships while the API runtime role is active.
-- The pre-tenant resolver policy is intentionally insufficient here: PostgreSQL evaluates
-- membership-table RLS as colorist_api_runtime during these subqueries.
CREATE POLICY memberships_runtime_tenant_read ON app.tenant_memberships
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND user_subject = nullif(current_setting('app.user_subject', true), '')
    AND status = 'active'
  );

-- Replace broad member-write policies with explicit read and role-gated insert policies.
DROP POLICY service_cases_member_scope ON app.service_cases;
CREATE POLICY service_cases_member_read ON app.service_cases
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = service_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = service_cases.tenant_id AND tenant.status = 'active'
    )
  );

CREATE POLICY service_cases_member_insert ON app.service_cases
  FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND created_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = service_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = service_cases.tenant_id AND tenant.status = 'active'
    )
  );

DROP POLICY consent_events_member_scope ON app.case_consent_events;
CREATE POLICY consent_events_member_read ON app.case_consent_events
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = case_consent_events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = case_consent_events.tenant_id AND tenant.status = 'active'
    )
  );

CREATE POLICY consent_events_member_insert ON app.case_consent_events
  FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND actor_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = case_consent_events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = case_consent_events.tenant_id AND tenant.status = 'active'
    )
  );

-- Audit events remain insert-only and are restricted to staff roles that can record work.
DROP POLICY audit_events_member_scope ON audit.events;
CREATE POLICY audit_events_member_insert ON audit.events
  FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND actor_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = audit.events.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = audit.events.tenant_id AND tenant.status = 'active'
    )
  );

COMMENT ON COLUMN app.service_cases.idempotency_key IS
  'Client-supplied request key scoped to tenant; API validates replay fingerprint.';
COMMENT ON COLUMN app.case_consent_events.request_fingerprint IS
  'SHA-256 of canonical consent decision payload for safe idempotent retries.';
