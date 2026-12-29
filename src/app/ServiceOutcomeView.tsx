import { useMemo } from "react";
import { assessDiagnosis, type ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { TenantMembership, createColoristApiClient } from "../lib/api/client.js";
import { OutcomeReviewFields, OutcomeZonesFields } from "./ServiceOutcomeSections.js";
import { ServiceOutcomePlanFields } from "./ServiceOutcomePlanFields.js";
import { ServiceOutcomeConfirmation } from "./ServiceOutcomeConfirmation.js";
import { ServiceOutcomeIntro } from "./ServiceOutcomeIntro.js";
import { useServiceOutcomeDraft } from "./useServiceOutcomeDraft.js";
import { useServiceOutcomeActions } from "./useServiceOutcomeActions.js";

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
  const actions = useServiceOutcomeActions({
    diagnosis, diagnosisId, clientRef, draft, api, tenant, submissionEnabled, onSubmissionLockChange
  });

  return <section className="outcome-page">
    <ServiceOutcomeIntro />
    <fieldset className="outcome-form-lock" style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }} disabled={actions.validatedRecord !== null}>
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
          onToggleZone={(zone) => { draft.toggleZone(zone); actions.invalidateAssessment(); }}
          onPatchZone={(zone, patch) => { draft.patchZone(zone, patch); actions.invalidateAssessment(); }}
          onDeviationsChange={(value) => { draft.setDeviations(value); actions.invalidateAssessment(); }}
        />
        <OutcomeReviewFields
          professionalAssessment={draft.professionalAssessment}
          clientSatisfaction={draft.clientSatisfaction}
          recordConsent={draft.recordConsent}
          learningConsent={draft.learningConsent}
          consentError={actions.consentError}
          assessment={actions.assessment}
          onProfessionalAssessmentChange={(value) => { draft.setProfessionalAssessment(value); actions.invalidateAssessment(); }}
          onClientSatisfactionChange={(value) => { draft.setClientSatisfaction(value); actions.invalidateAssessment(); }}
          onRecordConsentChange={(value) => {
            draft.setRecordConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
            actions.invalidateAssessment();
          }}
          onLearningConsentChange={(value) => {
            draft.setLearningConsent(value ? { status: value === "yes" ? "granted" : "denied", recordedAt: new Date().toISOString() } : null);
            actions.invalidateAssessment();
          }}
          onValidate={actions.validateRecord}
        />
      </div>
    </fieldset>
    {actions.validatedRecord && actions.assessment && actions.assessment.status !== "invalid" && <ServiceOutcomeConfirmation
      record={actions.validatedRecord}
      assessment={actions.assessment}
      submissionEnabled={submissionEnabled}
      canCreateCase={actions.canCreateCase}
      canSubmit={actions.canSubmit}
      pendingSubmission={actions.pendingSubmission !== null}
      submissionStatus={actions.submissionStatus}
      submissionMessage={actions.submissionMessage}
      savedCase={actions.savedCase}
      onSubmit={() => void actions.submitRecord()}
      onUnlock={actions.unlockForEditing}
    />}
  </section>;
}
