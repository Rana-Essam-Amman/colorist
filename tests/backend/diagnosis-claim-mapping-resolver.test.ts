import { describe, expect, it } from "vitest";
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import mappingRegistry from "../../data/elgon/evidence/diagnosis-claim-mappings.json" with { type: "json" };
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis-types.js";
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";
import { resolveDiagnosisClaimMapping } from "../../backend/api/src/diagnosis-claim-mapping-resolver.js";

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

function diagnosis(service: ClientDiagnosis["service"]): ClientDiagnosis {
  return {
    schemaVersion: 2, service, currentSwatchId: null, targetSwatchId: null,
    length: null, density: null,
    zones: {
      roots: { naturalLevel: null, artificialLevel: null, shadeCode: null, greyPercent: null, porosity: "unknown", condition: "unknown", resistantOrCoarse: null },
      midLengths: { naturalLevel: null, artificialLevel: null, shadeCode: null, greyPercent: null, porosity: "unknown", condition: "unknown", resistantOrCoarse: null },
      ends: { naturalLevel: null, artificialLevel: null, shadeCode: null, greyPercent: null, porosity: "unknown", condition: "unknown", resistantOrCoarse: null }
    },
    chemicalHistory: { entries: [], completeness: "unknown" }, strandTest: "notDone",
    allergyAlertTest: { status: "notDone", performedAt: null, observationCompletedAt: null, testedProductRef: null, instructionSourceRef: null, instructionsFollowed: false },
    scalpAssessment: "unknown", assessmentLighting: "unknown", notes: ""
  };
}

function proposal(serviceType = "greyCoverage") {
  return {
    mappingId: "D2C-IT-MODA-GREY-COVERAGE", brand: "Elgon", market: "IT",
    productLine: "Moda&Styling", serviceType,
    requiredDiagnosisFields: ["service", "zones.roots.greyPercent"],
    requiredClaimIds: ["CLM-MODA-ROOTS-TIME"], status: "proposed",
    reviewStatus: "not_reviewed", executionStatus: "not_executable"
  };
}

describe("diagnosis-to-claim resolver", () => {
  it("returns not_configured for the intentionally empty registry", () => {
    const result = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), mappingRegistry, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("not_configured");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("reports missing required fields before independent review", () => {
    const result = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), { schemaVersion: 1, mappings: [proposal()] }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("diagnosis_fields_incomplete");
    expect(result.unresolvedDiagnosisFields).toEqual([
      { field: "zones.roots.greyPercent", state: "missing" }
    ]);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("keeps a complete matching proposal pending independent approval", () => {
    const complete = diagnosis("greyCoverage");
    complete.zones.roots.greyPercent = 35;
    const result = resolveDiagnosisClaimMapping(complete, { schemaVersion: 1, mappings: [proposal()] }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("proposal_pending_review");
    expect(result.matchingProposalCount).toBe(1);
    expect(result.unresolvedDiagnosisFields).toEqual([]);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("treats numeric zero and boolean false as recorded values", () => {
    const complete = diagnosis("greyCoverage");
    complete.zones.roots.greyPercent = 0;
    complete.zones.roots.resistantOrCoarse = false;
    const result = resolveDiagnosisClaimMapping(complete, {
      schemaVersion: 1,
      mappings: [{ ...proposal(), requiredDiagnosisFields: ["zones.roots.greyPercent", "zones.roots.resistantOrCoarse"] }]
    }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("proposal_pending_review");
    expect(result.unresolvedDiagnosisFields).toEqual([]);
  });

  it("reports explicit unknown values separately from missing values", () => {
    const incomplete = diagnosis("greyCoverage");
    incomplete.zones.roots.greyPercent = 40;
    const result = resolveDiagnosisClaimMapping(incomplete, {
      schemaVersion: 1,
      mappings: [{ ...proposal(), requiredDiagnosisFields: ["zones.roots.porosity"] }]
    }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("diagnosis_fields_incomplete");
    expect(result.unresolvedDiagnosisFields).toEqual([{ field: "zones.roots.porosity", state: "unknown" }]);
  });

  it("treats an unclear pigment observation as an unknown required field", () => {
    const incomplete = diagnosis("greyCoverage");
    const result = resolveDiagnosisClaimMapping(incomplete, {
      schemaVersion: 1,
      mappings: [{ ...proposal(), requiredDiagnosisFields: ["zones.roots.pigmentObservation.dominantFamily"] }]
    }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("diagnosis_fields_incomplete");
    expect(result.unresolvedDiagnosisFields).toEqual([
      { field: "zones.roots.pigmentObservation.dominantFamily", state: "unknown" }
    ]);
  });

  it("does not match a proposal for a different service", () => {
    const result = resolveDiagnosisClaimMapping(diagnosis("balayage"), { schemaVersion: 1, mappings: [proposal()] }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("no_service_match");
  });

  it("fails closed when the server-resolved scope is unavailable", () => {
    const result = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), { schemaVersion: 1, mappings: [proposal()] }, identifiedEvidenceRegistry, null);
    expect(result.status).toBe("scope_unavailable");
  });

  it("rejects ambiguous service proposals", () => {
    const second = { ...proposal(), mappingId: "D2C-IT-MODA-GREY-COVERAGE-2" };
    const result = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), { schemaVersion: 1, mappings: [proposal(), second] }, identifiedEvidenceRegistry, scope);
    expect(result.status).toBe("ambiguous_proposals");
    expect(result.matchingProposalCount).toBe(2);
  });

  it("rejects malformed or out-of-scope proposals", () => {
    const malformed = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), { schemaVersion: 1, mappings: [{ ...proposal(), reviewerApproved: true }] }, identifiedEvidenceRegistry, scope);
    const wrongScope = resolveDiagnosisClaimMapping(diagnosis("greyCoverage"), { schemaVersion: 1, mappings: [{ ...proposal(), market: "JO" }] }, identifiedEvidenceRegistry, scope);
    expect(malformed.status).toBe("invalid_registry");
    expect(wrongScope.status).toBe("invalid_registry");
  });
});
