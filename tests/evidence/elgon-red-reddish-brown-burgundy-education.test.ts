import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const record = readFileSync(
  resolve(process.cwd(), "docs/ELGON_RED_REDDISH_BROWN_BURGUNDY_EDUCATION.md"),
  "utf8"
);

describe("Elgon red, reddish-brown and burgundy educational record", () => {
  it("keeps all observations pending and non-executable", () => {
    expect(record).toContain("Decision status: ADOPTED_INTERNAL_RULE.");
    expect(record).toContain("Decision source: CROSS_BRAND_CONSENSUS.");
    expect(record).toContain("approved_for_formula_execution = false");
    expect(record).toContain("UNKNOWN / BLOCKED");
  });

  it("preserves the four owner-supplied visual observations and documentation links", () => {
    for (const value of [
      "5/555 + 5/5 + 6/5",
      "6/55 + 7/85",
      "5/55 + 0/00 + نقاط Pure Red Primary",
      "5/5",
      "6/5",
      "5/55",
      "6/55",
      "https://www.instagram.com/p/DQWSMxejBIx/",
      "https://www.instagram.com/p/DbptvqADEWC/",
      "https://www.instagram.com/reel/DenYjtaI0sK/"
    ]) {
      expect(record).toContain(value);
    }
  });

  it("contains descriptive consultation language, not executable quantities or timing", () => {
    expect(record).toContain("بدها أحمر مع بني محمر، والأحمر غالب");
    expect(record).toContain("بدها بني محمر");
    expect(record).toContain("بدها خمري / بورغندي");
    expect(record).not.toMatch(/\b\d+\s*(?:g|grams?|ml|vol)\b/i);
    expect(record).not.toMatch(/\b\d+\s*(?:minutes?|mins?)\b/i);
    expect(record).not.toMatch(/\b\d+\s*:\s*\d+\b/);
    expect(record).not.toMatch(/AWR-\d+/);
  });

  it("keeps the existing corrector ceiling outside this record", () => {
    expect(record).toContain("existing 25% corrector ceiling");
    expect(record).toContain("remains unchanged");
  });
});
