import * as THREE from 'three';
import type { MansionMaterials } from './mansionMaterials';
import {
  addMansionLantern,
  sampleMansionTerrainHeight,
  type AnimatedGateHandle,
} from './mansionTerrain';
import type {
  MansionBoxCollider,
  MansionCircleCollider,
  MansionInteractable,
} from './mansionTypes';
import {
  buildMansionExpandedInterior,
  type MansionExpandedInteriorHandle,
} from './mansionInteriorExpanded';

export interface MansionLocationsMainResult {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  mainGate: AnimatedGateHandle;
  mansionDoor: AnimatedGateHandle;
  expandedInterior: MansionExpandedInteriorHandle;
  update(elapsed: number, dt?: number): void;
}

/** Creates a smooth organically-perturbed foliage lobe geometry for realistic garden shrubs. */
function createOrganicShrubGeo(radius: number, seedOffset: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const bump =
      1.0 +
      0.14 * Math.sin(vx * 7.5 + seedOffset) * Math.cos(vz * 6.8 - seedOffset) +
      0.08 * Math.sin(vy * 9.2 + vx * 5.0);
    pos.setXYZ(i, vx * bump, vy * bump * 0.78, vz * bump);
  }
  geo.computeVertexNormals();
  return geo;
}

const SHARED_SHRUB_GEO_A = createOrganicShrubGeo(0.52, 0.7);
const SHARED_SHRUB_GEO_B = createOrganicShrubGeo(0.38, 2.3);
const SHARED_PETAL_GEO = new THREE.IcosahedronGeometry(0.085, 1);

function addFloralCluster(
  parent: THREE.Group,
  mats: MansionMaterials,
  cx: number,
  y: number,
  cz: number,
  radius: number,
  count: number,
  seed: number
): void {
  const flowerMats = [mats.flowerPink, mats.flowerWhite, mats.flowerPurple, mats.flowerMagenta];
  const foliageMats = [mats.foliageDeep, mats.foliageLush, mats.hedgeGreen];

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(seed + i * 2.1) * 0.45;
    const r = radius * (0.22 + 0.74 * Math.abs(Math.sin(seed * 1.7 + i * 3.3)));
    const fx = cx + Math.cos(a) * r;
    const fz = cz + Math.sin(a) * r;
    const scaleBase = 0.85 + 0.35 * Math.abs(Math.cos(seed + i * 1.9));

    // Layered multi-lobe organic shrub base (main canopy + 2 offset sub-lobes)
    const mainLobe = new THREE.Mesh(
      i % 2 === 0 ? SHARED_SHRUB_GEO_A : SHARED_SHRUB_GEO_B,
      foliageMats[i % foliageMats.length]
    );
    mainLobe.position.set(fx, y + 0.24 * scaleBase, fz);
    mainLobe.scale.set(1.15 * scaleBase, 0.92 * scaleBase, 1.05 * scaleBase);
    mainLobe.rotation.y = seed + i * 1.1;
    mainLobe.castShadow = true;
    mainLobe.receiveShadow = true;
    parent.add(mainLobe);

    const subLobe = new THREE.Mesh(
      SHARED_SHRUB_GEO_B,
      foliageMats[(i + 1) % foliageMats.length]
    );
    subLobe.position.set(
      fx + Math.cos(a + 1.2) * 0.28 * scaleBase,
      y + 0.34 * scaleBase,
      fz + Math.sin(a + 1.2) * 0.28 * scaleBase
    );
    subLobe.scale.set(0.82 * scaleBase, 0.78 * scaleBase, 0.86 * scaleBase);
    parent.add(subLobe);

    // Delicate multi-blossom cluster nestled into the upper foliage crown (not giant balls!)
    const fMat = flowerMats[(i + Math.floor(seed)) % flowerMats.length];
    const blossomCount = 4;
    for (let b = 0; b < blossomCount; b++) {
      const ba = (b / blossomCount) * Math.PI * 2 + i * 0.8;
      const br = 0.14 + (b % 2) * 0.12;
      const bloom = new THREE.Mesh(SHARED_PETAL_GEO, fMat);
      bloom.position.set(
        fx + Math.cos(ba) * br * scaleBase,
        y + (0.44 + (b % 2) * 0.08) * scaleBase,
        fz + Math.sin(ba) * br * scaleBase
      );
      bloom.scale.set(1.1, 0.72, 1.05);
      parent.add(bloom);
    }
  }
}

function addGardenBench(
  parent: THREE.Group,
  mats: MansionMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
  id: string,
  label: string,
  interactables: MansionInteractable[],
  circleColliders: MansionCircleCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.75), mats.teakWood);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = true;
  g.add(seat);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 0.64), mats.cushionCream);
  cushion.position.set(0, 0.62, 0);
  g.add(cushion);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 0.12), mats.teakWood);
  back.position.set(0, 0.86, -0.34);
  back.rotation.x = -0.14;
  g.add(back);

  for (const lx of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.68), mats.darkIron);
    leg.position.set(lx, 0.26, 0);
    g.add(leg);
  }
  parent.add(g);

  const fwd = new THREE.Vector3(0, 0, 1.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit on',
    position: new THREE.Vector3(x, y + 0.7, z),
    radius: 3.1,
    seatPosition: new THREE.Vector3(x, y + 0.66, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + fwd.x, y, z + fwd.z),
  });
  circleColliders.push({ id: `${id}_col`, x, z, radius: 0.95 });
}

export function buildMansionLocationsMain(
  mats: MansionMaterials,
  interactables: MansionInteractable[],
  boxColliders: MansionBoxCollider[],
  circleColliders: MansionCircleCollider[]
): MansionLocationsMainResult {
  const group = new THREE.Group();
  group.name = 'MansionLocationsMainGroup';
  const walkTargets: THREE.Object3D[] = [];
  const animatedPlumes: THREE.Mesh[] = [];

  // ============================================================================
  // 01 — GRAND MANSION ENTRANCE (Pillars, Openable Gates, Sign, Roundabout, Sedan)
  // ============================================================================
  const entY = sampleMansionTerrainHeight(-2, 48).y;

  // Grand Stone Gate Pillars with Ornate Caps & Glowing Lanterns
  for (const gx of [-11.5, 7.5]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.4, 2.8), mats.ivoryStucco);
    pillar.position.set(gx, entY + 3.2, 48);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 3.2), mats.creamStone);
    cap.position.set(gx, entY + 6.55, 48);
    group.add(cap);

    addMansionLantern(group, mats, gx, entY + 6.75, 48, 0.9, 1.2);
    boxColliders.push({
      id: `entrance_pillar_${gx}`,
      minX: gx - 1.5,
      maxX: gx + 1.5,
      minZ: 46.5,
      maxZ: 49.5,
    });
  }

  // Openable Ornate Double Wrought-Iron & Gold Entrance Gates
  const mainGateLeftPivot = new THREE.Group();
  mainGateLeftPivot.position.set(-10.0, entY + 0.1, 48);
  const mainGateRightPivot = new THREE.Group();
  mainGateRightPivot.position.set(6.0, entY + 0.1, 48);

  const leafW = 7.95;
  for (const [pivot, dir] of [
    [mainGateLeftPivot, 1],
    [mainGateRightPivot, -1],
  ] as Array<[THREE.Group, number]>) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.18, 0.14), mats.darkIron);
    topRail.position.set(dir * leafW * 0.5, 4.1, 0);
    pivot.add(topRail);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.22, 0.16), mats.darkIron);
    botRail.position.set(dir * leafW * 0.5, 0.35, 0);
    pivot.add(botRail);
    for (let i = 0; i < 14; i++) {
      const frac = i / 13;
      const archH = 3.8 + Math.sin(frac * Math.PI * 0.5) * 1.15;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, archH, 6), mats.darkIron);
      bar.position.set(dir * (0.35 + frac * (leafW - 0.6)), archH * 0.5 + 0.2, 0);
      pivot.add(bar);
    }
    const goldMedallion = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 22), mats.goldTrim);
    goldMedallion.position.set(dir * (leafW * 0.55), 2.45, 0.05);
    pivot.add(goldMedallion);
  }
  group.add(mainGateLeftPivot, mainGateRightPivot);

  const mainGateCollider: MansionBoxCollider = {
    id: 'main_entrance_gate_collider',
    minX: -10.1,
    maxX: 6.1,
    minZ: 47.4,
    maxZ: 48.6,
    enabled: false, // Starts open so players arriving from entrance can walk freely, and can be toggled closed/open!
  };
  boxColliders.push(mainGateCollider);

  const mainGate: AnimatedGateHandle = {
    id: 'main_entrance_gate',
    isOpen: true,
    openProgress: 1,
    leftPivot: mainGateLeftPivot,
    rightPivot: mainGateRightPivot,
    maxAngle: Math.PI * 0.48,
    collider: mainGateCollider,
  };
  mainGateLeftPivot.rotation.y = -mainGate.maxAngle;
  mainGateRightPivot.rotation.y = mainGate.maxAngle;

  interactables.push({
    id: 'main_entrance_gate',
    kind: 'gate_toggle',
    label: 'Grand Mansion Iron Gates',
    actionVerb: 'Open / Close',
    position: new THREE.Vector3(-2, entY + 1.5, 48),
    radius: 6.0,
    gateId: 'main_entrance_gate',
  });

  // Illuminated "SISHNA'S MANSION" Monument Sign right of the pillars
  const signWall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 1.15), mats.creamStone);
  signWall.position.set(13.8, entY + 1.9, 49.2);
  signWall.rotation.y = -0.18;
  signWall.castShadow = true;
  group.add(signWall);

  const signPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 2.7),
    new THREE.MeshStandardMaterial({
      map: mats.mansionSignTex,
      emissive: 0xffe092,
      emissiveIntensity: 0.32,
      roughness: 0.3,
    })
  );
  signPlaque.position.set(13.65, entY + 2.0, 49.82);
  signPlaque.rotation.y = -0.18;
  group.add(signPlaque);
  boxColliders.push({
    id: 'mansion_sign_col',
    minX: 9.6,
    maxX: 18.0,
    minZ: 48.2,
    maxZ: 50.4,
  });

  // Inner Fountain Roundabout between Gates & Front Garden (Z = 35)
  const rbY = sampleMansionTerrainHeight(-2, 35).y;
  const rbRim = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.42, 10, 28), mats.creamStone);
  rbRim.rotation.x = Math.PI / 2;
  rbRim.position.set(-2, rbY + 0.42, 35);
  group.add(rbRim);
  const rbWater = new THREE.Mesh(new THREE.CircleGeometry(3.55, 28), mats.poolShader);
  rbWater.rotation.x = -Math.PI / 2;
  rbWater.position.set(-2, rbY + 0.48, 35);
  group.add(rbWater);
  const rbPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 1.8, 12), mats.warmMarble);
  rbPedestal.position.set(-2, rbY + 1.15, 35);
  group.add(rbPedestal);
  const rbPlume = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 2.2, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xc2f8ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  rbPlume.position.set(-2, rbY + 2.6, 35);
  group.add(rbPlume);
  animatedPlumes.push(rbPlume);
  circleColliders.push({ id: 'roundabout_fountain', x: -2, z: 35, radius: 4.15 });

  // (Drivable Luxury Sedan is mounted dynamically by mansionScene.ts via createMansionLuxuryCar!)

  // ============================================================================
  // 03 — FRONT GARDEN (Circular Driveway, Tiered Marble Fountain, Hedges & Blooms)
  // ============================================================================
  const fgY = sampleMansionTerrainHeight(-2, 16).y;

  // Circular stone apron around the central fountain
  const fgApron = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.8, 0.14, 36), mats.travertineDeck);
  fgApron.position.set(-2, fgY + 0.04, 16);
  fgApron.receiveShadow = true;
  group.add(fgApron);
  walkTargets.push(fgApron);

  // Grand 3-Tier Marble Fountain
  const fRim = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.48, 12, 32), mats.warmMarble);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.set(-2, fgY + 0.48, 16);
  fRim.castShadow = true;
  group.add(fRim);
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(4.55, 32), mats.poolShader);
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.set(-2, fgY + 0.56, 16);
  group.add(fWater);

  const fCol1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.98, 2.2, 14), mats.warmMarble);
  fCol1.position.set(-2, fgY + 1.4, 16);
  group.add(fCol1);
  const fBowl1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 0.72, 0.58, 18), mats.warmMarble);
  fBowl1.position.set(-2, fgY + 2.5, 16);
  group.add(fBowl1);
  const fCol2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 1.45, 12), mats.warmMarble);
  fCol2.position.set(-2, fgY + 3.4, 16);
  group.add(fCol2);
  const fBowl2 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.4, 0.42, 14), mats.warmMarble);
  fBowl2.position.set(-2, fgY + 4.15, 16);
  group.add(fBowl2);

  const fPlume = new THREE.Mesh(
    new THREE.ConeGeometry(1.65, 3.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xbaf6ff, transparent: true, opacity: 0.68, side: THREE.DoubleSide })
  );
  fPlume.position.set(-2, fgY + 4.6, 16);
  group.add(fPlume);
  animatedPlumes.push(fPlume);
  circleColliders.push({ id: 'front_garden_fountain', x: -2, z: 16, radius: 5.15 });

  // Symmetrical Stone-Curbed Flower Planters with Sculpted Layered Shrubs & Delicate Blooms
  const fgBeds: Array<[number, number]> = [
    [-11.5, 12.5], [7.5, 12.5], [-11.5, 19.5], [7.5, 19.5],
  ];
  for (let i = 0; i < fgBeds.length; i++) {
    const [bx, bz] = fgBeds[i];
    // Low architectural limestone planter curb
    const curb = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 2.8), mats.creamStone);
    curb.position.set(bx, fgY + 0.17, bz);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.28, 2.35), mats.darkTimber);
    soil.position.set(bx, fgY + 0.22, bz);
    group.add(soil);
    addFloralCluster(group, mats, bx, fgY + 0.26, bz, 2.0, 9, i * 2.5);
    addMansionLantern(group, mats, bx + (bx < -2 ? -2.9 : 2.9), fgY, bz, 1.85, 0.9);
    boxColliders.push({
      id: `fg_bed_${i}`,
      minX: bx - 2.7,
      maxX: bx + 2.7,
      minZ: bz - 1.5,
      maxZ: bz + 1.5,
    });
  }

  addGardenBench(group, mats, -11.5, fgY, 16, Math.PI * 0.5, 'fg_bench_w', 'Front Garden Bench (West)', interactables, circleColliders);
  addGardenBench(group, mats, 7.5, fgY, 16, -Math.PI * 0.5, 'fg_bench_e', 'Front Garden Bench (East)', interactables, circleColliders);

  // ============================================================================
  // 02 — MAIN MANSION (2-Storey Luxury Residence + Walkable Ground-Floor Interior)
  // ============================================================================
  const mY = 6.2;
  const mansionG = new THREE.Group();
  mansionG.position.set(-2, mY, -12);

  // Raised Marble Plinth & Sweeping Front Portico Steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(33.0, 0.45, 18.6), mats.creamStone);
  plinth.position.set(0, 0.22, 0);
  plinth.receiveShadow = true;
  mansionG.add(plinth);
  walkTargets.push(plinth);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(10.5 + s * 1.1, 0.14, 0.9), mats.warmMarble);
    step.position.set(0, 0.36 - s * 0.11, 9.6 + s * 0.85);
    step.receiveShadow = true;
    mansionG.add(step);
    walkTargets.push(step);
  }

  // Walkable Ground-Floor Interior Marble Floor (world X: -17.5..13.5, Z: -20.5..-3.5 -> local X: -15.5..15.5, Z: -8.5..8.5)
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.12, 16.6), mats.warmMarble);
  interiorFloor.position.set(0, 0.42, 0);
  interiorFloor.receiveShadow = true;
  mansionG.add(interiorFloor);
  walkTargets.push(interiorFloor);

  // Ground-Floor Exterior Walls (leaving wide openable front doorway at local X in [-2.4..+2.4], Z = +8.3!)
  const wallH = 5.4;
  // Front wall left & right of entrance doorway
  const frontWallL = new THREE.Mesh(new THREE.BoxGeometry(13.0, wallH, 0.55), mats.ivoryStucco);
  frontWallL.position.set(-8.9, 0.45 + wallH * 0.5, 8.3);
  frontWallL.castShadow = true;
  mansionG.add(frontWallL);
  const frontWallR = new THREE.Mesh(new THREE.BoxGeometry(13.0, wallH, 0.55), mats.ivoryStucco);
  frontWallR.position.set(8.9, 0.45 + wallH * 0.5, 8.3);
  frontWallR.castShadow = true;
  mansionG.add(frontWallR);
  // Header above doorway
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.4, 0.55), mats.ivoryStucco);
  doorHeader.position.set(0, 5.15, 8.3);
  mansionG.add(doorHeader);
  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(30.8, wallH, 0.55), mats.ivoryStucco);
  backWall.position.set(0, 0.45 + wallH * 0.5, -8.3);
  backWall.castShadow = true;
  mansionG.add(backWall);
  // Side walls (West & East)
  for (const sx of [-15.3, 15.3]) {
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, wallH, 16.8), mats.ivoryStucco);
    sWall.position.set(sx, 0.45 + wallH * 0.5, 0);
    sWall.castShadow = true;
    mansionG.add(sWall);
  }

  // Colliders for Mansion Ground-Floor Perimeter Walls (allowing entry through front doorway!)
  boxColliders.push(
    { id: 'mansion_front_l', minX: -17.6, maxX: -4.4, minZ: -4.1, maxZ: -3.2 },
    { id: 'mansion_front_r', minX: 0.4, maxX: 13.6, minZ: -4.1, maxZ: -3.2 },
    { id: 'mansion_back', minX: -17.6, maxX: 13.6, minZ: -20.8, maxZ: -19.8 },
    { id: 'mansion_west', minX: -17.8, maxX: -16.8, minZ: -20.6, maxZ: -3.4 },
    { id: 'mansion_east', minX: 12.8, maxX: 13.8, minZ: -20.6, maxZ: -3.4 }
  );

  // Openable Grand Double Entrance Doors
  const doorLeftPivot = new THREE.Group();
  doorLeftPivot.position.set(-2.25, 0.45, 8.3);
  const doorRightPivot = new THREE.Group();
  doorRightPivot.position.set(2.25, 0.45, 8.3);
  for (const [pivot, dir] of [
    [doorLeftPivot, 1],
    [doorRightPivot, -1],
  ] as Array<[THREE.Group, number]>) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.18, 3.9, 0.16), mats.darkTimber);
    panel.position.set(dir * 1.1, 1.95, 0);
    pivot.add(panel);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.5, 0.18), mats.warmWindowGlow);
    glass.position.set(dir * 1.1, 2.2, 0);
    pivot.add(glass);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.goldTrim);
    handle.position.set(dir * 1.9, 1.85, 0.14);
    pivot.add(handle);
  }
  mansionG.add(doorLeftPivot, doorRightPivot);

  const mansionDoorCollider: MansionBoxCollider = {
    id: 'mansion_door_collider',
    minX: -4.3,
    maxX: 0.3,
    minZ: -4.0,
    maxZ: -3.3,
    enabled: false, // Starts open for smooth walk-in exploration, can be toggled!
  };
  boxColliders.push(mansionDoorCollider);

  const mansionDoor: AnimatedGateHandle = {
    id: 'mansion_front_door',
    isOpen: true,
    openProgress: 1,
    leftPivot: doorLeftPivot,
    rightPivot: doorRightPivot,
    maxAngle: Math.PI * 0.46,
    collider: mansionDoorCollider,
  };
  doorLeftPivot.rotation.y = -mansionDoor.maxAngle;
  doorRightPivot.rotation.y = mansionDoor.maxAngle;

  interactables.push({
    id: 'mansion_front_door',
    kind: 'door_toggle',
    label: 'Main Mansion Front Doors',
    actionVerb: 'Open / Close',
    position: new THREE.Vector3(-2, mY + 1.8, -3.5),
    radius: 3.8,
    gateId: 'mansion_front_door',
  });

  // Grand Columned Portico & Upper Balcony
  for (const cx of [-4.6, -2.5, 2.5, 4.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 5.4, 12), mats.ivoryStucco);
    col.position.set(cx, 3.15, 10.6);
    col.castShadow = true;
    mansionG.add(col);
    circleColliders.push({ id: `portico_col_${cx}`, x: -2 + cx, z: -12 + 10.6, radius: 0.55 });
  }
  const porticoDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 3.6), mats.creamStone);
  porticoDeck.position.set(0, 5.95, 9.6);
  mansionG.add(porticoDeck);
  const porticoRail = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.85, 0.22), mats.ivoryStucco);
  porticoRail.position.set(0, 6.58, 11.25);
  mansionG.add(porticoRail);

  // Upper Storey Volume, Balconies, Blue-Grey Hipped Roof & Iconic Octagonal Glass Cupola
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.35, 17.4), mats.creamStone);
  ceilingSlab.position.set(0, 5.95, 0);
  mansionG.add(ceilingSlab);

  const upperStorey = new THREE.Mesh(new THREE.BoxGeometry(24.6, 4.8, 14.2), mats.ivoryStucco);
  upperStorey.position.set(0, 8.5, -0.4);
  upperStorey.castShadow = true;
  mansionG.add(upperStorey);

  // Warm Glowing Arched Windows across Ground & Upper Storeys
  for (const wx of [-11.5, -7.2, 7.2, 11.5]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.24), mats.warmWindowGlow);
    win.position.set(wx, 3.1, 8.58);
    mansionG.add(win);
  }
  for (const wx of [-8.8, -4.4, 0, 4.4, 8.8]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(wx === 0 ? 3.4 : 2.2, 2.8, 0.24), mats.warmWindowGlow);
    win.position.set(wx, 8.4, 6.72);
    mansionG.add(win);
  }
  // Rear glowing windows facing Backyard
  for (const wx of [-9.0, 0, 9.0]) {
    const rWin1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 0.24), mats.warmWindowGlow);
    rWin1.position.set(wx, 3.0, -8.58);
    mansionG.add(rWin1);
    const rWin2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.24), mats.warmWindowGlow);
    rWin2.position.set(wx, 8.3, -7.52);
    mansionG.add(rWin2);
  }

  // Blue-Grey Classical Hipped Roof
  const roofEave = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.45, 15.8), mats.creamStone);
  roofEave.position.set(0, 11.0, -0.4);
  mansionG.add(roofEave);

  const hipRoof = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 17.8, 3.8, 4), mats.slateRoof);
  hipRoof.rotation.y = Math.PI / 4;
  hipRoof.scale.set(1.06, 1.0, 0.68);
  hipRoof.position.set(0, 13.05, -0.4);
  hipRoof.castShadow = true;
  mansionG.add(hipRoof);

  // Iconic Octagonal Glowing Glass Cupola Crown
  const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 2.4, 8), mats.ivoryStucco);
  cupolaBase.position.set(0, 15.1, -0.4);
  mansionG.add(cupolaBase);
  const cupolaGlass = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 1.65, 8), mats.warmWindowGlow);
  cupolaGlass.position.set(0, 15.25, -0.4);
  mansionG.add(cupolaGlass);
  const cupolaDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.45, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.slateRoof
  );
  cupolaDome.position.set(0, 16.25, -0.4);
  mansionG.add(cupolaDome);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8, 8), mats.goldTrim);
  finial.position.set(0, 20.1, -0.4);
  mansionG.add(finial);

  // ---- WALKABLE 3D MANSION INTERIOR FURNISHINGS (Grand Foyer, Living Sofa, Dining Table, Chandelier & Staircase) ----
  // Grand Golden Chandelier hanging in foyer
  const chandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), mats.goldTrim);
  chandRod.position.set(0, 5.1, 0.5);
  mansionG.add(chandRod);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 8, 24), mats.goldTrim);
  chandRing.rotation.x = Math.PI / 2;
  chandRing.position.set(0, 4.4, 0.5);
  mansionG.add(chandRing);
  const chandGlow = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), mats.lanternGlow);
  chandGlow.position.set(0, 4.4, 0.5);
  mansionG.add(chandGlow);

  // Curved Grand Staircase leading up to Upper Floor
  for (let i = 0; i < 14; i++) {
    const a = -0.55 + (i / 13) * 1.1;
    const stair = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.85), mats.warmMarble);
    stair.position.set(Math.sin(a) * 5.2, 0.65 + i * 0.34, -4.6 - Math.cos(a) * 2.2);
    stair.rotation.y = -a;
    mansionG.add(stair);
  }

  // Interior Living Room Plush Sofa (West side of ground floor)
  const intSofa = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 1.35), mats.cushionCream);
  intSofa.position.set(-8.5, 0.8, 0.5);
  mansionG.add(intSofa);
  const intSofaBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 0.28), mats.cushionRose);
  intSofaBack.position.set(-8.5, 1.25, -0.08);
  mansionG.add(intSofaBack);
  const intCoffee = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 1.15), mats.warmMarble);
  intCoffee.position.set(-8.5, 0.68, 2.35);
  mansionG.add(intCoffee);

  interactables.push({
    id: 'mansion_living_sofa',
    kind: 'sit',
    label: 'Living Room Sofa',
    actionVerb: 'Relax on',
    position: new THREE.Vector3(-10.5, mY + 1.0, -11.5),
    radius: 3.4,
    seatPosition: new THREE.Vector3(-10.5, mY + 1.08, -11.5),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(-10.5, mY + 0.46, -9.6),
  });

  // Interior Formal Dining Table (East side of ground floor)
  const intTable = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 1.85), mats.darkTimber);
  intTable.position.set(8.2, 1.28, 0.4);
  mansionG.add(intTable);
  for (const lx of [6.4, 10.0]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.82, 8), mats.darkTimber);
    leg.position.set(lx, 0.84, 0.4);
    mansionG.add(leg);
  }

  // Interactive Interior Rooms Directory & Dressing Room Wardrobe Access inside Foyer
  interactables.push({
    id: 'mansion_interior_rooms',
    kind: 'mansion_interior',
    label: 'Explore All 7 Mansion Rooms',
    actionVerb: 'Tour',
    position: new THREE.Vector3(-2, mY + 1.2, -11.5),
    radius: 4.5,
  });

  interactables.push({
    id: 'mansion_wardrobe_access',
    kind: 'wardrobe_open',
    label: "Sishna's Dressing & Wardrobe Room",
    actionVerb: 'Open Wardrobe',
    position: new THREE.Vector3(-2, mY + 1.2, -16.5),
    radius: 4.2,
  });

  // Mount Complete Two-Storey 5-Bedroom, 6-Bathroom Expanded Mansion Interior
  const expandedInterior = buildMansionExpandedInterior(mansionG, mats, interactables);
  walkTargets.push(...expandedInterior.walkTargets);

  group.add(mansionG);

  // ============================================================================
  // 06 — FLOWER GARDEN (Winding Paths, Floral Arches, Central Fountain & Benches)
  // ============================================================================
  const flY = sampleMansionTerrainHeight(-42, 8).y;

  // Central Small Tiered Flower Fountain
  const flRim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.34, 10, 24), mats.creamStone);
  flRim.rotation.x = Math.PI / 2;
  flRim.position.set(-42, flY + 0.35, 8);
  group.add(flRim);
  const flWater = new THREE.Mesh(new THREE.CircleGeometry(3.0, 24), mats.poolShader);
  flWater.rotation.x = -Math.PI / 2;
  flWater.position.set(-42, flY + 0.4, 8);
  group.add(flWater);
  const flPed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.8, 10), mats.warmMarble);
  flPed.position.set(-42, flY + 1.15, 8);
  group.add(flPed);
  const flBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.35, 0.34, 14), mats.warmMarble);
  flBowl.position.set(-42, flY + 2.0, 8);
  group.add(flBowl);
  circleColliders.push({ id: 'flower_garden_fountain', x: -42, z: 8, radius: 3.55 });

  // 3 Refined Wrought-Iron Lattice Rose Arches with Sculpted Trailing Ivy & Delicate Rose Clusters
  const archSpecs: Array<[number, number, number]> = [
    [-35, 8, Math.PI * 0.5],
    [-42, 1.5, 0],
    [-42, 14.5, 0],
  ];
  for (let i = 0; i < archSpecs.length; i++) {
    const [ax, az, arot] = archSpecs[i];
    const ay = sampleMansionTerrainHeight(ax, az).y;
    const archG = new THREE.Group();
    archG.position.set(ax, ay, az);
    archG.rotation.y = arot;

    // Twin wrought-iron lattice side frames (front & back posts + horizontal trellis rungs)
    for (const sx of [-2.15, 2.15]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.72), mats.creamStone);
      plinth.position.set(sx, 0.14, 0);
      archG.add(plinth);
      for (const lz of [-0.26, 0.26]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 3.05, 8), mats.darkIron);
        post.position.set(sx, 1.65, lz);
        post.castShadow = true;
        archG.add(post);
      }
      for (let r = 0; r < 6; r++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.56), mats.darkIron);
        rung.position.set(sx, 0.55 + r * 0.48, 0);
        archG.add(rung);
      }
    }

    // Graceful double-rib arched iron crown + trellis crossbars
    for (const lz of [-0.26, 0.26]) {
      const archRib = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.048, 8, 28, Math.PI),
        mats.darkIron
      );
      archRib.position.set(0, 3.15, lz);
      archG.add(archRib);
    }
    for (let k = 1; k < 10; k++) {
      const ang = (k / 10) * Math.PI;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.54, 6), mats.darkIron);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(Math.cos(ang) * 2.15, 3.15 + Math.sin(ang) * 2.15, 0);
      archG.add(bar);
    }

    // Dense organic green climbing ivy foliage draped naturally along the sides & crown
    const vineMats = [mats.foliageDeep, mats.foliageLush];
    const roseMats = [mats.flowerPink, mats.flowerWhite, mats.flowerMagenta];
    for (let k = 0; k <= 14; k++) {
      const ang = (k / 14) * Math.PI;
      const vx = Math.cos(ang) * 2.18;
      const vy = 3.15 + Math.sin(ang) * 2.18;
      const zOff = Math.sin(k * 2.3 + i) * 0.24;

      const foliageLobe = new THREE.Mesh(SHARED_SHRUB_GEO_B, vineMats[k % 2]);
      foliageLobe.position.set(vx, vy, zOff);
      foliageLobe.scale.set(0.68, 0.56, 0.82);
      foliageLobe.rotation.set(k * 0.4, k * 0.9, 0);
      archG.add(foliageLobe);

      // Small delicate clustered roses nestled in the green foliage
      for (let b = 0; b < 3; b++) {
        const rose = new THREE.Mesh(SHARED_PETAL_GEO, roseMats[(k + b) % roseMats.length]);
        rose.position.set(
          vx + Math.cos(b * 2.1 + k) * 0.16,
          vy + Math.sin(b * 1.9 + k) * 0.14,
          zOff + (b - 1) * 0.16
        );
        rose.scale.setScalar(0.95);
        archG.add(rose);
      }
    }
    // Climbing ivy sprigs ascending the lower side posts
    for (const sx of [-2.15, 2.15]) {
      for (let h = 0; h < 5; h++) {
        const py = 0.75 + h * 0.52;
        const leaf = new THREE.Mesh(SHARED_SHRUB_GEO_B, vineMats[h % 2]);
        leaf.position.set(sx + (sx > 0 ? 0.06 : -0.06), py, Math.sin(h * 1.7) * 0.22);
        leaf.scale.set(0.55, 0.48, 0.68);
        archG.add(leaf);
        const rose = new THREE.Mesh(SHARED_PETAL_GEO, roseMats[(h + i) % roseMats.length]);
        rose.position.set(sx + (sx > 0 ? 0.16 : -0.16), py + 0.05, Math.cos(h * 1.7) * 0.22);
        archG.add(rose);
      }
    }
    group.add(archG);
  }

  // Varied Pink, Purple & White Flower Beds around the Flower Garden
  const flowerBeds: Array<[number, number, number]> = [
    [-48, 4, 3.4], [-48, 12, 3.4], [-36, 3, 2.8], [-36, 13, 2.8],
    [-44, 19, 3.2], [-34, 20, 2.6], [-49, -2, 3.0],
  ];
  for (let i = 0; i < flowerBeds.length; i++) {
    const [fx, fz, fr] = flowerBeds[i];
    const fy = sampleMansionTerrainHeight(fx, fz).y;
    addFloralCluster(group, mats, fx, fy, fz, fr, 10, i * 4.1 + 1.2);
  }

  addGardenBench(group, mats, -47.5, flY, 8, Math.PI * 0.5, 'flower_bench_w', 'Flower Garden Bench', interactables, circleColliders);
  addGardenBench(group, mats, -37.5, flY, 17, -Math.PI * 0.75, 'flower_bench_s', 'Rose Arch Bench', interactables, circleColliders);

  // ============================================================================
  // 07 — OUTDOOR DINING AREA (Covered Timber Pergola, Long Table, 10 Chairs, Lanterns)
  // ============================================================================
  const odY = sampleMansionTerrainHeight(-44, -20).y;
  const odGroup = new THREE.Group();
  odGroup.position.set(-44, odY, -20);
  odGroup.rotation.y = 0.22;

  // Natural Stone Patio Floor
  const odPatio = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.34, 10.6), mats.travertineDeck);
  odPatio.position.set(0, 0.17, 0);
  odPatio.receiveShadow = true;
  odGroup.add(odPatio);
  walkTargets.push(odPatio);

  // 6 Timber Pergola Columns + Roof Beams + Slats
  for (const px of [-6.4, 0, 6.4]) {
    for (const pz of [-4.6, 4.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), mats.darkTimber);
      col.position.set(px, 2.4, pz);
      col.castShadow = true;
      odGroup.add(col);
    }
  }
  const odRoofBeamF = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.32, 0.36), mats.darkTimber);
  odRoofBeamF.position.set(0, 4.65, 4.6);
  odGroup.add(odRoofBeamF);
  const odRoofBeamB = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.32, 0.36), mats.darkTimber);
  odRoofBeamB.position.set(0, 4.65, -4.6);
  odGroup.add(odRoofBeamB);

  for (let s = -6; s <= 6; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 10.2), mats.teakWood);
    slat.position.set(s * 1.05, 4.88, 0);
    odGroup.add(slat);
  }

  // 4 Warm Woven Pendant Lanterns hanging above the Long Dining Table
  for (const lx of [-3.6, -1.2, 1.2, 3.6]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), mats.darkIron);
    cord.position.set(lx, 4.18, 0);
    odGroup.add(cord);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), mats.lanternGlow);
    lamp.scale.set(1.0, 1.25, 1.0);
    lamp.position.set(lx, 3.48, 0);
    odGroup.add(lamp);
  }

  // Long Teak Dining Table + Tableware & Candles
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 2.4), mats.teakWood);
  tableTop.position.set(0, 1.18, 0);
  tableTop.castShadow = true;
  odGroup.add(tableTop);
  for (const tx of [-3.2, 3.2]) {
    const tLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 1.8), mats.darkTimber);
    tLeg.position.set(tx, 0.72, 0);
    odGroup.add(tLeg);
  }
  // Plates & golden centerpiece bowls
  for (let p = -3; p <= 3; p++) {
    for (const pz of [-0.72, 0.72]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.04, 12), mats.warmMarble);
      plate.position.set(p * 1.1, 1.29, pz);
      odGroup.add(plate);
    }
    if (p % 2 === 0) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 8), mats.lanternGlow);
      candle.position.set(p * 1.2, 1.38, 0);
      odGroup.add(candle);
    }
  }

  // 8 Dining Chairs along both sides + 2 head chairs
  for (let c = -3; c <= 3; c += 2) {
    for (const cz of [-1.75, 1.75]) {
      const chSeat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.72), mats.cushionCream);
      chSeat.position.set(c * 1.05, 0.76, cz);
      odGroup.add(chSeat);
      const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.12), mats.teakWood);
      chBack.position.set(c * 1.05, 1.12, cz + (cz > 0 ? 0.34 : -0.34));
      odGroup.add(chBack);
    }
  }

  group.add(odGroup);
  boxColliders.push({
    id: 'outdoor_dining_table_col',
    minX: -48.5,
    maxX: -39.5,
    minZ: -21.8,
    maxZ: -18.2,
  });

  interactables.push({
    id: 'outdoor_dining_seat',
    kind: 'dine',
    label: 'Outdoor Dining Table',
    actionVerb: 'Sit & Dine at',
    position: new THREE.Vector3(-44, odY + 1.0, -17.8),
    radius: 4.5,
    seatPosition: new THREE.Vector3(-44, odY + 0.88, -18.2),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(-44, odY + 0.34, -15.4),
  });

  return {
    group,
    walkTargets,
    mainGate,
    mansionDoor,
    expandedInterior,
    update(elapsed: number, dt = 0.016) {
      expandedInterior.update(dt, elapsed);
      for (let i = 0; i < animatedPlumes.length; i++) {
        const p = animatedPlumes[i];
        p.scale.y = 0.92 + 0.14 * Math.sin(elapsed * 4.5 + i * 1.7);
        p.rotation.y = elapsed * 0.8;
      }
    },
  };
}
