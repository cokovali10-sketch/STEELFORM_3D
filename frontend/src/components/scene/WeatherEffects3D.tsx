"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useSiteStore } from "@/store/useSiteStore";

/**
 * Optimized rain & snowfall particle effect scaled by graphics quality tier.
 */
export function WeatherEffects3D() {
  const weather = useSiteStore((s) => s.weather);
  const quality = useSiteStore((s) => s.quality);
  const width = useSiteStore((s) => s.width_m);
  const length = useSiteStore((s) => s.length_m);
  const pointsRef = useRef<THREE.Points | null>(null);

  const isRain = weather === "light_rain" || weather === "heavy_rain";
  const isSnow = weather === "snowfall";

  const count = useMemo(() => {
    if (!isRain && !isSnow) return 0;
    const base = weather === "heavy_rain" ? 1200 : isSnow ? 800 : 600;
    if (quality === "low") return Math.floor(base * 0.35);
    if (quality === "medium") return Math.floor(base * 0.65);
    if (quality === "ultra") return Math.floor(base * 1.4);
    return base;
  }, [isRain, isSnow, weather, quality]);

  const positions = useMemo(() => {
    const arr = new Float32Array(Math.max(1, count) * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * width * 1.2;
      arr[i * 3 + 1] = Math.random() * 34;
      arr[i * 3 + 2] = (Math.random() - 0.5) * length * 1.2;
    }
    return arr;
  }, [count, width, length]);

  useFrame((_, delta) => {
    if (!pointsRef.current || count === 0) return;
    const attr = pointsRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    const speed = isRain ? (weather === "heavy_rain" ? 28 : 19) : 3.2;
    const step = Math.min(0.05, delta) * speed;
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) - step;
      if (y < 0) y = 34;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  });

  if (count === 0) return null;

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={isSnow ? "#F1F5F9" : "#93C5FD"}
        size={isSnow ? 0.38 : 0.16}
        transparent
        opacity={isSnow ? 0.8 : 0.55}
        depthWrite={false}
      />
    </points>
  );
}
