import { useMemo, useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import { calculateFormula, createDiagnosisInputFromDiagnosis } from "../domain/formula/clarification.js";
import type { DiagnosisPreviewResponse } from "../lib/api/diagnosis-preview-contract.js";

type PreviewReader = (tenantId: string, diagnosis: ClientDiagnosis) => Promise<DiagnosisPreviewResponse>;
type PreviewState =
  | { status: "idle" }
  | { status: "loading"; diagnosis: ClientDiagnosis }
  | { status: "error"; diagnosis: ClientDiagnosis }
  | { status: "ready"; diagnosis: ClientDiagnosis; result: DiagnosisPreviewResponse };

const decisionLabels: Record<DiagnosisPreviewResponse["decision"]["status"], string> = {
  DO_NOT_PROCEED: "توقّف — لا تتابعي الخدمة",
  MORE_INFORMATION_REQUIRED: "يلزم استكمال المعلومات",
  MANUFACTURER_CONFIRMATION_REQUIRED: "يلزم تأكيد الشركة المصنّعة",
  PROFESSIONAL_REVIEW_REQUIRED: "جاهز للمراجعة المهنية"
};

const evidenceLabels: Record<string, string> = {
  unavailable: "الأدلة غير متاحة",
  mapping_confirmation_required: "تأكيد نطاق السوق والمنتج مطلوب",
  product_line_not_supported: "خط المنتج غير مدعوم",
  registry_invalid: "سجل الأدلة غير صالح",
  market_scope_unestablished: "نطاق السوق غير مثبت — توجد ادعاءات بانتظار تحديد السوق",
  no_applicable_claims: "لا توجد ادعاءات أدلة منطبقة",
  claims_blocked: "بعض الأدلة غير معتمدة",
  conflict_detected: "يوجد تعارض في الأدلة",
  scope_verified: "نطاق المنتج موثّق — ليس دليلاً خاصاً بالتشخيص"
};

const mappingLabels: Record<DiagnosisPreviewResponse["diagnosisClaimMapping"]["status"], string> = {
  scope_unavailable: "نطاق المنتج والسوق غير محدد",
  invalid_registry: "سجل ربط التشخيص بالأدلة غير صالح",
  not_configured: "ربط التشخيص بالأدلة لم يُعَدّ بعد",
  no_service_match: "لا يوجد ربط مقترح لهذه الخدمة",
  ambiguous_proposals: "يوجد أكثر من ربط مقترح ويحتاج إلى حسم",
  diagnosis_fields_incomplete: "التشخيص ينقصه بعض الحقول المطلوبة",
  proposal_pending_review: "الربط المقترح ينتظر المراجعة والاعتماد"
};

export default function DiagnosisDecisionPreview({
  tenantId,
  diagnosis,
  preview
}: {
  tenantId: string;
  diagnosis: ClientDiagnosis;
  preview: PreviewReader;
}) {
  const [state, setState] = useState<PreviewState>({ status: "idle" });
  const diagnosisInput = useMemo(() => createDiagnosisInputFromDiagnosis(diagnosis), [diagnosis]);
  const formula = useMemo(
    () => diagnosisInput.status === "READY" ? calculateFormula(diagnosisInput.input) : null,
    [diagnosisInput]
  );
  const formulaExecutionAllowed = false;
  const visible = state.status !== "idle" && state.diagnosis === diagnosis;
  const loading = state.status === "loading";
  const result = visible && state.status === "ready" ? state.result : null;

  async function requestPreview() {
    setState({ status: "loading", diagnosis });
    try {
      const response = await preview(tenantId, diagnosis);
      setState({ status: "ready", diagnosis, result: response });
    } catch {
      setState({ status: "error", diagnosis });
    }
  }

  return <section className="server-preview" aria-live="polite">
    <div className="server-preview-result" data-testid="formula-educational-preview">
      <strong>DRAFT_EDUCATIONAL_PREVIEW</strong>
      {formula ? <>
        <span>المسار: {formula.route}</span>
        <span>الألوان: {formula.colorParts.length > 0
          ? formula.colorParts.map(part => `${part.shade} · ${part.grams}غ`).join(" + ")
          : "لا توجد تركيبة مباشرة لهذا المسار"}</span>
        <span>المؤكسد: {formula.developer.product} · {formula.developer.vol} Vol · {formula.developer.grams}غ</span>
        <span>الوقت المعروض في المحرك: {formula.timeMinutes} دقيقة</span>
        {formula.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
      </> : <span>المعاينة الحسابية متوقفة — حقول التشخيص المطلوبة غير مكتملة: {diagnosisInput.status === "BLOCKED" ? diagnosisInput.missingFields.join("، ") : ""}</span>}
      <small>formulaExecutionAllowed = {String(formulaExecutionAllowed)}</small>
      <small>approved_for_formula_execution = {String(formula?.approved_for_formula_execution ?? false)}</small>
      <small>canExport = {String(formula?.canExport ?? false)} · canPrint = {String(formula?.canPrint ?? false)}</small>
      <small>معاينة تعليمية فقط؛ لا تعتمد وصفة ولا تسمح بالتنفيذ أو التصدير أو الطباعة.</small>
    </div>
    <div className="server-preview-heading">
      <div><span className="eyebrow">تقييم الخادم</span><h3>مراجعة قرار التشخيص</h3></div>
      <button type="button" className="secondary-button" onClick={() => void requestPreview()} disabled={loading}>
        {loading ? "جارٍ التقييم…" : result ? "إعادة التقييم" : "إرسال التشخيص للتقييم"}
      </button>
    </div>
    <p>يرسل التشخيص إلى خادم Colorist لتقييم السلامة. النتيجة مؤقتة وغير محفوظة.</p>
    {visible && state.status === "error" && <div className="server-preview-error" role="alert">
      تعذّر إكمال التقييم. تحققي من الاتصال والصلاحية ثم أعيدي المحاولة.
    </div>}
    {result && <>
      <div className="server-preview-result">
        <strong>{decisionLabels[result.decision.status]}</strong>
        <span>{evidenceLabels[result.evidenceResolution.status] ?? "حالة الأدلة غير معروفة"}</span>
        {result.evidenceResolution.unestablishedMarketClaimCount > 0 &&
          <small>ادعاءات لم يثبت نطاق سوقها: {result.evidenceResolution.unestablishedMarketClaimCount}</small>}
        <small>تاريخ التقييم: {result.assessmentDate}</small>
      </div>
      <div className="server-preview-result">
        <strong>ربط التشخيص بالأدلة</strong>
        <span>{mappingLabels[result.diagnosisClaimMapping.status]}</span>
        {result.diagnosisClaimMapping.matchingProposalCount > 0 &&
          <small>عدد المقترحات المطابقة: {result.diagnosisClaimMapping.matchingProposalCount}</small>}
        {result.diagnosisClaimMapping.unresolvedDiagnosisFields.length > 0 &&
          <small>حقول تحتاج استكمالاً: {result.diagnosisClaimMapping.unresolvedDiagnosisFields.map((field) => field.field).join("، ")}</small>}
      </div>
      {result.decision.diagnosisAssessment.issues.length > 0 && <ul>
        {result.decision.diagnosisAssessment.issues.map((issue, index) =>
          <li key={issue.code + issue.field + index}>
            <strong>{issue.severity === "blocking" ? "مانع" : "تنبيه"}</strong>{issue.message}
          </li>
        )}
      </ul>}
      <p className="server-preview-boundary">
        هذا التقييم لا يعتمد خلطة ولا يسمح بالتنفيذ الكيميائي. الربط المقترح لا يصبح قاعدة تنفيذية دون مراجعة مستقلة واعتماد أدلة المنتج.
      </p>
    </>}
    <small className="server-preview-boundary">توليد الخلطة والتنفيذ الكيميائي معطّلان دائماً.</small>
  </section>;
}
