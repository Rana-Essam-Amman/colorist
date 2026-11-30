import type { EvidenceClaim, EvidenceReview } from "./evidence-registry-validation.js";

export function hasApprovedEvidenceReview(
  reviews: readonly EvidenceReview[],
  claim: EvidenceClaim,
  kind: EvidenceReview["reviewKind"],
  role: EvidenceReview["reviewerRole"],
  asOfDateTime: string
): boolean {
  return claim.verification.reviewRecordIds.some((reviewId) => {
    const review = reviews.find((item) => item.reviewRecordId === reviewId);
    return review !== undefined &&
      review.reviewKind === kind &&
      review.reviewerRole === role &&
      review.decision === "approved" &&
      Number.isFinite(Date.parse(review.reviewedAt)) &&
      Date.parse(review.reviewedAt) <= Date.parse(asOfDateTime) &&
      claim.supportingSourceIds.every((sourceId) => review.sourceIds.includes(sourceId));
  });
}
