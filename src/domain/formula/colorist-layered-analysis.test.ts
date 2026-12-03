import { describe, expect, it } from "vitest";
import { evaluateColoristLayers } from "./colorist-layered-analysis";
import { parseShadeCode } from "./colorist-color-model";
import { analyzeCorrectorMix } from "./colorist-correction-theory";

describe("brand-scoped shade parsing", () => {
  it.each([
    ["9.1", 9, "1", null],
    ["9.4", 9, "4", null],
    ["10.13", 10, "1", "3"],
    ["9.31", 9, "3", "1"],
    ["10.31", 10, "3", "1"],
  ])("parses %s without reordering reflection digits", (code, level, first, second) => {
    const parsed = parseShadeCode(code, "GENERIC");
    expect(parsed).not.toBeNull();
    expect(parsed?.level).toBe(level);
    expect(parsed?.reflection1?.code ?? null).toBe(first);
    expect(parsed?.reflection2?.code ?? null).toBe(second);
  });

  it("keeps 10.13 distinct from 10.31", () => {
    expect(parseShadeCode("10.13", "GENERIC")?.reflection1?.code).toBe("1");
    expect(parseShadeCode("10.31", "GENERIC")?.reflection1?.code).toBe("3");
  });

  it("uses separate generic and Elgon reflection tables", () => {
    expect(parseShadeCode("9.2", "LILAX")?.reflection1?.label).toBe("بنفسجي");
    expect(parseShadeCode("9.7", "LILAX")?.reflection1?.label).toBe("بني مطفي");
    expect(parseShadeCode("9.8", "LILAX")?.reflection1?.label).toBe("أزرق");
    expect(parseShadeCode("9.2", "ELGON")?.reflection1?.label).toBe("Beige");
    expect(parseShadeCode("9.7", "ELGON")?.reflection1?.label).toBe("بنفسجي / Violet");
    expect(parseShadeCode("9.8", "ELGON")?.reflection1?.label).toBe("بني / Brown");
  });

  it("returns UNKNOWN depth labels rather than filling missing chart levels", () => {
    expect(parseShadeCode("2.0", "ELGON")?.levelLabel).toBeNull();
  });

  it("stops on missing or unknown Brand before parsing or calculation", () => {
    for (const brand of [undefined, "", "UNKNOWN"]) {
      const result = evaluateColoristLayers({ brand, targetShade: "10.13", currentLevel: "5" });
      expect(result.status).toBe("UNKNOWN");
      expect(result.parsedTarget).toBeNull();
      expect(result.levelDecision).toBe("UNKNOWN");
      expect(result.trace[0]?.rule).toBe("AWR-036");
    }
  });

  it("requires a lightening step when target level exceeds current level", () => {
    const result = evaluateColoristLayers({
      brand: "GENERIC", currentLevel: "5", targetShade: "9.1", unwantedReflection: "NONE",
    });
    expect(result.levelDecision).toBe("PRE_LIGHTEN_REQUIRED");
    expect(result.validation.reasons).toContain("المستوى المطلوب أفتح؛ يلزم مسار تفتيح منفصل قبل الصبغة ولا تُحسب خلطة مباشرة.");
  });
});

describe("general corrector theory", () => {
  it.each([
    ["ORANGE", "BLUE"],
    ["RED", "GREEN"],
    ["YELLOW", "VIOLET"],
  ] as const)("neutralizes %s with %s", (unwanted, expected) => {
    const result = evaluateColoristLayers({ brand: "GENERIC", unwantedReflection: unwanted });
    expect(result.diagnosis.color).toBe(expected);
  });

  it("requires Unwanted_Reflection before selecting a corrector", () => {
    const result = evaluateColoristLayers({ brand: "GENERIC" });
    expect(result.diagnosis.status).toBe("UNKNOWN");
    expect(result.diagnosis.color).toBeNull();
  });

  it("returns the CRAZY mapping only when the exact corrector product is selected", () => {
    const result = evaluateColoristLayers({
      brand: "GENERIC", unwantedReflection: "ORANGE", crazyColorCorrector: true,
    });
    expect(result.diagnosis.color).toBe("BLUE");
    expect(result.diagnosis.crazyCode).toBe("01");
  });

  it("combines the three primary colors into neutral brown", () => {
    const result = analyzeCorrectorMix(["BLUE", "YELLOW", "RED"], false);
    expect(result.result).toBe("NEUTRAL_BROWN");
    expect(result.neutralizationConflict).toBe(false);
  });

  it("flags complementary colors mixed without a neutral-brown goal", () => {
    const result = analyzeCorrectorMix(["BLUE", "ORANGE"], false);
    expect(result.neutralizationConflict).toBe(true);
  });

  it("does not flag complementary colors when neutral brown is the explicit goal", () => {
    const result = analyzeCorrectorMix(["BLUE", "ORANGE"], true);
    expect(result.neutralizationConflict).toBe(false);
  });
});

describe("product-scoped corrector percentage evidence", () => {
  it("keeps Moda&Styling percentage reference product-scoped and non-executable", () => {
    const result = evaluateColoristLayers({
      brand: "ELGON", productLine: "Moda&Styling", elgonCorrectorPrintedShade: "3",
      targetShade: "9/1", currentLevel: "9", unwantedReflection: "NONE",
    });
    expect(result.dose.status).toBe("REFERENCE_ONLY");
    expect(result.dose.percent).toBe(4);
    expect(result.dose.basis).toBe("total_mixture");
  });

  it("does not apply Moda&Styling percentages to other products or brands", () => {
    const otherProduct = evaluateColoristLayers({
      brand: "ELGON", productLine: "GET THE COLOR", elgonCorrectorPrintedShade: "3",
    });
    const generic = evaluateColoristLayers({
      brand: "LILAX", productLine: "Moda&Styling", elgonCorrectorPrintedShade: "3",
    });
    expect(otherProduct.dose.status).toBe("UNKNOWN");
    expect(generic.dose.status).toBe("UNKNOWN");
  });

  it("keeps Elgon hue-to-number corrector mapping UNKNOWN", () => {
    const result = evaluateColoristLayers({
      brand: "ELGON", productLine: "Moda&Styling", unwantedReflection: "ORANGE",
    });
    expect(result.dose.status).toBe("UNKNOWN");
    expect(result.dose.reason).toContain("الربط بين أسماء المصححات والأرقام");
  });
});
