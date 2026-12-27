"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { DimensionLines3D } from "@/components/scene/DimensionLines3D";
import { Openings3D } from "@/components/scene/Openings3D";
import { SandwichPanels3D } from "@/components/scene/SandwichPanels3D";
import { SiteEnvironment3D } from "@/components/scene/SiteEnvironment3D";
import { SteelFrame3D } from "@/components/scene/SteelFrame3D";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";

let snapshotFn: (() => string | null) | null = null;

export function captureSceneSnapshot(): string | null {
  return snapshotFn ? snapshotFn() : null;
}

function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl } = useThree();
  const preset = useConfigStore((s) => s.cameraPreset);
  const trigger = useConfigStore((s) => s.cameraTrigger);
  const config = useConfigStore((s) => s.config);

  useEffect(() => {
    snapshotFn = () => {
      try {
        return gl.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    };
    return () => {
      snapshotFn = null;
    };
  }, [gl]);

  useEffect(() => {
    const { length_m: L, width_m: W, eave_height_m: H } = config.geometry;
    const dist = Math.max(L, W) * 1.48 + 14;
    const targetY = H * 0.4;
    const positions: Record<string, [number, number, number]> = {
      iso: [dist * 0.88, dist * 0.56, dist * 0.92],
      front: [0, targetY + 1.5, dist * 1.15],
      back: [0, targetY + 1.5, -dist * 1.15],
      left: [-dist * 1.15, targetY + 1.5, 0],
      right: [dist * 1.15, targetY + 1.5, 0],
      top: [0.01, dist * 1.75, 0.01],
    };
    const [x, y, z] = positions[preset] || positions.iso;
    camera.position.set(x, y, z);
    camera.lookAt(0, targetY, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, trigger]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2 - 0.03}
      minDistance={5}
      maxDistance={260}
    />
  );
}

export function BuildingScene() {
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const theme = useConfigStore((s) => s.theme);
  const timeOfDay = useSiteStore((s) => s.time_of_day);
  const season = useSiteStore((s) => s.season);
  const siteEnabled = useSiteStore((s) => s.enabled);

  const isLight = theme === "light";

  // Dynamic sky & sun color from Time of Day + Season + UI Theme
  const env = (() => {
    if (timeOfDay === "night") {
      return { bg: "#09111F", hemiSky: "#475569", hemiGround: "#0F172A", hemiInt: 0.42, sunInt: 0.55, sunColor: "#93C5FD", sunPos: [-30, 36, -28] as [number, number, number] };
    }
    if (timeOfDay === "sunset" || timeOfDay === "golden") {
      return { bg: isLight ? "#F6C89F" : "#2D1E22", hemiSky: "#FDBA74", hemiGround: "#1E293B", hemiInt: 0.9, sunInt: 2.0, sunColor: "#FB923C", sunPos: [-65, 18, 22] as [number, number, number] };
    }
    if (timeOfDay === "evening") {
      return { bg: isLight ? "#B6C4D8" : "#121A2A", hemiSky: "#94A3B8", hemiGround: "#1E293B", hemiInt: 0.72, sunInt: 1.15, sunColor: "#FED7AA", sunPos: [55, 22, -25] as [number, number, number] };
    }
    if (timeOfDay === "morning") {
      return { bg: isLight ? "#DCEAF7" : "#101826", hemiSky: "#E0F2FE", hemiGround: "#334155", hemiInt: 1.1, sunInt: 1.9, sunColor: "#FEF3C7", sunPos: [60, 28, 30] as [number, number, number] };
    }
    // Noon
    if (season === "winter" && isLight) {
      return { bg: "#DCE8F5", hemiSky: "#FFFFFF", hemiGround: "#CBD5E1", hemiInt: 1.3, sunInt: 2.2, sunColor: "#F0F9FF", sunPos: [40, 52, 32] as [number, number, number] };
    }
    return {
      bg: isLight ? "#E4EAF2" : "#0B0E13",
      hemiSky: isLight ? "#FFFFFF" : "#CBD5E1",
      hemiGround: isLight ? "#CBD5E1" : "#1E2430",
      hemiInt: isLight ? 1.25 : 0.95,
      sunInt: isLight ? 2.4 : 2.1,
      sunColor: "#FFF7ED",
      sunPos: [40, 52, 32] as [number, number, number],
    };
  })();

  const floorColor = isLight ? "#DCE3EC" : "#10141C";
  const cellColor = isLight ? "#C1CBD9" : "#1E2532";
  const sectionColor = isLight ? "#94A3B8" : "#2E3748";

  return (
    <div className="relative w-full h-full transition-colors duration-300" style={{ backgroundColor: env.bg }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 40, near: 0.2, far: 500, position: [48, 30, 52] }}
        gl={{ antialias: true, preserveDrawingBuffer: true, localClippingEnabled: true }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={[env.bg]} />
        <fog attach="fog" args={[env.bg, 125, 290]} />

        <hemisphereLight args={[env.hemiSky, env.hemiGround, env.hemiInt]} />
        <directionalLight
          position={env.sunPos}
          intensity={env.sunInt}
          color={env.sunColor}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-85}
          shadow-camera-right={85}
          shadow-camera-top={85}
          shadow-camera-bottom={-85}
          shadow-camera-near={5}
          shadow-camera-far={220}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-35, 28, -30]} intensity={timeOfDay === "night" ? 0.35 : 0.75} color="#93C5FD" />

        {!siteEnabled && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
            <planeGeometry args={[300, 300]} />
            <meshStandardMaterial color={floorColor} roughness={0.95} metalness={0.04} />
          </mesh>
        )}

        <Grid
          position={[0, 0.005, 0]}
          args={[220, 220]}
          cellSize={4}
          cellThickness={0.5}
          cellColor={cellColor}
          sectionSize={16}
          sectionThickness={1}
          sectionColor={sectionColor}
          fadeDistance={160}
          fadeStrength={1.2}
        />
        <ContactShadows position={[0, 0.01, 0]} opacity={timeOfDay === "night" ? 0.6 : isLight ? 0.28 : 0.45} scale={140} blur={1.8} far={30} color="#000000" />

        <SiteEnvironment3D />
        <SteelFrame3D />
        <SandwichPanels3D />
        <Openings3D />
        <DimensionLines3D />
        <CameraController />
      </Canvas>

      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-obsidian/70 backdrop-blur border border-white/10 text-[10px] tracking-wider uppercase text-steel-400">
        STEELFORM v4.0 · Site & Environment Studio
      </div>
    </div>
  );
}
