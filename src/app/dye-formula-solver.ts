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
export interface DyeFormulaSolverComponent { code: string; fraction: { numerator: number; denominator: number }; explanation: string; percent: number; gramsProvisional: number | null; }
export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
  repigmentationStep: DyeFormulaAdjustmentResult["repigmentationStep"];
  totalProcessingMinutes: DyeFormulaAdjustmentResult["totalProcessingMinutes"];
  mixingRatio: DyeFormulaAdjustmentResult["mixingRatio"];
  oxidantGramsProvisional: DyeFormulaAdjustmentResult["oxidantGrams"];
  oxidantVolume: DyeFormulaAdjustmentResult["oxidantVolume"];
  developerRatio: number | null;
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
                ? ["المستوى الحالي خارج نطاق تقييم الهاي لفت الداخلي لهذا المسار؛ يلزم تقييم تفتيح."]
                : reason === "NOT_IN_CATALOG"
                  ? [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`]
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
  return {
    status,
    components: [],
    totalDyeGramsProvisional: null,
    repigmentationStep: undefined,
    totalProcessingMinutes: undefined,
    mixingRatio: null,
    oxidantGramsProvisional: null,
    oxidantVolume: null,
    developerRatio: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    stubbornGrey: !includeGreyMetadata || input === undefined ? undefined : input.stubbornGrey,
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
    chemicalTrace,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
  };
}

function solverStatus(result: DyeFormulaAdjustmentResult): DyeFormulaSolverStatus {
  if (result.status === "DIRECT_MATCH" || result.status === "DERIVED_FRACTIONAL_LEVEL") return "selected";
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

function finalDeveloperRatio(chemicalTrace: DyeFormulaChemicalTrace | undefined): number | null {
  if (chemicalTrace === undefined) return null;
  for (let index = chemicalTrace.length - 1; index >= 0; index -= 1) {
    const entry = chemicalTrace[index];
    if (entry?.rule !== "DEVELOPER_RATIO") continue;
    if (entry.detail === "NONE") return null;
    const ratio = Number(entry.detail);
    return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
  }
  return null;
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
  const totalDyeGrams = input.totalDyeGrams;
  if (totalDyeGrams !== null && totalDyeGrams !== undefined &&
      (!Number.isFinite(totalDyeGrams) || totalDyeGrams <= 0)) {
    return closed("blocked", ["INVALID_DYE_GRAMS"], [], [], input);
  }
  // Use a normalized 100-part fraction basis only inside derivation; never expose it as dye grams.
  const formulaFractionBasis = totalDyeGrams ?? 100;

  const gates = evaluateDyeFormulaGates(input);
  if (gates.status !== "continue") return closed(gates.status, gates.reasonCodes, gates.warningCodes, [], input);

  const suffix = input.targetReflection === "NATURAL" ? "" : input.targetReflection;
  const targetColor = `${input.targetLevel}${suffix}`;
  const brain = deriveChemicalBrain({
    currentHairColor: input.currentHairColor,
    targetColor,
    greyPercentage: input.greyPercentage ?? 0,
    porosity: input.porosity,
    ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
    stubbornGrey: input.stubbornGrey === true,
  });
  const base = presentEmployeeInputResult(brain, suffix, formulaFractionBasis);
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
  let developerRatio: number | null = null;
  const adjusted = applyDyeFormulaAdjustments(
    base,
    context,
    catalogShadeLevel(input.currentHairColor),
    input.targetLevel,
    formulaFractionBasis,
    true,
    (result) => {
      const selected = applyEmployeeDyeDeveloperSelection(
        result,
        selectionValues,
        catalogShadeLevel(input.currentHairColor),
        input.targetLevel,
        formulaFractionBasis,
        false,
        true,
      );
      developerRatio = finalDeveloperRatio(selected.chemicalTrace);
      return { ...selected, chemicalTrace: result.chemicalTrace ?? [] };
    },
    false,
  );
  const status = solverStatus(adjusted);
  const components = status === "selected" && adjusted.formula
    ? adjusted.formula.map((part) => ({
        code: part.code,
        fraction: part.fraction,
        explanation: part.explanation,
        percent: part.fraction.numerator / part.fraction.denominator * 100,
        gramsProvisional: totalDyeGrams === null || totalDyeGrams === undefined
          ? null
          : part.grams ?? totalDyeGrams * part.fraction.numerator / part.fraction.denominator,
      }))
    : [];
  const total = components.reduce((sum, part) => sum + (part.gramsProvisional ?? 0), 0);
  if (status === "selected" && totalDyeGrams !== null && totalDyeGrams !== undefined &&
      Math.abs(total - totalDyeGrams) > 0.000001) {
    return closed("blocked", ["DYE_COMPONENT_TOTAL_MISMATCH"], [], adjusted.chemicalTrace ?? [], input);
  }
  return {
    status,
    components,
    totalDyeGramsProvisional: status === "selected" && totalDyeGrams !== null && totalDyeGrams !== undefined
      ? totalDyeGrams : null,
    repigmentationStep: adjusted.repigmentationStep,
    totalProcessingMinutes: adjusted.totalProcessingMinutes,
    mixingRatio: adjusted.mixingRatio ?? (status === "selected" && totalDyeGrams == null &&
      adjusted.formula?.every((part) => part.code !== "0/0" && catalogShadeLevel(part.code) !== 12)
      ? "1:1" : null),
    oxidantGramsProvisional: totalDyeGrams == null ? null : adjusted.oxidantGrams,
    oxidantVolume: adjusted.oxidantVolume,
    developerRatio,
    processingTimeMin: adjusted.processingTimeMin,
    processingTimeMax: adjusted.processingTimeMax,
    processingCheckpointMinutes: adjusted.processingCheckpointMinutes,
    stubbornGrey: input.targetLevel === 12 || input.stubbornGrey === undefined
      ? undefined : adjusted.stubbornGrey,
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
