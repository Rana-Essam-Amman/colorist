import type { ApplicationZone } from "../application/application-plan.js";
import type { ServiceType } from "../diagnosis/client-diagnosis.js";

/**
 * A service record is an append-only account of one salon service.
 * It deliberately stores a pseudonymous subject reference, not client identity.
 * Planned work and actual work are distinct immutable snapshots.
 */

export interface ConsentGrant {
  readonly status: "granted" | "denied" | "revoked";
  readonly recordedAt: string;
  readonly policyVersion: string;
}

export interface ServiceOutcomeConsent {
  /** Permission to retain this service record in the salon's own case history. */
  readonly serviceRecord: ConsentGrant;
  /** Separate permission for de-identified secondary product-improvement analytics. */
  readonly secondaryLearning: ConsentGrant;
  /** Separate permission to retain service photographs. */
  readonly photography: ConsentGrant;
}

export interface PlannedServiceSnapshot {
  readonly planId: string;
  readonly planVersion: string;
  readonly diagnosisId: string;
  readonly sourceRuleIds: readonly string[];
  readonly zones: readonly ApplicationZone[];
  readonly summary: string;
}

export interface ActualProductUse {
  readonly productCode: string;
  readonly amountGrams: number;
  readonly purpose: string;
}

export interface ActualZoneWork {
  readonly zone: ApplicationZone;
  readonly products: readonly ActualProductUse[];
  readonly developerLabel: string | null;
  readonly processingMinutes: number | null;
  readonly applicationOrder: number;
  readonly notes: string;
}

export interface ActualServiceSnapshot {
  readonly recordedAt: string;
  readonly recordedBy: string;
  readonly zones: readonly ActualZoneWork[];
  readonly deviationsFromPlan: readonly string[];
}

export interface ObservedZoneResult {
  readonly zone: ApplicationZone;
  /** Free-text observation or a future chart-linked swatch ID; never inferred. */
  readonly observedShade: string | null;
  readonly observedLevel: number | null;
  readonly evenness: "even" | "slightlyUneven" | "uneven" | "notAssessed";
  readonly conditionAfterService: "unchanged" | "improved" | "dry" | "damaged" | "notAssessed";
  readonly notes: string;
}

export interface ServiceOutcomeObservation {
  readonly observedAt: string;
  readonly zones: readonly ObservedZoneResult[];
  readonly clientSatisfaction: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded";
  readonly professionalAssessment: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
  readonly notes: string;
  /** Opaque storage references only. Actual image bytes/URLs do not belong in this domain record. */
  readonly photoReferences: readonly string[];
}

export interface ServiceOutcomeRecord {
  readonly schemaVersion: 1;
  readonly recordId: string;
  readonly subjectRef: string;
  readonly service: ServiceType;
  readonly createdAt: string;
  readonly consent: ServiceOutcomeConsent;
  readonly diagnosisId: string;
  readonly planned: PlannedServiceSnapshot;
  readonly actual: ActualServiceSnapshot;
  readonly outcome: ServiceOutcomeObservation | null;
}

export type OutcomeIssueCode =
  | "record_identity_missing"
  | "subject_reference_missing"
  | "service_record_consent_required"
  | "consent_metadata_missing"
  | "plan_identity_missing"
  | "plan_diagnosis_mismatch"
  | "actual_work_missing"
  | "actual_recording_metadata_missing"
  | "actual_application_order_duplicate"
  | "actual_zone_products_missing"
  | "actual_processing_duration_invalid"
  | "actual_zone_duplicate"
  | "actual_product_invalid"
  | "actual_application_order_invalid"
  | "outcome_observation_missing"
  | "outcome_timestamp_invalid"
  | "outcome_zone_duplicate"
  | "outcome_zone_not_worked"
  | "outcome_level_invalid"
  | "photo_consent_required"
  | "photo_reference_missing";

export interface OutcomeIssue {
  readonly code: OutcomeIssueCode;
  readonly path: string;
  readonly message: string;
}

export interface ServiceOutcomeAssessment {
  readonly status: "invalid" | "recordable" | "recordable_without_learning_consent" | "recordable_without_learning_assessment" | "recordable_without_learning_provenance";
  readonly issues: readonly OutcomeIssue[];
  readonly eligibleForSecondaryLearning: boolean;
  readonly formulaGenerationAllowed: false;
  readonly chemicalExecutionAllowed: false;
}

