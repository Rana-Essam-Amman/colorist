import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const record = readFileSync(
  resolve(process.cwd(), "docs/ELGON_BROWN_FAMILY_EDUCATION.md"),
  "utf8"
);
const catalog = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "data/elgon/italy/moda-styling.catalog.json"),
    "utf8"
  )
);

describe("Elgon brown-family educational record", () => {
  it("keeps all observations pending and non-executable", () => {
    expect(record).toContain("Decision status: ADOPTED_INTERNAL_RULE.");
    expect(record).toContain("Decision source: CROSS_BRAND_CONSENSUS.");
    expect(record).toContain("approved_for_formula_execution = false");
    expect(record).toContain("UNKNOWN / BLOCKED");
    expect(record).not.toContain("approved_for_formula_execution = true");
  });

  it("preserves the owner-supplied brown family codes and descriptive outcomes", () => {
    for (const value of [
      "4/0",
      "5/0",
      "6/0",
      "6/7",
      "7/0",
      "7/7",
      "بدها بني غامق، انعكاس طبيعي",
      "بدها بني وسط، انعكاس بارد",
      "بدها بني فاتح، انعكاس بارد",
      "بدها بني على قاعدة غامقة",
      "بدها بني، مع احتمال انعكاس أدفى بسبب الأورانج الظاهر"
    ]) {
      expect(record).toContain(value);
    }
  });

  it("records the exact structured-catalog mismatch without silently changing shade identity", () => {
    const shadeCodes = catalog.entries
      .filter((entry: { entryType: string }) => entry.entryType === "shade")
      .map((entry: { code: string }) => entry.code);

    expect(catalog.verificationStatus).toBe("in_review");
    expect(shadeCodes).toContain("6/7");
    expect(shadeCodes).not.toContain("4/0");
    expect(shadeCodes).not.toContain("5/0");
    expect(shadeCodes).not.toContain("6/0");
    expect(shadeCodes).not.toContain("7/0");
    expect(shadeCodes).not.toContain("7/7");

    const sixSeven = catalog.entries.find(
      (entry: { entryType: string; code: string }) =>
        entry.entryType === "shade" && entry.code === "6/7"
    );
    expect(sixSeven.family).toBe("Mahogany and Violet");
    expect(record).toContain("does not currently label it as ash-brown");
  });

  it("preserves the 12/0 and 12/00 distinction", () => {
    const shadeCodes = catalog.entries
      .filter((entry: { entryType: string }) => entry.entryType === "shade")
      .map((entry: { code: string }) => entry.code);

    expect(shadeCodes).toContain("12/0");
    expect(shadeCodes).not.toContain("12/00");
    expect(record).toContain("`12/0`");
    expect(record).toContain("`12/00`");
    expect(record).toContain("not equivalent to `12/0`");
  });

  it("keeps the record descriptive, without quantities, timing, ratios, or AWR changes", () => {
    expect(record).toContain("existing 25% corrector ceiling");
    expect(record).toContain("remains unchanged");
    expect(record).toContain("No AWR is added, edited, renumbered, or reinterpreted");
    expect(record).not.toMatch(/\b\d+(?:\.\d+)?\s*(?:g|gr|gram|grams|ml|vol)\b/i);
    expect(record).not.toMatch(/\b\d+\s*(?:minutes?|mins?)\b/i);
    expect(record).not.toMatch(/\b\d+\s*:\s*\d+\b/);
    expect(record).not.toMatch(/AWR-\d+/);
  });
});
