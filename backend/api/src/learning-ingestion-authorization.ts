import type { TrustedLearningAuthorization } from "../../../src/domain/learning/trusted-learning-eligibility-types.js";
import type { IngestionCaseRow, IngestionEvidenceRow } from "./learning-ingestion-contracts.js";
import { readObject } from "./learning-ingestion-record-zones.js";

function iso(value: Date | string | null): string | null {
  if (value === null) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function latestApprovalTime(
  effective: Date | string | null,
  recorded: Date | string | null,
  declaredAt?: Date | string | null
): string | null {
  const effectiveAt = iso(effective);
  const recordedAt = iso(recorded);
  const declarationAt = declaredAt === undefined ? null : iso(declaredAt);
  if (!effectiveAt || !recordedAt || declaredAt !== undefined && !declarationAt) return null;
  const times = [Date.parse(effectiveAt), Date.parse(recordedAt)];
  if (declarationAt !== null) times.push(Date.parse(declarationAt));
  return new Date(Math.max(...times)).toISOString();
}

function levelBand(level: number): TrustedLearningAuthorization["startingLevelBand"] | null {
  if (level >= 1 && level <= 3) return "1-3";
  if (level >= 4 && level <= 6) return "4-6";
  if (level >= 7 && level <= 9) return "7-9";
  if (level >= 10 && level <= 12) return "10-12";
  return null;
}

export function deriveStartingLevelBand(
  row: IngestionCaseRow
): TrustedLearningAuthorization["startingLevelBand"] | null {
  const diagnosis = readObject(row.diagnosis);
  const diagnosisZones = readObject(diagnosis?.zones);
  const actual = readObject(row.actual_work);
  if (!diagnosisZones || !Array.isArray(actual?.zones) || actual.zones.length === 0) return null;
  const bands = actual.zones.map((item) => {
    const actualZone = readObject(item);
    const zoneName = actualZone?.zone;
    if (typeof zoneName !== "string") return null;
    const profile = readObject(diagnosisZones[zoneName]);
    if (!profile) return null;
    if (profile.artificialLevel !== null && typeof profile.artificialLevel !== "number") return null;
    if (profile.naturalLevel !== null && typeof profile.naturalLevel !== "number") return null;
    const level = profile.artificialLevel === null ? profile.naturalLevel : profile.artificialLevel;
    return typeof level === "number" && Number.isInteger(level) ? levelBand(level) : null;
  });
  if (bands.some((band) => band === null) || new Set(bands).size !== 1) return null;
  return bands[0] ?? null;
}

function decision(
  value: IngestionEvidenceRow["participation_decision"],
  version: string | null,
  decidedAt: Date | string | null
): TrustedLearningAuthorization["salonParticipation"] {
  return {
    decision: value ?? "missing",
    version,
    decidedAt: iso(decidedAt)
  };
}

function approval(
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

export function mapTrustedLearningAuthorization(
  row: IngestionCaseRow,
  evidence: IngestionEvidenceRow
): TrustedLearningAuthorization | null {
  const startingLevelBand = deriveStartingLevelBand(row);
  if (!startingLevelBand) return null;
  return {
    salonParticipation: decision(
      evidence.participation_decision,
      evidence.participation_agreement_version,
      evidence.participation_decided_at
    ),
    clientConsent: {
      salonRecord: decision(
        evidence.salon_record_decision,
        evidence.salon_record_policy_version,
        evidence.salon_record_decided_at
      ),
      secondaryLearning: decision(
        evidence.secondary_learning_decision,
        evidence.secondary_learning_policy_version,
        evidence.secondary_learning_decided_at
      )
    },
    jurisdiction: {
      ...approval(
        evidence.jurisdiction_approval_decision,
        evidence.jurisdiction_approval_version,
        evidence.jurisdiction_approval_effective_at,
        evidence.jurisdiction_approval_recorded_at,
        evidence.jurisdiction_declared_at
      ),
      jurisdictionCode: evidence.jurisdiction_code
    },
    staffGovernance: approval(
      evidence.staff_governance_decision,
      evidence.staff_governance_policy_version,
      evidence.staff_governance_effective_at,
      evidence.staff_governance_recorded_at
    ),
    catalog: {
      ...approval(
        evidence.catalog_approval_decision,
        evidence.catalog_approval_version,
        evidence.catalog_approval_effective_at,
        evidence.catalog_approval_recorded_at
      ),
      catalogVersion: row.catalog_version
    },
    quality: {
      status: evidence.quality_review_decision === "approved"
        ? "approved"
        : evidence.quality_review_decision === null ? "unreviewed" : "blocked",
      reviewedAt: iso(evidence.quality_reviewed_at)
    },
    startingLevelBand
  };
}
