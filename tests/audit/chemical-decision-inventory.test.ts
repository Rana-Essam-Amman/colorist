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
    const summary: {
      candidateFiles: number;
      scannedFiles: number;
      excludedFiles: number;
      excludedPaths: Array<{ path: string; reason: string }>;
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
      unclassified: Array<{ file: string; term: string; line: number; matchedText: string; category: string }>;
      healthyDefaultHitCount: number;
      healthyDefaultAllBlockFirstTen: boolean;
    } = JSON.parse(output.slice(summaryStart + marker.length).trim());
    console.log("CHEMICAL_DECISION_AUDIT_SUMMARY", JSON.stringify({
      candidateFiles: summary.candidateFiles, scannedFiles: summary.scannedFiles,
      excludedFiles: summary.excludedFiles, excludedPaths: summary.excludedPaths,
      totalSearchHits: summary.totalSearchHits, termHitCounts: summary.termHitCounts,
      totalClassifiedHits: summary.totalClassifiedHits, unclassifiedHits: summary.unclassifiedHits,
      categoryCounts: summary.categoryCounts, uniqueDecisionSiteIds: summary.uniqueDecisionSiteIds,
      ruleCount: summary.ruleCount, largestClassificationRule: summary.largestClassificationRule,
      hasCatchAll: summary.hasCatchAll, healthyDefaultHitCount: summary.healthyDefaultHitCount,
      healthyDefaultAllBlockFirstTen: summary.healthyDefaultAllBlockFirstTen,
      trueMissingCount: summary.trueMissing.length, trueConflictCount: summary.trueConflict.length,
    }));
    if (summary.unclassifiedHits > 0) console.log("CHEMICAL_DECISION_UNCLASSIFIED", JSON.stringify(summary.unclassified));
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
    expect(summary.healthyDefaultHitCount).toBeGreaterThan(0);
    expect(summary.healthyDefaultAllBlockFirstTen).toBe(true);
    expect(summary.categoryCounts.E_UNKNOWN_INPUT_WITH_DEFAULT).toBe(summary.healthyDefaultHitCount);
    console.log("CHEMICAL_DECISION_AUDIT_SUMMARY", JSON.stringify({
      candidateFiles: summary.candidateFiles,
      scannedFiles: summary.scannedFiles,
      excludedFiles: summary.excludedFiles,
      excludedPaths: summary.excludedPaths,
      totalSearchHits: summary.totalSearchHits,
      termHitCounts: summary.termHitCounts,
      totalClassifiedHits: summary.totalClassifiedHits,
      unclassifiedHits: summary.unclassifiedHits,
      categoryCounts: summary.categoryCounts,
      uniqueDecisionSiteIds: summary.uniqueDecisionSiteIds,
      ruleCount: summary.ruleCount,
      largestClassificationRule: summary.largestClassificationRule,
      hasCatchAll: summary.hasCatchAll,
      healthyDefaultHitCount: summary.healthyDefaultHitCount,
      healthyDefaultAllBlockFirstTen: summary.healthyDefaultAllBlockFirstTen,
      trueMissingCount: summary.trueMissing.length,
      trueConflictCount: summary.trueConflict.length,
    }));
  });
});
