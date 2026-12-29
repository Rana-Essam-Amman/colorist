import { describe, expect, it } from "vitest";
import { parseDiagnosisPreviewResponse } from "../../../src/lib/api/diagnosis-preview-response.js";

const response = () => ({
  assessmentDate: "2026-12-01",
  evidenceResolution: {
    status: "scope_verified",
    market: "IT",
    productLine: "Moda&Styling",
    mappingBasis: "manufacturer_confirmation",
    evaluatedClaimCount: 0,
    verifiedClaimCount: 0,
    blockedClaimCount: 0,
    reviewerIdentityUnverifiedCount: 0,
    unestablishedMarketClaimCount: 0,
    diagnosisClaimMapping: "not_configured",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  diagnosisClaimMapping: {
    status: "not_configured",
    reasonCodes: ["no_diagnosis_claim_mappings_configured"],
    matchingProposalCount: 0,
    unresolvedDiagnosisFields: [],
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  decision: {
    status: "MORE_INFORMATION_REQUIRED",
    nextAction: "complete_diagnosis",
    diagnosisAssessment: {
      status: "needs_input",
      issues: [],
      formulaExecutionAllowed: false
    },
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  },
  persisted: false,
  formulaGenerationAllowed: false,
  chemicalExecutionAllowed: false
});

describe("diagnosis preview mapping response", () => {
  it("preserves the server-resolved not-configured mapping state", () => {
    const parsed = parseDiagnosisPreviewResponse(response());
    expect(parsed.diagnosisClaimMapping.status).toBe("not_configured");
    expect(parsed.diagnosisClaimMapping.reasonCodes).toEqual([
      "no_diagnosis_claim_mappings_configured"
    ]);
    expect(parsed.formulaGenerationAllowed).toBe(false);
    expect(parsed.chemicalExecutionAllowed).toBe(false);
  });

  it("parses unestablished market scope and preserves its separate claim count", () => {
    const input = {
      ...response(),
      evidenceResolution: {
        ...response().evidenceResolution,
        status: "market_scope_unestablished",
        unestablishedMarketClaimCount: 20
      }
    };
    const parsed = parseDiagnosisPreviewResponse(input);
    expect(parsed.evidenceResolution.status).toBe("market_scope_unestablished");
    expect(parsed.evidenceResolution.unestablishedMarketClaimCount).toBe(20);
    expect(parsed.evidenceResolution.evaluatedClaimCount).toBe(0);
    expect(parsed.formulaGenerationAllowed).toBe(false);
    expect(parsed.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects a response that omits the unestablished market count", () => {
    const invalid = response();
    delete (invalid.evidenceResolution as Partial<typeof invalid.evidenceResolution>).unestablishedMarketClaimCount;
    expect(() => parseDiagnosisPreviewResponse(invalid)).toThrow("Invalid diagnosis evidence readiness");
  });

  it("accepts only the supported unresolved diagnosis field states", () => {
    const valid = {
      ...response(),
      diagnosisClaimMapping: {
        ...response().diagnosisClaimMapping,
        status: "diagnosis_fields_incomplete",
        unresolvedDiagnosisFields: [
          { field: "zones.roots.greyPercent", state: "missing" },
          { field: "zones.lengths.history", state: "unknown" }
        ]
      }
    };
    expect(parseDiagnosisPreviewResponse(valid).diagnosisClaimMapping.unresolvedDiagnosisFields).toEqual([
      { field: "zones.roots.greyPercent", state: "missing" },
      { field: "zones.lengths.history", state: "unknown" }
    ]);
  });

  it("rejects unresolved diagnosis fields with an unknown state", () => {
    const invalid = {
      ...response(),
      diagnosisClaimMapping: {
        ...response().diagnosisClaimMapping,
        unresolvedDiagnosisFields: [
          { field: "zones.roots.greyPercent", state: "approved" }
        ]
      }
    };
    expect(() => parseDiagnosisPreviewResponse(invalid)).toThrow(
      "Invalid unresolved diagnosis field"
    );
  });
});
