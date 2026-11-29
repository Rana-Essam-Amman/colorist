import { buildLearningContributions } from "../../../src/domain/learning/outcome-learning-adapter.js";
import type {
  IngestionCandidatePayload, IngestionCaseRow, IngestionEvidenceRow
} from "./learning-ingestion-contracts.js";
import { mapTrustedLearningAuthorization } from "./learning-ingestion-authorization.js";
import { mapIngestionCaseRecord } from "./learning-ingestion-record.js";

export function buildServerLearningCandidate(
  row: IngestionCaseRow,
  evidence: IngestionEvidenceRow
): IngestionCandidatePayload | null {
  const record = mapIngestionCaseRecord(row, evidence);
  const authorization = mapTrustedLearningAuthorization(row, evidence);
  if (!record || !authorization) return null;
  const contribution = buildLearningContributions([{ record, authorization }])[0];
  if (!contribution) return null;
  return {
    jurisdictionCode: contribution.jurisdictionCode,
    serviceKey: contribution.service,
    catalogVersion: contribution.catalogVersion,
    startingLevelBand: contribution.startingLevelBand,
    observedMonth: contribution.observedMonth,
    targetResult: contribution.targetResult,
    evenness: contribution.evenness
  };
}
