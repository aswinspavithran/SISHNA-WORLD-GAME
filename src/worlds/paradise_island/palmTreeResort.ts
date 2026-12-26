import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import {
  createTextSignTexture,
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourDoorController,
  HarbourInteractable,
} from './harbourTypes';

/**
 * PALM TREE RESORT — Geographical Anchor & Elevation Constants
 * Positioned directly North of Island Arrival Harbour's lagoon (Z = -35.4)
 * and East of Crystal Beach (X = -86, Z = -31.5), matching the Paradise Island Master Map.
 */
export const RESORT_DECK_Y = 2.15;
export const POOL_CENTER_X = 0.0;
export const POOL_CENTER_Z = -64.5;
export const POOL_WATER_Y = 1.98;

/** South Entrance Wooden Bridge connecting Harbour's North Lagoon Loop (Z=-35.4) to Resort Welcome Plaza (Z=-45.4). */
export const RESORT_BRIDGE_Z_SOUTH = -35.4;
export const RESORT_BRIDGE_Z_NORTH = -45.4;
export const RESORT_BRIDGE_HALF_W = 1.85;
export const RESORT_BRIDGE_ARCH_H = 0.58;

/** Default player spawn when entering Palm Tree Resort directly from the Paradise Island World Map. */
export const PALM_TREE_RESORT_SPAWN = {
  x: 0.0,
  z: -48.6,
  rotY: Math.PI, // Facing North straight across the Lagoon Swimming Pool, Central Palm Island & Main Lobby!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface ResortPathDef {
  id: string;
  halfWidth: number;
  points: [number, number, number][];
  samples: SplineSample[];
  hasSteps?: boolean;
  stoneBorder?: boolean;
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

function defineResortPath(
  id: string,
  halfWidth: number,
  points: [number, number, number][],
  opts?: { steps?: number; hasSteps?: boolean; stoneBorder?: boolean }
): ResortPathDef {
  return {
    id,
    halfWidth,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 32),
    hasSteps: opts?.hasSteps,
    stoneBorder: opts?.stoneBorder ?? true,
  };
}

/**
 * Complete stone pathway network for Palm Tree Resort, seamlessly linking:
 *  - Island Arrival Harbour (via South Entrance Bridge & outer connectors)
 *  - Crystal Beach (via scenic West Garden Connector to cb_crescent_promenade at [-59.5, -42.5])
 *  - All 6 Guest Villas, Main Lobby & Reception, Pool Complex, Pool Bar, Gazebos & Waterfall Overlook
 */
export const RESORT_PATHS: ResortPathDef[] = [
  // 1. Harbour West Outer Coastal -> North Lagoon Loop link (closes gap from [-15.8, -34.0] to [-10.2, -33.6])
  defineResortPath(
    'ptr_harbour_west_link',
    1.5,
    [
      [-15.8, 1.82, -34.0],
      [-13.0, 1.82, -33.8],
      [-10.2, 1.82, -33.6],
    ],
    { steps: 14, stoneBorder: false }
  ),
  // 2. Harbour East Outer Coastal -> North Lagoon Loop link (closes gap from [16.0, -34.0] to [10.2, -33.6])
  defineResortPath(
    'ptr_harbour_east_link',
    1.5,
    [
      [16.0, 1.82, -34.0],
      [13.1, 1.82, -33.8],
      [10.2, 1.82, -33.6],
    ],
    { steps: 14, stoneBorder: false }
  ),
  // 3. Resort South Entrance Promenade (Bridge North Landing -> Welcome Plaza -> Pool South Deck)
  defineResortPath(
    'ptr_south_entrance_promenade',
    2.1,
    [
      [0.0, 2.15, -45.2],
      [0.0, 2.15, -49.5],
      [0.0, 2.15, -54.2],
    ],
    { steps: 18, stoneBorder: false }
  ),
  // 4. CRITICAL 3-WAY CONNECTION: Crystal Beach Promenade -> Palm Tree Resort West Garden Entry!
  //    Joins cb_crescent_promenade smoothly between Changing Rooms (-53.2,-38.8) & Toilets (-59.8,-49.8)!
  defineResortPath(
    'ptr_crystal_beach_connector',
    1.72,
    [
      [-59.8, 1.46, -42.5],
      [-53.0, 1.70, -45.0],
      [-45.0, 1.92, -48.6],
      [-36.5, 2.08, -52.5],
      [-27.5, 2.15, -55.8],
      [-17.2, 2.15, -56.2],
    ],
    { steps: 48, hasSteps: true, stoneBorder: true }
  ),
  // 5. West Garden Loop (Welcome Plaza -> West Villas 1, 2, 3 -> Main Lobby Front)
  defineResortPath(
    'ptr_west_garden_loop',
    1.65,
    [
      [0.0, 2.15, -47.2],
      [-9.5, 2.15, -49.5],
      [-17.2, 2.15, -56.2],
      [-18.4, 2.15, -65.0],
      [-17.6, 2.15, -73.8],
      [-13.2, 2.15, -80.4],
      [-5.2, 2.15, -76.4],
    ],
    { steps: 48 }
  ),
  // 6. East Garden Loop (Welcome Plaza -> SE Gazebo -> East Villas 4, 5, 6 -> Pool Bar -> Dining Terrace -> Main Lobby)
  defineResortPath(
    'ptr_east_garden_loop',
    1.65,
    [
      [0.0, 2.15, -47.2],
      [9.8, 2.15, -49.5],
      [16.8, 2.15, -56.8],
      [18.2, 2.15, -65.8],
      [17.4, 2.15, -74.5],
      [12.8, 2.15, -80.4],
      [5.2, 2.15, -76.4],
    ],
    { steps: 48 }
  ),
  // 7. North Rear Garden & Waterfall Viewpoint Loop (behind Main Lobby linking Villa 3 & Villa 6)
  defineResortPath(
    'ptr_north_waterfall_loop',
    1.55,
    [
      [-13.2, 2.15, -80.4],
      [-14.2, 2.15, -86.8],
      [-8.5, 2.15, -91.4],
      [0.0, 2.15, -92.4],
      [9.0, 2.15, -91.4],
      [14.2, 2.15, -86.8],
      [12.8, 2.15, -80.4],
    ],
    { steps: 46 }
  ),
  // 8. Villa Access Spurs (connecting each Villa front steps cleanly into the garden loops)
  defineResortPath('ptr_villa1_spur', 1.5, [[-17.2, 2.15, -56.2], [-20.8, 2.15, -56.5]], { steps: 10, stoneBorder: false }),
  defineResortPath('ptr_villa2_spur', 1.5, [[-17.6, 2.15, -73.8], [-21.0, 2.15, -73.0]], { steps: 10, stoneBorder: false }),
  defineResortPath('ptr_villa3_spur', 1.5, [[-14.2, 2.15, -86.8], [-17.5, 2.15, -85.2]], { steps: 10, stoneBorder: false }),
  defineResortPath('ptr_villa4_spur', 1.5, [[16.8, 2.15, -56.8], [20.4, 2.15, -58.5]], { steps: 10, stoneBorder: false }),
  defineResortPath('ptr_villa5_spur', 1.5, [[17.4, 2.15, -74.5], [21.0, 2.15, -74.5]], { steps: 10, stoneBorder: false }),
  defineResortPath('ptr_villa6_spur', 1.5, [[14.2, 2.15, -86.8], [17.0, 2.15, -85.5]], { steps: 10, stoneBorder: false }),
];

export const RESORT_PLAZAS: { x: number; y: number; z: number; r: number }[] = [
  { x: 0.0, y: 2.15, z: -47.2, r: 4.3 },   // Resort Welcome Plaza (South Entrance)
  { x: 0.0, y: 2.15, z: -76.0, r: 4.5 },   // Main Lobby Front Forecourt Plaza
  { x: 13.5, y: 2.15, z: -77.5, r: 3.6 },  // Outdoor Dining Terrace Patio
  { x: -17.2, y: 2.15, z: -56.2, r: 2.6 }, // West Garden Junction (Crystal Beach Connector)
];

/**
 * Evaluates whether (x, z) lies inside the organic lagoon swimming pool water cavity
 * (two overlapping kidney lobes MINUS the central tropical palm island planter).
 */
export function isInsidePoolWater(x: number, z: number, margin = 0.0): boolean {
  const rx = 6.8 + margin;
  const rzW = 6.3 + margin;
  const rzE = 6.1 + margin;
  const dWest = Math.hypot((x + 4.2) / rx, (z - POOL_CENTER_Z) / rzW);
  const dEast = Math.hypot((x - 4.2) / rx, (z - POOL_CENTER_Z) / rzE);
  const inOuter = dWest <= 1.0 || dEast <= 1.0;
  if (!inOuter) return false;
  const islandRx = Math.max(0.5, 3.6 - margin * 0.5);
  const islandRz = Math.max(0.5, 3.1 - margin * 0.5);
  const dIsland = Math.hypot(x / islandRx, (z - POOL_CENTER_Z) / islandRz);
  return dIsland > 1.0;
}

/** Evaluates whether (x, z) is on the central tropical palm island planter inside the pool. */
export function isInsidePoolIsland(x: number, z: number, margin = 0.0): boolean {
  const dIsland = Math.hypot(x / (3.6 + margin), (z - POOL_CENTER_Z) / (3.1 + margin));
  return dIsland <= 1.0;
}

/** Evaluates whether (x, z) is inside the stone-paved Pool Deck surrounding the lagoon pool. */
export function isInsidePoolDeck(x: number, z: number): boolean {
  const dWest = Math.hypot((x + 4.2) / 11.4, (z - POOL_CENTER_Z) / 10.6);
  const dEast = Math.hypot((x - 4.2) / 11.4, (z - POOL_CENTER_Z) / 10.4);
  return dWest <= 1.0 || dEast <= 1.0;
}

interface OrientedPad {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  floorY: number;
  /** Optional ramp along local Z from zStart (yStart) to zEnd (floorY) */
  ramp?: { zStart: number; zEnd: number; yStart: number };
}

interface VillaSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  twoStory: boolean;
  enterable: boolean;
}

export const RESORT_VILLAS: VillaSpec[] = [
  { id: 'villa_1', name: 'Sunset Breeze Villa', x: -24.6, z: -56.5, rotY: Math.PI * 0.5, twoStory: true, enterable: true },
  { id: 'villa_2', name: 'Coral Horizon Villa', x: -24.8, z: -73.0, rotY: Math.PI * 0.45, twoStory: true, enterable: false },
  { id: 'villa_3', name: 'Emerald Palm Villa', x: -19.8, z: -87.8, rotY: Math.PI * 0.16, twoStory: false, enterable: false },
  { id: 'villa_4', name: 'Hibiscus Garden Villa', x: 24.2, z: -58.5, rotY: -Math.PI * 0.5, twoStory: false, enterable: true },
  { id: 'villa_5', name: 'Frangipani Suite Villa', x: 24.8, z: -74.5, rotY: -Math.PI * 0.54, twoStory: true, enterable: false },
  { id: 'villa_6', name: 'Waterfall Terrace Villa', x: 19.6, z: -88.2, rotY: -Math.PI * 0.2, twoStory: false, enterable: false },
];

const RESORT_WALKABLE_PADS: OrientedPad[] = [
  // Main Lobby & Reception elevated floor + front steps ramp
  { id: 'pad_ptr_lobby', cx: 0.0, cz: -83.0, halfW: 7.4, halfD: 4.5, rotY: 0, floorY: 2.65 },
  {
    id: 'pad_ptr_lobby_steps',
    cx: 0.0,
    cz: -77.6,
    halfW: 3.6,
    halfD: 1.4,
    rotY: 0,
    floorY: 2.65,
    ramp: { zStart: 1.4, zEnd: -1.2, yStart: 2.15 },
  },
  // Pool Pavilion / Bar octagonal deck
  { id: 'pad_ptr_pool_bar', cx: 12.2, cz: -67.8, halfW: 3.4, halfD: 3.4, rotY: 0, floorY: 2.35 },
  // West Poolside Garden Gazebo
  { id: 'pad_ptr_gazebo_w', cx: -12.8, cz: -61.8, halfW: 2.8, halfD: 2.8, rotY: 0, floorY: 2.35 },
  // Southeast Poolside Garden Gazebo
  { id: 'pad_ptr_gazebo_se', cx: 11.4, cz: -57.2, halfW: 2.8, halfD: 2.8, rotY: 0, floorY: 2.35 },
  // All 6 Guest Villas: walkable verandas (+ enterable interior rooms for Villas 1 & 4)
  ...RESORT_VILLAS.flatMap((v): OrientedPad[] => {
    const pads: OrientedPad[] = [
      // Veranda + front steps connecting cleanly to the villa access spur
      {
        id: `pad_${v.id}_veranda`,
        cx: v.x + Math.sin(v.rotY) * 2.4,
        cz: v.z + Math.cos(v.rotY) * 2.4,
        halfW: 3.4,
        halfD: 1.9,
        rotY: v.rotY,
        floorY: 2.55,
      },
      {
        id: `pad_${v.id}_steps`,
        cx: v.x + Math.sin(v.rotY) * 4.4,
        cz: v.z + Math.cos(v.rotY) * 4.4,
        halfW: 2.1,
        halfD: 1.2,
        rotY: v.rotY,
        floorY: 2.55,
        ramp: { zStart: 1.2, zEnd: -0.9, yStart: 2.15 },
      },
    ];
    if (v.enterable) {
      pads.push({
        id: `pad_${v.id}_interior`,
        cx: v.x - Math.sin(v.rotY) * 0.4,
        cz: v.z - Math.cos(v.rotY) * 0.4,
        halfW: 3.2,
        halfD: 2.6,
        rotY: v.rotY,
        floorY: 2.55,
      });
    }
    return pads;
  }),
];

function sampleNearestResortPathGrade(x: number, z: number): { dist: number; y: number; onPath: boolean } {
  let bestD = Infinity;
  let bestY = RESORT_DECK_Y;
  let onPath = false;

  for (let i = 0; i < RESORT_PLAZAS.length; i++) {
    const jp = RESORT_PLAZAS[i];
    const d = Math.hypot(x - jp.x, z - jp.z) - jp.r;
    if (d < bestD) {
      bestD = d;
      bestY = jp.y;
      if (d <= 0) onPath = true;
    }
  }

  for (let p = 0; p < RESORT_PATHS.length; p++) {
    const path = RESORT_PATHS[p];
    const samples = path.samples;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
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
 * Seamless terrain height contribution for Palm Tree Resort, the Entrance Stream Channel,
 * the Crystal Beach–Resort Garden Corridor, and the Northern Waterfall Cliff Backdrop.
 */
export function blendPalmTreeResortTerrainY(x: number, z: number, baseY: number): number {
  let y = baseY;

  // 1. Resort Plateau Grading (X in [-36, +34], Z in [-96, -42]) -> gentle terraced tropical plateau at Y ≈ 2.02
  const inX = 1.0 - THREE.MathUtils.smoothstep(Math.abs(x + 1.0), 30.0, 44.0);
  const inZ =
    THREE.MathUtils.smoothstep(-z, 36.0, 46.0) *
    (1.0 - THREE.MathUtils.smoothstep(-z, 93.0, 106.0));
  const plateauMask = inX * inZ;
  if (plateauMask > 0.001) {
    const gardenUndulation =
      Math.sin(x * 0.14 + z * 0.11) * 0.14 +
      Math.cos(x * 0.22 - z * 0.17) * 0.09;
    const plateauY = RESORT_DECK_Y - 0.14 + gardenUndulation;
    y = THREE.MathUtils.lerp(y, plateauY, plateauMask);
  }

  // 2. Carve the Lagoon Swimming Pool Basin (except Central Palm Island!)
  if (isInsidePoolWater(x, z, 0.35)) {
    y = Math.min(y, 1.02);
  } else if (isInsidePoolIsland(x, z, 0.25)) {
    y = Math.max(y, RESORT_DECK_Y + 0.35);
  }

  // 3. Scenic Garden Stream Channel beneath the Resort South Entrance Bridge (Z in [-44, -36.5], X in [-10, +10])
  const streamDistZ = Math.abs(z + 40.4);
  if (streamDistZ < 4.5 && Math.abs(x) < 12.5) {
    const mZ = 1.0 - THREE.MathUtils.smoothstep(streamDistZ, 1.5, 4.4);
    const mX = 1.0 - THREE.MathUtils.smoothstep(Math.abs(x), 7.5, 12.5);
    y = THREE.MathUtils.lerp(y, -0.75, mZ * mX * 0.92);
  }

  // 4. Smooth transition northwards into playable Waterfall Valley (Z < -93) handled by blendWaterfallValleyTerrainY!

  // 5. Grade cleanly underneath all Resort stone pathways & Crystal Beach connector (zero grass poking through!)
  const pg = sampleNearestResortPathGrade(x, z);
  if (pg.dist < 2.6) {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.1, 2.6);
    y = THREE.MathUtils.lerp(y, pg.y - 0.14, blend);
  }

  // Grade cleanly flat beneath the Pool Deck & Main Lobby footprint
  if (isInsidePoolDeck(x, z) && !isInsidePoolWater(x, z, 0.45) && !isInsidePoolIsland(x, z, 0.2)) {
    y = RESORT_DECK_Y - 0.16;
  }

  return y;
}

/**
 * Rich tropical vertex colors for Palm Tree Resort terrain (manicured emerald grass,
 * warm garden soil beds, sandy pool borders, and weathered northern granite cliffs).
 */
export function samplePalmTreeResortTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (z > -37.0 || x < -54.0 || x > 48.0) return false;

  const cLushResortGrass = new THREE.Color(0x458f32);
  const cDeepJungle = new THREE.Color(0x245622);
  const cGardenSoil = new THREE.Color(0x7c5d3f);
  const cSeabed = new THREE.Color(0x48c4bc);
  const cGranite = new THREE.Color(0x847c74);

  if (y < -0.1) {
    out.copy(cSeabed);
  } else if (y < 9.5) {
    const grassMix = Math.sin(x * 0.24) * Math.cos(z * 0.22) * 0.5 + 0.5;
    out.copy(cLushResortGrass).lerp(cDeepJungle, grassMix * 0.44);
    // Subtle dark garden mulch tone near villa borders
    for (let i = 0; i < RESORT_VILLAS.length; i++) {
      const v = RESORT_VILLAS[i];
      if (Math.hypot(x - v.x, z - v.z) < 6.2) {
        out.lerp(cGardenSoil, 0.32);
        break;
      }
    }
  } else {
    out.copy(cDeepJungle).lerp(cGranite, THREE.MathUtils.clamp((y - 9.5) / 8.0, 0.22, 0.78));
  }
  return true;
}

/**
 * Unified walkable elevation query across the entire Palm Tree Resort,
 * South Entrance Bridge, Crystal Beach–Resort Garden Connector, Pool Deck,
 * Main Lobby, Pool Bar, Gazebos, and all 6 Guest Villas.
 */
export function samplePalmTreeResortWalkableY(x: number, z: number): number | null {
  // 1. South Entrance Arched Wooden Bridge (X in [-1.85, +1.85], Z in [-45.4, -35.4])
  if (
    Math.abs(x) <= RESORT_BRIDGE_HALF_W - 0.12 &&
    z <= RESORT_BRIDGE_Z_SOUTH + 0.4 &&
    z >= RESORT_BRIDGE_Z_NORTH - 0.4
  ) {
    const t = THREE.MathUtils.clamp(
      (RESORT_BRIDGE_Z_SOUTH - z) / (RESORT_BRIDGE_Z_SOUTH - RESORT_BRIDGE_Z_NORTH),
      0,
      1
    );
    const baseY = THREE.MathUtils.lerp(1.86, RESORT_DECK_Y, t);
    return baseY + Math.sin(t * Math.PI) * RESORT_BRIDGE_ARCH_H;
  }

  // 2. Oriented Building Pads (Main Lobby, Pool Bar, Gazebos, Guest Villa Verandas & Enterable Interiors)
  for (let i = 0; i < RESORT_WALKABLE_PADS.length; i++) {
    const p = RESORT_WALKABLE_PADS[i];
    const dx = x - p.cx;
    const dz = z - p.cz;
    const c = Math.cos(-p.rotY);
    const s = Math.sin(-p.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD) {
      if (p.ramp) {
        const t = THREE.MathUtils.clamp((lz - p.ramp.zStart) / (p.ramp.zEnd - p.ramp.zStart), 0, 1);
        return THREE.MathUtils.lerp(p.ramp.yStart, p.floorY, t);
      }
      return p.floorY;
    }
  }

  // 3. Stone-Paved Pool Deck (walkable everywhere around the lagoon pool, blocked inside water & island)
  if (isInsidePoolDeck(x, z)) {
    if (isInsidePoolWater(x, z, 0.18) || isInsidePoolIsland(x, z, 0.25)) {
      return null;
    }
    return RESORT_DECK_Y;
  }

  // 4. All Internal Resort Stone Pathways, Plazas & Crystal Beach Connector
  const pg = sampleNearestResortPathGrade(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  return null;
}

export function getPalmTreeResortZoneName(x: number, z: number): string | null {
  if (
    Math.abs(x) <= 3.2 &&
    z <= RESORT_BRIDGE_Z_SOUTH + 0.6 &&
    z >= RESORT_BRIDGE_Z_NORTH - 0.6
  ) {
    return 'Palm Tree Resort · Entrance Bridge';
  }
  if (x <= -24.0 && x >= -56.0 && z <= -40.0 && z >= -60.0) {
    return 'Crystal Beach–Resort Garden Path';
  }
  if (z <= -43.5 && x >= -34.0 && x <= 34.0) {
    if (Math.abs(x) <= 8.5 && z <= -77.0 && z >= -88.5) {
      return 'Palm Tree Resort · Main Lobby & Reception';
    }
    if (Math.hypot(x - 12.2, z + 67.8) <= 4.6) {
      return 'Palm Tree Resort · Pool Pavilion Bar';
    }
    if (Math.hypot(x - 13.5, z + 77.5) <= 4.5) {
      return 'Palm Tree Resort · Outdoor Dining Terrace';
    }
    if (Math.hypot(x + 12.8, z + 61.8) <= 3.8 || Math.hypot(x - 11.4, z + 57.2) <= 3.8) {
      return 'Palm Tree Resort · Poolside Garden Gazebo';
    }
    for (const v of RESORT_VILLAS) {
      if (Math.hypot(x - v.x, z - v.z) <= 6.2) {
        return `Palm Tree Resort · ${v.name}`;
      }
    }
    if (isInsidePoolDeck(x, z)) {
      return 'Palm Tree Resort · Lagoon Swimming Pool Deck';
    }
    if (Math.hypot(x, z + 47.2) <= 5.5) {
      return 'Palm Tree Resort · Welcome Plaza';
    }
    if (z <= -89.0) {
      return 'Palm Tree Resort · Waterfall Garden Trail';
    }
    return 'Palm Tree Resort · Tropical Garden Pathways';
  }
  return null;
}

/**
 * Dedicated shimmering turquoise swimming pool water shader with animated sunlit caustics,
 * soft tile reflections, and gentle surface ripples.
 */
export function createPoolWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x36e8ec) },
      uDeepColor: { value: new THREE.Color(0x0ea5d8) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 1.4 + uTime * 2.1) * 0.018 + cos(wp.z * 1.6 - uTime * 1.8) * 0.014;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 0.72;
        float r1 = sin(p.x * 2.1 + p.y * 1.7 + uTime * 1.6) * 0.5 + 0.5;
        float r2 = cos(p.x * 2.8 - p.y * 2.3 - uTime * 1.9) * 0.5 + 0.5;
        float caustic = pow(max(0.0, 1.0 - abs(r1 - r2) * 2.8), 2.5);
        float tileGrid = smoothstep(0.92, 1.0, max(abs(sin(vWorldPos.x * 4.5)), abs(sin(vWorldPos.z * 4.5))));

        vec3 col = mix(uDeepColor, uShallowColor, 0.52 + 0.25 * r1);
        col += vec3(0.72, 0.99, 1.0) * caustic * 0.45;
        col = mix(col, vec3(0.75, 0.98, 1.0), tileGrid * 0.14);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(V.y, 0.0), 3.0);
        col = mix(col, vec3(0.82, 0.96, 1.0), fresnel * 0.32);

        gl_FragColor = vec4(col, 0.84);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function createCurvedPalmFrondGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2.15, 4.35, 4, 8);
  geo.translate(0, 2.175, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / 4.35;
    const droopZ = Math.pow(t, 1.85) * 1.65;
    const ribV = Math.abs(x) * 0.16;
    pos.setXYZ(i, x, y * 0.92, droopZ + ribV);
  }
  geo.computeVertexNormals();
  return geo;
}

function createOrganicShrubGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.68, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1.0 + Math.sin(x * 5.2 + y * 3.7) * 0.11 + Math.cos(z * 4.8 - x * 3.1) * 0.09;
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildResortPathMesh(path: ResortPathDef, mats: HarbourMaterialPalette): THREE.Group {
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
    const y = s[i].y + 0.06;

    positions.push(s[i].x - nx * hw, y, s[i].z - nz * hw);
    positions.push(s[i].x + nx * hw, y, s[i].z + nz * hw);
    uvs.push(0, arcLen * 0.30);
    uvs.push(hw * 0.58, arcLen * 0.30);

    if (i < n - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    const cIn = hw - 0.03;
    const cOut = hw + 0.24;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.05, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.32, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.05, s[i].z + nz * cIn,
      s[i].x + nx * cOut, y - 0.32, s[i].z + nz * cOut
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
  const curbMesh = new THREE.Mesh(curbGeo, mats.stonePillar);
  curbMesh.receiveShadow = true;
  g.add(curbMesh);

  return g;
}

/**
 * Builds the arched wooden South Entrance Bridge connecting Harbour's North Lagoon Loop
 * seamlessly into Palm Tree Resort's Welcome Plaza.
 */
function buildResortEntranceBridge(mats: HarbourMaterialPalette): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = 'PalmTreeResortEntranceBridge';

  const segments = 14;
  const zStart = RESORT_BRIDGE_Z_SOUTH;
  const zEnd = RESORT_BRIDGE_Z_NORTH;
  const bridgeW = RESORT_BRIDGE_HALF_W * 2;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const z0 = THREE.MathUtils.lerp(zStart, zEnd, t0);
    const z1 = THREE.MathUtils.lerp(zStart, zEnd, t1);
    const zm = (z0 + z1) * 0.5;

    const y0 = THREE.MathUtils.lerp(1.86, RESORT_DECK_Y, t0) + Math.sin(t0 * Math.PI) * RESORT_BRIDGE_ARCH_H;
    const y1 = THREE.MathUtils.lerp(1.86, RESORT_DECK_Y, t1) + Math.sin(t1 * Math.PI) * RESORT_BRIDGE_ARCH_H;
    const ym = (y0 + y1) * 0.5;

    const segLen = Math.hypot(z1 - z0, y1 - y0) + 0.06;
    const slopeX = Math.atan2(y1 - y0, z0 - z1);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 0.22, segLen), mats.dockTimber);
    deck.position.set(0, ym - 0.11, zm);
    deck.rotation.x = slopeX;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    bridge.add(deck);

    for (const side of [-1, 1]) {
      const sx = side * (bridgeW * 0.5 + 0.05);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.30, segLen), mats.darkTeak);
      beam.position.set(sx, ym - 0.15, zm);
      beam.rotation.x = slopeX;
      bridge.add(beam);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, segLen + 0.04), mats.darkTeak);
      topRail.position.set(sx, ym + 0.92, zm);
      topRail.rotation.x = slopeX;
      bridge.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, segLen + 0.04), mats.warmTimber);
      midRail.position.set(sx, ym + 0.50, zm);
      midRail.rotation.x = slopeX;
      bridge.add(midRail);
    }
  }

  // Posts, pilings & warm bridge lanterns
  const postCount = 6;
  for (let i = 0; i <= postCount; i++) {
    const t = i / postCount;
    const pz = THREE.MathUtils.lerp(zStart, zEnd, t);
    const py = THREE.MathUtils.lerp(1.86, RESORT_DECK_Y, t) + Math.sin(t * Math.PI) * RESORT_BRIDGE_ARCH_H;
    for (const side of [-1, 1]) {
      const sx = side * (bridgeW * 0.5 + 0.05);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.08, 0.18), mats.darkTeak);
      post.position.set(sx, py + 0.48, pz);
      post.castShadow = true;
      bridge.add(post);

      if (i === 0 || i === postCount) {
        const lampGlass = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.28, 0.20), mats.warmLampGlow);
        lampGlass.position.set(sx, py + 1.16, pz);
        bridge.add(lampGlass);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 4), mats.darkTeak);
        cap.position.set(sx, py + 1.36, pz);
        cap.rotation.y = Math.PI / 4;
        bridge.add(cap);
      }

      if (i === 2 || i === 4) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 8), mats.darkTeak);
        pile.position.set(side * (bridgeW * 0.44), py - 1.9, pz);
        bridge.add(pile);
      }
    }
  }

  return bridge;
}

/**
 * Helper to create a detailed woven rattan pendant lantern.
 */
function createRattanLantern(mats: HarbourMaterialPalette, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 6), mats.darkIron);
  cord.position.y = 0.32;
  g.add(cord);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.38, 10, 1, true), mats.warmTimber);
  shade.position.y = -0.02;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.warmLampGlow);
  bulb.position.y = -0.04;
  g.add(bulb);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Helper to create a potted tropical plant in a terracotta/stone planter.
 */
function createPlanterPot(mats: HarbourMaterialPalette, shrubGeo: THREE.BufferGeometry): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.62, 12), mats.terracotta);
  pot.position.y = 0.31;
  pot.castShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 14), mats.terracotta);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.60;
  g.add(rim);
  const foliage = new THREE.Mesh(shrubGeo, mats.tropicalBushMat);
  foliage.scale.set(0.62, 0.72, 0.62);
  foliage.position.y = 0.92;
  g.add(foliage);
  return g;
}

/**
 * Helper to create a warm wooden pathway bollard lantern (matching Architecture Reference!).
 */
function createPathwayLantern(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.32), mats.stonePillar);
  plinth.position.y = 0.07;
  g.add(plinth);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), mats.darkTeak);
  post.position.y = 0.44;
  post.castShadow = true;
  g.add(post);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), mats.warmLampGlow);
  glow.position.y = 0.88;
  g.add(glow);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 4), mats.darkTeak);
  roof.position.y = 1.09;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

/**
 * Builds the iconic Main Lobby & Reception pavilion (North of the Lagoon Swimming Pool).
 * Multi-gabled Balinese thatched roof, carved stone columns, teak beams, open-air lounge,
 * interactive Reception Counter, and sittable teak lounge sofas!
 */
function buildMainLobbyReception(
  mats: HarbourMaterialPalette,
  shrubGeo: THREE.BufferGeometry,
  boxColliders: HarbourBoxCollider[],
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PalmTreeResortMainLobby';
  const cx = 0.0;
  const cz = -83.0;
  const floorY = 2.65;
  g.position.set(cx, 0, cz);

  // Stone foundation plinth & polished interior lobby floor
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.82, 9.4), mats.stonePillar);
  plinth.position.set(0, floorY - 0.41, 0);
  plinth.receiveShadow = true;
  g.add(plinth);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.06, 9.0), mats.interiorTile);
  floor.position.set(0, floorY - 0.02, 0);
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  // Broad Front Entrance Stone Steps (5 steps descending south toward Pool Forecourt)
  for (let s = 0; s < 5; s++) {
    const t = s / 4;
    const step = new THREE.Mesh(new THREE.BoxGeometry(7.0 + s * 0.22, 0.14, 0.44), mats.plazaStone);
    step.position.set(0, THREE.MathUtils.lerp(floorY - 0.08, RESORT_DECK_Y + 0.04, t), 4.65 + s * 0.36);
    step.receiveShadow = true;
    tagHarbourWalkable(step);
    g.add(step);
  }
  // Low stone cheek walls flanking the front steps + terracotta planters
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 2.0), mats.stonePillar);
    cheek.position.set(side * 3.9, floorY - 0.24, 5.4);
    g.add(cheek);
    const pot = createPlanterPot(mats, shrubGeo);
    pot.position.set(side * 3.9, floorY + 0.04, 6.15);
    g.add(pot);
    circleColliders.push({ id: `col_ptr_lobby_pot_${side}`, x: cx + side * 3.9, z: cz + 6.15, radius: 0.55 });
  }

  // Carved Stone Columns supporting Teak Beams
  const colPositions: [number, number][] = [
    [-6.6, 3.8], [-3.2, 3.8], [3.2, 3.8], [6.6, 3.8],
    [-6.6, -3.8], [-3.2, -3.8], [3.2, -3.8], [6.6, -3.8],
  ];
  for (let i = 0; i < colPositions.length; i++) {
    const [px, pz] = colPositions[i];
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.68), mats.stonePillar);
    base.position.set(px, floorY + 0.16, pz);
    g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.25, 10), mats.stonePillar);
    shaft.position.set(px, floorY + 1.92, pz);
    shaft.castShadow = true;
    g.add(shaft);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.66), mats.darkTeak);
    cap.position.set(px, floorY + 3.62, pz);
    g.add(cap);
    circleColliders.push({ id: `col_ptr_lobby_col_${i}`, x: cx + px, z: cz + pz, radius: 0.42 });
  }

  // Perimeter Teak Top Beams
  const beamF = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.28, 0.34), mats.darkTeak);
  beamF.position.set(0, floorY + 3.84, 3.8);
  g.add(beamF);
  const beamB = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.28, 0.34), mats.darkTeak);
  beamB.position.set(0, floorY + 3.84, -3.8);
  g.add(beamB);
  for (const side of [-1, 1]) {
    const beamS = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 8.0), mats.darkTeak);
    beamS.position.set(side * 6.6, floorY + 3.84, 0);
    g.add(beamS);
  }

  // Rear Feature Wall with Decorative Carved Teak Double Doors & Shuttered Windows
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 3.7, 0.32), mats.stonePillar);
  rearWall.position.set(0, floorY + 1.85, -4.15);
  rearWall.castShadow = true;
  g.add(rearWall);
  boxColliders.push({
    id: 'col_ptr_lobby_rear_wall',
    minX: cx - 7.2,
    maxX: cx + 7.2,
    minZ: cz - 4.5,
    maxZ: cz - 3.85,
  });

  // Carved double door decorative frame on rear wall
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.7, 0.38), mats.darkTeak);
  doorFrame.position.set(0, floorY + 1.35, -4.12);
  g.add(doorFrame);
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 0.38), mats.warmLampGlow);
    win.position.set(side * 4.2, floorY + 1.85, -4.12);
    g.add(win);
  }

  // Multi-Tiered Balinese Thatched Roof (Main Lower Tier + Raised Clerestory Upper Hip Tier!)
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(10.6, 2.55, 4), mats.thatchRoof);
  roofLower.position.set(0, floorY + 5.15, 0);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.scale.set(1.22, 1.0, 0.80);
  roofLower.castShadow = true;
  g.add(roofLower);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.1, 4), mats.thatchRoof);
  roofUpper.position.set(0, floorY + 7.0, 0);
  roofUpper.rotation.y = Math.PI / 4;
  roofUpper.scale.set(1.18, 1.0, 0.78);
  roofUpper.castShadow = true;
  g.add(roofUpper);

  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.22), mats.darkTeak);
  ridgeBeam.position.set(0, floorY + 8.05, 0);
  g.add(ridgeBeam);

  // Warm Hanging Rattan Chandeliers inside the Lobby
  for (const lx of [-4.2, 0, 4.2]) {
    const lantern = createRattanLantern(mats, lx === 0 ? 1.35 : 1.0);
    lantern.position.set(lx, floorY + 3.25, 0.4);
    g.add(lantern);
  }

  // Carved Teak Reception Counter (Interactive!)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, floorY, -2.2);
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.04, 0.92), mats.darkTeak);
  deskBody.position.y = 0.52;
  deskBody.castShadow = true;
  deskGroup.add(deskBody);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.10, 1.12), mats.warmTimber);
  deskTop.position.y = 1.06;
  deskGroup.add(deskTop);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mats.brassMetal);
  bell.position.set(0.9, 1.14, 0.15);
  deskGroup.add(bell);
  const lobbySignTex = createTextSignTexture('RECEPTION', 'PALM TREE RESORT', {
    bg: '#382314',
    accent: '#f5cf72',
    width: 384,
    height: 128,
  });
  const lobbySign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.68),
    new THREE.MeshStandardMaterial({ map: lobbySignTex, roughness: 0.45 })
  );
  lobbySign.position.set(0, 0.58, 0.47);
  deskGroup.add(lobbySign);
  tagHarbourInteractable(deskGroup, 'ptr_reception');
  g.add(deskGroup);

  boxColliders.push({
    id: 'col_ptr_reception_desk',
    minX: cx - 2.35,
    maxX: cx + 2.35,
    minZ: cz - 2.75,
    maxZ: cz - 1.65,
  });
  interactables.push({
    id: 'ptr_reception',
    kind: 'ptr_reception',
    label: 'Palm Tree Resort Reception',
    actionVerb: 'Talk to Concierge',
    position: new THREE.Vector3(cx, floorY, cz - 0.6),
    radius: 2.8,
  });

  // Flanking Sittable Lobby Lounge Sofas & Coffee Tables
  for (const side of [-1, 1]) {
    const sx = side * 4.55;
    const sz = 0.6;
    const rotY = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const sofaId = side === -1 ? 'ptr_lobby_sofa_w' : 'ptr_lobby_sofa_e';
    const sg = new THREE.Group();
    sg.position.set(sx, floorY, sz);
    sg.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 0.86), mats.darkTeak);
    frame.position.y = 0.22;
    frame.castShadow = true;
    sg.add(frame);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 0.78), mats.creamFabric);
    cushion.position.set(0, 0.44, 0.02);
    sg.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.54, 0.16), mats.creamFabric);
    back.position.set(0, 0.72, -0.32);
    sg.add(back);
    for (const arm of [-1, 1]) {
      const aMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.86), mats.darkTeak);
      aMesh.position.set(arm * 1.04, 0.42, 0);
      sg.add(aMesh);
    }
    tagHarbourInteractable(sg, sofaId);
    g.add(sg);

    // Matching teak coffee table in front of sofa
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.64), mats.warmTimber);
    table.position.set(sx - side * 1.15, floorY + 0.18, sz);
    table.rotation.y = rotY;
    table.castShadow = true;
    g.add(table);

    circleColliders.push({ id: `col_${sofaId}`, x: cx + sx, z: cz + sz, radius: 1.05 });
    const exitWorld = new THREE.Vector3(cx + sx - side * 1.0, floorY, cz + sz + 1.05);
    interactables.push({
      id: sofaId,
      kind: 'sit',
      label: side === -1 ? 'West Lobby Lounge Sofa' : 'East Lobby Lounge Sofa',
      actionVerb: 'Relax on Lobby Sofa',
      position: exitWorld.clone(),
      radius: 2.3,
      seatPosition: new THREE.Vector3(cx + sx, floorY + 0.08, cz + sz),
      seatRotationY: rotY,
      exitPosition: exitWorld,
    });
  }

  return g;
}

/**
 * Builds the Octagonal Pool Pavilion / Bar on the northeast edge of the swimming pool.
 */
function buildPoolPavilionBar(
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PalmTreeResortPoolBar';
  const cx = 12.2;
  const cz = -67.8;
  const deckY = 2.35;
  g.position.set(cx, 0, cz);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.72, 0.44, 8), mats.dockTimber);
  deck.position.y = deckY - 0.22;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // 8 Teak perimeter posts supporting octagonal thatched roof
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 3.15;
    const pz = Math.sin(a) * 3.15;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.05, 8), mats.darkTeak);
    post.position.set(px, deckY + 1.52, pz);
    post.castShadow = true;
    g.add(post);
  }

  // Conical thatched pavilion roof with finial
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 2.2, 8), mats.thatchRoof);
  roof.position.y = deckY + 4.05;
  roof.castShadow = true;
  g.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.darkTeak);
  finial.position.y = deckY + 5.2;
  g.add(finial);

  // Hanging lantern
  const lantern = createRattanLantern(mats, 1.1);
  lantern.position.set(0, deckY + 2.85, 0);
  g.add(lantern);

  // Curved Tropical Bar Counter (facing West toward Pool!)
  const barGroup = new THREE.Group();
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 2.9), mats.darkTeak);
  barBase.position.set(0.85, deckY + 0.525, 0);
  barBase.castShadow = true;
  barGroup.add(barBase);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.10, 3.15), mats.warmTimber);
  barTop.position.set(0.82, deckY + 1.08, 0);
  barGroup.add(barTop);
  // Warm under-bar ambient strip
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 2.6), mats.warmLampGlow);
  glowStrip.position.set(0.31, deckY + 0.94, 0);
  barGroup.add(glowStrip);
  // Tropical drink glasses on bar top
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xff8c42, roughness: 0.25 });
  for (const gz of [-0.7, 0.0, 0.7]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.18, 8), glassMat);
    cup.position.set(0.65, deckY + 1.22, gz);
    barGroup.add(cup);
  }
  tagHarbourInteractable(barGroup, 'ptr_pool_bar');
  g.add(barGroup);

  circleColliders.push({ id: 'col_ptr_pool_bar_counter', x: cx + 0.85, z: cz, radius: 1.45 });
  interactables.push({
    id: 'ptr_pool_bar',
    kind: 'ptr_pool_bar',
    label: 'Tropical Pool Pavilion Bar',
    actionVerb: 'Order Poolside Refreshment',
    position: new THREE.Vector3(cx - 1.1, deckY, cz),
    radius: 2.8,
  });

  // 2 Sittable Bar Stools facing the Bar Counter
  for (let i = 0; i < 2; i++) {
    const sz = i === 0 ? -0.75 : 0.75;
    const stoolId = `ptr_bar_stool_${i + 1}`;
    const stool = new THREE.Group();
    stool.position.set(-0.35, deckY, sz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.68, 8), mats.darkTeak);
    leg.position.y = 0.34;
    stool.add(leg);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 12), mats.creamFabric);
    seat.position.y = 0.70;
    stool.add(seat);
    tagHarbourInteractable(stool, stoolId);
    g.add(stool);

    interactables.push({
      id: stoolId,
      kind: 'sit',
      label: `Pool Bar Stool ${i + 1}`,
      actionVerb: 'Sit at Pool Bar',
      position: new THREE.Vector3(cx - 1.4, deckY, cz + sz),
      radius: 2.0,
      seatPosition: new THREE.Vector3(cx - 0.35, deckY + 0.16, cz + sz),
      seatRotationY: Math.PI * 0.5,
      exitPosition: new THREE.Vector3(cx - 1.35, deckY, cz + sz),
    });
  }

  return g;
}

/**
 * Builds a small octagonal Garden Gazebo with carved railings, thatched roof, lantern & sittable sofa.
 */
function buildGardenGazebo(
  id: string,
  label: string,
  cx: number,
  cz: number,
  faceRotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `PalmTreeResortGazebo_${id}`;
  const deckY = 2.35;
  g.position.set(cx, 0, cz);
  g.rotation.y = faceRotY;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.9, 0.42, 8), mats.dockTimber);
  base.position.y = deckY - 0.21;
  base.receiveShadow = true;
  tagHarbourWalkable(base);
  g.add(base);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.75, 8), mats.darkTeak);
    post.position.set(Math.cos(a) * 2.4, deckY + 1.375, Math.sin(a) * 2.4);
    post.castShadow = true;
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.45, 1.85, 8), mats.thatchRoof);
  roof.position.y = deckY + 3.6;
  roof.castShadow = true;
  g.add(roof);

  const lantern = createRattanLantern(mats, 0.92);
  lantern.position.set(0, deckY + 2.55, 0);
  g.add(lantern);

  // Sittable Cushioned Gazebo Sofa
  const sofa = new THREE.Group();
  sofa.position.set(0, deckY, -0.75);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.78), mats.darkTeak);
  frame.position.y = 0.20;
  sofa.add(frame);
  const cush = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 0.70), mats.creamFabric);
  cush.position.y = 0.40;
  sofa.add(cush);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.48, 0.14), mats.creamFabric);
  back.position.set(0, 0.66, -0.30);
  sofa.add(back);
  tagHarbourInteractable(sofa, id);
  g.add(sofa);

  circleColliders.push({ id: `col_${id}_sofa`, x: cx - Math.sin(faceRotY) * 0.75, z: cz - Math.cos(faceRotY) * 0.75, radius: 0.95 });

  const fwd = new THREE.Vector3(Math.sin(faceRotY), 0, Math.cos(faceRotY));
  const seatWorld = new THREE.Vector3(cx, deckY + 0.08, cz).addScaledVector(fwd, -0.68);
  const exitWorld = new THREE.Vector3(cx, deckY, cz).addScaledVector(fwd, 1.25);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Relax in Gazebo',
    position: exitWorld.clone(),
    radius: 2.4,
    seatPosition: seatWorld,
    seatRotationY: faceRotY,
    exitPosition: exitWorld,
  });

  return g;
}

/**
 * Builds a complete Tropical Guest Villa (Standard 1-Story OR Beachside 2-Story)
 * with stone plinth, front steps, walkable timber veranda, carved railings, multi-tier thatched roof,
 * sittable veranda chair, and—for enterable hero villas—openable double teak doors + furnished bedroom!
 */
function buildGuestVilla(
  v: VillaSpec,
  mats: HarbourMaterialPalette,
  shrubGeo: THREE.BufferGeometry,
  boxColliders: HarbourBoxCollider[],
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[],
  doors: HarbourDoorController[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `PalmTreeResort_${v.id}`;
  const floorY = 2.55;
  g.position.set(v.x, 0, v.z);
  g.rotation.y = v.rotY;

  const toWorld = (lx: number, ly: number, lz: number): THREE.Vector3 => {
    const c = Math.cos(v.rotY);
    const s = Math.sin(v.rotY);
    return new THREE.Vector3(v.x + lx * c + lz * s, ly, v.z - lx * s + lz * c);
  };

  // Stone Foundation Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.72, 8.6), mats.stonePillar);
  plinth.position.set(0, floorY - 0.36, 0.4);
  plinth.receiveShadow = true;
  g.add(plinth);

  // Veranda Timber Deck (Z in [+1.5, +4.2])
  const veranda = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, 3.0), mats.dockTimber);
  veranda.position.set(0, floorY - 0.02, 2.75);
  veranda.receiveShadow = true;
  tagHarbourWalkable(veranda);
  g.add(veranda);

  // Front Stone Steps leading from Resort Path (Y=2.15) up to Veranda (Y=2.55)
  for (let s = 0; s < 3; s++) {
    const t = s / 2;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.42), mats.plazaStone);
    step.position.set(0, THREE.MathUtils.lerp(floorY - 0.06, RESORT_DECK_Y + 0.04, t), 4.35 + s * 0.38);
    step.receiveShadow = true;
    tagHarbourWalkable(step);
    g.add(step);
  }

  // Carved Veranda Balustrades (leaving center entry open!)
  for (const side of [-1, 1]) {
    const railF = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 0.12), mats.darkTeak);
    railF.position.set(side * 2.35, floorY + 0.42, 4.18);
    g.add(railF);
    const railS = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 2.8), mats.darkTeak);
    railS.position.set(side * 3.42, floorY + 0.42, 2.8);
    g.add(railS);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.85, 0.18), mats.darkTeak);
    post.position.set(side * 3.35, floorY + 1.42, 4.12);
    post.castShadow = true;
    g.add(post);
    const innerPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.85, 0.16), mats.darkTeak);
    innerPost.position.set(side * 1.32, floorY + 1.42, 4.12);
    g.add(innerPost);
  }

  const wallH = v.twoStory ? 5.3 : 2.95;

  if (v.enterable) {
    // Walkable Tiled Interior Floor
    const intFloor = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 5.2), mats.interiorTile);
    intFloor.position.set(0, floorY - 0.02, -0.4);
    intFloor.receiveShadow = true;
    tagHarbourWalkable(intFloor);
    g.add(intFloor);

    // Back & Side Solid Walls
    const backW = new THREE.Mesh(new THREE.BoxGeometry(6.8, wallH, 0.26), mats.creamFabric);
    backW.position.set(0, floorY + wallH * 0.5, -2.95);
    backW.castShadow = true;
    g.add(backW);
    for (const side of [-1, 1]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.26, wallH, 5.2), mats.creamFabric);
      sideW.position.set(side * 3.32, floorY + wallH * 0.5, -0.4);
      sideW.castShadow = true;
      g.add(sideW);
      // Front flanking walls leaving a 1.8m central doorway
      const frontSeg = new THREE.Mesh(new THREE.BoxGeometry(2.45, wallH, 0.26), mats.creamFabric);
      frontSeg.position.set(side * 2.15, floorY + wallH * 0.5, 1.45);
      g.add(frontSeg);
      // Warm glowing window on front wall
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.30), mats.warmLampGlow);
      win.position.set(side * 2.25, floorY + 1.55, 1.45);
      g.add(win);
    }
    // Door lintel
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.0, wallH - 2.35, 0.28), mats.darkTeak);
    lintel.position.set(0, floorY + 2.35 + (wallH - 2.35) * 0.5, 1.45);
    g.add(lintel);

    // Openable Carved Double Teak Doors!
    const doorId = `door_${v.id}`;
    const pivotL = new THREE.Group();
    pivotL.position.set(-0.92, floorY, 1.45);
    const leafL = new THREE.Mesh(new THREE.BoxGeometry(0.90, 2.32, 0.08), mats.darkTeak);
    leafL.position.set(0.45, 1.16, 0);
    pivotL.add(leafL);
    const handleL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mats.brassMetal);
    handleL.position.set(0.80, 1.08, 0.06);
    pivotL.add(handleL);
    tagHarbourInteractable(pivotL, doorId);
    g.add(pivotL);

    const pivotR = new THREE.Group();
    pivotR.position.set(0.92, floorY, 1.45);
    const leafR = new THREE.Mesh(new THREE.BoxGeometry(0.90, 2.32, 0.08), mats.darkTeak);
    leafR.position.set(-0.45, 1.16, 0);
    pivotR.add(leafR);
    const handleR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mats.brassMetal);
    handleR.position.set(-0.80, 1.08, 0.06);
    pivotR.add(handleR);
    tagHarbourInteractable(pivotR, doorId);
    g.add(pivotR);

    const doorCenterWorld = toWorld(0, floorY, 1.45);
    const doorCollider: HarbourBoxCollider = {
      id: `col_${doorId}`,
      minX: doorCenterWorld.x - 0.95,
      maxX: doorCenterWorld.x + 0.95,
      minZ: doorCenterWorld.z - 0.95,
      maxZ: doorCenterWorld.z + 0.95,
      enabled: true,
    };
    boxColliders.push(doorCollider);
    const ctrl: HarbourDoorController = {
      id: doorId,
      pivotLeft: pivotL,
      pivotRight: pivotR,
      isOpen: false,
      openProgress: 0,
      collider: doorCollider,
      maxAngle: Math.PI * 0.56,
    };
    doors.push(ctrl);

    interactables.push({
      id: doorId,
      kind: 'door',
      label: `${v.name} Door`,
      actionVerb: `Open ${v.name} Door`,
      position: toWorld(0, floorY, 2.15),
      radius: 2.3,
      isOpen: false,
      onToggle(open) {
        ctrl.isOpen = open;
        doorCollider.enabled = !open;
      },
    });

    // Furnished Tropical Bedroom Interior (Four-Poster Bed, Lamps, Wardrobe & Suite Plaque)
    const bedGroup = new THREE.Group();
    bedGroup.position.set(0, floorY, -1.55);
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 2.15), mats.darkTeak);
    bedFrame.position.y = 0.21;
    bedGroup.add(bedFrame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 2.02), mats.creamFabric);
    mattress.position.y = 0.52;
    bedGroup.add(mattress);
    for (const px of [-0.96, 0.96]) {
      for (const pz of [-0.98, 0.98]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), mats.darkTeak);
        post.position.set(px, 1.1, pz);
        bedGroup.add(post);
      }
    }
    tagHarbourInteractable(bedGroup, `info_${v.id}`);
    g.add(bedGroup);

    // Bedside nightstands + warm lamps
    for (const side of [-1, 1]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.48), mats.warmTimber);
      stand.position.set(side * 1.48, floorY + 0.26, -2.25);
      g.add(stand);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.26, 8), mats.warmLampGlow);
      lamp.position.set(side * 1.48, floorY + 0.66, -2.25);
      g.add(lamp);
    }

    // Interior bedroom collider around the bed so Sishna walks cleanly around the front of the room
    const bedWorld = toWorld(0, floorY, -1.65);
    circleColliders.push({ id: `col_${v.id}_bed`, x: bedWorld.x, z: bedWorld.z, radius: 1.45 });
    interactables.push({
      id: `info_${v.id}`,
      kind: 'ptr_villa_info',
      label: v.name,
      actionVerb: 'Inspect Tropical Villa Suite',
      position: toWorld(0, floorY, 0.2),
      radius: 2.2,
    });

    // Side & Back wall colliders (approximated with circles along walls for rotated villas)
    const wallPts: [number, number, number][] = [
      [-3.3, -1.8, 0.8], [-3.3, 0.2, 0.8], [3.3, -1.8, 0.8], [3.3, 0.2, 0.8],
      [-1.8, -3.0, 0.8], [0, -3.0, 0.8], [1.8, -3.0, 0.8],
      [-2.4, 1.45, 0.7], [2.4, 1.45, 0.7],
    ];
    wallPts.forEach(([wx, wz, wr], idx) => {
      const wp = toWorld(wx, floorY, wz);
      circleColliders.push({ id: `col_${v.id}_w${idx}`, x: wp.x, z: wp.z, radius: wr });
    });
  } else {
    // Non-enterable villa main body (still has full walkable veranda & sittable chair!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.6, wallH, 4.6), mats.creamFabric);
    body.position.set(0, floorY + wallH * 0.5, -0.75);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.25, 0.14), mats.darkTeak);
    doorPanel.position.set(0, floorY + 1.12, 1.56);
    g.add(doorPanel);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.14), mats.warmLampGlow);
      win.position.set(side * 2.15, floorY + 1.55, 1.56);
      g.add(win);
    }

    const bodyWorld = toWorld(0, floorY, -0.75);
    circleColliders.push({ id: `col_${v.id}_body`, x: bodyWorld.x, z: bodyWorld.z, radius: 3.1 });
  }

  // Two-Story Upper Balcony & Second-Floor Shuttered Windows (Beachside Villas!)
  if (v.twoStory) {
    const upperY = floorY + 2.85;
    const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.18, 2.4), mats.darkTeak);
    balcFloor.position.set(0, upperY, 2.6);
    balcFloor.castShadow = true;
    g.add(balcFloor);
    const balcRail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.78, 0.12), mats.warmTimber);
    balcRail.position.set(0, upperY + 0.45, 3.72);
    g.add(balcRail);
    for (const side of [-1, 1]) {
      const upWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 0.16), mats.warmLampGlow);
      upWin.position.set(side * 1.75, upperY + 1.25, 1.56);
      g.add(upWin);
    }
  }

  // Multi-Tiered Thatched Roof with Wide Overhanging Eaves
  const roofBaseY = floorY + wallH;
  const roofMain = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.35, 4), mats.thatchRoof);
  roofMain.position.set(0, roofBaseY + 1.15, 0.5);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.scale.set(1.05, 1.0, 1.12);
  roofMain.castShadow = true;
  g.add(roofMain);

  const roofTop = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.15, 4), mats.thatchRoof);
  roofTop.position.set(0, roofBaseY + 2.5, 0.5);
  roofTop.rotation.y = Math.PI / 4;
  g.add(roofTop);

  // Warm Veranda Lantern
  const lantern = createRattanLantern(mats, 0.88);
  lantern.position.set(0, floorY + 2.5, 3.25);
  g.add(lantern);

  // Potted Palm on Veranda Left Corner + Sittable Teak Veranda Chair on Right Side!
  const pot = createPlanterPot(mats, shrubGeo);
  pot.position.set(-2.55, floorY, 3.4);
  g.add(pot);

  const chairId = `chair_${v.id}`;
  const chair = new THREE.Group();
  chair.position.set(2.15, floorY, 2.85);
  const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.72), mats.warmTimber);
  cFrame.position.y = 0.20;
  chair.add(cFrame);
  const cCush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.66), mats.creamFabric);
  cCush.position.y = 0.42;
  chair.add(cCush);
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.12), mats.creamFabric);
  cBack.position.set(0, 0.66, -0.28);
  chair.add(cBack);
  tagHarbourInteractable(chair, chairId);
  g.add(chair);

  const chairWorld = toWorld(2.15, floorY + 0.06, 2.85);
  const chairExit = toWorld(1.25, floorY, 3.35);
  interactables.push({
    id: chairId,
    kind: 'sit',
    label: `${v.name} Veranda Chair`,
    actionVerb: 'Sit on Villa Veranda',
    position: chairExit.clone(),
    radius: 2.1,
    seatPosition: chairWorld,
    seatRotationY: v.rotY,
    exitPosition: chairExit,
  });

  return g;
}

export interface PalmTreeResortBuildResult {
  group: THREE.Group;
  poolWaterMat: THREE.ShaderMaterial;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  doors: HarbourDoorController[];
}

/**
 * Builds the COMPLETE playable 3D Palm Tree Resort destination seamlessly connected
 * to Island Arrival Harbour (south) and Crystal Beach (west).
 */
export function buildPalmTreeResortEnvironment(
  mats: HarbourMaterialPalette,
  waterfallMat: THREE.ShaderMaterial,
  sampleTerrainY: (x: number, z: number) => number
): PalmTreeResortBuildResult {
  const group = new THREE.Group();
  group.name = 'PalmTreeResortEnvironment';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const doors: HarbourDoorController[] = [];
  const mistClouds: THREE.Mesh[] = [];

  const shrubGeo = createOrganicShrubGeo();
  const frondGeo = createCurvedPalmFrondGeo();

  // =========================================================================
  // 1. SOUTH ENTRANCE BRIDGE, STONE PATHWAYS & PLAZAS (3-WAY CONNECTION!)
  // =========================================================================
  group.add(buildResortEntranceBridge(mats));

  const pathGroup = new THREE.Group();
  pathGroup.name = 'PalmTreeResortPathways';
  for (const jp of RESORT_PLAZAS) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(jp.r, jp.r + 0.25, 0.20, 28), mats.plazaStone);
    disc.position.set(jp.x, jp.y - 0.11, jp.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }
  for (const p of RESORT_PATHS) {
    pathGroup.add(buildResortPathMesh(p, mats));
  }
  group.add(pathGroup);

  // =========================================================================
  // 2. SIGNATURE "PALM TREE RESORT" WELCOME MONUMENT SIGNAGE (SOUTH ENTRANCE)
  // =========================================================================
  const signGroup = new THREE.Group();
  signGroup.position.set(3.8, RESORT_DECK_Y, -46.8);
  signGroup.rotation.y = -0.22;
  const signBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.72), mats.stonePillar);
  signBase.position.y = 0.17;
  signGroup.add(signBase);
  const signBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.55, 0.46), mats.stonePillar);
  signBody.position.y = 1.05;
  signBody.castShadow = true;
  signGroup.add(signBody);
  const signCap = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.18, 0.62), mats.darkTeak);
  signCap.position.y = 1.88;
  signGroup.add(signCap);
  const resortSignTex = createTextSignTexture('PALM TREE RESORT', 'PARADISE ISLAND · NATURE WELCOMES YOU', {
    bg: '#342214',
    accent: '#f5cf72',
    width: 512,
    height: 256,
  });
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 1.18),
    new THREE.MeshStandardMaterial({ map: resortSignTex, roughness: 0.42 })
  );
  signFace.position.set(0, 1.08, 0.24);
  signGroup.add(signFace);
  const signFaceBack = signFace.clone();
  signFaceBack.position.z = -0.24;
  signFaceBack.rotation.y = Math.PI;
  signGroup.add(signFaceBack);
  group.add(signGroup);
  circleColliders.push({ id: 'col_ptr_welcome_sign', x: 3.8, z: -46.8, radius: 1.25 });

  // =========================================================================
  // 3. LAGOON-STYLE SWIMMING POOL COMPLEX & CENTRAL TROPICAL PALM ISLAND
  // =========================================================================
  const poolGroup = new THREE.Group();
  poolGroup.name = 'PalmTreeResortSwimmingPool';

  // Helper to build an organic double-lobe lagoon contour (matches isInsidePoolWater & isInsidePoolDeck!)
  const makeLagoonPath = (rx: number, rz: number, pinchAmt: number, steps = 56): THREE.Vector2[] => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const pinch = 1.0 - pinchAmt * Math.pow(Math.sin(a), 2);
      pts.push(new THREE.Vector2(Math.cos(a) * rx, Math.sin(a) * rz * pinch));
    }
    return pts;
  };

  // Light-stone Pool Deck with an EXACT cutout hole for the lagoon swimming pool!
  const deckOuterShape = new THREE.Shape(makeLagoonPath(15.2, 10.6, 0.14, 56));
  const poolCutoutHole = new THREE.Path(makeLagoonPath(10.85, 6.45, 0.20, 56).reverse());
  deckOuterShape.holes.push(poolCutoutHole);

  const deckGeo = new THREE.ExtrudeGeometry(deckOuterShape, {
    depth: 0.24,
    bevelEnabled: false,
    curveSegments: 24,
  });
  deckGeo.rotateX(Math.PI / 2);
  // Normalize UVs for clean world-scale stone tiling
  const dPos = deckGeo.attributes.position as THREE.BufferAttribute;
  const dUv = deckGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < dPos.count; i++) {
    dUv.setXY(i, dPos.getX(i) * 0.22, dPos.getZ(i) * 0.22);
  }
  const poolDeckMesh = new THREE.Mesh(deckGeo, mats.plazaStone);
  poolDeckMesh.position.set(POOL_CENTER_X, RESORT_DECK_Y + 0.04, POOL_CENTER_Z);
  poolDeckMesh.receiveShadow = true;
  tagHarbourWalkable(poolDeckMesh);
  poolGroup.add(poolDeckMesh);

  // Sculpted Pool Basin Floor (rich aqua mosaic tile) & Pale Travertine Coping Rim
  const poolTileMat = new THREE.MeshStandardMaterial({ color: 0x0f9cc8, roughness: 0.32, metalness: 0.06 });
  const basinShape = new THREE.Shape(makeLagoonPath(10.95, 6.55, 0.20, 56));
  const basinFloorGeo = new THREE.ShapeGeometry(basinShape, 24);
  basinFloorGeo.rotateX(-Math.PI / 2);
  const basinFloor = new THREE.Mesh(basinFloorGeo, poolTileMat);
  basinFloor.position.set(POOL_CENTER_X, POOL_WATER_Y - 0.62, POOL_CENTER_Z);
  poolGroup.add(basinFloor);

  // Pool inner wall ring (visual depth from deck lip down to pool floor)
  const copingOuter = new THREE.Shape(makeLagoonPath(11.35, 6.95, 0.20, 56));
  copingOuter.holes.push(new THREE.Path(makeLagoonPath(10.75, 6.35, 0.20, 56).reverse()));
  const copingGeo = new THREE.ExtrudeGeometry(copingOuter, { depth: 0.14, bevelEnabled: false });
  copingGeo.rotateX(Math.PI / 2);
  const copingMesh = new THREE.Mesh(copingGeo, mats.stonePillar);
  copingMesh.position.set(POOL_CENTER_X, RESORT_DECK_Y + 0.10, POOL_CENTER_Z);
  copingMesh.receiveShadow = true;
  poolGroup.add(copingMesh);

  // Animated Sparkling Turquoise Pool Water Plane (clearly visible inside the cutout!)
  const poolWaterMat = createPoolWaterShader();
  const poolWaterShape = new THREE.Shape(makeLagoonPath(10.9, 6.5, 0.20, 56));
  const poolWaterGeo = new THREE.ShapeGeometry(poolWaterShape, 24);
  poolWaterGeo.rotateX(-Math.PI / 2);
  const poolWaterMesh = new THREE.Mesh(poolWaterGeo, poolWaterMat);
  poolWaterMesh.position.set(POOL_CENTER_X, POOL_WATER_Y + 0.04, POOL_CENTER_Z);
  poolWaterMesh.renderOrder = 2;
  poolGroup.add(poolWaterMesh);

  // Submerged Pool Entry Steps (South & North edges)
  for (const dir of [-1, 1]) {
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.6 - st * 0.25, 0.16, 0.36), mats.plazaStone);
      step.position.set(0, RESORT_DECK_Y - 0.16 - st * 0.20, POOL_CENTER_Z + dir * (5.15 - st * 0.34));
      poolGroup.add(step);
    }
  }

  // Central Tropical Palm Island Planter right in the center of the pool!
  const islandWall = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.85, 0.92, 28), mats.stonePillar);
  islandWall.position.set(POOL_CENTER_X, RESORT_DECK_Y - 0.05, POOL_CENTER_Z);
  islandWall.scale.set(1.0, 1.0, 0.86);
  islandWall.receiveShadow = true;
  poolGroup.add(islandWall);
  const islandSoil = new THREE.Mesh(
    new THREE.CylinderGeometry(3.32, 3.35, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.92 })
  );
  islandSoil.position.set(POOL_CENTER_X, RESORT_DECK_Y + 0.42, POOL_CENTER_Z);
  islandSoil.scale.set(1.0, 1.0, 0.86);
  poolGroup.add(islandSoil);

  // 10 Interactive Poolside Loungers & Sun Umbrellas arranged cleanly around the pool deck!
  const loungerSpecs: [number, number, number, boolean][] = [
    [-6.6, -56.4, Math.PI, true],
    [-3.6, -56.2, Math.PI, false],
    [3.6, -56.2, Math.PI, true],
    [6.6, -56.4, Math.PI, false],
    [-8.6, -72.2, 0.2, true],
    [-5.4, -72.8, 0.05, false],
    [5.4, -72.8, -0.05, true],
    [8.6, -72.2, -0.2, false],
    [-12.6, -68.2, Math.PI * 0.45, true],
    [-12.2, -65.0, Math.PI * 0.52, false],
  ];
  loungerSpecs.forEach(([lx, lz, rotY, hasUmbrella], idx) => {
    const id = `ptr_pool_lounger_${idx + 1}`;
    const lg = new THREE.Group();
    lg.position.set(lx, RESORT_DECK_Y, lz);
    lg.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 1.88), mats.warmTimber);
    frame.position.set(0, 0.30, 0);
    frame.castShadow = true;
    lg.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.10, 1.78), mats.creamFabric);
    mattress.position.set(0, 0.40, 0);
    lg.add(mattress);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.56, 0.12), mats.creamFabric);
    back.position.set(0, 0.66, -0.78);
    back.rotation.x = -0.38;
    lg.add(back);

    if (hasUmbrella) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 8), mats.darkTeak);
      pole.position.set(1.1, 1.18, -0.2);
      lg.add(pole);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.48, 10), mats.creamFabric);
      canopy.position.set(1.1, 2.32, -0.2);
      canopy.castShadow = true;
      lg.add(canopy);
      const sideTable = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.44, 10), mats.warmTimber);
      sideTable.position.set(1.1, 0.22, 0.35);
      lg.add(sideTable);
    }

    tagHarbourInteractable(lg, id);
    poolGroup.add(lg);
    circleColliders.push({ id: `col_${id}`, x: lx, z: lz, radius: 0.92 });

    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    const exitPos = new THREE.Vector3(lx, RESORT_DECK_Y, lz).addScaledVector(fwd, -1.35);
    interactables.push({
      id,
      kind: 'sit',
      label: `Poolside Sun Lounger ${idx + 1}`,
      actionVerb: 'Relax on Pool Lounger',
      position: exitPos.clone(),
      radius: 2.1,
      seatPosition: new THREE.Vector3(lx, RESORT_DECK_Y + 0.08, lz),
      seatRotationY: rotY,
      exitPosition: exitPos,
    });
  });

  group.add(poolGroup);

  // =========================================================================
  // 4. MAIN LOBBY & RECEPTION, POOL PAVILION BAR, 2 GAZEBOS & 6 GUEST VILLAS
  // =========================================================================
  group.add(buildMainLobbyReception(mats, shrubGeo, boxColliders, circleColliders, interactables));
  group.add(buildPoolPavilionBar(mats, circleColliders, interactables));
  group.add(
    buildGardenGazebo(
      'ptr_gazebo_west',
      'West Poolside Garden Gazebo',
      -12.8,
      -61.8,
      Math.PI * 0.45,
      mats,
      circleColliders,
      interactables
    )
  );
  group.add(
    buildGardenGazebo(
      'ptr_gazebo_se',
      'Southeast Poolside Garden Gazebo',
      11.4,
      -57.2,
      -Math.PI * 0.42,
      mats,
      circleColliders,
      interactables
    )
  );

  for (const v of RESORT_VILLAS) {
    group.add(buildGuestVilla(v, mats, shrubGeo, boxColliders, circleColliders, interactables, doors));
  }

  // =========================================================================
  // 5. OUTDOOR DINING TERRACE (TABLES, CHAIRS & UMBRELLAS)
  // =========================================================================
  const diningGroup = new THREE.Group();
  diningGroup.name = 'PalmTreeResortDiningTerrace';
  const diningTables: [number, number][] = [
    [12.2, -76.5],
    [15.0, -78.6],
  ];
  diningTables.forEach(([tx, tz], tIdx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, RESORT_DECK_Y, tz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 12), mats.warmTimber);
    top.position.y = 0.76;
    top.castShadow = true;
    tg.add(top);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.28, 0.74, 8), mats.darkTeak);
    ped.position.y = 0.37;
    tg.add(ped);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.45, 8), mats.darkTeak);
    pole.position.y = 1.25;
    tg.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.50, 10), mats.creamFabric);
    canopy.position.y = 2.48;
    canopy.castShadow = true;
    tg.add(canopy);
    diningGroup.add(tg);
    circleColliders.push({ id: `col_ptr_dining_${tIdx}`, x: tx, z: tz, radius: 0.85 });

    // 2 Sittable Wooden Dining Chairs per table
    for (let c = 0; c < 2; c++) {
      const ang = c * Math.PI + 0.4;
      const cx = tx + Math.cos(ang) * 1.05;
      const cz = tz + Math.sin(ang) * 1.05;
      const chairRot = Math.atan2(tx - cx, tz - cz);
      const cid = `ptr_dining_chair_${tIdx}_${c}`;
      const cg = new THREE.Group();
      cg.position.set(cx, RESORT_DECK_Y, cz);
      cg.rotation.y = chairRot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.08, 0.48), mats.warmTimber);
      seat.position.y = 0.44;
      cg.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.46, 0.07), mats.darkTeak);
      back.position.set(0, 0.68, -0.22);
      cg.add(back);
      tagHarbourInteractable(cg, cid);
      diningGroup.add(cg);

      const exitPos = new THREE.Vector3(cx - Math.sin(chairRot) * 0.85, RESORT_DECK_Y, cz - Math.cos(chairRot) * 0.85);
      interactables.push({
        id: cid,
        kind: 'sit',
        label: `Dining Terrace Chair ${tIdx * 2 + c + 1}`,
        actionVerb: 'Sit at Dining Table',
        position: exitPos.clone(),
        radius: 1.9,
        seatPosition: new THREE.Vector3(cx, RESORT_DECK_Y + 0.04, cz),
        seatRotationY: chairRot,
        exitPosition: exitPos,
      });
    }
  });
  group.add(diningGroup);

  // =========================================================================
  // 6. PATHWAY LANTERN BOLLARDS & RESORT TRASH BINS
  // =========================================================================
  const propsGroup = new THREE.Group();
  propsGroup.name = 'PalmTreeResortLightingAndProps';
  const lanternPositions: [number, number][] = [
    [-3.2, -46.2], [3.2, -49.6], [-9.2, -51.2], [9.6, -51.4],
    [-15.4, -55.2], [15.4, -55.8], [-16.6, -65.5], [16.8, -66.0],
    [-15.8, -74.5], [15.8, -74.5], [-5.2, -77.8], [5.2, -77.8],
    [-12.6, -86.5], [12.6, -86.5], [-30.0, -54.0], [-42.0, -49.5], [-52.0, -44.2],
  ];
  for (const [lx, lz] of lanternPositions) {
    const l = createPathwayLantern(mats);
    const ly = samplePalmTreeResortWalkableY(lx, lz) ?? sampleTerrainY(lx, lz);
    l.position.set(lx, Math.max(1.4, ly), lz);
    propsGroup.add(l);
  }

  // Wooden Resort Trash Bins
  for (const [bx, bz] of [[-4.4, -48.0], [10.4, -71.8], [-15.2, -59.5]]) {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.46), mats.darkTeak);
    bin.position.set(bx, RESORT_DECK_Y + 0.39, bz);
    bin.castShadow = true;
    propsGroup.add(bin);
  }
  group.add(propsGroup);

  // =========================================================================
  // 7. SIDE FRAMING MOSSY GRANITE ROCK FORMATIONS (North opens into Waterfall Valley!)
  // =========================================================================
  const rockGroup = new THREE.Group();
  rockGroup.name = 'PalmTreeResortWaterfallAndRocks';

  const cliffRocks: [number, number, number, number][] = [
    [-31.5, 1.8, -66.0, 3.4], [-32.0, 1.8, -81.0, 3.6], [31.5, 1.8, -66.0, 3.4], [31.0, 1.8, -82.0, 3.8],
    [-7.5, 1.6, -42.5, 2.4], [8.0, 1.6, -42.5, 2.4],
  ];
  cliffRocks.forEach(([rx, ry, rz, sc], idx) => {
    const cluster = createSculptedCliffCluster(sc * 1.1, sc * 1.4, 700 + idx * 11, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rockGroup.add(cluster);
  });
  group.add(rockGroup);

  // =========================================================================
  // 8. LUSH TROPICAL VEGETATION (COCONUT PALMS, HIBISCUS, BOUGAINVILLEA & FERNS)
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'PalmTreeResortVegetation';

  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e1e, roughness: 0.82 });
  const cocoGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const palmTrunkVariants = [0.22, 0.36, 0.14].map((leanAmt) => {
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanAmt * 0.8, 2.0, 0),
      new THREE.Vector3(leanAmt * 2.1, 4.1, 0),
      new THREE.Vector3(leanAmt * 3.1, 5.9, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 12, 0.21, 9, false);
    const tPos = tube.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < tPos.count; v++) {
      const y = tPos.getY(v);
      const frac = THREE.MathUtils.clamp(y / 5.9, 0, 1);
      const center = curve.getPoint(frac);
      const taper = THREE.MathUtils.lerp(1.22, 0.56, frac);
      tPos.setX(v, center.x + (tPos.getX(v) - center.x) * taper);
      tPos.setZ(v, center.z + (tPos.getZ(v) - center.z) * taper);
    }
    tube.computeVertexNormals();
    return { geo: tube, tip: pts[3] };
  });

  // 36 Carefully Placed Coconut Palms (4 on Central Pool Island + framing Entrance, Pool, Villas & Crystal Beach Path!)
  const resortPalms: [number, number, number][] = [
    // 4 Hero Palms on the Central Pool Island Planter!
    [-1.4, -64.0, 1.05], [1.4, -64.8, 1.12], [0.0, -66.0, 0.96], [0.2, -62.8, 0.88],
    // Welcome Plaza & South Bridge Framing
    [-6.2, -45.5, 1.12], [6.8, -45.5, 1.14], [-5.4, -52.2, 1.04], [5.8, -52.0, 1.06],
    // Around Pool & Gazebos
    [-15.4, -52.5, 1.10], [15.4, -52.8, 1.10], [-15.8, -68.5, 1.14], [15.8, -69.5, 1.12],
    [-10.4, -77.2, 1.08], [10.4, -77.2, 1.08],
    // Flanking Main Lobby & Rear Garden
    [-9.8, -83.5, 1.18], [9.8, -83.5, 1.18], [-6.0, -90.2, 1.24], [6.5, -90.2, 1.24],
    [-10.8, -95.4, 1.24], [-15.0, -94.0, 1.22], [15.5, -94.2, 1.22],
    // West Villas & Crystal Beach Garden Connector
    [-21.8, -51.5, 1.12], [-29.2, -52.2, 1.16], [-34.5, -49.2, 1.14], [-40.5, -46.2, 1.10],
    [-47.5, -44.2, 1.08], [-39.0, -56.5, 1.18], [-29.5, -64.5, 1.20], [-29.5, -78.5, 1.22],
    // East Villas & Waterfall Edge
    [21.8, -52.2, 1.12], [29.2, -54.5, 1.16], [29.5, -66.0, 1.18], [29.2, -80.0, 1.20],
    [24.5, -93.0, 1.26], [-24.5, -93.0, 1.26], [-11.5, -42.5, 1.08],
  ];

  for (let i = 0; i < resortPalms.length; i++) {
    const [px, pz, sc] = resortPalms[i];
    const onIsland = i < 4;
    const py = onIsland ? RESORT_DECK_Y + 0.44 : Math.max(1.2, sampleTerrainY(px, pz) - 0.10);
    const variant = palmTrunkVariants[i % palmTrunkVariants.length];
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    palm.rotation.y = (i * 2.31) % (Math.PI * 2);
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(variant.geo, mats.palmBarkMat);
    trunk.castShadow = i < 16;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.copy(variant.tip);
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.4;
      const coco = new THREE.Mesh(cocoGeo, coconutMat);
      coco.position.set(Math.cos(ca) * 0.22, -0.18, Math.sin(ca) * 0.22);
      crown.add(coco);
    }
    for (let f = 0; f < 10; f++) {
      const isUpper = f >= 6;
      const tierCount = isUpper ? 4 : 6;
      const fa = ((f % tierCount) / tierCount) * Math.PI * 2 + (isUpper ? 0.55 : 0);
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = fa;
      frond.rotation.x = isUpper ? 0.52 : 0.96;
      frond.scale.setScalar(isUpper ? 0.84 : 1.04);
      crown.add(frond);
    }
    palm.add(crown);
    vegGroup.add(palm);

    if (!onIsland) {
      circleColliders.push({ id: `col_ptr_palm_${i}`, x: px, z: pz, radius: 0.55 });
    }
  }

  // Flowering Hibiscus, Bougainvillea & Tropical Fern Garden Beds (including Central Pool Island!)
  const leafCardGeo = new THREE.PlaneGeometry(1.42, 1.32);
  const flowerCardGeo = new THREE.PlaneGeometry(0.90, 0.90);
  const gardenBeds: [number, number, number][] = [
    // Central Pool Island lush floral planter
    [0.0, -64.5, 1.55], [-1.9, -64.6, 1.15], [1.9, -64.4, 1.15],
    // Welcome Plaza & Bridge beds
    [-4.8, -46.0, 1.45], [5.4, -46.2, 1.45], [-6.8, -51.0, 1.5], [7.2, -51.0, 1.5],
    // Villa & Pathway floral pockets
    [-19.5, -51.8, 1.65], [-20.5, -64.8, 1.75], [-19.8, -79.5, 1.65],
    [19.5, -52.5, 1.65], [20.5, -65.8, 1.75], [19.8, -80.2, 1.65],
    [-9.2, -88.5, 1.65], [9.2, -88.5, 1.65], [0.0, -89.5, 1.55],
    // Crystal Beach–Resort Garden Connector floral borders
    [-31.5, -51.2, 1.65], [-38.5, -47.8, 1.65], [-46.5, -44.8, 1.6],
    [-34.0, -56.5, 1.7], [-43.5, -52.8, 1.65], [-51.0, -49.5, 1.6],
  ];

  for (let i = 0; i < gardenBeds.length; i++) {
    const [bx, bz, r] = gardenBeds[i];
    const onIsland = i < 3;
    const by = onIsland ? RESORT_DECK_Y + 0.42 : Math.max(1.3, sampleTerrainY(bx, bz));
    for (let l = 0; l < 2; l++) {
      const la = l * Math.PI + i * 0.8;
      const lobe = new THREE.Mesh(
        shrubGeo,
        (i + l) % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat
      );
      lobe.scale.set(r * 1.12, r * 0.65, r * 1.04);
      lobe.position.set(bx + Math.cos(la) * r * 0.3, by + r * 0.32, bz + Math.sin(la) * r * 0.3);
      vegGroup.add(lobe);
    }
    for (let c = 0; c < 2; c++) {
      const ca = c * 1.57 + i * 0.45;
      const card = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      card.scale.setScalar(r * 0.66);
      card.position.set(bx, by + r * 0.58, bz);
      card.rotation.y = ca;
      vegGroup.add(card);
    }
    const fMat = mats.flowerCardMats[i % mats.flowerCardMats.length];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i * 0.5;
      const fx = bx + Math.cos(a) * r * 0.48;
      const fy = by + r * 0.68;
      const fz = bz + Math.sin(a) * r * 0.48;
      const fl = new THREE.Mesh(flowerCardGeo, fMat);
      fl.scale.setScalar(r * 0.46);
      fl.position.set(fx, fy, fz);
      fl.rotation.y = a;
      vegGroup.add(fl);
    }
  }
  group.add(vegGroup);

  return {
    group,
    poolWaterMat,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
    doors,
  };
}
