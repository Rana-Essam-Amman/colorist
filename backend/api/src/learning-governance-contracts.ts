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

export interface GovernanceRow {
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

export function mapTenantLearningGovernance(row: GovernanceRow): TenantLearningGovernance {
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
}
