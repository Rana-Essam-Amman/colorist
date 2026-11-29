import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import {
  assessTrustedLearningEligibility,
  type TrustedLearningAuthorization
} from "./trusted-learning-eligibility.js";
import type { LearningContribution } from "./descriptive-learning-engine.js";

/**
 * Server-only input assembled from a tenant-scoped case read plus current
 * consent, salon participation, jurisdiction, catalog and quality records.
 * Never accept this envelope or its approvals from a browser request.
 */
export interface ApprovedLearningCase {
  readonly record: ServiceOutcomeRecord;
  readonly authorization: TrustedLearningAuthorization;
}

const mapEvenness = (
  record: ServiceOutcomeRecord
): LearningContribution["evenness"] => {
  const outcome = record.outcome;
  if (outcome === null || outcome.zones.length !== record.actual.zones.length) return null;

  const workedZones = new Set(record.actual.zones.map((zone) => zone.zone));
  if (outcome.zones.some((zone) => !workedZones.has(zone.zone))) return null;

  const values = new Set(outcome.zones.map((zone) => zone.evenness));
  if (values.size !== 1) return "notAssessed";

  const value = outcome.zones[0]?.evenness;
  return value === undefined ? null : value;
};

const mapTargetResult = (
  record: ServiceOutcomeRecord
): LearningContribution["targetResult"] => {
  if (record.outcome === null) return null;
  return record.outcome.professionalAssessment;
};

/**
 * Converts one case into at most one minimized contribution, and only after
 * the complete trusted authorization envelope passes. Zones never inflate
 * the cohort. The result contains no case, tenant, client or staff identifiers.
 */
export const buildLearningContributions = (
  approvedCases: readonly ApprovedLearningCase[]
): LearningContribution[] => {
  const contributions: LearningContribution[] = [];

  for (const approved of approvedCases) {
    const eligibility = assessTrustedLearningEligibility(approved.record, approved.authorization);
    if (eligibility.status !== "eligible" || approved.record.outcome === null) continue;

    contributions.push({
      contributionId: approved.record.recordId,
      eligibility: "eligible",
      jurisdictionCode: eligibility.jurisdictionCode,
      service: approved.record.service,
      catalogVersion: eligibility.catalogVersion,
      startingLevelBand: eligibility.startingLevelBand,
      observedAt: approved.record.outcome.observedAt,
      targetResult: mapTargetResult(approved.record),
      evenness: mapEvenness(approved.record)
    });
  }

  return contributions;
};
