import * as THREE from 'three';
import {
  createTextSignTexture,
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';

export interface HarbourDocksResult {
  group: THREE.Group;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  armillarySphere: THREE.Object3D;
}

export const PLAZA_Y = 1.15;
export const DOCK_Y = 1.05;
export const DOCK_Z_OFFSET = 3.8;

/**
 * Builds the Harbour Plaza Landmarks, Outdoor Furniture, Timber Boardwalks,
 * Twin Central Boarding Piers, Dockside Thatched Gazebos, Thatched Dock Entrance Gates,
 * Rope-Wrapped Pilings, Lantern Posts, Ladders, Mooring Bollards & Life Rings.
 */
export function buildHarbourDocksAndPlaza(mats: HarbourMaterialPalette): HarbourDocksResult {
  const group = new THREE.Group();
  group.name = 'HarbourDocksAndPlaza';
  group.position.z = DOCK_Z_OFFSET;

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];

  const addBox = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    boxColliders.push({ id, minX, maxX, minZ, maxZ, enabled: true });
  };

  // =========================================================================
  // 1. STONE-PAVED HARBOUR PROMENADE PLAZA & COMPASS-ROSE MEDALLION INLAY
  // =========================================================================
  const plazaDeck = new THREE.Mesh(new THREE.BoxGeometry(48, 1.35, 16.5), mats.plazaStone);
  plazaDeck.position.set(0, PLAZA_Y - 0.675, 0.25);
  plazaDeck.receiveShadow = true;
  tagHarbourWalkable(plazaDeck);
  group.add(plazaDeck);

  // Stone sea-wall coping along the southern waterfront edge (Z = +8.3)
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(48.4, 0.34, 0.65), mats.stonePillar);
  seawall.position.set(0, PLAZA_Y - 0.08, 8.3);
  seawall.receiveShadow = true;
  tagHarbourWalkable(seawall);
  group.add(seawall);

  // Circular Radial Stone-Paved Central Plaza (15m diameter around the Armillary Globe)
  const radialPlaza = new THREE.Mesh(new THREE.CircleGeometry(7.5, 48), mats.radialPlazaMat);
  radialPlaza.rotation.x = -Math.PI / 2;
  radialPlaza.position.set(0, PLAZA_Y + 0.01, 1.4);
  radialPlaza.receiveShadow = true;
  tagHarbourWalkable(radialPlaza);
  group.add(radialPlaza);

  // Compass-Rose Medallion Inlay directly in front of the main terminal entrance
  const compassMesh = new THREE.Mesh(new THREE.CircleGeometry(2.75, 36), mats.compassInlayMat);
  compassMesh.rotation.x = -Math.PI / 2;
  compassMesh.position.set(0, PLAZA_Y + 0.018, -4.3);
  compassMesh.receiveShadow = true;
  tagHarbourWalkable(compassMesh);
  group.add(compassMesh);

  // =========================================================================
  // 2. CENTRAL BRONZE & GOLD ARMILLARY SPHERE PLANTER (3M ICONIC CENTREPIECE)
  // =========================================================================
  const armX = 0;
  const armZ = 1.4;
  const planterCurb = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.58, 0.56, 32), mats.stonePillar);
  planterCurb.position.set(armX, PLAZA_Y + 0.28, armZ);
  planterCurb.castShadow = true;
  planterCurb.receiveShadow = true;
  group.add(planterCurb);

  const soilMound = new THREE.Mesh(
    new THREE.CylinderGeometry(2.08, 2.18, 0.46, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.96 })
  );
  soilMound.position.set(armX, PLAZA_Y + 0.38, armZ);
  group.add(soilMound);

  // Lush colorful ring of tropical flowers (pink hibiscus, red bougainvillea, yellow ixora, coral blooms)
  const bushGeo = new THREE.IcosahedronGeometry(0.42, 2);
  const leafCardGeo = new THREE.PlaneGeometry(0.75, 0.72);
  const flowerCardGeo = new THREE.PlaneGeometry(0.56, 0.56);

  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const r = 1.46 + (i % 2) * 0.34;
    const fx = armX + Math.cos(ang) * r;
    const fz = armZ + Math.sin(ang) * r;
    const bush = new THREE.Mesh(bushGeo, i % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat);
    bush.scale.set(1.15, 0.78, 1.15);
    bush.position.set(fx, PLAZA_Y + 0.68, fz);
    bush.rotation.y = ang;
    group.add(bush);

    // Crossed broadleaf tropical foliage sprigs
    if (i % 2 === 0) {
      const leafCard = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      leafCard.position.set(fx, PLAZA_Y + 0.92, fz);
      leafCard.rotation.y = ang + 0.4;
      group.add(leafCard);
    }

    // Crossed multi-petal hibiscus/bougainvillea flower cluster cards
    const fMat = mats.flowerCardMats[i % mats.flowerCardMats.length];
    const bloom1 = new THREE.Mesh(flowerCardGeo, fMat);
    bloom1.position.set(armX + Math.cos(ang) * (r + 0.14), PLAZA_Y + 0.96 + (i % 2) * 0.06, armZ + Math.sin(ang) * (r + 0.14));
    bloom1.rotation.y = ang;
    group.add(bloom1);
    const bloom2 = new THREE.Mesh(flowerCardGeo, fMat);
    bloom2.position.copy(bloom1.position);
    bloom2.rotation.y = ang + Math.PI / 2;
    group.add(bloom2);
  }

  // Tiered circular stone pedestal + 3m Bronze & Gold Armillary Sphere/Globe Sculpture
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.36, 20), mats.stonePillar);
  pedBase.position.set(armX, PLAZA_Y + 0.66, armZ);
  pedBase.castShadow = true;
  group.add(pedBase);

  const pedShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 0.86, 20), mats.stonePillar);
  pedShaft.position.set(armX, PLAZA_Y + 1.12, armZ);
  pedShaft.castShadow = true;
  group.add(pedShaft);

  const pedCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.14, 20), mats.brassMetal);
  pedCap.position.set(armX, PLAZA_Y + 1.58, armZ);
  group.add(pedCap);

  const armillarySphere = new THREE.Group();
  armillarySphere.position.set(armX, PLAZA_Y + 2.75, armZ);
  // Dark bronze outer rings with golden bevels & inner armillary rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.065, 10, 36), mats.bronzeMetal);
  const ring2 = ring1.clone();
  ring2.rotation.y = Math.PI / 2;
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.055, 10, 36), mats.brassMetal);
  ring3.rotation.x = Math.PI / 2;
  const eclipticRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.052, 10, 32), mats.brassMetal);
  eclipticRing.rotation.set(0.45, 0.35, 0);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 8, 28), mats.bronzeMetal);
  innerRing.rotation.set(-0.55, 0.8, 0);
  const axisArrow = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.85, 8), mats.brassMetal);
  axisArrow.rotation.z = 0.41;
  const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 8), mats.brassMetal);
  arrowTip.position.set(-Math.sin(0.41) * 1.48, Math.cos(0.41) * 1.48, 0);
  arrowTip.rotation.z = 0.41;
  const coreGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), mats.bronzeMetal);
  const coreBand = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 24), mats.brassMetal);
  coreBand.rotation.x = Math.PI / 2;
  armillarySphere.add(ring1, ring2, ring3, eclipticRing, innerRing, axisArrow, arrowTip, coreGlobe, coreBand);
  group.add(armillarySphere);

  circleColliders.push({ id: 'armillary_planter', x: armX, z: armZ, radius: 2.65 });

  // Wooden Planter Boxes with tropical flowers framing the circular central plaza perimeter
  const planterBoxPts: [number, number, number][] = [
    [-5.8, -1.8, 0.42],
    [5.8, -1.8, -0.42],
    [-6.2, 4.4, -0.45],
    [6.2, 4.4, 0.45],
  ];
  for (let pIdx = 0; pIdx < planterBoxPts.length; pIdx++) {
    const [px, pz, rot] = planterBoxPts[pIdx];
    const pb = new THREE.Group();
    pb.position.set(px, PLAZA_Y, pz);
    pb.rotation.y = rot;

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.56, 0.72), mats.darkTeak);
    box.position.y = 0.28;
    box.castShadow = true;
    box.receiveShadow = true;
    pb.add(box);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 0.8), mats.warmTimber);
    rim.position.y = 0.58;
    pb.add(rim);

    for (let k = -1; k <= 1; k++) {
      const fBush = new THREE.Mesh(bushGeo, k === 0 ? mats.tropicalBushLimeMat : mats.tropicalBushMat);
      fBush.scale.set(0.88, 0.68, 0.72);
      fBush.position.set(k * 0.45, 0.76, 0);
      pb.add(fBush);
      const fLeaf = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      fLeaf.position.set(k * 0.45, 0.96, 0);
      fLeaf.rotation.y = k * 0.6;
      pb.add(fLeaf);
      const fMat = mats.flowerCardMats[(pIdx + k + 4) % mats.flowerCardMats.length];
      const fBloom = new THREE.Mesh(flowerCardGeo, fMat);
      fBloom.position.set(k * 0.45, 1.04, 0.08);
      fBloom.rotation.y = k * 0.5;
      pb.add(fBloom);
    }

    group.add(pb);
    circleColliders.push({ id: `plaza_planter_${pIdx}`, x: px, z: pz, radius: 0.92 });
  }

  // =========================================================================
  // 3. PLAZA FURNITURE: BENCHES, UMBRELLA CAFE TABLES, BANNERS, SIGNBOARDS, BINS
  // =========================================================================
  const addWoodenBench = (id: string, label: string, x: number, z: number, rotY: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, PLAZA_Y, z);
    bg.rotation.y = rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.56), mats.warmTimber);
    seat.position.set(0, 0.41, 0);
    seat.castShadow = true;
    bg.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 0.09), mats.warmTimber);
    back.position.set(0, 0.71, -0.25);
    back.rotation.x = -0.14;
    back.castShadow = true;
    bg.add(back);

    for (const lx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.41, 0.54), mats.darkTeak);
      leg.position.set(lx, 0.205, 0);
      bg.add(leg);
    }

    tagHarbourInteractable(bg, id);
    group.add(bg);

    const isZ = Math.abs(Math.sin(rotY)) > 0.5;
    addBox(`col_${id}`, x - (isZ ? 0.36 : 0.98), x + (isZ ? 0.36 : 0.98), z - (isZ ? 0.98 : 0.36), z + (isZ ? 0.98 : 0.36));

    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    const exitWorld = new THREE.Vector3(x, PLAZA_Y, z).addScaledVector(fwd, 1.0);
    interactables.push({
      id,
      kind: 'sit',
      label,
      actionVerb: 'Sit on Bench',
      position: exitWorld.clone(),
      radius: 1.85,
      seatPosition: new THREE.Vector3(x, PLAZA_Y + 0.04, z).addScaledVector(fwd, 0.04),
      seatRotationY: rotY,
      exitPosition: exitWorld,
    });
  };

  addWoodenBench('bench_plaza_west', 'Harbour Promenade Bench', -9.2, 2.2, Math.PI / 2);
  addWoodenBench('bench_plaza_east', 'Seafront Promenade Bench', 9.2, 2.2, -Math.PI / 2);
  addWoodenBench('bench_waterfront_l', 'Waterfront Bench', -11.5, 6.4, Math.PI);
  addWoodenBench('bench_waterfront_r', 'Waterfront Bench', 11.5, 6.4, Math.PI);

  // Café tables with cream canvas umbrellas & chairs (West & East of terminal)
  const addCafeUmbrellaSet = (id: string, x: number, z: number) => {
    const cg = new THREE.Group();
    cg.position.set(x, PLAZA_Y, z);

    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 16), mats.warmTimber);
    tableTop.position.set(0, 0.76, 0);
    tableTop.castShadow = true;
    cg.add(tableTop);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.75, 10), mats.darkTeak);
    pole.position.set(0, 1.38, 0);
    cg.add(pole);

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.65, 10), mats.creamFabric);
    canopy.position.set(0, 2.65, 0);
    canopy.castShadow = true;
    cg.add(canopy);

    // Two café chairs
    for (const side of [-1, 1]) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.46), mats.warmTimber);
      ch.position.set(side * 1.05, 0.23, 0);
      cg.add(ch);
      const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.46), mats.darkTeak);
      chBack.position.set(side * 1.26, 0.66, 0);
      cg.add(chBack);
    }

    tagHarbourInteractable(cg, `${id}_chair`);
    group.add(cg);
    circleColliders.push({ id: `col_${id}`, x, z, radius: 1.25 });

    // Make the front-facing chair sittable (calibrated for sit_chair)
    const exitWorld = new THREE.Vector3(x + 1.55, PLAZA_Y, z + 0.85);
    interactables.push({
      id: `${id}_chair`,
      kind: 'sit',
      label: 'Harbour Café Table',
      actionVerb: 'Sit at Café Table',
      position: exitWorld.clone(),
      radius: 1.85,
      seatPosition: new THREE.Vector3(x + 1.04, PLAZA_Y + 0.035, z),
      seatRotationY: -Math.PI / 2,
      exitPosition: exitWorld,
    });
  };

  addCafeUmbrellaSet('cafe_west_1', -14.8, -1.6);
  addCafeUmbrellaSet('cafe_west_2', -18.8, 1.8);
  addCafeUmbrellaSet('cafe_east_1', 14.8, -1.6);
  addCafeUmbrellaSet('cafe_east_2', 18.8, 1.8);

  // Blue "PARADISE ISLAND" Banner Lamp Posts
  const bannerPosts: [number, number][] = [
    [-11.8, -3.6],
    [11.8, -3.6],
    [-15.8, 5.2],
    [15.8, 5.2],
  ];
  for (const [bx, bz] of bannerPosts) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 10), mats.darkTeak);
    post.position.set(bx, PLAZA_Y + 2.2, bz);
    post.castShadow = true;
    group.add(post);

    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), mats.warmLampGlow);
    lantern.position.set(bx, PLAZA_Y + 4.45, bz);
    group.add(lantern);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), mats.brassMetal);
    arm.position.set(bx + (bx < 0 ? 0.45 : -0.45), PLAZA_Y + 3.65, bz);
    group.add(arm);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.75), mats.bannerBlueMat);
    banner.position.set(bx + (bx < 0 ? 0.52 : -0.52), PLAZA_Y + 2.72, bz);
    group.add(banner);

    circleColliders.push({ id: `banner_post_${bx}_${bz}`, x: bx, z: bz, radius: 0.3 });
  }

  // Directional Signboard ("Arrivals / Departures / Island Tours / Restrooms")
  const signPostX = -7.6;
  const signPostZ = -4.2;
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.7, 10), mats.darkTeak);
  signPole.position.set(signPostX, PLAZA_Y + 1.35, signPostZ);
  group.add(signPole);

  const dirLabels = ['Arrivals  →', 'Departures  →', 'Island Tours  →', 'Restrooms  →'];
  dirLabels.forEach((lbl, idx) => {
    const tex = createTextSignTexture(lbl, '', { bg: '#3b2514', accent: '#f6d67a', width: 256, height: 64 });
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.24, 0.06),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })
    );
    plank.position.set(signPostX + 0.52, PLAZA_Y + 2.35 - idx * 0.3, signPostZ);
    group.add(plank);
  });
  circleColliders.push({ id: 'signpost_dir', x: signPostX, z: signPostZ, radius: 0.3 });

  // Interactive Island Map Information & Signage Kiosk (Building Inventory #07 — roofed thatched shelter!)
  const infoX = 7.6;
  const infoZ = -3.8;
  const kioskGroup = new THREE.Group();
  kioskGroup.position.set(infoX, PLAZA_Y, infoZ);

  const kioskStand = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.25, 0.32), mats.darkTeak);
  kioskStand.position.set(0, 1.12, 0);
  kioskStand.castShadow = true;
  kioskGroup.add(kioskStand);

  for (const kx of [-0.92, 0.92]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.55, 0.16), mats.darkTeak);
    post.position.set(kx, 1.28, 0);
    post.castShadow = true;
    kioskGroup.add(post);
  }
  const kioskRoof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.95, 4), mats.thatchRoof);
  kioskRoof.rotation.y = Math.PI / 4;
  kioskRoof.scale.set(1.15, 1, 0.72);
  kioskRoof.position.set(0, 2.95, 0);
  kioskRoof.castShadow = true;
  kioskGroup.add(kioskRoof);

  const mapBoardTex = createTextSignTexture('ISLAND MAP', 'PARADISE ISLAND GUIDE · TAP TO VIEW', {
    bg: '#0e3c68',
    accent: '#4cf0e0',
    width: 384,
    height: 512,
  });
  const mapBoardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.56),
    new THREE.MeshStandardMaterial({ map: mapBoardTex, emissive: 0x0b2a46, emissiveIntensity: 0.35 })
  );
  mapBoardFace.position.set(0, 1.25, 0.18);
  kioskGroup.add(mapBoardFace);

  tagHarbourInteractable(kioskGroup, 'info_board');
  group.add(kioskGroup);
  addBox('col_info_board', infoX - 1.05, infoX + 1.05, infoZ - 0.35, infoZ + 0.35);

  interactables.push({
    id: 'info_board',
    kind: 'info_board',
    label: 'Interactive Island Map Kiosk',
    actionVerb: 'View Island Map',
    position: new THREE.Vector3(infoX, PLAZA_Y, infoZ + 1.15),
    radius: 2.3,
  });

  // Slatted Teak Waste Bins around the plaza
  const binPts: [number, number][] = [
    [-6.2, 5.8],
    [6.2, 5.8],
    [-12.2, -5.8],
    [12.2, -5.8],
  ];
  for (const [wx, wz] of binPts) {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.88, 0.52), mats.darkTeak);
    bin.position.set(wx, PLAZA_Y + 0.44, wz);
    bin.castShadow = true;
    group.add(bin);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.58), mats.chromeMetal);
    lid.position.set(wx, PLAZA_Y + 0.9, wz);
    group.add(lid);
    circleColliders.push({ id: `bin_${wx}_${wz}`, x: wx, z: wz, radius: 0.35 });
  }

  // =========================================================================
  // 4. TIMBER BOARDWALKS, TWIN BOARDING PIERS, GAZEBOS, BOLLARDS & LIFE RINGS
  // =========================================================================
  const addPiling = (x: number, z: number, withLantern = false) => {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.4, 10), mats.darkTeak);
    pil.position.set(x, DOCK_Y - 1.15, z);
    pil.castShadow = true;
    group.add(pil);

    // Coiled rope collar at top of piling
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.055, 8, 16), mats.ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(x, DOCK_Y + 0.86, z);
    group.add(rope);

    if (withLantern) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), mats.warmLampGlow);
      lamp.position.set(x, DOCK_Y + 1.24, z);
      group.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 4), mats.darkTeak);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(x, DOCK_Y + 1.5, z);
      group.add(cap);
    }
  };

  const addRopeSpan = (x1: number, z1: number, x2: number, z2: number, y = DOCK_Y + 0.78) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), mats.ropeMat);
    rope.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    rope.rotation.z = Math.PI / 2;
    rope.rotation.y = -Math.atan2(dz, dx);
    group.add(rope);
  };

  const addMooringBollard = (x: number, z: number) => {
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 12), mats.darkIron);
    basePlate.position.set(x, DOCK_Y + 0.03, z);
    group.add(basePlate);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.4, 12), mats.darkIron);
    base.position.set(x, DOCK_Y + 0.22, z);
    base.castShadow = true;
    group.add(base);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.19, 0.1, 12), mats.darkIron);
    cap.position.set(x, DOCK_Y + 0.44, z);
    group.add(cap);
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16), mats.ropeMat);
    coil1.rotation.x = Math.PI / 2;
    coil1.position.set(x, DOCK_Y + 0.12, z);
    group.add(coil1);
    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.048, 8, 16), mats.ropeMat);
    coil2.rotation.x = Math.PI / 2;
    coil2.position.set(x, DOCK_Y + 0.21, z);
    group.add(coil2);
  };

  const addDockLadder = (x: number, z: number, facingX: number) => {
    const lg = new THREE.Group();
    lg.position.set(x, DOCK_Y, z);
    lg.rotation.y = facingX > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const rx of [-0.22, 0.22]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 8), mats.chromeMetal);
      rail.position.set(rx, -0.4, 0);
      lg.add(rail);
    }
    for (let r = 0; r < 5; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), mats.chromeMetal);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.25 - r * 0.35, 0);
      lg.add(rung);
    }
    group.add(lg);
  };

  const addLifeRingStation = (x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, DOCK_Y, z);
    sg.rotation.y = rotY;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), mats.darkTeak);
    post.position.set(0, 0.77, 0);
    sg.add(post);
    // Red "LIFE SAVING EQUIPMENT" cabinet box with readable signage
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.22), mats.safetyRed);
    box.position.set(0, 1.05, 0.12);
    sg.add(box);
    const labelFace = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.52), mats.lifeSavingBoxMat);
    labelFace.position.set(0, 1.16, 0.24);
    sg.add(labelFace);
    // Orange-and-white striped life ring mounted alongside
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 10, 20), mats.lifeRingOrange);
    ring.position.set(0.56, 1.05, 0.14);
    sg.add(ring);
    for (let b = 0; b < 4; b++) {
      const ba = (b * Math.PI) / 2;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.16), mats.lifeRingWhite);
      band.position.set(0.56 + Math.cos(ba) * 0.28, 1.05 + Math.sin(ba) * 0.28, 0.14);
      sg.add(band);
    }
    group.add(sg);
  };

  // Waterfront Timber Promenade Apron connecting plaza to all piers (X: -22 .. +22, Z: 8.2 .. 11.4)
  const apron = new THREE.Mesh(new THREE.BoxGeometry(44, 0.28, 3.4), mats.dockTimber);
  apron.position.set(0, DOCK_Y - 0.14, 9.8);
  apron.receiveShadow = true;
  tagHarbourWalkable(apron);
  group.add(apron);

  // Central Twin Boarding Piers with wider end Boarding Platforms, Boarding Ramps & Blue BOARDING signs
  for (const pierX of [-5.5, 5.5]) {
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, 15.0), mats.dockTimber);
    pierDeck.position.set(pierX, DOCK_Y - 0.13, 18.2);
    pierDeck.receiveShadow = true;
    tagHarbourWalkable(pierDeck);
    group.add(pierDeck);

    // Wider boarding platform at the seaward tip of each pier arm (Z: 24.4 .. 26.8)
    const tipPlatform = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.26, 2.6), mats.dockTimber);
    tipPlatform.position.set(pierX, DOCK_Y - 0.13, 25.6);
    tipPlatform.receiveShadow = true;
    tagHarbourWalkable(tipPlatform);
    group.add(tipPlatform);
    addPiling(pierX - 2.3, 26.7, true);
    addPiling(pierX + 2.3, 26.7, true);
    addRopeSpan(pierX - 2.3, 26.7, pierX + 2.3, 26.7);

    // Pilings & lantern posts along both sides of each boarding pier
    const zPts = [11.6, 15.0, 18.4, 21.8, 25.0];
    for (let i = 0; i < zPts.length; i++) {
      const pz = zPts[i];
      const hasLamp = i % 2 === 0;
      addPiling(pierX - 1.62, pz, hasLamp);
      addPiling(pierX + 1.62, pz, hasLamp);
      if (i > 0) {
        addRopeSpan(pierX - 1.62, zPts[i - 1], pierX - 1.62, pz);
        addRopeSpan(pierX + 1.62, zPts[i - 1], pierX + 1.62, pz);
      }
    }

    const innerEdge = pierX + (pierX < 0 ? 1.35 : -1.35);
    addMooringBollard(innerEdge, 14.2);
    addMooringBollard(innerEdge, 22.8);
    addMooringBollard(pierX + (pierX < 0 ? -1.35 : 1.35), 25.8);
    addDockLadder(pierX + (pierX < 0 ? -1.72 : 1.72), 20.0, pierX < 0 ? -1 : 1);

    // Blue "BOARDING" directional sign standing next to the boat ramp
    const bSignPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.1, 8), mats.darkTeak);
    bSignPost.position.set(pierX + (pierX < 0 ? 1.45 : -1.45), DOCK_Y + 1.05, 16.4);
    group.add(bSignPost);
    const bSign = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.48, 0.08), mats.boardingSignMat);
    bSign.position.set(pierX + (pierX < 0 ? 1.45 : -1.45), DOCK_Y + 2.02, 16.4);
    bSign.rotation.y = pierX < 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(bSign);
  }

  // Adjustable wooden boarding ramps bridging pier platforms to the moored ferries
  const rampA = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.35), mats.warmTimber);
  rampA.position.set(-2.95, DOCK_Y + 0.05, 14.8);
  rampA.rotation.z = 0.06;
  group.add(rampA);

  const rampB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 1.35), mats.warmTimber);
  rampB.position.set(10.15, DOCK_Y + 0.05, 18.2);
  rampB.rotation.z = -0.04;
  group.add(rampB);

  // Taut hemp mooring lines tying boats to pier bollards at bollard height
  addRopeSpan(-4.15, 14.2, -1.7, 14.8, DOCK_Y + 0.24);
  addRopeSpan(-4.15, 22.8, -1.7, 20.8, DOCK_Y + 0.24);
  addRopeSpan(4.15, 14.2, 1.7, 14.8, DOCK_Y + 0.24);
  addRopeSpan(9.8, 19.2, 10.35, 20.8, DOCK_Y + 0.24);

  addLifeRingStation(-6.9, 13.4, Math.PI / 2);
  addLifeRingStation(6.9, 13.4, -Math.PI / 2);
  addLifeRingStation(-12.6, 13.8, Math.PI);
  addLifeRingStation(12.6, 13.8, Math.PI);

  // Ornate Thatched Dock Entrance Gates with Blue Paradise Island Banners (Building Inventory #08)
  const gateZ = 11.4;
  for (const gx of [-5.5, 5.5]) {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gx, DOCK_Y, gateZ);

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), mats.darkTeak);
      post.position.set(side * 1.52, 1.6, 0);
      post.castShadow = true;
      gateGroup.add(post);

      // Hanging blue Paradise Island palm banner on outer side of gate column
      const bArm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.06), mats.brassMetal);
      bArm.position.set(side * 1.92, 2.55, 0);
      gateGroup.add(bArm);

      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.45), mats.bannerBlueMat);
      banner.position.set(side * 1.96, 1.8, 0);
      gateGroup.add(banner);
    }

    // Overhanging pitched thatched gate roof
    const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.95, 4), mats.thatchRoof);
    gateRoof.rotation.y = Math.PI / 4;
    gateRoof.scale.set(1.22, 1.0, 0.58);
    gateRoof.position.set(0, 3.55, 0);
    gateRoof.castShadow = true;
    gateGroup.add(gateRoof);

    const signTex = createTextSignTexture('BOARDING', gx < 0 ? 'PIER A · EXPRESS' : 'PIER B · ISLAND TOUR', {
      bg: '#134696',
      accent: '#ffde7a',
      width: 384,
      height: 112,
    });
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.68, 0.14),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
    );
    signBoard.position.set(0, 2.72, 0);
    gateGroup.add(signBoard);

    if (gx < 0) {
      tagHarbourInteractable(gateGroup, 'boarding_gate_a');
    }
    group.add(gateGroup);
  }

  interactables.push({
    id: 'boarding_gate_a',
    kind: 'boarding_gate',
    label: 'Pier A Boarding Gate',
    actionVerb: 'Check Boarding Pass',
    position: new THREE.Vector3(-5.5, DOCK_Y, gateZ - 0.8),
    radius: 2.3,
  });

  // =========================================================================
  // 5. WEST & EAST THATCHED DOCKSIDE GAZEBOS + RIGHT BEACH DOCK SHELTER
  // =========================================================================
  const addDockGazebo = (
    id: string,
    label: string,
    gx: number,
    gz: number,
    deckW = 6.8,
    deckD = 6.4
  ) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.28, deckD), mats.dockTimber);
    deck.position.set(gx, DOCK_Y - 0.14, gz);
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    group.add(deck);

    const hx = deckW * 0.41;
    const hz = deckD * 0.41;
    for (const ox of [-hx, hx]) {
      for (const oz of [-hz, hz]) {
        addPiling(gx + ox, gz + oz, false);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.9, 10), mats.darkTeak);
        col.position.set(gx + ox, DOCK_Y + 1.45, gz + oz);
        col.castShadow = true;
        group.add(col);
      }
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(deckW, deckD) * 0.72, 2.15, 4), mats.thatchRoof);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(gx, DOCK_Y + 3.88, gz);
    roof.castShadow = true;
    group.add(roof);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mats.warmLampGlow);
    lamp.position.set(gx, DOCK_Y + 2.65, gz);
    group.add(lamp);

    const benchGroup = new THREE.Group();
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.58), mats.warmTimber);
    bench.position.set(gx, DOCK_Y + 0.24, gz - 1.35);
    benchGroup.add(bench);
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.09), mats.darkTeak);
    benchBack.position.set(gx, DOCK_Y + 0.68, gz - 1.6);
    benchGroup.add(benchBack);
    tagHarbourInteractable(benchGroup, `${id}_bench`);
    group.add(benchGroup);
    addBox(`col_${id}_bench`, gx - 1.15, gx + 1.15, gz - 1.68, gz - 1.02);

    const exitWorld = new THREE.Vector3(gx, DOCK_Y, gz - 0.35);
    interactables.push({
      id: `${id}_bench`,
      kind: 'sit',
      label,
      actionVerb: 'Sit in Gazebo',
      position: exitWorld.clone(),
      radius: 2.0,
      seatPosition: new THREE.Vector3(gx, DOCK_Y + 0.045, gz - 1.30),
      seatRotationY: 0,
      exitPosition: exitWorld,
    });
  };

  addDockGazebo('gazebo_west', 'West Dockside Shelter', -15.5, 13.8);
  addDockGazebo('gazebo_east', 'East Dockside Shelter', 15.5, 13.8);

  // Side finger extensions out past the gazebos + cross-arms for symmetrical star/cross pier silhouette
  for (const side of [-1, 1]) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 2.8), mats.dockTimber);
    finger.position.set(side * 21.6, DOCK_Y - 0.13, 13.8);
    finger.receiveShadow = true;
    tagHarbourWalkable(finger);
    group.add(finger);
    addPiling(side * 24.4, 12.6, true);
    addPiling(side * 24.4, 15.0, true);
    addRopeSpan(side * 24.4, 12.6, side * 24.4, 15.0);
    addMooringBollard(side * 23.2, 14.6);

    // Symmetrical branching cross-arm off each central pier (X: ±8.5, Z: 18.2)
    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 2.4), mats.dockTimber);
    crossArm.position.set(side * 8.4, DOCK_Y - 0.12, 18.2);
    crossArm.receiveShadow = true;
    tagHarbourWalkable(crossArm);
    group.add(crossArm);
    addPiling(side * 9.8, 17.2, true);
    addPiling(side * 9.8, 19.2, false);
    addRopeSpan(side * 9.8, 17.2, side * 9.8, 19.2);
  }

  // Right-side Beach Dock Shelter (Building Inventory #05) connected via wooden shore walkway
  const beachWalkway = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 2.2), mats.dockTimber);
  beachWalkway.position.set(24.6, DOCK_Y - 0.12, 9.6);
  beachWalkway.receiveShadow = true;
  tagHarbourWalkable(beachWalkway);
  group.add(beachWalkway);
  addDockGazebo('gazebo_beach_east', 'East Beach Dock Shelter', 28.4, 8.2, 7.6, 6.8);

  for (const c of boxColliders) {
    c.minZ += DOCK_Z_OFFSET;
    c.maxZ += DOCK_Z_OFFSET;
  }
  for (const c of circleColliders) {
    c.z += DOCK_Z_OFFSET;
  }
  for (const it of interactables) {
    it.position.z += DOCK_Z_OFFSET;
    if (it.seatPosition) it.seatPosition.z += DOCK_Z_OFFSET;
    if (it.exitPosition) it.exitPosition.z += DOCK_Z_OFFSET;
  }

  return { group, boxColliders, circleColliders, interactables, armillarySphere };
}
