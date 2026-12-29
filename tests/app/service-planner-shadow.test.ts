import { describe, expect, it } from "vitest";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";
import {
  planDiagnosisMixShadow,
  type DiagnosisMixTarget,
  type DiagnosisMixZoneInput,
} from "../../src/app/diagnosis-mix-planner-shadow.js";
import { planServiceForZoneTargetsShadow, planServiceShadow, type GreyCoverageStrategy, type ServicePattern } from "../../src/app/service-planner-shadow.js";
import { generateFormulaCandidatesShadow, type GreyCoverageStrategy as GeneratorGreyCoverageStrategy } from "../../src/app/formula-candidate-generator-shadow.js";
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

function zoneTarget(zoneId: TargetProfile["zoneId"], targetLevel: number): TargetProfile {
  return { ...target, zoneId, targetLevel, primaryReflection: 4 };
}
function zoneDiagnosis(zoneId: HairDiagnosisSnapshot["zoneId"], overrides: Partial<HairDiagnosisSnapshot> = {}): HairDiagnosisSnapshot {
  return diagnosis({ zoneId, ...overrides });
}
function generatedFor(
  targetProfile: TargetProfile,
  hair: HairDiagnosisSnapshot,
  serviceDecision: ReturnType<typeof planServiceForZoneTargetsShadow>["zones"][number] | undefined,
  greyStrategy?: GreyCoverageStrategy,
) {
  if (serviceDecision === undefined) throw new Error("SERVICE_DECISION_ABSENT_IN_TEST");
  return generateFormulaCandidatesShadow({
    targetProfile, diagnosis: hair, serviceDecision,
    ...(greyStrategy === undefined ? {} : { greyStrategy }),
  });
}

describe("V0.4.7 independent per-zone targets and grey strategy", () => {
  it("classifies each zone only against its own target and keeps canonical order", () => {
    const result = planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("ends", 5), diagnosis: zoneDiagnosis("ends", { currentLevel: 8 }) },
      { targetProfile: zoneTarget("roots", 6), diagnosis: zoneDiagnosis("roots", { currentLevel: 5 }) },
    ], "BALAYAGE");
    expect(result.zones.map((zone) => zone.zoneId)).toEqual(["roots", "ends"]);
    expect(result.zones.map((zone) => zone.action)).toEqual(["LIFT_AND_DEPOSIT", "DEPOSIT_ONLY"]);
    expect(result.roleSequence).toEqual(["ROOT_DEPTH", "END_LIGHTNESS"]);
  });

  it("classifies Root Melt roots at their own darker target while independently classifying ends", () => {
    const result = planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("ends", 7), diagnosis: zoneDiagnosis("ends", { currentLevel: 5 }) },
      { targetProfile: zoneTarget("roots", 5), diagnosis: zoneDiagnosis("roots", { currentLevel: 7 }) },
    ], "ROOT_MELT");
    expect(result.zones.map((zone) => zone.action)).toEqual(["DEEPEN_ROOT", "LIFT_AND_DEPOSIT"]);
    expect(result.zones.map((zone) => zone.role)).toEqual(["ROOT_DEPTH", "END_LIGHTNESS"]);
  });

  it("keeps the complete Balayage role sequence with four distinct targets", () => {
    const result = planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("face-frame", 6), diagnosis: zoneDiagnosis("face-frame", { currentLevel: 5 }) },
      { targetProfile: zoneTarget("ends", 8), diagnosis: zoneDiagnosis("ends", { currentLevel: 5 }) },
      { targetProfile: zoneTarget("mid-lengths", 7), diagnosis: zoneDiagnosis("mid-lengths", { currentLevel: 6 }) },
      { targetProfile: zoneTarget("roots", 5), diagnosis: zoneDiagnosis("roots", { currentLevel: 7 }) },
    ], "BALAYAGE");
    expect(result.zones.map((zone) => zone.role)).toEqual([
      "ROOT_DEPTH", "MID_BLEND", "END_LIGHTNESS", "FACE_FRAME",
    ]);
    expect(result.roleSequence).toEqual(["ROOT_DEPTH", "MID_BLEND", "END_LIGHTNESS", "FACE_FRAME"]);
    expect(result.zones.map((zone) => zone.action)).toEqual([
      "DEPOSIT_ONLY", "LIFT_AND_DEPOSIT", "LIGHTEN_AND_TONE", "LIFT_AND_DEPOSIT",
    ]);
  });

  it("retains the shared-target legacy entry point and the generator type re-export", () => {
    const legacy = planServiceShadow(target, [diagnosis({ zoneId: "roots" }), diagnosis({ zoneId: "ends" })], "GLOBAL");
    expect(legacy.zones.map((zone) => zone.zoneId)).toEqual(["roots", "ends"]);
    expect(legacy.zones.every((zone) => zone.action === "LIFT_AND_DEPOSIT")).toBe(true);
    const compatible: GeneratorGreyCoverageStrategy = "FULL_COVERAGE";
    expect(compatible).toBe("FULL_COVERAGE");
  });

  it("rejects mismatched zone IDs, duplicate zones and empty input explicitly", () => {
    expect(() => planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("roots", 7), diagnosis: zoneDiagnosis("ends") },
    ], "GLOBAL")).toThrow("ZONE_ID_MISMATCH");
    expect(() => planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("roots", 7), diagnosis: zoneDiagnosis("roots") },
      { targetProfile: zoneTarget("roots", 6), diagnosis: zoneDiagnosis("roots") },
    ], "GLOBAL")).toThrow("DUPLICATE_ZONE");
    expect(() => planServiceForZoneTargetsShadow([], "GLOBAL")).toThrow("EMPTY_ZONE_INPUTS");
  });

  it("accepts a single supplied zone without fabricating other zones", () => {
    const result = planServiceForZoneTargetsShadow([
      { targetProfile: zoneTarget("roots", 5), diagnosis: zoneDiagnosis("roots", { currentLevel: 7 }) },
    ], "ROOT_MELT");
    expect(result.zones).toHaveLength(1);
    expect(result.zones[0]?.action).toBe("DEEPEN_ROOT");
  });

  it("keeps the high-grey unspecified-strategy blocker and lets the generator block with zero candidates", () => {
    const profile = zoneTarget("roots", 7);
    const hair = zoneDiagnosis("roots", { greyPercentage: 80 });
    const plan = planServiceForZoneTargetsShadow([{ targetProfile: profile, diagnosis: hair }], "GLOBAL");
    const generated = generatedFor(profile, hair, plan.zones[0]);
    expect(plan.zones[0]?.blockers).toContain("GREY_STRATEGY_REQUIRED");
    expect(plan.zones[0]?.requiredConsultation).toBe(true);
    expect(generated.status).toBe("BLOCKED");
    expect(generated.candidates).toHaveLength(0);
  });

  it("allows explicit FULL_COVERAGE through to an incomplete conditional Natural family", () => {
    const profile = zoneTarget("roots", 7);
    const hair = zoneDiagnosis("roots", { greyPercentage: 80 });
    const plan = planServiceForZoneTargetsShadow([{
      targetProfile: profile, diagnosis: hair, greyStrategy: "FULL_COVERAGE",
    }], "GLOBAL");
    const generated = generatedFor(profile, hair, plan.zones[0], "FULL_COVERAGE");
    expect(plan.zones[0]?.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(plan.zones[0]?.requiredConsultation).toBe(false);
    expect(generated.status).toBe("GENERATED_INCOMPLETE_FAMILY");
    expect(generated.candidates.length).toBeGreaterThan(0);
    expect(generated.candidates.every((candidate) =>
      candidate.unresolvedComponents.some((component) =>
        component.role === "NATURAL" && component.ratio === null &&
        component.reason === "NATURAL_RATIO_DISPUTED",
      ),
    )).toBe(true);
  });

  it("preserves non-grey consultation blockers with explicit FULL_COVERAGE", () => {
    const profile = zoneTarget("roots", 7);
    const hair = zoneDiagnosis("roots", { greyPercentage: 80, damage: "CLEARLY_DAMAGED" });
    const plan = planServiceForZoneTargetsShadow([{
      targetProfile: profile, diagnosis: hair, greyStrategy: "FULL_COVERAGE",
    }], "GLOBAL");
    const generated = generatedFor(profile, hair, plan.zones[0], "FULL_COVERAGE");
    expect(plan.zones[0]?.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(plan.zones[0]?.blockers).toContain("HAIR_CONDITION_REQUIRES_ASSESSMENT");
    expect(plan.zones[0]?.requiredConsultation).toBe(true);
    expect(generated.status).toBe("CONSULTATION_REQUIRED");
    expect(generated.candidates).toHaveLength(0);
  });

  it("does not create a grey blocker when a strategy is supplied for low or absent grey", () => {
    const profile = zoneTarget("roots", 7);
    const lowHair = zoneDiagnosis("roots", { greyPercentage: 20 });
    const low = planServiceForZoneTargetsShadow([{
      targetProfile: profile, diagnosis: lowHair, greyStrategy: "FULL_COVERAGE",
    }], "GLOBAL");
    expect(low.zones[0]?.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(low.zones[0]?.requiredConsultation).toBe(false);
    expect(low.zones[0]?.action).toBe("LIFT_AND_DEPOSIT");
    const zero = planServiceForZoneTargetsShadow([{
      targetProfile: profile, diagnosis: zoneDiagnosis("roots", { greyPercentage: 0 }),
      greyStrategy: "GREY_BLENDING",
    }], "GLOBAL");
    expect(zero.zones[0]?.blockers).not.toContain("GREY_STRATEGY_REQUIRED");
    expect(zero.zones[0]?.requiredConsultation).toBe(false);
  });

  it("keeps the legacy shared-target high-grey behavior unchanged without a strategy", () => {
    const legacy = planServiceShadow(target, [diagnosis({ greyPercentage: 80 })], "GLOBAL");
    expect(legacy.zones[0]?.action).toBe("CORRECTIVE_CONSULTATION");
    expect(legacy.zones[0]?.blockers).toContain("GREY_STRATEGY_REQUIRED");
    expect(legacy.zones[0]?.requiredConsultation).toBe(true);
  });
});
