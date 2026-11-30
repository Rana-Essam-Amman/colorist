import { describe, expect, it } from "vitest";
import initialRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import { resolveEvidenceClaim } from "../../backend/api/src/evidence-resolver.js";

const context = {
  market: "IT",
  productLine: "Moda&Styling",
  asOfDateTime: "2026-11-30T12:00:00.000Z"
};

describe("trusted evidence resolver", () => {
  it("does not promote current seeded Italy research to verified evidence", () => {
    const result = resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", context);
    expect(result.status).toBe("MANUFACTURER_CONFIRMATION_REQUIRED");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects evidence outside the explicitly requested market", () => {
    const result = resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", {
      ...context,
      market: "JO"
    });
    expect(result.status).toBe("NOT_APPLICABLE");
    expect(result.reasonCodes).toContain("claim_scope_mismatch");
  });

  it("blocks every claim participating in an unresolved conflict", () => {
    const result = resolveEvidenceClaim("CLM-MODA-INTENSIFIER-RANGE-7-4", context);
    expect(result.status).toBe("CONFLICT");
    expect(result.conflictIds).toContain("CNF-MODA-INTENSIFIER-DEPTH-005");
  });

  it("does not resolve unknown claim identifiers", () => {
    expect(resolveEvidenceClaim("CLM-UNREGISTERED", context).status).toBe("NOT_FOUND");
  });

  it("fails closed if a registry claim is made executable or loses source traceability", () => {
    const invalid = structuredClone(initialRegistry);
    const invalidClaim = invalid.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!invalidClaim) throw new Error("Expected seeded claim is missing");
    invalidClaim.executionStatus = "executable";
    expect(resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", context, invalid).status)
      .toBe("INVALID_REGISTRY");

    const missingSource = structuredClone(initialRegistry);
    const missingSourceClaim = missingSource.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!missingSourceClaim) throw new Error("Expected seeded claim is missing");
    missingSourceClaim.supportingSourceIds = ["SRC-MISSING"];
    expect(resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", context, missingSource).status)
      .toBe("INVALID_REGISTRY");
  });

  it("requires independently recorded professional and manufacturer approvals", () => {
    const approved = structuredClone(initialRegistry);
    const claim = approved.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    const source = approved.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
    if (!claim || !source) throw new Error("Expected seeded evidence fixture is missing");

    source.revisionStatus = "identified";
    source.revisionLabel = "Controlled manufacturer revision";
    claim.verification.claimStatus = "manufacturer_confirmed";
    claim.verification.authorityStatus = "manufacturer_primary";
    claim.verification.freshnessStatus = "current_revision";
    claim.verification.marketStatus = "applicable";
    claim.verification.exactnessStatus = "exact_text_match";
    claim.verification.professionalStatus = "reviewed";
    claim.verification.reviewRecordIds = ["REV-PROFESSIONAL", "REV-MANUFACTURER"];
    approved.reviewRecords.push(
      {
        reviewRecordId: "REV-PROFESSIONAL",
        reviewKind: "professional_review",
        reviewerRef: "reviewer-opaque-01",
        reviewerRole: "qualified_colorist",
        decision: "approved",
        reviewedAt: "2026-11-29T10:00:00.000Z",
        scope: "Elgon Moda&Styling IT",
        sourceIds: ["SRC-ELGON-MODA-ITALY-PDF"]
      },
      {
        reviewRecordId: "REV-MANUFACTURER",
        reviewKind: "manufacturer_confirmation",
        reviewerRef: "representative-opaque-01",
        reviewerRole: "manufacturer_representative",
        decision: "approved",
        reviewedAt: "2026-11-29T11:00:00.000Z",
        scope: "Elgon Moda&Styling IT",
        sourceIds: ["SRC-ELGON-MODA-ITALY-PDF"]
      }
    );

    const result = resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", context, approved);
    expect(result.status).toBe("VERIFIED_FOR_SCOPE");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects approvals later than the server assessment timestamp", () => {
    const approved = structuredClone(initialRegistry);
    const claim = approved.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!claim) throw new Error("Expected seeded evidence fixture is missing");
    claim.verification.claimStatus = "manufacturer_confirmed";
    claim.verification.authorityStatus = "manufacturer_primary";
    claim.verification.freshnessStatus = "current_revision";
    claim.verification.marketStatus = "applicable";
    claim.verification.exactnessStatus = "exact_text_match";
    claim.verification.professionalStatus = "reviewed";
    claim.verification.reviewRecordIds = ["REV-FUTURE"];
    const source = approved.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
    if (!source) throw new Error("Expected seeded source is missing");
    source.revisionStatus = "identified";
    source.revisionLabel = "Controlled manufacturer revision";
    approved.reviewRecords.push({
      reviewRecordId: "REV-FUTURE",
      reviewKind: "professional_review",
      reviewerRef: "reviewer-opaque-02",
      reviewerRole: "qualified_colorist",
      decision: "approved",
      reviewedAt: "2026-11-30T12:00:00.001Z",
      scope: "Elgon Moda&Styling IT",
      sourceIds: ["SRC-ELGON-MODA-ITALY-PDF"]
    });
    expect(resolveEvidenceClaim("CLM-MODA-ROOTS-TIME", context, approved).status)
      .toBe("PROFESSIONAL_REVIEW_REQUIRED");
  });
});
