import {
  APPLICATION_ZONES,
  type ApplicationZone
} from "../domain/application/application-plan.js";
import {
  SERVICE_TYPES,
  type ServiceType
} from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeAssessment } from "../domain/outcomes/service-outcome.js";

export type ZoneDraft = {
  productCode: string;
  amountGrams: string;
  developerLabel: string;
  processingMinutes: string;
  observedShade: string;
  observedLevel: string;
  evenness: "even" | "slightlyUneven" | "uneven" | "notAssessed";
  condition: "unchanged" | "improved" | "dry" | "damaged" | "notAssessed";
};
export type ConsentDecision = { status: "granted" | "denied"; recordedAt: string };
export type ZoneDraftMap = Record<ApplicationZone, ZoneDraft>;

export const zoneLabels: Record<ApplicationZone, string> = {
  roots: "الجذور", midLengths: "منتصف الشعر", ends: "الأطراف", selectedSections: "خصل / مناطق مختارة"
};
export const serviceLabels: Record<ServiceType, string> = {
  fullColor: "صبغة كاملة", rootRetouch: "صبغة جذور", colorUnification: "توحيد لون",
  greyCoverage: "تغطية الشيب", colorWithHighlights: "صبغة مع خصل", highlightsOnly: "خصل فقط",
  babylights: "بيبي لايتس", balayage: "بالياج", ombre: "أومبريه", foilyage: "فويلياج", partialHighlights: "خصل جزئية",
  fullHighlights: "خصل كاملة", lowlights: "خصل داكنة", tonerAfterLightening: "تونر بعد التفتيح",
  colorCorrection: "تصحيح لون", lightening: "تفتيح", bleachAndColor: "سحب لون ثم صبغة",
  repigmentation: "إعادة تصبغ"
};
const createZoneDraft = (): ZoneDraft => ({
  productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "",
  observedShade: "", observedLevel: "", evenness: "notAssessed", condition: "notAssessed"
});
export const createZones = (): ZoneDraftMap => ({
  roots: createZoneDraft(), midLengths: createZoneDraft(),
  ends: createZoneDraft(), selectedSections: createZoneDraft()
});

export function OutcomeZonesFields({
  selectedZones, zones, deviations, onToggleZone, onPatchZone, onDeviationsChange
}: {
  selectedZones: ApplicationZone[];
  zones: ZoneDraftMap;
  deviations: string;
  onToggleZone: (zone: ApplicationZone) => void;
  onPatchZone: (zone: ApplicationZone, patch: Partial<ZoneDraft>) => void;
  onDeviationsChange: (value: string) => void;
}) {
  return <section className="diagnosis-card">
    <div className="diagnosis-card-heading"><span>02</span><div><h3>المناطق التي نُفذت فعلياً</h3><p>حددي المناطق التي عولجت فقط، ثم أدخلي المنتج والكمية الفعلية لكل منطقة.</p></div></div>
    <div className="zone-selector">{APPLICATION_ZONES.map((zone) => <label key={zone}><input type="checkbox" checked={selectedZones.includes(zone)} onChange={() => onToggleZone(zone)} />{zoneLabels[zone]}</label>)}</div>
    {selectedZones.map((zone) => <fieldset className="diagnosis-zone" key={zone}>
      <legend>{zoneLabels[zone]}</legend>
      <div className="diagnosis-fields">
        <label>كود المنتج الفعلي<input value={zones[zone].productCode} onChange={(event) => onPatchZone(zone, { productCode: event.target.value })} /></label>
        <label>الكمية الفعلية بالغرام<input type="number" min="0" step="0.01" value={zones[zone].amountGrams} onChange={(event) => onPatchZone(zone, { amountGrams: event.target.value })} /></label>
        <label>ملصق الأوكسجين كما على العبوة<input value={zones[zone].developerLabel} onChange={(event) => onPatchZone(zone, { developerLabel: event.target.value })} /></label>
        <label>مدة المعالجة بالدقائق<input type="number" min="0" step="1" value={zones[zone].processingMinutes} onChange={(event) => onPatchZone(zone, { processingMinutes: event.target.value })} /></label>
        <label>الدرجة المرصودة / وصف اللون<input value={zones[zone].observedShade} onChange={(event) => onPatchZone(zone, { observedShade: event.target.value })} /></label>
        <label>مستوى اللون المرصود (1–10)<input type="number" min="1" max="10" step="1" value={zones[zone].observedLevel} onChange={(event) => onPatchZone(zone, { observedLevel: event.target.value })} /></label>
        <label>تجانس اللون<select value={zones[zone].evenness} onChange={(event) => onPatchZone(zone, { evenness: event.target.value as ZoneDraft["evenness"] })}><option value="notAssessed">لم يُقيّم</option><option value="even">متجانس</option><option value="slightlyUneven">غير متجانس قليلاً</option><option value="uneven">غير متجانس</option></select></label>
        <label>حالة الشعر بعد الخدمة<select value={zones[zone].condition} onChange={(event) => onPatchZone(zone, { condition: event.target.value as ZoneDraft["condition"] })}><option value="notAssessed">لم تُقيّم</option><option value="unchanged">كما كانت</option><option value="improved">أفضل</option><option value="dry">جاف</option><option value="damaged">متضرر</option></select></label>
      </div>
    </fieldset>)}
    <label className="diagnosis-notes">الاختلافات عن الخطة<textarea rows={3} value={deviations} onChange={(event) => onDeviationsChange(event.target.value)} placeholder="كل اختلاف في سطر مستقل" /></label>
  </section>;
}

export function OutcomeReviewFields({
  professionalAssessment, clientSatisfaction, recordConsent, learningConsent,
  consentError, assessment, onProfessionalAssessmentChange, onClientSatisfactionChange,
  onRecordConsentChange, onLearningConsentChange, onValidate
}: {
  professionalAssessment: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
  clientSatisfaction: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded";
  recordConsent: ConsentDecision | null;
  learningConsent: ConsentDecision | null;
  consentError: string;
  assessment: ServiceOutcomeAssessment | null;
  onProfessionalAssessmentChange: (value: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed") => void;
  onClientSatisfactionChange: (value: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded") => void;
  onRecordConsentChange: (value: string) => void;
  onLearningConsentChange: (value: string) => void;
  onValidate: () => void;
}) {
  return <section className="diagnosis-card">
    <div className="diagnosis-card-heading"><span>03</span><div><h3>التقييم النهائي والموافقات</h3><p>الموافقة على سجل الصالون منفصلة عن الموافقة على التعلّم الثانوي.</p></div></div>
    <div className="diagnosis-fields">
      <label>تقييم المختصة<select value={professionalAssessment} onChange={(event) => onProfessionalAssessmentChange(event.target.value as typeof professionalAssessment)}><option value="notAssessed">لم يُقيّم</option><option value="metTarget">حقق الهدف</option><option value="partiallyMetTarget">حقق جزءاً من الهدف</option><option value="missedTarget">لم يحقق الهدف</option></select></label>
      <label>رضا الزبونة<select value={clientSatisfaction} onChange={(event) => onClientSatisfactionChange(event.target.value as typeof clientSatisfaction)}><option value="notRecorded">غير مسجل</option><option value="satisfied">راضية</option><option value="partiallySatisfied">راضية جزئياً</option><option value="unsatisfied">غير راضية</option></select></label>
    </div>
    <div className="consent-options">
      <label>الاحتفاظ بسجل الخدمة داخل مساحة الصالون<select value={recordConsent?.status === "granted" ? "yes" : recordConsent?.status === "denied" ? "no" : ""} onChange={(event) => onRecordConsentChange(event.target.value)}><option value="">لم تُحدد الموافقة</option><option value="yes">نعم، أوافق</option><option value="no">لا أوافق</option></select></label>
      <label>استخدام الحالة في التعلّم المجمّع (موافقة منفصلة)<select value={learningConsent?.status === "granted" ? "yes" : learningConsent?.status === "denied" ? "no" : ""} onChange={(event) => onLearningConsentChange(event.target.value)}><option value="">لم تُحدد الموافقة</option><option value="yes">نعم، أوافق</option><option value="no">لا أوافق</option></select></label>
    </div>
    {consentError && <p className="privacy-warning" role="alert">{consentError}</p>}
    <p className="privacy-warning">لا تُدخلي اسم الزبونة أو هاتفها أو صوراً أو ملاحظات تكشف هويتها. لا تُحفظ المسودات محلياً؛ الحفظ عبر الخادم يخضع لبوابة إصدار مستقلة.</p>
    <button type="button" className="primary-button outcome-submit" onClick={onValidate}>تحقّق من اكتمال سجل الخدمة</button>
    {assessment && <div className="assessment-panel" aria-live="polite">
      <div className="assessment-heading"><div><span className="eyebrow">فحص سجل الخدمة</span><h3>{assessment.status === "invalid" ? "السجل غير مكتمل" : assessment.eligibleForSecondaryLearning ? "مكتمل مبدئياً — يحتاج اعتماداً خادمياً" : assessment.status === "recordable_without_learning_provenance" ? "قابل للتوثيق — مستبعد من التعلّم لغياب مراجع المصدر" : "قابل للتوثيق دون تعلّم ثانوي"}</h3></div><span className="assessment-count">{assessment.issues.length} ملاحظة</span></div>
      {assessment.issues.length > 0 && <ul>{assessment.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>}
      <div className="assessment-boundary">نتيجة هذا الفحص محلية فقط. لا تُرسل الحالة لمحرك التعلّم؛ الموافقات والصلاحيات والجودة والاختصاص القانوني يجب إعادة التحقق منها على الخادم.</div>
    </div>}
  </section>;
}
