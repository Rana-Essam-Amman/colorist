import { beforeAll, describe, expect, it } from "vitest";
import {
  DIAGNOSIS_SCENARIOS,
} from "../../src/app/mixing-calibration-benchmark-shadow.js";
import {
  evaluatePlannerGateCoverageAudit,
  PLANNER_GATE_COVERAGE_THRESHOLD,
} from "../../src/app/planner-gate-coverage-audit-shadow.js";
import { GOLDEN_SALON_SYNTHETIC_CASES } from "../../src/app/golden-salon-case-registry-shadow.js";
import { planDiagnosisMixShadow } from "../../src/app/diagnosis-mix-planner-shadow.js";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";

describe("planner gate coverage audit shadow", () => {
  let cachedAudit: ReturnType<typeof evaluatePlannerGateCoverageAudit> | undefined;
  beforeAll(() => {
    cachedAudit = evaluatePlannerGateCoverageAudit();
  }, 60000);
  const getAudit = () => {
    if (cachedAudit === undefined) throw new Error("Coverage audit fixture was not initialized.");
    return cachedAudit;
  };
  it("covers every benchmark diagnosis scenario and every seeded synthetic Golden zone exactly once", () => {
    const audit = getAudit();
    const benchmarkItems = audit.items.filter((item) => item.source === "calibration_benchmark_diagnosis");
    const goldenItems = audit.items.filter((item) => item.source === "golden_registry_synthetic");
    expect(benchmarkItems.map((item) => item.scenarioId)).toEqual(DIAGNOSIS_SCENARIOS.map((item) => item.id));
    const expectedGoldenKeys = GOLDEN_SALON_SYNTHETIC_CASES.flatMap((item) =>
      item.zones.map((zone) => `${item.caseId}/${zone.zoneId}`));
    expect(goldenItems.map((item) => item.id)).toEqual(expectedGoldenKeys);
    expect(audit.summary.total).toBe(DIAGNOSIS_SCENARIOS.length + expectedGoldenKeys.length);
    expect(audit.summary.duplicateKeys).toEqual([]);
    expect(audit.summary.intentionalRepeatedZoneIds).toContainEqual({
      zoneId: "roots",
      caseIds: [
        "synthetic-multizone-perfect-match",
        "synthetic-natural-lift-plus-one",
        "synthetic-ash-beige-natural-share",
      ],
      rationale: "مناطق roots تتكرر في حالات Golden مختلفة عمداً؛ caseId والهدف والخلطة الفعلية مختلفة، لذا فكل عنصر مستقل وليس تكراراً لنفس المنطقة.",
    });
  });

  it("classifies solver-ready decisions against the exact 0.01 score-gain threshold", () => {
    const audit = getAudit();
    for (const item of audit.items.filter((entry) => entry.plannerStatus === "solver-ready")) {
      expect(item.limit2Score).not.toBeNull();
      expect(item.limit3Score).not.toBeNull();
      expect(item.scoreGain).toBeCloseTo((item.limit2Score ?? 0) - (item.limit3Score ?? 0), 9);
      if (item.classification === "adopted_gain_ok") {
        expect(item.selectedLimit).toBe(3);
        expect(item.scoreGain).toBeGreaterThanOrEqual(PLANNER_GATE_COVERAGE_THRESHOLD - 0.000000001);
      }
      if (item.classification === "rejected_gain_below_threshold" ||
          item.classification === "not_needed_low_score") {
        expect(item.selectedLimit).toBe(2);
        expect(item.scoreGain).toBeLessThan(PLANNER_GATE_COVERAGE_THRESHOLD);
      }
      if (item.classification === "missed_gain") {
        expect(item.selectedLimit).toBe(2);
        expect(item.scoreGain).toBeGreaterThanOrEqual(PLANNER_GATE_COVERAGE_THRESHOLD - 0.000000001);
      }
      if (item.classification === "unnecessary_adoption") {
        expect(item.selectedLimit).toBe(3);
        expect(item.scoreGain).toBeLessThan(PLANNER_GATE_COVERAGE_THRESHOLD);
      }
    }
    expect(audit.missedGain).toEqual(audit.items
      .filter((item) => item.classification === "missed_gain")
      .sort((left, right) => (right.scoreGain ?? -Infinity) - (left.scoreGain ?? -Infinity)));
    expect(audit.unnecessaryAdoption).toEqual(audit.items.filter((item) => item.classification === "unnecessary_adoption"));
    expect(audit.auditGaps).toEqual(audit.items.filter((item) => item.classification === "audit_gap"));
    expect(audit.summary.classifications.missed_gain).toBe(audit.missedGain.length);
    expect(audit.summary.classifications.unnecessary_adoption).toBe(audit.unnecessaryAdoption.length);
    expect(audit.summary.classifications.audit_gap).toBe(audit.auditGaps.length);
    expect(audit.summary.maxRejectedGain).toBe(
      audit.items.filter((item) => item.classification === "rejected_gain_below_threshold")
        .reduce<number | null>((maximum, item) => maximum === null ? item.scoreGain : Math.max(maximum, item.scoreGain ?? -Infinity), null),
    );
    expect(audit.summary.minAcceptedGain).toBe(
      audit.items.filter((item) => item.classification === "adopted_gain_ok")
        .reduce<number | null>((minimum, item) => minimum === null ? item.scoreGain : Math.min(minimum, item.scoreGain ?? Infinity), null),
    );
    expect(audit.summary.additionalSolverCalls).toBe(
      audit.items.reduce((total, item) => total + item.additionalSolverCalls, 0),
    );
    for (const item of audit.items) {
      expect(item.additionalSolverCalls).toBe(item.plannerStatus === "solver-ready" ? 2 : 0);
    }
  });

  it("includes the unmodified seeded Ash-Beige target, planned candidates and observed synthetic result", () => {
    const audit = getAudit();
    const ash = audit.ashBeige;
    expect(ash.caseId).toBe("synthetic-ash-beige-natural-share");
    expect(ash.zoneId).toBe("roots");
    expect(ash.source).toBe("synthetic");
    expect(ash.currentShadeCode).toBe("5/00");
    expect(ash.currentLevel).toBe(5);
    expect(ash.hairHistory).toBe("NATURAL");
    expect(ash.porosity).toBe("NORMAL");
    expect(ash.hairCondition).toBe("HEALTHY");
    expect(ash.targetLevel).toBe(6);
    expect(ash.targetReflectionWeights).toEqual({ ash: 0.5, beige: 0.5 });
    expect(ash.targetReflectionIntensity).toBe(1.5);
    expect(ash.totalGrams).toBe(20);
    expect(ash.allowedShadeCodes).toBeNull();
    expect(ash.forbiddenShadeCodes).toEqual([]);
    expect(ash.maxComponentLevelDistance).toBe(2);
    expect(ash.greyPercentage).toBe(25);
    expect(ash.greyCoverageStrategy).toBe("FULL_COVERAGE");
    expect(ash.targetMinimumNaturalComponentShare).toBe(0.25);
    expect(ash.plannerMinimumNaturalComponentShare).toBe(0.25);
    expect(ash.actualSeededMix).toEqual([
      { code: "6/00", grams: 5 },
      { code: "5/11", grams: 10 },
      { code: "8/27", grams: 5 },
    ]);
    expect(ash.observedResult).toMatchObject({
      level: 6.2,
      reflection: { natural: 0.25, ash: 0.625, beige: 0.125 },
      reflectionIntensity: 1.5,
      greyCoveragePercent: 25,
      outcome: "acceptable",
    });
    expect(ash.limit2Score).not.toBeNull();
    expect(ash.limit3Score).not.toBeNull();
    expect(ash.scoreGain).toBeCloseTo((ash.limit2Score ?? 0) - (ash.limit3Score ?? 0), 9);
    expect(ash.explanation.length).toBeGreaterThan(30);
  });

  it("is deterministic apart from elapsed measurement and does not alter planner decisions", () => {
    const first = getAudit();
    const second = evaluatePlannerGateCoverageAudit();
    expect({ ...first, elapsedMs: null }).toEqual({ ...second, elapsedMs: null });
    const scenario = DIAGNOSIS_SCENARIOS[0];
    if (scenario === undefined) throw new Error("Missing first diagnosis benchmark scenario.");
    const plan = planDiagnosisMixShadow(scenario.zone, scenario.target, buildNumericShadeCards());
    const auditItem = first.items.find((item) => item.key === `benchmark:${scenario.id}`);
    expect(auditItem).toBeDefined();
    expect(auditItem?.plannerLimit2Score).toBe(plan.threeComponentGate?.limit2Score);
    expect(auditItem?.plannerLimit3Score).toBe(plan.threeComponentGate?.limit3Score);
    expect(auditItem?.gateDecisionReason).toBe(plan.threeComponentGate?.decisionReason);
    expect(first.approvedForFormulaExecution).toBe(false);
  }, 60000);

  it("prints the complete machine-readable coverage result for CI review", () => {
    const audit = getAudit();
    console.log(`PLANNER_GATE_COVERAGE_JSON=${JSON.stringify(audit)}`);
    expect(audit.approvedForFormulaExecution).toBe(false);
    expect(audit.summary.total).toBeGreaterThan(0);
  });
});
