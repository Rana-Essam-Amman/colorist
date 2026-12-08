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

  it("keeps the coverage reference separate from the blending rule", () => {
    const low = resolveGreyStrategy("FULL_COVERAGE", 25);
    const middle = resolveGreyStrategy("FULL_COVERAGE", 55);
    const high = resolveGreyStrategy("FULL_COVERAGE", 85);

    expect(low.status).toBe("COVERAGE_REFERENCE_ONLY");
    expect(low.details[0]).toContain("1:1");
    expect(resolveGreyStrategy("FULL_COVERAGE", 40).details[0]).toContain("1:1");
    expect(middle.details[0]).toBe("45 مل درجة مستهدفة + 15 مل درجة طبيعية.");
    expect(resolveGreyStrategy("FULL_COVERAGE", 41).details[0]).toBe("45 مل درجة مستهدفة + 15 مل درجة طبيعية.");
    expect(resolveGreyStrategy("FULL_COVERAGE", 70).details[0]).toBe("45 مل درجة مستهدفة + 15 مل درجة طبيعية.");
    expect(high.details[0]).toBe("30 مل درجة مستهدفة + 30 مل درجة طبيعية.");
    expect(resolveGreyStrategy("FULL_COVERAGE", 71).details[0]).toBe("30 مل درجة مستهدفة + 30 مل درجة طبيعية.");
    expect([low, middle, high].every(result => result.approved_for_formula_execution === false)).toBe(true);
  });

  it("routes the three blending bands using only the adopted pending-Elgon rule", () => {
    const first = resolveGreyStrategy("GREY_BLENDING", 25);
    const retouch = resolveGreyStrategy("GREY_BLENDING", 55);
    const total = resolveGreyStrategy("GREY_BLENDING", 85);

    expect(first.title).toContain("First Blending");
    expect(first.details[0]).toContain("ميش خفيف + لو لايت خفيف");
    expect(resolveGreyStrategy("GREY_BLENDING", 40).title).toContain("First Blending");
    expect(retouch.title).toContain("Retouch Blending");
    expect(retouch.details[0]).toContain("10 Vol");
    expect(resolveGreyStrategy("GREY_BLENDING", 41).title).toContain("Retouch Blending");
    expect(resolveGreyStrategy("GREY_BLENDING", 70).title).toContain("Retouch Blending");
    expect(total.title).toContain("Total Blending");
    expect(total.details[0]).toContain("سحب خفيف + تونر فضي + لو لايت");
    expect(resolveGreyStrategy("GREY_BLENDING", 71).title).toContain("Total Blending");
    for (const result of [first, retouch, total]) {
      expect(result.status).toBe("BLENDING_ADOPTED_WORKING_RULE");
      expect(result.provenance).toBe("ADOPTED_WORKING_RULE - pending Elgon confirmation");
      expect(result.details.join(" ")).toContain("لا توجد غرامات أو نسب خلط أو أوقات أو عدد جلسات");
      expect(result.approved_for_formula_execution).toBe(false);
    }
  });

  it("assigns inclusive non-overlapping percentage boundaries without choosing a strategy", () => {
    const expected = [
      [0, "0-40"], [40, "0-40"],
      [41, "41-70"], [70, "41-70"],
      [71, "71-100"], [100, "71-100"]
    ] as const;
    for (const [percent, band] of expected) {
      expect(resolveGreyStrategy("FULL_COVERAGE", percent).band).toBe(band);
      expect(resolveGreyStrategy("GREY_BLENDING", percent).band).toBe(band);
    }
    expect(resolveGreyStrategy(null, 40).status).toBe("NEEDS_CHOICE");
    expect(resolveGreyStrategy(null, 70).status).toBe("NEEDS_CHOICE");
  });

  it("blocks missing or invalid zone percentages", () => {
    expect(resolveGreyStrategy("GREY_BLENDING", null).status).toBe("NEEDS_GREY_PERCENT");
    expect(resolveGreyStrategy("GREY_BLENDING", 101).status).toBe("INVALID_GREY_PERCENT");
  });

  it("limits the strategy catalog to Moda, Oxi-Cream 10/20/30/40, and the three Elgon bleaches", () => {
    expect(GREY_STRATEGY_CATALOG_SCOPE).toEqual({
      colorLine: "MODA_STYLING",
      oxidantProduct: "OXI_CREAM",
      oxidantVolumes: [10, 20, 30, 40],
      bleachProducts: ["BLEACH_GREEN_STRONG", "BLEACH_PURPLE_ANTI_YELLOW", "BLEACH_GREEN_CLAY"]
    });
  });
});
