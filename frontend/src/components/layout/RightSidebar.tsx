"use client";

import React from "react";
import { FileSpreadsheet, GitCompare, Loader2, X, Layers } from "lucide-react";
import { formatMoney } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-obsidian/75 border border-white/8 p-2.5">
      <div className="text-[10px] text-steel-400 uppercase tracking-wider">{label}</div>
      <div className="text-sm font-mono font-semibold text-steel-50 mt-0.5">{value}</div>
      {sub && <div className="text-[9.5px] text-steel-400 mt-0.5">{sub}</div>}
    </div>
  );
}

export function RightSidebar() {
  const result = useConfigStore((s) => s.result);
  const isCalculating = useConfigStore((s) => s.isCalculating);
  const backendError = useConfigStore((s) => s.backendError);
  const setActiveModal = useConfigStore((s) => s.setActiveModal);
  const mobileRightOpen = useConfigStore((s) => s.mobileRightOpen);
  const setMobileRightOpen = useConfigStore((s) => s.setMobileRightOpen);
  const layers = useConfigStore((s) => s.layers);
  const toggleLayer = useConfigStore((s) => s.toggleLayer);
  const pinnedVariant = useConfigStore((s) => s.pinnedVariant);
  const pinCurrentVariant = useConfigStore((s) => s.pinCurrentVariant);
  const clearPinnedVariant = useConfigStore((s) => s.clearPinnedVariant);

  const panel = (
    <aside className="h-full w-[300px] max-w-[90vw] glass-panel border-y-0 border-r-0 flex flex-col">
      <div className="h-10 shrink-0 px-3.5 border-b border-white/8 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-steel-200">
          Сводка проекта
        </span>
        <div className="flex items-center gap-2">
          {isCalculating && <Loader2 className="w-3.5 h-3.5 text-accent animate-spin" />}
          <button
            onClick={() => setMobileRightOpen(false)}
            className="xl:hidden p-1 text-steel-400 hover:text-steel-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {backendError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-2.5 text-[11px] text-red-300">
            Нет связи с backend API ({backendError}). Запустите FastAPI на порту 8000.
          </div>
        )}

        {result && (
          <>
            {/* Grand total hero card */}
            <div className="rounded-xl bg-gradient-to-br from-orange-500/18 to-obsidian border border-accent/35 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-orange-300">
                  Ориентировочная стоимость
                </span>
                {result.cost.is_demo_prices && (
                  <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                    демо-цены
                  </span>
                )}
              </div>
              <div className="text-xl font-mono font-bold text-steel-50 mt-1 tracking-tight">
                {formatMoney(result.cost.grand_total, result.cost.currency)}
              </div>
              <div className="text-[10.5px] font-mono text-steel-400 mt-1">
                ≈ {formatMoney(result.cost.cost_per_m2_footprint, result.cost.currency)} / м² пола
              </div>
            </div>

            {/* Key KPI grid */}
            <div className="grid grid-cols-2 gap-2">
              <KpiCard
                label="Площадь пятна"
                value={`${result.summary.footprint_area_m2} м²`}
                sub={`Объём: ${result.summary.building_volume_m3.toLocaleString("ru-RU")} м³`}
              />
              <KpiCard
                label="Масса металла"
                value={`${result.steel.total_steel_mass_tons.toFixed(2)} т`}
                sub={`${result.steel.steel_per_m2_footprint_kg} кг/м²`}
              />
              <KpiCard
                label="Стены (нетто)"
                value={`${result.summary.net_wall_area_m2} м²`}
                sub={`${result.panels.total_wall_panel_count} панелей`}
              />
              <KpiCard
                label="Кровля"
                value={`${result.summary.roof_area_with_overhang_m2} м²`}
                sub={`${result.panels.roof_panel_count} панелей`}
              />
            </div>

            {/* Cost breakdown */}
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-steel-400 border-b border-white/5 pb-1">
                Структура стоимости
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-steel-400">Материалы</span>
                  <span className="font-mono text-steel-50">
                    {formatMoney(result.cost.materials_total, result.cost.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-steel-400">Производство и монтаж</span>
                  <span className="font-mono text-steel-50">
                    {formatMoney(result.cost.works_total, result.cost.currency)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden flex mt-1">
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${(result.cost.materials_total / Math.max(1, result.cost.grand_total)) * 100}%` }}
                  />
                  <div
                    className="h-full bg-sky-500/80"
                    style={{ width: `${(result.cost.works_total / Math.max(1, result.cost.grand_total)) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              onClick={() => setActiveModal("estimate")}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/35 text-xs font-semibold text-accent transition"
            >
              Подробная смета (v2.0 Decimal)
            </button>

            <button
              onClick={() => setActiveModal("spec")}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-steel-50 transition"
            >
              <FileSpreadsheet className="w-4 h-4 text-accent" />
              Полная спецификация (6 таблиц)
            </button>

            {/* Variant comparison card */}
            <div className="rounded-lg bg-obsidian/70 border border-white/8 p-2.5 space-y-2 text-[10.5px]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-steel-300 font-medium">
                  <GitCompare className="w-3.5 h-3.5 text-accent" /> Сравнение вариантов
                </span>
                {pinnedVariant ? (
                  <button onClick={clearPinnedVariant} className="text-[10px] text-steel-400 hover:text-steel-50">
                    Сброс
                  </button>
                ) : (
                  <button onClick={pinCurrentVariant} className="text-[10px] text-accent hover:underline">
                    Зафиксировать
                  </button>
                )}
              </div>
              {pinnedVariant && (
                <div className="space-y-1 border-t border-white/5 pt-1.5 font-mono text-[10px]">
                  <div className="text-steel-400 truncate">Эталон: {pinnedVariant.label}</div>
                  <div className="flex justify-between">
                    <span className="text-steel-400">Δ металл:</span>
                    <span className={result.steel.total_steel_mass_tons - pinnedVariant.result.steel.total_steel_mass_tons > 0 ? "text-amber-300" : "text-emerald-400"}>
                      {(result.steel.total_steel_mass_tons - pinnedVariant.result.steel.total_steel_mass_tons).toFixed(2)} т
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-steel-400">Δ сумма:</span>
                    <span className={result.cost.grand_total - pinnedVariant.result.cost.grand_total > 0 ? "text-amber-300" : "text-emerald-400"}>
                      {formatMoney(result.cost.grand_total - pinnedVariant.result.cost.grand_total, result.cost.currency)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Layer visibility controls */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-steel-400 border-b border-white/5 pb-1">
            <Layers className="w-3 h-3" /> Слои 3D-модели
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            {(
              [
                ["columns", "Колонны"],
                ["rafters", "Балки/фермы"],
                ["purlins", "Прогоны"],
                ["girts", "Ригели"],
                ["bracing", "Связи"],
                ["foundations", "Фундаменты"],
                ["wallPanels", "Стеновые пан."],
                ["roofPanels", "Кровля"],
                ["openings", "Проёмы"],
                ["dimensions", "Размеры"],
              ] as Array<[keyof typeof layers, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => toggleLayer(key)}
                className={`px-2 py-1 rounded border text-left transition ${
                  layers[key]
                    ? "bg-white/8 border-white/15 text-steel-50"
                    : "bg-transparent border-white/5 text-steel-600 line-through"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden xl:block h-full shrink-0">{panel}</div>
      {mobileRightOpen && (
        <div className="xl:hidden fixed inset-0 z-40 flex justify-end">
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setMobileRightOpen(false)} />
          <div className="h-full shadow-2xl">{panel}</div>
        </div>
      )}
    </>
  );
}
