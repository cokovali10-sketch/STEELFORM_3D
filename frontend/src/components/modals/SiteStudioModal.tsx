"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { captureSceneSnapshot } from "@/components/scene/BuildingScene";
import { API_BASE } from "@/lib/api";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";
import type { Season, SiteAssetKind, SiteScenarioDTO, TerrainMode, TimeOfDay } from "@/types/site";

type SiteTab = "scenarios" | "env" | "roads" | "assets" | "ai";

const ASSET_BTNS: Array<{ kind: SiteAssetKind; label: string; color: string }> = [
  { kind: "tractor", label: "Трактор", color: "#16A34A" },
  { kind: "trailer", label: "Сельхозприцеп", color: "#CA8A04" },
  { kind: "silo", label: "Силос", color: "#CBD5E1" },
  { kind: "forklift", label: "Погрузчик", color: "#F59E0B" },
  { kind: "crane_truck", label: "Автокран", color: "#EAB308" },
  { kind: "semi_truck", label: "Фура 16.5м", color: "#F1F5F9" },
  { kind: "cargo_truck", label: "Грузовик", color: "#E2E8F0" },
  { kind: "sedan", label: "Седан", color: "#2563EB" },
  { kind: "suv", label: "SUV", color: "#1E293B" },
  { kind: "container", label: "Контейнер 40ft", color: "#1E40AF" },
  { kind: "lamp_post", label: "Фонарь", color: "#475569" },
  { kind: "fence_segment", label: "Забор 12м", color: "#64748B" },
  { kind: "tree_deciduous", label: "Листв. дерево", color: "#2F855A" },
  { kind: "tree_conifer", label: "Хвойное дерево", color: "#1F5E3B" },
];

export function SiteStudioModal({ onClose }: { onClose: () => void }) {
  const site = useSiteStore();
  const config = useConfigStore((s) => s.config);
  const applyPreset = useConfigStore((s) => s.applyPreset);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const setCameraPreset = useConfigStore((s) => s.setCameraPreset);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [tab, setTab] = useState<SiteTab>("scenarios");
  const [scenarios, setScenarios] = useState<SiteScenarioDTO[]>([]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLog, setAiLog] = useState<string | null>(null);
  const [inspectReport, setInspectReport] = useState<{
    out_of_bounds: number;
    overlaps: number;
    findings: Array<{ severity: string; message: string }>;
    disclaimer: string;
  } | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/v4/scenarios`)
      .then((r) => r.json())
      .then((d) => setScenarios(d.scenarios || []))
      .catch(() => {});
  }, []);

  const loadScenario = (sc: SiteScenarioDTO) => {
    applyPreset(sc.building_preset);
    updateConfig((c) => {
      c.project_name = sc.building_override.project_name;
      c.geometry.length_m = sc.building_override.length_m;
      c.geometry.width_m = sc.building_override.width_m;
      c.geometry.eave_height_m = sc.building_override.eave_height_m;
      c.geometry.ridge_height_m = sc.building_override.ridge_height_m;
      c.panels.wall.color_hex = sc.building_override.wall_color;
      c.panels.roof.color_hex = sc.building_override.roof_color;
      return c;
    }, sc.name);
    site.loadSite(sc.site);
    pushToast("success", `Загружен ${sc.name}`);
    onClose();
  };

  const runAiCommand = async () => {
    if (!aiPrompt.trim()) return;
    try {
      const resp = await fetch(`${API_BASE}/api/v4/ai/site-command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      }).then((r) => r.json());
      setAiLog(resp.message);
      if (resp.operations?.length) {
        site.applyAiOperations(resp.operations);
        const camOp = resp.operations.find((o: Record<string, unknown>) => o.op === "set_camera");
        if (camOp?.preset) setCameraPreset(camOp.preset);
        pushToast("success", "AI-операции применены к сцене");
      }
      setAiPrompt("");
    } catch {
      setAiLog("Ошибка связи с AI Site Assistant (порт 8000).");
    }
  };

  const runInspector = async () => {
    const resp = await fetch(`${API_BASE}/api/v4/site/inspect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        site: { width_m: site.width_m, length_m: site.length_m, assets: site.assets },
        building_width_m: config.geometry.width_m,
        building_length_m: config.geometry.length_m,
      }),
    }).then((r) => r.json());
    setInspectReport(resp);
  };

  const exportPresentationPng = () => {
    const dataUrl = captureSceneSnapshot();
    if (!dataUrl) {
      pushToast("error", "Не удалось сделать снимок 3D-сцены");
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `steelform-v4-${site.season}-${site.time_of_day}.png`;
    a.click();
    pushToast("success", "Презентационный снимок PNG сохранён");
  };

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
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-graphite border border-white/12 shadow-2xl overflow-hidden"
      >
        <div className="h-12 shrink-0 px-5 border-b border-white/10 flex items-center justify-between bg-obsidian/70">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-steel-50">Site & Environment Studio v4.0</h2>
            <button
              onClick={exportPresentationPng}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent/15 border border-accent/35 text-accent text-[10.5px] font-medium hover:bg-accent/25"
            >
              <Camera className="w-3 h-3" /> Снимок PNG
            </button>
          </div>
          <button onClick={onClose} className="p-1 text-steel-400 hover:text-steel-50"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 pt-3 pb-2 border-b border-white/5">
          {(
            [
              ["scenarios", "Сценарии (5 объектов)"],
              ["env", "Участок, Сезон, Свет"],
              ["roads", "Дороги и парковка"],
              ["assets", "Техника и объекты"],
              ["ai", "AI-Дизайнер участка"],
            ] as Array<[SiteTab, string]>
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
          {tab === "scenarios" && (
            <div className="grid sm:grid-cols-2 gap-3">
              {scenarios.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => loadScenario(sc)}
                  className="text-left p-4 rounded-xl bg-obsidian/80 hover:bg-panelHover border border-white/10 hover:border-accent/50 transition space-y-1.5"
                >
                  <div className="text-xs font-semibold text-steel-50">{sc.name}</div>
                  <div className="text-[11px] text-steel-400 leading-snug">{sc.description}</div>
                  <div className="flex gap-2 text-[10px] font-mono text-accent pt-1">
                    <span>{sc.site.season}</span> · <span>{sc.site.time_of_day}</span> · <span>{sc.site.assets.length} объектов</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === "env" && (
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-steel-200 cursor-pointer">
                <input type="checkbox" checked={site.enabled} onChange={(e) => site.setEnabled(e.target.checked)} className="accent-orange-500" />
                Отображать участок, дороги, транспорт и окружение в 3D
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["summer", "autumn", "winter", "spring"] as Season[]).map((sn) => (
                  <button
                    key={sn}
                    onClick={() => site.setSeason(sn)}
                    className={`py-2 rounded-md border font-medium transition ${
                      site.season === sn ? "bg-accent/15 border-accent text-accent" : "bg-obsidian/70 border-white/10 text-steel-200"
                    }`}
                  >
                    {sn === "summer" ? "Лето" : sn === "autumn" ? "Осень" : sn === "winter" ? "Зима" : "Весна"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(["morning", "noon", "evening", "golden", "sunset", "night"] as TimeOfDay[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => site.setTimeOfDay(t)}
                    className={`py-1.5 rounded-md border text-[11px] transition ${
                      site.time_of_day === t ? "bg-accent/15 border-accent text-accent" : "bg-obsidian/70 border-white/10 text-steel-200"
                    }`}
                  >
                    {t === "morning" ? "Утро" : t === "noon" ? "Полдень" : t === "evening" ? "Вечер" : t === "golden" ? "Golden" : t === "sunset" ? "Закат" : "Ночь"}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-steel-300">Тип территории</label>
                  <select value={site.terrain_mode} onChange={(e) => site.setTerrainMode(e.target.value as TerrainMode)} className="w-full bg-obsidian border border-white/10 rounded px-3 py-2 text-steel-50">
                    <option value="industrial">Промышленный участок</option>
                    <option value="agricultural">Сельскохозяйственный</option>
                    <option value="flat">Ровная площадка</option>
                    <option value="natural">Природный ландшафт</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-steel-300">Ширина участка (м)</label>
                    <input type="number" min={30} max={240} value={site.width_m} onChange={(e) => site.setTerrainSize(Number(e.target.value) || 90, site.length_m)} className="w-full bg-obsidian border border-white/10 rounded px-2.5 py-2 font-mono text-steel-50" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-steel-300">Длина участка (м)</label>
                    <input type="number" min={30} max={240} value={site.length_m} onChange={(e) => site.setTerrainSize(site.width_m, Number(e.target.value) || 100)} className="w-full bg-obsidian border border-white/10 rounded px-2.5 py-2 font-mono text-steel-50" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "roads" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => site.addRoad({ id: `rd-${Date.now()}`, name: "Асфальтовая дорога", surface: "asphalt", x: 0, z: 36, width_m: 7, length_m: 60, rotation_deg: 90 })} className="px-3 py-1.5 rounded bg-accent text-obsidian font-semibold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Дорога (асфальт)</button>
                <button onClick={() => site.addRoad({ id: `rd-${Date.now()}`, name: "Гравийный подъезд", surface: "gravel", x: 0, z: -32, width_m: 6, length_m: 50, rotation_deg: 90 })} className="px-3 py-1.5 rounded bg-white/10 text-steel-50 inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Дорога (щебень)</button>
                <button onClick={() => site.addParking({ id: `pk-${Date.now()}`, name: "Парковка (легк.)", x: 24, z: 26, width_m: 16, length_m: 10, stall_type: "car", rotation_deg: 0 })} className="px-3 py-1.5 rounded bg-white/10 text-steel-50 inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Парковка</button>
              </div>
              <div className="space-y-1.5">
                {site.roads.map((r) => (
                  <div key={r.id} className="flex justify-between items-center rounded bg-obsidian/80 border border-white/10 px-3 py-2">
                    <span>{r.name} ({r.surface}, {r.width_m}×{r.length_m} м)</span>
                    <button onClick={() => site.removeRoad(r.id)} className="text-steel-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                {site.parking.map((pk) => (
                  <div key={pk.id} className="flex justify-between items-center rounded bg-obsidian/80 border border-white/10 px-3 py-2">
                    <span>{pk.name} ({pk.stall_type}, {pk.width_m}×{pk.length_m} м)</span>
                    <button onClick={() => site.removeParking(pk.id)} className="text-steel-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "assets" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {ASSET_BTNS.map((ab) => (
                  <button
                    key={ab.kind}
                    onClick={() => {
                      const rx = (Math.random() - 0.5) * 44;
                      const rz = 22 + Math.random() * 14;
                      site.addAsset(ab.kind, Number(rx.toFixed(1)), Number(rz.toFixed(1)), ab.color);
                      pushToast("success", `Добавлено: ${ab.label}`);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-obsidian/80 hover:bg-accent/15 border border-white/10 hover:border-accent/40 text-steel-200 text-[11px] transition"
                  >
                    + {ab.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {site.assets.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-obsidian/80 border border-white/10 px-3 py-1.5 text-[11px]">
                    <span className="font-mono text-accent">{a.kind}</span>
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <label>X:<input type="number" value={a.x} onChange={(e) => site.updateAsset(a.id, { x: Number(e.target.value) })} className="w-14 ml-1 bg-obsidian border border-white/10 rounded px-1" /></label>
                      <label>Z:<input type="number" value={a.z} onChange={(e) => site.updateAsset(a.id, { z: Number(e.target.value) })} className="w-14 ml-1 bg-obsidian border border-white/10 rounded px-1" /></label>
                      <button onClick={() => site.removeAsset(a.id)} className="text-steel-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "ai" && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runAiCommand()}
                  placeholder="Например: Покажи объект зимой и добавь парковку на 20 автомобилей"
                  className="flex-1 bg-obsidian border border-white/15 rounded-md px-3 py-2 text-xs text-steel-50 outline-none focus:border-accent"
                />
                <button onClick={runAiCommand} className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold inline-flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Выполнить
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {["Покажи объект зимой", "Добавь парковку на 20 автомобилей", "Добавь трактор и прицеп", "Добавь два грузовика", "Добавь деревья", "Ночь и освещение"].map((ex) => (
                  <button key={ex} onClick={() => setAiPrompt(ex)} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-steel-300">
                    {ex}
                  </button>
                ))}
              </div>
              {aiLog && (
                <div className="rounded-lg bg-accent/10 border border-accent/30 p-3 flex items-center gap-2 text-steel-50">
                  <Bot className="w-4 h-4 text-accent shrink-0" />
                  <span>{aiLog}</span>
                </div>
              )}
              <button onClick={runInspector} className="px-3 py-2 rounded bg-white/10 hover:bg-white/15 border border-white/10 text-steel-50 text-xs">
                Запустить AI Site Inspector (проверка пересечений)
              </button>
              {inspectReport && (
                <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3 space-y-1.5">
                  {inspectReport.findings.map((f, i) => (
                    <div key={i} className={`flex items-center gap-2 text-[11px] ${f.severity === "warning" ? "text-amber-300" : "text-emerald-400"}`}>
                      {f.severity === "warning" ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      <span>{f.message}</span>
                    </div>
                  ))}
                  <p className="text-[10px] text-steel-400 pt-1">{inspectReport.disclaimer}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
