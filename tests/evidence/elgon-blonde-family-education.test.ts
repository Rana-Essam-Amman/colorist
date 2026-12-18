import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const record = readFileSync(
  resolve(process.cwd(), "docs/ELGON_BLONDE_FAMILY_EDUCATION.md"),
  "utf8"
);
const catalog = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "data/elgon/italy/moda-styling.catalog.json"),
    "utf8"
  )
);
const registry = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "data/elgon/evidence/initial-registry.json"),
    "utf8"
  )
);

describe("Elgon blonde-family educational record", () => {
  it("keeps the working observations pending and non-executable", () => {
    expect(record).toContain("Decision status: ADOPTED_INTERNAL_RULE.");
    expect(record).toContain("Decision source: CROSS_BRAND_CONSENSUS.");
    expect(record).toContain("approved_for_formula_execution = false");
    expect(record).toContain("UNKNOWN / BLOCKED");
    expect(record).not.toContain("approved_for_formula_execution = true");
  });

  it("preserves the owner-supplied blonde descriptions and documentation link", () => {
    for (const value of [
      "9 + 10/38",
      "12/00",
      "12/1",
      "12/11",
      "8–9",
      "https://www.instagram.com/p/Detc6nfDKHp/",
      "بدها أشقر ذهبي فاتح",
      "بدها هاي ليفت / أشقر أفتح جداً",
      "بدها تفتيح لقاعدة 8-9، بعدها أشقر ذهبي"
    ]) {
      expect(record).toContain(value);
    }
  });

  it("documents the exact catalog distinction without normalizing shade codes", () => {
    const shadeCodes = catalog.entries
      .filter((entry: { entryType: string }) => entry.entryType === "shade")
      .map((entry: { code: string }) => entry.code);

    expect(shadeCodes).toContain("9");
    expect(shadeCodes).toContain("10/38");
    expect(shadeCodes).toContain("12/1");
    expect(shadeCodes).toContain("12/11");
    expect(shadeCodes).toContain("12/0");
    expect(shadeCodes).not.toContain("12/00");
    expect(record).toContain("12/00");
    expect(record).toContain("12/0");
    expect(record).toContain("not corrected, normalized, or treated as equivalent");
    expect(catalog.verificationStatus).toBe("in_review");
    expect(Object.hasOwn(catalog, "executionEnabled")).toBe(false);
  });

  it("keeps the existing high-lift source claim non-executable and scope-limited", () => {
    const claim = registry.claims.find(
      (entry: { claimId: string }) => entry.claimId === "CLM-MODA-ULTRABLONDE"
    );

    expect(claim).toBeDefined();
    expect(claim.reportedValue.maximumLiftLevels).toBe(4);
    expect(claim.reportedValue.developerLabel).toBe("40 Vol.");
    expect(claim.reportedValue.mixRatio).toBe("1:2");
    expect(claim.verification.claimStatus).toBe("source_verified");
    expect(claim.verification.freshnessStatus).toBe("unknown");
    expect(claim.verification.marketStatus).toBe("not_established");
    expect(claim.verification.professionalStatus).toBe("not_reviewed");
    expect(claim.executionStatus).toBe("not_executable");
    expect(record).toContain("CLM-MODA-ULTRABLONDE");
  });

  it("keeps the record descriptive, without grams, processing duration, or AWR changes", () => {
    expect(record).toContain("بدها أشقر رمادي؛ القاعدة الحالية داكنة");
    expect(record).toContain("existing 25% corrector ceiling");
    expect(record).toContain("remains unchanged");
    expect(record).toContain("No AWR is added, edited, renumbered, or reinterpreted");
    expect(record).not.toMatch(/\b\d+(?:\.\d+)?\s*(?:g|gr|gram|grams)\b/i);
    expect(record).not.toMatch(/\b\d+\s*(?:minutes?|mins?)\b/i);
    expect(record).not.toMatch(/AWR-\d+/);
  });
});
