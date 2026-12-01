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

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readIds(value: unknown, key: string): string[] | null {
  if (!isRecord(value) || !Array.isArray(value[key])) return null;
  const values = value[key];
  return values.every((item) => typeof item === "string") ? values : null;
}

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

export function validateResearchReportReferences(
  input: unknown
): ResearchReportReferenceValidation {
  if (!isRecord(input) || !Array.isArray(input.sources) ||
      !Array.isArray(input.claims) || !Array.isArray(input.conflicts)) {
    return { valid: false, errors: [{ code: "invalid_report_shape", path: "$" }] };
  }

  const sourceIds = input.sources.map((item) =>
    isRecord(item) && typeof item.sourceId === "string" ? item.sourceId : null
  );
  const claimIds = input.claims.map((item) =>
    isRecord(item) && typeof item.claimId === "string" ? item.claimId : null
  );
  if (sourceIds.some((id) => id === null) || claimIds.some((id) => id === null)) {
    return { valid: false, errors: [{ code: "invalid_report_shape", path: "$" }] };
  }

  const knownSources = new Set(sourceIds);
  const knownClaims = new Set(claimIds);
  const errors: ResearchReportReferenceError[] = [];
  if (hasDuplicates(sourceIds)) errors.push({ code: "duplicate_source_id", path: "sources" });
  if (hasDuplicates(claimIds)) errors.push({ code: "duplicate_claim_id", path: "claims" });

  input.claims.forEach((claim, index) => {
    const ids = readIds(claim, "sourceIds");
    if (ids === null) {
      errors.push({ code: "invalid_report_shape", path: `claims[${index}].sourceIds` });
    } else if (ids.length === 0) {
      errors.push({ code: "claim_without_source", path: `claims[${index}].sourceIds` });
    } else if (ids.some((id) => !knownSources.has(id))) {
      errors.push({ code: "unknown_claim_source", path: `claims[${index}].sourceIds` });
    }
  });

  input.conflicts.forEach((conflict, index) => {
    const ids = readIds(conflict, "claimIds");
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
