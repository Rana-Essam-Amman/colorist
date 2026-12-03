import modaStylingCatalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";

export type ModaStylingShadeClass = "NATURAL" | "FASHION";
export type ModaStylingShadeClassification =
  | { status: "KNOWN"; code: string; shadeClass: ModaStylingShadeClass }
  | { status: "UNKNOWN"; code: string; reason: "NOT_LISTED_FOR_AWR_001" };

const naturalCodes = new Set<string>(modaStylingCatalog.naturalShadeCodes);
const fashionCodes = new Set<string>(modaStylingCatalog.fashionShadeCodes);

export function classifyModaStylingShadeCode(value: string): ModaStylingShadeClassification {
  const code = value.trim().replace(/[.,]/g, "/");
  if (naturalCodes.has(code)) return { status: "KNOWN", code, shadeClass: "NATURAL" };
  if (fashionCodes.has(code)) return { status: "KNOWN", code, shadeClass: "FASHION" };
  return { status: "UNKNOWN", code, reason: "NOT_LISTED_FOR_AWR_001" };
}
