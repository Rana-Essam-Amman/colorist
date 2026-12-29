import { solveDyeFormula, type DyeFormulaSolverInput, type DyeFormulaSolverResult } from "./dye-formula-solver.js";
import type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";
import type { EmployeeInputValues } from "./employee-input-values.js";
import { decideShadowDyeLiftLowlightService, type DyeFormulaSolver } from "./shadow-dye-lift-lowlight-service-decision.js";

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

/** Builds the canonical solver input without changing employee validation or defaults. */
export function buildEmployeeDyeSolverInput(
  values: EmployeeInputValues,
  totalDyeGrams: number | null | undefined,
  availableCatalogCodes: readonly string[],
): DyeFormulaSolverInput {
  const targetReflection = values.targetReflection === "NATURAL"
    ? "NATURAL"
    : isReflectionSuffix(values.targetReflection) ? values.targetReflection : null;
  if (targetReflection === null) {
    throw new Error("Employee DYE adapter requires a prevalidated target reflection.");
  }
  return {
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
    correctorReinforcement: totalDyeGrams === null || totalDyeGrams === undefined
      ? "NONE"
      : values.correctorReinforcement ?? "NONE",
    unwantedReflection: values.unwantedReflection,
    unwantedReflectionSeverity: values.unwantedReflectionSeverity,
    zeroZeroUse: values.zeroZeroUse ?? "NONE",
    colourRemovalAssessmentPending: values.colourRemovalAssessmentPending,
    availableCatalogCodes,
    totalDyeGrams,
  };
}

/** Maps the solver contract to the employee result contract without making a second decision. */
export function deriveEmployeeDyeAdapter(
  values: EmployeeInputValues,
  totalDyeGrams: number | null | undefined,
  availableCatalogCodes: readonly string[],
): EmployeeInputResult {
  const input = buildEmployeeDyeSolverInput(values, totalDyeGrams, availableCatalogCodes);
  const solved = solveDyeFormula(input);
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
    developerGramsConfirmed: null,
    ...(solved.blockingReason === undefined ? {} : { blockingReason: solved.blockingReason }),
    ...(solved.conditionWarning === undefined ? {} : { conditionWarning: solved.conditionWarning }),
    ...(solved.salonNote === undefined ? {} : { salonNote: solved.salonNote }),
    chemicalTrace: solved.chemicalTrace,
  };
}


/** Routes an explicit Employee lift/lowlight intent through the existing Shadow guard and canonical solver. */
export function deriveEmployeeDyeLiftLowlightAdapter(
  values: EmployeeInputValues,
  totalDyeGrams: number | null | undefined,
  availableCatalogCodes: readonly string[],
  solver: DyeFormulaSolver = solveDyeFormula,
): EmployeeInputResult {
  const intent = values.serviceIntent;
  if (intent !== "DYE_LIFT_LOWLIGHT") {
    return {
      status: "BLOCKED - NO VALID DERIVATION",
      formula: null, mixingRatio: null, oxidantGrams: null, oxidantVolume: null,
      processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["قيمة نية الخدمة غير معروفة؛ اختاري نية معتمدة قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      serviceDecisionStatus: "assessment_required",
      serviceDecisionReasonCodes: ["UNKNOWN_SERVICE_INTENT"],
      serviceDecisionNextStep: "اختاري نية خدمة DYE معتمدة أو اتركي الحقل دون اختيار للعودة إلى المسار القديم.",
    };
  }

  if (values.hairHistory !== "NATURAL" && values.hairHistory !== "PREVIOUSLY_COLORED" &&
      values.hairHistory !== "PREVIOUSLY_LIGHTENED") {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["تاريخ الشعر غير معروف؛ حددي ما إذا كان طبيعياً أو مصبوغاً أو مفتّحاً سابقاً قبل التوجيه."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      serviceDecisionStatus: "assessment_required",
      serviceDecisionReasonCodes: ["HAIR_HISTORY_UNKNOWN"],
      serviceDecisionNextStep: "استكملي تاريخ المعالجات الكيميائية للشعر قبل متابعة الخدمة.",
    };
  }

  const targetReflection = values.targetReflection === "NATURAL"
    ? "NATURAL"
    : /^\/[0-9]+$/.test(values.targetReflection) ? values.targetReflection as `/${string}` : null;
  const solverInput = targetReflection === null ? null : buildEmployeeDyeSolverInput({
    ...values,
    serviceType: "DYE",
    targetReflection,
  }, totalDyeGrams, availableCatalogCodes);
  const decision = decideShadowDyeLiftLowlightService({
    intent,
    solverInput,
    validateSolverInput: () => values.greyPercentage === null
      ? "GREY_PERCENTAGE_REQUIRED"
      : values.porosity === "UNKNOWN" ? "POROSITY_REQUIRED" : null,
  }, solver);

  if (decision.status === "assessment_required" || decision.status === "blocked" ||
      decision.status === "consultation_required") {
    const status: EmployeeInputStatus = decision.reasonCodes.includes("NOT_IN_CATALOG")
      ? "NOT IN CATALOG"
      : decision.status === "consultation_required"
        ? "NEEDS LIGHTENING ASSESSMENT"
        : "BLOCKED - NO VALID DERIVATION";
    return {
      status, formula: null, mixingRatio: null, oxidantGrams: null, oxidantVolume: null,
      processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: decision.status === "consultation_required"
        ? ["الصبغة لا ترفع صبغة سابقة.", decision.nextStep]
        : [decision.nextStep],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      serviceDecisionStatus: decision.status,
      serviceDecisionReasonCodes: [...decision.reasonCodes],
      serviceDecisionNextStep: decision.nextStep,
    };
  }

  if (decision.status !== "solver_routed") {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
      processingTimeMax: null, processingCheckpointMinutes: null,
      explanation: ["تعذر تحديد مسار الخدمة؛ يلزم استكمال التقييم."],
      approvedForFormulaExecution: false, developerGramsConfirmed: null,
      serviceDecisionStatus: "assessment_required",
      serviceDecisionReasonCodes: ["SERVICE_DECISION_UNRESOLVED"],
      serviceDecisionNextStep: "راجعي مدخلات الخدمة والتشخيص قبل المتابعة.",
    };
  }

  const solved = decision.solverResult;
  return {
    status: employeeStatus(solved, values),
    formula: solved.status === "selected" ? solved.components.map((component) => ({
      code: component.code, fraction: component.fraction, explanation: component.explanation,
      grams: component.gramsProvisional,
    })) : null,
    ...(solved.repigmentationStep === undefined ? {} : { repigmentationStep: solved.repigmentationStep }),
    ...(solved.totalProcessingMinutes === undefined ? {} : { totalProcessingMinutes: solved.totalProcessingMinutes }),
    mixingRatio: solved.mixingRatio,
    oxidantGrams: solved.oxidantGramsProvisional,
    oxidantVolume: solved.oxidantVolume,
    processingTimeMin: solved.processingTimeMin,
    processingTimeMax: solved.processingTimeMax,
    processingCheckpointMinutes: solved.processingCheckpointMinutes,
    ...(solved.stubbornGrey === undefined ? {} : { stubbornGrey: solved.stubbornGrey }),
    ...(solved.greyDistributionLevel === undefined ? {} : { greyDistributionLevel: solved.greyDistributionLevel }),
    explanation: solved.explanation,
    approvedForFormulaExecution: false,
    developerGramsConfirmed: null,
    ...(solved.blockingReason === undefined ? {} : { blockingReason: solved.blockingReason }),
    ...(solved.conditionWarning === undefined ? {} : { conditionWarning: solved.conditionWarning }),
    ...(solved.salonNote === undefined ? {} : { salonNote: solved.salonNote }),
    chemicalTrace: solved.chemicalTrace,
    serviceDecisionStatus: solved.status === "assessment_required" ? "assessment_required"
      : solved.status === "blocked" ? "blocked" : "solver_routed",
    serviceDecisionReasonCodes: [...solved.reasonCodes],
    serviceDecisionNextStep: solved.status === "selected" ? null : solved.explanation[0] ?? "يلزم تقييم قبل متابعة الخدمة.",
  };
}
