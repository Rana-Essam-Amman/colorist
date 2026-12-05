export type DiagnosisPreviewStatus = "DO_NOT_PROCEED" | "MORE_INFORMATION_REQUIRED" | "MANUFACTURER_CONFIRMATION_REQUIRED" | "PROFESSIONAL_REVIEW_REQUIRED";
export type DiagnosisPreviewAction = "stop_service" | "complete_diagnosis" | "obtain_manufacturer_confirmation" | "submit_for_professional_review";
export type DiagnosisClaimMappingStatus =
  | "scope_unavailable"
  | "invalid_registry"
  | "not_configured"
  | "no_service_match"
  | "ambiguous_proposals"
  | "diagnosis_fields_incomplete"
  | "proposal_pending_review";

export interface DiagnosisPreviewIssue {
  code: string;
  field: string;
  severity: "blocking" | "warning";
  message: string;
}

export interface DiagnosisClaimMappingResolution {
  status: DiagnosisClaimMappingStatus;
  reasonCodes: string[];
  matchingProposalCount: number;
  unresolvedDiagnosisFields: { field: string; state: "missing" | "unknown" }[];
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export interface DiagnosisPreviewResponse {
  assessmentDate: string;
  evidenceResolution: {
    status: string;
    market: string | null;
    productLine: string | null;
    mappingBasis: string | null;
    evaluatedClaimCount: number;
    verifiedClaimCount: number;
    blockedClaimCount: number;
    reviewerIdentityUnverifiedCount: number;
    unestablishedMarketClaimCount: number;
    diagnosisClaimMapping: "not_configured";
    formulaGenerationAllowed: false;
    chemicalExecutionAllowed: false;
  };
  diagnosisClaimMapping: DiagnosisClaimMappingResolution;
  decision: {
    status: DiagnosisPreviewStatus;
    nextAction: DiagnosisPreviewAction;
    diagnosisAssessment: {
      status: "needs_input" | "hold_for_professional_assessment" | "ready_for_professional_review";
      issues: DiagnosisPreviewIssue[];
      formulaExecutionAllowed: false;
    };
    formulaGenerationAllowed: false;
    chemicalExecutionAllowed: false;
  };
  persisted: false;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || value.length !== 10 || value[4] !== "-" || value[7] !== "-") return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parsePreviewIssue(value: unknown): DiagnosisPreviewIssue {
  if (!isRecord(value) || typeof value.code !== "string" || !value.code ||
      typeof value.field !== "string" || !value.field ||
      (value.severity !== "blocking" && value.severity !== "warning") ||
      typeof value.message !== "string" || !value.message || value.message.length > 500) {
    throw new Error("Invalid diagnosis preview issue");
  }
  return { code: value.code, field: value.field, severity: value.severity, message: value.message };
}
