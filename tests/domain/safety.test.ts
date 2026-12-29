import { describe, expect, it } from "vitest";
import { combineSafetyAssessments } from "../../src/domain/safety/decision.js";

describe("combineSafetyAssessments", () => {
  it("keeps the most restrictive disposition", () => {
    expect(combineSafetyAssessments([
      { disposition: "allow", reasons: [] },
      { disposition: "review_required", reasons: ["strand test required"] },
      { disposition: "blocked", reasons: ["unknown metallic dye history"] }
    ])).toEqual({
      disposition: "blocked",
      reasons: ["strand test required", "unknown metallic dye history"]
    });
  });

  it("deduplicates repeated reasons", () => {
    expect(combineSafetyAssessments([
      { disposition: "review_required", reasons: ["review"] },
      { disposition: "review_required", reasons: ["review"] }
    ])).toEqual({ disposition: "review_required", reasons: ["review"] });
  });

  it("allows an empty assessment set", () => {
    expect(combineSafetyAssessments([])).toEqual({ disposition: "allow", reasons: [] });
  });
});
