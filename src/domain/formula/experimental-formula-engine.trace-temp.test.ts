import { expect, it } from "vitest";
import { evaluateExperimentalFormula } from "./experimental-formula-engine";

it("TEMPORARY TRACE EXECUTION — sample NL5 / grey30 / DL7 / tone7.1 / orange / medium", () => {
  const result = evaluateExperimentalFormula({
    naturalLevel: "5",
    whiteHairPercentage: 30,
    desiredLevel: "7",
    tone: "7.1",
    shadeClass: "FASHION",
    totalDyeGrams: 60,
    unwantedUndertone: "ORANGE",
    correctorIntensity: "MEDIUM",
  });
  console.log("ENGINE_TRACE_OUTPUT", JSON.stringify(result.formula?.trace, null, 2));
  expect(result.approvedForFormulaExecution).toBe(false);
  expect(result.formula?.trace).toHaveLength(9);
  expect(result.formula?.oxidantStrength).toEqual({ status: "CALCULATED", vol: 20, source: "AWR-018" });
  expect(result.formula?.oxidantGrams).toEqual({ status: "CALCULATED", grams: 60, source: "AWR-017" });
});
