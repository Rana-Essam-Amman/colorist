import {
  validateResearchAuditPackageReferences,
  type ResearchAuditPackageValidation
} from "./elgon-research-audit-package-validation.js";
import {
  validateResearchAuditPackageSchema,
  type ResearchAuditPackageSchemaValidation
} from "./elgon-research-audit-package-schema-validation.js";

export type ResearchAuditPackageIntakeValidation =
  | ResearchAuditPackageValidation
  | ResearchAuditPackageSchemaValidation;

/**
 * Runs package JSON Schema validation before cross-collection reference checks.
 * This is structural intake only; it does not verify sources or approve chemistry.
 */
export function validateResearchAuditPackage(
  input: unknown
): ResearchAuditPackageIntakeValidation {
  const schemaResult = validateResearchAuditPackageSchema(input);
  if (!schemaResult.valid) return schemaResult;
  return validateResearchAuditPackageReferences(input);
}
