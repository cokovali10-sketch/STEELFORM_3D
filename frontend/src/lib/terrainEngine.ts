import type { TerrainMaterial, TerrainPreset, TerrainState } from "@/types/site";

export const DEFAULT_GRID_SIZE = 21; // 21x21 = 441 vertices (fast & smooth)

export function createFlatHeightmap(gridSize = DEFAULT_GRID_SIZE): number[] {
  return new Array(gridSize * gridSize).fill(0);
}

export function generateTerrainPreset(preset: TerrainPreset, gridSize = DEFAULT_GRID_SIZE): number[] {
  const out = new Array(gridSize * gridSize).fill(0);
  if (preset === "flat") return out;

  for (let r = 0; r < gridSize; r++) {
    const nz = r / (gridSize - 1) - 0.5; // -0.5..0.5
    for (let c = 0; c < gridSize; c++) {
      const nx = c / (gridSize - 1) - 0.5;
      const dist = Math.hypot(nx, nz);
      // Keep central building footprint flat (~0.24 normalized radius)
      const pad = Math.min(1, Math.max(0, (dist - 0.24) / 0.24));
      const smoothPad = pad * pad * (3 - 2 * pad);

      let h = 0;
      if (preset === "gentle_slope") {
        h = (nz * 4.5 + nx * 1.4) * smoothPad;
      } else if (preset === "hills") {
        h = (Math.sin(nx * 5.2) * Math.cos(nz * 4.6) * 2.8 + Math.sin((nx + nz) * 7.0) * 0.9) * smoothPad;
      } else if (preset === "basin") {
        h = Math.max(0, (dist - 0.26) * 9.5) * smoothPad;
      }
      out[r * gridSize + c] = Number(h.toFixed(2));
    }
  }
  return out;
}

/**
 * Applies a soft circular brush operation at normalized coordinates u, v in [0, 1].
 */
export function applyTerrainBrush(
  terrain: TerrainState,
  mode: "raise" | "lower" | "flatten" | "smooth",
  u: number,
  v: number,
  radiusNorm = 0.18,
  strength = 0.8
): number[] {
  const g = terrain.grid_size;
  const next = [...terrain.heightmap];
  if (next.length !== g * g) return createFlatHeightmap(g);

  for (let r = 0; r < g; r++) {
    const rv = r / (g - 1);
    for (let c = 0; c < g; c++) {
      const cu = c / (g - 1);
      const d = Math.hypot(cu - u, rv - v);
      if (d > radiusNorm) continue;
      const w = 1 - d / radiusNorm;
      const falloff = w * w * strength;
      const idx = r * g + c;

      if (mode === "raise") next[idx] = Number((next[idx] + falloff).toFixed(2));
      else if (mode === "lower") next[idx] = Number((next[idx] - falloff).toFixed(2));
      else if (mode === "flatten") next[idx] = Number((next[idx] * (1 - falloff)).toFixed(2));
      else if (mode === "smooth") {
        let sum = next[idx];
        let cnt = 1;
        if (r > 0) { sum += terrain.heightmap[(r - 1) * g + c]; cnt++; }
        if (r < g - 1) { sum += terrain.heightmap[(r + 1) * g + c]; cnt++; }
        if (c > 0) { sum += terrain.heightmap[r * g + c - 1]; cnt++; }
        if (c < g - 1) { sum += terrain.heightmap[r * g + c + 1]; cnt++; }
        const avg = sum / cnt;
        next[idx] = Number((next[idx] + (avg - next[idx]) * falloff).toFixed(2));
      }
    }
  }
  return next;
}

/**
 * Samples bilinear interpolated terrain height at world coordinates (x, z).
 */
export function sampleTerrainHeight(terrain: TerrainState, width_m: number, length_m: number, x: number, z: number): number {
  const g = terrain.grid_size;
  if (!terrain.heightmap || terrain.heightmap.length !== g * g || g < 2) return 0;

  const u = Math.min(1, Math.max(0, x / width_m + 0.5));
  const v = Math.min(1, Math.max(0, z / length_m + 0.5));

  const gx = u * (g - 1);
  const gz = v * (g - 1);
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const x1 = Math.min(g - 1, x0 + 1);
  const z1 = Math.min(g - 1, z0 + 1);
  const tx = gx - x0;
  const tz = gz - z0;

  const h00 = terrain.heightmap[z0 * g + x0] ?? 0;
  const h10 = terrain.heightmap[z0 * g + x1] ?? 0;
  const h01 = terrain.heightmap[z1 * g + x0] ?? 0;
  const h11 = terrain.heightmap[z1 * g + x1] ?? 0;

  const top = h00 + (h10 - h00) * tx;
  const bot = h01 + (h11 - h01) * tx;
  return top + (bot - top) * tz;
}

export async function parsePngHeightmap(file: File, gridSize = DEFAULT_GRID_SIZE, maxHeightM = 6.0): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = gridSize;
        canvas.height = gridSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D unavailable");
        ctx.drawImage(img, 0, 0, gridSize, gridSize);
        const px = ctx.getImageData(0, 0, gridSize, gridSize).data;
        const heights: number[] = [];
        for (let i = 0; i < gridSize * gridSize; i++) {
          const lum = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
          heights.push(Number(((lum - 0.5) * maxHeightM).toFixed(2)));
        }
        URL.revokeObjectURL(url);
        resolve(heights);
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось прочитать изображение heightmap."));
    };
    img.src = url;
  });
}

export const TERRAIN_MATERIAL_COLORS: Record<TerrainMaterial, { color: string; roughness: number; metalness: number; label: string }> = {
  grass: { color: "#3E6B3E", roughness: 0.95, metalness: 0.0, label: "Трава" },
  dry_grass: { color: "#8A7A4E", roughness: 0.97, metalness: 0.0, label: "Сухая трава" },
  soil: { color: "#6B4F3A", roughness: 0.98, metalness: 0.0, label: "Грунт" },
  sand: { color: "#C2B280", roughness: 0.94, metalness: 0.0, label: "Песок" },
  gravel: { color: "#78716C", roughness: 0.96, metalness: 0.02, label: "Щебень" },
  asphalt: { color: "#272A30", roughness: 0.92, metalness: 0.03, label: "Асфальт" },
  concrete: { color: "#94A3B8", roughness: 0.86, metalness: 0.04, label: "Бетон" },
  snow: { color: "#DCE6F0", roughness: 0.82, metalness: 0.02, label: "Снег" },
  mud: { color: "#4A3728", roughness: 0.65, metalness: 0.08, label: "Влажн. грунт" },
  rock: { color: "#64748B", roughness: 0.93, metalness: 0.05, label: "Скала" },
};
