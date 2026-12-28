"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  Factory,
  Info,
  Loader2,
  ShieldAlert,
  X,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useConfigStore } from "@/store/useConfigStore";

type V3Tab = "analytics" | "drawings" | "mbom" | "assistant" | "checks";

interface V3Overview {
  geometry_hash: string;
  manufacturing: {
    workflow_stages: string[];
    total_items: number;
    total_mass_kg: number;
    mass_by_type: Array<{ type: string; mass_kg: number }>;
    mbom: Array<{
      mark: string;
      name: string;
      profile_code: string;
      quantity: number;
      unit_length_m: number;
      total_mass_kg: number;
      operations: string[];
      batch: string;
      status: string;
    }>;
  };
  assistant: {
    readiness_score_pct: number;
    findings: Array<{ severity: string; area: string; message: string; action: string }>;
    disclaimer: string;
  };
  engineering_checks: Array<{ id: string; name: string; norm: string; status: string }>;
}

export function PlatformV3Modal({ onClose }: { onClose: () => void }) {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [tab, setTab] = useState<V3Tab>("analytics");
  const [overview, setOverview] = useState<V3Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawingKind, setDrawingKind] = useState<"plan" | "elevation" | "section">("plan");
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [svgHash, setSvgHash] = useState<string>("");

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/v3/overview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      setOverview((await resp.json()) as V3Overview);
    } catch {
      pushToast("error", "Не удалось загрузить v3.0 аналитику");
    } finally {
      setLoading(false);
    }
  }, [config, pushToast]);

  const fetchDrawing = useCallback(async (kind: "plan" | "elevation" | "section") => {
    try {
      const resp = await fetch(`${API_BASE}/api/v3/drawings/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      setSvgHash(resp.headers.get("x-geometry-hash") || "");
      setSvgMarkup(await resp.text());
    } catch {
      pushToast("error", "Ошибка генерации SVG-чертежа");
    }
  }, [config, pushToast]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (tab === "drawings") void fetchDrawing(drawingKind);
  }, [tab, drawingKind, fetchDrawing]);

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `steelform-${drawingKind}-${svgHash || "draft"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("success", "SVG-чертёж скачан");
  };

  const maxMass = Math.max(1, ...(overview?.manufacturing.mass_by_type.map((m) => m.mass_kg) || [1]));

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
            <h2 className="text-sm font-semibold text-steel-50">STEELFORM 3D v3.0 — Инженерный центр</h2>
            {overview && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-steel-400">
                hash: {overview.geometry_hash}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-1 text-steel-400 hover:text-steel-50">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 pt-3 pb-2 border-b border-white/5">
          {(
            [
              ["analytics", "Аналитика"],
              ["drawings", "Чертежи SVG"],
              ["mbom", "Производство (MBOM)"],
              ["assistant", "AI-Инспектор"],
              ["checks", "Статус проверок"],
            ] as Array<[V3Tab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md text-[11px] font-medium border transition ${
                tab === id
                  ? "bg-accent/15 border-accent text-accent"
                  : "bg-obsidian/70 border-white/10 text-steel-200 hover:border-white/25"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-accent" />
            </div>
          ) : (
            <>
              {tab === "analytics" && overview && result && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
                      <div className="text-[10px] uppercase text-steel-400">Индекс готовности</div>
                      <div className="text-xl font-mono font-bold text-accent mt-0.5">
                        {overview.assistant.readiness_score_pct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
                      <div className="text-[10px] uppercase text-steel-400">Элементов МК</div>
                      <div className="text-xl font-mono font-bold text-steel-50 mt-0.5">
                        {overview.manufacturing.total_items} шт
                      </div>
                    </div>
                    <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
                      <div className="text-[10px] uppercase text-steel-400">Масса нетто МК</div>
                      <div className="text-xl font-mono font-bold text-steel-50 mt-0.5">
                        {(overview.manufacturing.total_mass_kg / 1000).toFixed(2)} т
                      </div>
                    </div>
                    <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
                      <div className="text-[10px] uppercase text-steel-400">Отходы раскроя</div>
                      <div className="text-xl font-mono font-bold text-emerald-400 mt-0.5">
                        {result.steel_fabrication?.overall_waste_pct ?? 0}%
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg bg-obsidian/75 border border-white/10 p-4 space-y-2.5">
                    <div className="text-[10.5px] uppercase tracking-wider text-steel-400 font-semibold">
                      Распределение массы металла по типам элементов (кг)
                    </div>
                    {overview.manufacturing.mass_by_type.map((m) => (
                      <div key={m.type} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-steel-200 font-mono">{m.type}</span>
                          <span className="font-mono text-steel-50">{m.mass_kg.toLocaleString("ru-RU")} кг</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                          <div
                            className="h-full bg-accent rounded-full"
                            style={{ width: `${Math.max(2, (m.mass_kg / maxMass) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "drawings" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["plan", "Общий план"],
                          ["elevation", "Фасад (+Z)"],
                          ["section", "Поперечный разрез"],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          onClick={() => setDrawingKind(k)}
                          className={`px-3 py-1.5 rounded border text-[11px] transition ${
                            drawingKind === k
                              ? "bg-accent/15 border-accent text-accent"
                              : "bg-obsidian/70 border-white/10 text-steel-200"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={downloadSvg}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-obsidian font-semibold text-[11px]"
                    >
                      <Download className="w-3.5 h-3.5" /> Скачать SVG
                    </button>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#0B0E13] overflow-auto p-2 flex justify-center">
                    {svgMarkup ? (
                      <img
                        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
                        alt="Предварительный SVG-чертёж здания"
                        className="max-w-full h-auto block"
                      />
                    ) : (
                      <div className="py-10 text-steel-400">Генерация чертежа...</div>
                    )}
                  </div>
                </div>
              )}

              {tab === "mbom" && overview && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {overview.manufacturing.workflow_stages.map((st, idx) => (
                      <span
                        key={st}
                        className={`px-2 py-0.5 rounded border ${
                          idx === 0 ? "bg-accent/15 border-accent/40 text-accent" : "bg-obsidian/70 border-white/10 text-steel-400"
                        }`}
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-obsidian/90 text-steel-400 uppercase text-[10px]">
                        <tr>
                          <th className="px-3 py-2">Марка</th>
                          <th className="px-3 py-2">Наименование</th>
                          <th className="px-3 py-2">Профиль</th>
                          <th className="px-3 py-2 text-right">Кол-во</th>
                          <th className="px-3 py-2 text-right">Масса, кг</th>
                          <th className="px-3 py-2">Операции</th>
                          <th className="px-3 py-2">Партия</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {overview.manufacturing.mbom.map((r, i) => (
                          <tr key={i} className="hover:bg-white/5">
                            <td className="px-3 py-2 font-mono text-accent">{r.mark}</td>
                            <td className="px-3 py-2 text-steel-50">{r.name}</td>
                            <td className="px-3 py-2 font-mono text-steel-300">{r.profile_code}</td>
                            <td className="px-3 py-2 text-right font-mono">{r.quantity}</td>
                            <td className="px-3 py-2 text-right font-mono">{r.total_mass_kg}</td>
                            <td className="px-3 py-2 text-[10px] text-steel-300">{r.operations.join(" → ")}</td>
                            <td className="px-3 py-2 font-mono text-steel-400">{r.batch}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "assistant" && overview && (
                <div className="space-y-2.5">
                  <div className="rounded-lg bg-obsidian/70 border border-white/10 p-3 flex items-center gap-2.5 text-steel-200">
                    <Bot className="w-5 h-5 text-accent shrink-0" />
                    <span>{overview.assistant.disclaimer}</span>
                  </div>
                  {overview.assistant.findings.map((f, i) => (
                    <div
                      key={i}
                      className={`rounded-lg p-3 border flex gap-2.5 ${
                        f.severity === "error"
                          ? "bg-red-500/10 border-red-500/30 text-red-200"
                          : f.severity === "warning"
                            ? "bg-amber-500/10 border-amber-500/25 text-amber-200"
                            : "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                      }`}
                    >
                      {f.severity === "info" ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : f.severity === "error" ? (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-[11px]">{f.area}: {f.message}</div>
                        <div className="text-[10.5px] opacity-85 mt-0.5">{f.action}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === "checks" && overview && (
                <div className="space-y-2.5">
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 flex gap-2 text-amber-200">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>
                      Ни одна нормативная проверка прочности/устойчивости не помечается как PASS без расчёта в сертифицированном МКЭ-комплексе.
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-obsidian/90 text-steel-400 uppercase text-[10px]">
                        <tr>
                          <th className="px-3 py-2">Код</th>
                          <th className="px-3 py-2">Проверка</th>
                          <th className="px-3 py-2">Норматив</th>
                          <th className="px-3 py-2">Статус</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {overview.engineering_checks.map((c) => (
                          <tr key={c.id} className="hover:bg-white/5">
                            <td className="px-3 py-2 font-mono text-steel-400">{c.id}</td>
                            <td className="px-3 py-2 text-steel-50 font-medium">{c.name}</td>
                            <td className="px-3 py-2 font-mono text-steel-300">{c.norm}</td>
                            <td className="px-3 py-2">
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[9.5px]">
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <div className="h-8 shrink-0 px-5 border-t border-white/5 flex items-center justify-between text-[10px] text-steel-400 bg-obsidian/50">
          <span className="inline-flex items-center gap-1"><Factory className="w-3 h-3" /> STEELFORM 3D v3.0 Platform</span>
          <span>Единый источник истины: Geometry → MBOM → Cost → Drawings → IFC4</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
