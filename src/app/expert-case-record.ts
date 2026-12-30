export type ExpertCaseDatasetSplit = "TRAIN" | "HOLDOUT" | "UNASSIGNED";
export type ExpertCaseReasonCode =
  | "NONE"
  | "EMPLOYEE_JUDGMENT"
  | "CLIENT_REQUEST"
  | "STOCK_UNAVAILABLE"
  | "SAFETY"
  | "TIME"
  | "OTHER_CODED";
export type ExpertCaseState =
  | "DRAFT"
  | "TARGET_CONFIRMED"
  | "DIAGNOSED"
  | "SHADOW_PLANNED"
  | "MANUALLY_EXECUTED"
  | "OUTCOME_RECORDED"
  | "CORRECTED"
  | "CLOSED"
  | "REJECTED";
export type ExpertCaseTarget = {
  source:"CLIENT_PHOTO"|"REFERENCE_LOOK"|"EMPLOYEE_DESCRIPTION"|"SALON_RESULT";
  targetReferenceId:string|null;
  level:number|null;
  reflections:number[];
  warmth:"COOL"|"NEUTRAL"|"WARM"|"UNKNOWN";
  saturation:"LOW"|"MEDIUM"|"HIGH"|"UNKNOWN";
  contrast:"LOW"|"MEDIUM"|"HIGH"|"UNKNOWN";
  employeeConfirmed:boolean
};
export type ExpertCaseZone = {
  level:number|null;
  greyPercent:number|null;
  porosity:"LOW"|"NORMAL"|"HIGH"|"UNKNOWN";
  elasticity:"GOOD"|"REDUCED"|"POOR"|"UNKNOWN";
  condition:"HEALTHY"|"DRY"|"DAMAGED"|"SEVERELY_DAMAGED"|"UNKNOWN"
};
export type ExpertCaseDiagnosis = {
  root:ExpertCaseZone;
  mid:ExpertCaseZone;
  ends:ExpertCaseZone;
  history:{
    previousColor:"YES"|"NO"|"UNKNOWN";
    previousBleach:"YES"|"NO"|"UNKNOWN";
    henna:"YES"|"NO"|"UNKNOWN";
    metallicSalts:"YES"|"NO"|"UNKNOWN";
    keratinOrRelaxer:"YES"|"NO"|"UNKNOWN"
  };
  scalp:"NORMAL"|"SENSITIVE"|"COMPROMISED"|"UNKNOWN";
  strandTest:"NOT_DONE"|"PASS"|"FAIL"|"INCONCLUSIVE"
};
export type ExpertCaseOutcome = {
  observedLevel:number;
  observedReflections:number[];
  greyCoveragePercent:number|null;
  uniformity:"UNIFORM"|"MINOR_VARIATION"|"UNEVEN";
  damageObserved:boolean;
  clientSatisfaction:number;
  employeeAssessment:"MATCH"|"CLOSE"|"TOO_DARK"|"TOO_LIGHT"|"TOO_WARM"|"TOO_COOL"|"UNEVEN"|"DAMAGE"
};
export type ExpertCaseRecord = {
  schemaVersion:1;
  caseId:string;
  createdAt:string;
  updatedAt:string;
  state:ExpertCaseState;
  datasetSplit:ExpertCaseDatasetSplit;
  consent:{
    photoConsent:boolean;
    learningConsent:boolean;
    anonymized:boolean
  };
  target:ExpertCaseTarget;
  diagnosis:ExpertCaseDiagnosis;
  decisionSnapshot:null|{
    serviceCode:string;
    candidateShadeCodes:string[];
    policyIds:string[];
    policyFindingCodes:string[];
    employeeDecision:"PENDING"|"ACCEPTED_SHADOW"|"MODIFIED"|"REJECTED";
    overrideReasonCode:ExpertCaseReasonCode;
    approvedForFormulaExecution:false;
    developerGramsConfirmed:null
  };
  manualExecution:null|{
    serviceCode:string;
    components:{
      code:string;
      grams:number
    }
    [];
    developerVol:5|10|20|30|40;
    developerGrams:number;
    processingMinutes:number;
    heatUsed:boolean;
    applicationZones:("ROOT"|"MID"|"ENDS")[];
    deviationReasonCode:ExpertCaseReasonCode
  };
  outcome:null|ExpertCaseOutcome;
  correction:{
    needed:boolean;
    actionCode:string|null;
    correctedOutcome:ExpertCaseOutcome|null
  };
  rejectionReasonCode:ExpertCaseReasonCode
};
export type ExpertCaseValidation = {
  valid:true;
  errors:[]
}
| {
  valid:false;
  errors:string[]
};
const reasonCodes:readonly ExpertCaseReasonCode[]=["NONE",
"EMPLOYEE_JUDGMENT",
"CLIENT_REQUEST",
"STOCK_UNAVAILABLE",
"SAFETY",
"TIME",
"OTHER_CODED"];
const states:readonly ExpertCaseState[]=["DRAFT",
"TARGET_CONFIRMED",
"DIAGNOSED",
"SHADOW_PLANNED",
"MANUALLY_EXECUTED",
"OUTCOME_RECORDED",
"CORRECTED",
"CLOSED",
"REJECTED"];
const transitions:Readonly<Record<ExpertCaseState,
readonly ExpertCaseState[]>>={
  DRAFT:["TARGET_CONFIRMED",
  "REJECTED"],
  TARGET_CONFIRMED:["DIAGNOSED",
  "REJECTED"],
  DIAGNOSED:["SHADOW_PLANNED",
  "REJECTED"],
  SHADOW_PLANNED:["MANUALLY_EXECUTED",
  "REJECTED"],
  MANUALLY_EXECUTED:["OUTCOME_RECORDED"],
  OUTCOME_RECORDED:["CORRECTED",
  "CLOSED"],
  CORRECTED:["CLOSED"],
  CLOSED:[],
  REJECTED:[]
};
const isObject=(v:unknown):v is Record<string,
unknown>=>typeof v==="object"&&
v!==null&&
!Array.isArray(v);
const keys=(v:Record<string,
unknown>,
allowed:readonly string[],
path:string,
errors:string[])=>{
  for(const k of Object.keys(v).sort())if(!allowed.includes(k))errors.push("UNKNOWN_FIELD:"+path+k);
};
const str=(v:unknown)=>typeof v==="string"&&
v.trim().length>0;
const num=(v:unknown,
min:number,
max:number)=>typeof v==="number"&&
Number.isFinite(v)&&
v>=min&&
v<=max;
const one=(v:unknown,
values:readonly string[])=>typeof v==="string"&&
values.includes(v);
const arr=(v:unknown)=>Array.isArray(v);
const unique=(v:unknown)=>arr(v)&&
new Set(v).size===v.length;
const iso=(v:unknown)=>typeof v==="string"&&
/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(v)&&
Number.isFinite(Date.parse(v));
function zoneValid(v:unknown):boolean{
  if(!isObject(v))return false;
  return (v.level===null||
  num(v.level,
  1,
  10))&&
  (v.greyPercent===null||
  num(v.greyPercent,
  0,
  100))&&
  one(v.porosity,
  ["LOW",
  "NORMAL",
  "HIGH",
  "UNKNOWN"])&&
  one(v.elasticity,
  ["GOOD",
  "REDUCED",
  "POOR",
  "UNKNOWN"])&&
  one(v.condition,
  ["HEALTHY",
  "DRY",
  "DAMAGED",
  "SEVERELY_DAMAGED",
  "UNKNOWN"]);
}
function outcomeValid(v:unknown):v is ExpertCaseOutcome{
  if(!isObject(v))return false;
  return num(v.observedLevel,
  1,
  10)&&
  Number.isInteger(v.observedLevel)&&
  arr(v.observedReflections)&&
  unique(v.observedReflections)&&
  v.observedReflections.every(x=>num(x,
  0,
  9)&&
  Number.isInteger(x))&&
  (v.greyCoveragePercent===null||
  num(v.greyCoveragePercent,
  0,
  100))&&
  one(v.uniformity,
  ["UNIFORM",
  "MINOR_VARIATION",
  "UNEVEN"])&&
  typeof v.damageObserved==="boolean"&&
  num(v.clientSatisfaction,
  1,
  5)&&
  Number.isInteger(v.clientSatisfaction)&&
  one(v.employeeAssessment,
  ["MATCH",
  "CLOSE",
  "TOO_DARK",
  "TOO_LIGHT",
  "TOO_WARM",
  "TOO_COOL",
  "UNEVEN",
  "DAMAGE"]);
}
function diagnosisComplete(value:unknown):boolean{
  if(!isObject(value)||
  !isObject(value.history))return false;
  const zones=[value.root,
  value.mid,
  value.ends];
  return zones.every(z=>zoneValid(z)&&
  isObject(z)&&
  z.level!==null&&
  z.greyPercent!==null&&
  z.porosity!=="UNKNOWN"&&
  z.elasticity!=="UNKNOWN"&&
  z.condition!=="UNKNOWN")&&
  Object.values(value.history).every(v=>v==="YES"||
  v==="NO")&&
  value.scalp!=="UNKNOWN"&&
  value.strandTest!=="NOT_DONE";
}
function targetComplete(value:unknown):boolean{
  return isObject(value)&&
  value.employeeConfirmed===true&&
  value.level!==null&&
  Array.isArray(value.reflections)&&
  value.reflections.length>0&&
  value.warmth!=="UNKNOWN"&&
  value.saturation!=="UNKNOWN"&&
  value.contrast!=="UNKNOWN";
}
function executionValid(value:unknown):boolean{
  if(!isObject(value)||
  !Array.isArray(value.components)||
  !Array.isArray(value.applicationZones))return false;
  return str(value.serviceCode)&&
  value.components.length>0&&
  value.components.every(c=>isObject(c)&&
  str(c.code)&&
  num(c.grams,
  Number.MIN_VALUE,
  Number.MAX_VALUE))&&
  [5,
  10,
  20,
  30,
  40].includes(Number(value.developerVol))&&
  num(value.developerGrams,
  Number.MIN_VALUE,
  Number.MAX_VALUE)&&
  num(value.processingMinutes,
  Number.MIN_VALUE,
  180)&&
  typeof value.heatUsed==="boolean"&&
  value.applicationZones.length>0&&
  unique(value.applicationZones)&&
  value.applicationZones.every(z=>one(z,
  ["ROOT",
  "MID",
  "ENDS"]))&&
  one(value.deviationReasonCode,
  reasonCodes);
}
function decisionValid(value:unknown):boolean{
  if(!isObject(value)||
  !Array.isArray(value.candidateShadeCodes)||
  !Array.isArray(value.policyIds)||
  !Array.isArray(value.policyFindingCodes))return false;
  return str(value.serviceCode)&&
  unique(value.candidateShadeCodes)&&
  value.candidateShadeCodes.every(str)&&
  unique(value.policyIds)&&
  value.policyIds.every(str)&&
  unique(value.policyFindingCodes)&&
  value.policyFindingCodes.every(str)&&
  one(value.employeeDecision,
  ["PENDING",
  "ACCEPTED_SHADOW",
  "MODIFIED",
  "REJECTED"])&&
  one(value.overrideReasonCode,
  reasonCodes)&&
  (value.employeeDecision==="PENDING"||
  value.employeeDecision==="ACCEPTED_SHADOW"?value.overrideReasonCode==="NONE":value.overrideReasonCode!=="NONE")&&
  Object.is(value.approvedForFormulaExecution,
  false)&&
  value.developerGramsConfirmed===null;
}
export function validateExpertCaseRecord(input:unknown):ExpertCaseValidation{
  const e:string[]=[];
  if(!isObject(input))return{
    valid:false,
    errors:["RECORD_NOT_OBJECT"]
  };
  keys(input,
  ["schemaVersion",
  "caseId",
  "createdAt",
  "updatedAt",
  "state",
  "datasetSplit",
  "consent",
  "target",
  "diagnosis",
  "decisionSnapshot",
  "manualExecution",
  "outcome",
  "correction",
  "rejectionReasonCode"],
  "",
  e);
  if(input.schemaVersion!==1)e.push("SCHEMA_VERSION_INVALID");
  if(typeof input.caseId!=="string"||
  !/^[A-Za-z0-9_-]+$/.test(input.caseId))e.push("CASE_ID_INVALID");
  if(!iso(input.createdAt))e.push("CREATED_AT_INVALID");
  if(!iso(input.updatedAt))e.push("UPDATED_AT_INVALID");
  if(iso(input.createdAt)&&
  iso(input.updatedAt)&&
  Date.parse(input.updatedAt as string)<Date.parse(input.createdAt as string))e.push("UPDATED_AT_BEFORE_CREATED_AT");
  if(!one(input.state,
  states))e.push("STATE_INVALID");
  if(!one(input.datasetSplit,
  ["TRAIN",
  "HOLDOUT",
  "UNASSIGNED"]))e.push("DATASET_SPLIT_INVALID");
  if(!isObject(input.consent))e.push("CONSENT_INVALID");
  else{
    keys(input.consent,
    ["photoConsent",
    "learningConsent",
    "anonymized"],
    "consent.",
    e);
    for(const k of ["photoConsent",
    "learningConsent",
    "anonymized"])if(typeof input.consent[k]!=="boolean")e.push("CONSENT_"+k.toUpperCase()+"_INVALID");
  }
  if(!isObject(input.target))e.push("TARGET_INVALID");
  else{
    keys(input.target,
    ["source",
    "targetReferenceId",
    "level",
    "reflections",
    "warmth",
    "saturation",
    "contrast",
    "employeeConfirmed"],
    "target.",
    e);
    if(!one(input.target.source,
    ["CLIENT_PHOTO",
    "REFERENCE_LOOK",
    "EMPLOYEE_DESCRIPTION",
    "SALON_RESULT"]))e.push("TARGET_SOURCE_INVALID");
    if(input.target.targetReferenceId!==null&&
    (typeof input.target.targetReferenceId!=="string"||
    !/^[A-Za-z0-9_-]+$/.test(input.target.targetReferenceId)))e.push("TARGET_REFERENCE_INVALID");
    if(input.target.level!==null&&
    !num(input.target.level,
    1,
    10))e.push("TARGET_LEVEL_INVALID");
    if(!arr(input.target.reflections)||
    !unique(input.target.reflections)||
    !input.target.reflections.every(x=>num(x,
    0,
    9)&&
    Number.isInteger(x)))e.push("TARGET_REFLECTIONS_INVALID");
    if(!one(input.target.warmth,
    ["COOL",
    "NEUTRAL",
    "WARM",
    "UNKNOWN"]))e.push("TARGET_WARMTH_INVALID");
    if(!one(input.target.saturation,
    ["LOW",
    "MEDIUM",
    "HIGH",
    "UNKNOWN"]))e.push("TARGET_SATURATION_INVALID");
    if(!one(input.target.contrast,
    ["LOW",
    "MEDIUM",
    "HIGH",
    "UNKNOWN"]))e.push("TARGET_CONTRAST_INVALID");
    if(typeof input.target.employeeConfirmed!=="boolean")e.push("TARGET_CONFIRMATION_INVALID");
  }
  if(!isObject(input.diagnosis))e.push("DIAGNOSIS_INVALID");
  else{
    keys(input.diagnosis,
    ["root",
    "mid",
    "ends",
    "history",
    "scalp",
    "strandTest"],
    "diagnosis.",
    e);
    for(const z of ["root",
    "mid",
    "ends"]){
      if(!zoneValid(input.diagnosis[z]))e.push("DIAGNOSIS_"+z.toUpperCase()+"_INVALID");
      else if(isObject(input.diagnosis[z]))keys(input.diagnosis[z],
      ["level",
      "greyPercent",
      "porosity",
      "elasticity",
      "condition"],
      "diagnosis."+z+".",
      e);
    }
    if(!isObject(input.diagnosis.history))e.push("DIAGNOSIS_HISTORY_INVALID");
    else{
      keys(input.diagnosis.history,
      ["previousColor",
      "previousBleach",
      "henna",
      "metallicSalts",
      "keratinOrRelaxer"],
      "diagnosis.history.",
      e);
      for(const h of ["previousColor",
      "previousBleach",
      "henna",
      "metallicSalts",
      "keratinOrRelaxer"])if(!one(input.diagnosis.history[h],
      ["YES",
      "NO",
      "UNKNOWN"]))e.push("HISTORY_"+h.toUpperCase()+"_INVALID");
    }
    if(!one(input.diagnosis.scalp,
    ["NORMAL",
    "SENSITIVE",
    "COMPROMISED",
    "UNKNOWN"]))e.push("SCALP_INVALID");
    if(!one(input.diagnosis.strandTest,
    ["NOT_DONE",
    "PASS",
    "FAIL",
    "INCONCLUSIVE"]))e.push("STRAND_TEST_INVALID");
  }
  if(input.decisionSnapshot!==null){
    if(!isObject(input.decisionSnapshot)||
    !decisionValid(input.decisionSnapshot))e.push("DECISION_SNAPSHOT_INVALID");
    if(isObject(input.decisionSnapshot))keys(input.decisionSnapshot,
    ["serviceCode",
    "candidateShadeCodes",
    "policyIds",
    "policyFindingCodes",
    "employeeDecision",
    "overrideReasonCode",
    "approvedForFormulaExecution",
    "developerGramsConfirmed"],
    "decisionSnapshot.",
    e);
  }
  if(input.manualExecution!==null){
    if(!isObject(input.manualExecution))e.push("MANUAL_EXECUTION_INVALID");
    else{
      keys(input.manualExecution,
      ["serviceCode",
      "components",
      "developerVol",
      "developerGrams",
      "processingMinutes",
      "heatUsed",
      "applicationZones",
      "deviationReasonCode"],
      "manualExecution.",
      e);
      const m=input.manualExecution;
      if(Array.isArray(m.components))for(const component of m.components)if(isObject(component))keys(component,
      ["code",
      "grams"],
      "manualExecution.components.",
      e);
      if(!str(m.serviceCode)||
      !arr(m.components)||
      m.components.length===0||
      !m.components.every(c=>isObject(c)&&
      str(c.code)&&
      num(c.grams,
      Number.MIN_VALUE,
      Number.MAX_VALUE))||
      ![5,
      10,
      20,
      30,
      40].includes(Number(m.developerVol))||
      !num(m.developerGrams,
      Number.MIN_VALUE,
      Number.MAX_VALUE)||
      !num(m.processingMinutes,
      Number.MIN_VALUE,
      180)||
      typeof m.heatUsed!=="boolean"||
      !arr(m.applicationZones)||
      m.applicationZones.length===0||
      !unique(m.applicationZones)||
      !m.applicationZones.every(z=>one(z,
      ["ROOT",
      "MID",
      "ENDS"]))||
      !one(m.deviationReasonCode,
      reasonCodes))e.push("MANUAL_EXECUTION_INVALID");
    }
  }
  if(input.outcome!==null){
    if(!outcomeValid(input.outcome))e.push("OUTCOME_INVALID");
    if(isObject(input.outcome))keys(input.outcome,
    ["observedLevel",
    "observedReflections",
    "greyCoveragePercent",
    "uniformity",
    "damageObserved",
    "clientSatisfaction",
    "employeeAssessment"],
    "outcome.",
    e);
  }
  if(!isObject(input.correction))e.push("CORRECTION_INVALID");
  else{
    keys(input.correction,
    ["needed",
    "actionCode",
    "correctedOutcome"],
    "correction.",
    e);
    if(typeof input.correction.needed!=="boolean")e.push("CORRECTION_NEEDED_INVALID");
    if(input.correction.actionCode!==null&&
    !str(input.correction.actionCode))e.push("CORRECTION_ACTION_INVALID");
    if(input.correction.correctedOutcome!==null){
      if(!outcomeValid(input.correction.correctedOutcome))e.push("CORRECTED_OUTCOME_INVALID");
      if(isObject(input.correction.correctedOutcome))keys(input.correction.correctedOutcome,
      ["observedLevel",
      "observedReflections",
      "greyCoveragePercent",
      "uniformity",
      "damageObserved",
      "clientSatisfaction",
      "employeeAssessment"],
      "correction.correctedOutcome.",
      e);
    }
    if(input.correction.needed===false&&
    (input.correction.actionCode!==null||
    input.correction.correctedOutcome!==null))e.push("UNNEEDED_CORRECTION_HAS_DATA");
  }
  if(!one(input.rejectionReasonCode,
  reasonCodes))e.push("REJECTION_REASON_INVALID");
  if(input.state==="REJECTED"&&
  input.rejectionReasonCode==="NONE")e.push("REJECTION_REASON_REQUIRED");
  if(input.state!=="REJECTED"&&
  input.rejectionReasonCode!=="NONE")e.push("REJECTION_REASON_FORBIDDEN");
  if(input.state==="TARGET_CONFIRMED"||
  (input.state!=="REJECTED"&&
  states.indexOf(input.state as ExpertCaseState)>states.indexOf("TARGET_CONFIRMED"))){
    if(isObject(input.target)&&
    !targetComplete(input.target))e.push("TARGET_NOT_CONFIRMED");
  }
  if(["DIAGNOSED",
  "SHADOW_PLANNED",
  "MANUALLY_EXECUTED",
  "OUTCOME_RECORDED",
  "CORRECTED",
  "CLOSED"].includes(String(input.state))&&
  isObject(input.diagnosis)&&
  !diagnosisComplete(input.diagnosis))e.push("DIAGNOSIS_INCOMPLETE");
  if(["SHADOW_PLANNED",
  "MANUALLY_EXECUTED",
  "OUTCOME_RECORDED",
  "CORRECTED",
  "CLOSED"].includes(String(input.state))&&
  (!isObject(input.decisionSnapshot)||
  !decisionValid(input.decisionSnapshot)||
  input.decisionSnapshot.employeeDecision==="PENDING"))e.push("SHADOW_DECISION_REQUIRED");
  if(["MANUALLY_EXECUTED",
  "OUTCOME_RECORDED",
  "CORRECTED",
  "CLOSED"].includes(String(input.state))&&
  (!executionValid(input.manualExecution)))e.push("MANUAL_EXECUTION_REQUIRED");
  if(["OUTCOME_RECORDED",
  "CORRECTED",
  "CLOSED"].includes(String(input.state))&&
  input.outcome===null)e.push("OUTCOME_REQUIRED");
  if(input.state==="CORRECTED"&&
  (!isObject(input.correction)||
  input.correction.needed!==true||
  !str(input.correction.actionCode)||
  input.correction.correctedOutcome===null))e.push("CORRECTION_INCOMPLETE");
  if(input.state==="CLOSED"&&
  (input.outcome===null||
  (isObject(input.correction)&&
  input.correction.needed===true&&
  input.correction.correctedOutcome===null)))e.push("CLOSE_REQUIREMENTS_NOT_MET");
  return e.length?{
    valid:false,
    errors:e
  }
  :{
    valid:true,
    errors:[]
  };
}
function deepFreeze<T>(v:T):T{
  if(v!==null&&
  typeof v==="object"&&
  !Object.isFrozen(v)){
    Object.freeze(v);
    for(const child of Object.values(v as Record<string,
    unknown>))deepFreeze(child);
  }
  return v;
}
export function createExpertCaseRecord(input:ExpertCaseRecord):Readonly<ExpertCaseRecord>{
  const result=validateExpertCaseRecord(input);
  if(!result.valid)throw new Error(result.errors.join("|"));
  return deepFreeze(structuredClone(input));
}
export function canTransitionExpertCase(record:ExpertCaseRecord,
nextState:ExpertCaseState):{
  allowed:boolean;
  reasons:string[]
}
{
  const reasons:string[]=[];
  if(!transitions[record.state].includes(nextState))reasons.push("TRANSITION_NOT_ALLOWED");
  if(nextState==="TARGET_CONFIRMED"&&
  !targetComplete(record.target))reasons.push("TARGET_INCOMPLETE");
  if(nextState==="DIAGNOSED"&&
  !diagnosisComplete(record.diagnosis))reasons.push("DIAGNOSIS_INCOMPLETE");
  if(nextState==="SHADOW_PLANNED"&&
  (!record.decisionSnapshot||
  !decisionValid(record.decisionSnapshot)||
  record.decisionSnapshot.employeeDecision==="PENDING"))reasons.push("SHADOW_DECISION_REQUIRED");
  if(nextState==="MANUALLY_EXECUTED"&&
  (!record.manualExecution||
  !executionValid(record.manualExecution)))reasons.push("MANUAL_EXECUTION_REQUIRED");
  if(nextState==="OUTCOME_RECORDED"&&
  (!record.outcome||
  !outcomeValid(record.outcome)))reasons.push("OUTCOME_REQUIRED");
  if(nextState==="CORRECTED"&&
  (!record.correction.needed||
  !record.correction.actionCode||
  !record.correction.correctedOutcome))reasons.push("CORRECTION_INCOMPLETE");
  if(nextState==="CLOSED"&&
  (!record.outcome||
  (record.correction.needed&&
  !record.correction.correctedOutcome)))reasons.push("CLOSE_REQUIREMENTS_NOT_MET");
  return{
    allowed:reasons.length===0,
    reasons
  };
}
export function validateExpertCaseUpdate(previous:ExpertCaseRecord,
next:ExpertCaseRecord):ExpertCaseValidation{
  const e:string[]=[];
  if(previous.caseId!==next.caseId)e.push("CASE_ID_IMMUTABLE");
  if(previous.schemaVersion!==next.schemaVersion)e.push("SCHEMA_VERSION_IMMUTABLE");
  if(previous.createdAt!==next.createdAt)e.push("CREATED_AT_IMMUTABLE");
  if(Date.parse(next.updatedAt)<Date.parse(previous.updatedAt))e.push("UPDATED_AT_REGRESSION");
  if(["OUTCOME_RECORDED",
  "CORRECTED",
  "CLOSED"].includes(previous.state)&&
  previous.datasetSplit!==next.datasetSplit)e.push("DATASET_SPLIT_LOCKED_AFTER_OUTCOME");
  return e.length?{
    valid:false,
    errors:e
  }
  :validateExpertCaseRecord(next);
}
export function computeExpertCaseCompleteness(r:ExpertCaseRecord):number{
  const half=(v:boolean|null)=>v===null?0:v?1:0.5;
  const target=half(targetComplete(r.target));
  const diagnosis=half(diagnosisComplete(r.diagnosis));
  const decision=half(r.decisionSnapshot===null?null:r.decisionSnapshot.employeeDecision!=="PENDING"&&
  decisionValid(r.decisionSnapshot));
  const manual=half(r.manualExecution===null?null:executionValid(r.manualExecution));
  const outcome=half(r.outcome===null?null:outcomeValid(r.outcome)&&
  (!r.correction.needed||
  r.correction.correctedOutcome!==null));
  const consent=half(r.consent.learningConsent&&
  r.consent.anonymized);
  return target*15+diagnosis*20+decision*15+manual*20+outcome*20+consent*10;
}
export function assessExpertCaseLearning(r:ExpertCaseRecord):{
  eligibleForTraining:boolean;
  eligibleForHoldoutEvaluation:boolean;
  reasons:string[]
}
{
  const reasons:string[]=[];
  if(r.state!=="CLOSED")reasons.push("CASE_NOT_CLOSED");
  if(r.datasetSplit==="UNASSIGNED")reasons.push("DATASET_SPLIT_UNASSIGNED");
  if(!r.consent.learningConsent)reasons.push("LEARNING_CONSENT_NOT_GRANTED");
  if(!r.consent.anonymized)reasons.push("ANONYMIZATION_REQUIRED");
  if(!targetComplete(r.target))reasons.push("TARGET_INCOMPLETE");
  if(!diagnosisComplete(r.diagnosis))reasons.push("DIAGNOSIS_INCOMPLETE");
  if(!r.decisionSnapshot)reasons.push("DECISION_NOT_RECORDED");
  else if(!decisionValid(r.decisionSnapshot))reasons.push("DECISION_INVALID");
  if(!r.manualExecution)reasons.push("MANUAL_EXECUTION_NOT_RECORDED");
  else if(!executionValid(r.manualExecution))reasons.push("MANUAL_EXECUTION_INVALID");
  if(!r.outcome)reasons.push("OUTCOME_NOT_RECORDED");
  else if(!outcomeValid(r.outcome))reasons.push("OUTCOME_INVALID");
  if(r.correction.needed&&
  !r.correction.correctedOutcome)reasons.push("CORRECTION_PENDING");
  const ready=reasons.length===0;
  return{
    eligibleForTraining:ready&&
    r.datasetSplit==="TRAIN",
    eligibleForHoldoutEvaluation:ready&&
    r.datasetSplit==="HOLDOUT",
    reasons
  };
}
export function computeOutcomeLevelDelta(r:ExpertCaseRecord):number|null{
  return r.outcome&&
  r.target.level!==null?r.outcome.observedLevel-r.target.level:null;
}
