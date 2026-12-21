import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import {
  buildNumericShadeCards,
  NUMERIC_MIX_SCORE_WEIGHTS,
  REFLECTION_AXES,
  solveNumericMix,
  type NumericMixCandidate,
  type NumericMixTarget,
  type NumericShadeCard,
  type ReflectionVector,
} from "../domain/formula/numeric-mix-solver.js";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixZoneInput,
} from "./diagnosis-mix-planner-shadow.js";

export interface MixDeviationCandidate {
  candidate: NumericMixCandidate;
  reflectionL1: number;
  naturalShare: number;
  beige: number;
  violet: number;
  scoreBreakdown: {
    levelError: number;
    reflectionVectorL2: number;
    reflectionIntensityError: number;
    additionalComponentPenalty: number;
    distancePenalty: 0;
    reconstructedScore: number;
    scoreDelta: number;
  };
  constraintViolations: string[];
}

const round = (value: number): number => Math.round(value * 1_000_000) / 1_000_000;

function naturalShare(candidate: NumericMixCandidate, cards: ReadonlyMap<string, NumericShadeCard>): number {
  const total = candidate.components.reduce((sum, part) => sum + part.grams, 0);
  const natural = candidate.components.reduce((sum, part) => {
    const vector = cards.get(part.shadeCode)?.reflection;
    const dedicated = vector !== null && vector !== undefined &&
      vector.natural === 1 &&
      REFLECTION_AXES.every((axis) => axis === "natural" || vector[axis] === 0);
    return sum + (dedicated ? part.grams : 0);
  }, 0);
  return total > 0 ? natural / total : 0;
}

function measureCandidate(
  candidate: NumericMixCandidate,
  target: NumericMixTarget,
  cards: ReadonlyMap<string, NumericShadeCard>,
  minimumNaturalShare: number,
): MixDeviationCandidate {
  const normalizedTarget: ReflectionVector = {
    natural: target.reflection.natural ?? 0,
    ash: target.reflection.ash ?? 0,
    beige: target.reflection.beige ?? 0,
    gold: target.reflection.gold ?? 0,
    copper: target.reflection.copper ?? 0,
    red: target.reflection.red ?? 0,
    mahogany: target.reflection.mahogany ?? 0,
    violet: target.reflection.violet ?? 0,
    brown: target.reflection.brown ?? 0,
    olive: target.reflection.olive ?? 0,
  };
  const reflectionL1 = round(REFLECTION_AXES.reduce((sum, axis) =>
    sum + Math.abs(candidate.predictedReflection[axis] - normalizedTarget[axis]), 0));
  const reflectionVectorL2 = Math.sqrt(REFLECTION_AXES.reduce((sum, axis) => {
    const delta = candidate.predictedReflection[axis] - normalizedTarget[axis];
    return sum + delta * delta;
  }, 0));
  const reflectionIntensityError = Math.abs(
    candidate.predictedReflectionIntensity - target.reflectionIntensity,
  );
  const additionalComponentPenalty = NUMERIC_MIX_SCORE_WEIGHTS.additionalComponentPenalty *
    Math.max(0, candidate.components.length - 1);
  const reconstructedScore = round(
    NUMERIC_MIX_SCORE_WEIGHTS.levelError * candidate.levelError +
    NUMERIC_MIX_SCORE_WEIGHTS.reflectionVectorError * reflectionVectorL2 +
    NUMERIC_MIX_SCORE_WEIGHTS.reflectionIntensityError * reflectionIntensityError +
    additionalComponentPenalty,
  );
  const totalGrams = candidate.components.reduce((sum, part) => sum + part.grams, 0);
  const violations: string[] = [];
  if (Math.abs(totalGrams - target.totalGrams) > 0.000001) violations.push("TOTAL_GRAMS");
  if (candidate.components.length > (target.maxComponents ?? 2)) violations.push("MAX_COMPONENTS");
  if (candidate.components.some((part) => {
    const level = cards.get(part.shadeCode)?.level;
    return level === null || level === undefined ||
      Math.abs(level - target.targetLevel) > (target.maxComponentLevelDistance ?? 2);
  })) violations.push("COMPONENT_LEVEL_DISTANCE");
  const share = naturalShare(candidate, cards);
  if (share + 0.000001 < minimumNaturalShare) violations.push("NATURAL_SHARE");
  return {
    candidate,
    reflectionL1,
    naturalShare: round(share),
    beige: candidate.predictedReflection.beige,
    violet: candidate.predictedReflection.violet,
    scoreBreakdown: {
      levelError: candidate.levelError,
      reflectionVectorL2: round(reflectionVectorL2),
      reflectionIntensityError: round(reflectionIntensityError),
      additionalComponentPenalty,
      distancePenalty: 0,
      reconstructedScore,
      scoreDelta: round(candidate.score - reconstructedScore),
    },
    constraintViolations: violations,
  };
}

function filterNaturalShare(
  candidates: readonly NumericMixCandidate[],
  cards: ReadonlyMap<string, NumericShadeCard>,
  minimum: number,
): NumericMixCandidate[] {
  return candidates.filter((candidate) => naturalShare(candidate, cards) + 0.000001 >= minimum);
}

function makeTarget(intensity: number): NumericMixTarget {
  return {
    targetLevel: 6,
    reflection: { ash: 0.5, beige: 0.5 },
    reflectionIntensity: intensity,
    totalGrams: 20,
    maxComponents: 2,
    maxComponentLevelDistance: 2,
  };
}

function makeZone(greyPercentage: number, currentShadeCode = "6/00"): DiagnosisMixZoneInput {
  return {
    zoneId: "roots",
    currentShadeCode,
    hairHistory: "NATURAL",
    greyPercentage,
    greyCoverageStrategy: "FULL_COVERAGE",
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
  };
}

function ranked(
  candidates: readonly NumericMixCandidate[],
  target: NumericMixTarget,
  cards: ReadonlyMap<string, NumericShadeCard>,
  minimum: number,
): MixDeviationCandidate[] {
  return candidates.map((candidate) =>
    measureCandidate(candidate, target, cards, minimum));
}

export function runMixDeviationRootCauseShadow(
  cardsInput: readonly NumericShadeCard[] = buildNumericShadeCards(),
) {
  const cards = new Map(cardsInput.map((card) => [card.code, card]));
  const target = makeTarget(1.5);
  const zone = makeZone(30);
  const plan = planDiagnosisMixShadow(zone, target, cardsInput);
  const minimumNaturalShare = plan.solverConstraints.naturalComponentMinimumShare;
  const solved = solveNumericMix(cardsInput, target);
  const feasible = filterNaturalShare(solved.candidates, cards, minimumNaturalShare);
  const scoreRanked = ranked(feasible, target, cards, minimumNaturalShare);
  const l1Ranked = [...scoreRanked]
    .filter((item) => item.candidate.levelError <= 0.1)
    .sort((left, right) => left.reflectionL1 - right.reflectionL1 ||
      left.candidate.score - right.candidate.score);
  const beigeRanked = scoreRanked.filter((item) => item.beige > 0);
  const catalogFamilies = new Map<string, string>();
  for (const entry of catalog.entries) catalogFamilies.set(entry.code, entry.family);
  const beigeCards = cardsInput
    .filter((card) => card.level !== null && card.level >= 4 && card.level <= 8 &&
      card.reflection !== null && card.reflection.beige > 0)
    .map((card) => ({
      code: card.code,
      level: card.level,
      family: catalogFamilies.get(card.code) ?? "UNKNOWN",
      reflection: card.reflection,
      reflectionIntensity: card.reflectionIntensity,
      knowledge: card.knowledge,
      reason: card.reason ?? null,
      distanceFromTarget: Math.abs((card.level ?? 6) - target.targetLevel),
      distanceFromCurrent: Math.abs((card.level ?? 6) - (plan.currentLevel ?? 6)),
    }));
  const ashCardsAtSix = cardsInput
    .filter((card) => card.level === 6 && card.reflection !== null && card.reflection.ash > 0)
    .map((card) => ({
      code: card.code,
      family: catalogFamilies.get(card.code) ?? "UNKNOWN",
      reflection: card.reflection,
      reflectionIntensity: card.reflectionIntensity,
      knowledge: card.knowledge,
    }));
  const intensitySweep = [1, 1.5, 2].map((intensity) => {
    const scenarioTarget = makeTarget(intensity);
    const result = solveNumericMix(cardsInput, scenarioTarget);
    const valid = filterNaturalShare(result.candidates, cards, minimumNaturalShare);
    const measurements = ranked(valid, scenarioTarget, cards, minimumNaturalShare);
    return {
      intensity,
      selected: measurements[0] ?? null,
      bestBeigeByScore: measurements.find((item) => item.beige > 0) ?? null,
      bestL1: [...measurements]
        .filter((item) => item.candidate.levelError <= 0.1)
        .sort((left, right) => left.reflectionL1 - right.reflectionL1 ||
          left.candidate.score - right.candidate.score)[0] ?? null,
    };
  });
  const pureAshCurve = [0, 0.1, 0.25, 0.4, 0.5, 0.6].map((share) => {
    const ashTarget: NumericMixTarget = {
      targetLevel: 6,
      reflection: { ash: 1 },
      reflectionIntensity: 1,
      totalGrams: 20,
      maxComponents: 2,
      maxComponentLevelDistance: 2,
    };
    const result = solveNumericMix(cardsInput, ashTarget);
    const measurements = ranked(
      filterNaturalShare(result.candidates, cards, share),
      ashTarget,
      cards,
      share,
    );
    return { minimumNaturalShare: share, selected: measurements[0] ?? null };
  });
  const violetCases = [6, 8].map((level) => {
    const violetTarget: NumericMixTarget = {
      targetLevel: level,
      reflection: { ash: 0.5, beige: 0.5 },
      reflectionIntensity: 1.5,
      totalGrams: 20,
      maxComponents: 2,
      maxComponentLevelDistance: 2,
    };
    const violetZone = makeZone(0, "5/00");
    const violetPlan = planDiagnosisMixShadow(violetZone, violetTarget, cardsInput);
    const result = solveNumericMix(cardsInput, violetTarget);
    const measurements = ranked(result.candidates, violetTarget, cards, 0);
    return {
      targetLevel: level,
      currentLevel: violetPlan.currentLevel,
      movement: violetPlan.movement,
      selected: measurements[0] ?? null,
      bestWithoutViolet: measurements.filter((item) => item.violet === 0)
        .sort((left, right) => left.candidate.score - right.candidate.score)[0] ?? null,
      bestL1: [...measurements]
        .filter((item) => item.candidate.levelError <= 0.1)
        .sort((left, right) => left.reflectionL1 - right.reflectionL1 ||
          left.candidate.score - right.candidate.score)[0] ?? null,
    };
  });
  return {
    approvedForFormulaExecution: false,
    scenario: {
      currentShadeCode: zone.currentShadeCode,
      currentLevel: plan.currentLevel,
      hairHistory: zone.hairHistory,
      greyPercentage: zone.greyPercentage,
      greyCoverageStrategy: zone.greyCoverageStrategy,
      porosity: zone.porosity,
      hairCondition: zone.hairCondition,
      targetLevel: target.targetLevel,
      reflection: target.reflection,
      reflectionIntensity: target.reflectionIntensity,
      totalGrams: target.totalGrams,
      maxComponents: target.maxComponents,
      maxComponentLevelDistance: target.maxComponentLevelDistance,
      gramStep: 0.5,
      minimumNaturalShare,
    },
    plannerStatus: plan.status,
    plannerReason: plan.reasonCode,
    solverCandidateCount: solved.candidates.length,
    naturalShareFeasibleCandidateCount: feasible.length,
    top20ByScore: scoreRanked.slice(0, 20),
    top20ByReflectionL1: l1Ranked.slice(0, 20),
    bestBeigeByScore: beigeRanked[0] ?? null,
    bestBeigeByReflectionL1: [...beigeRanked]
      .sort((left, right) => left.reflectionL1 - right.reflectionL1 ||
        left.candidate.score - right.candidate.score)[0] ?? null,
    beigeCards,
    ashCardsAtSix,
    intensitySweep,
    pureAshCurve,
    violetCases,
    scoreWeights: NUMERIC_MIX_SCORE_WEIGHTS,
  };
}
