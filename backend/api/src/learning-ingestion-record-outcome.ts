import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import type { IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { mapObservedZoneResult } from "./learning-ingestion-record-zones.js";
import { readObject, readText } from "./learning-ingestion-record-values.js";

export function mapObservedOutcome(
  value: unknown,
  evidence: IngestionEvidenceRow
): ServiceOutcomeRecord["outcome"] {
  const observed = readObject(value) ?? {};
  const observedAt = readText(observed.observedAt);
  if (observedAt === null) return null;
  const input = Array.isArray(observed.zones) ? observed.zones : [];
  const zones = input.map(mapObservedZoneResult);
  return {
    observedAt,
    zones: zones.some((item) => item === null) ? [] : zones.filter((item) => item !== null),
    clientSatisfaction: [
      "satisfied", "partiallySatisfied", "unsatisfied", "notRecorded"
    ].includes(String(observed.clientSatisfaction))
      ? observed.clientSatisfaction as NonNullable<ServiceOutcomeRecord["outcome"]>["clientSatisfaction"]
      : "notRecorded",
    professionalAssessment: [
      "metTarget", "partiallyMetTarget", "missedTarget", "notAssessed"
    ].includes(String(observed.professionalAssessment))
      ? observed.professionalAssessment as NonNullable<ServiceOutcomeRecord["outcome"]>["professionalAssessment"]
      : "notAssessed",
    notes: "",
    photoReferences: evidence.has_photo_references ? ["withheld"] : []
  };
}
