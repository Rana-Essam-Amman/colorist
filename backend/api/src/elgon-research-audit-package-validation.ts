import { isUnknownReportRecord } from "./elgon-research-report-reference-shapes.js";
import { validatePackageRelationships } from "./elgon-research-audit-package-links.js";
import {
  collectionIds,
  idsOf,
  readCollection,
  type AuditRecord,
  type CollectionName,
  type ResearchAuditPackageError,
  type ResearchAuditPackageValidation
} from "./elgon-research-audit-package-shapes.js";

export type { ResearchAuditPackageError, ResearchAuditPackageValidation } from "./elgon-research-audit-package-shapes.js";

export function validateResearchAuditPackageReferences(
  input: unknown
): ResearchAuditPackageValidation {
  if (!isUnknownReportRecord(input) || !isUnknownReportRecord(input.researchScope)) {
    return { valid: false, errors: [{ code: "invalid_package_shape", path: "$" }] };
  }
  const errors: ResearchAuditPackageError[] = [];
  if (input.researchScope.referenceMarket !== "IT") {
    errors.push({ code: "invalid_reference_market", path: "researchScope.referenceMarket" });
  }
  const records = {} as Record<CollectionName, AuditRecord[] | null>;
  (Object.keys(collectionIds) as CollectionName[]).forEach((name) => {
    records[name] = readCollection(input, name, errors);
  });
  validatePackageRelationships(records, errors);
  return errors.length === 0 ? { valid: true, errors: [] } : { valid: false, errors };
}
