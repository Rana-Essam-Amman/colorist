import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import { mapActualZoneWork } from "./learning-ingestion-record-zones.js";
import { readObject, readText } from "./learning-ingestion-record-values.js";

export function mapActualWork(value: unknown): ServiceOutcomeRecord["actual"] {
  const actual = readObject(value) ?? {};
  const input = Array.isArray(actual.zones) ? actual.zones : [];
  const zones = input.map(mapActualZoneWork);
  return {
    recordedAt: readText(actual.recordedAt) ?? "",
    recordedBy: readText(actual.recordedBy) ?? "",
    zones: zones.some((item) => item === null) ? [] : zones.filter((item) => item !== null),
    deviationsFromPlan: []
  };
}
