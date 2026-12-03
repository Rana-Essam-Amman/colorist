import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";

export type Reel1Status = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN";
export type Reel1RuleStatus = "BLOCKED_UNKNOWN" | "VERIFIED_INPUT";

export interface Reel1TechniqueInput {
  beforeLighteningNeutralization?: boolean;
  selectedShadeCodes?: readonly string[];
  /** Optional staff-entered ratio; recorded only and never calculated or approved. */
  manualMixRatio?: string;
  /** Optional staff-entered oxidant label; recorded only and never inferred. */
  manualOxidant?: string;
}

export interface Reel1TraceStep {
  step: number;
  rule: "AWR-160" | "AWR-161" | "AWR-162" | "AWR-163" | "AWR-164";
  status: Reel1RuleStatus;
  detail: string;
}

export interface Reel1TechniqueResult {
  status: "BLOCKED" | "RECORDED_SCREEN_ONLY";
  decisions: Reel1TraceStep[];
  executionAuthorized: false;
}

function isDocumentedNumericShade(code: string): boolean {
  const normalized = code.trim().replace(/[.,]/g, "/");
  if (classifyModaStylingShadeCode(code).status === "KNOWN") return true;

  // A level + .0 Natural is established by the separately documented depth
  // and reflection scales (e.g. 4 + .0); this does not assert a printed SKU.
  const match = /^(10|[1-9])\/0$/.exec(normalized);
  if (!match) return false;
  const level = Number(match[1]);
  return level !== 2 &&
    catalog.levelScale.some((entry) => entry.level === level && entry.status === "supported") &&
    catalog.reflectionScale.some((entry) => entry.digit === "0" && entry.name === "Natural");
}

function classifyComponent(code: string): Reel1Status {
  return isDocumentedNumericShade(code) ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
}

export function evaluateReel1Technique(input: Reel1TechniqueInput = {}): Reel1TechniqueResult {
  const codes = input.selectedShadeCodes ?? [];
  const selectedSmoke = codes.includes("4.1") || codes.includes("4/1");
  const goldAndNatural = codes.includes("4.3") || codes.includes("4/3")
    ? codes.some((code) => code === "4.0" || code === "4/0")
    : false;
  const shade43 = codes.find((code) => code === "4.3" || code === "4/3");
  const shade40 = codes.find((code) => code === "4.0" || code === "4/0");
  const bothDocumented = Boolean(shade43 && shade40) &&
    classifyComponent(shade43 as string) === "VERIFIED_INPUT" &&
    classifyComponent(shade40 as string) === "VERIFIED_INPUT";
  const decisions: Reel1TraceStep[] = [];

  decisions.push({
    step: 1,
    rule: "AWR-160",
    status: selectedSmoke && input.beforeLighteningNeutralization === true
      ? "BLOCKED_UNKNOWN"
      : "BLOCKED_UNKNOWN",
    detail: selectedSmoke && input.beforeLighteningNeutralization === true
      ? "AWR-160 BLOCKED/UNKNOWN: الكود 4.1 / 4/1 غير موثق في كتالوج Moda&Styling؛ لا يمكن إصدار WARNING أو اعتماد ادعاء العسلي على كود غير مثبت."
      : "AWR-160 BLOCKED/UNKNOWN: لا يوجد كود Smoke موثق لهذه الحالة؛ 4.1 غير مثبت ولا يصدر عنه WARNING.",
  });
  decisions.push({
    step: 2,
    rule: "AWR-161",
    status: bothDocumented ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
    detail: bothDocumented
      ? "AWR-161 VERIFIED_INPUT: 4.3 / 4/3 = Golden موثق كعنصر Fashion؛ 4.0 = المستوى 4 + .0 Natural موثق من مقياس المستوى والانعكاس. المكونان منفصلان، وليسا حساباً من AWR-001."
      : "AWR-161 BLOCKED/UNKNOWN: يلزم إثبات 4.3 Golden و4.0 Natural كلٌ على حدة؛ لا يتم استنتاج مكون ناقص.",
  });
  decisions.push({
    step: 3,
    rule: "AWR-162",
    status: "BLOCKED_UNKNOWN",
    detail: `AWR-162 BLOCKED/UNKNOWN: نسبة خلط 4.3 + 4.0 غير موثقة في الريل أو كتالوج Elgon. النسبة غير محسوبة؛ ${input.manualMixRatio?.trim() ? "تم تسجيل النسبة المدخلة يدوياً دون اعتمادها أو حسابها." : "بانتظار إدخال يدوي؛ لا تُخترع نسبة."}`,
  });
  decisions.push({
    step: 4,
    rule: "AWR-163",
    status: "BLOCKED_UNKNOWN",
    detail: "AWR-163 BLOCKED/UNKNOWN: .3 / GOLDEN قيمة مستقلة؛ المصحح المقابل غير موثق من Elgon. لا مساواة مع YELLOW ولا اختيار VIOLET.",
  });
  decisions.push({
    step: 5,
    rule: "AWR-164",
    status: input.manualOxidant?.trim() ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN",
    detail: input.manualOxidant?.trim()
      ? `AWR-164 VERIFIED_INPUT: الأوكسي ${input.manualOxidant.trim()} مدخل يدوي فقط؛ لا استنتاج أو توصية بقوة Vol. AWR-017 يفحص المطابقة فقط.`
      : "AWR-164 BLOCKED/UNKNOWN: الأوكسي غير مدخل؛ لا يتم اختراع Vol. عند إدخاله يبقى مدخلاً يدوياً ويفحص AWR-017 المطابقة فقط.",
  });

  // Prevent a vacuous component-pair match from being treated as an approved mix.
  void goldAndNatural;
  return {
    status: decisions.every(({ status }) => status === "VERIFIED_INPUT")
      ? "RECORDED_SCREEN_ONLY" : "BLOCKED",
    decisions,
    executionAuthorized: false,
  };
}
