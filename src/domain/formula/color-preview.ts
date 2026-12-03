import { evaluateSafetyBoundaries } from "./safety-boundary-guards";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import { interpretElgonShadeCode } from "./elgon-shade-code";
import { evaluateTechniqueSafety } from "./technique-safety-guards";

export interface ColorPreviewInput {
  currentHairCode: string;
  shadeComponents: readonly { code: string; grams: number }[];
  confirmedOxidantVol?: 10 | 20 | 30 | 40;
}
export type PreviewStatus = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN" | "REJECTED";
export interface PreviewTraceStep {
  step: number;
  rule: "AWR-001" | "AWR-018" | "AWR-061" | "AWR-142";
  detail: string;
}
export interface PreviewSwatch {
  status: "BLOCKED_UNKNOWN";
  code: string;
  reason: string;
}
export interface ColorPreviewResult {
  status: "BLOCKED";
  before: PreviewSwatch;
  after: PreviewSwatch;
  mixture: PreviewSwatch;
  components: Array<{ code: string; grams: number; status: PreviewStatus }>;
  trace: PreviewTraceStep[];
  executionAuthorized: false;
  approvedForFormulaExecution: false;
}

// The current Elgon catalogue has no verified digital RGB/Lab swatches.
// Do not derive screen colours from shade depth/reflection names or catalogue photography.
const VERIFIED_DIGITAL_SWATCHES: Readonly<Record<string, string>> = Object.freeze({});
const VERIFIED_MIXTURE_SWATCHES: Readonly<Record<string, string>> = Object.freeze({});

function blockedSwatch(code: string, reason: string): PreviewSwatch {
  return { status: "BLOCKED_UNKNOWN", code, reason };
}

export function evaluateColorPreview(input: ColorPreviewInput): ColorPreviewResult {
  const trace: PreviewTraceStep[] = [];
  const append = (rule: PreviewTraceStep["rule"], detail: string): void => {
    trace.push({ step: trace.length + 1, rule, detail });
  };
  const current = interpretElgonShadeCode(input.currentHairCode, "MODA_STYLING");
  append("AWR-001", current.status === "KNOWN"
    ? `VERIFIED_INPUT: كود الشعر الحالي ${input.currentHairCode} معروف ضمن محلل Moda&Styling.`
    : `BLOCKED/UNKNOWN: كود الشعر الحالي ${input.currentHairCode} غير موثق.`);

  const safety = evaluateTechniqueSafety({
    currentHairCode: input.currentHairCode,
    shadeComponents: input.shadeComponents,
    targetShadeCodes: input.shadeComponents.map(({ code }) => code),
    targetMode: input.shadeComponents.length === 1 ? "SINGLE" : "MIXING",
    ...(input.confirmedOxidantVol === undefined ? {} : { confirmedOxidantVol: input.confirmedOxidantVol }),
  });
  const components = input.shadeComponents.map((component) => {
    const validation = safety.caseValidations.find(({ id, detail }) =>
      id === "AWR-001" && detail.includes(`المكوّن ${component.code}`));
    const known = classifyModaStylingShadeCode(component.code).status === "KNOWN";
    const validMass = Number.isFinite(component.grams) && component.grams > 0;
    const status: PreviewStatus = known && validMass && validation?.status === "VERIFIED_INPUT"
      ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
    append("AWR-001", status === "VERIFIED_INPUT"
      ? `VERIFIED_INPUT: ${component.code} — ${component.grams}غ مدخل منفصل؛ ليس لوناً محسوباً.`
      : `BLOCKED/UNKNOWN: كود أو وزن المكوّن ${component.code} غير صالح أو غير موثق.`);
    return { ...component, status };
  });

  const fashionPair = safety.caseValidations.find(({ id, status, detail }) =>
    id === "AWR-001" && status === "BLOCKED_UNKNOWN" && detail.includes("Fashion + Fashion"));
  if (fashionPair) append("AWR-001", `BLOCKED/UNKNOWN: ${fashionPair.detail}`);

  const oxidantRejection = safety.caseValidations.find(({ id, status }) =>
    id === "AWR-018" && status === "REJECTED");
  if (oxidantRejection) append("AWR-018", `REJECTED: ${oxidantRejection.detail}`);
  else if (input.confirmedOxidantVol !== undefined) append("AWR-018",
    `VERIFIED_INPUT: ${input.confirmedOxidantVol} Vol مدخل مؤكد؛ لا يثبت وحده نجاح نتيجة اللون.`);

  const recolorGate = evaluateSafetyBoundaries().decisions.find(({ rule }) => rule === "AWR-061");
  if (recolorGate) append("AWR-061", `BLOCKED/UNKNOWN: ${recolorGate.detail}`);
  const twoStageGate = safety.decisions.find(({ rule }) => rule === "AWR-142");
  if (twoStageGate?.status === "BLOCKED" || twoStageGate?.status === "BLOCKED_UNKNOWN") {
    append("AWR-142", `BLOCKED: ${twoStageGate.detail}`);
  }

  const beforeKey = input.currentHairCode.trim().replace(/[.,]/g, "/");
  const before = blockedSwatch(input.currentHairCode,
    current.status !== "KNOWN" ? "كود الشعر الحالي غير معروف." :
      VERIFIED_DIGITAL_SWATCHES[beforeKey] ? "قيمة رقمية متاحة." :
        "لا توجد قيمة RGB/Lab رقمية موثقة لهذا الكود في كتالوج Elgon الحالي.");
  const invalidComponent = components.some(({ status }) => status !== "VERIFIED_INPUT");
  const afterReason = oxidantRejection ? "20 Vol REJECTED؛ لا تعرض خصلة بعد ناجحة." :
    fashionPair ? "Fashion + Fashion غير موثق؛ اعرض المكونين منفصلين فقط." :
      invalidComponent ? "يوجد كود أو وزن مكوّن BLOCKED/UNKNOWN." :
        "لا توجد خريطة لون رقمي موثقة للدرجة أو معادلة مزج رقمية معتمدة من Elgon.";
  const mixtureKey = input.shadeComponents.map(({ code }) => code.trim().replace(/[.,]/g, "/")).join("+");
  const mixture = blockedSwatch(mixtureKey, VERIFIED_MIXTURE_SWATCHES[mixtureKey]
    ? "قيمة لون الخلطة متاحة." : afterReason);
  const after = blockedSwatch(mixtureKey, afterReason);
  append("AWR-001", `BLOCKED/UNKNOWN: معاينة اللون والخلطة لا تملك قيمة رقمية موثقة؛ لا يتم إنشاء خصلة أو مربع لون تخميني.`);

  return {
    status: "BLOCKED",
    before, after, mixture, components, trace,
    executionAuthorized: false,
    approvedForFormulaExecution: false,
  };
}
