import { describe, expect, it } from "vitest";
import {
  GREY_STRATEGY_CATALOG_SCOPE,
  resolveGreyStrategy
} from "../../src/domain/grey-service-strategy.js";

describe("grey service strategy decision", () => {
  it("requires one explicit choice and never enables execution", () => {
    const result = resolveGreyStrategy(null, 25);
    expect(result.status).toBe("NEEDS_CHOICE");
    expect(result.approved_for_formula_execution).toBe(false);
  });

  it("returns descriptive natural balance only for the three coverage bands", () => {
    const expected = [
      [0, "0-40", "الطبيعي جزء صغير مع الانعكاس المطلوب."],
      [40, "0-40", "الطبيعي جزء صغير مع الانعكاس المطلوب."],
      [41, "41-70", "الطبيعي جزء متوسط مع الانعكاس المطلوب."],
      [70, "41-70", "الطبيعي جزء متوسط مع الانعكاس المطلوب."],
      [71, "71-100", "الطبيعي غالب مع الانعكاس المطلوب."],
      [100, "71-100", "الطبيعي غالب مع الانعكاس المطلوب."]
    ] as const;

    for (const [percent, band, description] of expected) {
      for (const strategy of ["FULL_COVERAGE", "GREY_BLENDING"] as const) {
        const result = resolveGreyStrategy(strategy, percent);
        expect(result.band).toBe(band);
        expect(result.details[0]).toBe(description);
        expect(result.details.join(" ")).not.toMatch(/\b(?:ml|g|vol)\b|غرام|مل|فوليوم|نسبة خلط/i);
        expect(result.sourceBasis).toBe("CROSS_BRAND_CONSENSUS");
        expect(result.approved_for_formula_execution).toBe(false);
      }
    }
  });

  it("preserves /00 and 0/0 identity without mapping /00 to Natural Base", () => {
    const result = resolveGreyStrategy("FULL_COVERAGE", 75);
    expect(result.details.join(" ")).toContain("/00 مصنف");
    expect(result.details.join(" ")).toContain("0/0 ضمن Correctors");
    expect(result.details.join(" ")).toContain("CNF-MODA-GREY-BASE-001 ما زال unresolved");
    expect(result.details.join(" ")).toContain("لا يستخدم 0/0 بديلاً عن /00");
    expect(result.details.join(" ")).not.toContain("Natural Base = /00");
  });

  it("blocks missing or invalid zone percentages", () => {
    expect(resolveGreyStrategy("GREY_BLENDING", null).status).toBe("NEEDS_GREY_PERCENT");
    expect(resolveGreyStrategy("GREY_BLENDING", 101).status).toBe("INVALID_GREY_PERCENT");
  });

  it("preserves the catalog scope without enabling chemical execution", () => {
    expect(GREY_STRATEGY_CATALOG_SCOPE).toEqual({
      colorLine: "MODA_STYLING",
      oxidantProduct: "OXI_CREAM",
      oxidantVolumes: [10, 20, 30, 40],
      bleachProducts: ["BLEACH_GREEN_STRONG", "BLEACH_PURPLE_ANTI_YELLOW", "BLEACH_GREEN_CLAY"]
    });
  });
});
