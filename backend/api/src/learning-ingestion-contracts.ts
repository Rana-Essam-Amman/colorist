import type { LearningContribution } from "../../../src/domain/learning/descriptive-learning-engine.js";
import type { ServiceType } from "../../../src/domain/diagnosis/client-diagnosis.js";

export interface IngestionCaseRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  service_key: string;
  schema_version: number;
  catalog_version: string | null;
  created_at: Date | string;
  diagnosis: Record<string, unknown>;
  planned_snapshot: Record<string, unknown>;
  actual_work: Record<string, unknown>;
  observed_result: Record<string, unknown>;
}

export interface IngestionEvidenceRow {
  salon_record_decision: "granted" | "denied" | "revoked" | null;
  salon_record_policy_version: string | null;
  salon_record_decided_at: Date | string | null;
  secondary_learning_decision: "granted" | "denied" | "revoked" | null;
  secondary_learning_policy_version: string | null;
  secondary_learning_decided_at: Date | string | null;
  participation_decision: "granted" | "denied" | "revoked" | null;
  participation_agreement_version: string | null;
  participation_decided_at: Date | string | null;
  jurisdiction_code: string | null;
  jurisdiction_declared_at: Date | string | null;
  jurisdiction_approval_decision: "approved" | "suspended" | "revoked" | null;
  jurisdiction_approval_version: string | null;
  jurisdiction_approval_effective_at: Date | string | null;
  jurisdiction_approval_recorded_at: Date | string | null;
  staff_governance_decision: "approved" | "blocked" | null;
  staff_governance_policy_version: string | null;
  staff_governance_effective_at: Date | string | null;
  staff_governance_recorded_at: Date | string | null;
  catalog_approval_decision: "approved" | "blocked" | null;
  catalog_approval_version: string | null;
  catalog_approval_effective_at: Date | string | null;
  catalog_approval_recorded_at: Date | string | null;
  quality_review_decision: "approved" | "blocked" | null;
  quality_review_version: string | null;
  quality_reviewed_at: Date | string | null;
  has_photo_references: boolean;
}

export type IngestionCandidatePayload = Pick<
  LearningContribution,
  "jurisdictionCode" | "catalogVersion" | "startingLevelBand" |
  "observedMonth" | "targetResult" | "evenness"
> & { readonly serviceKey: ServiceType };

export type LearningIngestionResult =
  | "accepted" | "withheld" | "awaiting_review" | "replayed_accepted" | "replayed_withheld"
  | "replayed_withdrawn" | "already_processed" | "conflict" | "not_found";
