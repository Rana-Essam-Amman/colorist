import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import type { DyeFormulaReflection } from "./dye-formula-gates.js";
import type { DyeFormulaSolverInput, DyeFormulaSolverResult } from "./dye-formula-solver.js";
import { solveDyeFormula } from "./dye-formula-solver.js";
import type { EmployeeInputResult } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";

const availableCatalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function isDyeFormulaReflection(value: string): value is DyeFormulaReflection {
  return value === "NATURAL" || /^\/\d+$/.test(value);
}

function employeeStatus(decision: DyeFormulaSolverResult, targetLevel: number): EmployeeInputResult["status"] {
  if (decision.status === "selected") return Number.isInteger(targetLevel) ? "DIRECT_MATCH" : "DERIVED_FRACTIONAL_LEVEL";
  return decision.employeeStatus;
}

/**
 * Employee-facing DYE boundary.
 * This module only maps the original employee inputs to the solver contract and
 * maps the solver decision back to the existing employee result contract.
 */
export function adaptEmployeeDyeFormula(
  values: EmployeeInputValues,
  totalDyeGrams: number | null | undefined,
): EmployeeInputResult {
  const targetReflection = isDyeFormulaReflection(values.targetReflection) ? values.targetReflection : null;
  if (targetReflection === null) {
    const targetCode = `${values.targetLevel}${values.targetReflection === "NATURAL" ? "" : values.targetReflection}`;
    return {
      status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`],
      approvedForFormulaExecution: false,
    };
  }
  const input: DyeFormulaSolverInput = {
    serviceType: values.serviceType ?? "DYE",
    hairHistory: values.hairHistory,
    currentHairColor: values.currentShadeCode,
    targetLevel: Number(values.targetLevel),
    targetReflection,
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
    status: employeeStatus(decision, input.targetLevel),
    formula: decision.status === "selected" ? decision.components.map((component) => ({
      code: component.code,
      fraction: component.fraction,
      explanation: component.explanation,
      grams: component.gramsProvisional,
    })) : null,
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
