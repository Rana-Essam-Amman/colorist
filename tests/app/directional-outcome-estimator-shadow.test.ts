import { describe, expect, it } from "vitest";
import { estimateDirectionalOutcomeShadow } from "../../src/app/directional-outcome-estimator-shadow.js";
import type { DirectionalOutcomeInput } from "../../src/app/directional-outcome-estimator-shadow.js";
import { inferFourZoneServiceShadow } from "../../src/app/four-zone-inference-orchestrator-shadow.js";
import type { HairDiagnosisSnapshot } from "../../src/app/inference-evidence-contracts.js";
import type { RankedFormulaCandidate } from "../../src/app/formula-candidate-generator-shadow.js";
import type { TargetProfile } from "../../src/app/target-profile-candidate-ranking.js";
import type { ServicePlannerZoneDecision } from "../../src/app/service-planner-shadow.js";

function profile(overrides: Partial<TargetProfile> = {}): TargetProfile {
  return { zoneId: "roots", targetLevel: 6.8, primaryReflection: 4, secondaryReflection: 3,
    mutingReflection: 8, saturation: "medium-low", source: "EMPLOYEE_CONFIRMED", ...overrides };
}
function hair(overrides: Partial<HairDiagnosisSnapshot> = {}): HairDiagnosisSnapshot {
  return { zoneId: "roots", currentLevel: 5, greyPercentage: 0, dyeHistory: "NATURAL",
    previousLightening: false, porosity: "NORMAL", damage: "HEALTHY", confidence: 0.9,
    unprovidedFields: [], evidence: [], ...overrides };
}
function candidate(overrides: Partial<RankedFormulaCandidate> = {}): RankedFormulaCandidate {
  return {
    zoneId: "roots",
    components: [{ code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 70, grams: null },
      { code: "8/34", role: "SUPPORT", shadowRole: "SUPPORT", ratio: 20, grams: null },
      { code: "0/0", role: "DILUTER", shadowRole: "DILUTER", ratio: 10, grams: null }],
    developerVol: null, developerGrams: null, policyRef: "V0.4.8",
    acceptanceReasons: [], lossReasons: [], evidence: [], completionStatus: "COMPLETE",
    unresolvedComponents: [], rank: 1, score: 93, mainCode: "7/43", conditionalOnGreyStrategy: false,
    ...overrides,
  };
}
function targetWithPrimary(primaryReflection: number): TargetProfile {
  return { zoneId: "roots", targetLevel: 6.8, primaryReflection,
    saturation: "medium-low", source: "EMPLOYEE_CONFIRMED" };
}
function decision(action: "LIFT_AND_DEPOSIT" | "DEPOSIT_ONLY" = "LIFT_AND_DEPOSIT"): ServicePlannerZoneDecision {
  const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [{
    targetProfile: profile(), diagnosis: hair(),
  }] });
  const found = result.zones[0]?.serviceDecision;
  if (found === undefined) throw new Error("SERVICE_DECISION_ABSENT_IN_TEST");
  return { ...found, action, developerVol: null };
}
function estimate(overrides: Partial<DirectionalOutcomeInput> = {}) {
  const base: DirectionalOutcomeInput = {
    targetProfile: profile(), diagnosis: hair(), serviceDecision: decision(),
    candidate: candidate(),
  };
  return estimateDirectionalOutcomeShadow({ ...base, ...overrides });
}

describe("V0.5.0 directional outcome estimator Shadow", () => {
  it("estimates the nominal weighted level and matches a copper target without changing candidate rank", () => {
    const original = candidate();
    const result = estimate({ candidate: original });
    expect(result.levelDirection).toBe("NEAR_TARGET");
    expect(result.reflectionDirection).toBe("NEAR_TARGET");
    expect(result.greyCoverageRisk).toBe("LOW");
    expect(result.isIncomplete).toBe(false);
    expect(result.confidenceReasons.some((reason) => reason.includes("Developer غير محسوم"))).toBe(true);
    expect(result.confidence).toBeLessThan(0.9);
    expect(result.candidateRank).toBe(1);
    expect(result.candidateId).toBe("roots:1:7/43");
    expect(original.score).toBe(93);
    expect(original.rank).toBe(1);
    expect(original.components.map((part) => part.ratio)).toEqual([70, 20, 10]);
  });

  it("treats the established 70/20/10 medium-low ratio as near target saturation pressure", () => {
    const result = estimate();
    expect(result.saturationDirection).toBe("NEAR_TARGET");
    const concentrated = estimate({
      candidate: candidate({ components: [
        { code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ] }),
    });
    expect(concentrated.saturationDirection).toBe("STRONGER_THAN_TARGET");
    const withMuting = estimate({
      candidate: candidate({ components: [
        { code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 70, grams: null },
        { code: "8/34", role: "SUPPORT", shadowRole: "SUPPORT", ratio: 20, grams: null },
        { code: "6/1", role: "OTHER", shadowRole: "MUTING", ratio: 10, grams: null },
      ] }),
    });
    expect(withMuting.saturationDirection).toBe("NEAR_TARGET");
  });

  it("classifies an Ash target as cool for high observed underlying warmth", () => {
    const result = estimate({
      targetProfile: targetWithPrimary(1),
      candidate: candidate({ components: [
        { code: "7/1", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/1" }),
      underlyingWarmth: "HIGH",
    });
    expect(result.warmthBreakthroughRisk).toBe("HIGH");
  });

  it("keeps warmth risk indeterminate when the employee observation is unprovided", () => {
    const result = estimate({
      targetProfile: targetWithPrimary(1),
      candidate: candidate({ components: [
        { code: "7/1", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/1" }),
    });
    expect(result.warmthBreakthroughRisk).toBe("INDETERMINATE");
  });

  it("uses the provisional thermal names for Copper and Ash direction", () => {
    const copperAgainstAsh = estimate({
      targetProfile: targetWithPrimary(1),
      candidate: candidate({ components: [
        { code: "6/4", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "6/4" }),
    });
    const ashAgainstCopper = estimate({
      targetProfile: targetWithPrimary(4),
      candidate: candidate({ components: [
        { code: "7/1", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/1" }),
    });
    expect(copperAgainstAsh.reflectionDirection).toBe("WARMER_THAN_TARGET");
    expect(ashAgainstCopper.reflectionDirection).toBe("COOLER_THAN_TARGET");
    expect(copperAgainstAsh.levelDirection).not.toBe("INDETERMINATE");
    expect(ashAgainstCopper.levelDirection).not.toBe("INDETERMINATE");
  });

  it("uses neutral Beige and warm Golden reflection meanings without equating Golden with Yellow", () => {
    const result = estimate({
      targetProfile: targetWithPrimary(2),
      candidate: candidate({ components: [
        { code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/43" }),
    });
    expect(result.reflectionDirection).toBe("WARMER_THAN_TARGET");
    expect(result.levelDirection).toBe("NEAR_TARGET");
    expect(result.confidenceReasons.some((reason) => reason.includes("ESTIMATOR-THERMAL-001"))).toBe(true);
    const goldenDigit = estimate({
      targetProfile: targetWithPrimary(1),
      candidate: candidate({ components: [
        { code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/43" }),
    });
    expect(goldenDigit.reflectionDirection).toBe("WARMER_THAN_TARGET");
    expect(goldenDigit.levelDirection).toBe("NEAR_TARGET");
  });

  it("classifies provisional thermal reflection names and target warmth risk deterministically", () => {
    const copperMatch = estimate({
      targetProfile: targetWithPrimary(4),
      candidate: candidate({ components: [{ code: "6/4", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null }], mainCode: "6/4" }),
    });
    expect(copperMatch.reflectionDirection).toBe("NEAR_TARGET");
    const mediumAsh = estimate({ targetProfile: targetWithPrimary(1), underlyingWarmth: "MEDIUM" });
    expect(mediumAsh.warmthBreakthroughRisk).toBe("MEDIUM");
    const lowAsh = estimate({ targetProfile: targetWithPrimary(1), underlyingWarmth: "LOW" });
    expect(lowAsh.warmthBreakthroughRisk).toBe("LOW");
    const highNatural = estimate({ targetProfile: targetWithPrimary(0), underlyingWarmth: "HIGH" });
    expect(highNatural.warmthBreakthroughRisk).toBe("MEDIUM");
    const noObservationAsh = estimate({ targetProfile: targetWithPrimary(1) });
    expect(noObservationAsh.warmthBreakthroughRisk).toBe("INDETERMINATE");
    const beigeBrown = estimate({ targetProfile: targetWithPrimary(2), candidate: candidate({
      components: [{ code: "6/8", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null }], mainCode: "6/8",
    }) });
    const naturalBrown = estimate({ targetProfile: targetWithPrimary(0), candidate: candidate({
      components: [{ code: "6/8", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null }], mainCode: "6/8",
    }) });
    expect(beigeBrown.reflectionDirection).toBe("NEAR_TARGET");
    expect(naturalBrown.reflectionDirection).toBe("NEAR_TARGET");
    for (const digit of [7, 9]) {
      const cool = estimate({ targetProfile: targetWithPrimary(1), candidate: candidate({
        components: [{ code: `6/${digit}`, role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null }],
        mainCode: `6/${digit}`,
      }) });
      expect(cool.reflectionDirection).toBe("NEAR_TARGET");
    }
    for (const digit of [5, 6]) {
      const warm = estimate({ targetProfile: targetWithPrimary(1), candidate: candidate({
        components: [{ code: `6/${digit}`, role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null }],
        mainCode: `6/${digit}`,
      }) });
      expect(warm.reflectionDirection).toBe("WARMER_THAN_TARGET");
    }
  });

  it("reports a clearly darker nominal family and high darkness risk", () => {
    const result = estimate({
      targetProfile: profile({ targetLevel: 7 }),
      candidate: candidate({ components: [
        { code: "4/85", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "4/85" }),
    });
    expect(result.levelDirection).toBe("DARKER_THAN_TARGET");
    expect(result.darknessRisk).toBe("HIGH");
  });

  it("reports a lighter family with visible lightness risk without promising achievement", () => {
    const result = estimate({
      targetProfile: profile({ targetLevel: 6 }),
      candidate: candidate({ components: [
        { code: "9/1", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "9/1" }),
    });
    expect(result.levelDirection).toBe("LIGHTER_THAN_TARGET");
    expect(result.lightnessRisk).toBe("HIGH");
  });

  it("reduces confidence and leaves uptake-dependent saturation indeterminate on porous damaged ends", () => {
    const healthy = estimate();
    const porous = estimate({ diagnosis: hair({ zoneId: "ends", porosity: "HIGH", damage: "CLEARLY_DAMAGED" }) });
    expect(porous.confidence).toBeLessThan(healthy.confidence);
    expect(porous.saturationDirection).toBe("INDETERMINATE");
    expect(porous.darknessRisk).toBe("LOW");
    const dry = estimate({ diagnosis: hair({ damage: "DRY_OR_SLIGHTLY_DAMAGED" }) });
    expect(dry.confidence).toBeLessThan(healthy.confidence);
    expect(dry.saturationDirection).toBe("INDETERMINATE");
    expect(dry.darknessRisk).toBe("LOW");
  });

  it("raises darkness risk only for the existing porosity-sensitive reflection codes", () => {
    const sensitive = estimate({
      diagnosis: hair({ porosity: "HIGH" }),
      candidate: candidate({ components: [
        { code: "7/44", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/44" }),
    });
    const ordinary = estimate({
      diagnosis: hair({ porosity: "HIGH" }),
      candidate: candidate({ components: [
        { code: "7/43", role: "MAIN", shadowRole: "MAIN", ratio: 100, grams: null },
      ], mainCode: "7/43" }),
    });
    expect(sensitive.darknessRisk).toBe("MEDIUM");
    expect(ordinary.darknessRisk).toBe("LOW");
  });

  it("does not claim grey coverage for an incomplete conditional Natural family", () => {
    const result = estimate({
      diagnosis: hair({ greyPercentage: 80 }),
      candidate: candidate({
        completionStatus: "INCOMPLETE_CONDITIONAL_FAMILY",
        unresolvedComponents: [{ role: "NATURAL", ratio: null, reason: "NATURAL_RATIO_DISPUTED" }],
      }),
    });
    expect(result.greyCoverageRisk).toBe("UNCONFIRMED");
    expect(result.isIncomplete).toBe(true);
    expect(result.reasons.some((reason) => reason.includes("لا ادعاء بتغطية كاملة"))).toBe(true);
  });

  it("keeps a previous-colour multi-zone estimate visibly at higher banding risk", () => {
    const natural = estimate({ interZoneLevelSpread: 0 });
    const varied = estimate({
      diagnosis: hair({ dyeHistory: "PREVIOUSLY_COLORED" }),
      interZoneLevelSpread: 2,
    });
    expect(varied.bandingRisk).toBe("HIGH");
    expect(varied.confidence).toBeLessThan(natural.confidence);
  });

  it("keeps all outputs explicitly Shadow-only and Developer-free", () => {
    const result = estimate();
    expect(result.calibrationStatus).toBe("UNCALIBRATED_SHADOW");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerVol).toBeNull();
    expect(result.developerGrams).toBeNull();
    expect(result.candidateRank).toBe(1);
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });
});
