import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import {
  caseIdPattern, fingerprint, parseCaseInput, parseConsentDecision,
  readIdempotencyKey, readJsonObject, tenantIdPattern
} from "./request-validation.js";

function storageDisabled(context: { json: (body: unknown, status: 503) => Response }) {
  return context.json({ error: "case_storage_disabled" }, 503);
}

function validStorageConfig(dependencies: ApiDependencies): boolean {
  return dependencies.casesEnabled && dependencies.consentPolicyVersion !== null;
}

export function registerCaseRoutes(app: Hono, dependencies: ApiDependencies): void {
  app.post("/v1/tenants/:tenantId/cases", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    if (!validStorageConfig(dependencies)) return storageDisabled(context);

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseCaseInput(body);
    if (!input) return context.json({ error: "invalid_service_case" }, 400);

    try {
      const result = await dependencies.createServiceCase(
        principal.subject, tenantId, input, idempotencyKey, fingerprint(input),
        dependencies.consentPolicyVersion as string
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
    if (!validStorageConfig(dependencies)) return storageDisabled(context);
    try {
      const record = await dependencies.getServiceCase(principal.subject, tenantId, caseId);
      context.header("Cache-Control", "no-store");
      return record ? context.json({ case: record }) : context.json({ error: "case_not_found" }, 404);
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
    if (!validStorageConfig(dependencies)) return storageDisabled(context);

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
        fingerprint({ caseId, decision }), dependencies.consentPolicyVersion as string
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
}
