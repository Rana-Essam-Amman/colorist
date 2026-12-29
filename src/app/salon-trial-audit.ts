import type { EmployeeInputResult } from "./employee-input-model.js";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";

export type SalonTrialAuditEntry = {
  at: string;
  event: string;
  detail: string;
};

export function describeSalonTrialFormula(result: EmployeeInputResult): string {
  if (!result.formula) return `${result.status}: ${result.explanation.join(" ")}`;
  return result.formula.map((component) =>
    `${component.code} ${component.fraction.numerator}/${component.fraction.denominator}`,
  ).join(" + ");
}

export function describeSalonTrialTimer(status: ProcessingTimerStatus, remainingSeconds: number, checkAcknowledged: boolean): string {
  if (status === "running" && checkAcknowledged) return "استؤنف المؤقت بعد Check Please.";
  if (status === "running") return "داي انحط — بدأ المؤقت.";
  if (status === "check_due") return `Check Please — بقي ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}.`;
  if (status === "finished") return "انتهى المؤقت عند 00:00 — تم إطلاق تنبيه النهاية.";
  if (status === "paused") return "تم إيقاف المؤقت مؤقتاً.";
  if (status === "finished_early") return "تم إنهاء المؤقت مبكراً.";
  return `حالة المؤقت: ${status}.`;
}
