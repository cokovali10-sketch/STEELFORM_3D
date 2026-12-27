"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { DimensionLines3D } from "@/components/scene/DimensionLines3D";
import { Openings3D } from "@/components/scene/Openings3D";
import { SandwichPanels3D } from "@/components/scene/SandwichPanels3D";
import { SteelFrame3D } from "@/components/scene/SteelFrame3D";
import { useConfigStore } from "@/store/useConfigStore";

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
    const dist = Math.max(L, W) * 1.32 + 10;
    const targetY = H * 0.42;
    const positions: Record<string, [number, number, number]> = {
      iso: [dist * 0.88, dist * 0.56, dist * 0.92],
      front: [0, targetY + 1.5, dist * 1.15],
      back: [0, targetY + 1.5, -dist * 1.15],
      left: [-dist * 1.15, targetY + 1.5, 0],
      right: [dist * 1.15, targetY + 1.5, 0],
      top: [0.01, dist * 1.65, 0.01],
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
      maxDistance={180}
    />
  );
}

export function BuildingScene() {
  const setSelected = useConfigStore((s) => s.setSelectedElement);
  const theme = useConfigStore((s) => s.theme);
  const isLight = theme === "light";

  const bgColor = isLight ? "#E4EAF2" : "#0B0E13";
  const floorColor = isLight ? "#DCE3EC" : "#10141C";
  const cellColor = isLight ? "#C1CBD9" : "#1E2532";
  const sectionColor = isLight ? "#94A3B8" : "#2E3748";

  return (
    <div className="relative w-full h-full transition-colors duration-300" style={{ backgroundColor: bgColor }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 40, near: 0.2, far: 400, position: [38, 24, 38] }}
        gl={{ antialias: true, preserveDrawingBuffer: true, localClippingEnabled: true }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 100, 230]} />

        {/* Industrial / architectural lighting rig */}
        <hemisphereLight args={[isLight ? "#FFFFFF" : "#CBD5E1", isLight ? "#CBD5E1" : "#1E2430", isLight ? 1.25 : 0.95]} />
        <directionalLight
          position={[40, 52, 32]}
          intensity={isLight ? 2.4 : 2.1}
          color="#FFF7ED"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-65}
          shadow-camera-right={65}
          shadow-camera-top={65}
          shadow-camera-bottom={-65}
          shadow-camera-near={5}
          shadow-camera-far={180}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-35, 28, -30]} intensity={isLight ? 0.9 : 0.75} color="#93C5FD" />

        {/* Concrete apron pad beneath the building */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <planeGeometry args={[280, 280]} />
          <meshStandardMaterial color={floorColor} roughness={0.95} metalness={0.04} />
        </mesh>

        <Grid
          position={[0, 0.005, 0]}
          args={[180, 180]}
          cellSize={2}
          cellThickness={0.5}
          cellColor={cellColor}
          sectionSize={10}
          sectionThickness={1}
          sectionColor={sectionColor}
          fadeDistance={115}
          fadeStrength={1.2}
        />
        <ContactShadows position={[0, 0.01, 0]} opacity={isLight ? 0.28 : 0.45} scale={120} blur={1.8} far={25} color="#000000" />

        <SteelFrame3D />
        <SandwichPanels3D />
        <Openings3D />
        <DimensionLines3D />
        <CameraController />
      </Canvas>

      {/* Subtle corner badge */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-obsidian/70 backdrop-blur border border-white/10 text-[10px] tracking-wider uppercase text-steel-400">
        WebGL Parametric CAD Viewport
      </div>
    </div>
  );
}
