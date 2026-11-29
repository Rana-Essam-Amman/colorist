import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import type { GovernanceWriteResult, LearningDecision } from "./learning-governance-contracts.js";

async function recordGovernanceEvent(
  pool: Pool,
  subject: string,
  tenantId: string,
  query: string,
  values: (string | null)[]
): Promise<GovernanceWriteResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<{ status: GovernanceWriteResult }>(query, values);
    const status = result.rows[0]?.status;
    if (!status || !["created", "replayed", "conflict", "not_found"].includes(status)) {
      throw new Error("invalid_learning_governance_result");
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

export function recordTenantLearningParticipation(
  pool: Pool,
  subject: string,
  tenantId: string,
  decision: LearningDecision,
  agreementVersion: string,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<GovernanceWriteResult> {
  return recordGovernanceEvent(
    pool, subject, tenantId,
    "SELECT app.record_tenant_learning_participation($1::uuid, $2, $3, $4, $5) AS status",
    [tenantId, decision, agreementVersion, idempotencyKey, requestFingerprint]
  );
}

export function recordTenantLearningJurisdiction(
  pool: Pool,
  subject: string,
  tenantId: string,
  jurisdictionCode: string | null,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<GovernanceWriteResult> {
  return recordGovernanceEvent(
    pool, subject, tenantId,
    "SELECT app.record_tenant_learning_jurisdiction($1::uuid, $2, $3, $4) AS status",
    [tenantId, jurisdictionCode, idempotencyKey, requestFingerprint]
  );
}
