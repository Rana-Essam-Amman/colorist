import { describe, expect, it } from "vitest";
import { previewComplexCorrection } from "./correction.js";

describe("complex color correction adopted working-rule preview", () => {
  it("stops box black on damaged hair and exposes the adopted powder, volume and timing limits", () => {
    const result = previewComplexCorrection({
      previousColor: "BOX_BLACK", previousColorApplications: 3,
      hairCondition: "DAMAGED", target: "BLONDE", strandTest: "PASSED"
    });
    expect(result.sessions).toBe("STOP");
    expect(result.powderRatio).toBe("1:2");
    expect(result.powderGrams).toEqual({ fullHead: 60, partial: 30 });
    expect(result.developerGrams).toEqual({ fullHead: 120, partial: 60 });
    expect(result.developerVol).toEqual({
      onScalpMaximum: 20, offScalpMaximum: 30, fortyVolAllowedOnScalp: false
    });
    expect(result.sessionTiming).toEqual({ checkEveryMinutes: 10, maximumMinutes: 45 });
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("requires cleaning and the adopted two-level Moda filler for old red to grey", () => {
    const result = previewComplexCorrection({
      previousColor: "RED", previousColorApplications: 2,
      hairCondition: "HEALTHY", target: "GREY", strandTest: "PASSED"
    });
    expect(result.fillerRequired).toBe(true);
    expect(result.fillerShadeOffsetLevels).toBe(2);
    expect(result.fillerRatio).toBe("1:1");
    expect(result.fillerMinutes).toBe(10);
    expect(result.fillerFormula).toContain("Moda");
    expect(result.stages).toHaveLength(3);
    expect(result.stages[0]).toContain("تنظيف");
    expect(result.modaFinalRatio).toBe("1:1");
    expect(result.modaFinalFormula).toContain("X غ");
  });

  it("uses the Elgon 1:2 powder and Moda 1:1 standards for orange to blonde without inventing a session count", () => {
    const result = previewComplexCorrection({
      previousColor: "ORANGE", previousColorApplications: 1,
      hairCondition: "HEALTHY", target: "BLONDE", strandTest: "PASSED"
    });
    expect(result.sessions).toBe("ASSESS_AFTER_STRAND_TEST");
    expect(result.powderRatio).toBe("1:2");
    expect(result.modaFinalRatio).toBe("1:1");
    expect(result.status).toBe("DRAFT_ADOPTED_WORKING_RULE");
    expect(result.warnings.join(" ")).toContain("pending Elgon confirmation");
  });

  it("stops elastic hair and makes strand testing mandatory while keeping export and print disabled", () => {
    const result = previewComplexCorrection({
      previousColor: "DYED_DARK_BROWN", previousColorApplications: 2,
      hairCondition: "ELASTIC", target: "LIGHT_BROWN", strandTest: "NOT_DONE"
    });
    expect(result.sessions).toBe("STOP");
    expect(result.warnings.join(" ")).toContain("اختبار خصلة إلزامي");
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
    expect(result.approved_for_formula_execution).toBe(false);
  });
});
