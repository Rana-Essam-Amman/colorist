import { Hono } from "hono";
import type { TenantMembership } from "./database.js";
import type { VerifiedPrincipal } from "./auth.js";

export interface ApiDependencies {
  verifyAccessToken(token: string): Promise<VerifiedPrincipal>;
  resolveMemberships(subject: string): Promise<TenantMembership[]>;
  resolveTenantMembership(subject: string, tenantId: string): Promise<TenantMembership | null>;
  checkDatabase(): Promise<void>;
  allowedOrigins: readonly string[];
}

function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const parts = header.split(" ");
  const scheme = parts[0];
  const token = parts[1];
  if (parts.length !== 2 || scheme !== "Bearer" || !token) {
    return null;
  }
  return token;
}

const tenantIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      context.header("Access-Control-Allow-Methods", "GET, OPTIONS");
      context.header("Access-Control-Allow-Headers", "Authorization, Content-Type");
      context.header("Access-Control-Max-Age", "600");
    }

    if (context.req.method === "OPTIONS") {
      return context.body(null, 204);
    }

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
    const token = readBearerToken(context.req.header("Authorization"));
    if (!token) {
      return context.json({ error: "unauthorized" }, 401);
    }

    let principal: VerifiedPrincipal;
    try {
      principal = await dependencies.verifyAccessToken(token);
    } catch {
      return context.json({ error: "unauthorized" }, 401);
    }

    if (
      typeof principal.subject !== "string" ||
      principal.subject.length < 1 ||
      principal.subject.length > 200
    ) {
      return context.json({ error: "unauthorized" }, 401);
    }

    try {
      const memberships = await dependencies.resolveMemberships(principal.subject);
      context.header("Cache-Control", "no-store");
      return context.json({
        subject: principal.subject,
        memberships
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.get("/v1/tenants/:tenantId/access", async (context) => {
    const token = readBearerToken(context.req.header("Authorization"));
    if (!token) {
      return context.json({ error: "unauthorized" }, 401);
    }

    let principal: VerifiedPrincipal;
    try {
      principal = await dependencies.verifyAccessToken(token);
    } catch {
      return context.json({ error: "unauthorized" }, 401);
    }

    if (
      typeof principal.subject !== "string" ||
      principal.subject.length < 1 ||
      principal.subject.length > 200
    ) {
      return context.json({ error: "unauthorized" }, 401);
    }

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }

    try {
      const membership = await dependencies.resolveTenantMembership(principal.subject, tenantId);
      context.header("Cache-Control", "no-store");
      if (!membership) {
        // Do not disclose whether an inaccessible tenant exists.
        return context.json({ error: "tenant_not_found" }, 404);
      }

      return context.json({
        tenant: { id: membership.tenantId, name: membership.tenantName },
        membership: { role: membership.role }
      });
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
