import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { catalogHasCorrector, catalogShadeLevel } from "./employee-input-catalog.js";
import {
  anticipatedCorrectorDose,
  anticipatedCorrectorPlan,
  diagnosedNeutralizationPolicy,
  intensifyCorrectorDose,
  type UnwantedReflection,
} from "../domain/formula/corrector-policy.js";

import type { ChemicalBrainComponent } from "../domain/formula/chemical-brain.js";
import { employeeGreyDistributionLevel } from "./employee-dye-developer-selection.js";

export type DyeFormulaAdjustmentStatus =
  | "DERIVED_FRACTIONAL_LEVEL"
  | "DIRECT_MATCH"
  | "READY_WITH_REPIGMENTATION_PLAN"
  | "NEEDS REPIGMENTATION ASSESSMENT"
  | "NEEDS LIGHTENING ASSESSMENT"
  | "NEEDS_HIGH_LIFT_ASSESSMENT"
  | "NEEDS_TONER_ASSESSMENT"
  | "NEEDS_CHROMA_ASSESSMENT"
  | "NEEDS_CORRECTOR_ASSESSMENT"
  | "يلزم تقييم قبل استعمال 0/0"
  | "NEEDS_CONDITION_ASSESSMENT"
  | "NEEDS_POST_REMOVAL_ASSESSMENT"
  | "NOT IN CATALOG"
  | "BLOCKED - NO VALID DERIVATION";

export interface DyeFormulaAdjustmentRepigmentationStep {
  formula: Array<ChemicalBrainComponent & { grams: number | null }>;
  mixingRatio: "1:1";
  oxidantGrams: number;
  oxidantVolume: 10;
  processingTimeMin: 20;
  processingTimeMax: 20;
  processingCheckpointMinutes: 20;
}

export type DyeFormulaChemicalTrace = Array<{ rule: string; detail: string }>;

export interface DyeFormulaAdjustmentResult {
  status: DyeFormulaAdjustmentStatus;
  repigmentationStep?: DyeFormulaAdjustmentRepigmentationStep;
  totalProcessingMinutes?: number;
  formula: Array<ChemicalBrainComponent & { grams: number | null }> | null;
  mixingRatio: "1:1" | "1:2" | null;
  oxidantGrams: number | null;
  oxidantVolume: 10 | 20 | 30 | 40 | null;
  processingTimeMin: number | null;
  processingTimeMax: number | null;
  processingCheckpointMinutes: number | null;
  stubbornGrey?: boolean;
  greyDistributionLevel?: 0 | 1 | 2;
  explanation: string[];
  approvedForFormulaExecution: false;
  blockingReason?: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT" | "UNAVAILABLE_OXIDANT_VOLUME" | "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED";
  conditionWarning?: string;
  salonNote?: string;
  chemicalTrace?: DyeFormulaChemicalTrace;
}

export type DyeFormulaAdjustmentHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type DyeFormulaAdjustmentZeroZeroUse = "NONE" | "LIGHT_DILUTION" | "STRONG_DILUTION" | "RESISTANT_GREY" | "LIGHTENING_ENHANCEMENT";
export type DyeFormulaAdjustmentReinforcement = "NONE" | "LIGHT" | "STRONG";
export interface DyeFormulaAdjustmentContext {
  serviceType?: string | undefined;
  hairHistory: "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number | null;
  porosity: "LOW" | "NORMAL" | "HIGH" | "UNKNOWN";
  hairCondition?: DyeFormulaAdjustmentHairCondition | undefined;
  correctorReinforcement?: DyeFormulaAdjustmentReinforcement | undefined;
  unwantedReflection?: UnwantedReflection | undefined;
  unwantedReflectionSeverity?: "LIGHT" | "MEDIUM" | "STRONG" | undefined;
  stubbornGrey?: boolean | undefined;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined;
  zeroZeroUse?: DyeFormulaAdjustmentZeroZeroUse | undefined;
}

function greatestCommonDivisor(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) [a, b] = [b, a % b];
  return a || 1;
}

function ratioFraction(partGrams: number, totalGrams: number): { numerator: number; denominator: number } {
  const numerator = Math.round(partGrams * 1_000_000);
  const denominator = Math.round(totalGrams * 1_000_000);
  const divisor = greatestCommonDivisor(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function reduceFraction(value: { numerator: number; denominator: number }): { numerator: number; denominator: number } {
  const divisor = greatestCommonDivisor(value.numerator, value.denominator);
  return { numerator: value.numerator / divisor, denominator: value.denominator / divisor };
}

function addHairConditionWarning(result: DyeFormulaAdjustmentResult, hairCondition: DyeFormulaAdjustmentHairCondition): DyeFormulaAdjustmentResult {
  if (!result.formula || hairCondition === "HEALTHY") return result;
  const conditionWarning = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
    ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
    : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.";
  return { ...result, conditionWarning };
}

function correctorReinforcementAssessment(
  message: string,
  chemicalTrace?: DyeFormulaAdjustmentResult["chemicalTrace"],
): DyeFormulaAdjustmentResult {
  return {
    ...(chemicalTrace ? { chemicalTrace } : {}),
    status: "NEEDS_CORRECTOR_ASSESSMENT",
    formula: null,
    mixingRatio: null,
    oxidantGrams: null,
    oxidantVolume: null,
    processingTimeMin: null,
    processingTimeMax: null,
    processingCheckpointMinutes: null,
    explanation: [message],
    approvedForFormulaExecution: false,
  };
}

function hasSelectedCorrectorReinforcement(values: DyeFormulaAdjustmentContext): boolean {
  return values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG";
}

function selectedCorrectorCode(targetReflection: string): string | null {
  if (targetReflection === "NATURAL" || targetReflection === "/3" || targetReflection.startsWith("/3") ||
      targetReflection.startsWith("/8")) return null;
  if (targetReflection.startsWith("/17")) return "VIOLET";
  if (targetReflection.startsWith("/1")) return "BLUE";
  if (targetReflection.startsWith("/2") || targetReflection.startsWith("/7")) return "VIOLET";
  if (targetReflection.startsWith("/4")) return "ORANGE";
  if (targetReflection.startsWith("/5") || targetReflection.startsWith("/6")) return "RED";
  if (targetReflection.startsWith("/9")) return "ANTI-RED";
  return null;
}

function applySelectedCorrectorReinforcement(
  result: DyeFormulaAdjustmentResult,
  values: DyeFormulaAdjustmentContext,
  targetLevel: number,
  totalWeight: number | null,
  hairCondition: DyeFormulaAdjustmentHairCondition,
  anticipatedComponents: Array<{ code: string; grams: number }> = [],
): DyeFormulaAdjustmentResult {
  const reinforcement = values.correctorReinforcement;
  if (reinforcement !== "LIGHT" && reinforcement !== "STRONG") return result;
  const code = selectedCorrectorCode(values.targetReflection);
  if (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") return result;
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return result;
  if (values.greyPercentage !== 0) {
    return correctorReinforcementAssessment("تقوية الانعكاس مع الشيب ممكن تضعف التغطية؛ يلزم تقييم مصحح.");
  }
  if (!code) {
    return correctorReinforcementAssessment("ما في مصحح مناسب لتقوية هالانعكاس؛ يلزم تقييم مصحح.");
  }
  if (!catalogHasCorrector(code)) {
    return correctorReinforcementAssessment("ما في مصحح مناسب لتقوية هالانعكاس؛ يلزم تقييم مصحح.");
  }
  if (values.serviceType !== "DYE" ||
      !Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
    return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
  }
  if (result.repigmentationStep !== undefined || !result.formula ||
      result.mixingRatio !== "1:1" || result.oxidantGrams === null ||
      result.formula.some((part) => part.grams === null)) return result;
  const restrictedPorosity = values.porosity === "HIGH";
  const restrictedCondition = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED" || hairCondition === "CLEARLY_DAMAGED";
  if (reinforcement === "STRONG" && restrictedPorosity) {
    return correctorReinforcementAssessment("المسامية عالية؛ التقوية القوية محجوبة وتحتاج تقييم مصحح.");
  }
  if (reinforcement === "STRONG" && restrictedCondition) {
    return correctorReinforcementAssessment("حالة الشعر لا تتحمل التقوية القوية؛ يلزم تقييم مصحح.");
  }
  const dose = intensifyCorrectorDose({
    targetLevel, strength: reinforcement, weight: totalWeight,
    highPorosity: restrictedPorosity,
    dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
    code,
  });
  const roundedCorrectorGrams = Number((dose?.totalGrams ?? 0).toFixed(6));
  if (roundedCorrectorGrams <= 0 || roundedCorrectorGrams > totalWeight * 0.1) {
    return correctorReinforcementAssessment("ما قدرنا نحدد جرعة تقوية صالحة؛ يلزم تقييم مصحح.");
  }
  const finalCorrectors = anticipatedComponents.map((component) => ({ ...component }));
  const sameCodeIndex = finalCorrectors.findIndex((component) => component.code === code);
  if (sameCodeIndex >= 0) {
    const existing = finalCorrectors[sameCodeIndex];
    if (existing) finalCorrectors[sameCodeIndex] = { code, grams: Math.max(existing.grams, roundedCorrectorGrams) };
  } else {
    finalCorrectors.push({ code, grams: roundedCorrectorGrams });
  }
  const finalCorrectorTotal = Number(finalCorrectors.reduce((sum, component) => sum + component.grams, 0).toFixed(6));
  if (finalCorrectorTotal > totalWeight * 0.1) {
    const attemptedComponents = finalCorrectors.map((component) => `${component.code} ${component.grams}g`).join(" + ");
    const ceilingGrams = Number((totalWeight * 0.1).toFixed(6));
    return correctorReinforcementAssessment(
      "مجموع المصححات سيتجاوز 6غ لكل 60غ؛ التقوية محجوبة وتحتاج تقييم مصحح مع الحفاظ على خطة الرفع المتوقع.",
      [{ rule: "CORRECTOR_TOTAL_CEILING", detail: `${attemptedComponents} = ${finalCorrectorTotal}g; ceiling ${ceilingGrams}g` }],
    );
  }
  const targetGrams = Number((totalWeight - finalCorrectorTotal).toFixed(6));
  const originalFormula = result.formula.filter((part) =>
    part.code !== "BLUE" && part.code !== "VIOLET" && part.code !== "RED" &&
    part.code !== "ANTI-RED" && part.code !== "ORANGE" && part.code !== "0/0");
  const originalTotal = originalFormula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (targetGrams <= 0 || originalTotal <= 0) {
    return correctorReinforcementAssessment("ما قدرنا نحدد خلطة تقوية مناسبة؛ يلزم تقييم مصحح.");
  }
  const scaledGrams = originalFormula.map((part) =>
    Number(((part.grams ?? 0) * targetGrams / originalTotal).toFixed(6)));
  const scaledTotal = scaledGrams.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = Number((targetGrams - scaledTotal).toFixed(6));
  const largestComponentIndex = scaledGrams.reduce((largestIndex, grams, index, all) =>
    grams > (all[largestIndex] ?? 0) ? index : largestIndex, 0);
  const targetFormula = originalFormula.map((part, index) => {
    const grams = Number(((scaledGrams[index] ?? 0) +
      (index === largestComponentIndex ? roundingDifference : 0)).toFixed(6));
    return {
      ...part,
      fraction: ratioFraction(grams, totalWeight),
      grams,
    };
  });
  return {
    ...result,
    formula: [...targetFormula, ...finalCorrectors.map((component) => ({
      code: component.code,
      fraction: ratioFraction(component.grams, totalWeight),
      grams: component.grams,
      explanation: anticipatedComponents.some((anticipated) => anticipated.code === component.code)
        ? "مصحح من خطة الرفع المتوقع؛ اختيرت الجرعة الأكبر دون جمع."
        : "مكوّن تقوية الانعكاس.",
    }))],
    explanation: [...result.explanation, `قوّينا الانعكاس بـ${code}`],
    approvedForFormulaExecution: false,
  };
}

function unwantedReflectionAssessment(message: string): DyeFormulaAdjustmentResult {
  return { status: "NEEDS_CORRECTOR_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [message], approvedForFormulaExecution: false };
}

function catalogShadeFamily(code: string): string | null {
  return modaStylingCatalog.entries.find((entry) => entry.entryType === "shade" && entry.code === code)?.family ?? null;
}

function targetReflectionFamily(targetLevel: string, reflection: string, unwanted: Exclude<UnwantedReflection, "NONE" | "UNKNOWN">): "NEUTRALIZES" | "REINFORCES" | "OTHER" | "UNVERIFIED" {
  const numericLevel = Number(targetLevel);
  if (!Number.isFinite(numericLevel) || numericLevel <= 0) return "UNVERIFIED";
  const componentLevels = Number.isInteger(numericLevel)
    ? [numericLevel]
    : [Math.floor(numericLevel), Math.ceil(numericLevel)];
  const componentFamilies = componentLevels.map((level) => {
    if (reflection === "NATURAL") return catalogShadeFamily(String(level));
    const exactCode = `${level}${reflection}`;
    return catalogShadeFamily(exactCode);
  });
  const family = componentFamilies[0];
  if (!family || componentFamilies.some((componentFamily) => componentFamily !== family)) return "UNVERIFIED";
  const reinforcingFamilies: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string[]> = {
    RED: ["Red", "Mahogany and Violet"],
    ORANGE: ["Copper"],
    YELLOW: ["Golden", "Golden Blondes", "Golden Ash"],
    GREEN: ["Olive"],
  };
  const neutralizingFamilies: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string[]> = {
    RED: ["Olive"],
    ORANGE: ["Ash", "Ash Pearl", "Intense Gray"],
    YELLOW: ["Pearl", "Ash Pearl", "Mahogany and Violet"],
    GREEN: ["Red", "Mahogany and Violet"],
  };
  if (reinforcingFamilies[unwanted].includes(family)) return "REINFORCES";
  if (neutralizingFamilies[unwanted].includes(family)) return "NEUTRALIZES";
  return "OTHER";
}

function applyDiagnosedNeutralization(result: DyeFormulaAdjustmentResult, values: DyeFormulaAdjustmentContext, totalWeight: number | null): DyeFormulaAdjustmentResult {
  const service = values.serviceType;
  if (service !== "DYE" || values.targetLevel === "12") return result;
  const reflection = values.unwantedReflection;
  const previouslyProcessed = values.hairHistory === "PREVIOUSLY_COLORED" || values.hairHistory === "PREVIOUSLY_LIGHTENED";
  const validReflection = reflection === undefined || reflection === "NONE" || reflection === "RED" ||
    reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN" || reflection === "UNKNOWN";
  if (!validReflection) return unwantedReflectionAssessment("قيمة تشخيص الانعكاس غير صالحة؛ أعيدي تحديد التشخيص قبل الخلطة.");
  if (previouslyProcessed && reflection === undefined) return unwantedReflectionAssessment("حددي الانعكاس المزعج الموجود قبل الخلطة.");
  if (reflection === undefined || reflection === "NONE") return result;
  if (reflection === "UNKNOWN") return unwantedReflectionAssessment("الانعكاس الموجود مش واضح؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  const severity = values.unwantedReflectionSeverity;
  if (severity !== "LIGHT" && severity !== "MEDIUM" && severity !== "STRONG") {
    return unwantedReflectionAssessment("حددي قديش الانعكاس واضح قبل الخلطة.");
  }
  if (values.greyPercentage !== null && values.greyPercentage > 0) return unwantedReflectionAssessment("تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة.");
  if (values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG") {
    return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
  }
  if (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") return result;
  if (!result.formula || totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 ||
      result.formula.some(part => part.grams === null) || result.mixingRatio !== "1:1") return result;
  const codeByReflection: Record<Exclude<UnwantedReflection, "NONE" | "UNKNOWN">, string> = {
    RED: "ANTI-RED", ORANGE: "BLUE", YELLOW: "VIOLET", GREEN: "RED",
  };
  const expectedCode = codeByReflection[reflection];
  const anticipatedParts = result.formula.filter(part => ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code));
  if (anticipatedParts.length > 1) return unwantedReflectionAssessment("في أكثر من انعكاس بده معالجة؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  const firstAnticipatedPart = anticipatedParts[0];
  const anticipated = firstAnticipatedPart
    ? { code: firstAnticipatedPart.code, grams: firstAnticipatedPart.grams ?? 0 } : null;
  const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
  const decision = diagnosedNeutralizationPolicy({
    reflection, severity, weight: totalWeight, targetReflection: values.targetReflection,
    targetFamily: family, highPorosity: values.porosity === "HIGH",
    dryOrSlightlyDamaged: (values.hairCondition ?? "HEALTHY") === "DRY_OR_SLIGHTLY_DAMAGED",
  }, catalogHasCorrector, anticipated, false);
  if (decision.blockedReason === "TARGET_REINFORCES_UNWANTED") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
  if (decision.blockedReason === "UNVERIFIED_TARGET_FAMILY") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
  if (decision.blockedReason === "MISSING_CATALOG_CORRECTOR") return unwantedReflectionAssessment("المصحح المطلوب غير متوفر بالكتالوج؛ يلزم تقييم قبل الخلطة.");
  if (decision.blockedReason === "CONFLICTING_CORRECTORS") return unwantedReflectionAssessment("في أكثر من انعكاس بده معالجة؛ وقفي وراجعي المسؤولة قبل الخلطة.");
  if (!decision.code || !decision.doseTrace) return result;
  const correctorGrams = decision.doseTrace.finalGrams;
  const formulaWithoutCorrectors = result.formula.filter(part => !["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code));
  const baseTotal = formulaWithoutCorrectors.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  const targetGrams = Number((totalWeight - correctorGrams).toFixed(6));
  if (baseTotal <= 0 || targetGrams <= 0) return unwantedReflectionAssessment("تعذر توزيع مكونات التحييد؛ يلزم تقييم قبل الخلطة.");
  const scaled = formulaWithoutCorrectors.map(part => (part.grams ?? 0) * targetGrams / baseTotal);
  const scaledTotal = scaled.reduce((sum, grams) => sum + grams, 0);
  const difference = targetGrams - scaledTotal;
  const largest = scaled.reduce((best, grams, index, all) => grams > (all[best] ?? 0) ? index : best, 0);
  const formula = formulaWithoutCorrectors.map((part, index) => {
    const grams = (scaled[index] ?? 0) + (index === largest ? difference : 0);
    return { ...part, grams, fraction: { numerator: Math.round(grams / totalWeight * 1_000_000), denominator: 1_000_000 } };
  });
  formula.push({ code: decision.code, fraction: { numerator: Math.round(correctorGrams / totalWeight * 1_000_000), denominator: 1_000_000 },
    grams: correctorGrams, explanation: "مصحح لتحييد انعكاس مزعج تم تشخيصه." });
  const fractionTotalNumerator = formula.reduce((sum, part) => sum + part.fraction.numerator, 0);
  const fractionDifference = 1_000_000 - fractionTotalNumerator;
  const largestFractionIndex = formula.reduce((best, part, index, all) =>
    (part.grams ?? 0) > (all[best]?.grams ?? 0) ? index : best, 0);
  const normalizedFormula = formula.map((part, index) => {
    const corrected = index === largestFractionIndex
      ? { ...part, fraction: { ...part.fraction, numerator: part.fraction.numerator + fractionDifference } }
      : part;
    return { ...corrected, fraction: reduceFraction(corrected.fraction) };
  });
  return { ...result, formula: normalizedFormula, explanation: [...result.explanation, "تمت إضافة مصحح لتحييد الانعكاس المشخّص."], approvedForFormulaExecution: false };
}

function applyAutomaticCorrectors(
  result: DyeFormulaAdjustmentResult,
  values: DyeFormulaAdjustmentContext,
  currentLevel: number | null,
  targetLevel: number,
  totalWeight: number | null,
): DyeFormulaAdjustmentResult {
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hasSelectedCorrectorReinforcement(values)) {
    if (values.serviceType !== "DYE" || totalWeight === null) return result;
    if (!Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
      return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
    }
    const anticipatedEligible = values.hairHistory === "NATURAL" &&
      values.greyPercentage === 0 && values.stubbornGrey !== true &&
      values.porosity !== "UNKNOWN" && Number.isInteger(targetLevel) &&
      targetLevel >= 5 && targetLevel <= 10 && currentLevel !== null &&
      targetLevel - currentLevel >= 2 &&
      hairCondition !== "CLEARLY_DAMAGED" && hairCondition !== "ELASTIC_OR_BREAKING" &&
      result.status === "DIRECT_MATCH" && result.repigmentationStep === undefined &&
      result.formula !== null && result.oxidantGrams !== null &&
      result.formula.every((part) => part.grams !== null);
    const plan = anticipatedEligible ? anticipatedCorrectorPlan(targetLevel, values.targetReflection) : null;
    const anticipatedDose = plan && plan.codes.every(catalogHasCorrector)
      ? anticipatedCorrectorDose({
        targetLevel, targetReflection: values.targetReflection, weight: totalWeight,
        highPorosity: values.porosity === "HIGH",
        dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
      })
      : null;
    const anticipatedComponents = anticipatedDose?.components.map((component) => ({
      code: component.code, grams: Number(component.finalGrams.toFixed(6)),
    })) ?? [];
    return applySelectedCorrectorReinforcement(
      result, values, targetLevel, totalWeight, hairCondition, anticipatedComponents,
    );
  }
  if (values.serviceType !== "DYE" ||
      values.hairHistory !== "NATURAL" ||
      values.greyPercentage !== 0 ||
      values.stubbornGrey === true ||
      values.porosity === "UNKNOWN" ||
      !Number.isInteger(targetLevel) ||
      targetLevel < 5 || targetLevel > 10 ||
      currentLevel === null || targetLevel - currentLevel < 2 ||
      hairCondition === "CLEARLY_DAMAGED" ||
      hairCondition === "ELASTIC_OR_BREAKING" ||
      result.status !== "DIRECT_MATCH" ||
      result.repigmentationStep !== undefined ||
      !result.formula ||
      totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 ||
      result.formula.some((part) => part.grams === null) ||
      result.oxidantGrams === null) {
    return result;
  }

  const plan = anticipatedCorrectorPlan(targetLevel, values.targetReflection);
  if (!plan || !plan.codes.every(catalogHasCorrector)) return result;
  const dose = anticipatedCorrectorDose({
    targetLevel, targetReflection: values.targetReflection, weight: totalWeight,
    highPorosity: values.porosity === "HIGH",
    dryOrSlightlyDamaged: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED",
  });
  if (!dose) return result;
  const correctorTotalGrams = Number(dose.totalGrams.toFixed(6));
  if (correctorTotalGrams <= 0) return result;
  const originalFormula = result.formula;
  const originalFormulaTotal = originalFormula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (originalFormulaTotal <= 0) return result;
  const targetFormulaGrams = Number((totalWeight - correctorTotalGrams).toFixed(6));
  if (targetFormulaGrams <= 0) return result;

  let allocatedGrams = 0;
  const scaledFormula = originalFormula.map((part, index) => {
    const grams = index === originalFormula.length - 1
      ? targetFormulaGrams - allocatedGrams
      : (part.grams ?? 0) * targetFormulaGrams / originalFormulaTotal;
    allocatedGrams += grams;
    return {
      ...part,
      fraction: ratioFraction(grams, totalWeight),
      grams,
    };
  });

  const correctorWeights = dose.components.map((component) => Number(component.finalGrams.toFixed(6)));
  const correctorComponents = plan.codes.flatMap((code, index) => {
    const grams = correctorWeights[index] ?? 0;
    return grams > 0 ? [{
      code,
      fraction: ratioFraction(grams, totalWeight),
      grams,
      explanation: "مصحح لتقوية الانعكاس المختار.",
    }] : [];
  });

  return {
    ...result,
    formula: [...scaledFormula, ...correctorComponents],
    explanation: [
      ...result.explanation,
      plan.note,
    ],
    approvedForFormulaExecution: false,
  };
}


function conditionAssessmentResult(explanation: string): DyeFormulaAdjustmentResult {
  return { status: "NEEDS_CONDITION_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false, blockingReason: "HAIR_CONDITION_REQUIRES_ASSESSMENT" };
}

function zeroZeroAssessmentResult(message: string): DyeFormulaAdjustmentResult {
  return {
    status: "يلزم تقييم قبل استعمال 0/0", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  };
}

function applyEmployeeZeroZero(
  result: DyeFormulaAdjustmentResult,
  values: DyeFormulaAdjustmentContext,
  totalWeight: number | null,
  allowDiagnosedCorrector = false,
  requireDeveloperSelection = true,
): DyeFormulaAdjustmentResult {
  const use = values.zeroZeroUse ?? "NONE";
  if (use === "NONE" || values.serviceType !== "DYE") return result;
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const grey = values.greyPercentage;
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetLevel = Number(values.targetLevel);
  const resistantGrey = use === "RESISTANT_GREY";
  const dilution = use === "LIGHT_DILUTION" || use === "STRONG_DILUTION";
  const blocked = (message: string) => zeroZeroAssessmentResult(message);

  if (values.serviceType !== "DYE") return blocked("خيار 0/0 متاح مع الصبغة فقط.");
  if (targetLevel === 12) return result;
  if (result.status === "NEEDS REPIGMENTATION ASSESSMENT") return result;
  if (result.repigmentationStep !== undefined || result.status === "READY_WITH_REPIGMENTATION_PLAN") return blocked("مع إعادة التصبغ ما بنضيف 0/0؛ يلزم تقييم الخلطة.");
  const lighteningEnhancement = use === "LIGHTENING_ENHANCEMENT";
  const diagnosedReflectionSelected = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
    values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
  if (lighteningEnhancement && diagnosedReflectionSelected) {
    return conditionAssessmentResult("ما بنجمع تصحيح الانعكاس المشخّص مع تقوية التفتيح بـ0/0 بنفس الخلطة؛ يلزم تقييم.");
  }
  if (lighteningEnhancement) {
    if (values.hairHistory !== "NATURAL") return blocked("تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة.");
    if (grey !== 0) return blocked("تقوية التفتيح غير متاحة مع وجود شيب؛ يلزم اختيار مسار الصبغة المناسب دون 0/0.");
    if (values.stubbornGrey === true) return blocked("أوقفي خيار الشيب العنيد قبل تقوية التفتيح؛ لا يجتمع المساران في المنطقة نفسها.");
    if (values.porosity !== "LOW" && values.porosity !== "NORMAL") {
      return blocked(values.porosity === "HIGH"
        ? "المسامية العالية لا تناسب تقوية التفتيح؛ يلزم تقييم الشعر قبل تحديد الخلطة."
        : "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل تقوية التفتيح.");
    }
    if (hairCondition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع تقوية التفتيح ويلزم تقييم وعلاج قبل أي خلطة.");
    if (hairCondition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ تقوية التفتيح غير مناسبة ويلزم تقييم حالة الشعر أولاً.");
    if (currentLevel === null || !Number.isInteger(targetLevel)) return blocked("مستوى الشعر الحالي أو الهدف غير واضح؛ لا يمكن التحقق من أهلية تقوية التفتيح.");
    if (targetLevel - currentLevel < 2) return blocked("تقوية التفتيح لا تُستخدم لرفع مستوى واحد؛ يلزم فرق مستويين على الأقل.");
    if (targetLevel - currentLevel > 3) return blocked("الهدف يتجاوز نطاق تقوية التفتيح؛ لا تتجاوزي فرق ثلاثة مستويات.");
  }
  if (hairCondition === "CLEARLY_DAMAGED" || hairCondition === "ELASTIC_OR_BREAKING") return blocked(hairCondition === "ELASTIC_OR_BREAKING"
    ? "الشعر مطاطي أو بيقطع؛ يلزم تقييم وعلاج قبل استعمال 0/0."
    : "الشعر متضرر بوضوح؛ يلزم تقييم حالته قبل استعمال 0/0.");
  if (values.correctorReinforcement === "LIGHT" || values.correctorReinforcement === "STRONG") return blocked("ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة.");
  if (resistantGrey && (grey === null || grey <= 0 || values.stubbornGrey !== true)) return blocked("مساعدة الشيب العنيد بدها شيب موجود وخيار الشيب العنيد مفعّل.");
  if (dilution && grey !== 0) return blocked("تخفيف اللون متاح لما تكون نسبة الشيب 0% فقط.");
  if (dilution && values.porosity !== "LOW" && values.porosity !== "NORMAL") return blocked("المسامية العالية بدها تقييم قبل تخفيف اللون.");
  if (dilution && (currentLevel === null || !Number.isFinite(targetLevel) || targetLevel < currentLevel)) return blocked("تخفيف اللون ما بناسب هدف أغمق من اللون الحالي.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 || !Number.isInteger(totalWeight * 10) ||
      !result.formula || (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") ||
      result.formula.some((part) => part.grams === null || part.code === "0/0")) {
    return blocked(totalWeight !== null && Number.isFinite(totalWeight) && !Number.isInteger(totalWeight * 10) ? "وزن اللون لازم يكون بمضاعفات 0.1 غ قبل إضافة 0/0." : "ما في خلطة صبغة أصلية مكتملة نقدر نعدّلها بأمان؛ يلزم تقييم.");
  }
  const containsCorrector = result.formula.some((part) => catalogHasCorrector(part.code));
  const automaticPlan = anticipatedCorrectorPlan(targetLevel, values.targetReflection);
  const automaticCorrectorRequired = values.hairHistory === "NATURAL" &&
    values.porosity !== "UNKNOWN" && Number.isInteger(targetLevel) &&
    targetLevel >= 5 && targetLevel <= 10 && currentLevel !== null &&
    targetLevel - currentLevel >= 2 && automaticPlan !== null &&
    automaticPlan.codes.every(catalogHasCorrector);
  const blocksAutomaticCorrectorCoexistence = use !== "LIGHTENING_ENHANCEMENT";
  if (blocksAutomaticCorrectorCoexistence && ((containsCorrector && !allowDiagnosedCorrector) || automaticCorrectorRequired)) {
    return blocked("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
  }
  if (requireDeveloperSelection &&
      (result.mixingRatio !== "1:1" || result.oxidantGrams === null || result.oxidantVolume === null ||
       result.processingTimeMin === null || result.processingTimeMax === null ||
       result.processingCheckpointMinutes === null)) {
    return blocked("بيانات خلطة الصبغة الأصلية مش مكتملة؛ ما بنقدر نضيف 0/0.");
  }

  const percentage = resistantGrey ? 10 : use === "LIGHT_DILUTION" ? 20 : lighteningEnhancement ? (100 / 6) : 50;
  const zeroZeroGrams = Number((totalWeight * percentage / 100).toFixed(1));
  const originalTargetGrams = Number((totalWeight - zeroZeroGrams).toFixed(1));
  const originalTotal = result.formula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (originalTotal <= 0 || originalTargetGrams <= 0) return blocked("ما قدرنا نوزّع وزن اللون بشكل صحيح؛ يلزم تقييم.");
  const scaled = result.formula.map((part) => {
    const proportionalGrams = (part.grams ?? 0) * originalTargetGrams / originalTotal;
    return allowDiagnosedCorrector ? proportionalGrams : Number(proportionalGrams.toFixed(1));
  });
  const scaledTotal = scaled.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = originalTargetGrams - scaledTotal;
  const largestIndex = scaled.reduce((largest, grams, index, all) => grams > (all[largest] ?? 0) ? index : largest, 0);
  const formula = result.formula.map((part, index) => {
    const grams = (scaled[index] ?? 0) + (index === largestIndex ? roundingDifference : 0);
    return { ...part, fraction: ratioFraction(grams, totalWeight), grams };
  });
  formula.push({
    code: "0/0",
    fraction: ratioFraction(zeroZeroGrams, totalWeight),
    grams: zeroZeroGrams,
    explanation: resistantGrey ? "0/0 للمساعدة على اختراق الشيب العنيد." : lighteningEnhancement ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب." : "0/0 لتخفيف اللون.",
  });
  const baseSalonNote = resistantGrey
    ? "0/0 للمساعدة على اختراق الشيب العنيد، دون وعد بتغطية كاملة."
    : "النتيجة بتكون أخف وأفتح من الدرجة المختارة، بدون تحديد درجة رقمية.";
  const oxidantGrams = Number((originalTargetGrams + zeroZeroGrams * 2).toFixed(1));
  const salonNote = lighteningEnhancement
    ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب، دون وعد بدرجة إضافية أو نتيجة مضمونة."
    : baseSalonNote;
  return { ...result, formula, oxidantGrams, salonNote,
    explanation: [...result.explanation, salonNote], approvedForFormulaExecution: false };
}

/**
 * Applies the Employee DYE adjustment sequence in its established order.
 * The selector callback keeps Employee presentation policy outside this module.
 */
function applyDyeFormulaAdjustmentsInternal(
  result: DyeFormulaAdjustmentResult,
  values: DyeFormulaAdjustmentContext,
  currentLevel: number | null,
  targetLevel: number,
  totalWeight: number | null,
  applyBaseDyeAdjustments: boolean,
  applyDeveloperSelection: (result: DyeFormulaAdjustmentResult) => DyeFormulaAdjustmentResult,
  requireDeveloperSelection = true,
): DyeFormulaAdjustmentResult {
  let base = result;
  const selectedReflection = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
    values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
  if (values.serviceType === "DYE") {
    if (applyBaseDyeAdjustments) {
      if (!Number.isInteger(targetLevel) && !base.formula && base.status === "NOT IN CATALOG" &&
          selectedReflection && values.greyPercentage === 0 && values.unwantedReflectionSeverity &&
          !hasSelectedCorrectorReinforcement(values)) {
        const reflection = values.unwantedReflection;
        if (reflection === "RED" || reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN") {
          const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
          if (family === "REINFORCES") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
          if (family === "UNVERIFIED") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
        }
      }
      base = applyDeveloperSelection(base);
      const hairCondition = values.hairCondition === undefined ? "HEALTHY" : values.hairCondition;
      base = addHairConditionWarning(base, hairCondition);
      base = applyAutomaticCorrectors(base, values, currentLevel, targetLevel, totalWeight);
    }
    base = applyDeveloperSelection(base);
  }
  if (values.serviceType === "DYE" && !Number.isInteger(targetLevel) && !base.formula &&
      base.status === "NOT IN CATALOG" && selectedReflection && values.greyPercentage === 0 &&
      values.unwantedReflectionSeverity && !hasSelectedCorrectorReinforcement(values)) {
    const reflection = values.unwantedReflection;
    if (reflection === "RED" || reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN") {
      const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
      if (family === "REINFORCES") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
      if (family === "UNVERIFIED") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
    }
  }

  const hasAnticipatedCorrector = base.formula?.some((part) => catalogHasCorrector(part.code)) ?? false;
  const hasDiagnosedReflection = values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" ||
    values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN";
  const allowDiagnosedZeroZero = hasDiagnosedReflection && !hasAnticipatedCorrector;
  const existingZeroZeroResult = applyEmployeeZeroZero(base, values, totalWeight, allowDiagnosedZeroZero, requireDeveloperSelection);
  if (!base.formula) {
    if (selectedReflection && base.status === "NOT IN CATALOG" && values.greyPercentage === 0 &&
        values.unwantedReflectionSeverity && !hasSelectedCorrectorReinforcement(values)) {
      const reflection = values.unwantedReflection;
      if (reflection === "RED" || reflection === "ORANGE" || reflection === "YELLOW" || reflection === "GREEN") {
        const family = targetReflectionFamily(values.targetLevel, values.targetReflection, reflection);
        if (family === "REINFORCES") return unwantedReflectionAssessment("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
        if (family === "UNVERIFIED") return unwantedReflectionAssessment("تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة.");
      }
    }
    if (selectedReflection && hasSelectedCorrectorReinforcement(values) && base.status === "NEEDS_CORRECTOR_ASSESSMENT") {
      return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
    }
    return existingZeroZeroResult;
  }
  if (!existingZeroZeroResult.formula) return existingZeroZeroResult;

  if (values.serviceType === "DYE" && values.targetLevel !== "12") {
    const processed = values.hairHistory === "PREVIOUSLY_COLORED" || values.hairHistory === "PREVIOUSLY_LIGHTENED";
    if (processed && values.unwantedReflection === undefined) return unwantedReflectionAssessment("حددي الانعكاس المزعج الموجود قبل الخلطة.");
    if (values.unwantedReflection === "UNKNOWN") return unwantedReflectionAssessment("الانعكاس الموجود مش واضح؛ وقفي وراجعي المسؤولة قبل الخلطة.");
    if (selectedReflection && !values.unwantedReflectionSeverity) return unwantedReflectionAssessment("حددي قديش الانعكاس واضح قبل الخلطة.");
    if (selectedReflection && values.greyPercentage !== null && values.greyPercentage > 0) return unwantedReflectionAssessment("تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة.");
    if (selectedReflection && hasSelectedCorrectorReinforcement(values)) return unwantedReflectionAssessment("اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة.");
  }
  const diagnosed = applyDiagnosedNeutralization(base, values, totalWeight);
  if (!diagnosed.formula) return diagnosed;
  return applyEmployeeZeroZero(diagnosed, values, totalWeight, allowDiagnosedZeroZero, requireDeveloperSelection);
}

export function applyDyeFormulaAdjustments(
  result: DyeFormulaAdjustmentResult,
  values: DyeFormulaAdjustmentContext,
  currentLevel: number | null,
  targetLevel: number,
  totalWeight: number | null,
  applyBaseDyeAdjustments: boolean,
  applyDeveloperSelection: (result: DyeFormulaAdjustmentResult) => DyeFormulaAdjustmentResult,
  requireDeveloperSelection = true,
): DyeFormulaAdjustmentResult {
  const adjusted = applyDyeFormulaAdjustmentsInternal(
    result,
    values,
    currentLevel,
    targetLevel,
    totalWeight,
    applyBaseDyeAdjustments,
    applyDeveloperSelection,
    requireDeveloperSelection,
  );
  if (values.serviceType !== "DYE") return adjusted;
  const greyDistributionLevel = employeeGreyDistributionLevel({
    hairHistory: values.hairHistory,
    greyPercentage: values.greyPercentage,
    ...(values.greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy: values.greyCoverageStrategy }),
    ...(values.stubbornGrey === undefined ? {} : { stubbornGrey: values.stubbornGrey }),
    porosity: values.porosity,
    ...(values.hairCondition === undefined ? {} : { hairCondition: values.hairCondition }),
  }) ?? 0;
  return {
    ...adjusted,
    stubbornGrey: values.stubbornGrey === true,
    ...(greyDistributionLevel === undefined ? {} : { greyDistributionLevel }),
  };
}

export { addHairConditionWarning, applyAutomaticCorrectors, applyDiagnosedNeutralization, applyEmployeeZeroZero, hasSelectedCorrectorReinforcement, targetReflectionFamily, unwantedReflectionAssessment };
