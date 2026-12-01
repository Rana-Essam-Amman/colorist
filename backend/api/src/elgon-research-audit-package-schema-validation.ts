import Ajv2020 from "ajv/dist/2020.js";
import type { ErrorObject } from "ajv";
import packageSchema from "../../../schemas/elgon-research-audit-package.schema.json" with { type: "json" };

export interface ResearchAuditPackageSchemaError {
  code: "schema_validation_failed";
  path: string;
  keyword: string;
  message: string;
}

export type ResearchAuditPackageSchemaValidation =
  | { valid: true; errors: [] }
  | { valid: false; errors: ResearchAuditPackageSchemaError[] };

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validate = ajv.compile(packageSchema);

function toSchemaError(error: ErrorObject): ResearchAuditPackageSchemaError {
  return {
    code: "schema_validation_failed",
    path: error.instancePath || "$",
    keyword: error.keyword,
    message: error.message ?? "Schema validation failed"
  };
}

export function validateResearchAuditPackageSchema(
  input: unknown
): ResearchAuditPackageSchemaValidation {
  if (validate(input)) return { valid: true, errors: [] };
  return {
    valid: false,
    errors: (validate.errors ?? []).map(toSchemaError)
  };
}
