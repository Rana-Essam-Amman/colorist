import { ApiClientError } from "./api-client-error.js";
import type { ClientDiagnosis } from "../../domain/diagnosis/client-diagnosis.js";
import { parseDiagnosisPreviewResponse } from "./diagnosis-preview-response.js";
import type { DiagnosisPreviewResponse } from "./diagnosis-preview-contract.js";

type ApiRequest = <T>(path: string, parse: (value: unknown) => T, init?: RequestInit) => Promise<T>;

export function createDiagnosisPreviewReader(request: ApiRequest) {
  return async (tenantId: string, diagnosis: ClientDiagnosis): Promise<DiagnosisPreviewResponse> => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
      throw new ApiClientError("Invalid tenant ID", 400, "invalid_tenant_id");
    }
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/diagnosis-decisions/preview`,
      parseDiagnosisPreviewResponse,
      { method: "POST", body: JSON.stringify({ diagnosis }) }
    );
  };
}
