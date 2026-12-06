import { describe, expect, it } from "vitest";
import chart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };

describe("Elgon Moda&Styling oxidant evidence boundaries", () => {
  it("preserves the catalog's Ultra Blonde 40 Vol protocol separately from the selector grid", () => {
    const ultraBlonde = chart.applicationProtocols.find(
      (protocol) => protocol.id === "moda-styling-ultra-blondes"
    );

    expect(ultraBlonde).toMatchObject({
      liftLevels: { max: 4 },
      timeMinutes: { min: 45, max: 60 },
      mixRatio: "1:2",
      developer: "40 Vol",
      sourceLocator: "PDF page 11, ULTRABIONDI / ULTRA BLONDE"
    });
  });

  it("preserves both concentration units in every populated Oxi-Cream selector cell", () => {
    const cells = chart.oxiCreamSelector.rows.flatMap((row) => row.cells);
    const oxidantCells = cells.filter((cell) => cell.kind === "oxidant");

    expect(chart.oxiCreamSelector.rows).toHaveLength(9);
    expect(cells).toHaveLength(81);
    expect(oxidantCells.length).toBeGreaterThan(0);

    const volumeLabels = new Set(oxidantCells.map((cell) => cell.volume));
    const concentrationLabels = new Set(oxidantCells.map((cell) => cell.concentration));

    expect([...volumeLabels].sort()).toEqual(["10 Vol", "10-20 Vol", "20 Vol", "30 Vol"].sort());
    expect([...concentrationLabels].sort()).toEqual(["3%", "3-6%", "6%", "9%"].sort());

    // 40 Vol is explicitly present in the Ultra Blonde application block,
    // not as a selectable cell in this 9x9 Oxi-Cream matrix.
    expect(volumeLabels.has("40 Vol")).toBe(false);
  });

  it("keeps the catalog transcription non-executable", () => {
    expect(chart.verificationStatus).toBe("in_review");
    expect(chart.executionEnabled).toBe(false);
    expect(chart.oxiCreamSelector.executionEnabled).toBe(false);
  });
});
