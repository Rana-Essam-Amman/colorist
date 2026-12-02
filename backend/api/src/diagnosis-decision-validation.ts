import type { ClientDiagnosis } from "../../../src/domain/diagnosis/client-diagnosis-types.js";

const zones = ["roots", "midLengths", "ends"] as const;
const services = [
  "fullColor", "rootRetouch", "colorUnification", "greyCoverage", "colorWithHighlights",
  "highlightsOnly", "babylights", "balayage", "ombre", "foilyage",
  "partialHighlights", "fullHighlights", "lowlights", "tonerAfterLightening",
  "colorCorrection", "lightening", "bleachAndColor", "repigmentation"
] as const;
const treatments = [
  "permanentColor", "demiPermanentColor", "semiPermanentColor", "bleach", "highlights",
  "henna", "metallicDye", "relaxer", "straightening", "keratin", "directDye", "other",
  "none", "unknown"
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function isOneOf<const T extends readonly string[]>(values: T, value: unknown): value is T[number] {
  return typeof value === "string" && values.some((candidate) => candidate === value);
}

function isNullableString(value: unknown, max = 500): value is string | null {
  return value === null || (typeof value === "string" && value.length <= max);
}

function isZones(value: unknown): value is Record<(typeof zones)[number], unknown> {
  return isRecord(value) && hasExactKeys(value, zones) &&
    zones.every((zone) => parseZone(value[zone]));
}

function parseZone(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const zoneFields = [
    "naturalLevel", "artificialLevel", "shadeCode", "greyPercent", "porosity", "condition", "resistantOrCoarse"
  ] as const;
  const hasLegacyShape = hasExactKeys(value, zoneFields);
  const hasPigmentShape = hasExactKeys(value, [...zoneFields, "pigmentObservation"]);
  if (!hasLegacyShape && !hasPigmentShape) return false;
  const validLevel = (level: unknown) => level === null ||
    (typeof level === "number" && Number.isInteger(level) && level >= 1 && level <= 12);
  const pigment = value.pigmentObservation;
  const validPigment = pigment === undefined || (
    isRecord(pigment) &&
    hasExactKeys(pigment, ["dominantFamily", "intensity"]) &&
    isOneOf(["red", "orange", "yellow", "green", "blue", "violet", "unclear"] as const, pigment.dominantFamily) &&
    isOneOf(["subtle", "moderate", "strong", "unclear"] as const, pigment.intensity)
  );
  return validLevel(value.naturalLevel) && validLevel(value.artificialLevel) &&
    isNullableString(value.shadeCode, 40) &&
    (value.greyPercent === null || (typeof value.greyPercent === "number" &&
      Number.isInteger(value.greyPercent) && value.greyPercent >= 0 && value.greyPercent <= 100)) &&
    isOneOf(["low", "medium", "high", "unknown"] as const, value.porosity) &&
    isOneOf(["healthy", "dry", "porous", "damaged", "elasticityConcern", "unknown"] as const, value.condition) &&
    (typeof value.resistantOrCoarse === "boolean" || value.resistantOrCoarse === null) &&
    validPigment;
}

export function parseClientDiagnosis(value: unknown): ClientDiagnosis | null {
  if (!isRecord(value) || !hasExactKeys(value, [
    "schemaVersion", "service", "currentSwatchId", "targetSwatchId", "length", "density",
    "zones", "chemicalHistory", "strandTest", "allergyAlertTest", "scalpAssessment",
    "assessmentLighting", "notes"
  ])) return null;
  if (value.schemaVersion !== 2 ||
      !(value.service === null || isOneOf(services, value.service)) ||
      !isNullableString(value.currentSwatchId, 80) ||
      !isNullableString(value.targetSwatchId, 80) ||
      !(value.length === null || isOneOf(["short", "medium", "long"] as const, value.length)) ||
      !(value.density === null || isOneOf(["light", "medium", "dense"] as const, value.density)) ||
      !isZones(value.zones) ||
      !isRecord(value.chemicalHistory) ||
      !hasExactKeys(value.chemicalHistory, ["entries", "completeness"]) ||
      !Array.isArray(value.chemicalHistory.entries) || value.chemicalHistory.entries.length > 100 ||
      !isOneOf(["complete", "incomplete", "unknown"] as const, value.chemicalHistory.completeness) ||
      !isOneOf(["notDone", "passed", "failed", "notApplicable"] as const, value.strandTest) ||
      !isRecord(value.allergyAlertTest) ||
      !hasExactKeys(value.allergyAlertTest, [
        "status", "performedAt", "observationCompletedAt", "testedProductRef",
        "instructionSourceRef", "instructionsFollowed"
      ]) ||
      !isOneOf(["notDone", "noReaction", "reaction"] as const, value.allergyAlertTest.status) ||
      !isNullableString(value.allergyAlertTest.performedAt, 10) ||
      !isNullableString(value.allergyAlertTest.observationCompletedAt, 10) ||
      !isNullableString(value.allergyAlertTest.testedProductRef, 200) ||
      !isNullableString(value.allergyAlertTest.instructionSourceRef, 200) ||
      typeof value.allergyAlertTest.instructionsFollowed !== "boolean" ||
      !isOneOf(["normal", "irritated", "wounded", "unknown"] as const, value.scalpAssessment) ||
      !isOneOf(["standardized", "nonStandardized", "unknown"] as const, value.assessmentLighting) ||
      typeof value.notes !== "string" || value.notes.length > 2000) return null;

  for (const entry of value.chemicalHistory.entries) {
    if (!isRecord(entry) || !hasExactKeys(entry, ["treatment", "occurredAt", "details"]) ||
        !isOneOf(treatments, entry.treatment) || !isNullableString(entry.occurredAt, 10) ||
        !isNullableString(entry.details, 500)) return null;
  }

  return value as unknown as ClientDiagnosis;
}
