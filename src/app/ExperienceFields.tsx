import type { ReactNode } from "react";

export function TextField({ label, value, onChange, type = "text", placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number" | "date";
  placeholder?: string;
}) {
  return <label>{label}<input type={type} value={value} placeholder={placeholder}
    onChange={(event) => onChange(event.target.value)} /></label>;
}

export function ChoiceField({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return <label>{label}<select value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">غير مسجل</option>
    {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select></label>;
}

export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="experience-group"><legend>{title}</legend><div className="diagnosis-fields">{children}</div></fieldset>;
}
