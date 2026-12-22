import { describe, expect, it } from "vitest";
import {
  buildNumericShadeCards,
  evaluateNumericMixCandidate,
  solveNumericMix,
  validateNumericMixTarget,
  type NumericMixTarget,
} from "../../src/domain/formula/numeric-mix-solver";

describe("numeric solver search-gap trace", () => {
  it("prints Ash-Beige candidate evidence before and after the planner natural-share filter", () => {
    const cards = buildNumericShadeCards();
    const input: NumericMixTarget = {
      targetLevel: 6,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponents: 3,
      maxComponentLevelDistance: 2,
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
    const restricted = solveNumericMix(cards, { ...input, allowedShadeCodes: ["6/00", "5/11", "8/27"] });
    const naturalShare = (components: readonly { shadeCode: string; grams: number }[]) =>
      components.reduce((sum, part) => {
        const reflection = byCode.get(part.shadeCode)?.reflection;
        const dedicated = reflection?.natural === 1 &&
          Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
        return sum + (dedicated ? part.grams : 0);
      }, 0) / input.totalGrams;
    const postFilter = result.candidates.filter((candidate) => naturalShare(candidate.components) >= 0.25);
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
      rawReturnedTripleCandidates: result.candidates.filter((candidate) => candidate.components.length === 3)
        .map((candidate) => ({ score: candidate.score, components: candidate.components,
          naturalShare: naturalShare(candidate.components) })),
      rawReturnedCount: result.candidates.length,
      restrictedTripleResult: restricted.candidates.filter((candidate) => candidate.components.length === 3)
        .map((candidate) => ({ score: candidate.score, components: candidate.components })),
      postNaturalShareFilterCount: postFilter.length,
      postNaturalShareBest: postFilter[0] === undefined ? null :
        { score: postFilter[0].score, components: postFilter[0].components },
    }));
    expect(result.candidates.length).toBeGreaterThan(0);
  }, 20_000);
});
