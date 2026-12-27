import * as THREE from "three";
import { pbrSet, type PbrKey, type PbrSet } from "@/lib/scene/pbrTextures";
import {
  berthZoneTexture,
  blobShadowTexture,
  clockFaceTexture,
  ferryNameTexture,
  foamTexture,
  glowTexture,
  skylineTexture,
  skyTexture,
  smokeTexture,
  starTexture,
  toonGradientMap,
  windowStripTexture,
} from "@/lib/scene/textures";

export interface PbrMatOptions {
  repeat?: [number, number];
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  /** Extra clearcoat (MeshPhysicalMaterial) for brass / varnished brightwork. */
  clearcoat?: number;
  envMapIntensity?: number;
}

/**
 * Shared material library. Toon materials keep the cel-shaded harbour look, PBR materials
 * (MeshStandardMaterial / MeshPhysicalMaterial with procedural map + roughness + metalness +
 * normal maps) dress the painted steel hull, pier timber, concrete, rubber, brass and barge decks.
 * Everything is cached so draw-call state changes and texture counts stay low.
 */
export class Mats {
  readonly gradient = toonGradientMap(3);

  readonly outline = new THREE.MeshBasicMaterial({ color: 0x0d1626, side: THREE.BackSide });

  readonly skyDusk = skyTexture(false);
  readonly skyNight = skyTexture(true);
  readonly skylineDusk = skylineTexture(false);
  readonly skylineNight = skylineTexture(true);
  readonly glowTex = glowTexture();
  readonly starTex = starTexture();
  readonly foamTex = foamTexture();
  readonly smokeTex = smokeTexture();
  readonly blobTex = blobShadowTexture();
  readonly zoneTex = berthZoneTexture();
  readonly clockTex = clockFaceTexture();
  readonly windowLowerTex = windowStripTexture("lower");
  readonly windowUpperTex = windowStripTexture("upper");
  readonly ferryNameTex = ferryNameTexture();

  private toonCache = new Map<string, THREE.MeshToonMaterial>();
  private basicCache = new Map<string, THREE.MeshBasicMaterial>();
  private spriteCache = new Map<string, THREE.SpriteMaterial>();
  private pbrCache = new Map<string, THREE.MeshStandardMaterial>();
  private pbrClones: THREE.Texture[] = [];
  private allMats: THREE.Material[] = [this.outline];
  private allTex: THREE.Texture[] = [
    this.gradient,
    this.skyDusk,
    this.skyNight,
    this.skylineDusk,
    this.skylineNight,
    this.glowTex,
    this.starTex,
    this.foamTex,
    this.smokeTex,
    this.blobTex,
    this.zoneTex,
    this.clockTex,
    this.windowLowerTex,
    this.windowUpperTex,
    this.ferryNameTex,
  ];

  private hex(c: number): string {
    return c.toString(16).padStart(6, "0");
  }

  /** Cached cel-shaded material. */
  toon(
    color: number,
    opts?: {
      map?: THREE.Texture;
      emissive?: number;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
      side?: THREE.Side;
    },
  ): THREE.MeshToonMaterial {
    const key = `${this.hex(color)}:${opts?.map ? opts.map.uuid : ""}:${opts?.emissive ?? ""}:${opts?.emissiveIntensity ?? ""}:${opts?.transparent ? opts.opacity ?? 1 : ""}:${opts?.side ?? ""}`;
    const hit = this.toonCache.get(key);
    if (hit) return hit;
    const mat = new THREE.MeshToonMaterial({
      color,
      gradientMap: this.gradient,
      map: opts?.map ?? null,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 1,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      side: opts?.side ?? THREE.FrontSide,
    });
    this.toonCache.set(key, mat);
    this.allMats.push(mat);
    return mat;
  }

  /**
   * Cached unlit material (glowing windows, lamps, neon). `hdr` lifts the linear colour above 1
   * so the emissive bloom pass picks it up (e.g. 1.8 = cabin windows, 3 = neon signs).
   */
  basic(
    color: number,
    opts?: { map?: THREE.Texture; transparent?: boolean; opacity?: number; side?: THREE.Side; depthWrite?: boolean; hdr?: number },
  ): THREE.MeshBasicMaterial {
    const hdr = opts?.hdr ?? 1;
    const key = `${this.hex(color)}:${opts?.map ? opts.map.uuid : ""}:${opts?.transparent ? opts.opacity ?? 1 : ""}:${opts?.side ?? ""}:${opts?.depthWrite === false ? "nw" : ""}:${hdr}`;
    const hit = this.basicCache.get(key);
    if (hit) return hit;
    const mat = new THREE.MeshBasicMaterial({
      color,
      map: opts?.map ?? null,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      side: opts?.side ?? THREE.FrontSide,
      depthWrite: opts?.depthWrite ?? true,
      toneMapped: false,
    });
    if (hdr !== 1) mat.color.multiplyScalar(hdr);
    this.basicCache.set(key, mat);
    this.allMats.push(mat);
    return mat;
  }

  glowSprite(color: number, opacity: number, map: THREE.Texture = this.glowTex, hdr = 1): THREE.SpriteMaterial {
    const key = `${this.hex(color)}:${opacity}:${map.uuid}:${hdr}`;
    const hit = this.spriteCache.get(key);
    if (hit) return hit;
    const mat = new THREE.SpriteMaterial({
      map,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    if (hdr !== 1) mat.color.multiplyScalar(hdr);
    this.spriteCache.set(key, mat);
    this.allMats.push(mat);
    return mat;
  }

  blobSpriteMaterial(opacity: number): THREE.SpriteMaterial {
    const key = `blob:${opacity}`;
    const hit = this.spriteCache.get(key);
    if (hit) return hit;
    const mat = new THREE.SpriteMaterial({
      map: this.blobTex,
      color: 0x05101c,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });
    this.spriteCache.set(key, mat);
    this.allMats.push(mat);
    return mat;
  }

  /** Clone a PBR texture set with a different repeat (tracked so it is disposed with the Mats). */
  private pbrTextures(key: PbrKey, repeat?: [number, number]): PbrSet {
    const set = pbrSet(key);
    if (!repeat || (repeat[0] === 1 && repeat[1] === 1)) return set;
    const out = {} as PbrSet;
    for (const field of ["map", "roughnessMap", "metalnessMap", "normalMap"] as const) {
      const t = set[field].clone();
      t.repeat.set(repeat[0], repeat[1]);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.needsUpdate = true;
      this.pbrClones.push(t);
      out[field] = t;
    }
    return out;
  }

  /** Cached PBR material: procedural map + roughnessMap + metalnessMap + normalMap. */
  pbr(key: PbrKey, color: number, opts: PbrMatOptions = {}): THREE.MeshStandardMaterial {
    const rep = opts.repeat ?? [1, 1];
    const ck = `${key}:${this.hex(color)}:${rep[0]}x${rep[1]}:${opts.emissive ?? ""}:${opts.emissiveIntensity ?? ""}:${opts.roughness ?? ""}:${opts.metalness ?? ""}:${opts.normalScale ?? ""}:${opts.side ?? ""}:${opts.transparent ? opts.opacity ?? 1 : ""}:${opts.clearcoat ?? 0}:${opts.envMapIntensity ?? ""}`;
    const hit = this.pbrCache.get(ck);
    if (hit) return hit;
    const tex = this.pbrTextures(key, opts.repeat);
    const ns = opts.normalScale ?? 1;
    const common = {
      color,
      map: tex.map,
      roughnessMap: tex.roughnessMap,
      metalnessMap: tex.metalnessMap,
      normalMap: tex.normalMap,
      normalScale: new THREE.Vector2(ns, ns),
      roughness: opts.roughness ?? 1,
      metalness: opts.metalness ?? 1,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      envMapIntensity: opts.envMapIntensity ?? 0.42,
    };
    const mat: THREE.MeshStandardMaterial =
      opts.clearcoat && opts.clearcoat > 0
        ? new THREE.MeshPhysicalMaterial({ ...common, clearcoat: opts.clearcoat, clearcoatRoughness: 0.22 })
        : new THREE.MeshStandardMaterial(common);
    this.pbrCache.set(ck, mat);
    this.allMats.push(mat);
    return mat;
  }

  dispose(): void {
    for (const m of this.allMats) m.dispose();
    for (const t of this.allTex) t.dispose();
    for (const t of this.pbrClones) t.dispose();
    this.pbrClones = [];
    this.allMats = [];
    this.allTex = [];
    this.toonCache.clear();
    this.basicCache.clear();
    this.spriteCache.clear();
    this.pbrCache.clear();
  }
}
