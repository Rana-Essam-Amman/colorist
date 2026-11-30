import { isOpaqueClientReference } from "../domain/clients/client-reference.js";
import { assessDiagnosis, type ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import {
  assessServiceOutcome,
  type ServiceOutcomeAssessment,
  type ServiceOutcomeRecord
} from "../domain/outcomes/service-outcome.js";
import { buildServiceOutcomeRecord } from "./service-outcome-builder.js";
import type { ConsentDecision, ZoneDraftMap } from "./ServiceOutcomeSections.js";
import type { ApplicationZone } from "../domain/application/application-plan.js";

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

export function validateServiceOutcomeDraft(
  input: ServiceOutcomeValidationInput
): ServiceOutcomeValidationResult {
  const diagnosisAssessment = assessDiagnosis(input.diagnosis);
  if (input.diagnosis.service === null || diagnosisAssessment.status !== "ready_for_professional_review") {
    return { error: "أكملي التشخيص المهني أولاً؛ لا يمكن ربط نتيجة الخدمة بتشخيص غير مكتمل أو موقوف." };
  }
  if (input.recordConsent === null || input.learningConsent === null) {
    return { error: "اختاري نعم أو لا لكل نوع موافقة قبل فحص السجل." };
  }
  const sourceReferences = input.sourceRuleIds.split(",").map((item) => item.trim()).filter(Boolean);
  const technicalLabelPattern = /^[A-Za-z0-9 ._:/+-]{1,80}$/;
  const validZoneCodes = input.selectedZones.every((zone) => {
    const draft = input.zones[zone];
    const productCode = draft.productCode.trim();
    const developerLabel = draft.developerLabel.trim();
    return technicalLabelPattern.test(productCode) && /\\d/.test(productCode) &&
      (!developerLabel || (technicalLabelPattern.test(developerLabel) && /\\d/.test(developerLabel)));
  });
  if (!isOpaqueClientReference(input.clientRef) || !isOpaqueClientReference(input.recordedBy) ||
      !isOpaqueClientReference(input.planId) || !/^[A-Za-z0-9._:-]{1,64}$/.test(input.planVersion) ||
      sourceReferences.some((reference) => !isOpaqueClientReference(reference)) || !validZoneCodes) {
    return {
      error: "استخدمي مراجع مستعارة صحيحة للزبونة والموظفة والخطة؛ وإذا أضفت مراجع قواعد فيجب أن تكون حقيقية وموثقة. لا تكتبي أسماء أو بيانات تعريفية."
    };
  }
  const record = buildServiceOutcomeRecord({
    recordId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    service: input.diagnosis.service,
    subjectRef: input.clientRef,
    recordedBy: input.recordedBy,
    diagnosisId: input.diagnosisId,
    planId: input.planId,
    planVersion: input.planVersion,
    sourceRuleIds: input.sourceRuleIds,
    planSummary: input.planSummary,
    selectedZones: input.selectedZones,
    zones: input.zones,
    deviations: input.deviations,
    professionalAssessment: input.professionalAssessment,
    clientSatisfaction: input.clientSatisfaction,
    recordConsent: input.recordConsent,
    learningConsent: input.learningConsent
  });
  const assessment = assessServiceOutcome(record);
  return { error: null, assessment, record: assessment.status === "invalid" ? null : record };
}
