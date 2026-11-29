import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { tenantIdPattern } from "./request-validation.js";

export function registerAuthRoutes(app: Hono, dependencies: ApiDependencies): void {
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
}
