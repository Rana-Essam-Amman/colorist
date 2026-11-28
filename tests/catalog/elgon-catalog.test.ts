import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };

describe("Elgon Moda&Styling Italy visual catalog inventory", () => {
  it("contains exactly the 101 visually transcribed chart entries", () => {
    expect(catalog.shades).toHaveLength(101);
    expect(catalog.declaredShadeCount).toBe(101);
  });

  it("preserves unique printed labels", () => {
    const codes = catalog.shades.map((shade) => shade.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("keeps every imported entry out of executable verification state", () => {
    expect(catalog.verificationStatus).toBe("in_review");
    expect(catalog.shades.every((shade) => shade.verificationStatus === "visually_checked")).toBe(true);
  });
});
