import {
  isTrustedEvidenceRegistry,
  type EvidenceArtifactFieldStatus,
  type EvidenceClaim,
  type EvidenceRegistry,
  type EvidenceReview
} from "./evidence-registry-validation.js";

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

export type EvidenceArtifactFieldReviewStatus =
  | EvidenceArtifactFieldStatus
  | "REVIEW_REQUIRED";

export interface EvidenceArtifactFieldReviewResult {
  status: EvidenceArtifactFieldReviewStatus;
  fieldState: EvidenceArtifactFieldStatus | null;
  reason: "NO_REVIEW" | "SOURCE_DIGEST_UNAVAILABLE" | "SOURCE_DIGEST_MISMATCH" |
    "REVIEW_REGISTRY_INVALID" | "UNRESOLVED_CONFLICT" |
    "REVIEW_REJECTED_OR_AMBIGUOUS" | "ASSESSMENT_TIME_INVALID" |
    "INDEPENDENT_REVIEW_INCOMPLETE" | "SECOND_REVIEW_REQUIRED" |
    "REVIEWER_IDENTITY_VERIFICATION_REQUIRED";
}

export function resolveEvidenceArtifactFieldReview(
  registry: EvidenceRegistry,
  transcriptionReviewEventId: string,
  field: string,
  asOfDateTime: string
): EvidenceArtifactFieldReviewResult {
  const asOf = Date.parse(asOfDateTime);
  if (!Number.isFinite(asOf) || new Date(asOf).toISOString() !== asOfDateTime) {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "ASSESSMENT_TIME_INVALID" };
  }

  const transcription = registry.artifactReviewEvents.find((event) =>
    event.reviewEventId === transcriptionReviewEventId
  );
  if (!transcription || transcription.reviewKind !== "transcription") {
    return { status: "UNKNOWN", fieldState: null, reason: "NO_REVIEW" };
  }

  const source = registry.sources.find((item) => item.sourceId === transcription.sourceId);
  if (!source || !source.artifactSha256) {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "SOURCE_DIGEST_UNAVAILABLE" };
  }
  if (transcription.sourceArtifactSha256 !== source.artifactSha256) {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "SOURCE_DIGEST_MISMATCH" };
  }
  if (!isTrustedEvidenceRegistry(registry)) {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "REVIEW_REGISTRY_INVALID" };
  }
  if (Date.parse(transcription.reviewedAt) > asOf) {
    return { status: "UNKNOWN", fieldState: null, reason: "NO_REVIEW" };
  }

  const originalFieldState = transcription.fieldStates.find((item) => item.field === field)?.status;
  if (!originalFieldState) return { status: "UNKNOWN", fieldState: null, reason: "NO_REVIEW" };
  if (transcription.decision !== "confirmed") {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "REVIEW_REJECTED_OR_AMBIGUOUS" };
  }

  const independentReviews = registry.artifactReviewEvents.filter((event) =>
    event.independentOfReviewEventId === transcription.reviewEventId &&
    event.fieldStates.some((item) => item.field === field) &&
    Date.parse(event.reviewedAt) <= asOf
  );
  const linkedConflictIds = new Set([
    ...transcription.conflictIds,
    ...independentReviews.flatMap((event) => event.conflictIds)
  ]);
  if (linkedConflictIds.size > 0 && registry.conflicts.some((conflict) =>
    linkedConflictIds.has(conflict.conflictId) &&
    (conflict.status === "open" || conflict.status === "unresolved")
  )) {
    return { status: "CONFLICTED", fieldState: "CONFLICTED", reason: "UNRESOLVED_CONFLICT" };
  }

  if (originalFieldState === "CONFLICTED") {
    return { status: "CONFLICTED", fieldState: "CONFLICTED", reason: "UNRESOLVED_CONFLICT" };
  }
  if (originalFieldState === "BLOCKED") {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "REVIEW_REJECTED_OR_AMBIGUOUS" };
  }

  if (independentReviews.some((event) =>
    event.decision !== "confirmed" ||
    event.fieldStates.some((item) => item.field === field && item.status === "BLOCKED")
  )) {
    return { status: "BLOCKED", fieldState: "BLOCKED", reason: "REVIEW_REJECTED_OR_AMBIGUOUS" };
  }
  if (independentReviews.some((event) =>
    event.fieldStates.some((item) => item.field === field && item.status === "CONFLICTED")
  )) {
    return { status: "CONFLICTED", fieldState: "CONFLICTED", reason: "UNRESOLVED_CONFLICT" };
  }

  if (independentReviews.length > 0) {
    const hasCompleteIndependentReview = independentReviews.some((event) =>
      event.fieldStates.find((item) => item.field === field)?.status === "VISUALLY_CHECKED"
    );
    if (!hasCompleteIndependentReview ||
        (originalFieldState !== "TRANSCRIBED" && originalFieldState !== "VISUALLY_CHECKED")) {
      return { status: "BLOCKED", fieldState: "BLOCKED", reason: "INDEPENDENT_REVIEW_INCOMPLETE" };
    }
    return {
      status: "REVIEW_REQUIRED",
      fieldState: originalFieldState,
      reason: "REVIEWER_IDENTITY_VERIFICATION_REQUIRED"
    };
  }

  return {
    status: "REVIEW_REQUIRED",
    fieldState: originalFieldState,
    reason: "SECOND_REVIEW_REQUIRED"
  };
}
