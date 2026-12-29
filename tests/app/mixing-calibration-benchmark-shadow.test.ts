import { describe, expect, it } from "vitest";
import {
  DIAGNOSIS_SCENARIOS,
  MIXING_BENCHMARK_THRESHOLDS,
  REVERSE_SCENARIOS,
  SENSITIVITY_SCENARIOS,
  isMixingCalibrationBenchmarkExecutionApproved,
  runDiagnosisScenario,
  runReverseScenario,
  runSensitivityScenario,
  measureRepresentationGap,
  summarizeMetrics,
} from "../../src/app/mixing-calibration-benchmark-shadow.js";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";

const cards = buildNumericShadeCards();
const reverseResults: ReturnType<typeof runReverseScenario>[] = [];
const diagnosisResults: ReturnType<typeof runDiagnosisScenario>[] = [];
const sensitivityResults: ReturnType<typeof runSensitivityScenario>[] = [];

describe("mixing calibration benchmark — layer 1: direct solver reversal", () => {
  it.each(REVERSE_SCENARIOS)("$id has a feasible truth mixture and measurable solver reversal", (scenario) => {
    const result = runReverseScenario(scenario, cards);
    reverseResults.push(result);
    expect(result).toBeDefined();
    if (result === undefined) throw new Error(`Missing reverse benchmark result: ${scenario.id}`);
    expect(result.truthFeasible).toBe(true);
    expect(result.truthConstraints).toEqual({ totalGrams: true, componentDistance: true, gramStep: true });
    expect(result.truthCandidateRank).not.toBeNull();
    expect(result.candidate).not.toBeNull();
    expect(result.equivalentCandidateFound).toBe(true);
    expect(result.selectedCandidateWorseThanTruth).toBe(false);
    expect(result.constraintViolations).toBe(0);
    expect(result.target.totalGrams).toBe(20);
    expect(result.truth.every((component) => Number.isInteger(component.grams * 2))).toBe(true);
  });

  it("locks the 18-scenario matrix, coverage axes and mathematical acceptance thresholds", () => {
    expect(REVERSE_SCENARIOS).toHaveLength(18);
    expect(REVERSE_SCENARIOS.filter((item) => item.category === "single")).toHaveLength(6);
    expect(REVERSE_SCENARIOS.filter((item) => item.category === "same-level")).toHaveLength(4);
    expect(REVERSE_SCENARIOS.filter((item) => item.category === "cross-level-1")).toHaveLength(4);
    expect(REVERSE_SCENARIOS.filter((item) => item.category === "cross-level-2")).toHaveLength(4);
    expect(MIXING_BENCHMARK_THRESHOLDS).toEqual({ levelError: 0.1, reflectionL1: 0.05, gramStep: 0.5 });
    const usedCodes = new Set(REVERSE_SCENARIOS.flatMap((item) => item.truth.map((part) => part.shadeCode)));
    for (const code of usedCodes) {
      expect(cards.some((card) => card.code === code && card.knowledge === "known")).toBe(true);
    }
    const axes = new Set(REVERSE_SCENARIOS.flatMap((item) => item.truth.flatMap((part) => {
      const axis = cards.find((card) => card.code === part.shadeCode)?.primaryReflection;
      return axis === null || axis === undefined ? [] : [axis];
    })));
    for (const axis of ["natural", "ash", "beige", "gold", "copper", "violet"]) {
      expect([...axes]).toContain(axis);
    }
  });
});

describe("mixing calibration benchmark — layer 2: diagnosis planner baseline", () => {
  it.each(DIAGNOSIS_SCENARIOS)("$id records planner status, constraints and candidate state", (scenario) => {
    const result = runDiagnosisScenario(scenario, cards);
    diagnosisResults.push(result);
    expect(result).toBeDefined();
    if (result === undefined) throw new Error(`Missing diagnosis benchmark result: ${scenario.id}`);
    expect(result.status).toBe(scenario.expectedStatus);
    expect(result.reasonCode).toBe(scenario.expectedReason);
    expect(result.approvedForFormulaExecution).toBe(false);
    if (scenario.expectedStatus === "assessment") {
      expect(result.candidate).toBeNull();
      expect(result.constraintViolations).toBe(0);
    }
    if (scenario.expectedNaturalShare > 0) {
      expect(result.naturalComponentRequired).toBe(true);
      expect(result.naturalComponentMinimumShare).toBe(scenario.expectedNaturalShare);
      expect(result.candidate).not.toBeNull();
      expect(result.candidate?.naturalShareViolation).toBe(false);
    }
  });

  it("records every enumerated requirement (13 listed cases, despite the request label saying 12)", () => {
    expect(DIAGNOSIS_SCENARIOS).toHaveLength(13);
    expect(diagnosisResults.filter((result) => result.status === "assessment").every((result) => result.candidate === null)).toBe(true);
    expect(diagnosisResults.filter((result) => result.naturalComponentRequired)).toHaveLength(3);
    expect(diagnosisResults.filter((result) => result.id.startsWith("grey-") && result.id !== "grey-without-strategy")
      .every((result) => result.candidate?.naturalShareViolation === false)).toBe(true);
  });
});

describe("mixing calibration benchmark — representation gap metric", () => {
  it("returns zero for identical intended and encoded targets", () => {
    const vector = { natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 };
    expect(measureRepresentationGap(6, vector, 6, vector)).toEqual({
      representationLevelGap: 0, representationReflectionGap: 0,
    });
  });

  it("measures a manually calculable non-zero level and L1 vector gap", () => {
    const intended = { natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 };
    const encoded = { natural: 0, ash: 0.25, beige: 0.75, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 };
    expect(measureRepresentationGap(6, intended, 6.25, encoded)).toEqual({
      representationLevelGap: 0.25, representationReflectionGap: 0.5,
    });
  });
});

describe("mixing calibration benchmark — layer 3: one-variable sensitivity", () => {
  it.each(SENSITIVITY_SCENARIOS)("$id changes exactly one declared input", (scenario) => {
    const result = runSensitivityScenario(scenario, cards);
    sensitivityResults.push(result);
    expect(result).toBeDefined();
    if (result === undefined) throw new Error(`Missing sensitivity result: ${scenario.id}`);
    expect(result.baselineStatus).toBe("ready-shadow");
    expect(result.changedStatus).toBe("ready-shadow");
    expect(result.baselineValue).not.toBe(result.changedValue);
    expect(result.baselineRepresentationLevelGap).toBe(0);
    expect(result.changedRepresentationLevelGap).toBe(0);
    expect(result.baselineRepresentationReflectionGap).toBe(0);
    expect(result.changedRepresentationReflectionGap).toBe(0);
  });

  it("locks the six perturbations and reports reflection intensity as a supported scalar input", () => {
    expect(SENSITIVITY_SCENARIOS).toHaveLength(6);
    expect(SENSITIVITY_SCENARIOS.filter((item) => item.variable === "currentLevel")).toHaveLength(2);
    expect(SENSITIVITY_SCENARIOS.filter((item) => item.variable === "greyPercentage")).toHaveLength(2);
    expect(SENSITIVITY_SCENARIOS.filter((item) => item.variable === "reflectionIntensity")).toHaveLength(2);
    for (const scenario of SENSITIVITY_SCENARIOS) {
      expect(scenario.intendedTarget.reflectionVector).not.toBe(scenario.target.reflection);
      expect(scenario.intendedTarget.reflectionVector).toEqual({
        natural: 0, ash: 0.5, beige: 0.5, gold: 0, copper: 0,
        red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
      });
      expect(scenario.intendedTarget.targetLevel).toBe(6);
    }
    const greyThresholdCase = sensitivityResults.find((item) => item.id.includes("crosses-natural-share-threshold"));
    expect(greyThresholdCase?.baselineValue).toBe(30);
    expect(greyThresholdCase?.changedValue).toBe(50);
    expect(diagnosisResults.find((item) => item.id === "grey-30-full-coverage")?.naturalComponentMinimumShare).toBe(0.25);
    expect(diagnosisResults.find((item) => item.id === "grey-60-full-coverage")?.naturalComponentMinimumShare).toBe(0.5);
    expect(greyThresholdCase?.baselineComponents).not.toEqual(greyThresholdCase?.changedComponents);
    const intensityIncrease = sensitivityResults.find((item) => item.id === "reflection-intensity-plus-0-5");
    expect(intensityIncrease?.baselineIntendedReflectionIntensity).toBe(1.5);
    expect(intensityIncrease?.changedIntendedReflectionIntensity).toBe(2);
    expect(intensityIncrease?.baselineEncodedReflectionIntensity).toBe(1.5);
    expect(intensityIncrease?.changedEncodedReflectionIntensity).toBe(2);
    expect(intensityIncrease?.baselineReflectionIntensityGap).toBe(0);
    expect(intensityIncrease?.changedReflectionIntensityGap).toBe(0);
    expect(intensityIncrease?.baselineComponents).toEqual(intensityIncrease?.changedComponents);
    expect(intensityIncrease?.baselineScore).toBeCloseTo(0.424918, 6);
    expect(intensityIncrease?.changedScore).toBeCloseTo(0.924918, 6);
    expect(intensityIncrease?.baselineScoreMarginToSecond).not.toBeNull();
    expect(intensityIncrease?.changedScoreMarginToSecond).not.toBeNull();
    expect(sensitivityResults.filter((item) => item.variable === "reflectionIntensity")
      .every((item) => item.baselineEncodedReflectionVector.ash === item.changedEncodedReflectionVector.ash &&
        item.baselineEncodedReflectionVector.beige === item.changedEncodedReflectionVector.beige)).toBe(true);
  });
});

describe("mixing calibration benchmark — measured run artifact", () => {
  it("emits the actual benchmark records and aggregate distribution for documentation", () => {
    const aggregate = (records: Array<{ candidate: { levelError: number; reflectionL1: number } | null; runtimeMs: number; constraintViolations: number }>) => ({
      count: records.length,
      levelError: summarizeMetrics(records.flatMap((record) => record.candidate ? [record.candidate.levelError] : [])),
      reflectionL1: summarizeMetrics(records.flatMap((record) => record.candidate ? [record.candidate.reflectionL1] : [])),
      runtimeMs: summarizeMetrics(records.map((record) => record.runtimeMs)),
      constraintViolations: records.reduce((total, record) => total + record.constraintViolations, 0),
    });
    expect(reverseResults).toHaveLength(18);
    expect(diagnosisResults).toHaveLength(13);
    expect(sensitivityResults).toHaveLength(6);
    const worst10 = [
      ...reverseResults.flatMap((item) => item.candidate === null ? [] : [{
        layer: item.layer, id: item.id, levelError: item.candidate.levelError,
        reflectionL1: item.candidate.reflectionL1, candidate: item.candidate.components,
        truth: item.truth, candidateScore: item.candidate.score, truthScore: item.truthScore,
        scoreMarginToSecond: item.candidate.scoreMarginToSecond,
        deviationCause: item.candidate.reflectionL1 > 0
          ? `Six-decimal card-vector rounding; observed L1=${item.candidate.reflectionL1}, level error=${item.candidate.levelError}, selected score=${item.candidate.score}, truth score=${item.truthScore}.`
          : "No measurable deviation from the synthetic truth.",
      }]),
      ...diagnosisResults.flatMap((item) => item.candidate === null ? [] : [{
        layer: item.layer, id: item.id, levelError: item.candidate.levelError,
        reflectionL1: item.candidate.reflectionL1, candidate: item.candidate.components,
        targetReflection: item.targetReflection, candidateReflection: item.candidate.predictedReflection,
        candidateScore: item.candidate.score, scoreMarginToSecond: item.candidate.scoreMarginToSecond,
        naturalComponentMinimumShare: item.naturalComponentMinimumShare,
        naturalComponentShare: item.candidate.naturalComponentShare,
        deviationCause: item.naturalComponentMinimumShare > 0
          ? `Natural-share constraint: required=${item.naturalComponentMinimumShare}, actual=${item.candidate.naturalComponentShare}; target natural axis=${item.targetReflection.natural ?? 0}; L1=${item.candidate.reflectionL1}; score=${item.candidate.score}.`
          : `Catalog-vector representation / score objective: target=${JSON.stringify(item.targetReflection)}, actual=${JSON.stringify(item.candidate.predictedReflection)}, L1=${item.candidate.reflectionL1}, level error=${item.candidate.levelError}, score=${item.candidate.score}, margin=${item.candidate.scoreMarginToSecond}.`,
      }]),
    ].sort((left, right) => right.levelError - left.levelError || right.reflectionL1 - left.reflectionL1).slice(0, 10);
    const payload = {
      executionApproved: isMixingCalibrationBenchmarkExecutionApproved(),
      counts: { reverse: reverseResults.length, diagnosis: diagnosisResults.length, sensitivity: sensitivityResults.length },
      reverse: aggregate(reverseResults),
      reverseByCategory: Object.fromEntries(["single", "same-level", "cross-level-1", "cross-level-2"].map((category) => [
        category, aggregate(reverseResults.filter((item) => item.category === category)),
      ])),
      diagnosis: aggregate(diagnosisResults),
      diagnosisByStatus: Object.fromEntries(["ready-shadow", "assessment", "blocked"].map((status) => [
        status, aggregate(diagnosisResults.filter((item) => item.status === status)),
      ])),
      sensitivity: {
        count: sensitivityResults.length,
        runtimeMs: summarizeMetrics(sensitivityResults.map((item) => item.runtimeMs)),
        representationLevelGap: summarizeMetrics(sensitivityResults.map((item) => item.changedRepresentationLevelGap)),
        representationReflectionGap: summarizeMetrics(sensitivityResults.map((item) => item.changedRepresentationReflectionGap)),
        levelErrorVsIntended: summarizeMetrics(sensitivityResults.flatMap((item) =>
          [item.baselineLevelErrorVsIntended, item.changedLevelErrorVsIntended]
            .filter((value): value is number => value !== null))),
        reflectionL1VsIntended: summarizeMetrics(sensitivityResults.flatMap((item) =>
          [item.baselineReflectionL1VsIntended, item.changedReflectionL1VsIntended]
            .filter((value): value is number => value !== null))),
        constraintViolations: sensitivityResults.reduce((total, item) =>
          total + item.baselineConstraintViolations + item.changedConstraintViolations, 0),
      },
      coldTargetWarmAxisLeakage: summarizeMetrics(reverseResults.flatMap((item) =>
        item.coldTarget && item.warmAxisLeakage !== null ? [item.warmAxisLeakage] : [])),
      coldTargetCount: reverseResults.filter((item) => item.coldTarget).length,
      reverseSuccess: reverseResults.filter((item) => item.equivalentCandidateFound).length,
      reverseConstraintViolations: reverseResults.reduce((total, item) => total + item.constraintViolations, 0),
      worst10,
      reverseRecords: reverseResults,
      diagnosisRecords: diagnosisResults,
      sensitivityRecords: sensitivityResults,
      totalScenarioCount: reverseResults.length + diagnosisResults.length + sensitivityResults.length,
    };
    console.log(`MIXING_BENCHMARK_JSON=${JSON.stringify(payload)}`);
    expect(payload.executionApproved).toBe(false);
    expect(payload.reverseSuccess).toBe(18);
    expect(payload.reverseConstraintViolations).toBe(0);
    expect(payload.sensitivity.constraintViolations).toBe(0);
  });
});


describe("maxComponents 2 versus 3 shadow benchmark", () => {
  it("compares all 43 existing observations without changing their fixtures", async () => {
    const { runMaxComponentsComparison } = await import("../../src/app/mixing-calibration-benchmark-shadow.js");
    const result = runMaxComponentsComparison(cards);
    console.log(`MAX_COMPONENTS_BENCHMARK_JSON=${JSON.stringify(result)}`);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.counts).toEqual({ Reverse: 18, Diagnosis: 13, Sensitivity: 12, total: 43 });
    expect(result.observations).toHaveLength(43);
    expect(result.invariantViolations).toEqual([]);
    expect(result.plannerParityViolations).toEqual([]);
    const pairedLimits = result.observations.flatMap((item) => [
      { limit: item.limit2, maxComponents: 2 },
      { limit: item.limit3, maxComponents: 3 },
    ]);
    for (const { limit, maxComponents } of pairedLimits) {
      expect(limit.componentCount).toBe(limit.candidate.length);
      expect(limit.componentCount).toBeLessThanOrEqual(maxComponents);
      expect(limit.solverInvoked).toBe(limit.candidate.length > 0);
      expect(limit.candidate.every((part) => Number.isInteger(part.grams * 2))).toBe(true);
      if (limit.candidate.length > 0) {
        expect(limit.candidate.reduce((sum, component) => sum + component.grams, 0)).toBe(20);
        expect(limit.dedicatedNaturalShare).not.toBeNull();
        expect((limit.dedicatedNaturalShare ?? 0) + 0.000001)
          .toBeGreaterThanOrEqual(limit.naturalMinimumShare);
      } else {
        expect(limit.dedicatedNaturalShare).toBeNull();
      }
    }
    expect(result.groups.Reverse.timingAt2.solverCallCount).toBe(18);
    expect(result.groups.Reverse.timingAt3.solverCallCount).toBe(18);
    expect(result.groups.Diagnosis.timingAt2.solverCallCount).toBe(9);
    expect(result.groups.Diagnosis.timingAt3.solverCallCount).toBe(9);
    expect(result.groups.Sensitivity.timingAt2.solverCallCount).toBe(12);
    expect(result.groups.Sensitivity.timingAt3.solverCallCount).toBe(12);
    expect(result.groups.Reverse.reverseExactRecoveryAt2).toBe(15);
    expect(result.groups.Reverse.reverseExactRecoveryAt3).toBe(15);
    expect(result.groups.Reverse.reverseCodeSetRecoveryAt2).toBe(15);
    expect(result.groups.Reverse.reverseCodeSetRecoveryAt3).toBe(15);
    expect(result.sensitivityPairs).toHaveLength(6);
    expect(result.invariantViolations).toEqual([]);
    expect(result.thresholdViolations.map((entry) => entry.id)).toEqual([
      "current-level-minus-1", "current-level-minus-1:changed",
      "current-level-plus-1", "current-level-plus-1:changed",
      "grey-minus-10-points", "grey-minus-10-points:changed",
      "grey-plus-20-points-crosses-natural-share-threshold",
      "grey-plus-20-points-crosses-natural-share-threshold:changed",
      "reflection-intensity-minus-0-5", "reflection-intensity-minus-0-5:changed",
      "reflection-intensity-plus-0-5", "reflection-intensity-plus-0-5:changed",
    ]);
    expect(result.maxSingleCallAt3Ms).toBe(result.groups.Overall.timingAt3.maxMs);
    expect(result.maxSingleCallAt3Ms).toBeLessThanOrEqual(2000);
    if (result.ashBeigeDiagnosis !== null) {
      expect(result.ashBeigeDiagnosis.limit2.reflectionL1).toBeCloseTo(1, 6);
      expect(result.ashBeigeDiagnosis.limit2.score).toBeCloseTo(0.612372, 6);
      expect(result.ashBeigeDiagnosis.limit3.reflectionL1).toBeCloseTo(0.666666, 6);
      expect(result.ashBeigeDiagnosis.limit3.score).toBeCloseTo(0.424918, 6);
    }

    expect(result.changedDiagnosisDetails).toHaveLength(5);
    expect(result.goldenAshBeige.limit2.candidate).toEqual([{shadeCode:"6/00",grams:5},{shadeCode:"6/11",grams:15}]);
    expect(result.goldenAshBeige.limit3.candidate).toEqual([{shadeCode:"6/00",grams:5},{shadeCode:"5/11",grams:10},{shadeCode:"8/27",grams:5}]);
    expect(result.goldenAshBeige.limit2.score).toBeCloseTo(0.612372,6);
    expect(result.goldenAshBeige.limit3.score).toBeCloseTo(0.424918,6);
    expect(result.goldenAshBeige.limit2.reflectionL1).toBeCloseTo(1,6);
    expect(result.goldenAshBeige.limit3.reflectionL1).toBeCloseTo(0.666666,6);
    expect(result.parsimonyGate.thresholds.map(x=>x.threshold)).toEqual([0,0.0025,0.005,0.01,0.02,0.03,0.05]);
    expect(result.parsimonyGate.selectedThreshold).toBeNull();
    expect(result.parsimonyGate.qualificationCount).toBe(0);
    expect(result.parsimonyGate.recommendation).toBe("DO_NOT_ADOPT_YET");
    expect(result.parsimonyGate.thresholds.every(x=>x.golden.selectedThreeComponent)).toBe(true);
    expect(result.parsimonyGate.thresholds.every(x=>!x.criteria.violetLeakageIncreaseAtMost001)).toBe(true);
    expect(result.pairedSolverRuntimeMs.count).toBe(39);
    expect(result.recommendation).toMatch(/ADOPT_LIMIT_3_LATER_IN_PLANNER_SHADOW|DO_NOT_ADOPT_YET/);
  }, 180000);
});
