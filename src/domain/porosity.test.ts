import { describe, expect, it } from "vitest";
import { previewPorosity } from "./porosity.js";

describe("porosity, damage and named Elgon powder adopted rules", () => {
  it("reduces developer strength and requires a two-level Moda filler for high porosity during correction", () => {
    const result = previewPorosity({
      porosity: "HIGH", hairCondition: "HEALTHY", elasticityTest: "STRETCHES_AND_RETURNS",
      lighteningUse: "FULL_HEAD"
    });
    expect(result.developerAdjustment).toEqual({ fromVol: 30, toVol: 20 });
    expect(result.checkEveryMinutes).toBe(5);
    expect(result.filler).toEqual({ required: true, shadeLevelsDarker: 2, ratio: "1:1", minutes: 10 });
    expect(result.maximumProcessingMinutes).toBeNull();
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("caps damaged hair at 20 Vol and requires two small bowls without invented weights", () => {
    const result = previewPorosity({
      porosity: "NORMAL", hairCondition: "DAMAGED", elasticityTest: "STRETCHES_AND_RETURNS",
      lighteningUse: "FULL_HEAD"
    });
    expect(result.developerMaximumVol).toBe(20);
    expect(result.mixingPlan).toBe("TWO_SMALL_BOWLS_NO_UNSPECIFIED_GRAMS");
    expect(result.warnings.join(" ")).toContain("ممنوع 30 و40 Vol");
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("stops elastic hair and exposes no mixture or powder", () => {
    const result = previewPorosity({
      porosity: "ELASTIC", hairCondition: "DAMAGED",
      elasticityTest: "STRETCHES_AND_DOES_NOT_RETURN", lighteningUse: "FULL_HEAD"
    });
    expect(result.status).toBe("STOP");
    expect(result.mixingPlan).toBe("NO_MIXTURE");
    expect(result.powder).toBeNull();
    expect(result.filler.required).toBe(false);
    expect(result.canExport).toBe(false);
    expect(result.canPrint).toBe(false);
  });

  it("selects I-Blonde Freehand Clay only for off-scalp freehand and balayage", () => {
    const result = previewPorosity({
      porosity: "NORMAL", hairCondition: "HEALTHY", elasticityTest: "STRETCHES_AND_RETURNS",
      lighteningUse: "FREEHAND_BALAYAGE"
    });
    expect(result.powder).toEqual({
      name: "I-Blonde Freehand Clay", use: "فري هاند وبلاياج خارج الفروة فقط", scalpAllowed: false
    });
    expect(result.powder?.name).not.toContain("Wella");
  });
});
