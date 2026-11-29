import type { Hono } from "hono";
import type { ApiDependencies } from "./api-types.js";
import type { LearningDecision } from "./learning-governance-contracts.js";
import { authenticate } from "./request-auth.js";
import {
  fingerprint, readIdempotencyKey, readJsonObject, tenantIdPattern
} from "./request-validation.js";

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function isLearningDecision(value: unknown): value is LearningDecision {
  return value === "granted" || value === "denied" || value === "revoked";
}

export function registerLearningGovernanceRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.get("/v1/tenants/:tenantId/learning-governance", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    if (!dependencies.learningGovernanceEnabled) {
      return context.json({ error: "learning_governance_disabled" }, 503);
    }

    try {
      const governance = await dependencies.readTenantLearningGovernance(
        principal.subject, tenantId
      );
      return governance
        ? context.json({ governance })
        : context.json({ error: "tenant_not_found" }, 404);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/learning-participation", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    if (!dependencies.learningGovernanceEnabled) {
      return context.json({ error: "learning_governance_disabled" }, 503);
    }
    const agreementVersion = dependencies.learningParticipationAgreementVersion;
    if (!agreementVersion) {
      return context.json({ error: "learning_participation_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      return context.json({ error: "idempotency_key_required" }, 400);
    }
    const body = await readJsonObject(context.req.raw);
    if (!body || !hasExactKeys(body, ["decision"]) || !isLearningDecision(body.decision)) {
      return context.json({ error: "invalid_learning_participation" }, 400);
    }

    const requestFingerprint = fingerprint({
      action: "learning_participation",
      decision: body.decision,
      agreementVersion
    });
    try {
      const result = await dependencies.recordTenantLearningParticipation(
        principal.subject, tenantId, body.decision, agreementVersion,
        idempotencyKey, requestFingerprint
      );
      if (result === "not_found") return context.json({ error: "tenant_not_found" }, 404);
      if (result === "conflict") return context.json({ error: "idempotency_conflict" }, 409);
      return context.json(
        { status: result === "created" ? "recorded" : "already_recorded" },
        result === "created" ? 201 : 200
      );
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });

  app.post("/v1/tenants/:tenantId/learning-jurisdiction", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const tenantId = context.req.param("tenantId");
    if (!tenantIdPattern.test(tenantId)) {
      return context.json({ error: "invalid_tenant_id" }, 400);
    }
    if (!dependencies.learningGovernanceEnabled) {
      return context.json({ error: "learning_governance_disabled" }, 503);
    }

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      return context.json({ error: "idempotency_key_required" }, 400);
    }
    const body = await readJsonObject(context.req.raw);
    const jurisdictionCode = body?.jurisdictionCode;
    if (!body || !hasExactKeys(body, ["jurisdictionCode"]) ||
        !(jurisdictionCode === null ||
          (typeof jurisdictionCode === "string" && /^[A-Z]{2}$/.test(jurisdictionCode)))) {
      return context.json({ error: "invalid_learning_jurisdiction" }, 400);
    }

    const requestFingerprint = fingerprint({
      action: "learning_jurisdiction",
      jurisdictionCode
    });
    try {
      const result = await dependencies.recordTenantLearningJurisdiction(
        principal.subject, tenantId, jurisdictionCode,
        idempotencyKey, requestFingerprint
      );
      if (result === "not_found") return context.json({ error: "tenant_not_found" }, 404);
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
