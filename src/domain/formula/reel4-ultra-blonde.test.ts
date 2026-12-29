import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel4UltraBlonde } from "./reel4-ultra-blonde";

describe("Elgon Reel 4 Ultra Blonde rules AWR-190–AWR-194", () => {
  it("records 12/11 + 12/1 with the 6% option without inventing ratio, oxidant mass, or color", () => {
    const result = evaluateReel4UltraBlonde({
      selectedShadeCodes: ["12/11", "12/1"],
      selectedOxidantPercent: "6%",
    });
    expect(result.components).toEqual([
      { code: "12/11", status: "VERIFIED_INPUT" },
      { code: "12/1", status: "VERIFIED_INPUT" },
    ]);
    expect(result.decisions.filter(({ rule }) => rule === "AWR-190"))
      .toHaveLength(3);
    expect(result.mix).toMatchObject({
      componentCodes: ["12/11", "12/1"],
      status: "VERIFIED_INPUT",
      ratio: "BLOCKED_UNKNOWN",
    });
    expect(result.oxidant).toMatchObject({
      source: "REEL_INPUT",
      selectedPercent: "6%",
      mappedVol: 20,
      status: "VERIFIED_INPUT",
      compatibilityCheck: "AWR-017_ONLY",
      grams: null,
    });
    expect(result.decisions.find(({ rule }) => rule === "AWR-192")?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.claimedResult).toEqual({ status: "BLOCKED_UNKNOWN", displayColor: null });
    expect(result.executionAuthorized).toBe(false);
  });

  it("records 12/11 + 12/1 with the 9% option without selecting it automatically", () => {
    const result = evaluateReel4UltraBlonde({
      selectedShadeCodes: ["12/11", "12/1"],
      selectedOxidantPercent: "9%",
    });
    expect(result.components.every(({ status }) => status === "VERIFIED_INPUT")).toBe(true);
    expect(result.oxidant).toMatchObject({
      source: "REEL_INPUT",
      selectedPercent: "9%",
      mappedVol: 30,
      status: "VERIFIED_INPUT",
      compatibilityCheck: "AWR-017_ONLY",
      grams: null,
    });
    expect(result.decisions.find(({ rule }) => rule === "AWR-192")?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.decisions.find(({ rule }) => rule === "AWR-194")?.status).toBe("BLOCKED_UNKNOWN");
    expect(result.executionAuthorized).toBe(false);
  });

  it("keeps all AWR-190 code evidence scoped to exact catalog entries and emits the complete two-case trace", () => {
    const sixPercent = evaluateReel4UltraBlonde({
      selectedShadeCodes: ["12/11", "12/1"], selectedOxidantPercent: "6%",
    });
    const ninePercent = evaluateReel4UltraBlonde({
      selectedShadeCodes: ["12/11", "12/1"], selectedOxidantPercent: "9%",
    });
    const trace = {
      case_12_11_plus_12_1_oxidant_6_percent: sixPercent.decisions,
      case_12_11_plus_12_1_oxidant_9_percent: ninePercent.decisions,
    };
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    expect(sixPercent.decisions.filter(({ rule }) => rule === "AWR-190")
      .every(({ status }) => status === "VERIFIED_INPUT")).toBe(true);
    expect(ninePercent.decisions.filter(({ rule }) => rule === "AWR-190")
      .every(({ status }) => status === "VERIFIED_INPUT")).toBe(true);
    expect(sixPercent.decisions.find(({ rule }) => rule === "AWR-192")?.status).toBe("BLOCKED_UNKNOWN");
    expect(ninePercent.decisions.find(({ rule }) => rule === "AWR-192")?.status).toBe("BLOCKED_UNKNOWN");
    expect(sixPercent.decisions.find(({ rule }) => rule === "AWR-194")?.status).toBe("BLOCKED_UNKNOWN");
    expect(ninePercent.decisions.find(({ rule }) => rule === "AWR-194")?.status).toBe("BLOCKED_UNKNOWN");
    console.log("REEL4_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("REEL4_TRACE_OUTPUT_END");
  });
});
