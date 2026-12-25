import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { DIAGNOSIS_SCENARIOS } from "../../src/app/mixing-calibration-benchmark-shadow.js";
import { buildNumericShadeCards, type NumericShadeCard } from "../../src/domain/formula/numeric-mix-solver.js";
import {
  compareDiagnosisMixWithCurrentPath,
  decideDiagnosisMixComponentLimit,
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "../../src/app/diagnosis-mix-planner-shadow.js";

const cards = buildNumericShadeCards();
function zone(overrides: Partial<DiagnosisMixZoneInput> = {}): DiagnosisMixZoneInput {
  return {
    zoneId: "roots", serviceType: "DYE", currentShadeCode: "5/00",
    hairHistory: "NATURAL", greyPercentage: 0, porosity: "NORMAL", hairCondition: "HEALTHY", ...overrides,
  };
}
function target(overrides: Partial<DiagnosisMixTarget> = {}): DiagnosisMixTarget {
  return {
    targetLevel: 7, reflection: { ash: 0.5, beige: 0.5 },
    reflectionIntensity: 1.5, totalGrams: 30, ...overrides,
  };
}

describe("diagnosis mix planner shadow", () => {
  it("passes the full-grey Ash-Beige natural-share constraint into solver search", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "5/00", greyPercentage: 25, greyCoverageStrategy: "FULL_COVERAGE" }),
      target({
        targetLevel: 6, reflection: { ash: 0.5, beige: 0.5 },
        reflectionIntensity: 1.5, totalGrams: 20, maxComponentLevelDistance: 2,
      }),
    );
    expect(plan.status).toBe("ready-shadow");
    expect(plan.approvedForFormulaExecution).toBe(false);
    expect(plan.solverConstraints.naturalComponentMinimumShare).toBe(0.25);
    const best = plan.candidates[0];
    expect(best).toBeDefined();
    expect(best?.score).toBeLessThanOrEqual(0.424919);
    expect(best?.components.reduce((sum, part) => sum + part.grams, 0)).toBe(20);
    expect(best?.components.length).toBeLessThanOrEqual(3);
    expect(best?.components.every((part) => Number.isInteger(part.grams * 2))).toBe(true);
    expect(best?.components.every((part) => {
      const card = cards.find((item) => item.code === part.shadeCode);
      return card?.level !== null && card?.level !== undefined &&
        Math.abs(card.level - 6) <= 2;
    })).toBe(true);
    const naturalGrams = best?.components.reduce((sum, part) => {
      const reflection = cards.find((item) => item.code === part.shadeCode)?.reflection;
      const dedicated = reflection?.natural === 1 &&
        Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
      return sum + (dedicated ? part.grams : 0);
    }, 0) ?? 0;
    expect(naturalGrams / 20).toBeGreaterThanOrEqual(0.25);
    const defensiveFilter = plan.candidates.filter((candidate) => {
      const grams = candidate.components.reduce((sum, part) => {
        const reflection = cards.find((item) => item.code === part.shadeCode)?.reflection;
        const dedicated = reflection?.natural === 1 &&
          Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
        return sum + (dedicated ? part.grams : 0);
      }, 0);
      return grams / 20 >= 0.25;
    });
    expect(defensiveFilter[0]).toEqual(best);
  });

  it("plans a natural level-5 to level-7 ash-beige lift as shadow only", () => {
    const plan = planDiagnosisMixShadow(zone(), target());
    expect(plan.currentLevel).toBe(5);
    expect(plan.movement).toBe("lift");
    expect(plan.liftDelta).toBe(2);
    expect(plan.status).toBe("ready-shadow");
    expect(plan.candidates.length).toBeGreaterThan(0);
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "6/11", grams: 15 },
      { shadeCode: "8/27", grams: 15 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.235703);
    expect(plan.approvedForFormulaExecution).toBe(false);
  });
  it("requires assessment instead of claiming dye can lift previously colored level 5 hair", () => {
    const plan = planDiagnosisMixShadow(zone({ hairHistory: "PREVIOUSLY_COLORED" }), target());
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(plan.candidates).toHaveLength(0);
  });
  it("plans deposit from previously lightened level 9 to level 8 beige", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }),
      target({ targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1, maxComponents: 2 }),
    );
    expect(plan.currentLevel).toBe(9);
    expect(plan.movement).toBe("deposit");
    expect(plan.liftDelta).toBe(-1);
    expect(plan.status).toBe("ready-shadow");
    expect(plan.candidates.length).toBeGreaterThan(0);
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "8", grams: 2.5 },
      { shadeCode: "8/27", grams: 27.5 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.959874);
  });
  it("requires a natural-axis component for explicit full grey coverage without inventing a percentage", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }),
      target({ targetLevel: 6, reflection: { natural: 1 }, reflectionIntensity: 1 }),
    );
    expect(plan.status).toBe("ready-shadow");
    expect(plan.solverConstraints.naturalComponentRequired).toBe(true);
    expect(plan.solverConstraints.naturalComponentMinimumShare).toBe(0.5);
    expect(plan.candidates[0]?.components).toEqual([{ shadeCode: "6", grams: 30 }]);
    expect(plan.candidates[0]?.score).toBe(0);
    expect(plan.candidates.every((candidate) =>
      candidate.components.some((component) =>
        (cards.find((card) => card.code === component.shadeCode)?.reflection?.natural ?? 0) > 0))).toBe(true);
  });
  it("does not count a reflective shade with a secondary natural axis as a dedicated natural component", () => {
    const baseCard = cards.find((card) => card.code === "6/1");
    expect(baseCard).toBeDefined();
    if (baseCard === undefined) throw new Error("Expected catalog ash card 6/1 for the synthetic mixed-axis fixture.");
    const mixedNaturalReflectionCard: NumericShadeCard = {
      ...baseCard,
      code: "6/01",
      primaryReflection: "natural",
      secondaryReflection: "ash",
      reflection: {
        natural: 2 / 3, ash: 1 / 3, beige: 0, gold: 0, copper: 0,
        red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
      },
    };
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }),
      target({
        targetLevel: 6,
        reflection: { ash: 1 },
        reflectionIntensity: 1,
        allowedShadeCodes: ["6/01"],
      }),
      [...cards.filter((card) => card.code !== "6/01"), mixedNaturalReflectionCard],
    );
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("NO_NUMERIC_CANDIDATES");
    expect(plan.solverConstraints.naturalComponentMinimumShare).toBe(0.5);
    expect(plan.candidates).toHaveLength(0);
  });
  it("enforces the existing 50 percent natural share for reflective full coverage at 60 percent grey", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }),
      target({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }),
    );
    expect(plan.status).toBe("ready-shadow");
    expect(plan.solverConstraints.naturalComponentMinimumShare).toBe(0.5);
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "6", grams: 15 },
      { shadeCode: "6/1", grams: 15 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.707107);
  });
  it("assesses the existing grey and porosity stacking gap for sensitive reflections", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE", porosity: "HIGH" }),
      target({ targetLevel: 6, reflection: { red: 1 }, reflectionIntensity: 1.5 }),
    );
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("GREY_POROSITY_INTERACTION_UNDEFINED");
    expect(plan.candidates).toHaveLength(0);
  });
  it("assesses grey when no explicit coverage strategy is selected", () => {
    const plan = planDiagnosisMixShadow(zone({ greyPercentage: 60 }), target());
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("GREY_STRATEGY_REQUIRED");
    expect(plan.candidates).toHaveLength(0);
  });
  it("signals a potential corrector conflict for observed orange pigment and an ash target without a dose", () => {
    const plan = planDiagnosisMixShadow(
      zone({ currentShadeCode: "6/00",
        pigmentObservation: { dominantFamily: "orange", intensity: "moderate" } }),
      target({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }),
    );
    expect(plan.movement).toBe("same-level tone shift");
    expect(plan.correctorSignal.status).toBe("POTENTIAL_CONFLICT");
    expect(plan.correctorSignal.doseGrams).toBeNull();
  });
  it("keeps unmapped pigment and target pairs unknown instead of asserting no corrector conflict", () => {
    const plan = planDiagnosisMixShadow(
      zone({
        currentShadeCode: "6/00",
        pigmentObservation: { dominantFamily: "red", intensity: "moderate" },
      }),
      target({ targetLevel: 6, reflection: { violet: 1 }, reflectionIntensity: 1 }),
    );
    expect(plan.correctorSignal.status).toBe("UNKNOWN");
    expect(plan.correctorSignal.reason).toBe("NO_SUPPORTED_MAPPING_FOR_THIS_OBSERVED_PIGMENT_AND_TARGET_PAIR");
    expect(plan.correctorSignal.doseGrams).toBeNull();
  });
  it("surfaces high-porosity and damaged-end signals without changing solver intensity", () => {
    const plan = planDiagnosisMixShadow(
      zone({ zoneId: "ends", currentShadeCode: "8/00",
        hairHistory: "PREVIOUSLY_LIGHTENED", porosity: "HIGH", hairCondition: "CLEARLY_DAMAGED" }),
      target({ targetLevel: 8, reflection: { violet: 0.5, ash: 0.5 }, reflectionIntensity: 1.5, maxComponents: 2 }),
    );
    expect(plan.status).toBe("ready-shadow");
    expect(plan.porositySignals).toContain("HIGH_POROSITY_DIAGNOSED");
    expect(plan.porositySignals).toContain("CLEARLY_DAMAGED_DIAGNOSED");
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "8/17", grams: 26 },
      { shadeCode: "8/27", grams: 4 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.204276);
  });
  it("requires an explicit hair-condition diagnosis instead of assuming healthy hair", () => {
    const incompleteZone = zone();
    delete incompleteZone.hairCondition;
    const plan = planDiagnosisMixShadow(incompleteZone, target());
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("HAIR_CONDITION_REQUIRES_ASSESSMENT");
    expect(plan.candidates).toHaveLength(0);
  });
  it("rejects a current level outside the diagnosis scale", () => {
    const plan = planDiagnosisMixShadow(zone({ currentShadeCode: "UNKNOWN-SHADE" }), target());
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("CURRENT_LEVEL_UNKNOWN");
  });
  it("keeps target level 12 in assessment", () => {
    const plan = planDiagnosisMixShadow(zone(), target({ targetLevel: 12 }));
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("TARGET_LEVEL_12_REQUIRES_ASSESSMENT");
    expect(plan.candidates).toHaveLength(0);
  });
  it("enforces the existing three-level natural-lift limit", () => {
    const plan = planDiagnosisMixShadow(zone(), target({ targetLevel: 9 }));
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
  });
  it("is invariant to reversed shade-card order and zone input order by zone ID", () => {
    const roots = zone({ zoneId: "roots" });
    const ends = zone({ zoneId: "ends", currentShadeCode: "8/00",
      hairHistory: "PREVIOUSLY_LIGHTENED", porosity: "HIGH" });
    const baselineTarget = target({ maxComponents: 2 });
    const forward = [roots, ends].map((item) => planDiagnosisMixShadow(item, baselineTarget, cards));
    const reverse = [ends, roots].map((item) => planDiagnosisMixShadow(item, baselineTarget, [...cards].reverse()));
    const forwardById = new Map(forward.map((item) => [item.zoneId, item]));
    const reverseById = new Map(reverse.map((item) => [item.zoneId, item]));
    const zoneIds: readonly DiagnosisMixZoneInput["zoneId"][] = ["roots", "ends"];
    for (const id of zoneIds) {
      expect(reverseById.get(id)?.candidates).toEqual(forwardById.get(id)?.candidates);
      expect(reverseById.get(id)?.status).toBe(forwardById.get(id)?.status);
    }
  });
  it("locks numeric per-zone outputs across all four zone and shade-card orderings", () => {
    const roots = zone({
      zoneId: "roots",
      currentShadeCode: "5/00",
      hairHistory: "NATURAL",
      porosity: "NORMAL",
      hairCondition: "HEALTHY",
    });
    const ends = zone({
      zoneId: "ends",
      currentShadeCode: "6/00",
      hairHistory: "NATURAL",
      greyPercentage: 60,
      greyCoverageStrategy: "FULL_COVERAGE",
      porosity: "HIGH",
      hairCondition: "HEALTHY",
    });
    // This legacy exact-output ordering check is the explicit two-component baseline.
    const goal = target({ maxComponents: 2 });
    const inputs = [roots, ends];
    const variants = [
      { name: "base", zones: [...inputs], shadeCards: [...cards] },
      { name: "zones-reversed", zones: [...inputs].reverse(), shadeCards: [...cards] },
      { name: "cards-reversed", zones: [...inputs], shadeCards: [...cards].reverse() },
      { name: "zones-and-cards-reversed", zones: [...inputs].reverse(), shadeCards: [...cards].reverse() },
    ];
    const byVariant = variants.map(({ name, zones, shadeCards }) => ({
      name,
      plans: new Map(zones.map((item) => [
        item.zoneId,
        planDiagnosisMixShadow(item, goal, shadeCards),
      ])),
    }));
    const getPlan = (
      plans: ReadonlyMap<DiagnosisMixZoneInput["zoneId"], ReturnType<typeof planDiagnosisMixShadow>>,
      zoneId: DiagnosisMixZoneInput["zoneId"],
    ) => {
      const plan = plans.get(zoneId);
      if (plan === undefined) throw new Error(`Missing plan for zone ${zoneId}.`);
      return plan;
    };
    const expectedByZone = {
      roots: {
        status: "ready-shadow",
        reasonCode: null,
        movement: "lift",
        liftDelta: 2,
        components: [{ shadeCode: "6/11", grams: 15 }, { shadeCode: "8/27", grams: 15 }],
        totalGrams: 30,
        predictedLevel: 7,
        predictedReflection: {
          natural: 0, ash: 0.5, beige: 0.333333, gold: 0, copper: 0,
          red: 0, mahogany: 0, violet: 0.166667, brown: 0, olive: 0,
        },
        score: 0.235703,
        correctorSignal: {
          status: "UNKNOWN",
          reason: "UNDERLYING_PIGMENT_NOT_OBSERVED",
          doseGrams: null,
        },
        porositySignals: [],
        naturalComponentRequired: false,
        naturalComponentMinimumShare: 0,
      },
      ends: {
        status: "ready-shadow",
        reasonCode: null,
        movement: "lift",
        liftDelta: 1,
        components: [{ shadeCode: "7/00", grams: 15 }, { shadeCode: "7/11", grams: 15 }],
        totalGrams: 30,
        predictedLevel: 7,
        predictedReflection: {
          natural: 0.5, ash: 0.5, beige: 0, gold: 0, copper: 0,
          red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0,
        },
        score: 0.707107,
        correctorSignal: {
          status: "UNKNOWN",
          reason: "UNDERLYING_PIGMENT_NOT_OBSERVED",
          doseGrams: null,
        },
        porositySignals: ["HIGH_POROSITY_DIAGNOSED"],
        naturalComponentRequired: true,
        naturalComponentMinimumShare: 0.5,
      },
    };
    const assertZone = (
      zoneId: DiagnosisMixZoneInput["zoneId"],
      expected: typeof expectedByZone.roots | typeof expectedByZone.ends,
    ) => {
      for (const variant of byVariant) {
        const plan = getPlan(variant.plans, zoneId);
        expect(plan.status).toBe(expected.status);
        expect(plan.reasonCode).toBe(expected.reasonCode);
        expect(plan.movement).toBe(expected.movement);
        expect(plan.liftDelta).toBe(expected.liftDelta);
        expect(plan.solverConstraints.naturalComponentRequired).toBe(expected.naturalComponentRequired);
        expect(plan.solverConstraints.naturalComponentMinimumShare).toBe(expected.naturalComponentMinimumShare);
        const first = plan.candidates[0];
        if (first === undefined) throw new Error(`Expected a first candidate for ${zoneId} in ${variant.name}.`);
        expect(first.components).toEqual(expected.components);
        expect(first.components.reduce((sum, component) => sum + component.grams, 0)).toBe(expected.totalGrams);
        expect(first.predictedLevel).toBe(expected.predictedLevel);
        expect(first.predictedReflection.natural).toBeCloseTo(expected.predictedReflection.natural, 6);
        expect(first.predictedReflection.ash).toBeCloseTo(expected.predictedReflection.ash, 6);
        expect(first.predictedReflection.beige).toBeCloseTo(expected.predictedReflection.beige, 6);
        expect(first.predictedReflection.gold).toBeCloseTo(expected.predictedReflection.gold, 6);
        expect(first.predictedReflection.copper).toBeCloseTo(expected.predictedReflection.copper, 6);
        expect(first.predictedReflection.red).toBeCloseTo(expected.predictedReflection.red, 6);
        expect(first.predictedReflection.mahogany).toBeCloseTo(expected.predictedReflection.mahogany, 6);
        expect(first.predictedReflection.violet).toBeCloseTo(expected.predictedReflection.violet, 6);
        expect(first.predictedReflection.brown).toBeCloseTo(expected.predictedReflection.brown, 6);
        expect(first.predictedReflection.olive).toBeCloseTo(expected.predictedReflection.olive, 6);
        expect(first.score).toBeCloseTo(expected.score, 6);
        expect(plan.correctorSignal).toEqual(expected.correctorSignal);
        expect(plan.correctorSignal.doseGrams).toBeNull();
        expect(plan.porositySignals).toEqual(expected.porositySignals);
      }
    };
    assertZone("roots", expectedByZone.roots);
    assertZone("ends", expectedByZone.ends);
  }, 15_000);
  it("compares an exact same-level ash catalog target with the current formula path and reports gram deltas", () => {
    const compared = compareDiagnosisMixWithCurrentPath(
      zone({ currentShadeCode: "6/00" }),
      target({
        targetLevel: 6,
        reflection: { ash: 1 },
        reflectionIntensity: 1,
        legacyTargetReflection: "/1",
      }),
      cards,
    );
    expect(compared.currentFormulaPath.status).toBe("COMPARED");
    expect(compared.currentFormulaPath.components).toEqual([{ code: "6/1", grams: 30 }]);
    expect(compared.currentFormulaPath.mixingRatio).toBe("1:1");
    expect(compared.currentFormulaPath.oxidantVolume).toBe(10);
    expect(compared.currentFormulaPath.oxidantGrams).toBe(30);
    expect([compared.currentFormulaPath.processingTimeMin, compared.currentFormulaPath.processingTimeMax,
      compared.currentFormulaPath.processingCheckpointMinutes]).toEqual([20, 20, 15]);
    expect(compared.planner.candidates[0]?.components).toEqual([{ shadeCode: "6/1", grams: 30 }]);
    expect(compared.differences.differingShadeCodes).toEqual([]);
    expect(compared.differences.totalGramDifference).toBe(0);
  });
  it("explains why a legacy result is not numerically comparable when the planner has no candidate", () => {
    const compared = compareDiagnosisMixWithCurrentPath(
      zone({ hairHistory: "PREVIOUSLY_COLORED" }),
      target({ legacyTargetReflection: "/1" }),
      cards,
    );
    expect(compared.planner.candidates).toHaveLength(0);
    expect(compared.currentFormulaPath.status).toBe("COMPARED");
    expect(compared.currentFormulaPath.reason).toBe("PLANNER_HAS_NO_CANDIDATE");
    expect(compared.differences.totalGramDifference).toBeNull();
  });
  it("does not infer DYE when comparing a zone with missing serviceType", () => {
    const compared = compareDiagnosisMixWithCurrentPath(
      zone({ serviceType: undefined }),
      target({ legacyTargetReflection: "/1" }),
      cards,
    );
    expect(compared.currentFormulaPath.status).toBe("COMPARED");
    expect(compared.currentFormulaPath.resultStatus).toBe("BLOCKED - NO VALID DERIVATION");
    expect(compared.currentFormulaPath.components).toEqual([]);
  });
  it("compares against the current formula path only when its legacy reflection selector is explicit", () => {
    const notCompared = compareDiagnosisMixWithCurrentPath(zone(), target(), cards);
    expect(notCompared.currentFormulaPath.status).toBe("NOT_RUN");
    expect(notCompared.currentFormulaPath.reason).toBe("LEGACY_TARGET_REFLECTION_NOT_SUPPLIED");
    const compared = compareDiagnosisMixWithCurrentPath(zone(), target({ legacyTargetReflection: "/12" }), cards);
    expect(compared.currentFormulaPath.status).toBe("COMPARED");
    expect(compared.currentFormulaPath.resultStatus).toBe("NOT IN CATALOG");
    expect(compared.currentFormulaPath.components).toEqual([]);
    expect(compared.currentFormulaPath.oxidantVolume).toBeNull();
    expect(compared.currentFormulaPath.oxidantGrams).toBeNull();
  });
  it("locks the nine acceptance scenarios to their observed numeric outcomes", () => {
    const scenarios: Array<{ name: string; input: DiagnosisMixZoneInput; goal: DiagnosisMixTarget }> = [
      { name: "natural-5-to-7-ash-beige", input: zone(), goal: target() },
      { name: "previously-colored-5-to-7", input: zone({ hairHistory: "PREVIOUSLY_COLORED" }), goal: target() },
      { name: "lightened-9-to-8-beige", input: zone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }), goal: target({ targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 }) },
      { name: "grey-60-full-natural", input: zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }), goal: target({ targetLevel: 6, reflection: { natural: 1 }, reflectionIntensity: 1 }) },
      { name: "grey-without-strategy", input: zone({ greyPercentage: 60 }), goal: target() },
      { name: "same-level-warm-to-ash", input: zone({ currentShadeCode: "6/00", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" } }), goal: target({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 }) },
      { name: "high-porosity-damaged-ends-violet-ash", input: zone({ zoneId: "ends", currentShadeCode: "8/00", hairHistory: "PREVIOUSLY_LIGHTENED", porosity: "HIGH", hairCondition: "CLEARLY_DAMAGED" }), goal: target({ targetLevel: 8, reflection: { violet: 0.5, ash: 0.5 }, reflectionIntensity: 1.5 }) },
      { name: "target-level-12", input: zone(), goal: target({ targetLevel: 12 }) },
    ];
    const observed = scenarios.map(({ name, input, goal }) => {
      const plan = planDiagnosisMixShadow(input, { ...goal, maxComponents: 2 });
      const first = plan.candidates[0];
      return {
        name, currentLevel: plan.currentLevel, movement: plan.movement, liftDelta: plan.liftDelta,
        status: plan.status, reasonCode: plan.reasonCode, correctorSignal: plan.correctorSignal,
        porositySignals: plan.porositySignals, naturalComponentRequired: plan.solverConstraints.naturalComponentRequired,
        naturalComponentMinimumShare: plan.solverConstraints.naturalComponentMinimumShare,
        firstCandidate: first === undefined ? null : {
          components: first.components, predictedLevel: first.predictedLevel,
          predictedReflection: first.predictedReflection, score: first.score,
        },
      };
    });
    expect(observed).toEqual([
      {
        name: "natural-5-to-7-ash-beige", currentLevel: 5, movement: "lift", liftDelta: 2,
        status: "ready-shadow", reasonCode: null,
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0,
        firstCandidate: {
          components: [{ shadeCode: "6/11", grams: 15 }, { shadeCode: "8/27", grams: 15 }],
          predictedLevel: 7,
          predictedReflection: { natural: 0, ash: 0.5, beige: 0.333333, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0.166667, brown: 0, olive: 0 },
          score: 0.235703,
        },
      },
      {
        name: "previously-colored-5-to-7", currentLevel: 5, movement: "lift", liftDelta: 2,
        status: "assessment", reasonCode: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED",
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0, firstCandidate: null,
      },
      {
        name: "lightened-9-to-8-beige", currentLevel: 9, movement: "deposit", liftDelta: -1,
        status: "ready-shadow", reasonCode: null,
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0,
        firstCandidate: {
          components: [{ shadeCode: "8", grams: 2.5 }, { shadeCode: "8/27", grams: 27.5 }],
          predictedLevel: 8,
          predictedReflection: { natural: 0.083333, ash: 0, beige: 0.611111, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0.305556, brown: 0, olive: 0 },
          score: 0.959874,
        },
      },
      {
        name: "grey-60-full-natural", currentLevel: 6, movement: "same-level tone shift", liftDelta: 0,
        status: "ready-shadow", reasonCode: null,
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: true, naturalComponentMinimumShare: 0.5,
        firstCandidate: {
          components: [{ shadeCode: "6", grams: 30 }], predictedLevel: 6,
          predictedReflection: { natural: 1, ash: 0, beige: 0, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 },
          score: 0,
        },
      },
      {
        name: "grey-without-strategy", currentLevel: 5, movement: "lift", liftDelta: 2,
        status: "assessment", reasonCode: "GREY_STRATEGY_REQUIRED",
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0, firstCandidate: null,
      },
      {
        name: "same-level-warm-to-ash", currentLevel: 6, movement: "same-level tone shift", liftDelta: 0,
        status: "ready-shadow", reasonCode: null,
        correctorSignal: { status: "POTENTIAL_CONFLICT", reason: "OBSERVED_UNDERLYING_PIGMENT_CONFLICTS_WITH_TARGET_REFLECTION", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0,
        firstCandidate: {
          components: [{ shadeCode: "6/1", grams: 30 }], predictedLevel: 6,
          predictedReflection: { natural: 0, ash: 1, beige: 0, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0, brown: 0, olive: 0 },
          score: 0,
        },
      },
      {
        name: "high-porosity-damaged-ends-violet-ash", currentLevel: 8, movement: "same-level tone shift", liftDelta: 0,
        status: "ready-shadow", reasonCode: null,
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: ["HIGH_POROSITY_DIAGNOSED", "CLEARLY_DAMAGED_DIAGNOSED"],
        naturalComponentRequired: false, naturalComponentMinimumShare: 0,
        firstCandidate: {
          components: [{ shadeCode: "8/17", grams: 26 }, { shadeCode: "8/27", grams: 4 }],
          predictedLevel: 8,
          predictedReflection: { natural: 0, ash: 0.577778, beige: 0.088889, gold: 0, copper: 0, red: 0, mahogany: 0, violet: 0.333333, brown: 0, olive: 0 },
          score: 0.204276,
        },
      },
      {
        name: "target-level-12", currentLevel: 5, movement: "lift", liftDelta: 7,
        status: "assessment", reasonCode: "TARGET_LEVEL_12_REQUIRES_ASSESSMENT",
        correctorSignal: { status: "UNKNOWN", reason: "UNDERLYING_PIGMENT_NOT_OBSERVED", doseGrams: null },
        porositySignals: [], naturalComponentRequired: false, naturalComponentMinimumShare: 0, firstCandidate: null,
      },
    ]);
  });
});

describe("Diagnosis planner three-component score gate", () => {
  const scenarios = DIAGNOSIS_SCENARIOS;

  const expected: Record<string, {
    status: "ready-shadow" | "assessment";
    score2: number | null;
    count2: number | null;
    score3: number | null;
    count3: number | null;
    gain: number | null;
    reason: string;
    selectedLimit: 2 | 3 | null;
    selected: Array<{ shadeCode: string; grams: number }>;
  }> = {
    "natural-lift-plus-1": {
      status: "ready-shadow", score2: 0.375198, count2: 2, score3: 0.294628, count3: 3, gain: 0.080570,
      reason: "adopted_three_component", selectedLimit: 3,
      selected: [{ shadeCode: "4/81", grams: 2.5 }, { shadeCode: "5/11", grams: 10 }, { shadeCode: "8/27", grams: 7.5 }],
    },
    "natural-lift-plus-2": {
      status: "ready-shadow", score2: 0.235703, count2: 2, score3: 0.231840, count3: 3, gain: 0.003863,
      reason: "below_score_gain_threshold", selectedLimit: 2,
      selected: [{ shadeCode: "6/11", grams: 10 }, { shadeCode: "8/27", grams: 10 }],
    },
    "natural-lift-plus-3": {
      status: "ready-shadow", score2: 0.231840, count2: 2, score3: 0.194007, count3: 3, gain: 0.037833,
      reason: "adopted_three_component", selectedLimit: 3,
      selected: [{ shadeCode: "7/11", grams: 9 }, { shadeCode: "8/27", grams: 6.5 }, { shadeCode: "10/23", grams: 4.5 }],
    },
    "previously-colored-lift-blocked": {
      status: "assessment", score2: null, count2: null, score3: null, count3: null, gain: null,
      reason: "solver_not_called", selectedLimit: null, selected: [],
    },
    "previously-lightened-deposit-minus-1": {
      status: "ready-shadow", score2: 0.231840, count2: 2, score3: 0.194007, count3: 3, gain: 0.037833,
      reason: "adopted_three_component", selectedLimit: 3,
      selected: [{ shadeCode: "7/11", grams: 9 }, { shadeCode: "8/27", grams: 6.5 }, { shadeCode: "10/23", grams: 4.5 }],
    },
    "previously-lightened-deposit-minus-2": {
      status: "ready-shadow", score2: 0.235703, count2: 2, score3: 0.231840, count3: 3, gain: 0.003863,
      reason: "below_score_gain_threshold", selectedLimit: 2,
      selected: [{ shadeCode: "6/11", grams: 10 }, { shadeCode: "8/27", grams: 10 }],
    },
    "grey-30-full-coverage": {
      status: "ready-shadow", score2: 0.353553, count2: 2, score3: 0.353553, count3: 2, gain: 0,
      reason: "three_component_not_needed", selectedLimit: 2,
      selected: [{ shadeCode: "6", grams: 5 }, { shadeCode: "6/1", grams: 15 }],
    },
    "grey-60-full-coverage": {
      status: "ready-shadow", score2: 0.707107, count2: 2, score3: 0.707107, count3: 2, gain: 0,
      reason: "three_component_not_needed", selectedLimit: 2,
      selected: [{ shadeCode: "6", grams: 10 }, { shadeCode: "6/1", grams: 10 }],
    },
    "grey-90-full-coverage": {
      status: "ready-shadow", score2: 0.707107, count2: 2, score3: 0.707107, count3: 2, gain: 0,
      reason: "three_component_not_needed", selectedLimit: 2,
      selected: [{ shadeCode: "6", grams: 10 }, { shadeCode: "6/1", grams: 10 }],
    },
    "grey-without-strategy": {
      status: "assessment", score2: null, count2: null, score3: null, count3: null, gain: null,
      reason: "solver_not_called", selectedLimit: null, selected: [],
    },
    "same-level-warm-observation-to-ash": {
      status: "ready-shadow", score2: 0, count2: 1, score3: 0, count3: 1, gain: 0,
      reason: "three_component_not_needed", selectedLimit: 2,
      selected: [{ shadeCode: "6/1", grams: 20 }],
    },
    "high-porosity-damaged-lift-assessment": {
      status: "assessment", score2: null, count2: null, score3: null, count3: null, gain: null,
      reason: "solver_not_called", selectedLimit: null, selected: [],
    },
    "target-level-12-assessment": {
      status: "assessment", score2: null, count2: null, score3: null, count3: null, gain: null,
      reason: "solver_not_called", selectedLimit: null, selected: [],
    },
  };

  it("uses the 0.01 threshold, tolerance, and an actual three-component candidate", () => {
    expect(decideDiagnosisMixComponentLimit(0.02, 2, 0.010001, 3).decisionReason)
      .toBe("below_score_gain_threshold");
    expect(decideDiagnosisMixComponentLimit(0.02, 2, 0.01, 3).decisionReason)
      .toBe("adopted_three_component");
    expect(decideDiagnosisMixComponentLimit(0.02, 2, 0.01, 2).decisionReason)
      .toBe("three_component_not_needed");
  });

  it("matches all 13 benchmark Diagnosis cases, emits the trace JSON, and remains deterministic", () => {
    const rows = scenarios.map(({ id, zone: input, target: goal }) => {
      const start = performance.now();
      const plan = planDiagnosisMixShadow(input, goal, cards);
      const runtimeMs = Number((performance.now() - start).toFixed(3));
      const repeated = planDiagnosisMixShadow(input, goal, cards);
      expect(repeated).toEqual(plan);
      expect(plan.approvedForFormulaExecution).toBe(false);
      const gate = plan.threeComponentGate;
      expect(gate).toBeDefined();
      if (gate === undefined) throw new Error("Three-component gate trace is missing.");
      const expectedCase = expected[id];
      if (expectedCase === undefined) throw new Error(`Missing expected benchmark result for ${id}.`);
      expect(plan.status).toBe(expectedCase.status);
      expect(gate.threshold).toBe(0.01);
      expect(gate.limit2Score).toBe(expectedCase.score2);
      expect(gate.limit2ComponentCount).toBe(expectedCase.count2);
      expect(gate.limit3Score).toBe(expectedCase.score3);
      expect(gate.limit3ComponentCount).toBe(expectedCase.count3);
      if (expectedCase.gain === null) {
        expect(gate.scoreGain).toBeNull();
      } else {
        expect(gate.scoreGain).toBeCloseTo(expectedCase.gain, 6);
      }
      expect(gate.decisionReason).toBe(expectedCase.reason);
      expect(gate.selectedLimit).toBe(expectedCase.selectedLimit);
      const first = plan.candidates[0];
      expect(first?.components ?? []).toEqual(expectedCase.selected);
      if (plan.status === "assessment") {
        expect(plan.candidates).toHaveLength(0);
        expect(gate.decisionReason).toBe("solver_not_called");
        expect(gate.limit2Score).toBeNull();
        expect(gate.limit3Score).toBeNull();
        expect(gate.scoreGain).toBeNull();
      } else {
        const total = first?.components.reduce((sum, component) => sum + component.grams, 0) ?? 0;
        expect(total).toBe(goal.totalGrams);
        expect(first?.components.length).toBeLessThanOrEqual(expectedCase.selectedLimit ?? 0);
        if (expectedCase.selectedLimit === 3) expect(first?.components).toHaveLength(3);
        const naturalGrams = first?.components.reduce((sum, component) => {
          const reflection = cards.find((item) => item.code === component.shadeCode)?.reflection;
          const dedicatedNatural = reflection !== null && reflection !== undefined &&
            reflection.natural === 1 &&
            Object.entries(reflection).every(([axis, value]) => axis === "natural" || value === 0);
          return sum + (dedicatedNatural ? component.grams : 0);
        }, 0) ?? 0;
        expect(naturalGrams / goal.totalGrams + 0.000000001)
          .toBeGreaterThanOrEqual(plan.solverConstraints.naturalComponentMinimumShare);
      }
      return {
        id, status: plan.status === "assessment" ? "assessment" : "solver",
        score2: gate.limit2Score,
        count2: gate.limit2ComponentCount,
        score3: gate.limit3Score,
        count3: gate.limit3ComponentCount,
        gain: gate.scoreGain,
        reason: gate.decisionReason,
        selectedLimit: gate.selectedLimit,
        selectedCandidate: first?.components ?? [],
        runtimeMs,
      };
    });
    const assessmentCount = rows.filter((row) => row.status === "assessment").length;
    const solverCount = rows.filter((row) => row.status === "solver").length;
    const acceptedCount = rows.filter((row) => row.reason === "adopted_three_component").length;
    const rejectedCount = rows.filter((row) => row.reason === "below_score_gain_threshold").length;
    const otherLimit2Count = rows.filter((row) => row.status === "solver" &&
      row.selectedLimit === 2 && row.reason === "three_component_not_needed").length;
    const solverTimes = rows.filter((row) => row.status === "solver").map((row) => row.runtimeMs).sort((a, b) => a - b);
    const median = solverTimes.length % 2 === 0
      ? (solverTimes[solverTimes.length / 2 - 1]! + solverTimes[solverTimes.length / 2]!) / 2
      : solverTimes[Math.floor(solverTimes.length / 2)]!;
    const summary = {
      assessment: assessmentCount, solver: solverCount, acceptedThreeComponent: acceptedCount,
      gateRejected: rejectedCount, limit2ForOtherReasons: otherLimit2Count,
    };
    expect(summary).toEqual({
      assessment: 4, solver: 9, acceptedThreeComponent: 3, gateRejected: 2, limit2ForOtherReasons: 4,
    });
    console.log("PLANNER_THREE_COMPONENT_GATE_JSON=" + JSON.stringify({
      threshold: 0.01, cases: rows, summary,
      solverRuntimeMs: { count: solverTimes.length, median: Number(median.toFixed(3)), max: Number(Math.max(...solverTimes).toFixed(3)) },
      approvedForFormulaExecution: false,
    }));
  }, 30000);
});
