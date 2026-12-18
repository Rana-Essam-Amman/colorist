import {
  deriveChemicalBrain,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import {
  catalogHasOrdinaryEmployeeShade,
  catalogHasShade,
  catalogShadeLevel,
  targetReflectionOptionsForLevel,
  employeeNaturalCodeForLevel,
} from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputExecutableResult, type EmployeeInputResult, type EmployeeInputZonesResult } from "./employee-input-result.js";

export type { EmployeeInputExecutableResult, EmployeeInputResult, EmployeeInputStatus, EmployeeInputZonesResult } from "./employee-input-result.js";

export type EmployeeHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type EmployeeHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type EmployeeInputBlockingReason = "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" | "HAIR_CONDITION_REQUIRES_ASSESSMENT";

export interface EmployeeInputValues {
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
  stubbornGrey?: boolean;
  hairCondition?: EmployeeHairCondition;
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

export function deriveEmployeeInput(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const targetNumber = Number(values.targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult("وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if (hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(targetNumber) && targetNumber > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (!values.hairHistory) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null, stubbornGrey: values.stubbornGrey === true, greyDistributionLevel: 0,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    };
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
      (isWholeLevel ? targetNumber < 1 || targetNumber > 10 : !isValidQuarterLevel)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      processingCheckpointMinutes: null,
      explanation: ["اختاري مستوى صحيحاً من 1 إلى 10 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."],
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

    const blockedForLightening = lighteningBlock(targetNumber);
    if (blockedForLightening) return blockedForLightening;
    const result = deriveChemicalBrain({
      currentHairColor: values.currentShadeCode,
      targetColor: targetCode,
      greyPercentage: values.greyPercentage,
      porosity: values.porosity,
    });
    return addHairConditionWarning(applyEmployeeOxidantSelection(applyEmployeeStubbornGreyDistribution(presentEmployeeInputResult(result, suffix, totalWeight), values.greyPercentage, values.stubbornGrey === true, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage, values.stubbornGrey === true, hairCondition), hairCondition);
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

  const blockedForLightening = lighteningBlock(targetNumber);
  if (blockedForLightening) return blockedForLightening;
  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: suffix ? `${values.targetLevel}${suffix}` : values.targetLevel,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });
  return addHairConditionWarning(applyEmployeeOxidantSelection(applyEmployeeStubbornGreyDistribution(presentEmployeeInputResult(result, suffix, totalWeight), values.greyPercentage, values.stubbornGrey === true, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage, values.stubbornGrey === true, hairCondition), hairCondition);
}


export interface EmployeeInputZoneValues {
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  greyPercentage: number | null;
  porosity: HairPorosity;
  weight: number | null;
  stubbornGrey?: boolean;
  hairCondition?: EmployeeHairCondition;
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
  const hairCondition = values.hairCondition ?? "HEALTHY";
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
  const numericTargetLevel = Number(targetLevel);
  if (hairCondition === "ELASTIC_OR_BREAKING") return conditionAssessmentResult("وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة.");
  if (hairCondition === "CLEARLY_DAMAGED" && currentLevel !== null && Number.isFinite(numericTargetLevel) && numericTargetLevel > currentLevel) {
    return conditionAssessmentResult("وقفي، الشعر تالف بوضوح والهدف أفتح من اللون الحالي. بده تقييم قبل أي تفتيح.");
  }
  if (values.weight === null || !Number.isFinite(values.weight) || values.weight <= 0) {
    return blockedZoneResult(`وزن صبغة ${zoneName} يجب أن يكون أكبر من صفر.`);
  }
  if (!values.hairHistory || !values.currentShadeCode || values.greyPercentage === null ||
      !Number.isFinite(values.greyPercentage) || values.porosity === "UNKNOWN" ||
      !targetLevel || !targetReflection) {
    return blockedZoneResult(`أكملي تشخيص ${zoneName} والهدف المشترك قبل الاشتقاق.`);
  }
  const result = deriveEmployeeInput({
    hairHistory: values.hairHistory, currentShadeCode: values.currentShadeCode,
    targetLevel, targetReflection, greyPercentage: values.greyPercentage, porosity: values.porosity, stubbornGrey: values.stubbornGrey === true,
    hairCondition,
  }, values.weight);
  if (!result.formula) return result;
  const componentTotal = result.formula.reduce((sum, component) => sum + (component.grams ?? 0), 0);
  if (result.formula.some((component) => component.grams === null) ||
      Math.abs(componentTotal - values.weight) > 0.000001) {
    return blockedZoneResult(`مجموع مكونات خلطة ${zoneName} لا يساوي وزن الصبغة المدخل؛ أوقفي الاشتقاق.`);
  }
  if (result.mixingRatio !== "1:1" || result.oxidantGrams === null ||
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
    result.mixingRatio === "1:1" &&
    result.oxidantGrams !== null &&
    result.oxidantVolume !== null &&
    result.processingTimeMin !== null &&
    result.processingTimeMax !== null &&
    typeof result.processingCheckpointMinutes === "number";
}

/** Reuses the existing single-region derivation independently for roots and lengths. */
export function deriveEmployeeInputZones(
  target: { targetLevel: string; targetReflection: string },
  roots: EmployeeInputZoneValues,
  lengths: EmployeeInputZoneValues,
): EmployeeInputZonesResult {
  const rootsResult = deriveEmployeeZone("الجذور", roots, target.targetLevel, target.targetReflection);
  const lengthsResult = deriveEmployeeZone("الأطوال", lengths, target.targetLevel, target.targetReflection);
  const rootsReady = isExecutableEmployeeInputResult(rootsResult);
  const lengthsReady = isExecutableEmployeeInputResult(lengthsResult);
  if (!rootsReady || !lengthsReady) {
    const blockedZones = [
      { zone: "الجذور" as const, result: rootsResult, ready: rootsReady },
      { zone: "الأطوال" as const, result: lengthsResult, ready: lengthsReady },
    ].filter(({ ready }) => !ready)
      .map(({ zone, result }) => ({
        zone, status: result.status, explanation: result.explanation,
      }));
    return {
      roots: null, lengths: null, blockedZones, executionReady: false,
      totalDyeGrams: null, totalOxidantGrams: null, startOrder: null,
      staggerMinutes: null, applicationInstruction: null,
    };
  }
  const rootsCheckpoint = rootsResult.processingCheckpointMinutes;
  const lengthsCheckpoint = lengthsResult.processingCheckpointMinutes;
  const staggerMinutes = Math.abs(rootsCheckpoint - lengthsCheckpoint);
  const startOrder = rootsCheckpoint === lengthsCheckpoint ? "TOGETHER"
    : rootsCheckpoint > lengthsCheckpoint ? "ROOTS_FIRST" : "LENGTHS_FIRST";
  const applicationInstruction = startOrder === "TOGETHER"
    ? "حطي الجذور والأطوال مع بعض."
    : startOrder === "ROOTS_FIRST"
      ? `بلشي بالجذور، وبعد ${staggerMinutes} دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.`
      : `بلشي بالأطوال، وبعد ${staggerMinutes} دقيقة حطي الجذور، حتى توصلوا لنقطة الفحص مع بعض.`;
  const rootsDyeGrams = rootsResult.formula.reduce((sum, component) => sum + component.grams, 0);
  const lengthsDyeGrams = lengthsResult.formula.reduce((sum, component) => sum + component.grams, 0);
  return {
    roots: rootsResult, lengths: lengthsResult, blockedZones: [], executionReady: true,
    totalDyeGrams: rootsDyeGrams + lengthsDyeGrams,
    totalOxidantGrams: rootsResult.oxidantGrams + lengthsResult.oxidantGrams,
    startOrder, staggerMinutes, applicationInstruction,
  };
}
