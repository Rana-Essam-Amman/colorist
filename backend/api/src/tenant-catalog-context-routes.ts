import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { tenantIdPattern } from "./request-validation.js";

export function registerTenantCatalogContextRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.get("/v1/tenants/:tenantId/catalog-context", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }

    try {
      const membership = await dependencies.resolveTenantMembership(principal.subject, tenantId);
      if (!membership) return context.json({ error: "tenant_not_found" }, 404);

      const catalogContext = await dependencies.resolveTenantCatalogContext(
        principal.subject, tenantId
      );
      if (!catalogContext) {
        return context.json({
          error: "tenant_catalog_context_unavailable",
          formulaGenerationAllowed: false,
          chemicalExecutionAllowed: false
        }, 409);
      }

      return context.json({
        context: catalogContext,
        applicability: {
          mappingBasis: catalogContext.mappingBasis,
          manufacturerConfirmed: catalogContext.mappingBasis === "manufacturer_confirmation",
          regulatoryConfirmed: catalogContext.mappingBasis === "regulatory_confirmation",
          projectOwnerAttested: catalogContext.mappingBasis === "project_owner_attestation"
        },
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      });
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
