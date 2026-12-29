import { describe, expect, it } from "vitest";
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";
import type { DiagnosisClaimMapping } from "../../backend/api/src/diagnosis-claim-mapping-contracts.js";
import { createDiagnosisClaimMappingApprovalDigest } from "../../backend/api/src/diagnosis-claim-mapping-approval-digest.js";

const registry: EvidenceRegistry = evidenceRegistryData;
const mapping: DiagnosisClaimMapping = {
  mappingId: "D2C-IT-MODA-GREY-COVERAGE",
  brand: "Elgon",
  market: "IT",
  productLine: "Moda&Styling",
  serviceType: "greyCoverage",
  requiredDiagnosisFields: ["service", "zones.roots.greyPercent"],
  requiredClaimIds: ["CLM-MODA-101-PRINTED-LABELS"],
  status: "proposed",
  reviewStatus: "not_reviewed",
  executionStatus: "not_executable"
};

describe("diagnosis-to-claim approval snapshot digest", () => {
  it("creates a SHA-256 digest for a complete mapping evidence snapshot", () => {
    const digest = createDiagnosisClaimMappingApprovalDigest(mapping, registry);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("is stable when object property insertion order changes", () => {
    const reordered: DiagnosisClaimMapping = {
      executionStatus: mapping.executionStatus,
      reviewStatus: mapping.reviewStatus,
      status: mapping.status,
      requiredClaimIds: mapping.requiredClaimIds,
      requiredDiagnosisFields: mapping.requiredDiagnosisFields,
      serviceType: mapping.serviceType,
      productLine: mapping.productLine,
      market: mapping.market,
      brand: mapping.brand,
      mappingId: mapping.mappingId
    };
    expect(createDiagnosisClaimMappingApprovalDigest(reordered, registry))
      .toBe(createDiagnosisClaimMappingApprovalDigest(mapping, registry));
  });

  it("changes when the approved mapping contract changes", () => {
    const changed = { ...mapping, requiredDiagnosisFields: ["service"] };
    expect(createDiagnosisClaimMappingApprovalDigest(changed, registry))
      .not.toBe(createDiagnosisClaimMappingApprovalDigest(mapping, registry));
  });

  it("changes when a required claim statement changes", () => {
    const changedRegistry: EvidenceRegistry = {
      ...registry,
      claims: registry.claims.map((claim) => claim.claimId === "CLM-MODA-101-PRINTED-LABELS"
        ? { ...claim, normalizedStatement: `${claim.normalizedStatement} revised` }
        : claim)
    };
    expect(createDiagnosisClaimMappingApprovalDigest(mapping, changedRegistry))
      .not.toBe(createDiagnosisClaimMappingApprovalDigest(mapping, registry));
  });

  it("changes when a supporting source revision or artifact digest changes", () => {
    const changedRegistry: EvidenceRegistry = {
      ...registry,
      sources: registry.sources.map((source) => source.sourceId === "SRC-ELGON-MODA-ITALY-PDF"
        ? { ...source, revisionLabel: "new-revision", revisionStatus: "identified", artifactSha256: "a".repeat(64) }
        : source)
    };
    const sourceMapping = {
      ...mapping,
      requiredClaimIds: ["CLM-MODA-101-PRINTED-LABELS"]
    };
    expect(createDiagnosisClaimMappingApprovalDigest(sourceMapping, changedRegistry))
      .not.toBe(createDiagnosisClaimMappingApprovalDigest(sourceMapping, registry));
  });

  it("changes when a relevant source conflict is resolved", () => {
    const changedRegistry: EvidenceRegistry = {
      ...registry,
      conflicts: registry.conflicts.map((conflict) =>
        conflict.conflictId === "CNF-MODA-COUNT-001"
          ? { ...conflict, status: "resolved_by_revision" }
          : conflict)
    };
    expect(createDiagnosisClaimMappingApprovalDigest(mapping, changedRegistry))
      .not.toBe(createDiagnosisClaimMappingApprovalDigest(mapping, registry));
  });

  it("changes when a source-bound review record is added", () => {
    const changedRegistry: EvidenceRegistry = {
      ...registry,
      reviewRecords: [...registry.reviewRecords, {
        reviewRecordId: "REV-TEST-001",
        reviewKind: "professional_review",
        reviewerRef: "reviewer:test",
        reviewerRole: "qualified_colorist",
        decision: "approved",
        reviewedAt: "2026-12-01T00:00:00.000Z",
        scope: "market=IT;productLine=Moda&Styling",
        sourceIds: ["SRC-ELGON-MODA-ITALY-PDF"]
      }]
    };
    expect(createDiagnosisClaimMappingApprovalDigest(mapping, changedRegistry))
      .not.toBe(createDiagnosisClaimMappingApprovalDigest(mapping, registry));
  });

  it("refuses to fingerprint incomplete claim or source snapshots", () => {
    const missingClaim: EvidenceRegistry = {
      ...registry,
      claims: registry.claims.filter((claim) => claim.claimId !== "CLM-MODA-101-PRINTED-LABELS")
    };
    const missingSource: EvidenceRegistry = {
      ...registry,
      sources: registry.sources.filter((source) => source.sourceId !== "SRC-ELGON-MODA-ITALY-PDF")
    };
    expect(createDiagnosisClaimMappingApprovalDigest(mapping, missingClaim)).toBeNull();
    expect(createDiagnosisClaimMappingApprovalDigest(mapping, missingSource)).toBeNull();
  });
});
