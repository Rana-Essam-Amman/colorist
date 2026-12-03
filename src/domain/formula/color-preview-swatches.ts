import type { PreviewSwatch } from "./color-preview-types";

// No approved digital RGB/Lab values or Elgon-authorized mixture colour map exist in this catalogue.
export function unavailableBeforeSwatch(code: string, known: boolean): PreviewSwatch {
  return {
    status: "BLOCKED_UNKNOWN",
    code,
    reason: known
      ? "لا توجد قيمة RGB/Lab رقمية موثقة لهذا الكود في كتالوج Elgon الحالي."
      : "كود الشعر الحالي غير معروف ضمن كتالوج Moda&Styling.",
  };
}

export function unavailableResultSwatch(code: string, reason: string): PreviewSwatch {
  return { status: "BLOCKED_UNKNOWN", code, reason };
}
