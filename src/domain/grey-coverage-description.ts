export const descriptiveNaturalBalance = (band: "0-40" | "41-70" | "71-100"): string => {
  if (band === "0-40") return "الطبيعي جزء صغير مع الانعكاس المطلوب.";
  if (band === "41-70") return "الطبيعي جزء متوسط مع الانعكاس المطلوب.";
  return "الطبيعي غالب مع الانعكاس المطلوب.";
};

export const doubleZeroEvidenceNote =
  "/00 مصنف في كتالوج Elgon ضمن Intense Naturals، و0/0 ضمن Correctors. هذا تصنيف وصفي فقط؛ لا يثبت دور /00 كـ Natural Base أو وزن تغطية. التعارض CNF-MODA-GREY-BASE-001 ما زال unresolved.";
