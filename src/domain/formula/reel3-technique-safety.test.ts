import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel3Technique } from "./reel3-technique-safety";

describe("Elgon Reel 3 technique-only rules AWR-180–AWR-184", () => {
  it("records Baby Light as a VERIFIED_INPUT distribution technique and blocks any Elgon code", () => {
    const result = evaluateReel3Technique({ selectedTechniques: ["Baby Light"] });
    expect(result.decisions).toEqual([
      expect.objectContaining({ rule: "AWR-180", status: "VERIFIED_INPUT" }),
      expect.objectContaining({ rule: "AWR-180", status: "BLOCKED_UNKNOWN" }),
      expect.objectContaining({ rule: "AWR-181", status: "VERIFIED_INPUT" }),
    ]);
    expect(result.decisions[0]?.detail).toContain("اسم تقنية");
    expect(result.decisions[1]?.detail).toContain("كود Elgon");
    expect(result.decisions[2]?.detail).toContain("توزيع خصل رفيعة جداً");
    expect(result.executionAuthorized).toBe(false);
    return result;
  });

  it("records Balayage and ash-blonde as inputs while blocking the Elgon shade code", () => {
    const result = evaluateReel3Technique({
      selectedTechniques: ["Balayage"],
      selectedColors: ["أشقر رمادي"],
    });
    expect(result.decisions).toEqual([
      expect.objectContaining({ rule: "AWR-180", status: "VERIFIED_INPUT" }),
      expect.objectContaining({ rule: "AWR-180", status: "BLOCKED_UNKNOWN" }),
      expect.objectContaining({ rule: "AWR-182", status: "VERIFIED_INPUT" }),
      expect.objectContaining({ rule: "AWR-184", status: "VERIFIED_INPUT" }),
      expect.objectContaining({ rule: "AWR-184", status: "BLOCKED_UNKNOWN" }),
    ]);
    expect(result.decisions[2]?.detail).toContain("تدرج حر بالفرشاة");
    expect(result.decisions[3]?.detail).toContain("أشقر رمادي");
    expect(result.decisions[4]?.detail).toContain("كود Elgon");
    expect(result.executionAuthorized).toBe(false);
    return result;
  });

  it("records Head Frame Scottish and the remaining Reel 3 names while blocking every Elgon code", () => {
    const headFrame = evaluateReel3Technique({
      selectedTechniques: ["Head Frame Scottish"],
    });
    expect(headFrame.decisions).toEqual([
      expect.objectContaining({ rule: "AWR-180", status: "VERIFIED_INPUT" }),
      expect.objectContaining({ rule: "AWR-180", status: "BLOCKED_UNKNOWN" }),
      expect.objectContaining({ rule: "AWR-183", status: "VERIFIED_INPUT" }),
    ]);
    expect(headFrame.decisions[0]?.detail).toContain("Head Frame Scottish");
    expect(headFrame.decisions[1]?.detail).toContain("كود Elgon");
    expect(headFrame.decisions[2]?.detail).toContain("حول الوجه");
    expect(headFrame.executionAuthorized).toBe(false);

    const remainingTechniques = ["All Decolore", "Silver Amber", "Irtaj"];
    const remaining = evaluateReel3Technique({ selectedTechniques: remainingTechniques });
    for (const technique of remainingTechniques) {
      const techniqueSteps = remaining.decisions.filter(({ detail }) => detail.includes(`"${technique}"`));
      expect(techniqueSteps).toEqual([
        expect.objectContaining({ rule: "AWR-180", status: "VERIFIED_INPUT" }),
        expect.objectContaining({ rule: "AWR-180", status: "BLOCKED_UNKNOWN" }),
      ]);
    }
    expect(remaining.decisions).toHaveLength(remainingTechniques.length * 2);
    expect(remaining.executionAuthorized).toBe(false);

    const blocked = evaluateReel3Technique({ formulaRequestedFor: ["Baby Light"] });
    expect(blocked.status).toBe("BLOCKED");
    expect(blocked.decisions[0]).toMatchObject({ rule: "AWR-180", status: "BLOCKED_UNKNOWN" });
    expect(blocked.decisions[0]?.detail).toContain("لا يوثق خلطة");
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);

    const trace = {
      case_baby_light: recordedTraceBabyLight(),
      case_balayage_ash_blonde: recordedTraceBalayageAsh(),
      case_head_frame_scottish: headFrame.decisions,
      case_all_decolore_silver_amber_irtaj: remaining.decisions,
    };
    console.log("REEL3_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(trace));
    console.log("REEL3_TRACE_OUTPUT_END");
  });
});

function recordedTraceBabyLight() {
  return evaluateReel3Technique({ selectedTechniques: ["Baby Light"] }).decisions;
}

function recordedTraceBalayageAsh() {
  return evaluateReel3Technique({
    selectedTechniques: ["Balayage"],
    selectedColors: ["أشقر رمادي"],
  }).decisions;
}
