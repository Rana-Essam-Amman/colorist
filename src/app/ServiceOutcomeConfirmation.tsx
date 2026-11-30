import type { ServiceOutcomeAssessment, ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import type { StoredServiceCase } from "../lib/api/client.js";
import { serviceLabels } from "./ServiceOutcomeSections.js";

export function ServiceOutcomeConfirmation({
  record,
  assessment,
  submissionEnabled,
  canCreateCase,
  canSubmit,
  pendingSubmission,
  submissionStatus,
  submissionMessage,
  savedCase,
  onSubmit,
  onUnlock
}: {
  record: ServiceOutcomeRecord;
  assessment: ServiceOutcomeAssessment;
  submissionEnabled: boolean;
  canCreateCase: boolean;
  canSubmit: boolean;
  pendingSubmission: boolean;
  submissionStatus: "idle" | "submitting" | "saved" | "error";
  submissionMessage: string;
  savedCase: StoredServiceCase | null;
  onSubmit: () => void;
  onUnlock: () => void;
}) {
  return <section className="diagnosis-card" aria-live="polite">
    <div className="diagnosis-card-heading"><span>04</span><div><h3>مراجعة نهائية قبل الحفظ</h3><p>ثبّتي صحة المراجع والقياسات والموافقات. بعد بدء الإرسال تُقفل الحقول للحفاظ على نفس الطلب عند إعادة المحاولة.</p></div></div>
    <p>مرجع الحالة: <strong>{record.recordId}</strong></p>
    <p>الزبون: <strong>{record.subjectRef}</strong> · الخدمة: <strong>{serviceLabels[record.service]}</strong></p>
    <p>موافقة سجل الصالون: <strong>ممنوحة</strong> · التعلّم الثانوي: <strong>{record.consent.secondaryLearning.status === "granted" ? "ممنوح" : "غير ممنوح"}</strong> · الصور: <strong>مرفوضة</strong></p>
    {!submissionEnabled && <p className="privacy-warning">الحفظ عبر الخادم غير مفعّل في هذا الإصدار. لن يُرسل أي طلب أو بيانات.</p>}
    {!canCreateCase && <p className="privacy-warning">صلاحية المشاهدة لا تسمح بإنشاء سجل خدمة.</p>}
    {assessment.status === "invalid" && <p className="privacy-warning">السجل غير صالح للحفظ.</p>}
    {submissionMessage && <p className={submissionStatus === "saved" ? "assessment-clear" : "privacy-warning"} role="status">{submissionMessage}</p>}
    {savedCase && <p>رقم السجل المحفوظ: <strong>{savedCase.id}</strong></p>}
    {submissionStatus !== "saved" && <button type="button" className="primary-button outcome-submit" disabled={!canSubmit || submissionStatus === "submitting"} onClick={onSubmit}>
      {submissionStatus === "submitting" ? "جارٍ الحفظ..." : submissionStatus === "error" ? "إعادة المحاولة بنفس الطلب" : "حفظ سجل الخدمة"}
    </button>}
    <button type="button" className="secondary-button" disabled={pendingSubmission || submissionStatus === "saved"} onClick={onUnlock}>تعديل البيانات قبل الإرسال</button>
  </section>;
}
