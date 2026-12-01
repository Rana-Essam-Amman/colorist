import { isUnknownReportRecord } from "./elgon-research-report-reference-shapes.js";

export type AuditRecord = Record<string, unknown>;
export type CollectionName =
  | "sources" | "productLines" | "products" | "shades" | "claims"
  | "rules" | "contradictions" | "gaps" | "manufacturerQuestions" | "safetyRequirements";
export type IdField =
  | "sourceId" | "productLineId" | "productId" | "shadeId" | "claimId"
  | "ruleId" | "contradictionId" | "gapId" | "questionId" | "requirementId";

export interface ResearchAuditPackageError {
  code:
    | "invalid_package_shape" | "invalid_reference_market" | "invalid_collection"
    | "invalid_record_id" | "duplicate_record_id" | "unknown_reference"
    | "missing_reference" | "invalid_execution_approval";
  path: string;
}

export type ResearchAuditPackageValidation =
  | { valid: true; errors: [] }
  | { valid: false; errors: ResearchAuditPackageError[] };

export const collectionIds: Record<CollectionName, IdField> = {
  sources: "sourceId",
  productLines: "productLineId",
  products: "productId",
  shades: "shadeId",
  claims: "claimId",
  rules: "ruleId",
  contradictions: "contradictionId",
  gaps: "gapId",
  manufacturerQuestions: "questionId",
  safetyRequirements: "requirementId"
};

export function readCollection(
  input: AuditRecord,
  name: CollectionName,
  errors: ResearchAuditPackageError[]
): AuditRecord[] | null {
  const value = input[name];
  if (!Array.isArray(value)) {
    errors.push({ code: "invalid_collection", path: name });
    return null;
  }
  const records: AuditRecord[] = [];
  value.forEach((item, index) => {
    if (!isUnknownReportRecord(item)) {
      errors.push({ code: "invalid_collection", path: `${name}[${index}]` });
      return;
    }
    const id = item[collectionIds[name]];
    if (typeof id !== "string" || id.trim().length === 0) {
      errors.push({ code: "invalid_record_id", path: `${name}[${index}].${collectionIds[name]}` });
      return;
    }
    records.push(item);
  });
  const ids = records.map((record) => record[collectionIds[name]]);
  if (new Set(ids).size !== ids.length) errors.push({ code: "duplicate_record_id", path: name });
  return records;
}

export function idsOf(records: AuditRecord[] | null | undefined, field: IdField): Set<string> {
  return new Set((records ?? []).map((record) => record[field]).filter(
    (value): value is string => typeof value === "string"
  ));
}
