import { ApiClientError, type CreateServiceCaseInput, type StoredServiceCase, type TenantMembership, type createColoristApiClient } from "../lib/api/client.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../domain/outcomes/service-outcome.js";
import { toCreateServiceCaseInput } from "./service-case-api-adapter.js";

export function createPendingServiceOutcomeSubmission(record: ServiceOutcomeRecord, diagnosis: ClientDiagnosis): PendingServiceOutcomeSubmission {
  return { input: toCreateServiceCaseInput(record, diagnosis), idempotencyKey: `service-case-${record.recordId}` };
}

type ServiceCaseWriter = Pick<ReturnType<typeof createColoristApiClient>, "createServiceCase">;
export type PendingServiceOutcomeSubmission = { input: CreateServiceCaseInput; idempotencyKey: string };

export type ServiceOutcomePersistenceResult =
  | { status: "saved"; record: StoredServiceCase }
  | { status: "error"; message: string; clearPending: boolean };

export async function persistServiceOutcome(input: {
  api: ServiceCaseWriter;
  tenant: TenantMembership;
  diagnosis: ClientDiagnosis;
  record: ServiceOutcomeRecord;
  pending: PendingServiceOutcomeSubmission | null;
}): Promise<ServiceOutcomePersistenceResult> {
  const pending = input.pending ?? createPendingServiceOutcomeSubmission(input.record, input.diagnosis);
  try {
    const record = await input.api.createServiceCase(input.tenant.tenantId, pending.input, pending.idempotencyKey);
    return { status: "saved", record };
  } catch (error) {
    if (error instanceof ApiClientError && error.code === "case_storage_disabled") {
      return { status: "error", message: "التخزين غير مفعّل على الخادم حالياً. بقيت البيانات في هذه الجلسة فقط، ويمكن إعادة المحاولة بعد تفعيل الخادم رسمياً.", clearPending: true };
    }
    if (error instanceof ApiClientError && error.status === 401) {
      return { status: "error", message: "انتهت جلسة الدخول أو رُفض التوكن. سجّلي الدخول مجدداً قبل إعادة المحاولة.", clearPending: true };
    }
    if (error instanceof ApiClientError && error.status === 403) {
      return { status: "error", message: "هذا الحساب لا يملك صلاحية إنشاء سجل خدمة في هذا الصالون.", clearPending: true };
    }
    return { status: "error", message: "تعذّر تأكيد حفظ السجل. يمكنك إعادة المحاولة بالمفتاح نفسه دون إنشاء سجل مكرر.", clearPending: false };
  }
}
