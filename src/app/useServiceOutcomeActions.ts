import { useEffect, useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeAssessment, ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import type { StoredServiceCase, TenantMembership, createColoristApiClient } from "../lib/api/client.js";
import { validateServiceOutcomeDraft } from "./service-outcome-validation.js";
import type { PendingServiceOutcomeSubmission } from "./service-outcome-persistence.js";
import { submitServiceOutcomeAction } from "./service-outcome-actions.js";
import type { useServiceOutcomeDraft } from "./useServiceOutcomeDraft.js";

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
    if (result.error !== null) {
      setConsentError(result.error);
      setAssessment(null);
      return;
    }
    setConsentError("");
    setAssessment(result.assessment);
    setValidatedRecord(result.record);
  };

  const submitRecord = async () => submitServiceOutcomeAction({
    record: validatedRecord, pending: pendingSubmission, canSubmit, status: submissionStatus,
    diagnosis: input.diagnosis, api: input.api, tenant: input.tenant,
    onLockChange: input.onSubmissionLockChange, onPendingChange: setPendingSubmission,
    onStatusChange: setSubmissionStatus, onMessageChange: setSubmissionMessage,
    onSavedCaseChange: setSavedCase
  });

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
    validateRecord, submitRecord, unlockForEditing, invalidateAssessment: () => setAssessment(null)
  };
}
