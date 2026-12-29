import { describe, expect, it } from "vitest";
import {
  assessStaffWorkOrder,
  formatMassGrams,
  type StaffWorkOrder
} from "../../src/domain/formula/staff-work-order.js";

const baseOrder = (): StaffWorkOrder => ({
  schemaVersion: 1,
  id: "work-001",
  diagnosisId: "diagnosis-001",
  market: "JO",
  productLineId: "moda-styling-125ml",
  mixes: [{
    id: "roots",
    label: "Root mix",
    zone: "roots",
    ingredients: [
      { id: "shade-a", kind: "shade", productCode: "fixture-shade", label: "Fixture shade", massMg: 40_000, strength: null },
      { id: "oxidant-a", kind: "oxidant", productCode: "fixture-oxidant", label: "Fixture oxidant", massMg: 40_000, strength: "fixture only" }
    ],
    colorMassMg: 40_000,
    oxidantMassMg: 40_000,
    ratio: { colorParts: 1, oxidantParts: 1 },
    oxidantStrength: "fixture only",
    sourceRuleIds: ["fixture-rule"]
  }],
  stages: [{
    order: 1,
    kind: "color_application",
    instruction: "Fixture instruction; not a salon protocol.",
    zones: ["roots"],
    mixIds: ["roots"],
    durationMinutes: { min: 1, max: 1 },
    sourceRuleIds: ["fixture-rule"]
  }],
  ruleDecisions: [{
    ruleId: "fixture-rule",
    decision: { executable: true, reason: "PROFESSIONAL_REVIEW" }
  }]
});

describe("staff work order output contract", () => {
  it("accepts a structurally complete illustrative order for professional review only", () => {
    const result = assessStaffWorkOrder(baseOrder());
    expect(result).toEqual({ status: "draft_for_professional_review", issues: [], staffCanExecute: false });
  });

  it("blocks a mix when its technical rule is not authorized", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      ruleDecisions: [{ ruleId: "fixture-rule", decision: { executable: false, reason: "MARKET_NOT_APPROVED" } }]
    };
    expect(assessStaffWorkOrder(order).status).toBe("blocked_unverified_rules");
  });

  it("rejects duplicate rule decisions even when the first decision is permissive", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      ruleDecisions: [
        { ruleId: "fixture-rule", decision: { executable: true, reason: "PROFESSIONAL_REVIEW" } },
        { ruleId: "fixture-rule", decision: { executable: false, reason: "MARKET_NOT_APPROVED" } }
      ]
    };
    const result = assessStaffWorkOrder(order);
    expect(result.status).toBe("invalid");
    expect(result.issues.some((issue) => issue.code === "duplicate_rule_decision_id")).toBe(true);
    expect(result.staffCanExecute).toBe(false);
  });

  it("rejects a blank rule decision ID even when a blank source reference matches it", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      mixes: [{ ...base.mixes[0]!, sourceRuleIds: [""] }],
      stages: [{ ...base.stages[0]!, sourceRuleIds: [""] }],
      ruleDecisions: [{ ruleId: " ", decision: { executable: true, reason: "PROFESSIONAL_REVIEW" } }]
    };
    const result = assessStaffWorkOrder(order);
    expect(result.status).toBe("invalid");
    expect(result.issues.some((issue) => issue.code === "invalid_rule_decision_id")).toBe(true);
    expect(result.staffCanExecute).toBe(false);
  });

  it("blocks missing source rules instead of inventing a recipe", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      mixes: [{ ...base.mixes[0]!, sourceRuleIds: [] }]
    };
    expect(assessStaffWorkOrder(order).issues.some((issue) => issue.code === "mix_rule_missing")).toBe(true);
  });

  it("checks that displayed oxidant grams match the explicit ratio", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      mixes: [{
        ...base.mixes[0]!,
        ingredients: [
          base.mixes[0]!.ingredients[0]!,
          { ...base.mixes[0]!.ingredients[1]!, massMg: 30_000 }
        ],
        oxidantMassMg: 30_000
      }]
    };
    expect(assessStaffWorkOrder(order).issues.some((issue) => issue.code === "ratio_mismatch")).toBe(true);
  });

  it("requires ordered, complete application stages", () => {
    const base = baseOrder();
    const order: StaffWorkOrder = {
      ...base,
      stages: [{ ...base.stages[0]!, order: 2 }]
    };
    expect(assessStaffWorkOrder(order).issues.some((issue) => issue.code === "stage_order_invalid")).toBe(true);
  });

  it("formats integer milligrams as grams without floating-point arithmetic", () => {
    expect(formatMassGrams(40_000)).toBe("40.00");
    expect(formatMassGrams(1_250)).toBe("1.25");
    expect(() => formatMassGrams(-1)).toThrow(RangeError);
  });

  it("never authorizes staff execution, even when every fixture rule passes", () => {
    expect(assessStaffWorkOrder(baseOrder()).staffCanExecute).toBe(false);
  });
});
