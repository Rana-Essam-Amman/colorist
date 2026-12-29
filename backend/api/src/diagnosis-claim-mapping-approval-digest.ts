import { createHash } from "node:crypto";
import type { DiagnosisClaimMapping } from "./diagnosis-claim-mapping-contracts.js";
import type { EvidenceRegistry } from "./evidence-registry-validation.js";

function normalizeJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeJson);
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record).sort().map((key) => [key, normalizeJson(record[key])])
    );
  }
  return value;
}

/**
 * Fingerprint the exact proposal, its required claims, and all evidence records
 * that can affect those claims. A null result means the snapshot is incomplete.
 */
export function createDiagnosisClaimMappingApprovalDigest(
  mapping: DiagnosisClaimMapping,
  registry: EvidenceRegistry
): string | null {
  if (mapping.requiredClaimIds.length === 0) return null;

  const claims = mapping.requiredClaimIds.map((claimId) =>
    registry.claims.find((claim) => claim.claimId === claimId)
  );
  if (claims.some((claim) => !claim)) return null;

  const resolvedClaims = claims.filter((claim) => claim !== undefined);
  const sourceIds = new Set(resolvedClaims.flatMap((claim) => [
    ...claim.supportingSourceIds,
    ...claim.contradictingSourceIds
  ]));
  const sources = [...sourceIds].sort().map((sourceId) =>
    registry.sources.find((source) => source.sourceId === sourceId)
  );
  if (sources.some((source) => !source)) return null;

  const conflicts = registry.conflicts
    .filter((conflict) => resolvedClaims.some((claim) => conflict.claimIds.includes(claim.claimId)))
    .sort((left, right) => left.conflictId < right.conflictId ? -1 : left.conflictId > right.conflictId ? 1 : 0);
  const reviews = registry.reviewRecords
    .filter((review) => review.sourceIds.some((sourceId) => sourceIds.has(sourceId)))
    .sort((left, right) => left.reviewRecordId < right.reviewRecordId ? -1 : left.reviewRecordId > right.reviewRecordId ? 1 : 0);

  const snapshot = normalizeJson({
    schemaVersion: 1,
    mapping,
    claims: resolvedClaims,
    sources,
    conflicts,
    reviews
  });
  const serialized = JSON.stringify(snapshot);
  if (serialized === undefined) return null;
  return createHash("sha256").update(serialized).digest("hex");
}
