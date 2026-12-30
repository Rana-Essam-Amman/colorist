import { describe, expect, it } from "vitest";
import {
  matchReferenceLooks,
  validateReferenceMatchRequest,
  type ReferenceMatchRequest,
} from "../../src/app/reference-look-matching.js";
import {
  createReferenceLookLabel,
  type ReferenceLookLabel,
} from "../../src/app/reference-look-label.js";
import type { TargetSummary } from "../../src/app/target-observation.js";

function summary(overrides: Partial<TargetSummary> = {}): TargetSummary {
  return {
    source: "CLIENT_PHOTO",
    targetReferenceId: "TARGET-1",
    level: 7,
    reflections: [1, 2],
    warmth: "NEUTRAL",
    saturation: "MEDIUM",
    contrast: "MEDIUM",
    employeeConfirmed: true,
    ...overrides,
  };
}

function label(
  index: number,
  overrides: Partial<{
    split: "TRAIN" | "HOLDOUT";
    labelStatus: "UNLABELED" | "PROPOSED" | "CONFIRMED" | "DISPUTED";
    level: number | null;
    reflections: number[];
    warmth: "COOL" | "NEUTRAL" | "WARM" | "UNKNOWN";
    saturation: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
    contrast: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  }> = {},
): ReferenceLookLabel {
  const status = overrides.labelStatus ?? "CONFIRMED";
  const split = overrides.split ?? "TRAIN";
  const target = status === "UNLABELED" ? null : {
    source: "REFERENCE_LOOK" as const,
    targetReferenceId: "LOOK-" + String(index).padStart(3, "0"),
    level: overrides.level === undefined ? 7 : overrides.level,
    reflections: overrides.reflections ?? [1, 2],
    warmth: overrides.warmth ?? "NEUTRAL",
    saturation: overrides.saturation ?? "MEDIUM",
    contrast: overrides.contrast ?? "MEDIUM",
    employeeConfirmed: status === "CONFIRMED",
  };
  return createReferenceLookLabel({
    schemaVersion: 1,
    lookId: "LOOK-" + String(index).padStart(3, "0"),
    split,
    labelStatus: status,
    observationId: status === "UNLABELED" ? null : "OBS-" + index,
    targetSummary: target,
    labelConfidence: status === "UNLABELED" ? null : 0.9,
    reviewerCount: status === "CONFIRMED" ? 1 : status === "DISPUTED" ? 2 : 0,
    agreementScore: status === "DISPUTED" ? 0.7 : null,
    labeledAt: status === "UNLABELED" ? null : "2026-12-30T10:00:00Z",
    labelProvenance: status === "UNLABELED" ? null : "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
  });
}

function request(
  labels: readonly ReferenceLookLabel[],
  overrides: Partial<ReferenceMatchRequest> = {},
): ReferenceMatchRequest {
  return {
    targetSummary: summary(),
    labels,
    ...overrides,
  };
}

describe("reference look matching", () => {
  it("returns a perfect match with all applicable exact reasons", () => {
    const result = matchReferenceLooks(request([label(1)]));
    expect(result.status).toBe("OK");
    expect(result.matches[0]?.score).toBe(100);
    expect(result.matches[0]?.reasons).toEqual([
      "LEVEL_EXACT",
      "PRIMARY_REFLECTION_MATCH",
      "REFLECTION_SET_EXACT",
      "WARMTH_MATCH",
      "SATURATION_MATCH",
      "CONTRAST_MATCH",
    ]);
  });

  it("computes the weighted score and signed deltas", () => {
    const result = matchReferenceLooks(request([
      label(1, {
        level: 8,
        reflections: [2, 3],
        warmth: "COOL",
        saturation: "HIGH",
        contrast: "LOW",
      }),
    ]));
    const match = result.matches[0];
    expect(match?.levelDelta).toBe(1);
    expect(match?.reflectionOverlap).toEqual([2]);
    expect(match?.reflectionMissing).toEqual([1]);
    expect(match?.reflectionExtra).toEqual([3]);
    expect(match?.warmthRelation).toBe("ADJACENT");
    expect(match?.saturationDelta).toBe(1);
    expect(match?.contrastDelta).toBe(-1);
    expect(match?.score).toBe(53.3);
  });

  it("scores a primary reflection in first position", () => {
    const result = matchReferenceLooks(request([label(1)]));
    expect(result.matches[0]?.reasons).toContain("PRIMARY_REFLECTION_MATCH");
  });

  it("scores a primary reflection present outside first position", () => {
    const result = matchReferenceLooks(request([
      label(1, { reflections: [2, 1] }),
    ]));
    expect(result.matches[0]?.reasons).toContain("PRIMARY_REFLECTION_PRESENT");
  });

  it("scores a primary reflection absent from the candidate", () => {
    const result = matchReferenceLooks(request([
      label(1, { reflections: [3, 4] }),
    ]));
    expect(result.matches[0]?.reasons).toContain("PRIMARY_REFLECTION_MISMATCH");
  });

  it("treats two empty reflection sets as exact", () => {
    const result = matchReferenceLooks(request([
      label(1, { reflections: [] }),
    ], { targetSummary: summary({ reflections: [] }) }));
    expect(result.matches[0]?.score).toBe(100);
    expect(result.matches[0]?.reasons).toContain("REFLECTION_SET_EXACT");
  });

  it("uses the documented warmth relation and score for adjacent values", () => {
    const result = matchReferenceLooks(request([
      label(1, { warmth: "COOL" }),
    ]));
    expect(result.matches[0]?.warmthRelation).toBe("ADJACENT");
  });

  it("reports opposite warmth and its reason", () => {
    const result = matchReferenceLooks(request([
      label(1, { warmth: "WARM" }),
    ], { targetSummary: summary({ warmth: "COOL" }) }));
    expect(result.matches[0]?.warmthRelation).toBe("OPPOSITE");
    expect(result.matches[0]?.reasons).toContain("WARMTH_CONFLICT");
  });

  it("reports unknown warmth without inventing a relation", () => {
    const result = matchReferenceLooks(request([
      label(1, { warmth: "UNKNOWN" }),
    ]));
    expect(result.matches[0]?.warmthRelation).toBe("UNKNOWN");
  });

  it("uses half credit and null delta when saturation is unknown", () => {
    const result = matchReferenceLooks(request([
      label(1, { saturation: "UNKNOWN" }),
    ]));
    expect(result.matches[0]?.saturationDelta).toBeNull();
  });

  it("calculates a one-grade saturation delta", () => {
    const result = matchReferenceLooks(request([
      label(1, { saturation: "HIGH" }),
    ]));
    expect(result.matches[0]?.saturationDelta).toBe(1);
  });

  it("calculates a two-grade saturation delta", () => {
    const result = matchReferenceLooks(request([
      label(1, { saturation: "HIGH" }),
    ], { targetSummary: summary({ saturation: "LOW" }) }));
    expect(result.matches[0]?.saturationDelta).toBe(2);
  });

  it("calculates contrast deltas and null unknown values", () => {
    const changed = matchReferenceLooks(request([
      label(1, { contrast: "LOW" }),
    ]));
    const unknown = matchReferenceLooks(request([
      label(1, { contrast: "UNKNOWN" }),
    ]));
    expect(changed.matches[0]?.contrastDelta).toBe(-1);
    expect(unknown.matches[0]?.contrastDelta).toBeNull();
  });

  it("orders by score, then absolute level delta, then look identifier", () => {
    const result = matchReferenceLooks(request([
      label(3, { level: 8 }),
      label(2, { level: 6 }),
      label(1, { level: 8 }),
    ]));
    expect(result.matches.map((match) => match.lookId)).toEqual([
      "LOOK-001",
      "LOOK-002",
      "LOOK-003",
    ]);
  });

  it("uses the default limit of five", () => {
    const result = matchReferenceLooks(request([
      label(1), label(2), label(3), label(4), label(5), label(6),
    ]));
    expect(result.matches).toHaveLength(5);
  });

  it("honors an explicit limit", () => {
    const result = matchReferenceLooks(request([
      label(1), label(2), label(3),
    ], { limit: 2 }));
    expect(result.matches).toHaveLength(2);
  });

  it("rejects a limit outside the supported range", () => {
    const result = validateReferenceMatchRequest({
      targetSummary: summary(),
      labels: [],
      limit: 11,
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "limit",
    });
  });

  it("excludes holdout and every non-confirmed status with exact counts", () => {
    const result = matchReferenceLooks(request([
      label(1),
      label(21, { split: "HOLDOUT" }),
      label(2, { labelStatus: "PROPOSED" }),
      label(3, { labelStatus: "DISPUTED" }),
      label(4, { labelStatus: "UNLABELED" }),
    ]));
    expect(result.eligibleLabels).toBe(1);
    expect(result.excludedHoldout).toBe(1);
    expect(result.excludedNotConfirmed).toBe(3);
  });

  it("counts later duplicates as excluded and keeps the first record", () => {
    const first = label(1);
    const second = label(1, { level: 9 });
    const result = matchReferenceLooks(request([first, second]));
    expect(result.excludedDuplicate).toBe(1);
    expect(result.matches[0]?.score).toBe(100);
  });

  it("counts duplicate holdout records as duplicates after the first", () => {
    const result = matchReferenceLooks(request([
      label(21, { split: "HOLDOUT" }),
      label(21, { split: "HOLDOUT" }),
    ]));
    expect(result.excludedHoldout).toBe(1);
    expect(result.excludedDuplicate).toBe(1);
    expect(result.eligibleLabels).toBe(0);
  });

  it("returns target not confirmed with all counters", () => {
    const result = matchReferenceLooks(request([label(1)], {
      targetSummary: summary({ employeeConfirmed: false }),
    }));
    expect(result.status).toBe("TARGET_NOT_CONFIRMED");
    expect(result.matches).toEqual([]);
    expect(result.totalLabels).toBe(1);
  });

  it("returns target level absent without matches", () => {
    const result = matchReferenceLooks(request([label(1)], {
      targetSummary: summary({ level: null }),
    }));
    expect(result.status).toBe("TARGET_LEVEL_ABSENT");
    expect(result.matches).toEqual([]);
  });

  it("returns no eligible labels when only holdout exists", () => {
    const result = matchReferenceLooks(request([
      label(21, { split: "HOLDOUT" }),
    ]));
    expect(result.status).toBe("NO_ELIGIBLE_LABELS");
    expect(result.matches).toEqual([]);
  });

  it("sorts overlap and both reflection differences", () => {
    const result = matchReferenceLooks(request([
      label(1, { reflections: [4, 2, 3] }),
    ], { targetSummary: summary({ reflections: [3, 1, 2] }) }));
    expect(result.matches[0]?.reflectionOverlap).toEqual([2, 3]);
    expect(result.matches[0]?.reflectionMissing).toEqual([1]);
    expect(result.matches[0]?.reflectionExtra).toEqual([4]);
  });

  it("validates all supported target source values", () => {
    for (const source of [
      "CLIENT_PHOTO",
      "REFERENCE_LOOK",
      "EMPLOYEE_DESCRIPTION",
      "SALON_RESULT",
    ] as const) {
      expect(validateReferenceMatchRequest({
        targetSummary: summary({ source }),
        labels: [],
      }).valid).toBe(true);
    }
  });

  it("rejects unknown keys and free text at every request level", () => {
    const result = validateReferenceMatchRequest({
      targetSummary: { ...summary(), note: "unstructured" },
      labels: [],
      sourceUrl: "https://example.test",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "sourceUrl",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "targetSummary.note",
    });
  });

  it("rejects invalid identifiers, duplicate reflections, and out of range values", () => {
    const result = validateReferenceMatchRequest({
      targetSummary: summary({
        targetReferenceId: "invalid id",
        level: 11,
        reflections: [1, 1, 10, 2],
      }),
      labels: [],
    });
    expect(result.errors).toContainEqual({
      code: "INVALID_IDENTIFIER",
      path: "targetSummary.targetReferenceId",
    });
    expect(result.errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "targetSummary.reflections.1",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "targetSummary.level",
    });
    expect(result.errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "targetSummary.reflections",
    });
  });

  it("does not cascade child errors when the summary is absent or not an object", () => {
    const absent = validateReferenceMatchRequest({ labels: [] });
    const invalid = validateReferenceMatchRequest({
      targetSummary: null,
      labels: [],
    });
    expect(absent.errors).toEqual([
      { code: "REQUIRED_FIELD_ABSENT", path: "targetSummary" },
    ]);
    expect(invalid.errors).toEqual([
      { code: "INVALID_TYPE", path: "targetSummary" },
    ]);
  });

  it("orders errors by code rank and then path", () => {
    const result = validateReferenceMatchRequest({
      targetSummary: { ...summary(), level: "7", warmth: "sunny" },
      labels: "invalid",
      unexpected: true,
    });
    expect(result.errors.map((error) => error.code)).toEqual([
      "UNKNOWN_FIELD",
      "INVALID_TYPE",
      "INVALID_TYPE",
      "INVALID_ENUM_VALUE",
    ]);
    expect(result.errors.map((error) => error.path)).toEqual([
      "unexpected",
      "labels",
      "targetSummary.level",
      "targetSummary.warmth",
    ]);
  });

  it("returns one root error for a non-object request", () => {
    expect(validateReferenceMatchRequest(null).errors).toEqual([
      { code: "INPUT_NOT_OBJECT", path: "root" },
    ]);
  });

  it("throws with the first validation code and path", () => {
    expect(() => matchReferenceLooks({
      targetSummary: summary(),
      labels: [],
      limit: 0,
    })).toThrow("NUMBER_OUT_OF_RANGE:limit");
  });

  it("does not mutate input and deeply freezes the result", () => {
    const input = request([label(1)]);
    const originalTarget = structuredClone(input.targetSummary);
    const result = matchReferenceLooks(input);
    expect(input.targetSummary).toEqual(originalTarget);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.matches)).toBe(true);
    expect(Object.isFrozen(result.matches[0])).toBe(true);
    expect(Object.isFrozen(result.matches[0]?.reasons)).toBe(true);
    expect(Object.isFrozen(result.matches[0]?.reflectionOverlap)).toBe(true);
  });

  it("uses the candidate-minus-target direction for level delta", () => {
    const result = matchReferenceLooks(request([
      label(1, { level: 6 }),
    ]));
    expect(result.matches[0]?.levelDelta).toBe(-1);
  });

  it("does not emit primary-reflection reasons when the target has no primary", () => {
    const result = matchReferenceLooks(request([
      label(1, { reflections: [3] }),
    ], { targetSummary: summary({ reflections: [] }) }));
    expect(result.matches[0]?.reasons).not.toContain("PRIMARY_REFLECTION_MISMATCH");
  });

  it("uses look identifier as the final deterministic tie breaker", () => {
    const result = matchReferenceLooks(request([
      label(3), label(2), label(1),
    ]));
    expect(result.matches.map((match) => match.lookId)).toEqual([
      "LOOK-001", "LOOK-002", "LOOK-003",
    ]);
  });

  it("freezes every nested output array", () => {
    const result = matchReferenceLooks(request([label(1), label(2)]));
    expect(Object.isFrozen(result.matches[1]?.reflectionMissing)).toBe(true);
    expect(Object.isFrozen(result.matches[1]?.reflectionExtra)).toBe(true);
  });
});
