export interface SalonEducationalJourney {
  readonly id: string;
  readonly title: string;
  readonly clientGoal: string;
  readonly diagnosisFocus: readonly string[];
  readonly educationalBoundary: string;
  readonly ruleStatus: "ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION";
  readonly provenance: "synthetic";
  readonly formulaGenerationAllowed: false;
  readonly chemicalExecutionAllowed: false;
}

/**
 * Four additional synthetic learning journeys.
 * These are displayed separately from the six legacy salon skills and cannot
 * produce formulas, application plans, work orders, or chemical execution.
 */
export const SALON_EDUCATIONAL_JOURNEYS: readonly SalonEducationalJourney[] = [
  {
    id: "JOURNEY-007",
    title: "دمج شيب 60%",
    clientGoal: "دراسة حالة تعليمية لدمج الشيب مع الحفاظ على التشخيص حسب مناطق الرأس.",
    diagnosisFocus: ["نسبة الشيب وتوزيعه حسب المنطقة", "الطبيعي مقابل الصبغة السابقة", "المسامية وحالة الشعرة", "الهدف المطلوب ومصدر تعليمات Elgon"],
    educationalBoundary: "60% سياق للحالة فقط. لا تستنتج استراتيجية أو Natural/N أو درجة أو أوكسي أو تركيبة من AWR-154 أو من هذه الرحلة. النتيجة UNKNOWN / BLOCKED لحين الدليل والمراجعة.",
    ruleStatus: "ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION",
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "JOURNEY-008",
    title: "Root Melt بعد السحب",
    clientGoal: "فهم مفهوم الانتقال التعليمي عند ظهور حد فاصل بعد التفتيح.",
    diagnosisFocus: ["تحديد وجود خط فاصل مرئي", "تمييز الجذور عن الأطوال والمناطق المفتحة", "توثيق التاريخ الكيميائي وحالة الشعر", "مراجعة Skill root-melt-education"],
    educationalBoundary: "إحالة تعليمية إلى Skill root-melt-education وAWR-155 فقط. لا اختيار Chroma أو أوكسي أو نسبة أو وقت أو ترتيب تطبيق، ولا تصريح بتنفيذ الخدمة.",
    ruleStatus: "ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION",
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "JOURNEY-009",
    title: "باند برتقالي",
    clientGoal: "توثيق حالة باند برتقالي دون القفز إلى وصفة تصحيح.",
    diagnosisFocus: ["موضع الباند وحدوده", "صبغة صناعية أم صبغة كامنة أم خليط غير معروف", "المسامية وسلامة الألياف", "التاريخ الكيميائي ومصدر المنتج"],
    educationalBoundary: "البرتقالي/الأزرق علاقة نظرية تعليمية فقط. لا اختيار مصحح Elgon أو SKU أو جرعة أو منطقة تطبيق أو توقيت. لا إعادة سحب قبل تقييم الحالة؛ والقرار العملي UNKNOWN / BLOCKED.",
    ruleStatus: "ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION",
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  {
    id: "JOURNEY-010",
    title: "تونر أبيض على أصفر",
    clientGoal: "تعليم التشخيص قبل مناقشة نتيجة فاتحة على قاعدة صفراء.",
    diagnosisFocus: ["توصيف الاصفرار تحت إضاءة محايدة", "تحديد العمق واللون المترسب السابق", "المسامية وحالة الشعر", "هوية التونر وخط المنتج والسوق"],
    educationalBoundary: "الأصفر/البنفسجي علاقة نظرية فقط. لا اختيار منتج تونر أبيض أو كود درجة أو جرعة أو مطور أو تكرار صيانة أو وقت. أي تعليمات منتج غير مثبتة تبقى UNKNOWN / BLOCKED.",
    ruleStatus: "ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION",
    provenance: "synthetic",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  }
];
