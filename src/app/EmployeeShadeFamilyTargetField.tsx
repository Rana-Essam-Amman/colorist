import { useEffect, useState } from "react";
import {
  employeeShadeFamilyOptions,
  employeeShadeFamilyOptionsForLevel,
  employeeTargetCatalogStatus,
} from "./employee-input-catalog.js";

interface ReflectionOption { value: string; label: string; }

export default function EmployeeShadeFamilyTargetField({
  targetLevel, targetReflection, reflectionOptions, familyLabel, reflectionLabel, onTargetReflection,
  selectedFamily: selectedFamilyProp, onSelectedFamilyChange,
}: {
  targetLevel: string;
  targetReflection: string;
  selectedFamily?: string;
  onSelectedFamilyChange?: (value: string) => void;
  reflectionOptions: readonly ReflectionOption[];
  familyLabel: string;
  reflectionLabel: string;
  onTargetReflection: (value: string) => void;
}) {
  const [localSelectedFamily, setLocalSelectedFamily] = useState("");
  const selectedFamily = selectedFamilyProp ?? localSelectedFamily;
  const setSelectedFamily = onSelectedFamilyChange ?? setLocalSelectedFamily;
  const familyOptions = employeeShadeFamilyOptionsForLevel(targetLevel);
  const selectedFamilyOption = employeeShadeFamilyOptions.find((option) => option.value === selectedFamily);
  useEffect(() => {
    if (selectedFamily !== "" && selectedFamilyOption?.reflection !== targetReflection) setSelectedFamily("");
  }, [selectedFamily, targetLevel, targetReflection]);

  const options = [...reflectionOptions];
  if (targetReflection !== "" && !options.some((option) => option.value === targetReflection)) {
    const family = familyOptions.find((option) => option.reflection === targetReflection);
    options.push({ value: targetReflection, label: family?.label ?? targetReflection });
  }
  const targetCode = targetLevel && targetReflection
    ? `${targetLevel}${targetReflection === "NATURAL" ? "" : targetReflection}`
    : "";
  const availability = employeeTargetCatalogStatus(targetLevel, targetReflection);
  const summaryScope = familyLabel.startsWith("عائلة اللون - ")
    ? familyLabel.slice("عائلة اللون - ".length)
    : "للمدخل الحالي";

  return <>
    <label className="employee-input-field">{familyLabel}
      <select aria-label={familyLabel} value={selectedFamily} disabled={targetLevel.trim() === ""}
        onChange={(event) => {
          const next = event.target.value;
          setSelectedFamily(next);
          if (next !== "") onTargetReflection(familyOptions.find((option) => option.value === next)?.reflection ?? "");
        }}>
        <option value="">{targetLevel.trim() === "" ? "اختاري المستوى أولاً" : "بدون اختيار عائلة — هدف يدوي"}</option>
        {familyOptions.map((option) =>
          <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    <label className="employee-input-field">{reflectionLabel}
      <select aria-label={reflectionLabel} value={targetReflection}
        onChange={(event) => {
          setSelectedFamily("");
          onTargetReflection(event.target.value);
        }} required>
        <option value="">اختاري الانعكاس</option>
        {options.map((option) =>
          <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    <output className="employee-target-family-summary" aria-label={`ملخص الهدف الرقمي ${summaryScope}`}>
      {targetCode === "" ? "الهدف الرقمي: غير مكتمل" : `الهدف الرقمي: ${targetCode}`}
      {" · "}
      {availability.status === "catalog_match" ? "درجة مطابقة موجودة في الكتالوج"
        : availability.status === "derived_from_catalog"
          ? `هدف مركّب من مكونات الكتالوج: ${availability.codes.join(" + ")}`
          : availability.status === "not_in_catalog" ? `الكود غير موجود في الكتالوج: ${availability.codes.join(" + ")}`
            : "استكملي المستوى والانعكاس"}
      {selectedFamily !== "" ? " · عائلة مختارة" : " · اختيار يدوي"}
    </output>
  </>;
}
