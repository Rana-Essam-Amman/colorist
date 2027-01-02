export const SHADOW_CASE_EVENT_TYPES = [
  "CASE_CREATED",
  "PACKET_REVEALED",
  "EXPERT_BASELINE_CORRECTED",
  "EXPERT_DECISION_RECORDED",
  "STRAND_RESULT_RECORDED",
  "ACTUAL_OUTCOME_RECORDED",
  "CASE_ABORTED",
] as const;
export type ShadowCaseEventType = (typeof SHADOW_CASE_EVENT_TYPES)[number];
export type ShadowCaseKind = "REAL_SALON" | "TEST_FIXTURE";
export interface ShadowCaseEventRecord {
  eventId: string; caseId: string; sequence: number; eventType: ShadowCaseEventType;
  schemaVersion: number; createdAt: string; actorRole: string;
  payload: Record<string, unknown>; payloadSha256: string;
  replacesEventId: string | null;
}
export interface ShadowCaseRecord {
  caseId: string; tenantId: string; consultationId: string | null;
  status: "ACTIVE" | "ABORTED"; createdAt: string;
  latestEvent: ShadowCaseEventRecord;
}
export interface ShadowCaseWriteResult {
  kind: "created" | "replayed" | "conflict" | "invalid" | "forbidden" |
    "case_not_found" | "consultation_not_found" | "case_conflict" | "replacement_not_found";
  caseId: string | null; eventId: string | null; sequence: number | null;
}
export interface ShadowCaseTimeline {
  case: ShadowCaseRecord; events: ShadowCaseEventRecord[];
  current: {
    created: Record<string, unknown>;
    packet: Record<string, unknown> | null;
    expertBaseline: Record<string, unknown> | null;
    expertDecision: Record<string, unknown> | null;
    strandResult: Record<string, unknown> | null;
    actualOutcome: Record<string, unknown> | null;
    aborted: boolean;
  };
}
export interface ShadowCaseMetrics {
  cohort: "REAL_SALON"; caseCount: number; outcomeCount: number; n: number;
  meanLevelError: number | null; meanPrimaryReflectionError: number | null;
  pilotCompletedCount: number; blindAgreementN: number;
  serviceAgreementPercent: number | null; developerVolumeAgreementPercent: number | null;
  exactFormulaMatchPercent: number | null; averageFormulaDistance: number | null;
}
