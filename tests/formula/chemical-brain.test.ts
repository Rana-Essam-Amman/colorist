import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { deriveChemicalBrain, APPROVED_FOR_FORMULA_EXECUTION } from "../../src/domain/formula/chemical-brain";
import { compareDerivedResultWithReelLogic } from "../../src/domain/formula/chemical-brain-reel-validation";
import modaCatalog from "../../data/elgon/italy/moda-styling.catalog.json";

const catalogCodes = new Set(
  modaCatalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code),
);

const base = {
  currentHairColor: "5",
  greyPercentage: 0,
  porosity: "NORMAL" as const,
  greyCoverageStrategy: "GREY_BLENDING" as const,
};

describe("Chemical Brain: catalog-bounded fractional derivation", () => {
  it("derives 6.5 as one half level 6 and one half level 7", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6.5" });
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6", { numerator: 1, denominator: 2 }],
      ["7", { numerator: 1, denominator: 2 }],
    ]);
  });

  it("derives 6.25 as three quarters level 6 and one quarter level 7", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6.25" });
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6", { numerator: 3, denominator: 4 }],
      ["7", { numerator: 1, denominator: 4 }],
    ]);
  });

  it("returns an exact target shade directly when it is listed", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6/81" });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((item) => item.code)).toEqual(["6/81"]);
    expect(result.formula?.[0]?.fraction).toEqual({ numerator: 1, denominator: 1 });
  });

  it("uses only catalogued /00 shades for fractional levels with grey", () => {
    const result = deriveChemicalBrain({ ...base, greyPercentage: 35, targetColor: "6.25" });
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/00", { numerator: 3, denominator: 4 }],
      ["7/00", { numerator: 1, denominator: 4 }],
    ]);
  });

  it("keeps an exact reflective target at full target share through 40% grey", () => {
    const result = deriveChemicalBrain({ ...base, greyPercentage: 30, targetColor: "6/81" });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/81", { numerator: 1, denominator: 1 }],
    ]);
    expect(result.trace.some((item) => item.rule === "GREY_COVERAGE_ADOPTED_INTERNAL_RULE")).toBe(true);
  });

  it("requires a repigmentation assessment when the target is more than two tones darker", () => {
    const result = deriveChemicalBrain({
      ...base,
      currentHairColor: "9",
      targetColor: "6.5/85",
    });
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "REPIGMENTATION_ASSESSMENT_REQUIRED")).toBe(true);
    expect(result.explanation.join(" ")).toContain("darker");
    expect(result.explanation.join(" ")).toContain("repigmentation");
    expect(result.explanation.join(" ")).not.toContain("lightening assessment");
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("allows exactly two tones of darkening and derives the requested /85 pair", () => {
    const result = deriveChemicalBrain({
      ...base,
      currentHairColor: "8.5",
      targetColor: "6.5/85",
    });
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/85", { numerator: 1, denominator: 2 }],
      ["7/85", { numerator: 1, denominator: 2 }],
    ]);
    expect(result.trace.some((item) => item.rule === "REPIGMENTATION_ASSESSMENT_REQUIRED")).toBe(false);
  });

  it("requires a repigmentation assessment when darkening exceeds two tones", () => {
    const result = deriveChemicalBrain({
      ...base,
      currentHairColor: "8.75",
      targetColor: "6.5/85",
    });
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "REPIGMENTATION_ASSESSMENT_REQUIRED")).toBe(true);
  });

  it("rejects a target shade code not present in the Moda&Styling catalog", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6/999" });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
  });

  it("blocks unknown porosity without guessing a chemical adjustment", () => {
    const result = deriveChemicalBrain({ ...base, porosity: "UNKNOWN", targetColor: "6.5" });
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("keeps the same reflection on both catalogued levels for fractional reflective targets", () => {
    const half = deriveChemicalBrain({ ...base, targetColor: "6.5/85" });
    expect(half.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(half.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/85", { numerator: 1, denominator: 2 }],
      ["7/85", { numerator: 1, denominator: 2 }],
    ]);

    const quarter = deriveChemicalBrain({ ...base, targetColor: "6.25/81" });
    expect(quarter.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(quarter.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/81", { numerator: 3, denominator: 4 }],
      ["7/81", { numerator: 1, denominator: 4 }],
    ]);
  });

  it("dilutes an intense reflection with natural shade for high porosity", () => {
    const result = deriveChemicalBrain({ ...base, porosity: "HIGH", targetColor: "6/55" });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/55", { numerator: 1, denominator: 2 }],
      ["6", { numerator: 1, denominator: 2 }],
    ]);
    expect(result.formula?.every((item) => item.explanation.length > 0)).toBe(true);
    expect(result.explanation.join(" ")).toContain("High porosity");
    expect(result.trace.some((item) => item.rule === "POROSITY_INTENSIVE_REFLECTION")).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });


  it("increases the intense reflection share for low porosity", () => {
    const result = deriveChemicalBrain({ ...base, porosity: "LOW", targetColor: "6/55" });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((item) => [item.code, item.fraction])).toEqual([
      ["6/55", { numerator: 3, denominator: 4 }],
      ["6", { numerator: 1, denominator: 4 }],
    ]);
    expect(result.formula?.every((item) => item.explanation.length > 0)).toBe(true);
    expect(result.explanation.join(" ")).toContain("Low porosity");
    expect(result.trace.some((item) => item.rule === "POROSITY_INTENSIVE_REFLECTION")).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("returns NOT IN CATALOG before repigmentation assessment when a fractional output code is missing", () => {
    const result = deriveChemicalBrain({ ...base, currentHairColor: "6", targetColor: "2.5" });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK")).toBe(true);
    expect(result.trace.some((item) => item.rule === "REPIGMENTATION_ASSESSMENT_REQUIRED")).toBe(false);
  });

  it("reaches repigmentation assessment only after the required output codes pass catalog validation", () => {
    const result = deriveChemicalBrain({ ...base, currentHairColor: "9", targetColor: "6.5/85" });
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK")).toBe(false);
    expect(result.trace.some((item) => item.rule === "REPIGMENTATION_ASSESSMENT_REQUIRED")).toBe(true);
  });

  it("ensures every code in every generated mix exists in the complete Moda&Styling shade inventory", () => {
    const inputs = [
      { ...base, targetColor: "6.5" },
      { ...base, targetColor: "6.25" },
      { ...base, targetColor: "6/81" },
      { ...base, greyPercentage: 35, targetColor: "6.25" },
      { ...base, greyPercentage: 0, targetColor: "9.75" },
    ];
    for (const input of inputs) {
      const result = deriveChemicalBrain(input);
      for (const component of result.formula ?? []) {
        expect(catalogCodes.has(component.code), `Output code not in Moda&Styling catalog: ${component.code}`).toBe(true);
      }
    }
  });

  it("keeps the reel examples out of calculation and compares only against Reel #3 afterward", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6.25" });
    expect(result.trainingExamplesUsedForCalculation).toBe(false);
    const comparison = compareDerivedResultWithReelLogic(result);
    expect(comparison.comparedReferenceId).toBe("USER-IG-MIX-003");
    expect(comparison.excludedReferenceIds).toEqual([
      "USER-IG-MIX-001", "USER-IG-MIX-002", "USER-IG-MIX-004",
    ]);
    expect(comparison.status).toBe("DIFFERENT");
    expect(comparison.detail).toContain("لا تعدّل");
  });

  it("does not import reel evidence into the calculation source file", () => {
    const source = readFileSync(resolve(process.cwd(), "src/domain/formula/chemical-brain.ts"), "utf8");
    expect(source).not.toContain("user-verified-instagram");
    expect(source).not.toContain("instagram.com");
    expect(source).not.toContain("USER-IG-MIX");
  });

  it.each([
    {
      greyPercentage: 40,
      expected: [["6/85", 1, 2], ["7/85", 1, 2]],
    },
    {
      greyPercentage: 41,
      expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]],
    },
    {
      greyPercentage: 70,
      expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]],
    },
    {
      greyPercentage: 71,
      expected: [["6/85", 1, 4], ["6/00", 1, 4], ["7/85", 1, 4], ["7/00", 1, 4]],
    },
  ])("applies GREY_BLENDING and records its distribution at $greyPercentage% grey", ({ greyPercentage, expected }) => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5/85",
      greyPercentage,
      porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((item) => [
      item.code,
      item.fraction.numerator,
      item.fraction.denominator,
    ])).toEqual(expected);
    expect(result.formula?.reduce(
      (sum, item) => sum + item.fraction.numerator / item.fraction.denominator,
      0,
    )).toBeCloseTo(1, 8);
    expect(result.approvedForFormulaExecution).toBe(false);
    const distributionTrace = result.trace.find((item) => item.rule === "GREY_COVERAGE_ADOPTED_INTERNAL_RULE");
    expect(distributionTrace?.detail).toContain("Strategy GREY_BLENDING");
    const naturalShare = greyPercentage <= 40 ? 0 : greyPercentage <= 70 ? 25 : 50;
    expect(distributionTrace?.detail).toContain(`natural share ${naturalShare}%`);
  });

  it("returns NOT IN CATALOG when a required ordinary natural shade is absent", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "12/1",
      targetColor: "12/1",
      greyPercentage: 41,
      porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK")).toBe(true);
    expect(result.trace.some((item) => item.rule === "LEVEL_DISTANCE")).toBe(false);
  });

  it("checks required intensive-natural catalog codes before the level-distance gate", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "4.5/85",
      greyPercentage: 71,
      porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK")).toBe(true);
    expect(result.trace.some((item) => item.rule === "LEVEL_DISTANCE")).toBe(false);
  });

  it("blocks an undefined porosity and grey natural-stacking interaction", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5/55",
      greyPercentage: 41,
      porosity: "HIGH",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "POROSITY_GREY_INTERACTION")).toBe(true);
  });

  it("requires an explicit strategy for any positive grey percentage", () => {
    const result = deriveChemicalBrain({ currentHairColor: "5", targetColor: "6/85", greyPercentage: 30, porosity: "NORMAL" });
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "GREY_STRATEGY_REQUIRED")).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("ignores a stale strategy when grey is zero", () => {
    const without = deriveChemicalBrain({ ...base, targetColor: "6/85", greyPercentage: 0 });
    const withStale = deriveChemicalBrain({ ...base, targetColor: "6/85", greyPercentage: 0, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true });
    expect(withStale.formula).toEqual(without.formula);
  });

  it.each([
    { greyPercentage: 30, strategy: "FULL_COVERAGE" as const, stubbornGrey: false, expected: [["6/85", 3, 4], ["6", 1, 4]] },
    { greyPercentage: 30, strategy: "GREY_BLENDING" as const, stubbornGrey: false, expected: [["6/85", 1, 1]] },
    { greyPercentage: 30, strategy: "GREY_BLENDING" as const, stubbornGrey: true, expected: [["6/85", 3, 4], ["6/00", 1, 4]] },
    { greyPercentage: 50, strategy: "FULL_COVERAGE" as const, stubbornGrey: false, expected: [["6/85", 1, 2], ["6", 1, 2]] },
    { greyPercentage: 50, strategy: "GREY_BLENDING" as const, stubbornGrey: false, expected: [["6/85", 3, 4], ["6", 1, 4]] },
    { greyPercentage: 50, strategy: "FULL_COVERAGE" as const, stubbornGrey: true, expected: [["6/85", 1, 2], ["6/00", 1, 2]] },
    { greyPercentage: 80, strategy: "FULL_COVERAGE" as const, stubbornGrey: false, expected: [["6/85", 1, 2], ["6/00", 1, 2]] },
    { greyPercentage: 80, strategy: "GREY_BLENDING" as const, stubbornGrey: true, expected: [["6/85", 1, 2], ["6/00", 1, 2]] },
  ])("applies explicit $strategy allocation at $greyPercentage% grey", ({ greyPercentage, strategy, stubbornGrey, expected }) => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/85", greyPercentage, porosity: "NORMAL", greyCoverageStrategy: strategy, stubbornGrey });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual(expected);
    expect(result.formula?.reduce((sum, part) => sum + part.fraction.numerator / part.fraction.denominator, 0)).toBeCloseTo(1, 8);
    expect(result.approvedForFormulaExecution).toBe(false);
    const selectedTrace = result.trace.find((item) => item.rule === "GREY_STRATEGY_SELECTED");
    expect(selectedTrace?.detail).toContain(`Strategy ${strategy}`);
    const greyTrace = result.trace.find((item) => item.rule === "GREY_COVERAGE_ADOPTED_INTERNAL_RULE");
    expect(greyTrace?.detail).toContain(`Strategy ${strategy}`);
    expect(greyTrace?.detail).toContain(`grey ${greyPercentage}%`);
  });


  it("keeps a whole natural level as one merged /00 component under full coverage", () => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "7", greyPercentage: 30, porosity: "NORMAL", greyCoverageStrategy: "FULL_COVERAGE" });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["7/00", 1, 1]]);
  });

  it("blocks stubborn-grey allocation when the same-level /00 code is absent", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "5/3", targetColor: "4/85", greyPercentage: 30,
      porosity: "NORMAL", greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true,
    });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK" && item.detail.includes("4/00"))).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("uses the larger porosity share once instead of stacking it on grey coverage", () => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/55", greyPercentage: 30, porosity: "HIGH", greyCoverageStrategy: "FULL_COVERAGE" });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["6/55", 1, 2], ["6", 1, 2]]);
    expect(result.trace.some((item) => item.rule === "GREY_POROSITY_MAX_SHARE")).toBe(true);
  });
  it.each([
    { greyPercentage: 40, strategy: "FULL_COVERAGE" as const, expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]] },
    { greyPercentage: 41, strategy: "FULL_COVERAGE" as const, expected: [["6/85", 1, 4], ["6", 1, 4], ["7/85", 1, 4], ["7", 1, 4]] },
    { greyPercentage: 70, strategy: "FULL_COVERAGE" as const, expected: [["6/85", 1, 4], ["6", 1, 4], ["7/85", 1, 4], ["7", 1, 4]] },
    { greyPercentage: 71, strategy: "FULL_COVERAGE" as const, expected: [["6/85", 1, 4], ["6/00", 1, 4], ["7/85", 1, 4], ["7/00", 1, 4]] },
  ])("applies FULL_COVERAGE at the $greyPercentage% boundary", ({ greyPercentage, strategy, expected }) => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6.5/85", greyPercentage, porosity: "NORMAL", greyCoverageStrategy: strategy });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual(expected);
  });
  it.each([
    { greyPercentage: 40, expected: [["6/85", 1, 2], ["7/85", 1, 2]] },
    { greyPercentage: 41, expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]] },
    { greyPercentage: 70, expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]] },
    { greyPercentage: 71, expected: [["6/85", 1, 4], ["6/00", 1, 4], ["7/85", 1, 4], ["7/00", 1, 4]] },
  ])("applies GREY_BLENDING at the $greyPercentage% boundary", ({ greyPercentage, expected }) => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6.5/85", greyPercentage, porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING" });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual(expected);
  });

  it("keeps blending ratios unchanged for stubborn grey at 50% and does not change them at 80%", () => {
    const fifty = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/85", greyPercentage: 50, porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: true });
    expect(fifty.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["6/85", 3, 4], ["6/00", 1, 4]]);
    const eighty = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/85", greyPercentage: 80, porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: false });
    expect(eighty.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["6/85", 1, 2], ["6/00", 1, 2]]);
  });
  it("keeps formula execution disabled and never emits fixed gram quantities", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6.5" });
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(JSON.stringify(result)).not.toMatch(/\b\d+\s*g\b/i);
  });
});
