-- Secure, tenant-scoped retention revocation and deletion.
-- Runtime receives EXECUTE on one constrained SECURITY DEFINER function only;
-- it receives no direct DELETE privileges on operational, audit, or learning tables.

CREATE TABLE audit.retention_tombstones (
  tenant_id uuid NOT NULL REFERENCES app.tenants(id) ON DELETE RESTRICT,
  deletion_key_hash text NOT NULL CHECK (deletion_key_hash ~ '^[0-9a-f]{64}$'),
  deletion_fingerprint text NOT NULL CHECK (deletion_fingerprint ~ '^[0-9a-f]{64}$'),
  case_key_hash text NOT NULL CHECK (case_key_hash ~ '^[0-9a-f]{64}$'),
  revoked_scope text NOT NULL DEFAULT 'salon_record'
    CHECK (revoked_scope = 'salon_record'),
  deleted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, deletion_key_hash),
  UNIQUE (tenant_id, case_key_hash)
);

ALTER TABLE audit.retention_tombstones ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.retention_tombstones FORCE ROW LEVEL SECURITY;

CREATE POLICY retention_tombstones_member_read
  ON audit.retention_tombstones
  FOR SELECT TO colorist_api_runtime
  USING (
    tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM app.tenant_memberships AS membership
      WHERE membership.tenant_id = retention_tombstones.tenant_id
        AND membership.user_subject = nullif(current_setting('app.user_subject', true), '')
        AND membership.status = 'active'
    )
  );

GRANT SELECT ON audit.retention_tombstones TO colorist_api_runtime;

CREATE FUNCTION app.delete_service_case_for_retention(
  p_tenant_id uuid,
  p_case_id uuid,
  p_deletion_key_hash text,
  p_deletion_fingerprint text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_subject text := nullif(current_setting('app.user_subject', true), '');
  v_context_tenant text := nullif(current_setting('app.tenant_id', true), '');
  v_case_key_hash text;
  v_existing_fingerprint text;
  v_deleted_count integer;
BEGIN
  IF v_subject IS NULL OR (v_context_tenant IS NULL OR v_context_tenant::uuid IS DISTINCT FROM p_tenant_id) THEN
    RETURN 'not_found';
  END IF;

  IF p_deletion_key_hash IS NULL OR p_deletion_key_hash !~ '^[0-9a-f]{64}$'
     OR p_deletion_fingerprint IS NULL OR p_deletion_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_retention_request' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
  ) THEN
    RETURN 'not_found';
  END IF;

  -- Serialize retries of the same deletion request before checking its tombstone.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':retention:' || p_deletion_key_hash, 0)
  );

  SELECT deletion_fingerprint
    INTO v_existing_fingerprint
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id
      AND deletion_key_hash = p_deletion_key_hash;

  IF FOUND THEN
    RETURN CASE
      WHEN v_existing_fingerprint = p_deletion_fingerprint THEN 'replayed'
      ELSE 'conflict'
    END;
  END IF;

  -- Read the immutable creation key first, then take the same advisory lock used by
  -- createServiceCase. This ordering avoids a delete-vs-create idempotency race.
  SELECT encode(sha256(convert_to(idempotency_key, 'UTF8')), 'hex')
    INTO v_case_key_hash
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  IF NOT FOUND OR v_case_key_hash IS NULL THEN
    RETURN 'not_found';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':case:' || v_case_key_hash, 0)
  );

  -- A second deletion key may have raced for the same case. The first successful
  -- transaction owns the unique case-key tombstone.
  IF EXISTS (
    SELECT 1
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id AND case_key_hash = v_case_key_hash
  ) THEN
    RETURN 'already_deleted';
  END IF;

  PERFORM 1
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  INSERT INTO audit.retention_tombstones (
    tenant_id, deletion_key_hash, deletion_fingerprint, case_key_hash
  ) VALUES (
    p_tenant_id, p_deletion_key_hash, p_deletion_fingerprint, v_case_key_hash
  );

  -- Retract a contribution only when no other ingestion receipt references it.
  -- Deleting the contribution nulls its receipt FK; receipts for this case are
  -- then removed in the same transaction.
  DELETE FROM learning.contributions AS contribution
  WHERE contribution.id IN (
    SELECT receipt.contribution_id
    FROM audit.ingestion_receipts AS receipt
    WHERE receipt.tenant_id = p_tenant_id
      AND receipt.case_id = p_case_id
      AND receipt.contribution_id IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1
    FROM audit.ingestion_receipts AS other_receipt
    WHERE other_receipt.contribution_id = contribution.id
      AND (other_receipt.tenant_id <> p_tenant_id OR other_receipt.case_id <> p_case_id)
  );

  DELETE FROM audit.ingestion_receipts
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM app.case_consent_events
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM audit.events
    WHERE tenant_id = p_tenant_id
      AND object_type = 'service_case'
      AND lower(object_ref) = p_case_id::text;

  DELETE FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count <> 1 THEN
    RAISE EXCEPTION 'retention_delete_incomplete' USING ERRCODE = '40001';
  END IF;

  RETURN 'deleted';
END;
$function$;

REVOKE ALL ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE audit.retention_tombstones IS
  'Minimal replay-prevention record for salon-record revocation and case deletion. Contains tenant scope, irreversible request-key hashes, a request fingerprint, scope, and deletion time; no case ID, client reference, staff subject, notes, or payload.';
COMMENT ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) IS
  'Atomically revokes salon-record retention and deletes the case, its consent history, its ingestion receipts, and unshared learning contributions. Callable only by the restricted API runtime; no direct DELETE grants are added.';

     OR p_deletion_fingerprint IS NULL OR p_deletion_fingerprint !~ '^[0-9a-f]{64}
    RAISE EXCEPTION 'invalid_retention_request' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
  ) THEN
    RETURN 'not_found';
  END IF;

  -- Serialize retries of the same deletion request before checking its tombstone.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':retention:' || p_deletion_key_hash, 0)
  );

  SELECT deletion_fingerprint
    INTO v_existing_fingerprint
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id
      AND deletion_key_hash = p_deletion_key_hash;

  IF FOUND THEN
    RETURN CASE
      WHEN v_existing_fingerprint = p_deletion_fingerprint THEN 'replayed'
      ELSE 'conflict'
    END;
  END IF;

  -- Read the immutable creation key first, then take the same advisory lock used by
  -- createServiceCase. This ordering avoids a delete-vs-create idempotency race.
  SELECT encode(sha256(convert_to(idempotency_key, 'UTF8')), 'hex')
    INTO v_case_key_hash
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  IF NOT FOUND OR v_case_key_hash IS NULL THEN
    RETURN 'not_found';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':case:' || v_case_key_hash, 0)
  );

  -- A second deletion key may have raced for the same case. The first successful
  -- transaction owns the unique case-key tombstone.
  IF EXISTS (
    SELECT 1
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id AND case_key_hash = v_case_key_hash
  ) THEN
    RETURN 'already_deleted';
  END IF;

  PERFORM 1
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  INSERT INTO audit.retention_tombstones (
    tenant_id, deletion_key_hash, deletion_fingerprint, case_key_hash
  ) VALUES (
    p_tenant_id, p_deletion_key_hash, p_deletion_fingerprint, v_case_key_hash
  );

  -- Retract a contribution only when no other ingestion receipt references it.
  -- Deleting the contribution nulls its receipt FK; receipts for this case are
  -- then removed in the same transaction.
  DELETE FROM learning.contributions AS contribution
  WHERE contribution.id IN (
    SELECT receipt.contribution_id
    FROM audit.ingestion_receipts AS receipt
    WHERE receipt.tenant_id = p_tenant_id
      AND receipt.case_id = p_case_id
      AND receipt.contribution_id IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1
    FROM audit.ingestion_receipts AS other_receipt
    WHERE other_receipt.contribution_id = contribution.id
      AND (other_receipt.tenant_id <> p_tenant_id OR other_receipt.case_id <> p_case_id)
  );

  DELETE FROM audit.ingestion_receipts
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM app.case_consent_events
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM audit.events
    WHERE tenant_id = p_tenant_id
      AND object_type = 'service_case'
      AND object_ref = p_case_id::text;

  DELETE FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count <> 1 THEN
    RAISE EXCEPTION 'retention_delete_incomplete' USING ERRCODE = '40001';
  END IF;

  RETURN 'deleted';
END;
$function$;

REVOKE ALL ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE audit.retention_tombstones IS
  'Minimal replay-prevention record for salon-record revocation and case deletion. Contains tenant scope, irreversible request-key hashes, a request fingerprint, scope, and deletion time; no case ID, client reference, staff subject, notes, or payload.';
COMMENT ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) IS
  'Atomically revokes salon-record retention and deletes the case, its consent history, its ingestion receipts, and unshared learning contributions. Callable only by the restricted API runtime; no direct DELETE grants are added.';
 THEN
    RAISE EXCEPTION 'invalid_retention_request' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM app.tenant_memberships AS membership
    WHERE membership.tenant_id = p_tenant_id
      AND membership.user_subject = v_subject
      AND membership.status = 'active'
      AND membership.role IN ('owner', 'admin', 'colorist', 'assistant')
  ) THEN
    RETURN 'not_found';
  END IF;

  -- Serialize retries of the same deletion request before checking its tombstone.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':retention:' || p_deletion_key_hash, 0)
  );

  SELECT deletion_fingerprint
    INTO v_existing_fingerprint
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id
      AND deletion_key_hash = p_deletion_key_hash;

  IF FOUND THEN
    RETURN CASE
      WHEN v_existing_fingerprint = p_deletion_fingerprint THEN 'replayed'
      ELSE 'conflict'
    END;
  END IF;

  -- Read the immutable creation key first, then take the same advisory lock used by
  -- createServiceCase. This ordering avoids a delete-vs-create idempotency race.
  SELECT encode(sha256(convert_to(idempotency_key, 'UTF8')), 'hex')
    INTO v_case_key_hash
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  IF NOT FOUND OR v_case_key_hash IS NULL THEN
    RETURN 'not_found';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_tenant_id::text || ':case:' || v_case_key_hash, 0)
  );

  -- A second deletion key may have raced for the same case. The first successful
  -- transaction owns the unique case-key tombstone.
  IF EXISTS (
    SELECT 1
    FROM audit.retention_tombstones
    WHERE tenant_id = p_tenant_id AND case_key_hash = v_case_key_hash
  ) THEN
    RETURN 'already_deleted';
  END IF;

  PERFORM 1
    FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  INSERT INTO audit.retention_tombstones (
    tenant_id, deletion_key_hash, deletion_fingerprint, case_key_hash
  ) VALUES (
    p_tenant_id, p_deletion_key_hash, p_deletion_fingerprint, v_case_key_hash
  );

  -- Retract a contribution only when no other ingestion receipt references it.
  -- Deleting the contribution nulls its receipt FK; receipts for this case are
  -- then removed in the same transaction.
  DELETE FROM learning.contributions AS contribution
  WHERE contribution.id IN (
    SELECT receipt.contribution_id
    FROM audit.ingestion_receipts AS receipt
    WHERE receipt.tenant_id = p_tenant_id
      AND receipt.case_id = p_case_id
      AND receipt.contribution_id IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1
    FROM audit.ingestion_receipts AS other_receipt
    WHERE other_receipt.contribution_id = contribution.id
      AND (other_receipt.tenant_id <> p_tenant_id OR other_receipt.case_id <> p_case_id)
  );

  DELETE FROM audit.ingestion_receipts
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM app.case_consent_events
    WHERE tenant_id = p_tenant_id AND case_id = p_case_id;

  DELETE FROM audit.events
    WHERE tenant_id = p_tenant_id
      AND object_type = 'service_case'
      AND object_ref = p_case_id::text;

  DELETE FROM app.service_cases
    WHERE tenant_id = p_tenant_id AND id = p_case_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count <> 1 THEN
    RAISE EXCEPTION 'retention_delete_incomplete' USING ERRCODE = '40001';
  END IF;

  RETURN 'deleted';
END;
$function$;

REVOKE ALL ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text)
  TO colorist_api_runtime;

COMMENT ON TABLE audit.retention_tombstones IS
  'Minimal replay-prevention record for salon-record revocation and case deletion. Contains tenant scope, irreversible request-key hashes, a request fingerprint, scope, and deletion time; no case ID, client reference, staff subject, notes, or payload.';
COMMENT ON FUNCTION app.delete_service_case_for_retention(uuid, uuid, text, text) IS
  'Atomically revokes salon-record retention and deletes the case, its consent history, its ingestion receipts, and unshared learning contributions. Callable only by the restricted API runtime; no direct DELETE grants are added.';
