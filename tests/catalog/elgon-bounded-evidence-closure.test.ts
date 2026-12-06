import { describe, expect, it } from "vitest";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import closure from "../../data/elgon/evidence/closure-register.json" with { type: "json" };

describe("Elgon bounded evidence closure", () => {
  it("assigns every unresolved source conflict an explicit blocking disposition", () => {
    const entries = closure.items.filter((item) => item.conflictId);
    const entryIds = entries.map((item) => item.conflictId);
    expect(new Set(entryIds).size).toBe(entryIds.length);
    for (const conflict of registry.conflicts) {
      const entry = entries.find((item) => item.conflictId === conflict.conflictId);
      expect(entry, `missing closure disposition for ${conflict.conflictId}`).toBeDefined();
      expect(entry).toMatchObject({
        disposition: "bounded_unknown",
        blockingEffect: expect.any(String),
        requiredEvidence: expect.arrayContaining([expect.any(String)]),
        reopenWhen: expect.any(String)
      });
      expect(conflict.status).toBe("unresolved");
      expect(conflict.resolutionSourceIds).toEqual(expect.any(Array));
      expect(conflict.decisionRecord).toBeNull();
    }
    expect(entryIds.sort()).toEqual(registry.conflicts.map((item) => item.conflictId).sort());
  });

  it("keeps all evidence items fail-closed and prevents unsupported promotion", () => {
    expect(closure.policy.executionInvariant).toEqual({
      approvedForFormulaExecution: false,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false,
      aiChemicalPredictionAllowed: false,
      manufacturerRuleMutationAllowed: false
    });
    expect(registry.claims.every((item) => item.executionStatus === "not_executable")).toBe(true);
    expect(registry.claims.filter((item) => item.verification?.claimStatus === "research_candidate")
      .every((item) => item.executionStatus === "not_executable")).toBe(true);
    for (const item of closure.items) {
      expect(item.id).toBeTruthy();
      expect(item.disposition).toBe("bounded_unknown");
      expect(item.blockingEffect.length).toBeGreaterThan(0);
      expect(item.requiredEvidence.length).toBeGreaterThan(0);
      expect(item.reopenWhen.length).toBeGreaterThan(0);
      expect(new Set(item.affectedClaimIds).size).toBe(item.affectedClaimIds.length);
      for (const claimId of item.affectedClaimIds) {
        expect(registry.claims.some((claim) => claim.claimId === claimId), `unknown claim ${claimId}`).toBe(true);
      }
    }
    expect(new Set(closure.items.map((item) => item.id)).size).toBe(closure.items.length);
  });
});
