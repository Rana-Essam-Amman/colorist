import type { TrustedLearningAuthorization } from "../../../src/domain/learning/trusted-learning-eligibility-types.js";
import type { IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { latestApprovalTime } from "./learning-ingestion-authorization-time.js";

export function mapParticipationDecision(
  value: IngestionEvidenceRow["participation_decision"],
  version: string | null,
  decidedAt: Date | string | null
): TrustedLearningAuthorization["salonParticipation"] {
  return {
    decision: value ?? "missing",
    version,
    decidedAt: decidedAt instanceof Date ? decidedAt.toISOString() : decidedAt
  };
}

export function mapApproval(
  value: "approved" | "blocked" | "suspended" | "revoked" | null,
  version: string | null,
  effective: Date | string | null,
  recorded: Date | string | null,
  declaredAt?: Date | string | null
): { status: "approved" | "blocked" | "unreviewed"; version: string | null; approvedAt: string | null } {
  return {
    status: value === "approved" ? "approved" : value === null ? "unreviewed" : "blocked",
    version,
    approvedAt: latestApprovalTime(effective, recorded, declaredAt)
  };
}
