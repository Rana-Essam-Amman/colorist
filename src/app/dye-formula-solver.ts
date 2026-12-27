import { deriveChemicalBrain } from "../domain/formula/chemical-brain.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { catalogHasShade, catalogShadeLevel } from "./employee-input-catalog.js";
import { applyEmployeeDyeDeveloperSelection, employeeGreyDistributionLevel, type EmployeeDeveloperSelectionValues } from "./employee-dye-developer-selection.js";
import { applyDyeFormulaAdjustments, type DyeFormulaAdjustmentContext, type DyeFormulaAdjustmentResult, type DyeFormulaChemicalTrace } from "./dye-formula-adjustments.js";
import { evaluateDyeFormulaGates, type DyeFormulaGateInput } from "./dye-formula-gates.js";

export type DyeFormulaSolverStatus = "selected" | "assessment_required" | "blocked";
export interface DyeFormulaSolverInput extends DyeFormulaGateInput {
  totalDyeGrams: number | null | undefined;
}
export interface DyeFormulaSolverComponent {
  code: string;
  percent: number;
  fraction: { numerator: number; denominator: number };
  explanation: string;
  gramsProvisional: number | null;
}
export interface DyeFormulaSolverResult {
  status: DyeFormulaSolverStatus;
  components: DyeFormulaSolverComponent[];
  totalDyeGramsProvisional: number | null;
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
  employeeStatus: DyeFormulaAdjustmentResult["status"];
}
const catalogEntriesByCode = new Map(modaStylingCatalog.entries.map((entry) => [entry.code, entry]));

function supportsOrdinaryModaOneToOne(code: string): boolean {
  const entry = catalogEntriesByCode.get(code);
  const levelMatch = /^(\d{1,2})(?:\/|$)/.exec(code);
  const level = levelMatch ? Number(levelMatch[1]) : null;
  return code !== "0/0" && level !== 12 && entry?.entryType === "shade" && entry.family !== "Chroma";
}

function employeeStatusForReason(reason: string): DyeFormulaAdjustmentResult["status"] {
  switch (reason) {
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

function presentSolverBase(
  result: ReturnType<typeof deriveChemicalBrain>,
  requestedSuffix: string,
  totalWeight: number | null,
): DyeFormulaAdjustmentResult {
  const chemicalTrace = result.trace.map(({ rule, detail }) => ({ rule, detail }));
  const blocked = (status: DyeFormulaAdjustmentResult["status"], explanation: string[]): DyeFormulaAdjustmentResult => ({
    status, formula: null, mixingRatio: null, oxidantGrams: null, oxidantVolume: null,
    processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation, approvedForFormulaExecution: false, chemicalTrace,
  });
  if (result.trace.some((item) => item.rule === "GREY_STRATEGY_REQUIRED")) {
    return blocked("BLOCKED - NO VALID DERIVATION", ["اختاري تغطية كاملة أو دمج الشيب قبل الخلطة."]);
  }
  if (!result.formula) return blocked(result.status, result.explanation);
  if (result.formula.some((component) => {
    const slash = component.code.indexOf("/");
    const suffix = slash === -1 ? "" : component.code.slice(slash);
    return suffix !== requestedSuffix && suffix !== "" && suffix !== "/00";
  })) {
    return blocked("BLOCKED - NO VALID DERIVATION", [
      "المحرك الحالي لم يشتق الانعكاس الذي اخترتِه. لا يمكن عرض مكونات بدرجة انعكاس مختلفة على أنها خلطة صحيحة.",
      "يلزم تطوير واعتماد دعم مزج الانعكاسات قبل عرض هذه التركيبة.",
    ]);
  }
  if (!result.formula.every((component) => catalogHasShade(component.code))) {
    return blocked("NOT IN CATALOG", ["يوجد مكوّن ناتج غير موجود في كتالوج Moda&Styling."]);
  }
  const fractionTotal = result.formula.reduce((sum, component) =>
    sum + component.fraction.numerator / component.fraction.denominator, 0);
  if (Math.abs(fractionTotal - 1) > 0.000001) {
    return blocked("BLOCKED - NO VALID DERIVATION", [
      "مجموع كسور المكونات لا يساوي الوزن الكلي؛ لن يتم تحويلها إلى غرامات.",
    ]);
  }
  const ordinaryOnly = result.formula.every((component) => supportsOrdinaryModaOneToOne(component.code));
  const validWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  return {
    status: result.status,
    formula: result.formula.map((component) => ({
      ...component,
      grams: validWeight ? totalWeight * component.fraction.numerator / component.fraction.denominator : null,
    })),
    mixingRatio: ordinaryOnly && validWeight ? "1:1" : null,
    oxidantGrams: ordinaryOnly && validWeight ? totalWeight : null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: result.explanation,
    approvedForFormulaExecution: false, chemicalTrace,
  };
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
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    stubbornGrey: !includeGreyMetadata || input === undefined || input.stubbornGrey === undefined
      ? undefined : input.stubbornGrey,
    greyDistributionLevel: !includeGreyMetadata || input === undefined ? undefined : employeeGreyDistributionLevel({
      serviceType: "DYE",
      hairHistory: input.hairHistory,
      greyPercentage: input.greyPercentage,
      ...(input.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: input.greyCoverageStrategy }),
      ...(input.stubbornGrey === undefined ? {} : { stubbornGrey: input.stubbornGrey }),
      porosity: input.porosity,
    }),
    explanation,
    salonNote: undefined,
    blockingReason,
    conditionWarning: undefined,
    reasonCodes: [...new Set(reasonCodes)],
    warningCodes: [...new Set(warningCodes)],
    chemicalTrace,
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
    employeeStatus: employeeStatusForReason(reason ?? ""),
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
  if (totalDyeGrams !== null && totalDyeGrams !== undefined &&
      (!Number.isFinite(totalDyeGrams) || totalDyeGrams <= 0)) {
    return closed("blocked", ["INVALID_DYE_GRAMS"], [], [], input);
  }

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
  const base = presentSolverBase(brain, suffix, totalDyeGrams);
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
  let developerSelectionCalls = 0;
  const adjusted = applyDyeFormulaAdjustments(
    base,
    context,
    catalogShadeLevel(input.currentHairColor),
    input.targetLevel,
    totalDyeGrams,
    true,
    (result) => {
      developerSelectionCalls += 1;
      return applyEmployeeDyeDeveloperSelection(
        result,
        selectionValues,
        catalogShadeLevel(input.currentHairColor),
        input.targetLevel,
        totalDyeGrams,
        false,
        developerSelectionCalls === 2,
      );
    },
    false,
  );
  const status = solverStatus(adjusted);
  const components = status === "selected" && adjusted.formula
    ? adjusted.formula.map((part) => ({
        code: part.code,
        percent: part.fraction.numerator / part.fraction.denominator * 100,
        fraction: part.fraction,
        explanation: part.explanation,
        gramsProvisional: part.grams,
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
    totalDyeGramsProvisional: status === "selected" && totalDyeGrams !== null && totalDyeGrams !== undefined ? totalDyeGrams : null,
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
    employeeStatus: adjusted.status,
  };
}
