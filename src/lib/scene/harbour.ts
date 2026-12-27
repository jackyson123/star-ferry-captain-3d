import * as THREE from "three";
import { Mats } from "@/lib/scene/materials";
import { godRayTexture, mistTexture, policeLiveryTexture } from "@/lib/scene/textures";

/* ------------------------------------------------------------------ water */

export interface WaterRig {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uDeep: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uShallow: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uNight: { value: number };
    uRain: { value: number };
    uGust: { value: number };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    tReflect: { value: THREE.Texture | null };
    uReflectMatrix: { value: THREE.Matrix4 };
    uHasReflect: { value: number };
  };
  material: THREE.ShaderMaterial;
  geometry: THREE.PlaneGeometry;
}

/** Stylised cel-banded Victoria Harbour water with planar reflections, rain ripples and fog. */
export function buildWater(): WaterRig {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x003c5e) },
    uMid: { value: new THREE.Color(0x00748c) },
    uShallow: { value: new THREE.Color(0x14ac9e) },
    uHorizon: { value: new THREE.Color(0xffb877) },
    uNight: { value: 0 },
    uRain: { value: 0 },
    uGust: { value: 0 },
    uFogColor: { value: new THREE.Color(0xd9908a) },
    uFogDensity: { value: 0.0072 },
    tReflect: { value: null as THREE.Texture | null },
    uReflectMatrix: { value: new THREE.Matrix4() },
    uHasReflect: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform mat4 uReflectMatrix;
      varying vec2 vXZ;
      varying vec3 vWorld;
      varying vec4 vReflect;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vXZ = wp.xz;
        vReflect = uReflectMatrix * vec4(wp.x, 0.0, wp.z, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uMid;
      uniform vec3 uShallow;
      uniform vec3 uHorizon;
      uniform float uNight;
      uniform float uRain;
      uniform float uGust;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform sampler2D tReflect;
      uniform float uHasReflect;
      varying vec2 vXZ;
      varying vec3 vWorld;
      varying vec4 vReflect;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // expanding raindrop rings on the water surface
      float rainRing(vec2 p, float t) {
        vec2 cell = floor(p);
        vec2 f = fract(p) - 0.5;
        float h = hash(cell);
        float h2 = hash(cell + 3.7);
        float phase = fract(t * (0.55 + h * 0.6) + h * 9.0);
        vec2 c = (vec2(h2, hash(cell + 7.1)) - 0.5) * 0.5;
        float d = length(f - c);
        float on = step(0.58, hash(cell + 1.7));
        float ring = smoothstep(0.055, 0.0, abs(d - phase * 0.46)) * (1.0 - phase) * on;
        return ring;
      }

      void main() {
        vec2 p = vXZ;
        float t = uTime;
        // long swell + fine crossed chop; bands stretch along x so crests read as harbour streaks
        float s1 = sin(p.y * 1.9 + sin(p.x * 0.45 + t * 0.25) * 1.6 + t * 0.8);
        float s2 = sin(p.y * 3.7 - p.x * 0.55 - t * 1.2);
        float s3 = sin(p.x * 1.1 + p.y * 0.6 + t * 0.4);
        float band = s1 * 0.5 + s2 * 0.3 + s3 * 0.2;

        float cel = smoothstep(-0.16, 0.02, band);
        float cel2 = smoothstep(0.32, 0.44, band);
        vec3 col = mix(uDeep, uMid, cel);
        col = mix(col, uShallow, cel2 * 0.82);

        // thin bright crest streaks + soft twinkling glints
        float crest = smoothstep(0.46, 0.54, band) * (1.0 - smoothstep(0.6, 0.72, band));
        float glint = smoothstep(0.78, 0.96, vnoise(vec2(p.x * 1.2 + t * 0.45, p.y * 3.4 - t * 0.6)));
        col += vec3(1.0, 0.96, 0.86) * (crest * 0.22 + glint * (0.10 + 0.10 * uNight));

        // sunset / neon haze toward the skyline (north = -z)
        float hz = smoothstep(-16.0, -46.0, p.y);
        col = mix(col, uHorizon, hz * 0.5);

        // rain ripples
        if (uRain > 0.01) {
          float rp = rainRing(p * 1.25, t) + rainRing(p * 0.72 + 7.3, t * 1.17) * 0.75;
          col += vec3(0.62, 0.82, 1.0) * rp * uRain * 0.26;
        }

        // planar reflection (skyline, pier, neon, ferry lights) with wave perturbation
        if (uHasReflect > 0.5 && vReflect.w > 0.0001) {
          vec2 ruv = vReflect.xy / vReflect.w;
          float wob = 0.008 + 0.004 * uGust + 0.004 * uRain;
          ruv += vec2(sin(p.y * 2.3 + t * 1.4), cos(p.x * 1.9 - t * 1.2)) * wob * (1.0 + 0.6 * crest);
          vec3 refl = texture2D(tReflect, clamp(ruv, vec2(0.003), vec2(0.997))).rgb;
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 4.0);
          float amt = (0.03 + 0.62 * fres) * (0.72 + 0.28 * cel) * (1.0 - crest * 0.5);
          col = mix(col, refl * vec3(0.9, 0.96, 1.0), clamp(amt, 0.0, 0.66));
        }

        // exponential-squared distance fog toward the skyline colour
        float dist = length(cameraPosition - vWorld);
        float fog = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.86));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthWrite: true,
  });
  const geometry = new THREE.PlaneGeometry(260, 180, 1, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0, -35);
  mesh.name = "water";
  mesh.renderOrder = -1;
  return { mesh, uniforms, material, geometry };
}

/* ------------------------------------------------------------------ sky & skyline layers */

export interface BackdropRig {
  skyDusk: THREE.Mesh;
  skyNight: THREE.Mesh;
  skylineDusk: THREE.Mesh;
  skylineNight: THREE.Mesh;
  skyDuskMat: THREE.MeshBasicMaterial;
  skyNightMat: THREE.MeshBasicMaterial;
  skylineDuskMat: THREE.MeshBasicMaterial;
  skylineNightMat: THREE.MeshBasicMaterial;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  group: THREE.Group;
}

export function buildBackdrop(mats: Mats): BackdropRig {
  const group = new THREE.Group();
  group.name = "backdrop";
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const skyGeo = new THREE.SphereGeometry(160, 32, 16);
  geometries.push(skyGeo);
  const skyDuskMat = new THREE.MeshBasicMaterial({ map: mats.skyDusk, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
  const skyNightMat = new THREE.MeshBasicMaterial({ map: mats.skyNight, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0, toneMapped: false });
  const skyDusk = new THREE.Mesh(skyGeo, skyDuskMat);
  const skyNight = new THREE.Mesh(skyGeo, skyNightMat);
  skyDusk.renderOrder = -20;
  skyNight.renderOrder = -19;
  group.add(skyDusk, skyNight);

  const skylineGeo = new THREE.PlaneGeometry(132, 15.5);
  geometries.push(skylineGeo);
  const skylineDuskMat = new THREE.MeshBasicMaterial({ map: mats.skylineDusk, transparent: true, fog: false, depthWrite: false, toneMapped: false });
  const skylineNightMat = new THREE.MeshBasicMaterial({ map: mats.skylineNight, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false });
  if (skylineNightMat.map) {
    // lift the neon skyline so the bloom pass catches the highlighted signs
    skylineNightMat.color = new THREE.Color(1.45, 1.45, 1.6);
  }
  const skylineDusk = new THREE.Mesh(skylineGeo, skylineDuskMat);
  const skylineNight = new THREE.Mesh(skylineGeo, skylineNightMat);
  skylineDusk.position.set(0, -2 + 7.75, -56);
  skylineNight.position.set(0, -2 + 7.75, -56.6);
  skylineDusk.renderOrder = -10;
  skylineNight.renderOrder = -9;
  group.add(skylineDusk, skylineNight);

  materials.push(skyDuskMat, skyNightMat, skylineDuskMat, skylineNightMat);
  textures.push(mats.skyDusk, mats.skyNight, mats.skylineDusk, mats.skylineNight);

  return { skyDusk, skyNight, skylineDusk, skylineNight, skyDuskMat, skyNightMat, skylineDuskMat, skylineNightMat, geometries, materials, textures, group };
}

/* ------------------------------------------------------------------ buoys */

export interface BuoyRig {
  group: THREE.Group;
  glow: THREE.Sprite;
  geometries: THREE.BufferGeometry[];
}

/** Detailed harbour buoy: float collar, lattice tower, day-mark cone, bell, solar panel, beacon. */
export function buildBuoy(mats: Mats, color: "red" | "green"): BuoyRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const red = color === "red";
  const hullMat = mats.pbr("hullGreen", red ? 0xe23a2e : 0x2fa65a, { roughness: 0.85, metalness: 0.6 });
  const white = mats.pbr("hullCream", 0xf5f2e6, { roughness: 0.8, metalness: 0.4 });
  const iron = mats.pbr("deckSteel", 0x4a5566, { roughness: 0.9, metalness: 0.9 });
  const rubber = mats.pbr("rubber", 0x232830);

  // float collar (two stacked rings)
  const floatGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.26, 14);
  geometries.push(floatGeo);
  const flt = new THREE.Mesh(floatGeo, hullMat);
  flt.position.y = 0.1;
  group.add(flt);
  const collarGeo = new THREE.TorusGeometry(0.47, 0.07, 8, 18);
  geometries.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, rubber);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.24;
  group.add(collar);

  // white band + lattice tower legs
  const bandGeo = new THREE.CylinderGeometry(0.3, 0.36, 0.2, 12);
  geometries.push(bandGeo);
  const band = new THREE.Mesh(bandGeo, white);
  band.position.y = 0.4;
  group.add(band);

  const legGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.78, 6);
  geometries.push(legGeo);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(legGeo, iron);
    leg.position.set(sx * 0.16, 0.86, sz * 0.16);
    leg.rotation.set(sz * 0.08, 0, -sx * 0.08);
    group.add(leg);
  }
  const braceGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 5);
  geometries.push(braceGeo);
  for (const by of [0.62, 0.95, 1.2]) {
    const b1 = new THREE.Mesh(braceGeo, iron);
    b1.rotation.z = Math.PI / 2;
    b1.position.set(0, by, 0.16);
    group.add(b1);
    const b2 = new THREE.Mesh(braceGeo, iron);
    b2.rotation.x = Math.PI / 2;
    b2.position.set(0.16, by, 0);
    group.add(b2);
  }

  // solar panel + bell
  const panelGeo = new THREE.BoxGeometry(0.34, 0.03, 0.24);
  geometries.push(panelGeo);
  const panel = new THREE.Mesh(panelGeo, mats.pbr("deckSteel", 0x1c2e52, { roughness: 0.25, metalness: 0.9 }));
  panel.position.set(0, 1.28, 0);
  panel.rotation.x = -0.35;
  group.add(panel);
  const bellGeo = new THREE.ConeGeometry(0.07, 0.12, 10);
  geometries.push(bellGeo);
  const bell = new THREE.Mesh(bellGeo, mats.pbr("brass", 0xd2aa52, { clearcoat: 0.6 }));
  bell.position.set(0, 1.02, 0);
  group.add(bell);

  // day-mark (cone points up for red, cylinder for green) + beacon light
  const markGeo = red ? new THREE.ConeGeometry(0.16, 0.34, 10) : new THREE.CylinderGeometry(0.13, 0.13, 0.3, 10);
  geometries.push(markGeo);
  const mark = new THREE.Mesh(markGeo, hullMat);
  mark.position.y = 1.42;
  group.add(mark);

  const lightGeo = new THREE.SphereGeometry(0.075, 10, 8);
  geometries.push(lightGeo);
  const lightCol = red ? 0xff4034 : 0x35e06a;
  const light = new THREE.Mesh(lightGeo, mats.basic(lightCol, { hdr: 2.6 }));
  light.position.y = 1.72;
  group.add(light);
  const glow = new THREE.Sprite(mats.glowSprite(lightCol, 0.85, mats.glowTex, 1.6));
  glow.position.y = 1.72;
  glow.scale.set(0.95, 0.95, 1);
  group.add(glow);

  return { group, glow, geometries };
}

/* ------------------------------------------------------------------ barges */

export interface BargeRig {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  /** Big warm halo that flashes while the barge is yielding to the horn. */
  yieldHalo: THREE.Object3D;
  navGlow: THREE.Object3D;
}

const BARGE_PAINTS: Array<{ hull: number; deck: number; boxes: number[] }> = [
  { hull: 0x4a3826, deck: 0x8a8175, boxes: [0xd94a32, 0xf2b233, 0x2f7fbf, 0xe8622a] },
  { hull: 0x24384e, deck: 0x7c8b9a, boxes: [0x2f9e8c, 0xf1c27d, 0x3a6fd8, 0xd8e4ec] },
  { hull: 0x3d2b3a, deck: 0x8e7f8a, boxes: [0x3f9a55, 0xe84a4a, 0xf4d35e, 0x7aa0c4] },
];

/** Detailed harbour work barge: steel hull, container stack, wheelhouse, deck crane, fenders. Local +X is the bow. */
export function buildBarge(mats: Mats, len: number, wid: number, paint: 0 | 1 | 2): BargeRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const pal = BARGE_PAINTS[paint % BARGE_PAINTS.length];
  const hullMat = mats.pbr("hullGreen", pal.hull, { roughness: 0.72, metalness: 0.55 });
  const deckMat = mats.pbr("deckSteel", pal.deck, { roughness: 0.6, metalness: 0.9 });
  const white = mats.pbr("hullCream", 0xf1ead6, { roughness: 0.8, metalness: 0.3 });
  const iron = mats.pbr("deckSteel", 0x39424f, { roughness: 0.8, metalness: 0.9 });
  const rubber = mats.pbr("rubber", 0x1d2229);

  // hull (PBR painted steel)
  const hullGeo = new THREE.BoxGeometry(len, 0.66, wid);
  geometries.push(hullGeo);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.24;
  group.add(hull);
  // raked bow wedge
  const bowGeo = new THREE.CylinderGeometry(wid * 0.5, wid * 0.5, 0.66, 3, 1);
  bowGeo.rotateY(Math.PI / 2);
  bowGeo.scale(0.42, 1, 1);
  geometries.push(bowGeo);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.position.set(len / 2 + 0.05, 0.24, 0);
  group.add(bow);

  // waterline stripe + rubber rubbing strake
  const stripeGeo = new THREE.BoxGeometry(len + 0.03, 0.08, wid + 0.03);
  geometries.push(stripeGeo);
  const stripe = new THREE.Mesh(stripeGeo, white);
  stripe.position.y = 0.53;
  group.add(stripe);
  const strakeGeo = new THREE.BoxGeometry(len + 0.05, 0.1, 0.08);
  geometries.push(strakeGeo);
  for (const sz of [-1, 1]) {
    const strake = new THREE.Mesh(strakeGeo, rubber);
    strake.position.set(0, 0.42, sz * (wid / 2 + 0.02));
    group.add(strake);
  }

  // steel deck
  const deckGeo = new THREE.BoxGeometry(len - 0.25, 0.07, wid - 0.14);
  geometries.push(deckGeo);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.6;
  group.add(deck);

  // cargo containers (PBR corrugated steel, tinted palette)
  const boxCount = Math.max(2, Math.round(len / 1.35));
  const boxW = (len - 0.9) / boxCount;
  const boxGeo = new THREE.BoxGeometry(boxW - 0.08, 0.62, wid - 0.42);
  geometries.push(boxGeo);
  for (let i = 0; i < boxCount; i += 1) {
    const bx = -(len - 0.9) / 2 + boxW * (i + 0.5) - 0.1;
    const c = new THREE.Mesh(boxGeo, mats.pbr("cargoSteel", pal.boxes[(i + paint) % pal.boxes.length], { roughness: 0.55, metalness: 0.75 }));
    c.position.set(bx, 0.95, 0);
    group.add(c);
  }
  const topGeo = new THREE.BoxGeometry(boxW - 0.1, 0.5, wid - 0.5);
  geometries.push(topGeo);
  const top = new THREE.Mesh(topGeo, mats.pbr("cargoSteel", pal.boxes[(paint + 2) % pal.boxes.length], { roughness: 0.55, metalness: 0.75 }));
  top.position.set(-(len - 0.9) / 2 + boxW * 0.5 - 0.1, 1.51, 0);
  group.add(top);

  // wheelhouse at the stern (-X) with HDR cabin windows + roof detail
  const houseGeo = new THREE.BoxGeometry(0.74, 0.66, wid - 0.46);
  geometries.push(houseGeo);
  const house = new THREE.Mesh(houseGeo, white);
  house.position.set(-len / 2 + 0.5, 1.16, 0);
  group.add(house);
  const glassGeo = new THREE.BoxGeometry(0.05, 0.22, wid - 0.7);
  geometries.push(glassGeo);
  const glass = new THREE.Mesh(glassGeo, mats.basic(0x9fe0d8, { hdr: 1.9 }));
  glass.position.set(-len / 2 + 0.12, 1.26, 0);
  group.add(glass);
  const roofGeo = new THREE.BoxGeometry(0.84, 0.06, wid - 0.36);
  geometries.push(roofGeo);
  const roof = new THREE.Mesh(roofGeo, mats.pbr("roofTile", 0x2a5d55));
  roof.position.set(-len / 2 + 0.5, 1.52, 0);
  group.add(roof);

  // wheelhouse funnel + mast with navigation lights
  const funnelGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10);
  geometries.push(funnelGeo);
  const funnel = new THREE.Mesh(funnelGeo, mats.pbr("hullGreen", 0x24443c));
  funnel.position.set(-len / 2 + 0.72, 1.72, 0.3);
  group.add(funnel);
  const mastGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.7, 6);
  geometries.push(mastGeo);
  const mast = new THREE.Mesh(mastGeo, iron);
  mast.position.set(-len / 2 + 0.5, 1.9, 0);
  group.add(mast);
  const yardGeo = new THREE.BoxGeometry(0.44, 0.03, 0.03);
  geometries.push(yardGeo);
  const yard = new THREE.Mesh(yardGeo, white);
  yard.position.set(-len / 2 + 0.5, 2.02, 0);
  group.add(yard);

  // navigation lights — these flash when the barge yields to the horn
  const lampGeo = new THREE.SphereGeometry(0.07, 8, 6);
  geometries.push(lampGeo);
  const lampMat = mats.basic(0xffe9a0, { hdr: 2.4 });
  const portMat = mats.basic(0xff4a3a, { hdr: 2.4 });
  const stbdMat = mats.basic(0x45ff7a, { hdr: 2.4 });
  const lamp = new THREE.Mesh(lampGeo, lampMat);
  lamp.position.set(-len / 2 + 0.5, 2.28, 0);
  group.add(lamp);
  const portLight = new THREE.Mesh(lampGeo, portMat);
  portLight.position.set(-len / 2 + 0.3, 1.9, wid * 0.32);
  group.add(portLight);
  const stbdLight = new THREE.Mesh(lampGeo, stbdMat);
  stbdLight.position.set(-len / 2 + 0.3, 1.9, -wid * 0.32);
  group.add(stbdLight);
  const glow = new THREE.Sprite(mats.glowSprite(0xffd070, 0.6, mats.glowTex, 1.5));
  glow.position.set(-len / 2 + 0.5, 2.28, 0);
  glow.scale.set(0.95, 0.95, 1);
  glow.name = "navGlow";
  group.add(glow);
  const yieldHalo = new THREE.Sprite(mats.glowSprite(0xfff2b0, 0.85, mats.glowTex, 2.2));
  yieldHalo.position.set(-len / 2 + 0.5, 2.28, 0);
  yieldHalo.scale.set(0.01, 0.01, 1);
  yieldHalo.name = "yieldHalo";
  group.add(yieldHalo);

  // deck crane: pedestal, lattice boom, cable + hook block
  const craneX = len / 2 - 1.25;
  const pedGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10);
  geometries.push(pedGeo);
  const ped = new THREE.Mesh(pedGeo, mats.pbr("cargoSteel", 0xf2b233, { roughness: 0.6, metalness: 0.8 }));
  ped.position.set(craneX, 0.92, 0);
  group.add(ped);
  const boomGeo = new THREE.BoxGeometry(1.5, 0.1, 0.14);
  geometries.push(boomGeo);
  const boom = new THREE.Mesh(boomGeo, mats.pbr("cargoSteel", 0xf2b233, { roughness: 0.6, metalness: 0.8 }));
  boom.position.set(craneX + 0.3, 1.72, 0.22);
  boom.rotation.z = 0.62;
  boom.rotation.y = 0.35;
  group.add(boom);
  const boomTopGeo = new THREE.BoxGeometry(1.3, 0.07, 0.1);
  geometries.push(boomTopGeo);
  const boomTop = new THREE.Mesh(boomTopGeo, mats.pbr("cargoSteel", 0xe0962a, { roughness: 0.6, metalness: 0.8 }));
  boomTop.position.set(craneX + 0.34, 1.9, 0.24);
  boomTop.rotation.z = 0.62;
  boomTop.rotation.y = 0.35;
  group.add(boomTop);
  const cableGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4);
  geometries.push(cableGeo);
  const cable = new THREE.Mesh(cableGeo, iron);
  cable.position.set(craneX + 1.05, 1.5, 0.62);
  group.add(cable);
  const hookGeo = new THREE.BoxGeometry(0.16, 0.16, 0.12);
  geometries.push(hookGeo);
  const hook = new THREE.Mesh(hookGeo, mats.pbr("rubber", 0x2b2f36));
  hook.position.set(craneX + 1.05, 0.98, 0.62);
  group.add(hook);

  // tyre fenders along the hull sides + deck railing posts
  const tyreGeo = new THREE.TorusGeometry(0.12, 0.055, 6, 12);
  geometries.push(tyreGeo);
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const t = new THREE.Mesh(tyreGeo, rubber);
      t.position.set(-len / 2 + 0.6 + (i * (len - 1.2)) / 3, 0.34, sz * (wid / 2 + 0.06));
      t.rotation.y = Math.PI / 2;
      group.add(t);
    }
  }
  const postGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.3, 5);
  geometries.push(postGeo);
  const railGeo = new THREE.BoxGeometry(len - 0.6, 0.025, 0.025);
  geometries.push(railGeo);
  for (const sz of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, white);
    rail.position.set(-0.2, 0.86, sz * (wid / 2 - 0.04));
    group.add(rail);
    for (let i = 0; i < 5; i += 1) {
      const p = new THREE.Mesh(postGeo, white);
      p.position.set(-len / 2 + 0.35 + (i * (len - 0.7)) / 4, 0.75, sz * (wid / 2 - 0.04));
      group.add(p);
    }
  }

  return { group, geometries, yieldHalo, navGlow: glow };
}

/* ------------------------------------------------------------------ marine police launch */

export interface PoliceRig {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  redMat: THREE.MeshBasicMaterial;
  blueMat: THREE.MeshBasicMaterial;
  redGlow: THREE.Sprite;
  blueGlow: THREE.Sprite;
}

/** Fast marine police launch with flashing red/blue light bar. Local +X is the bow. */
export function buildPoliceLaunch(mats: Mats): PoliceRig {
  const group = new THREE.Group();
  group.name = "police-launch";
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const white = mats.pbr("hullCream", 0xf6f7fb, { roughness: 0.7, metalness: 0.4 });
  const navy = mats.pbr("hullGreen", 0x1a4fb8, { roughness: 0.55, metalness: 0.55 });
  const deck = mats.pbr("deckSteel", 0x6f7c8c, { roughness: 0.5, metalness: 0.9 });
  const iron = mats.pbr("deckSteel", 0x2b323c, { roughness: 0.7, metalness: 0.9 });

  // hull with raked bow
  const hullGeo = new THREE.BoxGeometry(2.5, 0.5, 0.92);
  geometries.push(hullGeo);
  const hull = new THREE.Mesh(hullGeo, white);
  hull.position.y = 0.22;
  group.add(hull);
  const bowGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.5, 3, 1);
  bowGeo.rotateY(Math.PI / 2);
  bowGeo.scale(0.85, 1, 1);
  geometries.push(bowGeo);
  const bow = new THREE.Mesh(bowGeo, white);
  bow.position.set(1.3, 0.22, 0);
  group.add(bow);
  // blue hull band
  const bandGeo = new THREE.BoxGeometry(2.52, 0.16, 0.94);
  geometries.push(bandGeo);
  const bandM = new THREE.Mesh(bandGeo, navy);
  bandM.position.y = 0.6;
  group.add(bandM);

  // deck
  const deckGeo = new THREE.BoxGeometry(2.3, 0.06, 0.8);
  geometries.push(deckGeo);
  const deckM = new THREE.Mesh(deckGeo, deck);
  deckM.position.y = 0.72;
  group.add(deckM);

  // wheelhouse with HDR windows + radar arch
  const cabGeo = new THREE.BoxGeometry(1.0, 0.5, 0.68);
  geometries.push(cabGeo);
  const cab = new THREE.Mesh(cabGeo, white);
  cab.position.set(-0.15, 1.0, 0);
  group.add(cab);
  const winGeo = new THREE.BoxGeometry(0.06, 0.2, 0.56);
  geometries.push(winGeo);
  const winF = new THREE.Mesh(winGeo, mats.basic(0x9fe8ff, { hdr: 2.0 }));
  winF.position.set(0.36, 1.08, 0);
  group.add(winF);
  const winSideGeo = new THREE.BoxGeometry(0.7, 0.18, 0.04);
  geometries.push(winSideGeo);
  for (const sz of [-1, 1]) {
    const ws = new THREE.Mesh(winSideGeo, mats.basic(0x9fe8ff, { hdr: 2.0 }));
    ws.position.set(-0.15, 1.08, sz * 0.35);
    group.add(ws);
  }
  const cabRoofGeo = new THREE.BoxGeometry(1.06, 0.06, 0.74);
  geometries.push(cabRoofGeo);
  const cabRoof = new THREE.Mesh(cabRoofGeo, navy);
  cabRoof.position.set(-0.15, 1.28, 0);
  group.add(cabRoof);

  const archGeo = new THREE.BoxGeometry(0.14, 0.34, 0.56);
  geometries.push(archGeo);
  const arch = new THREE.Mesh(archGeo, iron);
  arch.position.set(-0.42, 1.46, 0);
  group.add(arch);
  const radarGeo = new THREE.BoxGeometry(0.1, 0.06, 0.4);
  geometries.push(radarGeo);
  const radar = new THREE.Mesh(radarGeo, white);
  radar.position.set(-0.42, 1.66, 0);
  group.add(radar);

  // flashing light bar: dedicated (un-cached) materials so the strobes can pulse
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff2e3a, toneMapped: false });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x2e7bff, toneMapped: false });
  redMat.color.multiplyScalar(3.2);
  blueMat.color.multiplyScalar(3.2);
  materials.push(redMat, blueMat);
  const bulbGeo = new THREE.SphereGeometry(0.085, 10, 8);
  geometries.push(bulbGeo);
  const redBulb = new THREE.Mesh(bulbGeo, redMat);
  redBulb.position.set(0.05, 1.36, 0.14);
  group.add(redBulb);
  const blueBulb = new THREE.Mesh(bulbGeo, blueMat);
  blueBulb.position.set(0.05, 1.36, -0.14);
  group.add(blueBulb);
  const redGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glowTex, color: 0xff3344, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  redGlow.position.copy(redBulb.position);
  redGlow.scale.set(1.1, 1.1, 1);
  materials.push(redGlow.material);
  group.add(redGlow);
  const blueGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: mats.glowTex, color: 0x3388ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  blueGlow.position.copy(blueBulb.position);
  blueGlow.scale.set(1.1, 1.1, 1);
  materials.push(blueGlow.material);
  group.add(blueGlow);
  redGlow.material.color.multiplyScalar(1.8);
  blueGlow.material.color.multiplyScalar(1.8);

  // POLICE livery plate on both sides
  const liveryMat = mats.basic(0xffffff, { map: policeLiveryTexture() });
  for (const sz of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.34), liveryMat);
    geometries.push(plate.geometry);
    plate.position.set(-0.05, 0.4, sz * 0.475);
    plate.rotation.y = sz > 0 ? 0 : Math.PI;
    group.add(plate);
  }

  // mast + stern flag
  const mastGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.6, 6);
  geometries.push(mastGeo);
  const mast = new THREE.Mesh(mastGeo, white);
  mast.position.set(-1.0, 1.15, 0);
  group.add(mast);

  // wake foam sprites behind the launch (hidden until moving)
  return { group, geometries, materials, redMat, blueMat, redGlow, blueGlow };
}

/* ------------------------------------------------------------------ harbour channel gate ring */

export interface GateRig {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  ringMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
}

/** Glowing channel ring: torus hoop over the water with marker floats and a soft halo. */
export function buildGateRing(mats: Mats, radius: number): GateRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x58f0ff, transparent: true, opacity: 0.95, toneMapped: false });
  ringMat.color.multiplyScalar(1.12);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffe37a, transparent: true, opacity: 0.9, toneMapped: false });
  innerMat.color.multiplyScalar(1.08);
  materials.push(ringMat, innerMat);

  const torus = new THREE.TorusGeometry(radius, 0.11, 10, 44);
  geometries.push(torus);
  const ring = new THREE.Mesh(torus, ringMat);
  ring.position.y = radius + 0.15;
  group.add(ring);
  const inner = new THREE.TorusGeometry(radius - 0.24, 0.045, 8, 40);
  geometries.push(inner);
  const innerRing = new THREE.Mesh(inner, innerMat);
  innerRing.position.y = radius + 0.15;
  group.add(innerRing);

  // glowing pearl bulbs around the hoop
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
  geometries.push(bulbGeo);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const bulb = new THREE.Mesh(bulbGeo, innerMat);
    bulb.position.set(Math.cos(a) * radius, radius + 0.15 + Math.sin(a) * radius, 0);
    group.add(bulb);
  }

  // floating marker nudges at the water line
  const floatGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.26, 10);
  geometries.push(floatGeo);
  const floatMat = mats.pbr("hullGreen", 0x37e6ff, { roughness: 0.5, metalness: 0.4, emissive: 0x0a5b70, emissiveIntensity: 0.6 });
  for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(floatGeo, floatMat);
    f.position.set(sx * (radius * 0.82), 0.14, 0);
    group.add(f);
  }

  const halo = new THREE.Sprite(mats.glowSprite(0x7cf4ff, 0.16, mats.glowTex, 0.85));
  halo.position.set(0, radius + 0.15, 0);
  halo.scale.set(radius * 1.9, radius * 1.9, 1);
  group.add(halo);

  return { group, geometries, materials, ringMat, innerMat, halo };
}

/* ------------------------------------------------------------------ volumetric mist / god rays */

export interface MistRig {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  layers: THREE.Mesh[];
  mistMats: THREE.MeshBasicMaterial[];
  rayMats: THREE.MeshBasicMaterial[];
}

export function buildMist(): MistRig {
  const group = new THREE.Group();
  group.name = "mist";
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const layers: THREE.Mesh[] = [];
  const mistMats: THREE.MeshBasicMaterial[] = [];
  const rayMats: THREE.MeshBasicMaterial[] = [];

  const tex = mistTexture();
  materials.push(tex as unknown as THREE.Material);

  // three depth layers of harbour mist hanging in front of the skyline
  const layersDef: Array<{ z: number; y: number; w: number; h: number; op: number }> = [
    { z: -44, y: 2.6, w: 150, h: 7.5, op: 0.3 },
    { z: -36, y: 2.0, w: 130, h: 5.6, op: 0.24 },
    { z: -28, y: 1.5, w: 120, h: 4.0, op: 0.18 },
  ];
  for (const d of layersDef) {
    const geo = new THREE.PlaneGeometry(d.w, d.h);
    geometries.push(geo);
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffe2c4, transparent: true, opacity: d.op, depthWrite: false, toneMapped: false });
    materials.push(mat);
    mistMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, d.y, d.z);
    m.renderOrder = 12;
    group.add(m);
    layers.push(m);
  }

  // low mist drifting just above the water
  for (const [y, op, rot] of [
    [0.35, 0.04, 0],
    [0.9, 0.025, Math.PI],
  ] as Array<[number, number, number]>) {
    const geo = new THREE.PlaneGeometry(90, 52);
    geometries.push(geo);
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xfff0dd, transparent: true, opacity: op, depthWrite: false, toneMapped: false });
    materials.push(mat);
    mistMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(0, y, 2);
    m.renderOrder = 11;
    group.add(m);
    layers.push(m);
  }

  // volumetric light shafts: warm sunset rays to the west, cool shaft near the pier
  const rayTex = godRayTexture();
  materials.push(rayTex as unknown as THREE.Material);
  const raysDef: Array<{ x: number; y: number; z: number; w: number; h: number; rot: number; color: number; op: number }> = [
    { x: -26, y: 11, z: -40, w: 14, h: 26, rot: 0.28, color: 0xffc98a, op: 0.2 },
    { x: -16, y: 12, z: -42, w: 10, h: 28, rot: 0.16, color: 0xffd7a0, op: 0.15 },
    { x: 18, y: 11, z: -41, w: 12, h: 26, rot: -0.24, color: 0xa9c6ff, op: 0.12 },
  ];
  for (const d of raysDef) {
    const geo = new THREE.PlaneGeometry(d.w, d.h);
    geometries.push(geo);
    const mat = new THREE.MeshBasicMaterial({
      map: rayTex,
      color: d.color,
      transparent: true,
      opacity: d.op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    materials.push(mat);
    rayMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(d.x, d.y, d.z);
    m.rotation.z = d.rot;
    m.renderOrder = 13;
    group.add(m);
    layers.push(m);
  }

  return { group, geometries, materials, layers, mistMats, rayMats };
}

/* ------------------------------------------------------------------ 3D rain */

export interface RainRig {
  lines: THREE.LineSegments;
  material: THREE.LineBasicMaterial;
  geometry: THREE.BufferGeometry;
  update(dt: number, camX: number, camZ: number, intensity: number, windX: number, windZ: number): void;
  activeCount(): number;
}

/** Animated 3D rain streaks (line segments) falling in a box around the camera, slanted by wind. */
export function buildRain(count: number): RainRig {
  const positions = new Float32Array(count * 2 * 3);
  const drops = new Float32Array(count * 5); // x, y, z, speed, len
  let seed = 987654321;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const SPAWN_H = 16; // vertical speed scale
  for (let i = 0; i < count; i += 1) {
    drops[i * 5] = (rnd() - 0.5) * 44;
    drops[i * 5 + 1] = rnd() * 16;
    drops[i * 5 + 2] = -16 + rnd() * 34;
    drops[i * 5 + 3] = 15 + rnd() * 10;
    drops[i * 5 + 4] = 0.75 + rnd() * 0.9;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.renderOrder = 17;
  lines.name = "rain";

  let active = 0;
  const update = (dt: number, camX: number, camZ: number, intensity: number, windX: number, windZ: number) => {
    const want = Math.max(0, Math.min(count, Math.round(count * intensity)));
    active = want;
    geometry.setDrawRange(0, want * 2);
    material.opacity = 0.22 + 0.45 * Math.min(1, intensity);
    if (want === 0 || dt <= 0) return;
    const step = Math.min(0.05, dt);
    const slantX = -(windX * 2.2 + 1.1);
    const slantZ = -(windZ * 1.4);
    for (let i = 0; i < want; i += 1) {
      const o = i * 5;
      let y = drops[o + 1] - drops[o + 3] * step;
      let x = drops[o] + slantX * step;
      let z = drops[o + 2] + slantZ * step;
      if (y < 0) {
        y += SPAWN_H;
        x = (rnd() - 0.5) * 44;
        z = -16 + rnd() * 34;
      }
      // keep the drop box wrapped around the camera
      drops[o] = x;
      drops[o + 1] = y;
      drops[o + 2] = z;
      const wx = camX + x;
      const wz = camZ + z;
      const len = drops[o + 4] * (0.8 + 0.2 * intensity);
      const p = i * 6;
      positions[p] = wx;
      positions[p + 1] = y;
      positions[p + 2] = wz;
      positions[p + 3] = wx + slantX * 0.045 * len;
      positions[p + 4] = y + len;
      positions[p + 5] = wz + slantZ * 0.045 * len;
    }
    geometry.attributes.position.needsUpdate = true;
  };

  return { lines, material, geometry, update, activeCount: () => active };
}
