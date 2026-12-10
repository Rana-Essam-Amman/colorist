import correctorPercentagePolicy from "../../../data/elgon/policies/moda-styling-corrector-percentage-policy.json";
import type {
  CorrectorAssessment,
  CorrectorAssessmentInput,
  CorrectorMappingEvidence,
  CorrectorReviewMarket
} from "./corrector-assessment.js";

const isCalendarDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const isValidDepth = (value: number | null): value is number =>
  value !== null && Number.isInteger(value) && value >= 1 && value <= 12;

export const hasVerifiedMapping = (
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

export const guardCorrectorShare = (
  input: CorrectorAssessmentInput
): CorrectorAssessment | null => {
  const requestedShare = input.requestedCorrectorPercent;
  if (requestedShare === undefined) return null;
  if (!Number.isFinite(requestedShare) || requestedShare < 0 || requestedShare > 100) {
    return {
      zone: input.zone,
      status: "blocked_invalid_corrector_share",
      candidateProductCodes: [],
      reasons: ["BLOCKED: نسبة المصحح المطلوبة غير صالحة."],
      formulaGenerationAllowed: false
    };
  }
  if (requestedShare > correctorPercentagePolicy.approvedMaximumPercent) {
    return {
      zone: input.zone,
      status: "rejected_corrector_share_over_limit",
      candidateProductCodes: [],
      reasons: ["REJECTED: طلب المصحح يتجاوز الحد المعتمد 25% من إجمالي الخليط."],
      formulaGenerationAllowed: false
    };
  }
  return null;
};
