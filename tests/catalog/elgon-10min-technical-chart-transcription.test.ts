import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import chart from "../../data/elgon/10min/technical-chart-transcription.json" with { type: "json" };
import schema from "../../schemas/elgon-10min-technical-chart.schema.json" with { type: "json" };
import pageInventory from "../../data/elgon/10min/page-shade-inventory.json" with { type: "json" };

const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);

describe("Elgon 10 MIN 2025 technical chart transcription", () => {
  it("validates as a source-linked but unreviewed artifact with execution blocked", () => {
    expect(validate(chart)).toBe(true);
    expect(chart.source.artifactSha256).toBeNull();
    expect(chart.source.revisionStatus).toBe("unknown");
    expect(chart.source.marketApplicability).toEqual([]);
    expect(chart.executionEnabled).toBe(false);
    expect(chart.governance.formulaGenerationAllowed).toBe(false);
    expect(chart.governance.chemicalExecutionAllowed).toBe(false);
  });

  it("transcribes exactly 36 shade labels and keeps Neutral separate", () => {
    const codes = chart.shadeFamilies.flatMap((family) => family.codes);
    expect(codes).toHaveLength(36);
    expect(new Set(codes).size).toBe(36);
    expect(codes).toContain("7.82");
    expect(codes).not.toContain("7.28");
    expect(chart.additionalNamedVariant).toMatchObject({
      printedLabel: "0.0",
      manufacturerName: "NEUTRO / NEUTRAL / NEUTRAL",
      relationshipTo36ShadeCount: "separate_named_neutral_variant"
    });
  });

  it("reconciles the 36 chart labels against the separate 36-label official page snapshot", () => {
    const chartCodes = chart.shadeFamilies.flatMap((family) => family.codes).sort();
    const pageCodes = pageInventory.shades.map((shade) => shade.shadeCode).sort();
    expect(chartCodes).toEqual(pageCodes);
    expect(pageInventory.additionalVariantLabels).toMatchObject([
      { printedLabel: "0.0", mappedProductName: "Neutral", relationshipToNeutral: "confirmed_by_linked_chart", linkedChartSourceId: "SRC-ELGON-10MIN-COLOR-CHART-PDF" }
    ]);
  });

  it("preserves the chart-only 7.28 versus 7.82 discrepancy without normalizing either label", () => {
    expect(chart.unresolvedGraphicDiscrepancies).toEqual([
      expect.objectContaining({
        printedLabel: "7.28",
        relatedPrintedLabel: "7.82",
        status: "unresolved"
      })
    ]);
  });

  it("retains application labels without inferring ratio operand order", () => {
    expect(chart.applicationLabels).toMatchObject({
      printedMixRatio: "1:1",
      printedDeveloper: "20 Vol",
      printedProcessingTime: "10 MIN",
      ratioOperandOrder: "not_specified_in_table",
      executionEnabled: false
    });
  });

  it("preserves the neutral refresh instructions as a separate source block", () => {
    expect(chart.neutralRefreshInstruction).toMatchObject({
      printedComponents: [
        { label: "Neutro", printedFraction: "1/2" },
        { label: "chosen 10 MIN shade", printedFraction: "1/2" }
      ],
      printedDeveloper: "Oxi Cream 20 Vol",
      printedProcessingTimeMinutes: 5,
      applicationZone: "lengths_and_ends",
      executionEnabled: false
    });
  });

  it("retains all three gray-hair table rows as printed and keeps them non-executable", () => {
    expect(chart.grayCoverageTable.rows).toEqual([
      {
        grayHairPercentPrinted: "0 - 40%",
        targetShadeFractionPrinted: "4/4",
        targetShadeVolumeMlPrinted: 60,
        naturalSeriesFractionPrinted: "-",
        naturalSeriesVolumeMlPrinted: null,
        oxiCreamVolumeMlPrinted: 60
      },
      {
        grayHairPercentPrinted: "40 - 70%",
        targetShadeFractionPrinted: "3/4",
        targetShadeVolumeMlPrinted: 45,
        naturalSeriesFractionPrinted: "1/4",
        naturalSeriesVolumeMlPrinted: 15,
        oxiCreamVolumeMlPrinted: 60
      },
      {
        grayHairPercentPrinted: "70 - 100%",
        targetShadeFractionPrinted: "1/2",
        targetShadeVolumeMlPrinted: 30,
        naturalSeriesFractionPrinted: "1/2",
        naturalSeriesVolumeMlPrinted: 30,
        oxiCreamVolumeMlPrinted: 60
      }
    ]);
    expect(chart.grayCoverageTable["100PercentGrayHairAdditionalProcessingMinutesPrinted"]).toBe(5);
    expect(chart.grayCoverageTable.executionEnabled).toBe(false);
  });

  it("rejects attempts to promote the transcription into executable knowledge", () => {
    const candidate = structuredClone(chart) as unknown as {
      executionEnabled: boolean;
      governance: { formulaGenerationAllowed: boolean; chemicalExecutionAllowed: boolean };
    };
    candidate.executionEnabled = true;
    expect(validate(candidate)).toBe(false);

    candidate.executionEnabled = false;
    candidate.governance.formulaGenerationAllowed = true;
    expect(validate(candidate)).toBe(false);
    candidate.governance.formulaGenerationAllowed = false;
    candidate.governance.chemicalExecutionAllowed = true;
    expect(validate(candidate)).toBe(false);
  });
});