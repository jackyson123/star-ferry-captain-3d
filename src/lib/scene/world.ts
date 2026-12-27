import * as THREE from "three";
import { BERTH_X, HORN_TIME, PIER_FRONT_Z } from "@/lib/game/constants";
import type { GameSim } from "@/lib/game/simulation";
import type { ApproachStatus, RouteDef, RouteId } from "@/lib/game/types";
import { buildFerry, type FerryRig } from "@/lib/scene/ferry";
import {
  buildBackdrop,
  buildBarge,
  buildBuoy,
  buildWater,
  type BackdropRig,
  type BargeRig,
  type BuoyRig,
  type WaterRig,
} from "@/lib/scene/harbour";
import { Mats } from "@/lib/scene/materials";
import { buildPier, type PierRig } from "@/lib/scene/pier";

export interface WorldDiagnostics {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  dpr: number;
  width: number;
  height: number;
  contextLost: boolean;
  restores: number;
  camera: { x: number; y: number; z: number; fov: number };
}

export interface WorldPoolStats {
  foamActive: number;
  smokeActive: number;
  sceneChildren: number;
  barges: number;
  buoys: number;
  ferryVisible: boolean;
}

export interface WorldOptions {
  quality?: "low" | "high";
}

/* ------------------------------------------------------------------ point particle pool */

const FOAM_CAP = 300;
const SMOKE_CAP = 40;

class PointPool {
  readonly points: THREE.Points;
  private readonly pos = new Float32Array(FOAM_CAP * 3);
  private readonly col = new Float32Array(FOAM_CAP * 3);
  private readonly size = new Float32Array(FOAM_CAP);
  private readonly alpha = new Float32Array(FOAM_CAP);
  private readonly data = Array.from({ length: FOAM_CAP }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    baseSize: 1,
    grow: 1,
    alpha0: 1,
    drag: 0,
  }));
  private cursor = 0;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.ShaderMaterial;

  constructor(map: THREE.Texture, additive: boolean, cap: number) {
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos.subarray(0, cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.col.subarray(0, cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size.subarray(0, cap), 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha.subarray(0, cap), 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uScale: { value: 1200 } },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 aColor;
        uniform float uScale;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vAlpha = aAlpha;
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          float a = t.a * vAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor * t.rgb, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 18;
    this.cap = cap;
  }

  private readonly cap: number;

  setScale(s: number): void {
    this.mat.uniforms.uScale.value = s;
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    baseSize: number,
    grow: number,
    r: number,
    g: number,
    b: number,
    alpha0: number,
    drag = 0,
  ): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    const p = this.data[i];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.baseSize = baseSize;
    p.grow = grow;
    p.alpha0 = alpha0;
    p.drag = drag;
    this.col[i * 3] = r;
    this.col[i * 3 + 1] = g;
    this.col[i * 3 + 2] = b;
  }

  update(dt: number): void {
    for (let i = 0; i < this.cap; i += 1) {
      const p = this.data[i];
      if (!p.active) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      if (p.drag > 0) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vz *= d;
        p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = p.life / p.maxLife;
      this.pos[i * 3] = p.x;
      this.pos[i * 3 + 1] = p.y;
      this.pos[i * 3 + 2] = p.z;
      this.alpha[i] = p.alpha0 * Math.pow(k, 1.25) * Math.min(1, (1 - k) * 8 + 0.25);
      this.size[i] = p.baseSize * (1 + (1 - k) * p.grow);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.cap; i += 1) if (this.data[i].active) n += 1;
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.cap; i += 1) {
      this.data[i].active = false;
      this.alpha[i] = 0;
      this.size[i] = 0;
    }
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/* ------------------------------------------------------------------ colour helpers */

const DUSK_WATER = {
  deep: new THREE.Color(0x0b4f6c),
  mid: new THREE.Color(0x14808f),
  shallow: new THREE.Color(0x37b8a8),
  horizon: new THREE.Color(0xffb877),
};
const NIGHT_WATER = {
  deep: new THREE.Color(0x061634),
  mid: new THREE.Color(0x0d2c5c),
  shallow: new THREE.Color(0x1d5488),
  horizon: new THREE.Color(0x8a3f86),
};

const ZONE_COLORS: Record<ApproachStatus, number> = {
  far: 0xffcf4a,
  ok: 0x46ff8e,
  fast: 0xff7a3a,
  angle: 0xffa63a,
  offset: 0xff5a4a,
};

export class GameWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly mats: Mats;

  private canvas: HTMLCanvasElement;
  private quality: "low" | "high";
  private width = 0;
  private height = 0;
  private contextLost = false;
  private restores = 0;
  private disposed = false;

  private water: WaterRig;
  private backdrop: BackdropRig;
  private ferry: FerryRig;
  private pier: PierRig;

  private buoyRigs: BuoyRig[] = [];
  private bargeRigs: BargeRig[] = [];
  private buoyRoot = new THREE.Group();
  private bargeRoot = new THREE.Group();
  private currentRoute: RouteId | null = null;

  private foam: PointPool;
  private smoke: PointPool;
  private hornRing: THREE.Mesh;
  private hornRingMat: THREE.MeshBasicMaterial;
  private hornRingGeo: THREE.RingGeometry;
  private ferryShadow: THREE.Mesh;
  private ferryShadowMat: THREE.MeshBasicMaterial;

  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private fill!: THREE.DirectionalLight;
  private pierLight!: THREE.PointLight;
  private boomLight!: THREE.PointLight;

  private fog!: THREE.Fog;
  private nightMix = 0;
  private camShake = 0;
  /** Follow-camera rig: sits camBack behind and camY above the ferry, looking camAhead ahead of it. */
  private camBack = 19;
  private camAhead = 6;
  private camY = 8.6;
  private camLookY = 0.9;
  private camX = 0;
  private camZ = 0;
  private camInit = false;
  private camPos = new THREE.Vector3(0, 9, 26);
  private camLook = new THREE.Vector3(0, 0.9, 0);
  private wakeAcc = 0;
  private sprayAcc = 0;
  private smokeAcc = 0;

  private _v = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, opts: WorldOptions = {}) {
    this.canvas = canvas;
    this.quality = opts.quality ?? "high";

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality === "high",
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = false;
    this.renderer.info.autoReset = false;
    this.renderer.setClearColor(0x1a2350, 1);

    this.fog = new THREE.Fog(0xd9908a, 60, 150);
    this.scene.fog = this.fog;
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 400);

    this.mats = new Mats();

    this.buildLights();

    this.water = buildWater();
    this.scene.add(this.water.mesh);

    this.backdrop = buildBackdrop(this.mats);
    this.scene.add(this.backdrop.group);

    this.pier = buildPier(this.mats);
    this.scene.add(this.pier.group);

    this.ferry = buildFerry(this.mats);
    this.scene.add(this.ferry.group);

    this.ferryShadowMat = new THREE.MeshBasicMaterial({
      map: this.mats.blobTex,
      color: 0x041220,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
    });
    this.ferryShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.2), this.ferryShadowMat);
    this.ferryShadow.rotation.x = -Math.PI / 2;
    this.ferryShadow.position.y = 0.025;
    this.ferryShadow.renderOrder = 2;
    this.scene.add(this.ferryShadow);

    this.scene.add(this.buoyRoot);
    this.scene.add(this.bargeRoot);

    // horn ripple ring on the water
    this.hornRingGeo = new THREE.RingGeometry(0.86, 1.0, 44);
    this.hornRingMat = new THREE.MeshBasicMaterial({
      color: 0xfff2c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.hornRing = new THREE.Mesh(this.hornRingGeo, this.hornRingMat);
    this.hornRing.rotation.x = -Math.PI / 2;
    this.hornRing.position.y = 0.06;
    this.hornRing.renderOrder = 6;
    this.hornRing.visible = false;
    this.scene.add(this.hornRing);

    this.foam = new PointPool(this.mats.foamTex, false, FOAM_CAP);
    this.smoke = new PointPool(this.mats.smokeTex, false, SMOKE_CAP);
    this.scene.add(this.foam.points, this.smoke.points);

    this.width = 0;
    this.height = 0;
    this.resize(Math.max(1, canvas.clientWidth || 1), Math.max(1, canvas.clientHeight || 1));

    canvas.addEventListener("webglcontextlost", this.onContextLost, false);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored, false);
  }

  /* ------------------------------------------------------------------ lights */

  private buildLights(): void {
    this.hemi = new THREE.HemisphereLight(0xc4d4ff, 0x3c4a66, 0.95);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd9a8, 1.55);
    this.sun.position.set(-16, 13, 8);
    this.scene.add(this.sun);
    this.fill = new THREE.DirectionalLight(0x9fc4ff, 0.5);
    this.fill.position.set(14, 10, -10);
    this.scene.add(this.fill);
    this.pierLight = new THREE.PointLight(0xffb060, 34, 30, 1.7);
    this.pierLight.position.set(0, 4.4, -13);
    this.scene.add(this.pierLight);
    this.boomLight = new THREE.PointLight(0xffd08a, 0, 16, 1.8);
    this.boomLight.position.set(0, 3, 0);
    this.scene.add(this.boomLight);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.restores += 1;
    this.mats.glowTex.needsUpdate = true;
    this.mats.starTex.needsUpdate = true;
    this.mats.smokeTex.needsUpdate = true;
    this.mats.foamTex.needsUpdate = true;
    this.mats.blobTex.needsUpdate = true;
    this.mats.skyDusk.needsUpdate = true;
    this.mats.skyNight.needsUpdate = true;
    this.mats.skylineDusk.needsUpdate = true;
    this.mats.skylineNight.needsUpdate = true;
  };

  /* ------------------------------------------------------------------ route scenery (barges & buoys) */

  private clearRouteScenery(): void {
    for (const b of this.bargeRigs) {
      this.bargeRoot.remove(b.group);
      for (const g of b.geometries) g.dispose();
    }
    this.bargeRigs = [];
    for (const b of this.buoyRigs) {
      this.buoyRoot.remove(b.group);
      for (const g of b.geometries) g.dispose();
    }
    this.buoyRigs = [];
  }

  private setRoute(route: RouteDef): void {
    if (this.currentRoute === route.id) return;
    this.currentRoute = route.id;
    this.clearRouteScenery();
    for (const def of route.buoys) {
      const rig = buildBuoy(this.mats, def.color);
      rig.group.position.set(def.x, 0, def.z);
      this.buoyRoot.add(rig.group);
      this.buoyRigs.push(rig);
    }
    for (const def of route.barges) {
      const rig = buildBarge(this.mats, def.len, def.wid, def.paint);
      rig.group.position.set(def.startX, 0, def.z);
      rig.group.rotation.y = def.dir > 0 ? 0 : Math.PI;
      this.bargeRoot.add(rig.group);
      this.bargeRigs.push(rig);
    }
  }

  /* ------------------------------------------------------------------ public API */

  resize(w: number, h: number): void {
    const width = Math.max(1, Math.round(w));
    const height = Math.max(1, Math.round(h));
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const dpr = this.quality === "high" ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.frameCamera(aspect);
    this.camera.updateProjectionMatrix();
    // particle sizes are specified in world units → convert through the projection scale
    const scale = (height * dpr * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.foam.setScale(scale);
    this.smoke.setScale(scale);
  }

  /**
   * Follow-camera framing per aspect ratio. The pitch is chosen so the top edge of the view
   * still clears the horizon (vfov/2 - pitch ≈ 6.5°) — that is what keeps the painted
   * skyline in the top band of the screen while the ferry stays large in the lower third.
   */
  private frameCamera(aspect: number): void {
    const narrow = aspect < 0.8;
    const mid = aspect < 1.15;
    const vfovDeg = narrow ? 58 : 46;
    this.camera.fov = vfovDeg;
    const pitchDeg = vfovDeg / 2 - 6.5;
    const pitch = (pitchDeg * Math.PI) / 180;
    if (narrow) {
      this.camBack = 30;
      this.camAhead = 9;
    } else if (mid) {
      this.camBack = 23;
      this.camAhead = 7;
    } else {
      this.camBack = 17.5;
      this.camAhead = 5.5;
    }
    this.camLookY = 0.9;
    this.camY = this.camLookY + (this.camBack + this.camAhead) * Math.tan(pitch);
    this.camInit = false;
  }

  /** Jump the follow camera straight to the ferry (after a start / retry / teleport). */
  snapCamera(x: number, z: number): void {
    this.camX = x;
    this.camZ = z;
    this.camInit = true;
  }

  shake(amount: number): void {
    this.camShake = Math.max(this.camShake, amount);
  }

  resetEffects(): void {
    this.foam.clear();
    this.smoke.clear();
    this.camShake = 0;
  }

  /** Foam splash / sparkle burst for a game event. */
  burst(kind: "dock" | "bump" | "crash" | "horn" | "start", x: number, z: number): void {
    const F = this.foam;
    if (kind === "dock") {
      for (let i = 0; i < 46; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.5 + Math.random() * 1.6;
        const green = Math.random() < 0.45;
        F.spawn(
          x + Math.cos(a) * 0.5,
          0.08 + Math.random() * 0.25,
          z - 1.6 + Math.sin(a) * 0.5,
          Math.cos(a) * sp,
          0.4 + Math.random() * 0.9,
          Math.sin(a) * sp,
          0.9 + Math.random() * 0.6,
          0.55 + Math.random() * 0.4,
          1.4,
          green ? 0.55 : 1.0,
          green ? 1.0 : 0.95,
          green ? 0.65 : 0.85,
          0.85,
          1.2,
        );
      }
      return;
    }
    if (kind === "bump" || kind === "crash") {
      const n = kind === "crash" ? 54 : 22;
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.8 + Math.random() * (kind === "crash" ? 2.4 : 1.3);
        F.spawn(
          x + Math.cos(a) * 0.4,
          0.1 + Math.random() * 0.4,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * sp,
          0.6 + Math.random() * 1.2,
          Math.sin(a) * sp,
          0.7 + Math.random() * 0.5,
          0.5 + Math.random() * 0.5,
          1.3,
          0.95,
          0.97,
          1.0,
          0.8,
          1.4,
        );
      }
      return;
    }
    if (kind === "start") {
      for (let i = 0; i < 24; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random() * 1.1;
        F.spawn(x + Math.cos(a) * 0.8, 0.06, z + Math.sin(a) * 0.8, Math.cos(a) * sp, 0.25 + Math.random() * 0.4, Math.sin(a) * sp, 0.8 + Math.random() * 0.4, 0.4, 1.2, 0.95, 0.98, 1.0, 0.6, 1.5);
      }
    }
  }

  /* ------------------------------------------------------------------ frame sync */

  sync(sim: GameSim, dtRaw: number, elapsed: number, render = true): void {
    if (this.disposed || this.contextLost) return;
    const dt = Math.max(0, Math.min(0.05, dtRaw));
    const t = elapsed;
    const route = sim.route;
    this.setRoute(route);

    /* --- night blend --- */
    const nightGoal = route.night ? 1 : 0;
    const blend = 1 - Math.exp(-dt / 0.9);
    if (dt > 0) this.nightMix += (nightGoal - this.nightMix) * blend;
    const nm = this.nightMix;
    this.applyNight(nm, t);

    /* --- ferry transform --- */
    const boat = sim.boat;
    const speedFactor = Math.min(1, Math.abs(boat.speed) / 2);
    this.ferry.group.position.set(boat.x, 0, boat.z);
    this.ferry.group.rotation.y = boat.heading;
    const bobY = Math.sin(t * 1.25) * 0.045 + Math.sin(t * 2.1 + 1) * 0.015 + speedFactor * 0.03;
    this.ferry.tilt.position.y = bobY;
    this.ferry.tilt.rotation.z = Math.sin(t * 0.9) * 0.028 + THREE.MathUtils.clamp(boat.rudder * speedFactor * 0.13, -0.14, 0.14);
    this.ferry.tilt.rotation.x = Math.sin(t * 0.72 + 0.8) * 0.02 - speedFactor * 0.022 + (sim.phase === "docked" ? -0.012 : 0);

    this.ferryShadow.position.set(boat.x, 0.028, boat.z);
    this.ferryShadow.rotation.z = -boat.heading;
    this.ferryShadowMat.opacity = 0.5;
    this.ferryShadow.scale.set(1, 1, 1);

    // nav lights pulse softly
    for (let i = 0; i < this.ferry.navSprites.length; i += 1) {
      const s = this.ferry.navSprites[i];
      const pulse = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7);
      s.scale.setScalar((i < 2 ? 0.5 : 0.55) * (0.85 + nm * 0.25) * pulse);
    }
    const spill = 0.22 + nm * 0.3;
    for (const g of this.ferry.lampGlow) g.scale.set(1.9, 1.15, 1);
    void spill;

    /* --- barges --- */
    for (let i = 0; i < this.bargeRigs.length; i += 1) {
      const rig = this.bargeRigs[i];
      const st = sim.barges[i];
      if (!st) {
        rig.group.visible = false;
        continue;
      }
      rig.group.visible = true;
      const bob = Math.sin(t * 1.1 + i * 2.1) * 0.03;
      rig.group.position.set(st.x, bob, st.z + Math.sin(t * 0.8 + i) * 0.04);
      rig.group.rotation.set(Math.sin(t * 0.7 + i) * 0.012, st.dir > 0 ? 0 : Math.PI, Math.sin(t * 1.0 + i * 1.3) * 0.018);
    }

    /* --- buoys --- */
    for (let i = 0; i < this.buoyRigs.length; i += 1) {
      const rig = this.buoyRigs[i];
      const def = route.buoys[i];
      if (!def) continue;
      const bob = Math.sin(t * 1.6 + i * 1.9) * 0.05;
      rig.group.position.set(def.x, bob, def.z);
      rig.group.rotation.z = Math.sin(t * 1.3 + i) * 0.09;
      rig.group.rotation.x = Math.cos(t * 1.1 + i * 0.7) * 0.07;
      const blink = 0.65 + 0.35 * Math.sin(t * 2.6 + i * 1.4);
      rig.glow.scale.setScalar(0.75 + blink * 0.35 + nm * 0.25);
    }

    /* --- berth zone colour --- */
    const status = sim.approachStatus();
    const zoneCol = new THREE.Color(ZONE_COLORS[status]);
    this.pier.zoneMat.color.copy(zoneCol);
    this.pier.zoneGlowMat.color.copy(zoneCol);
    const pulse = 0.5 + 0.5 * Math.sin(t * (status === "ok" ? 6.5 : 3));
    this.pier.zoneMat.opacity = status === "ok" ? 0.72 + pulse * 0.28 : 0.62 + pulse * 0.22;
    this.pier.zoneGlowMat.opacity = (status === "ok" ? 0.3 + pulse * 0.22 : 0.14 + pulse * 0.08) * (1 + nm * 0.3);

    /* --- horn ripple --- */
    if (sim.horn > 0 && (sim.phase === "playing" || sim.phase === "paused")) {
      const prog = 1 - sim.horn / HORN_TIME;
      this.hornRing.visible = true;
      this._v.set(boat.x + Math.sin(boat.heading) * 2.1, 0.06, boat.z + Math.cos(boat.heading) * 2.1);
      this.hornRing.position.x = this._v.x;
      this.hornRing.position.z = this._v.z;
      const sc = 0.5 + prog * 4.2;
      this.hornRing.scale.setScalar(sc);
      this.hornRingMat.opacity = Math.max(0, (1 - prog) * 0.55);
    } else {
      this.hornRing.visible = false;
    }

    /* --- wake, bow spray, funnel puffs --- */
    if (dt > 0) this.emitWake(sim, dt, t);
    this.foam.update(dt);
    this.smoke.update(dt);

    /* --- camera: smooth follow rig (snaps when the ferry teleports) --- */
    if (!this.camInit || Math.hypot(boat.x - this.camX, boat.z - this.camZ) > 6) {
      this.camX = boat.x;
      this.camZ = boat.z;
      this.camInit = true;
    } else {
      const followK = 1 - Math.exp(-dt * 4.2);
      this.camX += (boat.x - this.camX) * followK;
      this.camZ += (boat.z - this.camZ) * followK;
    }
    this.camShake = Math.max(0, this.camShake - dt * 2.4);
    const sh = this.camShake * this.camShake;
    this.camPos.set(
      this.camX * 0.92 + (Math.random() - 0.5) * sh * 1.6,
      this.camY + (Math.random() - 0.5) * sh * 1.2,
      this.camZ + this.camBack,
    );
    this.camLook.set(this.camX * 0.8, this.camLookY, this.camZ - this.camAhead);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (render) this.render();
  }

  private applyNight(nm: number, t: number): void {
    const lerp = (a: number, b: number) => a + (b - a) * nm;
    this.hemi.intensity = lerp(0.95, 0.62);
    this.hemi.color.setRGB(lerp(0.77, 0.3), lerp(0.83, 0.36), lerp(1.0, 0.8));
    this.hemi.groundColor.setRGB(lerp(0.24, 0.08), lerp(0.29, 0.09), lerp(0.4, 0.22));
    this.sun.intensity = lerp(1.55, 0.42);
    this.sun.color.setRGB(lerp(1.0, 0.55), lerp(0.85, 0.65), lerp(0.66, 1.0));
    this.sun.position.set(lerp(-16, 12), 13, lerp(8, -8));
    this.fill.intensity = lerp(0.5, 0.55);
    this.fill.color.setRGB(lerp(0.62, 0.42), lerp(0.77, 0.6), lerp(1.0, 1.0));
    this.pierLight.intensity = lerp(34, 78);
    this.pierLight.color.setRGB(1.0, lerp(0.69, 0.78), lerp(0.38, 0.52));
    this.renderer.toneMappingExposure = lerp(1.06, 1.02);

    // water palette
    const w = this.water.uniforms;
    w.uTime.value = t;
    w.uNight.value = nm;
    w.uDeep.value.copy(DUSK_WATER.deep).lerp(NIGHT_WATER.deep, nm);
    w.uMid.value.copy(DUSK_WATER.mid).lerp(NIGHT_WATER.mid, nm);
    w.uShallow.value.copy(DUSK_WATER.shallow).lerp(NIGHT_WATER.shallow, nm);
    w.uHorizon.value.copy(DUSK_WATER.horizon).lerp(NIGHT_WATER.horizon, nm);

    // sky & skyline cross-fade
    this.backdrop.skyNightMat.opacity = nm;
    this.backdrop.skyDuskMat.opacity = 1 - nm;
    this.backdrop.skylineNightMat.opacity = nm;
    this.backdrop.skylineDuskMat.opacity = 1 - nm;
    this.backdrop.skylineDuskMat.color.setScalar(1 - nm * 0.25);
    this.fog.color.setRGB(lerp(0.85, 0.12), lerp(0.56, 0.1), lerp(0.54, 0.28));

    // pier lamps brighten at night
    for (const s of this.pier.lampSprites) s.scale.setScalar(1.4 + nm * 0.9 + Math.sin(t * 2.4) * 0.06);
  }

  private emitWake(sim: GameSim, dt: number, t: number): void {
    const boat = sim.boat;
    const sp = Math.abs(boat.speed);
    const fx = Math.sin(boat.heading);
    const fz = Math.cos(boat.heading);
    const rx = Math.cos(boat.heading); // starboard
    const rz = -Math.sin(boat.heading);
    const F = this.foam;

    if (sp > 0.07 && (sim.phase === "playing" || sim.phase === "docked" || sim.phase === "title")) {
      this.wakeAcc += dt * (14 + sp * 20);
      while (this.wakeAcc >= 1) {
        this.wakeAcc -= 1;
        for (const side of [-1, 1]) {
          const ox = boat.x - fx * (2.0 + Math.random() * 0.3) + rx * side * (0.34 + Math.random() * 0.1);
          const oz = boat.z - fz * (2.0 + Math.random() * 0.3) + rz * side * (0.34 + Math.random() * 0.1);
          F.spawn(
            ox + (Math.random() - 0.5) * 0.2,
            0.045,
            oz + (Math.random() - 0.5) * 0.2,
            -fx * (0.1 + sp * 0.1) + rx * side * (0.18 + Math.random() * 0.22),
            0,
            -fz * (0.1 + sp * 0.1) + rz * side * (0.18 + Math.random() * 0.22),
            1.5 + Math.random() * 0.9,
            0.34 + sp * 0.13,
            1.9,
            0.93,
            0.97,
            1.0,
            0.42 + Math.min(0.3, sp * 0.14),
            0.6,
          );
        }
      }
      // churned white water right behind the stern
      if (sp > 0.35) {
        this.sprayAcc += dt * (6 + sp * 8);
        while (this.sprayAcc >= 1) {
          this.sprayAcc -= 1;
          F.spawn(
            boat.x - fx * (2.15 + Math.random() * 0.2) + rx * (Math.random() - 0.5) * 0.9,
            0.05,
            boat.z - fz * (2.15 + Math.random() * 0.2) + rz * (Math.random() - 0.5) * 0.9,
            -fx * 0.08 + (Math.random() - 0.5) * 0.2,
            0,
            -fz * 0.08 + (Math.random() - 0.5) * 0.2,
            1.0 + Math.random() * 0.6,
            0.42 + sp * 0.1,
            1.6,
            1.0,
            1.0,
            1.0,
            0.6,
            0.8,
          );
        }
      }
      // bow wave crests at speed
      if (sp > 0.9) {
        const n = dt > 0 ? 1 : 0;
        for (let k = 0; k < n; k += 1) {
          const side = Math.random() < 0.5 ? -1 : 1;
          F.spawn(
            boat.x + fx * 1.75 + rx * side * 0.5,
            0.05,
            boat.z + fz * 1.75 + rz * side * 0.5,
            rx * side * (0.4 + sp * 0.25) + fx * 0.2,
            0,
            rz * side * (0.4 + sp * 0.25) + fz * 0.2,
            0.9 + Math.random() * 0.5,
            0.36 + sp * 0.08,
            1.8,
            0.95,
            0.98,
            1.0,
            0.5,
            1.4,
          );
        }
      }
    }

    // thin puff from the smokestack
    this.smokeAcc += dt;
    if (this.smokeAcc > 0.28) {
      this.smokeAcc = 0;
      const local = this.ferry.funnelTop;
      const wx = boat.x + local.x * Math.cos(boat.heading) + local.z * Math.sin(boat.heading);
      const wz = boat.z - local.x * Math.sin(boat.heading) + local.z * Math.cos(boat.heading);
      const wind = sim.route.wind;
      this.smoke.spawn(
        wx,
        2.2 + local.y + Math.sin(t * 2) * 0.05,
        wz,
        wind.x * 0.45 + (Math.random() - 0.5) * 0.08,
        0.42 + Math.random() * 0.16,
        wind.z * 0.45 + (Math.random() - 0.5) * 0.08,
        1.5 + Math.random() * 0.5,
        0.32,
        2.2,
        0.86,
        0.86,
        0.92,
        0.34,
        0.5,
      );
    }
  }

  render(): void {
    if (this.contextLost || this.disposed) return;
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
  }

  /* ------------------------------------------------------------------ debug / diagnostics */

  diagnostics(): WorldDiagnostics {
    const info = this.renderer.info;
    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      dpr: this.renderer.getPixelRatio(),
      width: this.width,
      height: this.height,
      contextLost: this.contextLost,
      restores: this.restores,
      camera: {
        x: Number(this.camera.position.x.toFixed(3)),
        y: Number(this.camera.position.y.toFixed(3)),
        z: Number(this.camera.position.z.toFixed(3)),
        fov: Number(this.camera.fov.toFixed(2)),
      },
    };
  }

  poolStats(): WorldPoolStats {
    return {
      foamActive: this.foam.activeCount(),
      smokeActive: this.smoke.activeCount(),
      sceneChildren: this.scene.children.length,
      barges: this.bargeRigs.length,
      buoys: this.buoyRigs.length,
      ferryVisible: this.ferry.group.visible,
    };
  }

  /** Screen position (CSS px) of the ferry centre for pointer tests. */
  boatScreen(): { x: number; y: number; visible: boolean } {
    const p = this.ferry.group.position;
    this._v.set(p.x, 1.2, p.z).project(this.camera);
    return {
      x: Math.round(((this._v.x + 1) / 2) * this.width),
      y: Math.round(((1 - this._v.y) / 2) * this.height),
      visible: this._v.z < 1 && Math.abs(this._v.x) <= 1.05 && Math.abs(this._v.y) <= 1.05,
    };
  }

  /** Screen position of the berth mouth (for tests / guidance). */
  berthScreen(): { x: number; y: number; visible: boolean } {
    this._v.set(BERTH_X, 1.0, PIER_FRONT_Z).project(this.camera);
    return {
      x: Math.round(((this._v.x + 1) / 2) * this.width),
      y: Math.round(((1 - this._v.y) / 2) * this.height),
      visible: this._v.z < 1 && Math.abs(this._v.x) <= 1.05 && Math.abs(this._v.y) <= 1.05,
    };
  }

  /** Current berth-zone colour as a hex string (audit that the HUD zone reacts to approach). */
  zoneColorHex(): string {
    return `#${this.pier.zoneMat.color.getHexString()}`;
  }

  get night(): number {
    return this.nightMix;
  }

  dispose(): void {
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.clearRouteScenery();
    this.foam.dispose();
    this.smoke.dispose();
    this.hornRingGeo.dispose();
    this.hornRingMat.dispose();
    this.ferryShadowMat.dispose();
    this.ferryShadow.geometry.dispose();
    this.water.geometry.dispose();
    this.water.material.dispose();
    this.backdrop.geometries.forEach((g) => g.dispose());
    this.backdrop.materials.forEach((m) => m.dispose());
    const geos = new Set<THREE.BufferGeometry>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
    });
    for (const g of geos) g.dispose();
    this.mats.dispose();
    this.renderer.dispose();
  }
}
