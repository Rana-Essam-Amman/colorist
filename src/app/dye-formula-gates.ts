import { catalogHasOrdinaryEmployeeShade, catalogHasShade, catalogShadeLevel, level12EligibleReflectionSuffixes } from "./employee-input-catalog.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export type DyeFormulaHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type DyeFormulaHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type DyeFormulaGreyStrategy = "FULL_COVERAGE" | "GREY_BLENDING";
export type DyeFormulaCorrectorReinforcement = "NONE" | "LIGHT" | "STRONG";
export type DyeFormulaZeroZeroUse = "NONE" | "LIGHT_DILUTION" | "STRONG_DILUTION" | "RESISTANT_GREY" | "LIGHTENING_ENHANCEMENT";
export type DyeFormulaReflection = "NATURAL" | `/${string}`;

/** Explicit, employee-independent inputs consumed by the DYE formula boundary. */
export interface DyeFormulaGateInput {
  serviceType: string | null | undefined;
  hairHistory: DyeFormulaHairHistory;
  currentHairColor: string;
  targetLevel: number;
  targetReflection: string;
  greyPercentage: number | null;
  stubbornGrey?: boolean | undefined;
  greyCoverageStrategy?: DyeFormulaGreyStrategy | null | undefined;
  porosity: HairPorosity;
  hairCondition: DyeFormulaHairCondition | undefined;
  correctorReinforcement?: DyeFormulaCorrectorReinforcement | undefined;
  unwantedReflection: "NONE" | "RED" | "ORANGE" | "YELLOW" | "GREEN" | "UNKNOWN" | undefined;
  unwantedReflectionSeverity: "LIGHT" | "MEDIUM" | "STRONG" | undefined;
  zeroZeroUse?: DyeFormulaZeroZeroUse | undefined;
  colourRemovalAssessmentPending: boolean | undefined;
  availableCatalogCodes: readonly string[];
}
export type DyeFormulaBlockingReason =
  | "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
  | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS"
  | "HAIR_CONDITION_REQUIRES_ASSESSMENT"
  | "UNAVAILABLE_OXIDANT_VOLUME"
  | "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED";

export interface DyeFormulaGateDecision {
  status: "continue" | "assessment_required" | "blocked";
  reasonCodes: string[];
  warningCodes: string[];
}

/**
 * Narrow DYE-only preflight. Employee rendering, oxygen selection, trace and timers
 * remain outside this module. This first extraction deliberately does not normalize
 * employee inputs or supply defaults to the solver.
 */
export function evaluateDyeFormulaGates(input: DyeFormulaGateInput): DyeFormulaGateDecision {
  const stop = (status: DyeFormulaGateDecision["status"], reason: string): DyeFormulaGateDecision =>
    ({ status, reasonCodes: [reason], warningCodes: [] });
  if (input.serviceType !== "DYE") return stop("blocked", "SERVICE_TYPE_NOT_DYE");
  if (input.colourRemovalAssessmentPending === true) return stop("assessment_required", "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED");
  if (input.greyPercentage === null || !Number.isFinite(input.greyPercentage) ||
      input.greyPercentage < 0 || input.greyPercentage > 100) return stop("blocked", "NO_VALID_DERIVATION");
  if (!input.currentHairColor || !catalogHasShade(input.currentHairColor) ||
      !Number.isFinite(input.targetLevel) || input.targetLevel < 1 ||
      (Number.isInteger(input.targetLevel)
        ? input.targetLevel > 10 && input.targetLevel !== 12
        : !Number.isInteger(input.targetLevel * 4) || input.targetLevel <= 1 || input.targetLevel >= 10)) {
    return stop("blocked", "NO_VALID_DERIVATION");
  }

  const suffix = input.targetReflection === "NATURAL" ? "" : input.targetReflection;
  const whole = Number.isInteger(input.targetLevel);
  const codes = whole ? [`${input.targetLevel}${suffix}`] :
    [`${Math.floor(input.targetLevel)}${suffix}`, `${Math.floor(input.targetLevel) + 1}${suffix}`];
  const diagnosedFractionalFamilyNeedsAdjustment = !whole && input.greyPercentage === 0 &&
    (input.unwantedReflection === "RED" || input.unwantedReflection === "ORANGE" ||
      input.unwantedReflection === "YELLOW" || input.unwantedReflection === "GREEN") &&
    input.unwantedReflectionSeverity !== undefined &&
    input.correctorReinforcement !== "LIGHT" && input.correctorReinforcement !== "STRONG";
  if (input.targetLevel === 12) {
    const eligibleCode = level12EligibleReflectionSuffixes.some((eligibleSuffix) => suffix === eligibleSuffix);
    if (!eligibleCode || !input.availableCatalogCodes.includes(codes[0] ?? "")) {
      return stop("blocked", "NOT_IN_CATALOG");
    }
    if (!input.hairHistory) return stop("blocked", "NO_VALID_DERIVATION");
  } else {
    if (!input.hairHistory) return stop("blocked", "NO_VALID_DERIVATION");
    if (whole && !catalogHasOrdinaryEmployeeShade(codes[0] ?? "")) return stop("blocked", "NOT_IN_CATALOG");
    if (!whole && !codes.every(catalogHasShade) && !diagnosedFractionalFamilyNeedsAdjustment) {
      return stop("blocked", "NOT_IN_CATALOG");
    }
    if (!diagnosedFractionalFamilyNeedsAdjustment &&
        codes.some((code) => !input.availableCatalogCodes.includes(code))) {
      return stop("blocked", "NOT_IN_CATALOG");
    }
  }

  const currentLevel = catalogShadeLevel(input.currentHairColor);
  const zeroZeroMode = input.zeroZeroUse ?? "NONE";
  if (input.targetLevel === 12) {
    if (input.hairHistory !== "NATURAL") {
      return stop("assessment_required", "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    }
    if (input.hairCondition !== undefined && input.hairCondition !== "HEALTHY") {
      return stop("assessment_required", "HAIR_CONDITION_REQUIRES_ASSESSMENT");
    }
    if (currentLevel === null || currentLevel < 6 || currentLevel > 8 ||
        input.greyPercentage !== 0 || (input.porosity !== "LOW" && input.porosity !== "NORMAL")) {
      return stop("assessment_required", "NEEDS_HIGH_LIFT_ASSESSMENT");
    }
    return { status: "continue", reasonCodes: [], warningCodes: [] };
  }

  if (input.greyPercentage > 0 && input.greyCoverageStrategy == null) {
    return stop("blocked", "NO_VALID_DERIVATION");
  }
  if (zeroZeroMode !== "LIGHTENING_ENHANCEMENT" && zeroZeroMode !== "RESISTANT_GREY" && input.hairCondition === "ELASTIC_OR_BREAKING") {
    return stop("assessment_required", "HAIR_CONDITION_REQUIRES_ASSESSMENT");
  }
  if (zeroZeroMode !== "LIGHTENING_ENHANCEMENT" && zeroZeroMode !== "RESISTANT_GREY" && input.hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null &&
      input.targetLevel > currentLevel) {
    return stop("assessment_required", "HAIR_CONDITION_REQUIRES_ASSESSMENT");
  }
  if (input.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel !== null &&
      currentLevel - input.targetLevel > 2) return stop("assessment_required", "REPIGMENTATION_REQUIRED");
  if (zeroZeroMode !== "LIGHTENING_ENHANCEMENT" &&
      (input.hairHistory === "PREVIOUSLY_COLORED" || input.hairHistory === "PREVIOUSLY_LIGHTENED") &&
      currentLevel !== null && input.targetLevel > currentLevel) {
    return stop("assessment_required", "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
  }
  if (input.hairHistory === "NATURAL" && zeroZeroMode !== "LIGHTENING_ENHANCEMENT" &&
      currentLevel !== null && input.targetLevel - currentLevel > 3) {
    return stop("assessment_required", "NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
  }
  return { status: "continue", reasonCodes: [], warningCodes: [] };
}
