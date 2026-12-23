import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("chemical decision inventory",()=>{it("reconciles all hits against the explicit unreviewed baseline",()=>{
 const result=spawnSync(process.execPath,["scripts/audit-chemical-decisions.mjs","--check"],{encoding:"utf8",maxBuffer:40*1024*1024});const output=(result.stdout??"")+"\\n"+(result.stderr??"");const marker="AUDIT_SUMMARY_JSON=";const line=output.split(/\\r?\\n/).find(x=>x.startsWith(marker));expect(line,"Scanner stdout + stderr:\\n"+output).toBeDefined();const summary=JSON.parse(line!.slice(marker.length));expect(result.status,"Scanner stdout + stderr:\\n"+output).toBe(0);
 const baseline=JSON.parse(readFileSync("docs/chemical-decision-unreviewed-baseline.json","utf8"));expect(baseline.total).toBe(897);expect(baseline.byTerm).toEqual({missing:542,conflict:355});expect(baseline.byRoot).toEqual({src:286,tests:371,docs:240});expect(baseline.groups).toHaveLength(226);expect(baseline.groups.reduce((n:number,g:{count:number})=>n+g.count,0)).toBe(897);
 expect(summary.totalUnreviewedBaselineHits).toBe(897);expect(summary.totalHitsOutsideBaseline).toBe(0);expect(summary.oldBaselineGroupCount).toBe(0);expect(summary.candidateAggregateHash).toBe(baseline.aggregateHash);expect(summary.hasCatchAll).toBe(false);expect(summary.totalSearchHits).toBe(summary.totalClassifiedHits+summary.totalUnreviewedBaselineHits+summary.totalHitsOutsideBaseline);expect(summary.baselineErrors).toEqual([]);
 expect(summary.categoryCounts.E_UNKNOWN_INPUT_WITH_DEFAULT).toBe(summary.healthyDefaultHitCount);expect(summary.categoryCounts.F_TRUE_MISSING).toBe(0);expect(summary.categoryCounts.G_TRUE_CONFLICT).toBe(0);
});});
