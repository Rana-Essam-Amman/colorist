import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { APPROVED_FOR_FORMULA_EXECUTION } from "../../src/domain/formula/chemical-brain";
import {
  buildNumericShadeCards,
  evaluateNumericMixCandidate,
  NUMERIC_MIX_SCORE_WEIGHTS,
  REFLECTION_AXES,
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

describe("numeric mix solver CI timing", () => {
  it("emits CI timing for the first cold and five repeated Ash-Beige triple searches", () => {
    const timingTarget = target({
      targetLevel: 6,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponentLevelDistance: 2,
      minNaturalComponentShare: 0.25,
    });
    const coldStarted = performance.now();
    const cold = solveNumericMix(cards, { ...timingTarget, maxComponents: 3 });
    const coldMs = performance.now() - coldStarted;
    const warmMs: number[] = [];
    const warmResults: ReturnType<typeof solveNumericMix>[] = [];
    for (let index = 0; index < 5; index += 1) {
      const started = performance.now();
      warmResults.push(solveNumericMix(cards, { ...timingTarget, maxComponents: 3 }));
      warmMs.push(performance.now() - started);
    }
    const twoStarted = performance.now();
    const two = solveNumericMix(cards, { ...timingTarget, maxComponents: 2 });
    const twoMs = performance.now() - twoStarted;
    const coldBest = cold.candidates[0];
    expect(coldBest).toBeDefined();
    expect(two.candidates[0]?.components).toEqual([
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "6/11", grams: 15 },
    ]);
    expect(two.candidates[0]?.score).toBeCloseTo(0.612372, 6);
    for (const result of warmResults) {
      expect(result.candidates[0]).toEqual(coldBest);
      expect(result.candidates[0]?.score).toBe(coldBest?.score);
    }
    const sortedWarm = [...warmMs].sort((left, right) => left - right);
    const medianWarmMs = sortedWarm[2] ?? 0;
    const maximumWarmMs = Math.max(...warmMs);
    console.log("MAX_COMPONENTS_THREE_TIMING_JSON=" + JSON.stringify({
      scenario: "Ash-Beige",
      maxComponents: 3,
      coldMs: Number(coldMs.toFixed(3)),
      warmMs: warmMs.map((value) => Number(value.toFixed(3))),
      warmMedianMs: Number(medianWarmMs.toFixed(3)),
      warmMaximumMs: Number(maximumWarmMs.toFixed(3)),
      maxComponentsTwoMs: Number(twoMs.toFixed(3)),
      maxComponentsTwoCandidate: two.candidates[0]?.components,
      maxComponentsTwoScore: two.candidates[0]?.score,
      deterministic: true,
      candidate: coldBest?.components,
      score: coldBest?.score,
    }));
  }, 10_000);
});

describe("numeric shade card from the repository catalog", () => {
  it("reconciles every shade catalog symbol and reports every exclusion", () => {
    const sourceShades = catalog.entries.filter((entry) => entry.entryType === "shade");
    expect(sourceShades).toHaveLength(95);
    expect(cards).toHaveLength(95);
    expect(known).toHaveLength(80);
    expect(unknown).toHaveLength(15);
    expect(unknown.map((card) => [card.code, card.reason])).toEqual([
      ["10/011", "SPECIAL_FAMILY"], ["10/105", "SPECIAL_FAMILY"],
      ["10/107", "SPECIAL_FAMILY"], ["10/112", "SPECIAL_FAMILY"],
      ["10/18", "SPECIAL_FAMILY"], ["10/71", "SPECIAL_FAMILY"],
      ["12/0", "SPECIAL_FAMILY"], ["12/1", "SPECIAL_FAMILY"],
      ["12/11", "SPECIAL_FAMILY"], ["12/13", "SPECIAL_FAMILY"],
      ["12/17", "SPECIAL_FAMILY"], ["12/72", "SPECIAL_FAMILY"],
      ["5/555", "AMBIGUOUS_REFLECTION_CODE"], ["901", "SPECIAL_FAMILY"],
      ["977", "SPECIAL_FAMILY"],
    ]);
    expect(cards.map((card) => card.code).sort()).toEqual(sourceShades.map((entry) => entry.code).sort());
    expect(catalog.entries.filter((entry) => entry.entryType !== "shade").map((entry) => entry.code))
      .toEqual(["0/0", "BLUE", "ANTI-RED", "ORANGE", "RED", "VIOLET"]);
  });

  it("covers every catalog symbol syntax and its exact observed counts", () => {
    const sourceShades = catalog.entries.filter((entry) => entry.entryType === "shade");
    const plain = sourceShades.filter((entry) => !entry.code.includes("/"));
    const slash = sourceShades.filter((entry) => entry.code.includes("/"));
    const suffixLengths = new Map<number, number>();
    for (const entry of slash) {
      const suffixLength = (entry.code.split("/")[1] ?? "").length;
      suffixLengths.set(suffixLength, (suffixLengths.get(suffixLength) ?? 0) + 1);
    }
    expect(plain).toHaveLength(11);
    expect(slash).toHaveLength(84);
    expect(suffixLengths.get(1)).toBe(24);
    expect(suffixLengths.get(2)).toBe(55);
    expect(suffixLengths.get(3)).toBe(5);
    expect(sourceShades.filter((entry) => /^\d{1,2}(?:\/\d+)?$/.test(entry.code))).toHaveLength(93);
    expect(plain.filter((entry) => /^\d{1,2}$/.test(entry.code)).map((entry) => entry.code))
      .toEqual(["1", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(plain.filter((entry) => !/^\d{1,2}$/.test(entry.code)).map((entry) => entry.code))
      .toEqual(["901", "977"]);
  });

  it("maps every in-catalog reflection digit to the repository-defined axis", () => {
    const expected: Array<[string, string]> = [
      ["5", "natural"], ["5/1", "ash"], ["5/82", "brown"],
      ["5/3", "gold"], ["6/4", "copper"], ["5/5", "red"],
      ["5/6", "mahogany"], ["4/7", "violet"], ["4/85", "brown"], ["5/9", "olive"],
    ];
    for (const [code, axis] of expected) {
      expect(cards.find((card) => card.code === code)?.primaryReflection).toBe(axis);
    }
    expect(cards.find((card) => card.code === "5/82")?.secondaryReflection).toBe("beige");
  });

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

  it("documents score weights and rejects an unsupported level and invalid component limit", () => {
    expect(NUMERIC_MIX_SCORE_WEIGHTS).toEqual({
      levelError: 1, reflectionVectorError: 1, reflectionIntensityError: 1,
      additionalComponentPenalty: 0,
    });
    expect(validateNumericMixTarget(target({ targetLevel: 2 })))
      .toMatchObject({ valid: false, reason: "UNSUPPORTED_TARGET_LEVEL" });
    expect(validateNumericMixTarget({ ...target(), maxComponents: 3 }))
      .toMatchObject({ valid: true, target: { maxComponents: 3 } });
    expect(validateNumericMixTarget(target({ maxComponentLevelDistance: -0.1 })))
      .toMatchObject({ valid: false, reason: "INVALID_MAX_COMPONENT_LEVEL_DISTANCE" });
    expect(validateNumericMixTarget(target({ maxComponentLevelDistance: Number.NaN })))
      .toMatchObject({ valid: false, reason: "INVALID_MAX_COMPONENT_LEVEL_DISTANCE" });
  });

  it("uses the named intensity weight in candidate ranking", () => {
    const result = solveNumericMix(cards, target({
      targetLevel: 5, reflection: { natural: 1 }, reflectionIntensity: 1,
      totalGrams: 10, allowedShadeCodes: ["5", "5/00"], maxComponents: 1,
    }));
    expect(result.candidates[0]?.components).toEqual([{ shadeCode: "5", grams: 10 }]);
    expect(result.candidates[0]?.score).toBe(0);
    expect(result.candidates[1]?.components).toEqual([{ shadeCode: "5/00", grams: 10 }]);
    expect(result.candidates[1]?.reflectionError).toBe(0.5);
    expect(result.candidates[1]?.score).toBe(0.5);

    const levelWeighted = solveNumericMix(cards, target({
      targetLevel: 6, reflection: { natural: 1 }, reflectionIntensity: 1,
      totalGrams: 10, allowedShadeCodes: ["5"], maxComponents: 1,
    })).candidates[0];
    expect(levelWeighted?.levelError).toBe(1);
    expect(levelWeighted?.reflectionError).toBe(0);
    expect(levelWeighted?.score).toBe(NUMERIC_MIX_SCORE_WEIGHTS.levelError);

    const vectorWeighted = solveNumericMix(cards, target({
      targetLevel: 5, reflection: { natural: 1 }, reflectionIntensity: 1,
      totalGrams: 10, allowedShadeCodes: ["5/1"], maxComponents: 1,
    })).candidates[0];
    expect(vectorWeighted?.levelError).toBe(0);
    expect(vectorWeighted?.reflectionError).toBeCloseTo(Math.sqrt(2));
    expect(vectorWeighted?.score).toBeCloseTo(NUMERIC_MIX_SCORE_WEIGHTS.reflectionVectorError * Math.sqrt(2));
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

  it("enumerates every valid half-gram split and validates every emitted candidate", () => {
    const totalGrams = 1.5;
    const result = solveNumericMix(cards, target({ totalGrams }));
    const eligibleCount = known.filter((card) => card.level !== null && Math.abs(card.level - 6) <= 2).length;
    const expectedPairs = (eligibleCount * (eligibleCount - 1) / 2) * 2;
    expect(eligibleCount).toBe(59);
    expect(result.candidates).toHaveLength(eligibleCount + expectedPairs);
    expect(result.candidates).toHaveLength(3481);
    for (const candidate of result.candidates) {
      expect(candidate.components.length).toBeGreaterThanOrEqual(1);
      expect(candidate.components.length).toBeLessThanOrEqual(2);
      expect(candidate.components.every((item) => item.grams > 0 && Number.isInteger(item.grams * 2))).toBe(true);
      expect(new Set(candidate.components.map((item) => item.shadeCode)).size).toBe(candidate.components.length);
      expect(candidate.components.reduce((sum, item) => sum + item.grams, 0)).toBe(totalGrams);
      expect(candidate.components.every((item) => {
        const card = known.find((knownCard) => knownCard.code === item.shadeCode);
        return card?.level !== null && card?.level !== undefined && Math.abs(card.level - 6) <= 2;
      })).toBe(true);
    }
  });

  it("rejects totals that cannot be represented in half-gram increments", () => {
    expect(validateNumericMixTarget(target({ totalGrams: 30.25 })))
      .toMatchObject({ valid: false, reason: "INVALID_TOTAL_GRAMS" });
    expect(solveNumericMix(cards, target({ totalGrams: 30.25 })))
      .toMatchObject({ candidates: [], invalidReason: "INVALID_TOTAL_GRAMS" });
  });

  it("is invariant to reversed card input order for the complete candidate ranking", () => {
    const forward = solveNumericMix(cards, target({ totalGrams: 1.5 })).candidates;
    const reversed = solveNumericMix([...cards].reverse(), target({ totalGrams: 1.5 })).candidates;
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

  it("produces the required five numeric golden cases", () => {
    const exact = solveNumericMix(cards, target({ targetLevel: 6, totalGrams: 30 })).candidates[0];
    expect(exact).toMatchObject({
      components: [{ shadeCode: "6", grams: 30 }], predictedLevel: 6,
      predictedReflection: { natural: 1 }, predictedReflectionIntensity: 1,
      levelError: 0, reflectionError: 0, score: 0,
    });

    const midpoint = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20, allowedShadeCodes: ["5", "7"],
    })).candidates[0];
    expect(midpoint).toMatchObject({
      components: [{ shadeCode: "5", grams: 10 }, { shadeCode: "7", grams: 10 }],
      predictedLevel: 6, predictedReflection: { natural: 1 },
      predictedReflectionIntensity: 1, levelError: 0, reflectionError: 0, score: 0,
    });

    const halfGram = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 1.5, allowedShadeCodes: ["5", "7"],
    })).candidates[0];
    expect(halfGram).toMatchObject({
      components: [{ shadeCode: "5", grams: 0.5 }, { shadeCode: "7", grams: 1 }],
      predictedLevel: 6.333333, predictedReflection: { natural: 1 },
      predictedReflectionIntensity: 1, levelError: 0.333333, reflectionError: 0, score: 0.333333,
    });

    const unconstrained = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20,
    })).candidates[0];
    expect(unconstrained?.components).toEqual([{ shadeCode: "6", grams: 20 }]);

    const forbiddenResult = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20, forbiddenShadeCodes: ["6"],
    }));
    const forbidden = forbiddenResult.candidates[0];
    expect(forbidden).toMatchObject({
      components: [{ shadeCode: "5", grams: 10 }, { shadeCode: "7", grams: 10 }],
      predictedLevel: 6,
      predictedReflection: { natural: 1 },
      predictedReflectionIntensity: 1,
      levelError: 0,
      reflectionError: 0,
      score: 0,
    });
    expect(forbiddenResult.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "10") &&
      candidate.components.some((component) => component.shadeCode === "5")
    )).toBe(false);
    expect(forbiddenResult.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "3") &&
      candidate.components.some((component) => component.shadeCode === "9")
    )).toBe(false);

    const expanded = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20, forbiddenShadeCodes: ["6"], maxComponentLevelDistance: 4,
    }));
    expect(expanded.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "10") &&
      candidate.components.some((component) => component.shadeCode === "5")
    )).toBe(true);
    expect(expanded.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "3") &&
      candidate.components.some((component) => component.shadeCode === "9")
    )).toBe(true);
    expect(expanded.candidates[0]?.components).toEqual([
      { shadeCode: "5", grams: 10 }, { shadeCode: "7", grams: 10 },
    ]);

    expect(validateNumericMixTarget(target({ totalGrams: 30.25 })))
      .toMatchObject({ valid: false, reason: "INVALID_TOTAL_GRAMS" });
    expect(solveNumericMix(cards, target({ totalGrams: 30.25 })))
      .toEqual({ candidates: [], invalidReason: "INVALID_TOTAL_GRAMS" });
  });

  it("excludes components beyond the default two-level target window", () => {
    const result = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20, forbiddenShadeCodes: ["6"],
    }));
    expect(result.candidates.every((candidate) =>
      candidate.components.every((component) => component.shadeCode !== "10" && component.shadeCode !== "3" && component.shadeCode !== "9")
    )).toBe(true);
    expect(result.candidates[0]).toMatchObject({
      components: [{ shadeCode: "5", grams: 10 }, { shadeCode: "7", grams: 10 }],
      predictedLevel: 6, levelError: 0, reflectionError: 0, score: 0,
    });
  });

  it("allows an explicitly widened component window without lexicographic promotion", () => {
    const result = solveNumericMix(cards, target({
      targetLevel: 6, totalGrams: 20, forbiddenShadeCodes: ["6"], maxComponentLevelDistance: 4,
    }));
    expect(result.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "10") &&
      candidate.components.some((component) => component.shadeCode === "5")
    )).toBe(true);
    expect(result.candidates.some((candidate) =>
      candidate.components.some((component) => component.shadeCode === "3") &&
      candidate.components.some((component) => component.shadeCode === "9")
    )).toBe(true);
    expect(result.candidates[0]?.components).toEqual([
      { shadeCode: "5", grams: 10 }, { shadeCode: "7", grams: 10 },
    ]);
  });

  it("keeps formula execution disabled while this solver remains shadow-only", () => {
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    const sourceCards = buildNumericShadeCards();
    expect(sourceCards.length).toBe(95);
    expect(solveNumericMix(sourceCards, target()).candidates.length).toBeGreaterThan(0);
  });

describe("numeric mix solver — three-component support", () => {
  const ashBeige = target({
    targetLevel: 6,
    reflection: { ash: 0.5, beige: 0.5 },
    reflectionIntensity: 1.5,
    totalGrams: 20,
    maxComponentLevelDistance: 2,
    minNaturalComponentShare: 0.25,
  });

  it("accepts maxComponents=3 and rejects unsupported values", () => {
    expect(validateNumericMixTarget({ ...ashBeige, maxComponents: 3 }).valid).toBe(true);
    for (const maxComponents of [0, 4, 2.5]) {
      expect(validateNumericMixTarget({ ...ashBeige, maxComponents }).valid).toBe(false);
      expect(validateNumericMixTarget({ ...ashBeige, maxComponents })).toMatchObject({
        valid: false, reason: "INVALID_MAX_COMPONENTS",
      });
    }
  });

  it("keeps the default at two and preserves the explicit two-component result", () => {
    const implicit = solveNumericMix(cards, ashBeige);
    const explicit = solveNumericMix(cards, { ...ashBeige, maxComponents: 2 });
    expect(validateNumericMixTarget(ashBeige)).toMatchObject({
      valid: true, target: { maxComponents: 2 },
    });
    expect(implicit.candidates[0]).toEqual(explicit.candidates[0]);
    expect(explicit.candidates[0]?.components).toEqual([
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "6/11", grams: 15 },
    ]);
    expect(explicit.candidates[0]?.score).toBeCloseTo(0.612372, 6);
  });

  it("finds the exact Ash-Beige three-component candidate under the 25% natural-share limit", () => {
    const result = solveNumericMix(cards, { ...ashBeige, maxComponents: 3 });
    const best = result.candidates[0];
    expect(best?.components).toEqual([
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "5/11", grams: 10 },
      { shadeCode: "8/27", grams: 5 },
    ]);
    expect(best?.predictedLevel).toBe(6);
    expect(best?.predictedReflection).toMatchObject({
      natural: expect.closeTo(0.25, 6),
      ash: expect.closeTo(0.5, 6),
      beige: expect.closeTo(0.166667, 6),
      violet: expect.closeTo(0.083333, 6),
    });
    const l1 = best === undefined ? Number.NaN :
      REFLECTION_AXES.reduce((sum, axis) => {
        const expected = axis === "ash" ? 0.5 : axis === "beige" ? 0.5 : 0;
        return sum + Math.abs(best.predictedReflection[axis] - expected);
      }, 0);
    expect(l1).toBeCloseTo(0.666666, 6);
    expect(best?.score).toBeCloseTo(0.424918, 6);
    expect(best?.components.filter((part) => part.shadeCode === "6/00")
      .reduce((sum, part) => sum + part.grams, 0)).toBeGreaterThanOrEqual(5);
    expect(result.invalidReason).toBeUndefined();
  }, 10_000);

  it("does not add an unnecessary third component when a one-component exact match exists", () => {
    const exact = target({
      targetLevel: 6,
      reflection: { natural: 1 },
      reflectionIntensity: 1,
      totalGrams: 10,
      maxComponents: 3,
      allowedShadeCodes: ["6"],
    });
    const result = solveNumericMix(cards, exact);
    expect(result.candidates[0]?.components).toEqual([{ shadeCode: "6", grams: 10 }]);
    expect(result.candidates[0]?.score).toBe(0);
  });

  it("never scores worse with three components than with two and is deterministic", () => {
    const two = solveNumericMix(cards, { ...ashBeige, maxComponents: 2 });
    const three = solveNumericMix(cards, { ...ashBeige, maxComponents: 3 });
    const repeated = solveNumericMix(cards, { ...ashBeige, maxComponents: 3 });
    expect(three.candidates[0]?.score).toBeLessThanOrEqual((two.candidates[0]?.score ?? Infinity) + 1e-9);
    expect(repeated.candidates[0]).toEqual(three.candidates[0]);
  }, 10_000);


});

});


describe("numeric solver constrained exhaustive parity", () => {
  it("matches exhaustive one-to-three component search across deterministic targets", () => {
    const allowedShadeCodes = ["6/00", "5/11", "8/27", "6/11", "6/1", "7/23"];
    const targets: NumericMixTarget[] = [
      { targetLevel: 6, reflection: { ash: 0.5, beige: 0.5 }, reflectionIntensity: 1.5, totalGrams: 10, maxComponents: 3, maxComponentLevelDistance: 2, minNaturalComponentShare: 0 },
      { targetLevel: 6, reflection: { ash: 0.5, beige: 0.5 }, reflectionIntensity: 1.5, totalGrams: 10, maxComponents: 3, maxComponentLevelDistance: 2, minNaturalComponentShare: 0.25 },
      { targetLevel: 7, reflection: { ash: 1 }, reflectionIntensity: 1.5, totalGrams: 12, maxComponents: 3, maxComponentLevelDistance: 2, minNaturalComponentShare: 0.5 },
      { targetLevel: 5, reflection: { beige: 0.7, ash: 0.3 }, reflectionIntensity: 1.2, totalGrams: 8, maxComponents: 3, maxComponentLevelDistance: 2, minNaturalComponentShare: 0.25 },
    ];
    for (const goal of targets) {
      const validated = validateNumericMixTarget({ ...goal, allowedShadeCodes });
      expect(validated.valid).toBe(true);
      if (!validated.valid) throw new Error("Exhaustive parity target must validate");
      const allowedCards = cards.filter((card) => allowedShadeCodes.includes(card.code) &&
        card.knowledge === "known" && card.level !== null && card.reflection !== null &&
        card.reflectionIntensity !== null &&
        Math.abs(card.level - validated.target.targetLevel) <= validated.target.maxComponentLevelDistance &&
        !(validated.target.forbiddenShadeCodes ?? []).includes(card.code));
      const byCode = new Map(allowedCards.map((card) => [card.code, card]));
      const eligibleShadeCodes = allowedCards.map((card) => card.code);
      let exhaustiveBest = Number.POSITIVE_INFINITY;
      const totalUnits = goal.totalGrams * 2;
      for (let count = 1; count <= 3; count += 1) {
        const choose = (start: number, picked: string[]): void => {
          if (picked.length === count) {
            const allocate = (index: number, remaining: number, units: number[]): void => {
              if (index === count - 1) {
                if (remaining <= 0) return;
                const allUnits = [...units, remaining];
                const components = picked.map((shadeCode, partIndex) => ({
                  shadeCode, grams: (allUnits[partIndex] ?? 0) / 2,
                }));
                const naturalGrams = components.reduce((sum, part) => {
                  const reflection = byCode.get(part.shadeCode)?.reflection;
                  const dedicated = reflection?.natural === 1 &&
                    REFLECTION_AXES.every((axis) => axis === "natural" || reflection[axis] === 0);
                  return sum + (dedicated ? part.grams : 0);
                }, 0);
                if (naturalGrams / goal.totalGrams + 1e-12 < (goal.minNaturalComponentShare ?? 0)) return;
                const candidate = evaluateNumericMixCandidate(components, byCode, validated.target);
                exhaustiveBest = Math.min(exhaustiveBest, candidate.score);
                return;
              }
              for (let amount = 1; amount < remaining - (count - index - 1); amount += 1) {
                allocate(index + 1, remaining - amount, [...units, amount]);
              }
            };
            allocate(0, totalUnits, []);
            return;
          }
          for (let index = start; index < eligibleShadeCodes.length; index += 1) {
            const code = eligibleShadeCodes[index];
            if (code !== undefined) choose(index + 1, [...picked, code]);
          }
        };
        choose(0, []);
      }
      const solved = solveNumericMix(cards, { ...goal, allowedShadeCodes });
      expect(solved.candidates[0]).toBeDefined();
      expect(solved.candidates[0]?.score ?? Infinity).toBeLessThanOrEqual(exhaustiveBest + 0.000001);
    }
  }, 30000);
});
