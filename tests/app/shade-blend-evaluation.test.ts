import { describe, expect, it } from "vitest";
import {
  createShadeBlendEvaluationRequest,
  evaluateShadeBlends,
  validateShadeBlendEvaluationRequest,
} from "../../src/app/shade-blend-evaluation.js";
import {
  createShadeBlendSolverRequest,
  solveShadeBlends,
} from "../../src/app/shade-blend-solver.js";
import type { ExpertDecisionContext } from
  "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from
  "../../src/app/current-hair-diagnosis.js";
import type { TargetSummary } from "../../src/app/target-observation.js";
import type {
  ReferenceLookMatch,
  ReferenceMatchResult,
} from "../../src/app/reference-look-matching.js";
import type { ShadeCandidate } from
  "../../src/app/shade-candidate-ranking.js";

function makeContext(
  level = 6,
  reflections: number[] = [1],
  strandTestStatus: ExpertDecisionContext["constraints"]["strandTestStatus"] =
    "PASSED",
  greyStrategy: ExpertDecisionContext["greyStrategy"] = "NO_COVERAGE",
): ExpertDecisionContext {
  const zone: CurrentHairDiagnosis["zones"]["root"] = {
    currentLevel: 5,
    naturalLevel: 5,
    greyPercent: 0,
    resistantGrey: "NO",
    existingColor: "NATURAL",
    porosity: "LOW",
    elasticity: "GOOD",
    damage: "NONE",
    banding: "NONE",
    confidence: 0.9,
  };
  const diagnosis: CurrentHairDiagnosis = {
    schemaVersion: 1,
    diagnosisId: "diag_v073",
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
    level,
    reflections,
    warmth: "WARM",
    saturation: "MEDIUM",
    contrast: "MEDIUM",
    employeeConfirmed: true,
  };
  const match: ReferenceLookMatch = {
    lookId: "look_v073",
    score: 90,
    levelDelta: 0,
    reflectionOverlap: reflections.filter((value) => value !== 0),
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
    contextId: "context_v073",
    createdAt: "2026-12-31T10:00:00Z",
    targetSummary,
    diagnosis,
    referenceMatch,
    greyStrategy,
    constraints: {
      allowBleach: "NO",
      allowPermanentColor: "YES",
      strandTestStatus,
      maxProcessingMinutes: 120,
    },
  };
}

function shade(
  shadeCode: string,
  level: number,
  reflections: number[],
  warmth: ShadeCandidate["warmth"] = "WARM",
): ShadeCandidate {
  return { shadeCode, level, reflections, warmth };
}

function copperCatalog(): ShadeCandidate[] {
  return [
    shade("7/43", 7, [4, 3]),
    shade("6/38", 6, [3, 8]),
    shade("9/1", 9, [1], "COOL"),
    shade("4/2", 4, [2], "COOL"),
  ];
}

function input(
  cases: Array<Record<string, unknown>>,
  options: Record<string, unknown> = {},
) {
  return {
    schemaVersion: 1,
    evaluationId: "eval_v073",
    createdAt: "2026-12-31T10:10:00Z",
    cases,
    ...options,
  };
}

function copperCase(caseId = "copper") {
  return {
    caseId,
    context: makeContext(6.8, [4, 3, 8]),
    catalog: copperCatalog(),
    expectedComponents: [
      { shadeCode: "7/43", percentage: 80 },
      { shadeCode: "6/38", percentage: 20 },
    ],
  };
}

describe("shade blend evaluation v0.7.3", () => {
  it("matches the copper expert blend at rank one", () => {
    const result = evaluateShadeBlends(
      createShadeBlendEvaluationRequest(input([copperCase()])),
    );
    expect(result.status).toBe("EVALUATION_COMPLETE");
    expect(result.cases[0]?.status).toBe("EVALUATED");
    expect(result.cases[0]?.exactMatchRank).toBe(1);
    expect(result.cases[0]?.bestOverlap).toBe(1);
    expect(result.aggregate.exactTop1Rate).toBe(1);
  });

  it("finds an exact blend below rank one when it remains inside topK", () => {
    const catalog = [
      shade("6/1", 6, [1]),
      shade("6/2", 6, [2]),
      shade("6/3", 6, [3]),
    ];
    const context = makeContext(6, [1]);
    const solved = solveShadeBlends(createShadeBlendSolverRequest({
      schemaVersion: 1,
      solverId: "evaluation-case",
      createdAt: "2026-12-31T10:10:00Z",
      context,
      catalog,
      limit: 5,
      poolSize: 3,
    }));
    const second = solved.candidates[1];
    if (!second) throw new Error("Expected a second candidate");
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "rank_two",
      context,
      catalog,
      expectedComponents: second.components,
    }])));
    expect(result.cases[0]?.exactMatchRank).toBe(2);
  });

  it("calculates overlap, percentage error, and level error explicitly", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "manual_metrics",
      context: makeContext(6, [1]),
      catalog: [shade("6/1", 6, [1]), shade("6/2", 6, [2])],
      expectedComponents: [
        { shadeCode: "6/1", percentage: 50 },
        { shadeCode: "6/2", percentage: 50 },
      ],
    }], { topK: 1 })));
    const item = result.cases[0];
    expect(item?.exactMatchRank).toBeNull();
    expect(item?.bestOverlap).toBe(0.5);
    expect(item?.bestPercentageError).toBe(50);
    expect(item?.bestOverlapLevelError).toBe(0);
  });

  it("accepts expert percentages finer than the solver grid", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "fine_percent",
      context: makeContext(6, [1]),
      catalog: [shade("6/1", 6, [1]), shade("6/2", 6, [2])],
      expectedComponents: [
        { shadeCode: "6/1", percentage: 55 },
        { shadeCode: "6/2", percentage: 45 },
      ],
    }], { topK: 20 })));
    expect(result.cases[0]?.status).toBe("EVALUATED");
    expect(result.cases[0]?.bestPercentageError).not.toBeNull();
  });

  it("keeps generatedCount when an expected shade is absent", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "absent",
      context: makeContext(),
      catalog: [shade("6/1", 6, [1])],
      expectedComponents: [{ shadeCode: "6/2", percentage: 100 }],
    }])));
    expect(result.cases[0]?.status).toBe("EXPECTED_SHADE_ABSENT");
    expect(result.cases[0]?.generatedCount).toBe(1);
    expect(result.cases[0]?.bestOverlap).toBeNull();
    expect(result.cases[0]?.topCandidateScore).toBeNull();
  });

  it.each([
    ["safety", "NEEDS_SAFETY_REVIEW", "NEEDS_SAFETY_REVIEW"],
    ["employee", "NEEDS_EMPLOYEE_INPUT", "NEEDS_EMPLOYEE_INPUT"],
  ] as const)(
    "passes solver status and blocks metrics for %s",
    (_name, solverStatus, evaluationStatus) => {
      const decision = makeContext(
        6,
        [1],
        solverStatus === "NEEDS_SAFETY_REVIEW" ? "FAILED" : "PASSED",
        solverStatus === "NEEDS_EMPLOYEE_INPUT" ? "UNDECIDED" : "NO_COVERAGE",
      );
      const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
        caseId: _name,
        context: decision,
        catalog: [shade("6/1", 6, [1])],
        expectedComponents: [{ shadeCode: "6/1", percentage: 100 }],
      }])));
      expect(result.cases[0]?.solverStatus).toBe(solverStatus);
      expect(result.cases[0]?.status).toBe(evaluationStatus);
      expect(result.cases[0]?.bestOverlap).toBeNull();
      expect(result.cases[0]?.exactMatchRank).toBeNull();
      expect(result.cases[0]?.blockers.length).toBeGreaterThan(0);
    },
  );

  it("passes solver warnings through without rewriting them", () => {
    const decision = makeContext();
    decision.constraints = {
      ...decision.constraints,
      strandTestStatus: "UNKNOWN",
      allowBleach: "UNDECIDED",
    };
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "warnings",
      context: decision,
      catalog: [shade("6/1", 6, [1])],
      expectedComponents: [{ shadeCode: "6/1", percentage: 100 }],
    }])));
    expect(result.cases[0]?.warnings).toContain("STRAND_TEST_NOT_DONE");
    expect(result.cases[0]?.warnings).toContain("BLEACH_PERMISSION_UNDECIDED");
  });

  it("returns no candidates with null metrics", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "empty_catalog",
      context: makeContext(),
      catalog: [],
      expectedComponents: [{ shadeCode: "6/1", percentage: 100 }],
    }])));
    expect(result.cases[0]?.status).toBe("NO_CANDIDATES");
    expect(result.cases[0]?.solverStatus).toBe("NO_CANDIDATES");
    expect(result.cases[0]?.bestOverlap).toBeNull();
  });

  it("aggregates evaluable and blocked cases using evaluable cases only", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([
      copperCase("copper_one"),
      {
        caseId: "absent_two",
        context: makeContext(),
        catalog: [shade("6/1", 6, [1])],
        expectedComponents: [{ shadeCode: "6/2", percentage: 100 }],
      },
      copperCase("copper_three"),
    ])));
    expect(result.aggregate).toEqual({
      totalCases: 3,
      evaluableCases: 2,
      exactTop1Count: 2,
      exactTop1Rate: 1,
      exactTopKCount: 2,
      exactTopKRate: 1,
      meanBestOverlap: 1,
      meanBestPercentageError: 0,
      meanBestOverlapLevelError: 0,
    });
  });

  it("returns null rates and means when no case is evaluable", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([{
      caseId: "only_absent",
      context: makeContext(),
      catalog: [shade("6/1", 6, [1])],
      expectedComponents: [{ shadeCode: "6/2", percentage: 100 }],
    }])));
    expect(result.status).toBe("NO_EVALUABLE_CASES");
    expect(result.aggregate.exactTop1Rate).toBeNull();
    expect(result.aggregate.exactTopKRate).toBeNull();
    expect(result.aggregate.meanBestOverlap).toBeNull();
    expect(result.aggregate.meanBestPercentageError).toBeNull();
    expect(result.aggregate.meanBestOverlapLevelError).toBeNull();
  });

  it("uses topK five and poolSize twelve by default", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([
      copperCase(),
    ])));
    expect(result.topK).toBe(5);
    expect(result.poolSize).toBe(12);
  });

  it("honours explicit topK and poolSize", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([
      copperCase(),
    ], { topK: 2, poolSize: 3 })));
    expect(result.topK).toBe(2);
    expect(result.poolSize).toBe(3);
  });

  it.each([
    ["topK", 0],
    ["topK", 25],
    ["poolSize", 0],
    ["poolSize", 13],
  ] as const)("rejects out-of-range %s value %s", (field, value) => {
    const result = validateShadeBlendEvaluationRequest(
      input([copperCase()], { [field]: value }),
    );
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: field,
    });
  });

  it("rejects personal data, links, free text, and unknown fields", () => {
    const bad = input([{
      ...copperCase(),
      sourceName: "expert",
      imageUrl: "https://example.test",
    }], { customerName: "private" });
    const result = validateShadeBlendEvaluationRequest(bad);
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "customerName",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "cases.0.imageUrl",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "cases.0.sourceName",
    });
  });

  it("rejects duplicate case ids, expected shades, and incorrect totals", () => {
    const one = copperCase("same");
    const two = {
      ...copperCase("same"),
      expectedComponents: [
        { shadeCode: "7/43", percentage: 50 },
        { shadeCode: "7/43", percentage: 40 },
      ],
    };
    const result = validateShadeBlendEvaluationRequest(input([one, two]));
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "cases.1.caseId",
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "cases.1.expectedComponents.1.shadeCode",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "cases.1.expectedComponents",
    });
  });

  it("prefixes delegated context and catalog errors with the case path", () => {
    const invalidContext = makeContext();
    invalidContext.contextId = "invalid context";
    const badCatalog = [{
      shadeCode: "6/1",
      level: 6,
      reflections: [1],
      warmth: "HOT",
    }, {
      shadeCode: "6/1",
      level: 6,
      reflections: [1],
      warmth: "WARM",
    }];
    const result = validateShadeBlendEvaluationRequest(input([{
      caseId: "delegated",
      context: invalidContext,
      catalog: badCatalog,
      expectedComponents: [{ shadeCode: "6/1", percentage: 100 }],
    }]));
    expect(result.errors).toContainEqual({
      code: "INVALID_CONTEXT",
      path: "cases.0.context.contextId",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "cases.0.catalog.0.warmth",
    });
  });

  it("does not delegate context or catalog after invalid request limits", () => {
    const invalidContext = makeContext();
    invalidContext.contextId = "bad context";
    const result = validateShadeBlendEvaluationRequest(input([{
      caseId: "no_cascade",
      context: invalidContext,
      catalog: [shade("6/1", 6, [1])],
      expectedComponents: [{ shadeCode: "6/1", percentage: 100 }],
    }], { topK: 25 }));
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "topK",
    });
    expect(result.errors.some((error) =>
      error.path.startsWith("cases.0.context"),
    )).toBe(false);
  });

  it("sorts validation codes in the declared order", () => {
    const result = validateShadeBlendEvaluationRequest({
      schemaVersion: 2,
      evaluationId: "bad id",
      createdAt: "not-a-time",
      cases: [],
      topK: 0,
      unexpected: true,
    });
    expect(result.errors.map((error) => error.code)).toEqual([
      "UNKNOWN_FIELD",
      "SCHEMA_VERSION_UNSUPPORTED",
      "INVALID_IDENTIFIER",
      "INVALID_TIMESTAMP",
      "NUMBER_OUT_OF_RANGE",
      "NUMBER_OUT_OF_RANGE",
    ]);
  });

  it("reports absent required fields without delegating partial cases", () => {
    const result = validateShadeBlendEvaluationRequest({
      schemaVersion: 1,
      evaluationId: "required",
      createdAt: "2026-12-31T10:10:00Z",
      cases: [{ caseId: "partial" }],
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "cases.0.context",
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "cases.0.catalog",
    });
    expect(result.errors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "cases.0.expectedComponents",
    });
    expect(result.errors.some((error) =>
      error.path.startsWith("cases.0.context."),
    )).toBe(false);
  });

  it("rejects malformed expected shade codes and percentage types", () => {
    const result = validateShadeBlendEvaluationRequest(input([{
      caseId: "bad_values",
      context: makeContext(),
      catalog: [shade("6/1", 6, [1])],
      expectedComponents: [
        { shadeCode: "6 blue", percentage: 50 },
        { shadeCode: "6/1", percentage: "fifty" },
      ],
    }]));
    expect(result.errors).toContainEqual({
      code: "INVALID_SHADE_CODE",
      path: "cases.0.expectedComponents.0.shadeCode",
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "cases.0.expectedComponents.1.percentage",
    });
    expect(result.errors.some((error) =>
      error.path === "cases.0.expectedComponents" &&
      error.code === "NUMBER_OUT_OF_RANGE",
    )).toBe(false);
  });

  it("returns one root error for non-object input", () => {
    expect(validateShadeBlendEvaluationRequest(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
  });

  it("does not cascade from malformed cases or component arrays", () => {
    const malformedCase = validateShadeBlendEvaluationRequest({
      ...input([]),
      cases: [null],
    });
    expect(malformedCase.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "cases.0",
    });
    const malformedParts = validateShadeBlendEvaluationRequest(input([{
      caseId: "bad_parts",
      context: makeContext(),
      catalog: [],
      expectedComponents: "free text",
    }]));
    expect(malformedParts.errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "cases.0.expectedComponents",
    });
    expect(malformedParts.errors.some((error) =>
      error.path.startsWith("cases.0.expectedComponents."),
    )).toBe(false);
  });

  it("throws the first code and path and deeply freezes without mutation", () => {
    const originalCase = copperCase();
    const original = input([originalCase]);
    const request = createShadeBlendEvaluationRequest(original);
    const result = evaluateShadeBlends(request);
    expect(Object.isFrozen(request)).toBe(true);
    expect(Object.isFrozen(request.cases)).toBe(true);
    expect(Object.isFrozen(request.cases[0]?.catalog)).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.aggregate)).toBe(true);
    expect(Object.isFrozen(result.cases[0])).toBe(true);
    expect(originalCase.catalog[0]?.shadeCode).toBe("7/43");
    expect(() => createShadeBlendEvaluationRequest({
      ...original,
      evaluationId: "invalid id",
    })).toThrow("INVALID_IDENTIFIER at evaluationId");
  });

  it("preserves input case order in the result", () => {
    const result = evaluateShadeBlends(createShadeBlendEvaluationRequest(input([
      copperCase("second"),
      copperCase("first"),
    ])));
    expect(result.cases.map((item) => item.caseId)).toEqual([
      "second",
      "first",
    ]);
  });
  it("accepts four components and five-percent shares in evaluation cases", () => {
    const valid = {
      ...copperCase("four_component"),
      expectedComponents: [
        { shadeCode: "7/43", percentage: 35 },
        { shadeCode: "6/38", percentage: 45 },
        { shadeCode: "6/1", percentage: 5 },
        { shadeCode: "6/2", percentage: 15 },
      ],
    };
    expect(validateShadeBlendEvaluationRequest(input([valid])).valid).toBe(true);
    const invalidIncrement = {
      ...valid,
      expectedComponents: [
        { shadeCode: "7/43", percentage: 37 },
        { shadeCode: "6/38", percentage: 63 },
      ],
    };
    expect(validateShadeBlendEvaluationRequest(input([invalidIncrement])).errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "cases.0.expectedComponents.0.percentage",
    });
    const fiveComponents = {
      ...valid,
      expectedComponents: [
        { shadeCode: "7/43", percentage: 20 },
        { shadeCode: "6/38", percentage: 20 },
        { shadeCode: "6/1", percentage: 20 },
        { shadeCode: "6/2", percentage: 20 },
        { shadeCode: "5/0", percentage: 20 },
      ],
    };
    expect(validateShadeBlendEvaluationRequest(input([fiveComponents])).errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "cases.0.expectedComponents",
    });
  });

  it("accepts topK 24 and rejects 25", () => {
    expect(validateShadeBlendEvaluationRequest(input([copperCase()], { topK: 24 })).valid).toBe(true);
    expect(validateShadeBlendEvaluationRequest(input([copperCase()], { topK: 25 })).valid).toBe(false);
  });

});
