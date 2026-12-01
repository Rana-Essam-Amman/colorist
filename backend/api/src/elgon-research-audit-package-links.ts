import { readReportIds } from "./elgon-research-report-reference-shapes.js";
import type { AuditRecord, ResearchAuditPackageError } from "./elgon-research-audit-package-shapes.js";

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

export function validatePackageRelationships(
  records: Record<string, AuditRecord[] | null>,
  errors: ResearchAuditPackageError[]
): void {
  const sourceIds = new Set((records.sources ?? []).map((record) => record.sourceId as string));
  const productLineIds = new Set((records.productLines ?? []).map((record) => record.productLineId as string));
  const productIds = new Set((records.products ?? []).map((record) => record.productId as string));
  const claimIds = new Set((records.claims ?? []).map((record) => record.claimId as string));
  const gapIds = new Set((records.gaps ?? []).map((record) => record.gapId as string));

  validateProductLineLinks(records.products, productLineIds, "products", errors);
  validateProductLineLinks(records.shades, productLineIds, "shades", errors);
  validateProductLineLinks(records.claims, productLineIds, "claims", errors);
  validateProductLineLinks(records.rules, productLineIds, "rules", errors);
  validateProductLineLinks(records.safetyRequirements, productLineIds, "safetyRequirements", errors);
  (records.productLines ?? []).forEach((record, index) => requireReferenceList(record, "sourceIds", sourceIds, `productLines[${index}]`, errors));
  (records.products ?? []).forEach((record, index) => requireReferenceList(record, "sourceIds", sourceIds, `products[${index}]`, errors));
  (records.shades ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `shades[${index}]`, errors);
    if (record.productId !== undefined) requireReference(record.productId, productIds, `shades[${index}].productId`, errors);
  });
  (records.claims ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `claims[${index}]`, errors);
    if (record.productIds !== undefined) requireReferenceList(record, "productIds", productIds, `claims[${index}]`, errors);
  });
  (records.rules ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `rules[${index}]`, errors);
    requireReferenceList(record, "claimIds", claimIds, `rules[${index}]`, errors);
    if (record.approved_for_formula_execution !== false) errors.push({ code: "invalid_execution_approval", path: `rules[${index}].approved_for_formula_execution` });
  });
  (records.contradictions ?? []).forEach((record, index) => {
    requireReferenceList(record, "sourceIds", sourceIds, `contradictions[${index}]`, errors);
    requireReferenceList(record, "claimIds", claimIds, `contradictions[${index}]`, errors, 2);
  });
  (records.gaps ?? []).forEach((record, index) => {
    if (record.claimIds !== undefined) requireReferenceList(record, "claimIds", claimIds, `gaps[${index}]`, errors);
  });
  (records.manufacturerQuestions ?? []).forEach((record, index) => requireReferenceList(record, "gapIds", gapIds, `manufacturerQuestions[${index}]`, errors));
  (records.safetyRequirements ?? []).forEach((record, index) => requireReferenceList(record, "sourceIds", sourceIds, `safetyRequirements[${index}]`, errors));
}
