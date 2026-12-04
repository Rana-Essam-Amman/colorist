import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel6ChampagneBlonde } from "./reel6-champagne-blonde";

describe("Elgon Reel 6 Champagne Blonde rules AWR-210–AWR-214", () => {
  it("checks BASE 10 and each formula code independently while ratio and oxidant remain blocked", () => {
    const result = evaluateReel6ChampagneBlonde();

    expect(result.base).toEqual({ code: "10", status: "VERIFIED_INPUT" });
    expect(result.formulaCodes).toEqual([
      { code: "10/3", status: "BLOCKED_UNKNOWN" },
      { code: "11/1", status: "BLOCKED_UNKNOWN" },
    ]);
    expect(result.mixRatio).toEqual({
      status: "BLOCKED_UNKNOWN", value: null, source: null,
    });
    expect(result.oxidant).toEqual({
      status: "BLOCKED_UNKNOWN", source: null, percent: null, grams: null,
    });
    expect(result.decisions.filter(({ rule }) => rule === "AWR-211"))
      .toHaveLength(2);
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });

  it("records Champagne Blonde as a name only, blocks visual output, and emits the complete Reel 6 trace", () => {
    const caseBase10Formula = evaluateReel6ChampagneBlonde();
    const caseChampagneBlondeNameOnly = evaluateReel6ChampagneBlonde();

    expect(caseChampagneBlondeNameOnly.claimedResult).toEqual({
      name: "Champagne Blonde",
      status: "BLOCKED_UNKNOWN",
      displayColor: null,
      basis: "NAME_ONLY",
    });
    expect(caseChampagneBlondeNameOnly.decisions.find(({ rule }) => rule === "AWR-214"))
      .toMatchObject({ status: "BLOCKED_UNKNOWN" });
    expect(caseChampagneBlondeNameOnly.claimedResult.displayColor).toBeNull();
    expect(caseBase10Formula.mixRatio.status).toBe("BLOCKED_UNKNOWN");
    expect(caseBase10Formula.oxidant.status).toBe("BLOCKED_UNKNOWN");
    expect(caseChampagneBlondeNameOnly.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);

    const trace = {
      case_base_10_plus_10_3_plus_11_1: caseBase10Formula.decisions,
      case_champagne_blonde_name_only: caseChampagneBlondeNameOnly.decisions,
    };
    console.log("REEL6_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("REEL6_TRACE_OUTPUT_END");
  });
});
