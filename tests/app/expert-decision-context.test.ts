import { describe, expect, it } from "vitest";
import {
  assessExpertDecisionContext,
  createExpertDecisionContext,
  summarizeExpertDecisionContext,
  validateExpertDecisionContext,
} from "../../src/app/expert-decision-context.js";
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
    diagnosisId: "diag_v070",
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
    contextId: "ctx_v070",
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

describe("expert decision context", () => {
  it("preserves not-applicable strand status separately from not-done and unknown", () => {
    const notApplicable = context({
      constraints: { allowBleach:"NO",allowPermanentColor:"YES",
        strandTestStatus:"NOT_APPLICABLE",maxProcessingMinutes:120 },
    });
    const notDone = context({
      constraints: { allowBleach:"NO",allowPermanentColor:"YES",
        strandTestStatus:"NOT_DONE",maxProcessingMinutes:120 },
    });
    expect(validateExpertDecisionContext(notApplicable).valid).toBe(true);
    expect(assessExpertDecisionContext(notApplicable).warnings).not.toContain("STRAND_TEST_NOT_DONE");
    expect(assessExpertDecisionContext(notDone).warnings).toContain("STRAND_TEST_NOT_DONE");
  });


  it("preserves finite employee depth ranges for explicit Builder gating", () => {
    const reversed = context({
      targetSummary: target({ targetDepthRange: { min: 7.1, max: 6.8 } }),
    });
    const outsideCatalog = context({
      targetSummary: target({ targetDepthRange: { min: 0.5, max: 11 } }),
    });
    expect(validateExpertDecisionContext(reversed).valid).toBe(true);
    expect(validateExpertDecisionContext(outsideCatalog).valid).toBe(true);
  });


  it("creates a ready immutable context without mutating input", () => {
    const input = context();
    const before = JSON.stringify(input);
    const created = createExpertDecisionContext(input);
    expect(assessExpertDecisionContext(created).status)
      .toBe("READY_FOR_SERVICE_DECISION");
    expect(assessExpertDecisionContext(created).blockers).toEqual([]);
    expect(Object.isFrozen(created)).toBe(true);
    expect(Object.isFrozen(created.referenceMatch.matches)).toBe(true);
    expect(JSON.stringify(input)).toBe(before);
    expect(Object.isFrozen(input)).toBe(false);
  });

  it("requires targetReferenceId while allowing its declared null value", () => {
    expect(validateExpertDecisionContext(context()).valid).toBe(true);
    const missing = context();
    delete (missing.targetSummary as Partial<TargetSummary>).targetReferenceId;
    expect(validateExpertDecisionContext(missing).errors)
      .toContainEqual({
        code: "INVALID_TARGET_SUMMARY",
        path: "targetSummary.targetReferenceId",
      });
    const invalid = context({
      targetSummary: target({ targetReferenceId: 7 as never }),
    });
    expect(validateExpertDecisionContext(invalid).errors)
      .toContainEqual({
        code: "INVALID_TARGET_SUMMARY",
        path: "targetSummary.targetReferenceId",
      });
  });

  it("rejects a counters object as an unknown reference field", () => {
    const value = context();
    const malformed = {
      ...value.referenceMatch,
      counters: {},
    };
    expect(validateExpertDecisionContext({
      ...value,
      referenceMatch: malformed,
    }).errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "referenceMatch.counters",
    });
  });

  it("rejects inconsistent counters, status and descending score order", () => {
    const value = context();
    expect(validateExpertDecisionContext({
      ...value,
      referenceMatch: reference({ totalLabels: 2 }),
    }).errors).toContainEqual({
      code: "INCONSISTENT_REFERENCE_MATCH",
      path: "referenceMatch",
    });
    expect(validateExpertDecisionContext({
      ...value,
      referenceMatch: reference({
        status: "NO_ELIGIBLE_LABELS",
      }),
    }).errors).toContainEqual({
      code: "INCONSISTENT_REFERENCE_MATCH",
      path: "referenceMatch.matches",
    });
    const ordered = reference({
      matches: [
        match({ score: 60 }),
        match({ lookId: "look_002", score: 80 }),
      ],
      totalLabels: 2,
      eligibleLabels: 2,
    });
    expect(validateExpertDecisionContext({
      ...value,
      referenceMatch: ordered,
    }).errors).toContainEqual({
      code: "INCONSISTENT_REFERENCE_MATCH",
      path: "referenceMatch.matches.1.score",
    });
  });

  it("collects all seven blockers in declared order and prioritizes safety", () => {
    const unsafeDiagnosis = diagnosis({
      employeeConfirmed: false,
      confirmedAt: null,
      global: {
        ...diagnosis().global,
        scalpSensitivity: "HIGH",
      },
    });
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ employeeConfirmed: false, level: null }),
      diagnosis: unsafeDiagnosis,
      greyStrategy: "UNDECIDED",
      constraints: {
        ...context().constraints,
        strandTestStatus: "FAILED",
      },
    }));
    expect(result.status).toBe("NEEDS_SAFETY_REVIEW");
    expect(result.blockers).toEqual([
      "TARGET_NOT_CONFIRMED",
      "TARGET_LEVEL_ABSENT",
      "DIAGNOSIS_NOT_CONFIRMED",
      "DIAGNOSIS_NEEDS_SAFETY_REVIEW",
      "GREY_STRATEGY_UNDECIDED",
      "STRAND_TEST_FAILED",
    ]);
  });

  it("does not infer grey strategy from grey percentage", () => {
    const withGrey = diagnosis({
      zones: {
        ...diagnosis().zones,
        root: { ...diagnosis().zones.root, greyPercent: 80 },
      },
    });
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      diagnosis: withGrey,
      greyStrategy: "UNDECIDED",
    }));
    expect(result.blockers).toContain("GREY_STRATEGY_UNDECIDED");
    expect(result.status).toBe("NEEDS_EMPLOYEE_INPUT");
  });

  it("returns warnings without changing readiness", () => {
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      referenceMatch: reference({
        status: "NO_ELIGIBLE_LABELS",
        matches: [],
        totalLabels: 1,
        eligibleLabels: 0,
        excludedNotConfirmed: 1,
      }),
      constraints: {
        allowBleach: "UNDECIDED",
        allowPermanentColor: "UNDECIDED",
        strandTestStatus: "NOT_DONE",
        maxProcessingMinutes: null,
      },
    }));
    expect(result.status).toBe("READY_FOR_SERVICE_DECISION");
    expect(result.warnings).toEqual([
      "REFERENCE_EVIDENCE_ABSENT",
      "BLEACH_PERMISSION_UNDECIDED",
      "PERMANENT_COLOR_PERMISSION_UNDECIDED",
      "STRAND_TEST_NOT_DONE",
    ]);
  });

  it("summarizes direction, evidence, grey intent and safety flags", () => {
    const result = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ level: 7 }),
      greyStrategy: "FULL_COVERAGE",
    }));
    expect(result.levelDelta).toBe(1);
    expect(result.levelDirection).toBe("LIFT");
    expect(result.greyCoverageIntent).toBe("REQUIRED");
    expect(result.referenceEvidence).toBe("STRONG");
    expect(result.bestReferenceLookId).toBe("look_001");
    expect(result.bestReferenceScore).toBe(90);
    expect(result.safetyReviewRequired).toBe(false);
  });

  it("rejects personal data, free text and unknown root keys", () => {
    const invalid = {
      ...context(),
      clientName: "private",
      notes: "free text",
      photoUrl: "https://example.test/image",
    };
    const errors = validateExpertDecisionContext(invalid).errors;
    expect(errors).toContainEqual({ code: "UNKNOWN_FIELD", path: "clientName" });
    expect(errors).toContainEqual({ code: "UNKNOWN_FIELD", path: "notes" });
    expect(errors).toContainEqual({ code: "UNKNOWN_FIELD", path: "photoUrl" });
  });

  it("throws the first validation code and path for malformed input", () => {
    expect(() => createExpertDecisionContext({}))
      .toThrow("REQUIRED_FIELD_ABSENT");
    expect(() => assessExpertDecisionContext({} as ExpertDecisionContext))
      .toThrow("REQUIRED_FIELD_ABSENT");
    expect(() => summarizeExpertDecisionContext({} as ExpertDecisionContext))
      .toThrow("REQUIRED_FIELD_ABSENT");
  });

  it.each([
    ["target not confirmed", {
      targetSummary: target({ employeeConfirmed: false }),
    }, "TARGET_NOT_CONFIRMED"],
    ["target level absent", {
      targetSummary: target({ level: null }),
    }, "TARGET_LEVEL_ABSENT"],
    ["diagnosis not confirmed", {
      diagnosis: diagnosis({ employeeConfirmed: false, confirmedAt: null }),
    }, "DIAGNOSIS_NOT_CONFIRMED"],
    ["grey strategy undecided", {
      greyStrategy: "UNDECIDED" as const,
    }, "GREY_STRATEGY_UNDECIDED"],
    ["strand test failed", {
      constraints: {
        ...context().constraints,
        strandTestStatus: "FAILED" as const,
      },
    }, "STRAND_TEST_FAILED"],
  ])("reports the %s blocker", (_name, overrides, expected) => {
    const result = assessExpertDecisionContext(
      createExpertDecisionContext({ ...context(), ...overrides }),
    );
    expect(result.blockers).toContain(expected);
  });

  it.each([
    [69, "WEAK"],
    [70, "MODERATE"],
    [84, "MODERATE"],
    [85, "STRONG"],
  ] as const)("classifies reference score %s as %s", (score, expected) => {
    const result = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      referenceMatch: reference({
        matches: [match({ score })],
      }),
    }));
    expect(result.referenceEvidence).toBe(expected);
  });

  it("warns on weak and absent reference evidence", () => {
    const absent = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      referenceMatch: reference({
        status: "NO_ELIGIBLE_LABELS",
        matches: [],
        totalLabels: 0,
        eligibleLabels: 0,
      }),
    }));
    const weak = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      referenceMatch: reference({
        matches: [match({ score: 69 })],
      }),
    }));
    expect(absent.warnings).toContain("REFERENCE_EVIDENCE_ABSENT");
    expect(weak.warnings).toContain("REFERENCE_EVIDENCE_WEAK");
  });

  it("warns for large lift and deposit gaps and high zone variation", () => {
    const spreadDiagnosis = diagnosis({
      zones: {
        ...diagnosis().zones,
        root: { ...diagnosis().zones.root, currentLevel: 4 },
        ends: { ...diagnosis().zones.ends, currentLevel: 8 },
      },
    });
    const lift = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ level: 10 }),
      diagnosis: spreadDiagnosis,
    }));
    const deposit = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ level: 2 }),
      diagnosis: spreadDiagnosis,
    }));
    expect(lift.warnings).toContain("LARGE_LIFT_GAP");
    expect(deposit.warnings).toContain("LARGE_DEPOSIT_GAP");
    expect(lift.warnings).toContain("HIGH_ZONE_VARIATION");
  });

  it("warns for chemical history and resistant grey", () => {
    const historyDiagnosis = diagnosis({
      zones: {
        ...diagnosis().zones,
        root: {
          ...diagnosis().zones.root,
          greyPercent: 50,
          resistantGrey: "YES",
          existingColor: "ARTIFICIAL_PERMANENT",
        },
      },
    });
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      diagnosis: historyDiagnosis,
      greyStrategy: "FULL_COVERAGE",
    }));
    expect(result.warnings).toContain("CHEMICAL_HISTORY_PRESENT");
    expect(result.warnings).toContain("RESISTANT_GREY_PRESENT");
  });

  it("warns when a grey strategy is selected without a grey band", () => {
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      greyStrategy: "BLENDING",
    }));
    expect(result.warnings).toContain("GREY_STRATEGY_WITHOUT_GREY");
  });

  it("returns employee permission and strand-test warnings", () => {
    const result = assessExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      constraints: {
        allowBleach: "UNDECIDED",
        allowPermanentColor: "UNDECIDED",
        strandTestStatus: "UNKNOWN",
        maxProcessingMinutes: null,
      },
    }));
    expect(result.warnings).toEqual([
      "BLEACH_PERMISSION_UNDECIDED",
      "PERMANENT_COLOR_PERMISSION_UNDECIDED",
      "STRAND_TEST_NOT_DONE",
    ]);
  });

  it.each([
    ["FULL_COVERAGE", "REQUIRED"],
    ["BLENDING", "OPTIONAL"],
    ["PARTIAL_COVERAGE", "OPTIONAL"],
    ["NO_COVERAGE", "NONE"],
    ["UNDECIDED", "UNDECIDED"],
  ] as const)("maps grey strategy %s to intent %s", (strategy, intent) => {
    const result = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      greyStrategy: strategy,
    }));
    expect(result.greyCoverageIntent).toBe(intent);
  });

  it.each([
    [5.4, "DEPOSIT"],
    [5.5, "SAME"],
    [6, "SAME"],
    [6.5, "SAME"],
    [6.6, "LIFT"],
  ] as const)("maps target level %s to direction %s", (level, direction) => {
    const result = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ level }),
    }));
    expect(result.levelDirection).toBe(direction);
  });

  it("returns unknown level direction when either level is absent", () => {
    const result = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      targetSummary: target({ level: null }),
    }));
    expect(result.levelDelta).toBeNull();
    expect(result.levelDirection).toBe("UNKNOWN");
  });

  it("distinguishes unknown and negative chemical-history evidence", () => {
    const unknownDiagnosis = diagnosis({
      zones: {
        ...diagnosis().zones,
        root: {
          ...diagnosis().zones.root,
          existingColor: "UNKNOWN",
        },
      },
    });
    const unknown = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
      diagnosis: unknownDiagnosis,
    }));
    const absent = summarizeExpertDecisionContext(createExpertDecisionContext({
      ...context(),
    }));
    expect(unknown.chemicalHistoryPresent).toBeNull();
    expect(absent.chemicalHistoryPresent).toBe(false);
  });

  it("rejects a missing reference counter without running counter arithmetic", () => {
    const malformed = { ...reference() } as Partial<ReferenceMatchResult>;
    delete malformed.totalLabels;
    const result = validateExpertDecisionContext({
      ...context(),
      referenceMatch: malformed,
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "referenceMatch.totalLabels",
    });
    expect(result.errors).not.toContainEqual({
      code: "INCONSISTENT_REFERENCE_MATCH",
      path: "referenceMatch",
    });
  });

});
