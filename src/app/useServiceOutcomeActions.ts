import { useEffect, useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeAssessment, ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import type { StoredServiceCase, TenantMembership, createColoristApiClient } from "../lib/api/client.js";
import { validateServiceOutcomeDraft } from "./service-outcome-validation.js";
import {
  createPendingServiceOutcomeSubmission,
  persistServiceOutcome,
  type PendingServiceOutcomeSubmission
} from "./service-outcome-persistence.js";
import { useServiceOutcomeDraft } from "./useServiceOutcomeDraft.js";

type ServiceCaseWriter = Pick<ReturnType<typeof createColoristApiClient>, "createServiceCase">;
type Draft = ReturnType<typeof useServiceOutcomeDraft>;

export function useServiceOutcomeActions(input: {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
  clientRef: string;
  draft: Draft;
  api: ServiceCaseWriter;
  tenant: TenantMembership;
  submissionEnabled: boolean;
  onSubmissionLockChange: (locked: boolean) => void;
}) {
  const [consentError, setConsentError] = useState("");
  const [assessment, setAssessment] = useState<ServiceOutcomeAssessment | null>(null);
  const [validatedRecord, setValidatedRecord] = useState<ServiceOutcomeRecord | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<PendingServiceOutcomeSubmission | null>(null);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "saved" | "error">("idle");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [savedCase, setSavedCase] = useState<StoredServiceCase | null>(null);
  const canCreateCase = input.tenant.role !== "viewer";
  const canSubmit = input.submissionEnabled && canCreateCase;

  useEffect(() => {
    setConsentError("");
    setAssessment(null);
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
  }, [input.diagnosis]);

  const validateRecord = () => {
    setValidatedRecord(null);
    setPendingSubmission(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
    const result = validateServiceOutcomeDraft({
      diagnosis: input.diagnosis, diagnosisId: input.diagnosisId, clientRef: input.clientRef,
      recordedBy: input.draft.recordedBy, planId: input.draft.planId,
      planVersion: input.draft.planVersion, sourceRuleIds: input.draft.sourceRuleIds,
      planSummary: input.draft.planSummary, selectedZones: input.draft.selectedZones,
      zones: input.draft.zones, deviations: input.draft.deviations,
      professionalAssessment: input.draft.professionalAssessment,
      clientSatisfaction: input.draft.clientSatisfaction,
      recordConsent: input.draft.recordConsent, learningConsent: input.draft.learningConsent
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
    const pending = pendingSubmission ?? createPendingServiceOutcomeSubmission(validatedRecord, input.diagnosis);
    setPendingSubmission(pending);
    input.onSubmissionLockChange(true);
    setSubmissionStatus("submitting");
    setSubmissionMessage("");
    const result = await persistServiceOutcome({
      api: input.api, tenant: input.tenant, diagnosis: input.diagnosis,
      record: validatedRecord, pending
    });
    if (result.status === "saved") {
      setSavedCase(result.record);
      setSubmissionStatus("saved");
      setSubmissionMessage("تم حفظ سجل الخدمة في مساحة الصالون. لم يتم إرسال الحالة إلى التعلّم العالمي.");
      input.onSubmissionLockChange(false);
      return;
    }
    setSubmissionStatus("error");
    setSubmissionMessage(result.message);
    if (result.clearPending) {
      setPendingSubmission(null);
      input.onSubmissionLockChange(false);
    }
  };

  const unlockForEditing = () => {
    setValidatedRecord(null);
    setPendingSubmission(null);
    setAssessment(null);
    setSubmissionStatus("idle");
    setSubmissionMessage("");
    setSavedCase(null);
    input.onSubmissionLockChange(false);
  };

  return {
    consentError, assessment, validatedRecord, pendingSubmission, submissionStatus,
    submissionMessage, savedCase, canCreateCase, canSubmit,
    validateRecord, submitRecord, unlockForEditing
  };
}
