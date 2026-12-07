import { describe, expect, it } from "vitest";
import {
  applyDefaults,
  calculateFormula,
  getCoverageSplit,
  getDeveloperMatrix,
  getGreyBand,
  getKeratinInterval,
  getRoute,
  type DiagnosisDefaults,
} from "./clarification";

const base: DiagnosisDefaults = {
  line: "MODA",
  currentLevelRoots: 5,
  currentLevelLengths: 5,
  targetLevel: 6,
  targetShade: "6/3",
  patchTestPassed48h: true,
  greyPercent: 0,
  greyResistant: false,
  porosity: "MEDIUM",
  elasticity: "GOOD",
  previousColored: false,
  previousColorLevel: null,
  keratinType: "NONE",
  keratinDaysAgo: null,
  scalpCondition: "HEALTHY",
  unwantedTone: "NONE",
  wantStrongerReflection: false,
  service: "FULL",
  totalColorGrams: 60,
  targetDyeType: "PERMANENT",
};

describe("Elgon clarification layer", () => {
  it("applies explicit defaults but never defaults the 48-hour patch test", () => {
    const input = applyDefaults({
      line: "MODA", currentLevelRoots: 5, currentLevelLengths: 5, targetLevel: 6,
      targetShade: "6/3", patchTestPassed48h: true,
    });
    expect(input.totalColorGrams).toBe(60);
    expect(input.greyPercent).toBe(0);
    expect(input.greyResistant).toBe(false);
    expect(input.porosity).toBe("MEDIUM");
    expect(input.elasticity).toBe("GOOD");
    expect(input.previousColored).toBe(false);
    expect(input.keratinType).toBe("NONE");
    expect(input.scalpCondition).toBe("HEALTHY");
    expect(input.unwantedTone).toBe("NONE");
    expect(input.wantStrongerReflection).toBe(false);
    expect(input.service).toBe("FULL");
    expect(input.patchTestPassed48h).toBe(true);
  });

  it.each([
    [29.9, "[0,30)"],
    [30, "[30,50)"],
    [49.9, "[30,50)"],
    [50, "[50,70)"],
    [69.9, "[50,70)"],
    [70, "[70,100]"],
    [71, "[70,100]"],
    [100, "[70,100]"],
  ] as const)("assigns grey %s to exactly one left-inclusive band", (grey, expected) => {
    expect(getGreyBand(grey)).toBe(expected);
    const coverage = getCoverageSplit("MODA", grey, 6);
    expect(coverage.band).toBe(expected);
    expect(coverage.fashionPercent + coverage.naturalPercent).toBe(100);
  });

  it("applies TEN_MIN's greater-than-70 level reduction before the 70-100 coverage split", () => {
    expect(getCoverageSplit("TEN_MIN", 70, 7)).toEqual({
      band: "[70,100]", targetLevelForCoverage: 7, fashionPercent: 25, naturalPercent: 75,
    });
    expect(getCoverageSplit("TEN_MIN", 71, 7)).toEqual({
      band: "[70,100]", targetLevelForCoverage: 6, fashionPercent: 25, naturalPercent: 75,
    });
  });

  it("returns only the fixed line/product developer combinations", () => {
    expect(getDeveloperMatrix("MODA", { product: "STANDARD" })).toMatchObject({ status: "VALID", ratio: 1, developerType: "OXI_CREAM" });
    expect(getDeveloperMatrix("MODA", { product: "HIGH_LIFT" })).toMatchObject({ status: "VALID", ratio: 2 });
    expect(getDeveloperMatrix("GET_THE_COLOR", { product: "STANDARD" })).toMatchObject({ status: "VALID", ratio: 1.5 });
    expect(getDeveloperMatrix("GET_THE_COLOR", { product: "HIGH_LIFT" })).toMatchObject({ status: "VALID", ratio: 2 });
    expect(getDeveloperMatrix("TEN_MIN", { product: "STANDARD" })).toMatchObject({ status: "VALID", ratio: 1, allowedVols: [10, 20] });
    expect(getDeveloperMatrix("TONALIGHT", { product: "TONACTIVATOR" })).toMatchObject({ status: "VALID", ratio: 1.5, developerType: "TONACTIVATOR", allowedVols: [7, 13] });
    expect(getDeveloperMatrix("TONALIGHT", { product: "STANDARD" }).status).toBe("INVALID_COMBINATION");
    expect(getDeveloperMatrix("I_BLONDE", { product: "OXI_CREAM" })).toMatchObject({ status: "VALID", ratio: 2 });
  });

  it("uses route priority and preserves filler as a secondary route", () => {
    const route = getRoute({
      ...base, previousColored: true, previousColorLevel: 4, targetLevel: 7,
      currentLevelRoots: 9, elasticity: "GOOD", patchTestPassed48h: true,
    });
    expect(route.route).toBe("COLOR_REMOVER_FIRST");
    expect(route.secondaryRoutes).toEqual(["FILLER_THEN_COLOR"]);
    expect(route.planSteps).toHaveLength(3);
  });

  it("derives keratin interval from the line unless targetDyeType is explicit", () => {
    const demi = getKeratinInterval({ ...base, line: "TONALIGHT", targetDyeType: undefined, keratinType: "NORMAL", keratinDaysAgo: 10 });
    expect(demi).toMatchObject({ targetDyeType: "DEMI", requiredDays: 14, waitingRequired: true });
    const explicitPermanent = getKeratinInterval({ ...base, line: "TONALIGHT", targetDyeType: "PERMANENT", keratinType: "NORMAL", keratinDaysAgo: 20 });
    expect(explicitPermanent).toMatchObject({ targetDyeType: "PERMANENT", requiredDays: 21, waitingRequired: true });
    const formaldehyde = getKeratinInterval({ ...base, keratinType: "FORMALDEHYDE", keratinDaysAgo: 29 });
    expect(formaldehyde).toMatchObject({ requiredDays: 30, waitingRequired: true });
  });

  it("example 1: calculates MODA 60% grey as 30g fashion + 30g natural and 60g 20 Vol", () => {
    const result = calculateFormula({ ...base, greyPercent: 60 });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.provenance).toBe("INFERRED_PENDING_ELGON");
    expect(result.colorParts).toEqual([
      { shade: "6/3", grams: 30, role: "FASHION" },
      { shade: "6/00", grams: 30, role: "NATURAL" },
    ]);
    expect(result.developer).toEqual({ type: "OXI_CREAM", vol: 20, grams: 60 });
    expect(result.timeMinutes).toBe(35);
    expect(result.timeSpec.nominalMinutes).toBe(35);
    expect(result.approved_for_formula_execution).toBe(false);
    expect(result.executionAllowed).toBe(false);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });

  it("example 2: calculates GET THE COLOR 60% grey at 1:1.5", () => {
    const result = calculateFormula({ ...base, line: "GET_THE_COLOR", targetShade: "6.3", greyPercent: 60 });
    expect(result.colorParts).toEqual([
      { shade: "6.3", grams: 30, role: "FASHION" },
      { shade: "6.00", grams: 30, role: "NATURAL" },
    ]);
    expect(result.developer).toEqual({ type: "OXI_CREAM", vol: 20, grams: 90 });
    expect(result.totalMixGrams).toBe(150);
    expect(result.timeSpec.nominalMinutes).toBe(35);
  });

  it("example 3: deducts 5g blue corrector from fashion mass", () => {
    const result = calculateFormula({ ...base, targetLevel: 7, targetShade: "7/44", currentLevelRoots: 6, currentLevelLengths: 6, unwantedTone: "ORANGE" });
    expect(result.colorParts).toEqual([
      { shade: "7/44", grams: 55, role: "FASHION" },
      { shade: "BLUE", grams: 5, role: "CORRECTOR" },
    ]);
    expect(result.colorParts.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
    expect(result.trace.some(entry => entry.includes("AWR-102"))).toBe(true);
  });

  it("example 4: TONALIGHT uses Tonactivator only and a 5-20 minute TimeSpec", () => {
    const result = calculateFormula({ ...base, line: "TONALIGHT", targetLevel: 7, currentLevelRoots: 7, currentLevelLengths: 7, targetShade: "7/3", targetDyeType: "DEMI" });
    expect(result.colorParts).toEqual([{ shade: "7/3", grams: 60, role: "FASHION" }]);
    expect(result.developer).toEqual({ type: "TONACTIVATOR", vol: 7, grams: 90 });
    expect(result.timeSpec).toEqual({ nominalMinutes: 20, minMinutes: 5, maxMinutes: 20, phases: [{ label: "Toning", minutes: 20 }] });
    expect(result.trace.some(entry => entry.includes("TONACTIVATOR"))).toBe(true);
  });

  it("example 5: remover-first suppresses a direct colour formula", () => {
    const result = calculateFormula({ ...base, currentLevelRoots: 4, currentLevelLengths: 4, targetLevel: 7, targetShade: "7/0", previousColored: true, previousColorLevel: 4 });
    expect(result.route).toBe("COLOR_REMOVER_FIRST");
    expect(result.colorParts).toEqual([]);
    expect(result.developer.grams).toBe(0);
    expect(result.warnings.some(warning => warning.includes("direct colour formula intentionally omitted"))).toBe(true);
  });

  it("example 6: blocks only for the explicit gummy-elasticity safety gate", () => {
    const result = calculateFormula({ ...base, elasticity: "GUMMY" });
    expect(result.status).toBe("BLOCKED");
    expect(result.route).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("example TEN_MIN grey above 70% lowers both the coverage level and fashion shade", () => {
    const result = calculateFormula({
      ...base, line: "TEN_MIN", targetLevel: 7, targetShade: "7.3",
      greyPercent: 71, totalColorGrams: 60,
    });
    expect(result.colorParts).toEqual([
      { shade: "6.3", grams: 15, role: "FASHION" },
      { shade: "6.00", grams: 45, role: "NATURAL" },
    ]);
  });

  it("retains the mandatory preview warning and never unlocks execution", () => {
    const result = calculateFormula(base);
    expect(result.warnings).toContain("Not Elgon official, requires licensed professional + patch test 48h + strand test.");
    expect(result.approved_for_formula_execution).toBe(false);
    expect(result.executionAllowed).toBe(false);
  });
});
