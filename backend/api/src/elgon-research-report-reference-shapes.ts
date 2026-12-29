export type UnknownReportRecord = Record<string, unknown>;

export function isUnknownReportRecord(value: unknown): value is UnknownReportRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readReportIds(value: unknown, key: string): string[] | null {
  if (!isUnknownReportRecord(value) || !Array.isArray(value[key])) return null;
  const values = value[key];
  return values.every((item) => typeof item === "string") ? values : null;
}

export function hasDuplicateReportIds(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}
