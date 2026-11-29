import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import type {
  LearningEligibilityReason,
  TrustedLearningAuthorization
} from "./trusted-learning-eligibility-types.js";

const hasText = (value: string | null): boolean =>
  value !== null && value.trim().length > 0;

const approvedBeforeCase = (value: string | null, caseCreatedAt: number | null): boolean => {
  if (value === null || value.trim().length === 0 || caseCreatedAt === null) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && parsed <= caseCreatedAt;
};

export const collectGovernanceReasons = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningEligibilityReason[] => {
  const reasons: LearningEligibilityReason[] = [];
  const caseCreatedAt = Number.isFinite(Date.parse(record.createdAt))
    ? Date.parse(record.createdAt)
    : null;
  const { jurisdiction, staffGovernance, catalog } = authorization;

  if (jurisdiction.status !== "approved") reasons.push("jurisdiction_not_approved");
  if (!/^[A-Z]{2}$/.test(jurisdiction.jurisdictionCode ?? "") || !hasText(jurisdiction.version)) {
    reasons.push("jurisdiction_metadata_missing");
  }
  if (!approvedBeforeCase(jurisdiction.approvedAt, caseCreatedAt)) {
    reasons.push("jurisdiction_approval_after_case");
  }

  if (staffGovernance.status !== "approved") reasons.push("staff_governance_not_approved");
  if (!hasText(staffGovernance.version)) reasons.push("staff_governance_metadata_missing");
  if (!approvedBeforeCase(staffGovernance.approvedAt, caseCreatedAt)) {
    reasons.push("staff_governance_approval_after_case");
  }

  if (catalog.status !== "approved") reasons.push("catalog_not_approved");
  if (!hasText(catalog.catalogVersion) || !hasText(catalog.version)) {
    reasons.push("catalog_metadata_missing");
  }
  if (!approvedBeforeCase(catalog.approvedAt, caseCreatedAt)) {
    reasons.push("catalog_approval_after_case");
  }
  return reasons;
};
