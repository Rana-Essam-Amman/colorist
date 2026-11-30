import type { Pool } from "pg";
import type { EvidenceClaim, EvidenceReview } from "./evidence-registry-validation.js";
import type { EvidenceResolutionContext } from "./evidence-resolver.js";

const reviewerRoles: Readonly<Partial<Record<EvidenceReview["reviewerRole"], string>>> = {
  qualified_colorist: "qualified_colorist",
  manufacturer_representative: "manufacturer_representative",
  regulatory_reviewer: "regulatory_reviewer"
};

export function canonicalEvidenceReviewScope(market: string, productLine: string): string {
  return `market=${market};productLine=${productLine}`;
}

function isCanonicalTimestamp(value: string): boolean {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

/** Verify an operator-recorded reviewer credential without exposing registry rows. */
export async function verifyEvidenceReviewerCredential(
  pool: Pool,
  review: EvidenceReview,
  claim: EvidenceClaim,
  context: EvidenceResolutionContext
): Promise<boolean> {
  const reviewerRole = reviewerRoles[review.reviewerRole];
  if (!reviewerRole || !review.reviewerRef.trim() ||
      !isCanonicalTimestamp(review.reviewedAt) ||
      !isCanonicalTimestamp(context.asOfDateTime) ||
      Date.parse(review.reviewedAt) > Date.parse(context.asOfDateTime) ||
      !context.market.trim() || !context.productLine.trim() ||
      claim.scope.brand !== "Elgon" ||
      claim.scope.market !== context.market ||
      claim.scope.productLine !== context.productLine ||
      review.scope !== canonicalEvidenceReviewScope(context.market, context.productLine)) {
    return false;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    const result = await client.query<{ verified: boolean }>(
      `SELECT app.verify_evidence_reviewer_credential(
         $1, $2, $3, $4, $5, $6::timestamptz, $7::timestamptz
       ) AS verified`,
      [
        review.reviewerRef, reviewerRole, review.scope, context.market,
        context.productLine, review.reviewedAt, context.asOfDateTime
      ]
    );
    await client.query("COMMIT");
    return result.rows[0]?.verified === true;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original verification failure.
    }
    throw error;
  } finally {
    client.release();
  }
}
