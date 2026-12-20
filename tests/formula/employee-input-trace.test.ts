import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deriveEmployeeInput, deriveEmployeeInputZones, type EmployeeInputValues, type EmployeeInputZoneValues } from "../../src/app/employee-input-model.js";

const dye: EmployeeInputValues = {
  hairHistory: "NATURAL", currentShadeCode: "5/3", targetLevel: "6.5", targetReflection: "NATURAL",
  greyPercentage: 0, porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING",
};

const zone = (overrides: Partial<EmployeeInputZoneValues> = {}): EmployeeInputZoneValues => ({
  hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0, porosity: "NORMAL",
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
    expect(first.trace?.timer?.startEvent).toBe("DYE_APPLIED");
    expect(first.trace?.chemicalRules.length).toBeGreaterThan(0);
    expect(first.approvedForFormulaExecution).toBe(false);
  });

  it("retains a reasoned trace for blocked formulas without executable mix or timer", () => {
    const blocked = deriveEmployeeInput({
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
    const result = deriveEmployeeInputZones({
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
    const result = deriveEmployeeInputZones({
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
    const result = deriveEmployeeInputZones({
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
    const result = deriveEmployeeInputZones({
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

  it("records blocked removal separately from a valid dye zone without exposing a partial plan", () => {
    const result = deriveEmployeeInputZones({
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

  it("keeps trace out of the employee-facing view source", () => {
    const files = [
      "src/app/EmployeeInputFields.tsx",
      "src/app/EmployeeInputView.tsx",
    ];
    for (const path of files) {
      const source = readFileSync(path, "utf8");
      expect(source).not.toMatch(/\.trace\b|chemicalRules|schemaVersion|reasonCode/);
    }
  });
});
