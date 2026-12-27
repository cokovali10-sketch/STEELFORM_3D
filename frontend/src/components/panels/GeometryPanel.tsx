"use client";

import React from "react";
import { SectionTitle, SliderField } from "@/components/panels/FieldControls";
import { useConfigStore } from "@/store/useConfigStore";

export function GeometryPanel() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const g = config.geometry;

  return (
    <div className="space-y-4">
      <SectionTitle>Габариты здания</SectionTitle>
      <SliderField
        label="Длина здания (ось Z)"
        value={g.length_m}
        min={6}
        max={160}
        step={1}
        unit="м"
        hint="Общий продольный размер по крайним осям."
        onChange={(v) => updateConfig((c) => { c.geometry.length_m = v; return c; }, "длина")}
      />
      <SliderField
        label="Ширина здания (ось X)"
        value={g.width_m}
        min={6}
        max={80}
        step={0.5}
        unit="м"
        hint="Суммарная ширина всех поперечных пролётов."
        onChange={(v) => updateConfig((c) => { c.geometry.width_m = v; return c; }, "ширина")}
      />
      <SliderField
        label="Высота карниза"
        value={g.eave_height_m}
        min={2.5}
        max={20}
        step={0.2}
        unit="м"
        hint="От пола до низа стропильной балки/карниза."
        onChange={(v) => updateConfig((c) => {
          c.geometry.eave_height_m = v;
          if (c.geometry.ridge_height_m < v + 0.3) c.geometry.ridge_height_m = Number((v + 1.2).toFixed(1));
          return c;
        }, "высота карниза")}
      />
      <SliderField
        label="Высота конька"
        value={g.ridge_height_m}
        min={Math.max(2.6, g.eave_height_m + 0.1)}
        max={28}
        step={0.2}
        unit="м"
        hint="Высшая точка кровли. Влияет на уклон и площадь скатов."
        onChange={(v) => updateConfig((c) => {
          c.geometry.ridge_height_m = v;
          const rise = Math.max(0.1, v - c.geometry.eave_height_m);
          const halfSpan = c.roof.roof_type === "mono" ? c.geometry.width_m : c.geometry.width_m / 2;
          c.roof.slope_angle_deg = Number((Math.atan2(rise, halfSpan) * (180 / Math.PI)).toFixed(1));
          return c;
        }, "высота конька")}
      />

      <SectionTitle>Сетка колонн и рам</SectionTitle>
      <SliderField
        label="Поперечные пролёты"
        value={g.transverse_spans}
        min={1}
        max={6}
        step={1}
        unit="шт"
        hint="Число пролётов между рядами колонн по ширине здания."
        onChange={(v) => updateConfig((c) => { c.geometry.transverse_spans = Math.round(v); return c; }, "пролёты")}
      />
      <SliderField
        label="Продольный шаг рам"
        value={g.longitudinal_bay_spacing_m}
        min={3}
        max={12}
        step={0.5}
        unit="м"
        hint="Целевое расстояние между соседними поперечными рамами."
        onChange={(v) => updateConfig((c) => { c.geometry.longitudinal_bay_spacing_m = v; return c; }, "шаг рам")}
      />

      {result && (
        <div className="rounded-lg bg-obsidian/70 border border-white/8 p-3 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-steel-400">Автоматически рассчитано</div>
          <div className="grid grid-cols-2 gap-y-1.5 text-[11px]">
            <span className="text-steel-400">Поперечных рам:</span>
            <span className="text-right font-mono text-steel-50">{result.layout.frame_count} шт</span>
            <span className="text-steel-400">Продольных секций:</span>
            <span className="text-right font-mono text-steel-50">{result.layout.bay_count} шт</span>
            <span className="text-steel-400">Факт. шаг рам:</span>
            <span className="text-right font-mono text-accent">{result.layout.actual_bay_spacing_m.toFixed(2)} м</span>
            <span className="text-steel-400">Ширина пролёта:</span>
            <span className="text-right font-mono text-steel-50">{result.layout.transverse_span_width_m.toFixed(2)} м</span>
            <span className="text-steel-400">Всего колонн:</span>
            <span className="text-right font-mono text-steel-50">{result.layout.total_column_count} шт</span>
            <span className="text-steel-400">Стропил / ферм:</span>
            <span className="text-right font-mono text-steel-50">{result.layout.rafter_or_truss_count} шт</span>
          </div>
        </div>
      )}
    </div>
  );
}
