import {
  deriveChemicalBrain,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import { catalogHasShade } from "./employee-input-catalog.js";
import { presentEmployeeInputResult, type EmployeeInputResult } from "./employee-input-result.js";

export type { EmployeeInputResult, EmployeeInputStatus } from "./employee-input-result.js";

export interface EmployeeInputValues {
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
}

export function deriveEmployeeInput(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  if (totalWeight !== null && (!Number.isFinite(totalWeight) || totalWeight <= 0)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      explanation: ["أدخلي وزناً كلياً موجباً، أو اتركي الحقل فارغاً لعرض الكسور فقط."],
      approvedForFormulaExecution: false,
    };
  }
  const targetNumber = Number(values.targetLevel);
  if (!Number.isFinite(targetNumber) || targetNumber <= 1 || targetNumber >= 12 ||
      Number.isInteger(targetNumber)) {
    return {
      status: "BLOCKED - NO VALID DERIVATION", formula: null,
      mixingRatio: null, oxidantGrams: null,
      explanation: ["اختاري مستوى كسرياً صالحاً بين درجتين متجاورتين."],
      approvedForFormulaExecution: false,
    };
  }

  const lowerLevel = Math.floor(targetNumber);
  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  const expectedCodes = [`${lowerLevel}${suffix}`, `${lowerLevel + 1}${suffix}`];
  if (!expectedCodes.every(catalogHasShade)) {
    return {
      status: "NOT IN CATALOG", formula: null,
      mixingRatio: null, oxidantGrams: null,
      explanation: [`أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${expectedCodes.join(" و")}.`],
      approvedForFormulaExecution: false,
    };
  }

  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: suffix ? `${values.targetLevel}${suffix}` : values.targetLevel,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });
  return presentEmployeeInputResult(result, suffix, totalWeight);
}
