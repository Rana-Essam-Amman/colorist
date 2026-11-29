import type { StartingLevelBand } from "./descriptive-learning-engine.js";

export type AuthorizationDecision = "granted" | "denied" | "revoked" | "missing";
export type GovernanceStatus = "approved" | "blocked" | "unreviewed";

export interface VersionedDecision {
  readonly decision: AuthorizationDecision;
  readonly version: string | null;
  readonly decidedAt: string | null;
}

export interface VersionedApproval {
  readonly status: GovernanceStatus;
  readonly version: string | null;
  readonly approvedAt: string | null;
}

export interface TrustedLearningAuthorization {
  readonly salonParticipation: VersionedDecision;
  readonly clientConsent: {
    readonly salonRecord: VersionedDecision;
    readonly secondaryLearning: VersionedDecision;
  };
  readonly jurisdiction: VersionedApproval & { readonly jurisdictionCode: string | null };
  readonly staffGovernance: VersionedApproval;
  readonly catalog: VersionedApproval & { readonly catalogVersion: string | null };
  readonly quality: { readonly status: GovernanceStatus; readonly reviewedAt: string | null };
  readonly startingLevelBand: StartingLevelBand;
}

export type LearningEligibilityReason =
  | "salon_participation_not_granted"
  | "salon_participation_after_case"
  | "salon_agreement_version_missing"
  | "client_salon_record_consent_not_granted"
  | "client_learning_consent_not_granted"
  | "client_consent_after_case"
  | "client_consent_policy_missing"
  | "jurisdiction_not_approved"
  | "jurisdiction_metadata_missing"
  | "jurisdiction_approval_after_case"
  | "staff_governance_not_approved"
  | "staff_governance_metadata_missing"
  | "staff_governance_approval_after_case"
  | "catalog_not_approved"
  | "catalog_metadata_missing"
  | "catalog_approval_after_case"
  | "quality_not_approved"
  | "quality_review_metadata_missing"
  | "quality_review_before_outcome"
  | "invalid_service_outcome"
  | "photography_excluded";

export type LearningEligibilityAssessment =
  | {
      readonly status: "eligible";
      readonly reasons: readonly [];
      readonly jurisdictionCode: string;
      readonly catalogVersion: string;
      readonly startingLevelBand: StartingLevelBand;
    }
  | {
      readonly status: "excluded";
      readonly reasons: readonly LearningEligibilityReason[];
    };
