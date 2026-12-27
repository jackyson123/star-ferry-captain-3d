import * as THREE from "three";
import {
  BERTH_HALF_WIDTH,
  PIER_FRONT_Z,
  PIER_HALF_WIDTH,
  SLOT_BACK_Z,
} from "@/lib/game/constants";
import { Mats } from "@/lib/scene/materials";
import { signTexture } from "@/lib/scene/textures";

export interface PierRig {
  group: THREE.Group;
  /** Tinted approach-zone material laid on the water in front of the berth. */
  zoneMat: THREE.MeshBasicMaterial;
  zoneGlowMat: THREE.MeshBasicMaterial;
  /** Lamp glow sprites (brightened at night). */
  lampSprites: THREE.Sprite[];
  lampBulbMat: THREE.MeshBasicMaterial;
  windowMats: THREE.MeshBasicMaterial[];
}

function outlined(geo: THREE.BufferGeometry, mat: THREE.Material, outline: THREE.Material, s = 1.03): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, mat));
  const shell = new THREE.Mesh(geo, outline);
  shell.scale.setScalar(s);
  g.add(shell);
  return g;
}

function box(w: number, h: number, d: number, mat: THREE.Material, outline: THREE.Material, s = 1.03): THREE.Group {
  return outlined(new THREE.BoxGeometry(w, h, d), mat, outline, s);
}

/** Hipped roof: 4-sided cylinder (pyramid frustum) stretched to w × h × d. */
function hipRoof(w: number, h: number, d: number, mat: THREE.Material, outline: THREE.Material): THREE.Group {
  const geo = new THREE.CylinderGeometry(0.36, 1, 1, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(w / Math.SQRT2, h, d / Math.SQRT2);
  return outlined(geo, mat, outline, 1.025);
}

/** Build the Tsim Sha Tsui Star Ferry Pier, its clock tower and the flanking promenade. */
export function buildPier(mats: Mats): PierRig {
  const group = new THREE.Group();
  group.name = "tst-pier";
  const o = mats.outline;

  const concrete = mats.toon(0xb9ad96);
  const concreteDark = mats.toon(0x8f8571);
  const cream = mats.toon(0xf3ead2);
  const roofGreen = mats.toon(0x1f8062);
  const roofGreenDark = mats.toon(0x145c45);
  const timber = mats.toon(0x7a5632);
  const timberDark = mats.toon(0x4d3620);
  const iron = mats.toon(0x2a3240);
  const rubber = mats.toon(0x1e232c);
  const leaf = mats.toon(0x2f9a5c);
  const leafDark = mats.toon(0x1f7345);
  const trunk = mats.toon(0x6b4a2c);

  const half = PIER_HALF_WIDTH; // 12.5
  const slotHalf = BERTH_HALF_WIDTH; // 2.75
  const front = PIER_FRONT_Z; // -10.9
  const back = -19.6;
  const depth = back - front; // negative
  const deckTop = 0.95;
  const deckH = 0.55;

  /* ---------------------------------------------------------------- deck slab (pier wings + centre back) */
  const wingW = half - slotHalf;
  for (const sx of [-1, 1]) {
    const wing = box(wingW, deckH, Math.abs(depth), concrete, o, 1.008);
    wing.position.set(sx * (slotHalf + wingW / 2), deckTop - deckH / 2, (front + back) / 2);
    group.add(wing);
    // stone coping along the water edge
    const coping = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.1, 0.24), concreteDark);
    coping.position.set(sx * (slotHalf + wingW / 2), deckTop + 0.02, front + 0.12);
    group.add(coping);
  }
  const centreBackDepth = Math.abs(SLOT_BACK_Z - back);
  const centreBack = box(slotHalf * 2, deckH, centreBackDepth, concrete, o, 1.01);
  centreBack.position.set(0, deckTop - deckH / 2, SLOT_BACK_Z + depth * 0 - centreBackDepth / 2);
  group.add(centreBack);

  /* ---------------------------------------------------------------- timber pilings & fender logs (instanced) */
  const dummy = new THREE.Object3D();
  const pilingPos: Array<[number, number, number]> = [];
  const pilingR = 0.17;
  const pilingStep = 0.62;
  // front face pilings left & right of the slot
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? slotHalf + 0.35 : -half + 0.35;
    const x1 = sx > 0 ? half - 0.35 : -slotHalf - 0.35;
    for (let x = x0; x <= x1 + 1e-6; x += pilingStep) pilingPos.push([x, 0.0, front - 0.12]);
  }
  // slot side & corner pilings
  for (let z = front - 0.2; z >= SLOT_BACK_Z + 0.2; z -= 0.75) {
    pilingPos.push([-slotHalf - 0.14, 0.0, z]);
    pilingPos.push([slotHalf + 0.14, 0.0, z]);
  }
  for (let x = -slotHalf + 0.3; x <= slotHalf - 0.3 + 1e-6; x += 0.7) pilingPos.push([x, 0.0, SLOT_BACK_Z - 0.14]);

  const pilingGeo = new THREE.CylinderGeometry(pilingR, pilingR * 1.06, 1.5, 8);
  const pilings = new THREE.InstancedMesh(pilingGeo, timberDark, pilingPos.length);
  pilingPos.forEach(([px, py, pz], i) => {
    dummy.position.set(px, py + 0.2, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1 + ((i * 37) % 7) * 0.035, 1);
    dummy.updateMatrix();
    pilings.setMatrixAt(i, dummy.matrix);
  });
  pilings.instanceMatrix.needsUpdate = true;
  pilings.frustumCulled = false;
  group.add(pilings);

  // horizontal timber rubbing logs along the front wall (leave the slot open)
  for (const sx of [-1, 1]) {
    const cx = sx * (slotHalf + (half - slotHalf) / 2);
    for (const ly of [0.42, 0.7]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, half - slotHalf - 0.1, 8), timber);
      log.rotation.z = Math.PI / 2;
      log.position.set(cx, ly, front - 0.03);
      group.add(log);
    }
  }
  // rubber bumper pads lining the slot walls + back wall
  for (const sx of [-1, 1]) {
    for (const bz of [front - 0.45, front - 1.35, front - 2.25]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.55), rubber);
      pad.position.set(sx * (slotHalf - 0.06), 0.42, bz);
      group.add(pad);
    }
  }
  const backPad = new THREE.Mesh(new THREE.BoxGeometry(slotHalf * 2 - 0.2, 0.5, 0.18), rubber);
  backPad.position.set(0, 0.42, SLOT_BACK_Z + 0.08);
  group.add(backPad);
  // boarding bridge across the back of the slot
  const gangway = new THREE.Mesh(new THREE.BoxGeometry(slotHalf * 2 - 0.1, 0.1, 0.62), timber);
  gangway.position.set(0, deckTop + 0.02, SLOT_BACK_Z + 0.36);
  group.add(gangway);

  /* ---------------------------------------------------------------- two green-roofed pavilions */
  const windowMats: THREE.MeshBasicMaterial[] = [];
  const winMat = mats.basic(0xffd98a, { map: mats.windowLowerTex, transparent: true, depthWrite: false });
  windowMats.push(winMat);
  const pavCentreX = slotHalf + wingW / 2;
  for (const sx of [-1, 1]) {
    const px = sx * pavCentreX;
    const pz = -16.2;
    // plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(wingW - 0.25, 0.14, 6.6), concreteDark);
    plinth.position.set(px, deckTop + 0.07, pz);
    group.add(plinth);
    // inner hall
    const hall = box(wingW - 0.8, 1.0, 4.2, cream, o, 1.02);
    hall.position.set(px, deckTop + 0.65, pz - 0.6);
    group.add(hall);
    // warm windows on the water-facing side of the hall
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(wingW - 1.2, 0.62), winMat);
    wf.position.set(px, deckTop + 0.68, pz - 0.6 + 2.11);
    group.add(wf);
    // hall window toward the berth slot
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), winMat);
    ws.position.set(px - sx * ((wingW - 0.8) / 2 + 0.01), deckTop + 0.68, pz - 0.6);
    ws.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(ws);
    // front colonnade: four white columns carrying the roof edge
    for (let i = 0; i < 4; i += 1) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.05, 8), cream);
      col.position.set(px - (wingW - 1.1) / 2 + (i * (wingW - 1.1)) / 3, deckTop + 0.52, front - 1.5);
      group.add(col);
    }
    // beam across the columns
    const beam = new THREE.Mesh(new THREE.BoxGeometry(wingW - 0.3, 0.14, 0.2), cream);
    beam.position.set(px, deckTop + 1.08, front - 1.5);
    group.add(beam);
    // hipped green roof
    const roof = hipRoof(wingW + 0.1, 0.92, 6.6, roofGreen, o);
    roof.position.set(px, deckTop + 1.55, pz - 1.5 + 3.3);
    group.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(wingW * 0.36, 0.09, 6.2), roofGreenDark);
    ridge.position.set(px, deckTop + 2.04, pz);
    group.add(ridge);
    // roof finial
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), roofGreenDark);
    finial.position.set(px, deckTop + 2.12, pz);
    group.add(finial);
  }

  // hanging signboards on the pavilion fronts
  const signL = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.52),
    mats.basic(0xffffff, { map: signTexture("尖沙咀碼頭", "TSIM SHA TSUI PIER", { width: 512, height: 100 }), transparent: true }),
  );
  signL.position.set(-pavCentreX, deckTop + 1.12, front - 1.38);
  group.add(signL);
  const signR = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.52),
    mats.basic(0xffffff, { map: signTexture("天星小輪", "STAR FERRY · SINCE 1888", { width: 512, height: 100, bg: "#0f3b2a", fg: "#ffe9b0", border: "#ffd24a" }), transparent: true }),
  );
  signR.position.set(pavCentreX, deckTop + 1.12, front - 1.38);
  group.add(signR);

  /* ---------------------------------------------------------------- clock tower */
  const tower = new THREE.Group();
  tower.position.set(0, 0, -15.6);
  const shaft = box(1.2, 4.1, 1.2, cream, o, 1.02);
  shaft.position.y = deckTop + 2.05;
  tower.add(shaft);
  for (const by of [deckTop + 1.5, deckTop + 3.35]) {
    const bandM = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 1.28), roofGreen);
    bandM.position.y = by;
    tower.add(bandM);
  }
  const clockMat = mats.basic(0xffffff, { map: mats.clockTex });
  const clockFaces: Array<[number, number, number, number]> = [
    [0, 1, 0.615, 0],
    [0.615, 0, 1, Math.PI / 2],
    [-0.615, 0, 1, -Math.PI / 2],
  ];
  for (const [tx, tz, , ry] of clockFaces) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), clockMat);
    face.position.set(tx, deckTop + 3.95, tz === 1 ? 0.615 : tz);
    face.rotation.y = ry;
    tower.add(face);
  }
  const towerCapGeo = new THREE.ConeGeometry(0.98, 1.0, 4);
  towerCapGeo.rotateY(Math.PI / 4);
  const towerCap = outlined(towerCapGeo, roofGreenDark, o, 1.03);
  towerCap.position.y = deckTop + 4.6;
  tower.add(towerCap);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.7, 6), roofGreenDark);
  spire.position.y = deckTop + 5.4;
  tower.add(spire);
  const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mats.basic(0xffd24a));
  spireBall.position.y = deckTop + 5.76;
  tower.add(spireBall);
  group.add(tower);

  /* ---------------------------------------------------------------- promenade details: railing, lamps, trees */
  const lampSprites: THREE.Sprite[] = [];
  const lampBulbMat = mats.basic(0xfff0c0);
  const railPostGeo = new THREE.BoxGeometry(0.05, 0.5, 0.05);
  const railPosts: Array<[number, number]> = [];
  for (const sx of [-1, 1]) {
    const xa = sx > 0 ? 6.75 : -11.9;
    const xb = sx > 0 ? 11.9 : -6.75;
    for (let x = xa; x <= xb + 1e-6; x += 0.62) railPosts.push([x, front - 0.22]);
  }
  const railMesh = new THREE.InstancedMesh(railPostGeo, iron, railPosts.length);
  railPosts.forEach(([rx, rz], i) => {
    dummy.position.set(rx, deckTop + 0.27, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    railMesh.setMatrixAt(i, dummy.matrix);
  });
  railMesh.instanceMatrix.needsUpdate = true;
  railMesh.frustumCulled = false;
  group.add(railMesh);
  for (const sx of [-1, 1]) {
    const xa = sx > 0 ? 6.75 : -11.9;
    const xb = sx > 0 ? 11.9 : -6.75;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(xb - xa + 0.3, 0.06, 0.07), iron);
    rail.position.set((xa + xb) / 2, deckTop + 0.52, front - 0.22);
    group.add(rail);
  }

  // lamp posts along the quay
  const lampPositions: Array<[number, number]> = [
    [-7.4, -12.2],
    [-10.8, -12.2],
    [7.4, -12.2],
    [10.8, -12.2],
  ];
  for (const [lx, lz] of lampPositions) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.1, 8), iron);
    post.position.set(lx, deckTop + 1.05, lz);
    group.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), iron);
    arm.position.set(lx, deckTop + 2.08, lz + 0.12);
    group.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampBulbMat);
    bulb.position.set(lx, deckTop + 1.98, lz + 0.26);
    group.add(bulb);
    const glow = new THREE.Sprite(mats.glowSprite(0xffc46b, 0.55));
    glow.position.set(lx, deckTop + 1.98, lz + 0.26);
    glow.scale.set(1.5, 1.5, 1);
    group.add(glow);
    lampSprites.push(glow);
  }

  // trees on the quay wings
  const treePos: Array<[number, number, number]> = [
    [-9.2, 1.0, -16.2],
    [-11.2, 0.85, -14.0],
    [9.2, 1.0, -16.2],
    [11.1, 0.85, -14.0],
  ];
  for (const [tx, ts, tz] of treePos) {
    const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.3 * ts, 7), trunk);
    trunkMesh.position.set(tx, deckTop + 0.65 * ts, tz);
    group.add(trunkMesh);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62 * ts, 0), leaf);
    crown.position.set(tx, deckTop + 1.55 * ts, tz);
    crown.rotation.set(0.4, tx, 0.2);
    group.add(crown);
    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 * ts, 0), leafDark);
    crown2.position.set(tx + 0.3, deckTop + 1.32 * ts, tz + 0.25);
    crown2.rotation.set(0.9, tx * 0.5, 0.4);
    group.add(crown2);
  }

  // benches on the quay
  for (const bx of [-8.3, 8.3]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.32), timber);
    seat.position.set(bx, deckTop + 0.36, -13.6);
    group.add(seat);
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.06), timber);
    backRest.position.set(bx, deckTop + 0.55, -13.78);
    group.add(backRest);
  }

  /* ---------------------------------------------------------------- berth approach zone on the water */
  const zoneMat = new THREE.MeshBasicMaterial({
    map: mats.zoneTex,
    color: 0xffcf4a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
  });
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(slotHalf * 2, 5.2), zoneMat);
  zone.rotation.x = -Math.PI / 2;
  zone.position.set(0, 0.04, front + 2.8);
  zone.renderOrder = 4;
  group.add(zone);

  const zoneGlowMat = new THREE.MeshBasicMaterial({
    map: mats.glowTex,
    color: 0xffcf4a,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const zoneGlow = new THREE.Mesh(new THREE.PlaneGeometry(slotHalf * 2 + 3.2, 6.6), zoneGlowMat);
  zoneGlow.rotation.x = -Math.PI / 2;
  zoneGlow.position.set(0, 0.03, front + 2.8);
  zoneGlow.renderOrder = 3;
  group.add(zoneGlow);

  // yellow/black bollard markers at the slot mouth
  for (const sx of [-1, 1]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.7, 10), mats.toon(0xffd24a));
    bollard.position.set(sx * (slotHalf + 0.18), 0.4, front + 0.05);
    group.add(bollard);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), rubber);
    cap.position.set(sx * (slotHalf + 0.18), 0.78, front + 0.05);
    group.add(cap);
  }

  // keep diagnostics happy about the slot corner constants
  void BERTH_HALF_WIDTH;
  void SLOT_BACK_Z;

  return { group, zoneMat, zoneGlowMat, lampSprites, lampBulbMat, windowMats };
}
