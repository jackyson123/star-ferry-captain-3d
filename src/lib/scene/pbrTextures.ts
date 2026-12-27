import * as THREE from "three";

/**
 * Procedural PBR texture sets (albedo + roughness + metalness + normal) painted on offscreen
 * canvases. Nothing is downloaded — every surface (painted steel hull, weathered pier timber,
 * concrete, rubber fenders, brass fittings, corrugated barge decks) gets a full material set.
 */

export type PbrKey =
  | "hullGreen"
  | "hullCream"
  | "deckSteel"
  | "weatheredWood"
  | "concrete"
  | "rubber"
  | "brass"
  | "cargoSteel"
  | "roofTile";

export interface PbrSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

interface PbrSpec {
  /** Base albedo (hex). Ignored for `tintedTone` sets where the map stays near-white. */
  base: string;
  seed: number;
  /** Panel seam spacing in px (0 = none). */
  panel: number;
  rivets: boolean;
  /** Vertical weathering streaks 0..1. */
  streaks: number;
  /** Brushed / wood grain direction. */
  grain: "h" | "v" | "none";
  /** Random speckle amount 0..1. */
  speckle: number;
  roughness: number;
  metalness: number;
  /** Normal map strength. */
  bump: number;
  /** When true the albedo is a neutral tone modulated by the material colour. */
  tintedTone?: boolean;
  /** Horizontal plank grooves (weathered wood). */
  planks?: boolean;
  /** Corrugated ribs (shipping containers / barge decks). */
  ribs?: boolean;
  /** Glazed tile rows (pier roof). */
  tiles?: boolean;
}

const SPECS: Record<PbrKey, PbrSpec> = {
  hullGreen: {
    base: "#1c6e46",
    seed: 11,
    panel: 64,
    rivets: true,
    streaks: 0.55,
    grain: "h",
    speckle: 0.25,
    roughness: 0.42,
    metalness: 0.42,
    bump: 1.1,
  },
  hullCream: {
    base: "#f1e8d0",
    seed: 23,
    panel: 64,
    rivets: true,
    streaks: 0.4,
    grain: "h",
    speckle: 0.18,
    roughness: 0.5,
    metalness: 0.2,
    bump: 0.9,
  },
  deckSteel: {
    base: "#8a98a6",
    seed: 37,
    panel: 48,
    rivets: true,
    streaks: 0.2,
    grain: "none",
    speckle: 0.5,
    roughness: 0.36,
    metalness: 0.82,
    bump: 1.0,
  },
  weatheredWood: {
    base: "#7a5632",
    seed: 53,
    panel: 0,
    rivets: false,
    streaks: 0.35,
    grain: "h",
    speckle: 0.3,
    roughness: 0.88,
    metalness: 0.02,
    bump: 1.35,
    planks: true,
  },
  concrete: {
    base: "#b9ad96",
    seed: 67,
    panel: 96,
    rivets: false,
    streaks: 0.4,
    grain: "none",
    speckle: 0.55,
    roughness: 0.92,
    metalness: 0.0,
    bump: 0.8,
  },
  rubber: {
    base: "#232830",
    seed: 71,
    panel: 0,
    rivets: false,
    streaks: 0.1,
    grain: "v",
    speckle: 0.3,
    roughness: 0.95,
    metalness: 0.0,
    bump: 1.2,
  },
  brass: {
    base: "#c9a24a",
    seed: 83,
    panel: 0,
    rivets: false,
    streaks: 0.25,
    grain: "h",
    speckle: 0.15,
    roughness: 0.26,
    metalness: 0.95,
    bump: 0.55,
  },
  cargoSteel: {
    base: "#d7d9dc",
    seed: 97,
    panel: 0,
    rivets: true,
    streaks: 0.4,
    grain: "none",
    speckle: 0.35,
    roughness: 0.44,
    metalness: 0.7,
    bump: 1.3,
    tintedTone: true,
    ribs: true,
  },
  roofTile: {
    base: "#1f8062",
    seed: 109,
    panel: 0,
    rivets: false,
    streaks: 0.2,
    grain: "none",
    speckle: 0.25,
    roughness: 0.34,
    metalness: 0.18,
    bump: 1.1,
    tiles: true,
  },
};

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 100000) / 100000;
}

/** Tileable value noise (period = size in cells). */
function vnoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = (i: number) => ((i % period) + period) % period;
  const a = hash2(w(xi), w(yi), seed);
  const b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed);
  const d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, period: number, seed: number, oct = 3): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = period;
  let fx = x;
  let fy = y;
  for (let i = 0; i < oct; i += 1) {
    sum += vnoise(fx, fy, p, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeTex(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function buildSet(spec: PbrSpec): PbrSet {
  const A = 256; // albedo
  const S = 128; // data maps
  const albedo = document.createElement("canvas");
  albedo.width = A;
  albedo.height = A;
  const actx = albedo.getContext("2d") as CanvasRenderingContext2D;
  const aimg = actx.createImageData(A, A);

  const rough = document.createElement("canvas");
  rough.width = S;
  rough.height = S;
  const rctx = rough.getContext("2d") as CanvasRenderingContext2D;
  const rimg = rctx.createImageData(S, S);

  const metal = document.createElement("canvas");
  metal.width = S;
  metal.height = S;
  const mctx = metal.getContext("2d") as CanvasRenderingContext2D;
  const mimg = mctx.createImageData(S, S);

  const height = new Float32Array(S * S);
  const [br, bg, bb] = spec.tintedTone ? [232, 232, 232] : hexToRgb(spec.base);
  const rnd = mulberry(spec.seed);

  // ---- albedo (256) ----
  for (let y = 0; y < A; y += 1) {
    for (let x = 0; x < A; x += 1) {
      const u = x / A;
      const v = y / A;
      const tone = 0.9 + (fbm(u * 6, v * 6, 6, spec.seed) - 0.5) * 0.34;
      let r = br * tone;
      let g = bg * tone;
      let b = bb * tone;

      if (spec.grain === "h") {
        const gr = fbm(u * 2, v * 26, 26, spec.seed + 5, 2) - 0.5;
        r += gr * 26;
        g += gr * 22;
        b += gr * 16;
      } else if (spec.grain === "v") {
        const gr = fbm(u * 24, v * 3, 24, spec.seed + 5, 2) - 0.5;
        r += gr * 18;
        g += gr * 18;
        b += gr * 18;
      }

      if (spec.panel > 0) {
        const px = (x % spec.panel) / spec.panel;
        const py = (y % spec.panel) / spec.panel;
        const seam = px < 0.022 || py < 0.022;
        if (seam) {
          r *= 0.66;
          g *= 0.66;
          b *= 0.66;
        } else if (spec.rivets) {
          // rivets dotted along the panel seams
          const rx = x % 12;
          const ry = y % 12;
          const nearSeam = px < 0.1 || py < 0.1;
          if (nearSeam && rx > 4 && rx < 8 && ry > 4 && ry < 8) {
            r = Math.min(255, r * 1.32 + 10);
            g = Math.min(255, g * 1.32 + 10);
            b = Math.min(255, b * 1.32 + 10);
          }
        }
      }

      if (spec.streaks > 0) {
        const drip = fbm(u * 18, v * 1.4, 18, spec.seed + 31, 2);
        const wake = Math.max(0, drip - 0.58) * spec.streaks;
        r *= 1 - wake * 0.55;
        g *= 1 - wake * 0.52;
        b *= 1 - wake * 0.42;
      }

      if (spec.speckle > 0) {
        const sp = rnd();
        if (sp > 1 - 0.05 * spec.speckle) {
          const d = (sp - 0.9) * 3.2 * spec.speckle;
          r *= 1 - d;
          g *= 1 - d;
          b *= 1 - d;
        }
      }

      if (spec.planks) {
        const row = Math.floor(v * 8);
        const inRow = (v * 8) % 1;
        const groove = inRow < 0.06 || inRow > 0.96;
        const toneShift = 0.88 + hash2(row, 3, spec.seed) * 0.24;
        r *= toneShift;
        g *= toneShift * 0.98;
        b *= toneShift * 0.95;
        if (groove) {
          r *= 0.42;
          g *= 0.42;
          b *= 0.42;
        }
      }

      if (spec.ribs) {
        const rib = Math.sin(u * Math.PI * 2 * 16);
        const shade = 0.86 + 0.14 * (rib * 0.5 + 0.5);
        r *= shade;
        g *= shade;
        b *= shade;
      }

      if (spec.tiles) {
        const rowH = 16;
        const row = Math.floor(y / rowH);
        const off = (row % 2) * 8;
        const tx = (x + off) % 16;
        const ty = y % rowH;
        const edge = tx < 1.5 || ty < 1.5;
        const shade = 0.9 + hash2(row, Math.floor((x + off) / 16), spec.seed) * 0.2;
        r *= shade;
        g *= shade;
        b *= shade;
        if (edge) {
          r *= 0.6;
          g *= 0.6;
          b *= 0.6;
        }
      }

      const i = (y * A + x) * 4;
      aimg.data[i] = Math.max(0, Math.min(255, r));
      aimg.data[i + 1] = Math.max(0, Math.min(255, g));
      aimg.data[i + 2] = Math.max(0, Math.min(255, b));
      aimg.data[i + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);

  // ---- data maps (128) ----
  const scale = A / S;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const u = x / S;
      const v = y / S;
      const n = fbm(u * 5, v * 5, 5, spec.seed + 77, 3);
      let h = 0.5 + (n - 0.5) * 0.5;
      let roughV = spec.roughness + (fbm(u * 9, v * 9, 9, spec.seed + 101, 2) - 0.5) * 0.26;
      let metalV = spec.metalness + (n - 0.5) * 0.14;

      const ax = x * scale;
      const ay = y * scale;
      if (spec.panel > 0) {
        const seam = ax % spec.panel < 1.6 || ay % spec.panel < 1.6;
        if (seam) {
          h -= 0.32;
          roughV += 0.25;
          metalV -= spec.metalness * 0.7;
        }
        if (spec.rivets) {
          const rx = ax % 12;
          const ry = ay % 12;
          if ((ax % spec.panel < 8 || ay % spec.panel < 8) && rx > 4 && rx < 8 && ry > 4 && ry < 8) {
            h += 0.26;
          }
        }
      }
      if (spec.planks) {
        const inRow = (v * 8) % 1;
        if (inRow < 0.06 || inRow > 0.96) {
          h -= 0.4;
          roughV += 0.1;
        } else {
          h += (fbm(u * 2, v * 30, 30, spec.seed + 13, 2) - 0.5) * 0.34;
        }
      }
      if (spec.ribs) {
        h += Math.sin(u * Math.PI * 2 * 16) * 0.24;
      }
      if (spec.tiles) {
        const rowH = 8;
        const ty = y % rowH;
        const row = Math.floor(y / rowH);
        const tx = (x + (row % 2) * 4) % 8;
        if (tx < 1 || ty < 1) {
          h -= 0.3;
          roughV += 0.2;
        } else {
          h += 0.12;
          roughV -= 0.12;
        }
      }
      if (spec.grain !== "none") {
        const gr = spec.grain === "h" ? fbm(u * 2, v * 28, 28, spec.seed + 5, 2) : fbm(u * 28, v * 2, 28, spec.seed + 5, 2);
        h += (gr - 0.5) * 0.3;
      }
      if (spec.streaks > 0) {
        const drip = fbm(u * 18, v * 1.4, 18, spec.seed + 31, 2);
        roughV += Math.max(0, drip - 0.58) * spec.streaks * 0.5;
      }

      height[y * S + x] = h;
      const ri = (y * S + x) * 4;
      const rv = Math.max(0, Math.min(255, roughV * 255));
      const mv = Math.max(0, Math.min(255, metalV * 255));
      rimg.data[ri] = rv;
      rimg.data[ri + 1] = rv;
      rimg.data[ri + 2] = rv;
      rimg.data[ri + 3] = 255;
      mimg.data[ri] = mv;
      mimg.data[ri + 1] = mv;
      mimg.data[ri + 2] = mv;
      mimg.data[ri + 3] = 255;
    }
  }
  rctx.putImageData(rimg, 0, 0);
  mctx.putImageData(mimg, 0, 0);

  // ---- normal map from the height field (Sobel) ----
  const nrm = document.createElement("canvas");
  nrm.width = S;
  nrm.height = S;
  const nctx = nrm.getContext("2d") as CanvasRenderingContext2D;
  const nimg = nctx.createImageData(S, S);
  const at = (x: number, y: number) => height[(((y % S) + S) % S) * S + (((x % S) + S) % S)];
  const strength = spec.bump * 5.5;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * strength;
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * S + x) * 4;
      nimg.data[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      nimg.data[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      nimg.data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      nimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);

  return {
    map: makeTex(albedo, true),
    roughnessMap: makeTex(rough, false),
    metalnessMap: makeTex(metal, false),
    normalMap: makeTex(nrm, false),
  };
}

const sets = new Map<PbrKey, PbrSet>();

export function pbrSet(key: PbrKey): PbrSet {
  const hit = sets.get(key);
  if (hit) return hit;
  const made = buildSet(SPECS[key]);
  sets.set(key, made);
  return made;
}

export function disposePbrSets(): void {
  for (const s of sets.values()) {
    s.map.dispose();
    s.roughnessMap.dispose();
    s.metalnessMap.dispose();
    s.normalMap.dispose();
  }
  sets.clear();
}
