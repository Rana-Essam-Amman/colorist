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

