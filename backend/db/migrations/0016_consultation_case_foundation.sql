-- Durable consultation aggregate root, introduced without guessing parents for
-- pre-existing formula requests. New request creation will require a consultation
-- link in a later API-enforcement slice. This migration does not enable formulas.
BEGIN;

CREATE TABLE app.consultation_cases (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  client_ref text NOT NULL CHECK (client_ref ~ '^[A-Za-z0-9._:-]{8,120}$'),
  diagnosis_id text NOT NULL CHECK (length(trim(diagnosis_id)) BETWEEN 1 AND 120),
  service_key text NOT NULL CHECK (length(trim(service_key)) BETWEEN 1 AND 100),
  diagnosis_schema_version integer NOT NULL CHECK (diagnosis_schema_version > 0),
  market text NOT NULL CHECK (market IN ('IT', 'JO')),
  diagnosis_snapshot jsonb NOT NULL CHECK (jsonb_typeof(diagnosis_snapshot) = 'object'),
  consultation_version integer NOT NULL DEFAULT 1 CHECK (consultation_version > 0),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'completed', 'cancelled', 'retired')),
  salon_record_consent text NOT NULL CHECK (salon_record_consent = 'granted'),
  secondary_learning_consent text NOT NULL
    CHECK (secondary_learning_consent IN ('granted', 'denied')),
  consent_policy_version text NOT NULL
    CHECK (length(trim(consent_policy_version)) BETWEEN 1 AND 80),
  consented_by_user_subject text NOT NULL
    CHECK (length(consented_by_user_subject) BETWEEN 1 AND 200),
  consented_at timestamptz NOT NULL,
  created_by_user_subject text NOT NULL
    CHECK (length(created_by_user_subject) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, id, client_ref),
  FOREIGN KEY (tenant_id, created_by_user_subject)
    REFERENCES app.tenant_memberships (tenant_id, user_subject) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, consented_by_user_subject)
    REFERENCES app.tenant_memberships (tenant_id, user_subject) ON DELETE RESTRICT
);

CREATE INDEX consultation_cases_tenant_recent_idx
  ON app.consultation_cases (tenant_id, created_at DESC, id DESC);
CREATE INDEX consultation_cases_tenant_client_recent_idx
  ON app.consultation_cases (tenant_id, client_ref, created_at DESC, id DESC);

ALTER TABLE app.consultation_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.consultation_cases FORCE ROW LEVEL SECURITY;

CREATE POLICY consultation_cases_member_read
  ON app.consultation_cases FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = consultation_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = consultation_cases.tenant_id AND tenant.status = 'active'
    )
  );

CREATE POLICY consultation_cases_staff_insert
  ON app.consultation_cases FOR INSERT TO colorist_api_runtime
  WITH CHECK (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND created_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND consented_by_user_subject = nullif(current_setting('app.user_subject', true), '')
    AND EXISTS (
      SELECT 1 FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = consultation_cases.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
        AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
    )
    AND EXISTS (
      SELECT 1 FROM app.tenants AS tenant
      WHERE tenant.id = consultation_cases.tenant_id AND tenant.status = 'active'
    )
  );

-- No UPDATE/DELETE is granted. Consultation mutation and retention will use
-- separately reviewed versioned/transactional operations, not direct table writes.
GRANT SELECT, INSERT ON app.consultation_cases TO colorist_api_runtime;

-- Transitional nullable link: existing formula-request rows are deliberately
-- left unlinked; client_ref is not a safe way to infer their consultation parent.
ALTER TABLE app.formula_requests
  ADD COLUMN consultation_case_id uuid;

ALTER TABLE app.formula_requests
  ADD CONSTRAINT formula_requests_consultation_case_fk
    FOREIGN KEY (tenant_id, consultation_case_id)
    REFERENCES app.consultation_cases (tenant_id, id)
    ON DELETE RESTRICT;

CREATE INDEX formula_requests_consultation_case_idx
  ON app.formula_requests (tenant_id, consultation_case_id)
  WHERE consultation_case_id IS NOT NULL;

COMMENT ON TABLE app.consultation_cases IS
  'Durable tenant-scoped consultation aggregate root. Diagnosis is a minimized immutable creation snapshot; formula and service links are tenant-scoped.';
COMMENT ON COLUMN app.formula_requests.consultation_case_id IS
  'Nullable only for legacy rows during migration. New formula-request API writes must require a consultation case before its gate can be enabled.';

COMMIT;
