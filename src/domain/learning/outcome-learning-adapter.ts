import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import {
  assessTrustedLearningEligibility,
  type TrustedLearningAuthorization
} from "./trusted-learning-eligibility.js";
import type { LearningContribution } from "./descriptive-learning-engine.js";

export interface LearningIngestionCandidate {
  readonly record: ServiceOutcomeRecord;
  readonly authorization: TrustedLearningAuthorization;
}

export type LearningContributionProjection = Pick<
  LearningContribution,
  "jurisdictionCode" | "service" | "catalogVersion" | "startingLevelBand" |
  "observedMonth" | "targetResult" | "evenness"
>;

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

/**
 * Builds only the minimized case-outcome projection. It is not an eligibility
 * decision: the database ingestion function must re-check every current consent,
 * governance, jurisdiction, catalog and quality gate before persistence.
 */
export const buildLearningContributionProjection = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningContributionProjection | null => {
  if (
    record.outcome === null ||
    authorization.jurisdiction.jurisdictionCode === null ||
    authorization.catalog.catalogVersion === null
  ) return null;

  return {
    jurisdictionCode: authorization.jurisdiction.jurisdictionCode,
    service: record.service,
    catalogVersion: authorization.catalog.catalogVersion,
    startingLevelBand: authorization.startingLevelBand,
    observedMonth: new Date(record.outcome.observedAt).toISOString().slice(0, 7),
    targetResult: record.outcome.professionalAssessment,
    evenness: mapEvenness(record)
  };
};

/**
 * Pure domain aggregation helper. Unlike the server projection helper above,
 * this only returns contributions after the full trusted authorization envelope
 * passes. One case contributes at most once; zones never inflate cohort size.
 */
export const buildLearningContributions = (
  candidates: readonly LearningIngestionCandidate[]
): LearningContribution[] => {
  const contributions: LearningContribution[] = [];

  for (const candidate of candidates) {
    const eligibility = assessTrustedLearningEligibility(candidate.record, candidate.authorization);
    if (eligibility.status !== "eligible") continue;
    const projection = buildLearningContributionProjection(candidate.record, candidate.authorization);
    if (!projection) continue;

    contributions.push({
      contributionId: candidate.record.recordId,
      eligibility: "eligible",
      ...projection
    });
  }

  return contributions;
};
