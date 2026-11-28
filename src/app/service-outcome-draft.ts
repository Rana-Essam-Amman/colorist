import type { ApplicationZone } from "../domain/application/application-plan.js";
import type { ServiceType } from "../domain/diagnosis/client-diagnosis.js";
import type { ConsentDecision, ZoneDraftMap } from "./ServiceOutcomeSections.js";

export interface ServiceOutcomeDraft {
  readonly recordId: string;
  readonly createdAt: string;
  readonly service: ServiceType;
  readonly subjectRef: string;
  readonly recordedBy: string;
  readonly diagnosisId: string;
  readonly planId: string;
  readonly planVersion: string;
  readonly sourceRuleIds: string;
  readonly planSummary: string;
  readonly selectedZones: readonly ApplicationZone[];
  readonly zones: ZoneDraftMap;
  readonly deviations: string;
  readonly professionalAssessment: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
  readonly clientSatisfaction: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded";
  readonly recordConsent: ConsentDecision;
  readonly learningConsent: ConsentDecision;
}
