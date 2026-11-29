import { SERVICE_TYPES, type ServiceType } from "../diagnosis/client-diagnosis.js";

/**
 * Minimized, server-approved learning input. A trusted ingestion adapter must
 * construct this object from an allow-list after re-checking salon participation,
 * client consent, jurisdiction, quality, and tenant authorization.
 *
 * Never populate it from arbitrary browser payloads. It intentionally has no
 * salon ID, employee ID, client ID, free text, photo reference, or formula recipe.
 */
export type LearningEligibility = "eligible" | "consent_excluded" | "quality_excluded";
export type StartingLevelBand = "1-3" | "4-6" | "7-9" | "10-12";
export type ObservedTargetResult = "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
export type ObservedEvenness = "even" | "slightlyUneven" | "uneven" | "notAssessed";

export interface LearningContribution {
  readonly contributionId: string;
  readonly eligibility: LearningEligibility;
  readonly jurisdictionCode: string;
  readonly service: ServiceType;
  readonly catalogVersion: string;
  readonly startingLevelBand: StartingLevelBand;
  readonly observedMonth: string;
  readonly targetResult: ObservedTargetResult | null;
  readonly evenness: ObservedEvenness | null;
}

export interface LearningInsightQuery {
  readonly jurisdictionCode: string;
  readonly service: ServiceType;
  readonly catalogVersion: string;
  readonly startingLevelBand: StartingLevelBand;
}

export interface OutcomeDistribution {
  readonly metTarget: number;
  readonly partiallyMetTarget: number;
  readonly missedTarget: number;
  readonly notAssessed: number;
}

export interface EvennessDistribution {
  readonly even: number;
  readonly slightlyUneven: number;
  readonly uneven: number;
  readonly notAssessed: number;
}

export interface DescriptiveLearningInsight {
  readonly status: "descriptive_only";
  readonly sampleSize: number;
  readonly population: LearningInsightQuery;
  readonly observedPeriodRange: { readonly fromMonth: string; readonly toMonth: string };
  readonly targetResultCounts: OutcomeDistribution;
  readonly evennessCounts: EvennessDistribution;
  readonly missingTargetResultCount: number;
  readonly missingEvennessCount: number;
  readonly limitations: readonly string[];
  readonly formulaGenerationAllowed: false;
  readonly chemicalExecutionAllowed: false;
  readonly formulaRuleMutationAllowed: false;
}

export interface LearningInsightAssessment {
  readonly status: "insufficient_evidence" | "insight_available";
  readonly reason: "minimum_cohort_not_met" | "descriptive_only";
  readonly minimumSampleSize: 20;
  readonly insight: DescriptiveLearningInsight | null;
  readonly formulaGenerationAllowed: false;
  readonly chemicalExecutionAllowed: false;
  readonly formulaRuleMutationAllowed: false;
}

const isValidObservedMonth = (value: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const hasText = (value: string): boolean => value.trim().length > 0;
const isService = (value: string): value is ServiceType =>
  (SERVICE_TYPES as readonly string[]).includes(value);
const isStartingLevelBand = (value: string): value is StartingLevelBand =>
  ["1-3", "4-6", "7-9", "10-12"].includes(value);

const isContributionValid = (item: LearningContribution): boolean =>
  hasText(item.contributionId) &&
  /^[A-Z]{2}$/.test(item.jurisdictionCode) &&
  item.eligibility === "eligible" &&
  isService(item.service) &&
  isStartingLevelBand(item.startingLevelBand) &&
  hasText(item.catalogVersion) &&
  isValidObservedMonth(item.observedMonth) &&
  (item.targetResult === null ||
    ["metTarget", "partiallyMetTarget", "missedTarget", "notAssessed"].includes(item.targetResult)) &&
  (item.evenness === null ||
    ["even", "slightlyUneven", "uneven", "notAssessed"].includes(item.evenness));

type MutableOutcomeDistribution = { -readonly [Key in keyof OutcomeDistribution]: number };
type MutableEvennessDistribution = { -readonly [Key in keyof EvennessDistribution]: number };

const emptyOutcomeDistribution = (): MutableOutcomeDistribution => ({
  metTarget: 0,
  partiallyMetTarget: 0,
  missedTarget: 0,
  notAssessed: 0
});

const emptyEvennessDistribution = (): MutableEvennessDistribution => ({
  even: 0,
  slightlyUneven: 0,
  uneven: 0,
  notAssessed: 0
});

/**
 * Produces aggregate descriptive evidence for one exact, compatible population.
 * It does not train a model, predict a result, expose contribution IDs, or emit
 * chemical instructions. The 20-case threshold is a product gate, not an
 * anonymity guarantee; production query controls and privacy review remain required.
 */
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
