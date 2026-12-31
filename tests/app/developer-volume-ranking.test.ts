import { describe, expect, it } from "vitest";
import {
  createDeveloperVolumeRankingRequest,
  rankDeveloperVolumes,
  validateDeveloperVolumeRankingRequest,
} from "../../src/app/developer-volume-ranking.js";
import type { ExpertDecisionContext } from
  "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from
  "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type {
  ReferenceLookMatch,
  ReferenceMatchResult,
} from "../../src/app/reference-look-matching.js";

function makeContext(
  currentLevel: number | null = 6,
  greyStrategy: ExpertDecisionContext["greyStrategy"] = "NO_COVERAGE",
  greyPercent = 0,
  porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "LOW",
  damage: CurrentHairDiagnosis["zones"]["root"]["damage"] = "NONE",
  employeeConfirmed = true,
  strandTestStatus: ExpertDecisionContext["constraints"]["strandTestStatus"] =
    "PASSED",
): ExpertDecisionContext {
  const zone: CurrentHairDiagnosis["zones"]["root"] = {
    currentLevel,
    naturalLevel: currentLevel,
    greyPercent,
    resistantGrey: "NO",
    existingColor: "NATURAL",
    porosity,
    elasticity: "GOOD",
    damage,
    banding: "NONE",
    confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1,
    diagnosisId: "diag_v074",
    createdAt: "2026-12-31T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    employeeConfirmed,
    confirmedAt: employeeConfirmed ? "2026-12-31T10:05:00Z" : null,
    zones: {
      root: { ...zone },
      mid: { ...zone },
      ends: { ...zone },
      faceFrame: { ...zone },
    },
    global: {
      hairLength: "LONG",
      strandThickness: "MEDIUM",
      density: "MEDIUM",
      scalpSensitivity: "NONE",
      previousChemicalServices: ["NONE"],
      lastChemicalServiceWeeksAgo: null,
      allergyTestStatus: "PASSED",
    },
  };
  const targetSummary: TargetSummary = {
    source: "EMPLOYEE_DESCRIPTION",
    targetReferenceId: null,
    level: currentLevel ?? 6,
    reflections: [1],
    warmth: "WARM",
    saturation: "MEDIUM",
    contrast: "MEDIUM",
    employeeConfirmed: true,
  };
  const match: ReferenceLookMatch = {
    lookId: "look_v074",
    score: 90,
    levelDelta: 0,
    reflectionOverlap: [1],
    reflectionMissing: [],
    reflectionExtra: [],
    warmthRelation: "SAME",
    saturationDelta: 0,
    contrastDelta: 0,
    reasons: ["LEVEL_EXACT"],
  };
  const referenceMatch: ReferenceMatchResult = {
    status: "OK",
    matches: [match],
    totalLabels: 1,
    eligibleLabels: 1,
    excludedHoldout: 0,
    excludedNotConfirmed: 0,
    excludedDuplicate: 0,
  };
  return {
    schemaVersion: 1,
    contextId: "context_v074",
    createdAt: "2026-12-31T10:10:00Z",
    targetSummary,
    diagnosis,
    referenceMatch,
    greyStrategy,
    constraints: {
      allowBleach: "YES",
      allowPermanentColor: "YES",
      strandTestStatus,
      maxProcessingMinutes: null,
    },
  };
}

function makeRequest(
  options: {
    currentLevel?: number | null;
    predictedLevel?: number;
    greyStrategy?: ExpertDecisionContext["greyStrategy"];
    greyPercent?: number;
    naturalShare?: number;
    porosity?: CurrentHairDiagnosis["zones"]["root"]["porosity"];
    damage?: CurrentHairDiagnosis["zones"]["root"]["damage"];
    availableVolumes?: (10 | 20 | 30 | 40)[];
    employeeConfirmed?: boolean;
    strandTestStatus?: ExpertDecisionContext["constraints"]["strandTestStatus"];
  } = {},
) {
  const context = makeContext(
    options.currentLevel === undefined ? 6 : options.currentLevel,
    options.greyStrategy,
    options.greyPercent,
    options.porosity,
    options.damage,
    options.employeeConfirmed,
    options.strandTestStatus,
  );
  return createDeveloperVolumeRankingRequest({
    schemaVersion: 1,
    rankingId: "rank_v074",
    createdAt: "2026-12-31T10:20:00Z",
    context,
    blend: {
      components: [{ shadeCode: "6/0", percentage: 100 }],
      predictedLevel: options.predictedLevel ?? 6,
      naturalShare: options.naturalShare ?? 0,
    },
    ...(options.availableVolumes === undefined
      ? {}
      : { availableVolumes: options.availableVolumes }),
  });
}

describe("developer volume ranking v0.7.4", () => {
  it("ranks deposit for healthy hair with 10 Vol at 95", () => {
    const result = rankDeveloperVolumes(makeRequest());
    expect(result.status).toBe("VOLUMES_RANKED");
    expect(result.candidates[0]).toMatchObject({ volume: 10, score: 95 });
    expect(result.liftDelta).toBe(0);
  });

  it("ranks full grey coverage with natural share at 20 Vol score 95", () => {
    const result = rankDeveloperVolumes(makeRequest({
      greyStrategy: "FULL_COVERAGE",
      greyPercent: 75,
      naturalShare: 0.3,
    }));
    expect(result.candidates[0]).toMatchObject({ volume: 20, score: 95 });
    expect(result.candidates.find((item) => item.volume === 10)?.warnings)
      .toContain("GREY_COVERAGE_VOLUME_CAUTION");
  });

  it("ranks mild lift with 20 Vol at 90", () => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 5,
      predictedLevel: 5.8,
    }));
    expect(result.candidates[0]).toMatchObject({ volume: 20, score: 90 });
  });

  it("ranks moderate lift with 20 then 30 Vol", () => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 5,
      predictedLevel: 6.5,
    }));
    expect(result.candidates.slice(0, 2)).toMatchObject([
      { volume: 20, score: 85 },
      { volume: 30, score: 80 },
    ]);
  });

  it("ranks strong lift with 30 Vol at 90", () => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 4,
      predictedLevel: 6.5,
    }));
    expect(result.candidates[0]).toMatchObject({ volume: 30, score: 90 });
  });

  it("reduces strong lift scores for high porosity hair", () => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 4,
      predictedLevel: 6.5,
      porosity: "HIGH",
    }));
    expect(result.candidates[0]).toMatchObject({ volume: 30, score: 75 });
    expect(result.candidates[0]?.warnings).toContain("HIGH_VOLUME_ON_FRAGILE_HAIR");
    expect(result.candidates.find((item) => item.volume === 40)?.score).toBe(40);
  });

  it("recommends service review when lift exceeds three", () => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 3,
      predictedLevel: 6.8,
    }));
    expect(result.candidates[0]).toMatchObject({ volume: 40, score: 80 });
    expect(result.candidates.every((item) =>
      item.warnings.includes("SERVICE_REVIEW_RECOMMENDED"),
    )).toBe(true);
  });

  it("honours partial availability and defaults to every volume", () => {
    const partial = rankDeveloperVolumes(makeRequest({
      currentLevel: 5,
      predictedLevel: 5.8,
      availableVolumes: [10, 30, 40],
    }));
    expect(partial.availableVolumes).toEqual([10, 30, 40]);
    expect(partial.candidates.map((item) => item.volume)).toEqual([30, 10, 40]);
    const defaults = rankDeveloperVolumes(makeRequest());
    expect(defaults.availableVolumes).toEqual([10, 20, 30, 40]);
  });

  it("returns no candidates for an empty available volume list", () => {
    const result = rankDeveloperVolumes(makeRequest({ availableVolumes: [] }));
    expect(result.status).toBe("NO_CANDIDATES");
    expect(result.candidates).toEqual([]);
  });

  it("returns safety review with context blockers and no candidates", () => {
    const result = rankDeveloperVolumes(makeRequest({
      strandTestStatus: "FAILED",
    }));
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.contextBlockers).toContain("STRAND_TEST_FAILED");
    expect(result.candidates).toEqual([]);
  });

  it("returns employee input when diagnosis is unconfirmed", () => {
    const result = rankDeveloperVolumes(makeRequest({ employeeConfirmed: false }));
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(result.contextBlockers).toContain("DIAGNOSIS_NOT_CONFIRMED");
    expect(result.candidates).toEqual([]);
  });

  it("returns employee input when current level is absent", () => {
    const result = rankDeveloperVolumes(makeRequest({ currentLevel: null }));
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(result.liftDelta).toBeNull();
    expect(result.candidates).toEqual([]);
  });

  it("marks moderate and severe damage as fragile", () => {
    const moderate = rankDeveloperVolumes(makeRequest({ damage: "MODERATE" }));
    const severe = rankDeveloperVolumes(makeRequest({ damage: "SEVERE" }));
    expect(moderate.fragileHair).toBe(true);
    expect(severe.fragileHair).toBe(true);
  });

  it("keeps candidate fields limited to volume score reasons and warnings", () => {
    const result = rankDeveloperVolumes(makeRequest());
    expect(Object.keys(result.candidates[0] ?? {}).sort()).toEqual([
      "reasons",
      "score",
      "volume",
      "warnings",
    ]);
  });

  it("deep freezes a cloned request without mutating the caller", () => {
    const input = {
      schemaVersion: 1,
      rankingId: "rank_freeze",
      createdAt: "2026-12-31T10:20:00Z",
      context: makeContext(),
      blend: {
        components: [{ shadeCode: "6/0", percentage: 100 }],
        predictedLevel: 6,
        naturalShare: 0,
      },
    };
    const request = createDeveloperVolumeRankingRequest(input);
    expect(Object.isFrozen(request)).toBe(true);
    expect(Object.isFrozen(request.blend.components[0])).toBe(true);
    expect(Object.isFrozen(input)).toBe(false);
  });

  it("rejects unknown personal fields, links, and free text", () => {
    const request = makeRequest();
    const invalid = {
      ...request,
      customerName: "private",
      imageUrl: "https://example.com/photo",
      notes: "free text",
    };
    expect(validateDeveloperVolumeRankingRequest(invalid).errors)
      .toContainEqual({ code: "UNKNOWN_FIELD", path: "customerName" });
  });

  it("rejects duplicate shade codes and volume entries", () => {
    const request = makeRequest();
    const duplicateBlend = {
      ...request,
      blend: {
        ...request.blend,
        components: [
          { shadeCode: "6/0", percentage: 50 },
          { shadeCode: "6/0", percentage: 50 },
        ],
      },
    };
    const duplicateVolumes = { ...request, availableVolumes: [20, 20] };
    expect(validateDeveloperVolumeRankingRequest(duplicateBlend).errors)
      .toContainEqual({
        code: "DUPLICATE_VALUE",
        path: "blend.components.1.shadeCode",
      });
    expect(validateDeveloperVolumeRankingRequest(duplicateVolumes).errors)
      .toContainEqual({
        code: "DUPLICATE_VALUE",
        path: "availableVolumes.1",
      });
  });

  it("rejects out-of-range volumes and invalid component totals", () => {
    const request = makeRequest();
    const invalidVolume = { ...request, availableVolumes: [5] };
    const invalidTotal = {
      ...request,
      blend: {
        ...request.blend,
        components: [{ shadeCode: "6/0", percentage: 90 }],
      },
    };
    expect(validateDeveloperVolumeRankingRequest(invalidVolume).errors)
      .toContainEqual({
        code: "INVALID_ENUM_VALUE",
        path: "availableVolumes.0",
      });
    expect(validateDeveloperVolumeRankingRequest(invalidTotal).errors)
      .toContainEqual({
        code: "NUMBER_OUT_OF_RANGE",
        path: "blend.components",
      });
  });

  it("prefixes nested context validation errors", () => {
    const request = makeRequest();
    const invalid = {
      ...request,
      context: { ...request.context, greyStrategy: "UNKNOWN_STRATEGY" },
    };
    expect(validateDeveloperVolumeRankingRequest(invalid).errors)
      .toContainEqual({
        code: "INVALID_CONTEXT",
        path: "context.greyStrategy",
      });
  });

  it("returns one root error for a non-object input", () => {
    expect(validateDeveloperVolumeRankingRequest(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
  });

  it("throws the first validation code and path", () => {
    expect(() => createDeveloperVolumeRankingRequest({}))
      .toThrow("REQUIRED_FIELD_ABSENT at blend");
  });

  it.each([
    [0, 95],
    [1, 90],
    [2, 85],
    [3, 90],
    [3.1, 80],
  ])("applies the base score boundary for lift delta %s", (delta, expected) => {
    const result = rankDeveloperVolumes(makeRequest({
      currentLevel: 5,
      predictedLevel: 5 + delta,
    }));
    expect(result.candidates[0]?.score).toBe(expected);
  });

  it.each([
    ["NONE", false],
    ["MODERATE", true],
    ["SEVERE", true],
  ] as const)("derives fragile hair from damage %s", (damage, expected) => {
    const result = rankDeveloperVolumes(makeRequest({ damage }));
    expect(result.fragileHair).toBe(expected);
  });
});
