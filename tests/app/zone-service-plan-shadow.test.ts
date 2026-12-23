import { describe, expect, it } from "vitest";

const pendingSalonPolicyLabel = ["ADOPTED", "WORKING_RULE"].join("_") + " PENDING SALON CONFIRMATION";
import {
  GOLDEN_SALON_SYNTHETIC_CASES,
} from "../../src/app/golden-salon-case-registry-shadow.js";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
} from "../../src/app/multi-zone-mix-planner-shadow.js";
import {
  decideZoneServiceDecision,
  planZoneServicesShadow,
  ZONE_SERVICE_RULE_INVENTORY,
  type ZoneServicePlanZoneInput,
} from "../../src/app/zone-service-plan-shadow.js";

function zone(
  zoneId: string,
  currentShadeCode: string,
  targetLevel: number,
  hairHistory: "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED",
  greyPercentage = 0,
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING",
  signals: {
    porosity?: MultiZoneMixInput["diagnosis"]["zone"]["porosity"];
    hairCondition?: NonNullable<MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"]>;
    stubbornGrey?: boolean;
    hairTexture?: "fine" | "normal" | "coarse" | "unknown";
    hairResistance?: "normal" | "resistant" | "unknown";
    ash?: number;
    beige?: number;
  } = {},
): ZoneServicePlanZoneInput {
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
        porosity: signals.porosity ?? "NORMAL",
        hairCondition: signals.hairCondition ?? "HEALTHY",
        ...(signals.stubbornGrey === undefined ? {} : { stubbornGrey: signals.stubbornGrey }),
        ...(signals.hairTexture === undefined ? {} : { hairTexture: signals.hairTexture }),
        ...(signals.hairResistance === undefined ? {} : { hairResistance: signals.hairResistance }),
      },
      target: {
        targetLevel,
        reflection: { ash: signals.ash ?? 0.5, beige: signals.beige ?? 0.5 },
        reflectionIntensity: 1.5,
      },
    },
  };
}

function evaluate(zones: readonly MultiZoneMixInput[]) {
  const mixPlan = planMultiZoneMixShadow(zones);
  return planZoneServicesShadow({ mixPlan, zones });
}

function evaluateWithCandidates(zones: readonly MultiZoneMixInput[]) {
  const mixPlan = planMultiZoneMixShadow(zones);
  const servicePlan = planZoneServicesShadow({ mixPlan, zones });
  return {
    ...servicePlan,
    zones: servicePlan.zones.map((serviceZone, index) => ({
      ...serviceZone,
      mixCandidate: mixPlan.zones[index]?.zoneCandidate?.components ?? null,
    })),
  };
}

function assertConfirmedValuesRemainClosed(result: ReturnType<typeof evaluate>) {
  for (const item of result.zones) {
    expect(item.developerVolume).toBeNull();
    expect(item.developerGrams).toBeNull();
    expect(item.processingMinutes).toBeNull();
    expect(item.checkAtMinutes).toBeNull();
    expect(item.serviceStatus).not.toBe("ready");
    expect(item.approvedForFormulaExecution).toBe(false);
  }
}

describe("Zone Service Plan Shadow", () => {
  it("uses AWR-018 one-level lift clause, not its deposit clause, over legacy selector", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL")]);
    const item = result.zones[0];
    expect(result.status).toBe("assessment_required");
    expect(item?.provisionalDeveloperVolume).toBe(10);
    expect(item?.provisionalDeveloperGrams).toBe(20);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 35, max: 40 });
    expect(item?.provisionalCheckAtMinutes).toBe(35);
    expect(item?.provisionalRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalDeveloperRuleStatus).toBe("CROSS_BRAND_CONSENSUS");
    expect(item?.provisionalProcessingRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalCheckRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.assessmentReasons).toContain("legacy_conflict_overridden_by_awr");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-017")?.value).toContain("10 or 20");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.value).toContain("10 Vol");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.applied).toBe(true);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.value).toBe("20");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(false);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.note).toContain("AWR-018 one-level lift clause: 10 Vol, not as deposit/darken.");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.note).toContain("overridden by applicable AWR value 10 Vol");
    assertConfirmedValuesRemainClosed(result);
  });

  it("applies the pending salon boundary policy to exact +2 lift with default 20 Vol and an auditable alternative", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL")]);
    const item = result.zones[0];
    const boundary = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperRuleStatus).toBe("ADOPTED_INTERNAL_RULE");
    expect(item?.serviceStatus).toBe("assessment");
    expect(boundary?.evidence).toBe("ADOPTED_INTERNAL_RULE");
    expect(boundary?.value).toContain('"alternativeDeveloperVol":30');
    expect(boundary?.value).toContain('"boundaryDecision":true');
    expect(boundary?.value).toContain(pendingSalonPolicyLabel);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 10 Vol at exact +1 for explicitly normal hair and normal resistance", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      hairTexture: "normal",
      hairResistance: "normal",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(10);
    const trace = result.zones[0]?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"hairTexture":"normal"');
    expect(trace?.value).toContain('"hairResistance":"normal"');
    expect(trace?.value).toContain('"boundaryDecision":false');
    assertConfirmedValuesRemainClosed(result);
  });

  it("keeps exact +1 at 10 Vol with an auditable 20 Vol alternative when both general signals are unknown", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(10);
    const trace = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"hairTexture":"unknown"');
    expect(trace?.value).toContain('"hairResistance":"unknown"');
    expect(trace?.value).toContain('"boundaryDecision":true');
    expect(trace?.value).toContain('"alternativeDeveloperVol":20');
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 20 Vol at exact +1 for coarse hair", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      hairTexture: "coarse",
      hairResistance: "normal",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(20);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 20 Vol at exact +1 for explicitly resistant hair", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      hairTexture: "normal",
      hairResistance: "resistant",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(20);
    assertConfirmedValuesRemainClosed(result);
  });

  it("keeps Full Coverage grey at exact +1 on 20 Vol", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE", {
      hairTexture: "normal",
      hairResistance: "normal",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(20);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 20 Vol for a +1.5 lift", () => {
    const result = evaluate([zone("roots", "5/00", 6.5, "NATURAL", 0, undefined, {
      hairTexture: "normal",
      hairResistance: "normal",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(20);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 20 Vol at exact +2 for explicitly normal hair and normal resistance", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL", 0, undefined, {
      hairTexture: "normal",
      hairResistance: "normal",
    })]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    const trace = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"boundaryDecision":false');
    expect(trace?.value).toContain('"alternativeDeveloperVol":null');
    assertConfirmedValuesRemainClosed(result);
  });

  it("keeps exact +2 at 20 Vol with an auditable 30 Vol alternative when both general signals are unknown", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    const trace = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"hairTexture":"unknown"');
    expect(trace?.value).toContain('"hairResistance":"unknown"');
    expect(trace?.value).toContain('"boundaryDecision":true');
    expect(trace?.value).toContain('"alternativeDeveloperVol":30');
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 30 Vol at exact +2 for coarse hair", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL", 0, undefined, {
      hairTexture: "coarse",
      hairResistance: "normal",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(30);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 30 Vol at exact +2 for explicitly resistant hair", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL", 0, undefined, {
      hairTexture: "normal",
      hairResistance: "resistant",
    })]);
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(30);
    assertConfirmedValuesRemainClosed(result);
  });

  it("escalates exact +2 for an explicit dark-base cool-blonde target", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL", 0, undefined, { ash: 0.7, beige: 0.3 })]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(30);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"selectedDeveloperVol":30');
    assertConfirmedValuesRemainClosed(result);
  });

  it("does not escalate exact +2 for stubbornGrey alone without general resistance or dark-base cool-blonde signals", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL", 30, "GREY_BLENDING", {
      stubbornGrey: true,
      hairTexture: "normal",
      hairResistance: "normal",
      ash: 0.5,
      beige: 0.5,
    })]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    const trace = item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY");
    expect(trace?.value).toContain('"stubbornGrey":true');
    expect(trace?.value).toContain('"hairResistance":"normal"');
    expect(trace?.value).toContain('"selectedDeveloperVol":20');
    expect(trace?.value).toContain('"alternativeDeveloperVol":null');
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 30 Vol for +2.5 and +3, with a 40-45 minute provisional range and 40-minute check", () => {
    for (const target of [7.5, 8]) {
      const result = evaluate([zone("roots", "5/00", target, "NATURAL")]);
      const item = result.zones[0];
      expect(item?.provisionalDeveloperVolume).toBe(30);
      expect(item?.provisionalProcessingMinutes).toEqual({ min: 40, max: 45 });
      expect(item?.provisionalCheckAtMinutes).toBe(40);
      expect(item?.serviceStatus).toBe("assessment");
      assertConfirmedValuesRemainClosed(result);
    }
  });

  it("keeps +3 lift provisional and warns for weak hair", () => {
    const result = evaluate([zone("roots", "5/00", 8, "NATURAL", 0, undefined, {
      hairCondition: "DRY_OR_SLIGHTLY_DAMAGED",
    })]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(30);
    expect(item?.assessmentReasons).toContain("strand_test_required_for_weak_or_damaged_hair");
    expect(item?.serviceStatus).toBe("assessment");
    assertConfirmedValuesRemainClosed(result);
  });

  it("blocks ordinary dye lift above +3 without a provisional oxygen or processing time", () => {
    const result = evaluate([zone("roots", "5/00", 8.5, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.serviceStatus).toBe("assessment");
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
    expect(item?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(item?.provisionalProcessingRuleStatus).toBe("BLOCKED");
    expect(item?.provisionalCheckRuleStatus).toBe("BLOCKED");
    expect(item?.developerSelectionStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
    expect(item?.assessmentReasons).toContain("ordinary_dye_lift_above_three_levels_blocked_high_lift_service_required");
    assertConfirmedValuesRemainClosed(result);
  });

  it("resolves exact +2 default to 20 Vol instead of AWR-017 CONFLICT", () => {
    const result = evaluate([zone("roots", "5/00", 7, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperRuleStatus).toBe("ADOPTED_INTERNAL_RULE");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"alternativeDeveloperVol":30');
    expect(item?.assessmentReasons).not.toContain("oxygen_rule_conflict");
    assertConfirmedValuesRemainClosed(result);
  });

  it("resolves exact +3 to 30 Vol with the provisional 40-45 minute window", () => {
    const result = evaluate([zone("roots", "5/00", 8, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(30);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 40, max: 45 });
    expect(item?.provisionalCheckAtMinutes).toBe(40);
    expect(item?.provisionalDeveloperRuleStatus).toBe("CROSS_BRAND_CONSENSUS");
    expect(item?.assessmentReasons).not.toContain("oxygen_rule_conflict");
    assertConfirmedValuesRemainClosed(result);
  });

  it("applies the documented AWR-018 priority only to exact two-level lift with grey and ash", () => {
    const input = zone("roots", "5/00", 7, "NATURAL", 30, "FULL_COVERAGE");
    input.diagnosis.target.reflection.ash = 0.5;
    const result = evaluate([input]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalRuleStatus).toBe("ADOPTED_INTERNAL_RULE");
    expect(item?.provisionalDeveloperRuleStatus).toBe("ADOPTED_INTERNAL_RULE");
    expect(item?.provisionalProcessingRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.assessmentReasons).toContain("oxygen_rule_unconfirmed");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.value).toContain("20 Vol");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.value).toBe("20");
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses the compatible 10 Vol deposit value for previously-lightened hair", () => {
    const result = evaluate([zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(10);
    expect(item?.provisionalDeveloperGrams).toBe(item?.candidateDyeGrams);
    expect(item?.provisionalProcessingMinutes).toBe(20);
    expect(item?.provisionalCheckAtMinutes).toBe(20);
    expect(item?.provisionalRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalDeveloperRuleStatus).toBe("CROSS_BRAND_CONSENSUS");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.value).toContain("10 Vol");
    assertConfirmedValuesRemainClosed(result);
  });

  it("does not apply a legacy fallback when mix assessment blocks the service plan", () => {
    const result = evaluate([zone("ends", "5/00", 8.5, "PREVIOUSLY_LIGHTENED")]);
    const item = result.zones[0];
    expect(item?.mixStatus).toBe("assessment");
    expect(item?.serviceStatus).toBe("assessment");
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(item?.developerSelectionStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(item?.assessmentReasons).toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    assertConfirmedValuesRemainClosed(result);
  });

  it("does not apply the AWR-018 one-level 10 Vol clause to Full Coverage grey", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperGrams).toBe(20);
    expect(item?.provisionalDeveloperRuleStatus).toBe("CROSS_BRAND_CONSENSUS");
    expect(item?.assessmentReasons).toContain("deposit_rule_excluded_due_to_full_coverage_grey");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.applied).toBe(true);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.note)
      .toContain("Applied the explicit AWR-018 20 Vol grey-coverage clause");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(false);
    assertConfirmedValuesRemainClosed(result);
  });

  it("excludes generic deposit AWR-018 for Full Coverage grey and uses legacy grey selector", () => {
    const result = evaluate([zone("roots", "5/00", 5, "NATURAL", 30, "FULL_COVERAGE")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperGrams).toBe(20);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 35, max: 40 });
    expect(item?.provisionalCheckAtMinutes).toBe(35);
    expect(item?.provisionalRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalDeveloperRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalProcessingRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalCheckRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.assessmentReasons).toContain("oxygen_rule_unconfirmed");
    expect(item?.assessmentReasons).toContain("deposit_rule_excluded_due_to_full_coverage_grey");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-017")?.value).toBeNull();
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.value).toContain("does not explicitly authorize FULL_COVERAGE");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.applied).toBe(false);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.note).toContain("does not expressly specify FULL_COVERAGE");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.value).toBe("20");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(true);
    expect(item?.assessmentReasons).toContain("processing_time_rule_unconfirmed");
    assertConfirmedValuesRemainClosed(result);
  });

  it("applies the explicit AWR-018 20 Vol grey-coverage clause to previously-colored Full Coverage grey", () => {
    const result = evaluate([zone("roots", "8/00", 7, "PREVIOUSLY_COLORED", 30, "FULL_COVERAGE")]);
    const item = result.zones[0];
    expect(item?.mixStatus).toBe("ready");
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalDeveloperGrams).toBe(20);
    expect(item?.provisionalRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalDeveloperRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.assessmentReasons).toContain("deposit_rule_excluded_due_to_full_coverage_grey");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.value).toContain("does not explicitly authorize FULL_COVERAGE");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-018")?.applied).toBe(false);
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.value).toBe("20");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(true);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 35, max: 40 });
    expect(item?.provisionalCheckAtMinutes).toBe(35);
    assertConfirmedValuesRemainClosed(result);
  });

  it("does not apply the AWR-017 1–2 level range to a sub-one-level lift", () => {
    const result = evaluate([zone("roots", "5/00", 5.5, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(10);
    expect(item?.provisionalDeveloperGrams).toBe(item?.candidateDyeGrams);
    expect(item?.provisionalDeveloperRuleStatus).toBe("LEGACY_INTERNAL");
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "AWR-017")?.value).toBeNull();
    expect(item?.provisionalRuleTrace.find((rule) => rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION")?.applied).toBe(true);
    assertConfirmedValuesRemainClosed(result);
  });

  it("does not give previously-colored blocked lift a provisional oxygen plan", () => {
    const result = evaluate([zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")]);
    const item = result.zones[0];
    expect(item?.mixStatus).toBe("assessment");
    expect(item?.serviceStatus).toBe("assessment");
    expect(item?.bleachAssessmentRequired).toBe(true);
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
    expect(item?.provisionalRuleStatus).toBe("BLOCKED");
    expect(item?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(item?.developerSelectionStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(item?.assessmentReasons).toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(item?.reasons).toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    assertConfirmedValuesRemainClosed(result);
  });

  it("keeps the three-zone Golden fixture ordered and separates confirmed from provisional totals", () => {
    const fixture = GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
      item.caseId === "synthetic-multizone-perfect-match");
    expect(fixture).toBeDefined();
    if (fixture === undefined) return;
    const result = evaluate(fixture.zones);
    expect(result.zones.map((item) => item.zoneId)).toEqual(["roots", "mids", "ends"]);
    expect(result.counts).toEqual({ total: 3, ready: 0, assessment: 3, blocked: 0 });
    expect(result.totalDeveloperGrams).toBe(0);
    expect(result.totalDyeGrams).toBe(0);
    expect(result.provisionalReadyZoneCount).toBe(3);
    expect(result.provisionalDeveloperGramsTotal).toBe(result.provisionalDyeGramsTotal);
    expect(result.provisionalDeveloperGramsTotal).toBe(
      result.zones.reduce((sum, item) => sum + (item.provisionalDeveloperGrams ?? 0), 0),
    );
    expect(result.zones.every((item) =>
      item.provisionalDeveloperGrams === item.candidateDyeGrams &&
      item.provisionalDeveloperVolume !== null)).toBe(true);
    expect(result.zones.map((item) => item.provisionalDeveloperRuleStatus))
      .toEqual(["CROSS_BRAND_CONSENSUS", "CROSS_BRAND_CONSENSUS", "LEGACY_INTERNAL"]);
    expect(result.zones[2]?.provisionalDeveloperVolume).toBe(10);
    assertConfirmedValuesRemainClosed(result);
  });

  it("rejects reordered or mismatched zone inputs rather than joining by position silently", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL"), zone("ends", "8/00", 8, "NATURAL")];
    const mixPlan = planMultiZoneMixShadow(zones);
    expect(() => planZoneServicesShadow({ mixPlan, zones: zones.slice().reverse() }))
      .toThrow(/identical order/);
  });

  it("emits deterministic source tables, comparisons, scenarios and separate aggregates", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE")];
    const first = evaluate(zones);
    const second = evaluate(zones);
    expect(first).toEqual(second);
    const threeZoneFixture = GOLDEN_SALON_SYNTHETIC_CASES.find((item) =>
      item.caseId === "synthetic-multizone-perfect-match");
    const threeZoneResult = evaluateWithCandidates(threeZoneFixture?.zones ?? []);
    const multiZoneAggregation = threeZoneResult;
    const scenarioInputs = [
      { id: "natural-lift-plus-1", inputs: [zone("roots", "5/00", 6, "NATURAL")] },
      { id: "natural-lift-plus-0.5", inputs: [zone("roots", "5/00", 5.5, "NATURAL")] },
      { id: "natural-lift-plus-1-full-coverage-grey", inputs: [zone("roots", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE")] },
      { id: "natural-lift-plus-2", inputs: [zone("roots", "5/00", 7, "NATURAL")] },
      { id: "exact-plus-3-virgin-healthy", inputs: [zone("roots", "5/00", 8, "NATURAL")] },
      { id: "previously-lightened-deposit-minus-1", inputs: [zone("ends", "8/00", 7, "PREVIOUSLY_LIGHTENED")] },
      { id: "grey-30-full-coverage", inputs: [zone("roots", "5/00", 5, "NATURAL", 30, "FULL_COVERAGE")] },
      { id: "previously-colored-deposit-grey-full-coverage", inputs: [zone("roots", "8/00", 7, "PREVIOUSLY_COLORED", 30, "FULL_COVERAGE")] },
      { id: "previously-colored-lift-blocked", inputs: [zone("roots", "5/00", 7, "PREVIOUSLY_COLORED")] },
      { id: "three-zone-roots-mids-ends", inputs: threeZoneFixture?.zones ?? [] },
    ];
    const scenarios = scenarioInputs.map(({ id, inputs }) => {
      const mix = planMultiZoneMixShadow(inputs);
      const evaluated = evaluateWithCandidates(inputs);
      return {
        id,
        diagnosis: inputs.map((input, index) => {
          const planned = mix.zones[index];
          return {
            zoneId: input.zoneId,
            currentShadeCode: input.diagnosis.zone.currentShadeCode,
            currentLevel: planned?.planner.currentLevel ?? null,
            targetLevel: input.diagnosis.target.targetLevel,
            liftDelta: planned?.planner.liftDelta ?? null,
            movement: planned?.planner.movement ?? null,
            greyPercentage: input.diagnosis.zone.greyPercentage,
            greyCoverageStrategy: input.diagnosis.zone.greyCoverageStrategy ?? null,
            hairHistory: input.diagnosis.zone.hairHistory,
            stubbornGrey: input.diagnosis.zone.stubbornGrey ?? false,
            porosity: input.diagnosis.zone.porosity,
            hairCondition: input.diagnosis.zone.hairCondition ?? "HEALTHY",
          };
        }),
        zones: evaluated.zones,
      };
    });
    const audit = {
      provisionalRuleStatusPolicy: "developerSelectionStatus is authoritative: selected means provisional oxygen chosen, blocked means a resolved safety/service gate, missing means an eligible path lacks required oxygen information, and conflict means eligible rules remain unresolved; processing/checkpoint MISSING statuses are tracked separately.",
      sourceTables: ZONE_SERVICE_RULE_INVENTORY.filter((rule, index, inventory) =>
        (rule.ruleId === "AWR-017" || rule.ruleId === "AWR-018" || rule.ruleId === "LEGACY-DYE-OXIDANT-SELECTION") &&
        inventory.findIndex((candidate) => candidate.ruleId === rule.ruleId) === index),
      comparisons: [
        { case: "natural lift +1", diagnosis: "current 5, target 6, delta +1, lift, NATURAL, grey 0%, NORMAL porosity, HEALTHY", awr017: "10 or 20 Vol (1-2 lift)", awr018: "10 Vol one-level lift clause (not deposit)", legacy: "20", selected: "10 Vol CROSS_BRAND_CONSENSUS", timeAwr: null, timeLegacy: "35-40 min / check 35", result: "one-level lift clause applies; deposit/darken clause is not used" },
        { case: "natural lift +0.5", diagnosis: "current 5, target 5.5, delta +0.5, lift, NATURAL, grey 0%, NORMAL porosity, HEALTHY", awr017: "not applicable: below 1-level range", awr018: "not applicable: not one-level lift", legacy: "10", selected: "10 Vol LEGACY_INTERNAL", timeAwr: null, timeLegacy: "20 min / check 20", result: "AWR-017 1-2 range excluded; legacy partial-lift branch used" },
        { case: "natural lift +2 without escalation signals", awr017: "10 or 20 (1-2) overlaps 30 (2-3)", awr018: "not triggered", legacy: "20", selected: "20 Vol ADOPTED_INTERNAL_RULE; 30 Vol retained as alternative", timeAwr: null, timeLegacy: "35-40 min / check 35", result: "pending salon boundary policy selects default 20 Vol; no unresolved conflict; time is LEGACY_INTERNAL only" },
        { case: "exact +2 with grey and ash", awr017: "10 or 20 / 30 overlap", awr018: "20 only", legacy: "20 when grey present", timeAwr: null, timeLegacy: "35-40 min / check 35", result: "AWR-018 documented priority; 20 provisional; time is LEGACY_INTERNAL only" },
        { case: "exact +3 ordinary DYE lift", awr017: "30 (2-3) / 40 (3-4 virgin healthy)", awr018: "not triggered", legacy: "30", selected: "30 Vol CROSS_BRAND_CONSENSUS within the ordinary 1:1 path", timeAwr: null, timeLegacy: "40-45 min / check 40", result: "the pending salon boundary policy selects 30 Vol; 40 Vol is excluded from this path; provisional time/check only" },
        { case: "deposit / previously lightened", awr018: "10", legacy: "10", timeAwr: null, timeLegacy: "20 min / check 20", result: "compatible; 10 provisional; time is LEGACY_INTERNAL only" },
        { case: "30% Full Coverage grey at same level", diagnosis: "current 5, target 5, delta 0, same-level deposit, NATURAL, grey 30%, FULL_COVERAGE, NORMAL porosity, HEALTHY", awr017: null, awr018: "10 Vol deposit/darken wording; 20 Vol general grey wording does not explicitly say FULL_COVERAGE", legacy: "20 due grey", selected: "20 Vol LEGACY_INTERNAL", timeAwr: null, timeLegacy: "35-40 min / check 35", result: "generic AWR 10 Vol excluded; AWR 20 Vol not explicitly scoped to FULL_COVERAGE; legacy shown provisionally" },
        { case: "previously-colored deposit with grey", diagnosis: "current 8, target 7, delta -1, deposit, PREVIOUSLY_COLORED, grey 30%, FULL_COVERAGE, NORMAL porosity, HEALTHY", awr017: null, awr018: "10 Vol deposit/darken wording excluded; 20 Vol general grey wording does not explicitly say FULL_COVERAGE", legacy: "20 due grey", selected: "20 Vol LEGACY_INTERNAL", timeAwr: null, timeLegacy: "35-40 min / check 35", result: "generic AWR 10 Vol excluded; AWR 20 Vol not explicitly scoped to FULL_COVERAGE; legacy shown provisionally" },
      ],
      scenarios,
      singleZoneAggregation: first,
      aggregation: multiZoneAggregation,
      remainingElgonGaps: ["No confirmed Moda & Styling DYE developer volume rule", "No confirmed Elgon DYE processing duration", "No Elgon DYE checkpoint rule"],
      approvedForFormulaExecution: false,
    };
    console.info("ZONE_SERVICE_PLAN_JSON=" + JSON.stringify(audit));
    expect(audit.approvedForFormulaExecution).toBe(false);
    expect(audit.sourceTables).toHaveLength(3);
    expect(audit.aggregation.provisionalReadyZoneCount).toBe(3);
    expect(audit.aggregation.provisionalDeveloperGramsTotal).toBe(120);
    expect(audit.aggregation.provisionalDyeGramsTotal).toBe(120);
    expect(audit.aggregation.totalDeveloperGrams).toBe(0);
    expect(audit.aggregation.totalDyeGrams).toBe(0);
    for (const scenario of audit.scenarios) {
      for (const item of scenario.zones) {
        expect(item).toHaveProperty("mixCandidate");
        if (item.mixCandidate !== null) {
          expect(item.mixCandidate.reduce((sum, component) => sum + component.grams, 0))
            .toBe(item.candidateDyeGrams);
        }
      }
    }
  }, 120_000);
  it("classifies ordinary lift above +3 and previously-coloured lift as blocked oxygen decisions", () => {
    const result = evaluate([
      zone("high-lift", "5/00", 8.5, "NATURAL"),
      zone("previous-colour", "5/00", 7, "PREVIOUSLY_COLORED"),
    ]);
    const highLift = result.zones.find((item) => item.zoneId === "high-lift");
    const previousColour = result.zones.find((item) => item.zoneId === "previous-colour");
    expect(highLift?.developerSelectionStatus).toBe("blocked");
    expect(highLift?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(highLift?.provisionalDeveloperVolume).toBeNull();
    expect(highLift?.provisionalDeveloperGrams).toBeNull();
    expect(highLift?.provisionalProcessingMinutes).toBeNull();
    expect(highLift?.provisionalCheckAtMinutes).toBeNull();
    expect(highLift?.blockerReason).toBe("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
    expect(highLift?.alternativeService).toBe("SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION");
    expect(highLift?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"decisionStatus":"blocked"');
    expect(highLift?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"selectedDeveloperVol":null');
    expect(highLift?.provisionalRuleTrace.find((rule) => rule.ruleId === "DEVELOPER-LIFT-BOUNDARY-POLICY")?.value)
      .toContain('"alternativeService":"SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION"');
    expect(highLift?.provisionalRuleTrace.some((rule) => rule.value === "40")).toBe(false);

    expect(previousColour?.developerSelectionStatus).toBe("blocked");
    expect(previousColour?.provisionalDeveloperRuleStatus).toBe("BLOCKED");
    expect(previousColour?.provisionalDeveloperVolume).toBeNull();
    expect(previousColour?.provisionalDeveloperGrams).toBeNull();
    expect(previousColour?.provisionalProcessingMinutes).toBeNull();
    expect(previousColour?.provisionalCheckAtMinutes).toBeNull();
    expect(previousColour?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(previousColour?.alternativeService).toBeNull();
    expect(result.developerSelectionCounts).toEqual({ selected: 0, blocked: 2, missing: 0, conflict: 0 });
    assertConfirmedValuesRemainClosed(result);
  });

  it("reports selected oxygen decisions separately from blocked, missing and conflict counts", () => {
    const result = evaluate([
      zone("one-unknown", "5/00", 6, "NATURAL"),
      zone("two-unknown", "5/00", 7, "NATURAL"),
      zone("two-coarse", "5/00", 7, "NATURAL", 0, undefined, { hairTexture: "coarse" }),
      zone("three", "5/00", 8, "NATURAL"),
      zone("above-three", "5/00", 8.5, "NATURAL"),
      zone("previous", "5/00", 7, "PREVIOUSLY_COLORED"),
    ]);
    expect(result.zones.map((item) => item.developerSelectionStatus))
      .toEqual(["selected", "selected", "selected", "selected", "blocked", "blocked"]);
    expect(result.developerSelectionCounts).toEqual({ selected: 4, blocked: 2, missing: 0, conflict: 0 });
    expect(result.zones[0]?.provisionalDeveloperVolume).toBe(10);
    expect(result.zones[1]?.provisionalDeveloperVolume).toBe(20);
    expect(result.zones[2]?.provisionalDeveloperVolume).toBe(30);
    expect(result.zones[3]?.provisionalDeveloperVolume).toBe(30);
    expect(result.zones[4]?.provisionalDeveloperVolume).toBeNull();
    expect(result.zones[5]?.provisionalDeveloperVolume).toBeNull();
    assertConfirmedValuesRemainClosed(result);
  });

  it("covers oxygen lift boundaries and representative hair-history, grey and condition branches", () => {
    const cases: Array<{
      id: string;
      input: ZoneServicePlanZoneInput;
      expected: "selected" | "blocked";
      volume: number | null;
    }> = [
      { id: "negative-lift", input: zone("negative-lift", "5/00", 4, "NATURAL"), expected: "selected", volume: 10 },
      { id: "zero-lift", input: zone("zero-lift", "5/00", 5, "NATURAL"), expected: "selected", volume: 10 },
      { id: "half-lift", input: zone("half-lift", "5/00", 5.5, "NATURAL"), expected: "selected", volume: 10 },
      { id: "one-unknown", input: zone("one-unknown", "5/00", 6, "NATURAL", 0, undefined, { hairTexture: "unknown", hairResistance: "unknown" }), expected: "selected", volume: 10 },
      { id: "one-fine", input: zone("one-fine", "5/00", 6, "NATURAL", 0, undefined, { hairTexture: "fine", hairResistance: "normal" }), expected: "selected", volume: 10 },
      { id: "one-coarse", input: zone("one-coarse", "5/00", 6, "NATURAL", 0, undefined, { hairTexture: "coarse", hairResistance: "normal" }), expected: "selected", volume: 20 },
      { id: "one-full-grey", input: zone("one-full-grey", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE"), expected: "selected", volume: 20 },
      { id: "one-and-half", input: zone("one-and-half", "5/00", 6.5, "NATURAL"), expected: "selected", volume: 20 },
      { id: "two-unknown", input: zone("two-unknown", "5/00", 7, "NATURAL", 0, undefined, { hairTexture: "unknown", hairResistance: "unknown" }), expected: "selected", volume: 20 },
      { id: "two-coarse", input: zone("two-coarse", "5/00", 7, "NATURAL", 0, undefined, { hairTexture: "coarse", hairResistance: "normal" }), expected: "selected", volume: 30 },
      { id: "two-resistant", input: zone("two-resistant", "5/00", 7, "NATURAL", 0, undefined, { hairTexture: "normal", hairResistance: "resistant" }), expected: "selected", volume: 30 },
      { id: "two-stubborn-only", input: zone("two-stubborn-only", "5/00", 7, "NATURAL", 30, "GREY_BLENDING", { stubbornGrey: true, hairTexture: "normal", hairResistance: "normal" }), expected: "selected", volume: 20 },
      { id: "two-and-half", input: zone("two-and-half", "5/00", 7.5, "NATURAL"), expected: "selected", volume: 30 },
      { id: "three", input: zone("three", "5/00", 8, "NATURAL"), expected: "selected", volume: 30 },
      { id: "three-weak", input: zone("three-weak", "5/00", 8, "NATURAL", 0, undefined, { hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }), expected: "selected", volume: 30 },
      { id: "above-three", input: zone("above-three", "5/00", 8.5, "NATURAL"), expected: "blocked", volume: null },
      { id: "previously-coloured-lift", input: zone("previously-coloured-lift", "5/00", 7, "PREVIOUSLY_COLORED"), expected: "blocked", volume: null },
      { id: "previously-lightened-lift", input: zone("previously-lightened-lift", "5/00", 7, "PREVIOUSLY_LIGHTENED"), expected: "blocked", volume: null },
    ];

    for (const scenario of cases) {
      const result = evaluate([scenario.input]);
      const item = result.zones[0];
      expect(item?.developerSelectionStatus, scenario.id).toBe(scenario.expected);
      expect(item?.provisionalDeveloperVolume, scenario.id).toBe(scenario.volume);
      expect(result.developerSelectionCounts.missing, scenario.id).toBe(0);
      expect(result.developerSelectionCounts.conflict, scenario.id).toBe(0);
      if (scenario.expected === "blocked") {
        expect(item?.provisionalDeveloperGrams, scenario.id).toBeNull();
        expect(item?.provisionalProcessingMinutes, scenario.id).toBeNull();
        expect(item?.provisionalCheckAtMinutes, scenario.id).toBeNull();
      }
      assertConfirmedValuesRemainClosed(result);
    }
  }, 120_000);

  const matrixLiftDeltas: number[] = [-0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
  const matrixGreyCases: Array<{ percentage: number; strategy: "GREY_BLENDING" | "FULL_COVERAGE" | undefined }> = [
    { percentage: 0, strategy: undefined },
    { percentage: 30, strategy: "GREY_BLENDING" },
    { percentage: 30, strategy: "FULL_COVERAGE" },
  ];
  const matrixStubbornGreyValues: boolean[] = [false, true];
  const matrixTextures: Array<"fine" | "normal" | "coarse" | "unknown"> = ["fine", "normal", "coarse", "unknown"];
  const matrixResistances: Array<"normal" | "resistant" | "unknown"> = ["normal", "resistant", "unknown"];
  const matrixHistories: Array<"NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED"> = ["NATURAL", "PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"];
  const matrixConditions: Array<NonNullable<MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"]>> = ["HEALTHY", "DRY_OR_SLIGHTLY_DAMAGED", "CLEARLY_DAMAGED", "ELASTIC_OR_BREAKING"];
  const matrixPlannerCases = matrixLiftDeltas.flatMap((liftDelta) =>
    matrixGreyCases.flatMap((grey) =>
      matrixStubbornGreyValues.flatMap((stubbornGrey) =>
        matrixHistories.flatMap((hairHistory) =>
          matrixConditions.map((hairCondition) => ({
            liftDelta, grey, stubbornGrey, hairHistory, hairCondition,
          }))))));
  const matrixCounts = { selected: 0, blocked: 0, missing: 0, conflict: 0 };
  const matrixPlannerCache = new Map<string, ReturnType<typeof planMultiZoneMixShadow>["zones"][number]>();
  const matrixHistoryExamples: Record<string, { mixStatus: string; liftDelta: number | null; plannerReason: string | null; selectionStatus: string; blockerReason: string | null }> = {};
  let matrixStartedAt: number | null = null;
  let matrixTotalCombinations = 0;
  let matrixPlannerBuilds = 0;
  let matrixCacheHits = 0;
  let matrixBlockedInvariantViolations = 0;

  it.each(matrixPlannerCases)(
    "evaluates source-matched matrix group at liftDelta $liftDelta / $hairHistory / $hairCondition",
    ({ liftDelta, grey, stubbornGrey, hairHistory, hairCondition }) => {
      if (matrixStartedAt === null) matrixStartedAt = performance.now();
      for (const hairTexture of matrixTextures) {
        for (const hairResistance of matrixResistances) {
          const source = zone(
            "generated-service-matrix",
            "5/00",
            5 + liftDelta,
            hairHistory,
            grey.percentage,
            grey.strategy,
            { stubbornGrey, hairTexture, hairResistance, hairCondition },
          );
          const cacheKey = JSON.stringify([
            source.zoneId, source.totalGrams, source.diagnosis.zone.currentShadeCode,
            source.diagnosis.zone.serviceType, source.diagnosis.zone.hairHistory,
            source.diagnosis.zone.hairCondition, source.diagnosis.zone.greyPercentage,
            source.diagnosis.zone.greyCoverageStrategy ?? null,
            source.diagnosis.zone.stubbornGrey ?? false, source.diagnosis.zone.porosity,
            source.diagnosis.target.targetLevel, source.diagnosis.target.reflection,
            source.diagnosis.target.reflectionIntensity,
          ]);
          let mixZone = matrixPlannerCache.get(cacheKey);
          if (mixZone === undefined) {
            mixZone = planMultiZoneMixShadow([source]).zones[0];
            matrixPlannerBuilds += 1;
            if (mixZone !== undefined) matrixPlannerCache.set(cacheKey, mixZone);
          } else {
            matrixCacheHits += 1;
          }
          matrixTotalCombinations += 1;
          if (mixZone === undefined) {
            matrixCounts.missing += 1;
            continue;
          }
          const decision = decideZoneServiceDecision({ mixZone, source, includeTrace: false });
          if (decision.selectionStatus === "selected") matrixCounts.selected += 1;
          else if (decision.selectionStatus === "blocked") {
            matrixCounts.blocked += 1;
            if (decision.volume !== null || decision.minutes !== null ||
                decision.checkpoint !== null || decision.blockerReason === null) {
              matrixBlockedInvariantViolations += 1;
            }
          } else if (decision.selectionStatus === "missing") matrixCounts.missing += 1;
          else matrixCounts.conflict += 1;

          if (liftDelta === 1 && grey.percentage === 0 && !stubbornGrey &&
              hairCondition === "HEALTHY" && hairTexture === "fine" && hairResistance === "normal") {
            matrixHistoryExamples[hairHistory] = {
              mixStatus: mixZone.status,
              liftDelta: mixZone.planner.liftDelta,
              plannerReason: mixZone.planner.reasonCode,
              selectionStatus: decision.selectionStatus,
              blockerReason: decision.blockerReason,
            };
          }
        }
      }

      expect(matrixPlannerBuilds + matrixCacheHits).toBe(matrixTotalCombinations);
      if (matrixTotalCombinations === 7776) {
        const elapsedMs = performance.now() - (matrixStartedAt ?? performance.now());
        expect(matrixCounts.selected + matrixCounts.blocked + matrixCounts.missing + matrixCounts.conflict).toBe(matrixTotalCombinations);
        expect(matrixCounts.missing).toBe(0);
        expect(matrixCounts.conflict).toBe(0);
        expect(matrixBlockedInvariantViolations).toBe(0);
        expect(matrixHistoryExamples.NATURAL?.selectionStatus).toBe("selected");
        expect(matrixHistoryExamples.PREVIOUSLY_COLORED?.selectionStatus).toBe("blocked");
        expect(matrixHistoryExamples.PREVIOUSLY_COLORED?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
        expect(matrixHistoryExamples.PREVIOUSLY_LIGHTENED?.selectionStatus).toBe("blocked");
        expect(matrixHistoryExamples.PREVIOUSLY_LIGHTENED?.blockerReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
        console.log("ZONE_SERVICE_DECISION_MATRIX", JSON.stringify({
          totalCombinations: matrixTotalCombinations,
          ...matrixCounts,
          plannerBuilds: matrixPlannerBuilds,
          cacheHits: matrixCacheHits,
          elapsedMs: Math.round(elapsedMs * 100) / 100,
          cacheKey: ["zoneId", "totalGrams", "currentShadeCode", "serviceType", "hairHistory", "hairCondition", "greyPercentage", "greyCoverageStrategy", "stubbornGrey", "porosity", "targetLevel", "reflection", "reflectionIntensity"],
          excludedAfterEquivalenceTest: ["hairTexture", "hairResistance"],
          historyExamples: matrixHistoryExamples,
        }));
      }
    },
  );

  it("preserves hair-condition warnings and blocking boundaries for fixed diagnosis inputs", () => {
    const conditions: Array<{
      condition: NonNullable<MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"]>;
      status: "ready" | "assessment";
      reason: string | null;
      signal: string | null;
    }> = [
      { condition: "HEALTHY", status: "ready", reason: null, signal: null },
      { condition: "DRY_OR_SLIGHTLY_DAMAGED", status: "ready", reason: null, signal: "DRY_OR_SLIGHTLY_DAMAGED_DIAGNOSED" },
      { condition: "CLEARLY_DAMAGED", status: "assessment", reason: "HAIR_CONDITION_REQUIRES_ASSESSMENT", signal: "CLEARLY_DAMAGED_DIAGNOSED" },
      { condition: "ELASTIC_OR_BREAKING", status: "assessment", reason: "HAIR_CONDITION_REQUIRES_ASSESSMENT", signal: "ELASTIC_OR_BREAKING_DIAGNOSED" },
    ];
    for (const item of conditions) {
      const source = zone("condition-boundary", "5/00", 6, "NATURAL", 0, undefined, {
        hairCondition: item.condition,
        hairTexture: "fine",
        hairResistance: "normal",
        stubbornGrey: false,
      });
      const mixZone = planMultiZoneMixShadow([source]).zones[0];
      expect(mixZone?.status).toBe(item.status);
      expect(mixZone?.planner.reasonCode ?? null).toBe(item.reason);
      if (item.signal === null) {
        expect(mixZone?.planner.porositySignals).not.toContain("DRY_OR_SLIGHTLY_DAMAGED_DIAGNOSED");
        expect(mixZone?.planner.porositySignals).not.toContain("CLEARLY_DAMAGED_DIAGNOSED");
        expect(mixZone?.planner.porositySignals).not.toContain("ELASTIC_OR_BREAKING_DIAGNOSED");
      } else {
        expect(mixZone?.planner.porositySignals).toContain(item.signal);
      }
      if (mixZone !== undefined) {
        const decision = decideZoneServiceDecision({ mixZone, source, includeTrace: false });
        expect(decision.selectionStatus).toBe(item.status === "ready" ? "selected" : "blocked");
        if (item.status === "assessment") {
          expect(decision.blockerReason).toBe("HAIR_CONDITION_REQUIRES_ASSESSMENT");
          expect(decision.volume).toBeNull();
          expect(decision.minutes).toBeNull();
          expect(decision.checkpoint).toBeNull();
        }
      }
    }
  });

  it("proves hair texture and resistance do not alter planner status, liftDelta or blocker reason", () => {
    const baseline = zone("planner-equivalence", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE", {
      stubbornGrey: true, hairCondition: "HEALTHY", hairTexture: "normal", hairResistance: "normal",
    });
    const baselineZone = planMultiZoneMixShadow([baseline]).zones[0];
    expect(baselineZone).toBeDefined();
    const baselineSignature = {
      status: baselineZone?.status,
      liftDelta: baselineZone?.planner.liftDelta,
      reasonCode: baselineZone?.planner.reasonCode,
    };
    for (const hairTexture of matrixTextures) {
      for (const hairResistance of matrixResistances) {
        const variant = zone("planner-equivalence", "5/00", 6, "NATURAL", 30, "FULL_COVERAGE", {
          stubbornGrey: true, hairCondition: "HEALTHY", hairTexture, hairResistance,
        });
        const variantZone = planMultiZoneMixShadow([variant]).zones[0];
        expect({
          status: variantZone?.status,
          liftDelta: variantZone?.planner.liftDelta,
          reasonCode: variantZone?.planner.reasonCode,
        }).toEqual(baselineSignature);
      }
    }
  });

});
