"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useSiteStore } from "@/store/useSiteStore";

const VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uCloudAmount;
  uniform float uTime;
  uniform float uNightFactor;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.03;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.45);
      col = mix(uHorizon, uZenith, t);
    } else {
      float t = pow(clamp(-h, 0.0, 1.0), 0.35);
      col = mix(uHorizon, uGround, t);
    }

    // Soft clouds above horizon
    if (h > 0.015 && uCloudAmount > 0.01) {
      vec2 uv = dir.xz / (h + 0.25) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
      float n = fbm(uv);
      float threshold = mix(0.66, 0.35, clamp(uCloudAmount, 0.0, 1.0));
      float cloud = smoothstep(threshold, threshold + 0.26, n);
      cloud *= smoothstep(0.015, 0.2, h);
      vec3 cloudColor = mix(vec3(0.96, 0.98, 1.0), uSunColor * 1.04, 0.24);
      cloudColor *= mix(1.0, 0.14, uNightFactor);
      col = mix(col, cloudColor, cloud * 0.8);
    }

    // Sun disc + soft atmospheric scatter
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float glow = pow(sunDot, 16.0) * (1.0 - uNightFactor * 0.8) * 0.5;
    float disc = smoothstep(0.9982, 0.9994, sunDot) * (1.0 - uNightFactor * 0.88) * 1.7;
    col += uSunColor * (glow + disc);

    // Subtle stars at night
    if (uNightFactor > 0.45 && h > 0.06) {
      float s = hash(floor(dir.xz * 210.0));
      if (s > 0.9962) {
        col += vec3(0.88, 0.93, 1.0) * uNightFactor * 0.9;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Infinite-feel procedural GLSL sky dome locked to camera position so
 * far-plane clipping ("black circle in sky") can never occur while orbiting.
 */
export function SkyDome3D() {
  const timeOfDay = useSiteStore((s) => s.time_of_day);
  const weather = useSiteStore((s) => s.weather);
  const quality = useSiteStore((s) => s.quality);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const { camera } = useThree();

  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color("#2563EB") },
      uHorizon: { value: new THREE.Color("#DCEBFF") },
      uGround: { value: new THREE.Color("#4B5563") },
      uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
      uSunColor: { value: new THREE.Color("#FFFBEB") },
      uCloudAmount: { value: 0.45 },
      uTime: { value: 0 },
      uNightFactor: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    const m = matRef.current;
    if (!m) return;

    let z = "#2563EB";
    let h = "#DCEBFF";
    let g = "#475569";
    let sc = "#FFFBEB";
    let sdir: [number, number, number] = [0.55, 0.58, 0.4];
    let night = 0;

    if (timeOfDay === "night") {
      z = "#020617"; h = "#0F1D3A"; g = "#090D16"; sc = "#93C5FD"; sdir = [-0.5, 0.45, -0.4]; night = 1;
    } else if (timeOfDay === "blue_hour") {
      z = "#0F172A"; h = "#3B82F6"; g = "#111827"; sc = "#BFDBFE"; sdir = [-0.8, 0.14, -0.2]; night = 0.7;
    } else if (timeOfDay === "sunset" || timeOfDay === "golden") {
      z = "#1E3A8A"; h = "#FDBA74"; g = "#292524"; sc = "#FB923C"; sdir = [-0.88, 0.2, 0.25]; night = 0.08;
    } else if (timeOfDay === "evening") {
      z = "#1E293B"; h = "#94A3B8"; g = "#1E293B"; sc = "#FED7AA"; sdir = [0.8, 0.22, -0.3]; night = 0.35;
    } else if (timeOfDay === "morning" || timeOfDay === "afternoon") {
      z = "#3B82F6"; h = "#E0F2FE"; g = "#4B5563"; sc = "#FEF3C7"; sdir = [0.75, 0.45, 0.35]; night = 0;
    }

    let clouds = 0.45;
    if (weather === "cloudy") clouds = 0.72;
    else if (weather === "overcast" || weather === "light_rain" || weather === "heavy_rain" || weather === "snowfall") {
      clouds = 0.9;
      if (night < 0.5) {
        z = "#475569";
        h = "#CBD5E1";
      }
    } else if (weather === "fog") {
      clouds = 0.85;
      h = night > 0.5 ? "#1E293B" : "#D6DCE5";
    }

    m.uniforms.uZenith.value.set(z);
    m.uniforms.uHorizon.value.set(h);
    m.uniforms.uGround.value.set(g);
    m.uniforms.uSunColor.value.set(sc);
    m.uniforms.uSunDir.value.set(...sdir).normalize();
    m.uniforms.uCloudAmount.value = clouds;
    m.uniforms.uNightFactor.value = night;
  }, [timeOfDay, weather]);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.position.copy(camera.position);
    }
    if (matRef.current && quality !== "low") {
      matRef.current.uniforms.uTime.value += Math.min(0.05, delta);
    }
  });

  return (
    <mesh ref={meshRef} name="sky-dome-v46" scale={[900, 900, 900]} frustumCulled={false} renderOrder={-100}>
      <sphereGeometry args={[1, 32, 20]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}
