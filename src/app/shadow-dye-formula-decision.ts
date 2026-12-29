import { solveDyeFormula, type DyeFormulaSolverInput, type DyeFormulaSolverResult } from "./dye-formula-solver.js";

/**
 * Independent formula-parity projection. The caller supplies the complete canonical
 * employee solver input; this boundary performs no diagnosis, catalog lookup, or
 * secondary Developer decision.
 */
export type ShadowDyeFormulaDecision = DyeFormulaSolverResult;

export function decideShadowDyeFormula(
  input: DyeFormulaSolverInput,
): ShadowDyeFormulaDecision {
  const solved = solveDyeFormula(input);
  return {
    ...solved,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}
