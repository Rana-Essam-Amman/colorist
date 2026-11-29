import type { TrustedLearningAuthorization } from "../../../src/domain/learning/trusted-learning-eligibility-types.js";
import type { IngestionCaseRow, IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { deriveStartingLevelBand } from "./learning-ingestion-starting-band.js";
import { mapApproval, mapParticipationDecision } from "./learning-ingestion-authorization-mappers.js";
import { latestApprovalTime } from "./learning-ingestion-authorization-time.js";

export { deriveStartingLevelBand } from "./learning-ingestion-starting-band.js";

function iso(value: Date | string | null): string | null {
  if (value === null) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

export function mapTrustedLearningAuthorization(
  row: IngestionCaseRow,
  evidence: IngestionEvidenceRow
): TrustedLearningAuthorization | null {
  const startingLevelBand = deriveStartingLevelBand(row);
  if (!startingLevelBand) return null;
  return {
    salonParticipation: mapParticipationDecision(
      evidence.participation_decision,
      evidence.participation_agreement_version,
      evidence.participation_decided_at
    ),
    clientConsent: {
      salonRecord: mapParticipationDecision(
        evidence.salon_record_decision,
        evidence.salon_record_policy_version,
        evidence.salon_record_decided_at
      ),
      secondaryLearning: mapParticipationDecision(
        evidence.secondary_learning_decision,
        evidence.secondary_learning_policy_version,
        evidence.secondary_learning_decided_at
      )
    },
    jurisdiction: {
      ...mapApproval(
        evidence.jurisdiction_approval_decision,
        evidence.jurisdiction_approval_version,
        evidence.jurisdiction_approval_effective_at,
        evidence.jurisdiction_approval_recorded_at,
        evidence.jurisdiction_declared_at
      ),
      jurisdictionCode: evidence.jurisdiction_code
    },
    staffGovernance: mapApproval(
      evidence.staff_governance_decision,
      evidence.staff_governance_policy_version,
      evidence.staff_governance_effective_at,
      evidence.staff_governance_recorded_at
    ),
    catalog: {
      ...mapApproval(
        evidence.catalog_approval_decision,
        evidence.catalog_approval_version,
        evidence.catalog_approval_effective_at,
        evidence.catalog_approval_recorded_at
      ),
      catalogVersion: row.catalog_version
    },
    quality: {
      status: evidence.quality_review_decision === "approved"
        ? "approved"
        : evidence.quality_review_decision === null ? "unreviewed" : "blocked",
      reviewedAt: iso(evidence.quality_reviewed_at)
    },
    startingLevelBand
  };
}
