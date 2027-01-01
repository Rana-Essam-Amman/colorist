import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("chemical decision inventory",()=>{it("reconciles measured hits against the unreviewed baseline without self-counting audit tests",()=>{
 const result=spawnSync(process.execPath,["scripts/audit-chemical-decisions.mjs","--check"],{encoding:"utf8",maxBuffer:40*1024*1024});const output=(result.stdout??"")+"\n"+(result.stderr??"");const marker="AUDIT_SUMMARY_JSON=";const line=output.split(/\r?\n/).find(x=>x.startsWith(marker));if(!line)throw new Error("Scanner stdout + stderr:\n"+output);console.log(line);const summary=JSON.parse(line.slice(marker.length));
 const classification=JSON.parse(readFileSync("docs/chemical-decision-classification.json","utf8"));
 const formerNaturalTargetRuleIds = [
  "cb-natural-exact-target-00-policy-unresolved",
  "cb-natural-numeric-preflight-00-policy-unresolved",
  "cb-natural-fractional-preflight-00-policy-unresolved",
  "cb-natural-numeric-selection-00-policy-unresolved",
  "cb-natural-fractional-output-00-policy-unresolved"
 ];
 const formerNaturalTargetRules = classification.rules.filter((rule:{id:string}) => formerNaturalTargetRuleIds.includes(rule.id));
 expect(formerNaturalTargetRules).toHaveLength(5);
 expect(formerNaturalTargetRules.every((rule:{category:string;rationale:string}) => rule.category === "B_INTENTIONAL_BLOCKED" && rule.rationale.startsWith("Resolved and reclassified B:"))).toBe(true);
 const baseline=JSON.parse(readFileSync("docs/chemical-decision-unreviewed-baseline.json","utf8"));
 expect(baseline.total).toBe(736);expect(baseline.byTerm).toEqual({missing:417,conflict:319});expect(baseline.byRoot).toEqual({src:157,tests:339,docs:240});expect(baseline.groups).toHaveLength(215);expect(new Set(baseline.groups.map((g:{file:string})=>g.file)).size).toBe(169);expect(baseline.groups.reduce((n:number,g:{count:number})=>n+g.count,0)).toBe(736);
 expect(summary.totalSearchHits).toBe(1152);expect(summary.totalClassifiedHits).toBe(416);expect(summary.totalUnreviewedBaselineHits).toBe(736);expect(summary.totalHitsOutsideBaseline).toBe(0);expect(summary.oldBaselineGroupCount).toBe(0);expect(summary.baselineTotal).toBe(736);expect(summary.baselineGroupCount).toBe(215);expect(summary.baselineExact).toBe(true);
 expect(summary.aggregateHashMismatch).toBe(false);
 expect(summary.candidateAggregateHash).toBe(baseline.aggregateHash);expect(summary.candidateAggregateHash).toMatch(/^[a-f0-9]{64}$/);expect(summary.hasCatchAll).toBe(false);expect(summary.catchAllRuleIds).toEqual([]);expect(summary.totalSearchHits).toBe(summary.totalClassifiedHits+summary.totalUnreviewedBaselineHits+summary.totalHitsOutsideBaseline);expect(summary.baselineErrors).toEqual([]);
 expect(summary.candidateFiles).toBe(summary.scannedFiles+summary.excludedFiles);expect(summary.excludedPaths.map((p:{path:string})=>p.path)).toEqual(expect.arrayContaining(["docs/chemical-decision-unreviewed-baseline.json","tests/audit/chemical-decision-inventory.test.ts","tests/audit/audit-baseline.test.ts"]));
 expect(Object.values(summary.termCounts).reduce<number>((n,v)=>n+Number(v),0)).toBe(summary.totalSearchHits);expect(summary.ruleCount).toBe(242);
 const policyContractRules = classification.rules.filter((rule:{id:string}) => rule.id.startsWith("policy-contract-field-"));
 expect(policyContractRules).toHaveLength(27);
 expect(policyContractRules.every((rule:{category:string;priority:number;rationale:string}) => rule.category === "H_TECHNICAL_ONLY" && rule.priority === 1000 && rule.rationale.includes("Policy Registry contract field"))).toBe(true);
 for (const rule of policyContractRules) expect(summary.ruleHitCounts[rule.id]).toBe(1);
 expect(policyContractRules.reduce((total: number, rule: {id:string}) => total + Number(summary.ruleHitCounts[rule.id] ?? 0), 0)).toBe(27);

 expect(summary.ruleHitCounts["work-order-missing-rule-provenance-blocks"]).toBe(5);
 expect(summary.ruleHitCounts["work-order-structural-missing-fields"]).toBe(9);
 expect(summary.ruleHitCounts["experimental-missing-formula-inputs-blocked"]).toBe(4);
 expect(summary.ruleHitCounts["experimental-missing-last-colour-date-blocked"]).toBe(3);
 expect(summary.ruleHitCounts["experimental-missing-moisture-blocked"]).toBe(3);
 expect(summary.ruleHitCounts["experimental-missing-evidence-gates-block-execution"]).toBe(1);
 expect(summary.ruleHitCounts["experimental-no-missing-gates-technical"]).toBe(1);
 expect(summary.ruleHitCounts["technical-experimental-engine-missing-input-regressions"]).toBeUndefined();expect(summary.ruleHitCounts["employee-hair-condition-default-fallback"]).toBe(12);expect(summary.largestClassificationRule).toEqual(["chemical-brain-catalog-missing-signals-blocked",27]);expect(summary.reviewedDecisionSiteCount).toBe(1);expect(summary.largestClassificationRule).not.toBeNull();expect(summary.ruleHitCounts[summary.largestClassificationRule[0]]).toBe(summary.largestClassificationRule[1]);
 expect(summary.categoryCounts.A_RESOLVED_SELECTED).toBe(0);expect(summary.categoryCounts.B_INTENTIONAL_BLOCKED).toBe(196);expect(summary.categoryCounts.C_NOT_APPLICABLE).toBe(0);expect(summary.categoryCounts.D_PROVISIONAL_ADOPTED).toBe(0);expect(summary.categoryCounts.E_UNKNOWN_INPUT_WITH_DEFAULT).toBe(12);expect(summary.categoryCounts.F_TRUE_MISSING).toBe(0);expect(summary.categoryCounts.G_TRUE_CONFLICT).toBe(0);expect(summary.categoryCounts.H_TECHNICAL_ONLY).toBe(208);expect(summary.categoryCounts.OUT_OF_SCOPE).toBe(0);expect(Object.values(summary.categoryCounts).reduce<number>((n,v)=>n+Number(v),0 )).toBe(416);expect(summary.healthyDefaultHitCount).toBe(12);expect(summary.healthyDefaultAllBlockFirstTen).toBe(true);

 expect(summary.ruleHitCounts["expert-decision-context-schema-version-unsupported"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-solver-doc-missing-warning-description"]).toBe(1);
 expect(summary.ruleHitCounts["shade-blend-solver-test-schema-version-unsupported"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-evaluation-doc-missing-metric-explanation"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-evaluation-source-schema-version-code"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-evaluation-test-reflection-missing-fixture"]).toBe(1);
 expect(summary.ruleHitCounts["shade-blend-evaluation-test-schema-version-unsupported"]).toBe(1);
 expect(summary.ruleHitCounts["developer-volume-ranking-source-schema-version-code"]).toBe(2);
 expect(summary.ruleHitCounts["developer-volume-ranking-test-reflection-missing-fixture"]).toBe(1);
 expect(summary.ruleHitCounts["developer-volume-ranking-test-schema-version-code"]).toBe(1);
 expect(summary.ruleHitCounts["joint-blend-ranking-unsupported-enum-source"]).toBe(2);
 expect(summary.ruleHitCounts["joint-blend-ranking-unsupported-enum-test"]).toBe(2);
 expect(summary.ruleHitCounts["joint-blend-ranking-missing-fixture-test"]).toBe(1);
 expect(summary.ruleHitCounts["expert-shadow-recommendation-source-schema-version-code"]).toBe(2);
 expect(summary.ruleHitCounts["expert-shadow-recommendation-test-reflection-missing-fixture"]).toBe(1);
 expect(summary.ruleHitCounts["expert-shadow-service-decision-missing-input-blocks"]).toBe(23);
 expect(summary.ruleHitCounts["expert-shadow-service-decision-test-missing-input-cases"]).toBe(3);
 expect(summary.ruleHitCounts["expert-shadow-service-decision-doc-missing-input-policy"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-solver-source-warmth-conflict-code"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-solver-source-schema-version-code"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-solver-test-warmth-conflict-code"]).toBe(2);
 expect(summary.ruleHitCounts["shade-blend-solver-test-missing-field-fixtures"]).toBe(2);
 expect(summary.ruleHitCounts["expert-decision-context-test-missing-fields"]).toBe(5);
 const batchTwoRuleHits: Record<string, number> = {
  "diagnosis-input-resolution-blocked-missing-fields": 3,
  "clarification-grey-band-missing-input-blocked": 1,
  "clarification-grey-band-percent-conflict-blocked": 1,
  "clarification-grey-band-percent-conflict-test": 1,
  "diagnosis-bridge-collects-unpermitted-missing-issues": 0,
  "diagnosis-bridge-requires-root-current-level": 1,
  "diagnosis-bridge-requires-lengths-current-level": 1,
  "diagnosis-bridge-requires-known-target-level": 1,
  "diagnosis-bridge-requires-root-resistance-assessment": 1,
  "diagnosis-bridge-holds-keratin-history-without-type": 1,
  "diagnosis-bridge-requires-root-pigment-family": 1,
  "diagnosis-bridge-requires-supported-service": 1,
  "diagnosis-assessment-requires-service-selection": 1,
  "diagnosis-assessment-requires-current-chart-swatch": 1,
  "diagnosis-assessment-requires-target-chart-swatch": 1,
  "diagnosis-assessment-requires-hair-length": 1,
  "diagnosis-assessment-requires-hair-density": 1,
  "diagnosis-assessment-requires-zone-level": 1,
  "diagnosis-assessment-grey-band-missing-input-blocked": 1,
  "diagnosis-assessment-requires-chemical-treatment-date": 1,
  "diagnosis-assessment-requires-allergy-test-evidence": 1,
  "diagnosis-issue-code-service-missing": 1,
  "diagnosis-issue-code-current-swatch-missing": 1,
  "diagnosis-issue-code-target-swatch-missing": 1,
  "diagnosis-issue-code-length-missing": 1,
  "diagnosis-issue-code-density-missing": 1,
  "diagnosis-issue-code-zone-level-missing": 1,
  "diagnosis-issue-code-grey-percent-missing-input-blocked": 1,
  "diagnosis-issue-code-chemical-history-date-missing": 1,
  "diagnosis-issue-code-allergy-evidence-missing": 1
};
 for (const [ruleId, expectedHits] of Object.entries(batchTwoRuleHits)) expect(summary.ruleHitCounts[ruleId]).toBe(expectedHits);
 expect(Object.values(batchTwoRuleHits).reduce((total, count) => total + count, 0)).toBe(31);
 const chemicalBrainRuleHits: Record<string, number> = {
  "chemical-brain-catalog-missing-signals-blocked": 27,
  "cb-grey-stubborn-catalog-conflict": 1,
  "cb-grey-exact-reflective-preflight-conflict": 1,
  "cb-grey-fractional-reflective-preflight-conflict": 1,
  "cb-grey-fractional-missing-code-conflict": 3,
  "cb-natural-exact-target-00-policy-unresolved": 4,
  "cb-natural-numeric-preflight-00-policy-unresolved": 2,
  "cb-natural-fractional-preflight-00-policy-unresolved": 1,
  "cb-natural-numeric-selection-00-policy-unresolved": 1,
  "cb-natural-fractional-output-00-policy-unresolved": 2,
  "cb-missing-code-success-sentinel": 2
 };
 for (const [ruleId, expectedHits] of Object.entries(chemicalBrainRuleHits)) expect(summary.ruleHitCounts[ruleId]).toBe(expectedHits);
 expect(Object.values(chemicalBrainRuleHits).reduce((total, count) => total + count, 0)).toBe(45);
 expect(summary.ruleHitCounts["clarification-natural-target-plan-catalog-blocked"]).toBe(5);
 expect(summary.ruleHitCounts["dye-developer-unsupported-service-source"]).toBe(1);
 expect(summary.ruleHitCounts["dye-developer-unsupported-service-test"]).toBe(1);
 expect(summary.ruleHitCounts["target-observation-schema-version-contract"]).toBe(3);expect(summary.ruleHitCounts["reference-look-label-missing-coverage-fields"]).toBe(9);expect(summary.ruleHitCounts["reference-look-label-schema-version-validation"]).toBe(3);expect(summary.ruleHitCounts["reference-look-matching-reflection-difference-fields"]).toBe(3);expect(summary.ruleHitCounts["reference-look-matching-warmth-conflict-reason"]).toBe(2);expect(summary.ruleHitCounts["reference-look-matching-reflection-difference-tests"]).toBe(3);expect(summary.ruleHitCounts["reference-look-matching-warmth-conflict-test"]).toBe(1);
 expect(summary.ruleHitCounts["v080-builder-test-technical-missing-fields"]).toBe(2);
 expect(summary.ruleHitCounts["v080-builder-source-secondary-reflection-penalty-label"]).toBe(1);
 expect(summary.ruleHitCounts["v080-builder-doc-secondary-reflection-penalty-label"]).toBe(1);
 expect(summary.ruleHitCounts["v080-builder-test-secondary-reflection-penalty-label"]).toBe(2);
 expect(summary.ruleHitCounts["diagnosis-mix-planner-missing-service-type-test-description"]).toBe(1);
 expect(summary.trueMissing).toEqual([]);
 expect(summary.trueConflict).toEqual([]);
 expect(result.status).toBe(0);
});});
