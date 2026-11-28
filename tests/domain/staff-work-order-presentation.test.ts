import { describe, expect, it } from "vitest";
import { buildStaffWorkOrderSheet } from "../../src/domain/formula/staff-work-order-presentation.js";
import type { StaffWorkOrder, StaffWorkOrderAssessment } from "../../src/domain/formula/staff-work-order.js";

const order: StaffWorkOrder = {
  schemaVersion: 1,
  id: "order-1",
  diagnosisId: "diagnosis-1",
  market: "IT",
  productLineId: "moda-styling-125ml",
  mixes: [{
    id: "mix-roots",
    label: "Roots",
    zone: "roots",
    ingredients: [
      { id: "shade-1", kind: "shade", productCode: "fixture-only", label: "Illustrative shade", massMg: 30000, strength: null },
      { id: "oxi-1", kind: "oxidant", productCode: "fixture-oxi", label: "Illustrative oxidant", massMg: 30000, strength: "fixture-only" }
    ],
    colorMassMg: 30000,
    oxidantMassMg: 30000,
    ratio: { colorParts: 1, oxidantParts: 1 },
    oxidantStrength: "fixture-only",
    sourceRuleIds: ["fixture-rule"]
  }],
  stages: [{
    order: 2,
    kind: "color_application",
    instruction: "Fixture instruction; not a salon recommendation.",
    zones: ["roots"],
    mixIds: ["mix-roots"],
    durationMinutes: null,
    sourceRuleIds: ["fixture-rule"]
  }, {
    order: 1,
    kind: "consultation",
    instruction: "Fixture consultation stage.",
    zones: ["roots"],
    mixIds: [],
    durationMinutes: null,
    sourceRuleIds: ["fixture-rule"]
  }],
  ruleDecisions: []
};

const assessment: StaffWorkOrderAssessment = {
  status: "blocked_unverified_rules",
  issues: [{ code: "mix_rule_blocked", path: "mixes.0", message: "Fixture evidence is not approved." }],
  staffCanExecute: false
};

describe("staff work-order presentation", () => {
  it("formats masses in grams and preserves separate ingredient lines", () => {
    const sheet = buildStaffWorkOrderSheet(order, assessment);
    expect(sheet.mixes[0]?.ingredients.map((line) => line.grams)).toEqual(["30.00", "30.00"]);
    expect(sheet.mixes[0]?.ratio).toBe("1:1");
    expect(sheet.mixes[0]?.colorMassGrams).toBe("30.00");
    expect(sheet.mixes[0]?.oxidantMassGrams).toBe("30.00");
  });

  it("sorts stages and preserves null durations instead of inventing timing", () => {
    const sheet = buildStaffWorkOrderSheet(order, assessment);
    expect(sheet.stages.map((stage) => stage.order)).toEqual([1, 2]);
    expect(sheet.stages[1]?.duration).toBeNull();
  });

  it("surfaces blockers and never authorizes formula generation or execution", () => {
    const sheet = buildStaffWorkOrderSheet(order, assessment);
    expect(sheet.blockers).toContain("Fixture evidence is not approved.");
    expect(sheet.formulaGenerationAllowed).toBe(false);
    expect(sheet.staffCanExecute).toBe(false);
  });
});
