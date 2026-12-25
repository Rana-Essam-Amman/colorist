import {
  deriveEmployeeInput,
  type EmployeeInputValues,
} from "./employee-input-model.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";

export interface DyeFormulaSolverInput {
  serviceType: string | null | undefined;
  hairHistory: EmployeeInputValues["hairHistory"];
  currentHairColor: string;
  targetLevel: number;
  /** "NATURAL" preserves the employee path's whole-level /0 convention; otherwise an exact reflection suffix. */
  targetReflection: "NATURAL" | `/${string}`;
  greyPercentage: number | null;
  greyCoverageStrategy: EmployeeInputValues["greyCoverageStrategy"] | null;
  stubbornGrey: boolean | undefined;
  porosity: HairPorosity;
  hairCondition: EmployeeInputValues["hairCondition"];
  totalDyeGrams: number | null;
  availableCatalogCodes: readonly string[];
  /** Existing employee DYE decision inputs, now explicit and typed. */
  correctorReinforcement: EmployeeInputValues["correctorReinforcement"];
  unwantedReflection: EmployeeInputValues["unwantedReflection"];
  unwantedReflectionSeverity: EmployeeInputValues["unwantedReflectionSeverity"];
  zeroZeroUse: EmployeeInputValues["zeroZeroUse"];
  colourRemovalAssessmentPending: boolean | undefined;
}

export interface DyeFormulaSolverComponent {
  code: string;
  percent: number;
  gramsProvisional: number;
}

export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
  reasonCodes: string[];
  warningCodes: string[];
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}

const CORRECTOR_CODES = new Set(["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"]);

function closed(
  status: "assessment_required" | "blocked",
  reasonCodes: string[],
  warningCodes: string[] = [],
): DyeFormulaSolverResult {
  return {
    status, components: [], totalDyeGramsProvisional: null,
    reasonCodes: [...new Set(reasonCodes)], warningCodes: [...new Set(warningCodes)],
    developerGramsConfirmed: null, approvedForFormulaExecution: false,
  };
}

function employeeStatus(status: string): DyeFormulaSolverStatus {
  if (status === "DIRECT_MATCH" || status === "DERIVED_FRACTIONAL_LEVEL") return "selected";
  if (status === "NEEDS REPIGMENTATION ASSESSMENT" ||
      status === "READY_WITH_REPIGMENTATION_PLAN" ||
      status === "NEEDS_LIGHTENING ASSESSMENT" ||
      status === "NEEDS_HIGH_LIFT_ASSESSMENT" ||
      status === "NEEDS_CORRECTOR_ASSESSMENT" ||
      status === "يلزم تقييم قبل استعمال 0/0" ||
      status === "NEEDS_CONDITION_ASSESSMENT" ||
      status === "NEEDS_POST_REMOVAL_ASSESSMENT") return "assessment_required";
  return "blocked";
}

function employeeReason(status: string, traceReason: string | null, blockingReason?: string): string[] {
  if (blockingReason) return [blockingReason];
  if (status === "NEEDS REPIGMENTATION ASSESSMENT") return ["REPIGMENTATION_REQUIRED"];
  if (status === "NEEDS_CORRECTOR_ASSESSMENT") return ["CORRECTOR_ASSESSMENT_REQUIRED"];
  if (status === "يلزم تقييم قبل استعمال 0/0") return ["ZERO_ZERO_ASSESSMENT_REQUIRED"];
  if (status === "NEEDS_POST_REMOVAL_ASSESSMENT") return ["COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"];
  if (status === "NEEDS_CONDITION_ASSESSMENT") return ["CONDITION_ASSESSMENT_REQUIRED"];
  if (status === "NOT IN CATALOG") return ["NOT_IN_CATALOG"];
  if (status === "BLOCKED - NO VALID DERIVATION") return ["NO_VALID_DERIVATION"];
  if (traceReason) return [traceReason];
  return status === "DIRECT_MATCH" || status === "DERIVED_FRACTIONAL_LEVEL" ? [] : [status];
}

/**
 * Pure DYE formula boundary. All existing Employee gates are driven by their
 * original typed inputs; no opaque precomputed decision object is accepted.
 * Employee remains the source of truth for current Corrector/0/0/repigmentation
 * sequencing and Chemical Brain remains the shade-derivation engine.
 */
export function solveDyeFormula(input: DyeFormulaSolverInput): DyeFormulaSolverResult {
  if (input.serviceType !== "DYE") return closed("blocked", ["SERVICE_TYPE_NOT_DYE"]);
  if (input.totalDyeGrams === null || !Number.isFinite(input.totalDyeGrams) || input.totalDyeGrams <= 0) {
    return closed("blocked", ["INVALID_DYE_GRAMS"]);
  }

  const targetReflection = input.targetReflection;
  const employeeValues: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: input.hairHistory,
    currentShadeCode: input.currentHairColor,
    targetLevel: String(input.targetLevel),
    targetReflection,
    greyPercentage: input.greyPercentage,
    porosity: input.porosity,
    ...(input.stubbornGrey === undefined ? {} : { stubbornGrey: input.stubbornGrey }),
    ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
    ...(input.hairCondition === undefined ? {} : { hairCondition: input.hairCondition }),
    correctorReinforcement: input.correctorReinforcement,
    unwantedReflection: input.unwantedReflection,
    unwantedReflectionSeverity: input.unwantedReflectionSeverity,
    zeroZeroUse: input.zeroZeroUse ?? "NONE",
    ...(input.colourRemovalAssessmentPending === undefined
      ? {} : { colourRemovalAssessmentPending: input.colourRemovalAssessmentPending }),
  };
  const employee = deriveEmployeeInput(employeeValues, input.totalDyeGrams);
  const status = employeeStatus(employee.status);
  const reasonCodes = employeeReason(
    employee.status,
    employee.trace?.outcome.reasonCode ?? null,
    employee.blockingReason,
  );
  const warningCodes = [
    ...(employee.trace?.chemicalRules.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : []),
    ...(employee.conditionWarning ? ["HAIR_CONDITION_WARNING"] : []),
  ];

  if (status !== "selected" || employee.formula === null) {
    return closed(status === "assessment_required" ? "assessment_required" : "blocked", reasonCodes, warningCodes);
  }

  const unavailable = employee.formula.filter((part) =>
    !CORRECTOR_CODES.has(part.code) && part.code !== "0/0" &&
    !input.availableCatalogCodes.includes(part.code));
  if (unavailable.length > 0) return closed("blocked", [...reasonCodes, "NOT_IN_CATALOG"], warningCodes);

  const components = employee.formula.map((part) => ({
    code: part.code,
    percent: part.fraction.numerator / part.fraction.denominator * 100,
    gramsProvisional: part.grams ?? 0,
  }));
  const componentTotal = components.reduce((sum, part) => sum + part.gramsProvisional, 0);
  if (Math.abs(componentTotal - input.totalDyeGrams) > 0.000001) {
    return closed("blocked", ["DYE_COMPONENT_TOTAL_MISMATCH"], warningCodes);
  }
  return {
    status: "selected",
    components,
    totalDyeGramsProvisional: input.totalDyeGrams,
    reasonCodes,
    warningCodes: [...new Set(warningCodes)],
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}
