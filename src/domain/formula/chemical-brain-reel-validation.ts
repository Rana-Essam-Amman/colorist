import reelEvidence from "../../../data/elgon/evidence/user-verified-instagram-mixing-observations.json";
import type { ChemicalBrainResult } from "./chemical-brain";

export type ReelComparisonStatus = "COMPATIBLE" | "DIFFERENT" | "NOT_COMPARABLE";

export interface ReelComparison {
  status: ReelComparisonStatus;
  comparedReferenceId: "USER-IG-MIX-003";
  excludedReferenceIds: ["USER-IG-MIX-001", "USER-IG-MIX-002", "USER-IG-MIX-004"];
  detail: string;
}

/**
 * Validation-only adapter. It is intentionally not imported by chemical-brain.ts.
 * Only Reel #3 has explicit fractions and Moda&Styling components. Reels #1/#2
 * have no fractions; Reel #4 contains Tonalight and is excluded from Moda checks.
 */
export function compareDerivedResultWithReelLogic(result: ChemicalBrainResult): ReelComparison {
  if (!result.formula || result.formula.length === 0) {
    return {
      status: "NOT_COMPARABLE",
      comparedReferenceId: "USER-IG-MIX-003",
      excludedReferenceIds: ["USER-IG-MIX-001", "USER-IG-MIX-002", "USER-IG-MIX-004"],
      detail: "لا توجد خلطة مشتقة للمقارنة؛ أمثلة الريلز لم تُستخدم لتوليد النتيجة.",
    };
  }

  const reference = reelEvidence.observations.find((item) => item.id === "USER-IG-MIX-003");
  if (!reference || !("fractionsAsSupplied" in reference) || !Array.isArray(reference.fractionsAsSupplied)) {
    return {
      status: "NOT_COMPARABLE",
      comparedReferenceId: "USER-IG-MIX-003",
      excludedReferenceIds: ["USER-IG-MIX-001", "USER-IG-MIX-002", "USER-IG-MIX-004"],
      detail: "مثال التحقق الثالث لا يحمل كسوراً قابلة للمقارنة في ملف الأدلة.",
    };
  }

  const referenceComponents = reference.components as string[];
  const referenceFractions = reference.fractionsAsSupplied;
  const expected = referenceComponents.map((code, index) => ({
    code,
    fraction: referenceFractions[index],
  })).sort((a, b) => a.code.localeCompare(b.code));
  const actual = result.formula.map((component) => ({
    code: component.code,
    fraction: `${component.fraction.numerator}/${component.fraction.denominator}`,
  })).sort((a, b) => a.code.localeCompare(b.code));

  const compatible = expected.length === actual.length &&
    expected.every((item, index) => item.code === actual[index]?.code &&
      item.fraction === actual[index]?.fraction);

  return {
    status: compatible ? "COMPATIBLE" : "DIFFERENT",
    comparedReferenceId: "USER-IG-MIX-003",
    excludedReferenceIds: ["USER-IG-MIX-001", "USER-IG-MIX-002", "USER-IG-MIX-004"],
    detail: compatible
      ? "النتيجة متوافقة شكلياً مع مثال التحقق الثالث؛ لم تُنسخ نسب المثال إلى الحساب."
      : "النتيجة مختلفة عن مثال التحقق الثالث؛ المقارنة تشخيصية فقط ولا تعدّل الأكواد أو الكسور أو النتيجة.",
  };
}
