"use client";

import React from "react";
import { useConfigStore } from "@/store/useConfigStore";
import type { OpeningItem } from "@/types/building";

function OpeningMesh({ item, width, length, exploded }: { item: OpeningItem; width: number; length: number; exploded: number }) {
  const halfW = width / 2;
  const halfL = length / 2;
  const wallExp = exploded * 1.4;
  const cy = item.bottom_m + item.height_m / 2;
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const selected = useConfigStore((s) => s.selectedElement);
  const isSel = selected === (item.label || item.id);

  let pos: [number, number, number] = [0, cy, 0];
  let rotY = 0;

  if (item.wall === "front") {
    pos = [-halfW + item.offset_m, cy, halfL + 0.25 + wallExp];
    rotY = 0;
  } else if (item.wall === "back") {
    pos = [halfW - item.offset_m, cy, -halfL - 0.25 - wallExp];
    rotY = Math.PI;
  } else if (item.wall === "left") {
    pos = [-halfW - 0.25 - wallExp, cy, -halfL + item.offset_m];
    rotY = -Math.PI / 2;
  } else {
    pos = [halfW + 0.25 + wallExp, cy, halfL - item.offset_m];
    rotY = Math.PI / 2;
  }

  const frameColor = isSel ? "#F97316" : item.kind === "gate" ? "#262C36" : "#1B2028";
  const w = item.width_m;
  const h = item.height_m;

  return (
    <group
      position={pos}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        setSelected(isSel ? null : (item.label || item.id));
      }}
    >
      {/* Outer trim frame */}
      <mesh>
        <boxGeometry args={[w + 0.16, h + 0.14, 0.12]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.35} />
      </mesh>

      {item.kind === "gate" && (
        <group>
          <mesh position={[0, 0, 0.05]}>
            <boxGeometry args={[w - 0.04, h - 0.04, 0.06]} />
            <meshStandardMaterial color="#D1D5DB" metalness={0.45} roughness={0.42} />
          </mesh>
          {/* Horizontal sectional slats */}
          {Array.from({ length: Math.max(4, Math.floor(h / 0.65)) }, (_, i) => (
            <mesh key={i} position={[0, -h / 2 + 0.4 + i * 0.62, 0.088]}>
              <boxGeometry args={[w - 0.1, 0.035, 0.015]} />
              <meshStandardMaterial color="#4B5563" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          {/* Vision strip */}
          <mesh position={[0, h * 0.12, 0.09]}>
            <boxGeometry args={[w * 0.78, 0.34, 0.015]} />
            <meshStandardMaterial color="#38BDF8" metalness={0.9} roughness={0.1} opacity={0.85} transparent />
          </mesh>
          {/* Safety jamb accents */}
          <mesh position={[-w / 2 - 0.08, 0, 0.07]}>
            <boxGeometry args={[0.06, h, 0.06]} />
            <meshStandardMaterial color="#EA580C" />
          </mesh>
          <mesh position={[w / 2 + 0.08, 0, 0.07]}>
            <boxGeometry args={[0.06, h, 0.06]} />
            <meshStandardMaterial color="#EA580C" />
          </mesh>
        </group>
      )}

      {item.kind === "window" && (
        <group>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[w - 0.12, h - 0.12, 0.04]} />
            <meshStandardMaterial color="#7DD3FC" metalness={0.95} roughness={0.08} transparent opacity={0.78} />
          </mesh>
          {/* Vertical mullion */}
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.06, h - 0.1, 0.04]} />
            <meshStandardMaterial color="#1F2937" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      )}

      {item.kind === "door" && (
        <group>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[w - 0.08, h - 0.06, 0.06]} />
            <meshStandardMaterial color="#374151" metalness={0.55} roughness={0.42} />
          </mesh>
          <mesh position={[w * 0.3, 0, 0.11]}>
            <boxGeometry args={[0.08, 0.16, 0.05]} />
            <meshStandardMaterial color="#F97316" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      )}

      {(item.kind === "vent" || item.kind === "tech") && (
        <group>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[w - 0.08, h - 0.08, 0.05]} />
            <meshStandardMaterial color={item.kind === "vent" ? "#64748B" : "#334155"} metalness={0.75} roughness={0.35} />
          </mesh>
          {item.kind === "vent" &&
            Array.from({ length: 4 }, (_, i) => (
              <mesh key={i} position={[0, -h * 0.3 + i * (h * 0.2), 0.095]}>
                <boxGeometry args={[w - 0.16, 0.04, 0.02]} />
                <meshStandardMaterial color="#0F172A" />
              </mesh>
            ))}
        </group>
      )}
    </group>
  );
}

export function Openings3D() {
  const config = useConfigStore((s) => s.config);
  const layers = useConfigStore((s) => s.layers);
  const viewMode = useConfigStore((s) => s.viewMode);
  const exploded = useConfigStore((s) => s.explodedFactor);

  if (!layers.openings || viewMode === "frame") return null;

  return (
    <group name="openings-group">
      {config.openings.map((op) => (
        <OpeningMesh
          key={op.id}
          item={op}
          width={config.geometry.width_m}
          length={config.geometry.length_m}
          exploded={exploded}
        />
      ))}
    </group>
  );
}
