import type { ApplicationZone } from "../../../src/domain/application/application-plan.js";

const applicationZones: readonly ApplicationZone[] = [
  "roots", "midLengths", "ends", "selectedSections"
];

export function readObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function readText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function readNullableNumber(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function readApplicationZone(value: unknown): ApplicationZone | null {
  return typeof value === "string" && applicationZones.includes(value as ApplicationZone)
    ? value as ApplicationZone
    : null;
}

export function mapZoneList(value: unknown): ApplicationZone[] {
  if (!Array.isArray(value)) return [];
  return value.map(readApplicationZone).filter((item): item is ApplicationZone => item !== null);
}

export function mapStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function timestamp(value: Date | string | null): string {
  if (value === null) return "";
  return value instanceof Date ? value.toISOString() : value;
}
