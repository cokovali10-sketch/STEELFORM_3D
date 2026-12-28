import * as THREE from "three";

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const cache = new Map<string, ProceduralTextureSet>();

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getGroundTextureSet(
  kind: "grass" | "dry_grass" | "autumn" | "snow" | "asphalt" | "concrete" | "gravel" | "soil" | "sand" | "mud" | "rock",
  repeatX = 10,
  repeatY = 10
): ProceduralTextureSet {
  const key = `${kind}:${repeatX}:${repeatY}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const cColor = document.createElement("canvas");
  const cBump = document.createElement("canvas");
  cColor.width = cBump.width = size;
  cColor.height = cBump.height = size;
  const ctx = cColor.getContext("2d")!;
  const btx = cBump.getContext("2d")!;
  const rand = mulberry32(kind.split("").reduce((a, ch) => a + ch.charCodeAt(0) * 31, 1337));

  if (kind === "grass" || kind === "dry_grass" || kind === "autumn") {
    const base = kind === "grass" ? "#3b6b34" : kind === "dry_grass" ? "#84784a" : "#7c6b3d";
    const tones =
      kind === "grass"
        ? ["#2f5929", "#467a3b", "#558c44", "#32612b", "#2a4f25"]
        : kind === "dry_grass"
        ? ["#75693d", "#948858", "#6d6238", "#9f905d"]
        : ["#6e5c34", "#9a713b", "#8a5a2b", "#5b6336"];

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#808080";
    btx.fillRect(0, 0, size, size);

    // Organic patches
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 12 + rand() * 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Grass blades / noise
    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const h = 2 + rand() * 4;
      ctx.strokeStyle = tones[Math.floor(rand() * tones.length)];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 2, y - h);
      ctx.stroke();

      const g = Math.floor(110 + rand() * 80);
      btx.fillStyle = `rgb(${g},${g},${g})`;
      btx.fillRect(x, y, 1.5, 2);
    }
  } else if (kind === "snow") {
    ctx.fillStyle = "#dbe4ee";
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#808080";
    btx.fillRect(0, 0, size, size);
    for (let i = 0; i < 55; i++) {
      const grad = ctx.createRadialGradient(rand() * size, rand() * size, 2, rand() * size, rand() * size, 24 + rand() * 40);
      grad.addColorStop(0, "rgba(255,255,255,0.45)");
      grad.addColorStop(1, "rgba(195,212,230,0.0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const b = Math.floor(115 + rand() * 50);
      btx.fillStyle = `rgba(${b},${b},${b},0.22)`;
      btx.beginPath();
      btx.arc(rand() * size, rand() * size, 16 + rand() * 28, 0, Math.PI * 2);
      btx.fill();
    }
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.65)" : "rgba(186,204,224,0.35)";
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  } else if (kind === "asphalt") {
    ctx.fillStyle = "#2b2f36";
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#787878";
    btx.fillRect(0, 0, size, size);
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(28 + rand() * 52);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 1 + rand() * 1.5, 1 + rand() * 1.5);
      const bv = Math.floor(80 + rand() * 120);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, 1.5, 1.5);
    }
    // Subtle dark patches
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = "rgba(15,18,22,0.16)";
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 14 + rand() * 28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "concrete") {
    ctx.fillStyle = "#8a94a1";
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#909090";
    btx.fillRect(0, 0, size, size);
    // Subtle aggregate grain
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(118 + rand() * 44);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
      ctx.fillRect(x, y, 1.5, 1.5);
      const bv = Math.floor(115 + rand() * 45);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, 1.5, 1.5);
    }
    // Expansion joints (concrete slabs!)
    ctx.strokeStyle = "rgba(50,58,70,0.48)";
    ctx.lineWidth = 2;
    btx.strokeStyle = "#303030";
    btx.lineWidth = 2.5;
    for (let p = 0; p < size; p += 128) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
      btx.beginPath(); btx.moveTo(p, 0); btx.lineTo(p, size); btx.stroke();
      btx.beginPath(); btx.moveTo(0, p); btx.lineTo(size, p); btx.stroke();
    }
  } else if (kind === "gravel") {
    ctx.fillStyle = "#7a736a";
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#606060";
    btx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 2.6;
      const v = Math.floor(85 + rand() * 88);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      ctx.fillRect(x, y, r, r * 0.85);
      const bv = Math.floor(70 + rand() * 165);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, r, r * 0.85);
    }
  } else {
    // soil / sand / mud / rock
    const mapColor: Record<string, [number, number, number]> = {
      soil: [104, 78, 56],
      sand: [194, 178, 128],
      mud: [74, 55, 40],
      rock: [100, 112, 128],
    };
    const [cr, cg, cb] = mapColor[kind] || [110, 110, 110];
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = "#808080";
    btx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const d = Math.floor((rand() - 0.5) * 44);
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, cr + d))},${Math.max(0, Math.min(255, cg + d))},${Math.max(0, Math.min(255, cb + d))})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.floor(80 + rand() * 120);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, 2, 2);
    }
  }

  const set: ProceduralTextureSet = {
    map: finalizeTexture(cColor, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
  };
  cache.set(key, set);
  return set;
}
