import { useEffect, useState } from "react";
import type { ApplicationZone } from "../domain/application/application-plan.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ConsentDecision, ZoneDraft, ZoneDraftMap } from "./ServiceOutcomeSections.js";
import { createZones } from "./ServiceOutcomeSections.js";

export function useServiceOutcomeDraft(
  diagnosis: ClientDiagnosis,
  onSubmissionLockChange: (locked: boolean) => void
) {
  const [planId, setPlanId] = useState("");
  const [planVersion, setPlanVersion] = useState("");
  const [sourceRuleIds, setSourceRuleIds] = useState("");
  const [planSummary, setPlanSummary] = useState("");
  const [selectedZones, setSelectedZones] = useState<ApplicationZone[]>(["roots", "midLengths", "ends"]);
  const [zones, setZones] = useState<ZoneDraftMap>(createZones);
  const [deviations, setDeviations] = useState("");
  const [professionalAssessment, setProfessionalAssessment] = useState<"metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed">("notAssessed");
  const [clientSatisfaction, setClientSatisfaction] = useState<"satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded">("notRecorded");
  const [recordedBy, setRecordedBy] = useState("");
  const [recordConsent, setRecordConsent] = useState<ConsentDecision | null>(null);
  const [learningConsent, setLearningConsent] = useState<ConsentDecision | null>(null);

  useEffect(() => {
    setPlanId("");
    setPlanVersion("");
    setSourceRuleIds("");
    setPlanSummary("");
    setSelectedZones(["roots", "midLengths", "ends"]);
    setZones(createZones());
    setDeviations("");
    setProfessionalAssessment("notAssessed");
    setClientSatisfaction("notRecorded");
    setRecordedBy("");
    setRecordConsent(null);
    setLearningConsent(null);
    onSubmissionLockChange(false);
  }, [diagnosis, onSubmissionLockChange]);

  const patchZone = (zone: ApplicationZone, patch: Partial<ZoneDraft>) => {
    setZones((current) => ({ ...current, [zone]: { ...current[zone], ...patch } }));
  };
  const toggleZone = (zone: ApplicationZone) => {
    setSelectedZones((current) => current.includes(zone)
      ? current.filter((item) => item !== zone)
      : [...current, zone]);
  };

  return {
    planId, setPlanId, planVersion, setPlanVersion, sourceRuleIds, setSourceRuleIds,
    planSummary, setPlanSummary, selectedZones, zones, deviations, setDeviations,
    professionalAssessment, setProfessionalAssessment, clientSatisfaction, setClientSatisfaction,
    recordedBy, setRecordedBy, recordConsent, setRecordConsent, learningConsent, setLearningConsent,
    patchZone, toggleZone
  };
}
