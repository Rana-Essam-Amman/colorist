import { describe, expect, it } from "vitest";
import {
  evaluateTechnicalRule,
  type TechnicalRule,
  type TechnicalRuleContext
} from "../../src/domain/rules/technical-rule.js";

const baseRule: TechnicalRule<{ readonly ratio: string }> = {
  id: "example-rule-not-a-chemical-recommendation",
  brandId: "elgon",
  productLineId: "moda-styling-125ml",
  status: "manufacturer_verified",
  evidence: {
    documentTitle: "Illustrative manufacturer source",
    sourceUrl: "https://example.invalid/source.pdf",
    sourceRevision: "revision-1",
    locator: "Page 1, illustrative test fixture",
    accessedOn: "2026-11-28",
    market: "IT",
    productLineId: "moda-styling-125ml"
  },
  services: ["full_color"],
  zones: ["roots"],
  requiredInputs: ["startingLevel", "targetLevel"],
  payload: { ratio: "fixture-only" }
};

const baseContext: TechnicalRuleContext = {
  market: "IT",
  productLineId: "moda-styling-125ml",
  service: "full_color",
  zone: "roots",
  suppliedInputs: { startingLevel: 5, targetLevel: 6 }
};

describe("evaluateTechnicalRule", () => {
  it("allows a manufacturer-evidenced rule only for its declared context", () => {
    expect(evaluateTechnicalRule(baseRule, baseContext)).toEqual({
      executable: true,
      reason: "MANUFACTURER_EVIDENCE"
    });
  });

  it("rejects rules whose market differs from the consultation", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, market: "IT" }
    }, { ...baseContext, market: "IT" })).toEqual({
      executable: true,
      reason: "MANUFACTURER_EVIDENCE"
    });
  });

  it("rejects an unsupported service or hair zone", () => {
    expect(evaluateTechnicalRule(baseRule, {
      ...baseContext,
      service: "balayage"
    })).toMatchObject({ executable: false, reason: "SERVICE_NOT_SUPPORTED" });

    expect(evaluateTechnicalRule(baseRule, {
      ...baseContext,
      zone: "ends"
    })).toMatchObject({ executable: false, reason: "ZONE_NOT_SUPPORTED" });
  });

  it("requires every declared input", () => {
    expect(evaluateTechnicalRule(baseRule, {
      ...baseContext,
      suppliedInputs: { startingLevel: 5 }
    })).toEqual({
      executable: false,
      reason: "MISSING_REQUIRED_INPUT",
      detail: "targetLevel"
    });
  });

  it("never executes experimental or retired rules", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      status: "experimental"
    }, baseContext)).toMatchObject({ executable: false, reason: "EXPERIMENTAL_RULE" });

    expect(evaluateTechnicalRule({
      ...baseRule,
      status: "retired"
    }, baseContext)).toMatchObject({ executable: false, reason: "RETIRED_RULE" });
  });

  it("requires a named reviewer for professionally reviewed rules", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      status: "professionally_reviewed"
    }, baseContext)).toMatchObject({ executable: false, reason: "MISSING_REVIEWER" });

    expect(evaluateTechnicalRule({
      ...baseRule,
      status: "professionally_reviewed",
      reviewer: "Qualified color professional"
    }, baseContext)).toEqual({
      executable: true,
      reason: "PROFESSIONAL_REVIEW"
    });
  });

  it("rejects incomplete evidence", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, sourceRevision: "" }
    }, baseContext)).toMatchObject({ executable: false, reason: "MISSING_EVIDENCE" });
  });
});
