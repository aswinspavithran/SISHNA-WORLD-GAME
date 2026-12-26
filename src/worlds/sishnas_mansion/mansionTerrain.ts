import * as THREE from 'three';
import {
  createTerrainSplatMaterial,
} from '../../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  createSculptedCliffCluster,
} from '../../scenes/exploreTerrain';
import type { MansionMaterials } from './mansionMaterials';
import type {
  MansionBoxCollider,
  MansionCircleCollider,
  MansionInteractable,
  MansionPlayableTextures,
  MansionSpawnLocation,
} from './mansionTypes';

export interface AnimatedGateHandle {
  id: string;
  isOpen: boolean;
  openProgress: number;
  leftPivot: THREE.Group;
  rightPivot?: THREE.Group;
  maxAngle: number;
  collider: MansionBoxCollider;
}

export interface MansionTerrainResult {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  harbourGate: AnimatedGateHandle;
  update(elapsed: number): void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hashNoise(x: number, z: number): number {
  const s1 = Math.sin(x * 0.11 + 0.9) * Math.cos(z * 0.10 - 1.2);
  const s2 = Math.sin(x * 0.22 - z * 0.19 + 2.4) * 0.5;
  const s3 = Math.cos(x * 0.39 + z * 0.34 - 0.7) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Signed landmass field for Sishna's Mansion coastal island estate
 * strictly matching the Original Master Map.
 * > 0 = estate land, <= 0 = surrounding ocean water.
 */
export function sampleEstateMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.05 * Math.sin(ang * 3.0 + 0.4) +
    0.03 * Math.cos(ang * 5.0 - 1.1) +
    0.018 * Math.sin(ang * 7.0 + 1.5);

  const nx = x / (76 * (1 + wobble));
  const nz = (z + 2) / (60 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Northeast Backyard Recreation Area promontory
  const dNe = Math.hypot((x - 42) / 36, (z + 42) / 24);
  mask = Math.max(mask, (1.0 - dNe) * 0.94);

  // Northwest Outdoor Dining & western garden terrace
  const dNw = Math.hypot((x + 44) / 32, (z + 22) / 24);
  mask = Math.max(mask, (1.0 - dNw) * 0.90);

  // West Flower Garden coastal headland
  const dW = Math.hypot((x + 46) / 28, (z - 8) / 24);
  mask = Math.max(mask, (1.0 - dW) * 0.86);

  // East Swimming Pool & Private Gazebo headland
  const dSe = Math.hypot((x - 38) / 32, (z - 18) / 28);
  mask = Math.max(mask, (1.0 - dSe) * 0.88);

  // South Grand Entrance driveway peninsula
  const dSouth = Math.hypot((x + 2) / 24, (z - 52) / 22);
  mask = Math.max(mask, (1.0 - dSouth) * 0.92);

  // Carve Southwest Harbour & Personal Yacht Cove
  const dDockCove = Math.hypot((x + 56) / 26, (z - 44) / 22);
  if (dDockCove < 1.0) {
    mask -= (1.0 - dDockCove) * 0.95;
  }

  // Carve Southeast Sailboat Cove
  const dSailCove = Math.hypot((x - 62) / 24, (z - 46) / 22);
  if (dSailCove < 1.0) {
    mask -= (1.0 - dSailCove) * 0.90;
  }

  return mask;
}

/** Stream centerline Z as a function of X in 09 Walking Garden. */
export function sampleStreamCenterZ(x: number): number {
  const t = clamp01((x - 20) / 36);
  return -36 + t * 24 + Math.sin(t * Math.PI * 1.35) * 3.0;
}

/** True if point (x, z) is on the arched wooden bridge in 09 Walking Garden. */
export function isOnWalkingBridge(x: number, z: number): boolean {
  const bx = x - 35;
  const bz = z + 24;
  // Bridge aligned roughly N-S across the E-W flowing stream at (35, -24)
  return Math.abs(bx) <= 3.0 && Math.abs(bz) <= 6.2;
}

/** True if point (x, z) is on the harbour stairway ramp connecting the small wall gate to the wooden dock. */
export function sampleHarbourRampY(x: number, z: number): number | null {
  // Runs from gate opening (-38, 28) at y=4.65 diagonally SW to dock head (-47, 36) at y=1.30
  const ax = -38;
  const az = 28;
  const bx = -47;
  const bz = 36;
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  const t = ((x - ax) * dx + (z - az) * dz) / lenSq;
  if (t < -0.12 || t > 1.08) return null;
  const px = ax + clamp01(t) * dx;
  const pz = az + clamp01(t) * dz;
  const perpDist = Math.hypot(x - px, z - pz);
  if (perpDist > 2.6) return null;
  return THREE.MathUtils.lerp(4.65, 1.32, clamp01(t));
}

/** True if point (x, z) is on the L-shaped Wooden Harbour Dock. */
export function isOnHarbourDock(x: number, z: number): boolean {
  // Main walkway running SW/W from (-46, 35) to (-63, 41)
  const onMainPier = x >= -63.5 && x <= -45.0 && z >= 34.0 && z <= 40.5;
  // South finger pier running down beside yacht berth
  const onFingerPier = x >= -57.5 && x <= -51.5 && z >= 39.5 && z <= 48.0;
  return onMainPier || onFingerPier;
}

/** True if point (x, z) is inside the Swimming Pool water basin. */
export function isInsideSwimmingPoolWater(x: number, z: number): boolean {
  // Rotated pool basin centered around (37, 13)
  const dx = x - 37;
  const dz = z - 13;
  const ca = Math.cos(0.18);
  const sa = Math.sin(0.18);
  const lx = dx * ca - dz * sa;
  const lz = dx * sa + dz * ca;
  if (Math.abs(lx) < 11.2 && Math.abs(lz) < 5.6) return true;
  // Curved eastern infinity lobe
  if (Math.hypot(lx - 9.5, lz) < 6.4) return true;
  return false;
}

/** True if (x, z) is open navigable ocean water suitable for the Personal Yacht. */
export function isNavigableOceanWater(x: number, z: number): boolean {
  if (Math.hypot(x, z) > 225) return false;
  // Keep clear of estate cliffs and wooden dock
  if (sampleEstateMask(x, z) > -0.08) return false;
  if (x >= -65.5 && x <= -44.0 && z >= 32.0 && z <= 49.5) return false;
  return true;
}

export function sampleMansionTerrainHeight(x: number, z: number): {
  y: number;
  mask: number;
  isPath: boolean;
  isStream: boolean;
} {
  const mask = sampleEstateMask(x, z);
  const n = hashNoise(x, z);

  if (mask <= -0.04) {
    const depth = THREE.MathUtils.lerp(-0.4, -7.5, smoothstep(-0.04, -0.45, mask));
    return { y: depth, mask, isPath: false, isStream: false };
  }

  const cliffRise = smoothstep(-0.04, 0.13, mask);
  let y = cliffRise * 4.45 + n * 0.28;

  // Gradual northward rise from Grand Entrance (4.2) -> Front Garden (5.0) -> Main Mansion (6.2) -> Backyard (7.4)
  const northSlope = smoothstep(48, -50, z);
  y += northSlope * 2.55 * cliffRise;

  // Flatten 02 Main Mansion grand terrace (Y = 6.2)
  const dMansion = Math.hypot((x + 2) / 26, (z + 12) / 18);
  if (dMansion < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 6.2, smoothstep(1.0, 0.35, dMansion) * 0.96);
  }

  // Flatten 03 Front Garden courtyard (Y = 5.0)
  const dFront = Math.hypot((x + 2) / 22, (z - 16) / 16);
  if (dFront < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 5.0, smoothstep(1.0, 0.35, dFront) * 0.94);
  }

  // Flatten 01 Grand Mansion Entrance driveway & roundabout (Y = 4.2)
  const dEnt = Math.hypot((x + 2) / 20, (z - 48) / 20);
  if (dEnt < 1.0 && mask > 0.04) {
    y = THREE.MathUtils.lerp(y, 4.2, smoothstep(1.0, 0.3, dEnt) * 0.95);
  }

  // Flatten 04 Swimming Pool & 05 Poolside Lounge eastern deck (Y = 5.2)
  const dPool = Math.hypot((x - 37) / 24, (z - 8) / 22);
  if (dPool < 1.0 && mask > 0.05) {
    y = THREE.MathUtils.lerp(y, 5.2, smoothstep(1.0, 0.35, dPool) * 0.94);
  }

  // Flatten 06 Flower Garden western terrace (Y = 4.8)
  const dFlower = Math.hypot((x + 42) / 24, (z - 10) / 20);
  if (dFlower < 1.0 && mask > 0.05) {
    y = THREE.MathUtils.lerp(y, 4.8, smoothstep(1.0, 0.32, dFlower) * 0.92);
  }

  // Flatten 07 Outdoor Dining Area northwest patio (Y = 5.8)
  const dDining = Math.hypot((x + 44) / 20, (z + 20) / 16);
  if (dDining < 1.0 && mask > 0.05) {
    y = THREE.MathUtils.lerp(y, 5.8, smoothstep(1.0, 0.32, dDining) * 0.94);
  }

  // Flatten 08 Private Gazebo southeast overlook (Y = 4.6)
  const dGaz = Math.hypot((x - 32) / 16, (z - 36) / 14);
  if (dGaz < 1.0 && mask > 0.04) {
    y = THREE.MathUtils.lerp(y, 4.6, smoothstep(1.0, 0.3, dGaz) * 0.94);
  }

  // Flatten 10 Backyard Recreation Area upper lawn (Y = 7.4)
  const dBackyard = Math.hypot((x - 38) / 28, (z + 46) / 18);
  if (dBackyard < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 7.4, smoothstep(1.0, 0.35, dBackyard) * 0.96);
  }

  // Carve 09 Walking Garden cascading stream channel
  const inStreamX = x > 20 && x < 58 && mask > 0.05;
  const streamZ = sampleStreamCenterZ(x);
  const dStream = Math.abs(z - streamZ);
  const isStream = inStreamX && dStream < 3.6;
  if (inStreamX && dStream < 6.4) {
    const carve = smoothstep(6.4, 1.8, dStream);
    y -= carve * 1.45;
  }

  // Paved driveways & stone estate pathways
  const onDriveway = Math.abs(x + 2) < 6.5 && z > 18 && z < 66;
  const onRoundabout = Math.hypot(x + 2, z - 35) < 10.5;
  const onFrontCourtyard = Math.hypot((x + 2) / 16, (z - 16) / 12) < 1.0;
  const onWestPath =
    (Math.abs(z - 12) < 3.4 && x > -44 && x < -12) ||
    (Math.abs(x + 36) < 3.2 && z > -22 && z < 28);
  const onEastPath =
    (Math.abs(z - 12) < 3.4 && x > 10 && x < 28) ||
    (Math.abs(x - 24) < 3.2 && z > -26 && z < 38);
  const onBackPath = Math.abs(x - 35) < 3.4 && z > -44 && z < -6;
  const isPath =
    mask > 0.08 &&
    (onDriveway || onRoundabout || onFrontCourtyard || onWestPath || onEastPath || onBackPath);

  return { y, mask, isPath, isStream };
}

/**
 * Authoritative walkable ground Y for Sishna & A* pathfinding across the entire estate,
 * including the wooden harbour dock, harbour gate stairs, walking bridge, and Main Mansion interior floor.
 */
export function sampleMansionWalkableY(x: number, z: number): number | null {
  // 1. Harbour dock
  if (isOnHarbourDock(x, z)) {
    return 1.32;
  }

  // 2. Harbour access stairway ramp through the small boundary-wall gate
  const rampY = sampleHarbourRampY(x, z);
  if (rampY !== null) {
    return rampY;
  }

  // 3. Arched wooden bridge in 09 Walking Garden
  if (isOnWalkingBridge(x, z)) {
    const bz = (z + 24) / 6.2;
    const arch = Math.cos(bz * Math.PI * 0.5) * 1.05;
    return 5.85 + Math.max(0, arch);
  }

  // 4. Inside Main Mansion ground floor (walkable interior!)
  if (x >= -17.5 && x <= 13.5 && z >= -20.5 && z <= -3.5) {
    return 6.62;
  }

  // 5. Swimming pool deck vs water basin
  if (isInsideSwimmingPoolWater(x, z)) {
    return null;
  }

  const h = sampleMansionTerrainHeight(x, z);
  if (h.mask <= 0.055) return null;
  if (h.isStream) return null;
  return h.y;
}

/** Returns the active numbered zone name & ID for HUD banner updates. */
export function getMansionZoneInfo(x: number, z: number): {
  id: MansionSpawnLocation | 'harbour_dock';
  title: string;
  zoneName: string;
} {
  if (
    isOnHarbourDock(x, z) ||
    sampleHarbourRampY(x, z) !== null ||
    (x < -44 && z > 28)
  ) {
    return {
      id: 'harbour_dock',
      title: 'PRIVATE HARBOUR & YACHT DOCK',
      zoneName: 'Private Harbour · Personal Yacht',
    };
  }
  if (x >= -18 && x <= 14 && z >= -22 && z <= -2) {
    return {
      id: 'main_mansion',
      title: '02 · MAIN MANSION',
      zoneName: 'Main Mansion Interior & Terrace',
    };
  }
  if (z > 38 && Math.abs(x + 2) < 24) {
    return {
      id: 'grand_mansion_entrance',
      title: '01 · GRAND MANSION ENTRANCE',
      zoneName: 'Grand Mansion Entrance',
    };
  }
  if (z >= 4 && z <= 38 && Math.abs(x + 2) <= 20) {
    return {
      id: 'front_garden',
      title: '03 · FRONT GARDEN',
      zoneName: 'Front Garden & Fountain',
    };
  }
  if (x > 16 && z > 25) {
    return {
      id: 'private_gazebo',
      title: '08 · PRIVATE GAZEBO',
      zoneName: 'Private Gazebo Overlook',
    };
  }
  if (x > 18 && z >= 2 && z <= 25) {
    return {
      id: 'swimming_pool',
      title: '04 · SWIMMING POOL',
      zoneName: 'Infinity Swimming Pool',
    };
  }
  if (x > 22 && z >= -14 && z < 2) {
    return {
      id: 'poolside_lounge',
      title: '05 · POOLSIDE LOUNGE',
      zoneName: 'Poolside Lounge Pergola',
    };
  }
  if (x < -18 && z >= -6) {
    return {
      id: 'flower_garden',
      title: '06 · FLOWER GARDEN',
      zoneName: 'Botanical Flower Garden',
    };
  }
  if (x < -18 && z < -6) {
    return {
      id: 'outdoor_dining_area',
      title: '07 · OUTDOOR DINING AREA',
      zoneName: 'Outdoor Dining Patio',
    };
  }
  if (x >= 16 && z < -34) {
    return {
      id: 'backyard_recreation_area',
      title: '10 · BACKYARD RECREATION AREA',
      zoneName: 'Backyard Recreation Lawn & Fire Pit',
    };
  }
  if (x >= 14 && z >= -34 && z < -14) {
    return {
      id: 'walking_garden',
      title: '09 · WALKING GARDEN',
      zoneName: 'Walking Garden & Wooden Bridge',
    };
  }
  return {
    id: 'main_mansion',
    title: '02 · MAIN MANSION',
    zoneName: 'Main Mansion Grounds',
  };
}

export function addMansionLantern(
  parent: THREE.Group,
  mats: MansionMaterials,
  x: number,
  y: number,
  z: number,
  height = 2.1,
  scale = 1.0
): void {
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06 * scale, 0.09 * scale, height, 6),
    mats.darkIron
  );
  post.position.set(x, y + height * 0.5, z);
  parent.add(post);

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.34 * scale, 6),
    mats.lanternGlow
  );
  housing.position.set(x, y + height + 0.14 * scale, z);
  parent.add(housing);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.24 * scale, 0.16 * scale, 6),
    mats.darkIron
  );
  cap.position.set(x, y + height + 0.38 * scale, z);
  parent.add(cap);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowSpriteTex,
      color: 0xffd282,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(x, y + height + 0.18 * scale, z);
  halo.scale.set(2.2 * scale, 2.2 * scale, 1);
  parent.add(halo);
}

export function buildMansionTerrain(
  textures: MansionPlayableTextures,
  mats: MansionMaterials,
  interactables: MansionInteractable[],
  boxColliders: MansionBoxCollider[],
  circleColliders: MansionCircleCollider[]
): MansionTerrainResult {
  const group = new THREE.Group();
  group.name = 'MansionTerrainGroup';
  const walkTargets: THREE.Object3D[] = [];

  // 1. Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), mats.skyShader);
  group.add(skyDome);

  // 2. Surrounding 3D Animated Ocean Surface
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(580, 580, 96, 96), mats.oceanShader);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0.0;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Sculpted Multi-Tiered Coastal Island Terrain
  const segX = 128;
  const segZ = 112;
  const terrainW = 200;
  const terrainD = 176;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vColors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x2d7a3a);
  const cLawn = new THREE.Color(0x49a64c);
  const cCliff = new THREE.Color(0x6e665f);
  const cPath = new THREE.Color(0xdcccb2);
  const cStream = new THREE.Color(0x24b4d8);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = sampleMansionTerrainHeight(x, z);
    posAttr.setY(i, h.y);

    if (h.mask < 0.08) {
      cTmp.copy(cCliff).multiplyScalar(0.84 + 0.16 * Math.sin(x * 0.25 + z * 0.22));
    } else if (h.isStream) {
      cTmp.copy(cStream);
    } else if (h.isPath) {
      cTmp.copy(cPath);
    } else {
      const lawnBlend = smoothstep(0.12, 0.4, h.mask) * (0.55 + 0.45 * hashNoise(x * 0.5, z * 0.5));
      cTmp.copy(cGrass).lerp(cLawn, lawnBlend);
    }
    vColors[i * 3] = cTmp.r;
    vColors[i * 3 + 1] = cTmp.g;
    vColors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(
    textures.grassTex,
    textures.sandTex,
    textures.cliffTex,
    0.08
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);
  walkTargets.push(terrainMesh);

  // 4. Sculpted Coastal Rocky Cliffs Ringing the Estate
  const cliffPlacements: Array<[number, number, number, number]> = [
    [-72, 16, 10, 9.5],
    [-70, -8, 11, 10.5],
    [-68, -32, 11, 11.5],
    [-36, 54, 9, 8.5],
    [-22, 62, 8.5, 8.0],
    [22, 60, 9, 8.5],
    [48, 44, 10, 9.5],
    [68, 22, 11, 11.0],
    [72, -6, 12, 12.0],
    [74, -34, 12, 13.0],
    [62, -58, 11, 12.5],
    [14, -62, 12, 12.0],
    [-34, -56, 11, 11.5],
  ];
  for (let i = 0; i < cliffPlacements.length; i++) {
    const [cx, cz, cr, ch] = cliffPlacements[i];
    const cluster = createSculptedCliffCluster(cr, ch, i * 2.7 + 1.1, mats.cliffRock, true);
    cluster.position.set(cx, -0.8, cz);
    group.add(cluster);
  }

  // 5. Continuous Estate Boundary Wall (Ashlar Stone + Wrought Iron Fence) with Harbour Access Gate
  const addWallSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    withCollider = true,
    colliderId?: string,
    skipStartPier = false
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = Math.max(4.0, sampleMansionTerrainHeight(mx, mz).y);
    const angle = Math.atan2(dx, dz);

    const segGroup = new THREE.Group();
    segGroup.position.set(mx, my, mz);
    segGroup.rotation.y = angle;

    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.3, len), mats.stoneWall);
    wallMesh.position.set(0, 0.85, 0);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    segGroup.add(wallMesh);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, len + 0.08), mats.creamStone);
    coping.position.set(0, 2.08, 0);
    segGroup.add(coping);

    // Grounded wrought-iron top railing with bottom bar and vertical balusters
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, len), mats.darkIron);
    railBot.position.set(0, 2.26, 0);
    segGroup.add(railBot);

    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, len), mats.darkIron);
    railTop.position.set(0, 2.94, 0);
    segGroup.add(railTop);

    const picketCount = Math.max(2, Math.floor(len / 0.85));
    const picketGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6);
    for (let p = 0; p <= picketCount; p++) {
      const pz = -len * 0.5 + 0.25 + (p / picketCount) * Math.max(0.1, len - 0.5);
      const picket = new THREE.Mesh(picketGeo, mats.darkIron);
      picket.position.set(0, 2.58, pz);
      segGroup.add(picket);
    }

    group.add(segGroup);

    // End stone pier with stepped cap (skipped when joining gate pillars directly)
    if (!skipStartPier) {
      const py = Math.max(4.0, sampleMansionTerrainHeight(x1, z1).y);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.24, 3.05, 1.24), mats.ivoryStucco);
      pier.position.set(x1, py + 1.38, z1);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 1.42), mats.creamStone);
      pierCap.position.set(x1, py + 2.98, z1);
      group.add(pierCap);
    }

    if (withCollider) {
      boxColliders.push({
        id: colliderId || `wall_${Math.round(mx)}_${Math.round(mz)}`,
        minX: Math.min(x1, x2) - 0.65,
        maxX: Math.max(x1, x2) + 0.65,
        minZ: Math.min(z1, z2) - 0.65,
        maxZ: Math.max(z1, z2) + 0.65,
      });
    }
  };

  // Southwest wall from Grand Entrance Left Pillar (-12, 48) -> to Harbour Gate right pillar (-36.0, 30.0)
  addWallSegment(-12, 48, -24, 42, true, undefined, true);
  addWallSegment(-24, 42, -36.0, 30.0);
  // GAP for Small Harbour Access Gate centered at (-38, 28) between (-36.0, 30.0) and (-40.0, 26.0)
  // West wall continuing around 06 Flower Garden & 07 Outdoor Dining
  addWallSegment(-40.0, 26.0, -56, 16, true, undefined, true);
  addWallSegment(-56, 16, -60, -2);
  addWallSegment(-60, -2, -58, -24);
  addWallSegment(-58, -24, -44, -40);
  // North boundary wall behind Main Mansion & Backyard Recreation Area
  addWallSegment(-44, -40, -18, -46);
  addWallSegment(-18, -46, 16, -54);
  addWallSegment(16, -54, 46, -58);
  addWallSegment(46, -58, 66, -46);
  // East cliff perimeter wall
  addWallSegment(66, -46, 62, -20);
  addWallSegment(62, -20, 56, -4);
  // South-East wall from Gazebo back to Grand Entrance Right Sign/Pillar
  addWallSegment(44, 38, 28, 46);
  addWallSegment(28, 46, 8, 48);

  // 6. SMALL INTERACTIVE HARBOUR ACCESS GATE at (-38, 28)
  // Cleanly proportioned limestone pillars, grounded plinths, barrel hinges, forged wrought-iron leaves
  const hgY = sampleMansionTerrainHeight(-38, 28).y;
  const harbourGateGroup = new THREE.Group();
  harbourGateGroup.position.set(-38, hgY, 28);
  // Align gate perpendicular to the SW harbour staircase (facing SW toward the dock)
  harbourGateGroup.rotation.y = Math.PI * 0.25;

  // Grounded stone threshold slab under the gate opening
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.36, 1.55), mats.creamStone);
  threshold.position.set(0, -0.10, 0);
  threshold.receiveShadow = true;
  harbourGateGroup.add(threshold);
  walkTargets.push(threshold);

  // Cleanly proportioned carved limestone gate pillars with plinth bases, cornices & post lanterns
  for (const gx of [-2.45, 2.45]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.72, 1.36), mats.creamStone);
    plinth.position.set(gx, 0.08, 0);
    plinth.receiveShadow = true;
    harbourGateGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.85, 1.12), mats.ivoryStucco);
    shaft.position.set(gx, 1.82, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    harbourGateGroup.add(shaft);

    const neckTrim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 1.24), mats.creamStone);
    neckTrim.position.set(gx, 3.28, 0);
    harbourGateGroup.add(neckTrim);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 1.38), mats.creamStone);
    cap.position.set(gx, 3.44, 0);
    cap.castShadow = true;
    harbourGateGroup.add(cap);

    addMansionLantern(harbourGateGroup, mats, gx, 3.55, 0, 0.42, 0.82);

    // Forged barrel hinge sockets anchored into inner face of each pillar
    const innerX = gx > 0 ? gx - 0.58 : gx + 0.58;
    for (const hy of [0.55, 2.25]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.14), mats.darkIron);
      strap.position.set(innerX, hy, 0);
      harbourGateGroup.add(strap);
      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 10), mats.darkIron);
      knuckle.position.set(gx > 0 ? 1.84 : -1.84, hy, 0);
      harbourGateGroup.add(knuckle);
    }
  }

  // Graceful arched wrought-iron overhead transom linking the two pillars
  const transomArch = new THREE.Mesh(
    new THREE.TorusGeometry(1.92, 0.055, 8, 28, Math.PI),
    mats.darkIron
  );
  transomArch.position.set(0, 3.15, 0);
  transomArch.scale.set(1.0, 0.42, 1.0);
  harbourGateGroup.add(transomArch);
  const transomLower = new THREE.Mesh(
    new THREE.TorusGeometry(1.88, 0.032, 6, 24, Math.PI),
    mats.darkIron
  );
  transomLower.position.set(0, 2.98, 0);
  transomLower.scale.set(1.0, 0.36, 1.0);
  harbourGateGroup.add(transomLower);

  // Openable double wrought-iron gate leaves pivoted cleanly on the hinge pins at x = +/- 1.84
  const hLeftPivot = new THREE.Group();
  hLeftPivot.position.set(-1.84, 0.08, 0);
  const hRightPivot = new THREE.Group();
  hRightPivot.position.set(1.84, 0.08, 0);

  const leafW = 1.80;
  for (const [pivot, dir] of [
    [hLeftPivot, 1],
    [hRightPivot, -1],
  ] as Array<[THREE.Group, number]>) {
    // Vertical hinge stile & meeting lock stile
    const hingeStile = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.48, 0.08), mats.darkIron);
    hingeStile.position.set(dir * 0.04, 1.32, 0);
    pivot.add(hingeStile);

    const lockStile = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.58, 0.08), mats.darkIron);
    lockStile.position.set(dir * (leafW - 0.04), 1.37, 0);
    pivot.add(lockStile);

    // Bottom, mid lock rail, and top horizontal rails
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.11, 0.08), mats.darkIron);
    botRail.position.set(dir * (leafW * 0.5), 0.16, 0);
    pivot.add(botRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.08, 0.07), mats.darkIron);
    midRail.position.set(dir * (leafW * 0.5), 1.24, 0);
    pivot.add(midRail);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.10, 0.08), mats.darkIron);
    topRail.position.set(dir * (leafW * 0.5), 2.52, 0);
    pivot.add(topRail);

    // Evenly spaced vertical pickets with forged spearhead finials
    for (let b = 1; b <= 6; b++) {
      const bx = dir * (b * (leafW / 7));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 2.38, 8), mats.darkIron);
      bar.position.set(bx, 1.34, 0);
      pivot.add(bar);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 6), mats.goldTrim);
      finial.position.set(bx, 2.64, 0);
      pivot.add(finial);
    }

    // Subtle brass latch plate & vertical handle near the center meeting stile
    const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.11), mats.goldTrim);
    latchPlate.position.set(dir * (leafW - 0.12), 1.24, 0);
    pivot.add(latchPlate);
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), mats.goldTrim);
    handleBar.position.set(dir * (leafW - 0.12), 1.24, 0.09);
    pivot.add(handleBar);
  }
  harbourGateGroup.add(hLeftPivot, hRightPivot);
  group.add(harbourGateGroup);

  const harbourGateCollider: MansionBoxCollider = {
    id: 'harbour_gate_collider',
    minX: -40.0,
    maxX: -36.0,
    minZ: 26.0,
    maxZ: 30.0,
    enabled: true,
  };
  boxColliders.push(harbourGateCollider);

  const harbourGate: AnimatedGateHandle = {
    id: 'harbour_gate',
    isOpen: false,
    openProgress: 0,
    leftPivot: hLeftPivot,
    rightPivot: hRightPivot,
    maxAngle: Math.PI * 0.52,
    collider: harbourGateCollider,
  };

  interactables.push({
    id: 'harbour_gate',
    kind: 'gate_toggle',
    label: 'Harbour Access Gate',
    actionVerb: 'Open / Close',
    position: new THREE.Vector3(-38, hgY + 1.2, 28),
    radius: 4.5,
    gateId: 'harbour_gate',
  });

  // 7. Grounded Architectural Stone & Timber Harbour Staircase from Gate (-38, 28) down to Wooden Dock (-47, 36)
  const stairStartX = -38;
  const stairStartZ = 28;
  const stairEndX = -47;
  const stairEndZ = 36;
  const stairDx = stairEndX - stairStartX;
  const stairDz = stairEndZ - stairStartZ;
  const stairHorizLen = Math.hypot(stairDx, stairDz);
  const stairAngle = Math.atan2(stairDx, stairDz);
  const stairTopY = 4.65;
  const stairBotY = 1.32;
  const stairWidth = 3.9;

  const stairGroup = new THREE.Group();
  stairGroup.position.set(stairStartX, 0, stairStartZ);
  stairGroup.rotation.y = stairAngle;

  // Solid grounded masonry ramp foundation underneath the stairs (reaches into cliff & seabed — zero floating gaps!)
  const numSteps = 16;
  const stepRun = stairHorizLen / numSteps;
  const stepRise = (stairTopY - stairBotY) / numSteps;

  for (let i = 0; i <= numSteps; i++) {
    const zCenter = (i + 0.5) * stepRun - 0.35;
    const topY = THREE.MathUtils.lerp(stairTopY, stairBotY, clamp01(i / numSteps));
    const foundationH = topY + 1.4; // Extends well below water/terrain surface

    // Solid grounded stone riser/foundation block
    const riserBlock = new THREE.Mesh(
      new THREE.BoxGeometry(stairWidth, foundationH, stepRun + 0.14),
      mats.stoneWall
    );
    riserBlock.position.set(0, topY - foundationH * 0.5 - 0.08, zCenter);
    riserBlock.receiveShadow = true;
    riserBlock.castShadow = true;
    stairGroup.add(riserBlock);

    // Crisp stone tread cap with warm timber nosing
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(stairWidth + 0.06, 0.14, stepRun + 0.12),
      mats.travertineDeck
    );
    tread.position.set(0, topY - 0.07, zCenter);
    tread.receiveShadow = true;
    tread.castShadow = true;
    stairGroup.add(tread);
    walkTargets.push(tread);

    const nosing = new THREE.Mesh(
      new THREE.BoxGeometry(stairWidth + 0.08, 0.06, 0.10),
      mats.teakWood
    );
    nosing.position.set(0, topY - 0.03, zCenter + stepRun * 0.5);
    stairGroup.add(nosing);
  }

  // Left & Right Stepped Stone Side Cheek Walls + Timber/Iron Handrails & Newel Posts
  const slopeAngle = Math.atan2(stairTopY - stairBotY, stairHorizLen);
  const railSlopeLen = Math.hypot(stairHorizLen, stairTopY - stairBotY) + 0.4;
  const midZ = stairHorizLen * 0.5;
  const midY = (stairTopY + stairBotY) * 0.5;

  for (const side of [-1, 1]) {
    const sx = side * (stairWidth * 0.5 + 0.22);

    // Sloped stone stringer curb resting cleanly on top of the cheek wall
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, railSlopeLen),
      mats.creamStone
    );
    stringer.position.set(sx, midY + 0.12, midZ);
    stringer.rotation.x = slopeAngle;
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    stairGroup.add(stringer);

    // Solid side masonry cheek wall reaching down to the seabed/cliff
    for (let s = 0; s < 6; s++) {
      const frac = (s + 0.5) / 6;
      const cz = frac * stairHorizLen;
      const cy = THREE.MathUtils.lerp(stairTopY, stairBotY, frac);
      const cheekH = cy + 1.5;
      const cheek = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, cheekH, stairHorizLen / 6 + 0.2),
        mats.stoneWall
      );
      cheek.position.set(sx, cy - cheekH * 0.5 + 0.08, cz);
      stairGroup.add(cheek);
    }

    // Sloped Teak Top Handrail & Mid Wrought-Iron Rail
    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.10, railSlopeLen),
      mats.teakWood
    );
    handrail.position.set(sx, midY + 1.08, midZ);
    handrail.rotation.x = slopeAngle;
    handrail.castShadow = true;
    stairGroup.add(handrail);

    const midIronRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, railSlopeLen),
      mats.darkIron
    );
    midIronRail.position.set(sx, midY + 0.64, midZ);
    midIronRail.rotation.x = slopeAngle;
    stairGroup.add(midIronRail);

    // Vertical balusters along the balustrade
    for (let b = 0; b <= 12; b++) {
      const frac = b / 12;
      const bz = frac * stairHorizLen;
      const by = THREE.MathUtils.lerp(stairTopY, stairBotY, frac);
      const isNewel = b === 0 || b === 6 || b === 12;
      if (isNewel) {
        const newel = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 1.18, 0.24),
          mats.darkTimber
        );
        newel.position.set(sx, by + 0.62, bz);
        newel.castShadow = true;
        stairGroup.add(newel);
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.30, 0.09, 0.30),
          mats.creamStone
        );
        cap.position.set(sx, by + 1.24, bz);
        stairGroup.add(cap);
        if (b === 12) {
          // Warm low-profile post lantern at the bottom landing onto the dock
          addMansionLantern(stairGroup, mats, sx, by + 1.28, bz, 0.32, 0.72);
        }
      } else {
        const bal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.92, 6),
          mats.darkIron
        );
        bal.position.set(sx, by + 0.62, bz);
        stairGroup.add(bal);
      }
    }
  }

  group.add(stairGroup);

  // 8. L-SHAPED WOODEN HARBOUR DOCK (Southwest Cove matching Master Map)
  const dockGroup = new THREE.Group();
  const mainPier = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.34, 6.4), mats.teakWood);
  mainPier.position.set(-54.2, 1.15, 37.2);
  mainPier.receiveShadow = true;
  mainPier.castShadow = true;
  dockGroup.add(mainPier);
  walkTargets.push(mainPier);

  const fingerPier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 9.2), mats.teakWood);
  fingerPier.position.set(-54.5, 1.15, 43.6);
  fingerPier.receiveShadow = true;
  fingerPier.castShadow = true;
  dockGroup.add(fingerPier);
  walkTargets.push(fingerPier);

  // Wooden pilings & warm dockside lanterns (kept clear of stair landing at -47, 36!)
  const pilingCoords: Array<[number, number, boolean]> = [
    [-45.2, 39.8, false],
    [-51.8, 34.4, true],
    [-51.8, 40.0, false],
    [-57.2, 34.4, true],
    [-62.8, 34.4, true],
    [-62.8, 40.0, true],
    [-57.0, 47.6, true],
    [-52.0, 47.6, true],
  ];
  for (const [px, pz, withLantern] of pilingCoords) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 8), mats.darkTimber);
    piling.position.set(px, -0.68, pz);
    dockGroup.add(piling);
    if (withLantern) {
      addMansionLantern(dockGroup, mats, px, 1.32, pz, 1.35, 0.9);
    }
  }
  group.add(dockGroup);

  // 9. Flowing Stream Surface in 09 Walking Garden + Secondary East Cliff Waterfall
  const streamPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const sx = 20 + (i / 16) * 38;
    const sz = sampleStreamCenterZ(sx);
    const sy = sampleMansionTerrainHeight(sx, sz).y + 0.55;
    streamPts.push(new THREE.Vector3(sx, sy, sz));
  }
  for (let i = 0; i < streamPts.length - 1; i++) {
    const a = streamPts[i];
    const b = streamPts[i + 1];
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(5.6, len + 0.8), mats.streamShader);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    seg.position.copy(mid);
    group.add(seg);
  }
  // Secondary east cliff waterfall where the Walking Garden stream meets the sea
  const streamWaterfall = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.2), mats.waterfallShader);
  streamWaterfall.position.set(59.5, 2.4, -10.5);
  streamWaterfall.rotation.y = Math.PI * 0.42;
  group.add(streamWaterfall);

  // 10. Instanced Lush Palm Trees & Coastal Greenery around the Estate Perimeter
  const foliage = new TropicalFoliageBatcher();
  const palmSpots: Array<[number, number, number]> = [
    [-20, 44, 1.15], [-28, 36, 1.05], [16, 44, 1.1], [24, 42, 1.0],
    [-24, 20, 1.15], [18, 22, 1.1], [-22, 4, 1.05], [18, 4, 1.1],
    [-30, -8, 1.15], [-52, 18, 1.1], [-54, -8, 1.15], [-50, -30, 1.2],
    [-24, -36, 1.2], [18, -32, 1.15], [48, -28, 1.1], [54, -4, 1.05],
    [46, 28, 1.05], [22, 34, 0.95], [56, -42, 1.15], [22, -52, 1.1],
    [-12, 56, 1.0], [10, 56, 1.05], [-42, -34, 1.1], [6, -46, 1.15],
  ];
  for (let i = 0; i < palmSpots.length; i++) {
    const [px, pz, sc] = palmSpots[i];
    const h = sampleMansionTerrainHeight(px, pz);
    if (h.mask > 0.08 && !h.isStream) {
      foliage.addPalm(px, h.y - 0.1, pz, sc * 2.2, i * 1.37);
      circleColliders.push({ id: `palm_${i}`, x: px, z: pz, radius: 0.75 });
    }
  }
  foliage.build(group);

  // Subtle estate perimeter path lanterns
  const lanternCoords: Array<[number, number]> = [
    [-10, 36], [6, 36], [-12, 24], [8, 24], [-22, 12], [-32, 20],
    [-34, 24], [18, 14], [24, 24], [22, -8], [26, -18], [40, -34],
  ];
  for (const [lx, lz] of lanternCoords) {
    const h = sampleMansionTerrainHeight(lx, lz);
    if (h.mask > 0.08) {
      addMansionLantern(group, mats, lx, h.y, lz, 2.0, 0.95);
    }
  }

  return {
    group,
    walkTargets,
    harbourGate,
    update(_elapsed: number) {
      // Animated shaders are ticked via mats.updateShaders(elapsed)
    },
  };
}
