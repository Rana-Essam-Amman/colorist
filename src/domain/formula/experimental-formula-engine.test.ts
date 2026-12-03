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
    expect(result.formula?.oxidantStrength.status).toBe("CALCULATED");
    expect(result.notice).toBe(EXPERIMENTAL_NOTICE);
  });

  it("calculates only the AWR-001 fashion-shade range at a 60g total", () => {
    const result = evaluateExperimentalFormula({ ...validInput, shadeClass: "FASHION", totalDyeGrams: 60 });
    expect(result.formula?.targetDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 40, maxGrams: 45, source: "AWR-001" });
    expect(result.formula?.naturalDyeGrams).toEqual({ status: "CALCULATED_RANGE", minGrams: 15, maxGrams: 20, source: "AWR-001" });
    expect(result.formula?.oxidantGrams.status).toBe("CALCULATED");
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

  it("emits the actual AWR trace including the read-only AWR-019 layer for the supplied NL 5 / 30% grey / DL 7 / 7.1 / orange / medium case", () => {
    const caseInput: ExperimentalFormulaInput = {
      naturalLevel: "5",
      whiteHairPercentage: 30,
      desiredLevel: "7",
      tone: "7.1",
      unwantedUndertone: "ORANGE",
      correctorIntensity: "MEDIUM",
    };

    const result = evaluateExperimentalFormula(caseInput);
    const trace = result.formula?.trace;

    expect(result.status).toBe("EXPERIMENTAL_PARTIAL");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(trace).toHaveLength(13);
    expect(trace?.map(({ step, rule }) => [step, rule])).toEqual([
      [1, "AWR-013"],
      [2, "AWR-018"],
      [3, "AWR-001"],
      [4, "AWR-001"],
      [5, "AWR-016"],
      [6, "AWR-016"],
      [7, "AWR-016"],
      [8, "AWR-017"],
      [9, "AWR-017"],
      [10, "AWR-019"],
      [11, "AWR-019"],
      [12, "AWR-019"],
      [13, "AWR-019"],
    ]);
    expect(trace?.[0]?.detail).toBe("فرق الرفع = 2 (DL 7 - NL 5)");
    expect(trace?.[1]?.detail).toBe("الأوكسي = 20 Vol");
    expect(trace?.[4]?.detail).toBe("لون المصحح = أزرق (BLUE).");
    expect(trace?.[5]?.detail).toBe("كمية المصحح = 3-4غ.");
    expect(trace?.[7]?.detail).toContain("UNKNOWN");
    expect(trace?.[8]?.detail).toBe("مجموع الخلطة = UNKNOWN.");
    expect(JSON.stringify(trace)).toContain('"step":12,"rule":"AWR-019"');

    // CI output is the trace returned by the engine, not a hand-authored expected trace.
    console.log("ENGINE_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace, null, 2));
    console.log("ENGINE_TRACE_OUTPUT_END");
  });

  it("keeps AWR-019 comparison findings separate from Elgon formula amounts", () => {
    const baseline = evaluateExperimentalFormula({
      naturalLevel: "5", whiteHairPercentage: 30, desiredLevel: "7", tone: "7.1",
    });
    const compared = evaluateExperimentalFormula({
      naturalLevel: "5", whiteHairPercentage: 30, desiredLevel: "7", tone: "7.1",
      comparisonTones: ["7.4"],
    });

    expect(compared.generalUnderstanding.conflicts).toHaveLength(1);
    expect(compared.formula?.targetDyeGrams).toEqual(baseline.formula?.targetDyeGrams);
    expect(compared.formula?.naturalDyeGrams).toEqual(baseline.formula?.naturalDyeGrams);
    expect(compared.formula?.correctorGrams).toEqual(baseline.formula?.correctorGrams);
    expect(compared.formula?.oxidantGrams).toEqual(baseline.formula?.oxidantGrams);
    expect(compared.approvedForFormulaExecution).toBe(false);
  });

});
