import { useMemo } from "react";
import ConsultationSafetyFields from "./ConsultationSafetyFields.js";
import GreyServiceStrategyFields from "./GreyServiceStrategyFields.js";
import DiagnosisDecisionPreview from "./DiagnosisDecisionPreview.js";
import type { DiagnosisPreviewResponse } from "../lib/api/diagnosis-preview-contract.js";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  HAIR_ZONES,
  assessDiagnosis,
  type ClientDiagnosis,
  type HairZone,
  type ZoneDiagnosis
} from "../domain/diagnosis/client-diagnosis.js";
import { SERVICE_INTENT_GROUPS } from "./service-intent-options.js";
import { getHairColorMapSummary } from "./hair-color-map-summary.js";
import {
  serviceLabels,
  ZoneFields
} from "./ConsultationFields.js";

export { createEmptyDiagnosis } from "./ConsultationFields.js";

export default function ConsultationView({
  diagnosis,
  onDiagnosisChange,
  onReset,
  tenantId,
  preview
}: {
  diagnosis: ClientDiagnosis;
  onDiagnosisChange: (update: (current: ClientDiagnosis) => ClientDiagnosis) => void;
  onReset: () => void;
  tenantId: string;
  preview: (tenantId: string, diagnosis: ClientDiagnosis) => Promise<DiagnosisPreviewResponse>;
}) {
  const setDiagnosis = onDiagnosisChange;
  const assessment = useMemo(() => assessDiagnosis(diagnosis), [diagnosis]);
  const colorMap = useMemo(() => getHairColorMapSummary(diagnosis.zones), [diagnosis.zones]);
  const patchZone = (zone: HairZone, patch: Partial<ZoneDiagnosis>) => {
    setDiagnosis((current) => ({ ...current, zones: { ...current.zones, [zone]: { ...current.zones[zone], ...patch } } }));
  };
  return <section className="consultation-page">
    <div className="consultation-intro">
      <span className="eyebrow">استشارة جديدة · تشخيص مهني</span>
      <h2>سجّلي حالة الشعر قبل اختيار أي خدمة.</h2>
      <p>التقييم منفصل لكل منطقة. اتركي المعلومة فارغة إذا لم تُقَس؛ لا تخمّني مستوى أو نسبة.</p>
      <span className="temporary-note">جلسة مؤقتة: لا تُحفظ تلقائياً. يمكنك طلب تقييم الخادم بشكل صريح؛ تحديث الصفحة يمسح المدخلات.</span>
    </div>

    <form className="diagnosis-form" onSubmit={(event) => event.preventDefault()}>
      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>01</span><div><h3>الخدمة واللون</h3><p>اختاري ما تريده الزبونة، ثم حددي الخدمة الأقرب واللون الحالي والهدف من كتالوج Elgon.</p></div></div>
        <div className="diagnosis-fields">
          <label>شو بدها الزبونة؟
            <select value={diagnosis.service ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, service: event.target.value ? event.target.value as ClientDiagnosis["service"] : null }))}>
              <option value="">اختاري نوع الخدمة</option>
              {SERVICE_INTENT_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.services.map((service) => <option key={service} value={service}>{serviceLabels[service]}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label>اللون الحالي الأقرب
            <select value={diagnosis.currentSwatchId ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, currentSwatchId: event.target.value || null }))}>
              <option value="">اختاري كود اللون</option>{catalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => <option key={entry.code} value={entry.code}>{entry.code} · {entry.family}</option>)}
            </select>
          </label>
          <label>اللون المستهدف
            <select value={diagnosis.targetSwatchId ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, targetSwatchId: event.target.value || null }))}>
              <option value="">اختاري كود اللون</option>{catalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => <option key={entry.code} value={entry.code}>{entry.code} · {entry.family}</option>)}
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
        <div className="diagnosis-card-heading"><span>02</span><div><h3>كم لون موجود بشعر الزبونة؟</h3><p>قارني الجذور والمنتصف والأطراف؛ التطبيق يحسب عدد درجات اللون المختلفة من المناطق المسجلة.</p><strong className="assessment-count">{colorMap.distinctColors === null ? "لم تُسجل ألوان المناطق بعد" : `${colorMap.distinctColors} ألوان مختلفة · ${colorMap.assessedZones} من 3 مناطق مسجلة`}</strong></div></div>
        {HAIR_ZONES.map((zone) => <ZoneFields key={zone} zone={zone} profile={diagnosis.zones[zone]} onPatch={(patch) => patchZone(zone, patch)} />)}
      </section>

      <ConsultationSafetyFields diagnosis={diagnosis} onDiagnosisChange={setDiagnosis} />
      {diagnosis.service === "greyCoverage" && <GreyServiceStrategyFields diagnosis={diagnosis} />}

      <section className="assessment-panel" aria-live="polite">
        <div className="assessment-heading"><div><span className="eyebrow">نتيجة التقييم الآلي للمدخلات</span><h3>{assessment.status === "ready_for_professional_review" ? "مكتمل للمراجعة المهنية" : assessment.status === "hold_for_professional_assessment" ? "توقّف — يلزم تقييم مهني حضوري" : "التشخيص غير مكتمل"}</h3></div><span className={assessment.status === "ready_for_professional_review" ? "assessment-count ready" : "assessment-count"}>{assessment.issues.length} ملاحظة</span></div>
        {assessment.issues.length > 0 ? <ul>{assessment.issues.map((issue, index) => <li key={index}><strong>{issue.severity === "blocking" ? "مانع" : "تنبيه"}</strong>{issue.message}</li>)}</ul> : <p className="assessment-clear">لا توجد نواقص في الحقول المطلوبة. هذا لا يعني اعتماد الخلطة أو السماح بالتنفيذ.</p>}
        <div className="assessment-boundary">توليد الخلطة: معطّل · تنفيذ الصبغة: غير مسموح · يلزم اعتماد المختصة ومراجعة أدلة الشركة.</div>
        <button type="button" className="secondary-button" onClick={onReset}>مسح التشخيص المؤقت</button>
      </section>
      <DiagnosisDecisionPreview tenantId={tenantId} diagnosis={diagnosis} preview={preview} />
    </form>
  </section>;
}
