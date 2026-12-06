import { describe, expect, it } from "vitest";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

const ids = [
  "CLM-10MIN-CHART-DEVELOPER-20VOL",
  "CLM-10MIN-CHART-PROCESSING-10MIN",
  "CLM-10MIN-CHART-NEUTRAL-REFRESH",
  "CLM-10MIN-CHART-GREY-0-40",
  "CLM-10MIN-CHART-GREY-40-70",
  "CLM-10MIN-CHART-GREY-70-100",
  "CLM-10MIN-CHART-WHEEL-7-28",
  "CLM-10MIN-CHART-BEIGE-7-82"
] as const;

function claim(id: string) {
  const result = registry.claims.find((item) => item.claimId === id);
  expect(result, `missing claim ${id}`).toBeDefined();
  return result!;
}

describe("10 MIN chart claim coverage", () => {
  it("registers each transcribed chart fact against the exact chart source and page locator", () => {
    const sourceIds = new Set(registry.sources.map((source) => source.sourceId));
    for (const id of ids) {
      const item = claim(id);
      expect(item.supportingSourceIds).toEqual(["SRC-ELGON-10MIN-COLOR-CHART-PDF"]);
      expect(item.sourceLocators).toHaveLength(1);
      expect(sourceIds.has(item.sourceLocators[0]?.sourceId ?? "")).toBe(true);
      expect(item.executionStatus).toBe("not_executable");
      expect(item.scope.market).toBeNull();
      expect(item.verification).toMatchObject({
        claimStatus: "source_verified",
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed",
        reviewRecordIds: []
      });
    }
  });

  it("preserves the 10 MIN application and Neutral blocks as separate literal claims", () => {
    expect(claim("CLM-10MIN-CHART-DEVELOPER-20VOL").reportedValue).toEqual({
      developer: "20 Vol"
    });
    expect(claim("CLM-10MIN-CHART-PROCESSING-10MIN").reportedValue).toEqual({
      printedProcessingTime: "10 MIN"
    });
    expect(claim("CLM-10MIN-CHART-NEUTRAL-REFRESH").reportedValue).toEqual({
      components: [
        { label: "Neutral", fraction: "1/2" },
        { label: "chosen 10 MIN shade", fraction: "1/2" }
      ],
      developer: "Oxi Cream 20 Vol",
      processingTimeMinutes: 5,
      applicationZone: "lengths_and_ends"
    });
  });

  it("retains all three printed gray-hair rows without deriving missing values", () => {
    expect(claim("CLM-10MIN-CHART-GREY-0-40").reportedValue).toEqual({
      whiteHairPercent: "0 - 40%",
      targetShadeFraction: "4/4",
      targetShadeVolumeMl: 60,
      naturalSeriesFraction: "-",
      naturalSeriesVolumeMl: null,
      oxiCreamVolumeMl: 60
    });
    expect(claim("CLM-10MIN-CHART-GREY-40-70").reportedValue).toEqual({
      whiteHairPercent: "40 - 70%",
      naturalSeriesFraction: "1/4",
      targetShadeFraction: "3/4",
      naturalSeriesVolumeMl: 15,
      targetShadeVolumeMl: 45,
      oxiCreamVolumeMl: 60
    });
    expect(claim("CLM-10MIN-CHART-GREY-70-100").reportedValue).toEqual({
      whiteHairPercent: "70 - 100%",
      naturalSeriesFraction: "1/2",
      targetShadeFraction: "1/2",
      naturalSeriesVolumeMl: 30,
      targetShadeVolumeMl: 30,
      oxiCreamVolumeMl: 60
    });
  });

  it("keeps 7.28 and 7.82 as separate observations in an unresolved conflict", () => {
    expect(claim("CLM-10MIN-CHART-WHEEL-7-28").reportedValue).toEqual({
      printedLabel: "7.28",
      graphic: "colour wheel"
    });
    expect(claim("CLM-10MIN-CHART-BEIGE-7-82").reportedValue).toEqual({
      printedLabel: "7.82",
      graphic: "Beige swatch family"
    });
    expect(claim("CLM-10MIN-CHART-WHEEL-7-28").verification.exactnessStatus).toBe("conflicting");
    expect(claim("CLM-10MIN-CHART-BEIGE-7-82").verification.exactnessStatus).toBe("conflicting");

    const conflict = registry.conflicts.find((item) => item.conflictId === "CNF-10MIN-CHART-7-28-7-82");
    expect(conflict).toMatchObject({
      status: "unresolved",
      claimIds: expect.arrayContaining([
        "CLM-10MIN-CHART-WHEEL-7-28",
        "CLM-10MIN-CHART-BEIGE-7-82",
        "CLM-10MIN-PAGE-VARIANT-7-82"
      ]),
      resolutionPolicy: "no_averaging_no_majority_vote_no_formula_execution",
      resolutionSourceIds: [],
      decisionRecord: null
    });
  });

  it("records the official page's selectable 7.82 variant without resolving the chart conflict", () => {
    const pageVariant = claim("CLM-10MIN-PAGE-VARIANT-7-82");
    expect(pageVariant.supportingSourceIds).toEqual(["SRC-ELGON-10MIN-EN-PAGE"]);
    expect(pageVariant.reportedValue).toEqual({ selectableShadeCode: "7.82" });
    expect(pageVariant.sourceLocators[0]).toMatchObject({
      sourceId: "SRC-ELGON-10MIN-EN-PAGE",
      section: "Product variants"
    });
    expect(pageVariant.executionStatus).toBe("not_executable");
    expect(pageVariant.verification).toMatchObject({
      freshnessStatus: "unknown",
      marketStatus: "not_established",
      professionalStatus: "not_reviewed"
    });
    const conflict = registry.conflicts.find((item) => item.conflictId === "CNF-10MIN-CHART-7-28-7-82");
    expect(conflict?.status).toBe("unresolved");
    expect(conflict?.claimIds).toContain("CLM-10MIN-PAGE-VARIANT-7-82");
    expect(conflict?.resolutionSourceIds).toEqual([]);
    expect(conflict?.decisionRecord).toBeNull();
  });

  it("does not allow chart claims to become executable through evidence transcription", () => {
    expect(ids.every((id) => claim(id).executionStatus === "not_executable")).toBe(true);
  });
});