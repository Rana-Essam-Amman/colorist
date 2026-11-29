import { useEffect, useMemo, useState } from "react";
import type { ApplicationZone } from "../domain/application/application-plan.js";
import { assessDiagnosis, type ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import {
  assessServiceOutcome,
  type ServiceOutcomeAssessment
} from "../domain/outcomes/service-outcome.js";
import {
  createZones,
  OutcomeReviewFields,
  OutcomeZonesFields,
  serviceLabels,
  type ConsentDecision,
  type ZoneDraft,
  type ZoneDraftMap
} from "./ServiceOutcomeSections.js";
import { buildServiceOutcomeRecord } from "./service-outcome-builder.js";

export default function ServiceOutcomeView({
  diagnosis,
  diagnosisId
}: {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
}) {
  const diagnosisAssessment = useMemo(() => assessDiagnosis(diagnosis), [diagnosis]);
  const service = diagnosis.service ?? "fullColor";
  const [subjectRef, setSubjectRef] = useState("");
  const [planId, setPlanId] = useState("");
  const [planVersion, setPlanVersion] = useState("");
  const [sourceRuleIds, setSourceRuleIds] = useState("");
  const [planSummary, setPlanSummary] = useState("");
  const [selectedZones, setSelectedZones] = useState<ApplicationZone[]>(["roots", "midLengths", "ends"]);
  const [zones, setZones] = useState<ZoneDraftMap>(createZones);
  const [deviations, setDeviations] = useState("");
  const [professionalAssessment, setProfessionalAssessment] =
    useState<"metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed">("notAssessed");
  const [clientSatisfaction, setClientSatisfaction] =
    useState<"satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded">("notRecorded");
  const [recordedBy, setRecordedBy] = useState("");
  const [recordConsent, setRecordConsent] = useState<ConsentDecision | null>(null);
  const [learningConsent, setLearningConsent] = useState<ConsentDecision | null>(null);
  const [consentError, setConsentError] = useState("");
  const [assessment, setAssessment] = useState<ServiceOutcomeAssessment | null>(null);

  useEffect(() => {
    setAssessment(null);
  }, [diagnosis]);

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
    if (diagnosis.service === null || diagnosisAssessment.status !== "ready_for_professional_review") {
      setConsentError("أكملي التشخيص المهني أولاً؛ لا يمكن ربط نتيجة الخدمة بتشخيص غير مكتمل أو موقوف.");
      setAssessment(null);
      return;
    }
    if (recordConsent === null || learningConsent === null) {
      setConsentError("اختاري نعم أو لا لكل نوع موافقة قبل فحص السجل.");
      setAssessment(null);
      return;
    }
    setConsentError("");
    const now = new Date().toISOString();
    const record = buildServiceOutcomeRecord({
      recordId: crypto.randomUUID(),
      createdAt: now,
      service,
      subjectRef,
      recordedBy,
      diagnosisId,
      planId,
      planVersion,
      sourceRuleIds,
      planSummary,
      selectedZones,
      zones,
      deviations,
      professionalAssessment,
      clientSatisfaction,
      recordConsent,
      learningConsent
    });
    setAssessment(assessServiceOutcome(record));
  };

  return <section className="outcome-page">
    <div className="consultation-intro">
      <span className="eyebrow">توثيق الخدمة · التنفيذ والنتيجة</span>
      <h2>سجّلي ما حدث فعلياً، وليس ما كان مخططاً فقط.</h2>
      <p>كل منطقة لها موادها وكمياتها ونتيجتها. لا تضيفي أي معلومة غير مقاسة أو غير مؤكدة.</p>
      <span className="temporary-note">التشخيص مرتبط بهذه الخدمة ضمن جلسة الصالون الحالية فقط. لا يوجد حفظ دائم أو إرسال إلى الخادم في هذه المرحلة.</span>
    </div>

    <div className="diagnosis-form">
      <section className="diagnosis-card">
        <div className="diagnosis-card-heading"><span>01</span><div><h3>ربط الخدمة بالخطة</h3><p>استخدمي المعرّفات الحقيقية للخطة ومراجع قواعدها المعتمدة؛ لا تختلقي مراجع.</p></div></div>
        <div className="diagnosis-fields">
          <label>نوع الخدمة<input readOnly value={diagnosis.service ? serviceLabels[diagnosis.service] : "لم تُحدد في التشخيص"} /></label>
          <label>مرجع التشخيص<input readOnly value={diagnosisId} /></label>
          <label>حالة التشخيص<input readOnly value={diagnosisAssessment.status === "ready_for_professional_review" ? "مكتمل للمراجعة المهنية" : diagnosisAssessment.status === "hold_for_professional_assessment" ? "موقوف — يحتاج تقييماً مهنياً" : "غير مكتمل"} /></label>
          <label>مرجع الزبون المستعار<input value={subjectRef} onChange={(event) => setSubjectRef(event.target.value)} placeholder="معرّف غير كاشف للهوية" /></label>
          <label>مرجع الموظفة المستعار<input value={recordedBy} onChange={(event) => setRecordedBy(event.target.value)} placeholder="معرّف موظفة غير كاشف للهوية" /></label>
          <label>معرّف الخطة<input value={planId} onChange={(event) => setPlanId(event.target.value)} /></label>
          <label>إصدار الخطة<input value={planVersion} onChange={(event) => setPlanVersion(event.target.value)} placeholder="مثال: plan-v1" /></label>
          <label>مراجع القواعد المصدرية<input value={sourceRuleIds} onChange={(event) => setSourceRuleIds(event.target.value)} placeholder="معرّف، معرّف (منفصلة بفاصلة)" /></label>
        </div>
        <label className="diagnosis-notes">ملخص الخطة المعتمدة<textarea rows={2} value={planSummary} onChange={(event) => setPlanSummary(event.target.value)} /></label>
      </section>

      <OutcomeZonesFields
        selectedZones={selectedZones}
        zones={zones}
        deviations={deviations}
        onToggleZone={toggleZone}
        onPatchZone={patchZone}
        onDeviationsChange={setDeviations}
      />

      <OutcomeReviewFields
        professionalAssessment={professionalAssessment}
        clientSatisfaction={clientSatisfaction}
        recordConsent={recordConsent}
        learningConsent={learningConsent}
        consentError={consentError}
        assessment={assessment}
        onProfessionalAssessmentChange={setProfessionalAssessment}
        onClientSatisfactionChange={setClientSatisfaction}
        onRecordConsentChange={(value) => {
          setRecordConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
          setAssessment(null);
        }}
        onLearningConsentChange={(value) => {
          setLearningConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
          setAssessment(null);
        }}
        onValidate={validateRecord}
      />
    </div>
  </section>;
}
