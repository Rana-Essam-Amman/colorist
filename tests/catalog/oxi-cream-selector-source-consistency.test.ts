import { describe, expect, it } from "vitest";
import technicalChart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };
import reviewManifest from "../../data/elgon/evidence/oxi-cream-selector-review-manifest.json" with { type: "json" };

// This expected matrix is an assistant-only visual consistency comparison of
// the salon-supplied PDF page 12 (SHA-256 recorded in the accompanying audit).
// It is not an authenticated human transcription/review event and cannot
// promote the manifest, manufacturer knowledge, or execution status.
const sourceObservedMatrix = [
  ["3% / 10 Vol", "6% / 20 Vol", "9% / 30 Vol", "S", "D", "D", "D", "D", "D"],
  ["3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol", "S", "D", "D", "D", "D"],
  ["3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol", "S", "D", "D", "D"],
  ["3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol", "S", "D", "D"],
  ["R", "3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol", "S", "D"],
  ["R", "R", "3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol", "S"],
  ["R", "R", "R", "3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol", "9% / 30 Vol"],
  ["R", "R", "R", "R", "3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol", "6% / 20 Vol"],
  ["R", "R", "R", "R", "R", "3% / 10 Vol", "3% / 10 Vol", "3% / 10 Vol", "3-6% / 10-20 Vol"]
] as const;

function normalizeCell(cell: (typeof technicalChart.oxiCreamSelector.rows)[number]["cells"][number]): string {
  return cell.kind === "marker" ? (cell.marker ?? "<missing-marker>") : `${cell.concentration} / ${cell.volume}`;
}

describe("Oxi-Cream selector assistant source-consistency audit", () => {
  it("matches all 81 page-12 cells against the technical-chart data", () => {
    const actual = technicalChart.oxiCreamSelector.rows.map((row) =>
      row.cells.map(normalizeCell)
    );

    expect(technicalChart.oxiCreamSelector.rows).toHaveLength(9);
    expect(actual.every((row) => row.length === 9)).toBe(true);
    expect(actual.flat()).toHaveLength(81);
    expect(actual).toEqual(sourceObservedMatrix);

    const values = actual.flat();
    expect(values.filter((value) => !["R", "S", "D"].includes(value))).toHaveLength(45);
    expect(values.filter((value) => value === "R")).toHaveLength(15);
    expect(values.filter((value) => value === "S")).toHaveLength(6);
    expect(values.filter((value) => value === "D")).toHaveLength(15);
  });

  it("keeps the assistant comparison separate from authenticated review and execution", () => {
    expect(technicalChart.oxiCreamSelector.executionEnabled).toBe(false);
    expect(reviewManifest.cells).toHaveLength(81);
    expect(reviewManifest.cells.every((cell) =>
      cell.printedContent === null &&
      cell.technicalInterpretation === null &&
      cell.transcriptionStatus === "NOT_TRANSCRIBED" &&
      cell.transcriptionReviewEventId === null &&
      cell.independentReviewStatus === "NOT_REVIEWED" &&
      cell.independentReviewEventId === null &&
      cell.reviewerIdentityStatus === "UNVERIFIED" &&
      cell.executionStatus === "not_executable"
    )).toBe(true);
  });
});
