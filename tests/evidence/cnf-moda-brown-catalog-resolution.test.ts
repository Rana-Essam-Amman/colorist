import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");
const resolution = read("docs/CNF-MODA-BROWN-CATALOG-001.md");
const education = read("docs/ELGON_BROWN_FAMILY_EDUCATION.md");
const catalog = JSON.parse(read("data/elgon/italy/moda-styling.catalog.json"));

const expected: Record<string, string[]> = {
  Brown: ["4/85", "5/85", "6/85", "7/85"],
  "Beige Brown": ["5/82", "7/82"],
  "Intense Brown": ["4/88", "5/88", "6/88"],
  "Ash Brown": ["7/88", "4/81", "5/81", "6/81", "7/81", "9/81"]
};

describe("CNF-MODA-BROWN-CATALOG-001", () => {
  it("uses only the exact catalog family and printed display names", () => {
    expect(catalog.verificationStatus).toBe("in_review");
    for (const [family, codes] of Object.entries(expected)) {
      const actual = catalog.entries
        .filter((entry: { entryType: string; family: string }) =>
          entry.entryType === "shade" && entry.family === family
        )
        .map((entry: { displayName: string }) => entry.displayName);
      expect(actual).toEqual(codes);
      for (const displayName of actual) {
        expect(catalog.entries.some(
          (entry: { entryType: string; family: string; code: string; displayName: string }) =>
            entry.entryType === "shade" &&
            entry.family === family &&
            entry.code === displayName &&
            entry.displayName === displayName
        )).toBe(true);
      }
    }
  });

  it("resolves 6/7 to its literal catalog family and rejects the unsupported alias", () => {
    const shade = catalog.entries.find(
      (entry: { entryType: string; code: string }) =>
        entry.entryType === "shade" && entry.code === "6/7"
    );
    expect(shade).toBeDefined();
    expect(shade.displayName).toBe("6/7");
    expect(shade.family).toBe("Mahogany and Violet");
    expect(Object.keys(expected)).not.toContain(shade.family);
    expect(resolution).toContain("6/7");
    expect(resolution).toContain("Mahogany and Violet");
    expect(resolution).toContain("Do not label 6/7 as ash-brown.");
    expect(education).toContain('the earlier "medium ash-brown" description is not accepted');
  });

  it("keeps the previously supplied codes absent rather than aliasing them", () => {
    const shadeCodes = catalog.entries
      .filter((entry: { entryType: string }) => entry.entryType === "shade")
      .map((entry: { code: string }) => entry.code);
    for (const missing of ["4/0", "5/0", "6/0", "7/0", "7/7"]) {
      expect(shadeCodes).not.toContain(missing);
      expect(resolution).toContain(missing);
    }
  });

  it("preserves the literal 12/0 versus 12/00 distinction", () => {
    const shadeCodes = catalog.entries
      .filter((entry: { entryType: string }) => entry.entryType === "shade")
      .map((entry: { code: string }) => entry.code);
    expect(shadeCodes).toContain("12/0");
    expect(shadeCodes).not.toContain("12/00");
    expect(resolution).toContain("12/0");
    expect(resolution).toContain("12/00");
  });

  it("remains descriptive only and preserves all protected gates", () => {
    for (const record of [resolution, education]) {
      expect(record).toContain("وصف فقط، بدون مقادير تنفيذية");
      expect(record).toContain("approved_for_formula_execution = false");
      expect(record).toContain("25%");
      expect(record).toContain("No AWR is added, edited, renumbered, or reinterpreted.");
      expect(record).not.toMatch(/\b\d+(?:\.\d+)?\s*(?:g|gr|gram|grams|ml|vol)\b/i);
      expect(record).not.toMatch(/\b\d+\s*(?:minutes?|mins?)\b/i);
      expect(record).not.toMatch(/\b\d+\s*:\s*\d+\b/);
    }
    expect(resolution).not.toMatch(/AWR-\d+/);
  });
});
