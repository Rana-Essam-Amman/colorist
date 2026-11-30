import { useEffect, useMemo, useState } from "react";
import type { ApplicationZone } from "../domain/application/application-plan.js";
import { assessDiagnosis, type ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeAssessment, ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import {
  OutcomeReviewFields,
  OutcomeZonesFields,
  type ConsentDecision
} from "./ServiceOutcomeSections.js";
import type { TenantMembership, StoredServiceCase, createColoristApiClient } from "../lib/api/client.js";
import { validateServiceOutcomeDraft } from "./service-outcome-validation.js";
import { persistServiceOutcome, type PendingServiceOutcomeSubmission } from "./service-outcome-persistence.js";
import { ServiceOutcomePlanFields } from "./ServiceOutcomePlanFields.js";
import { ServiceOutcomeConfirmation } from "./ServiceOutcomeConfirmation.js";
import { ServiceOutcomeIntro } from "./ServiceOutcomeIntro.js";
import { useServiceOutcomeDraft } from "./useServiceOutcomeDraft.js";

type ServiceCaseWriter = Pick<ReturnType<typeof createColoristApiClient>, "createServiceCase">;

export default function ServiceOutcomeView({
  diagnosis, diagnosisId, api, tenant, clientRef, submissionEnabled, onSubmissionLockChange
}: {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
  api: ServiceCaseWriter;
  tenant: TenantMembership;
  clientRef: string;
  submissionEnabled: boolean;
  onSubmissionLockChange: (locked: boolean) => void;
}) {
  const diagnosisAssessment = useMemo(() => assessDiagnosis(diagnosis), [diagnosis]);
  const draft = useServiceOutcomeDraft(diagnosis, onSubmissionLockChange);
  const [consentError, setConsentError] = useState("");
  const [assessment, setAssessment] = useState<ServiceOutcomeAssessment | null>(null);
  const [validatedRecord, setValidatedRecord] = useState<ServiceOutcomeRecord | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<PendingServiceOutcomeSubmission | null>(null);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "saved" | "error">("idle");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [savedCase, setSavedCase] = useState<StoredServiceCase | null>(null);
  const canCreateCase = tenant.role !== "viewer";
  const canSubmit = submissionEnabled && canCreateCase;

  useEffect(() => {
    setConsentError("");
    setAssessment(null);
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
  }, [diagnosis]);

  const validateRecord = () => {
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
    const result = validateServiceOutcomeDraft({
      diagnosis, diagnosisId, clientRef, recordedBy: draft.recordedBy,
      planId: draft.planId, planVersion: draft.planVersion, sourceRuleIds: draft.sourceRuleIds,
      planSummary: draft.planSummary, selectedZones: draft.selectedZones, zones: draft.zones,
      deviations: draft.deviations, professionalAssessment: draft.professionalAssessment,
      clientSatisfaction: draft.clientSatisfaction, recordConsent: draft.recordConsent,
      learningConsent: draft.learningConsent
    });
    if (result.error) {
      setConsentError(result.error);
      setAssessment(null);
      return;
    }
    setConsentError("");
    setAssessment(result.assessment);
    setValidatedRecord(result.record);
  };

  const submitRecord = async () => {
    if (!validatedRecord || !canSubmit || submissionStatus === "submitting" || submissionStatus === "saved") return;
    const pending = pendingSubmission ?? null;
    setPendingSubmission(pending);
    onSubmissionLockChange(true);
    setSubmissionStatus("submitting");
    setSubmissionMessage("");
    const result = await persistServiceOutcome({ api, tenant, diagnosis, record: validatedRecord, pending });
    if (result.status === "saved") {
      setPendingSubmission({
        input: { ...({} as never) },
        idempotencyKey: `service-case-${validatedRecord.recordId}`
      });
      setSavedCase(result.record);
      setSubmissionStatus("saved");
      setSubmissionMessage("تم حفظ سجل الخدمة في مساحة الصالون. لم يتم إرسال الحالة إلى التعلّم العالمي.");
      onSubmissionLockChange(false);
      return;
    }
    setSubmissionStatus("error");
    setSubmissionMessage(result.message);
    if (result.clearPending) {
      setPendingSubmission(null);
      onSubmissionLockChange(false);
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
    <ServiceOutcomeIntro />
    <fieldset className="outcome-form-lock" style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }} disabled={validatedRecord !== null}>
      <div className="diagnosis-form">
        <ServiceOutcomePlanFields
          diagnosis={diagnosis}
          diagnosisId={diagnosisId}
          diagnosisStatus={diagnosisAssessment.status}
          clientRef={clientRef}
          recordedBy={draft.recordedBy}
          planId={draft.planId}
          planVersion={draft.planVersion}
          sourceRuleIds={draft.sourceRuleIds}
          planSummary={draft.planSummary}
          onRecordedByChange={draft.setRecordedBy}
          onPlanIdChange={draft.setPlanId}
          onPlanVersionChange={draft.setPlanVersion}
          onSourceRuleIdsChange={draft.setSourceRuleIds}
          onPlanSummaryChange={draft.setPlanSummary}
        />
        <OutcomeZonesFields
          selectedZones={draft.selectedZones}
          zones={draft.zones}
          deviations={draft.deviations}
          onToggleZone={(zone: ApplicationZone) => { draft.toggleZone(zone); setAssessment(null); }}
          onPatchZone={(zone, patch) => { draft.patchZone(zone, patch); setAssessment(null); }}
          onDeviationsChange={(value) => { draft.setDeviations(value); setAssessment(null); }}
        />
        <OutcomeReviewFields
          professionalAssessment={draft.professionalAssessment}
          clientSatisfaction={draft.clientSatisfaction}
          recordConsent={draft.recordConsent}
          learningConsent={draft.learningConsent}
          consentError={consentError}
          assessment={assessment}
          onProfessionalAssessmentChange={(value) => { draft.setProfessionalAssessment(value); setAssessment(null); }}
          onClientSatisfactionChange={(value) => { draft.setClientSatisfaction(value); setAssessment(null); }}
          onRecordConsentChange={(value) => {
            draft.setRecordConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
            setAssessment(null);
          }}
          onLearningConsentChange={(value) => {
            draft.setLearningConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
            setAssessment(null);
          }}
          onValidate={validateRecord}
        />
      </div>
    </fieldset>
    {validatedRecord && assessment && assessment.status !== "invalid" && <ServiceOutcomeConfirmation
      record={validatedRecord}
      assessment={assessment}
      submissionEnabled={submissionEnabled}
      canCreateCase={canCreateCase}
      canSubmit={canSubmit}
      pendingSubmission={pendingSubmission !== null}
      submissionStatus={submissionStatus}
      submissionMessage={submissionMessage}
      savedCase={savedCase}
      onSubmit={() => void submitRecord()}
      onUnlock={unlockForEditing}
    />}
  </section>;
}
