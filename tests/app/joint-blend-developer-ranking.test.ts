import { describe, expect, it } from "vitest";
import {
  createJointBlendDeveloperRankingRequest,
  rankJointBlendDeveloperCandidates,
  validateJointBlendDeveloperRankingRequest,
} from "../../src/app/joint-blend-developer-ranking.js";
import type { ExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from "../../src/app/reference-look-matching.js";

function context(confirmed = true, porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "LOW"): ExpertDecisionContext {
  const zone: CurrentHairDiagnosis["zones"]["root"] = {
    currentLevel: 6, naturalLevel: 6, greyPercent: 0, resistantGrey: "NO",
    existingColor: "NATURAL", porosity, elasticity: "GOOD", damage: "NONE",
    banding: "NONE", confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1, diagnosisId: "diag_joint", createdAt: "2026-12-31T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE", adapterId: null, adapterVersion: null,
    employeeConfirmed: confirmed, confirmedAt: confirmed ? "2026-12-31T10:05:00Z" : null,
    zones: { root: { ...zone }, mid: { ...zone }, ends: { ...zone }, faceFrame: { ...zone } },
    global: { hairLength: "LONG", strandThickness: "MEDIUM", density: "MEDIUM",
      scalpSensitivity: "NONE", previousChemicalServices: ["NONE"],
      lastChemicalServiceWeeksAgo: null, allergyTestStatus: "PASSED" },
  };
  const targetSummary: TargetSummary = { source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null,
    level: 6, reflections: [1], warmth: "WARM", saturation: "MEDIUM",
    contrast: "MEDIUM", employeeConfirmed: true };
  const match: ReferenceLookMatch = { lookId: "look_joint", score: 90, levelDelta: 0,
    reflectionOverlap: [1], reflectionMissing: [], reflectionExtra: [],
    warmthRelation: "SAME", saturationDelta: 0, contrastDelta: 0, reasons: ["LEVEL_EXACT"] };
  const referenceMatch: ReferenceMatchResult = { status: "OK", matches: [match],
    totalLabels: 1, eligibleLabels: 1, excludedHoldout: 0,
    excludedNotConfirmed: 0, excludedDuplicate: 0 };
  return { schemaVersion: 1, contextId: "context_joint", createdAt: "2026-12-31T10:10:00Z",
    targetSummary, diagnosis, referenceMatch, greyStrategy: "NO_COVERAGE",
    constraints: { allowBleach: "YES", allowPermanentColor: "YES",
      strandTestStatus: "PASSED", maxProcessingMinutes: null } };
}
function request(overrides: Record<string, unknown> = {}) {
  return createJointBlendDeveloperRankingRequest({
    schemaVersion: 1, rankingId: "joint_v075", createdAt: "2026-12-31T10:20:00Z",
    context: context(), blends: [
      { candidateId: "blendA", components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6, naturalShare: 0.2, blendScore: 90 },
      { candidateId: "blendB", components: [{ shadeCode: "7/1", percentage: 100 }],
        predictedLevel: 7, naturalShare: 0, blendScore: 80 },
    ], ...overrides,
  });
}
describe("joint blend developer ranking", () => {
  it("combines blend and developer scores with the specified weights", () => {
    const result = rankJointBlendDeveloperCandidates(request());
    expect(result.status).toBe("JOINT_CANDIDATES_RANKED");
    expect(result.blendCount).toBe(2);
    expect(result.evaluatedPairCount).toBe(8);
    expect(result.scoreWeights).toEqual({ blend: 0.65, developer: 0.35 });
    expect(result.candidates[0]?.jointScore).toBe(91.8);
  });
  it("penalizes fragile hair through the existing developer ranker", () => {
    const fragile = createJointBlendDeveloperRankingRequest({
      ...request(), context: context(true, "HIGH"),
    });
    const result = rankJointBlendDeveloperCandidates(fragile);
    const ten = result.candidates.find(item => item.volume === 10);
    const thirty = result.candidates.find(item => item.volume === 30);
    expect(ten?.developerScore).toBeGreaterThan(thirty?.developerScore ?? 0);
  });
  it("uses two-pass candidate diversity and then restores global ordering", () => {
    const result = rankJointBlendDeveloperCandidates(request({ maxCandidates: 4 }));
    expect(result.candidates).toHaveLength(4);
    expect(result.candidates[0]?.rank).toBe(1);
    expect(result.candidates[1]?.rank).toBe(2);
  });
  it("supports a single blend and a candidate limit larger than its pairs", () => {
    const result = rankJointBlendDeveloperCandidates(request({
      blends: [{ candidateId: "only", components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6, naturalShare: 0.2, blendScore: 90 }], maxCandidates: 4,
    }));
    expect(result.candidates).toHaveLength(4);
    expect(result.evaluatedPairCount).toBe(4);
  });
  it("returns employee-input and safety gates without candidates", () => {
    const employee = createJointBlendDeveloperRankingRequest({ ...request(), context: context(false) });
    expect(rankJointBlendDeveloperCandidates(employee).status).toBe("NEEDS_EMPLOYEE_INPUT");
    const safetyContext = context();
    const safety = createJointBlendDeveloperRankingRequest({
      ...request(), context: { ...safetyContext, constraints: { ...safetyContext.constraints, strandTestStatus: "FAILED" } },
    });
    expect(rankJointBlendDeveloperCandidates(safety).status).toBe("NEEDS_SAFETY_REVIEW");
  });
  it("rejects duplicate blend compositions regardless of component order", () => {
    const value = { ...request(), blends: [
      { candidateId: "a", components: [{ shadeCode: "6/0", percentage: 60 }, { shadeCode: "7/1", percentage: 40 }], predictedLevel: 6, naturalShare: 0, blendScore: 80 },
      { candidateId: "b", components: [{ shadeCode: "7/1", percentage: 40 }, { shadeCode: "6/0", percentage: 60 }], predictedLevel: 6, naturalShare: 0, blendScore: 80 },
    ] };
    expect(validateJointBlendDeveloperRankingRequest(value).errors).toContainEqual({
      code: "DUPLICATE_VALUE", path: "blends.1.components",
    });
  });
  it("sorts error codes in contract order and does not cascade invalid percentages", () => {
    const value = { ...request(), extra: true, blends: [{
      candidateId: "bad id", components: [{ shadeCode: "bad code!", percentage: 15 }],
      predictedLevel: 11, naturalShare: 2, blendScore: 120,
    }] };
    const result = validateJointBlendDeveloperRankingRequest(value);
    expect(result.errors.map(error => error.code)).toEqual([
      "UNKNOWN_FIELD", "INVALID_TYPE", "INVALID_IDENTIFIER",
      "NUMBER_OUT_OF_RANGE", "NUMBER_OUT_OF_RANGE", "NUMBER_OUT_OF_RANGE", "INVALID_SHADE_CODE",
    ]);
    expect(result.errors).not.toContainEqual({ code: "NUMBER_OUT_OF_RANGE", path: "blends.0.components" });
  });
  it("deep freezes the request and result", () => {
    const value = request();
    const result = rankJointBlendDeveloperCandidates(value);
    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.blends)).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.candidates)).toBe(true);
  });
  it("defaults volumes and max candidates, and preserves an explicit empty volume list", () => {
    expect(rankJointBlendDeveloperCandidates(request()).candidates).toHaveLength(5);
    const empty = rankJointBlendDeveloperCandidates(request({ availableVolumes: [] }));
    expect(empty.status).toBe("NO_CANDIDATES");
    expect(empty.evaluatedPairCount).toBe(0);
  });
});
