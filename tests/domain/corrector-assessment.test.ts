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
  sourceRevision: "2026-01",
  sourceLocator: "Page 10, verified mapping",
  sourceMarket: "IT",
  productLine: "Moda&Styling",
  reviewer: "Qualified reviewer",
  approvedMarkets: ["IT"],
  reviewedAt: "2026-11-28"
});

describe("evidence-gated corrector assessment", () => {
  it("blocks unclear hue or missing standardized lighting", () => {
    const input: CorrectorAssessmentInput = {
      ...base(),
      unwantedReflect: { reflect: "unclear", intensity: "strong", lightingProtocolId: null }
    };
    expect(assessCorrectorEvidence(input).status).toBe("blocked_insufficient_observation");
  });

  it("separates depth mismatch from hue neutralisation", () => {
    const input: CorrectorAssessmentInput = { ...base(), targetDepth: 8 };
    expect(assessCorrectorEvidence(input).status).toBe("blocked_depth_mismatch");
  });

  it("does not recommend neutralisation for trace reflect", () => {
    const input: CorrectorAssessmentInput = {
      ...base(),
      unwantedReflect: { reflect: "orange", intensity: "trace", lightingProtocolId: "neutral-light-v1" }
    };
    expect(assessCorrectorEvidence(input).status).toBe("no_neutralisation_indicated");
  });

  it("never maps the complementary wheel to an Elgon product by assumption", () => {
    const result = assessCorrectorEvidence(base());
    expect(result.status).toBe("blocked_no_verified_product_mapping");
    expect(result.candidateProductCodes).toEqual([]);
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("requires explicit market approval on the manufacturer mapping", () => {
    const input: CorrectorAssessmentInput = {
      ...base(),
      mappingEvidence: [approvedMapping()],
      market: "JO"
    };
    expect(assessCorrectorEvidence(input).status).toBe("blocked_no_verified_product_mapping");
  });

  it("returns a candidate only when mapping evidence is reviewed and market-approved", () => {
    const input: CorrectorAssessmentInput = { ...base(), mappingEvidence: [approvedMapping()] };
    const result = assessCorrectorEvidence(input);
    expect(result.status).toBe("professional_review_required");
    expect(result.candidateProductCodes).toEqual(["ELGON-EXAMPLE"]);
    expect(result.formulaGenerationAllowed).toBe(false);
  });
});
