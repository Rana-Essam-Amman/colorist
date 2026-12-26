import { deriveChemicalBrain } from "../domain/formula/chemical-brain.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import { presentEmployeeInputResult } from "./employee-input-result.js";
import { catalogShadeLevel } from "./employee-input-catalog.js";
import { applyDyeFormulaAdjustments, type DyeFormulaAdjustmentContext, type DyeFormulaAdjustmentResult, type DyeFormulaChemicalTrace } from "./dye-formula-adjustments.js";
import { evaluateDyeFormulaGates, type DyeFormulaGateInput } from "./dye-formula-gates.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";
export interface DyeFormulaSolverInput extends DyeFormulaGateInput {
  totalDyeGrams: number | null | undefined;
}
export interface DyeFormulaSolverComponent { code: string; percent: number; gramsProvisional: number; }
export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
  reasonCodes: string[];
  warningCodes: string[];
  chemicalTrace: DyeFormulaChemicalTrace;
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}
function closed(status: "assessment_required" | "blocked", reasonCodes: string[], warningCodes: string[] = [], chemicalTrace: DyeFormulaChemicalTrace = []): DyeFormulaSolverResult {
  return { status, components: [], totalDyeGramsProvisional: null,
    reasonCodes: [...new Set(reasonCodes)], warningCodes: [...new Set(warningCodes)], chemicalTrace,
    developerGramsConfirmed: null, approvedForFormulaExecution: false };
}

function solverStatus(result: DyeFormulaAdjustmentResult): DyeFormulaSolverStatus {
  if (result.status === "DIRECT_MATCH" || result.status === "DERIVED_FRACTIONAL_LEVEL") return "selected";
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT" ||
      result.status === "NEEDS LIGHTENING ASSESSMENT" ||
      result.status === "NEEDS_HIGH_LIFT_ASSESSMENT" ||
      result.status === "NEEDS_CORRECTOR_ASSESSMENT" ||
      result.status === "يلزم تقييم قبل استعمال 0/0" ||
      result.status === "NEEDS_CONDITION_ASSESSMENT" ||
      result.status === "NEEDS_POST_REMOVAL_ASSESSMENT") return "assessment_required";
  return "blocked";
}

function solverReasonCodes(result: DyeFormulaAdjustmentResult): string[] {
  if (result.blockingReason) return [result.blockingReason];
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT") return ["REPIGMENTATION_REQUIRED"];
  if (result.status === "NEEDS_CORRECTOR_ASSESSMENT") return ["CORRECTOR_ASSESSMENT_REQUIRED"];
  if (result.status === "يلزم تقييم قبل استعمال 0/0") return ["ZERO_ZERO_ASSESSMENT_REQUIRED"];
  if (result.status === "NEEDS_POST_REMOVAL_ASSESSMENT") return ["COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"];
  if (result.status === "NEEDS_CONDITION_ASSESSMENT") return ["CONDITION_ASSESSMENT_REQUIRED"];
  if (result.status === "NOT IN CATALOG") return ["NOT_IN_CATALOG"];
  if (result.status === "BLOCKED - NO VALID DERIVATION") return ["NO_VALID_DERIVATION"];
  if (result.status === "DIRECT_MATCH" || result.status === "DERIVED_FRACTIONAL_LEVEL") return [];
  return [result.status];
}

function solverWarningCodes(result: DyeFormulaAdjustmentResult): string[] {
  return [
    ...(result.chemicalTrace?.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : []),
    ...(result.conditionWarning ? ["HAIR_CONDITION_WARNING"] : []),
  ];
}

/** Independent DYE formula derivation. Oxygen, employee presentation and trace are adapters outside this boundary. */
export function solveDyeFormula(input: DyeFormulaSolverInput): DyeFormulaSolverResult {
  const totalDyeGrams = input.totalDyeGrams;
  if (totalDyeGrams === null || totalDyeGrams === undefined ||
      !Number.isFinite(totalDyeGrams) || totalDyeGrams <= 0) {
    return closed("blocked", ["INVALID_DYE_GRAMS"]);
  }

  const gates = evaluateDyeFormulaGates(input);
  if (gates.status !== "continue") return closed(gates.status, gates.reasonCodes, gates.warningCodes);

  const suffix = input.targetReflection === "NATURAL" ? "" : input.targetReflection;
  const targetColor = `${input.targetLevel}${suffix}`;
  const brain = deriveChemicalBrain({
    currentHairColor: input.currentHairColor,
    targetColor,
    greyPercentage: input.greyPercentage ?? 0,
    porosity: input.porosity,
    ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
    stubbornGrey: input.stubbornGrey === true,
  });
  const base = presentEmployeeInputResult(brain, suffix, totalDyeGrams);
  const context: DyeFormulaAdjustmentContext = {
    serviceType: input.serviceType ?? undefined,
    hairHistory: input.hairHistory,
    currentShadeCode: input.currentHairColor,
    targetLevel: String(input.targetLevel),
    targetReflection: input.targetReflection,
    greyPercentage: input.greyPercentage,
    porosity: input.porosity,
    hairCondition: input.hairCondition,
    correctorReinforcement: input.correctorReinforcement,
    unwantedReflection: input.unwantedReflection,
    unwantedReflectionSeverity: input.unwantedReflectionSeverity,
    stubbornGrey: input.stubbornGrey,
    zeroZeroUse: input.zeroZeroUse,
  };
  const adjusted = applyDyeFormulaAdjustments(
    base,
    context,
    catalogShadeLevel(input.currentHairColor),
    input.targetLevel,
    totalDyeGrams,
    true,
    (result) => result,
    false,
  );
  const status = solverStatus(adjusted);
  const components = status === "selected" && adjusted.formula
    ? adjusted.formula.map((part) => ({
        code: part.code,
        percent: part.fraction.numerator / part.fraction.denominator * 100,
        gramsProvisional: part.grams ?? totalDyeGrams * part.fraction.numerator / part.fraction.denominator,
      }))
    : [];
  const total = components.reduce((sum, part) => sum + part.gramsProvisional, 0);
  if (status === "selected" && Math.abs(total - totalDyeGrams) > 0.000001) {
    return closed("blocked", ["DYE_COMPONENT_TOTAL_MISMATCH"], [], adjusted.chemicalTrace ?? []);
  }
  return {
    status,
    components,
    totalDyeGramsProvisional: status === "selected" ? totalDyeGrams : null,
    reasonCodes: solverReasonCodes(adjusted),
    warningCodes: solverWarningCodes(adjusted),
    chemicalTrace: adjusted.chemicalTrace ?? [],
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}
