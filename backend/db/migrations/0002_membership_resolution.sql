-- Resolve memberships before a tenant context exists, without granting browser-facing
-- or general API roles direct access to membership rows.
-- This is a versioned migration and is intentionally applied once.
CREATE ROLE colorist_membership_resolver NOLOGIN NOINHERIT NOBYPASSRLS;

GRANT USAGE ON SCHEMA app TO colorist_membership_resolver;
GRANT SELECT ON app.tenants, app.tenant_memberships TO colorist_membership_resolver;

-- The verified subject is set transaction-locally by the API before assuming this role.
-- Membership RLS prevents an unfiltered query from returning another principal's rows.
CREATE POLICY memberships_resolver_read ON app.tenant_memberships
  FOR SELECT TO colorist_membership_resolver
  USING (
    status = 'active'
    AND user_subject = nullif(current_setting('app.user_subject', true), '')
  );

-- Tenant names/IDs are visible to the resolver only when the verified principal
-- has an active membership in that tenant. The membership policy above also applies
-- to this EXISTS subquery, keeping the lookup subject-scoped.
CREATE POLICY tenants_membership_resolver_read ON app.tenants
  FOR SELECT TO colorist_membership_resolver
  USING (
    status = 'active'
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = tenants.id
        AND membership.status = 'active'
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
    )
  );

COMMENT ON ROLE colorist_membership_resolver IS
  'NOLOGIN, NOINHERIT, NOBYPASSRLS capability role for server-only subject-scoped membership resolution before tenant context.';
