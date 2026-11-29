import { useMemo } from "react";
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

const serviceLabels: Record<(typeof SERVICE_TYPES)[number], string> = {
  fullColor: "صبغة كاملة",
  rootRetouch: "صبغة جذور",
  colorUnification: "توحيد لون",
  greyCoverage: "تغطية الشيب",
  colorWithHighlights: "صبغة مع خصل",
  highlightsOnly: "خصل فقط",
  babylights: "بيبي لايتس",
  balayage: "بالياج",
  partialHighlights: "خصل جزئية",
  fullHighlights: "خصل كاملة",
  lowlights: "خصل داكنة",
  tonerAfterLightening: "تونر بعد التفتيح",
  colorCorrection: "تصحيح لون",
  lightening: "تفتيح",
  bleachAndColor: "سحب لون ثم صبغة",
  repigmentation: "إعادة تصبغ"
};

const zoneLabels: Record<HairZone, string> = {
  roots: "الجذور",
  midLengths: "منتصف الشعر",
  ends: "الأطراف"
};

const treatmentLabels: Record<ChemicalTreatment, string> = {
  permanentColor: "صبغة دائمة",
  demiPermanentColor: "صبغة ديمي",
  semiPermanentColor: "صبغة شبه دائمة",
  bleach: "سحب لون / بودرة تفتيح",
  highlights: "خصل سابقة",
  henna: "حناء",
  metallicDye: "صبغة أملاح معدنية",
  relaxer: "فرد كيميائي",
  straightening: "تمليس كيميائي",
  keratin: "كيراتين",
  directDye: "صبغة مباشرة",
  other: "معالجة كيميائية أخرى",
  none: "لا يوجد تاريخ كيميائي",
  unknown: "التاريخ غير معروف"
};

const createZone = (): ZoneDiagnosis => ({
  naturalLevel: null,
  artificialLevel: null,
  shadeCode: null,
  greyPercent: null,
  porosity: "unknown",
  condition: "unknown",
  resistantOrCoarse: null
});

export const createEmptyDiagnosis = (): ClientDiagnosis => ({
  schemaVersion: 1,
  service: null,
  currentSwatchId: null,
  targetSwatchId: null,
  length: null,
  density: null,
  zones: { roots: createZone(), midLengths: createZone(), ends: createZone() },
  chemicalHistory: { entries: [], completeness: "unknown" },
  strandTest: "notDone",
  scalpAssessment: "unknown",
  assessmentLighting: "unknown",
  notes: ""
});

const levelOptions = Array.from({ length: 12 }, (_, index) => index + 1);

function ZoneFields({ zone, profile, onPatch }: {
  zone: HairZone;
  profile: ZoneDiagnosis;
  onPatch: (patch: Partial<ZoneDiagnosis>) => void;
}) {
  return <fieldset className="diagnosis-zone">
    <legend>{zoneLabels[zone]}</legend>
    <div className="diagnosis-fields">
      <label>المستوى الطبيعي
        <select value={profile.naturalLevel ?? ""} onChange={(event) => onPatch({ naturalLevel: event.target.value ? Number(event.target.value) : null })}>
          <option value="">غير مسجل</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </label>
      <label>المستوى الاصطناعي الحالي
        <select value={profile.artificialLevel ?? ""} onChange={(event) => onPatch({ artificialLevel: event.target.value ? Number(event.target.value) : null })}>
          <option value="">غير مسجل</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </label>
      <label>كود اللون الحالي إن عُرف
        <input value={profile.shadeCode ?? ""} onChange={(event) => onPatch({ shadeCode: event.target.value || null })} placeholder="مثال: 5/1" />
      </label>
      <label>نسبة الشيب %
        <input type="number" min="0" max="100" step="1" value={profile.greyPercent ?? ""} onChange={(event) => onPatch({ greyPercent: event.target.value === "" ? null : Number(event.target.value) })} placeholder="0–100" />
      </label>
      <label>المسامية
        <select value={profile.porosity} onChange={(event) => onPatch({ porosity: event.target.value as ZoneDiagnosis["porosity"] })}>
          <option value="unknown">لم تُقيّم</option><option value="low">منخفضة</option><option value="medium">متوسطة</option><option value="high">عالية</option>
        </select>
      </label>
      <label>حالة الشعر
        <select value={profile.condition} onChange={(event) => onPatch({ condition: event.target.value as ZoneDiagnosis["condition"] })}>
          <option value="unknown">لم تُقيّم</option><option value="healthy">سليم</option><option value="dry">جاف</option><option value="porous">مسامي</option><option value="damaged">متضرر</option><option value="elasticityConcern">مشكلة مرونة</option>
        </select>
      </label>
      <label>الشعر مقاوم أو خشن؟
        <select value={profile.resistantOrCoarse === null ? "" : String(profile.resistantOrCoarse)} onChange={(event) => onPatch({ resistantOrCoarse: event.target.value === "" ? null : event.target.value === "true" })}>
          <option value="">لم يُحدد</option><option value="true">نعم</option><option value="false">لا</option>
        </select>
      </label>
    </div>
  </fieldset>;
}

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
        completeness: treatment === "" ? "incomplete" : treatment === "unknown" ? "unknown" : "complete",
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

      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>03</span><div><h3>التاريخ الكيميائي واختبارات السلامة</h3><p>هذه البيانات قد توقف الخدمة لحين التقييم الحضوري.</p></div></div>
        <div className="diagnosis-fields">
          <label>التاريخ الكيميائي
            <select value={diagnosis.chemicalHistory.entries[0]?.treatment ?? (diagnosis.chemicalHistory.completeness === "unknown" ? "unknown" : diagnosis.chemicalHistory.completeness === "complete" ? "none" : "")} onChange={(event) => updateTreatment(event.target.value as ChemicalTreatment | "")}>
              <option value="">لم يكتمل التقييم</option>{Object.entries(treatmentLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {diagnosis.chemicalHistory.entries.length > 0 && <>
            <label>تاريخ آخر معالجة معروف
              <input type="date" value={diagnosis.chemicalHistory.entries[0]?.occurredAt ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, chemicalHistory: { ...current.chemicalHistory, entries: current.chemicalHistory.entries.map((entry, index) => index === 0 ? { ...entry, occurredAt: event.target.value || null } : entry) } }))} />
            </label>
            <label>تفاصيل المنتج أو المعالجة
              <input value={diagnosis.chemicalHistory.entries[0]?.details ?? ""} onChange={(event) => setDiagnosis((current) => ({ ...current, chemicalHistory: { ...current.chemicalHistory, entries: current.chemicalHistory.entries.map((entry, index) => index === 0 ? { ...entry, details: event.target.value || null } : entry) } }))} placeholder="المنتج أو ملاحظات التاريخ الكيميائي" />
            </label>
          </>}
          <label>اختبار الخصلة
            <select value={diagnosis.strandTest} onChange={(event) => setDiagnosis((current) => ({ ...current, strandTest: event.target.value as ClientDiagnosis["strandTest"] }))}>
              <option value="notDone">لم يُجرَ</option><option value="passed">اجتاز الاختبار</option><option value="failed">فشل الاختبار</option><option value="notApplicable">غير منطبق</option>
            </select>
          </label>
          <label>حالة فروة الرأس
            <select value={diagnosis.scalpAssessment} onChange={(event) => setDiagnosis((current) => ({ ...current, scalpAssessment: event.target.value as ClientDiagnosis["scalpAssessment"] }))}>
              <option value="unknown">لم تُقيّم</option><option value="normal">طبيعية</option><option value="irritated">متهيجة</option><option value="wounded">مصابة / مجروحة</option>
            </select>
          </label>
          <label>إضاءة تقييم اللون
            <select value={diagnosis.assessmentLighting} onChange={(event) => setDiagnosis((current) => ({ ...current, assessmentLighting: event.target.value as ClientDiagnosis["assessmentLighting"] }))}>
              <option value="unknown">غير محددة</option><option value="standardized">إضاءة محايدة موحدة</option><option value="nonStandardized">إضاءة غير موحدة</option>
            </select>
          </label>
        </div>
        <label className="diagnosis-notes">ملاحظات مهنية غير تعريفية
          <textarea value={diagnosis.notes} onChange={(event) => setDiagnosis((current) => ({ ...current, notes: event.target.value }))} rows={3} placeholder="لا تكتبي اسم الزبونة أو رقم هاتفها أو أي بيانات تعريفية." />
        </label>
      </section>

      <section className="assessment-panel" aria-live="polite">
        <div className="assessment-heading"><div><span className="eyebrow">نتيجة التقييم الآلي للمدخلات</span><h3>{assessment.status === "ready_for_professional_review" ? "مكتمل للمراجعة المهنية" : assessment.status === "hold_for_professional_assessment" ? "توقّف — يلزم تقييم مهني حضوري" : "التشخيص غير مكتمل"}</h3></div><span className={assessment.status === "ready_for_professional_review" ? "assessment-count ready" : "assessment-count"}>{assessment.issues.length} ملاحظة</span></div>
        {assessment.issues.length > 0 ? <ul>{assessment.issues.map((issue, index) => <li key={index}><strong>{issue.severity === "blocking" ? "مانع" : "تنبيه"}</strong>{issue.message}</li>)}</ul> : <p className="assessment-clear">لا توجد نواقص في الحقول المطلوبة. هذا لا يعني اعتماد الخلطة أو السماح بالتنفيذ.</p>}
        <div className="assessment-boundary">توليد الخلطة: معطّل · تنفيذ الصبغة: غير مسموح · يلزم اعتماد المختصة ومراجعة أدلة الشركة.</div>
        <button type="button" className="secondary-button" onClick={onReset}>مسح التشخيص المؤقت</button>
      </section>
    </form>
  </section>;
}
