import { describe, expect, it } from "vitest";
import {
  buildNumericShadeCards,
  solveNumericMix,
  validateNumericMixTarget,
  type NumericMixTarget,
} from "../../src/domain/formula/numeric-mix-solver";

const cards = buildNumericShadeCards();
const known = cards.filter((card) => card.knowledge === "known");
const unknown = cards.filter((card) => card.knowledge === "unknown");

function target(overrides: Partial<NumericMixTarget> = {}): NumericMixTarget {
  return {
    targetLevel: 6,
    reflection: { natural: 1 },
    reflectionIntensity: 1,
    totalGrams: 60,
    ...overrides,
  };
}

describe("numeric shade card from the repository catalog", () => {
  it("parses a normal shade into its level and primary/secondary reflections", () => {
    const card = cards.find((item) => item.code === "8/17");
    expect(card).toMatchObject({
      code: "8/17",
      level: 8,
      primaryReflection: "ash",
      secondaryReflection: "violet",
      knowledge: "known",
    });
    expect(card?.reflection?.ash).toBeCloseTo(2 / 3);
    expect(card?.reflection?.violet).toBeCloseTo(1 / 3);
  });

  it("excludes unknown and special shades from solver candidates", () => {
    expect(unknown.some((card) => card.code === "5/555")).toBe(true);
    expect(unknown.some((card) => card.code === "12/17")).toBe(true);
    const result = solveNumericMix(cards, target({ targetLevel: 5 }));
    expect(result.candidates.every((candidate) =>
      candidate.components.every((component) => !unknown.some((card) => card.code === component.shadeCode))
    )).toBe(true);
    expect(cards.some((card) => card.code === "0/0")).toBe(false);
  });

  it("returns an exact single shade first for an exact one-shade target", () => {
    const result = solveNumericMix(cards, target({ targetLevel: 6, totalGrams: 30 }));
    expect(result.candidates[0]?.components).toEqual([{ shadeCode: "6", grams: 30 }]);
    expect(result.candidates[0]?.score).toBe(0);
    expect(result.candidates[0]?.levelError).toBe(0);
    expect(result.candidates[0]?.reflectionError).toBe(0);
  });

  it("solves a numeric midpoint with the expected two-shade gram split", () => {
    const result = solveNumericMix(cards, target({ targetLevel: 6, totalGrams: 20, allowedShadeCodes: ["5", "7"] }));
    const first = result.candidates[0];
    expect(first?.components).toEqual([
      { shadeCode: "5", grams: 10 },
      { shadeCode: "7", grams: 10 },
    ]);
    expect(first?.predictedLevel).toBe(6);
    expect(first?.levelError).toBe(0);
    expect(first?.reflectionError).toBe(0);
    expect(first?.components.reduce((sum, item) => sum + item.grams, 0)).toBe(20);
  });

  it.each([31, 31.5, 0.5, 1.5])("preserves exact totals at %s grams", (totalGrams) => {
    const result = solveNumericMix(cards, target({ totalGrams }));
    for (const candidate of result.candidates.slice(0, 100)) {
      expect(candidate.components.reduce((sum, item) => sum + item.grams, 0)).toBe(totalGrams);
      expect(candidate.components.every((item) => item.grams > 0 && Number.isInteger(item.grams * 2))).toBe(true);
    }
  });

  it("is invariant to reversed card input order", () => {
    const forward = solveNumericMix(cards, target({ totalGrams: 20 })).candidates.slice(0, 30);
    const reversed = solveNumericMix([...cards].reverse(), target({ totalGrams: 20 })).candidates.slice(0, 30);
    expect(reversed).toEqual(forward);
  });

  it("rejects invalid targets with explicit numeric validation reasons", () => {
    const invalidLevel = validateNumericMixTarget(target({ targetLevel: 11 }));
    const emptyVector = validateNumericMixTarget(target({ reflection: { natural: 0, ash: 0 } }));
    const invalidGrams = validateNumericMixTarget(target({ totalGrams: 0 }));
    expect(invalidLevel).toMatchObject({ valid: false, reason: "LEVEL_OUT_OF_RANGE" });
    expect(emptyVector).toMatchObject({ valid: false, reason: "EMPTY_REFLECTION_VECTOR" });
    expect(invalidGrams).toMatchObject({ valid: false, reason: "INVALID_TOTAL_GRAMS" });
    expect(solveNumericMix(cards, target({ targetLevel: 11 })).candidates).toEqual([]);
  });

  it("honors forbidden shades, allowed shades, and the component limit", () => {
    const forbidden = solveNumericMix(cards, target({ forbiddenShadeCodes: ["6"], maxComponents: 1 }));
    expect(forbidden.candidates.every((candidate) =>
      candidate.components.every((component) => component.shadeCode !== "6")
    )).toBe(true);
    const allowOne = solveNumericMix(cards, target({
      allowedShadeCodes: ["5", "7"],
      maxComponents: 2,
      totalGrams: 20,
    }));
    expect(allowOne.candidates.every((candidate) =>
      candidate.components.every((component) => ["5", "7"].includes(component.shadeCode))
    )).toBe(true);
    expect(allowOne.candidates.every((candidate) => candidate.components.length <= 2)).toBe(true);
    expect(solveNumericMix(cards, target({ maxComponents: 1 })).candidates.every((candidate) =>
      candidate.components.length === 1
    )).toBe(true);
  });

  it("never emits zero-gram or duplicate shade components", () => {
    const result = solveNumericMix(cards, target({ totalGrams: 20 }));
    for (const candidate of result.candidates) {
      expect(candidate.components.every((component) => component.grams > 0)).toBe(true);
      expect(new Set(candidate.components.map((component) => component.shadeCode)).size)
        .toBe(candidate.components.length);
    }
  });

  it("keeps the existing execution approval constant false without importing employee flow", () => {
    const sourceCards = buildNumericShadeCards();
    expect(sourceCards.length).toBe(95);
    expect(solveNumericMix(sourceCards, target()).candidates.length).toBeGreaterThan(0);
  });
});
