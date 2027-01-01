export type ModaReflectionFamily =
  | "NATURAL" | "ASH" | "PEARL_BEIGE" | "GOLD" | "COPPER"
  | "RED" | "MAHOGANY" | "VIOLET" | "BROWNS" | "OLIVES";

export const MODA_STYLING_REFLECTION_REFERENCE = Object.freeze({
  referenceId: "MODA_STYLING_TONAL_SYSTEM",
  sourceTitle: "Moda&Styling Color Manual",
  sourceSection: "TONAL SYSTEM",
  sourceLocator: "Moda&Styling Color Manual — TONAL SYSTEM; supplied URL was redacted in the request context.",
  status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION",
  executionAllowed: false,
  entries: [
    { digit: 0, family: "NATURAL", label: "Double Natural", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 1, family: "ASH", label: "Ash", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 2, family: "PEARL_BEIGE", label: "Pearl; Beige is contextual brown-series naming", source: "TONAL SYSTEM; shade names secondary for contextual alias only", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 3, family: "GOLD", label: "Gold", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 4, family: "COPPER", label: "Copper", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 5, family: "RED", label: "Red", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 6, family: "MAHOGANY", label: "Mahogany", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 7, family: "VIOLET", label: "Violet", source: "TONAL SYSTEM; 8/17 name is not evidence to remap 7", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 8, family: "BROWNS", label: "Browns", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
    { digit: 9, family: "OLIVES", label: "Olives", source: "TONAL SYSTEM", status: "DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION" },
  ] as const,
  limitations: [
    "Manual is older than the current Jordan catalog; current-catalog confirmation remains pending.",
    "Shade names may support contextual naming only; they do not establish pigment strength.",
    "Reflection proxy is Shadow modeling only and is not a chemical or calibrated color measurement.",
  ],
} as const);

export function modaReflectionFamily(digit: number): ModaReflectionFamily | null {
  const entry = MODA_STYLING_REFLECTION_REFERENCE.entries.find(item => item.digit === digit);
  return entry?.family ?? null;
}
