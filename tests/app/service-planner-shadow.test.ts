import { describe, expect, it } from "vitest";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "../../src/app/diagnosis-mix-planner-shadow.js";
import { planServiceShadow, type ServicePattern } from "../../src/app/service-planner-shadow.js";
import type { HairDiagnosisSnapshot } from "../../src/app/inference-evidence-contracts.js";
import type { TargetProfile } from "../../src/app/target-profile-candidate-ranking.js";

const cards = buildNumericShadeCards();
function mixZone(overrides: Partial<DiagnosisMixZoneInput> = {}): DiagnosisMixZoneInput {
  return {
    zoneId: "roots",
    serviceType: "DYE",
    currentShadeCode: "5/00",
    hairHistory: "NATURAL",
    greyPercentage: 0,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    ...overrides,
  };
}
function mixTarget(overrides: Partial<DiagnosisMixTarget> = {}): DiagnosisMixTarget {
  return {
    targetLevel: 7,
    reflection: { ash: 0.5, beige: 0.5 },
    reflectionIntensity: 1.5,
    totalGrams: 30,
    ...overrides,
  };
}
const target: TargetProfile = {
  zoneId: "global",
  targetLevel: 7,
  primaryReflection: 1,
  saturation: "medium",
  source: "EMPLOYEE_CONFIRMED",
};
const evidence = [{
  sourceKind: "INTERNAL_CALIBRATION" as const,
  status: "PROVISIONAL" as const,
  version: "test",
  confidence: 0.8,
}];
function diagnosis(overrides: Partial<HairDiagnosisSnapshot> = {}): HairDiagnosisSnapshot {
  return {
    zoneId: "roots",
    currentLevel: 5,
    greyPercentage: 0,
    dyeHistory: "NATURAL",
    previousLightening: false,
    porosity: "NORMAL",
    damage: "HEALTHY",
    confidence: 0.9,
    unprovidedFields: [],
    evidence,
    ...overrides,
  };
}
function service(pattern: ServicePattern, rows: HairDiagnosisSnapshot[], targetOverride: Partial<TargetProfile> = {}) {
  return planServiceShadow({ ...target, ...targetOverride }, rows, pattern);
}

describe("V0.4.7 diagnosis movement characterization", () => {
  it("preserves deposit classification and the existing Shadow candidate contract", () => {
    const plan = planDiagnosisMixShadow(
      mixZone({ currentShadeCode: "9/00", hairHistory: "PREVIOUSLY_LIGHTENED" }),
      mixTarget({ targetLevel: 8, reflection: { beige: 1 }, reflectionIntensity: 1, maxComponents: 2 }),
      cards,
    );
    expect(plan).toMatchObject({
      currentLevel: 9,
      movement: "deposit",
      liftDelta: -1,
      status: "ready-shadow",
      reasonCode: null,
      approvedForFormulaExecution: false,
    });
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "8", grams: 2.5 },
      { shadeCode: "8/27", grams: 27.5 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.959874);
  });

  it("preserves same-level tone-shift movement", () => {
    const plan = planDiagnosisMixShadow(mixZone(), mixTarget({ targetLevel: 5 }), cards);
    expect(plan.movement).toBe("same-level tone shift");
    expect(plan.liftDelta).toBe(0);
    expect(plan.status).toBe("ready-shadow");
    expect(plan.reasonCode).toBeNull();
  });

  it("preserves natural lift movement and exact first candidate output", () => {
    const plan = planDiagnosisMixShadow(mixZone(), mixTarget(), cards);
    expect(plan).toMatchObject({
      currentLevel: 5,
      movement: "lift",
      liftDelta: 2,
      status: "ready-shadow",
      reasonCode: null,
    });
    expect(plan.candidates[0]?.components).toEqual([
      { shadeCode: "6/11", grams: 15 },
      { shadeCode: "8/27", grams: 15 },
    ]);
    expect(plan.candidates[0]?.score).toBe(0.235703);
  });

  it("preserves the grey and non-normal porosity interaction barrier", () => {
    const plan = planDiagnosisMixShadow(
      mixZone({
        greyPercentage: 25,
        greyCoverageStrategy: "FULL_COVERAGE",
        porosity: "HIGH",
      }),
      mixTarget({ targetLevel: 6, reflection: { copper: 1 } }),
      cards,
    );
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe("GREY_POROSITY_INTERACTION_UNDEFINED");
    expect(plan.candidates).toHaveLength(0);
  });

  it.each([
    ["PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED", { hairHistory: "PREVIOUSLY_COLORED" as const }, 7],
    ["NATURAL_LIFT_EXCEEDS_THREE_LEVELS", {}, 9],
    ["HAIR_CONDITION_REQUIRES_ASSESSMENT", { hairCondition: "CLEARLY_DAMAGED" as const }, 7],
    ["POROSITY_UNKNOWN", { porosity: "UNKNOWN" as const }, 7],
    ["GREY_STRATEGY_REQUIRED", { greyPercentage: 60 }, 7],
  ] as const)("preserves ordered assessment reason %s", (reasonCode, zoneOverrides, targetLevel) => {
    const plan = planDiagnosisMixShadow(mixZone(zoneOverrides), mixTarget({ targetLevel }), cards);
    expect(plan.status).toBe("assessment");
    expect(plan.reasonCode).toBe(reasonCode);
    expect(plan.candidates).toHaveLength(0);
  });
});

describe("V0.4.7 service planner Shadow", () => {
  it("maps a darker target to deposit only", () => {
    const result = service("GLOBAL", [diagnosis({ currentLevel: 7 })], { targetLevel: 5 });
    expect(result.zones[0]?.action).toBe("DEPOSIT_ONLY");
    expect(result.zones[0]?.serviceKind).toBe("DEPOSIT_ONLY");
  });

  it("maps natural one-to-two level lift to lift and deposit", () => {
    const result = service("GLOBAL", [diagnosis()]);
    expect(result.zones[0]?.action).toBe("LIFT_AND_DEPOSIT");
  });

  it("maps a large lift to lighten and tone with disputed AWR-018 evidence", () => {
    const result = service("GLOBAL", [diagnosis()], { targetLevel: 9 });
    expect(result.zones[0]?.action).toBe("LIGHTEN_AND_TONE");
    expect(result.zones[0]?.evidence.some((item) =>
      item.status === "DISPUTED" && item.assumptions?.includes("AWR_018_AND_DARK_BASE_COOL_BLONDE_EXCEPTION"),
    )).toBe(true);
    expect(result.zones[0]?.developerVol).toBeNull();
  });

  it("routes a dark previous dye lift to corrective consultation", () => {
    const result = service("GLOBAL", [diagnosis({ dyeHistory: "PREVIOUSLY_COLORED" })], { targetLevel: 9 });
    expect(result.zones[0]?.action).toBe("CORRECTIVE_CONSULTATION");
    expect(result.requiredConsultation).toBe(true);
  });

  it("uses strand test for damaged hair with a lift", () => {
    const result = service("GLOBAL", [diagnosis({ damage: "CLEARLY_DAMAGED" })], { targetLevel: 9 });
    expect(result.zones[0]?.action).toBe("STRAND_TEST_FIRST");
    expect(result.zones[0]?.requiredConsultation).toBe(true);
  });

  it("keeps reflection-only change on previously lightened hair as tone only and disputed", () => {
    const result = service("GLOBAL", [diagnosis({
      currentLevel: 7,
      dyeHistory: "PREVIOUSLY_LIGHTENED",
      previousLightening: true,
    })], { targetLevel: 7 });
    expect(result.zones[0]?.action).toBe("TONE_ONLY");
    expect(result.zones[0]?.developerVol).toBeNull();
    expect(result.zones[0]?.evidence.some((item) =>
      item.status === "DISPUTED" && item.assumptions?.includes("10_VOL_MULTI_STEP_SERVICE_POLICY"),
    )).toBe(true);
  });

  it("flags high grey coverage risk without deciding a Natural ratio", () => {
    const result = service("GLOBAL", [diagnosis({ greyPercentage: 80 })]);
    expect(result.zones[0]?.blockers).toContain("GREY_STRATEGY_REQUIRED");
    expect(result.zones[0]?.requiredConsultation).toBe(true);
    expect(result.zones[0]?.evidence.some((item) => item.status === "DISPUTED")).toBe(true);
  });

  it("builds independent Balayage roles for roots, middle, ends and face frame", () => {
    const result = service("BALAYAGE", [
      diagnosis({ zoneId: "roots", currentLevel: 8 }),
      diagnosis({ zoneId: "mid-lengths", currentLevel: 6 }),
      diagnosis({ zoneId: "ends", currentLevel: 5 }),
      diagnosis({ zoneId: "face-frame", currentLevel: 5 }),
    ]);
    expect(result.zones.map((zone) => zone.role)).toEqual([
      "ROOT_DEPTH", "MID_BLEND", "END_LIGHTNESS", "FACE_FRAME",
    ]);
    expect(result.zones.map((zone) => zone.action)).toEqual([
      "DEPOSIT_ONLY", "LIFT_AND_DEPOSIT", "LIFT_AND_DEPOSIT", "LIFT_AND_DEPOSIT",
    ]);
  });

  it("maps Root Melt roots to depth and requested lowlight panels to lowlight", () => {
    const rootMelt = service("ROOT_MELT", [diagnosis({ zoneId: "roots", currentLevel: 7 })], { targetLevel: 5 });
    expect(rootMelt.zones[0]?.action).toBe("DEEPEN_ROOT");
    expect(rootMelt.zones[0]?.role).toBe("ROOT_DEPTH");
    const lowlight = service("LOWLIGHT", [diagnosis({ zoneId: "mid-lengths", currentLevel: 7 })], { targetLevel: 5 });
    expect(lowlight.zones[0]?.action).toBe("LOWLIGHT");
    expect(lowlight.zones[0]?.role).toBe("LOWLIGHT_PANEL");
  });

  it("lowers confidence when history or porosity is unprovided", () => {
    const known = service("GLOBAL", [diagnosis()]).zones[0];
    const incomplete = service("GLOBAL", [diagnosis({
      dyeHistory: "",
      porosity: null,
      unprovidedFields: ["hairHistory", "porosity"],
      confidence: 0.9,
    })]).zones[0];
    expect(known).toBeDefined();
    expect(incomplete).toBeDefined();
    expect(incomplete?.confidence).toBeLessThan(known?.confidence ?? 1);
    expect(incomplete?.requiredConsultation).toBe(true);
  });

  it("keeps all execution and Developer fields closed", () => {
    const result = service("GLOBAL", [diagnosis()]);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.zones[0]?.developerVol).toBeNull();
  });
});
