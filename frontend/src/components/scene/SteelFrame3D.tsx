"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { useConfigStore } from "@/store/useConfigStore";

interface MemberProps {
  position: [number, number, number];
  args: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  label: string;
  metalness?: number;
  roughness?: number;
}

function SteelBox({ position, args, rotation, color, label, metalness = 0.78, roughness = 0.34 }: MemberProps) {
  const selected = useConfigStore((s) => s.selectedElement);
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const isSel = selected === label;
  return (
    <mesh
      position={position}
      rotation={rotation}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        setSelected(isSel ? null : label);
      }}
    >
      <boxGeometry args={args} />
      <meshStandardMaterial
        color={isSel ? "#F97316" : color}
        metalness={metalness}
        roughness={roughness}
      />
    </mesh>
  );
}

function BeamBetween({
  a,
  b,
  thickness,
  depth,
  color,
  label,
}: {
  a: [number, number, number];
  b: [number, number, number];
  thickness: number;
  depth: number;
  color: string;
  label: string;
}) {
  const { mid, length, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const m = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return { mid: [m.x, m.y, m.z] as [number, number, number], length: len, quat: q };
  }, [a, b]);

  const selected = useConfigStore((s) => s.selectedElement);
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const isSel = selected === label;

  if (length < 0.05) return null;
  return (
    <mesh
      position={mid}
      quaternion={quat}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        setSelected(isSel ? null : label);
      }}
    >
      <boxGeometry args={[thickness, length, depth]} />
      <meshStandardMaterial color={isSel ? "#F97316" : color} metalness={0.78} roughness={0.32} />
    </mesh>
  );
}

export function roofHeightAtX(
  x: number,
  width: number,
  eave: number,
  rise: number,
  roofType: string,
  slopeDir: string,
  multiBays: number
): number {
  const halfW = width / 2;
  const u = (x + halfW) / width; // 0..1 across X
  if (roofType === "mono" || roofType === "flat") {
    if (slopeDir === "-x") return eave + rise * (1 - u);
    return eave + rise * u;
  }
  if (roofType === "multi_slope") {
    const n = Math.max(2, multiBays);
    const local = (u * n) % 1;
    const tri = 1 - Math.abs(local * 2 - 1);
    return eave + rise * tri;
  }
  // gable & hip cross-section
  const distFromCenter = Math.abs(x) / halfW;
  return eave + rise * Math.max(0, 1 - distFromCenter);
}

function createProfileColumnGeometry(profileCode: string, height: number): THREE.ExtrudeGeometry {
  const code = profileCode.toUpperCase();
  const shape = new THREE.Shape();

  if (code.startsWith("SHS") || code.startsWith("RHS")) {
    const hw = code.startsWith("RHS") ? 0.14 : 0.12;
    const hd = 0.11;
    const t = 0.018;
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-hw + t, -hd + t);
    hole.lineTo(-hw + t, hd - t);
    hole.lineTo(hw - t, hd - t);
    hole.lineTo(hw - t, -hd + t);
    hole.closePath();
    shape.holes.push(hole);
  } else if (code.startsWith("CHS") || code.startsWith("PIPE")) {
    const rOuter = 0.11;
    const rInner = 0.092;
    shape.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, rInner, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  } else if (code.startsWith("UPE")) {
    const hw = 0.09;
    const hd = 0.12;
    const t = 0.022;
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, -hd + t);
    shape.lineTo(-hw + t, -hd + t);
    shape.lineTo(-hw + t, hd - t);
    shape.lineTo(hw, hd - t);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();
  } else if (code.startsWith("L")) {
    const s = 0.12;
    const t = 0.024;
    shape.moveTo(-s, -s);
    shape.lineTo(s, -s);
    shape.lineTo(s, -s + t);
    shape.lineTo(-s + t, -s + t);
    shape.lineTo(-s + t, s);
    shape.lineTo(-s, s);
    shape.closePath();
  } else {
    // IPE / HEA / HEB wide-flange I-beam
    const isHE = code.startsWith("HEA") || code.startsWith("HEB");
    const hw = isHE ? 0.14 : 0.095;
    const hd = isHE ? 0.14 : 0.15;
    const tf = code.startsWith("HEB") ? 0.032 : 0.024;
    const tw = tf * 0.6;
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, -hd + tf);
    shape.lineTo(tw, -hd + tf);
    shape.lineTo(tw, hd - tf);
    shape.lineTo(hw, hd - tf);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.lineTo(-hw, hd - tf);
    shape.lineTo(-tw, hd - tf);
    shape.lineTo(-tw, -hd + tf);
    shape.lineTo(-hw, -hd + tf);
    shape.closePath();
  }

  const geom = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geom.rotateX(-Math.PI / 2);
  return geom;
}

function IBeamColumn({
  x,
  z,
  height,
  profileCode,
  color,
  label,
  clippingPlanes,
}: {
  x: number;
  z: number;
  height: number;
  profileCode: string;
  color: string;
  label: string;
  clippingPlanes: THREE.Plane[];
}) {
  const geom = useMemo(() => createProfileColumnGeometry(profileCode, height), [profileCode, height]);
  const selected = useConfigStore((s) => s.selectedElement);
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const isSel = selected === label;
  return (
    <mesh
      position={[x, 0, z]}
      geometry={geom}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        setSelected(isSel ? null : label);
      }}
    >
      <meshStandardMaterial
        color={isSel ? "#F97316" : color}
        metalness={0.8}
        roughness={0.3}
        clippingPlanes={clippingPlanes}
      />
    </mesh>
  );
}

export function SteelFrame3D() {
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

  if (viewMode === "panels") return null;

  const g = config.geometry;
  const r = config.roof;
  const s = config.structural;
  const width = g.width_m;
  const length = g.length_m;
  const halfW = width / 2;
  const halfL = length / 2;
  const eave = g.eave_height_m;
  const rise = result ? result.roof.rise_m : Math.max(0.2, g.ridge_height_m - eave);

  const bayCount = Math.max(1, Math.round(length / g.longitudinal_bay_spacing_m));
  const actualBay = length / bayCount;
  const frameZs = Array.from({ length: bayCount + 1 }, (_, i) => i * actualBay - halfL);

  const spans = Math.max(1, g.transverse_spans);
  const spanW = width / spans;
  const colXs = Array.from({ length: spans + 1 }, (_, i) => i * spanW - halfW);

  const steelMain = "#7A8699";
  const steelDark = "#525D6E";
  const steelAccent = "#94A3B8";
  const colSize = 0.24;
  const rafterSize = 0.24;
  const fndOffsetY = -exploded * 1.6;
  const colOffsetY = -exploded * 0.2;
  const roofOffsetY = exploded * 2.2;

  return (
    <group name="steel-frame-group">
      {/* Concrete Foundation Piers & Base Plates */}
      {layers.foundations && (
        <group position={[0, fndOffsetY, 0]}>
          {frameZs.map((z, fi) =>
            colXs.map((x, ci) => (
              <group key={`fnd-${fi}-${ci}`} position={[x, 0, z]}>
                <SteelBox
                  position={[0, -0.25, 0]}
                  args={[0.95, 0.5, 0.95]}
                  color="#4B525C"
                  metalness={0.05}
                  roughness={0.92}
                  label={`Фундаментная опора Ф-${fi + 1}-${ci + 1}`}
                />
                <SteelBox
                  position={[0, 0.025, 0]}
                  args={[0.46, 0.05, 0.46]}
                  color="#39414E"
                  label={`Опорная плита ${s.column_profile}`}
                />
                {/* 4 Anchor bolts on base plate */}
                {[-0.16, 0.16].map((bx) =>
                  [-0.16, 0.16].map((bz) => (
                    <mesh key={`ab-${bx}-${bz}`} position={[bx, 0.075, bz]}>
                      <cylinderGeometry args={[0.022, 0.022, 0.06, 6]} />
                      <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.22} />
                    </mesh>
                  ))
                )}
              </group>
            ))
          )}
        </group>
      )}

      {/* Columns */}
      {layers.columns && (
        <group position={[0, colOffsetY, 0]}>
          {frameZs.map((z, fi) =>
            colXs.map((x, ci) => {
              const isOuter = ci === 0 || ci === colXs.length - 1;
              const colH = isOuter
                ? eave
                : roofHeightAtX(x, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays);
              return (
                <IBeamColumn
                  key={`col-${fi}-${ci}`}
                  x={x}
                  z={z}
                  height={colH}
                  profileCode={s.column_profile}
                  color={isOuter ? steelMain : steelAccent}
                  label={isOuter ? `Колонна крайняя (${s.column_profile})` : `Колонна средняя (${s.column_profile})`}
                  clippingPlanes={clippingPlanes}
                />
              );
            })
          )}
        </group>
      )}

      {/* Rafters or Trusses */}
      {layers.rafters && (
        <group position={[0, roofOffsetY, 0]}>
          {frameZs.map((z, fi) => {
            if (r.roof_type === "mono" || r.roof_type === "flat") {
              const yL = roofHeightAtX(-halfW, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays);
              const yR = roofHeightAtX(halfW, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays);
              return (
                <BeamBetween
                  key={`raf-mono-${fi}`}
                  a={[-halfW, yL, z]}
                  b={[halfW, yR, z]}
                  thickness={rafterSize}
                  depth={0.18}
                  color={steelMain}
                  label={`Стропильная балка рамы №${fi + 1} (${s.rafter_profile})`}
                />
              );
            }

            if (r.roof_type === "multi_slope") {
              const n = Math.max(2, r.multi_slope_bays);
              const segW = width / n;
              return Array.from({ length: n }, (_, bi) => {
                const x0 = -halfW + bi * segW;
                const xm = x0 + segW / 2;
                const x1 = x0 + segW;
                return (
                  <group key={`raf-ms-${fi}-${bi}`}>
                    <BeamBetween a={[x0, eave, z]} b={[xm, eave + rise, z]} thickness={0.2} depth={0.15} color={steelMain} label={`Стропило секции ${bi + 1}`} />
                    <BeamBetween a={[xm, eave + rise, z]} b={[x1, eave, z]} thickness={0.2} depth={0.15} color={steelMain} label={`Стропило секции ${bi + 1}`} />
                  </group>
                );
              });
            }

            // Gable / Hip frame
            if (s.system_type === "truss") {
              const trussDepth = Math.max(0.8, Math.min(2.0, spanW / 12));
              const botY = eave - trussDepth * 0.25;
              const segs = Math.max(4, Math.min(10, Math.round(width / 2.8)));
              const dx = width / segs;
              return (
                <group key={`truss-${fi}`}>
                  <BeamBetween a={[-halfW, eave, z]} b={[0, eave + rise, z]} thickness={0.15} depth={0.15} color={steelAccent} label={`Ферма №${fi + 1} — верхний пояс (${s.truss_chord_profile})`} />
                  <BeamBetween a={[0, eave + rise, z]} b={[halfW, eave, z]} thickness={0.15} depth={0.15} color={steelAccent} label={`Ферма №${fi + 1} — верхний пояс (${s.truss_chord_profile})`} />
                  <BeamBetween a={[-halfW, botY, z]} b={[halfW, botY, z]} thickness={0.14} depth={0.14} color={steelAccent} label={`Ферма №${fi + 1} — нижний пояс (${s.truss_chord_profile})`} />
                  {Array.from({ length: segs + 1 }, (_, k) => {
                    const x = -halfW + k * dx;
                    const topY = roofHeightAtX(x, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays);
                    const nextX = x + dx;
                    const nextTopY = roofHeightAtX(nextX, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays);
                    return (
                      <group key={`tw-${fi}-${k}`}>
                        <BeamBetween a={[x, botY, z]} b={[x, topY, z]} thickness={0.07} depth={0.07} color={steelDark} label={`Ферма №${fi + 1} — стойка (${s.truss_web_profile})`} />
                        {k < segs && (
                          <BeamBetween
                            a={k % 2 === 0 ? [x, botY, z] : [x, topY, z]}
                            b={k % 2 === 0 ? [nextX, nextTopY, z] : [nextX, botY, z]}
                            thickness={0.065}
                            depth={0.065}
                            color={steelDark}
                            label={`Ферма №${fi + 1} — раскос (${s.truss_web_profile})`}
                          />
                        )}
                      </group>
                    );
                  })}
                </group>
              );
            }

            // Portal frame rafters
            return (
              <group key={`raf-${fi}`}>
                <BeamBetween a={[-halfW, eave, z]} b={[0, eave + rise, z]} thickness={rafterSize} depth={0.18} color={steelMain} label={`Стропильная балка №${fi + 1}L (${s.rafter_profile})`} />
                <BeamBetween a={[0, eave + rise, z]} b={[halfW, eave, z]} thickness={rafterSize} depth={0.18} color={steelMain} label={`Стропильная балка №${fi + 1}R (${s.rafter_profile})`} />
              </group>
            );
          })}
        </group>
      )}

      {/* Roof Purlins & Eave Beams */}
      {layers.purlins && (
        <group position={[0, roofOffsetY, 0]}>
          {/* Longitudinal eave beams */}
          <SteelBox position={[-halfW, eave, 0]} args={[0.14, 0.16, length]} color={steelDark} label={`Карнизная балка левая (${s.purlin_profile})`} />
          <SteelBox position={[halfW, eave, 0]} args={[0.14, 0.16, length]} color={steelDark} label={`Карнизная балка правая (${s.purlin_profile})`} />

          {/* Purlin lines across width */}
          {(() => {
            const count = Math.max(4, Math.min(18, Math.round(width / Math.max(1.5, s.purlin_spacing_m * 1.4))));
            return Array.from({ length: count + 1 }, (_, i) => {
              const x = -halfW + (width * i) / count;
              const y = roofHeightAtX(x, width, eave, rise, r.roof_type, r.slope_direction, r.multi_slope_bays) + 0.12;
              return (
                <SteelBox
                  key={`pur-${i}`}
                  position={[x, y, 0]}
                  args={[0.08, 0.12, length]}
                  color={steelDark}
                  label={`Кровельный прогон (${s.purlin_profile})`}
                />
              );
            });
          })()}
        </group>
      )}

      {/* Wall Girts */}
      {layers.girts && (
        <group position={[0, colOffsetY, 0]}>
          {Array.from({ length: Math.max(2, Math.floor(eave / Math.max(1.4, s.girt_spacing_m))) }, (_, i) => {
            const y = 1.4 + i * ((eave - 1.8) / Math.max(1, Math.floor(eave / Math.max(1.4, s.girt_spacing_m)) - 1));
            return (
              <group key={`girt-level-${i}`}>
                <SteelBox position={[-halfW - 0.11, y, 0]} args={[0.08, 0.11, length]} color="#5C6676" label={`Стеновой ригель левый (${s.girt_profile})`} />
                <SteelBox position={[halfW + 0.11, y, 0]} args={[0.08, 0.11, length]} color="#5C6676" label={`Стеновой ригель правый (${s.girt_profile})`} />
                <SteelBox position={[0, y, -halfL - 0.11]} args={[width, 0.11, 0.08]} color="#5C6676" label={`Стеновой ригель задний (${s.girt_profile})`} />
                <SteelBox position={[0, y, halfL + 0.11]} args={[width, 0.11, 0.08]} color="#5C6676" label={`Стеновой ригель передний (${s.girt_profile})`} />
              </group>
            );
          })}
        </group>
      )}

      {/* Vertical Bracing in end bays */}
      {layers.bracing && bayCount >= 1 && (
        <group>
          {[0, ...(bayCount >= 3 ? [bayCount - 1] : [])].map((bayIdx) => {
            const z0 = frameZs[bayIdx];
            const z1 = frameZs[bayIdx + 1];
            return (
              <group key={`brace-bay-${bayIdx}`}>
                <BeamBetween a={[-halfW, 0.2, z0]} b={[-halfW, eave - 0.2, z1]} thickness={0.045} depth={0.045} color="#EA580C" label={`Вертикальная связь (${s.bracing_profile})`} />
                <BeamBetween a={[-halfW, eave - 0.2, z0]} b={[-halfW, 0.2, z1]} thickness={0.045} depth={0.045} color="#EA580C" label={`Вертикальная связь (${s.bracing_profile})`} />
                <BeamBetween a={[halfW, 0.2, z0]} b={[halfW, eave - 0.2, z1]} thickness={0.045} depth={0.045} color="#EA580C" label={`Вертикальная связь (${s.bracing_profile})`} />
                <BeamBetween a={[halfW, eave - 0.2, z0]} b={[halfW, 0.2, z1]} thickness={0.045} depth={0.045} color="#EA580C" label={`Вертикальная связь (${s.bracing_profile})`} />
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}
