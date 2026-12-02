import { describe, expect, it } from "vitest";
import {
  APPROVED_FOR_FORMULA_EXECUTION,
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
  naturalLevel: "6",
  whiteHairPercentage: 30,
  desiredLevel: "7",
  tone: "Ash",
  evidence: completeEvidence,
};

describe("experimental formula engine", () => {
  it("keeps official execution disabled and returns field-level UNKNOWN values", () => {
    const result = evaluateExperimentalFormula(validInput);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(result.formula).not.toBeNull();
    expect(result.formula?.targetDyeGrams.status).toBe("UNKNOWN");
    expect(result.formula?.naturalDyeGrams.status).toBe("UNKNOWN");
    expect(result.formula?.correctorGrams.status).toBe("UNKNOWN");
    expect(result.formula?.oxidantGrams.status).toBe("UNKNOWN");
    expect(result.formula?.oxidantStrength.status).toBe("UNKNOWN");
    expect(result.notice).toBe(EXPERIMENTAL_NOTICE);
  });

  it("calculates only the AWR-001 fashion-shade range at a 60g total", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 60 });
    expect(result.formula?.targetDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 40, maxGrams: 45, source: "AWR-001" });
    expect(result.formula?.naturalDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 15, maxGrams: 20, source: "AWR-001" });
    expect(result.formula?.oxidantGrams.status).toBe("UNKNOWN");
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("scales the AWR-001 fashion split without choosing between the source's alternatives", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 30 });
    expect(result.formula?.targetDyeGrams).toMatchObject({ minGrams: 20, maxGrams: 22.5 });
    expect(result.formula?.naturalDyeGrams).toMatchObject({ minGrams: 7.5, maxGrams: 10 });
  });

  it("uses zero additional natural dye for a natural target under AWR-001", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "NATURAL", totalDyeGrams: 60 });
    expect(result.formula?.targetDyeGrams).toEqual({ status: "CALCULATED", grams: 60, source: "AWR-001" });
    expect(result.formula?.naturalDyeGrams).toEqual({ status: "CALCULATED", grams: 0, source: "AWR-001" });
  });

  it("rejects missing inputs and invalid total dye mass", () => {
    const missing = evaluateExperimentalFormula({ naturalLevel: "", whiteHairPercentage: 30, desiredLevel: "", tone: "" });
    expect(missing.status).toBe("INVALID_INPUT");
    expect(missing.formula).toBeNull();
    const badMass = evaluateExperimentalFormula({ ...validInput, totalDyeGrams: 0 });
    expect(badMass.inputErrors).toContain("TOTAL_DYE_GRAMS_MUST_BE_POSITIVE");
    expect(badMass.formula).toBeNull();
  });

  it.each([-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid white-hair percentage %s", (percentage) => {
    const result = evaluateExperimentalFormula({ ...validInput, whiteHairPercentage: percentage });
    expect(result.status).toBe("INVALID_INPUT");
    expect(result.inputErrors).toContain("WHITE_HAIR_PERCENTAGE_OUT_OF_RANGE");
    expect(result.formula).toBeNull();
  });

  it("keeps all eight gates as official execution controls, not experimental calculation blockers", () => {
    const result = evaluateExperimentalFormula(validInput);
    expect(result.gates).toHaveLength(8);
    expect(result.missingGates).toEqual([]);
    const withoutEvidence = evaluateExperimentalFormula({ naturalLevel: validInput.naturalLevel, whiteHairPercentage: validInput.whiteHairPercentage, desiredLevel: validInput.desiredLevel, tone: validInput.tone });
    expect(withoutEvidence.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(withoutEvidence.missingGates).toHaveLength(7);
    expect(withoutEvidence.formula).not.toBeNull();
    expect(withoutEvidence.approvedForFormulaExecution).toBe(false);
  });

  it("does not infer AWR-001 arithmetic when shade class, total mass, or supported grey range is absent", () => {
    const noClass = evaluateExperimentalFormula({ ...validInput, totalDyeGrams: 60 });
    const noMass = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION" });
    const outOfRuleRange = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 60, whiteHairPercentage: 41 });
    for (const result of [noClass, noMass, outOfRuleRange]) {
      expect(result.formula).not.toBeNull();
      expect(result.formula?.targetDyeGrams.status).toBe("UNKNOWN");
      expect(result.formula?.naturalDyeGrams.status).toBe("UNKNOWN");
    }
  });
});
