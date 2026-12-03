import { describe, expect, it } from "vitest";
import { evaluateReel1Technique } from "./reel1-technique-safety";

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
    expect(smoke?.detail).not.toContain("WARNING");
    expect(result.executionAuthorized).toBe(false);
  });

  it("verifies 4.3 + 4.0 separately while blocking ratio and GOLDEN correction", () => {
    const result = evaluateReel1Technique({
      selectedShadeCodes: ["4.3", "4.0"],
    });
    expect(result.decisions.map(({ rule, status }) => ({ rule, status }))).toEqual([
      { rule: "AWR-160", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-161", status: "VERIFIED_INPUT" },
      { rule: "AWR-162", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-163", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-164", status: "BLOCKED_UNKNOWN" },
    ]);
    expect(result.decisions[1]?.detail).toContain("4.3");
    expect(result.decisions[1]?.detail).toContain("4.0");
    expect(result.decisions[2]?.detail).toContain("النسبة غير محسوبة");
    expect(result.decisions[3]?.detail).toContain("GOLDEN");
    expect(result.decisions[3]?.detail).not.toContain("VIOLET");
    expect(result.executionAuthorized).toBe(false);
    console.log("REEL1_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(result.decisions));
    console.log("REEL1_TRACE_OUTPUT_END");
  });
});
