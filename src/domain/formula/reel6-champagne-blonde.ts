import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type Reel6Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel6Rule = "AWR-210" | "AWR-211" | "AWR-212" | "AWR-213" | "AWR-214";

export interface Reel6TraceStep {
  step: number;
  rule: Reel6Rule;
  detail: string;
}

export interface Reel6EvidenceDecision {
  rule: Reel6Rule;
  status: Reel6Status;
  detail: string;
}

export interface Reel6ChampagneBlondeResult {
  base: { code: "10"; status: Reel6Status };
  formulaCodes: Array<{ code: "10/3" | "11/1"; status: Reel6Status }>;
  mixRatio: { status: "BLOCKED_UNKNOWN"; value: null; source: null };
  oxidant: {
    status: "BLOCKED_UNKNOWN";
    source: null;
    percent: null;
    grams: null;
  };
  claimedResult: {
    name: "Champagne Blonde";
    status: "BLOCKED_UNKNOWN";
    displayColor: null;
    basis: "NAME_ONLY";
  };
  evidenceDecisions: Reel6EvidenceDecision[];
  trace: Reel6TraceStep[];
  executionAuthorized: false;
}

const naturalShadeCodes = new Set<string>(catalog.naturalShadeCodes);
const catalogShadeCodes = new Set<string>([
  ...catalog.naturalShadeCodes,
  ...catalog.fashionShadeCodes,
  ...catalog.specialFamilies.ultraBlondes,
  ...catalog.specialFamilies.nonAwr001,
]);

function verifyBase10(): Reel6Status {
  return naturalShadeCodes.has("10") ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}

function verifyFormulaCode(code: "10/3" | "11/1"): Reel6Status {
  return catalogShadeCodes.has(code) ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}

/**
 * Evaluates reel-sourced evidence only. This is a supplemental evidence layer,
 * not a formula-analysis engine and never authorizes chemical execution.
 */
export function evaluateReel6ChampagneBlonde(): Reel6ChampagneBlondeResult {
  const trace: Reel6TraceStep[] = [];
  const evidenceDecisions: Reel6EvidenceDecision[] = [];
  const recordDecision = (rule: Reel6Rule, status: Reel6Status, detail: string): void => {
    evidenceDecisions.push({ rule, status, detail });
    trace.push({ step: trace.length + 1, rule, detail });
  };

  const baseStatus = verifyBase10();
  recordDecision(
    "AWR-210",
    baseStatus,
    baseStatus === "VERIFIED_INPUT"
      ? "AWR-210 VERIFIED_INPUT: BASE 10 موجود حرفياً ضمن naturalShadeCodes في سجل Moda&Styling المفحوص؛ لم يُستنتج من مستوى 10."
      : "AWR-210 BLOCKED/UNKNOWN: BASE 10 غير موجود حرفياً ضمن naturalShadeCodes في سجل Moda&Styling المفحوص؛ لا استنتاج من مستوى 10.",
  );

  const formulaCodes = (["10/3", "11/1"] as const).map((code) => {
    const status = verifyFormulaCode(code);
    recordDecision(
      "AWR-211",
      status,
      status === "VERIFIED_INPUT"
        ? `AWR-211 VERIFIED_INPUT: الكود ${code} موجود حرفياً ضمن سجل أكواد Moda&Styling المفحوص.`
        : `AWR-211 BLOCKED/UNKNOWN: الكود ${code} غير موجود حرفياً ضمن سجل أكواد Moda&Styling المفحوص؛ الحكم محدود بهذا الكتالوج ولا يثبت غيابه عن جميع خطوط Elgon.`,
    );
    return { code, status };
  });

  const mixRatio = { status: "BLOCKED_UNKNOWN" as const, value: null, source: null };
  recordDecision(
    "AWR-212",
    mixRatio.status,
    "AWR-212 BLOCKED/UNKNOWN: نسبة هذا الخليط وأساسها غير مثبتين بدليل منطبق؛ لا تُفترض 1:1 أو 50/50.",
  );

  const oxidant = {
    status: "BLOCKED_UNKNOWN" as const,
    source: null,
    percent: null,
    grams: null,
  };
  recordDecision(
    "AWR-213",
    oxidant.status,
    "AWR-213 BLOCKED/UNKNOWN: الأوكسي وتوافقه ونسبته وغراماته غير مثبتة لهذا الاستخدام؛ لا اختيار أو حساب مفترض.",
  );

  const claimedResult = {
    name: "Champagne Blonde" as const,
    status: "BLOCKED_UNKNOWN" as const,
    displayColor: null,
    basis: "NAME_ONLY" as const,
  };
  recordDecision(
    "AWR-214",
    claimedResult.status,
    "AWR-214 BLOCKED/UNKNOWN: Champagne Blonde اسم نتيجة فقط؛ لا يوجد ربط تقني موثق من Elgon أو قيم RGB/Lab. لا لون عرض ولا خصلة محاكاة.",
  );

  return {
    base: { code: "10", status: baseStatus },
    formulaCodes,
    mixRatio,
    oxidant,
    claimedResult,
    evidenceDecisions,
    trace,
    executionAuthorized: false,
  };
}
