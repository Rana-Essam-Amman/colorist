-- Resolve memberships before a tenant context exists, without granting browser-facing
-- or general API roles direct access to membership rows.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'colorist_membership_resolver') THEN
    CREATE ROLE colorist_membership_resolver NOLOGIN NOINHERIT NOBYPASSRLS;
  ELSE
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'colorist_membership_resolver'
      AND (rolcanlogin OR rolbypassrls OR rolinherit)) THEN
      RAISE EXCEPTION 'colorist_membership_resolver exists with unsafe role attributes';
    END IF;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA app TO colorist_membership_resolver;
GRANT SELECT ON app.tenants, app.tenant_memberships TO colorist_membership_resolver;

CREATE POLICY tenants_membership_resolver_read ON app.tenants
  FOR SELECT TO colorist_membership_resolver USING (status = 'active');

CREATE POLICY memberships_resolver_read ON app.tenant_memberships
  FOR SELECT TO colorist_membership_resolver USING (status = 'active');

-- Initial tenant bootstrap remains an operator-only database-owner action.
CREATE POLICY tenants_owner_bootstrap_insert ON app.tenants
  FOR INSERT TO colorist_owner WITH CHECK (status = 'active');

CREATE POLICY memberships_owner_bootstrap_insert ON app.tenant_memberships
  FOR INSERT TO colorist_owner WITH CHECK (status = 'active' AND role = 'owner');

COMMENT ON ROLE colorist_membership_resolver IS
  'NOLOGIN, NOINHERIT, NOBYPASSRLS capability role; server-only membership resolution before tenant context.';
