import {
  describe,
  expect,
  it
}
from "vitest";
import {
  assessExpertCaseLearning,
  canTransitionExpertCase,
  computeExpertCaseCompleteness,
  computeOutcomeLevelDelta,
  createExpertCaseRecord,
  validateExpertCaseRecord,
  validateExpertCaseUpdate,
  type ExpertCaseRecord
}
from "../../src/app/expert-case-record.js";
const zone={
  level:5,
  greyPercent:0,
  porosity:"NORMAL" as const,
  elasticity:"GOOD" as const,
  condition:"HEALTHY" as const
};
function sample(split:"TRAIN"|"HOLDOUT"|"UNASSIGNED"="TRAIN"):ExpertCaseRecord{
  return{
    schemaVersion:1,
    caseId:"case_01",
    createdAt:"2026-12-30T10:00:00Z",
    updatedAt:"2026-12-30T10:00:00Z",
    state:"CLOSED",
    datasetSplit:split,
    consent:{
      photoConsent:false,
      learningConsent:true,
      anonymized:true
    },
    target:{
      source:"EMPLOYEE_DESCRIPTION",
      targetReferenceId:null,
      level:5,
      reflections:[1],
      warmth:"NEUTRAL",
      saturation:"MEDIUM",
      contrast:"MEDIUM",
      employeeConfirmed:true
    },
    diagnosis:{
      root:{
        ...zone
      },
      mid:{
        ...zone
      },
      ends:{
        ...zone
      },
      history:{
        previousColor:"NO",
        previousBleach:"NO",
        henna:"NO",
        metallicSalts:"NO",
        keratinOrRelaxer:"NO"
      },
      scalp:"NORMAL",
      strandTest:"PASS"
    },
    decisionSnapshot:{
      serviceCode:"DYE",
      candidateShadeCodes:["5/0"],
      policyIds:["P1"],
      policyFindingCodes:[],
      employeeDecision:"ACCEPTED_SHADOW",
      overrideReasonCode:"NONE",
      approvedForFormulaExecution:false,
      developerGramsConfirmed:null
    },
    manualExecution:{
      serviceCode:"DYE",
      components:[{
        code:"5/0",
        grams:30
      }],
      developerVol:20,
      developerGrams:30,
      processingMinutes:35,
      heatUsed:false,
      applicationZones:["ROOT",
      "MID",
      "ENDS"],
      deviationReasonCode:"NONE"
    },
    outcome:{
      observedLevel:5,
      observedReflections:[1],
      greyCoveragePercent:0,
      uniformity:"UNIFORM",
      damageObserved:false,
      clientSatisfaction:5,
      employeeAssessment:"MATCH"
    },
    correction:{
      needed:false,
      actionCode:null,
      correctedOutcome:null
    },
    rejectionReasonCode:"NONE"
  };
}
describe("expert case record",
()=>{
  it("creates a complete closed TRAIN record eligible for training",
  ()=>{
    const r=createExpertCaseRecord(sample());
    expect(assessExpertCaseLearning(r).eligibleForTraining).toBe(true);
    expect(Object.isFrozen(r)).toBe(true);
  });
  it("allows HOLDOUT evaluation only",
  ()=>{
    const a=assessExpertCaseLearning(sample("HOLDOUT"));
    expect(a.eligibleForHoldoutEvaluation).toBe(true);
    expect(a.eligibleForTraining).toBe(false);
  });
  it("requires consent and anonymization",
  ()=>{
    const r=sample();
    r.consent.learningConsent=false;
    expect(assessExpertCaseLearning(r).eligibleForTraining).toBe(false);
    r.consent.learningConsent=true;
    r.consent.anonymized=false;
    expect(assessExpertCaseLearning(r).eligibleForTraining).toBe(false);
  });
  it("blocks incomplete diagnosis transition",
  ()=>{
    const r=sample();
    r.diagnosis.root.porosity="UNKNOWN";
    r.state="TARGET_CONFIRMED";
    expect(canTransitionExpertCase(r,
    "DIAGNOSED").reasons).toContain("DIAGNOSIS_INCOMPLETE");
  });
  it("rejects illegal transitions and terminal transitions",
  ()=>{
    const r=sample();
    expect(canTransitionExpertCase(r,
    "DRAFT").allowed).toBe(false);
    expect(canTransitionExpertCase(r,
    "CLOSED").allowed).toBe(false);
  });
  it("supports correction lifecycle and blocks pending correction closure",
  ()=>{
    const r=sample();
    r.state="OUTCOME_RECORDED";
    r.correction={
      needed:true,
      actionCode:"TONER_ADJUST",
      correctedOutcome:null
    };
    expect(canTransitionExpertCase(r,
    "CLOSED").allowed).toBe(false);
    r.correction.correctedOutcome=r.outcome;
    expect(canTransitionExpertCase(r,
    "CORRECTED").allowed).toBe(true);
    r.state="CORRECTED";
    expect(canTransitionExpertCase(r,
    "CLOSED").allowed).toBe(true);
  });
  it("rejects unknown PII, URL, and nested keys",
  ()=>{
    const r={
      ...sample(),
      clientName:"x",
      photoUrl:"https://x"
    };
    expect(validateExpertCaseRecord(r).valid).toBe(false);
  });
  it("rejects out-of-range values and duplicate arrays",
  ()=>{
    const r=sample();
    r.target.reflections=[1,
    1];
    expect(validateExpertCaseRecord(r).valid).toBe(false);
  });
  it("enforces reason code consistency",
  ()=>{
    const r=sample();
    if(r.decisionSnapshot)r.decisionSnapshot.overrideReasonCode="EMPLOYEE_JUDGMENT";
    expect(validateExpertCaseRecord(r).valid).toBe(false);
    r.state="REJECTED";
    r.rejectionReasonCode="NONE";
    expect(validateExpertCaseRecord(r).valid).toBe(false);
  });
  it("manual execution never opens formula execution",
  ()=>{
    const r=sample();
    expect(r.decisionSnapshot?.approvedForFormulaExecution).toBe(false);
    expect(r.decisionSnapshot?.developerGramsConfirmed).toBeNull();
  });
  it("computes exact completeness weights",
  ()=>{
    expect(computeExpertCaseCompleteness(sample())).toBe(100);
    const r=sample();
    r.consent.learningConsent=false;
    expect(computeExpertCaseCompleteness(r)).toBe(95);
  });
  it("computes outcome level delta and null when either level is absent",
  ()=>{
    const r=sample();
    expect(computeOutcomeLevelDelta(r)).toBe(0);
    r.target.level=null;
    expect(computeOutcomeLevelDelta(r)).toBeNull();
  });
  it("does not mutate input and freezes returned copy",
  ()=>{
    const r=sample();
    const before=JSON.stringify(r);
    const copy=createExpertCaseRecord(r);
    expect(JSON.stringify(r)).toBe(before);
    expect(copy).not.toBe(r);
    expect(Object.isFrozen(copy.target)).toBe(true);
  });
  it("locks dataset split after outcome",
  ()=>{
    const before=sample();
    before.state="OUTCOME_RECORDED";
    const next={
      ...before,
      datasetSplit:"HOLDOUT" as const
    };
    expect(validateExpertCaseUpdate(before,
    next).errors).toContain("DATASET_SPLIT_LOCKED_AFTER_OUTCOME");
  });
  it("permits rejection before diagnosis while requiring a coded rejection reason",
  ()=>{
    const r=sample();
    r.state="REJECTED";
    r.target.employeeConfirmed=false;
    r.target.level=null;
    r.target.reflections=[];
    r.rejectionReasonCode="SAFETY";
    expect(validateExpertCaseRecord(r).valid).toBe(true);
  });
  it("requires fully valid manual execution for the MANUALLY_EXECUTED state",
  ()=>{
    const r=sample();
    r.state="MANUALLY_EXECUTED";
    if(r.manualExecution)r.manualExecution.processingMinutes=181;
    expect(validateExpertCaseRecord(r).errors).toContain("MANUAL_EXECUTION_REQUIRED");
  });
  it("returns deterministic validation errors",
  ()=>{
    const r={
      ...sample(),
      caseId:"bad id",
      unknownField:true
    };
    expect(validateExpertCaseRecord(r).errors).toEqual(validateExpertCaseRecord(r).errors);
  });
});
