import { describe, expect, it } from "vitest";
import { diagnosedNeutralizationPolicy } from "../../src/domain/formula/corrector-policy.js";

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
});
