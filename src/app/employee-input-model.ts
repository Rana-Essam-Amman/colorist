import {
  deriveChemicalBrain,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import {
  catalogHasOrdinaryEmployeeShade,
  catalogHasShade,
  targetReflectionOptionsForLevel,
  catalogShadeDepth,
} from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputResult } from "./employee-input-result.js";

export type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";

export type EmployeeHairHistory =
  | "NATURAL"
  | "PREVIOUSLY_COLORED"
  | "PREVIOUSLY_LIGHTENED";

export interface EmployeeInputValues {
  hairHistory: EmployeeHairHistory | null;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
}

function assessEmployeeLightening(
  values: EmployeeInputValues,
  targetLevel: number,
): EmployeeInputResult | null {
  const currentLevel = catalogShadeDepth(values.currentShadeCode);
  if (currentLevel === null) {
    return {
      status: "BLOCKED - NO VALID DERIVATION",
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      explanation: ["اختاري لون الشعر الحالي من كتالوج Moda&Styling قبل تقييم إمكانية التفتيح."],
      approvedForFormulaExecution: false,
    };
  }

  const lift = targetLevel - currentLevel;
  if ((values.hairHistory === "PREVIOUSLY_COLORED" ||
       values.hairHistory === "PREVIOUSLY_LIGHTENED") && lift > 0) {
    return {
      status: "NEEDS LIGHTENING ASSESSMENT",
      assessmentReason: "PREVIOUSLY_PROCESSED",
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
      approvedForFormulaExecution: false,
    };
  }

  if (values.hairHistory === "NATURAL" && lift > 3) {
    return {
      status: "NEEDS LIGHTENING ASSESSMENT",
      assessmentReason: "NATURAL_LIFT_OVER_THREE_LEVELS",
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      explanation: ["التفتيح المطلوب أكثر من 3 درجات، خارج قدرة الدرجات العادية في هذا المسار."],
      approvedForFormulaExecution: false,
    };
  }

  return null;
}

export function deriveEmployeeInput(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  if (!values.hairHistory) {
    return {
      status: "BLOCKED - NO VALID DERIVATION",
      formula: null,
      mixingRatio: null,
      oxidantGrams: null,
      explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
      approvedForFormulaExecution: false,
    };
  }

  if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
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
      explanation: ["اختاري مستوى صحيحاً من 1 إلى 10 أو مستوى كسرياً صالحاً بزيادات الربع ضمن النطاق المتاح."],
      approvedForFormulaExecution: false,
    };
  }

  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  if (isWholeLevel) {
    const targetCode = `${targetNumber}${suffix}`;
    const selectedReflectionIsAvailable = targetReflectionOptionsForLevel(values.targetLevel)
      .some((option) => option.value === values.targetReflection);
    if (!selectedReflectionIsAvailable || !catalogHasOrdinaryEmployeeShade(targetCode)) {
      return {
        status: "NOT IN CATALOG", formula: null,
        mixingRatio: null, oxidantGrams: null,
        explanation: [`كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: ${targetCode}.`],
        approvedForFormulaExecution: false,
      };
    }

    const lighteningAssessment = assessEmployeeLightening(values, targetNumber);
    if (lighteningAssessment) return lighteningAssessment;

    const result = deriveChemicalBrain({
      currentHairColor: values.currentShadeCode,
      targetColor: targetCode,
      greyPercentage: values.greyPercentage,
      porosity: values.porosity,
    });
    return presentEmployeeInputResult(result, suffix, totalWeight);
  }

  const lowerLevel = Math.floor(targetNumber);
  const expectedCodes = [`${lowerLevel}${suffix}`, `${lowerLevel + 1}${suffix}`];
  if (!expectedCodes.every(catalogHasShade)) {
    return {
      status: "NOT IN CATALOG", formula: null,
      mixingRatio: null, oxidantGrams: null,
      explanation: [`أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${expectedCodes.join(" و")}.`],
      approvedForFormulaExecution: false,
    };
  }

  const lighteningAssessment = assessEmployeeLightening(values, targetNumber);
  if (lighteningAssessment) return lighteningAssessment;

  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: suffix ? `${values.targetLevel}${suffix}` : values.targetLevel,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });
  return presentEmployeeInputResult(result, suffix, totalWeight);
}
