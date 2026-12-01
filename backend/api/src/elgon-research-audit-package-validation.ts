import { isUnknownReportRecord, readReportIds } from "./elgon-research-report-reference-shapes.js";

type AuditRecord = Record<string, unknown>;
type CollectionName =
  | "sources"
  | "productLines"
  | "products"
  | "shades"
  | "claims"
  | "rules"
  | "contradictions"
  | "gaps"
  | "manufacturerQuestions"
  | "safetyRequirements";

type IdField = "sourceId" | "productLineId" | "productId" | "shadeId" |
  "claimId" | "ruleId" | "contradictionId" | "gapId" | "questionId" | "requirementId";

export interface ResearchAuditPackageError {
  code:
    | "invalid_package_shape"
    | "invalid_reference_market"
    | "invalid_collection"
    | "invalid_record_id"
    | "duplicate_record_id"
    | "unknown_reference"
    | "missing_reference"
    | "invalid_execution_approval";
  path: string;
}

export type ResearchAuditPackageValidation =
  | { valid: true; errors: [] }
  | { valid: false; errors: ResearchAuditPackageError[] };

const collectionIds: Record<CollectionName, IdField> = {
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

function readCollection(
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
  const ids = records.map((record) => record[collectionIds[name]] as string);
  if (new Set(ids).size !== ids.length) {
    errors.push({ code: "duplicate_record_id", path: name });
  }
  return records;
}

function idsOf(records: AuditRecord[] | null, field: IdField): Set<string> {
  return new Set((records ?? []).map((record) => record[field]).filter(
    (value): value is string => typeof value === "string"
  ));
}

function requireReference(
  value: unknown,
  known: Set<string>,
  path: string,
  errors: ResearchAuditPackageError[]
): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push({ code: "missing_reference", path });
  } else if (!known.has(value)) {
    errors.push({ code: "unknown_reference", path });
  }
}

function requireReferenceList(
  record: AuditRecord,
  field: string,
  known: Set<string>,
  path: string,
  errors: ResearchAuditPackageError[],
  minimum = 1
): void {
  const values = readReportIds(record, field);
  if (values === null || values.length < minimum || new Set(values).size !== values.length) {
    errors.push({ code: "missing_reference", path: `${path}.${field}` });
    return;
  }
  values.forEach((value, index) =>
    requireReference(value, known, `${path}.${field}[${index}]`, errors)
  );
}

function validateProductLineLinks(
  records: AuditRecord[] | null,
  knownProductLines: Set<string>,
  path: string,
  errors: ResearchAuditPackageError[]
): void {
  (records ?? []).forEach((record, index) =>
    requireReference(record.productLineId, knownProductLines, `${path}[${index}].productLineId`, errors)
  );
}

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

  const collections = Object.keys(collectionIds) as CollectionName[];
  const records = {} as Record<CollectionName, AuditRecord[] | null>;
  collections.forEach((name) => { records[name] = readCollection(input, name, errors); });

  const sourceIds = idsOf(records.sources, "sourceId");
  const productLineIds = idsOf(records.productLines, "productLineId");
  const productIds = idsOf(records.products, "productId");
  const claimIds = idsOf(records.claims, "claimId");
  const gapIds = idsOf(records.gaps, "gapId");

  validateProductLineLinks(records.products, productLineIds, "products", errors);
  validateProductLineLinks(records.shades, productLineIds, "shades", errors);
  validateProductLineLinks(records.claims, productLineIds, "claims", errors);
  validateProductLineLinks(records.rules, productLineIds, "rules", errors);
  validateProductLineLinks(records.safetyRequirements, productLineIds, "safetyRequirements", errors);

  (records.productLines ?? []).forEach((record, index) =>
    requireReferenceList(record, "sourceIds", sourceIds, `productLines[${index}]`, errors)
  );
  (records.products ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `products[${index}]`, errors);
  });
  (records.shades ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `shades[${index}]`, errors);
    if (record.productId !== undefined) {
      requireReference(record.productId, productIds, `shades[${index}].productId`, errors);
    }
  });
  (records.claims ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `claims[${index}]`, errors);
    if (record.productIds !== undefined) {
      requireReferenceList(record, "productIds", productIds, `claims[${index}]`, errors);
    }
  });
  (records.rules ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `rules[${index}]`, errors);
    requireReferenceList(record, "claimIds", claimIds, `rules[${index}]`, errors);
    if (record.approved_for_formula_execution !== false) {
      errors.push({ code: "invalid_execution_approval", path: `rules[${index}].approved_for_formula_execution` });
    }
  });
  (records.contradictions ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `contradictions[${index}]`, errors);
    requireReferenceList(record, "claimIds", claimIds, `contradictions[${index}]`, errors, 2);
  });
  (records.gaps ?? []).forEach((record, index) => {
    if (record.claimIds !== undefined) {
      requireReferenceList(record, "claimIds", claimIds, `gaps[${index}]`, errors);
    }
  });
  (records.manufacturerQuestions ?? []).forEach((record, index) => {
    requireReferenceList(record, "gapIds", gapIds, `manufacturerQuestions[${index}]`, errors);
  });
  (records.safetyRequirements ?? []).forEach((record, index) =>
    requireReferenceList(record, "sourceIds", sourceIds, `safetyRequirements[${index}]`, errors)
  );

  return errors.length === 0 ? { valid: true, errors: [] } : { valid: false, errors };
}
