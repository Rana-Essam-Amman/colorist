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
    expect(distributionTrace?.detail).toContain("Service goal GREY_BLENDING");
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

  it("allows same-level /0 fallback before the independent repigmentation assessment", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "4.5/85",
      greyPercentage: 71,
      porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK")).toBe(false);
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

  const reflectiveBandCases = [
    { greyPercentage: 30, expected: [["6/85", 1, 1]] },
    { greyPercentage: 50, expected: [["6/85", 3, 4], ["6", 1, 4]] },
    { greyPercentage: 80, expected: [["6/85", 1, 2], ["6/00", 1, 2]] },
  ] as const;

  it.each(reflectiveBandCases.flatMap((band) =>
    (["FULL_COVERAGE", "GREY_BLENDING"] as const).flatMap((strategy) =>
      ([false, true] as const).map((stubbornGrey) => ({ ...band, strategy, stubbornGrey }))
    )
  ))("uses the same reflective band plan at $greyPercentage% for $strategy with stubbornGrey=$stubbornGrey", ({ greyPercentage, expected, strategy, stubbornGrey }) => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3", targetColor: "6/85", greyPercentage, porosity: "NORMAL",
      greyCoverageStrategy: strategy, stubbornGrey,
    });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual(expected);
    expect(result.formula?.reduce((sum, part) => sum + part.fraction.numerator / part.fraction.denominator, 0)).toBeCloseTo(1, 8);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.trace.find((item) => item.rule === "GREY_STRATEGY_SELECTED")?.detail).toContain(`Strategy ${strategy}`);
    expect(result.trace.find((item) => item.rule === "GREY_COVERAGE_ADOPTED_INTERNAL_RULE")?.detail).toContain("service goal does not change the band allocation");
  });

  it.each([
    { greyPercentage: 30, expectedGrams: [60, 0] },
    { greyPercentage: 50, expectedGrams: [45, 15] },
    { greyPercentage: 80, expectedGrams: [30, 30] },
  ])("maps the 60g reflective preview to target/Natural grams at $greyPercentage% grey", ({ greyPercentage, expectedGrams }) => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/85", greyPercentage, porosity: "NORMAL", greyCoverageStrategy: "FULL_COVERAGE" });
    const target = result.formula?.find((part) => part.code === "6/85");
    const natural = result.formula?.find((part) => part.code !== "6/85");
    expect(Math.round(60 * (target ? target.fraction.numerator / target.fraction.denominator : 0))).toBe(expectedGrams[0]);
    expect(Math.round(60 * (natural ? natural.fraction.numerator / natural.fraction.denominator : 0))).toBe(expectedGrams[1]);
  });

  it.each(["FULL_COVERAGE", "GREY_BLENDING"] as const)("uses same-level Natural 4 at 50% with stubborn grey under %s", (strategy) => {
    const result = deriveChemicalBrain({
      currentHairColor: "5/3", targetColor: "4/85", greyPercentage: 50, porosity: "NORMAL",
      greyCoverageStrategy: strategy, stubbornGrey: true,
    });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([
      ["4/85", 3, 4], ["4", 1, 4],
    ]);
    expect(JSON.stringify(result)).not.toContain("4/00");
  });

  it.each((["FULL_COVERAGE", "GREY_BLENDING"] as const).flatMap((strategy) =>
    ([false, true] as const).map((stubbornGrey) => ({ strategy, stubbornGrey }))
  ))("falls back to same-level Natural 4 at 80% for $strategy, stubbornGrey=$stubbornGrey", ({ strategy, stubbornGrey }) => {
    const result = deriveChemicalBrain({
      currentHairColor: "5/3", targetColor: "4/85", greyPercentage: 80, porosity: "NORMAL",
      greyCoverageStrategy: strategy, stubbornGrey,
    });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([
      ["4/85", 1, 2], ["4", 1, 2],
    ]);
    expect(result.explanation.join(" ")).toContain("كود /00 غير متوفر للمستوى 4");
    expect(result.explanation.join(" ")).toContain("حل مؤقت");
    expect(result.trace.some((item) => item.rule === "GREY_NATURAL_FALLBACK")).toBe(true);
  });

  it("prefers same-level /00 at 80% when that exact code exists, without a fallback warning", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3", targetColor: "6/85", greyPercentage: 80, porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: true,
    });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([
      ["6/85", 1, 2], ["6/00", 1, 2],
    ]);
    expect(result.trace.some((item) => item.rule === "GREY_NATURAL_FALLBACK")).toBe(false);
    expect(result.explanation.join(" ")).not.toContain("حل مؤقت");
  });

  it("blocks when neither same-level Natural /00 nor Natural /0 exists and names both required codes", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "12/1", targetColor: "12/1", greyPercentage: 80, porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some((item) => item.rule === "OUTPUT_CATALOG_CHECK" && item.detail.includes("12/00") && item.detail.includes("12"))).toBe(true);
  });

  it("keeps an explicit /00 target at 100% without a separate Natural component", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3", targetColor: "6/00", greyPercentage: 80, porosity: "NORMAL",
      greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true,
    });
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["6/00", 1, 1]]);
    expect(result.trace.some((item) => item.rule === "GREY_NATURAL_FALLBACK")).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps a whole natural level as one merged /00 component under full coverage", () => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "7", greyPercentage: 30, porosity: "NORMAL", greyCoverageStrategy: "FULL_COVERAGE" });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["7/00", 1, 1]]);
  });

  it("does not let stubbornGrey change the Natural family in the independent porosity adjustment", () => {
    const ordinary = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/55", greyPercentage: 30, porosity: "HIGH", greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: false });
    const stubborn = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/55", greyPercentage: 30, porosity: "HIGH", greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true });
    expect(stubborn.formula).toEqual(ordinary.formula);
    expect(stubborn.formula?.map((part) => part.code)).toEqual(["6/55", "6"]);
  });

  it("uses the larger porosity share once instead of stacking it on grey coverage", () => {
    const result = deriveChemicalBrain({ currentHairColor: "7/3", targetColor: "6/55", greyPercentage: 30, porosity: "HIGH", greyCoverageStrategy: "FULL_COVERAGE" });
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator])).toEqual([["6/55", 1, 2], ["6", 1, 2]]);
    expect(result.trace.some((item) => item.rule === "GREY_POROSITY_MAX_SHARE")).toBe(true);
  });
  it("keeps formula execution disabled and never emits fixed gram quantities", () => {
    const result = deriveChemicalBrain({ ...base, targetColor: "6.5" });
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(JSON.stringify(result)).not.toMatch(/\b\d+\s*g\b/i);
  });

  const naturalTargetCases = [
    { targetColor: "6", greyPercentage: 30, expected: [["6", 60]] },
    { targetColor: "6", greyPercentage: 50, expected: [["6", 60]] },
    { targetColor: "6", greyPercentage: 80, expected: [["6", 30], ["6/00", 30]] },
    { targetColor: "4", greyPercentage: 30, expected: [["4", 60]] },
    { targetColor: "4", greyPercentage: 50, expected: [["4", 60]] },
    { targetColor: "4", greyPercentage: 80, expected: [["4", 60]] },
    { targetColor: "6.5", greyPercentage: 30, expected: [["6", 30], ["7", 30]] },
    { targetColor: "6.5", greyPercentage: 50, expected: [["6", 30], ["7", 30]] },
    { targetColor: "6.5", greyPercentage: 80, expected: [["6", 15], ["7", 15], ["6/00", 15], ["7/00", 15]] },
    { targetColor: "4.5", greyPercentage: 80, expected: [["4", 30], ["5", 15], ["5/00", 15]] },
    { targetColor: "6/0", greyPercentage: 80, expected: [["6", 30], ["6/00", 30]] },
    { targetColor: "6.5/0", greyPercentage: 30, expected: [["6", 30], ["7", 30]] },
    { targetColor: "6.5/0", greyPercentage: 50, expected: [["6", 30], ["7", 30]] },
    { targetColor: "6.5/0", greyPercentage: 80, expected: [["6", 15], ["7", 15], ["6/00", 15], ["7/00", 15]] },
    { targetColor: "4.5/0", greyPercentage: 80, expected: [["4", 30], ["5", 15], ["5/00", 15]] },
    { targetColor: "6.5/00", greyPercentage: 30, expected: [["6/00", 30], ["7/00", 30]] },
    { targetColor: "6.5/00", greyPercentage: 50, expected: [["6/00", 30], ["7/00", 30]] },
    { targetColor: "6.5/00", greyPercentage: 80, expected: [["6/00", 30], ["7/00", 30]] },


  ] as const;

  it.each(naturalTargetCases)("preserves Natural /0 target identity for $targetColor at $greyPercentage% grey", ({ targetColor, greyPercentage, expected }) => {
    const result = deriveChemicalBrain({
      currentHairColor: "5/3", targetColor, greyPercentage, porosity: "NORMAL",
      greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: false,
    });
    expect(result.status).toBe(targetColor.startsWith("4.5") || targetColor.startsWith("6.5") ? "DERIVED_FRACTIONAL_LEVEL" : "DIRECT_MATCH");
    expect(result.formula?.map(part => [part.code, 60 * part.fraction.numerator / part.fraction.denominator])).toEqual(expected);
    expect(result.formula?.reduce((sum, part) => sum + 60 * part.fraction.numerator / part.fraction.denominator, 0)).toBe(60);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.formula?.some(part => /^\d+\.\d+\/(?:0|00)$/.test(part.code))).toBe(false);
    if (targetColor === "4" && greyPercentage === 80 || targetColor.startsWith("4.5")) {
      expect(result.trace.some(item => item.rule === "GREY_NATURAL_FALLBACK")).toBe(true);
      expect(result.explanation.join(" ")).toContain("/00 غير متوفر");
    }
  });

  it.each([30, 50, 80])("keeps explicit /00 target 6/00 at 100%% for %i%% grey", greyPercentage => {
    const result = deriveChemicalBrain({
      currentHairColor: "7/3", targetColor: "6/00", greyPercentage, porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: true,
    });
    expect(result.formula?.map(part => [part.code, part.fraction])).toEqual([["6/00", { numerator: 1, denominator: 1 }]]);
  });

  it.each([30, 50, 80])("keeps whole Natural target 6 identical across strategies and stubborn-grey at %i%%", greyPercentage => {
    const results = (["FULL_COVERAGE", "GREY_BLENDING"] as const).flatMap(greyCoverageStrategy =>
      ([false, true] as const).map(stubbornGrey => deriveChemicalBrain({
        currentHairColor: "7/3", targetColor: "6", greyPercentage, porosity: "NORMAL", greyCoverageStrategy, stubbornGrey,
      }))
    );
    const expected = greyPercentage <= 70
      ? [["6", { numerator: 1, denominator: 1 }]]
      : [["6", { numerator: 1, denominator: 2 }], ["6/00", { numerator: 1, denominator: 2 }]];
    for (const result of results) expect(result.formula?.map(part => [part.code, part.fraction])).toEqual(expected);
  });

  it("still blocks a fractional Natural target when required same-level Natural codes are absent", () => {
    const result = deriveChemicalBrain({
      currentHairColor: "3", targetColor: "2.5", greyPercentage: 80, porosity: "NORMAL",
      greyCoverageStrategy: "GREY_BLENDING",
    });
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.trace.some(item => item.rule === "OUTPUT_CATALOG_CHECK" && item.detail.includes("2/00") && item.detail.includes("2"))).toBe(true);
  });

  it("keeps Natural target mix identical across both service goals and stubborn-grey states", () => {
    const variants = (["FULL_COVERAGE", "GREY_BLENDING"] as const).flatMap(strategy =>
      ([false, true] as const).map(stubbornGrey => deriveChemicalBrain({
        currentHairColor: "7/3", targetColor: "6", greyPercentage: 80, porosity: "NORMAL", greyCoverageStrategy: strategy, stubbornGrey,
      })));
    for (const result of variants) expect(result.formula?.map(part => [part.code, part.fraction])).toEqual([
      ["6", { numerator: 1, denominator: 2 }], ["6/00", { numerator: 1, denominator: 2 }],
    ]);
  });
});
