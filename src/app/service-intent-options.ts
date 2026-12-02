import type { ServiceType } from "../domain/diagnosis/client-diagnosis.js";

export interface ServiceIntentGroup {
  readonly label: string;
  readonly services: readonly ServiceType[];
}

/** Salon-first groups keep every diagnosis service explicit and consistently identified. */
export const SERVICE_INTENT_GROUPS: readonly ServiceIntentGroup[] = [
  { label: "صبغة لون واحد", services: ["fullColor", "rootRetouch", "greyCoverage"] },
  { label: "صبغة مع خصل", services: ["colorWithHighlights"] },
  {
    label: "خصل وتقنيات التفتيح",
    services: ["highlightsOnly", "babylights", "balayage", "ombre", "foilyage", "partialHighlights", "fullHighlights", "lowlights"]
  },
  {
    label: "توحيد أو تصحيح اللون",
    services: ["colorUnification", "colorCorrection", "repigmentation"]
  },
  { label: "تفتيح أو تونر", services: ["lightening", "bleachAndColor", "tonerAfterLightening"] }
];
