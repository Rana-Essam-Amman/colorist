import { describe, expect, it } from "vitest";
import { evaluateRuleActivation, type GovernedRule } from "../../src/domain/rules/provenance.js";

const baseRule: GovernedRule<number> = {
  id: "elgon-standard-ratio",
  brandId: "elgon",
  productLineId: "moda-styling-125ml",
  status: "manufacturer_verified",
  value: 1
};

describe("evaluateRuleActivation", () => {
  it("requires source provenance for manufacturer rules", () => {
    expect(evaluateRuleActivation(baseRule)).toEqual({
      allowed: false,
      reason: "MISSING_PROVENANCE"
    });
  });

  it("allows a manufacturer rule with a complete source locator", () => {
    expect(evaluateRuleActivation({
      ...baseRule,
      source: {
        title: "Manufacturer technical manual",
        url: "https://example.invalid/manual.pdf",
        revision: "2026-01",
        accessedOn: "2026-11-28",
        locator: "Page 4, mixing table"
      }
    })).toEqual({ allowed: true, reason: "VERIFIED_SOURCE" });
  });

  it("never activates experimental rules", () => {
    expect(evaluateRuleActivation({ ...baseRule, status: "experimental" })).toEqual({
      allowed: false,
      reason: "EXPERIMENTAL_RULE"
    });
  });

  it("requires a named reviewer for professionally reviewed rules", () => {
    expect(evaluateRuleActivation({ ...baseRule, status: "professionally_reviewed" })).toEqual({
      allowed: false,
      reason: "MISSING_PROVENANCE"
    });
    expect(evaluateRuleActivation({
      ...baseRule,
      status: "professionally_reviewed",
      reviewer: "Qualified color professional"
    })).toEqual({ allowed: true, reason: "PROFESSIONAL_REVIEW" });
  });
});
