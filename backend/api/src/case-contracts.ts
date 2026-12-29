export interface CaseConsentDecision {
  scope: "salon_record" | "secondary_learning" | "photography";
  decision: "granted" | "denied" | "revoked";
}

export interface CreateServiceCaseInput {
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  consents: readonly CaseConsentDecision[];
}

export interface StoredServiceCase {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  caseVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  createdAt: string;
  consents: readonly {
    scope: CaseConsentDecision["scope"];
    decision: CaseConsentDecision["decision"];
    policyVersion: string;
    decidedAt: string;
  }[];
}

export interface ServiceCaseSummary {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  caseVersion: number;
  createdAt: string;
  consents: StoredServiceCase["consents"];
}
