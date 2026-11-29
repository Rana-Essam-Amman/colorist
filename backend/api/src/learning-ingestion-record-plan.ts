import type { ServiceOutcomeRecord } from "../../../src/domain/outcomes/service-outcome.js";
import {
  mapStringList, mapZoneList, readObject, readText
} from "./learning-ingestion-record-values.js";

export function mapPlannedSnapshot(value: unknown): ServiceOutcomeRecord["planned"] {
  const planned = readObject(value) ?? {};
  return {
    planId: readText(planned.planId) ?? "",
    planVersion: readText(planned.planVersion) ?? "",
    diagnosisId: readText(planned.diagnosisId) ?? "",
    sourceRuleIds: mapStringList(planned.sourceRuleIds),
    zones: mapZoneList(planned.zones),
    summary: ""
  };
}
