import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type Reel6Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel6Rule = "AWR-210" | "AWR-211" | "AWR-212" | "AWR-213" | "AWR-214";

export interface Reel6TraceStep {
  step: number;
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
  decisions: Reel6TraceStep[];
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

export function evaluateReel6ChampagneBlonde(): Reel6ChampagneBlondeResult {
  const baseStatus = verifyBase10();
  const formulaCodes = (["10/3", "11/1"] as const).map((code) => ({
    code,
    status: verifyFormulaCode(code),
  }));
  const mixRatio = { status: "BLOCKED_UNKNOWN" as const, value: null, source: null };
  const oxidant = {
    status: "BLOCKED_UNKNOWN" as const,
    source: null,
    percent: null,
    grams: null,
  };
  const claimedResult = {
    name: "Champagne Blonde" as const,
    status: "BLOCKED_UNKNOWN" as const,
    displayColor: null,
    basis: "NAME_ONLY" as const,
  };

  const decisions: Reel6TraceStep[] = [
    {
      step: 1,
      rule: "AWR-210",
      status: baseStatus,
      detail: baseStatus === "VERIFIED_INPUT"
        ? "AWR-210 VERIFIED_INPUT: BASE 10 موجود ككود صريح ضمن naturalShadeCodes في سجل كتالوج Elgon Moda&Styling؛ لم يُستنتج من مستوى 10."
        : "AWR-210 BLOCKED/UNKNOWN: BASE 10 غير موجود ككود صريح ضمن naturalShadeCodes في سجل كتالوج Elgon Moda&Styling المفحوص؛ لا استنتاج من مستوى 10.",
    },
    ...formulaCodes.map((item, index): Reel6TraceStep => ({
      step: index + 2,
      rule: "AWR-211",
      status: item.status,
      detail: item.status === "VERIFIED_INPUT"
        ? `AWR-211 VERIFIED_INPUT: الكود ${item.code} موجود حرفياً ضمن سجل أكواد كتالوج Elgon Moda&Styling المفحوص؛ إثبات مستقل.`
        : `AWR-211 BLOCKED/UNKNOWN: الكود ${item.code} غير موجود حرفياً ضمن سجل أكواد كتالوج Elgon Moda&Styling المفحوص؛ هذا الحكم ضمن نطاق الكتالوج المفحوص فقط ولا يثبت غيابه عن جميع خطوط Elgon.`,
    })),
    {
      step: 4,
      rule: "AWR-212",
      status: mixRatio.status,
      detail: "AWR-212 BLOCKED/UNKNOWN: الريل لم يذكر نسبة 10/3 + 11/1؛ النسبة بانتظار إدخال يدوي. لا تُفترض 1:1 أو 50/50.",
    },
    {
      step: 5,
      rule: "AWR-213",
      status: oxidant.status,
      detail: "AWR-213 BLOCKED/UNKNOWN: الريل لم يذكر أوكسي أو نسبة أوكسي؛ بانتظار إدخال يدوي. لا اختيار 6% أو 9% ولا غرام أوكسي.",
    },
    {
      step: 6,
      rule: "AWR-214",
      status: claimedResult.status,
      detail: "AWR-214 BLOCKED/UNKNOWN: Champagne Blonde اسم النتيجة المذكور في الريل فقط؛ لا معادلة Elgon موثقة أو قيم RGB/Lab. لا عرض لخصلة ملونة وهمية.",
    },
  ];

  return {
    base: { code: "10", status: baseStatus },
    formulaCodes,
    mixRatio,
    oxidant,
    claimedResult,
    decisions,
    executionAuthorized: false,
  };
}
