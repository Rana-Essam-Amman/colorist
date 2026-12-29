import { describe, expect, it } from "vitest";
import { candidatePercentages, rankShadeCandidates, selectSupportShade, TARGET_CANDIDATE_RANKING_POLICY,
  type TargetProfile, type TargetSimulationDiagnosis } from "../../src/app/target-candidate-ranking-core.js";
const target: TargetProfile = { zoneId: "global", targetLevel: 6.8, primaryReflection: 4, secondaryReflection: 3,
  mutingReflection: 8, saturation: "medium-low", source: "EMPLOYEE_CONFIRMED" };
const diagnosis: TargetSimulationDiagnosis = { currentLevel: 5, hairHistory: "NATURAL", greyPercentage: 0, porosity: "UNKNOWN", dyeGrams: 60 };
describe("V0.4.5 extracted ranking core characterization", () => {
  it("preserves six golden scores and their relative order", () => {
    const ranked = rankShadeCandidates(target, diagnosis);
    const scores = new Map(ranked.map((candidate) => [candidate.code, candidate.score]));
    expect(Object.fromEntries(["7/43", "8/34", "7/44", "6/41", "9/42", "6/4"].map((code) => [code, scores.get(code)]))).toEqual({
      "7/43": 93, "8/34": 83, "7/44": 78, "6/41": 72, "9/42": 60, "6/4": 50,
    });
    const golden = ["7/43", "8/34", "7/44", "6/41", "9/42", "6/4"];
    const positions = golden.map((code) => ranked.findIndex((candidate) => candidate.code === code));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions.every((position, index) => index === 0 || position > (positions[index - 1] ?? -1))).toBe(true);
  });
  it("preserves reason codes and Support choice", () => {
    const candidate = rankShadeCandidates(target, diagnosis).find((item) => item.code === "6/4");
    expect(candidate?.reasonDetails.map((reason) => reason.code)).toEqual([
      "LEVEL_BELOW_TARGET", "PRIMARY_REFLECTION_COVERED", "SECONDARY_REFLECTION_NOT_COVERED",
      "MUTING_REFLECTION_NOT_COVERED", "SATURATION_HIGHER_THAN_TARGET", "LIFT_COMPATIBLE_WITH_DIAGNOSIS",
    ]);
    expect(selectSupportShade(target)?.code).toBe("6/38");
  });
  it("preserves V0.4.5 ratio templates and muting adjustments", () => {
    expect(candidatePercentages("low")).toEqual([60, 25, 15]);
    expect(candidatePercentages("medium-low")).toEqual([70, 20, 10]);
    expect(candidatePercentages("medium")).toEqual([75, 20, 5]);
    expect(candidatePercentages("high")).toEqual([85, 15, 0]);
    expect(candidatePercentages("medium-low", 8)).toEqual([60, 30, 10]);
    expect(candidatePercentages("medium-low", 2)).toEqual([80, 10, 10]);
    expect(TARGET_CANDIDATE_RANKING_POLICY.scoring.primaryReflection).toBe(40);
    expect(TARGET_CANDIDATE_RANKING_POLICY.scoring.levelDistancePenaltyPerLevel).toBe(10);
  });
});
