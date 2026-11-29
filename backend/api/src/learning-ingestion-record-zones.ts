import type { ApplicationZone } from "../../../src/domain/application/application-plan.js";
import type {
  ActualZoneWork, ObservedZoneResult
} from "../../../src/domain/outcomes/service-outcome.js";

const applicationZones: readonly ApplicationZone[] = [
  "roots", "midLengths", "ends", "selectedSections"
];

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function nullableNumber(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function zone(value: unknown): ApplicationZone | null {
  return typeof value === "string" && applicationZones.includes(value as ApplicationZone)
    ? value as ApplicationZone
    : null;
}

export function mapActualZoneWork(value: unknown): ActualZoneWork | null {
  const item = object(value);
  const itemZone = zone(item?.zone);
  if (!item || !itemZone || !Array.isArray(item.products)) return null;
  const products = item.products.map((entry) => {
    const product = object(entry);
    const productCode = text(product?.productCode);
    const amountGrams = nullableNumber(product?.amountGrams);
    const purpose = text(product?.purpose);
    return productCode !== null && amountGrams !== undefined && amountGrams !== null &&
      purpose !== null ? { productCode, amountGrams, purpose } : null;
  });
  if (products.some((product) => product === null)) return null;
  const processingMinutes = nullableNumber(item.processingMinutes);
  const applicationOrder = nullableNumber(item.applicationOrder);
  const developerLabel = item.developerLabel === null ? null : text(item.developerLabel);
  if (processingMinutes === undefined || applicationOrder === null ||
      applicationOrder === undefined || developerLabel === null && item.developerLabel !== null) return null;
  return {
    zone: itemZone,
    products: products.filter((product) => product !== null),
    developerLabel,
    processingMinutes,
    applicationOrder,
    notes: ""
  };
}

export function mapObservedZoneResult(value: unknown): ObservedZoneResult | null {
  const item = object(value);
  const itemZone = zone(item?.zone);
  const observedLevel = nullableNumber(item?.observedLevel);
  const evenness = item?.evenness;
  const condition = item?.conditionAfterService;
  if (!item || !itemZone || observedLevel === undefined ||
      !["even", "slightlyUneven", "uneven", "notAssessed"].includes(String(evenness)) ||
      !["unchanged", "improved", "dry", "damaged", "notAssessed"].includes(String(condition))) {
    return null;
  }
  return {
    zone: itemZone,
    observedShade: null,
    observedLevel,
    evenness: evenness as ObservedZoneResult["evenness"],
    conditionAfterService: condition as ObservedZoneResult["conditionAfterService"],
    notes: ""
  };
}

export function mapZoneList(value: unknown): ApplicationZone[] {
  if (!Array.isArray(value)) return [];
  return value.map(zone).filter((item): item is ApplicationZone => item !== null);
}

export function mapStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function readObject(value: unknown): Record<string, unknown> | null {
  return object(value);
}

export function readText(value: unknown): string | null {
  return text(value);
}
