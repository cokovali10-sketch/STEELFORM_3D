"use client";

import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface Props {
  url?: string;
  position: [number, number, number];
  rotationY: number;
  scale?: number;
  fallbackColor?: string;
}

/**
 * Real GLB/glTF asset loader with bounding-box validation, ground-pivot normalization,
 * NaN checks, GPU disposal, and safe procedural fallback on error.
 */
export function CustomGlbAsset({ url, position, rotationY, scale = 1, fallbackColor = "#F59E0B" }: Props) {
  const [object, setObject] = useState<THREE.Group | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!url) {
      setObject(null);
      setFailed(true);
      return;
    }

    let cancelled = false;
    let loadedRoot: THREE.Group | null = null;
    const loader = new GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        if (
          !isFinite(size.x) || !isFinite(size.y) || !isFinite(size.z) ||
          size.x <= 0.001 || size.y <= 0.001 || size.z <= 0.001
        ) {
          setFailed(true);
          return;
        }

        // Normalize pivot so bottom-center sits cleanly at y=0
        root.position.set(-center.x, -box.min.y, -center.z);
        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        loadedRoot = root;
        setFailed(false);
        setObject(root);
      },
      undefined,
      () => {
        if (!cancelled) setFailed(true);
      }
    );

    return () => {
      cancelled = true;
      if (loadedRoot) {
        loadedRoot.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry?.dispose();
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => m?.dispose());
          }
        });
      }
    };
  }, [url]);

  if (failed || !object) {
    return (
      <group position={position} rotation={[0, rotationY, 0]} scale={[scale, scale, scale]}>
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[2.0, 2.0, 3.0]} />
          <meshStandardMaterial color={fallbackColor} roughness={0.6} wireframe={failed} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={[scale, scale, scale]}>
      <primitive object={object} />
    </group>
  );
}
