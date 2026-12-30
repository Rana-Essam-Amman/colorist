import { describe, expect, it } from "vitest";
import {
  assessTargetObservationQuality,
  createTargetObservation,
  effectiveZoneLevel,
  summarizeTargetObservation,
  validateTargetObservation,
  type TargetObservation,
} from "../../src/app/target-observation.js";

function sample(): TargetObservation {
  const zone = {
    level: 5,
    reflections: [1, 2],
    warmth: "NEUTRAL" as const,
    saturation: "MEDIUM" as const,
    contrast: "MEDIUM" as const,
    confidence: 0.8,
    measuredLab: null,
    clusterSharePercent: null,
  };
  return {
    schemaVersion: 1,
    observationId: "obs_01",
    createdAt: "2026-12-30T10:00:00Z",
    targetSource: "EMPLOYEE_DESCRIPTION",
    provenanceKind: "HUMAN_EMPLOYEE",
    adapterId: null,
    adapterVersion: null,
    targetReferenceId: null,
    imageQuality: {
      lighting: "GOOD",
      whiteBalance: "RELIABLE",
      sharpness: "GOOD",
      hairCoveragePercent: 90,
      occlusionPercent: 5,
      segmentationConfidence: 0.9,
    },
    pattern: {
      technique: "SOLID",
      placement: "ALL_OVER",
      transition: "SEAMLESS",
      patternConfidence: 0.9,
    },
    zones: {
      root: { ...zone, reflections: [1, 2] },
      mid: { ...zone, reflections: [2, 3] },
      ends: { ...zone, reflections: [3, 4] },
    },
    confirmation: {
      status: "PROPOSED",
      confirmedAt: null,
      correctedLevels: { root: null, mid: null, ends: null },
      reasonCode: "NONE",
    },
  };
}

describe("V0.6.6 target observation contract", () => {
  it("creates a valid employee observation as a deep-frozen copy", () => {
    const input = sample();
    const result = createTargetObservation(input);
    expect(result).not.toBe(input);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.zones)).toBe(true);
    expect(Object.isFrozen(result.zones.root.reflections)).toBe(true);
  });

  it("accepts an open source model only with an opaque adapter identifier", () => {
    const input = sample();
    input.provenanceKind = "OPEN_SOURCE_MODEL";
    input.adapterId = "adapter_17";
    input.adapterVersion = "1.2.0";
    expect(validateTargetObservation(input).valid).toBe(true);
  });

  it("rejects personal data, links, free text, and unknown keys", () => {
    const input = {
      ...sample(),
      clientName: "private",
      imageUrl: "https://example.test/photo",
      note: "free text",
    };
    const result = validateTargetObservation(input);
    expect(result.errors.map((error) => error.code)).toContain("UNKNOWN_FIELD");
    expect(result.errors.some((error) => error.path === "clientName")).toBe(true);
    expect(result.errors.some((error) => error.path === "imageUrl")).toBe(true);
    expect(result.errors.some((error) => error.path === "note")).toBe(true);
  });

  it("rejects unknown nested keys", () => {
    const input = sample();
    const altered = {
      ...input,
      zones: {
        ...input.zones,
        root: { ...input.zones.root, freeText: "not permitted" },
      },
    };
    expect(validateTargetObservation(altered).errors).toContainEqual({
      code: "UNKNOWN_FIELD",
      path: "zones.root.freeText",
    });
  });

  it("rejects adapter identity inconsistent with human provenance", () => {
    const input = sample();
    input.adapterId = "adapter_17";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_NOT_ALLOWED",
      path: "adapterId",
    });
  });

  it("requires adapter identity for model provenance", () => {
    const input = sample();
    input.provenanceKind = "OPEN_SOURCE_MODEL";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "ADAPTER_IDENTIFIER_REQUIRED",
      path: "adapterId",
    });
  });

  it("requires a reference identifier for a reference look", () => {
    const input = sample();
    input.targetSource = "REFERENCE_LOOK";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "TARGET_REFERENCE_REQUIRED",
      path: "targetReferenceId",
    });
  });

  it("rejects out of range values and duplicate reflections", () => {
    const input = sample();
    input.zones.root.level = 11;
    input.zones.mid.reflections = [2, 2];
    const errors = validateTargetObservation(input).errors;
    expect(errors).toContainEqual({
      code: "NUMBER_OUT_OF_RANGE",
      path: "zones.root.level",
    });
    expect(errors).toContainEqual({
      code: "DUPLICATE_VALUE",
      path: "zones.mid.reflections.1",
    });
  });

  it("returns only input not object for primitive input", () => {
    expect(validateTargetObservation(null)).toEqual({
      valid: false,
      errors: [{ code: "INPUT_NOT_OBJECT", path: "root" }],
    });
  });

  it("returns deterministic ordered errors and suppresses dependent checks", () => {
    const input = {
      ...sample(),
      provenanceKind: "not-a-source",
      targetSource: "not-a-target",
      createdAt: "not-a-time",
      confirmation: {
        status: "not-a-status",
        confirmedAt: "also-not-a-time",
        correctedLevels: { root: null, mid: null, ends: null },
        reasonCode: "NONE",
      },
    };
    const first = validateTargetObservation(input);
    expect(validateTargetObservation(input)).toEqual(first);
    expect(first.errors.map((error) => error.code)).toEqual([
      "INVALID_TIMESTAMP",
      "INVALID_TIMESTAMP",
      "INVALID_ENUM_VALUE",
      "INVALID_ENUM_VALUE",
      "INVALID_ENUM_VALUE",
    ]);
    expect(first.errors.some((error) => error.code === "TIMESTAMP_ORDER_INVALID")).toBe(false);
    expect(first.errors.some((error) => error.code === "ADAPTER_IDENTIFIER_REQUIRED")).toBe(false);
  });

  it("reports schema version mismatch with its dedicated code", () => {
    const input = { ...sample(), schemaVersion: 2 };
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "SCHEMA_VERSION_UNSUPPORTED",
      path: "schemaVersion",
    });
  });

  it("assesses low coverage and high occlusion as photo reasons", () => {
    const input = sample();
    input.imageQuality.hairCoveragePercent = 39;
    input.imageQuality.occlusionPercent = 41;
    expect(assessTargetObservationQuality(input)).toEqual({
      status: "NEEDS_BETTER_PHOTO",
      reasons: [
        "HAIR_COVERAGE_BELOW_THRESHOLD",
        "OCCLUSION_ABOVE_THRESHOLD",
      ],
    });
  });

  it("assesses poor lighting with unreliable white balance", () => {
    const input = sample();
    input.imageQuality.lighting = "POOR";
    input.imageQuality.whiteBalance = "UNRELIABLE";
    expect(assessTargetObservationQuality(input).reasons).toContain(
      "POOR_LIGHTING_AND_UNRELIABLE_WHITE_BALANCE",
    );
  });

  it("assesses poor sharpness and low segmentation confidence", () => {
    const input = sample();
    input.imageQuality.sharpness = "POOR";
    input.imageQuality.segmentationConfidence = 0.49;
    expect(assessTargetObservationQuality(input).reasons).toEqual([
      "POOR_SHARPNESS",
      "SEGMENTATION_CONFIDENCE_BELOW_THRESHOLD",
    ]);
  });

  it("assesses absent levels and low zone confidence for employee reading", () => {
    const input = sample();
    input.zones.root.level = null;
    input.zones.mid.confidence = 0.39;
    expect(assessTargetObservationQuality(input)).toEqual({
      status: "NEEDS_EMPLOYEE_READING",
      reasons: [
        "ROOT_LEVEL_ABSENT",
        "MID_CONFIDENCE_BELOW_THRESHOLD",
      ],
    });
  });

  it("assesses unknown technique and low pattern confidence", () => {
    const input = sample();
    input.pattern.technique = "UNKNOWN";
    input.pattern.patternConfidence = 0.39;
    expect(assessTargetObservationQuality(input).reasons).toEqual([
      "PATTERN_TECHNIQUE_UNKNOWN",
      "PATTERN_CONFIDENCE_BELOW_THRESHOLD",
    ]);
  });

  it("gives photo reasons priority while returning all ordered reasons", () => {
    const input = sample();
    input.imageQuality.hairCoveragePercent = 20;
    input.zones.root.level = null;
    input.pattern.technique = "UNKNOWN";
    expect(assessTargetObservationQuality(input)).toEqual({
      status: "NEEDS_BETTER_PHOTO",
      reasons: [
        "HAIR_COVERAGE_BELOW_THRESHOLD",
        "ROOT_LEVEL_ABSENT",
        "PATTERN_TECHNIQUE_UNKNOWN",
      ],
    });
  });

  it("returns ready when all readings satisfy the employee review thresholds", () => {
    expect(assessTargetObservationQuality(sample())).toEqual({
      status: "READY_FOR_EMPLOYEE_CONFIRMATION",
      reasons: [],
    });
  });

  it("returns the rejection reason alone for rejected observations", () => {
    const input = sample();
    input.confirmation.status = "REJECTED";
    input.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    input.confirmation.reasonCode = "SAFETY";
    input.imageQuality.hairCoveragePercent = 0;
    input.zones.root.level = null;
    expect(assessTargetObservationQuality(input)).toEqual({
      status: "REJECTED",
      reasons: ["EMPLOYEE_REJECTED_OBSERVATION"],
    });
  });

  it("computes weighted level with redistribution and exact tenth rounding", () => {
    const input = sample();
    input.zones.root.level = 6;
    input.zones.mid.level = 7;
    input.zones.ends.level = 8;
    expect(summarizeTargetObservation(input).level).toBe(7.2);
    input.zones.root.level = null;
    expect(summarizeTargetObservation(input).level).toBe(7.5);
    input.zones.mid.level = null;
    expect(summarizeTargetObservation(input).level).toBe(8);
    input.zones.ends.level = null;
    expect(summarizeTargetObservation(input).level).toBeNull();
  });

  it("uses corrected levels for the summary and retains original zone readings", () => {
    const input = sample();
    input.confirmation.status = "CORRECTED";
    input.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    input.confirmation.correctedLevels.root = 7;
    input.confirmation.reasonCode = "EMPLOYEE_JUDGMENT";
    const result = summarizeTargetObservation(input);
    expect(result.level).toBe(5.5);
    expect(input.zones.root.level).toBe(5);
    expect(effectiveZoneLevel(input, "root")).toBe(7);
    expect(result.employeeConfirmed).toBe(true);
  });

  it("orders reflections mid, ends, root, deduplicates, and limits to three", () => {
    const input = sample();
    input.zones.mid.reflections = [2, 3];
    input.zones.ends.reflections = [3, 4];
    input.zones.root.reflections = [1, 5];
    expect(summarizeTargetObservation(input).reflections).toEqual([2, 3, 4]);
  });

  it("uses majority values for warmth, saturation, and contrast", () => {
    const input = sample();
    input.zones.root.warmth = "COOL";
    input.zones.mid.warmth = "WARM";
    input.zones.ends.warmth = "WARM";
    input.zones.root.saturation = "LOW";
    input.zones.mid.saturation = "HIGH";
    input.zones.ends.saturation = "HIGH";
    input.zones.root.contrast = "LOW";
    input.zones.mid.contrast = "HIGH";
    input.zones.ends.contrast = "HIGH";
    const result = summarizeTargetObservation(input);
    expect(result.warmth).toBe("WARM");
    expect(result.saturation).toBe("HIGH");
    expect(result.contrast).toBe("HIGH");
  });

  it("breaks ties by mid, then ends, then root", () => {
    const input = sample();
    input.zones.mid.warmth = "COOL";
    input.zones.ends.warmth = "WARM";
    input.zones.root.warmth = "NEUTRAL";
    expect(summarizeTargetObservation(input).warmth).toBe("COOL");
    input.zones.mid.saturation = "LOW";
    input.zones.ends.saturation = "HIGH";
    input.zones.root.saturation = "MEDIUM";
    expect(summarizeTargetObservation(input).saturation).toBe("LOW");
  });

  it("returns unknown when every zone has unknown descriptive values", () => {
    const input = sample();
    for (const zone of [input.zones.root, input.zones.mid, input.zones.ends]) {
      zone.warmth = "UNKNOWN";
      zone.saturation = "UNKNOWN";
      zone.contrast = "UNKNOWN";
    }
    const result = summarizeTargetObservation(input);
    expect(result.warmth).toBe("UNKNOWN");
    expect(result.saturation).toBe("UNKNOWN");
    expect(result.contrast).toBe("UNKNOWN");
  });

  it("sets employee confirmation only for confirmed and corrected states", () => {
    const input = sample();
    expect(summarizeTargetObservation(input).employeeConfirmed).toBe(false);
    input.confirmation.status = "CONFIRMED";
    input.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    expect(summarizeTargetObservation(input).employeeConfirmed).toBe(true);
    input.confirmation.status = "REJECTED";
    input.confirmation.reasonCode = "SAFETY";
    expect(summarizeTargetObservation(input).employeeConfirmed).toBe(false);
  });

  it("enforces all confirmation consistency states", () => {
    const proposed = sample();
    expect(validateTargetObservation(proposed).valid).toBe(true);

    const confirmed = sample();
    confirmed.confirmation.status = "CONFIRMED";
    confirmed.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    expect(validateTargetObservation(confirmed).valid).toBe(true);

    const corrected = sample();
    corrected.confirmation.status = "CORRECTED";
    corrected.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    corrected.confirmation.correctedLevels.ends = 6;
    corrected.confirmation.reasonCode = "EMPLOYEE_JUDGMENT";
    expect(validateTargetObservation(corrected).valid).toBe(true);

    const rejected = sample();
    rejected.confirmation.status = "REJECTED";
    rejected.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    rejected.confirmation.reasonCode = "SAFETY";
    expect(validateTargetObservation(rejected).valid).toBe(true);
  });

  it("rejects confirmation timestamps earlier than observation creation", () => {
    const input = sample();
    input.confirmation.status = "CONFIRMED";
    input.confirmation.confirmedAt = "2026-12-29T10:00:00Z";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "TIMESTAMP_ORDER_INVALID",
      path: "confirmation.confirmedAt",
    });
  });

  it("rejects a reason code when the state requires none", () => {
    const input = sample();
    input.confirmation.reasonCode = "SAFETY";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "REASON_CODE_NOT_ALLOWED",
      path: "confirmation.reasonCode",
    });
  });

  it("requires a coded reason for corrected and rejected states", () => {
    const input = sample();
    input.confirmation.status = "CORRECTED";
    input.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    input.confirmation.correctedLevels.root = 6;
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "REASON_CODE_REQUIRED",
      path: "confirmation.reasonCode",
    });
  });

  it("rejects corrected levels in proposed and confirmed states", () => {
    const input = sample();
    input.confirmation.correctedLevels.root = 6;
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "CORRECTION_LEVEL_NOT_ALLOWED",
      path: "confirmation.correctedLevels",
    });
  });

  it("requires at least one corrected level for corrected state", () => {
    const input = sample();
    input.confirmation.status = "CORRECTED";
    input.confirmation.confirmedAt = "2026-12-30T11:00:00Z";
    input.confirmation.reasonCode = "EMPLOYEE_JUDGMENT";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "CORRECTION_LEVEL_REQUIRED",
      path: "confirmation.correctedLevels",
    });
  });

  it("does not mutate input and freezes every returned object", () => {
    const input = sample();
    const before = JSON.stringify(input);
    const result = createTargetObservation(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(result).not.toBe(input);
    expect(Object.isFrozen(result.confirmation.correctedLevels)).toBe(true);
    expect(Object.isFrozen(result.imageQuality)).toBe(true);
  });

  it("throws with the first ordered error code and path", () => {
    const input = sample();
    input.observationId = "bad id";
    expect(() => createTargetObservation(input)).toThrow(
      "INVALID_IDENTIFIER:observationId",
    );
  });

  it("validates measured lab boundaries and finite numeric values", () => {
    const input = sample();
    input.zones.ends.measuredLab = { l: 100, a: -128, b: 127 };
    expect(validateTargetObservation(input).valid).toBe(true);
    input.zones.ends.measuredLab = { l: Number.NaN, a: 0, b: 0 };
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "INVALID_TYPE",
      path: "zones.ends.measuredLab.l",
    });
  });

  it("rejects adapter version when adapter identity is absent", () => {
    const input = sample();
    input.adapterVersion = "1.0";
    expect(validateTargetObservation(input).errors).toContainEqual({
      code: "ADAPTER_VERSION_NOT_ALLOWED",
      path: "adapterVersion",
    });
  });
});
