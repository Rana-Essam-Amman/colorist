import catalog from "../../../data/elgon/italy/moda-styling.catalog.json";

export type Reel8EvidenceStatus = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel8TraceRule =
  | "AWR-230"
  | "AWR-231"
  | "AWR-232"
  | "AWR-233"
  | "AWR-234";

export interface Reel8TraceStep {
  step: number;
  rule: Reel8TraceRule;
  detail: string;
}

export interface Reel8CatalogCodeEvidence {
  code: string;
  status: Reel8EvidenceStatus;
  productLine: string;
  market: string;
  family: string | null;
  sourceLocator: string | null;
  evidenceScope: "INSPECTED_CATALOG_ONLY";
  inferredFromLevel: false;
}

export interface Reel8JoGandomiResult {
  base: Reel8CatalogCodeEvidence;
  formulaCodes: Reel8CatalogCodeEvidence[];
  mixRatio: {
    status: "VERIFIED_INPUT";
    value: "أجزاء متساوية";
    source: "REEL";
    unit: "parts";
    normalizedRatio: null;
    totalWeight: null;
  };
  copper: {
    quantity: {
      value: 5;
      unit: "ml";
      source: "REEL";
      inputOnly: true;
    };
    code: {
      value: null;
      status: "BLOCKED_UNKNOWN";
    };
    function: {
      reelClaims: ["معادلة الأزرق", "إضافة لمعان", "لا تؤثر على اللون النهائي"];
      status: "BLOCKED_UNKNOWN";
      elgonEquation: null;
      rgbLab: null;
    };
  };
  claimedResult: {
    name: "Jo Gandomi";
    description: "أشقر قمحي";
    status: "BLOCKED_UNKNOWN";
    basis: "NAME_ONLY";
    displayColor: null;
    rgbLab: null;
    simulatedSwatch: false;
  };
  trace: Reel8TraceStep[];
  executionAuthorized: false;
}

function inspectCatalogCode(code: string): Reel8CatalogCodeEvidence {
  const entry = catalog.entries.find(
    (candidate) => candidate.entryType === "shade" && candidate.code === code,
  );

  return {
    code,
    status: entry ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
    productLine: catalog.productLine,
    market: catalog.market,
    family: entry?.family ?? null,
    sourceLocator: entry?.sourceLocator ?? null,
    evidenceScope: "INSPECTED_CATALOG_ONLY",
    inferredFromLevel: false,
  };
}

export function evaluateReel8JoGandomi(): Reel8JoGandomiResult {
  const trace: Reel8TraceStep[] = [];
  const record = (rule: Reel8TraceRule, detail: string): void => {
    trace.push({ step: trace.length + 1, rule, detail });
  };

  const base = inspectCatalogCode("8");
  record(
    "AWR-230",
    base.status === "VERIFIED_INPUT"
      ? "AWR-230 VERIFIED_INPUT: الكود المطبوع 8 موجود حرفياً ضمن Naturals في كتالوج Moda&Styling Italy المفحوص؛ إثبات وجود في السجل فقط، والكتالوج in_review ومراجعته غير محسومة؛ لم يُستنتج من مستوى الشعر."
      : "AWR-230 BLOCKED/UNKNOWN: الكود المطبوع 8 غير موجود حرفياً في كتالوج Elgon Moda&Styling Italy المفحوص؛ لا يُستنتج من مستوى الشعر ولا يُعمم الغياب على خطوط Elgon الأخرى.",
  );

  const formulaCodes = [inspectCatalogCode("10/11"), inspectCatalogCode("10/112")];
  for (const code of formulaCodes) {
    record(
      "AWR-231",
      code.status === "VERIFIED_INPUT"
        ? `AWR-231 VERIFIED_INPUT: الكود ${code.code} موجود حرفياً في كتالوج Moda&Styling Italy المفحوص ضمن ${code.family ?? "عائلة غير محددة"}؛ إثبات وجود في السجل فقط، والكتالوج in_review ومراجعته غير محسومة.`
        : `AWR-231 BLOCKED/UNKNOWN: الكود ${code.code} غير موجود حرفياً في كتالوج Elgon Moda&Styling Italy المفحوص؛ الحكم محدود بهذا الكتالوج ولا يثبت غيابه عن جميع خطوط Elgon.`,
    );
  }

  const mixRatio: Reel8JoGandomiResult["mixRatio"] = {
    status: "VERIFIED_INPUT",
    value: "أجزاء متساوية",
    source: "REEL",
    unit: "parts",
    normalizedRatio: null,
    totalWeight: null,
  };
  record(
    "AWR-232",
    "AWR-232 VERIFIED_INPUT: سُجلت عبارة الريل «أجزاء متساوية» كما وردت؛ لا تحويل إلى 1:1 أو غرامات ولا وزن إجمالي.",
  );

  const copper: Reel8JoGandomiResult["copper"] = {
    quantity: { value: 5, unit: "ml", source: "REEL", inputOnly: true },
    code: { value: null, status: "BLOCKED_UNKNOWN" },
    function: {
      reelClaims: ["معادلة الأزرق", "إضافة لمعان", "لا تؤثر على اللون النهائي"],
      status: "BLOCKED_UNKNOWN",
      elgonEquation: null,
      rgbLab: null,
    },
  };
  record(
    "AWR-233",
    "AWR-233 BLOCKED/UNKNOWN: الكمية 5 ml مدخل من الريل بوحدة ml فقط؛ كود النحاسي غير مذكور؛ وظيفة معادلة الأزرق/اللمعان/عدم التأثير على اللون ادعاء ريلي فقط بلا معادلة Elgon أو RGB/Lab.",
  );

  const claimedResult: Reel8JoGandomiResult["claimedResult"] = {
    name: "Jo Gandomi",
    description: "أشقر قمحي",
    status: "BLOCKED_UNKNOWN",
    basis: "NAME_ONLY",
    displayColor: null,
    rgbLab: null,
    simulatedSwatch: false,
  };
  record(
    "AWR-234",
    "AWR-234 BLOCKED/UNKNOWN: Jo Gandomi — أشقر قمحي اسم نتيجة فقط؛ لا توجد معادلة Elgon موثقة أو قيم RGB/Lab؛ لا لون عرض ولا خصلة محاكاة.",
  );

  return {
    base,
    formulaCodes,
    mixRatio,
    copper,
    claimedResult,
    trace,
    executionAuthorized: false,
  };
}
