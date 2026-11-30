import { describe, expect, it } from "vitest";
import {
  parseFormulaRequestInput,
  parseFormulaRequestOutcome
} from "../../backend/api/src/formula-request-validation.js";

const requestInput = () => ({
  clientRef: "client-ref-0001",
  diagnosisId: "diagnosis-0001",
  serviceKey: "fullColor",
  schemaVersion: 2,
  market: "JO",
  diagnosisSnapshot: {
    schemaVersion: 2,
    service: "fullColor",
    zones: {
      roots: {
        naturalLevel: 6,
        artificialLevel: null,
        greyPercent: 0,
        porosity: "medium",
        condition: "healthy"
      }
    }
  }
});

const appliedOutcome = () => ({
  disposition: "applied",
  actualWork: {
    zones: [{
      zone: "roots",
      products: [
        { productCode: "ELGON-SHADE-6", amountGrams: 30, purpose: "shade" },
        { productCode: "ELGON-OXIDANT", amountGrams: 30, purpose: "oxidant" }
      ],
      developerLabel: "fixture-only",
      processingMinutes: 30,
      applicationOrder: 1
    }]
  },
  observedResult: {
    zones: [{
      zone: "roots",
      observedShade: "fixture-7",
      observedLevel: 7,
      evenness: "even",
      coverage: "full",
      conditionAfterService: "unchanged",
      targetAttainment: "met"
    }],
    professionalAssessment: "metTarget",
    clientSatisfaction: "satisfied"
  }
});

describe("formula request validation", () => {
  it("accepts a structured, pseudonymous diagnosis request", () => {
    expect(parseFormulaRequestInput(requestInput())).not.toBeNull();
  });

  it("rejects direct identifiers and free-text notes from diagnosis snapshots", () => {
    expect(parseFormulaRequestInput({
      ...requestInput(),
      diagnosisSnapshot: { ...requestInput().diagnosisSnapshot, clientPhone: "0790000000" }
    })).toBeNull();
    expect(parseFormulaRequestInput({
      ...requestInput(),
      diagnosisSnapshot: { ...requestInput().diagnosisSnapshot, notes: "client details" }
    })).toBeNull();
  });

  it("rejects unknown top-level request fields rather than silently storing them", () => {
    expect(parseFormulaRequestInput({
      ...requestInput(),
      formula: { invented: true }
    })).toBeNull();
  });

  it("accepts actual product use and an observed result for every worked zone", () => {
    expect(parseFormulaRequestOutcome(appliedOutcome())).not.toBeNull();
  });

  it("rejects an outcome that omits actual work or leaves a worked zone unobserved", () => {
    const input = appliedOutcome();
    expect(parseFormulaRequestOutcome({
      ...input,
      actualWork: { zones: [] }
    })).toBeNull();
    expect(parseFormulaRequestOutcome({
      ...input,
      observedResult: { ...input.observedResult, zones: [] }
    })).toBeNull();
  });

  it("rejects invalid quantities, duplicate zones and free-text identifiers", () => {
    const input = appliedOutcome();
    const firstZone = input.actualWork.zones[0];
    if (!firstZone) throw new Error("test fixture must include one actual-work zone");
    const actualWork = {
      ...input.actualWork,
      zones: [{
        ...firstZone,
        products: [{ productCode: "shade", amountGrams: -1, purpose: "shade" }]
      }]
    };
    expect(parseFormulaRequestOutcome({ ...input, actualWork })).toBeNull();
    expect(parseFormulaRequestOutcome({
      ...input,
      actualWork: {
        zones: [{ ...firstZone, developerLabel: "person@example.com" }]
      }
    })).toBeNull();
    expect(parseFormulaRequestOutcome({
      ...input,
      actualWork: {
        zones: [
          firstZone,
          { ...firstZone, applicationOrder: 2 }
        ]
      }
    })).toBeNull();
  });

  it("requires a typed reason for not-applied closure", () => {
    expect(parseFormulaRequestOutcome({
      disposition: "not_applied",
      reason: "service_deferred"
    })).toEqual({
      disposition: "not_applied",
      reason: "service_deferred"
    });
    expect(parseFormulaRequestOutcome({
      disposition: "not_applied",
      reason: "formula_not_issued"
    })).toEqual({
      disposition: "not_applied",
      reason: "formula_not_issued"
    });
    expect(parseFormulaRequestOutcome({
      disposition: "not_applied",
      reason: "some free text"
    })).toBeNull();
  });
});
