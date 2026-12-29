import { describe, expect, it } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { solveDyeFormula, type DyeFormulaSolverInput } from "../../src/app/dye-formula-solver.js";
import type { DyeFormulaSolver } from "../../src/app/shadow-dye-lift-lowlight-service-decision.js";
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
    nullServiceType?: boolean;
    serviceIntent?: string | null;
    serviceSolverInput?: ZoneServicePlanZoneInput["serviceSolverInput"];
  } = {},
): ZoneServicePlanZoneInput {
  const zoneDiagnosis = ({
    ...(signals.omitServiceType ? {} : { serviceType: signals.nullServiceType ? null : signals.serviceType ?? "DYE" }),
    hairHistory,
    currentShadeCode,
    greyPercentage,
    ...(greyCoverageStrategy === undefined ? {} : { greyCoverageStrategy }),
    porosity: signals.porosity ?? "NORMAL",
    ...(signals.omitCondition ? {} : { hairCondition: signals.hairCondition ?? "HEALTHY" }),
    ...(signals.stubbornGrey === undefined ? {} : { stubbornGrey: signals.stubbornGrey }),
    ...(signals.hairTexture === undefined ? {} : { hairTexture: signals.hairTexture }),
    ...(signals.hairResistance === undefined ? {} : { hairResistance: signals.hairResistance }),
  } as unknown) as MultiZoneMixInput["diagnosis"]["zone"];
  return {
    zoneId,
    totalGrams: 20,
    serviceIntent: signals.serviceIntent === null ? null : signals.serviceIntent ?? "DYE_STANDARD",
    ...(signals.serviceSolverInput === undefined ? {} : { serviceSolverInput: signals.serviceSolverInput }),
    diagnosis: {
      zone: zoneDiagnosis,
      target: {
        targetLevel,
        reflection: { ash: signals.ash ?? 0.5, beige: signals.beige ?? 0.5 },
        reflectionIntensity: 1.5,
      },
    },
  };
}

const catalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function liftLowlightSolverInput(input: {
  hairHistory: "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
  currentHairColor: string;
  targetLevel: number;
  targetReflection?: "NATURAL" | `/${string}`;
  totalDyeGrams?: number | null;
}): DyeFormulaSolverInput {
  return {
    serviceType: "DYE",
    hairHistory: input.hairHistory,
    currentHairColor: input.currentHairColor,
    targetLevel: input.targetLevel,
    targetReflection: input.targetReflection ?? "NATURAL",
    greyPercentage: 0,
    stubbornGrey: false,
    greyCoverageStrategy: null,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    correctorReinforcement: "NONE",
    unwantedReflection: "NONE",
    unwantedReflectionSeverity: undefined,
    zeroZeroUse: "NONE",
    colourRemovalAssessmentPending: false,
    availableCatalogCodes: catalogCodes,
    totalDyeGrams: input.totalDyeGrams ?? 20,
  };
}

function evaluate(zones: readonly ZoneServicePlanZoneInput[], serviceSolver?: DyeFormulaSolver) {
  const mixPlan = planMultiZoneMixShadow(zones);
  return planZoneServicesShadow({ mixPlan, zones, ...(serviceSolver === undefined ? {} : { serviceSolver }) });
}

function assertConfirmedValuesRemainClosed(result: ReturnType<typeof evaluate>) {
  for (const item of result.zones) {
    expect(item.developerVolume).toBeNull();
    expect(item.developerGrams).toBeNull();
    expect(item.developerGramsConfirmed).toBeNull();
    expect(item.approvedForFormulaExecution).toBe(false);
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

describe("historical DYE selector inventory", () => {
  it("retains the former employee selector only as deprecated, non-executable history", () => {
    const legacy = ZONE_SERVICE_RULE_INVENTORY.filter((entry) => entry.ruleId === "LEGACY-DYE-OXIDANT-SELECTION");
    expect(legacy).toHaveLength(2);
    expect(legacy.every((entry) => entry.status === "DEPRECATED_HISTORICAL_NOT_EXECUTABLE")).toBe(true);
    expect(legacy.every((entry) => entry.evidence === "DEPRECATED_HISTORICAL_NOT_EXECUTABLE")).toBe(true);
    expect(legacy.every((entry) => entry.gap.includes("Deprecated historical inventory only"))).toBe(true);
  });
});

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

  it("blocks missing serviceType explicitly instead of assuming DYE", () => {
    const item = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      omitServiceType: true,
    })]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("SERVICE_TYPE_REQUIRED");
    expect(item?.provisionalDyeDeveloperDecision?.status).toBe("blocked");
    expect(item?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("SERVICE_TYPE_REQUIRED");
    expect(item?.provisionalDyeDeveloperDecision?.provisional).toBe(true);
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
  });

  it("blocks runtime-null serviceType as SERVICE_TYPE_REQUIRED without provisional chemistry", () => {
    const item = evaluate([zone("roots", "5/00", 6, "NATURAL", 0, undefined, {
      nullServiceType: true,
    })]).zones[0];
    expect(item?.serviceStatus).toBe("blocked");
    expect(item?.blockerReason).toBe("SERVICE_TYPE_REQUIRED");
    expect(item?.provisionalDyeDeveloperDecision?.status).toBe("blocked");
    expect(item?.provisionalDyeDeveloperDecision?.reasonCodes).toContain("SERVICE_TYPE_REQUIRED");
    expect(item?.developerVolume).toBeNull();
    expect(item?.developerGrams).toBeNull();
    expect(item?.processingMinutes).toBeNull();
    expect(item?.checkAtMinutes).toBeNull();
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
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

  it("integrates natural lighter DYE once and preserves the complete canonical solver result", () => {
    const solverInput = liftLowlightSolverInput({ hairHistory: "NATURAL", currentHairColor: "5/00", targetLevel: 6 });
    const source = zone("natural-lift", "5/00", 6, "NATURAL", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT", serviceSolverInput: solverInput, ash: 0, beige: 0,
    });
    const expected = solveDyeFormula(solverInput);
    let solverCalls = 0;
    const spy: DyeFormulaSolver = (input) => { solverCalls += 1; return solveDyeFormula(input); };
    const item = evaluate([source], spy).zones[0];
    expect(solverCalls).toBe(1);
    expect(item?.serviceDecisionStatus).toBe("solver_routed");
    expect(item?.serviceFormulaComponents).toEqual(expected.components);
    expect(item?.serviceSolverResult).toEqual(expected);
    expect(item?.serviceDecisionReasonCodes).toEqual(expected.reasonCodes);
    expect(item?.provisionalDeveloperVolume).toBe(expected.oxidantVolume);
    expect(item?.provisionalDeveloperGrams).toBe(expected.oxidantGramsProvisional);
    expect(item?.provisionalDeveloperRatio).toBe(expected.developerRatio);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: expected.processingTimeMin, max: expected.processingTimeMax });
    expect(item?.provisionalCheckAtMinutes).toBe(expected.processingCheckpointMinutes);
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
  });



  it("fails closed when canonical solver inputs disagree with the diagnosis", () => {
    const base = liftLowlightSolverInput({ hairHistory: "NATURAL", currentHairColor: "5/00", targetLevel: 6 });
    const mismatches: Array<{ label: string; input: DyeFormulaSolverInput }> = [
      { label: "hair history", input: { ...base, hairHistory: "PREVIOUSLY_COLORED" } },
      { label: "current level/color", input: { ...base, currentHairColor: "6/00" } },
      { label: "target level", input: { ...base, targetLevel: 7 } },
      { label: "target reflection", input: { ...base, targetReflection: "/1" } },
    ];
    let solverCalls = 0;
    const spy: DyeFormulaSolver = (input) => { solverCalls += 1; return solveDyeFormula(input); };
    for (const mismatch of mismatches) {
      const source = zone("mismatch-" + mismatch.label, "5/00", 6, "NATURAL", 0, undefined, {
        serviceIntent: "DYE_LIFT_LOWLIGHT", serviceSolverInput: mismatch.input, ash: 0, beige: 0,
      });
      const item = evaluate([source], spy).zones[0];
      expect(item?.serviceDecisionStatus, mismatch.label).toBe(
        mismatch.label === "hair history" ? "consultation_required" : "assessment_required",
      );
      if (mismatch.label !== "hair history") {
        expect(item?.serviceDecisionReasonCodes, mismatch.label).toContain("SERVICE_SOLVER_INPUT_MISMATCH");
      }
      expect(item?.serviceFormulaComponents, mismatch.label).toBeNull();
      expect(item?.provisionalDeveloperVolume, mismatch.label).toBeNull();
      expect(item?.provisionalProcessingMinutes, mismatch.label).toBeNull();
    }
    expect(solverCalls).toBe(0);
  });

  it("does not invoke the canonical solver for consultation, assessment, or catalog blocking", () => {
    let solverCalls = 0;
    const spy: DyeFormulaSolver = (input) => { solverCalls += 1; return solveDyeFormula(input); };
    const consultation = zone("consultation", "6/3", 8, "PREVIOUSLY_COLORED", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({ hairHistory: "PREVIOUSLY_COLORED", currentHairColor: "6/3", targetLevel: 8 }),
    });
    const assessment = zone("assessment", "5/00", 6, "", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({ hairHistory: "", currentHairColor: "5/00", targetLevel: 6 }),
    });
    const blocked = zone("blocked", "6/3", 8, "PREVIOUSLY_COLORED", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({ hairHistory: "PREVIOUSLY_COLORED", currentHairColor: "6/3", targetLevel: 8, targetReflection: "/85" }),
    });
    expect(evaluate([consultation], spy).zones[0]?.serviceDecisionStatus).toBe("consultation_required");
    expect(evaluate([assessment], spy).zones[0]?.serviceDecisionStatus).toBe("assessment_required");
    expect(evaluate([blocked], spy).zones[0]?.serviceDecisionReasonCodes).toContain("NOT_IN_CATALOG");
    expect(solverCalls).toBe(0);
  });

  it("returns consultation in the plan for previously-coloured lift without Developer or timer", () => {
    const result = evaluate([zone("coloured-lift", "6/3", 8, "PREVIOUSLY_COLORED", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({
        hairHistory: "PREVIOUSLY_COLORED", currentHairColor: "6/3", targetLevel: 8,
      }),
    })]);
    const item = result.zones[0];
    expect(item?.serviceDecisionStatus).toBe("consultation_required");
    expect(item?.serviceDecisionReasonCodes).toContain("DYE_CANNOT_LIFT_PREVIOUS_ARTIFICIAL_COLOR");
    expect(item?.serviceFormulaComponents).toBeNull();
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalDeveloperGrams).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
  });

  it("preserves order and zone identity for mixed natural and previously-coloured zones", () => {
    const natural = zone("roots-natural", "5/00", 6, "NATURAL", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({
        hairHistory: "NATURAL", currentHairColor: "5/00", targetLevel: 6,
      }),
      ash: 0, beige: 0,
    });
    const coloured = zone("lengths-coloured", "6/3", 8, "PREVIOUSLY_COLORED", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({
        hairHistory: "PREVIOUSLY_COLORED", currentHairColor: "6/3", targetLevel: 8,
      }),
    });
    const result = evaluate([natural, coloured]);
    expect(result.zones.map((item) => item.zoneId)).toEqual(["roots-natural", "lengths-coloured"]);
    expect(result.zones.map((item) => item.serviceDecisionStatus)).toEqual(["solver_routed", "consultation_required"]);
    expect(result.zones[1]?.serviceFormulaComponents).toBeNull();
    expect(result.zones[1]?.provisionalDyeDeveloperDecision).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.zones.every((item) => item.approvedForFormulaExecution === false)).toBe(true);
  });

  it("requires assessment when lift lowlight hair history is absent", () => {
    const result = evaluate([zone("unknown-history", "5/00", 6, "", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({
        hairHistory: "", currentHairColor: "5/00", targetLevel: 6,
      }),
    })]);
    const item = result.zones[0];
    expect(item?.serviceDecisionStatus).toBe("assessment_required");
    expect(item?.serviceDecisionReasonCodes).toContain("HAIR_HISTORY_UNKNOWN");
    expect(item?.serviceFormulaComponents).toBeNull();
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
  });

  it("keeps absent DYE service intent on the legacy DYE path", () => {
    const item = evaluate([zone("absent-intent", "5/00", 6, "NATURAL", 0, undefined, { serviceIntent: null })]).zones[0];
    expect(item?.serviceDecisionStatus).toBe("not_applicable");
    expect(item?.serviceDecisionReasonCodes).toEqual([]);
    expect(item?.provisionalDyeDeveloperDecision?.status).toBe("selected");
    expect(item?.provisionalDeveloperVolume).toBe(10);
    expect(item?.provisionalProcessingMinutes).toEqual({ min: 20, max: 20 });
    expect(item?.provisionalCheckAtMinutes).toBe(15);
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
  });

  it("requires assessment when explicit lift lowlight intent has absent service inputs", () => {
    const result = evaluate([zone("absent-service-inputs", "5/00", 6, "NATURAL", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
    })]);
    const item = result.zones[0];
    expect(item?.serviceDecisionStatus).toBe("assessment_required");
    expect(item?.serviceDecisionReasonCodes).toContain("SERVICE_DECISION_INPUTS_REQUIRED");
    expect(item?.serviceFormulaComponents).toBeNull();
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
    expect(item?.provisionalDeveloperVolume).toBeNull();
    expect(item?.provisionalProcessingMinutes).toBeNull();
    expect(item?.provisionalCheckAtMinutes).toBeNull();
  });

  it("preserves NOT_IN_CATALOG for 8/85 on previously-coloured hair before lift consultation", () => {
    const result = evaluate([zone("uncatalogued-target", "6/3", 8, "PREVIOUSLY_COLORED", 0, undefined, {
      serviceIntent: "DYE_LIFT_LOWLIGHT",
      serviceSolverInput: liftLowlightSolverInput({
        hairHistory: "PREVIOUSLY_COLORED", currentHairColor: "6/3",
        targetLevel: 8, targetReflection: "/85",
      }),
    })]);
    const item = result.zones[0];
    expect(item?.serviceDecisionStatus).toBe("blocked");
    expect(item?.serviceDecisionReasonCodes).toContain("NOT_IN_CATALOG");
    expect(item?.serviceFormulaComponents).toBeNull();
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
  });

  it("keeps non-DYE service intent not applicable with explicit safety fields", () => {
    const result = evaluate([zone("toner-zone", "5/00", 6, "NATURAL", 0, undefined, {
      serviceType: "TONER",
      serviceIntent: "TONER",
    })]);
    const item = result.zones[0];
    expect(item?.serviceDecisionStatus).toBe("not_applicable");
    expect(item?.serviceDecisionReasonCodes).toEqual([]);
    expect(item?.developerGramsConfirmed).toBeNull();
    expect(item?.approvedForFormulaExecution).toBe(false);
    expect(item?.provisionalDyeDeveloperDecision).toBeNull();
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

  const matrixLiftDeltas: number[] = [-0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
  const matrixGreyCases: Array<{ percentage: number; strategy: "GREY_BLENDING" | "FULL_COVERAGE" | undefined }> = [
    { percentage: 0, strategy: undefined },
    { percentage: 30, strategy: "GREY_BLENDING" },
    { percentage: 30, strategy: "FULL_COVERAGE" },
  ];
  const matrixStubbornGreyValues: boolean[] = [false, true];
  const matrixTextures: Array<"fine" | "normal" | "coarse" | "unknown"> = ["fine", "normal", "coarse", "unknown"];
  const matrixResistances: Array<"normal" | "resistant" | "unknown"> = ["normal", "resistant", "unknown"];
  const matrixHistories: Array<"NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED"> = [
    "NATURAL", "PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED",
  ];
  const matrixConditions: Array<NonNullable<MultiZoneMixInput["diagnosis"]["zone"]["hairCondition"]>> = [
    "HEALTHY", "DRY_OR_SLIGHTLY_DAMAGED", "CLEARLY_DAMAGED", "ELASTIC_OR_BREAKING",
  ];
  const matrixPlannerCases = matrixLiftDeltas.flatMap((liftDelta) =>
    matrixGreyCases.flatMap((grey) =>
      matrixStubbornGreyValues.flatMap((stubbornGrey) =>
        matrixHistories.flatMap((hairHistory) =>
          matrixConditions.map((hairCondition) => ({ liftDelta, grey, stubbornGrey, hairHistory, hairCondition }))))));
  const matrixCounts = { selected: 0, blocked: 0, missing: 0, conflict: 0 };
  const matrixPlannerCache = new Map<string, ReturnType<typeof planMultiZoneMixShadow>["zones"][number]>();
  const matrixHistoryExamples: Record<string, {
    mixStatus: string; liftDelta: number | null; plannerReason: string | null;
    selectionStatus: string; blockerReason: string | null;
  }> = {};
  let matrixStartedAt: number | null = null;
  let matrixTotalCombinations = 0;
  let matrixPlannerBuilds = 0;
  let matrixCacheHits = 0;
  let matrixBlockedInvariantViolations = 0;

  it.each(matrixPlannerCases)(
    "keeps the Shadow DYE decision deterministic across lift $liftDelta / $hairHistory / $hairCondition",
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
        expect(matrixHistoryExamples.PREVIOUSLY_COLORED?.blockerReason).toBe("PREVIOUS_COLOR_CANNOT_BE_LIFTED");
        expect(matrixHistoryExamples.PREVIOUSLY_LIGHTENED?.selectionStatus).toBe("blocked");
        expect(matrixHistoryExamples.PREVIOUSLY_LIGHTENED?.blockerReason).toBe("PREVIOUS_COLOR_CANNOT_BE_LIFTED");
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
    120_000,
  );

});
