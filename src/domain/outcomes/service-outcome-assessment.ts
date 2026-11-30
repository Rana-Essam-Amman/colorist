import type { ApplicationZone } from "../application/application-plan.js";
import type {
  OutcomeIssue,
  OutcomeIssueCode,
  ServiceOutcomeAssessment,
  ServiceOutcomeRecord
} from "./service-outcome-types.js";

const addIssue = (issues: OutcomeIssue[], code: OutcomeIssueCode, path: string, message: string): void => {
  issues.push({ code, path, message });
};

const hasText = (value: string): boolean => value.trim().length > 0;
const validTimestamp = (value: string): boolean => {
  if (!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?(?:Z|[+-]\\d{2}:\\d{2})$/.test(value)) return false;
  const date = value.slice(0, 10);
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date &&
    Number.isFinite(Date.parse(value));
};

export const assessServiceOutcome = (record: ServiceOutcomeRecord): ServiceOutcomeAssessment => {
  const issues: OutcomeIssue[] = [];

  if (!hasText(record.recordId) || !validTimestamp(record.createdAt)) {
    addIssue(issues, "record_identity_missing", "recordId/createdAt", "A record ID and valid creation timestamp are required.");
  }
  if (!hasText(record.subjectRef)) {
    addIssue(issues, "subject_reference_missing", "subjectRef", "Use a stable pseudonymous subject reference; do not put client names or contact details here.");
  }
  if (record.consent.serviceRecord.status !== "granted") {
    addIssue(issues, "service_record_consent_required", "consent.serviceRecord", "Explicit permission to retain the service record is required.");
  }

  for (const [key, grant] of Object.entries(record.consent)) {
    if (!hasText(grant.recordedAt) || !validTimestamp(grant.recordedAt) || !hasText(grant.policyVersion)) {
      addIssue(issues, "consent_metadata_missing", `consent.${key}`, "Every consent decision must retain its timestamp and policy version.");
    }
  }

  if (!hasText(record.diagnosisId) || !hasText(record.planned.planId) || !hasText(record.planned.planVersion)) {
    addIssue(issues, "plan_identity_missing", "planned", "Link the outcome to a specific diagnosis and versioned plan.");
  }
  if (record.planned.diagnosisId !== record.diagnosisId) {
    addIssue(issues, "plan_diagnosis_mismatch", "planned.diagnosisId", "The planned snapshot must reference this exact diagnosis.");
  }
  if (record.actual.zones.length === 0) {
    addIssue(issues, "actual_work_missing", "actual.zones", "Record what was actually performed, independently of the planned work.");
  }
  if (!validTimestamp(record.actual.recordedAt) || !hasText(record.actual.recordedBy)) {
    addIssue(issues, "actual_recording_metadata_missing", "actual.recordedAt/recordedBy", "Record a valid execution timestamp and pseudonymous staff reference.");
  }
  const workedZones = new Set<ApplicationZone>();
  const applicationOrders = new Set<number>();
  for (const [index, zoneWork] of record.actual.zones.entries()) {
    if (workedZones.has(zoneWork.zone)) {
      addIssue(issues, "actual_zone_duplicate", `actual.zones.${index}.zone`, "Record each worked zone once per actual-work snapshot.");
    }
    workedZones.add(zoneWork.zone);
    if (!Number.isInteger(zoneWork.applicationOrder) || zoneWork.applicationOrder < 1) {
      addIssue(issues, "actual_application_order_invalid", `actual.zones.${index}.applicationOrder`, "Actual application order must be a positive integer.");
    } else if (applicationOrders.has(zoneWork.applicationOrder)) {
      addIssue(issues, "actual_application_order_duplicate", `actual.zones.${index}.applicationOrder`, "Actual application order values must be unique.");
    }
    applicationOrders.add(zoneWork.applicationOrder);
    if (zoneWork.products.length === 0) {
      addIssue(issues, "actual_zone_products_missing", `actual.zones.${index}.products`, "Record at least one product actually used in this zone.");
    }
    if (zoneWork.processingMinutes !== null &&
        (!Number.isInteger(zoneWork.processingMinutes) || zoneWork.processingMinutes <= 0)) {
      addIssue(issues, "actual_processing_duration_invalid", `actual.zones.${index}.processingMinutes`, "Processing duration must be a positive whole number of minutes or left unrecorded.");
    }
    for (const [productIndex, product] of zoneWork.products.entries()) {
      if (!hasText(product.productCode) || !Number.isFinite(product.amountGrams) || product.amountGrams <= 0) {
        addIssue(issues, "actual_product_invalid", `actual.zones.${index}.products.${productIndex}`, "Actual product use requires a product code and positive measured grams.");
      }
    }
  }

  if (record.outcome !== null) {
    if (!validTimestamp(record.outcome.observedAt)) {
      addIssue(issues, "outcome_timestamp_invalid", "outcome.observedAt", "Record a valid timestamp for the observed result.");
    }
    if (record.outcome.zones.length === 0) {
      addIssue(issues, "outcome_observation_missing", "outcome.zones", "Record an observed result for at least one treated zone.");
    }
    const observedZones = new Set<ApplicationZone>();
    for (const [index, observed] of record.outcome.zones.entries()) {
      if (observedZones.has(observed.zone)) {
        addIssue(issues, "outcome_zone_duplicate", `outcome.zones.${index}.zone`, "Record each observed zone once.");
      }
      observedZones.add(observed.zone);
      if (!workedZones.has(observed.zone)) {
        addIssue(issues, "outcome_zone_not_worked", `outcome.zones.${index}.zone`, "An observed result must refer to a zone recorded in actual work.");
      }
      if (observed.observedLevel !== null &&
          (!Number.isFinite(observed.observedLevel) || observed.observedLevel < 1 || observed.observedLevel > 10)) {
        addIssue(issues, "outcome_level_invalid", `outcome.zones.${index}.observedLevel`, "Observed level must be between 1 and 10 or left unrecorded.");
      }
    }
    if (record.outcome.photoReferences.length > 0 && record.consent.photography.status !== "granted") {
      addIssue(issues, "photo_consent_required", "outcome.photoReferences", "Photo retention requires separate explicit photography consent.");
    }
    if (record.outcome.photoReferences.some((reference) => !hasText(reference))) {
      addIssue(issues, "photo_reference_missing", "outcome.photoReferences", "Photo references must be non-empty opaque storage identifiers.");
    }
  }

  const invalid = issues.length > 0;
  const eligibleForSecondaryLearning =
    !invalid &&
    record.consent.serviceRecord.status === "granted" &&
    record.consent.secondaryLearning.status === "granted" &&
    record.outcome !== null &&
    record.outcome.professionalAssessment !== "notAssessed" &&
    record.planned.sourceRuleIds.length > 0 &&
    record.planned.sourceRuleIds.every(hasText);

  return {
    status: invalid
      ? "invalid"
      : eligibleForSecondaryLearning
        ? "recordable"
        : record.consent.secondaryLearning.status !== "granted"
          ? "recordable_without_learning_consent"
          : record.outcome === null || record.outcome.professionalAssessment === "notAssessed"
            ? "recordable_without_learning_assessment"
            : "recordable_without_learning_provenance",
    issues,
    eligibleForSecondaryLearning,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
};

