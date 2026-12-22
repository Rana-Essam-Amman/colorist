import { describe, expect, it } from "vitest";
import {
  compareGoldenSalonMix,
  evaluateGoldenSalonCaseRegistry,
  evaluateGoldenSalonSyntheticCases,
  GOLDEN_SALON_SYNTHETIC_CASES,
  validateGoldenSalonCases,
  type GoldenSalonCase,
} from "../../src/app/golden-salon-case-registry-shadow.js";

function cloneCase(item: GoldenSalonCase): GoldenSalonCase {
  return {
    ...item,
    zones: item.zones.map((zone) => ({
      ...zone,
      diagnosis: {
        zone: { ...zone.diagnosis.zone },
        target: {
          ...zone.diagnosis.target,
          reflection: { ...zone.diagnosis.target.reflection },
        },
      },
    })),
    actualZones: item.actualZones.map((zone) => ({
      ...zone,
      components: zone.components.map((component) => ({ ...component })),
      observedReflection: { ...zone.observedReflection },
    })),
  };
}

describe("golden salon case registry shadow", () => {
  it("accepts exactly the three clearly synthetic seed cases", () => {
    expect(GOLDEN_SALON_SYNTHETIC_CASES).toHaveLength(3);
    expect(GOLDEN_SALON_SYNTHETIC_CASES.every((item) => item.source === "synthetic")).toBe(true);
    expect(() => validateGoldenSalonCases(GOLDEN_SALON_SYNTHETIC_CASES)).not.toThrow();
  });

  it("rejects duplicate case IDs", () => {
    const first = GOLDEN_SALON_SYNTHETIC_CASES[0];
    if (first === undefined) throw new Error("Missing seed case.");
    expect(() => validateGoldenSalonCases([first, cloneCase(first)])).toThrow(/Duplicate caseId/);
  });

  it("rejects a missing, extra, or duplicate actual zone", () => {
    const source = GOLDEN_SALON_SYNTHETIC_CASES[0];
    if (source === undefined) throw new Error("Missing seed case.");
    const missing = cloneCase(source);
    const missingActual = missing.actualZones.slice(1);
    expect(() => validateGoldenSalonCases([{ ...missing, actualZones: missingActual }])).toThrow(/exactly one entry/);

    const extra = cloneCase(source);
    const extraActual = [...extra.actualZones, {
      ...(extra.actualZones[0] ?? (() => { throw new Error("Missing actual zone."); })()),
      zoneId: "not-in-input",
    }];
    expect(() => validateGoldenSalonCases([{ ...extra, actualZones: extraActual }])).toThrow(/Unexpected actual zone/);

    const duplicate = cloneCase(source);
    const firstActual = duplicate.actualZones[0];
    if (firstActual === undefined) throw new Error("Missing actual zone.");
    expect(() => validateGoldenSalonCases([{ ...duplicate, actualZones: [...duplicate.actualZones, firstActual] }]))
      .toThrow(/Duplicate actual zone/);
  });

  it("rejects mismatched component totals and non-positive or non-half-gram components", () => {
    const source = GOLDEN_SALON_SYNTHETIC_CASES[1];
    if (source === undefined) throw new Error("Missing seed case.");

    const mismatch = cloneCase(source);
    const mismatchActual = mismatch.actualZones[0];
    if (mismatchActual === undefined) throw new Error("Missing actual zone.");
    const mismatchComponents = mismatchActual.components.map((component, index) =>
      index === 0 ? { ...component, grams: component.grams + 0.5 } : component);
    expect(() => validateGoldenSalonCases([{
      ...mismatch,
      actualZones: [{ ...mismatchActual, components: mismatchComponents }],
    }])).toThrow(/does not match requested total/);

    for (const invalidGrams of [0, -0.5, 2.25]) {
      const invalid = cloneCase(source);
      const actual = invalid.actualZones[0];
      if (actual === undefined) throw new Error("Missing actual zone.");
      const components = actual.components.map((component, index) =>
        index === 0 ? { ...component, grams: invalidGrams } : component);
      expect(() => validateGoldenSalonCases([{
        ...invalid,
        actualZones: [{ ...actual, components }],
      }])).toThrow(/positive 0.5g increments/);
    }
  });

  it("rejects invalid developer volume, null contradictions, and grey coverage outside 0..100", () => {
    const source = GOLDEN_SALON_SYNTHETIC_CASES[1];
    if (source === undefined) throw new Error("Missing seed case.");

    const invalidVolume = cloneCase(source);
    const volumeZone = invalidVolume.actualZones[0];
    if (volumeZone === undefined) throw new Error("Missing actual zone.");
    expect(Reflect.set(volumeZone, "developerVolume", 5)).toBe(true);
    expect(() => validateGoldenSalonCases([invalidVolume])).toThrow(/Invalid developerVolume/);

    const invalidNullPair = cloneCase(source);
    const nullZone = invalidNullPair.actualZones[0];
    if (nullZone === undefined) throw new Error("Missing actual zone.");
    expect(Reflect.set(nullZone, "developerVolume", null)).toBe(true);
    expect(() => validateGoldenSalonCases([invalidNullPair])).toThrow(/developerGrams must be null/);

    const invalidGrey = cloneCase(source);
    const greyZone = invalidGrey.actualZones[0];
    if (greyZone === undefined) throw new Error("Missing actual zone.");
    expect(Reflect.set(greyZone, "observedGreyCoveragePercent", 101)).toBe(true);
    expect(() => validateGoldenSalonCases([invalidGrey])).toThrow(/between 0 and 100/);
  });

  it("calculates Jaccard and normalized gram L1 exactly for a hand-computed mix example", () => {
    const comparison = compareGoldenSalonMix(
      [{ code: "A", grams: 10 }, { code: "B", grams: 10 }],
      [{ code: "B", grams: 5 }, { code: "C", grams: 15 }],
    );
    expect(comparison.sharedCodeCount).toBe(1);
    expect(comparison.unionCodeCount).toBe(3);
    expect(comparison.jaccard).toBeCloseTo(1 / 3, 12);
    expect(comparison.normalizedGramL1).toBeCloseTo(0.75, 12);
    expect(comparison.codeSetMatches).toBe(false);
    expect(comparison.exactGramsMatch).toBe(false);
  });

  it("gives exact parity for the three-zone synthetic case and emits the complete JSON payload", () => {
    const evaluation = evaluateGoldenSalonSyntheticCases();
    const first = evaluation.cases[0];
    expect(first?.zones).toHaveLength(3);
    for (const zone of first?.zones ?? []) {
      expect(zone.comparison?.codeSetMatches).toBe(true);
      expect(zone.comparison?.exactGramsMatch).toBe(true);
      expect(zone.comparison?.normalizedGramL1).toBe(0);
      expect(zone.absoluteObservedLevelError).toBe(0);
      expect(zone.reflectionL1).toBe(0);
      expect(zone.absoluteObservedReflectionIntensityError).toBe(0);
    }
    expect(evaluation.approvedForFormulaExecution).toBe(false);
    console.log("GOLDEN_SALON_CASES_JSON=" + JSON.stringify({
      cases: GOLDEN_SALON_SYNTHETIC_CASES,
      evaluations: evaluation.cases,
      summary: evaluation.summary,
      approvedForFormulaExecution: evaluation.approvedForFormulaExecution,
    }));
  }, 120_000);

  it("keeps synthetic and real-salon aggregation separate and leaves absent real evidence empty", () => {
    const evaluation = evaluateGoldenSalonSyntheticCases();
    expect(evaluation.summary.synthetic.caseCount).toBe(3);
    expect(evaluation.summary.synthetic.zoneCount).toBe(5);
    expect(evaluation.summary.real_salon.caseCount).toBe(0);
    expect(evaluation.summary.real_salon.zoneCount).toBe(0);
    expect(evaluation.summary.real_salon.normalizedGramL1).toEqual({
      count: 0, mean: null, median: null, max: null,
    });
    expect(evaluation.summary.real_salon.absoluteObservedLevelError).toEqual({
      count: 0, mean: null, median: null, max: null,
    });
    expect(evaluation.summary.real_salon.outcomes).toEqual({
      success: 0, acceptable: 0, failed: 0, unknown: 0,
    });
  }, 120_000);

  it("is deterministic across repeated evaluations", () => {
    const first = evaluateGoldenSalonCaseRegistry(GOLDEN_SALON_SYNTHETIC_CASES);
    const second = evaluateGoldenSalonCaseRegistry(GOLDEN_SALON_SYNTHETIC_CASES);
    expect(first).toEqual(second);
  }, 120_000);
});
