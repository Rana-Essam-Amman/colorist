import { describe, expect, it } from "vitest";
import {
  createTargetAppearance,
  validateTargetAppearance,
} from "../../src/app/target-appearance.js";

const valid = {
  primaryReflectionFamily: "COPPER",
  primaryIntensityPercent: { min: 35, max: 40 },
  secondaryReflectionFamily: "BEIGE",
  secondaryIntensityPercent: null,
  shine: "HIGH",
} as const;

describe("TargetAppearance", () => {
  it("preserves the primary intensity as an explicit range and unknown secondary intensity as null", () => {
    const result = createTargetAppearance(valid);
    expect(result.primaryIntensityPercent).toEqual({ min: 35, max: 40 });
    expect(result.secondaryIntensityPercent).toBeNull();
    expect(result.primaryReflectionFamily).toBe("COPPER");
    expect(result.secondaryReflectionFamily).toBe("BEIGE");
    expect(result.shine).toBe("HIGH");
  });

  it.each([
    [{ ...valid, primaryReflectionFamily: "UNKNOWN" }, "INVALID_ENUM_VALUE", "primaryReflectionFamily"],
    [{ ...valid, secondaryReflectionFamily: "UNKNOWN" }, "INVALID_ENUM_VALUE", "secondaryReflectionFamily"],
    [{ ...valid, primaryIntensityPercent: { min: -1, max: 40 } }, "NUMBER_OUT_OF_RANGE", "primaryIntensityPercent.min"],
    [{ ...valid, primaryIntensityPercent: { min: 35, max: 101 } }, "NUMBER_OUT_OF_RANGE", "primaryIntensityPercent.max"],
    [{ ...valid, primaryIntensityPercent: { min: 41, max: 40 } }, "INTENSITY_RANGE_INVALID", "primaryIntensityPercent"],
    [{ ...valid, primaryReflectionFamily: "BEIGE" }, "DUPLICATE_REFLECTION_FAMILY", "secondaryReflectionFamily"],
    [{ ...valid, secondaryIntensityPercent: 101 }, "NUMBER_OUT_OF_RANGE", "secondaryIntensityPercent"],
    [{ ...valid, clientName: "private" }, "UNKNOWN_FIELD", "clientName"],
  ])("rejects malformed appearance input", (input, code, path) => {
    expect(validateTargetAppearance(input).errors).toContainEqual({ code, path });
  });
});
