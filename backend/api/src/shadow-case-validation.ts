import {
  validateCurrentHairDiagnosis,
} from "../../../src/app/current-hair-diagnosis.js";
import { validateTargetObservation } from "../../../src/app/target-observation.js";
import { validateExpertDecisionContext } from "../../../src/app/expert-decision-context.js";
import type { ShadowCaseEventType, ShadowCaseKind } from "./shadow-case-contracts.js";

export interface ValidatedShadowPayload {
  eventType: ShadowCaseEventType;
  schemaVersion: number;
  caseKind: ShadowCaseKind;
  payload: Record<string, unknown>;
  replacesEventId: string | null;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function finite(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}
function containsForbiddenPersonalData(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsForbiddenPersonalData);
  if (!record(value)) return false;
  return Object.entries(value).some(([key, child]) =>
    /^(clientName|customerName|phone|phoneNumber|image|photo|imageUrl|photoUrl)$/i.test(key) ||
    containsForbiddenPersonalData(child)
  );
}
function isShadowOnlyPacket(value: unknown): boolean {
  if (!record(value)) return false;
  return value.status !== "GATED" && value.shadowOnly === true &&
    value.approvedForFormulaExecution === false &&
    value.developerGramsConfirmed === null &&
    record(value.topCandidate) &&
    Array.isArray(value.alternatives) &&
    value.alternatives.length <= 2;
}
function validBlend(value: unknown): boolean {
  if (!record(value) || !Array.isArray(value.components) || value.components.length < 1 ||
      value.components.length > 4) return false;
  const components = value.components;
  let total = 0;
  for (const component of components) {
    if (!record(component) || typeof component.shadeCode !== "string" ||
        !/^[A-Za-z0-9/-]+$/.test(component.shadeCode) ||
        !finite(component.percentage, 5, 100) || component.percentage % 5 !== 0) return false;
    total += component.percentage;
  }
  return total === 100;
}
function validDeveloper(value: unknown): boolean {
  if (!record(value)) return false;
  if (typeof value.volume !== "number" || ![10,20,30,40].includes(value.volume)) return false;
  if (!finite(value.developerScore,0,100) || !finite(value.jointScore,0,100)) return false;
  if (value.totalDyeGrams !== undefined && value.totalDyeGrams !== null &&
      !finite(value.totalDyeGrams, 0.1, 1000)) return false;
  if (value.oxidantGrams !== undefined && value.oxidantGrams !== null &&
      !finite(value.oxidantGrams, 0.1, 2000)) return false;
  if (value.processingMinutes !== undefined && value.processingMinutes !== null &&
      !finite(value.processingMinutes, 1, 120)) return false;
  return true;
}
function validCreated(payload: Record<string, unknown>): boolean {
  if (payload.caseKind !== "REAL_SALON" && payload.caseKind !== "TEST_FIXTURE") return false;
  if (!record(payload.currentHairDiagnosis) ||
      !validateCurrentHairDiagnosis(payload.currentHairDiagnosis).valid ||
      !record(payload.targetObservation) ||
      !validateTargetObservation(payload.targetObservation).valid ||
      !record(payload.expertDecisionContext) ||
      !validateExpertDecisionContext(payload.expertDecisionContext).valid ||
      !record(payload.serviceDecision) || payload.serviceDecision.shadowOnly !== true ||
      payload.serviceDecision.approvedForFormulaExecution !== false ||
      payload.serviceDecision.developerGramsConfirmed !== null || !isShadowOnlyPacket(payload.packet)) return false;
  if (JSON.stringify(payload.expertDecisionContext.diagnosis) !==
      JSON.stringify(payload.currentHairDiagnosis)) return false;
  const targetSummary = payload.expertDecisionContext.targetSummary;
  if (!record(targetSummary) || !record(targetSummary.targetDepthRange)) return false;
  const range = targetSummary.targetDepthRange;
  if (!finite(range.min,1,10) || !finite(range.max,1,10) || range.min > range.max) return false;
  if (!record(payload.packet.topCandidate) ||
      !validBlend(payload.packet.topCandidate) ||
      !validDeveloper(payload.packet.topCandidate)) return false;
  const alternatives = payload.packet.alternatives;
  if (!Array.isArray(alternatives) || !alternatives.every(item =>
    validBlend(item) && validDeveloper(item))) return false;
  return true;
}
function validExpertDecision(payload: Record<string, unknown>): boolean {
  if (!record(payload.decision)) return false;
  const decision = payload.decision;
  return Object.keys(decision).every(key => key === "outcome" || key === "reviewedAt") &&
    (decision.outcome === "ACCEPTED" || decision.outcome === "REJECTED" || decision.outcome === "NEEDS_REVISION") &&
    typeof decision.reviewedAt === "string" && Number.isFinite(Date.parse(decision.reviewedAt));
}
function validStrand(payload: Record<string, unknown>): boolean {
  const result = payload.result;
  const testedAt = payload.testedAt;
  const notPerformed = result === "NOT_DONE" || result === "NOT_APPLICABLE" || result === "UNKNOWN";
  return ["PASS","FAIL","INCONCLUSIVE","NOT_APPLICABLE","NOT_DONE","UNKNOWN"].includes(String(result)) &&
    (payload.notes === undefined || typeof payload.notes === "string") &&
    (notPerformed ? testedAt === null : typeof testedAt === "string" && Number.isFinite(Date.parse(testedAt)));
}
function validOutcome(payload: Record<string, unknown>): boolean {
  return finite(payload.actualLevel,1,10) &&
    Array.isArray(payload.actualReflections) &&
    payload.actualReflections.every(item => finite(item,0,9) && Number.isInteger(item)) &&
    finite(payload.processingMinutes,1,180) &&
    (payload.actualOxidantVolume === null || [10,20,30,40].includes(Number(payload.actualOxidantVolume))) &&
    (payload.actualDyeGrams === null || finite(payload.actualDyeGrams,0.1,1000)) &&
    (payload.actualOxidantGrams === null || finite(payload.actualOxidantGrams,0.1,2000));
}
export function validateShadowEventPayload(
  eventType: ShadowCaseEventType,
  schemaVersion: number,
  value: unknown,
): ValidatedShadowPayload | null {
  if (!record(value) || schemaVersion !== 1 || containsForbiddenPersonalData(value)) return null;
  const caseKind = value.caseKind === "TEST_FIXTURE" ? "TEST_FIXTURE" : "REAL_SALON";
  const replacesEventId = value.replacesEventId === undefined || value.replacesEventId === null
    ? null
    : typeof value.replacesEventId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.replacesEventId)
      ? value.replacesEventId : undefined;
  if (replacesEventId === undefined) return null;
  const valid = eventType === "CASE_CREATED" ? validCreated(value)
    : eventType === "EXPERT_DECISION_RECORDED" ? validExpertDecision(value)
    : eventType === "STRAND_RESULT_RECORDED" ? validStrand(value)
    : eventType === "ACTUAL_OUTCOME_RECORDED" ? validOutcome(value)
    : eventType === "CASE_ABORTED" ? typeof value.reason === "string" && value.reason.trim().length > 0
    : false;
  if (!valid) return null;
  return { eventType, schemaVersion, caseKind, payload: structuredClone(value), replacesEventId };
}
