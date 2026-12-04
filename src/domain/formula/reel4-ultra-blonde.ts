import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type Reel4Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel4OxidantPercent = "6%" | "9%";

export interface Reel4UltraBlondeInput {
  /** Codes are kept as two independent entries; no component weights are inferred. */
  selectedShadeCodes?: readonly string[];
  /** A staff choice. The reel offers two options but does not choose one. */
  selectedOxidantPercent?: Reel4OxidantPercent;
  /** Recorded only; never treated as an approved or inferred ratio. */
  manualMixRatio?: string;
}

export interface Reel4TraceStep {
  step: number;
  rule: "AWR-190" | "AWR-191" | "AWR-192" | "AWR-193" | "AWR-194";
  status: Reel4Status;
  detail: string;
}

export interface Reel4UltraBlondeResult {
  status: "BLOCKED" | "RECORDED_SCREEN_ONLY";
  components: Array<{ code: string; status: Reel4Status }>;
  mix: { componentCodes: readonly string[]; status: Reel4Status; ratio: "BLOCKED_UNKNOWN" };
  oxidant: {
    source: "REEL_INPUT";
    selectedPercent: Reel4OxidantPercent | null;
    mappedVol: 20 | 30 | null;
    status: Reel4Status;
    compatibilityCheck: "AWR-017_ONLY";
    grams: null;
  };
  claimedResult: { status: "BLOCKED_UNKNOWN"; displayColor: null };
  decisions: Reel4TraceStep[];
  executionAuthorized: false;
}

const ultraBlondeCodes = new Set<string>(catalog.specialFamilies.ultraBlondes);
const REQUIRED_CODES = ["12/0", "12/1", "12/11"] as const;

function normalizeCode(code: string): string {
  return code.trim().replace(/[.,]/g, "/");
}

function classifyUltraBlondeCode(code: string): Reel4Status {
  return ultraBlondeCodes.has(normalizeCode(code)) ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}

export function evaluateReel4UltraBlonde(
  input: Reel4UltraBlondeInput = {},
): Reel4UltraBlondeResult {
  const selected = (input.selectedShadeCodes ?? ["12/11", "12/1"]).map(normalizeCode);
  const componentCodes = selected.length > 0 ? selected : ["12/11", "12/1"];
  const components = componentCodes.map((code) => ({
    code,
    status: classifyUltraBlondeCode(code),
  }));
  const exactPairSelected = componentCodes.length === 2 &&
    componentCodes.includes("12/11") && componentCodes.includes("12/1");
  const allComponentsVerified = exactPairSelected &&
    components.every(({ status }) => status === "VERIFIED_INPUT");
  const ratio = input.manualMixRatio?.trim();
  const selectedPercent = input.selectedOxidantPercent ?? null;
  const mappedVol = selectedPercent === "6%" ? 20 : selectedPercent === "9%" ? 30 : null;
  const oxidantStatus: Reel4Status = selectedPercent === null ? "BLOCKED_UNKNOWN" : "VERIFIED_INPUT";
  const decisions: Reel4TraceStep[] = [];

  for (const code of REQUIRED_CODES) {
    const status = classifyUltraBlondeCode(code);
    decisions.push({
      step: decisions.length + 1,
      rule: "AWR-190",
      status,
      detail: status === "VERIFIED_INPUT"
        ? `AWR-190 VERIFIED_INPUT: ${code} مدرج حرفياً ضمن Ultra Blondes في كتالوج Elgon Moda&Styling؛ إثبات كود مستقل، وليس استنتاجاً من المستوى 12.`
        : `AWR-190 BLOCKED/UNKNOWN: ${code} غير مدرج ضمن أكواد Ultra Blondes في كتالوج Elgon Moda&Styling المفحوص.`,
    });
  }

  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-191",
    status: allComponentsVerified ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
    detail: allComponentsVerified
      ? `AWR-191 VERIFIED_INPUT: المكونان ${componentCodes.join(" + ")} موثقان كلٌ على حدة؛ يسجلان كمكونين منفصلين فقط، ولا تُنسب أوزانهما إلى حساب AWR-001.`
      : "AWR-191 BLOCKED/UNKNOWN: يلزم مكونان منفصلان موثقان كلٌ على حدة من Ultra Blondes؛ لا حساب ولا أوزان من AWR-001.",
  });
  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-192",
    status: "BLOCKED_UNKNOWN",
    detail: `AWR-192 BLOCKED/UNKNOWN: نسبة 12/11 + 12/1 غير مذكورة في الريل أو موثقة في المصدر؛ ${ratio ? `تم تسجيل "${ratio}" كإدخال يدوي غير معتمد فقط.` : "النسبة بانتظار إدخال يدوي."} لا تُفترض 1:1 أو 50/50.`,
  });
  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-193",
    status: oxidantStatus,
    detail: selectedPercent === "6%"
      ? "AWR-193 VERIFIED_INPUT: 6% = 20 Vol حسب تحويل الإدخال المحدد في الريل؛ اختيار موظفة فقط. لا اختيار تلقائي، لا غرام أوكسي؛ فحص المطابقة عبر AWR-017 فقط."
      : selectedPercent === "9%"
        ? "AWR-193 VERIFIED_INPUT: 9% = 30 Vol حسب تحويل الإدخال المحدد في الريل؛ اختيار موظفة فقط. لا اختيار تلقائي، لا غرام أوكسي؛ فحص المطابقة عبر AWR-017 فقط."
        : "AWR-193 BLOCKED/UNKNOWN: الريل يذكر 6% أو 9% كخيارين؛ لم يتم اختيار أحدهما. لا اختيار تلقائي ولا غرام أوكسي؛ فحص المطابقة عبر AWR-017 فقط.",
  });
  decisions.push({
    step: decisions.length + 1,
    rule: "AWR-194",
    status: "BLOCKED_UNKNOWN",
    detail: "AWR-194 BLOCKED/UNKNOWN: ادعاء أشقر بارد دون أصفر أو برتقالي غير موثق رقمياً بقيم RGB/Lab أو معادلة Elgon؛ لا عرض لخصلة ملونة أو نتيجة متوقعة.",
  });

  return {
    status: decisions.every(({ status }) => status === "VERIFIED_INPUT")
      ? "RECORDED_SCREEN_ONLY"
      : "BLOCKED",
    components,
    mix: {
      componentCodes,
      status: allComponentsVerified ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
      ratio: "BLOCKED_UNKNOWN",
    },
    oxidant: {
      source: "REEL_INPUT",
      selectedPercent,
      mappedVol,
      status: oxidantStatus,
      compatibilityCheck: "AWR-017_ONLY",
      grams: null,
    },
    claimedResult: { status: "BLOCKED_UNKNOWN", displayColor: null },
    decisions,
    executionAuthorized: false,
  };
}
