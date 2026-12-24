import { describe, expect, it } from "vitest";
import {
  decideDyeDeveloper,
  type DyeDeveloperDecisionInput,
} from "../../src/app/dye-developer-decision.js";

function input(overrides: Partial<DyeDeveloperDecisionInput> = {}): DyeDeveloperDecisionInput {
  return {
    serviceType: "DYE",
    hairHistory: "NATURAL",
    currentLevel: 5,
    targetLevel: 5,
    ash: 0,
    beige: 0,
    greyPercentage: 0,
    greyStrategy: null,
    stubbornGrey: false,
    hairTexture: "UNKNOWN",
    hairResistance: "UNKNOWN",
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    dyeGrams: 60,
    ...overrides,
  };
}

function expectSelected(
  result: ReturnType<typeof decideDyeDeveloper>,
  volume: number,
  timing: { min: number; max: number },
  check: number,
): void {
  expect(result.status).toBe("selected");
  expect(result.developerVolume).toBe(volume);
  expect(result.developerGrams).toBe(60);
  expect(result.developerRatio).toBe(1);
  expect(result.processingWindowMinutes).toEqual(timing);
  expect(result.checkAtMinutes).toBe(check);
  expect(result.approvedForFormulaExecution).toBe(false);
}

function expectClosed(result: ReturnType<typeof decideDyeDeveloper>): void {
  expect(result.status).not.toBe("selected");
  expect(result.developerVolume).toBeNull();
  expect(result.developerGrams).toBeNull();
  expect(result.developerRatio).toBeNull();
  expect(result.processingWindowMinutes).toBeNull();
  expect(result.checkAtMinutes).toBeNull();
  expect(result.approvedForFormulaExecution).toBe(false);
}

describe("pure DYE developer decision", () => {
  it.each([
    ["same level, no grey", {}, 10],
    ["same level, Full Coverage", { greyPercentage: 30, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["same level, non-stubborn Blending", { greyPercentage: 30, greyStrategy: "GREY_BLENDING" as const }, 10],
    ["same level, stubborn grey", { greyPercentage: 30, greyStrategy: "GREY_BLENDING" as const, stubbornGrey: true }, 20],
    ["same level, stubborn flag without grey", { stubbornGrey: true }, 10],
  ])("%s", (_label, overrides, volume) => {
    const result = decideDyeDeveloper(input(overrides));
    expectSelected(result, volume, volume === 10 ? { min: 20, max: 20 } : { min: 35, max: 40 }, volume === 10 ? 15 : 35);
  });

  it("uses entered dye grams at a 1:1 ratio", () => {
    const result = decideDyeDeveloper(input({ dyeGrams: 60 }));
    expect(result.developerGrams).toBe(60);
    expect(result.developerRatio).toBe(1);
  });

  it.each([
    ["+1 Unknown", {}, 10],
    ["+1 Full Coverage", { greyPercentage: 20, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["+1 Coarse", { hairTexture: "COARSE" as const }, 20],
    ["+1 Resistant", { hairResistance: "RESISTANT" as const }, 20],
    ["+1 stubborn without grey", { stubbornGrey: true }, 10],
  ])("%s", (_label, overrides, volume) => {
    const result = decideDyeDeveloper(input({ targetLevel: 6, ...overrides }));
    expectSelected(result, volume, volume === 10 ? { min: 20, max: 20 } : { min: 35, max: 40 }, volume === 10 ? 15 : 35);
  });

  it("+1.5 selects 20 Vol", () => {
    expectSelected(decideDyeDeveloper(input({ targetLevel: 6.5 })), 20, { min: 35, max: 40 }, 35);
  });

  it.each([
    ["+2 Unknown", {}, 20],
    ["+2 Coarse", { hairTexture: "COARSE" as const }, 30],
    ["+2 Resistant", { hairResistance: "RESISTANT" as const }, 30],
    ["+2 stubborn alone", { stubbornGrey: true }, 20],
  ])("%s", (_label, overrides, volume) => {
    const result = decideDyeDeveloper(input({ targetLevel: 7, ...overrides }));
    expectSelected(result, volume, volume === 30 ? { min: 40, max: 45 } : { min: 35, max: 40 }, volume === 30 ? 40 : 35);
  });

  const darkBase = {
    currentLevel: 5,
    targetLevel: 7,
    ash: 0.7,
    beige: 0.3,
  };
  it("applies protected Dark-base cool-blonde +2 with Unknown and no grey", () => {
    const result = decideDyeDeveloper(input(darkBase));
    expectSelected(result, 30, { min: 40, max: 45 }, 40);
    expect(result.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_EXCEPTION_30");
    expect(result.trace.join(" ")).toContain("Applied the narrowly defined Dark-base cool-blonde exception");
  });

  it.each([
    ["Fine", { hairTexture: "FINE" as const }, "FINE_TEXTURE"],
    ["High Porosity", { porosity: "HIGH" as const }, "HIGH_POROSITY"],
    ["Weak", { hairCondition: "WEAK" as const }, "WEAK_OR_DAMAGED_HAIR"],
    ["Clearly Damaged", { hairCondition: "CLEARLY_DAMAGED" as const }, "WEAK_OR_DAMAGED_HAIR"],
    ["Full Coverage grey", { greyPercentage: 25, greyStrategy: "FULL_COVERAGE" as const }, "FULL_COVERAGE_GREY"],
    ["stubborn grey", { greyPercentage: 25, greyStrategy: "GREY_BLENDING" as const, stubbornGrey: true }, "STUBBORN_GREY"],
  ])("suppresses Dark-base cool-blonde +2 for %s", (_label, overrides, suppression) => {
    const result = decideDyeDeveloper(input({ ...darkBase, ...overrides }));
    expectSelected(result, 20, { min: 35, max: 40 }, 35);
    expect(result.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_SUPPRESSED");
    expect(result.trace.join(" ")).toContain(suppression);
    expect(result.warningCodes).toContain("UNDERLIFT_OR_WARMTH_POSSIBLE");
  });

  it("allows Dark-base cool-blonde with healthy, non-stubborn Grey Blending", () => {
    const result = decideDyeDeveloper(input({ ...darkBase, greyPercentage: 25, greyStrategy: "GREY_BLENDING" }));
    expectSelected(result, 30, { min: 40, max: 45 }, 40);
    expect(result.warningCodes).toContain("COVERAGE_MAY_BE_REDUCED");
  });

  it.each([
    ["ash equals beige", 0.4, 0.4],
    ["ash below beige", 0.2, 0.4],
  ])("%s does not activate cool-blonde exception", (_label, ash, beige) => {
    const result = decideDyeDeveloper(input({ ...darkBase, ash, beige }));
    expectSelected(result, 20, { min: 35, max: 40 }, 35);
  });

  it("Coarse or Resistant still selects 30 when ash is not greater than beige", () => {
    expectSelected(decideDyeDeveloper(input({ ...darkBase, ash: 0.2, beige: 0.4, hairTexture: "COARSE" })), 30, { min: 40, max: 45 }, 40);
    expectSelected(decideDyeDeveloper(input({ ...darkBase, ash: 0.2, beige: 0.4, hairResistance: "RESISTANT" })), 30, { min: 40, max: 45 }, 40);
  });

  it("does not apply cool-blonde exception to 4→6 or 6→8, including grey", () => {
    expectSelected(decideDyeDeveloper(input({ currentLevel: 4, targetLevel: 6, ash: 0.8, beige: 0.2, greyPercentage: 30, greyStrategy: "GREY_BLENDING" })), 20, { min: 35, max: 40 }, 35);
    expectSelected(decideDyeDeveloper(input({ currentLevel: 6, targetLevel: 8, ash: 0.8, beige: 0.2, greyPercentage: 30, greyStrategy: "GREY_BLENDING" })), 20, { min: 35, max: 40 }, 35);
  });

  it.each([2.5, 3])("+%s selects 30 Vol and its checkpoint", (delta) => {
    const result = decideDyeDeveloper(input({ targetLevel: 5 + delta }));
    expectSelected(result, 30, { min: 40, max: 45 }, 40);
  });

  it("+3 with Weak selects 30 and recommends strand test", () => {
    const result = decideDyeDeveloper(input({ targetLevel: 8, hairCondition: "WEAK" }));
    expectSelected(result, 30, { min: 40, max: 45 }, 40);
    expect(result.warningCodes).toContain("STRAND_TEST_RECOMMENDED");
  });

  it("+3 with Clearly Damaged requires assessment", () => {
    const result = decideDyeDeveloper(input({ targetLevel: 8, hairCondition: "CLEARLY_DAMAGED" }));
    expectClosed(result);
    expect(result.reasonCodes).toContain("HAIR_CONDITION_ASSESSMENT_REQUIRED");
  });

  it("+3 with High Porosity recommends strand test", () => {
    const result = decideDyeDeveloper(input({ targetLevel: 8, porosity: "HIGH" }));
    expect(result.warningCodes).toContain("STRAND_TEST_RECOMMENDED");
  });

  it("+3.5 is blocked without 40 Vol", () => {
    const result = decideDyeDeveloper(input({ targetLevel: 8.5 }));
    expectClosed(result);
    expect(result.reasonCodes).toContain("LIFT_ABOVE_THREE_REQUIRES_SEPARATE_SERVICE");
  });

  it.each(["PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"] as const)("blocks lift on %s hair", (hairHistory) => {
    const result = decideDyeDeveloper(input({ hairHistory, targetLevel: 6 }));
    expectClosed(result);
    expect(result.reasonCodes).toContain("PREVIOUS_COLOR_CANNOT_BE_LIFTED");
  });

  it("blocks positive grey without strategy", () => {
    const result = decideDyeDeveloper(input({ greyPercentage: 20, greyStrategy: null }));
    expectClosed(result);
    expect(result.reasonCodes).toContain("GREY_STRATEGY_REQUIRED");
  });

  it("assesses darkening by more than two levels for repigmentation", () => {
    const result = decideDyeDeveloper(input({ currentLevel: 8, targetLevel: 5 }));
    expectClosed(result);
    expect(result.status).toBe("assessment");
    expect(result.reasonCodes).toContain("REPIGMENTATION_REQUIRED");
  });

  it("blocks non-DYE services", () => {
    const result = decideDyeDeveloper(input({ serviceType: "TONER" }));
    expectClosed(result);
    expect(result.reasonCodes).toContain(["UN", "SUPPORTED_SERVICE"].join(""));
  });

  it.each([
    ["zero grams", { dyeGrams: 0 }],
    ["negative grams", { dyeGrams: -1 }],
    ["negative grey", { greyPercentage: -1 }],
    ["grey above 100", { greyPercentage: 101 }],
    ["non-finite level", { currentLevel: Number.NaN }],
  ])("blocks invalid input: %s", (_label, overrides) => {
    const result = decideDyeDeveloper(input(overrides));
    expectClosed(result);
    expect(result.reasonCodes).toContain("INVALID_INPUT");
  });

  it("rejects invalid runtime enum values", () => {
    const result = decideDyeDeveloper(input({ hairTexture: "UNKNOWN_VALUE" as DyeDeveloperDecisionInput["hairTexture"] }));
    expectClosed(result);
    expect(result.reasonCodes).toContain("INVALID_INPUT");
  });

  it("keeps the execution approval gate closed on selected decisions", () => {
    expect(decideDyeDeveloper(input()).approvedForFormulaExecution).toBe(false);
  });
});
