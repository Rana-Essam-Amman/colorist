import { describe, expect, it } from "vitest";
import {
  assessDescriptiveLearningInsight,
  type LearningContribution,
  type LearningInsightQuery
} from "../../src/domain/learning/descriptive-learning-engine.js";

const query: LearningInsightQuery = {
  jurisdictionCode: "JO",
  service: "fullColor",
  catalogVersion: "moda-styling-it-v1",
  startingLevelBand: "4-6"
};

const contribution = (index: number, patch: Partial<LearningContribution> = {}): LearningContribution => ({
  contributionId: `opaque-${index}`,
  eligibility: "eligible",
  jurisdictionCode: "JO",
  service: "fullColor",
  catalogVersion: "moda-styling-it-v1",
  startingLevelBand: "4-6",
  observedMonth: `2026-${String(11 + Math.floor(index / 20)).padStart(2, "0")}`,
  targetResult: index % 3 === 0 ? "metTarget" : "partiallyMetTarget",
  evenness: index % 2 === 0 ? "even" : "slightlyUneven",
  ...patch
});

describe("descriptive learning engine", () => {
  it("abstains below the 20-case minimum without leaking the cohort count", () => {
    const result = assessDescriptiveLearningInsight(
      Array.from({ length: 19 }, (_, index) => contribution(index)),
      query
    );
    expect(result.status).toBe("insufficient_evidence");
    expect(result.insight).toBeNull();
    expect(result.minimumSampleSize).toBe(20);
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("returns descriptive aggregates at 20 compatible eligible cases", () => {
    const result = assessDescriptiveLearningInsight(
      Array.from({ length: 20 }, (_, index) => contribution(index)),
      query
    );
    expect(result.status).toBe("insight_available");
    expect(result.insight?.sampleSize).toBe(20);
    expect(result.insight?.targetResultCounts.metTarget).toBe(7);
    expect(result.insight?.targetResultCounts.partiallyMetTarget).toBe(13);
    expect(result.insight?.evennessCounts.even).toBe(10);
    expect(result.insight?.evennessCounts.slightlyUneven).toBe(10);
    expect(result.insight?.formulaRuleMutationAllowed).toBe(false);
  });

  it("excludes denied, revoked, and quality-rejected contributions", () => {
    const records = Array.from({ length: 22 }, (_, index) =>
      contribution(index, {
        eligibility: index < 2 ? "consent_excluded" : "quality_excluded"
      })
    );
    const result = assessDescriptiveLearningInsight(records, query);
    expect(result.status).toBe("insufficient_evidence");
  });

  it("does not mix services, catalog versions, or starting-level bands", () => {
    const records = Array.from({ length: 20 }, (_, index) =>
      contribution(index, index === 19 ? { catalogVersion: "different-version" } : {})
    );
    expect(assessDescriptiveLearningInsight(records, query).status).toBe("insufficient_evidence");
  });

  it("does not mix contributions from different jurisdictions", () => {
    const records = Array.from({ length: 20 }, (_, index) =>
      contribution(index, index === 19 ? { jurisdictionCode: "SA" } : {})
    );
    expect(assessDescriptiveLearningInsight(records, query).status).toBe("insufficient_evidence");
  });

  it("excludes every occurrence of a duplicated contribution identifier", () => {
    const records = Array.from({ length: 20 }, (_, index) => contribution(index));
    records[19] = contribution(0);
    expect(assessDescriptiveLearningInsight(records, query).status).toBe("insufficient_evidence");
  });

  it("reports missing observations instead of inferring them", () => {
    const records = Array.from({ length: 20 }, (_, index) =>
      contribution(index, { targetResult: null, evenness: null })
    );
    const result = assessDescriptiveLearningInsight(records, query);
    expect(result.insight?.missingTargetResultCount).toBe(20);
    expect(result.insight?.missingEvennessCount).toBe(20);
    expect(result.insight?.targetResultCounts.metTarget).toBe(0);
    expect(result.insight?.observedPeriodRange).toEqual({ fromMonth: "2026-11", toMonth: "2026-11" });
  });

  it("does not expose contribution identifiers or permit chemical decisions", () => {
    const records = Array.from({ length: 20 }, (_, index) => contribution(index));
    const result = assessDescriptiveLearningInsight(records, query);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("opaque-");
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.formulaRuleMutationAllowed).toBe(false);
  });
});
