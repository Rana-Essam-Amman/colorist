import type { EvidenceArtifactReviewEvent } from "./evidence-artifact-review-types.js";
import type { EvidenceConflict, EvidenceSource } from "./evidence-registry-validation.js";

function uniqueIds(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

const sha256Pattern = /^[a-f0-9]{64}$/;

export function areEvidenceArtifactReviewEventsValid(
  events: readonly EvidenceArtifactReviewEvent[],
  sources: readonly EvidenceSource[],
  conflicts: readonly EvidenceConflict[]
): boolean {
  const conflictsById = new Map(conflicts.map((conflict) => [conflict.conflictId, conflict]));
  const eventsById = new Map(events.map((event) => [event.reviewEventId, event]));
  if (!uniqueIds(events.map((event) => event.reviewEventId))) return false;

  return events.every((event) => {
    const source = sources.find((item) => item.sourceId === event.sourceId);
    if (!source || !source.artifactSha256 ||
        !sha256Pattern.test(event.sourceArtifactSha256) ||
        source.artifactSha256 !== event.sourceArtifactSha256 ||
        source.productLine !== event.productLine ||
        !source.marketApplicability.includes(event.sourceMarket) ||
        source.revisionLabel !== event.revisionLabel ||
        source.revisionStatus !== event.revisionStatus ||
        (event.targetMarket !== null && !/^[A-Z0-9-]{2,8}$/.test(event.targetMarket)) ||
        !/^AREV-[A-Z0-9-]+$/.test(event.reviewEventId) ||
        !["transcription", "independent_verification"].includes(event.reviewKind) ||
        !["transcriber", "independent_reviewer"].includes(event.reviewerRole) ||
        !["confirmed", "rejected", "ambiguous"].includes(event.decision) ||
        !Number.isInteger(event.locator.page) || event.locator.page < 1 ||
        event.locator.region.trim().length === 0 ||
        event.reviewerRef.trim().length === 0 ||
        !Number.isFinite(Date.parse(event.reviewedAt)) ||
        new Date(Date.parse(event.reviewedAt)).toISOString() !== event.reviewedAt ||
        event.method !== "original_artifact_visual_inspection" ||
        event.fieldStates.length === 0 ||
        !uniqueIds(event.fieldStates.map((fieldState) => fieldState.field)) ||
        event.fieldStates.some((fieldState) =>
          fieldState.field.trim().length === 0 ||
          !["OBSERVED_IN_SOURCE", "TRANSCRIBED", "VISUALLY_CHECKED",
            "UNKNOWN", "CONFLICTED", "BLOCKED"].includes(fieldState.status)
        ) ||
        !uniqueIds(event.conflictIds) ||
        event.conflictIds.some((id) => !conflictsById.has(id))) return false;

    if (event.reviewKind === "transcription") {
      return event.reviewerRole === "transcriber" &&
        event.independentOfReviewEventId === null;
    }
    if (event.reviewerRole !== "independent_reviewer" ||
        !event.independentOfReviewEventId) return false;

    const original = eventsById.get(event.independentOfReviewEventId);
    if (!original || original.reviewKind !== "transcription" ||
        original.reviewerRole !== "transcriber" ||
        original.reviewerRef === event.reviewerRef ||
        Date.parse(event.reviewedAt) < Date.parse(original.reviewedAt)) return false;

    const sameFields = (left: EvidenceArtifactReviewEvent, right: EvidenceArtifactReviewEvent) =>
      left.fieldStates.map((item) => item.field).sort().join("|") ===
      right.fieldStates.map((item) => item.field).sort().join("|");
    return original.sourceId === event.sourceId &&
      original.sourceArtifactSha256 === event.sourceArtifactSha256 &&
      original.productLine === event.productLine &&
      original.sourceMarket === event.sourceMarket &&
      original.targetMarket === event.targetMarket &&
      original.revisionLabel === event.revisionLabel &&
      original.revisionStatus === event.revisionStatus &&
      JSON.stringify(original.locator) === JSON.stringify(event.locator) &&
      sameFields(original, event);
  });
}
