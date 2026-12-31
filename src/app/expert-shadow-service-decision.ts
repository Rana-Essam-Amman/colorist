import {
  assessCurrentHairDiagnosis,
  summarizeCurrentHairDiagnosis,
  type CurrentHairDiagnosis,
} from "./current-hair-diagnosis.js";
import {
  assessExpertDecisionContext,
  summarizeExpertDecisionContext,
  type ExpertDecisionContext,
  type ExpertDecisionContextBlocker,
} from "./expert-decision-context.js";
import {
  assessTargetObservationQuality,
  summarizeTargetObservation,
  validateTargetObservation,
  type TargetObservation,
} from "./target-observation.js";
import type { ExpertShadowRecommendationPacket } from "./expert-shadow-recommendation.js";

export const EXPERT_SHADOW_SERVICE_ROUTES = [
  "DIRECT_COLOR",
  "DIRECT_GREY_COVERAGE",
  "PRE_LIGHTEN_AND_TONE",
  "FILLER_AND_COLOR",
  "TONER_GLOSS_ONLY",
  "CORRECTION",
  "DEFER_SERVICE",
  "UNDECIDED",
] as const;

export const EXPERT_SHADOW_ZONE_STRATEGIES = [
  "ROOTS_ONLY",
  "ROOTS_AND_REFRESH_ENDS",
  "FULL_HEAD",
  "ZONED_FORMULA",
  "UNDECIDED",
] as const;

export const EXPERT_SHADOW_STRAND_REQUIREMENTS = [
  "NOT_REQUIRED",
  "RECOMMENDED",
  "MANDATORY",
] as const;

export const EXPERT_SHADOW_SESSION_PLANS = [
  "SINGLE_SESSION",
  "MULTI_SESSION",
  "UNDECIDED",
] as const;

export type ExpertShadowServiceRoute =
  (typeof EXPERT_SHADOW_SERVICE_ROUTES)[number];
export type ExpertShadowZoneStrategy =
  (typeof EXPERT_SHADOW_ZONE_STRATEGIES)[number];
export type ExpertShadowStrandRequirement =
  (typeof EXPERT_SHADOW_STRAND_REQUIREMENTS)[number];
export type ExpertShadowSessionPlan =
  (typeof EXPERT_SHADOW_SESSION_PLANS)[number];

export type ExpertShadowServiceDecisionBlocker =
  | ExpertDecisionContextBlocker
  | "TARGET_OBSERVATION_QUALITY_NOT_READY"
  | "TARGET_OBSERVATION_INVALID"
  | "RECOMMENDATION_NEEDS_SAFETY_REVIEW"
  | "RECOMMENDATION_NEEDS_EMPLOYEE_INPUT"
  | "SAFETY_REVIEW_REQUIRED"
  | "CHEMICAL_CORRECTION_REQUIRES_STRAND_TEST"
  | "GREY_RESISTANCE_UNKNOWN";

export interface ExpertShadowServiceDecisionRequest {
  context: ExpertDecisionContext;
  targetObservation: TargetObservation;
  recommendation: Pick<
    Readonly<ExpertShadowRecommendationPacket>,
    "status" | "aggregatedWarnings"
  >;
}

export interface ExpertShadowServiceDecision {
  serviceRoute: ExpertShadowServiceRoute;
  zoneStrategy: ExpertShadowZoneStrategy;
  strandRequirement: ExpertShadowStrandRequirement;
  sessionPlan: ExpertShadowSessionPlan;
  reasonCodes: string[];
  blockerCodes: ExpertShadowServiceDecisionBlocker[];
  missingInputs: string[];
  hypothesisFlags: string[];
  shadowOnly: true;
  approvedForFormulaExecution: false;
  developerGramsConfirmed: null;
}

const HYPOTHESIS_THRESHOLDS = {
  sameLevelMaximumDelta: 0.5,
  significantLiftDelta: 3,
  significantDepositDelta: 2,
  darkArtificialColorMaximumLevel: 5,
  lightBaseMinimumLevel: 8,
  impactfulGreyPercent: 30,
  lowGreyMaximumPercent: 30,
} as const;

const MISSING_INPUTS = {
  currentLevel: "CURRENT_LEVEL",
  targetLevel: "TARGET_LEVEL",
  greyPercent: "ROOT_GREY_PERCENT",
  resistance: "ROOT_GREY_RESISTANCE",
  porosity: "HAIR_POROSITY",
  damage: "HAIR_DAMAGE_OR_ELASTICITY",
  chemicalHistory: "CHEMICAL_HISTORY",
  banding: "COLOR_BANDING",
  targetConfidence: "TARGET_CONFIDENCE",
} as const;

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function hasUnknownHistory(diagnosis: CurrentHairDiagnosis): boolean {
  return diagnosis.global.previousChemicalServices.includes("UNKNOWN") ||
    Object.values(diagnosis.zones).some((zone) =>
      zone.existingColor === "UNKNOWN"
    );
}

function hasDangerousHistory(diagnosis: CurrentHairDiagnosis): boolean {
  return diagnosis.global.previousChemicalServices.some((service) =>
    service === "HENNA" || service === "METALLIC_SALTS"
  ) || Object.values(diagnosis.zones).some((zone) =>
    zone.existingColor === "HENNA" || zone.existingColor === "METALLIC_SALTS"
  );
}

function severeCondition(diagnosis: CurrentHairDiagnosis): boolean {
  return Object.values(diagnosis.zones).some((zone) =>
    zone.damage === "SEVERE" || zone.elasticity === "POOR"
  );
}

function targetConfidenceMissing(observation: TargetObservation): boolean {
  return assessTargetObservationQuality(observation).reasons.some((reason) =>
    reason.includes("CONFIDENCE")
  );
}

function missingInputs(
  context: ExpertDecisionContext,
  observation: TargetObservation,
): string[] {
  const diagnosis = context.diagnosis;
  const summary = summarizeCurrentHairDiagnosis(diagnosis);
  const missing: string[] = [];
  if (summary.currentLevel === null) missing.push(MISSING_INPUTS.currentLevel);
  if (context.targetSummary.level === null) missing.push(MISSING_INPUTS.targetLevel);
  if (summary.rootGreyPercent === null) missing.push(MISSING_INPUTS.greyPercent);
  if (summary.resistantGrey === "UNKNOWN") missing.push(MISSING_INPUTS.resistance);
  if (summary.worstPorosity === "UNKNOWN") missing.push(MISSING_INPUTS.porosity);
  if (summary.worstDamage === "UNKNOWN" || summary.worstElasticity === "UNKNOWN") {
    missing.push(MISSING_INPUTS.damage);
  }
  if (hasUnknownHistory(diagnosis) || summary.artificialColorPresent === null) {
    missing.push(MISSING_INPUTS.chemicalHistory);
  }
  if (summary.bandingPresent === null) missing.push(MISSING_INPUTS.banding);
  if (targetConfidenceMissing(observation)) {
    missing.push(MISSING_INPUTS.targetConfidence);
  }
  return missing;
}

function zoneStrategy(
  context: ExpertDecisionContext,
  observation: TargetObservation,
  targetLevel: number,
): ExpertShadowZoneStrategy {
  const diagnosis = context.diagnosis;
  const root = diagnosis.zones.root.currentLevel;
  const mid = diagnosis.zones.mid.currentLevel;
  const ends = diagnosis.zones.ends.currentLevel;
  if (root === null || mid === null || ends === null) return "UNDECIDED";
  const rootNeedsChange = Math.abs(root - targetLevel) >
    HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta;
  const midMatches = Math.abs(mid - targetLevel) <=
    HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta;
  const endsMatch = Math.abs(ends - targetLevel) <=
    HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta;
  const rootFocused = observation.pattern.placement === "ROOT_FOCUSED";
  if (rootNeedsChange && midMatches && endsMatch && rootFocused) {
    return "ROOTS_ONLY";
  }
  if (rootNeedsChange && midMatches && endsMatch) {
    return "ROOTS_ONLY";
  }
  if (rootNeedsChange && midMatches && !endsMatch &&
    Math.abs(ends - targetLevel) <= 1) {
    return "ROOTS_AND_REFRESH_ENDS";
  }
  const levels = [root, mid, ends];
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread > HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta) {
    return "ZONED_FORMULA";
  }
  if (levels.every((level) =>
    Math.abs(level - targetLevel) > HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta
  )) {
    return "FULL_HEAD";
  }
  return "UNDECIDED";
}

function result(
  serviceRoute: ExpertShadowServiceRoute,
  zone: ExpertShadowZoneStrategy,
  strand: ExpertShadowStrandRequirement,
  session: ExpertShadowSessionPlan,
  reasonCodes: string[],
  blockerCodes: ExpertShadowServiceDecisionBlocker[],
  missing: string[],
  hypothesisFlags: string[],
): ExpertShadowServiceDecision {
  return {
    serviceRoute,
    zoneStrategy: zone,
    strandRequirement: strand,
    sessionPlan: session,
    reasonCodes: unique(reasonCodes),
    blockerCodes: unique(blockerCodes),
    missingInputs: unique(missing),
    hypothesisFlags: unique(hypothesisFlags),
    shadowOnly: true,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
  };
}

export function decideExpertShadowService(
  request: ExpertShadowServiceDecisionRequest,
): Readonly<ExpertShadowServiceDecision> {
  const targetValidation = validateTargetObservation(request.targetObservation);
  const contextAssessment = assessExpertDecisionContext(request.context);
  const contextSummary = summarizeExpertDecisionContext(request.context);
  const diagnosis = request.context.diagnosis;
  const diagnosisSummary = summarizeCurrentHairDiagnosis(diagnosis);
  const diagnosisAssessment = assessCurrentHairDiagnosis(diagnosis);
  const targetSummary = summarizeTargetObservation(request.targetObservation);
  const targetQuality = assessTargetObservationQuality(request.targetObservation);
  const missing = missingInputs(request.context, request.targetObservation);
  const blockers: ExpertShadowServiceDecisionBlocker[] = [...contextAssessment.blockers];
  const recommendationRiskFlags = request.recommendation.aggregatedWarnings.map(
    (warning) => "RECOMMENDATION_RISK_" + warning,
  );
  const finalize = (decision: ExpertShadowServiceDecision): ExpertShadowServiceDecision => ({
    ...decision,
    hypothesisFlags: unique([...decision.hypothesisFlags, ...recommendationRiskFlags]),
  });
  if (targetQuality.status !== "READY_FOR_EMPLOYEE_CONFIRMATION") {
    blockers.push("TARGET_OBSERVATION_QUALITY_NOT_READY");
  }

  if (!targetValidation.valid) {
    blockers.push("TARGET_OBSERVATION_INVALID");
  }
  if (request.recommendation.status === "NEEDS_SAFETY_REVIEW") {
    blockers.push("RECOMMENDATION_NEEDS_SAFETY_REVIEW");
  }
  if (request.recommendation.status === "NEEDS_EMPLOYEE_INPUT") {
    blockers.push("RECOMMENDATION_NEEDS_EMPLOYEE_INPUT");
  }

  if (severeCondition(diagnosis) || hasDangerousHistory(diagnosis) ||
    contextAssessment.status === "NEEDS_SAFETY_REVIEW" ||
    request.recommendation.status === "NEEDS_SAFETY_REVIEW") {
    const reasons: string[] = [];
    if (severeCondition(diagnosis)) reasons.push("SEVERE_HAIR_CONDITION");
    if (hasDangerousHistory(diagnosis)) reasons.push("INCOMPATIBLE_CHEMICAL_HISTORY");
    if (contextAssessment.status === "NEEDS_SAFETY_REVIEW" ||
      request.recommendation.status === "NEEDS_SAFETY_REVIEW") {
      reasons.push("SAFETY_REVIEW_REQUIRED");
    }
    return finalize(result(
      "DEFER_SERVICE",
      "UNDECIDED",
      "MANDATORY",
      "UNDECIDED",
      reasons,
      ["SAFETY_REVIEW_REQUIRED"],
      missing,
      ["SAFETY_PRIORITY_OVERRIDES_SERVICE_ROUTE"],
    ));
  }

  if (targetSummary.level === null || contextSummary.currentLevel === null ||
    !targetValidation.valid || targetQuality.status !== "READY_FOR_EMPLOYEE_CONFIRMATION" ||
    missing.some((item) => item !== MISSING_INPUTS.resistance ||
      (diagnosisSummary.rootGreyPercent ?? 0) <
        HYPOTHESIS_THRESHOLDS.impactfulGreyPercent) ||
    contextAssessment.status !== "READY_FOR_SERVICE_DECISION" ||
    request.recommendation.status === "NEEDS_SAFETY_REVIEW" ||
    request.recommendation.status === "NEEDS_EMPLOYEE_INPUT") {
    return finalize(result(
      "UNDECIDED",
      "UNDECIDED",
      "RECOMMENDED",
      "UNDECIDED",
      ["STRUCTURED_INPUTS_INCOMPLETE"],
      blockers,
      missing,
      ["NO_DEFAULTS_FOR_MISSING_DECISION_INPUTS"],
    ));
  }

  const delta = targetSummary.level - contextSummary.currentLevel;
  const artificialColor = diagnosisSummary.artificialColorPresent === true;
  const banding = diagnosisSummary.bandingPresent === true;
  const greyPercent = diagnosisSummary.rootGreyPercent ?? 0;
  const greyZoneCount = [diagnosis.zones.root, diagnosis.zones.mid, diagnosis.zones.ends]
    .filter((zone) => zone.greyPercent !== null && zone.greyPercent > 0).length;
  const greyZoneStrategy: ExpertShadowZoneStrategy = greyZoneCount > 1
    ? "FULL_HEAD"
    : "ROOTS_ONLY";
  const resistantGrey = diagnosisSummary.resistantGrey === "YES";
  const resistantUnknown = diagnosisSummary.resistantGrey === "UNKNOWN";
  const highPorosity = diagnosisSummary.worstPorosity === "HIGH";
  const lowGrey = greyPercent < HYPOTHESIS_THRESHOLDS.lowGreyMaximumPercent;

  if ((artificialColor && contextSummary.currentLevel <=
    HYPOTHESIS_THRESHOLDS.darkArtificialColorMaximumLevel &&
    delta > HYPOTHESIS_THRESHOLDS.significantLiftDelta) ||
    (banding && delta > HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta)) {
    return finalize(result(
      banding ? "CORRECTION" : "PRE_LIGHTEN_AND_TONE",
      "ZONED_FORMULA",
      "MANDATORY",
      "MULTI_SESSION",
      [banding ? "COLOR_BANDING_REQUIRES_CORRECTION" : "ARTIFICIAL_DARK_COLOR_REQUIRES_LIFT_ROUTE"],
      ["CHEMICAL_CORRECTION_REQUIRES_STRAND_TEST"],
      [],
      ["LIFT_GAP_THRESHOLD_IS_SHADOW_HYPOTHESIS"],
    ));
  }

  if (delta < -HYPOTHESIS_THRESHOLDS.significantDepositDelta &&
    (contextSummary.currentLevel >= HYPOTHESIS_THRESHOLDS.lightBaseMinimumLevel ||
      highPorosity)) {
    return finalize(result(
      "FILLER_AND_COLOR",
      "FULL_HEAD",
      "RECOMMENDED",
      "SINGLE_SESSION",
      ["DARK_TARGET_ON_LIGHT_OR_POROUS_BASE"],
      [],
      [],
      ["DEPOSIT_GAP_AND_POROSITY_ROUTE_IS_SHADOW_HYPOTHESIS"],
    ));
  }

  if (Math.abs(delta) <= HYPOTHESIS_THRESHOLDS.sameLevelMaximumDelta &&
    lowGrey && diagnosisSummary.resistantGrey === "NO") {
    const reflectionOnly = request.targetObservation.zones.root.reflections.length > 0 &&
      request.context.targetSummary.reflections.length > 0;
    return finalize(result(
      reflectionOnly ? "TONER_GLOSS_ONLY" : "DIRECT_COLOR",
      "FULL_HEAD",
      "NOT_REQUIRED",
      "SINGLE_SESSION",
      [reflectionOnly ? "SAME_LEVEL_REFLECTION_REFRESH" : "SAME_LEVEL_COLOR_DEPOSIT"],
      [],
      [],
      ["SAME_LEVEL_AND_GREY_THRESHOLDS_ARE_SHADOW_HYPOTHESES"],
    ));
  }

  if (greyPercent > 0 &&
    (greyPercent >= HYPOTHESIS_THRESHOLDS.impactfulGreyPercent ||
      resistantGrey || resistantUnknown)) {
    return finalize(result(
      "DIRECT_GREY_COVERAGE",
      greyZoneStrategy,
      resistantUnknown ? "MANDATORY" : resistantGrey ? "RECOMMENDED" : "NOT_REQUIRED",
      "SINGLE_SESSION",
      ["IMPACTFUL_OR_RESISTANT_GREY"],
      resistantUnknown ? ["GREY_RESISTANCE_UNKNOWN"] : [],
      [],
      ["IMPACTFUL_GREY_THRESHOLD_IS_SHADOW_HYPOTHESIS"],
    ));
  }

  const zone = zoneStrategy(request.context, request.targetObservation, targetSummary.level);
  if (zone === "ROOTS_ONLY" || zone === "ROOTS_AND_REFRESH_ENDS") {
    return finalize(result(
      "DIRECT_COLOR",
      zone,
      "RECOMMENDED",
      "SINGLE_SESSION",
      ["ROOT_REGROWTH_WITH_MATCHING_LENGTHS"],
      [],
      [],
      ["ZONE_MATCH_THRESHOLD_IS_SHADOW_HYPOTHESIS"],
    ));
  }

  return finalize(result(
    "DIRECT_COLOR",
    zone === "UNDECIDED" ? "FULL_HEAD" : zone,
    "RECOMMENDED",
    "SINGLE_SESSION",
    ["DIRECT_COLOR_ROUTE_FROM_CONFIRMED_STRUCTURED_CONTEXT"],
    [],
    [],
    ["DEFAULT_DIRECT_COLOR_ROUTE_REQUIRES_EMPLOYEE_REVIEW"],
  ));
}
