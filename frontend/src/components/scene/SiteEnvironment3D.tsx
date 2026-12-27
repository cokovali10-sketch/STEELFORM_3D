"use client";

import React, { useMemo } from "react";
import { Line } from "@react-three/drei";
import { useSiteStore } from "@/store/useSiteStore";
import type { Season, SiteAssetItem } from "@/types/site";

function groundColor(season: Season, mode: string): string {
  if (season === "winter") return "#DCE6F0";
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

function ProceduralAsset({ item, season, isNight }: { item: SiteAssetItem; season: Season; isNight: boolean }) {
  const { kind, x, z, rot_y, color } = item;

  if (kind === "tractor") {
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.0, 0]} castShadow><boxGeometry args={[1.6, 0.9, 3.8]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
        <mesh position={[0, 2.05, -0.5]} castShadow><boxGeometry args={[1.5, 1.25, 1.6]} /><meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.25} /></mesh>
        <mesh position={[0, 2.75, -0.5]} castShadow><boxGeometry args={[1.7, 0.14, 1.8]} /><meshStandardMaterial color={color} /></mesh>
        {/* Exhaust */}
        <mesh position={[0.65, 2.1, 0.9]}><cylinderGeometry args={[0.06, 0.06, 1.2, 8]} /><meshStandardMaterial color="#334155" metalness={0.8} /></mesh>
        {/* Big rear wheels */}
        {[-1.05, 1.05].map((wx) => (
          <mesh key={`rw-${wx}`} position={[wx, 0.85, -0.9]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 0.5, 14]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        ))}
        {/* Smaller front wheels */}
        {[-0.95, 0.95].map((wx) => (
          <mesh key={`fw-${wx}`} position={[wx, 0.55, 1.25]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.55, 0.55, 0.36, 12]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === "trailer") {
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 1.45, 0]} castShadow><boxGeometry args={[2.3, 1.4, 5.2]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
        <mesh position={[0, 0.65, 0]}><boxGeometry args={[1.8, 0.2, 5.6]} /><meshStandardMaterial color="#334155" /></mesh>
        {[-1.05, 1.05].map((wx) => [-1.3, 1.1].map((wz) => (
          <mesh key={`tw-${wx}-${wz}`} position={[wx, 0.5, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.35, 12]} /><meshStandardMaterial color="#181A1E" roughness={0.9} />
          </mesh>
        )))}
      </group>
    );
  }

  if (kind === "silo") {
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.0, 2.0, 7.2, 18]} />
          <meshStandardMaterial color={color} metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 7.9, 0]} castShadow>
          <coneGeometry args={[2.15, 1.45, 18]} />
          <meshStandardMaterial color={season === "winter" ? "#E2E8F0" : "#94A3B8"} metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
    );
  }

  if (kind === "forklift") {
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.75, -0.3]} castShadow><boxGeometry args={[1.25, 0.9, 2.1]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
        <mesh position={[0, 1.7, -0.35]} castShadow><boxGeometry args={[1.15, 0.9, 1.2]} /><meshStandardMaterial color="#1E293B" wireframe /></mesh>
        {/* Mast & forks */}
        <mesh position={[-0.35, 1.2, 0.88]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
        <mesh position={[0.35, 1.2, 0.88]}><boxGeometry args={[0.1, 2.2, 0.1]} /><meshStandardMaterial color="#1E293B" /></mesh>
        <mesh position={[-0.32, 0.22, 1.45]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.8} /></mesh>
        <mesh position={[0.32, 0.22, 1.45]}><boxGeometry args={[0.14, 0.06, 1.1]} /><meshStandardMaterial color="#64748B" metalness={0.8} /></mesh>
      </group>
    );
  }

  if (kind === "semi_truck" || kind === "cargo_truck") {
    const isSemi = kind === "semi_truck";
    const boxLen = isSemi ? 13.0 : 5.6;
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 2.25, isSemi ? -1.4 : -0.6]} castShadow>
          <boxGeometry args={[2.5, 2.7, boxLen]} />
          <meshStandardMaterial color={color} roughness={0.45} metalness={0.18} />
        </mesh>
        <mesh position={[0, 1.65, isSemi ? 6.4 : 3.2]} castShadow>
          <boxGeometry args={[2.45, 2.1, 2.4]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.1, isSemi ? 7.62 : 4.42]}>
          <boxGeometry args={[2.1, 0.75, 0.06]} />
          <meshStandardMaterial color="#38BDF8" metalness={0.9} roughness={0.1} />
        </mesh>
      </group>
    );
  }

  if (kind === "crane_truck") {
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[2.5, 0.9, 8.2]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0, 1.9, 2.9]} castShadow><boxGeometry args={[2.4, 1.5, 2.1]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[0, 3.2, -1.0]} rotation={[0.42, 0, 0]} castShadow><boxGeometry args={[0.7, 0.7, 9.2]} /><meshStandardMaterial color={color} /></mesh>
      </group>
    );
  }

  if (kind === "sedan" || kind === "suv") {
    const h = kind === "suv" ? 1.85 : 1.45;
    const len = kind === "suv" ? 4.8 : 4.5;
    return (
      <group position={[x, 0, z]} rotation={[0, rot_y, 0]}>
        <mesh position={[0, 0.58, 0]} castShadow><boxGeometry args={[1.85, 0.65, len]} /><meshStandardMaterial color={color} metalness={0.55} roughness={0.32} /></mesh>
        <mesh position={[0, 0.65 + (h - 0.65) * 0.45, -0.2]} castShadow><boxGeometry args={[1.65, h - 0.8, len * 0.55]} /><meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.2} /></mesh>
      </group>
    );
  }

  if (kind === "container") {
    return (
      <mesh position={[x, 1.3, z]} rotation={[0, rot_y, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.44, 2.59, 12.19]} />
        <meshStandardMaterial color={color} roughness={0.62} metalness={0.42} />
      </mesh>
    );
  }

  if (kind === "lamp_post") {
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 3.75, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 7.5, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 7.45, 0.5]}>
          <boxGeometry args={[0.35, 0.16, 1.1]} />
          <meshStandardMaterial color={isNight ? "#FDE68A" : "#94A3B8"} emissive={isNight ? "#FBBF24" : "#000000"} emissiveIntensity={isNight ? 2.2 : 0} />
        </mesh>
        {isNight && <pointLight position={[0, 7.0, 0.6]} intensity={28} distance={24} decay={2} color="#FDE68A" />}
      </group>
    );
  }

  if (kind === "fence_segment") {
    return (
      <mesh position={[x, 1.1, z]} rotation={[0, rot_y, 0]} castShadow>
        <boxGeometry args={[12, 2.2, 0.14]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.5} />
      </mesh>
    );
  }

  // Trees (seasonal foliage!)
  const fColor = foliageColor(kind === "tree_conifer" ? "tree_conifer" : "tree_deciduous", season, color);
  if (kind === "tree_conifer") {
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 1.0, 0]} castShadow><cylinderGeometry args={[0.2, 0.3, 2.0, 7]} /><meshStandardMaterial color="#5C4033" roughness={0.95} /></mesh>
        <mesh position={[0, 3.3, 0]} castShadow><coneGeometry args={[1.9, 3.6, 8]} /><meshStandardMaterial color={fColor} roughness={0.9} /></mesh>
        <mesh position={[0, 5.1, 0]} castShadow><coneGeometry args={[1.35, 2.8, 8]} /><meshStandardMaterial color={season === "winter" ? "#DCE6F0" : fColor} roughness={0.9} /></mesh>
      </group>
    );
  }
  return (
    <group position={[x, 0, z]}>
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
  const season = useSiteStore((s) => s.season);
  const timeOfDay = useSiteStore((s) => s.time_of_day);
  const roads = useSiteStore((s) => s.roads);
  const parking = useSiteStore((s) => s.parking);
  const assets = useSiteStore((s) => s.assets);

  const isNight = timeOfDay === "night";
  const gColor = useMemo(() => groundColor(season, mode), [season, mode]);
  if (!enabled) return null;

  const hw = width / 2;
  const hl = length / 2;

  return (
    <group name="site-environment-v4">
      {/* Plot ground surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color={gColor} roughness={0.96} metalness={0.02} />
      </mesh>

      {/* Plot boundary outline */}
      <Line
        points={[[-hw, 0.06, -hl], [hw, 0.06, -hl], [hw, 0.06, hl], [-hw, 0.06, hl], [-hw, 0.06, -hl]]}
        color={season === "winter" ? "#0284C7" : "#F97316"}
        lineWidth={1.6}
        dashed
        dashSize={1.8}
        gapSize={1.2}
      />

      {/* Roads */}
      {roads.map((r) => {
        const roadColor = r.surface === "concrete" ? "#94A3B8" : r.surface === "gravel" ? "#78716C" : "#272A30";
        return (
          <group key={r.id} position={[r.x, 0.02, r.z]} rotation={[0, (r.rotation_deg * Math.PI) / 180, 0]}>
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
        return (
          <group key={pk.id} position={[pk.x, 0.025, pk.z]} rotation={[0, (pk.rotation_deg * Math.PI) / 180, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[pk.width_m, 0.05, pk.length_m]} />
              <meshStandardMaterial color={season === "winter" ? "#718096" : "#2F3540"} roughness={0.9} />
            </mesh>
            {Array.from({ length: cols + 1 }, (_, i) => {
              const lx = -pk.width_m / 2 + (pk.width_m * i) / cols;
              return (
                <mesh key={`st-${i}`} position={[lx, 0.032, 0]}>
                  <boxGeometry args={[0.1, 0.01, pk.length_m - 0.8]} />
                  <meshStandardMaterial color="#F8FAFC" />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {/* Vehicles, Machinery, Infrastructure & Vegetation */}
      {assets.map((item) => (
        <ProceduralAsset key={item.id} item={item} season={season} isNight={isNight} />
      ))}
    </group>
  );
}
