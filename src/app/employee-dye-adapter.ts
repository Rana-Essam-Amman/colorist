import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import type { DyeFormulaReflection } from "./dye-formula-gates.js";
import type { DyeFormulaSolverInput, DyeFormulaSolverResult } from "./dye-formula-solver.js";
import { solveDyeFormula } from "./dye-formula-solver.js";
import { targetReflectionOptionsForLevel } from "./employee-input-catalog.js";
import type { EmployeeInputResult } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";

const availableCatalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function isDyeFormulaReflection(value: string): value is DyeFormulaReflection {
  return value === "NATURAL" || /^\\/\\d+$/.test(value);
}

function employeeStatus(decision: DyeFormulaSolverResult, targetLevel: number): EmployeeInputResult["status"] {
  if (decision.status === "selected") return Number.isInteger(targetLevel) ? "DIRECT_MATCH" : "DERIVED_FRACTIONAL_LEVEL";
  switch (decision.reasonCodes[0]) {
    case "REPIGMENTATION_REQUIRED": return "NEEDS REPIGMENTATION ASSESSMENT";
    case "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED":
    case "NATURAL_LIFT_EXCEEDS_THREE_LEVELS": return "NEEDS LIGHTENING ASSESSMENT";
    case "NEEDS_HIGH_LIFT_ASSESSMENT": return "NEEDS_HIGH_LIFT_ASSESSMENT";
    case "CORRECTOR_ASSESSMENT_REQUIRED": return "NEEDS_CORRECTOR_ASSESSMENT";
    case "ZERO_ZERO_ASSESSMENT_REQUIRED": return "يلزم تقييم قبل استعمال 0/0";
    case "HAIR_CONDITION_REQUIRES_ASSESSMENT": return "NEEDS_CONDITION_ASSESSMENT";
    case "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED": return "NEEDS_POST_REMOVAL_ASSESSMENT";
    case "NOT_IN_CATALOG": return "NOT IN CATALOG";
    default: return "BLOCKED - NO VALID DERIVATION";
  }
}

/**
 * Employee-facing DYE boundary.
 * This module only maps the original employee inputs to the solver contract and
 * maps the solver decision back to the existing employee result contract.
 */
export function adaptEmployeeDyeFormula(
  values: EmployeeInputValues,
  totalDyeGrams: number | null,
): EmployeeInputResult {
  const reflectionOption = targetReflectionOptionsForLevel(values.targetLevel)
    .find((option) => option.value === values.targetReflection);
  const targetReflection = reflectionOption && isDyeFormulaReflection(reflectionOption.value)
    ? reflectionOption.value
    : null;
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
    mixingRatio: totalDyeGrams === null ? null : decision.mixingRatio,
    oxidantGrams: totalDyeGrams === null ? null : decision.oxidantGramsProvisional,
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
    ...(decision.chemicalTrace.length === 0 ? {} : { chemicalTrace: decision.chemicalTrace }),
  };
}
