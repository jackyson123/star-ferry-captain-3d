import * as THREE from "three";
import { Mats } from "@/lib/scene/materials";

export interface FerryRig {
  /** World transform: position (x, 0, z) + rotation.y = heading. */
  group: THREE.Group;
  /** Child that gets the gentle wave bob / roll / pitch so gameplay transforms stay clean. */
  tilt: THREE.Group;
  /** Hull top-view extrusion (used to clone the white strake). */
  navSprites: THREE.Sprite[];
  lampGlow: THREE.Sprite[];
  funnelTop: THREE.Vector3;
}

/** Cel-shaded mesh plus a dark back-face outline shell (cartoon 黑邊). */
function outlined(geo: THREE.BufferGeometry, mat: THREE.Material, outline: THREE.Material, sx = 1.045, sy = 1.045, sz = 1.045): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, mat));
  const shell = new THREE.Mesh(geo, outline);
  shell.scale.set(sx, sy, sz);
  g.add(shell);
  return g;
}

function box(w: number, h: number, d: number, mat: THREE.Material, outline: THREE.Material, s = 1.05): THREE.Group {
  return outlined(new THREE.BoxGeometry(w, h, d), mat, outline, s, s, s);
}

/** Top-view hull plan: x across the beam, shape-y = -z (points are rotated into the XZ plane). */
function hullShape(scale = 1): THREE.Shape {
  // [x, z] clockwise from the bow
  const pts: Array<[number, number]> = [
    [0, 2.28],
    [0.34, 1.95],
    [0.62, 1.4],
    [0.78, 0.7],
    [0.8, -0.6],
    [0.76, -1.5],
    [0.58, -2.02],
    [0.3, -2.2],
    [-0.3, -2.2],
    [-0.58, -2.02],
    [-0.76, -1.5],
    [-0.8, -0.6],
    [-0.78, 0.7],
    [-0.62, 1.4],
    [-0.34, 1.95],
  ];
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0] * scale, -pts[0][1] * scale);
  for (let i = 1; i < pts.length; i += 1) shape.lineTo(pts[i][0] * scale, -pts[i][1] * scale);
  shape.closePath();
  return shape;
}

function hullGeometry(scale: number, height: number): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(hullShape(scale), { depth: height, bevelEnabled: false, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * The iconic green-and-white Star Ferry: double-deck, timber benches, glowing cabin windows,
 * a white smokestack, rows of orange life buoys, masts and nav lights.
 * Local frame: bow +Z, starboard +X, waterline y = 0.
 */
export function buildFerry(mats: Mats): FerryRig {
  const group = new THREE.Group();
  group.name = "star-ferry";
  const tilt = new THREE.Group();
  tilt.name = "star-ferry-tilt";
  group.add(tilt);

  const o = mats.outline;
  const green = mats.toon(0x1c6e46);
  const greenDark = mats.toon(0x134d32);
  const cream = mats.toon(0xf6f1e2);
  const roofWhite = mats.toon(0xfbf7ea);
  const wood = mats.toon(0x8a5a34);
  const brass = mats.toon(0xc9a24a);
  const charcoal = mats.toon(0x22262e);
  const white = mats.toon(0xffffff);

  /* ---------------------------------------------------------------- lower hull */
  const hull = outlined(hullGeometry(1, 0.56), green, o, 1.03, 1.04, 1.025);
  hull.position.y = 0.08;
  tilt.add(hull);

  // white strake and the thin green rubbing rail above it
  const strake = hullGeometry(1.012, 0.2);
  const strakeMesh = new THREE.Mesh(strake, cream);
  strakeMesh.position.y = 0.63;
  tilt.add(strakeMesh);
  const rail = hullGeometry(1.02, 0.06);
  const railMesh = new THREE.Mesh(rail, greenDark);
  railMesh.position.y = 0.82;
  tilt.add(railMesh);
  // red anti-fouling hint right at the waterline
  const boot = hullGeometry(1.006, 0.05);
  const bootMesh = new THREE.Mesh(boot, mats.toon(0x8f2f2a));
  bootMesh.position.y = 0.04;
  tilt.add(bootMesh);

  // deck floor
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.3), mats.toon(0xd8c9a4));
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.885;
  tilt.add(deck);

  /* ---------------------------------------------------------------- lower deck cabin */
  const lowerCabin = box(1.44, 0.56, 2.72, cream, o, 1.03);
  lowerCabin.position.set(0, 1.17, 0);
  tilt.add(lowerCabin);

  const windowMatLower = mats.basic(0xffffff, { map: mats.windowLowerTex, transparent: true, depthWrite: false });
  const winL = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 0.5), windowMatLower);
  winL.position.set(0.727, 1.14, 0);
  winL.rotation.y = Math.PI / 2;
  tilt.add(winL);
  const winR = winL.clone();
  winR.position.x = -0.727;
  winR.rotation.y = -Math.PI / 2;
  tilt.add(winR);

  // small cabin windows on the bow & stern faces
  const endWinMat = mats.basic(0xffd77a, { transparent: true, opacity: 0.95 });
  for (const zDir of [1, -1]) {
    for (let i = -1; i <= 1; i += 1) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.22), endWinMat);
      w.position.set(i * 0.36, 1.16, zDir * 1.372);
      if (zDir < 0) w.rotation.y = Math.PI;
      tilt.add(w);
    }
  }

  /* ---------------------------------------------------------------- open bow & stern decks */
  for (const zBase of [1.36, -1.36]) {
    const dir = Math.sign(zBase);
    // timber benches
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.3), wood);
    bench.position.set(0, 1.0, zBase + dir * 0.34);
    tilt.add(bench);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.05), wood);
    back.position.set(0, 1.12, zBase + dir * 0.5);
    tilt.add(back);
    // railings: side rails and a pair of posts
    for (const sx of [-1, 1]) {
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.56), white);
      railTop.position.set(sx * 0.68, 1.32, zBase + dir * 0.28);
      tilt.add(railTop);
      const railMid = railTop.clone();
      railMid.position.y = 1.12;
      tilt.add(railMid);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), green);
      post.position.set(sx * 0.68, 1.1, zBase + dir * 0.52);
      tilt.add(post);
    }
    // bow/stern transverse rail
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.05), white);
    cross.position.set(0, 1.32, zBase + dir * 0.62);
    tilt.add(cross);
    const crossMid = cross.clone();
    crossMid.position.y = 1.12;
    tilt.add(crossMid);
  }

  /* ---------------------------------------------------------------- upper deck slab + trims */
  const slab = box(1.6, 0.09, 3.04, cream, o, 1.02);
  slab.position.set(0, 1.5, 0);
  tilt.add(slab);
  const slabTrim = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 3.08), green);
  slabTrim.position.set(0, 1.45, 0);
  tilt.add(slabTrim);

  /* ---------------------------------------------------------------- upper deck cabin */
  const upperCabin = box(1.22, 0.5, 2.16, cream, o, 1.035);
  upperCabin.position.set(0, 1.8, 0);
  tilt.add(upperCabin);

  const windowMatUpper = mats.basic(0xffffff, { map: mats.windowUpperTex, transparent: true, depthWrite: false });
  const uwinL = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.46), windowMatUpper);
  uwinL.position.set(0.617, 1.78, 0);
  uwinL.rotation.y = Math.PI / 2;
  tilt.add(uwinL);
  const uwinR = uwinL.clone();
  uwinR.position.x = -0.617;
  uwinR.rotation.y = -Math.PI / 2;
  tilt.add(uwinR);

  // green pillars along the open upper-deck walkway (both sides, fore and aft of the cabin)
  const pillarGeo = new THREE.BoxGeometry(0.07, 0.42, 0.07);
  const pillarZ = [-1.48, -1.2, 1.2, 1.48];
  for (const sx of [-1, 1]) {
    for (const pz of pillarZ) {
      const p = new THREE.Mesh(pillarGeo, green);
      p.position.set(sx * 0.72, 1.76, pz);
      tilt.add(p);
    }
  }

  /* ---------------------------------------------------------------- roof, bridge & funnel */
  const roof = box(1.42, 0.09, 2.7, roofWhite, o, 1.035);
  roof.position.set(0, 2.1, 0);
  tilt.add(roof);
  const roofGreen = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.045, 2.74), green);
  roofGreen.position.set(0, 2.165, 0);
  tilt.add(roofGreen);

  // wheelhouse at the forward end of the upper deck
  const bridge = box(0.72, 0.26, 0.44, cream, o, 1.05);
  bridge.position.set(0, 2.03, 1.02);
  tilt.add(bridge);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.05), mats.basic(0x9fe0d0));
  bridgeGlass.position.set(0, 2.06, 1.25);
  tilt.add(bridgeGlass);
  // brass ship's wheel motif on the bridge front
  const wheelMotif = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12), brass);
  wheelMotif.position.set(0, 1.98, 1.27);
  tilt.add(wheelMotif);

  // smokestack with green band and dark cap, raked slightly aft
  const funnel = new THREE.Group();
  funnel.position.set(0, 2.16, -0.05);
  funnel.rotation.x = 0.14;
  const stack = outlined(new THREE.CylinderGeometry(0.115, 0.14, 0.52, 14), cream, o, 1.08, 1.03, 1.08);
  stack.position.y = 0.24;
  funnel.add(stack);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.132, 0.13, 14), green);
  band.position.y = 0.33;
  funnel.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.08, 14), charcoal);
  cap.position.y = 0.52;
  funnel.add(cap);
  tilt.add(funnel);

  /* ---------------------------------------------------------------- masts, flags & bunting */
  const mastGeo = new THREE.CylinderGeometry(0.022, 0.03, 1.2, 6);
  const masts: Array<[number, number]> = [
    [1.68, 2.45],
    [-1.62, 2.4],
  ];
  const flagColors = [0xff5a4a, 0xffd24a, 0x4de8ff, 0x7dff9a, 0xff8ad8];
  for (const [mz, mh] of masts) {
    const mast = outlined(mastGeo, cream, o, 1.25, 1.0, 1.25);
    mast.position.set(0, mh - 0.55, mz);
    tilt.add(mast);
    const yard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.03), cream);
    yard.position.set(0, mh - 0.2, mz);
    tilt.add(yard);
    // pennant
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.11), mats.basic(0x1f9b5e, { side: THREE.DoubleSide }));
    flag.position.set(0.1, mh - 0.06, mz);
    tilt.add(flag);
  }
  // bunting between the fore mast and the funnel
  for (let i = 0; i < 6; i += 1) {
    const t = (i + 0.5) / 6;
    const z = 1.68 + (-0.05 - 1.68) * t;
    const sag = Math.sin(t * Math.PI) * 0.16;
    const y = 2.42 - 0.02 * 0 - sag + 0.12 * t;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.06), mats.basic(flagColors[i % flagColors.length], { side: THREE.DoubleSide }));
    f.position.set(0, y, z);
    f.rotation.z = Math.PI / 4;
    tilt.add(f);
  }

  /* ---------------------------------------------------------------- life buoys (instanced orange rings) */
  const buoyGeo = new THREE.TorusGeometry(0.1, 0.032, 6, 14);
  const buoyMat = mats.toon(0xff7a2f, { emissive: 0x3a1404 });
  const buoyPositions: Array<[number, number, number, number]> = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      buoyPositions.push([sx * 0.62, 1.62, -0.95 + i * 0.38, sx]);
    }
    for (let i = 0; i < 2; i += 1) {
      buoyPositions.push([sx * 0.5, 0.72, -1.3 + i * 0.34, sx]);
    }
  }
  const buoys = new THREE.InstancedMesh(buoyGeo, buoyMat, buoyPositions.length);
  const dummy = new THREE.Object3D();
  buoyPositions.forEach(([bx, by, bz, sx], i) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.setScalar(sx > 0 ? 1 : 1);
    dummy.updateMatrix();
    buoys.setMatrixAt(i, dummy.matrix);
  });
  buoys.instanceMatrix.needsUpdate = true;
  buoys.frustumCulled = false;
  tilt.add(buoys);

  /* ---------------------------------------------------------------- black fenders on the hull */
  const tyreGeo = new THREE.TorusGeometry(0.1, 0.05, 6, 12);
  const tyres = new THREE.InstancedMesh(tyreGeo, mats.toon(0x1b1f27), 6);
  let ti = 0;
  for (const sx of [-1, 1]) {
    for (const tz of [0.7, 0, -0.7]) {
      dummy.position.set(sx * 0.82, 0.46, tz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      tyres.setMatrixAt(ti, dummy.matrix);
      ti += 1;
    }
  }
  tyres.instanceMatrix.needsUpdate = true;
  tyres.frustumCulled = false;
  tilt.add(tyres);

  /* ---------------------------------------------------------------- nav lights + glows */
  const navSprites: THREE.Sprite[] = [];
  const addLight = (color: number, x: number, y: number, z: number, glowColor: number, size: number) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mats.basic(color));
    bulb.position.set(x, y, z);
    tilt.add(bulb);
    const s = new THREE.Sprite(mats.glowSprite(glowColor, 0.85));
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    tilt.add(s);
    navSprites.push(s);
  };
  addLight(0xff3b30, -0.68, 2.0, 0.78, 0xff4a3a, 0.5); // port
  addLight(0x35e06a, 0.68, 2.0, 0.78, 0x45ff7a, 0.5); // starboard
  addLight(0xfff2c0, 0, 2.98, 1.68, 0xfff0c0, 0.55); // masthead
  addLight(0xfff2c0, 0, 2.52, -1.62, 0xfff0c0, 0.42); // stern

  // warm window spill sprites on the pier-facing side
  const lampGlow: THREE.Sprite[] = [];
  for (const gx of [-0.75, 0.75]) {
    const g = new THREE.Sprite(mats.glowSprite(0xffb14d, 0.3));
    g.position.set(gx, 1.35, 0.1);
    g.scale.set(1.9, 1.15, 1);
    tilt.add(g);
    lampGlow.push(g);
  }

  /* ---------------------------------------------------------------- name bands on the bow shoulders */
  const nameMat = mats.basic(0x143b2c, { map: mats.ferryNameTex, transparent: true, depthWrite: false });
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.15), nameMat);
    plate.position.set(sx * 0.812, 0.72, 0.42);
    plate.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    tilt.add(plate);
  }

  return { group, tilt, navSprites, lampGlow, funnelTop: new THREE.Vector3(0, 2.74, -0.13) };
}
