import { useEffect, useMemo, useState } from "react";
import type { ApplicationZone } from "../domain/application/application-plan.js";
import { assessDiagnosis, type ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import {
  assessServiceOutcome,
  type ServiceOutcomeAssessment,
  type ServiceOutcomeRecord
} from "../domain/outcomes/service-outcome.js";
import {
  ApiClientError,
  type CreateServiceCaseInput,
  type TenantMembership,
  type StoredServiceCase,
  type createColoristApiClient
} from "../lib/api/client.js";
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
import { toCreateServiceCaseInput } from "./service-case-api-adapter.js";

type ServiceCaseWriter = Pick<ReturnType<typeof createColoristApiClient>, "createServiceCase">;
type PendingSubmission = { input: CreateServiceCaseInput; idempotencyKey: string };
const opaqueReferencePattern = /^(?=.*[0-9])(?=.*[-._:])[A-Za-z0-9._:-]{8,120}$/;

export default function ServiceOutcomeView({
  diagnosis,
  diagnosisId,
  api,
  tenant,
  submissionEnabled,
  onSubmissionLockChange
}: {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
  api: ServiceCaseWriter;
  tenant: TenantMembership;
  submissionEnabled: boolean;
  onSubmissionLockChange: (locked: boolean) => void;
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
  const [validatedRecord, setValidatedRecord] = useState<ServiceOutcomeRecord | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<PendingSubmission | null>(null);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "saved" | "error">("idle");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [savedCase, setSavedCase] = useState<StoredServiceCase | null>(null);

  const canCreateCase = tenant.role !== "viewer";
  const canSubmit = submissionEnabled && canCreateCase;

  useEffect(() => {
    setSubjectRef("");
    setPlanId("");
    setPlanVersion("");
    setSourceRuleIds("");
    setPlanSummary("");
    setSelectedZones(["roots", "midLengths", "ends"]);
    setZones(createZones());
    setDeviations("");
    setProfessionalAssessment("notAssessed");
    setClientSatisfaction("notRecorded");
    setRecordedBy("");
    setRecordConsent(null);
    setLearningConsent(null);
    setConsentError("");
    setAssessment(null);
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
    onSubmissionLockChange(false);
  }, [diagnosis, onSubmissionLockChange]);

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
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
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
    const sourceReferences = sourceRuleIds.split(",").map((item) => item.trim()).filter(Boolean);
    const technicalLabelPattern = /^[A-Za-z0-9 ._:/+-]{1,80}$/;
    const validZoneCodes = selectedZones.every((zone) => {
      const draft = zones[zone];
      const productCode = draft.productCode.trim();
      const developerLabel = draft.developerLabel.trim();
      return technicalLabelPattern.test(productCode) && /\d/.test(productCode) &&
        (!developerLabel || (technicalLabelPattern.test(developerLabel) && /\d/.test(developerLabel)));
    });
    if (!opaqueReferencePattern.test(subjectRef) || !opaqueReferencePattern.test(recordedBy) ||
        !opaqueReferencePattern.test(planId) || !/^[A-Za-z0-9._:-]{1,64}$/.test(planVersion) ||
        sourceReferences.some((reference) => !opaqueReferencePattern.test(reference)) ||
        !validZoneCodes) {
      setConsentError("استخدمي مراجع مستعارة صحيحة للزبونة والموظفة والخطة؛ وإذا أضفت مراجع قواعد فيجب أن تكون حقيقية وموثقة. لا تكتبي أسماء أو بيانات تعريفية.");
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
    const result = assessServiceOutcome(record);
    setAssessment(result);
    if (result.status !== "invalid") setValidatedRecord(record);
  };

  const submitRecord = async () => {
    if (!validatedRecord || !canSubmit || submissionStatus === "submitting" || submissionStatus === "saved") return;
    const pending = pendingSubmission ?? {
      input: toCreateServiceCaseInput(validatedRecord, diagnosis),
      idempotencyKey: `service-case-${validatedRecord.recordId}`
    };
    setPendingSubmission(pending);
    onSubmissionLockChange(true);
    setSubmissionStatus("submitting");
    setSubmissionMessage("");
    try {
      const created = await api.createServiceCase(tenant.tenantId, pending.input, pending.idempotencyKey);
      setSavedCase(created);
      setSubmissionStatus("saved");
      setSubmissionMessage("تم حفظ سجل الخدمة في مساحة الصالون. لم يتم إرسال الحالة إلى التعلّم العالمي.");
      onSubmissionLockChange(false);
    } catch (error) {
      setSubmissionStatus("error");
      if (error instanceof ApiClientError && error.code === "case_storage_disabled") {
        setSubmissionMessage("التخزين غير مفعّل على الخادم حالياً. بقيت البيانات في هذه الجلسة فقط، ويمكن إعادة المحاولة بعد تفعيل الخادم رسمياً.");
        setPendingSubmission(null);
        onSubmissionLockChange(false);
      } else if (error instanceof ApiClientError && error.status === 401) {
        setSubmissionMessage("انتهت جلسة الدخول أو رُفض التوكن. سجّلي الدخول مجدداً قبل إعادة المحاولة.");
        setPendingSubmission(null);
        onSubmissionLockChange(false);
      } else if (error instanceof ApiClientError && error.status === 403) {
        setSubmissionMessage("هذا الحساب لا يملك صلاحية إنشاء سجل خدمة في هذا الصالون.");
        setPendingSubmission(null);
        onSubmissionLockChange(false);
      } else {
        setSubmissionMessage("تعذّر تأكيد حفظ السجل. يمكنك إعادة المحاولة بالمفتاح نفسه دون إنشاء سجل مكرر.");
      }
    }
  };

  const unlockForEditing = () => {
    setValidatedRecord(null);
    setPendingSubmission(null);
    setAssessment(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
    onSubmissionLockChange(false);
  };

  return <section className="outcome-page">
    <div className="consultation-intro">
      <span className="eyebrow">توثيق الخدمة · التنفيذ والنتيجة</span>
      <h2>سجّلي ما حدث فعلياً، وليس ما كان مخططاً فقط.</h2>
      <p>كل منطقة لها موادها وكمياتها ونتيجتها. لا تضيفي أي معلومة غير مقاسة أو غير مؤكدة.</p>
      <span className="temporary-note">التشخيص مرتبط بهذه الخدمة ضمن جلسة الصالون الحالية. الإرسال إلى الخادم مغلق افتراضياً ويحتاج تفعيل إصدار معتمد.</span>
    </div>

    <fieldset className="outcome-form-lock" style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }} disabled={validatedRecord !== null}>
      <div className="diagnosis-form">
        <section className="diagnosis-card">
          <div className="diagnosis-card-heading"><span>01</span><div><h3>ربط الخدمة بالخطة</h3><p>أدخلي مراجع القواعد إذا كانت متاحة وموثقة؛ لا تختلقي مراجع. غيابها لا يمنع حفظ سجل الصالون، لكنه يستبعد الحالة من التعلّم العالمي.</p></div></div>
          <div className="diagnosis-fields">
            <label>نوع الخدمة<input readOnly value={diagnosis.service ? serviceLabels[diagnosis.service] : "لم تُحدد في التشخيص"} /></label>
            <label>مرجع التشخيص<input readOnly value={diagnosisId} /></label>
            <label>حالة التشخيص<input readOnly value={diagnosisAssessment.status === "ready_for_professional_review" ? "مكتمل للمراجعة المهنية" : diagnosisAssessment.status === "hold_for_professional_assessment" ? "موقوف — يحتاج تقييماً مهنياً" : "غير مكتمل"} /></label>
            <label>مرجع الزبون المستعار<input value={subjectRef} onChange={(event) => setSubjectRef(event.target.value)} placeholder="معرّف غير كاشف للهوية" /></label>
            <label>مرجع الموظفة المستعار<input value={recordedBy} onChange={(event) => setRecordedBy(event.target.value)} placeholder="معرّف موظفة غير كاشف للهوية" /></label>
            <label>معرّف الخطة<input value={planId} onChange={(event) => setPlanId(event.target.value)} /></label>
            <label>إصدار الخطة<input value={planVersion} onChange={(event) => setPlanVersion(event.target.value)} placeholder="مثال: plan-v1" /></label>
            <label>مراجع القواعد المصدرية (اختيارية للتوثيق)<input value={sourceRuleIds} onChange={(event) => setSourceRuleIds(event.target.value)} placeholder="معرّف، معرّف (منفصلة بفاصلة)" /></label>
          </div>
          <label className="diagnosis-notes">ملخص الخطة<textarea rows={2} value={planSummary} onChange={(event) => setPlanSummary(event.target.value)} /></label>
        </section>

        <OutcomeZonesFields
          selectedZones={selectedZones}
          zones={zones}
          deviations={deviations}
          onToggleZone={toggleZone}
          onPatchZone={patchZone}
          onDeviationsChange={(value) => { setDeviations(value); setAssessment(null); }}
        />

        <OutcomeReviewFields
          professionalAssessment={professionalAssessment}
          clientSatisfaction={clientSatisfaction}
          recordConsent={recordConsent}
          learningConsent={learningConsent}
          consentError={consentError}
          assessment={assessment}
          onProfessionalAssessmentChange={(value) => { setProfessionalAssessment(value); setAssessment(null); }}
          onClientSatisfactionChange={(value) => { setClientSatisfaction(value); setAssessment(null); }}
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
    </fieldset>

    {validatedRecord && assessment?.status !== "invalid" && <section className="diagnosis-card" aria-live="polite">
      <div className="diagnosis-card-heading"><span>04</span><div><h3>مراجعة نهائية قبل الحفظ</h3><p>ثبّتي صحة المراجع والقياسات والموافقات. بعد بدء الإرسال تُقفل الحقول للحفاظ على نفس الطلب عند إعادة المحاولة.</p></div></div>
      <p>مرجع الحالة: <strong>{validatedRecord.recordId}</strong></p>
      <p>الزبون: <strong>{validatedRecord.subjectRef}</strong> · الخدمة: <strong>{serviceLabels[validatedRecord.service]}</strong></p>
      <p>موافقة سجل الصالون: <strong>ممنوحة</strong> · التعلّم الثانوي: <strong>{validatedRecord.consent.secondaryLearning.status === "granted" ? "ممنوح" : "غير ممنوح"}</strong> · الصور: <strong>مرفوضة</strong></p>
      {!submissionEnabled && <p className="privacy-warning">الحفظ عبر الخادم غير مفعّل في هذا الإصدار. لن يُرسل أي طلب أو بيانات.</p>}
      {!canCreateCase && <p className="privacy-warning">صلاحية المشاهدة لا تسمح بإنشاء سجل خدمة.</p>}
      {submissionMessage && <p className={submissionStatus === "saved" ? "assessment-clear" : "privacy-warning"} role="status">{submissionMessage}</p>}
      {savedCase && <p>رقم السجل المحفوظ: <strong>{savedCase.id}</strong></p>}
      {submissionStatus !== "saved" && <button type="button" className="primary-button outcome-submit" disabled={!canSubmit || submissionStatus === "submitting"} onClick={() => void submitRecord()}>
        {submissionStatus === "submitting" ? "جارٍ الحفظ..." : submissionStatus === "error" ? "إعادة المحاولة بنفس الطلب" : "حفظ سجل الخدمة"}
      </button>}
      <button type="button" className="secondary-button" disabled={pendingSubmission !== null || submissionStatus === "saved"} onClick={unlockForEditing}>تعديل البيانات قبل الإرسال</button>
    </section>}
  </section>;
}
