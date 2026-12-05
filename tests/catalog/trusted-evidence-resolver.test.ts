import { describe, expect, it } from "vitest";
import initialRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import {
  resolveEvidenceClaim,
  type EvidenceResolutionContext,
  type EvidenceResolverDependencies
} from "../../backend/api/src/evidence-resolver.js";
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";

const seedRegistry: EvidenceRegistry = initialRegistry;

const context: EvidenceResolutionContext = {
  market: "IT",
  productLine: "Moda&Styling",
  asOfDateTime: "2026-11-30T12:00:00.000Z"
};

const resolve = (
  claimId: string,
  scope: EvidenceResolutionContext = context,
  registry: EvidenceRegistry = seedRegistry,
  verifyReviewerCredential: EvidenceResolverDependencies["verifyReviewerCredential"] = async () => true
) => resolveEvidenceClaim(claimId, scope, { verifyReviewerCredential }, registry);

function approvedFixture() {
  const registry = structuredClone(seedRegistry);
  const claim = registry.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
  const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
  if (!claim || !source) throw new Error("Expected seeded evidence fixture is missing");

  source.marketApplicability = ["IT"]; // Synthetic test-only manufacturer scope; not production evidence.
  claim.scope.market = "IT"; // Synthetic test-only claim scope.
  source.revisionStatus = "identified";
  source.revisionLabel = "Controlled manufacturer revision";
  claim.verification.claimStatus = "manufacturer_confirmed";
  claim.verification.authorityStatus = "manufacturer_primary";
  claim.verification.freshnessStatus = "current_revision";
  claim.verification.marketStatus = "applicable";
  claim.verification.exactnessStatus = "exact_text_match";
  claim.verification.professionalStatus = "reviewed";
  claim.verification.reviewRecordIds = ["REV-PROFESSIONAL", "REV-MANUFACTURER"];
  registry.reviewRecords.push(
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
  return registry;
}

describe("trusted evidence resolver", () => {
  it("does not promote current seeded Italy research to verified evidence", async () => {
    const result = await resolve("CLM-MODA-ROOTS-TIME");
    expect(result.status).toBe("EVIDENCE_INCOMPLETE");
    expect(result.reasonCodes).toContain("claim_market_not_established");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("keeps evidence blocked when the claim market has not been established", async () => {
    const result = await resolve("CLM-MODA-ROOTS-TIME", { ...context, market: "JO" });
    expect(result.status).toBe("EVIDENCE_INCOMPLETE");
    expect(result.reasonCodes).toContain("claim_market_not_established");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("blocks every claim participating in an unresolved conflict", async () => {
    const result = await resolve("CLM-MODA-INTENSIFIER-RANGE-7-4");
    expect(result.status).toBe("CONFLICT");
    expect(result.conflictIds).toContain("CNF-MODA-INTENSIFIER-DEPTH-005");
  });

  it("blocks page-level grey coverage and both chart bands while their scope conflict is unresolved", async () => {
    for (const claimId of [
      "CLM-MODA-EN-GREY-COVERAGE-WITHOUT-BASE",
      "CLM-MODA-GREY-40-70",
      "CLM-MODA-GREY-70-100"
    ]) {
      const result = await resolve(claimId);
      expect(result.status).toBe("CONFLICT");
      expect(result.conflictIds).toContain("CNF-MODA-GREY-BASE-001");
      expect(result.formulaGenerationAllowed).toBe(false);
      expect(result.chemicalExecutionAllowed).toBe(false);
    }
  });

  it("does not resolve unknown claim identifiers", async () => {
    expect((await resolve("CLM-UNREGISTERED")).status).toBe("NOT_FOUND");
  });

  it("fails closed if a registry claim is made executable or loses source traceability", async () => {
    const invalid = structuredClone(seedRegistry);
    const invalidClaim = invalid.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!invalidClaim) throw new Error("Expected seeded claim is missing");
    invalidClaim.executionStatus = "executable";
    expect((await resolve("CLM-MODA-ROOTS-TIME", context, invalid)).status).toBe("INVALID_REGISTRY");

    const missingSource = structuredClone(seedRegistry);
    const missingSourceClaim = missingSource.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!missingSourceClaim) throw new Error("Expected seeded claim is missing");
    missingSourceClaim.supportingSourceIds = ["SRC-MISSING"];
    expect((await resolve("CLM-MODA-ROOTS-TIME", context, missingSource)).status).toBe("INVALID_REGISTRY");
  });

  it("requires independently recorded professional and manufacturer approvals", async () => {
    const result = await resolve("CLM-MODA-ROOTS-TIME", context, approvedFixture());
    expect(result.status).toBe("VERIFIED_FOR_SCOPE");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("does not trust review role labels without a server-side credential verifier", async () => {
    const result = await resolve("CLM-MODA-ROOTS-TIME", context, approvedFixture(), async () => false);
    expect(result.status).toBe("REVIEWER_IDENTITY_UNVERIFIED");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });


  it("fails closed when the credential service is unavailable", async () => {
    const result = await resolve("CLM-MODA-ROOTS-TIME", context, approvedFixture(), async () => {
      throw new Error("credential service unavailable");
    });
    expect(result.status).toBe("REVIEWER_IDENTITY_UNVERIFIED");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("rejects approvals later than the server assessment timestamp", async () => {
    const approved = approvedFixture();
    const claim = approved.claims.find((item) => item.claimId === "CLM-MODA-ROOTS-TIME");
    if (!claim) throw new Error("Expected seeded claim is missing");
    claim.verification.reviewRecordIds = ["REV-FUTURE"];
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
    expect((await resolve("CLM-MODA-ROOTS-TIME", context, approved)).status)
      .toBe("PROFESSIONAL_REVIEW_REQUIRED");
  });
});
