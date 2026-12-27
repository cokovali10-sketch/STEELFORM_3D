"use client";

import React from "react";
import { Html, Line } from "@react-three/drei";
import { useConfigStore } from "@/store/useConfigStore";

export function DimensionLines3D() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const layers = useConfigStore((s) => s.layers);
  const activeModal = useConfigStore((s) => s.activeModal);

  if (!layers.dimensions) return null;

  const { length_m: L, width_m: W, eave_height_m: H } = config.geometry;
  const ridgeH = result ? result.roof.effective_ridge_height_m : config.geometry.ridge_height_m;
  const hw = W / 2;
  const hl = L / 2;
  const offset = 2.6;
  const badgeCls = activeModal !== null ? "hidden" : "";

  return (
    <group name="dimensions-group">
      {/* Width (X) */}
      <Line points={[[-hw, 0.08, hl + offset], [hw, 0.08, hl + offset]]} color="#F97316" lineWidth={1.5} />
      <Line points={[[-hw, 0.08, hl + 0.4], [-hw, 0.08, hl + offset + 0.4]]} color="#F97316" lineWidth={1} />
      <Line points={[[hw, 0.08, hl + 0.4], [hw, 0.08, hl + offset + 0.4]]} color="#F97316" lineWidth={1} />
      <Html position={[0, 0.4, hl + offset]} center distanceFactor={36} zIndexRange={[10, 0]}>
        <div className={`${badgeCls} px-2 py-0.5 rounded bg-obsidian/90 border border-accent/40 text-[11px] font-mono text-accent whitespace-nowrap shadow`}>
          Ш {W.toFixed(1)} м
        </div>
      </Html>

      {/* Length (Z) */}
      <Line points={[[hw + offset, 0.08, -hl], [hw + offset, 0.08, hl]]} color="#F97316" lineWidth={1.5} />
      <Line points={[[hw + 0.4, 0.08, -hl], [hw + offset + 0.4, 0.08, -hl]]} color="#F97316" lineWidth={1} />
      <Line points={[[hw + 0.4, 0.08, hl], [hw + offset + 0.4, 0.08, hl]]} color="#F97316" lineWidth={1} />
      <Html position={[hw + offset, 0.4, 0]} center distanceFactor={36} zIndexRange={[10, 0]}>
        <div className={`${badgeCls} px-2 py-0.5 rounded bg-obsidian/90 border border-accent/40 text-[11px] font-mono text-accent whitespace-nowrap shadow`}>
          Д {L.toFixed(1)} м
        </div>
      </Html>

      {/* Eave height */}
      <Line points={[[-hw - offset, 0, hl], [-hw - offset, H, hl]]} color="#94A3B8" lineWidth={1.2} />
      <Html position={[-hw - offset, H / 2, hl]} center distanceFactor={36} zIndexRange={[10, 0]}>
        <div className={`${badgeCls} px-2 py-0.5 rounded bg-obsidian/90 border border-white/15 text-[11px] font-mono text-steel-200 whitespace-nowrap shadow`}>
          H {H.toFixed(1)} м
        </div>
      </Html>

      {/* Ridge badge */}
      <Html position={[0, ridgeH + 1.4, 0]} center distanceFactor={38} zIndexRange={[10, 0]}>
        <div className={`${badgeCls} px-2 py-0.5 rounded bg-obsidian/85 border border-white/15 text-[10px] font-mono text-steel-50 whitespace-nowrap shadow`}>
          Конёк {ridgeH.toFixed(2)} м
        </div>
      </Html>
    </group>
  );
}
