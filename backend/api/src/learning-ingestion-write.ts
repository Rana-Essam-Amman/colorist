import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import type {
  IngestionCaseRow, IngestionEvidenceRow, LearningIngestionResult
} from "./learning-ingestion-contracts.js";
import { buildServerLearningCandidate } from "./learning-ingestion-candidate.js";

const results: readonly LearningIngestionResult[] = [
  "accepted", "withheld", "awaiting_review", "replayed_accepted", "replayed_withheld",
  "replayed_withdrawn", "already_processed", "conflict", "not_found"
];

export async function ingestServiceCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  caseId: string,
  idempotencyKey: string,
  requestFingerprint: string,
  policyVersion: string
): Promise<LearningIngestionResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const caseResult = await client.query<IngestionCaseRow>(
      `SELECT id::text, tenant_id::text, client_ref, service_key, schema_version,
         catalog_version, created_at, diagnosis, planned_snapshot, actual_work, observed_result
       FROM app.service_cases
       WHERE tenant_id = $1::uuid AND id = $2::uuid
       LIMIT 1`,
      [tenantId, caseId]
    );
    const row = caseResult.rows[0];
    if (!row) {
      await client.query("COMMIT");
      return "not_found";
    }

    const evidenceResult = await client.query<IngestionEvidenceRow>(
      "SELECT * FROM app.read_case_learning_evidence($1::uuid, $2::uuid)",
      [tenantId, caseId]
    );
    const evidence = evidenceResult.rows[0];
    if (!evidence) {
      await client.query("COMMIT");
      return "not_found";
    }

    const candidate = buildServerLearningCandidate(row, evidence);
    const idempotencyKeyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    const result = await client.query<{ status: LearningIngestionResult }>(
      "SELECT app.ingest_case_learning_contribution($1::uuid, $2::uuid, $3::jsonb, $4, $5, $6) AS status",
      [
        tenantId, caseId, candidate === null ? null : JSON.stringify(candidate),
        idempotencyKeyHash, requestFingerprint, policyVersion
      ]
    );
    const status = result.rows[0]?.status;
    if (!status || !results.includes(status)) {
      throw new Error("invalid_learning_ingestion_result");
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
