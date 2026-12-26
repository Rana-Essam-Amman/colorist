import { deriveChemicalBrain } from "../domain/formula/chemical-brain.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import { presentEmployeeInputResult } from "./employee-input-result.js";
import { catalogShadeLevel } from "./employee-input-catalog.js";
import { applyEmployeeDyeDeveloperSelection, employeeGreyDistributionLevel, type EmployeeDeveloperSelectionValues } from "./employee-dye-developer-selection.js";
import { applyDyeFormulaAdjustments, type DyeFormulaAdjustmentContext, type DyeFormulaAdjustmentResult, type DyeFormulaChemicalTrace } from "./dye-formula-adjustments.js";
import { evaluateDyeFormulaGates, type DyeFormulaGateInput } from "./dye-formula-gates.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";
export interface DyeFormulaSolverInput extends DyeFormulaGateInput {
  totalDyeGrams: number | null | undefined;
}
export interface DyeFormulaSolverComponent { code: string; percent: number; gramsProvisional: number; }
export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
  formula: DyeFormulaAdjustmentResult["formula"];
  employeeStatus: DyeFormulaAdjustmentResult["status"];
  repigmentationStep: DyeFormulaAdjustmentResult["repigmentationStep"];
  totalProcessingMinutes: DyeFormulaAdjustmentResult["totalProcessingMinutes"];
  mixingRatio: DyeFormulaAdjustmentResult["mixingRatio"];
  oxidantGramsProvisional: DyeFormulaAdjustmentResult["oxidantGrams"];
  oxidantVolume: DyeFormulaAdjustmentResult["oxidantVolume"];
  processingTimeMin: DyeFormulaAdjustmentResult["processingTimeMin"];
  processingTimeMax: DyeFormulaAdjustmentResult["processingTimeMax"];
  processingCheckpointMinutes: DyeFormulaAdjustmentResult["processingCheckpointMinutes"];
  stubbornGrey: DyeFormulaAdjustmentResult["stubbornGrey"];
  greyDistributionLevel: DyeFormulaAdjustmentResult["greyDistributionLevel"];
  explanation: DyeFormulaAdjustmentResult["explanation"];
  salonNote: DyeFormulaAdjustmentResult["salonNote"];
  blockingReason: DyeFormulaAdjustmentResult["blockingReason"];
  conditionWarning: DyeFormulaAdjustmentResult["conditionWarning"];
  reasonCodes: string[];
  warningCodes: string[];
  chemicalTrace: DyeFormulaChemicalTrace;
  developerGramsConfirmed: null;
  approvedForFormulaExecution: false;
}
function employeeStatusForClosedReason(reason: string | undefined): DyeFormulaAdjustmentResult["status"] {
  if (reason === "REPIGMENTATION_REQUIRED") return "NEEDS REPIGMENTATION ASSESSMENT";
  if (reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
      reason === "PREVIOUS_COLOR_CANNOT_BE_LIFTED" ||
      reason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ||
      reason === "LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE") return "NEEDS LIGHTENING ASSESSMENT";
  if (reason === "NEEDS_HIGH_LIFT_ASSESSMENT") return "NEEDS_HIGH_LIFT_ASSESSMENT";
  if (reason === "HAIR_CONDITION_REQUIRES_ASSESSMENT" ||
      reason === "HAIR_CONDITION_ASSESSMENT_REQUIRED" ||
      reason === "CONDITION_ASSESSMENT_REQUIRED") return "NEEDS_CONDITION_ASSESSMENT";
  if (reason === "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED") return "NEEDS_POST_REMOVAL_ASSESSMENT";
  if (reason === "CORRECTOR_ASSESSMENT_REQUIRED") return "NEEDS_CORRECTOR_ASSESSMENT";
  if (reason === "ZERO_ZERO_ASSESSMENT_REQUIRED") return "يلزم تقييم قبل استعمال 0/0";
  if (reason === "NOT_IN_CATALOG") return "NOT IN CATALOG";
  return "BLOCKED - NO VALID DERIVATION";
}

function closed(
  status: "assessment_required" | "blocked",
  reasonCodes: string[],
  warningCodes: string[] = [],
  chemicalTrace: DyeFormulaChemicalTrace = [],
  input?: DyeFormulaSolverInput,
): DyeFormulaSolverResult {
  const reason = reasonCodes[0];
  const targetCode = input === undefined ? "" :
    `${input.targetLevel}${input.targetReflection === "NATURAL" ? "" : input.targetReflection}`;
  const invalidTargetLevel = input !== undefined &&
    (!Number.isFinite(input.targetLevel) ||
      (Number.isInteger(input.targetLevel)
        ? input.targetLevel < 1 || (input.targetLevel > 10 && input.targetLevel !== 12)
        : !Number.isInteger(input.targetLevel * 4) || input.targetLevel <= 1 || input.targetLevel >= 10));
  const explanation = reason === "INVALID_DYE_GRAMS"
    ? ["أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط."]
    : reason === "NO_VALID_DERIVATION" && input !== undefined && !input.hairHistory
      ? ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."]
      : reason === "NO_VALID_DERIVATION" && input !== undefined &&
          input.greyPercentage !== null && input.greyPercentage > 0 && input.greyCoverageStrategy == null
        ? ["اختاري تغطية كاملة أو دمج الشيب قبل الخلطة."]
        : reason === "NO_VALID_DERIVATION" && input?.greyPercentage === null
          ? ["نسبة الشيب غير معروفة؛ أكملي التشخيص قبل اشتقاق الصبغة."]
          : reason === "NO_VALID_DERIVATION" && invalidTargetLevel
            ? ["اختاري مستوى صحيحاً من 1 إلى 12 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."]
            : reason === "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"
              ? ["تمت إزالة اللون أو تغيير الحالة الكيميائية؛ افحصي خصلة الاختبار وأعيدي تشخيص المستوى والحالة قبل اشتقاق صبغة جديدة."]
              : reason === "NEEDS_HIGH_LIFT_ASSESSMENT"
                ? input?.targetLevel === 12 && input.greyPercentage !== 0
                  ? ["مستوى 12 في هذا المسار يتطلب شيب 0%؛ يلزم تقييم تفتيح قبل أي تركيبة."]
                  : input?.targetLevel === 12 && input.porosity === "HIGH"
                    ? ["المسامية العالية محجوبة في مسار مستوى 12 وتحتاج تقييم تفتيح."]
                    : input?.targetLevel === 12 && input.porosity !== "LOW" && input.porosity !== "NORMAL"
                      ? ["اختيار المسامية غير مؤهل لمسار مستوى 12؛ يلزم تقييم تفتيح."]
                      : ["المستوى الحالي خارج نطاق تقييم الهاي لفت الداخلي لهذا المسار؛ يلزم تقييم تفتيح."]
                : reason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS"
                  ? ["التفتيح المطلوب أكثر من 3 درجات، خارج قدرة الدرجات العادية في هذا المسار."]
                  : reason === "NOT_IN_CATALOG"
                    ? input?.targetLevel === 12
                      ? [`انعكاس مستوى 12 غير مؤهل في كتالوج Ultra Blondes: ${targetCode}.`]
                      : input !== undefined && !Number.isInteger(input.targetLevel)
                        ? [`أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${Math.floor(input.targetLevel)}${input.targetReflection === "NATURAL" ? "" : input.targetReflection} و${Math.floor(input.targetLevel) + 1}${input.targetReflection === "NATURAL" ? "" : input.targetReflection}.`]
                        : [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`]
                  : reason === "REPIGMENTATION_REQUIRED"
                    ? ["النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة."]
                    : reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
                      ? ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."]
                      : reason === "HAIR_CONDITION_REQUIRES_ASSESSMENT"
                        ? input?.hairCondition === "ELASTIC_OR_BREAKING"
                          ? ["وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة."]
                          : input?.targetLevel === 12 && input.hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
                            ? ["شعر جاف أو متضرر شوي ما بنفع لمستوى 12. وقفي وراجعي المسؤولة."]
                            : input?.targetLevel === 12 && input.hairCondition === "CLEARLY_DAMAGED"
                              ? ["وقفي، الشعر تالف بوضوح ويحتاج تقييم حالة قبل أي تفتيح."]
                              : ["وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح."]
                        : [];
  const blockingReason: DyeFormulaAdjustmentResult["blockingReason"] =
    reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
    reason === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ||
    reason === "HAIR_CONDITION_REQUIRES_ASSESSMENT" ||
    reason === "UNAVAILABLE_OXIDANT_VOLUME" ||
    reason === "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"
      ? reason
      : undefined;
  const includeGreyMetadata = input !== undefined &&
    input.targetLevel !== 12 && input.colourRemovalAssessmentPending !== true;
  let employeeStatus = employeeStatusForClosedReason(reason);
  let finalChemicalTrace = chemicalTrace;
  const needsEmployeePreflightTrace = input !== undefined &&
    (reason === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" ||
      (reason === "NO_VALID_DERIVATION" &&
        (!input.hairHistory || (input.greyPercentage !== null && input.greyPercentage > 0 && input.greyCoverageStrategy == null))));
  if (input !== undefined && needsEmployeePreflightTrace) {
    const traced = applyEmployeeDyeDeveloperSelection({
      status: employeeStatus,
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      oxidantVolume: null,
      processingTimeMin: null,
      processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation,
      ...(blockingReason ? { blockingReason } : {}),
      approvedForFormulaExecution: false,
    }, {
      serviceType: "DYE",
      hairHistory: input.hairHistory,
      greyPercentage: input.greyPercentage,
      ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
      stubbornGrey: input.stubbornGrey === true,
      porosity: input.porosity,
      ...(input.hairCondition === undefined ? {} : { hairCondition: input.hairCondition }),
    }, catalogShadeLevel(input.currentHairColor), input.targetLevel, input.totalDyeGrams ?? null, true, true);
    employeeStatus = traced.status;
    finalChemicalTrace = traced.chemicalTrace ?? chemicalTrace;
  }
  return {
    status,
    components: [],
    totalDyeGramsProvisional: null,
    formula: null,
    employeeStatus,
    repigmentationStep: undefined,
    totalProcessingMinutes: undefined,
    mixingRatio: null,
    oxidantGramsProvisional: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    stubbornGrey: !includeGreyMetadata || input === undefined ? undefined : input.stubbornGrey === true,
    greyDistributionLevel: !includeGreyMetadata || input === undefined ? undefined : employeeGreyDistributionLevel({
      serviceType: "DYE",
      hairHistory: input.hairHistory,
      greyPercentage: input.greyPercentage,
      ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
      stubbornGrey: input.stubbornGrey === true,
      porosity: input.porosity,
    }) ?? 0,
    explanation,
    salonNote: undefined,
    blockingReason,
    conditionWarning: undefined,
    reasonCodes: [...new Set(reasonCodes)],
    warningCodes: [...new Set(warningCodes)],
    chemicalTrace: finalChemicalTrace,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

function solverStatus(result: DyeFormulaAdjustmentResult): DyeFormulaSolverStatus {
  if (result.status === "DIRECT_MATCH" || result.status === "DERIVED_FRACTIONAL_LEVEL" || result.status === "READY_WITH_REPIGMENTATION_PLAN") return "selected";
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT" ||
      result.status === "NEEDS LIGHTENING ASSESSMENT" ||
      result.status === "NEEDS_HIGH_LIFT_ASSESSMENT" ||
      result.status === "NEEDS_CORRECTOR_ASSESSMENT" ||
      result.status === "يلزم تقييم قبل استعمال 0/0" ||
      result.status === "NEEDS_CONDITION_ASSESSMENT" ||
      result.status === "NEEDS_POST_REMOVAL_ASSESSMENT") return "assessment_required";
  return "blocked";
}

function solverReasonCodes(result: DyeFormulaAdjustmentResult): string[] {
  if (result.blockingReason) return [result.blockingReason];
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT") return ["REPIGMENTATION_REQUIRED"];
  if (result.status === "NEEDS_CORRECTOR_ASSESSMENT") return ["CORRECTOR_ASSESSMENT_REQUIRED"];
  if (result.status === "يلزم تقييم قبل استعمال 0/0") return ["ZERO_ZERO_ASSESSMENT_REQUIRED"];
  if (result.status === "NEEDS_POST_REMOVAL_ASSESSMENT") return ["COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"];
  if (result.status === "NEEDS_CONDITION_ASSESSMENT") return ["CONDITION_ASSESSMENT_REQUIRED"];
  if (result.status === "NOT IN CATALOG") return ["NOT_IN_CATALOG"];
  if (result.status === "BLOCKED - NO VALID DERIVATION") return ["NO_VALID_DERIVATION"];
  if (result.status === "DIRECT_MATCH" || result.status === "DERIVED_FRACTIONAL_LEVEL") return [];
  return [result.status];
}

function solverWarningCodes(result: DyeFormulaAdjustmentResult): string[] {
  return [
    ...(result.chemicalTrace?.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : []),
    ...(result.conditionWarning ? ["HAIR_CONDITION_WARNING"] : []),
  ];
}

/** Independent DYE formula derivation. Employee presentation and trace remain outside this boundary. */
export function solveDyeFormula(input: DyeFormulaSolverInput): DyeFormulaSolverResult {
  const totalDyeGrams = input.totalDyeGrams ?? null;
  if (input.totalDyeGrams === undefined ||
      (input.totalDyeGrams !== null && (!Number.isFinite(input.totalDyeGrams) || input.totalDyeGrams <= 0))) {
    return closed("blocked", ["INVALID_DYE_GRAMS"], [], [], input);
  }

  const gates = evaluateDyeFormulaGates(input);
  if (gates.status !== "continue") return closed(gates.status, gates.reasonCodes, gates.warningCodes, [], input);

  const suffix = input.targetReflection === "NATURAL" ? "" : input.targetReflection;
  const targetColor = `${input.targetLevel}${suffix}`;
  if (input.targetLevel === 12) {
    const formula: DyeFormulaAdjustmentResult["formula"] = [{
      code: targetColor,
      fraction: { numerator: 1, denominator: 1 },
      grams: totalDyeGrams,
      explanation: "مكوّن واحد من كود Ultra Blondes المختار.",
    }];
    return {
      status: "selected",
      employeeStatus: "DIRECT_MATCH",
      components: [{ code: targetColor, percent: 100, gramsProvisional: totalDyeGrams ?? 0 }],
      totalDyeGramsProvisional: totalDyeGrams,
      formula,
      repigmentationStep: undefined,
      totalProcessingMinutes: undefined,
      mixingRatio: "1:2",
      oxidantGramsProvisional: totalDyeGrams === null ? null : totalDyeGrams * 2,
      oxidantVolume: 40,
      processingTimeMin: 45,
      processingTimeMax: 60,
      processingCheckpointMinutes: 45,
      stubbornGrey: undefined,
      greyDistributionLevel: undefined,
      explanation: [
        "بروتوكول الخلط والأكسجين والوقت: OFFICIAL_ELGON_CATALOG.",
        "قواعد الأهلية: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS.",
      ],
      salonNote: undefined,
      blockingReason: undefined,
      conditionWarning: undefined,
      reasonCodes: [],
      warningCodes: [],
      chemicalTrace: [],
      developerGramsConfirmed: null,
      approvedForFormulaExecution: false,
    };
  }
  const brain = deriveChemicalBrain({
    currentHairColor: input.currentHairColor,
    targetColor,
    greyPercentage: input.greyPercentage ?? 0,
    porosity: input.porosity,
    ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
    stubbornGrey: input.stubbornGrey === true,
  });
  const base = presentEmployeeInputResult(brain, suffix, totalDyeGrams);
  const context: DyeFormulaAdjustmentContext = {
    serviceType: "DYE",
    hairHistory: input.hairHistory,
    currentShadeCode: input.currentHairColor,
    targetLevel: String(input.targetLevel),
    targetReflection: input.targetReflection,
    greyPercentage: input.greyPercentage,
    porosity: input.porosity,
    hairCondition: input.hairCondition,
    correctorReinforcement: input.correctorReinforcement,
    unwantedReflection: input.unwantedReflection,
    unwantedReflectionSeverity: input.unwantedReflectionSeverity,
    stubbornGrey: input.stubbornGrey,
    greyCoverageStrategy: input.greyCoverageStrategy ?? undefined,
    zeroZeroUse: input.zeroZeroUse,
  };
  const selectionValues: EmployeeDeveloperSelectionValues = {
    serviceType: "DYE",
    hairHistory: input.hairHistory,
    greyPercentage: input.greyPercentage,
    greyCoverageStrategy: input.greyCoverageStrategy ?? undefined,
    ...(input.stubbornGrey === undefined ? {} : { stubbornGrey: input.stubbornGrey }),
    porosity: input.porosity,
    ...(input.hairCondition === undefined ? {} : { hairCondition: input.hairCondition }),
  };
  const adjusted = applyDyeFormulaAdjustments(
    base,
    context,
    catalogShadeLevel(input.currentHairColor),
    input.targetLevel,
    totalDyeGrams,
    true,
    (result) => applyEmployeeDyeDeveloperSelection(
      result,
      selectionValues,
      catalogShadeLevel(input.currentHairColor),
      input.targetLevel,
      totalDyeGrams,
      false,
      true,
    ),
    false,
  );
  const status = solverStatus(adjusted);
  const components = status === "selected" && adjusted.formula
    ? adjusted.formula.map((part) => ({
        code: part.code,
        percent: part.fraction.numerator / part.fraction.denominator * 100,
        gramsProvisional: part.grams ?? 0,
      }))
    : [];
  const total = components.reduce((sum, part) => sum + (part.gramsProvisional ?? 0), 0);
  if (status === "selected" && totalDyeGrams !== null && Math.abs(total - totalDyeGrams) > 0.000001) {
    return closed("blocked", ["DYE_COMPONENT_TOTAL_MISMATCH"], [], adjusted.chemicalTrace ?? [], input);
  }
  return {
    status,
    components,
    totalDyeGramsProvisional: status === "selected" ? totalDyeGrams : null,
    formula: adjusted.formula,
    employeeStatus: adjusted.status,
    repigmentationStep: adjusted.repigmentationStep,
    totalProcessingMinutes: adjusted.totalProcessingMinutes,
    mixingRatio: adjusted.mixingRatio,
    oxidantGramsProvisional: adjusted.oxidantGrams,
    oxidantVolume: adjusted.oxidantVolume,
    processingTimeMin: adjusted.processingTimeMin,
    processingTimeMax: adjusted.processingTimeMax,
    processingCheckpointMinutes: adjusted.processingCheckpointMinutes,
    stubbornGrey: input.targetLevel === 12 ? undefined : adjusted.stubbornGrey,
    greyDistributionLevel: input.targetLevel === 12 ? undefined : adjusted.greyDistributionLevel,
    explanation: adjusted.explanation,
    salonNote: adjusted.salonNote,
    blockingReason: adjusted.blockingReason,
    conditionWarning: adjusted.conditionWarning,
    reasonCodes: solverReasonCodes(adjusted),
    warningCodes: solverWarningCodes(adjusted),
    chemicalTrace: adjusted.chemicalTrace ?? [],
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}
