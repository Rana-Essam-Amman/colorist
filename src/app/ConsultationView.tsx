import { useMemo } from "react";
import ConsultationSafetyFields from "./ConsultationSafetyFields.js";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  HAIR_ZONES,
  SERVICE_TYPES,
  assessDiagnosis,
  type ChemicalTreatment,
  type ClientDiagnosis,
  type HairZone,
  type ZoneDiagnosis
} from "../domain/diagnosis/client-diagnosis.js";
import {
  serviceLabels,
  treatmentLabels,
  ZoneFields
} from "./ConsultationFields.js";

export { createEmptyDiagnosis } from "./ConsultationFields.js";

export default function ConsultationView({
  diagnosis,
  onDiagnosisChange,
  onReset
}: {
  diagnosis: ClientDiagnosis;
  onDiagnosisChange: (update: (current: ClientDiagnosis) => ClientDiagnosis) => void;
  onReset: () => void;
}) {
  const setDiagnosis = onDiagnosisChange;
  const assessment = useMemo(() => assessDiagnosis(diagnosis), [diagnosis]);
  const patchZone = (zone: HairZone, patch: Partial<ZoneDiagnosis>) => {
    setDiagnosis((current) => ({ ...current, zones: { ...current.zones, [zone]: { ...current.zones[zone], ...patch } } }));
  };
  const updateTreatment = (treatment: ChemicalTreatment | "") => {
    setDiagnosis((current) => ({
      ...current,
      chemicalHistory: {
        completeness: treatment === "" || (treatment !== "none" && treatment !== "unknown") ? "incomplete" : treatment === "unknown" ? "unknown" : "complete",
        entries: treatment === "" || treatment === "none" || treatment === "unknown" ? [] : [{ treatment, occurredAt: null, details: null }]
      }
    }));
  };

  return <section className="consultation-page">
    <div className="consultation-intro">
      <span className="eyebrow">استشارة جديدة · تشخيص مهني</span>
      <h2>سجّلي حالة الشعر قبل اختيار أي خدمة.</h2>
      <p>التقييم منفصل لكل منطقة. اتركي المعلومة فارغة إذا لم تُقَس؛ لا تخمّني مستوى أو نسبة.</p>
      <span className="temporary-note">جلسة مؤقتة: لا يتم حفظ المدخلات أو إرسالها إلى خادم. تحديث الصفحة يمسحها.</span>
    </div>

    <form className="diagnosis-form" onSubmit={(event) => event.preventDefault()}>
      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>01</span><div><h3>الخدمة واللون</h3><p>اختاري الخدمة والأقرب إلى اللون الحالي والهدف من كتالوج Elgon.</p></div></div>
        <div className="diagnosis-fields">
          <label>نوع الخدمة
            <select value={diagnosis.service ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, service: event.target.value ? event.target.value as ClientDiagnosis["service"] : null }))}>
              <option value="">اختاري الخدمة</option>{SERVICE_TYPES.map((service) => <option key={service} value={service}>{serviceLabels[service]}</option>)}
            </select>
          </label>
          <label>اللون الحالي الأقرب
            <select value={diagnosis.currentSwatchId ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, currentSwatchId: event.target.value || null }))}>
              <option value="">اختاري كود اللون</option>{catalog.shades.filter((shade) => !["Correctors"].includes(shade.family)).map((shade) => <option key={shade.code} value={shade.code}>{shade.code} · {shade.family}</option>)}
            </select>
          </label>
          <label>اللون المستهدف
            <select value={diagnosis.targetSwatchId ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, targetSwatchId: event.target.value || null }))}>
              <option value="">اختاري كود اللون</option>{catalog.shades.filter((shade) => !["Correctors"].includes(shade.family)).map((shade) => <option key={shade.code} value={shade.code}>{shade.code} · {shade.family}</option>)}
            </select>
          </label>
          <label>طول الشعر
            <select value={diagnosis.length ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, length: event.target.value ? event.target.value as ClientDiagnosis["length"] : null }))}>
              <option value="">اختاري الطول</option><option value="short">قصير</option><option value="medium">متوسط</option><option value="long">طويل</option>
            </select>
          </label>
          <label>كثافة الشعر
            <select value={diagnosis.density ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, density: event.target.value ? event.target.value as ClientDiagnosis["density"] : null }))}>
              <option value="">اختاري الكثافة</option><option value="light">خفيف</option><option value="medium">متوسط</option><option value="dense">كثيف</option>
            </select>
          </label>
        </div>
      </section>

      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>02</span><div><h3>تشخيص المناطق الثلاث</h3><p>لا تفترضي أن الجذور والأطوال والأطراف لها نفس المستوى أو الحالة.</p></div></div>
        {HAIR_ZONES.map((zone) => <ZoneFields key={zone} zone={zone} profile={diagnosis.zones[zone]} onPatch={(patch) => patchZone(zone, patch)} />)}
      </section>

      <ConsultationSafetyFields diagnosis={diagnosis} onDiagnosisChange={setDiagnosis} />

      <section className="assessment-panel" aria-live="polite">
        <div className="assessment-heading"><div><span className="eyebrow">نتيجة التقييم الآلي للمدخلات</span><h3>{assessment.status === "ready_for_professional_review" ? "مكتمل للمراجعة المهنية" : assessment.status === "hold_for_professional_assessment" ? "توقّف — يلزم تقييم مهني حضوري" : "التشخيص غير مكتمل"}</h3></div><span className={assessment.status === "ready_for_professional_review" ? "assessment-count ready" : "assessment-count"}>{assessment.issues.length} ملاحظة</span></div>
        {assessment.issues.length > 0 ? <ul>{assessment.issues.map((issue, index) => <li key={index}><strong>{issue.severity === "blocking" ? "مانع" : "تنبيه"}</strong>{issue.message}</li>)}</ul> : <p className="assessment-clear">لا توجد نواقص في الحقول المطلوبة. هذا لا يعني اعتماد الخلطة أو السماح بالتنفيذ.</p>}
        <div className="assessment-boundary">توليد الخلطة: معطّل · تنفيذ الصبغة: غير مسموح · يلزم اعتماد المختصة ومراجعة أدلة الشركة.</div>
        <button type="button" className="secondary-button" onClick={onReset}>مسح التشخيص المؤقت</button>
      </section>
    </form>
  </section>;
}
