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

export function resolveGreyStrategy(
  strategy: GreyServiceStrategy | null,
  greyPercent: number | null
): GreyStrategyDecision {
  if (strategy === null) {
    return blocked("NEEDS_CHOICE", null, "اختاري هدف التعامل مع الشيب", ["لا يتم اختيار مسار تلقائياً."]);
  }
  if (greyPercent === null) {
    return blocked("NEEDS_GREY_PERCENT", strategy, "نسبة الشيب غير مسجلة", ["سجّلي النسبة لهذه المنطقة قبل عرض المسار."]);
  }
  if (!Number.isInteger(greyPercent) || greyPercent < 0 || greyPercent > 100) {
    return blocked("INVALID_GREY_PERCENT", strategy, "نسبة الشيب غير صالحة", ["النسبة المقبولة رقم صحيح من 0 إلى 100."]);
  }
  const band = greyPercent <= 40 ? "0-40" : greyPercent <= 70 ? "41-70" : "71-100";
  if (strategy === "FULL_COVERAGE") {
    const details = band === "0-40"
      ? ["نسبة 1:1 كما وردت في جدول التغطية الحالي؛ مرجع معلوماتي فقط.", "جدول Moda&Styling الحالي في المستودع ما زال in_review؛ مرجع معلوماتي فقط."]
      : band === "41-70"
        ? ["45 مل درجة مستهدفة + 15 مل درجة طبيعية.", "جدول Moda&Styling الحالي في المستودع ما زال in_review؛ مرجع معلوماتي فقط."]
        : ["30 مل درجة مستهدفة + 30 مل درجة طبيعية.", "جدول Moda&Styling الحالي في المستودع ما زال in_review؛ مرجع معلوماتي فقط."];
    return {
      status: "COVERAGE_REFERENCE_ONLY", strategy, band,
      title: band === "0-40" ? "تغطية كاملة · 0–40%" : band === "41-70" ? "تغطية كاملة · 41–70%" : "تغطية كاملة · 71–100%",
      details, provenance: "EXISTING_MODA_TABLE_IN_REVIEW",
      approved_for_formula_execution: false
    };
  }

  const details = band === "0-40"
    ? ["First Blending: ميش خفيف + لو لايت خفيف."]
    : band === "41-70"
      ? ["Retouch Blending: درجة طبيعية + درجة انعكاسية مع Oxi-Cream 10 Vol."]
      : ["Total Blending: سحب خفيف + تونر فضي + لو لايت."];
  return {
    status: "BLENDING_ADOPTED_WORKING_RULE", strategy, band,
    title: band === "0-40" ? "First Blending · 0–40%" : band === "41-70" ? "Retouch Blending · 41–70%" : "Total Blending · 71–100%",
    details: [
      ...details,
      "ADOPTED_WORKING_RULE - pending Elgon confirmation.",
      "لا توجد غرامات أو نسب خلط أو أوقات أو عدد جلسات معتمدة لهذا المسار.",
      "استخدمي Moda&Styling وOxi-Cream والمنتجات الثلاثة المحددة من Elgon فقط؛ لا اختيار لكود أو مسحوق غير موثق."
    ],
    provenance: "ADOPTED_WORKING_RULE - pending Elgon confirmation",
    approved_for_formula_execution: false
  };
}
