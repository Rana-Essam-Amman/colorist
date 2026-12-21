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
