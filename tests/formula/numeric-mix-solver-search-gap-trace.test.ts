import { describe, expect, it } from "vitest";
import {
  buildNumericShadeCards,
  evaluateNumericMixCandidate,
  solveNumericMix,
  validateNumericMixTarget,
  type NumericMixTarget,
} from "../../src/domain/formula/numeric-mix-solver";

describe("numeric solver search-gap trace", () => {
  it("prints Ash-Beige seeded-versus-solver evidence", () => {
    const cards = buildNumericShadeCards();
    const input: NumericMixTarget = {
      targetLevel: 6,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponents: 3,
      maxComponentLevelDistance: 2,
      minNaturalComponentShare: 0.25,
    };
    const validated = validateNumericMixTarget(input);
    expect(validated.valid).toBe(true);
    if (!validated.valid) throw new Error("Ash-Beige trace target invalid");
    const byCode = new Map(cards.map((card) => [card.code, card]));
    const seeded = [
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "5/11", grams: 10 },
      { shadeCode: "8/27", grams: 5 },
    ];
    const seededScore = evaluateNumericMixCandidate(seeded, byCode, validated.target);
    const result = solveNumericMix(cards, input);
    const eligible = ["6/00", "5/11", "8/27"].map((code) => {
      const card = cards.find((item) => item.code === code);
      return { code, found: card !== undefined, knowledge: card?.knowledge ?? null,
        level: card?.level ?? null, eligible: card?.knowledge === "known" &&
          card.level !== null && Math.abs(card.level - input.targetLevel) <= 2 };
    });
    console.log("SOLVER_TRACE_JSON=" + JSON.stringify({
      eligible,
      seededCandidate: seeded,
      seededScore: seededScore.score,
      solverCandidate: result.candidates[0]?.components ?? null,
      solverScore: result.candidates[0]?.score ?? null,
      candidateCount: result.candidates.length,
    }));
    expect(result.candidates[0]).toBeDefined();
  }, 20_000);
});
