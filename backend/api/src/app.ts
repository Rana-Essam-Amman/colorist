import { createHash } from "node:crypto";
import { Hono } from "hono";
import type { TenantMembership, CreateServiceCaseInput, StoredServiceCase, CaseConsentDecision } from "./database.js";
import type { VerifiedPrincipal } from "./auth.js";

export interface ApiDependencies {
  verifyAccessToken(token: string): Promise<VerifiedPrincipal>;
  resolveMemberships(subject: string): Promise<TenantMembership[]>;
  resolveTenantMembership(subject: string, tenantId: string): Promise<TenantMembership | null>;
  createServiceCase(
    subject: string, tenantId: string, input: CreateServiceCaseInput,
    idempotencyKey: string, fingerprint: string, policyVersion: string
  ): Promise<{ kind: "created" | "replayed" | "conflict"; record: StoredServiceCase | null }>;
  getServiceCase(subject: string, tenantId: string, caseId: string): Promise<StoredServiceCase | null>;
  appendConsentEvent(
    subject: string, tenantId: string, caseId: string, decision: CaseConsentDecision,
    idempotencyKey: string, fingerprint: string, policyVersion: string
  ): Promise<"created" | "replayed" | "conflict">;
  casesEnabled: boolean;
  consentPolicyVersion: string | null;
  checkDatabase(): Promise<void>;
  allowedOrigins: readonly string[];
}

const tenantIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const caseIdPattern = tenantIdPattern;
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

function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) return null;
  return parts[1];
}

async function authenticate(
  header: string | undefined,
  verifyAccessToken: ApiDependencies["verifyAccessToken"]
): Promise<VerifiedPrincipal | null> {
  const token = readBearerToken(header);
  if (!token) return null;
  try {
    const principal = await verifyAccessToken(token);
    if (typeof principal.subject !== "string" ||
        principal.subject.length < 1 || principal.subject.length > 200) return null;
    return principal;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasSafeJsonShape(value: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (typeof value === "string") return value.length <= 5000 &&
    !/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/i.test(value);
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

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) return null;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBodyBytes) return null;
  try {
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

function parseCaseInput(value: Record<string, unknown>): CreateServiceCaseInput | null {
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

function parseConsentDecision(value: Record<string, unknown>): CaseConsentDecision | null {
  if (!hasExactKeys(value, ["scope", "decision"]) ||
      !scopes.includes(value.scope as typeof scopes[number]) ||
      !decisions.includes(value.decision as typeof decisions[number])) return null;
  return {
    scope: value.scope as CaseConsentDecision["scope"],
    decision: value.decision as CaseConsentDecision["decision"]
  };
}

function fingerprint(value: unknown): string {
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

function readIdempotencyKey(header: string | undefined): string | null {
  if (!header || header.length < 16 || header.length > 160 || !/^[A-Za-z0-9._:-]+$/.test(header)) {
    return null;
  }
  return header;
}

export function createApi(dependencies: ApiDependencies) {
  const app = new Hono();

  app.use("*", async (context, next) => {
    const origin = context.req.header("Origin");
    if (origin) {
      if (!dependencies.allowedOrigins.includes(origin)) {
        return context.json({ error: "origin_not_allowed" }, 403);
      }
      context.header("Access-Control-Allow-Origin", origin);
      context.header("Vary", "Origin");
      context.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      context.header("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
      context.header("Access-Control-Max-Age", "600");
    }
    if (context.req.method === "OPTIONS") return context.body(null, 204);
    await next();
  });

  app.get("/health/live", (context) => context.json({ status: "ok" }));

  app.get("/health/ready", async (context) => {
    try {
      await dependencies.checkDatabase();
      return context.json({ status: "ready" });
    } catch {
      return context.json({ error: "not_ready" }, 503);
    }
  });

  app.get("/v1/me", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    try {
      const memberships = await dependencies.resolveMemberships(principal.subject);
      context.header("Cache-Control", "no-store");
      return context.json({ subject: principal.subject, memberships });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.get("/v1/tenants/:tenantId/access", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    try {
      const membership = await dependencies.resolveTenantMembership(principal.subject, tenantId);
      context.header("Cache-Control", "no-store");
      if (!membership) return context.json({ error: "tenant_not_found" }, 404);
      return context.json({
        tenant: { id: membership.tenantId, name: membership.tenantName },
        membership: { role: membership.role }
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/cases", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    if (!dependencies.casesEnabled || !dependencies.consentPolicyVersion) return context.json({ error: "case_storage_disabled" }, 503);

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseCaseInput(body);
    if (!input) return context.json({ error: "invalid_service_case" }, 400);

    try {
      const result = await dependencies.createServiceCase(
        principal.subject, tenantId, input, idempotencyKey, fingerprint(input),
        dependencies.consentPolicyVersion
      );
      context.header("Cache-Control", "no-store");
      if (result.kind === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      if (!result.record) return context.json({ error: "temporarily_unavailable" }, 503);
      return context.json({ case: result.record }, result.kind === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.get("/v1/tenants/:tenantId/cases/:caseId", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const caseId = context.req.param("caseId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    if (!dependencies.casesEnabled || !dependencies.consentPolicyVersion) return context.json({ error: "case_storage_disabled" }, 503);
    try {
      const record = await dependencies.getServiceCase(principal.subject, tenantId, caseId);
      context.header("Cache-Control", "no-store");
      return record
        ? context.json({ case: record })
        : context.json({ error: "case_not_found" }, 404);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/cases/:caseId/consents", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    const caseId = context.req.param("caseId");
    if (!tenantIdPattern.test(tenantId) || !caseIdPattern.test(caseId)) {
      return context.json({ error: "invalid_resource_id" }, 400);
    }
    if (!dependencies.casesEnabled || !dependencies.consentPolicyVersion) return context.json({ error: "case_storage_disabled" }, 503);

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const decision = parseConsentDecision(body);
    if (!decision) return context.json({ error: "invalid_consent_decision" }, 400);
    if (decision.scope === "salon_record" && decision.decision === "revoked") {
      return context.json({ error: "retention_revocation_requires_deletion_workflow" }, 409);
    }

    try {
      const result = await dependencies.appendConsentEvent(
        principal.subject, tenantId, caseId, decision, idempotencyKey,
        fingerprint({ caseId, decision }), dependencies.consentPolicyVersion
      );
      context.header("Cache-Control", "no-store");
      if (result === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      return context.json(
        { status: result === "created" ? "recorded" : "already_recorded" },
        result === "created" ? 201 : 200
      );
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.notFound((context) => context.json({ error: "not_found" }, 404));
  app.onError((error, context) => {
    console.error("colorist_api_unhandled_error", error.name);
    return context.json({ error: "internal_error" }, 500);
  });
  return app;
}
