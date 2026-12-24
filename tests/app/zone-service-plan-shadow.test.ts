import { describe, expect, it } from "vitest";
import {
  planMultiZoneMixShadow,
  type MultiZoneMixInput,
} from "../../src/app/multi-zone-mix-planner-shadow.js";
import {
  decideZoneServiceDecision,
  planZoneServicesShadow,
  type ZoneServicePlanZoneInput,
} from "../../src/app/zone-service-plan-shadow.js";

function zone(
  zoneId: string,
  currentShadeCode: string,
  targetLevel: number,
  hairHistory: MultiZoneMixInput["diagnosis"]["zone"]["hairHistory"],
  greyPercentage = 0,
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING",
  signals: {
    porosity?: MultiZoneMixInput["diagnosis"]["zone"]["porosity"];
    hairCondition?: MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"];
    stubbornGrey?: boolean;
    hairTexture?: "fine" | "normal" | "coarse" | "unknown";
    hairResistance?: "normal" | "resistant" | "unknown";
    ash?: number;
    beige?: number;
    serviceType?: MultiZoneMixInput["diagnosis"]["zone"]["serviceType"];
    omitCondition?: boolean;
    omitServiceType?: boolean;
  } = {},
): ZoneServicePlanZoneInput {
  const zoneDiagnosis: MultiZoneMixInput["diagnosis"]["zone"] = {
    ...(signals.omitServiceType ? {} : { serviceType: signals.serviceType ?? "DYE" }),
    hairHistory,
    currentShadeCode,
    greyPercentage,
    ...(greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy }),
    porosity: signals.porosity ?? "NORMAL",
    ...(signals.omitCondition ? {} : { hairCondition: signals.hairCondition ?? "HEALTHY" }),
    ...(signals.stubbornGrey === undefined ? {} : { stubbornGrey: signals.stubbornGrey }),
    ...(signals.hairTexture === undefined ? {} : { hairTexture: signals.hairTexture }),
    ...(signals.hairResistance === undefined ? {} : { hairResistance: signals.hairResistance }),
  };
  return {
    zoneId,
    totalGrams: 20,
    diagnosis: {
      zone: zoneDiagnosis,
      target: {
        targetLevel,
        reflection: { ash: signals.ash ?? 0, beige: signals.beige ?? 0 },
        reflectionIntensity: 1.5,
      },
    },
  };
}

function evaluate(zones: readonly MultiZoneMixInput[]) {
  const mixPlan = planMultiZoneMixShadow(zones);
  return planZoneServicesShadow({ mixPlan, zones });
}

function assertConfirmedValuesRemainClosed(result: ReturnType<typeof evaluate>) {
  for (const item of result.zones) {
    expect(item.developerVolume).toBeNull();
    expect(item.developerGrams).toBeNull();
    expect(item.developerGramsConfirmed).toBeNull();
    expect(item.processingMinutes).toBeNull();
    expect(item.checkAtMinutes).toBeNull();
    expect(item.serviceStatus).not.toBe("ready");
    expect(item.approvedForFormulaExecution).toBe(false);
    if (item.provisionalDyeDeveloperDecision !== null) {
      expect(item.provisionalDyeDeveloperDecision.provisional).toBe(true);
      expect(item.provisionalDyeDeveloperDecision.approvedForFormulaExecution).toBe(false);
      expect(item.provisionalDyeDeveloperDecision.developerGramsConfirmed).toBeNull();
    }
  }
}

describe("Zone Service Plan Shadow DYE adapter integration", () => {
  it("uses the pure DYE decision for same-level no-grey: 10 Vol, 20 minutes, check 15", () => {
    const result = evaluate([zone("roots", "5/00", 5, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDyeDeveloperDecision?.status).toBe("selected");
    expect(item?.provisionalDeveloperVolume).toBe(10);
    expect(item?.provisionalDeveloperRatio).toBe(1);
    expect(item?.provisionalDeveloperGrams).toBe(item?.candidateDyeGrams);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 20, max: 20 });
    expect(item?.provisionalCheckAtMinutes).toBe(15);
    expect(item?.provisionalDeveloperRuleStatus).toBe("DYE_DECISION");
    expect(item?.provisionalRuleTrace.some((trace) => trace.ruleId === "DYE-DEVELOPER-DECISION")).toBe(true);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses Full Coverage grey: 20 Vol, 35-40 minutes, check 35", () => {
    const result = evaluate([zone("roots", "5/00", 5, "NATURAL", 35, "FULL_COVERAGE")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(20);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 35, max: 40 });
    expect(item?.provisionalCheckAtMinutes).toBe(35);
    assertConfirmedValuesRemainClosed(result);
  });

  it("uses 10 Vol for +1 Unknown and 20 Vol for Full Coverage, Coarse or Resistant", () => {
    const cases = [
      { id: "unknown", source: zone("unknown", "5/00", 6, "NATURAL"), expected: 10 },
      { id: "full-coverage", source: zone("full-coverage", "5/00", 6, "NATURAL", 20, "FULL_COVERAGE"), expected: 20 },
      { id: "coarse", source: zone("coarse", "5/00", 6, "NATURAL", 0, undefined, { hairTexture: "coarse" }), expected: 20 },
      { id: "resistant", source: zone("resistant", "5/00", 6, "NATURAL", 0, undefined, { hairResistance: "resistant" }), expected: 20 },
    ];
    for (const scenario of cases) {
      const item = evaluate([scenario.source]).zones[0];
      expect(item?.provisionalDeveloperVolume, scenario.id).toBe(scenario.expected);
    }
  });

  it("uses 20 Vol for +2 Unknown and 30 Vol for Coarse or Resistant", () => {
    const cases = [
      { id: "unknown", source: zone("unknown", "5/00", 7, "NATURAL"), expected: 20 },
      { id: "coarse", source: zone("coarse", "5/00", 7, "NATURAL", 0, undefined, { hairTexture: "coarse" }), expected: 30 },
      { id: "resistant", source: zone("resistant", "5/00", 7, "NATURAL", 0, undefined, { hairResistance: "resistant" }), expected: 30 },
    ];
    for (const scenario of cases) {
      const item = evaluate([scenario.source]).zones[0];
      expect(item?.provisionalDeveloperVolume, scenario.id).toBe(scenario.expected);
    }
  });

  it("passes decomposed ash and beige into the Dark-base cool-blonde +2 exception and its suppression", () => {
    const applied = evaluate([zone("applied", "5/00", 7, "NATURAL", 0, undefined, { ash: 1, beige: 0 })]).zones[0];
    expect(applied?.provisionalDeveloperVolume).toBe(30);
    expect(applied?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_EXCEPTION_30");

    const suppressed = evaluate([zone("suppressed", "5/00", 7, "NATURAL", 0, undefined, {
      ash: 1, beige: 0, hairTexture: "fine",
    })]).zones[0];
    expect(suppressed?.provisionalDeveloperVolume).toBe(20);
    expect(suppressed?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_SUPPRESSED");
  });

  it("uses 30 Vol, 40-45 minutes and check 40 for lift greater than +2 through +3", () => {
    const item = evaluate([zone("roots", "5/00", 7.5, "NATURAL")]).zones[0];
    expect(item?.provisionalDeveloperVolume).toBe(30);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 40, max: 45 });
    expect(item?.provisionalCheckAtMinutes).toBe(40);
  });

  it.each(["PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"] as const)(
    "blocks lift on %s hair without fallback volume or time",
    (hairHistory) => {
      const item = evaluate([zone("roots", "5/00", 7, hairHistory)]).zones[0];
      expect(item?.serviceStatus).toBe("blocked");
      expect(item?.provisionalDyeDeveloperDecision?.status).toBe("blocked");
      expect(item?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("PREVIOUS_COLOR_CANNOT_BE_LIFTED");
      expect(item?.provisionalDeveloperVolume).toBeNull();
      expect(item?.provisionalProcessingMinutes).toBeNull();
      expect(item?.provisionalCheckAtMinutes).toBeNull();
    },
  );

  it("blocks positive grey without a strategy using GREY_STRATEGY_REQUIRED", () => {
    const item = evaluate([zone("roots", "5/00", 5, "NATURAL", 25)]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("GREY_STRATEGY_REQUIRED");
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
  });

  it("blocks missing hairHistory explicitly instead of assuming NATURAL", () => {
    const item = evaluate([zone("roots", "5/00", 6, "")]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("HISTORY_REQUIRED");
    expect(item?.provisionalDeveloperVolume).toBeNull();
  });

  it("maps absent texture, resistance, porosity and condition to UNKNOWN", () => {
    const item = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      omitCondition: true,
      porosity: "UNKNOWN",
    })]).zones[0];
    const trace = item?.provisionalDyeDeveloperDecision?.trace.join(" ");
    expect(trace).toContain("texture=UNKNOWN");
    expect(trace).toContain("resistance=UNKNOWN");
    expect(trace).toContain("porosity=UNKNOWN");
    expect(trace).toContain("condition=UNKNOWN");
  });

  it("does not infer DYE when serviceType is absent", () => {
    const item = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      omitServiceType: true,
    })]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("SERVICE_TYPE_REQUIRED");
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
  });

  it("does not route TONER through the DYE module or alter its decision", () => {
    const item = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      serviceType: "TONER",
    })]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalRuleTrace.some((trace) =>
      trace.note.includes("bypasses the DYE decision adapter"))).toBe(true);
  });

  it("keeps high-lift blocked with no fallback volume or timer", () => {
    const item = evaluate([zone("roots", "5/00", 8.5, "NATURAL")]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.provisionalDyeDeveloperDecision?.reasonCodes)
      .toContain("LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE");
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
    expect(item?.alternativeService).toBe("SEPARATE_LIGHTENING_OR_HIGH_LIFT_REQUIRES_EXPLICIT_SALON_DECISION");
  });

  it("preserves 1:1 provisional grams, null confirmed grams, trace and execution gate", () => {
    const result = evaluate([zone("roots", "5/00", 6, "NATURAL")]);
    const item = result.zones[0];
    expect(item?.provisionalDeveloperRatio).toBe(1);
    expect(item?.provisionalDeveloperGrams).toBe(item?.candidateDyeGrams);
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.provisionalDyeDeveloperDecision?.provisional).toBe(true);
    expect(item?.provisionalDyeDeveloperDecision?.approvedForFormulaExecution).toBe(false);
    expect(item?.provisionalDyeDeveloperDecision?.trace.join(" ")).toContain("ash/beige");
    assertConfirmedValuesRemainClosed(result);
  });

  it("rejects reordered or mismatched zone inputs", () => {
    const zones = [zone("roots", "5/00", 6, "NATURAL"), zone("ends", "8/00", 8, "NATURAL")];
    const mixPlan = planMultiZoneMixShadow(zones);
    expect(() => planZoneServicesShadow({ mixPlan, zones: zones.slice().reverse() })).toThrow(/identical order/);
  });

  it("keeps each result provisional and never makes a confirmed service ready", () => {
    const result = evaluate([
      zone("roots", "5/00", 6, "NATURAL"),
      zone("ends", "8/00", 7, "PREVIOUSLY_COLORED"),
    ]);
    expect(result.zones.every((item) => item.serviceStatus !== "ready")).toBe(true);
    expect(result.zones.every((item) => item.approvedForFormulaExecution === false)).toBe(true);
    assertConfirmedValuesRemainClosed(result);
  });
});
