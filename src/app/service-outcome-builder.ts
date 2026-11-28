import type { ApplicationZone } from "../domain/application/application-plan.js";
import type { ServiceType } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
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

export const buildServiceOutcomeRecord = (draft: ServiceOutcomeDraft): ServiceOutcomeRecord => {
  const consent = (decision: ConsentDecision) => ({
    ...decision,
    policyVersion: "colorist-consent-v1"
  });
  return {
    schemaVersion: 1,
    recordId: draft.recordId,
    subjectRef: draft.subjectRef,
    service: draft.service,
    createdAt: draft.createdAt,
    consent: {
      serviceRecord: consent(draft.recordConsent),
      secondaryLearning: consent(draft.learningConsent),
      photography: {
        status: "denied",
        recordedAt: draft.createdAt,
        policyVersion: "colorist-consent-v1"
      }
    },
    diagnosisId: draft.diagnosisId,
    planned: {
      planId: draft.planId,
      planVersion: draft.planVersion,
      diagnosisId: draft.diagnosisId,
      sourceRuleIds: draft.sourceRuleIds.split(",").map((item) => item.trim()).filter(Boolean),
      zones: [...draft.selectedZones],
      summary: draft.planSummary
    },
    actual: {
      recordedAt: draft.createdAt,
      recordedBy: draft.recordedBy,
      zones: draft.selectedZones.map((zone, index) => ({
        zone,
        products: [{
          productCode: draft.zones[zone].productCode,
          amountGrams: Number(draft.zones[zone].amountGrams),
          purpose: "actual recorded use"
        }],
        developerLabel: draft.zones[zone].developerLabel || null,
        processingMinutes: draft.zones[zone].processingMinutes === ""
          ? null
          : Number(draft.zones[zone].processingMinutes),
        applicationOrder: index + 1,
        notes: ""
      })),
      deviationsFromPlan: draft.deviations.split("\n").map((item) => item.trim()).filter(Boolean)
    },
    outcome: {
      observedAt: draft.createdAt,
      zones: draft.selectedZones.map((zone) => ({
        zone,
        observedShade: draft.zones[zone].observedShade || null,
        observedLevel: draft.zones[zone].observedLevel === ""
          ? null
          : Number(draft.zones[zone].observedLevel),
        evenness: draft.zones[zone].evenness,
        conditionAfterService: draft.zones[zone].condition,
        notes: ""
      })),
      clientSatisfaction: draft.clientSatisfaction,
      professionalAssessment: draft.professionalAssessment,
      notes: "",
      photoReferences: []
    }
  };
};
