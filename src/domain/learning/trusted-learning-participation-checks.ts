import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import type {
  LearningEligibilityReason,
  TrustedLearningAuthorization
} from "./trusted-learning-eligibility-types.js";

const hasText = (value: string | null): boolean =>
  value !== null && value.trim().length > 0;

const timestamp = (value: string | null): number | null => {
  if (value === null || value.trim().length === 0) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const beforeOrAt = (value: string | null, caseCreatedAt: number): boolean => {
  const parsed = timestamp(value);
  return parsed !== null && parsed <= caseCreatedAt;
};

export const collectParticipationReasons = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningEligibilityReason[] => {
  const reasons: LearningEligibilityReason[] = [];
  const caseCreatedAt = timestamp(record.createdAt);
  const participation = authorization.salonParticipation;

  if (participation.decision !== "granted") reasons.push("salon_participation_not_granted");
  else if (caseCreatedAt === null || !beforeOrAt(participation.decidedAt, caseCreatedAt)) {
    reasons.push("salon_participation_after_case");
  }
  if (!hasText(participation.version)) reasons.push("salon_agreement_version_missing");

  for (const [scope, consent] of Object.entries(authorization.clientConsent)) {
    if (consent.decision !== "granted") {
      reasons.push(scope === "salonRecord"
        ? "client_salon_record_consent_not_granted"
        : "client_learning_consent_not_granted");
    } else if (caseCreatedAt === null || !beforeOrAt(consent.decidedAt, caseCreatedAt)) {
      reasons.push("client_consent_after_case");
    }
    if (!hasText(consent.version)) reasons.push("client_consent_policy_missing");
  }
  return reasons;
};
