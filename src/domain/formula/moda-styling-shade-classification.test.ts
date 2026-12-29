import { describe, expect, it } from "vitest";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";

describe("Elgon Moda&Styling AWR-001 shade classification", () => {
  it("classifies exact Natural and Fashion family members from the official chart", () => {
    expect(classifyModaStylingShadeCode("7")).toMatchObject({ status: "KNOWN", shadeClass: "NATURAL" });
    expect(classifyModaStylingShadeCode("7/00")).toMatchObject({ status: "KNOWN", shadeClass: "NATURAL" });
    expect(classifyModaStylingShadeCode("7.1")).toMatchObject({ status: "KNOWN", code: "7/1", shadeClass: "FASHION" });
    expect(classifyModaStylingShadeCode("9.9")).toMatchObject({ status: "KNOWN", code: "9/9", shadeClass: "FASHION" });
  });

  it("keeps high-lift, toner, Chroma, and unlisted shades UNKNOWN for AWR-001", () => {
    for (const code of ["12/1", "901", "10/105", "7/99"]) {
      expect(classifyModaStylingShadeCode(code)).toMatchObject({ status: "UNKNOWN" });
    }
  });
});
