import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import {
  fingerprint, readIdempotencyKey, readJsonObject, parseCaseInput, tenantIdPattern
} from "./request-validation.js";

export function registerCaseCreateRoute(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.post("/v1/tenants/:tenantId/cases", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    const policyVersion = dependencies.consentPolicyVersion;
    if (!dependencies.casesEnabled || !policyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);
    const body = await readJsonObject(context.req.raw);
    if (!body) return context.json({ error: "invalid_request_body" }, 400);
    const input = parseCaseInput(body);
    if (!input) return context.json({ error: "invalid_service_case" }, 400);

    const catalogVersions = dependencies.serviceCatalogVersions;
    const catalogVersion = catalogVersions && Object.hasOwn(catalogVersions, input.serviceKey)
      ? catalogVersions[input.serviceKey]
      : undefined;
    if (!catalogVersion) {
      return context.json({ error: "service_catalog_unconfigured" }, 503);
    }

    try {
      const result = await dependencies.createServiceCase(
        principal.subject, tenantId, input, catalogVersion, idempotencyKey,
        fingerprint({ input, catalogVersion }), policyVersion
      );
      if (result.kind === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      if (result.kind === "retired") return context.json({ error: "case_retention_deleted" }, 410);
      if (!result.record) return context.json({ error: "temporarily_unavailable" }, 503);
      return context.json({ case: result.record }, result.kind === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
