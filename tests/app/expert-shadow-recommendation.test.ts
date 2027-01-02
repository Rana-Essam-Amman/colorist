import { describe, expect, it, vi } from "vitest";
import {
  assembleExpertShadowRecommendation,
  createExpertShadowRecommendationRequest,
  validateExpertShadowRecommendationRequest,
} from "../../src/app/expert-shadow-recommendation.js";
import type { ExpertShadowRecommendationBuilderGateRequest } from "../../src/app/expert-shadow-recommendation.js";
import { MODA_STYLING_REFLECTION_REFERENCE } from "../../src/domain/formula/moda-styling-reflection-reference.js";
import {
  createJointBlendDeveloperRankingRequest,
  rankJointBlendDeveloperCandidates,
} from "../../src/app/joint-blend-developer-ranking.js";
import type { ExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from "../../src/app/reference-look-matching.js";
import type { JointBlendDeveloperRankingRequest } from "../../src/app/joint-blend-developer-ranking.js";
function context(
  confirmed = true,
  porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "LOW",
  currentLevel = 6,
): ExpertDecisionContext {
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
function jointRequest(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1, rankingId: "joint_v075", createdAt: "2026-12-31T10:20:00Z",
    context: context(), blends: [
      { candidateId: "blendA", components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6, naturalShare: 0.2, blendScore: 90 },
      { candidateId: "blendB", components: [{ shadeCode: "7/1", percentage: 100 }],
        predictedLevel: 7, naturalShare: 0, blendScore: 80 },
    ], ...overrides,
  };
}

function outer(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    recommendationId: "recommendation_v076",
    createdAt: "2026-12-31T10:30:00Z",
    jointRequest: jointRequest(),
    ...overrides,
  };
}
function assemble(overrides: Record<string, unknown> = {}) {
  return assembleExpertShadowRecommendation(
    createExpertShadowRecommendationRequest(outer(overrides)),
  );
}
describe("expert shadow recommendation assembly", () => {
  it("bypasses joint ranking for a validated builder-gated packet", () => {
    const builderResult: ExpertShadowRecommendationBuilderGateRequest["builderResult"] = {
      status: "GATED",
      candidates: [],
      catalogShadeCount: 0,
      availableShadeCount: 0,
      excludedUnavailable: [],
      excludedSpecial: [],
      excludedIncompatible: [],
      warnings: ["TARGET_DEPTH_RANGE_ABSENT", "CATALOG_REVIEW_NOTE"],
      referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status,
      shadowOnly: true,
      approvedForFormulaExecution: false,
      developerGramsConfirmed: null,
    };
    const rankSpy = vi.fn(rankJointBlendDeveloperCandidates);
    const packet = assembleExpertShadowRecommendation({
      schemaVersion: 1,
      recommendationId: "gated_no_depth_range",
      createdAt: "2027-01-01T10:00:00Z",
      builderResult,
      contextBlockers: ["TARGET_DEPTH_RANGE_REQUIRED"],
      contextWarnings: [],
    }, { rankJointBlendDeveloperCandidates: rankSpy });
    expect(rankSpy).not.toHaveBeenCalled();
    expect(packet.status).toBe("GATED");
    expect(packet.topCandidate).toBeNull();
    expect(packet.alternatives).toEqual([]);
    expect(packet.aggregatedWarnings).toEqual(builderResult.warnings);
    expect(packet.jointRankingId).toBeNull();
    expect(packet.scoreWeights).toBeNull();
    expect(packet.shadowOnly).toBe(true);
    expect(packet.approvedForFormulaExecution).toBe(false);
    expect(packet.developerGramsConfirmed).toBeNull();
  });
  it("rejects malformed gated packet identity, timestamp, context and warning cause", () => {
    const builderResult: ExpertShadowRecommendationBuilderGateRequest["builderResult"] = {
      status: "GATED", candidates: [], catalogShadeCount: 0, availableShadeCount: 0,
      excludedUnavailable: [], excludedSpecial: [], excludedIncompatible: [],
      warnings: ["TARGET_DEPTH_RANGE_INVALID"],
      referenceStatus: MODA_STYLING_REFLECTION_REFERENCE.status,
      shadowOnly: true, approvedForFormulaExecution: false, developerGramsConfirmed: null,
    };
    const valid = {
      schemaVersion: 1 as const,
      recommendationId: "gated_invalid_range",
      createdAt: "2027-01-01T10:00:00Z",
      builderResult,
      contextBlockers: ["TARGET_DEPTH_RANGE_INVALID"],
      contextWarnings: [],
    };
    const invalidInputs: unknown[] = [
      { ...valid, recommendationId: "bad id" },
      { ...valid, createdAt: "not-a-date" },
      { ...valid, contextBlockers: [" "] },
      { ...valid, contextWarnings: [4] },
      { ...valid, builderResult: { ...builderResult, warnings: [] } },
      { ...valid, builderResult: { ...builderResult, warnings: ["OTHER_WARNING"] } },
      { ...valid, builderResult: { ...builderResult, warnings: ["TARGET_DEPTH_RANGE_ABSENT", "TARGET_DEPTH_RANGE_INVALID"] } },
    ];
    for (const invalid of invalidInputs) {
      expect(() => Reflect.apply(assembleExpertShadowRecommendation, undefined, [invalid])).toThrow(
        "INVALID_BUILDER_GATE_REQUEST at root",
      );
    }
  });

  it("assembles a frozen employee review packet without opening execution", () => {
    const packet = assemble();
    expect(packet.status).toBe("READY_FOR_EMPLOYEE_REVIEW");
    expect(packet.topCandidate?.volume).toBe(10);
    expect(packet.employeeConfirmationChecklist).toHaveLength(5);
    expect(packet.unresolvedItems).toHaveLength(4);
    expect(packet.approvedForFormulaExecution).toBe(false);
    expect(packet.developerGramsConfirmed).toBeNull();
    expect(packet.employeeConfirmationRequired).toBe(true);
    expect(Object.isFrozen(packet)).toBe(true);
    expect(Object.isFrozen(packet.topCandidate)).toBe(true);
    expect(Object.isFrozen(packet.availableVolumes)).toBe(true);
    expect("processingTime" in packet).toBe(false);
    expect("developerGrams" in packet).toBe(false);
    expect("mixingRatio" in packet).toBe(false);
  });
  it("defaults maxCandidates to five and available volumes to the literal joint default", () => {
    const request = createExpertShadowRecommendationRequest(outer());
    expect(request.jointRequest.maxCandidates).toBe(5);
    expect(request.jointRequest.availableVolumes).toEqual([10, 20, 30, 40]);
    expect(assembleExpertShadowRecommendation(request).availableVolumes).toEqual([10, 20, 30, 40]);
  });
  it("preserves explicit maxCandidates and explicit available volumes", () => {
    const request = createExpertShadowRecommendationRequest(outer({
      jointRequest: jointRequest({ maxCandidates: 2, availableVolumes: [30, 10] }),
    }));
    expect(request.jointRequest.maxCandidates).toBe(2);
    expect(assembleExpertShadowRecommendation(request).availableVolumes).toEqual([30, 10]);
  });
  it("preserves an explicitly empty available-volume list", () => {
    const packet = assemble({ jointRequest: jointRequest({ availableVolumes: [] }) });
    expect(packet.status).toBe("NO_CANDIDATES");
    expect(packet.availableVolumes).toEqual([]);
    expect(packet.topCandidate).toBeNull();
    expect(packet.alternatives).toEqual([]);
  });
  it("does not replace present invalid defaults", () => {
    expect(() => createExpertShadowRecommendationRequest(outer({
      jointRequest: jointRequest({ maxCandidates: null }),
    }))).toThrow("INVALID_JOINT_REQUEST at jointRequest.maxCandidates");
    expect(() => createExpertShadowRecommendationRequest(outer({
      jointRequest: jointRequest({ availableVolumes: null }),
    }))).toThrow("INVALID_JOINT_REQUEST at jointRequest.availableVolumes");
    expect(() => createExpertShadowRecommendationRequest(outer({
      jointRequest: jointRequest({ maxCandidates: undefined }),
    }))).toThrow("INVALID_JOINT_REQUEST at jointRequest.maxCandidates");
    expect(() => createExpertShadowRecommendationRequest(outer({
      jointRequest: jointRequest({ availableVolumes: undefined }),
    }))).toThrow("INVALID_JOINT_REQUEST at jointRequest.availableVolumes");
  });
  it("rejects unknown outer fields and invalid identifiers", () => {
    expect(validateExpertShadowRecommendationRequest({ ...outer(), freeText: "x" }).errors)
      .toContainEqual({ code: "UNKNOWN_FIELD", path: "freeText" });
    expect(validateExpertShadowRecommendationRequest(outer({ recommendationId: "bad id" })).errors)
      .toContainEqual({ code: "INVALID_IDENTIFIER", path: "recommendationId" });
  });
  it("prefixes joint validation paths and does not mutate caller input", () => {
    const invalid = outer({ jointRequest: jointRequest({ maxCandidates: 0 }) });
    expect(validateExpertShadowRecommendationRequest(invalid).errors).toContainEqual({
      code: "INVALID_JOINT_REQUEST", path: "jointRequest.maxCandidates",
    });
    const raw = outer();
    const before = JSON.stringify(raw);
    createExpertShadowRecommendationRequest(raw);
    expect(JSON.stringify(raw)).toBe(before);
  });
  it("matches the direct ranker defaults for status, top candidate and counts", () => {
    const raw = jointRequest() as JointBlendDeveloperRankingRequest;
    const direct = rankJointBlendDeveloperCandidates(raw);
    const packet = assembleExpertShadowRecommendation(
      createExpertShadowRecommendationRequest(outer({ jointRequest: raw })),
    );
    expect(packet.status).toBe("READY_FOR_EMPLOYEE_REVIEW");
    expect(packet.topCandidate).toEqual(direct.candidates[0]);
    expect(packet.candidateCount).toBe(direct.candidates.length);
    expect(packet.evaluatedPairCount).toBe(direct.evaluatedPairCount);
    expect(packet.contextBlockers).toEqual(direct.contextBlockers);
    expect(packet.contextWarnings).toEqual(direct.contextWarnings);
    expect(packet.blendCount).toBe(direct.blendCount);
    expect(packet.scoreWeights).toEqual(direct.scoreWeights);
    expect(packet.availableVolumes).toEqual([10, 20, 30, 40]);
  });
  it("deduplicates warnings while preserving context-first order", () => {
    const packet = assemble();
    expect(packet.aggregatedWarnings).toEqual([
      ...new Set([
        ...packet.contextWarnings,
        ...(packet.topCandidate?.developerWarnings ?? []),
      ]),
    ]);
  });
  it("keeps the input request and nested joint snapshot immutable", () => {
    const request = createExpertShadowRecommendationRequest(outer());
    expect(Object.isFrozen(request)).toBe(true);
    expect(Object.isFrozen(request.jointRequest)).toBe(true);
    expect(Object.isFrozen(request.jointRequest.blends)).toBe(true);
  });
  it("assembles fragile-hair ordering and excludes alternative warnings", () => {
    const raw = jointRequest({
      context: context(true, "HIGH", 4),
      blends: [
        { candidateId: "blendA", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6.5, naturalShare: 0, blendScore: 95 },
        { candidateId: "blendB", components: [{ shadeCode: "8/1", percentage: 100 }],
          predictedLevel: 5.8, naturalShare: 0, blendScore: 90 },
      ],
      maxCandidates: 5,
    });
    const direct = rankJointBlendDeveloperCandidates(
      createJointBlendDeveloperRankingRequest(raw),
    );
    const packet = assemble({ jointRequest: raw });
    expect(packet.topCandidate?.candidateId).toBe("blendB");
    expect(packet.topCandidate?.volume).toBe(20);
    expect(packet.topCandidate?.jointScore).toBe(88.3);
    expect(packet.alternatives[0]?.candidateId).toBe("blendA");
    expect(packet.alternatives[0]?.volume).toBe(30);
    const expectedWarnings = [...new Set([
      ...direct.contextWarnings,
      ...(direct.candidates[0]?.developerWarnings ?? []),
    ])];
    expect(packet.aggregatedWarnings).toEqual(expectedWarnings);
    const alternativeOnlyWarnings = direct.candidates.slice(1)
      .flatMap(candidate => candidate.developerWarnings)
      .filter(warning => !expectedWarnings.includes(warning));
    for (const warning of alternativeOnlyWarnings) {
      expect(packet.aggregatedWarnings).not.toContain(warning);
    }
  });
  it("marks the top candidate for service review and includes route confirmation", () => {
    const packet = assemble({
      jointRequest: jointRequest({
        context: context(true, "LOW", 3),
        blends: [{
          candidateId: "service", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6.8, naturalShare: 0, blendScore: 90,
        }],
      }),
    });
    expect(packet.status).toBe("NEEDS_SERVICE_REVIEW");
    expect(packet.topCandidate?.volume).toBe(40);
    expect(packet.topCandidate?.jointScore).toBe(86.5);
    expect(packet.aggregatedWarnings).toContain("SERVICE_REVIEW_RECOMMENDED");
    expect(packet.employeeConfirmationChecklist).toContain("CONFIRM_SERVICE_ROUTE");
  });
  it("passes through employee-input and safety gates with no candidates", () => {
    const employee = assemble({
      jointRequest: jointRequest({ context: context(false) }),
    });
    expect(employee.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(employee.topCandidate).toBeNull();
    expect(employee.alternatives).toEqual([]);
    expect(employee.employeeConfirmationChecklist).toHaveLength(3);
    const safetyContext = context();
    const safety = assemble({
      jointRequest: jointRequest({
        context: {
          ...safetyContext,
          constraints: { ...safetyContext.constraints, strandTestStatus: "FAILED" },
        },
      }),
    });
    expect(safety.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(safety.topCandidate).toBeNull();
    expect(safety.alternatives).toEqual([]);
    expect(safety.employeeConfirmationChecklist).toEqual([]);
  });
  it("deduplicates alternative Candidate IDs while preserving the full ranked count", () => {
    const packet = assemble({ jointRequest: jointRequest({ maxCandidates: 5 }) });
    expect(packet.candidateCount).toBe(5);
    expect(packet.alternatives).toHaveLength(1);
    expect(packet.topCandidate).not.toBeNull();
  });

  it("assembles fragile-hair ordering and excludes alternative warnings", () => {
    const packet = assemble({
      jointRequest: jointRequest({
        context: context(true, "HIGH", 4),
        blends: [
          { candidateId: "blendA", components: [{ shadeCode: "7/1", percentage: 100 }],
            predictedLevel: 6.5, naturalShare: 0, blendScore: 95 },
          { candidateId: "blendB", components: [{ shadeCode: "8/1", percentage: 100 }],
            predictedLevel: 5.8, naturalShare: 0, blendScore: 90 },
        ],
        maxCandidates: 5,
      }),
    });
    expect(packet.topCandidate?.candidateId).toBe("blendB");
    expect(packet.topCandidate?.volume).toBe(20);
    expect(packet.topCandidate?.jointScore).toBe(88.3);
    expect(packet.alternatives[0]?.candidateId).toBe("blendA");
    expect(packet.alternatives[0]?.volume).toBe(30);
  });
  it("marks service review and includes route confirmation", () => {
    const packet = assemble({
      jointRequest: jointRequest({
        context: context(true, "LOW", 3),
        blends: [{
          candidateId: "service", components: [{ shadeCode: "7/1", percentage: 100 }],
          predictedLevel: 6.8, naturalShare: 0, blendScore: 90,
        }],
      }),
    });
    expect(packet.status).toBe("NEEDS_SERVICE_REVIEW");
    expect(packet.topCandidate?.volume).toBe(40);
    expect(packet.topCandidate?.jointScore).toBe(86.5);
    expect(packet.aggregatedWarnings).toContain("SERVICE_REVIEW_RECOMMENDED");
    expect(packet.employeeConfirmationChecklist).toContain("CONFIRM_SERVICE_ROUTE");
  });
  it("passes through employee-input and safety gates without candidates", () => {
    const employee = assemble({
      jointRequest: jointRequest({ context: context(false) }),
    });
    expect(employee.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(employee.topCandidate).toBeNull();
    expect(employee.alternatives).toEqual([]);
    expect(employee.employeeConfirmationChecklist).toHaveLength(3);
    const safetyContext = context();
    const safety = assemble({
      jointRequest: jointRequest({
        context: {
          ...safetyContext,
          constraints: { ...safetyContext.constraints, strandTestStatus: "FAILED" },
        },
      }),
    });
    expect(safety.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(safety.topCandidate).toBeNull();
    expect(safety.alternatives).toEqual([]);
    expect(safety.employeeConfirmationChecklist).toEqual([]);
  });
  it("deduplicates alternative Candidate IDs and retains the total candidate count", () => {
    const packet = assemble({ jointRequest: jointRequest({ maxCandidates: 5 }) });
    expect(packet.candidateCount).toBe(5);
    expect(packet.alternatives).toHaveLength(2);
    expect(packet.topCandidate).not.toBeNull();
  });

});
