export type JsonObject = Record<string, unknown>;

export function object(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonObject
    : null;
}
export function text(value: unknown): string {
  return typeof value === "string" && value.trim() ? value : "—";
}
export function number(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "—";
}
export function grams(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
    : "—";
}
export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
export function date(value: unknown): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
export function entries(value: unknown): [string, JsonObject][] {
  const source = object(value);
  const result: [string, JsonObject][] = [];
  if (!source) return result;
  for (const [key, item] of Object.entries(source)) {
    const parsed = object(item);
    if (parsed) result.push([key, parsed]);
  }
  return result;
}
