import { describe, expect, it } from "vitest";
import { buildNumericShadeCards, type NumericShadeCard } from "../../src/domain/formula/numeric-mix-solver.js";
import {
  compareDiagnosisMixWithCurrentPath,
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "../../src/app/diagnosis-mix-planner-shadow.js";

const cards = buildNumericShadeCards();
function zone(overrides: Partial<DiagnosisMixZoneInput> = {}): DiagnosisMixZoneInput {
  return {
    zoneId: "roots", currentShadeCode: "5/00",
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
      target({ targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 }),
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
      target({ targetLevel: 8, reflection: { violet: 0.5, ash: 0.5 }, reflectionIntensity: 1.5 }),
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
    const forward = [roots, ends].map((item) => planDiagnosisMixShadow(item, target(), cards));
    const reverse = [ends, roots].map((item) => planDiagnosisMixShadow(item, target(), [...cards].reverse()));
    const forwardById = new Map(forward.map((item) => [item.zoneId, item]));
    const reverseById = new Map(reverse.map((item) => [item.zoneId, item]));
    const zoneIds: readonly DiagnosisMixZoneInput["zoneId"][] = ["roots", "ends"];
    for (const id of zoneIds) {
      expect(reverseById.get(id)?.candidates).toEqual(forwardById.get(id)?.candidates);
      expect(reverseById.get(id)?.status).toBe(forwardById.get(id)?.status);
    }
  });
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
  it("compares against the current formula path only when its legacy reflection selector is explicit", () => {
    const notCompared = compareDiagnosisMixWithCurrentPath(zone(), target(), cards);
    expect(notCompared.currentFormulaPath.status).toBe("NOT_RUN");
    expect(notCompared.currentFormulaPath.reason).toBe("LEGACY_TARGET_REFLECTION_NOT_SUPPLIED");
    const compared = compareDiagnosisMixWithCurrentPath(zone(), target({ legacyTargetReflection: "/12" }), cards);
    expect(compared.currentFormulaPath.status).toBe("COMPARED");
    expect(compared.currentFormulaPath.resultStatus).toBe("NOT IN CATALOG");
  });
  it("emits the nine acceptance scenarios as a deterministic numeric trace", () => {
    const scenarios = [
      ["natural-5-to-7-ash-beige", zone(), target()],
      ["previously-colored-5-to-7", zone({ hairHistory: "PREVIOUSLY_COLORED" }), target()],
      ["lightened-9-to-8-beige", zone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }), target({ targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1 })],
      ["grey-60-full-natural", zone({ currentShadeCode: "6/00", greyPercentage: 60, greyCoverageStrategy: "FULL_COVERAGE" }), target({ targetLevel: 6, reflection: { natural: 1 }, reflectionIntensity: 1 })],
      ["grey-without-strategy", zone({ greyPercentage: 60 }), target()],
      ["same-level-warm-to-ash", zone({ currentShadeCode: "6/00", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" } }), target({ targetLevel: 6, reflection: { ash: 1 }, reflectionIntensity: 1 })],
      ["high-porosity-damaged-ends-violet-ash", zone({ zoneId: "ends", currentShadeCode: "8/00", hairHistory: "PREVIOUSLY_LIGHTENED", porosity: "HIGH", hairCondition: "CLEARLY_DAMAGED" }), target({ targetLevel: 8, reflection: { violet: 0.5, ash: 0.5 }, reflectionIntensity: 1.5 })],
      ["target-level-12", zone(), target({ targetLevel: 12 })],
    ] as const;
    const trace = scenarios.map(([name, input, goal]) => {
      const plan = planDiagnosisMixShadow(input, goal);
      const first = plan.candidates[0];
      return {
        name, currentLevel: plan.currentLevel, hairHistory: input.hairHistory,
        greyPercentage: input.greyPercentage, greyCoverageStrategy: input.greyCoverageStrategy ?? null,
        porosity: input.porosity, hairCondition: input.hairCondition ?? null,
        targetLevel: goal.targetLevel, targetReflection: goal.reflection, totalGrams: goal.totalGrams,
        movement: plan.movement, liftDelta: plan.liftDelta, status: plan.status, reasonCode: plan.reasonCode,
        underlyingPigment: plan.underlyingPigment, correctorSignal: plan.correctorSignal,
        porositySignals: plan.porositySignals, solverConstraints: plan.solverConstraints,
        firstCandidate: first ?? null,
      };
    });
    const reverse = [zone({ zoneId: "ends", currentShadeCode: "8/00", hairHistory: "PREVIOUSLY_LIGHTENED", porosity: "HIGH" }), zone({ zoneId: "roots" })]
      .map((input) => planDiagnosisMixShadow(input, target(), [...cards].reverse()))
      .map((plan) => ({ zoneId: plan.zoneId, status: plan.status, firstCandidate: plan.candidates[0] ?? null }));
    console.info("DIAGNOSIS_MIX_GOLDEN_TRACE_BEGIN", JSON.stringify([...trace, { name: "reversed-zone-and-card-order", reverse }]), "DIAGNOSIS_MIX_GOLDEN_TRACE_END");
    expect(trace).toHaveLength(8);
    expect(reverse).toHaveLength(2);
  });
});
