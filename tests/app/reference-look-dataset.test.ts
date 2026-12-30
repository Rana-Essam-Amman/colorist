import { describe, expect, it } from "vitest";
import {
  REFERENCE_LOOK_QUEUE,
  REFERENCE_LOOK_SEEDS,
  getReferenceLookQueue,
  selectLabeledHoldoutLooks,
  selectLabeledTrainLooks,
  summarizeReferenceLookDataset,
  toDraftTargetReadings,
  validateReferenceLook,
  type ReferenceLook,
} from "../../src/app/reference-look-dataset.js";

function getSeed(): ReferenceLook {
  const look = REFERENCE_LOOK_SEEDS[0];
  if (!look) throw new Error("LOOK_001_SEED_NOT_FOUND");
  return look;
}

function getFirstZone(look: ReferenceLook): ReferenceLook["zones"][number] {
  const zone = look.zones[0];
  if (!zone) throw new Error("LOOK_001_ZONE_NOT_FOUND");
  return zone;
}

const seed: ReferenceLook = getSeed();
const firstZone: ReferenceLook["zones"][number] = getFirstZone(seed);

function withZone(change: Partial<ReferenceLook["zones"][number]>): ReferenceLook {
  return {
    ...seed,
    zones: [{
      zoneId: change.zoneId ?? firstZone.zoneId,
      levelRange: change.levelRange ?? firstZone.levelRange,
      primaryReflection: change.primaryReflection ?? firstZone.primaryReflection,
      secondaryReflection: change.secondaryReflection === undefined ? firstZone.secondaryReflection : change.secondaryReflection,
      mutingReflection: change.mutingReflection === undefined ? firstZone.mutingReflection : change.mutingReflection,
      temperature: change.temperature ?? firstZone.temperature,
      saturation: change.saturation ?? firstZone.saturation,
      confidence: change.confidence ?? firstZone.confidence,
    }],
  };
}

describe("V0.6.0 reference look dataset foundation", () => {
  it("creates 30 unique queue slots in order with the 20/10 split", () => {
    expect(REFERENCE_LOOK_QUEUE).toHaveLength(30);
    expect(new Set(REFERENCE_LOOK_QUEUE.map((slot) => slot.lookId)).size).toBe(30);
    expect(REFERENCE_LOOK_QUEUE[0]?.lookId).toBe("LOOK-001");
    expect(REFERENCE_LOOK_QUEUE[29]?.lookId).toBe("LOOK-030");
    expect(REFERENCE_LOOK_QUEUE.filter((slot) => slot.split === "TRAIN")).toHaveLength(20);
    expect(REFERENCE_LOOK_QUEUE.filter((slot) => slot.split === "HOLDOUT")).toHaveLength(10);
  });

  it("keeps LOOK-001 aligned with the approved numeric global reading", () => {
    expect(seed).toMatchObject({
      lookId: "LOOK-001",
      split: "TRAIN",
      labelStatus: "CONFIRMED",
      pattern: "GLOBAL",
      global: {
        temperature: "WARM",
        saturation: "HIGH",
        contrast: "LOW",
        lightingBias: "UNKNOWN",
        confidence: 0.7,
      },
    });
    expect(seed.zones).toHaveLength(4);
    for (const zone of seed.zones) {
      expect(zone).toMatchObject({
        levelRange: { min: 6.5, point: 6.8, max: 7.0 },
        primaryReflection: 4,
        secondaryReflection: 3,
        mutingReflection: 8,
        temperature: "WARM",
        saturation: "HIGH",
        confidence: 0.7,
      });
    }
    expect(validateReferenceLook(seed).valid).toBe(true);
  });

  it("rejects malformed and out-of-range look identifiers", () => {
    expect(validateReferenceLook({ ...seed, lookId: "LOOK-031" }).valid).toBe(false);
    expect(validateReferenceLook({ ...seed, lookId: "LOOK-1" }).valid).toBe(false);
  });

  it("rejects a split that does not match the look number", () => {
    expect(validateReferenceLook({ ...seed, lookId: "LOOK-021", split: "TRAIN" }).valid).toBe(false);
  });

  it("rejects levels outside 1 to 10, reversed ranges, and ranges wider than 1.5", () => {
    expect(validateReferenceLook(withZone({ levelRange: { min: 0.9, point: 1, max: 1.2 } })).valid).toBe(false);
    expect(validateReferenceLook(withZone({ levelRange: { min: 7, point: 6.8, max: 7.2 } })).valid).toBe(false);
    expect(validateReferenceLook(withZone({ levelRange: { min: 6, point: 7, max: 8 } })).valid).toBe(false);
  });

  it("rejects invalid and repeated reflections within one zone", () => {
    expect(validateReferenceLook(withZone({ primaryReflection: 10 })).valid).toBe(false);
    expect(validateReferenceLook(withZone({ secondaryReflection: 4 })).valid).toBe(false);
    expect(validateReferenceLook(withZone({ mutingReflection: -1 })).valid).toBe(false);
  });

  it("rejects confidence outside zero to one", () => {
    expect(validateReferenceLook(withZone({ confidence: 1.01 })).valid).toBe(false);
    expect(validateReferenceLook({ ...seed, global: { ...seed.global, confidence: -0.1 } }).valid).toBe(false);
  });

  it("rejects unknown patterns, unknown zones, and an empty active-zone set", () => {
    expect(validateReferenceLook({ ...seed, pattern: "OMBRE" }).valid).toBe(false);
    expect(validateReferenceLook({ ...seed, zones: [{ ...firstZone, zoneId: "crown" }] }).valid).toBe(false);
    expect(validateReferenceLook({ ...seed, zones: [] }).valid).toBe(false);
  });

  it("rejects source and media fields at the look, zone, and global levels", () => {
    expect(validateReferenceLook({ ...seed, source: "private-source" }).valid).toBe(false);
    expect(validateReferenceLook({ ...seed, image: "image-bytes" }).valid).toBe(false);
    expect(validateReferenceLook({
      ...seed,
      zones: [{ ...firstZone, screenshot: "capture" }],
    }).valid).toBe(false);
    expect(validateReferenceLook({
      ...seed,
      global: { ...seed.global, url: "https://example.invalid" },
    }).valid).toBe(false);
  });

  it("creates draft target readings without employee confirmation or engine execution", () => {
    const readings = toDraftTargetReadings(seed);
    expect(readings).toHaveLength(4);
    expect(readings[0]).toMatchObject({
      zoneId: "roots",
      targetLevel: 6.8,
      levelRange: { min: 6.5, point: 6.8, max: 7.0 },
      primaryReflection: 4,
      secondaryReflection: 3,
      mutingReflection: 8,
      confidence: 0.7,
      status: "DRAFT_DATASET_READING",
    });
    expect(readings[0]).not.toHaveProperty("source");
  });

  it("selects labeled TRAIN only, even when labeled HOLDOUT and DRAFT fixtures are supplied", () => {
    const draftTrainFixture: ReferenceLook = {
      ...seed,
      lookId: "LOOK-002",
      split: "TRAIN",
      labelStatus: "DRAFT",
    };
    const holdoutFixture: ReferenceLook = {
      ...seed,
      lookId: "LOOK-021",
      split: "HOLDOUT",
      labelStatus: "CONFIRMED",
    };
    expect(selectLabeledTrainLooks([seed, draftTrainFixture, holdoutFixture])).toEqual([seed, draftTrainFixture]);
    expect(selectLabeledHoldoutLooks([seed, draftTrainFixture, holdoutFixture])).toEqual([holdoutFixture]);
  });

  it("reports queue status and a summary based on the actual seed", () => {
    const queue = getReferenceLookQueue();
    expect(queue).toHaveLength(30);
    expect(queue[0]).toMatchObject({ lookId: "LOOK-001", status: "LABELED" });
    expect(queue[1]).toMatchObject({ lookId: "LOOK-002", status: "UNLABELED" });
    expect(queue[20]).toMatchObject({ lookId: "LOOK-021", split: "HOLDOUT", status: "UNLABELED" });
    expect(summarizeReferenceLookDataset()).toEqual({
      total: 30,
      train: 20,
      holdout: 10,
      labeled: 1,
      unlabeled: 29,
      patternCounts: { GLOBAL: 1 },
    });
  });
});
