import type {
  DescriptiveLearningInsight,
  EvennessDistribution,
  LearningContribution,
  LearningInsightAssessment,
  LearningInsightQuery,
  OutcomeDistribution
} from "./descriptive-learning-types.js";
import {
  emptyEvennessDistribution,
  emptyOutcomeDistribution,
  hasText,
  isContributionValid,
  isService,
  isStartingLevelBand
} from "./descriptive-learning-validation.js";

export const assessDescriptiveLearningInsight = (
  contributions: readonly LearningContribution[],
  query: LearningInsightQuery
): LearningInsightAssessment => {
  if (!/^[A-Z]{2}$/.test(query.jurisdictionCode) || !isService(query.service) || !hasText(query.catalogVersion) || !isStartingLevelBand(query.startingLevelBand)) {
    return {
      status: "insufficient_evidence",
      reason: "minimum_cohort_not_met",
      minimumSampleSize: 20,
      insight: null,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false,
      formulaRuleMutationAllowed: false
    };
  }

  const duplicateIds = new Set<string>();
  const seenIds = new Set<string>();

  for (const item of contributions) {
    if (!hasText(item.contributionId)) continue;
    if (seenIds.has(item.contributionId)) duplicateIds.add(item.contributionId);
    seenIds.add(item.contributionId);
  }

  const eligible = contributions.filter((item) =>
    !duplicateIds.has(item.contributionId) &&
    isContributionValid(item) &&
    item.jurisdictionCode === query.jurisdictionCode &&
    item.service === query.service &&
    item.catalogVersion === query.catalogVersion &&
    item.startingLevelBand === query.startingLevelBand
  );

  const minimumSampleSize = 20 as const;
  if (eligible.length < minimumSampleSize) {
    return {
      status: "insufficient_evidence",
      reason: "minimum_cohort_not_met",
      minimumSampleSize,
      insight: null,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false,
      formulaRuleMutationAllowed: false
    };
  }

  const targetResultCounts = emptyOutcomeDistribution();
  const evennessCounts = emptyEvennessDistribution();
  let missingTargetResultCount = 0;
  let missingEvennessCount = 0;

  for (const item of eligible) {
    if (item.targetResult === null) missingTargetResultCount += 1;
    else targetResultCounts[item.targetResult] += 1;

    if (item.evenness === null) missingEvennessCount += 1;
    else evennessCounts[item.evenness] += 1;
  }

  const sortedMonths = eligible.map((item) => item.observedMonth).sort();
  const firstObservedMonth = sortedMonths[0];
  const lastObservedMonth = sortedMonths[sortedMonths.length - 1];
  if (firstObservedMonth === undefined || lastObservedMonth === undefined) {
    return {
      status: "insufficient_evidence",
      reason: "minimum_cohort_not_met",
      minimumSampleSize,
      insight: null,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false,
      formulaRuleMutationAllowed: false
    };
  }

  const insight: DescriptiveLearningInsight = {
    status: "descriptive_only",
    sampleSize: eligible.length,
    population: query,
    observedPeriodRange: {
      fromMonth: firstObservedMonth,
      toMonth: lastObservedMonth
    },
    targetResultCounts,
    evennessCounts,
    missingTargetResultCount,
    missingEvennessCount,
    limitations: [
      "Describes recorded outcomes; it does not establish causation.",
      "Applies only to the exact jurisdiction, service, catalog version, and starting-level band shown.",
      "Observation time is reduced to calendar-month buckets; exact timestamps are not part of the contribution.",
      "Does not authorize or recommend a formula, developer, corrector, ratio, or processing time.",
      "The cohort threshold alone does not guarantee anonymity."
    ],
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false,
    formulaRuleMutationAllowed: false
  };

  return {
    status: "insight_available",
    reason: "descriptive_only",
    minimumSampleSize,
    insight,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false,
    formulaRuleMutationAllowed: false
  };
};
