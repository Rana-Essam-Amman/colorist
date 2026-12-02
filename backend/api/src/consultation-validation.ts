import type { ClientDiagnosis } from "../../../src/domain/diagnosis/client-diagnosis-types.js";
import { minimizeDiagnosis } from "./consultation-snapshot.js";
import { parseClientDiagnosis } from "./diagnosis-decision-validation.js";
import type { CreateConsultationCaseInput, SecondaryLearningConsent } from "./consultation-contracts.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function parseConsultationCreateInput(value: Record<string, unknown>): {
  clientRef: string;
  diagnosis: ClientDiagnosis;
  secondaryLearningConsent: SecondaryLearningConsent;
} | null {
  if (!hasExactKeys(value, ["clientRef", "diagnosis", "consents"]) ||
      typeof value.clientRef !== "string" ||
      !/^[A-Za-z0-9._:-]{8,120}$/.test(value.clientRef) ||
      !isRecord(value.diagnosis) || !isRecord(value.consents) ||
      !hasExactKeys(value.consents, ["salonRecord", "secondaryLearning"]) ||
      value.consents.salonRecord !== "granted" ||
      (value.consents.secondaryLearning !== "granted" &&
       value.consents.secondaryLearning !== "denied")) return null;
  const diagnosis = parseClientDiagnosis(value.diagnosis);
  if (!diagnosis || diagnosis.service === null) return null;
  return {
    clientRef: value.clientRef,
    diagnosis,
    secondaryLearningConsent: value.consents.secondaryLearning
  };
}

export function buildConsultationInput(
  clientRef: string,
  diagnosis: ClientDiagnosis,
  market: "IT" | "JO",
  secondaryLearningConsent: SecondaryLearningConsent
): CreateConsultationCaseInput {
  if (diagnosis.service === null) throw new Error("consultation_service_required");
  return {
    clientRef,
    serviceKey: diagnosis.service,
    schemaVersion: 2,
    market,
    diagnosisSnapshot: minimizeDiagnosis(diagnosis),
    salonRecordConsent: "granted",
    secondaryLearningConsent
  };
}
