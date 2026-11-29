import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import { assessServiceOutcome } from "../outcomes/service-outcome.js";
import type { StartingLevelBand } from "./descriptive-learning-engine.js";

export type AuthorizationDecision = "granted" | "denied" | "revoked" | "missing";
export type GovernanceStatus = "approved" | "blocked" | "unreviewed";

interface VersionedDecision {
  readonly decision: AuthorizationDecision;
  readonly version: string | null;
  readonly decidedAt: string | null;
}

interface VersionedApproval {
  readonly status: GovernanceStatus;
  readonly version: string | null;
  readonly approvedAt: string | null;
}

export interface TrustedLearningAuthorization {
  /** Latest server-read salon agreement event, never browser supplied. */
  readonly salonParticipation: VersionedDecision;
  /** Latest server-read consent events for this exact case and purpose. */
  readonly clientConsent: {
    readonly salonRecord: VersionedDecision;
    readonly secondaryLearning: VersionedDecision;
  };
  /** Independently reviewed country/transfer eligibility. */
  readonly jurisdiction: VersionedApproval & {
    readonly jurisdictionCode: string | null;
  };
  /** Employment/staff transparency governance decision. */
  readonly staffGovernance: VersionedApproval;
  /** Exact catalog/rule dataset version and its review status. */
  readonly catalog: VersionedApproval & {
    readonly catalogVersion: string | null;
  };
  /** Independent professional quality review of this outcome. */
  readonly quality: {
    readonly status: GovernanceStatus;
    readonly reviewedAt: string | null;
  };
  /** Derived from the stored diagnosis by trusted server code. */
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

const hasText = (value: string | null): value is string =>
  value !== null && value.trim().length > 0;

const timestamp = (value: string | null): number | null => {
  if (!hasText(value)) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const beforeOrAt = (value: string | null, caseCreatedAt: number): boolean => {
  const parsed = timestamp(value);
  return parsed !== null && parsed <= caseCreatedAt;
};

const addReason = (
  reasons: LearningEligibilityReason[],
  reason: LearningEligibilityReason
): void => {
  if (!reasons.includes(reason)) reasons.push(reason);
};

/**
 * Evaluates the full authorization envelope for one case. Every authorization
 * value must be loaded by the trusted server from its authoritative records;
 * this module is a pure policy evaluator, not an authorization source.
 *
 * A later salon/client opt-in never backfills an older case. Any current denial
 * or revocation excludes it immediately. Photography is excluded from the
 * initial global-learning dataset regardless of photography consent.
 */
export const assessTrustedLearningEligibility = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningEligibilityAssessment => {
  const reasons: LearningEligibilityReason[] = [];
  const caseCreatedAt = timestamp(record.createdAt);
  const observedAt = timestamp(record.outcome?.observedAt ?? null);

  if (authorization.salonParticipation.decision !== "granted") {
    addReason(reasons, "salon_participation_not_granted");
  } else if (caseCreatedAt === null ||
      !beforeOrAt(authorization.salonParticipation.decidedAt, caseCreatedAt)) {
    addReason(reasons, "salon_participation_after_case");
  }
  if (!hasText(authorization.salonParticipation.version)) {
    addReason(reasons, "salon_agreement_version_missing");
  }

  for (const [scope, consent] of Object.entries(authorization.clientConsent)) {
    if (consent.decision !== "granted") {
      addReason(
        reasons,
        scope === "salonRecord"
          ? "client_salon_record_consent_not_granted"
          : "client_learning_consent_not_granted"
      );
    } else if (caseCreatedAt === null || !beforeOrAt(consent.decidedAt, caseCreatedAt)) {
      addReason(reasons, "client_consent_after_case");
    }
    if (!hasText(consent.version)) addReason(reasons, "client_consent_policy_missing");
  }

  if (authorization.jurisdiction.status !== "approved") {
    addReason(reasons, "jurisdiction_not_approved");
  }
  if (!/^[A-Z]{2}$/.test(authorization.jurisdiction.jurisdictionCode ?? "") ||
      !hasText(authorization.jurisdiction.version)) {
    addReason(reasons, "jurisdiction_metadata_missing");
  }
  if (caseCreatedAt === null ||
      !beforeOrAt(authorization.jurisdiction.approvedAt, caseCreatedAt)) {
    addReason(reasons, "jurisdiction_approval_after_case");
  }

  if (authorization.staffGovernance.status !== "approved") {
    addReason(reasons, "staff_governance_not_approved");
  }
  if (!hasText(authorization.staffGovernance.version)) {
    addReason(reasons, "staff_governance_metadata_missing");
  }
  if (caseCreatedAt === null ||
      !beforeOrAt(authorization.staffGovernance.approvedAt, caseCreatedAt)) {
    addReason(reasons, "staff_governance_approval_after_case");
  }

  if (authorization.catalog.status !== "approved") {
    addReason(reasons, "catalog_not_approved");
  }
  if (!hasText(authorization.catalog.catalogVersion) ||
      !hasText(authorization.catalog.version)) {
    addReason(reasons, "catalog_metadata_missing");
  }
  if (caseCreatedAt === null ||
      !beforeOrAt(authorization.catalog.approvedAt, caseCreatedAt)) {
    addReason(reasons, "catalog_approval_after_case");
  }

  if (authorization.quality.status !== "approved") {
    addReason(reasons, "quality_not_approved");
  }
  const qualityReviewedAt = timestamp(authorization.quality.reviewedAt);
  if (qualityReviewedAt === null || observedAt === null) {
    addReason(reasons, "quality_review_metadata_missing");
  } else if (qualityReviewedAt < observedAt) {
    addReason(reasons, "quality_review_before_outcome");
  }

  if (record.outcome?.photoReferences.length) {
    addReason(reasons, "photography_excluded");
  }

  const trustedConsentRecord: ServiceOutcomeRecord = {
    ...record,
    consent: {
      ...record.consent,
      serviceRecord: {
        status: authorization.clientConsent.salonRecord.decision === "granted" ? "granted" : "revoked",
        recordedAt: authorization.clientConsent.salonRecord.decidedAt ?? "",
        policyVersion: authorization.clientConsent.salonRecord.version ?? ""
      },
      secondaryLearning: {
        status: authorization.clientConsent.secondaryLearning.decision === "granted" ? "granted" : "revoked",
        recordedAt: authorization.clientConsent.secondaryLearning.decidedAt ?? "",
        policyVersion: authorization.clientConsent.secondaryLearning.version ?? ""
      }
    }
  };
  if (!assessServiceOutcome(trustedConsentRecord).eligibleForSecondaryLearning) {
    addReason(reasons, "invalid_service_outcome");
  }

  const jurisdictionCode = authorization.jurisdiction.jurisdictionCode;
  const catalogVersion = authorization.catalog.catalogVersion;
  if (reasons.length > 0 || !hasText(jurisdictionCode) || !hasText(catalogVersion)) {
    return { status: "excluded", reasons };
  }

  return {
    status: "eligible",
    reasons: [],
    jurisdictionCode,
    catalogVersion,
    startingLevelBand: authorization.startingLevelBand
  };
};
