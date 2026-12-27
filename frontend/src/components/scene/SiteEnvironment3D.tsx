"use client";

import React, { useEffect, useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { CustomGlbAsset } from "@/components/scene/CustomGlbAsset";
import { sampleTerrainHeight, TERRAIN_MATERIAL_COLORS } from "@/lib/terrainEngine";
import { useSiteStore } from "@/store/useSiteStore";
import type { Season, SiteAssetItem, TerrainMaterial, TerrainState } from "@/types/site";

function groundColor(season: Season, mode: string, mat: TerrainMaterial): string {
  if (season === "winter") return "#DCE6F0";
  if (mat && mat !== "concrete" && TERRAIN_MATERIAL_COLORS[mat]) {
    if (season === "autumn" && mat === "grass") return "#8A7A4E";
    if (season === "spring" && mat === "grass") return "#4E8248";
    return TERRAIN_MATERIAL_COLORS[mat].color;
  }
  if (season === "autumn") return mode === "industrial" ? "#7C7466" : "#8A7A4E";
  if (season === "spring") return mode === "industrial" ? "#68736A" : "#4E8248";
  return mode === "industrial" ? "#3D444E" : "#3E6B3E";
}

function foliageColor(kind: "tree_deciduous" | "tree_conifer", season: Season, custom: string): string {
  if (season === "winter") return kind === "tree_conifer" ? "#2E5442" : "#94A3B8";
  if (season === "autumn") return kind === "tree_deciduous" ? "#C2591A" : "#244D36";
  if (season === "spring") return kind === "tree_deciduous" ? "#4ADE80" : "#1F6E42";
  return custom;
}

function TerrainMesh({
  width,
  length,
  terrain,
  color,
  metalness,
  roughness,
}: {
  width: number;
  length: number;
  terrain: TerrainState;
  color: string;
  metalness: number;
  roughness: number;
}) {
  const g = Math.max(2, terrain.grid_size);
  const segs = g - 1;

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
      pos.setY(i, h - 0.04);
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

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        key={terrain.show_height_map ? "terrain-hm" : "terrain-std"}
        color={terrain.show_height_map ? "#FFFFFF" : color}
        vertexColors={terrain.show_height_map}
        roughness={roughness}
        metalness={terrain.show_height_map ? 0.0 : metalness}
      />
    </mesh>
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
        <mesh position={[0, 1.0, 0]} castShadow><boxGeometry args={[1.6, 0.9, 3.8]} /><meshStandardMaterial color={color} roughness={0.42} metalness={0.25} /></mesh>
        <mesh position={[0, 2.05, -0.5]} castShadow><boxGeometry args={[1.5, 1.25, 1.6]} /><meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.25} /></mesh>
        <mesh position={[0, 2.75, -0.5]} castShadow><boxGeometry args={[1.7, 0.14, 1.8]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[0.65, 2.1, 0.9]}><cylinderGeometry args={[0.06, 0.06, 1.2, 8]} /><meshStandardMaterial color="#334155" metalness={0.8} /></mesh>
        {[-1.05, 1.05].map((wx) => (
          <mesh key={`rw-${wx}`} position={[wx, 0.85, -0.9]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 0.5, 14]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        ))}
        {[-0.95, 0.95].map((wx) => (
          <mesh key={`fw-${wx}`} position={[wx, 0.55, 1.25]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.55, 0.55, 0.36, 12]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        ))}
        {headlightOn && (
          <mesh position={[0, 1.05, 1.92]}>
            <boxGeometry args={[1.1, 0.18, 0.06]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={2.5} />
          </mesh>
        )}
      </group>
    );
  }

  if (kind === "combine_harvester") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 2.1, -0.6]} castShadow><boxGeometry args={[3.2, 2.3, 5.8]} /><meshStandardMaterial color={color} roughness={0.42} metalness={0.3} /></mesh>
        <mesh position={[0, 2.6, 2.4]} castShadow><boxGeometry args={[2.1, 1.5, 1.6]} /><meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.2} /></mesh>
        <mesh position={[0, 0.8, 3.8]} castShadow><boxGeometry args={[4.4, 0.65, 1.1]} /><meshStandardMaterial color="#475569" metalness={0.65} /></mesh>
        {[-1.6, 1.6].map((wx) => (
          <mesh key={`cw-${wx}`} position={[wx, 0.95, 1.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.95, 0.95, 0.6, 14]} /><meshStandardMaterial color="#181A1E" roughness={0.92} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "sprayer" || kind === "baler") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.4, 0]} castShadow><boxGeometry args={[2.4, 1.5, kind === "sprayer" ? 5.6 : 4.2]} /><meshStandardMaterial color={color} roughness={0.48} /></mesh>
        {kind === "sprayer" && (
          <mesh position={[0, 1.3, -2.6]} castShadow><boxGeometry args={[9.0, 0.2, 0.25]} /><meshStandardMaterial color="#94A3B8" metalness={0.7} /></mesh>
        )}
        {[-1.25, 1.25].map((wx) => (
          <mesh key={`spw-${wx}`} position={[wx, 0.65, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.65, 0.65, 0.38, 12]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "trailer") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.45, 0]} castShadow><boxGeometry args={[2.3, 1.4, 5.2]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
        <mesh position={[0, 0.65, 0]}><boxGeometry args={[1.8, 0.2, 5.6]} /><meshStandardMaterial color="#334155" /></mesh>
        {[-1.05, 1.05].map((wx) =>
          [-1.3, 1.1].map((wz) => (
            <mesh key={`tw-${wx}-${wz}`} position={[wx, 0.5, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.5, 0.5, 0.35, 12]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
            </mesh>
          ))
        )}
      </group>
    );
  }

  if (kind === "silo") {
    return (
      <group position={[x, yOffset, z]}>
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.0, 7.2, 20]} />
          <meshStandardMaterial color={color} metalness={0.78} roughness={0.3} />
        </mesh>
        <mesh position={[0, 7.9, 0]} castShadow>
          <coneGeometry args={[2.15, 1.45, 20]} />
          <meshStandardMaterial color={season === "winter" ? "#E2E8F0" : "#94A3B8"} metalness={0.65} roughness={0.38} />
        </mesh>
      </group>
    );
  }

  if (kind === "fuel_tank") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.15, 1.15, 5.6, 18]} />
          <meshStandardMaterial color={color} metalness={0.72} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.35, -1.6]}><boxGeometry args={[2.2, 0.7, 0.4]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0, 0.35, 1.6]}><boxGeometry args={[2.2, 0.7, 0.4]} /><meshStandardMaterial color="#334155" /></mesh>
      </group>
    );
  }

  if (kind === "forklift" || kind === "telehandler") {
    const isTele = kind === "telehandler";
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, isTele ? 0.95 : 0.75, -0.3]} castShadow>
          <boxGeometry args={[isTele ? 1.9 : 1.25, isTele ? 1.1 : 0.9, isTele ? 3.8 : 2.1]} />
          <meshStandardMaterial color={color} roughness={0.44} metalness={0.22} />
        </mesh>
        <mesh position={[0, isTele ? 1.9 : 1.7, -0.35]} castShadow>
          <boxGeometry args={[1.15, 0.9, 1.2]} />
          <meshStandardMaterial color="#1E293B" wireframe={!isTele} metalness={0.6} />
        </mesh>
        {isTele ? (
          <mesh position={[0.35, 1.8, 1.6]} rotation={[0.25, 0, 0]} castShadow>
            <boxGeometry args={[0.38, 0.38, 4.0]} />
            <meshStandardMaterial color="#334155" metalness={0.7} />
          </mesh>
        ) : (
          <>
            <mesh position={[-0.35, 1.2, 0.88]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
            <mesh position={[0.35, 1.2, 0.88]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
            <mesh position={[-0.32, 0.22, 1.45]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.8} /></mesh>
            <mesh position={[0.32, 0.22, 1.45]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.8} /></mesh>
          </>
        )}
      </group>
    );
  }

  if (kind === "wheel_loader" || kind === "excavator") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.25, -0.6]} castShadow><boxGeometry args={[2.4, 1.3, 4.2]} /><meshStandardMaterial color={color} roughness={0.45} metalness={0.3} /></mesh>
        <mesh position={[0, 2.35, -0.3]} castShadow><boxGeometry args={[1.6, 1.15, 1.6]} /><meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.22} /></mesh>
        <mesh position={[0, 1.4, 2.2]} rotation={[kind === "excavator" ? -0.45 : 0.15, 0, 0]} castShadow>
          <boxGeometry args={[kind === "excavator" ? 0.55 : 2.5, 0.75, 2.4]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
        </mesh>
      </group>
    );
  }

  if (kind === "semi_truck" || kind === "cargo_truck" || kind === "bus" || kind === "van") {
    const isSemi = kind === "semi_truck";
    const isBus = kind === "bus";
    const isVan = kind === "van";
    const boxLen = isSemi ? 13.0 : isBus ? 10.6 : isVan ? 5.6 : 5.6;
    const boxH = isVan ? 2.1 : isBus ? 2.6 : 2.7;
    const boxW = isVan ? 2.05 : 2.5;
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, isVan ? 1.4 : 2.25, isSemi ? -1.4 : isBus ? 0 : -0.6]} castShadow>
          <boxGeometry args={[boxW, boxH, boxLen]} />
          <meshStandardMaterial color={color} roughness={0.42} metalness={0.22} />
        </mesh>
        {!isBus && !isVan && (
          <mesh position={[0, 1.65, isSemi ? 6.4 : 3.2]} castShadow>
            <boxGeometry args={[2.45, 2.1, 2.4]} />
            <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.45} />
          </mesh>
        )}
        <mesh position={[0, isVan ? 1.7 : 2.1, isSemi ? 7.62 : isBus ? 5.32 : isVan ? 2.82 : 4.42]}>
          <boxGeometry args={[boxW - 0.35, 0.75, 0.06]} />
          <meshStandardMaterial color="#38BDF8" metalness={0.9} roughness={0.08} />
        </mesh>
        {headlightOn && (
          <mesh position={[0, 0.95, isSemi ? 7.62 : isBus ? 5.32 : isVan ? 2.82 : 4.42]}>
            <boxGeometry args={[boxW - 0.4, 0.2, 0.06]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={2.6} />
          </mesh>
        )}
      </group>
    );
  }

  if (kind === "crane_truck") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[2.5, 0.9, 8.2]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0, 1.9, 2.9]} castShadow><boxGeometry args={[2.4, 1.5, 2.1]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[0, 3.2, -1.0]} rotation={[0.42, 0, 0]} castShadow><boxGeometry args={[0.7, 0.7, 9.2]} /><meshStandardMaterial color={color} /></mesh>
      </group>
    );
  }

  if (kind === "sedan" || kind === "suv" || kind === "pickup") {
    const h = kind === "sedan" ? 1.45 : 1.85;
    const len = kind === "pickup" ? 5.3 : kind === "suv" ? 4.8 : 4.5;
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.58, 0]} castShadow><boxGeometry args={[1.85, 0.65, len]} /><meshStandardMaterial color={color} metalness={0.62} roughness={0.28} /></mesh>
        <mesh position={[0, 0.65 + (h - 0.65) * 0.45, kind === "pickup" ? 0.3 : -0.2]} castShadow>
          <boxGeometry args={[1.65, h - 0.8, kind === "pickup" ? len * 0.38 : len * 0.55]} />
          <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.18} />
        </mesh>
        {headlightOn && (
          <mesh position={[0, 0.62, len / 2 + 0.02]}>
            <boxGeometry args={[1.4, 0.16, 0.04]} />
            <meshStandardMaterial color="#FEF9C3" emissive="#FDE047" emissiveIntensity={2.2} />
          </mesh>
        )}
      </group>
    );
  }

  if (kind === "container") {
    return (
      <mesh position={[x, yOffset + 1.3, z]} rotation={[0, rot_y, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.44, 2.59, 12.19]} />
        <meshStandardMaterial color={color} roughness={0.58} metalness={0.48} />
      </mesh>
    );
  }

  if (kind === "hvac_unit") {
    return (
      <mesh position={[x, yOffset + 0.8, z]} rotation={[0, rot_y, 0]} castShadow>
        <boxGeometry args={[2.2, 1.6, 1.2]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.42} />
      </mesh>
    );
  }

  if (kind === "canopy") {
    return (
      <group position={[x, yOffset, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 4.0, 0]} castShadow><boxGeometry args={[8.0, 0.25, 5.0]} /><meshStandardMaterial color={color} metalness={0.6} roughness={0.4} /></mesh>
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

  if (kind === "lamp_post") {
    return (
      <group position={[x, yOffset, z]}>
        <mesh position={[0, 3.75, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 7.5, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.32} />
        </mesh>
        <mesh position={[0, 7.45, 0.5]}>
          <boxGeometry args={[0.35, 0.16, 1.1]} />
          <meshStandardMaterial color={isNight ? "#FDE68A" : "#94A3B8"} emissive={isNight ? "#FBBF24" : "#000000"} emissiveIntensity={isNight ? 2.4 : 0} />
        </mesh>
        {isNight && <pointLight position={[0, 7.0, 0.6]} intensity={32} distance={26} decay={2} color="#FDE68A" />}
      </group>
    );
  }

  if (kind === "fence_segment") {
    return (
      <mesh position={[x, yOffset + 1.1, z]} rotation={[0, rot_y, 0]} castShadow>
        <boxGeometry args={[12, 2.2, 0.14]} />
        <meshStandardMaterial color={color} metalness={0.62} roughness={0.48} />
      </mesh>
    );
  }

  // Trees (seasonal foliage!)
  const fColor = foliageColor(kind === "tree_conifer" ? "tree_conifer" : "tree_deciduous", season, color);
  if (kind === "tree_conifer") {
    return (
      <group position={[x, yOffset, z]}>
        <mesh position={[0, 1.0, 0]} castShadow><cylinderGeometry args={[0.2, 0.3, 2.0, 7]} /><meshStandardMaterial color="#5C4033" roughness={0.95} /></mesh>
        <mesh position={[0, 3.3, 0]} castShadow><coneGeometry args={[1.9, 3.6, 8]} /><meshStandardMaterial color={fColor} roughness={0.9} /></mesh>
        <mesh position={[0, 5.1, 0]} castShadow><coneGeometry args={[1.35, 2.8, 8]} /><meshStandardMaterial color={season === "winter" ? "#DCE6F0" : fColor} roughness={0.9} /></mesh>
      </group>
    );
  }
  return (
    <group position={[x, yOffset, z]}>
      <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.22, 0.32, 2.8, 7]} /><meshStandardMaterial color="#5C4033" roughness={0.95} /></mesh>
      <mesh position={[0, 4.1, 0]} castShadow><dodecahedronGeometry args={[1.95, 0]} /><meshStandardMaterial color={fColor} roughness={0.92} /></mesh>
    </group>
  );
}

export function SiteEnvironment3D() {
  const enabled = useSiteStore((s) => s.enabled);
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

  const isNight = timeOfDay === "night" || timeOfDay === "blue_hour";
  const gColor = useMemo(() => groundColor(season, mode, terrain.material), [season, mode, terrain.material]);
  if (!enabled) return null;

  const hw = width / 2;
  const hl = length / 2;

  return (
    <group name="site-environment-v41">
      {/* Real vertex-displaced heightmap terrain */}
      <TerrainMesh
        width={width}
        length={length}
        terrain={terrain}
        color={gColor}
        metalness={groundPbr.metalness}
        roughness={groundPbr.roughness}
      />

      {/* Plot boundary outline */}
      <Line
        points={[[-hw, 0.12, -hl], [hw, 0.12, -hl], [hw, 0.12, hl], [-hw, 0.12, hl], [-hw, 0.12, -hl]]}
        color={season === "winter" ? "#0284C7" : "#F97316"}
        lineWidth={1.6}
        dashed
        dashSize={1.8}
        gapSize={1.2}
      />

      {/* Roads seated on sampled terrain height */}
      {roads.map((r) => {
        const roadColor = r.surface === "concrete" ? "#94A3B8" : r.surface === "gravel" ? "#78716C" : "#272A30";
        const ry = sampleTerrainHeight(terrain, width, length, r.x, r.z);
        return (
          <group key={r.id} position={[r.x, ry + 0.02, r.z]} rotation={[0, (r.rotation_deg * Math.PI) / 180, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[r.width_m, 0.06, r.length_m]} />
              <meshStandardMaterial color={season === "winter" ? "#64748B" : roadColor} roughness={0.92} />
            </mesh>
            {r.surface === "asphalt" && (
              <mesh position={[0, 0.036, 0]}>
                <boxGeometry args={[0.16, 0.01, r.length_m - 2]} />
                <meshStandardMaterial color="#E2E8F0" />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Parking zones with painted stall stripes */}
      {parking.map((pk) => {
        const cols = Math.max(2, Math.floor(pk.width_m / (pk.stall_type === "truck" ? 4.2 : 2.8)));
        const py = sampleTerrainHeight(terrain, width, length, pk.x, pk.z);
        return (
          <group key={pk.id} position={[pk.x, py + 0.025, pk.z]} rotation={[0, (pk.rotation_deg * Math.PI) / 180, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[pk.width_m, 0.05, pk.length_m]} />
              <meshStandardMaterial color={season === "winter" ? "#718096" : "#2F3540"} roughness={0.9} />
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

      {/* Procedural + custom GLB assets seated on terrain */}
      {assets.map((item) => {
        const ay = sampleTerrainHeight(terrain, width, length, item.x, item.z);
        return <ProceduralAsset key={item.id} item={item} yOffset={ay} season={season} isNight={isNight} />;
      })}
    </group>
  );
}
