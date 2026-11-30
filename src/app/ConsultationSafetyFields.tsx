import type { AllergyAlertTest, ChemicalTreatment, ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import { treatmentLabels } from "./ConsultationFields.js";

export default function ConsultationSafetyFields({
  diagnosis,
  onDiagnosisChange
}: {
  diagnosis: ClientDiagnosis;
  onDiagnosisChange: (update: (current: ClientDiagnosis) => ClientDiagnosis) => void;
}) {
  const updateTreatment = (treatment: ChemicalTreatment | "") => {
    onDiagnosisChange((current) => ({
      ...current,
      chemicalHistory: {
        completeness: treatment === "" || (treatment !== "none" && treatment !== "unknown") ? "incomplete" : treatment === "unknown" ? "unknown" : "complete",
        entries: treatment === "" || treatment === "none" || treatment === "unknown" ? [] : [{ treatment, occurredAt: null, details: null }]
      }
    }));
  };

  const updateAllergyTest = (patch: Partial<AllergyAlertTest>) => {
    onDiagnosisChange((current) => ({
      ...current,
      allergyAlertTest: { ...current.allergyAlertTest, ...patch }
    }));
  };

  return <section className="diagnosis-card">
    <div className="diagnosis-card-heading"><span>03</span><div><h3>التاريخ الكيميائي واختبارات السلامة</h3><p>اختبار تنبيه الحساسية منفصل عن اختبار الخصلة، ولا يجوز استبدال أحدهما بالآخر.</p></div></div>
    <div className="diagnosis-fields">
      <label>التاريخ الكيميائي
        <select value={diagnosis.chemicalHistory.entries[0]?.treatment ?? (diagnosis.chemicalHistory.completeness === "unknown" ? "unknown" : diagnosis.chemicalHistory.completeness === "complete" ? "none" : "")} onChange={(event) => updateTreatment(event.target.value as ChemicalTreatment | "")}>
          <option value="">لم يكتمل التقييم</option>{Object.entries(treatmentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {diagnosis.chemicalHistory.entries.length > 0 && <>
        <label>تاريخ آخر معالجة معروف
          <input type="date" value={diagnosis.chemicalHistory.entries[0]?.occurredAt ?? ""} onChange={(event) => onDiagnosisChange((current) => ({ ...current, chemicalHistory: { ...current.chemicalHistory, completeness: event.target.value ? "complete" : "incomplete", entries: current.chemicalHistory.entries.map((entry, index) => index === 0 ? { ...entry, occurredAt: event.target.value || null } : entry) } }))} />
        </label>
        <label>تفاصيل المنتج أو المعالجة
          <input value={diagnosis.chemicalHistory.entries[0]?.details ?? ""} onChange={(event) => onDiagnosisChange((current) => ({ ...current, chemicalHistory: { ...current.chemicalHistory, entries: current.chemicalHistory.entries.map((entry, index) => index === 0 ? { ...entry, details: event.target.value || null } : entry) } }))} placeholder="المنتج أو ملاحظات التاريخ الكيميائي" />
        </label>
      </>}
      <label>اختبار الخصلة
        <select value={diagnosis.strandTest} onChange={(event) => onDiagnosisChange((current) => ({ ...current, strandTest: event.target.value as ClientDiagnosis["strandTest"] }))}>
          <option value="notDone">لم يُجرَ</option><option value="passed">اجتاز الاختبار</option><option value="failed">فشل الاختبار</option><option value="notApplicable">غير منطبق</option>
        </select>
      </label>
      <label>اختبار تنبيه الحساسية
        <select value={diagnosis.allergyAlertTest.status} onChange={(event) => {
          const status = event.target.value as AllergyAlertTest["status"];
          updateAllergyTest(status === "notDone"
            ? { status, performedAt: null, observationCompletedAt: null, testedProductRef: null, instructionSourceRef: null, instructionsFollowed: false }
            : { status });
        }}>
          <option value="notDone">لم يُجرَ</option><option value="noReaction">لم تظهر استجابة أثناء الاختبار</option><option value="reaction">ظهرت استجابة</option>
        </select>
      </label>
      {diagnosis.allergyAlertTest.status !== "notDone" && <>
        <label>تاريخ إجراء الاختبار
          <input type="date" value={diagnosis.allergyAlertTest.performedAt ?? ""} onChange={(event) => updateAllergyTest({ performedAt: event.target.value || null })} />
        </label>
        <label>تاريخ اكتمال المراقبة وتسجيل النتيجة\n          <input type="date" value={diagnosis.allergyAlertTest.observationCompletedAt ?? ""} onChange={(event) => updateAllergyTest({ observationCompletedAt: event.target.value || null })} />\n        </label>\n        <label>المنتج المحدد الذي أُجري عليه الاختبار
          <input value={diagnosis.allergyAlertTest.testedProductRef ?? ""} onChange={(event) => updateAllergyTest({ testedProductRef: event.target.value || null })} placeholder="كود المنتج أو درجته المحددة" />
        </label>
        <label>مرجع تعليمات الشركة الحالية للمنتج والسوق
          <input value={diagnosis.allergyAlertTest.instructionSourceRef ?? ""} onChange={(event) => updateAllergyTest({ instructionSourceRef: event.target.value || null })} placeholder="مرجع العبوة أو النشرة الحالية" />
        </label>
        <label className="diagnosis-notes">
          <input type="checkbox" checked={diagnosis.allergyAlertTest.instructionsFollowed} onChange={(event) => updateAllergyTest({ instructionsFollowed: event.target.checked })} />
          أؤكد إجراء الاختبار واستكمال فترة المراقبة وفق تعليمات الشركة الحالية للمنتج والسوق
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
    <label className="diagnosis-notes">ملاحظات مهنية غير تعريفية
      <textarea value={diagnosis.notes} onChange={(event) => onDiagnosisChange((current) => ({ ...current, notes: event.target.value }))} rows={3} placeholder="لا تكتبي اسم الزبونة أو رقم هاتفها أو أي بيانات تعريفية." />
    </label>
    <p className="assessment-boundary">اتبعي تعليمات Elgon الحالية حرفياً، بما فيها التوقيت والخطوات الخاصة بالمنتج والسوق؛ التطبيق لا يخترع توقيتاً أو تعليمات. عدم ظهور استجابة أثناء الاختبار لا يضمن عدم حدوث تفاعل لاحق.</p>
  </section>;
}
