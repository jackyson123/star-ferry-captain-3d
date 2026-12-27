import * as THREE from "three";
import { Mats } from "@/lib/scene/materials";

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
  };
  material: THREE.ShaderMaterial;
  geometry: THREE.PlaneGeometry;
}

/** Stylised cel-banded Victoria Harbour water with animated wave bands and glints. */
export function buildWater(): WaterRig {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x0a4c69) },
    uMid: { value: new THREE.Color(0x12798c) },
    uShallow: { value: new THREE.Color(0x33b3a6) },
    uHorizon: { value: new THREE.Color(0xffb877) },
    uNight: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vXZ = wp.xz;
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
      varying vec2 vXZ;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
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
        col = mix(col, uShallow, cel2 * 0.9);

        // thin bright crest streaks + soft twinkling glints
        float crest = smoothstep(0.46, 0.54, band) * (1.0 - smoothstep(0.6, 0.72, band));
        float glint = smoothstep(0.78, 0.96, vnoise(vec2(p.x * 1.2 + t * 0.45, p.y * 3.4 - t * 0.6)));
        col += vec3(1.0, 0.96, 0.86) * (crest * 0.22 + glint * (0.10 + 0.10 * uNight));

        // sunset / neon haze toward the skyline (north = -z)
        float hz = smoothstep(-16.0, -46.0, p.y);
        col = mix(col, uHorizon, hz * 0.5);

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

export function buildBuoy(mats: Mats, color: "red" | "green"): BuoyRig {
  const group = new THREE.Group();
  const body = mats.toon(color === "red" ? 0xe23a2e : 0x2fa65a, { emissive: color === "red" ? 0x3a0a06 : 0x06220f });
  const white = mats.toon(0xf5f2e6);
  const geometries: THREE.BufferGeometry[] = [];

  const coneGeo = new THREE.ConeGeometry(0.34, 0.78, 10);
  geometries.push(coneGeo);
  const cone = new THREE.Mesh(coneGeo, body);
  cone.position.y = 0.45;
  group.add(cone);

  const bandGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.14, 10);
  geometries.push(bandGeo);
  const band = new THREE.Mesh(bandGeo, white);
  band.position.y = 0.36;
  group.add(band);

  const baseGeo = new THREE.CylinderGeometry(0.4, 0.44, 0.16, 12);
  geometries.push(baseGeo);
  const base = new THREE.Mesh(baseGeo, mats.toon(0x2a2f3c));
  base.position.y = 0.05;
  group.add(base);

  const lightGeo = new THREE.SphereGeometry(0.09, 8, 6);
  geometries.push(lightGeo);
  const lightCol = color === "red" ? 0xff4034 : 0x35e06a;
  const light = new THREE.Mesh(lightGeo, mats.basic(lightCol));
  light.position.y = 0.92;
  group.add(light);

  const glow = new THREE.Sprite(mats.glowSprite(lightCol, 0.75));
  glow.position.y = 0.92;
  glow.scale.set(0.95, 0.95, 1);
  group.add(glow);

  return { group, glow, geometries };
}

/* ------------------------------------------------------------------ barges */

export interface BargeRig {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
}

const BARGE_PAINTS: Array<{ hull: number; deck: number; boxes: number[] }> = [
  { hull: 0x4a3826, deck: 0x7a6446, boxes: [0xd94a32, 0xf2b233, 0x2f7fbf, 0xe8622a] },
  { hull: 0x24384e, deck: 0x51687c, boxes: [0x2f9e8c, 0xf1c27d, 0x3a6fd8, 0xd8e4ec] },
  { hull: 0x3d2b3a, deck: 0x6a4d5e, boxes: [0x3f9a55, 0xe84a4a, 0xf4d35e, 0x7aa0c4] },
];

function outlined(mats: Mats, geo: THREE.BufferGeometry, mat: THREE.Material, s = 1.04): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, mat));
  const shell = new THREE.Mesh(geo, mats.outline);
  shell.scale.setScalar(s);
  g.add(shell);
  return g;
}

/** Work barge travelling along X. Local +X is the bow. */
export function buildBarge(mats: Mats, len: number, wid: number, paint: 0 | 1 | 2): BargeRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const pal = BARGE_PAINTS[paint % BARGE_PAINTS.length];
  const hullMat = mats.toon(pal.hull);
  const deckMat = mats.toon(pal.deck);

  // hull
  const hullGeo = new THREE.BoxGeometry(len, 0.62, wid);
  geometries.push(hullGeo);
  const hull = outlined(mats, hullGeo, hullMat, 1.02);
  hull.position.y = 0.22;
  group.add(hull);

  // white waterline stripe
  const stripeGeo = new THREE.BoxGeometry(len + 0.04, 0.08, wid + 0.04);
  geometries.push(stripeGeo);
  const stripe = new THREE.Mesh(stripeGeo, mats.toon(0xf1ead6));
  stripe.position.y = 0.5;
  group.add(stripe);

  // flat deck
  const deckGeo = new THREE.BoxGeometry(len - 0.3, 0.08, wid - 0.16);
  geometries.push(deckGeo);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.56;
  group.add(deck);

  // cargo containers
  const boxCount = Math.max(2, Math.round(len / 1.6));
  const boxW = (len - 0.7) / boxCount;
  const boxGeo = new THREE.BoxGeometry(boxW - 0.08, 0.62, wid - 0.42);
  geometries.push(boxGeo);
  for (let i = 0; i < boxCount; i += 1) {
    const bx = -(len - 0.7) / 2 + boxW * (i + 0.5);
    const c = outlined(mats, boxGeo, mats.toon(pal.boxes[(i + paint) % pal.boxes.length]), 1.04);
    c.position.set(bx, 0.91 + (i % 2) * 0.0, 0);
    group.add(c);
  }
  // stacked top container
  const topGeo = new THREE.BoxGeometry(boxW - 0.1, 0.5, wid - 0.5);
  geometries.push(topGeo);
  const top = outlined(mats, topGeo, mats.toon(pal.boxes[(paint + 2) % pal.boxes.length]), 1.04);
  top.position.set(-(len - 0.7) / 2 + boxW * 0.5, 1.47, 0);
  group.add(top);

  // wheelhouse at the stern (-X)
  const houseGeo = new THREE.BoxGeometry(0.72, 0.62, wid - 0.5);
  geometries.push(houseGeo);
  const house = outlined(mats, houseGeo, mats.toon(0xf3ead2), 1.05);
  house.position.set(len / 2 - 0.52, 1.14, 0);
  group.add(house);
  const glassGeo = new THREE.BoxGeometry(0.06, 0.22, wid - 0.72);
  geometries.push(glassGeo);
  const glass = new THREE.Mesh(glassGeo, mats.basic(0x9fe0d8));
  glass.position.set(len / 2 - 0.14, 1.24, 0);
  group.add(glass);

  // navigation lights
  const mastGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.6, 6);
  geometries.push(mastGeo);
  const mast = new THREE.Mesh(mastGeo, mats.toon(0x2a3240));
  mast.position.set(len / 2 - 0.52, 1.75, 0);
  group.add(mast);
  const lampGeo = new THREE.SphereGeometry(0.07, 8, 6);
  geometries.push(lampGeo);
  const lamp = new THREE.Mesh(lampGeo, mats.basic(0xffe9a0));
  lamp.position.set(len / 2 - 0.52, 2.08, 0);
  group.add(lamp);
  const glow = new THREE.Sprite(mats.glowSprite(0xffd070, 0.55));
  glow.position.set(len / 2 - 0.52, 2.08, 0);
  glow.scale.set(0.9, 0.9, 1);
  group.add(glow);

  return { group, geometries };
}
