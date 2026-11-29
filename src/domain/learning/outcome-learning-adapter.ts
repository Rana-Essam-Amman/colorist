import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import {
  assessTrustedLearningEligibility,
  type TrustedLearningAuthorization
} from "./trusted-learning-eligibility.js";
import type { LearningContribution } from "./descriptive-learning-engine.js";
import { buildLearningContributionProjection } from "./outcome-learning-projection.js";

export { buildLearningContributionProjection } from "./outcome-learning-projection.js";
export type { LearningContributionProjection } from "./outcome-learning-projection.js";

export interface LearningIngestionCandidate {
  readonly record: ServiceOutcomeRecord;
  readonly authorization: TrustedLearningAuthorization;
}

/** One eligible case contributes once; zones never inflate cohort size. */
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
