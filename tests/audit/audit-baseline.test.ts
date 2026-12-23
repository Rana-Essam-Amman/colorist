import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
function runCase(name: string): unknown {
 const source = 'import { compareBaseline, validateBaseline, detectCatchAllRules } from "./scripts/audit-baseline.mjs"; const b={version:1,status:"UNREVIEWED",total:2,byTerm:{missing:2},byRoot:{src:2},groups:[{file:"src/a.ts",term:"missing",count:2}],aggregateHash:"a".repeat(64)}; const c=[{file:"src/a.ts",term:"missing",count:2}]; let result; switch(process.argv[1]) { case "exact": result=compareBaseline(c,b.groups,"a".repeat(64),b.aggregateHash).exact; break; case "new": result=compareBaseline([...c,{file:"src/b.ts",term:"conflict",count:1}],b.groups,"a".repeat(64),b.aggregateHash).outside.length; break; case "increase": result=compareBaseline([{...c[0],count:3}],b.groups,"a".repeat(64),b.aggregateHash).outside[0].delta; break; case "decrease": result=compareBaseline([{...c[0],count:1}],b.groups,"a".repeat(64),b.aggregateHash).stale[0].delta; break; case "hash": result=compareBaseline(c,b.groups,"b".repeat(64),b.aggregateHash).hashMismatch; break; case "term": result=validateBaseline({...b,groups:[{file:"src/a.ts",term:"implemented",count:2}]}); break; case "global-catch-all": result=detectCatchAllRules([{id:"synthetic-global",filePattern:"^.*$",terms:["missing"]}]).map(r=>r.id); break; case "specific-file-not-catch-all": result=detectCatchAllRules([{id:"synthetic-specific",filePattern:"^src/app/a\\.ts$",terms:["missing"]}]).map(r=>r.id); break; case "wide-file-scoped-context-not-catch-all": result=detectCatchAllRules([{id:"synthetic-wide-context",filePattern:"^.*$",terms:["missing"],contextPattern:"^ONLY_THIS_EXACT_CONTEXT$"}]).map(r=>r.id); break; } console.log(JSON.stringify(result));';
 const result=spawnSync(process.execPath,["--input-type=module","-e",source,name],{encoding:"utf8"});if(result.status!==0)throw new Error(result.stderr);return JSON.parse(result.stdout);
}
describe("audit baseline comparison",()=>{
 it("exact match passes",()=>expect(runCase("exact")).toBe(true));
 it("new group fails",()=>expect(runCase("new")).toBe(1));
 it("increased existing group fails",()=>expect(runCase("increase")).toBe(1));
 it("decreased existing group is stale and fails",()=>expect(runCase("decrease")).toBe(1));
 it("aggregate hash mismatch fails with identical groups",()=>expect(runCase("hash")).toBe(true));
 it("unsupported term fails baseline shape validation",()=>expect(runCase("term")).toContain("unsupported baseline term: implemented"));
 it("detects a global file-and-context catch-all rule",()=>expect(runCase("global-catch-all")).toEqual(["synthetic-global"]));
 it("does not flag a specific-file rule without context",()=>expect(runCase("specific-file-not-catch-all")).toEqual([]));
 it("does not flag a wide-file rule with a specific context",()=>expect(runCase("wide-file-scoped-context-not-catch-all")).toEqual([]));
});
