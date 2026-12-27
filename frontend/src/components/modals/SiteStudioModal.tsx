"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  FileDown,
  Image as ImageIcon,
  Info,
  Mountain,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { applyCameraPose, captureSceneSnapshot, getCurrentCameraPose } from "@/components/scene/BuildingScene";
import { API_BASE } from "@/lib/api";
import { applyTerrainBrush, parsePngHeightmap, TERRAIN_MATERIAL_COLORS } from "@/lib/terrainEngine";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";
import type { CameraPreset } from "@/types/building";
import type {
  ExtendedAssetDTO,
  HdriPresetDTO,
  HdriPresetId,
  QualityTier,
  Season,
  SiteAssetKind,
  SiteScenarioDTO,
  TerrainMaterial,
  TerrainPreset,
  TimeOfDay,
  WeatherMode,
} from "@/types/site";

type SiteTab = "scenarios" | "env" | "terrain" | "assets" | "pbr" | "cameras" | "presentation" | "ai";

interface InspectFinding {
  severity: "error" | "warning" | "info";
  affected_object?: string;
  message: string;
  explanation?: string;
  suggested_action?: string;
  verification_status?: string;
}

export function SiteStudioModal({ onClose }: { onClose: () => void }) {
  const site = useSiteStore();
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const applyPreset = useConfigStore((s) => s.applyPreset);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const setCameraPreset = useConfigStore((s) => s.setCameraPreset);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [tab, setTab] = useState<SiteTab>("scenarios");
  const [scenarios, setScenarios] = useState<SiteScenarioDTO[]>([]);
  const [hdriList, setHdriList] = useState<HdriPresetDTO[]>([]);
  const [extAssets, setExtAssets] = useState<ExtendedAssetDTO[]>([]);
  const [envVariants, setEnvVariants] = useState<Array<{ id: string; name: string; description: string; patch: Record<string, string> }>>([]);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetCat, setAssetCat] = useState("all");

  // Terrain brush state
  const [brushMode, setBrushMode] = useState<"raise" | "lower" | "flatten" | "smooth">("raise");
  const [terrainReport, setTerrainReport] = useState<{ min_m: number; max_m: number; max_slope_deg: number; findings: InspectFinding[]; disclaimer: string } | null>(null);

  // Camera & presentation state
  const [camName, setCamName] = useState("Ракурс заказчика");
  const [pdfBusy, setPdfBusy] = useState(false);

  // AI & Inspector state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLog, setAiLog] = useState<string | null>(null);
  const [pendingOps, setPendingOps] = useState<Array<Record<string, unknown>> | null>(null);
  const [pendingPlan, setPendingPlan] = useState<string[]>([]);
  const [inspectFilter, setInspectFilter] = useState<"all" | "error" | "warning" | "info">("all");
  const [inspectReport, setInspectReport] = useState<{
    out_of_bounds: number;
    overlaps: number;
    errors?: number;
    findings: InspectFinding[];
    disclaimer: string;
  } | null>(null);

  const hdriInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const hmInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/v4/scenarios`).then((r) => r.json()).then((d) => setScenarios(d.scenarios || [])).catch(() => {});
    fetch(`${API_BASE}/api/v4/hdri`).then((r) => r.json()).then((d) => setHdriList(d.environments || [])).catch(() => {});
    fetch(`${API_BASE}/api/v4/assets/extended`).then((r) => r.json()).then((d) => setExtAssets(Object.values(d.assets || {}))).catch(() => {});
    fetch(`${API_BASE}/api/v4/ai/environment-variants`).then((r) => r.json()).then((d) => setEnvVariants(d.variants || [])).catch(() => {});
  }, []);

  const filteredAssets = useMemo(() => {
    return extAssets.filter((a) => {
      const catOk = assetCat === "all" || a.category === assetCat;
      const q = assetSearch.trim().toLowerCase();
      const qOk = !q || a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [extAssets, assetCat, assetSearch]);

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

  const handleHdriUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    site.setCustomHdriFile(file, null);
    pushToast("success", `Загружается HDRI: ${file.name}`);
  };

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    site.addAsset("custom_glb", 16, 22, "#F59E0B", { glb_url: url, glb_name: file.name, scale: 1 });
    pushToast("success", `Добавлена модель GLB: ${file.name}`);
  };

  const handleHeightmapUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const hm = await parsePngHeightmap(file, site.terrain.grid_size, 6.0);
      site.setTerrainHeightmap(hm);
      pushToast("success", `Heightmap загружена: ${file.name}`);
    } catch {
      pushToast("error", "Не удалось разобрать PNG heightmap");
    }
  };

  const handleTerrainCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    const next = applyTerrainBrush(site.terrain, brushMode, u, v, 0.22, 0.9);
    site.setTerrainHeightmap(next);
  };

  const runTerrainValidation = async () => {
    try {
      const resp = await fetch(`${API_BASE}/api/v4/terrain/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          terrain: { width_m: site.width_m, grid_size: site.terrain.grid_size, heightmap: site.terrain.heightmap },
          building_width_m: config.geometry.width_m,
          building_length_m: config.geometry.length_m,
          assets: site.assets,
        }),
      }).then((r) => r.json());
      setTerrainReport(resp);
    } catch {
      pushToast("error", "Ошибка валидации рельефа");
    }
  };

  const runAiCommand = async () => {
    if (!aiPrompt.trim()) return;
    try {
      const resp = await fetch(`${API_BASE}/api/v4/ai/site-command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: aiPrompt,
          context: {
            building_width_m: config.geometry.width_m,
            building_length_m: config.geometry.length_m,
            site_width_m: site.width_m,
            site_length_m: site.length_m,
            season: site.season,
            weather: site.weather,
          },
        }),
      }).then((r) => r.json());
      setAiLog(resp.message);

      if (resp.requires_confirmation && resp.operations?.length) {
        setPendingOps(resp.operations);
        setPendingPlan(resp.preview_plan || []);
      } else if (resp.operations?.length) {
        applyOpsNow(resp.operations);
      }
      setAiPrompt("");
    } catch {
      setAiLog("Ошибка связи с AI Site Assistant (порт 8000).");
    }
  };

  const applyOpsNow = (ops: Array<Record<string, unknown>>) => {
    site.applyAiOperations(ops);
    const camOp = ops.find((o) => o.op === "set_camera");
    if (camOp?.preset) setCameraPreset(String(camOp.preset) as CameraPreset);
    const tabOp = ops.find((o) => o.op === "open_tab");
    if (tabOp?.tab === "presentation") setTab("presentation");
    setPendingOps(null);
    setPendingPlan([]);
    pushToast("success", "AI-операции применены к сцене");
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

  const exportImage = (mime: "image/png" | "image/jpeg") => {
    const dataUrl = captureSceneSnapshot(mime, 0.94);
    if (!dataUrl) {
      pushToast("error", "Не удалось сделать снимок 3D-сцены");
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `steelform_v41_${site.season}_${site.time_of_day}.${mime === "image/png" ? "png" : "jpg"}`;
    a.click();
    pushToast("success", `Экспортирован ${mime === "image/png" ? "PNG" : "JPEG"}`);
  };

  const exportClientPdf = async () => {
    setPdfBusy(true);
    try {
      const snap = captureSceneSnapshot("image/jpeg", 0.9);
      const res = await fetch(`${API_BASE}/api/v4/presentation/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_name: config.project_name,
          version: "4.1.0",
          dimensions_text: `${config.geometry.length_m}×${config.geometry.width_m}×${config.geometry.eave_height_m} м`,
          area_text: `${(config.geometry.length_m * config.geometry.width_m).toFixed(0)} м²`,
          steel_mass_text: result?.summary?.steel_mass_tons ? `${result.summary.steel_mass_tons.toFixed(2)} т` : "—",
          season: site.season,
          time_of_day: site.time_of_day,
          hdri_name: site.hdri.custom_name || site.hdri.preset,
          image_data_url: snap,
        }),
      });
      if (!res.ok) throw new Error("PDF error");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "steelform_presentation_v41.pdf";
      a.click();
      URL.revokeObjectURL(url);
      pushToast("success", "PDF-презентация для клиента сформирована");
    } catch {
      pushToast("error", "Ошибка генерации PDF-презентации");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleSaveCurrentCamera = () => {
    const pose = getCurrentCameraPose();
    if (!pose) return;
    site.saveCamera({
      id: `cam-${Date.now()}`,
      name: camName.trim() || "Камера",
      position: pose.position,
      target: pose.target,
      fov: pose.fov,
    });
    pushToast("success", `Камера «${camName}» сохранена`);
  };

  const filteredFindings = (inspectReport?.findings || []).filter((f) => inspectFilter === "all" || f.severity === inspectFilter);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.97, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-panel border border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-steel-50">Site & Environment Studio v4.1</h2>
            <button
              onClick={() => exportImage("image/png")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent/15 border border-accent/35 text-accent text-[10.5px] font-medium hover:bg-accent/25"
            >
              <Camera className="w-3 h-3" /> Снимок PNG
            </button>
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="p-1 text-steel-400 hover:text-steel-50"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 pt-3 pb-2 border-b border-white/5">
          {(
            [
              ["scenarios", "Сценарии (5)"],
              ["env", "HDRI / Среда"],
              ["terrain", "Рельеф"],
              ["assets", `Ассеты (${extAssets.length || 27})`],
              ["pbr", "Материалы"],
              ["cameras", "Камеры"],
              ["presentation", "Презентация"],
              ["ai", "AI и Инспектор"],
            ] as Array<[SiteTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition ${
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
          {/* TAB 1: SCENARIOS */}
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

          {/* TAB 2: HDRI / ENVIRONMENT / WEATHER / SEASON */}
          {tab === "env" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-steel-200 cursor-pointer">
                  <input type="checkbox" checked={site.hdri.enabled} onChange={(e) => site.setHdri({ enabled: e.target.checked })} className="accent-orange-500" />
                  Включить HDRI / PMREM окружение
                </label>
                <div className="flex items-center gap-2">
                  <input ref={hdriInputRef} type="file" accept=".hdr,.exr" onChange={handleHdriUpload} className="hidden" />
                  <button onClick={() => hdriInputRef.current?.click()} className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/15 border border-white/15 text-steel-100 inline-flex items-center gap-1.5 text-[11px]">
                    <Upload className="w-3.5 h-3.5" /> Загрузить .HDR / .EXR
                  </button>
                </div>
              </div>
              {site.customHdriError && <div className="text-[11px] text-red-400">{site.customHdriError}</div>}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {hdriList.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => site.setHdri({ enabled: true, preset: h.id as HdriPresetId, exposure: h.default_exposure })}
                    className={`text-left p-2 rounded-lg border transition ${
                      site.hdri.preset === h.id ? "border-accent bg-accent/10" : "border-white/10 bg-obsidian/70 hover:border-white/25"
                    }`}
                  >
                    <div
                      className="h-8 rounded mb-1.5 border border-white/10"
                      style={{ background: `linear-gradient(180deg, ${h.zenith_color} 0%, ${h.horizon_color} 60%, ${h.ground_color} 100%)` }}
                    />
                    <div className="text-[10.5px] font-medium text-steel-100 truncate">{h.name}</div>
                    <div className="text-[9px] text-steel-400 truncate">{h.file_type} · CC0</div>
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-4 gap-3 text-[11px]">
                <label className="space-y-1">
                  <span className="text-steel-300">Поворот: {site.hdri.rotation_deg}°</span>
                  <input type="range" min={0} max={360} value={site.hdri.rotation_deg} onChange={(e) => site.setHdri({ rotation_deg: Number(e.target.value) })} className="w-full accent-orange-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-steel-300">Интенсивность: {site.hdri.intensity.toFixed(2)}</span>
                  <input type="range" min={0.1} max={2.5} step={0.05} value={site.hdri.intensity} onChange={(e) => site.setHdri({ intensity: Number(e.target.value) })} className="w-full accent-orange-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-steel-300">Экспозиция: {site.hdri.exposure.toFixed(2)}</span>
                  <input type="range" min={0.4} max={2.0} step={0.02} value={site.hdri.exposure} onChange={(e) => site.setHdri({ exposure: Number(e.target.value) })} className="w-full accent-orange-500" />
                </label>
                <label className="space-y-1">
                  <span className="text-steel-300">Размытие фона: {site.hdri.blur.toFixed(2)}</span>
                  <input type="range" min={0} max={0.6} step={0.02} value={site.hdri.blur} onChange={(e) => site.setHdri({ blur: Number(e.target.value) })} className="w-full accent-orange-500" />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["summer", "autumn", "winter", "spring"] as Season[]).map((sn) => (
                  <button key={sn} onClick={() => site.setSeason(sn)} className={`py-1.5 rounded border text-[11px] font-medium ${site.season === sn ? "bg-accent/15 border-accent text-accent" : "bg-obsidian/70 border-white/10 text-steel-200"}`}>
                    {sn === "summer" ? "Лето" : sn === "autumn" ? "Осень" : sn === "winter" ? "Зима" : "Весна"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
                {(["morning", "noon", "afternoon", "golden", "sunset", "blue_hour", "night"] as TimeOfDay[]).map((t) => (
                  <button key={t} onClick={() => site.setTimeOfDay(t)} className={`py-1.5 rounded border text-[10.5px] ${site.time_of_day === t ? "bg-accent/15 border-accent text-accent" : "bg-obsidian/70 border-white/10 text-steel-200"}`}>
                    {t === "morning" ? "Утро" : t === "noon" ? "Полдень" : t === "afternoon" ? "День" : t === "golden" ? "Golden" : t === "sunset" ? "Закат" : t === "blue_hour" ? "Blue" : "Ночь"}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
                {(["clear", "cloudy", "overcast", "light_rain", "heavy_rain", "snowfall", "fog"] as WeatherMode[]).map((w) => (
                  <button key={w} onClick={() => site.setWeather(w)} className={`py-1.5 rounded border text-[10.5px] ${site.weather === w ? "bg-sky-500/20 border-sky-400 text-sky-300" : "bg-obsidian/70 border-white/10 text-steel-300"}`}>
                    {w === "clear" ? "Ясно" : w === "cloudy" ? "Облака" : w === "overcast" ? "Пасмурно" : w === "light_rain" ? "Дождь" : w === "heavy_rain" ? "Ливень" : w === "snowfall" ? "Снегопад" : "Туман"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: TERRAIN EDITOR */}
          {tab === "terrain" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 items-center">
                {(["flat", "gentle_slope", "hills", "basin"] as TerrainPreset[]).map((p) => (
                  <button key={p} onClick={() => site.setTerrainPreset(p)} className={`px-3 py-1.5 rounded border text-[11px] ${site.terrain.preset === p ? "bg-accent/15 border-accent text-accent" : "bg-obsidian/70 border-white/10 text-steel-200"}`}>
                    {p === "flat" ? "Плоский" : p === "gentle_slope" ? "Уклон" : p === "hills" ? "Холмы" : "Котлован"}
                  </button>
                ))}
                <input ref={hmInputRef} type="file" accept="image/png,image/jpeg" onChange={handleHeightmapUpload} className="hidden" />
                <button onClick={() => hmInputRef.current?.click()} className="px-3 py-1.5 rounded bg-white/10 border border-white/15 text-steel-100 inline-flex items-center gap-1 text-[11px]">
                  <Upload className="w-3.5 h-3.5" /> PNG Heightmap
                </button>
                <label className="flex items-center gap-1.5 text-[11px] text-steel-300 ml-auto cursor-pointer">
                  <input type="checkbox" checked={site.terrain.show_height_map} onChange={(e) => site.setShowHeightMap(e.target.checked)} className="accent-orange-500" />
                  Карта высот
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <div className="flex gap-1.5 text-[11px]">
                    {(["raise", "lower", "flatten", "smooth"] as const).map((bm) => (
                      <button key={bm} onClick={() => setBrushMode(bm)} className={`px-2.5 py-1 rounded border ${brushMode === bm ? "bg-emerald-500/20 border-emerald-400 text-emerald-300" : "bg-obsidian border-white/10 text-steel-300"}`}>
                        {bm === "raise" ? "Поднять" : bm === "lower" ? "Опустить" : bm === "flatten" ? "Выровнять" : "Сгладить"}
                      </button>
                    ))}
                  </div>
                  <div
                    onClick={handleTerrainCanvasClick}
                    className="relative w-full h-44 rounded-lg border border-white/15 cursor-crosshair overflow-hidden grid"
                    style={{ gridTemplateColumns: `repeat(${site.terrain.grid_size}, 1fr)` }}
                    title="Кликните на карту высот для редактирования рельефа кистью"
                  >
                    {site.terrain.heightmap.map((h, i) => {
                      const t = Math.min(1, Math.max(0, (h + 4) / 8));
                      const hue = Math.round(220 - t * 210);
                      return <div key={i} style={{ backgroundColor: `hsl(${hue}, 55%, 45%)` }} />;
                    })}
                  </div>
                  <div className="text-[10px] text-steel-400 inline-flex items-center gap-1"><Mountain className="w-3 h-3" /> Кликните по сетке, чтобы применить кисть «{brushMode}».</div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-steel-300">Покрытие участка</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(TERRAIN_MATERIAL_COLORS) as TerrainMaterial[]).map((mat) => (
                        <button
                          key={mat}
                          onClick={() => site.setTerrainMaterial(mat)}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded border text-[10.5px] ${site.terrain.material === mat ? "border-accent bg-accent/10 text-accent" : "border-white/10 bg-obsidian/70 text-steel-200"}`}
                        >
                          <span className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: TERRAIN_MATERIAL_COLORS[mat].color }} />
                          {TERRAIN_MATERIAL_COLORS[mat].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button onClick={runTerrainValidation} className="w-full py-2 rounded bg-white/10 hover:bg-white/15 border border-white/15 text-steel-100 text-[11px]">
                    Проверить рельеф (высоты и уклоны)
                  </button>
                  {terrainReport && (
                    <div className="rounded bg-obsidian/80 border border-white/10 p-2.5 text-[10.5px] space-y-1">
                      <div className="font-mono text-accent">Мин: {terrainReport.min_m} м · Макс: {terrainReport.max_m} м · Уклон: {terrainReport.max_slope_deg}°</div>
                      {terrainReport.findings.map((f, i) => <div key={i} className="text-steel-200">• {f.message}</div>)}
                      <div className="text-[9.5px] text-steel-400">{terrainReport.disclaimer}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXTENDED ASSETS + GLB UPLOAD */}
          {tab === "assets" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 items-center">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-steel-400 absolute left-2.5 top-2.5" />
                  <input value={assetSearch} onChange={(e) => setAssetSearch(e.target.value)} placeholder="Поиск техники и объектов..." className="w-full pl-8 pr-3 py-1.5 rounded bg-obsidian border border-white/10 text-steel-100 text-xs outline-none focus:border-accent" />
                </div>
                <select value={assetCat} onChange={(e) => setAssetCat(e.target.value)} className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-xs text-steel-100">
                  <option value="all">Все категории</option>
                  <option value="agriculture">Сельхозтехника</option>
                  <option value="industrial">Спецтехника</option>
                  <option value="transport">Транспорт</option>
                  <option value="infrastructure">Инфраструктура</option>
                  <option value="vegetation">Растительность</option>
                </select>
                <input ref={glbInputRef} type="file" accept=".glb,.gltf" onChange={handleGlbUpload} className="hidden" />
                <button onClick={() => glbInputRef.current?.click()} className="px-3 py-1.5 rounded bg-accent/15 border border-accent/40 text-accent font-medium inline-flex items-center gap-1.5 text-[11px]">
                  <Upload className="w-3.5 h-3.5" /> Загрузить .GLB / .glTF
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {filteredAssets.map((ab) => (
                  <button
                    key={ab.id}
                    onClick={() => {
                      const rx = Number(((Math.random() - 0.5) * 44).toFixed(1));
                      const rz = Number((22 + Math.random() * 14).toFixed(1));
                      site.addAsset(ab.id as SiteAssetKind, rx, rz, ab.default_color);
                      pushToast("success", `Добавлено: ${ab.name}`);
                    }}
                    className="text-left p-2 rounded-lg bg-obsidian/80 hover:bg-accent/15 border border-white/10 hover:border-accent/40 transition"
                  >
                    <div className="text-[11px] font-medium text-steel-100 truncate">+ {ab.name}</div>
                    <div className="text-[9.5px] font-mono text-steel-400">{ab.w}×{ab.l}×{ab.h} м · ориент.</div>
                  </button>
                ))}
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {site.assets.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-obsidian/80 border border-white/10 px-3 py-1 text-[10.5px]">
                    <span className="font-mono text-accent">{a.glb_name ? `GLB: ${a.glb_name}` : a.kind}</span>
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

          {/* TAB 5: PBR MATERIALS */}
          {tab === "pbr" && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-obsidian/80 border border-white/10 space-y-3">
                  <div className="text-xs font-semibold text-steel-100">PBR-параметры поверхности участка</div>
                  <label className="block space-y-1 text-[11px]">
                    <span className="text-steel-300">Шероховатость (Roughness): {site.ground_pbr.roughness.toFixed(2)}</span>
                    <input type="range" min={0.1} max={1.0} step={0.02} value={site.ground_pbr.roughness} onChange={(e) => site.setGroundPbr({ roughness: Number(e.target.value) })} className="w-full accent-orange-500" />
                  </label>
                  <label className="block space-y-1 text-[11px]">
                    <span className="text-steel-300">Металличность (Metalness): {site.ground_pbr.metalness.toFixed(2)}</span>
                    <input type="range" min={0.0} max={0.95} step={0.02} value={site.ground_pbr.metalness} onChange={(e) => site.setGroundPbr({ metalness: Number(e.target.value) })} className="w-full accent-orange-500" />
                  </label>
                </div>
                <div className="p-3.5 rounded-xl bg-obsidian/80 border border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-steel-100">Цвета панелей здания</div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <label className="flex items-center gap-2">Стены: <input type="color" value={config.panels.wall.color_hex} onChange={(e) => updateConfig((c) => { c.panels.wall.color_hex = e.target.value; return c; }, "Wall color")} /></label>
                    <label className="flex items-center gap-2">Кровля: <input type="color" value={config.panels.roof.color_hex} onChange={(e) => updateConfig((c) => { c.panels.roof.color_hex = e.target.value; return c; }, "Roof color")} /></label>
                  </div>
                  <p className="text-[10px] text-steel-400">Общие материалы применяются ко всей сцене с поддержкой HDRI-отражений (PMREM).</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: CAMERAS */}
          {tab === "cameras" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ["top", "Вид сверху (Aerial)"],
                  ["iso", "Изометрия"],
                  ["front", "Главный фасад"],
                  ["right", "Боковой фасад"],
                  ["back", "Тыльный фасад"],
                  ["human_eye", "Уровень глаз (1.7м)"],
                  ["road_approach", "Подъезд по дороге"],
                  ["parking_view", "Вид с парковки"],
                ].map(([preset, label]) => (
                  <button
                    key={preset}
                    onClick={() => {
                      setCameraPreset(preset as CameraPreset);
                      onClose();
                    }}
                    className="py-2 px-2.5 rounded-lg bg-obsidian/80 hover:bg-accent/15 border border-white/10 hover:border-accent/40 text-steel-100 text-[11px] transition"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={camName} onChange={(e) => setCamName(e.target.value)} placeholder="Название камеры" className="flex-1 bg-obsidian border border-white/10 rounded px-3 py-1.5 text-steel-100 text-xs" />
                <button onClick={handleSaveCurrentCamera} className="px-3 py-1.5 rounded bg-accent text-obsidian font-semibold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Сохранить текущую</button>
              </div>
              <div className="space-y-1.5">
                {site.saved_cameras.map((cam) => (
                  <div key={cam.id} className="flex items-center justify-between rounded bg-obsidian/80 border border-white/10 px-3 py-1.5">
                    <button onClick={() => { applyCameraPose(cam.position, cam.target, cam.fov); onClose(); }} className="text-accent hover:underline font-medium">
                      {cam.name} <span className="text-[10px] font-mono text-steel-400">({cam.position.join(", ")})</span>
                    </button>
                    <button onClick={() => site.removeCamera(cam.id)} className="text-steel-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: PRESENTATION & GRAPHICS */}
          {tab === "presentation" && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-2">
                <button onClick={() => exportImage("image/png")} className="py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-steel-100 inline-flex items-center justify-center gap-2">
                  <ImageIcon className="w-4 h-4" /> Экспорт PNG
                </button>
                <button onClick={() => exportImage("image/jpeg")} className="py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-steel-100 inline-flex items-center justify-center gap-2">
                  <ImageIcon className="w-4 h-4" /> Экспорт JPEG
                </button>
                <button onClick={exportClientPdf} disabled={pdfBusy} className="py-2.5 px-3 rounded-lg bg-accent hover:bg-accent-hover text-obsidian font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60">
                  <FileDown className="w-4 h-4" /> {pdfBusy ? "Генерация..." : "PDF-презентация"}
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-obsidian/80 border border-white/10 space-y-2">
                <div className="text-xs font-semibold text-steel-100">Профиль графики (Rendering Quality)</div>
                <div className="grid grid-cols-4 gap-2">
                  {(["low", "medium", "high", "ultra"] as QualityTier[]).map((q) => (
                    <button key={q} onClick={() => site.setQuality(q)} className={`py-1.5 rounded border text-[11px] uppercase font-mono ${site.quality === q ? "bg-accent/15 border-accent text-accent" : "border-white/10 text-steel-300"}`}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10.5px] font-mono">
                <div className="p-2.5 rounded bg-obsidian/80 border border-white/10">Draw Calls: <span className="text-accent">{site.renderStats.drawCalls}</span></div>
                <div className="p-2.5 rounded bg-obsidian/80 border border-white/10">Triangles: <span className="text-accent">{site.renderStats.triangles.toLocaleString()}</span></div>
                <div className="p-2.5 rounded bg-obsidian/80 border border-white/10">Geometries: <span className="text-accent">{site.renderStats.geometries}</span></div>
                <div className="p-2.5 rounded bg-obsidian/80 border border-white/10">Textures: <span className="text-accent">{site.renderStats.textures}</span></div>
              </div>
              <p className="text-[10px] text-steel-400">Экспортируется реальный WebGL-снимок сцены (ACES Filmic + PMREM HDRI). Не является offline path-traced рендером.</p>
            </div>
          )}

          {/* TAB 8: AI STUDIO & INSPECTOR */}
          {tab === "ai" && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runAiCommand()}
                  placeholder="Например: Покажи объект зимой и добавь деревья по периметру"
                  className="flex-1 bg-obsidian border border-white/15 rounded-md px-3 py-2 text-xs text-steel-50 outline-none focus:border-accent"
                />
                <button onClick={runAiCommand} className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold inline-flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Выполнить
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {["Покажи объект зимой", "Добавь HDRI летнего неба", "Добавь парковку на 15 автомобилей", "Добавь деревья по периметру", "Покажи здание с уровня человеческого роста", "Синий час"].map((ex) => (
                  <button key={ex} onClick={() => setAiPrompt(ex)} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-steel-300">{ex}</button>
                ))}
              </div>
              {aiLog && (
                <div className="rounded-lg bg-accent/10 border border-accent/30 p-3 flex items-center gap-2 text-steel-50">
                  <Bot className="w-4 h-4 text-accent shrink-0" />
                  <span>{aiLog}</span>
                </div>
              )}
              {pendingOps && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-400/40 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300">Предпросмотр плана AI (требуется подтверждение):</div>
                  <ul className="text-[11px] text-steel-200 list-disc list-inside">{pendingPlan.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  <div className="flex gap-2">
                    <button onClick={() => applyOpsNow(pendingOps)} className="px-3 py-1 rounded bg-accent text-obsidian font-semibold text-[11px]">Применить план</button>
                    <button onClick={() => { setPendingOps(null); setPendingPlan([]); }} className="px-3 py-1 rounded bg-white/10 text-steel-200 text-[11px]">Отмена</button>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-2 pt-1">
                {envVariants.map((v) => (
                  <button key={v.id} onClick={() => { site.loadSite({ season: v.patch.season as Season, weather: v.patch.weather as WeatherMode, time_of_day: v.patch.time_of_day as TimeOfDay, quality: v.patch.quality as QualityTier, hdri: { ...site.hdri, enabled: true, preset: v.patch.hdri_preset as HdriPresetId } }); pushToast("success", v.name); }} className="text-left p-2.5 rounded-lg bg-obsidian/80 hover:bg-accent/10 border border-white/10 text-[10.5px]">
                    <div className="font-semibold text-steel-100 flex items-center gap-1"><Sparkles className="w-3 h-3 text-accent" /> {v.name}</div>
                    <div className="text-steel-400 mt-0.5">{v.description}</div>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button onClick={runInspector} className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/15 border border-white/10 text-steel-50 text-xs">
                    Запустить AI Site Inspector v4.1
                  </button>
                  {inspectReport && (
                    <div className="flex gap-1 text-[10px]">
                      {(["all", "error", "warning", "info"] as const).map((f) => (
                        <button key={f} onClick={() => setInspectFilter(f)} className={`px-2 py-1 rounded border ${inspectFilter === f ? "border-accent text-accent" : "border-white/10 text-steel-400"}`}>{f}</button>
                      ))}
                    </div>
                  )}
                </div>
                {inspectReport && (
                  <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3 space-y-1.5 max-h-44 overflow-y-auto">
                    {filteredFindings.map((f, i) => (
                      <div key={i} className={`flex items-start gap-2 text-[11px] ${f.severity === "error" ? "text-red-400" : f.severity === "warning" ? "text-amber-300" : "text-emerald-400"}`}>
                        {f.severity === "info" ? <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : f.severity === "warning" ? <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                        <div>
                          <div>{f.message}</div>
                          {f.suggested_action && <div className="text-[9.5px] text-steel-400">Рекомендация: {f.suggested_action}</div>}
                        </div>
                      </div>
                    ))}
                    <p className="text-[10px] text-steel-400 pt-1">{inspectReport.disclaimer}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
