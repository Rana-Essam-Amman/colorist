import { describe, expect, it } from "vitest";
import {
  createShadeBlendSolverRequest,
  solveShadeBlends,
  validateShadeBlendSolverRequest,
} from "../../src/app/shade-blend-solver.js";
import type { ExpertDecisionContext } from
  "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from
  "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from
  "../../src/app/reference-look-matching.js";
import type { ShadeCandidate } from "../../src/app/shade-candidate-ranking.js";

function context(
  targetOverrides: Partial<TargetSummary> = {},
  greyStrategy: ExpertDecisionContext["greyStrategy"] = "NO_COVERAGE",
  currentLevel = 5,
  greyPercent = 0,
  porosity: CurrentHairDiagnosis["zones"]["root"]["porosity"] = "LOW",
): ExpertDecisionContext {
  const zone = {
    currentLevel,
    naturalLevel: currentLevel,
    greyPercent,
    resistantGrey: "NO" as const,
    existingColor: "NATURAL" as const,
    porosity,
    elasticity: "GOOD" as const,
    damage: "NONE" as const,
    banding: "NONE" as const,
    confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1,
    diagnosisId: "diag_v072",
    createdAt: "2026-12-31T10:00:00Z",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    employeeConfirmed: true,
    confirmedAt: "2026-12-31T10:05:00Z",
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
    level: 6,
    reflections: [1],
    warmth: "NEUTRAL",
    saturation: "MEDIUM",
    contrast: "MEDIUM",
    employeeConfirmed: true,
    ...targetOverrides,
  };
  const match: ReferenceLookMatch = {
    lookId: "look_072",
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
    contextId: "context_v072",
    createdAt: "2026-12-31T10:00:00Z",
    targetSummary,
    diagnosis,
    referenceMatch,
    greyStrategy,
    constraints: {
      allowBleach: "NO",
      allowPermanentColor: "YES",
      strandTestStatus: "PASSED",
      maxProcessingMinutes: 120,
    },
  };
}
function candidate(
  shadeCode: string,
  level: number,
  reflections: number[],
  warmth: ShadeCandidate["warmth"] = "WARM",
): ShadeCandidate {
  return { shadeCode, level, reflections, warmth };
}
function request(
  catalog: ShadeCandidate[],
  overrides: Record<string, unknown> = {},
) {
  return createShadeBlendSolverRequest({
    schemaVersion: 1,
    solverId: "blend_v072",
    createdAt: "2026-12-31T10:10:00Z",
    context: context(),
    catalog,
    ...overrides,
  });
}
describe("shade blend solver v0.7.2", () => {
  it("ranks a single exact shade at 100", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1], "NEUTRAL"),
    ]));
    expect(result.status).toBe("BLENDS_RANKED");
    const best = result.candidates[0];
    if (!best) throw new Error("Expected one ranked blend");
    expect(best.components).toEqual([
      { shadeCode: "6/1", percentage: 100 },
    ]);
    expect(best.score).toBe(100);
    expect(result.generatedCount).toBe(1);
  });

  it("recalculates a mixed blend's level, reflection profile and natural share", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "NEUTRAL"),
      candidate("7/1", 7, [1], "NEUTRAL"),
    ], {
      context: context({ level: 6, reflections: [1], warmth: "NEUTRAL" }),
    }));
    const blend = result.candidates.find((item) =>
      item.components.length === 2 &&
      item.components.some((part) => part.shadeCode === "6/0" &&
        part.percentage === 80),
    );
    expect(blend).toBeDefined();
    expect(blend?.predictedLevel).toBe(6.2);
    expect(blend?.naturalShare).toBe(0.8);
    expect(blend?.predictedReflectionProfile).toEqual([
      { reflection: 1, share: 1 },
    ]);
    expect(blend?.score).toBe(96.5);
  });

  it("ranks the specified copper scenario with the 80/20 blend first", () => {
    const result = solveShadeBlends(request([
      candidate("7/43", 7, [4, 3], "WARM"),
      candidate("6/38", 6, [3, 8], "WARM"),
      candidate("9/1", 9, [1], "COOL"),
      candidate("4/2", 4, [2], "COOL"),
    ], {
      context: context(
        { level: 6.8, reflections: [4, 3, 8], warmth: "WARM" },
        "NO_COVERAGE",
        5,
      ),
    }));
    expect(result.candidates[0]?.components).toEqual([
      { shadeCode: "7/43", percentage: 80 },
      { shadeCode: "6/38", percentage: 20 },
    ]);
  });

  it("generates one-, two-, and three-component blends on a ten-point grid", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1]),
      candidate("6/2", 6, [2]),
      candidate("6/3", 6, [3]),
    ]));
    expect(result.generatedCount).toBe(3 + 3 * 9 + 36);
    expect(result.candidates.some((item) => item.componentCount === 1)).toBe(true);
    expect(result.candidates.some((item) => item.componentCount === 2)).toBe(true);
    expect(result.candidates.some((item) => item.componentCount === 3)).toBe(true);
    for (const blend of result.candidates) {
      expect(blend.components.length).toBeLessThanOrEqual(3);
      expect(blend.components.every((part) => part.percentage >= 10 &&
        part.percentage % 10 === 0)).toBe(true);
      expect(blend.components.reduce((sum, part) => sum + part.percentage, 0))
        .toBe(100);
    }
  });

  it("limits the pool to the best individual candidates", () => {
    const result = solveShadeBlends(request([
      candidate("5/1", 5, [1]),
      candidate("6/1", 6, [1]),
      candidate("7/1", 7, [1]),
    ], {
      context: context({ level: 7, reflections: [1], warmth: "WARM" }),
      poolSize: 2,
      limit: 20,
    }));
    expect(result.poolShadeCodes).toEqual(["7/1", "6/1"]);
  });

  it("returns no candidates for an empty catalogue", () => {
    const result = solveShadeBlends(request([]));
    expect(result.status).toBe("NO_CANDIDATES");
    expect(result.generatedCount).toBe(0);
    expect(result.poolShadeCodes).toEqual([]);
  });

  it("validates optional bounds and defaults", () => {
    const defaults = solveShadeBlends(request([candidate("6/1", 6, [1])]));
    expect(defaults.candidates).toHaveLength(1);
    expect(validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [],
      limit: 25,
    }).errors[0]).toEqual({ code: "NUMBER_OUT_OF_RANGE", path: "limit" });
    expect(validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [],
      poolSize: 13,
    }).errors[0]).toEqual({ code: "NUMBER_OUT_OF_RANGE", path: "poolSize" });
  });

  it("rejects unknown fields, personal data and duplicate catalogue values", () => {
    const base = {
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [candidate("6/1", 6, [1]), candidate("6/1", 6, [1])],
      customerName: "private",
    };
    const result = validateShadeBlendSolverRequest(base);
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "customerName",
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "catalog.1.shadeCode",
    });
  });

  it("rejects duplicate reflections and invalid shade codes", () => {
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [candidate("6 blue", 6, [1, 1])],
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_SHADE_CODE",
      path: "catalog.0.shadeCode",
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "catalog.0.reflections.1",
    });
  });

  it("freezes request and result without mutating input", () => {
    const input = {
      schemaVersion: 1,
      solverId: "freeze",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [candidate("6/1", 6, [1])],
    };
    const created = createShadeBlendSolverRequest(input);
    expect(Object.isFrozen(created)).toBe(true);
    expect(Object.isFrozen(created.catalog)).toBe(true);
    const result = solveShadeBlends(created);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.candidates)).toBe(true);
    const originalCandidate = input.catalog[0];
    if (!originalCandidate) throw new Error("Expected original catalogue item");
    expect(originalCandidate.shadeCode).toBe("6/1");
  });

  it("does not expose developer, grams, time, or service fields", () => {
    const result = solveShadeBlends(request([candidate("6/1", 6, [1])]));
    const blend = result.candidates[0];
    if (!blend) throw new Error("Expected a candidate blend");
    const component = blend.components[0];
    if (!component) throw new Error("Expected a blend component");
    expect(Object.keys(blend)).not.toEqual(expect.arrayContaining([
      "developer", "developerRatio", "grams", "processingMinutes", "service",
    ]));
    expect(Object.keys(component)).toEqual(["shadeCode", "percentage"]);
  });

  it("returns ordered reason and warning codes", () => {
    const result = solveShadeBlends(request([
      candidate("10/1", 10, [1], "COOL"),
      candidate("5/0", 5, [0], "WARM"),
    ], {
      context: context(
        { level: 6, reflections: [1], warmth: "WARM" },
        "FULL_COVERAGE",
        5,
        50,
        "HIGH",
      ),
    }));
    for (const blend of result.candidates) {
      expect(blend.reasons).toEqual([...blend.reasons].sort((a, b) =>
        ["LEVEL_EXACT", "LEVEL_CLOSE", "LEVEL_MODERATE", "LEVEL_FAR",
          "PRIMARY_REFLECTION_MATCH", "PRIMARY_REFLECTION_PRESENT",
          "PRIMARY_REFLECTION_MISMATCH", "REFLECTION_PROFILE_CLOSE",
          "REFLECTION_PROFILE_MODERATE", "REFLECTION_PROFILE_FAR",
          "WARMTH_MATCH", "WARMTH_CONFLICT", "NATURAL_COMPONENT_PRESENT",
          "NATURAL_COMPONENT_ABSENT"].indexOf(a) -
        ["LEVEL_EXACT", "LEVEL_CLOSE", "LEVEL_MODERATE", "LEVEL_FAR",
          "PRIMARY_REFLECTION_MATCH", "PRIMARY_REFLECTION_PRESENT",
          "PRIMARY_REFLECTION_MISMATCH", "REFLECTION_PROFILE_CLOSE",
          "REFLECTION_PROFILE_MODERATE", "REFLECTION_PROFILE_FAR",
          "WARMTH_MATCH", "WARMTH_CONFLICT", "NATURAL_COMPONENT_PRESENT",
          "NATURAL_COMPONENT_ABSENT"].indexOf(b)));
    }
  });

  it.each([
    ["COOL", "COOL", "SAME"],
    ["NEUTRAL", "WARM", "ADJACENT"],
    ["COOL", "WARM", "OPPOSITE"],
    ["UNKNOWN", "WARM", "UNKNOWN"],
  ] as const)(
    "classifies warmth relation %s to %s",
    (shadeWarmth, targetWarmth, expected) => {
      const result = solveShadeBlends(request([
        candidate("6/1", 6, [1], shadeWarmth),
      ], {
        context: context({ level: 6, reflections: [1], warmth: targetWarmth }),
      }));
      const best = result.candidates[0];
      if (!best) throw new Error("Expected a candidate blend");
      expect(best.warmthRelation).toBe(expected);
    },
  );

  it("uses unknown warmth when all components are unknown", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1], "UNKNOWN"),
      candidate("6/2", 6, [2], "UNKNOWN"),
    ]));
    const best = result.candidates[0];
    if (!best) throw new Error("Expected a candidate blend");
    expect(best.predictedWarmth).toBe("UNKNOWN");
    expect(best.warmthScore).toBeNull();
  });

  it("blocks safety before an empty catalogue", () => {
    const blocked = context();
    blocked.constraints = { ...blocked.constraints, strandTestStatus: "FAILED" };
    const result = solveShadeBlends(request([], { context: blocked }));
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.generatedCount).toBe(0);
    expect(result.blockers).toContain("STRAND_TEST_FAILED");
  });

  it("blocks employee input for an undecided grey strategy", () => {
    const result = solveShadeBlends(request(
      [candidate("6/1", 6, [1])],
      { context: context({}, "UNDECIDED") },
    ));
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(result.candidates).toEqual([]);
    expect(result.poolShadeCodes).toEqual([]);
  });

  it("passes context warnings through", () => {
    const decision = context();
    decision.constraints = {
      ...decision.constraints,
      strandTestStatus: "UNKNOWN",
      allowBleach: "UNDECIDED",
    };
    const result = solveShadeBlends(request(
      [candidate("6/1", 6, [1])],
      { context: decision },
    ));
    expect(result.warnings).toContain("STRAND_TEST_NOT_DONE");
    expect(result.warnings).toContain("BLEACH_PERMISSION_UNDECIDED");
  });

  it("keeps the reflection profile empty for a natural-only blend", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "WARM"),
    ], {
      context: context({ level: 6, reflections: [], warmth: "WARM" }),
    }));
    const best = result.candidates[0];
    if (!best) throw new Error("Expected natural-only candidate");
    expect(best.naturalShare).toBe(1);
    expect(best.predictedReflections).toEqual([]);
    expect(best.predictedReflectionProfile).toEqual([]);
  });

  it("scores a natural shade above a reflective shade for an empty target profile", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "WARM"),
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context({ level: 6, reflections: [], warmth: "WARM" }),
      limit: 20,
    }));
    const natural = result.candidates.find((blend) =>
      blend.components[0]?.shadeCode === "6/0",
    );
    const reflective = result.candidates.find((blend) =>
      blend.components[0]?.shadeCode === "6/1",
    );
    expect(natural?.score).toBeGreaterThan(reflective?.score ?? 0);
  });

  it("applies full-coverage medium-grey natural-share thresholds", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "WARM"),
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context(
        { level: 6, reflections: [1], warmth: "WARM" },
        "FULL_COVERAGE",
        5,
        50,
      ),
      limit: 20,
    }));
    const twenty = result.candidates.find((blend) =>
      blend.componentCount === 2 &&
      blend.components.some((part) => part.shadeCode === "6/0" &&
        part.percentage === 20),
    );
    const ten = result.candidates.find((blend) =>
      blend.componentCount === 2 &&
      blend.components.some((part) => part.shadeCode === "6/0" &&
        part.percentage === 10),
    );
    expect(twenty?.naturalShare).toBe(0.2);
    expect(ten?.naturalShare).toBe(0.1);
    expect((twenty?.score ?? 0)).toBeGreaterThan(ten?.score ?? 0);
  });

  it("applies partial-coverage high-grey natural-share thresholds", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "WARM"),
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context(
        { level: 6, reflections: [1], warmth: "WARM" },
        "PARTIAL_COVERAGE",
        5,
        80,
      ),
      limit: 20,
    }));
    const ten = result.candidates.find((blend) =>
      blend.componentCount === 2 &&
      blend.components.some((part) => part.shadeCode === "6/0" &&
        part.percentage === 10),
    );
    const zero = result.candidates.find((blend) =>
      blend.componentCount === 1 &&
      blend.components[0]?.shadeCode === "6/1",
    );
    expect(ten?.naturalShare).toBe(0.1);
    expect((ten?.score ?? 0)).toBeGreaterThan(zero?.score ?? 0);
  });

  it("does not apply grey penalties when coverage is not needed", () => {
    const result = solveShadeBlends(request([
      candidate("6/0", 6, [0], "WARM"),
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context({ level: 6, reflections: [1], warmth: "WARM" }),
      limit: 20,
    }));
    const natural = result.candidates.find((blend) =>
      blend.componentCount === 1 &&
      blend.components[0]?.shadeCode === "6/0",
    );
    const reflective = result.candidates.find((blend) =>
      blend.componentCount === 1 &&
      blend.components[0]?.shadeCode === "6/1",
    );
    expect(natural?.score).toBe(65);
    expect(reflective?.score).toBe(100);
  });

  it("emits lift, deposit, and high-porosity warnings", () => {
    const lift = solveShadeBlends(request([
      candidate("9/1", 9, [1], "WARM"),
    ], {
      context: context({ level: 9, reflections: [1], warmth: "WARM" }),
    }));
    expect(lift.candidates[0]?.warnings).toContain("LIFT_CONSIDERATION");
    const deposit = solveShadeBlends(request([
      candidate("5/1", 5, [1], "WARM"),
    ], {
      context: context({ level: 5, reflections: [1], warmth: "WARM" },
        "NO_COVERAGE", 8),
    }));
    expect(deposit.candidates[0]?.warnings).toContain("DEPOSIT_CONSIDERATION");
    const porous = solveShadeBlends(request([
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context({ level: 6, reflections: [1], warmth: "WARM" },
        "NO_COVERAGE", 5, 0, "HIGH"),
    }));
    expect(porous.candidates[0]?.warnings).toContain("HIGH_POROSITY_CAUTION");
  });

  it("emits grey-component and level-spread cautions", () => {
    const result = solveShadeBlends(request([
      candidate("2/1", 2, [1], "WARM"),
      candidate("7/1", 7, [1], "WARM"),
    ], {
      context: context({ level: 5, reflections: [1], warmth: "WARM" },
        "FULL_COVERAGE", 5, 50),
      limit: 20,
    }));
    const spread = result.candidates.find((blend) =>
      blend.componentCount === 2 &&
      blend.components.some((part) => part.shadeCode === "2/1") &&
      blend.components.some((part) => part.shadeCode === "7/1"),
    );
    expect(spread?.warnings).toContain("GREY_COVERAGE_COMPONENT_ABSENT");
    expect(spread?.warnings).toContain("LEVEL_SPREAD_CAUTION");
  });

  it("applies the output limit after generation and sorting", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1]),
      candidate("7/1", 7, [1]),
    ], {
      context: context({ level: 6, reflections: [1], warmth: "WARM" }),
      limit: 3,
    }));
    expect(result.generatedCount).toBe(11);
    expect(result.candidates).toHaveLength(3);
  });

  it("defaults to ten output blends and a twelve-shade pool", () => {
    const catalog = Array.from({ length: 13 }, (_, index) =>
      candidate(String(index + 1) + "/1", (index % 10) + 1, [1]),
    );
    const result = solveShadeBlends(request(catalog, {
      context: context({ level: 7, reflections: [1], warmth: "WARM" }),
    }));
    expect(result.poolShadeCodes).toHaveLength(12);
    expect(result.candidates).toHaveLength(10);
  });

  it("uses component count and shade key to break score ties", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1], "WARM"),
      candidate("6/2", 6, [1], "WARM"),
    ], {
      context: context({ level: 6, reflections: [1], warmth: "WARM" }),
      limit: 20,
    }));
    expect(result.candidates[0]?.componentCount).toBe(1);
    expect(result.candidates[0]?.components[0]?.shadeCode).toBe("6/1");
    expect(result.candidates[1]?.components[0]?.shadeCode).toBe("6/2");
  });

  it("returns one input-not-object error for a non-object root", () => {
    expect(validateShadeBlendSolverRequest(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
  });

  it("does not cascade into missing context or catalogue branches", () => {
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "context",
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "catalog",
    });
    expect(result.errors.some((error) => error.path.startsWith("context.")))
      .toBe(false);
    expect(result.errors.some((error) => error.path.startsWith("catalog.")))
      .toBe(false);
  });

  it("does not cascade into malformed catalogue items or reflection arrays", () => {
    const item = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [null],
    });
    expect(item.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "catalog.0",
    });
    expect(item.errors.some((error) => error.path.startsWith("catalog.0.")))
      .toBe(false);
    const reflections = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [{ ...candidate("6/1", 6, [1]), reflections: "1" }],
    });
    expect(reflections.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "catalog.0.reflections",
    });
    expect(reflections.errors.some((error) =>
      error.path.startsWith("catalog.0.reflections."),
    )).toBe(false);
  });

  it("rejects unsupported version, identifier, timestamp, and warmth", () => {
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 2,
      solverId: "invalid id",
      createdAt: "not-a-timestamp",
      context: context(),
      catalog: [{ ...candidate("6/1", 6, [1]), warmth: "HOT" }],
    });
    expect(result.errors).toContainEqual({
      code: "SCHEMA_VERSION_UNSUPPORTED",
      path: "schemaVersion",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_IDENTIFIER",
      path: "solverId",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_TIMESTAMP",
      path: "createdAt",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "catalog.0.warmth",
    });
  });

  it("maps a non-object context through the existing context validator", () => {
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: null,
      catalog: [],
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_CONTEXT",
      path: "context",
    });
    expect(result.errors.some((error) => error.path.startsWith("context.")))
      .toBe(false);
  });

  it("prefixes nested context errors with context", () => {
    const invalid = context();
    invalid.contextId = "invalid context id";
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: invalid,
      catalog: [],
    });
    expect(result.errors.some((error) =>
      error.code === "INVALID_CONTEXT" && error.path.startsWith("context."),
    )).toBe(true);
  });


  it("rejects fractional levels and out-of-range reflections", () => {
    const result = validateShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "id",
      createdAt: "2026-12-31T10:00:00Z",
      context: context(),
      catalog: [
        candidate("6/1", 6.5, [1]),
        candidate("6/2", 6, [10]),
      ],
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "catalog.0.level",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "catalog.1.reflections.0",
    });
  });

  it("preserves valid percentage grids across every generated blend", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1]),
      candidate("6/2", 6, [2]),
      candidate("6/3", 6, [3]),
    ], { limit: 20 }));
    for (const blend of result.candidates) {
      expect(blend.components.length).toBeGreaterThanOrEqual(1);
      expect(blend.components.length).toBeLessThanOrEqual(3);
      expect(blend.components.every((part) =>
        Number.isInteger(part.percentage) &&
        part.percentage >= 10 &&
        part.percentage % 10 === 0,
      )).toBe(true);
      expect(blend.components.reduce((total, part) =>
        total + part.percentage, 0,
      )).toBe(100);
      expect(new Set(blend.components.map((part) => part.shadeCode)).size)
        .toBe(blend.components.length);
    }
  });


  it("uses only one shade when poolSize is one", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1]),
      candidate("7/1", 7, [1]),
      candidate("8/1", 8, [1]),
    ], {
      context: context({ level: 7, reflections: [1], warmth: "WARM" }),
      poolSize: 1,
      limit: 20,
    }));
    expect(result.poolShadeCodes).toHaveLength(1);
    expect(result.generatedCount).toBe(1);
    expect(result.candidates).toHaveLength(1);
  });


  it("preserves target reflection position weights when excluding natural zero", () => {
    const result = solveShadeBlends(request([
      candidate("6/1", 6, [1], "WARM"),
    ], {
      context: context({ level: 6, reflections: [0, 1], warmth: "WARM" }),
    }));
    const best = result.candidates[0];
    if (!best) throw new Error("Expected one predicted shade blend");
    expect(best.score).toBe(88.6);
  });

  it("accepts a 24-candidate limit and rejects 25", () => {
    const catalog = [candidate("6/1", 6, [1])];
    expect(validateShadeBlendSolverRequest(request(catalog, { limit: 24 })).valid).toBe(true);
    const validBase = request(catalog);
    expect(validateShadeBlendSolverRequest({ ...validBase, limit: 25 }).valid).toBe(false);
  });

});
