import { describe, expect, it } from "vitest";
import {
  validateResearchAuditPackageSchema
} from "../../backend/api/src/elgon-research-audit-package-schema-validation.js";
import { validateResearchAuditPackage } from "../../backend/api/src/elgon-research-audit-package-intake-validation.js";

function validPackage(): Record<string, unknown> {
  return {
    researchScope: { referenceMarket: "IT" },
    sources: [{ sourceId: "source-a", title: "Manufacturer source", publisher: "Elgon" }],
    productLines: [{ productLineId: "moda-styling", sourceIds: ["source-a"] }],
    products: [{ productId: "product-a", productLineId: "moda-styling", sourceIds: ["source-a"] }],
    shades: [{ shadeId: "shade-a", productLineId: "moda-styling", productId: "product-a", sourceIds: ["source-a"] }],
    claims: [
      { claimId: "claim-a", productLineId: "moda-styling", sourceIds: ["source-a"], productIds: ["product-a"] },
      { claimId: "claim-b", productLineId: "moda-styling", sourceIds: ["source-a"], productIds: ["product-a"] }
    ],
    rules: [{
      ruleId: "candidate-a",
      productLineId: "moda-styling",
      sourceIds: ["source-a"],
      claimIds: ["claim-a"],
      approved_for_formula_execution: false
    }],
    contradictions: [{
      contradictionId: "conflict-a",
      sourceIds: ["source-a"],
      claimIds: ["claim-a", "claim-b"]
    }],
    gaps: [{ gapId: "gap-a", claimIds: ["claim-a"] }],
    manufacturerQuestions: [{ questionId: "question-a", gapIds: ["gap-a"] }],
    safetyRequirements: [{ requirementId: "safety-a", productLineId: "moda-styling", sourceIds: ["source-a"] }]
  };
}

describe("Elgon canonical research package JSON Schema", () => {
  it("accepts the complete canonical envelope and all ten collections", () => {
    expect(validateResearchAuditPackageSchema(validPackage())).toEqual({ valid: true, errors: [] });
    expect(validateResearchAuditPackage(validPackage())).toEqual({ valid: true, errors: [] });
  });

  it("runs cross-collection checks only after schema validation succeeds", () => {
    const value = validPackage();
    value.products = [{ productId: "product-a", productLineId: "moda-styling", sourceIds: ["missing-source"] }];
    expect(validateResearchAuditPackage(value)).toMatchObject({
      valid: false,
      errors: [{ code: "unknown_reference", path: "products[0].sourceIds[0]" }]
    });
  });

  it("rejects an identifier that exists only in a different collection", () => {
    const value = validPackage();
    value.products = [{
      productId: "product-a",
      productLineId: "moda-styling",
      sourceIds: ["candidate-a"]
    }];
    expect(validateResearchAuditPackage(value)).toMatchObject({
      valid: false,
      errors: [{ code: "unknown_reference", path: "products[0].sourceIds[0]" }]
    });
  });

  it("rejects a non-Italian reference market", () => {
    const value = validPackage();
    value.researchScope = { referenceMarket: "JO" };
    expect(validateResearchAuditPackageSchema(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ code: "schema_validation_failed", path: "/researchScope/referenceMarket", keyword: "const" })
      ])
    });
  });

  it("rejects missing collections and malformed required fields", () => {
    const value = validPackage();
    delete value.shades;
    value.products = [{ productId: "product-a", productLineId: 7, sourceIds: [] }];
    expect(validateResearchAuditPackageSchema(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ path: "$", keyword: "required" }),
        expect.objectContaining({ path: "/products/0/productLineId", keyword: "type" }),
        expect.objectContaining({ path: "/products/0/sourceIds", keyword: "minItems" })
      ])
    });
  });

  it("rejects executable or unspecified technical rule candidates", () => {
    const value = validPackage();
    value.rules = [{
      ruleId: "candidate-a",
      productLineId: "moda-styling",
      sourceIds: ["source-a"],
      claimIds: ["claim-a"],
      approved_for_formula_execution: true
    }];
    expect(validateResearchAuditPackageSchema(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ path: "/rules/0/approved_for_formula_execution", keyword: "const" })
      ])
    });
  });

  it("rejects duplicate IDs within list-valued relationships", () => {
    const value = validPackage();
    value.productLines = [{ productLineId: "moda-styling", sourceIds: ["source-a", "source-a"] }];
    expect(validateResearchAuditPackageSchema(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ path: "/productLines/0/sourceIds", keyword: "uniqueItems" })
      ])
    });
  });

  it("preserves source and record metadata not yet represented by the contract", () => {
    const value = validPackage();
    value.sources = [{ sourceId: "source-a", immutableArtifact: { sha256: "abc", originalFields: ["x"] } }];
    expect(validateResearchAuditPackageSchema(value)).toEqual({ valid: true, errors: [] });
  });

  it("rejects contradictions that do not identify two distinct claims", () => {
    const value = validPackage();
    value.contradictions = [{ contradictionId: "conflict-a", sourceIds: ["source-a"], claimIds: ["claim-a"] }];
    expect(validateResearchAuditPackageSchema(value)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ path: "/contradictions/0/claimIds", keyword: "minItems" })
      ])
    });
  });
});
