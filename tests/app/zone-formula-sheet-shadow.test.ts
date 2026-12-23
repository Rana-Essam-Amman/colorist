import { describe, expect, it } from "vitest";
import { GOLDEN_SALON_SYNTHETIC_CASES } from "../../src/app/golden-salon-case-registry-shadow.js";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
} from "../../src/app/multi-zone-mix-planner-shadow.js";
import {
  planZoneServicesShadow,
  type ZoneServicePlanZoneInput,
} from "../../src/app/zone-service-plan-shadow.js";
import { buildZoneFormulaSheetShadow } from "../../src/app/zone-formula-sheet-shadow.js";

function zone(
  zoneId: string,
  currentShadeCode: string,
  targetLevel: number,
  hairHistory: "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED",
  totalGrams = 20,
  greyPercentage = 0,
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING",
  signals: {
    hairTexture?: "fine" | "normal" | "coarse" | "unknown";
    hairResistance?: "normal" | "resistant" | "unknown";
  } = {},
): ZoneServicePlanZoneInput {
  return {
    zoneId,
    totalGrams,
    diagnosis: {
      zone: {
        serviceType: "DYE",
        hairHistory,
        currentShadeCode,
        greyPercentage,
        ...(greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy }),
        porosity: "NORMAL",
        hairCondition: "HEALTHY",
        ...(signals.hairTexture === undefined ? {} : { hairTexture: signals.hairTexture }),
        ...(signals.hairResistance === undefined ? {} : { hairResistance: signals.hairResistance }),
      },
      target: {
        targetLevel,
        reflection: { ash: 0.5, beige: 0.5 },
        reflectionIntensity: 1.5,
      },
    },
  };
}

function build(zones: readonly ZoneServicePlanZoneInput[]) {
  const mixPlan = planMultiZoneMixShadow(zones);
  const servicePlan = planZoneServicesShadow({ mixPlan, zones });
  return { mixPlan, servicePlan, sheet: buildZoneFormulaSheetShadow({ mixPlan, servicePlan, zones }) };
}

describe("Zone Formula Sheet Shadow", () => {
  it("builds ordered roots/mids/ends sheets from the existing Golden multi-zone fixture", () => {
    const fixture = GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
      item.caseId === "synthetic-multizone-perfect-match");
    expect(fixture).toBeDefined();
    if (fixture === undefined) return;

    const { mixPlan, servicePlan, sheet } = build(fixture.zones);
    expect(sheet.sheetStatus).toBe("assessment_required");
    expect(sheet.zoneIdentityValid).toBe(true);
    expect(sheet.zones.map((item) => item.zoneId)).toEqual(["roots", "mids", "ends"]);
    expect(sheet.zones.map((item) => item.mixStatus)).toEqual(["ready", "ready", "ready"]);
    expect(sheet.zones.map((item) => item.serviceStatus)).toEqual(["assessment", "assessment", "assessment"]);
    expect(sheet.zones.map((item) => item.totalDyeGrams)).toEqual([30, 40, 50]);
    expect(sheet.zones.map((item) => item.provisionalDeveloperVolume)).toEqual([20, 20, 10]);
    expect(sheet.zones.map((item) => item.provisionalDeveloperGrams)).toEqual([30, 40, 50]);
    expect(sheet.zones.map((item) => item.provisionalDeveloperRuleStatus)).toEqual(["CROSS_BRAND_CONSENSUS", "CROSS_BRAND_CONSENSUS", "LEGACY_INTERNAL"]);
    expect(sheet.zones.map((item) => item.provisionalProcessingRuleStatus)).toEqual(["LEGACY_INTERNAL", "LEGACY_INTERNAL", "LEGACY_INTERNAL"]);
    expect(sheet.zones.map((item) => item.provisionalCheckRuleStatus)).toEqual(["LEGACY_INTERNAL", "LEGACY_INTERNAL", "LEGACY_INTERNAL"]);
    expect(sheet.counts).toEqual({
      total: 3,
      mix: { ready: 3, assessment: 0, blocked: 0 },
      service: { ready: 0, assessment: 3, blocked: 0 },
      provisionalOxygenZones: 3,
      developerSelection: { selected: 3, blocked: 0, missing: 0, conflict: 0 },
    });
    expect(sheet.totals).toEqual({
      totalDyeGrams: 120,
      confirmedReadyDyeGrams: 0,
      provisionalDyeGramsTotal: 120,
      confirmedDeveloperGramsTotal: 0,
      provisionalDeveloperGramsTotal: 120,
    });
    expect(mixPlan.approvedForFormulaExecution).toBe(false);
    expect(servicePlan.approvedForFormulaExecution).toBe(false);
    expect(sheet.approvedForFormulaExecution).toBe(false);
    for (const item of sheet.zones) {
      const expectedDuration = item.zoneId === "ends" ? 20 : { min: 35, max: 40 };
      const expectedCheck = item.zoneId === "ends" ? 20 : 35;
      expect(item.timerPlan).toEqual({
        startTrigger: "dye_applied",
        durationMinutes: expectedDuration,
        durationSource: "PROVISIONAL",
        checkAtMinutes: expectedCheck,
        checkAtSource: "PROVISIONAL",
        armed: false,
      });
      expect(item.components.reduce((sum, component) => sum + component.grams, 0))
        .toBe(item.totalDyeGrams);
      expect(Math.abs(item.components.reduce((sum, component) => sum + component.share, 0) - 1))
        .toBeLessThanOrEqual(0.000001);
      expect(item.components.map((component) => component.code)).toEqual(
        mixPlan.zones.find((mix) => mix.zoneId === item.zoneId)?.zoneCandidate?.components
          .map((component) => component.shadeCode),
      );
    }
  }, 120_000);

  it("excludes generic deposit AWR-018 10 Vol for grey-30 Full Coverage without changing mix components", () => {
    const zones = [zone("roots", "5/00", 5, "NATURAL", 20, 30, "FULL_COVERAGE")];
    const { sheet, mixPlan } = build(zones);
    const item = sheet.zones[0];
    expect(sheet.sheetStatus).toBe("assessment_required");
    expect(item?.diagnosis.greyPercentage).toBe(30);
    expect(item?.diagnosis.greyCoverageStrategy).toBe("FULL_COVERAGE");
    expect(item?.diagnosis.currentShadeCode).toBe("5/00");
    expect(item?.diagnosis.currentLevel).toBe(5);
    expect(item?.diagnosis.targetLevel).toBe(5);
    expect(item?.diagnosis.liftDelta).toBe(0);
    expect(item?.diagnosis.movement).toBe("same-level tone shift");
    expect(item?.diagnosis.porosity).toBe("NORMAL");
    expect(item?.diagnosis.hairCondition).toBe("HEALTHY");
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperGrams).toBe(20);
    expect(item?.provisionalRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalDeveloperRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalProcessingRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalCheckRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.assessmentReasons).toContain("oxygen_rule_unconfirmed");
    expect(item?.assessmentReasons).toContain("deposit_rule_excluded_due_to_full_coverage_grey");
    expect(item?.provisionalRuleTrace.find((trace) => trace.ruleId === "AWR-018")?.value)
      .toContain("does not explicitly authorize FULL_COVERAGE");
    expect(item?.provisionalRuleTrace.find((trace) => trace.ruleId === "AWR-018")?.applied).toBe(false);
    expect(item?.provisionalRuleTrace.find((trace) => trace.ruleId === "AWR-018")?.note)
      .toContain("does not expressly specify FULL_COVERAGE");
    expect(item?.provisionalRuleTrace.find((trace) => trace.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.value)
      .toBe("20");
    expect(item?.provisionalRuleTrace.find((trace) => trace.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(true);
    expect(item?.components.map((component) => ({ code: component.code, grams: component.grams })))
      .toEqual(mixPlan.zones[0]?.zoneCandidate?.components.map((component) => ({ code: component.shadeCode, grams: component.grams })));
    expect(item?.timerPlan.durationMinutes).toEqual({ min: 35, max: 40 });
    expect(item?.timerPlan.checkAtMinutes).toBe(35);
    expect(item?.timerPlan.durationSource).toBe("PROVISIONAL");
    expect(item?.timerPlan.armed).toBe(false);
  }, 120_000);

  it("preserves previously-colored lift assessment without applying provisional oxygen", () => {
    const { sheet } = build([zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")]);
    const item = sheet.zones[0];
    expect(sheet.sheetStatus).toBe("assessment_required");
    expect(item?.mixStatus).toBe("assessment");
    expect(item?.serviceStatus).toBe("assessment");
    expect(item?.bleachAssessmentRequired).toBe(true);
    expect(item?.blockers).toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.provisionalRuleStatus).toBe("BLOCKED");
    expect(item?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(item?.developerSelectionStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(item?.alternativeService).toBeNull();
    expect(item?.timerPlan.durationMinutes).toBeNull();
    expect(item?.timerPlan.durationSource).toBe("MISSING");
    expect(item?.timerPlan.checkAtSource).toBe("MISSING");
    expect(item?.timerPlan.armed).toBe(false);
  }, 120_000);

  it("blocks zone identity, order, missing and duplicate mismatches without cross-joining", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL"), zone("ends", "8/00", 8, "NATURAL")];
    const mixPlan = planMultiZoneMixShadow(zones);
    const servicePlan = planZoneServicesShadow({ mixPlan, zones });

    const reordered = buildZoneFormulaSheetShadow({
      mixPlan,
      servicePlan: { ...servicePlan, zones: [...servicePlan.zones].reverse() },
      zones,
    });
    expect(reordered.sheetStatus).toBe("blocked");
    expect(reordered.zoneIdentityValid).toBe(false);
    expect(reordered.zones).toEqual([]);
    expect(reordered.blockers).toContainEqual({ zoneId: "*", reason: "zone_order_mismatch" });
    expect(reordered.totals.totalDyeGrams).toBeNull();

    const missing = buildZoneFormulaSheetShadow({
      mixPlan,
      servicePlan: { ...servicePlan, zones: servicePlan.zones.slice(0, 1) },
      zones,
    });
    expect(missing.sheetStatus).toBe("blocked");
    expect(missing.blockers).toContainEqual({ zoneId: "*", reason: "zone_count_mismatch_or_missing_zone" });

    const firstServiceZone = servicePlan.zones[0];
    if (firstServiceZone === undefined) throw new Error("Missing service zone fixture.");
    const duplicate = buildZoneFormulaSheetShadow({
      mixPlan,
      servicePlan: { ...servicePlan, zones: [firstServiceZone, firstServiceZone] },
      zones,
    });
    expect(duplicate.sheetStatus).toBe("blocked");
    expect(duplicate.blockers).toContainEqual({ zoneId: "*", reason: "duplicate_zone_id_in_service_plan" });
  }, 120_000);

  it("preserves exact component grams and shares and derives timer sources without arming", () => {
    const { sheet } = build([
      zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED", 20),
    ]);
    const item = sheet.zones[0];
    if (item === undefined) throw new Error("Missing formula sheet zone.");
    expect(item.totalDyeGrams).toBe(20);
    expect(item.components.reduce((sum, component) => sum + component.grams, 0)).toBe(20);
    expect(Math.abs(item.components.reduce((sum, component) => sum + component.share, 0) - 1))
      .toBeLessThanOrEqual(0.000001);
    expect(item.provisionalDeveloperVolume).toBe(10);
    expect(item.provisionalDeveloperGrams).toBe(20);
    expect(item.timerPlan.durationMinutes).toBe(20);
    expect(item.timerPlan.durationSource).toBe("PROVISIONAL");
    expect(item.timerPlan.checkAtMinutes).toBe(20);
    expect(item.timerPlan.checkAtSource).toBe("PROVISIONAL");
    expect(item.timerPlan.armed).toBe(false);
    expect(sheet.totals.provisionalDyeGramsTotal).toBe(sheet.totals.provisionalDeveloperGramsTotal);
  }, 120_000);

  it("carries lift boundary decisions into Formula Sheet without arming timers or confirming provisional values", () => {
    const twoLevel = build([zone("roots", "5/00", 7, "NATURAL")]).sheet.zones[0];
    const twoAndHalf = build([zone("roots", "5/00", 7.5, "NATURAL")]).sheet.zones[0];
    const threeLevel = build([zone("roots", "5/00", 8, "NATURAL")]).sheet.zones[0];
    const aboveThree = build([zone("roots", "5/00", 8.5, "NATURAL")]).sheet.zones[0];

    expect(twoLevel?.provisionalDeveloperVolume).toBe(20);
    expect(twoLevel?.provisionalDeveloperRuleStatus).toBe("ADOPTED_INTERNAL_RULE");
    expect(twoLevel?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"alternativeDeveloperVol":30');
    expect(twoAndHalf?.provisionalDeveloperVolume).toBe(30);
    expect(twoAndHalf?.provisionalProcessingMinutes).toEqual({ min: 40, max: 45 });
    expect(twoAndHalf?.provisionalCheckAtMinutes).toBe(40);
    expect(threeLevel?.provisionalDeveloperVolume).toBe(30);
    expect(threeLevel?.provisionalProcessingMinutes).toEqual({ min: 40, max: 45 });
    expect(threeLevel?.provisionalCheckAtMinutes).toBe(40);
    expect(aboveThree?.provisionalDeveloperVolume).toBeNull();
    expect(aboveThree?.provisionalProcessingMinutes).toBeNull();
    expect(aboveThree?.provisionalCheckAtMinutes).toBeNull();
    expect(aboveThree?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.note)
      .toContain("No 40 Vol is selected");
    for (const item of [twoLevel, twoAndHalf, threeLevel, aboveThree]) {
      expect(item?.serviceStatus).toBe("assessment");
      expect(item?.approvedForFormulaExecution).toBe(false);
      expect(item?.developerVolume).toBeNull();
      expect(item?.developerGrams).toBeNull();
      expect(item?.processingMinutes).toBeNull();
      expect(item?.timerPlan.armed).toBe(false);
    }
  }, 120_000);

  it("carries explicit hair texture and general resistance into the Formula Sheet rule trace", () => {
    const { sheet } = build([zone("roots", "5/00", 7, "NATURAL", 20, 0, undefined, {
      hairTexture: "coarse",
      hairResistance: "resistant",
    })]);
    const item = sheet.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(30);
    const trace = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"hairTexture":"coarse"');
    expect(trace?.value).toContain('"hairResistance":"resistant"');
    expect(trace?.value).toContain('"stubbornGrey":false');
    expect(item?.serviceStatus).toBe("assessment");
    expect(item?.approvedForFormulaExecution).toBe(false);
    expect(item?.timerPlan.armed).toBe(false);
  }, 120_000);

  it("is deterministic and prints the complete scenario audit JSON", () => {
    const golden = GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
      item.caseId === "synthetic-multizone-perfect-match");
    expect(golden).toBeDefined();
    if (golden === undefined) return;

    const scenarios = [
      { id: "three-zone-roots-mids-ends", zones: golden.zones },
      { id: "natural-lift-plus-1", zones: [zone("roots", "5/00", 6, "NATURAL")] },
      { id: "natural-lift-plus-1-full-coverage-grey", zones: [zone("roots", "5/00", 6, "NATURAL", 20, 30, "FULL_COVERAGE")] },
      { id: "grey-30-full-coverage", zones: [zone("roots", "5/00", 5, "NATURAL", 20, 30, "FULL_COVERAGE")] },
      { id: "previously-colored-deposit-grey-full-coverage", zones: [zone("roots", "8/00", 7, "PREVIOUSLY_COLORED", 20, 30, "FULL_COVERAGE")] },
      { id: "previously-lightened-deposit", zones: [zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED")] },
      { id: "natural-lift-plus-2-selected", zones: [zone("roots", "5/00", 7, "NATURAL")] },
      { id: "exact-plus-3-selected", zones: [zone("roots", "5/00", 8, "NATURAL")] },
      { id: "previously-colored-lift-blocked", zones: [zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")] },
    ].map((scenario) => {
      const first = build(scenario.zones).sheet;
      const second = build(scenario.zones).sheet;
      expect(first).toEqual(second);
      return { id: scenario.id, ...first };
    });

    const audit = {
      provisionalRuleStatusPolicy: "developerSelectionStatus is authoritative: selected means provisional oxygen chosen, blocked means a resolved safety/service gate, missing means an eligible path lacks required oxygen information, and conflict means eligible rules remain unresolved; processing/checkpoint MISSING statuses are tracked separately.",
      scenarios,
      zoneIdentityMismatch: buildZoneFormulaSheetShadow({
        mixPlan: planMultiZoneMixShadow(golden.zones),
        servicePlan: {
          ...planZoneServicesShadow({
            mixPlan: planMultiZoneMixShadow(golden.zones),
            zones: golden.zones,
          }),
          zones: [],
        },
        zones: golden.zones,
      }),
      approvedForFormulaExecution: false,
    };
    console.info("FORMULA_SHEET_JSON=" + JSON.stringify(audit));
    expect(audit.approvedForFormulaExecution).toBe(false);
    expect(audit.scenarios).toHaveLength(9);
    expect(audit.scenarios[0]?.zones).toHaveLength(3);
  }, 120_000);

  it("carries blocked +3.5 and previous-colour decisions into Formula Sheet without oxygen or execution timers", () => {
    const { sheet, servicePlan } = build([
      zone("high-lift", "5/00", 8.5, "NATURAL"),
      zone("previous-colour", "5/00", 7, "PREVIOUSLY_COLORED"),
    ]);
    const highLift = sheet.zones.find((item) => item.zoneId === "high-lift");
    const previousColour = sheet.zones.find((item) => item.zoneId === "previous-colour");
    for (const item of [highLift, previousColour]) {
      expect(item?.developerSelectionStatus).toBe("blocked");
      expect(item?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
      expect(item?.provisionalDeveloperVolume).toBeNull();
      expect(item?.provisionalDeveloperGrams).toBeNull();
      expect(item?.developerVolume).toBeNull();
      expect(item?.developerGrams).toBeNull();
      expect(item?.processingMinutes).toBeNull();
      expect(item?.provisionalProcessingMinutes).toBeNull();
      expect(item?.provisionalCheckAtMinutes).toBeNull();
      expect(item?.timerPlan.durationMinutes).toBeNull();
      expect(item?.timerPlan.durationSource).toBe("BLOCKED");
      expect(item?.timerPlan.checkAtMinutes).toBeNull();
      expect(item?.timerPlan.checkAtSource).toBe("BLOCKED");
      expect(item?.provisionalProcessingRuleStatus).toBe("BLOCKED");
      expect(item?.provisionalCheckRuleStatus).toBe("BLOCKED");
      expect(item?.timerPlan.armed).toBe(false);
      expect(item?.approvedForFormulaExecution).toBe(false);
    }
    expect(highLift?.blockerReason).toBe("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
    expect(highLift?.alternativeService).toBe("SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION");
    expect(highLift?.blockers).toContain("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
    expect(highLift?.assessmentReasons).toContain("ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required");
    expect(previousColour?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(sheet.counts.developerSelection).toEqual({ selected: 0, blocked: 2, missing: 0, conflict: 0 });
    expect(servicePlan.developerSelectionCounts).toEqual({ selected: 0, blocked: 2, missing: 0, conflict: 0 });
    expect(sheet.approvedForFormulaExecution).toBe(false);
  }, 120_000);


});
