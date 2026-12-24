import { describe, expect, it } from "vitest";
import { decideShadowDyeDeveloper } from "../../src/app/shadow-dye-developer-decision.js";
import type { ShadowDyeDeveloperInput } from "../../src/app/shadow-dye-developer-decision.js";

function input(overrides: Partial<ShadowDyeDeveloperInput> = {}): ShadowDyeDeveloperInput {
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
    hairTexture: "unknown",
    hairResistance: "unknown",
    porosity: "UNKNOWN",
    hairCondition: "UNKNOWN",
    dyeGrams: 60,
    ...overrides,
  };
}

describe("Shadow DYE developer adapter", () => {
  it("maps same-level no-grey DYE to 10 Vol, 20 minutes and a 15-minute check", () => {
    const result = decideShadowDyeDeveloper(input());
    expect(result.status).toBe("selected");
    expect(result.developerVolume).toBe(10);
    expect(result.processingWindowMinutes).toEqual({ min: 20, max: 20 });
    expect(result.checkAtMinutes).toBe(15);
    expect(result.developerRatio).toBe(1);
    expect(result.developerGramsProvisional).toBe(60);
  });

  it("maps Full Coverage grey to 20 Vol, 35-40 minutes and a 35-minute check", () => {
    const result = decideShadowDyeDeveloper(input({
      greyPercentage: 35,
      greyStrategy: "FULL_COVERAGE",
    }));
    expect(result.developerVolume).toBe(20);
    expect(result.processingWindowMinutes).toEqual({ min: 35, max: 40 });
    expect(result.checkAtMinutes).toBe(35);
  });

  it("keeps +1 Unknown at 10 Vol and escalates Full Coverage, Coarse or Resistant to 20 Vol", () => {
    expect(decideShadowDyeDeveloper(input({ targetLevel: 6 })).developerVolume).toBe(10);
    expect(decideShadowDyeDeveloper(input({
      targetLevel: 6, greyPercentage: 20, greyStrategy: "FULL_COVERAGE",
    })).developerVolume).toBe(20);
    expect(decideShadowDyeDeveloper(input({
      targetLevel: 6, hairTexture: "coarse",
    })).developerVolume).toBe(20);
    expect(decideShadowDyeDeveloper(input({
      targetLevel: 6, hairResistance: "resistant",
    })).developerVolume).toBe(20);
  });

  it("keeps +2 Unknown at 20 Vol and escalates Coarse or Resistant to 30 Vol", () => {
    expect(decideShadowDyeDeveloper(input({ targetLevel: 7 })).developerVolume).toBe(20);
    expect(decideShadowDyeDeveloper(input({
      targetLevel: 7, hairTexture: "coarse",
    })).developerVolume).toBe(30);
    expect(decideShadowDyeDeveloper(input({
      targetLevel: 7, hairResistance: "resistant",
    })).developerVolume).toBe(30);
  });

  it("maps reflection ash and beige into the protected dark-base cool-blonde exception and its suppression", () => {
    const applied = decideShadowDyeDeveloper(input({
      currentLevel: 5, targetLevel: 7, ash: 1, beige: 0,
    }));
    expect(applied.developerVolume).toBe(30);
    expect(applied.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_EXCEPTION_30");

    const suppressed = decideShadowDyeDeveloper(input({
      currentLevel: 5, targetLevel: 7, ash: 1, beige: 0,
      hairTexture: "fine",
    }));
    expect(suppressed.developerVolume).toBe(20);
    expect(suppressed.reasonCodes).toContain("DARK_BASE_COOL_BLONDE_SUPPRESSED");
  });

  it("maps lift above +2 through +3 to 30 Vol, 40-45 minutes and a 40-minute check", () => {
    const result = decideShadowDyeDeveloper(input({ targetLevel: 7.5 }));
    expect(result.developerVolume).toBe(30);
    expect(result.processingWindowMinutes).toEqual({ min: 40, max: 45 });
    expect(result.checkAtMinutes).toBe(40);
  });

  it.each(["PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"] as const)(
    "blocks lift on %s hair",
    (hairHistory) => {
      const result = decideShadowDyeDeveloper(input({ hairHistory, targetLevel: 7 }));
      expect(result.status).toBe("blocked");
      expect(result.reasonCodes).toContain("PREVIOUS_COLOR_CANNOT_BE_LIFTED");
      expect(result.developerVolume).toBeNull();
      expect(result.processingWindowMinutes).toBeNull();
      expect(result.checkAtMinutes).toBeNull();
    },
  );

  it("blocks positive grey without an explicit strategy", () => {
    const result = decideShadowDyeDeveloper(input({ greyPercentage: 25, greyStrategy: null }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("GREY_STRATEGY_REQUIRED");
    expect(result.developerVolume).toBeNull();
  });

  it("does not assume NATURAL when hairHistory is absent", () => {
    const result = decideShadowDyeDeveloper(input({ hairHistory: undefined }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("HISTORY_REQUIRED");
    expect(result.developerVolume).toBeNull();
  });

  it("exposes only ratio when provisional dye grams are absent", () => {
    const result = decideShadowDyeDeveloper(input({ dyeGrams: null }));
    expect(result.developerRatio).toBe(1);
    expect(result.developerGrams).toBeNull();
    expect(result.developerGramsProvisional).toBeNull();
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.trace.join(" ")).toContain("internal decision-only basis");
  });

  it("uses provisional dye grams 1:1 and never confirms developer grams", () => {
    const result = decideShadowDyeDeveloper(input({ dyeGrams: 42 }));
    expect(result.developerGrams).toBe(42);
    expect(result.developerGramsProvisional).toBe(42);
    expect(result.developerGramsConfirmed).toBeNull();
  });

  it("does not apply the DYE module to non-DYE services", () => {
    const result = decideShadowDyeDeveloper(input({ serviceType: "TONER" }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("UNSUPPORTED_SERVICE");
    expect(result.trace.join(" ")).toContain("was not invoked");
  });

  it("keeps every result provisional and execution-closed", () => {
    const selected = decideShadowDyeDeveloper(input());
    const blocked = decideShadowDyeDeveloper(input({ hairHistory: undefined }));
    for (const result of [selected, blocked]) {
      expect(result.provisional).toBe(true);
      expect(result.developerGramsConfirmed).toBeNull();
      expect(result.approvedForFormulaExecution).toBe(false);
    }
  });
});
