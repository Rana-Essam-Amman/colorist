import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel5Base10Toning } from "./reel5-base10-toning";

describe("Elgon Reel 5 BASE 10 + Toning rules AWR-200–AWR-204", () => {
  it("verifies BASE 10 and independently evaluates TONING 11.1 while oxidant remains blocked", () => {
    const result = evaluateReel5Base10Toning({ baseCode: "10", toningCode: "11.1" });

    expect(result.base).toEqual({ code: "10", status: "VERIFIED_INPUT" });
    expect(result.toningCodeEvidence).toEqual([
      { code: "11.1", status: "BLOCKED_UNKNOWN" },
      { code: "12", status: "BLOCKED_UNKNOWN" },
      { code: "5.56", status: "BLOCKED_UNKNOWN" },
      { code: "12.71", status: "BLOCKED_UNKNOWN" },
    ]);
    expect(result.selectedToning).toEqual({ code: "11.1", status: "BLOCKED_UNKNOWN" });
    expect(result.quantity.status).toBe("BLOCKED_UNKNOWN");
    expect(result.oxidant).toEqual({
      status: "BLOCKED_UNKNOWN", source: null, percent: null, grams: null,
    });
    expect(result.functions.every(({ status, displayColor }) =>
      status === "BLOCKED_UNKNOWN" && displayColor === null)).toBe(true);
    expect(result.executionAuthorized).toBe(false);
  });

  it("records 5.56 quantity as 2cm only, blocks its function and emits the complete Reel 5 trace", () => {
    const case11_1 = evaluateReel5Base10Toning({
      baseCode: "10",
      toningCode: "11.1",
    });
    const case5_56 = evaluateReel5Base10Toning({
      baseCode: "10",
      toningCode: "5.56",
      amountCm: 2,
    });

    expect(case5_56.quantity).toEqual({
      value: 2, unit: "cm", source: "REEL_INPUT", status: "VERIFIED_INPUT", grams: null,
    });
    expect(case5_56.decisions.find(({ rule }) => rule === "AWR-202")?.status)
      .toBe("VERIFIED_INPUT");
    expect(case5_56.decisions.filter(({ rule }) => rule === "AWR-203")
      .every(({ status }) => status === "BLOCKED_UNKNOWN")).toBe(true);
    expect(case5_56.decisions.find(({ rule }) => rule === "AWR-204")?.status)
      .toBe("BLOCKED_UNKNOWN");
    expect(case5_56.quantity.grams).toBeNull();
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(case11_1.executionAuthorized).toBe(false);
    expect(case5_56.executionAuthorized).toBe(false);

    const trace = {
      case_base_10_toning_11_1: case11_1.decisions,
      case_base_10_toning_5_56_2cm: case5_56.decisions,
    };
    console.log("REEL5_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("REEL5_TRACE_OUTPUT_END");
  });
});
