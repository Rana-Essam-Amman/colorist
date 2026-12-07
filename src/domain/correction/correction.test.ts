import { describe, expect, it } from "vitest";
import { previewComplexCorrection } from "./correction.js";

describe("complex color correction safety preview", () => {
  it("never plans a one-session platinum lift for three-times box black on damaged hair", () => {
    const result = previewComplexCorrection({
      previousColor: "BOX_BLACK", previousColorApplications: 3,
      hairCondition: "DAMAGED", target: "BLONDE", strandTest: "PASSED"
    });
    expect(result.sessions).toBe("TWO_SESSIONS_OR_STOP");
    expect(result.warnings.join(" ")).toContain("ممنوع بلاتيني بجلسة واحدة");
    expect(result.powderGrams).toBeNull();
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("requires cleaning and filler stages for old red to grey", () => {
    const result = previewComplexCorrection({
      previousColor: "RED", previousColorApplications: 2,
      hairCondition: "HEALTHY", target: "GREY", strandTest: "PASSED"
    });
    expect(result.fillerRequired).toBe(true);
    expect(result.stages).toHaveLength(3);
    expect(result.stages[0]).toContain("تنضيف");
    expect(result.stages[1]).toContain("الفيلر");
    expect(result.fillerGrams).toBeNull();
  });

  it("keeps orange to blonde quantities and processing details blocked", () => {
    const result = previewComplexCorrection({
      previousColor: "ORANGE", previousColorApplications: 1,
      hairCondition: "HEALTHY", target: "BLONDE", strandTest: "PASSED"
    });
    expect(result.sessions).toBe("UNKNOWN");
    expect(result.powder).toBeNull();
    expect(result.developerVol).toBeNull();
    expect(result.sessionMinutes).toBeNull();
    expect(result.warnings.join(" ")).toContain("UNKNOWN / BLOCKED");
  });

  it("stops completely for elastic hair and warns when no strand test exists", () => {
    const result = previewComplexCorrection({
      previousColor: "DYED_DARK_BROWN", previousColorApplications: 2,
      hairCondition: "ELASTIC", target: "LIGHT_BROWN", strandTest: "NOT_DONE"
    });
    expect(result.sessions).toBe("PROHIBITED");
    expect(result.warnings.join(" ")).toContain("الشعر المطاطي");
    expect(result.warnings.join(" ")).toContain("لا تكملي بدون اختبار خصلة");
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });
});
