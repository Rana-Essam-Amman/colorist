import { describe, expect, it } from "vitest";
import {
  APPROVED_FOR_FORMULA_EXECUTION,
  BLOCKED_NOTICE,
  EXPERIMENTAL_NOTICE,
  evaluateExperimentalFormula,
  type ExperimentalFormulaInput,
  type FormulaGateEvidence,
} from "./experimental-formula-engine";

const completeEvidence: FormulaGateEvidence = {
  exactProductIdentity: "Product identity evidence",
  validShadeIdentity: "Shade identity evidence",
  chemicalAndColourHistory: "History evidence",
  sectionMappingAndBanding: "Section mapping evidence",
  hairConditionAndDamage: "Condition evidence",
  whiteHairDistribution: "Distribution evidence",
  exactFormulaAndProcessingInstructions: "Existing source evidence",
};

const validInput: ExperimentalFormulaInput = {
  naturalLevel: "NL supplied",
  whiteHairPercentage: 30,
  desiredLevel: "DL supplied",
  tone: "Tone supplied",
  evidence: completeEvidence,
};

describe("experimental formula engine", () => {
  it("keeps execution disabled and never returns a formula", () => {
    const result = evaluateExperimentalFormula(validInput);

    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.status).toBe("BLOCKED");
    expect(result.formula).toBeNull();
    expect(result.notice).toBe(EXPERIMENTAL_NOTICE);
    expect(result.message).toBe(BLOCKED_NOTICE);
  });

  it("requires the four requested inputs", () => {
    const result = evaluateExperimentalFormula({
      naturalLevel: "",
      whiteHairPercentage: 30,
      desiredLevel: "",
      tone: "",
    });

    expect(result.inputValid).toBe(false);
    expect(result.inputErrors).toEqual(
      expect.arrayContaining(["NL_REQUIRED", "DL_REQUIRED", "TONE_REQUIRED"]),
    );
    expect(result.status).toBe("BLOCKED");
    expect(result.formula).toBeNull();
  });

  it.each([-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid white-hair percentage: %s",
    (percentage) => {
      const result = evaluateExperimentalFormula({
        ...validInput,
        whiteHairPercentage: percentage,
      });

      expect(result.inputValid).toBe(false);
      expect(result.inputErrors).toContain("WHITE_HAIR_PERCENTAGE_OUT_OF_RANGE");
      expect(result.status).toBe("BLOCKED");
    },
  );

  it("marks every missing evidence gate as missing", () => {
    const result = evaluateExperimentalFormula({
      naturalLevel: "NL",
      whiteHairPercentage: 30,
      desiredLevel: "DL",
      tone: "Tone",
    });

    expect(result.gates).toHaveLength(8);
    expect(result.missingGates).toHaveLength(7);
    expect(result.gates.filter((gate) => gate.status === "MISSING")).toHaveLength(7);
    expect(result.formula).toBeNull();
  });

  it("records supplied evidence for all eight gates without treating it as validation", () => {
    const result = evaluateExperimentalFormula(validInput);

    expect(result.gates).toHaveLength(8);
    expect(result.missingGates).toEqual([]);
    expect(result.gates.every((gate) => gate.status === "PROVIDED")).toBe(true);
    expect(result.status).toBe("BLOCKED");
    expect(result.formula).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("does not infer formula quantities from NL, grey percentage, DL, or tone", () => {
    const result = evaluateExperimentalFormula({
      ...validInput,
      naturalLevel: "6",
      whiteHairPercentage: 40,
      desiredLevel: "7",
      tone: "Ash",
    });

    expect(result.formula).toBeNull();
    expect(result.status).toBe("BLOCKED");
  });
});
