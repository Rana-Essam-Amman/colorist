import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import {
  simulateTargetCandidates,
  TARGET_CANDIDATE_RANKING_POLICY,
  isTargetZoneId,
  type TargetProfile,
  type TargetSimulationDiagnosis,
} from "../../src/app/target-profile-candidate-ranking.js";

const goldenTarget: TargetProfile = {
  zoneId: "global",
  targetLevel: 6.8,
  primaryReflection: 4,
  secondaryReflection: 3,
  mutingReflection: 8,
  saturation: "medium-low",
  source: "EMPLOYEE_CONFIRMED",
};

const goldenDiagnosis: TargetSimulationDiagnosis = {
  currentLevel: 5,
  hairHistory: "NATURAL",
  greyPercentage: 0,
  porosity: "UNKNOWN",
  dyeGrams: 60,
};

describe("V0.4.5 target profile and candidate ranking simulation", () => {
  it("uses only the current 101-entry Moda & Styling catalog and its exact role codes", () => {
    expect(catalog.entries).toHaveLength(101);
    for (const code of ["7/43", "6/38", "6/4", "0/0"]) {
      expect(catalog.entries.some((entry) => entry.code === code)).toBe(true);
    }
  });

  it("reproduces the golden 70/20/10 provisional simulation without opening execution", () => {
    const result = simulateTargetCandidates(goldenTarget, goldenDiagnosis);
    expect(result.status).toBe("SIMULATION_ONLY");
    expect(result.mix).toEqual([
      { role: "Main", code: "7/43", percentage: 70, grams: 42 },
      { role: "Support", code: "6/38", percentage: 20, grams: 12 },
      { role: "Diluter", code: "0/0", percentage: 10, grams: 6 },
    ]);
    expect(result.developer).toEqual({
      volume: 20, grams: 60, ratio: "1:1", timeMinutes: { min: 35, max: 40 },
    });
    expect(result.incompleteInputs).toContain("مسامية الشعر غير معروفة");
    expect(result.incompleteInputs).toContain("قراءات إضافية داخل المنطقة المختارة غير موثقة");
    expect(result.incompleteInputs).not.toContain("نسبة الشيب غير معروفة");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.executionAllowed).toBe(false);
    expect(result.exportAllowed).toBe(false);
    expect(result.printAllowed).toBe(false);
  });


  it("preserves the six established golden candidate scores exactly", () => {
    const result = simulateTargetCandidates(goldenTarget, goldenDiagnosis);
    const scores = new Map(result.rankedCandidates.map((candidate) => [candidate.code, candidate.score]));
    expect(Object.fromEntries(["7/43", "8/34", "7/44", "6/41", "9/42", "6/4"].map((code) => [code, scores.get(code)]))).toEqual({
      "7/43": 93, "8/34": 83, "7/44": 78, "6/41": 72, "9/42": 60, "6/4": 50,
    });
  });

  it("explains why 6/4 loses the 6.8 multi-reflection medium-low target", () => {
    const result = simulateTargetCandidates(goldenTarget, goldenDiagnosis);
    const candidate = result.rankedCandidates.find((item) => item.code === "6/4");
    expect(candidate).toBeDefined();
    expect(candidate?.rank).toBeGreaterThan(1);
    expect(candidate?.reasons).toEqual(expect.arrayContaining([
      "مستواه 6 أغمق من الهدف البصري 6.8.",
      "يغطي الانعكاس الأساسي 4.",
      "لا يغطي الانعكاس الثاني 3.",
      "لا يغطي التغبير 8.",
      "تشبّع الانعكاس المفرد أعلى من نطاق الهدف في سياسة المعايرة المؤقتة.",
    ]));
    expect(candidate?.reasonDetails).toEqual(expect.arrayContaining([
      { code: "LEVEL_BELOW_TARGET", outcome: "negative", message: "مستواه 6 أغمق من الهدف البصري 6.8." },
      { code: "PRIMARY_REFLECTION_COVERED", outcome: "positive", message: "يغطي الانعكاس الأساسي 4." },
      { code: "SECONDARY_REFLECTION_NOT_COVERED", outcome: "negative", message: "لا يغطي الانعكاس الثاني 3." },
      { code: "MUTING_REFLECTION_NOT_COVERED", outcome: "negative", message: "لا يغطي التغبير 8." },
      { code: "SATURATION_HIGHER_THAN_TARGET", outcome: "negative", message: "تشبّع الانعكاس المفرد أعلى من نطاق الهدف في سياسة المعايرة المؤقتة." },
    ]));
  });

  it("ranks 6/4 first when it is the confirmed level-6 high-saturation target", () => {
    const result = simulateTargetCandidates({
      zoneId: "global",
      targetLevel: 6,
      primaryReflection: 4,
      saturation: "high",
      source: "EMPLOYEE_CONFIRMED",
    }, { ...goldenDiagnosis, currentLevel: 6, porosity: "NORMAL", zoneLevels: [6] });
    expect(result.rankedCandidates[0]?.code).toBe("6/4");
    expect(result.mix?.[0]).toMatchObject({ role: "Main", code: "6/4", percentage: 100, grams: 60 });
  });

  it("changes calibrated percentages with saturation and muting strength", () => {
    const low = simulateTargetCandidates({ ...goldenTarget, saturation: "low" }, goldenDiagnosis);
    const medium = simulateTargetCandidates({ ...goldenTarget, saturation: "medium" }, goldenDiagnosis);
    const high = simulateTargetCandidates({ ...goldenTarget, saturation: "high" }, goldenDiagnosis);
    const strongMute = simulateTargetCandidates(goldenTarget, { ...goldenDiagnosis, mutingStrength: 8 });
    const lightMute = simulateTargetCandidates(goldenTarget, { ...goldenDiagnosis, mutingStrength: 2 });
    expect(low.mix?.map((part) => part.percentage)).toEqual([60, 25, 15]);
    expect(medium.mix?.map((part) => part.percentage)).toEqual([75, 20, 5]);
    expect(high.mix?.map((part) => part.percentage)).toEqual([85, 15]);
    expect(strongMute.mix?.map((part) => part.percentage)).toEqual([60, 30, 10]);
    expect(lightMute.mix?.map((part) => part.percentage)).toEqual([80, 10, 10]);
  });

  it("keeps unspecified porosity or grey temporary and does not infer values", () => {
    const { greyPercentage: knownGrey, ...diagnosisWithoutGrey } = goldenDiagnosis;
    const { porosity: knownPorosity, ...diagnosisWithoutPorosity } = goldenDiagnosis;
    expect(knownGrey).toBe(0);
    expect(knownPorosity).toBe("UNKNOWN");
    const noGrey = simulateTargetCandidates(goldenTarget, diagnosisWithoutGrey);
    const noPorosity = simulateTargetCandidates(goldenTarget, diagnosisWithoutPorosity);
    expect(noGrey.incompleteInputs).toContain("نسبة الشيب غير معروفة");
    expect(noGrey.developer).toBeNull();
    expect(noPorosity.incompleteInputs).toContain("مسامية الشعر غير معروفة");
  });

  it("routes previously coloured hair with a lighter target to consultation, without bleach or a mix", () => {
    const result = simulateTargetCandidates(goldenTarget, {
      ...goldenDiagnosis, hairHistory: "PREVIOUSLY_COLORED",
    });
    expect(result.status).toBe("CONSULTATION_REQUIRED");
    expect(result.mix).toBeNull();
    expect(result.developer).toBeNull();
    expect(result.explanation.join(" ")).toContain("ولا تُعرض خلطة أو توصية بليتش");
  });

  it("does not combine developer decisions across differing zone levels", () => {
    const result = simulateTargetCandidates(goldenTarget, {
      ...goldenDiagnosis, porosity: "NORMAL", zoneLevels: [5, 6],
    });
    expect(result.developer).toBeNull();
    expect(result.explanation.join(" ")).toContain("قراءات المستوى داخل المنطقة المختارة غير متطابقة");
  });

  it("never emits a code outside the catalog", () => {
    const result = simulateTargetCandidates(goldenTarget, goldenDiagnosis);
    const catalogCodes = new Set(catalog.entries.map((entry) => entry.code));
    for (const part of result.mix ?? []) expect(catalogCodes.has(part.code)).toBe(true);
    for (const candidate of result.rankedCandidates) expect(catalogCodes.has(candidate.code)).toBe(true);
  });

  it("preserves total dye grams after tenth-gram rounding", () => {
    const result = simulateTargetCandidates(goldenTarget, { ...goldenDiagnosis, dyeGrams: 61 });
    const total = result.mix?.reduce((sum, part) => sum + (part.grams ?? 0), 0) ?? 0;
    expect(Number(total.toFixed(1))).toBe(61);
    expect(result.mix?.every((part) => part.grams !== null && Number.isInteger(part.grams * 10))).toBe(true);
  });


  it("allows missing and null dye weight while preserving percentages and ranking without grams", () => {
    const { dyeGrams: _knownWeight, ...withoutWeight } = goldenDiagnosis;
    expect(_knownWeight).toBe(60);
    for (const diagnosis of [withoutWeight, { ...goldenDiagnosis, dyeGrams: null }]) {
      const result = simulateTargetCandidates(goldenTarget, diagnosis);
      expect(result.status).toBe("SIMULATION_ONLY");
      expect(result.mix?.map((part) => part.percentage)).toEqual([70, 20, 10]);
      expect(result.mix?.every((part) => part.grams === null)).toBe(true);
      expect(result.totalDyeGrams).toBeNull();
      expect(result.developerGrams).toBeNull();
      expect(result.developer).toBeNull();
      expect(result.rankedCandidates.length).toBeGreaterThan(0);
      expect(result.explanation.join(" ")).toContain("دون غرامات");
      expect(result.approvedForFormulaExecution).toBe(false);
      expect(result.developerGramsConfirmed).toBeNull();
    }
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "blocks invalid dye weight %s with INVALID_DYE_GRAMS and no mix",
    (dyeGrams) => {
      const result = simulateTargetCandidates(goldenTarget, { ...goldenDiagnosis, dyeGrams });
      expect(result.status).toBe("BLOCKED");
      expect(result.reasonCodes).toContain("INVALID_DYE_GRAMS");
      expect(result.mix).toBeNull();
    },
  );

  it("exports one provisional policy with internal provenance and unchanged calibration values", () => {
    expect(TARGET_CANDIDATE_RANKING_POLICY).toMatchObject({
      id: "V045_TARGET_CANDIDATE_RANKING_INTERNAL",
      version: "1.0.0",
      status: "PROVISIONAL",
      provenance: { source: "INTERNAL_CALIBRATION", officialElgonRule: false },
      scoring: {
        levelProximity: 20, levelDistancePenaltyPerLevel: 10, primaryReflection: 40, secondaryReflection: 15,
        mutingReflection: 15, saturationFit: 10, liftCompatibility: 10,
        singleReflectionSaturationPenalty: 12,
      },
      ratios: {
        low: [60, 25, 15], "medium-low": [70, 20, 10],
        medium: [75, 20, 5], high: [85, 15, 0],
      },
      mutingAdjustment: { highStrengthFrom: 7, lowStrengthThrough: 3, maxPercentagePointShift: 10 },
      supportConstraint: { maximumDepth: "FLOOR_TARGET_LEVEL" },
    });
  });

  it("accepts only the declared single-zone identifiers", () => {
    expect(["global", "roots", "mid-lengths", "ends", "face-frame"].every(isTargetZoneId)).toBe(true);
    expect(isTargetZoneId("whole-head")).toBe(false);
  });

  it("keeps target confirmation and simulation separate from execution permissions", () => {
    const result = simulateTargetCandidates(goldenTarget, goldenDiagnosis);
    expect(result.targetProfile.source).toBe("EMPLOYEE_CONFIRMED");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.executionAllowed || result.exportAllowed || result.printAllowed).toBe(false);
  });
});
