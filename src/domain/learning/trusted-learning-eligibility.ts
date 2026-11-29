import type { ServiceOutcomeRecord } from "../outcomes/service-outcome.js";
import {
  collectGovernanceReasons
} from "./trusted-learning-governance-checks.js";
import {
  collectParticipationReasons
} from "./trusted-learning-participation-checks.js";
import {
  collectQualityReasons
} from "./trusted-learning-quality-checks.js";
import type {
  LearningEligibilityAssessment,
  LearningEligibilityReason,
  TrustedLearningAuthorization
} from "./trusted-learning-eligibility-types.js";

export type {
  LearningEligibilityAssessment,
  LearningEligibilityReason,
  TrustedLearningAuthorization
} from "./trusted-learning-eligibility-types.js";

/**
 * Evaluates server-sourced salon, client, jurisdiction, staff, catalog and
 * quality authorization. This pure function is not an authorization source.
 * Later opt-ins never backfill; current denial/revocation excludes immediately.
 */
export const assessTrustedLearningEligibility = (
  record: ServiceOutcomeRecord,
  authorization: TrustedLearningAuthorization
): LearningEligibilityAssessment => {
  const reasons: LearningEligibilityReason[] = [
    ...collectParticipationReasons(record, authorization),
    ...collectGovernanceReasons(record, authorization),
    ...collectQualityReasons(record, authorization)
  ];
  const jurisdictionCode = authorization.jurisdiction.jurisdictionCode;
  const catalogVersion = authorization.catalog.catalogVersion;

  if (reasons.length > 0 || !jurisdictionCode || !catalogVersion) {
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
