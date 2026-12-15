import {
  APPROVED_FOR_FORMULA_EXECUTION,
  deriveChemicalBrain,
  type ChemicalBrainComponent,
  type HairPorosity,
} from "../domain/formula/chemical-brain.js";
import { catalogHasShade } from "./employee-input-catalog.js";

export type EmployeeInputStatus =
  | "DERIVED_FRACTIONAL_LEVEL"
  | "DIRECT_MATCH"
  | "NEEDS LIGHTENING FIRST"
  | "NOT IN CATALOG"
  | "BLOCKED - NO VALID DERIVATION";

export interface EmployeeInputValues {
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number;
  porosity: HairPorosity;
}

export interface EmployeeInputResult {
  status: EmployeeInputStatus;
  formula: Array<ChemicalBrainComponent & { grams: number | null }> | null;
  explanation: string[];
  approvedForFormulaExecution: false;
}

function blocked(status: EmployeeInputStatus, explanation: string[]): EmployeeInputResult {
  return { status, formula: null, explanation, approvedForFormulaExecution: false };
}

function reflectionSuffix(code: string): string {
  const slash = code.indexOf("/");
  return slash === -1 ? "" : code.slice(slash);
}

export function deriveEmployeeInput(
  values: EmployeeInputValues,
  totalWeight: number | null,
): EmployeeInputResult {
  const targetNumber = Number(values.targetLevel);
  if (!Number.isFinite(targetNumber) || targetNumber <= 1 || targetNumber >= 12 || Number.isInteger(targetNumber)) {
    return blocked("BLOCKED - NO VALID DERIVATION", ["اختاري مستوى كسرياً صالحاً بين درجتين متجاورتين."]);
  }
  const lowerLevel = Math.floor(targetNumber);
  const upperLevel = lowerLevel + 1;
  const suffix = values.targetReflection === "NATURAL" ? "" : values.targetReflection;
  const expectedCodes = [`${lowerLevel}${suffix}`, `${upperLevel}${suffix}`];

  if (!expectedCodes.every(catalogHasShade)) {
    return blocked("NOT IN CATALOG", [
      `أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: ${expectedCodes.join(" و")}.`,
    ]);
  }

  const result = deriveChemicalBrain({
    currentHairColor: values.currentShadeCode,
    targetColor: values.targetLevel,
    greyPercentage: values.greyPercentage,
    porosity: values.porosity,
  });

  if (!result.formula) {
    return blocked(result.status, result.explanation);
  }

  const unsupportedReflection = result.formula.some(
    (component) => reflectionSuffix(component.code) !== suffix,
  );
  if (unsupportedReflection) {
    return blocked("BLOCKED - NO VALID DERIVATION", [
      "المحرك الحالي لم يشتق الانعكاس الذي اخترتِه. لا يمكن عرض مكونات بدرجة انعكاس مختلفة على أنها خلطة صحيحة.",
      "يلزم تطوير واعتماد دعم مزج الانعكاسات قبل عرض هذه التركيبة.",
    ]);
  }

  if (!result.formula.every((component) => catalogHasShade(component.code))) {
    return blocked("NOT IN CATALOG", ["يوجد مكوّن ناتج غير موجود في كتالوج Moda&Styling."]);
  }

  const fractionTotal = result.formula.reduce(
    (sum, component) => sum + component.fraction.numerator / component.fraction.denominator,
    0,
  );
  if (Math.abs(fractionTotal - 1) > 0.000001) {
    return blocked("BLOCKED - NO VALID DERIVATION", [
      "مجموع كسور المكونات لا يساوي الوزن الكلي؛ لن يتم تحويلها إلى غرامات.",
    ]);
  }

  return {
    status: result.status,
    formula: result.formula.map((component) => ({
      ...component,
      grams: totalWeight !== null && Number.isFinite(totalWeight) && totalWeight > 0
        ? totalWeight * component.fraction.numerator / component.fraction.denominator
        : null,
    })),
    explanation: result.explanation,
    approvedForFormulaExecution: APPROVED_FOR_FORMULA_EXECUTION,
  };
}
