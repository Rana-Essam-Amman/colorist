import { describe, expect, it } from "vitest";
import { validateResearchReportReferences } from "../../backend/api/src/elgon-research-report-reference-validation.js";

function report() {
  return {
    sources: [{ sourceId: "official-chart" }],
    claims: [{ claimId: "mixing-ratio", sourceIds: ["official-chart"] }],
    conflicts: [] as Array<{ claimIds: string[] }>
  };
}

describe("Elgon AI research report reference integrity", () => {
  it("accepts a report whose claim source references resolve", () => {
    expect(validateResearchReportReferences(report())).toEqual({ valid: true, errors: [] });
  });

  it("rejects duplicate source and claim identifiers", () => {
    const value = report();
    value.sources.push({ sourceId: "official-chart" });
    value.claims.push({ claimId: "mixing-ratio", sourceIds: ["official-chart"] });
    expect(validateResearchReportReferences(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        { code: "duplicate_source_id", path: "sources" },
        { code: "duplicate_claim_id", path: "claims" }
      ])
    });
  });

  it("rejects claims without a source or with an unknown source", () => {
    const value = report();
    value.claims = [
      { claimId: "unreferenced", sourceIds: [] },
      { claimId: "broken-reference", sourceIds: ["missing-source"] }
    ];
    expect(validateResearchReportReferences(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        { code: "claim_without_source", path: "claims[0].sourceIds" },
        { code: "unknown_claim_source", path: "claims[1].sourceIds" }
      ])
    });
  });

  it("rejects conflicts that do not reference two known claims", () => {
    const value = report();
    value.conflicts = [
      { claimIds: ["mixing-ratio"] },
      { claimIds: ["mixing-ratio", "missing-claim"] }
    ];
    expect(validateResearchReportReferences(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        { code: "conflict_without_two_claims", path: "conflicts[0].claimIds" },
        { code: "unknown_conflict_claim", path: "conflicts[1].claimIds" }
      ])
    });
  });

  it("rejects malformed source and claim records", () => {
    const value = report();
    value.sources = [{}];
    value.claims = [{}];
    expect(validateResearchReportReferences(value)).toEqual({
      valid: false,
      errors: [{ code: "invalid_report_shape", path: "$" }]
    });
  });

  it("fails closed when the reference collections are not arrays", () => {
    expect(validateResearchReportReferences({ sources: [], claims: {} , conflicts: [] })).toEqual({
      valid: false,
      errors: [{ code: "invalid_report_shape", path: "$" }]
    });
  });
});
