"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, RotateCcw, Scissors } from "lucide-react";
import { useConfigStore } from "@/store/useConfigStore";
import type { CameraPreset, ViewMode } from "@/types/building";

export function BottomBar() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const viewMode = useConfigStore((s) => s.viewMode);
  const setViewMode = useConfigStore((s) => s.setViewMode);
  const setCameraPreset = useConfigStore((s) => s.setCameraPreset);
  const exploded = useConfigStore((s) => s.explodedFactor);
  const setExploded = useConfigStore((s) => s.setExplodedFactor);
  const selected = useConfigStore((s) => s.selectedElement);
  const backendError = useConfigStore((s) => s.backendError);
  const clippingEnabled = useConfigStore((s) => s.clippingEnabled);
  const setClippingEnabled = useConfigStore((s) => s.setClippingEnabled);
  const clippingZ = useConfigStore((s) => s.clippingZ);
  const setClippingZ = useConfigStore((s) => s.setClippingZ);

  const warnings = result?.validation.filter((v) => v.severity === "warning" || v.severity === "error") ?? [];
  const hasErrors = warnings.some((v) => v.severity === "error");

  return (
    <footer className="h-auto min-h-[44px] shrink-0 glass-panel border-x-0 border-b-0 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] z-20">
      {/* Left: dimensions + status + selected element */}
      <div className="flex items-center gap-3 flex-wrap">
        <span
          title={backendError ? `Backend недоступен: ${backendError}` : "Backend расчётное ядро подключено"}
          className={`hidden md:inline-flex items-center gap-1.5 text-[10px] font-mono ${
            backendError ? "text-red-400" : "text-emerald-400"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${backendError ? "bg-red-400" : "bg-emerald-400"}`} />
          {backendError ? "API offline" : "API ok"}
        </span>
        <span className="font-mono text-steel-200">
          {config.geometry.length_m}×{config.geometry.width_m}×{config.geometry.eave_height_m} м
        </span>
        <span className="hidden sm:inline text-white/15">|</span>
        {warnings.length > 0 ? (
          <span
            title={warnings.map((w) => w.message).join("\n")}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
              hasErrors
                ? "bg-red-500/10 border-red-500/30 text-red-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            {warnings.length} предупрежд.
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-3 h-3" /> Расчёт актуален
          </span>
        )}
        {selected && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent/15 border border-accent/30 text-accent font-medium">
            <Info className="w-3 h-3" /> {selected}
          </span>
        )}
      </div>

      {/* Center: view modes + exploded slider */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center rounded-md bg-obsidian/80 border border-white/10 p-0.5">
          {(
            [
              ["full", "Полный"],
              ["frame", "Каркас"],
              ["panels", "Панели"],
              ["transparent", "Прозрачн."],
            ] as Array<[ViewMode, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setViewMode(id)}
              className={`px-2 py-0.5 rounded text-[10px] transition ${
                viewMode === id ? "bg-accent text-obsidian font-semibold" : "text-steel-400 hover:text-steel-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-[10px] text-steel-400">
          <span>Взрыв-схема</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={exploded}
            onChange={(e) => setExploded(parseFloat(e.target.value))}
            className="w-14"
          />
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-[10px]">
          <button
            onClick={() => setClippingEnabled(!clippingEnabled)}
            title="3D-разрез здания (Clipping Plane)"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border transition ${
              clippingEnabled
                ? "bg-accent/20 border-accent text-accent"
                : "bg-white/5 border-white/10 text-steel-300 hover:bg-white/10"
            }`}
          >
            <Scissors className="w-3 h-3" /> Разрез
          </button>
          {clippingEnabled && (
            <input
              type="range"
              min={-config.geometry.length_m / 2}
              max={config.geometry.length_m / 2}
              step={0.5}
              value={clippingZ}
              onChange={(e) => setClippingZ(parseFloat(e.target.value))}
              className="w-16"
            />
          )}
        </div>
      </div>

      {/* Right: camera presets */}
      <div className="flex items-center gap-1">
        {(
          [
            ["iso", "ISO"],
            ["front", "Перед"],
            ["back", "Зад"],
            ["left", "Лев"],
            ["right", "Прав"],
            ["top", "Верх"],
          ] as Array<[CameraPreset, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setCameraPreset(id)}
            className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-steel-200 transition"
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => setCameraPreset("iso")}
          title="Сброс камеры"
          className="p-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-steel-300"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </footer>
  );
}
