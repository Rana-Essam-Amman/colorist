import { describe, expect, it } from "vitest";
import { deriveChemicalBrain } from "./chemical-brain";
import type { ClientDiagnosis } from "../diagnosis/client-diagnosis.js";
import {
  calculateBleachPreview,
  calculateFormula,
  createDiagnosisInputFromDiagnosis,
  getCoverageSplit,
  getGreyBand,
  getModaDeveloper,
  getRoute,
  resolveSalonProduct,
  type DiagnosisInput,
} from "./clarification";

const base: DiagnosisInput = {
  currentLevelRoots: 5,
  currentLevelLengths: 5,
  targetLevel: 6,
  targetShade: "6/3",
  greyPercent: 0,
  greyCoverageBand: "0-40",
  greyResistant: false,
  porosity: "MEDIUM",
  elasticity: "GOOD",
  patchTestPassed48h: true,
  previousColored: false,
  previousColorLevel: null,
  keratinType: "NONE",
  scalpCondition: "HEALTHY",
  unwantedTone: "NONE",
  wantStrongerReflection: false,
  service: "FULL",
  bleachId: null,
  totalColorGrams: 60,
};

describe("closed Elgon salon catalogue", () => {
  it("accepts only Moda, Oxi-Cream and the three listed powders", () => {
    expect(resolveSalonProduct("MODA")).toEqual({ status: "AVAILABLE", catalogueId: "MODA" });
    expect(resolveSalonProduct("OXI_CREAM").status).toBe("AVAILABLE");
    expect(resolveSalonProduct("BLEACH_GREEN_STRONG").status).toBe("AVAILABLE");
    expect(resolveSalonProduct("BLEACH_PURPLE_ANTI_YELLOW").status).toBe("AVAILABLE");
    expect(resolveSalonProduct("BLEACH_GREEN_CLAY").status).toBe("AVAILABLE");
    expect(resolveSalonProduct("ANY_OTHER_PRODUCT")).toEqual({ status: "NOT_IN_SALON", requested: "ANY_OTHER_PRODUCT" });
  });

  it.each([
    [0, "0-40"],
    [40, "0-40"],
    [41, "41-70"],
    [70, "41-70"],
    [71, "71-100"],
    [100, "71-100"],
  ] as const)("assigns grey %s to the approved Elgon band", (grey, band) => {
    expect(getGreyBand(grey)).toBe(band);
    const result = getCoverageSplit(grey, null);
    expect(result.band).toBe(band);
    expect(result.fashionPercent + result.naturalPercent).toBe(100);
  });

  it("rejects absent or contradictory band and percentage inputs", () => {
    expect(() => getCoverageSplit(null, null)).toThrow("required");
    expect(() => getCoverageSplit(60, "0-40")).toThrow("conflicts");
  });

  it("uses Moda 1:1 and High-lift 1:2 only with Oxi-Cream 40 Vol", () => {
    expect(getModaDeveloper(20).gramsForColor(60)).toBe(60);
    expect(getModaDeveloper(40, true).gramsForColor(60)).toBe(120);
    expect(() => getModaDeveloper(40, false)).toThrow("INVALID_COMBINATION");
    expect(() => getModaDeveloper(20, true)).toThrow("INVALID_COMBINATION");
  });
});

describe("Moda calculation preview", () => {
  it("example 1: 60% grey in 41-70 gives 45g target + 15g same-level Natural /0 + 60g Oxi-Cream 20 Vol", () => {
    const result = calculateFormula({ ...base, greyPercent: 60, greyCoverageBand: "41-70" });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.provenance).toBe("INFERRED_ELGON_UNVERIFIED");
    expect(result.colorParts).toEqual([
      { shade: "6/3", grams: 45, role: "FASHION" },
      { shade: "6", grams: 15, role: "NATURAL" },
    ]);
    expect(result.developer).toEqual({ product: "OXI_CREAM", vol: 20, lengthsVol: 20, grams: 60 });
    expect(result.timeMinutes).toBe(35);
    expect(result.timeSpec.nominalMinutes).toBe(35);
    expect(result.approved_for_formula_execution).toBe(false);
    expect(result.executionAllowed).toBe(false);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });

  it("example 2: deducts 5g blue corrector from the fashion portion", () => {
    const result = calculateFormula({
      ...base,
      currentLevelRoots: 6,
      currentLevelLengths: 6,
      targetLevel: 7,
      targetShade: "7/44",
      unwantedTone: "ORANGE",
      correctorStrength: "MEDIUM",
    });
    expect(result.colorParts).toEqual([
      { shade: "7/44", grams: 55, role: "FASHION" },
      { shade: "BLUE", grams: 5, role: "CORRECTOR" },
    ]);
    expect(result.colorParts.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
    expect(result.trace.some(line => line.includes("AWR-102 [line_id=MODA]"))).toBe(true);
  });

  it("example 3: previously coloured level 4 to target 7 selects remover-first and withholds direct formula", () => {
    const result = calculateFormula({
      ...base, currentLevelRoots: 4, currentLevelLengths: 4, targetLevel: 7,
      targetShade: "7/0", previousColored: true, previousColorLevel: 4,
    });
    expect(result.route).toBe("COLOR_REMOVER_FIRST");
    expect(result.colorParts).toEqual([]);
    expect(result.developer.grams).toBe(0);
  });

  it("keeps all preview outputs locked and labelled", () => {
    const result = calculateFormula(base);
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.provenance).toBe("INFERRED_ELGON_UNVERIFIED");
    expect(result.warnings).toContain("Not Elgon official, requires licensed professional + patch test 48h + strand test.");
    expect(result.approved_for_formula_execution).toBe(false);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });

  it("blocks only explicit safety failures", () => {
    expect(calculateFormula({ ...base, patchTestPassed48h: false }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, elasticity: "GUMMY" }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, scalpCondition: "WOUNDED" }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, greyPercent: 45, greyCoverageBand: "41-70" }).status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
  });

  it("uses filler route for a return to darker colour from level 8 or above", () => {
    const route = getRoute({ ...base, currentLevelRoots: 9, currentLevelLengths: 9, targetLevel: 6 });
    expect(route.route).toBe("FILLER_THEN_COLOR");
    const result = calculateFormula({ ...base, currentLevelRoots: 9, currentLevelLengths: 9, targetLevel: 6 });
    expect(result.trace.some(line => line.includes("AWR-111 [line_id=MODA]: filler 7/4"))).toBe(true);
  });

  it("applies the 9-10 corrector cap and the 0/0 booster as deducted colour mass", () => {
    const capped = calculateFormula({
      ...base, currentLevelRoots: 9, currentLevelLengths: 9, targetLevel: 9,
      targetShade: "9/1", unwantedTone: "YELLOW", correctorStrength: "STRONG",
    });
    expect(capped.colorParts.find(part => part.role === "CORRECTOR")?.grams).toBe(3);
    const boosted = calculateFormula({ ...base, booster0_0Grams: 10 });
    expect(boosted.colorParts).toContainEqual({ shade: "0/0", grams: 10, role: "BOOSTER_0_0" });
    expect(boosted.colorParts.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
  });

  it("applies resistant-grey time and fixed 20 Vol", () => {
    const result = calculateFormula({ ...base, greyResistant: true });
    expect(result.developer.vol).toBe(20);
    expect(result.timeMinutes).toBe(45);
    expect(result.developer.lengthsVol).toBe(20);
  });

  it("keeps resistant grey fixed at 20 Vol even when High-lift is requested", () => {
    const result = calculateFormula({ ...base, greyResistant: true, highLift: true });
    expect(result.developer.vol).toBe(20);
    expect(result.developer.grams).toBe(60);
  });

  it("reduces developer strength by one step on high-porosity lengths", () => {
    const result = calculateFormula({ ...base, porosity: "HIGH" });
    expect(result.developer.vol).toBe(20);
    expect(result.developer.lengthsVol).toBe(10);
    expect(result.timeMinutes).toBe(30);
  });
});

describe("AWR-106 powder preview", () => {
  it("example 4: green strong powder uses exactly 30g powder + 60g Oxi-Cream 20 Vol", () => {
    const result = calculateBleachPreview({
      bleachId: "BLEACH_GREEN_STRONG",
      powderGrams: 30,
      developerVol: 20,
      application: "FULL_HEAD",
      startingLevel: 2,
      targetLevel: 5,
      patchTestPassed48h: true,
      strandTestPassed: true,
      elasticity: "GOOD",
      scalpCondition: "HEALTHY",
    });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.powderGrams).toBe(30);
    expect(result.developer).toEqual({ product: "OXI_CREAM", vol: 20, grams: 60 });
    expect(result.ratio).toBe("1:2");
    expect(result.checksEveryMinutes).toBe(10);
    expect(result.maximumMinutes).toBe(50);
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("rejects Freehand Clay outside freehand balayage without foil", () => {
    const result = calculateBleachPreview({
      bleachId: "BLEACH_GREEN_CLAY", powderGrams: 30, developerVol: 20, application: "FULL_HEAD",
    });
    expect(result.status).toBe("INVALID_COMBINATION");
  });

  it("rejects Ultra Violet for deep lift from black", () => {
    const result = calculateBleachPreview({
      bleachId: "BLEACH_PURPLE_ANTI_YELLOW", powderGrams: 30, developerVol: 20,
      application: "FULL_HEAD", deepLiftFromBlack: true,
    });
    expect(result.status).toBe("INVALID_COMBINATION");
  });

  it("blocks powder calculation only for explicit safety failures", () => {
    const result = calculateBleachPreview({
      bleachId: "BLEACH_GREEN_STRONG", powderGrams: 30, developerVol: 20,
      application: "FULL_HEAD", patchTestPassed48h: false,
    });
    expect(result.status).toBe("BLOCKED");
  });
});


describe("existing diagnosis to Moda input bridge", () => {
  const diagnosis = (): ClientDiagnosis => {
    const zone = {
      naturalLevel: 5,
      artificialLevel: null,
      shadeCode: "5/0",
      greyPercent: null,
      greyCoverageBand: "0-40" as const,
      porosity: "unknown" as const,
      condition: "healthy" as const,
      pigmentObservation: { dominantFamily: "orange" as const, intensity: "moderate" as const },
      resistantOrCoarse: false
    };
    return {
      schemaVersion: 2 as const,
      service: "fullColor" as const,
      currentSwatchId: "5/0",
      targetSwatchId: "6/3",
      length: "medium" as const,
      density: "medium" as const,
      zones: { roots: { ...zone }, midLengths: { ...zone }, ends: { ...zone } },
      chemicalHistory: { entries: [{ treatment: "none" as const, occurredAt: null, details: null }], completeness: "complete" as const },
      strandTest: "passed" as const,
      allergyAlertTest: {
        status: "noReaction" as const,
        performedAt: "2026-01-01",
        observationCompletedAt: "2026-01-03",
        testedProductRef: "ELGON-MODA",
        instructionSourceRef: "ELGON-CURRENT-INSTRUCTIONS",
        instructionsFollowed: true
      },
      scalpAssessment: "normal" as const,
      assessmentLighting: "standardized" as const,
      notes: ""
    };
  };

  it("maps diagnosis without inventing a dye quantity", () => {
    const result = createDiagnosisInputFromDiagnosis(diagnosis(), 0);
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(result.input).toMatchObject({
      currentLevelRoots: 5,
      currentLevelLengths: 5,
      targetLevel: 6,
      targetShade: "6/3",
      greyPercent: null,
      greyCoverageBand: "0-40",
      porosity: "MEDIUM",
      totalColorGrams: 0,
      patchTestPassed48h: true,
      previousColored: false,
      elasticity: "GOOD",
      unwantedTone: "ORANGE"
    });
  });

  it.each([
    ["0-40", 60, 0, null],
    ["41-70", 45, 15, "6"],
    ["71-100", 30, 30, "6/00"],
  ] as const)("calculates band %s without an exact percentage and keeps Oxi-Cream 1:1", (band, targetGrams, naturalGrams, naturalShade) => {
    const result = calculateFormula({ ...base, greyPercent: null, greyCoverageBand: band });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.colorParts.find(part => part.role === "FASHION")?.grams).toBe(targetGrams);
    expect(result.colorParts.find(part => part.role === "NATURAL")?.grams ?? 0).toBe(naturalGrams);
    if (naturalShade !== null) expect(result.colorParts.find(part => part.role === "NATURAL")?.shade).toBe(naturalShade);
    expect(result.developer.grams).toBe(60);
    expect(result.colorParts.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
  });

  it("derives the band from an exact percentage when no band is recorded", () => {
    const result = calculateFormula({ ...base, greyPercent: 60, greyCoverageBand: null });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.colorParts).toEqual([
      { shade: "6/3", grams: 45, role: "FASHION" },
      { shade: "6", grams: 15, role: "NATURAL" },
    ]);
    expect(result.developer.grams).toBe(60);
  });

  it("uses same-level /0 for 41-70 even when /00 exists at the target level", () => {
    const result = calculateFormula({ ...base, greyPercent: 60, greyCoverageBand: "41-70" });
    expect(result.colorParts).toContainEqual({ shade: "6", grams: 15, role: "NATURAL" });
    expect(result.colorParts.some(part => part.shade === "6/00")).toBe(false);
  });

  it("falls back from unavailable level-4 /00 to same-level Natural /0 with an explicit warning", () => {
    const result = calculateFormula({
      ...base, currentLevelRoots: 4, currentLevelLengths: 4, targetLevel: 4,
      targetShade: "4/3", greyPercent: null, greyCoverageBand: "71-100",
    });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.colorParts).toContainEqual({ shade: "4", grams: 30, role: "NATURAL" });
    expect(result.warnings.some(warning => warning.includes("reduced to /0"))).toBe(true);
    expect(result.colorParts.reduce((sum, part) => sum + part.grams, 0)).toBe(60);
    expect(result.developer.grams).toBe(60);
  });

  it("does not treat Ultra Blondes 12/0 as a Natural /0 base", () => {
    const result = calculateFormula({
      ...base, currentLevelRoots: 12, currentLevelLengths: 12, targetLevel: 12,
      targetShade: "12/0", greyPercent: null, greyCoverageBand: "71-100",
    });
    expect(result.status).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.warnings.some(warning => warning.includes("No same-level Elgon Natural"))).toBe(true);
  });

  it("blocks when neither /00 nor same-level Natural /0 exists at target level 2", () => {
    const result = calculateFormula({
      ...base, currentLevelRoots: 2, currentLevelLengths: 2, targetLevel: 2,
      targetShade: "2/3", greyPercent: null, greyCoverageBand: "71-100",
    });
    expect(result.status).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.warnings.some(warning => warning.includes("No same-level Elgon Natural"))).toBe(true);
    expect(result.developer.grams).toBe(0);
  });

  it("uses 100% of a /00 target shade and no separate Natural base", () => {
    const result = calculateFormula({
      ...base, targetShade: "6/00", greyPercent: null, greyCoverageBand: "71-100",
    });
    expect(result.colorParts).toEqual([{ shade: "6/00", grams: 60, role: "FASHION" }]);
    expect(result.developer.grams).toBe(60);
  });

  it("blocks mismatched band and percentage instead of choosing the band", () => {
    const result = calculateFormula({ ...base, greyPercent: 60, greyCoverageBand: "0-40" });
    expect(result.status).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("blocks when both exact percentage and band are absent; a recorded zero is not synthesized", () => {
    const result = calculateFormula({ ...base, greyPercent: null, greyCoverageBand: null });
    expect(result.status).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("blocks the former zero-default path when both grey band and exact percentage are absent", () => {
    const input = diagnosis();
    for (const zone of Object.values(input.zones)) {
      zone.greyPercent = null;
      zone.greyCoverageBand = null;
    }
    const result = createDiagnosisInputFromDiagnosis(input, 60);
    expect(result.status).toBe("BLOCKED");
    if (result.status !== "BLOCKED") return;
    expect(result.missingFields).toContain("zones.roots.greyCoverageBand");
  });

  it("keeps the allergy-test gate false until a full 48-hour observation interval", () => {
    const input = diagnosis();
    input.allergyAlertTest.observationCompletedAt = "2026-01-02";
    const result = createDiagnosisInputFromDiagnosis(input, 0);
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(result.input.patchTestPassed48h).toBe(false);
  });

  it("blocks unsupported diagnosis values instead of inventing formula inputs", () => {
    const input = diagnosis();
    input.zones.ends.condition = "damaged";
    const result = createDiagnosisInputFromDiagnosis(input, 0);
    expect(result.status).toBe("BLOCKED");
    if (result.status !== "BLOCKED") return;
    expect(JSON.stringify(result)).toContain("zones.condition.elasticity");
  });

  const naturalTargetParityCases = [
    { targetShade: "6", targetLevel: 6, greyPercent: 30, greyCoverageBand: "0-40", expected: [["6", 60]] },
    { targetShade: "6", targetLevel: 6, greyPercent: 50, greyCoverageBand: "41-70", expected: [["6", 60]] },
    { targetShade: "6", targetLevel: 6, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6", 30], ["6/00", 30]] },
    { targetShade: "4", targetLevel: 4, greyPercent: 30, greyCoverageBand: "0-40", expected: [["4", 60]] },
    { targetShade: "4", targetLevel: 4, greyPercent: 50, greyCoverageBand: "41-70", expected: [["4", 60]] },
    { targetShade: "4", targetLevel: 4, greyPercent: 80, greyCoverageBand: "71-100", expected: [["4", 60]] },
    { targetShade: "6.5", targetLevel: 6.5, greyPercent: 30, greyCoverageBand: "0-40", expected: [["6", 30], ["7", 30]] },
    { targetShade: "6.5", targetLevel: 6.5, greyPercent: 50, greyCoverageBand: "41-70", expected: [["6", 30], ["7", 30]] },
    { targetShade: "6.5", targetLevel: 6.5, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6", 15], ["7", 15], ["6/00", 15], ["7/00", 15]] },
    { targetShade: "4.5", targetLevel: 4.5, greyPercent: 80, greyCoverageBand: "71-100", expected: [["4", 30], ["5", 15], ["5/00", 15]] },
    { targetShade: "6/0", targetLevel: 6, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6", 30], ["6/00", 30]] },
    { targetShade: "6.5/0", targetLevel: 6.5, greyPercent: 30, greyCoverageBand: "0-40", expected: [["6", 30], ["7", 30]] },
    { targetShade: "6.5/0", targetLevel: 6.5, greyPercent: 50, greyCoverageBand: "41-70", expected: [["6", 30], ["7", 30]] },
    { targetShade: "6.5/0", targetLevel: 6.5, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6", 15], ["7", 15], ["6/00", 15], ["7/00", 15]] },
    { targetShade: "4.5/0", targetLevel: 4.5, greyPercent: 80, greyCoverageBand: "71-100", expected: [["4", 30], ["5", 15], ["5/00", 15]] },
    { targetShade: "6/00", targetLevel: 6, greyPercent: 30, greyCoverageBand: "0-40", expected: [["6/00", 60]] },
    { targetShade: "6/00", targetLevel: 6, greyPercent: 50, greyCoverageBand: "41-70", expected: [["6/00", 60]] },
    { targetShade: "6/00", targetLevel: 6, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6/00", 60]] },

    { targetShade: "6.5/00", targetLevel: 6.5, greyPercent: 30, greyCoverageBand: "0-40", expected: [["6/00", 30], ["7/00", 30]] },
    { targetShade: "6.5/00", targetLevel: 6.5, greyPercent: 50, greyCoverageBand: "41-70", expected: [["6/00", 30], ["7/00", 30]] },
    { targetShade: "6.5/00", targetLevel: 6.5, greyPercent: 80, greyCoverageBand: "71-100", expected: [["6/00", 30], ["7/00", 30]] },


  ] as const;

  it.each(naturalTargetParityCases)("preserves Natural /0 target $targetShade at $greyPercent% and matches chemical-brain grams", async sample => {
    const { deriveChemicalBrain } = await import("./chemical-brain");
    const result = calculateFormula({
      ...base, targetLevel: sample.targetLevel, targetShade: sample.targetShade,
      greyPercent: sample.greyPercent, greyCoverageBand: sample.greyCoverageBand,
    });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    const clarificationParts = result.colorParts.map(part => [part.shade, part.grams]);
    expect(clarificationParts).toEqual(sample.expected);
    const brain = deriveChemicalBrain({
      currentHairColor: "5", targetColor: sample.targetShade, greyPercentage: sample.greyPercent,
      porosity: "NORMAL", greyCoverageStrategy: "GREY_BLENDING", stubbornGrey: true,
    });
    const brainParts = brain.formula?.map(part => [part.code, 60 * part.fraction.numerator / part.fraction.denominator]);
    expect(brainParts).toEqual(clarificationParts);
    expect(result.approved_for_formula_execution).toBe(false);
    expect(brain.approvedForFormulaExecution).toBe(false);
    if ((sample.targetLevel === 4 || sample.targetLevel === 4.5) && sample.greyPercent === 80) {
      expect(result.warnings.some(warning => warning.includes("4/00") && warning.includes("غير متوفر"))).toBe(true);
    }
    expect(result.colorParts.some(part => /^\d+\.\d+\/(?:0|00)$/.test(part.shade))).toBe(false);
  });

  it("keeps explicit /00 target 6/00 at 100% for all grey bands", () => {
    for (const [greyPercent, greyCoverageBand] of [[30, "0-40"], [50, "41-70"], [80, "71-100"]] as const) {
      const result = calculateFormula({ ...base, targetShade: "6/00", targetLevel: 6, greyPercent, greyCoverageBand });
      expect(result.colorParts).toEqual([{ shade: "6/00", grams: 60, role: "FASHION" }]);
    }
  });

  it("keeps stubborn-grey impact limited to existing time and oxidant rules", () => {
    const ordinary = calculateFormula({ ...base, targetShade: "6", targetLevel: 6, greyPercent: 80, greyCoverageBand: "71-100", greyResistant: false });
    const resistant = calculateFormula({ ...base, targetShade: "6", targetLevel: 6, greyPercent: 80, greyCoverageBand: "71-100", greyResistant: true });
    expect(resistant.colorParts).toEqual(ordinary.colorParts);
    expect([ordinary.developer.vol, ordinary.developer.lengthsVol, ordinary.developer.grams, ordinary.timeMinutes]).toEqual([20, 20, 60, 35]);
    expect([resistant.developer.vol, resistant.developer.lengthsVol, resistant.developer.grams, resistant.timeMinutes]).toEqual([20, 20, 60, 45]);
    expect(resistant.awrUsed).toContain("AWR-100");
  });

  it("blocks Natural target level 2 when neither same-level /00 nor /0 exists", () => {
    const result = calculateFormula({ ...base, currentLevelRoots: 2.5, currentLevelLengths: 2.5, targetShade: "2", targetLevel: 2, greyPercent: 80, greyCoverageBand: "71-100" });
    expect(result.status).toBe("BLOCKED");
    expect(result.colorParts).toEqual([]);
    expect(result.warnings.some(warning => warning.includes("2/00") && warning.includes("2"))).toBe(true);
  });
});
