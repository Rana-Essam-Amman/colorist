import { describe, expect, it } from "vitest";
import { assessCorrectorEvidence, type CorrectorAssessmentInput, type CorrectorMappingEvidence } from "../../src/domain/correction/corrector-assessment.js";
import correctorPolicy from "../../data/elgon/policies/moda-styling-corrector-percentage-policy.json";

const base = (): CorrectorAssessmentInput => ({
  zone: "midLengths",
  unwantedReflect: { reflect: "orange", intensity: "moderate", lightingProtocolId: "neutral-light-v1" },
  desiredReflect: "neutral",
  targetDepth: 7,
  observedDepth: 7,
  mappingEvidence: [],
  market: "IT"
});

const approvedMapping = (): CorrectorMappingEvidence => ({
  productCode: "ELGON-EXAMPLE",
  productDisplayName: "Example",
  neutralizes: "orange",
  sourceDocument: "Official Elgon technical document",
  sourceUrl: "https://elgoncosmetic.com/example.pdf",
  sourceRevision: "2026-01",
  sourceLocator: "Page 10, verified mapping",
  accessedOn: "2026-11-28",
  sourceMarket: "IT",
  productLineId: "moda-styling-125ml",
  reviewer: "Qualified reviewer",
  approvedMarkets: ["IT"],
  reviewedAt: "2026-11-28"
});

describe("evidence-gated corrector assessment", () => {
  it("blocks unclear hue, unclear desired reflect or missing standardized lighting", () => {
    expect(assessCorrectorEvidence({
      ...base(),
      unwantedReflect: { reflect: "unclear", intensity: "strong", lightingProtocolId: null }
    }).status).toBe("blocked_insufficient_observation");
    expect(assessCorrectorEvidence({ ...base(), desiredReflect: "unclear" }).status)
      .toBe("blocked_insufficient_observation");
  });

  it("separates depth mismatch and invalid levels from hue neutralisation", () => {
    expect(assessCorrectorEvidence({ ...base(), targetDepth: 8 }).status).toBe("blocked_depth_mismatch");
    expect(assessCorrectorEvidence({ ...base(), observedDepth: 13 }).status).toBe("blocked_depth_mismatch");
  });

  it("does not recommend neutralisation for trace reflect", () => {
    expect(assessCorrectorEvidence({
      ...base(),
      unwantedReflect: { reflect: "orange", intensity: "trace", lightingProtocolId: "neutral-light-v1" }
    }).status).toBe("no_neutralisation_indicated");
  });

  it("never maps the complementary wheel to an Elgon product by assumption", () => {
    const result = assessCorrectorEvidence(base());
    expect(result.status).toBe("blocked_no_verified_product_mapping");
    expect(result.candidateProductCodes).toEqual([]);
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("requires explicit market approval on the manufacturer mapping", () => {
    expect(assessCorrectorEvidence({
      ...base(), mappingEvidence: [approvedMapping()], market: "JO"
    }).status).toBe("blocked_no_verified_product_mapping");
  });

  it("rejects malformed URLs, impossible dates and blank identifiers", () => {
    const invalidMappings: CorrectorMappingEvidence[] = [
      { ...approvedMapping(), sourceUrl: "http://elgoncosmetic.com/example.pdf" },
      { ...approvedMapping(), accessedOn: "2026-02-31" },
      { ...approvedMapping(), reviewedAt: "2026-99-99" },
      { ...approvedMapping(), productCode: "   " }
    ];
    for (const mapping of invalidMappings) {
      expect(assessCorrectorEvidence({ ...base(), mappingEvidence: [mapping] }).status)
        .toBe("blocked_no_verified_product_mapping");
    }
  });

  it("returns a candidate only when complete source provenance and market approval are present", () => {
    const result = assessCorrectorEvidence({ ...base(), mappingEvidence: [approvedMapping()] });
    expect(result.status).toBe("professional_review_required");
    expect(result.candidateProductCodes).toEqual(["ELGON-EXAMPLE"]);
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("rejects corrector shares above 25% of the total mixture", () => {
    expect(assessCorrectorEvidence({ ...base(), requestedCorrectorPercent: 25.01 }).status)
      .toBe("rejected_corrector_share_over_limit");
    expect(assessCorrectorEvidence({ ...base(), requestedCorrectorPercent: 50 }).status)
      .toBe("rejected_corrector_share_over_limit");
    expect(assessCorrectorEvidence({ ...base(), mappingEvidence: [approvedMapping()], requestedCorrectorPercent: 25 }).status)
      .toBe("professional_review_required");
    expect(correctorPolicy.conflictingClaim).toMatchObject({ reportedPercent: 50, status: "BLOCKED" });
    expect(correctorPolicy.doubleZeroClassification).toMatchObject({
      slash00GreyCoverageRole: "NOT_ESTABLISHED",
      naturalBaseColumnMapping: "BLOCKED",
      conflictId: "CNF-MODA-GREY-BASE-001",
      conflictStatus: "unresolved"
    });
  });

  it("blocks invalid corrector share values and never enables formula generation", () => {
    for (const value of [-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = assessCorrectorEvidence({ ...base(), requestedCorrectorPercent: value });
      expect(result.status).toBe("blocked_invalid_corrector_share");
      expect(result.formulaGenerationAllowed).toBe(false);
    }
  });
});
