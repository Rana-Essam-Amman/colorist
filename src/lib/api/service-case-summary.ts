import { ApiClientError } from "./api-client-error.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export interface ServiceCaseSummary {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  caseVersion: number;
  createdAt: string;
  consents: readonly {
    scope: "salon_record" | "secondary_learning" | "photography";
    decision: "granted" | "denied" | "revoked";
    policyVersion: string;
    decidedAt: string;
  }[];
}

export function parseServiceCaseSummary(value: unknown, expectedTenantId: string): ServiceCaseSummary {
  const allowedKeys = new Set(["id", "tenantId", "clientRef", "serviceKey", "caseVersion", "createdAt", "consents"]);
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!isRecord(value) || Object.keys(value).length !== allowedKeys.size ||
      Object.keys(value).some((key) => !allowedKeys.has(key)) ||
      typeof value.id !== "string" || !uuidPattern.test(value.id) ||
      value.tenantId !== expectedTenantId ||
      typeof value.clientRef !== "string" || !/^(?=.*[0-9])(?=.*[-._:])[A-Za-z0-9._:-]{8,120}$/.test(value.clientRef) ||
      typeof value.serviceKey !== "string" || value.serviceKey.trim().length < 1 || value.serviceKey.length > 100 ||
      typeof value.caseVersion !== "number" || !Number.isInteger(value.caseVersion) || value.caseVersion < 1 ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      !Array.isArray(value.consents)) {
    throw new ApiClientError("Invalid API response", 502, "invalid_response");
  }
  const consents = value.consents.map((consent) => {
    if (!isRecord(consent) || Object.keys(consent).length !== 4 ||
        !["scope", "decision", "policyVersion", "decidedAt"].every((key) => key in consent) ||
        !["salon_record", "secondary_learning", "photography"].includes(String(consent.scope)) ||
        !["granted", "denied", "revoked"].includes(String(consent.decision)) ||
        typeof consent.policyVersion !== "string" ||
        typeof consent.decidedAt !== "string" || !Number.isFinite(Date.parse(consent.decidedAt))) {
      throw new ApiClientError("Invalid API response", 502, "invalid_response");
    }
    return {
      scope: consent.scope as ServiceCaseSummary["consents"][number]["scope"],
      decision: consent.decision as ServiceCaseSummary["consents"][number]["decision"],
      policyVersion: consent.policyVersion, decidedAt: consent.decidedAt
    };
  });
  return {
    id: value.id, tenantId: value.tenantId, clientRef: value.clientRef,
    serviceKey: value.serviceKey, caseVersion: value.caseVersion,
    createdAt: value.createdAt, consents
  };
}

