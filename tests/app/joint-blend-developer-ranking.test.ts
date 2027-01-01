import { describe, expect, it } from "vitest";
import {
  createJointBlendDeveloperRankingRequest,
  JOINT_BLEND_DEVELOPER_RANKING_ERROR_CODES,
  rankJointBlendDeveloperCandidates,
  validateJointBlendDeveloperRankingRequest,
} from "../../src/app/joint-blend-developer-ranking.js";
import { createDeveloperVolumeRankingRequest, rankDeveloperVolumes } from "../../src/app/developer-volume-ranking.js";
import type { ExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from "../../src/app/reference-look-matching.js";

function context(confirmed = true, porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "LOW", currentLevel = 6): ExpertDecisionContext {
  const zone: CurrentHairDiagnosis["zones"]["root"] = {
    currentLevel, naturalLevel: 6, greyPercent: 0, resistantGrey: "NO",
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
  it("accepts finite decimal predicted levels and preserves decimal blend fields", () => {
    const value = request({ blends: [
      { candidateId: "decimalA", components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6.5, naturalShare: 0.25, blendScore: 91.8 },
      { candidateId: "decimalB", components: [{ shadeCode: "7/1", percentage: 100 }],
        predictedLevel: 5.8, naturalShare: 0.35, blendScore: 88.3 },
    ] });
    expect(value.blends.map(blend => blend.predictedLevel)).toEqual([6.5, 5.8]);
    expect(validateJointBlendDeveloperRankingRequest(value).valid).toBe(true);
  });
  it.each([
    [0, "NUMBER_OUT_OF_RANGE"],
    [10.1, "NUMBER_OUT_OF_RANGE"],
    [Number.NaN, "INVALID_TYPE"],
    [Number.POSITIVE_INFINITY, "INVALID_TYPE"],
  ] as const)("rejects invalid predicted level %s with %s", (predictedLevel, code) => {
    const value = { ...request(), blends: [{
      candidateId: "badLevel", components: [{ shadeCode: "6/0", percentage: 100 }],
      predictedLevel, naturalShare: 0.2, blendScore: 90,
    }] };
    expect(validateJointBlendDeveloperRankingRequest(value).errors).toContainEqual({
      code, path: "blends.0.predictedLevel",
    });
  });
  it("keeps component percentages, developer volumes, and maxCandidates integer-only", () => {
    const fractionalPercentage = { ...request(), blends: [{
      candidateId: "fractionalPercentage", components: [{ shadeCode: "6/0", percentage: 15.5 }],
      predictedLevel: 6.5, naturalShare: 0.25, blendScore: 91.8,
    }] };
    expect(validateJointBlendDeveloperRankingRequest(fractionalPercentage).errors)
      .toContainEqual({ code: "INVALID_TYPE", path: "blends.0.components.0.percentage" });
    expect(validateJointBlendDeveloperRankingRequest({ ...request(), availableVolumes: [20.5] }).errors)
      .toContainEqual({ code: "INVALID_TYPE", path: "availableVolumes.0" });
    expect(validateJointBlendDeveloperRankingRequest({ ...request(), maxCandidates: 2.5 }).errors)
      .toContainEqual({ code: "INVALID_TYPE", path: "maxCandidates" });
  });
  it("puts blend B at 88.3 ahead of blend A at 88.0 on fragile hair", () => {
    const fragile = createJointBlendDeveloperRankingRequest({
      ...request(),
      context: context(true, "HIGH", 4),
      blends: [
        { candidateId: "blendA", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6.5, naturalShare: 0, blendScore: 95 },
        { candidateId: "blendB", components: [{ shadeCode: "8/1", percentage: 100 }],
          predictedLevel: 5.8, naturalShare: 0, blendScore: 90 },
      ],
      maxCandidates: 4,
    });
    const result = rankJointBlendDeveloperCandidates(fragile);
    expect(result.candidates.slice(0, 2).map(item => ({ candidateId: item.candidateId,
      predictedLevel: item.predictedLevel, volume: item.volume, developerScore: item.developerScore,
      jointScore: item.jointScore, liftDelta: item.liftDelta, fragileHair: item.fragileHair }))).toEqual([
      { candidateId: "blendB", predictedLevel: 5.8, volume: 20, developerScore: 85,
        jointScore: 88.3, liftDelta: 1.8, fragileHair: true },
      { candidateId: "blendA", predictedLevel: 6.5, volume: 30, developerScore: 75,
        jointScore: 88, liftDelta: 2.5, fragileHair: true },
    ]);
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
    expect(result.candidates.map(candidate => candidate.volume)).toEqual([10, 20, 30, 40]);
    expect(result.evaluatedPairCount).toBe(4);
  });
  it("keeps the two highest-scoring pairs per blend before filling remaining candidates", () => {
    const result = rankJointBlendDeveloperCandidates(request({
      blends: [
        { candidateId: "first", components: [{ shadeCode: "6/0", percentage: 100 }],
          predictedLevel: 6, naturalShare: 0.2, blendScore: 100 },
        { candidateId: "second", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6, naturalShare: 0.2, blendScore: 70 },
        { candidateId: "third", components: [{ shadeCode: "8/1", percentage: 100 }],
          predictedLevel: 6, naturalShare: 0.2, blendScore: 69 },
      ],
      maxCandidates: 5,
    }));
    expect(result.candidates.map(candidate => candidate.candidateId))
      .toEqual(["first", "first", "second", "third", "second"]);
    expect(result.candidates.filter(candidate => candidate.candidateId === "first")).toHaveLength(2);
    expect(result.candidates.map(candidate => candidate.blendScore)).toEqual([100, 100, 70, 69, 70]);
  });
  it("uses candidateId as the final deterministic tie breaker", () => {
    const result = rankJointBlendDeveloperCandidates(request({
      blends: [
        { candidateId: "zeta", components: [{ shadeCode: "6/0", percentage: 100 }],
          predictedLevel: 6, naturalShare: 0.2, blendScore: 80 },
        { candidateId: "alpha", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6, naturalShare: 0.2, blendScore: 80 },
      ],
      maxCandidates: 2,
    }));
    expect(result.candidates.map(candidate => candidate.candidateId)).toEqual(["alpha", "zeta"]);
  });
  it("supports a partial available-volume list without inventing candidates", () => {
    const result = rankJointBlendDeveloperCandidates(request({
      blends: [{ candidateId: "partial", components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6, naturalShare: 0.2, blendScore: 90 }],
      availableVolumes: [20, 30],
      maxCandidates: 5,
    }));
    expect(result.status).toBe("JOINT_CANDIDATES_RANKED");
    expect(result.evaluatedPairCount).toBe(2);
    expect(result.candidates.map(candidate => candidate.volume)).toEqual([20, 30]);
  });
  it("preserves developer reasons and warnings from the delegated ranker", () => {
    const expertContext = context(true, "HIGH", 4);
    const blend = { components: [{ shadeCode: "8/1", percentage: 100 }],
      predictedLevel: 6, naturalShare: 0 };
    const delegated = rankDeveloperVolumes(createDeveloperVolumeRankingRequest({
      schemaVersion: 1, rankingId: "joint_v075-meta", createdAt: "2026-12-31T10:20:00Z",
      context: expertContext, blend,
    }));
    const result = rankJointBlendDeveloperCandidates(request({
      context: expertContext,
      blends: [{ candidateId: "metadata", ...blend, blendScore: 90 }],
      maxCandidates: 4,
    }));
    for (const candidate of result.candidates) {
      const source = delegated.candidates.find(item => item.volume === candidate.volume);
      expect(candidate.developerReasons).toEqual(source?.reasons);
      expect(candidate.developerWarnings).toEqual(source?.warnings);
    }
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
  it("keeps the complete validation error vocabulary in specification order", () => {
    expect(JOINT_BLEND_DEVELOPER_RANKING_ERROR_CODES).toEqual([
      "INPUT_NOT_OBJECT", "UNKNOWN_FIELD", "REQUIRED_FIELD_ABSENT", "INVALID_TYPE",
      "SCHEMA_VERSION_UNSUPPORTED", "INVALID_IDENTIFIER", "INVALID_TIMESTAMP",
      "INVALID_ENUM_VALUE", "NUMBER_OUT_OF_RANGE", "DUPLICATE_VALUE",
      "INVALID_SHADE_CODE", "INVALID_CONTEXT",
    ]);
    const invalidVersion = validateJointBlendDeveloperRankingRequest({
      ...request(), schemaVersion: 2,
    });
    expect(invalidVersion.errors).toContainEqual({
      code: "SCHEMA_VERSION_UNSUPPORTED", path: "schemaVersion",
    });
  });
  it("accepts supported ISO timestamps and rejects malformed or timezone-free values", () => {
    expect(validateJointBlendDeveloperRankingRequest(request({
      createdAt: "2026-12-31T10:20:00.123+03:00",
    })).valid).toBe(true);
    for (const createdAt of [
      "2026-12-31T10:20:00", "2026-12-31T10:20:00.1234Z",
    ]) {
      expect(validateJointBlendDeveloperRankingRequest({ ...request(), createdAt }).errors)
        .toContainEqual({ code: "INVALID_TIMESTAMP", path: "createdAt" });
    }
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
  it("accepts four components with 35 and 45 percent shares", () => {
    const value = request({ blends: [{
      candidateId: "four_parts",
      components: [
        { shadeCode: "5/1", percentage: 35 },
        { shadeCode: "6/2", percentage: 45 },
        { shadeCode: "6/0", percentage: 10 },
        { shadeCode: "5/00", percentage: 10 },
      ],
      predictedLevel: 6, naturalShare: 0.1, blendScore: 82,
    }] });
    expect(validateJointBlendDeveloperRankingRequest(value).valid).toBe(true);
    const result = rankJointBlendDeveloperCandidates(value);
    expect(result.status).toBe("JOINT_CANDIDATES_RANKED");
    expect(result.candidates.length).toBeGreaterThan(0);
  });

  it("accepts 24 blend inputs and rejects 25, invalid increments, and invalid totals", () => {
    const blends = Array.from({ length: 24 }, (_, index) => ({
      candidateId: "candidate_" + index,
      components: [{ shadeCode: "6/X" + index, percentage: 100 }],
      predictedLevel: 6, naturalShare: 0, blendScore: 80,
    }));
    expect(validateJointBlendDeveloperRankingRequest(request({ blends })).valid).toBe(true);
    expect(validateJointBlendDeveloperRankingRequest({ ...request(), blends: [...blends, {
      candidateId: "candidate_24", components: [{ shadeCode: "6/X24", percentage: 100 }],
      predictedLevel: 6, naturalShare: 0, blendScore: 80,
    }] }).valid).toBe(false);
    const base = request();
    const invalidIncrement = { ...base, blends: [{ ...base.blends[0]!, components: [
      { shadeCode: "5/1", percentage: 37 }, { shadeCode: "6/2", percentage: 63 },
    ] }] };
    const invalidTotal = { ...base, blends: [{ ...base.blends[0]!, components: [
      { shadeCode: "5/1", percentage: 35 }, { shadeCode: "6/2", percentage: 60 },
    ] }] };
    expect(validateJointBlendDeveloperRankingRequest(invalidIncrement).valid).toBe(false);
    expect(validateJointBlendDeveloperRankingRequest(invalidTotal).valid).toBe(false);
  });

});
