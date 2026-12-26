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

export interface ViewpointDeckSpec {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  /** Which local edge is open for path entry ('+z' | '-z' | '+x' | '-x') */
  openSide: '+z' | '-z' | '+x' | '-x';
  stiltBottomY: number;
  benchStyle?: 'wood' | 'stone' | 'both' | 'none';
  withBinoculars?: boolean;
  binocularYaw?: number;
  binocularLabel?: string;
}

/**
 * Helper to create a warm brass-and-glass outdoor lantern matching Reference 3.
 */
export function createViewpointLantern(mats: HarbourMaterialPalette, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.08 * scale, 0.24 * scale), mats.darkIron);
  base.position.y = 0.04 * scale;
  g.add(base);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18 * scale, 0.28 * scale, 0.18 * scale),
    mats.warmLampGlow
  );
  glass.position.y = 0.22 * scale;
  g.add(glass);

  // Corner iron mullions
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.025 * scale, 0.28 * scale, 0.025 * scale),
        mats.darkIron
      );
      bar.position.set(sx * 0.095 * scale, 0.22 * scale, sz * 0.095 * scale);
      g.add(bar);
    }
  }

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.20 * scale, 0.16 * scale, 4), mats.darkIron);
  cap.position.y = 0.43 * scale;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.035 * scale, 8, 6), mats.brassMetal);
  finial.position.y = 0.52 * scale;
  g.add(finial);

  return g;
}

/**
 * Stone-clad corner pillar topped with a glowing warm lantern (Reference 3: Railing Post Detail).
 */
export function createStoneLanternPillar(
  mats: HarbourMaterialPalette,
  height = 1.15,
  withLantern = true
): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.42), mats.stonePillar);
  shaft.position.y = height * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.10, 0.50), mats.plazaStone);
  cap.position.y = height + 0.05;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  if (withLantern) {
    const lantern = createViewpointLantern(mats, 1.0);
    lantern.position.y = height + 0.10;
    g.add(lantern);
  }
  return g;
}

/**
 * Sittable weathered-wood park bench with dark iron armrests (Reference 3: Wooden Bench).
 */
export function buildWoodenBench(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  rotY: number,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);
  g.rotation.y = rotY;

  const w = 1.72;
  // Slatted seat planks
  for (let i = 0; i < 3; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.14), mats.warmTimber);
    plank.position.set(0, 0.45, -0.15 + i * 0.155);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }
  // Slatted backrest
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, 0.055), mats.warmTimber);
    back.position.set(0, 0.68 + i * 0.19, -0.24 - i * 0.035);
    back.rotation.x = -0.18;
    back.castShadow = true;
    g.add(back);
  }
  // Dark iron side frames & curved armrests
  for (const sx of [-w * 0.43, w * 0.43]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), mats.darkIron);
    legF.position.set(sx, 0.225, 0.16);
    legF.castShadow = true;
    g.add(legF);

    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.88, 0.07), mats.darkIron);
    legB.position.set(sx, 0.44, -0.21);
    legB.rotation.x = -0.08;
    legB.castShadow = true;
    g.add(legB);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.44), mats.darkIron);
    arm.position.set(sx, 0.64, -0.02);
    g.add(arm);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.40), mats.darkIron);
    brace.position.set(sx, 0.34, -0.02);
    g.add(brace);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x: worldPos.x, z: worldPos.z, radius: 0.78 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = worldPos.clone().addScaledVector(fwd, 0.96);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit & Enjoy View',
    position: exitPos.clone(),
    radius: 2.0,
    seatPosition: new THREE.Vector3(worldPos.x, worldPos.y + 0.03, worldPos.z).addScaledVector(fwd, 0.08),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Sittable rugged natural-stone bench (Reference 3: Stone Bench).
 */
export function buildStoneBench(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  rotY: number,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);
  g.rotation.y = rotY;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.56), mats.plazaStone);
  slab.position.set(0, 0.44, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  g.add(slab);

  for (const sx of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.44), mats.stonePillar);
    leg.position.set(sx, 0.19, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x: worldPos.x, z: worldPos.z, radius: 0.78 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = worldPos.clone().addScaledVector(fwd, 0.95);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit on Stone Bench',
    position: exitPos.clone(),
    radius: 2.0,
    seatPosition: new THREE.Vector3(worldPos.x, worldPos.y + 0.04, worldPos.z).addScaledVector(fwd, 0.05),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Interactive Brass & Iron Pedestal Viewing Binoculars (Reference 3: Viewing Binoculars).
 */
export function buildViewingBinoculars(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  facingYaw: number,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);
  g.rotation.y = facingYaw;

  // Flanged iron & brass base
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 16), mats.darkIron);
  basePlate.position.y = 0.04;
  basePlate.castShadow = true;
  g.add(basePlate);

  const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.10, 14), mats.brassMetal);
  brassCollar.position.y = 0.12;
  g.add(brassCollar);

  // Pedestal column
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 1.08, 12), mats.darkIron);
  post.position.y = 0.68;
  post.castShadow = true;
  g.add(post);

  const neckRing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 12), mats.brassMetal);
  neckRing.position.y = 1.24;
  g.add(neckRing);

  // Swivel yoke & twin optical barrels pointing toward local +Z (facingYaw)
  const head = new THREE.Group();
  head.position.y = 1.36;
  head.rotation.x = 0.06; // slight downward glance toward coastline

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.18), mats.darkIron);
  head.add(bridge);

  for (const sx of [-0.085, 0.085]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.38, 14), mats.darkIron);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(sx, 0.02, 0.05);
    barrel.castShadow = true;
    head.add(barrel);

    const frontRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.066, 0.05, 14), mats.brassMetal);
    frontRing.rotation.x = Math.PI / 2;
    frontRing.position.set(sx, 0.02, 0.24);
    head.add(frontRing);

    const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.06, 12), mats.brassMetal);
    eyepiece.rotation.x = Math.PI / 2;
    eyepiece.position.set(sx, 0.02, -0.15);
    head.add(eyepiece);
  }
  g.add(head);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x: worldPos.x, z: worldPos.z, radius: 0.42 });

  // Approach from behind the binoculars (-local Z)
  const fwdDir = new THREE.Vector3(Math.sin(facingYaw), 0, Math.cos(facingYaw));
  const standPos = worldPos.clone().addScaledVector(fwdDir, -0.78);
  const lensPos = new THREE.Vector3(worldPos.x, worldPos.y + 1.48, worldPos.z).addScaledVector(fwdDir, 0.38);
  interactables.push({
    id,
    kind: 'iv_binoculars',
    label,
    actionVerb: 'Look Through Binoculars',
    position: standPos,
    radius: 2.1,
    binocularPos: lensPos,
    binocularYaw: facingYaw,
  });

  return g;
}

/**
 * Slanted Timber-Framed Panoramic Information Board (Reference 3: Information Board).
 */
export function buildViewpointInfoBoard(
  id: string,
  worldPos: THREE.Vector3,
  rotY: number,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);
  g.rotation.y = rotY;

  for (const sx of [-0.62, 0.62]) {
    const stoneFoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), mats.stonePillar);
    stoneFoot.position.set(sx, 0.12, 0);
    g.add(stoneFoot);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), mats.darkTeak);
    post.position.set(sx, 0.68, 0);
    post.castShadow = true;
    g.add(post);
  }

  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 1.18, 0.04);
  boardGroup.rotation.x = -0.58; // tilted up toward the reader

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.96, 0.10), mats.darkTeak);
  frame.castShadow = true;
  boardGroup.add(frame);

  const signTex = createTextSignTexture(
    'ISLAND VIEWPOINT',
    'Panoramic Lookout · Crystal Beach · Ocean Horizon',
    { bg: '#14334c', accent: '#ffe59c' }
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.32,
    metalness: 0.08,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.78), faceMat);
  face.position.z = 0.056;
  boardGroup.add(face);
  g.add(boardGroup);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x: worldPos.x, z: worldPos.z, radius: 0.85 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'iv_info_board',
    label: 'Island Viewpoint Guide Board',
    actionVerb: 'Read Viewpoint Guide',
    position: worldPos.clone().addScaledVector(fwd, 1.15),
    radius: 2.3,
  });

  return g;
}

/**
 * Rustic Wooden Directional Signpost ("Island Viewpoint" / "Tropical Views", Reference 3).
 */
export function buildDirectionalSign(
  worldPos: THREE.Vector3,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 8), mats.stonePillar);
  base.position.y = 0.12;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.25, 8), mats.darkTeak);
  post.position.y = 1.24;
  post.castShadow = true;
  g.add(post);

  const addPlaque = (y: number, title: string, sub: string, yawOff: number) => {
    const tex = createTextSignTexture(title, sub, { bg: '#5c3b1e', accent: '#fff2cc' });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.08), mat);
    plaque.position.set(0, y, 0.06);
    plaque.rotation.y = yawOff;
    plaque.castShadow = true;
    g.add(plaque);
  };

  addPlaque(1.96, 'ISLAND VIEWPOINT', '↑ Summit Gazebo', 0.08);
  addPlaque(1.54, 'TROPICAL VIEWS', '← Cliffside Decks', -0.08);

  circleColliders.push({ id: `col_iv_dir_sign_${Math.round(worldPos.x)}`, x: worldPos.x, z: worldPos.z, radius: 0.42 });
  return g;
}

/**
 * Slatted Wooden Waste Bin with dark iron rim (Reference 3: Waste Bin).
 */
export function buildWasteBin(
  worldPos: THREE.Vector3,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(worldPos);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.68, 12), mats.warmTimber);
  body.position.y = 0.34;
  body.castShadow = true;
  g.add(body);

  for (const ry of [0.16, 0.56]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.05, 12), mats.darkIron);
    band.position.y = ry;
    g.add(band);
  }

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 12), mats.darkTeak);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.68;
  g.add(rim);

  circleColliders.push({
    id: `col_iv_bin_${Math.round(worldPos.x)}_${Math.round(worldPos.z)}`,
    x: worldPos.x,
    z: worldPos.z,
    radius: 0.38,
  });
  return g;
}

/**
 * Potted flowering hibiscus/bougainvillea planter for observation deck corners.
 */
function createDeckFlowerPot(mats: HarbourMaterialPalette, flowerIdx: number): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.42, 10), mats.terracotta);
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);

  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), mats.tropicalBushMat);
  bush.scale.set(1.15, 0.85, 1.15);
  bush.position.y = 0.52;
  g.add(bush);

  const fMat = mats.flowerCardMats[flowerIdx % mats.flowerCardMats.length];
  for (let k = 0; k < 2; k++) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), fMat);
    fl.position.y = 0.68;
    fl.rotation.y = (k * Math.PI) / 2 + flowerIdx * 0.4;
    g.add(fl);
  }
  return g;
}

/**
 * Builds the Hero Main Observation Platform & Octagonal Thatched Lookout Gazebo
 * atop the northwest rocky summit, matching Reference 2, Reference 3 & Reference 5!
 */
export function buildMainObservationPlatform(
  centerX: number,
  deckY: number,
  centerZ: number,
  radius: number,
  entranceAngle: number,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'IslandViewpointMainPlatform';
  g.position.set(centerX, deckY, centerZ);

  const sides = 10;

  // 1. Thick octagonal/decagonal weathered timber observation deck
  const deckGeo = new THREE.CylinderGeometry(radius, radius + 0.16, 0.32, sides);
  const deckMesh = new THREE.Mesh(deckGeo, mats.dockTimber);
  deckMesh.position.y = -0.16;
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  tagHarbourWalkable(deckMesh);
  g.add(deckMesh);

  // Heavy perimeter fascia ring beam beneath deck edge
  const rimBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.18, radius + 0.18, 0.26, sides, 1, true),
    mats.darkTeak
  );
  rimBeam.position.y = -0.26;
  g.add(rimBeam);

  // Structural stone & heavy timber support pilings descending deep into the cliff summit
  for (let i = 0; i < sides; i++) {
    const ang = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const px = Math.sin(ang) * (radius - 0.55);
    const pz = Math.cos(ang) * (radius - 0.55);

    const pilingH = 7.8;
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, pilingH, 8), mats.darkTeak);
    piling.position.set(px, -pilingH * 0.5 - 0.24, pz);
    piling.castShadow = true;
    g.add(piling);

    // Stone masonry footing collar where stilts meet the rock face
    const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 2.2, 8), mats.stonePillar);
    stoneBase.position.set(px, -3.6, pz);
    g.add(stoneBase);

    // Diagonal cross-braces between adjacent perimeter pilings
    const nextAng = ((i + 1) / sides) * Math.PI * 2 + Math.PI / sides;
    const nx = Math.sin(nextAng) * (radius - 0.55);
    const nz = Math.cos(nextAng) * (radius - 0.55);
    const segLen = Math.hypot(nx - px, nz - pz);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, segLen), mats.darkTeak);
    tie.position.set((px + nx) * 0.5, -1.65, (pz + nz) * 0.5);
    tie.rotation.y = Math.atan2(nx - px, nz - pz);
    g.add(tie);
  }

  // 2. Perimeter Cliff-Edge Safety Railings with Stone Corner Pillars & Warm Lanterns
  const railR = radius - 0.28;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;

    // Check if this segment is the entrance opening facing the grand stone staircase
    let dEnt = aMid - entranceAngle;
    while (dEnt > Math.PI) dEnt -= Math.PI * 2;
    while (dEnt < -Math.PI) dEnt += Math.PI * 2;
    const isEntrance = Math.abs(dEnt) < 0.38;

    const x0 = Math.sin(a0) * railR;
    const z0 = Math.cos(a0) * railR;
    const x1 = Math.sin(a1) * railR;
    const z1 = Math.cos(a1) * railR;

    // Stone corner pillar with lantern at every vertex
    const pillar = createStoneLanternPillar(mats, 1.08, i % 2 === 0 || isEntrance);
    pillar.position.set(x0, 0, z0);
    g.add(pillar);

    if (!isEntrance) {
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      const segYaw = Math.atan2(x1 - x0, z1 - z0);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      // Top rail, mid rail & bottom kick-rail
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, segLen), mats.darkTeak);
      topRail.position.set(mx, 0.98, mz);
      topRail.rotation.y = segYaw;
      topRail.castShadow = true;
      g.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, segLen), mats.warmTimber);
      midRail.position.set(mx, 0.54, mz);
      midRail.rotation.y = segYaw;
      g.add(midRail);

      const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, segLen), mats.warmTimber);
      botRail.position.set(mx, 0.16, mz);
      botRail.rotation.y = segYaw;
      g.add(botRail);

      // Center vertical timber baluster post
      const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.02, 0.14), mats.darkTeak);
      midPost.position.set(mx, 0.51, mz);
      midPost.castShadow = true;
      g.add(midPost);
    }
  }

  // 3. Central Octagonal Thatched Lookout Gazebo Pavilion (Reference 3: Main Observation Platform)
  const gazeboR = 3.85;
  const gazeboSides = 8;
  const colH = 3.45;

  // Raised octagonal inner pavilion step (+0.12m)
  const innerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(gazeboR + 0.25, gazeboR + 0.35, 0.14, gazeboSides),
    mats.warmTimber
  );
  innerPlinth.position.y = 0.07;
  innerPlinth.receiveShadow = true;
  tagHarbourWalkable(innerPlinth);
  g.add(innerPlinth);

  // 8 carved teak columns with dark-iron bolted base brackets (Reference 3: Post & Base Detail)
  for (let i = 0; i < gazeboSides; i++) {
    const ang = (i / gazeboSides) * Math.PI * 2 + Math.PI / gazeboSides;
    const cx = Math.sin(ang) * gazeboR;
    const cz = Math.cos(ang) * gazeboR;

    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.28, 0.30), mats.darkIron);
    bracket.position.set(cx, 0.24, cz);
    g.add(bracket);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, colH, 10), mats.darkTeak);
    col.position.set(cx, 0.14 + colH * 0.5, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);

    // Decorative diagonal knee-brace to eaves ring
    const nextAng = ((i + 1) / gazeboSides) * Math.PI * 2 + Math.PI / gazeboSides;
    const nx = Math.sin(nextAng) * gazeboR;
    const nz = Math.cos(nextAng) * gazeboR;
    const eaveLen = Math.hypot(nx - cx, nz - cz);
    const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, eaveLen + 0.1), mats.darkTeak);
    eaveBeam.position.set((cx + nx) * 0.5, colH + 0.08, (cz + nz) * 0.5);
    eaveBeam.rotation.y = Math.atan2(nx - cx, nz - cz);
    eaveBeam.castShadow = true;
    g.add(eaveBeam);

    // Interior exposed roof rafter converging to peak (Reference 3: Roof Interior Detail)
    const rafterLen = Math.hypot(gazeboR, 2.35);
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, rafterLen), mats.warmTimber);
    rafter.position.set(cx * 0.5, colH + 1.22, cz * 0.5);
    rafter.lookAt(centerX, deckY + colH + 2.42, centerZ);
    g.add(rafter);

    // Keep players from clipping through gazebo columns
    circleColliders.push({
      id: `col_iv_gaz_col_${i}`,
      x: centerX + cx,
      z: centerZ + cz,
      radius: 0.32,
    });
  }

  // Two-tier conical thatched roof + timber vent cupola + spire finial
  const lowerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(gazeboR + 1.35, 2.25, gazeboSides),
    mats.thatchRoof
  );
  lowerRoof.position.y = colH + 1.15;
  lowerRoof.rotation.y = Math.PI / gazeboSides;
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  g.add(lowerRoof);

  const cupolaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.32, 0.55, gazeboSides),
    mats.darkTeak
  );
  cupolaBase.position.y = colH + 2.22;
  g.add(cupolaBase);

  const upperCap = new THREE.Mesh(
    new THREE.ConeGeometry(1.58, 0.96, gazeboSides),
    mats.thatchRoof
  );
  upperCap.position.y = colH + 2.86;
  upperCap.rotation.y = Math.PI / gazeboSides;
  upperCap.castShadow = true;
  g.add(upperCap);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 8), mats.brassMetal);
  spire.position.y = colH + 3.62;
  g.add(spire);

  // Warm hanging interior chandelier lantern inside the gazebo
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6), mats.darkIron);
  chain.position.y = colH + 0.55;
  g.add(chain);
  const innerLamp = createViewpointLantern(mats, 1.35);
  innerLamp.position.y = colH - 0.18;
  g.add(innerLamp);

  // Central octagonal timber table inside the pavilion (visual anchor, clear walkable ring around it)
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.82, 0.08, 8), mats.warmTimber);
  tableTop.position.y = 0.82;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  g.add(tableTop);
  const tablePed = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.68, 8), mats.darkTeak);
  tablePed.position.y = 0.44;
  g.add(tablePed);
  circleColliders.push({
    id: 'col_iv_gazebo_table',
    x: centerX,
    z: centerZ,
    radius: 1.05,
  });

  // 4. Perimeter Benches, Viewing Binoculars, Flower Pots & Waste Bin
  //    All placed cleanly on the wide 3.9m outer promenade ring around the gazebo!
  const benchRingR = radius - 1.52;
  const benchConfigs: { ang: number; style: 'wood' | 'stone'; id: string; label: string }[] = [
    { ang: -Math.PI * 0.62, style: 'wood', id: 'iv_main_bench_nw', label: 'Northwest Horizon Bench' },
    { ang: -Math.PI * 0.14, style: 'wood', id: 'iv_main_bench_sw', label: 'Crystal Beach Overlook Bench' },
    { ang: Math.PI * 0.86, style: 'stone', id: 'iv_main_bench_ne', label: 'Waterfall Valley Stone Bench' },
  ];
  for (const bc of benchConfigs) {
    const wx = centerX + Math.sin(bc.ang) * benchRingR;
    const wz = centerZ + Math.cos(bc.ang) * benchRingR;
    // Face outward toward the panoramic view (or slightly inward/along deck)
    const rotY = bc.ang;
    const bench =
      bc.style === 'stone'
        ? buildStoneBench(bc.id, bc.label, new THREE.Vector3(wx, deckY, wz), rotY, mats, interactables, circleColliders)
        : buildWoodenBench(bc.id, bc.label, new THREE.Vector3(wx, deckY, wz), rotY, mats, interactables, circleColliders);
    // Attach in world-aligned local space
    bench.position.set(wx - centerX, 0, wz - centerZ);
    g.add(bench);
  }

  // Two Interactive Viewing Binoculars on opposite scenic edges of the main deck!
  const binoR = radius - 1.12;
  const binoConfigs: { ang: number; id: string; label: string }[] = [
    {
      ang: -Math.PI * 0.36, // Looking West-Southwest over Crystal Beach & offshore sea-stacks
      id: 'iv_bino_crystal_beach',
      label: 'Crystal Beach & Sea-Stack Binoculars',
    },
    {
      ang: -Math.PI * 0.88, // Looking North-Northwest over deep turquoise ocean horizon
      id: 'iv_bino_ocean_horizon',
      label: 'Ocean Horizon Binoculars',
    },
  ];
  for (const b of binoConfigs) {
    const bx = centerX + Math.sin(b.ang) * binoR;
    const bz = centerZ + Math.cos(b.ang) * binoR;
    const bino = buildViewingBinoculars(
      b.id,
      b.label,
      new THREE.Vector3(bx, deckY, bz),
      b.ang,
      mats,
      interactables,
      circleColliders
    );
    bino.position.set(bx - centerX, 0, bz - centerZ);
    g.add(bino);
  }

  // Decorative terracotta hibiscus pots tucked near perimeter pillars
  const potAngles = [0.22, -0.58, -1.35, 2.15, -2.55];
  potAngles.forEach((pa, idx) => {
    const pot = createDeckFlowerPot(mats, idx);
    pot.position.set(Math.sin(pa) * (radius - 0.82), 0, Math.cos(pa) * (radius - 0.82));
    g.add(pot);
  });

  // Wooden waste bin near the staircase entrance
  const binAng = entranceAngle + 0.42;
  const binWx = centerX + Math.sin(binAng) * (radius - 1.0);
  const binWz = centerZ + Math.cos(binAng) * (radius - 1.0);
  const bin = buildWasteBin(new THREE.Vector3(binWx, deckY, binWz), mats, circleColliders);
  bin.position.set(binWx - centerX, 0, binWz - centerZ);
  g.add(bin);

  return g;
}

/**
 * Builds a Secondary Cliffside Viewing Deck or Small Resting Deck (Reference 3: Secondary Viewing Decks).
 */
export function buildSecondaryViewingDeck(
  spec: ViewpointDeckSpec,
  mats: HarbourMaterialPalette,
  interactables: HarbourInteractable[],
  circleColliders: HarbourCircleCollider[],
  boxColliders: HarbourBoxCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `IslandViewpointDeck_${spec.id}`;
  g.position.set(spec.x, spec.y, spec.z);
  g.rotation.y = spec.rotY;

  const hw = spec.width * 0.5;
  const hd = spec.depth * 0.5;

  // Weathered timber plank floor
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.24, spec.depth), mats.dockTimber);
  deck.position.y = -0.12;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Perimeter structural beams
  for (const sz of [-hd, hd]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.16, 0.28, 0.18), mats.darkTeak);
    b.position.set(0, -0.22, sz);
    g.add(b);
  }
  for (const sx of [-hw, hw]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, spec.depth + 0.16), mats.darkTeak);
    b.position.set(sx, -0.22, 0);
    g.add(b);
  }

  // Deep timber stilts with diagonal bracing anchored down into the rocky cliff
  const stiltH = Math.max(1.8, spec.y - spec.stiltBottomY);
  for (const sx of [-hw + 0.28, hw - 0.28]) {
    for (const sz of [-hd + 0.28, hd - 0.28]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, stiltH, 8), mats.darkTeak);
      stilt.position.set(sx, -stiltH * 0.5 - 0.16, sz);
      stilt.castShadow = true;
      g.add(stilt);

      // Corner stone-pillar lantern post above deck
      const post = createStoneLanternPillar(mats, 1.04, true);
      post.scale.setScalar(0.86);
      post.position.set(sx, 0, sz);
      g.add(post);
    }
  }

  // Safety railings on the 3 non-entry edges
  const addRailEdge = (
    x0: number,
    z0: number,
    x1: number,
    z1: number
  ) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;

    const topR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, len), mats.darkTeak);
    topR.position.set(mx, 0.94, mz);
    topR.rotation.y = yaw;
    g.add(topR);

    const midR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, len), mats.warmTimber);
    midR.position.set(mx, 0.52, mz);
    midR.rotation.y = yaw;
    g.add(midR);

    const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.96, 0.13), mats.darkTeak);
    midPost.position.set(mx, 0.48, mz);
    g.add(midPost);
  };

  if (spec.openSide !== '+z') addRailEdge(-hw + 0.22, hd - 0.22, hw - 0.22, hd - 0.22);
  if (spec.openSide !== '-z') addRailEdge(-hw + 0.22, -hd + 0.22, hw - 0.22, -hd + 0.22);
  if (spec.openSide !== '+x') addRailEdge(hw - 0.22, -hd + 0.22, hw - 0.22, hd - 0.22);
  if (spec.openSide !== '-x') addRailEdge(-hw + 0.22, -hd + 0.22, -hw + 0.22, hd - 0.22);

  // Helper to convert local deck coordinates to world coordinates
  const cosR = Math.cos(spec.rotY);
  const sinR = Math.sin(spec.rotY);
  const toWorld = (lx: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(spec.x + lx * cosR + lz * sinR, spec.y, spec.z - lx * sinR + lz * cosR);

  // Optional bench(es)
  if (spec.benchStyle === 'wood' || spec.benchStyle === 'both') {
    const wp = toWorld(0, -hd + 0.88);
    const b = buildWoodenBench(
      `${spec.id}_wood_bench`,
      `${spec.name} Bench`,
      wp,
      spec.rotY,
      mats,
      interactables,
      circleColliders
    );
    b.position.set(0, 0, -hd + 0.88);
    b.rotation.y = 0;
    g.add(b);
  }
  if (spec.benchStyle === 'stone' || spec.benchStyle === 'both') {
    const lx = spec.benchStyle === 'both' ? hw - 0.92 : 0;
    const lz = spec.benchStyle === 'both' ? 0 : -hd + 0.88;
    const lRot = spec.benchStyle === 'both' ? -Math.PI / 2 : 0;
    const wp = toWorld(lx, lz);
    const b = buildStoneBench(
      `${spec.id}_stone_bench`,
      `${spec.name} Stone Bench`,
      wp,
      spec.rotY + lRot,
      mats,
      interactables,
      circleColliders
    );
    b.position.set(lx, 0, lz);
    b.rotation.y = lRot;
    g.add(b);
  }

  // Optional viewing binoculars on the seaward edge
  if (spec.withBinoculars) {
    const lx = -hw + 0.95;
    const lz = hd - 0.95;
    const wp = toWorld(lx, lz);
    const bYaw = spec.binocularYaw ?? spec.rotY + Math.PI;
    const bino = buildViewingBinoculars(
      `${spec.id}_binoculars`,
      spec.binocularLabel ?? `${spec.name} Binoculars`,
      wp,
      bYaw,
      mats,
      interactables,
      circleColliders
    );
    bino.position.set(lx, 0, lz);
    bino.rotation.y = bYaw - spec.rotY;
    g.add(bino);
  }

  // Corner flower pots
  const pot = createDeckFlowerPot(mats, Math.abs(Math.round(spec.x)) % 3);
  pot.position.set(hw - 0.68, 0, hd - 0.68);
  g.add(pot);

  // Prevent unused parameter lint
  void boxColliders;

  return g;
}
