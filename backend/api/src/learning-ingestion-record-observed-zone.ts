import type { ObservedZoneResult } from "../../../src/domain/outcomes/service-outcome.js";
import {
  readApplicationZone, readNullableNumber, readObject
} from "./learning-ingestion-record-values.js";

export function mapObservedZoneResult(value: unknown): ObservedZoneResult | null {
  const item = readObject(value);
  const itemZone = readApplicationZone(item?.zone);
  const observedLevel = readNullableNumber(item?.observedLevel);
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
