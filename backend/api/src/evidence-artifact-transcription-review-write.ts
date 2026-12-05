import type { Pool } from "pg";

export interface ArtifactTranscriptionReviewInput {
  transcriptionEventId: string;
  cellId: string;
  independentlyObservedContent: string;
  reviewerRef: string;
  identityIssuer: string;
  identitySubjectRef: string;
  idempotencyKey: string;
  requestFingerprint: string;
}

export type ArtifactTranscriptionReviewOutcome = "MATCHED" | "DISCREPANCY";

export type ArtifactTranscriptionReviewResult =
  | { kind: "created"; eventId: string; reviewOutcome: ArtifactTranscriptionReviewOutcome }
  | { kind: "replayed"; eventId: string; reviewOutcome: ArtifactTranscriptionReviewOutcome }
  | { kind: "conflict" }
  | { kind: "forbidden" }
  | { kind: "not_found" }
  | { kind: "invalid" };

interface ArtifactTranscriptionReviewRow {
  result: "created" | "replayed" | "conflict" | "forbidden" | "not_found" | "invalid";
  event_id: string | null;
  review_outcome: ArtifactTranscriptionReviewOutcome | null;
}

/** Append a second-person visual comparison through the database authorization function. */
export async function recordArtifactTranscriptionReviewEvent(
  pool: Pool,
  input: ArtifactTranscriptionReviewInput
): Promise<ArtifactTranscriptionReviewResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    const result = await client.query<ArtifactTranscriptionReviewRow>(
      `SELECT result, event_id::text, review_outcome
       FROM app.append_evidence_artifact_transcription_review_event(
         $1::uuid, $2, $3, $4, $5, $6, $7, $8
       )`,
      [
        input.transcriptionEventId,
        input.cellId,
        input.independentlyObservedContent,
        input.reviewerRef,
        input.identityIssuer,
        input.identitySubjectRef,
        input.idempotencyKey,
        input.requestFingerprint
      ]
    );
    await client.query("COMMIT");
    const row = result.rows[0];
    if (!row) return { kind: "invalid" };
    if (row.result === "created" || row.result === "replayed") {
      return row.event_id && row.review_outcome
        ? { kind: row.result, eventId: row.event_id, reviewOutcome: row.review_outcome }
        : { kind: "invalid" };
    }
    return { kind: row.result };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original database failure.
    }
    throw error;
  } finally {
    client.release();
  }
}
