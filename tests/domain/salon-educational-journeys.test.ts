import { describe, expect, it } from "vitest";
import { salonSkills } from "../../src/domain/skills.js";
import { SALON_EDUCATIONAL_JOURNEYS } from "../../src/domain/scenarios/salon-educational-journeys.js";

describe("salon educational journey registry", () => {
  it("preserves the six existing salon skills and adds exactly four journeys", () => {
    expect(salonSkills).toHaveLength(6);
    expect(salonSkills.map((item) => item.id)).toEqual([
      "SKILL-001", "SKILL-002", "SKILL-003", "SKILL-004", "SKILL-005", "SKILL-006"
    ]);

    expect(SALON_EDUCATIONAL_JOURNEYS).toHaveLength(4);
    expect(SALON_EDUCATIONAL_JOURNEYS.map((item) => item.id)).toEqual([
      "JOURNEY-007", "JOURNEY-008", "JOURNEY-009", "JOURNEY-010"
    ]);
    expect(new Set([
      ...salonSkills.map((item) => item.id),
      ...SALON_EDUCATIONAL_JOURNEYS.map((item) => item.id)
    ]).size).toBe(10);
  });

  it("keeps all four new journeys synthetic, pending Elgon confirmation, and non-executable", () => {
    for (const journey of SALON_EDUCATIONAL_JOURNEYS) {
      expect(journey.provenance).toBe("synthetic");
      expect(journey.ruleStatus).toBe("ADOPTED_WORKING_RULE_PENDING_ELGON_CONFIRMATION");
      expect(journey.formulaGenerationAllowed).toBe(false);
      expect(journey.chemicalExecutionAllowed).toBe(false);
      expect(journey.diagnosisFocus.length).toBeGreaterThan(0);
      expect(journey.educationalBoundary.trim().length).toBeGreaterThan(0);
    }
  });

  it("does not turn the four journeys into operational instructions", () => {
    const content = SALON_EDUCATIONAL_JOURNEYS.map((journey) =>
      [journey.clientGoal, ...journey.diagnosisFocus, journey.educationalBoundary].join(" ")
    ).join(" ");
    expect(content).not.toMatch(/غرام|Vol|نسبة خلط|وقت معالجة|ابدأ التطبيق|ضعي المنتج/);
  });
});
