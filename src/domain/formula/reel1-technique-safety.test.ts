import { describe, expect, it } from "vitest";
import { evaluateReel1Technique } from "./reel1-technique-safety";
import { evaluateExperimentalFormula } from "./experimental-formula-engine";

describe("Elgon Reel 1 safety rules AWR-160–AWR-164", () => {
  it("blocks undocumented 4.1 before lightening without issuing a honey warning", () => {
    const result = evaluateReel1Technique({
      beforeLighteningNeutralization: true,
      selectedShadeCodes: ["4.1"],
    });
    const smoke = result.decisions[0];
    expect(smoke).toMatchObject({ rule: "AWR-160", status: "BLOCKED_UNKNOWN" });
    expect(smoke?.detail).toContain("4.1");
    expect(smoke?.detail).toContain("غير موثق");
    expect(smoke?.status).not.toBe("WARNING");
    expect(result.executionAuthorized).toBe(false);
  });

  it("verifies 4.3 + 4.0 separately while blocking ratio and GOLDEN correction", () => {
    const result = evaluateExperimentalFormula({
      naturalLevel: "4",
      whiteHairPercentage: 0,
      desiredLevel: "4",
      tone: "4.3",
      reel1Technique: { selectedShadeCodes: ["4.3", "4.0"], manualOxidant: "20 Vol" },
    });
    const reel1 = result.reel1Technique;
    const trace = result.formula?.trace;
    const reel1Trace = trace?.filter(({ rule }) =>
      rule === "AWR-160" ||
      rule === "AWR-161" ||
      rule === "AWR-162" ||
      rule === "AWR-163" ||
      rule === "AWR-164"
    );
    expect(reel1?.decisions.map(({ rule, status }) => ({ rule, status }))).toEqual([
      { rule: "AWR-160", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-161", status: "VERIFIED_INPUT" },
      { rule: "AWR-162", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-163", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-164", status: "VERIFIED_INPUT" },
    ]);
    expect(reel1?.decisions[1]?.detail).toContain("4.3");
    expect(reel1?.decisions[1]?.detail).toContain("4.0");
    expect(reel1?.decisions[2]?.detail).toContain("النسبة غير محسوبة");
    expect(reel1?.decisions[3]?.detail).toContain("GOLDEN");
    expect(reel1?.decisions[3]?.detail).toContain("لا مساواة مع YELLOW ولا اختيار VIOLET");
    expect(reel1?.decisions[4]?.detail).toContain("مدخل يدوي فقط");
    expect(reel1?.decisions[4]?.detail).toContain("AWR-017");
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(reel1?.executionAuthorized).toBe(false);
    expect(reel1Trace?.map(({ rule }) => rule)).toEqual([
      "AWR-160", "AWR-161", "AWR-162", "AWR-163", "AWR-164",
    ]);
    console.log("REEL1_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(reel1Trace));
    console.log("REEL1_TRACE_OUTPUT_END");
  });
});
