import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "../../src/app/diagnosis-mix-planner-shadow.js";
import {
  MULTI_ZONE_MAX_TOTAL_GRAMS,
  MULTI_ZONE_MAX_ZONES,
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
} from "../../src/app/multi-zone-mix-planner-shadow.js";

function zoneDiagnosis(
  overrides: Partial<Omit<DiagnosisMixZoneInput, "zoneId">> = {},
): Omit<DiagnosisMixZoneInput, "zoneId"> {
  return {
    currentShadeCode: "5/00",
    hairHistory: "NATURAL",
    greyPercentage: 0,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    ...overrides,
  };
}

function targetDiagnosis(overrides: Partial<Omit<DiagnosisMixTarget, "totalGrams">> = {}):
  Omit<DiagnosisMixTarget, "totalGrams"> {
  return {
    targetLevel: 7,
    reflection: { ash: 0.5, beige: 0.5 },
    reflectionIntensity: 1.5,
    ...overrides,
  };
}

function input(
  zoneId: string,
  totalGrams: number,
  zone: Partial<Omit<DiagnosisMixZoneInput, "zoneId">> = {},
  target: Partial<Omit<DiagnosisMixTarget, "totalGrams">> = {},
): MultiZoneMixInput {
  return { zoneId, totalGrams, diagnosis: { zone: zoneDiagnosis(zone), target: targetDiagnosis(target) } };
}

function componentTotal(components: readonly { grams: number }[]): number {
  return components.reduce((sum, component) => sum + component.grams, 0);
}

describe("multi-zone mix planner shadow", () => {
  it("plans roots, mids, and ends independently at their requested gram totals and emits the synthetic JSON", () => {
    const zones = [
      input("roots", 30, {}, { targetLevel: 6 }),
      input("mids", 40, {}, { targetLevel: 7 }),
      input("ends", 50, {
        currentShadeCode: "9/00",
        hairHistory: "PREVIOUSLY_LIGHTENED",
        porosity: "HIGH",
        hairCondition: "CLEARLY_DAMAGED",
      }, { targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 }),
    ];
    const started = performance.now();
    const result = planMultiZoneMixShadow(zones);
    const planningMs = Number((performance.now() - started).toFixed(3));

    expect(result.status).toBe("all_ready");
    expect(result.zones.map((zone) => zone.zoneId)).toEqual(["roots", "mids", "ends"]);
    expect(result.zones.map((zone) => zone.planner.currentLevel)).toEqual([5, 5, 9]);
    expect(result.zones.map((zone) => zone.planner.status)).toEqual([
      "ready-shadow", "ready-shadow", "ready-shadow",
    ]);
    for (const [index, planned] of result.zones.entries()) {
      const source = zones[index];
      expect(source).toBeDefined();
      if (source === undefined) throw new Error("Missing synthetic source zone.");
      const expected = planDiagnosisMixShadow(
        { ...source.diagnosis.zone, zoneId: "roots" },
        { ...source.diagnosis.target, totalGrams: source.totalGrams },
      );
      expect(planned.planner).toEqual(expected);
      expect(planned.originalCandidate).toEqual(expected.candidates[0]);
      expect(planned.zoneCandidate).toEqual(expected.candidates[0]);
      expect(planned.zoneCandidate).not.toBeNull();
      if (planned.zoneCandidate === null) throw new Error("Ready zone must retain its selected candidate.");
      expect(componentTotal(planned.zoneCandidate.components)).toBe(source.totalGrams);
      expect(planned.zoneCandidate.components.every((component) =>
        Math.abs(component.grams / 0.5 - Math.round(component.grams / 0.5)) <= 1e-9)).toBe(true);
    }

    expect(result.counts).toEqual({ total: 3, ready: 3, assessment: 0, blocked: 0 });
    expect(result.totalRequestedGrams).toBe(120);
    expect(result.totalReadyGrams).toBe(120);
    expect(result.blockers).toEqual([]);
    expect(result.approvedForFormulaExecution).toBe(false);

    const gate = result.zones[0]?.planner.threeComponentGate;
    expect(gate?.decisionReason).toBe("adopted_three_component");
    expect(gate?.selectedLimit).toBe(3);
    const midsGate = result.zones[1]?.planner.threeComponentGate;
    expect(midsGate?.decisionReason).toBe("below_score_gain_threshold");
    expect(midsGate?.selectedLimit).toBe(2);

    const json = {
      zones: result.zones.map((planned) => ({
        zoneId: planned.zoneId,
        totalGrams: planned.totalGrams,
        status: planned.status,
        gate: planned.planner.threeComponentGate ?? null,
        originalCandidate: planned.originalCandidate?.components.map((component) => ({
          code: component.shadeCode, grams: component.grams,
        })) ?? null,
        zoneCandidate: planned.zoneCandidate?.components.map((component) => ({
          code: component.shadeCode, grams: component.grams,
        })) ?? null,
      })),
      summary: {
        status: result.status,
        counts: result.counts,
        totalRequestedGrams: result.totalRequestedGrams,
        totalReadyGrams: result.totalReadyGrams,
        adoptedThreeComponentZones: result.adoptedThreeComponentZones,
        blockers: result.blockers,
      },
      planningMs,
      solverCallsImplied: result.zones.filter((planned) =>
        planned.planner.threeComponentGate?.decisionReason !== "solver_not_called").length * 2,
      approvedForFormulaExecution: result.approvedForFormulaExecution,
    };
    console.log("MULTI_ZONE_PLANNER_JSON=" + JSON.stringify(json));
  }, 30_000);

  it("retains the established natural-lift-plus-1 three-component candidate and plus-2 threshold rejection", () => {
    const accepted = planDiagnosisMixShadow(
      { ...zoneDiagnosis(), zoneId: "roots" },
      { ...targetDiagnosis({ targetLevel: 6 }), totalGrams: 20 },
    );
    expect(accepted.threeComponentGate?.decisionReason).toBe("adopted_three_component");
    expect(accepted.candidates[0]?.components).toEqual([
      { shadeCode: "4/81", grams: 2.5 },
      { shadeCode: "5/11", grams: 10 },
      { shadeCode: "8/27", grams: 7.5 },
    ]);

    const rejected = planDiagnosisMixShadow(
      { ...zoneDiagnosis(), zoneId: "roots" },
      { ...targetDiagnosis({ targetLevel: 7 }), totalGrams: 20 },
    );
    expect(rejected.threeComponentGate?.decisionReason).toBe("below_score_gain_threshold");
    expect(rejected.threeComponentGate?.selectedLimit).toBe(2);
    expect(rejected.candidates[0]?.components).toEqual([
      { shadeCode: "6/11", grams: 10 },
      { shadeCode: "8/27", grams: 10 },
    ]);
  });

  it("keeps an assessment zone visible beside two ready zones and excludes its grams from ready totals", () => {
    const result = planMultiZoneMixShadow([
      input("roots", 30, { greyPercentage: 60 }),
      input("mids", 40, {}, { targetLevel: 6 }),
      input("ends", 50, { currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" },
        { targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 }),
    ]);
    expect(result.status).toBe("partial_ready");
    expect(result.counts).toEqual({ total: 3, ready: 2, assessment: 1, blocked: 0 });
    expect(result.zones[0]?.status).toBe("assessment");
    expect(result.zones[0]?.reasonCode).toBe("GREY_STRATEGY_REQUIRED");
    expect(result.zones[0]?.originalCandidate).toBeNull();
    expect(result.zones[0]?.zoneCandidate).toBeNull();
    expect(result.totalRequestedGrams).toBe(120);
    expect(result.totalReadyGrams).toBe(90);
    expect(result.blockers).toEqual([{
      zoneId: "roots", status: "assessment", reasonCode: "GREY_STRATEGY_REQUIRED",
    }]);
  });

  it("is globally blocked when no zone is ready and never fabricates a candidate", () => {
    const result = planMultiZoneMixShadow([
      input("roots", 20, { hairHistory: "PREVIOUSLY_COLORED" }),
      input("ends", 25, { greyPercentage: 60 }),
    ]);
    expect(result.status).toBe("blocked");
    expect(result.counts).toEqual({ total: 2, ready: 0, assessment: 2, blocked: 0 });
    expect(result.totalReadyGrams).toBe(0);
    expect(result.zones.every((zone) =>
      zone.status === "assessment" && zone.originalCandidate === null && zone.zoneCandidate === null)).toBe(true);
    expect(result.blockers.map((blocker) => blocker.zoneId)).toEqual(["roots", "ends"]);
  });

  it("validates the entire request before planning any zone", () => {
    const valid = input("roots", 20);
    expect(() => planMultiZoneMixShadow([])).toThrow(/at least one zone/);
    expect(() => planMultiZoneMixShadow(Array.from({ length: MULTI_ZONE_MAX_ZONES + 1 }, (_, index) =>
      input(`zone-${index}`, 20)))).toThrow(/no more than 12/);
    expect(() => planMultiZoneMixShadow([valid, input("roots", 20)])).toThrow(/Duplicate zoneId/);
    expect(() => planMultiZoneMixShadow([input("  ", 20)])).toThrow(/non-empty/);
    for (const grams of [0, -0.5, 1.1, MULTI_ZONE_MAX_TOTAL_GRAMS + 0.5, Number.POSITIVE_INFINITY, Number.NaN]) {
      expect(() => planMultiZoneMixShadow([input("roots", grams)])).toThrow(/totalGrams/);
    }
  });

  it("keeps deterministic results for repeated identical requests", () => {
    const zones = [
      input("roots", 30, {}, { targetLevel: 6 }),
      input("mids", 40, {}, { targetLevel: 7 }),
      input("ends", 50, { currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" },
        { targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 }),
    ];
    expect(planMultiZoneMixShadow(zones)).toEqual(planMultiZoneMixShadow(zones));
  });

  it("preserves small requested quantities without silently dropping a component", () => {
    const result = planMultiZoneMixShadow([input("small", 0.5, {}, {
      targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1,
    })]);
    const planned = result.zones[0];
    expect(planned).toBeDefined();
    if (planned === undefined) throw new Error("Missing small zone.");
    if (planned.status === "ready") {
      expect(planned.zoneCandidate).not.toBeNull();
      expect(componentTotal(planned.zoneCandidate?.components ?? [])).toBe(0.5);
      expect(planned.zoneCandidate?.components.every((component) => component.grams > 0)).toBe(true);
    } else {
      expect(planned.reasonCode).toBe("zone_total_too_small_for_components");
      expect(planned.zoneCandidate).toBeNull();
    }
  });
});
