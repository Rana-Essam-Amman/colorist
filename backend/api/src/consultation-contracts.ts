export type ConsultationMarket = "IT" | "JO";
export type SecondaryLearningConsent = "granted" | "denied";

export interface CreateConsultationCaseInput {
  readonly clientRef: string;
  readonly serviceKey: string;
  readonly schemaVersion: 2;
  readonly market: ConsultationMarket;
  readonly diagnosisSnapshot: Record<string, unknown>;
  readonly salonRecordConsent: "granted";
  readonly secondaryLearningConsent: SecondaryLearningConsent;
}

export interface ConsultationCaseRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly clientRef: string;
  readonly diagnosisId: string;
  readonly serviceKey: string;
  readonly schemaVersion: number;
  readonly market: ConsultationMarket;
  readonly diagnosisSnapshot: Record<string, unknown>;
  readonly consultationVersion: number;
  readonly status: "active" | "completed" | "cancelled" | "retired";
  readonly salonRecordConsent: "granted";
  readonly secondaryLearningConsent: SecondaryLearningConsent;
  readonly consentPolicyVersion: string;
  readonly consentedAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ConsultationCreateResult =
  | { readonly kind: "created" | "replayed"; readonly consultation: ConsultationCaseRecord }
  | { readonly kind: "conflict"; readonly consultation: null };
