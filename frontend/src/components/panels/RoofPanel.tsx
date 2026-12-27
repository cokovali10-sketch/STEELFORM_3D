"use client";

import React from "react";
import { SectionTitle, SelectField, SliderField } from "@/components/panels/FieldControls";
import { useConfigStore } from "@/store/useConfigStore";
import type { RoofSlopeDirection, RoofType } from "@/types/building";

const ROOF_TYPES: Array<{ id: RoofType; label: string }> = [
  { id: "gable", label: "Двускатная" },
  { id: "mono", label: "Односкатная" },
  { id: "hip", label: "Четырёхскатная" },
  { id: "multi_slope", label: "Многоскатная" },
  { id: "flat", label: "Плоская (с уклоном)" },
];

export function RoofPanel() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const r = config.roof;

  return (
    <div className="space-y-4">
      <SectionTitle>Тип кровли</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {ROOF_TYPES.map((rt) => (
          <button
            key={rt.id}
            onClick={() => updateConfig((c) => {
              c.roof.roof_type = rt.id;
              if (rt.id === "flat") c.roof.slope_angle_deg = Math.min(4, Math.max(1.5, c.roof.slope_angle_deg));
              return c;
            }, "тип крыши")}
            className={`px-2 py-2 rounded-md text-[11px] font-medium border transition text-left ${
              r.roof_type === rt.id
                ? "bg-accent/15 border-accent text-accent"
                : "bg-obsidian/60 border-white/10 text-steel-200 hover:border-white/25"
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      <SectionTitle>Геометрия скатов</SectionTitle>
      <SliderField
        label="Угол наклона ската"
        value={r.slope_angle_deg}
        min={r.roof_type === "flat" ? 1 : 2}
        max={r.roof_type === "flat" ? 5 : 40}
        step={0.5}
        unit="°"
        hint="Автоматически пересчитывает высоту конька и фактическую площадь кровли."
        onChange={(v) => updateConfig((c) => {
          c.roof.slope_angle_deg = v;
          const span = c.roof.roof_type === "mono" || c.roof.roof_type === "flat"
            ? c.geometry.width_m
            : c.roof.roof_type === "multi_slope"
              ? c.geometry.width_m / (2 * Math.max(2, c.roof.multi_slope_bays))
              : c.geometry.width_m / 2;
          const rise = span * Math.tan((v * Math.PI) / 180);
          c.geometry.ridge_height_m = Number((c.geometry.eave_height_m + rise).toFixed(2));
          return c;
        }, "угол кровли")}
      />

      <SliderField
        label="Карнизный свес"
        value={r.overhang_m}
        min={0}
        max={2.0}
        step={0.1}
        unit="м"
        onChange={(v) => updateConfig((c) => { c.roof.overhang_m = v; return c; }, "свесы")}
      />

      {r.roof_type === "mono" && (
        <SelectField
          label="Направление уклона"
          value={r.slope_direction}
          options={[
            { value: "+x", label: "Подъём к правой стене (+X)" },
            { value: "-x", label: "Подъём к левой стене (-X)" },
          ]}
          onChange={(v) => updateConfig((c) => { c.roof.slope_direction = v as RoofSlopeDirection; return c; }, "направление уклона")}
        />
      )}

      {r.roof_type === "multi_slope" && (
        <SliderField
          label="Количество скатных секций"
          value={r.multi_slope_bays}
          min={2}
          max={6}
          step={1}
          unit="шт"
          onChange={(v) => updateConfig((c) => { c.roof.multi_slope_bays = Math.round(v); return c; }, "число секций")}
        />
      )}

      {result && (
        <div className="rounded-lg bg-obsidian/70 border border-white/8 p-3 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-steel-400">
            Фактическая наклонная площадь скатов
          </div>
          {result.roof.slopes.map((sl, i) => (
            <div key={i} className="text-[10.5px] border-t border-white/5 pt-1.5 space-y-0.5">
              <div className="font-medium text-steel-200">{sl.name}</div>
              <div className="flex justify-between text-steel-400 font-mono">
                <span>Длина: {sl.length_with_overhang_m} м</span>
                <span className="text-steel-50">{sl.area_with_overhang_m2} м² ({sl.panel_count} шт)</span>
              </div>
            </div>
          ))}
          <div className="border-t border-white/10 pt-2 flex justify-between text-[11px] font-mono">
            <span className="text-steel-400">Итого со свесами:</span>
            <span className="text-accent font-semibold">{result.roof.total_area_with_overhang_m2} м²</span>
          </div>
        </div>
      )}
    </div>
  );
}
