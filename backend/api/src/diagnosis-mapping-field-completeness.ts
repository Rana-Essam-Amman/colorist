import type { ClientDiagnosis } from "../../../src/domain/diagnosis/client-diagnosis-types.js";
import { isDiagnosisFieldPath } from "./diagnosis-claim-mapping-contracts.js";

export interface UnresolvedDiagnosisField {
  field: string;
  state: "missing" | "unknown";
}

function readField(diagnosis: ClientDiagnosis, path: string): unknown {
  if (!isDiagnosisFieldPath(path)) return undefined;
  if (path.startsWith("zones.")) {
    const [, zone, ...fieldParts] = path.split(".");
    const field = fieldParts.join(".");
    if (zone === "roots" || zone === "midLengths" || zone === "ends") {
      const profile = diagnosis.zones[zone];
      switch (field) {
        case "naturalLevel": return profile.naturalLevel;
        case "artificialLevel": return profile.artificialLevel;
        case "shadeCode": return profile.shadeCode;
        case "greyPercent": return profile.greyPercent;
        case "porosity": return profile.porosity;
        case "condition": return profile.condition;
        case "resistantOrCoarse": return profile.resistantOrCoarse;
        case "pigmentObservation.dominantFamily": return profile.pigmentObservation?.dominantFamily ?? "unclear";
        case "pigmentObservation.intensity": return profile.pigmentObservation?.intensity ?? "unclear";
        default: return undefined;
      }
    }
  }
  switch (path) {
    case "service": return diagnosis.service;
    case "currentSwatchId": return diagnosis.currentSwatchId;
    case "targetSwatchId": return diagnosis.targetSwatchId;
    case "length": return diagnosis.length;
    case "density": return diagnosis.density;
    case "chemicalHistory.completeness": return diagnosis.chemicalHistory.completeness;
    case "chemicalHistory.entries": return diagnosis.chemicalHistory.entries;
    case "strandTest": return diagnosis.strandTest;
    case "allergyAlertTest": return diagnosis.allergyAlertTest;
    case "scalpAssessment": return diagnosis.scalpAssessment;
    case "assessmentLighting": return diagnosis.assessmentLighting;
    default: return undefined;
  }
}

function unresolvedState(diagnosis: ClientDiagnosis, path: string, value: unknown): UnresolvedDiagnosisField["state"] | null {
  if (value === undefined || value === null || (typeof value === "string" && value.trim().length === 0)) return "missing";
  if (value === "unknown" || value === "unclear" || value === "incomplete" || value === "notDone") return "unknown";
  if (path === "chemicalHistory.entries" && diagnosis.chemicalHistory.completeness !== "complete") return "unknown";
  if (path === "allergyAlertTest") {
    const test = diagnosis.allergyAlertTest;
    if (test.status === "notDone") return "unknown";
    if (test.status === "noReaction" && (
      !test.performedAt || !test.observationCompletedAt || !test.testedProductRef?.trim() ||
      !test.instructionSourceRef?.trim() || !test.instructionsFollowed
    )) return "unknown";
  }
  return null;
}

export function findUnresolvedDiagnosisFields(
  diagnosis: ClientDiagnosis,
  requiredFields: readonly string[]
): UnresolvedDiagnosisField[] {
  const unresolved: UnresolvedDiagnosisField[] = [];
  for (const field of requiredFields) {
    const state = unresolvedState(diagnosis, field, readField(diagnosis, field));
    if (state) unresolved.push({ field, state });
  }
  return unresolved;
}
