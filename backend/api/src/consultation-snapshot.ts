import type { ClientDiagnosis } from "../../../src/domain/diagnosis/client-diagnosis-types.js";

export function minimizeDiagnosis(diagnosis: ClientDiagnosis): Record<string, unknown> {
  const zones = Object.fromEntries(
    (["roots", "midLengths", "ends"] as const).map((zoneKey) => {
      const zone = diagnosis.zones[zoneKey];
      return [zoneKey, {
        naturalLevel: zone.naturalLevel,
        artificialLevel: zone.artificialLevel,
        shadeCode: zone.shadeCode,
        greyPercent: zone.greyPercent,
        porosity: zone.porosity,
        condition: zone.condition,
        resistantOrCoarse: zone.resistantOrCoarse,
        pigmentObservation: zone.pigmentObservation ?? null
      }];
    })
  );
  return {
    schemaVersion: diagnosis.schemaVersion,
    service: diagnosis.service,
    currentSwatchId: diagnosis.currentSwatchId,
    targetSwatchId: diagnosis.targetSwatchId,
    length: diagnosis.length,
    density: diagnosis.density,
    zones,
    chemicalHistory: {
      entries: diagnosis.chemicalHistory.entries.map((entry) => ({ treatment: entry.treatment })),
      completeness: diagnosis.chemicalHistory.completeness
    },
    strandTest: diagnosis.strandTest,
    allergyAlertTest: {
      status: diagnosis.allergyAlertTest.status,
      instructionsFollowed: diagnosis.allergyAlertTest.instructionsFollowed
    },
    scalpAssessment: diagnosis.scalpAssessment,
    assessmentLighting: diagnosis.assessmentLighting
  };
}
