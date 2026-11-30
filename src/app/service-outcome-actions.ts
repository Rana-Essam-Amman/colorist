import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import type { StoredServiceCase, TenantMembership, createColoristApiClient } from "../lib/api/client.js";
import {
  createPendingServiceOutcomeSubmission,
  persistServiceOutcome,
  type PendingServiceOutcomeSubmission
} from "./service-outcome-persistence.js";

type ServiceCaseWriter = Pick<ReturnType<typeof createColoristApiClient>, "createServiceCase">;

export async function submitServiceOutcomeAction(input: {
  record: ServiceOutcomeRecord | null;
  pending: PendingServiceOutcomeSubmission | null;
  canSubmit: boolean;
  status: "idle" | "submitting" | "saved" | "error";
  diagnosis: ClientDiagnosis;
  api: ServiceCaseWriter;
  tenant: TenantMembership;
  onLockChange: (locked: boolean) => void;
  onPendingChange: (pending: PendingServiceOutcomeSubmission | null) => void;
  onStatusChange: (status: "idle" | "submitting" | "saved" | "error") => void;
  onMessageChange: (message: string) => void;
  onSavedCaseChange: (record: StoredServiceCase | null) => void;
}) {
  if (!input.record || !input.canSubmit || input.status === "submitting" || input.status === "saved") return;
  const pending = input.pending ?? createPendingServiceOutcomeSubmission(input.record, input.diagnosis);
  input.onPendingChange(pending);
  input.onLockChange(true);
  input.onStatusChange("submitting");
  input.onMessageChange("");
  const result = await persistServiceOutcome({
    api: input.api, tenant: input.tenant, diagnosis: input.diagnosis,
    record: input.record, pending
  });
  if (result.status === "saved") {
    input.onSavedCaseChange(result.record);
    input.onStatusChange("saved");
    input.onMessageChange("تم حفظ سجل الخدمة في مساحة الصالون. لم يتم إرسال الحالة إلى التعلّم العالمي.");
    input.onLockChange(false);
    return;
  }
  input.onStatusChange("error");
  input.onMessageChange(result.message);
  if (result.clearPending) {
    input.onPendingChange(null);
    input.onLockChange(false);
  }
}
