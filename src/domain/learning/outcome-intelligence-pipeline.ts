import type {
  LearningInsightAssessment,
  LearningInsightQuery
} from "./descriptive-learning-engine.js";
import { assessDescriptiveLearningInsight } from "./descriptive-learning-engine.js";
import {
  buildLearningContributions,
  type LearningIngestionCandidate
} from "./outcome-learning-adapter.js";

/**
 * Runs the complete in-process outcome -> minimized contribution -> aggregate
 * insight path. The caller must provide cases only after trusted server-side
 * authorization, consent re-check, jurisdiction and quality review.
 *
 * This is an orchestration boundary, not an ingestion endpoint or persistence
 * layer. Never call it with browser-supplied approval metadata.
 */
export interface OutcomeIntelligencePipelineResult {
  readonly inputCaseCount: number;
  readonly eligibleContributionCount: number;
  readonly assessment: LearningInsightAssessment;
  readonly formulaGenerationAllowed: false;
  readonly chemicalExecutionAllowed: false;
  readonly formulaRuleMutationAllowed: false;
}

export const buildOutcomeIntelligence = (
  candidates: readonly LearningIngestionCandidate[],
  query: LearningInsightQuery
): OutcomeIntelligencePipelineResult => {
  const contributions = buildLearningContributions(candidates);
  return {
    inputCaseCount: candidates.length,
    eligibleContributionCount: contributions.length,
    assessment: assessDescriptiveLearningInsight(contributions, query),
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false,
    formulaRuleMutationAllowed: false
  };
};
