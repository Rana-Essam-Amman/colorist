import { deriveChemicalBrain } from "../domain/formula/chemical-brain.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import { evaluateDyeFormulaGates, type DyeFormulaGateInput } from "./dye-formula-gates.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";
export interface DyeFormulaSolverInput extends DyeFormulaGateInput {}
export interface DyeFormulaSolverComponent { code: string; percent: number; gramsProvisional: number; }
export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
  reasonCodes: string[];
  warningCodes: string[];
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}
function closed(status: "assessment_required" | "blocked", reasonCodes: string[], warningCodes: string[] = []): DyeFormulaSolverResult {
  return { status, components: [], totalDyeGramsProvisional: null,
    reasonCodes: [...new Set(reasonCodes)], warningCodes: [...new Set(warningCodes)],
    developerGramsConfirmed: null, approvedForFormulaExecution: false };
}

/** Independent DYE formula derivation. Oxygen, employee presentation and trace are adapters outside this boundary. */
export function solveDyeFormula(input: DyeFormulaSolverInput): DyeFormulaSolverResult {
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
  });
  if (!brain.formula) {
    const status = brain.status === "NEEDS REPIGMENTATION ASSESSMENT" ? "assessment_required" : "blocked";
    const reason = brain.status === "NEEDS REPIGMENTATION ASSESSMENT" ? "REPIGMENTATION_REQUIRED" :
      brain.trace.some((entry) => entry.rule === "GREY_STRATEGY_REQUIRED") ? "NO_VALID_DERIVATION" :
      brain.status === "NOT IN CATALOG" ? "NOT_IN_CATALOG" : "NO_VALID_DERIVATION";
    return closed(status, [reason], brain.trace.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : []);
  }
  if (brain.formula.some((part) => !input.availableCatalogCodes.includes(part.code))) {
    return closed("blocked", ["NOT_IN_CATALOG"]);
  }
  const components = brain.formula.map((part) => ({
    code: part.code,
    percent: part.fraction.numerator / part.fraction.denominator * 100,
    gramsProvisional: input.totalDyeGrams! * part.fraction.numerator / part.fraction.denominator,
  }));
  const total = components.reduce((sum, part) => sum + part.gramsProvisional, 0);
  if (Math.abs(total - input.totalDyeGrams!) > 0.000001) return closed("blocked", ["DYE_COMPONENT_TOTAL_MISMATCH"]);
  return {
    status: "selected", components, totalDyeGramsProvisional: input.totalDyeGrams,
    reasonCodes: [], warningCodes: brain.trace.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : [],
    developerGramsConfirmed: null, approvedForFormulaExecution: false,
  };
}
