import type { TrustedLearningAuthorization } from "../../../src/domain/learning/trusted-learning-eligibility-types.js";
import type { IngestionCaseRow } from "./learning-ingestion-contracts.js";
import { readObject } from "./learning-ingestion-record-zones.js";

function levelBand(level: number): TrustedLearningAuthorization["startingLevelBand"] | null {
  if (level >= 1 && level <= 3) return "1-3";
  if (level >= 4 && level <= 6) return "4-6";
  if (level >= 7 && level <= 9) return "7-9";
  if (level >= 10 && level <= 12) return "10-12";
  return null;
}

export function deriveStartingLevelBand(
  row: IngestionCaseRow
): TrustedLearningAuthorization["startingLevelBand"] | null {
  const diagnosis = readObject(row.diagnosis);
  const diagnosisZones = readObject(diagnosis?.zones);
  const actual = readObject(row.actual_work);
  if (!diagnosisZones || !Array.isArray(actual?.zones) || actual.zones.length === 0) return null;
  const bands = actual.zones.map((item) => {
    const actualZone = readObject(item);
    const zoneName = actualZone?.zone;
    if (typeof zoneName !== "string") return null;
    const profile = readObject(diagnosisZones[zoneName]);
    if (!profile) return null;
    if (profile.artificialLevel !== null && typeof profile.artificialLevel !== "number") return null;
    if (profile.naturalLevel !== null && typeof profile.naturalLevel !== "number") return null;
    const level = profile.artificialLevel === null ? profile.naturalLevel : profile.artificialLevel;
    return typeof level === "number" && Number.isInteger(level) ? levelBand(level) : null;
  });
  if (bands.some((band) => band === null) || new Set(bands).size !== 1) return null;
  return bands[0] ?? null;
}
