import type { ApplicationZone } from "../application/application-plan.js";
import type { ServiceType } from "../diagnosis/client-diagnosis.js";
import { getServiceWorkflowTemplate } from "./service-workflow.js";

export type ServiceWorkflowAlignmentIssueCode =
  | "diagnosis_service_missing"
  | "unsupported_diagnosis_service"
  | "plan_service_mismatch"
  | "required_zone_missing";

export interface ServiceWorkflowAlignmentIssue {
  readonly code: ServiceWorkflowAlignmentIssueCode;
  readonly path: string;
  readonly message: string;
}

export interface ServiceWorkflowAlignment {
  readonly status: "blocked" | "aligned_for_professional_review";
  readonly issues: readonly ServiceWorkflowAlignmentIssue[];
  readonly requiredZones: readonly ApplicationZone[];
  readonly formulaGenerationAllowed: false;
  readonly executionAllowed: false;
}

/**
 * Checks that the selected application plan matches the diagnosed service and
 * covers every zone required by that service. It does not assess the plan's
 * geometry or authorize any chemical operation.
 */
export const assessServiceWorkflowAlignment = (
  diagnosisService: ServiceType | null,
  plan: { readonly service: string; readonly declaredZones: readonly ApplicationZone[] }
): ServiceWorkflowAlignment => {
  const issues: ServiceWorkflowAlignmentIssue[] = [];

  if (diagnosisService === null) {
    issues.push({
      code: "diagnosis_service_missing",
      path: "diagnosis.service",
      message: "Select and assess the salon service before building its application plan."
    });
    return {
      status: "blocked",
      issues,
      requiredZones: [],
      formulaGenerationAllowed: false,
      executionAllowed: false
    };
  }

  const template = getServiceWorkflowTemplate(diagnosisService);
  if (template === null) {
    issues.push({
      code: "unsupported_diagnosis_service",
      path: "diagnosis.service",
      message: "No approved workflow template exists for this service. Stop rather than infer one."
    });
    return {
      status: "blocked",
      issues,
      requiredZones: [],
      formulaGenerationAllowed: false,
      executionAllowed: false
    };
  }

  if (plan.service !== diagnosisService) {
    issues.push({
      code: "plan_service_mismatch",
      path: "applicationPlan.service",
      message: "The application plan service must exactly match the diagnosed service."
    });
  }

  for (const zone of template.requiredApplicationZones) {
    if (!plan.declaredZones.includes(zone)) {
      issues.push({
        code: "required_zone_missing",
        path: "applicationPlan.declaredZones",
        message: `The '${zone}' zone is required by the '${diagnosisService}' workflow template.`
      });
    }
  }

  return {
    status: issues.length === 0 ? "aligned_for_professional_review" : "blocked",
    issues,
    requiredZones: template.requiredApplicationZones,
    formulaGenerationAllowed: false,
    executionAllowed: false
  };
};
