import * as THREE from "three";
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

/**
 * Shared cel-shading material library. Every prop reuses these instances so the program and
 * texture counts stay low and nothing is allocated per frame.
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
  private allMats: THREE.Material[] = [
    this.outline,
  ];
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
  toon(color: number, opts?: { map?: THREE.Texture; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number; side?: THREE.Side }): THREE.MeshToonMaterial {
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

  /** Cached unlit material (glowing windows, lamps, neon). */
  basic(color: number, opts?: { map?: THREE.Texture; transparent?: boolean; opacity?: number; side?: THREE.Side; depthWrite?: boolean }): THREE.MeshBasicMaterial {
    const key = `${this.hex(color)}:${opts?.map ? opts.map.uuid : ""}:${opts?.transparent ? opts.opacity ?? 1 : ""}:${opts?.side ?? ""}:${opts?.depthWrite === false ? "nw" : ""}`;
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
    this.basicCache.set(key, mat);
    this.allMats.push(mat);
    return mat;
  }

  glowSprite(color: number, opacity: number, map: THREE.Texture = this.glowTex): THREE.SpriteMaterial {
    const key = `${this.hex(color)}:${opacity}:${map.uuid}`;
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

  dispose(): void {
    for (const m of this.allMats) m.dispose();
    for (const t of this.allTex) t.dispose();
    this.allMats = [];
    this.allTex = [];
    this.toonCache.clear();
    this.basicCache.clear();
    this.spriteCache.clear();
  }
}
