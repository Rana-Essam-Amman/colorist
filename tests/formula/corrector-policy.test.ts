import { describe, expect, it } from "vitest";
import { anticipatedCorrectorDose, diagnosedNeutralizationPolicy, intensifyCorrectorDose } from "../../src/domain/formula/corrector-policy.js";

describe("diagnosed neutralization policy", () => {
  const available = () => true;
  const input = (overrides: Partial<Parameters<typeof diagnosedNeutralizationPolicy>[0]> = {}): Parameters<typeof diagnosedNeutralizationPolicy>[0] => ({
    reflection: "ORANGE", severity: "MEDIUM", weight: 60,
    targetReflection: "NATURAL", targetFamily: "OTHER",
    highPorosity: false, dryOrSlightlyDamaged: false, ...overrides,
  });
  it("maps diagnosed orange to BLUE at 3.5g per 60g", () => {
    const result = diagnosedNeutralizationPolicy(input(), available, null, false);
    expect(result.code).toBe("BLUE");
    expect(result.grams).toBe(3.5);
    expect(result.purpose).toBe("DIAGNOSED_NEUTRALIZATION");
  });
  it("halves a neutralizing target dose without stacking reductions", () => {
    const result = diagnosedNeutralizationPolicy(input({ targetFamily: "NEUTRALIZES", highPorosity: true }), available, null, false);
    expect(result.grams).toBe(1.75);
    expect(result.reductionReasons).toHaveLength(2);
  });
  it("selects the larger same-code dose instead of adding it", () => {
    const result = diagnosedNeutralizationPolicy(input(), available, { code: "BLUE", grams: 3.6 }, false);
    expect(result.grams).toBe(3.6);
    expect(result.stacking).toBe("LARGER_DOSE_SELECTED");
  });
  it("blocks conflicting correctors, missing catalog products, and target reinforcement", () => {
    expect(diagnosedNeutralizationPolicy(input(), available, { code: "VIOLET", grams: 2 }, false).blockedReason).toBe("CONFLICTING_CORRECTORS");
    expect(diagnosedNeutralizationPolicy(input(), () => false, null, false).blockedReason).toBe("MISSING_CATALOG_CORRECTOR");
    expect(diagnosedNeutralizationPolicy(input({ targetFamily: "REINFORCES" }), available, null, false).blockedReason).toBe("TARGET_REINFORCES_UNWANTED");
  });
  it("blocks when a fractional target family cannot be verified from both catalog components", () => {
    const result = diagnosedNeutralizationPolicy(input({ targetFamily: "UNVERIFIED" }), available, null, false);
    expect(result.blockedReason).toBe("UNVERIFIED_TARGET_FAMILY");
    expect(result.code).toBeNull();
    expect(result.grams).toBeNull();
  });
  it("blocks intensification stacking", () => {
    expect(diagnosedNeutralizationPolicy(input(), available, null, true).blockedReason).toBe("INTENSIFY_CONFLICT");
  });
  it("returns diagnosed neutralization dosage and its complete internal trace from the shared policy", () => {
    const result = diagnosedNeutralizationPolicy(input({
      severity: "STRONG", targetFamily: "NEUTRALIZES", highPorosity: true, dryOrSlightlyDamaged: true,
    }), available, null, false);
    expect(result.grams).toBe(2.25);
    expect(result.doseTrace).toEqual({
      purpose: "DIAGNOSED_NEUTRALIZATION", code: "BLUE", baseGramsPer60: 4.5,
      targetLevel: null, severity: "STRONG", modifier: "HALF",
      modifierReason: "TARGET_REFLECTION_NEUTRALIZES_DIAGNOSED|HIGH_POROSITY|DRY_OR_SLIGHTLY_DAMAGED",
      finalGrams: 2.25,
    });
  });
});


describe("unified corrector dosage policy", () => {
  const available = () => true;
  const input = (overrides: Partial<Parameters<typeof diagnosedNeutralizationPolicy>[0]> = {}): Parameters<typeof diagnosedNeutralizationPolicy>[0] => ({
    reflection: "ORANGE", severity: "MEDIUM", weight: 60,
    targetReflection: "NATURAL", targetFamily: "OTHER",
    highPorosity: false, dryOrSlightlyDamaged: false, ...overrides,
  });
  it.each([[3,6],[4,5],[5,4],[6,3],[7,2],[8,1.5],[9,1],[10,0.5]])(
    "returns strong INTENSIFY dose for target level %s", (level, grams) => {
      const result = intensifyCorrectorDose({ targetLevel: level, strength: "STRONG", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false });
      expect(result?.totalGrams).toBe(grams);
      expect(result?.components[0]).toMatchObject({ purpose: "INTENSIFY", baseGramsPer60: grams, targetLevel: level, modifier: "NONE", finalGrams: grams });
    },
  );
  it.each([[3,3],[4,2.5],[5,2],[6,1.5],[7,1],[8,0.75],[9,0.5],[10,0.25]])(
    "returns half INTENSIFY dose for target level %s", (level, grams) => {
      expect(intensifyCorrectorDose({ targetLevel: level, strength: "LIGHT", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(grams);
    },
  );
  it("interpolates fractional levels and scales by entered colour weight", () => {
    expect(intensifyCorrectorDose({ targetLevel: 6.5, strength: "STRONG", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(2.5);
    expect(intensifyCorrectorDose({ targetLevel: 6.5, strength: "LIGHT", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(1.25);
    expect(intensifyCorrectorDose({ targetLevel: 5, strength: "STRONG", weight: 30, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(2);
    expect(intensifyCorrectorDose({ targetLevel: 5, strength: "STRONG", weight: 120, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(8);
    expect(intensifyCorrectorDose({ targetLevel: 3, strength: "STRONG", weight: 120, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(12);
    expect(intensifyCorrectorDose({ targetLevel: 5, strength: "LIGHT", weight: 120, highPorosity: false, dryOrSlightlyDamaged: false })?.totalGrams).toBe(4);
  });
  it("applies one half-dose modifier for either or both condition flags", () => {
    const input = { targetLevel: 5, strength: "LIGHT" as const, weight: 60 };
    const high = intensifyCorrectorDose({ ...input, highPorosity: true, dryOrSlightlyDamaged: false });
    const dry = intensifyCorrectorDose({ ...input, highPorosity: false, dryOrSlightlyDamaged: true });
    const both = intensifyCorrectorDose({ ...input, highPorosity: true, dryOrSlightlyDamaged: true });
    expect([high?.totalGrams, dry?.totalGrams, both?.totalGrams]).toEqual([1,1,1]);
    expect(both?.components[0]?.modifierReason).toBe("HIGH_POROSITY|DRY_OR_SLIGHTLY_DAMAGED");
  });
  it("does not apply target-neutralization reductions to INTENSIFY", () => {
    const result = intensifyCorrectorDose({ targetLevel: 7, strength: "STRONG", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false });
    expect(result?.totalGrams).toBe(2);
    expect(result?.components[0]?.modifier).toBe("NONE");
  });
  it("preserves anticipated-undertone doses and component splits for every current target level", () => {
    const expected: Array<[number, number, number[]]> = [
      [5, 6, [3, 3]], [6, 4.8, [4.8]], [7, 3.6, [3.6]],
      [8, 2.4, [1.2, 1.2]], [9, 1.2, [1.2]], [10, 0.6, [0.6]],
    ];
    for (const [targetLevel, grams, components] of expected) {
      const result = anticipatedCorrectorDose({
        targetLevel, targetReflection: "NATURAL", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false,
      });
      expect(result?.totalGrams).toBe(grams);
      expect(result?.components.map((item) => item.finalGrams)).toEqual(components);
    }
    const half = anticipatedCorrectorDose({
      targetLevel: 7, targetReflection: "/1", weight: 60, highPorosity: true, dryOrSlightlyDamaged: true,
    });
    expect(half?.totalGrams).toBe(1.8);
    expect(half?.components[0]?.modifier).toBe("HALF");
    expect(half?.components[0]?.modifierReason).toBe("TARGET_REFLECTION_NEUTRALIZED|HIGH_POROSITY|DRY_OR_SLIGHTLY_DAMAGED");
  });
  it.each([["LIGHT", 1.5], ["MEDIUM", 3.5], ["STRONG", 4.5]] as const)(
    "preserves diagnosed neutralization severity %s at %sg per 60g", (severity, grams) => {
      const result = diagnosedNeutralizationPolicy(input({ severity }), available, null, false);
      expect(result.grams).toBe(grams);
      expect(result.doseTrace?.baseGramsPer60).toBe(grams);
    },
  );
  it("preserves the Base eligibility boundary: level 11 and level 12 are blocked", () => {
    for (const targetLevel of [11, 12]) {
      expect(intensifyCorrectorDose({
        targetLevel, strength: "LIGHT", weight: 60, highPorosity: false, dryOrSlightlyDamaged: false,
      })).toBeNull();
    }
  });
});
