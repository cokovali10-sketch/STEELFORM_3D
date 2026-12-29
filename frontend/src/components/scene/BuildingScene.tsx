"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { BuildingDetails3D } from "@/components/scene/BuildingDetails3D";
import { DimensionLines3D } from "@/components/scene/DimensionLines3D";
import { HdriEnvironment3D } from "@/components/scene/HdriEnvironment3D";
import { Openings3D } from "@/components/scene/Openings3D";
import { SandwichPanels3D } from "@/components/scene/SandwichPanels3D";
import { SiteEnvironment3D } from "@/components/scene/SiteEnvironment3D";
import { SkyDome3D } from "@/components/scene/SkyDome3D";
import { SteelFrame3D } from "@/components/scene/SteelFrame3D";
import { WeatherEffects3D } from "@/components/scene/WeatherEffects3D";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";

let snapshotFn: ((mime?: "image/png" | "image/jpeg", quality?: number) => string | null) | null = null;
let poseGetterFn: (() => { position: [number, number, number]; target: [number, number, number]; fov: number } | null) | null = null;
let poseSetterFn: ((pos: [number, number, number], target: [number, number, number], fov?: number) => void) | null = null;

export function captureSceneSnapshot(mime: "image/png" | "image/jpeg" = "image/png", quality = 0.92): string | null {
  return snapshotFn ? snapshotFn(mime, quality) : null;
}

export function getCurrentCameraPose() {
  return poseGetterFn ? poseGetterFn() : null;
}

export function applyCameraPose(pos: [number, number, number], target: [number, number, number], fov = 40) {
  if (poseSetterFn) poseSetterFn(pos, target, fov);
}

function CameraController({ autoTour }: { autoTour: boolean }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl } = useThree();
  const preset = useConfigStore((s) => s.cameraPreset);
  const trigger = useConfigStore((s) => s.cameraTrigger);
  const config = useConfigStore((s) => s.config);
  const quality = useSiteStore((s) => s.quality);
  const draggingAsset = useSiteStore((s) => s.draggingAsset);
  const setRenderStats = useSiteStore((s) => s.setRenderStats);

  useEffect(() => {
    snapshotFn = (mime = "image/png", q = 0.92) => {
      try {
        return gl.domElement.toDataURL(mime, q);
      } catch {
        return null;
      }
    };
    poseGetterFn = () => {
      const t = controlsRef.current?.target;
      return {
        position: [Number(camera.position.x.toFixed(2)), Number(camera.position.y.toFixed(2)), Number(camera.position.z.toFixed(2))],
        target: t ? [Number(t.x.toFixed(2)), Number(t.y.toFixed(2)), Number(t.z.toFixed(2))] : [0, 2, 0],
        fov: "fov" in camera ? Number((camera as { fov: number }).fov) : 40,
      };
    };
    poseSetterFn = (pos, target, fov = 40) => {
      camera.position.set(pos[0], pos[1], pos[2]);
      if ("fov" in camera) {
        (camera as { fov: number; updateProjectionMatrix: () => void }).fov = fov;
        (camera as { updateProjectionMatrix: () => void }).updateProjectionMatrix();
      }
      if (controlsRef.current) {
        controlsRef.current.target.set(target[0], target[1], target[2]);
        controlsRef.current.update();
      }
    };
    return () => {
      snapshotFn = null;
      poseGetterFn = null;
      poseSetterFn = null;
    };
  }, [gl, camera]);

  // Periodically expose real WebGL gl.info metrics for Performance Report & UI
  useEffect(() => {
    const id = window.setInterval(() => {
      setRenderStats({
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        qualityActive: quality,
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [gl, quality, setRenderStats]);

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
      human_eye: [W * 0.9, 2.6, L * 0.5 + 28],
      road_approach: [-W * 0.65, 4.2, L * 0.5 + 28],
      parking_view: [-W * 0.95, 3.2, L * 0.45 + 10],
    };
    const [x, y, z] = positions[preset] || positions.iso;
    camera.position.set(x, y, z);
    camera.lookAt(0, preset === "human_eye" ? 2.4 : targetY, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, preset === "human_eye" ? 2.4 : targetY, 0);
      controlsRef.current.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, trigger]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!draggingAsset}
      autoRotate={autoTour && !draggingAsset}
      autoRotateSpeed={0.85}
      enableDamping
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2 - 0.02}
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
  const weather = useSiteStore((s) => s.weather);
  const quality = useSiteStore((s) => s.quality);
  const siteEnabled = useSiteStore((s) => s.enabled);

  const isLight = theme === "light";
  const shadowSize = quality === "low" ? 512 : quality === "high" || quality === "ultra" ? 2048 : 1024;
  const dpr: [number, number] = quality === "low" ? [1, 1] : quality === "ultra" ? [1, 2] : [1, 1.5];

  const env = (() => {
    if (timeOfDay === "night") {
      return { bg: "#09111F", hemiSky: "#475569", hemiGround: "#0F172A", hemiInt: 0.45, sunInt: 0.55, sunColor: "#93C5FD", sunPos: [-30, 36, -28] as [number, number, number] };
    }
    if (timeOfDay === "blue_hour") {
      return { bg: "#0F1D38", hemiSky: "#60A5FA", hemiGround: "#0F172A", hemiInt: 0.65, sunInt: 0.8, sunColor: "#93C5FD", sunPos: [-50, 14, -20] as [number, number, number] };
    }
    if (timeOfDay === "sunset" || timeOfDay === "golden") {
      return { bg: isLight ? "#F6C89F" : "#2D1E22", hemiSky: "#FDBA74", hemiGround: "#1E293B", hemiInt: 0.9, sunInt: 2.0, sunColor: "#FB923C", sunPos: [-65, 18, 22] as [number, number, number] };
    }
    if (timeOfDay === "evening") {
      return { bg: isLight ? "#B6C4D8" : "#121A2A", hemiSky: "#94A3B8", hemiGround: "#1E293B", hemiInt: 0.72, sunInt: 1.15, sunColor: "#FED7AA", sunPos: [55, 22, -25] as [number, number, number] };
    }
    if (timeOfDay === "morning" || timeOfDay === "afternoon") {
      return { bg: isLight ? "#DCEAF7" : "#101826", hemiSky: "#E0F2FE", hemiGround: "#334155", hemiInt: 1.1, sunInt: 1.9, sunColor: "#FEF3C7", sunPos: [60, 28, 30] as [number, number, number] };
    }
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

  const setSeason = useSiteStore((s) => s.setSeason);
  const setTimeOfDay = useSiteStore((s) => s.setTimeOfDay);
  const setWeather = useSiteStore((s) => s.setWeather);
  const setHdri = useSiteStore((s) => s.setHdri);
  const setCameraPreset = useConfigStore((s) => s.setCameraPreset);
  const setViewMode = useConfigStore((s) => s.setViewMode);
  const pushToast = useConfigStore((s) => s.pushToast);
  const [autoTour, setAutoTour] = React.useState(false);
  const [barExpanded, setBarExpanded] = React.useState(false);
  const fenceEnabled = useSiteStore((s) => s.fence_enabled ?? true);
  const setFenceEnabled = useSiteStore((s) => s.setFenceEnabled);
  const autoPopulateSite = useSiteStore((s) => s.autoPopulateSite);
  const clearSiteAssets = useSiteStore((s) => s.clearSiteAssets);
  const selectedAssetId = useSiteStore((s) => s.selectedAssetId);
  const assets = useSiteStore((s) => s.assets);
  const setSelectedAssetId = useSiteStore((s) => s.setSelectedAssetId);
  const updateAsset = useSiteStore((s) => s.updateAsset);
  const duplicateAsset = useSiteStore((s) => s.duplicateAsset);
  const removeAsset = useSiteStore((s) => s.removeAsset);
  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;

  // Intuitive keyboard shortcuts for 3D scene (ignored while typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "Escape") {
        setSelectedAssetId(null);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedAsset) {
        removeAsset(selectedAsset.id);
        setSelectedAssetId(null);
        pushToast("info", "Объект удалён");
      } else if ((e.key === "r" || e.key === "R" || e.key === "к" || e.key === "К") && selectedAsset) {
        updateAsset(selectedAsset.id, { rot_y: Number((selectedAsset.rot_y + Math.PI / 4).toFixed(3)) });
      } else if (e.key === " ") {
        e.preventDefault();
        setAutoTour((v) => !v);
      } else if (e.key === "1") {
        setViewMode("full");
      } else if (e.key === "2") {
        setViewMode("frame");
      } else if (e.key === "3") {
        setViewMode("panels");
      } else if (e.key === "4") {
        setViewMode("transparent");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedAsset, removeAsset, setSelectedAssetId, updateAsset, pushToast, setViewMode]);
  const fogNear = weather === "fog" ? 36 : weather === "heavy_rain" ? 65 : 150;
  const fogFar = weather === "fog" ? 150 : weather === "heavy_rain" ? 210 : 380;

  const floorColor = isLight ? "#DCE3EC" : "#10141C";
  const cellColor = isLight ? "#C1CBD9" : "#1E2532";
  const sectionColor = isLight ? "#94A3B8" : "#2E3748";

  return (
    <div className="relative w-full h-full transition-colors duration-300" style={{ backgroundColor: env.bg }}>
      <Canvas
        shadows="percentage"
        dpr={dpr}
        camera={{ fov: 40, near: 0.2, far: 2500, position: [48, 30, 52] }}
        gl={{ antialias: quality !== "low", preserveDrawingBuffer: true, localClippingEnabled: true }}
        onPointerMissed={() => {
          setSelected(null);
          setSelectedAssetId(null);
        }}
      >
        <color attach="background" args={[env.bg]} />
        <fog attach="fog" args={[env.bg, fogNear, fogFar]} />

        <SkyDome3D />
        <HdriEnvironment3D />

        <hemisphereLight args={[env.hemiSky, env.hemiGround, env.hemiInt]} />
        <directionalLight
          position={env.sunPos}
          intensity={env.sunInt}
          color={env.sunColor}
          castShadow={quality !== "low"}
          shadow-mapSize={[shadowSize, shadowSize]}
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

        {!siteEnabled && (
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
        )}
        {quality !== "low" && (
          <ContactShadows
            position={[0, 0.01, 0]}
            frames={1}
            opacity={timeOfDay === "night" ? 0.55 : isLight ? 0.28 : 0.42}
            scale={140}
            blur={1.8}
            far={30}
            color="#000000"
          />
        )}

        <SiteEnvironment3D />
        <BuildingDetails3D />
        <WeatherEffects3D />
        <SteelFrame3D />
        <SandwichPanels3D />
        <Openings3D />
        <DimensionLines3D />
        <CameraController autoTour={autoTour} />
      </Canvas>

      <div className="pointer-events-auto sf-animate-in absolute top-3 left-3 max-w-[calc(100%-72px)] flex flex-col gap-1">
        {/* Compact primary row (always clean, never blocks the building roof) */}
        <div className="flex flex-wrap items-center gap-1 px-1.5 py-1 rounded-xl bg-obsidian/80 backdrop-blur-md border border-white/12 shadow-xl text-[10px]">
          <span className="px-1.5 font-mono font-semibold uppercase tracking-wider text-accent hidden sm:inline">v4.9</span>
          <div className="flex gap-0.5 border-r border-white/10 pr-1">
            {(["summer", "autumn", "winter", "spring"] as const).map((sn) => (
              <button
                key={sn}
                onClick={() => setSeason(sn)}
                className={`px-2 py-1 rounded font-medium transition ${
                  season === sn ? "bg-accent text-obsidian" : "text-steel-200 hover:bg-white/10"
                }`}
              >
                {sn === "summer" ? "Лето" : sn === "autumn" ? "Осень" : sn === "winter" ? "Зима" : "Весна"}
              </button>
            ))}
          </div>
          <div className="flex gap-0.5 border-r border-white/10 pr-1">
            {([
              ["noon", "День", "clear_sky"],
              ["golden", "Закат", "golden_hour"],
              ["night", "Ночь", "night_env"],
            ] as const).map(([tod, label, hdriId]) => (
              <button
                key={tod}
                onClick={() => {
                  setTimeOfDay(tod);
                  setHdri({ enabled: true, preset: hdriId });
                }}
                className={`px-2 py-1 rounded font-medium transition ${
                  timeOfDay === tod ? "bg-sky-500/30 text-sky-200 border border-sky-400/40" : "text-steel-200 hover:bg-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setAutoTour((v) => !v)}
            className={`px-2 py-1 rounded font-medium transition ${
              autoTour ? "bg-emerald-500/30 text-emerald-300 border border-emerald-400/40" : "text-steel-200 hover:bg-white/10"
            }`}
            title="Плавный авто-тур камеры (Space)"
          >
            {autoTour ? "■ Тур" : "▶ Тур"}
          </button>
          <button
            onClick={() => setBarExpanded((v) => !v)}
            className={`px-2 py-1 rounded font-medium border transition ${
              barExpanded
                ? "bg-white/20 border-white/25 text-white"
                : "bg-white/5 border-white/10 text-steel-200 hover:bg-white/10"
            }`}
            title="Показать / скрыть дополнительные инструменты сцены"
          >
            {barExpanded ? "Скрыть ▴" : "Ещё ▾"}
          </button>
        </div>

        {/* Collapsible secondary row */}
        {barExpanded && (
          <div className="sf-animate-in flex flex-wrap items-center gap-1 px-1.5 py-1 rounded-xl bg-obsidian/85 backdrop-blur-md border border-white/12 shadow-xl text-[10px]">
            <div className="flex gap-0.5 border-r border-white/10 pr-1">
              {([
                ["clear", "Ясно"],
                ["snowfall", "Снег"],
                ["light_rain", "Дождь"],
              ] as const).map(([w, label]) => (
                <button
                  key={w}
                  onClick={() => setWeather(w)}
                  className={`px-2 py-1 rounded transition ${
                    weather === w ? "bg-white/20 text-white font-medium" : "text-steel-300 hover:bg-white/10"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-0.5 border-r border-white/10 pr-1">
              {([
                ["human_eye", "Глаз"],
                ["iso", "Изо"],
                ["top", "Верх"],
              ] as const).map(([p, label]) => (
                <button
                  key={p}
                  onClick={() => setCameraPreset(p)}
                  className="px-2 py-1 rounded text-steel-200 hover:bg-white/10 transition"
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFenceEnabled(!fenceEnabled)}
              className={`px-2 py-1 rounded transition ${
                fenceEnabled ? "bg-white/15 text-steel-100" : "text-steel-400 hover:bg-white/10"
              }`}
              title="Забор по периметру с воротами"
            >
              Забор
            </button>
            <button
              onClick={() => {
                autoPopulateSite();
                pushToast("success", "Участок автоматически заполнен техникой и инфраструктурой");
              }}
              className="px-2 py-1 rounded bg-accent/15 hover:bg-accent/25 text-accent font-medium transition"
              title="Автоматически расставить технику, фонари, деревья и КПП"
            >
              Авто-участок
            </button>
            <button
              onClick={() => {
                clearSiteAssets();
                pushToast("info", "Техника и объекты участка очищены");
              }}
              className="px-2 py-1 rounded text-red-300 hover:bg-red-500/20 transition"
              title="Убрать всю технику и объекты с участка"
            >
              Очистить
            </button>
            <button
              onClick={() => {
                const url = captureSceneSnapshot("image/png", 0.95);
                if (!url) return pushToast("error", "Не удалось сделать снимок");
                const a = document.createElement("a");
                a.href = url;
                a.download = `steelform_${season}_${timeOfDay}.png`;
                a.click();
                pushToast("success", "PNG-снимок сохранён");
              }}
              className="px-2 py-1 rounded text-steel-200 hover:bg-white/10 transition"
              title="Скачать снимок 3D-сцены"
            >
              PNG
            </button>
          </div>
        )}
      </div>

      {/* Compass indicator (North / East / South / West) */}
      <div
        aria-label="Компас сторон света"
        className="pointer-events-none sf-animate-in absolute top-3 right-3 flex flex-col items-center justify-center w-11 h-11 rounded-full bg-obsidian/70 backdrop-blur-md border border-white/12 shadow-lg text-[9px] font-mono text-steel-300 select-none"
      >
        <span className="text-accent font-bold leading-none">N</span>
        <div className="flex items-center justify-between w-full px-1.5 leading-none my-0.5">
          <span>W</span>
          <span className="w-1.5 h-1.5 rounded-full bg-accent/80 sf-status-pulse" />
          <span>E</span>
        </div>
        <span className="leading-none opacity-75">S</span>
      </div>

      {/* Subtle interaction hint */}
      <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-14 left-3 px-2.5 py-1 rounded-md bg-obsidian/65 backdrop-blur border border-white/10 text-[9.5px] font-mono text-steel-400">
        <span>R: повернуть</span>·<span>Del: удалить</span>·<span>Space: тур</span>·<span>1–4: вид</span>·<span>Ctrl+K</span>
      </div>

      {/* Floating inspector bar for the selected 3D site object */}
      {selectedAsset && (
        <div className="pointer-events-auto sf-animate-in absolute bottom-14 left-1/2 -translate-x-1/2 flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-obsidian/90 backdrop-blur-md border border-accent/40 shadow-2xl text-[11px] text-steel-100">
          <span className="font-mono text-accent font-semibold">{selectedAsset.glb_name || selectedAsset.kind}</span>
          <span className="font-mono text-[10px] text-steel-400">
            ({selectedAsset.x}, {selectedAsset.z})
          </span>
          <button
            onClick={() => updateAsset(selectedAsset.id, { rot_y: Number((selectedAsset.rot_y - Math.PI / 4).toFixed(3)) })}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20"
            title="Повернуть -45°"
          >
            ↺ -45°
          </button>
          <button
            onClick={() => updateAsset(selectedAsset.id, { rot_y: Number((selectedAsset.rot_y + Math.PI / 4).toFixed(3)) })}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20"
            title="Повернуть +45°"
          >
            ↻ +45°
          </button>
          <button
            onClick={() => duplicateAsset(selectedAsset.id)}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20"
          >
            Дублировать
          </button>
          <button
            onClick={() => {
              removeAsset(selectedAsset.id);
              setSelectedAssetId(null);
            }}
            className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/35 text-red-300"
          >
            Удалить
          </button>
          <button onClick={() => setSelectedAssetId(null)} className="px-1.5 py-1 text-steel-400 hover:text-white">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
