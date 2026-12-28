"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { useConfigStore } from "@/store/useConfigStore";

function createPanelPbrTextures(hex: string, repeatX: number, isRoof: boolean): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cMap = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  cMap.width = cBump.width = size;
  cMap.height = cBump.height = size;
  const ctx = cMap.getContext("2d");
  const btx = cBump.getContext("2d");

  if (ctx && btx) {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#808080";
    btx.fillRect(0, 0, size, size);

    // Deep industrial trapezoidal profile ribs
    const ribStep = isRoof ? 16 : 32;
    for (let x = 0; x < size; x += ribStep) {
      // Rib shadow flank
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(x, 0, 3, size);
      // Rib crest highlight
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(x + 3, 0, Math.max(3, ribStep * 0.3), size);
      // Rib slope shadow
      ctx.fillStyle = "rgba(0,0,0,0.10)";
      ctx.fillRect(x + Math.max(6, ribStep * 0.38), 0, 2, size);

      // Matching bump relief for crisp sunlight shading
      btx.fillStyle = "#2b2b2b";
      btx.fillRect(x, 0, 3, size);
      btx.fillStyle = "#e8e8e8";
      btx.fillRect(x + 3, 0, Math.max(3, ribStep * 0.3), size);
      btx.fillStyle = "#555555";
      btx.fillRect(x + Math.max(6, ribStep * 0.38), 0, 2, size);
    }

    // Sandwich panel vertical lock seams (every 128px)
    for (let x = 0; x < size; x += 128) {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillRect(x, 0, 3, size);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(x + 3, 0, 1, size);
      btx.fillStyle = "#101010";
      btx.fillRect(x, 0, 3, size);
    }

    // Horizontal fastener rows (subtle steel self-tapping screws)
    const rowStep = isRoof ? 64 : 128;
    for (let y = 16; y < size; y += rowStep) {
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.fillRect(0, y, size, 1);
      for (let x = 8; x < size; x += 32) {
        ctx.fillStyle = "rgba(220,230,245,0.38)";
        ctx.fillRect(x, y - 1, 2, 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  const bumpMap = new THREE.CanvasTexture(cBump);
  for (const t of [map, bumpMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, 1);
    t.anisotropy = 4;
  }
  map.colorSpace = THREE.SRGBColorSpace;
  bumpMap.colorSpace = THREE.NoColorSpace;
  return { map, bumpMap };
}

function buildQuadGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number]
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array([
    ...p0, ...p1, ...p2,
    ...p0, ...p2, ...p3,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1,
    0, 0, 1, 1, 0, 1,
  ]);
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function buildTriGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number]
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array([...p0, ...p1, ...p2]);
  const uvs = new Float32Array([0, 0, 1, 0, 0.5, 1]);
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function GableEndwall({
  width,
  eave,
  rise,
  roofType,
  slopeDir,
  multiBays,
  z,
  material,
}: {
  width: number;
  eave: number;
  rise: number;
  roofType: string;
  slopeDir: string;
  multiBays: number;
  z: number;
  material: THREE.Material;
}) {
  const geom = useMemo(() => {
    const hw = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    if (roofType === "hip") {
      shape.lineTo(hw, eave);
      shape.lineTo(-hw, eave);
    } else if (roofType === "mono" || roofType === "flat") {
      const yL = slopeDir === "-x" ? eave + rise : eave;
      const yR = slopeDir === "-x" ? eave : eave + rise;
      shape.lineTo(hw, yR);
      shape.lineTo(-hw, yL);
    } else if (roofType === "multi_slope") {
      const n = Math.max(2, multiBays);
      const seg = width / n;
      shape.lineTo(hw, eave);
      for (let i = n - 1; i >= 0; i--) {
        const xm = -hw + i * seg + seg / 2;
        const xl = -hw + i * seg;
        shape.lineTo(xm, eave + rise);
        shape.lineTo(xl, eave);
      }
    } else {
      shape.lineTo(hw, eave);
      shape.lineTo(0, eave + rise);
      shape.lineTo(-hw, eave);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [width, eave, rise, roofType, slopeDir, multiBays]);

  return (
    <mesh position={[0, 0, z]} geometry={geom} material={material} castShadow receiveShadow />
  );
}

function HipRoofMeshes({
  width,
  length,
  eave,
  rise,
  oh,
  material,
}: {
  width: number;
  length: number;
  eave: number;
  rise: number;
  oh: number;
  material: THREE.Material;
}) {
  const geoms = useMemo(() => {
    const hw = width / 2 + oh;
    const hl = length / 2 + oh;
    const y0 = eave + 0.14;
    const yTop = eave + rise + 0.18;
    const ridgeHalf = Math.max(0.05, (Math.max(length, width) - Math.min(length, width)) / 2);

    if (length >= width) {
      return [
        // Left main trapezoid
        buildQuadGeometry([-hw, y0, -hl], [-hw, y0, hl], [0, yTop, ridgeHalf], [0, yTop, -ridgeHalf]),
        // Right main trapezoid
        buildQuadGeometry([hw, y0, hl], [hw, y0, -hl], [0, yTop, -ridgeHalf], [0, yTop, ridgeHalf]),
        // Front hip triangle
        buildTriGeometry([-hw, y0, hl], [hw, y0, hl], [0, yTop, ridgeHalf]),
        // Back hip triangle
        buildTriGeometry([hw, y0, -hl], [-hw, y0, -hl], [0, yTop, -ridgeHalf]),
      ];
    }
    return [
      buildQuadGeometry([-hw, y0, hl], [hw, y0, hl], [ridgeHalf, yTop, 0], [-ridgeHalf, yTop, 0]),
      buildQuadGeometry([hw, y0, -hl], [-hw, y0, -hl], [-ridgeHalf, yTop, 0], [ridgeHalf, yTop, 0]),
      buildTriGeometry([hw, y0, hl], [hw, y0, -hl], [ridgeHalf, yTop, 0]),
      buildTriGeometry([-hw, y0, -hl], [-hw, y0, hl], [-ridgeHalf, yTop, 0]),
    ];
  }, [width, length, eave, rise, oh]);

  return (
    <group>
      {geoms.map((g, i) => (
        <mesh key={`hip-${i}`} geometry={g} material={material} castShadow receiveShadow />
      ))}
    </group>
  );
}

export function SandwichPanels3D() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const layers = useConfigStore((s) => s.layers);
  const viewMode = useConfigStore((s) => s.viewMode);
  const exploded = useConfigStore((s) => s.explodedFactor);
  const clippingEnabled = useConfigStore((s) => s.clippingEnabled);
  const clippingZ = useConfigStore((s) => s.clippingZ);

  const clippingPlanes = useMemo(
    () => (clippingEnabled ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), clippingZ)] : []),
    [clippingEnabled, clippingZ]
  );

  const wallMat = useMemo(() => {
    const rep = Math.max(4, Math.round(config.geometry.length_m / 4));
    const { map, bumpMap } = createPanelPbrTextures(config.panels.wall.color_hex, rep, false);
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.16,
      metalness: 0.48,
      roughness: 0.42,
      transparent: viewMode === "transparent",
      opacity: viewMode === "transparent" ? 0.24 : 1,
      side: THREE.DoubleSide,
      depthWrite: viewMode !== "transparent",
      clippingPlanes,
    });
  }, [config.panels.wall.color_hex, config.geometry.length_m, viewMode, clippingPlanes]);

  const roofMat = useMemo(() => {
    const rep = Math.max(5, Math.round(config.geometry.length_m / 3));
    const { map, bumpMap } = createPanelPbrTextures(config.panels.roof.color_hex, rep, true);
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.2,
      metalness: 0.56,
      roughness: 0.36,
      transparent: viewMode === "transparent",
      opacity: viewMode === "transparent" ? 0.28 : 1,
      side: THREE.DoubleSide,
      depthWrite: viewMode !== "transparent",
      clippingPlanes,
    });
  }, [config.panels.roof.color_hex, config.geometry.length_m, viewMode, clippingPlanes]);

  if (viewMode === "frame") return null;

  const g = config.geometry;
  const r = config.roof;
  const width = g.width_m;
  const length = g.length_m;
  const halfW = width / 2;
  const halfL = length / 2;
  const eave = g.eave_height_m;
  const rise = result ? result.roof.rise_m : Math.max(0.2, g.ridge_height_m - eave);
  const oh = r.overhang_m;
  const tWall = Math.max(0.1, config.panels.wall.thickness_mm / 1000);
  const wallExp = exploded * 1.4;
  const roofExp = exploded * 3.8;

  const leftWallH = r.roof_type === "mono" || r.roof_type === "flat"
    ? (r.slope_direction === "-x" ? eave + rise : eave)
    : eave;
  const rightWallH = r.roof_type === "mono" || r.roof_type === "flat"
    ? (r.slope_direction === "-x" ? eave : eave + rise)
    : eave;

  return (
    <group name="sandwich-panels-group">
      {/* Wall Panels */}
      {layers.wallPanels && (
        <group>
          {/* Left side wall (-X) */}
          <mesh position={[-halfW - 0.17 - wallExp, leftWallH / 2, 0]} material={wallMat} castShadow receiveShadow>
            <boxGeometry args={[tWall, leftWallH, length + tWall * 2]} />
          </mesh>
          {/* Right side wall (+X) */}
          <mesh position={[halfW + 0.17 + wallExp, rightWallH / 2, 0]} material={wallMat} castShadow receiveShadow>
            <boxGeometry args={[tWall, rightWallH, length + tWall * 2]} />
          </mesh>
          {/* Front & back gable endwalls */}
          <GableEndwall
            width={width + 0.36}
            eave={eave}
            rise={rise}
            roofType={r.roof_type}
            slopeDir={r.slope_direction}
            multiBays={r.multi_slope_bays}
            z={halfL + 0.17 + wallExp}
            material={wallMat}
          />
          <GableEndwall
            width={width + 0.36}
            eave={eave}
            rise={rise}
            roofType={r.roof_type}
            slopeDir={r.slope_direction}
            multiBays={r.multi_slope_bays}
            z={-halfL - 0.17 - wallExp}
            material={wallMat}
          />
          {/* Corner flashing trims (orange-graphite subtle industrial accents) */}
          {[
            [-halfW - 0.22 - wallExp, halfL + 0.22 + wallExp],
            [halfW + 0.22 + wallExp, halfL + 0.22 + wallExp],
            [-halfW - 0.22 - wallExp, -halfL - 0.22 - wallExp],
            [halfW + 0.22 + wallExp, -halfL - 0.22 - wallExp],
          ].map(([cx, cz], idx) => (
            <mesh key={`corner-${idx}`} position={[cx, eave / 2, cz]}>
              <boxGeometry args={[0.14, eave + 0.08, 0.14]} />
              <meshStandardMaterial color="#1E2430" metalness={0.65} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* Roof Panels */}
      {layers.roofPanels && (
        <group position={[0, roofExp, 0]}>
          {r.roof_type === "hip" ? (
            <HipRoofMeshes width={width} length={length} eave={eave} rise={rise} oh={oh} material={roofMat} />
          ) : r.roof_type === "mono" || r.roof_type === "flat" ? (
            (() => {
              const slopeLen = Math.hypot(width + oh * 2, rise * ((width + oh * 2) / width));
              const angle = Math.atan2(rise, width) * (r.slope_direction === "-x" ? -1 : 1);
              return (
                <mesh
                  position={[0, eave + rise / 2 + 0.18, 0]}
                  rotation={[0, 0, angle]}
                  material={roofMat}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[slopeLen, Math.max(0.12, config.panels.roof.thickness_mm / 1000), length + oh * 2]} />
                </mesh>
              );
            })()
          ) : r.roof_type === "multi_slope" ? (
            (() => {
              const n = Math.max(2, r.multi_slope_bays);
              const segW = width / n;
              const halfSeg = segW / 2;
              const slopeLen = Math.hypot(halfSeg + oh / n, rise);
              const angle = Math.atan2(rise, halfSeg);
              return Array.from({ length: n }, (_, i) => {
                const cx = -halfW + i * segW + halfSeg;
                return (
                  <group key={`ms-roof-${i}`}>
                    <mesh position={[cx - halfSeg / 2, eave + rise / 2 + 0.18, 0]} rotation={[0, 0, angle]} material={roofMat} castShadow receiveShadow>
                      <boxGeometry args={[slopeLen, 0.12, length + oh * 2]} />
                    </mesh>
                    <mesh position={[cx + halfSeg / 2, eave + rise / 2 + 0.18, 0]} rotation={[0, 0, -angle]} material={roofMat} castShadow receiveShadow>
                      <boxGeometry args={[slopeLen, 0.12, length + oh * 2]} />
                    </mesh>
                  </group>
                );
              });
            })()
          ) : (
            (() => {
              // Gable roof
              const slopeLen = Math.hypot(halfW + oh, rise * ((halfW + oh) / halfW));
              const angle = Math.atan2(rise, halfW);
              const midX = (halfW + oh) / 2;
              const midY = eave + rise / 2 + 0.2;
              return (
                <group>
                  <mesh position={[-midX, midY, 0]} rotation={[0, 0, angle]} material={roofMat} castShadow receiveShadow>
                    <boxGeometry args={[slopeLen, Math.max(0.12, config.panels.roof.thickness_mm / 1000), length + oh * 2]} />
                  </mesh>
                  <mesh position={[midX, midY, 0]} rotation={[0, 0, -angle]} material={roofMat} castShadow receiveShadow>
                    <boxGeometry args={[slopeLen, Math.max(0.12, config.panels.roof.thickness_mm / 1000), length + oh * 2]} />
                  </mesh>
                  {/* Ridge cap */}
                  <mesh position={[0, eave + rise + 0.3, 0]}>
                    <boxGeometry args={[0.38, 0.08, length + oh * 2 + 0.06]} />
                    <meshStandardMaterial color="#F97316" metalness={0.55} roughness={0.35} />
                  </mesh>
                </group>
              );
            })()
          )}
        </group>
      )}
    </group>
  );
}
