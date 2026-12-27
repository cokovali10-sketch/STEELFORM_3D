"use client";

import { create } from "zustand";
import { apiCalculate, apiCreateProject, apiFetchProfiles, apiUpdateProject } from "@/lib/api";
import { BUILDING_PRESETS, CURRENCY_CONVERT_FROM_KZT, DEFAULT_CONFIG, DEFAULT_LAYERS } from "@/lib/defaults";
import type {
  BuildingCalculationResult,
  BuildingConfiguration,
  CameraPreset,
  CurrencyCode,
  LayerVisibility,
  OpeningItem,
  SteelProfileDTO,
  ViewMode,
} from "@/types/building";

export type LeftTab = "geometry" | "structure" | "roof" | "panels" | "loads" | "openings" | "materials" | "drawings";
export type ActiveModal = null | "projects" | "spec" | "export" | "disclaimer" | "presets" | "estimate" | "procurement" | "v3" | "site";
export type ThemeMode = "dark" | "light";

export interface ToastMessage {
  id: string;
  kind: "info" | "success" | "warning" | "error";
  text: string;
}

interface ConfigStore {
  config: BuildingConfiguration;
  result: BuildingCalculationResult | null;
  profiles: SteelProfileDTO[];
  isCalculating: boolean;
  backendError: string | null;
  lastRecalcFields: string[];
  activeProjectId: string | null;
  lastSavedAt: string | null;
  isDirty: boolean;

  // v2.0 Theme, Command Palette, Toasts & Collapsible Panels
  theme: ThemeMode;
  commandOpen: boolean;
  toasts: ToastMessage[];
  toggleTheme: () => void;
  setCommandOpen: (open: boolean) => void;
  pushToast: (kind: ToastMessage["kind"], text: string) => void;
  dismissToast: (id: string) => void;

  // V2 Undo/Redo, Clipping Plane & Variant Comparison
  past: BuildingConfiguration[];
  future: BuildingConfiguration[];
  clippingEnabled: boolean;
  clippingZ: number;
  pinnedVariant: { label: string; config: BuildingConfiguration; result: BuildingCalculationResult } | null;

  // UI & 3D view state
  leftTab: LeftTab;
  activeModal: ActiveModal;
  viewMode: ViewMode;
  explodedFactor: number;
  selectedElement: string | null;
  layers: LayerVisibility;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  mobileLeftOpen: boolean;
  mobileRightOpen: boolean;

  // Actions
  undo: () => void;
  redo: () => void;
  setClippingEnabled: (enabled: boolean) => void;
  setClippingZ: (z: number) => void;
  pinCurrentVariant: () => void;
  clearPinnedVariant: () => void;
  applyPreset: (presetId: string) => void;

  setLeftTab: (tab: LeftTab) => void;
  setActiveModal: (modal: ActiveModal) => void;
  setViewMode: (mode: ViewMode) => void;
  setExplodedFactor: (val: number) => void;
  setSelectedElement: (name: string | null) => void;
  toggleLayer: (key: keyof LayerVisibility) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setMobileLeftOpen: (open: boolean) => void;
  setMobileRightOpen: (open: boolean) => void;

  updateConfig: (updater: (prev: BuildingConfiguration) => BuildingConfiguration, tag?: string) => void;
  loadConfig: (cfg: BuildingConfiguration, projectId?: string | null) => void;
  setCurrency: (currency: CurrencyCode) => void;
  addOpening: (item: OpeningItem) => void;
  updateOpening: (id: string, patch: Partial<OpeningItem>) => void;
  removeOpening: (id: string) => void;

  recalculate: () => Promise<void>;
  init: () => Promise<void>;
  saveProject: (name?: string, note?: string) => Promise<void>;
}

let recalcTimer: ReturnType<typeof setTimeout> | null = null;
const AUTOSAVE_KEY = "steelform_3d_autosave_v1";

function cloneConfig(cfg: BuildingConfiguration): BuildingConfiguration {
  return JSON.parse(JSON.stringify(cfg)) as BuildingConfiguration;
}

export const useConfigStore = create<ConfigStore>((set, get) => ({
  config: cloneConfig(DEFAULT_CONFIG),
  result: null,
  profiles: [],
  isCalculating: false,
  backendError: null,
  lastRecalcFields: [],
  activeProjectId: null,
  lastSavedAt: null,
  isDirty: false,

  theme: "dark",
  commandOpen: false,
  toasts: [],
  toggleTheme: () => {
    const next: ThemeMode = get().theme === "dark" ? "light" : "dark";
    set({ theme: next });
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", next);
    }
    try {
      localStorage.setItem("steelform_theme", next);
    } catch {
      // ignore storage errors
    }
  },
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  pushToast: (kind, text) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, text }] }));
    setTimeout(() => get().dismissToast(id), 3200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  past: [],
  future: [],
  clippingEnabled: false,
  clippingZ: 0,
  pinnedVariant: null,

  leftTab: "geometry",
  activeModal: null,
  viewMode: "full",
  explodedFactor: 0,
  selectedElement: null,
  layers: { ...DEFAULT_LAYERS },
  cameraPreset: "iso",
  cameraTrigger: 0,
  mobileLeftOpen: false,
  mobileRightOpen: false,

  undo: () => {
    const { past, future, config } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({ config: cloneConfig(prev), past: past.slice(0, -1), future: [cloneConfig(config), ...future.slice(0, 19)], isDirty: true });
    void get().recalculate();
  },
  redo: () => {
    const { past, future, config } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({ config: cloneConfig(next), past: [...past.slice(-19), cloneConfig(config)], future: future.slice(1), isDirty: true });
    void get().recalculate();
  },
  setClippingEnabled: (clippingEnabled) => set({ clippingEnabled }),
  setClippingZ: (clippingZ) => set({ clippingZ }),
  pinCurrentVariant: () => {
    const { config, result } = get();
    if (!result) return;
    set({ pinnedVariant: { label: config.project_name, config: cloneConfig(config), result } });
  },
  clearPinnedVariant: () => set({ pinnedVariant: null }),
  applyPreset: (presetId) => {
    const found = BUILDING_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    get().updateConfig((prev) => found.patch(prev), `шаблон: ${found.name}`);
  },

  setLeftTab: (leftTab) => set({ leftTab }),
  setActiveModal: (activeModal) => set({ activeModal }),
  setViewMode: (viewMode) => set({ viewMode }),
  setExplodedFactor: (explodedFactor) => set({ explodedFactor }),
  setSelectedElement: (selectedElement) => set({ selectedElement }),
  toggleLayer: (key) => set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setCameraPreset: (cameraPreset) => set((s) => ({ cameraPreset, cameraTrigger: s.cameraTrigger + 1 })),
  setMobileLeftOpen: (mobileLeftOpen) => set({ mobileLeftOpen }),
  setMobileRightOpen: (mobileRightOpen) => set({ mobileRightOpen }),

  updateConfig: (updater, tag = "параметры") => {
    const current = cloneConfig(get().config);
    const next = updater(cloneConfig(current));
    set((s) => ({
      config: next,
      past: [...s.past.slice(-19), current],
      future: [],
      isDirty: true,
      lastRecalcFields: [tag],
    }));
    try {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    if (recalcTimer) clearTimeout(recalcTimer);
    recalcTimer = setTimeout(() => {
      void get().recalculate();
    }, 120);
  },

  loadConfig: (cfg, projectId = null) => {
    set({ config: cloneConfig(cfg), activeProjectId: projectId, isDirty: false });
    void get().recalculate();
  },

  setCurrency: (nextCurrency) => {
    const prev = get().config.pricing.currency;
    if (prev === nextCurrency) return;
    const ratio = CURRENCY_CONVERT_FROM_KZT[nextCurrency] / CURRENCY_CONVERT_FROM_KZT[prev];
    get().updateConfig((c) => {
      const p = c.pricing;
      const scale = (v: number) => Math.round(v * ratio * 100) / 100;
      c.pricing = {
        ...p,
        currency: nextCurrency,
        steel_per_ton: scale(p.steel_per_ton),
        wall_panel_per_m2: scale(p.wall_panel_per_m2),
        roof_panel_per_m2: scale(p.roof_panel_per_m2),
        flashing_per_m: scale(p.flashing_per_m),
        fasteners_per_m2: scale(p.fasteners_per_m2),
        foundation_per_pier: scale(p.foundation_per_pier),
        gate_each: scale(p.gate_each),
        door_each: scale(p.door_each),
        window_each: scale(p.window_each),
        tech_opening_each: scale(p.tech_opening_each),
        vent_each: scale(p.vent_each),
        fabrication_per_ton: scale(p.fabrication_per_ton),
        delivery_flat: scale(p.delivery_flat),
        erection_per_m2: scale(p.erection_per_m2),
        extra_works_flat: scale(p.extra_works_flat),
      };
      return c;
    }, "валюта и цены");
  },

  addOpening: (item) => {
    get().updateConfig((c) => {
      c.openings.push(item);
      return c;
    }, "проёмы");
  },

  updateOpening: (id, patch) => {
    get().updateConfig((c) => {
      c.openings = c.openings.map((o) => (o.id === id ? { ...o, ...patch } : o));
      return c;
    }, "проёмы");
  },

  removeOpening: (id) => {
    get().updateConfig((c) => {
      c.openings = c.openings.filter((o) => o.id !== id);
      return c;
    }, "проёмы");
  },

  recalculate: async () => {
    set({ isCalculating: true });
    try {
      const result = await apiCalculate(get().config);
      set({ result, backendError: null, isCalculating: false });
    } catch (err) {
      set({
        backendError: err instanceof Error ? err.message : "Ошибка соединения с расчётным сервером",
        isCalculating: false,
      });
    }
  },

  init: async () => {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BuildingConfiguration;
        if (parsed?.geometry?.length_m) {
          set({ config: parsed });
        }
      }
    } catch {
      // ignore corrupted autosave
    }
    try {
      const profiles = await apiFetchProfiles();
      set({ profiles });
    } catch {
      // backend may still be starting
    }
    await get().recalculate();
  },

  saveProject: async (name, note = "Сохранение конфигурации") => {
    const { activeProjectId, config } = get();
    const finalName = name || config.project_name;
    const cfgToSave = { ...config, project_name: finalName };
    if (activeProjectId) {
      await apiUpdateProject(activeProjectId, { name: finalName, note, config: cfgToSave });
    } else {
      const created = await apiCreateProject(finalName, "Создано в STEELFORM 3D", cfgToSave);
      set({ activeProjectId: created.id });
    }
    set({ config: cfgToSave, isDirty: false, lastSavedAt: new Date().toLocaleTimeString("ru-RU") });
  },
}));
