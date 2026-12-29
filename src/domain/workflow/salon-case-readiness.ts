import type { ApplicationPlanAssessment } from "../application/application-plan.js";
import type { DiagnosisAssessment, ServiceType } from "../diagnosis/client-diagnosis.js";
import type { StaffWorkOrderAssessment } from "../formula/staff-work-order.js";
import type { ServiceWorkflowAlignment } from "./service-workflow-assessment.js";

export interface SalonCaseReadinessInput {
  readonly diagnosisId: string;
  readonly diagnosisService: ServiceType | null;
  readonly planDiagnosisId: string;
  readonly planService: string;
  readonly workOrderDiagnosisId: string;
  readonly diagnosisAssessment: DiagnosisAssessment;
  readonly applicationPlanAssessment: ApplicationPlanAssessment;
  readonly workflowAlignment: ServiceWorkflowAlignment;
  readonly workOrderAssessment: StaffWorkOrderAssessment;
}

export type SalonCaseReadinessIssueCode =
  | "diagnosis_identity_missing"
  | "plan_diagnosis_mismatch"
  | "work_order_diagnosis_mismatch"
  | "diagnosis_service_missing"
  | "diagnosis_not_ready"
  | "application_plan_not_ready"
  | "workflow_not_aligned"
  | "work_order_not_ready";

export interface SalonCaseReadinessIssue {
  readonly code: SalonCaseReadinessIssueCode;
  readonly message: string;
}

export interface SalonCaseReadiness {
  readonly status: "blocked" | "ready_for_professional_review";
  readonly issues: readonly SalonCaseReadinessIssue[];
  readonly formulaGenerationAllowed: false;
  readonly staffCanExecute: false;
}

/**
 * Final structural gate for assembling a salon case. Callers must supply the
 * direct outputs of assessDiagnosis, assessApplicationPlan,
 * assessServiceWorkflowAlignment and assessStaffWorkOrder for this same case.
 * This gate checks cross-artifact identity and readiness; it never authorizes
 * formula generation or chemical execution.
 */
export const assessSalonCaseReadiness = (
  input: SalonCaseReadinessInput
): SalonCaseReadiness => {
  const issues: SalonCaseReadinessIssue[] = [];

  if (!input.diagnosisId.trim()) {
    issues.push({ code: "diagnosis_identity_missing", message: "Save the client diagnosis before assembling a salon case." });
  }
  if (input.planDiagnosisId !== input.diagnosisId) {
    issues.push({ code: "plan_diagnosis_mismatch", message: "The application plan must reference this exact diagnosis." });
  }
  if (input.workOrderDiagnosisId !== input.diagnosisId) {
    issues.push({ code: "work_order_diagnosis_mismatch", message: "The staff work order must reference this exact diagnosis." });
  }
  if (input.diagnosisService === null) {
    issues.push({ code: "diagnosis_service_missing", message: "Select a supported salon service." });
  }
  if (input.diagnosisAssessment.status !== "ready_for_professional_review") {
    issues.push({ code: "diagnosis_not_ready", message: "Resolve all diagnosis blockers before professional review." });
  }
  if (input.applicationPlanAssessment.status === "invalid") {
    issues.push({ code: "application_plan_not_ready", message: "Correct all application-plan structural issues." });
  }
  if (input.workflowAlignment.status !== "aligned_for_professional_review" ||
      input.planService !== input.diagnosisService) {
    issues.push({ code: "workflow_not_aligned", message: "The application plan must match the diagnosed service and required zones." });
  }
  if (input.workOrderAssessment.status !== "draft_for_professional_review") {
    issues.push({ code: "work_order_not_ready", message: "Resolve work-order structure and technical-rule evidence blockers." });
  }

  return {
    status: issues.length === 0 ? "ready_for_professional_review" : "blocked",
    issues,
    formulaGenerationAllowed: false,
    staffCanExecute: false
  };
};
