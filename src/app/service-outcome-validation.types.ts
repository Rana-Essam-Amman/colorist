import type { ApplicationZone } from "../domain/application/application-plan.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeAssessment, ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import type { ConsentDecision, ZoneDraftMap } from "./ServiceOutcomeSections.js";

export type ServiceOutcomeValidationInput = {
  diagnosis: ClientDiagnosis;
  diagnosisId: string;
  clientRef: string;
  recordedBy: string;
  planId: string;
  planVersion: string;
  sourceRuleIds: string;
  planSummary: string;
  selectedZones: ApplicationZone[];
  zones: ZoneDraftMap;
  deviations: string;
  professionalAssessment: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
  clientSatisfaction: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded";
  recordConsent: ConsentDecision | null;
  learningConsent: ConsentDecision | null;
};

export type ServiceOutcomeValidationResult =
  | { error: string }
  | { error: null; assessment: ServiceOutcomeAssessment; record: ServiceOutcomeRecord | null };
