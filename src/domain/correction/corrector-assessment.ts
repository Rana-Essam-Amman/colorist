import correctorPercentagePolicy from "../../../data/elgon/policies/moda-styling-corrector-percentage-policy.json";

export const OBSERVED_REFLECTS = ["red", "orange", "yellow", "green", "blue", "violet", "neutral", "mixed", "unclear"] as const;
export type ObservedReflect = (typeof OBSERVED_REFLECTS)[number];
export type CorrectorHue = "red" | "orange" | "yellow" | "green" | "blue" | "violet";

export type ReflectIntensity = "trace" | "low" | "moderate" | "strong" | "dominant" | "unclear";
export type CorrectorReviewMarket = "IT" | "JO";

export interface ReflectObservation {
  readonly reflect: ObservedReflect;
  readonly intensity: ReflectIntensity;
  /** Must be observed under neutral standardized lighting. */
  readonly lightingProtocolId: string | null;
}

export interface CorrectorMappingEvidence {
  readonly productCode: string;
  readonly productDisplayName: string;
  readonly neutralizes: CorrectorHue;
  readonly sourceDocument: string;
  readonly sourceUrl: string;
  readonly sourceRevision: string;
  readonly sourceLocator: string;
  readonly accessedOn: string;
  readonly sourceMarket: "IT";
  readonly productLineId: "moda-styling-125ml";
  readonly reviewer: string;
  readonly approvedMarkets: readonly CorrectorReviewMarket[];
  readonly reviewedAt: string;
}

export interface CorrectorAssessmentInput {
  readonly zone: "roots" | "midLengths" | "ends";
  readonly unwantedReflect: ReflectObservation;
  readonly desiredReflect: ObservedReflect;
  readonly targetDepth: number | null;
  readonly observedDepth: number | null;
  readonly mappingEvidence: readonly CorrectorMappingEvidence[];
  readonly market: CorrectorReviewMarket;
  readonly requestedCorrectorPercent?: number;
}

export type CorrectorAssessmentStatus =
  | "blocked_insufficient_observation"
  | "blocked_depth_mismatch"
  | "blocked_no_verified_product_mapping"
  | "blocked_invalid_corrector_share"
  | "rejected_corrector_share_over_limit"
  | "professional_review_required"
  | "no_neutralisation_indicated";

export interface CorrectorAssessment {
  readonly zone: CorrectorAssessmentInput["zone"];
  readonly status: CorrectorAssessmentStatus;
  readonly candidateProductCodes: readonly string[];
  readonly reasons: readonly string[];
  readonly formulaGenerationAllowed: false;
}

const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const isValidDepth = (value: number | null): value is number =>
  value !== null && Number.isInteger(value) && value >= 1 && value <= 12;

const hasVerifiedMapping = (
  mapping: CorrectorMappingEvidence,
  market: CorrectorReviewMarket
): boolean =>
  mapping.productCode.trim().length > 0 &&
  mapping.productDisplayName.trim().length > 0 &&
  mapping.sourceDocument.trim().length > 0 &&
  mapping.sourceUrl.startsWith("https://") &&
  mapping.sourceRevision.trim().length > 0 &&
  mapping.sourceLocator.trim().length > 0 &&
  isCalendarDate(mapping.accessedOn) &&
  mapping.sourceMarket === "IT" &&
  mapping.productLineId === "moda-styling-125ml" &&
  mapping.reviewer.trim().length > 0 &&
  isCalendarDate(mapping.reviewedAt) &&
  mapping.approvedMarkets.includes(market);

const blockedCorrectorShare = (
  input: CorrectorAssessmentInput,
  status: "blocked_invalid_corrector_share" | "rejected_corrector_share_over_limit",
  reason: string
): CorrectorAssessment => ({
  zone: input.zone,
  status,
  candidateProductCodes: [],
  reasons: [reason],
  formulaGenerationAllowed: false
});

/**
 * Screens evidence for a possible correction review.
 * It does not calculate product quantities, formula percentages, developer or timing.
 */
export const assessCorrectorEvidence = (input: CorrectorAssessmentInput): CorrectorAssessment => {
  const requestedShare = input.requestedCorrectorPercent;
  if (requestedShare !== undefined) {
    if (!Number.isFinite(requestedShare) || requestedShare < 0 || requestedShare > 100) {
      return blockedCorrectorShare(
        input,
        "blocked_invalid_corrector_share",
        "BLOCKED: نسبة المصحح المطلوبة غير صالحة."
      );
    }
    if (requestedShare > correctorPercentagePolicy.approvedMaximumPercent) {
      return blockedCorrectorShare(
        input,
        "rejected_corrector_share_over_limit",
        "REJECTED: طلب المصحح يتجاوز الحد المعتمد 25% من إجمالي الخليط."
      );
    }
  }

  const observation = input.unwantedReflect;

  if (
    observation.reflect === "unclear" ||
    observation.reflect === "mixed" ||
    observation.intensity === "unclear" ||
    input.desiredReflect === "unclear" ||
    input.desiredReflect === "mixed" ||
    !observation.lightingProtocolId?.trim()
  ) {
    return {
      zone: input.zone,
      status: "blocked_insufficient_observation",
      candidateProductCodes: [],
      reasons: ["Identify the unwanted and desired reflect under a documented neutral-lighting protocol."],
      formulaGenerationAllowed: false
    };
  }

  if (
    !isValidDepth(input.targetDepth) ||
    !isValidDepth(input.observedDepth) ||
    input.targetDepth !== input.observedDepth
  ) {
    return {
      zone: input.zone,
      status: "blocked_depth_mismatch",
      candidateProductCodes: [],
      reasons: ["Assess depth correction separately; hue neutralisation must not conceal a depth mismatch or invalid level."],
      formulaGenerationAllowed: false
    };
  }

  if (
    observation.reflect === "neutral" ||
    observation.reflect === input.desiredReflect ||
    observation.intensity === "trace"
  ) {
    return {
      zone: input.zone,
      status: "no_neutralisation_indicated",
      candidateProductCodes: [],
      reasons: ["The supplied observation does not establish a meaningful unwanted reflect requiring neutralisation."],
      formulaGenerationAllowed: false
    };
  }

  const verified = input.mappingEvidence.filter((mapping) =>
    mapping.neutralizes === observation.reflect && hasVerifiedMapping(mapping, input.market)
  );

  if (verified.length === 0) {
    return {
      zone: input.zone,
      status: "blocked_no_verified_product_mapping",
      candidateProductCodes: [],
      reasons: [
        "No reviewed Elgon Moda&Styling product-to-reflect mapping is approved for this market.",
        "The general complementary color wheel cannot substitute for manufacturer product mapping."
      ],
      formulaGenerationAllowed: false
    };
  }

  return {
    zone: input.zone,
    status: "professional_review_required",
    candidateProductCodes: [...new Set(verified.map((mapping) => mapping.productCode.trim()))].sort(),
    reasons: ["A source-backed mapping exists; a qualified colorist must still approve suitability for this hair zone and service."],
    formulaGenerationAllowed: false
  };
};
