import { solveDyeFormula, type DyeFormulaSolverInput, type DyeFormulaSolverResult } from "./dye-formula-solver.js";
import type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";

function isReflectionSuffix(value: string): value is `/${string}` {
  return value.startsWith("/");
}

function employeeStatus(result: DyeFormulaSolverResult, values: EmployeeInputValues): EmployeeInputStatus {
  if (result.status === "selected") {
    return result.repigmentationStep
      ? "READY_WITH_REPIGMENTATION_PLAN"
      : Number.isInteger(Number(values.targetLevel)) ? "DIRECT_MATCH" : "DERIVED_FRACTIONAL_LEVEL";
  }
  const reason = result.reasonCodes[0];
  if (reason === "REPIGMENTATION_REQUIRED") return "NEEDS REPIGMENTATION ASSESSMENT";
  if (reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
      reason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS") return "NEEDS LIGHTENING ASSESSMENT";
  if (reason === "NEEDS_HIGH_LIFT_ASSESSMENT") return "NEEDS_HIGH_LIFT_ASSESSMENT";
  if (reason === "HAIR_CONDITION_REQUIRES_ASSESSMENT" ||
      reason === "CONDITION_ASSESSMENT_REQUIRED") return "NEEDS_CONDITION_ASSESSMENT";
  if (reason === "CORRECTOR_ASSESSMENT_REQUIRED") return "NEEDS_CORRECTOR_ASSESSMENT";
  if (reason === "ZERO_ZERO_ASSESSMENT_REQUIRED") return "يلزم تقييم قبل استعمال 0/0";
  if (reason === "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED") return "NEEDS_POST_REMOVAL_ASSESSMENT";
  if (reason === "NOT_IN_CATALOG") return "NOT IN CATALOG";
  return "BLOCKED - NO VALID DERIVATION";
}

/** Maps the solver contract to the employee result contract without making a second decision. */
export function deriveEmployeeDyeAdapter(
  values: EmployeeInputValues,
  totalDyeGrams: number | null | undefined,
  availableCatalogCodes: readonly string[],
): EmployeeInputResult {
  const targetReflection = values.targetReflection === "NATURAL"
    ? "NATURAL"
    : isReflectionSuffix(values.targetReflection) ? values.targetReflection : null;
  if (targetReflection === null) {
    throw new Error("Employee DYE adapter requires a prevalidated target reflection.");
  }
  const input: DyeFormulaSolverInput = {
    serviceType: values.serviceType,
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
  const solved = solveDyeFormula(input);
  const developerTrace = [
    { rule: "DEVELOPER_GRAMS_CONFIRMED", detail: String(solved.developerGramsConfirmed) },
    { rule: "APPROVED_FOR_FORMULA_EXECUTION", detail: String(solved.approvedForFormulaExecution) },
    ...(solved.mixingRatio === null ? [] : [{
      rule: "DEVELOPER_RATIO",
      detail: solved.mixingRatio === "1:1" ? "1" : "2",
    }]),
    ...(solved.oxidantGramsProvisional === null ? [] : [{
      rule: "DEVELOPER_GRAMS_PROVISIONAL",
      detail: String(solved.oxidantGramsProvisional),
    }]),
    ...(solved.status === "selected" ? [
      { rule: "DYE_DEVELOPER_STATUS", detail: "selected" },
      { rule: "DYE_DEVELOPER_PROVISIONAL", detail: "true" },
    ] : []),
  ];
  const formula = solved.status === "selected"
    ? solved.components.map((component) => ({
        ...component,
        grams: component.gramsProvisional,
      }))
    : null;
  return {
    status: employeeStatus(solved, values),
    formula,
    ...(solved.repigmentationStep === undefined ? {} : { repigmentationStep: solved.repigmentationStep }),
    ...(solved.totalProcessingMinutes === undefined ? {} : { totalProcessingMinutes: solved.totalProcessingMinutes }),
    mixingRatio: totalDyeGrams === null || totalDyeGrams === undefined ? null : solved.mixingRatio,
    oxidantGrams: solved.oxidantGramsProvisional,
    oxidantVolume: solved.oxidantVolume,
    processingTimeMin: solved.processingTimeMin,
    processingTimeMax: solved.processingTimeMax,
    processingCheckpointMinutes: solved.processingCheckpointMinutes,
    ...(solved.stubbornGrey === undefined ? {} : { stubbornGrey: solved.stubbornGrey }),
    ...(solved.greyDistributionLevel === undefined ? {} : { greyDistributionLevel: solved.greyDistributionLevel }),
    explanation: solved.explanation,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: solved.developerGramsConfirmed,
    ...(solved.blockingReason === undefined ? {} : { blockingReason: solved.blockingReason }),
    ...(solved.conditionWarning === undefined ? {} : { conditionWarning: solved.conditionWarning }),
    ...(solved.salonNote === undefined ? {} : { salonNote: solved.salonNote }),
    chemicalTrace: [...solved.chemicalTrace, ...developerTrace],
  };
}
