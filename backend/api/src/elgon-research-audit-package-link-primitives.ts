import { readReportIds } from "./elgon-research-report-reference-shapes.js";
import type { AuditRecord, ResearchAuditPackageError } from "./elgon-research-audit-package-shapes.js";

export function requireReference(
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

export function requireReferenceList(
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

export function validateProductLineLinks(
  records: AuditRecord[] | null | undefined,
  knownProductLines: Set<string>,
  path: string,
  errors: ResearchAuditPackageError[]
): void {
  (records ?? []).forEach((record, index) =>
    requireReference(record.productLineId, knownProductLines, `${path}[${index}].productLineId`, errors)
  );
}
