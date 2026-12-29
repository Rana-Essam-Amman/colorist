import type { CreateServiceCaseInput } from "../lib/api/client.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";

/**
 * Projects a validated service record into the API's persistence contract.
 * Free-text notes, diagnosis notes/details, plan summaries, deviations, and
 * observed shade descriptions are intentionally excluded from remote storage.
 */
export function toCreateServiceCaseInput(
  record: ServiceOutcomeRecord,
  diagnosis: ClientDiagnosis
): CreateServiceCaseInput {
  const { chemicalHistory, zones } = diagnosis;

  return {
    clientRef: record.subjectRef,
    serviceKey: record.service,
    schemaVersion: record.schemaVersion,
    diagnosis: {
      schemaVersion: diagnosis.schemaVersion,
      service: diagnosis.service,
      currentSwatchId: diagnosis.currentSwatchId,
      targetSwatchId: diagnosis.targetSwatchId,
      length: diagnosis.length,
      density: diagnosis.density,
      zones: Object.fromEntries(
        Object.entries(zones).map(([zone, profile]) => [zone, {
          naturalLevel: profile.naturalLevel,
          artificialLevel: profile.artificialLevel,
          shadeCode: profile.shadeCode && /^[0-9]{1,2}(?:[./-][0-9A-Za-z]{1,4})?$/.test(profile.shadeCode)
            ? profile.shadeCode
            : null,
          greyPercent: profile.greyPercent,
          porosity: profile.porosity,
          condition: profile.condition,
          ...(profile.pigmentObservation ? {
            pigmentObservation: {
              dominantFamily: profile.pigmentObservation.dominantFamily,
              intensity: profile.pigmentObservation.intensity
            }
          } : {}),
          resistantOrCoarse: profile.resistantOrCoarse
        }])
      ),
      chemicalHistory: {
        completeness: chemicalHistory.completeness,
        entries: chemicalHistory.entries.map((entry) => ({
          treatment: entry.treatment,
          occurredAt: entry.occurredAt
        }))
      },
      strandTest: diagnosis.strandTest,
      allergyAlertTest: {
        status: diagnosis.allergyAlertTest.status,
        performedAt: diagnosis.allergyAlertTest.performedAt,
        observationCompletedAt: diagnosis.allergyAlertTest.observationCompletedAt,
        testedProductRef: diagnosis.allergyAlertTest.testedProductRef,
        instructionSourceRef: diagnosis.allergyAlertTest.instructionSourceRef,
        instructionsFollowed: diagnosis.allergyAlertTest.instructionsFollowed
      },
      scalpAssessment: diagnosis.scalpAssessment,
      assessmentLighting: diagnosis.assessmentLighting
    },
    plannedSnapshot: {
      planId: record.planned.planId,
      planVersion: record.planned.planVersion,
      diagnosisId: record.planned.diagnosisId,
      sourceRuleIds: [...record.planned.sourceRuleIds],
      zones: [...record.planned.zones]
    },
    actualWork: {
      recordedAt: record.actual.recordedAt,
      recordedBy: record.actual.recordedBy,
      zones: record.actual.zones.map((zone) => ({
        zone: zone.zone,
        products: zone.products.map((product) => ({
          productCode: product.productCode,
          amountGrams: product.amountGrams,
          purpose: product.purpose
        })),
        developerLabel: zone.developerLabel,
        processingMinutes: zone.processingMinutes,
        applicationOrder: zone.applicationOrder
      }))
    },
    observedResult: {
      observedAt: record.outcome?.observedAt ?? record.createdAt,
      zones: (record.outcome?.zones ?? []).map((zone) => ({
        zone: zone.zone,
        observedLevel: zone.observedLevel,
        evenness: zone.evenness,
        conditionAfterService: zone.conditionAfterService
      })),
      clientSatisfaction: record.outcome?.clientSatisfaction ?? "notRecorded",
      professionalAssessment: record.outcome?.professionalAssessment ?? "notAssessed"
    },
    consents: [
      { scope: "salon_record", decision: "granted" },
      {
        scope: "secondary_learning",
        decision: record.consent.secondaryLearning.status === "granted" ? "granted" : "denied"
      },
      { scope: "photography", decision: "denied" }
    ]
  };
}
