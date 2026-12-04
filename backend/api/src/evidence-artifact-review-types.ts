export type EvidenceArtifactFieldStatus =
  | "OBSERVED_IN_SOURCE"
  | "TRANSCRIBED"
  | "VISUALLY_CHECKED"
  | "UNKNOWN"
  | "CONFLICTED"
  | "BLOCKED";

export interface EvidenceArtifactReviewEvent {
  reviewEventId: string;
  sourceId: string;
  sourceArtifactSha256: string;
  productLine: string;
  sourceMarket: string;
  targetMarket: string | null;
  revisionLabel: string | null;
  revisionStatus: "identified" | "unknown" | "superseded" | "conflicting";
  locator: {
    page: number;
    region: string;
    recordId: string | null;
    row: string | null;
    column: string | null;
  };
  fieldStates: { field: string; status: EvidenceArtifactFieldStatus }[];
  reviewerRef: string;
  reviewerRole: "transcriber" | "independent_reviewer";
  reviewKind: "transcription" | "independent_verification";
  decision: "confirmed" | "rejected" | "ambiguous";
  reviewedAt: string;
  method: "original_artifact_visual_inspection";
  independentOfReviewEventId: string | null;
  conflictIds: string[];
}
