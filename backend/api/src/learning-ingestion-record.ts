import { SERVICE_TYPES, type ServiceType } from "../../../src/domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import type { IngestionCaseRow, IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { mapIngestionConsent } from "./learning-ingestion-record-consent.js";
import { mapObservedOutcome } from "./learning-ingestion-record-outcome.js";
import { mapPlannedSnapshot } from "./learning-ingestion-record-plan.js";
import { mapActualWork } from "./learning-ingestion-record-work.js";
import { timestamp, readObject, readText } from "./learning-ingestion-record-values.js";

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
  const createdAt = timestamp(row.created_at);
  return {
    schemaVersion: 1,
    recordId: row.id,
    subjectRef: row.client_ref,
    service: serviceType,
    createdAt,
    consent: mapIngestionConsent(evidence, createdAt),
    diagnosisId: readText(planned.diagnosisId) ?? "",
    planned: mapPlannedSnapshot(row.planned_snapshot),
    actual: mapActualWork(row.actual_work),
    outcome: mapObservedOutcome(row.observed_result, evidence)
  };
}
