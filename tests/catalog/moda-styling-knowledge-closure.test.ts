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

  it("keeps the 0-40% white-hair completion explicitly inferred and non-executable", () => {
    expect(chart.whiteHairGrid.rows[0]).toMatchObject({
      naturalBaseFraction: null,
      targetShadeFraction: 0.25
    });
    expect(chart.whiteHairGrid).not.toHaveProperty("inferredCompletion");
    expect(chart.whiteHairGrid.rows[0]?.notes).toContain("UNKNOWN / BLOCKED");
    expect(chart.whiteHairGrid.executionEnabled).toBe(false);
  });

  it("keeps Neutralise percentages separate from Intensify gram totals", () => {
    expect(chart.correctors.neutralisationPercentByPrintedShade).toEqual([
      { printedShade: "1", percent: 1 },
      { printedShade: "2", percent: 2 },
      { printedShade: "3", percent: 4 },
      { printedShade: "4", percent: 6 },
      { printedShade: "5", percent: 8 },
      { printedShade: "6", percent: 10 }
    ]);
    expect(chart.correctors.percentBasis).toBe("total_mixture");
    expect(chart.correctors.intensificationPrecedence).toMatchObject({
      depth5PrintedRowGrams: 12,
      overlappingPrintedRange: "7-4",
      status: "UNKNOWN_BLOCKED",
      executionEnabled: false
    });
    expect(chart.correctors.productNameMappingStatus).toBe("NOT_PRESENT_IN_THIS_CATALOG");
    expect(chart.correctors.numericNeutralisationMappingStatus).toBe("NOT_PRESENT_IN_THIS_CATALOG");
    expect(chart.correctors.executionEnabled).toBe(false);
  });

  it("records same-row undertone dots as approximate visual observations only", () => {
    expect(chart.undertoneNeutralisingMatrix).toMatchObject({
      status: "VISUAL_OBSERVATION_ONLY",
      rowPairingStatus: "SAME_ROW_PAIRING_VISIBLE",
      colorInterpretationStatus: "APPROXIMATE_VISUAL_LABELS_NOT_CALIBRATED",
      manufacturerProductNameMappingStatus: "NOT_PRESENT_IN_THIS_CATALOG",
      executionEnabled: false
    });
    expect(chart.undertoneNeutralisingMatrix.rows).toHaveLength(10);
    expect(chart.undertoneNeutralisingMatrix.rows[0]).toMatchObject({
      naturalDepth: 1,
      undertoneVisual: "very dark, appears black"
    });
    expect(chart.undertoneNeutralisingMatrix.rows[9]).toMatchObject({
      naturalDepth: 10,
      neutralisingVisual: "light violet"
    });
    expect(chart.undertoneNeutralisingMatrix.rows[4]).toMatchObject({
      naturalDepth: 5,
      undertoneVisual: "red"
    });
  });

  it("preserves Oxi-Cream spot checks, printed ranges, and R/S/D meanings", () => {
    const cell = (naturalLevel: number, targetLift: number) =>
      chart.oxiCreamSelector.rows
        .find((row) => row.naturalLevel === naturalLevel)!
        .cells.find((entry) => entry.targetLift === targetLift);

    expect(cell(1, 4)).toMatchObject({ kind: "marker", marker: "S" });
    expect(cell(1, 5)).toMatchObject({ kind: "marker", marker: "D" });
    expect(cell(5, 1)).toMatchObject({ kind: "marker", marker: "R" });
    expect(cell(9, 9)).toMatchObject({
      kind: "oxidant",
      concentration: "3-6%",
      volume: "10-20 Vol"
    });
    expect(chart.oxiCreamSelector.markers).toEqual({
      R: "Re-pigment before applying color",
      S: "Use highlift",
      D: "Pre-lighten with bleach"
    });
    expect(chart.oxiCreamSelector.rangeHandling).toMatchObject({
      printedRangeCellsMustRemainRanges: true,
      endpointSelection: "NOT_SPECIFIED",
      executionEnabled: false
    });
  });

  it("records Jordan market applicability as project-owner-attested without changing source provenance", () => {
    expect(chart.sourceMarket).toBe("IT");
    expect(chart.marketApplicability).toMatchObject({
      targetMarket: "JO",
      status: "USER_ATTESTED_MATCH",
      attestationSource: "PROJECT_OWNER_STATEMENT_IN_CONVERSATION"
    });
  });

  it("records the Meta AI second pass without treating it as authenticated human review", () => {
    expect(chart.evidenceSupplement.secondaryReview).toMatchObject({
      reviewer: "Meta AI",
      reviewClass: "AI_SECOND_PASS_NOT_AUTHENTICATED_HUMAN_REVIEW",
      humanIndependentReviewStatus: "NOT_REVIEWED",
      executionAuthorization: false
    });
  });

  it("records the recolour interval as unspecified in this catalog, not as zero days", () => {
    expect(chart.recolourInterval).toMatchObject({
      status: "NOT_SPECIFIED_IN_THIS_CATALOG",
      executionStatus: "BLOCKED"
    });
    expect(chart.executionEnabled).toBe(false);
  });

});
