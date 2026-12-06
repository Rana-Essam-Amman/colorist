import { describe, expect, it } from "vitest";
import chart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };

function matrixCell(rowIndex: number, columnIndex: number) {
  const cell = chart.oxiCreamSelector.rows[rowIndex]?.cells[columnIndex];
  if (!cell) {
    throw new Error(`Missing Oxi-Cream matrix cell at row ${rowIndex}, column ${columnIndex}`);
  }
  return cell;
}

function whiteHairRow(index: number) {
  const row = chart.whiteHairGrid.rows[index];
  if (!row) {
    throw new Error(`Missing white-hair row at index ${index}`);
  }
  return row;
}

describe("Elgon Moda&Styling technical chart transcription", () => {
  it("retains source provenance and blocks execution", () => {
    expect(chart.source.sha256).toBe("c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e");
    expect(chart.source.revisionStatus).toBe("unknown");
    expect(chart.verificationStatus).toBe("in_review");
    expect(chart.executionEnabled).toBe(false);
  });

  it("transcribes all 81 Oxi-Cream matrix cells with explicit row and column coordinates", () => {
    expect(chart.oxiCreamSelector.rows).toHaveLength(9);
    for (const row of chart.oxiCreamSelector.rows) {
      expect(row.cells).toHaveLength(9);
      expect(row.cells.map((cell) => cell.targetLift)).toEqual([1,2,3,4,5,6,7,8,9]);
    }
    expect(matrixCell(0,0)).toMatchObject({kind:"oxidant",concentration:"3%",volume:"10 Vol"});
    expect(matrixCell(0,3)).toMatchObject({kind:"marker",marker:"S"});
    expect(matrixCell(0,4)).toMatchObject({kind:"marker",marker:"D"});
    expect(matrixCell(4,0)).toMatchObject({kind:"marker",marker:"R"});
    expect(matrixCell(8,8)).toMatchObject({kind:"oxidant",concentration:"3-6%",volume:"10-20 Vol"});
  });

  it("preserves page 11 application timing and mixing labels verbatim", () => {
    expect(chart.applicationProtocols).toMatchObject([
      {zone:"regrowth",timeMinutes:{min:35,max:45},mixRatio:"1:1"},
      {zone:"lengths",timeMinutes:{min:5,max:20},mixRatio:"1:1"},
      {zone:"global",timeMinutes:{min:45,max:60},mixRatio:"1:2",developer:"40 Vol",liftLevels:{max:4}}
    ]);
  });

  it("does not invent the missing natural-base fraction in the 0-40% white-hair row", () => {
    expect(whiteHairRow(0).naturalBaseFraction).toBeNull();
    expect(whiteHairRow(0).targetShadeFraction).toBe(0.25);
    expect(whiteHairRow(1)).toMatchObject({naturalBaseFraction:0.25,targetShadeFraction:0.75});
    expect(whiteHairRow(2)).toMatchObject({naturalBaseFraction:0.5,targetShadeFraction:0.5});
    expect(chart.whiteHairGrid.executionEnabled).toBe(false);
  });

  it("keeps neutralisation percentages separate from intensification gram totals", () => {
    expect(chart.correctors.neutralisationPercentByPrintedShade.map((item) => item.percent)).toEqual([1,2,4,6,8,10]);
    expect(chart.correctors.percentBasis).toBe("total_mixture");
    expect(chart.correctors.intensificationTotalsByToneDepth).toEqual([
      {toneDepth:"10-8",totalGrams:4},{toneDepth:"7-4",totalGrams:8},{toneDepth:"5",totalGrams:12}
    ]);
    expect(chart.correctors.executionEnabled).toBe(false);
  });

  it("does not infer undertone names from uncalibrated coloured dots", () => {
    expect(chart.undertoneNeutralisingMatrix.status).toBe("VISUAL_OBSERVATION_ONLY");
    expect(chart.undertoneNeutralisingMatrix.rows).toHaveLength(10);
    expect(chart.undertoneNeutralisingMatrix.manufacturerProductNameMappingStatus).toBe("NOT_PRESENT_IN_THIS_CATALOG");
  });
  it("transcribes the six manufacturer corrector swatch labels without guessing their numeric dose-code mapping", () => {
    expect(chart.correctors.manufacturerSwatches).toEqual([
      {printedLabel:"0/0",row:1,column:1},
      {printedLabel:"BLUE",row:1,column:2},
      {printedLabel:"ANTI-RED",row:1,column:3},
      {printedLabel:"ORANGE",row:2,column:1},
      {printedLabel:"RED",row:2,column:2},
      {printedLabel:"VIOLET",row:2,column:3}
    ]);
    expect(chart.correctors.numericNeutralisationMappingStatus).toBe("NOT_PRESENT_IN_THIS_CATALOG");
    expect(chart.correctors.executionEnabled).toBe(false);
  });


  it("matches every Oxi-Cream cell against the page 12 visual audit", () => {
    const expectedRows = [
      ["3/10","6/20","9/30","S","D","D","D","D","D"],
      ["3/10","3-6/10-20","6/20","9/30","S","D","D","D","D"],
      ["3/10","3/10","3-6/10-20","6/20","9/30","S","D","D","D"],
      ["3/10","3/10","3/10","3-6/10-20","6/20","9/30","S","D","D"],
      ["R","3/10","3/10","3/10","3-6/10-20","6/20","9/30","S","D"],
      ["R","R","3/10","3/10","3/10","3-6/10-20","6/20","9/30","S"],
      ["R","R","R","3/10","3/10","3/10","3-6/10-20","6/20","9/30"],
      ["R","R","R","R","3/10","3/10","3/10","3-6/10-20","6/20"],
      ["R","R","R","R","R","3/10","3/10","3/10","3-6/10-20"]
    ];

    expect(expectedRows).toHaveLength(9);
    expectedRows.forEach((expectedRow, rowIndex) => {
      expect(expectedRow).toHaveLength(9);
      expectedRow.forEach((expected, columnIndex) => {
        const actual = matrixCell(rowIndex, columnIndex);
        if (expected === "R" || expected === "S" || expected === "D") {
          expect(actual).toEqual({
            targetLift: columnIndex + 1,
            kind: "marker",
            marker: expected
          });
          return;
        }

        const [concentration, volume] = expected.split("/");
        expect(actual).toEqual({
          targetLift: columnIndex + 1,
          kind: "oxidant",
          concentration: concentration === "3-6" ? "3-6%" : `${concentration}%`,
          volume: volume === "10-20" ? "10-20 Vol" : `${volume} Vol`
        });
      });
    });
  });

  it("preserves the manufacturer's exact R, S, and D marker meanings", () => {
    expect(chart.oxiCreamSelector.markers).toEqual({
      R: "Re-pigment before applying color",
      S: "Use highlift",
      D: "Pre-lighten with bleach"
    });
    expect(chart.oxiCreamSelector.executionEnabled).toBe(false);
  });

});
