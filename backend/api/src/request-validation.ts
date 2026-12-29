import { createHash } from "node:crypto";
import type { CaseConsentDecision, CreateServiceCaseInput } from "./case-contracts.js";

export const tenantIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const caseIdPattern = tenantIdPattern;
const scopes = ["salon_record", "secondary_learning", "photography"] as const;
const decisions = ["granted", "denied", "revoked"] as const;
const sensitiveKeys = new Set([
  "name", "fullname", "firstname", "lastname", "givenname", "familyname",
  "email", "emailaddress", "phone", "phonenumber", "mobile", "telephone", "tel",
  "whatsapp", "address", "streetaddress", "birthdate", "dob", "nationalid",
  "idnumber", "passport", "photo", "photos", "photourl", "photoreference",
  "photoreferences", "photorefs", "image", "images", "imageurl", "imageurls",
  "contactdetails", "socialhandle", "username", "clientname", "customername",
  "staffname", "clientfullname", "stafffullname", "clientemail", "customeremail",
  "staffemail", "clientphone", "customerphone", "staffphone", "clientcontact",
  "staffcontact", "subjectname"
]);
const maxBodyBytes = 512 * 1024;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasSafeJsonShape(value: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (typeof value === "string") {
    return value.length <= 5000 && !/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value);
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (value === null || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.length <= 200 && value.every((item) => hasSafeJsonShape(item, depth + 1));
  if (!isObject(value)) return false;
  return Object.entries(value).every(([key, child]) => {
    const normalized = key.toLowerCase().replace(/[_-]/g, "");
    return !sensitiveKeys.has(normalized) &&
      key !== "__proto__" && key !== "prototype" && key !== "constructor" &&
      key.length <= 100 && hasSafeJsonShape(child, depth + 1);
  });
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) return null;

  const declaredLength = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) return null;

  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      totalBytes += result.value.byteLength;
      if (totalBytes > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(result.value);
    }
  } catch {
    try {
      await reader.cancel();
    } catch {
      // Preserve the fail-closed invalid-body result.
    }
    return null;
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const value: unknown = JSON.parse(raw);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function parseCaseInput(value: Record<string, unknown>): CreateServiceCaseInput | null {
  if (!hasExactKeys(value, [
    "clientRef", "serviceKey", "schemaVersion", "diagnosis",
    "plannedSnapshot", "actualWork", "observedResult", "consents"
  ])) return null;

  if (typeof value.clientRef !== "string" ||
      !/^[A-Za-z0-9._:-]{8,120}$/.test(value.clientRef) ||
      typeof value.serviceKey !== "string" ||
      value.serviceKey.trim().length < 1 || value.serviceKey.length > 100 ||
      typeof value.schemaVersion !== "number" ||
      !Number.isInteger(value.schemaVersion) || value.schemaVersion < 1 ||
      !isObject(value.diagnosis) || !isObject(value.plannedSnapshot) ||
      !isObject(value.actualWork) || !isObject(value.observedResult) ||
      !Array.isArray(value.consents) || value.consents.length !== 3) return null;

  if (![value.diagnosis, value.plannedSnapshot, value.actualWork, value.observedResult]
    .every((item) => hasSafeJsonShape(item))) return null;

  const parsedConsents: CaseConsentDecision[] = [];
  for (const item of value.consents) {
    if (!isObject(item) || !hasExactKeys(item, ["scope", "decision"]) ||
        !scopes.includes(item.scope as typeof scopes[number]) ||
        !decisions.includes(item.decision as typeof decisions[number])) return null;
    parsedConsents.push({
      scope: item.scope as CaseConsentDecision["scope"],
      decision: item.decision as CaseConsentDecision["decision"]
    });
  }
  if (new Set(parsedConsents.map((item) => item.scope)).size !== 3 ||
      !parsedConsents.some((item) => item.scope === "salon_record" && item.decision === "granted")) {
    return null;
  }

  return {
    clientRef: value.clientRef,
    serviceKey: value.serviceKey.trim(),
    schemaVersion: value.schemaVersion,
    diagnosis: value.diagnosis,
    plannedSnapshot: value.plannedSnapshot,
    actualWork: value.actualWork,
    observedResult: value.observedResult,
    consents: parsedConsents
  };
}

export function parseConsentDecision(value: Record<string, unknown>): CaseConsentDecision | null {
  if (!hasExactKeys(value, ["scope", "decision"]) ||
      !scopes.includes(value.scope as typeof scopes[number]) ||
      !decisions.includes(value.decision as typeof decisions[number])) return null;
  return {
    scope: value.scope as CaseConsentDecision["scope"],
    decision: value.decision as CaseConsentDecision["decision"]
  };
}

export function fingerprint(value: unknown): string {
  const canonicalize = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(canonicalize);
    if (isObject(item)) {
      return Object.fromEntries(
        Object.keys(item).sort().map((key) => [key, canonicalize(item[key])])
      );
    }
    return item;
  };
  return createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex");
}

export function readIdempotencyKey(header: string | undefined): string | null {
  if (!header || header.length < 16 || header.length > 160 || !/^[A-Za-z0-9._:-]+$/.test(header)) {
    return null;
  }
  return header;
}
