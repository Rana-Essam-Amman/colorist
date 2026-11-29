import type { CaseConsentDecision, CreateServiceCaseInput, StoredServiceCase } from "./case-contracts.js";
import type { TenantMembership } from "./database.js";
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
