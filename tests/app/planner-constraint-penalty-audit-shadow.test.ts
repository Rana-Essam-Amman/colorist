import { beforeAll, describe, expect, it } from "vitest";
import { DIAGNOSIS_SCENARIOS } from "../../src/app/mixing-calibration-benchmark-shadow.js";
import { GOLDEN_SALON_SYNTHETIC_CASES } from "../../src/app/golden-salon-case-registry-shadow.js";
import {
  evaluatePlannerConstraintPenaltyAudit,
  type PlannerConstraintPenaltyAudit,
} from "../../src/app/planner-constraint-penalty-audit-shadow.js";
import { planDiagnosisMixShadow } from "../../src/app/diagnosis-mix-planner-shadow.js";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";

describe("planner constraint penalty audit shadow", () => {
  let audit: PlannerConstraintPenaltyAudit | undefined;

  beforeAll(() => {
    audit = evaluatePlannerConstraintPenaltyAudit();
  }, 120000);

  const result = (): PlannerConstraintPenaltyAudit => {
    if (audit === undefined) throw new Error("Constraint penalty audit fixture was not initialized.");
    return audit;
  };

  it("covers all 13 Benchmark scenarios and five seeded Golden zones without duplicate keys", () => {
    const current = result();
    const benchmark = current.items.filter((item) => item.source === "calibration_benchmark_diagnosis");
    const golden = current.items.filter((item) => item.source === "golden_registry_synthetic");
    const expectedGolden = GOLDEN_SALON_SYNTHETIC_CASES.flatMap((item) =>
      item.zones.map((zone) => item.caseId + "/" + zone.zoneId));
    expect(benchmark.map((item) => item.id)).toEqual(DIAGNOSIS_SCENARIOS.map((item) => item.id));
    expect(golden.map((item) => item.id)).toEqual(expectedGolden);
    expect(current.items).toHaveLength(18);
    expect(current.summary.bySource).toEqual({
      calibrationBenchmarkDiagnosis: 13,
      goldenRegistrySynthetic: 5,
    });
    expect(current.summary.plannerStatus).toEqual({
      solverReady: 14,
      assessment: 4,
      blocked: 0,
    });
    expect(current.summary.duplicateKeys).toEqual([]);
    expect(current.assessments).toHaveLength(4);
    expect(current.approvedForFormulaExecution).toBe(false);
  });

  it("keeps all score comparisons on the same goal, total grams and composition constraints", () => {
    const current = result();
    for (const item of current.items.filter((entry) => entry.plannerStatus === "solver-ready")) {
      expect(item.plannerLimit3Score).not.toBeNull();
      expect(item.unconstrainedLimit3Score).not.toBeNull();
      expect(item.totalGrams).toBeGreaterThan(0);
      expect(item.naturalComponentMinimumShare).toBeGreaterThanOrEqual(0);
      expect(item.naturalComponentMinimumShare).toBeLessThanOrEqual(1);
      expect(item.totalPenalty).not.toBeNull();
      expect(item.totalPenalty ?? 0).toBeGreaterThanOrEqual(-0.000001);
      if (item.classification === "no_penalty") {
        expect(item.totalPenalty ?? 0).toBeLessThanOrEqual(0.000001);
      }
      if (item.classification === "small_penalty") {
        expect(item.totalPenalty ?? 0).toBeGreaterThan(0.000001);
        expect(item.totalPenalty ?? 0).toBeLessThan(0.01);
      }
      if (item.classification === "material_penalty") {
        expect(item.totalPenalty ?? 0).toBeGreaterThanOrEqual(0.01);
        expect(item.totalPenalty ?? 0).toBeLessThan(0.1);
      }
      if (item.classification === "large_penalty") {
        expect(item.totalPenalty ?? 0).toBeGreaterThanOrEqual(0.1);
      }
      if (item.classification === "audit_gap") {
        expect(item.auditGapReason).not.toBeNull();
      }
    }
    expect(current.thresholdDefinitions.negativePenaltyTolerance).toBe(0.000001);
    expect(current.thresholdDefinitions.singleConstraintExplainsMostShare).toBe(0.8);
  });

  it("audits the exact planner code-eligibility rules and preserves composition constraints", () => {
    const current = result();
    const codeConstraints = current.constraintInventory.filter((entry) =>
      entry.kind === "code_eligibility");
    expect(codeConstraints.map((entry) => entry.id)).toEqual([
      "maxComponentLevelDistance",
      "allowedShadeCodes",
      "forbiddenShadeCodes",
    ]);
    const naturalShare = current.constraintInventory.find((entry) =>
      entry.id === "naturalComponentMinimumShare");
    expect(naturalShare?.kind).toBe("composition");
    expect(naturalShare?.treatment).toContain("يجب إبقاؤه");
    expect(current.constraintInventory.some((entry) =>
      entry.id === "numericTargetAndComposition" && entry.kind === "composition")).toBe(true);
    expect(current.preflightRules.some((rule) => rule.includes("PREVIOUSLY_COLORED"))).toBe(true);
    expect(current.preflightRules.some((rule) => rule.includes("GREY_POROSITY_INTERACTION_UNDEFINED"))).toBe(true);
  });

  it("includes the seeded Ash-Beige mix, its exact solver score and separate eligibility checks for 5/11 and 8/27", () => {
    const ash = result().ashBeige;
    expect(ash.classification).toBe("solver_search_gap");
    expect(ash.rootCauseClassification).toBe("audit_gap");
    expect(ash.caseId).toBe("synthetic-ash-beige-natural-share");
    expect(ash.zoneId).toBe("roots");
    expect(ash.currentShadeCode).toBe("5/00");
    expect(ash.currentLevel).toBe(5);
    expect(ash.targetLevel).toBe(6);
    expect(ash.targetReflection).toEqual({ ash: 0.5, beige: 0.5 });
    expect(ash.targetReflectionIntensity).toBe(1.5);
    expect(ash.greyPercentage).toBe(25);
    expect(ash.greyCoverageStrategy).toBe("FULL_COVERAGE");
    expect(ash.totalGrams).toBe(20);
    expect(ash.plannerMinimumNaturalShare).toBe(0.25);
    expect(ash.plannerLimit2Score).toBeCloseTo(0.612372, 6);
    expect(ash.plannerLimit3Score).toBeCloseTo(0.612372, 6);
    expect(ash.seededMix).toEqual([
      { code: "6/00", grams: 5 },
      { code: "5/11", grams: 10 },
      { code: "8/27", grams: 5 },
    ]);
    expect(ash.seededMixScore).toBeCloseTo(0.424918, 6);
    expect(ash.solverReturnedCandidateScore).toBeCloseTo(0.612372, 6);
    expect(ash.seededMixOutperformsSolverReturnedCandidate).toBe(true);
    expect(ash.seededMixEligibleUnderPlanner).toBe(true);
    expect(ash.seededMixScore).toBeLessThan(ash.solverReturnedCandidateScore ?? Number.POSITIVE_INFINITY);
    expect(ash.auditGapReason).toContain("لم يُرجع solver هذا المرشح الأفضل حسابياً");
    expect(result().summary.solverSearchGapCount).toBe(1);
    expect(ash.scoreAdvantageOverSolverCandidate).toBeCloseTo(0.187454, 6);
    expect(ash.seededMixIsBestUnconstrainedCandidate).toBe(false);
    expect(ash.betterUnconstrainedCandidateExists).toBe(false);
    expect(ash.auditGapReason).toContain("لم يُرجع solver هذا المرشح الأفضل حسابياً");
    expect(ash.seededMixEligibleUnderPlanner).toBe(true);
    expect(ash.naturalShareForSeededMix).toBeCloseTo(0.25, 9);
    expect(ash.minimumNaturalShareSatisfied).toBe(true);
    expect(ash.codeEligibility).toEqual([
      {
        code: "5/11",
        level: 5,
        distanceFromTarget: 1,
        allowedByPlanner: true,
        excludedByPlanner: false,
        reasons: [],
      },
      {
        code: "8/27",
        level: 8,
        distanceFromTarget: 2,
        allowedByPlanner: true,
        excludedByPlanner: false,
        reasons: [],
      },
    ]);
    expect(ash.auditGapReason).toContain("لم يُرجع solver هذا المرشح الأفضل حسابياً");
  });

  it("runs a one-constraint relaxation for every active eligibility constraint on material and large penalties", () => {
    const current = result();
    for (const item of [...current.materialPenalties, ...current.largePenalties]) {
      expect(item.constraintRelaxations.map((entry) => entry.constraintId)).toContain("maxComponentLevelDistance");
      expect(item.constraintRelaxations.length).toBeGreaterThan(0);
      for (const relaxation of item.constraintRelaxations) {
        expect(relaxation.auditGapReason).toBeNull();
        expect(relaxation.relaxedScore).not.toBeNull();
        expect(relaxation.gain).not.toBeNull();
      }
    }
    expect(current.ashBeige.constraintRelaxations.map((entry) => entry.constraintId))
      .toContain("maxComponentLevelDistance");
    expect(current.ashBeige.constraintRelaxations[0]?.explainsAllPenalty).toBe(false);
    expect(current.summary.constraintRelaxationTotals.maxComponentLevelDistance.explainsAllPenaltyAlone)
      .toBe(current.materialPenalties.length + current.largePenalties.length);
  });

  it("uses deterministic solver-input caching and leaves planner decisions unchanged", () => {
    const first = result();
    expect(first.summary.solverInputCount).toBe(first.summary.uniqueSolverInputCount);
    expect(first.summary.solverCalls).toBeGreaterThanOrEqual(first.summary.uniqueSolverInputCount);
    expect(first.summary.solverCacheHits + first.summary.planCacheHits).toBeGreaterThan(0);
    const scenario = DIAGNOSIS_SCENARIOS[0];
    if (scenario === undefined) throw new Error("Missing first Diagnosis benchmark scenario.");
    const plan = planDiagnosisMixShadow(scenario.zone, scenario.target, buildNumericShadeCards());
    const item = first.items.find((entry) => entry.id === scenario.id);
    expect(item).toBeDefined();
    expect(item?.plannerLimit2Score).toBe(plan.threeComponentGate?.limit2Score);
    expect(item?.plannerLimit3Score).toBe(plan.threeComponentGate?.limit3Score);
    expect(item?.gateDecisionReason).toBe(plan.threeComponentGate?.decisionReason);
    const second = evaluatePlannerConstraintPenaltyAudit();
    expect({ ...first, summary: { ...first.summary, elapsedMs: null } })
      .toEqual({ ...second, summary: { ...second.summary, elapsedMs: null } });
    expect(second.approvedForFormulaExecution).toBe(false);
  }, 120000);

  it("prints the complete machine-readable penalty audit for CI review", () => {
    const current = result();
    console.log("PLANNER_CONSTRAINT_PENALTY_JSON=" + JSON.stringify(current));
    expect(current.summary.total).toBe(18);
    expect(current.approvedForFormulaExecution).toBe(false);
  });
});
