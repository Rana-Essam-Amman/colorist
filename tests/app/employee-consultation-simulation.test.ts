import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmployeeConsultationSimulation from "../../src/app/EmployeeConsultationSimulation.js";
import {
  simulateEmployeeConsultationShadow, type ConsultationSimulationDraft, type ConsultationZoneDraft,
} from "../../src/app/employee-consultation-simulation-adapter.js";
function zone(overrides: Partial<ConsultationZoneDraft> = {}): ConsultationZoneDraft {
  return {
    zoneId: "roots", enabled: true, targetLevel: "6.8", primaryReflection: "4",
    secondaryReflection: "3", mutingReflection: "8", saturation: "medium-low",
    currentLevel: "5", greyPercentage: "0", dyeHistory: "NATURAL",
    previousLightening: "NO", porosity: "NORMAL", damage: "HEALTHY", ...overrides,
  };
}
function draft(zones: readonly ConsultationZoneDraft[], pattern: ConsultationSimulationDraft["pattern"] = "GLOBAL"): ConsultationSimulationDraft {
  return { confirmed: true, pattern, zones };
}
describe("V0.5.1 employee consultation simulation Shadow adapter", () => {
  it("runs a natural copper consultation through the orchestrator and returns candidates and estimates without grams", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone()]));
    expect(outcome.errors).toEqual([]);
    expect(outcome.result?.zones[0]?.serviceDecision.action).toBe("LIFT_AND_DEPOSIT");
    expect(outcome.result?.zones[0]?.formulaCandidates.candidates.length).toBeGreaterThan(0);
    expect(outcome.result?.zones[0]?.directionalEstimates.length).toBeGreaterThan(0);
    expect(outcome.result?.approvedForFormulaExecution).toBe(false);
    expect(outcome.result?.summary.executionAllowed).toBe(false);
    expect(outcome.result?.zones[0]?.formulaCandidates.candidates.every((candidate) =>
      candidate.components.every((part) => part.grams === null))).toBe(true);
  });
  it("holds candidate generation when porosity is unknown and requires a strand test", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone({ porosity: "UNKNOWN" })]));
    expect(outcome.result?.zones[0]?.serviceDecision.action).toBe("STRAND_TEST_FIRST");
    expect(outcome.result?.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
    expect(outcome.result?.zones[0]?.directionalEstimates).toEqual([]);
  });
  it("keeps high-grey FULL_COVERAGE as an incomplete family with unresolved Natural", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone({ greyPercentage: "80", greyStrategy: "FULL_COVERAGE" })]));
    const root = outcome.result?.zones[0];
    expect(outcome.result?.summary.overallStatus).toBe("INCOMPLETE_FAMILY");
    expect(root?.formulaCandidates.status).toBe("GENERATED_INCOMPLETE_FAMILY");
    expect(root?.formulaCandidates.candidates[0]?.unresolvedComponents).toContainEqual({
      role: "NATURAL", ratio: null, reason: "NATURAL_RATIO_DISPUTED",
    });
    expect(root?.directionalEstimates[0]?.greyCoverageRisk).toBe("UNCONFIRMED");
  });
  it("waits for the Balayage ends lightening result and returns no candidate there", () => {
    const zones = [
      zone({ zoneId: "roots", targetLevel: "5", currentLevel: "7" }),
      zone({ zoneId: "mid-lengths", targetLevel: "7", currentLevel: "6" }),
      zone({ zoneId: "ends", targetLevel: "8", currentLevel: "5" }),
      zone({ zoneId: "face-frame", targetLevel: "7", currentLevel: "6" }),
    ];
    const outcome = simulateEmployeeConsultationShadow(draft(zones, "BALAYAGE"));
    const ends = outcome.result?.zones.find((item) => item.diagnosis.zoneId === "ends");
    expect(outcome.result?.summary.overallStatus).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(ends?.formulaCandidates.status).toBe("LIGHTENING_RESULT_REQUIRED");
    expect(ends?.formulaCandidates.candidates).toHaveLength(0);
    expect(ends?.directionalEstimates).toEqual([]);
  });
  it("routes previously coloured dark hair to corrective consultation with zero candidates", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone({
      targetLevel: "9", primaryReflection: "1", secondaryReflection: "2",
      currentLevel: "5", dyeHistory: "PREVIOUSLY_COLORED", porosity: "NORMAL",
    })]));
    expect(outcome.result?.summary.overallStatus).toBe("CORRECTIVE_CONSULTATION");
    expect(outcome.result?.zones[0]?.serviceDecision.action).toBe("CORRECTIVE_CONSULTATION");
    expect(outcome.result?.zones[0]?.formulaCandidates.candidates).toHaveLength(0);
  });
  it("rebuilds through the orchestrator when target or diagnosis changes", () => {
    const first = simulateEmployeeConsultationShadow(draft([zone()])).result;
    const changedTarget = simulateEmployeeConsultationShadow(draft([zone({ targetLevel: "8.2" })])).result;
    const changedDiagnosis = simulateEmployeeConsultationShadow(draft([zone({ currentLevel: "7.5" })])).result;
    expect(changedTarget?.zones[0]?.targetProfile.targetLevel).toBe(8.2);
    expect(changedDiagnosis?.zones[0]?.diagnosis.currentLevel).toBe(7.5);
    expect(changedTarget?.zones[0]?.serviceDecision.action).not.toBe(first?.zones[0]?.serviceDecision.action);
  });
  it("keeps unprovided zones explicit and does not invent target or diagnosis values", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone()]));
    expect(outcome.result?.summary.unprovidedZones).toEqual(["mid-lengths", "ends", "face-frame"]);
    expect(outcome.result?.zones).toHaveLength(1);
  });
  it("enforces explicit target confirmation and reports invalid values without a partial result", () => {
    const unconfirmed = simulateEmployeeConsultationShadow({ ...draft([zone()]), confirmed: false });
    const invalid = simulateEmployeeConsultationShadow(draft([zone({ targetLevel: "11", primaryReflection: "10" })]));
    expect(unconfirmed.result).toBeNull();
    expect(unconfirmed.errors).toContain("أكدي أن ملف الهدف هو الهدف المطلوب قبل المحاكاة.");
    expect(invalid.result).toBeNull();
    expect(invalid.errors).toHaveLength(2);
  });
  it("keeps the underlying warmth optional and preserves execution closure", () => {
    const outcome = simulateEmployeeConsultationShadow(draft([zone({ underlyingWarmth: "HIGH", primaryReflection: "1" })]));
    expect(outcome.result?.zones[0]?.underlyingWarmth).toBe("HIGH");
    expect(outcome.result?.approvedForFormulaExecution).toBe(false);
    expect(outcome.result?.summary.approvedForFormulaExecution).toBe(false);
    expect(outcome.result?.summary.developerVol).toBeNull();
    expect(outcome.result?.summary.developerGrams).toBeNull();
    expect(outcome.result?.summary.componentGrams).toBeNull();
    expect(outcome.result?.executionAllowed).toBe(false);
    expect(outcome.result?.exportAllowed).toBe(false);
    expect(outcome.result?.printAllowed).toBe(false);
  });
});

describe("V0.5.1 employee consultation screen safety", () => {
  it("shows Shadow calibration and closed-gate badges without execution or output actions", () => {
    const html = renderToStaticMarkup(createElement(EmployeeConsultationSimulation));
    expect(html).toContain("SHADOW");
    expect(html).toContain("UNCALIBRATED");
    expect(html).toContain("التنفيذ مغلق");
    expect(html).not.toMatch(/اعتماد خلطة|تنفيذ الخلطة|تصدير|طباعة|Export|Print/);
    expect(html).not.toMatch(/developerVol|developerGrams|Developer|غرام/);
  });
});
