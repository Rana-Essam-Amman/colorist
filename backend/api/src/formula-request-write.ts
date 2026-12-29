import { createHash, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type {
  CreateFormulaRequestInput,
  FormulaRequestCreateResult,
  FormulaRequestOutcomeStatus,
  FormulaRequestRecord,
  RecordFormulaRequestOutcomeInput
} from "./formula-request-contracts.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

interface FormulaRequestRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  diagnosis_id: string;
  service_key: string;
  diagnosis_schema_version: number;
  market: FormulaRequestRecord["market"];
  product_line_id: "moda-styling-125ml";
  catalog_version: string;
  rule_set_version: string;
  diagnosis_snapshot: Record<string, unknown>;
  requested_at: Date | string;
}

function mapFormulaRequest(row: FormulaRequestRow): FormulaRequestRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    clientRef: row.client_ref,
    diagnosisId: row.diagnosis_id,
    serviceKey: row.service_key,
    schemaVersion: row.diagnosis_schema_version,
    market: row.market,
    productLineId: row.product_line_id,
    catalogVersion: row.catalog_version,
    ruleSetVersion: row.rule_set_version,
    diagnosisSnapshot: row.diagnosis_snapshot,
    requestedAt: new Date(row.requested_at).toISOString()
  };
}

const requestColumns = `
  request.id::text, request.tenant_id::text, request.client_ref,
  request.diagnosis_id, request.service_key, request.diagnosis_schema_version,
  request.market, request.product_line_id, request.catalog_version,
  request.rule_set_version, request.diagnosis_snapshot, request.requested_at
`;

export async function createFormulaRequest(
  pool: Pool,
  subject: string,
  tenantId: string,
  input: CreateFormulaRequestInput,
  catalogVersion: string,
  ruleSetVersion: string,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<FormulaRequestCreateResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const keyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`${tenantId.toLowerCase()}:formula-request-key:${keyHash}`]
    );
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`${tenantId.toLowerCase()}:formula-request-stylist:${subject}`]
    );

    const existing = await client.query<FormulaRequestRow & { request_fingerprint: string }>(
      `SELECT ${requestColumns}, request.request_fingerprint
       FROM app.formula_requests AS request
       WHERE request.tenant_id = $1::uuid AND request.request_key_hash = $2
       LIMIT 1`,
      [tenantId, keyHash]
    );
    const existingRow = existing.rows[0];
    if (existingRow) {
      if (existingRow.request_fingerprint !== requestFingerprint) {
        await client.query("COMMIT");
        return { kind: "conflict", request: null };
      }
      await client.query("COMMIT");
      return { kind: "replayed", request: mapFormulaRequest(existingRow) };
    }

    const pending = await client.query<FormulaRequestRow>(
      `SELECT ${requestColumns}
       FROM app.formula_request_locks AS lock
       INNER JOIN app.formula_requests AS request
         ON request.tenant_id = lock.tenant_id
        AND request.id = lock.formula_request_id
       WHERE lock.tenant_id = $1::uuid
         AND lock.requested_by_user_subject = $2
       LIMIT 1`,
      [tenantId, subject]
    );
    if (pending.rows[0]) {
      await client.query("COMMIT");
      return { kind: "locked", request: mapFormulaRequest(pending.rows[0]) };
    }

    const inserted = await client.query<FormulaRequestRow>(
      `INSERT INTO app.formula_requests (
         id, tenant_id, requested_by_user_subject, client_ref, diagnosis_id,
         service_key, diagnosis_schema_version, market, product_line_id,
         catalog_version, rule_set_version, diagnosis_snapshot,
         request_key_hash, request_fingerprint
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, 'moda-styling-125ml',
         $9, $10, $11::jsonb, $12, $13
       )
       RETURNING id::text, tenant_id::text, client_ref, diagnosis_id, service_key,
         diagnosis_schema_version, market, product_line_id, catalog_version,
         rule_set_version, diagnosis_snapshot, requested_at`,
      [
        randomUUID(), tenantId, subject, input.clientRef, input.diagnosisId,
        input.serviceKey, input.schemaVersion, input.market, catalogVersion,
        ruleSetVersion, JSON.stringify(input.diagnosisSnapshot), keyHash, requestFingerprint
      ]
    );
    const row = inserted.rows[0];
    if (!row) throw new Error("formula_request_insert_returned_no_row");

    await client.query(
      `INSERT INTO app.formula_request_locks (
         tenant_id, requested_by_user_subject, formula_request_id
       ) VALUES ($1::uuid, $2, $3::uuid)`,
      [tenantId, subject, row.id]
    );
    await client.query(
      `INSERT INTO audit.events (
         id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
       ) VALUES ($1::uuid, $2::uuid, $3, 'formula_request.created', 'formula_request', $4, 'success')`,
      [randomUUID(), tenantId, subject, row.id]
    );
    await client.query("COMMIT");
    return { kind: "created", request: mapFormulaRequest(row) };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function getPendingFormulaRequest(
  pool: Pool,
  subject: string,
  tenantId: string
): Promise<FormulaRequestRecord | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<FormulaRequestRow>(
      `SELECT ${requestColumns}
       FROM app.formula_request_locks AS lock
       INNER JOIN app.formula_requests AS request
         ON request.tenant_id = lock.tenant_id
        AND request.id = lock.formula_request_id
       WHERE lock.tenant_id = $1::uuid
         AND lock.requested_by_user_subject = $2
       LIMIT 1`,
      [tenantId, subject]
    );
    await client.query("COMMIT");
    return result.rows[0] ? mapFormulaRequest(result.rows[0]) : null;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function recordFormulaRequestOutcome(
  pool: Pool,
  subject: string,
  tenantId: string,
  formulaRequestId: string,
  input: RecordFormulaRequestOutcomeInput,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<FormulaRequestOutcomeStatus> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const keyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    const result = await client.query<{ status: FormulaRequestOutcomeStatus }>(
      `SELECT app.record_formula_request_outcome(
        $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
        $6::jsonb, $7::jsonb, $8, $9, $10
      ) AS status`,
      [
        randomUUID(), randomUUID(), tenantId, formulaRequestId, input.disposition,
        input.disposition === "applied" ? JSON.stringify(input.actualWork) : null,
        input.disposition === "applied" ? JSON.stringify(input.observedResult) : null,
        input.disposition === "not_applied" ? input.reason : null,
        keyHash, requestFingerprint
      ]
    );
    const status = result.rows[0]?.status;
    if (!status || !["created", "replayed", "conflict", "not_found"].includes(status)) {
      throw new Error("invalid_formula_request_outcome_status");
    }
    await client.query("COMMIT");
    return status;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    client.release();
  }
}
