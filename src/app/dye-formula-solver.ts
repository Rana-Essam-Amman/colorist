import {
  deriveChemicalBrain,
  type ChemicalBrainInput,
  type ChemicalBrainResult,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";

export interface DyeFormulaSolverInput {
  serviceType: string | null | undefined;
  currentHairColor: string;
  targetLevel: number;
  /** "NATURAL" preserves the current whole-level /0 target convention; otherwise use an exact suffix such as "/7". */
  targetReflection: "NATURAL" | `/${string}`;
  greyPercentage: number | null;
  greyCoverageStrategy: "FULL_COVERAGE" | "GREY_BLENDING" | null | undefined;
  stubbornGrey: boolean | undefined;
  porosity: HairPorosity;
  totalDyeGrams: number | null;
  /** Snapshot of catalog shade codes available to this invocation. */
  availableCatalogCodes: readonly string[];
  /** Existing upstream gates are passed through, not recomputed or defaulted by this extraction. */
  existingDecision?: {
    status: "ready" | "assessment_required" | "blocked";
    reasonCodes: readonly string[];
    warningCodes: readonly string[];
  };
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

function closed(
  status: "assessment_required" | "blocked",
  reasonCodes: string[],
  warningCodes: string[] = [],
): DyeFormulaSolverResult {
  return {
    status,
    components: [],
    totalDyeGramsProvisional: null,
    reasonCodes,
    warningCodes,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

function targetColor(input: DyeFormulaSolverInput): string {
  return input.targetReflection === "NATURAL"
    ? String(input.targetLevel)
    : `${input.targetLevel}${input.targetReflection}`;
}

function brainReasonCodes(result: ChemicalBrainResult): string[] {
  const codes: string[] = result.trace.map((entry) => entry.rule).filter((rule) =>
    rule === "GREY_STRATEGY_REQUIRED" ||
    rule === "REPIGMENTATION_ASSESSMENT_REQUIRED" ||
    rule === "OUTPUT_CATALOG_CHECK" ||
    rule === "FRACTIONAL_LEVEL_CATALOG_CHECK" ||
    rule === "POROSITY_GREY_INTERACTION",
  );
  if (result.status === "NOT IN CATALOG") codes.push("NOT_IN_CATALOG");
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT") codes.push("REPIGMENTATION_REQUIRED");
  if (result.status === "BLOCKED - NO VALID DERIVATION" && codes.length === 0) codes.push("NO_VALID_DERIVATION");
  return [...new Set(codes)];
}

/**
 * Pure extraction boundary for the existing catalog-bound DYE shade derivation.
 * It delegates all shade selection, fractional interpolation, grey allocation,
 * natural merging, fallback, and porosity behavior to the established Chemical Brain.
 * It does not connect to employee or Shadow paths and never opens execution.
 */
export function solveDyeFormula(input: DyeFormulaSolverInput): DyeFormulaSolverResult {
  if (input.serviceType !== "DYE") return closed("blocked", ["SERVICE_TYPE_NOT_DYE"]);
  if (input.existingDecision?.status === "blocked") {
    return closed("blocked", [...input.existingDecision.reasonCodes], [...input.existingDecision.warningCodes]);
  }
  if (input.existingDecision?.status === "assessment_required") {
    return closed("assessment_required", [...input.existingDecision.reasonCodes], [...input.existingDecision.warningCodes]);
  }
  if (input.greyPercentage === null || !Number.isFinite(input.greyPercentage)) {
    return closed("assessment_required", ["GREY_PERCENTAGE_REQUIRED"]);
  }
  if (input.totalDyeGrams === null || !Number.isFinite(input.totalDyeGrams) || input.totalDyeGrams <= 0) {
    return closed("blocked", ["INVALID_DYE_GRAMS"]);
  }

  const brainInput: ChemicalBrainInput = {
    currentHairColor: input.currentHairColor,
    targetColor: targetColor(input),
    greyPercentage: input.greyPercentage,
    porosity: input.porosity,
    ...(input.greyCoverageStrategy === undefined || input.greyCoverageStrategy === null
      ? {}
      : { greyCoverageStrategy: input.greyCoverageStrategy }),
    stubbornGrey: input.stubbornGrey === true,
  };
  const brain = deriveChemicalBrain(brainInput);
  const reasons = [...input.existingDecision?.reasonCodes ?? [], ...brainReasonCodes(brain)];
  const warnings = [...input.existingDecision?.warningCodes ?? []];
  for (const entry of brain.trace) {
    if (entry.rule === "GREY_NATURAL_FALLBACK") warnings.push("GREY_NATURAL_FALLBACK");
  }

  if (brain.status === "NEEDS REPIGMENTATION ASSESSMENT") {
    return closed("assessment_required", reasons.length ? reasons : ["REPIGMENTATION_REQUIRED"], [...new Set(warnings)]);
  }
  if (brain.status === "NOT IN CATALOG" || brain.status === "BLOCKED - NO VALID DERIVATION" || brain.formula === null) {
    return closed("blocked", reasons.length ? reasons : ["NO_VALID_DERIVATION"], [...new Set(warnings)]);
  }

  const unavailable = brain.formula.filter((component) => !input.availableCatalogCodes.includes(component.code));
  if (unavailable.length > 0) {
    return closed("blocked", [...new Set([...reasons, "NOT_IN_CATALOG"])], [...new Set(warnings)]);
  }

  const components = brain.formula.map((component) => {
    const percent = component.fraction.numerator / component.fraction.denominator * 100;
    return {
      code: component.code,
      percent,
      // Deliberately mirrors the current exact fraction multiplication; no new rounding policy is introduced.
      gramsProvisional: input.totalDyeGrams as number * component.fraction.numerator / component.fraction.denominator,
    };
  });
  return {
    status: "selected",
    components,
    totalDyeGramsProvisional: input.totalDyeGrams,
    reasonCodes: reasons,
    warningCodes: [...new Set(warnings)],
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}
