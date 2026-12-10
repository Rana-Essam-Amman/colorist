export type GreyServiceStrategy = "FULL_COVERAGE" | "GREY_BLENDING";
export type GreyZone = "roots" | "midLengths" | "ends";

export const GREY_ZONE_LABELS: Readonly<Record<GreyZone, string>> = {
  roots: "الجذور",
  midLengths: "منتصف الشعر",
  ends: "الأطراف"
};

export const GREY_STRATEGY_CATALOG_SCOPE = {
  colorLine: "MODA_STYLING",
  oxidantProduct: "OXI_CREAM",
  oxidantVolumes: [10, 20, 30, 40],
  bleachProducts: [
    "BLEACH_GREEN_STRONG",
    "BLEACH_PURPLE_ANTI_YELLOW",
    "BLEACH_GREEN_CLAY"
  ]
} as const;

export interface GreyStrategyDecision {
  status:
    | "NEEDS_CHOICE"
    | "NEEDS_GREY_PERCENT"
    | "INVALID_GREY_PERCENT"
    | "COVERAGE_REFERENCE_ONLY"
    | "BLENDING_ADOPTED_WORKING_RULE";
  strategy: GreyServiceStrategy | null;
  band: "0-40" | "41-70" | "71-100" | null;
  title: string;
  details: string[];
  provenance: "EXISTING_MODA_TABLE_IN_REVIEW" | "ADOPTED_WORKING_RULE - pending Elgon confirmation" | null;
  approved_for_formula_execution: false;
}

const blocked = (
  status: "NEEDS_CHOICE" | "NEEDS_GREY_PERCENT" | "INVALID_GREY_PERCENT",
  strategy: GreyServiceStrategy | null,
  title: string,
  details: string[]
): GreyStrategyDecision => ({
  status, strategy, band: null, title, details, provenance: null,
  approved_for_formula_execution: false
});

const descriptiveNaturalBalance = (band: "0-40" | "41-70" | "71-100"): string => {
  if (band === "0-40") return "الطبيعي جزء صغير مع الانعكاس المطلوب.";
  if (band === "41-70") return "الطبيعي جزء متوسط مع الانعكاس المطلوب.";
  return "الطبيعي غالب مع الانعكاس المطلوب.";
};

const doubleZeroEvidenceNote =
  "/00 مصنف في كتالوج Elgon ضمن Intense Naturals، و0/0 ضمن Correctors. هذا تصنيف وصفي فقط؛ لا يثبت دور /00 كـ Natural Base أو وزن تغطية. التعارض CNF-MODA-GREY-BASE-001 ما زال unresolved.";

export function resolveGreyStrategy(
  strategy: GreyServiceStrategy | null,
  greyPercent: number | null
): GreyStrategyDecision {
  if (strategy === null) {
    return blocked("NEEDS_CHOICE", null, "اختاري هدف التعامل مع الشيب", ["لا يتم اختيار مسار تلقائياً."]);
  }
  if (greyPercent === null) {
    return blocked("NEEDS_GREY_PERCENT", strategy, "نسبة الشيب غير مسجلة", ["سجّلي النسبة لهذه المنطقة قبل عرض الوصف."]);
  }
  if (!Number.isInteger(greyPercent) || greyPercent < 0 || greyPercent > 100) {
    return blocked("INVALID_GREY_PERCENT", strategy, "نسبة الشيب غير صالحة", ["النسبة المقبولة رقم صحيح من 0 إلى 100."]);
  }

  const band = greyPercent <= 40 ? "0-40" : greyPercent <= 70 ? "41-70" : "71-100";
  const details = [
    descriptiveNaturalBalance(band),
    doubleZeroEvidenceNote,
    "وصف تعليمي فقط: لا يحدد كوداً أو وزناً أو غرامات أو Vol أو نسبة خلط أو وقت تطبيق.",
    "لا يستخدم 0/0 بديلاً عن /00، ولا يتم ربط /00 بعمود Natural Base."
  ];

  return {
    status: strategy === "FULL_COVERAGE" ? "COVERAGE_REFERENCE_ONLY" : "BLENDING_ADOPTED_WORKING_RULE",
    strategy,
    band,
    title: `وصف تغطية الشيب · ${band}%`,
    details,
    provenance: "ADOPTED_WORKING_RULE - pending Elgon confirmation",
    approved_for_formula_execution: false
  };
}
