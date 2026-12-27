import { solveDyeFormula, type DyeFormulaSolverInput, type DyeFormulaSolverResult } from "./dye-formula-solver.js";

export type ShadowDyeDeveloperInput = DyeFormulaSolverInput;

export interface ShadowDyeDeveloperDecision extends DyeFormulaSolverResult {
  developerVolume: DyeFormulaSolverResult["oxidantVolume"];
  developerGrams: number | null;
  developerGramsProvisional: number | null;
  developerGramsConfirmed: null;
  processingWindowMinutes: { min: number; max: number } | null;
  checkAtMinutes: number | null;
  trace: string[];
  provisional: true;
}

/** Shadow is a read-only projection of the canonical, final DYE solver decision. */
export function decideShadowDyeDeveloper(input: ShadowDyeDeveloperInput): ShadowDyeDeveloperDecision {
  const decision = solveDyeFormula(input);
  return {
    ...decision,
    developerVolume: decision.oxidantVolume,
    developerGrams: decision.oxidantGramsProvisional,
    developerGramsProvisional: decision.oxidantGramsProvisional,
    developerGramsConfirmed: null,
    processingWindowMinutes: decision.processingTimeMin === null || decision.processingTimeMax === null
      ? null
      : { min: decision.processingTimeMin, max: decision.processingTimeMax },
    checkAtMinutes: decision.processingCheckpointMinutes,
    trace: [
      ...decision.explanation,
      ...decision.chemicalTrace.map(({ rule, detail }) => `${rule}: ${detail}`),
    ],
    approvedForFormulaExecution: false,
    provisional: true,
  };
}
