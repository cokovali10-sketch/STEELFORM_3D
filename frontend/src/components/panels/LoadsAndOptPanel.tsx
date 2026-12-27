"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Layers, ShieldAlert, Truck } from "lucide-react";
import { SectionTitle, SelectField, SliderField } from "@/components/panels/FieldControls";
import { formatMoney } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";

export function LoadsAndOptPanel() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const updateConfig = useConfigStore((s) => s.updateConfig);

  const readiness = result?.structural_readiness;
  const opt = result?.panel_optimization;

  return (
    <div className="space-y-4">
      <SectionTitle>Регион и нагрузки (СП РК EN 1991)</SectionTitle>
      <SelectField
        label="Город / район РК (справочно)"
        value={config.region.city_key}
        options={
          readiness?.available_cities.map((c) => ({
            value: c.key,
            label: `${c.name} (снег ${c.snow_zone}, ветер ${c.wind_zone})`,
          })) || [
            { value: "astana", label: "Астана" },
            { value: "almaty", label: "Алматы" },
          ]
        }
        hint="Для точного проектирования используйте карты Нац. приложения и данные Казгидромета."
        onChange={(v) => updateConfig((c) => { c.region.city_key = v; return c; }, "регион РК")}
      />

      {readiness && (
        <div className="space-y-2.5">
          {readiness.altitude_warning && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-2 text-[10px] text-red-300 flex gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{readiness.altitude_warning}</span>
            </div>
          )}

          <div className="rounded-lg bg-obsidian/75 border border-white/8 p-3 text-[11px] space-y-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-steel-400">
              Предварительный сбор нагрузок (кПа)
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Постоянная (Gₖ):</span>
              <span className="font-mono text-steel-50">{readiness.loads.dead_load_gk_kpa} кПа</span>
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Снег на земле (sₖ):</span>
              <span className="font-mono text-steel-50">{readiness.loads.snow_ground_sk_kpa} кПа</span>
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Снег на кровле (μ₁={readiness.loads.snow_shape_mu1}):</span>
              <span className="font-mono text-sky-300">{readiness.loads.snow_roof_kpa} кПа</span>
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Ветер базовый / пик.:</span>
              <span className="font-mono text-steel-50">
                {readiness.loads.wind_base_qb_kpa} / {readiness.loads.wind_peak_qp_kpa} кПа
              </span>
            </div>
            <div className="border-t border-white/10 pt-1.5 flex justify-between font-semibold">
              <span className="text-steel-300">Расчётная ULS (1.35G+1.5S):</span>
              <span className="font-mono text-accent">{readiness.loads.uls_gravity_kpa} кПа</span>
            </div>
            <div className="flex justify-between text-[10px] text-steel-400">
              <span>Нормативная SLS (G+S):</span>
              <span className="font-mono">{readiness.loads.sls_characteristic_kpa} кПа</span>
            </div>
          </div>

          <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-2.5 space-y-1 text-[10px] text-amber-200/90">
            <div className="flex items-center gap-1.5 font-semibold text-amber-300">
              <ShieldAlert className="w-3.5 h-3.5" />
              Нормативных проверок пройдено: 0
            </div>
            <p className="leading-snug text-amber-100/80">
              Сбор нагрузок не заменяет расчёт МКЭ в {readiness.recommended_integrations.slice(0, 3).join(", ")}.
            </p>
          </div>
        </div>
      )}

      <SectionTitle>Оптимизация раскладки (FFD)</SectionTitle>
      <SliderField
        label="Макс. длина транспортировки"
        value={config.region.max_transport_length_m}
        min={6}
        max={16}
        step={0.5}
        unit="м"
        hint="Стандартная еврофура: 12.0–13.6 м."
        onChange={(v) => updateConfig((c) => { c.region.max_transport_length_m = v; return c; }, "лимит доставки")}
      />

      {opt && (
        <div className="rounded-lg bg-obsidian/75 border border-white/8 p-3 text-[11px] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-steel-400">
            <Layers className="w-3 h-3 text-accent" /> Итоги раскроя панелей
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Целых панелей:</span>
            <span className="font-mono text-steel-50">{opt.total_full_panels} шт</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Нестандартных резов:</span>
            <span className="font-mono text-steel-50">{opt.total_custom_panels} шт</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Повторно обрезков:</span>
            <span className="font-mono text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> {opt.total_reused_offcuts} шт
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Отходы (обрезки):</span>
            <span className="font-mono text-accent">
              {opt.overall_waste_pct}% ({opt.total_offcut_m2} м²)
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Стоимость отходов:</span>
            <span className="font-mono text-steel-50">
              {formatMoney(opt.total_waste_cost, config.pricing.currency)}
            </span>
          </div>
          {opt.strategy_comparison && opt.strategy_comparison.length > 0 && (
            <div className="border-t border-white/10 pt-2 space-y-1">
              <div className="text-[9.5px] uppercase tracking-wider text-steel-400">Сравнение стратегий</div>
              {opt.strategy_comparison.map((sc) => (
                <div key={sc.strategy} className="flex justify-between text-[10px]">
                  <span className="text-steel-300">{sc.strategy}:</span>
                  <span className="font-mono text-steel-50">{sc.total_bars} шт · {sc.offcut_m} м</span>
                </div>
              ))}
            </div>
          )}
          {opt.transport_warnings.map((w, i) => (
            <div key={i} className="mt-1.5 p-2 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300 flex gap-1.5">
              <Truck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {result?.consistency && (
        <>
          <SectionTitle>Сверка Geometry — Calc — BOM</SectionTitle>
          <div className={`rounded-lg p-3 border text-[11px] space-y-1.5 ${
            result.consistency.is_consistent
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
              : "bg-red-500/10 border-red-500/25 text-red-200"
          }`}>
            <div className="font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {result.consistency.is_consistent ? "Данные полностью согласованы" : "Обнаружены расхождения"}
            </div>
            <div className="text-[10px] font-mono text-steel-200/90">
              Элементов: {result.consistency.manifests.geometry.total_elements} шт (уник. ID: {result.consistency.manifests.geometry.unique_ids_count})
            </div>
            <div className="text-[10px] font-mono text-steel-200/90">
              Масса нетто: {result.consistency.manifests.calculation.total_mass_kg} кг
            </div>
          </div>
        </>
      )}

      {result?.steel_fabrication && (
        <>
          <SectionTitle>Раскрой металлопроката (BFD/FFD)</SectionTitle>
          <div className="rounded-lg bg-obsidian/75 border border-white/8 p-3 text-[11px] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-steel-400">Хлыстов / резов:</span>
              <span className="font-mono text-steel-50">
                {result.steel_fabrication.total_bars_used} / {result.steel_fabrication.total_cuts}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Деловой остаток:</span>
              <span className="font-mono text-emerald-400">{result.steel_fabrication.total_reusable_offcut_m} м</span>
            </div>
            <div className="flex justify-between">
              <span className="text-steel-400">Отходы (лом):</span>
              <span className="font-mono text-accent">
                {result.steel_fabrication.overall_waste_pct}% ({result.steel_fabrication.total_scrap_m} м)
              </span>
            </div>
            <div className="text-[9.5px] text-steel-400 border-t border-white/5 pt-1.5">
              Пропил: {result.steel_fabrication.kerf_mm} мм · Торцовка: {result.steel_fabrication.trim_mm} мм
            </div>
          </div>
        </>
      )}
    </div>
  );
}
