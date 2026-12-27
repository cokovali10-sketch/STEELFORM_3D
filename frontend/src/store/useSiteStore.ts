"use client";

import { create } from "zustand";
import type {
  ParkingItem,
  QualityTier,
  RoadItem,
  Season,
  SiteAssetItem,
  SiteAssetKind,
  SiteState,
  SkyPreset,
  TerrainMode,
  TimeOfDay,
} from "@/types/site";

const SITE_KEY = "steelform_site_v4";

const DEFAULT_SITE: SiteState = {
  enabled: true,
  width_m: 96,
  length_m: 108,
  terrain_mode: "industrial",
  season: "summer",
  time_of_day: "noon",
  sky_preset: "clear",
  quality: "medium",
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
};

function persist(s: SiteState) {
  try {
    localStorage.setItem(SITE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

interface SiteStore extends SiteState {
  setEnabled: (enabled: boolean) => void;
  setTerrainSize: (w: number, l: number) => void;
  setTerrainMode: (mode: TerrainMode) => void;
  setSeason: (season: Season) => void;
  setTimeOfDay: (t: TimeOfDay) => void;
  setSkyPreset: (sky: SkyPreset) => void;
  setQuality: (q: QualityTier) => void;
  addRoad: (road: RoadItem) => void;
  removeRoad: (id: string) => void;
  addParking: (pk: ParkingItem) => void;
  removeParking: (id: string) => void;
  addAsset: (kind: SiteAssetKind, x?: number, z?: number, color?: string) => void;
  updateAsset: (id: string, patch: Partial<SiteAssetItem>) => void;
  removeAsset: (id: string) => void;
  loadSite: (next: Partial<SiteState>) => void;
  hydrate: () => void;
  applyAiOperations: (ops: Array<Record<string, unknown>>) => void;
}

export const useSiteStore = create<SiteStore>((set, get) => ({
  ...DEFAULT_SITE,

  hydrate: () => {
    try {
      const raw = localStorage.getItem(SITE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SiteState>;
        if (parsed && Array.isArray(parsed.assets)) {
          set((s) => ({ ...s, ...parsed }));
        }
      }
    } catch {
      // ignore corrupted site cache
    }
  },

  setEnabled: (enabled) => set((s) => { const n = { ...s, enabled }; persist(n); return { enabled }; }),
  setTerrainSize: (width_m, length_m) => set((s) => { const n = { ...s, width_m, length_m }; persist(n); return { width_m, length_m }; }),
  setTerrainMode: (terrain_mode) => set((s) => { const n = { ...s, terrain_mode }; persist(n); return { terrain_mode }; }),
  setSeason: (season) => set((s) => { const n = { ...s, season }; persist(n); return { season }; }),
  setTimeOfDay: (time_of_day) => set((s) => { const n = { ...s, time_of_day }; persist(n); return { time_of_day }; }),
  setSkyPreset: (sky_preset) => set((s) => { const n = { ...s, sky_preset }; persist(n); return { sky_preset }; }),
  setQuality: (quality) => set((s) => { const n = { ...s, quality }; persist(n); return { quality }; }),

  addRoad: (road) => set((s) => { const roads = [...s.roads, road]; persist({ ...s, roads }); return { roads }; }),
  removeRoad: (id) => set((s) => { const roads = s.roads.filter((r) => r.id !== id); persist({ ...s, roads }); return { roads }; }),

  addParking: (pk) => set((s) => { const parking = [...s.parking, pk]; persist({ ...s, parking }); return { parking }; }),
  removeParking: (id) => set((s) => { const parking = s.parking.filter((p) => p.id !== id); persist({ ...s, parking }); return { parking }; }),

  addAsset: (kind, x = 18, z = 24, color = "#64748B") =>
    set((s) => {
      const assets = [...s.assets, { id: `as-${Date.now()}-${Math.floor(Math.random() * 999)}`, kind, x, z, rot_y: 0, color }];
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

  loadSite: (next) =>
    set((s) => {
      const merged = { ...s, ...next };
      persist(merged);
      return next;
    }),

  applyAiOperations: (ops) => {
    const st = get();
    for (const o of ops) {
      const op = String(o.op || "");
      if (op === "set_season" && typeof o.value === "string") {
        st.setSeason(o.value as Season);
      } else if (op === "set_time_of_day" && typeof o.value === "string") {
        st.setTimeOfDay(o.value as TimeOfDay);
      } else if (op === "add_parking") {
        st.addParking({
          id: `pk-ai-${Date.now()}`,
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
          id: `rd-ai-${Date.now()}`,
          name: String(o.name || "Дорога"),
          surface: (o.surface === "gravel" || o.surface === "concrete") ? o.surface : "asphalt",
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
