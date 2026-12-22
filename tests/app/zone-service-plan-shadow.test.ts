import { describe, expect, it } from "vitest";
import {
  GOLDEN_SALON_SYNTHETIC_CASES,
} from "../../src/app/golden-salon-case-registry-shadow.js";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
} from "../../src/app/multi-zone-mix-planner-shadow.js";
import {
  planZoneServicesShadow,
  ZONE_SERVICE_RULE_INVENTORY,
} from "../../src/app/zone-service-plan-shadow.js";

function zone(
  zoneId: string,
  currentShadeCode: string,
  targetLevel: number,
  hairHistory: "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED",
  greyPercentage = 0,
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING",
): MultiZoneMixInput {
  return {
    zoneId,
    totalGrams: 20,
    diagnosis: {
      zone: {
        serviceType: "DYE",
        hairHistory,
        currentShadeCode,
        greyPercentage,
        ...(greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy }),
        porosity: "NORMAL",
        hairCondition: "HEALTHY",
      },
      target: {
        targetLevel,
        reflection: { ash: 0.5, beige: 0.5 },
        reflectionIntensity: 1.5,
      },
    },
  };
}

function evaluate(zones: readonly MultiZoneMixInput[]) {
  const mixPlan = planMultiZoneMixShadow(zones);
  return planZoneServicesShadow({ mixPlan, zones });
}

describe("Zone Service Plan Shadow", () => {
  it("keeps all developer and processing values unknown when no applicable Elgon DYE rule exists", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL")];
    const result = evaluate(zones);
    expect(result.zones).toHaveLength(1);
    expect(result.zones[0]?.serviceStatus).toBe("assessment");
    expect(result.zones[0]?.reasons).toEqual(["oxygen_rule_missing", "processing_time_rule_missing"]);
    expect(result.zones[0]?.developerVolume).toBeNull();
    expect(result.zones[0]?.developerGrams).toBeNull();
    expect(result.zones[0]?.processingMinutes).toBeNull();
    expect(result.zones[0]?.checkAtMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("preserves blocked previously-colored lift and flags bleach assessment without a recipe", () => {
    const zones = [zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")];
    const result = evaluate(zones);
    expect(result.zones[0]?.mixStatus).toBe("assessment");
    expect(result.zones[0]?.serviceStatus).toBe("assessment");
    expect(result.zones[0]?.bleachAssessmentRequired).toBe(true);
    expect(result.zones[0]?.developerVolume).toBeNull();
    expect(result.zones[0]?.reasons).toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
  });

  it("handles natural lift plus one and plus two without inventing oxygen or time", () => {
    const cases = [
      zone("plus-one", "5/00", 6, "NATURAL"),
      zone("plus-two", "5/00", 7, "NATURAL"),
    ];
    const result = evaluate(cases);
    expect(result.zones.map((item) => item.serviceStatus)).toEqual(["assessment", "assessment"]);
    expect(result.zones.every((item) => item.developerVolume === null && item.processingMinutes === null)).toBe(true);
  });

  it("handles previously-lightened deposit minus one as a mix candidate but not an invented service rule", () => {
    const zones = [zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED")];
    const result = evaluate(zones);
    expect(result.zones[0]?.bleachAssessmentRequired).toBe(false);
    expect(result.zones[0]?.serviceStatus).toBe("assessment");
    expect(result.zones[0]?.developerVolume).toBeNull();
  });

  it("retains explicit 30 percent full-coverage grey diagnosis without applying a blending-only rule", () => {
    const zones = [zone("roots", "5/00", 5, "NATURAL", 30, "FULL_COVERAGE")];
    const result = evaluate(zones);
    expect(result.zones[0]?.serviceStatus).toBe("assessment");
    expect(result.zones[0]?.reasons).toContain("oxygen_rule_missing");
    expect(result.zones[0]?.ruleTrace.some((rule) => rule.ruleId === "OXYGEN_RULE_MISSING")).toBe(true);
  });

  it("reuses the existing three-zone Golden fixture in the original roots/mids/ends order", () => {
    const fixture = GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
      item.caseId === "synthetic-multizone-perfect-match");
    expect(fixture).toBeDefined();
    if (fixture === undefined) return;
    const result = evaluate(fixture.zones);
    expect(result.zones.map((item) => item.zoneId)).toEqual(["roots", "mids", "ends"]);
    expect(result.counts).toEqual({ total: 3, ready: 0, assessment: 3, blocked: 0 });
    expect(result.totalDeveloperGrams).toBe(0);
    expect(result.totalDyeGrams).toBe(0);
  });

  it("rejects reordered or mismatched zone inputs rather than joining by position silently", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL"), zone("ends", "8/00", 8, "NATURAL")];
    const mixPlan = planMultiZoneMixShadow(zones);
    expect(() => planZoneServicesShadow({ mixPlan, zones: [zones[1] as MultiZoneMixInput, zones[0] as MultiZoneMixInput] }))
      .toThrow(/identical order/);
  });

  it("is deterministic and emits the complete audit JSON marker", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE")];
    const first = evaluate(zones);
    const second = evaluate(zones);
    expect(first).toEqual(second);
    const audit = {
      inventory: ZONE_SERVICE_RULE_INVENTORY,
      gaps: [...new Set(first.zones.flatMap((item) => item.reasons))],
      conflicts: [
        { rules: ["AWR-017", "AWR-018"], status: "cross_brand_overlap_not_applied", priority: "not transferable; no Elgon priority rule" },
        { rules: ["LEGACY-DYE-OXIDANT-SELECTION", "AWR-017", "AWR-018"], status: "legacy_values_not_provenance-linked", priority: "not applied" },
      ],
      scenarios: [
        { id: "natural-lift-plus-1", zones: evaluate([zone("roots", "5/00", 6, "NATURAL")]).zones },
        { id: "natural-lift-plus-2", zones: evaluate([zone("roots", "5/00", 7, "NATURAL")]).zones },
        { id: "previously-lightened-deposit-minus-1", zones: evaluate([zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED")]).zones },
        { id: "grey-30-full-coverage", zones: evaluate([zone("roots", "5/00", 5, "NATURAL", 30, "FULL_COVERAGE")]).zones },
        { id: "previously-colored-lift-blocked", zones: evaluate([zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")]).zones },
        { id: "three-zone-roots-mids-ends", zones: evaluate(GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
          item.caseId === "synthetic-multizone-perfect-match")?.zones ?? []).zones },
      ],
      aggregation: first,
      approvedForFormulaExecution: false,
    };
    console.info("ZONE_SERVICE_PLAN_JSON=" + JSON.stringify(audit));
    expect(audit.approvedForFormulaExecution).toBe(false);
  });
});
