import { describe, expect, it } from "vitest";
import { compareBaseline, validateBaseline } from "../../scripts/audit-baseline.mjs";
const base={version:1,status:"UNREVIEWED",total:2,byTerm:{missing:2},byRoot:{src:2},groups:[{file:"src/a.ts",term:"missing",count:2}],aggregateHash:"a".repeat(64)};
describe("audit baseline comparison",()=>{
 it("exact match passes",()=>expect(compareBaseline([{file:"src/a.ts",term:"missing",count:2}],base.groups,"a".repeat(64),base.aggregateHash).exact).toBe(true));
 it("new group fails",()=>expect(compareBaseline([{file:"src/a.ts",term:"missing",count:2},{file:"src/b.ts",term:"conflict",count:1}],base.groups,"a".repeat(64),base.aggregateHash).outside).toHaveLength(1));
 it("increased existing group fails",()=>expect(compareBaseline([{file:"src/a.ts",term:"missing",count:3}],base.groups,"a".repeat(64),base.aggregateHash).outside[0].delta).toBe(1));
 it("decreased existing group is stale and fails",()=>expect(compareBaseline([{file:"src/a.ts",term:"missing",count:1}],base.groups,"a".repeat(64),base.aggregateHash).stale[0].delta).toBe(1));
 it("aggregate hash mismatch fails with identical groups",()=>expect(compareBaseline([{file:"src/a.ts",term:"missing",count:2}],base.groups,"b".repeat(64),base.aggregateHash).hashMismatch).toBe(true));
 it("unsupported term fails baseline shape validation",()=>expect(validateBaseline({...base,groups:[{file:"src/a.ts",term:"implemented",count:2}]})).toContain("unsupported baseline term: implemented"));
});
