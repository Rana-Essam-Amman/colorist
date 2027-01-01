import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis-types.js";
import {
  createCurrentHairDiagnosis,
  type CurrentHairDiagnosis,
  type CurrentHairDiagnosisGlobal,
  type CurrentHairDiagnosisZone,
} from "./current-hair-diagnosis.js";

export interface ChemicalHistorySnapshot {
  source:"CLIENT_DIAGNOSIS"|"CURRENT_HAIR_DIAGNOSIS";
  completeness:"complete"|"incomplete"|"unknown";
  entries:readonly {treatment:string;occurredAt:string|null}[];
}
function unknownZone():CurrentHairDiagnosisZone{
  return {currentLevel:null,naturalLevel:null,greyPercent:null,resistantGrey:"UNKNOWN",
    existingColor:"UNKNOWN",porosity:"UNKNOWN",elasticity:"UNKNOWN",damage:"UNKNOWN",
    banding:"UNKNOWN",confidence:0};
}
function prefillZone(source:ClientDiagnosis["zones"]["roots"]):CurrentHairDiagnosisZone{
  const porosity=source.porosity==="low"?"LOW":source.porosity==="medium"?"MEDIUM":
    source.porosity==="high"?"HIGH":"UNKNOWN";
  return {
    currentLevel:source.artificialLevel??source.naturalLevel,
    naturalLevel:source.naturalLevel,greyPercent:source.greyPercent,
    resistantGrey:"UNKNOWN",existingColor:"UNKNOWN",porosity,
    elasticity:"UNKNOWN",damage:"UNKNOWN",banding:"UNKNOWN",confidence:0,
  };
}
function mapTreatment(value:ClientDiagnosis["chemicalHistory"]["entries"][number]["treatment"]):CurrentHairDiagnosisGlobal["previousChemicalServices"][number]{
  switch(value){
    case "permanentColor":return "PERMANENT_COLOR";
    case "demiPermanentColor":return "DEMI_PERMANENT";
    case "semiPermanentColor":return "SEMI_PERMANENT";
    case "bleach":return "BLEACH";
    case "henna":return "HENNA";
    case "metallicDye":return "METALLIC_SALTS";
    case "relaxer":return "RELAXER";
    case "keratin":return "KERATIN";
    case "none":return "NONE";
    case "unknown":
    case "highlights":
    case "straightening":
    case "directDye":
    case "other":return "UNKNOWN";
  }
}
export function prefillCurrentHairDiagnosis(
  source:ClientDiagnosis,diagnosisId:string,createdAt:string
):CurrentHairDiagnosis{
  const mapped=source.chemicalHistory.entries.map(entry=>mapTreatment(entry.treatment));
  const knownHistory=mapped.filter(value=>value!=="NONE");
  const history:CurrentHairDiagnosisGlobal["previousChemicalServices"][number][]=mapped.length===0
    ?source.chemicalHistory.completeness==="complete"?["NONE"]:["UNKNOWN"]
    :mapped.includes("UNKNOWN")?["UNKNOWN"]
    :knownHistory.length===0?["NONE"]:[...new Set(knownHistory)];
  const diagnosis:CurrentHairDiagnosis={
    schemaVersion:1,diagnosisId,createdAt,provenanceKind:"HUMAN_EMPLOYEE",
    adapterId:null,adapterVersion:null,employeeConfirmed:false,confirmedAt:null,
    zones:{
      root:prefillZone(source.zones.roots),
      mid:prefillZone(source.zones.midLengths),
      ends:prefillZone(source.zones.ends),
      faceFrame:unknownZone(),
    },
    global:{
      hairLength:source.length==="short"?"SHORT":source.length==="medium"?"MEDIUM":
        source.length==="long"?"LONG":"UNKNOWN",
      strandThickness:"UNKNOWN",
      density:source.density==="light"?"LOW":source.density==="medium"?"MEDIUM":
        source.density==="dense"?"HIGH":"UNKNOWN",
      scalpSensitivity:"UNKNOWN",
      previousChemicalServices:history.length===0?["UNKNOWN"]:history,
      lastChemicalServiceWeeksAgo:null,
      allergyTestStatus:source.allergyAlertTest.status==="noReaction"?"PASSED":
        source.allergyAlertTest.status==="reaction"?"FAILED":
        source.allergyAlertTest.status==="notDone"?"NOT_DONE":"UNKNOWN",
    },
  };
  return createCurrentHairDiagnosis(diagnosis);
}
export function snapshotChemicalHistory(
  source:ClientDiagnosis|null,diagnosis:CurrentHairDiagnosis
):ChemicalHistorySnapshot{
  if(source!==null){
    return {
      source:"CLIENT_DIAGNOSIS",completeness:source.chemicalHistory.completeness,
      entries:source.chemicalHistory.entries.map(entry=>({
        treatment:entry.treatment,occurredAt:entry.occurredAt,
      })),
    };
  }
  return {
    source:"CURRENT_HAIR_DIAGNOSIS",completeness:diagnosis.global.previousChemicalServices.includes("UNKNOWN")
      ?"unknown":"complete",
    entries:diagnosis.global.previousChemicalServices.map(treatment=>({treatment,occurredAt:null})),
  };
}

export function hasLegacyDiagnosisData(source:ClientDiagnosis):boolean{
  return source.chemicalHistory.entries.length>0||source.length!==null||source.density!==null||
    source.strandTest!=="notDone"||source.zones.roots.naturalLevel!==null||source.zones.roots.artificialLevel!==null||
    source.zones.midLengths.naturalLevel!==null||source.zones.midLengths.artificialLevel!==null||
    source.zones.ends.naturalLevel!==null||source.zones.ends.artificialLevel!==null||
    source.targetSwatchId!==null||source.currentSwatchId!==null;
}
