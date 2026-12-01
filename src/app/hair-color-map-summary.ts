import type { HairZone, ZoneDiagnosis } from "../domain/diagnosis/client-diagnosis.js";

export interface HairColorMapSummary {
  readonly distinctColors: number | null;
  readonly assessedZones: number;
}

/** Count distinct observed zone colors without guessing for unrecorded zones. */
export function getHairColorMapSummary(
  zones: Readonly<Record<HairZone, ZoneDiagnosis>>
): HairColorMapSummary {
  const signatures = new Set<string>();
  let assessedZones = 0;

  for (const zone of Object.values(zones)) {
    const shadeCode = zone.shadeCode?.trim().toUpperCase();
    const signature = shadeCode
      ? `shade:${shadeCode}`
      : zone.artificialLevel !== null
        ? `artificial:${zone.artificialLevel}`
        : zone.naturalLevel !== null
          ? `natural:${zone.naturalLevel}`
          : null;

    if (signature === null) continue;
    assessedZones += 1;
    signatures.add(signature);
  }

  return {
    distinctColors: assessedZones === 0 ? null : signatures.size,
    assessedZones
  };
}
