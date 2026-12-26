import * as THREE from 'three';
import { createTerrainSplatMaterial } from '../../scenes/exploreShaders';
import { createAngularCragGeometry } from '../../scenes/exploreTerrain';
import type { MysteryForestMaterials } from './forestMaterials';
import type {
  ForestBoxCollider,
  ForestCircleCollider,
  MysteryForestPlayableTextures,
  MysteryForestSpawnLocation,
} from './forestTypes';

export interface ForestBridgeDef {
  id: string;
  style: 'enchanted' | 'timber' | 'rope' | 'stone' | 'lake_arch';
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  archHeight: number;
  width: number;
}

export interface ForestStairDef {
  id: string;
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  width: number;
}

export interface ForestDeckDef {
  id: string;
  cx: number;
  cz: number;
  y: number;
  outerRadius: number;
  innerRadius?: number;
}

export interface ForestTerrainHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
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
  const s1 = Math.sin(x * 0.095 + 0.8) * Math.cos(z * 0.088 - 1.1);
  const s2 = Math.sin(x * 0.21 - z * 0.17 + 1.6) * 0.5;
  const s3 = Math.cos(x * 0.37 + z * 0.33 - 0.5) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Authoritative bridge spans across Mystery Forest.
 * Both 3D geometry and sampleForestWalkableY read directly from this list.
 */
export const FOREST_BRIDGES: ForestBridgeDef[] = [
  // 1. Location 07 — Grand Enchanted Bridge over misty waterfall gorge
  {
    id: 'enchanted_bridge',
    style: 'enchanted',
    ax: 9.5,
    az: 10,
    ay: 5.2,
    bx: 38.5,
    bz: 10,
    by: 5.0,
    archHeight: 2.7,
    width: 4.6,
  },
  // 2. Wooden Cottage Village <-> Glowing Flower Garden curved timber bridge
  {
    id: 'village_garden_bridge',
    style: 'timber',
    ax: -43,
    az: -1,
    ay: 6.4,
    bx: -29,
    bz: 2,
    by: 4.9,
    archHeight: 1.15,
    width: 3.6,
  },
  // 3. Wooden Cottage Village <-> Ancient Tree Sanctuary rope suspension bridge
  {
    id: 'village_sanctuary_rope_bridge',
    style: 'rope',
    ax: -44,
    az: -16,
    ay: 7.4,
    bx: -20,
    bz: -21,
    by: 8.2,
    archHeight: 0.9,
    width: 3.2,
  },
  // 4. Wooden Cottage Village <-> Forest Entrance rustic timber footbridge
  {
    id: 'village_entrance_footbridge',
    style: 'timber',
    ax: -54,
    az: 14,
    ay: 5.2,
    bx: -55,
    az2_unused: undefined as never,
    bz: 32,
    by: 3.0,
    archHeight: 0.9,
    width: 3.6,
  } as ForestBridgeDef,
  // 5. Hidden Waterfall turquoise pool outflow viewing bridge
  {
    id: 'waterfall_pool_bridge',
    style: 'timber',
    ax: -38,
    az: -35,
    ay: 7.0,
    bx: -25,
    bz: -33,
    by: 8.0,
    archHeight: 0.9,
    width: 3.2,
  },
  // 6. Crystal Lake West Shore <-> NW Purple Crystal Island
  {
    id: 'crystal_lake_north_island_bridge',
    style: 'lake_arch',
    ax: 27,
    az: -16,
    ay: 4.2,
    bx: 35,
    bz: -16,
    by: 4.6,
    archHeight: 0.9,
    width: 3.0,
  },
  // 7. Crystal Lake NW Island <-> East Stilt Treehouse Island
  {
    id: 'crystal_lake_island_link',
    style: 'lake_arch',
    ax: 42,
    az: -13,
    ay: 4.5,
    bx: 54,
    bz: -6,
    by: 4.7,
    archHeight: 1.0,
    width: 3.0,
  },
  // 8. Crystal Lake East Stilt Treehouse Island <-> East Shore
  {
    id: 'crystal_lake_treehouse_bridge',
    style: 'timber',
    ax: 61,
    az: -4,
    ay: 4.7,
    bx: 72,
    bz: -4,
    by: 4.5,
    archHeight: 0.8,
    width: 3.0,
  },
  // 9. Location 09 — Secret Cave lantern-lit stream bridge
  {
    id: 'secret_cave_bridge',
    style: 'timber',
    ax: 33,
    az: 44,
    ay: 1.4,
    bx: 47,
    bz: 44,
    by: 1.0,
    archHeight: 1.15,
    width: 3.8,
  },
  // 10. Lower Gorge Stone Arch Bridge (Mushroom Valley <-> Secret Cave trail)
  {
    id: 'gorge_mushroom_stone_bridge',
    style: 'stone',
    ax: 11,
    az: 46,
    ay: 2.2,
    bx: 29,
    bz: 45,
    by: 1.8,
    archHeight: 1.35,
    width: 3.8,
  },
];

/**
 * Authoritative elevated wooden decks (Ancient Tree Sanctuary, Forest Viewpoint, Hidden Waterfall Pavilion).
 */
export const FOREST_DECKS: ForestDeckDef[] = [
  // Ancient Tree Sanctuary wrap-around elevated deck
  {
    id: 'ancient_tree_deck',
    cx: -4,
    cz: -26,
    y: 12.2,
    outerRadius: 12.6,
    innerRadius: 4.6,
  },
  // Forest Viewpoint highest cliff-top observation deck
  {
    id: 'viewpoint_summit_deck',
    cx: 56,
    cz: -48,
    y: 17.8,
    outerRadius: 11.2,
  },
  // Hidden Waterfall cliffside wooden viewing pavilion
  {
    id: 'waterfall_pavilion_deck',
    cx: -56,
    cz: -46,
    y: 14.2,
    outerRadius: 5.2,
  },
  // Forest Viewpoint mid-climb landing terrace
  {
    id: 'viewpoint_mid_landing',
    cx: 45,
    cz: -36,
    y: 11.8,
    outerRadius: 3.6,
  },
];

/**
 * Authoritative wooden & stone staircases connecting terrain elevations and elevated decks.
 */
export const FOREST_STAIRS: ForestStairDef[] = [
  // Ancient Tree Sanctuary South Staircase (from Glowing Flower Garden side)
  {
    id: 'tree_stair_south',
    ax: -4,
    az: -8,
    ay: 5.4,
    bx: -4,
    bz: -15.5,
    by: 12.2,
    width: 4.0,
  },
  // Ancient Tree Sanctuary SE Staircase (toward Enchanted Bridge & Crystal Lake)
  {
    id: 'tree_stair_se',
    ax: 11,
    az: -12,
    ay: 5.6,
    bx: 4.5,
    bz: -19.5,
    by: 12.2,
    width: 3.6,
  },
  // Ancient Tree Sanctuary NE Staircase (toward Viewpoint mountain trail)
  {
    id: 'tree_stair_ne',
    ax: 4.5,
    az: -33.5,
    ay: 12.2,
    bx: 16,
    bz: -36,
    by: 8.2,
    width: 3.4,
  },
  // Forest Viewpoint Lower Summit Staircase (Crystal Lake North Shore -> Mid Landing)
  {
    id: 'viewpoint_stair_lower',
    ax: 37,
    az: -27,
    ay: 5.2,
    bx: 45,
    bz: -36,
    by: 11.8,
    width: 3.8,
  },
  // Forest Viewpoint Upper Summit Staircase (Mid Landing -> Summit Deck)
  {
    id: 'viewpoint_stair_upper',
    ax: 45,
    az: -36,
    ay: 11.8,
    bx: 52,
    bz: -43,
    by: 17.8,
    width: 3.8,
  },
  // Hidden Waterfall Cliff Pavilion Staircase
  {
    id: 'waterfall_pavilion_stair',
    ax: -45,
    az: -34,
    ay: 7.4,
    bx: -54,
    bz: -44,
    by: 14.2,
    width: 3.2,
  },
];

/**
 * Evaluates the continuous multi-level water system across Mystery Forest:
 * 1. Hidden Waterfall turquoise plunge pool (NW, waterY = 6.2)
 * 2. Western stream flowing south past Wooden Cottage Village & west of Glowing Flower Garden (waterY slopes 6.0 -> 2.4)
 * 3. Northern connecting stream from Hidden Waterfall outflow around Ancient Tree to Crystal Lake (waterY slopes 6.0 -> 3.2)
 * 4. Crystal Lake shimmering basin (East, waterY = 3.2) with two raised crystal islands
 * 5. Gorge channel flowing west out of Crystal Lake directly under Enchanted Bridge (waterY = 3.2 -> cascades down to -2.2)
 * 6. Lower misty waterfall chasm & rushing stream curving south-east past Secret Cave (waterY = -2.0)
 */
export function sampleWaterSystem(x: number, z: number): {
  inWater: number;
  waterY: number;
  isGorge: boolean;
} {
  // 1. Hidden Waterfall plunge pool (NW)
  const dWfPool = Math.hypot((x + 46) / 14.5, (z + 44) / 10.5);
  const wfPool = 1.0 - smoothstep(0.55, 1.05, dWfPool);

  // 2. Western stream from Hidden Waterfall south past Wooden Cottage Village toward Entrance
  const westStreamX = -38 + Math.sin((z + 32) * 0.08) * 5.5 - smoothstep(-10, 26, z) * 18;
  const dWestStream = Math.abs(x - westStreamX);
  const westStream =
    (1.0 - smoothstep(2.6, 5.4, dWestStream)) *
    smoothstep(-40, -32, z) *
    (1.0 - smoothstep(24, 34, z));

  // 3. Northern-east stream from Hidden Waterfall outflow curving north of Ancient Tree to Crystal Lake
  const northStreamZ = -42 + Math.sin((x + 30) * 0.07) * 4.5 + smoothstep(-10, 32, x) * 22;
  const dNorthStream = Math.abs(z - northStreamZ);
  const northStream =
    (1.0 - smoothstep(2.2, 4.6, dNorthStream)) *
    smoothstep(-36, -26, x) *
    (1.0 - smoothstep(24, 34, x));

  // 4. Crystal Lake basin (mid-right / East)
  const dLake = Math.hypot((x - 48) / 25.5, (z + 8) / 18.5);
  let lake = 1.0 - smoothstep(0.62, 1.04, dLake);

  // Exclude Crystal Lake's two raised islands
  const dIsleNW = Math.hypot((x - 38.5) / 5.4, (z + 16) / 4.4);
  const dIsleTreehouse = Math.hypot((x - 57.5) / 5.4, (z + 4.5) / 4.5);
  const islandKeep = Math.max(
    1.0 - smoothstep(0.55, 1.05, dIsleNW),
    1.0 - smoothstep(0.55, 1.05, dIsleTreehouse)
  );
  lake = Math.max(0, lake - islandKeep * 1.2);

  // 5. Upper gorge channel flowing west out of Crystal Lake under Enchanted Bridge
  const gorgeChannelX = 24 + Math.sin((z - 8) * 0.14) * 2.5;
  const dGorgeUpper = Math.abs(x - gorgeChannelX);
  const gorgeUpper =
    (1.0 - smoothstep(4.5, 9.0, dGorgeUpper)) *
    smoothstep(-6, 4, z) *
    (1.0 - smoothstep(12, 18, z));

  // 6. Deep misty waterfall chasm south of Enchanted Bridge -> curving SE past Secret Cave
  const dChasm = Math.hypot((x - 22) / 12.5, (z - 28) / 13.5);
  const chasm = 1.0 - smoothstep(0.45, 1.02, dChasm);

  const caveStreamX = 22 + smoothstep(28, 48, z) * 18 + Math.sin(z * 0.14) * 2.4;
  const dCaveStream = Math.abs(x - caveStreamX);
  const caveStream =
    (1.0 - smoothstep(3.2, 6.6, dCaveStream)) *
    smoothstep(24, 34, z) *
    (1.0 - smoothstep(56, 68, z));

  const inWater = clamp01(
    Math.max(wfPool, westStream, northStream, lake, gorgeUpper, chasm, caveStream)
  );
  const isGorge = chasm > 0.35 || caveStream > 0.35;

  let waterY = 3.2;
  if (isGorge) {
    waterY = -2.0;
  } else if (wfPool > 0.3) {
    waterY = 6.2;
  } else if (westStream > 0.3) {
    waterY = THREE.MathUtils.lerp(6.0, 2.2, smoothstep(-35, 28, z));
  } else if (northStream > 0.3) {
    waterY = THREE.MathUtils.lerp(5.8, 3.2, smoothstep(-32, 28, x));
  } else if (lake > 0.25 || gorgeUpper > 0.25) {
    waterY = 3.2;
  }

  return { inWater, waterY, isGorge };
}

/**
 * Evaluates raw terrain ground elevation Y (without bridges/decks/stairs).
 */
export function sampleBaseTerrain(x: number, z: number): {
  y: number;
  inWater: number;
  waterY: number;
  isGorge: boolean;
  isPath: boolean;
  isGarden: boolean;
  isMushroomZone: boolean;
} {
  const n = hashNoise(x, z);
  const detail = hashNoise(x * 2.4, z * 2.4) * 0.35;

  // Base mid-level woodland elevation
  let y = 4.6 + n * 0.85 + detail * 0.28;

  // 1. Forest Entrance (SW, lower welcoming clearing Y ~ 2.2)
  const dEntrance = Math.hypot((x + 56) / 19, (z - 49) / 16);
  if (dEntrance < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.2 + n * 0.14, smoothstep(1.0, 0.28, dEntrance) * 0.94);
  }

  // 2. Mushroom Valley (South-Center, sunken mossy glade Y ~ 1.8)
  const dMush = Math.hypot((x + 8) / 22, (z - 47) / 15);
  if (dMush < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.8 + n * 0.16, smoothstep(1.0, 0.26, dMush) * 0.92);
  }

  // 3. Glowing Flower Garden (Center-Left, mid-level terrace Y ~ 4.6)
  const dGarden = Math.hypot((x + 18) / 17, (z - 4) / 14);
  if (dGarden < 1.0) {
    y = THREE.MathUtils.lerp(y, 4.6 + n * 0.1, smoothstep(1.0, 0.25, dGarden) * 0.92);
  }

  // 4. Wooden Cottage Village (West, elevated terraced hillside Y ~ 7.2)
  const dVillage = Math.hypot((x + 58) / 20, (z + 10) / 17);
  if (dVillage < 1.0) {
    y = THREE.MathUtils.lerp(y, 7.2 + n * 0.32, smoothstep(1.0, 0.25, dVillage) * 0.92);
  }

  // 5. Ancient Tree Sanctuary (Center-North, elevated sanctuary mound Y ~ 8.4)
  const dTree = Math.hypot((x + 4) / 24, (z + 26) / 18);
  if (dTree < 1.0) {
    y += Math.pow(1.0 - dTree, 1.2) * 4.2;
  }

  // 6. Hidden Waterfall towering mossy cliffs (NW behind plunge pool, rising to Y ~ 21m)
  const dWfCliffL = Math.hypot((x + 62) / 20, (z + 58) / 16);
  const dWfCliffR = Math.hypot((x + 42) / 18, (z + 60) / 15);
  if (dWfCliffL < 1.0) y += Math.pow(1.0 - dWfCliffL, 1.3) * 16.5 + Math.abs(detail) * 1.4;
  if (dWfCliffR < 1.0) y += Math.pow(1.0 - dWfCliffR, 1.35) * 15.2 + Math.abs(detail) * 1.2;

  // Gentle viewing terrace right in front of Hidden Waterfall pool
  const dWfDeck = Math.hypot((x + 36) / 10, (z + 34) / 8);
  if (dWfDeck < 1.0) {
    y = THREE.MathUtils.lerp(y, 7.0, smoothstep(1.0, 0.3, dWfDeck) * 0.88);
  }

  // 7. Forest Viewpoint towering rocky promontory (NE summit Y ~ 17.5)
  const dViewpoint = Math.hypot((x - 58) / 22, (z + 50) / 18);
  if (dViewpoint < 1.0) {
    y += Math.pow(1.0 - dViewpoint, 1.15) * 13.5 + Math.abs(detail) * 0.9;
  }
  const dVpPad = Math.hypot((x - 56) / 11, (z + 48) / 10);
  if (dVpPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 17.4, smoothstep(1.0, 0.3, dVpPad) * 0.9);
  }

  // 8. Crystal Lake shoreline ring (Y ~ 4.4)
  const dLakeShore = Math.hypot((x - 48) / 31, (z + 8) / 23);
  if (dLakeShore < 1.0 && dLakeShore > 0.65) {
    y = THREE.MathUtils.lerp(y, 4.4 + n * 0.14, 0.55);
  }

  // 9. Secret Cave craggy hill (SE) with flat exploration apron at Y ~ 1.0
  const dCaveApron = Math.hypot((x - 50) / 14, (z - 44) / 11);
  if (dCaveApron < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.0, smoothstep(1.0, 0.3, dCaveApron) * 0.94);
  }
  const dCaveCliffBack = Math.hypot((x - 66) / 16, (z - 44) / 18);
  if (dCaveCliffBack < 1.0) {
    y += Math.pow(1.0 - dCaveCliffBack, 1.25) * 12.5 + Math.abs(detail) * 1.1;
  }

  // 10. Outer mountain rim framing the distant horizon edges
  const northRim = smoothstep(-58, -82, z);
  if (northRim > 0) y += northRim * (11.5 + Math.abs(Math.sin(x * 0.08)) * 8.0);
  const sideRim = smoothstep(82, 105, Math.abs(x));
  if (sideRim > 0) y += sideRim * (7.5 + Math.abs(Math.cos(z * 0.09)) * 6.0);

  // Carve multi-level water basins, streams, Crystal Lake & deep waterfall gorge
  const water = sampleWaterSystem(x, z);
  if (water.inWater > 0.01) {
    const bedY = water.waterY - (water.isGorge ? 3.2 : 1.85);
    y = THREE.MathUtils.lerp(y, bedY, smoothstep(0.05, 0.78, water.inWater));
  }

  // Raise Crystal Lake's two islands cleanly above lake water (Y = 3.2 -> 4.6)
  const dIsleNW = Math.hypot((x - 38.5) / 5.4, (z + 16) / 4.4);
  if (dIsleNW < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(2.2, 4.65, smoothstep(1.0, 0.25, dIsleNW)));
  }
  const dIsleTreehouse = Math.hypot((x - 57.5) / 5.4, (z + 4.5) / 4.5);
  if (dIsleTreehouse < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(2.2, 4.75, smoothstep(1.0, 0.25, dIsleTreehouse)));
  }

  // Smooth cobblestone & woodland paths
  const pathEntToMush =
    Math.abs(z - (49 - (x + 56) * 0.05 + Math.sin(x * 0.1) * 1.8)) < 3.4 && x > -60 && x < -4;
  const pathEntSouth = Math.abs(x + 56) < 4.2 && z > 44 && z < 66;
  const pathMushToGarden =
    Math.abs(x - (-12 - smoothstep(44, 6, z) * 6 + Math.sin(z * 0.12) * 1.8)) < 3.0 && z > 4 && z < 48;
  const pathEntToGarden =
    Math.abs(z - (46 - (x + 52) * 1.15)) < 2.8 && x > -52 && x < -18;
  const pathGardenToBridge =
    Math.abs(z - (6 + smoothstep(-16, 10, x) * 4)) < 3.0 && x > -18 && x < 12;
  const pathBridgeToCave =
    Math.abs(x - (39 + Math.sin(z * 0.1) * 2.2)) < 2.8 && z > 10 && z < 44;
  const pathMushToGorgeBridge =
    Math.abs(z - 46) < 3.0 && x > -8 && x < 14;
  const pathNorthTrail =
    Math.abs(z - (-34 + smoothstep(16, 38, x) * 6)) < 2.8 && x > 14 && x < 40;

  const isPath =
    water.inWater < 0.2 &&
    (pathEntToMush ||
      pathEntSouth ||
      pathMushToGarden ||
      pathEntToGarden ||
      pathGardenToBridge ||
      pathBridgeToCave ||
      pathMushToGorgeBridge ||
      pathNorthTrail);

  return {
    y,
    inWater: water.inWater,
    waterY: water.waterY,
    isGorge: water.isGorge,
    isPath,
    isGarden: dGarden < 0.92,
    isMushroomZone: dMush < 0.92,
  };
}

/**
 * Evaluates a bridge deck Y if (x, z) lies on the bridge deck footprint.
 */
function sampleBridgeY(b: ForestBridgeDef, x: number, z: number): number | null {
  const dx = b.bx - b.ax;
  const dz = b.bz - b.az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-4) return null;
  const len = Math.sqrt(lenSq);
  const t = ((x - b.ax) * dx + (z - b.az) * dz) / lenSq;
  if (t < -0.06 || t > 1.06) return null;
  const clampedT = clamp01(t);
  const projX = b.ax + dx * clampedT;
  const projZ = b.az + dz * clampedT;
  const perpDist = Math.hypot(x - projX, z - projZ);
  if (perpDist > b.width * 0.5 + 0.35) return null;

  const linearY = THREE.MathUtils.lerp(b.ay, b.by, clampedT);
  const arch = Math.sin(clampedT * Math.PI) * b.archHeight;
  return linearY + arch + 0.14;
}

/**
 * Evaluates a staircase deck Y if (x, z) lies on the staircase footprint.
 */
function sampleStairY(s: ForestStairDef, x: number, z: number): number | null {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-4) return null;
  const t = ((x - s.ax) * dx + (z - s.az) * dz) / lenSq;
  if (t < -0.08 || t > 1.08) return null;
  const clampedT = clamp01(t);
  const projX = s.ax + dx * clampedT;
  const projZ = s.az + dz * clampedT;
  const perpDist = Math.hypot(x - projX, z - projZ);
  if (perpDist > s.width * 0.5 + 0.45) return null;
  return THREE.MathUtils.lerp(s.ay, s.by, clampedT) + 0.1;
}

/**
 * Unified walkable Y sampler used by BOTH A* navigation AND Sishna's real-time grounding.
 * Returns null in deep water, steep cliffs, or outside playable bounds.
 */
export function sampleForestWalkableY(x: number, z: number): number | null {
  if (x < -86 || x > 84 || z < -66 || z > 68) return null;

  // 1. Check elevated decks first
  let elevatedY: number | null = null;
  for (let i = 0; i < FOREST_DECKS.length; i++) {
    const d = FOREST_DECKS[i];
    const dist = Math.hypot(x - d.cx, z - d.cz);
    if (dist <= d.outerRadius && (d.innerRadius === undefined || dist >= d.innerRadius)) {
      if (elevatedY === null || d.y > elevatedY) elevatedY = d.y;
    }
  }

  // 2. Check all 10 bridges (walkable right over water and gorges!)
  for (let i = 0; i < FOREST_BRIDGES.length; i++) {
    const by = sampleBridgeY(FOREST_BRIDGES[i], x, z);
    if (by !== null && (elevatedY === null || by > elevatedY)) {
      elevatedY = by;
    }
  }

  // 3. Check all 6 staircases
  for (let i = 0; i < FOREST_STAIRS.length; i++) {
    const sy = sampleStairY(FOREST_STAIRS[i], x, z);
    if (sy !== null && (elevatedY === null || sy > elevatedY)) {
      elevatedY = sy;
    }
  }

  if (elevatedY !== null) {
    return elevatedY;
  }

  // 4. Secret Cave interior floor (walkable inside the rocky cliff!)
  if (x >= 47 && x <= 68 && Math.abs(z - 44) <= 6.2) {
    return 1.05;
  }

  // 5. Base terrain
  const base = sampleBaseTerrain(x, z);
  if (base.inWater > 0.36) return null;

  // Block impassable sheer cliffs behind Hidden Waterfall & steep mountain rim
  if (z < -54 && x < -26) return null;
  if (base.y > 18.6) return null;

  return base.y;
}

export function getMysteryForestZoneInfo(x: number, z: number): {
  id: MysteryForestSpawnLocation;
  title: string;
  zoneName: string;
} {
  const candidates: Array<{ id: MysteryForestSpawnLocation; title: string; zoneName: string; cx: number; cz: number }> = [
    { id: 'forest_entrance', title: '01 · FOREST ENTRANCE', zoneName: 'Ancient Woodland Gateway', cx: -56, cz: 49 },
    { id: 'ancient_tree_sanctuary', title: '02 · ANCIENT TREE SANCTUARY', zoneName: 'Heart of Mystery Forest', cx: -4, cz: -26 },
    { id: 'glowing_flower_garden', title: '03 · GLOWING FLOWER GARDEN', zoneName: 'Bioluminescent Grove', cx: -18, cz: 4 },
    { id: 'hidden_waterfall', title: '04 · HIDDEN WATERFALL', zoneName: 'Secluded Cascade', cx: -46, cz: -44 },
    { id: 'wooden_cottage_village', title: '05 · WOODEN COTTAGE VILLAGE', zoneName: 'Hillside Woodland Hamlet', cx: -58, cz: -10 },
    { id: 'crystal_lake', title: '06 · CRYSTAL LAKE', zoneName: 'Luminous Forest Lake', cx: 48, cz: -8 },
    { id: 'enchanted_bridge', title: '07 · ENCHANTED BRIDGE', zoneName: 'Lantern-Lit Gorge Crossing', cx: 24, cz: 10 },
    { id: 'mushroom_valley', title: '08 · MUSHROOM VALLEY', zoneName: 'Bioluminescent Fantasy Valley', cx: -8, cz: 47 },
    { id: 'secret_cave', title: '09 · SECRET CAVE', zoneName: 'Crystal-Lit Cavern', cx: 52, cz: 44 },
    { id: 'forest_viewpoint', title: '10 · FOREST VIEWPOINT', zoneName: 'Panoramic Summit Deck', cx: 56, cz: -48 },
  ];

  let best = candidates[0];
  let bestD = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(x - c.cx, z - c.cz);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return { id: best.id, title: best.title, zoneName: best.zoneName };
}

/**
 * Helper to build a walkable bridge mesh matching a ForestBridgeDef.
 */
function buildBridgeMesh(
  b: ForestBridgeDef,
  mats: MysteryForestMaterials,
  walkTargets: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Bridge_${b.id}`;

  const pA = new THREE.Vector3(b.ax, b.ay, b.az);
  const pB = new THREE.Vector3(b.bx, b.by, b.bz);
  const len = pA.distanceTo(pB);
  const segs = Math.max(10, Math.round(len / 1.4));
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();

  const deckMat = b.style === 'stone' ? mats.stonePath : mats.plank;
  const railMat = b.style === 'stone' ? mats.mossyRock : mats.darkWood;
  const lanternMat = b.style === 'lake_arch' ? mats.crystalCyan : mats.lanternGlow;

  const getPt = (t: number) => {
    const x = THREE.MathUtils.lerp(b.ax, b.bx, t);
    const z = THREE.MathUtils.lerp(b.az, b.bz, t);
    const y = THREE.MathUtils.lerp(b.ay, b.by, t) + Math.sin(t * Math.PI) * b.archHeight;
    return new THREE.Vector3(x, y, z);
  };

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const pt0 = getPt(t0);
    const pt1 = getPt(t1);
    const mid = pt0.clone().lerp(pt1, 0.5);
    const segLen = pt0.distanceTo(pt1) + 0.14;
    dir.subVectors(pt1, pt0).normalize();
    right.crossVectors(dir, up).normalize();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(b.width, 0.28, segLen), deckMat);
    deck.position.copy(mid);
    deck.lookAt(pt1);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    walkTargets.push(deck);

    // Side railings / ropes
    const halfW = b.width * 0.48;
    for (const side of [-halfW, halfW]) {
      const railH = b.style === 'enchanted' ? 0.92 : b.style === 'rope' ? 0.85 : 0.72;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(b.style === 'stone' ? 0.28 : 0.14, b.style === 'rope' ? 0.08 : 0.16, segLen),
        b.style === 'rope' ? mats.rope : railMat
      );
      rail.position.copy(mid).addScaledVector(right, side);
      rail.position.y += railH;
      rail.lookAt(pt1.clone().addScaledVector(right, side).add(new THREE.Vector3(0, railH, 0)));
      g.add(rail);

      if (b.style === 'enchanted' || b.style === 'timber') {
        const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, segLen), mats.wood);
        midRail.position.copy(mid).addScaledVector(right, side);
        midRail.position.y += railH * 0.52;
        midRail.lookAt(pt1.clone().addScaledVector(right, side).add(new THREE.Vector3(0, railH * 0.52, 0)));
        g.add(midRail);
      }
    }

    // Structural piers / arch supports down into the riverbed or gorge
    if (i > 0 && i < segs - 1 && (i % 4 === 0 || (b.style === 'enchanted' && i % 3 === 0))) {
      const pierH = Math.max(3.5, mid.y + 4.8);
      for (const side of [-halfW * 0.82, halfW * 0.82]) {
        const pier = new THREE.Mesh(
          new THREE.CylinderGeometry(
            b.style === 'stone' ? 0.36 : 0.2,
            b.style === 'stone' ? 0.52 : 0.28,
            pierH,
            7
          ),
          b.style === 'stone' ? mats.mossyRock : mats.darkWood
        );
        pier.position.copy(mid).addScaledVector(right, side);
        pier.position.y = mid.y - pierH * 0.5;
        g.add(pier);
      }
    }

    // Lantern posts
    const lanternEvery = b.style === 'enchanted' ? 2 : 3;
    if (i % lanternEvery === 1) {
      for (const side of [-halfW, halfW]) {
        const postH = b.style === 'enchanted' ? 1.55 : 1.18;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, postH, 6), mats.darkWood);
        post.position.copy(mid).addScaledVector(right, side);
        post.position.y += postH * 0.5 + 0.1;
        g.add(post);

        const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternMat);
        lantern.position.copy(mid).addScaledVector(right, side);
        lantern.position.y += postH + 0.24;
        g.add(lantern);
      }
    }
  }

  return g;
}

/**
 * Helper to build a walkable wooden/stone staircase matching a ForestStairDef.
 */
function buildStairMesh(
  s: ForestStairDef,
  mats: MysteryForestMaterials,
  walkTargets: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Stair_${s.id}`;

  const pA = new THREE.Vector3(s.ax, s.ay, s.az);
  const pB = new THREE.Vector3(s.bx, s.by, s.bz);
  const horizLen = Math.hypot(s.bx - s.ax, s.bz - s.az);
  const steps = Math.max(8, Math.round(horizLen * 1.45));
  const dir = new THREE.Vector3(s.bx - s.ax, 0, s.bz - s.az).normalize();
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const yaw = Math.atan2(dir.x, dir.z);

  const stepDepth = horizLen / steps + 0.12;
  const stepRise = Math.abs(s.by - s.ay) / steps + 0.14;

  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = THREE.MathUtils.lerp(s.ax, s.bx, t);
    const y = THREE.MathUtils.lerp(s.ay, s.by, t);
    const z = THREE.MathUtils.lerp(s.az, s.bz, t);

    const tread = new THREE.Mesh(new THREE.BoxGeometry(s.width, stepRise, stepDepth), mats.plank);
    tread.position.set(x, y - stepRise * 0.4, z);
    tread.rotation.y = yaw;
    tread.receiveShadow = true;
    tread.castShadow = true;
    g.add(tread);
    walkTargets.push(tread);

    // Periodic railing posts & lanterns
    if (i % 4 === 0 || i === steps - 1) {
      const halfW = s.width * 0.48;
      for (const side of [-halfW, halfW]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.15, 6), mats.darkWood);
        post.position.set(x + right.x * side, y + 0.55, z + right.z * side);
        g.add(post);

        if (i % 8 === 0) {
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.lanternGlow);
          orb.position.set(x + right.x * side, y + 1.24, z + right.z * side);
          g.add(orb);
        }
      }
    }
  }

  // Continuous side stringers & handrails
  const totalDist = pA.distanceTo(pB);
  const mid = pA.clone().lerp(pB, 0.5);
  const halfW = s.width * 0.48;
  for (const side of [-halfW, halfW]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, totalDist), mats.darkWood);
    rail.position.copy(mid).addScaledVector(right, side);
    rail.position.y += 1.05;
    rail.lookAt(pB.clone().addScaledVector(right, side).add(new THREE.Vector3(0, 1.05, 0)));
    g.add(rail);
  }

  // Support stilts underneath higher sections
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    const x = THREE.MathUtils.lerp(s.ax, s.bx, t);
    const y = THREE.MathUtils.lerp(s.ay, s.by, t);
    const z = THREE.MathUtils.lerp(s.az, s.bz, t);
    const baseY = sampleBaseTerrain(x, z).y;
    const h = y - baseY;
    if (h > 0.8) {
      for (const side of [-halfW * 0.78, halfW * 0.78]) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, h + 0.6, 6), mats.darkWood);
        stilt.position.set(x + right.x * side, baseY + h * 0.5 - 0.2, z + right.z * side);
        g.add(stilt);
      }
    }
  }

  return g;
}

export function buildMysteryForestTerrain(
  textures: MysteryForestPlayableTextures,
  mats: MysteryForestMaterials,
  _boxColliders: ForestBoxCollider[],
  circleColliders: ForestCircleCollider[]
): ForestTerrainHandle {
  const group = new THREE.Group();
  group.name = 'MysteryForestTerrain';
  const walkTargets: THREE.Object3D[] = [];

  // ==================== 1. TWILIGHT-SUNSET SKY DOME & DISTANT MOUNTAINS ====================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), mats.skyShader);
  group.add(skyDome);

  const distMtnMat = new THREE.MeshStandardMaterial({
    color: 0x263258,
    roughness: 0.94,
    flatShading: true,
  });
  const distantPeaks: Array<[number, number, number, number, number]> = [
    [-125, -108, 42, 62, 1.1],
    [-75, -118, 46, 74, 2.3],
    [-20, -124, 50, 68, 3.7],
    [35, -118, 46, 82, 4.9],
    [88, -110, 52, 92, 6.2],
    [136, -92, 44, 72, 7.5],
    [-142, -55, 38, 52, 8.1],
    [144, -40, 40, 56, 9.4],
  ];
  for (const [mx, mz, mr, mh, seed] of distantPeaks) {
    const peakGeo = createAngularCragGeometry(mr, mh, seed, false);
    const peak = new THREE.Mesh(peakGeo, distMtnMat);
    peak.position.set(mx, mh * 0.34 - 4, mz);
    group.add(peak);
  }

  // ==================== 2. CONTINUOUS MULTI-LEVEL TERRAIN MESH ====================
  const terrainW = 216;
  const terrainD = 168;
  const segX = 140;
  const segZ = 112;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);

  const cGrass = new THREE.Color(0x2e763a);
  const cMoss = new THREE.Color(0x46964c);
  const cShade = new THREE.Color(0x1b4d2d);
  const cPath = new THREE.Color(0xcab28b);
  const cCliff = new THREE.Color(0x5f6466);
  const cRiverBed = new THREE.Color(0x134c60);
  const cGarden = new THREE.Color(0x427c6c);
  const cMushroom = new THREE.Color(0x3a486e);
  const tmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const s = sampleBaseTerrain(x, z);
    tPos.setY(i, s.y);

    const n = hashNoise(x * 0.35, z * 0.35);
    if (s.inWater > 0.36) {
      tmp.copy(cRiverBed);
    } else if (s.isPath) {
      tmp.copy(cPath).lerp(cMoss, 0.14);
    } else if (s.y > 11.5) {
      tmp.copy(cCliff).lerp(cMoss, clamp01(0.4 + n * 0.38));
    } else if (s.isGarden) {
      tmp.copy(cGarden).lerp(cMoss, 0.45 + n * 0.25);
    } else if (s.isMushroomZone) {
      tmp.copy(cMushroom).lerp(cGrass, 0.5 + n * 0.25);
    } else {
      tmp.copy(cGrass).lerp(n > 0 ? cMoss : cShade, Math.abs(n) * 0.65);
    }

    tColors[i * 3] = tmp.r;
    tColors[i * 3 + 1] = tmp.g;
    tColors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(
    textures.grassTex,
    textures.sandTex,
    textures.cliffTex,
    0.055
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  walkTargets.push(terrainMesh);

  // ==================== 3. CONTINUOUS MULTI-LEVEL WATER NETWORK ====================
  // 3a. Hidden Waterfall turquoise plunge pool (Y = 6.2)
  const wfPoolMesh = new THREE.Mesh(new THREE.CircleGeometry(15.5, 32), mats.waterShader);
  wfPoolMesh.rotation.x = -Math.PI / 2;
  wfPoolMesh.position.set(-46, 6.2, -44);
  group.add(wfPoolMesh);

  // 3b. Western sloped stream ribbon flowing south past Wooden Cottage Village
  const buildSlopedStream = (
    points: Array<[number, number, number]>,
    width: number
  ) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const steps = 36;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const hw = width * 0.5;
      positions.push(p.x - right.x * hw, p.y, p.z - right.z * hw);
      positions.push(p.x + right.x * hw, p.y, p.z + right.z * hw);
      uvs.push(0, t * 6, 1, t * 6);
      if (i < steps) {
        const k = i * 2;
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.waterShader);
    group.add(mesh);
  };

  // Western branch from Hidden Waterfall past Wooden Cottage Village & Garden
  buildSlopedStream(
    [
      [-43, 6.15, -36],
      [-37, 5.4, -22],
      [-35, 4.4, -6],
      [-39, 3.6, 8],
      [-51, 2.7, 20],
      [-56, 2.1, 31],
    ],
    9.2
  );

  // Northern-east branch from Hidden Waterfall outflow around Ancient Tree into Crystal Lake
  buildSlopedStream(
    [
      [-36, 6.1, -43],
      [-18, 5.2, -45],
      [4, 4.4, -40],
      [22, 3.7, -30],
      [34, 3.25, -18],
    ],
    7.4
  );

  // 3c. Crystal Lake & Upper Enchanted Bridge channel (Y = 3.2)
  const crystalLakeGeo = new THREE.PlaneGeometry(66, 46, 32, 24);
  crystalLakeGeo.rotateX(-Math.PI / 2);
  const crystalLakeMesh = new THREE.Mesh(crystalLakeGeo, mats.waterShader);
  crystalLakeMesh.position.set(46, 3.2, -4);
  group.add(crystalLakeMesh);

  // 3d. Lower Misty Waterfall Chasm & Secret Cave Stream (Y = -2.0)
  const lowerGorgeGeo = new THREE.PlaneGeometry(54, 58, 24, 24);
  lowerGorgeGeo.rotateX(-Math.PI / 2);
  const lowerGorgeMesh = new THREE.Mesh(lowerGorgeGeo, mats.waterShader);
  lowerGorgeMesh.position.set(30, -2.0, 39);
  group.add(lowerGorgeMesh);

  // ==================== 4. WATERFALL CASCADES & RISING MIST ====================
  const mistSprites: Array<{ sprite: THREE.Sprite; baseY: number; phase: number }> = [];

  const addWaterfall = (x: number, yTop: number, yBot: number, z: number, width: number, rotY: number) => {
    const h = Math.max(2, yTop - yBot);
    const geo = new THREE.PlaneGeometry(width, h, 8, 12);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = (h * 0.5 - py) / h; // 0 top -> 1 bottom
      pos.setZ(i, Math.sin(t * Math.PI * 0.5) * 2.2);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.waterfallShader);
    mesh.position.set(x, yBot + h * 0.5, z);
    mesh.rotation.y = rotY;
    group.add(mesh);

    // Rising mist puffs at plunge base
    for (let m = 0; m < 3; m++) {
      const sMat = new THREE.SpriteMaterial({
        map: mats.mistTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sMat);
      const ox = (m - 1) * (width * 0.34);
      const baseY = yBot + 1.4 + (m % 2) * 0.6;
      sp.position.set(x + Math.cos(rotY) * ox, baseY, z - Math.sin(rotY) * ox + 1.2);
      sp.scale.set(width * 0.9, width * 0.65, 1);
      group.add(sp);
      mistSprites.push({ sprite: sp, baseY, phase: x * 0.3 + m * 2.1 });
    }
  };

  // Hidden Waterfall multi-tiered cascades (Location 04)
  addWaterfall(-52, 20.5, 6.1, -54, 7.6, 0.28);
  addWaterfall(-42, 18.8, 6.1, -55, 6.4, -0.15);
  addWaterfall(-34, 15.2, 6.1, -52, 4.2, -0.45);

  // Forest Viewpoint northern cliff cascade feeding Crystal Lake
  addWaterfall(64, 15.0, 3.2, -34, 4.6, -0.65);

  // Enchanted Bridge roaring twin gorge waterfalls (Location 07)
  addWaterfall(21, 3.3, -2.2, 13.5, 7.2, 0.12);
  addWaterfall(28, 3.3, -2.2, 14.5, 6.0, -0.22);

  // ==================== 5. BUILD ALL 10 BRIDGES & 6 STAIRCASES ====================
  for (const b of FOREST_BRIDGES) {
    group.add(buildBridgeMesh(b, mats, walkTargets));
  }
  for (const s of FOREST_STAIRS) {
    group.add(buildStairMesh(s, mats, walkTargets));
  }

  // Viewpoint mid-landing wooden platform
  const midLanding = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.7, 0.36, 12), mats.plank);
  midLanding.position.set(45, 11.62, -36);
  midLanding.receiveShadow = true;
  midLanding.castShadow = true;
  group.add(midLanding);
  walkTargets.push(midLanding);

  // ==================== 6. INSTANCED DENSE FOREST TREES, PURPLE TREES & MOSSY ROCKS ====================
  const treePositions: Array<{ x: number; y: number; z: number; scale: number; purple: boolean }> = [];
  const rockPositions: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];

  // Deterministic pseudo-random scatter avoiding paths, water, bridges, and key plazas
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const clearZones: Array<[number, number, number]> = [
    [-56, 51, 13], // 01 Entrance
    [-4, -26, 16], // 02 Ancient Tree
    [-18, 4, 14], // 03 Garden
    [-46, -44, 16], // 04 Waterfall pool
    [-58, -10, 16], // 05 Village
    [48, -8, 22], // 06 Crystal Lake
    [24, 10, 15], // 07 Enchanted Bridge
    [-8, 47, 17], // 08 Mushroom Valley
    [52, 44, 14], // 09 Secret Cave
    [56, -48, 14], // 10 Viewpoint
  ];

  for (let i = 0; i < 420; i++) {
    const x = -84 + rand() * 166;
    const z = -64 + rand() * 130;
    const base = sampleBaseTerrain(x, z);
    if (base.inWater > 0.14 || base.isPath || base.y > 16.5) continue;

    let blocked = false;
    for (const [cx, cz, r] of clearZones) {
      if (Math.hypot(x - cx, z - cz) < r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Avoid bridge & stair footprints
    for (const b of FOREST_BRIDGES) {
      if (sampleBridgeY(b, x, z) !== null) {
        blocked = true;
        break;
      }
    }
    for (const s of FOREST_STAIRS) {
      if (sampleStairY(s, x, z) !== null) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const nearLakeOrGarden =
      Math.hypot(x - 48, z + 8) < 32 || Math.hypot(x + 18, z - 4) < 22;
    const purple = nearLakeOrGarden && rand() < 0.34;
    const scale = 0.85 + rand() * 0.95;
    treePositions.push({ x, y: base.y, z, scale, purple });

    if (treePositions.length <= 160 && rand() < 0.6) {
      circleColliders.push({
        id: `tree_col_${treePositions.length}`,
        x,
        z,
        radius: 0.55 * scale,
      });
    }
  }

  // Instanced Trunks
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.56, 4.6, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.bark, treePositions.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const emeraldTrees = treePositions.filter((t) => !t.purple);
  const purpleTrees = treePositions.filter((t) => t.purple);

  const canopyGeo = new THREE.DodecahedronGeometry(2.8, 1);
  canopyGeo.scale(1.12, 0.86, 1.12);
  const emeraldCanopyInst = new THREE.InstancedMesh(canopyGeo, mats.foliageEmerald, emeraldTrees.length * 2);
  emeraldCanopyInst.castShadow = true;
  const purpleCanopyInst = new THREE.InstancedMesh(canopyGeo, mats.foliagePurple, Math.max(1, purpleTrees.length * 2));

  const dummy = new THREE.Object3D();
  treePositions.forEach((t, idx) => {
    dummy.position.set(t.x, t.y - 0.15, t.z);
    dummy.rotation.set(0, idx * 1.7, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
  });

  let eIdx = 0;
  for (const t of emeraldTrees) {
    dummy.position.set(t.x, t.y + 4.4 * t.scale, t.z);
    dummy.rotation.set(0, eIdx * 0.9, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    emeraldCanopyInst.setMatrixAt(eIdx++, dummy.matrix);

    dummy.position.set(t.x + 0.9 * t.scale, t.y + 5.7 * t.scale, t.z - 0.6 * t.scale);
    dummy.scale.setScalar(t.scale * 0.72);
    dummy.updateMatrix();
    emeraldCanopyInst.setMatrixAt(eIdx++, dummy.matrix);
  }

  let pIdx = 0;
  for (const t of purpleTrees) {
    dummy.position.set(t.x, t.y + 4.2 * t.scale, t.z);
    dummy.rotation.set(0, pIdx * 1.1, 0);
    dummy.scale.setScalar(t.scale * 0.95);
    dummy.updateMatrix();
    purpleCanopyInst.setMatrixAt(pIdx++, dummy.matrix);

    dummy.position.set(t.x - 0.8 * t.scale, t.y + 5.5 * t.scale, t.z + 0.7 * t.scale);
    dummy.scale.setScalar(t.scale * 0.68);
    dummy.updateMatrix();
    purpleCanopyInst.setMatrixAt(pIdx++, dummy.matrix);
  }

  trunkInst.instanceMatrix.needsUpdate = true;
  emeraldCanopyInst.instanceMatrix.needsUpdate = true;
  purpleCanopyInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst, emeraldCanopyInst);
  if (purpleTrees.length > 0) group.add(purpleCanopyInst);

  // Scatter wet mossy boulders near waterlines and cliffs
  for (let i = 0; i < 110; i++) {
    const x = -78 + rand() * 154;
    const z = -60 + rand() * 120;
    const base = sampleBaseTerrain(x, z);
    if (base.isPath) continue;
    if (base.inWater > 0.08 && base.inWater < 0.55) {
      rockPositions.push({ x, y: base.y, z, scale: 0.7 + rand() * 1.35, rotY: rand() * Math.PI * 2 });
    }
  }
  if (rockPositions.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    rockGeo.scale(1.25, 0.78, 1.05);
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.wetRock, rockPositions.length);
    rockPositions.forEach((r, idx) => {
      dummy.position.set(r.x, r.y + 0.15, r.z);
      dummy.rotation.set(0.2, r.rotY, 0.1);
      dummy.scale.setScalar(r.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
  }

  // ==================== 7. MAGICAL FIREFLIES (GPU POINTS) ====================
  const fireflyCount = 240;
  const ffPos = new Float32Array(fireflyCount * 3);
  const ffColors = new Float32Array(fireflyCount * 3);
  const ffBaseY = new Float32Array(fireflyCount);
  const palette = [
    new THREE.Color(0xffe07a),
    new THREE.Color(0x62f8ff),
    new THREE.Color(0xd282ff),
    new THREE.Color(0x82ffb8),
  ];

  for (let i = 0; i < fireflyCount; i++) {
    const fx = -74 + rand() * 148;
    const fz = -56 + rand() * 116;
    const fy = sampleBaseTerrain(fx, fz).y + 1.4 + rand() * 6.5;
    ffPos[i * 3] = fx;
    ffPos[i * 3 + 1] = fy;
    ffPos[i * 3 + 2] = fz;
    ffBaseY[i] = fy;
    const c = palette[i % palette.length];
    ffColors[i * 3] = c.r;
    ffColors[i * 3 + 1] = c.g;
    ffColors[i * 3 + 2] = c.b;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('color', new THREE.BufferAttribute(ffColors, 3));
  const ffMat = new THREE.PointsMaterial({
    size: 0.72,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      mats.waterShader.uniforms.uTime.value = elapsed;
      mats.waterfallShader.uniforms.uTime.value = elapsed;

      for (const m of mistSprites) {
        m.sprite.position.y = m.baseY + Math.sin(elapsed * 1.1 + m.phase) * 0.55;
        (m.sprite.material as THREE.SpriteMaterial).opacity =
          0.32 + Math.sin(elapsed * 1.4 + m.phase) * 0.12;
      }

      const posAttr = ffGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        posAttr.setY(i, ffBaseY[i] + Math.sin(elapsed * 1.4 + i * 0.7) * 0.65);
      }
      posAttr.needsUpdate = true;
    },
  };
}
