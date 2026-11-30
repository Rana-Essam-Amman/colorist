BEGIN;

INSERT INTO app.tenants (id, name) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Catalog Context Salon A'),
  ('22222222-2222-4222-8222-222222222222', 'Catalog Context Salon B');

INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES
  ('11111111-1111-4111-8111-111111111111', 'catalog-owner-a', 'owner', 'active'),
  ('11111111-1111-4111-8111-111111111111', 'catalog-revoked-a', 'owner', 'revoked'),
  ('22222222-2222-4222-8222-222222222222', 'catalog-owner-b', 'owner', 'active');

INSERT INTO app.tenant_catalog_contexts (
  id, tenant_id, market_code, brand_id, product_line_id, source_market_code,
  applicability_id, catalog_dataset_id, catalog_version, mapping_basis,
  mapping_reference, status, effective_from, recorded_by
) VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'JO', 'elgon', 'moda-styling-125ml', 'IT',
  'jordan-moda-styling', 'elgon-moda-styling-italy-technical-chart',
  'elgon-moda-styling-italy-v1', 'project_owner_attestation',
  'data/elgon/market-applicability/jordan-moda-styling.json',
  'active', now() - interval '1 day', 'ci-operator-fixture'
);

SET LOCAL ROLE colorist_api_runtime;
SELECT set_config('app.user_subject', 'catalog-owner-a', true);
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);

DO $$
BEGIN
  IF (SELECT count(*) FROM app.tenant_catalog_contexts) <> 1 THEN
    RAISE EXCEPTION 'active member must see exactly its configured catalog context';
  END IF;

  IF NOT has_table_privilege(current_user, 'app.tenant_catalog_contexts', 'SELECT')
     OR has_table_privilege(current_user, 'app.tenant_catalog_contexts', 'INSERT')
     OR has_table_privilege(current_user, 'app.tenant_catalog_contexts', 'UPDATE')
     OR has_table_privilege(current_user, 'app.tenant_catalog_contexts', 'DELETE') THEN
    RAISE EXCEPTION 'API runtime must have read-only catalog context access';
  END IF;
END $$;

SELECT set_config('app.tenant_id', '22222222-2222-4222-8222-222222222222', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.tenant_catalog_contexts) <> 0 THEN
    RAISE EXCEPTION 'forged tenant context exposed another salon catalog mapping';
  END IF;
END $$;

SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);
SELECT set_config('app.user_subject', 'catalog-revoked-a', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM app.tenant_catalog_contexts) <> 0 THEN
    RAISE EXCEPTION 'revoked membership retained catalog context access';
  END IF;
END $$;

RESET ROLE;
ROLLBACK;

\\echo 'PASS: tenant catalog context is operator-managed and tenant-RLS read-only'
