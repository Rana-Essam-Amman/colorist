import { describe, expect, it } from "vitest";
import { buildCanonicalCaseInput } from "../../src/app/canonical-case-input-adapter.js";
import { validateExpertDecisionContext } from "../../src/app/expert-decision-context.js";
import type { CurrentHairDiagnosis } from "../../src/app/current-hair-diagnosis.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import type { ReferenceMatchResult } from "../../src/app/reference-look-matching.js";

const zone: CurrentHairDiagnosis["zones"]["root"] = {
  currentLevel: 5, naturalLevel: 5, greyPercent: 0, resistantGrey: "NO",
  existingColor: "NATURAL", porosity: "UNKNOWN", elasticity: "GOOD",
  damage: "NONE", banding: "NONE", confidence: 1,
};
const diagnosis: CurrentHairDiagnosis = {
  schemaVersion: 1, diagnosisId: "case5_assumed_diagnosis",
  createdAt: "2027-01-01T10:00:00Z", provenanceKind: "HUMAN_EMPLOYEE",
  adapterId: null, adapterVersion: null, employeeConfirmed: true,
  confirmedAt: "2027-01-01T10:00:00Z",
  zones: { root: { ...zone }, mid: { ...zone }, ends: { ...zone }, faceFrame: { ...zone } },
  global: {
    hairLength: "MEDIUM", strandThickness: "UNKNOWN", density: "UNKNOWN",
    scalpSensitivity: "NONE", previousChemicalServices: ["UNKNOWN"],
    lastChemicalServiceWeeksAgo: null, allergyTestStatus: "UNKNOWN",
  },
};
const employeeInput: EmployeeInputValues = {
  hairHistory: "NATURAL", currentShadeCode: "5", targetLevel: "6.9",
  targetReflection: "COPPER_BEIGE", greyPercentage: 0, porosity: "NORMAL",
};
const referenceMatch: ReferenceMatchResult = {
  status: "NO_ELIGIBLE_LABELS", matches: [], totalLabels: 0,
  eligibleLabels: 0, excludedHoldout: 0, excludedNotConfirmed: 0, excludedDuplicate: 0,
};

function build(porosity: EmployeeInputValues["porosity"] = "NORMAL") {
  return buildCanonicalCaseInput({
    employeeInput: { ...employeeInput, porosity },
    diagnosisReadings: diagnosis,
    targetSummary: {
      source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null, level: 6.9,
      targetDepthRange: { min: 6.8, max: 7.0 },
      reflections: [], warmth: "WARM", saturation: "MEDIUM",
      contrast: "LOW", employeeConfirmed: true,
    },
    targetAppearance: {
      primaryReflectionFamily: "COPPER",
      primaryIntensityPercent: { min: 35, max: 40 },
      secondaryReflectionFamily: "BEIGE",
      secondaryIntensityPercent: null,
      shine: "HIGH",
    },
    referenceMatch, greyStrategy: "NO_COVERAGE",
    constraints: { allowBleach: "NO", allowPermanentColor: "YES", strandTestStatus: "NOT_DONE", maxProcessingMinutes: null },
    contextId: "canonical_case_5", createdAt: "2027-01-01T10:10:00Z",
  });
}

describe("Canonical Case Input Adapter", () => {
  it("maps NORMAL to MEDIUM, preserves TargetAppearance, and does not change execution gates", () => {
    const result = build();
    expect(result.context.diagnosis.zones.root.porosity).toBe("MEDIUM");
    expect(result.context.diagnosis.zones.ends.porosity).toBe("MEDIUM");
    expect(result.assumptions).toEqual([{
      code: "GLOBAL_POROSITY_APPLIED_TO_ALL_ZONES",
      source: "employeeInput.porosity",
      appliedTo: ["root", "mid", "ends", "faceFrame"],
    }]);
    expect(result.context.targetSummary.targetDepthRange).toEqual({ min: 6.8, max: 7.0 });
    expect(result.context.targetSummary.targetAppearance).toEqual({
      primaryReflectionFamily: "COPPER",
      primaryIntensityPercent: { min: 35, max: 40 },
      secondaryReflectionFamily: "BEIGE",
      secondaryIntensityPercent: null,
      shine: "HIGH",
    });
    expect(result.context.diagnosis.global.strandThickness).toBe("UNKNOWN");
  });

  it("rejects invalid depth ranges, out-of-range central levels, and unknown range fields", () => {
    const context = build().context;
    const reversed = validateExpertDecisionContext({
      ...context,
      targetSummary: { ...context.targetSummary, targetDepthRange: { min: 7.1, max: 6.9 } },
    });
    expect(reversed.valid).toBe(false);
    const outsideScale = validateExpertDecisionContext({
      ...context,
      targetSummary: { ...context.targetSummary, targetDepthRange: { min: 0.9, max: 7.0 } },
    });
    expect(outsideScale.valid).toBe(false);
    const outsideRange = validateExpertDecisionContext({
      ...context,
      targetSummary: { ...context.targetSummary, level: 7.1 },
    });
    expect(outsideRange.valid).toBe(false);
    const unknownField = validateExpertDecisionContext({
      ...context,
      targetSummary: { ...context.targetSummary, targetDepthRange: { min: 6.8, max: 7.0, note: "unrecognized" } },
    });
    expect(unknownField.valid).toBe(false);
  });

  it("keeps UNKNOWN porosity unknown", () => {
    const result = build("UNKNOWN");
    expect(result.context.diagnosis.zones.root.porosity).toBe("UNKNOWN");
  });


  it("does not infer powder bleach from PREVIOUSLY_LIGHTENED without an exact diagnosis", () => {
    const result = buildCanonicalCaseInput({
      employeeInput: { ...employeeInput, hairHistory: "PREVIOUSLY_LIGHTENED" },
      diagnosisReadings: diagnosis,
      targetSummary: {
        source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null, level: 6.9,
        targetDepthRange: { min: 6.8, max: 7.0 },
        reflections: [], warmth: "WARM", saturation: "MEDIUM", contrast: "LOW", employeeConfirmed: true,
      },
      targetAppearance: {
        primaryReflectionFamily: "COPPER", primaryIntensityPercent: { min: 35, max: 40 },
        secondaryReflectionFamily: "BEIGE", secondaryIntensityPercent: null, shine: "HIGH",
      },
      referenceMatch, greyStrategy: "NO_COVERAGE",
      constraints: { allowBleach: "NO", allowPermanentColor: "YES", strandTestStatus: "NOT_DONE", maxProcessingMinutes: null },
      contextId: "canonical_case_lightened_unknown", createdAt: "2027-01-01T10:10:00Z",
    });
    expect(result.context.diagnosis.global.previousChemicalServices).toEqual(["UNKNOWN"]);
  });

  it("preserves exact diagnosis services for PREVIOUSLY_LIGHTENED without inferring the method", () => {
    const detailedDiagnosis: CurrentHairDiagnosis = {
      ...diagnosis,
      global: { ...diagnosis.global, previousChemicalServices: ["BLEACH"] },
    };
    const result = buildCanonicalCaseInput({
      employeeInput: { ...employeeInput, hairHistory: "PREVIOUSLY_LIGHTENED" },
      diagnosisReadings: detailedDiagnosis,
      targetSummary: {
        source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null, level: 6.9,
        targetDepthRange: { min: 6.8, max: 7.0 },
        reflections: [], warmth: "WARM", saturation: "MEDIUM", contrast: "LOW", employeeConfirmed: true,
      },
      targetAppearance: {
        primaryReflectionFamily: "COPPER", primaryIntensityPercent: { min: 35, max: 40 },
        secondaryReflectionFamily: "BEIGE", secondaryIntensityPercent: null, shine: "HIGH",
      },
      referenceMatch, greyStrategy: "NO_COVERAGE",
      constraints: { allowBleach: "NO", allowPermanentColor: "YES", strandTestStatus: "NOT_DONE", maxProcessingMinutes: null },
      contextId: "canonical_case_lightened_diagnosed", createdAt: "2027-01-01T10:10:00Z",
    });
    expect(result.context.diagnosis.global.previousChemicalServices).toEqual(["BLEACH"]);
  });

  it("preserves explicit Expert chemical-service detail when employee history is broad", () => {
    const detailedDiagnosis: CurrentHairDiagnosis = {
      ...diagnosis,
      global: { ...diagnosis.global, previousChemicalServices: ["BLEACH"] },
    };
    const result = buildCanonicalCaseInput({
      employeeInput: { ...employeeInput, hairHistory: "PREVIOUSLY_COLORED" },
      diagnosisReadings: detailedDiagnosis,
      targetSummary: {
        source: "EMPLOYEE_DESCRIPTION", targetReferenceId: null, level: 6.9,
        reflections: [], warmth: "WARM", saturation: "MEDIUM",
        contrast: "LOW", employeeConfirmed: true,
      },
      targetAppearance: {
        primaryReflectionFamily: "COPPER",
        primaryIntensityPercent: { min: 35, max: 40 },
        secondaryReflectionFamily: "BEIGE",
        secondaryIntensityPercent: null,
        shine: "HIGH",
      },
      referenceMatch, greyStrategy: "NO_COVERAGE",
      constraints: { allowBleach: "NO", allowPermanentColor: "YES", strandTestStatus: "NOT_DONE", maxProcessingMinutes: null },
      contextId: "canonical_case_history", createdAt: "2027-01-01T10:10:00Z",
    });
    expect(result.context.diagnosis.global.previousChemicalServices).toEqual(["BLEACH"]);
  });

  it("does not fabricate unavailable thickness, zone readings, or reflection codes", () => {
    const result = build();
    expect(result.context.diagnosis.global.strandThickness).toBe("UNKNOWN");
    expect(result.context.targetSummary.reflections).toEqual([]);
    expect(result.unmappedEmployeeFields.some((field) => field.includes("targetReflection") && field.includes("not converted to reflection codes"))).toBe(true);
  });
});
