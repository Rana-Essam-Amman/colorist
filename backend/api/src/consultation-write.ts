import { createHash, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type {
  ConsultationCaseRecord, ConsultationCreateResult, CreateConsultationCaseInput
} from "./consultation-contracts.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

interface ConsultationRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  diagnosis_id: string;
  service_key: string;
  diagnosis_schema_version: number;
  market: "IT" | "JO";
  diagnosis_snapshot: Record<string, unknown>;
  consultation_version: number;
  status: ConsultationCaseRecord["status"];
  salon_record_consent: "granted";
  secondary_learning_consent: "granted" | "denied";
  consent_policy_version: string;
  consented_at: Date | string;
  created_at: Date | string;
  updated_at: Date | string;
  request_fingerprint?: string;
}

function toIsoTimestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapConsultation(row: ConsultationRow): ConsultationCaseRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    clientRef: row.client_ref,
    diagnosisId: row.diagnosis_id,
    serviceKey: row.service_key,
    schemaVersion: row.diagnosis_schema_version,
    market: row.market,
    diagnosisSnapshot: row.diagnosis_snapshot,
    consultationVersion: row.consultation_version,
    status: row.status,
    salonRecordConsent: row.salon_record_consent,
    secondaryLearningConsent: row.secondary_learning_consent,
    consentPolicyVersion: row.consent_policy_version,
    consentedAt: toIsoTimestamp(row.consented_at),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at)
  };
}

const columns = `
  id::text, tenant_id::text, client_ref, diagnosis_id, service_key,
  diagnosis_schema_version, market, diagnosis_snapshot, consultation_version,
  status, salon_record_consent, secondary_learning_consent, consent_policy_version,
  consented_at, created_at, updated_at
`;

export async function createConsultationCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  input: CreateConsultationCaseInput,
  idempotencyKey: string,
  requestFingerprint: string,
  policyVersion: string
): Promise<ConsultationCreateResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const keyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`${tenantId.toLowerCase()}:consultation-key:${keyHash}`]
    );
    const existing = await client.query<ConsultationRow>(
      `SELECT ${columns}, request_fingerprint
       FROM app.consultation_cases
       WHERE tenant_id = $1::uuid AND idempotency_key_hash = $2
       LIMIT 1`,
      [tenantId, keyHash]
    );
    const existingRow = existing.rows[0];
    if (existingRow) {
      await client.query("COMMIT");
      return existingRow.request_fingerprint === requestFingerprint
        ? { kind: "replayed", consultation: mapConsultation(existingRow) }
        : { kind: "conflict", consultation: null };
    }

    const inserted = await client.query<ConsultationRow>(
      `INSERT INTO app.consultation_cases (
         id, tenant_id, client_ref, diagnosis_id, service_key,
         diagnosis_schema_version, market, diagnosis_snapshot,
         salon_record_consent, secondary_learning_consent,
         consent_policy_version, consented_by_user_subject, consented_at,
         created_by_user_subject, idempotency_key_hash, request_fingerprint
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8::jsonb,
         $9, $10, $11, $12, now(), $12, $13, $14
       )
       RETURNING ${columns}`,
      [
        randomUUID(), tenantId, input.clientRef, randomUUID(), input.serviceKey,
        input.schemaVersion, input.market, JSON.stringify(input.diagnosisSnapshot),
        input.salonRecordConsent, input.secondaryLearningConsent, policyVersion,
        subject, keyHash, requestFingerprint
      ]
    );
    const row = inserted.rows[0];
    if (!row) throw new Error("consultation_insert_returned_no_row");
    await client.query("COMMIT");
    return { kind: "created", consultation: mapConsultation(row) };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}

export async function getConsultationCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  consultationId: string
): Promise<ConsultationCaseRecord | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<ConsultationRow>(
      `SELECT ${columns}
       FROM app.consultation_cases
       WHERE tenant_id = $1::uuid AND id = $2::uuid
       LIMIT 1`,
      [tenantId, consultationId]
    );
    await client.query("COMMIT");
    return result.rows[0] ? mapConsultation(result.rows[0]) : null;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}
