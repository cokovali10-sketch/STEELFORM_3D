"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildProceduralHdrTexture, loadCustomHdriFile } from "@/lib/hdriEngine";
import { useSiteStore } from "@/store/useSiteStore";

/**
 * Real PMREM HDRI/EXR environment manager bound to the single existing WebGLRenderer.
 * Handles GPU disposal cleanly on every preset switch or unmount to prevent memory leaks.
 */
export function HdriEnvironment3D() {
  const { gl, scene } = useThree();
  const hdri = useSiteStore((s) => s.hdri);
  const customHdriFile = useSiteStore((s) => s.customHdriFile);
  const setCustomHdriFile = useSiteStore((s) => s.setCustomHdriFile);

  const pmremRef = useRef<THREE.PMREMGenerator | null>(null);
  const envTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const rawTexRef = useRef<THREE.Texture | null>(null);

  // Manage ToneMapping & Exposure live
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = hdri.exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl, hdri.exposure]);

  // Apply rotation / intensity / blur without rebuilding texture
  useEffect(() => {
    const rotRad = THREE.MathUtils.degToRad(hdri.rotation_deg);
    if ("environmentRotation" in scene && scene.environmentRotation) {
      scene.environmentRotation.set(0, rotRad, 0);
    }
    if ("backgroundRotation" in scene && scene.backgroundRotation) {
      scene.backgroundRotation.set(0, rotRad, 0);
    }
    if ("environmentIntensity" in scene) {
      scene.environmentIntensity = hdri.intensity;
    }
    if ("backgroundBlurriness" in scene) {
      scene.backgroundBlurriness = hdri.blur;
    }
    if ("backgroundIntensity" in scene) {
      scene.backgroundIntensity = hdri.bg_brightness;
    }
  }, [scene, hdri.rotation_deg, hdri.intensity, hdri.blur, hdri.bg_brightness]);

  // Build / load & dispose HDRI texture + PMREM map
  useEffect(() => {
    let cancelled = false;

    const cleanupPrevious = () => {
      if (envTargetRef.current) {
        envTargetRef.current.dispose();
        envTargetRef.current = null;
      }
      if (rawTexRef.current) {
        rawTexRef.current.dispose();
        rawTexRef.current = null;
      }
    };

    if (!hdri.enabled) {
      cleanupPrevious();
      scene.environment = null;
      return;
    }

    if (!pmremRef.current) {
      pmremRef.current = new THREE.PMREMGenerator(gl);
      pmremRef.current.compileEquirectangularShader();
    }

    const applyTexture = (tex: THREE.DataTexture) => {
      if (cancelled || !pmremRef.current) {
        tex.dispose();
        return;
      }
      cleanupPrevious();
      rawTexRef.current = tex;
      const target = pmremRef.current.fromEquirectangular(tex);
      envTargetRef.current = target;
      scene.environment = target.texture;
      // Built-in presets use the animated GLSL SkyDome3D (clouds + sun + stars);
      // custom uploaded .hdr/.exr files render directly as equirectangular background.
      if (hdri.show_background && hdri.preset === "custom" && customHdriFile) {
        scene.background = tex;
      } else {
        scene.background = null;
      }
    };

    if (hdri.preset === "custom" && customHdriFile) {
      loadCustomHdriFile(customHdriFile)
        .then(applyTexture)
        .catch((err: unknown) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : "Ошибка загрузки HDR/EXR";
            setCustomHdriFile(null, msg);
            // Safe fallback to procedural Clear Sky
            applyTexture(buildProceduralHdrTexture("clear_sky"));
          }
        });
    } else {
      const preset = hdri.preset === "custom" ? "clear_sky" : hdri.preset;
      applyTexture(buildProceduralHdrTexture(preset));
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, hdri.enabled, hdri.preset, hdri.show_background, customHdriFile]);

  // Final cleanup on unmount
  useEffect(() => {
    return () => {
      if (envTargetRef.current) envTargetRef.current.dispose();
      if (rawTexRef.current) rawTexRef.current.dispose();
      if (pmremRef.current) pmremRef.current.dispose();
      scene.environment = null;
    };
  }, [scene]);

  return null;
}
