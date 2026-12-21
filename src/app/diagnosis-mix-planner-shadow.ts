import type { PigmentObservation } from "../domain/color-theory/color-theory.js";
import type { HairZone } from "../domain/diagnosis/client-diagnosis-types.js";
import { catalogShadeLevel } from "./employee-input-catalog.js";
import type { EmployeeInputZoneValues } from "./employee-input-model.js";
import { deriveEmployeeInput, type EmployeeInputValues } from "./employee-input-model.js";
import { buildNumericShadeCards, solveNumericMix, type NumericMixCandidate, type NumericMixTarget, type NumericShadeCard } from "../domain/formula/numeric-mix-solver.js";

export type DiagnosisMixMovement = "deposit" | "same-level tone shift" | "lift";
export type DiagnosisMixPlanStatus = "ready-shadow" | "assessment" | "blocked";
export type DiagnosisMixReason =
  | "CURRENT_LEVEL_UNKNOWN" | "CURRENT_LEVEL_INVALID" | "HAIR_HISTORY_REQUIRED" | "TARGET_LEVEL_12_REQUIRES_ASSESSMENT"
  | "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS"
  | "PREVIOUSLY_LIGHTENED_DROP_EXCEEDS_TWO_LEVELS" | "GREY_STRATEGY_REQUIRED"
  | "HAIR_CONDITION_REQUIRES_ASSESSMENT" | "POROSITY_UNKNOWN" | "UNSUPPORTED_SERVICE"
  | "INVALID_NUMERIC_TARGET" | "NO_NUMERIC_CANDIDATES" | "GREY_POROSITY_INTERACTION_UNDEFINED";

export interface DiagnosisMixTarget extends NumericMixTarget {
  legacyTargetReflection?: string;
}
export interface DiagnosisMixZoneInput extends Omit<EmployeeInputZoneValues, "weight"> {
  zoneId: HairZone;
  pigmentObservation?: PigmentObservation;
}
export interface DiagnosisMixPlan {
  zoneId: HairZone;
  currentLevel: number | null;
  movement: DiagnosisMixMovement | null;
  liftDelta: number | null;
  status: DiagnosisMixPlanStatus;
  reasonCode: DiagnosisMixReason | null;
  underlyingPigment: { status: "OBSERVED" | "UNKNOWN"; observation: PigmentObservation | null; note: string };
  correctorSignal: { status: "POTENTIAL_CONFLICT" | "NONE" | "UNKNOWN"; reason: string; doseGrams: null };
  porositySignals: string[];
  solverConstraints: {
    maxComponentLevelDistance: number;
    allowedShadeCodes: readonly string[] | null;
    forbiddenShadeCodes: readonly string[];
    naturalComponentRequired: boolean;
    naturalComponentMinimumShare: number;
  };
  candidates: NumericMixCandidate[];
  approvedForFormulaExecution: false;
}

const isObservedPigment = (value: PigmentObservation | undefined): value is PigmentObservation =>
  value !== undefined && value.dominantFamily !== "unclear" && value.intensity !== "unclear";

function movementFor(delta: number): DiagnosisMixMovement {
  return delta > 0 ? "lift" : delta < 0 ? "deposit" : "same-level tone shift";
}

function correctorSignal(target: DiagnosisMixTarget, observation: PigmentObservation | undefined): DiagnosisMixPlan["correctorSignal"] {
  if (!isObservedPigment(observation)) return { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null };
  const conflict =
    ((target.reflection.ash ?? 0) > 0 && observation.dominantFamily === "orange") ||
    ((target.reflection.violet ?? 0) > 0 && observation.dominantFamily === "yellow");
  if (conflict) {
    return { status: "POTENTIAL_CONFLICT", reason: "OBSERVED_UNDERLYING_PIGMENT_CONFLICTS_WITH_TARGET_REFLECTION", doseGrams: null };
  }
  return {
    status: "UNKNOWN",
    reason: "NO_SUPPORTED_MAPPING_FOR_THIS_OBSERVED_PIGMENT_AND_TARGET_PAIR",
    doseGrams: null,
  };
}

function underlyingPigment(observation: PigmentObservation | undefined): DiagnosisMixPlan["underlyingPigment"] {
  return isObservedPigment(observation)
    ? { status: "OBSERVED", observation, note: "Observed diagnosis only; not a modeled lift-stage prediction." }
    : { status: "UNKNOWN", observation: null, note: "No supported zone-specific underlying-pigment estimate is available; no Elgon rule or invented prediction is applied." };
}

function naturalComponentMinimumShare(zone: DiagnosisMixZoneInput): number {
  const grey = zone.greyPercentage ?? 0;
  const strategy = zone.greyCoverageStrategy;
  if (grey <= 0 || strategy === undefined) return 0;
  if (grey <= 40) return strategy === "FULL_COVERAGE" || zone.stubbornGrey === true ? 0.25 : 0;
  if (grey <= 70) return strategy === "FULL_COVERAGE" ? 0.5 : 0.25;
  return 0.5;
}

function porositySignals(zone: DiagnosisMixZoneInput): string[] {
  const signals: string[] = [];
  if (zone.porosity === "HIGH") signals.push("HIGH_POROSITY_DIAGNOSED");
  if (zone.hairCondition === "DRY_OR_SLIGHTLY_DAMAGED") signals.push("DRY_OR_SLIGHTLY_DAMAGED_DIAGNOSED");
  if (zone.hairCondition === "CLEARLY_DAMAGED") signals.push("CLEARLY_DAMAGED_DIAGNOSED");
  if (zone.hairCondition === "ELASTIC_OR_BREAKING") signals.push("ELASTIC_OR_BREAKING_DIAGNOSED");
  return signals;
}

function emptyPlan(zone: DiagnosisMixZoneInput, currentLevel: number | null, movement: DiagnosisMixMovement | null, liftDelta: number | null,
  reasonCode: DiagnosisMixReason, naturalComponentRequired: boolean, minimumNaturalShare: number, target: DiagnosisMixTarget): DiagnosisMixPlan {
  return {
    zoneId: zone.zoneId, currentLevel, movement, liftDelta, status: "assessment", reasonCode,
    underlyingPigment: underlyingPigment(zone.pigmentObservation),
    correctorSignal: correctorSignal(target, zone.pigmentObservation),
    porositySignals: porositySignals(zone),
    solverConstraints: {
      maxComponentLevelDistance: target.maxComponentLevelDistance ?? 2,
      allowedShadeCodes: target.allowedShadeCodes ?? null,
      forbiddenShadeCodes: target.forbiddenShadeCodes ?? [],
      naturalComponentRequired,
      naturalComponentMinimumShare: minimumNaturalShare,
    },
    candidates: [], approvedForFormulaExecution: false,
  };
}

export function planDiagnosisMixShadow(zone: DiagnosisMixZoneInput, target: DiagnosisMixTarget,
  cards: readonly NumericShadeCard[] = buildNumericShadeCards()): DiagnosisMixPlan {
  const currentLevel = catalogShadeLevel(zone.currentShadeCode);
  const delta = currentLevel === null ? null : target.targetLevel - currentLevel;
  const movement = delta === null ? null : movementFor(delta);
  const minimumNaturalShare = naturalComponentMinimumShare(zone);
  const naturalComponentRequired = minimumNaturalShare > 0;
  const assessment = (reason: DiagnosisMixReason): DiagnosisMixPlan =>
    emptyPlan(zone, currentLevel, movement, delta, reason, naturalComponentRequired, minimumNaturalShare, target);

  if (currentLevel === null || !Number.isFinite(currentLevel)) return assessment("CURRENT_LEVEL_UNKNOWN");
  if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel > 12) return assessment("CURRENT_LEVEL_INVALID");
  if (!zone.hairHistory) return assessment("HAIR_HISTORY_REQUIRED");
  if (target.targetLevel === 12) return assessment("TARGET_LEVEL_12_REQUIRES_ASSESSMENT");
  if (zone.serviceType !== undefined && zone.serviceType !== "DYE") return assessment("UNSUPPORTED_SERVICE");
  if (target.targetLevel > currentLevel &&
      (zone.hairHistory === "PREVIOUSLY_COLORED" || zone.hairHistory === "PREVIOUSLY_LIGHTENED")) {
    return assessment("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
  }
  if (target.targetLevel > currentLevel && zone.hairHistory === "NATURAL" &&
      target.targetLevel - currentLevel > 3) return assessment("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
  if (zone.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel - target.targetLevel > 2) {
    return assessment("PREVIOUSLY_LIGHTENED_DROP_EXCEEDS_TWO_LEVELS");
  }
  if (zone.greyPercentage === null || !Number.isFinite(zone.greyPercentage) ||
      zone.greyPercentage < 0 || zone.greyPercentage > 100) return assessment("GREY_STRATEGY_REQUIRED");
  if (zone.greyPercentage > 0 && zone.greyCoverageStrategy === undefined) return assessment("GREY_STRATEGY_REQUIRED");
  if (zone.hairCondition === undefined || zone.hairCondition === "ELASTIC_OR_BREAKING" ||
      (movement === "lift" && zone.hairCondition === "CLEARLY_DAMAGED")) {
    return assessment("HAIR_CONDITION_REQUIRES_ASSESSMENT");
  }
  if (zone.porosity === "UNKNOWN") return assessment("POROSITY_UNKNOWN");

  const solverTarget: NumericMixTarget = {
    targetLevel: target.targetLevel, reflection: target.reflection,
    reflectionIntensity: target.reflectionIntensity, totalGrams: target.totalGrams,
    ...(target.allowedShadeCodes === undefined ? {} : { allowedShadeCodes: target.allowedShadeCodes }),
    ...(target.forbiddenShadeCodes === undefined ? {} : { forbiddenShadeCodes: target.forbiddenShadeCodes }),
    ...(target.maxComponents === undefined ? {} : { maxComponents: target.maxComponents }),
    maxComponentLevelDistance: target.maxComponentLevelDistance ?? 2,
  };
  const solved = solveNumericMix(cards, solverTarget);
  if (solved.invalidReason) return assessment("INVALID_NUMERIC_TARGET");
  const cardByCode = new Map(cards.map((card) => [card.code, card]));
  const hasPorositySensitiveGreyInteraction = zone.greyPercentage > 0 && zone.porosity !== "NORMAL" &&
    ((target.reflection.red ?? 0) > 0 || (target.reflection.copper ?? 0) > 0);
  if (hasPorositySensitiveGreyInteraction) return assessment("GREY_POROSITY_INTERACTION_UNDEFINED");
  const candidates = naturalComponentRequired
    ? solved.candidates.filter((candidate) => {
        // Count only a dedicated natural shade, not a reflective shade whose
        // normalized vector merely contains a secondary natural axis.
        const naturalGrams = candidate.components.reduce((sum, component) => {
          const card = cardByCode.get(component.shadeCode);
          const isDedicatedNatural = card?.reflection !== null && card?.reflection !== undefined &&
            card.reflection.natural === 1 &&
            Object.entries(card.reflection).every(([axis, value]) => axis === "natural" || value === 0);
          return sum + (isDedicatedNatural ? component.grams : 0);
        }, 0);
        return naturalGrams / target.totalGrams >= minimumNaturalShare;
      })
    : solved.candidates;
  if (candidates.length === 0) return assessment("NO_NUMERIC_CANDIDATES");

  return {
    zoneId: zone.zoneId, currentLevel, movement, liftDelta: delta, status: "ready-shadow", reasonCode: null,
    underlyingPigment: underlyingPigment(zone.pigmentObservation),
    correctorSignal: correctorSignal(target, zone.pigmentObservation),
    porositySignals: porositySignals(zone),
    solverConstraints: {
      maxComponentLevelDistance: target.maxComponentLevelDistance ?? 2,
      allowedShadeCodes: target.allowedShadeCodes ?? null,
      forbiddenShadeCodes: target.forbiddenShadeCodes ?? [],
      naturalComponentRequired,
      naturalComponentMinimumShare: minimumNaturalShare,
    },
    candidates: candidates.slice(0, 5), approvedForFormulaExecution: false,
  };
}

export interface DiagnosisMixComparison {
  zoneId: HairZone;
  planner: DiagnosisMixPlan;
  currentFormulaPath: {
    status: "COMPARED" | "NOT_RUN";
    reason: string | null;
    resultStatus: string | null;
    components: Array<{ code: string; grams: number }>;
  };
  differences: {
    differingShadeCodes: string[];
    sharedCodeGramDifferences: Array<{ code: string; plannerGrams: number; currentPathGrams: number; deltaGrams: number }>;
    totalGramDifference: number | null;
  };
}

export function compareDiagnosisMixWithCurrentPath(zone: DiagnosisMixZoneInput, target: DiagnosisMixTarget,
  cards: readonly NumericShadeCard[] = buildNumericShadeCards()): DiagnosisMixComparison {
  const planner = planDiagnosisMixShadow(zone, target, cards);
  const first = planner.candidates[0];
  const noCompare = (reason: string): DiagnosisMixComparison => ({
    zoneId: zone.zoneId, planner,
    currentFormulaPath: { status: "NOT_RUN", reason, resultStatus: null, components: [] },
    differences: { differingShadeCodes: [], sharedCodeGramDifferences: [], totalGramDifference: null },
  });
  if (!target.legacyTargetReflection) return noCompare("LEGACY_TARGET_REFLECTION_NOT_SUPPLIED");
  if (!zone.currentShadeCode.trim()) return noCompare("CURRENT_SHADE_CODE_MISSING");
  if (zone.greyPercentage === null) return noCompare("GREY_PERCENTAGE_MISSING");
  const legacyValues: EmployeeInputValues = {
    serviceType: zone.serviceType ?? "DYE", hairHistory: zone.hairHistory,
    currentShadeCode: zone.currentShadeCode, targetLevel: String(target.targetLevel),
    targetReflection: target.legacyTargetReflection, greyPercentage: zone.greyPercentage,
    porosity: zone.porosity,
    ...(zone.greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy: zone.greyCoverageStrategy }),
    ...(zone.stubbornGrey === undefined ? {} : { stubbornGrey: zone.stubbornGrey }),
    ...(zone.hairCondition === undefined ? {} : { hairCondition: zone.hairCondition }),
    ...(zone.unwantedReflection === undefined ? {} : { unwantedReflection: zone.unwantedReflection }),
    ...(zone.unwantedReflectionSeverity === undefined ? {} : { unwantedReflectionSeverity: zone.unwantedReflectionSeverity }),
  };
  const legacy = deriveEmployeeInput(legacyValues, target.totalGrams);
  const legacyComponents = (legacy.formula ?? []).flatMap((component) =>
    component.grams === null ? [] : [{ code: component.code, grams: component.grams }]);
  if (!first || legacy.formula === null) {
    return {
      zoneId: zone.zoneId, planner,
      currentFormulaPath: {
        status: "COMPARED",
        reason: !first ? "PLANNER_HAS_NO_CANDIDATE" : "CURRENT_PATH_RETURNED_NO_FORMULA",
        resultStatus: legacy.status, components: legacyComponents,
      },
      differences: { differingShadeCodes: [], sharedCodeGramDifferences: [], totalGramDifference: null },
    };
  }
  const plannerComponents = first.components.map((component) => ({ code: component.shadeCode, grams: component.grams }));
  const plannerCodes = new Set(plannerComponents.map((component) => component.code));
  const legacyCodes = new Set(legacyComponents.map((component) => component.code));
  const differingShadeCodes = [...new Set([...plannerCodes, ...legacyCodes])]
    .filter((code) => !plannerCodes.has(code) || !legacyCodes.has(code)).sort();
  const sharedCodeGramDifferences = plannerComponents.flatMap((component) => {
    const current = legacyComponents.find((item) => item.code === component.code);
    return current === undefined ? [] : [{
      code: component.code, plannerGrams: component.grams, currentPathGrams: current.grams,
      deltaGrams: Number((component.grams - current.grams).toFixed(6)),
    }];
  });
  const plannerTotal = plannerComponents.reduce((sum, component) => sum + component.grams, 0);
  const currentTotal = legacyComponents.reduce((sum, component) => sum + component.grams, 0);
  return {
    zoneId: zone.zoneId, planner,
    currentFormulaPath: { status: "COMPARED", reason: null, resultStatus: legacy.status, components: legacyComponents },
    differences: {
      differingShadeCodes, sharedCodeGramDifferences,
      totalGramDifference: Number((plannerTotal - currentTotal).toFixed(6)),
    },
  };
}

export function isDiagnosisMixExecutionApproved(): false {
  return false;
}
