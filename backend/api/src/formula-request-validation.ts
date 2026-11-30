import type {
  ActualFormulaWork,
  CreateFormulaRequestInput,
  FormulaRequestZone,
  ObservedFormulaResult,
  RecordFormulaRequestOutcomeInput
} from "./formula-request-contracts.js";

const zones = ["roots", "midLengths", "ends"] as const;
const purposes = ["shade", "corrector", "lightener", "additive", "oxidant", "other"] as const;
const evennessValues = ["even", "slightlyUneven", "uneven", "notAssessed"] as const;
const coverageValues = ["full", "partial", "notApplicable", "notAssessed"] as const;
const conditionValues = ["unchanged", "improved", "dry", "damaged", "notAssessed"] as const;
const targetValues = ["met", "partiallyMet", "missed", "notAssessed"] as const;
const notAppliedReasons = [
  "client_cancelled", "professional_declined", "product_unavailable",
  "service_deferred", "formula_not_issued", "administrative_closure"
] as const;
const sensitiveKeys = new Set([
  "name", "fullname", "firstname", "lastname", "email", "emailaddress",
  "phone", "phonenumber", "mobile", "telephone", "address", "streetaddress",
  "birthdate", "dob", "nationalid", "passport", "photo", "photourl",
  "photoreference", "image", "imageurl", "contactdetails", "username",
  "notes", "details", "description", "summary", "comment", "comments",
  "freetext", "clientname", "customername", "staffname", "clientfullname",
  "customerfullname", "stafffullname", "clientemail", "customeremail", "staffemail",
  "clientphone", "customerphone", "staffphone", "clientaddress", "customeraddress",
  "staffaddress", "subjectname", "socialhandle"
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function safeJson(value: unknown, depth = 0): boolean {
  if (depth > 16) return false;
  if (typeof value === "string") {
    return value.length <= 2000 &&
      !/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value) &&
      !/\+?\d[\d\s()-]{7,}\d/.test(value);
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (value === null || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.length <= 100 && value.every((item) => safeJson(item, depth + 1));
  if (!isObject(value)) return false;
  return Object.entries(value).every(([key, child]) => {
    const normalized = key.toLowerCase().replace(/[_-]/g, "");
    return !sensitiveKeys.has(normalized) &&
      key !== "__proto__" && key !== "prototype" && key !== "constructor" &&
      key.length <= 80 && safeJson(child, depth + 1);
  });
}

function isZone(value: unknown): value is FormulaRequestZone {
  return typeof value === "string" && zones.some((zone) => zone === value);
}

function isMember<T extends readonly string[]>(values: T, value: unknown): value is T[number] {
  return typeof value === "string" && values.some((item) => item === value);
}

function isString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function isDeveloperLabel(value: unknown): value is string | null {
  return value === null || (
    isString(value, 60) &&
    /^[A-Za-z0-9 ._%+-]+$/.test(value) &&
    !/\\d{7,}/.test(value)
  );
}

export function parseFormulaRequestInput(
  value: Record<string, unknown>
): CreateFormulaRequestInput | null {
  if (!hasExactKeys(value, [
    "clientRef", "diagnosisId", "serviceKey", "schemaVersion", "market", "diagnosisSnapshot"
  ])) return null;
  if (typeof value.clientRef !== "string" ||
      !/^[A-Za-z0-9._:-]{8,120}$/.test(value.clientRef) ||
      !isString(value.diagnosisId, 120) ||
      !isString(value.serviceKey, 100) ||
      typeof value.schemaVersion !== "number" ||
      !Number.isInteger(value.schemaVersion) || value.schemaVersion < 1 ||
      (value.market !== "IT" && value.market !== "JO") ||
      !isObject(value.diagnosisSnapshot) || !safeJson(value.diagnosisSnapshot)) {
    return null;
  }
  return {
    clientRef: value.clientRef,
    diagnosisId: value.diagnosisId.trim(),
    serviceKey: value.serviceKey.trim(),
    schemaVersion: value.schemaVersion,
    market: value.market,
    diagnosisSnapshot: value.diagnosisSnapshot
  };
}

function parseActualWork(value: unknown): ActualFormulaWork | null {
  if (!isObject(value) || !hasExactKeys(value, ["zones"]) ||
      !Array.isArray(value.zones) || value.zones.length < 1 || value.zones.length > 3) return null;
  const parsedZones: ActualFormulaWork["zones"][number][] = [];
  const seenZones = new Set<string>();
  const seenOrders = new Set<number>();
  for (const zoneValue of value.zones) {
    if (!isObject(zoneValue) || !hasExactKeys(zoneValue, [
      "zone", "products", "developerLabel", "processingMinutes", "applicationOrder"
    ]) || !isZone(zoneValue.zone) || seenZones.has(zoneValue.zone) ||
        !Array.isArray(zoneValue.products) || zoneValue.products.length < 1 ||
        zoneValue.products.length > 20 ||
        !isDeveloperLabel(zoneValue.developerLabel) ||
        !(zoneValue.processingMinutes === null ||
          (typeof zoneValue.processingMinutes === "number" &&
            Number.isInteger(zoneValue.processingMinutes) &&
            zoneValue.processingMinutes >= 1 && zoneValue.processingMinutes <= 240)) ||
        typeof zoneValue.applicationOrder !== "number" ||
        !Number.isInteger(zoneValue.applicationOrder) ||
        zoneValue.applicationOrder < 1 || seenOrders.has(zoneValue.applicationOrder)) return null;

    const products: ActualFormulaWork["zones"][number]["products"][number][] = [];
    for (const productValue of zoneValue.products) {
      if (!isObject(productValue) || !hasExactKeys(productValue, ["productCode", "amountGrams", "purpose"]) ||
          !isString(productValue.productCode, 80) ||
          !/^[A-Za-z0-9._:-]+$/.test(productValue.productCode) ||
          typeof productValue.amountGrams !== "number" ||
          !Number.isFinite(productValue.amountGrams) ||
          productValue.amountGrams <= 0 || productValue.amountGrams > 2000 ||
          !isMember(purposes, productValue.purpose)) return null;
      products.push({
        productCode: productValue.productCode,
        amountGrams: productValue.amountGrams,
        purpose: productValue.purpose
      });
    }
    seenZones.add(zoneValue.zone);
    seenOrders.add(zoneValue.applicationOrder);
    parsedZones.push({
      zone: zoneValue.zone,
      products,
      developerLabel: zoneValue.developerLabel,
      processingMinutes: zoneValue.processingMinutes,
      applicationOrder: zoneValue.applicationOrder
    });
  }
  return { zones: parsedZones };
}

function parseObservedResult(value: unknown): ObservedFormulaResult | null {
  if (!isObject(value) || !hasExactKeys(value, [
    "zones", "professionalAssessment", "clientSatisfaction"
  ]) || !Array.isArray(value.zones) || value.zones.length < 1 || value.zones.length > 3 ||
      !isMember(["metTarget", "partiallyMetTarget", "missedTarget", "notAssessed"] as const, value.professionalAssessment) ||
      !isMember(["satisfied", "partiallySatisfied", "unsatisfied", "notRecorded"] as const, value.clientSatisfaction)) {
    return null;
  }
  const parsedZones: ObservedFormulaResult["zones"][number][] = [];
  const seenZones = new Set<string>();
  for (const zoneValue of value.zones) {
    if (!isObject(zoneValue) || !hasExactKeys(zoneValue, [
      "zone", "observedShade", "observedLevel", "evenness",
      "coverage", "conditionAfterService", "targetAttainment"
    ]) || !isZone(zoneValue.zone) || seenZones.has(zoneValue.zone) ||
        !(zoneValue.observedShade === null ||
          (isString(zoneValue.observedShade, 40) && /^[A-Za-z0-9._/-]+$/.test(zoneValue.observedShade))) ||
        !(zoneValue.observedLevel === null ||
          (typeof zoneValue.observedLevel === "number" &&
            Number.isInteger(zoneValue.observedLevel) &&
            zoneValue.observedLevel >= 1 && zoneValue.observedLevel <= 10)) ||
        !isMember(evennessValues, zoneValue.evenness) ||
        !isMember(coverageValues, zoneValue.coverage) ||
        !isMember(conditionValues, zoneValue.conditionAfterService) ||
        !isMember(targetValues, zoneValue.targetAttainment)) return null;
    seenZones.add(zoneValue.zone);
    parsedZones.push({
      zone: zoneValue.zone,
      observedShade: zoneValue.observedShade,
      observedLevel: zoneValue.observedLevel,
      evenness: zoneValue.evenness,
      coverage: zoneValue.coverage,
      conditionAfterService: zoneValue.conditionAfterService,
      targetAttainment: zoneValue.targetAttainment
    });
  }
  return {
    zones: parsedZones,
    professionalAssessment: value.professionalAssessment,
    clientSatisfaction: value.clientSatisfaction
  };
}

export function parseFormulaRequestOutcome(
  value: Record<string, unknown>
): RecordFormulaRequestOutcomeInput | null {
  if (value.disposition === "not_applied") {
    if (!hasExactKeys(value, ["disposition", "reason"]) ||
        !isMember(notAppliedReasons, value.reason)) return null;
    return { disposition: "not_applied", reason: value.reason };
  }
  if (value.disposition !== "applied" ||
      !hasExactKeys(value, ["disposition", "actualWork", "observedResult"])) return null;
  const actualWork = parseActualWork(value.actualWork);
  const observedResult = parseObservedResult(value.observedResult);
  if (!actualWork || !observedResult) return null;
  const actualZones = actualWork.zones.map((zone) => zone.zone).sort();
  const observedZones = observedResult.zones.map((zone) => zone.zone).sort();
  if (actualZones.length !== observedZones.length ||
      actualZones.some((zone, index) => zone !== observedZones[index])) return null;
  return { disposition: "applied", actualWork, observedResult };
}
