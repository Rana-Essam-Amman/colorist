import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import type { EvidenceClaim, EvidenceReview } from "../../backend/api/src/evidence-registry-validation.js";
import {
  canonicalEvidenceReviewScope,
  verifyEvidenceReviewerCredential
} from "../../backend/api/src/evidence-reviewer-credential-verification.js";

const context = {
  market: "IT",
  productLine: "Moda&Styling",
  asOfDateTime: "2026-11-30T12:00:00.000Z"
};
const review: EvidenceReview = {
  reviewRecordId: "review-001",
  reviewKind: "professional_review",
  reviewerRef: "reviewer:qualified-001",
  reviewerRole: "qualified_colorist",
  decision: "approved",
  reviewedAt: "2026-11-29T12:00:00.000Z",
  scope: canonicalEvidenceReviewScope("IT", "Moda&Styling"),
  sourceIds: ["source-001"]
};
const claim = {
  scope: {
    brand: "Elgon",
    market: "IT",
    productLine: "Moda&Styling"
  }
} as unknown as EvidenceClaim;

function createPool(verified = true) {
  const query = vi.fn(async (sql: string) => {
    if (sql.includes("verify_evidence_reviewer_credential")) {
      return { rows: [{ verified }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });
  const release = vi.fn();
  const client = { query, release };
  const connect = vi.fn(async () => client);
  return { pool: { connect } as unknown as Pool, connect, query, release };
}

describe("evidence reviewer credential verifier", () => {
  it("uses the restricted runtime function and returns its boolean result", async () => {
    const { pool, connect, query, release } = createPool();
    await expect(verifyEvidenceReviewerCredential(pool, review, claim, context)).resolves.toBe(true);
    expect(connect).toHaveBeenCalledOnce();
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("app.verify_evidence_reviewer_credential"),
      [
        "reviewer:qualified-001", "qualified_colorist", review.scope,
        "IT", "Moda&Styling", review.reviewedAt, context.asOfDateTime
      ]
    );
    expect(query).toHaveBeenCalledWith("SET LOCAL ROLE colorist_api_runtime");
    expect(query).toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("fails closed when the database verifier rejects the credential", async () => {
    const { pool } = createPool(false);
    await expect(verifyEvidenceReviewerCredential(pool, review, claim, context)).resolves.toBe(false);
  });

  it("rejects unsupported reviewer roles before acquiring a connection", async () => {
    const { pool, connect } = createPool();
    const unsupported = { ...review, reviewerRole: "other" } as EvidenceReview;
    await expect(
      verifyEvidenceReviewerCredential(pool, unsupported, claim, context)
    ).resolves.toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects a review whose declared scope differs from the claim and tenant context", async () => {
    const { pool, connect } = createPool();
    const mismatched = { ...review, scope: "market=JO;productLine=Moda&Styling" };
    await expect(
      verifyEvidenceReviewerCredential(pool, mismatched, claim, context)
    ).resolves.toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects non-canonical timestamps before database access", async () => {
    const { pool, connect } = createPool();
    const nonCanonical = { ...review, reviewedAt: "2026-11-29T12:00:00Z" };
    await expect(
      verifyEvidenceReviewerCredential(pool, nonCanonical, claim, context)
    ).resolves.toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("rejects a review timestamp later than the server assessment time", async () => {
    const { pool, connect } = createPool();
    const futureReview = { ...review, reviewedAt: "2026-12-01T12:00:00.000Z" };
    await expect(
      verifyEvidenceReviewerCredential(pool, futureReview, claim, context)
    ).resolves.toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("rolls back and releases the connection when verification fails", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("verify_evidence_reviewer_credential")) throw new Error("database unavailable");
      return { rows: [], rowCount: 0 };
    });
    const release = vi.fn();
    const pool = {
      connect: async () => ({ query, release })
    } as unknown as Pool;
    await expect(
      verifyEvidenceReviewerCredential(pool, review, claim, context)
    ).rejects.toThrow("database unavailable");
    expect(query).toHaveBeenCalledWith("ROLLBACK");
    expect(release).toHaveBeenCalledOnce();
  });
});
