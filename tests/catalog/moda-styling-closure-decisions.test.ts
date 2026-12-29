import { describe, expect, it } from "vitest";
import closure from "../../data/elgon/italy/moda-styling-closure-decisions.json" with { type: "json" };
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import chart from "../../data/elgon/italy/moda-styling.technical-chart.json" with { type: "json" };
import manifest from "../../data/elgon/evidence/oxi-cream-selector-review-manifest.json" with { type: "json" };

describe("Moda&Styling owner-adopted knowledge closure", () => {
  it("preserves the grey table as ml values from a user-supplied Elgon source excerpt", () => {
    expect(closure.closures.find((item) => item.id === "GREY_TABLE")).toMatchObject({
      status: "SOLVED_BY_SECOND_ELGON_SOURCE",
      source: {
        name: "Elgon Canada Manual",
        section: "COVERING GREY",
        provenance: "USER_SUPPLIED_SOURCE_EXCERPT",
        artifactStatus: "NOT_ATTACHED_IN_REPOSITORY",
        artifactSha256: null,
        authenticationStatus: "USER_SUPPLIED_EXCERPT_NOT_INDEPENDENTLY_AUTHENTICATED"
      },
      unit: "ml",
      rows: [
        { greyPercent: "0-40%", naturalMl: 0, targetMl: 60, oxiMl: 60 },
        { greyPercent: "40-70%", naturalMl: 15, targetMl: 45, oxiMl: 60 },
        { greyPercent: "70-100%", naturalMl: 30, targetMl: 30, oxiMl: 60 }
      ]
    });
    expect(closure.closures.find((item) => item.id === "GREY_TABLE")).toMatchObject({
      interpretation: expect.stringContaining("Do not convert ml to g")
    });
  });

  it("keeps the depth-5 intensifier precedence as an adopted working rule, not a manufacturer quote", () => {
    expect(closure.closures.find((item) => item.id === "INTENSIFY")).toMatchObject({
      status: "ADOPTED_INTERNAL_RULE",
      unit: "g",
      source: {
        provenance: "PROJECT_OWNER_ADOPTED_INTERPRETATION",
        manufacturerQuote: false
      },
      rules: [
        { if: "depth == 5", grams: 12 },
        { elseIf: "depth in 4..7", grams: 8 },
        { elseIf: "depth in 8..10", grams: 4 }
      ],
      precedence: expect.stringContaining("do not describe this precedence as a literal Elgon statement")
    });
  });

  it("keeps corrector selection visual and separate from numeric index mapping", () => {
    expect(closure.closures.find((item) => item.id === "CORRECTOR")).toMatchObject({
      status: "SOLVED_BY_VISUAL_MATCH",
      numericIndexToProductMapping: "NOT_PRESENT_DO_NOT_INFER",
      productByNeutralisedColour: {
        Green: "ANTI-RED",
        Blue: "BLUE",
        Violet: "VIOLET",
        Orange: "ORANGE",
        Red: "RED",
        "No pigment": "0/0"
      },
      quantitySource: expect.stringContaining("numeric indices 1-6 are not product-name mappings")
    });
  });

  it("preserves the adopted 10-20 Vol endpoint policy and AWR precedence", () => {
    expect(closure.closures.find((item) => item.id === "OXI_10_20_VOL")).toMatchObject({
      status: "SOLVED",
      rule: {
        applicableCell: "3-6% / 10-20 Vol",
        lift0to1OrDepositOnly: "10 Vol / 3%",
        lift1to2: "20 Vol / 6%",
        ambiguous: "DEFAULT 20 Vol",
        conflict: "AWR-017 and AWR-018 take precedence"
      },
      protectedRules: {
        "AWR-017": "DO_NOT_CHANGE",
        "AWR-018": "DO_NOT_CHANGE"
      }
    });
  });

  it("labels the 4-6 week recolour interval as a professional standard, not Elgon protocol", () => {
    expect(closure.closures.find((item) => item.id === "RECOLOUR_INTERVAL")).toMatchObject({
      status: "SOLVED_AS_SALON_SAFETY_RULE",
      source: {
        name: "Professional standard",
        provenance: "USER_SUPPLIED_PROFESSIONAL_STANDARD_EXCERPT",
        isElgonProtocol: false
      },
      interval: "4-6 weeks",
      application: "Regrowth only",
      lengths: "NO overlap on lengths",
      uiLabel: "Professional salon safety standard — not an Elgon manufacturer protocol"
    });
  });

  it("distinguishes the documented AI second pass from authenticated cell transcription and human review", () => {
    expect(closure.closures.find((item) => item.id === "OXI_CREAM_81_CELL_GRID")).toMatchObject({
      status: "DOCUMENTED_SECOND_REVIEW_COMPLETE",
      totalCells: 81,
      counts: { R: 15, S: 6, D: 15, VolCells: 45, RangeCells: 8 },
      countInvariant: expect.stringContaining("RangeCells=8 is a subset of VolCells=45"),
      reviewStatus: "DOCUMENTED_SECOND_REVIEW_COMPLETE",
      reviewClassification: "AI_SECOND_PASS_NOT_AUTHENTICATED_HUMAN_REVIEW",
      humanIndependentReviewStatus: "NOT_REVIEWED",
      cellLevelTranscriptionStatus: "NOT_TRANSCRIBED"
    });
    expect(manifest.cells).toHaveLength(81);
    expect(manifest.cells.every((cell) =>
      cell.transcriptionStatus === "NOT_TRANSCRIBED" &&
      cell.independentReviewStatus === "NOT_REVIEWED" &&
      cell.executionStatus === "not_executable"
    )).toBe(true);
    expect(chart.oxiCreamSelector.executionEnabled).toBe(false);
  });

  it("does not conflate the 87, 95, and 102 shade-count observations", () => {
    expect(catalog.shadeEntryCount).toBe(95);
    expect(catalog.auxiliaryColorProductCount).toBe(6);
    expect(closure.closures.find((item) => item.id === "CATALOG_VERSION")).toMatchObject({
      status: "SOLVED_AS_NOT_PROVEN_CURRENT",
      catalogShadeCount: 87,
      currentShadeCountClaimed: 102,
      repositoryTranscribedShadeEntryCount: 95,
      repositoryTranscribedAuxiliaryLabelCount: 6,
      publisherRevision: "UNKNOWN",
      scopeNote: expect.stringContaining("Do not reconcile 87, 95, and 102")
    });
  });

  it("keeps all execution authorizations and technical chart gates disabled", () => {
    expect(closure.executionAuthorization).toEqual({
      APPROVED_FOR_FORMULA_EXECUTION: false,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(chart.executionEnabled).toBe(false);
    expect(chart.whiteHairGrid.executionEnabled).toBe(false);
    expect(chart.correctors.executionEnabled).toBe(false);
    expect(chart.undertoneNeutralisingMatrix.executionEnabled).toBe(false);
    expect(chart.oxiCreamSelector.executionEnabled).toBe(false);
  });
});
