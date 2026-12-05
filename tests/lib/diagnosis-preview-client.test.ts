import { describe, expect, it } from "vitest";
import { createEmptyDiagnosis } from "../../src/app/ConsultationFields.js";
import { createDiagnosisPreviewReader } from "../../src/lib/api/diagnosis-preview-client.js";
import { parseDiagnosisPreviewResponse } from "../../src/lib/api/diagnosis-preview-response.js";

const response = {
  assessmentDate: "2026-11-30",
  evidenceResolution: {
    status: "mapping_confirmation_required", market: "JO", productLine: "Moda&Styling",
    mappingBasis: "project_owner_attestation", evaluatedClaimCount: 0, verifiedClaimCount: 0,
    blockedClaimCount: 0, reviewerIdentityUnverifiedCount: 0, unestablishedMarketClaimCount: 0,
    diagnosisClaimMapping: "not_configured",
    formulaGenerationAllowed: false, chemicalExecutionAllowed: false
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
    status: "MORE_INFORMATION_REQUIRED", nextAction: "complete_diagnosis",
    diagnosisAssessment: { status: "needs_input", issues: [{ code: "service_missing", field: "service", severity: "blocking", message: "Select service." }], formulaExecutionAllowed: false },
    formulaGenerationAllowed: false, chemicalExecutionAllowed: false
  },
  persisted: false, formulaGenerationAllowed: false, chemicalExecutionAllowed: false
};

describe("diagnosis preview API contract", () => {
  it("parses a safe non-persisted preview", () => {
    expect(parseDiagnosisPreviewResponse(response)).toEqual(response);
  });
  it("rejects responses that enable formula generation or chemical execution", () => {
    expect(() => parseDiagnosisPreviewResponse({ ...response, formulaGenerationAllowed: true })).toThrow();
    expect(() => parseDiagnosisPreviewResponse({ ...response, decision: { ...response.decision, chemicalExecutionAllowed: true } })).toThrow();
  });
  it("rejects inconsistent counts and claims of a configured diagnosis mapping", () => {
    expect(() => parseDiagnosisPreviewResponse({ ...response, evidenceResolution: { ...response.evidenceResolution, verifiedClaimCount: 1 } })).toThrow();
    expect(() => parseDiagnosisPreviewResponse({ ...response, evidenceResolution: { ...response.evidenceResolution, diagnosisClaimMapping: "verified" } })).toThrow();
  });
  it("uses only the tenant preview endpoint and sends diagnosis without trust metadata", async () => {
    const calls: { path: string; init?: RequestInit }[] = [];
    const request = async <T>(path: string, parse: (value: unknown) => T, init?: RequestInit): Promise<T> => {
      calls.push(init === undefined ? { path } : { path, init });
      return parse(response);
    };
    const read = createDiagnosisPreviewReader(request);
    const diagnosis = createEmptyDiagnosis();
    await expect(read("11111111-1111-4111-8111-111111111111", diagnosis)).resolves.toEqual(response);
    expect(calls[0]?.path).toBe("/v1/tenants/11111111-1111-4111-8111-111111111111/diagnosis-decisions/preview");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({ diagnosis });
  });
  it("rejects an invalid tenant before making a request", async () => {
    let called = false;
    const request = async <T>(_path: string, parse: (value: unknown) => T): Promise<T> => { called = true; return parse(response); };
    const read = createDiagnosisPreviewReader(request);
    await expect(read("not-a-tenant", createEmptyDiagnosis())).rejects.toThrow("Invalid tenant ID");
    expect(called).toBe(false);
  });
});
