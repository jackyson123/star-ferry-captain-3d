import * as THREE from "three";
import { Mats } from "@/lib/scene/materials";

export interface FerryRig {
  /** World transform: position (x, 0, z) + rotation.y = heading. */
  group: THREE.Group;
  /** Child that gets the gentle wave bob / roll / pitch so gameplay transforms stay clean. */
  tilt: THREE.Group;
  /** Navigation light glow sprites (port, starboard, masthead, stern). */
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

/** A rounded gunwale rail following the hull outline (bevelled timber/brass capping rail). */
function gunwaleRail(scale: number, tube: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const shape = hullShape(scale);
  const p = shape.getPoints(40);
  for (const v of p) pts.push(new THREE.Vector3(v.x, 0, -v.y));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, 72, tube, 6, true);
}

/**
 * The iconic green-and-white Star Ferry: PBR painted steel hull with bevelled gunwale rails,
 * double-deck timber cabins, glowing cabin windows, lifeboats on davits, rows of orange life
 * buoys, brass brightwork, a white smokestack, masts and nav lights.
 * Local frame: bow +Z, starboard +X, waterline y = 0.
 */
export function buildFerry(mats: Mats): FerryRig {
  const group = new THREE.Group();
  group.name = "star-ferry";
  const tilt = new THREE.Group();
  tilt.name = "star-ferry-tilt";
  group.add(tilt);

  const o = mats.outline;
  const green = mats.pbr("hullGreen", 0x1c6e46);
  const greenDark = mats.pbr("hullGreen", 0x134d32);
  const cream = mats.pbr("hullCream", 0xf6f1e2);
  const roofWhite = mats.pbr("hullCream", 0xfbf7ea);
  const wood = mats.pbr("weatheredWood", 0xa06a3c);
  const brass = mats.pbr("brass", 0xc9a24a, { clearcoat: 0.7 });
  const charcoal = mats.pbr("rubber", 0x22262e);
  const white = mats.pbr("hullCream", 0xffffff);
  const deckSteel = mats.pbr("deckSteel", 0x9aa6b2);
  const rubber = mats.pbr("rubber", 0x1b1f27);
  const dummy = new THREE.Object3D();

  /* ---------------------------------------------------------------- lower hull (PBR painted steel) */
  const hull = outlined(hullGeometry(1, 0.56), green, o, 1.03, 1.04, 1.025);
  hull.position.y = 0.08;
  tilt.add(hull);

  // white strake, green rubbing rail above it and red anti-fouling boot
  const strakeMesh = new THREE.Mesh(hullGeometry(1.012, 0.2), cream);
  strakeMesh.position.y = 0.63;
  tilt.add(strakeMesh);
  const railMesh = new THREE.Mesh(hullGeometry(1.02, 0.06), greenDark);
  railMesh.position.y = 0.82;
  tilt.add(railMesh);
  const bootMesh = new THREE.Mesh(hullGeometry(1.006, 0.05), mats.pbr("hullGreen", 0x8f2f2a));
  bootMesh.position.y = 0.04;
  tilt.add(bootMesh);

  // bevelled gunwale capping rail (brass-capped timber) + rubber rubbing strake
  const capRail = new THREE.Mesh(gunwaleRail(1.035, 0.035), wood);
  capRail.position.y = 0.9;
  tilt.add(capRail);
  const rubRail = new THREE.Mesh(gunwaleRail(1.022, 0.028), rubber);
  rubRail.position.y = 0.52;
  tilt.add(rubRail);

  // deck floor (weathered timber planks)
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.3), mats.pbr("weatheredWood", 0xd8c9a4, { repeat: [1, 3] }));
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.885;
  tilt.add(deck);

  // brass mooring bollards on the bow and stern decks
  const bollardGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8);
  const bollards = new THREE.InstancedMesh(bollardGeo, brass, 4);
  [
    [-0.42, 0.97, 1.78],
    [0.42, 0.97, 1.78],
    [-0.42, 0.97, -1.78],
    [0.42, 0.97, -1.78],
  ].forEach(([bx, by, bz], i) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollards.setMatrixAt(i, dummy.matrix);
  });
  bollards.instanceMatrix.needsUpdate = true;
  bollards.frustumCulled = false;
  tilt.add(bollards);

  /* ---------------------------------------------------------------- lower deck cabin */
  const lowerCabin = box(1.44, 0.56, 2.72, cream, o, 1.03);
  lowerCabin.position.set(0, 1.17, 0);
  tilt.add(lowerCabin);
  // eves trim along the cabin roofline
  const eave = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 2.8), greenDark);
  eave.position.set(0, 1.46, 0);
  tilt.add(eave);

  const windowMatLower = mats.basic(0xffffff, { map: mats.windowLowerTex, transparent: true, depthWrite: false, hdr: 1.9 });
  const winL = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 0.5), windowMatLower);
  winL.position.set(0.727, 1.14, 0);
  winL.rotation.y = Math.PI / 2;
  tilt.add(winL);
  const winR = winL.clone();
  winR.position.x = -0.727;
  winR.rotation.y = -Math.PI / 2;
  tilt.add(winR);

  const endWinMat = mats.basic(0xffd77a, { transparent: true, opacity: 0.95, hdr: 1.7 });
  for (const zDir of [1, -1]) {
    for (let i = -1; i <= 1; i += 1) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.22), endWinMat);
      w.position.set(i * 0.36, 1.16, zDir * 1.372);
      if (zDir < 0) w.rotation.y = Math.PI;
      tilt.add(w);
    }
  }
  // timber window mullions along both cabin sides (instanced)
  const mullionGeo = new THREE.BoxGeometry(0.03, 0.52, 0.035);
  const mullions = new THREE.InstancedMesh(mullionGeo, greenDark, 18);
  let mi = 0;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      dummy.position.set(sx * 0.735, 1.14, -1.16 + i * 0.29);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mullions.setMatrixAt(mi, dummy.matrix);
      mi += 1;
    }
  }
  mullions.instanceMatrix.needsUpdate = true;
  mullions.frustumCulled = false;
  tilt.add(mullions);

  /* ---------------------------------------------------------------- open bow & stern decks with bench rows */
  for (const zBase of [1.36, -1.36]) {
    const dir = Math.sign(zBase);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.3), wood);
    bench.position.set(0, 1.0, zBase + dir * 0.34);
    tilt.add(bench);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.05), wood);
    back.position.set(0, 1.12, zBase + dir * 0.5);
    tilt.add(back);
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
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.05), white);
    cross.position.set(0, 1.32, zBase + dir * 0.62);
    tilt.add(cross);
    const crossMid = cross.clone();
    crossMid.position.y = 1.12;
    tilt.add(crossMid);
  }

  /* ---------------------------------------------------------------- upper deck slab, trim & deck benches */
  const slab = box(1.6, 0.09, 3.04, cream, o, 1.02);
  slab.position.set(0, 1.5, 0);
  tilt.add(slab);
  const slabTrim = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 3.08), green);
  slabTrim.position.set(0, 1.45, 0);
  tilt.add(slabTrim);
  // upper-deck timber slatted floor
  const upperFloor = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.96), mats.pbr("weatheredWood", 0xb89a6a, { repeat: [1, 3] }));
  upperFloor.rotation.x = -Math.PI / 2;
  upperFloor.position.set(0, 1.552, 0);
  tilt.add(upperFloor);

  // rows of open-air bench seats on the upper deck (instanced slats)
  const seatGeo = new THREE.BoxGeometry(0.42, 0.05, 0.2);
  const seats = new THREE.InstancedMesh(seatGeo, mats.pbr("weatheredWood", 0x9a6a3e), 8);
  let si = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1.15, -0.7, 0.7, 1.15]) {
      dummy.position.set(sx * 0.52, 1.64, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seats.setMatrixAt(si, dummy.matrix);
      si += 1;
    }
  }
  seats.instanceMatrix.needsUpdate = true;
  seats.frustumCulled = false;
  tilt.add(seats);
  // seat backrests
  const backSeats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.14, 0.03), wood, 8);
  si = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1.15, -0.7, 0.7, 1.15]) {
      dummy.position.set(sx * 0.52, 1.72, sz - Math.sign(sz) * 0.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      backSeats.setMatrixAt(si, dummy.matrix);
      si += 1;
    }
  }
  backSeats.instanceMatrix.needsUpdate = true;
  backSeats.frustumCulled = false;
  tilt.add(backSeats);

  /* ---------------------------------------------------------------- upper deck cabin */
  const upperCabin = box(1.22, 0.5, 2.16, cream, o, 1.035);
  upperCabin.position.set(0, 1.8, 0);
  tilt.add(upperCabin);
  const windowMatUpper = mats.basic(0xffffff, { map: mats.windowUpperTex, transparent: true, depthWrite: false, hdr: 1.9 });
  const uwinL = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.46), windowMatUpper);
  uwinL.position.set(0.617, 1.78, 0);
  uwinL.rotation.y = Math.PI / 2;
  tilt.add(uwinL);
  const uwinR = uwinL.clone();
  uwinR.position.x = -0.617;
  uwinR.rotation.y = -Math.PI / 2;
  tilt.add(uwinR);

  const pillarGeo = new THREE.BoxGeometry(0.07, 0.42, 0.07);
  const pillarZ = [-1.48, -1.2, 1.2, 1.48];
  for (const sx of [-1, 1]) {
    for (const pz of pillarZ) {
      const p = new THREE.Mesh(pillarGeo, green);
      p.position.set(sx * 0.72, 1.76, pz);
      tilt.add(p);
    }
  }

  /* ---------------------------------------------------------------- roof, bridge, funnel */
  const roof = box(1.42, 0.09, 2.7, roofWhite, o, 1.035);
  roof.position.set(0, 2.1, 0);
  tilt.add(roof);
  const roofGreen = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.045, 2.74), green);
  roofGreen.position.set(0, 2.165, 0);
  tilt.add(roofGreen);

  // detailed wheelhouse at the forward end of the upper deck
  const bridge = box(0.72, 0.28, 0.46, cream, o, 1.05);
  bridge.position.set(0, 2.04, 1.02);
  tilt.add(bridge);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.05), mats.basic(0x9fe0d0, { hdr: 2.1 }));
  bridgeGlass.position.set(0, 2.07, 1.255);
  tilt.add(bridgeGlass);
  for (const sx of [-1, -0.33, 0.33, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.03), greenDark);
    bar.position.set(sx * 0.32, 2.07, 1.262);
    tilt.add(bar);
  }
  const wheelMotif = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12), brass);
  wheelMotif.position.set(0, 1.97, 1.28);
  tilt.add(wheelMotif);
  // radar scanner + searchlight on the bridge roof
  const radarPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.22, 6), white);
  radarPost.position.set(0, 2.3, 1.02);
  tilt.add(radarPost);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.07), deckSteel);
  radarBar.position.set(0, 2.42, 1.02);
  tilt.add(radarBar);
  const searchlight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mats.basic(0xfff6d8, { hdr: 2.4 }));
  searchlight.position.set(0.24, 2.22, 1.2);
  tilt.add(searchlight);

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

  /* ---------------------------------------------------------------- lifeboats on davits (port & starboard) */
  for (const sx of [-1, 1]) {
    const lb = new THREE.Group();
    const hullGeo = new THREE.CapsuleGeometry(0.085, 0.34, 4, 8);
    hullGeo.rotateZ(Math.PI / 2);
    const hullM = outlined(hullGeo, mats.pbr("hullCream", 0xff7a2f, { roughness: 0.6, metalness: 0.2 }), o, 1.06, 1.06, 1.06);
    lb.add(hullM);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.09), wood);
    inner.position.y = 0.075;
    lb.add(inner);
    lb.position.set(sx * 0.6, 1.82, -0.62);
    tilt.add(lb);
    // davits (small crane arms)
    for (const dz of [-0.16, 0.16]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), deckSteel);
      arm.position.set(sx * 0.72, 1.92, -0.62 + dz);
      arm.rotation.z = sx * 0.35;
      tilt.add(arm);
    }
  }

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
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.11), mats.basic(0x1f9b5e, { side: THREE.DoubleSide, hdr: 1.3 }));
    flag.position.set(0.1, mh - 0.06, mz);
    tilt.add(flag);
  }
  for (let i = 0; i < 6; i += 1) {
    const t = (i + 0.5) / 6;
    const z = 1.68 + (-0.05 - 1.68) * t;
    const sag = Math.sin(t * Math.PI) * 0.16;
    const y = 2.42 - sag + 0.12 * t;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.06), mats.basic(flagColors[i % flagColors.length], { side: THREE.DoubleSide, hdr: 1.3 }));
    f.position.set(0, y, z);
    f.rotation.z = Math.PI / 4;
    tilt.add(f);
  }

  /* ---------------------------------------------------------------- life buoys (instanced orange rings) */
  const buoyGeo = new THREE.TorusGeometry(0.1, 0.032, 6, 14);
  const buoyMat = mats.pbr("hullCream", 0xff7a2f, { roughness: 0.6, metalness: 0.1, emissive: 0x3a1404, emissiveIntensity: 0.4 });
  const buoyPositions: Array<[number, number, number, number]> = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) buoyPositions.push([sx * 0.62, 1.62, -0.95 + i * 0.38, sx]);
    for (let i = 0; i < 2; i += 1) buoyPositions.push([sx * 0.5, 0.72, -1.3 + i * 0.34, sx]);
  }
  const buoys = new THREE.InstancedMesh(buoyGeo, buoyMat, buoyPositions.length);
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
  const tyres = new THREE.InstancedMesh(tyreGeo, rubber, 6);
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

  /* ---------------------------------------------------------------- nav lights + glows (HDR for bloom) */
  const navSprites: THREE.Sprite[] = [];
  const addLight = (color: number, x: number, y: number, z: number, glowColor: number, size: number) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mats.basic(color, { hdr: 2.6 }));
    bulb.position.set(x, y, z);
    tilt.add(bulb);
    const s = new THREE.Sprite(mats.glowSprite(glowColor, 0.9, mats.glowTex, 1.7));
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
  const nameMat = mats.basic(0x143b2c, { map: mats.ferryNameTex, transparent: true, depthWrite: false, hdr: 1.4 });
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.15), nameMat);
    plate.position.set(sx * 0.812, 0.72, 0.42);
    plate.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    tilt.add(plate);
  }

  return { group, tilt, navSprites, lampGlow, funnelTop: new THREE.Vector3(0, 2.74, -0.13) };
}
