import { describe, expect, it } from "vitest";
import { PROFESSIONAL_SALON_SCENARIOS } from "../../src/domain/scenarios/professional-salon-scenarios.js";

describe("professional salon scenario library", () => {
  it("contains sixteen uniquely identified synthetic consultation scenarios", () => {
    const ids = PROFESSIONAL_SALON_SCENARIOS.map((scenario) => scenario.id);
    expect(PROFESSIONAL_SALON_SCENARIOS).toHaveLength(16);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(Array.from({ length: 16 }, (_, index) => `S${String(index + 1).padStart(2, "0")}`));
    expect(PROFESSIONAL_SALON_SCENARIOS.every((scenario) => scenario.provenance === "synthetic")).toBe(true);
  });

  it("keeps every training scenario non-executable and tied to product instructions", () => {
    for (const scenario of PROFESSIONAL_SALON_SCENARIOS) {
      expect(scenario.productInstructionRequired).toBe(true);
      expect(scenario.formulaGenerationAllowed).toBe(false);
      expect(scenario.chemicalExecutionAllowed).toBe(false);
      expect(scenario.diagnosisFocus.length).toBeGreaterThan(0);
      expect(scenario.decisionReason.trim().length).toBeGreaterThan(0);
    }
  });

  it("includes explicit stop-service cases for safety holds", () => {
    const stopCases = PROFESSIONAL_SALON_SCENARIOS.filter(
      (scenario) => scenario.expectedDecision === "stop_service"
    );
    expect(stopCases.map((scenario) => scenario.id)).toEqual(["S10", "S15"]);
  });

  it("keeps artificial-color lift, grey coverage and corrector selection behind evidence gates", () => {
    const decisions = new Map(
      PROFESSIONAL_SALON_SCENARIOS.map((scenario) => [scenario.id, scenario.expectedDecision])
    );
    expect(decisions.get("S02")).toBe("professional_assessment_and_strand_test");
    expect(decisions.get("S03")).toBe("manufacturer_confirmation");
    expect(decisions.get("S04")).toBe("manufacturer_confirmation");
    expect(decisions.get("S05")).toBe("manufacturer_confirmation");
    expect(decisions.get("S06")).toBe("manufacturer_confirmation");
  });
});
