import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";

export type LearningDecision = "granted" | "denied" | "revoked";
export type JurisdictionApprovalDecision = "approved" | "suspended" | "revoked";

export interface TenantLearningGovernance {
  participation: {
    decision: LearningDecision;
    agreementVersion: string;
    decidedAt: string;
  } | null;
  jurisdiction: {
    code: string | null;
    declaredAt: string;
    approval: {
      decision: JurisdictionApprovalDecision;
      version: string;
      effectiveAt: string;
      recordedAt: string;
    } | null;
  } | null;
}

export type GovernanceWriteResult = "created" | "replayed" | "conflict" | "not_found";

interface GovernanceRow {
  participation_decision: LearningDecision | null;
  participation_agreement_version: string | null;
  participation_decided_at: Date | string | null;
  jurisdiction_code: string | null;
  jurisdiction_declared_at: Date | string | null;
  jurisdiction_approval_decision: JurisdictionApprovalDecision | null;
  jurisdiction_approval_version: string | null;
  jurisdiction_approval_effective_at: Date | string | null;
  jurisdiction_approval_recorded_at: Date | string | null;
}

function timestamp(value: Date | string | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

export async function readTenantLearningGovernance(
  pool: Pool,
  subject: string,
  tenantId: string
): Promise<TenantLearningGovernance | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<GovernanceRow>(
      "SELECT * FROM app.read_tenant_learning_governance($1::uuid)",
      [tenantId]
    );
    await client.query("COMMIT");
    const row = result.rows[0];
    if (!row) return null;

    const participationAt = timestamp(row.participation_decided_at);
    const jurisdictionAt = timestamp(row.jurisdiction_declared_at);
    const approvalEffectiveAt = timestamp(row.jurisdiction_approval_effective_at);
    const approvalRecordedAt = timestamp(row.jurisdiction_approval_recorded_at);

    return {
      participation: row.participation_decision && row.participation_agreement_version && participationAt
        ? {
            decision: row.participation_decision,
            agreementVersion: row.participation_agreement_version,
            decidedAt: participationAt
          }
        : null,
      jurisdiction: jurisdictionAt
        ? {
            code: row.jurisdiction_code,
            declaredAt: jurisdictionAt,
            approval: row.jurisdiction_approval_decision &&
              row.jurisdiction_approval_version && approvalEffectiveAt && approvalRecordedAt
              ? {
                  decision: row.jurisdiction_approval_decision,
                  version: row.jurisdiction_approval_version,
                  effectiveAt: approvalEffectiveAt,
                  recordedAt: approvalRecordedAt
                }
              : null
          }
        : null
    };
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

async function recordGovernanceEvent(
  pool: Pool,
  subject: string,
  tenantId: string,
  query: string,
  values: readonly (string | null)[]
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
    pool,
    subject,
    tenantId,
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
    pool,
    subject,
    tenantId,
    "SELECT app.record_tenant_learning_jurisdiction($1::uuid, $2, $3, $4) AS status",
    [tenantId, jurisdictionCode, idempotencyKey, requestFingerprint]
  );
}
