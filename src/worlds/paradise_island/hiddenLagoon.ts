import * as THREE from 'three';
import { createWaterfallShader } from '../../scenes/exploreShaders';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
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
  buildLagoonBench,
  buildLagoonDirectionSign,
  buildLagoonEntranceGate,
  buildLagoonInfoBoard,
  buildLagoonRestingGazebo,
  buildLagoonViewingPlatform,
  buildLagoonWoodenBridge,
  buildStoneViewingTerrace,
  createLagoonLantern,
  createRopePost,
  createRopeSpan,
  sampleLagoonBridgeY,
  type LagoonBridgeSpec,
  type LagoonStructureContext,
} from './hiddenLagoonStructures';

/**
 * HIDDEN LAGOON — Geographical Anchor & Elevation Constants
 * Positioned on the Eastern Cove of Paradise Island (X in [+80 .. +154], Z in [-56 .. -23]),
 * nestled naturally between Beachside Restaurant (South) and Horse Riding Trail (North),
 * opening eastward through a dramatic limestone sea arch to the turquoise ocean.
 * Matches Reference 1 (Master Aerial Map) & Reference 2 (Close-up Aerial Map).
 */
export const HL_CENTER_X = 114.0;
export const HL_CENTER_Z = -39.5;
export const HL_WATER_Y = 0.14;

/** Default player spawn when entering Hidden Lagoon from the Paradise Island World Map. */
export const HIDDEN_LAGOON_SPAWN = {
  x: 82.8,
  z: -35.0,
  rotY: Math.PI * 0.46, // Facing East-Southeast through the Timber Entrance Gate toward the twin waterfalls & turquoise lagoon!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface LagoonPathDef {
  id: string;
  halfWidth: number;
  style: 'soil' | 'stone' | 'stone_steps' | 'wood_stairs';
  points: [number, number, number][];
  samples: SplineSample[];
  hasRopeRailings?: boolean;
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

function defineLagoonPath(
  id: string,
  halfWidth: number,
  style: 'soil' | 'stone' | 'stone_steps' | 'wood_stairs',
  points: [number, number, number][],
  opts?: { steps?: number; hasRopeRailings?: boolean }
): LagoonPathDef {
  return {
    id,
    halfWidth,
    style,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 32),
    hasRopeRailings: opts?.hasRopeRailings ?? false,
  };
}

/**
 * Eastern Wooden Boardwalk Bridge spanning the turquoise lagoon mouth (Reference 2 & 3).
 */
export const HL_EAST_BOARDWALK_BRIDGE: LagoonBridgeSpec = {
  name: 'HiddenLagoon_EastBoardwalkBridge',
  startX: 128.5,
  startZ: -32.0,
  endX: 129.8,
  endZ: -46.2,
  startY: 2.28,
  endY: 2.35,
  archH: 0.48,
  halfW: 1.38,
  segments: 16,
  pilingBottomY: -1.6,
  lanternIndices: [4, 12],
};

/**
 * South-West Wooden Bridge spanning the rocky forest runoff channel (Reference 2 & 3).
 */
export const HL_SW_WOODEN_BRIDGE: LagoonBridgeSpec = {
  name: 'HiddenLagoon_SouthWestBridge',
  startX: 95.2,
  startZ: -28.8,
  endX: 104.2,
  endZ: -26.8,
  startY: 2.65,
  endY: 2.48,
  archH: 0.36,
  halfW: 1.32,
  segments: 12,
  pilingBottomY: 0.2,
  lanternIndices: [6],
};

/**
 * T-Shaped Ocean Viewing Pier extending east from the SE Bridge Junction over the crystal channel (Reference 2).
 */
export const HL_PIER_STEM = {
  startX: 128.5,
  endX: 141.2,
  z: -32.0,
  halfW: 1.32,
  y: 2.12,
};
export const HL_PIER_HEAD = {
  minX: 140.2,
  maxX: 144.4,
  minZ: -35.6,
  maxZ: -28.4,
  y: 2.12,
};

/**
 * Cantilevered Northwest Lagoon Viewing Platform overlooking the waterfalls & sea arch.
 */
export const HL_VIEWING_PLATFORM = {
  x: 97.6,
  y: 4.55,
  z: -48.6,
  width: 4.2,
  depth: 3.4,
  rotY: 0.62,
};

/**
 * Stepping-stone crossing along the shallow Southwest Sandy Cove edge (Reference 3).
 */
export const HL_STEPPING_STONES: { x: number; z: number; r: number }[] = [
  { x: 105.0, z: -32.5, r: 0.85 },
  { x: 103.5, z: -33.6, r: 0.82 },
  { x: 102.2, z: -34.9, r: 0.85 },
  { x: 101.4, z: -36.4, r: 0.88 },
];

/**
 * Complete continuous walking-path network connecting Hidden Lagoon seamlessly
 * to Beachside Restaurant (South), Horse Riding Trail (North), the full Lagoon Rim Loop,
 * both wooden bridges, the Ocean Viewing Pier, Resting Gazebo, Viewing Terrace, and Sandy Cove!
 */
export const HL_PATHS: LagoonPathDef[] = [
  // 1. South Coastal Forest Connector from Beachside Restaurant Forecourt -> Hidden Lagoon Entrance Gate -> Entrance Platform
  defineLagoonPath(
    'hl_south_restaurant_connector',
    1.62,
    'stone',
    [
      [65.6, 3.20, -15.6], // Seamless join with Beachside Restaurant open Entrance Forecourt Plaza!
      [70.2, 3.32, -21.8],
      [76.2, 3.48, -28.2],
      [81.8, 3.62, -34.2],
      [86.8, 3.65, -35.8], // Passes straight through the Timber Entrance Gate!
      [91.0, 3.80, -36.6], // Entrance Platform & Info Board Junction
    ],
    { steps: 44 }
  ),
  // 2. North Rim Trail (Entrance Platform -> Waterfall Ridge -> Lagoon Viewing Platform -> Sea Cave Ridge -> North Junction)
  defineLagoonPath(
    'hl_north_rim_west',
    1.48,
    'soil',
    [
      [91.0, 3.80, -36.6],
      [91.5, 4.45, -40.8],
      [92.8, 4.95, -45.2],
      [96.2, 4.55, -49.2], // Joins Lagoon Viewing Platform!
      [103.5, 4.45, -52.2],
      [113.5, 4.28, -53.2], // North Rim Junction above the Sea Cave
    ],
    { steps: 42, hasRopeRailings: true }
  ),
  // 3. North-East Rim Descent via Wooden Access Stairs (North Rim Junction -> NE Bridge Landing)
  defineLagoonPath(
    'hl_ne_wooden_stairs',
    1.42,
    'wood_stairs',
    [
      [113.5, 4.28, -53.2],
      [121.0, 3.92, -51.6],
      [126.2, 3.18, -49.4],
      [129.8, 2.35, -46.2], // Flush into North End of Eastern Boardwalk Bridge!
    ],
    { steps: 32, hasRopeRailings: true }
  ),
  // 4. North Forest Connector linking Hidden Lagoon North Rim seamlessly to Horse Riding Trail South Coastal Loop!
  defineLagoonPath(
    'hl_north_horse_connector',
    1.58,
    'soil',
    [
      [113.5, 4.28, -53.2],
      [115.8, 4.28, -59.2],
      [118.5, 4.30, -65.4], // Seamless join with Horse Riding Trail South Coastal Loop!
    ],
    { steps: 24 }
  ),
  // 5. South-West Stone Steps (Entrance Platform -> SW Wooden Bridge West Abutment)
  defineLagoonPath(
    'hl_sw_stone_steps',
    1.45,
    'stone_steps',
    [
      [91.0, 3.80, -36.6],
      [91.4, 3.30, -32.6],
      [95.2, 2.65, -28.8], // Flush into West End of SW Wooden Bridge!
    ],
    { steps: 24, hasRopeRailings: true }
  ),
  // 6. South Rim Scenic Trail (SW Wooden Bridge East -> Resting Gazebo -> Stone Terrace -> SE Bridge & Pier Junction)
  defineLagoonPath(
    'hl_south_rim_trail',
    1.52,
    'soil',
    [
      [104.2, 2.48, -26.8], // Flush from East End of SW Wooden Bridge!
      [111.5, 2.55, -26.2], // Passes Thatched Resting Gazebo!
      [119.5, 2.48, -27.6], // Passes Stone Viewing Terrace!
      [125.2, 2.38, -29.8],
      [128.5, 2.28, -32.0], // SE Bridge & Ocean Pier Junction!
    ],
    { steps: 36 }
  ),
  // 7. Southwest Sandy Cove Access Steps (branches from South Rim down onto the Golden Sand Beach!)
  defineLagoonPath(
    'hl_cove_access_steps',
    1.38,
    'stone_steps',
    [
      [106.2, 2.48, -27.2],
      [107.6, 1.55, -29.2],
      [109.0, 0.58, -31.2], // Lands smoothly on the Southwest Sandy Cove!
    ],
    { steps: 18 }
  ),
];

function sampleNearestHLPath(x: number, z: number): {
  dist: number;
  y: number;
  onPath: boolean;
  style: LagoonPathDef['style'];
} {
  let bestD = Infinity;
  let bestY = 2.5;
  let onPath = false;
  let bestStyle: LagoonPathDef['style'] = 'soil';

  for (let p = 0; p < HL_PATHS.length; p++) {
    const path = HL_PATHS[p];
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
        bestStyle = path.style;
        if (d <= 0) onPath = true;
      }
    }
  }
  return { dist: bestD, y: bestY, onPath, style: bestStyle };
}

/**
 * Evaluates whether (x, z) is on any walkable surface of Hidden Lagoon
 * and returns the exact ground/bridge/pier/sand elevation Y, or null if outside.
 */
export function sampleHiddenLagoonWalkableY(x: number, z: number): number | null {
  if (x < 64.5 || x > 148.0 || z < -66.5 || z > -14.5) return null;

  // 1. Eastern Wooden Boardwalk Bridge
  const eastBridgeY = sampleLagoonBridgeY(HL_EAST_BOARDWALK_BRIDGE, x, z);
  if (eastBridgeY !== null) return eastBridgeY;

  // 2. South-West Wooden Bridge
  const swBridgeY = sampleLagoonBridgeY(HL_SW_WOODEN_BRIDGE, x, z);
  if (swBridgeY !== null) return swBridgeY;

  // 3. T-Shaped Ocean Viewing Pier (Stem + T-Head Deck)
  if (
    x >= HL_PIER_STEM.startX - 0.5 &&
    x <= HL_PIER_STEM.endX + 0.5 &&
    Math.abs(z - HL_PIER_STEM.z) <= HL_PIER_STEM.halfW - 0.12
  ) {
    return HL_PIER_STEM.y;
  }
  if (
    x >= HL_PIER_HEAD.minX &&
    x <= HL_PIER_HEAD.maxX &&
    z >= HL_PIER_HEAD.minZ &&
    z <= HL_PIER_HEAD.maxZ
  ) {
    return HL_PIER_HEAD.y;
  }

  // 4. Cantilevered Northwest Lagoon Viewing Platform (rotated box check)
  {
    const dx = x - HL_VIEWING_PLATFORM.x;
    const dz = z - HL_VIEWING_PLATFORM.z;
    const cos = Math.cos(-HL_VIEWING_PLATFORM.rotY);
    const sin = Math.sin(-HL_VIEWING_PLATFORM.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (
      Math.abs(lx) <= HL_VIEWING_PLATFORM.width * 0.5 - 0.15 &&
      Math.abs(lz) <= HL_VIEWING_PLATFORM.depth * 0.5 - 0.15
    ) {
      return HL_VIEWING_PLATFORM.y;
    }
  }

  // 5. Entrance Platform Deck (91.0, 3.80, -36.6)
  if (Math.hypot(x - 91.0, z + 36.6) <= 2.65) {
    return 3.80;
  }

  // 6. Thatched Resting Gazebo Deck (111.5, 2.55, -24.2)
  if (Math.hypot(x - 111.5, z + 24.4) <= 2.55) {
    return 2.55;
  }

  // 7. Circular Stone Viewing Terrace (120.5, 2.52, -28.6)
  if (Math.hypot(x - 120.5, z + 28.6) <= 2.55) {
    return 2.52;
  }

  // 8. SE & NE Bridge Landing Plazas
  if (Math.hypot(x - 128.5, z + 32.0) <= 2.35) return 2.28;
  if (Math.hypot(x - 129.8, z + 46.2) <= 2.25) return 2.35;

  // 9. Stepping Stones along the shallow SW cove edge
  for (const st of HL_STEPPING_STONES) {
    if (Math.hypot(x - st.x, z - st.z) <= st.r) {
      return 0.34;
    }
  }

  // 10. All Connected Lagoon Rim Trails, Stairs & Inter-Destination Connectors
  const pg = sampleNearestHLPath(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  // 11. Southwest Sandy Cove Beach (walkable shoreline right down to the turquoise water!)
  const dCove = Math.hypot((x - 109.5) / 5.4, (z + 31.8) / 2.9);
  if (dCove <= 1.0) {
    return THREE.MathUtils.lerp(0.62, 0.28, dCove);
  }

  return null;
}

/**
 * Returns surface material type at (x, z) for surface-aware footsteps!
 */
export function sampleHiddenLagoonSurface(
  x: number,
  z: number
): 'wood' | 'stone' | 'sand' | 'grass' | null {
  if (x < 65.5 || x > 148.0 || z < -66.5 || z > -16.8) return null;

  if (sampleLagoonBridgeY(HL_EAST_BOARDWALK_BRIDGE, x, z) !== null) return 'wood';
  if (sampleLagoonBridgeY(HL_SW_WOODEN_BRIDGE, x, z) !== null) return 'wood';
  if (
    (x >= HL_PIER_STEM.startX - 0.5 &&
      x <= HL_PIER_STEM.endX + 0.5 &&
      Math.abs(z - HL_PIER_STEM.z) <= HL_PIER_STEM.halfW) ||
    (x >= HL_PIER_HEAD.minX &&
      x <= HL_PIER_HEAD.maxX &&
      z >= HL_PIER_HEAD.minZ &&
      z <= HL_PIER_HEAD.maxZ)
  ) {
    return 'wood';
  }
  if (Math.hypot(x - 111.5, z + 24.4) <= 2.6) return 'wood';
  if (Math.hypot(x - 97.6, z + 48.6) <= 2.6) return 'wood';
  if (Math.hypot((x - 109.5) / 5.4, (z + 31.8) / 2.9) <= 1.0) return 'sand';

  const pg = sampleNearestHLPath(x, z);
  if (pg.onPath) {
    if (pg.style === 'wood_stairs') return 'wood';
    if (pg.style === 'stone' || pg.style === 'stone_steps') return 'stone';
    return 'grass';
  }
  return null;
}

/**
 * Display zone name for the HUD when Sishna is exploring Hidden Lagoon.
 */
export function getHiddenLagoonZoneName(x: number, z: number): string | null {
  if (x < 74.0 || x > 152.0 || z < -61.5 || z > -22.0) return null;

  if (sampleLagoonBridgeY(HL_EAST_BOARDWALK_BRIDGE, x, z) !== null) {
    return 'Lagoon Mouth Boardwalk Bridge';
  }
  if (sampleLagoonBridgeY(HL_SW_WOODEN_BRIDGE, x, z) !== null) {
    return 'Southwest Forest Footbridge';
  }
  if (x >= 131.0 && Math.abs(z + 32.0) <= 5.0) {
    return 'Ocean Viewing Pier & Deck';
  }
  if (Math.hypot(x - HL_VIEWING_PLATFORM.x, z - HL_VIEWING_PLATFORM.z) <= 3.6) {
    return 'Waterfall & Lagoon Viewing Platform';
  }
  if (Math.hypot(x - 111.5, z + 24.4) <= 3.6) {
    return 'Lagoon Resting Gazebo';
  }
  if (Math.hypot(x - 120.5, z + 28.6) <= 3.4) {
    return 'Stone Viewing Terrace';
  }
  if (Math.hypot((x - 109.5) / 6.0, (z + 31.8) / 3.6) <= 1.0) {
    return 'Hidden Lagoon Sandy Cove';
  }
  if (Math.hypot(x - 86.8, z + 35.8) <= 5.5) {
    return 'Hidden Lagoon Timber Entrance Gate';
  }
  if (z < -47.0 && x >= 100.0 && x <= 125.0) {
    return 'Sea Cave Overlook Ridge Trail';
  }
  if (x < 96.0 && z < -36.0) {
    return 'Twin Waterfalls Rim Trail';
  }
  return 'Hidden Lagoon Sanctuary Trail';
}

/**
 * Sculpted Hidden Lagoon terrain contribution seamlessly blended into the continuous
 * Paradise Island terrain mesh:
 * - Deep sheltered turquoise lagoon basin (Y down to -2.1m) opening east to the ocean
 * - Raised mossy limestone rim enclosing the lagoon on North, West & South
 * - Golden-white sandy cove shelves at the Southwest Beach & North Sea Cave Grotto
 * - Smooth grading underneath all walking trails and destination connectors!
 */
export function blendHiddenLagoonTerrainY(x: number, z: number, baseY: number): number {
  if (x < 65.0 || x > 164.0 || z < -67.0 || z > -16.5) return baseY;

  let y = baseY;

  // 1. Surrounding Sheltered Coastal Rim Enclosure (raises land cleanly around the lagoon)
  const dOuter = Math.hypot((x - 111.5) / 29.0, (z + 39.5) / 17.5);
  if (dOuter < 1.25) {
    const mask = 1.0 - THREE.MathUtils.smoothstep(dOuter, 0.72, 1.25);
    // Keep eastern ocean opening low while raising W, N, and S enclosing cliffs
    const eastOpening = THREE.MathUtils.smoothstep(x, 126.5, 136.0) * (1.0 - THREE.MathUtils.smoothstep(Math.abs(z + 39.5), 4.5, 11.5));
    const westCliffBoost = THREE.MathUtils.clamp((102.0 - x) / 14.0, 0, 1) * 2.6;
    const northRidgeBoost = THREE.MathUtils.clamp((-44.0 - z) / 12.0, 0, 1) * 1.9;
    const noise = Math.sin(x * 0.21 + z * 0.17) * 0.35 + Math.cos(x * 0.14 - z * 0.24) * 0.28;
    const rimH = 2.65 + westCliffBoost + northRidgeBoost + noise;
    const targetRim = THREE.MathUtils.lerp(rimH, -1.65, eastOpening);
    y = THREE.MathUtils.lerp(y, Math.max(y, targetRim), mask * 0.92);
  }

  // 2. Carve the Sheltered Oval/Crescent Lagoon Basin (center at 114, -39.5)
  const dBasin = Math.hypot((x - HL_CENTER_X) / 15.2, (z - HL_CENTER_Z) / 10.2);
  if (dBasin < 1.18) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dBasin, 0.58, 1.18);
    // Deeper emerald-teal center (-2.15m), crystal shallows (-0.45m) near edges
    const depth = THREE.MathUtils.lerp(-2.15, -0.35, THREE.MathUtils.smoothstep(dBasin, 0.18, 0.96));
    y = THREE.MathUtils.lerp(y, depth, carve);
  }

  // 3. Carve Eastern Ocean Channel under the Boardwalk Bridge & through the Sea Arch
  if (x >= 122.0 && x <= 152.0 && Math.abs(z + 40.0) <= 9.5) {
    const chanMask =
      THREE.MathUtils.smoothstep(x, 122.0, 127.0) *
      (1.0 - THREE.MathUtils.smoothstep(Math.abs(z + 40.0), 3.6, 9.5));
    y = THREE.MathUtils.lerp(y, -1.75, chanMask);
  }

  // 4. Southwest Sandy Cove Beach Shelf (walkable golden sand sloping into clear shallows!)
  const dSwCove = Math.hypot((x - 109.5) / 6.2, (z + 31.8) / 3.5);
  if (dSwCove < 1.15) {
    const t = 1.0 - THREE.MathUtils.smoothstep(dSwCove, 0.45, 1.15);
    const sandH = THREE.MathUtils.lerp(0.62, -0.32, THREE.MathUtils.clamp(dSwCove / 1.1, 0, 1));
    y = THREE.MathUtils.lerp(y, sandH, t);
  }

  // 5. North Sea Cave Grotto Sandy Beach Shelf (visible inside the cavern arch!)
  const dGrotto = Math.hypot((x - 113.5) / 6.4, (z + 47.4) / 3.0);
  if (dGrotto < 1.1) {
    const t = 1.0 - THREE.MathUtils.smoothstep(dGrotto, 0.5, 1.1);
    const sandH = THREE.MathUtils.lerp(0.42, -0.25, THREE.MathUtils.clamp(dGrotto / 1.05, 0, 1));
    y = THREE.MathUtils.lerp(y, sandH, t);
  }

  // 6. Grade cleanly underneath all Hidden Lagoon walking paths (without clobbering bridges)
  const pg = sampleNearestHLPath(x, z);
  if (pg.dist < 2.2) {
    const pBlend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.15, 2.2);
    y = THREE.MathUtils.lerp(y, pg.y - 0.12, pBlend);
  }

  return y;
}

/**
 * Rich tropical vertex coloring for Hidden Lagoon (Reference 4):
 * bright turquoise sandy seabed -> wet shoreline sand -> golden cove sand ->
 * mossy weathered limestone -> lush emerald rainforest floor!
 */
export function sampleHiddenLagoonTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x < 75.0 || x > 158.0 || z < -58.0 || z > -22.5) return false;

  const cDeepFloor = new THREE.Color(0x1e8f96);
  const cShallowSand = new THREE.Color(0x6bdad0);
  const cWetSand = new THREE.Color(0xcab082);
  const cDrySand = new THREE.Color(0xeddab8);
  const cLimestone = new THREE.Color(0x888479);
  const cMossGrass = new THREE.Color(0x31742c);
  const cDeepJungle = new THREE.Color(0x1f4d20);

  if (y < -0.18) {
    const t = THREE.MathUtils.clamp((y + 2.0) / 1.82, 0, 1);
    out.copy(cDeepFloor).lerp(cShallowSand, t);
    return true;
  }

  const dSwCove = Math.hypot((x - 109.5) / 6.4, (z + 31.8) / 3.8);
  const dGrotto = Math.hypot((x - 113.5) / 6.8, (z + 47.4) / 3.2);
  if ((dSwCove < 1.12 || dGrotto < 1.12) && y < 1.05) {
    if (y < 0.36) {
      out.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.18) / 0.54, 0, 1));
    } else {
      out.copy(cDrySand);
    }
    return true;
  }

  // Steep basin cliff walls show weathered limestone, upper rim shows lush mossy jungle
  const dBasin = Math.hypot((x - HL_CENTER_X) / 16.8, (z - HL_CENTER_Z) / 11.4);
  if (dBasin < 1.24 && y < 3.6) {
    const mossMix = Math.sin(x * 0.45 + z * 0.38) * 0.5 + 0.5;
    out.copy(cLimestone).lerp(cMossGrass, mossMix * 0.45);
  } else {
    const n = Math.sin(x * 0.28 + z * 0.22) * 0.5 + 0.5;
    out.copy(cMossGrass).lerp(cDeepJungle, n * 0.52);
  }
  return true;
}

/**
 * Custom GLSL shader for Hidden Lagoon's signature crystal-clear multi-depth water:
 * - Transparent turquoise shallows revealing sandy floor & submerged boulders
 * - Rich emerald-green intermediate depths
 * - Deep blue-green center
 * - Animated dual-layer sunlight caustics
 * - Natural surface ripples, Fresnel sky reflection, sun specular sparkle & waterfall splash foam!
 */
function createLagoonWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x52eee0) },
      uMidColor: { value: new THREE.Color(0x13b4a4) },
      uDeepColor: { value: new THREE.Color(0x095c78) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.65 + uTime * 1.45) * 0.032;
        float w2 = cos(pos.y * 0.78 - uTime * 1.15) * 0.026;
        pos.z += w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float causticPattern(vec2 p, float t) {
        float c1 = sin(p.x * 1.9 + t * 1.1) * cos(p.y * 1.7 - t * 0.9);
        float c2 = sin((p.x + p.y) * 1.45 - t * 1.35) * cos((p.x - p.y) * 1.65 + t * 0.85);
        float v = abs(c1 + c2);
        return pow(clamp(1.0 - v * 0.72, 0.0, 1.0), 3.0);
      }

      void main() {
        // Oval lagoon coordinates centered at (114.0, -39.5)
        vec2 rel = vec2((vWorldPos.x - 114.0) / 15.8, (vWorldPos.z + 39.5) / 10.6);
        float ovalDist = length(rel);

        // Eastern channel extension out through the Sea Arch (X: 124 .. 144, Z: -46 .. -33)
        float inChannel = smoothstep(123.0, 128.0, vWorldPos.x)
                        * (1.0 - smoothstep(140.0, 146.5, vWorldPos.x))
                        * (1.0 - smoothstep(5.5, 9.2, abs(vWorldPos.z + 39.5)));

        float basinMask = 1.0 - smoothstep(0.88, 1.14, ovalDist);
        float waterMask = clamp(max(basinMask, inChannel), 0.0, 1.0);
        if (waterMask < 0.02) discard;

        // Depth factor: 0 near shoreline shallows, 1 in deep center
        float depth = clamp(1.0 - smoothstep(0.18, 0.96, ovalDist), 0.0, 1.0);
        depth = max(depth, inChannel * 0.55);

        vec3 baseCol = mix(uShallowColor, uMidColor, smoothstep(0.05, 0.52, depth));
        baseCol = mix(baseCol, uDeepColor, smoothstep(0.48, 0.98, depth));

        // Dual-layer animated sunlight caustics brightest in crystal shallows
        float caust = causticPattern(vWorldPos.xz * 0.62, uTime);
        float caustBoost = mix(0.36, 0.14, depth);
        baseCol += vec3(0.48, 0.96, 0.92) * caust * caustBoost;

        // Surface normal perturbation for natural ripples & specular sunlight glint
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rx = cos(vWorldPos.x * 1.6 + uTime * 1.7) * 0.06 + sin(vWorldPos.z * 2.1 - uTime * 1.3) * 0.04;
        float rz = sin(vWorldPos.z * 1.8 + uTime * 1.5) * 0.06 - cos(vWorldPos.x * 1.9 + uTime * 1.1) * 0.04;
        vec3 N = normalize(vec3(rx, 1.0, rz));

        float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.2);
        vec3 skyTint = vec3(0.72, 0.93, 1.0);
        baseCol = mix(baseCol, skyTint, fresnel * 0.42);

        vec3 halfV = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(N, halfV), 0.0), 96.0);
        baseCol += vec3(1.0, 0.98, 0.88) * spec * 0.65;

        // Delicate shoreline foam + twin waterfall plunge foam rings!
        float shoreBand = smoothstep(0.76, 0.94, ovalDist) * (1.0 - smoothstep(0.96, 1.12, ovalDist));
        float waveLace = 0.5 + 0.5 * sin(vWorldPos.x * 2.5 + vWorldPos.z * 2.2 - uTime * 2.6);
        float foam = shoreBand * smoothstep(0.45, 0.92, waveLace) * 0.55;

        // Twin waterfall splash rings at (99.2, -42.4) & (99.8, -38.8)
        float wf1 = length(vWorldPos.xz - vec2(99.2, -42.4));
        float wf2 = length(vWorldPos.xz - vec2(99.8, -38.8));
        float ring1 = (1.0 - smoothstep(0.4, 2.7, wf1)) * (0.62 + 0.38 * sin(wf1 * 5.0 - uTime * 4.2));
        float ring2 = (1.0 - smoothstep(0.4, 2.4, wf2)) * (0.62 + 0.38 * sin(wf2 * 5.4 - uTime * 3.8));
        foam = clamp(foam + ring1 * 0.72 + ring2 * 0.68, 0.0, 1.0);

        vec3 finalCol = mix(baseCol, vec3(0.95, 0.99, 1.0), foam);
        // Transparent in shallows so sandy floor & submerged boulders shine through!
        float alpha = mix(0.48, 0.86, depth) * waterMask;
        alpha = clamp(alpha + foam * 0.32, 0.0, 0.95);

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

function buildLagoonPathRibbon(path: LagoonPathDef, mats: HarbourMaterialPalette): THREE.Group {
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
    uvs.push(0, arcLen * 0.32);
    uvs.push(hw * 0.62, arcLen * 0.32);

    if (i < n - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }

    const cIn = hw - 0.02;
    const cOut = hw + 0.24;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.06, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.45, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.06, s[i].z + nz * cIn,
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

  const surfaceMat =
    path.style === 'wood_stairs'
      ? mats.dockTimber
      : path.style === 'stone' || path.style === 'stone_steps'
        ? mats.plazaStone
        : mats.forestSoilPath;
  const ribbon = new THREE.Mesh(geo, surfaceMat);
  ribbon.receiveShadow = true;
  tagHarbourWalkable(ribbon);
  g.add(ribbon);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curb = new THREE.Mesh(
    curbGeo,
    path.style === 'wood_stairs' ? mats.darkTeak : mats.stonePillar
  );
  curb.receiveShadow = true;
  g.add(curb);

  // Natural stone steps or wooden stair treads
  if (path.style === 'stone_steps' || path.style === 'wood_stairs') {
    const treadGeo = new THREE.BoxGeometry(hw * 1.9, 0.12, 0.36);
    const treadMat = path.style === 'wood_stairs' ? mats.warmTimber : mats.stonePillar;
    for (let i = 1; i < n - 1; i++) {
      const pt = s[i];
      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(pt.x, pt.y + 0.03, pt.z);
      tread.rotation.y = Math.atan2(pt.tx, pt.tz);
      tread.receiveShadow = true;
      g.add(tread);
    }
  }

  // Rustic rope-lashed safety railing along cliffside rim segments
  if (path.hasRopeRailings) {
    const postPts: THREE.Vector3[] = [];
    for (let i = 2; i <= n - 3; i += 4) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      const px = pt.x + nx * (hw + 0.08);
      const pz = pt.z + nz * (hw + 0.08);
      const post = createRopePost(mats, 0.98, 0.068);
      post.position.set(px, pt.y, pz);
      g.add(post);
      postPts.push(new THREE.Vector3(px, pt.y + 0.84, pz));
    }
    for (let i = 0; i < postPts.length - 1; i++) {
      g.add(createRopeSpan(postPts[i], postPts[i + 1], 0.12, mats));
    }
  }

  return g;
}

/**
 * Builds the T-Shaped Ocean Viewing Pier extending east from the SE Bridge Junction (Reference 2 & 3).
 */
function buildOceanViewingPier(ctx: LagoonStructureContext): THREE.Group {
  const { mats, interactables } = ctx;
  const g = new THREE.Group();
  g.name = 'HiddenLagoon_OceanViewingPier';

  const py = HL_PIER_STEM.y;
  const stemLen = HL_PIER_STEM.endX - HL_PIER_STEM.startX;
  const stemW = HL_PIER_STEM.halfW * 2;
  const stemCX = (HL_PIER_STEM.startX + HL_PIER_STEM.endX) * 0.5;

  // Stem boardwalk deck
  const stemDeck = new THREE.Mesh(new THREE.BoxGeometry(stemLen, 0.20, stemW), mats.dockTimber);
  stemDeck.position.set(stemCX, py - 0.10, HL_PIER_STEM.z);
  stemDeck.castShadow = true;
  stemDeck.receiveShadow = true;
  tagHarbourWalkable(stemDeck);
  g.add(stemDeck);

  // T-Head Observation Deck
  const headW = HL_PIER_HEAD.maxX - HL_PIER_HEAD.minX;
  const headD = HL_PIER_HEAD.maxZ - HL_PIER_HEAD.minZ;
  const headCX = (HL_PIER_HEAD.minX + HL_PIER_HEAD.maxX) * 0.5;
  const headCZ = (HL_PIER_HEAD.minZ + HL_PIER_HEAD.maxZ) * 0.5;
  const headDeck = new THREE.Mesh(new THREE.BoxGeometry(headW, 0.22, headD), mats.dockTimber);
  headDeck.position.set(headCX, py - 0.11, headCZ);
  headDeck.castShadow = true;
  headDeck.receiveShadow = true;
  tagHarbourWalkable(headDeck);
  g.add(headDeck);

  // Deep timber support pilings down into the crystal turquoise channel
  const pileGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8);
  for (let px = HL_PIER_STEM.startX + 1.5; px <= HL_PIER_STEM.endX; px += 3.1) {
    for (const side of [-1, 1]) {
      const pile = new THREE.Mesh(pileGeo, mats.darkTeak);
      pile.position.set(px, py - 2.25, HL_PIER_STEM.z + side * (HL_PIER_STEM.halfW - 0.14));
      g.add(pile);
    }
  }
  for (const hx of [HL_PIER_HEAD.minX + 0.3, HL_PIER_HEAD.maxX - 0.3]) {
    for (const hz of [HL_PIER_HEAD.minZ + 0.3, HL_PIER_STEM.z, HL_PIER_HEAD.maxZ - 0.3]) {
      const pile = new THREE.Mesh(pileGeo, mats.darkTeak);
      pile.position.set(hx, py - 2.25, hz);
      g.add(pile);
    }
  }

  // Rope railings along stem sides & T-head perimeter (leaving west entry open)
  for (const side of [-1, 1]) {
    const rz = HL_PIER_STEM.z + side * (HL_PIER_STEM.halfW + 0.02);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++) {
      const rx = THREE.MathUtils.lerp(HL_PIER_STEM.startX + 0.6, HL_PIER_HEAD.minX, i / 4);
      const post = createRopePost(mats, 1.04, 0.075);
      post.position.set(rx, py - 0.04, rz);
      g.add(post);
      pts.push(new THREE.Vector3(rx, py + 0.88, rz));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      g.add(createRopeSpan(pts[i], pts[i + 1], 0.12, mats));
    }
  }

  // T-Head outer rope railings (North, East, South edges)
  const headRailPts: THREE.Vector3[] = [
    new THREE.Vector3(HL_PIER_HEAD.minX + 0.1, py + 0.88, HL_PIER_HEAD.minZ + 0.1),
    new THREE.Vector3(HL_PIER_HEAD.maxX - 0.1, py + 0.88, HL_PIER_HEAD.minZ + 0.1),
    new THREE.Vector3(HL_PIER_HEAD.maxX - 0.1, py + 0.88, HL_PIER_STEM.z),
    new THREE.Vector3(HL_PIER_HEAD.maxX - 0.1, py + 0.88, HL_PIER_HEAD.maxZ - 0.1),
    new THREE.Vector3(HL_PIER_HEAD.minX + 0.1, py + 0.88, HL_PIER_HEAD.maxZ - 0.1),
  ];
  for (const pt of headRailPts) {
    const post = createRopePost(mats, 1.06, 0.078);
    post.position.set(pt.x, py - 0.04, pt.z);
    g.add(post);
  }
  for (let i = 0; i < headRailPts.length - 1; i++) {
    g.add(createRopeSpan(headRailPts[i], headRailPts[i + 1], 0.13, mats));
    const l0 = headRailPts[i].clone();
    l0.y -= 0.42;
    const l1 = headRailPts[i + 1].clone();
    l1.y -= 0.42;
    g.add(createRopeSpan(l0, l1, 0.10, mats));
  }

  // Warm lanterns on the seaward corners of the T-head
  for (const lz of [HL_PIER_HEAD.minZ + 0.25, HL_PIER_HEAD.maxZ - 0.25]) {
    const l = createLagoonLantern(mats, 'post');
    l.position.set(HL_PIER_HEAD.maxX - 0.25, py, lz);
    g.add(l);
  }

  // Sittable wooden bench on the south wing of the T-head overlooking the lagoon & sea arch
  g.add(
    buildLagoonBench(
      'hl_pier_bench',
      'Ocean Viewing Pier Bench',
      headCX,
      py,
      HL_PIER_HEAD.maxZ - 1.15,
      Math.PI, // Facing North toward the Natural Rock Sea Arch & turquoise channel!
      'wood',
      ctx
    )
  );

  // Interactive Scenic Ocean & Sea Arch Viewpoint at the eastern tip of the pier
  const brassPlaque = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.06, 12),
    mats.brassMetal
  );
  brassPlaque.position.set(HL_PIER_HEAD.maxX - 0.95, py + 0.03, HL_PIER_STEM.z);
  tagHarbourInteractable(brassPlaque, 'hl_pier_scenic_view');
  g.add(brassPlaque);

  interactables.push({
    id: 'hl_pier_scenic_view',
    kind: 'hl_scenic_view',
    label: 'Ocean & Sea Arch Pier Overlook',
    actionVerb: 'Enjoy Ocean & Sea Arch View',
    position: new THREE.Vector3(HL_PIER_HEAD.maxX - 1.1, py, HL_PIER_STEM.z),
    radius: 2.4,
    binocularPos: new THREE.Vector3(HL_PIER_HEAD.maxX - 0.6, py + 1.68, HL_PIER_STEM.z),
    binocularYaw: -Math.PI * 0.78, // Framing the Natural Rock Sea Arch & Lagoon!
  });

  return g;
}

export interface HiddenLagoonBuildResult {
  group: THREE.Group;
  lagoonWaterMat: THREE.ShaderMaterial;
  lagoonWaterfallMat: THREE.ShaderMaterial;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, playable 3D Hidden Lagoon destination seamlessly integrated
 * into the eastern side of Paradise Island!
 */
export function buildHiddenLagoonEnvironment(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number
): HiddenLagoonBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_HiddenLagoon';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const mistClouds: THREE.Mesh[] = [];

  const ctx: LagoonStructureContext = {
    mats,
    boxColliders,
    circleColliders,
    interactables,
  };

  // =========================================================================
  // 1. MULTI-DEPTH CRYSTAL LAGOON WATER & TWIN CASCADING WATERFALLS
  // =========================================================================
  const lagoonWaterMat = createLagoonWaterShader();
  const waterGeo = new THREE.PlaneGeometry(54, 34, 48, 32);
  const lagoonWater = new THREE.Mesh(waterGeo, lagoonWaterMat);
  lagoonWater.rotation.x = -Math.PI / 2;
  lagoonWater.position.set(121.0, HL_WATER_Y, HL_CENTER_Z);
  lagoonWater.renderOrder = 2;
  group.add(lagoonWater);

  // Twin Cascading Waterfalls on the Western Mossy Limestone Cliff (Reference 2 & 5)
  const lagoonWaterfallMat = createWaterfallShader();
  const wfGroup = new THREE.Group();
  wfGroup.name = 'HiddenLagoon_TwinWaterfalls';

  // Upper turquoise stream pool feeding the twin falls
  const upperPool = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 20),
    lagoonWaterMat
  );
  upperPool.rotation.x = -Math.PI / 2;
  upperPool.position.set(95.2, 5.95, -40.8);
  wfGroup.add(upperPool);

  // Main North Cascade Sheet
  const wf1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.2, 6, 12), lagoonWaterfallMat);
  wf1.position.set(98.6, 3.05, -42.4);
  wf1.rotation.y = Math.PI * 0.46;
  wf1.rotation.z = -0.06;
  wfGroup.add(wf1);

  // Secondary South Cascade Sheet
  const wf2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 5.6, 6, 10), lagoonWaterfallMat);
  wf2.position.set(99.2, 2.75, -38.8);
  wf2.rotation.y = Math.PI * 0.38;
  wf2.rotation.z = -0.08;
  wfGroup.add(wf2);

  // Drifting Waterfall Plunge Mist Clouds
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xeaffff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1.25, 10, 8);
  const mistSites: [number, number, number, number][] = [
    [99.2, 0.55, -42.4, 1.45],
    [100.2, 0.65, -41.4, 1.15],
    [99.8, 0.50, -38.8, 1.25],
    [100.6, 0.60, -39.6, 1.05],
  ];
  mistSites.forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.4, sc * 0.65, sc * 1.2);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = idx * 1.4;
    wfGroup.add(m);
    mistClouds.push(m);
  });
  group.add(wfGroup);

  // =========================================================================
  // 2. PATHWAYS, STAIRS, BRIDGES, OCEAN PIER, GAZEBO, TERRACE & PLATFORMS
  // =========================================================================
  const structuresGroup = new THREE.Group();
  structuresGroup.name = 'HiddenLagoon_Structures';

  for (const pathDef of HL_PATHS) {
    structuresGroup.add(buildLagoonPathRibbon(pathDef, mats));
  }

  // Entrance Timber Platform (91.0, 3.80, -36.6)
  const entranceDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.85, 0.24, 12), mats.dockTimber);
  entranceDeck.position.set(91.0, 3.68, -36.6);
  entranceDeck.receiveShadow = true;
  tagHarbourWalkable(entranceDeck);
  structuresGroup.add(entranceDeck);

  // SE & NE Bridge Junction Landings
  const seLanding = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.55, 0.26, 14), mats.plazaStone);
  seLanding.position.set(128.5, 2.16, -32.0);
  seLanding.receiveShadow = true;
  tagHarbourWalkable(seLanding);
  structuresGroup.add(seLanding);

  const neLanding = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.26, 14), mats.plazaStone);
  neLanding.position.set(129.8, 2.23, -46.2);
  neLanding.receiveShadow = true;
  tagHarbourWalkable(neLanding);
  structuresGroup.add(neLanding);

  // Timber Entrance Gate (Reference 3 & 5)
  structuresGroup.add(buildLagoonEntranceGate(86.8, 3.65, -35.8, Math.PI * 0.44, ctx));

  // Eastern Wooden Boardwalk Bridge & South-West Wooden Bridge
  structuresGroup.add(buildLagoonWoodenBridge(HL_EAST_BOARDWALK_BRIDGE, mats));
  structuresGroup.add(buildLagoonWoodenBridge(HL_SW_WOODEN_BRIDGE, mats));

  // T-Shaped Ocean Viewing Pier
  structuresGroup.add(buildOceanViewingPier(ctx));

  // Cantilevered Northwest Lagoon Viewing Platform overlooking twin waterfalls & lagoon
  structuresGroup.add(
    buildLagoonViewingPlatform(
      'hl_nw_viewing_platform',
      'Lagoon Waterfall Viewing Platform',
      HL_VIEWING_PLATFORM.x,
      HL_VIEWING_PLATFORM.y,
      HL_VIEWING_PLATFORM.z,
      HL_VIEWING_PLATFORM.width,
      HL_VIEWING_PLATFORM.depth,
      HL_VIEWING_PLATFORM.rotY,
      0.8,
      0.72, // Looking SE across the twin waterfalls, turquoise basin & sea arch!
      ctx
    )
  );

  // Thatched Resting Gazebo / Shelter on the South Rim (Reference 3)
  structuresGroup.add(buildLagoonRestingGazebo(111.5, 2.55, -24.4, Math.PI, ctx));

  // Circular Stone Viewing Terrace on the South-East Rim (Reference 3)
  structuresGroup.add(buildStoneViewingTerrace(120.5, 2.52, -28.6, 2.6, Math.PI - 0.25, ctx));

  // Trailhead Information Board & Multi-Blade Directional Signposts (Reference 3)
  structuresGroup.add(buildLagoonInfoBoard('hl_info_board_main', 89.8, 3.80, -39.0, 0.42, ctx));
  structuresGroup.add(
    buildLagoonDirectionSign(
      'hl_dir_sign_se',
      126.4,
      2.32,
      -30.5,
      -0.65,
      [
        { label: 'OCEAN PIER →', yaw: 0.1, height: 1.98 },
        { label: '← SANDY COVE & GAZEBO', yaw: 0.45, height: 1.66 },
        { label: 'SEA ARCH BRIDGE ↑', yaw: -0.35, height: 1.34 },
      ],
      ctx
    )
  );

  // Additional Sittable Wooden & Stone Benches along the Rim Trail & Sandy Cove
  structuresGroup.add(
    buildLagoonBench('hl_north_stone_bench', 'Sea Cave Ridge Stone Bench', 112.0, 4.28, -54.6, 0.05, 'stone', ctx)
  );
  structuresGroup.add(
    buildLagoonBench('hl_cove_wood_bench', 'Sandy Cove Shoreline Bench', 112.2, 0.62, -30.0, Math.PI - 0.3, 'wood', ctx)
  );

  // Stepping Stones along the shallow SW shoreline
  const stepStoneGeo = new THREE.CylinderGeometry(0.68, 0.82, 0.46, 9);
  for (const st of HL_STEPPING_STONES) {
    const stone = new THREE.Mesh(stepStoneGeo, mats.stonePillar);
    stone.position.set(st.x, 0.14, st.z);
    stone.scale.set(st.r / 0.72, 1.0, (st.r * 0.86) / 0.72);
    stone.rotation.y = st.x * 1.7;
    stone.receiveShadow = true;
    tagHarbourWalkable(stone);
    structuresGroup.add(stone);
  }

  // Subtle Pathway Lanterns framing key turns & trailhead
  const lanternSites: [number, number, number, 'post' | 'stone'][] = [
    [84.6, 3.63, -33.6, 'post'],
    [93.2, 3.45, -30.5, 'stone'],
    [106.5, 2.48, -26.2, 'stone'],
    [116.0, 2.50, -26.8, 'post'],
    [128.2, 2.28, -33.6, 'post'],
    [129.6, 2.35, -44.6, 'post'],
    [108.5, 4.35, -52.8, 'stone'],
  ];
  for (const [lx, ly, lz, style] of lanternSites) {
    const l = createLagoonLantern(mats, style);
    l.position.set(lx, ly, lz);
    structuresGroup.add(l);
  }

  group.add(structuresGroup);

  // =========================================================================
  // 3. LIMESTONE CLIFFS, NORTH SEA CAVE GROTTO, EAST SEA ARCH & SUBMERGED ROCKS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'HiddenLagoon_CliffsAndRocks';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.95, 2);
  const addCliffFormation = (
    rx: number,
    ry: number,
    rz: number,
    scX: number,
    scY: number,
    seed: number,
    addCol = false,
    withMoss = true
  ) => {
    const cluster = createSculptedCliffCluster(scX, scY, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    if (withMoss) {
      const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
      cap.scale.set(scX * 0.56, scY * 0.16, scX * 0.50);
      cap.position.set(rx, ry + scY * 0.42, rz);
      rocksGroup.add(cap);
    }
    if (addCol) {
      circleColliders.push({ id: `col_hl_cliff_${seed}`, x: rx, z: rz, radius: scX * 0.72 });
    }
  };

  // Western Waterfall Cliff Amphitheater (flanking the twin cascades)
  const westCliffSites: [number, number, number, number, number][] = [
    [96.2, 2.4, -45.4, 3.8, 5.4],
    [95.8, 3.0, -40.8, 3.5, 5.8],
    [96.6, 2.0, -36.6, 3.6, 4.8],
    [98.8, 1.0, -34.2, 2.8, 3.4],
    [101.2, 0.4, -32.2, 2.2, 2.4],
  ];
  westCliffSites.forEach(([x, y, z, sx, sy], i) => addCliffFormation(x, y, z, sx, sy, 600 + i * 7, true));

  // North Sea Cave / Grotto Overhanging Cavern Arch (Reference 2 & 4)
  const grottoGroup = new THREE.Group();
  grottoGroup.name = 'HiddenLagoon_NorthSeaCave';
  // Left & right cavern piers
  addCliffFormation(104.5, 1.4, -48.6, 3.8, 5.2, 650, true);
  addCliffFormation(122.4, 1.4, -48.2, 4.0, 5.4, 657, true);
  // Dark shadowed grotto interior recess tucked cleanly behind the limestone arch
  const darkCaveMat = new THREE.MeshStandardMaterial({
    color: 0x162226,
    roughness: 0.96,
    metalness: 0.02,
    side: THREE.BackSide,
  });
  const caveDome = new THREE.Mesh(
    new THREE.SphereGeometry(7.0, 14, 10, 0, Math.PI, 0, Math.PI * 0.55),
    darkCaveMat
  );
  caveDome.position.set(113.5, 0.2, -49.2);
  caveDome.rotation.y = Math.PI;
  caveDome.scale.set(1.18, 0.62, 0.72);
  grottoGroup.add(caveDome);

  // Mossy limestone cavern roof arch spanning above the grotto beach
  const archSpan = new THREE.Mesh(
    new THREE.TorusGeometry(8.2, 2.35, 8, 16, Math.PI),
    mats.cliffMat
  );
  archSpan.position.set(113.5, 0.8, -48.6);
  archSpan.scale.set(1.12, 0.56, 1.35);
  archSpan.castShadow = true;
  archSpan.receiveShadow = true;
  grottoGroup.add(archSpan);

  // Hanging tropical vines along the cavern lip
  const vineGeo = new THREE.CylinderGeometry(0.035, 0.02, 1.8, 5);
  for (let v = 0; v < 9; v++) {
    const vx = 107.2 + v * 1.55;
    const vh = 1.1 + (v % 3) * 0.45;
    const vine = new THREE.Mesh(vineGeo, mats.tropicalBushLimeMat);
    vine.scale.set(1, vh, 1);
    vine.position.set(vx, 4.35 - vh * 0.45, -46.8 + Math.sin(v * 1.3) * 0.4);
    grottoGroup.add(vine);
  }
  rocksGroup.add(grottoGroup);

  // Dramatic Natural Rock Sea Arch on the Eastern Ocean Opening (Reference 2)
  const seaArchGroup = new THREE.Group();
  seaArchGroup.name = 'HiddenLagoon_EastSeaArch';
  addCliffFormation(137.2, 0.6, -46.8, 3.6, 6.2, 710, false);
  addCliffFormation(143.4, 0.4, -39.2, 3.4, 5.8, 717, false);
  const seaArchBridge = new THREE.Mesh(
    new THREE.TorusGeometry(4.8, 1.65, 8, 14, Math.PI),
    mats.cliffMat
  );
  seaArchBridge.position.set(140.2, 2.8, -43.0);
  seaArchBridge.rotation.y = -0.82;
  seaArchBridge.scale.set(1.05, 0.72, 1.15);
  seaArchBridge.castShadow = true;
  seaArchGroup.add(seaArchBridge);
  const archMoss = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
  archMoss.scale.set(3.2, 0.75, 2.2);
  archMoss.position.set(140.2, 6.3, -43.0);
  archMoss.rotation.y = -0.82;
  seaArchGroup.add(archMoss);
  rocksGroup.add(seaArchGroup);

  // Natural Shoreline Boulders & Partially Submerged Lagoon Rocks (Reference 2 & 4)
  const submergedRockGeo = new THREE.DodecahedronGeometry(0.92, 1);
  const wetRockMat = new THREE.MeshStandardMaterial({
    color: 0x5c6862,
    roughness: 0.55,
    metalness: 0.08,
  });
  const lagoonBoulderSites: [number, number, number, number][] = [
    // Submerged & semi-emergent rocks clearly visible in the crystal turquoise shallows!
    [104.2, -0.32, -39.8, 1.65],
    [107.8, -0.58, -42.2, 1.95],
    [111.5, -0.75, -43.8, 1.55],
    [116.2, -0.82, -41.5, 1.75],
    [120.4, -0.45, -43.0, 1.85],
    [124.2, -0.25, -41.8, 1.60],
    [121.8, -0.42, -36.4, 1.70],
    [117.0, -0.68, -35.2, 1.45],
    [112.4, -0.45, -34.6, 1.35],
    [106.5, -0.18, -35.8, 1.40],
    [101.8, 0.15, -38.0, 1.55],
    [126.0, -0.15, -35.5, 1.30],
    [134.0, -0.48, -37.2, 1.65],
    [136.5, -0.52, -42.5, 1.55],
    // Shoreline decorative boulders framing the sandy cove
    [115.6, 0.25, -31.0, 1.45],
    [103.6, 0.35, -30.4, 1.35],
    [125.2, 0.85, -30.6, 1.65],
  ];
  lagoonBoulderSites.forEach(([bx, by, bz, sc], idx) => {
    const r = new THREE.Mesh(submergedRockGeo, by < 0.05 ? wetRockMat : mats.cliffMat);
    r.position.set(bx, by, bz);
    r.scale.set(sc * 1.18, sc * 0.62, sc * 0.96);
    r.rotation.set(idx * 0.3, idx * 1.1, idx * 0.2);
    r.receiveShadow = true;
    rocksGroup.add(r);
  });

  group.add(rocksGroup);

  // =========================================================================
  // 4. LUSH TROPICAL FOREST VEGETATION (PALMS, BROADLEAF CANOPY, FERNS & BLOSSOMS)
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'HiddenLagoon_TropicalVegetation';

  // Curved coconut palm frond geometry (shared across all Hidden Lagoon palms)
  const frondGeo = new THREE.PlaneGeometry(2.05, 4.1, 4, 7);
  frondGeo.translate(0, 2.05, 0);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const t = fy / 4.1;
    fPos.setXYZ(i, fx, fy * 0.92, Math.pow(t, 1.8) * 1.55 + Math.abs(fx) * 0.15);
  }
  frondGeo.computeVertexNormals();

  const addLagoonPalm = (px: number, pz: number, height: number, lean: number, yaw: number) => {
    const py = Math.max(0.5, sampleTerrainY(px, pz));
    const palm = new THREE.Group();
    palm.position.set(px, py - 0.18, pz);
    palm.rotation.y = yaw;

    const segs = 5;
    let curY = 0;
    let curZ = 0;
    for (let s = 0; s < segs; s++) {
      const segH = height / segs;
      const rBot = 0.24 * (1 - (s / segs) * 0.45);
      const rTop = 0.24 * (1 - ((s + 1) / segs) * 0.45);
      const tilt = lean * ((s + 0.5) / segs);
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7),
        mats.palmBarkMat
      );
      seg.position.set(0, curY + segH * 0.5, curZ + Math.sin(tilt) * segH * 0.5);
      seg.rotation.x = tilt;
      seg.castShadow = true;
      palm.add(seg);
      curY += Math.cos(tilt) * segH;
      curZ += Math.sin(tilt) * segH;
    }

    const crown = new THREE.Group();
    crown.position.set(0, curY, curZ);
    const fronds = 8;
    for (let f = 0; f < fronds; f++) {
      const fr = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      fr.rotation.order = 'YXZ';
      fr.rotation.y = (f / fronds) * Math.PI * 2;
      fr.rotation.x = 0.52 + (f % 2) * 0.24;
      fr.scale.setScalar(0.82 + (f % 3) * 0.11);
      crown.add(fr);
    }
    palm.add(crown);
    vegGroup.add(palm);
  };

  // Curated palm placements framing the entrance, waterfalls, sea cave, sandy cove & sea arch
  const palmSites: [number, number, number, number, number][] = [
    [82.5, -31.2, 8.6, 0.28, 0.4],
    [85.0, -39.5, 9.2, 0.24, 1.5],
    [89.5, -43.8, 8.8, 0.30, 0.9],
    [94.2, -52.5, 9.5, 0.22, 2.2],
    [102.5, -55.4, 8.4, 0.26, 3.0],
    [118.2, -55.8, 9.0, 0.28, 3.6],
    [128.5, -51.2, 8.2, 0.32, 4.2],
    [134.8, -48.2, 7.6, 0.38, 2.4], // Leaning over the Sea Arch!
    [140.8, -43.4, 6.2, 0.42, 1.8], // Perched atop the Natural Rock Sea Arch!
    [106.8, -23.0, 8.5, 0.25, 0.2],
    [115.6, -22.8, 8.8, 0.28, -0.5],
    [124.2, -25.2, 8.0, 0.30, -1.1],
    [98.8, -24.5, 8.4, 0.26, 0.8],
    [76.0, -24.0, 8.8, 0.24, 1.2],
    [79.2, -31.8, 8.2, 0.22, -0.6],
  ];
  for (const [px, pz, h, lean, yaw] of palmSites) {
    addLagoonPalm(px, pz, h, lean, yaw);
  }

  // Dense Tropical Broadleaf Shrubs, Ferns & Hibiscus Accents framing trails (never blocking paths!)
  const shrubGeo = new THREE.IcosahedronGeometry(0.75, 2);
  const leafCardGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const bushSites: [number, number, number][] = [
    [84.2, -32.2, 1.6], [85.6, -38.8, 1.7], [88.5, -33.4, 1.5],
    [89.0, -40.8, 1.8], [93.2, -48.6, 1.9], [99.8, -53.8, 2.0],
    [108.5, -55.6, 2.1], [117.5, -55.2, 1.9], [125.0, -53.2, 1.8],
    [132.5, -49.2, 1.7], [93.5, -26.8, 1.6], [100.5, -24.2, 1.7],
    [107.8, -22.5, 1.8], [115.5, -23.4, 1.7], [123.5, -26.2, 1.8],
    [129.8, -28.6, 1.6], [73.5, -26.8, 1.8], [79.5, -29.2, 1.7],
    [110.5, -58.8, 1.9], [120.5, -58.4, 1.9],
  ];
  bushSites.forEach(([bx, bz, r], i) => {
    const by = Math.max(0.6, sampleTerrainY(bx, bz));
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI * 2 + i * 0.6;
      const dist = l === 0 ? 0 : r * 0.38;
      const sc = l === 0 ? r : r * 0.72;
      const lobe = new THREE.Mesh(
        shrubGeo,
        (i + l) % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat
      );
      lobe.scale.set(sc * 1.15, sc * 0.68, sc * 1.05);
      lobe.position.set(bx + Math.cos(a) * dist, by + sc * 0.32, bz + Math.sin(a) * dist);
      vegGroup.add(lobe);
    }
    // Crossed fern/broadleaf fronds
    for (let c = 0; c < 2; c++) {
      const card = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      card.scale.setScalar(r * 0.68);
      card.position.set(bx, by + r * 0.62, bz);
      card.rotation.y = c * Math.PI * 0.5 + i;
      vegGroup.add(card);
    }
  });

  group.add(vegGroup);

  return {
    group,
    lagoonWaterMat,
    lagoonWaterfallMat,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
  };
}
