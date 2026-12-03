import { resolvePreviewEvidence } from "./color-preview-evidence";
import { unavailableBeforeSwatch, unavailableResultSwatch } from "./color-preview-swatches";
import type { ColorPreviewInput, ColorPreviewResult } from "./color-preview-types";

export type { ColorPreviewResult } from "./color-preview-types";

export function evaluateColorPreview(input: ColorPreviewInput): ColorPreviewResult {
  const evidence = resolvePreviewEvidence(input);
  const invalidComponent = evidence.components.some(({ status }) => status !== "VERIFIED_INPUT");
  const afterReason = evidence.oxidantRejected ? "20 Vol REJECTED؛ لا تعرض خصلة بعد ناجحة." :
    evidence.fashionPair ? "Fashion + Fashion غير موثق؛ اعرض المكونين منفصلين فقط." :
      invalidComponent ? "يوجد كود أو وزن مكوّن BLOCKED/UNKNOWN." :
        "لا توجد خريطة لون رقمي موثقة للدرجة أو معادلة مزج رقمية معتمدة من Elgon.";
  const mixtureKey = input.shadeComponents.map(({ code }) => code.trim().replace(/[.,]/g, "/")).join("+");
  const before = unavailableBeforeSwatch(input.currentHairCode, evidence.currentKnown);
  const after = unavailableResultSwatch(mixtureKey, afterReason);
  const mixture = unavailableResultSwatch(mixtureKey, afterReason);
  evidence.trace.push({
    step: evidence.trace.length + 1,
    rule: "AWR-001",
    detail: "BLOCKED/UNKNOWN: لا توجد قيم رقمية موثقة لرسم الخصلة أو مربع لون الخلطة؛ لا يتم إنشاء لون تخميني.",
  });
  return {
    status: "BLOCKED",
    before, after, mixture,
    components: evidence.components,
    trace: evidence.trace,
    executionAuthorized: false,
    approvedForFormulaExecution: false,
  };
}
