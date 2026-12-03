export interface ColorPreviewInput {
  currentHairCode: string;
  shadeComponents: readonly { code: string; grams: number }[];
  confirmedOxidantVol?: 10 | 20 | 30 | 40;
}
export type PreviewStatus = "VERIFIED_INPUT" | "BLOCKED_UNKNOWN" | "REJECTED";
export interface PreviewTraceStep {
  step: number;
  rule: "AWR-001" | "AWR-018" | "AWR-061" | "AWR-142";
  detail: string;
}
export interface PreviewSwatch {
  status: "BLOCKED_UNKNOWN";
  code: string;
  reason: string;
}
export interface ColorPreviewResult {
  status: "BLOCKED";
  before: PreviewSwatch;
  after: PreviewSwatch;
  mixture: PreviewSwatch;
  components: Array<{ code: string; grams: number; status: PreviewStatus }>;
  trace: PreviewTraceStep[];
  executionAuthorized: false;
  approvedForFormulaExecution: false;
}
