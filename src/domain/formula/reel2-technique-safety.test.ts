import { describe, expect, it } from "vitest";
import { evaluateReel2Technique } from "./reel2-technique-safety";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";

describe("Elgon Reel 2 safety rules AWR-170–AWR-173", () => {
  it("records 10.11 + copper 1g as inputs and blocks the blue-balance equation", () => {
    const reel2 = evaluateReel2Technique({ targetShadeCode: "10.11", copperGrams: 1 });
    expect(reel2.decisions.map(({ rule, status }) => ({ rule, status }))).toEqual([
      { rule: "AWR-170", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-170", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-171", status: "VERIFIED_INPUT" },
      { rule: "AWR-171", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-172", status: "BLOCKED_UNKNOWN" },
      { rule: "AWR-173", status: "BLOCKED_UNKNOWN" },
    ]);
    expect(reel2.decisions[0]?.detail).toContain("غير مدرج في كتالوج Moda&Styling الرسمي");
    expect(reel2.decisions[2]).toMatchObject({ rule: "AWR-171", status: "VERIFIED_INPUT" });
    expect(reel2.decisions[2]?.detail).toContain("نحاسي 1غ مدخل");
    expect(reel2.decisions[2]?.detail).toContain("كود Elgon للنحاسي");
    expect(reel2.decisions[3]?.detail).toContain("كود Elgon للنحاسي غير محدد");
    expect(reel2.decisions[4]?.detail).toContain("معادلة توازن");
    expect(reel2.executionAuthorized).toBe(false);
  });

  it("warns when 10.12 is paired with copper above the reel's 1–2g range", () => {
    const reel2 = evaluateReel2Technique({ targetShadeCode: "10.12", copperGrams: 3 });
    expect(reel2.decisions[1]).toMatchObject({ rule: "AWR-170", status: "BLOCKED_UNKNOWN" });
    expect(reel2.decisions[1]?.detail).toContain("غير مدرج في كتالوج Moda&Styling الرسمي");
    expect(reel2.decisions[2]).toMatchObject({ rule: "AWR-171", status: "WARNING" });
    expect(reel2.decisions[2]?.detail).toContain("3غ نحاسي فوق حد الريل 1–2غ");
    expect(reel2.decisions[3]).toMatchObject({ rule: "AWR-171", status: "BLOCKED_UNKNOWN" });
    expect(reel2.decisions[4]).toMatchObject({ rule: "AWR-172", status: "BLOCKED_UNKNOWN" });
    expect(reel2.executionAuthorized).toBe(false);
  });

  it("keeps the engine execution gate disabled and emits a Reel 2-only trace for both acceptance cases", () => {
    const case1 = evaluateReel2Technique({ targetShadeCode: "10.11", copperGrams: 1 });
    const case2 = evaluateReel2Technique({ targetShadeCode: "10.12", copperGrams: 3 });
    const trace = {
      case_10_11_copper_1g: case1.decisions,
      case_10_12_copper_3g: case2.decisions,
    };
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
    const manualOxidant = evaluateReel2Technique({
      targetShadeCode: "10.11", copperGrams: 1, manualOxidant: "20 Vol",
    });
    expect(manualOxidant.decisions[5]).toMatchObject({ rule: "AWR-173", status: "VERIFIED_INPUT" });
    expect(manualOxidant.decisions[5]?.detail).toContain("مدخل يدوي فقط");
    expect(manualOxidant.executionAuthorized).toBe(false);
    console.log("REEL2_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("REEL2_TRACE_OUTPUT_END");
  });
});
