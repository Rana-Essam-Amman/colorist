-- Tenant catalog context is operator-provisioned and read-only to the API runtime.
-- No tenant is seeded and no live database is modified by this source migration.
CREATE TABLE app.tenant_catalog_contexts (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  market_code text NOT NULL CHECK (market_code ~ '^[A-Z]{2}$'),
  brand_id text NOT NULL CHECK (brand_id ~ '^[a-z0-9][a-z0-9._:-]{0,79}$'),
  product_line_id text NOT NULL CHECK (product_line_id ~ '^[a-z0-9][a-z0-9._:-]{0,99}$'),
  source_market_code text NOT NULL CHECK (source_market_code ~ '^[A-Z]{2}$'),
  applicability_id text NOT NULL CHECK (applicability_id ~ '^[a-z0-9][a-z0-9._:-]{0,119}$'),
  catalog_dataset_id text NOT NULL CHECK (catalog_dataset_id ~ '^[a-z0-9][a-z0-9._:-]{0,119}$'),
  catalog_version text NOT NULL CHECK (catalog_version ~ '^[A-Za-z0-9._:-]{1,120}$'),
  mapping_basis text NOT NULL CHECK (mapping_basis IN (
    'manufacturer_confirmation',
    'regulatory_confirmation',
    'project_owner_attestation'
  )),
  mapping_reference text NOT NULL CHECK (length(trim(mapping_reference)) BETWEEN 1 AND 240),
  status text NOT NULL CHECK (status IN ('active', 'suspended', 'superseded')),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz,
  recorded_by text NOT NULL CHECK (length(trim(recorded_by)) BETWEEN 1 AND 160),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_until IS NULL OR effective_until > effective_from)
);

CREATE UNIQUE INDEX tenant_catalog_contexts_one_active_per_tenant
  ON app.tenant_catalog_contexts (tenant_id)
  WHERE status = 'active';

CREATE INDEX tenant_catalog_contexts_tenant_history_idx
  ON app.tenant_catalog_contexts (tenant_id, recorded_at DESC);

ALTER TABLE app.tenant_catalog_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_catalog_contexts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_catalog_contexts_member_read
  ON app.tenant_catalog_contexts FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
      WHERE membership.tenant_id = tenant_catalog_contexts.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
        AND tenant.status = 'active'
    )
  );

GRANT SELECT ON app.tenant_catalog_contexts TO colorist_api_runtime;

COMMENT ON TABLE app.tenant_catalog_contexts IS
  'Operator-provisioned market, brand, product-line and catalog applicability for one tenant. API runtime has SELECT only; all write authority remains outside the application.';
COMMENT ON COLUMN app.tenant_catalog_contexts.mapping_basis IS
  'Evidence class for market applicability. project_owner_attestation is not manufacturer or regulatory confirmation.';
COMMENT ON COLUMN app.tenant_catalog_contexts.mapping_reference IS
  'Immutable reference to the operator-reviewed attestation or external confirmation record.';
COMMENT ON COLUMN app.tenant_catalog_contexts.recorded_by IS
  'Operator audit label; this field is not a credential and is not accepted from API requests.';
