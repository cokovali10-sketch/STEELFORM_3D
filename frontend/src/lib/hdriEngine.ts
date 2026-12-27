import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import type { HdriPresetId } from "@/types/site";

interface ProceduralHdriSpec {
  zenith: string;
  horizon: string;
  ground: string;
  sunColor: string;
  sunElevDeg: number;
  sunAzimDeg: number;
  sunPower: number;
  cloudiness: number;
}

export const PROCEDURAL_HDRI_SPECS: Record<Exclude<HdriPresetId, "custom">, ProceduralHdriSpec> = {
  clear_sky: { zenith: "#2563EB", horizon: "#DBEAFE", ground: "#4B5563", sunColor: "#FFFBEB", sunElevDeg: 48, sunAzimDeg: 35, sunPower: 4.5, cloudiness: 0.1 },
  cloudy_sky: { zenith: "#475569", horizon: "#CBD5E1", ground: "#3F464F", sunColor: "#F8FAFC", sunElevDeg: 38, sunAzimDeg: 20, sunPower: 2.2, cloudiness: 0.55 },
  overcast: { zenith: "#64748B", horizon: "#94A3B8", ground: "#334155", sunColor: "#E2E8F0", sunElevDeg: 32, sunAzimDeg: 0, sunPower: 0.9, cloudiness: 0.88 },
  sunset_sky: { zenith: "#1E293B", horizon: "#FB923C", ground: "#292524", sunColor: "#FDBA74", sunElevDeg: 10, sunAzimDeg: -55, sunPower: 5.5, cloudiness: 0.3 },
  golden_hour: { zenith: "#3B82F6", horizon: "#FDE68A", ground: "#44403C", sunColor: "#FCD34D", sunElevDeg: 16, sunAzimDeg: -35, sunPower: 4.8, cloudiness: 0.2 },
  blue_hour: { zenith: "#0F172A", horizon: "#3B82F6", ground: "#111827", sunColor: "#93C5FD", sunElevDeg: -4, sunAzimDeg: -70, sunPower: 1.0, cloudiness: 0.25 },
  agricultural_field: { zenith: "#38BDF8", horizon: "#E0F2FE", ground: "#4D7C0F", sunColor: "#FEF9C3", sunElevDeg: 42, sunAzimDeg: 40, sunPower: 4.2, cloudiness: 0.18 },
  industrial_area: { zenith: "#64748B", horizon: "#E2E8F0", ground: "#374151", sunColor: "#F8FAFC", sunElevDeg: 45, sunAzimDeg: 25, sunPower: 3.1, cloudiness: 0.35 },
  forest_env: { zenith: "#0EA5E9", horizon: "#BAE6FD", ground: "#14532D", sunColor: "#FEF3C7", sunElevDeg: 36, sunAzimDeg: 50, sunPower: 3.5, cloudiness: 0.22 },
  studio_neutral: { zenith: "#E2E8F0", horizon: "#F8FAFC", ground: "#475569", sunColor: "#FFFFFF", sunElevDeg: 58, sunAzimDeg: 20, sunPower: 2.6, cloudiness: 0.05 },
  night_env: { zenith: "#020617", horizon: "#0F172A", ground: "#090D16", sunColor: "#60A5FA", sunElevDeg: -20, sunAzimDeg: 120, sunPower: 0.5, cloudiness: 0.15 },
};

/**
 * Generates a real floating-point Equirectangular HDR DataTexture locally (no fake external URLs).
 */
export function buildProceduralHdrTexture(preset: Exclude<HdriPresetId, "custom">, width = 256, height = 128): THREE.DataTexture {
  const spec = PROCEDURAL_HDRI_SPECS[preset] || PROCEDURAL_HDRI_SPECS.clear_sky;
  const data = new Float32Array(width * height * 4);

  const zenith = new THREE.Color(spec.zenith);
  const horizon = new THREE.Color(spec.horizon);
  const ground = new THREE.Color(spec.ground);
  const sunCol = new THREE.Color(spec.sunColor);

  const elev = THREE.MathUtils.degToRad(spec.sunElevDeg);
  const azim = THREE.MathUtils.degToRad(spec.sunAzimDeg);
  const sunDir = new THREE.Vector3(
    Math.cos(elev) * Math.sin(azim),
    Math.sin(elev),
    Math.cos(elev) * Math.cos(azim)
  ).normalize();

  const dir = new THREE.Vector3();
  const c = new THREE.Color();

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const phi = v * Math.PI; // 0 = top? In DataTexture bottom is y=0
    const sinPhi = Math.sin(phi);
    const cosPhi = -Math.cos(phi); // -1 bottom, +1 top

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const theta = u * Math.PI * 2;

      dir.set(sinPhi * Math.sin(theta), cosPhi, sinPhi * Math.cos(theta));

      if (dir.y >= 0) {
        const t = Math.pow(dir.y, 0.55);
        c.copy(horizon).lerp(zenith, t);
        // Subtle procedural clouds
        if (spec.cloudiness > 0.05) {
          const wave = Math.sin(theta * 5 + dir.y * 8) * Math.cos(theta * 3 - dir.y * 12);
          const cloud = Math.max(0, wave) * spec.cloudiness * (1 - dir.y * 0.45);
          c.lerp(new THREE.Color("#FFFFFF"), cloud * 0.55);
        }
      } else {
        const t = Math.min(1, Math.pow(-dir.y, 0.45));
        c.copy(horizon).lerp(ground, t * 0.92);
      }

      // Add HDR sun disc + soft halo
      const dot = Math.max(0, dir.dot(sunDir));
      const halo = Math.pow(dot, 28) * spec.sunPower * 0.45;
      const disc = Math.pow(dot, 420) * spec.sunPower * 2.2;
      const energy = halo + disc;

      const idx = (y * width + x) * 4;
      data[idx] = c.r + sunCol.r * energy;
      data[idx + 1] = c.g + sunCol.g * energy;
      data[idx + 2] = c.b + sunCol.b * energy;
      data[idx + 3] = 1.0;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads a user-supplied .hdr or .exr file via Three.js RGBELoader / EXRLoader.
 * Always validates extension and max size (32 MB).
 */
export async function loadCustomHdriFile(file: File): Promise<THREE.DataTexture> {
  const name = file.name.toLowerCase();
  if (file.size > 32 * 1024 * 1024) {
    throw new Error("Файл HDRI превышает лимит 32 МБ.");
  }
  const buffer = await file.arrayBuffer();
  if (name.endsWith(".hdr")) {
    const loader = new RGBELoader();
    const parsed = loader.parse(buffer);
    const tex = new THREE.DataTexture(parsed.data, parsed.width, parsed.height, THREE.RGBAFormat, parsed.type);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  }
  if (name.endsWith(".exr")) {
    const loader = new EXRLoader();
    const parsed = loader.parse(buffer);
    const tex = new THREE.DataTexture(parsed.data, parsed.width, parsed.height, parsed.format, parsed.type);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  }
  throw new Error("Поддерживаются только форматы .hdr и .exr.");
}
