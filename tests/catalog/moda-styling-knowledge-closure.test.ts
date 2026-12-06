import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import chart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };
import manifest from "../../data/elgon/evidence/oxi-cream-selector-review-manifest.json" with { type: "json" };

describe("Moda&Styling catalog knowledge closure", () => {
  it("keeps shade entries separate from auxiliary corrector labels", () => {
    const shades = catalog.entries.filter((entry) => entry.entryType === "shade");
    const correctors = catalog.entries.filter((entry) => entry.entryType === "auxiliary_color_product");

    expect(shades).toHaveLength(95);
    expect(correctors.map((entry) => entry.code).sort()).toEqual(
      ["0/0", "ANTI-RED", "BLUE", "ORANGE", "RED", "VIOLET"].sort()
    );
    expect(catalog.entries).toHaveLength(101);
  });

  it("preserves the separate Ultra Blonde 40 Vol instruction", () => {
    expect(chart.applicationProtocols.find((protocol) => protocol.id === "moda-styling-ultra-blondes"))
      .toMatchObject({
        liftLevels: { max: 4 },
        timeMinutes: { min: 45, max: 60 },
        mixRatio: "1:2",
        developer: "40 Vol",
        sourceLocator: "PDF page 11, ULTRABIONDI / ULTRA BLONDE"
      });
  });

  it("preserves the 81-cell Oxi-Cream selector without inserting 40 Vol into it", () => {
    const cells = chart.oxiCreamSelector.rows.flatMap((row) => row.cells);
    const counts = cells.reduce<Record<string, number>>((result, cell) => {
      const key = cell.kind === "marker" ? cell.marker : `${cell.concentration} / ${cell.volume}`;
      if (key === undefined) {
        throw new Error("Oxi-Cream selector cell has no stable label");
      }
      result[key] = (result[key] ?? 0) + 1;
      return result;
    }, {});

    expect(chart.oxiCreamSelector.rows).toHaveLength(9);
    expect(cells).toHaveLength(81);
    expect(counts).toEqual({
      "3% / 10 Vol": 22,
      "3-6% / 10-20 Vol": 8,
      "6% / 20 Vol": 8,
      "9% / 30 Vol": 7,
      R: 15,
      S: 6,
      D: 15
    });
    expect(cells.filter((cell) => cell.kind === "oxidant").some((cell) => cell.volume === "40 Vol")).toBe(false);
  });

  it("keeps source gaps and review state non-executable", () => {
    expect(chart.whiteHairGrid.rows[0]).toMatchObject({
      whiteHairPercent: { min: 0, max: 40 },
      naturalBaseFraction: null,
      targetShadeFraction: 0.25
    });
    expect(chart.correctors.intensificationTotalsByToneDepth).toEqual([
      { toneDepth: "10-8", totalGrams: 4 },
      { toneDepth: "7-4", totalGrams: 8 },
      { toneDepth: "5", totalGrams: 12 }
    ]);
    expect(manifest.cells).toHaveLength(81);
    expect(manifest.cells.every((cell) =>
      cell.transcriptionStatus === "NOT_TRANSCRIBED" &&
      cell.independentReviewStatus === "NOT_REVIEWED" &&
      cell.executionStatus === "not_executable"
    )).toBe(true);
    expect(chart.executionEnabled).toBe(false);
    expect(chart.oxiCreamSelector.executionEnabled).toBe(false);
  });
});
