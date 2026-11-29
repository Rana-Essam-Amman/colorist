import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import type { TrustedLearningAuthorization } from "./trusted-learning-eligibility-types.js";
import type { LearningContribution } from "./descriptive-learning-engine.js";

export type LearningContributionProjection = Pick<
  LearningContribution,
  "jurisdictionCode" | "service" | "catalogVersion" | "startingLevelBand" |
  "observedMonth" | "targetResult" | "evenness"
>;

function mapEvenness(record: ServiceOutcomeRecord): LearningContribution["evenness"] {
  const outcome = record.outcome;
  if (outcome === null || outcome.zones.length !== record.actual.zones.length) return null;
  const workedZones = new Set(record.actual.zones.map((zone) => zone.zone));
  if (outcome.zones.some((zone) => !workedZones.has(zone.zone))) return null;
  const values = new Set(outcome.zones.map((zone) => zone.evenness));
  if (values.size !== 1) return "notAssessed";
  const value = outcome.zones[0]?.evenness;
  return value === undefined ? null : value;
}

/**
 * Produces a minimized projection, not an authorization decision. The trusted
 * database ingestion function must independently re-check every current gate.
 */
export function buildLearningContributionProjection(
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningContributionProjection | null {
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
}
