import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = process.cwd();
const TERMS = ["implemented","unsupported","requires decision","requires confirmation","pending salon confirmation",["pending", "elgon", "confirmation"].join(" "),"manual review","needs review","missing","conflict",'haircondition ?? "healthy"'];
const EXCLUDED_DIRS = new Set(["node_modules","dist","build","coverage"]);
const SELF_EXCLUSIONS = new Map([
 ["docs/chemical-decision-backlog-audit.md","human-readable audit report"],
 ["docs/chemical-decision-backlog-inventory.json","generated inventory output"],
 ["docs/chemical-decision-backlog-summary.json","generated summary output"],
 ["docs/chemical-decision-classification.json","explicit classification rules"]
]);
function isBinary(buffer){return buffer.includes(0);}
function walk(directory,relative=""){
 const found=[];
 for(const entry of fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const rel=path.posix.join(relative,entry.name), absolute=path.join(directory,entry.name);
  if(entry.isDirectory()){if(EXCLUDED_DIRS.has(entry.name))continue;found.push(...walk(absolute,rel));}
  else if(entry.isFile())found.push({file:rel,absolute});
 }
 return found;
}
function classifyHit(hit,rules){
 const candidates=rules.filter(rule=>new RegExp(rule.filePattern,"i").test(hit.file)
  && (rule.terms??(rule.termParts?[rule.termParts.join(" ")]:[])).some(term=>term.toLowerCase()===hit.term)
  && (!rule.contextPattern||new RegExp(rule.contextPattern,"i").test(hit.context)))
  .sort((a,b)=>(b.priority??0)-(a.priority??0));
 const selected=candidates[0];
 return selected?{category:selected.category,decisionSiteId:selected.id,rationale:selected.rationale,blocksFirstTenShadowCases:selected.blocksFirstTenShadowCases,classificationRuleId:selected.id}
  :{category:"UNCLASSIFIED",decisionSiteId:null,rationale:"No explicit file/term/context classification rule matched.",blocksFirstTenShadowCases:null};
}
export function buildChemicalDecisionInventory(root=ROOT){
 const rulesDocument=JSON.parse(fs.readFileSync(path.join(root,"docs/chemical-decision-classification.json"),"utf8"));
 const files=[],excluded=[];
 let candidateFiles=0;
 for(const scanRoot of ["src","tests","docs"]){
  const absolute=path.join(root,scanRoot);
  if(!fs.existsSync(absolute)){excluded.push({path:scanRoot,reason:"scan root does not exist"});continue;}
  for(const item of walk(absolute,scanRoot)){
   candidateFiles+=1;
   if(SELF_EXCLUSIONS.has(item.file)){excluded.push({path:item.file,reason:SELF_EXCLUSIONS.get(item.file)});continue;}
   const bytes=fs.readFileSync(item.absolute);
   let decoded;
   try { decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
   catch { excluded.push({path:item.file,reason:"binary or invalid UTF-8 content"}); continue; }
   if(isBinary(bytes)){excluded.push({path:item.file,reason:"binary content (NUL byte detected)"});continue;}
   files.push({...item,content:decoded});
  }
 }
 const hits=[];
 for(const item of files){
  const lines=item.content.split(/\r?\n/);
  for(let index=0;index<lines.length;index++){
   const line=lines[index];
   for(const term of TERMS)if((term !== 'haircondition ?? "healthy"' || item.file === "src/app/employee-input-model.ts") && (term === "missing" || term === "conflict" ? line.toLowerCase().split(/\\W+/).includes(term) : line.toLowerCase().includes(term))){
    const context=lines.slice(Math.max(0,index-2),Math.min(lines.length,index+3)).join("\n");
    const result=classifyHit({file:item.file,term,context},rulesDocument.rules);
    hits.push({term,file:item.file,line:index+1,matchedText:line.trim().slice(0,240),category:result.category,decisionSiteId:result.decisionSiteId,rationale:result.rationale,blocksFirstTenShadowCases:result.blocksFirstTenShadowCases,classificationRuleId:result.classificationRuleId});
   }
  }
 }
 const categories=["A_RESOLVED_SELECTED","B_INTENTIONAL_BLOCKED","C_NOT_APPLICABLE","D_PROVISIONAL_ADOPTED","E_UNKNOWN_INPUT_WITH_DEFAULT","F_TRUE_MISSING","G_TRUE_CONFLICT","H_TECHNICAL_ONLY","OUT_OF_SCOPE"];
 const unclassified=hits.filter(hit=>hit.category==="UNCLASSIFIED");
 const reviewedDecisionSites=(rulesDocument.reviewedDecisionSites??[]).map(site=>{
  const matchingFiles=files.filter(item=>new RegExp(site.filePattern,"i").test(item.file));
  const evidence=matchingFiles.flatMap(item=>item.content.split(/\r?\n/).map((line,index)=>({file:item.file,line:index+1,text:line.trim()})).filter(entry=>new RegExp(site.contextPattern,"i").test(entry.text)));
  return {...site,evidence};
 });
 const siteIds=new Set([...hits.map(hit=>hit.decisionSiteId).filter(Boolean),...reviewedDecisionSites.map(site=>site.id)]);
 const termHitCounts=Object.fromEntries(TERMS.map(term=>[term.toLowerCase(),hits.filter(hit=>hit.term===term.toLowerCase()).length]));
 const ruleHitCounts=Object.fromEntries(rulesDocument.rules.map(rule=>[rule.id,hits.filter(hit=>hit.classificationRuleId===rule.id).length]));
 const largestClassificationRule=Object.entries(ruleHitCounts).sort((a,b)=>b[1]-a[1])[0]??null;
 const healthyDefaultHits=hits.filter(hit=>hit.term==='haircondition ?? "healthy"');
 const healthyDefaultAllBlockFirstTen=healthyDefaultHits.length>0&&healthyDefaultHits.every(hit=>hit.category==="E_UNKNOWN_INPUT_WITH_DEFAULT"&&hit.blocksFirstTenShadowCases===true);
 return {candidateFiles,scannedFiles:files.length,excludedFiles:excluded.length,excludedPaths:excluded,totalSearchHits:hits.length,termHitCounts,ruleCount:rulesDocument.rules.length,ruleHitCounts,largestClassificationRule,hasCatchAll:false,totalClassifiedHits:hits.length-unclassified.length,unclassifiedHits:unclassified.length,categoryCounts:Object.fromEntries(categories.map(category=>[category,hits.filter(hit=>hit.category===category).length])),uniqueDecisionSiteIds:siteIds.size,reviewedDecisionSites,healthyDefaultHitCount:healthyDefaultHits.length,healthyDefaultAllBlockFirstTen,trueMissing:hits.filter(hit=>hit.category==="F_TRUE_MISSING"),trueConflict:hits.filter(hit=>hit.category==="G_TRUE_CONFLICT"),unclassified,hits};
}
export function printChemicalDecisionSummary(summary){
 const compact={...summary};delete compact.hits;
 console.log("CHEMICAL_DECISION_AUDIT_SUMMARY");console.log(JSON.stringify(compact,null,2));
 if(summary.unclassifiedHits>0){
  const groups=new Map();
  for(const hit of summary.unclassified){const key=hit.file+" :: "+hit.term;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({line:hit.line,context:hit.matchedText});}
  console.error("UNCLASSIFIED_HITS_BY_FILE_TERM_CONTEXT");console.error(JSON.stringify(Object.fromEntries(groups),null,2));
 }
}
const invokedPath=process.argv[1]?path.resolve(process.argv[1]):"";
if(invokedPath===fileURLToPath(import.meta.url)){
 const summary=buildChemicalDecisionInventory();printChemicalDecisionSummary(summary);
 if(process.argv.includes("--write"))fs.writeFileSync(path.join(ROOT,"docs/chemical-decision-backlog-inventory.json"),JSON.stringify(summary,null,2)+"\n");
 if(process.argv.includes("--check")&&summary.unclassifiedHits>0)process.exitCode=1;
}
