import { performance } from "node:perf_hooks";
import {
  buildNumericShadeCards,
  REFLECTION_AXES,
  solveNumericMix,
  type NumericMixCandidate,
  type NumericMixTarget,
  type NumericShadeCard,
  type ReflectionAxis,
  type ReflectionVector,
} from "../domain/formula/numeric-mix-solver.js";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "./diagnosis-mix-planner-shadow.js";

export const MIXING_BENCHMARK_THRESHOLDS = Object.freeze({
  levelError: 0.1,
  reflectionL1: 0.05,
  gramStep: 0.5,
});

export interface TruthComponent {
  shadeCode: string;
  grams: number;
}

export interface ReverseScenario {
  id: string;
  category: "single" | "same-level" | "cross-level-1" | "cross-level-2";
  truth: TruthComponent[];
}

const reverseScenario = (
  id: string,
  category: ReverseScenario["category"],
  truth: TruthComponent[],
): ReverseScenario => ({ id, category, truth });

export const REVERSE_SCENARIOS: readonly ReverseScenario[] = [
  reverseScenario("single-natural-6", "single", [{ shadeCode: "6", grams: 20 }]),
  reverseScenario("single-ash-7-1", "single", [{ shadeCode: "7/1", grams: 20 }]),
  reverseScenario("single-beige-8-27", "single", [{ shadeCode: "8/27", grams: 20 }]),
  reverseScenario("single-gold-7-3", "single", [{ shadeCode: "7/3", grams: 20 }]),
  reverseScenario("single-copper-6-4", "single", [{ shadeCode: "6/4", grams: 20 }]),
  reverseScenario("single-violet-6-7", "single", [{ shadeCode: "6/7", grams: 20 }]),
  reverseScenario("same-level-50-natural-ash", "same-level", [
    { shadeCode: "6", grams: 10 }, { shadeCode: "6/1", grams: 10 },
  ]),
  reverseScenario("same-level-75-ash-beige", "same-level", [
    { shadeCode: "7/1", grams: 15 }, { shadeCode: "7/82", grams: 5 },
  ]),
  reverseScenario("same-level-50-gold-copper", "same-level", [
    { shadeCode: "6/3", grams: 10 }, { shadeCode: "6/4", grams: 10 },
  ]),
  reverseScenario("same-level-75-red-violet", "same-level", [
    { shadeCode: "6/55", grams: 15 }, { shadeCode: "6/7", grams: 5 },
  ]),
  reverseScenario("cross-1-50-ash-gold", "cross-level-1", [
    { shadeCode: "6/1", grams: 10 }, { shadeCode: "7/3", grams: 10 },
  ]),
  reverseScenario("cross-1-75-copper-ash", "cross-level-1", [
    { shadeCode: "6/4", grams: 15 }, { shadeCode: "7/1", grams: 5 },
  ]),
  reverseScenario("cross-1-50-red-violet", "cross-level-1", [
    { shadeCode: "5/5", grams: 10 }, { shadeCode: "6/7", grams: 10 },
  ]),
  reverseScenario("cross-1-75-gold-beige", "cross-level-1", [
    { shadeCode: "7/3", grams: 15 }, { shadeCode: "8/27", grams: 5 },
  ]),
  reverseScenario("cross-2-50-ash-gold", "cross-level-2", [
    { shadeCode: "5/1", grams: 10 }, { shadeCode: "7/3", grams: 10 },
  ]),
  reverseScenario("cross-2-75-red-gold", "cross-level-2", [
    { shadeCode: "5/5", grams: 15 }, { shadeCode: "7/3", grams: 5 },
  ]),
  reverseScenario("cross-2-50-gold-copper", "cross-level-2", [
    { shadeCode: "6/3", grams: 10 }, { shadeCode: "8/34", grams: 10 },
  ]),
  reverseScenario("cross-2-75-violet-golden-ash", "cross-level-2", [
    { shadeCode: "6/7", grams: 15 }, { shadeCode: "8/31", grams: 5 },
  ]),
];

export interface BenchmarkCandidateMetrics {
  components: TruthComponent[];
  totalGrams: number;
  predictedLevel: number;
  levelError: number;
  predictedReflection: ReflectionVector;
  reflectionL1: number;
  expectedDominantAxis: ReflectionAxis;
  actualDominantAxis: ReflectionAxis;
  warmAxisLeakage: number;
  score: number;
  scoreMarginToSecond: number | null;
  totalGramViolation: boolean;
  componentDistanceViolation: boolean;
  naturalShareViolation: boolean;
  naturalComponentShare: number;
}

export interface ReverseScenarioResult {
  approvedForFormulaExecution: false;
  layer: "reverse";
  id: string;
  category: ReverseScenario["category"];
  truth: TruthComponent[];
  target: NumericMixTarget;
  truthFeasible: boolean;
  truthScore: number;
  truthLevelError: number;
  truthReflectionL1: number;
  truthConstraints: { totalGrams: boolean; componentDistance: boolean; gramStep: boolean };
  candidate: BenchmarkCandidateMetrics | null;
  equivalentCandidateFound: boolean;
  truthCandidateRank: number | null;
  coldTarget: boolean;
  warmAxisLeakage: number | null;
  selectedCandidateWorseThanTruth: boolean;
  status: "measured" | "truth-not-feasible" | "no-candidate";
  reasonCode: string | null;
  constraintViolations: number;
  runtimeMs: number;
}

const round = (value: number): number => Math.round(value * 1_000_000) / 1_000_000;
const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

function emptyReflection(): ReflectionVector {
  return {
    natural: 0, ash: 0, beige: 0, gold: 0, copper: 0,
    red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
  };
}

function dominantAxis(vector: ReflectionVector): ReflectionAxis {
  let best: ReflectionAxis = "natural";
  for (const axis of REFLECTION_AXES) {
    if (vector[axis] > vector[best]) best = axis;
  }
  return best;
}

function vectorL1(left: ReflectionVector, right: ReflectionVector): number {
  return round(sum(REFLECTION_AXES.map((axis) => Math.abs(left[axis] - right[axis]))));
}

function mixVector(components: readonly TruthComponent[], cards: ReadonlyMap<string, NumericShadeCard>): {
  targetLevel: number;
  reflection: ReflectionVector;
  reflectionIntensity: number;
  totalGrams: number;
} {
  const totalGrams = sum(components.map((component) => component.grams));
  const reflection = emptyReflection();
  let level = 0;
  let intensity = 0;
  for (const component of components) {
    const card = cards.get(component.shadeCode);
    if (card === undefined || card.reflection === null || card.level === null || card.reflectionIntensity === null) {
      throw new Error(`Truth fixture references an unavailable numeric card: ${component.shadeCode}`);
    }
    level += card.level * component.grams;
    intensity += card.reflectionIntensity * component.grams;
    for (const axis of REFLECTION_AXES) reflection[axis] += card.reflection[axis] * component.grams / totalGrams;
  }
  return {
    targetLevel: round(level / totalGrams),
    reflection,
    reflectionIntensity: round(intensity / totalGrams),
    totalGrams,
  };
}

function candidateMetrics(
  candidate: NumericMixCandidate,
  target: NumericMixTarget,
  cards: ReadonlyMap<string, NumericShadeCard>,
  secondScore: number | null,
  naturalMinimumShare = 0,
): BenchmarkCandidateMetrics {
  const totalGrams = sum(candidate.components.map((component) => component.grams));
  const targetReflection = normalizeTargetReflection(target.reflection);
  const warmAxisLeakage = round(candidate.predictedReflection.gold + candidate.predictedReflection.copper + candidate.predictedReflection.red);
  const naturalGrams = candidate.components.reduce((total, component) => {
    const vector = cards.get(component.shadeCode)?.reflection;
    const dedicatedNatural = vector !== null && vector !== undefined && vector.natural === 1 &&
      REFLECTION_AXES.every((axis) => axis === "natural" || vector[axis] === 0);
    return total + (dedicatedNatural ? component.grams : 0);
  }, 0);
  return {
    components: candidate.components.map((component) => ({ shadeCode: component.shadeCode, grams: component.grams })),
    totalGrams: round(totalGrams),
    predictedLevel: candidate.predictedLevel,
    levelError: candidate.levelError,
    predictedReflection: candidate.predictedReflection,
    reflectionL1: vectorL1(candidate.predictedReflection, targetReflection),
    expectedDominantAxis: dominantAxis(targetReflection),
    actualDominantAxis: dominantAxis(candidate.predictedReflection),
    warmAxisLeakage,
    score: candidate.score,
    scoreMarginToSecond: secondScore === null ? null : round(secondScore - candidate.score),
    totalGramViolation: Math.abs(totalGrams - target.totalGrams) > 0.000001,
    componentDistanceViolation: candidate.components.some((component) => {
      const level = cards.get(component.shadeCode)?.level;
      return level === null || level === undefined ||
        Math.abs(level - target.targetLevel) > (target.maxComponentLevelDistance ?? 2);
    }),
    naturalShareViolation: naturalGrams / totalGrams + 0.000001 < naturalMinimumShare,
    naturalComponentShare: round(naturalGrams / totalGrams),
  };
}

function normalizeTargetReflection(input: NumericMixTarget["reflection"]): ReflectionVector {
  const vector = emptyReflection();
  for (const axis of REFLECTION_AXES) vector[axis] = input[axis] ?? 0;
  const total = sum(REFLECTION_AXES.map((axis) => vector[axis]));
  if (total <= 0) throw new Error("Benchmark target reflection cannot be empty.");
  for (const axis of REFLECTION_AXES) vector[axis] = vector[axis] / total;
  return vector;
}

function truthMetrics(truth: readonly TruthComponent[], target: NumericMixTarget, cards: ReadonlyMap<string, NumericShadeCard>) {
  const mixed = mixVector(truth, cards);
  const levelError = round(Math.abs(mixed.targetLevel - target.targetLevel));
  const reflection = vectorL1(mixed.reflection, normalizeTargetReflection(target.reflection));
  const intensityError = Math.abs(mixed.reflectionIntensity - target.reflectionIntensity);
  const score = round(levelError + Math.sqrt(sum(REFLECTION_AXES.map((axis) =>
    Math.pow(mixed.reflection[axis] - normalizeTargetReflection(target.reflection)[axis], 2)))) + intensityError);
  return { levelError, reflectionL1: reflection, score };
}

function exactComponentsMatch(candidate: NumericMixCandidate, truth: readonly TruthComponent[]): boolean {
  if (candidate.components.length !== truth.length) return false;
  return truth.every((component) =>
    candidate.components.some((actual) => actual.shadeCode === component.shadeCode && actual.grams === component.grams));
}

export function runReverseScenario(
  scenario: ReverseScenario,
  cardsInput: readonly NumericShadeCard[] = buildNumericShadeCards(),
): ReverseScenarioResult {
  const cards = new Map(cardsInput.map((card) => [card.code, card]));
  const target: NumericMixTarget = { ...mixVector(scenario.truth, cards), maxComponents: 2, maxComponentLevelDistance: 2 };
  const start = performance.now();
  const solved = solveNumericMix(cardsInput, target);
  const runtimeMs = round(performance.now() - start);
  const truth = truthMetrics(scenario.truth, target, cards);
  const truthComponents = scenario.truth;
  const truthFeasible = truthComponents.every((component) => {
    const card = cards.get(component.shadeCode);
    return card?.knowledge === "known" && card.level !== null &&
      Math.abs(card.level - target.targetLevel) <= 2 &&
      Number.isInteger(component.grams * 2) && component.grams > 0;
  }) && Math.abs(sum(truthComponents.map((component) => component.grams)) - target.totalGrams) < 0.000001;
  const rank = solved.candidates.findIndex((candidate) => exactComponentsMatch(candidate, truthComponents));
  const first = solved.candidates[0];
  const second = solved.candidates[1];
  const candidate = first === undefined ? null : candidateMetrics(first, target, cards, second?.score ?? null);
  const coldTarget = (target.reflection.gold ?? 0) + (target.reflection.copper ?? 0) + (target.reflection.red ?? 0) <= 0.000001;
  const equivalentCandidateFound = solved.candidates.some((item) => {
    const metrics = candidateMetrics(item, target, cards, null);
    return metrics.levelError <= MIXING_BENCHMARK_THRESHOLDS.levelError &&
      metrics.reflectionL1 <= MIXING_BENCHMARK_THRESHOLDS.reflectionL1 &&
      !metrics.totalGramViolation && !metrics.componentDistanceViolation && !metrics.naturalShareViolation;
  });
  const violations = candidate === null ? 0 : [
    candidate.totalGramViolation,
    candidate.componentDistanceViolation,
    candidate.naturalShareViolation,
  ].filter(Boolean).length;
  const truthConstraints = {
    totalGrams: Math.abs(sum(truthComponents.map((component) => component.grams)) - target.totalGrams) < 0.000001,
    componentDistance: truthComponents.every((component) => {
      const level = cards.get(component.shadeCode)?.level;
      return level !== null && level !== undefined && Math.abs(level - target.targetLevel) <= 2;
    }),
    gramStep: truthComponents.every((component) => Number.isInteger(component.grams * 2)),
  };
  return {
    layer: "reverse", approvedForFormulaExecution: false, id: scenario.id, category: scenario.category, truth: truthComponents, target,
    truthFeasible, truthScore: truth.score, truthLevelError: truth.levelError,
    truthReflectionL1: truth.reflectionL1, truthConstraints, candidate, equivalentCandidateFound,
    truthCandidateRank: rank < 0 ? null : rank + 1,
    coldTarget,
    warmAxisLeakage: coldTarget ? candidate?.warmAxisLeakage ?? null : null,
    selectedCandidateWorseThanTruth: candidate !== null && candidate.score > truth.score + 0.000001,
    status: !truthFeasible ? "truth-not-feasible" : candidate === null ? "no-candidate" : "measured",
    reasonCode: solved.invalidReason ?? null, constraintViolations: violations, runtimeMs,
  };
}

export interface DiagnosisScenario {
  id: string;
  zone: DiagnosisMixZoneInput;
  target: DiagnosisMixTarget;
  expectedStatus: "ready-shadow" | "assessment";
  expectedReason: string | null;
  expectedNaturalShare: number;
}

const diagnosisZone = (overrides: Partial<DiagnosisMixZoneInput> = {}): DiagnosisMixZoneInput => ({
  zoneId: "roots", currentShadeCode: "5/00", hairHistory: "NATURAL",
  greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", ...overrides,
});
const diagnosisTarget = (overrides: Partial<DiagnosisMixTarget> = {}): DiagnosisMixTarget => ({
  targetLevel: 7, reflection: { ash: 0.5, beige: 0.5 }, reflectionIntensity: 1.5, totalGrams: 20, ...overrides,
});

export const DIAGNOSIS_SCENARIOS: readonly DiagnosisScenario[] = [
  { id: "natural-lift-plus-1", zone: diagnosisZone(), target: diagnosisTarget({ targetLevel: 6 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "natural-lift-plus-2", zone: diagnosisZone(), target: diagnosisTarget({ targetLevel: 7 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "natural-lift-plus-3", zone: diagnosisZone(), target: diagnosisTarget({ targetLevel: 8 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "previously-colored-lift-blocked", zone: diagnosisZone({ hairHistory: "PREVIOUSLY_COLORED" }), target: diagnosisTarget(), expectedStatus: "assessment", expectedReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED", expectedNaturalShare: 0 },
  { id: "previously-lightened-deposit-minus-1", zone: diagnosisZone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }), target: diagnosisTarget({ targetLevel: 8 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "previously-lightened-deposit-minus-2", zone: diagnosisZone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }), target: diagnosisTarget({ targetLevel: 7 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "grey-30-full-coverage", zone: diagnosisZone({ currentShadeCode: "6/00", greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE" }), target: diagnosisTarget({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0.25 },
  { id: "grey-60-full-coverage", zone: diagnosisZone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }), target: diagnosisTarget({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0.5 },
  { id: "grey-90-full-coverage", zone: diagnosisZone({ currentShadeCode: "6/00", greyPercentage: 90, greyCoverageStrategy: "FULL_COVERAGE" }), target: diagnosisTarget({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0.5 },
  { id: "grey-without-strategy", zone: diagnosisZone({ currentShadeCode: "6/00", greyPercentage: 60 }), target: diagnosisTarget({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }), expectedStatus: "assessment", expectedReason: "GREY_STRATEGY_REQUIRED", expectedNaturalShare: 0 },
  { id: "same-level-warm-observation-to-ash", zone: diagnosisZone({ currentShadeCode: "6/00", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" } }), target: diagnosisTarget({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }), expectedStatus: "ready-shadow", expectedReason: null, expectedNaturalShare: 0 },
  { id: "high-porosity-damaged-lift-assessment", zone: diagnosisZone({ currentShadeCode: "8/00", porosity: "HIGH", hairCondition: "CLEARLY_DAMAGED" }), target: diagnosisTarget({ targetLevel: 9 }), expectedStatus: "assessment", expectedReason: "HAIR_CONDITION_REQUIRES_ASSESSMENT", expectedNaturalShare: 0 },
  { id: "target-level-12-assessment", zone: diagnosisZone(), target: diagnosisTarget({ targetLevel: 12 }), expectedStatus: "assessment", expectedReason: "TARGET_LEVEL_12_REQUIRES_ASSESSMENT", expectedNaturalShare: 0 },
];

export interface DiagnosisScenarioResult {
  approvedForFormulaExecution: false;
  layer: "diagnosis";
  id: string;
  status: string;
  reasonCode: string | null;
  targetLevel: number;
  targetReflection: DiagnosisMixTarget["reflection"];
  movement: string | null;
  liftDelta: number | null;
  candidate: BenchmarkCandidateMetrics | null;
  correctorSignal: string;
  correctorReason: string;
  porositySignals: string[];
  naturalComponentRequired: boolean;
  naturalComponentMinimumShare: number;
  score: number | null;
  runtimeMs: number;
  constraintViolations: number;
}

export function runDiagnosisScenario(
  scenario: DiagnosisScenario,
  cardsInput: readonly NumericShadeCard[] = buildNumericShadeCards(),
): DiagnosisScenarioResult {
  const start = performance.now();
  const plan = planDiagnosisMixShadow(scenario.zone, scenario.target, cardsInput);
  const runtimeMs = round(performance.now() - start);
  const first = plan.candidates[0];
  const second = plan.candidates[1];
  const cardMap = new Map(cardsInput.map((card) => [card.code, card]));
  const candidate = first === undefined ? null : candidateMetrics(
    first, scenario.target, cardMap, second?.score ?? null,
    plan.solverConstraints.naturalComponentMinimumShare,
  );
  const violations = candidate === null ? 0 : [
    candidate.totalGramViolation, candidate.componentDistanceViolation, candidate.naturalShareViolation,
  ].filter(Boolean).length;
  return {
    layer: "diagnosis", approvedForFormulaExecution: false, id: scenario.id, status: plan.status, reasonCode: plan.reasonCode,
    targetLevel: scenario.target.targetLevel, targetReflection: scenario.target.reflection,
    movement: plan.movement, liftDelta: plan.liftDelta, candidate,
    correctorSignal: plan.correctorSignal.status,
    correctorReason: plan.correctorSignal.reason,
    porositySignals: plan.porositySignals,
    naturalComponentRequired: plan.solverConstraints.naturalComponentRequired,
    naturalComponentMinimumShare: plan.solverConstraints.naturalComponentMinimumShare,
    score: first?.score ?? null, runtimeMs, constraintViolations: violations,
  };
}

export interface SensitivityScenario {
  id: string;
  zone: DiagnosisMixZoneInput;
  target: DiagnosisMixTarget;
  variable: "currentLevel" | "greyPercentage" | "reflectionIntensity";
  baselineValue: number;
  changedValue: number;
  intendedTarget: {
    targetLevel: number;
    reflectionVector: ReflectionVector;
    reflectionIntensity: number;
  };
}

const sensitivityIntendedTargetFixture = (): SensitivityScenario["intendedTarget"] => ({
  targetLevel: 6,
  reflectionVector: {
    natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0,
    red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
  },
  reflectionIntensity: 1.5,
});

const sensitivityBaseIntendedTarget = sensitivityIntendedTargetFixture();

const sensitivityBaseZone = diagnosisZone({
  currentShadeCode: "6/00", greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE",
});
const sensitivityBaseTarget = diagnosisTarget({
  targetLevel: 6, reflection: { ash: 0.5, beige: 0.5 }, reflectionIntensity: 1.5,
});
export const SENSITIVITY_SCENARIOS: readonly SensitivityScenario[] = [
  { id: "current-level-minus-1", zone: { ...sensitivityBaseZone, currentShadeCode: "5/00" }, target: sensitivityBaseTarget, variable: "currentLevel", baselineValue: 6, changedValue: 5, intendedTarget: sensitivityIntendedTargetFixture() },
  { id: "current-level-plus-1", zone: { ...sensitivityBaseZone, currentShadeCode: "7/00" }, target: sensitivityBaseTarget, variable: "currentLevel", baselineValue: 6, changedValue: 7, intendedTarget: sensitivityIntendedTargetFixture() },
  { id: "grey-minus-10-points", zone: { ...sensitivityBaseZone, greyPercentage: 20 }, target: sensitivityBaseTarget, variable: "greyPercentage", baselineValue: 30, changedValue: 20, intendedTarget: sensitivityIntendedTargetFixture() },
  { id: "grey-plus-20-points-crosses-natural-share-threshold", zone: { ...sensitivityBaseZone, greyPercentage: 50 }, target: sensitivityBaseTarget, variable: "greyPercentage", baselineValue: 30, changedValue: 50, intendedTarget: sensitivityIntendedTargetFixture() },
  { id: "reflection-intensity-minus-0-5", zone: sensitivityBaseZone, target: { ...sensitivityBaseTarget, reflectionIntensity: 1 }, variable: "reflectionIntensity", baselineValue: 1.5, changedValue: 1, intendedTarget: { ...sensitivityIntendedTargetFixture(), reflectionIntensity: 1 } },
  { id: "reflection-intensity-plus-0-5", zone: sensitivityBaseZone, target: { ...sensitivityBaseTarget, reflectionIntensity: 2 }, variable: "reflectionIntensity", baselineValue: 1.5, changedValue: 2, intendedTarget: { ...sensitivityIntendedTargetFixture(), reflectionIntensity: 2 } },
];

export interface RepresentationGapMeasurement {
  representationLevelGap: number;
  representationReflectionGap: number;
}

export function measureRepresentationGap(
  intendedTargetLevel: number,
  intendedReflectionVector: ReflectionVector,
  encodedTargetLevel: number,
  encodedReflectionVector: ReflectionVector,
): RepresentationGapMeasurement {
  return {
    representationLevelGap: round(Math.abs(intendedTargetLevel - encodedTargetLevel)),
    representationReflectionGap: vectorL1(intendedReflectionVector, encodedReflectionVector),
  };
}

export interface SensitivityScenarioResult {
  approvedForFormulaExecution: false;
  layer: "sensitivity";
  id: string;
  variable: SensitivityScenario["variable"];
  baselineValue: number;
  changedValue: number;
  baselineStatus: string;
  changedStatus: string;
  baselineReason: string | null;
  changedReason: string | null;
  baselineMovement: string | null;
  changedMovement: string | null;
  baselineLiftDelta: number | null;
  changedLiftDelta: number | null;
  baselineIntendedTargetLevel: number;
  changedIntendedTargetLevel: number;
  baselineIntendedReflectionVector: ReflectionVector;
  changedIntendedReflectionVector: ReflectionVector;
  baselineIntendedReflectionIntensity: number;
  changedIntendedReflectionIntensity: number;
  baselineEncodedReflectionIntensity: number;
  changedEncodedReflectionIntensity: number;
  baselineReflectionIntensityGap: number;
  changedReflectionIntensityGap: number;
  baselineEncodedTargetLevel: number;
  changedEncodedTargetLevel: number;
  baselineEncodedReflectionVector: ReflectionVector;
  changedEncodedReflectionVector: ReflectionVector;
  baselineRepresentationLevelGap: number;
  changedRepresentationLevelGap: number;
  baselineRepresentationReflectionGap: number;
  changedRepresentationReflectionGap: number;
  baselineCodes: string[];
  changedCodes: string[];
  baselineComponents: TruthComponent[];
  changedComponents: TruthComponent[];
  codesChanged: boolean;
  gramsL1ByCode: number;
  baselineLevelErrorVsEncoded: number | null;
  changedLevelErrorVsEncoded: number | null;
  baselineReflectionL1VsEncoded: number | null;
  changedReflectionL1VsEncoded: number | null;
  baselineLevelErrorVsIntended: number | null;
  changedLevelErrorVsIntended: number | null;
  baselineReflectionL1VsIntended: number | null;
  changedReflectionL1VsIntended: number | null;
  baselineScore: number | null;
  changedScore: number | null;
  baselineScoreMarginToSecond: number | null;
  changedScoreMarginToSecond: number | null;
  baselinePredictedReflection: ReflectionVector | null;
  changedPredictedReflection: ReflectionVector | null;
  levelErrorChange: number | null;
  reflectionL1Change: number | null;
  baselineConstraintViolations: number;
  changedConstraintViolations: number;
  runtimeMs: number;
}

function gramsByCode(components: readonly TruthComponent[]): Map<string, number> {
  return new Map(components.map((component) => [component.shadeCode, component.grams]));
}

function gramL1(left: readonly TruthComponent[], right: readonly TruthComponent[]): number {
  const a = gramsByCode(left);
  const b = gramsByCode(right);
  const codes = new Set([...a.keys(), ...b.keys()]);
  return round(sum([...codes].map((code) => Math.abs((a.get(code) ?? 0) - (b.get(code) ?? 0)))));
}

export function runSensitivityScenario(
  scenario: SensitivityScenario,
  cardsInput: readonly NumericShadeCard[] = buildNumericShadeCards(),
): SensitivityScenarioResult {
  const baselineStart = performance.now();
  const baseline = planDiagnosisMixShadow(sensitivityBaseZone, sensitivityBaseTarget, cardsInput);
  const baselineMs = performance.now() - baselineStart;
  const changedStart = performance.now();
  const changed = planDiagnosisMixShadow(scenario.zone, scenario.target, cardsInput);
  const changedMs = performance.now() - changedStart;
  const baselineFirst = baseline.candidates[0];
  const changedFirst = changed.candidates[0];
  const baselineCodes = baselineFirst?.components.map((component) => component.shadeCode).sort() ?? [];
  const changedCodes = changedFirst?.components.map((component) => component.shadeCode).sort() ?? [];
  const baselineIntendedTargetLevel = sensitivityBaseIntendedTarget.targetLevel;
  const changedIntendedTargetLevel = scenario.intendedTarget.targetLevel;
  const baselineIntendedReflectionVector = { ...sensitivityBaseIntendedTarget.reflectionVector };
  const changedIntendedReflectionVector = { ...scenario.intendedTarget.reflectionVector };
  const baselineIntendedReflectionIntensity = sensitivityBaseIntendedTarget.reflectionIntensity;
  const changedIntendedReflectionIntensity = scenario.intendedTarget.reflectionIntensity;
  // The planner does not expose its internal solver target. It passes targetLevel and
  // reflection through unchanged to solveNumericMix; the benchmark mirrors that
  // documented input encoding and normalization rather than claiming planner observation.
  const baselineEncodedTargetLevel = sensitivityBaseTarget.targetLevel;
  const changedEncodedTargetLevel = scenario.target.targetLevel;
  const baselineEncodedReflectionVector = normalizeTargetReflection(sensitivityBaseTarget.reflection);
  const changedEncodedReflectionVector = normalizeTargetReflection(scenario.target.reflection);
  const baselineEncodedReflectionIntensity = sensitivityBaseTarget.reflectionIntensity;
  const changedEncodedReflectionIntensity = scenario.target.reflectionIntensity;
  const baselineGap = measureRepresentationGap(
    baselineIntendedTargetLevel, baselineIntendedReflectionVector,
    baselineEncodedTargetLevel, baselineEncodedReflectionVector,
  );
  const changedGap = measureRepresentationGap(
    changedIntendedTargetLevel, changedIntendedReflectionVector,
    changedEncodedTargetLevel, changedEncodedReflectionVector,
  );
  const baselineLevelError = baselineFirst === undefined ? null :
    round(Math.abs(baselineFirst.predictedLevel - baselineEncodedTargetLevel));
  const changedLevelError = changedFirst === undefined ? null :
    round(Math.abs(changedFirst.predictedLevel - changedEncodedTargetLevel));
  const baselineReflectionError = baselineFirst === undefined ? null :
    vectorL1(baselineFirst.predictedReflection, baselineEncodedReflectionVector);
  const changedReflectionError = changedFirst === undefined ? null :
    vectorL1(changedFirst.predictedReflection, changedEncodedReflectionVector);
  const baselineLevelErrorIntended = baselineFirst === undefined ? null :
    round(Math.abs(baselineFirst.predictedLevel - baselineIntendedTargetLevel));
  const changedLevelErrorIntended = changedFirst === undefined ? null :
    round(Math.abs(changedFirst.predictedLevel - changedIntendedTargetLevel));
  const baselineReflectionErrorIntended = baselineFirst === undefined ? null :
    vectorL1(baselineFirst.predictedReflection, baselineIntendedReflectionVector);
  const changedReflectionErrorIntended = changedFirst === undefined ? null :
    vectorL1(changedFirst.predictedReflection, changedIntendedReflectionVector);
  const baselineComponents = baselineFirst?.components.map((component) => ({
    shadeCode: component.shadeCode, grams: component.grams,
  })) ?? [];
  const changedComponents = changedFirst?.components.map((component) => ({
    shadeCode: component.shadeCode, grams: component.grams,
  })) ?? [];
  const cardMap = new Map(cardsInput.map((card) => [card.code, card]));
  const baselineCandidateMetrics = baselineFirst === undefined ? null : candidateMetrics(
    baselineFirst, sensitivityBaseTarget, cardMap, baseline.candidates[1]?.score ?? null,
    baseline.solverConstraints.naturalComponentMinimumShare,
  );
  const changedCandidateMetrics = changedFirst === undefined ? null : candidateMetrics(
    changedFirst, scenario.target, cardMap, changed.candidates[1]?.score ?? null,
    changed.solverConstraints.naturalComponentMinimumShare,
  );
  const constraintViolations = (metrics: BenchmarkCandidateMetrics | null): number => metrics === null ? 0 : [
    metrics.totalGramViolation, metrics.componentDistanceViolation, metrics.naturalShareViolation,
  ].filter(Boolean).length;
  return {
    layer: "sensitivity", approvedForFormulaExecution: false, id: scenario.id, variable: scenario.variable,
    baselineValue: scenario.baselineValue, changedValue: scenario.changedValue,
    baselineStatus: baseline.status, changedStatus: changed.status,
    baselineReason: baseline.reasonCode, changedReason: changed.reasonCode,
    baselineMovement: baseline.movement, changedMovement: changed.movement,
    baselineLiftDelta: baseline.liftDelta, changedLiftDelta: changed.liftDelta,
    baselineIntendedTargetLevel, changedIntendedTargetLevel,
    baselineIntendedReflectionVector, changedIntendedReflectionVector,
    baselineIntendedReflectionIntensity, changedIntendedReflectionIntensity,
    baselineEncodedReflectionIntensity, changedEncodedReflectionIntensity,
    baselineReflectionIntensityGap: round(Math.abs(baselineIntendedReflectionIntensity - baselineEncodedReflectionIntensity)),
    changedReflectionIntensityGap: round(Math.abs(changedIntendedReflectionIntensity - changedEncodedReflectionIntensity)),
    baselineEncodedTargetLevel, changedEncodedTargetLevel,
    baselineEncodedReflectionVector, changedEncodedReflectionVector,
    baselineRepresentationLevelGap: baselineGap.representationLevelGap,
    changedRepresentationLevelGap: changedGap.representationLevelGap,
    baselineRepresentationReflectionGap: baselineGap.representationReflectionGap,
    changedRepresentationReflectionGap: changedGap.representationReflectionGap,
    baselineCodes, changedCodes, baselineComponents, changedComponents,
    codesChanged: baselineCodes.join("|") !== changedCodes.join("|"),
    gramsL1ByCode: gramL1(baselineComponents, changedComponents),
    baselineLevelErrorVsEncoded: baselineLevelError,
    changedLevelErrorVsEncoded: changedLevelError,
    baselineReflectionL1VsEncoded: baselineReflectionError,
    changedReflectionL1VsEncoded: changedReflectionError,
    baselineLevelErrorVsIntended: baselineLevelErrorIntended,
    changedLevelErrorVsIntended: changedLevelErrorIntended,
    baselineReflectionL1VsIntended: baselineReflectionErrorIntended,
    changedReflectionL1VsIntended: changedReflectionErrorIntended,
    baselineScore: baselineCandidateMetrics?.score ?? null,
    changedScore: changedCandidateMetrics?.score ?? null,
    baselineScoreMarginToSecond: baselineCandidateMetrics?.scoreMarginToSecond ?? null,
    changedScoreMarginToSecond: changedCandidateMetrics?.scoreMarginToSecond ?? null,
    baselinePredictedReflection: baselineFirst?.predictedReflection ?? null,
    changedPredictedReflection: changedFirst?.predictedReflection ?? null,
    levelErrorChange: baselineLevelError === null || changedLevelError === null ? null :
      round(Math.abs(changedLevelError - baselineLevelError)),
    reflectionL1Change: baselineReflectionError === null || changedReflectionError === null ? null :
      round(Math.abs(changedReflectionError - baselineReflectionError)),
    baselineConstraintViolations: constraintViolations(baselineCandidateMetrics),
    changedConstraintViolations: constraintViolations(changedCandidateMetrics),
    runtimeMs: round(baselineMs + changedMs),
  };
}

export function summarizeMetrics(values: readonly number[]): {
  count: number; median: number | null; p90: number | null; p95: number | null; max: number | null;
} {
  if (values.length === 0) return { count: 0, median: null, p90: null, p95: null, max: null };
  const sorted = [...values].sort((left, right) => left - right);
  const percentile = (fraction: number): number => sorted[Math.max(0, Math.ceil(fraction * sorted.length) - 1)] ?? 0;
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0
    ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
    : sorted[middle] ?? 0;
  return {
    count: values.length, median: round(median), p90: round(percentile(0.9)),
    p95: round(percentile(0.95)), max: round(sorted[sorted.length - 1] ?? 0),
  };
}

export function worstReverseScenarios(results: readonly ReverseScenarioResult[], count = 10): ReverseScenarioResult[] {
  return [...results].sort((left, right) => {
    const a = left.candidate;
    const b = right.candidate;
    const aLevel = a?.levelError ?? Number.POSITIVE_INFINITY;
    const bLevel = b?.levelError ?? Number.POSITIVE_INFINITY;
    if (aLevel !== bLevel) return bLevel - aLevel;
    return (b?.reflectionL1 ?? Number.POSITIVE_INFINITY) - (a?.reflectionL1 ?? Number.POSITIVE_INFINITY);
  }).slice(0, count);
}

export function isMixingCalibrationBenchmarkExecutionApproved(): false { return false; }


export interface MaxComponentsObservation {
  id: string;
  group: "Reverse" | "Diagnosis" | "Sensitivity";
  limit2: {
    candidate: TruthComponent[];
    componentCount: number;
    score: number | null;
    margin: number | null;
    levelError: number | null;
    reflectionL1: number | null;
    reflectionL2: number | null;
    intensityError: number | null;
    naturalShare: number | null;
    axisLeakage: ReflectionVector | null;
    totalLeakage: number | null;
    maxAxisLeakage: number | null;
    violetLeakage: number | null;
    runtimeMs: number;
    solverInvoked: boolean;
    naturalMinimumShare: number;
    dedicatedNaturalShare: number | null;
    exactTruthRecovery?: boolean;
    codeSetTruthRecovery?: boolean;
  };
  limit3: MaxComponentsObservation["limit2"];
  candidateChanged: boolean;
  scoreDelta: number | null;
  reflectionL1Delta: number | null;
  levelErrorDelta: number | null;
  intensityErrorDelta: number | null;
  totalLeakageDelta: number | null;
  violetLeakageDelta: number | null;
  runtimeDeltaMs: number;
  sensitivity?: {
    pairId: string;
    metric2: number | null;
    metric3: number | null;
    metricDelta: number | null;
    levelErrorChange2: number | null;
    levelErrorChange3: number | null;
    reflectionL1Change2: number | null;
    reflectionL1Change3: number | null;
    scoreDelta2: number | null;
    scoreDelta3: number | null;
    conclusion2: string;
    conclusion3: string;
    direction2: string;
    direction3: string;
    conclusionChanged: boolean;
    responseDirectionChanged: boolean;
  };
}

function solverTargetFromDiagnosisTarget(target: DiagnosisMixTarget): NumericMixTarget {
  return {
    targetLevel: target.targetLevel,
    reflection: target.reflection,
    reflectionIntensity: target.reflectionIntensity,
    totalGrams: target.totalGrams,
    ...(target.allowedShadeCodes === undefined ? {} : { allowedShadeCodes: target.allowedShadeCodes }),
    ...(target.forbiddenShadeCodes === undefined ? {} : { forbiddenShadeCodes: target.forbiddenShadeCodes }),
    ...(target.maxComponents === undefined ? {} : { maxComponents: target.maxComponents }),
    maxComponentLevelDistance: target.maxComponentLevelDistance ?? 2,
  };
}

function filterDiagnosisNaturalShare(
  candidates: readonly NumericMixCandidate[],
  cards: readonly NumericShadeCard[],
  totalGrams: number,
  minimumShare: number,
): NumericMixCandidate[] {
  if (minimumShare <= 0) return candidates.slice(0, 5);
  const cardByCode = new Map(cards.map((card) => [card.code, card]));
  return candidates.filter((candidate) => {
    const naturalGrams = candidate.components.reduce((total, component) => {
      const reflection = cardByCode.get(component.shadeCode)?.reflection;
      const dedicatedNatural = reflection !== null && reflection !== undefined &&
        reflection.natural === 1 &&
        Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
      return total + (dedicatedNatural ? component.grams : 0);
    }, 0);
    return naturalGrams / totalGrams >= minimumShare;
  }).slice(0, 5);
}

function candidateListsMatch(
  plannerCandidates: readonly NumericMixCandidate[],
  measuredCandidates: readonly NumericMixCandidate[],
): boolean {
  if (plannerCandidates.length !== measuredCandidates.length) return false;
  return plannerCandidates.every((candidate, index) => {
    const measured = measuredCandidates[index];
    if (measured === undefined || Math.abs(candidate.score - measured.score) > 0.000000001) return false;
    const signature = (parts: readonly { shadeCode: string; grams: number }[]): string =>
      parts.map((part) => part.shadeCode + ":" + part.grams).sort().join("|");
    return signature(candidate.components) === signature(measured.components);
  });
}

function runMeasuredDiagnosisSolver(
  zone: DiagnosisMixZoneInput,
  target: DiagnosisMixTarget,
  cards: readonly NumericShadeCard[],
) {
  const plan = planDiagnosisMixShadow(zone, target, cards);
  const solverTarget = solverTargetFromDiagnosisTarget(target);
  if (plan.status !== "ready-shadow") {
    return {
      plan, solverTarget, candidates: [] as NumericMixCandidate[], runtimeMs: 0,
      solverInvoked: false, plannerParityOk: plan.candidates.length === 0,
    };
  }
  const start = performance.now();
  const solved = solveNumericMix(cards, solverTarget);
  const runtimeMs = performance.now() - start;
  const candidates = filterDiagnosisNaturalShare(
    solved.candidates, cards, solverTarget.totalGrams,
    plan.solverConstraints.naturalComponentMinimumShare,
  );
  return {
    plan, solverTarget, candidates, runtimeMs, solverInvoked: true,
    plannerParityOk: candidateListsMatch(plan.candidates, candidates),
  };
}

function dedicatedNaturalShare(
  components: readonly TruthComponent[],
  cards: ReadonlyMap<string, NumericShadeCard>,
  totalGrams: number,
): number {
  const naturalGrams = components.reduce((total, component) => {
    const reflection = cards.get(component.shadeCode)?.reflection;
    const dedicatedNatural = reflection !== null && reflection !== undefined &&
      reflection.natural === 1 &&
      Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
    return total + (dedicatedNatural ? component.grams : 0);
  }, 0);
  return round(naturalGrams / totalGrams);
}

function benchmarkObservationMetrics(
  candidate: NumericMixCandidate | undefined,
  second: NumericMixCandidate | undefined,
  target: NumericMixTarget,
  cards: ReadonlyMap<string, NumericShadeCard>,
  runtimeMs: number,
  naturalMinimumShare = 0,
  truth?: readonly TruthComponent[],
  solverInvoked = true,
): MaxComponentsObservation["limit2"] {
  if (candidate === undefined) {
    return {
      candidate: [], componentCount: 0, score: null, margin: null, levelError: null,
      reflectionL1: null, reflectionL2: null, intensityError: null, naturalShare: null,
      axisLeakage: null, totalLeakage: null, maxAxisLeakage: null, violetLeakage: null,
      runtimeMs: round(runtimeMs), solverInvoked, naturalMinimumShare, dedicatedNaturalShare: null,
      ...(truth === undefined ? {} : { exactTruthRecovery: false, codeSetTruthRecovery: false }),
    };
  }
  const metrics = candidateMetrics(candidate, target, cards, second?.score ?? null, naturalMinimumShare);
  const targetReflection = normalizeTargetReflection(target.reflection);
  const axisLeakage = emptyReflection();
  for (const axis of REFLECTION_AXES) {
    axisLeakage[axis] = round(Math.max(0, candidate.predictedReflection[axis] - targetReflection[axis]));
  }
  const components = metrics.components;
  const exactTruthRecovery = truth === undefined ? undefined : exactComponentsMatch(candidate, truth);
  const truthCodes = truth === undefined ? [] : truth.map((item) => item.shadeCode).sort();
  const candidateCodes = components.map((item) => item.shadeCode).sort();
  const codeSetTruthRecovery = truth === undefined ? undefined :
    truthCodes.length === candidateCodes.length && truthCodes.every((code, index) => code === candidateCodes[index]);
  return {
    candidate: components,
    componentCount: components.length,
    score: candidate.score,
    margin: metrics.scoreMarginToSecond,
    levelError: metrics.levelError,
    reflectionL1: metrics.reflectionL1,
    reflectionL2: round(Math.sqrt(sum(REFLECTION_AXES.map((axis) =>
      Math.pow(candidate.predictedReflection[axis] - targetReflection[axis], 2))))),
    intensityError: round(Math.abs(candidate.predictedReflectionIntensity - target.reflectionIntensity)),
    naturalShare: metrics.naturalComponentShare,
    axisLeakage,
    totalLeakage: round(sum(REFLECTION_AXES.map((axis) => axisLeakage[axis]))),
    maxAxisLeakage: round(Math.max(...REFLECTION_AXES.map((axis) => axisLeakage[axis]))),
    violetLeakage: axisLeakage.violet,
    runtimeMs: round(runtimeMs),
    solverInvoked,
    naturalMinimumShare,
    dedicatedNaturalShare: dedicatedNaturalShare(components, cards, target.totalGrams),
    ...(truth === undefined ? {} : {
      exactTruthRecovery: exactComponentsMatch(candidate, truth),
      codeSetTruthRecovery: truthCodes.length === candidateCodes.length &&
        truthCodes.every((code, index) => code === candidateCodes[index]),
    }),
  };
}

function compareObservation(
  id: string,
  group: MaxComponentsObservation["group"],
  limit2: MaxComponentsObservation["limit2"],
  limit3: MaxComponentsObservation["limit2"],
  sensitivity?: MaxComponentsObservation["sensitivity"],
): MaxComponentsObservation {
  const signature = (parts: readonly TruthComponent[]): string =>
    parts.map((part) => part.shadeCode + ":" + part.grams).sort().join("|");
  return {
    id, group, limit2, limit3,
    candidateChanged: signature(limit2.candidate) !== signature(limit3.candidate),
    scoreDelta: limit2.score === null || limit3.score === null ? null : round(limit3.score - limit2.score),
    reflectionL1Delta: limit2.reflectionL1 === null || limit3.reflectionL1 === null ? null :
      round(limit3.reflectionL1 - limit2.reflectionL1),
    levelErrorDelta: limit2.levelError === null || limit3.levelError === null ? null :
      round(limit3.levelError - limit2.levelError),
    intensityErrorDelta: limit2.intensityError === null || limit3.intensityError === null ? null :
      round(limit3.intensityError - limit2.intensityError),
    totalLeakageDelta: limit2.totalLeakage === null || limit3.totalLeakage === null ? null :
      round(limit3.totalLeakage - limit2.totalLeakage),
    violetLeakageDelta: limit2.violetLeakage === null || limit3.violetLeakage === null ? null :
      round(limit3.violetLeakage - limit2.violetLeakage),
    runtimeDeltaMs: round(limit3.runtimeMs - limit2.runtimeMs),
    ...(sensitivity === undefined ? {} : { sensitivity }),
  };
}

function summarizeComparisonGroup(records: readonly MaxComponentsObservation[]) {
  const scoreDeltas = records.flatMap((item) => item.scoreDelta === null ? [] : [item.scoreDelta]);
  const l1Deltas = records.flatMap((item) => item.reflectionL1Delta === null ? [] : [item.reflectionL1Delta]);
  const classify = (values: readonly number[]) => ({
    improved: values.filter((value) => value < -0.000000001).length,
    tied: values.filter((value) => Math.abs(value) <= 0.000000001).length,
    worsened: values.filter((value) => value > 0.000000001).length,
  });
  const worst = (key: "reflectionL1Delta" | "totalLeakageDelta" | "violetLeakageDelta") =>
    records.filter((item) => item[key] !== null).sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0))[0] ?? null;
  const bestL1 = records.filter((item) => item.reflectionL1Delta !== null)
    .sort((a, b) => (a.reflectionL1Delta ?? 0) - (b.reflectionL1Delta ?? 0))[0] ?? null;
  const withMean = (values: readonly number[]) => ({ ...summarizeMetrics(values),
    mean: values.length === 0 ? null : round(sum(values) / values.length) });
  const timings = (limit: 2 | 3) => {
    const values = records
      .map((item) => item[limit === 2 ? "limit2" : "limit3"])
      .filter((item) => item.solverInvoked)
      .map((item) => item.runtimeMs);
    const summary = summarizeMetrics(values);
    return {
      solverCallCount: values.length,
      totalMs: round(sum(values)),
      medianMs: summary.median,
      maxMs: summary.max,
    };
  };
  return {
    observationCount: records.length,
    changedCandidateCount: records.filter((item) => item.candidateChanged).length,
    componentCountDistributionAt3: Object.fromEntries([0, 1, 2, 3].map((count) => [
      String(count), records.filter((item) => item.limit3.componentCount === count).length,
    ])),
    score: classify(scoreDeltas),
    reflectionL1: classify(l1Deltas),
    deltaScore: withMean(scoreDeltas),
    deltaReflectionL1: withMean(l1Deltas),
    worstReflectionL1Increase: worst("reflectionL1Delta"),
    worstTotalLeakageIncrease: worst("totalLeakageDelta"),
    worstVioletLeakageIncrease: worst("violetLeakageDelta"),
    greatestReflectionL1Improvement: bestL1,
    timingAt2: timings(2),
    timingAt3: timings(3),
    reverseExactRecoveryAt2: records.filter((item) => item.group === "Reverse" && item.limit2.exactTruthRecovery).length,
    reverseExactRecoveryAt3: records.filter((item) => item.group === "Reverse" && item.limit3.exactTruthRecovery).length,
    reverseCodeSetRecoveryAt2: records.filter((item) => item.group === "Reverse" && item.limit2.codeSetTruthRecovery).length,
    reverseCodeSetRecoveryAt3: records.filter((item) => item.group === "Reverse" && item.limit3.codeSetTruthRecovery).length,
  };
}


const PARSIMONY_THRESHOLDS = [0,0.0025,0.005,0.01,0.02,0.03,0.05] as const;
function goldenAshBeige(cardsInput: readonly NumericShadeCard[]) {
 const target: NumericMixTarget={targetLevel:6,reflection:{ash:0.5,beige:0.5},reflectionIntensity:1.5,totalGrams:20,maxComponentLevelDistance:2,minNaturalComponentShare:0.25};
 const cards=new Map(cardsInput.map(c=>[c.code,c]));
 const run=(maxComponents:2|3)=>{const input={...target,maxComponents};const start=performance.now();const solved=solveNumericMix(cardsInput,input);
 return benchmarkObservationMetrics(solved.candidates[0],solved.candidates[1],input,cards,performance.now()-start,0.25,undefined,true);};
 return {id:"golden-ash-beige-three-component",target,eligibility:"all known numeric shade cards; component level distance <=2; dedicated natural share >=0.25",totalGrams:20,gramStep:0.5,naturalMinimumShare:0.25,limit2:run(2),limit3:run(3)};
}
function simulateParsimony(records: readonly MaxComponentsObservation[], golden: ReturnType<typeof goldenAshBeige>) {
 type ParsimonyRow = Omit<MaxComponentsObservation, "group"> & { group: MaxComponentsObservation["group"] | "Golden" };
 const originalRows: ParsimonyRow[] = records.filter(x=>x.limit2.solverInvoked&&x.limit3.solverInvoked);
 const goldenRow: ParsimonyRow = {id:golden.id,group:"Golden",limit2:golden.limit2,limit3:golden.limit3,candidateChanged:true,scoreDelta:null,reflectionL1Delta:null,levelErrorDelta:null,intensityErrorDelta:null,totalLeakageDelta:null,violetLeakageDelta:null,runtimeDeltaMs:0};
 const allRows = [...originalRows,goldenRow];
 const base = sum(originalRows.map(x=>Math.max(0,(x.limit2.score??0)-(x.limit3.score??0))));
 const goldBase = Math.max(0,(golden.limit2.score??0)-(golden.limit3.score??0));
 const simulations = PARSIMONY_THRESHOLDS.map(threshold=>{
  const choose=(item:ParsimonyRow)=>{const gain=(item.limit2.score??0)-(item.limit3.score??0);const use3=gain+1e-12>=threshold;const selected=use3?item.limit3:item.limit2;
   return {item,gain,use3,selected,l1:(selected.reflectionL1??0)-(item.limit2.reflectionL1??0),leak:(selected.totalLeakage??0)-(item.limit2.totalLeakage??0),violet:(selected.violetLeakage??0)-(item.limit2.violetLeakage??0)};};
  const original=originalRows.map(choose), goldenChoice=choose(goldenRow), combined=[...original,goldenChoice];
  const kept=sum(original.filter(x=>x.use3).map(x=>Math.max(0,x.gain)));
  const goldenKept=goldenChoice.use3?Math.max(0,goldenChoice.gain):0;
  const reverse=original.filter(x=>x.item.group==="Reverse");
  const sensitivity=original.filter(x=>x.item.group==="Sensitivity");
  const accepted=original.filter(x=>x.use3&&x.selected.componentCount===3);
  const rejected=original.filter(x=>!x.use3&&x.item.limit3.componentCount===3);
  const max=(values:number[])=>round(Math.max(0,...values));
  const l1=(items:typeof combined)=>({totalDelta:round(sum(items.map(x=>x.l1))),meanDelta:round(sum(items.map(x=>x.l1))/items.length),maxIncrease:max(items.map(x=>x.l1)),worsenedCount:items.filter(x=>x.l1>1e-9).length});
  const maxLeak=(items:typeof combined)=>({total:max(items.map(x=>x.leak)),violet:max(items.map(x=>x.violet))});
  const exact=reverse.filter(x=>x.selected.exactTruthRecovery).length;
  const codeSet=reverse.filter(x=>x.selected.codeSetTruthRecovery).length;
  const goldenL1=round(goldenChoice.l1), goldenLeak=round(goldenChoice.leak), goldenViolet=round(goldenChoice.violet);
  const combinedL1=l1(combined), combinedLeak=maxLeak(combined);
  const criteria={
   goldenSelectsThreeComponent:goldenChoice.use3&&goldenChoice.selected.componentCount===3,
   reflectionL1IncreaseAtMost001:combinedL1.maxIncrease<=0.01,
   totalLeakageIncreaseAtMost001:combinedLeak.total<=0.01,
   violetLeakageIncreaseAtMost001:combinedLeak.violet<=0.01,
   retainsAtLeast80PercentOfOriginalScoreGain:base===0||kept/base>=0.8,
   reverseRecoveryNotBelowLimit2:exact>=originalRows.filter(x=>x.item.group==="Reverse"&&x.limit2.exactTruthRecovery).length&&codeSet>=originalRows.filter(x=>x.item.group==="Reverse"&&x.limit2.codeSetTruthRecovery).length,
   sensitivityConclusionAndDirectionStable:sensitivity.every(x=>x.item.sensitivity?.conclusion2===x.item.sensitivity?.conclusion3&&x.item.sensitivity?.direction2===x.item.sensitivity?.direction3),
  };
  const acceptedByGroup={Reverse:accepted.filter(x=>x.item.group==="Reverse").length,Diagnosis:accepted.filter(x=>x.item.group==="Diagnosis").length,Sensitivity:accepted.filter(x=>x.item.group==="Sensitivity").length};
  return {threshold,adoptedThreeComponentCount:{...acceptedByGroup,Golden:goldenChoice.use3&&goldenChoice.selected.componentCount===3?1:0,total:accepted.length+(goldenChoice.use3&&goldenChoice.selected.componentCount===3?1:0)},
   retainedScoreGain:{original:round(kept),originalPercent:base?round(100*kept/base):100,golden:round(goldenKept),goldenPercent:goldBase?round(100*goldenKept/goldBase):100,combined:round(kept+goldenKept),combinedPercent:base+goldBase?round(100*(kept+goldenKept)/(base+goldBase)):100},
   reflectionL1:{...l1(original),maxIncrease:l1(original).maxIncrease},maxTotalLeakageIncrease:maxLeak(original).total,maxVioletLeakageIncrease:maxLeak(original).violet,
   reverseRecovery:{exact,codeSet,limit2Exact:originalRows.filter(x=>x.item.group==="Reverse"&&x.limit2.exactTruthRecovery).length,limit2CodeSet:originalRows.filter(x=>x.item.group==="Reverse"&&x.limit2.codeSetTruthRecovery).length},
   sensitivityStable:criteria.sensitivityConclusionAndDirectionStable,
   smallestAcceptedThreeComponentGain:accepted.length?round(Math.min(...accepted.map(x=>x.gain))):null,
   largestRejectedThreeComponentGain:rejected.length?round(Math.max(...rejected.map(x=>x.gain))):null,
   golden:{selectedLimit:goldenChoice.use3?3:2,selectedThreeComponent:goldenChoice.use3&&goldenChoice.selected.componentCount===3,scoreGain:round(goldenChoice.gain),reflectionL1Delta:goldenL1,totalLeakageDelta:goldenLeak,violetLeakageDelta:goldenViolet},
   combined40:{reflectionL1:combinedL1,maxTotalLeakageIncrease:combinedLeak.total,maxVioletLeakageIncrease:combinedLeak.violet,retainedScoreGain:round(kept+goldenKept)},
   criteria,qualifies:Object.values(criteria).every(Boolean)};
 });
 const qualified=simulations.filter(x=>x.qualifies).sort((a,b)=>a.adoptedThreeComponentCount.total-b.adoptedThreeComponentCount.total||b.threshold-a.threshold);
 const selectedThreshold=qualified[0]?.threshold??null;
 const recommendation=selectedThreshold===null?"DO_NOT_ADOPT_YET":selectedThreshold===0?"ADOPT_LIMIT_3_WITHOUT_GATE":"ADOPT_LIMIT_3_LATER_IN_PLANNER_SHADOW";
 return {thresholds:simulations,selectedThreshold,recommendation,qualificationCount:qualified.length};
}

export function runMaxComponentsComparison(
  cardsInput: readonly NumericShadeCard[] = buildNumericShadeCards(),
) {
  const cards = new Map(cardsInput.map((card) => [card.code, card]));
  const observations: MaxComponentsObservation[] = [];
  const plannerParityViolations: string[] = [];
  const runDiagnosis = (scenario: DiagnosisScenario, maxComponents: 2 | 3) => {
    const target: DiagnosisMixTarget = { ...scenario.target, maxComponents };
    const measured = runMeasuredDiagnosisSolver(scenario.zone, target, cardsInput);
    if (!measured.plannerParityOk) plannerParityViolations.push(
      `Diagnosis:${scenario.id}:maxComponents=${maxComponents}`,
    );
    return {
      plan: measured.plan,
      metrics: benchmarkObservationMetrics(
        measured.candidates[0], measured.candidates[1], measured.solverTarget, cards,
        measured.runtimeMs, measured.plan.solverConstraints.naturalComponentMinimumShare,
        undefined, measured.solverInvoked,
      ),
    };
  };
  for (const scenario of REVERSE_SCENARIOS) {
    const baseTarget: NumericMixTarget = {
      ...mixVector(scenario.truth, cards), maxComponentLevelDistance: 2,
    };
    const target2 = { ...baseTarget, maxComponents: 2 as const };
    const target3 = { ...baseTarget, maxComponents: 3 as const };
    const start2 = performance.now();
    const solved2 = solveNumericMix(cardsInput, target2);
    const time2 = performance.now() - start2;
    const start3 = performance.now();
    const solved3 = solveNumericMix(cardsInput, target3);
    const time3 = performance.now() - start3;
    observations.push(compareObservation(
      scenario.id, "Reverse",
      benchmarkObservationMetrics(solved2.candidates[0], solved2.candidates[1], target2, cards, time2, 0, scenario.truth, true),
      benchmarkObservationMetrics(solved3.candidates[0], solved3.candidates[1], target3, cards, time3, 0, scenario.truth, true),
    ));
  }
  for (const scenario of DIAGNOSIS_SCENARIOS) {
    const result2 = runDiagnosis(scenario, 2);
    const result3 = runDiagnosis(scenario, 3);
    observations.push(compareObservation(scenario.id, "Diagnosis", result2.metrics, result3.metrics));
  }
  for (const scenario of SENSITIVITY_SCENARIOS) {
    const runPair = (maxComponents: 2 | 3) => {
      const baselineTarget: DiagnosisMixTarget = { ...sensitivityBaseTarget, maxComponents };
      const changedTarget: DiagnosisMixTarget = { ...scenario.target, maxComponents };
      const baselineRun = runMeasuredDiagnosisSolver(sensitivityBaseZone, baselineTarget, cardsInput);
      const changedRun = runMeasuredDiagnosisSolver(scenario.zone, changedTarget, cardsInput);
      const baselineMetrics = benchmarkObservationMetrics(
        baselineRun.candidates[0], baselineRun.candidates[1], baselineRun.solverTarget, cards,
        baselineRun.runtimeMs, baselineRun.plan.solverConstraints.naturalComponentMinimumShare,
        undefined, baselineRun.solverInvoked,
      );
      const changedMetrics = benchmarkObservationMetrics(
        changedRun.candidates[0], changedRun.candidates[1], changedRun.solverTarget, cards,
        changedRun.runtimeMs, changedRun.plan.solverConstraints.naturalComponentMinimumShare,
        undefined, changedRun.solverInvoked,
      );
      const gramsL1ByCode = gramL1(baselineMetrics.candidate, changedMetrics.candidate);
      const levelErrorDelta = baselineMetrics.levelError === null || changedMetrics.levelError === null
        ? null : round(changedMetrics.levelError - baselineMetrics.levelError);
      const reflectionL1Delta = baselineMetrics.reflectionL1 === null || changedMetrics.reflectionL1 === null
        ? null : round(changedMetrics.reflectionL1 - baselineMetrics.reflectionL1);
      const scoreDelta = baselineMetrics.score === null || changedMetrics.score === null
        ? null : round(changedMetrics.score - baselineMetrics.score);
      const responseChanged = gramsL1ByCode > 0.000001 ||
        (levelErrorDelta !== null && Math.abs(levelErrorDelta) > 0.000001) ||
        (reflectionL1Delta !== null && Math.abs(reflectionL1Delta) > 0.000001) ||
        (scoreDelta !== null && Math.abs(scoreDelta) > 0.000001);
      const direction = levelErrorDelta === null || reflectionL1Delta === null || scoreDelta === null
        ? "unmeasurable"
        : [levelErrorDelta, reflectionL1Delta, scoreDelta].map((value) =>
          value < -0.000001 ? "-" : value > 0.000001 ? "+" : "0").join(":");
      return {
        baselineMetrics, changedMetrics, gramsL1ByCode, levelErrorDelta, reflectionL1Delta,
        scoreDelta, responseChanged, direction,
        baselineParityOk: baselineRun.plannerParityOk,
        changedParityOk: changedRun.plannerParityOk,
      };
    };
    const pair2 = runPair(2);
    const pair3 = runPair(3);
    if (!pair2.baselineParityOk) plannerParityViolations.push(`Sensitivity:${scenario.id}:baseline:maxComponents=2`);
    if (!pair2.changedParityOk) plannerParityViolations.push(`Sensitivity:${scenario.id}:changed:maxComponents=2`);
    if (!pair3.baselineParityOk) plannerParityViolations.push(`Sensitivity:${scenario.id}:baseline:maxComponents=3`);
    if (!pair3.changedParityOk) plannerParityViolations.push(`Sensitivity:${scenario.id}:changed:maxComponents=3`);
    observations.push(compareObservation(
      scenario.id, "Sensitivity", pair2.baselineMetrics, pair3.baselineMetrics, {
        pairId: scenario.id,
        metric2: pair2.gramsL1ByCode,
        metric3: pair3.gramsL1ByCode,
        metricDelta: round(pair3.gramsL1ByCode - pair2.gramsL1ByCode),
        levelErrorChange2: pair2.levelErrorDelta === null ? null : Math.abs(pair2.levelErrorDelta),
        levelErrorChange3: pair3.levelErrorDelta === null ? null : Math.abs(pair3.levelErrorDelta),
        reflectionL1Change2: pair2.reflectionL1Delta === null ? null : Math.abs(pair2.reflectionL1Delta),
        reflectionL1Change3: pair3.reflectionL1Delta === null ? null : Math.abs(pair3.reflectionL1Delta),
        scoreDelta2: pair2.scoreDelta,
        scoreDelta3: pair3.scoreDelta,
        conclusion2: pair2.responseChanged ? "changed" : "unchanged",
        conclusion3: pair3.responseChanged ? "changed" : "unchanged",
        direction2: pair2.direction,
        direction3: pair3.direction,
        conclusionChanged: pair2.responseChanged !== pair3.responseChanged,
        responseDirectionChanged: pair2.direction !== pair3.direction,
      },
    ));
    observations.push(compareObservation(
      `${scenario.id}:changed`, "Sensitivity", pair2.changedMetrics, pair3.changedMetrics, {
        pairId: scenario.id,
        metric2: pair2.gramsL1ByCode,
        metric3: pair3.gramsL1ByCode,
        metricDelta: round(pair3.gramsL1ByCode - pair2.gramsL1ByCode),
        levelErrorChange2: pair2.levelErrorDelta === null ? null : Math.abs(pair2.levelErrorDelta),
        levelErrorChange3: pair3.levelErrorDelta === null ? null : Math.abs(pair3.levelErrorDelta),
        reflectionL1Change2: pair2.reflectionL1Delta === null ? null : Math.abs(pair2.reflectionL1Delta),
        reflectionL1Change3: pair3.reflectionL1Delta === null ? null : Math.abs(pair3.reflectionL1Delta),
        scoreDelta2: pair2.scoreDelta,
        scoreDelta3: pair3.scoreDelta,
        conclusion2: pair2.responseChanged ? "changed" : "unchanged",
        conclusion3: pair3.responseChanged ? "changed" : "unchanged",
        direction2: pair2.direction,
        direction3: pair3.direction,
        conclusionChanged: pair2.responseChanged !== pair3.responseChanged,
        responseDirectionChanged: pair2.direction !== pair3.direction,
      },
    ));
  }
  const golden = goldenAshBeige(cardsInput);
  const parsimonyGate = simulateParsimony(observations, golden);
  const changedDiagnosisDetails = observations.filter(x=>x.group==="Diagnosis"&&x.candidateChanged).map(x=>({id:x.id,candidate2:x.limit2.candidate,candidate3:x.limit3.candidate,score2:x.limit2.score,score3:x.limit3.score,scoreGain:round((x.limit2.score??0)-(x.limit3.score??0)),reflectionL1_2:x.limit2.reflectionL1,reflectionL1_3:x.limit3.reflectionL1,reflectionL1Delta:x.reflectionL1Delta,reflectionL2_2:x.limit2.reflectionL2,reflectionL2_3:x.limit3.reflectionL2,levelError2:x.limit2.levelError,levelError3:x.limit3.levelError,levelErrorDelta:x.levelErrorDelta,intensityError2:x.limit2.intensityError,intensityError3:x.limit3.intensityError,intensityErrorDelta:x.intensityErrorDelta,totalLeakage2:x.limit2.totalLeakage,totalLeakage3:x.limit3.totalLeakage,totalLeakageDelta:x.totalLeakageDelta,violetLeakage2:x.limit2.violetLeakage,violetLeakage3:x.limit3.violetLeakage,violetLeakageDelta:x.violetLeakageDelta,naturalShare2:x.limit2.dedicatedNaturalShare,naturalShare3:x.limit3.dedicatedNaturalShare,smallestComponent3:x.limit3.candidate.length?Math.min(...x.limit3.candidate.map(c=>c.grams)):null}));
  const pairedRuntime=summarizeMetrics(observations.filter(x=>x.limit2.solverInvoked&&x.limit3.solverInvoked).map(x=>x.limit2.runtimeMs+x.limit3.runtimeMs));
  const groups = {
    Reverse: observations.filter((item) => item.group === "Reverse"),
    Diagnosis: observations.filter((item) => item.group === "Diagnosis"),
    Sensitivity: observations.filter((item) => item.group === "Sensitivity"),
  };
  const invariantViolations = observations.filter((item) =>
    item.scoreDelta !== null && item.scoreDelta > 0.000000001).map((item) => ({
      id: item.id, score2: item.limit2.score, score3: item.limit3.score, delta: item.scoreDelta,
    }));
  const ashBeigeDiagnosis = observations.find((item) => item.group === "Diagnosis" &&
    item.id.toLowerCase().includes("ash-beige")) ?? null;
  const maxRuntime3 = Math.max(0, ...observations
    .filter((item) => item.limit3.solverInvoked)
    .map((item) => item.limit3.runtimeMs));
  const meaningfulImprovement = Object.values(groups).some((items) => items.some((item) =>
    (item.reflectionL1Delta !== null && item.reflectionL1Delta < -0.000000001) ||
    (item.scoreDelta !== null && item.scoreDelta < -0.000000001)));
  const thresholdViolations = observations.filter((item) =>
    (item.reflectionL1Delta ?? 0) > 0.05 ||
    (item.totalLeakageDelta ?? 0) > 0.05 ||
    (item.violetLeakageDelta ?? 0) > 0.05).map((item) => ({
      id: item.id, reflectionL1Delta: item.reflectionL1Delta,
      totalLeakageDelta: item.totalLeakageDelta, violetLeakageDelta: item.violetLeakageDelta,
    }));
  const recommendation = invariantViolations.length === 0 && thresholdViolations.length === 0 &&
    plannerParityViolations.length === 0 && maxRuntime3 <= 2000 && meaningfulImprovement
    ? "ADOPT_LIMIT_3_LATER_IN_PLANNER_SHADOW"
    : "DO_NOT_ADOPT_YET";
  return {
    approvedForFormulaExecution: false as const,
    counts: { Reverse: groups.Reverse.length, Diagnosis: groups.Diagnosis.length, Sensitivity: groups.Sensitivity.length, total: observations.length },
    groups: {
      Reverse: summarizeComparisonGroup(groups.Reverse),
      Diagnosis: summarizeComparisonGroup(groups.Diagnosis),
      Sensitivity: summarizeComparisonGroup(groups.Sensitivity),
      Overall: summarizeComparisonGroup(observations),
    },
    sensitivityPairs: observations.filter((item) => item.group === "Sensitivity" && !item.id.endsWith(":changed")),
    ashBeigeDiagnosis,
    goldenAshBeige: golden,
    parsimonyGate,
    changedDiagnosisDetails,
    pairedSolverRuntimeMs: { count: pairedRuntime.count, median: pairedRuntime.median, max: pairedRuntime.max },
    invariantViolations,
    thresholdViolations,
    plannerParityViolations,
    maxSingleCallAt3Ms: round(maxRuntime3),
    meaningfulImprovement,
    recommendation,
    observations,
  };
}
