import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { DiagnosisAssessment } from "../domain/diagnosis/client-diagnosis.js";
import { serviceLabels } from "./ServiceOutcomeSections.js";

export function ServiceOutcomePlanFields({
  diagnosis,
  diagnosisId,
  diagnosisStatus,
  clientRef,
  recordedBy,
  planId,
  planVersion,
  sourceRuleIds,
  planSummary,
  onRecordedByChange,
  onPlanIdChange,
  onPlanVersionChange,
  onSourceRuleIdsChange,
  onPlanSummaryChange
}: {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
  diagnosisStatus: DiagnosisAssessment["status"];
  clientRef: string;
  recordedBy: string;
  planId: string;
  planVersion: string;
  sourceRuleIds: string;
  planSummary: string;
  onRecordedByChange: (value: string) => void;
  onPlanIdChange: (value: string) => void;
  onPlanVersionChange: (value: string) => void;
  onSourceRuleIdsChange: (value: string) => void;
  onPlanSummaryChange: (value: string) => void;
}) {
  const statusLabel = diagnosisStatus === "ready_for_professional_review"
    ? "مكتمل للمراجعة المهنية"
    : diagnosisStatus === "hold_for_professional_assessment"
      ? "موقوف — يحتاج تقييماً مهنياً"
      : "غير مكتمل";

  return <section className="diagnosis-card">
    <div className="diagnosis-card-heading"><span>01</span><div><h3>ربط الخدمة بالخطة</h3><p>أدخلي مراجع القواعد إذا كانت متاحة وموثقة؛ لا تختلقي مراجع. غيابها لا يمنع حفظ سجل الصالون، لكنه يستبعد الحالة من التعلّم العالمي.</p></div></div>
    <div className="diagnosis-fields">
      <label>نوع الخدمة<input readOnly value={diagnosis.service ? serviceLabels[diagnosis.service] : "لم تُحدد في التشخيص"} /></label>
      <label>مرجع التشخيص<input readOnly value={diagnosisId} /></label>
      <label>حالة التشخيص<input readOnly value={statusLabel} /></label>
      <label>مرجع الزبون المستعار<input readOnly value={clientRef} /></label>
      <label>مرجع الموظفة المستعار<input value={recordedBy} onChange={(event) => onRecordedByChange(event.target.value)} placeholder="معرّف موظفة غير كاشف للهوية" /></label>
      <label>معرّف الخطة<input value={planId} onChange={(event) => onPlanIdChange(event.target.value)} /></label>
      <label>إصدار الخطة<input value={planVersion} onChange={(event) => onPlanVersionChange(event.target.value)} placeholder="مثال: plan-v1" /></label>
      <label>مراجع القواعد المصدرية (اختيارية للتوثيق)<input value={sourceRuleIds} onChange={(event) => onSourceRuleIdsChange(event.target.value)} placeholder="معرّف، معرّف (منفصلة بفاصلة)" /></label>
    </div>
    <label className="diagnosis-notes">ملخص الخطة<textarea rows={2} value={planSummary} onChange={(event) => onPlanSummaryChange(event.target.value)} /></label>
  </section>;
}
