import { describe, expect, it } from "vitest";
import { interpretElgonShadeCode } from "./elgon-shade-code";

describe("Elgon shade-code interpretation", () => {
  it.each(["2", "2.0", "2.7"])("returns UNKNOWN for undefined Elgon level %s", (code) => {
    expect(interpretElgonShadeCode(code)).toMatchObject({
      status: "UNKNOWN",
      originalCode: code,
      reason: "UNDEFINED_LEVEL_2",
    });
  });

  it("maps Elgon .2, .7, and .8 to Beige, Violet, and Brown", () => {
    expect(interpretElgonShadeCode("7.2")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "BEIGE" });
    expect(interpretElgonShadeCode("7.7")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "VIOLET" });
    expect(interpretElgonShadeCode("7.8")).toMatchObject({ status: "KNOWN", level: 7, primaryReflection: "BROWN" });
  });

  it("preserves primary and secondary reflection order", () => {
    expect(interpretElgonShadeCode("10.13")).toMatchObject({
      status: "KNOWN",
      level: 10,
      primaryReflection: "ASH",
      secondaryReflection: "GOLDEN",
    });
    expect(interpretElgonShadeCode("10.31")).toMatchObject({
      status: "KNOWN",
      level: 10,
      primaryReflection: "GOLDEN",
      secondaryReflection: "ASH",
    });
  });

  it("returns UNKNOWN for unsupported reflection digits", () => {
    expect(interpretElgonShadeCode("7.9")).toMatchObject({
      status: "UNKNOWN",
      reason: "UNSUPPORTED_REFLECTION",
    });
  });
});
