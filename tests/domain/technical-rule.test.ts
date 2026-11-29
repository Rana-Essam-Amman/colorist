import { describe, expect, it } from "vitest";
import {
  evaluateTechnicalRule,
  type TechnicalRule,
  type TechnicalRuleContext
} from "../../src/domain/rules/technical-rule.js";

const baseRule: TechnicalRule<{ readonly fixture: true }> = {
  id: "fixture-only-not-a-chemical-rule",
  brandId: "elgon",
  productLineId: "moda-styling-125ml",
  status: "manufacturer_verified",
  evidence: {
    documentTitle: "Synthetic test fixture — not a chemical instruction",
    sourceUrl: "https://elgoncosmetic.com/products/moda-e-styling",
    sourceRevision: "fixture-revision-1",
    locator: "Synthetic fixture locator; not a manufacturer claim",
    accessedOn: "2026-11-28",
    sourceMarket: "IT",
    productLineId: "moda-styling-125ml"
  },
  applicableMarkets: ["IT"],
  services: ["full_color"],
  zones: ["roots"],
  requiredInputs: ["startingLevel", "targetLevel"],
  payload: { fixture: true }
};

const baseContext: TechnicalRuleContext = {
  market: "IT",
  productLineId: "moda-styling-125ml",
  service: "full_color",
  zone: "roots",
  suppliedInputs: { startingLevel: 5, targetLevel: 6 }
};

describe("evaluateTechnicalRule", () => {
  it("allows a manufacturer-evidenced rule only for an explicitly approved market", () => {
    expect(evaluateTechnicalRule(baseRule, baseContext)).toEqual({
      executable: true,
      reason: "MANUFACTURER_EVIDENCE"
    });
  });

  it("accepts the exact official Elgon Moda&Styling chart URL, including its version query", () => {
    const chartRule: TechnicalRule<{ readonly fixture: true }> = {
      ...baseRule,
      evidence: {
        ...baseRule.evidence,
        sourceUrl: "https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf?v=1672736722"
      }
    };
    expect(evaluateTechnicalRule(chartRule, baseContext)).toEqual({
      executable: true,
      reason: "MANUFACTURER_EVIDENCE"
    });
  });

  it("rejects a different Shopify-hosted PDF even when it uses the approved CDN host", () => {
    const unrelatedChart: TechnicalRule<{ readonly fixture: true }> = {
      ...baseRule,
      evidence: {
        ...baseRule.evidence,
        sourceUrl: "https://cdn.shopify.com/s/files/1/0643/9390/4380/files/another-chart.pdf"
      }
    };
    expect(evaluateTechnicalRule(unrelatedChart, baseContext)).toMatchObject({
      executable: false,
      reason: "MISSING_EVIDENCE",
      detail: "manufacturer_source_not_official"
    });
  });

  it("does not assume Italian source evidence is automatically valid in Jordan", () => {
    expect(evaluateTechnicalRule(baseRule, {
      ...baseContext,
      market: "JO"
    })).toEqual({ executable: false, reason: "MARKET_NOT_APPROVED" });
  });

  it("requires a named professional reviewer before an Italian source rule is used in Jordan", () => {
    const jordanReviewedRule: TechnicalRule<{ readonly fixture: true }> = {
      ...baseRule,
      status: "professionally_reviewed",
      applicableMarkets: ["JO"],
      reviewer: "Qualified color professional"
    };
    expect(evaluateTechnicalRule(jordanReviewedRule, {
      ...baseContext,
      market: "JO"
    })).toEqual({ executable: true, reason: "PROFESSIONAL_REVIEW" });
  });

  it("rejects a non-manufacturer URL even when the rule claims manufacturer verification", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, sourceUrl: "https://example.invalid/source.pdf" }
    }, baseContext)).toEqual({
      executable: false,
      reason: "MISSING_EVIDENCE",
      detail: "manufacturer_source_not_official"
    });
  });

  it("rejects unknown source revisions and impossible access dates", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, sourceRevision: "unknown" }
    }, baseContext)).toMatchObject({ executable: false, reason: "MISSING_EVIDENCE" });

    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, accessedOn: "2026-02-30" }
    }, baseContext)).toMatchObject({ executable: false, reason: "MISSING_EVIDENCE" });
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

  it("rejects blank, non-finite, and structured values for scalar rule inputs", () => {
    for (const invalid of ["   ", Number.NaN, Number.POSITIVE_INFINITY, {}, []]) {
      expect(evaluateTechnicalRule(baseRule, {
        ...baseContext,
        suppliedInputs: { startingLevel: invalid, targetLevel: 6 }
      })).toMatchObject({
        executable: false,
        reason: "INVALID_REQUIRED_INPUT",
        detail: "startingLevel"
      });
    }
  });

  it("preserves false as a valid explicit boolean input", () => {
    const booleanRule: TechnicalRule<{ readonly fixture: true }> = {
      ...baseRule,
      requiredInputs: ["resistantOrCoarse"]
    };
    expect(evaluateTechnicalRule(booleanRule, {
      ...baseContext,
      suppliedInputs: { resistantOrCoarse: false }
    })).toEqual({ executable: true, reason: "MANUFACTURER_EVIDENCE" });
  });

  it("rejects empty rule scope metadata", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      services: []
    }, baseContext)).toMatchObject({ executable: false, reason: "INVALID_RULE_SCOPE" });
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
  });

  it("rejects incomplete evidence", () => {
    expect(evaluateTechnicalRule({
      ...baseRule,
      evidence: { ...baseRule.evidence, sourceRevision: "" }
    }, baseContext)).toMatchObject({ executable: false, reason: "MISSING_EVIDENCE" });
  });
});
