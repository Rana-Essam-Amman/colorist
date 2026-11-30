import type { EvidenceClaim, EvidenceReview } from "./evidence-registry-validation.js";

export function findApprovedEvidenceReview(
  reviews: readonly EvidenceReview[],
  claim: EvidenceClaim,
  kind: EvidenceReview["reviewKind"],
  role: EvidenceReview["reviewerRole"],
  asOfDateTime: string
): EvidenceReview | null {
  for (const reviewId of claim.verification.reviewRecordIds) {
    const review = reviews.find((item) => item.reviewRecordId === reviewId);
    if (review && review.reviewKind === kind && review.reviewerRole === role &&
        review.decision === "approved" && Number.isFinite(Date.parse(review.reviewedAt)) &&
        Date.parse(review.reviewedAt) <= Date.parse(asOfDateTime) &&
        claim.supportingSourceIds.every((sourceId) => review.sourceIds.includes(sourceId))) {
      return review;
    }
  }
  return null;
}
