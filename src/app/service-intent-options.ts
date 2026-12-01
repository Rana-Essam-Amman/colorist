import type { ServiceType } from "../domain/diagnosis/client-diagnosis.js";

export interface ServiceIntentGroup {
  readonly label: string;
  readonly services: readonly ServiceType[];
}

/** Salon-first choices; existing service IDs and diagnosis contracts stay unchanged. */
export const SERVICE_INTENT_GROUPS: readonly ServiceIntentGroup[] = [
  { label: "صبغة لون واحد", services: ["fullColor", "rootRetouch", "greyCoverage"] },
  { label: "صبغة مع خصل", services: ["colorWithHighlights"] },
  {
    label: "خصل فقط",
    services: ["highlightsOnly", "babylights", "balayage", "partialHighlights", "fullHighlights", "lowlights"]
  },
  {
    label: "توحيد أو تصحيح اللون",
    services: ["colorUnification", "colorCorrection", "repigmentation"]
  },
  { label: "تفتيح أو تونر", services: ["lightening", "bleachAndColor", "tonerAfterLightening"] }
];
