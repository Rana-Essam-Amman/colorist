-- Colorist backend foundation. No live data or runtime role is provisioned by this migration.
CREATE SCHEMA app;
CREATE SCHEMA learning;
CREATE SCHEMA audit;

CREATE TABLE audit.schema_migrations (
  version text PRIMARY KEY,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.tenants (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.tenant_memberships (
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  user_subject text NOT NULL CHECK (length(user_subject) BETWEEN 1 AND 200),
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'colorist', 'assistant', 'viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_subject)
);

CREATE TABLE app.service_cases (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  client_ref text NOT NULL CHECK (length(client_ref) BETWEEN 1 AND 120),
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  schema_version integer NOT NULL CHECK (schema_version > 0),
  case_version integer NOT NULL DEFAULT 1 CHECK (case_version > 0),
  diagnosis jsonb NOT NULL CHECK (jsonb_typeof(diagnosis) = 'object'),
  planned_snapshot jsonb NOT NULL CHECK (jsonb_typeof(planned_snapshot) = 'object'),
  actual_work jsonb NOT NULL CHECK (jsonb_typeof(actual_work) = 'object'),
  observed_result jsonb NOT NULL CHECK (jsonb_typeof(observed_result) = 'object'),
  created_by_user_subject text NOT NULL CHECK (length(created_by_user_subject) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, client_ref, id)
);
CREATE INDEX service_cases_tenant_created_idx ON app.service_cases (tenant_id, created_at DESC);

CREATE TABLE app.case_consent_events (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid,
  scope text NOT NULL CHECK (scope IN ('salon_record', 'secondary_learning', 'photography')),
  decision text NOT NULL CHECK (decision IN ('granted', 'denied', 'revoked')),
  policy_version text NOT NULL CHECK (length(policy_version) BETWEEN 1 AND 80),
  actor_user_subject text NOT NULL CHECK (length(actor_user_subject) BETWEEN 1 AND 200),
  decided_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 16 AND 200),
  FOREIGN KEY (tenant_id, case_id) REFERENCES app.service_cases (tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, idempotency_key)
);
CREATE INDEX case_consent_events_case_scope_idx ON app.case_consent_events (tenant_id, case_id, scope, recorded_at DESC);

-- This table intentionally has no tenant or person identifiers. Access remains closed until a trusted
-- ingestion service and a separately privileged aggregate-reader role are reviewed and provisioned.
CREATE TABLE learning.contributions (
  id uuid PRIMARY KEY,
  jurisdiction_code text NOT NULL CHECK (jurisdiction_code ~ '^[A-Z]{2}$'),
  service_key text NOT NULL CHECK (length(service_key) BETWEEN 1 AND 100),
  catalog_version text NOT NULL CHECK (length(catalog_version) BETWEEN 1 AND 80),
  starting_level_band smallint NOT NULL CHECK (starting_level_band BETWEEN 1 AND 10),
  target_level_band smallint NOT NULL CHECK (target_level_band BETWEEN 1 AND 10),
  evenness text NOT NULL CHECK (evenness IN ('even', 'uneven', 'not_assessed')),
  quality_band text NOT NULL CHECK (quality_band = 'accepted'),
  contribution_version integer NOT NULL CHECK (contribution_version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learning_contributions_cohort_idx ON learning.contributions
  (jurisdiction_code, service_key, catalog_version, starting_level_band, created_at);

CREATE TABLE audit.ingestion_receipts (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  case_id uuid NOT NULL,
  contribution_id uuid REFERENCES learning.contributions(id) ON DELETE SET NULL,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 16 AND 200),
  policy_version text NOT NULL CHECK (length(policy_version) BETWEEN 1 AND 80),
  result text NOT NULL CHECK (result IN ('accepted', 'rejected', 'withheld')),
  rejection_code text,
  received_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, case_id) REFERENCES app.service_cases (tenant_id, id) ON DELETE RESTRICT,
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE audit.events (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  actor_user_subject text NOT NULL CHECK (length(actor_user_subject) BETWEEN 1 AND 200),
  action text NOT NULL CHECK (length(action) BETWEEN 1 AND 100),
  object_type text NOT NULL CHECK (length(object_type) BETWEEN 1 AND 80),
  object_ref text NOT NULL CHECK (length(object_ref) BETWEEN 1 AND 160),
  outcome text NOT NULL CHECK (outcome IN ('success', 'denied', 'failed')),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_tenant_occurred_idx ON audit.events (tenant_id, occurred_at DESC);

ALTER TABLE app.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_context_read ON app.tenants FOR SELECT
  USING (id = nullif(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE app.tenant_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY membership_context_read ON app.tenant_memberships FOR SELECT
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND user_subject = nullif(current_setting('app.user_subject', true), '')
  );

ALTER TABLE app.service_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.service_cases FORCE ROW LEVEL SECURITY;
CREATE POLICY service_cases_tenant_scope ON app.service_cases
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE app.case_consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.case_consent_events FORCE ROW LEVEL SECURITY;
CREATE POLICY consent_events_tenant_scope ON app.case_consent_events
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE audit.ingestion_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.ingestion_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY ingestion_receipts_tenant_scope ON audit.ingestion_receipts
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE audit.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_events_tenant_scope ON audit.events
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

-- No policy is defined for contributions: ordinary database roles are denied by default.
ALTER TABLE learning.contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning.contributions FORCE ROW LEVEL SECURITY;
