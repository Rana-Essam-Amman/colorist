import { ApiClientError } from "./api-client-error.js";
import { parseClientDirectoryPage, type ClientDirectoryPage } from "./client-directory-contract.js";

type AuthenticatedApiRequest = <T>(
  path: string,
  parse: (value: unknown) => T,
  init?: RequestInit
) => Promise<T>;

export function createClientDirectoryReader(request: AuthenticatedApiRequest) {
  return async function getClientDirectory(
    tenantId: string,
    limit = 20,
    cursor: string | null = null
  ): Promise<ClientDirectoryPage> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId)) {
      throw new ApiClientError("Invalid tenant", 400, "invalid_tenant_id");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new ApiClientError("Invalid page size", 400, "invalid_page_size");
    }
    if (cursor !== null && (cursor.length < 32 || cursor.length > 400 || !/^[A-Za-z0-9_-]+$/.test(cursor))) {
      throw new ApiClientError("Invalid page cursor", 400, "invalid_page_cursor");
    }
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor !== null) query.set("cursor", cursor);
    return request(
      `/v1/tenants/${encodeURIComponent(tenantId)}/clients?${query.toString()}`,
      parseClientDirectoryPage
    );
  };
}
