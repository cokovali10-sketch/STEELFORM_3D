"use client";

import React, { useEffect, useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { CustomGlbAsset } from "@/components/scene/CustomGlbAsset";
import { getGroundTextureSet } from "@/lib/proceduralTextures";
import { sampleTerrainHeight } from "@/lib/terrainEngine";
import { useSiteStore } from "@/store/useSiteStore";
import type { Season, SiteAssetItem, TerrainMaterial, TerrainState } from "@/types/site";

function resolveTexKind(season: Season, mode: string, mat: TerrainMaterial): TerrainMaterial | "autumn" {
  if (season === "winter") return "snow";
  if (mat && mat !== "concrete") {
    if (season === "autumn" && mat === "grass") return "autumn";
    return mat;
  }
  if (season === "autumn") return mode === "industrial" ? "gravel" : "autumn";
  if (mode === "agricultural" || mode === "natural") return "grass";
  return "concrete";
}

function foliagePalette(kind: "tree_deciduous" | "tree_conifer", season: Season, custom: string): [string, string, string] {
  if (season === "winter") {
    return kind === "tree_conifer"
      ? ["#1F4736", "#2B5945", "#DCE6F0"]
      : ["#7C8A9A", "#94A3B8", "#CBD5E1"];
  }
  if (season === "autumn") {
    return kind === "tree_deciduous"
      ? ["#9A3412", "#C2410C", "#D97706"]
      : ["#1E4631", "#24543A", "#2C6345"];
  }
  if (season === "spring") {
    return kind === "tree_deciduous"
      ? ["#22C55E", "#4ADE80", "#86EFAC"]
      : ["#166534", "#15803D", "#1E6F3F"];
  }
  return kind === "tree_conifer"
    ? [custom || "#1B4D33", "#235E3F", "#2D6F4B"]
    : [custom || "#2F7A47", "#3A8F52", "#4BA15E"];
}

function Wheel({ x, y, z, r, w, rimColor = "#94A3B8" }: { x: number; y: number; z: number; r: number; w: number; rimColor?: string }) {
  return (
    <group position={[x, y, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[r, r, w, 16]} />
        <meshStandardMaterial color="#181A1F" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[r * 0.56, r * 0.56, w + 0.02, 12]} />
        <meshStandardMaterial color={rimColor} roughness={0.35} metalness={0.78} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[r * 0.22, r * 0.22, w + 0.05, 8]} />
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.7} />
      </mesh>
    </group>
  );
}

function TerrainMesh({
  width,
  length,
  terrain,
  texKind,
  metalness,
  roughness,
}: {
  width: number;
  length: number;
  terrain: TerrainState;
  texKind: TerrainMaterial | "autumn";
  metalness: number;
  roughness: number;
}) {
  const g = Math.max(2, terrain.grid_size);
  const segs = g - 1;

  const texSet = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getGroundTextureSet(texKind, Math.max(4, Math.round(width / 10)), Math.max(4, Math.round(length / 10)));
  }, [texKind, width, length]);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, length, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    let minH = Infinity;
    let maxH = -Infinity;
    for (let i = 0; i < terrain.heightmap.length; i++) {
      const h = terrain.heightmap[i] ?? 0;
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
    const span = Math.max(0.5, maxH - minH);

    for (let i = 0; i < pos.count; i++) {
      const h = terrain.heightmap[i] ?? 0;
      pos.setY(i, h - 0.03);
      if (terrain.show_height_map) {
        const t = Math.min(1, Math.max(0, (h - minH) / span));
        c.setHSL(0.62 - t * 0.62, 0.85, 0.36);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
    }
    if (terrain.show_height_map) {
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, [width, length, segs, terrain.heightmap, terrain.show_height_map]);

  useEffect(() => () => { geometry.dispose(); }, [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        key={terrain.show_height_map ? "terrain-hm" : `terrain-std-${texKind}`}
        color="#FFFFFF"
        map={terrain.show_height_map ? null : texSet?.map ?? null}
        bumpMap={terrain.show_height_map ? null : texSet?.bumpMap ?? null}
        bumpScale={0.18}
        vertexColors={terrain.show_height_map}
        roughness={roughness}
        metalness={terrain.show_height_map ? 0.0 : metalness}
      />
    </mesh>
  );
}

/**
 * Infinite horizon surrounding landscape so the plot never floats in an empty void.
 */
function HorizonGround({ season, mode }: { season: Season; mode: string }) {
  const kind = season === "winter" ? "snow" : season === "autumn" ? "autumn" : mode === "industrial" ? "dry_grass" : "grass";
  const texSet = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getGroundTextureSet(kind, 42, 42);
  }, [kind]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]} receiveShadow>
      <planeGeometry args={[620, 620]} />
      <meshStandardMaterial
        map={texSet?.map ?? null}
        bumpMap={texSet?.bumpMap ?? null}
        bumpScale={0.25}
        roughness={0.98}
        metalness={0.0}
      />
    </mesh>
  );
}

/**
 * Distant tree belt around the site horizon for rich depth & realistic industrial framing.
 */
function HorizonTreeBelt({ width, length, season }: { width: number; length: number; season: Season }) {
  const trees = useMemo(() => {
    const out: Array<{ x: number; z: number; s: number; conifer: boolean }> = [];
    const rx = width / 2 + 22;
    const rz = length / 2 + 22;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const distBoost = 1 + ((i * 17) % 10) * 0.055;
      // Leave front approach clear
      const x = Math.cos(a) * rx * distBoost;
      const z = Math.sin(a) * rz * distBoost;
      if (z > length / 2 + 8 && Math.abs(x) < 28) continue;
      out.push({ x, z, s: 0.85 + ((i * 13) % 7) * 0.12, conifer: i % 2 === 0 });
    }
    return out;
  }, [width, length]);

  const [c1, c2, c3] = foliagePalette("tree_conifer", season, "#1D4E34");
  const [d1, d2, d3] = foliagePalette("tree_deciduous", season, "#2D7A46");

  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, -0.15, t.z]} scale={[t.s, t.s, t.s]}>
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[0.24, 0.36, 3.0, 6]} />
            <meshStandardMaterial color="#4A3528" roughness={0.95} />
          </mesh>
          {t.conifer ? (
            <>
              <mesh position={[0, 3.2, 0]}><coneGeometry args={[2.5, 3.6, 8]} /><meshStandardMaterial color={c1} roughness={0.92} /></mesh>
              <mesh position={[0, 5.1, 0]}><coneGeometry args={[1.95, 3.0, 8]} /><meshStandardMaterial color={c2} roughness={0.92} /></mesh>
              <mesh position={[0, 6.6, 0]}><coneGeometry args={[1.3, 2.4, 8]} /><meshStandardMaterial color={c3} roughness={0.92} /></mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 4.4, 0]}><sphereGeometry args={[2.1, 9, 8]} /><meshStandardMaterial color={d1} roughness={0.92} /></mesh>
              <mesh position={[1.1, 4.0, 0.6]}><sphereGeometry args={[1.45, 8, 7]} /><meshStandardMaterial color={d2} roughness={0.92} /></mesh>
              <mesh position={[-1.0, 4.2, -0.5]}><sphereGeometry args={[1.5, 8, 7]} /><meshStandardMaterial color={d3} roughness={0.92} /></mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}

function ProceduralAsset({
  item,
  yOffset,
  season,
  isNight,
}: {
  item: SiteAssetItem;
  yOffset: number;
  season: Season;
  isNight: boolean;
}) {
  const { kind, x, z, rot_y, color, scale = 1 } = item;
  const headlightOn = isNight;

  if (kind === "custom_glb") {
    return <CustomGlbAsset url={item.glb_url} position={[x, yOffset, z]} rotationY={rot_y} scale={scale} fallbackColor={color} />;
  }

  if (kind === "tractor") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        {/* Chassis */}
        <mesh position={[0, 0.72, 0.2]} castShadow><boxGeometry args={[1.1, 0.45, 3.4]} /><meshStandardMaterial color="#1F2937" roughness={0.7} metalness={0.5} /></mesh>
        {/* Engine hood */}
        <mesh position={[0, 1.32, 0.95]} castShadow><boxGeometry args={[1.25, 0.85, 2.1]} /><meshStandardMaterial color={color} roughness={0.35} metalness={0.3} /></mesh>
        {/* Grille */}
        <mesh position={[0, 1.28, 2.01]}><boxGeometry args={[0.98, 0.56, 0.05]} /><meshStandardMaterial color="#111827" roughness={0.6} /></mesh>
        {/* Front counterweight */}
        <mesh position={[0, 0.8, 2.18]} castShadow><boxGeometry args={[0.95, 0.42, 0.34]} /><meshStandardMaterial color="#334155" metalness={0.7} roughness={0.5} /></mesh>
        {/* Cab frame + glass */}
        <mesh position={[0, 2.15, -0.58]} castShadow><boxGeometry args={[1.48, 1.28, 1.56]} /><meshStandardMaterial color="#38BDF8" metalness={0.85} roughness={0.12} transparent opacity={0.72} /></mesh>
        <mesh position={[0, 2.84, -0.58]} castShadow><boxGeometry args={[1.72, 0.16, 1.82]} /><meshStandardMaterial color={color} roughness={0.38} /></mesh>
        {/* Beacon */}
        <mesh position={[0.45, 3.02, -0.5]}><cylinderGeometry args={[0.09, 0.09, 0.18, 8]} /><meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={isNight ? 2.2 : 0.4} /></mesh>
        {/* Exhaust */}
        <mesh position={[0.72, 2.1, 1.25]}><cylinderGeometry args={[0.06, 0.06, 1.35, 8]} /><meshStandardMaterial color="#334155" metalness={0.85} roughness={0.35} /></mesh>
        {/* Rear fenders */}
        {[-0.98, 0.98].map((wx) => (
          <mesh key={`fend-${wx}`} position={[wx, 1.62, -0.9]} castShadow><boxGeometry args={[0.58, 0.12, 1.6]} /><meshStandardMaterial color={color} roughness={0.4} /></mesh>
        ))}
        {/* Wheels with yellow agri rims */}
        <Wheel x={-1.08} y={0.86} z={-0.9} r={0.86} w={0.54} rimColor="#FACC15" />
        <Wheel x={1.08} y={0.86} z={-0.9} r={0.86} w={0.54} rimColor="#FACC15" />
        <Wheel x={-0.95} y={0.56} z={1.32} r={0.56} w={0.36} rimColor="#FACC15" />
        <Wheel x={0.95} y={0.56} z={1.32} r={0.56} w={0.36} rimColor="#FACC15" />
        {/* Headlights */}
        {[-0.4, 0.4].map((hx) => (
          <mesh key={hx} position={[hx, 1.26, 2.04]}>
            <boxGeometry args={[0.24, 0.14, 0.04]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={headlightOn ? 3.2 : 0.2} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "semi_truck" || kind === "cargo_truck" || kind === "bus" || kind === "van") {
    const isSemi = kind === "semi_truck";
    const isBus = kind === "bus";
    const isVan = kind === "van";
    const boxLen = isSemi ? 13.0 : isBus ? 10.6 : isVan ? 5.6 : 5.6;
    const boxH = isVan ? 2.1 : isBus ? 2.6 : 2.75;
    const boxW = isVan ? 2.08 : 2.52;
    const boxZ = isSemi ? -1.4 : isBus ? 0 : -0.6;
    const cabZ = isSemi ? 6.4 : 3.2;
    const frontZ = isSemi ? 7.62 : isBus ? 5.32 : isVan ? 2.82 : 4.42;

    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        {/* Frame / Chassis */}
        <mesh position={[0, 0.72, isSemi ? 0.2 : 0.3]} castShadow>
          <boxGeometry args={[1.6, 0.32, isSemi ? 14.4 : boxLen + 1.2]} />
          <meshStandardMaterial color="#1F2937" roughness={0.75} metalness={0.5} />
        </mesh>
        {/* Main Cargo Body */}
        <mesh position={[0, isVan ? 1.55 : 2.48, boxZ]} castShadow receiveShadow>
          <boxGeometry args={[boxW, boxH, boxLen]} />
          <meshStandardMaterial color={color} roughness={0.38} metalness={0.25} />
        </mesh>
        {/* Accent stripe on trailer/van */}
        <mesh position={[0, isVan ? 1.35 : 2.25, boxZ]}>
          <boxGeometry args={[boxW + 0.03, 0.22, boxLen - 0.1]} />
          <meshStandardMaterial color={isBus ? "#F97316" : "#2563EB"} roughness={0.4} metalness={0.3} />
        </mesh>
        {/* Separate Tractor Cab */}
        {!isBus && !isVan && (
          <>
            <mesh position={[0, 1.85, cabZ]} castShadow>
              <boxGeometry args={[2.45, 2.25, 2.4]} />
              <meshStandardMaterial color="#1E293B" roughness={0.3} metalness={0.55} />
            </mesh>
            {/* Roof fairing */}
            <mesh position={[0, 3.12, cabZ - 0.2]} castShadow>
              <boxGeometry args={[2.38, 0.34, 1.8]} />
              <meshStandardMaterial color="#1E293B" roughness={0.3} metalness={0.55} />
            </mesh>
            {/* Side mirrors */}
            {[-1.36, 1.36].map((mx) => (
              <mesh key={mx} position={[mx, 2.05, cabZ + 0.9]}>
                <boxGeometry args={[0.16, 0.55, 0.12]} />
                <meshStandardMaterial color="#0F172A" />
              </mesh>
            ))}
            {/* Grille & Bumper */}
            <mesh position={[0, 1.15, cabZ + 1.22]}><boxGeometry args={[1.6, 0.72, 0.05]} /><meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.3} /></mesh>
            <mesh position={[0, 0.65, cabZ + 1.22]}><boxGeometry args={[2.48, 0.34, 0.18]} /><meshStandardMaterial color="#475569" metalness={0.6} /></mesh>
            {/* Exhaust pipe */}
            <mesh position={[-1.24, 2.1, cabZ - 1.1]}><cylinderGeometry args={[0.07, 0.07, 2.2, 8]} /><meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.2} /></mesh>
          </>
        )}
        {/* Windshield */}
        <mesh position={[0, isVan ? 1.88 : 2.22, frontZ]}>
          <boxGeometry args={[boxW - 0.35, 0.82, 0.06]} />
          <meshStandardMaterial color="#38BDF8" metalness={0.92} roughness={0.08} />
        </mesh>
        {/* Wheels */}
        {isSemi ? (
          <>
            <Wheel x={-1.18} y={0.52} z={6.4} r={0.52} w={0.34} />
            <Wheel x={1.18} y={0.52} z={6.4} r={0.52} w={0.34} />
            <Wheel x={-1.18} y={0.52} z={4.2} r={0.52} w={0.34} />
            <Wheel x={1.18} y={0.52} z={4.2} r={0.52} w={0.34} />
            <Wheel x={-1.18} y={0.52} z={-4.6} r={0.52} w={0.34} />
            <Wheel x={1.18} y={0.52} z={-4.6} r={0.52} w={0.34} />
            <Wheel x={-1.18} y={0.52} z={-5.8} r={0.52} w={0.34} />
            <Wheel x={1.18} y={0.52} z={-5.8} r={0.52} w={0.34} />
            <Wheel x={-1.18} y={0.52} z={-7.0} r={0.52} w={0.34} />
            <Wheel x={1.18} y={0.52} z={-7.0} r={0.52} w={0.34} />
          </>
        ) : (
          <>
            <Wheel x={-1.08} y={0.48} z={frontZ - 1.2} r={0.48} w={0.32} />
            <Wheel x={1.08} y={0.48} z={frontZ - 1.2} r={0.48} w={0.32} />
            <Wheel x={-1.08} y={0.48} z={boxZ - boxLen * 0.3} r={0.48} w={0.32} />
            <Wheel x={1.08} y={0.48} z={boxZ - boxLen * 0.3} r={0.48} w={0.32} />
          </>
        )}
        {/* Headlights & Taillights */}
        {[-0.92, 0.92].map((lx) => (
          <mesh key={`hl-${lx}`} position={[lx, 0.85, frontZ + 0.02]}>
            <boxGeometry args={[0.38, 0.16, 0.04]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={headlightOn ? 3.2 : 0.25} />
          </mesh>
        ))}
        {[-0.96, 0.96].map((lx) => (
          <mesh key={`tl-${lx}`} position={[lx, 0.85, boxZ - boxLen / 2 - 0.02]}>
            <boxGeometry args={[0.34, 0.14, 0.04]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={headlightOn ? 2.2 : 0.3} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "sedan" || kind === "suv" || kind === "pickup") {
    const h = kind === "sedan" ? 1.48 : 1.85;
    const len = kind === "pickup" ? 5.2 : kind === "suv" ? 4.8 : 4.55;
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.62, 0]} castShadow><boxGeometry args={[1.88, 0.62, len]} /><meshStandardMaterial color={color} metalness={0.68} roughness={0.22} /></mesh>
        <mesh position={[0, 0.72 + (h - 0.68) * 0.48, kind === "pickup" ? 0.35 : -0.18]} castShadow>
          <boxGeometry args={[1.64, h - 0.76, kind === "pickup" ? len * 0.4 : len * 0.56]} />
          <meshStandardMaterial color="#0F172A" metalness={0.88} roughness={0.14} />
        </mesh>
        {/* Wheels */}
        <Wheel x={-0.9} y={0.36} z={len * 0.31} r={0.36} w={0.22} />
        <Wheel x={0.9} y={0.36} z={len * 0.31} r={0.36} w={0.22} />
        <Wheel x={-0.9} y={0.36} z={-len * 0.31} r={0.36} w={0.22} />
        <Wheel x={0.9} y={0.36} z={-len * 0.31} r={0.36} w={0.22} />
        {/* Lights */}
        {[-0.64, 0.64].map((lx) => (
          <mesh key={`chl-${lx}`} position={[lx, 0.64, len / 2 + 0.02]}>
            <boxGeometry args={[0.32, 0.14, 0.04]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={headlightOn ? 2.8 : 0.25} />
          </mesh>
        ))}
        {[-0.64, 0.64].map((lx) => (
          <mesh key={`ctl-${lx}`} position={[lx, 0.64, -len / 2 - 0.02]}>
            <boxGeometry args={[0.32, 0.12, 0.04]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={headlightOn ? 2.0 : 0.3} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "silo") {
    return (
      <group position={[x, yOffset, z]}>
        {/* Concrete base pad */}
        <mesh position={[0, 0.15, 0]} receiveShadow><cylinderGeometry args={[2.3, 2.35, 0.3, 20]} /><meshStandardMaterial color="#64748B" roughness={0.9} /></mesh>
        {/* Main steel drum */}
        <mesh position={[0, 3.85, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.0, 7.1, 24]} />
          <meshStandardMaterial color={color} metalness={0.82} roughness={0.28} />
        </mesh>
        {/* Stiffener rings */}
        {[1.5, 3.0, 4.5, 6.0].map((ry) => (
          <mesh key={ry} position={[0, ry, 0]}>
            <cylinderGeometry args={[2.06, 2.06, 0.1, 24]} />
            <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}
        {/* Roof cone */}
        <mesh position={[0, 8.12, 0]} castShadow>
          <coneGeometry args={[2.18, 1.48, 24]} />
          <meshStandardMaterial color={season === "winter" ? "#E2E8F0" : "#94A3B8"} metalness={0.72} roughness={0.34} />
        </mesh>
        {/* Ladder */}
        <mesh position={[2.08, 4.0, 0]}><boxGeometry args={[0.1, 7.2, 0.45]} /><meshStandardMaterial color="#334155" metalness={0.8} /></mesh>
      </group>
    );
  }

  if (kind === "container") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.44, 2.59, 12.19]} />
          <meshStandardMaterial color={color} roughness={0.52} metalness={0.52} />
        </mesh>
        {/* Vertical corrugation ribs */}
        {Array.from({ length: 11 }).map((_, idx) => {
          const rz = -5.4 + idx * 1.08;
          return (
            <mesh key={idx} position={[0, 1.3, rz]}>
              <boxGeometry args={[2.5, 2.38, 0.14]} />
              <meshStandardMaterial color={color} roughness={0.55} metalness={0.55} />
            </mesh>
          );
        })}
        {/* End door frame */}
        <mesh position={[0, 1.3, 6.12]}><boxGeometry args={[2.3, 2.4, 0.06]} /><meshStandardMaterial color="#1E293B" metalness={0.6} /></mesh>
      </group>
    );
  }

  if (kind === "forklift" || kind === "telehandler") {
    const isTele = kind === "telehandler";
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, isTele ? 0.95 : 0.78, -0.3]} castShadow>
          <boxGeometry args={[isTele ? 1.9 : 1.28, isTele ? 1.0 : 0.86, isTele ? 3.8 : 2.15]} />
          <meshStandardMaterial color={color} roughness={0.4} metalness={0.28} />
        </mesh>
        <mesh position={[0, isTele ? 1.85 : 1.65, -0.35]} castShadow>
          <boxGeometry args={[1.15, 0.92, 1.22]} />
          <meshStandardMaterial color="#1E293B" wireframe={!isTele} metalness={0.6} />
        </mesh>
        <Wheel x={-0.68} y={0.38} z={0.55} r={0.38} w={0.24} rimColor="#1E293B" />
        <Wheel x={0.68} y={0.38} z={0.55} r={0.38} w={0.24} rimColor="#1E293B" />
        <Wheel x={-0.62} y={0.3} z={-0.95} r={0.3} w={0.2} rimColor="#1E293B" />
        <Wheel x={0.62} y={0.3} z={-0.95} r={0.3} w={0.2} rimColor="#1E293B" />
        {isTele ? (
          <mesh position={[0.35, 1.8, 1.6]} rotation={[0.25, 0, 0]} castShadow><boxGeometry args={[0.38, 0.38, 4.0]} /><meshStandardMaterial color="#334155" metalness={0.7} /></mesh>
        ) : (
          <>
            <mesh position={[-0.35, 1.25, 0.9]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
            <mesh position={[0.35, 1.25, 0.9]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
            <mesh position={[-0.32, 0.22, 1.48]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.85} /></mesh>
            <mesh position={[0.32, 0.22, 1.48]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.85} /></mesh>
          </>
        )}
      </group>
    );
  }

  if (kind === "trailer") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[2.32, 1.42, 5.2]} /><meshStandardMaterial color={color} roughness={0.48} metalness={0.2} /></mesh>
        <mesh position={[0, 0.68, 0.2]}><boxGeometry args={[1.6, 0.22, 5.8]} /><meshStandardMaterial color="#334155" /></mesh>
        <Wheel x={-1.12} y={0.5} z={-1.25} r={0.5} w={0.34} rimColor="#FACC15" />
        <Wheel x={1.12} y={0.5} z={-1.25} r={0.5} w={0.34} rimColor="#FACC15" />
        <Wheel x={-1.12} y={0.5} z={1.15} r={0.5} w={0.34} rimColor="#FACC15" />
        <Wheel x={1.12} y={0.5} z={1.15} r={0.5} w={0.34} rimColor="#FACC15" />
      </group>
    );
  }

  if (kind === "lamp_post") {
    return (
      <group position={[x, yOffset, z]}>
        {/* Concrete pedestal */}
        <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.24, 0.3, 0.7, 10]} /><meshStandardMaterial color="#64748B" roughness={0.9} /></mesh>
        {/* Pole */}
        <mesh position={[0, 4.0, 0]} castShadow><cylinderGeometry args={[0.07, 0.14, 7.2, 10]} /><meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} /></mesh>
        {/* Arm */}
        <mesh position={[0, 7.55, 0.55]}><boxGeometry args={[0.14, 0.12, 1.25]} /><meshStandardMaterial color="#334155" metalness={0.85} /></mesh>
        {/* Luminaire */}
        <mesh position={[0, 7.45, 1.05]}>
          <boxGeometry args={[0.38, 0.14, 0.58]} />
          <meshStandardMaterial color={isNight ? "#FEF3C7" : "#CBD5E1"} emissive={isNight ? "#FBBF24" : "#000000"} emissiveIntensity={isNight ? 3.0 : 0} />
        </mesh>
        {isNight && <pointLight position={[0, 7.0, 1.1]} intensity={42} distance={30} decay={2} color="#FDE68A" />}
      </group>
    );
  }

  if (kind === "combine_harvester" || kind === "sprayer" || kind === "baler" || kind === "wheel_loader" || kind === "excavator" || kind === "crane_truck") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.6, -0.4]} castShadow><boxGeometry args={[2.5, 1.6, 5.2]} /><meshStandardMaterial color={color} roughness={0.42} metalness={0.32} /></mesh>
        <mesh position={[0, 2.5, 1.6]} castShadow><boxGeometry args={[1.9, 1.3, 1.6]} /><meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.2} /></mesh>
        <Wheel x={-1.3} y={0.72} z={1.2} r={0.72} w={0.42} rimColor="#E2E8F0" />
        <Wheel x={1.3} y={0.72} z={1.2} r={0.72} w={0.42} rimColor="#E2E8F0" />
        <Wheel x={-1.25} y={0.62} z={-1.6} r={0.62} w={0.38} rimColor="#E2E8F0" />
        <Wheel x={1.25} y={0.62} z={-1.6} r={0.62} w={0.38} rimColor="#E2E8F0" />
        {(kind === "crane_truck" || kind === "excavator") && (
          <mesh position={[0, 3.2, -0.8]} rotation={[0.42, 0, 0]} castShadow><boxGeometry args={[0.62, 0.62, 7.6]} /><meshStandardMaterial color={color} metalness={0.5} /></mesh>
        )}
      </group>
    );
  }

  if (kind === "fuel_tank") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[1.15, 1.15, 5.6, 20]} /><meshStandardMaterial color={color} metalness={0.78} roughness={0.3} /></mesh>
        <mesh position={[0, 0.35, -1.6]}><boxGeometry args={[2.2, 0.7, 0.4]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0, 0.35, 1.6]}><boxGeometry args={[2.2, 0.7, 0.4]} /><meshStandardMaterial color="#334155" /></mesh>
      </group>
    );
  }

  if (kind === "hvac_unit") {
    return <mesh position={[x, yOffset + 0.8, z]} rotation={[0, rot_y, 0]} castShadow><boxGeometry args={[2.2, 1.6, 1.2]} /><meshStandardMaterial color={color} metalness={0.55} roughness={0.42} /></mesh>;
  }

  if (kind === "canopy") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 4.0, 0]} castShadow><boxGeometry args={[8.0, 0.25, 5.0]} /><meshStandardMaterial color={color} metalness={0.62} roughness={0.38} /></mesh>
        {[[-3.6, -2.1], [3.6, -2.1], [-3.6, 2.1], [3.6, 2.1]].map(([px, pz], i) => (
          <mesh key={i} position={[px, 2.0, pz]} castShadow><boxGeometry args={[0.2, 4.0, 0.2]} /><meshStandardMaterial color="#334155" metalness={0.75} /></mesh>
        ))}
      </group>
    );
  }

  if (kind === "gate_barrier") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[-2.2, 0.6, 0]} castShadow><boxGeometry args={[0.45, 1.2, 0.45]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0.2, 0.95, 0]} castShadow><boxGeometry args={[4.6, 0.12, 0.1]} /><meshStandardMaterial color={color} /></mesh>
      </group>
    );
  }

  if (kind === "fence_segment") {
    return <mesh position={[x, yOffset + 1.1, z]} rotation={[0, rot_y, 0]} castShadow><boxGeometry args={[12, 2.2, 0.14]} /><meshStandardMaterial color={color} metalness={0.62} roughness={0.48} /></mesh>;
  }

  // Multi-layered detailed trees (seasonal!)
  if (kind === "tree_conifer") {
    const [c1, c2, c3] = foliagePalette("tree_conifer", season, color);
    return (
      <group position={[x, yOffset, z]}>
        <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.18, 0.3, 2.2, 8]} /><meshStandardMaterial color="#4A3528" roughness={0.95} /></mesh>
        <mesh position={[0, 2.7, 0]} castShadow><coneGeometry args={[2.2, 2.8, 10]} /><meshStandardMaterial color={c1} roughness={0.92} /></mesh>
        <mesh position={[0, 4.2, 0]} castShadow><coneGeometry args={[1.8, 2.6, 10]} /><meshStandardMaterial color={c2} roughness={0.92} /></mesh>
        <mesh position={[0, 5.6, 0]} castShadow><coneGeometry args={[1.3, 2.3, 10]} /><meshStandardMaterial color={c3} roughness={0.92} /></mesh>
        <mesh position={[0, 6.8, 0]} castShadow><coneGeometry args={[0.75, 1.6, 10]} /><meshStandardMaterial color={season === "winter" ? "#EEF2F6" : c2} roughness={0.9} /></mesh>
      </group>
    );
  }

  const [d1, d2, d3] = foliagePalette("tree_deciduous", season, color);
  return (
    <group position={[x, yOffset, z]}>
      <mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.2, 0.34, 3.2, 8]} /><meshStandardMaterial color="#523A2B" roughness={0.95} /></mesh>
      <mesh position={[0, 4.2, 0]} castShadow><sphereGeometry args={[1.75, 11, 10]} /><meshStandardMaterial color={d1} roughness={0.9} /></mesh>
      <mesh position={[1.05, 3.85, 0.55]} castShadow><sphereGeometry args={[1.25, 10, 9]} /><meshStandardMaterial color={d2} roughness={0.9} /></mesh>
      <mesh position={[-1.0, 3.95, -0.45]} castShadow><sphereGeometry args={[1.3, 10, 9]} /><meshStandardMaterial color={d3} roughness={0.9} /></mesh>
      <mesh position={[0.25, 5.2, -0.3]} castShadow><sphereGeometry args={[1.15, 10, 9]} /><meshStandardMaterial color={d2} roughness={0.9} /></mesh>
    </group>
  );
}

export function SiteEnvironment3D() {
  const enabled = useSiteStore((s) => s.enabled);
  const fenceEnabled = useSiteStore((s) => s.fence_enabled ?? true);
  const width = useSiteStore((s) => s.width_m);
  const length = useSiteStore((s) => s.length_m);
  const mode = useSiteStore((s) => s.terrain_mode);
  const terrain = useSiteStore((s) => s.terrain);
  const groundPbr = useSiteStore((s) => s.ground_pbr);
  const season = useSiteStore((s) => s.season);
  const timeOfDay = useSiteStore((s) => s.time_of_day);
  const roads = useSiteStore((s) => s.roads);
  const parking = useSiteStore((s) => s.parking);
  const assets = useSiteStore((s) => s.assets);
  const selectedAssetId = useSiteStore((s) => s.selectedAssetId);
  const setSelectedAssetId = useSiteStore((s) => s.setSelectedAssetId);
  const setDraggingAsset = useSiteStore((s) => s.setDraggingAsset);
  const draggingAsset = useSiteStore((s) => s.draggingAsset);
  const updateAsset = useSiteStore((s) => s.updateAsset);

  const isNight = timeOfDay === "night" || timeOfDay === "blue_hour";
  const texKind = useMemo(() => resolveTexKind(season, mode, terrain.material), [season, mode, terrain.material]);
  const asphaltTex = useMemo(() => (typeof document === "undefined" ? null : getGroundTextureSet("asphalt", 2, 10)), []);
  const gravelTex = useMemo(() => (typeof document === "undefined" ? null : getGroundTextureSet("gravel", 2, 10)), []);
  const concreteTex = useMemo(() => (typeof document === "undefined" ? null : getGroundTextureSet("concrete", 3, 6)), []);

  if (!enabled) return null;

  const hw = width / 2;
  const hl = length / 2;

  return (
    <group name="site-environment-v42">
      {/* Infinite surrounding landscape + distant tree belt */}
      <HorizonGround season={season} mode={mode} />
      <HorizonTreeBelt width={width} length={length} season={season} />

      {/* Textured vertex-displaced site plot */}
      <TerrainMesh
        width={width}
        length={length}
        terrain={terrain}
        texKind={texKind}
        metalness={groundPbr.metalness}
        roughness={groundPbr.roughness}
      />

      {/* Plot boundary outline */}
      <Line
        points={[[-hw, 0.12, -hl], [hw, 0.12, -hl], [hw, 0.12, hl], [-hw, 0.12, hl], [-hw, 0.12, -hl]]}
        color={season === "winter" ? "#0284C7" : "#F97316"}
        lineWidth={1.6}
        dashed
        dashSize={2.0}
        gapSize={1.4}
      />

      {/* Perimeter fence with steel posts and front entrance gate opening */}
      {fenceEnabled && (
        <group name="site-perimeter-fence">
          {/* Back wall */}
          <mesh position={[0, 1.05, -hl]} castShadow receiveShadow>
            <boxGeometry args={[width, 2.1, 0.16]} />
            <meshStandardMaterial color={season === "winter" ? "#7C8A9A" : "#475569"} metalness={0.62} roughness={0.48} />
          </mesh>
          {/* Left wall */}
          <mesh position={[-hw, 1.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 2.1, length]} />
            <meshStandardMaterial color={season === "winter" ? "#7C8A9A" : "#475569"} metalness={0.62} roughness={0.48} />
          </mesh>
          {/* Right wall */}
          <mesh position={[hw, 1.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 2.1, length]} />
            <meshStandardMaterial color={season === "winter" ? "#7C8A9A" : "#475569"} metalness={0.62} roughness={0.48} />
          </mesh>
          {/* Front wall with 14m gate opening */}
          <mesh position={[-(hw + 7) / 2, 1.05, hl]} castShadow receiveShadow>
            <boxGeometry args={[Math.max(4, hw - 7), 2.1, 0.16]} />
            <meshStandardMaterial color={season === "winter" ? "#7C8A9A" : "#475569"} metalness={0.62} roughness={0.48} />
          </mesh>
          <mesh position={[(hw + 7) / 2, 1.05, hl]} castShadow receiveShadow>
            <boxGeometry args={[Math.max(4, hw - 7), 2.1, 0.16]} />
            <meshStandardMaterial color={season === "winter" ? "#7C8A9A" : "#475569"} metalness={0.62} roughness={0.48} />
          </mesh>
          {/* Gate pillars */}
          {[-7, 7].map((gx) => (
            <mesh key={gx} position={[gx, 1.35, hl]} castShadow>
              <boxGeometry args={[0.55, 2.7, 0.55]} />
              <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
        </group>
      )}

      {/* Roads with curbs & dashed center markings */}
      {roads.map((r) => {
        const tex = r.surface === "concrete" ? concreteTex : r.surface === "gravel" ? gravelTex : asphaltTex;
        const ry = sampleTerrainHeight(terrain, width, length, r.x, r.z);
        const dashes = Math.max(2, Math.floor((r.length_m - 4) / 6));
        return (
          <group key={r.id} position={[r.x, ry + 0.02, r.z]} rotation={[0, (r.rotation_deg * Math.PI) / 180, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[r.width_m, 0.06, r.length_m]} />
              <meshStandardMaterial
                color={season === "winter" ? "#8FA0B2" : "#FFFFFF"}
                map={tex?.map ?? null}
                bumpMap={tex?.bumpMap ?? null}
                bumpScale={0.14}
                roughness={0.92}
              />
            </mesh>
            {/* Concrete curbs */}
            {r.surface !== "gravel" &&
              [-r.width_m / 2 - 0.14, r.width_m / 2 + 0.14].map((cx, i) => (
                <mesh key={i} position={[cx, 0.07, 0]} receiveShadow>
                  <boxGeometry args={[0.28, 0.14, r.length_m]} />
                  <meshStandardMaterial color={season === "winter" ? "#CBD5E1" : "#94A3B8"} roughness={0.85} />
                </mesh>
              ))}
            {/* Dashed markings */}
            {r.surface === "asphalt" &&
              Array.from({ length: dashes }).map((_, idx) => {
                const dz = -r.length_m / 2 + 4 + idx * 6;
                return (
                  <mesh key={idx} position={[0, 0.036, dz]}>
                    <boxGeometry args={[0.16, 0.01, 2.8]} />
                    <meshStandardMaterial color="#F1F5F9" roughness={0.6} />
                  </mesh>
                );
              })}
          </group>
        );
      })}

      {/* Parking zones with textured asphalt & stall stripes */}
      {parking.map((pk) => {
        const cols = Math.max(2, Math.floor(pk.width_m / (pk.stall_type === "truck" ? 4.2 : 2.8)));
        const py = sampleTerrainHeight(terrain, width, length, pk.x, pk.z);
        return (
          <group key={pk.id} position={[pk.x, py + 0.025, pk.z]} rotation={[0, (pk.rotation_deg * Math.PI) / 180, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[pk.width_m, 0.05, pk.length_m]} />
              <meshStandardMaterial
                color={season === "winter" ? "#94A3B8" : "#FFFFFF"}
                map={asphaltTex?.map ?? null}
                bumpMap={asphaltTex?.bumpMap ?? null}
                bumpScale={0.1}
                roughness={0.9}
              />
            </mesh>
            {Array.from({ length: cols + 1 }).map((_, idx) => {
              const sx = -pk.width_m / 2 + (idx * pk.width_m) / cols;
              return (
                <mesh key={idx} position={[sx, 0.03, 0]}>
                  <boxGeometry args={[0.09, 0.01, pk.length_m - 0.8]} />
                  <meshStandardMaterial color="#F8FAFC" />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {/* Detailed vehicles, machinery, silos, containers & seasonal trees (click to select & drag!) */}
      {assets.map((item) => {
        const ay = sampleTerrainHeight(terrain, width, length, item.x, item.z);
        const isSelected = selectedAssetId === item.id;
        return (
          <group
            key={item.id}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedAssetId(item.id);
            }}
            onPointerDown={(e) => {
              if (isSelected) {
                e.stopPropagation();
                setDraggingAsset(true);
              }
            }}
          >
            <ProceduralAsset item={item} yOffset={ay} season={season} isNight={isNight} />
            {/* Soft contact shadow disc */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[item.x, ay + 0.03, item.z]}>
              <circleGeometry args={[item.kind === "semi_truck" || item.kind === "container" ? 3.8 : 2.1, 18]} />
              <meshBasicMaterial color="#000000" transparent opacity={isNight ? 0.35 : 0.18} depthWrite={false} />
            </mesh>
            {/* Selection highlight ring */}
            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[item.x, ay + 0.08, item.z]}>
                <ringGeometry args={[2.6, 3.05, 32]} />
                <meshBasicMaterial color="#F97316" side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Invisible drag plane active only while dragging a selected object */}
      {draggingAsset && selectedAssetId && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.2, 0]}
          onPointerMove={(e) => {
            e.stopPropagation();
            const nx = Number(Math.max(-hw, Math.min(hw, e.point.x)).toFixed(1));
            const nz = Number(Math.max(-hl, Math.min(hl, e.point.z)).toFixed(1));
            updateAsset(selectedAssetId, { x: nx, z: nz });
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setDraggingAsset(false);
          }}
        >
          <planeGeometry args={[width * 2, length * 2]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </group>
  );
}
