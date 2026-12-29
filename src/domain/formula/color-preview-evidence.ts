import { evaluateSafetyBoundaries } from "./safety-boundary-guards";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import { interpretElgonShadeCode } from "./elgon-shade-code";
import { evaluateTechniqueSafety } from "./technique-safety-guards";
import type { ColorPreviewInput, PreviewStatus, PreviewTraceStep } from "./color-preview-types";

export interface PreviewEvidence {
  components: Array<{ code: string; grams: number; status: PreviewStatus }>;
  trace: PreviewTraceStep[];
  currentKnown: boolean;
  fashionPair: boolean;
  oxidantRejected: boolean;
  twoStageBlocked: boolean;
}

export function resolvePreviewEvidence(input: ColorPreviewInput): PreviewEvidence {
  const trace: PreviewTraceStep[] = [];
  const append = (rule: PreviewTraceStep["rule"], detail: string): void => {
    trace.push({ step: trace.length + 1, rule, detail });
  }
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
    const known = classifyModaStylingShadeCode(component.code).status === "KNOWN";
    const validMass = Number.isFinite(component.grams) && component.grams > 0;
    const status: PreviewStatus = known && validMass ? "VERIFIED_INPUT" : "BLOCKED_UNKNOWN";
    append("AWR-001", status === "VERIFIED_INPUT"
      ? `VERIFIED_INPUT: ${component.code} — ${component.grams}غ مدخل منفصل؛ ليس لوناً محسوباً.`
      : `BLOCKED/UNKNOWN: كود أو وزن المكوّن ${component.code} غير صالح أو غير موثق.`);
    return { ...component, status };
  });
  const fashionPair = safety.caseValidations.some(({ id, status, detail }) =>
    id === "AWR-001" && status === "BLOCKED_UNKNOWN" && detail.includes("Fashion + Fashion"));
  if (fashionPair) append("AWR-001", "BLOCKED/UNKNOWN: Fashion + Fashion غير موثق؛ المكونان يبقيان منفصلين.");
  const oxidantRejected = safety.caseValidations.some(({ id, status }) => id === "AWR-018" && status === "REJECTED");
  if (oxidantRejected) append("AWR-018", "REJECTED: 20 Vol مرفوض لعدم مطابقة فرق الرفع؛ لا استبدال تلقائي.");
  else if (input.confirmedOxidantVol !== undefined) append("AWR-018",
    `VERIFIED_INPUT: ${input.confirmedOxidantVol} Vol مدخل مؤكد؛ لا يثبت وحده نجاح نتيجة اللون.`);
  const recolorGate = evaluateSafetyBoundaries().decisions.find(({ rule }) => rule === "AWR-061");
  if (recolorGate) append("AWR-061", `BLOCKED/UNKNOWN: ${recolorGate.detail}`);
  const twoStageGate = safety.decisions.find(({ rule }) => rule === "AWR-142");
  const twoStageBlocked = twoStageGate?.status === "BLOCKED" || twoStageGate?.status === "BLOCKED_UNKNOWN";
  if (twoStageBlocked) append("AWR-142", `BLOCKED: ${twoStageGate.detail}`);
  return { components, trace, currentKnown: current.status === "KNOWN", fashionPair, oxidantRejected, twoStageBlocked };
}
