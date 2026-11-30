import type { AllergyAlertTest, ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";

export default function ConsultationSafetyFields({
  diagnosis,
  onDiagnosisChange
}: {
  diagnosis: ClientDiagnosis;
  onDiagnosisChange: (update: (current: ClientDiagnosis) => ClientDiagnosis) => void;
}) {
  const updateAllergyTest = (patch: Partial<AllergyAlertTest>) => {
    onDiagnosisChange((current) => ({
      ...current,
      allergyAlertTest: { ...current.allergyAlertTest, ...patch }
    }));
  };

  return <section className="diagnosis-card">
    <div className="diagnosis-card-heading"><span>03</span><div><h3>التاريخ الكيميائي واختبارات السلامة</h3><p>اختبار تنبيه الحساسية منفصل عن اختبار الخصلة، ولا يجوز استبدال أحدهما بالآخر.</p></div></div>
    <div className="diagnosis-fields">
      <label>اختبار الخصلة
        <select value={diagnosis.strandTest} onChange={(event) => onDiagnosisChange((current) => ({ ...current, strandTest: event.target.value as ClientDiagnosis["strandTest"] }))}>
          <option value="notDone">لم يُجرَ</option><option value="passed">اجتاز الاختبار</option><option value="failed">فشل الاختبار</option><option value="notApplicable">غير منطبق</option>
        </select>
      </label>
      <label>اختبار تنبيه الحساسية
        <select value={diagnosis.allergyAlertTest.status} onChange={(event) => {
          const status = event.target.value as AllergyAlertTest["status"];
          updateAllergyTest(status === "notDone"
            ? { status, performedAt: null, instructionSourceRef: null, instructionsFollowed: false }
            : { status });
        }}>
          <option value="notDone">لم يُجرَ</option><option value="noReaction">لم تظهر استجابة أثناء الاختبار</option><option value="reaction">ظهرت استجابة</option>
        </select>
      </label>
      {diagnosis.allergyAlertTest.status !== "notDone" && <>
        <label>تاريخ إجراء الاختبار
          <input type="date" value={diagnosis.allergyAlertTest.performedAt ?? ""} onChange={(event) => updateAllergyTest({ performedAt: event.target.value || null })} />
        </label>
        <label>مرجع تعليمات الشركة الحالية للمنتج والسوق
          <input value={diagnosis.allergyAlertTest.instructionSourceRef ?? ""} onChange={(event) => updateAllergyTest({ instructionSourceRef: event.target.value || null })} placeholder="مرجع العبوة أو النشرة الحالية" />
        </label>
        <label className="diagnosis-notes">
          <input type="checkbox" checked={diagnosis.allergyAlertTest.instructionsFollowed} onChange={(event) => updateAllergyTest({ instructionsFollowed: event.target.checked })} />
          أؤكد أن الاختبار أُجري وفق تعليمات الشركة الحالية للمنتج والسوق
        </label>
      </>}
      <label>حالة فروة الرأس
        <select value={diagnosis.scalpAssessment} onChange={(event) => onDiagnosisChange((current) => ({ ...current, scalpAssessment: event.target.value as ClientDiagnosis["scalpAssessment"] }))}>
          <option value="unknown">لم تُقيّم</option><option value="normal">طبيعية</option><option value="irritated">متهيجة</option><option value="wounded">مصابة / مجروحة</option>
        </select>
      </label>
      <label>إضاءة تقييم اللون
        <select value={diagnosis.assessmentLighting} onChange={(event) => onDiagnosisChange((current) => ({ ...current, assessmentLighting: event.target.value as ClientDiagnosis["assessmentLighting"] }))}>
          <option value="unknown">غير محددة</option><option value="standardized">إضاءة محايدة موحدة</option><option value="nonStandardized">إضاءة غير موحدة</option>
        </select>
      </label>
    </div>
    <p className="assessment-boundary">اتبعي تعليمات Elgon الحالية حرفياً، بما فيها التوقيت والخطوات الخاصة بالمنتج والسوق؛ التطبيق لا يخترع توقيتاً أو تعليمات. عدم ظهور استجابة أثناء الاختبار لا يضمن عدم حدوث تفاعل لاحق.</p>
  </section>;
}
