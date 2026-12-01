import { hasDuplicateReportIds, isUnknownReportRecord, readReportIds } from "./elgon-research-report-reference-shapes.js";

export type ResearchReportReferenceErrorCode =
  | "invalid_report_shape"
  | "duplicate_source_id"
  | "duplicate_claim_id"
  | "claim_without_source"
  | "unknown_claim_source"
  | "conflict_without_two_claims"
  | "unknown_conflict_claim";

export interface ResearchReportReferenceError {
  code: ResearchReportReferenceErrorCode;
  path: string;
}

export type ResearchReportReferenceValidation =
  | { valid: true; errors: [] }
  | { valid: false; errors: ResearchReportReferenceError[] };

export function validateResearchReportReferences(
  input: unknown
): ResearchReportReferenceValidation {
  if (!isUnknownReportRecord(input) || !Array.isArray(input.sources) ||
      !Array.isArray(input.claims) || !Array.isArray(input.conflicts)) {
    return { valid: false, errors: [{ code: "invalid_report_shape", path: "$" }] };
  }

  const sourceIds = input.sources.map((item) =>
    isUnknownReportRecord(item) && typeof item.sourceId === "string" ? item.sourceId : null
  );
  const claimIds = input.claims.map((item) =>
    isUnknownReportRecord(item) && typeof item.claimId === "string" ? item.claimId : null
  );
  if (sourceIds.some((id) => id === null) || claimIds.some((id) => id === null)) {
    return { valid: false, errors: [{ code: "invalid_report_shape", path: "$" }] };
  }

  const knownSources = new Set(sourceIds);
  const knownClaims = new Set(claimIds);
  const errors: ResearchReportReferenceError[] = [];
  if (hasDuplicateReportIds(sourceIds.filter((id): id is string => id !== null))) errors.push({ code: "duplicate_source_id", path: "sources" });
  if (hasDuplicateReportIds(claimIds.filter((id): id is string => id !== null))) errors.push({ code: "duplicate_claim_id", path: "claims" });

  input.claims.forEach((claim, index) => {
    const ids = readReportIds(claim, "sourceIds");
    if (ids === null) {
      errors.push({ code: "invalid_report_shape", path: `claims[${index}].sourceIds` });
    } else if (ids.length === 0) {
      errors.push({ code: "claim_without_source", path: `claims[${index}].sourceIds` });
    } else if (ids.some((id) => !knownSources.has(id))) {
      errors.push({ code: "unknown_claim_source", path: `claims[${index}].sourceIds` });
    }
  });

  input.conflicts.forEach((conflict, index) => {
    const ids = readReportIds(conflict, "claimIds");
    if (ids === null) {
      errors.push({ code: "invalid_report_shape", path: `conflicts[${index}].claimIds` });
    } else if (new Set(ids).size < 2) {
      errors.push({ code: "conflict_without_two_claims", path: `conflicts[${index}].claimIds` });
    } else if (ids.some((id) => !knownClaims.has(id))) {
      errors.push({ code: "unknown_conflict_claim", path: `conflicts[${index}].claimIds` });
    }
  });

  return errors.length === 0 ? { valid: true, errors: [] } : { valid: false, errors };
}
