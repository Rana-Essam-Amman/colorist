import { describe, expect, it } from "vitest";
import { validateResearchAuditPackageReferences } from "../../backend/api/src/elgon-research-audit-package-validation.js";

function auditPackage(): Record<string, unknown> {
  return {
    researchScope: { referenceMarket: "IT" },
    sources: [{ sourceId: "source-a" }],
    productLines: [{ productLineId: "moda-styling", sourceIds: ["source-a"] }],
    products: [{ productId: "product-a", productLineId: "moda-styling", sourceIds: ["source-a"] }],
    shades: [{ shadeId: "shade-a", productLineId: "moda-styling", productId: "product-a", sourceIds: ["source-a"] }],
    claims: [
      { claimId: "claim-a", productLineId: "moda-styling", sourceIds: ["source-a"], productIds: ["product-a"] },
      { claimId: "claim-b", productLineId: "moda-styling", sourceIds: ["source-a"] }
    ],
    rules: [{
      ruleId: "candidate-a",
      productLineId: "moda-styling",
      sourceIds: ["source-a"],
      claimIds: ["claim-a"],
      approved_for_formula_execution: false
    }],
    contradictions: [{ contradictionId: "conflict-a", sourceIds: ["source-a"], claimIds: ["claim-a", "claim-b"] }],
    gaps: [{ gapId: "gap-a", claimIds: ["claim-a"] }],
    manufacturerQuestions: [{ questionId: "question-a", gapIds: ["gap-a"] }],
    safetyRequirements: [{ requirementId: "safety-a", productLineId: "moda-styling", sourceIds: ["source-a"] }]
  };
}

describe("quarantined Elgon research audit package references", () => {
  it("accepts a complete Italian package with internally resolving references", () => {
    expect(validateResearchAuditPackageReferences(auditPackage())).toEqual({ valid: true, errors: [] });
  });

  it("rejects a package that changes the adopted reference market", () => {
    const value = auditPackage();
    value.researchScope = { referenceMarket: "JO" };
    expect(validateResearchAuditPackageReferences(value)).toMatchObject({
      valid: false,
      errors: [{ code: "invalid_reference_market", path: "researchScope.referenceMarket" }]
    });
  });

  it("rejects duplicate IDs and dangling cross-dataset references", () => {
    const value = auditPackage();
    value.sources = [{ sourceId: "source-a" }, { sourceId: "source-a" }];
    value.products = [{ productId: "product-a", productLineId: "missing-line", sourceIds: ["missing-source"] }];
    expect(validateResearchAuditPackageReferences(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        { code: "duplicate_record_id", path: "sources" },
        { code: "unknown_reference", path: "products[0].productLineId" },
        { code: "unknown_reference", path: "products[0].sourceIds[0]" }
      ])
    });
  });

  it("rejects technical rule candidates that claim execution approval", () => {
    const value = auditPackage();
    value.rules = [{
      ruleId: "candidate-a",
      productLineId: "moda-styling",
      sourceIds: ["source-a"],
      claimIds: ["claim-a"],
      approved_for_formula_execution: true
    }];
    expect(validateResearchAuditPackageReferences(value)).toMatchObject({
      valid: false,
      errors: [{ code: "invalid_execution_approval", path: "rules[0].approved_for_formula_execution" }]
    });
  });

  it("rejects contradictions that do not identify two distinct known claims", () => {
    const value = auditPackage();
    value.contradictions = [{ contradictionId: "conflict-a", sourceIds: ["source-a"], claimIds: ["claim-a", "claim-a"] }];
    expect(validateResearchAuditPackageReferences(value)).toMatchObject({
      valid: false,
      errors: [{ code: "missing_reference", path: "contradictions[0].claimIds" }]
    });
  });

  it("fails closed for missing collections and malformed records", () => {
    const value = auditPackage();
    value.shades = [{}];
    delete value.safetyRequirements;
    expect(validateResearchAuditPackageReferences(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        { code: "invalid_record_id", path: "shades[0].shadeId" },
        { code: "invalid_collection", path: "safetyRequirements" }
      ])
    });
  });
});
