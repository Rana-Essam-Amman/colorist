import { describe, expect, it } from "vitest";
import {
  buildNumericShadeCards,
  NUMERIC_MIX_SCORE_WEIGHTS,
  REFLECTION_AXES,
  solveNumericMix,
  type NumericMixTarget,
  type NumericShadeCard,
  type ReflectionVector,
} from "../../src/domain/formula/numeric-mix-solver.js";
import { runMixDeviationRootCauseShadow } from "../../src/app/mix-deviation-root-cause-shadow.js";
import { planDiagnosisMixShadow, type DiagnosisMixZoneInput } from "../../src/app/diagnosis-mix-planner-shadow.js";

const cards = buildNumericShadeCards();
const rootZone: DiagnosisMixZoneInput = {
  zoneId: "roots", currentShadeCode: "6/00", hairHistory: "NATURAL",
  greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE",
  porosity: "NORMAL", hairCondition: "HEALTHY",
};
const rootTarget: NumericMixTarget = {
  targetLevel: 6, reflection: { ash: 0.5, beige: 0.5 },
  reflectionIntensity: 1.5, totalGrams: 20,
};
function makeReport() {
  const plan = planDiagnosisMixShadow(rootZone, rootTarget, cards);
  const report = runMixDeviationRootCauseShadow(
    plan.solverConstraints.naturalComponentMinimumShare, cards,
  );
  return { plan, report };
}
let cachedAnalysis: ReturnType<typeof makeReport> | null = null;
function getSharedAnalysis() {
  if (cachedAnalysis === null) cachedAnalysis = makeReport();
  return cachedAnalysis;
}

function dedicatedNaturalShare(
  components: readonly { shadeCode: string; grams: number }[],
  cardsInput: readonly NumericShadeCard[],
): number {
  const cardMap = new Map(cardsInput.map((card) => [card.code, card]));
  const total = components.reduce((sum, part) => sum + part.grams, 0);
  const natural = components.reduce((sum, part) => {
    const vector = cardMap.get(part.shadeCode)?.reflection;
    return sum + (vector?.natural === 1 &&
      REFLECTION_AXES.every((axis) => axis === "natural" || vector[axis] === 0)
      ? part.grams : 0);
  }, 0);
  return natural / total;
}

function fineStepSearchShadow(cardsInput: readonly NumericShadeCard[]) {
  const eligible = cardsInput.filter((card) =>
    card.knowledge === "known" && card.level !== null && card.reflection !== null &&
    card.reflectionIntensity !== null && Math.abs(card.level - 6) <= 2);
  const target: ReflectionVector = { natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0,
    red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 };
  const state: { best: { codes: string[]; grams: number[]; score: number } | null } = { best: null };
  const consider = (parts: readonly { card: NumericShadeCard; grams: number }[]) => {
    if (dedicatedNaturalShare(parts.map((part) => ({
      shadeCode: part.card.code, grams: part.grams,
    })), cardsInput) < 0.25) return;
    const predicted: ReflectionVector = {
      natural: 0, ash: 0, beige: 0, gold: 0, copper: 0,
      red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
    };
    for (const axis of REFLECTION_AXES) {
      predicted[axis] = parts.reduce((sum, part) =>
        sum + (part.card.reflection?.[axis] ?? 0) * part.grams, 0) / 20;
    }
    const level = parts.reduce((sum, part) =>
      sum + (part.card.level ?? 0) * part.grams, 0) / 20;
    const intensity = parts.reduce((sum, part) =>
      sum + (part.card.reflectionIntensity ?? 0) * part.grams, 0) / 20;
    const levelError = Math.round(Math.abs(level - 6) * 1_000_000) / 1_000_000;
    const vectorError = Math.sqrt(REFLECTION_AXES.reduce((sum, axis) =>
      sum + Math.pow(predicted[axis] - target[axis], 2), 0));
    const intensityError = Math.abs(intensity - 1.5);
    const score = Math.round((levelError + vectorError + intensityError) * 1_000_000) / 1_000_000;
    if (state.best === null || score < state.best.score) {
      state.best = { codes: parts.map((part) => part.card.code), grams: parts.map((part) => part.grams), score };
    }
  };
  for (let leftIndex = 0; leftIndex < eligible.length; leftIndex += 1) {
    const left = eligible[leftIndex];
    if (left === undefined) continue;
    consider([{ card: left, grams: 20 }]);
    for (let rightIndex = leftIndex + 1; rightIndex < eligible.length; rightIndex += 1) {
      const right = eligible[rightIndex];
      if (right === undefined) continue;
      for (let leftQuarterGrams = 1; leftQuarterGrams < 80; leftQuarterGrams += 1) {
        const leftGrams = leftQuarterGrams / 4;
        consider([
          { card: left, grams: leftGrams },
          { card: right, grams: 20 - leftGrams },
        ]);
      }
    }
  }
  return state.best;
}

function tripleSearchShadow(cardsInput: readonly NumericShadeCard[]) {
  const eligible = cardsInput.filter((card) =>
    card.knowledge === "known" && card.level !== null && card.reflection !== null &&
    card.reflectionIntensity !== null && Math.abs(card.level - 6) <= 2);
  const naturalCards = eligible.filter((card) =>
    card.reflection?.natural === 1 &&
    REFLECTION_AXES.every((axis) => axis === "natural" || card.reflection?.[axis] === 0));
  const otherCards = eligible.filter((card) => !naturalCards.some((natural) =>
    natural.code === card.code));
  const target: ReflectionVector = { natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0,
    red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 };
  let best: { codes: string[]; grams: number[]; level: number; vector: ReflectionVector; reflectionL1: number; score: number } | null = null;
  let examined = 0;
  for (const natural of naturalCards) {
    const naturalVector = natural.reflection;
    if (naturalVector === null || natural.level === null || natural.reflectionIntensity === null) continue;
    for (let leftIndex = 0; leftIndex < otherCards.length; leftIndex += 1) {
      const left = otherCards[leftIndex];
      if (left === undefined || left.reflection === null || left.level === null || left.reflectionIntensity === null) continue;
      for (let rightIndex = leftIndex + 1; rightIndex < otherCards.length; rightIndex += 1) {
        const right = otherCards[rightIndex];
        if (right === undefined || right.reflection === null || right.level === null || right.reflectionIntensity === null) continue;
        for (let naturalHalfGrams = 10; naturalHalfGrams < 39; naturalHalfGrams += 1) {
          const naturalGrams = naturalHalfGrams / 2;
          for (let leftHalfGrams = 1; leftHalfGrams < 40 - naturalHalfGrams; leftHalfGrams += 1) {
            const leftGrams = leftHalfGrams / 2;
            const rightGrams = 20 - naturalGrams - leftGrams;
            const level = Math.round((
              natural.level * naturalGrams + left.level * leftGrams + right.level * rightGrams
            ) / 20 * 1_000_000) / 1_000_000;
            const levelError = Math.abs(level - 6);
            const intensity = Math.round((
              natural.reflectionIntensity * naturalGrams +
              left.reflectionIntensity * leftGrams +
              right.reflectionIntensity * rightGrams
            ) / 20 * 1_000_000) / 1_000_000;
            const intensityError = Math.abs(intensity - 1.5);
            let l1 = 0;
            let l2Squared = 0;
            for (const axis of REFLECTION_AXES) {
              const value = Math.round((
                naturalVector[axis] * naturalGrams +
                left.reflection[axis] * leftGrams +
                right.reflection[axis] * rightGrams
              ) / 20 * 1_000_000) / 1_000_000;
              const delta = value - target[axis];
              l1 += Math.abs(delta);
              l2Squared += delta * delta;
            }
            const score = Math.round((levelError + Math.sqrt(l2Squared) + intensityError) * 1_000_000) / 1_000_000;
            examined += 1;
            if (best === null || score < best.score) {
              const predicted: ReflectionVector = {
                natural: 0, ash: 0, beige: 0, gold: 0, copper: 0,
                red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
              };
              for (const axis of REFLECTION_AXES) {
                predicted[axis] = Math.round((
                  naturalVector[axis] * naturalGrams +
                  left.reflection[axis] * leftGrams +
                  right.reflection[axis] * rightGrams
                ) / 20 * 1_000_000) / 1_000_000;
              }
              best = {
                codes: [natural.code, left.code, right.code],
                grams: [naturalGrams, leftGrams, rightGrams],
                level,
                vector: predicted,
                reflectionL1: Math.round(l1 * 1_000_000) / 1_000_000,
                score,
              };
            }
          }
        }
      }
    }
  }
  return { examined, best };
}

describe("mix deviation root cause — shadow only", () => {
  it("reproduces the complete Ash/Beige solver search and confirms no better Beige candidate exists under current constraints", () => {
    const { plan, report } = getSharedAnalysis();
    expect(report.approvedForFormulaExecution).toBe(false);
    expect(plan.status).toBe("ready-shadow");
    expect(report.scenario).toMatchObject({
      currentShadeCode: "6/00",
      currentLevel: 6,
      hairHistory: "NATURAL",
      greyPercentage: 30,
      greyCoverageStrategy: "FULL_COVERAGE",
      porosity: "NORMAL",
      hairCondition: "HEALTHY",
      targetLevel: 6,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponents: 2,
      maxComponentLevelDistance: 2,
      gramStep: 0.5,
      minimumNaturalShare: 0.25,
    });
    expect(report.solverCandidateCount).toBe(66788);
    expect(report.naturalShareFeasibleCandidateCount).toBe(14913);
    expect(report.top20ByScore).toHaveLength(20);
    expect(report.top20ByReflectionL1).toHaveLength(20);
    expect(report.top20ByScore[0]?.candidate.components).toEqual([
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "6/11", grams: 15 },
    ]);
    expect(report.top20ByScore[0]?.reflectionL1).toBe(1);
    expect(report.top20ByScore[0]?.scoreBreakdown.reconstructedScore).toBeCloseTo(0.612372, 6);
    expect(report.top20ByScore[0]?.scoreBreakdown.scoreDelta).toBe(0);
    expect(report.top20ByReflectionL1[0]?.reflectionL1).toBe(1);
    expect(report.top20ByScore.every((item) => item.constraintViolations.length === 0)).toBe(true);
    expect(report.top20ByScore.every((item) => item.reflectionL1 >= 1)).toBe(true);
    expect(report.top20ByScore.some((item) => item.beige > 0 && item.reflectionL1 < 1)).toBe(false);
    expect(report.bestBeigeByScore?.candidate.components).toEqual([
      { shadeCode: "5/82", grams: 13.5 },
      { shadeCode: "8/00", grams: 6.5 },
    ]);
    expect(report.bestBeigeByReflectionL1?.reflectionL1).toBe(1);
    expect(report.bestBeigeByReflectionL1?.candidate.components).toEqual([
      { shadeCode: "4", grams: 5 },
      { shadeCode: "8/27", grams: 15 },
    ]);
  }, 30_000);

  it("reports only actual Beige and Ash catalog cards and their model vectors", () => {
    const report = getSharedAnalysis().report;
    expect(report.beigeCards.map((card) => card.code)).toEqual(["5/82", "7/82", "8/27"]);
    expect(report.beigeCards.every((card) => card.knowledge === "known")).toBe(true);
    expect(report.ashCardsAtSix.map((card) => card.code)).toEqual(["6/1", "6/11", "6/41", "6/81"]);
    expect(report.beigeCards.find((card) => card.code === "8/27")?.reflection).toMatchObject({
      beige: 2 / 3, violet: 1 / 3,
    });
    expect(report.beigeCards.find((card) => card.code === "5/82")?.reflection).toMatchObject({
      beige: 1 / 3, brown: 2 / 3,
    });
  });

  it("decomposes score at intensity 1, 1.5 and 2 without hidden distance or component penalties", () => {
    const report = getSharedAnalysis().report;
    expect(report.intensitySweep.map((item) => item.selected?.candidate.components)).toEqual([
      [{ shadeCode: "6", grams: 5 }, { shadeCode: "6/1", grams: 15 }],
      [{ shadeCode: "6/00", grams: 5 }, { shadeCode: "6/11", grams: 15 }],
      [{ shadeCode: "6/00", grams: 5 }, { shadeCode: "6/11", grams: 15 }],
    ]);
    expect(report.intensitySweep.map((item) => item.selected?.scoreBreakdown.reconstructedScore))
      .toEqual([0.612372, 0.612372, 1.112372]);
    expect(report.intensitySweep.every((item) =>
      item.selected?.scoreBreakdown.distancePenalty === 0 &&
      item.selected?.scoreBreakdown.additionalComponentPenalty === 0 &&
      item.selected?.constraintViolations.length === 0)).toBe(true);
    expect(report.intensitySweep[0]?.bestBeigeByScore?.candidate.score).toBeCloseTo(0.995356, 6);
    expect(report.intensitySweep[1]?.bestBeigeByScore?.candidate.score).toBeCloseTo(0.821084, 6);
    expect(report.intensitySweep[2]?.bestBeigeByScore?.candidate.score).toBeCloseTo(1.321084, 6);
  });

  it("proves the Ash-only grey L1 floor under a 50% dedicated-natural constraint", () => {
    const report = getSharedAnalysis().report;
    expect(report.pureAshCurve.map((item) => item.selected?.reflectionL1))
      .toEqual([0, 0.2, 0.5, 0.8, 1, 1.2]);
    expect(report.pureAshCurve[4]?.selected?.candidate.components).toEqual([
      { shadeCode: "6", grams: 10 },
      { shadeCode: "6/1", grams: 10 },
    ]);
    expect(report.pureAshCurve[4]?.selected?.candidate.predictedReflection).toMatchObject({
      natural: 0.5, ash: 0.5,
    });
  });

  it("reproduces both Violet leakage cases and the best Violet-free alternatives", () => {
    const report = getSharedAnalysis().report;
    const plusOne = report.violetCases.find((item) => item.targetLevel === 6);
    const plusThree = report.violetCases.find((item) => item.targetLevel === 8);
    expect(plusOne?.selected?.violet).toBeCloseTo(0.108333, 6);
    expect(plusOne?.selected?.candidate.components).toEqual([
      { shadeCode: "5/11", grams: 13.5 },
      { shadeCode: "8/27", grams: 6.5 },
    ]);
    expect(plusOne?.bestWithoutViolet?.candidate.components).toEqual([
      { shadeCode: "5/11", grams: 10 },
      { shadeCode: "7/82", grams: 10 },
    ]);
    expect(plusThree?.selected?.violet).toBeCloseTo(0.175, 6);
    expect(plusThree?.selected?.candidate.components).toEqual([
      { shadeCode: "8/11", grams: 9.5 },
      { shadeCode: "8/27", grams: 10.5 },
    ]);
    expect(plusThree?.bestWithoutViolet?.candidate.components).toEqual([
      { shadeCode: "6/11", grams: 10 },
      { shadeCode: "10/23", grams: 10 },
    ]);
  });

  it("runs a separate three-component shadow enumeration without changing solver limits", () => {
    const result = tripleSearchShadow(cards);
    expect(result.examined).toBe(4_795_875);
    expect(result.best?.codes).toEqual(["6/00", "5/11", "8/27"]);
    expect(result.best?.grams).toEqual([5, 10, 5]);
    expect(result.best?.level).toBe(6);
    expect(result.best?.reflectionL1).toBeCloseTo(0.666666, 6);
    expect(result.best?.score).toBeCloseTo(0.424918, 6);
  }, 30_000);
  it("removes one search constraint at a time without changing production behavior", () => {
    const target: NumericMixTarget = {
      targetLevel: 6,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponents: 2,
      maxComponentLevelDistance: 2,
    };
    const noNatural = solveNumericMix(cards, target);
    expect(noNatural.candidates[0]?.components).toEqual([
      { shadeCode: "5/11", grams: 13.5 },
      { shadeCode: "8/27", grams: 6.5 },
    ]);
    expect(noNatural.candidates[0]?.score).toBeCloseTo(0.375198, 6);

    const wider = solveNumericMix(cards, { ...target, maxComponentLevelDistance: 3 });
    const widerFirstFeasible = wider.candidates.find((candidate) =>
      dedicatedNaturalShare(candidate.components, cards) >= 0.25);
    expect(widerFirstFeasible?.components).toEqual([
      { shadeCode: "6/00", grams: 5 },
      { shadeCode: "6/11", grams: 15 },
    ]);

    const fineStep = fineStepSearchShadow(cards);
    expect(fineStep?.codes).toEqual(["6/00", "6/11"]);
    expect(fineStep?.grams).toEqual([5, 15]);
    expect(fineStep?.score).toBeCloseTo(0.612372, 6);

    expect(NUMERIC_MIX_SCORE_WEIGHTS.additionalComponentPenalty).toBe(0);
  });

});
