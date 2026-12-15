import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readJson = (path: string) =>
  JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const evidence = readJson(
  "data/elgon/evidence/derived-color-science-yellow-mixes.json",
);
const catalog = readJson("data/elgon/italy/moda-styling.catalog.json");
const modaShadeCodes = new Set(
  catalog.entries
    .filter((entry: { entryType: string }) => entry.entryType === "shade")
    .map((entry: { code: string }) => entry.code),
);

describe("derived color-science yellow mix evidence", () => {
  it("preserves the six corrected formulas, component fractions, and explanations exactly", () => {
    expect(evidence.observations).toHaveLength(6);
    expect(evidence.observations.map((item: { exactFormula: string }) => item.exactFormula)).toEqual([
      "1/2 6 + 1/2 6/1",
      "1/2 7 + 1/2 7/38",
      "1/2 6 + 1/2 6/4",
      "1/2 5/555 + 1/2 6/57",
      "3/4 9 + 1/4 9/11",
      "1/2 6/00 + 1/2 6/55",
    ]);
    expect(evidence.observations.map((item: { label: string }) => item.label)).toEqual([
      "بني رمادي",
      "بني بيج",
      "نحاسي",
      "أحمر كرزي",
      "أشقر رمادي",
      "تغطية شيب مع أحمر",
    ]);
    expect(evidence.observations.every((item: { provenanceLabel: string }) =>
      item.provenanceLabel === "DERIVED FROM COLOR SCIENCE - YELLOW - NEEDS SWATCH TEST",
    )).toBe(true);
    expect(evidence.observations.every((item: { colorScienceExplanation: string }) =>
      typeof item.colorScienceExplanation === "string" && item.colorScienceExplanation.length > 0,
    )).toBe(true);
  });

  it("requires every target and component shade code to exist in the unchanged Moda&Styling catalog", () => {
    const allCodes = evidence.observations.flatMap((item: {
      shadeCodes: string[];
      components: Array<{ code: string }>;
    }) => [...item.shadeCodes, ...item.components.map((component) => component.code)]);
    expect(allCodes.length).toBeGreaterThan(0);
    for (const code of allCodes) {
      expect(modaShadeCodes.has(code), `Missing Moda&Styling catalog shade: ${code}`).toBe(true);
    }
  });

  it("preserves the owner-corrected substitutions and excludes the rejected spellings", () => {
    expect(evidence.observations[2].exactFormula).toBe("1/2 6 + 1/2 6/4");
    expect(evidence.observations[2].colorScienceExplanation).toContain("لا تستخدم 6/44");
    expect(evidence.observations[3].exactFormula).toBe("1/2 5/555 + 1/2 6/57");
    expect(evidence.observations[3].colorScienceExplanation).toContain("لا تستخدم 5/57");
    expect(evidence.observations[0].exactFormula).toBe("1/2 6 + 1/2 6/1");
    expect(evidence.observations[1].exactFormula).toBe("1/2 7 + 1/2 7/38");
    expect(evidence.observations[4].exactFormula).toBe("3/4 9 + 1/4 9/11");
    expect(evidence.observations[5].exactFormula).toBe("1/2 6/00 + 1/2 6/55");
  });

  it("records the manufacturer guide separately from the internal shade fractions", () => {
    expect(evidence.manufacturerGuide).toMatchObject({
      mixingRatio: "1:1 color to Oxi-Cream",
      oxidant: "20 Vol for the guide's first-coloring standard process",
      processingTime: "35 minutes for first coloring; up to 35–40 minutes where a higher grey percentage calls for longer development",
      sourceIds: expect.arrayContaining([
        "SRC-ELGON-MODA-EN-SALES-TOOLS-PDF",
        "SRC-ELGON-MODA-EN-PRODUCT-PAGE",
      ]),
    });
    expect(evidence.observations.every((item: { manufacturerGuideReference: string }) =>
      item.manufacturerGuideReference === "ELGON-MODA-GENERAL-GUIDE",
    )).toBe(true);
    expect(evidence.ratioHandling.distinction).toContain("separate ratio");
  });

  it("keeps fractions as fractions and never stores fixed gram quantities", () => {
    expect(evidence.ratioHandling.representation).toContain("exactly as supplied");
    expect(evidence.ratioHandling.representation).toContain("Do not persist fixed gram quantities");
    expect(evidence.ratioHandling.implementedInApplication).toBe(false);
    expect(JSON.stringify(evidence)).not.toMatch(/\\b\\d+\\s*g\\b/i);
  });

  it("keeps all six records evidence-only, non-executable, and outside application integration", () => {
    expect(evidence.provenanceLabel).toBe("DERIVED FROM COLOR SCIENCE - YELLOW - NEEDS SWATCH TEST");
    expect(evidence.evidenceOnly).toBe(true);
    expect(evidence.applicationIntegration).toBe("not_integrated");
    expect(evidence.executionStatus).toBe("not_executable");
    expect(evidence.observations.every((item: { executionStatus: string }) =>
      item.executionStatus === "not_executable",
    )).toBe(true);
    expect(evidence.constraints).toMatchObject({
      noAwrChanges: true,
      noCatalogChanges: true,
      noGateChanges: true,
      approved_for_formula_execution: false,
      noFixedGramQuantities: true,
      noApplicationIntegration: true,
      swatchTestRequired: true,
    });
  });
});
