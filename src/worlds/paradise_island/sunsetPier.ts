import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import { createSmallHarbourBoat, type MooredBoatHandle } from './harbourBoats';
import {
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';
import {
  buildMainSunsetGazebo,
  buildPierRailingSpan,
  buildSidePergolaPlatform,
  buildSunsetBench,
  buildSunsetDeckLounger,
  buildSunsetDirectionSign,
  buildSunsetInfoBoard,
  buildSunsetLoungeChair,
  buildSunsetPierEntranceArch,
  createCautionWaterSign,
  createLifebuoyPost,
  createPierPlanterBox,
  createPierWasteBin,
  createSmallWoodenTable,
  createSunsetLantern,
  createWaterPiling,
  createWaterSafetyLadder,
  SP_ARCH_X,
  SP_ARCH_Z,
  SP_DECK_Y,
  SP_LOWER_Y,
  SP_NORTH_JETTY_Y,
  SP_ROT_Y,
  spToWorld,
  worldToSp,
  type SunsetPierStructureContext,
} from './sunsetPierStructures';

export { SP_ARCH_X, SP_ARCH_Z, SP_DECK_Y };

/** Center of Sunset Pier for aerial camera framing. */
const SP_MID = spToWorld(22.0, 0.0);
export const SP_CENTER_X = SP_MID.x;
export const SP_CENTER_Z = SP_MID.z;

/**
 * Default player spawn when entering Sunset Pier from Paradise Island World Map.
 * Positioned on the stone-paved coastal approach framing the Timber Entrance Arch,
 * lantern-lined wooden walkway, and thatched Sunset Gazebo against the golden ocean!
 */
const SP_SPAWN_PT = spToWorld(-4.2, 0.0);
export const SUNSET_PIER_SPAWN = {
  x: SP_SPAWN_PT.x,
  z: SP_SPAWN_PT.z,
  rotY: SP_ROT_Y,
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface PierApproachPath {
  id: string;
  halfWidth: number;
  points: [number, number, number][];
  samples: SplineSample[];
}

function buildSplineSamples(points: [number, number, number][], steps = 32): SplineSample[] {
  const vecs = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.45);
  const out: SplineSample[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const len = Math.hypot(tan.x, tan.z) || 1;
    out.push({ x: p.x, y: p.y, z: p.z, tx: tan.x / len, tz: tan.z / len });
  }
  return out;
}

const ARCH_BACK_6 = spToWorld(-6.2, 0.0);
const ARCH_BACK_2 = spToWorld(-2.2, 0.0);
const ARCH_FRONT = spToWorld(0.4, 0.0);

/**
 * Continuous stone-paved coastal approach connecting Beachside Restaurant SE Pier
 * seamlessly onto Sunset Pier's Entrance Forecourt & Timber Arch!
 */
export const SP_APPROACH_PATHS: PierApproachPath[] = [
  {
    id: 'sp_coastal_approach',
    halfWidth: 1.82,
    points: [
      [94.2, 1.32, 11.1], // Seamless join with Beachside Restaurant SE Ocean Pier!
      [96.6, 1.56, 11.4],
      [ARCH_BACK_6.x, 1.88, ARCH_BACK_6.z],
      [ARCH_BACK_2.x, SP_DECK_Y, ARCH_BACK_2.z],
      [ARCH_FRONT.x, SP_DECK_Y, ARCH_FRONT.z],
    ],
    samples: buildSplineSamples(
      [
        [94.2, 1.32, 11.1],
        [96.6, 1.56, 11.4],
        [ARCH_BACK_6.x, 1.88, ARCH_BACK_6.z],
        [ARCH_BACK_2.x, SP_DECK_Y, ARCH_BACK_2.z],
        [ARCH_FRONT.x, SP_DECK_Y, ARCH_FRONT.z],
      ],
      34
    ),
  },
];

// Pier deck dimensional constants (in local u, v space)
const MAIN_WALK_HALF_W = 1.92;
const MAIN_WALK_END_U = 31.6;

// Side Pergola Viewing Platforms (left = -v, right = +v)
const PERGOLA_U_MIN = 14.4;
const PERGOLA_U_MAX = 20.2;
const PERGOLA_V_OUTER = 6.2;

// Lower Boat-Landing Stairs & Deck (right/+v side)
const STAIRS_U_MIN = 23.0;
const STAIRS_U_MAX = 25.4;
const STAIRS_V_START = 1.92;
const STAIRS_V_END = 5.35;
const LOWER_DECK_U_MIN = 21.8;
const LOWER_DECK_U_MAX = 26.8;
const LOWER_DECK_V_MIN = 5.25;
const LOWER_DECK_V_MAX = 8.45;

// Small North Boat Mooring Jetty (left/-v side, matching Ref 2)
const NORTH_STAIRS_U_MIN = 25.0;
const NORTH_STAIRS_U_MAX = 27.2;
const NORTH_JETTY_V_MIN = -6.0;
const NORTH_JETTY_V_MAX = -1.92;

// Main Panoramic Viewing Deck at seaward end
const MAIN_DECK_U_MIN = 31.4;
const MAIN_DECK_U_MAX = 42.6;
const MAIN_DECK_HALF_V = 7.6;

// Flanking sandy cove centers
const SOUTH_COVE_CENTER = spToWorld(-0.5, 9.2);
const NORTH_COVE_CENTER = spToWorld(3.5, -9.8);

function sampleNearestSPApproach(x: number, z: number): { dist: number; y: number; onPath: boolean } {
  let bestD = Infinity;
  let bestY = SP_DECK_Y;
  let onPath = false;
  for (const path of SP_APPROACH_PATHS) {
    const s = path.samples;
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i];
      const b = s[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lenSq = dx * dx + dz * dz || 1e-6;
      const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lenSq, 0, 1);
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const d = Math.hypot(x - px, z - pz) - path.halfWidth;
      if (d < bestD) {
        bestD = d;
        bestY = THREE.MathUtils.lerp(a.y, b.y, t);
        if (d <= 0) onPath = true;
      }
    }
  }
  return { dist: bestD, y: bestY, onPath };
}

/**
 * Evaluates whether (x, z) is on any walkable surface of Sunset Pier
 * and returns the exact floor/deck/stair/path elevation Y, or null if outside.
 */
export function sampleSunsetPierWalkableY(x: number, z: number): number | null {
  if (x < 92.0 || x > 154.0 || z < 2.0 || z > 52.0) return null;

  const { u, v } = worldToSp(x, z);

  // 1. Main Panoramic Viewing Deck (seaward end)
  if (
    u >= MAIN_DECK_U_MIN &&
    u <= MAIN_DECK_U_MAX - 0.18 &&
    Math.abs(v) <= MAIN_DECK_HALF_V - 0.18
  ) {
    // Slightly raised gazebo plinth
    if (u >= 34.3 && u <= 39.3 && v >= -4.7 && v <= 0.3) {
      return SP_DECK_Y + 0.09;
    }
    return SP_DECK_Y;
  }

  // 2. Main Wooden Walkway (Entrance Arch -> Main Viewing Deck)
  if (u >= -0.35 && u <= MAIN_WALK_END_U + 0.35 && Math.abs(v) <= MAIN_WALK_HALF_W - 0.16) {
    return SP_DECK_Y;
  }

  // 3. Two Side Pergola Viewing Platforms (North -v & South +v)
  if (
    u >= PERGOLA_U_MIN + 0.16 &&
    u <= PERGOLA_U_MAX - 0.16 &&
    Math.abs(v) <= PERGOLA_V_OUTER - 0.18
  ) {
    return SP_DECK_Y;
  }

  // 4. Wooden Stairs to South Lower Boat-Landing Deck
  if (
    u >= STAIRS_U_MIN + 0.12 &&
    u <= STAIRS_U_MAX - 0.12 &&
    v >= STAIRS_V_START - 0.25 &&
    v <= STAIRS_V_END + 0.2
  ) {
    const t = THREE.MathUtils.clamp((v - STAIRS_V_START) / (STAIRS_V_END - STAIRS_V_START), 0, 1);
    return THREE.MathUtils.lerp(SP_DECK_Y, SP_LOWER_Y, t);
  }

  // 5. South Lower Boat-Landing Deck
  if (
    u >= LOWER_DECK_U_MIN + 0.16 &&
    u <= LOWER_DECK_U_MAX - 0.16 &&
    v >= LOWER_DECK_V_MIN &&
    v <= LOWER_DECK_V_MAX - 0.16
  ) {
    return SP_LOWER_Y;
  }

  // 6. North Small Boat Mooring Jetty & Stairs
  if (
    u >= NORTH_STAIRS_U_MIN + 0.12 &&
    u <= NORTH_STAIRS_U_MAX - 0.12 &&
    v >= NORTH_JETTY_V_MIN + 0.18 &&
    v <= NORTH_JETTY_V_MAX + 0.25
  ) {
    if (v > -3.7) {
      const t = THREE.MathUtils.clamp((-v - 1.92) / (3.7 - 1.92), 0, 1);
      return THREE.MathUtils.lerp(SP_DECK_Y, SP_NORTH_JETTY_Y, t);
    }
    return SP_NORTH_JETTY_Y;
  }

  // 7. Stone Entrance Forecourt Plaza right in front of the Arch
  if (u >= -4.8 && u <= 0.2 && Math.abs(v) <= 2.35) {
    return SP_DECK_Y;
  }

  // 8. Curved Stone Coastal Approach Path from Beachside Restaurant
  const pg = sampleNearestSPApproach(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  return null;
}

/**
 * Surface material type at (x, z) for surface-aware footsteps!
 */
export function sampleSunsetPierSurface(
  x: number,
  z: number
): 'wood' | 'stone' | 'sand' | 'grass' | null {
  if (x < 93.0 || x > 154.0 || z < 2.0 || z > 52.0) return null;
  const { u, v } = worldToSp(x, z);

  if (u >= -0.3 && u <= MAIN_DECK_U_MAX && Math.abs(v) <= 9.0) {
    if (sampleSunsetPierWalkableY(x, z) !== null) return 'wood';
  }
  if (u >= -4.8 && u <= 0.2 && Math.abs(v) <= 2.4) return 'stone';
  const pg = sampleNearestSPApproach(x, z);
  if (pg.onPath) return 'stone';

  return null;
}

/**
 * Live HUD zone name when Sishna explores Sunset Pier.
 */
export function getSunsetPierZoneName(x: number, z: number): string | null {
  if (x < 94.5 || x > 154.0 || z < 3.0 || z > 52.0) return null;
  const { u, v } = worldToSp(x, z);

  if (u >= MAIN_DECK_U_MIN - 0.5) {
    if (u >= 34.0 && u <= 39.6 && v >= -5.0 && v <= 0.6) {
      return 'Sunset Pier Thatched Gazebo';
    }
    if (v > 2.2) {
      return 'Sunset Pergola & Lounger Terrace';
    }
    return 'Main Panoramic Viewing Deck';
  }
  if (u >= LOWER_DECK_U_MIN - 0.5 && u <= LOWER_DECK_U_MAX + 0.5 && v > 2.2) {
    return 'Lower Boat-Landing Deck';
  }
  if (u >= NORTH_STAIRS_U_MIN - 0.5 && u <= NORTH_STAIRS_U_MAX + 0.5 && v < -2.2) {
    return 'North Boat Mooring Jetty';
  }
  if (u >= PERGOLA_U_MIN - 0.5 && u <= PERGOLA_U_MAX + 0.5 && Math.abs(v) > 2.0) {
    return v < 0 ? 'North Side Pergola Deck' : 'South Side Pergola Deck';
  }
  if (u >= 0.0) {
    return 'Sunset Pier Wooden Walkway';
  }
  if (u >= -5.5 && Math.abs(v) <= 3.5) {
    return 'Sunset Pier Entrance Arch';
  }
  return 'Sunset Pier Coastal Approach';
}

/**
 * Blends the Southeastern Sunset Pier Rocky Headland, Twin Sandy Coves,
 * and sloping turquoise seabed into Paradise Island's continuous terrain mesh.
 */
export function blendSunsetPierTerrainY(x: number, z: number, baseY: number): number {
  if (x < 88.0 || x > 158.0 || z < 0.0 || z > 54.0) return baseY;

  let y = baseY;
  const { u, v } = worldToSp(x, z);

  // 1. Southeastern Rocky Coastal Headland anchoring the Pier Entrance (u in [-11 .. +1.5])
  const dHead = Math.hypot((u + 5.8) / 8.2, v / 11.2);
  if (dHead < 1.25) {
    const mask = 1.0 - THREE.MathUtils.smoothstep(dHead, 0.55, 1.25);
    const noise = Math.sin(x * 0.31 + z * 0.24) * 0.35 + Math.cos(x * 0.19 - z * 0.28) * 0.25;
    const targetH = 2.08 + noise;
    y = THREE.MathUtils.lerp(y, Math.max(y, targetH), mask);
  }

  // 2. Twin Flanking Sandy Coves (South Cove & North Cove, matching Ref 2!)
  const dSCove = Math.hypot((x - SOUTH_COVE_CENTER.x) / 6.2, (z - SOUTH_COVE_CENTER.z) / 5.2);
  if (dSCove < 1.15) {
    const t = 1.0 - THREE.MathUtils.smoothstep(dSCove, 0.45, 1.15);
    const sandH = THREE.MathUtils.lerp(0.68, -0.35, THREE.MathUtils.clamp(dSCove / 1.1, 0, 1));
    y = THREE.MathUtils.lerp(y, sandH, t);
  }
  const dNCove = Math.hypot((x - NORTH_COVE_CENTER.x) / 6.0, (z - NORTH_COVE_CENTER.z) / 5.0);
  if (dNCove < 1.15) {
    const t = 1.0 - THREE.MathUtils.smoothstep(dNCove, 0.45, 1.15);
    const sandH = THREE.MathUtils.lerp(0.62, -0.35, THREE.MathUtils.clamp(dNCove / 1.1, 0, 1));
    y = THREE.MathUtils.lerp(y, sandH, t);
  }

  // 3. Sloping Seabed under the Pier (shallow turquoise -0.75m near shore -> deeper -3.2m at Gazebo)
  if (u > 1.2 && u < 52.0 && Math.abs(v) < 22.0) {
    const seaMask =
      THREE.MathUtils.smoothstep(u, 1.2, 5.5) *
      (1.0 - THREE.MathUtils.smoothstep(Math.abs(v), 12.0, 22.0));
    const depth = THREE.MathUtils.lerp(-0.68, -3.25, THREE.MathUtils.clamp((u - 1.5) / 36.0, 0, 1));
    y = THREE.MathUtils.lerp(y, Math.min(y, depth), seaMask);
  }

  // 4. Smoothly grade underneath the stone coastal approach path
  const pg = sampleNearestSPApproach(x, z);
  if (pg.dist < 2.2) {
    const pBlend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.15, 2.2);
    y = THREE.MathUtils.lerp(y, pg.y - 0.12, pBlend);
  }

  return y;
}

/**
 * Coastal vertex coloring for Sunset Pier's seabed, sandy coves, granite rocks & tropical greenery.
 */
export function sampleSunsetPierTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x < 92.0 || x > 156.0 || z < 2.0 || z > 52.0) return false;

  const cDeepBed = new THREE.Color(0x0c5b82);
  const cShallowBed = new THREE.Color(0x5ed6cc);
  const cWetSand = new THREE.Color(0xc8aa7a);
  const cDrySand = new THREE.Color(0xedd9b4);
  const cGranite = new THREE.Color(0x8a8176);
  const cLushGrass = new THREE.Color(0x32752c);
  const cDeepGreen = new THREE.Color(0x214f20);

  if (y < -0.15) {
    const t = THREE.MathUtils.clamp((y + 2.8) / 2.65, 0, 1);
    out.copy(cDeepBed).lerp(cShallowBed, t);
    return true;
  }

  const dSCove = Math.hypot((x - SOUTH_COVE_CENTER.x) / 6.6, (z - SOUTH_COVE_CENTER.z) / 5.6);
  const dNCove = Math.hypot((x - NORTH_COVE_CENTER.x) / 6.4, (z - NORTH_COVE_CENTER.z) / 5.4);
  if ((dSCove < 1.1 || dNCove < 1.1) && y < 1.15) {
    if (y < 0.38) {
      out.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.15) / 0.53, 0, 1));
    } else {
      out.copy(cDrySand);
    }
    return true;
  }

  if (y < 1.2) {
    out.copy(cGranite).lerp(cWetSand, 0.35);
    return true;
  }

  const n = Math.sin(x * 0.29 + z * 0.25) * 0.5 + 0.5;
  out.copy(cLushGrass).lerp(cDeepGreen, n * 0.5);
  return true;
}

function buildApproachRibbon(path: PierApproachPath, mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const s = path.samples;
  const n = s.length;
  const hw = path.halfWidth;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const curbPositions: number[] = [];
  const curbIndices: number[] = [];

  let arcLen = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) arcLen += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
    const nx = -s[i].tz;
    const nz = s[i].tx;
    const y = s[i].y + 0.05;

    positions.push(s[i].x - nx * hw, y, s[i].z - nz * hw);
    positions.push(s[i].x + nx * hw, y, s[i].z + nz * hw);
    uvs.push(0, arcLen * 0.34);
    uvs.push(hw * 0.65, arcLen * 0.34);

    if (i < n - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }

    const cIn = hw - 0.02;
    const cOut = hw + 0.34;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.24, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.45, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.24, s[i].z + nz * cIn,
      s[i].x + nx * cOut, y - 0.45, s[i].z + nz * cOut
    );
    if (i < n - 1) {
      const b0 = i * 4;
      const b1 = (i + 1) * 4;
      curbIndices.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
      curbIndices.push(b0 + 2, b0 + 3, b1 + 2, b0 + 3, b1 + 3, b1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const ribbon = new THREE.Mesh(geo, mats.coastalPathStone);
  ribbon.receiveShadow = true;
  tagHarbourWalkable(ribbon);
  g.add(ribbon);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curb = new THREE.Mesh(curbGeo, mats.stonePillar);
  curb.receiveShadow = true;
  g.add(curb);

  return g;
}

export interface SunsetPierBuildResult {
  group: THREE.Group;
  boats: MooredBoatHandle[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, playable 3D Sunset Pier destination (Destination #10 of Paradise Island):
 * - Stone-paved coastal approach from Beachside Restaurant with low stone walls, lanterns & signboards
 * - Timber Pier Entrance Arch with stone pedestals & warm glowing lanterns
 * - Long Main Wooden Walkway on weathered water pilings with X-braced railings & lamp posts
 * - Two Side Pergola Viewing Platforms (North & South) with hanging lanterns & interactive sofas
 * - Lower Boat-Landing Deck & North Mooring Jetty with wooden stairs, safety ladder & bobbing boats
 * - Main Panoramic Viewing Deck with Grand Thatched Gazebo, pergola lounge, deck loungers,
 *   lounge chairs, wooden benches, lifebuoy rings, caution sign & "Watch Sunset" scenic interaction
 * - Coastal granite boulders, submerged reef rocks, twin sandy coves & swaying tropical palms
 */
export function buildSunsetPierEnvironment(
  mats: HarbourMaterialPalette,
  sampleIslandTerrainY: (x: number, z: number) => number
): SunsetPierBuildResult {
  const group = new THREE.Group();
  group.name = 'SunsetPierDestination';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const boats: MooredBoatHandle[] = [];

  const ctx: SunsetPierStructureContext = {
    mats,
    boxColliders,
    circleColliders,
    interactables,
  };

  // =========================================================================
  // 1. STONE-PAVED COASTAL APPROACH & ENTRANCE FORECOURT
  // =========================================================================
  for (const path of SP_APPROACH_PATHS) {
    group.add(buildApproachRibbon(path, mats));
  }

  // Entrance stone plaza slab flush with the Timber Entrance Arch
  const forecourt = new THREE.Group();
  const fcWorld = spToWorld(-2.4, 0);
  forecourt.position.set(fcWorld.x, SP_DECK_Y, fcWorld.z);
  forecourt.rotation.y = SP_ROT_Y;
  const fcSlab = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.34, 5.2), mats.plazaStone);
  fcSlab.position.y = -0.16;
  fcSlab.receiveShadow = true;
  tagHarbourWalkable(fcSlab);
  forecourt.add(fcSlab);

  // Low coastal stone retaining walls flanking the entrance forecourt
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 4.6), mats.stonePillar);
    wall.position.set(side * 2.48, 0.26, -0.15);
    wall.castShadow = true;
    wall.receiveShadow = true;
    forecourt.add(wall);

    const pLight = createSunsetLantern(mats, 'pathway');
    pLight.position.set(side * 2.12, 0.02, -1.9);
    forecourt.add(pLight);

    const planter = createPierPlanterBox(mats, 1.05);
    planter.position.set(side * 2.02, 0.02, -0.75);
    forecourt.add(planter);
  }
  group.add(forecourt);

  // Timber Pier Entrance Arch
  group.add(buildSunsetPierEntranceArch(ctx));

  // Interactive Information Board & Directional Signpost on the Entrance Approach
  const infoPt = spToWorld(-4.6, -2.55);
  group.add(
    buildSunsetInfoBoard(
      'sp_info_board_main',
      infoPt.x,
      Math.max(1.82, sampleIslandTerrainY(infoPt.x, infoPt.z)),
      infoPt.z,
      SP_ROT_Y + Math.PI - 0.55,
      ctx
    )
  );

  const dirPt = spToWorld(-6.2, 2.35);
  group.add(
    buildSunsetDirectionSign(
      'sp_direction_sign_main',
      dirPt.x,
      Math.max(1.75, sampleIslandTerrainY(dirPt.x, dirPt.z)),
      dirPt.z,
      SP_ROT_Y + 0.45,
      [
        { label: 'SUNSET PIER →', yaw: 0.0, height: 1.98 },
        { label: '← BEACHSIDE RESTAURANT', yaw: -0.45, height: 1.66 },
        { label: '← ISLAND HARBOUR', yaw: 0.42, height: 1.34 },
      ],
      ctx
    )
  );

  // =========================================================================
  // 2. MAIN WOODEN WALKWAY, WATER PILINGS, RAILINGS & LAMP POSTS
  // =========================================================================
  const pierGroup = new THREE.Group();
  pierGroup.name = 'SunsetPier_MainWalkwayAndDeck';
  pierGroup.position.set(SP_ARCH_X, SP_DECK_Y, SP_ARCH_Z);
  pierGroup.rotation.y = SP_ROT_Y;

  // Main wooden walkway deck slab (local Z = 0 .. MAIN_WALK_END_U)
  const walkLen = MAIN_WALK_END_U;
  const walkSlab = new THREE.Mesh(
    new THREE.BoxGeometry(MAIN_WALK_HALF_W * 2, 0.22, walkLen),
    mats.dockTimber
  );
  walkSlab.position.set(0, -0.11, walkLen * 0.5);
  walkSlab.castShadow = true;
  walkSlab.receiveShadow = true;
  tagHarbourWalkable(walkSlab);
  pierGroup.add(walkSlab);

  // Dark teak longitudinal stringer beams under walkway edges
  for (const side of [-1, 1]) {
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.30, walkLen + 0.2),
      mats.darkTeak
    );
    stringer.position.set(side * (MAIN_WALK_HALF_W - 0.10), -0.22, walkLen * 0.5);
    pierGroup.add(stringer);
  }

  // Deep timber water pilings & cross-braces along the main walkway (every 4.2m)
  for (let u = 2.6; u <= MAIN_WALK_END_U - 1.0; u += 4.2) {
    for (const side of [-1, 1]) {
      const pile = createWaterPiling(mats, -0.20, -3.6 - SP_DECK_Y, 0.165);
      pile.position.set(side * (MAIN_WALK_HALF_W - 0.22), 0, u);
      pierGroup.add(pile);
    }
    // Underwater/above-water crossbeam connecting each pair of pilings
    const xBeam = new THREE.Mesh(
      new THREE.BoxGeometry(MAIN_WALK_HALF_W * 2 - 0.35, 0.16, 0.16),
      mats.darkTeak
    );
    xBeam.position.set(0, -0.45, u);
    pierGroup.add(xBeam);
  }

  // Main Walkway Railings (with clean openings at Side Pergolas, South Boat Stairs & North Jetty!)
  // Remember: local +X = -v (north/left), local -X = +v (south/right)
  const railX_North = MAIN_WALK_HALF_W - 0.08;
  const railX_South = -(MAIN_WALK_HALF_W - 0.08);

  // North edge segments: [0..14.4], [20.2..25.0], [27.2..31.4]
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_North, 0, 0.2), new THREE.Vector3(railX_North, 0, PERGOLA_U_MIN), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_North, 0, PERGOLA_U_MAX), new THREE.Vector3(railX_North, 0, NORTH_STAIRS_U_MIN), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_North, 0, NORTH_STAIRS_U_MAX), new THREE.Vector3(railX_North, 0, MAIN_DECK_U_MIN), mats, 'x_brace'));

  // South edge segments: [0..14.4], [20.2..23.0], [25.4..31.4]
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_South, 0, 0.2), new THREE.Vector3(railX_South, 0, PERGOLA_U_MIN), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_South, 0, PERGOLA_U_MAX), new THREE.Vector3(railX_South, 0, STAIRS_U_MIN), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(railX_South, 0, STAIRS_U_MAX), new THREE.Vector3(railX_South, 0, MAIN_DECK_U_MIN), mats, 'x_brace'));

  // Pier Lamp Posts & Deck Lanterns along the Main Walkway (Reference 3 & 5)
  const walkwayLampPositions: [number, number, 'lamp_post' | 'deck_lantern'][] = [
    [railX_North, 4.8, 'deck_lantern'],
    [railX_South, 4.8, 'deck_lantern'],
    [railX_North, 9.6, 'lamp_post'],
    [railX_South, 9.6, 'deck_lantern'],
    [railX_North, 14.2, 'deck_lantern'],
    [railX_South, 14.2, 'lamp_post'],
    [railX_North, 22.4, 'lamp_post'],
    [railX_South, 22.8, 'deck_lantern'],
    [railX_North, 29.0, 'deck_lantern'],
    [railX_South, 29.0, 'lamp_post'],
  ];
  for (const [lx, lz, style] of walkwayLampPositions) {
    const l = createSunsetLantern(mats, style);
    if (style === 'lamp_post') {
      l.position.set(lx, 0, lz);
      l.rotation.y = lx > 0 ? Math.PI : 0; // arm points inward toward walkway
    } else {
      l.position.set(lx, 0.98, lz);
    }
    pierGroup.add(l);
  }

  // Low deck-edge safety lights along the walkway curbs
  for (let u = 3.0; u <= 29.0; u += 6.5) {
    for (const sx of [railX_North - 0.14, railX_South + 0.14]) {
      const edgeL = createSunsetLantern(mats, 'deck_edge');
      edgeL.position.set(sx, 0, u);
      edgeL.rotation.y = Math.PI / 2;
      pierGroup.add(edgeL);
    }
  }

  // =========================================================================
  // 3. TWO SIDE PERGOLA VIEWING PLATFORMS (NORTH & SOUTH)
  // =========================================================================
  group.add(buildSidePergolaPlatform('north', 17.3, -4.05, PERGOLA_U_MAX - PERGOLA_U_MIN, 4.35, ctx));
  group.add(buildSidePergolaPlatform('south', 17.3, 4.05, PERGOLA_U_MAX - PERGOLA_U_MIN, 4.35, ctx));

  // =========================================================================
  // 4. SOUTH LOWER BOAT-LANDING STAIRS & DECK + NORTH MOORING JETTY
  // =========================================================================
  // Wooden stairs descending from Main Walkway (local X = -1.92) to Lower Deck (local X = -5.35)
  const stairSteps = 9;
  const stairU = (STAIRS_U_MIN + STAIRS_U_MAX) * 0.5;
  const stairW = STAIRS_U_MAX - STAIRS_U_MIN;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const sx = THREE.MathUtils.lerp(-STAIRS_V_START, -STAIRS_V_END, t);
    const sy = THREE.MathUtils.lerp(0, SP_LOWER_Y - SP_DECK_Y, t);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, stairW), mats.warmTimber);
    tread.position.set(sx, sy - 0.06, stairU);
    tread.castShadow = true;
    tread.receiveShadow = true;
    tagHarbourWalkable(tread);
    pierGroup.add(tread);
  }
  // Stair stringers & stair railings
  for (const sz of [STAIRS_U_MIN + 0.08, STAIRS_U_MAX - 0.08]) {
    pierGroup.add(
      buildPierRailingSpan(
        new THREE.Vector3(-STAIRS_V_START, 0, sz),
        new THREE.Vector3(-STAIRS_V_END, SP_LOWER_Y - SP_DECK_Y, sz),
        mats,
        'x_brace'
      )
    );
  }

  // South Lower Boat-Landing Deck slab
  const lowerRelY = SP_LOWER_Y - SP_DECK_Y;
  const lowerLenU = LOWER_DECK_U_MAX - LOWER_DECK_U_MIN;
  const lowerWidV = LOWER_DECK_V_MAX - LOWER_DECK_V_MIN;
  const lowerCenterU = (LOWER_DECK_U_MIN + LOWER_DECK_U_MAX) * 0.5;
  const lowerCenterX = -((LOWER_DECK_V_MIN + LOWER_DECK_V_MAX) * 0.5);

  const lowerDeck = new THREE.Mesh(
    new THREE.BoxGeometry(lowerWidV, 0.22, lowerLenU),
    mats.dockTimber
  );
  lowerDeck.position.set(lowerCenterX, lowerRelY - 0.11, lowerCenterU);
  lowerDeck.castShadow = true;
  lowerDeck.receiveShadow = true;
  tagHarbourWalkable(lowerDeck);
  pierGroup.add(lowerDeck);

  // Pilings under Lower Boat-Landing Deck
  for (const px of [-LOWER_DECK_V_MIN - 0.28, -LOWER_DECK_V_MAX + 0.28]) {
    for (const pz of [LOWER_DECK_U_MIN + 0.28, LOWER_DECK_U_MAX - 0.28]) {
      const pile = createWaterPiling(mats, lowerRelY - 0.18, -3.6 - SP_DECK_Y, 0.15);
      pile.position.set(px, 0, pz);
      pierGroup.add(pile);
    }
  }

  // Mooring cleats & metallic safety ladder descending into water (Ref 2 & 3)
  const ladder = createWaterSafetyLadder(mats, 1.55);
  ladder.position.set(-LOWER_DECK_V_MAX - 0.06, lowerRelY, lowerCenterU + 0.9);
  ladder.rotation.y = -Math.PI / 2;
  pierGroup.add(ladder);

  const lowerLantern = createSunsetLantern(mats, 'deck_lantern');
  lowerLantern.position.set(-LOWER_DECK_V_MAX + 0.22, lowerRelY + 0.04, LOWER_DECK_U_MAX - 0.22);
  pierGroup.add(lowerLantern);

  // North Small Boat Mooring Jetty + Stairs (opposite side, matching Ref 2)
  const nRelY = SP_NORTH_JETTY_Y - SP_DECK_Y;
  const nCenterU = (NORTH_STAIRS_U_MIN + NORTH_STAIRS_U_MAX) * 0.5;
  const nWidthU = NORTH_STAIRS_U_MAX - NORTH_STAIRS_U_MIN;
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const sx = THREE.MathUtils.lerp(1.92, 3.7, t);
    const sy = THREE.MathUtils.lerp(0, nRelY, t);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, nWidthU), mats.warmTimber);
    tread.position.set(sx, sy - 0.05, nCenterU);
    tagHarbourWalkable(tread);
    pierGroup.add(tread);
  }
  const nJetty = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.20, 3.4), mats.dockTimber);
  nJetty.position.set(4.85, nRelY - 0.10, nCenterU);
  nJetty.receiveShadow = true;
  tagHarbourWalkable(nJetty);
  pierGroup.add(nJetty);

  for (const pz of [nCenterU - 1.35, nCenterU + 1.35]) {
    const pile = createWaterPiling(mats, nRelY - 0.16, -3.5 - SP_DECK_Y, 0.14);
    pile.position.set(5.85, 0, pz);
    pierGroup.add(pile);
  }

  // Two gently bobbing small coastal boats moored beside the Lower Boat-Landing & North Jetty (Ref 2!)
  const southBoat = createSmallHarbourBoat('sp_boat_south', 'Sunset Skiff', mats, 1.4);
  const sbWorld = spToWorld(LOWER_DECK_U_MIN - 1.45, LOWER_DECK_V_MIN + 1.55);
  southBoat.group.position.set(sbWorld.x, 0, sbWorld.z);
  southBoat.group.rotation.y = SP_ROT_Y + Math.PI * 0.5;
  southBoat.group.scale.setScalar(0.84);
  group.add(southBoat.group);
  boats.push(southBoat);

  const northBoat = createSmallHarbourBoat('sp_boat_north', 'Lagoon Tender', mats, 3.8);
  const nbWorld = spToWorld(nCenterU - 1.9, -4.6);
  northBoat.group.position.set(nbWorld.x, 0, nbWorld.z);
  northBoat.group.rotation.y = SP_ROT_Y - Math.PI * 0.45;
  northBoat.group.scale.setScalar(0.82);
  group.add(northBoat.group);
  boats.push(northBoat);

  // =========================================================================
  // 5. MAIN PANORAMIC VIEWING DECK AT THE SEAWARD END
  // =========================================================================
  const mainDeckLenU = MAIN_DECK_U_MAX - MAIN_DECK_U_MIN;
  const mainDeckWidV = MAIN_DECK_HALF_V * 2;
  const mainDeckCenterU = (MAIN_DECK_U_MIN + MAIN_DECK_U_MAX) * 0.5;

  const mainDeck = new THREE.Mesh(
    new THREE.BoxGeometry(mainDeckWidV, 0.26, mainDeckLenU),
    mats.dockTimber
  );
  mainDeck.position.set(0, -0.13, mainDeckCenterU);
  mainDeck.castShadow = true;
  mainDeck.receiveShadow = true;
  tagHarbourWalkable(mainDeck);
  pierGroup.add(mainDeck);

  // Dark teak perimeter fascia beams
  const frontFascia = new THREE.Mesh(new THREE.BoxGeometry(mainDeckWidV + 0.16, 0.34, 0.20), mats.darkTeak);
  frontFascia.position.set(0, -0.18, MAIN_DECK_U_MAX);
  pierGroup.add(frontFascia);
  const backFascia = frontFascia.clone();
  backFascia.position.z = MAIN_DECK_U_MIN;
  pierGroup.add(backFascia);
  for (const side of [-1, 1]) {
    const sideFascia = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, mainDeckLenU + 0.16), mats.darkTeak);
    sideFascia.position.set(side * MAIN_DECK_HALF_V, -0.18, mainDeckCenterU);
    pierGroup.add(sideFascia);
  }

  // Structural water piling grid under the Main Panoramic Viewing Deck
  for (const px of [-MAIN_DECK_HALF_V + 0.45, -2.6, 2.6, MAIN_DECK_HALF_V - 0.45]) {
    for (const pz of [MAIN_DECK_U_MIN + 0.45, mainDeckCenterU, MAIN_DECK_U_MAX - 0.45]) {
      const pile = createWaterPiling(mats, -0.22, -4.0 - SP_DECK_Y, 0.175);
      pile.position.set(px, 0, pz);
      pierGroup.add(pile);
    }
  }

  // Main Viewing Deck Safety Railings (all around perimeter except walkway connection!)
  const mdX = MAIN_DECK_HALF_V - 0.08;
  // Seaward front railing (mix of wooden X-brace and rope-accent center panorama rail)
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(-mdX, 0, MAIN_DECK_U_MAX - 0.08), new THREE.Vector3(-2.4, 0, MAIN_DECK_U_MAX - 0.08), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(-2.4, 0, MAIN_DECK_U_MAX - 0.08), new THREE.Vector3(2.4, 0, MAIN_DECK_U_MAX - 0.08), mats, 'rope'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(2.4, 0, MAIN_DECK_U_MAX - 0.08), new THREE.Vector3(mdX, 0, MAIN_DECK_U_MAX - 0.08), mats, 'x_brace'));
  // Left & Right side railings
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(-mdX, 0, MAIN_DECK_U_MIN + 0.08), new THREE.Vector3(-mdX, 0, MAIN_DECK_U_MAX - 0.08), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(mdX, 0, MAIN_DECK_U_MIN + 0.08), new THREE.Vector3(mdX, 0, MAIN_DECK_U_MAX - 0.08), mats, 'x_brace'));
  // Back railings flanking the main walkway entry
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(-mdX, 0, MAIN_DECK_U_MIN + 0.08), new THREE.Vector3(-MAIN_WALK_HALF_W, 0, MAIN_DECK_U_MIN + 0.08), mats, 'x_brace'));
  pierGroup.add(buildPierRailingSpan(new THREE.Vector3(MAIN_WALK_HALF_W, 0, MAIN_DECK_U_MIN + 0.08), new THREE.Vector3(mdX, 0, MAIN_DECK_U_MIN + 0.08), mats, 'x_brace'));

  // Warm corner lamp posts & deck lanterns on the Main Panoramic Viewing Deck
  for (const [lx, lz, st] of [
    [-mdX, MAIN_DECK_U_MAX - 0.14, 'lamp_post'],
    [mdX, MAIN_DECK_U_MAX - 0.14, 'lamp_post'],
    [-mdX, MAIN_DECK_U_MIN + 0.14, 'deck_lantern'],
    [mdX, MAIN_DECK_U_MIN + 0.14, 'deck_lantern'],
    [-2.4, MAIN_DECK_U_MAX - 0.14, 'deck_lantern'],
    [2.4, MAIN_DECK_U_MAX - 0.14, 'deck_lantern'],
  ] as [number, number, 'lamp_post' | 'deck_lantern'][]) {
    const l = createSunsetLantern(mats, st);
    if (st === 'lamp_post') {
      l.position.set(lx, 0, lz);
      l.rotation.y = lx > 0 ? Math.PI : 0;
    } else {
      l.position.set(lx, 0.98, lz);
    }
    pierGroup.add(l);
  }

  // South-Side Pergola Canopy on the Main Viewing Deck (matching Ref 2 & 5 bottom-center!)
  const spgX0 = -mdX + 0.26;
  const spgX1 = -3.45;
  const spgZ0 = MAIN_DECK_U_MIN + 1.45;
  const spgZ1 = MAIN_DECK_U_MIN + 5.65;
  const spgH = 2.74;
  for (const px of [spgX0, spgX1]) {
    for (const pz of [spgZ0, spgZ1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, spgH, 0.16), mats.darkTeak);
      col.position.set(px, spgH * 0.5, pz);
      col.castShadow = true;
      pierGroup.add(col);
    }
  }
  for (const pz of [spgZ0, spgZ1]) {
    const bm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(spgX0 - spgX1) + 0.5, 0.15, 0.14), mats.darkTeak);
    bm.position.set((spgX0 + spgX1) * 0.5, spgH + 0.04, pz);
    pierGroup.add(bm);
  }
  for (let i = 0; i < 9; i++) {
    const sz = THREE.MathUtils.lerp(spgZ0 - 0.2, spgZ1 + 0.2, i / 8);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(spgX0 - spgX1) + 0.35, 0.08, 0.10), mats.warmTimber);
    sl.position.set((spgX0 + spgX1) * 0.5, spgH + 0.14, sz);
    pierGroup.add(sl);
  }
  for (const lz of [spgZ0 + 1.1, spgZ1 - 1.1]) {
    const hl = createSunsetLantern(mats, 'hanging');
    hl.position.set((spgX0 + spgX1) * 0.5, spgH, lz);
    pierGroup.add(hl);
  }

  // Decorative Props on Main Viewing Deck & Walkway: Planters, Waste Bins, Lifebuoy Ring, Caution Sign (Ref 3)
  const planterLocs: [number, number][] = [
    [mdX - 0.65, MAIN_DECK_U_MIN + 0.65],
    [-mdX + 0.65, MAIN_DECK_U_MIN + 0.65],
    [mdX - 0.65, MAIN_DECK_U_MAX - 0.65],
    [-mdX + 0.65, MAIN_DECK_U_MAX - 0.65],
  ];
  for (const [px, pz] of planterLocs) {
    const pl = createPierPlanterBox(mats, 1.0);
    pl.position.set(px, 0, pz);
    pierGroup.add(pl);
  }

  const wasteBin = createPierWasteBin(mats);
  wasteBin.position.set(railX_North - 0.35, 0, 29.8);
  pierGroup.add(wasteBin);

  const lifebuoy1 = createLifebuoyPost(mats);
  lifebuoy1.position.set(railX_South + 0.26, 0, 21.8);
  lifebuoy1.rotation.y = Math.PI / 2;
  pierGroup.add(lifebuoy1);

  const lifebuoy2 = createLifebuoyPost(mats);
  lifebuoy2.position.set(mdX - 0.26, 0, MAIN_DECK_U_MAX - 2.1);
  lifebuoy2.rotation.y = -Math.PI / 2;
  pierGroup.add(lifebuoy2);

  const cautionSign = createCautionWaterSign(mats);
  cautionSign.position.set(railX_South + 0.28, 0, 25.8);
  cautionSign.rotation.y = Math.PI / 2;
  pierGroup.add(cautionSign);

  // Small wooden table between the two lounge chairs on the South Viewing Deck
  const deckTable = createSmallWoodenTable(mats);
  deckTable.position.set(-5.35, 0, MAIN_DECK_U_MIN + 3.55);
  pierGroup.add(deckTable);

  // "Watch Sunset" Scenic Overlook Brass Medallion at front center of Viewing Deck!
  const sunsetMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.05, 16),
    mats.brassMetal
  );
  sunsetMedallion.position.set(0, 0.025, MAIN_DECK_U_MAX - 0.85);
  tagHarbourInteractable(sunsetMedallion, 'sp_watch_sunset');
  pierGroup.add(sunsetMedallion);

  const sunsetViewStand = spToWorld(MAIN_DECK_U_MAX - 1.15, 0.0);
  const sunsetCamOrigin = spToWorld(MAIN_DECK_U_MAX - 0.45, 0.0);
  interactables.push({
    id: 'sp_watch_sunset',
    kind: 'sp_sunset_view',
    label: 'Sunset Ocean Panorama',
    actionVerb: 'Watch Sunset Panorama',
    position: new THREE.Vector3(sunsetViewStand.x, SP_DECK_Y, sunsetViewStand.z),
    radius: 2.6,
    binocularPos: new THREE.Vector3(sunsetCamOrigin.x, SP_DECK_Y + 1.65, sunsetCamOrigin.z),
    binocularYaw: SP_ROT_Y,
  });

  group.add(pierGroup);

  // =========================================================================
  // 6. GRAND THATCHED GAZEBO & INTERACTIVE SEATING (ALL GROUNDED!)
  // =========================================================================
  group.add(buildMainSunsetGazebo(36.8, -2.2, ctx));

  // Interactive Wooden Benches along the Main Walkway & Viewing Deck
  const benchSpecs: [string, string, number, number, number][] = [
    ['sp_bench_walk_1', 'Walkway Ocean Bench', 8.2, -1.32, SP_ROT_Y - Math.PI * 0.5],
    ['sp_bench_walk_2', 'Walkway Breeze Bench', 28.4, -1.32, SP_ROT_Y - Math.PI * 0.5],
    ['sp_bench_deck_n', 'North Sunset Deck Bench', 39.8, -6.55, SP_ROT_Y - Math.PI * 0.5],
  ];
  for (const [id, label, bu, bv, rot] of benchSpecs) {
    const bp = spToWorld(bu, bv);
    group.add(buildSunsetBench(id, label, bp.x, SP_DECK_Y, bp.z, rot, ctx));
  }

  // Two Interactive Cushioned Lounge Chairs under the South Deck Pergola
  const chair1Pos = spToWorld(MAIN_DECK_U_MIN + 2.35, 5.35);
  group.add(
    buildSunsetLoungeChair(
      'sp_lounge_chair_1',
      'Pergola Lounge Chair',
      chair1Pos.x,
      SP_DECK_Y,
      chair1Pos.z,
      SP_ROT_Y,
      ctx
    )
  );
  const chair2Pos = spToWorld(MAIN_DECK_U_MIN + 4.75, 5.35);
  group.add(
    buildSunsetLoungeChair(
      'sp_lounge_chair_2',
      'Sunset Lounge Chair',
      chair2Pos.x,
      SP_DECK_Y,
      chair2Pos.z,
      SP_ROT_Y + Math.PI,
      ctx
    )
  );

  // Two Interactive Wooden Deck Loungers facing the Golden-Hour Ocean Horizon!
  const lounger1Pos = spToWorld(MAIN_DECK_U_MAX - 2.3, 4.4);
  group.add(
    buildSunsetDeckLounger(
      'sp_deck_lounger_1',
      'Sunset Deck Lounger',
      lounger1Pos.x,
      SP_DECK_Y,
      lounger1Pos.z,
      SP_ROT_Y,
      ctx
    )
  );
  const lounger2Pos = spToWorld(MAIN_DECK_U_MAX - 2.3, 6.0);
  group.add(
    buildSunsetDeckLounger(
      'sp_deck_lounger_2',
      'Horizon Deck Lounger',
      lounger2Pos.x,
      SP_DECK_Y,
      lounger2Pos.z,
      SP_ROT_Y,
      ctx
    )
  );

  // =========================================================================
  // 7. NATURAL COASTLINE: GRANITE BOULDERS, SUBMERGED REEF ROCKS & TROPICAL PALMS
  // =========================================================================
  const natureGroup = new THREE.Group();
  natureGroup.name = 'SunsetPier_CoastalNature';

  // Sculpted coastal granite boulders flanking the Entrance Headland & Twin Sandy Coves (Ref 2 & 4)
  const boulderSpecs: [number, number, number, number][] = [
    [-2.5, 5.4, 2.2, 411],
    [-4.8, 7.2, 2.8, 412],
    [1.8, 4.6, 1.7, 413],
    [3.5, 13.5, 2.6, 414],
    [-1.2, 14.8, 3.1, 415],
    [-3.2, -5.8, 2.5, 416],
    [1.4, -4.8, 1.9, 417],
    [4.6, -14.2, 3.2, 418],
    [7.8, -12.6, 2.4, 419],
    [-6.5, -8.5, 2.7, 420],
  ];
  for (const [bu, bv, sc, seed] of boulderSpecs) {
    const wp = spToWorld(bu, bv);
    const wy = sampleIslandTerrainY(wp.x, wp.z);
    const cluster = createSculptedCliffCluster(sc * 1.1, sc * 1.25, seed, mats.cliffMat, true);
    cluster.position.set(wp.x, wy - 0.25, wp.z);
    natureGroup.add(cluster);
  }

  // Partially submerged shallow coastal rocks & coral clusters visible through the turquoise water (Ref 2 & 4!)
  const reefGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const subRockSpecs: [number, number, number][] = [
    [6.5, 6.8, 1.35],
    [10.2, 8.6, 1.55],
    [8.4, -6.5, 1.45],
    [12.8, -9.2, 1.65],
    [18.5, 10.2, 1.40],
    [22.5, -9.8, 1.50],
    [5.2, 11.4, 1.65],
    [14.2, 12.6, 1.30],
    [28.5, 11.5, 1.45],
    [30.2, -10.4, 1.35],
  ];
  for (let i = 0; i < subRockSpecs.length; i++) {
    const [ru, rv, sc] = subRockSpecs[i];
    const wp = spToWorld(ru, rv);
    const m = new THREE.Mesh(reefGeo, i % 2 === 0 ? mats.cliffMat : mats.mossRockMat);
    m.scale.set(sc * 1.2, sc * 0.55, sc * 1.0);
    m.position.set(wp.x, i % 3 === 0 ? 0.08 : -0.35, wp.z);
    m.rotation.set(0.2 * i, i * 1.1, 0.1);
    natureGroup.add(m);
  }

  // Coastal Tropical Coconut Palms & Flowering Shrubs framing the Stone Approach & Headland (Ref 2 & 5)
  const palmPts: [number, number, number][] = [
    [-3.2, -4.4, 1.08],
    [-6.8, -5.8, 1.16],
    [-9.2, -3.4, 1.12],
    [-3.8, 4.6, 1.04],
    [-7.4, 5.2, 1.14],
    [-10.4, 3.8, 1.06],
    [-8.6, 8.8, 1.18],
    [-6.2, -9.6, 1.15],
  ];

  // Curved palm trunk + arched fronds
  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.0, 0),
    new THREE.Vector3(0.75, 4.1, 0),
    new THREE.Vector3(1.15, 5.8, 0),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.19, 8, false);
  const frondGeo = new THREE.PlaneGeometry(0.95, 3.1, 2, 5);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i) + 1.55;
    const t = fy / 3.1;
    fPos.setY(i, fy);
    fPos.setZ(i, -Math.pow(t, 1.8) * 1.15);
    fPos.setX(i, fPos.getX(i) * Math.sin(t * Math.PI));
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < palmPts.length; i++) {
    const [pu, pv, sc] = palmPts[i];
    const wp = spToWorld(pu, pv);
    const py = Math.max(1.2, sampleIslandTerrainY(wp.x, wp.z));
    const palm = new THREE.Group();
    palm.position.set(wp.x, py - 0.12, wp.z);
    palm.rotation.y = SP_ROT_Y + (i % 2 === 0 ? 0.65 : -0.65) + i * 0.4;
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(trunkGeo, mats.palmBarkMat);
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.copy(trunkPts[3]);
    for (let f = 0; f < 10; f++) {
      const isUpper = f >= 6;
      const fa = (f / 10) * Math.PI * 2 + i * 0.5;
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = fa;
      frond.rotation.x = isUpper ? 0.52 : 0.94;
      frond.scale.setScalar(isUpper ? 0.85 : 1.05);
      crown.add(frond);
    }
    palm.add(crown);
    natureGroup.add(palm);
  }

  // Lush coastal shrubs & flowering hibiscus flanking the stone entrance approach
  const shrubGeo = new THREE.IcosahedronGeometry(0.85, 1);
  const flowerCardGeo = new THREE.PlaneGeometry(0.88, 0.88);
  const shrubSpecs: [number, number, number][] = [
    [-1.8, -3.4, 1.15],
    [-1.8, 3.4, 1.15],
    [-4.8, -3.8, 1.35],
    [-4.8, 3.8, 1.35],
    [-7.8, -3.2, 1.45],
    [-7.8, 3.2, 1.45],
  ];
  for (let i = 0; i < shrubSpecs.length; i++) {
    const [su, sv, r] = shrubSpecs[i];
    const wp = spToWorld(su, sv);
    const sy = Math.max(1.3, sampleIslandTerrainY(wp.x, wp.z));
    const bush = new THREE.Mesh(
      shrubGeo,
      i % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat
    );
    bush.scale.set(r * 1.1, r * 0.68, r * 1.0);
    bush.position.set(wp.x, sy + r * 0.35, wp.z);
    natureGroup.add(bush);

    const fMat = mats.flowerCardMats[i % mats.flowerCardMats.length];
    for (let k = 0; k < 2; k++) {
      const fl = new THREE.Mesh(flowerCardGeo, fMat);
      fl.position.set(wp.x, sy + r * 0.72, wp.z);
      fl.rotation.y = k * (Math.PI / 2) + i;
      fl.scale.setScalar(r * 0.65);
      natureGroup.add(fl);
    }
  }

  group.add(natureGroup);

  return {
    group,
    boats,
    boxColliders,
    circleColliders,
    interactables,
  };
}
