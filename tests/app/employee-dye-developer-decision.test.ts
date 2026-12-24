import { describe, expect, it } from "vitest";
import { decideEmployeeDyeDeveloper, type EmployeeDyeDeveloperInput } from "../../src/app/employee-dye-developer-decision.js";

const base: EmployeeDyeDeveloperInput = {
  serviceType: "DYE",
  hairHistory: "NATURAL",
  currentLevel: 6,
  targetLevel: 6,
  ash: 0,
  beige: 0,
  greyPercentage: 0,
  greyStrategy: undefined,
  stubbornGrey: false,
  hairTexture: "UNKNOWN",
  hairResistance: "UNKNOWN",
  porosity: "NORMAL",
  hairCondition: "HEALTHY",
  dyeGrams: 60,
};

describe("employee DYE developer adapter", () => {
  it("uses the pure policy for same-level deposit and preserves provisional gates", () => {
    const result = decideEmployeeDyeDeveloper(base);
    expect(result).toMatchObject({
      status: "selected", developerVolume: 10, developerRatio: 1,
      developerGramsProvisional: 60, developerGramsConfirmed: null,
      processingWindowMinutes: { min: 20, max: 20 }, checkAtMinutes: 15,
      approvedForFormulaExecution: false, provisional: true,
    });
  });

  it("selects Full Coverage grey timing and volume", () => {
    const result = decideEmployeeDyeDeveloper({ ...base, greyPercentage: 60, greyStrategy: "FULL_COVERAGE" });
    expect(result).toMatchObject({ status: "selected", developerVolume: 20,
      processingWindowMinutes: { min: 35, max: 40 }, checkAtMinutes: 35 });
  });

  it("keeps same-level Grey Blending at 10 Vol", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, greyPercentage: 40, greyStrategy: "GREY_BLENDING" }))
      .toMatchObject({ status: "selected", developerVolume: 10 });
  });

  it.each([
    ["+1 Unknown", { targetLevel: 7 }, 10],
    ["+1 Full Coverage", { targetLevel: 7, greyPercentage: 30, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["+1 Coarse", { targetLevel: 7, hairTexture: "COARSE" as const }, 20],
    ["+1 Resistant", { targetLevel: 7, hairResistance: "RESISTANT" as const }, 20],
    ["+2 Unknown", { targetLevel: 8 }, 20],
    ["+2 Coarse", { targetLevel: 8, hairTexture: "COARSE" as const }, 30],
    ["+2 Resistant", { targetLevel: 8, hairResistance: "RESISTANT" as const }, 30],
    ["+3", { targetLevel: 9 }, 30],
  ])("matches pure policy for %s", (_name, changes, volume) => {
    const result = decideEmployeeDyeDeveloper({ ...base, ...changes });
    expect(result.status).toBe("selected");
    expect(result.developerVolume).toBe(volume);
  });

  it("applies the dark-base cool-blonde +2 exception only when protections pass", () => {
    const eligible = decideEmployeeDyeDeveloper({ ...base, currentLevel: 5, targetLevel: 7, ash: 3, beige: 1 });
    expect(eligible).toMatchObject({ status: "selected", developerVolume: 30 });
    for (const change of [
      { hairTexture: "FINE" as const },
      { greyPercentage: 50, greyStrategy: "FULL_COVERAGE" as const },
      { greyPercentage: 10, stubbornGrey: true },
      { porosity: "HIGH" as const },
    ]) {
      expect(decideEmployeeDyeDeveloper({ ...base, currentLevel: 5, targetLevel: 7, ash: 3, beige: 1, ...change }))
        .toMatchObject({ status: "selected", developerVolume: 20 });
    }
  });

  it.each(["PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"])("blocks lifting %s hair", (hairHistory) => {
    const result = decideEmployeeDyeDeveloper({ ...base, hairHistory, targetLevel: 7 });
    expect(result.status).toBe("blocked");
    expect(result.developerVolume).toBeNull();
  });

  it("blocks grey without a strategy", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, greyPercentage: 30, greyStrategy: undefined }))
      .toMatchObject({ status: "blocked", reasonCodes: ["GREY_STRATEGY_REQUIRED"] });
  });

  it("blocks missing service type and missing hair history without defaults", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, serviceType: undefined }))
      .toMatchObject({ status: "blocked", reasonCodes: ["SERVICE_TYPE_REQUIRED"] });
    expect(decideEmployeeDyeDeveloper({ ...base, hairHistory: undefined }))
      .toMatchObject({ status: "blocked", reasonCodes: ["HISTORY_REQUIRED"] });
  });

  it("uses ratio only when dye grams are absent", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, dyeGrams: null })).toMatchObject({
      status: "selected", developerRatio: 1, developerGramsProvisional: null,
      developerGramsConfirmed: null, approvedForFormulaExecution: false,
    });
  });

  it("does not invoke the DYE decision for non-DYE services", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, serviceType: "TONER" }))
      .toMatchObject({ status: "blocked", reasonCodes: ["UNSUPPORTED_SERVICE"] });
  });

  it("passes missing texture, resistance, porosity, and condition as UNKNOWN", () => {
    const result = decideEmployeeDyeDeveloper({
      ...base, hairTexture: undefined, hairResistance: undefined,
      porosity: "UNKNOWN", hairCondition: undefined,
    });
    expect(result.trace.join(" ")).toContain("texture and resistance");
    expect(result.trace.join(" ")).toContain("UNKNOWN");
  });
});
