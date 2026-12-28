"use client";

import { create } from "zustand";
import { createFlatHeightmap, DEFAULT_GRID_SIZE, generateTerrainPreset } from "@/lib/terrainEngine";
import type {
  HdriPresetId,
  HdriSettings,
  ParkingItem,
  PbrOverride,
  QualityTier,
  RenderStats,
  RoadItem,
  SavedCamera,
  Season,
  SiteAssetItem,
  SiteAssetKind,
  SiteState,
  SkyPreset,
  TerrainMaterial,
  TerrainMode,
  TerrainPreset,
  TimeOfDay,
  WeatherMode,
} from "@/types/site";

const SITE_KEY = "steelform_site_v4";

const DEFAULT_HDRI: HdriSettings = {
  enabled: true,
  preset: "clear_sky",
  rotation_deg: 0,
  intensity: 1.0,
  exposure: 1.02,
  blur: 0.0,
  show_background: true,
  bg_brightness: 1.0,
  custom_name: null,
};

const DEFAULT_SITE: SiteState = {
  schema_version: 2,
  enabled: true,
  fence_enabled: true,
  width_m: 96,
  length_m: 108,
  terrain_mode: "industrial",
  season: "summer",
  weather: "clear",
  time_of_day: "noon",
  sky_preset: "clear",
  quality: "medium",
  hdri: DEFAULT_HDRI,
  terrain: {
    preset: "flat",
    grid_size: DEFAULT_GRID_SIZE,
    heightmap: createFlatHeightmap(DEFAULT_GRID_SIZE),
    material: "concrete",
    show_height_map: false,
  },
  ground_pbr: {
    metalness: 0.04,
    roughness: 0.94,
    emissive_intensity: 0.0,
    opacity: 1.0,
  },
  roads: [
    { id: "rd-init-1", name: "Подъездная дорога", surface: "asphalt", x: 0, z: 33, width_m: 8, length_m: 70, rotation_deg: 90 },
  ],
  parking: [
    { id: "pk-init-1", name: "Гостевая парковка", x: -24, z: 26, width_m: 14, length_m: 10, stall_type: "car", rotation_deg: 0 },
  ],
  assets: [
    { id: "init-sm1", kind: "semi_truck", x: 0, z: 33, rot_y: Math.PI / 2, color: "#F1F5F9" },
    { id: "init-fk1", kind: "forklift", x: 10, z: 24, rot_y: -0.6, color: "#F59E0B" },
    { id: "init-lp1", kind: "lamp_post", x: -16, z: 28, rot_y: 0, color: "#475569" },
    { id: "init-lp2", kind: "lamp_post", x: 16, z: 28, rot_y: 0, color: "#475569" },
    { id: "init-t1", kind: "tree_conifer", x: -34, z: -18, rot_y: 0, color: "#1F5E3B" },
    { id: "init-t2", kind: "tree_deciduous", x: 34, z: -16, rot_y: 0.7, color: "#2F855A" },
  ],
  saved_cameras: [],
};

function persist(s: SiteState) {
  try {
    // Strip transient blob: URLs before saving to localStorage
    const safeAssets = s.assets.map((a) => (a.glb_url?.startsWith("blob:") ? { ...a, glb_url: undefined } : a));
    const payload: SiteState = {
      schema_version: 2,
      enabled: s.enabled,
      fence_enabled: s.fence_enabled ?? true,
      width_m: s.width_m,
      length_m: s.length_m,
      terrain_mode: s.terrain_mode,
      season: s.season,
      weather: s.weather,
      time_of_day: s.time_of_day,
      sky_preset: s.sky_preset,
      quality: s.quality,
      hdri: s.hdri,
      terrain: s.terrain,
      ground_pbr: s.ground_pbr,
      roads: s.roads,
      parking: s.parking,
      assets: safeAssets,
      saved_cameras: s.saved_cameras,
    };
    localStorage.setItem(SITE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

interface SiteStore extends SiteState {
  // Transient runtime state (not persisted)
  customHdriFile: File | null;
  customHdriError: string | null;
  renderStats: RenderStats;
  selectedAssetId: string | null;
  draggingAsset: boolean;

  setEnabled: (enabled: boolean) => void;
  setFenceEnabled: (fence_enabled: boolean) => void;
  autoPopulateSite: () => void;
  clearSiteAssets: () => void;
  setTerrainSize: (w: number, l: number) => void;
  setTerrainMode: (mode: TerrainMode) => void;
  setTerrainPreset: (preset: TerrainPreset) => void;
  setTerrainHeightmap: (heightmap: number[]) => void;
  setTerrainMaterial: (material: TerrainMaterial) => void;
  setShowHeightMap: (show: boolean) => void;
  setGroundPbr: (patch: Partial<PbrOverride>) => void;
  setSeason: (season: Season) => void;
  setWeather: (weather: WeatherMode) => void;
  setTimeOfDay: (t: TimeOfDay) => void;
  setSkyPreset: (sky: SkyPreset) => void;
  setQuality: (q: QualityTier) => void;
  setHdri: (patch: Partial<HdriSettings>) => void;
  setCustomHdriFile: (file: File | null, error?: string | null) => void;
  setRenderStats: (stats: RenderStats) => void;
  setSelectedAssetId: (id: string | null) => void;
  setDraggingAsset: (dragging: boolean) => void;
  duplicateAsset: (id: string) => void;
  addRoad: (road: RoadItem) => void;
  removeRoad: (id: string) => void;
  addParking: (pk: ParkingItem) => void;
  removeParking: (id: string) => void;
  addAsset: (kind: SiteAssetKind, x?: number, z?: number, color?: string, extra?: Partial<SiteAssetItem>) => void;
  updateAsset: (id: string, patch: Partial<SiteAssetItem>) => void;
  removeAsset: (id: string) => void;
  saveCamera: (cam: SavedCamera) => void;
  removeCamera: (id: string) => void;
  loadSite: (next: Partial<SiteState>) => void;
  hydrate: () => void;
  applyAiOperations: (ops: Array<Record<string, unknown>>) => void;
}

export const useSiteStore = create<SiteStore>((set, get) => ({
  ...DEFAULT_SITE,
  customHdriFile: null,
  customHdriError: null,
  renderStats: { drawCalls: 0, triangles: 0, geometries: 0, textures: 0, qualityActive: "medium" },
  selectedAssetId: null,
  draggingAsset: false,

  setSelectedAssetId: (selectedAssetId) => set({ selectedAssetId }),
  setDraggingAsset: (draggingAsset) => set({ draggingAsset }),
  duplicateAsset: (id) =>
    set((s) => {
      const orig = s.assets.find((a) => a.id === id);
      if (!orig) return {};
      const copy: SiteAssetItem = {
        ...orig,
        id: `as-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        x: Number((orig.x + 4).toFixed(1)),
        z: Number((orig.z + 2).toFixed(1)),
      };
      const assets = [...s.assets, copy];
      persist({ ...s, assets });
      return { assets, selectedAssetId: copy.id };
    }),

  hydrate: () => {
    try {
      const raw = localStorage.getItem(SITE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SiteState>;
        if (parsed && Array.isArray(parsed.assets)) {
          set((s) => ({
            ...s,
            ...parsed,
            schema_version: 2,
            hdri: { ...DEFAULT_HDRI, ...(parsed.hdri || {}) },
            weather: parsed.weather || "clear",
            terrain: {
              ...DEFAULT_SITE.terrain,
              ...(parsed.terrain || {}),
              heightmap:
                parsed.terrain?.heightmap && parsed.terrain.heightmap.length === (parsed.terrain.grid_size || DEFAULT_GRID_SIZE) ** 2
                  ? parsed.terrain.heightmap
                  : createFlatHeightmap(DEFAULT_GRID_SIZE),
            },
            ground_pbr: { ...DEFAULT_SITE.ground_pbr, ...(parsed.ground_pbr || {}) },
            saved_cameras: Array.isArray(parsed.saved_cameras) ? parsed.saved_cameras : [],
          }));
        }
      }
    } catch {
      // ignore corrupted site cache
    }
  },

  setEnabled: (enabled) => set((s) => { const n = { ...s, enabled }; persist(n); return { enabled }; }),
  setFenceEnabled: (fence_enabled) => set((s) => { const n = { ...s, fence_enabled }; persist(n); return { fence_enabled }; }),
  clearSiteAssets: () => set((s) => { const assets: SiteAssetItem[] = []; persist({ ...s, assets }); return { assets, selectedAssetId: null }; }),
  autoPopulateSite: () =>
    set((s) => {
      const hw = s.width_m / 2;
      const hl = s.length_m / 2;
      const isAg = s.terrain_mode === "agricultural";
      const next: SiteAssetItem[] = [
        // Perimeter trees
        { id: `auto-t1`, kind: "tree_conifer", x: -(hw - 7), z: -(hl - 8), rot_y: 0, color: "#1F5E3B" },
        { id: `auto-t2`, kind: "tree_deciduous", x: -(hw - 8), z: 0, rot_y: 0.6, color: "#2F855A" },
        { id: `auto-t3`, kind: "tree_conifer", x: hw - 7, z: -(hl - 8), rot_y: 1.1, color: "#1F5E3B" },
        { id: `auto-t4`, kind: "tree_deciduous", x: hw - 8, z: 2, rot_y: 2.0, color: "#2F855A" },
        // Entrance lighting
        { id: `auto-lp1`, kind: "lamp_post", x: -16, z: hl - 16, rot_y: 0, color: "#475569" },
        { id: `auto-lp2`, kind: "lamp_post", x: 16, z: hl - 16, rot_y: 0, color: "#475569" },
        { id: `auto-gb1`, kind: "gate_barrier", x: 4, z: hl - 6, rot_y: 0, color: "#EF4444" },
      ];
      if (isAg) {
        next.push(
          { id: "auto-tr1", kind: "tractor", x: -20, z: 26, rot_y: 0.3, color: "#16A34A" },
          { id: "auto-tl1", kind: "trailer", x: -27, z: 26, rot_y: 0.3, color: "#CA8A04" },
          { id: "auto-si1", kind: "silo", x: hw - 18, z: -12, rot_y: 0, color: "#CBD5E1" },
          { id: "auto-si2", kind: "silo", x: hw - 18, z: -4, rot_y: 0, color: "#CBD5E1" }
        );
      } else {
        next.push(
          { id: "auto-sm1", kind: "semi_truck", x: -4, z: hl - 20, rot_y: Math.PI / 2, color: "#F1F5F9" },
          { id: "auto-fk1", kind: "forklift", x: 12, z: 25, rot_y: -0.6, color: "#F59E0B" },
          { id: "auto-ct1", kind: "container", x: hw - 16, z: -6, rot_y: 0, color: "#1E40AF" },
          { id: "auto-ct2", kind: "container", x: hw - 12, z: -6, rot_y: 0, color: "#B91C1C" },
          { id: "auto-sd1", kind: "sedan", x: -24, z: 26, rot_y: 0, color: "#2563EB" },
          { id: "auto-sd2", kind: "suv", x: -28, z: 26, rot_y: 0, color: "#1E293B" }
        );
      }
      persist({ ...s, assets: next, fence_enabled: true });
      return { assets: next, fence_enabled: true, selectedAssetId: null };
    }),
  setTerrainSize: (width_m, length_m) => set((s) => { const n = { ...s, width_m, length_m }; persist(n); return { width_m, length_m }; }),
  setTerrainMode: (terrain_mode) => set((s) => { const n = { ...s, terrain_mode }; persist(n); return { terrain_mode }; }),

  setTerrainPreset: (preset) =>
    set((s) => {
      const terrain = { ...s.terrain, preset, heightmap: generateTerrainPreset(preset, s.terrain.grid_size) };
      persist({ ...s, terrain });
      return { terrain };
    }),

  setTerrainHeightmap: (heightmap) =>
    set((s) => {
      const terrain = { ...s.terrain, heightmap };
      persist({ ...s, terrain });
      return { terrain };
    }),

  setTerrainMaterial: (material) =>
    set((s) => {
      const terrain = { ...s.terrain, material };
      persist({ ...s, terrain });
      return { terrain };
    }),

  setShowHeightMap: (show_height_map) =>
    set((s) => {
      const terrain = { ...s.terrain, show_height_map };
      persist({ ...s, terrain });
      return { terrain };
    }),

  setGroundPbr: (patch) =>
    set((s) => {
      const ground_pbr = { ...s.ground_pbr, ...patch };
      persist({ ...s, ground_pbr });
      return { ground_pbr };
    }),

  setSeason: (season) => set((s) => { const n = { ...s, season }; persist(n); return { season }; }),
  setWeather: (weather) => set((s) => { const n = { ...s, weather }; persist(n); return { weather }; }),
  setTimeOfDay: (time_of_day) => set((s) => { const n = { ...s, time_of_day }; persist(n); return { time_of_day }; }),
  setSkyPreset: (sky_preset) => set((s) => { const n = { ...s, sky_preset }; persist(n); return { sky_preset }; }),
  setQuality: (quality) => set((s) => { const n = { ...s, quality }; persist(n); return { quality }; }),

  setHdri: (patch) =>
    set((s) => {
      const hdri = { ...s.hdri, ...patch };
      persist({ ...s, hdri });
      return { hdri };
    }),

  setCustomHdriFile: (customHdriFile, error = null) =>
    set((s) => {
      const hdri = customHdriFile
        ? { ...s.hdri, enabled: true, preset: "custom" as HdriPresetId, custom_name: customHdriFile.name }
        : s.hdri;
      return { customHdriFile, customHdriError: error, hdri };
    }),

  setRenderStats: (renderStats) => set({ renderStats }),

  addRoad: (road) => set((s) => { const roads = [...s.roads, road]; persist({ ...s, roads }); return { roads }; }),
  removeRoad: (id) => set((s) => { const roads = s.roads.filter((r) => r.id !== id); persist({ ...s, roads }); return { roads }; }),

  addParking: (pk) => set((s) => { const parking = [...s.parking, pk]; persist({ ...s, parking }); return { parking }; }),
  removeParking: (id) => set((s) => { const parking = s.parking.filter((p) => p.id !== id); persist({ ...s, parking }); return { parking }; }),

  addAsset: (kind, x = 18, z = 24, color = "#64748B", extra = {}) =>
    set((s) => {
      const assets = [
        ...s.assets,
        { id: `as-${Date.now()}-${Math.floor(Math.random() * 999)}`, kind, x, z, rot_y: 0, color, scale: 1, ...extra },
      ];
      persist({ ...s, assets });
      return { assets };
    }),

  updateAsset: (id, patch) =>
    set((s) => {
      const assets = s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a));
      persist({ ...s, assets });
      return { assets };
    }),

  removeAsset: (id) =>
    set((s) => {
      const assets = s.assets.filter((a) => a.id !== id);
      persist({ ...s, assets });
      return { assets };
    }),

  saveCamera: (cam) =>
    set((s) => {
      const saved_cameras = [...s.saved_cameras, cam];
      persist({ ...s, saved_cameras });
      return { saved_cameras };
    }),

  removeCamera: (id) =>
    set((s) => {
      const saved_cameras = s.saved_cameras.filter((c) => c.id !== id);
      persist({ ...s, saved_cameras });
      return { saved_cameras };
    }),

  loadSite: (next) =>
    set((s) => {
      const merged: SiteState = {
        ...s,
        ...next,
        hdri: { ...s.hdri, ...(next.hdri || {}) },
        terrain: { ...s.terrain, ...(next.terrain || {}) },
        ground_pbr: { ...s.ground_pbr, ...(next.ground_pbr || {}) },
      };
      persist(merged);
      return next;
    }),

  applyAiOperations: (ops) => {
    const st = get();
    for (const o of ops) {
      const op = String(o.op || "");
      if (op === "set_season" && typeof o.value === "string") {
        st.setSeason(o.value as Season);
      } else if (op === "set_weather" && typeof o.value === "string") {
        st.setWeather(o.value as WeatherMode);
      } else if (op === "set_time_of_day" && typeof o.value === "string") {
        st.setTimeOfDay(o.value as TimeOfDay);
      } else if (op === "set_hdri" && typeof o.value === "string") {
        st.setHdri({ enabled: true, preset: o.value as HdriPresetId });
      } else if (op === "add_parking") {
        st.addParking({
          id: `pk-ai-${Date.now()}-${Math.floor(Math.random() * 99)}`,
          name: String(o.name || "Парковка"),
          x: Number(o.x ?? -22),
          z: Number(o.z ?? 28),
          width_m: Number(o.width_m ?? 18),
          length_m: Number(o.length_m ?? 12),
          stall_type: o.stall_type === "truck" ? "truck" : "car",
          rotation_deg: 0,
        });
      } else if (op === "add_road") {
        st.addRoad({
          id: `rd-ai-${Date.now()}-${Math.floor(Math.random() * 99)}`,
          name: String(o.name || "Дорога"),
          surface: o.surface === "gravel" || o.surface === "concrete" ? o.surface : "asphalt",
          x: Number(o.x ?? 0),
          z: Number(o.z ?? 32),
          width_m: Number(o.width_m ?? 7),
          length_m: Number(o.length_m ?? 56),
          rotation_deg: Number(o.rotation_deg ?? 90),
        });
      } else if (op === "add_asset" && typeof o.kind === "string") {
        st.addAsset(
          o.kind as SiteAssetKind,
          Number(o.x ?? 18),
          Number(o.z ?? 24),
          typeof o.color === "string" ? o.color : "#64748B"
        );
      }
    }
  },
}));
