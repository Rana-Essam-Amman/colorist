import { describe,expect,it } from "vitest";
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis-types.js";
import { hasLegacyDiagnosisData,prefillCurrentHairDiagnosis,snapshotChemicalHistory } from "../../src/app/salon-shadow-prefill.js";

function legacyDiagnosis():ClientDiagnosis{
  const zone={naturalLevel:5,artificialLevel:6,shadeCode:"6/0",greyPercent:20,
    porosity:"low" as const,condition:"healthy" as const,resistantOrCoarse:null};
  return {schemaVersion:2,service:null,currentSwatchId:null,targetSwatchId:"legacy-target-hint",
    length:"long",density:"medium",
    zones:{roots:{...zone},midLengths:{...zone},ends:{...zone}},
    chemicalHistory:{completeness:"incomplete",entries:[
      {treatment:"permanentColor",occurredAt:"2026-10-01T00:00:00Z",details:null},
      {treatment:"highlights",occurredAt:null,details:null},
      {treatment:"keratin",occurredAt:"2026-11-01T00:00:00Z",details:null},
    ]},
    strandTest:"notApplicable",
    allergyAlertTest:{status:"noReaction",performedAt:null,observationCompletedAt:null,
      testedProductRef:null,instructionSourceRef:null,instructionsFollowed:true},
    scalpAssessment:"unknown",assessmentLighting:"unknown",notes:""};
}
describe("salon shadow legacy prefill",()=>{
  it("maps only stable values and leaves face frame and ambiguous properties unknown",()=>{
    const source=legacyDiagnosis();
    expect(hasLegacyDiagnosisData(source)).toBe(true);
    const diagnosis=prefillCurrentHairDiagnosis(source,"diag_prefill_01","2027-01-01T10:00:00Z");
    expect(diagnosis.zones.root.currentLevel).toBe(6);
    expect(diagnosis.zones.root.naturalLevel).toBe(5);
    expect(diagnosis.zones.root.porosity).toBe("LOW");
    expect(diagnosis.zones.root.existingColor).toBe("UNKNOWN");
    expect(diagnosis.zones.root.resistantGrey).toBe("UNKNOWN");
    expect(diagnosis.zones.faceFrame.currentLevel).toBeNull();
    expect(diagnosis.global.lastChemicalServiceWeeksAgo).toBeNull();
    expect(diagnosis.global.previousChemicalServices).toContain("UNKNOWN");
    expect(diagnosis.employeeConfirmed).toBe(false);
  });
  it("preserves every original chemical treatment and date without inventing weeks",()=>{
    const source=legacyDiagnosis();
    const diagnosis=prefillCurrentHairDiagnosis(source,"diag_prefill_02","2027-01-01T10:00:00Z");
    expect(snapshotChemicalHistory(source,diagnosis)).toEqual({
      source:"CLIENT_DIAGNOSIS",completeness:"incomplete",
      entries:[
        {treatment:"permanentColor",occurredAt:"2026-10-01T00:00:00Z"},
        {treatment:"highlights",occurredAt:null},
        {treatment:"keratin",occurredAt:"2026-11-01T00:00:00Z"},
      ],
    });
  });
});
