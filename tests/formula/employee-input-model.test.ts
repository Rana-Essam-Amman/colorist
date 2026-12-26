import { describe, expect, it } from "vitest";
import { deriveEmployeeInput, deriveEmployeeInputZones, type EmployeeHairCondition, type EmployeeInputValues, type EmployeeInputZoneValues } from "../../src/app/employee-input-model.js";
import { presentEmployeeInputResult } from "../../src/app/employee-input-result.js";
import { deriveChemicalBrain, type HairPorosity } from "../../src/domain/formula/chemical-brain.js";
import { currentShadeOptions, targetLevelOptions, wholeTargetLevelOptions, targetReflectionOptions, targetReflectionOptionsForLevel, tonerTargetOptions, fantasyPastelShadeOptions, toneOnToneShadeOptionsForCurrentCode } from "../../src/app/employee-input-catalog.js";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { createIdleProcessingTimer } from "../../src/domain/timer/processing-timer.js";
import { anticipatedCorrectorDose } from "../../src/domain/formula/corrector-policy.js";

const withoutTrace = <T extends { trace?: unknown }>(value: T): Omit<T, "trace"> => {
  const { trace: _trace, ...publicResult } = value;
  void _trace;
  return publicResult;
};

const base: EmployeeInputValues = {
  serviceType: "DYE",
  hairHistory: "NATURAL",
  currentShadeCode: "5/3",
  targetLevel: "6.5",
  targetReflection: "NATURAL",
  greyPercentage: 0,
  porosity: "NORMAL",
  greyCoverageStrategy: "GREY_BLENDING",
} satisfies EmployeeInputValues;

function expectWeightConservation(
  result: ReturnType<typeof deriveEmployeeInput>,
  totalWeight: number,
): void {
  const components = result.formula ?? [];
  expect(components.length).toBeGreaterThan(0);
  expect(components.reduce((sum, part) => sum + part.fraction.numerator / part.fraction.denominator, 0)).toBeCloseTo(1, 8);
  expect(components.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBeCloseTo(totalWeight, 8);
}

describe("employee input DYE developer decision integration", () => {
  it("keeps confirmed developer grams null and execution disabled for formula, assessment and blocked outcomes", () => {
    const formula = deriveEmployeeInput({ ...base, currentShadeCode: "5/3", targetLevel: "5", targetReflection: "NATURAL" }, 60);
    const assessment = deriveEmployeeInput({
      serviceType: "DYE", hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "5/3", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 0, porosity: "NORMAL",
    }, 60);
    const blocked = deriveEmployeeInput({ ...base, serviceType: undefined }, 60);

    for (const result of [formula, assessment, blocked]) {
      expect(result.trace?.chemicalRules.some((entry) =>
        entry.rule === "DEVELOPER_GRAMS_CONFIRMED" && entry.detail === "null"
      )).toBe(true);
      expect(result.approvedForFormulaExecution).toBe(false);
    }
    expect(formula.formula).not.toBeNull();
    expect(assessment.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(blocked.status).toBe("BLOCKED - NO VALID DERIVATION");
  });
  it("uses the pure DYE adapter for employee volume, timing and checkpoint", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "5/3", targetLevel: "5", targetReflection: "NATURAL" }, 60);
    expect(result.oxidantVolume).toBe(10);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_RATIO" && entry.detail === "1")).toBe(true);
    expect(result.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_GRAMS_CONFIRMED" && entry.detail === "null")).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.trace?.decisions.some((entry) => entry.key === "DEVELOPER_RATIO" && entry.value === "1")).toBe(true);
    expect(result.trace?.decisions.some((entry) => entry.key === "DYE_DEVELOPER_STATUS" && entry.value === "selected")).toBe(true);
    expect(result.trace?.decisions.some((entry) => entry.key === "DYE_DEVELOPER_PROVISIONAL" && entry.value === "true")).toBe(true);
  });

  it("blocks a missing employee serviceType instead of defaulting to DYE", () => {
    const result = deriveEmployeeInput({ ...base, serviceType: undefined }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.trace?.chemicalRules.some((entry) => entry.rule === "SERVICE_TYPE_REQUIRED")).toBe(true);
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("uses the pure policy reason when previously colored hair would be lifted", () => {
    const result = deriveEmployeeInput({
      serviceType: "DYE", hairHistory: "PREVIOUSLY_COLORED",
      currentShadeCode: "5/3", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 0, porosity: "NORMAL",
    }, 60);
    expect(result.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.trace?.chemicalRules.some((entry) =>
      entry.rule === "DYE_DEVELOPER_REASON" && entry.detail === "PREVIOUS_COLOR_CANNOT_BE_LIFTED"
    )).toBe(true);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("blocks missing hairHistory and positive grey without a strategy with exact policy reasons", () => {
    const missingHistory = deriveEmployeeInput({ ...base, hairHistory: "" }, 60);
    expect(missingHistory.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(missingHistory.trace?.chemicalRules.some((entry) => entry.rule === "HISTORY_REQUIRED")).toBe(true);
    expect(missingHistory.oxidantVolume).toBeNull();

    const missingGreyStrategy = deriveEmployeeInput({ ...base, greyPercentage: 30, greyCoverageStrategy: undefined }, 60);
    expect(missingGreyStrategy.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(missingGreyStrategy.trace?.chemicalRules.some((entry) => entry.rule === "GREY_STRATEGY_REQUIRED")).toBe(true);
    expect(missingGreyStrategy.processingTimeMin).toBeNull();
  });

  it("transfers provisional developer grams 1:1 and keeps confirmed grams null", () => {
    const withGrams = deriveEmployeeInput({ ...base, currentShadeCode: "5/3", targetLevel: "5", targetReflection: "NATURAL" }, 60);
    expect(withGrams.oxidantGrams).toBe(60);
    expect(withGrams.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_GRAMS_PROVISIONAL" && entry.detail === "60")).toBe(true);
    expect(withGrams.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_GRAMS_CONFIRMED" && entry.detail === "null")).toBe(true);
    expect(withGrams.approvedForFormulaExecution).toBe(false);

    const ratioOnly = deriveEmployeeInput({ ...base, currentShadeCode: "5/3", targetLevel: "5", targetReflection: "NATURAL" }, null);
    expect(ratioOnly.oxidantVolume).toBe(10);
    expect(ratioOnly.oxidantGrams).toBeNull();
    expect(ratioOnly.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_RATIO" && entry.detail === "1")).toBe(true);
    expect(ratioOnly.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_GRAMS_PROVISIONAL" && entry.detail === "NONE")).toBe(true);
    expect(ratioOnly.trace?.chemicalRules.some((entry) => entry.rule === "DEVELOPER_GRAMS_CONFIRMED" && entry.detail === "null")).toBe(true);
    expect(ratioOnly.approvedForFormulaExecution).toBe(false);
  });

  it("blocks a missing zone serviceType rather than assuming DYE", () => {
    const zone: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0,
      porosity: "NORMAL", weight: 30,
    };
    const result = deriveEmployeeInputZones({ targetLevel: "6.5", targetReflection: "/85" }, zone, zone);
    expect(result.executionReady).toBe(false);
    expect(result.blockedZones.length).toBeGreaterThan(0);
    expect(result.blockedZones.every((item) => item.explanation.some((line) => line.includes("SERVICE_TYPE_REQUIRED")))).toBe(true);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
  });
});

describe("employee input presentation adapter", () => {
  it("keeps the existing acceptance result unchanged for HEALTHY and for an omitted condition", () => {
    const healthy = deriveEmployeeInput({ ...base, hairCondition: "HEALTHY" }, 60);
    const omitted = deriveEmployeeInput(base, 60);
    expect(omitted).toEqual(healthy);
    expect(healthy.formula?.map((part) => [part.code, part.grams])).toEqual([["6", 30], ["7", 30]]);
    expect(healthy.approvedForFormulaExecution).toBe(false);
  });

  it("blocks elastic or breaking hair before every formula and execution field", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "7/3", targetLevel: "6.5", targetReflection: "/85", hairCondition: "ELASTIC_OR_BREAKING" }, 60);
    expect(result.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.explanation).toEqual(["وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة."]);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("blocks clearly damaged hair on every lift, including a one-level lift", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "6/3", targetLevel: "7", targetReflection: "/85", hairCondition: "CLEARLY_DAMAGED" }, 60);
    expect(result.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  const damagedConditions: EmployeeHairCondition[] = ["CLEARLY_DAMAGED", "DRY_OR_SLIGHTLY_DAMAGED"];
  for (const hairCondition of damagedConditions) {
    it(`advances stubborn-grey checkpoint to the minimum for damaged condition ${hairCondition} without changing mix or oxidant`, () => {
      const result = deriveEmployeeInput({ ...base, currentShadeCode: "7/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 50, stubbornGrey: true, greyCoverageStrategy: "GREY_BLENDING", hairCondition }, 30);
      expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6/85", 11.25], ["6", 3.75], ["7/85", 11.25], ["7", 3.75]]);
      const withoutStubbornGrey = deriveEmployeeInput({ ...base, currentShadeCode: "7/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 50, stubbornGrey: false, greyCoverageStrategy: "GREY_BLENDING", hairCondition }, 30);
      expect(result.formula).toEqual(withoutStubbornGrey.formula);
      expect(result.oxidantVolume).toBe(20);
      expect(result.oxidantGrams).toBe(30);
      expect(result.processingTimeMin).toBe(35);
      expect(result.processingTimeMax).toBe(40);
      expect(result.processingCheckpointMinutes).toBe(35);
      expect(result.conditionWarning).toBeTruthy();
      expect(result.approvedForFormulaExecution).toBe(false);
    });
  }

  it("keeps the 30 Vol three-level lift and halves its corrector for dry or slightly damaged hair", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "4/3", targetLevel: "7", targetReflection: "/85", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7/85", 58.2], ["BLUE", 1.8]]);
    expect(result.oxidantVolume).toBe(30);
    expect(result.processingTimeMin).toBe(40);
    expect(result.processingTimeMax).toBe(45);
    expect(result.processingCheckpointMinutes).toBe(40);
    expect(result.conditionWarning).toBeTruthy();
  });

  it("allows clearly damaged previously lightened hair to deposit darker without changing the existing formula or oxidant", () => {
    const result = deriveEmployeeInput({ ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "8", targetReflection: "/3", hairCondition: "CLEARLY_DAMAGED" }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["8/3", 60]]);
    expect(result.oxidantVolume).toBe(10);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.conditionWarning).toBeTruthy();
  });

  it("stops both zones and hides all execution details when either zone is elastic or breaking", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", weight: 30, stubbornGrey: false, hairCondition: "HEALTHY" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "ELASTIC_OR_BREAKING" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, roots, lengths);
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones).toMatchObject([{ zone: "الأطوال", status: "NEEDS_CONDITION_ASSESSMENT", explanation: ["وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة."] }]);
  });

  it("uses condition-adjusted checkpoints to stagger damaged stubborn-grey roots before healthy lengths", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", weight: 30, stubbornGrey: true, hairCondition: "CLEARLY_DAMAGED" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected both zones to be executable.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["6/85", 11.25], ["6", 3.75], ["7/85", 11.25], ["7", 3.75]]);
    const ordinaryRoots = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, { ...roots, stubbornGrey: false }, lengths);
    expect(ordinaryRoots.executionReady).toBe(true);
    if (!ordinaryRoots.executionReady) throw new Error("Expected the comparison roots to remain eligible.");
    expect(result.roots.formula).toEqual(ordinaryRoots.roots.formula);
    expect(result.roots.oxidantGrams).toBe(30);
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.roots.processingTimeMin).toBe(35);
    expect(result.roots.processingTimeMax).toBe(40);
    expect(result.roots.processingCheckpointMinutes).toBe(35);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.processingTimeMin).toBe(20);
    expect(result.lengths.processingTimeMax).toBe(20);
    expect(result.lengths.processingCheckpointMinutes).toBe(15);
    expect(result.startOrder).toBe("ROOTS_FIRST");
    expect(result.staggerMinutes).toBe(20);
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");
  });


  it("limits shade selectors to catalog entries and fractional levels to adjacent natural levels", () => {
    const catalogCodes = new Set(catalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code));
    expect(currentShadeOptions.every((option) => catalogCodes.has(option.code))).toBe(true);
    const actualEligibleWholeLevels = [
      ...Array.from({ length: 10 }, (_, index) => String(index + 1))
        .filter((level) => targetReflectionOptionsForLevel(level).length > 0),
      ...(targetReflectionOptionsForLevel("12").length === 6 ? ["12"] : []),
    ];
    expect(wholeTargetLevelOptions).toEqual(actualEligibleWholeLevels);
    expect(wholeTargetLevelOptions).not.toContain("2");
    expect(wholeTargetLevelOptions.every((level) => targetReflectionOptionsForLevel(level).length > 0)).toBe(true);
    for (const level of wholeTargetLevelOptions) expect(targetLevelOptions).toContain(level);
    expect(targetLevelOptions).toEqual([...targetLevelOptions].sort((left, right) => Number(left) - Number(right)));
    expect(targetLevelOptions).toContain("6.5");
    expect(targetLevelOptions).not.toContain("10.25");
    expect(targetLevelOptions).toContain("12");
    expect(targetReflectionOptions.some((option) => option.value === "/85")).toBe(true);
    expect(targetReflectionOptions.some((option) => option.value === "/82")).toBe(false);
    expect(targetReflectionOptionsForLevel("10").some((option) => option.value === "/17")).toBe(true);
    expect(targetReflectionOptionsForLevel("10").some((option) => option.value === "/1")).toBe(false);
    expect(targetReflectionOptionsForLevel("10").some((option) => option.value === "/00")).toBe(true);
    expect(catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === "7/0")).toBe(false);
    expect(catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === "7/00")).toBe(true);
    expect(targetReflectionOptionsForLevel("7").some((option) => option.value === "/0")).toBe(false);
    expect(targetReflectionOptionsForLevel("7").some((option) => option.value === "/00")).toBe(true);
    expect(targetReflectionOptionsForLevel("6.5")).toEqual(targetReflectionOptions);
  });

  it("sets the manual 35-minute timer check at its midpoint", () => {
    const timer = createIdleProcessingTimer(35, 17.5);
    expect(timer.durationSeconds).toBe(2100);
    expect(timer.checkAtElapsedSeconds).toBe(1050);
  });

  it("requires an explicit hair history before any derivation", () => {
    const result = deriveEmployeeInput({ ...base, hairHistory: "" }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.explanation).toContain("اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة.");
  });

  it("blocks lift on previously colored hair before returning formula or oxidant", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3",
      targetLevel: "7.25", targetReflection: "/3",
    }, 60);
    expect(result.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(result.blockingReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.explanation).toContain("الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة.");
  });

  it("derives same-level previously colored hair without invoking the lightening guard", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3",
      targetLevel: "7", targetReflection: "/85", greyPercentage: 30,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7/85", 60]]);
    expect(result.oxidantGrams).toBe(60);
  });

  it("derives a darker target on previously colored hair without triggering repigmentation", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "8/3",
      targetLevel: "7", targetReflection: "/85",
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => part.code)).toEqual(["7/85"]);
  });

  it("blocks lift on previously lightened hair before returning formula or oxidant", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      targetLevel: "10", targetReflection: "/17",
    }, 60);
    expect(result.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(result.blockingReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it("blocks a natural lift above three levels but allows exactly three levels", () => {
    const over = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "NATURAL", currentShadeCode: "3",
      targetLevel: "6.25", targetReflection: "/85",
    }, 60);
    expect(over.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(over.blockingReason).toBe("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
    expect(over.formula).toBeNull();
    expect(over.oxidantGrams).toBeNull();

    const exactlyThree = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "NATURAL", currentShadeCode: "4/3",
      targetLevel: "7", targetReflection: "/85", greyPercentage: 0,
      porosity: "NORMAL",
    }, 60);
    expect(exactlyThree.status).toBe("DIRECT_MATCH");
    expect(exactlyThree.formula?.map((part) => [part.code, part.grams])).toEqual([["7/85", 56.4], ["BLUE", 3.6]]);
    expect(exactlyThree.oxidantGrams).toBe(60);
    expect(exactlyThree.approvedForFormulaExecution).toBe(false);
  });

  it("keeps catalog validation ahead of the hair-history lightening guard", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3",
      targetLevel: "8", targetReflection: "/85",
    }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it("preserves the repigmentation guard for darker previously colored hair", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "9",
      targetLevel: "6", targetReflection: "/85",
    }, 60);
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.blockingReason).toBeUndefined();
    expect(result.formula).toBeNull();
  });


  it("returns assessment only for more-than-two-level darkening on previously lightened hair", () => {
    const result = deriveEmployeeInput({ ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" }, 60);
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT"); expect(result.formula).toBeNull();
    expect(result.repigmentationStep).toBeUndefined(); expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull(); expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull(); expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull(); expect(result.totalProcessingMinutes).toBeUndefined();
    expect(result.approvedForFormulaExecution).toBe(false);
  });  it("keeps direct darker deposit on previously lightened hair outside the repigmentation gate", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      targetLevel: "8", targetReflection: "/3", greyPercentage: 0,
      porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["8/3", 60]]);
    expect(result.repigmentationStep).toBeUndefined();
    expect(result.oxidantVolume).toBe(10);
    expect(result.processingTimeMin).toBe(20);
  });

  it("keeps exactly two levels outside the new repigmentation block and blocks any greater difference", () => {
    const exactlyTwo = deriveEmployeeInput({ ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0, porosity: "NORMAL" }, 60);
    expect(exactlyTwo.status).toBe("DIRECT_MATCH"); expect(exactlyTwo.formula).not.toBeNull();
    expect(exactlyTwo.oxidantVolume).toBe(10); expect(exactlyTwo.processingTimeMin).toBe(20);
    expect(exactlyTwo.repigmentationStep).toBeUndefined();
    for (const targetLevel of ["6.75", "6.5", "6"]) {
      const result = deriveEmployeeInput({ ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel, targetReflection: "/85", greyPercentage: 0, porosity: "NORMAL" }, 60);
      expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT"); expect(result.formula).toBeNull();
      expect(result.repigmentationStep).toBeUndefined(); expect(result.mixingRatio).toBeNull();
      expect(result.oxidantGrams).toBeNull(); expect(result.oxidantVolume).toBeNull();
      expect(result.processingTimeMin).toBeNull(); expect(result.processingTimeMax).toBeNull();
      expect(result.processingCheckpointMinutes).toBeNull();
    }
  });  it("keeps repigmentation blocked when the darkening difference exceeds 3.5 levels", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38",
      targetLevel: "6", targetReflection: "/85", greyPercentage: 0, porosity: "NORMAL",
    }, 60);
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.repigmentationStep).toBeUndefined();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  const ineligibleRepigmentationCases: Array<{
    greyPercentage: number;
    porosity: "NORMAL" | "HIGH";
    hairCondition: EmployeeHairCondition;
    status: "NEEDS REPIGMENTATION ASSESSMENT" | "NEEDS_CONDITION_ASSESSMENT";
  }> = [
    { greyPercentage: 50, porosity: "NORMAL", hairCondition: "HEALTHY", status: "NEEDS REPIGMENTATION ASSESSMENT" },
    { greyPercentage: 0, porosity: "HIGH", hairCondition: "HEALTHY", status: "NEEDS REPIGMENTATION ASSESSMENT" },
    { greyPercentage: 0, porosity: "NORMAL", hairCondition: "CLEARLY_DAMAGED", status: "NEEDS REPIGMENTATION ASSESSMENT" },
  ];
  it.each(ineligibleRepigmentationCases)("blocks ineligible repigmentation inputs without execution details", ({ greyPercentage, porosity, hairCondition, status }) => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      targetLevel: "6.5", targetReflection: "/85", greyPercentage, porosity, hairCondition,
    }, 60);
    expect(result.status).toBe(status);
    expect(result.formula).toBeNull();
    expect(result.repigmentationStep).toBeUndefined();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

    it("keeps the more-than-two-level repigmentation assessment blocked for dry or slightly damaged hair", () => {
    const result = deriveEmployeeInput({ ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 0, porosity: "NORMAL", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT"); expect(result.formula).toBeNull();
    expect(result.repigmentationStep).toBeUndefined(); expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull(); expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull(); expect(result.processingCheckpointMinutes).toBeNull();
  });it("blocks both zones with null plans and totals when repigmentation eligibility fails in either zone", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING",
      porosity: "NORMAL", weight: 30, stubbornGrey: true, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", greyPercentage: 0,
      porosity: "HIGH", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, roots, lengths);
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones).toHaveLength(1);
    expect(result.blockedZones.map((block) => block.status)).toContain("NEEDS REPIGMENTATION ASSESSMENT");
  });

    it("suppresses the entire two-zone plan when one region requires repigmentation assessment", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", weight: 30, stubbornGrey: true, hairCondition: "HEALTHY" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", greyPercentage: 0, porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, roots, lengths);
    expect(result.executionReady).toBe(false); expect(result.roots).toBeNull(); expect(result.lengths).toBeNull();
    expect(result.blockedZones).toHaveLength(1); expect(result.blockedZones[0]?.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.totalDyeGrams).toBeNull(); expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull(); expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull(); expect(result.staggerMinutes).toBeNull(); expect(result.applicationInstruction).toBeNull();
  });it("uses the existing engine result for catalog natural fractions and converts the staff-entered weight", () => {
    const result = deriveEmployeeInput(base, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6", 30], ["7", 30]]);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
  });

  it("passes the selected reflection to the engine and derives the fractional reflective pair", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      currentShadeCode: "7/3",
      targetReflection: "/85",
      greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING",
    }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["6/85", { numerator: 1, denominator: 2 }, 30],
      ["7/85", { numerator: 1, denominator: 2 }, 30],
    ]);
    expectWeightConservation(result, 60);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("uses the existing /00 result for grey only when /00 is selected", () => {
    const result = deriveEmployeeInput({ ...base, greyPercentage: 30, targetReflection: "/00" }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toEqual(["6/00", "7/00"]);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
  });

  it("derives an exact whole-level reflection as one full component with 1:1 oxidant", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "7/3", targetLevel: "7",
      targetReflection: "/85", greyPercentage: 30,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["7/85", { numerator: 1, denominator: 1 }, 60],
    ]);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("applies the existing 71% grey allocation to a whole-level reflection without losing total fractions", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "7/3", targetLevel: "7",
      targetReflection: "/85", greyPercentage: 71,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["7/85", { numerator: 1, denominator: 2 }, 30],
      ["7/00", { numerator: 1, denominator: 2 }, 30],
    ]);
    expectWeightConservation(result, 60);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
  });

  it("supports the catalogued whole-level /00 option without duplicating the natural component", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "7/3", targetLevel: "7",
      targetReflection: "/00", greyPercentage: 30,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["7/00", { numerator: 1, denominator: 1 }, 60],
    ]);
    expectWeightConservation(result, 60);
    expect(result.oxidantGrams).toBe(60);
  });

  it("derives another available whole-level shade such as 9/1 as one full component", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "9/3", targetLevel: "9",
      targetReflection: "/1", greyPercentage: 0,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator, part.grams]))
      .toEqual([["9/1", 1, 1, 60]]);
  });

  it("derives a catalogued level-10 reflection and excludes a missing one", () => {
    const options = targetReflectionOptionsForLevel("10");
    expect(options.some((option) => option.value === "/17")).toBe(true);
    expect(options.some((option) => option.value === "/1")).toBe(false);
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "9/3", targetLevel: "10",
      targetReflection: "/17", greyPercentage: 0,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.fraction.numerator, part.fraction.denominator, part.grams]))
      .toEqual([["10/17", 1, 1, 60]]);
    const unavailable = deriveEmployeeInput({ serviceType: "DYE",
      ...base, targetLevel: "10", targetReflection: "/1",
    }, 60);
    expect(unavailable.status).toBe("NOT IN CATALOG");
    expect(unavailable.formula).toBeNull();
  });

  it.each(["10.25", "10.5", "7.1"])("continues to block invalid or out-of-range target level %s", (targetLevel) => {
    const result = deriveEmployeeInput({ ...base, targetLevel }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps the existing fractional 6.5/85 path unchanged", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "7/3", targetLevel: "6.5",
      targetReflection: "/85", greyPercentage: 30,
    }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => [part.code, part.fraction, part.grams])).toEqual([
      ["6/85", { numerator: 1, denominator: 2 }, 30],
      ["7/85", { numerator: 1, denominator: 2 }, 30],
    ]);
    expectWeightConservation(result, 60);
    expect(result.oxidantGrams).toBe(60);
  });

  it("preserves the repigmentation gate for a whole-level target more than two levels darker", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "9", targetLevel: "6",
      targetReflection: "/85", greyPercentage: 0,
    }, 60);
    expect(result.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it.each([
    {
      greyPercentage: 40,
      expected: [["6/85", 1, 2], ["7/85", 1, 2]],
    },
    {
      greyPercentage: 41,
      expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]],
    },
    {
      greyPercentage: 70,
      expected: [["6/85", 3, 8], ["6", 1, 8], ["7/85", 3, 8], ["7", 1, 8]],
    },
    {
      greyPercentage: 71,
      expected: [["6/85", 1, 4], ["6/00", 1, 4], ["7/85", 1, 4], ["7/00", 1, 4]],
    },
  ])("applies the adopted grey boundaries at $greyPercentage%", ({ greyPercentage, expected }) => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      currentShadeCode: "7/3",
      targetReflection: "/85",
      greyPercentage,
    }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => [
      part.code,
      part.fraction.numerator,
      part.fraction.denominator,
    ])).toEqual(expected);
    expectWeightConservation(result, 60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("preserves Natural /0 target codes when no reflection is selected", () => {
    const result = deriveEmployeeInput({ ...base, greyPercentage: 30 }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toEqual(["6", "7"]);
    expectWeightConservation(result, 60);
  });

  it("passes reflection 81 from the model instead of hardcoding reflection 85", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      targetReflection: "/81",
      greyPercentage: 30,
    }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toEqual(["6/81", "7/81"]);
    expectWeightConservation(result, 60);
  });

  it("accepts same-level natural components as neutral beside the selected reflection", () => {
    const engineResult = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5/85",
      greyPercentage: 41,
      greyCoverageStrategy: "GREY_BLENDING",
      porosity: "NORMAL",
    });
    const result = presentEmployeeInputResult(engineResult, "/85", 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toContain("6");
    expect(result.formula?.map((part) => part.code)).toContain("7");
  });

  it("accepts /00 intense-natural components as neutral beside the selected reflection", () => {
    const engineResult = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5/85",
      greyPercentage: 71,
      greyCoverageStrategy: "GREY_BLENDING",
      porosity: "NORMAL",
    });
    const result = presentEmployeeInputResult(engineResult, "/85", 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toEqual(["6/85", "6/00", "7/85", "7/00"]);
  });

  it("continues to block a different non-neutral reflection in the result layer", () => {
    const engineResult = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5/81",
      greyPercentage: 0,
      porosity: "NORMAL",
    });
    const result = presentEmployeeInputResult(engineResult, "/85", 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("blocks an undefined porosity/grey natural-stacking interaction without inventing a combination", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      targetReflection: "/55",
      greyPercentage: 41,
      greyCoverageStrategy: "GREY_BLENDING",
      porosity: "HIGH",
    }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("blocks an unselected porosity instead of assuming normal", () => {
    const result = deriveEmployeeInput({ ...base, porosity: "UNKNOWN" }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("accepts natural fractional levels with high or low porosity without adjusting the natural mix", () => {
    const porosities: Array<"HIGH" | "LOW"> = ["HIGH", "LOW"];
    for (const porosity of porosities) {
      const result = deriveEmployeeInput({ ...base, porosity }, 60);
      expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
      expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([
        ["6", 30],
        ["7", 30],
      ]);
      expect(result.approvedForFormulaExecution).toBe(false);
    }
  });

  it("returns NOT IN CATALOG when the requested reflection pair is not catalogued", () => {
    const result = deriveEmployeeInput({ ...base, targetReflection: "/82", targetLevel: "6.5" }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
  });


  it("calculates 1:1 oxidant from the entered total dye weight, not rounded component grams", () => {
    const result = deriveEmployeeInput(base, 45);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(45);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBeCloseTo(45, 8);
  });

  it("assigns 1:1 oxidant to mixtures containing intense natural /00 components above 70% grey", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      currentShadeCode: "7/3",
      targetReflection: "/85",
      greyPercentage: 71,
    }, 60);
    expect(result.formula?.map((part) => part.code)).toContain("6/00");
    expect(result.formula?.map((part) => part.code)).toContain("7/00");
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
  });

  it("does not provide oxidant metadata for a blocked result", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base,
      targetReflection: "/55",
      greyPercentage: 41,
      porosity: "HIGH",
    }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it.each(["12/0", "0/0"])("does not provide oxidant metadata when the formula contains excluded code %s", (code) => {
    const engineResult = deriveChemicalBrain({
      currentHairColor: "7/3",
      targetColor: "6.5",
      greyPercentage: 0,
      porosity: "NORMAL",
    });
    const result = presentEmployeeInputResult({
      ...engineResult,
      formula: [{
        code,
        fraction: { numerator: 1, denominator: 1 },
        explanation: "Existing catalog fixture for exclusion coverage.",
      }],
    }, code === "0/0" ? "/0" : "/0", 60);
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it("does not convert to grams until the employee enters a positive total weight", () => {
    const result = deriveEmployeeInput(base, null);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.every((part) => part.grams === null)).toBe(true);
  });

  it("blocks non-positive employee-entered weights", () => {
    const result = deriveEmployeeInput(base, -10);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it.each([
    {
      name: "natural 7/3 to 6.5/85 with 30% grey blending and no escalation factor",
      values: { ...base, currentShadeCode: "7/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING" as const, stubbornGrey: false },
      volume: 10, min: 20, max: 20,
    },
    {
      name: "natural 4/3 to 7/85",
      values: { ...base, currentShadeCode: "4/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0 },
      volume: 30, min: 40, max: 45,
    },
    {
      name: "natural 5/3 to 7/85",
      values: { ...base, currentShadeCode: "5/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0 },
      volume: 20, min: 35, max: 40,
    },
    {
      name: "natural 6/3 to 6.5/85 with no grey",
      values: { ...base, currentShadeCode: "6/3", targetLevel: "6.5", targetReflection: "/85", greyPercentage: 0 },
      volume: 10, min: 20, max: 20,
    },
    {
      name: "natural 6/3 to 7/85 with +1 lift and no escalation factor",
      values: { ...base, currentShadeCode: "6/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0 },
      volume: 10, min: 20, max: 20,
    },
    {
      name: "natural 7/3 to 7/85",
      values: { ...base, currentShadeCode: "7/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0 },
      volume: 10, min: 20, max: 20,
    },
    {
      name: "previously colored 8/3 to 7/85 with no grey",
      values: { ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "8/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 0 } satisfies EmployeeInputValues,
      volume: 10, min: 20, max: 20,
    },
    {
      name: "previously colored 8/3 to 7/85 with 50% grey blending and no escalation factor",
      values: { ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "8/3", targetLevel: "7", targetReflection: "/85", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: false } satisfies EmployeeInputValues,
      volume: 10, min: 20, max: 20,
    },
    {
      name: "previously lightened 9/3 to 8/3",
      values: { ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "8", targetReflection: "/3", greyPercentage: 0 } satisfies EmployeeInputValues,
      volume: 10, min: 20, max: 20,
    },
  ])("selects $volume Vol and $min-$max minutes for $name", ({ values, volume, min, max }) => {
    const result = deriveEmployeeInput(values, 60);
    expect(result.formula).not.toBeNull();
    expect(result.oxidantVolume).toBe(volume);
    expect(result.oxidantGrams).toBe(60);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.processingTimeMin).toBe(min);
    expect(result.processingTimeMax).toBe(max);
    const timer = createIdleProcessingTimer(min, min);
    expect(timer.durationSeconds).toBe(min * 60);
    expect(timer.checkAtElapsedSeconds).toBe(min * 60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("does not select oxidant or processing time for any blocked employee result", () => {
    const lightening = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "NATURAL", currentShadeCode: "3",
      targetLevel: "6.25", targetReflection: "/85",
    }, 60);
    expect(lightening.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(lightening.oxidantVolume).toBeNull();
    expect(lightening.processingTimeMin).toBeNull();
    expect(lightening.processingTimeMax).toBeNull();

    const repigmentation = deriveEmployeeInput({ serviceType: "DYE",
      ...base, hairHistory: "NATURAL", currentShadeCode: "9",
      targetLevel: "6", targetReflection: "/85",
    }, 60);
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.oxidantVolume).toBeNull();
    expect(repigmentation.processingTimeMin).toBeNull();
    expect(repigmentation.processingTimeMax).toBeNull();

    const notInCatalog = deriveEmployeeInput({ serviceType: "DYE",
      ...base, targetLevel: "6.5", targetReflection: "/82",
    }, 60);
    expect(notInCatalog.status).toBe("NOT IN CATALOG");
    expect(notInCatalog.oxidantVolume).toBeNull();
    expect(notInCatalog.processingTimeMin).toBeNull();
    expect(notInCatalog.processingTimeMax).toBeNull();
  });

  it("never selects 40 Vol in the ordinary employee path", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...base, currentShadeCode: "4/3", targetLevel: "7",
      targetReflection: "/85", greyPercentage: 0,
    }, 60);
    expect(result.oxidantVolume).toBe(30);
    expect(result.oxidantVolume).not.toBe(40);
  });

});



describe("explicit grey coverage strategy", () => {
  const greyBase: EmployeeInputValues = {
    ...base, currentShadeCode: "7/3", targetLevel: "6.5", targetReflection: "/85",
  };

  const greyBandExpectations = {
    30: [["6/85", 30], ["7/85", 30]],
    50: [["6/85", 22.5], ["6", 7.5], ["7/85", 22.5], ["7", 7.5]],
    80: [["6/85", 15], ["6/00", 15], ["7/85", 15], ["7/00", 15]],
  } as const;
  const greyBandFractions = {
    30: [[1, 2], [1, 2]],
    50: [[3, 8], [1, 8], [3, 8], [1, 8]],
    80: [[1, 4], [1, 4], [1, 4], [1, 4]],
  } as const;
  const greyBandFamilies = {
    30: ["Brown", "Brown"],
    50: ["Brown", "Naturals", "Brown", "Naturals"],
    80: ["Brown", "Intense Naturals", "Brown", "Intense Naturals"],
  } as const;

  it.each(([30, 50, 80] as const).flatMap((greyPercentage) =>
    (["FULL_COVERAGE", "GREY_BLENDING"] as const).flatMap((strategy) =>
      ([false, true] as const).map((stubbornGrey) => ({ greyPercentage, strategy, stubbornGrey }))
    )
  ))("conserves 60g with the shared $greyPercentage% plan for $strategy and stubbornGrey=$stubbornGrey", ({ greyPercentage, strategy, stubbornGrey }) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyPercentage, greyCoverageStrategy: strategy, stubbornGrey }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual(greyBandExpectations[greyPercentage]);
    expect(result.formula?.map((part) => [part.fraction.numerator, part.fraction.denominator])).toEqual(greyBandFractions[greyPercentage]);
    expect(result.formula?.map((part) => catalog.entries.find((entry) => entry.entryType === "shade" && entry.code === part.code)?.family)).toEqual(greyBandFamilies[greyPercentage]);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("ignores a stale grey strategy when grey is zero", () => {
    const clean = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyPercentage: 0, greyCoverageStrategy: undefined }, 60);
    const stale = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyPercentage: 0, greyCoverageStrategy: "FULL_COVERAGE" }, 60);
    expect(withoutTrace(stale)).toEqual(withoutTrace(clean));
  });

  it("applies only the Full Coverage escalation factor while keeping grey-blending at the default", () => {
    const full = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyPercentage: 30, greyCoverageStrategy: "FULL_COVERAGE" }, 60);
    const blending = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING" }, 60);
    expect([full.oxidantVolume, full.oxidantGrams, full.processingTimeMin, full.processingTimeMax, full.processingCheckpointMinutes])
      .toEqual([20, 60, 35, 40, 35]);
    expect([blending.oxidantVolume, blending.oxidantGrams, blending.processingTimeMin, blending.processingTimeMax, blending.processingCheckpointMinutes])
      .toEqual([10, 60, 20, 20, 15]);
    expect(full.formula).toEqual(blending.formula);
    expect(full.formula?.map((part) => [part.code, part.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
    expect(full.formula?.map((part) => part.fraction)).toEqual(blending.formula?.map((part) => part.fraction));
    const families = (formula: typeof full.formula) => formula?.map((part) =>
      catalog.entries.find((entry) => entry.entryType === "shade" && entry.code === part.code)?.family);
    expect(families(full.formula)).toEqual(["Brown", "Brown"]);
    expect(families(full.formula)).toEqual(families(blending.formula));
  });

  it("blocks positive grey without a strategy and withholds every execution field", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...greyBase, greyCoverageStrategy: undefined, greyPercentage: 30 }, 60);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });
});

describe("employee roots and lengths mode", () => {
  const region = (overrides: Partial<{
    hairHistory: "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED" | "";
    currentShadeCode: string; greyPercentage: number | null;
    porosity: "LOW" | "NORMAL" | "HIGH" | "UNKNOWN"; weight: number | null;
    stubbornGrey: boolean; greyCoverageStrategy: "FULL_COVERAGE" | "GREY_BLENDING"; unwantedReflection?: "NONE" | "RED" | "ORANGE" | "YELLOW" | "GREEN" | "UNKNOWN" | undefined; unwantedReflectionSeverity?: "LIGHT" | "MEDIUM" | "STRONG" | undefined; hairCondition: "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
  }> = {}): EmployeeInputZoneValues => ({ hairHistory: "NATURAL", currentShadeCode: "5/3",
    greyPercentage: 0, porosity: "NORMAL", weight: 30, stubbornGrey: false, greyCoverageStrategy: "GREY_BLENDING", unwantedReflection: "NONE",
    hairCondition: "HEALTHY", ...overrides });

  it("derives the specified root and length formulas independently with a 15-minute stagger", () => {
    const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" },
      region({ currentShadeCode: "5/3", greyPercentage: 50, weight: 30 }),
      region({ hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3", weight: 60 }));
    expect(r.executionReady).toBe(true);
    expect([r.roots!.oxidantVolume, r.roots!.processingTimeMin, r.roots!.processingTimeMax]).toEqual([20, 35, 40]);
    expect([r.lengths!.oxidantVolume, r.lengths!.processingTimeMin, r.lengths!.processingTimeMax]).toEqual([10, 20, 20]);
    expect(r.lengths!.formula?.map((p) => [p.code, p.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
    expect(r.roots!.formula?.reduce((s,p)=>s+(p.grams??0),0)).toBeCloseTo(30,8);
    const natural = r.roots!.formula?.filter((p)=>!p.code.includes("/")).reduce((s,p)=>s+(p.grams??0),0) ?? 0;
    expect(natural).toBeCloseTo(7.5,8);
    expect([r.roots!.oxidantGrams,r.lengths!.oxidantGrams,r.totalDyeGrams,r.totalOxidantGrams]).toEqual([30,60,90,90]);
    expect([r.startOrder,r.staggerMinutes]).toEqual(["ROOTS_FIRST",20]);
    expect(r.applicationInstruction).toContain("بلشي بالجذور");
    expect(r.applicationInstruction).toContain("بعد 20 دقيقة");
    expect(r.roots!.approvedForFormulaExecution).toBe(false);
    expect(r.lengths!.approvedForFormulaExecution).toBe(false);
  });

  it("starts lengths first by 20 minutes when their checkpoint is longer", () => {
    const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"7",targetReflection:"/85"},
      region({hairHistory:"PREVIOUSLY_LIGHTENED",currentShadeCode:"8/3",weight:30}),
      region({currentShadeCode:"4/3",weight:60}));
    expect(r.executionReady).toBe(true);
    expect([r.roots!.oxidantVolume,r.roots!.processingTimeMin]).toEqual([10,20]);
    expect([r.lengths!.oxidantVolume,r.lengths!.processingTimeMin]).toEqual([30,40]);
    expect([r.startOrder,r.staggerMinutes]).toEqual(["LENGTHS_FIRST",25]);
    expect(r.applicationInstruction).toContain("بلشي بالأطوال");
    expect(r.applicationInstruction).toContain("بعد 25 دقيقة");
  });

  it("starts both regions together when their checkpoints match", () => {
    const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"6.5",targetReflection:"/85"},
      region({currentShadeCode:"7/3",greyPercentage:30,weight:30}),
      region({hairHistory:"PREVIOUSLY_COLORED",currentShadeCode:"8/3",greyPercentage:50,weight:60}));
    expect(r.executionReady).toBe(true);
    expect([r.roots!.oxidantVolume,r.lengths!.oxidantVolume]).toEqual([10,10]);
    expect([r.roots!.processingTimeMin,r.lengths!.processingTimeMin]).toEqual([20,20]);
    expect([r.startOrder,r.staggerMinutes,r.applicationInstruction]).toEqual(["TOGETHER",0,"بلشي بالجذور والأطوال مع بعض بنفس الوقت."]);
  });

  it("checks catalog availability before lightening assessment for 7.5/85", () => {
    const codes = new Set(catalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code));
    expect(codes.has("7/85")).toBe(true);
    expect(codes.has("8/85")).toBe(false);
    const result = deriveEmployeeInput({ ...base, currentShadeCode:"6/3", targetLevel:"7.5", targetReflection:"/85" }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
  });

  it("blocks all work when lengths need lightening after catalog validation", () => {
    const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"6.5",targetReflection:"/85"},
      region({currentShadeCode:"5/3",hairHistory:"NATURAL",greyPercentage:30,porosity:"NORMAL",weight:30}),
      region({currentShadeCode:"6/3",hairHistory:"PREVIOUSLY_COLORED",greyPercentage:0,porosity:"NORMAL",weight:60}));
    expect(r.executionReady).toBe(false);
    expect(r.blockedZones).toMatchObject([{
      zone:"الأطوال",status:"NEEDS LIGHTENING ASSESSMENT",
      explanation:["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
    }]);
    expect(r.roots).toBeNull();
    expect(r.lengths).toBeNull();
    expect(r.totalDyeGrams).toBeNull(); expect(r.totalOxidantGrams).toBeNull();
    expect(r.startOrder).toBeNull(); expect(r.staggerMinutes).toBeNull();
    expect(r.applicationInstruction).toBeNull();
  });

  it("blocks all work when roots need repigmentation", () => {
    const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"6",targetReflection:"/85"},
      region({hairHistory:"PREVIOUSLY_COLORED",currentShadeCode:"9/3",weight:30}),
      region({hairHistory:"PREVIOUSLY_COLORED",currentShadeCode:"7/3",weight:60}));
    expect(r.executionReady).toBe(false);
    expect(r.blockedZones).toEqual([expect.objectContaining({
      zone:"الجذور",status:"NEEDS REPIGMENTATION ASSESSMENT",
    })]);
    expect(r.roots).toBeNull(); expect(r.lengths).toBeNull();
    expect(r.totalDyeGrams).toBeNull(); expect(r.totalOxidantGrams).toBeNull();
    expect(r.startOrder).toBeNull(); expect(r.staggerMinutes).toBeNull();
    expect(r.applicationInstruction).toBeNull();
  });

  it.each([["roots",0,60],["lengths",30,0]])("blocks when %s weight is zero",(_zone,rw,lw)=>{
    const r=deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"6.5",targetReflection:"/85"},region({weight:rw}),region({weight:lw}));
    expect(r.executionReady).toBe(false);
    expect(r.roots).toBeNull(); expect(r.lengths).toBeNull();
    expect(r.blockedZones).toHaveLength(1);
    expect(r.totalDyeGrams).toBeNull(); expect(r.totalOxidantGrams).toBeNull();
    expect(r.startOrder).toBeNull(); expect(r.staggerMinutes).toBeNull();
    expect(r.applicationInstruction).toBeNull();
  });

  it("keeps identical diagnoses as separate mixes with independently scaled weights",()=>{
    const r=deriveEmployeeInputZones({ serviceType: "DYE", targetLevel:"6.5",targetReflection:"/85"},
      region({currentShadeCode:"7/3",greyPercentage:30,weight:30}),
      region({currentShadeCode:"7/3",greyPercentage:30,weight:60}));
    expect(r.executionReady).toBe(true);
    expect(r.roots).not.toBe(r.lengths);
    expect(r.roots!.formula?.map(p=>p.grams)).toEqual([15,15]);
    expect(r.lengths!.formula?.map(p=>p.grams)).toEqual([30,30]);
    expect([r.roots!.oxidantGrams,r.lengths!.oxidantGrams,r.startOrder,r.staggerMinutes]).toEqual([30,60,"TOGETHER",0]);
  });

  it("preserves the single-region acceptance result",()=>{
    const r=deriveEmployeeInput({ serviceType: "DYE",...base,currentShadeCode:"7/3",targetLevel:"6.5",targetReflection:"/85",greyPercentage:30},60);
    expect(r.formula?.map(p=>[p.code,p.grams])).toEqual([["6/85",30],["7/85",30]]);
    expect([r.oxidantVolume,r.processingTimeMin,r.processingTimeMax]).toEqual([10,20,20]);
  });
});


describe("diagnosed neutralization across roots and lengths", () => {
  it("derives different diagnosed correctors per region and keeps Vol totals separate", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "5", greyPercentage: 0, porosity: "NORMAL",
      weight: 60, hairCondition: "HEALTHY", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", greyPercentage: 0, porosity: "NORMAL",
      weight: 60, hairCondition: "HEALTHY", unwantedReflection: "RED", unwantedReflectionSeverity: "MEDIUM",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected independent diagnosed zone formulas.");
    expect(result.roots.formula.map(part => [part.code, part.grams])).toEqual([["7", 56.4], ["BLUE", 3.6]]);
    expect(result.lengths.formula.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["ANTI-RED", 3.5]]);
    expect([result.roots.oxidantVolume, result.lengths.oxidantVolume]).toEqual([20, 10]);
    expect(result.oxidantTotals).toEqual([{ volume: 20, grams: 60 }, { volume: 10, grams: 60 }]);
  });

  it("applies diagnosed correction to dye roots only and leaves toner lengths unchanged", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", greyPercentage: 0, porosity: "NORMAL",
      weight: 60, hairCondition: "HEALTHY", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", greyPercentage: 0, porosity: "NORMAL",
      weight: 40, hairCondition: "HEALTHY", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "TONER",
      lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected dye roots and toner lengths to be executable.");
    expect(result.roots.formula.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["BLUE", 3.5]]);
    expect(result.lengths.formula.map(part => [part.code, part.grams])).toEqual([["10/18", 40]]);
    expect(result.lengths.oxidantVolume).toBe(10);
  });
});

describe("adopted internal stubborn-grey employee rule based on cross-brand consensus", () => {
  const stubbornBase = { ...base, currentShadeCode: "7/3", targetLevel: "6.5",
    targetReflection: "/85", porosity: "NORMAL", stubbornGrey: true } satisfies EmployeeInputValues;

  it("uses the same-level /00 natural share for low stubborn grey", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, greyPercentage: 30 }, 60);
    expect(r.formula?.map((p) => [p.code, p.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
    const withoutStubbornGrey = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, stubbornGrey: false, greyPercentage: 30 }, 60);
    expect(r.formula).toEqual(withoutStubbornGrey.formula);
    expect(r.greyDistributionLevel).toBe(1);
    expect([r.oxidantVolume, r.oxidantGrams, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([20, 60, 35, 40, 35]);
  });

  it("keeps the blending ratio at 75/25 for medium stubborn grey", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, greyPercentage: 50 }, 60);
    expect(r.formula?.map((p) => [p.code, p.grams])).toEqual([
      ["6/85", 22.5], ["6", 7.5], ["7/85", 22.5], ["7", 7.5],
    ]);
    const withoutStubbornGrey = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, stubbornGrey: false, greyPercentage: 50 }, 60);
    expect(r.formula).toEqual(withoutStubbornGrey.formula);
    expect(r.greyDistributionLevel).toBe(1);
    expect([r.oxidantVolume, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([20, 35, 40, 35]);
  });

  it("does not raise high stubborn grey beyond half intense /00", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, greyPercentage: 80 }, 60);
    expect(r.formula?.map((p) => [p.code, p.grams])).toEqual([
      ["6/85", 15], ["6/00", 15], ["7/85", 15], ["7/00", 15],
    ]);
    expect(r.greyDistributionLevel).toBe(2);
    expect([r.oxidantVolume, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([20, 35, 40, 35]);
  });

  it("ignores stubborn-grey when actual grey is zero", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, greyPercentage: 0 }, 60);
    expect(r.formula?.map((p) => [p.code, p.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
    expect(r.greyDistributionLevel).toBe(0);
    expect([r.oxidantVolume, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([10, 20, 20, 15]);
  });

  it("keeps 30 Vol for a three-level lift and checks at 45 minutes", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, currentShadeCode: "4/3",
      targetLevel: "7", greyPercentage: 30 }, 60);
    expect(r.formula?.reduce((sum, p) => sum + (p.grams ?? 0), 0)).toBeCloseTo(60, 8);
    expect(r.formula?.filter((p) => p.code === "7/00").reduce((sum, p) => sum + (p.grams ?? 0), 0)).toBe(0);
    expect([r.oxidantVolume, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([30, 40, 45, 40]);
  });

  it("raises a previously lightened 10 Vol selection to the 20 Vol minimum", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE",
      currentShadeCode: "9/3", targetLevel: "8", targetReflection: "/3", greyPercentage: 30 }, 60);
    expect(r.formula?.filter((p) => p.code === "8/00").reduce((sum, p) => sum + (p.grams ?? 0), 0)).toBe(0);
    expect([r.oxidantVolume, r.processingTimeMin, r.processingTimeMax, r.processingCheckpointMinutes])
      .toEqual([20, 35, 40, 35]);
  });

  it("keeps sensitive-porosity grey stacking blocked even when grey is stubborn", () => {
    const r = deriveEmployeeInput({ serviceType: "DYE", ...stubbornBase, targetReflection: "/55",
      greyPercentage: 50, porosity: "HIGH" }, 60);
    expect(r.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(r.formula).toBeNull();
    expect(r.oxidantVolume).toBeNull();
    expect(r.processingCheckpointMinutes).toBeNull();
  });

it("uses the stubborn-grey checkpoint for roots-first stagger while lengths remain ordinary", () => {
  const r = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" },
    { hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", stubbornGrey: true, weight: 30 },
    { hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", stubbornGrey: false, weight: 60 });
  expect(r.executionReady).toBe(true);
  expect(r.roots!.formula.map((p) => [p.code, p.grams])).toEqual([
    ["6/85", 11.25], ["6", 3.75], ["7/85", 11.25], ["7", 3.75],
  ]);
  const ordinaryRoots = deriveEmployeeInput({ serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3", targetLevel: "6.5",
    targetReflection: "/85", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
    stubbornGrey: false }, 30);
  expect(r.roots!.formula.map((p) => [p.code, p.grams])).toEqual(ordinaryRoots.formula?.map((p) => [p.code, p.grams]));
  expect(r.lengths!.formula.map((p) => [p.code, p.grams])).toEqual([["6/85", 30], ["7/85", 30]]);
  expect([r.roots!.oxidantVolume, r.roots!.processingTimeMin, r.roots!.processingTimeMax,
    r.roots!.processingCheckpointMinutes]).toEqual([20, 35, 40, 35]);
  expect([r.lengths!.oxidantVolume, r.lengths!.processingTimeMin, r.lengths!.processingTimeMax,
    r.lengths!.processingCheckpointMinutes]).toEqual([10, 20, 20, 15]);
  expect([r.startOrder, r.staggerMinutes]).toEqual(["ROOTS_FIRST", 20]);
  expect(r.applicationInstruction).toContain("بعد 20 دقيقة");
});

});


describe("employee level-12 Ultra Blondes high-lift path", () => {
  const level12Base: Parameters<typeof deriveEmployeeInput>[0] = {
    serviceType: "DYE",
    hairHistory: "NATURAL",
    currentShadeCode: "7/3",
    targetLevel: "12",
    targetReflection: "/17",
    greyPercentage: 0,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
  };

  it("ignores a stale grey strategy and stubborn-grey flag on level 12", () => {
    const baseline = deriveEmployeeInput(level12Base, 60);
    const stale = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true }, 60);
    expect(withoutTrace(stale)).toEqual(withoutTrace(baseline));
  });

  it("exposes only the six catalog-backed level-12 reflections and no fractional or higher target", () => {
    expect(wholeTargetLevelOptions).toContain("12");
    expect(targetLevelOptions).toContain("12");
    expect(targetLevelOptions).not.toContain("11");
    expect(targetLevelOptions).not.toContain("12.5");
    expect(targetLevelOptions).not.toContain("13");
    expect(targetReflectionOptionsForLevel("12").map((option) => option.value)).toEqual([
      "/0", "/1", "/11", "/13", "/17", "/72",
    ]);
    expect(targetReflectionOptionsForLevel("12").every((option) =>
      catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === `12${option.value}` && entry.family === "Ultra Blondes"),
    )).toBe(true);
  });

  it("rejects fractional level-12 and every other target above the ordinary catalog range", () => {
    const fractional = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, targetLevel: "12.5" }, 60);
    const levelEleven = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, targetLevel: "11" }, 60);
    expect(fractional.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(levelEleven.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(fractional.formula).toBeNull();
    expect(levelEleven.formula).toBeNull();
  });

  it("derives the baseline 12/17 protocol as a single 60g component with 120g 40 Vol and a 45-minute checkpoint", () => {
    const result = deriveEmployeeInput(level12Base, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect(result.mixingRatio).toBe("1:2");
    expect(result.oxidantGrams).toBe(120);
    expect(result.oxidantVolume).toBe(40);
    expect(result.processingTimeMin).toBe(45);
    expect(result.processingTimeMax).toBe(60);
    expect(result.processingCheckpointMinutes).toBe(45);
    expect(result.explanation).toContain("بروتوكول الخلط والأكسجين والوقت: OFFICIAL_ELGON_CATALOG.");
    expect(result.explanation).toContain("قواعد الأهلية: ADOPTED_INTERNAL_RULE؛ المصدر CROSS_BRAND_CONSENSUS.");
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("allows LOW porosity with the same level-12 mix", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, porosity: "LOW" }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect(result.oxidantGrams).toBe(120);
    expect(result.oxidantVolume).toBe(40);
    expect(result.processingTimeMin).toBe(45);
    expect(result.processingTimeMax).toBe(60);
    expect(result.processingCheckpointMinutes).toBe(45);
  });

  it.each(["6/3", "8/3"])("allows current level %s", (currentShadeCode) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, currentShadeCode }, 60);
    expect(result.formula?.map((part) => part.code)).toEqual(["12/17"]);
    expect(result.oxidantGrams).toBe(120);
  });

  it.each(["5/3", "9/3"])("blocks current level %s for high-lift assessment without execution details", (currentShadeCode) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, currentShadeCode }, 60);
    expect(result.status).toBe("NEEDS_HIGH_LIFT_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  const previouslyProcessedHistories: Array<"PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED"> = ["PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"];
  it.each(previouslyProcessedHistories)("keeps the existing lightening block for %s hair", (hairHistory) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, hairHistory }, 60);
    expect(result.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(result.blockingReason).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("keeps the existing elastic-or-breaking condition block on level 12", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, hairCondition: "ELASTIC_OR_BREAKING" }, 60);
    expect(result.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("keeps catalog blocking ahead of level-12 eligibility checks", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", targetReflection: "/99", porosity: "HIGH" }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("blocks any grey percentage above zero without a natural quota or execution details", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, greyPercentage: 30 }, 60);
    expect(result.status).toBe("NEEDS_HIGH_LIFT_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("blocks HIGH porosity for high-lift assessment while LOW and NORMAL remain eligible", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, porosity: "HIGH" }, 60);
    expect(result.status).toBe("NEEDS_HIGH_LIFT_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });

  it("blocks dry or slightly damaged hair at level 12 while preserving the healthy protocol", () => {
    const healthy = deriveEmployeeInput(level12Base, 60);
    expect(healthy.formula?.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect([healthy.mixingRatio, healthy.oxidantGrams, healthy.oxidantVolume, healthy.processingTimeMin, healthy.processingTimeMax, healthy.processingCheckpointMinutes]).toEqual(["1:2", 120, 40, 45, 60, 45]);
    const dry = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    expect(dry.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(dry.explanation).toEqual(["شعر جاف أو متضرر شوي ما بنفع لمستوى 12. وقفي وراجعي المسؤولة."]);
    expect(dry.formula).toBeNull(); expect(dry.mixingRatio).toBeNull(); expect(dry.oxidantGrams).toBeNull();
    expect(dry.oxidantVolume).toBeNull(); expect(dry.processingTimeMin).toBeNull();
    expect(dry.processingTimeMax).toBeNull(); expect(dry.processingCheckpointMinutes).toBeNull();
    expect(dry.approvedForFormulaExecution).toBe(false);
    const damaged = deriveEmployeeInput({ serviceType: "DYE", ...level12Base, hairCondition: "CLEARLY_DAMAGED" }, 60);
    expect(damaged.status).toBe("NEEDS_CONDITION_ASSESSMENT"); expect(damaged.formula).toBeNull();
  });  it("keeps level-12 two-zone totals at 90g dye and 180g oxidant with zero stagger", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "8/3", greyPercentage: 0, porosity: "LOW", weight: 60, hairCondition: "HEALTHY" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "12", targetReflection: "/17" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected both level-12 zones to be eligible.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["12/17", 30]]);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect(result.roots.oxidantGrams).toBe(60);
    expect(result.lengths.oxidantGrams).toBe(120);
    expect(result.roots.oxidantVolume).toBe(40);
    expect(result.lengths.oxidantVolume).toBe(40);
    expect(result.roots.processingTimeMin).toBe(45);
    expect(result.roots.processingTimeMax).toBe(60);
    expect(result.roots.processingCheckpointMinutes).toBe(45);
    expect(result.lengths.processingTimeMin).toBe(45);
    expect(result.lengths.processingTimeMax).toBe(60);
    expect(result.lengths.processingCheckpointMinutes).toBe(45);
    expect(result.staggerMinutes).toBe(0);
    expect(result.totalDyeGrams).toBe(90);
    expect(result.totalOxidantGrams).toBe(180);
  });

  it("blocks both zones and suppresses every plan and total when one level-12 zone is previously colored", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "8/3", greyPercentage: 0, porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "12", targetReflection: "/17" }, roots, lengths);
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.blockedZones[0]?.status).toBe("NEEDS LIGHTENING ASSESSMENT");
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
  });
});


describe("employee toner service", () => {
  const tonerBase: EmployeeInputValues = {
    serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38",
    targetLevel: "10", targetReflection: "/18", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
  };

  it("ignores a stale grey strategy and stubborn-grey flag on toner", () => {
    const baseline = deriveEmployeeInput(tonerBase, 60);
    const stale = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true }, 60);
    expect(withoutTrace(stale)).toEqual(withoutTrace(baseline));
  });

  it("defaults an omitted service to the unchanged dye acceptance result", () => {
    expect(deriveEmployeeInput(base, 60)).toEqual(deriveEmployeeInput({ ...base, serviceType: "DYE" }, 60));
  });

  it("limits toner targets to the six exact Toners family codes", () => {
    expect(tonerTargetOptions.map((option) => `10${option.value}`)).toEqual([
      "10/105", "10/107", "10/011", "10/112", "10/18", "10/71",
    ]);
    const invalid = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, targetReflection: "/1" }, 60);
    expect(invalid.status).toBe("NOT IN CATALOG");
    expect(invalid.formula).toBeNull();
    expect(invalid.oxidantGrams).toBeNull();
  });

  it("derives 10/18 as 60g toner plus 60g 10 Vol, 20-minute cap and 10-minute check", () => {
    const result = deriveEmployeeInput(tonerBase, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    const zeroZeroGrams = result.formula?.find((part) => part.code === "0/0")?.grams ?? 0;
    const originalDyeGrams = result.formula?.filter((part) => part.code !== "0/0").reduce((sum, part) => sum + (part.grams ?? 0), 0) ?? 0;
    expect(result.oxidantGrams).toBe(originalDyeGrams + zeroZeroGrams * 2);
    expect(result.oxidantVolume).toBe(10);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(10);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.explanation.join(" ")).toContain("OFFICIAL_ELGON_CATALOG");
    expect(result.explanation.join(" ")).toContain("CROSS_BRAND_CONSENSUS");
    expect(result.explanation.join(" ")).toContain("ADOPTED_INTERNAL_RULE");
  });

  it("uses 1:2 only when the long-hair option is explicitly selected", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, longHairDilution: true }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.mixingRatio).toBe("1:2");
    expect(result.oxidantGrams).toBe(120);
    expect(result.oxidantVolume).toBe(10);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
  });

  it.each(["/105", "/107", "/011", "/112"])(
    "attributes Mineral %s toner to the internal engineering decision, not the official Elgon catalog",
    (targetReflection) => {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, targetReflection }, 60);
      expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([[`10${targetReflection}`, 60]]);
      expect(result.mixingRatio).toBe("1:1");
      expect(result.oxidantGrams).toBe(60);
      expect(result.explanation.join(" ")).toContain("INTERNAL_ENGINEERING_DECISION");
      expect(result.explanation.join(" ")).toContain("CROSS_BRAND_CONSENSUS");
      expect(result.explanation.join(" ")).not.toContain("OFFICIAL_ELGON_CATALOG");
    },
  );

  it("keeps 10/71 under the official Elgon toner protocol", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, targetReflection: "/71" }, 60);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
    expect(result.explanation.join(" ")).toContain("OFFICIAL_ELGON_CATALOG");
  });

  it("allows current level 9 to deposit toner level 10 without lightening", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, currentShadeCode: "9/3" }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.oxidantGrams).toBe(60);
    expect(result.mixingRatio).toBe("1:1");
    expect(result.processingCheckpointMinutes).toBe(10);
    expect(result.salonNote).toContain("على مستوى 9 التونر بعطي لون خفيف وما بفتّح");
  });

  it("blocks current level 8 and below without formula or execution details", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, currentShadeCode: "8/3" }, 60);
    expect(result.status).toBe("NEEDS_TONER_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  const blockedTonerHistories: Array<"NATURAL" | "PREVIOUSLY_COLORED"> = ["NATURAL", "PREVIOUSLY_COLORED"];
  it.each(blockedTonerHistories)("blocks %s hair history for toner", (hairHistory) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, hairHistory }, 60);
    expect(result.status).toBe("NEEDS_TONER_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it("ignores stale grey percentage for Toner and keeps the independent toner formula", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, greyPercentage: 30 }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.trace?.inputs.greyPercentage).toBeNull();
    expect(result.trace?.ignoredInputs).toContain("greyPercentage");
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGrams).toBe(60);
  });

  const tonerPorosityCheckpoints: Array<["HIGH" | "NORMAL" | "LOW", number]> = [
    ["HIGH", 5], ["NORMAL", 10], ["LOW", 15],
  ];
  it.each(tonerPorosityCheckpoints)("sets the %s porosity checkpoint to %i minutes", (porosity, checkpoint) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, porosity }, 60);
    expect(result.oxidantGrams).toBe(60);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(checkpoint);
  });

  it("moves damaged toner hair to a 5-minute visual checkpoint and warns", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, hairCondition: "CLEARLY_DAMAGED" }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(5);
    expect(result.conditionWarning).toBeTruthy();
    expect(result.salonNote).toContain("افحصي اللون بصرياً مبكراً");
    expect(result.salonNote).toContain("ولا تتجاوزي 20 دقيقة");
  });

  it("allows slightly damaged hair but blocks clearly damaged high-porosity hair", () => {
    const slightlyDamaged = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    expect(slightlyDamaged.status).toBe("DIRECT_MATCH");
    expect(slightlyDamaged.processingCheckpointMinutes).toBe(5);
    expect(slightlyDamaged.conditionWarning).toBeTruthy();
    const blocked = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, porosity: "HIGH", hairCondition: "CLEARLY_DAMAGED" }, 60);
    expect(blocked.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(blocked.formula).toBeNull();
    expect(blocked.oxidantGrams).toBeNull();
  });

  it("keeps elastic or breaking hair blocked before toner catalog and eligibility checks", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...tonerBase, hairCondition: "ELASTIC_OR_BREAKING", targetReflection: "/1" }, 60);
    expect(result.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.formula).toBeNull();
  });

  it("derives two toner zones with roots first by the five-minute checkpoint difference", () => {
    const roots: EmployeeInputZoneValues = {
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      greyPercentage: 0, porosity: "NORMAL", weight: 30, stubbornGrey: false, hairCondition: "HEALTHY",
      longHairDilution: false,
    };
    const lengths: EmployeeInputZoneValues = {
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38",
      greyPercentage: 0, porosity: "HIGH", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
      longHairDilution: true,
    };
    const result = deriveEmployeeInputZones({ serviceType: "TONER", targetLevel: "10", targetReflection: "/18" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected both toner zones to be executable.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["10/18", 30]]);
    expect(result.roots.oxidantGrams).toBe(30);
    expect(result.roots.oxidantVolume).toBe(10);
    expect(result.roots.processingCheckpointMinutes).toBe(10);
    expect(result.roots.salonNote).toContain("على مستوى 9 التونر بعطي لون خفيف وما بفتّح");
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.lengths.oxidantGrams).toBe(120);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.processingCheckpointMinutes).toBe(5);
    expect(result.startOrder).toBe("ROOTS_FIRST");
    expect(result.staggerMinutes).toBe(5);
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 5 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");
    expect(result.totalDyeGrams).toBe(90);
    expect(result.totalOxidantGrams).toBe(150);
  });

  it("stops the entire two-zone toner job when either region is not previously lightened", () => {
    const roots: EmployeeInputZoneValues = {
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      greyPercentage: 0, porosity: "NORMAL", weight: 30, stubbornGrey: false, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      serviceType: "TONER", hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "10/38",
      greyPercentage: 0, porosity: "HIGH", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZones({ serviceType: "TONER", targetLevel: "10", targetReflection: "/18" }, roots, lengths);
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
  });
});


describe("employee Chroma service", () => {
  const chromaBase: EmployeeInputValues = { serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38", targetLevel: "CHROMA", targetReflection: "901", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" };
  const unavailable = "هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.";
  it("ignores a stale grey strategy and stubborn-grey flag on Chroma", () => {
    const baseline = deriveEmployeeInput(chromaBase, 60);
    const stale = deriveEmployeeInput({ serviceType: "DYE", ...chromaBase, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true }, 60);
    expect(stale).toEqual(baseline);
  });

  it("limits Chroma targets to catalog codes 901 and 977", async () => {
    const { chromaTargetOptions } = await import("../../src/app/employee-input-catalog.js");
    expect(chromaTargetOptions.map((option) => [option.value, option.label, option.depth])).toEqual([["901", "901", null], ["977", "977", null]]);
  });
  it("keeps the existing 10 Vol result unchanged for current level 10 and NORMAL porosity", () => {
    const result = deriveEmployeeInput(chromaBase, 60);
    expect(result.status).toBe("DIRECT_MATCH"); expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["901", 60]]);
    expect(result.mixingRatio).toBe("1:1"); expect(result.oxidantGrams).toBe(60); expect(result.oxidantVolume).toBe(10);
    expect([result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes]).toEqual([5, 20, 10]);
  });
  it.each([
    { name: "current level 9", values: { ...chromaBase, currentShadeCode: "9/3" } },
    { name: "HIGH porosity", values: { ...chromaBase, porosity: "HIGH" as const } },
    { name: "slightly damaged hair", values: { ...chromaBase, hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" as const } },
    { name: "clearly damaged hair", values: { ...chromaBase, hairCondition: "CLEARLY_DAMAGED" as const } },
  ])("blocks $name because it requires unavailable 5 Vol", ({ values }) => {
    const result = deriveEmployeeInput(values, 60);
    expect(result.status).toBe("NEEDS_CHROMA_ASSESSMENT"); expect(result.blockingReason).toBe("UNAVAILABLE_OXIDANT_VOLUME"); expect(result.explanation).toEqual([unavailable]);
    expect(result.formula).toBeNull(); expect(result.mixingRatio).toBeNull(); expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull(); expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull(); expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("keeps existing blocks for level 8, non-lightened hair, grey and elastic hair", () => {
    expect(deriveEmployeeInput({ serviceType: "DYE", ...chromaBase, currentShadeCode: "8/3" }, 60).formula).toBeNull();
    expect(deriveEmployeeInput({ serviceType: "DYE", ...chromaBase, hairHistory: "NATURAL" }, 60).formula).toBeNull();
    const greyStale = deriveEmployeeInput({ serviceType: "DYE", ...chromaBase, greyPercentage: 30 }, 60);
    expect(greyStale.formula?.map((part) => [part.code, part.grams])).toEqual([["901", 60]]);
    expect(greyStale.trace?.inputs.greyPercentage).toBeNull();
    expect(greyStale.trace?.ignoredInputs).toContain("greyPercentage");
    expect(deriveEmployeeInput({ serviceType: "DYE", ...chromaBase, hairCondition: "ELASTIC_OR_BREAKING" }, 60).formula).toBeNull();
  });
  it("blocks both zones and suppresses totals when Chroma would require unavailable 5 Vol", () => {
    const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY" };
    const lengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", greyPercentage: 0, porosity: "NORMAL", weight: 40, hairCondition: "HEALTHY" };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "CHROMA", lengthsTargetLevel: "CHROMA", lengthsTargetReflection: "901" }, roots, lengths);
    expect(result.executionReady).toBe(false); expect(result.roots).toBeNull(); expect(result.lengths).toBeNull();
    expect(result.blockedZones).toHaveLength(1); expect(result.blockedZones[0]?.status).toBe("NEEDS_CHROMA_ASSESSMENT");
    expect(result.totalDyeGrams).toBeNull(); expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull(); expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull(); expect(result.staggerMinutes).toBeNull(); expect(result.applicationInstruction).toBeNull();
  });
});
describe("catalog-bounded automatic correctors", () => {
  const correctorBase: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7",
    targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
    hairCondition: "HEALTHY",
  };

  it("uses catalog corrector names and verifies 9/17 and 10/17 Ash Pearl targets", () => {
    const correctors = catalog.entries
      .filter((entry) => entry.entryType === "auxiliary_color_product" && entry.family === "Correctors")
      .map((entry) => entry.code);
    expect(correctors).toEqual(expect.arrayContaining(["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE", "0/0"]));
    expect(catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === "9/17" && entry.depth === 9 && entry.family === "Ash Pearl")).toBe(true);
    expect(catalog.entries.some((entry) => entry.entryType === "shade" && entry.code === "10/17" && entry.depth === 10 && entry.family === "Ash Pearl")).toBe(true);
  });

  it("adds BLUE 3.6g to a 60g natural 5-to-7 target and preserves 20 Vol / 60g oxidant", () => {
    const result = deriveEmployeeInput(correctorBase, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 56.4], ["BLUE", 3.6]]);
    expect(result.oxidantVolume).toBe(20);
    expect(result.oxidantGrams).toBe(60);
    expect(result.explanation).toContain("ضفنا مصحح أزرق ضد البرتقالي.");
    expectWeightConservation(result, 60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("adds BLUE 4.8g for a natural 4-to-6 lift at the full 8% base rate", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "4", targetLevel: "6", targetReflection: "NATURAL",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6", 55.2], ["BLUE", 4.8]]);
    expect(result.oxidantVolume).toBe(20);
    expect(result.oxidantGrams).toBe(60);
    expectWeightConservation(result, 60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("halves BLUE for 7/1 and adds 1.8g", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection: "/1" }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7/1", 58.2], ["BLUE", 1.8]]);
    expect(result.oxidantGrams).toBe(60);
    expectWeightConservation(result, 60);
  });

  it("splits the 8/1 corrector equally between BLUE and VIOLET", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "6", targetLevel: "8", targetReflection: "/1",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([
      ["8/1", 58.8], ["BLUE", 0.6], ["VIOLET", 0.6],
    ]);
    expect(result.oxidantGrams).toBe(60);
    expectWeightConservation(result, 60);
  });

  it("uses VIOLET 0.6g for 9/17 and VIOLET 0.3g for 10/17", () => {
    const level9 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "7", targetLevel: "9", targetReflection: "/17",
    }, 60);
    const level10 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "8", targetLevel: "10", targetReflection: "/17",
    }, 60);
    expect(level9.formula?.map((part) => [part.code, part.grams])).toEqual([["9/17", 59.4], ["VIOLET", 0.6]]);
    expect(level10.formula?.map((part) => [part.code, part.grams])).toEqual([["10/17", 59.7], ["VIOLET", 0.3]]);
    expect(level9.oxidantGrams).toBe(60);
    expect(level10.oxidantGrams).toBe(60);
    expectWeightConservation(level9, 60);
    expectWeightConservation(level10, 60);
  });

  it("splits target-5 corrector equally between BLUE and ANTI-RED", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "3", targetLevel: "5", targetReflection: "NATURAL",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([
      ["5", 54], ["BLUE", 3], ["ANTI-RED", 3],
    ]);
    expect(result.oxidantGrams).toBe(60);
    expectWeightConservation(result, 60);
  });

  it("halves the base corrector once for HIGH porosity or dry/slightly damaged hair", () => {
    const highPorosity = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, porosity: "HIGH" }, 60);
    const slightDamage = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    expect(highPorosity.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 58.2], ["BLUE", 1.8]]);
    expect(slightDamage.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 58.2], ["BLUE", 1.8]]);
    expect(highPorosity.oxidantGrams).toBe(60);
    expect(slightDamage.oxidantGrams).toBe(60);
  });

  it("does not add a corrector for a one-level lift, a fully warm reflection, or grey hair", () => {
    const oneLevel = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "6", targetReflection: "/1",
    }, 60);
    const warm = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection: "/44" }, 60);
    const grey = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, targetReflection: "/1", greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING",
    }, 60);
    expect(oneLevel.formula?.some((part) => ["BLUE", "VIOLET", "ANTI-RED"].includes(part.code))).toBe(false);
    expect(warm.formula?.some((part) => ["BLUE", "VIOLET", "ANTI-RED"].includes(part.code))).toBe(false);
    expect(grey.formula?.some((part) => ["BLUE", "VIOLET", "ANTI-RED"].includes(part.code))).toBe(false);
    const unchangedGreyFormula = deriveChemicalBrain({
      currentHairColor: "5", targetColor: "7/1", greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
    });
    expect(grey.formula?.map((part) => part.code)).toEqual(unchangedGreyFormula.formula?.map((part) => part.code));
  });

  it("does not add correctors to previously colored or previously lightened hair", () => {
    const colored = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, hairHistory: "PREVIOUSLY_COLORED" }, 60);
    const lightened = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, hairHistory: "PREVIOUSLY_LIGHTENED" }, 60);
    expect(colored.formula).toBeNull();
    expect(lightened.formula).toBeNull();
  });

  it("keeps level 12, toner, Chroma, repigmentation, and stubborn-grey paths outside automatic correction", () => {
    const level12 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "7/3", targetLevel: "12", targetReflection: "/17",
    }, 60);
    const toner = deriveEmployeeInput({
      ...correctorBase, serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE",
      currentShadeCode: "10/38", targetLevel: "10", targetReflection: "/18",
    }, 60);
    const chroma = deriveEmployeeInput({
      ...correctorBase, serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE",
      currentShadeCode: "10/38", targetLevel: "CHROMA", targetReflection: "901",
    }, 60);
    const repigmentation = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3",
      targetLevel: "6.5", targetReflection: "/85",
    }, 60);
    const stubbornGrey = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, targetReflection: "/1", greyPercentage: 50, stubbornGrey: true,
    }, 60);
    for (const result of [level12, toner, chroma, repigmentation, stubbornGrey]) {
      expect(result.formula?.some((part) => ["BLUE", "VIOLET", "ANTI-RED"].includes(part.code)) ?? false).toBe(false);
    }
    expect(level12.formula?.map((part) => part.code)).toEqual(["12/17"]);
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
  });

  it("calculates each zone independently and blocks the entire two-zone job if either zone is unsafe", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "5", greyPercentage: 0,
      porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY",
    };
    const zones = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL" }, roots, lengths);
    expect(zones.executionReady).toBe(true);
    if (!zones.executionReady) throw new Error("Expected eligible two-zone formulas.");
    expect(zones.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 28.2], ["BLUE", 1.8]]);
    expect(zones.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["7", 60]]);
    const zoneTotals = [...zones.roots.formula, ...zones.lengths.formula]
      .reduce<Record<string, number>>((totals, part) => ({ ...totals, [part.code]: (totals[part.code] ?? 0) + part.grams }), {});
    expect(zoneTotals).toEqual({ "7": 88.2, BLUE: 1.8 });
    expect(zones.totalDyeGrams).toBe(90);
    expect(zones.totalOxidantGrams).toBe(90);

    const blocked = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL" },
      roots, { ...lengths, hairCondition: "ELASTIC_OR_BREAKING" });
    expect(blocked.executionReady).toBe(false);
    expect(blocked.roots).toBeNull();
    expect(blocked.lengths).toBeNull();
    expect(blocked.totalDyeGrams).toBeNull();
    expect(blocked.totalOxidantGrams).toBeNull();
    expect(blocked.startOrder).toBeNull();
    expect(blocked.staggerMinutes).toBeNull();
    expect(blocked.applicationInstruction).toBeNull();
  });

  it("applies every revised neutralization family using real catalog reflection codes", () => {
    const target6Ash = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "4", targetLevel: "6", targetReflection: "/1",
    }, 60);
    expect(target6Ash.formula?.map((part) => [part.code, part.grams])).toEqual([["6/1", 57.6], ["BLUE", 2.4]]);

    const target9Pearl2 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "7", targetLevel: "9", targetReflection: "/27",
    }, 60);
    expect(target9Pearl2.formula?.map((part) => [part.code, part.grams])).toEqual([["9/27", 59.4], ["VIOLET", 0.6]]);

    const target8Pearl = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "6", targetLevel: "8", targetReflection: "/27",
    }, 60);
    expect(target8Pearl.formula?.map((part) => [part.code, part.grams])).toEqual([
      ["8/27", 58.8], ["BLUE", 0.6], ["VIOLET", 0.6],
    ]);

    const target5Ash = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "3", targetLevel: "5", targetReflection: "/1",
    }, 60);
    expect(target5Ash.formula?.map((part) => [part.code, part.grams])).toEqual([
      ["5/1", 57], ["BLUE", 1.5], ["ANTI-RED", 1.5],
    ]);

    const target5Olive = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "3", targetLevel: "5", targetReflection: "/9",
    }, 60);
    expect(target5Olive.formula?.map((part) => [part.code, part.grams])).toEqual([
      ["5/9", 57], ["BLUE", 1.5], ["ANTI-RED", 1.5],
    ]);

    for (const result of [target6Ash, target8Pearl, target5Olive]) {
      expect(result.oxidantGrams).toBe(60);
      expectWeightConservation(result, 60);
    }
  });

  it("keeps neutral 0, Brown 8, and cold reflection families distinct from neutralization triggers", () => {
    const natural8 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "6", targetLevel: "8", targetReflection: "NATURAL",
    }, 60);
    expect(natural8.formula?.map((part) => [part.code, part.grams])).toEqual([["8", 57.6], ["BLUE", 1.2], ["VIOLET", 1.2]]);

    const brown8 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/85",
    }, 60);
    expect(brown8.formula?.map((part) => [part.code, part.grams])).toEqual([["7/85", 56.4], ["BLUE", 3.6]]);

    const olive9 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/9",
    }, 60);
    const intenseGray11 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/11",
    }, 60);
    const ash1 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/1",
    }, 60);
    const ashPearl17 = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "7", targetLevel: "9", targetReflection: "/17",
    }, 60);
    for (const result of [natural8, brown8, olive9, intenseGray11, ash1, ashPearl17]) {
      expect(result.formula?.some((part) => ["BLUE", "VIOLET", "ANTI-RED"].includes(part.code))).toBe(true);
      expect(result.oxidantGrams).toBe(60);
      expectWeightConservation(result, 60);
    }
    expect(olive9.formula?.map((part) => part.grams)).toEqual([56.4, 3.6]);
    expect(intenseGray11.formula?.map((part) => part.grams)).toEqual([58.2, 1.8]);
    expect(ash1.formula?.map((part) => part.grams)).toEqual([58.2, 1.8]);
    expect(ashPearl17.formula?.map((part) => part.grams)).toEqual([59.4, 0.6]);
  });

  it("does not add a corrector to a fully warm catalog target 7/44", () => {
    const warm = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/44",
    }, 60);
    expect(warm.formula?.map((part) => part.code)).toEqual(["7/44"]);
    expect(warm.formula?.map((part) => part.grams)).toEqual([60]);
    expect(warm.oxidantGrams).toBe(60);
  });


  it("uses the selected catalog corrector with the unified level-based dosage", () => {
    const copper = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", correctorReinforcement: "LIGHT" }, 60);
    const red = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetLevel: "6", currentShadeCode: "6", targetReflection: "/5", correctorReinforcement: "STRONG" }, 60);
    const ash = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetReflection: "/1", correctorReinforcement: "LIGHT" }, 60);
    const pearl = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "9", targetLevel: "9", targetReflection: "/17", correctorReinforcement: "LIGHT" }, 60);
    const olive = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", correctorReinforcement: "LIGHT" }, 60);
    expect(copper.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 59], ["ORANGE", 1]]);
    expect(red.formula?.map((part) => [part.code, part.grams])).toEqual([["6/5", 57], ["RED", 3]]);
    expect(ash.formula?.map((part) => [part.code, part.grams])).toEqual([["7/1", 58.2], ["BLUE", 1.8]]);
    expect(pearl.formula?.map((part) => [part.code, part.grams])).toEqual([["9/17", 59.5], ["VIOLET", 0.5]]);
    expect(olive.formula?.map((part) => [part.code, part.grams])).toEqual([["5/9", 58], ["ANTI-RED", 2]]);
    for (const result of [copper, red, ash, pearl, olive]) {
      expect(result.oxidantGrams).toBe(60);
      expect(result.approvedForFormulaExecution).toBe(false);
      expectWeightConservation(result, 60);
    }
    expect(red.explanation).toContain("قوّينا الانعكاس بـRED");
  });


  it("uses level-specific STRONG and LIGHT doses, including fractional targets and proportional component deductions", () => {
    const strong5 = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", correctorReinforcement: "STRONG" }, 60);
    const strong65 = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "6", targetLevel: "6.5", targetReflection: "/1", correctorReinforcement: "STRONG" }, 60);
    const light65 = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "6", targetLevel: "6.5", targetReflection: "/1", correctorReinforcement: "LIGHT" }, 60);
    expect(strong5.formula?.map((part) => [part.code, part.grams])).toEqual([["5/9", 56], ["ANTI-RED", 4]]);
    expect(strong65.formula?.map((part) => [part.code, part.grams])).toEqual([["6/1", 28.75], ["7/1", 28.75], ["BLUE", 2.5]]);
    expect(light65.formula?.map((part) => [part.code, part.grams])).toEqual([["6/1", 29.375], ["7/1", 29.375], ["BLUE", 1.25]]);
    expect(light65.formula?.find((part) => part.code === "BLUE")?.grams).toBe(1.25);
    for (const result of [strong5, strong65, light65]) {
      expect(result.approvedForFormulaExecution).toBe(false);
      expectWeightConservation(result, 60);
    }
  });

  it("preserves Base eligibility at employee level 4–10 and keeps ANTICIPATED_UNDERTONE safety dose over a smaller manual INTENSIFY dose", () => {
    const levelThree = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "3", targetLevel: "3", targetReflection: "/1", correctorReinforcement: "LIGHT" }, 60);
    const levelEleven = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "10", targetLevel: "11", targetReflection: "/1", correctorReinforcement: "LIGHT" }, 60);
    expect(levelThree.status).not.toBe("DIRECT_MATCH");
    expect(levelThree.formula).toBeNull();
    expect(levelEleven.status).not.toBe("DIRECT_MATCH");
    expect(levelEleven.formula).toBeNull();

    const selected = deriveEmployeeInput({ serviceType: "DYE",
      ...correctorBase, currentShadeCode: "5", targetLevel: "7", targetReflection: "/1",
      correctorReinforcement: "LIGHT",
    }, 60);
    expect(selected.formula?.filter((part) => ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code))
      .map((part) => [part.code, part.grams])).toEqual([["BLUE", 1.8]]);
    expectWeightConservation(selected, 60);
  });

  it("keeps oxygen, time and checkpoint fixed while only the INTENSIFY corrector deduction changes", () => {
    const base = { ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9" };
    const unchanged = deriveEmployeeInput(base, 60);
    const light = deriveEmployeeInput({ ...base, correctorReinforcement: "LIGHT" }, 60);
    const strong = deriveEmployeeInput({ ...base, correctorReinforcement: "STRONG" }, 60);
    expect(light.formula?.map((part) => [part.code, part.grams])).toEqual([["5/9", 58], ["ANTI-RED", 2]]);
    expect(strong.formula?.map((part) => [part.code, part.grams])).toEqual([["5/9", 56], ["ANTI-RED", 4]]);
    const processingProtocol = (result: ReturnType<typeof deriveEmployeeInput>) => [
      result.oxidantVolume, result.oxidantGrams, result.processingTimeMin,
      result.processingTimeMax, result.processingCheckpointMinutes,
    ];
    expect(processingProtocol(light)).toEqual(processingProtocol(strong));
    expect(processingProtocol(light)).toEqual(processingProtocol(unchanged));
    expect(processingProtocol(unchanged)).toEqual([10, 60, 20, 20, 15]);
    expect((light.formula?.[0]?.grams ?? 0) - (strong.formula?.[0]?.grams ?? 0)).toBe(2);
    expect((strong.formula?.[1]?.grams ?? 0) - (light.formula?.[1]?.grams ?? 0)).toBe(2);
  });

  it("scales level-five strong INTENSIFY linearly at 30g and 120g colour weights", () => {
    const half = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", correctorReinforcement: "STRONG" }, 30);
    const double = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", correctorReinforcement: "STRONG" }, 120);
    expect(half.formula?.find((part) => part.code === "ANTI-RED")?.grams).toBe(2);
    expect(double.formula?.find((part) => part.code === "ANTI-RED")?.grams).toBe(8);
    expectWeightConservation(half, 30);
    expectWeightConservation(double, 120);
  });

  it("blocks unsupported target families and grey without exposing formula details", () => {
    for (const targetReflection of ["NATURAL", "/3", "/85"]) {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection, correctorReinforcement: "LIGHT" }, 60);
      expect(result.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
      expect(result.formula).toBeNull();
      expect(result.oxidantGrams).toBeNull();
      expect(result.explanation).toEqual(["ما في مصحح مناسب لتقوية هالانعكاس؛ يلزم تقييم مصحح."]);
    }
    const grey = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection: "/44", greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING", correctorReinforcement: "LIGHT" }, 60);
    expect(grey.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(grey.formula).toBeNull();
    expect(grey.explanation).toEqual(["تقوية الانعكاس مع الشيب ممكن تضعف التغطية؛ يلزم تقييم مصحح."]);
  });

  it("verifies the original formula proportions for HIGH porosity and dry or damaged hair before reinforcement", () => {
    const highNone = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", porosity: "HIGH" }, 60);
    const dryNone = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 60);
    const damagedNone = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "CLEARLY_DAMAGED" }, 60);
    const baseHigh = deriveChemicalBrain({ currentHairColor: "7", targetColor: "7/44", greyPercentage: 0, porosity: "HIGH" });
    const baseNormal = deriveChemicalBrain({ currentHairColor: "7", targetColor: "7/44", greyPercentage: 0, porosity: "NORMAL" });
    if (!baseHigh.formula || !baseNormal.formula) throw new Error("Base derivation did not return the expected formula.");
    expect(highNone.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 30], ["7", 30]]);
    expect(dryNone.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 60]]);
    expect(damagedNone.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 60]]);
    expect(highNone.formula?.map((part) => [part.code, part.grams])).toEqual(
      baseHigh.formula.map((part) => [part.code, 60 * part.fraction.numerator / part.fraction.denominator]),
    );
    expect(dryNone.formula?.map((part) => [part.code, part.grams])).toEqual(
      baseNormal.formula.map((part) => [part.code, 60 * part.fraction.numerator / part.fraction.denominator]),
    );
    expect(damagedNone.formula?.map((part) => [part.code, part.grams])).toEqual(
      baseNormal.formula.map((part) => [part.code, 60 * part.fraction.numerator / part.fraction.denominator]),
    );
    expect(highNone.oxidantGrams).toBe(60);
    expect(dryNone.oxidantGrams).toBe(60);
    expect(damagedNone.oxidantGrams).toBe(60);
  });

  it("halves LIGHT dosage for HIGH porosity or dry hair and keeps STRONG high-porosity blocked", () => {
    const levelFiveHighLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", porosity: "HIGH", correctorReinforcement: "LIGHT" }, 60);
    const levelFiveDryLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED", correctorReinforcement: "LIGHT" }, 60);
    const levelFiveBothLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetLevel: "5", targetReflection: "/9", porosity: "HIGH", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED", correctorReinforcement: "LIGHT" }, 60);
    const highLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", porosity: "HIGH", correctorReinforcement: "LIGHT" }, 60);
    const highStrong = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", porosity: "HIGH", correctorReinforcement: "STRONG" }, 60);
    const dryLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED", correctorReinforcement: "LIGHT" }, 60);
    const dryStrong = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED", correctorReinforcement: "STRONG" }, 60);
    const damagedLight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "CLEARLY_DAMAGED", correctorReinforcement: "LIGHT" }, 60);
    const damagedStrong = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44", hairCondition: "CLEARLY_DAMAGED", correctorReinforcement: "STRONG" }, 60);
    expect(levelFiveHighLight.formula?.find((part) => part.code === "ANTI-RED")?.grams).toBe(1);
    expect(levelFiveDryLight.formula?.find((part) => part.code === "ANTI-RED")?.grams).toBe(1);
    expect(levelFiveBothLight.formula?.find((part) => part.code === "ANTI-RED")?.grams).toBe(1);
    for (const result of [levelFiveHighLight, levelFiveDryLight, levelFiveBothLight]) expectWeightConservation(result, 60);
    expect(highLight.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 29.75], ["7", 29.75], ["ORANGE", 0.5]]);
    expect(dryLight.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 59.5], ["ORANGE", 0.5]]);
    expect(damagedLight.formula?.map((part) => [part.code, part.grams])).toEqual([["7/44", 59], ["ORANGE", 1]]);
    expect(highLight.oxidantGrams).toBe(60);
    expect(dryLight.oxidantGrams).toBe(60);
    expect(damagedLight.oxidantGrams).toBe(60);
    expect(highStrong.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(highStrong.formula).toBeNull();
    expect(highStrong.oxidantGrams).toBeNull();
    expect(dryStrong.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(dryStrong.formula).toBeNull();
    expect(dryStrong.oxidantGrams).toBeNull();
    expect(damagedStrong.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(damagedStrong.formula).toBeNull();
    expect(damagedStrong.oxidantGrams).toBeNull();
    expect(highStrong.explanation).toEqual(["المسامية عالية؛ التقوية القوية محجوبة وتحتاج تقييم مصحح."]);
  });

  it("keeps NONE and an omitted reinforcement identical to the existing automatic corrector result", () => {
    const omitted = deriveEmployeeInput(correctorBase, 60);
    const none = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, correctorReinforcement: "NONE" }, 60);
    expect(none).toEqual(omitted);
    expect(none.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 56.4], ["BLUE", 3.6]]);
  });

  it("blocks level 12 and repigmentation reinforcement while leaving toner and Chroma unchanged", () => {
    const level12 = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7/3", targetLevel: "12", targetReflection: "/17", correctorReinforcement: "LIGHT" }, 60);
    const toner = deriveEmployeeInput({ ...correctorBase, serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38", targetLevel: "10", targetReflection: "/18", correctorReinforcement: "LIGHT" }, 60);
    const chroma = deriveEmployeeInput({ ...correctorBase, serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10/38", targetLevel: "CHROMA", targetReflection: "901", correctorReinforcement: "LIGHT" }, 60);
    const repigmentation = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9/3", targetLevel: "6.5", targetReflection: "/85", correctorReinforcement: "LIGHT" }, 60);
    const level12Baseline = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7/3", targetLevel: "12", targetReflection: "/17" }, 60);
    expect(level12).toEqual(level12Baseline);
    expect(level12.status).toBe("DIRECT_MATCH");
    expect(level12.formula?.map((part) => [part.code, part.grams])).toEqual([["12/17", 60]]);
    expect(toner.status).toBe("DIRECT_MATCH");
    expect(toner.formula?.map((part) => part.code)).toEqual(["10/18"]);
    expect(chroma.status).toBe("DIRECT_MATCH");
    expect(chroma.formula?.map((part) => part.code)).toEqual(["901"]);
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.formula).toBeNull();
    expect(repigmentation.oxidantGrams).toBeNull();
    expect(repigmentation.explanation).toEqual(["النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة."]);
  });

  it("keeps existing condition barriers and leaves an omitted positive weight on the existing dye path", () => {
    const noWeight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection: "/44", correctorReinforcement: "LIGHT" }, null);
    const existingNoWeight = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, targetReflection: "/44" }, null);
    expect(withoutTrace(noWeight)).toEqual(withoutTrace(existingNoWeight));

    const elastic = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "7", targetReflection: "/44",
      hairCondition: "ELASTIC_OR_BREAKING", correctorReinforcement: "LIGHT" }, 60);
    const damagedLift = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, currentShadeCode: "5", targetReflection: "/44",
      hairCondition: "CLEARLY_DAMAGED", correctorReinforcement: "STRONG" }, 60);
    expect(elastic.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(damagedLift.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(elastic.formula).toBeNull();
    expect(damagedLift.formula).toBeNull();
  });

  it("maps reinforcement correctors using existing catalog shades only", () => {
    const cases = [
      { targetLevel: "7", currentShadeCode: "7", targetReflection: "/1", expectedCorrector: "BLUE" },
      { targetLevel: "7", currentShadeCode: "7", targetReflection: "/11", expectedCorrector: "BLUE" },
      { targetLevel: "9", currentShadeCode: "9", targetReflection: "/17", expectedCorrector: "VIOLET" },
      { targetLevel: "8", currentShadeCode: "8", targetReflection: "/27", expectedCorrector: "VIOLET" },
      { targetLevel: "7", currentShadeCode: "7", targetReflection: "/44", expectedCorrector: "ORANGE" },
      { targetLevel: "6", currentShadeCode: "6", targetReflection: "/5", expectedCorrector: "RED" },
      { targetLevel: "5", currentShadeCode: "5", targetReflection: "/9", expectedCorrector: "ANTI-RED" },
    ];
    for (const item of cases) {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...correctorBase, ...item, correctorReinforcement: "LIGHT" }, 60);
      expect(result.formula?.some((part) => part.code === item.expectedCorrector)).toBe(true);
      expect(result.formula?.some((part) => part.code !== item.expectedCorrector &&
        ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code))).toBe(false);
    }
  });

  it("calculates different corrector doses independently for root and length target levels", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "7", greyPercentage: 0,
      porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "/44", lengthsTargetLevel: "8", lengthsTargetReflection: "/1",
      correctorReinforcement: "LIGHT",
    }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected independent per-zone intensify results.");
    expect(result.roots.formula.find((part) => part.code === "ORANGE")?.grams).toBe(0.5);
    expect(result.lengths.formula.find((part) => part.code === "BLUE")?.grams).toBe(0.75);
    expect(result.totalDyeGrams).toBe(90);
    expect(result.oxidantTotals).toEqual([{ volume: 10, grams: 30 }, { volume: 20, grams: 60 }]);
    expect(result.totalOxidantGrams).toBe(result.roots.oxidantGrams + result.lengths.oxidantGrams);
  });

  it("applies the level-based reinforcement independently to both zones and blocks both when one is elastic", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "7", greyPercentage: 0,
      porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "7", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY",
    };
    const zones = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "/44", correctorReinforcement: "LIGHT" }, roots, lengths);
    expect(zones.executionReady).toBe(true);
    if (!zones.executionReady) throw new Error("Expected eligible two-zone reinforcement.");
    expect(zones.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7/44", 29.5], ["ORANGE", 0.5]]);
    expect(zones.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["7/44", 59], ["ORANGE", 1]]);
    expect(zones.totalDyeGrams).toBe(90);
    expect(zones.totalOxidantGrams).toBe(90);
    const blocked = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "/44", correctorReinforcement: "LIGHT" },
      roots, { ...lengths, hairCondition: "ELASTIC_OR_BREAKING" });
    expect(blocked.executionReady).toBe(false);
    expect(blocked.roots).toBeNull();
    expect(blocked.lengths).toBeNull();
    expect(blocked.totalDyeGrams).toBeNull();
    expect(blocked.totalOxidantGrams).toBeNull();
    expect(blocked.applicationInstruction).toBeNull();
  });

});


describe("mixed roots dye and lengths toner or Chroma", () => {
  const roots: EmployeeInputZoneValues = { hairHistory: "NATURAL", currentShadeCode: "5", greyPercentage: 0, porosity: "NORMAL", weight: 30, stubbornGrey: false, hairCondition: "HEALTHY" };
  const tonerLengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", greyPercentage: 0, porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY", longHairDilution: false };
  const chromaLengths: EmployeeInputZoneValues = { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", greyPercentage: 0, porosity: "NORMAL", weight: 40, stubbornGrey: false, hairCondition: "HEALTHY" };

  it("keeps omitted and explicit dye lengths identical", () => {
    const omitted = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL" }, roots, { ...roots, weight: 60 });
    const explicit = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "DYE", lengthsTargetLevel: "7", lengthsTargetReflection: "NATURAL" }, roots, { ...roots, weight: 60 });
    expect(explicit).toEqual(omitted);
    if (!explicit.executionReady) throw new Error("Expected existing dye/dye result.");
    expect(explicit.totalOxidantGrams).toBe(90);
  });

  it("derives dye roots and eligible toner lengths with oxygen grouped by strength", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18" }, roots, tonerLengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected mixed toner result.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 28.2], ["BLUE", 1.8]]);
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.roots.oxidantGrams).toBe(30);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.oxidantTotals).toEqual([{ volume: 20, grams: 30 }, { volume: 10, grams: 60 }]);
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 25 دقيقة حطي الأطوال");
  });

    it("blocks mixed zones when Chroma lengths require unavailable 5 Vol", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "CHROMA", lengthsTargetLevel: "CHROMA", lengthsTargetReflection: "901" }, { ...roots, greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING" }, chromaLengths);
    expect(result.executionReady).toBe(false); expect(result.roots).toBeNull(); expect(result.lengths).toBeNull();
    expect(result.blockedZones).toHaveLength(1); expect(result.blockedZones[0]?.status).toBe("NEEDS_CHROMA_ASSESSMENT");
    expect(result.totalDyeGrams).toBeNull(); expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull(); expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull(); expect(result.staggerMinutes).toBeNull(); expect(result.applicationInstruction).toBeNull();
  });it("uses 10 Vol for Chroma at current level 10 only when the existing rule selects it", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "CHROMA", lengthsTargetLevel: "CHROMA", lengthsTargetReflection: "901" }, roots, { ...chromaLengths, currentShadeCode: "10" });
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected eligible Chroma.");
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantGrams).toBe(40);
  });

  it("applies reinforcement only to roots and not to toner lengths", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "/44", correctorReinforcement: "LIGHT", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/71" }, { ...roots, currentShadeCode: "7" }, tonerLengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected mixed reinforcement result.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7/44", 29.5], ["ORANGE", 0.5]]);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["10/71", 60]]);
  });

  it("blocks all work when toner lengths are not eligible", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18" }, roots, { ...tonerLengths, currentShadeCode: "7" });
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones).toMatchObject([{ zone: "الأطوال", status: "NEEDS_TONER_ASSESSMENT", explanation: ["المستوى الحالي خارج نطاق أهلية التونر؛ يلزم تقييم تونر قبل تحديد أي خلطة."] }]);
  });

  it("blocks all work when Chroma lengths are not previously lightened", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "CHROMA", lengthsTargetLevel: "CHROMA", lengthsTargetReflection: "901" }, roots, { ...chromaLengths, hairHistory: "NATURAL" });
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones).toMatchObject([{ zone: "الأطوال", status: "NEEDS_CHROMA_ASSESSMENT", explanation: ["الكروما في هذا المسار مخصصة للشعر المسحوب أو المفتّح سابقاً فقط؛ يلزم تقييم كروما."] }]);
  });

  it("blocks mixed toner when roots require repigmentation", () => {
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6", targetReflection: "NATURAL", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18" }, { ...roots, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9" }, tonerLengths);
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    const blocked = result.blockedZones.find((entry) => entry.zone === "الجذور");
    expect(blocked?.explanation).toEqual(["النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة."]);
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
  });

  it("blocks mixed toner completely when lengths are elastic or breaking", () => {
    const result = deriveEmployeeInputZones(
      { serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18" },
      roots,
      { ...tonerLengths, hairCondition: "ELASTIC_OR_BREAKING" },
    );
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones).toMatchObject([{ zone: "الأطوال", status: "NEEDS_CONDITION_ASSESSMENT", explanation: ["وقفي، الشعر مطاطي أو بيقطع وبده تقييم حالة قبل التونر."] }]);
  });
});


describe("employee 0/0 dilution and resistant-grey assistance", () => {
  const dilutionBase: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "NATURAL", currentShadeCode: "7", targetLevel: "7",
    targetReflection: "/38", greyPercentage: 0, porosity: "NORMAL",
    hairCondition: "HEALTHY",
  };

  it.each([
    ["LIGHT_DILUTION", 12, 48],
    ["STRONG_DILUTION", 30, 30],
  ] as const)("allocates %s while preserving the original formula proportions", (zeroZeroUse, expectedZeroZero, expectedOriginal) => {
    const original = deriveEmployeeInput(dilutionBase, 60);
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dilutionBase, zeroZeroUse }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.find((part) => part.code === "0/0")?.grams).toBe(expectedZeroZero);
    expect(result.formula?.filter((part) => part.code !== "0/0").reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(expectedOriginal);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(result.formula?.filter((part) => part.code !== "0/0").map((part) => part.grams))
      .toEqual(original.formula?.map((part) => Number(((part.grams ?? 0) * expectedOriginal / 60).toFixed(1))));
    expect(result.oxidantGrams).toBe(expectedOriginal + expectedZeroZero * 2);
    expect(result.oxidantVolume).toBe(original.oxidantVolume);
    expect([result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([original.processingTimeMin, original.processingTimeMax, original.processingCheckpointMinutes]);
    expect(result.salonNote).toContain("أخف وأفتح");
    expectWeightConservation(result, 60);
  });

  it("adds 5g 0/0 to the existing stubborn-grey mix and recalculates oxygen at 1:2", () => {
    const original = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
      stubbornGrey: true, hairCondition: "HEALTHY",
    }, 50);
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
      stubbornGrey: true, hairCondition: "HEALTHY", zeroZeroUse: "RESISTANT_GREY",
    }, 50);
    expect(original.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 50]]);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 45], ["0/0", 5]]);
    expect(result.formula?.filter((part) => part.code !== "0/0").reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(45);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(50);
    expect(result.oxidantGrams).toBe(55);
    expect(result.oxidantVolume).toBe(original.oxidantVolume);
    expect([result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([original.processingTimeMin, original.processingTimeMax, original.processingCheckpointMinutes]);
    expect(result.salonNote).toContain("0/0 للمساعدة على اختراق الشيب العنيد");
    expect(result.salonNote).toContain("دون وعد بتغطية كاملة");
    expectWeightConservation(result, 50);
  });

  it("preserves the Resistant Grey corrector/0-0 assessment reason and emits no mix, oxygen or timer", () => {
    const result = deriveEmployeeInput({
      serviceType: "DYE",
      hairHistory: "NATURAL",
      currentShadeCode: "4",
      targetLevel: "7",
      targetReflection: "NATURAL",
      greyPercentage: 50,
      greyCoverageStrategy: "GREY_BLENDING",
      porosity: "NORMAL",
      stubbornGrey: true,
      hairCondition: "HEALTHY",
      zeroZeroUse: "RESISTANT_GREY",
    }, 50);

    expect(result.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.trace?.outcome.reasonCode).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.explanation).toContain("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.trace?.mix).toBeNull();
    expect(result.trace?.timer).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps omitted and explicit بدون selections exactly identical", () => {
    const omitted = deriveEmployeeInput(dilutionBase, 60);
    const explicit = deriveEmployeeInput({ serviceType: "DYE", ...dilutionBase, zeroZeroUse: "NONE" }, 60);
    expect(explicit).toEqual(omitted);
    expect(explicit.formula?.some((part) => part.code === "0/0")).toBe(false);
  });

  const dilutionBlockCases: Array<[string, EmployeeInputValues, string]> = [
    ["grey blocks dilution", { ...dilutionBase, greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING", zeroZeroUse: "LIGHT_DILUTION" }, "تخفيف اللون متاح لما تكون نسبة الشيب 0% فقط."],
    ["darker target blocks dilution", { ...dilutionBase, currentShadeCode: "8", targetLevel: "7", zeroZeroUse: "LIGHT_DILUTION" }, "تخفيف اللون ما بناسب هدف أغمق من اللون الحالي."],
    ["clearly damaged hair blocks dilution", { ...dilutionBase, hairCondition: "CLEARLY_DAMAGED", zeroZeroUse: "LIGHT_DILUTION" }, "الشعر متضرر بوضوح؛ يلزم تقييم حالته قبل استعمال 0/0."],
    ["high porosity blocks dilution", { ...dilutionBase, porosity: "HIGH", zeroZeroUse: "LIGHT_DILUTION" }, "المسامية العالية بدها تقييم قبل تخفيف اللون."],
    ["reinforcement blocks dilution", { ...dilutionBase, correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" }, "ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة."],
    ["automatic corrector blocks dilution", { ...dilutionBase, currentShadeCode: "4/3", targetLevel: "7", targetReflection: "/85", zeroZeroUse: "LIGHT_DILUTION" }, "الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة."],
  ];
  it.each(dilutionBlockCases)("%s without any executable details", (_label, values, message) => {
    const result = deriveEmployeeInput(values, 60);
    expect(result.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.explanation).toContain(message);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  const resistantGreyBlockCases: Array<[string, EmployeeInputValues, string]> = [
    ["without stubborn-grey activation", { hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", hairCondition: "HEALTHY", stubbornGrey: false, zeroZeroUse: "RESISTANT_GREY" }, "مساعدة الشيب العنيد بدها شيب موجود وخيار الشيب العنيد مفعّل."],
    ["without grey", { hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", stubbornGrey: true, zeroZeroUse: "RESISTANT_GREY" }, "مساعدة الشيب العنيد بدها شيب موجود وخيار الشيب العنيد مفعّل."],
    ["with clearly damaged hair", { hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", hairCondition: "CLEARLY_DAMAGED", stubbornGrey: true, zeroZeroUse: "RESISTANT_GREY" }, "الشعر متضرر بوضوح؛ يلزم تقييم حالته قبل استعمال 0/0."],
    ["with reflection reinforcement", { hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", hairCondition: "HEALTHY", stubbornGrey: true, correctorReinforcement: "LIGHT", zeroZeroUse: "RESISTANT_GREY" }, "ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة."],
  ];
  it.each(resistantGreyBlockCases)("blocks resistant-grey assistance %s without execution details", (_label, values, message) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...values }, 50);
    expect(result.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.explanation).toContain(message);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
  });

  it("dilutes lengths only and keeps roots and grouped oxygen totals independent", () => {
    const result = deriveEmployeeInputZones(
      { serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsTargetLevel: "7", lengthsTargetReflection: "/38" },
      { hairHistory: "NATURAL", currentShadeCode: "5", greyPercentage: 0, porosity: "NORMAL", weight: 50, hairCondition: "HEALTHY" },
      { hairHistory: "NATURAL", currentShadeCode: "7", greyPercentage: 0, porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY", zeroZeroUse: "STRONG_DILUTION" },
    );
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected eligible two-zone result.");
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 47], ["BLUE", 3]]);
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.roots.oxidantGrams).toBe(50);
    expect(result.roots.processingTimeMin).toBe(35);
    expect(result.roots.processingTimeMax).toBe(40);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["7/38", 30], ["0/0", 30]]);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantGrams).toBe(90);
    expect(result.lengths.processingTimeMin).toBe(20);
    expect(result.lengths.processingTimeMax).toBe(20);
    expect(result.totalDyeGrams).toBe(110);
    expect(result.productTotals).toEqual([
      { code: "7", grams: 47 },
      { code: "BLUE", grams: 3 },
      { code: "7/38", grams: 30 },
      { code: "0/0", grams: 30 },
    ]);
    expect(result.oxidantTotals).toEqual([{ volume: 20, grams: 50 }, { volume: 10, grams: 90 }]);
    expect(result.staggerMinutes).toBe(20);
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");
  });

  it("keeps resistant-grey roots separate from toner lengths in a mixed service", () => {
    const result = deriveEmployeeInputZones(
      { serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL", lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18" },
      { hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", weight: 50, stubbornGrey: true, hairCondition: "HEALTHY", zeroZeroUse: "RESISTANT_GREY" },
      { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", greyPercentage: 0, porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY" },
    );
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected mixed roots and toner result.");
    const originalRoots = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL", stubbornGrey: true, hairCondition: "HEALTHY",
    }, 50);
    expect(originalRoots.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 50]]);
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 45], ["0/0", 5]]);
    expect(result.roots.oxidantGrams).toBe(55);
    expect(result.roots.oxidantVolume).toBe(20);
    expect(result.roots.processingTimeMin).toBe(35);
    expect(result.roots.processingTimeMax).toBe(40);
    expect(result.roots.processingCheckpointMinutes).toBe(35);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.lengths.processingTimeMin).toBe(20);
    expect(result.lengths.processingTimeMax).toBe(20);
    expect(result.lengths.processingCheckpointMinutes).toBe(10);
    expect(result.totalDyeGrams).toBe(110);
    expect(result.productTotals).toEqual([
      { code: "7", grams: 45 }, { code: "0/0", grams: 5 }, { code: "10/18", grams: 60 },
    ]);
    expect(result.oxidantTotals).toEqual([
      { volume: 20, grams: 55 }, { volume: 10, grams: 60 },
    ]);
    expect(result.staggerMinutes).toBe(25);
    expect(result.startOrder).toBe("ROOTS_FIRST");
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 25 دقيقة حطي الأطوال");
  });

  it("ignores a stale hidden 0/0 choice on toner and preserves the toner result", () => {
    const result = deriveEmployeeInput({
      hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", targetLevel: "10",
      targetReflection: "/18", greyPercentage: 0, porosity: "NORMAL",
      serviceType: "TONER", zeroZeroUse: "STRONG_DILUTION",
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.formula?.some((part) => part.code === "0/0")).toBe(false);
    expect(result.oxidantVolume).toBe(10);
    expect(result.oxidantGrams).toBe(60);
  });

  it("keeps 0/0 out of level-12 formulas", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "12",
      targetReflection: "/17", greyPercentage: 0, porosity: "NORMAL",
      zeroZeroUse: "STRONG_DILUTION",
    }, 60);
    expect(result.formula?.some((part) => part.code === "0/0")).toBe(false);
  });
});


describe("employee 0/0 lightening enhancement", () => {
  const dyed: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "NATURAL", currentShadeCode: "7/44", targetLevel: "7",
    targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
    unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
  };
  it.each([
    { currentShadeCode: "4", targetReflection: "NATURAL", expectedTarget: "7", expectedCorrector: "BLUE" },
    { currentShadeCode: "5", targetReflection: "/38", expectedTarget: "7/38", expectedCorrector: "BLUE" },
  ])("keeps the automatic corrector in the original formula for $currentShadeCode to level 7", ({ currentShadeCode, targetReflection, expectedTarget, expectedCorrector }) => {
    const base: EmployeeInputValues = {
      serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode, targetLevel: "7",
      targetReflection, greyPercentage: 0, porosity: "NORMAL",
      hairCondition: "HEALTHY",
    };
    const original = deriveEmployeeInput(base, 60);
    const enhanced = deriveEmployeeInput({ ...base, zeroZeroUse: "LIGHTENING_ENHANCEMENT" }, 60);
    expect(original.formula?.map((part) => part.code)).toContain(expectedCorrector);
    expect(original.formula?.map((part) => [part.code, part.grams])).toEqual([[expectedTarget, 56.4], ["BLUE", 3.6]]);
    expect(original.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(enhanced.status).toBe("DIRECT_MATCH");
    expect(enhanced.formula?.map((part) => part.code)).toContain(expectedCorrector);
    expect(enhanced.formula?.map((part) => part.code).filter((code) => code === expectedCorrector)).toHaveLength(1);
    expect(enhanced.formula?.find((part) => part.code === "0/0")?.grams).toBe(10);
    const scaledOriginal = enhanced.formula?.filter((part) => part.code !== "0/0") ?? [];
    expect(scaledOriginal.map((part) => [part.code, part.grams])).toEqual([[expectedTarget, 47], ["BLUE", 3]]);
    expect(scaledOriginal.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(50);
    expect(enhanced.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    for (const part of original.formula ?? []) {
      const scaled = scaledOriginal.find((candidate) => candidate.code === part.code);
      expect(scaled?.grams).toBeCloseTo((part.grams ?? 0) * 5 / 6, 1);
    }
    const originalCorrector = original.formula?.find((part) => part.code === expectedCorrector);
    const scaledCorrector = scaledOriginal.find((part) => part.code === expectedCorrector);
    expect(scaledCorrector?.grams).toBeCloseTo((originalCorrector?.grams ?? 0) * 5 / 6, 1);
    expect(enhanced.oxidantGrams).toBe(70);
    expect(enhanced.oxidantVolume).toBe(original.oxidantVolume);
    expect([enhanced.processingTimeMin, enhanced.processingTimeMax, enhanced.processingCheckpointMinutes])
      .toEqual([original.processingTimeMin, original.processingTimeMax, original.processingCheckpointMinutes]);
    expect(enhanced.approvedForFormulaExecution).toBe(false);
    expectWeightConservation(enhanced, 60);
  });

  const ineligibleEnhancementCases: EmployeeInputValues[] = [
    { hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 10, porosity: "NORMAL", hairCondition: "HEALTHY", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 0, porosity: "HIGH", hairCondition: "HEALTHY", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 0, porosity: "UNKNOWN", hairCondition: "HEALTHY", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "CLEARLY_DAMAGED", targetLevel: "7", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", targetLevel: "5", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
    { hairHistory: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", targetLevel: "8", currentShadeCode: "4", targetReflection: "NATURAL", zeroZeroUse: "LIGHTENING_ENHANCEMENT" },
  ];
  it.each(ineligibleEnhancementCases)("blocks ineligible lightening enhancement without execution output: $hairHistory / $currentShadeCode to $targetLevel", (values) => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...values,
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("scales 5/0 to 7/38 lightening enhancement to 50g original plus 10g 0/0 and 70g developer", () => {
    const original = deriveEmployeeInput({ serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7", targetReflection: "/38", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" }, 60);
    const enhanced = deriveEmployeeInput({ serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7", targetReflection: "/38", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", zeroZeroUse: "LIGHTENING_ENHANCEMENT" }, 60);
    expect(original.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(enhanced.status).toBe("DIRECT_MATCH");
    expect(enhanced.formula?.map((part) => [part.code, part.grams])).toEqual([["7/38", 47], ["BLUE", 3], ["0/0", 10]]);
    expect(enhanced.formula?.filter((part) => part.code !== "0/0").reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(50);
    expect(enhanced.formula?.find((part) => part.code === "0/0")?.grams).toBe(10);
    expect(enhanced.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(enhanced.oxidantGrams).toBe(70);
    expect(enhanced.oxidantVolume).toBe(20);
    expect(enhanced.oxidantVolume).toBe(original.oxidantVolume);
    expect([enhanced.processingTimeMin, enhanced.processingTimeMax, enhanced.processingCheckpointMinutes]).toEqual([35, 40, 35]);
    expect([enhanced.processingTimeMin, enhanced.processingTimeMax, enhanced.processingCheckpointMinutes]).toEqual([original.processingTimeMin, original.processingTimeMax, original.processingCheckpointMinutes]);
    expect(enhanced.approvedForFormulaExecution).toBe(false);
    expectWeightConservation(enhanced, 60);
  });

  it("allows dry or slightly damaged hair and preserves its reduced automatic corrector when enhanced", () => {
    const base: EmployeeInputValues = {
      serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
      hairCondition: "DRY_OR_SLIGHTLY_DAMAGED",
    };
    const original = deriveEmployeeInput(base, 60);
    const enhanced = deriveEmployeeInput({ ...base, zeroZeroUse: "LIGHTENING_ENHANCEMENT" }, 60);
    expect(original.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 58.2], ["BLUE", 1.8]]);
    expect(enhanced.status).toBe("DIRECT_MATCH");
    expect(enhanced.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 48.5], ["BLUE", 1.5], ["0/0", 10]]);
    expect(enhanced.oxidantGrams).toBe(70);
    expect(enhanced.oxidantVolume).toBe(30);
    expect([enhanced.processingTimeMin, enhanced.processingTimeMax, enhanced.processingCheckpointMinutes]).toEqual([40, 45, 40]);
    expect(enhanced.approvedForFormulaExecution).toBe(false);
    expectWeightConservation(enhanced, 60);
  });

  const dilutionUses: NonNullable<EmployeeInputValues["zeroZeroUse"]>[] = ["LIGHT_DILUTION", "STRONG_DILUTION"];
  it("allows LOW porosity with healthy hair and preserves the full automatic corrector when enhanced", () => {
    const enhanced = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 0, porosity: "LOW",
      hairCondition: "HEALTHY", zeroZeroUse: "LIGHTENING_ENHANCEMENT",
    }, 60);
    expect(enhanced.status).toBe("DIRECT_MATCH");
    expect(enhanced.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 47], ["BLUE", 3], ["0/0", 10]]);
    expect(enhanced.oxidantGrams).toBe(70);
    expect(enhanced.oxidantVolume).toBe(30);
    expect([enhanced.processingTimeMin, enhanced.processingTimeMax, enhanced.processingCheckpointMinutes]).toEqual([40, 45, 40]);
    expect(enhanced.approvedForFormulaExecution).toBe(false);
    expectWeightConservation(enhanced, 60);
  });

  it.each(dilutionUses)(
    "blocks automatic corrector coexistence with %s while preserving the prior block",
    (zeroZeroUse) => {
      const result = deriveEmployeeInput({ serviceType: "DYE",
        hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
        targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
        hairCondition: "HEALTHY", zeroZeroUse,
      }, 60);
      expect(result.status).toBe("يلزم تقييم قبل استعمال 0/0");
      expect(result.explanation).toContain("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
      expect(result.formula).toBeNull();
      expect(result.mixingRatio).toBeNull();
      expect(result.oxidantGrams).toBeNull();
      expect(result.oxidantVolume).toBeNull();
      expect(result.processingTimeMin).toBeNull();
      expect(result.processingTimeMax).toBeNull();
      expect(result.processingCheckpointMinutes).toBeNull();
    },
  );

  it.each([
    { targetReflection: "/00", zeroZeroUse: "LIGHT_DILUTION" as const, expected: [["7/00", 45.2], ["BLUE", 2.8], ["0/0", 12]] },
    { targetReflection: "/00", zeroZeroUse: "STRONG_DILUTION" as const, expected: [["7/00", 28.25], ["BLUE", 1.75], ["0/0", 30]] },
    { targetReflection: "/1", zeroZeroUse: "LIGHT_DILUTION" as const, expected: [["7/1", 46.6], ["BLUE", 1.4], ["0/0", 12]] },
  ])("scales diagnosed neutralization after $zeroZeroUse for $targetReflection", ({ targetReflection, zeroZeroUse, expected }) => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, currentShadeCode: "6", targetLevel: "7", targetReflection, zeroZeroUse,
    }, 60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual(expected);
    expectWeightConservation(result, 60);
    const zeroZeroGrams = result.formula?.find((part) => part.code === "0/0")?.grams ?? 0;
    const originalDyeGrams = result.formula?.filter((part) => part.code !== "0/0").reduce((sum, part) => sum + (part.grams ?? 0), 0) ?? 0;
    expect(result.oxidantGrams).toBe(originalDyeGrams + zeroZeroGrams * 2);
    expect(result.oxidantVolume).toBe(10);
    expect([result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes]).toEqual([20, 20, 15]);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps diagnosed neutralization with lightening enhancement explicitly blocked for assessment", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, currentShadeCode: "4", targetLevel: "7", targetReflection: "NATURAL",
      zeroZeroUse: "LIGHTENING_ENHANCEMENT",
    }, 60);
    expect(result.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(result.explanation).toEqual(["ما بنجمع تصحيح الانعكاس المشخّص مع تقوية التفتيح بـ0/0 بنفس الخلطة؛ يلزم تقييم."]);
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
  });

  it("blocks resistant-grey assistance when its target shade requires an automatic corrector", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
      stubbornGrey: true, hairCondition: "HEALTHY", zeroZeroUse: "RESISTANT_GREY",
    }, 60);
    expect(result.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.explanation).toContain("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.trace?.outcome.reasonCode).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(result.trace?.mix).toBeNull();
    expect(result.trace?.timer).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("keeps manual reflection reinforcement blocked with lightening enhancement", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
      targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
      hairCondition: "HEALTHY", correctorReinforcement: "LIGHT",
      zeroZeroUse: "LIGHTENING_ENHANCEMENT",
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.processingTimeMin).toBeNull();
  });
});


describe("employee 0/0 lightening enhancement zone acceptance", () => {
  const roots: EmployeeInputZoneValues = {
    hairHistory: "NATURAL", currentShadeCode: "4", greyPercentage: 0,
    porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
    zeroZeroUse: "LIGHTENING_ENHANCEMENT",
  };

  function expectScaledOriginal(
    original: ReturnType<typeof deriveEmployeeInput>,
    enhanced: ReturnType<typeof deriveEmployeeInput>,
    weight: number,
  ): void {
    const originalParts = original.formula ?? [];
    const scaledParts = (enhanced.formula ?? []).filter((part) => part.code !== "0/0");
    const expected = originalParts.map((part) => Math.round(((part.grams ?? 0) * 5 / 6) * 10) / 10);
    const expectedTotal = expected.reduce((sum, grams) => sum + grams, 0);
    const difference = Number((weight * 5 / 6 - expectedTotal).toFixed(1));
    const largestIndex = expected.reduce((largest, grams, index, all) =>
      grams > (all[largest] ?? 0) ? index : largest, 0);
    if (expected.length > 0) expected[largestIndex] = Number(((expected[largestIndex] ?? 0) + difference).toFixed(1));
    expect(scaledParts.map((part) => [part.code, part.grams])).toEqual(
      originalParts.map((part, index) => [part.code, expected[index]]),
    );
    expect(scaledParts.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(50);
    expect(enhanced.formula?.find((part) => part.code === "0/0")?.grams).toBe(10);
  }

  it("derives independent 4/0→7/0 enhanced roots and 6/0→7/38 ordinary lengths with separate totals and checkpoints", () => {
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
      zeroZeroUse: "NONE",
    };
    const rootOriginal = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL",
      lengthsTargetLevel: "7", lengthsTargetReflection: "/38",
    }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected both dye zones to be executable.");
    expectScaledOriginal(rootOriginal, result.roots, 60);
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 47], ["BLUE", 3], ["0/0", 10]]);
    expect(result.roots.formula.filter((part) => part.code === "BLUE")).toHaveLength(1);
    expect(result.roots.oxidantGrams).toBe(70);
    expect(result.roots.oxidantVolume).toBe(30);
    expect([result.roots.processingTimeMin, result.roots.processingTimeMax, result.roots.processingCheckpointMinutes]).toEqual([40, 45, 40]);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["7/38", 60]]);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect([result.lengths.processingTimeMin, result.lengths.processingTimeMax, result.lengths.processingCheckpointMinutes]).toEqual([20, 20, 15]);
    expect(result.totalDyeGrams).toBe(120);
    expect(result.productTotals).toEqual([
      { code: "7", grams: 47 }, { code: "BLUE", grams: 3 }, { code: "0/0", grams: 10 },
      { code: "7/38", grams: 60 },
    ]);
    expect(result.oxidantTotals).toEqual([{ volume: 30, grams: 70 }, { volume: 10, grams: 60 }]);
    expect(result.totalOxidantGrams).toBe(130);
    expect(result.startOrder).toBe("ROOTS_FIRST");
    expect(result.staggerMinutes).toBe(25);
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 25 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");
  });

  it("derives enhanced 4/0→7/0 roots with 9/0→10/18 toner lengths and staggered mixed-service checkpoints", () => {
    const tonerLengths: EmployeeInputZoneValues = {
      serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9",
      greyPercentage: 0, porosity: "NORMAL", weight: 60, stubbornGrey: false,
      hairCondition: "HEALTHY",
    };
    const rootOriginal = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    }, 60);
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL",
      lengthsServiceType: "TONER", lengthsTargetLevel: "10", lengthsTargetReflection: "/18",
    }, roots, tonerLengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected enhanced roots and eligible toner lengths.");
    expectScaledOriginal(rootOriginal, result.roots, 60);
    expect(result.roots.formula.map((part) => [part.code, part.grams])).toEqual([["7", 47], ["BLUE", 3], ["0/0", 10]]);
    expect(result.roots.oxidantGrams).toBe(70);
    expect(result.roots.oxidantVolume).toBe(30);
    expect([result.roots.processingTimeMin, result.roots.processingTimeMax, result.roots.processingCheckpointMinutes]).toEqual([40, 45, 40]);
    expect(result.lengths.formula.map((part) => [part.code, part.grams])).toEqual([["10/18", 60]]);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.lengths.oxidantVolume).toBe(10);
    expect([result.lengths.processingTimeMin, result.lengths.processingTimeMax, result.lengths.processingCheckpointMinutes]).toEqual([20, 20, 10]);
    expect(result.totalDyeGrams).toBe(120);
    expect(result.productTotals).toEqual([
      { code: "7", grams: 47 }, { code: "BLUE", grams: 3 }, { code: "0/0", grams: 10 },
      { code: "10/18", grams: 60 },
    ]);
    expect(result.oxidantTotals).toEqual([{ volume: 30, grams: 70 }, { volume: 10, grams: 60 }]);
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.startOrder).toBe("ROOTS_FIRST");
    expect(result.staggerMinutes).toBe(30);
    expect(result.applicationInstruction).toBe("بلشي بالجذور، وبعد 30 دقيقة حطي الأطوال");
  });
});

describe("employee 0/0 resistant-grey automatic-corrector zone gate", () => {
  it("blocks roots with automatic-corrector requirements before returning any zone totals", () => {
    const result = deriveEmployeeInputZones(
      { targetLevel: "7", targetReflection: "NATURAL" },
      {
        serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "4", greyPercentage: 50, greyCoverageStrategy: "GREY_BLENDING",
        porosity: "NORMAL", weight: 60, stubbornGrey: true, hairCondition: "HEALTHY",
        zeroZeroUse: "RESISTANT_GREY",
      },
      {
        hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
        porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
      },
    );
    expect(result.executionReady).toBe(false);
    expect(result.roots).toBeNull();
    expect(result.lengths).toBeNull();
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
    expect(result.startOrder).toBeNull();
    expect(result.staggerMinutes).toBeNull();
    expect(result.applicationInstruction).toBeNull();
    expect(result.blockedZones?.[0]?.explanation).toContain("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
  });
});

describe("employee 0/0 lightening enhancement blocking matrix", () => {
  const valid: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7",
    targetReflection: "NATURAL", greyPercentage: 0, greyCoverageStrategy: "GREY_BLENDING", porosity: "NORMAL",
    hairCondition: "HEALTHY", stubbornGrey: false, zeroZeroUse: "LIGHTENING_ENHANCEMENT",
  };
  const cases: Array<{ name: string; values: EmployeeInputValues; message: string }> = [
    { name: "previous cosmetic colour", values: { ...valid, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE" }, message: "تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة." },
    { name: "previous lightening", values: { ...valid, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE" }, message: "تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة." },
    { name: "10 percent grey", values: { ...valid, greyPercentage: 10 }, message: "تقوية التفتيح غير متاحة مع وجود شيب؛ يلزم اختيار مسار الصبغة المناسب دون 0/0." },
    { name: "one-level lift", values: { ...valid, currentShadeCode: "6" }, message: "تقوية التفتيح لا تُستخدم لرفع مستوى واحد؛ يلزم فرق مستويين على الأقل." },
    { name: "four-level lift", values: { ...valid, targetLevel: "8" }, message: "الهدف يتجاوز نطاق تقوية التفتيح؛ لا تتجاوزي فرق ثلاثة مستويات." },
    { name: "clearly damaged hair", values: { ...valid, hairCondition: "CLEARLY_DAMAGED" }, message: "الشعر متضرر بوضوح؛ تقوية التفتيح غير مناسبة ويلزم تقييم حالة الشعر أولاً." },
    { name: "elastic or breaking hair", values: { ...valid, hairCondition: "ELASTIC_OR_BREAKING" }, message: "الشعر مطاطي أو بيقطع؛ ممنوع تقوية التفتيح ويلزم تقييم وعلاج قبل أي خلطة." },
    { name: "high porosity", values: { ...valid, porosity: "HIGH" }, message: "المسامية العالية لا تناسب تقوية التفتيح؛ يلزم تقييم الشعر قبل تحديد الخلطة." },
    { name: "unknown porosity", values: { ...valid, porosity: "UNKNOWN" }, message: "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل تقوية التفتيح." },
    { name: "manual reflection reinforcement", values: { ...valid, correctorReinforcement: "LIGHT" }, message: "ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة." },
    { name: "stubborn-grey control enabled", values: { ...valid, stubbornGrey: true }, message: "أوقفي خيار الشيب العنيد قبل تقوية التفتيح؛ لا يجتمع المساران في المنطقة نفسها." },
    { name: "repigmentation pathway", values: { ...valid, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", targetLevel: "6" }, message: "النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة." },
  ];

  it.each(cases)("blocks $name with its salon-facing reason and no executable output", ({ values, message }) => {
    const result = deriveEmployeeInput(values, 60);
    const repigmentationOnly = values.hairHistory === "PREVIOUSLY_LIGHTENED" && values.currentShadeCode === "9" && values.targetLevel === "6";
    expect(result.status).toBe(repigmentationOnly ? "NEEDS REPIGMENTATION ASSESSMENT" : "يلزم تقييم قبل استعمال 0/0");
    expect(result.explanation).toContain(message);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    const zones = deriveEmployeeInputZones(
      { serviceType: "DYE", targetLevel: values.targetLevel, targetReflection: values.targetReflection },
      {
        hairHistory: values.hairHistory, currentShadeCode: values.currentShadeCode,
        greyPercentage: values.greyPercentage, porosity: values.porosity, weight: 60,
        ...(values.stubbornGrey !== undefined ? { stubbornGrey: values.stubbornGrey } : {}),
        ...(values.hairCondition !== undefined ? { hairCondition: values.hairCondition } : {}),
        ...(values.zeroZeroUse !== undefined ? { zeroZeroUse: values.zeroZeroUse } : {}),
        ...(values.correctorReinforcement !== undefined ? { correctorReinforcement: values.correctorReinforcement } : {}),
      },
      {
        hairHistory: "NATURAL", currentShadeCode: "6", greyPercentage: 0,
        porosity: "NORMAL", weight: 60, stubbornGrey: false, hairCondition: "HEALTHY",
      },
    );
    expect(zones.executionReady).toBe(false);
    expect(zones.roots).toBeNull();
    expect(zones.lengths).toBeNull();
    expect(zones.totalDyeGrams).toBeNull();
    expect(zones.totalOxidantGrams).toBeNull();
    expect(zones.productTotals).toBeNull();
    expect(zones.oxidantTotals).toBeNull();
    expect(zones.startOrder).toBeNull();
    expect(zones.staggerMinutes).toBeNull();
    expect(zones.applicationInstruction).toBeNull();
  });
});


describe("employee clear gloss service", () => {
  const base: EmployeeInputValues = { serviceType: "CLEAR_GLOSS", hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "", targetReflection: "", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" };
  const message = "هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.";
  const previouslyLightened: EmployeeInputValues = { ...base, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10" };
  const previouslyColored: EmployeeInputValues = { ...base, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/38", greyPercentage: 50 };
  it.each([
    { name: "natural hair", values: base, weight: 60 },
    { name: "previously lightened hair", values: previouslyLightened, weight: 45 },
    { name: "previously colored hair with grey", values: previouslyColored, weight: 60 },
  ])("blocks $name without execution fields", ({ values, weight }) => {
    const result = deriveEmployeeInput(values, weight);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION"); expect(result.blockingReason).toBe("UNAVAILABLE_OXIDANT_VOLUME"); expect(result.explanation).toEqual([message]);
    expect(result.formula).toBeNull(); expect(result.mixingRatio).toBeNull(); expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull(); expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull(); expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });
});
describe("employee fantasy pastel 0/0 service", () => {
  const base: EmployeeInputValues = { serviceType: "FANTASY_PASTEL", hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "10", targetLevel: "LIGHT", targetReflection: "6/5", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" };
  const message = "هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.";
  const fiftyFifty: EmployeeInputValues = { ...base, currentShadeCode: "9", targetLevel: "CLEAR", targetReflection: "7/44", porosity: "LOW", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" };
  it("exposes exactly the approved 20 fantasy pastel catalog codes", () => {
    expect(fantasyPastelShadeOptions).toHaveLength(20);
    expect(fantasyPastelShadeOptions.some((option) => ["8/17", "9/17", "10/17"].includes(option.value))).toBe(false);
  });
  it.each([
    { name: "25/75 pastel", values: base, weight: 60 },
    { name: "50/50 pastel", values: fiftyFifty, weight: 50 },
  ])("blocks $name without execution fields", ({ values, weight }) => {
    const result = deriveEmployeeInput(values, weight);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION"); expect(result.blockingReason).toBe("UNAVAILABLE_OXIDANT_VOLUME"); expect(result.explanation).toEqual([message]);
    expect(result.formula).toBeNull(); expect(result.mixingRatio).toBeNull(); expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull(); expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull(); expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("blocks legacy direct 10/17 selection with the same unavailable-oxidant reason", () => {
    const result = deriveEmployeeInput({ ...base, targetReflection: "10/17" }, 60);
    expect(result.explanation).toEqual([message]); expect(result.formula).toBeNull(); expect(result.oxidantVolume).toBeNull();
  });
});
describe("tone-on-tone 0/0 strands service", () => {
  const toneBase: EmployeeInputValues = { serviceType: "TONE_ON_TONE_STRANDS", hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "SOFT", targetReflection: "6/5", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY" };
  it("offers only same-level and one-level-darker catalog shades and refreshes by current level", () => {
    const levelSix = toneOnToneShadeOptionsForCurrentCode("6").map((option) => option.value);
    expect(levelSix).toContain("6/5"); expect(levelSix).toContain("5/11"); expect(levelSix).not.toContain("7/38");
    expect(levelSix).not.toContain("4/3"); expect(levelSix).not.toContain("12/0"); expect(levelSix).not.toContain("0/0");
    const levelSeven = toneOnToneShadeOptionsForCurrentCode("7").map((option) => option.value);
    expect(levelSeven).toContain("7/44"); expect(levelSeven).toContain("6/7");
    expect(levelSeven).not.toContain("8/34"); expect(levelSeven).not.toContain("5/11");
  });
  it("derives natural level-six soft strands as 30g shade, 30g 0/0 and 60g 10 Vol", () => {
    const result = deriveEmployeeInput(toneBase, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6/5", 30], ["0/0", 30]]);
    expect(result.oxidantVolume).toBe(10); expect(result.oxidantGrams).toBe(60);
    expect(result.processingCheckpointMinutes).toBe(20); expect(result.processingTimeMax).toBe(30);
    expect(result.salonNote).toBe("النتيجة بُعد لوني بنفس المستوى تقريباً؛ مش تفتيح ومش تغطية شيب.");
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("derives cosmetic color with 30% grey as 30g strand shade, 10g 0/0 and 40g 10 Vol", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...toneBase, hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE", currentShadeCode: "7/38", targetReflection: "6/7", targetLevel: "DEFINED", greyPercentage: 30 }, 40);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6/7", 30], ["0/0", 10]]);
    expect(result.oxidantVolume).toBe(10); expect(result.oxidantGrams).toBe(40);
    expect(result.processingCheckpointMinutes).toBe(20); expect(result.processingTimeMax).toBe(30);
    expect(result.salonNote).toContain("مش تفتيح ومش تغطية شيب"); expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("derives previously lightened level-nine dry hair as 25g 8/34, 25g 0/0 and 50g 10 Vol", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...toneBase, hairHistory: "PREVIOUSLY_LIGHTENED", unwantedReflection: "NONE", currentShadeCode: "9", targetReflection: "8/34", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 50);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["8/34", 25], ["0/0", 25]]);
    expect(result.oxidantVolume).toBe(10); expect(result.oxidantGrams).toBe(50);
    expect(result.processingCheckpointMinutes).toBe(20); expect(result.processingTimeMax).toBe(30);
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("ignores stale hidden corrector, reinforcement, 0/0-use and stubborn-grey values completely", () => {
    const clean = deriveEmployeeInput(toneBase, 60);
    const stale = deriveEmployeeInput({ serviceType: "DYE", ...toneBase, correctorReinforcement: "STRONG", zeroZeroUse: "LIGHTENING_ENHANCEMENT", stubbornGrey: true, longHairDilution: true }, 60);
    expect(withoutTrace(stale)).toEqual(withoutTrace(clean));
  });
  it.each(["SOFT", "DEFINED"])("conserves rounded component grams and uses total input weight for oxygen at %s strength", (strength) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...toneBase, targetLevel: strength }, 33.3);
    const components = result.formula ?? [];
    expect(components[0]?.grams).toBe(strength === "SOFT" ? 16.7 : 25);
    expect(components[1]?.grams).toBe(strength === "SOFT" ? 16.6 : 8.3);
    expect(components.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBeCloseTo(33.3, 8);
    expect(result.oxidantGrams).toBe(33.3); expect(result.oxidantVolume).toBe(10);
  });
  const blockedCases: Array<{ name: string; values: EmployeeInputValues; message: string }> = [
    { name: "lighter target", values: { ...toneBase, targetReflection: "7/38" }, message: "هاي خصل تفتيح، مش tone-on-tone؛ اختاري درجة بنفس المستوى أو أغمق بدرجة وحدة." },
    { name: "more than one level darker", values: { ...toneBase, currentShadeCode: "7", targetReflection: "5/5" }, message: "الفرق أكبر من درجة وحدة بيطلع خصل غامقة قوية، مش tone-on-tone." },
    { name: "missing, level twelve or 0/0 target", values: { ...toneBase, targetReflection: "12/0" }, message: "اختاري درجة خصل موجودة بنفس المستوى أو أغمق بدرجة وحدة." },
    { name: "high porosity", values: { ...toneBase, porosity: "HIGH" }, message: "المسامية عالية؛ خصل tone-on-tone بدها تقييم قبل التطبيق." },
    { name: "unknown porosity", values: { ...toneBase, porosity: "UNKNOWN" }, message: "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل خصل tone-on-tone." },
    { name: "clearly damaged", values: { ...toneBase, hairCondition: "CLEARLY_DAMAGED" }, message: "الشعر متضرر بوضوح؛ ما بنعمل خصل tone-on-tone قبل تقييم حالته." },
    { name: "elastic or breaking", values: { ...toneBase, hairCondition: "ELASTIC_OR_BREAKING" }, message: "الشعر مطاطي أو بيقطع؛ ممنوع خصل tone-on-tone ويلزم تقييم وعلاج قبل أي خلطة." },
  ];
  for (const scenario of blockedCases) it(`blocks ${scenario.name} with the exact message and no execution fields`, () => {
    const result = deriveEmployeeInput(scenario.values, 60);
    expect(result.explanation).toEqual([scenario.message]); expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull(); expect(result.oxidantGrams).toBeNull(); expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull(); expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull(); expect(result.approvedForFormulaExecution).toBe(false);
  });
  it.each(["unknown", "level twelve", "0/0"])("rejects an invalid %s target", (target) => {
    const targetCode = target === "unknown" ? "99/99" : target === "level twelve" ? "12/0" : "0/0";
    const result = deriveEmployeeInput({ serviceType: "DYE", ...toneBase, targetReflection: targetCode }, 60);
    expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.explanation).toEqual(["اختاري درجة خصل موجودة بنفس المستوى أو أغمق بدرجة وحدة."]);
  });
});

describe("guarded 0/0 colour removal service", () => {
  const base: EmployeeInputValues = {
    serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE",
    currentShadeCode: "6", targetLevel: "12", targetReflection: "12/17",
    greyPercentage: 20, porosity: "NORMAL", hairCondition: "HEALTHY",
    zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true,
  };
  it("derives light removal for level six with 20% grey at 40g 0/0", () => {
    const result = deriveEmployeeInput(base, 40);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["0/0", 40]]);
    expect(result.oxidantGrams).toBe(80); expect(result.oxidantVolume).toBe(20);
    expect(result.mixingRatio).toBe("1:2"); expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.processingTimeMax).toBe(25);
    expect(result.salonNote).toBe("بيخفف اللون الصناعي تدريجياً؛ مش سحب لون ومش مضمون يوصل لدرجة معينة.");
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("derives stronger removal for level five with 35g 0/0", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "5/5", greyPercentage: 0, porosity: "LOW", zeroZeroRemovalStrength: "STRONG" }, 35);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["0/0", 35]]);
    expect(result.oxidantGrams).toBe(70); expect(result.oxidantVolume).toBe(30);
    expect(result.mixingRatio).toBe("1:2"); expect(result.processingCheckpointMinutes).toBe(10);
    expect(result.processingTimeMax).toBe(20); expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("allows slightly dry hair only for light removal", () => {
    const result = deriveEmployeeInput({ ...base, currentShadeCode: "7/38", greyPercentage: 40, hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 30);
    expect(result.formula?.[0]?.grams).toBe(30); expect(result.oxidantGrams).toBe(60);
    expect(result.oxidantVolume).toBe(20); expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.processingTimeMax).toBe(25);
  });
  it("ignores every stale hidden dye control and target field", () => {
    const clean = deriveEmployeeInput(base, 40);
    const stale = deriveEmployeeInput({ ...base, targetLevel: "1", targetReflection: "1/1", correctorReinforcement: "STRONG",
      zeroZeroUse: "LIGHTENING_ENHANCEMENT", stubbornGrey: true, greyCoverageStrategy: "FULL_COVERAGE" }, 40);
    expect(withoutTrace(stale)).toEqual(withoutTrace(clean));
  });
  function expectRounding(strength: "LIGHT" | "STRONG") {
    const result = deriveEmployeeInput({ ...base, zeroZeroRemovalStrength: strength }, 33.3);
    expect(result.formula?.[0]?.grams).toBe(33.3); expect(result.oxidantGrams).toBe(66.6);
    expect(result.mixingRatio).toBe("1:2");
    expect(result.oxidantVolume).toBe(strength === "LIGHT" ? 20 : 30);
    expect(result.processingCheckpointMinutes).toBe(strength === "LIGHT" ? 15 : 10);
    expect(result.processingTimeMax).toBe(strength === "LIGHT" ? 25 : 20);
  }
  it("rounds 33.3g light removal oxygen to 66.6g", () => expectRounding("LIGHT"));
  it("rounds 33.3g strong removal oxygen to 66.6g", () => expectRounding("STRONG"));
  const blockedCases: Array<{ name: string; values: Partial<EmployeeInputValues>; message: string }> = [
    { name: "natural hair", values: { hairHistory: "NATURAL" }, message: "الشعر طبيعي؛ ما في لون صناعي نشيله بـ0/0." },
    { name: "previously lightened hair", values: { hairHistory: "PREVIOUSLY_LIGHTENED" }, message: "الشعر مفتّح مسبقاً؛ إزالة لون 0/0 ممكن تجهده وبدها تقييم قبل أي خلطة." },
    { name: "current level eight", values: { currentShadeCode: "8" }, message: "اللون الحالي فاتح؛ إزالة 0/0 ممكن تجهد الشعر وما تعطي فرق واضح." },
    { name: "unaccepted strand test", values: { strandTestAccepted: false }, message: "اعملي خصلة اختبار أولاً؛ نتيجة إزالة اللون بتختلف حسب تراكم الصبغة." },
    { name: "strong removal on slightly dry hair", values: { zeroZeroRemovalStrength: "STRONG", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, message: "الإزالة الأقوى مع شعر جاف أو متضرر شوي مخاطرة؛ اختاري إزالة خفيفة أو قيّمي الحالة." },
    { name: "high porosity", values: { porosity: "HIGH" }, message: "المسامية عالية؛ إزالة لون 0/0 بدها تقييم قبل التطبيق." },
    { name: "unknown porosity", values: { porosity: "UNKNOWN" }, message: "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل إزالة اللون." },
    { name: "clearly damaged", values: { hairCondition: "CLEARLY_DAMAGED" }, message: "الشعر متضرر بوضوح؛ ما بنعمل إزالة لون 0/0 قبل تقييم حالته." },
    { name: "elastic or breaking", values: { hairCondition: "ELASTIC_OR_BREAKING" }, message: "الشعر مطاطي أو بيقطع؛ ممنوع إزالة لون 0/0 ويلزم تقييم وعلاج قبل أي خلطة." },
  ];
  for (const scenario of blockedCases) it(`blocks ${scenario.name} with exact message and no execution data`, () => {
    const result = deriveEmployeeInput({ ...base, ...scenario.values }, 40);
    expect(result.explanation).toEqual([scenario.message]); expect(result.formula).toBeNull();
    expect(result.mixingRatio).toBeNull(); expect(result.oxidantGrams).toBeNull(); expect(result.oxidantVolume).toBeNull();
    expect(result.processingTimeMin).toBeNull(); expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull(); expect(result.approvedForFormulaExecution).toBe(false);
  });
});

describe("diagnosed unwanted reflection neutralization", () => {
  const dyed: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", targetLevel: "7",
    targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
    unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
  };
  it("neutralizes diagnosed orange at 3.5g BLUE per 60g and preserves total mass", () => {
    const result = deriveEmployeeInput(dyed, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["BLUE", 3.5]]);
    expectWeightConservation(result, 60);
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("halves diagnosed orange for the catalog-classified Ash target 7/1", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/1" }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7/1", 58.25], ["BLUE", 1.75]]);
    expectWeightConservation(result, 60);
  });
  it("blocks missing diagnosis, missing severity, UNKNOWN, grey overlap, and manual intensify", () => {
    const cases: Array<[EmployeeInputValues, string]> = [
      [{ ...dyed, unwantedReflection: undefined }, "حددي الانعكاس المزعج الموجود قبل الخلطة."],
      [{ ...dyed, hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", targetLevel: "9", targetReflection: "/3", unwantedReflection: undefined }, "حددي الانعكاس المزعج الموجود قبل الخلطة."],
      [{ ...dyed, unwantedReflectionSeverity: undefined }, "حددي قديش الانعكاس واضح قبل الخلطة."],
      [{ ...dyed, unwantedReflection: "UNKNOWN" }, "الانعكاس الموجود مش واضح؛ وقفي وراجعي المسؤولة قبل الخلطة."],
      [{ ...dyed, greyPercentage: 20, greyCoverageStrategy: "GREY_BLENDING" }, "تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة."],
      [{ ...dyed, correctorReinforcement: "LIGHT" }, "اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة."],
    ];
    for (const [values, message] of cases) {
      const result = deriveEmployeeInput(values, 60);
      expect(result.formula).toBeNull();
      expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume, result.processingTimeMin,
        result.processingTimeMax, result.processingCheckpointMinutes]).toEqual([null, null, null, null, null, null]);
      expect(result.approvedForFormulaExecution).toBe(false);
      expect(result.explanation).toEqual([message]);
    }
  });
  it("allows explicit NONE to preserve the prior dyed formula without a diagnosed corrector", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE" }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 60]]);
    expect(result.approvedForFormulaExecution).toBe(false);
  });
  it("blocks a target that reinforces the diagnosed copper family", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/44" }, 60);
    expect(result.formula).toBeNull();
    expect(result.explanation).toEqual(["الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة."]);
  });

  it("uses the larger same-code dose when anticipated lift and diagnosed neutralization both require BLUE", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7", targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
    }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 56.4], ["BLUE", 3.6]]);
    expectWeightConservation(result, 60);
  });

  it("blocks diagnosed correction when the anticipated lift already requires multiple correctors", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "8", targetReflection: "/1", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
      unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.oxidantGrams).toBeNull();
    expect(result.explanation).toEqual(["في أكثر من انعكاس بده معالجة؛ وقفي وراجعي المسؤولة قبل الخلطة."]);
  });


  it("maps RED, YELLOW and GREEN diagnoses to their dedicated correctors at medium or light severity", () => {
    const red = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: "6", targetLevel: "6", targetReflection: "NATURAL", unwantedReflection: "RED" }, 60);
    const yellow = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: "10", targetLevel: "9", targetReflection: "NATURAL", unwantedReflection: "YELLOW", unwantedReflectionSeverity: "LIGHT" }, 60);
    const green = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: "7", targetLevel: "7", targetReflection: "NATURAL", unwantedReflection: "GREEN", unwantedReflectionSeverity: "STRONG" }, 60);
    expect(red.formula?.map(part => [part.code, part.grams])).toEqual([["6", 56.5], ["ANTI-RED", 3.5]]);
    expect(yellow.formula?.map(part => [part.code, part.grams])).toEqual([["9", 58.5], ["VIOLET", 1.5]]);
    expect(green.formula?.map(part => [part.code, part.grams])).toEqual([["7", 55.5], ["RED", 4.5]]);
    for (const result of [red, yellow, green]) expectWeightConservation(result, 60);
  });

  it.each([[30, 1.75, 28.25], [120, 7, 113]])("scales diagnosed orange dose proportionally at %ig total colour weight", (weight, blue, target) => {
    const result = deriveEmployeeInput(dyed, weight);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", target], ["BLUE", blue]]);
    expectWeightConservation(result, weight);
  });

  it("applies only one half-dose reduction when HIGH porosity and slight damage are both present", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, porosity: "HIGH", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED",
    }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 58.25], ["BLUE", 1.75]]);
    expectWeightConservation(result, 60);
  });


  it("scales correction proportionally across both components of a fractional target", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: "7/44", targetLevel: "6.5", targetReflection: "/1" }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["6/1", 29.125], ["7/1", 29.125], ["BLUE", 1.75]]);
    expectWeightConservation(result, 60);
  });

  it("classifies fractional targets from both catalog components and preserves the 7/1, 7/44 and natural baselines", () => {
    const fractionalAsh = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/1" }, 60);
    expect(fractionalAsh.formula?.map(part => [part.code, part.grams])).toEqual([["6/1", 29.125], ["7/1", 29.125], ["BLUE", 1.75]]);
    expectWeightConservation(fractionalAsh, 60);

    const fractionalCopper = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/44" }, 60);
    expect(fractionalCopper.formula).toBeNull();
    expect(fractionalCopper.explanation).toEqual(["تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة."]);
    expect([fractionalCopper.mixingRatio, fractionalCopper.oxidantGrams, fractionalCopper.oxidantVolume,
      fractionalCopper.processingTimeMin, fractionalCopper.processingTimeMax, fractionalCopper.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);

    const fractionalNatural = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "NATURAL" }, 60);
    expect(fractionalNatural.formula?.map(part => [part.code, part.grams])).toEqual([["6", 28.25], ["7", 28.25], ["BLUE", 3.5]]);
    expectWeightConservation(fractionalNatural, 60);

    const unverifiedFractional = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/4" }, 60);
    expect(unverifiedFractional.formula).toBeNull();
    expect(unverifiedFractional.explanation).toEqual(["تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة."]);
    expect([unverifiedFractional.mixingRatio, unverifiedFractional.oxidantGrams, unverifiedFractional.oxidantVolume,
      unverifiedFractional.processingTimeMin, unverifiedFractional.processingTimeMax, unverifiedFractional.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);

    const mixedFamilyFractional = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/88" }, 60);
    expect(mixedFamilyFractional.formula).toBeNull();
    expect(mixedFamilyFractional.explanation).toEqual(["تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة."]);
    expect([mixedFamilyFractional.mixingRatio, mixedFamilyFractional.oxidantGrams, mixedFamilyFractional.oxidantVolume,
      mixedFamilyFractional.processingTimeMin, mixedFamilyFractional.processingTimeMax, mixedFamilyFractional.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);

    const fullCompoundReflection = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/44" }, 60);
    expect(fullCompoundReflection.formula).toBeNull();
    expect(fullCompoundReflection.explanation).toEqual(["تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة."]);

    const integerAsh = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "7", targetReflection: "/1" }, 60);
    const integerCopper = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "7", targetReflection: "/44" }, 60);
    const integerNatural = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "7", targetReflection: "NATURAL" }, 60);
    expect(integerAsh.formula?.map(part => [part.code, part.grams])).toEqual([["7/1", 58.25], ["BLUE", 1.75]]);
    expect(integerCopper.explanation).toEqual(["الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة."]);
    expect(integerCopper.formula).toBeNull();
    expect(integerNatural.formula?.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["BLUE", 3.5]]);
  });

  it("requires exact full reflection components for fractional family classification", () => {
    const compound = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "RED", targetLevel: "6.5", targetReflection: "/85" }, 60);
    expect(compound.formula?.map(part => [part.code, part.grams])).toEqual([["6/85", 28.25], ["7/85", 28.25], ["ANTI-RED", 3.5]]);
    expectWeightConservation(compound, 60);

    const missingExactComponent = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetLevel: "6.5", targetReflection: "/44" }, 60);
    expect(missingExactComponent.formula).toBeNull();
    expect(missingExactComponent.explanation).toEqual(["تعذر إثبات عائلة الدرجة من الكتالوج؛ يلزم تقييم قبل الخلطة."]);
    expect([missingExactComponent.mixingRatio, missingExactComponent.oxidantGrams, missingExactComponent.oxidantVolume,
      missingExactComponent.processingTimeMin, missingExactComponent.processingTimeMax, missingExactComponent.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });

  it("classifies fractional catalog families for RED, YELLOW and GREEN using verified component codes", () => {
    const cases: Array<{ unwanted: "RED" | "YELLOW" | "GREEN"; level: string; target: string; expected: "NEUTRALIZES" | "REINFORCES"; current?: string }> = [
      { unwanted: "RED", level: "6.5", target: "/9", expected: "NEUTRALIZES" },
      { unwanted: "RED", level: "5.5", target: "/5", expected: "REINFORCES" },
      { unwanted: "YELLOW", level: "8.5", target: "/27", expected: "NEUTRALIZES", current: "9/42" },
      { unwanted: "YELLOW", level: "6.5", target: "/3", expected: "REINFORCES" },
      { unwanted: "GREEN", level: "5.5", target: "/5", expected: "NEUTRALIZES" },
      { unwanted: "GREEN", level: "6.5", target: "/9", expected: "REINFORCES" },
    ];
    for (const item of cases) {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: item.current ?? "7/44", targetLevel: item.level, targetReflection: item.target,
        unwantedReflection: item.unwanted, unwantedReflectionSeverity: "MEDIUM" }, 60);
      if (item.expected === "REINFORCES") {
        expect(result.formula).toBeNull();
        expect(result.explanation).toEqual(["الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة."]);
      } else {
        expect(result.formula).not.toBeNull();
        expect(result.formula?.some(part => part.code === "VIOLET" || part.code === "ANTI-RED" || part.code === "RED")).toBe(true);
      }
    }
  });

  const halfDoseCases: Array<[Partial<Pick<EmployeeInputValues, "porosity" | "hairCondition">>, number]> = [
    [{ porosity: "HIGH" }, 1.75],
    [{ hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 1.75],
    [{ porosity: "HIGH", hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" }, 1.75],
  ];
  it.each(halfDoseCases)("applies one half-dose only for reduction factors %o", (overrides, expectedBlue) => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, ...overrides }, 60);
    expect(result.formula?.find(part => part.code === "BLUE")?.grams).toBe(expectedBlue);
    expectWeightConservation(result, 60);
  });

  it("keeps positive-grey and explicit NONE paths separate from diagnosed neutralization", () => {
    const grey = deriveEmployeeInput({ serviceType: "DYE", ...dyed, greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING" }, 60);
    expect(grey.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(grey.explanation).toEqual(["تصحيح الانعكاس مع الشيب بده تقييم قبل الخلطة."]);
    expect(grey.formula).toBeNull();
    expect([grey.mixingRatio, grey.oxidantGrams, grey.oxidantVolume, grey.processingTimeMin,
      grey.processingTimeMax, grey.processingCheckpointMinutes]).toEqual([null, null, null, null, null, null]);
    const greyNone = deriveEmployeeInput({ serviceType: "DYE", ...dyed, greyPercentage: 30, greyCoverageStrategy: "GREY_BLENDING", unwantedReflection: "NONE" }, 60);
    expect(greyNone.formula?.map(part => [part.code, part.grams])).toEqual([["7", 60]]);
    expect([greyNone.oxidantVolume, greyNone.processingTimeMin, greyNone.processingTimeMax]).toEqual([10, 20, 20]);
    const none = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE" }, 60);
    const baseline = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE", unwantedReflectionSeverity: undefined }, 60);
    expect(none.formula?.map(part => [part.code, part.grams])).toEqual([["7", 60]]);
    expect(none.formula).toEqual(baseline.formula);
  });

  it("keeps the existing oxygen and processing plan unchanged when only diagnosed neutralization is added", () => {
    const none = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE" }, 60);
    const diagnosed = deriveEmployeeInput(dyed, 60);
    expect([diagnosed.oxidantVolume, diagnosed.oxidantGrams, diagnosed.processingTimeMin,
      diagnosed.processingTimeMax, diagnosed.processingCheckpointMinutes]).toEqual([
      none.oxidantVolume, none.oxidantGrams, none.processingTimeMin,
      none.processingTimeMax, none.processingCheckpointMinutes,
    ]);
  });

  it("scales diagnosed BLUE from the full 60g colour weight before light 0/0 dilution", () => {
    const undiluted = deriveEmployeeInput(dyed, 60);
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, zeroZeroUse: "LIGHT_DILUTION" }, 60);
    expect(undiluted.formula?.find(part => part.code === "BLUE")?.grams).toBe(3.5);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 45.2], ["BLUE", 2.8], ["0/0", 12]]);
    expectWeightConservation(result, 60);
    const baseline = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE", zeroZeroUse: "LIGHT_DILUTION" }, 60);
    expect([result.oxidantVolume, result.oxidantGrams, result.processingTimeMin, result.processingTimeMax,
      result.processingCheckpointMinutes]).toEqual([baseline.oxidantVolume, baseline.oxidantGrams, baseline.processingTimeMin,
      baseline.processingTimeMax, baseline.processingCheckpointMinutes]);
  });

  it("scales diagnosed BLUE from the full 60g colour weight before strong 0/0 dilution", () => {
    const undiluted = deriveEmployeeInput(dyed, 60);
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, zeroZeroUse: "STRONG_DILUTION" }, 60);
    expect(undiluted.formula?.find(part => part.code === "BLUE")?.grams).toBe(3.5);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 28.25], ["BLUE", 1.75], ["0/0", 30]]);
    expectWeightConservation(result, 60);
  });

  it("applies target-family reduction to the full 60g before scaling diagnosed BLUE with light 0/0 dilution", () => {
    const undiluted = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/1" }, 60);
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/1", zeroZeroUse: "LIGHT_DILUTION" }, 60);
    expect(undiluted.formula?.find(part => part.code === "BLUE")?.grams).toBe(1.75);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7/1", 46.6], ["BLUE", 1.4], ["0/0", 12]]);
    expectWeightConservation(result, 60);
  });

  it("blocks 0/0 dilution when ANTICIPATED_UNDERTONE and DIAGNOSED_NEUTRALIZATION are mixed purposes", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7",
      targetReflection: "NATURAL", unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "MEDIUM", zeroZeroUse: "LIGHT_DILUTION",
    }, 60);
    expect(result.formula).toBeNull();
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
    expect(result.explanation).toEqual([
      "الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.",
    ]);
  });

  it("keeps 0/0 dilution blocked when an anticipated undertone corrector is already required", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7",
      targetReflection: "NATURAL", zeroZeroUse: "LIGHT_DILUTION",
    }, 60);
    expect(result.formula).toBeNull();
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume, result.processingTimeMin,
      result.processingTimeMax, result.processingCheckpointMinutes]).toEqual([null, null, null, null, null, null]);
    expect(result.explanation).toEqual(["الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة."]);
  });

  it("does not let missing diagnosis or UNKNOWN hide existing repigmentation, grey-strategy, condition or level-12 barriers", () => {
    const repigmentation = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", targetLevel: "6.5",
      targetReflection: "/85", unwantedReflection: undefined, unwantedReflectionSeverity: undefined,
    }, 60);
    expect(repigmentation.status).toBe("NEEDS REPIGMENTATION ASSESSMENT");
    expect(repigmentation.explanation).toEqual(["النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة."]);

    const grey = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7", greyPercentage: 30,
      greyCoverageStrategy: undefined, unwantedReflection: undefined, unwantedReflectionSeverity: undefined,
    }, 60);
    expect(grey.explanation).toEqual(["اختاري تغطية كاملة أو دمج الشيب قبل الخلطة."]);
    expect(grey.formula).toBeNull();

    const condition = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "7",
      hairCondition: "ELASTIC_OR_BREAKING", unwantedReflection: "UNKNOWN",
    }, 60);
    expect(condition.status).toBe("NEEDS_CONDITION_ASSESSMENT");
    expect(condition.explanation).toEqual(["وقفي، الشعر مطاطي أو بيقطع وبده تقييم وعلاج قبل الصبغة."]);

    const level12 = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, hairHistory: "NATURAL", currentShadeCode: "7/3", targetLevel: "12",
      targetReflection: "/17", unwantedReflection: "UNKNOWN",
    }, 60);
    expect(level12.formula?.map(part => part.code)).toEqual(["12/17"]);
    expect(level12.approvedForFormulaExecution).toBe(false);
  });

  it("ignores stale diagnosis for toner, Chroma, level 12 and standalone 0/0 removal", () => {
    const cases: EmployeeInputValues[] = [
      { ...dyed, serviceType: "TONER", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38",
        targetLevel: "10", targetReflection: "/18", unwantedReflection: "NONE" },
      { ...dyed, serviceType: "CHROMA", hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38",
        targetLevel: "CHROMA", targetReflection: "901", unwantedReflection: "NONE" },
      { ...dyed, hairHistory: "NATURAL", currentShadeCode: "7/3", targetLevel: "12",
        targetReflection: "/17", unwantedReflection: "NONE" },
      { ...dyed, serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
        currentShadeCode: "6", targetLevel: "12", targetReflection: "12/17", greyPercentage: 0,
        unwantedReflection: "NONE", zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true },
    ];
    for (const values of cases) {
      const clean = deriveEmployeeInput(values, 60);
      const stale = deriveEmployeeInput({ serviceType: "DYE", ...values, unwantedReflection: "ORANGE",
        unwantedReflectionSeverity: "MEDIUM" }, 60);
      expect(stale).toEqual(clean);
    }
  });

  it("classifies target families from catalog entries as neutralizing, reinforcing or other", () => {
    const neutralizing = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/1" }, 60);
    const reinforcing = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "/44" }, 60);
    const other = deriveEmployeeInput({ serviceType: "DYE", ...dyed, targetReflection: "NATURAL" }, 60);
    expect(neutralizing.explanation).not.toContain("الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة.");
    expect(reinforcing.explanation).toEqual(["الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة."]);
    expect(reinforcing.formula).toBeNull();
    expect(other.formula?.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["BLUE", 3.5]]);
    expect(catalog.entries.find(entry => entry.entryType === "shade" && entry.code === "7/1")?.family).toBe("Ash");
    expect(catalog.entries.find(entry => entry.entryType === "shade" && entry.code === "7/44")?.family).toBe("Copper");
    expect(catalog.entries.find(entry => entry.entryType === "shade" && entry.code === "7")?.family).toBe("Naturals");
  });

  it("classifies neutralizing and reinforcing target families for all four diagnosed reflections", () => {
    const neutralizingCases: Array<{ reflection: "RED" | "ORANGE" | "YELLOW" | "GREEN"; level: string; current: string; target: string; corrector: string }> = [
      { reflection: "RED", level: "7", current: "7/44", target: "/9", corrector: "ANTI-RED" },
      { reflection: "ORANGE", level: "7", current: "7/44", target: "/1", corrector: "BLUE" },
      { reflection: "YELLOW", level: "9", current: "9/42", target: "/27", corrector: "VIOLET" },
      { reflection: "GREEN", level: "6", current: "6/4", target: "/5", corrector: "RED" },
    ];
    for (const item of neutralizingCases) {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: item.current, targetLevel: item.level,
        targetReflection: item.target, unwantedReflection: item.reflection, unwantedReflectionSeverity: "MEDIUM" }, 60);
      expect(result.formula?.map(part => [part.code, part.grams])).toEqual([[item.level + item.target, 58.25], [item.corrector, 1.75]]);
      expectWeightConservation(result, 60);
    }

    const reinforcingCases: Array<{ reflection: "RED" | "ORANGE" | "YELLOW" | "GREEN"; level: string; current: string; target: string }> = [
      { reflection: "RED", level: "6", current: "6/4", target: "/5" },
      { reflection: "ORANGE", level: "7", current: "7/44", target: "/44" },
      { reflection: "YELLOW", level: "7", current: "7/44", target: "/3" },
      { reflection: "GREEN", level: "7", current: "7/44", target: "/9" },
    ];
    for (const item of reinforcingCases) {
      const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, currentShadeCode: item.current, targetLevel: item.level,
        unwantedReflection: item.reflection, unwantedReflectionSeverity: "MEDIUM", targetReflection: item.target }, 60);
      expect(result.formula).toBeNull();
      expect(result.explanation).toEqual(["الدرجة المختارة بتقوي نفس الانعكاس المزعج؛ راجعي اختيار الدرجة."]);
      expect(result.oxidantGrams).toBeNull();
    }
  });

  it("rejects legacy invalid diagnosis and severity values instead of treating them as NONE or calculating a corrector", () => {
    const invalidReflection: EmployeeInputValues = { ...dyed };
    Object.assign(invalidReflection, { unwantedReflection: "OLD_COPPER" });
    const invalidSeverity: EmployeeInputValues = { ...dyed };
    Object.assign(invalidSeverity, { unwantedReflectionSeverity: "VERY_STRONG" });
    for (const [values, message] of [
      [invalidReflection, "قيمة تشخيص الانعكاس غير صالحة؛ أعيدي تحديد التشخيص قبل الخلطة."],
      [invalidSeverity, "حددي قديش الانعكاس واضح قبل الخلطة."],
    ] as const) {
      const result = deriveEmployeeInput(values, 60);
      expect(result.formula).toBeNull();
      expect(result.explanation).toEqual([message]);
      expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
        result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
        .toEqual([null, null, null, null, null, null]);
    }
  });

  it("blocks diagnosed neutralization combined with 0/0 lightening enhancement as mixed purposes", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "7", targetReflection: "NATURAL",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
      unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
      zeroZeroUse: "LIGHTENING_ENHANCEMENT",
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.explanation).toEqual(["ما بنجمع تصحيح الانعكاس المشخّص مع تقوية التفتيح بـ0/0 بنفس الخلطة؛ يلزم تقييم."]);
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });

  it("keeps diagnosed neutralization with manual INTENSIFY blocked when 0/0 dilution is selected", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...dyed, correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION",
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.explanation).toEqual(["اختاري تصحيح انعكاس أو تقوية لون، مش الاثنين بنفس الخلطة."]);
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });

  it("preserves legacy 0/0 rounding and weights when no diagnosed corrector is selected", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...dyed, unwantedReflection: "NONE", zeroZeroUse: "LIGHT_DILUTION" }, 60);
    expect(result.formula?.map(part => [part.code, part.grams])).toEqual([["7", 48], ["0/0", 12]]);
    expectWeightConservation(result, 60);
  });

  it("keeps root and length diagnoses, correctors and weights independent", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", greyPercentage: 0,
      porosity: "NORMAL", weight: 30, unwantedReflection: "ORANGE",
      unwantedReflectionSeverity: "MEDIUM", hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/55", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, unwantedReflection: "RED",
      unwantedReflectionSeverity: "MEDIUM", hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "7", targetReflection: "NATURAL" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected independently diagnosed zones to be executable.");
    expect(result.roots.formula.map(part => [part.code, part.grams])).toEqual([["7", 28.25], ["BLUE", 1.75]]);
    expect(result.lengths.formula.map(part => [part.code, part.grams])).toEqual([["7", 56.5], ["ANTI-RED", 3.5]]);
    expect(result.roots.oxidantGrams).toBe(30);
    expect(result.lengths.oxidantGrams).toBe(60);
    expect(result.totalDyeGrams).toBe(90);
    expect(result.totalOxidantGrams).toBe(90);
  });

});


describe("explicit corrector dosage closure acceptance", () => {
  const diagnosed: EmployeeInputValues = {
    serviceType: "DYE",
    hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", targetLevel: "7",
    targetReflection: "NATURAL", greyPercentage: 0, porosity: "NORMAL",
    unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM",
  };

  it("blocks DIAGNOSED_NEUTRALIZATION with INTENSIFY without an executable mix", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE", ...diagnosed, correctorReinforcement: "STRONG" }, 60);
    expect(result.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });

  it("selects only the larger same-code BLUE dose for anticipated 3.6g and diagnosed MEDIUM 3.5g", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...diagnosed, hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7",
      targetReflection: "NATURAL", unwantedReflectionSeverity: "MEDIUM",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 56.4], ["BLUE", 3.6]]);
    expect(result.formula?.filter((part) => part.code === "BLUE").reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(3.6);
    expectWeightConservation(result, 60);
  });

  it("selects only diagnosed STRONG BLUE 4.5g over anticipated BLUE 3.6g without adding", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...diagnosed, hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "7",
      targetReflection: "NATURAL", unwantedReflectionSeverity: "STRONG",
    }, 60);
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["7", 55.5], ["BLUE", 4.5]]);
    expect(result.formula?.filter((part) => part.code === "BLUE").reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(4.5);
    expectWeightConservation(result, 60);
  });

  it("blocks ANTICIPATED BLUE plus diagnosed BLUE/VIOLET multi-corrector conflict without a mix", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      ...diagnosed, hairHistory: "NATURAL", currentShadeCode: "6", targetLevel: "8",
      targetReflection: "/1", unwantedReflectionSeverity: "MEDIUM",
    }, 60);
    expect(result.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });

  it("merges same-code ANTICIPATED_UNDERTONE and STRONG INTENSIFY by maximum dose within the 6g ceiling", () => {
    const targetFive: EmployeeInputValues = {
      serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "3", targetLevel: "5", targetReflection: "/9",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    };
    const anticipated = anticipatedCorrectorDose({
      targetLevel: 5, targetReflection: "/9", weight: 60,
      highPorosity: false, dryOrSlightlyDamaged: false,
    });
    expect(anticipated?.components.map((part) => [part.code, part.finalGrams])).toEqual([
      ["BLUE", 1.5], ["ANTI-RED", 1.5],
    ]);
    expect(anticipated?.totalGrams).toBe(3);

    const result = deriveEmployeeInput({ serviceType: "DYE", ...targetFive, correctorReinforcement: "STRONG" }, 60);
    const correctors = (result.formula ?? []).filter((part) =>
      ["BLUE", "VIOLET", "RED", "ANTI-RED", "ORANGE"].includes(part.code));
    expect(correctors.map((part) => [part.code, part.grams])).toEqual([["BLUE", 1.5], ["ANTI-RED", 4]]);
    expect(correctors.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(5.5);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(60);
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("blocks different-code INTENSIFY when target-6 ANTICIPATED_UNDERTONE is 4.8g and strong INTENSIFY requests 3g", () => {
    const targetSix: EmployeeInputValues = {
      serviceType: "DYE",
      hairHistory: "NATURAL", currentShadeCode: "4", targetLevel: "6", targetReflection: "/7",
      greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY",
    };
    const anticipated = anticipatedCorrectorDose({
      targetLevel: 6, targetReflection: "/7", weight: 60,
      highPorosity: false, dryOrSlightlyDamaged: false,
    });
    expect(anticipated?.components.map((part) => [part.code, part.finalGrams])).toEqual([
      ["BLUE", 4.8],
    ]);
    expect(anticipated?.totalGrams).toBe(4.8);

    const result = deriveEmployeeInput({ serviceType: "DYE", ...targetSix, correctorReinforcement: "STRONG" }, 60);
    expect(result.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(result.formula).toBeNull();
    expect(result.explanation).toEqual([
      "مجموع المصححات سيتجاوز 6غ لكل 60غ؛ التقوية محجوبة وتحتاج تقييم مصحح مع الحفاظ على خطة الرفع المتوقع.",
    ]);
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("derives two zones independently at target 5 STRONG 4g and target 8 LIGHT 0.75g with separate Vol totals", () => {
    const roots: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY", correctorReinforcement: "STRONG",
    };
    const lengths: EmployeeInputZoneValues = {
      hairHistory: "NATURAL", currentShadeCode: "6/3", greyPercentage: 0,
      porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY", correctorReinforcement: "LIGHT",
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "5", targetReflection: "/9", lengthsTargetLevel: "8", lengthsTargetReflection: "/1",
    }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Expected independent per-zone formula results.");
    expect(result.roots.formula.find((part) => part.code === "ANTI-RED")?.grams).toBe(4);
    expect(result.lengths.formula.find((part) => part.code === "BLUE")?.grams).toBe(0.75);
    expect(result.roots.formula.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
    expect(result.lengths.formula.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
    expect(result.roots.oxidantVolume).toBe(10);
    expect(result.lengths.oxidantVolume).toBe(20);
    expect(result.oxidantTotals).toEqual([{ volume: 10, grams: 60 }, { volume: 20, grams: 60 }]);
    expect(result.totalDyeGrams).toBe(120);
  });

  it("ignores stale INTENSIFY on Toner, Chroma, Level 12 and standalone 0/0 service results", () => {
    const cases: EmployeeInputValues[] = [
      { hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38", targetLevel: "10",
        targetReflection: "/18", greyPercentage: 0, porosity: "NORMAL", serviceType: "TONER" },
      { hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "10/38", targetLevel: "CHROMA",
        targetReflection: "901", greyPercentage: 0, porosity: "NORMAL", serviceType: "CHROMA" },
      { serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "7/3", targetLevel: "12",
        targetReflection: "/17", greyPercentage: 0, porosity: "NORMAL" },
      { serviceType: "ZERO_ZERO_COLOUR_REMOVAL", hairHistory: "PREVIOUSLY_COLORED",
        currentShadeCode: "6", targetLevel: "12", targetReflection: "12/17", greyPercentage: 20,
        porosity: "NORMAL", hairCondition: "HEALTHY", zeroZeroRemovalStrength: "LIGHT", strandTestAccepted: true },
    ];
    for (const values of cases) {
      const baseline = deriveEmployeeInput(values, 60);
      const stale = deriveEmployeeInput({ serviceType: "DYE", ...values, correctorReinforcement: "STRONG" }, 60);
      expect(stale).toEqual(baseline);
      expect(stale.formula?.map((part) => [part.code, part.grams])).toEqual(
        baseline.formula?.map((part) => [part.code, part.grams]),
      );
      expect([stale.oxidantVolume, stale.oxidantGrams, stale.processingTimeMin,
        stale.processingTimeMax, stale.processingCheckpointMinutes]).toEqual([
        baseline.oxidantVolume, baseline.oxidantGrams, baseline.processingTimeMin,
        baseline.processingTimeMax, baseline.processingCheckpointMinutes,
      ]);
    }
  });

  it("blocks 0/0 LIGHT_DILUTION with manual INTENSIFY without an executable mix", () => {
    const result = deriveEmployeeInput({ serviceType: "DYE",
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/44", targetLevel: "7",
      targetReflection: "/44", greyPercentage: 0, porosity: "NORMAL",
      unwantedReflection: "NONE", correctorReinforcement: "STRONG", zeroZeroUse: "LIGHT_DILUTION",
    }, 60);
    expect(result.formula).toBeNull();
    expect(result.explanation).toEqual(["ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة."]);
    expect([result.mixingRatio, result.oxidantGrams, result.oxidantVolume,
      result.processingTimeMin, result.processingTimeMax, result.processingCheckpointMinutes])
      .toEqual([null, null, null, null, null, null]);
  });
});
