import type { StoredServiceCase } from "../lib/api/client.js";
import { date, entries, grams, list, number, object, text, type JsonObject } from "./service-case-detail-formatters.js";

export default function ServiceCaseDetail({
  record,
  onClose
}: {
  record: StoredServiceCase;
  onClose: () => void;
}) {
  const diagnosis = object(record.diagnosis) ?? {};
  const plan = object(record.plannedSnapshot) ?? {};
  const actual = object(record.actualWork) ?? {};
  const observed = object(record.observedResult) ?? {};
  const diagnosisZones = entries(diagnosis.zones);
  const chemicalHistory = object(diagnosis.chemicalHistory) ?? {};
  const actualZones = list(actual.zones).map(object).filter((item): item is JsonObject => item !== null);
  const observedZones = list(observed.zones).map(object).filter((item): item is JsonObject => item !== null);

  return <section className="diagnosis-card case-detail" aria-live="polite">
    <div className="diagnosis-card-heading"><span>تفاصيل</span><div><h3>تفاصيل الخدمة المحفوظة</h3><p>عرض من سجل الصالون؛ لا يتضمن الملاحظات الحرة أو الصور.</p></div></div>
    <div className="diagnosis-fields">
      <label>معرّف السجل<input readOnly value={record.id} /></label>
      <label>الخدمة<input readOnly value={text(record.serviceKey)} /></label>
      <label>مرجع الزبون المستعار<input readOnly value={text(record.clientRef)} /></label>
      <label>تاريخ الإنشاء<input readOnly value={date(record.createdAt)} /></label>
      <label>إصدار السجل<input readOnly value={number(record.caseVersion)} /></label>
      <label>إصدار المخطط<input readOnly value={number(record.schemaVersion)} /></label>
    </div>

    <h4>التشخيص</h4>
    <div className="diagnosis-fields">
      <label>اللون الحالي<input readOnly value={text(diagnosis.currentSwatchId)} /></label>
      <label>اللون المستهدف<input readOnly value={text(diagnosis.targetSwatchId)} /></label>
      <label>الطول<input readOnly value={text(diagnosis.length)} /></label>
      <label>الكثافة<input readOnly value={text(diagnosis.density)} /></label>
      <label>اختبار الخصلة<input readOnly value={text(diagnosis.strandTest)} /></label>
      <label>تقييم فروة الرأس<input readOnly value={text(diagnosis.scalpAssessment)} /></label>
      <label>الإضاءة<input readOnly value={text(diagnosis.assessmentLighting)} /></label>
    </div>
    <h4>التاريخ الكيميائي المسجل</h4>
    {list(chemicalHistory.entries).map((item, index) => {
      const entry = object(item) ?? {};
      return <article className="history-detail-row" key={index}>
        <strong>{text(entry.treatment)}</strong><span>التاريخ: {date(entry.occurredAt)}</span>
      </article>;
    })}
    {diagnosisZones.map(([zone, profile]) => <article className="history-detail-row" key={zone}>
      <strong>{zone}</strong><span>طبيعي: {number(profile.naturalLevel)} · صناعي: {number(profile.artificialLevel)} · شيب: {number(profile.greyPercent)}%</span>
      <span>المسامية: {text(profile.porosity)} · الحالة: {text(profile.condition)} · كود اللون: {text(profile.shadeCode)}</span>
    </article>)}

    <h4>الخطة المرجعية</h4>
    <div className="diagnosis-fields">
      <label>معرّف الخطة<input readOnly value={text(plan.planId)} /></label>
      <label>إصدار الخطة<input readOnly value={text(plan.planVersion)} /></label>
      <label>مرجع التشخيص<input readOnly value={text(plan.diagnosisId)} /></label>
    </div>
    <p>مراجع القواعد: {list(plan.sourceRuleIds).map(text).join("، ") || "—"}</p>
    <p>المناطق المخططة: {list(plan.zones).map(text).join("، ") || "—"}</p>

    <h4>التنفيذ الفعلي</h4>
    <p>وقت التسجيل: {date(actual.recordedAt)} · مرجع الموظف: {text(actual.recordedBy)}</p>
    {actualZones.map((zone, index) => <article className="history-detail-row" key={index}>
      <strong>{text(zone.zone)}</strong>
      {list(zone.products).map((item, productIndex) => {
        const product = object(item) ?? {};
        return <span key={productIndex}>المنتج: {text(product.productCode)} · الكمية: {grams(product.amountGrams)} غ</span>;
      })}
      <span>الأوكسجين: {text(zone.developerLabel)} · المعالجة: {number(zone.processingMinutes)} دقيقة · ترتيب التطبيق: {number(zone.applicationOrder)}</span>
    </article>)}

    <h4>النتيجة المرصودة</h4>
    <p>وقت الملاحظة: {date(observed.observedAt)} · تقييم المختصة: {text(observed.professionalAssessment)} · رضا الزبونة: {text(observed.clientSatisfaction)}</p>
    {observedZones.map((zone, index) => <article className="history-detail-row" key={index}>
      <strong>{text(zone.zone)}</strong>
      <span>المستوى: {number(zone.observedLevel)} · التجانس: {text(zone.evenness)} · حالة الشعر: {text(zone.conditionAfterService)}</span>
    </article>)}

    <h4>الموافقات المسجلة</h4>
    {record.consents.map((consent) => <article className="history-detail-row" key={consent.scope}>
      <strong>{consent.scope}</strong>
      <span>{consent.decision} · السياسة: {consent.policyVersion} · التاريخ: {date(consent.decidedAt)}</span>
    </article>)}
    <button type="button" className="secondary-button" onClick={onClose}>إغلاق التفاصيل</button>
  </section>;
}
