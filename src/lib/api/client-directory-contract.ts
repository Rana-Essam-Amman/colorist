import { ApiClientError } from "./api-client-error.js";

export interface ClientSummary {
  clientRef: string;
  serviceCount: number;
  firstServiceAt: string;
  lastServiceAt: string;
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
        client.serviceCount < 1 || typeof client.firstServiceAt !== "string" ||
        !Number.isFinite(Date.parse(client.firstServiceAt)) ||
        typeof client.lastServiceAt !== "string" || !Number.isFinite(Date.parse(client.lastServiceAt)) ||
        Date.parse(client.firstServiceAt) > Date.parse(client.lastServiceAt)) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return {
      clientRef: client.clientRef,
      serviceCount: client.serviceCount,
      firstServiceAt: client.firstServiceAt,
      lastServiceAt: client.lastServiceAt
    };
  });
  return { clients, nextCursor: payload.nextCursor };
}
