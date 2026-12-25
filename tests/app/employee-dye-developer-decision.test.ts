import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { decideEmployeeDyeDeveloper, type EmployeeDyeDeveloperInput } from "../../src/app/employee-dye-developer-decision.js";
import { decideShadowDyeDeveloper } from "../../src/app/shadow-dye-developer-decision.js";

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
      { greyPercentage: 10, greyStrategy: "GREY_BLENDING" as const, stubbornGrey: true },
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

  it("routes employee DYE through the adapter and contains no active legacy selector", () => {
    const source = readFileSync(new URL("../../src/app/employee-input-model.ts", import.meta.url), "utf8");
    expect(source).toContain("applyEmployeeDyeDeveloperSelection");
    expect(source).not.toContain("applyEmployeeOxidantSelection");
  });

  it("does not invoke the DYE decision for non-DYE services", () => {
    expect(decideEmployeeDyeDeveloper({ ...base, serviceType: "TONER" }))
      .toMatchObject({ status: "blocked", reasonCodes: ["UNSUPPORTED_SERVICE"] });
  });

  it.each([
    ["same level no grey", { currentLevel: 6, targetLevel: 6 }, 10],
    ["Full Coverage grey", { currentLevel: 6, targetLevel: 6, greyPercentage: 60, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["Grey Blending same level", { currentLevel: 6, targetLevel: 6, greyPercentage: 40, greyStrategy: "GREY_BLENDING" as const }, 10],
    ["+1 Unknown", { currentLevel: 6, targetLevel: 7 }, 10],
    ["+1 Full Coverage", { currentLevel: 6, targetLevel: 7, greyPercentage: 30, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["+1 Coarse", { currentLevel: 6, targetLevel: 7, hairTexture: "COARSE" as const }, 20],
    ["+1 Resistant", { currentLevel: 6, targetLevel: 7, hairResistance: "RESISTANT" as const }, 20],
    ["+2 Unknown", { currentLevel: 6, targetLevel: 8 }, 20],
    ["+2 Coarse", { currentLevel: 6, targetLevel: 8, hairTexture: "COARSE" as const }, 30],
    ["+2 Resistant", { currentLevel: 6, targetLevel: 8, hairResistance: "RESISTANT" as const }, 30],
    ["Dark-base cool-blonde exception", { currentLevel: 5, targetLevel: 7, ash: 3, beige: 1 }, 30],
    ["Dark-base exception suppressed by Fine", { currentLevel: 5, targetLevel: 7, ash: 3, beige: 1, hairTexture: "FINE" as const }, 20],
    ["Dark-base exception suppressed by Full Coverage", { currentLevel: 5, targetLevel: 7, ash: 3, beige: 1, greyPercentage: 50, greyStrategy: "FULL_COVERAGE" as const }, 20],
    ["Dark-base exception suppressed by stubborn grey", { currentLevel: 5, targetLevel: 7, ash: 3, beige: 1, greyPercentage: 10, greyStrategy: "GREY_BLENDING" as const, stubbornGrey: true }, 20],
    ["Dark-base exception suppressed by High Porosity", { currentLevel: 5, targetLevel: 7, ash: 3, beige: 1, porosity: "HIGH" as const }, 20],
    ["greater than +2 through +3", { currentLevel: 6, targetLevel: 9 }, 30],
  ])("matches Shadow's pure decision for %s", (_name, changes, expectedVolume) => {
    const employeeInput = { ...base, ...changes };
    const employee = decideEmployeeDyeDeveloper(employeeInput);
    const shadow = decideShadowDyeDeveloper({
      serviceType: employeeInput.serviceType,
      hairHistory: employeeInput.hairHistory,
      currentLevel: employeeInput.currentLevel,
      targetLevel: employeeInput.targetLevel,
      ash: employeeInput.ash,
      beige: employeeInput.beige,
      greyPercentage: employeeInput.greyPercentage,
      greyStrategy: employeeInput.greyStrategy,
      stubbornGrey: employeeInput.stubbornGrey,
      hairTexture: employeeInput.hairTexture === "FINE" ? "fine" : employeeInput.hairTexture === "COARSE" ? "coarse" : employeeInput.hairTexture === "MEDIUM" ? "normal" : "unknown",
      hairResistance: employeeInput.hairResistance === "RESISTANT" ? "resistant" : employeeInput.hairResistance === "NORMAL" ? "normal" : "unknown",
      porosity: employeeInput.porosity,
      hairCondition: employeeInput.hairCondition,
      dyeGrams: employeeInput.dyeGrams,
    });
    expect(employee.status).toBe(shadow.status);
    expect(employee.developerVolume).toBe(expectedVolume);
    expect(employee.developerVolume).toBe(shadow.developerVolume);
    expect(employee.developerRatio).toBe(shadow.developerRatio);
    expect(employee.processingWindowMinutes).toEqual(shadow.processingWindowMinutes);
    expect(employee.checkAtMinutes).toBe(shadow.checkAtMinutes);
    expect(employee.reasonCodes).toEqual(shadow.reasonCodes);
    expect(employee.warningCodes).toEqual(shadow.warningCodes);
  });

  it.each([
    ["previously colored lift", { hairHistory: "PREVIOUSLY_COLORED", targetLevel: 7 }],
    ["previously lightened lift", { hairHistory: "PREVIOUSLY_LIGHTENED", targetLevel: 7 }],
    ["grey without strategy", { greyPercentage: 20, greyStrategy: undefined }],
    ["missing service type", { serviceType: undefined }],
    ["missing hair history", { hairHistory: undefined }],
  ])("matches Shadow blocked state for %s", (_name, changes) => {
    const employeeInput = { ...base, ...changes };
    const employee = decideEmployeeDyeDeveloper(employeeInput);
    const shadow = decideShadowDyeDeveloper({
      serviceType: employeeInput.serviceType,
      hairHistory: employeeInput.hairHistory,
      currentLevel: employeeInput.currentLevel,
      targetLevel: employeeInput.targetLevel,
      ash: employeeInput.ash,
      beige: employeeInput.beige,
      greyPercentage: employeeInput.greyPercentage,
      greyStrategy: employeeInput.greyStrategy,
      stubbornGrey: employeeInput.stubbornGrey,
      hairTexture: "unknown",
      hairResistance: "unknown",
      porosity: employeeInput.porosity,
      hairCondition: employeeInput.hairCondition,
      dyeGrams: employeeInput.dyeGrams,
    });
    expect(employee.status).toBe(shadow.status);
    expect(employee.developerVolume).toBeNull();
    expect(employee.developerVolume).toBe(shadow.developerVolume);
    expect(employee.developerRatio).toBe(shadow.developerRatio);
    expect(employee.processingWindowMinutes).toEqual(shadow.processingWindowMinutes);
    expect(employee.checkAtMinutes).toBe(shadow.checkAtMinutes);
    expect(employee.reasonCodes).toEqual(shadow.reasonCodes);
    expect(employee.warningCodes).toEqual(shadow.warningCodes);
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
