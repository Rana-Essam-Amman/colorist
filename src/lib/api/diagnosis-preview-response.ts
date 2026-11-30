import {
  isCount, isDate, isRecord, parsePreviewIssue,
  type DiagnosisPreviewAction, type DiagnosisPreviewResponse, type DiagnosisPreviewStatus
} from "./diagnosis-preview-contract.js";

const statuses: readonly DiagnosisPreviewStatus[] = ["DO_NOT_PROCEED", "MORE_INFORMATION_REQUIRED", "MANUFACTURER_CONFIRMATION_REQUIRED", "PROFESSIONAL_REVIEW_REQUIRED"];
const actions: readonly DiagnosisPreviewAction[] = ["stop_service", "complete_diagnosis", "obtain_manufacturer_confirmation", "submit_for_professional_review"];
const evidenceStatuses = ["unavailable", "mapping_confirmation_required", "product_line_not_supported", "registry_invalid", "no_applicable_claims", "claims_blocked", "conflict_detected", "scope_verified"];

function parseEvidence(value: unknown): DiagnosisPreviewResponse["evidenceResolution"] {
  if (!isRecord(value) || typeof value.status !== "string" || !evidenceStatuses.includes(value.status) ||
      !(value.market === null || (typeof value.market === "string" && /^[A-Z]{2}$/.test(value.market))) ||
      !(value.productLine === null || typeof value.productLine === "string") ||
      !(value.mappingBasis === null || ["manufacturer_confirmation", "regulatory_confirmation", "project_owner_attestation"].includes(String(value.mappingBasis))) ||
      !isCount(value.evaluatedClaimCount) || !isCount(value.verifiedClaimCount) ||
      !isCount(value.blockedClaimCount) || !isCount(value.reviewerIdentityUnverifiedCount) ||
      value.verifiedClaimCount > value.evaluatedClaimCount || value.blockedClaimCount > value.evaluatedClaimCount ||
      value.reviewerIdentityUnverifiedCount > value.blockedClaimCount ||
      value.diagnosisClaimMapping !== "not_configured" ||
      value.formulaGenerationAllowed !== false || value.chemicalExecutionAllowed !== false) {
    throw new Error("Invalid diagnosis evidence readiness");
  }
  return {
    status: value.status, market: value.market, productLine: value.productLine, mappingBasis: value.mappingBasis,
    evaluatedClaimCount: value.evaluatedClaimCount, verifiedClaimCount: value.verifiedClaimCount,
    blockedClaimCount: value.blockedClaimCount, reviewerIdentityUnverifiedCount: value.reviewerIdentityUnverifiedCount,
    diagnosisClaimMapping: "not_configured", formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}

function parseDecision(value: unknown): DiagnosisPreviewResponse["decision"] {
  if (!isRecord(value) || !statuses.includes(value.status as DiagnosisPreviewStatus) ||
      !actions.includes(value.nextAction as DiagnosisPreviewAction) ||
      value.formulaGenerationAllowed !== false || value.chemicalExecutionAllowed !== false ||
      !isRecord(value.diagnosisAssessment) ||
      !["needs_input", "hold_for_professional_assessment", "ready_for_professional_review"].includes(String(value.diagnosisAssessment.status)) ||
      value.diagnosisAssessment.formulaExecutionAllowed !== false || !Array.isArray(value.diagnosisAssessment.issues) ||
      value.diagnosisAssessment.issues.length > 200) throw new Error("Invalid diagnosis decision");
  return {
    status: value.status as DiagnosisPreviewStatus, nextAction: value.nextAction as DiagnosisPreviewAction,
    diagnosisAssessment: {
      status: value.diagnosisAssessment.status as DiagnosisPreviewResponse["decision"]["diagnosisAssessment"]["status"],
      issues: value.diagnosisAssessment.issues.map(parsePreviewIssue), formulaExecutionAllowed: false
    },
    formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}

export function parseDiagnosisPreviewResponse(value: unknown): DiagnosisPreviewResponse {
  if (!isRecord(value) || !isDate(value.assessmentDate) || value.persisted !== false ||
      value.formulaGenerationAllowed !== false || value.chemicalExecutionAllowed !== false) {
    throw new Error("Invalid diagnosis preview response");
  }
  return {
    assessmentDate: value.assessmentDate,
    evidenceResolution: parseEvidence(value.evidenceResolution),
    decision: parseDecision(value.decision),
    persisted: false, formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}
