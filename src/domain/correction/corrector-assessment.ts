export const OBSERVED_REFLECTS = ["red", "orange", "yellow", "green", "blue", "violet", "neutral", "mixed", "unclear"] as const;
export type ObservedReflect = (typeof OBSERVED_REFLECTS)[number];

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
  readonly neutralizes: ObservedReflect;
  readonly sourceDocument: string;
  readonly sourceRevision: string;
  readonly sourceLocator: string;
  readonly sourceMarket: CorrectorReviewMarket;
  readonly productLine: "Moda&Styling";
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
}

export type CorrectorAssessmentStatus =
  | "blocked_insufficient_observation"
  | "blocked_depth_mismatch"
  | "blocked_no_verified_product_mapping"
  | "professional_review_required"
  | "no_neutralisation_indicated";

export interface CorrectorAssessment {
  readonly zone: CorrectorAssessmentInput["zone"];
  readonly status: CorrectorAssessmentStatus;
  readonly candidateProductCodes: readonly string[];
  readonly reasons: readonly string[];
  readonly formulaGenerationAllowed: false;
}

/**
 * Screens evidence for a possible correction review.
 * It does not calculate product quantities, formula percentages, developer or timing.
 */
export const assessCorrectorEvidence = (input: CorrectorAssessmentInput): CorrectorAssessment => {
  const observation = input.unwantedReflect;

  if (
    observation.reflect === "unclear" ||
    observation.reflect === "mixed" ||
    observation.intensity === "unclear" ||
    !observation.lightingProtocolId?.trim()
  ) {
    return {
      zone: input.zone,
      status: "blocked_insufficient_observation",
      candidateProductCodes: [],
      reasons: ["Identify the unwanted reflect and its intensity under a documented neutral-lighting protocol."],
      formulaGenerationAllowed: false
    };
  }

  if (input.targetDepth === null || input.observedDepth === null || input.targetDepth !== input.observedDepth) {
    return {
      zone: input.zone,
      status: "blocked_depth_mismatch",
      candidateProductCodes: [],
      reasons: ["Assess depth correction separately; hue neutralisation must not conceal a depth mismatch."],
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
    mapping.neutralizes === observation.reflect &&
    mapping.productLine === "Moda&Styling" &&
    mapping.sourceDocument.trim().length > 0 &&
    mapping.sourceRevision.trim().length > 0 &&
    mapping.sourceLocator.trim().length > 0 &&
    mapping.reviewer.trim().length > 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(mapping.reviewedAt) &&
    mapping.approvedMarkets.includes(input.market)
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
    candidateProductCodes: [...new Set(verified.map((mapping) => mapping.productCode))].sort(),
    reasons: ["A source-backed mapping exists; a qualified colorist must still approve suitability for this hair zone and service."],
    formulaGenerationAllowed: false
  };
};
