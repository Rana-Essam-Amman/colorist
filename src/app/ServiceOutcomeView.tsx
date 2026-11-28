import { useState } from "react";
import {
  APPLICATION_ZONES,
  type ApplicationZone
} from "../domain/application/application-plan.js";
import {
  SERVICE_TYPES,
  type ServiceType
} from "../domain/diagnosis/client-diagnosis.js";
import {
  assessServiceOutcome,
  type ServiceOutcomeAssessment,
  type ServiceOutcomeRecord
} from "../domain/outcomes/service-outcome.js";

type ZoneDraft = {
  productCode: string;
  amountGrams: string;
  developerLabel: string;
  processingMinutes: string;
  observedShade: string;
  observedLevel: string;
  evenness: "even" | "slightlyUneven" | "uneven" | "notAssessed";
  condition: "unchanged" | "improved" | "dry" | "damaged" | "notAssessed";
};

const zoneLabels: Record<ApplicationZone, string> = {
  roots: "الجذور",
  midLengths: "منتصف الشعر",
  ends: "الأطراف",
  selectedSections: "خصل / مناطق مختارة"
};
const serviceLabels: Record<ServiceType, string> = {
  fullColor: "صبغة كاملة", rootRetouch: "صبغة جذور", colorUnification: "توحيد لون",
  greyCoverage: "تغطية الشيب", colorWithHighlights: "صبغة مع خصل", highlightsOnly: "خصل فقط",
  babylights: "بيبي لايتس", balayage: "بالياج", partialHighlights: "خصل جزئية",
  fullHighlights: "خصل كاملة", lowlights: "خصل داكنة", tonerAfterLightening: "تونر بعد التفتيح",
  colorCorrection: "تصحيح لون", lightening: "تفتيح", bleachAndColor: "سحب لون ثم صبغة",
  repigmentation: "إعادة تصبغ"
};
const createZoneDraft = (): ZoneDraft => ({
  productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "",
  observedShade: "", observedLevel: "", evenness: "notAssessed", condition: "notAssessed"
});
const createZones = (): Record<ApplicationZone, ZoneDraft> => ({
  roots: createZoneDraft(), midLengths: createZoneDraft(),
  ends: createZoneDraft(), selectedSections: createZoneDraft()
});

export default function ServiceOutcomeView() {
  const [service, setService] = useState<ServiceType>("fullColor");
  const [subjectRef, setSubjectRef] = useState("");
  const [diagnosisId, setDiagnosisId] = useState("");
  const [planId, setPlanId] = useState("");
  const [planVersion, setPlanVersion] = useState("");
  const [sourceRuleIds, setSourceRuleIds] = useState("");
  const [planSummary, setPlanSummary] = useState("");
  const [selectedZones, setSelectedZones] = useState<ApplicationZone[]>(["roots", "midLengths", "ends"]);
  const [zones, setZones] = useState(createZones);
  const [deviations, setDeviations] = useState("");
  const [professionalAssessment, setProfessionalAssessment] =
    useState<"metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed">("notAssessed");
  const [clientSatisfaction, setClientSatisfaction] =
    useState<"satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded">("notRecorded");
  const [recordedBy, setRecordedBy] = useState("");
  const [recordConsent, setRecordConsent] = useState<{ status: "granted" | "denied"; recordedAt: string } | null>(null);
  const [learningConsent, setLearningConsent] = useState<{ status: "granted" | "denied"; recordedAt: string } | null>(null);
  const [consentError, setConsentError] = useState("");
  const [assessment, setAssessment] = useState<ServiceOutcomeAssessment | null>(null);

  const patchZone = (zone: ApplicationZone, patch: Partial<ZoneDraft>) => {
    setZones((current) => ({ ...current, [zone]: { ...current[zone], ...patch } }));
    setAssessment(null);
  };
  const toggleZone = (zone: ApplicationZone) => {
    setSelectedZones((current) => current.includes(zone)
      ? current.filter((item) => item !== zone)
      : [...current, zone]);
    setAssessment(null);
  };

  const validateRecord = () => {
    if (recordConsent === null || learningConsent === null) {
      setConsentError("اختاري نعم أو لا لكل نوع موافقة قبل فحص السجل.");
      setAssessment(null);
      return;
    }
    setConsentError("");
    const now = new Date().toISOString();
    const consent = (decision: { status: "granted" | "denied"; recordedAt: string }) => ({
      ...decision,
      policyVersion: "colorist-consent-v1"
    });
    const record: ServiceOutcomeRecord = {
      schemaVersion: 1,
      recordId: crypto.randomUUID(),
      subjectRef,
      service,
      createdAt: now,
      consent: {
        serviceRecord: consent(recordConsent),
        secondaryLearning: consent(learningConsent),
        photography: { status: "denied", recordedAt: now, policyVersion: "colorist-consent-v1" }
      },
      diagnosisId,
      planned: {
        planId,
        planVersion,
        diagnosisId,
        sourceRuleIds: sourceRuleIds.split(",").map((item) => item.trim()).filter(Boolean),
        zones: selectedZones,
        summary: planSummary
      },
      actual: {
        recordedAt: now,
        recordedBy,
        zones: selectedZones.map((zone, index) => ({
          zone,
          products: [{
            productCode: zones[zone].productCode,
            amountGrams: Number(zones[zone].amountGrams),
            purpose: "actual recorded use"
          }],
          developerLabel: zones[zone].developerLabel || null,
          processingMinutes: zones[zone].processingMinutes === "" ? null : Number(zones[zone].processingMinutes),
          applicationOrder: index + 1,
          notes: ""
        })),
        deviationsFromPlan: deviations.split("\n").map((item) => item.trim()).filter(Boolean)
      },
      outcome: {
        observedAt: now,
        zones: selectedZones.map((zone) => ({
          zone,
          observedShade: zones[zone].observedShade || null,
          observedLevel: zones[zone].observedLevel === "" ? null : Number(zones[zone].observedLevel),
          evenness: zones[zone].evenness,
          conditionAfterService: zones[zone].condition,
          notes: ""
        })),
        clientSatisfaction,
        professionalAssessment,
        notes: "",
        photoReferences: []
      }
    };
    setAssessment(assessServiceOutcome(record));
  };

  return <section className="outcome-page">
    <div className="consultation-intro">
      <span className="eyebrow">توثيق الخدمة · التنفيذ والنتيجة</span>
      <h2>سجّلي ما حدث فعلياً، وليس ما كان مخططاً فقط.</h2>
      <p>كل منطقة لها موادها وكمياتها ونتيجتها. لا تضيفي أي معلومة غير مقاسة أو غير مؤكدة.</p>
      <span className="temporary-note">جلسة مؤقتة: لا حفظ دائم ولا إرسال إلى خادم أو إلى التعلّم العالمي.</span>
    </div>

    <div className="diagnosis-form">
      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>01</span><div><h3>ربط الخدمة بالخطة</h3><p>استخدمي المعرّفات الحقيقية للخطة ومراجع قواعدها المعتمدة؛ لا تختلقي مراجع.</p></div></div>
        <div className="diagnosis-fields">
          <label>نوع الخدمة<select value={service} onChange={(event) => setService(event.target.value as ServiceType)}>{SERVICE_TYPES.map((item) => <option key={item} value={item}>{serviceLabels[item]}</option>)}</select></label>
          <label>مرجع الزبون المستعار<input value={subjectRef} onChange={(event) => setSubjectRef(event.target.value)} placeholder="معرّف غير كاشف للهوية" /></label>
          <label>مرجع الموظفة المستعار<input value={recordedBy} onChange={(event) => setRecordedBy(event.target.value)} placeholder="معرّف موظفة غير كاشف للهوية" /></label>
          <label>معرّف التشخيص<input value={diagnosisId} onChange={(event) => setDiagnosisId(event.target.value)} /></label>
          <label>معرّف الخطة<input value={planId} onChange={(event) => setPlanId(event.target.value)} /></label>
          <label>إصدار الخطة<input value={planVersion} onChange={(event) => setPlanVersion(event.target.value)} placeholder="مثال: plan-v1" /></label>
          <label>مراجع القواعد المصدرية<input value={sourceRuleIds} onChange={(event) => setSourceRuleIds(event.target.value)} placeholder="معرّف، معرّف (منفصلة بفاصلة)" /></label>
        </div>
        <label className="diagnosis-notes">ملخص الخطة المعتمدة<textarea rows={2} value={planSummary} onChange={(event) => setPlanSummary(event.target.value)} /></label>
      </section>

      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>02</span><div><h3>المناطق التي نُفذت فعلياً</h3><p>حددي المناطق التي عولجت فقط، ثم أدخلي المنتج والكمية الفعلية لكل منطقة.</p></div></div>
        <div className="zone-selector">{APPLICATION_ZONES.map((zone) => <label key={zone}><input type="checkbox" checked={selectedZones.includes(zone)} onChange={() => toggleZone(zone)} />{zoneLabels[zone]}</label>)}</div>
        {selectedZones.map((zone) => <fieldset className="diagnosis-zone" key={zone}>
          <legend>{zoneLabels[zone]}</legend>
          <div className="diagnosis-fields">
            <label>كود المنتج الفعلي<input value={zones[zone].productCode} onChange={(event) => patchZone(zone, { productCode: event.target.value })} /></label>
            <label>الكمية الفعلية بالغرام<input type="number" min="0" step="0.01" value={zones[zone].amountGrams} onChange={(event) => patchZone(zone, { amountGrams: event.target.value })} /></label>
            <label>ملصق الأوكسجين كما على العبوة<input value={zones[zone].developerLabel} onChange={(event) => patchZone(zone, { developerLabel: event.target.value })} /></label>
            <label>مدة المعالجة بالدقائق<input type="number" min="0" step="1" value={zones[zone].processingMinutes} onChange={(event) => patchZone(zone, { processingMinutes: event.target.value })} /></label>
            <label>الدرجة المرصودة / وصف اللون<input value={zones[zone].observedShade} onChange={(event) => patchZone(zone, { observedShade: event.target.value })} /></label>
            <label>مستوى اللون المرصود (1–10)<input type="number" min="1" max="10" step="1" value={zones[zone].observedLevel} onChange={(event) => patchZone(zone, { observedLevel: event.target.value })} /></label>
            <label>تجانس اللون<select value={zones[zone].evenness} onChange={(event) => patchZone(zone, { evenness: event.target.value as ZoneDraft["evenness"] })}><option value="notAssessed">لم يُقيّم</option><option value="even">متجانس</option><option value="slightlyUneven">غير متجانس قليلاً</option><option value="uneven">غير متجانس</option></select></label>
            <label>حالة الشعر بعد الخدمة<select value={zones[zone].condition} onChange={(event) => patchZone(zone, { condition: event.target.value as ZoneDraft["condition"] })}><option value="notAssessed">لم تُقيّم</option><option value="unchanged">كما كانت</option><option value="improved">أفضل</option><option value="dry">جاف</option><option value="damaged">متضرر</option></select></label>
          </div>
        </fieldset>)}
        <label className="diagnosis-notes">الاختلافات عن الخطة<textarea rows={3} value={deviations} onChange={(event) => setDeviations(event.target.value)} placeholder="كل اختلاف في سطر مستقل" /></label>
      </section>

      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>03</span><div><h3>التقييم النهائي والموافقات</h3><p>الموافقة على سجل الصالون منفصلة عن الموافقة على التعلّم الثانوي.</p></div></div>
        <div className="diagnosis-fields">
          <label>تقييم المختصة<select value={professionalAssessment} onChange={(event) => setProfessionalAssessment(event.target.value as typeof professionalAssessment)}><option value="notAssessed">لم يُقيّم</option><option value="metTarget">حقق الهدف</option><option value="partiallyMetTarget">حقق جزءاً من الهدف</option><option value="missedTarget">لم يحقق الهدف</option></select></label>
          <label>رضا الزبونة<select value={clientSatisfaction} onChange={(event) => setClientSatisfaction(event.target.value as typeof clientSatisfaction)}><option value="notRecorded">غير مسجل</option><option value="satisfied">راضية</option><option value="partiallySatisfied">راضية جزئياً</option><option value="unsatisfied">غير راضية</option></select></label>
        </div>
        <div className="consent-options">
          <label>الاحتفاظ بسجل الخدمة داخل مساحة الصالون<select value={recordConsent?.status === "granted" ? "yes" : recordConsent?.status === "denied" ? "no" : ""} onChange={(event) => { const value = event.target.value; setRecordConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null); setAssessment(null); }}><option value="">لم تُحدد الموافقة</option><option value="yes">نعم، أوافق</option><option value="no">لا أوافق</option></select></label>
          <label>استخدام الحالة في التعلّم المجمّع (موافقة منفصلة)<select value={learningConsent?.status === "granted" ? "yes" : learningConsent?.status === "denied" ? "no" : ""} onChange={(event) => { const value = event.target.value; setLearningConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null); setAssessment(null); }}><option value="">لم تُحدد الموافقة</option><option value="yes">نعم، أوافق</option><option value="no">لا أوافق</option></select></label>
        </div>
        {consentError && <p className="privacy-warning" role="alert">{consentError}</p>}
        <p className="privacy-warning">لا تُدخلي اسم الزبونة أو هاتفها أو صوراً أو ملاحظات تكشف هويتها. هذه الشاشة لا تحفظ البيانات ولا ترسلها.</p>
        <button type="button" className="primary-button outcome-submit" onClick={validateRecord}>تحقّق من اكتمال سجل الخدمة</button>
        {assessment && <div className="assessment-panel" aria-live="polite">
          <div className="assessment-heading"><div><span className="eyebrow">فحص سجل الخدمة</span><h3>{assessment.status === "invalid" ? "السجل غير مكتمل" : assessment.eligibleForSecondaryLearning ? "مكتمل مبدئياً — يحتاج اعتماداً خادمياً" : "قابل للتوثيق دون تعلّم ثانوي"}</h3></div><span className="assessment-count">{assessment.issues.length} ملاحظة</span></div>
          {assessment.issues.length > 0 && <ul>{assessment.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>}
          <div className="assessment-boundary">نتيجة هذا الفحص محلية فقط. لا تُرسل الحالة لمحرك التعلّم؛ الموافقات والصلاحيات والجودة والاختصاص القانوني يجب إعادة التحقق منها على الخادم.</div>
        </div>}
      </section>
    </div>
  </section>;
}
