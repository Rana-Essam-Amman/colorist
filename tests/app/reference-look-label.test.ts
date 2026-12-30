import { describe, expect, it } from "vitest";
import {
  createReferenceLookLabel,
  deriveReferenceLookSplit,
  REFERENCE_LOOK_LABEL_ERROR_CODES,
  selectEvaluationLabels,
  selectTrainingLabels,
  summarizeReferenceLookLabelCoverage,
  validateReferenceLookLabel,
  type ReferenceLookLabel,
} from "../../src/app/reference-look-label";

const summary = (lookId: string, confirmed: boolean, level: number | null = 6) => ({
  source: "REFERENCE_LOOK" as const,
  targetReferenceId: lookId,
  level,
  reflections: [1, 2],
  warmth: "NEUTRAL" as const,
  saturation: "MEDIUM" as const,
  contrast: "MEDIUM" as const,
  employeeConfirmed: confirmed,
});

const base = (lookId: string, status: ReferenceLookLabel["labelStatus"]) => ({
  schemaVersion: 1 as const,
  lookId,
  split: deriveReferenceLookSplit(lookId),
  labelStatus: status,
  observationId: null as string | null,
  targetSummary: null as ReturnType<typeof summary> | null,
  labelConfidence: null as number | null,
  reviewerCount: 0,
  agreementScore: null as number | null,
  labeledAt: null as string | null,
  labelProvenance: null as ReferenceLookLabel["labelProvenance"],
  adapterId: null as string | null,
  adapterVersion: null as string | null,
});

const unlabeled = (id: string) =>
  createReferenceLookLabel(base(id, "UNLABELED"));
const proposed = (id: string) => createReferenceLookLabel({
  ...base(id, "PROPOSED"),
  observationId: "obs-001",
  targetSummary: summary(id, false),
  labelConfidence: 0.8,
  labeledAt: "2026-12-30T10:00:00Z",
  labelProvenance: "HUMAN_EMPLOYEE",
});
const confirmed = (id: string) => createReferenceLookLabel({
  ...base(id, "CONFIRMED"),
  observationId: "obs-002",
  targetSummary: summary(id, true),
  labelConfidence: 0.95,
  reviewerCount: 1,
  labeledAt: "2026-12-30T10:00:00Z",
  labelProvenance: "HUMAN_EMPLOYEE",
});
const disputed = (id: string) => createReferenceLookLabel({
  ...base(id, "DISPUTED"),
  observationId: "obs-003",
  targetSummary: summary(id, false),
  labelConfidence: 0.6,
  reviewerCount: 2,
  agreementScore: 0.5,
  labeledAt: "2026-12-30T10:00:00Z",
  labelProvenance: "HUMAN_EMPLOYEE",
});

describe("reference look split", () => {
  it.each([
    ["LOOK-001", "TRAIN"],
    ["LOOK-020", "TRAIN"],
    ["LOOK-021", "HOLDOUT"],
    ["LOOK-030", "HOLDOUT"],
  ] as const)("derives %s as %s", (id, split) => {
    expect(deriveReferenceLookSplit(id)).toBe(split);
  });

  it.each(["LOOK-000", "LOOK-031", "look-001", "LOOK-1", "LOOK-001x"])(
    "rejects invalid identifier %s",
    (id) => expect(() => deriveReferenceLookSplit(id)).toThrow(
      "INVALID_LOOK_IDENTIFIER:lookId",
    ),
  );
});

describe("reference look label validation", () => {
  it("creates the four valid label states", () => {
    expect(unlabeled("LOOK-001").labelStatus).toBe("UNLABELED");
    expect(proposed("LOOK-002").labelStatus).toBe("PROPOSED");
    expect(confirmed("LOOK-003").labelStatus).toBe("CONFIRMED");
    expect(disputed("LOOK-004").labelStatus).toBe("DISPUTED");
  });

  it("rejects a split mismatch", () => {
    const result = validateReferenceLookLabel({
      ...base("LOOK-001", "UNLABELED"),
      split: "HOLDOUT",
    });
    expect(result.errors).toContainEqual({ code: "SPLIT_MISMATCH", path: "split" });
  });

  it("rejects unknown keys and free text", () => {
    const result = validateReferenceLookLabel({
      ...base("LOOK-001", "UNLABELED"),
      displayName: "Summer blonde",
    });
    expect(result.errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "displayName",
    });
  });

  it("rejects non-reference sources and mismatched references", () => {
    const wrongSource = {
      ...proposed("LOOK-001"),
      targetSummary: { ...summary("LOOK-001", false), source: "CLIENT_PHOTO" },
    };
    const wrongRef = {
      ...proposed("LOOK-001"),
      targetSummary: summary("LOOK-002", false),
    };
    expect(validateReferenceLookLabel(wrongSource).errors).toContainEqual({
      code: "INVALID_ENUM_VALUE",
      path: "targetSummary.source",
    });
    expect(validateReferenceLookLabel(wrongRef).errors).toContainEqual({
      code: "TARGET_SUMMARY_MISMATCH",
      path: "targetSummary",
    });
  });

  it("requires a level for confirmed summaries", () => {
    const label = {
      ...confirmed("LOOK-001"),
      targetSummary: summary("LOOK-001", true, null),
    };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "TARGET_SUMMARY_MISMATCH",
      path: "targetSummary.level",
    });
  });

  it("checks employee confirmation against the state", () => {
    const label = {
      ...proposed("LOOK-001"),
      targetSummary: summary("LOOK-001", true),
    };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "CONFIRMATION_MISMATCH",
      path: "targetSummary.employeeConfirmed",
    });
  });

  it("checks reviewer counts for confirmed and disputed", () => {
    const a = { ...confirmed("LOOK-001"), reviewerCount: 0 };
    const b = { ...disputed("LOOK-002"), reviewerCount: 1 };
    expect(validateReferenceLookLabel(a).errors).toContainEqual({
      code: "REVIEWER_COUNT_MISMATCH",
      path: "reviewerCount",
    });
    expect(validateReferenceLookLabel(b).errors).toContainEqual({
      code: "REVIEWER_COUNT_MISMATCH",
      path: "reviewerCount",
    });
  });

  it("requires disputed agreement below one", () => {
    const label = { ...disputed("LOOK-001"), agreementScore: 1 };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "AGREEMENT_MISMATCH",
      path: "agreementScore",
    });
  });

  it("checks timestamp and numeric bounds", () => {
    const a = { ...proposed("LOOK-001"), labeledAt: "yesterday" };
    const b = { ...proposed("LOOK-002"), labelConfidence: 1.2 };
    expect(validateReferenceLookLabel(a).errors).toContainEqual({
      code: "INVALID_TIMESTAMP",
      path: "labeledAt",
    });
    expect(validateReferenceLookLabel(b).errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "labelConfidence",
    });
  });

  it("rejects duplicate and excessive reflections", () => {
    const label = {
      ...proposed("LOOK-001"),
      targetSummary: {
        ...summary("LOOK-001", false),
        reflections: [1, 1, 2, 3],
      },
    };
    const errors = validateReferenceLookLabel(label).errors;
    expect(errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "targetSummary.reflections.1",
    });
    expect(errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "targetSummary.reflections",
    });
  });

  it("rejects adapter metadata for human provenance", () => {
    const label = { ...proposed("LOOK-001"), adapterId: "adapter-1" };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_NOT_ALLOWED",
      path: "adapterId",
    });
  });

  it.each([
    "OPEN_SOURCE_MODEL",
    "EXTERNAL_TEACHER",
    "DETERMINISTIC_MEASUREMENT",
  ] as const)("requires adapter ID for %s", (provenance) => {
    const label = {
      ...proposed("LOOK-001"),
      labelProvenance: provenance,
      adapterId: null,
    };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_REQUIRED",
      path: "adapterId",
    });
  });

  it("accepts an adapter version with a non-human adapter", () => {
    const label = {
      ...proposed("LOOK-001"),
      labelProvenance: "OPEN_SOURCE_MODEL" as const,
      adapterId: "adapter-1",
      adapterVersion: "1.0.0",
    };
    expect(validateReferenceLookLabel(label).valid).toBe(true);
  });

  it("rejects an adapter version for human provenance", () => {
    const label = { ...proposed("LOOK-001"), adapterVersion: "1.0" };
    expect(validateReferenceLookLabel(label).errors).toContainEqual({
      code: "ADAPTER_VERSION_NOT_ALLOWED",
      path: "adapterVersion",
    });
  });

  it("reports status-specific required and forbidden fields", () => {
    const absentObservation: Record<string, unknown> = {
      ...proposed("LOOK-001"),
    };
    delete absentObservation.observationId;
    expect(validateReferenceLookLabel(absentObservation).errors).toContainEqual({
      code: "OBSERVATION_REQUIRED",
      path: "observationId",
    });

    const absentSummary = {
      ...proposed("LOOK-002"),
      targetSummary: null,
    };
    expect(validateReferenceLookLabel(absentSummary).errors).toContainEqual({
      code: "TARGET_SUMMARY_REQUIRED",
      path: "targetSummary",
    });

    const absentConfidence = {
      ...proposed("LOOK-003"),
      labelConfidence: null,
    };
    expect(validateReferenceLookLabel(absentConfidence).errors).toContainEqual({
      code: "CONFIDENCE_REQUIRED",
      path: "labelConfidence",
    });

    const absentTimestamp = {
      ...proposed("LOOK-004"),
      labeledAt: null,
    };
    expect(validateReferenceLookLabel(absentTimestamp).errors).toContainEqual({
      code: "LABEL_TIMESTAMP_REQUIRED",
      path: "labeledAt",
    });

    const absentProvenance = {
      ...proposed("LOOK-005"),
      labelProvenance: null,
    };
    expect(validateReferenceLookLabel(absentProvenance).errors).toContainEqual({
      code: "PROVENANCE_REQUIRED",
      path: "labelProvenance",
    });

    const forbiddenObservation = {
      ...base("LOOK-006", "UNLABELED"),
      observationId: "obs-006",
    };
    expect(validateReferenceLookLabel(forbiddenObservation).errors).toContainEqual({
      code: "OBSERVATION_NOT_ALLOWED",
      path: "observationId",
    });
  });

  it("enforces unlabeled consistency", () => {
    const label = {
      ...base("LOOK-001", "UNLABELED"),
      reviewerCount: 1,
      agreementScore: 0.5,
    };
    const errors = validateReferenceLookLabel(label).errors;
    expect(errors).toContainEqual({
      code: "REVIEWER_COUNT_MISMATCH",
      path: "reviewerCount",
    });
    expect(errors).toContainEqual({
      code: "AGREEMENT_MISMATCH",
      path: "agreementScore",
    });
  });

  it("returns one root error for non-object input", () => {
    expect(validateReferenceLookLabel(null).errors).toEqual([
      { code: "INPUT_NOT_OBJECT", path: "root" },
    ]);
  });

  it("orders validation errors by code and path", () => {
    const result = validateReferenceLookLabel({
      ...base("LOOK-001", "UNLABELED"),
      lookId: "LOOK-000",
      extra: true,
      schemaVersion: 2,
    });
    expect(result.errors.map((error) => error.code)).toEqual([
      "UNKNOWN_FIELD",
      "SCHEMA_VERSION_UNSUPPORTED",
      "INVALID_LOOK_IDENTIFIER",
    ]);
  });

  it("throws the first code and path", () => {
    expect(() => createReferenceLookLabel(
      {
        ...base("LOOK-001", "UNLABELED"),
        lookId: "LOOK-000",
      },
    )).toThrow("INVALID_LOOK_IDENTIFIER:lookId");
  });

  it("does not mutate input and deeply freezes the copy", () => {
    const input = {
      ...base("LOOK-001", "CONFIRMED"),
      observationId: "obs-004",
      targetSummary: summary("LOOK-001", true),
      labelConfidence: 0.9,
      reviewerCount: 1,
      labeledAt: "2026-12-30T10:00:00Z",
      labelProvenance: "HUMAN_EMPLOYEE" as const,
    };
    const original = structuredClone(input);
    const created = createReferenceLookLabel(input);
    expect(input).toEqual(original);
    expect(Object.isFrozen(created)).toBe(true);
    expect(Object.isFrozen(created.targetSummary)).toBe(true);
    expect(Object.isFrozen(created.targetSummary?.reflections)).toBe(true);
    expect(Object.isFrozen(input)).toBe(false);
    expect(Object.isFrozen(input.targetSummary)).toBe(false);
  });

  it("does not cascade consistency errors from missing parent fields", () => {
    const missingReviewer: Record<string, unknown> = {
      ...base("LOOK-001", "UNLABELED"),
    };
    delete missingReviewer.reviewerCount;
    const missingAdapter: Record<string, unknown> = {
      ...proposed("LOOK-002"),
    };
    delete missingAdapter.adapterId;
    delete missingAdapter.adapterVersion;
    missingAdapter.labelProvenance = "OPEN_SOURCE_MODEL";
    const reviewerErrors = validateReferenceLookLabel(missingReviewer).errors;
    const adapterErrors = validateReferenceLookLabel(missingAdapter).errors;
    expect(reviewerErrors).toContainEqual({
      code: "REQUIRED_FIELD_ABSENT",
      path: "reviewerCount",
    });
    expect(reviewerErrors).not.toContainEqual({
      code: "REVIEWER_COUNT_MISMATCH",
      path: "reviewerCount",
    });
    expect(adapterErrors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_REQUIRED",
      path: "adapterId",
    });
    expect(adapterErrors).not.toContainEqual({
      code: "ADAPTER_VERSION_NOT_ALLOWED",
      path: "adapterVersion",
    });
  });

  it("preserves the complete ordered error code list", () => {
    expect(REFERENCE_LOOK_LABEL_ERROR_CODES).toHaveLength(29);
    expect(new Set(REFERENCE_LOOK_LABEL_ERROR_CODES).size).toBe(29);
  });
});

describe("reference look coverage and selectors", () => {
  it("reports empty coverage", () => {
    const result = summarizeReferenceLookLabelCoverage([]);
    expect(result.totalLooks).toBe(30);
    expect(result.presentLooks).toBe(0);
    expect(result.missingLookIds).toHaveLength(30);
    expect(result.trainCoveragePercent).toBe(0);
    expect(result.holdoutCoveragePercent).toBe(0);
    expect(result.overallConfirmedPercent).toBe(0);
    expect(result.trainingReady).toBe(false);
    expect(result.evaluationReady).toBe(false);
  });

  it("calculates partial coverage to one decimal place", () => {
    const result = summarizeReferenceLookLabelCoverage([
      confirmed("LOOK-001"),
      confirmed("LOOK-002"),
      proposed("LOOK-003"),
      confirmed("LOOK-021"),
    ]);
    expect(result.trainConfirmed).toBe(2);
    expect(result.trainProposed).toBe(1);
    expect(result.trainUnlabeledOrMissing).toBe(17);
    expect(result.holdoutConfirmed).toBe(1);
    expect(result.trainCoveragePercent).toBe(10);
    expect(result.holdoutCoveragePercent).toBe(10);
    expect(result.overallConfirmedPercent).toBe(10);
  });

  it("uses the first duplicate and blocks readiness", () => {
    const labels = [proposed("LOOK-001"), confirmed("LOOK-001")];
    const result = summarizeReferenceLookLabelCoverage(labels);
    expect(result.duplicateLookIds).toEqual(["LOOK-001"]);
    expect(result.trainConfirmed).toBe(0);
    expect(result.trainingReady).toBe(false);
    expect(selectTrainingLabels(labels)).toHaveLength(0);
  });

  it("selects confirmed train labels only", () => {
    const labels = [
      confirmed("LOOK-002"),
      confirmed("LOOK-021"),
      proposed("LOOK-003"),
      disputed("LOOK-004"),
      unlabeled("LOOK-005"),
    ];
    expect(selectTrainingLabels(labels).map((label) => label.lookId)).toEqual([
      "LOOK-002",
    ]);
  });

  it("selects confirmed holdout labels only", () => {
    const labels = [
      confirmed("LOOK-001"),
      confirmed("LOOK-021"),
      proposed("LOOK-022"),
      disputed("LOOK-023"),
    ];
    expect(selectEvaluationLabels(labels).map((label) => label.lookId)).toEqual([
      "LOOK-021",
    ]);
  });

  it("sets training readiness independently", () => {
    const labels = Array.from({ length: 20 }, (_, index) =>
      confirmed("LOOK-" + String(index + 1).padStart(3, "0")));
    const result = summarizeReferenceLookLabelCoverage(labels);
    expect(result.trainingReady).toBe(true);
    expect(result.evaluationReady).toBe(false);
  });

  it("sets evaluation readiness independently", () => {
    const labels = Array.from({ length: 10 }, (_, index) =>
      confirmed("LOOK-" + String(index + 21).padStart(3, "0")));
    const result = summarizeReferenceLookLabelCoverage(labels);
    expect(result.trainingReady).toBe(false);
    expect(result.evaluationReady).toBe(true);
  });

  it("sorts selected labels by look identifier", () => {
    const labels = [confirmed("LOOK-020"), confirmed("LOOK-001")];
    expect(selectTrainingLabels(labels).map((label) => label.lookId)).toEqual([
      "LOOK-001",
      "LOOK-020",
    ]);
  });
});
