import { describe, expect, it } from "vitest";
import {
  createShadeCandidateRankingRequest,
  rankShadeCandidates,
  validateShadeCandidateRankingRequest,
  type ShadeCandidate,
} from "../../src/app/shade-candidate-ranking.js";
import type { ExpertDecisionContext } from
  "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from
  "../../src/app/current-hair-diagnosis.js";
import type { ReferenceLookMatch, ReferenceMatchResult } from
  "../../src/app/reference-look-matching.js";
import type { TargetSummary } from "../../src/app/target-observation.js";

function diagnosis(
  overrides: Partial<CurrentHairDiagnosis> = {},
): CurrentHairDiagnosis {
  const zone = {
    currentLevel: 6,
    naturalLevel: 6,
    greyPercent: 0,
    resistantGrey: "NO" as const,
    existingColor: "NATURAL" as const,
    porosity: "LOW" as const,
    elasticity: "GOOD" as const,
    damage: "NONE" as const,
    banding: "NONE" as const,
    confidence: 0.9,
  };
  return {
    schemaVersion: 1,
    diagnosisId: "diag_v071",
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
    ...overrides,
  };
}

function target(
  overrides: Partial<TargetSummary> = {},
): TargetSummary {
  return {
    source: "EMPLOYEE_DESCRIPTION",
    targetReferenceId: null,
    level: 6,
    reflections: [1],
    warmth: "NEUTRAL",
    saturation: "MEDIUM",
    contrast: "MEDIUM",
    employeeConfirmed: true,
    ...overrides,
  };
}

function match(
  overrides: Partial<ReferenceLookMatch> = {},
): ReferenceLookMatch {
  return {
    lookId: "look_001",
    score: 90,
    levelDelta: 0,
    reflectionOverlap: [1],
    reflectionMissing: [],
    reflectionExtra: [],
    warmthRelation: "SAME",
    saturationDelta: 0,
    contrastDelta: 0,
    reasons: ["LEVEL_EXACT"],
    ...overrides,
  };
}

function reference(
  overrides: Partial<ReferenceMatchResult> = {},
): ReferenceMatchResult {
  return {
    status: "OK",
    matches: [match()],
    totalLabels: 1,
    eligibleLabels: 1,
    excludedHoldout: 0,
    excludedNotConfirmed: 0,
    excludedDuplicate: 0,
    ...overrides,
  };
}

function context(
  overrides: Partial<ExpertDecisionContext> = {},
): ExpertDecisionContext {
  return {
    schemaVersion: 1,
    contextId: "ctx_v071",
    createdAt: "2026-12-31T10:10:00Z",
    targetSummary: target(),
    diagnosis: diagnosis(),
    referenceMatch: reference(),
    greyStrategy: "NO_COVERAGE",
    constraints: {
      allowBleach: "NO",
      allowPermanentColor: "YES",
      strandTestStatus: "PASSED",
      maxProcessingMinutes: 120,
    },
    ...overrides,
  };
}

function candidate(
  overrides: Partial<ShadeCandidate> = {},
): ShadeCandidate {
  return {
    shadeCode: "6/1",
    level: 6,
    reflections: [1],
    warmth: "NEUTRAL",
    ...overrides,
  };
}

function request(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    rankingId: "rank_v071",
    createdAt: "2026-12-31T10:20:00Z",
    context: context(),
    catalog: [candidate()],
    ...overrides,
  };
}

describe("shade candidate ranking request", () => {
  it("creates an immutable copy and does not mutate its input", () => {
    const input = request();
    const before = JSON.stringify(input);
    const created = createShadeCandidateRankingRequest(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(Object.isFrozen(input)).toBe(false);
    expect(Object.isFrozen(created)).toBe(true);
    expect(Object.isFrozen(created.catalog)).toBe(true);
    expect(Object.isFrozen(created.catalog[0]?.reflections)).toBe(true);
    expect(Object.isFrozen(created.context)).toBe(true);
  });

  it("rejects a non-object root with the single root error", () => {
    expect(validateShadeCandidateRankingRequest(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
  });

  it("rejects unknown root fields and personal data fields", () => {
    const result = validateShadeCandidateRankingRequest({
      ...request(),
      customerName: "not accepted",
      imageUrl: "https://example.invalid/photo",
      freeText: "not accepted",
    });
    expect(result.errors).toEqual([
      { code: "UNKNOWN_FIELD", path: "customerName" },
      { code: "UNKNOWN_FIELD", path: "freeText" },
      { code: "UNKNOWN_FIELD", path: "imageUrl" },
    ]);
  });

  it("rejects missing required root fields", () => {
    const value = request();
    delete value.catalog;
    const result = validateShadeCandidateRankingRequest(value);
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "catalog",
    });
  });

  it("rejects unsupported schema versions and invalid identifiers", () => {
    const result = validateShadeCandidateRankingRequest(request({
      schemaVersion: 2,
      rankingId: "bad id",
    }));
    expect(result.errors).toEqual([
      { code: "SCHEMA_VERSION_UNSUPPORTED", path: "schemaVersion" },
      { code: "INVALID_IDENTIFIER", path: "rankingId" },
    ]);
  });

  it("rejects invalid timestamps and out-of-range limits", () => {
    const result = validateShadeCandidateRankingRequest(request({
      createdAt: "yesterday",
      limit: 21,
    }));
    expect(result.errors).toEqual([
      { code: "INVALID_TIMESTAMP", path: "createdAt" },
      { code: "NUMBER_OUT_OF_RANGE", path: "limit" },
    ]);
  });

  it("rejects non-integer, non-finite, and mistyped limits", () => {
    for (const limit of [0, 1.5, 21, Number.NaN, "5"]) {
      expect(validateShadeCandidateRankingRequest(request({ limit })).valid)
        .toBe(false);
    }
  });

  it("rejects unknown catalog fields and malformed shade codes", () => {
    const result = validateShadeCandidateRankingRequest(request({
      catalog: [candidate({ shadeCode: "6/1 warm" } as Partial<ShadeCandidate>), {
        ...candidate(),
        brand: "not accepted",
      }],
    }));
    expect(result.errors).toContainEqual({
      code: "INVALID_SHADE_CODE",
      path: "catalog.0.shadeCode",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "catalog.1.brand",
    });
  });

  it("rejects duplicate shade codes and duplicate reflections", () => {
    const result = validateShadeCandidateRankingRequest(request({
      catalog: [
        candidate({ reflections: [1, 1] }),
        candidate({ shadeCode: "6/1" }),
      ],
    }));
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "catalog.0.reflections.1",
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "catalog.1.shadeCode",
    });
  });

  it("rejects invalid catalog levels, reflection values and warmth", () => {
    const result = validateShadeCandidateRankingRequest(request({
      catalog: [candidate({
        level: 11,
        reflections: [10],
        warmth: "GOLD" as ShadeCandidate["warmth"],
      })],
    }));
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "catalog.0.level",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "catalog.0.reflections.0",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "catalog.0.warmth",
    });
  });

  it("does not cascade into a catalog with a non-array value", () => {
    expect(validateShadeCandidateRankingRequest(request({
      catalog: {},
    })).errors).toEqual([
      { code: "INVALID_TYPE", path: "catalog" },
    ]);
  });

  it("does not cascade into a candidate that is not an object", () => {
    expect(validateShadeCandidateRankingRequest(request({
      catalog: [null],
    })).errors).toEqual([
      { code: "INVALID_TYPE", path: "catalog.0" },
    ]);
  });

  it("does not inspect reflection items when reflections is not an array", () => {
    expect(validateShadeCandidateRankingRequest(request({
      catalog: [{ ...candidate(), reflections: 1 }],
    })).errors).toEqual([
      { code: "INVALID_TYPE", path: "catalog.0.reflections" },
    ]);
  });

  it("prefixes context errors and sorts them as invalid context", () => {
    const malformed = {
      ...context(),
      extraContextField: true,
    };
    expect(validateShadeCandidateRankingRequest(request({
      context: malformed,
    })).errors).toContainEqual({
      code: "INVALID_CONTEXT",
      path: "context.extraContextField",
    });
  });

  it("does not cascade into a context that is absent or not an object", () => {
    expect(validateShadeCandidateRankingRequest(request({
      context: null,
    })).errors).toEqual([
      { code: "INVALID_TYPE", path: "context" },
    ]);
  });

  it("throws the first validation code and path when creation fails", () => {
    expect(() => createShadeCandidateRankingRequest(request({
      schemaVersion: 2,
    }))).toThrow("SCHEMA_VERSION_UNSUPPORTED at schemaVersion");
  });
});

describe("shade candidate ranking", () => {
  it("returns a perfect score of 100 for an exact match", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request()),
    );
    expect(result.status).toBe("CANDIDATES_RANKED");
    expect(result.candidates[0]?.score).toBe(100);
    expect(result.catalogSize).toBe(1);
  });

  it("recalculates a mixed score with an explicit numeric expectation", () => {
    const input = request({
      context: context({
        targetSummary: target({
          reflections: [1, 2],
          warmth: "NEUTRAL",
        }),
      }),
      catalog: [candidate({
        shadeCode: "7/2/1",
        level: 7,
        reflections: [2, 1, 3],
        warmth: "WARM",
      })],
    });
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(input),
    );
    expect(result.candidates[0]?.score).toBe(68.6);
  });

  it("handles the primary reflection in first, later and absent positions", () => {
    const cases = [
      { reflections: [1, 2], reason: "PRIMARY_REFLECTION_MATCH" },
      { reflections: [2, 1], reason: "PRIMARY_REFLECTION_PRESENT" },
      { reflections: [2], reason: "PRIMARY_REFLECTION_MISMATCH" },
    ] as const;
    for (const item of cases) {
      const result = rankShadeCandidates(
        createShadeCandidateRankingRequest(request({
          catalog: [candidate({ reflections: [...item.reflections] })],
        })),
      );
      expect(result.candidates[0]?.reasons).toContain(item.reason);
    }
  });

  it("treats two empty reflection sets as an exact set match", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          targetSummary: target({ reflections: [] }),
        }),
        catalog: [candidate({ reflections: [] })],
      })),
    );
    expect(result.candidates[0]?.reasons).toContain("REFLECTION_SET_EXACT");
    expect(result.candidates[0]?.score).toBe(100);
  });

  it.each([
    ["COOL", "COOL", "SAME"],
    ["NEUTRAL", "WARM", "ADJACENT"],
    ["COOL", "WARM", "OPPOSITE"],
    ["UNKNOWN", "WARM", "UNKNOWN"],
  ] as const)(
    "classifies warmth relation %s against %s",
    (candidateWarmth, targetWarmth, expected) => {
      const result = rankShadeCandidates(
        createShadeCandidateRankingRequest(request({
          context: context({
            targetSummary: target({ warmth: targetWarmth }),
          }),
          catalog: [candidate({ warmth: candidateWarmth })],
        })),
      );
      expect(result.candidates[0]?.warmthRelation).toBe(expected);
    },
  );

  it("uses the temporary full-coverage grey fit only with medium or high grey", () => {
    const make = (greyPercent: number, reflections: number[]) =>
      rankShadeCandidates(createShadeCandidateRankingRequest(request({
        context: context({
          diagnosis: diagnosis({
            zones: {
              ...diagnosis().zones,
              root: {
                ...diagnosis().zones.root,
                greyPercent,
              },
            },
          }),
          greyStrategy: "FULL_COVERAGE",
        }),
        catalog: [candidate({ reflections })],
      })));
    expect(make(40, [0]).candidates[0]?.score).toBe(65);
    expect(make(40, [1]).candidates[0]?.score).toBe(90);
    expect(make(80, [0]).candidates[0]?.score).toBe(65);
    expect(make(80, [1]).candidates[0]?.score).toBe(90);
    expect(make(0, [1]).candidates[0]?.score).toBe(100);
  });

  it("uses partial coverage as three quarters or one half of the grey fit", () => {
    const make = (reflections: number[]) =>
      rankShadeCandidates(createShadeCandidateRankingRequest(request({
        context: context({
          diagnosis: diagnosis({
            zones: {
              ...diagnosis().zones,
              root: {
                ...diagnosis().zones.root,
                greyPercent: 40,
              },
            },
          }),
          greyStrategy: "PARTIAL_COVERAGE",
        }),
        catalog: [candidate({ reflections })],
      })));
    expect(make([0]).candidates[0]?.score).toBe(62.5);
    expect(make([1]).candidates[0]?.score).toBe(95);
  });

  it("does not penalize shades when coverage is not needed", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request()),
    );
    expect(result.candidates[0]?.score).toBe(100);
  });

  it("returns safety review before employee input and without candidates", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          constraints: {
            ...context().constraints,
            strandTestStatus: "FAILED",
          },
        }),
      })),
    );
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.candidates).toEqual([]);
    expect(result.blockers).toContain("STRAND_TEST_FAILED");
  });

  it("returns employee input and passes context blockers and warnings unchanged", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          targetSummary: target({ employeeConfirmed: false }),
          greyStrategy: "UNDECIDED",
          constraints: {
            ...context().constraints,
            strandTestStatus: "NOT_DONE",
          },
        }),
      })),
    );
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(result.candidates).toEqual([]);
    expect(result.blockers).toContain("TARGET_NOT_CONFIRMED");
    expect(result.warnings).toContain("STRAND_TEST_NOT_DONE");
  });

  it("returns no candidates for a ready context and empty catalog", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({ catalog: [] })),
    );
    expect(result.status).toBe("NO_CANDIDATES");
    expect(result.candidates).toEqual([]);
    expect(result.catalogSize).toBe(0);
  });

  it("returns the four candidate warnings without excluding candidates", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          diagnosis: diagnosis({
            zones: {
              ...diagnosis().zones,
              root: {
                ...diagnosis().zones.root,
                currentLevel: 5,
                porosity: "HIGH",
                greyPercent: 40,
              },
              mid: {
                ...diagnosis().zones.mid,
                currentLevel: 5,
                porosity: "HIGH",
              },
              ends: {
                ...diagnosis().zones.ends,
                currentLevel: 5,
                porosity: "HIGH",
              },
              faceFrame: {
                ...diagnosis().zones.faceFrame,
                currentLevel: 5,
                porosity: "HIGH",
              },
            },
          }),
          greyStrategy: "FULL_COVERAGE",
        }),
        catalog: [candidate({ level: 9, reflections: [1] })],
      })),
    );
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.warnings).toEqual([
      "LIFT_CONSIDERATION",
      "GREY_COVERAGE_COMPONENT_ABSENT",
      "HIGH_POROSITY_CAUTION",
    ]);
  });

  it("applies lift and deposit thresholds strictly", () => {
    const make = (level: number) =>
      rankShadeCandidates(createShadeCandidateRankingRequest(request({
        catalog: [candidate({ level })],
      }))).candidates[0]?.warnings;
    expect(make(9)).not.toContain("LIFT_CONSIDERATION");
    expect(make(10)).toContain("LIFT_CONSIDERATION");
    expect(make(8)).not.toContain("DEPOSIT_CONSIDERATION");
    expect(make(3)).toContain("DEPOSIT_CONSIDERATION");
  });

  it("keeps a null-current-level diagnosis in employee input without level warnings", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          diagnosis: diagnosis({
            zones: {
              ...diagnosis().zones,
              root: {
                ...diagnosis().zones.root,
                currentLevel: null,
                porosity: "HIGH",
              },
              mid: {
                ...diagnosis().zones.mid,
                currentLevel: null,
              },
              ends: {
                ...diagnosis().zones.ends,
                currentLevel: null,
              },
              faceFrame: {
                ...diagnosis().zones.faceFrame,
                currentLevel: null,
              },
            },
          }),
        }),
        catalog: [candidate({ level: 10 })],
      })),
    );
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
    expect(result.candidates).toEqual([]);
    expect(result.warnings).not.toContain("LARGE_LIFT_GAP");
    expect(result.warnings).not.toContain("LARGE_DEPOSIT_GAP");
  });

  it("returns sorted reflection sets and normalizes negative zero", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        context: context({
          targetSummary: target({ level: 6, reflections: [3, 1] }),
        }),
        catalog: [candidate({
          level: 6,
          reflections: [2, 3, 1],
        })],
      })),
    );
    expect(result.candidates[0]?.reflectionOverlap).toEqual([1, 3]);
    expect(result.candidates[0]?.reflectionMissing).toEqual([]);
    expect(result.candidates[0]?.reflectionExtra).toEqual([2]);
    expect(result.candidates[0]?.levelDelta).toBe(0);
    expect(Object.is(result.candidates[0]?.levelDelta, -0)).toBe(false);
  });

  it("sorts by score, absolute level delta and then shade code", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({
        catalog: [
          candidate({ shadeCode: "6/2", reflections: [1] }),
          candidate({ shadeCode: "6/1", reflections: [1] }),
          candidate({ shadeCode: "7/1", level: 7, reflections: [1] }),
        ],
      })),
    );
    expect(result.candidates.map((item) => item.shadeCode))
      .toEqual(["6/1", "6/2", "7/1"]);
  });

  it("uses the default limit and applies an explicit limit after sorting", () => {
    const catalog = Array.from({ length: 12 }, (_, index) =>
      candidate({
        shadeCode: "6/" + index,
        reflections: [1],
      }),
    );
    const defaultResult = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({ catalog })),
    );
    const limitedResult = rankShadeCandidates(
      createShadeCandidateRankingRequest(request({ catalog, limit: 3 })),
    );
    expect(defaultResult.candidates).toHaveLength(10);
    expect(limitedResult.candidates).toHaveLength(3);
  });

  it("freezes the complete result and every candidate collection", () => {
    const result = rankShadeCandidates(
      createShadeCandidateRankingRequest(request()),
    );
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.candidates)).toBe(true);
    expect(Object.isFrozen(result.candidates[0]?.reasons)).toBe(true);
    expect(Object.isFrozen(result.candidates[0]?.reflectionOverlap)).toBe(true);
  });

  it("rejects malformed requests passed directly to the ranking function", () => {
    expect(() => rankShadeCandidates({
      ...request(),
      rankingId: "bad id",
    } as never)).toThrow("INVALID_IDENTIFIER at rankingId");
  });
});
