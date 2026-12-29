import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import type { IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { timestamp } from "./learning-ingestion-record-values.js";

function mapConsent(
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

export function mapIngestionConsent(
  evidence: IngestionEvidenceRow,
  createdAt: string
): ServiceOutcomeRecord["consent"] {
  return {
    serviceRecord: mapConsent(
      evidence.salon_record_decision,
      evidence.salon_record_decided_at,
      evidence.salon_record_policy_version
    ),
    secondaryLearning: mapConsent(
      evidence.secondary_learning_decision,
      evidence.secondary_learning_decided_at,
      evidence.secondary_learning_policy_version
    ),
    photography: {
      status: "denied",
      recordedAt: createdAt,
      policyVersion: "not_collected"
    }
  };
}
