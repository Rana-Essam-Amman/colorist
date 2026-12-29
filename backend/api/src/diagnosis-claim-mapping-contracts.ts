import type { ServiceType } from "../../../src/domain/diagnosis/client-diagnosis-types.js";

export interface DiagnosisClaimMapping {
  mappingId: string;
  brand: "Elgon";
  market: string;
  productLine: string;
  serviceType: ServiceType;
  requiredDiagnosisFields: string[];
  requiredClaimIds: string[];
  status: "proposed";
  reviewStatus: "not_reviewed";
  executionStatus: "not_executable";
}

export interface DiagnosisClaimMappingRegistry {
  schemaVersion: 1;
  mappings: DiagnosisClaimMapping[];
}

export type DiagnosisClaimMappingValidationStatus =
  | "valid_empty_registry"
  | "valid_proposals"
  | "invalid_registry";

export interface DiagnosisClaimMappingValidation {
  status: DiagnosisClaimMappingValidationStatus;
  reasonCodes: string[];
  mappingCount: number;
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

const diagnosisFieldPaths: ReadonlySet<string> = new Set([
  "service", "currentSwatchId", "targetSwatchId", "length", "density",
  "zones.roots.naturalLevel", "zones.roots.artificialLevel", "zones.roots.shadeCode",
  "zones.roots.greyPercent", "zones.roots.porosity", "zones.roots.condition",
  "zones.roots.resistantOrCoarse", "zones.roots.pigmentObservation.dominantFamily",
  "zones.roots.pigmentObservation.intensity", "zones.midLengths.naturalLevel",
  "zones.midLengths.artificialLevel", "zones.midLengths.shadeCode",
  "zones.midLengths.greyPercent", "zones.midLengths.porosity",
  "zones.midLengths.condition", "zones.midLengths.resistantOrCoarse", "zones.midLengths.pigmentObservation.dominantFamily",
  "zones.midLengths.pigmentObservation.intensity",
  "zones.ends.naturalLevel", "zones.ends.artificialLevel", "zones.ends.shadeCode",
  "zones.ends.greyPercent", "zones.ends.porosity", "zones.ends.condition",
  "zones.ends.resistantOrCoarse", "zones.ends.pigmentObservation.dominantFamily",
  "zones.ends.pigmentObservation.intensity", "chemicalHistory.completeness",
  "chemicalHistory.entries", "strandTest", "allergyAlertTest",
  "scalpAssessment", "assessmentLighting"
]);

export function isDiagnosisFieldPath(value: string): boolean {
  return diagnosisFieldPaths.has(value);
}
