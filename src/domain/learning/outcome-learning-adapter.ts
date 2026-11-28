import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import { assessServiceOutcome } from "../outcomes/service-outcome.js";
import type {
  LearningContribution,
  StartingLevelBand
} from "./descriptive-learning-engine.js";

/**
 * Metadata that must be supplied by a trusted ingestion boundary after
 * tenant authorization, consent re-check, jurisdiction and quality review.
 * Never accept this envelope directly from an untrusted browser request.
 */
export interface ApprovedLearningCase {
  readonly record: ServiceOutcomeRecord;
  readonly catalogVersion: string;
  readonly startingLevelBand: StartingLevelBand;
  readonly qualityApproved: boolean;
}

const hasText = (value: string): boolean => value.trim().length > 0;
const validTimestamp = (value: string): boolean => Number.isFinite(Date.parse(value));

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
 * Converts one professionally reviewed service record into at most one
 * minimized learning contribution. One record remains one contribution:
 * zones are never counted as independent cases to inflate the cohort.
 */
export const buildLearningContributions = (
  approvedCases: readonly ApprovedLearningCase[]
): LearningContribution[] => {
  const contributions: LearningContribution[] = [];

  for (const approved of approvedCases) {
    const { record } = approved;
    const assessment = assessServiceOutcome(record);
    if (!approved.qualityApproved || !assessment.eligibleForSecondaryLearning) continue;
    if (!hasText(approved.catalogVersion) || !validTimestamp(record.outcome?.observedAt ?? "")) continue;
    if (record.outcome === null || record.outcome.professionalAssessment === "notAssessed") continue;

    contributions.push({
      contributionId: record.recordId,
      eligibility: "eligible",
      service: record.service,
      catalogVersion: approved.catalogVersion,
      startingLevelBand: approved.startingLevelBand,
      observedAt: record.outcome.observedAt,
      targetResult: mapTargetResult(record),
      evenness: mapEvenness(record)
    });
  }

  return contributions;
};
