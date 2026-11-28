import { describe, expect, it } from "vitest";
import { assessCorrectorEvidence, type CorrectorAssessmentInput, type CorrectorMappingEvidence } from "../../src/domain/correction/corrector-assessment.js";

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

  it("rejects non-canonical source provenance and impossible dates", () => {
    const invalidMappings: CorrectorMappingEvidence[] = [
      { ...approvedMapping(), sourceUrl: "http://elgoncosmetic.com/example.pdf" },
      { ...approvedMapping(), sourceMarket: "JO" },
      { ...approvedMapping(), productLineId: "other-line" },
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
});
