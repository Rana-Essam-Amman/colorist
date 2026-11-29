import { SERVICE_TYPES, type ServiceType } from "../../../src/domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import type {
  IngestionCaseRow, IngestionEvidenceRow
} from "./learning-ingestion-contracts.js";
import {
  mapActualZoneWork, mapObservedZoneResult, mapStringList, mapZoneList,
  readObject, readText
} from "./learning-ingestion-record-zones.js";

function timestamp(value: Date | string | null): string {
  if (value === null) return "";
  return value instanceof Date ? value.toISOString() : value;
}

function consent(
  decision: "granted" | "denied" | "revoked" | null,
  decidedAt: Date | string | null,
  version: string | null
): ServiceOutcomeRecord["consent"]["serviceRecord"] {
  return {
    status: decision ?? "revoked",
    recordedAt: timestamp(decidedAt),
    policyVersion: version ?? ""
  };
}

function service(value: string): ServiceType | null {
  return (SERVICE_TYPES as readonly string[]).includes(value)
    ? value as ServiceType
    : null;
}

export function mapIngestionCaseRecord(
  row: IngestionCaseRow,
  evidence: IngestionEvidenceRow
): ServiceOutcomeRecord | null {
  const serviceType = service(row.service_key);
  if (!serviceType || row.schema_version !== 1) return null;
  const planned = readObject(row.planned_snapshot) ?? {};
  const actual = readObject(row.actual_work) ?? {};
  const observed = readObject(row.observed_result) ?? {};
  const createdAt = timestamp(row.created_at);
  const actualInput = Array.isArray(actual.zones) ? actual.zones : [];
  const outcomeInput = Array.isArray(observed.zones) ? observed.zones : [];
  const actualZones = actualInput.map(mapActualZoneWork);
  const outcomeZones = outcomeInput.map(mapObservedZoneResult);
  const outcomeAt = readText(observed.observedAt);

  return {
    schemaVersion: 1,
    recordId: row.id,
    subjectRef: row.client_ref,
    service: serviceType,
    createdAt,
    consent: {
      serviceRecord: consent(
        evidence.salon_record_decision,
        evidence.salon_record_decided_at,
        evidence.salon_record_policy_version
      ),
      secondaryLearning: consent(
        evidence.secondary_learning_decision,
        evidence.secondary_learning_decided_at,
        evidence.secondary_learning_policy_version
      ),
      photography: {
        status: "denied",
        recordedAt: createdAt,
        policyVersion: "not_collected"
      }
    },
    diagnosisId: readText(planned.diagnosisId) ?? "",
    planned: {
      planId: readText(planned.planId) ?? "",
      planVersion: readText(planned.planVersion) ?? "",
      diagnosisId: readText(planned.diagnosisId) ?? "",
      sourceRuleIds: mapStringList(planned.sourceRuleIds),
      zones: mapZoneList(planned.zones),
      summary: ""
    },
    actual: {
      recordedAt: readText(actual.recordedAt) ?? "",
      recordedBy: readText(actual.recordedBy) ?? "",
      zones: actualZones.some((item) => item === null)
        ? [] : actualZones.filter((item) => item !== null),
      deviationsFromPlan: []
    },
    outcome: outcomeAt === null ? null : {
      observedAt: outcomeAt,
      zones: outcomeZones.some((item) => item === null)
        ? [] : outcomeZones.filter((item) => item !== null),
      clientSatisfaction: [
        "satisfied", "partiallySatisfied", "unsatisfied", "notRecorded"
      ].includes(String(observed.clientSatisfaction))
        ? observed.clientSatisfaction as NonNullable<ServiceOutcomeRecord["outcome"]>["clientSatisfaction"]
        : "notRecorded",
      professionalAssessment: [
        "metTarget", "partiallyMetTarget", "missedTarget", "notAssessed"
      ].includes(String(observed.professionalAssessment))
        ? observed.professionalAssessment as NonNullable<ServiceOutcomeRecord["outcome"]>["professionalAssessment"]
        : "notAssessed",
      notes: "",
      photoReferences: evidence.has_photo_references ? ["withheld"] : []
    }
  };
}
