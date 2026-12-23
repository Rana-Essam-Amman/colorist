import { describe, expect, it } from "vitest";
import { buildChemicalDecisionInventory } from "../../scripts/audit-chemical-decisions.mjs";
describe("chemical decision inventory",()=>{
 it("reconciles every search hit to an explicit classification",()=>{
  const summary=buildChemicalDecisionInventory();
  console.log("CHEMICAL_DECISION_AUDIT_SUMMARY",JSON.stringify({
   scannedFiles:summary.scannedFiles,excludedFiles:summary.excludedFiles,excludedPaths:summary.excludedPaths,
   totalSearchHits:summary.totalSearchHits,totalClassifiedHits:summary.totalClassifiedHits,
   unclassifiedHits:summary.unclassifiedHits,categoryCounts:summary.categoryCounts,
   uniqueDecisionSiteIds:summary.uniqueDecisionSiteIds,trueMissing:summary.trueMissing,trueConflict:summary.trueConflict
  },null,2));
  expect(summary.totalSearchHits).toBe(summary.totalClassifiedHits);
  expect(summary.unclassifiedHits).toBe(0);
 });
});
