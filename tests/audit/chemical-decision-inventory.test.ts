import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("chemical decision inventory", () => {
  it("reconciles every search hit to an explicit classification and complete file accounting", () => {
    const output = execFileSync(process.execPath, ["scripts/audit-chemical-decisions.mjs", "--check"], {
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    const marker = "CHEMICAL_DECISION_AUDIT_SUMMARY";
    const summaryStart = output.indexOf(marker);
    expect(summaryStart).toBeGreaterThanOrEqual(0);
    const summary = JSON.parse(output.slice(summaryStart + marker.length).trim()) as {
      candidateFiles: number;
      scannedFiles: number;
      excludedFiles: number;
      totalSearchHits: number;
      termHitCounts: Record<string, number>;
      totalClassifiedHits: number;
      unclassifiedHits: number;
      categoryCounts: Record<string, number>;
      uniqueDecisionSiteIds: number;
      ruleCount: number;
      ruleHitCounts: Record<string, number>;
      largestClassificationRule: [string, number] | null;
      hasCatchAll: boolean;
      trueMissing: unknown[];
      trueConflict: unknown[];
      hits: Array<{ term: string; category: string; blocksFirstTenShadowCases: boolean | null }>;
    };
    expect(summary.candidateFiles).toBe(summary.scannedFiles + summary.excludedFiles);
    expect(Object.values(summary.termHitCounts).reduce((sum, count) => sum + count, 0)).toBe(summary.totalSearchHits);
    expect(summary.totalSearchHits).toBe(summary.totalClassifiedHits);
    expect(summary.unclassifiedHits).toBe(0);
    expect(summary.hasCatchAll).toBe(false);
    expect(summary.ruleCount).toBeGreaterThan(0);
    expect(summary.uniqueDecisionSiteIds).toBeGreaterThan(0);
    expect(summary.largestClassificationRule).not.toBeNull();
    expect(summary.trueMissing).toHaveLength(0);
    expect(summary.trueConflict).toHaveLength(0);
    const healthyDefaults = summary.hits.filter((hit) => hit.term === 'haircondition ?? "healthy"');
    expect(healthyDefaults.length).toBeGreaterThan(0);
    expect(healthyDefaults.every((hit) =>
      hit.category === "E_UNKNOWN_INPUT_WITH_DEFAULT" && hit.blocksFirstTenShadowCases === true
    )).toBe(true);
    expect(summary.categoryCounts.E_UNKNOWN_INPUT_WITH_DEFAULT).toBe(healthyDefaults.length);
  });
});
