import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import { assessServiceOutcome } from "../outcomes/service-outcome.js";
import type {
  LearningEligibilityReason,
  TrustedLearningAuthorization
} from "./trusted-learning-eligibility-types.js";

export const collectQualityReasons = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningEligibilityReason[] => {
  const reasons: LearningEligibilityReason[] = [];
  const observedAt = record.outcome?.observedAt ?? null;
  const reviewedAt = authorization.quality.reviewedAt;
  const observedTime = observedAt === null ? Number.NaN : Date.parse(observedAt);
  const reviewedTime = reviewedAt === null ? Number.NaN : Date.parse(reviewedAt);

  if (authorization.quality.status !== "approved") reasons.push("quality_not_approved");
  if (!Number.isFinite(observedTime) || !Number.isFinite(reviewedTime)) {
    reasons.push("quality_review_metadata_missing");
  } else if (reviewedTime < observedTime) {
    reasons.push("quality_review_before_outcome");
  }

  if (record.outcome?.photoReferences.length) reasons.push("photography_excluded");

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
    reasons.push("invalid_service_outcome");
  }
  return reasons;
};
