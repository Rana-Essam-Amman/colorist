import {
  isCount, isDate, isRecord, parsePreviewIssue,
  type DiagnosisClaimMappingResolution, type DiagnosisPreviewAction,
  type DiagnosisPreviewResponse, type DiagnosisPreviewStatus
} from "./diagnosis-preview-contract.js";

const statuses: readonly DiagnosisPreviewStatus[] = ["DO_NOT_PROCEED", "MORE_INFORMATION_REQUIRED", "MANUFACTURER_CONFIRMATION_REQUIRED", "PROFESSIONAL_REVIEW_REQUIRED"];
const actions: readonly DiagnosisPreviewAction[] = ["stop_service", "complete_diagnosis", "obtain_manufacturer_confirmation", "submit_for_professional_review"];
const evidenceStatuses = ["unavailable", "mapping_confirmation_required", "product_line_not_supported", "registry_invalid", "market_scope_unestablished", "no_applicable_claims", "claims_blocked", "conflict_detected", "scope_verified"];
const mappingStatuses: readonly DiagnosisClaimMappingResolution["status"][] = [
  "scope_unavailable", "invalid_registry", "not_configured", "no_service_match",
  "ambiguous_proposals", "diagnosis_fields_incomplete", "proposal_pending_review"
];

function parseEvidence(value: unknown): DiagnosisPreviewResponse["evidenceResolution"] {
  if (!isRecord(value)) throw new Error("Invalid diagnosis evidence readiness");
  const market = value.market;
  const productLine = value.productLine;
  const mappingBasis = value.mappingBasis;
  const validMappingBasis =
    mappingBasis === null ||
    mappingBasis === "manufacturer_confirmation" ||
    mappingBasis === "regulatory_confirmation" ||
    mappingBasis === "project_owner_attestation";

  if (typeof value.status !== "string" || !evidenceStatuses.includes(value.status) ||
      !(market === null || (typeof market === "string" && /^[A-Z]{2}$/.test(market))) ||
      !(productLine === null || typeof productLine === "string") ||
      !validMappingBasis ||
      !isCount(value.evaluatedClaimCount) || !isCount(value.verifiedClaimCount) ||
      !isCount(value.blockedClaimCount) || !isCount(value.reviewerIdentityUnverifiedCount) ||
      !isCount(value.unestablishedMarketClaimCount) ||
      value.verifiedClaimCount + value.blockedClaimCount !== value.evaluatedClaimCount ||
      value.reviewerIdentityUnverifiedCount > value.blockedClaimCount ||
      value.diagnosisClaimMapping !== "not_configured" ||
      value.formulaGenerationAllowed !== false || value.chemicalExecutionAllowed !== false) {
    throw new Error("Invalid diagnosis evidence readiness");
  }
  return {
    status: value.status, market, productLine, mappingBasis,
    evaluatedClaimCount: value.evaluatedClaimCount, verifiedClaimCount: value.verifiedClaimCount,
    blockedClaimCount: value.blockedClaimCount, reviewerIdentityUnverifiedCount: value.reviewerIdentityUnverifiedCount,
    unestablishedMarketClaimCount: value.unestablishedMarketClaimCount,
    diagnosisClaimMapping: "not_configured", formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}

function isUnresolvedDiagnosisFieldState(value: unknown): value is "missing" | "unknown" {
  return value === "missing" || value === "unknown";
}

function parseDiagnosisClaimMapping(value: unknown): DiagnosisClaimMappingResolution {
  if (!isRecord(value) || !mappingStatuses.includes(value.status as DiagnosisClaimMappingResolution["status"]) ||
      !Array.isArray(value.reasonCodes) || value.reasonCodes.length < 1 || value.reasonCodes.length > 20 ||
      !value.reasonCodes.every((item) => typeof item === "string" && item.length > 0 && item.length <= 120) ||
      !isCount(value.matchingProposalCount) || value.matchingProposalCount > 100 ||
      !Array.isArray(value.unresolvedDiagnosisFields) || value.unresolvedDiagnosisFields.length > 100 ||
      value.formulaGenerationAllowed !== false || value.chemicalExecutionAllowed !== false) {
    throw new Error("Invalid diagnosis-to-claim mapping resolution");
  }

  const unresolvedDiagnosisFields: DiagnosisClaimMappingResolution["unresolvedDiagnosisFields"] =
    value.unresolvedDiagnosisFields.map((item): { field: string; state: "missing" | "unknown" } => {
      if (!isRecord(item) || typeof item.field !== "string" || !item.field || item.field.length > 120) {
        throw new Error("Invalid unresolved diagnosis field");
      }
      const state = item.state;
      if (!isUnresolvedDiagnosisFieldState(state)) {
        throw new Error("Invalid unresolved diagnosis field");
      }
      return { field: item.field, state };
    });

  return {
    status: value.status as DiagnosisClaimMappingResolution["status"],
    reasonCodes: value.reasonCodes,
    matchingProposalCount: value.matchingProposalCount,
    unresolvedDiagnosisFields,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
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
    diagnosisClaimMapping: parseDiagnosisClaimMapping(value.diagnosisClaimMapping),
    decision: parseDecision(value.decision),
    persisted: false, formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  };
}
