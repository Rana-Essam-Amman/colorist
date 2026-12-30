import { describe, expect, it } from "vitest";
import { inferFourZoneServiceShadow } from "../../src/app/four-zone-inference-orchestrator-shadow.js";
import { generateFormulaCandidatesShadow } from "../../src/app/formula-candidate-generator-shadow.js";
import type { HairDiagnosisSnapshot } from "../../src/app/inference-evidence-contracts.js";
import { simulateTargetCandidates } from "../../src/app/target-profile-candidate-ranking.js";
import type { TargetProfile } from "../../src/app/target-profile-candidate-ranking.js";
import type { GreyCoverageStrategy } from "../../src/app/service-planner-shadow.js";
function profile(zoneId: TargetProfile["zoneId"], targetLevel: number): TargetProfile {
  return { zoneId, targetLevel, primaryReflection: 4, secondaryReflection: 3, saturation: "medium", source: "EMPLOYEE_CONFIRMED" };
}
function profileWithPrimary(zoneId: TargetProfile["zoneId"], targetLevel: number, primaryReflection: number): TargetProfile {
  return { zoneId, targetLevel, primaryReflection, saturation: "medium", source: "EMPLOYEE_CONFIRMED" };
}
function hair(zoneId: HairDiagnosisSnapshot["zoneId"], overrides: Partial<HairDiagnosisSnapshot> = {}): HairDiagnosisSnapshot {
  return { zoneId, currentLevel: 5, greyPercentage: 0, dyeHistory: "NATURAL", previousLightening: false,
    porosity: "NORMAL", damage: "HEALTHY", confidence: 0.9, unprovidedFields: [], evidence: [], ...overrides };
}
function zone(zoneId: TargetProfile["zoneId"], targetLevel: number,
  diagnosis: Partial<HairDiagnosisSnapshot> = {}, greyStrategy?: GreyCoverageStrategy) {
  return { targetProfile: profile(zoneId, targetLevel), diagnosis: hair(zoneId, diagnosis),
    ...(greyStrategy === undefined ? {} : { greyStrategy }) };
}
describe("V0.4.9 four-zone inference orchestrator Shadow", () => {
  it("composes independent copper-zone targets and is ready for consultation review", () => {
    const result = inferFourZoneServiceShadow({ pattern: "BALAYAGE", zoneInputs: [
      zone("roots", 5, { currentLevel: 7 }), zone("mid-lengths", 7, { currentLevel: 6 }),
      zone("ends", 7, { currentLevel: 6 }),
    ] });
    expect(result.summary.overallStatus).toBe("READY_FOR_CONSULTATION_REVIEW");
    expect(result.zones.map((item) => item.diagnosis.zoneId)).toEqual(["roots", "mid-lengths", "ends"]);
    expect(result.zones.every((item) => item.formulaCandidates.candidates.every((candidate) =>
      candidate.components.every((part) => part.grams === null)))).toBe(true);
    expect(result.summary.unprovidedZones).toEqual(["face-frame"]);
  });
  it("returns an incomplete conditional Natural family for high grey with FULL_COVERAGE", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [zone("roots", 7, { greyPercentage: 80 }, "FULL_COVERAGE")] });
    const root = result.zones[0];
    expect(result.summary.overallStatus).toBe("INCOMPLETE_FAMILY");
    expect(root?.serviceDecision.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(root?.serviceDecision.requiredConsultation).toBe(false);
    expect(root?.formulaCandidates.status).toBe("GENERATED_INCOMPLETE_FAMILY");
    expect(root?.formulaCandidates.candidates[0]?.unresolvedComponents).toContainEqual({
      role: "NATURAL", ratio: null, reason: "NATURAL_RATIO_DISPUTED",
    });
    expect(result.summary.evidence.some((item) => item.status === "DISPUTED" &&
      item.assumptions?.includes("NATURAL_GREY_COVERAGE_RATIO"))).toBe(true);
  });
  it("blocks high-grey generation without a strategy and reports unprovided material input", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [zone("roots", 7, { greyPercentage: 80 })] });
    expect(result.summary.overallStatus).toBe("INPUT_INCOMPLETE");
    expect(result.zones[0]?.serviceDecision.blockers).toContain("GREY_STRATEGY_REQUIRED");
    expect(result.zones[0]?.serviceDecision.requiredConsultation).toBe(true);
    expect(result.zones[0]?.formulaCandidates.status).toBe("BLOCKED");
    expect(result.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
    expect(result.zones[0]?.directionalEstimates).toEqual([]);
  });
  it("preserves non-grey strand-test barriers when FULL_COVERAGE is supplied", () => {
    const result = inferFourZoneServiceShadow({ pattern: "BALAYAGE",
      zoneInputs: [zone("roots", 7, { greyPercentage: 80, damage: "CLEARLY_DAMAGED" }, "FULL_COVERAGE")] });
    expect(result.summary.overallStatus).toBe("STRAND_TEST_REQUIRED");
    expect(result.zones[0]?.serviceDecision.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(result.zones[0]?.serviceDecision.requiredConsultation).toBe(true);
    expect(result.zones[0]?.formulaCandidates.status).toBe("CONSULTATION_REQUIRED");
    expect(result.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
    expect(result.zones[0]?.directionalEstimates).toEqual([]);
  });
  it("plans Balayage independently and waits for ends lightening", () => {
    const result = inferFourZoneServiceShadow({ pattern: "BALAYAGE", zoneInputs: [
      zone("roots", 5, { currentLevel: 7 }), zone("mid-lengths", 7, { currentLevel: 6 }),
      zone("ends", 8, { currentLevel: 5 }), zone("face-frame", 7, { currentLevel: 6 }),
    ] });
    expect(result.zones.map((item) => item.serviceDecision.role)).toEqual(["ROOT_DEPTH", "MID_BLEND", "END_LIGHTNESS", "FACE_FRAME"]);
    expect(result.zones.map((item) => item.serviceDecision.action)).toEqual([
      "DEPOSIT_ONLY", "LIFT_AND_DEPOSIT", "LIGHTEN_AND_TONE", "LIFT_AND_DEPOSIT",
    ]);
    expect(result.zones.find((item) => item.diagnosis.zoneId === "ends")?.formulaCandidates.status)
      .toBe("LIGHTENING_RESULT_REQUIRED");
    expect(result.summary.overallStatus).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(result.summary.waitingForLighteningZones).toEqual(["ends"]);
  });
  it("uses DEEPEN_ROOT for the darker Root Melt root target without sharing it with ends", () => {
    const result = inferFourZoneServiceShadow({ pattern: "ROOT_MELT", zoneInputs: [
      zone("roots", 5, { currentLevel: 7 }), zone("ends", 7, { currentLevel: 6 }),
    ] });
    expect(result.zones.map((item) => item.serviceDecision.action)).toEqual(["DEEPEN_ROOT", "LIFT_AND_DEPOSIT"]);
    expect(result.zones[0]?.serviceDecision.role).toBe("ROOT_DEPTH");
  });
  it("routes previously dark-dyed hair to corrective consultation", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [zone("roots", 9, { currentLevel: 5, dyeHistory: "PREVIOUSLY_COLORED" })] });
    expect(result.summary.overallStatus).toBe("CORRECTIVE_CONSULTATION");
    expect(result.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
    expect(result.zones[0]?.directionalEstimates).toEqual([]);
  });
  it("requires a strand test for high damage with lift", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [zone("roots", 7, { currentLevel: 5, damage: "CLEARLY_DAMAGED" })] });
    expect(result.summary.overallStatus).toBe("STRAND_TEST_REQUIRED");
    expect(result.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
    expect(result.zones[0]?.directionalEstimates).toEqual([]);
  });
  it("accepts roots only and lists omitted zones without inventing their targets", () => {
    const result = inferFourZoneServiceShadow({ pattern: "ROOT_MELT",
      zoneInputs: [zone("roots", 5, { currentLevel: 7 })] });
    expect(result.zones).toHaveLength(1);
    expect(result.zones[0]?.targetProfile.zoneId).toBe("roots");
    expect(result.summary.unprovidedZones).toEqual(["mid-lengths", "ends", "face-frame"]);
  });
  it("rejects mismatch, duplicate zones and empty input instead of partial inference", () => {
    expect(() => inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [{ targetProfile: profile("roots", 7), diagnosis: hair("ends") }] })).toThrow("ZONE_ID_MISMATCH");
    expect(() => inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [zone("roots", 7), zone("roots", 6)] })).toThrow("DUPLICATE_ZONE");
    expect(() => inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [] })).toThrow("EMPTY_ZONE_INPUTS");
  });
  it("keeps all execution gates closed and all component grams null", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [zone("roots", 7)] });
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.executionAllowed).toBe(false);
    expect(result.exportAllowed).toBe(false);
    expect(result.printAllowed).toBe(false);
    expect(result.summary.developerVol).toBeNull();
    expect(result.summary.developerGrams).toBeNull();
    expect(result.summary.componentGrams).toBeNull();
    expect(result.zones.every((item) => item.formulaCandidates.candidates.every((candidate) =>
      candidate.components.every((part) => part.grams === null)))).toBe(true);
  });
  it("pins the six V0.4.5 golden candidate scores without changing ranking", () => {
    const goldenTarget: TargetProfile = { zoneId: "global", targetLevel: 6.8, primaryReflection: 4,
      secondaryReflection: 3, mutingReflection: 8, saturation: "medium-low", source: "EMPLOYEE_CONFIRMED" };
    const ranked = simulateTargetCandidates(goldenTarget, {
      currentLevel: 5, hairHistory: "NATURAL", greyPercentage: 0, porosity: "UNKNOWN", dyeGrams: 60,
    });
    const scores = new Map(ranked.rankedCandidates.map((candidate) => [candidate.code, candidate.score]));
    expect(Object.fromEntries(["7/43", "8/34", "7/44", "6/41", "9/42", "6/4"]
      .map((code) => [code, scores.get(code)]))).toEqual({
      "7/43": 93, "8/34": 83, "7/44": 78, "6/41": 72, "9/42": 60, "6/4": 50,
    });
  });
  it("attaches estimates by candidate identity and rank without changing candidate order or scores", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [zone("roots", 6.8)] });
    const root = result.zones[0];
    expect(root).toBeDefined();
    expect(root?.directionalEstimates.map((item) => item.candidateRank))
      .toEqual(root?.formulaCandidates.candidates.map((item) => item.rank));
    expect(root?.directionalEstimates.map((item) => item.mainCode))
      .toEqual(root?.formulaCandidates.candidates.map((item) => item.mainCode));
    if (root === undefined) throw new Error("ROOT_RESULT_ABSENT_IN_TEST");
    const independentlyGenerated = generateFormulaCandidatesShadow({
      targetProfile: root.targetProfile,
      diagnosis: hair("roots"),
      serviceDecision: root.serviceDecision,
    });
    expect(root.formulaCandidates.candidates.map((item) => ({
      code: item.mainCode, rank: item.rank, score: item.score,
      ratios: item.components.map((part) => part.ratio),
    }))).toEqual(independentlyGenerated.candidates.map((item) => ({
      code: item.mainCode, rank: item.rank, score: item.score,
      ratios: item.components.map((part) => part.ratio),
    })));
    expect(root?.directionalEstimates.every((item) =>
      item.calibrationStatus === "UNCALIBRATED_SHADOW" && item.approvedForFormulaExecution === false &&
      item.developerVol === null && item.developerGrams === null)).toBe(true);
  });

  it("passes high underlying warmth against the provisionally cool Ash target", () => {
    const ashTarget = profileWithPrimary("roots", 7, 1);
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [{
      targetProfile: ashTarget, diagnosis: hair("roots"), underlyingWarmth: "HIGH",
    }] });
    const root = result.zones[0];
    expect(root?.underlyingWarmth).toBe("HIGH");
    expect(root?.directionalEstimates.length).toBeGreaterThan(0);
    expect(root?.directionalEstimates.every((item) => item.warmthBreakthroughRisk === "HIGH")).toBe(true);
  });

  it("raises global warmth summary for high underlying warmth against Ash targets", () => {
    const result = inferFourZoneServiceShadow({ pattern: "BALAYAGE", zoneInputs: [
      { targetProfile: profileWithPrimary("roots", 7, 1), diagnosis: hair("roots"), underlyingWarmth: "HIGH" },
      { targetProfile: profileWithPrimary("ends", 7, 1), diagnosis: hair("ends") },
    ] });
    expect(result.summary.directionalRiskSummary.highestWarmthBreakthroughRisk).toBe("HIGH");
    expect(result.summary.directionalRiskSummary.hasIncompleteEstimate).toBe(true);
  });

  it("keeps warmth risk indeterminate when no underlying warmth observation is supplied", () => {
    const ashTarget = profileWithPrimary("roots", 7, 1);
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [{
      targetProfile: ashTarget, diagnosis: hair("roots"),
    }] });
    expect(result.zones[0]?.directionalEstimates.every((item) =>
      item.warmthBreakthroughRisk === "INDETERMINATE")).toBe(true);
  });

  it("maps medium underlying warmth against an Ash target to medium risk", () => {
    const result = inferFourZoneServiceShadow({ pattern: "GLOBAL", zoneInputs: [{
      targetProfile: profileWithPrimary("roots", 7, 1), diagnosis: hair("roots"), underlyingWarmth: "MEDIUM",
    }] });
    expect(result.zones[0]?.directionalEstimates.length).toBeGreaterThan(0);
    expect(result.zones[0]?.directionalEstimates.every((item) => item.warmthBreakthroughRisk === "MEDIUM")).toBe(true);
  });

  it("keeps incomplete grey and lightening states visible in the risk summary", () => {
    const grey = inferFourZoneServiceShadow({ pattern: "GLOBAL",
      zoneInputs: [zone("roots", 7, { greyPercentage: 80 }, "FULL_COVERAGE")] });
    expect(grey.summary.overallStatus).toBe("INCOMPLETE_FAMILY");
    expect(grey.summary.directionalRiskSummary.highestGreyCoverageRisk).toBe("UNCONFIRMED");
    expect(grey.summary.directionalRiskSummary.hasIncompleteEstimate).toBe(true);
    const balayage = inferFourZoneServiceShadow({ pattern: "BALAYAGE", zoneInputs: [
      zone("roots", 5, { currentLevel: 7 }), zone("mid-lengths", 7, { currentLevel: 6 }),
      zone("ends", 8, { currentLevel: 5 }), zone("face-frame", 7, { currentLevel: 6 }),
    ] });
    const ends = balayage.zones.find((item) => item.diagnosis.zoneId === "ends");
    expect(balayage.summary.overallStatus).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(ends?.formulaCandidates.status).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(ends?.directionalEstimates).toEqual([]);
    expect(balayage.summary.directionalRiskSummary.hasIncompleteEstimate).toBe(true);
  });

  it("raises banding risk when prior colour and inter-zone level differences coexist", () => {
    const result = inferFourZoneServiceShadow({ pattern: "BALAYAGE", zoneInputs: [
      zone("roots", 5, { currentLevel: 7, dyeHistory: "PREVIOUSLY_COLORED" }),
      zone("ends", 7, { currentLevel: 4, dyeHistory: "PREVIOUSLY_COLORED" }),
    ] });
    const estimates = result.zones.flatMap((item) => item.directionalEstimates);
    expect(estimates.length).toBeGreaterThan(0);
    expect(estimates.every((item) => item.bandingRisk === "HIGH")).toBe(true);
  });

});
