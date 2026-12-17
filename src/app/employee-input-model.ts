import {
  deriveChemicalBrain,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import {
  catalogHasOrdinaryEmployeeShade,
  catalogHasShade,
  catalogShadeLevel,
  targetReflectionOptionsForLevel,
} from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputResult } from "./employee-input-result.js";

export type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";

export type EmployeeHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type EmployeeInputBlockingReason = "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS";

export interface EmployeeInputValues {
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
}


function applyEmployeeOxidantSelection(
  result: EmployeeInputResult,
  hairHistory: EmployeeHairHistory,
  currentLevel: number | null,
  targetLevel: number,
  greyPercentage: number,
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

  return { ...result, oxidantVolume, processingTimeMin, processingTimeMax };
}

export function deriveEmployeeInput(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  if (!values.hairHistory) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    };
  }
  if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
      explanation: ["أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط."],
      approvedForFormulaExecution: false,
    };
  }
  const targetNumber = Number(values.targetLevel);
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
      explanation: ["اختاري مستوى صحيحاً من 1 إلى 10 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."],
      approvedForFormulaExecution: false,
    };
  }

  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  const currentLevel = catalogShadeLevel(values.currentShadeCode);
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
    return applyEmployeeOxidantSelection(presentEmployeeInputResult(result, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage);
  }

  const lowerLevel = Math.floor(targetNumber);
  const expectedCodes = [`${lowerLevel}${suffix}`, `${lowerLevel + 1}${suffix}`];
  if (!expectedCodes.every(catalogHasShade)) {
    return {
      status: "NOT IN CATALOG", formula: null,
      mixingRatio: null, oxidantGrams: null,
      oxidantVolume: null, processingTimeMin: null, processingTimeMax: null,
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
  return applyEmployeeOxidantSelection(presentEmployeeInputResult(result, suffix, totalWeight), values.hairHistory, currentLevel, targetNumber, values.greyPercentage);
}
