import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type Reel5Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel5ToningCode = "11.1" | "12" | "5.56" | "12.71";

export interface Reel5Base10ToningInput {
  baseCode?: string;
  toningCode: Reel5ToningCode;
  /** The reel's 2cm input is accepted only for code 5.56; never converted to mass. */
  amountCm?: 2;
}

export interface Reel5TraceStep {
  step: number;
  rule: "AWR-200" | "AWR-201" | "AWR-202" | "AWR-203" | "AWR-204";
  status: Reel5Status;
  detail: string;
}

const catalogShadeCodes = new Set<string>([
  ...catalog.naturalShadeCodes,
  ...catalog.fashionShadeCodes,
  ...catalog.specialFamilies.ultraBlondes,
  ...catalog.specialFamilies.nonAwr001,
]);

const REQUIRED_TONING_CODES: readonly Reel5ToningCode[] = [
  "11.1",
  "12",
  "5.56",
  "12.71",
];

const TONING_FUNCTIONS = [
  { code: "11.1", functionName: "للرمادي" },
  { code: "12", functionName: "للإضاءة" },
  { code: "5.56", functionName: "لمزج وردي-بنفسجي" },
  { code: "12.71", functionName: "لإزالة الدفء" },
] as const;

function verifyExactCatalogCode(code: string): Reel5Status {
  return catalogShadeCodes.has(code) ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}

export interface Reel5Base10ToningResult {
  base: { code: string; status: Reel5Status };
  toningCodeEvidence: Array<{ code: Reel5ToningCode; status: Reel5Status }>;
  selectedToning: { code: Reel5ToningCode; status: Reel5Status };
  quantity:
    | { value: 2; unit: "cm"; source: "REEL_INPUT"; status: "VERIFIED_INPUT"; grams: null }
    | { value: null; unit: null; source: null; status: "BLOCKED_UNKNOWN"; grams: null };
  functions: Array<{
    code: Reel5ToningCode;
    functionName: string;
    status: "BLOCKED_UNKNOWN";
    displayColor: null;
  }>;
  oxidant: {
    status: "BLOCKED_UNKNOWN";
    source: null;
    percent: null;
    grams: null;
  };
  decisions: Reel5TraceStep[];
  executionAuthorized: false;
}

export function evaluateReel5Base10Toning(
  input: Reel5Base10ToningInput,
): Reel5Base10ToningResult {
  const baseCode = input.baseCode ?? "10";
  const baseStatus = verifyExactCatalogCode(baseCode);
  const toningCodeEvidence = REQUIRED_TONING_CODES.map((code) => ({
    code,
    status: verifyExactCatalogCode(code),
  }));
  const selectedToning = {
    code: input.toningCode,
    status: verifyExactCatalogCode(input.toningCode),
  };
  const hasReelQuantity = input.toningCode === "5.56" && input.amountCm === 2;
  const quantity: Reel5Base10ToningResult["quantity"] = hasReelQuantity
    ? { value: 2, unit: "cm", source: "REEL_INPUT", status: "VERIFIED_INPUT", grams: null }
    : { value: null, unit: null, source: null, status: "BLOCKED_UNKNOWN", grams: null };
  const functions = TONING_FUNCTIONS.map(({ code, functionName }) => ({
    code,
    functionName,
    status: "BLOCKED_UNKNOWN" as const,
    displayColor: null,
  }));

  const decisions: Reel5TraceStep[] = [{
    step: 1,
    rule: "AWR-200",
    status: baseStatus,
    detail: baseStatus === "VERIFIED_INPUT"
      ? `AWR-200 VERIFIED_INPUT: BASE ${baseCode} موجود ككود صريح ضمن naturalShadeCodes في سجل كتالوج Elgon Moda&Styling؛ لم يُستنتج من مستوى 10.`
      : `AWR-200 BLOCKED/UNKNOWN: BASE ${baseCode} غير موجود ككود صريح في سجل كتالوج Elgon Moda&Styling المفحوص؛ لا استنتاج من مستوى 10.`,
  }];

  for (const evidence of toningCodeEvidence) {
    decisions.push({
      step: decisions.length + 1,
      rule: "AWR-201",
      status: evidence.status,
      detail: evidence.status === "VERIFIED_INPUT"
        ? `AWR-201 VERIFIED_INPUT: الكود ${evidence.code} موجود حرفياً ككود صبغة في سجل كتالوج Elgon Moda&Styling المفحوص.`
        : `AWR-201 BLOCKED/UNKNOWN: الكود ${evidence.code} غير موجود حرفياً ككود صبغة في سجل كتالوج Elgon Moda&Styling المفحوص؛ لا استنتاج من الاسم أو المستوى.`,
    });
  }

  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-202",
    status: quantity.status,
    detail: hasReelQuantity
      ? "AWR-202 VERIFIED_INPUT: 2cm للكود 5.56 مدخل من الريل بوحدة cm كما وردت؛ ليست غراماً، ولا تحويل أو وزن مستنتج."
      : `AWR-202 BLOCKED/UNKNOWN: كمية الكود ${input.toningCode} غير مذكورة في الريل؛ لا تحويل cm إلى غرام ولا اختراع وزن.`,
  });

  for (const item of functions) {
    decisions.push({
      step: decisions.length + 1,
      rule: "AWR-203",
      status: "BLOCKED_UNKNOWN",
      detail: `AWR-203 BLOCKED/UNKNOWN: ${item.code} ${item.functionName} وظيفة مسماة فقط؛ لا معادلة Elgon موثقة أو قيم RGB/Lab. لا عرض لخصلة ملونة وهمية.`,
    });
  }

  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-204",
    status: "BLOCKED_UNKNOWN",
    detail: "AWR-204 BLOCKED/UNKNOWN: الريل لا يذكر أوكسي أو نسبة للـ Toning؛ بانتظار إدخال يدوي. لا اختيار 6% أو 9% ولا غرام أوكسي.",
  });

  return {
    base: { code: baseCode, status: baseStatus },
    toningCodeEvidence,
    selectedToning,
    quantity,
    functions,
    oxidant: { status: "BLOCKED_UNKNOWN", source: null, percent: null, grams: null },
    decisions,
    executionAuthorized: false,
  };
}
