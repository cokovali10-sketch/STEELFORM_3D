"use client";

import React from "react";
import { SectionTitle, SelectField, SliderField } from "@/components/panels/FieldControls";
import { useConfigStore } from "@/store/useConfigStore";
import type { StructuralSystem } from "@/types/building";

export function StructurePanel() {
  const config = useConfigStore((s) => s.config);
  const profiles = useConfigStore((s) => s.profiles);
  const result = useConfigStore((s) => s.result);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const s = config.structural;

  const optsFor = (families: string[]) => {
    const list = profiles.filter((p) => families.includes(p.family));
    if (list.length === 0) {
      return [
        { value: "HEA240", label: "HEA240 (60.3 кг/м)" },
        { value: "IPE300", label: "IPE300 (42.2 кг/м)" },
        { value: "SHS120x120x6", label: "SHS120×120×6 (21.0 кг/м)" },
        { value: "UPE160", label: "UPE160 (17.0 кг/м)" },
        { value: "UPE120", label: "UPE120 (12.1 кг/м)" },
        { value: "CHS60.3x3.2", label: "CHS60.3×3.2 (4.51 кг/м)" },
      ];
    }
    return list.map((p) => ({ value: p.code, label: `${p.code} (${p.mass_kg_per_m} кг/м)` }));
  };

  return (
    <div className="space-y-4">
      <SectionTitle>Конструктивная схема</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {(
          [
            { id: "portal_frame", label: "Рамная (балки)" },
            { id: "truss", label: "Ферменная" },
          ] as Array<{ id: StructuralSystem; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => updateConfig((c) => { c.structural.system_type = item.id; return c; }, "схема каркаса")}
            className={`px-2 py-2 rounded-md text-[11px] font-medium border transition ${
              s.system_type === item.id
                ? "bg-accent/15 border-accent text-accent"
                : "bg-obsidian/60 border-white/10 text-steel-200 hover:border-white/25"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <SectionTitle>Профили металлокаркаса</SectionTitle>
      <SelectField
        label="Колонны"
        value={s.column_profile}
        options={optsFor(["HEA", "HEB", "IPE", "SHS"])}
        onChange={(v) => updateConfig((c) => { c.structural.column_profile = v; return c; }, "профиль колонн")}
      />
      {s.system_type === "portal_frame" ? (
        <SelectField
          label="Стропильные балки"
          value={s.rafter_profile}
          options={optsFor(["IPE", "HEA", "HEB"])}
          onChange={(v) => updateConfig((c) => { c.structural.rafter_profile = v; return c; }, "профиль балок")}
        />
      ) : (
        <>
          <SelectField
            label="Пояса ферм"
            value={s.truss_chord_profile}
            options={optsFor(["SHS", "RHS", "PIPE"])}
            onChange={(v) => updateConfig((c) => { c.structural.truss_chord_profile = v; return c; }, "пояса ферм")}
          />
          <SelectField
            label="Решётка ферм"
            value={s.truss_web_profile}
            options={optsFor(["SHS", "ANGLE", "PIPE"])}
            onChange={(v) => updateConfig((c) => { c.structural.truss_web_profile = v; return c; }, "решётка ферм")}
          />
        </>
      )}
      <SelectField
        label="Кровельные прогоны"
        value={s.purlin_profile}
        options={optsFor(["CHANNEL", "RHS", "IPE"])}
        onChange={(v) => updateConfig((c) => { c.structural.purlin_profile = v; return c; }, "прогоны")}
      />
      <SelectField
        label="Стеновые ригели"
        value={s.girt_profile}
        options={optsFor(["CHANNEL", "RHS", "SHS"])}
        onChange={(v) => updateConfig((c) => { c.structural.girt_profile = v; return c; }, "ригели")}
      />
      <SelectField
        label="Связи"
        value={s.bracing_profile}
        options={optsFor(["PIPE", "ANGLE", "SHS"])}
        onChange={(v) => updateConfig((c) => { c.structural.bracing_profile = v; return c; }, "связи")}
      />

      <SectionTitle>Шаг и допуски</SectionTitle>
      <SliderField
        label="Шаг кровельных прогонов"
        value={s.purlin_spacing_m}
        min={1.0}
        max={3.5}
        step={0.1}
        unit="м"
        onChange={(v) => updateConfig((c) => { c.structural.purlin_spacing_m = v; return c; }, "шаг прогонов")}
      />
      <SliderField
        label="Шаг стеновых ригелей"
        value={s.girt_spacing_m}
        min={1.2}
        max={3.5}
        step={0.1}
        unit="м"
        onChange={(v) => updateConfig((c) => { c.structural.girt_spacing_m = v; return c; }, "шаг ригелей")}
      />
      <SliderField
        label="Запас металла на раскрой"
        value={s.waste_factor_pct}
        min={0}
        max={20}
        step={0.5}
        unit="%"
        onChange={(v) => updateConfig((c) => { c.structural.waste_factor_pct = v; return c; }, "запас металла")}
      />

      <label className="flex items-center gap-2 text-[11px] text-steel-200 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={s.include_foundations}
          onChange={(e) => updateConfig((c) => { c.structural.include_foundations = e.target.checked; return c; }, "фундаменты")}
          className="accent-orange-500 rounded"
        />
        Включить фундаментные опоры в оценку
      </label>

      {result && (
        <div className="rounded-lg bg-obsidian/70 border border-white/8 p-3 text-[11px] space-y-1">
          <div className="flex justify-between">
            <span className="text-steel-400">Металлоёмкость:</span>
            <span className="font-mono text-accent">{result.steel.steel_per_m2_footprint_kg} кг/м²</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Площадь окраски:</span>
            <span className="font-mono text-steel-50">{result.steel.total_surface_area_m2} м²</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Болтов / анкеров:</span>
            <span className="font-mono text-steel-50">
              {result.steel.estimated_bolt_count} / {result.steel.estimated_anchor_bolt_count} шт
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
