import { createHash, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { CaseConsentDecision, CreateServiceCaseInput, StoredServiceCase } from "./case-contracts.js";
import { mapStoredCase, readConsents } from "./case-read.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

interface InsertedCaseRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  service_key: string;
  schema_version: number;
  case_version: number;
  diagnosis: Record<string, unknown>;
  planned_snapshot: Record<string, unknown>;
  actual_work: Record<string, unknown>;
  observed_result: Record<string, unknown>;
  created_at: Date | string;
  request_fingerprint?: string;
}

export async function createServiceCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  input: CreateServiceCaseInput,
  catalogVersion: string,
  idempotencyKey: string,
  requestFingerprint: string,
  policyVersion: string
): Promise<{ kind: "created" | "replayed" | "conflict" | "retired"; record: StoredServiceCase | null }> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const caseKeyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`${tenantId.toLowerCase()}:case:${caseKeyHash}`]
    );
    const retired = await client.query(
      `SELECT 1 FROM audit.retention_tombstones
       WHERE tenant_id = $1::uuid AND case_key_hash = $2
       LIMIT 1`,
      [tenantId, caseKeyHash]
    );
    if (retired.rows.length > 0) {
      await client.query("COMMIT");
      return { kind: "retired", record: null };
    }

    const caseId = randomUUID();
    const inserted = await client.query<InsertedCaseRow>(
      `INSERT INTO app.service_cases (
         id, tenant_id, client_ref, service_key, schema_version, catalog_version, case_version,
         diagnosis, planned_snapshot, actual_work, observed_result,
         created_by_user_subject, idempotency_key, request_fingerprint
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4, $5, $6, 1,
         $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb,
         $11, $12, $13
       )
       ON CONFLICT (tenant_id, idempotency_key)
         WHERE idempotency_key IS NOT NULL
       DO NOTHING
       RETURNING id::text, tenant_id::text, client_ref, service_key, schema_version,
         case_version, diagnosis, planned_snapshot, actual_work, observed_result, created_at`,
      [
        caseId, tenantId, input.clientRef, input.serviceKey, input.schemaVersion, catalogVersion,
        JSON.stringify(input.diagnosis), JSON.stringify(input.plannedSnapshot),
        JSON.stringify(input.actualWork), JSON.stringify(input.observedResult),
        subject, idempotencyKey, requestFingerprint
      ]
    );

    if (inserted.rows.length === 0) {
      const existing = await client.query<InsertedCaseRow>(
        `SELECT id::text, tenant_id::text, client_ref, service_key, schema_version,
           case_version, diagnosis, planned_snapshot, actual_work, observed_result,
           created_at, request_fingerprint
         FROM app.service_cases
         WHERE tenant_id = $1::uuid AND idempotency_key = $2
         LIMIT 1`,
        [tenantId, idempotencyKey]
      );
      const row = existing.rows[0];
      if (!row || row.request_fingerprint !== requestFingerprint) {
        await client.query("COMMIT");
        return { kind: "conflict", record: null };
      }
      const consents = await readConsents(client, tenantId, row.id);
      const record = mapStoredCase(row, consents);
      await client.query("COMMIT");
      return { kind: "replayed", record };
    }

    const row = inserted.rows[0];
    if (!row) throw new Error("case_insert_returned_no_row");
    for (const consent of input.consents) {
      await client.query(
        `INSERT INTO app.case_consent_events (
           id, tenant_id, case_id, scope, decision, policy_version,
           actor_user_subject, decided_at, idempotency_key, request_fingerprint
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, now(), $8, $9)`,
        [
          randomUUID(), tenantId, row.id, consent.scope, consent.decision,
          policyVersion, subject, `${idempotencyKey}:consent:${consent.scope}`,
          requestFingerprint
        ]
      );
    }
    await client.query(
      `INSERT INTO audit.events (
         id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
       ) VALUES ($1::uuid, $2::uuid, $3, 'service_case.created', 'service_case', $4, 'success')`,
      [randomUUID(), tenantId, subject, row.id]
    );
    const consents = await readConsents(client, tenantId, row.id);
    const record = mapStoredCase(row, consents);
    await client.query("COMMIT");
    return { kind: "created", record };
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
