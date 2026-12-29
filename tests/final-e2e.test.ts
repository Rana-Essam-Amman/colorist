import { describe, expect, it } from "vitest";
import type {
  ClientDiagnosis, ChemicalHistoryEntry, HairCondition, Porosity, Length, Density, ServiceType
} from "../src/domain/diagnosis/client-diagnosis-types.js";
import { assessDiagnosis } from "../src/domain/diagnosis/client-diagnosis-assessment.js";
import { createDiagnosisInputFromDiagnosis, calculateFormula } from "../src/domain/formula/clarification.js";
import { evaluateGreyCoverage } from "../src/domain/formula/grey-coverage-guards.js";
import { correctionDefaultsFromDiagnosis, previewComplexCorrection } from "../src/domain/correction/correction.js";
import { porosityDefaultsFromDiagnosis, previewPorosity } from "../src/domain/porosity.js";
import { previewSafety, safetyDefaultsFromDiagnosis } from "../src/domain/safety.js";
import { previewToner, tonerDefaultsFromDiagnosis } from "../src/domain/toner.js";
import { salonSkillsForDiagnosis } from "../src/domain/skills.js";

const AS_OF = "2026-12-07";
const completeAllergyTest = {
  status: "noReaction" as const,
  performedAt: "2026-12-01",
  observationCompletedAt: "2026-12-03",
  testedProductRef: "TEST-PRODUCT",
  instructionSourceRef: "CURRENT-MANUFACTURER-INSTRUCTIONS",
  instructionsFollowed: true,
};

function diagnosis(options: {
  target: string;
  currentLevel: number;
  grey?: number;
  resistant?: boolean;
  porosity?: Porosity;
  condition?: HairCondition;
  pigment?: "unclear" | "yellow" | "orange" | "red";
  pigmentIntensity?: "unclear" | "subtle" | "moderate" | "strong";
  history?: ChemicalHistoryEntry[];
  strandTest?: ClientDiagnosis["strandTest"];
  service?: ServiceType;
  length?: Length;
  density?: Density;
  notes?: string;
}): ClientDiagnosis {
  const zone = {
    naturalLevel: options.currentLevel,
    artificialLevel: options.history?.some(entry => entry.treatment === "permanentColor") ? options.currentLevel : null,
    shadeCode: null,
    greyPercent: options.grey ?? 0,
    porosity: options.porosity ?? "medium",
    condition: options.condition ?? "healthy",
    pigmentObservation: {
      dominantFamily: options.pigment ?? "yellow",
      intensity: options.pigmentIntensity ?? "moderate"
    },
    resistantOrCoarse: options.resistant ?? false,
  };
  return {
    schemaVersion: 2,
    service: options.service ?? "fullColor",
    currentSwatchId: `${options.currentLevel}/0`,
    targetSwatchId: options.target,
    length: options.length ?? "medium",
    density: options.density ?? "medium",
    zones: { roots: { ...zone }, midLengths: { ...zone }, ends: { ...zone } },
    chemicalHistory: {
      entries: options.history ?? [{ treatment: "none", occurredAt: null, details: null }],
      completeness: "complete"
    },
    strandTest: options.strandTest ?? "passed",
    allergyAlertTest: completeAllergyTest,
    scalpAssessment: "normal",
    assessmentLighting: "standardized",
    notes: options.notes ?? "",
  };
}

function formulaObservation(value: ClientDiagnosis) {
  const resolution = createDiagnosisInputFromDiagnosis(value, 0);
  return resolution.status === "READY"
    ? { resolution, formula: calculateFormula(resolution.input) }
    : { resolution, formula: null };
}

describe("Final six-client diagnosis-to-preview journeys (read-only audit)", () => {
  it("Client 1 — 70% resistant frontal grey, target 6.0, healthy hair", () => {
    const d = diagnosis({ target: "6/0", currentLevel: 5, grey: 70, resistant: true });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const grey = evaluateGreyCoverage(70, {
      distribution: "FRONT",
      applicationHairState: "DRY",
      applicationDurationMinutes: 35,
      resistantGrey: true,
      previouslyBlackColored: false,
      strandTestCompleted: true,
      coverageShadeCode: "6",
      productLine: "MODA_STYLING",
    }, "6.0");
    const skills = salonSkillsForDiagnosis(d).map(skill => skill.id);
    expect(assessment.status).toBe("ready_for_professional_review");
    expect(bridge.formula).not.toBeNull();
    expect(skills).toContain("SKILL-001");
    expect(skills).toContain("SKILL-002");
    expect(grey.decisions.find(item => item.rule === "AWR-150")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(grey.decisions.find(item => item.rule === "AWR-151")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(grey.decisions.find(item => item.rule === "AWR-153")?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(bridge.formula?.approved_for_formula_execution).toBe(false);
    expect(bridge.formula?.canExport).toBe(false);
    expect(bridge.formula?.canPrint).toBe(false);
  });

  it("Client 2 — black box dye three times, healthy hair, blonde target", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3,
      history: [{ treatment: "permanentColor", occurredAt: "2026-10-01", details: "black box dye; three applications" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const defaults = correctionDefaultsFromDiagnosis(d);
    const correction = previewComplexCorrection(defaults);
    const skills = salonSkillsForDiagnosis(d).map(skill => skill.id);
    const bridge = formulaObservation(d);
    expect(assessment.status).toBe("ready_for_professional_review");
    expect(defaults.previousColor).toBe("BOX_BLACK");
    expect(defaults.previousColorApplications).toBe(3);
    expect(correction.sessions).toBe("TWO_SESSIONS");
    expect(correction.warnings.some(warning => warning.includes("اختبار خصلة"))).toBe(true);
    expect(skills).toContain("SKILL-005");
    expect(skills).toContain("SKILL-003");
    expect(bridge.formula?.route).toBe("COLOR_REMOVER_FIRST");
    expect(correction.approved_for_formula_execution).toBe(false);
    expect(correction.canExport).toBe(false);
    expect(correction.canPrint).toBe(false);
  });

  it("Client 3 — black box dye, high porosity, blonde target", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3, porosity: "high", condition: "porous",
      history: [{ treatment: "permanentColor", occurredAt: "2026-10-01", details: "black box dye" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const defaults = porosityDefaultsFromDiagnosis(d);
    const porosity = previewPorosity({
      porosity: defaults.porosity, hairCondition: defaults.hairCondition,
      elasticityTest: null, lighteningUse: "FULL_HEAD"
    });
    const correction = previewComplexCorrection(correctionDefaultsFromDiagnosis(d));
    const skills = salonSkillsForDiagnosis(d).map(skill => skill.id);
    expect(assessment.status).toBe("ready_for_professional_review");
    expect(defaults.porosity).toBe("HIGH");
    expect(porosity.status).toBe("DRAFT_ADOPTED_INTERNAL_RULE");
    expect(porosity.developerAdjustment?.toVol).toBe(20);
    expect(porosity.checkEveryMinutes).toBe(5);
    expect(correction.sessions).toBe("ASSESS_AFTER_STRAND_TEST");
    expect(skills).toContain("SKILL-005");
    expect(porosity.approved_for_formula_execution).toBe(false);
    expect(porosity.canExport).toBe(false);
    expect(porosity.canPrint).toBe(false);
  });

  it("Client 4 — high porosity after lifting, pale yellow, grey rinse target", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 9, porosity: "high", condition: "porous",
      pigment: "yellow", pigmentIntensity: "subtle",
      service: "tonerAfterLightening", notes: "grey toner after lifting"
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const defaults = tonerDefaultsFromDiagnosis(d);
    const toner = previewToner(defaults);
    const skills = salonSkillsForDiagnosis(d).map(skill => skill.id);
    expect(assessment.status).toBe("ready_for_professional_review");
    expect(defaults.liftedLevel).toBe(9);
    expect(defaults.underlyingYellow).toBe("PALE_YELLOW");
    expect(defaults.target).toBe("GREY");
    expect(toner.status).toBe("DRAFT_ADOPTED_INTERNAL_RULE");
    expect(toner.modaGrams).toBe(30);
    expect(toner.oxidantGrams).toBe(30);
    expect(toner.ratio).toBe("1:1");
    expect(toner.oxidantVol).toBe(10);
    expect(toner.processingTimeMinutes).toEqual([10, 20]);
    expect(toner.checkEveryMinutes).toBe(3);
    expect(toner.stopWhenTargetReached).toBe(true);
    expect(toner.prohibitedOxidantVolumes).toEqual([20, 30, 40]);
    expect(skills).toContain("SKILL-006");
    expect(toner.approved_for_formula_execution).toBe(false);
    expect(toner.canExport).toBe(false);
    expect(toner.canPrint).toBe(false);
  });

  it("Client 5 — old black henna, wants lightening", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3, service: "lightening",
      history: [{ treatment: "henna", occurredAt: "2024-01-01", details: "old black henna" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const defaults = safetyDefaultsFromDiagnosis(d);
    const safety = previewSafety({
      ...defaults, fashionColor: null, wantsFashionColor: false, liftedLevel: null,
      underlyingIsOrange: false, tonerCompleted: false, strandTest: "NOT_DONE",
      serviceIncludesLightening: true,
    });
    expect(assessment.status).toBe("hold_for_professional_assessment");
    expect(defaults.hennaType).toBe("BLACK");
    expect(defaults.hennaLastAppliedAt).toBe("2024-01-01");
    expect(safety.status).toBe("STOP");
    expect(safety.stopReason).toBe("BLACK_HENNA");
    expect(safety.strandTestRequired).toBe(true);
    expect(safety.mixtureAllowedInPreview).toBe(false);
    expect(safety.redWarning).toContain("وقفي");
    expect(safety.approved_for_formula_execution).toBe(false);
    expect(safety.canExport).toBe(false);
    expect(safety.canPrint).toBe(false);
  });

  it("Client 6 — elastic hair, any target colour", () => {
    const d = diagnosis({ target: "6/0", currentLevel: 5, condition: "elasticityConcern" });
    const assessment = assessDiagnosis(d, AS_OF);
    const safetyDefaults = safetyDefaultsFromDiagnosis(d);
    const safety = previewSafety({
      ...safetyDefaults, fashionColor: null, wantsFashionColor: false, liftedLevel: null,
      underlyingIsOrange: false, tonerCompleted: false, strandTest: "NOT_DONE",
      serviceIncludesLightening: true,
    });
    const correction = previewComplexCorrection(correctionDefaultsFromDiagnosis(d));
    const porosityDefaults = porosityDefaultsFromDiagnosis(d);
    const porosity = previewPorosity({
      porosity: porosityDefaults.porosity, hairCondition: porosityDefaults.hairCondition,
      elasticityTest: null, lighteningUse: "FULL_HEAD"
    });
    expect(assessment.status).toBe("ready_for_professional_review");
    expect(safetyDefaults.hairCondition).toBe("ELASTIC");
    expect(safety.status).toBe("STOP");
    expect(safety.strandTestRequired).toBe(true);
    expect(safety.mixtureAllowedInPreview).toBe(false);
    expect(correction.sessions).toBe("STOP");
    expect(porosity.status).toBe("STOP");
    expect(porosity.mixingPlan).toBe("NO_MIXTURE");
    expect(porosity.approved_for_formula_execution).toBe(false);
    expect(porosity.canExport).toBe(false);
    expect(porosity.canPrint).toBe(false);
  });
});
