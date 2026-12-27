"use client";

import React from "react";
import { SectionTitle, SelectField, SliderField } from "@/components/panels/FieldControls";
import { RAL_SWATCHES } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";
import type { InsulationType } from "@/types/building";

export function PanelsConfigPanel() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const wp = config.panels.wall;
  const rp = config.panels.roof;

  return (
    <div className="space-y-4">
      <SectionTitle>Стеновые сэндвич-панели</SectionTitle>
      <SelectField
        label="Тип утеплителя"
        value={wp.insulation_type}
        options={[
          { value: "PIR", label: "PIR (пенополиизоцианурат)" },
          { value: "PUR", label: "PUR (пенополиуретан)" },
          { value: "mineral_wool", label: "Минеральная вата" },
        ]}
        onChange={(v) => updateConfig((c) => { c.panels.wall.insulation_type = v as InsulationType; return c; }, "утеплитель стен")}
      />
      <SliderField
        label="Толщина стеновых панелей"
        value={wp.thickness_mm}
        min={40}
        max={250}
        step={10}
        unit="мм"
        onChange={(v) => updateConfig((c) => { c.panels.wall.thickness_mm = Math.round(v); return c; }, "толщина стен")}
      />
      <SliderField
        label="Полезная ширина"
        value={wp.effective_width_m}
        min={0.6}
        max={1.2}
        step={0.05}
        unit="м"
        onChange={(v) => updateConfig((c) => { c.panels.wall.effective_width_m = v; return c; }, "ширина панелей")}
      />
      <SliderField
        label="Толщина облицовки (металл)"
        value={wp.metal_thickness_mm}
        min={0.4}
        max={0.8}
        step={0.05}
        unit="мм"
        onChange={(v) => updateConfig((c) => { c.panels.wall.metal_thickness_mm = v; return c; }, "толщина металла")}
      />
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-steel-200 block">Цвет фасада (RAL)</span>
        <div className="grid grid-cols-4 gap-1.5">
          {RAL_SWATCHES.map((sw) => (
            <button
              key={sw.hex}
              title={sw.name}
              onClick={() => updateConfig((c) => { c.panels.wall.color_hex = sw.hex; return c; }, "цвет стен")}
              className={`h-7 rounded border transition ${
                wp.color_hex.toLowerCase() === sw.hex.toLowerCase()
                  ? "border-accent ring-1 ring-accent"
                  : "border-white/15 hover:border-white/40"
              }`}
              style={{ backgroundColor: sw.hex }}
            />
          ))}
        </div>
      </div>

      <SectionTitle>Кровельные сэндвич-панели</SectionTitle>
      <SelectField
        label="Тип утеплителя"
        value={rp.insulation_type}
        options={[
          { value: "PIR", label: "PIR (пенополиизоцианурат)" },
          { value: "PUR", label: "PUR (пенополиуретан)" },
          { value: "mineral_wool", label: "Минеральная вата" },
        ]}
        onChange={(v) => updateConfig((c) => { c.panels.roof.insulation_type = v as InsulationType; return c; }, "утеплитель кровли")}
      />
      <SliderField
        label="Толщина кровельных панелей"
        value={rp.thickness_mm}
        min={60}
        max={250}
        step={10}
        unit="мм"
        onChange={(v) => updateConfig((c) => { c.panels.roof.thickness_mm = Math.round(v); return c; }, "толщина кровли")}
      />
      <SliderField
        label="Запас кровельных панелей"
        value={rp.waste_factor_pct}
        min={0}
        max={20}
        step={1}
        unit="%"
        onChange={(v) => updateConfig((c) => { c.panels.roof.waste_factor_pct = v; return c; }, "запас кровли")}
      />
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-steel-200 block">Цвет кровли (RAL)</span>
        <div className="grid grid-cols-4 gap-1.5">
          {RAL_SWATCHES.map((sw) => (
            <button
              key={`r-${sw.hex}`}
              title={sw.name}
              onClick={() => updateConfig((c) => { c.panels.roof.color_hex = sw.hex; return c; }, "цвет кровли")}
              className={`h-7 rounded border transition ${
                rp.color_hex.toLowerCase() === sw.hex.toLowerCase()
                  ? "border-accent ring-1 ring-accent"
                  : "border-white/15 hover:border-white/40"
              }`}
              style={{ backgroundColor: sw.hex }}
            />
          ))}
        </div>
      </div>

      {result && (
        <div className="rounded-lg bg-obsidian/70 border border-white/8 p-3 text-[11px] space-y-1">
          <div className="flex justify-between">
            <span className="text-steel-400">Стены брутто / нетто:</span>
            <span className="font-mono text-steel-50">
              {result.panels.total_wall_gross_area_m2} / {result.panels.total_wall_net_area_m2} м²
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Вычет проёмов:</span>
            <span className="font-mono text-accent">-{result.panels.total_openings_area_m2} м²</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Доборные элементы:</span>
            <span className="font-mono text-steel-50">{result.panels.total_flashing_m} м.п.</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Саморезы (оценка):</span>
            <span className="font-mono text-steel-50">{result.panels.self_drilling_screws_count} шт</span>
          </div>
        </div>
      )}
    </div>
  );
}
