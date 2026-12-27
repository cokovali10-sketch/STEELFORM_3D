"use client";

import React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { formatMoney } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";

const BAR_COLORS = [
  "#F97316",
  "#38BDF8",
  "#A78BFA",
  "#10B981",
  "#F59E0B",
  "#64748B",
  "#EC4899",
  "#94A3B8",
];

export function EstimateModal({ onClose }: { onClose: () => void }) {
  const result = useConfigStore((s) => s.result);
  const config = useConfigStore((s) => s.config);
  const setLeftTab = useConfigStore((s) => s.setLeftTab);

  const est = result?.cost_estimate_v2;
  if (!est) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl bg-graphite border border-white/12 shadow-2xl overflow-hidden"
      >
        <div className="h-12 shrink-0 px-5 border-b border-white/10 flex items-center justify-between bg-obsidian/70">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-steel-50">
              Коммерческая смета v2.0 — {config.project_name}
            </h2>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent/15 text-accent border border-accent/30">
              {est.precision}
            </span>
          </div>
          <button onClick={onClose} className="p-1 text-steel-400 hover:text-steel-50">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Status warning if demo or missing prices */}
          {(est.is_demo_prices || est.missing_price_count > 0) && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 flex items-start justify-between gap-3 text-amber-200">
              <div className="flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  {est.is_demo_prices
                    ? "Используются условные демонстрационные цены. Замените их прайс-листом компании для реального КП."
                    : `Обнаружены позиции без цены: ${est.missing_price_count} шт. Они не включены в итог.`}
                </span>
              </div>
              <button
                onClick={() => {
                  onClose();
                  setLeftTab("materials");
                }}
                className="shrink-0 px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-[11px] font-medium"
              >
                Изменить цены
              </button>
            </div>
          )}

          {/* Hero KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg bg-obsidian/80 border border-accent/35 p-3">
              <div className="text-[10px] uppercase text-steel-400">Итого (с НДС)</div>
              <div className="text-lg font-mono font-bold text-accent mt-0.5">
                {formatMoney(est.grand_total, est.currency)}
              </div>
            </div>
            <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
              <div className="text-[10px] uppercase text-steel-400">На 1 м² пола</div>
              <div className="text-lg font-mono font-semibold text-steel-50 mt-0.5">
                {formatMoney(est.cost_per_m2, est.currency)}
              </div>
            </div>
            <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
              <div className="text-[10px] uppercase text-steel-400">На 1 т металла</div>
              <div className="text-lg font-mono font-semibold text-steel-50 mt-0.5">
                {formatMoney(est.cost_per_ton_steel, est.currency)}
              </div>
            </div>
            <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
              <div className="text-[10px] uppercase text-steel-400">Материалы / Работы</div>
              <div className="text-xs font-mono text-steel-200 mt-1">
                {formatMoney(est.materials_total, est.currency)} / {formatMoney(est.works_total, est.currency)}
              </div>
            </div>
          </div>

          {/* Cost Structure Bar Chart */}
          <div className="rounded-lg bg-obsidian/70 border border-white/10 p-4 space-y-2.5">
            <div className="text-[10.5px] uppercase tracking-wider text-steel-400 font-semibold">
              Структура стоимости ({est.currency})
            </div>
            <div className="h-4 w-full rounded-full overflow-hidden flex bg-white/5">
              {est.category_breakdown.map((cb, idx) => (
                <div
                  key={cb.key}
                  title={`${cb.label}: ${formatMoney(cb.amount, est.currency)} (${cb.share_pct}%)`}
                  style={{ width: `${Math.max(0, cb.share_pct)}%`, backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10.5px]">
              {est.category_breakdown.map((cb, idx) => (
                <div key={cb.key} className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                  />
                  <span className="text-steel-300 truncate">{cb.label}</span>
                  <span className="font-mono text-steel-50 ml-auto">{cb.share_pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Scenarios */}
          <div className="grid sm:grid-cols-3 gap-3">
            {est.scenarios.map((sc) => (
              <div
                key={sc.id}
                className={`rounded-lg p-3 border ${
                  sc.id === "base" ? "bg-accent/10 border-accent/40" : "bg-obsidian/70 border-white/10"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider text-steel-400">{sc.label}</div>
                <div className="text-base font-mono font-bold text-steel-50 mt-1">
                  {formatMoney(sc.total, est.currency)}
                </div>
                <div className="text-[10px] text-steel-400 mt-1">{sc.assumption}</div>
              </div>
            ))}
          </div>

          {/* Itemized table with provenance */}
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-obsidian/90 text-steel-400 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-3 py-2">Позиция</th>
                  <th className="px-3 py-2">Категория</th>
                  <th className="px-3 py-2 text-right">Кол-во</th>
                  <th className="px-3 py-2 text-right">Цена</th>
                  <th className="px-3 py-2 text-right">Сумма ({est.currency})</th>
                  <th className="px-3 py-2">Источник</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {est.items.map((item) => (
                  <tr key={item.id} className="hover:bg-white/5 transition">
                    <td className="px-3 py-2">
                      <div className="text-steel-50 font-medium">{item.name}</div>
                      <div className="text-[10px] font-mono text-steel-400">{item.formula}</div>
                    </td>
                    <td className="px-3 py-2 text-steel-300">{item.category}</td>
                    <td className="px-3 py-2 text-right font-mono">{item.quantity} {item.unit}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatMoney(item.unit_price, est.currency)}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-steel-50">
                      {formatMoney(item.total, est.currency)}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] ${
                        item.source_status === "user_price"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : item.source_status === "missing"
                            ? "bg-red-500/15 text-red-300"
                            : "bg-amber-500/15 text-amber-300"
                      }`}>
                        {item.source_status === "user_price" ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Info className="w-3 h-3" />
                        )}
                        {item.source_status === "user_price" ? "Прайс" : item.source_status === "missing" ? "Нет цены" : "Демо"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Excluded items */}
          <div className="rounded-lg bg-obsidian/70 border border-white/10 p-3.5 space-y-1.5">
            <div className="text-[10.5px] uppercase tracking-wider text-steel-400 font-semibold">
              Исключённые и неопределённые статьи (не входят в расчёт)
            </div>
            <ul className="list-disc pl-5 text-[11px] text-steel-300 space-y-0.5">
              {est.excluded_items.map((ex, i) => (
                <li key={i}>{ex}</li>
              ))}
            </ul>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
