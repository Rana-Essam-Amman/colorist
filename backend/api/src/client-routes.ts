import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { parseClientSummaryCursor } from "./client-cursor.js";
import { tenantIdPattern } from "./request-validation.js";

export function registerClientRoutes(app: Hono, dependencies: ApiDependencies): void {
  app.get("/v1/tenants/:tenantId/clients", async (context) => {
    const principal = await authenticate(context.req.header("Authorization"), dependencies.verifyAccessToken);
    if (!principal) return context.json({ error: "unauthorized" }, 401);
    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) return context.json({ error: "invalid_tenant_id" }, 400);
    if (!dependencies.casesEnabled || !dependencies.consentPolicyVersion) {
      return context.json({ error: "case_storage_disabled" }, 503);
    }

    const rawLimit = context.req.query("limit");
    const limit = rawLimit === undefined ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return context.json({ error: "invalid_page_size" }, 400);
    }
    const rawCursor = context.req.query("cursor");
    const cursor = rawCursor === undefined ? null : parseClientSummaryCursor(rawCursor);
    if (rawCursor !== undefined && !cursor) {
      return context.json({ error: "invalid_page_cursor" }, 400);
    }

    try {
      const result = await dependencies.listTenantClients(principal.subject, tenantId, limit, cursor);
      context.header("Cache-Control", "no-store");
      return context.json(result);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
