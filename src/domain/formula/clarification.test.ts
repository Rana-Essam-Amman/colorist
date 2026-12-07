import { describe, expect, it } from "vitest";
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
    [29.9, "[0,30)"],
    [30, "[30,50)"],
    [49.9, "[30,50)"],
    [50, "[50,70)"],
    [69.9, "[50,70)"],
    [70, "[70,100]"],
    [71, "[70,100]"],
    [100, "[70,100]"],
  ] as const)("assigns grey %s to one and only one band", (grey, band) => {
    expect(getGreyBand(grey)).toBe(band);
    const result = getCoverageSplit(grey);
    expect(result.band).toBe(band);
    expect(result.fashionPercent + result.naturalPercent).toBe(100);
  });

  it("uses Moda 1:1 and High-lift 1:2 only with Oxi-Cream 40 Vol", () => {
    expect(getModaDeveloper(20).gramsForColor(60)).toBe(60);
    expect(getModaDeveloper(40, true).gramsForColor(60)).toBe(120);
    expect(() => getModaDeveloper(40, false)).toThrow("INVALID_COMBINATION");
    expect(() => getModaDeveloper(20, true)).toThrow("INVALID_COMBINATION");
  });
});

describe("Moda calculation preview", () => {
  it("example 1: 60% grey gives 30g fashion + 30g 6/00 + 60g Oxi-Cream 20 Vol + 35 minutes", () => {
    const result = calculateFormula({ ...base, greyPercent: 60 });
    expect(result.status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
    expect(result.provenance).toBe("INFERRED_PENDING_ELGON");
    expect(result.colorParts).toEqual([
      { shade: "6/3", grams: 30, role: "FASHION" },
      { shade: "6/00", grams: 30, role: "NATURAL" },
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
    expect(result.provenance).toBe("INFERRED_PENDING_ELGON");
    expect(result.warnings).toContain("Not Elgon official, requires licensed professional + patch test 48h + strand test.");
    expect(result.approved_for_formula_execution).toBe(false);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });

  it("blocks only explicit safety failures", () => {
    expect(calculateFormula({ ...base, patchTestPassed48h: false }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, elasticity: "GUMMY" }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, scalpCondition: "WOUNDED" }).status).toBe("BLOCKED");
    expect(calculateFormula({ ...base, greyPercent: 45 }).status).toBe("DRAFT_EDUCATIONAL_PREVIEW");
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

  it("maps existing diagnosis and applies only the three agreed missing-field defaults", () => {
    const result = createDiagnosisInputFromDiagnosis(diagnosis());
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(result.input).toMatchObject({
      currentLevelRoots: 5,
      currentLevelLengths: 5,
      targetLevel: 6,
      targetShade: "6/3",
      greyPercent: 0,
      porosity: "MEDIUM",
      totalColorGrams: 60,
      patchTestPassed48h: true,
      previousColored: false,
      elasticity: "GOOD",
      unwantedTone: "ORANGE"
    });
  });

  it("keeps the allergy-test gate false until a full 48-hour observation interval", () => {
    const input = diagnosis();
    input.allergyAlertTest.observationCompletedAt = "2026-01-02";
    const result = createDiagnosisInputFromDiagnosis(input);
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(result.input.patchTestPassed48h).toBe(false);
  });

  it("blocks unsupported diagnosis values instead of inventing formula inputs", () => {
    const input = diagnosis();
    input.zones.ends.condition = "damaged";
    const result = createDiagnosisInputFromDiagnosis(input);
    expect(result.status).toBe("BLOCKED");
    if (result.status !== "BLOCKED") return;
    expect(result.missingFields).toContain("zones.condition.elasticity");
  });
});
