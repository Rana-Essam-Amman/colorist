import type { Pool } from "pg";

export interface ArtifactTranscriptionInput {
  sourceId: string;
  sourceArtifactSha256: string;
  productLineId: string;
  sourceMarketCode: string;
  pageNumber: number;
  sectionName: string;
  cellId: string;
  naturalLevel: number;
  desiredLift: number;
  printedContent: string;
  reviewerRef: string;
  identityIssuer: string;
  identitySubjectRef: string;
  idempotencyKey: string;
  requestFingerprint: string;
}

export type ArtifactTranscriptionResult =
  | { kind: "created"; eventId: string }
  | { kind: "replayed"; eventId: string }
  | { kind: "conflict" }
  | { kind: "forbidden" }
  | { kind: "invalid" };

interface ArtifactTranscriptionRow {
  result: "created" | "replayed" | "conflict" | "forbidden" | "invalid";
  event_id: string | null;
}

/** Append a source-located transcription claim through the database authorization function. */
export async function recordArtifactTranscriptionEvent(
  pool: Pool,
  input: ArtifactTranscriptionInput
): Promise<ArtifactTranscriptionResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    const result = await client.query<ArtifactTranscriptionRow>(
      `SELECT result, event_id::text
       FROM app.append_evidence_artifact_transcription_event(
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
         $11, $12, $13, $14, $15
       )`,
      [
        input.sourceId,
        input.sourceArtifactSha256,
        input.productLineId,
        input.sourceMarketCode,
        input.pageNumber,
        input.sectionName,
        input.cellId,
        input.naturalLevel,
        input.desiredLift,
        input.printedContent,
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
      return row.event_id
        ? { kind: row.result, eventId: row.event_id }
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
