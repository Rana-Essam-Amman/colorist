import { describe, expect, it } from "vitest";
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import mappingRegistry from "../../data/elgon/evidence/diagnosis-claim-mappings.json" with { type: "json" };
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";
import { validateDiagnosisClaimMappingRegistry } from "../../backend/api/src/diagnosis-claim-mapping-validation.js";

const evidenceRegistry: EvidenceRegistry = evidenceRegistryData;
const identifiedEvidenceRegistry: EvidenceRegistry = {
  ...evidenceRegistry,
  sources: evidenceRegistry.sources.map((source) => ({
    ...source,
    marketApplicability: ["IT"], // Synthetic test-only scope fixture.
    revisionLabel: "identified-copy-2026-11",
    revisionStatus: "identified"
  })),
  claims: evidenceRegistry.claims.map((claim) => ({
    ...claim,
    scope: { ...claim.scope, market: "IT" }, // Synthetic test-only scope fixture.
    verification: { ...claim.verification, marketStatus: "applicable" }
  }))
};
const scope = { market: "IT", productLine: "Moda&Styling" };

function proposal(overrides: Record<string, unknown> = {}) {
  return {
    mappingId: "D2C-IT-MODA-GREY-COVERAGE",
    brand: "Elgon",
    market: "IT",
    productLine: "Moda&Styling",
    serviceType: "greyCoverage",
    requiredDiagnosisFields: ["service", "zones.roots.greyPercent"],
    requiredClaimIds: ["CLM-MODA-ROOTS-TIME"],
    status: "proposed",
    reviewStatus: "not_reviewed",
    executionStatus: "not_executable",
    ...overrides
  };
}

describe("diagnosis-to-claim mapping contract", () => {
  it("keeps the production registry empty until exact diagnosis-to-claim links are reviewed", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      mappingRegistry,
      evidenceRegistry,
      { market: "JO", productLine: "Moda&Styling" }
    );

    expect(result.status).toBe("valid_empty_registry");
    expect(result.reasonCodes).toContain("no_diagnosis_claim_mappings_configured");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("accepts a structurally valid proposal without treating it as approved", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal()] },
      identifiedEvidenceRegistry,
      scope
    );

    expect(result.status).toBe("valid_proposals");
    expect(result.reasonCodes).toContain("proposals_are_not_approved_or_resolvable");
    expect(result.mappingCount).toBe(1);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("withholds claims whose supporting source revision is not identified", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal()] },
      evidenceRegistry,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("claim_source_revision_unidentified");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects supporting sources outside the claim market", () => {
    const wrongMarket: EvidenceRegistry = {
      ...identifiedEvidenceRegistry,
      sources: identifiedEvidenceRegistry.sources.map((source) => ({
        ...source,
        marketApplicability: source.sourceId === "SRC-ELGON-MODA-ITALY-PDF" ? ["JO"] : source.marketApplicability
      }))
    };
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal()] },
      wrongMarket,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("claim_source_market_mismatch");
  });

  it("requires an immutable digest for the exact supporting artifact", () => {
    const missingDigest: EvidenceRegistry = {
      ...identifiedEvidenceRegistry,
      sources: identifiedEvidenceRegistry.sources.map((source) => ({
        ...source,
        artifactSha256: source.sourceId === "SRC-ELGON-MODA-ITALY-PDF" ? null : source.artifactSha256
      }))
    };
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal()] },
      missingDigest,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("claim_source_artifact_digest_missing");
  });

  it("rejects mappings outside the server-resolved market and product line", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({ market: "JO" })] },
      evidenceRegistry,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("mapping_scope_mismatch");
  });

  it("rejects unknown claim IDs and unresolved conflicting claims", () => {
    const unknownClaim = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({ requiredClaimIds: ["CLM-DOES-NOT-EXIST"] })] },
      evidenceRegistry,
      scope
    );
    const conflictingClaim = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({
        requiredClaimIds: ["CLM-MODA-INTENSIFIER-RANGE-7-4"]
      })] },
      evidenceRegistry,
      scope
    );

    expect(unknownClaim.reasonCodes).toContain("claim_not_registered");
    expect(conflictingClaim.reasonCodes).toContain("claim_has_unresolved_conflict");
  });

  it("rejects unsupported diagnosis field paths and duplicate IDs", () => {
    const invalidField = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({
        requiredDiagnosisFields: ["zones.roots.inventedField"]
      })] },
      evidenceRegistry,
      scope
    );
    const duplicateIds = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal(), proposal()] },
      evidenceRegistry,
      scope
    );

    expect(invalidField.reasonCodes).toContain("invalid_required_diagnosis_fields");
    expect(duplicateIds.reasonCodes).toContain("duplicate_mapping_id");
  });

  it("rejects any attempt to mark a mapping reviewed or executable in this phase", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({
        status: "approved",
        reviewStatus: "reviewed",
        executionStatus: "executable"
      })] },
      evidenceRegistry,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("mapping_requires_separate_review_workflow");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects unknown mapping properties instead of silently ignoring them", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 1, mappings: [proposal({ reviewerApproved: true })] },
      evidenceRegistry,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("invalid_mapping_shape");
  });

  it("rejects malformed registry input", () => {
    const result = validateDiagnosisClaimMappingRegistry(
      { schemaVersion: 2, mappings: {} },
      evidenceRegistry,
      scope
    );

    expect(result.status).toBe("invalid_registry");
    expect(result.reasonCodes).toContain("invalid_registry_shape");
  });
});
