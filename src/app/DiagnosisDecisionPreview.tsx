import { useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import { salonSkills } from "../domain/skills.js";
import { SALON_EDUCATIONAL_JOURNEYS } from "../domain/scenarios/salon-educational-journeys.js";
import ModaFormulaPreview from "./ModaFormulaPreview.js";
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
    <section className="salon-skills-suggestions" aria-label="اقتراحات مهارات الصالون">
      <h3>مهارات صالون مقترحة — منفصلة عن الحساب</h3>
      <ul>
        {salonSkills.map((skill) => <li key={skill.id}>
          <strong>{skill.id} · {skill.title}</strong>
          <p><strong>متى تستخدم:</strong> {skill.whenToUse}</p>
          <p><strong>مع Moda:</strong> {skill.withModa}</p>
          <p><strong>متى يُمنع استخدامها:</strong> {skill.doNotUseWhen}</p>
          <small>{skill.boundary}</small>
        </li>)}
      </ul>
    </section>
    <section className="salon-educational-journeys" aria-label="رحلات تعليمية جديدة">
      <h3>رحلات تعليمية جديدة — غير قابلة للتنفيذ</h3>
      <ul>
        {SALON_EDUCATIONAL_JOURNEYS.map((journey) => <li key={journey.id}>
          <strong>{journey.id} · {journey.title}</strong>
          <p><strong>الهدف التعليمي:</strong> {journey.clientGoal}</p>
          <p><strong>محور التشخيص:</strong> {journey.diagnosisFocus.join("، ")}</p>
          <p>{journey.educationalBoundary}</p>
          <small>ADOPTED_WORKING_RULE — بانتظار تأكيد Elgon · تعليمي فقط · التنفيذ والحساب محظوران.</small>
        </li>)}
      </ul>
    </section>
    <ModaFormulaPreview diagnosis={diagnosis} />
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
