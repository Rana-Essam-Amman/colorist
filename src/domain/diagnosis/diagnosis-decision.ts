import { assessDiagnosis } from "./client-diagnosis-assessment.js";
import type { ClientDiagnosis, DiagnosisAssessment } from "./client-diagnosis-types.js";

export type DiagnosisEvidenceStatus =
  | "not_resolved"
  | "manufacturer_confirmation_required"
  | "conflict"
  | "verified";

export type DiagnosisDecisionStatus =
  | "DO_NOT_PROCEED"
  | "MORE_INFORMATION_REQUIRED"
  | "MANUFACTURER_CONFIRMATION_REQUIRED"
  | "PROFESSIONAL_REVIEW_REQUIRED";

export type DiagnosisDecisionAction =
  | "stop_service"
  | "complete_diagnosis"
  | "obtain_manufacturer_confirmation"
  | "submit_for_professional_review";

export interface DiagnosisDecisionContext {
  asOfDate: string;
  evidenceStatus: DiagnosisEvidenceStatus;
}

export interface DiagnosisDecision {
  status: DiagnosisDecisionStatus;
  nextAction: DiagnosisDecisionAction;
  diagnosisAssessment: DiagnosisAssessment;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export const evaluateDiagnosisDecision = (
  diagnosis: ClientDiagnosis,
  context: DiagnosisDecisionContext
): DiagnosisDecision => {
  const assessment = assessDiagnosis(diagnosis, context.asOfDate);

  if (assessment.status === "hold_for_professional_assessment") {
    return {
      status: "DO_NOT_PROCEED",
      nextAction: "stop_service",
      diagnosisAssessment: assessment,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  if (assessment.status === "needs_input" || context.evidenceStatus === "not_resolved") {
    return {
      status: "MORE_INFORMATION_REQUIRED",
      nextAction: "complete_diagnosis",
      diagnosisAssessment: assessment,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  if (
    context.evidenceStatus === "manufacturer_confirmation_required" ||
    context.evidenceStatus === "conflict"
  ) {
    return {
      status: "MANUFACTURER_CONFIRMATION_REQUIRED",
      nextAction: "obtain_manufacturer_confirmation",
      diagnosisAssessment: assessment,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    };
  }

  return {
    status: "PROFESSIONAL_REVIEW_REQUIRED",
    nextAction: "submit_for_professional_review",
    diagnosisAssessment: assessment,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
};
