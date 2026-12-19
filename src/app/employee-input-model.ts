import {
  deriveChemicalBrain,
  type ChemicalBrainComponent,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import {
  catalogHasOrdinaryEmployeeShade,
  catalogHasShade,
  catalogHasTonerShade,
  catalogHasChromaShade,
  catalogHasCorrector,
  isFantasyPastelShadeCode,
  chromaShadeCodes,
  catalogShadeLevel,
  targetReflectionOptionsForLevel,
  employeeNaturalCodeForLevel,
  employeeRepigmentationCodeForLevel,
  level12EligibleReflectionSuffixes,
  tonerShadeCodes,
} from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputExecutableResult, type EmployeeInputResult, type EmployeeInputZonesResult } from "./employee-input-result.js";

export type { EmployeeInputExecutableResult, EmployeeInputResult, EmployeeInputStatus, EmployeeInputZonesResult, EmployeeRepigmentationStep } from "./employee-input-result.js";

export type EmployeeHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type EmployeeServiceType = "DYE" | "TONER" | "CHROMA" | "CLEAR_GLOSS" | "FANTASY_PASTEL" | "TONE_ON_TONE_STRANDS" | "ZERO_ZERO_COLOUR_REMOVAL";
export type EmployeeZeroZeroRemovalStrength = "LIGHT" | "STRONG";
export type EmployeeHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type EmployeeCorrectorReinforcement = "NONE" | "LIGHT" | "STRONG";
export type EmployeeZeroZeroUse = "NONE" | "LIGHT_DILUTION" | "STRONG_DILUTION" | "RESISTANT_GREY" | "LIGHTENING_ENHANCEMENT";
export type EmployeeInputBlockingReason = "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT";

export interface EmployeeInputValues {
  zeroZeroRemovalStrength?: EmployeeZeroZeroRemovalStrength;
  strandTestAccepted?: boolean;
  serviceType?: EmployeeServiceType;
  longHairDilution?: boolean;
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
  stubbornGrey?: boolean;
  hairCondition?: EmployeeHairCondition;
  correctorReinforcement?: EmployeeCorrectorReinforcement;
  zeroZeroUse?: EmployeeZeroZeroUse;
}


function applyEmployeeOxidantSelection(
  result: EmployeeInputResult,
  hairHistory: EmployeeHairHistory,
  currentLevel: number | null,
  targetLevel: number,
  greyPercentage: number,
  stubbornGrey: boolean,
  hairCondition: EmployeeHairCondition,
): EmployeeInputResult {
  if (!result.formula || result.mixingRatio !== "1:1" || currentLevel === null) return result;

  const levelDifference = targetLevel - currentLevel;
  let oxidantVolume: 10 | 20 | 30;
  let processingTimeMin: number;
  let processingTimeMax: number;

  if (hairHistory === "PREVIOUSLY_LIGHTENED") {
    oxidantVolume = 10;
    processingTimeMin = 20;
    processingTimeMax = 20;
  } else if (hairHistory === "PREVIOUSLY_COLORED") {
    if (greyPercentage > 0) {
      oxidantVolume = 20;
      processingTimeMin = 35;
      processingTimeMax = 40;
    } else {
      oxidantVolume = 10;
      processingTimeMin = 20;
      processingTimeMax = 20;
    }
  } else if (levelDifference > 2 && levelDifference <= 3) {
    oxidantVolume = 30;
    processingTimeMin = 40;
    processingTimeMax = 45;
  } else if ((levelDifference > 1 && levelDifference <= 2) || levelDifference === 1) {
    oxidantVolume = 20;
    processingTimeMin = 35;
    processingTimeMax = 40;
  } else if (levelDifference > 0 && levelDifference < 1 && greyPercentage === 0) {
    oxidantVolume = 10;
    processingTimeMin = 20;
    processingTimeMax = 20;
  } else if ((levelDifference > 0 && levelDifference < 1) || greyPercentage > 0) {
    oxidantVolume = 20;
    processingTimeMin = 35;
    processingTimeMax = 40;
  } else {
    oxidantVolume = 10;
    processingTimeMin = 20;
    processingTimeMax = 20;
  }

  if (stubbornGrey && greyPercentage > 0 && oxidantVolume < 20) {
    oxidantVolume = 20;
    processingTimeMin = 35;
    processingTimeMax = 40;
  }
  const originalCheckpoint = stubbornGrey && greyPercentage > 0 ? processingTimeMax : processingTimeMin;
  const processingCheckpointMinutes = hairCondition !== "HEALTHY" && originalCheckpoint === processingTimeMax
    ? processingTimeMin : originalCheckpoint;
  return { ...result, oxidantVolume, processingTimeMin, processingTimeMax, processingCheckpointMinutes, stubbornGrey };

}

// ADOPTED_INTERNAL_RULE; decision source: CROSS_BRAND_CONSENSUS.
function effectiveGreyDistributionLevel(greyPercentage: number, stubbornGrey: boolean): 0 | 1 | 2 {
  let ordinary: 0 | 1 | 2;
  if (greyPercentage <= 40) ordinary = 0;
  else if (greyPercentage <= 70) ordinary = 1;
  else ordinary = 2;

  if (!stubbornGrey || greyPercentage <= 0 || ordinary === 2) return ordinary;
  if (ordinary === 0) return 1;
  return 2;
}

function applyEmployeeStubbornGreyDistribution(
  result: EmployeeInputResult, greyPercentage: number, stubbornGrey: boolean,
  suffix: string, totalWeight: number | null,
): EmployeeInputResult {
  const effective = effectiveGreyDistributionLevel(greyPercentage, stubbornGrey);
  if (!result.formula || !stubbornGrey || greyPercentage === 0 || !suffix || suffix === "/00") {
    return { ...result, stubbornGrey, greyDistributionLevel: effective };
  }
  const targets = result.formula.filter((part) => part.code.endsWith(suffix));
  if (targets.length === 0) return { ...result, stubbornGrey, greyDistributionLevel: effective };
  const targetShare = effective === 1 ? 3 : 1;
  const denominator = effective === 1 ? 4 : 2;
  const originalTargetShare = greyPercentage <= 40 ? 1 : greyPercentage <= 70 ? 3 : 1;
  const originalDenominator = greyPercentage <= 40 ? 1 : greyPercentage <= 70 ? 4 : 2;
  const adjusted: NonNullable<EmployeeInputResult["formula"]> = [];
  for (const part of targets) {
    const match = /^(\d{1,2})\//.exec(part.code);
    const level = match ? Number(match[1]) : null;
    const naturalCode = level === null ? null : employeeNaturalCodeForLevel(level, effective === 2);
    if (!naturalCode) {
      return { ...result, status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
        stubbornGrey, greyDistributionLevel: effective,
        explanation: ["المكوّن الطبيعي المطلوب غير متوفر في الكتالوج."] };
    }
    adjusted.push({ ...part, fraction: { numerator: part.fraction.numerator * originalDenominator * targetShare,
      denominator: part.fraction.denominator * originalTargetShare * denominator },
      explanation: "target shade share." });
    const naturalFraction = { numerator: part.fraction.numerator * originalDenominator,
      denominator: part.fraction.denominator * originalTargetShare * denominator };
    adjusted.push({ code: naturalCode, fraction: naturalFraction,
      grams: totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0
        ? totalWeight * naturalFraction.numerator / naturalFraction.denominator : null,
      explanation: "natural shade share." });
  }
  const gramsAvailable = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  return { ...result, formula: adjusted.map((part) => ({ ...part, grams: gramsAvailable
    ? totalWeight * part.fraction.numerator / part.fraction.denominator : null })),
    stubbornGrey, greyDistributionLevel: effective,
    explanation: result.explanation };
}

function tonerAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_TONER_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveTonerResult(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!tonerShadeCodes.some((code) => code === targetCode) ||
      catalogShadeLevel(targetCode) !== 10 || !catalogHasTonerShade(targetCode)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`كود التونر غير موجود ضمن أكواد عائلة Toners المؤهلة: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["أدخلي وزناً موجباً للتونر قبل عرض الخلطة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "PREVIOUSLY_LIGHTENED") {
    return tonerAssessmentResult("التونر في هذا المسار مخصص للشعر المسحوب أو المفتّح سابقاً فقط؛ يلزم تقييم تونر.");
  }
  if (currentLevel !== 9 && currentLevel !== 10) {
    return tonerAssessmentResult("المستوى الحالي خارج نطاق أهلية التونر؛ يلزم تقييم تونر قبل تحديد أي خلطة.");
  }
  if (values.greyPercentage !== 0) {
    return tonerAssessmentResult("وجود شيب يحجب تقييم التونر؛ يلزم تقييم منفصل.");
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "CLEARLY_DAMAGED" && values.porosity === "HIGH") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ومساميتُه عالية ويحتاج تقييم حالة قبل التونر.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL" && values.porosity !== "HIGH") {
    return tonerAssessmentResult("حددي مسامية الشعر قبل تقييم أهلية التونر.");
  }
  const validWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  const longHairDilution = values.longHairDilution === true;
  const mixingRatio: "1:1" | "1:2" = longHairDilution ? "1:2" : "1:1";
  const oxidantMultiplier = longHairDilution ? 2 : 1;
  const checkpoint = hairCondition !== "HEALTHY" ? 5
    : values.porosity === "HIGH" ? 5
      : values.porosity === "NORMAL" ? 10 : 15;
  const officialElgonProtocol = targetCode === "10/18" || targetCode === "10/71";
  const protocolDescription = officialElgonProtocol
    ? "بروتوكول Nude من OFFICIAL_ELGON_CATALOG: ترسيب فقط على شعر مفتّح سابقاً، 1:1 مع 10 Vol، حد أقصى 20 دقيقة؛ 1:2 للشعر الطويل فقط."
    : "بروتوكول Mineral من INTERNAL_ENGINEERING_DECISION: تطبيق 1:1 مع 10 Vol، حد أقصى 20 دقيقة؛ 1:2 للشعر الطويل فقط.";
  const result: EmployeeInputResult = {
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: validWeight ? totalWeight : null, explanation: "كود تونر واحد من عائلة Toners." }],
    mixingRatio,
    oxidantGrams: validWeight ? totalWeight * oxidantMultiplier : null,
    oxidantVolume: 10,
    processingTimeMin: 20,
    processingTimeMax: 20,
    processingCheckpointMinutes: checkpoint,
    explanation: [protocolDescription,
      "قواعد الأهلية ونقاط الفحص: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS."],
    approvedForFormulaExecution: false,
    ...(currentLevel === 9 ? { salonNote: "على مستوى 9 التونر بعطي لون خفيف وما بفتّح" } : {}),
    ...(hairCondition !== "HEALTHY" ? {
      conditionWarning: hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
        ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
        : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.",
      salonNote: [currentLevel === 9 ? "على مستوى 9 التونر بعطي لون خفيف وما بفتّح" : "",
        "افحصي اللون بصرياً مبكراً عند نقطة الفحص، ولا تتجاوزي 20 دقيقة."].filter(Boolean).join(" · "),
    } : {}),
  };
  return result;
}

function chromaAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_CHROMA_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveChromaResult(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!chromaShadeCodes.includes(targetCode) || !catalogHasChromaShade(targetCode)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`كود الكروما غير موجود ضمن أكواد عائلة Chroma المؤهلة: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["أدخلي وزناً موجباً للكروما قبل عرض الخلطة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "PREVIOUSLY_LIGHTENED") {
    return chromaAssessmentResult("الكروما في هذا المسار مخصصة للشعر المسحوب أو المفتّح سابقاً فقط؛ يلزم تقييم كروما.");
  }
  if (currentLevel !== 9 && currentLevel !== 10) {
    return chromaAssessmentResult("المستوى الحالي خارج نطاق أهلية الكروما؛ يلزم تقييم كروما قبل تحديد أي خلطة.");
  }
  if (values.greyPercentage !== 0) {
    return chromaAssessmentResult("وجود شيب يحجب تقييم الكروما؛ يلزم تقييم منفصل.");
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "CLEARLY_DAMAGED" && values.porosity === "HIGH") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ومساميتُه عالية ويحتاج تقييم حالة قبل الكروما.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL" && values.porosity !== "HIGH") {
    return chromaAssessmentResult("حددي مسامية الشعر قبل تقييم أهلية الكروما.");
  }
  const validCondition = hairCondition === "HEALTHY" ||
    hairCondition === "DRY_OR_SLIGHTLY_DAMAGED" || hairCondition === "CLEARLY_DAMAGED";
  if (!validCondition) return conditionAssessmentResult("وقفي، الشعر يحتاج تقييم حالة قبل الكروما.");
  const earlyCheck = currentLevel === 9 || values.porosity === "HIGH" || hairCondition !== "HEALTHY";
  const oxidantVolume: 5 | 10 = earlyCheck ? 5 : 10;
  const checkpoint = earlyCheck ? 5 : values.porosity === "NORMAL" ? 10 : 15;
  const conditionWarning = hairCondition === "HEALTHY" ? undefined
    : hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
      ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
      : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.";
  return {
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: totalWeight, explanation: "كود Chroma واحد من الكتالوج، دون خلط مع درجات أخرى." }],
    mixingRatio: "1:1",
    oxidantGrams: totalWeight,
    oxidantVolume,
    processingTimeMin: 5,
    processingTimeMax: 20,
    processingCheckpointMinutes: checkpoint,
    explanation: [
      "بروتوكول Chroma: OFFICIAL_ELGON_CATALOG؛ على شعر مفتّح سابقاً، Chroma وحدها دون خلط، بنسبة 1:1، وأكسجين 5 أو 10 Vol، ووقت 5–20 دقيقة.",
      "قواعد الأهلية واختيار Vol ونقاط الفحص: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS.",
    ],
    approvedForFormulaExecution: false,
    salonNote: [
      currentLevel === 9 ? "على مستوى 9 الكروما ممكن تبين أقوى، افحصي بكير." : "",
      "الكروما لحالها، ما بتنخلط مع درجة ثانية.",
    ].filter(Boolean).join(" "),
    ...(conditionWarning ? { conditionWarning } : {}),
  };
}

function conditionAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_CONDITION_ASSESSMENT", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
    explanation: [explanation], approvedForFormulaExecution: false, blockingReason: "HAIR_CONDITION_REQUIRES_ASSESSMENT" };
}

function addHairConditionWarning(result: EmployeeInputResult, hairCondition: EmployeeHairCondition): EmployeeInputResult {
  if (!result.formula || hairCondition === "HEALTHY") return result;
  const conditionWarning = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED"
    ? "تنبيه: الشعر جاف أو تالف شوي؛ راقبي تحمّله أثناء الخدمة."
    : "تنبيه: الشعر تالف بوضوح؛ راقبي تحمّله أثناء الخدمة.";
  return { ...result, conditionWarning };
}


function repigmentationAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS REPIGMENTATION ASSESSMENT", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [explanation], approvedForFormulaExecution: false };
}

// ADOPTED_INTERNAL_RULE; decision source: CROSS_BRAND_CONSENSUS.
function deriveRepigmentationPlan(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number,
  targetLevel: number,
  suffix: string,
): EmployeeInputResult {
  const difference = currentLevel - targetLevel;
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (difference > 3.5 || values.greyPercentage !== 0 || values.porosity !== "NORMAL") {
    return repigmentationAssessmentResult("إعادة التصبغ تحتاج تقييماً إضافياً قبل تحديد الخطة.");
  }
  if (hairCondition === "CLEARLY_DAMAGED") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ويحتاج تقييم حالة قبل خطوتي إعادة التصبغ واللون الهدف.");
  }
  if (hairCondition !== "HEALTHY" && hairCondition !== "DRY_OR_SLIGHTLY_DAMAGED") {
    return conditionAssessmentResult("وقفي، الشعر يحتاج تقييم حالة قبل الصبغة.");
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) {
    return repigmentationAssessmentResult("أدخلي وزن الصبغة لتحديد مكونات وجرامات خطوتي إعادة التصبغ واللون الهدف.");
  }

  const fillLevel = targetLevel + 1;
  const lowerFillLevel = Math.floor(fillLevel);
  const quarter = Math.round((fillLevel - lowerFillLevel) * 4);
  const preferCopper = targetLevel < 7;
  const fillParts: ChemicalBrainComponent[] = [];
  const lowerCode = employeeRepigmentationCodeForLevel(lowerFillLevel, preferCopper);
  if (!lowerCode) return repigmentationAssessmentResult("كود الحشوة الدافئ المطلوب غير متوفر في كتالوج الموظفة.");
  if (quarter === 0) {
    fillParts.push({ code: lowerCode, fraction: { numerator: 1, denominator: 1 }, explanation: "مكوّن حشوة دافئ من الكتالوج." });
  } else {
    const upperCode = employeeRepigmentationCodeForLevel(lowerFillLevel + 1, preferCopper);
    if (!upperCode) return repigmentationAssessmentResult("كود الحشوة الدافئ للمستوى المجاور غير متوفر في كتالوج الموظفة.");
    fillParts.push(
      { code: lowerCode, fraction: { numerator: 4 - quarter, denominator: 4 }, explanation: "مكوّن حشوة دافئ من الكتالوج." },
      { code: upperCode, fraction: { numerator: quarter, denominator: 4 }, explanation: "مكوّن حشوة دافئ من الكتالوج." },
    );
  }
  const fillFormula = fillParts.map((part) => ({ ...part,
    grams: totalWeight * part.fraction.numerator / part.fraction.denominator }));
  const targetCode = suffix ? `${targetLevel}${suffix}` : String(targetLevel);
  const target = deriveChemicalBrain({
    currentHairColor: String(targetLevel),
    targetColor: targetCode,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });
  const presentedTarget = presentEmployeeInputResult(target, suffix, totalWeight);
  if (!presentedTarget.formula || presentedTarget.mixingRatio !== "1:1" ||
      presentedTarget.oxidantGrams === null) {
    return repigmentationAssessmentResult("خلطة اللون الهدف غير مكتملة في الكتالوج؛ أوقفي العمل واطلبي تقييماً.");
  }
  const targetWithOxidant = applyEmployeeOxidantSelection(
    presentedTarget, values.hairHistory, currentLevel, targetLevel,
    values.greyPercentage, false, hairCondition,
  );
  if (targetWithOxidant.oxidantVolume !== 10 || targetWithOxidant.oxidantGrams === null ||
      targetWithOxidant.processingTimeMin !== 20 || targetWithOxidant.processingTimeMax !== 20 ||
      targetWithOxidant.processingCheckpointMinutes !== 20) {
    return repigmentationAssessmentResult("بيانات خطوة اللون الهدف غير مكتملة؛ أوقفي العمل واطلبي تقييماً.");
  }
  const result: EmployeeInputResult = {
    ...targetWithOxidant,
    status: "READY_WITH_REPIGMENTATION_PLAN",
    repigmentationStep: {
      formula: fillFormula, mixingRatio: "1:1", oxidantGrams: totalWeight,
      oxidantVolume: 10, processingTimeMin: 20, processingTimeMax: 20,
      processingCheckpointMinutes: 20,
    },
    totalProcessingMinutes: 40,
    explanation: [...targetWithOxidant.explanation,
      "خطوة 1: إعادة تصبغ بحشوة دافئة، ثم اشطفي وجففي بالمنشفة.",
      "خطوة 2: طبّقي خلطة اللون الهدف."],
  };
  return addHairConditionWarning(result, hairCondition);
}

// Protocol source: OFFICIAL_ELGON_CATALOG — Ultra Blondes: 1:2, 40 Vol, 45–60 minutes.
// Eligibility source: ADOPTED_INTERNAL_RULE; CROSS_BRAND_CONSENSUS. These gates are not attributed to Elgon.
function highLiftAssessmentResult(explanation: string): EmployeeInputResult {
  return { status: "NEEDS_HIGH_LIFT_ASSESSMENT", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [explanation], approvedForFormulaExecution: false };
}

function deriveLevel12UltraBlonde(
  values: EmployeeInputValues,
  totalWeight: number | null,
  currentLevel: number | null,
  targetCode: string,
): EmployeeInputResult {
  if (!values.hairHistory) {
    return { status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false };
  }
  if (values.hairHistory !== "NATURAL") {
    return { status: "NEEDS LIGHTENING ASSESSMENT", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
      approvedForFormulaExecution: false,
      blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" };
  }
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hairCondition === "CLEARLY_DAMAGED") {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح ويحتاج تقييم حالة قبل أي تفتيح.");
  }
  if (currentLevel === null || currentLevel < 6 || currentLevel > 8) {
    return highLiftAssessmentResult("المستوى الحالي خارج نطاق تقييم الهاي لفت الداخلي لهذا المسار؛ يلزم تقييم تفتيح.");
  }
  if (values.greyPercentage !== 0) {
    return highLiftAssessmentResult("مستوى 12 في هذا المسار يتطلب شيب 0%؛ يلزم تقييم تفتيح قبل أي تركيبة.");
  }
  if (values.porosity === "HIGH") {
    return highLiftAssessmentResult("المسامية العالية محجوبة في مسار مستوى 12 وتحتاج تقييم تفتيح.");
  }
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL") {
    return highLiftAssessmentResult("اختيار المسامية غير مؤهل لمسار مستوى 12؛ يلزم تقييم تفتيح.");
  }
  if (!level12EligibleReflectionSuffixes.some((suffix) => targetCode === `12${suffix}`)) {
    return { status: "NOT IN CATALOG", formula: null, mixingRatio: null,
      oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null, explanation: [`انعكاس مستوى 12 غير مؤهل في كتالوج Ultra Blondes: ${targetCode}.`],
      approvedForFormulaExecution: false };
  }
  const validWeight = totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0;
  return addHairConditionWarning({
    status: "DIRECT_MATCH",
    formula: [{ code: targetCode, fraction: { numerator: 1, denominator: 1 },
      grams: validWeight ? totalWeight : null, explanation: "مكوّن واحد من كود Ultra Blondes المختار." }],
    mixingRatio: "1:2",
    oxidantGrams: validWeight ? totalWeight * 2 : null,
    oxidantVolume: 40,
    processingTimeMin: 45,
    processingTimeMax: 60,
    processingCheckpointMinutes: 45,
    explanation: ["بروتوكول الخلط والأكسجين والوقت: OFFICIAL_ELGON_CATALOG.",
      "قواعد الأهلية: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS."],
    approvedForFormulaExecution: false,
  }, hairCondition);
}

function correctorReinforcementAssessment(message: string): EmployeeInputResult {
  return {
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

function hasSelectedCorrectorReinforcement(values: EmployeeInputValues): boolean {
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
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  targetLevel: number,
  totalWeight: number | null,
  hairCondition: EmployeeHairCondition,
): EmployeeInputResult {
  const reinforcement = values.correctorReinforcement;
  const code = selectedCorrectorCode(values.targetReflection);
  if (result.status !== "DIRECT_MATCH") return result;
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
  if ((values.serviceType ?? "DYE") !== "DYE" ||
      !Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
    return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
  }
  if (result.repigmentationStep !== undefined || !result.formula ||
      result.mixingRatio !== "1:1" || result.oxidantGrams === null ||
      result.formula.some((part) => part.grams === null)) return result;
  const restrictedPorosity = values.porosity === "HIGH";
  const restrictedCondition = hairCondition === "DRY_OR_SLIGHTLY_DAMAGED" ||
    hairCondition === "CLEARLY_DAMAGED";
  if (reinforcement === "STRONG" && restrictedPorosity) {
    return correctorReinforcementAssessment("المسامية عالية، تقوية الانعكاس حدها 20%؛ يلزم تقييم مصحح.");
  }
  if (reinforcement === "STRONG" && restrictedCondition) {
    return correctorReinforcementAssessment("حالة الشعر ما بتتحمل تقوية أكثر من 20%؛ يلزم تقييم مصحح.");
  }
  // INTERNAL_ENGINEERING_DECISION; ADOPTED_INTERNAL_RULE. The percentage uses entered colour mass, excluding oxidant.
  const percentage = reinforcement === "STRONG" ? 25 : 20;
  const roundedCorrectorGrams = Math.round(totalWeight * percentage / 100 * 10) / 10;
  const targetGrams = Number((totalWeight - roundedCorrectorGrams).toFixed(6));
  const originalFormula = result.formula.filter((part) =>
    part.code !== "BLUE" && part.code !== "VIOLET" && part.code !== "RED" &&
    part.code !== "ANTI-RED" && part.code !== "ORANGE" && part.code !== "0/0");
  const originalTotal = originalFormula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (targetGrams <= 0 || originalTotal <= 0) {
    return correctorReinforcementAssessment("ما قدرنا نحدد خلطة تقوية مناسبة؛ يلزم تقييم مصحح.");
  }
  const scaledGrams = originalFormula.map((part) =>
    Math.round((part.grams ?? 0) * targetGrams / originalTotal * 10) / 10);
  const scaledTotal = scaledGrams.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = Math.round((targetGrams - scaledTotal) * 10) / 10;
  const largestComponentIndex = scaledGrams.reduce((largestIndex, grams, index, all) =>
    grams > (all[largestIndex] ?? 0) ? index : largestIndex, 0);
  const targetFormula = originalFormula.map((part, index) => {
    const grams = Number(((scaledGrams[index] ?? 0) +
      (index === largestComponentIndex ? roundingDifference : 0)).toFixed(1));
    return {
      ...part,
      fraction: { numerator: Math.round((grams / totalWeight) * 1_000_000) / 1000, denominator: 1000 },
      grams,
    };
  });
  return {
    ...result,
    formula: [...targetFormula, {
      code,
      fraction: { numerator: Math.round((roundedCorrectorGrams / totalWeight) * 1_000_000) / 1000, denominator: 1000 },
      grams: roundedCorrectorGrams,
      explanation: "مكوّن تقوية الانعكاس.",
    }],
    explanation: [...result.explanation, `قوّينا الانعكاس بـ${code}`],
    approvedForFormulaExecution: false,
  };
}

function automaticCorrectorPlan(
  targetLevel: number,
  targetReflection: string,
): { codes: string[]; basePercentage: number; neutralizingReflections: number[]; note: string } | null {
  const plans: Record<number, { codes: string[]; basePercentage: number; neutralizingReflections: number[]; note: string }> = {
    5: { codes: ["BLUE", "ANTI-RED"], basePercentage: 10, neutralizingReflections: [1, 9],
      note: "ضفنا مصحح أزرق ومضاد أحمر ضد الأحمر البرتقالي." },
    6: { codes: ["BLUE"], basePercentage: 8, neutralizingReflections: [1],
      note: "ضفنا مصحح أزرق ضد البرتقالي." },
    7: { codes: ["BLUE"], basePercentage: 6, neutralizingReflections: [1],
      note: "ضفنا مصحح أزرق ضد البرتقالي." },
    8: { codes: ["BLUE", "VIOLET"], basePercentage: 4, neutralizingReflections: [1, 2, 7],
      note: "ضفنا مصحح أزرق وبنفسجي ضد الأصفر الذهبي." },
    9: { codes: ["VIOLET"], basePercentage: 2, neutralizingReflections: [2, 7],
      note: "ضفنا مصحح بنفسجي ضد الأصفر." },
    10: { codes: ["VIOLET"], basePercentage: 1, neutralizingReflections: [2, 7],
      note: "ضفنا مصحح بنفسجي ضد الأصفر." },
  };
  const plan = plans[targetLevel];
  if (!plan) return null;
  const digits = targetReflection === "NATURAL"
    ? [0]
    : targetReflection.startsWith("/")
      ? Array.from(targetReflection.slice(1), (digit) => Number(digit))
      : [];
  if (digits.length === 0 || digits.some((digit) => !Number.isInteger(digit))) return null;
  if (digits.every((digit) => [3, 4, 5, 6].includes(digit))) return null;
  return plan;
}

function applyAutomaticCorrectors(
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  currentLevel: number | null,
  targetLevel: number,
  totalWeight: number | null,
): EmployeeInputResult {
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (hasSelectedCorrectorReinforcement(values)) {
    if ((values.serviceType ?? "DYE") !== "DYE" || totalWeight === null) return result;
    if (!Number.isFinite(targetLevel) || targetLevel < 4 || targetLevel > 10) {
      return correctorReinforcementAssessment("مستوى الهدف خارج نطاق تقوية الانعكاس؛ يلزم تقييم مصحح.");
    }
    return applySelectedCorrectorReinforcement(result, values, targetLevel, totalWeight, hairCondition);
  }
  if ((values.serviceType ?? "DYE") !== "DYE" ||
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

  const plan = automaticCorrectorPlan(targetLevel, values.targetReflection);
  if (!plan || !plan.codes.every(catalogHasCorrector)) return result;
  const neutralizingMatch = plan.neutralizingReflections.some((reflection) =>
    values.targetReflection !== "NATURAL" &&
    values.targetReflection.startsWith("/") &&
    values.targetReflection.slice(1).includes(String(reflection)),
  );
  let finalPercentage = plan.basePercentage * (neutralizingMatch ? 0.5 : 1);
  if (values.porosity === "HIGH" || hairCondition === "DRY_OR_SLIGHTLY_DAMAGED") {
    finalPercentage *= 0.5;
  }

  const correctorTotalGrams = Math.round(totalWeight * finalPercentage / 100 * 10) / 10;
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
      fraction: {
        numerator: Math.round((grams / totalWeight) * 1_000_000) / 1000,
        denominator: 1000,
      },
      grams,
    };
  });

  const firstCorrectorGrams = plan.codes.length === 1
    ? correctorTotalGrams
    : Math.ceil(correctorTotalGrams * 5) / 10;
  const correctorWeights = plan.codes.length === 1
    ? [correctorTotalGrams]
    : [firstCorrectorGrams, Number((correctorTotalGrams - firstCorrectorGrams).toFixed(6))];
  const correctorComponents = plan.codes.flatMap((code, index) => {
    const grams = correctorWeights[index] ?? 0;
    return grams > 0 ? [{
      code,
      fraction: {
        numerator: Math.round((grams / totalWeight) * 1_000_000) / 1000,
        denominator: 1000,
      },
      grams,
      explanation: "مصحح تلقائي ضمن قاعدة المصحح الداخلية المعتمدة.",
    }] : [];
  });

  return {
    ...result,
    formula: [...scaledFormula, ...correctorComponents],
    explanation: [
      ...result.explanation,
      plan.note,
      `نسبة المصحح النهائية: ${finalPercentage}% من وزن الصبغة.`,
    ],
    approvedForFormulaExecution: false,
  };
}

function deriveFantasyPastelResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({ status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null, oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false });
  const level = catalogShadeLevel(values.currentShadeCode), condition = values.hairCondition ?? "HEALTHY";
  if (values.hairHistory !== "PREVIOUSLY_LIGHTENED") return blocked("تأثير الفانتازيا بده قاعدة مفتّحة مسبقاً؛ ما بينعمل على شعر طبيعي أو مصبوغ عادي.");
  if (level !== 9 && level !== 10) return blocked("قاعدة التفتيح لازم تكون مستوى 9 أو 10 قبل تأثير الفانتازيا.");
  if (values.greyPercentage !== 0) return blocked("تأثير الفانتازيا ما بيغطي الشيب؛ يلزم شيب 0% لهالخدمة.");
  if (!isFantasyPastelShadeCode(values.targetReflection)) return blocked("اختاري درجة فانتازيا بانعكاس واضح؛ الدرجات الطبيعية أو الهادية ما بتعطي تأثير فانتازيا.");
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ تأثير الفانتازيا بده تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل تأثير الفانتازيا.");
  if (condition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل فانتازيا باستيل قبل تقييم حالته.");
  if (condition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع تأثير الفانتازيا ويلزم تقييم وعلاج قبل أي خلطة.");
  if (values.targetLevel !== "LIGHT" && values.targetLevel !== "CLEAR") return blocked("اختاري قوة الباستيل قبل عرض النتيجة.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً للون الكلي قبل الأكسجين.");
  const share = values.targetLevel === "LIGHT" ? 25 : 50;
  const fantasyGrams = Math.round(totalWeight * share / 100 * 10) / 10;
  const zeroGrams = Number((totalWeight - fantasyGrams).toFixed(1));
  if (fantasyGrams <= 0 || zeroGrams <= 0) return blocked("الوزن المدخل لا يسمح بتوزيع موجب لدرجة الفانتازيا و0/0.");
  const note = "النتيجة باستيل شفافة وبتخف مع الغسيل؛ ما بتغطي شيب وما بتفتّح، ونظافة قاعدة التفتيح بتأثر على اللون النهائي.";
  return { status: "DIRECT_MATCH", formula: [
    { code: values.targetReflection, fraction: { numerator: fantasyGrams, denominator: totalWeight }, grams: fantasyGrams, explanation: "درجة الفانتازيا." },
    { code: "0/0", fraction: { numerator: zeroGrams, denominator: totalWeight }, grams: zeroGrams, explanation: "0/0 لتخفيف درجة الفانتازيا." },
  ], mixingRatio: "1:1", oxidantGrams: totalWeight, oxidantVolume: 5, processingTimeMin: 10, processingTimeMax: 20, processingCheckpointMinutes: 10, explanation: [note], approvedForFormulaExecution: false, salonNote: note };
}
function deriveClearGlossResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({ status: "BLOCKED - NO VALID DERIVATION",
    formula: null, mixingRatio: null, oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
    processingTimeMax: null, processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false });
  const hairCondition = values.hairCondition ?? "HEALTHY";
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ الغلوس الشفاف بده تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل الغلوس الشفاف.");
  if (hairCondition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل غلوس شفاف قبل تقييم حالته.");
  if (hairCondition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع الغلوس الشفاف ويلزم تقييم وعلاج قبل أي خلطة.");
  if (!values.hairHistory || !catalogHasShade(values.currentShadeCode) || catalogShadeLevel(values.currentShadeCode) === null ||
      !Number.isFinite(values.greyPercentage) || values.greyPercentage < 0 || values.greyPercentage > 100)
    return blocked("أكملي تاريخ الشعر والمستوى الحالي ونسبة الشيب قبل الغلوس الشفاف.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً للـ 0/0 قبل عرض الغلوس الشفاف.");
  const grams = Math.round(totalWeight * 10) / 10;
  if (grams <= 0) return blocked("وزن 0/0 بعد التقريب يجب أن يكون أكبر من صفر.");
  const note = "لللمعة بس؛ ما بيغطي شيب، وما بيغيّر اللون، وما بيفتّح.";
  return { status: "DIRECT_MATCH", formula: [{ code: "0/0", fraction: { numerator: 1, denominator: 1 },
    grams, explanation: "غلوس شفاف للمعة فقط." }], mixingRatio: "1:1", oxidantGrams: grams, oxidantVolume: 5,
    processingTimeMin: 10, processingTimeMax: 20, processingCheckpointMinutes: 10, explanation: [note],
    approvedForFormulaExecution: false, salonNote: note };
}
function deriveToneOnToneStrandsResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  });
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetLevel = catalogShadeLevel(values.targetReflection);
  const condition = values.hairCondition ?? "HEALTHY";
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ خصل tone-on-tone بدها تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل خصل tone-on-tone.");
  if (condition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل خصل tone-on-tone قبل تقييم حالته.");
  if (condition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع خصل tone-on-tone ويلزم تقييم وعلاج قبل أي خلطة.");
  if (currentLevel === null || !catalogHasShade(values.currentShadeCode) ||
      targetLevel === null || !catalogHasShade(values.targetReflection) ||
      values.targetReflection === "0/0" || targetLevel === 12) {
    return blocked("اختاري درجة خصل موجودة بنفس المستوى أو أغمق بدرجة وحدة.");
  }
  if (targetLevel > currentLevel) return blocked("هاي خصل تفتيح، مش tone-on-tone؛ اختاري درجة بنفس المستوى أو أغمق بدرجة وحدة.");
  if (targetLevel < currentLevel - 1) return blocked("الفرق أكبر من درجة وحدة بيطلع خصل غامقة قوية، مش tone-on-tone.");
  if (values.targetLevel !== "SOFT" && values.targetLevel !== "DEFINED") return blocked("اختاري قوة الخصل قبل عرض النتيجة.");
  if (!values.hairHistory || !Number.isFinite(values.greyPercentage) || values.greyPercentage < 0 || values.greyPercentage > 100) {
    return blocked("أكملي تاريخ الشعر ونسبة الشيب قبل عرض خصل tone-on-tone.");
  }
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً للون الكلي قبل الأكسجين.");
  const share = values.targetLevel === "SOFT" ? 50 : 75;
  const shadeGrams = Math.round(totalWeight * share / 100 * 10) / 10;
  const zeroGrams = Number((totalWeight - shadeGrams).toFixed(1));
  if (shadeGrams <= 0 || zeroGrams <= 0) return blocked("الوزن المدخل لا يسمح بتوزيع موجب لدرجة الخصل و0/0.");
  const note = "النتيجة بُعد لوني بنفس المستوى تقريباً؛ مش تفتيح ومش تغطية شيب.";
  return {
    status: "DIRECT_MATCH",
    formula: [
      { code: values.targetReflection, fraction: { numerator: shadeGrams, denominator: totalWeight }, grams: shadeGrams, explanation: "درجة الخصل tone-on-tone." },
      { code: "0/0", fraction: { numerator: zeroGrams, denominator: totalWeight }, grams: zeroGrams, explanation: "0/0 لتخفيف درجة الخصل." },
    ],
    mixingRatio: "1:1", oxidantGrams: totalWeight, oxidantVolume: 10,
    processingTimeMin: 20, processingTimeMax: 30, processingCheckpointMinutes: 20,
    explanation: [note], approvedForFormulaExecution: false, salonNote: note,
  };
}

function deriveZeroZeroColourRemovalResult(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  const blocked = (message: string): EmployeeInputResult => ({
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  });
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const condition = values.hairCondition ?? "HEALTHY";
  const strength = values.zeroZeroRemovalStrength;
  if (values.hairHistory === "NATURAL") return blocked("الشعر طبيعي؛ ما في لون صناعي نشيله بـ0/0.");
  if (values.hairHistory === "PREVIOUSLY_LIGHTENED") return blocked("الشعر مفتّح مسبقاً؛ إزالة لون 0/0 ممكن تجهده وبدها تقييم قبل أي خلطة.");
  if (values.hairHistory !== "PREVIOUSLY_COLORED") return blocked("حددي تاريخ الشعر المصبوغ تجميلياً قبل إزالة اللون.");
  if (currentLevel === null || !catalogHasShade(values.currentShadeCode)) return blocked("اختاري المستوى الحالي من الكتالوج قبل إزالة اللون.");
  if (currentLevel > 7) return blocked("اللون الحالي فاتح؛ إزالة 0/0 ممكن تجهد الشعر وما تعطي فرق واضح.");
  if (values.strandTestAccepted !== true) return blocked("اعملي خصلة اختبار أولاً؛ نتيجة إزالة اللون بتختلف حسب تراكم الصبغة.");
  if (strength !== "LIGHT" && strength !== "STRONG") return blocked("اختاري قوة الإزالة قبل عرض النتيجة.");
  if (strength === "STRONG" && condition === "DRY_OR_SLIGHTLY_DAMAGED") return blocked("الإزالة الأقوى مع شعر جاف أو متضرر شوي مخاطرة؛ اختاري إزالة خفيفة أو قيّمي الحالة.");
  if (values.porosity === "HIGH") return blocked("المسامية عالية؛ إزالة لون 0/0 بدها تقييم قبل التطبيق.");
  if (values.porosity === "UNKNOWN") return blocked("المسامية غير محددة؛ حدديها منخفضة أو عادية قبل إزالة اللون.");
  if (condition === "CLEARLY_DAMAGED") return blocked("الشعر متضرر بوضوح؛ ما بنعمل إزالة لون 0/0 قبل تقييم حالته.");
  if (condition === "ELASTIC_OR_BREAKING") return blocked("الشعر مطاطي أو بيقطع؛ ممنوع إزالة لون 0/0 ويلزم تقييم وعلاج قبل أي خلطة.");
  if (values.porosity !== "LOW" && values.porosity !== "NORMAL") return blocked("حددي مسامية الشعر قبل إزالة اللون.");
  if (condition !== "HEALTHY" && !(strength === "LIGHT" && condition === "DRY_OR_SLIGHTLY_DAMAGED")) return blocked("حالة الشعر تحتاج تقييماً قبل إزالة اللون.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0) return blocked("أدخلي وزناً موجباً لـ0/0 قبل عرض إزالة اللون.");
  const zeroGrams = Number((Math.round(totalWeight * 10) / 10).toFixed(1));
  if (zeroGrams <= 0) return blocked("وزن 0/0 بعد التقريب يجب أن يكون أكبر من صفر.");
  const oxidantVolume = strength === "LIGHT" ? 20 : 30;
  const checkpoint = strength === "LIGHT" ? 15 : 10;
  const maximum = strength === "LIGHT" ? 25 : 20;
  const oxidantGrams = Number((zeroGrams * 2).toFixed(1));
  const note = "بيخفف اللون الصناعي تدريجياً؛ مش سحب لون ومش مضمون يوصل لدرجة معينة.";
  return {
    status: "DIRECT_MATCH",
    formula: [{ code: "0/0", fraction: { numerator: 1, denominator: 1 }, grams: zeroGrams, explanation: "0/0 لتخفيف اللون الصناعي تدريجياً." }],
    mixingRatio: "1:2", oxidantGrams, oxidantVolume,
    processingTimeMin: checkpoint, processingTimeMax: maximum, processingCheckpointMinutes: checkpoint,
    explanation: [note], approvedForFormulaExecution: false, salonNote: note,
  };
}

function deriveEmployeeInputBase(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  if (values.serviceType === "CLEAR_GLOSS") return deriveClearGlossResult(values, totalWeight);
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetNumber = Number(values.targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult((values.serviceType ?? "DYE") === "TONER"
    ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."
    : values.serviceType === "CHROMA"
      ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل الكروما."
      : "وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if ((values.serviceType ?? "DYE") === "CHROMA") {
    return deriveChromaResult(values, totalWeight, currentLevel, values.targetReflection);
  }
  if ((values.serviceType ?? "DYE") === "TONER") {
    const tonerCode = values.targetReflection === "NATURAL" ? "" : `${values.targetLevel}${values.targetReflection}`;
    return deriveTonerResult(values, totalWeight, currentLevel, tonerCode);
  }
  if (targetNumber !== 12 && hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(targetNumber) && targetNumber > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط."],
      approvedForFormulaExecution: false,
    };
  }
  const isWholeLevel = Number.isInteger(targetNumber);
  const isValidQuarterLevel = Number.isFinite(targetNumber) &&
    Number.isInteger(targetNumber * 4) &&
    !isWholeLevel &&
    targetNumber > 1 && targetNumber < 10;
  if (!Number.isFinite(targetNumber) ||
      (isWholeLevel ? targetNumber < 1 || (targetNumber > 10 && targetNumber !== 12) : !isValidQuarterLevel)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["اختاري مستوى صحيحاً من 1 إلى 12 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."],
      approvedForFormulaExecution: false,
    };
  }

  if (!values.hairHistory && targetNumber !== 12) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null, stubbornGrey: values.stubbornGrey === true, greyDistributionLevel: 0,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    };
  }
  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  const lighteningBlock = (target: number): EmployeeInputResult | null => {
    if (currentLevel === null) return null;
    const targetLift = target - currentLevel;
    const previousColorOrLightening = values.hairHistory === "PREVIOUSLY_COLORED" ||
      values.hairHistory === "PREVIOUSLY_LIGHTENED";
    if (previousColorOrLightening && targetLift > 0) {
      return {
        status: "NEEDS LIGHTENING ASSESSMENT", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
        approvedForFormulaExecution: false,
        blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED",
      };
    }
    if (values.hairHistory === "NATURAL" && targetLift > 3) {
      return {
        status: "NEEDS LIGHTENING ASSESSMENT", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: ["التفتيح المطلوب أكثر من 3 درجات، خارج قدرة الدرجات العادية في هذا المسار."],
        approvedForFormulaExecution: false,
        blockingReason: "NATURAL_LIFT_EXCEEDS_THREE_LEVELS",
      };
    }
    return null;
  };
  if (isWholeLevel) {
    const targetCode = `${targetNumber}${suffix}`;
    const selectedReflectionIsAvailable = targetReflectionOptionsForLevel(values.targetLevel)
      .some((option) => option.value === values.targetReflection);
    if (!selectedReflectionIsAvailable || !catalogHasOrdinaryEmployeeShade(targetCode)) {
      return {
        status: "NOT IN CATALOG", formula: null,
        mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
        explanation: [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`],
        approvedForFormulaExecution: false,
      };
    }

    if (targetNumber === 12) {
      const level12Result = deriveLevel12UltraBlonde(values, totalWeight, currentLevel, targetCode);
      return hasSelectedCorrectorReinforcement(values) && level12Result.status === "DIRECT_MATCH"
        ? correctorReinforcementAssessment("مستوى 12 ما بينضاف إله مصحح تقوية؛ يلزم تقييم مصحح.")
        : level12Result;
    }

    if (values.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel !== null &&
        currentLevel - targetNumber > 2) {
      const repigmentationResult = deriveRepigmentationPlan(values, totalWeight, currentLevel, targetNumber, suffix);
      return hasSelectedCorrectorReinforcement(values) && repigmentationResult.status === "READY_WITH_REPIGMENTATION_PLAN"
        ? correctorReinforcementAssessment("مع إعادة التصبغ ما بنضيف مصحح تقوية؛ يلزم تقييم مصحح.")
        : repigmentationResult;
    }
    const blockedForLightening = lighteningBlock(targetNumber);
    if (blockedForLightening) return blockedForLightening;
    const result = deriveChemicalBrain({
      currentHairColor: values.currentShadeCode,
      targetColor: targetCode,
      greyPercentage: values.greyPercentage,
      porosity: values.porosity,
    });
    return applyAutomaticCorrectors(
      addHairConditionWarning(applyEmployeeOxidantSelection(applyEmployeeStubbornGreyDistribution(presentEmployeeInputResult(result, suffix, totalWeight), values.greyPercentage, values.stubbornGrey === true, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage, values.stubbornGrey === true, hairCondition), hairCondition),
      values, currentLevel, targetNumber, totalWeight,
    );
  }

  const lowerLevel = Math.floor(targetNumber);
  const expectedCodes = [`${lowerLevel}${suffix}`, `${lowerLevel + 1}${suffix}`];
  if (!expectedCodes.every(catalogHasShade)) {
    return {
      status: "NOT IN CATALOG", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: [`أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${expectedCodes.join(" و")}.`],
      approvedForFormulaExecution: false,
    };
  }

  if (values.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel !== null &&
      currentLevel - targetNumber > 2) {
    const repigmentationResult = deriveRepigmentationPlan(values, totalWeight, currentLevel, targetNumber, suffix);
    return hasSelectedCorrectorReinforcement(values) && repigmentationResult.status === "READY_WITH_REPIGMENTATION_PLAN"
      ? correctorReinforcementAssessment("مع إعادة التصبغ ما بنضيف مصحح تقوية؛ يلزم تقييم مصحح.")
      : repigmentationResult;
  }
  const blockedForLightening = lighteningBlock(targetNumber);
  if (blockedForLightening) return blockedForLightening;
  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: suffix ? `${values.targetLevel}${suffix}` : values.targetLevel,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });
    return applyAutomaticCorrectors(
      addHairConditionWarning(applyEmployeeOxidantSelection(applyEmployeeStubbornGreyDistribution(presentEmployeeInputResult(result, suffix, totalWeight), values.greyPercentage, values.stubbornGrey === true, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage, values.stubbornGrey === true, hairCondition), hairCondition),
      values, currentLevel, targetNumber, totalWeight,
    );
}


function zeroZeroAssessmentResult(message: string): EmployeeInputResult {
  return {
    status: "يلزم تقييم قبل استعمال 0/0", formula: null, mixingRatio: null, oxidantGrams: null,
    oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
    processingCheckpointMinutes: null, explanation: [message], approvedForFormulaExecution: false,
  };
}

function applyEmployeeZeroZero(
  result: EmployeeInputResult,
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  const use = values.zeroZeroUse ?? "NONE";
  if (use === "NONE" || (values.serviceType ?? "DYE") !== "DYE") return result;
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const grey = values.greyPercentage;
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetLevel = Number(values.targetLevel);
  const resistantGrey = use === "RESISTANT_GREY";
  const dilution = use === "LIGHT_DILUTION" || use === "STRONG_DILUTION";
  const blocked = (message: string) => zeroZeroAssessmentResult(message);

  if ((values.serviceType ?? "DYE") !== "DYE") return blocked("خيار 0/0 متاح مع الصبغة فقط.");
  if (targetLevel === 12) return result;
  if (result.repigmentationStep !== undefined || result.status === "READY_WITH_REPIGMENTATION_PLAN") return blocked("مع إعادة التصبغ ما بنضيف 0/0؛ يلزم تقييم الخلطة.");
  const lighteningEnhancement = use === "LIGHTENING_ENHANCEMENT";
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
  if (resistantGrey && (grey <= 0 || values.stubbornGrey !== true)) return blocked("مساعدة الشيب العنيد بدها شيب موجود وخيار الشيب العنيد مفعّل.");
  if (dilution && grey !== 0) return blocked("تخفيف اللون متاح لما تكون نسبة الشيب 0% فقط.");
  if (dilution && values.porosity !== "LOW" && values.porosity !== "NORMAL") return blocked("المسامية العالية بدها تقييم قبل تخفيف اللون.");
  if (dilution && (currentLevel === null || !Number.isFinite(targetLevel) || targetLevel < currentLevel)) return blocked("تخفيف اللون ما بناسب هدف أغمق من اللون الحالي.");
  if (totalWeight === null || !Number.isFinite(totalWeight) || totalWeight <= 0 || !Number.isInteger(totalWeight * 10) ||
      !result.formula || (result.status !== "DIRECT_MATCH" && result.status !== "DERIVED_FRACTIONAL_LEVEL") ||
      result.formula.some((part) => part.grams === null || part.code === "0/0")) {
    return blocked(totalWeight !== null && Number.isFinite(totalWeight) && !Number.isInteger(totalWeight * 10) ? "وزن اللون لازم يكون بمضاعفات 0.1 غ قبل إضافة 0/0." : "ما في خلطة صبغة أصلية مكتملة نقدر نعدّلها بأمان؛ يلزم تقييم.");
  }
  const containsCorrector = result.formula.some((part) => catalogHasCorrector(part.code));
  const automaticPlan = automaticCorrectorPlan(targetLevel, values.targetReflection);
  const automaticCorrectorRequired = values.hairHistory === "NATURAL" &&
    values.porosity !== "UNKNOWN" && Number.isInteger(targetLevel) &&
    targetLevel >= 5 && targetLevel <= 10 && currentLevel !== null &&
    targetLevel - currentLevel >= 2 && automaticPlan !== null &&
    automaticPlan.codes.every(catalogHasCorrector);
  const blocksAutomaticCorrectorCoexistence = use !== "LIGHTENING_ENHANCEMENT";
  if (blocksAutomaticCorrectorCoexistence && (containsCorrector || automaticCorrectorRequired)) {
    return blocked("الخلطة الأصلية بدها مصحح تلقائي؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
  }
  if (result.mixingRatio !== "1:1" || result.oxidantGrams === null || result.oxidantVolume === null ||
      result.processingTimeMin === null || result.processingTimeMax === null ||
      result.processingCheckpointMinutes === null) return blocked("بيانات خلطة الصبغة الأصلية مش مكتملة؛ ما بنقدر نضيف 0/0.");

  const percentage = resistantGrey ? 10 : use === "LIGHT_DILUTION" ? 20 : lighteningEnhancement ? (100 / 6) : 50;
  const zeroZeroGrams = Number((totalWeight * percentage / 100).toFixed(1));
  const originalTargetGrams = Number((totalWeight - zeroZeroGrams).toFixed(1));
  const originalTotal = result.formula.reduce((sum, part) => sum + (part.grams ?? 0), 0);
  if (originalTotal <= 0 || originalTargetGrams <= 0) return blocked("ما قدرنا نوزّع وزن اللون بشكل صحيح؛ يلزم تقييم.");
  const scaled = result.formula.map((part) => Math.round(((part.grams ?? 0) * originalTargetGrams / originalTotal) * 10) / 10);
  const scaledTotal = scaled.reduce((sum, grams) => sum + grams, 0);
  const roundingDifference = Number((originalTargetGrams - scaledTotal).toFixed(1));
  const largestIndex = scaled.reduce((largest, grams, index, all) => grams > (all[largest] ?? 0) ? index : largest, 0);
  const formula = result.formula.map((part, index) => {
    const grams = Number(((scaled[index] ?? 0) + (index === largestIndex ? roundingDifference : 0)).toFixed(1));
    return { ...part, fraction: { numerator: Math.round(grams / totalWeight * 1_000_000), denominator: 1_000_000 }, grams };
  });
  formula.push({
    code: "0/0",
    fraction: { numerator: Math.round(zeroZeroGrams / totalWeight * 1_000_000), denominator: 1_000_000 },
    grams: zeroZeroGrams,
    explanation: resistantGrey ? "0/0 للمساعدة على اختراق الشيب العنيد." : lighteningEnhancement ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب." : "0/0 لتخفيف اللون.",
  });
  const baseSalonNote = resistantGrey
    ? "0/0 للمساعدة على اختراق الشيب العنيد، دون وعد بتغطية كاملة."
    : "النتيجة بتكون أخف وأفتح من الدرجة المختارة، بدون تحديد درجة رقمية.";
  const oxidantGrams = lighteningEnhancement
    ? Number((originalTargetGrams + zeroZeroGrams * 2).toFixed(1))
    : totalWeight;
  const salonNote = lighteningEnhancement
    ? "0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب، دون وعد بدرجة إضافية أو نتيجة مضمونة."
    : baseSalonNote;
  return { ...result, formula, oxidantGrams, salonNote,
    explanation: [...result.explanation, salonNote], approvedForFormulaExecution: false };
}

/** Applies the optional 0/0 adjustment only after the existing dye formula is fully derived. */
export function deriveEmployeeInput(values: EmployeeInputValues, totalWeight: number | null): EmployeeInputResult {
  if (values.serviceType === "FANTASY_PASTEL") return deriveFantasyPastelResult(values, totalWeight);
  if (values.serviceType === "CLEAR_GLOSS") return deriveClearGlossResult(values, totalWeight);
  if (values.serviceType === "TONE_ON_TONE_STRANDS") return deriveToneOnToneStrandsResult(values, totalWeight);
  if (values.serviceType === "ZERO_ZERO_COLOUR_REMOVAL") return deriveZeroZeroColourRemovalResult(values, totalWeight);
  return applyEmployeeZeroZero(deriveEmployeeInputBase(values, totalWeight), values, totalWeight);
}


export interface EmployeeInputZoneValues {
  serviceType?: EmployeeServiceType;
  longHairDilution?: boolean;
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  greyPercentage: number | null;
  porosity: HairPorosity;
  weight: number | null;
  stubbornGrey?: boolean;
  hairCondition?: EmployeeHairCondition;
  correctorReinforcement?: EmployeeCorrectorReinforcement;
  zeroZeroUse?: EmployeeZeroZeroUse;
}

function blockedZoneResult(explanation: string): EmployeeInputResult {
  return {
    status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null,
    oxidantGrams: null, oxidantVolume: null, processingTimeMin: null,
    processingTimeMax: null, processingCheckpointMinutes: null, stubbornGrey: false, greyDistributionLevel: 0, explanation: [explanation], approvedForFormulaExecution: false,
  };
}

function deriveEmployeeZone(
  zoneName: "الجذور" | "الأطوال",
  values: EmployeeInputZoneValues,
  targetLevel: string,
  targetReflection: string,
): EmployeeInputResult {
  if (values.serviceType === "CLEAR_GLOSS") return blockedZoneResult("الغلوس الشفاف متاح كخدمة كاملة مستقلة فقط.");
  if (values.serviceType === "FANTASY_PASTEL") return blockedZoneResult("فانتازيا باستيل 0/0 متاحة كخدمة كاملة مستقلة فقط.");
  if (values.serviceType === "TONE_ON_TONE_STRANDS") return blockedZoneResult("خصل tone-on-tone 0/0 متاحة كخدمة كاملة مستقلة فقط.");
  if (values.serviceType === "ZERO_ZERO_COLOUR_REMOVAL") return blockedZoneResult("إزالة لون 0/0 متاحة كخدمة كاملة مستقلة فقط.");
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const numericTargetLevel = Number(targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult(values.serviceType === "TONER"
    ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."
    : values.serviceType === "CHROMA"
      ? "وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل الكروما."
      : "وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if (values.serviceType === "CHROMA") {
    if (!chromaShadeCodes.includes(targetReflection) || !catalogHasChromaShade(targetReflection)) {
      return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
        processingCheckpointMinutes: null, explanation: [`كود الكروما غير موجود ضمن أكواد عائلة Chroma المؤهلة: ${targetReflection}.`],
        approvedForFormulaExecution: false };
    }
  }
  if (values.serviceType === "TONER") {
    const tonerCode = `${targetLevel}${targetReflection}`;
    if (!tonerShadeCodes.some((code) => code === tonerCode) || catalogShadeLevel(tonerCode) !== 10 || !catalogHasTonerShade(tonerCode)) {
      return { status: "NOT IN CATALOG", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
        processingCheckpointMinutes: null, explanation: [`كود التونر غير موجود ضمن أكواد عائلة Toners المؤهلة: ${tonerCode}.`],
        approvedForFormulaExecution: false };
    }
  }
  if (values.serviceType !== "TONER" && numericTargetLevel !== 12 && hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(numericTargetLevel) && numericTargetLevel > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (values.weight === null || !Number.isFinite(values.weight) || values.weight <= 0) {
    return blockedZoneResult(`وزن صبغة ${zoneName} يجب أن يكون أكبر من صفر.`);
  }
  if ((!values.hairHistory && targetLevel !== "12") || !values.currentShadeCode || values.greyPercentage === null ||
      !Number.isFinite(values.greyPercentage) || values.porosity === "UNKNOWN" ||
      !targetLevel || !targetReflection) {
    return blockedZoneResult(`أكملي تشخيص ${zoneName} والهدف المشترك قبل الاشتقاق.`);
  }
  const result = deriveEmployeeInput({
    serviceType: values.serviceType ?? "DYE",
    hairHistory: values.hairHistory, currentShadeCode: values.currentShadeCode,
    targetLevel, targetReflection, greyPercentage: values.greyPercentage, porosity: values.porosity, stubbornGrey: values.stubbornGrey === true,
    longHairDilution: values.longHairDilution === true, hairCondition,
    ...(values.correctorReinforcement ? { correctorReinforcement: values.correctorReinforcement } : {}),
    zeroZeroUse: values.zeroZeroUse ?? "NONE",
  }, values.weight);
  if (!result.formula) return result;
  const componentTotal = result.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0);
  if (result.formula.some((component) => component.grams === null) ||
      Math.abs(componentTotal - values.weight) > 0.000001) {
    return blockedZoneResult(`مجموع مكونات خلطة ${zoneName} لا يساوي وزن الصبغة المدخل؛ أوقفي الاشتقاق.`);
  }
  if ((result.mixingRatio !== "1:1" && result.mixingRatio !== "1:2") || result.oxidantGrams === null ||
      result.oxidantVolume === null || result.processingTimeMin === null ||
      result.processingTimeMax === null || result.processingCheckpointMinutes === null) {
    return blockedZoneResult(`لا تتوفر بيانات تنفيذ مكتملة لخلطة ${zoneName}؛ أوقفي العمل.`);
  }
  return addHairConditionWarning(result, hairCondition);
}

function isExecutableEmployeeInputResult(
  result: EmployeeInputResult,
): result is EmployeeInputExecutableResult {
  return result.formula !== null &&
    result.formula.length > 0 &&
    result.formula.every((component) => typeof component.grams === "number") &&
    (result.mixingRatio === "1:1" || result.mixingRatio === "1:2") &&
    result.oxidantGrams !== null &&
    result.oxidantVolume !== null &&
    result.processingTimeMin !== null &&
    result.processingTimeMax !== null &&
    typeof result.processingCheckpointMinutes === "number";
}

/** Reuses the existing single-region derivation independently for roots and lengths. */
export function deriveEmployeeInputZones(
  target: {
    targetLevel: string;
    targetReflection: string;
    serviceType?: EmployeeServiceType;
    lengthsServiceType?: EmployeeServiceType;
    lengthsTargetLevel?: string;
    lengthsTargetReflection?: string;
    correctorReinforcement?: EmployeeCorrectorReinforcement;
  },
  roots: EmployeeInputZoneValues,
  lengths: EmployeeInputZoneValues,
): EmployeeInputZonesResult {
  const rootServiceType = target.serviceType ?? "DYE";
  const rootsResult = deriveEmployeeZone("الجذور", {
    ...roots, serviceType: rootServiceType,
    ...(rootServiceType === "DYE" && target.correctorReinforcement ? { correctorReinforcement: target.correctorReinforcement } : {}),
  }, target.targetLevel, target.targetReflection);
  const lengthsServiceType = rootServiceType === "DYE" ? (target.lengthsServiceType ?? "DYE") : rootServiceType;
  const lengthsResult = deriveEmployeeZone("الأطوال", {
    ...lengths, serviceType: lengthsServiceType,
    ...(rootServiceType === "DYE" && lengthsServiceType === "DYE" && target.correctorReinforcement
      ? { correctorReinforcement: target.correctorReinforcement } : {}),
  }, target.lengthsTargetLevel ?? target.targetLevel, target.lengthsTargetReflection ?? target.targetReflection);

  if (rootServiceType === "DYE" && lengthsServiceType !== "DYE" && rootsResult.status === "READY_WITH_REPIGMENTATION_PLAN") {
    const explanation = "مع إعادة تصبغ الجذور ما بنركّب تونر أو Chroma للأطوال بنفس الشغل؛ يلزم تقييم.";
    return {
      roots: null, lengths: null,
      blockedZones: [{ zone: "الجذور", status: "NEEDS REPIGMENTATION ASSESSMENT", explanation: [explanation] }],
      executionReady: false, totalDyeGrams: null, totalOxidantGrams: null,
      productTotals: null, oxidantTotals: null, startOrder: null, staggerMinutes: null, applicationInstruction: null,
    };
  }
  const rootsReady = isExecutableEmployeeInputResult(rootsResult);
  const lengthsReady = isExecutableEmployeeInputResult(lengthsResult);
  if (!rootsReady || !lengthsReady) {
    const blockedZoneInputs: Array<{ zone: "الجذور" | "الأطوال"; result: EmployeeInputResult; ready: boolean }> = [
      { zone: "الجذور", result: rootsResult, ready: rootsReady },
      { zone: "الأطوال", result: lengthsResult, ready: lengthsReady },
    ];
    const blockedZones = blockedZoneInputs.filter(({ ready }) => !ready)
      .map(({ zone, result }) => ({
        zone, status: result.status, explanation: result.explanation,
      }));
    return {
      roots: null, lengths: null, blockedZones, executionReady: false,
      totalDyeGrams: null, totalOxidantGrams: null, productTotals: null, oxidantTotals: null, startOrder: null,
      staggerMinutes: null, applicationInstruction: null,
    };
  }
  const rootsCheckpoint = rootsResult.processingCheckpointMinutes;
  const lengthsCheckpoint = lengthsResult.processingCheckpointMinutes;
  const rootsDuration = rootsResult.totalProcessingMinutes ?? rootsCheckpoint;
  const lengthsDuration = lengthsResult.totalProcessingMinutes ?? lengthsCheckpoint;
  const mixedService = rootServiceType === "DYE" && (lengthsServiceType === "TONER" || lengthsServiceType === "CHROMA");
  const staggerMinutes = mixedService ? Math.max(0, rootsDuration - lengthsDuration) : Math.abs(rootsDuration - lengthsDuration);
  const startOrder: "ROOTS_FIRST" | "LENGTHS_FIRST" | "TOGETHER" = mixedService ? "ROOTS_FIRST" : rootsDuration === lengthsDuration ? "TOGETHER"
    : rootsDuration > lengthsDuration ? "ROOTS_FIRST" : "LENGTHS_FIRST";
  const applicationInstruction = mixedService
    ? staggerMinutes > 0 ? `بلشي بالجذور، وبعد ${staggerMinutes} دقيقة حطي الأطوال` : "حطي الجذور والأطوال ورا بعض"
    : startOrder === "TOGETHER" ? "بلشي بالجذور والأطوال مع بعض بنفس الوقت."
      : startOrder === "ROOTS_FIRST"
        ? `بلشي بالجذور، وبعد ${staggerMinutes} دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.`
        : `بلشي بالأطوال، وبعد ${staggerMinutes} دقيقة حطي الجذور، حتى توصلوا لنقطة الفحص مع بعض.`;
  const rootsDyeGrams = rootsResult.formula.reduce((sum, component) => sum + component.grams, 0) +
    (rootsResult.repigmentationStep?.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0) ?? 0);
  const lengthsDyeGrams = lengthsResult.formula.reduce((sum, component) => sum + component.grams, 0) +
    (lengthsResult.repigmentationStep?.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0) ?? 0);
  const productParts = [
    ...rootsResult.formula.map((part) => ({ code: part.code, grams: part.grams })),
    ...lengthsResult.formula.map((part) => ({ code: part.code, grams: part.grams })),
    ...(rootsResult.repigmentationStep?.formula.filter((part) => part.grams !== null).map((part) => ({ code: part.code, grams: part.grams ?? 0 })) ?? []),
    ...(lengthsResult.repigmentationStep?.formula.filter((part) => part.grams !== null).map((part) => ({ code: part.code, grams: part.grams ?? 0 })) ?? []),
  ];
  const productTotals = productParts.reduce<Array<{ code: string; grams: number }>>((totals, part) => {
    const current = totals.find((entry) => entry.code === part.code);
    if (current) current.grams += part.grams;
    else totals.push({ code: part.code, grams: part.grams });
    return totals;
  }, []);
  const oxygenParts = [rootsResult, lengthsResult].flatMap((zone) => [
    ...(zone.oxidantVolume !== null ? [{ volume: zone.oxidantVolume, grams: zone.oxidantGrams }] : []),
    ...(zone.repigmentationStep ? [{ volume: zone.repigmentationStep.oxidantVolume, grams: zone.repigmentationStep.oxidantGrams }] : []),
  ]);
  const oxidantTotals = oxygenParts.reduce<Array<{ volume: 5 | 10 | 20 | 30 | 40; grams: number }>>((totals, part) => {
    const current = totals.find((entry) => entry.volume === part.volume);
    if (current) current.grams += part.grams;
    else totals.push({ volume: part.volume, grams: part.grams });
    return totals;
  }, []);
  const soleOxidantTotal = oxidantTotals.length === 1 ? oxidantTotals[0] : undefined;
  const totalOxidantGrams = mixedService ? soleOxidantTotal?.grams ?? null
    : rootsResult.oxidantGrams + (rootsResult.repigmentationStep?.oxidantGrams ?? 0) +
      lengthsResult.oxidantGrams + (lengthsResult.repigmentationStep?.oxidantGrams ?? 0);
  return {
    roots: rootsResult, lengths: lengthsResult, blockedZones: [], executionReady: true,
    totalDyeGrams: rootsDyeGrams + lengthsDyeGrams,
    totalOxidantGrams,
    productTotals, oxidantTotals, startOrder, staggerMinutes, applicationInstruction,
  };
}
