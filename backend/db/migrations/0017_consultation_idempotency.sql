-- Persist only a one-way idempotency-key digest and canonical request fingerprint.
-- The API compares fingerprints on replay; the unique index serializes one key per tenant.
BEGIN;

ALTER TABLE app.consultation_cases
  ADD COLUMN idempotency_key_hash text
    CHECK (idempotency_key_hash IS NULL OR idempotency_key_hash ~ '^[0-9a-f]{64}$'),
  ADD COLUMN request_fingerprint text
    CHECK (request_fingerprint IS NULL OR request_fingerprint ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT consultation_cases_idempotency_pair_check
    CHECK (
      (idempotency_key_hash IS NULL AND request_fingerprint IS NULL)
      OR
      (idempotency_key_hash IS NOT NULL AND request_fingerprint IS NOT NULL)
    );

CREATE UNIQUE INDEX consultation_cases_tenant_idempotency_key_idx
  ON app.consultation_cases (tenant_id, idempotency_key_hash)
  WHERE idempotency_key_hash IS NOT NULL;

COMMENT ON COLUMN app.consultation_cases.idempotency_key_hash IS
  'SHA-256 digest of the caller idempotency key; raw keys are never persisted.';
COMMENT ON COLUMN app.consultation_cases.request_fingerprint IS
  'SHA-256 fingerprint of the canonical validated create request, used to reject changed-payload key reuse.';

COMMIT;
