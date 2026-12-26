import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import type { DyeFormulaSolverInput } from "./dye-formula-solver.js";
import { solveDyeFormula } from "./dye-formula-solver.js";
import type { EmployeeInputResult } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";

const availableCatalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

/**
 * Employee-facing DYE boundary.
 * This module only maps the original employee inputs to the solver contract and
 * maps the solver decision back to the existing employee result contract.
 */
export function adaptEmployeeDyeFormula(
  values: EmployeeInputValues,
  totalDyeGrams: number | null,
): EmployeeInputResult {
  const input: DyeFormulaSolverInput = {
    serviceType: values.serviceType ?? "DYE",
    hairHistory: values.hairHistory,
    currentHairColor: values.currentShadeCode,
    targetLevel: Number(values.targetLevel),
    targetReflection: values.targetReflection,
    greyPercentage: values.greyPercentage,
    stubbornGrey: values.stubbornGrey,
    greyCoverageStrategy: values.greyCoverageStrategy ?? null,
    porosity: values.porosity,
    hairCondition: values.hairCondition,
    correctorReinforcement: values.correctorReinforcement ?? "NONE",
    unwantedReflection: values.unwantedReflection,
    unwantedReflectionSeverity: values.unwantedReflectionSeverity,
    zeroZeroUse: values.zeroZeroUse ?? "NONE",
    colourRemovalAssessmentPending: values.colourRemovalAssessmentPending,
    availableCatalogCodes,
    totalDyeGrams,
  };
  const decision = solveDyeFormula(input);
  return {
    status: decision.employeeStatus,
    formula: decision.formula,
    ...(decision.repigmentationStep === undefined ? {} : { repigmentationStep: decision.repigmentationStep }),
    ...(decision.totalProcessingMinutes === undefined ? {} : { totalProcessingMinutes: decision.totalProcessingMinutes }),
    mixingRatio: decision.mixingRatio,
    oxidantGrams: decision.oxidantGramsProvisional,
    oxidantVolume: decision.oxidantVolume,
    processingTimeMin: decision.processingTimeMin,
    processingTimeMax: decision.processingTimeMax,
    processingCheckpointMinutes: decision.processingCheckpointMinutes,
    ...(decision.stubbornGrey === undefined ? {} : { stubbornGrey: decision.stubbornGrey }),
    ...(decision.greyDistributionLevel === undefined ? {} : { greyDistributionLevel: decision.greyDistributionLevel }),
    explanation: decision.explanation,
    approvedForFormulaExecution: false,
    ...(decision.blockingReason === undefined ? {} : { blockingReason: decision.blockingReason }),
    ...(decision.conditionWarning === undefined ? {} : { conditionWarning: decision.conditionWarning }),
    ...(decision.salonNote === undefined ? {} : { salonNote: decision.salonNote }),
    chemicalTrace: decision.chemicalTrace,
  };
}
