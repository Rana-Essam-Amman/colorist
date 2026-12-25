import { describe, expect, it } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { deriveChemicalBrain } from "../../src/domain/formula/chemical-brain.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";

const availableCatalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function input(overrides: Partial<Parameters<typeof solveDyeFormula>[0]> = {}) {
  return {
    serviceType: "DYE",
    currentHairColor: "5",
    targetLevel: 6,
    targetReflection: "NATURAL" as const,
    greyPercentage: 0,
    greyCoverageStrategy: null,
    stubbornGrey: false,
    porosity: "NORMAL" as const,
    totalDyeGrams: 60,
    availableCatalogCodes,
    ...overrides,
  };
}

describe("DYE formula solver extraction boundary", () => {
  it("matches existing Chemical Brain for a no-grey natural target", () => {
    const args = input();
    const actual = solveDyeFormula(args);
    const legacy = deriveChemicalBrain({
      currentHairColor: args.currentHairColor,
      targetColor: String(args.targetLevel),
      greyPercentage: 0,
      porosity: args.porosity,
      stubbornGrey: false,
    });
    expect(actual.status).toBe("selected");
    expect(actual.components.map(({ code, percent }) => [code, percent]))
      .toEqual(legacy.formula?.map((part) => [part.code, part.fraction.numerator / part.fraction.denominator * 100]));
    expect(actual.components.reduce((sum, part) => sum + part.percent, 0)).toBe(100);
    expect(actual.components.reduce((sum, part) => sum + part.gramsProvisional, 0)).toBe(60);
  });

  it.each([
    [20, "GREY_BLENDING", ["6"]],
    [55, "GREY_BLENDING", ["6", "6"]],
    [85, "FULL_COVERAGE", ["6", "6"]],
  ] as const)("preserves existing grey-band output at %s%%", (greyPercentage, greyCoverageStrategy) => {
    const result = solveDyeFormula(input({ greyPercentage, greyCoverageStrategy }));
    expect(result.status).toBe("selected");
    expect(result.components.reduce((sum, part) => sum + part.percent, 0)).toBe(100);
    expect(result.components.reduce((sum, part) => sum + part.gramsProvisional, 0)).toBe(60);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("preserves the existing fractional-level interpolation and fraction multiplication", () => {
    const args = input({ targetLevel: 6.5, targetReflection: "/1" });
    const result = solveDyeFormula(args);
    const legacy = deriveChemicalBrain({
      currentHairColor: args.currentHairColor,
      targetColor: "6.5/1",
      greyPercentage: 0,
      porosity: args.porosity,
    });
    expect(result.status).toBe("selected");
    expect(result.components.map((part) => part.code)).toEqual(legacy.formula?.map((part) => part.code));
    expect(result.components.reduce((sum, part) => sum + part.gramsProvisional, 0)).toBe(60);
  });

  it("returns an explicit NOT_IN_CATALOG block rather than substituting a shade", () => {
    const result = solveDyeFormula(input({ targetLevel: 12, targetReflection: "/999" }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("NOT_IN_CATALOG");
    expect(result.components).toEqual([]);
  });

  it("preserves upstream assessment and block decisions without rewriting their reasons", () => {
    const assessment = solveDyeFormula(input({
      existingDecision: { status: "assessment_required", reasonCodes: ["REPIGMENTATION_REQUIRED"], warningCodes: [] },
    }));
    expect(assessment.status).toBe("assessment_required");
    expect(assessment.reasonCodes).toEqual(["REPIGMENTATION_REQUIRED"]);
    const blocked = solveDyeFormula(input({
      existingDecision: { status: "blocked", reasonCodes: ["ZERO_ZERO_CORRECTOR_CONFLICT"], warningCodes: ["EXISTING_WARNING"] },
    }));
    expect(blocked.status).toBe("blocked");
    expect(blocked.reasonCodes).toEqual(["ZERO_ZERO_CORRECTOR_CONFLICT"]);
    expect(blocked.warningCodes).toEqual(["EXISTING_WARNING"]);
  });

  it("keeps execution and confirmed developer grams closed", () => {
    const result = solveDyeFormula(input({ totalDyeGrams: 30.3 }));
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.components.reduce((sum, part) => sum + part.gramsProvisional, 0)).toBe(30.3);
  });
});
