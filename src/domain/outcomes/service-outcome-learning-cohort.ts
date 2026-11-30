import type { ServiceOutcomeRecord } from "./service-outcome-types.js";
import { assessServiceOutcome } from "./service-outcome-assessment.js";

export interface LearningCohortAssessment {
  readonly eligibleRecordIds: readonly string[];
  readonly excludedRecordIds: readonly string[];
  readonly minimumSampleSize: 20;
  readonly status: "insufficient_sample" | "descriptive_analysis_only";
  readonly formulaRuleMutationAllowed: false;
}

/**
 * Returns only consent-eligible case IDs for aggregate descriptive analysis.
 * A cohort below twenty cases cannot produce a global pattern insight. This function
 * does not predict a formula, infer chemical rules, or mutate manufacturer data.
 */
export const assessLearningCohort = (
  records: readonly ServiceOutcomeRecord[]
): LearningCohortAssessment => {
  const eligibleRecordIds: string[] = [];
  const excludedRecordIds: string[] = [];

  for (const record of records) {
    const assessment = assessServiceOutcome(record);
    if (assessment.eligibleForSecondaryLearning) eligibleRecordIds.push(record.recordId);
    else excludedRecordIds.push(record.recordId);
  }

  return {
    eligibleRecordIds,
    excludedRecordIds,
    minimumSampleSize: 20,
    status: eligibleRecordIds.length >= 20 ? "descriptive_analysis_only" : "insufficient_sample",
    formulaRuleMutationAllowed: false
  };
};
