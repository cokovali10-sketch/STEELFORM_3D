"use client";

import React from "react";

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  onChange: (value: number) => void;
}

export function SliderField({ label, value, min, max, step = 0.5, unit = "", hint, onChange }: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-steel-50 leading-tight">{label}</span>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            value={Number.isFinite(value) ? value : min}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
            className="w-[70px] bg-obsidian/80 border border-white/15 rounded px-1.5 py-1 text-right font-mono text-[11px] text-steel-50 focus:border-accent outline-none"
          />
          {unit && <span className="text-[10.5px] text-steel-300 min-w-[18px]">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {hint && <p className="text-[10.5px] text-steel-300 leading-snug">{hint}</p>}
    </div>
  );
}

interface SelectOption {
  value: string;
  label: string;
}

export function SelectField({
  label,
  value,
  options,
  hint,
  onChange,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  hint?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11.5px] font-medium text-steel-50 block">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-obsidian/90 border border-white/10 rounded-md px-2.5 py-1.5 text-[11px] text-steel-50 focus:border-accent outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-graphite text-steel-50">
            {opt.label}
          </option>
        ))}
      </select>
      {hint && <p className="text-[10px] text-steel-400 leading-tight">{hint}</p>}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-steel-200 pt-2 pb-1 border-b border-white/10">
      {children}
    </h3>
  );
}
