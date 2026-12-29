import { describe, expect, it } from "vitest";
import { assessSalonCaseReadiness, type SalonCaseReadinessInput } from "../../src/domain/workflow/salon-case-readiness.js";

const readyInput = (): SalonCaseReadinessInput => ({
  diagnosisId: "diagnosis-1",
  diagnosisService: "fullColor",
  planDiagnosisId: "diagnosis-1",
  planService: "fullColor",
  workOrderDiagnosisId: "diagnosis-1",
  diagnosisAssessment: { status: "ready_for_professional_review", issues: [], formulaExecutionAllowed: false },
  applicationPlanAssessment: { status: "draft_ready_for_professional_review", issues: [], executionAllowed: false },
  workflowAlignment: {
    status: "aligned_for_professional_review", issues: [], requiredZones: ["roots", "midLengths", "ends"],
    formulaGenerationAllowed: false, executionAllowed: false
  },
  workOrderAssessment: { status: "draft_for_professional_review", issues: [], staffCanExecute: false }
});

describe("salon case readiness gate", () => {
  it("accepts consistent artifacts for professional review only", () => {
    const result = assessSalonCaseReadiness(readyInput());
    expect(result.status).toBe("ready_for_professional_review");
    expect(result.issues).toEqual([]);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.staffCanExecute).toBe(false);
  });

  it("blocks plan and work order linked to a different diagnosis", () => {
    const input = readyInput();
    const result = assessSalonCaseReadiness({
      ...input, planDiagnosisId: "diagnosis-2", workOrderDiagnosisId: "diagnosis-3"
    });
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "plan_diagnosis_mismatch", "work_order_diagnosis_mismatch"
    ]));
  });

  it("blocks when any upstream assessment is not ready", () => {
    const input = readyInput();
    const result = assessSalonCaseReadiness({
      ...input,
      diagnosisAssessment: { status: "needs_input", issues: [], formulaExecutionAllowed: false },
      applicationPlanAssessment: { status: "invalid", issues: [], executionAllowed: false },
      workflowAlignment: { ...input.workflowAlignment, status: "blocked" },
      workOrderAssessment: { status: "blocked_unverified_rules", issues: [], staffCanExecute: false }
    });
    expect(result.status).toBe("blocked");
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "diagnosis_not_ready", "application_plan_not_ready", "workflow_not_aligned", "work_order_not_ready"
    ]));
  });

  it("blocks a service mismatch even if alignment was incorrectly reported as aligned", () => {
    const input = readyInput();
    const result = assessSalonCaseReadiness({ ...input, planService: "rootRetouch" });
    expect(result.issues.map((issue) => issue.code)).toContain("workflow_not_aligned");
  });

  it("blocks a missing diagnosis identity or service", () => {
    const input = readyInput();
    const result = assessSalonCaseReadiness({ ...input, diagnosisId: " ", diagnosisService: null });
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "diagnosis_identity_missing", "plan_diagnosis_mismatch", "work_order_diagnosis_mismatch",
      "diagnosis_service_missing", "workflow_not_aligned"
    ]));
  });

  it("never enables formula generation or staff execution", () => {
    const result = assessSalonCaseReadiness(readyInput());
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.staffCanExecute).toBe(false);
  });
});
