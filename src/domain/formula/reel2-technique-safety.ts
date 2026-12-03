import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";

export type Reel2Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN" | "WARNING";
export interface Reel2TechniqueInput {
  targetShadeCode?: string;
  copperGrams?: number;
  /** Optional staff-supplied Elgon shade code; never synthesized from Copper. */
  copperShadeCode?: string;
  /** Optional staff-entered oxidant label; never inferred from this reel. */
  manualOxidant?: string;
}
export interface Reel2TraceStep {
  step: number;
  rule: "AWR-170" | "AWR-171" | "AWR-172" | "AWR-173";
  status: Reel2Status;
  detail: string;
}
export interface Reel2TechniqueResult {
  status: "BLOCKED" | "RECORDED_SCREEN_ONLY";
  decisions: Reel2TraceStep[];
  executionAuthorized: false;
}
function shadeStatus(code: string): Reel2Status {
  return classifyModaStylingShadeCode(code).status === "KNOWN" ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}
export function evaluateReel2Technique(input: Reel2TechniqueInput = {}): Reel2TechniqueResult {
  const goal = input.targetShadeCode?.trim().replace(/[.,]/g, "/");
  const targetIsInReel = goal === "10/11" || goal === "10/12";
  const code1011 = shadeStatus("10.11");
  const code1012 = shadeStatus("10.12");
  const copperCode = input.copperShadeCode?.trim();
  const copperCodeStatus = copperCode ? shadeStatus(copperCode) : "BLOCKED_UNKNOWN";
  const grams = input.copperGrams;
  const amountStatus: Reel2Status = typeof grams !== "number" || !Number.isFinite(grams) || grams <= 0
    ? "BLOCKED_UNKNOWN"
    : grams > 2 ? "WARNING"
    : grams >= 1 ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
  const decisions: Reel2TraceStep[] = [
    { step: 1, rule: "AWR-170", status: code1011,
      detail: code1011 === "VERIFIED_INPUT" ? "AWR-170 VERIFIED_INPUT: 10.11 / 10/11 موثق ككود مستقل في كتالوج Moda&Styling." : "AWR-170 BLOCKED/UNKNOWN: 10.11 / 10/11 غير مدرج في كتالوج Moda&Styling الرسمي المفحوص؛ لا إثبات للكود." },
    { step: 2, rule: "AWR-170", status: code1012,
      detail: code1012 === "VERIFIED_INPUT" ? "AWR-170 VERIFIED_INPUT: 10.12 / 10/12 موثق ككود مستقل في كتالوج Moda&Styling." : "AWR-170 BLOCKED/UNKNOWN: 10.12 / 10/12 غير مدرج في كتالوج Moda&Styling الرسمي المفحوص؛ لا استنتاج من مستوى 10 أو من سجل التصنيف الجزئي." },
    { step: 3, rule: "AWR-171", status: !targetIsInReel ? "BLOCKED_UNKNOWN" : amountStatus,
      detail: !targetIsInReel
        ? "AWR-171 BLOCKED/UNKNOWN: يلزم هدف 10.11 أو 10.12 وكمية نحاسي صالحة."
        : amountStatus === "WARNING"
          ? `AWR-171 WARNING: ${grams}غ نحاسي فوق حد الريل 1–2غ؛ لم تُحوّل إلى جرعة Elgon.`
          : amountStatus === "VERIFIED_INPUT"
            ? `AWR-171 VERIFIED_INPUT: نحاسي ${grams}غ مدخل من الريل لتوازن الأزرق؛ ليس جرعة Elgon محسوبة. كود Elgon للنحاسي: ${copperCodeStatus === "VERIFIED_INPUT" ? "مدخل موثق منفصلاً" : "BLOCKED/UNKNOWN؛ غير محدد أو غير موثق"}.`
            : "AWR-171 BLOCKED/UNKNOWN: كمية النحاسي غير صالحة أو خارج نطاق 1–2غ؛ لا استنتاج لجرعة.",
    },
    { step: 4, rule: "AWR-171", status: copperCodeStatus,
      detail: copperCodeStatus === "VERIFIED_INPUT"
        ? `AWR-171 VERIFIED_INPUT: كود النحاسي ${copperCode} موثق كمدخل مستقل في سجل Moda&Styling.`
        : "AWR-171 BLOCKED/UNKNOWN: كود Elgon للنحاسي غير محدد أو غير موثق؛ كمية النحاسي تبقى مدخلاً مستقلاً ولا تُحذف.",
    },
    { step: 5, rule: "AWR-172", status: "BLOCKED_UNKNOWN",
      detail: "AWR-172 BLOCKED/UNKNOWN: معادلة توازن النحاسي مع الأزرق غير موثقة من Elgon؛ لا تحويل غرامات ولا نسبة مكافئة. النحاسي مدخل فقط." },
    { step: 6, rule: "AWR-173", status: input.manualOxidant?.trim() ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
      detail: input.manualOxidant?.trim()
        ? `AWR-173 VERIFIED_INPUT: الأوكسي ${input.manualOxidant.trim()} مدخل يدوي فقط؛ الريل لم يحدد Vol أو غرام أوكسي. أي فحص مطابقة للمدخل اليدوي يكون عبر AWR-017 فقط؛ هذه الشاشة لا تستنتج Vol.`
        : "AWR-173 BLOCKED/UNKNOWN: لا Vol ولا غرام أوكسي في الريل؛ يبقى الأوكسي إدخالاً يدوياً، دون حساب أو استنتاج. AWR-017 لا يُستخدم هنا لاشتقاق Vol." },
  ];
  return { status: decisions.every(({ status }) => status === "VERIFIED_INPUT") ? "RECORDED_SCREEN_ONLY" : "BLOCKED",
    decisions, executionAuthorized: false };
}
