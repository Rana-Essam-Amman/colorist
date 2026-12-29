import { assessServiceOutcome } from "../../../src/domain/outcomes/service-outcome.js";
import { buildLearningContributionProjection } from "../../../src/domain/learning/outcome-learning-adapter.js";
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
  if (!record || !authorization || assessServiceOutcome(record).status === "invalid" ||
      record.planned.sourceRuleIds.length === 0 ||
      record.planned.sourceRuleIds.some((reference) => !reference.trim())) {
    return null;
  }

  const projection = buildLearningContributionProjection(record, authorization);
  if (!projection) return null;
  return {
    jurisdictionCode: projection.jurisdictionCode,
    serviceKey: projection.service,
    catalogVersion: projection.catalogVersion,
    startingLevelBand: projection.startingLevelBand,
    observedMonth: projection.observedMonth,
    targetResult: projection.targetResult,
    evenness: projection.evenness
  };
}
