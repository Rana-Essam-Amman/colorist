import { describe, expect, it } from "vitest";
import { analyzeGeneralColorUnderstanding } from "./general-color-understanding";

describe("AWR-019 general color understanding", () => {
  it("uses the level number for darkness and lightness", () => {
    const result = analyzeGeneralColorUnderstanding({ tone: "10.13" });
    expect(result.status).toBe("ANALYZED");
    expect(result.shade?.level).toBe(10);
    expect(result.explanation[0]).toContain("المستوى 10");
  });

  it("treats the first reflection digit as dominant and the second as secondary", () => {
    const result = analyzeGeneralColorUnderstanding({ tone: "10.13" });
    expect(result.shade?.dominantReflection).toEqual({ code: "1", label: "رمادي" });
    expect(result.shade?.secondaryReflection).toEqual({ code: "3" });
  });

  it("treats .0 as natural neutral without a dominant reflection", () => {
    const result = analyzeGeneralColorUnderstanding({ tone: "7.0" });
    expect(result.shade?.naturalNeutral).toBe(true);
    expect(result.shade?.dominantReflection).toBeNull();
  });

  it("detects the explicit copper .4 versus grey .1 conflict", () => {
    const result = analyzeGeneralColorUnderstanding({
      tone: "7.4",
      comparisonTones: ["7.1"],
    });
    expect(result.conflicts).toEqual([{
      firstShade: "7.1",
      secondShade: "7.4",
      description: "تعارض انعكاس: رمادي (.1) مقابل نحاسي (.4).",
    }]);
  });

  it("does not mistake a secondary .4 in .14 for a separate conflicting shade", () => {
    const result = analyzeGeneralColorUnderstanding({ tone: "7.14" });
    expect(result.conflicts).toHaveLength(0);
    expect(result.shade?.dominantReflection?.code).toBe("1");
    expect(result.shade?.secondaryReflection?.code).toBe("4");
  });

  it("returns no formula amounts or oxidant instructions", () => {
    const result = analyzeGeneralColorUnderstanding({ tone: "7.1" });
    expect(result).not.toHaveProperty("targetDyeGrams");
    expect(result).not.toHaveProperty("correctorGrams");
    expect(result).not.toHaveProperty("oxidantStrength");
  });
});
