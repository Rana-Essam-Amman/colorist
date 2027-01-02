import { useMemo, useState } from "react";
import type { createColoristApiClient } from "../lib/api/client.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis-types.js";
import { hasLegacyDiagnosisData,prefillCurrentHairDiagnosis,snapshotChemicalHistory } from "./salon-shadow-prefill.js";
import {
  CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS, CURRENT_HAIR_DIAGNOSIS_BANDING, CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES,
  CURRENT_HAIR_DIAGNOSIS_DAMAGE, CURRENT_HAIR_DIAGNOSIS_DENSITY,
  CURRENT_HAIR_DIAGNOSIS_ELASTICITY, CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS,
  CURRENT_HAIR_DIAGNOSIS_LENGTH, CURRENT_HAIR_DIAGNOSIS_POROSITY,
  CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY, CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY,
  CURRENT_HAIR_DIAGNOSIS_THICKNESS, createCurrentHairDiagnosis,
  type CurrentHairDiagnosis, type CurrentHairDiagnosisZone,
} from "./current-hair-diagnosis.js";
import {
  TARGET_SOURCES, TARGET_TECHNIQUES, createTargetObservation,
  type TargetObservation, type TargetObservationZone,
} from "./target-observation.js";
import {
  TARGET_REFLECTION_FAMILIES, TARGET_SHINE_LEVELS, createTargetAppearance,
  type TargetAppearance,
} from "./target-appearance.js";
import type { ExpertDecisionConstraints } from "./expert-decision-context.js";
import { EXPERT_SHADOW_SERVICE_ROUTES } from "./expert-shadow-service-decision.js";
import { assembleSalonShadowWorkflow } from "./salon-shadow-workflow.js";
import catalogData from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };

type Api = ReturnType<typeof createColoristApiClient>;
type DiagnosisZoneName = "root"|"mid"|"ends"|"faceFrame";
type TargetZoneName = "root"|"mid"|"ends";
const DIAGNOSIS_ZONES: readonly DiagnosisZoneName[]=["root","mid","ends","faceFrame"];
const TARGET_ZONES: readonly TargetZoneName[]=["root","mid","ends"];
const WARMTH=["COOL","NEUTRAL","WARM","UNKNOWN"] as const;
const GRADES=["LOW","MEDIUM","HIGH","UNKNOWN"] as const;
const LIGHTING=["GOOD","MIXED","POOR","UNKNOWN"] as const;
const WHITE_BALANCE=["RELIABLE","UNCERTAIN","UNRELIABLE","UNKNOWN"] as const;
const SHARPNESS=["GOOD","ACCEPTABLE","POOR","UNKNOWN"] as const;
const PLACEMENT=["ALL_OVER","ROOT_FOCUSED","ENDS_FOCUSED","FACE_FRAME","PARTIAL","UNKNOWN"] as const;
const TRANSITION=["SEAMLESS","SOFT","DEFINED","UNKNOWN"] as const;
const PERMISSIONS=["YES","NO","UNDECIDED"] as const;
const STRAND=["PASSED","FAILED","NOT_DONE","NOT_APPLICABLE","UNKNOWN"] as const;
const GREY_STRATEGIES=["FULL_COVERAGE","BLENDING","PARTIAL_COVERAGE","NO_COVERAGE","UNDECIDED"] as const;
type GreyStrategy=(typeof GREY_STRATEGIES)[number];
const LABELS:Record<string,string>={root:"الجذور",mid:"منتصف الشعر",ends:"الأطراف",faceFrame:"محيط الوجه"};
const catalog=catalogData.entries.map(entry=>({
  entryType:entry.entryType,code:entry.code,displayName:entry.displayName,
  family:entry.family,depth:entry.depth,reflection:entry.reflection,
}));
function member<T extends readonly string[]>(values:T,value:string):value is T[number]{
  return values.some(item=>item===value);
}
function numberOrNull(value:string):number|null{
  if(value.trim()==="")return null;
  const parsed=Number(value);
  return Number.isFinite(parsed)?parsed:null;
}
function newZone():CurrentHairDiagnosisZone{
  return {currentLevel:null,naturalLevel:null,greyPercent:null,resistantGrey:"UNKNOWN",
    existingColor:"UNKNOWN",porosity:"UNKNOWN",elasticity:"UNKNOWN",damage:"UNKNOWN",
    banding:"UNKNOWN",confidence:0};
}
function newDiagnosis():CurrentHairDiagnosis{
  const zone=newZone();
  return {schemaVersion:1,diagnosisId:"diag_"+crypto.randomUUID().replace(/-/g,""),
    createdAt:new Date().toISOString(),provenanceKind:"HUMAN_EMPLOYEE",adapterId:null,
    adapterVersion:null,employeeConfirmed:false,confirmedAt:null,
    zones:{root:{...zone},mid:{...zone},ends:{...zone},faceFrame:{...zone}},
    global:{hairLength:"UNKNOWN",strandThickness:"UNKNOWN",density:"UNKNOWN",
      scalpSensitivity:"UNKNOWN",previousChemicalServices:["UNKNOWN"],
      lastChemicalServiceWeeksAgo:null,allergyTestStatus:"UNKNOWN"}};
}
function newTargetZone():TargetObservationZone{
  return {level:null,reflections:[],warmth:"UNKNOWN",saturation:"UNKNOWN",contrast:"UNKNOWN",
    confidence:0,measuredLab:null,clusterSharePercent:null};
}
function newTargetObservation():TargetObservation{
  const zone=newTargetZone();
  return {schemaVersion:1,observationId:"obs_"+crypto.randomUUID().replace(/-/g,""),
    createdAt:new Date().toISOString(),targetSource:"EMPLOYEE_DESCRIPTION",
    provenanceKind:"HUMAN_EMPLOYEE",adapterId:null,adapterVersion:null,targetReferenceId:null,
    imageQuality:{lighting:"UNKNOWN",whiteBalance:"UNKNOWN",sharpness:"UNKNOWN",
      hairCoveragePercent:0,occlusionPercent:100,segmentationConfidence:null},
    pattern:{technique:"UNKNOWN",placement:"UNKNOWN",transition:"UNKNOWN",patternConfidence:0},
    zones:{root:{...zone},mid:{...zone},ends:{...zone}},
    confirmation:{status:"PROPOSED",confirmedAt:null,
      correctedLevels:{root:null,mid:null,ends:null},reasonCode:"NONE"}};
}
function responseRecord(value:unknown):Record<string,unknown>|null{
  if(typeof value!=="object"||value===null||Array.isArray(value))return null;
  if(!Object.keys(value).every(key=>typeof key==="string"))return null;
  return Object.fromEntries(Object.entries(value));
}
function responseCaseId(value:unknown):string|null{
  const record=responseRecord(value);
  return record&&typeof record.caseId==="string"?record.caseId:null;
}
const ARABIC_LABELS:Record<string,string>={
  TARGET_DEPTH_RANGE_ABSENT:"أدخلي الحد الأدنى والأعلى لنطاق عمق الهدف.",
  TARGET_DEPTH_RANGE_INVALID:"نطاق عمق الهدف غير صالح؛ تحققي من الحدود ومن اشتمالها على مستوى الهدف.",
  REFERENCE_EVIDENCE_ABSENT:"لا توجد مرجعية مؤكدة للمقارنة.",
  REFERENCE_EVIDENCE_WEAK:"أدلة المرجعية ضعيفة وتحتاج مراجعة.",
  DIRECT_COLOR:"صبغة مباشرة",DIRECT_GREY_COVERAGE:"تغطية الشيب",
  PRE_LIGHTEN_AND_TONE:"تفتيح ثم تونر",FILLER_AND_COLOR:"فيلر ثم لون",
  TONER_GLOSS_ONLY:"تونر/غلوس",CORRECTION:"تصحيح لون",DEFER_SERVICE:"تأجيل الخدمة",
  ROOTS_ONLY:"الجذور فقط",ROOTS_AND_REFRESH_ENDS:"الجذور مع إنعاش الأطراف",
  FULL_HEAD:"كامل الشعر",ZONED_FORMULA:"خلطة حسب المناطق",
  SINGLE_SESSION:"جلسة واحدة",MULTI_SESSION:"عدة جلسات",UNDECIDED:"غير محسوم",
  PRIMARY:"أساسي",SECONDARY:"ثانوي",NATURAL:"طبيعي",DEPTH_ANCHOR:"مرساة عمق",
  SERVICE_DECISION_CHANGED_AFTER_PACKET:"تغيّر قرار الخدمة بعد بناء Packet؛ الحفظ متوقف.",
  BLEND_CANDIDATES_ABSENT:"لم ينتج Builder مرشحات صالحة.",
};
function pretty(value:unknown):string{
  if(typeof value!=="string")return "غير متاح";
  return ARABIC_LABELS[value]??value.replaceAll("_"," ");
}

export default function SalonShadowCaseView({api,tenantId,clientDiagnosis}:{api:Api;tenantId:string;clientDiagnosis:ClientDiagnosis|null}){
  const [diagnosis,setDiagnosis]=useState<CurrentHairDiagnosis>(newDiagnosis);
  const legacyAvailable=clientDiagnosis!==null&&hasLegacyDiagnosisData(clientDiagnosis);
  const [diagnosisConfirmed,setDiagnosisConfirmed]=useState(false);
  const [targetConfirmed,setTargetConfirmed]=useState(false);
  const [observation,setObservation]=useState<TargetObservation>(newTargetObservation);
  const [targetRangeMin,setTargetRangeMin]=useState("");
  const [targetRangeMax,setTargetRangeMax]=useState("");
  const [primaryFamily,setPrimaryFamily]=useState("");
  const [primaryMin,setPrimaryMin]=useState("");
  const [primaryMax,setPrimaryMax]=useState("");
  const [secondaryFamily,setSecondaryFamily]=useState("");
  const [secondaryIntensity,setSecondaryIntensity]=useState("");
  const [shine,setShine]=useState("UNKNOWN");
  const [allowBleach,setAllowBleach]=useState<ExpertDecisionConstraints["allowBleach"]>("UNDECIDED");
  const [allowPermanentColor,setAllowPermanentColor]=useState<ExpertDecisionConstraints["allowPermanentColor"]>("UNDECIDED");
  const [strandStatus,setStrandStatus]=useState<ExpertDecisionConstraints["strandTestStatus"]>("UNKNOWN");
  const [maxMinutes,setMaxMinutes]=useState("");
  const [greyStrategy,setGreyStrategy]=useState<GreyStrategy>("UNDECIDED");
  const [caseKind,setCaseKind]=useState<"REAL_SALON"|"TEST_FIXTURE">("REAL_SALON");
  const [baselineMode,setBaselineMode]=useState("");
  const [baselineServiceRoute,setBaselineServiceRoute]=useState("");
  const [baselineComponents,setBaselineComponents]=useState<Array<{shadeCode:string;percentage:string}>>([
    {shadeCode:"",percentage:""},{shadeCode:"",percentage:""},{shadeCode:"",percentage:""},{shadeCode:"",percentage:""}
  ]);
  const [baselineDeveloperMode,setBaselineDeveloperMode]=useState("");
  const [baselineDeveloperVolume,setBaselineDeveloperVolume]=useState("");
  const [baselineExpectedLevel,setBaselineExpectedLevel]=useState("");
  const [baselineConfidence,setBaselineConfidence]=useState("");
  const [baselineSkipReason,setBaselineSkipReason]=useState("");
  const [baselineSkipNote,setBaselineSkipNote]=useState("");
  const [baselineLocked,setBaselineLocked]=useState(false);
  const [pendingBaseline,setPendingBaseline]=useState<{payload:Record<string,unknown>;key:string}|null>(null);
  const [packetRevealed,setPacketRevealed]=useState(false);
  const [pendingReveal,setPendingReveal]=useState<{payload:Record<string,unknown>;key:string;workflow:ReturnType<typeof assembleSalonShadowWorkflow>}|null>(null);
  const [workflow,setWorkflow]=useState<ReturnType<typeof assembleSalonShadowWorkflow>|null>(null);
  const [error,setError]=useState("");
  const [caseId,setCaseId]=useState<string|null>(null);
  const [timeline,setTimeline]=useState<Record<string,unknown>|null>(null);
  const [metrics,setMetrics]=useState<Record<string,unknown>|null>(null);
  const [decision,setDecision]=useState("");
  const [decisionReasonCode,setDecisionReasonCode]=useState("");
  const [decisionReasonNote,setDecisionReasonNote]=useState("");
  const [modifiedComponentsText,setModifiedComponentsText]=useState("");
  const [replacementId,setReplacementId]=useState("");
  const [strandResult,setStrandResult]=useState("");
  const [strandNotes,setStrandNotes]=useState("");
  const [actualLevel,setActualLevel]=useState("");
  const [actualReflections,setActualReflections]=useState("1");
  const [actualMinutes,setActualMinutes]=useState("");
  const [actualVolume,setActualVolume]=useState("");
  const [actualDyeGrams,setActualDyeGrams]=useState("");
  const [actualOxidantGrams,setActualOxidantGrams]=useState("");
  const [busy,setBusy]=useState(false);
  const [savedCaseList,setSavedCaseList]=useState<unknown>(null);

  const [pendingEvent,setPendingEvent]=useState<{eventType:"EXPERT_DECISION_RECORDED"|"STRAND_RESULT_RECORDED"|"ACTUAL_OUTCOME_RECORDED"|"CASE_ABORTED";payload:Record<string,unknown>;key:string}|null>(null);
  const range=useMemo(()=>{
    const min=numberOrNull(targetRangeMin),max=numberOrNull(targetRangeMax);
    return min===null||max===null?null:{min,max};
  },[targetRangeMin,targetRangeMax]);
  const updateDiagnosisZone=<K extends keyof CurrentHairDiagnosisZone,>(zone:DiagnosisZoneName,key:K,value:CurrentHairDiagnosisZone[K])=>{
    setDiagnosis(current=>({...current,zones:{...current.zones,[zone]:{...current.zones[zone],[key]:value}}}));
  };
  const updateTargetZone=<K extends keyof TargetObservationZone,>(zone:TargetZoneName,key:K,value:TargetObservationZone[K])=>{
    setObservation(current=>({...current,zones:{...current.zones,[zone]:{...current.zones[zone],[key]:value}}}));
  };
  const makeAppearance=():TargetAppearance|null=>{
    if(!member(TARGET_REFLECTION_FAMILIES,primaryFamily))return null;
    const min=numberOrNull(primaryMin),max=numberOrNull(primaryMax);
    if(min===null||max===null)return null;
    const secondary=secondaryFamily===""?null:member(TARGET_REFLECTION_FAMILIES,secondaryFamily)?secondaryFamily:null;
    const secondaryPercent=numberOrNull(secondaryIntensity);
    if(secondary!==null&&secondaryPercent===null)return null;
    if(!member(TARGET_SHINE_LEVELS,shine))return null;
    try{return createTargetAppearance({primaryReflectionFamily:primaryFamily,
      primaryIntensityPercent:{min,max},secondaryReflectionFamily:secondary,
      secondaryIntensityPercent:secondary===null?null:secondaryPercent,shine});}
    catch{return null;}
  };
  const prefillLegacy=()=>{
    if(!clientDiagnosis||!legacyAvailable)return;
    const now=new Date().toISOString();
    setDiagnosis(prefillCurrentHairDiagnosis(clientDiagnosis,"diag_"+crypto.randomUUID().replace(/-/g,""),now));
    setDiagnosisConfirmed(false);
    setStrandStatus(clientDiagnosis.strandTest==="passed"?"PASSED":
      clientDiagnosis.strandTest==="failed"?"FAILED":
      clientDiagnosis.strandTest==="notDone"?"NOT_DONE":
      clientDiagnosis.strandTest==="notApplicable"?"NOT_APPLICABLE":"UNKNOWN");
  };
  const saveBaseline=async()=>{
    setError("");
    if(baselineLocked||!diagnosisConfirmed||!targetConfirmed||baselineMode===""){
      setError("أكدي التشخيص والهدف واختاري تسجيل Baseline أو تخطيه صراحةً.");return;
    }
    let expertBaseline:Record<string,unknown>;
    if(baselineMode==="SKIPPED"){
      if(!member(["NO_INDEPENDENT_FORMULA","TIME_PRESSURE","TRAINING_CASE","OTHER"] as const,baselineSkipReason)){
        setError("اختاري سبب تخطي Baseline.");return;
      }
      expertBaseline={mode:"SKIPPED",skipReason:baselineSkipReason,...(baselineSkipNote.trim()?{note:baselineSkipNote.trim()}:{})};
    }else{
      if(!member(EXPERT_SHADOW_SERVICE_ROUTES,baselineServiceRoute)||
         !member(["HAS_DEVELOPER","NO_DEVELOPER"] as const,baselineDeveloperMode)){
        setError("حددي مسار الخدمة ووجود المطور أو عدمه صراحةً.");return;
      }
      const components=baselineComponents.filter(item=>item.shadeCode.trim()!==""||item.percentage.trim()!=="")
        .map(item=>({shadeCode:item.shadeCode.trim(),percentage:numberOrNull(item.percentage)}));
      if(components.some(item=>item.shadeCode===""||item.percentage===null)||components.length>4||
         (components.length>0&&components.reduce((sum,item)=>sum+(item.percentage??0),0)!==100)||
         (components.length===0&&(baselineDeveloperMode==="HAS_DEVELOPER"||!["DEFER_SERVICE","UNDECIDED"].includes(baselineServiceRoute)))){
        setError("أدخلي حتى أربعة مكونات مكتملة ومجموعها 100%، أو اتركيها فارغة فقط عند عدم وجود صيغة.");return;
      }
      const volume=baselineDeveloperMode==="NO_DEVELOPER"?null:numberOrNull(baselineDeveloperVolume);
      const confidence=numberOrNull(baselineConfidence),expected=numberOrNull(baselineExpectedLevel);
      if((baselineDeveloperMode==="HAS_DEVELOPER"&&(volume===null||!member([10,20,30,40] as const,volume)))||
         confidence===null||!Number.isInteger(confidence)||confidence<1||confidence>5||
         (baselineExpectedLevel.trim()!==""&&(expected===null||expected<1||expected>10))){
        setError("تحققي من حجم المطور، والمستوى المتوقع، وثقة الخبيرة من 1 إلى 5.");return;
      }
      expertBaseline={mode:"BLIND_RECORDED",serviceRoute:baselineServiceRoute,
        components:components.map(item=>({shadeCode:item.shadeCode,percentage:item.percentage??0})),
        developerVolume:volume,...(expected===null?{}:{expectedLevel:expected}),confidence};
    }
    const payload=pendingBaseline?.payload??{caseKind,expertBaseline};
    const key=pendingBaseline?.key??crypto.randomUUID().replace(/-/g,"");
    setPendingBaseline({payload,key});setBusy(true);
    try{
      const response=await api.createShadowCase(tenantId,payload,key),id=responseCaseId(response);
      if(!id)throw new Error("استجابة Baseline لا تحتوي معرف الحالة.");
      setCaseId(id);setBaselineLocked(true);setPendingBaseline(null);
      setTimeline(await api.getShadowCase(tenantId,id));
      setMetrics(await api.getShadowCaseMetrics(tenantId));
      setSavedCaseList(await api.listShadowCases(tenantId));
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر تسجيل Baseline.");}
    finally{setBusy(false);}
  };
  const build=async()=>{
    setError("");
    if(!baselineLocked||!caseId){setError("سجلي Baseline أو تخطيه قبل بناء Packet.");return;}
    if(packetRevealed)return;
    setBusy(true);
    try{
      let result:ReturnType<typeof assembleSalonShadowWorkflow>;
      let revealPayload:Record<string,unknown>,revealKey:string;
      if(pendingReveal){result=pendingReveal.workflow;revealPayload=pendingReveal.payload;revealKey=pendingReveal.key;}
      else{
        if(!diagnosisConfirmed||!targetConfirmed)throw new Error("أكدي التشخيص وملاحظة الهدف بشكل منفصل قبل بناء Packet.");
        const now=new Date().toISOString();
        const confirmedDiagnosis=createCurrentHairDiagnosis({...diagnosis,createdAt:now,employeeConfirmed:true,confirmedAt:now});
        const appearance=makeAppearance();
        if(!appearance)throw new Error("أكملي عائلة الانعكاس الأساسي وشدته وجودة اللمعان.");
        const confirmedObservation=createTargetObservation({...observation,createdAt:now,targetAppearance:appearance,
          confirmation:{...observation.confirmation,status:"CONFIRMED",confirmedAt:now}});
        const constraints:ExpertDecisionConstraints={allowBleach,allowPermanentColor,strandTestStatus:strandStatus,
          maxProcessingMinutes:numberOrNull(maxMinutes)};
        result=assembleSalonShadowWorkflow({diagnosis:confirmedDiagnosis,targetObservation:confirmedObservation,
          targetAppearance:appearance,targetDepthRange:range,constraints,greyStrategy,catalog,
          availableShadeCodes:catalog.filter(entry=>entry.entryType==="shade").map(entry=>entry.code),
          recommendationId:"recommendation_"+crypto.randomUUID().replace(/-/g,""),
          contextId:"context_"+crypto.randomUUID().replace(/-/g,""),
          rankingId:"ranking_"+crypto.randomUUID().replace(/-/g,""),createdAt:now});
        setDiagnosis(confirmedDiagnosis);setObservation(confirmedObservation);
        if(!result.packet||!result.finalServiceDecision||!result.builderResult||
           result.packet.status==="GATED"||!result.coherent){
          setWorkflow(result);setError(result.blockers.map(pretty).join("، ")||"تعذر إنشاء Packet صالح للمراجعة.");return;
        }
        revealPayload={caseKind,currentHairDiagnosis:confirmedDiagnosis,targetObservation:confirmedObservation,
          chemicalHistorySnapshot:snapshotChemicalHistory(legacyAvailable?clientDiagnosis:null,confirmedDiagnosis),
          expertDecisionContext:result.context,serviceDecision:result.finalServiceDecision,
          serviceDecisionTrace:{initial:result.initialServiceDecision,final:result.finalServiceDecision},
          builderResult:result.builderResult,packet:result.packet};
        revealKey=crypto.randomUUID().replace(/-/g,"");
        setPendingReveal({payload:revealPayload,key:revealKey,workflow:result});
      }
      await api.appendShadowCaseEvent(tenantId,caseId,"PACKET_REVEALED",revealPayload,revealKey);
      setPendingReveal(null);setWorkflow(result);setPacketRevealed(true);
      setTimeline(await api.getShadowCase(tenantId,caseId));
      setMetrics(await api.getShadowCaseMetrics(tenantId));
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر كشف Packet بعد تسجيل Baseline.");}
    finally{setBusy(false);}
  };
  const append=async(eventType:"EXPERT_DECISION_RECORDED"|"STRAND_RESULT_RECORDED"|"ACTUAL_OUTCOME_RECORDED"|"CASE_ABORTED",payload:Record<string,unknown>)=>{
    if(!caseId)return;
    if(pendingEvent!==null&&pendingEvent.eventType!==eventType){setError("أكملي إعادة إرسال الحدث السابق بالمفتاح نفسه أولاً.");return;}
    const pending=pendingEvent??{eventType,payload,key:crypto.randomUUID().replace(/-/g,"")};
    setPendingEvent(pending);
    setBusy(true);setError("");
    try{
      await api.appendShadowCaseEvent(tenantId,caseId,eventType,pending.payload,pending.key);
      setPendingEvent(null);setReplacementId("");
      setTimeline(await api.getShadowCase(tenantId,caseId));
      setMetrics(await api.getShadowCaseMetrics(tenantId));
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر تسجيل الحدث.");}
    finally{setBusy(false);}
  };
  const refresh=async()=>{
    setBusy(true);
    try{setSavedCaseList(await api.listShadowCases(tenantId));setMetrics(await api.getShadowCaseMetrics(tenantId));}
    catch(cause){setError(cause instanceof Error?cause.message:"تعذر تحديث السجل.");}
    finally{setBusy(false);}
  };
  const packet=workflow?.packet??null;
  const isGated=packet?.status==="GATED";
  const updateHistory=(value:(typeof CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES)[number][])=>{
    const normalized:(typeof CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES)[number][]=
      value.includes("NONE")?["NONE"]:value.filter(item=>item!=="NONE");
    setDiagnosis(current=>({...current,global:{...current.global,previousChemicalServices:normalized}}));
  };
  return <section className="consultation-page" dir="rtl">
    <div className="consultation-intro">
      <span className="eyebrow">V0.8.1 · سجل حالة الخبيرة</span>
      <h2>حالة ظل مستقلة — من التشخيص إلى النتيجة.</h2>
      <p>لا اسم زبونة أو هاتف أو صورة. كل منطقة تُقيّم مستقلة، وكل تعديل يبقى محصوراً بالمنطقة المختارة.</p>
      <div className="assessment-boundary">مراجعة ظل فقط · لا اعتماد خلطة · لا تنفيذ كيميائي · غرامات الأكسجين غير مؤكدة.</div>
    </div>
    <section className="diagnosis-card">
      <h3>01 · تشخيص المناطق الأربع</h3>
      {legacyAvailable&&<button type="button" className="secondary-button" onClick={prefillLegacy}>تعبئة أولية من تشخيص سابق — راجعي كل قيمة</button>}
      {legacyAvailable&&clientDiagnosis.targetSwatchId&&<p>مرجع الهدف القديم للتلميح فقط: {clientDiagnosis.targetSwatchId}. يجب إدخال TargetObservation والعمق والانعكاسات مستقلاً.</p>}
      {legacyAvailable&&clientDiagnosis.chemicalHistory.entries.length>0&&<details><summary>السجل الكيميائي الأصلي للمراجعة ({clientDiagnosis.chemicalHistory.entries.length})</summary><ul>{clientDiagnosis.chemicalHistory.entries.map((entry,index)=><li key={index}>{entry.treatment} · {entry.occurredAt??"التاريخ غير معروف"}</li>)}</ul></details>}
      <button type="button" className="secondary-button" onClick={()=>setDiagnosis(current=>({...current,
        zones:{...current.zones,mid:{...current.zones.root},ends:{...current.zones.root}}}))}>نسخ الجذور إلى منتصف الشعر والأطراف فقط</button>
      <button type="button" className="secondary-button" onClick={()=>setDiagnosis(current=>({...current,
        zones:{...current.zones,faceFrame:{...current.zones.root}}}))}>نسخ الجذور إلى محيط الوجه (تأكيد صريح)</button>
      {DIAGNOSIS_ZONES.map(zone=><fieldset key={zone} className="diagnosis-fields">
        <legend>{LABELS[zone]}</legend>
        <label>المستوى الحالي<input type="number" min="1" max="10" step="0.1" value={diagnosis.zones[zone].currentLevel??""} onChange={e=>updateDiagnosisZone(zone,"currentLevel",numberOrNull(e.target.value))}/></label>
        <label>المستوى الطبيعي<input type="number" min="1" max="10" step="0.1" value={diagnosis.zones[zone].naturalLevel??""} onChange={e=>updateDiagnosisZone(zone,"naturalLevel",numberOrNull(e.target.value))}/></label>
        <label>نسبة الشيب %<input type="number" min="0" max="100" value={diagnosis.zones[zone].greyPercent??""} onChange={e=>updateDiagnosisZone(zone,"greyPercent",numberOrNull(e.target.value))}/></label>
        <label>لون موجود<select value={diagnosis.zones[zone].existingColor} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS,selected))updateDiagnosisZone(zone,"existingColor",selected);}}>{CURRENT_HAIR_DIAGNOSIS_EXISTING_COLORS.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>المسامية<select value={diagnosis.zones[zone].porosity} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_POROSITY,selected))updateDiagnosisZone(zone,"porosity",selected);}}>{CURRENT_HAIR_DIAGNOSIS_POROSITY.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>المرونة<select value={diagnosis.zones[zone].elasticity} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_ELASTICITY,selected))updateDiagnosisZone(zone,"elasticity",selected);}}>{CURRENT_HAIR_DIAGNOSIS_ELASTICITY.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>التلف<select value={diagnosis.zones[zone].damage} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_DAMAGE,selected))updateDiagnosisZone(zone,"damage",selected);}}>{CURRENT_HAIR_DIAGNOSIS_DAMAGE.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>التخطط<select value={diagnosis.zones[zone].banding} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_BANDING,selected))updateDiagnosisZone(zone,"banding",selected);}}>{CURRENT_HAIR_DIAGNOSIS_BANDING.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>مقاومة الشيب<select value={diagnosis.zones[zone].resistantGrey} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY,selected))updateDiagnosisZone(zone,"resistantGrey",selected);}}>{CURRENT_HAIR_DIAGNOSIS_RESISTANT_GREY.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>الثقة 0–1<input type="number" min="0" max="1" step="0.05" value={diagnosis.zones[zone].confidence} onChange={e=>updateDiagnosisZone(zone,"confidence",Number(e.target.value))}/></label>
      </fieldset>)}
      <div className="diagnosis-fields">
        <label>طول الشعر<select value={diagnosis.global.hairLength} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_LENGTH,selected))setDiagnosis(d=>({...d,global:{...d.global,hairLength:selected}}));}}>{CURRENT_HAIR_DIAGNOSIS_LENGTH.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>سماكة الشعرة<select value={diagnosis.global.strandThickness} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_THICKNESS,selected))setDiagnosis(d=>({...d,global:{...d.global,strandThickness:selected}}));}}>{CURRENT_HAIR_DIAGNOSIS_THICKNESS.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>الكثافة<select value={diagnosis.global.density} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_DENSITY,selected))setDiagnosis(d=>({...d,global:{...d.global,density:selected}}));}}>{CURRENT_HAIR_DIAGNOSIS_DENSITY.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>حساسية الفروة<select value={diagnosis.global.scalpSensitivity} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY,selected))setDiagnosis(d=>({...d,global:{...d.global,scalpSensitivity:selected}}));}}>{CURRENT_HAIR_DIAGNOSIS_SCALP_SENSITIVITY.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>أسابيع منذ آخر خدمة كيميائية<input type="number" min="0" max="520" value={diagnosis.global.lastChemicalServiceWeeksAgo??""} onChange={e=>setDiagnosis(d=>({...d,global:{...d.global,lastChemicalServiceWeeksAgo:numberOrNull(e.target.value)}}))}/></label>
      </div>
      <label>التاريخ الكيميائي الكامل — اختاري كل ما ينطبق
        <select multiple value={[...diagnosis.global.previousChemicalServices]} onChange={e=>updateHistory(Array.from(e.currentTarget.selectedOptions,option=>option.value).filter((v):v is (typeof CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES)[number]=>member(CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES,v)))}>{CURRENT_HAIR_DIAGNOSIS_CHEMICAL_SERVICES.map(v=><option key={v}>{v}</option>)}</select>
      </label>
      <label><input type="checkbox" checked={diagnosisConfirmed} onChange={e=>setDiagnosisConfirmed(e.target.checked)}/> أؤكد تشخيص المناطق الأربع والتاريخ الكيميائي كما أُدخل.</label>
      <label>اختبار الحساسية<select value={diagnosis.global.allergyTestStatus} onChange={e=>{const selected=e.target.value;if(member(CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS,selected))setDiagnosis(d=>({...d,global:{...d.global,allergyTestStatus:selected}}));}}>{CURRENT_HAIR_DIAGNOSIS_ALLERGY_TEST_STATUS.map(v=><option key={v}>{v}</option>)}</select></label>
    </section>
    <section className="diagnosis-card">
      <h3>02 · ملاحظة الهدف عبر النموذج الحالي</h3>
      <label>مصدر الهدف<select value={observation.targetSource} onChange={e=>{const selected=e.target.value;if(member(TARGET_SOURCES,selected))setObservation(o=>({...o,targetSource:selected}));}}>{TARGET_SOURCES.map(v=><option key={v}>{v}</option>)}</select></label>
      {observation.targetSource==="REFERENCE_LOOK"&&<label>معرّف المرجع<input value={observation.targetReferenceId??""} onChange={e=>setObservation(o=>({...o,targetReferenceId:e.target.value||null}))}/></label>}
      <p>جودة الملاحظة تعني وضوح الصورة والإضاءة وتوازن الأبيض والحدة والتغطية؛ لا تُستنتج منها درجة الهدف.</p>
      <div className="diagnosis-fields">
        {TARGET_ZONES.map(zone=><fieldset key={zone}>
          <legend>{LABELS[zone]}</legend>
          <label>مستوى الهدف<input type="number" min="1" max="10" step="0.1" value={observation.zones[zone].level??""} onChange={e=>updateTargetZone(zone,"level",numberOrNull(e.target.value))}/></label>
          <label>الانعكاسات (أرقام مفصولة بفواصل)<input value={observation.zones[zone].reflections.join(",")} onChange={e=>updateTargetZone(zone,"reflections",e.target.value.split(",").map(x=>Number(x.trim())).filter(x=>Number.isInteger(x)&&x>=0&&x<=9))}/></label>
          <label>الدفء<select value={observation.zones[zone].warmth} onChange={e=>{const selected=e.target.value;if(member(WARMTH,selected))updateTargetZone(zone,"warmth",selected);}}>{WARMTH.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>التشبع<select value={observation.zones[zone].saturation} onChange={e=>{const selected=e.target.value;if(member(GRADES,selected))updateTargetZone(zone,"saturation",selected);}}>{GRADES.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>التباين<select value={observation.zones[zone].contrast} onChange={e=>{const selected=e.target.value;if(member(GRADES,selected))updateTargetZone(zone,"contrast",selected);}}>{GRADES.map(v=><option key={v}>{v}</option>)}</select></label>
          <label>الثقة 0–1<input type="number" min="0" max="1" step="0.05" value={observation.zones[zone].confidence} onChange={e=>updateTargetZone(zone,"confidence",Number(e.target.value))}/></label>
        </fieldset>)}
        <label>الإضاءة<select value={observation.imageQuality.lighting} onChange={e=>{const selected=e.target.value;if(member(LIGHTING,selected))setObservation(o=>({...o,imageQuality:{...o.imageQuality,lighting:selected}}));}}>{LIGHTING.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>توازن الأبيض<select value={observation.imageQuality.whiteBalance} onChange={e=>{const selected=e.target.value;if(member(WHITE_BALANCE,selected))setObservation(o=>({...o,imageQuality:{...o.imageQuality,whiteBalance:selected}}));}}>{WHITE_BALANCE.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>حدة الصورة<select value={observation.imageQuality.sharpness} onChange={e=>{const selected=e.target.value;if(member(SHARPNESS,selected))setObservation(o=>({...o,imageQuality:{...o.imageQuality,sharpness:selected}}));}}>{SHARPNESS.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>تغطية الشعر %<input type="number" min="0" max="100" value={observation.imageQuality.hairCoveragePercent} onChange={e=>setObservation(o=>({...o,imageQuality:{...o.imageQuality,hairCoveragePercent:Number(e.target.value)}}))}/></label>
        <label>الحجب %<input type="number" min="0" max="100" value={observation.imageQuality.occlusionPercent} onChange={e=>setObservation(o=>({...o,imageQuality:{...o.imageQuality,occlusionPercent:Number(e.target.value)}}))}/></label>
        <label>ثقة التقسيم 0–1<input type="number" min="0" max="1" step="0.05" value={observation.imageQuality.segmentationConfidence??""} onChange={e=>setObservation(o=>({...o,imageQuality:{...o.imageQuality,segmentationConfidence:numberOrNull(e.target.value)}}))}/></label>
        <label>تقنية التوزيع<select value={observation.pattern.technique} onChange={e=>{const selected=e.target.value;if(member(TARGET_TECHNIQUES,selected))setObservation(o=>({...o,pattern:{...o.pattern,technique:selected}}));}}>{TARGET_TECHNIQUES.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>موضع النمط<select value={observation.pattern.placement} onChange={e=>{const selected=e.target.value;if(member(PLACEMENT,selected))setObservation(o=>({...o,pattern:{...o.pattern,placement:selected}}));}}>{PLACEMENT.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>انتقال اللون<select value={observation.pattern.transition} onChange={e=>{const selected=e.target.value;if(member(TRANSITION,selected))setObservation(o=>({...o,pattern:{...o.pattern,transition:selected}}));}}>{TRANSITION.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>ثقة النمط 0–1<input type="number" min="0" max="1" step="0.05" value={observation.pattern.patternConfidence} onChange={e=>setObservation(o=>({...o,pattern:{...o.pattern,patternConfidence:Number(e.target.value)}}))}/></label>
      </div>
      <label><input type="checkbox" checked={targetConfirmed} onChange={e=>setTargetConfirmed(e.target.checked)}/> أؤكد مصدر الهدف ودرجته وانعكاساته وجودة الملاحظة.</label>
      <div className="diagnosis-fields">
        <label>نطاق عمق الهدف — الحد الأدنى<input type="number" min="1" max="10" step="0.1" value={targetRangeMin} onChange={e=>setTargetRangeMin(e.target.value)}/></label>
        <label>نطاق عمق الهدف — الحد الأعلى<input type="number" min="1" max="10" step="0.1" value={targetRangeMax} onChange={e=>setTargetRangeMax(e.target.value)}/></label>
        <label>الانعكاس الأساسي<select value={primaryFamily} onChange={e=>setPrimaryFamily(e.target.value)}><option value="">اختاري العائلة</option>{TARGET_REFLECTION_FAMILIES.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>شدة الانعكاس الأساسي — من %<input type="number" min="0" max="100" value={primaryMin} onChange={e=>setPrimaryMin(e.target.value)}/></label>
        <label>شدة الانعكاس الأساسي — إلى %<input type="number" min="0" max="100" value={primaryMax} onChange={e=>setPrimaryMax(e.target.value)}/></label>
        <label>الانعكاس الثانوي<select value={secondaryFamily} onChange={e=>setSecondaryFamily(e.target.value)}><option value="">لا يوجد</option>{TARGET_REFLECTION_FAMILIES.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>شدة الانعكاس الثانوي %<input type="number" min="0" max="100" value={secondaryIntensity} onChange={e=>setSecondaryIntensity(e.target.value)}/></label>
        <label>اللمعان<select value={shine} onChange={e=>setShine(e.target.value)}>{TARGET_SHINE_LEVELS.map(v=><option key={v}>{v}</option>)}</select></label>
      </div>
    </section>
    <section className="diagnosis-card">
      <h3>03 · Baseline الخبيرة — قبل كشف أي Packet</h3>
      <p>لن يظهر أي مرشح أو ترتيب أو درجة قبل تسجيل هذا النموذج أو تخطيه صراحةً. بعد التسجيل تُقفل الحقول في هذه الجلسة.</p>
      <label>حالة Baseline<select value={baselineMode} disabled={baselineLocked} onChange={e=>setBaselineMode(e.target.value)}>
        <option value="">اختاري صراحةً</option><option value="BLIND_RECORDED">تسجيل صيغة مستقلة</option><option value="SKIPPED">تخطي Baseline</option></select></label>
      {baselineMode==="BLIND_RECORDED"&&<>
        <label>مسار الخدمة<select value={baselineServiceRoute} disabled={baselineLocked} onChange={e=>setBaselineServiceRoute(e.target.value)}>
          <option value="">اختاري المسار</option>{EXPERT_SHADOW_SERVICE_ROUTES.map(route=><option key={route} value={route}>{pretty(route)}</option>)}</select></label>
        <label>هل تستخدم الخدمة مطوراً؟<select value={baselineDeveloperMode} disabled={baselineLocked} onChange={e=>setBaselineDeveloperMode(e.target.value)}>
          <option value="">اختاري صراحةً</option><option value="HAS_DEVELOPER">نعم</option><option value="NO_DEVELOPER">لا يوجد مطور لهذه الخدمة</option></select></label>
        {baselineDeveloperMode==="HAS_DEVELOPER"&&<label>حجم المطور Vol<select value={baselineDeveloperVolume} disabled={baselineLocked} onChange={e=>setBaselineDeveloperVolume(e.target.value)}>
          <option value="">اختاري الحجم</option>{[10,20,30,40].map(v=><option key={v} value={v}>{v} Vol</option>)}</select></label>}
        <div className="diagnosis-fields">{baselineComponents.map((item,index)=><fieldset key={index}>
          <legend>مكوّن {index+1}</legend>
          <label>Shade Code<input value={item.shadeCode} disabled={baselineLocked} onChange={e=>setBaselineComponents(current=>current.map((part,i)=>i===index?{...part,shadeCode:e.target.value}:part))}/></label>
          <label>النسبة %<input type="number" min="5" max="100" step="5" value={item.percentage} disabled={baselineLocked} onChange={e=>setBaselineComponents(current=>current.map((part,i)=>i===index?{...part,percentage:e.target.value}:part))}/></label>
        </fieldset>)}</div>
        <label>المستوى المتوقع — اختياري<input type="number" min="1" max="10" step="0.1" value={baselineExpectedLevel} disabled={baselineLocked} onChange={e=>setBaselineExpectedLevel(e.target.value)}/></label>
        <label>ثقة الخبيرة 1–5<input type="number" min="1" max="5" step="1" value={baselineConfidence} disabled={baselineLocked} onChange={e=>setBaselineConfidence(e.target.value)}/></label>
      </>}
      {baselineMode==="SKIPPED"&&<>
        <label>سبب التخطي<select value={baselineSkipReason} disabled={baselineLocked} onChange={e=>setBaselineSkipReason(e.target.value)}>
          <option value="">اختاري السبب</option><option value="NO_INDEPENDENT_FORMULA">لا توجد صيغة مستقلة</option><option value="TIME_PRESSURE">ضيق الوقت</option><option value="TRAINING_CASE">حالة تدريب</option><option value="OTHER">سبب آخر</option></select></label>
        <label>ملاحظة — اختيارية<textarea value={baselineSkipNote} disabled={baselineLocked} onChange={e=>setBaselineSkipNote(e.target.value)}/></label>
      </>}
      <button type="button" className="primary-button" disabled={busy||baselineLocked||baselineMode===""} onClick={()=>void saveBaseline()}>تسجيل Baseline وقفل التعديل</button>
      {baselineLocked&&<p>تم تسجيل Baseline. أصبحت حقوله مقفلة؛ كشف Packet يتم بحدث مستقل.</p>}
    </section>
    <section className="diagnosis-card">
      <h3>04 · قيود قرار الخدمة</h3>
      <div className="diagnosis-fields">
        <label>السماح بالتفتيح<select value={allowBleach} onChange={e=>{const selected=e.target.value;if(member(PERMISSIONS,selected))setAllowBleach(selected);}}>{PERMISSIONS.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>السماح بالصبغة الدائمة<select value={allowPermanentColor} onChange={e=>{const selected=e.target.value;if(member(PERMISSIONS,selected))setAllowPermanentColor(selected);}}>{PERMISSIONS.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>حالة اختبار الخصلة<select value={strandStatus} onChange={e=>{const selected=e.target.value;if(member(STRAND,selected))setStrandStatus(selected);}}>{STRAND.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>أقصى وقت معالجة بالدقائق<input type="number" min="15" max="480" step="1" value={maxMinutes} onChange={e=>setMaxMinutes(e.target.value)}/></label>
        <label>استراتيجية الشيب<select value={greyStrategy} onChange={e=>{const selected=e.target.value;if(member(GREY_STRATEGIES,selected))setGreyStrategy(selected);}}>{GREY_STRATEGIES.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>نوع الحالة<select value={caseKind} onChange={e=>setCaseKind(e.target.value==="TEST_FIXTURE"?"TEST_FIXTURE":"REAL_SALON")}><option value="REAL_SALON">حالة صالون حقيقية</option><option value="TEST_FIXTURE">حالة اختبار</option></select></label>
      </div>
      <button type="button" className="primary-button" disabled={busy||!baselineLocked||packetRevealed} onClick={()=>void build()}>بناء وكشف Packet بعد Baseline</button>
      {error&&<p role="alert" className="assessment-boundary">{error}</p>}
      {workflow?.initialServiceDecision&&<p>القرار الأولي: {pretty(workflow.initialServiceDecision.serviceRoute)} · {pretty(workflow.initialServiceDecision.zoneStrategy)} · {pretty(workflow.initialServiceDecision.sessionPlan)}</p>}
      {workflow?.builderResult?.status==="GATED"&&<div className="assessment-boundary">الحظر: {workflow.builderResult.warnings.map(code=>pretty(code)+" ("+code+")").join("، ")}. أدخلي نطاق عمق صحيحاً قبل المتابعة.</div>}
      {workflow?.blockers.length&&<p>الموانع: {workflow.blockers.map(pretty).join("، ")}</p>}
    </section>
    {packetRevealed&&packet&&<section className="diagnosis-card">
      <h3>05 · Packet الخبيرة</h3>
      <p>الحالة: {pretty(packet.status)} · المسار: {pretty(workflow?.finalServiceDecision?.serviceRoute)} · الاستراتيجية: {pretty(workflow?.finalServiceDecision?.zoneStrategy)} · الجلسة: {pretty(workflow?.finalServiceDecision?.sessionPlan)}</p>
      <p>مراجعة ظل فقط — الصيغة غير معتمدة، والغرامات غير مؤكدة، والتنفيذ مغلق.</p>
      <p>تحذيرات: {packet.aggregatedWarnings.map(code=>pretty(code)+" ("+code+")").join("، ")||"لا توجد"}</p>
      {[packet.topCandidate,...packet.alternatives].filter(candidate=>candidate!==null).map(candidate=>{
        const builderCandidate=workflow?.builderResult?.candidates.find(item=>item.candidateId===candidate.candidateId);
        return <article key={candidate.candidateId}>
          <h4>#{candidate.rank} · {candidate.candidateId}</h4>
          <ul>{candidate.components.map(component=><li key={component.shadeCode}>{component.shadeCode} · {component.percentage}% · الدور: {builderCandidate?.components.find(item=>item.shadeCode===component.shadeCode)?.role??"غير متاح"}</li>)}</ul>
          <p>المستوى الاسمي: {candidate.predictedLevel} · Blend Score: {candidate.blendScore} · Joint Score: {candidate.jointScore} · Developer Score: {candidate.developerScore} · الأكسجين: {candidate.volume} Vol</p>
          <p>حصة الطبيعي: {candidate.naturalShare} · فرق الرفع: {candidate.liftDelta??"غير متاح"} · هشاشة الشعر: {candidate.fragileHair?"نعم":"لا"}</p>
          <p>تنبيهات المطور: {candidate.developerWarnings.map(pretty).join("، ")||"لا توجد"}</p>
          <p>Proxy الانعكاسات: {builderCandidate?.proxyReflections.map(item=>item.digit+":"+item.sharePercent+"%").join("، ")??"غير متاح"}</p>
        </article>;
      })}
      {!workflow?.coherent&&<p role="alert" className="assessment-boundary">تغيّر قرار الخدمة النهائي عن القرار الأولي؛ الحفظ متوقف للمراجعة.</p>}

    </section>}
    {caseId&&packetRevealed&&<section className="diagnosis-card">
      <h3>05 · متابعة الحالة المحفوظة</h3><p>معرّف الحالة: <code>{caseId}</code></p>
      <label>معرّف الحدث الذي يصححه (اختياري)<input value={replacementId} onChange={e=>setReplacementId(e.target.value)}/></label>
      <label>قرار الخبيرة<select value={decision} onChange={e=>setDecision(e.target.value)}>
        <option value="">اختاري القرار صراحةً</option><option value="ACCEPTED">قبول</option><option value="MODIFIED">تعديل</option><option value="REJECTED">رفض</option></select></label>
      {decision!==""&&decision!=="ACCEPTED"&&<>
        <label>سبب القرار<select value={decisionReasonCode} onChange={e=>setDecisionReasonCode(e.target.value)}>
          <option value="">اختاري السبب</option><option value="FORMULA_CHANGED">الصيغة مختلفة</option><option value="TARGET_MISMATCH">الهدف غير مطابق</option><option value="SAFETY_CONCERN">اعتبار سلامة</option><option value="SERVICE_MISMATCH">مسار الخدمة غير مناسب</option><option value="OTHER">سبب آخر</option></select></label>
        <label>تفصيل السبب — اختياري<textarea value={decisionReasonNote} onChange={e=>setDecisionReasonNote(e.target.value)}/></label>
      </>}
      {decision==="MODIFIED"&&<label>الصيغة المعدلة بصيغة JSON (مكونات shadeCode وpercentage)<textarea value={modifiedComponentsText} onChange={e=>setModifiedComponentsText(e.target.value)}/></label>}
      <button type="button" disabled={busy||decision===""||(decision!=="ACCEPTED"&&decisionReasonCode==="")} onClick={()=>{
        let modifiedComponents:unknown;
        if(decision==="MODIFIED"){try{modifiedComponents=JSON.parse(modifiedComponentsText);}catch{setError("صيغة JSON المعدلة غير صالحة.");return;}}
        void append("EXPERT_DECISION_RECORDED",{decision:{outcome:decision,reviewedAt:new Date().toISOString(),
          ...(decision==="ACCEPTED"?{}:{reasonCode:decisionReasonCode,...(decisionReasonNote.trim()?{reasonNote:decisionReasonNote.trim()}:{})}),
          ...(decision==="MODIFIED"?{modifiedComponents}:{})},...(replacementId.trim()?{replacesEventId:replacementId.trim()}:{})});
      }}>تسجيل قرار الخبيرة</button>
      <label>نتيجة الخصلة<select value={strandResult} onChange={e=>setStrandResult(e.target.value)}><option value="">اختاري النتيجة صراحةً</option><option>PASS</option><option>FAIL</option><option>INCONCLUSIVE</option><option>NOT_APPLICABLE</option><option>UNKNOWN</option><option>NOT_DONE</option></select></label>
      <label>ملاحظات الخصلة<textarea value={strandNotes} onChange={e=>setStrandNotes(e.target.value)}/></label>
      <button type="button" disabled={busy||strandResult===""} onClick={()=>append("STRAND_RESULT_RECORDED",{result:strandResult,notes:strandNotes,testedAt:["NOT_DONE","NOT_APPLICABLE","UNKNOWN"].includes(strandResult)?null:new Date().toISOString(),...(replacementId.trim()?{replacesEventId:replacementId.trim()}:{})})}>تسجيل نتيجة الخصلة</button>
      <h4>النتيجة الفعلية</h4>
      <div className="diagnosis-fields">
        <label>المستوى الفعلي<input type="number" min="1" max="10" step="0.1" value={actualLevel} onChange={e=>setActualLevel(e.target.value)}/></label>
        <label>الانعكاسات الفعلية<input value={actualReflections} onChange={e=>setActualReflections(e.target.value)}/></label>
        <label>وقت المعالجة الفعلي<input type="number" min="1" max="180" value={actualMinutes} onChange={e=>setActualMinutes(e.target.value)}/></label>
        <label>الأكسجين الفعلي Vol<input type="number" min="10" max="40" step="10" value={actualVolume} onChange={e=>setActualVolume(e.target.value)}/></label>
        <label>غرامات الصبغة الفعلية<input type="number" min="0.1" max="1000" step="0.1" value={actualDyeGrams} onChange={e=>setActualDyeGrams(e.target.value)}/></label>
        <label>غرامات الأكسجين الفعلية<input type="number" min="0.1" max="2000" step="0.1" value={actualOxidantGrams} onChange={e=>setActualOxidantGrams(e.target.value)}/></label>
      </div>
      <button type="button" disabled={busy||numberOrNull(actualLevel)===null||numberOrNull(actualMinutes)===null||numberOrNull(actualVolume)===null||numberOrNull(actualDyeGrams)===null||numberOrNull(actualOxidantGrams)===null} onClick={()=>{
        const reflections=actualReflections.split(",").map(x=>Number(x.trim()));
        if(!reflections.every(x=>Number.isInteger(x)&&x>=0&&x<=9)){setError("قائمة الانعكاسات غير صالحة.");return;}
        void append("ACTUAL_OUTCOME_RECORDED",{actualLevel:numberOrNull(actualLevel),
          actualReflections:reflections,processingMinutes:numberOrNull(actualMinutes),
          actualOxidantVolume:numberOrNull(actualVolume),actualDyeGrams:numberOrNull(actualDyeGrams),
          actualOxidantGrams:numberOrNull(actualOxidantGrams),...(replacementId.trim()?{replacesEventId:replacementId.trim()}:{})});
      }}>تسجيل النتيجة الفعلية وقياس الخطأ</button>
      <button type="button" disabled={busy} onClick={()=>append("CASE_ABORTED",{reason:"EMPLOYEE_ABORTED_CASE"})}>إلغاء الحالة</button>
      <button type="button" disabled={busy} onClick={refresh}>تحديث الخط الزمني والمؤشرات</button>
      {timeline&&<pre>{JSON.stringify(timeline,null,2)}</pre>}
      {metrics&&<pre>{JSON.stringify(metrics,null,2)}</pre>}
      {savedCaseList!==null&&<pre>{JSON.stringify(savedCaseList,null,2)}</pre>}
    </section>}
  </section>;
}
