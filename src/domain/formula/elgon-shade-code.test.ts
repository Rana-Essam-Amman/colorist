import { describe, expect, it } from "vitest";
import { interpretElgonShadeCode } from "./elgon-shade-code";

describe("Elgon shade-code interpretation", () => {
  it("keeps shade interpretation UNKNOWN when the Elgon product line is not specified", () => {
    expect(interpretElgonShadeCode("7.1")).toMatchObject({ status: "UNKNOWN", reason: "UNSCOPED_PRODUCT_LINE" });
  });

  it.each(["2", "2.0", "2.7"])("returns UNKNOWN for undefined Elgon level %s", (code) => {
    expect(interpretElgonShadeCode(code, "MODA_STYLING")).toMatchObject({
      status: "UNKNOWN",
      originalCode: code,
      reason: "UNDEFINED_LEVEL_2",
    });
  });

  it("maps Elgon .2, .7, and .8 to Beige, Violet, and Brown", () => {
    expect(interpretElgonShadeCode("7.2", "MODA_STYLING")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "BEIGE" });
    expect(interpretElgonShadeCode("7.7", "MODA_STYLING")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "VIOLET" });
    expect(interpretElgonShadeCode("7.8", "MODA_STYLING")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "BROWN" });
  });

  it.each([
    ["0", "NATURAL"], ["1", "ASH"], ["2", "BEIGE"], ["3", "GOLDEN"], ["4", "COPPER"],
    ["5", "RED"], ["6", "MAHOGANY"], ["7", "VIOLET"], ["8", "BROWN"], ["9", "OLIVE"],
  ] as const)("maps Moda&Styling reflection .%s to %s", (digit, reflection) => {
    expect(interpretElgonShadeCode(`7.${digit}`, "MODA_STYLING")).toMatchObject({
      status: "KNOWN", primaryReflection: reflection,
    });
  });

  it("preserves primary and secondary reflection order", () => {
    expect(interpretElgonShadeCode("10.13", "MODA_STYLING")).toMatchObject({
      status: "KNOWN",
      level: 10,
      primaryReflection: "ASH",
      secondaryReflection: "GOLDEN",
    });
    expect(interpretElgonShadeCode("10.31", "MODA_STYLING")).toMatchObject({
      status: "KNOWN",
      level: 10,
      primaryReflection: "GOLDEN",
      secondaryReflection: "ASH",
    });
  });

  it("maps Elgon .9 to Olive and preserves the supported level 12 Ultra Blonde codes", () => {
    expect(interpretElgonShadeCode("7.9", "MODA_STYLING")).toMatchObject({ status: "KNOWN", primaryReflection: "OLIVE" });
    expect(interpretElgonShadeCode("12/72", "MODA_STYLING")).toMatchObject({ status: "KNOWN", level: 12, primaryReflection: "VIOLET", secondaryReflection: "BEIGE" });
  });

  it("keeps undocumented levels and unlisted level 12 codes UNKNOWN", () => {
    expect(interpretElgonShadeCode("11/1", "MODA_STYLING")).toMatchObject({ status: "UNKNOWN", reason: "UNSUPPORTED_LEVEL" });
    expect(interpretElgonShadeCode("12/9", "MODA_STYLING")).toMatchObject({ status: "UNKNOWN", reason: "UNLISTED_HIGH_LIFT_SHADE" });
  });
});
