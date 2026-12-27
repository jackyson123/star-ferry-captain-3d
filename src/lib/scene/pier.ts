import * as THREE from "three";
import {
  BERTH_CENTRES,
  BERTH_GAP,
  BERTH_HALF_WIDTH,
  BERTH_OUTER,
  PIER_FRONT_Z,
  PIER_HALF_WIDTH,
  SLOT_BACK_Z,
} from "@/lib/game/constants";
import { Mats } from "@/lib/scene/materials";
import { berthMarkerTexture, neonSignTexture, signTexture } from "@/lib/scene/textures";

export interface PierRig {
  group: THREE.Group;
  /** Tinted approach-zone material laid on the water in front of each berth. */
  zoneMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  zoneGlowMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  /** Round "1號泊位 / 2號泊位" badges floating over each berth (own materials for tinting). */
  badgeSprites: [THREE.Sprite, THREE.Sprite];
  badgeMats: [THREE.SpriteMaterial, THREE.SpriteMaterial];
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

/** Build the Tsim Sha Tsui Star Ferry Pier with its twin berths (1號 / 2號), clock tower and promenade. */
export function buildPier(mats: Mats): PierRig {
  const group = new THREE.Group();
  group.name = "tst-pier";
  const o = mats.outline;

  /* ----- PBR material palette ----- */
  const concrete = mats.pbr("concrete", 0xb8ab92, { repeat: [3, 1] });
  const concreteDark = mats.pbr("concrete", 0x8f8571, { repeat: [2, 1] });
  const cream = mats.pbr("hullCream", 0xf3ead2);
  const roofGreen = mats.pbr("roofTile", 0x2aa377, { repeat: [2, 1] });
  const roofGreenDark = mats.pbr("roofTile", 0x1a7a5a, { repeat: [2, 1] });
  const timber = mats.pbr("weatheredWood", 0x9a7448);
  const timberDark = mats.pbr("weatheredWood", 0x5a4028, { repeat: [1, 2] });
  const iron = mats.pbr("deckSteel", 0x3a4453, { roughness: 0.9, metalness: 0.85 });
  const rubber = mats.pbr("rubber", 0x1e232c);
  const leaf = mats.toon(0x2f9a5c);
  const leafDark = mats.toon(0x1f7345);
  const trunk = mats.pbr("weatheredWood", 0x6b4a2c, { repeat: [1, 2] });

  const half = PIER_HALF_WIDTH; // 12.5
  const slotHalf = BERTH_HALF_WIDTH; // 2.6
  const outer = BERTH_OUTER; // 5.65
  const gap = BERTH_GAP; // 0.9
  const front = PIER_FRONT_Z; // -10.9
  const back = -19.6;
  const deckTop = 0.95;
  const deckH = 0.55;

  /* ---------------------------------------------------------------- deck slabs: wings, centre back, divider pontoon */
  const wingW = half - outer; // 6.85
  for (const sx of [-1, 1]) {
    const wing = box(wingW, deckH, Math.abs(back - front), concrete, o, 1.01);
    wing.position.set(sx * (outer + wingW / 2), deckTop - deckH / 2, (front + back) / 2);
    group.add(wing);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.1, 0.24), concreteDark);
    coping.position.set(sx * (outer + wingW / 2), deckTop + 0.02, front + 0.12);
    group.add(coping);
  }
  // centre back deck behind both berth slots
  const backDepth = Math.abs(SLOT_BACK_Z - back);
  const centreBack = box(outer * 2, deckH, backDepth, concrete, o, 1.01);
  centreBack.position.set(0, deckTop - deckH / 2, SLOT_BACK_Z - backDepth / 2);
  group.add(centreBack);
  // central pontoon between berth 1 and berth 2
  const dividerDepth = Math.abs(SLOT_BACK_Z - front);
  const divider = box(gap, deckH, dividerDepth, concrete, o, 1.02);
  divider.position.set(0, deckTop - deckH / 2, (front + SLOT_BACK_Z) / 2);
  group.add(divider);
  const dividerCap = new THREE.Mesh(new THREE.BoxGeometry(gap + 0.06, 0.08, dividerDepth + 0.04), concreteDark);
  dividerCap.position.set(0, deckTop + 0.02, (front + SLOT_BACK_Z) / 2);
  group.add(dividerCap);

  /* ---------------------------------------------------------------- timber pilings (instanced) */
  const dummy = new THREE.Object3D();
  const pilingPos: Array<[number, number, number]> = [];
  const pilingStep = 0.6;
  for (const sx of [-1, 1]) {
    // front face of both wings
    for (let x = outer + 0.35; x <= half - 0.35 + 1e-6; x += pilingStep) {
      pilingPos.push([sx * x, 0.0, front - 0.12]);
      pilingPos.push([sx * x, 0.0, back + 0.2]);
    }
    // outer wall of each berth slot
    for (let z = front - 0.2; z >= SLOT_BACK_Z + 0.2; z -= 0.7) pilingPos.push([sx * (outer + 0.13), 0.0, z]);
  }
  // pontoon flanks (both sides of the centre divider)
  for (let z = front - 0.2; z >= SLOT_BACK_Z + 0.2; z -= 0.35) {
    pilingPos.push([-(gap / 2 + 0.12), 0.0, z]);
    pilingPos.push([gap / 2 + 0.12, 0.0, z]);
    pilingPos.push([-(gap / 2 + 0.3), 0.0, z]);
    pilingPos.push([gap / 2 + 0.3, 0.0, z]);
  }
  // back walls of both slots
  for (const c of BERTH_CENTRES) {
    for (let x = c - slotHalf + 0.3; x <= c + slotHalf - 0.3 + 1e-6; x += 0.64) pilingPos.push([x, 0.0, SLOT_BACK_Z - 0.14]);
  }
  const pilingGeo = new THREE.CylinderGeometry(0.17, 0.19, 1.5, 8);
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

  // horizontal timber rubbing logs along the wing fronts + cross bracing above the piles
  for (const sx of [-1, 1]) {
    for (const ly of [0.42, 0.7]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, wingW - 0.1, 8), timber);
      log.rotation.z = Math.PI / 2;
      log.position.set(sx * (outer + wingW / 2), ly, front - 0.03);
      group.add(log);
    }
  }
  for (const c of BERTH_CENTRES) {
    for (const lx of [c - slotHalf + 0.02, c + slotHalf - 0.02]) {
      for (const ly of [0.42, 0.7]) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, dividerDepth, 8), timber);
        log.rotation.x = Math.PI / 2;
        log.position.set(lx, ly, (front + SLOT_BACK_Z) / 2);
        group.add(log);
      }
    }
  }
  // cross-brace truss beams under the deck edge (instanced)
  const braceGeo = new THREE.BoxGeometry(0.08, 0.08, 0.95);
  const bracePos: Array<[number, number, number, number]> = [];
  for (const sx of [-1, 1]) {
    for (let x = outer + 0.5; x <= half - 0.5 + 1e-6; x += 0.9) {
      bracePos.push([sx * x, 0.66, front - 0.1, 0.62]);
      bracePos.push([sx * x, 0.66, front - 0.1, -0.62]);
    }
  }
  for (const c of BERTH_CENTRES) {
    for (let z = front - 0.5; z >= SLOT_BACK_Z + 0.4; z -= 0.9) {
      bracePos.push([c - slotHalf - 0.06, 0.66, z, 0.55]);
      bracePos.push([c + slotHalf + 0.06, 0.66, z, -0.55]);
    }
  }
  const braces = new THREE.InstancedMesh(braceGeo, timber, bracePos.length);
  bracePos.forEach(([bx, by, bz, rx], i) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(rx, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    braces.setMatrixAt(i, dummy.matrix);
  });
  braces.instanceMatrix.needsUpdate = true;
  braces.frustumCulled = false;
  group.add(braces);

  // rubber bumper pads lining both slots + back walls (instanced)
  const padGeo = new THREE.BoxGeometry(0.16, 0.42, 0.55);
  const padPos: Array<[number, number, number]> = [];
  for (const c of BERTH_CENTRES) {
    for (const sx of [-1, 1]) {
      for (const bz of [front - 0.45, front - 1.35, front - 2.25]) {
        padPos.push([c + sx * (slotHalf - 0.06), 0.42, bz]);
      }
    }
  }
  const pads = new THREE.InstancedMesh(padGeo, rubber, padPos.length);
  padPos.forEach(([px, py, pz], i) => {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  });
  pads.instanceMatrix.needsUpdate = true;
  pads.frustumCulled = false;
  group.add(pads);
  for (const c of BERTH_CENTRES) {
    const backPad = new THREE.Mesh(new THREE.BoxGeometry(slotHalf * 2 - 0.2, 0.5, 0.18), rubber);
    backPad.position.set(c, 0.42, SLOT_BACK_Z + 0.08);
    group.add(backPad);
    // boarding gangway across the back of each slot
    const gangway = new THREE.Mesh(new THREE.BoxGeometry(slotHalf * 2 - 0.1, 0.1, 0.62), timber);
    gangway.position.set(c, deckTop + 0.02, SLOT_BACK_Z + 0.36);
    group.add(gangway);
  }

  /* ---------------------------------------------------------------- two green-roofed pavilions */
  const windowMats: THREE.MeshBasicMaterial[] = [];
  const winMat = mats.basic(0xffd98a, { map: mats.windowLowerTex, transparent: true, depthWrite: false, hdr: 1.75 });
  windowMats.push(winMat);
  const pavCentreX = outer + wingW / 2;
  const trussGeo = new THREE.BoxGeometry(wingW - 0.5, 0.09, 0.09);
  const trussPos: Array<[number, number, number, number]> = [];
  for (const sx of [-1, 1]) {
    const px = sx * pavCentreX;
    const pz = -16.2;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(wingW - 0.25, 0.14, 6.6), concreteDark);
    plinth.position.set(px, deckTop + 0.07, pz);
    group.add(plinth);
    const hall = box(wingW - 0.8, 1.0, 4.2, cream, o, 1.02);
    hall.position.set(px, deckTop + 0.65, pz - 0.6);
    group.add(hall);
    // stone pilasters on the hall front corners
    for (const dx of [-(wingW - 0.8) / 2, (wingW - 0.8) / 2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.02, 0.22), concreteDark);
      pil.position.set(px + dx, deckTop + 0.65, pz - 0.6 + 2.11);
      group.add(pil);
    }
    // warm glowing windows on the water-facing side + toward the berth
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(wingW - 1.2, 0.62), winMat);
    wf.position.set(px, deckTop + 0.68, pz - 0.6 + 2.11);
    group.add(wf);
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), winMat);
    ws.position.set(px - sx * ((wingW - 0.8) / 2 + 0.01), deckTop + 0.68, pz - 0.6);
    ws.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(ws);
    // front colonnade: white columns carrying the roof edge (instanced together with the other side)
    for (let i = 0; i < 4; i += 1) {
      trussPos.push([px - (wingW - 1.1) / 2 + (i * (wingW - 1.1)) / 3, 0, 0, 1]); // columns handled below
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(wingW - 0.3, 0.14, 0.2), cream);
    beam.position.set(px, deckTop + 1.08, front - 1.5);
    group.add(beam);
    // roof trusses visible under the eave (instanced)
    for (const tz of [-2.2, -1.0, 0.2, 1.4, 2.6]) {
      trussPos.push([px, deckTop + 1.14, pz + tz, 0]);
    }
    const roof = hipRoof(wingW + 0.1, 0.92, 6.6, roofGreen, o);
    roof.position.set(px, deckTop + 1.55, pz - 1.5 + 3.3);
    group.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(wingW * 0.36, 0.09, 6.2), roofGreenDark);
    ridge.position.set(px, deckTop + 2.04, pz);
    group.add(ridge);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), roofGreenDark);
    finial.position.set(px, deckTop + 2.12, pz);
    group.add(finial);
  }
  // white colonnade columns (instanced, both pavilions)
  const colGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.05, 8);
  const cols = new THREE.InstancedMesh(colGeo, cream, 8);
  for (let k = 0; k < 8; k += 1) {
    const sx = k < 4 ? -1 : 1;
    const i = k % 4;
    dummy.position.set(sx * pavCentreX - (wingW - 1.1) / 2 + (i * (wingW - 1.1)) / 3, deckTop + 0.52, front - 1.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cols.setMatrixAt(k, dummy.matrix);
  }
  cols.instanceMatrix.needsUpdate = true;
  cols.frustumCulled = false;
  group.add(cols);
  // truss beams under both roofs (instanced)
  const trussList = trussPos.filter((t) => t[3] === 0);
  const trusses = new THREE.InstancedMesh(trussGeo, timber, trussList.length);
  trussList.forEach(([tx, ty, tz], i) => {
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trusses.setMatrixAt(i, dummy.matrix);
  });
  trusses.instanceMatrix.needsUpdate = true;
  trusses.frustumCulled = false;
  group.add(trusses);

  // hanging signboards on the pavilion fronts (HDR so they glow under bloom)
  const signL = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.52),
    mats.basic(0xffffff, { map: signTexture("尖沙咀碼頭", "TSIM SHA TSUI PIER", { width: 512, height: 100 }), transparent: true, hdr: 1.9 }),
  );
  signL.position.set(-pavCentreX, deckTop + 1.12, front - 1.38);
  group.add(signL);
  const signR = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.52),
    mats.basic(0xffffff, {
      map: signTexture("天星小輪", "STAR FERRY · SINCE 1888", { width: 512, height: 100, bg: "#0f3b2a", fg: "#ffe9b0", border: "#ffd24a" }),
      transparent: true,
      hdr: 1.9,
    }),
  );
  signR.position.set(pavCentreX, deckTop + 1.12, front - 1.38);
  group.add(signR);

  // neon sign mounted over the centre back building: "維港夜遊"
  const neonSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.44),
    mats.basic(0xffffff, { map: neonSignTexture("維港夜遊", "#ff5ad8", "VICTORIA HARBOUR NIGHT CRUISE", 9), transparent: true, hdr: 2.6 }),
  );
  neonSign.position.set(0, deckTop + 3.1, -18.9);
  neonSign.rotation.x = -0.06;
  group.add(neonSign);
  // neon sign frame posts
  for (const sx of [-2.1, 2.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.08), iron);
    post.position.set(sx, deckTop + 2.3, -18.95);
    group.add(post);
  }
  // second small neon on the left pavilion roof: "天星"
  const neonSign2 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.75),
    mats.basic(0xffffff, { map: neonSignTexture("天星", "#5af0ff", "STAR FERRY", 21), transparent: true, hdr: 2.4 }),
  );
  neonSign2.position.set(-pavCentreX, deckTop + 2.75, -14.4);
  group.add(neonSign2);
  const neonSign3 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.75),
    mats.basic(0xffffff, { map: neonSignTexture("尖沙咀", "#ffd24a", "TSIM SHA TSUI", 33), transparent: true, hdr: 2.4 }),
  );
  neonSign3.position.set(pavCentreX, deckTop + 2.75, -14.4);
  group.add(neonSign3);

  /* ---------------------------------------------------------------- clock tower (detailed) */
  const tower = new THREE.Group();
  tower.position.set(0, 0, -15.6);
  const base = box(1.7, 0.5, 1.7, concreteDark, o, 1.03);
  base.position.y = deckTop + 0.25;
  tower.add(base);
  const shaft = box(1.2, 3.9, 1.2, cream, o, 1.02);
  shaft.position.y = deckTop + 2.45;
  tower.add(shaft);
  // corner pilasters running up the shaft
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as Array<[number, number]>) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.9, 0.14), concreteDark);
    pil.position.set(sx * 0.58, deckTop + 2.45, sz * 0.58);
    tower.add(pil);
  }
  for (const by of [deckTop + 1.5, deckTop + 3.35]) {
    const bandM = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 1.32), roofGreen);
    bandM.position.y = by;
    tower.add(bandM);
  }
  // louvered window slats below the clock
  for (const [tx, tz, ry] of [
    [0, 0.615, 0],
    [0.615, 0, Math.PI / 2],
    [-0.615, 0, -Math.PI / 2],
  ] as Array<[number, number, number]>) {
    const slat = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5), mats.basic(0x1a2a44));
    slat.position.set(tx, deckTop + 2.7, tz);
    slat.rotation.y = ry;
    tower.add(slat);
    for (let s = 0; s < 4; s += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), cream);
      bar.position.set(tx * 1.01, deckTop + 2.53 + s * 0.11, tz * 1.01);
      bar.rotation.y = ry;
      tower.add(bar);
    }
  }
  const clockMat = mats.basic(0xffffff, { map: mats.clockTex, hdr: 1.55 });
  for (const [tx, tz, ry] of [
    [0, 0.625, 0],
    [0.625, 0, Math.PI / 2],
    [-0.625, 0, -Math.PI / 2],
    [0, -0.625, Math.PI],
  ] as Array<[number, number, number]>) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), clockMat);
    face.position.set(tx, deckTop + 3.95, tz);
    face.rotation.y = ry;
    tower.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 6, 22), mats.pbr("brass", 0xd2aa52, { clearcoat: 0.7 }));
    rim.position.set(tx * 1.005, deckTop + 3.95, tz * 1.005);
    rim.rotation.y = ry;
    tower.add(rim);
  }
  const towerCapGeo = new THREE.ConeGeometry(0.98, 1.0, 4);
  towerCapGeo.rotateY(Math.PI / 4);
  const towerCap = outlined(towerCapGeo, roofGreenDark, o, 1.03);
  towerCap.position.y = deckTop + 4.6;
  tower.add(towerCap);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.7, 6), mats.pbr("brass", 0xc9a24a, { clearcoat: 0.7 }));
  spire.position.y = deckTop + 5.4;
  tower.add(spire);
  const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mats.basic(0xffd24a, { hdr: 2.2 }));
  spireBall.position.y = deckTop + 5.78;
  tower.add(spireBall);
  const spireGlow = new THREE.Sprite(mats.glowSprite(0xffd24a, 0.55, mats.glowTex, 1.5));
  spireGlow.position.y = deckTop + 5.78;
  spireGlow.scale.set(1.2, 1.2, 1);
  tower.add(spireGlow);
  group.add(tower);

  /* ---------------------------------------------------------------- promenade details: railing, lamps, trees, benches */
  const lampSprites: THREE.Sprite[] = [];
  const lampBulbMat = mats.basic(0xfff0c0, { hdr: 2.2 });
  const railPostGeo = new THREE.BoxGeometry(0.05, 0.5, 0.05);
  const railPosts: Array<[number, number]> = [];
  for (const sx of [-1, 1]) {
    for (let x = outer + 0.6; x <= half - 0.6 + 1e-6; x += 0.6) railPosts.push([sx * x, front - 0.22]);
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
    const rail = new THREE.Mesh(new THREE.BoxGeometry(wingW - 1.0, 0.06, 0.07), iron);
    rail.position.set(sx * pavCentreX, deckTop + 0.52, front - 0.22);
    group.add(rail);
  }
  // pontoon safety railing (both sides)
  for (const sx of [-1, 1]) {
    const pr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, dividerDepth - 0.3), iron);
    pr.position.set(sx * (gap / 2 - 0.05), deckTop + 0.46, (front + SLOT_BACK_Z) / 2);
    group.add(pr);
  }

  const lampPositions: Array<[number, number]> = [
    [-7.4, -12.2],
    [-10.8, -12.2],
    [7.4, -12.2],
    [10.8, -12.2],
  ];
  const lampPostGeo = new THREE.CylinderGeometry(0.045, 0.06, 2.1, 8);
  const lampPosts = new THREE.InstancedMesh(lampPostGeo, iron, lampPositions.length);
  const lampArmGeo = new THREE.BoxGeometry(0.3, 0.04, 0.04);
  const lampArms = new THREE.InstancedMesh(lampArmGeo, iron, lampPositions.length);
  lampPositions.forEach(([lx, lz], i) => {
    dummy.position.set(lx, deckTop + 1.05, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPosts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, deckTop + 2.08, lz + 0.12);
    dummy.updateMatrix();
    lampArms.setMatrixAt(i, dummy.matrix);
  });
  lampPosts.instanceMatrix.needsUpdate = true;
  lampArms.instanceMatrix.needsUpdate = true;
  lampPosts.frustumCulled = false;
  lampArms.frustumCulled = false;
  group.add(lampPosts, lampArms);
  for (const [lx, lz] of lampPositions) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampBulbMat);
    bulb.position.set(lx, deckTop + 1.98, lz + 0.26);
    group.add(bulb);
    const glow = new THREE.Sprite(mats.glowSprite(0xffc46b, 0.7, mats.glowTex, 1.6));
    glow.position.set(lx, deckTop + 1.98, lz + 0.26);
    glow.scale.set(1.5, 1.5, 1);
    group.add(glow);
    lampSprites.push(glow);
  }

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

  for (const bx of [-8.3, 8.3]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.32), timber);
    seat.position.set(bx, deckTop + 0.36, -13.6);
    group.add(seat);
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.06), timber);
    backRest.position.set(bx, deckTop + 0.55, -13.78);
    group.add(backRest);
  }

  /* ---------------------------------------------------------------- berth approach zones on the water (one per berth) */
  const zoneMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] = [
    new THREE.MeshBasicMaterial({ map: mats.zoneTex, color: 0xffcf4a, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }),
    new THREE.MeshBasicMaterial({ map: mats.zoneTex, color: 0xffcf4a, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }),
  ];
  zoneMats[0].color.multiplyScalar(1.7);
  zoneMats[1].color.multiplyScalar(1.7);
  const zoneGlowMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] = [
    new THREE.MeshBasicMaterial({ map: mats.glowTex, color: 0xffcf4a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    new THREE.MeshBasicMaterial({ map: mats.glowTex, color: 0xffcf4a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  ];
  BERTH_CENTRES.forEach((cx, i) => {
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(slotHalf * 2, 5.2), zoneMats[i]);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(cx, 0.04, front + 2.8);
    zone.renderOrder = 4;
    group.add(zone);
    const zoneGlow = new THREE.Mesh(new THREE.PlaneGeometry(slotHalf * 2 + 2.4, 6.4), zoneGlowMats[i]);
    zoneGlow.rotation.x = -Math.PI / 2;
    zoneGlow.position.set(cx, 0.03, front + 2.8);
    zoneGlow.renderOrder = 3;
    group.add(zoneGlow);

    // yellow/black bollard markers at each slot mouth
    const bollardMat = mats.pbr("hullCream", 0xffd24a, { roughness: 0.6, metalness: 0.3 });
    for (const sx of [-1, 1]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.7, 10), bollardMat);
      bollard.position.set(cx + sx * (slotHalf + 0.2), 0.4, front + 0.05);
      group.add(bollard);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), rubber);
      cap.position.set(cx + sx * (slotHalf + 0.2), 0.78, front + 0.05);
      group.add(cap);
    }
  });

  /* ---------------------------------------------------------------- floating berth badges (1號泊位 / 2號泊位) */
  const badgeSprites: [THREE.Sprite, THREE.Sprite] = [null as unknown as THREE.Sprite, null as unknown as THREE.Sprite];
  const badgeMats: [THREE.SpriteMaterial, THREE.SpriteMaterial] = [null as unknown as THREE.SpriteMaterial, null as unknown as THREE.SpriteMaterial];
  BERTH_CENTRES.forEach((cx, i) => {
    const mat = new THREE.SpriteMaterial({ map: berthMarkerTexture(i === 0 ? 1 : 2), transparent: true, depthWrite: false, toneMapped: false });
    mat.color.setRGB(1.5, 1.5, 1.5);
    const sp = new THREE.Sprite(mat);
    sp.position.set(cx, 2.5, front + 1.2);
    sp.scale.set(1.85, 1.85, 1);
    sp.renderOrder = 8;
    group.add(sp);
    badgeSprites[i] = sp;
    badgeMats[i] = mat;
  });

  // number boards on the pontoon tip (facing each berth)
  for (const sx of [-1, 1]) {
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62),
      mats.basic(0xffffff, { map: berthMarkerTexture(sx < 0 ? 1 : 2), transparent: true, depthWrite: false, hdr: 1.6 }),
    );
    board.position.set(sx * 0.26, deckTop + 0.95, front + 0.06);
    board.rotation.y = sx * 0.42;
    group.add(board);
  }

  return { group, zoneMats, zoneGlowMats, badgeSprites, badgeMats, lampSprites, lampBulbMat, windowMats };
}
