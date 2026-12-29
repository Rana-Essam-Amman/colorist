import type { ActualZoneWork } from "../../../src/domain/outcomes/service-outcome.js";
import {
  readApplicationZone, readNullableNumber, readObject, readText
} from "./learning-ingestion-record-values.js";

export function mapActualZoneWork(value: unknown): ActualZoneWork | null {
  const item = readObject(value);
  const itemZone = readApplicationZone(item?.zone);
  if (!item || !itemZone || !Array.isArray(item.products)) return null;
  const products = item.products.map((entry) => {
    const product = readObject(entry);
    const productCode = readText(product?.productCode);
    const amountGrams = readNullableNumber(product?.amountGrams);
    const purpose = readText(product?.purpose);
    return productCode !== null && amountGrams !== undefined && amountGrams !== null &&
      purpose !== null ? { productCode, amountGrams, purpose } : null;
  });
  if (products.some((product) => product === null)) return null;
  const processingMinutes = readNullableNumber(item.processingMinutes);
  const applicationOrder = readNullableNumber(item.applicationOrder);
  const developerLabel = item.developerLabel === null ? null : readText(item.developerLabel);
  if (processingMinutes === undefined || applicationOrder === null ||
      applicationOrder === undefined || (developerLabel === null && item.developerLabel !== null)) return null;
  return {
    zone: itemZone,
    products: products.filter((product) => product !== null),
    developerLabel,
    processingMinutes,
    applicationOrder,
    notes: ""
  };
}
