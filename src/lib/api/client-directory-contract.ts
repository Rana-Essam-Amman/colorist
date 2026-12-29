import { ApiClientError } from "./api-client-error.js";

export interface ClientSummary {
  clientRef: string;
  serviceCount: number;
  firstRecordedAt: string;
  lastRecordedAt: string;
}

export interface ClientDirectoryPage {
  clients: ClientSummary[];
  nextCursor: string | null;
}

export function parseClientDirectoryPage(value: unknown): ClientDirectoryPage {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  const payload = value as Record<string, unknown>;
  if (!Array.isArray(payload.clients) ||
      !(payload.nextCursor === null || typeof payload.nextCursor === "string")) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  const clients = payload.clients.map((item): ClientSummary => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    const client = item as Record<string, unknown>;
    if (typeof client.clientRef !== "string" ||
        !/^[A-Za-z0-9._:-]{8,120}$/.test(client.clientRef) ||
        typeof client.serviceCount !== "number" || !Number.isInteger(client.serviceCount) ||
        client.serviceCount < 1 || typeof client.firstRecordedAt !== "string" ||
        !Number.isFinite(Date.parse(client.firstRecordedAt)) ||
        typeof client.lastRecordedAt !== "string" || !Number.isFinite(Date.parse(client.lastRecordedAt)) ||
        Date.parse(client.firstRecordedAt) > Date.parse(client.lastRecordedAt)) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return {
      clientRef: client.clientRef,
      serviceCount: client.serviceCount,
      firstRecordedAt: client.firstRecordedAt,
      lastRecordedAt: client.lastRecordedAt
    };
  });
  return { clients, nextCursor: payload.nextCursor };
}
