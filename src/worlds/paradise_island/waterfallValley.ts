import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import {
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';
import {
  buildArchedWaterfallBridge,
  buildRestingGazebo,
  buildSteppingStoneCrossing,
  buildViewingPlatform,
  buildWaterfallSignboard,
  createRopeBoundPost,
  createWaterfallBench,
  type ArchedBridgeSpec,
  type ViewingPlatformSpec,
} from './waterfallValleyStructures';

/**
 * WATERFALL VALLEY — Geographical Anchor & Elevation Constants
 * Positioned directly North of Palm Tree Resort (Z < -92.4) in the continuous
 * Paradise Island open-world environment, matching Reference 1 (Master Map)
 * and Reference 2 (Waterfall Valley Close-up Aerial Map).
 */
export const WF_LOWER_POOL_Y = 1.65;
export const WF_MID_POOL_Y = 9.35;
export const WF_UPPER_POOL_Y = 16.45;
export const WF_VALLEY_DECK_Y = 3.35;

/** Default player spawn when entering Waterfall Valley directly from the Paradise Island World Map. */
export const WATERFALL_VALLEY_SPAWN = {
  x: -8.6,
  z: -107.6,
  rotY: Math.PI - 0.35, // Facing North-Northeast across the Large Wooden Bridge & Main Tiered Waterfalls!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface ValleyPathDef {
  id: string;
  halfWidth: number;
  style: 'stone' | 'stairs' | 'boardwalk';
  points: [number, number, number][];
  samples: SplineSample[];
  hasRailings?: boolean;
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

function defineValleyPath(
  id: string,
  halfWidth: number,
  style: 'stone' | 'stairs' | 'boardwalk',
  points: [number, number, number][],
  opts?: { steps?: number; hasRailings?: boolean }
): ValleyPathDef {
  return {
    id,
    halfWidth,
    style,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 34),
    hasRailings: opts?.hasRailings ?? style !== 'stone',
  };
}

/**
 * Large Wooden Bridge (Main Waterfall Crossing) & Small Wooden Bridge (Stream Crossing)
 * positioned directly from Reference 2 (Close-up Aerial Map) & Reference 5 (Top View).
 */
export const LARGE_WATERFALL_BRIDGE: ArchedBridgeSpec = {
  name: 'WaterfallValleyLargeBridge',
  startX: -11.0,
  startZ: -112.4,
  endX: 11.4,
  endZ: -115.4,
  baseY: WF_VALLEY_DECK_Y,
  archH: 1.32,
  halfW: 1.65,
  segments: 18,
  pilingBottomY: 0.25,
  pilingIndices: [4, 9, 14],
};

export const SMALL_STREAM_BRIDGE: ArchedBridgeSpec = {
  name: 'WaterfallValleySmallBridge',
  startX: 13.0,
  startZ: -115.6,
  endX: 22.8,
  endZ: -113.0,
  baseY: WF_VALLEY_DECK_Y,
  archH: 0.72,
  halfW: 1.38,
  segments: 12,
  pilingBottomY: 0.45,
  pilingIndices: [4, 8],
};

/**
 * Mapped Viewing Platforms & Observation Decks (Reference 2 & Reference 3B.1 / 3B.2).
 */
export const VIEWING_PLATFORMS: ViewingPlatformSpec[] = [
  {
    id: 'wf_main_viewing_platform',
    name: 'Main Waterfall Viewing Platform',
    x: -19.2,
    y: 6.85,
    z: -122.2,
    width: 5.6,
    depth: 4.8,
    rotY: 0.26,
    openSide: 'west',
    stiltBottomY: 2.0,
    withBench: true,
    benchLabel: 'Main Viewing Platform Bench',
  },
  {
    id: 'wf_secondary_viewing_deck',
    name: 'Secondary Waterfall Viewing Deck',
    x: 19.6,
    y: 6.45,
    z: -125.6,
    width: 5.0,
    depth: 4.2,
    rotY: -0.32,
    openSide: 'east',
    stiltBottomY: 2.0,
    withBench: true,
    benchLabel: 'Secondary Viewing Deck Bench',
  },
  {
    id: 'wf_upper_west_outlook',
    name: 'Upper Cascade Outlook Deck',
    x: -17.6,
    y: 11.25,
    z: -140.4,
    width: 4.8,
    depth: 4.0,
    rotY: 0.42,
    openSide: 'west',
    stiltBottomY: 6.5,
    withBench: false,
  },
];

/**
 * Stepping Stone Crossing across the shallow southwest turquoise inlet (Reference 3C.4).
 */
export const STEPPING_STONES: { x: number; z: number; r: number }[] = [
  { x: -12.2, z: -115.4, r: 0.92 },
  { x: -10.5, z: -116.5, r: 0.88 },
  { x: -8.7, z: -117.3, r: 0.92 },
  { x: -6.9, z: -117.7, r: 0.90 },
  { x: -5.1, z: -117.3, r: 0.88 },
  { x: -3.4, z: -116.4, r: 0.92 },
  { x: -2.0, z: -115.1, r: 0.95 },
];

/**
 * Complete continuous walking-path network connecting Palm Tree Resort (Z=-92.4)
 * seamlessly into Waterfall Valley's entry trails, bridges, stone staircases,
 * wooden boardwalks, resting gazebo, and all viewing platforms!
 */
export const VALLEY_PATHS: ValleyPathDef[] = [
  // 1. Main West Entrance Stone Path from Palm Tree Resort's North Loop (0, -92.4) -> West Entry Plaza (-11.2, -112.4)
  defineValleyPath(
    'wf_south_west_entrance',
    1.72,
    'stone',
    [
      [0.0, 2.15, -92.2],
      [-3.4, 2.48, -97.6],
      [-7.2, 2.92, -103.4],
      [-10.4, 3.28, -108.4],
      [-11.0, WF_VALLEY_DECK_Y, -112.4],
    ],
    { steps: 42, hasRailings: false }
  ),
  // 2. East Entrance Stone Path from Palm Tree Resort's NE Loop (9.0, -91.4) -> East Stream Bank (22.8, -113.0)
  defineValleyPath(
    'wf_south_east_entrance',
    1.62,
    'stone',
    [
      [9.0, 2.15, -91.4],
      [13.4, 2.55, -97.8],
      [18.2, 2.98, -104.2],
      [21.6, 3.28, -109.2],
      [22.8, WF_VALLEY_DECK_Y, -113.0],
    ],
    { steps: 38, hasRailings: false }
  ),
  // 3. Spur from West Entry Plaza to the Resting Gazebo Shelter (-15.8, -105.6)
  defineValleyPath(
    'wf_gazebo_spur',
    1.55,
    'stone',
    [
      [-10.4, 3.28, -108.4],
      [-13.2, 3.35, -107.0],
      [-15.8, 3.35, -105.6],
    ],
    { steps: 16, hasRailings: false }
  ),
  // 4. Mid-Bank Connector between Large Wooden Bridge East End (11.4, -115.4) & Small Wooden Bridge West End (13.0, -115.6)
  defineValleyPath(
    'wf_bridge_mid_island',
    1.95,
    'stone',
    [
      [10.8, WF_VALLEY_DECK_Y, -115.2],
      [12.2, WF_VALLEY_DECK_Y, -115.5],
      [13.6, WF_VALLEY_DECK_Y, -115.6],
    ],
    { steps: 10, hasRailings: false }
  ),
  // 5. West Cliff Stone Staircase climbing from West Bridge Bank up to Main Waterfall Viewing Platform!
  defineValleyPath(
    'wf_west_stone_stairs',
    1.52,
    'stairs',
    [
      [-11.0, WF_VALLEY_DECK_Y, -112.4],
      [-14.8, 4.15, -114.6],
      [-18.6, 5.25, -117.4],
      [-21.4, 6.35, -120.2],
      [-21.8, 6.85, -122.4],
    ],
    { steps: 36, hasRailings: true }
  ),
  // 6. West Upper Wooden Boardwalk climbing from Main Viewing Platform to Upper Cascade Outlook Deck!
  defineValleyPath(
    'wf_west_upper_boardwalk',
    1.45,
    'boardwalk',
    [
      [-21.8, 6.85, -122.4],
      [-23.2, 7.65, -127.8],
      [-23.4, 8.95, -133.4],
      [-21.6, 10.35, -138.2],
      [-19.8, 11.25, -140.4],
    ],
    { steps: 36, hasRailings: true }
  ),
  // 7. East Cliff Stone Staircase climbing from Small Wooden Bridge East Bank up to Secondary Viewing Deck!
  defineValleyPath(
    'wf_east_stone_stairs',
    1.52,
    'stairs',
    [
      [22.8, WF_VALLEY_DECK_Y, -113.0],
      [24.4, 4.25, -116.8],
      [24.2, 5.35, -121.4],
      [22.4, 6.35, -125.0],
      [21.6, 6.45, -125.6],
    ],
    { steps: 34, hasRailings: true }
  ),
  // 8. South-West Bank Spur down to the Stepping Stone Crossing
  defineValleyPath(
    'wf_stepping_stone_approach',
    1.40,
    'stone',
    [
      [-11.0, WF_VALLEY_DECK_Y, -112.4],
      [-12.4, 2.55, -114.0],
      [-12.4, WF_LOWER_POOL_Y + 0.18, -115.2],
    ],
    { steps: 14, hasRailings: false }
  ),
];

export const VALLEY_PLAZAS: { x: number; y: number; z: number; r: number }[] = [
  { x: -10.8, y: WF_VALLEY_DECK_Y, z: -111.4, r: 3.1 }, // West Bridge & Signboard Entry Plaza
  { x: 12.2, y: WF_VALLEY_DECK_Y, z: -115.5, r: 2.5 },  // Mid-Rock Bridge Junction Plaza
  { x: 22.8, y: WF_VALLEY_DECK_Y, z: -113.0, r: 2.7 },  // East Bridge Landing Plaza
];

/** Evaluates whether (x, z) is on a bridge deck and returns its arched elevation Y. */
function sampleBridgeWalkableY(x: number, z: number, spec: ArchedBridgeSpec): number | null {
  const dx = spec.endX - spec.startX;
  const dz = spec.endZ - spec.startZ;
  const lenSq = dx * dx + dz * dz;
  const len = Math.sqrt(lenSq);
  const px = x - spec.startX;
  const pz = z - spec.startZ;
  const t = (px * dx + pz * dz) / lenSq;
  if (t < -0.04 || t > 1.04) return null;
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const projX = spec.startX + dx * tc;
  const projZ = spec.startZ + dz * tc;
  const perp = Math.hypot(x - projX, z - projZ);
  if (perp > spec.halfW - 0.12) return null;
  void len;
  return spec.baseY + Math.sin(tc * Math.PI) * spec.archH;
}

/** Evaluates whether (x, z) is on a viewing platform deck. */
function samplePlatformWalkableY(x: number, z: number, spec: ViewingPlatformSpec): number | null {
  const dx = x - spec.x;
  const dz = z - spec.z;
  const c = Math.cos(-spec.rotY);
  const s = Math.sin(-spec.rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  if (Math.abs(lx) <= spec.width * 0.5 - 0.12 && Math.abs(lz) <= spec.depth * 0.5 - 0.12) {
    return spec.y;
  }
  return null;
}

function sampleNearestValleyPathGrade(x: number, z: number): { dist: number; y: number; onPath: boolean } {
  let bestD = Infinity;
  let bestY = WF_VALLEY_DECK_Y;
  let onPath = false;

  for (let i = 0; i < VALLEY_PLAZAS.length; i++) {
    const jp = VALLEY_PLAZAS[i];
    const d = Math.hypot(x - jp.x, z - jp.z) - jp.r;
    if (d < bestD) {
      bestD = d;
      bestY = jp.y;
      if (d <= 0) onPath = true;
    }
  }

  for (let p = 0; p < VALLEY_PATHS.length; p++) {
    const path = VALLEY_PATHS[p];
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
 * Unified walkable elevation query across ALL of Waterfall Valley:
 * Large Wooden Bridge, Small Wooden Bridge, Main & Secondary Viewing Platforms,
 * Upper Outlook Deck, Resting Gazebo, Stone Staircases, Wooden Boardwalk,
 * Stone Walking Paths, and Stepping Stone Crossing.
 */
export function sampleWaterfallValleyWalkableY(x: number, z: number): number | null {
  if (z > -90.5 || x < -38 || x > 38) return null;

  // 1. Large Wooden Bridge (Main Waterfall Crossing)
  const bigBr = sampleBridgeWalkableY(x, z, LARGE_WATERFALL_BRIDGE);
  if (bigBr !== null) return bigBr;

  // 2. Small Wooden Bridge (Stream Crossing)
  const smallBr = sampleBridgeWalkableY(x, z, SMALL_STREAM_BRIDGE);
  if (smallBr !== null) return smallBr;

  // 3. Viewing Platforms & Observation Decks
  for (let i = 0; i < VIEWING_PLATFORMS.length; i++) {
    const py = samplePlatformWalkableY(x, z, VIEWING_PLATFORMS[i]);
    if (py !== null) return py;
  }

  // 4. Resting Gazebo Floor (-15.8, 3.35, -105.6)
  {
    const gx = x + 15.8;
    const gz = z + 105.6;
    const rot = -0.35;
    const lx = gx * Math.cos(rot) - gz * Math.sin(rot);
    const lz = gx * Math.sin(rot) + gz * Math.cos(rot);
    if (Math.abs(lx) <= 2.15 && Math.abs(lz) <= 1.75) {
      return WF_VALLEY_DECK_Y + 0.12;
    }
  }

  // 5. Stepping Stone Crossing
  for (let i = 0; i < STEPPING_STONES.length; i++) {
    const st = STEPPING_STONES[i];
    if (Math.hypot(x - st.x, z - st.z) <= st.r + 0.25) {
      return WF_LOWER_POOL_Y + 0.18;
    }
  }

  // 6. All Waterfall Valley Stone Paths, Staircases, Boardwalks & Entry Plazas
  const pg = sampleNearestValleyPathGrade(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  return null;
}

export function getWaterfallValleyZoneName(x: number, z: number): string | null {
  if (z > -93.5 || x < -42 || x > 42) return null;
  if (sampleBridgeWalkableY(x, z, LARGE_WATERFALL_BRIDGE) !== null) {
    return 'Waterfall Valley · Main Wooden Bridge';
  }
  if (sampleBridgeWalkableY(x, z, SMALL_STREAM_BRIDGE) !== null) {
    return 'Waterfall Valley · Stream Crossing Bridge';
  }
  if (samplePlatformWalkableY(x, z, VIEWING_PLATFORMS[0]) !== null) {
    return 'Waterfall Valley · Main Viewing Platform';
  }
  if (samplePlatformWalkableY(x, z, VIEWING_PLATFORMS[1]) !== null) {
    return 'Waterfall Valley · Secondary Viewing Deck';
  }
  if (samplePlatformWalkableY(x, z, VIEWING_PLATFORMS[2]) !== null) {
    return 'Waterfall Valley · Upper Cascade Outlook';
  }
  if (Math.hypot(x + 15.8, z + 105.6) <= 3.6) {
    return 'Waterfall Valley · Resting Gazebo Shelter';
  }
  if (z < -130) {
    return 'Waterfall Valley · Upper Boardwalk Trail';
  }
  if (x < -14 && z < -114) {
    return 'Waterfall Valley · West Cliff Staircase';
  }
  if (x > 16 && z < -114) {
    return 'Waterfall Valley · East Cliff Staircase';
  }
  return 'Waterfall Valley · Forest Trail & Plunge Pool';
}

/**
 * Seamless terrain height contribution for Waterfall Valley (Z < -93):
 * Carves the Lower Plunge Pool, Outflow Stream, Mid-Level Cascade Basin, and Upper Source Pool,
 * sculpts the dramatic multi-tiered waterfall cliffs and flanking lush jungle ridges,
 * and grades smoothly underneath every stone path and staircase.
 */
export function blendWaterfallValleyTerrainY(x: number, z: number, baseY: number): number {
  if (z > -90.0) return baseY;
  let y = baseY;

  // Mask covering Waterfall Valley footprint (X in [-48, +48], Z in [-176, -92])
  const inX = 1.0 - THREE.MathUtils.smoothstep(Math.abs(x), 34.0, 52.0);
  const inZ = THREE.MathUtils.smoothstep(-z, 91.5, 98.0);
  const mask = inX * inZ;
  if (mask <= 0.001) return y;

  // 1. Base rising tropical valley amphitheatre
  let valleyY = 2.8;
  // South entry terrace (Z in [-114, -93])
  if (z >= -116) {
    const tS = THREE.MathUtils.clamp((-z - 92) / 22, 0, 1);
    valleyY = THREE.MathUtils.lerp(2.1, 3.25, tS);
  }
  // Flanking cliff ridges on West (X < -13) and East (X > +13) rising toward the back
  const sideRise = THREE.MathUtils.smoothstep(Math.abs(x), 11.5, 29.0);
  const depthProgress = THREE.MathUtils.clamp((-z - 108) / 48, 0, 1);
  valleyY += sideRise * (2.5 + depthProgress * 12.5);

  // 2. Main Lower Cliff Wall (Z <= -129, rising sharply from Y=1.8 -> Y=10.6)
  if (z < -126.5) {
    const tLower = THREE.MathUtils.smoothstep(-z, 127.0, 134.5);
    valleyY = Math.max(valleyY, THREE.MathUtils.lerp(2.2, 10.6, tLower));
  }

  // 3. Upper Cliff Wall (Z <= -140, rising sharply from Y=10.6 -> Y=17.8)
  if (z < -139.0) {
    const tUpper = THREE.MathUtils.smoothstep(-z, 140.0, 147.0);
    valleyY = Math.max(valleyY, THREE.MathUtils.lerp(10.6, 17.8, tUpper));
  }

  // 4. Majestic Mountain Peaks framing the north horizon behind the Upper Source Pool (Z < -158)
  if (z < -156.0) {
    const tBack = THREE.MathUtils.clamp((-z - 156.0) / 18.0, 0, 1);
    const crag =
      Math.sin(x * 0.16) * 2.8 +
      Math.cos(x * 0.27 + z * 0.14) * 1.9;
    valleyY = Math.max(valleyY, 17.4 + tBack * 13.5 + crag);
  }

  // Organic rocky undulation
  valleyY += Math.sin(x * 0.22 + z * 0.19) * 0.45 + Math.cos(x * 0.34 - z * 0.28) * 0.32;

  // 5. Carve Lower Natural Turquoise Plunge Pool (centered at X=0, Z=-120.5)
  const dLowerPool = Math.hypot(x / 14.5, (z + 120.5) / 8.8);
  if (dLowerPool < 1.15) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dLowerPool, 0.58, 1.15);
    valleyY = THREE.MathUtils.lerp(valleyY, 0.35, carve);
  }

  // 6. Carve South-East Outflow Stream under Small Wooden Bridge (X: 10..24, Z: -119..-108)
  const dStream = Math.hypot((x - 17.2) / 5.5, (z + 114.2) / 5.8);
  if (dStream < 1.18) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dStream, 0.45, 1.18);
    valleyY = THREE.MathUtils.lerp(valleyY, 0.48, carve);
  }

  // 7. Carve Mid-Level Cascade Pool Basin (X in [-12, +12], Z in [-140, -133])
  const dMidPool = Math.hypot(x / 12.2, (z + 136.8) / 3.8);
  if (dMidPool < 1.12) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dMidPool, 0.55, 1.12);
    valleyY = THREE.MathUtils.lerp(valleyY, WF_MID_POOL_Y - 1.15, carve);
  }

  // 8. Carve Upper Water Source Pool (X in [-13, +13], Z in [-157, -146])
  const dUpperPool = Math.hypot(x / 13.5, (z + 151.5) / 6.2);
  if (dUpperPool < 1.15) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dUpperPool, 0.58, 1.15);
    valleyY = THREE.MathUtils.lerp(valleyY, WF_UPPER_POOL_Y - 1.25, carve);
  }

  // 9. Grade terrain cleanly underneath all stone paths, plazas & resting gazebo
  const pg = sampleNearestValleyPathGrade(x, z);
  if (pg.dist < 2.2) {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.05, 2.2);
    valleyY = THREE.MathUtils.lerp(valleyY, pg.y - 0.14, blend);
  }
  const dGazebo = Math.hypot(x + 15.8, z + 105.6);
  if (dGazebo < 3.6) {
    const gBlend = 1.0 - THREE.MathUtils.smoothstep(dGazebo, 1.8, 3.6);
    valleyY = THREE.MathUtils.lerp(valleyY, WF_VALLEY_DECK_Y - 0.18, gBlend);
  }

  y = THREE.MathUtils.lerp(y, valleyY, mask);
  return y;
}

/**
 * Rich natural vertex coloring for Waterfall Valley terrain (Reference 4F):
 * turquoise riverbed pebbles, wet dark riverside stone, mossy forest floor,
 * lush tropical jungle canopy slopes, and stratified granite waterfall cliffs.
 */
export function sampleWaterfallValleyTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (z > -93.5 || Math.abs(x) > 50.0) return false;

  const cPebbleBed = new THREE.Color(0x52b8b4);
  const cWetRock = new THREE.Color(0x4c4a46);
  const cMossFloor = new THREE.Color(0x3a7a2c);
  const cDeepJungle = new THREE.Color(0x204d1f);
  const cForestSoil = new THREE.Color(0x6b5036);
  const cCliffRock = new THREE.Color(0x7d766e);

  const n = Math.sin(x * 0.28 + z * 0.24) * 0.5 + 0.5;

  // Underwater pool beds
  const inLowerBed = y < WF_LOWER_POOL_Y - 0.05 && z > -131;
  const inMidBed = y < WF_MID_POOL_Y - 0.15 && z <= -132 && z >= -142 && Math.abs(x) < 13;
  const inUpperBed = y < WF_UPPER_POOL_Y - 0.15 && z <= -145 && z >= -159 && Math.abs(x) < 14;

  if (inLowerBed || inMidBed || inUpperBed) {
    out.copy(cPebbleBed).lerp(cWetRock, 0.25 + n * 0.2);
    return true;
  }

  // Steep waterfall cliff bands
  const onLowerCliff = z < -126.5 && z > -135 && Math.abs(x) < 22 && y > 3.0 && y < 10.2;
  const onUpperCliff = z < -139.5 && z > -147 && Math.abs(x) < 18 && y > 10.8 && y < 17.2;
  if (onLowerCliff || onUpperCliff) {
    out.copy(cCliffRock).lerp(cWetRock, 0.38).lerp(cMossFloor, n * 0.28);
    return true;
  }

  // Lush mossy tropical forest floor & mountain ridges
  out.copy(cMossFloor).lerp(cDeepJungle, n * 0.55);
  if (y > 16.5) {
    out.lerp(cCliffRock, THREE.MathUtils.clamp((y - 16.5) / 8.0, 0.15, 0.65));
  } else if (y < 3.8 && Math.abs(x) < 24) {
    out.lerp(cForestSoil, 0.22);
  }
  return true;
}

/**
 * Custom animated 3D Waterfall Curtain Shader with multi-layered falling foam streaks,
 * sunlit highlights, translucent edges, and dynamic plunge splash turbulence.
 */
export function createValleyWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterTint: { value: new THREE.Color(0x7beeff) },
      uFoamColor: { value: new THREE.Color(0xf8ffff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uv.y * 12.0 - uTime * 7.5 + position.x * 1.4) * 0.08 * (1.0 - uv.y * 0.5);
        p.z += sway;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterTint;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        // Fast falling vertical water streaks
        vec2 uv1 = vec2(vUv.x * 7.5, vUv.y * 2.8 + uTime * 1.65);
        vec2 uv2 = vec2(vUv.x * 14.0, vUv.y * 5.2 + uTime * 2.55);
        float s1 = noise(uv1);
        float s2 = noise(uv2);
        float streaks = s1 * 0.62 + s2 * 0.38;

        // Bright white crest at top lip & frothy splash at bottom impact
        float topCrest = smoothstep(0.84, 1.0, vUv.y);
        float botSplash = smoothstep(0.24, 0.0, vUv.y);
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        float foamMask = clamp(smoothstep(0.34, 0.78, streaks) * 0.86 + topCrest * 0.65 + botSplash * 0.72, 0.0, 1.0);
        vec3 col = mix(uWaterTint, uFoamColor, foamMask);

        // Sunlit sparkle glints along tumbling water
        float glint = pow(max(0.0, s2), 4.0) * 0.42;
        col += vec3(1.0, 0.98, 0.90) * glint;

        float alpha = sideFade * clamp(0.68 + foamMask * 0.30, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

/**
 * Custom shimmering turquoise natural pool & flowing stream shader (Reference 4B):
 * animated surface ripples, sunlit underwater caustics, white foam rings at impact zones,
 * and translucent depth so submerged boulders & pebbles remain visible!
 */
export function createValleyPoolWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x3ceae2) },
      uDeepColor: { value: new THREE.Color(0x0b86b8) },
      uFoamColor: { value: new THREE.Color(0xf6ffff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 1.1 + uTime * 2.2) * 0.025 + cos(wp.z * 1.3 - uTime * 1.9) * 0.02;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float n1 = vnoise(p * 0.42 + vec2(uTime * 0.14, uTime * 0.22));
        float n2 = vnoise(p * 0.78 + vec2(-uTime * 0.18, uTime * 0.30));
        float caustic = pow(max(0.0, 1.0 - abs(n1 - n2) * 3.8), 2.8);

        // Radial depth + waterfall splash foam near cliff edges
        float edgeD = length((vUv - 0.5) * 2.0);
        vec3 col = mix(uDeepColor, uShallowColor, clamp(0.42 + edgeD * 0.46 + n1 * 0.16, 0.0, 1.0));
        col += vec3(0.72, 0.99, 1.0) * caustic * 0.46;

        // Animated lacy foam ripples around waterfall splash zones (Z ≈ -127, -135, -142)
        float splash1 = 1.0 - smoothstep(1.2, 6.2, length(p - vec2(0.0, -126.8)));
        float splash2 = 1.0 - smoothstep(0.8, 4.4, length(p - vec2(-8.2, -126.4)));
        float splash3 = 1.0 - smoothstep(0.8, 4.4, length(p - vec2(8.4, -126.2)));
        float splashMid = 1.0 - smoothstep(1.0, 5.2, length(p - vec2(0.0, -139.2)));
        float splashFoam = clamp(splash1 + splash2 + splash3 + splashMid, 0.0, 1.0);
        float foamWave = smoothstep(0.28, 0.76, n2 * 0.65 + n1 * 0.55);
        float totalFoam = clamp(splashFoam * (0.48 + 0.52 * foamWave), 0.0, 0.90);
        col = mix(col, uFoamColor, totalFoam);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(V.y, 0.0), 3.0);
        col = mix(col, vec3(0.84, 0.97, 1.0), fresnel * 0.32);

        float alpha = clamp(0.72 + totalFoam * 0.24 + fresnel * 0.12, 0.62, 0.95);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Builds a 3D curved parabolic cascading waterfall sheet (with volume and overhanging crest)
 * rather than a flat vertical plane!
 */
function createCurvedWaterfallMesh(
  width: number,
  height: number,
  curveDepth: number,
  mat: THREE.ShaderMaterial
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height, 10, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Clamped t = 0 at top lip, 1 at bottom plunge (guards against float precision < 0 -> NaN!)
    const t = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);
    const zCurve = Math.pow(t, 0.58) * curveDepth + Math.sin(x * 1.15 + t * 5.2) * 0.22;
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Builds a stone pathway, cliffside stone staircase, or elevated wooden boardwalk
 * directly from a ValleyPathDef spline (Reference 3C.1, 3C.2, 3C.3).
 */
function buildValleyPathMesh(path: ValleyPathDef, mats: HarbourMaterialPalette): THREE.Group {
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
    uvs.push(0, arcLen * 0.34);
    uvs.push(hw * 0.62, arcLen * 0.34);

    if (i < n - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    const cIn = hw - 0.03;
    const cOut = hw + 0.26;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.06, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.42, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.06, s[i].z + nz * cIn,
      s[i].x + nx * cOut, y - 0.42, s[i].z + nz * cOut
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

  const surfaceMat = path.style === 'boardwalk' ? mats.dockTimber : mats.coastalPathStone;
  const ribbon = new THREE.Mesh(geo, surfaceMat);
  ribbon.receiveShadow = true;
  tagHarbourWalkable(ribbon);
  g.add(ribbon);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curbMesh = new THREE.Mesh(
    curbGeo,
    path.style === 'boardwalk' ? mats.darkTeak : mats.stonePillar
  );
  curbMesh.receiveShadow = true;
  g.add(curbMesh);

  // Sculpted stone staircase treads along cliffside staircases (Reference 3C.1)
  if (path.style === 'stairs') {
    const stepGeo = new THREE.BoxGeometry(hw * 1.94, 0.22, 0.48);
    for (let i = 2; i < n - 2; i += 2) {
      const pt = s[i];
      const step = new THREE.Mesh(stepGeo, mats.stonePillar);
      step.position.set(pt.x, pt.y + 0.02, pt.z);
      step.rotation.y = Math.atan2(pt.tx, pt.tz);
      step.castShadow = true;
      step.receiveShadow = true;
      g.add(step);
    }
  }

  // Timber support stilts beneath wooden boardwalks (Reference 3C.2)
  if (path.style === 'boardwalk') {
    const stiltGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.2, 7);
    for (let i = 3; i < n - 3; i += 5) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      for (const side of [-1, 1]) {
        const stilt = new THREE.Mesh(stiltGeo, mats.darkTeak);
        stilt.position.set(pt.x + nx * side * (hw - 0.12), pt.y - 1.6, pt.z + nz * side * (hw - 0.12));
        g.add(stilt);
      }
    }
  }

  // Rope-bound rustic timber railings terminating cleanly before platform/bridge landings
  if (path.hasRailings) {
    for (let i = 4; i <= n - 6; i += 5) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      for (const side of [-1, 1]) {
        const px = pt.x + nx * side * (hw + 0.05);
        const pz = pt.z + nz * side * (hw + 0.05);
        const post = createRopeBoundPost(0.98, mats, 0.13, i % 10 === 4);
        post.position.set(px, pt.y + 0.02, pz);
        g.add(post);

        if (i + 5 <= n - 6) {
          const pt2 = s[i + 5];
          const nx2 = -pt2.tz;
          const nz2 = pt2.tx;
          const px2 = pt2.x + nx2 * side * (hw + 0.05);
          const pz2 = pt2.z + nz2 * side * (hw + 0.05);
          const dx = px2 - px;
          const dy = pt2.y - pt.y;
          const dz = pz2 - pz;
          const segLen = Math.hypot(dx, dy, dz);
          const horizLen = Math.hypot(dx, dz) || 0.001;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, segLen + 0.06), mats.warmTimber);
          rail.position.set((px + px2) * 0.5, (pt.y + pt2.y) * 0.5 + 0.88, (pz + pz2) * 0.5);
          rail.rotation.order = 'YXZ';
          rail.rotation.y = Math.atan2(dx, dz);
          rail.rotation.x = -Math.atan2(dy, horizLen);
          g.add(rail);
        }
      }
    }
  }

  return g;
}

export interface WaterfallValleyBuildResult {
  group: THREE.Group;
  valleyWaterfallMat: THREE.ShaderMaterial;
  valleyWaterMat: THREE.ShaderMaterial;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, detailed, and playable WATERFALL VALLEY destination
 * seamlessly connected north of Palm Tree Resort in Paradise Island.
 */
export function buildWaterfallValleyEnvironment(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number
): WaterfallValleyBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_WaterfallValley';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const mistClouds: THREE.Mesh[] = [];

  const valleyWaterfallMat = createValleyWaterfallShader();
  const valleyWaterMat = createValleyPoolWaterShader();

  // =========================================================================
  // 1. STONE PATHWAYS, CLIFFSIDE STAIRCASES, BOARDWALK & ENTRY PLAZAS
  // =========================================================================
  const pathGroup = new THREE.Group();
  pathGroup.name = 'WaterfallValleyPaths';
  for (const jp of VALLEY_PLAZAS) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(jp.r, jp.r + 0.28, 0.32, 20),
      mats.coastalPathStone
    );
    disc.position.set(jp.x, jp.y - 0.12, jp.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }
  for (const pathDef of VALLEY_PATHS) {
    pathGroup.add(buildValleyPathMesh(pathDef, mats));
  }
  group.add(pathGroup);

  // =========================================================================
  // 2. BRIDGES, VIEWING PLATFORMS, RESTING GAZEBO, SIGNBOARDS & STEPPING STONES
  // =========================================================================
  const structGroup = new THREE.Group();
  structGroup.name = 'WaterfallValleyStructures';

  // 2A. Large Wooden Bridge (Main Waterfall Crossing) & Small Wooden Bridge (Stream Crossing)
  structGroup.add(buildArchedWaterfallBridge(LARGE_WATERFALL_BRIDGE, mats));
  structGroup.add(buildArchedWaterfallBridge(SMALL_STREAM_BRIDGE, mats));

  // 2B. Viewing Platforms & Observation Decks (Main, Secondary, Upper West Outlook)
  for (const platSpec of VIEWING_PLATFORMS) {
    structGroup.add(buildViewingPlatform(platSpec, mats, circleColliders, interactables));
  }

  // 2C. Resting Gazebo / Small Shelter overlooking the Lower Pool & Large Bridge
  structGroup.add(
    buildRestingGazebo(
      'wf_resting_gazebo',
      -15.8,
      WF_VALLEY_DECK_Y,
      -105.6,
      0.35,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2D. Lakeside Resting Bench near East Bridge Landing
  structGroup.add(
    createWaterfallBench(
      'wf_east_bridge_bench',
      'Waterfall Poolside Bench',
      12.4,
      WF_VALLEY_DECK_Y,
      -113.8,
      Math.PI - 0.22,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2E. "Waterfall Valley" Rustic Wooden Trail Signboards (positioned cleanly beside trail sightlines!)
  structGroup.add(
    buildWaterfallSignboard(
      'wf_sign_west_entry',
      'Waterfall Valley',
      'BRIDGES · VIEWING DECKS · GAZEBO',
      -12.8,
      WF_VALLEY_DECK_Y - 0.12,
      -109.6,
      0.52,
      mats,
      circleColliders,
      interactables
    )
  );
  structGroup.add(
    buildWaterfallSignboard(
      'wf_sign_east_entry',
      'Waterfall Valley',
      'STREAM BRIDGE · EAST LOOKOUT',
      20.2,
      WF_VALLEY_DECK_Y - 0.14,
      -109.6,
      -0.48,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2F. Stepping Stone Crossing over shallow southwest turquoise inlet
  structGroup.add(buildSteppingStoneCrossing(STEPPING_STONES, WF_LOWER_POOL_Y, mats));

  group.add(structGroup);

  // =========================================================================
  // 3. TIERED WATERFALLS, NATURAL TURQUOISE POOLS, STREAMS & RISING MIST
  // =========================================================================
  const waterGroup = new THREE.Group();
  waterGroup.name = 'WaterfallValleyWaterAndCascades';

  // 3A. Lower Natural Turquoise Plunge Pool
  const lowerPoolGeo = new THREE.CircleGeometry(15.2, 40);
  lowerPoolGeo.rotateX(-Math.PI / 2);
  lowerPoolGeo.scale(1.04, 1.0, 0.64);
  const lowerPool = new THREE.Mesh(lowerPoolGeo, valleyWaterMat);
  lowerPool.position.set(0.0, WF_LOWER_POOL_Y, -120.5);
  lowerPool.renderOrder = 1;
  waterGroup.add(lowerPool);

  // 3B. East Outflow Stream Channel under the Small Wooden Bridge
  const streamGeo = new THREE.PlaneGeometry(13.5, 11.5, 12, 12);
  streamGeo.rotateX(-Math.PI / 2);
  const streamMesh = new THREE.Mesh(streamGeo, valleyWaterMat);
  streamMesh.position.set(17.4, WF_LOWER_POOL_Y - 0.04, -114.2);
  streamMesh.rotation.y = -0.35;
  streamMesh.renderOrder = 1;
  waterGroup.add(streamMesh);

  // 3C. Mid-Level Cascade Pool (between Upper & Lower Cliff Tiers)
  const midPoolGeo = new THREE.CircleGeometry(12.2, 32);
  midPoolGeo.rotateX(-Math.PI / 2);
  midPoolGeo.scale(1.06, 1.0, 0.36);
  const midPool = new THREE.Mesh(midPoolGeo, valleyWaterMat);
  midPool.position.set(0.0, WF_MID_POOL_Y, -136.8);
  midPool.renderOrder = 1;
  waterGroup.add(midPool);

  // 3D. Upper Water Source Pool (elevated mountain lagoon feeding the cascades)
  const upperPoolGeo = new THREE.CircleGeometry(13.8, 36);
  upperPoolGeo.rotateX(-Math.PI / 2);
  upperPoolGeo.scale(1.05, 1.0, 0.48);
  const upperPool = new THREE.Mesh(upperPoolGeo, valleyWaterMat);
  upperPool.position.set(0.0, WF_UPPER_POOL_Y, -151.5);
  upperPool.renderOrder = 1;
  waterGroup.add(upperPool);

  // 3E. 3D Curved Multi-Cascade Waterfalls (Lower Tier + Upper Tier + Side Cliff Cascades)
  const cascades: { x: number; y: number; z: number; w: number; h: number; d: number; ry: number }[] = [
    // Main Lower Tier Cascades (plunging from Mid Pool Y=9.35 into Lower Pool Y=1.65)
    { x: 0.0, y: 5.75, z: -131.6, w: 6.4, h: 8.4, d: 3.4, ry: 0.0 },
    { x: -7.8, y: 5.55, z: -130.6, w: 4.2, h: 8.1, d: 3.0, ry: 0.24 },
    { x: 8.2, y: 5.60, z: -130.4, w: 4.4, h: 8.2, d: 3.1, ry: -0.22 },
    // Far-West & Far-East Flanking Cliff Cascades (matching Reference 2 aerial map!)
    { x: -16.8, y: 5.20, z: -127.8, w: 3.2, h: 7.4, d: 2.6, ry: 0.56 },
    { x: 16.4, y: 5.30, z: -128.4, w: 3.0, h: 7.5, d: 2.6, ry: -0.52 },
    // Upper Tier Cascades (plunging from Upper Source Pool Y=16.45 into Mid Pool Y=9.35)
    { x: -1.4, y: 13.15, z: -143.4, w: 6.8, h: 7.8, d: 3.2, ry: 0.04 },
    { x: 6.2, y: 13.05, z: -142.8, w: 4.2, h: 7.6, d: 2.8, ry: -0.16 },
    { x: -8.6, y: 12.95, z: -142.5, w: 3.6, h: 7.4, d: 2.7, ry: 0.18 },
    // Small Outflow Cascade spilling from the East Stream toward the lower cove
    { x: 24.5, y: 1.05, z: -110.2, w: 3.2, h: 2.1, d: 1.3, ry: -0.85 },
  ];

  for (const c of cascades) {
    const wf = createCurvedWaterfallMesh(c.w, c.h, c.d, valleyWaterfallMat);
    wf.position.set(c.x, c.y, c.z);
    wf.rotation.y = c.ry;
    waterGroup.add(wf);
  }

  // 3F. Animated Rising Mist & Spray Clouds at every major waterfall impact zone
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(2.4, 10, 8);
  const mistSites: [number, number, number, number][] = [
    [0.0, 2.25, -127.4, 1.75],
    [-3.4, 2.15, -126.8, 1.35],
    [3.6, 2.15, -126.8, 1.35],
    [-8.2, 2.20, -126.6, 1.45],
    [8.4, 2.20, -126.4, 1.45],
    [-15.2, 2.10, -124.8, 1.15],
    [15.0, 2.10, -125.2, 1.15],
    [-1.0, 9.85, -139.6, 1.65],
    [6.0, 9.80, -139.2, 1.25],
    [-8.2, 9.75, -139.0, 1.20],
  ];
  mistSites.forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.55, sc * 0.46, sc * 1.22);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = idx * 1.37 + 0.4;
    waterGroup.add(m);
    mistClouds.push(m);
  });

  group.add(waterGroup);

  // =========================================================================
  // 4. LAYERED WATERFALL CLIFFS, MOSSY BOULDERS & SUBMERGED RIVERBED ROCKS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'WaterfallValleyCliffsAndBoulders';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.9, 2);
  const addCliffRock = (
    rx: number,
    ry: number,
    rz: number,
    sc: number,
    seed: number,
    addCol = false
  ) => {
    const cluster = createSculptedCliffCluster(sc * 1.15, sc * 1.62, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
    cap.scale.set(sc * 0.62, sc * 0.20, sc * 0.56);
    cap.position.set(rx, ry + sc * 0.72, rz);
    rocksGroup.add(cap);

    if (addCol) {
      circleColliders.push({ id: `col_wf_rock_${seed}`, x: rx, z: rz, radius: sc * 0.82 });
    }
  };

  // Dramatic Lower Tier Cliff Pillars dividing the roaring cascades (Reference 4C)
  const lowerCliffFormations: [number, number, number, number][] = [
    [-4.2, 2.2, -131.2, 3.8],
    [4.4, 2.2, -131.0, 3.9],
    [-12.6, 2.5, -129.4, 4.4],
    [12.8, 2.5, -129.6, 4.3],
    [-21.2, 2.8, -127.0, 4.6],
    [21.4, 2.8, -128.0, 4.5],
    // Upper Tier Cliff Buttresses
    [-5.2, 9.6, -143.2, 4.2],
    [2.6, 9.6, -143.0, 4.0],
    [-13.2, 9.8, -141.8, 4.8],
    [11.8, 9.8, -141.6, 4.8],
    // High Back Mountain Crags framing Upper Water Source Pool
    [-17.5, 16.0, -152.5, 5.8],
    [17.8, 16.0, -152.0, 5.6],
    [-8.5, 17.5, -161.0, 6.2],
    [8.2, 17.5, -161.2, 6.4],
    [0.0, 18.2, -163.5, 6.8],
  ];
  lowerCliffFormations.forEach(([rx, ry, rz, sc], i) =>
    addCliffRock(rx, ry, rz, sc, 1100 + i * 13, false)
  );

  // Riverbank & Poolside Boulders + Submerged Underwater Pebbles/Rocks (Reference 4B & 4C)
  const poolAndBankRocks: [number, number, number, number, boolean][] = [
    // Submerged & semi-emergent turquoise pool boulders
    [-4.8, 0.95, -121.2, 1.65, false],
    [3.8, 0.88, -122.4, 1.85, false],
    [-1.2, 0.72, -118.4, 1.35, false],
    [7.2, 1.05, -119.0, 1.55, false],
    [-9.2, 1.10, -120.2, 1.60, false],
    // East stream boulders under & around Small Bridge
    [15.8, 1.12, -117.2, 1.55, false],
    [19.2, 1.05, -112.4, 1.45, false],
    [16.8, 1.00, -110.5, 1.35, false],
    // Upper Source Pool rocks
    [-3.8, 15.6, -151.2, 2.2, false],
    [4.4, 15.6, -150.4, 2.4, false],
    [0.5, 15.5, -154.5, 2.0, false],
    // Grounded bank boulders framing trails (with colliders where near paths)
    [-13.8, 3.1, -111.0, 1.45, true],
    [-6.2, 2.8, -104.8, 1.35, true],
    [14.8, 3.0, -118.2, 1.65, true],
    [25.6, 3.4, -114.2, 1.85, true],
    [-24.2, 5.2, -116.5, 2.4, true],
    [26.2, 5.6, -121.5, 2.5, true],
  ];
  poolAndBankRocks.forEach(([rx, ry, rz, sc, col], i) =>
    addCliffRock(rx, ry, rz, sc, 1400 + i * 7, col)
  );

  group.add(rocksGroup);

  // =========================================================================
  // 5. DENSE INSTANCED TROPICAL FOREST, PALMS, FLOWERING TREES & FERNS (Ref 4D & 4E)
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'WaterfallValleyTropicalForest';

  // 5A. Instanced Broad-Canopy Tropical Forest Trees & Red-Flowering Jungle Trees
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.8, 7);
  trunkGeo.translate(0, 2.4, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(2.35, 2);
  const cPos = canopyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cy = cPos.getY(i);
    const cz = cPos.getZ(i);
    const bump = 1.0 + Math.sin(cx * 2.1 + cy * 1.9) * 0.14 + Math.cos(cz * 2.3 - cx * 1.6) * 0.12;
    cPos.setXYZ(i, cx * bump * 1.15, cy * bump * 0.72, cz * bump * 1.15);
  }
  canopyGeo.computeVertexNormals();

  const forestTreeSites: [number, number, number, boolean][] = [
    // West Jungle Slope (clear of Main Viewing Platform sightline!)
    [-26.5, -106.5, 1.15, false], [-30.0, -113.5, 1.25, true], [-28.5, -122.0, 1.30, false],
    [-31.5, -130.5, 1.35, false], [-28.0, -138.5, 1.28, true], [-24.5, -147.0, 1.35, false],
    [-21.0, -155.0, 1.40, false], [-13.5, -162.0, 1.38, false], [-22.5, -100.5, 1.12, false],
    [-18.5, -96.5, 1.10, true],
    // East Jungle Slope (dense tropical canopy framing Secondary Viewing Deck!)
    [27.2, -105.0, 1.18, false], [30.5, -118.5, 1.28, false], [29.8, -120.0, 1.32, true],
    [31.0, -128.5, 1.36, false], [27.5, -136.5, 1.30, false], [24.0, -145.5, 1.35, true],
    [20.5, -154.5, 1.40, false], [13.2, -162.5, 1.38, false], [22.0, -98.5, 1.14, false],
    [17.5, -95.5, 1.12, false],
    // Upper Ridge Framing behind Upper Source Pool
    [-5.5, -164.5, 1.45, false], [4.5, -165.0, 1.42, true], [0.0, -167.0, 1.48, false],
  ];

  const treeTrunkInst = new THREE.InstancedMesh(trunkGeo, mats.palmBarkMat, forestTreeSites.length);
  const treeCanopyInst = new THREE.InstancedMesh(canopyGeo, mats.tropicalBushMat, forestTreeSites.length);
  const dummy = new THREE.Object3D();
  const cGreen1 = new THREE.Color(0x2c6e26);
  const cGreen2 = new THREE.Color(0x3f882e);
  const cFlameRed = new THREE.Color(0xd94426); // Red-flowering tropical flame tree (Ref 4D!)

  forestTreeSites.forEach(([tx, tz, sc, isFlowering], idx) => {
    const ty = sampleTerrainY(tx, tz) - 0.35;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, idx * 1.73, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    treeTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, ty + 4.9 * sc, tz);
    dummy.scale.set(sc * 1.05, sc * 0.95, sc * 1.05);
    dummy.updateMatrix();
    treeCanopyInst.setMatrixAt(idx, dummy.matrix);
    treeCanopyInst.setColorAt(idx, isFlowering ? cFlameRed : idx % 2 === 0 ? cGreen1 : cGreen2);
  });
  treeTrunkInst.instanceMatrix.needsUpdate = true;
  treeCanopyInst.instanceMatrix.needsUpdate = true;
  if (treeCanopyInst.instanceColor) treeCanopyInst.instanceColor.needsUpdate = true;
  treeCanopyInst.castShadow = true;
  treeCanopyInst.receiveShadow = true;
  vegGroup.add(treeTrunkInst, treeCanopyInst);

  // 5B. Tall Tropical Coconut Palms perched on cliff ledges, riverbanks & gazebo border
  const frondGeo = new THREE.PlaneGeometry(2.1, 4.2, 4, 7);
  frondGeo.translate(0, 2.1, 0);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const t = fy / 4.2;
    fPos.setXYZ(i, fx, fy * 0.92, Math.pow(t, 1.85) * 1.6 + Math.abs(fx) * 0.15);
  }
  frondGeo.computeVertexNormals();

  const palmTrunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 2.2, 0),
    new THREE.Vector3(0.62, 4.4, 0),
    new THREE.Vector3(0.95, 6.2, 0),
  ]);
  const palmTrunkGeo = new THREE.TubeGeometry(palmTrunkCurve, 10, 0.20, 8, false);
  const palmTip = new THREE.Vector3(0.95, 6.2, 0);

  const valleyPalms: [number, number, number][] = [
    [-19.5, -108.5, 1.14], [-14.2, -101.2, 1.18], [-7.5, -98.5, 1.12],
    [13.5, -102.5, 1.16], [19.8, -104.0, 1.14], [25.5, -109.5, 1.20],
    [-14.6, -129.8, 1.26], [14.8, -129.5, 1.24], [-24.0, -125.0, 1.22],
    [25.2, -124.2, 1.22], [-15.8, -144.2, 1.28], [15.4, -143.8, 1.28],
    [-10.2, -156.5, 1.32], [10.4, -156.2, 1.30], [0.0, -159.5, 1.34],
    [-25.5, -136.5, 1.24], [24.8, -135.5, 1.24],
  ];

  for (let i = 0; i < valleyPalms.length; i++) {
    const [px, pz, sc] = valleyPalms[i];
    const py = sampleTerrainY(px, pz) - 0.18;
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    palm.rotation.y = (i * 2.15) % (Math.PI * 2);
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(palmTrunkGeo, mats.palmBarkMat);
    trunk.castShadow = i < 10;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.copy(palmTip);
    for (let f = 0; f < 9; f++) {
      const isUpper = f >= 5;
      const tierCount = isUpper ? 4 : 5;
      const fa = ((f % tierCount) / tierCount) * Math.PI * 2 + (isUpper ? 0.55 : 0);
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = fa;
      frond.rotation.x = isUpper ? 0.52 : 0.96;
      frond.scale.setScalar(isUpper ? 0.84 : 1.05);
      crown.add(frond);
    }
    palm.add(crown);
    vegGroup.add(palm);
  }

  // 5C. Instanced Lush Ferns, Broad-Leaf Tropical Shrubs & Colorful Wildflowers (Ref 4E)
  const shrubGeo = new THREE.IcosahedronGeometry(0.75, 1);
  const shrubSites: [number, number, number][] = [
    [-12.8, -104.2, 1.4], [-18.2, -104.5, 1.6], [-18.5, -110.2, 1.5],
    [-6.2, -100.8, 1.4], [-3.2, -103.5, 1.3], [11.2, -96.5, 1.5],
    [15.6, -101.2, 1.6], [23.8, -107.2, 1.7], [25.2, -117.5, 1.8],
    [-16.8, -116.8, 1.6], [-23.8, -120.2, 1.8], [-25.4, -129.0, 1.9],
    [25.6, -126.5, 1.8], [23.4, -133.5, 1.7], [-14.2, -134.5, 1.8],
    [13.8, -134.8, 1.8], [-9.2, -146.5, 1.7], [9.5, -146.2, 1.7],
    [-21.2, -143.5, 1.8], [19.8, -142.8, 1.8],
  ];

  const shrubInst = new THREE.InstancedMesh(shrubGeo, mats.tropicalBushLimeMat, shrubSites.length);
  const leafCardGeo = new THREE.PlaneGeometry(1.45, 1.35);
  const flowerCardGeo = new THREE.PlaneGeometry(0.92, 0.92);

  shrubSites.forEach(([bx, bz, r], idx) => {
    const by = sampleTerrainY(bx, bz);
    dummy.position.set(bx, by + r * 0.34, bz);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(r * 1.18, r * 0.68, r * 1.12);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx, dummy.matrix);

    // Broadleaf fern cards & vibrant tropical blossoms
    for (let c = 0; c < 2; c++) {
      const card = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      card.scale.setScalar(r * 0.70);
      card.position.set(bx, by + r * 0.58, bz);
      card.rotation.y = c * 1.57 + idx * 0.5;
      vegGroup.add(card);
    }
    const fMat = mats.flowerCardMats[idx % mats.flowerCardMats.length];
    const fl = new THREE.Mesh(flowerCardGeo, fMat);
    fl.scale.setScalar(r * 0.54);
    fl.position.set(bx + 0.35, by + r * 0.72, bz - 0.25);
    fl.rotation.y = idx * 0.7;
    vegGroup.add(fl);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  vegGroup.add(shrubInst);

  group.add(vegGroup);

  return {
    group,
    valleyWaterfallMat,
    valleyWaterMat,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
  };
}
