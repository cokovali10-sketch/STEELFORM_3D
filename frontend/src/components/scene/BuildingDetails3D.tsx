"use client";

import React from "react";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";

/**
 * Rich architectural & industrial site details attached parametrically to the building footprint:
 * - Concrete apron / sidewalk slab around the perimeter
 * - Rain gutters & corner downspouts
 * - Canopy overhang above front gates + facade signage bar
 * - Safety bollards (yellow/black) next to front gates
 * - Wall-mounted floodlights glowing at night
 * - Side fire escape ladder
 * - Outdoor HVAC units & stacked cargo pallets near loading zone
 * - Security guard booth (КПП) near the front gate opening
 * - Seasonal decorative shrubs near entrance corners
 */
export function BuildingDetails3D() {
  const config = useConfigStore((s) => s.config);
  const season = useSiteStore((s) => s.season);
  const timeOfDay = useSiteStore((s) => s.time_of_day);
  const siteEnabled = useSiteStore((s) => s.enabled);
  const siteL = useSiteStore((s) => s.length_m);
  const fenceEnabled = useSiteStore((s) => s.fence_enabled ?? true);

  const L = config.geometry.length_m;
  const W = config.geometry.width_m;
  const H = config.geometry.eave_height_m;
  const R = config.geometry.ridge_height_m;
  const hw = W / 2;
  const hl = L / 2;
  const roofRise = Math.max(0.1, R - H);
  const roofSlopeAngle = Math.atan2(roofRise, hw);
  const midSlopeX = hw * 0.48;
  const midSlopeY = H + roofRise * 0.52 + 0.08;
  const isNight = timeOfDay === "night" || timeOfDay === "blue_hour";
  const shrubColor = season === "winter" ? "#CBD5E1" : season === "autumn" ? "#B45309" : season === "spring" ? "#4ADE80" : "#2D6A3E";

  return (
    <group name="building-architectural-details">
      {/* Concrete perimeter apron / walkway */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[W + 3.2, 0.08, L + 3.2]} />
        <meshStandardMaterial color={season === "winter" ? "#B8C5D4" : "#8E98A6"} roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Industrial concrete plinth / foundation socle band around building base */}
      <mesh position={[0, 0.24, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.56, 0.48, L + 0.56]} />
        <meshStandardMaterial color="#4B5563" roughness={0.86} metalness={0.12} />
      </mesh>

      {/* Steel corner trim flashings (доборные угловые планки) */}
      {[[-hw - 0.22, -hl - 0.22], [hw + 0.22, -hl - 0.22], [-hw - 0.22, hl + 0.22], [hw + 0.22, hl + 0.22]].map(([cx, cz], i) => (
        <mesh key={`trim-${i}`} position={[cx, H / 2, cz]} castShadow>
          <boxGeometry args={[0.24, H + 0.06, 0.24]} />
          <meshStandardMaterial color="#1E293B" metalness={0.78} roughness={0.28} />
        </mesh>
      ))}

      {/* Corner downspouts (4 corners) */}
      {[[-hw - 0.14, -hl + 0.25], [hw + 0.14, -hl + 0.25], [-hw - 0.14, hl - 0.25], [hw + 0.14, hl - 0.25]].map(([x, z], i) => (
        <mesh key={`ds-${i}`} position={[x, H / 2, z]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, H, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.32} />
        </mesh>
      ))}

      {/* Rain gutters along both long eaves */}
      {[-hw - 0.16, hw + 0.16].map((x, i) => (
        <mesh key={`gt-${i}`} position={[x, H - 0.04, 0]} castShadow>
          <boxGeometry args={[0.16, 0.14, L + 0.4]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.35} />
        </mesh>
      ))}

      {/* Front canopy overhang above gates */}
      <mesh position={[0, Math.min(H - 0.4, 4.9), hl + 1.15]} rotation={[0.08, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[Math.min(W - 2, 13), 0.18, 2.2]} />
        <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
      </mesh>
      {/* Orange trim strip on canopy edge */}
      <mesh position={[0, Math.min(H - 0.4, 4.9) - 0.06, hl + 2.26]}>
        <boxGeometry args={[Math.min(W - 2, 13), 0.12, 0.06]} />
        <meshStandardMaterial color="#F97316" emissive={isNight ? "#F97316" : "#000000"} emissiveIntensity={isNight ? 0.6 : 0} />
      </mesh>

      {/* Wall-mounted floodlights on front facade */}
      {[-4.8, 0, 4.8].map((lx, i) => (
        <group key={`fl-${i}`} position={[lx, Math.min(H - 0.25, 5.2), hl + 0.22]}>
          <mesh>
            <boxGeometry args={[0.55, 0.2, 0.22]} />
            <meshStandardMaterial color="#1E293B" metalness={0.8} />
          </mesh>
          <mesh position={[0, -0.1, 0.05]}>
            <boxGeometry args={[0.42, 0.05, 0.14]} />
            <meshStandardMaterial
              color={isNight ? "#FEF3C7" : "#CBD5E1"}
              emissive={isNight ? "#FBBF24" : "#000000"}
              emissiveIntensity={isNight ? 3.2 : 0}
            />
          </mesh>
        </group>
      ))}
      {isNight && <pointLight position={[0, 4.8, hl + 2.4]} intensity={24} distance={22} decay={2} color="#FDE68A" />}

      {/* Yellow/black safety bollards flanking the front gates */}
      {[-6.2, -0.8, 0.8, 6.2].map((bx, i) => (
        <group key={`bol-${i}`} position={[bx, 0, hl + 0.9]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 1.1, 10]} />
            <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.105, 0.105, 0.18, 10]} />
            <meshStandardMaterial color="#111827" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Side fire escape ladder */}
      <group position={[hw + 0.2, 0, -hl + 3.2]}>
        {[-0.22, 0.22].map((dz, i) => (
          <mesh key={i} position={[0, H / 2 + 0.3, dz]}>
            <boxGeometry args={[0.06, H + 0.6, 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.8} />
          </mesh>
        ))}
        {Array.from({ length: Math.max(6, Math.floor(H / 0.45)) }).map((_, idx) => (
          <mesh key={idx} position={[0, 0.5 + idx * 0.45, 0]}>
            <boxGeometry args={[0.05, 0.04, 0.48]} />
            <meshStandardMaterial color="#64748B" metalness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Outdoor HVAC units along side wall */}
      {[-hl + 9, -hl + 12].map((hz, i) => (
        <group key={`hvac-${i}`} position={[hw + 0.85, 0, hz]}>
          <mesh position={[0, 0.65, 0]} castShadow>
            <boxGeometry args={[0.9, 1.3, 1.8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.55} roughness={0.38} />
          </mesh>
          <mesh position={[0.46, 0.72, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.42, 0.42, 0.06, 12]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      ))}

      {/* Stacked cargo pallets near loading zone */}
      {[[hw + 2.2, hl - 4.0], [hw + 3.6, hl - 4.2]].map(([px, pz], i) => (
        <group key={`pal-${i}`} position={[px, 0, pz]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[1.2, 0.16, 1.0]} />
            <meshStandardMaterial color="#9A6B3E" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[1.1, 0.92, 0.9]} />
            <meshStandardMaterial color={i === 0 ? "#C99A6B" : "#B08968"} roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Decorative seasonal shrubs near front corners */}
      {[[-hw - 1.1, hl + 0.8], [hw + 1.1, hl + 0.8], [-hw - 1.1, hl - 1.2], [hw + 1.1, hl - 1.2]].map(([sx, sz], i) => (
        <group key={`sh-${i}`} position={[sx, 0, sz]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <sphereGeometry args={[0.52, 9, 8]} />
            <meshStandardMaterial color={shrubColor} roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Roof skylights (translucent daylight strips) & ridge ventilator turrets */}
      {config.roof.roof_type === "gable" && (
        <group name="roof-skylights-and-vents">
          {[-midSlopeX, midSlopeX].map((sx, i) => (
            <mesh
              key={`sky-${i}`}
              position={[sx, midSlopeY, 0]}
              rotation={[0, 0, i === 0 ? roofSlopeAngle : -roofSlopeAngle]}
            >
              <boxGeometry args={[1.4, 0.08, L * 0.62]} />
              <meshStandardMaterial
                color={isNight ? "#1E3A5F" : "#BAE6FD"}
                emissive={isNight ? "#38BDF8" : "#000000"}
                emissiveIntensity={isNight ? 0.35 : 0}
                metalness={0.8}
                roughness={0.14}
                transparent
                opacity={0.82}
              />
            </mesh>
          ))}
          {[-L * 0.25, 0, L * 0.25].map((vz, i) => (
            <group key={`vent-${i}`} position={[0, R + 0.38, vz]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.38, 0.44, 0.65, 12]} />
                <meshStandardMaterial color="#64748B" metalness={0.82} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.4, 0]} castShadow>
                <coneGeometry args={[0.62, 0.28, 12]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Twin entrance flagpoles with subtle accent banners */}
      {siteEnabled && (
        <group name="entrance-flagpoles">
          {[[-hw - 3.6, "#F97316"], [-hw - 1.2, "#0EA5E9"]].map(([fx, fcol], i) => (
            <group key={`fp-${i}`} position={[Number(fx), 0, hl + 4.8]}>
              <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.25, 0.3, 0.3, 10]} /><meshStandardMaterial color="#475569" roughness={0.8} /></mesh>
              <mesh position={[0, 4.6, 0]} castShadow><cylinderGeometry args={[0.045, 0.08, 9.0, 8]} /><meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.22} /></mesh>
              <mesh position={[0.95, 8.35, 0]} castShadow>
                <boxGeometry args={[1.85, 1.05, 0.04]} />
                <meshStandardMaterial color={String(fcol)} roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Security Guard Booth (КПП) near front gate opening */}
      {siteEnabled && fenceEnabled && (
        <group name="security-booth-kpp" position={[-9.5, 0, siteL / 2 - 2.6]}>
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry args={[3.4, 0.2, 2.8]} />
            <meshStandardMaterial color="#64748B" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.0, 2.3, 2.4]} />
            <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[0, 2.62, 0]} castShadow>
            <boxGeometry args={[3.5, 0.22, 2.9]} />
            <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Accent stripe */}
          <mesh position={[0, 2.44, 1.22]}>
            <boxGeometry args={[3.02, 0.16, 0.04]} />
            <meshStandardMaterial color="#F97316" />
          </mesh>
          {/* Window */}
          <mesh position={[0, 1.55, 1.22]}>
            <boxGeometry args={[1.9, 0.9, 0.05]} />
            <meshStandardMaterial
              color={isNight ? "#FDE68A" : "#38BDF8"}
              emissive={isNight ? "#FBBF24" : "#000000"}
              emissiveIntensity={isNight ? 0.9 : 0}
              metalness={0.85}
              roughness={0.12}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
