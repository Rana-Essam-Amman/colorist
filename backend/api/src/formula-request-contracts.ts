export type FormulaRequestMarket = "IT" | "JO";
export type FormulaRequestZone = "roots" | "midLengths" | "ends";

export interface CreateFormulaRequestInput {
  readonly clientRef: string;
  readonly diagnosisId: string;
  readonly serviceKey: string;
  readonly schemaVersion: number;
  readonly market: FormulaRequestMarket;
  readonly diagnosisSnapshot: Record<string, unknown>;
}

export interface FormulaRequestRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly clientRef: string;
  readonly diagnosisId: string;
  readonly serviceKey: string;
  readonly schemaVersion: number;
  readonly market: FormulaRequestMarket;
  readonly productLineId: "moda-styling-125ml";
  readonly catalogVersion: string;
  readonly ruleSetVersion: string;
  readonly diagnosisSnapshot: Record<string, unknown>;
  readonly requestedAt: string;
}

export type FormulaRequestCreateResult =
  | { readonly kind: "created" | "replayed"; readonly request: FormulaRequestRecord }
  | { readonly kind: "locked"; readonly request: FormulaRequestRecord }
  | { readonly kind: "conflict"; readonly request: null };

export interface ActualFormulaProductUse {
  readonly productCode: string;
  readonly amountGrams: number;
  readonly purpose: "shade" | "corrector" | "lightener" | "additive" | "oxidant" | "other";
}

export interface ActualFormulaZoneWork {
  readonly zone: FormulaRequestZone;
  readonly products: readonly ActualFormulaProductUse[];
  readonly developerLabel: string | null;
  readonly processingMinutes: number | null;
  readonly applicationOrder: number;
}

export interface ActualFormulaWork {
  readonly zones: readonly ActualFormulaZoneWork[];
}

export interface ObservedFormulaZoneResult {
  readonly zone: FormulaRequestZone;
  readonly observedShade: string | null;
  readonly observedLevel: number | null;
  readonly evenness: "even" | "slightlyUneven" | "uneven" | "notAssessed";
  readonly coverage: "full" | "partial" | "notApplicable" | "notAssessed";
  readonly conditionAfterService: "unchanged" | "improved" | "dry" | "damaged" | "notAssessed";
  readonly targetAttainment: "met" | "partiallyMet" | "missed" | "notAssessed";
}

export interface ObservedFormulaResult {
  readonly zones: readonly ObservedFormulaZoneResult[];
  readonly professionalAssessment: "metTarget" | "partiallyMetTarget" | "missedTarget" | "notAssessed";
  readonly clientSatisfaction: "satisfied" | "partiallySatisfied" | "unsatisfied" | "notRecorded";
}

export type FormulaNotAppliedReason =
  | "client_cancelled"
  | "professional_declined"
  | "product_unavailable"
  | "service_deferred"
  | "formula_not_issued"
  | "administrative_closure";

export type RecordFormulaRequestOutcomeInput =
  | {
      readonly disposition: "applied";
      readonly actualWork: ActualFormulaWork;
      readonly observedResult: ObservedFormulaResult;
    }
  | {
      readonly disposition: "not_applied";
      readonly reason: FormulaNotAppliedReason;
    };

export type FormulaRequestOutcomeStatus = "created" | "replayed" | "conflict" | "not_found";
