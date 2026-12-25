import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deriveEmployeeInput, deriveEmployeeInputZones, type EmployeeInputValues, type EmployeeInputZoneValues } from "../../src/app/employee-input-model.js";
import { anticipatedCorrectorDose, intensifyCorrectorDose } from "../../src/domain/formula/corrector-policy.js";

const dye: EmployeeInputValues = {
  serviceType: "DYE",
  hairHistory: "NATURAL", currentShadeCode: "5/3", targetLevel: "6.5", targetReflection: "NATURAL",
  greyPercentage: 0, porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING",
};

const zone = (overrides: Partial<EmployeeInputZoneValues> = {}): EmployeeInputZoneValues => ({
  serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0, porosity: "NORMAL",
  weight: 30, hairCondition: "HEALTHY", ...overrides,
});

describe("employee formula trace contract", () => {
  it("records deterministic normalized inputs, chemical rules, exact mix, oxygen and timer", () => {
    const first = deriveEmployeeInput(dye, 60);
    const second = deriveEmployeeInput(dye, 60);
    expect(first).toEqual(second);
    expect(first.trace).toBeDefined();
    expect(first.trace?.schemaVersion).toBe(1);
    expect(first.trace?.zone).toBe("مفردة");
    expect(first.trace?.inputs).toMatchObject({
      hairHistory: "NATURAL", currentShadeCode: "5/3", naturalLevel: 5,
      greyPercentage: 0, targetLevel: "6.5", targetReflection: "NATURAL",
      colourWeight: 60, hairCondition: "HEALTHY", porosity: "NORMAL",
    });
    expect(first.trace?.mix?.components).toEqual(first.formula?.map((part) => ({ code: part.code, grams: part.grams })));
    expect(first.trace?.mix?.totalColourGrams).toBe(60);
    expect(first.trace?.mix?.oxidantGrams).toBe(first.oxidantGrams);
    expect(first.trace?.mix?.oxidantVolume).toBe(first.oxidantVolume);
    expect(first.trace?.mix?.mixingRatio).toBe(first.mixingRatio);
    expect(first.trace?.mix?.processingTimeMin).toBe(first.processingTimeMin);
    expect(first.trace?.mix?.processingTimeMax).toBe(first.processingTimeMax);
    expect(first.trace?.mix?.checkpointMinutes).toBe(first.processingCheckpointMinutes);
    expect(first.trace?.mix?.vesselKey).toBe("مفردة:DYE");
    expect(first.trace?.mix?.oxygenGroupKey).toBe(`VOL_${first.oxidantVolume}`);
    expect(first.trace?.outcome.status).toBe(first.status);
    expect(first.trace?.outcome.reasonCode).toBeNull();
    expect(first.trace?.timer).toEqual({ durationMinutes: first.processingTimeMax, checkpointMinutes: first.processingCheckpointMinutes, startEvent: "DYE_APPLIED" });
    expect(first.trace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(first.trace?.chemicalRules.length).toBeGreaterThan(0);
    expect(first.approvedForFormulaExecution).toBe(false);
  });

  it("retains a reasoned trace for blocked formulas without executable mix or timer", () => {
    const blocked = deriveEmployeeInput({ serviceType: "DYE",
      ...dye, hairCondition: "ELASTIC_OR_BREAKING",
    }, 60);
    expect(blocked.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(blocked.trace?.outcome.reasonCode).toBe("HAIR_CONDITION_REQUIRES_ASSESSMENT");
    expect(blocked.trace?.mix).toBeNull();
    expect(blocked.trace?.timer).toBeNull();
    expect(blocked.formula).toBeNull();
    expect(blocked.oxidantGrams).toBeNull();
    expect(blocked.processingTimeMin).toBeNull();
    expect(blocked.approvedForFormulaExecution).toBe(false);
  });

  it("keeps roots grey strategy separate from toner lengths and records independent vessels at equal Vol", () => {
    const roots = zone({
      hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 50,
      greyCoverageStrategy: "FULL_COVERAGE", weight: 30, serviceType: "DYE",
    });
    const lengths = zone({
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
      greyPercentage: 70, greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: true,
      correctorReinforcement: "STRONG", unwantedReflection: "ORANGE", zeroZeroUse: "STRONG_DILUTION",
      weight: 60, porosity: "NORMAL", longHairDilution: false,
    });
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6", targetReflection: "NATURAL", lengthsServiceType: "TONER",
      lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected mixed dye and toner zones.");
    expect(result.roots.trace?.inputs.greyPercentage).toBe(50);
    expect(result.roots.trace?.inputs.greyCoverageStrategy).toBe("FULL_COVERAGE");
    expect(result.lengths.trace?.inputs.greyPercentage).toBeNull();
    expect(result.lengths.trace?.ignoredInputs).toContain("greyPercentage");
    expect(result.lengths.trace?.ignoredInputs).toContain("correctorReinforcement");
    expect(result.lengths.trace?.inputs.correctorReinforcement).toBe("NONE");
    expect(result.lengths.formula.map((part) => part.code)).toEqual(["10/18"]);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.roots.trace?.timer).toEqual({ durationMinutes: 40, checkpointMinutes: 35, startEvent: "DYE_APPLIED" });
    expect(result.lengths.trace?.timer).toEqual({ durationMinutes: 20, checkpointMinutes: 10, startEvent: "DYE_APPLIED" });
    expect(result.zoneTraces).toHaveLength(2);
    expect(result.oxidantTotals).toEqual([
      { volume: 20, grams: result.roots.oxidantGrams },
      { volume: 10, grams: result.lengths.oxidantGrams },
    ]);
    expect(result.roots.trace?.zone).toBe("الجذور");
    expect(result.lengths.trace?.zone).toBe("الأطوال");
  });

  it("makes Chroma independent from stale dye grey, corrector and dilution inputs", () => {
    const clean = deriveEmployeeInput({
      serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38",
      targetLevel: "CHROMA", targetReflection: "901", greyPercentage: 0,
      porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    const stale = deriveEmployeeInput({
      serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38",
      targetLevel: "CHROMA", targetReflection: "901", greyPercentage: 90,
      greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true, porosity: "NORMAL",
      hairCondition: "HEALTHY", correctorReinforcement: "STRONG", unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "STRONG", zeroZeroUse: "STRONG_DILUTION",
    }, 60);
    expect(stale).toEqual(clean);
    expect(stale.trace?.ignoredInputs).toContain("greyPercentage");
    const unknownGrey = deriveEmployeeInput({
      serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38",
      targetLevel: "CHROMA", targetReflection: "901", greyPercentage: null,
      porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(unknownGrey.status).toBe("DIRECT_MATCH");
    expect(unknownGrey.trace?.inputs.greyPercentage).toBeNull();
    expect(stale.trace?.mix?.components).toEqual([{ code: "901", grams: 60 }]);
  });


  it("makes Toner independent from stale grey, corrector, reinforcement and dilution values", () => {
    const clean = deriveEmployeeInput({
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
      targetLevel: "10", targetReflection: "/18", greyPercentage: 0,
      porosity: "NORMAL", hairCondition: "HEALTHY", longHairDilution: false,
    }, 60);
    const stale = deriveEmployeeInput({
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
      targetLevel: "10", targetReflection: "/18", greyPercentage: 90,
      porosity: "NORMAL", hairCondition: "HEALTHY", longHairDilution: false,
      greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true,
      correctorReinforcement: "STRONG", unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "STRONG", zeroZeroUse: "STRONG_DILUTION",
    }, 60);
    expect(stale).toEqual(clean);
    expect(stale.trace?.inputs.greyPercentage).toBeNull();
    expect(stale.trace?.ignoredInputs).toContain("greyPercentage");
    expect(stale.trace?.mix?.components).toEqual([{ code: "10/18", grams: 60 }]);
    expect(stale.trace?.mix?.oxidantGrams).toBe(60);
    expect(stale.trace?.timer?.startEvent).toBe("DYE_APPLIED");
  });

  it("keeps a valid ordinary zone trace when Level 12 is blocked and suppresses partial execution", () => {
    const roots = zone({
      hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 0,
      hairCondition: "CLEARLY_DAMAGED", weight: 30,
    });
    const lengths = zone({
      hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
      hairCondition: "HEALTHY", weight: 60,
    });
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "12", targetReflection: "/17", lengthsTargetLevel: "7",
      lengthsTargetReflection: "NATURAL",
    }, roots, lengths);
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Level 12 block must suppress partial execution.");
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.zoneTraces[0]?.trace.mix).toBeNull();
    expect(result.zoneTraces[0]?.trace.outcome.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.zoneTraces[1]?.trace.mix?.totalColourGrams).toBe(60);
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
  });

  it("does not let a valid dye zone rescue a blocked independent 0/0 service", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "FANTASY_PASTEL",
      lengthsTargetLevel: "7", lengthsTargetReflection: "NATURAL",
    }, zone({ weight: 30 }), zone({ weight: 60, serviceType: "FANTASY_PASTEL" }));
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("A blocked 5 Vol service must suppress partial execution.");
    expect(result.zoneTraces[0]?.trace.mix?.totalColourGrams).toBe(30);
    expect(result.zoneTraces[1]?.trace.mix).toBeNull();
    expect(result.zoneTraces[1]?.trace.outcome.reasonCode).toBe("UNAVAILABLE_OXIDANT_VOLUME");
    expect(result.totalDyeGrams).toBeNull();
  });

  it("preserves the valid sibling trace when a corrector ceiling blocks one zone", () => {
    const roots = zone({
      hairHistory: "NATURAL", currentShadeCode: "4", greyPercentage: 0,
      weight: 60, porosity: "NORMAL",
    });
    const lengths = zone({
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
      greyPercentage: 0, weight: 30, porosity: "NORMAL",
    });
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6", targetReflection: "/7", correctorReinforcement: "STRONG",
      lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, roots, lengths);
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Corrector ceiling must block the full job.");
    expect(result.blockedZones.some((item) => item.zone === "الجذور" && item.status === "NEEDS_CORRECTOR_ASSESSMENT")).toBe(true);
    expect(result.zoneTraces.find((item) => item.zone === "الجذور")?.trace.mix).toBeNull();
    expect(result.zoneTraces.find((item) => item.zone === "الجذور")?.trace.outcome.reasonCode).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(result.zoneTraces.find((item) => item.zone === "الأطوال")?.trace.mix?.totalColourGrams).toBe(30);
    expect(result.totalDyeGrams).toBeNull();
  });


  it("traces the exact target-level-six corrector ceiling conflict without an executable partial mix", () => {
    const anticipated = anticipatedCorrectorDose({
      targetLevel: 6, targetReflection: "/7", weight: 60,
      highPorosity: false, dryOrSlightlyDamaged: false,
    });
    const strongViolet = intensifyCorrectorDose({
      targetLevel: 6, strength: "STRONG", weight: 60,
      highPorosity: false, dryOrSlightlyDamaged: false, code: "VIOLET",
    });
    expect(anticipated?.components.map((item) => [item.code, item.finalGrams])).toEqual([["BLUE", 4.8]]);
    expect(strongViolet?.components.map((item) => [item.code, item.finalGrams])).toEqual([["VIOLET", 3]]);

    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6", targetReflection: "/7", correctorReinforcement: "STRONG",
      lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, zone({ currentShadeCode: "4", weight: 60, porosity: "NORMAL", correctorReinforcement: "STRONG" }),
       zone({ serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
         weight: 30, greyPercentage: null }));
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("The 7.8g combined corrector amount must be blocked.");
    const blockedRoots = result.zoneTraces.find((item) => item.zone === "الجذور");
    expect(blockedRoots?.trace.outcome.reasonCode).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(blockedRoots?.trace.mix).toBeNull();
    expect(blockedRoots?.trace.chemicalRules).toContainEqual({
      rule: "CORRECTOR_TOTAL_CEILING",
      detail: "BLUE 4.8g + VIOLET 3g = 7.8g; ceiling 6g",
    });
    expect(result.blockedZones.some((item) => item.zone === "الجذور" &&
      item.explanation.some((message) => message.includes("مجموع المصححات سيتجاوز 6غ")))).toBe(true);
    expect(result.zoneTraces.find((item) => item.zone === "الأطوال")?.trace.mix?.totalColourGrams).toBe(30);
    expect(result.totalDyeGrams).toBeNull();
  });

  it("records blocked removal separately from a valid dye zone without exposing a partial plan", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "ZERO_ZERO_COLOUR_REMOVAL",
    }, zone({ weight: 30 }), zone({
      serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "5/3", weight: 60, strandTestAccepted: false,
      zeroZeroRemovalStrength: "LIGHT",
    }));
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Removal must be blocked pending strand test.");
    expect(result.zoneTraces.find((item) => item.zone === "الجذور")?.trace.mix?.totalColourGrams).toBe(30);
    expect(result.zoneTraces.find((item) => item.zone === "الأطوال")?.trace.mix).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
  });


  it("distinguishes unknown grey percentage from an explicitly entered zero", () => {
    const unknown = deriveEmployeeInputZones(
      { targetLevel: "6", targetReflection: "NATURAL" },
      zone({ greyPercentage: null, weight: 30 }),
      zone({ greyPercentage: 0, weight: 30 }),
    );
    expect(unknown.executionReady).toBe(false);
    if (unknown.executionReady) throw new Error("Unknown grey must block the full mixed job.");
    expect(unknown.zoneTraces.find((item) => item.zone === "الجذور")?.trace.inputs.greyPercentage).toBeNull();
    expect(unknown.zoneTraces.find((item) => item.zone === "الجذور")?.trace.mix).toBeNull();
    expect(unknown.zoneTraces.find((item) => item.zone === "الأطوال")?.trace.inputs.greyPercentage).toBe(0);
    expect(unknown.zoneTraces.find((item) => item.zone === "الأطوال")?.trace.mix?.totalColourGrams).toBe(30);
    expect(unknown.totalDyeGrams).toBeNull();

    const explicitZero = deriveEmployeeInputZones(
      { targetLevel: "6", targetReflection: "NATURAL" },
      zone({ greyPercentage: 0, weight: 30 }),
      zone({ greyPercentage: 0, weight: 30 }),
    );
    expect(explicitZero.executionReady).toBe(true);
    if (!explicitZero.executionReady) throw new Error("Explicit zero grey is a valid diagnosed value.");
    expect(explicitZero.zoneTraces.every((item) => item.trace.inputs.greyPercentage === 0)).toBe(true);
    expect(explicitZero.roots.trace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(explicitZero.lengths.trace?.timer?.startEvent).toBe("DYE_APPLIED");
  });


  it("traces a valid Level 12 formula with exact components, 40 Vol, ratio and timing", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "7/3", targetLevel: "12",
      targetReflection: "/17", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect([result.oxidantVolume, result.oxidantGrams, result.mixingRatio,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([40, 120, "1:2", 45, 60, 45]);
    expect(result.trace?.mix?.totalColourGrams).toBe(60);
    expect(result.trace?.mix?.oxidantGrams).toBe(120);
    expect(result.trace?.timer).toEqual({ durationMinutes: 60, checkpointMinutes: 45, startEvent: "DYE_APPLIED" });
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("traces standalone 0/0 removal with strand-test acceptance and no dye mix", () => {
    const result = deriveEmployeeInput({
      serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "6", targetLevel: "12", targetReflection: "12/17",
      greyPercentage: 20, porosity: "NORMAL", hairCondition: "HEALTHY",
      zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true,
    }, 40);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["0/0", 40]]);
    expect([result.oxidantVolume, result.oxidantGrams, result.mixingRatio,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([20, 80, "1:2", 15, 25, 15]);
    expect(result.trace?.inputs.strandTestAccepted).toBe(true);
    expect(result.trace?.inputs.zeroZeroRemovalStrength).toBe("LIGHT");
    expect(result.trace?.mix?.totalColourGrams).toBe(40);
    expect(result.trace?.timer?.startEvent).toBe("DYE_APPLIED");
  });

  it("traces tone-on-tone strands numerically without treating the 0/0 component as a dye service", () => {
    const result = deriveEmployeeInput({
      serviceType: "TONE_ON_TONE_STRANDS", hairHistory: "NATURAL", currentShadeCode: "6",
      targetLevel: "SOFT", targetReflection: "6/5", greyPercentage: 0,
      porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6/5", 30], ["0/0", 30]]);
    expect([result.oxidantVolume, result.oxidantGrams, result.mixingRatio,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([10, 60, "1:1", 20, 30, 20]);
    expect(result.trace?.serviceType).toBe("TONE_ON_TONE_STRANDS");
    expect(result.trace?.mix?.components).toEqual([{ code: "6/5", grams: 30 }, { code: "0/0", grams: 30 }]);
    expect(result.trace?.mix?.totalColourGrams).toBe(60);
  });

  it("traces assessment and repigmentation barriers without executable mix, oxygen or timer", () => {
    const assessment = deriveEmployeeInput({
      serviceType: "TONER", hairHistory: "NATURAL", currentShadeCode: "9/3",
      targetLevel: "10", targetReflection: "/18", greyPercentage: 0,
      porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(assessment.status).toBe("NEEDS_TONER_ASSESSMENT");
    expect(assessment.trace?.outcome.reasonCode).toBe("NEEDS_TONER_ASSESSMENT");
    expect(assessment.trace?.mix).toBeNull();
    expect(assessment.trace?.timer).toBeNull();
    expect(assessment.formula).toBeNull();
    expect(assessment.oxidantGrams).toBeNull();

    const repigmentation = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9", targetLevel: "6",
      targetReflection: "NATURAL", greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE",
      porosity: "NORMAL", unwantedReflection: "NONE", correctorReinforcement: "STRONG",
      zeroZeroUse: "LIGHT_DILUTION", longHairDilution: true,
    }, 60);
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.trace?.outcome.reasonCode).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.trace?.mix).toBeNull();
    expect(repigmentation.trace?.timer).toBeNull();
    expect(repigmentation.formula).toBeNull();
  });

  it("aggregates equal Vol for preparation while preserving independent vessels and mix ratios", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6", targetReflection: "NATURAL", lengthsServiceType: "TONER",
      lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, zone({ currentShadeCode: "6/3", greyPercentage: 0, weight: 30 }),
       zone({ serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3",
         greyPercentage: null, weight: 30, porosity: "NORMAL" }));
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected both equal-Vol zones to be eligible.");
    expect(result.roots.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.oxidantTotals).toEqual([{ volume: 10, grams: 60 }]);
    expect(result.roots.trace?.mix?.vesselKey).toBe("الجذور:DYE");
    expect(result.lengths.trace?.mix?.vesselKey).toBe("الأطوال:TONER");
    expect(result.roots.trace?.mix?.mixingRatio).toBe("1:1");
    expect(result.lengths.trace?.mix?.mixingRatio).toBe("1:1");
    expect(result.roots.trace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(result.lengths.trace?.timer?.startEvent).toBe("DYE_APPLIED");
  });

  it("keeps removal and dye in separate zones with independent oxygen groups and timers", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6.5", targetReflection: "/85",
      lengthsServiceType: "ZERO_ZERO_COLOUR_REMOVAL",
      lengthsTargetLevel: "12", lengthsTargetReflection: "/17",
    }, zone({ currentShadeCode: "5/3", greyPercentage: 0, weight: 30 }),
       zone({ serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
         currentShadeCode: "6", greyPercentage: 20, weight: 40,
         zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true }));
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected independent dye and removal zones.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["6/85", 15], ["7/85", 15]]);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["0/0", 40]]);
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.lengths.oxidantVolume).toBe(20);
    expect(result.oxidantTotals).toEqual([{ volume: 20, grams: 110 }]);
    expect(result.roots.trace?.mix?.vesselKey).toBe("الجذور:DYE");
    expect(result.lengths.trace?.mix?.vesselKey).toBe("الأطوال:ZERO_ZERO_COLOUR_REMOVAL");
    expect(result.roots.trace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(result.lengths.trace?.timer?.startEvent).toBe("DYE_APPLIED");
  });

  it("is invariant to swapping two same-service zone inputs while preserving each weight-scaled mix", () => {
    const first = deriveEmployeeInputZones(
      { targetLevel: "6.5", targetReflection: "/85" },
      zone({ currentShadeCode: "5/3", greyPercentage: 0, weight: 30 }),
      zone({ currentShadeCode: "5/3", greyPercentage: 0, weight: 60 }),
    );
    const reversed = deriveEmployeeInputZones(
      { targetLevel: "6.5", targetReflection: "/85" },
      zone({ currentShadeCode: "5/3", greyPercentage: 0, weight: 60 }),
      zone({ currentShadeCode: "5/3", greyPercentage: 0, weight: 30 }),
    );
    expect(first.executionReady).toBe(true);
    expect(reversed.executionReady).toBe(true);
    if (!first.executionReady || !reversed.executionReady) throw new Error("Both orders must remain executable.");
    const comparableZone = (value: typeof first.roots) => ({
      status: value.status,
      blockingReason: value.blockingReason ?? null,
      components: value.formula?.map((part) => ({ code: part.code, grams: part.grams })) ?? null,
      colourTotal: value.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0) ?? null,
      oxidant: {
        volume: value.oxidantVolume, grams: value.oxidantGrams, ratio: value.mixingRatio,
        group: value.trace?.mix?.oxygenGroupKey,
      },
      vesselService: value.trace?.serviceType,
      timing: {
        minimum: value.processingTimeMin, maximum: value.processingTimeMax,
        checkpoint: value.processingCheckpointMinutes,
        timer: value.trace?.timer,
      },
      usedInputs: value.trace?.inputs,
      ignoredInputs: value.trace?.ignoredInputs,
      chemicalRules: value.trace?.chemicalRules,
    });
    expect(comparableZone(first.roots)).toEqual(comparableZone(reversed.lengths));
    expect(comparableZone(first.lengths)).toEqual(comparableZone(reversed.roots));
    expect(first.roots.trace?.mix?.vesselKey).toBe("الجذور:DYE");
    expect(first.lengths.trace?.mix?.vesselKey).toBe("الأطوال:DYE");
    expect(reversed.roots.trace?.mix?.vesselKey).toBe("الجذور:DYE");
    expect(reversed.lengths.trace?.mix?.vesselKey).toBe("الأطوال:DYE");
  });

  it("keeps trace out of the employee-facing view source", () => {
    const files = [
      "src/app/EmployeeInputFields.tsx",
      "src/app/EmployeeInputView.tsx",
    ];
    for (const path of files) {
      const source = readFileSync(path, "utf8");
      expect(source).not.toMatch(/\.trace\b|chemicalRules|schemaVersion|reasonCode|DYE_APPLIED/);
    }
    const view = readFileSync("src/app/EmployeeInputView.tsx", "utf8");
    expect(view).toContain("تم وضع الصبغة");
  });

  it("blocks Level 12 specifically while retaining a healthy ordinary sibling trace", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "6", targetReflection: "NATURAL",
      lengthsTargetLevel: "12", lengthsTargetReflection: "/17",
    }, zone({ currentShadeCode: "5/3", greyPercentage: 0, hairCondition: "HEALTHY",
      porosity: "NORMAL", weight: 30 }),
       zone({ currentShadeCode: "7/3", greyPercentage: 0, hairCondition: "HEALTHY",
         porosity: "HIGH", weight: 60 }));
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Level 12 eligibility must block mixed execution.");
    const rootsTrace = result.zoneTraces.find((item) => item.zone === "الجذور")?.trace;
    const lengthsTrace = result.zoneTraces.find((item) => item.zone === "الأطوال")?.trace;
    expect(rootsTrace?.outcome.status).toBe("DIRECT_MATCH");
    expect(rootsTrace?.mix?.totalColourGrams).toBe(30);
    expect(rootsTrace?.mix?.oxidantGrams).toBe(30);
    expect(rootsTrace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(lengthsTrace?.serviceType).toBe("LEVEL_12");
    expect(lengthsTrace?.outcome.status).toBe("NEEDS_HIGH_LIFT_ASSESSMENT");
    expect(lengthsTrace?.outcome.reasonCode).toBe("NEEDS_HIGH_LIFT_ASSESSMENT");
    expect(lengthsTrace?.mix).toBeNull();
    expect(lengthsTrace?.timer).toBeNull();
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.blockedZones.some((item) => item.zone === "الأطوال" &&
      item.explanation.some((message) => message.includes("المسامية العالية محجوبة")))).toBe(true);
  });

  it("blocks independent Clear Gloss for unavailable 5 Vol without a partial executable plan", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "7", targetReflection: "NATURAL",
      lengthsServiceType: "CLEAR_GLOSS", lengthsTargetLevel: "7", lengthsTargetReflection: "NATURAL",
    }, zone({ currentShadeCode: "6/3", greyPercentage: 0, weight: 30 }),
       zone({ serviceType: "CLEAR_GLOSS", currentShadeCode: "6/3", greyPercentage: 0, weight: 40 }));
    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Clear Gloss must remain blocked while 5 Vol is unavailable.");
    const valid = result.zoneTraces.find((item) => item.zone === "الجذور")?.trace;
    const blocked = result.zoneTraces.find((item) => item.zone === "الأطوال")?.trace;
    expect(valid?.mix?.totalColourGrams).toBe(30);
    expect(valid?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(blocked?.serviceType).toBe("CLEAR_GLOSS");
    expect(blocked?.outcome.reasonCode).toBe("UNAVAILABLE_OXIDANT_VOLUME");
    expect(blocked?.mix).toBeNull();
    expect(blocked?.timer).toBeNull();
    expect(blocked?.decisions.find((item) => item.key === "oxygenVolume")?.value).toBeNull();
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.blockedZones.find((item) => item.zone === "الأطوال")?.explanation.join(" "))
      .toContain("أكسجين 5");
  });

  it("aggregates different Vol into separate numeric oxygen totals and independent vessels", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE",
      targetLevel: "7", targetReflection: "NATURAL",
      lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, zone({ hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0,
      weight: 60, porosity: "NORMAL" }),
       zone({ serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED",
         currentShadeCode: "9/3", greyPercentage: null, weight: 30, porosity: "NORMAL" }));
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Both valid different-Vol zones must be executable.");
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.roots.oxidantGrams).toBe(60);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantGrams).toBe(30);
    expect(result.oxidantTotals).toEqual([
      { volume: 20, grams: 60 },
      { volume: 10, grams: 30 },
    ]);
    expect(result.roots.trace?.mix?.oxygenGroupKey).toBe("VOL_20");
    expect(result.lengths.trace?.mix?.oxygenGroupKey).toBe("VOL_10");
    expect(result.roots.trace?.mix?.vesselKey).toBe("الجذور:DYE");
    expect(result.lengths.trace?.mix?.vesselKey).toBe("الأطوال:TONER");
    expect(result.roots.trace?.mix?.mixingRatio).toBe("1:1");
    expect(result.lengths.trace?.mix?.mixingRatio).toBe("1:1");
    expect(result.roots.trace?.timer).toEqual({
      durationMinutes: 40, checkpointMinutes: 35, startEvent: "DYE_APPLIED",
    });
    expect(result.lengths.trace?.timer).toEqual({
      durationMinutes: 20, checkpointMinutes: 10, startEvent: "DYE_APPLIED",
    });
  });

  it("keeps Fantasy Pastel independently contained by the exact unavailable 5 Vol gate", () => {
    const result = deriveEmployeeInput({
      serviceType: "FANTASY_PASTEL", hairHistory: "PREVIOUSLY_LIGHTENED",
      currentShadeCode: "10", targetLevel: "FANTASY", targetReflection: "6/5",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(result.trace?.serviceType).toBe("FANTASY_PASTEL");
    expect(result.trace?.outcome.reasonCode).toBe("UNAVAILABLE_OXIDANT_VOLUME");
    expect(result.trace?.decisions.find((item) => item.key === "oxygenVolume")?.value).toBeNull();
    expect(result.trace?.mix).toBeNull();
    expect(result.trace?.timer).toBeNull();
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps repigmentation conflicts with grey, 0/0 dilution, and corrector at assessment only", () => {
    const cases = [
      { name: "grey", values: { greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE" as const } },
      { name: "0/0 dilution", values: { greyPercentage: 0, zeroZeroUse: "LIGHT_DILUTION" as const, longHairDilution: true } },
      { name: "corrector", values: { greyPercentage: 0, unwantedReflection: "NONE" as const, correctorReinforcement: "STRONG" as const } },
    ];
    for (const scenario of cases) {
      const result = deriveEmployeeInput({ serviceType: "DYE",
        hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9", targetLevel: "6",
        targetReflection: "NATURAL", porosity: "NORMAL",
        hairCondition: "HEALTHY", ...scenario.values,
      }, 60);
      expect(result.status, scenario.name).toBe("NEEDS REPIGMENTATION ASSESSMENT");
      expect(result.trace?.decisions.find((item) => item.key === "repigmentation")?.value, scenario.name).toBe("ASSESSMENT_REQUIRED");
      expect(result.trace?.outcome.reasonCode, scenario.name).toBe("NEEDS REPIGMENTATION ASSESSMENT");
      expect(result.trace?.mix, scenario.name).toBeNull();
      expect(result.trace?.timer, scenario.name).toBeNull();
      expect(result.formula, scenario.name).toBeNull();
      expect(result.oxidantGrams, scenario.name).toBeNull();
      expect(result.oxidantVolume, scenario.name).toBeNull();
      expect(result.processingTimeMin, scenario.name).toBeNull();
      expect(result.approvedForFormulaExecution, scenario.name).toBe(false);
    }
  });

  it("serializes direct trace deterministically without personal identifiers or formula-execution approval", () => {
    const first = deriveEmployeeInput(dye, 60);
    const second = deriveEmployeeInput(dye, 60);
    const serialized = JSON.stringify(first.trace);
    expect(serialized).toBe(JSON.stringify(second.trace));
    expect(JSON.parse(serialized)).toEqual(first.trace);
    expect(serialized).not.toMatch(/email|phone|customerId|clientId|userId|personalIdentifier/i);
    expect(first.approvedForFormulaExecution).toBe(false);
  });

  it("blocks same-zone dye after colour removal until strand testing and a fresh diagnosis are recorded", () => {
    const removal = deriveEmployeeInput({
      ...dye, serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "5/3", targetLevel: "REMOVAL", targetReflection: "0/0",
      zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true,
    }, 40);
    expect(removal.formula).not.toBeNull();
    expect(removal.approvedForFormulaExecution).toBe(false);

    const pending = deriveEmployeeInput({ serviceType: "DYE",
      ...dye, hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "5/3",
      targetLevel: "8", targetReflection: "/85", unwantedReflection: "NONE",
      colourRemovalAssessmentPending: true,
    }, 60);
    expect(pending.status).toBe("NEEDS_POST_REMOVAL_ASSESSMENT");
    expect(pending.blockingReason).toBe("COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED");
    expect(pending.explanation.join(" ")).toContain("أعيدي تشخيص المستوى والحالة");
    expect(pending.trace?.outcome.reasonCode).toBe("COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED");
    expect(pending.trace?.mix).toBeNull();
    expect(pending.trace?.timer).toBeNull();
    expect(pending.formula).toBeNull();
    expect(pending.oxidantGrams).toBeNull();
    expect(pending.approvedForFormulaExecution).toBe(false);

    const reassessed = deriveEmployeeInput({ serviceType: "DYE",
      ...dye, hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44",
      targetLevel: "7", targetReflection: "NATURAL", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
      colourRemovalAssessmentPending: false,
    }, 60);
    expect(reassessed.formula).not.toBeNull();
    expect(reassessed.trace?.inputs.currentShadeCode).toBe("7/44");
    expect(reassessed.trace?.inputs.naturalLevel).toBe(7);
    expect(reassessed.trace?.mix?.oxidantVolume).toBe(10);
    expect(reassessed.approvedForFormulaExecution).toBe(false);
  });
});
