const ALLOWED_TERMS = new Set(["missing", "conflict"]);
export function validateBaseline(value) {
 const errors=[]; if(value.version!==1)errors.push("version must be 1"); if(value.status!=="UNREVIEWED")errors.push("status must be UNREVIEWED");
 if(!/^[a-f0-9]{64}$/.test(value.aggregateHash))errors.push("aggregateHash must be 64 lowercase hex characters");
 if(!Array.isArray(value.groups))return [...errors,"groups must be an array"];
 const seen=new Set();let total=0;for(const g of value.groups){if(!ALLOWED_TERMS.has(g.term))errors.push("unsupported baseline term: "+g.term);if(!Number.isInteger(g.count)||g.count<=0)errors.push("invalid count for "+g.file+" :: "+g.term);const k=g.file+"\\0"+g.term;if(seen.has(k))errors.push("duplicate baseline group: "+g.file+" :: "+g.term);seen.add(k);total+=g.count;}
 if(total!==value.total)errors.push("group total does not equal baseline total");const sorted=[...value.groups].sort((a,b)=>a.file.localeCompare(b.file)||a.term.localeCompare(b.term));if(JSON.stringify(sorted)!==JSON.stringify(value.groups))errors.push("groups are not deterministically sorted");return errors;
}
export function detectCatchAllRules(rules) {
 const roots=["src","tests","docs"];
 const probes=roots.map(root=>`${root}/__catch_all_probe__/decision.ts`);
 const arbitraryContexts=["ordinary unrelated prose","random context with no decision evidence","unconnected sample text"];
 return rules.filter(rule=>{
  const terms=rule.terms??(rule.termParts?[rule.termParts.join(" ")]:[]);
  if(!terms.length)return false;
  let matchesAllRoots=false;
  try{matchesAllRoots=probes.every(file=>new RegExp(rule.filePattern,"i").test(file));}catch{return false;}
  if(!matchesAllRoots)return false;
  if(rule.contextPattern===undefined||rule.contextPattern===null||rule.contextPattern==="")return true;
  try{return arbitraryContexts.every(context=>new RegExp(rule.contextPattern,"i").test(context));}catch{return false;}
 });
}
export function compareBaseline(current,baseline,candidateHash,baselineHash){
 const key=g=>g.file+"\\0"+g.term;const cm=new Map(current.map(g=>[key(g),g]));const bm=new Map(baseline.map(g=>[key(g),g]));
 const outside=current.filter(g=>!bm.has(key(g))||g.count>(bm.get(key(g))?.count??0)).map(g=>({file:g.file,term:g.term,baselineCount:bm.get(key(g))?.count??0,currentCount:g.count,delta:g.count-(bm.get(key(g))?.count??0),matchedText:g.matchedText??[]}));
 const stale=baseline.filter(g=>!cm.has(key(g))||g.count>(cm.get(key(g))?.count??0)).map(g=>({file:g.file,term:g.term,baselineCount:g.count,currentCount:cm.get(key(g))?.count??0,delta:g.count-(cm.get(key(g))?.count??0)}));
 const hashMismatch=candidateHash!==baselineHash;return {outside,stale,hashMismatch,exact:outside.length===0&&stale.length===0&&!hashMismatch};
}
