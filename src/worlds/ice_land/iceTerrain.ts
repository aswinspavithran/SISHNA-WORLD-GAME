import * as THREE from 'three';
import { createAngularCragGeometry } from '../../scenes/exploreTerrain';
import type { IceLandMaterials } from './iceMaterials';
import type {
  IceBoxCollider,
  IceCircleCollider,
  IceLandPlayableTextures,
  IceLandSpawnLocation,
} from './iceTypes';

export interface IceBridgeDef {
  id: string;
  style: 'glacier' | 'ice_arch' | 'wooden_pier' | 'stone_arch';
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  archHeight: number;
  width: number;
}

export interface IceStairDef {
  id: string;
  style: 'stone_snow' | 'crystal' | 'timber';
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
  width: number;
}

export interface IceDeckDef {
  id: string;
  cx: number;
  cz: number;
  y: number;
  outerRadius: number;
  innerRadius?: number;
}

export interface IceTerrainHandle {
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
  const s1 = Math.sin(x * 0.088 + 0.9) * Math.cos(z * 0.082 - 1.2);
  const s2 = Math.sin(x * 0.19 - z * 0.16 + 1.8) * 0.5;
  const s3 = Math.cos(x * 0.34 + z * 0.31 - 0.6) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Authoritative bridges across Ice Land.
 * Both 3D geometry and sampleIceWalkableY read directly from this list.
 */
export const ICE_BRIDGES: IceBridgeDef[] = [
  // 1. Location 08 — Monumental Glacier Bridge spanning the deep misty chasm
  {
    id: 'glacier_bridge',
    style: 'glacier',
    ax: -28,
    az: 38,
    ay: 7.4,
    bx: 28,
    bz: 38,
    by: 7.4,
    archHeight: 3.0,
    width: 5.8,
  },
  // 2. Ice Castle <-> Crystal Ice Palace arched translucent ice bridge
  {
    id: 'castle_to_palace_bridge',
    style: 'ice_arch',
    ax: 16,
    az: -45,
    ay: 13.4,
    bx: 44,
    bz: -42,
    by: 12.8,
    archHeight: 2.2,
    width: 4.4,
  },
  // 3. Ice Castle South Grand Ice Bridge descending to Frozen Lake north shore
  {
    id: 'castle_south_ice_bridge',
    style: 'ice_arch',
    ax: 2,
    az: -37,
    ay: 13.2,
    bx: 2,
    bz: -21,
    by: 2.2,
    archHeight: 1.4,
    width: 4.6,
  },
  // 4. Frozen Lake East Wooden Walkway -> Central Island Pavilion
  {
    id: 'lake_east_wooden_walkway',
    style: 'wooden_pier',
    ax: 16,
    az: -6,
    ay: 1.85,
    bx: 3.8,
    bz: -8,
    by: 2.65,
    archHeight: 0.45,
    width: 3.4,
  },
  // 5. Frozen Lake West Wooden Jetty off Central Island
  {
    id: 'lake_west_wooden_jetty',
    style: 'wooden_pier',
    ax: -7.8,
    az: -8,
    ay: 2.65,
    bx: -20,
    bz: -10,
    by: 1.85,
    archHeight: 0.4,
    width: 3.0,
  },
  // 6. Location 07 — Snow Village Arched Stone Bridge over flowing alpine stream
  {
    id: 'snow_village_stone_bridge',
    style: 'stone_arch',
    ax: 50,
    az: 41,
    ay: 4.3,
    bx: 64,
    bz: 45,
    by: 4.3,
    archHeight: 1.5,
    width: 3.8,
  },
  // 7. Location 09 — Frozen Waterfall Upper Wooden Viewing Bridge
  {
    id: 'waterfall_upper_bridge',
    style: 'wooden_pier',
    ax: -70,
    az: 5,
    ay: 9.4,
    bx: -55,
    bz: 7,
    by: 9.4,
    archHeight: 0.7,
    width: 3.4,
  },
  // 8. Snowfall Arrival Village <-> Frozen Waterfall Coastal Timber Bridge
  {
    id: 'arrival_to_waterfall_bridge',
    style: 'wooden_pier',
    ax: -62,
    az: 37,
    ay: 2.8,
    bx: -58,
    bz: 23,
    by: 2.6,
    archHeight: 0.65,
    width: 3.6,
  },
];

/**
 * Authoritative elevated wooden/stone platforms and observation decks.
 */
export const ICE_DECKS: IceDeckDef[] = [
  // Location 10 — Northern Lights Viewpoint Grand Summit Platform
  {
    id: 'northern_lights_summit_deck',
    cx: -48,
    cz: -54,
    y: 21.0,
    outerRadius: 10.8,
  },
  // Location 03 — Frozen Lake Central Island Octagonal Pavilion Deck
  {
    id: 'lake_central_pavilion_deck',
    cx: -2,
    cz: -8,
    y: 2.65,
    outerRadius: 6.4,
  },
  // Location 09 — Frozen Waterfall West Upper Viewing Pavilion
  {
    id: 'waterfall_west_pavilion_deck',
    cx: -72,
    cz: 5,
    y: 9.4,
    outerRadius: 4.6,
  },
  // Location 09 — Frozen Waterfall East Upper Viewing Pavilion
  {
    id: 'waterfall_east_pavilion_deck',
    cx: -53,
    cz: 7,
    y: 9.4,
    outerRadius: 4.6,
  },
  // Location 03 — Frozen Lake NW Shoreline Gazebo
  {
    id: 'lake_nw_gazebo_deck',
    cx: -28,
    cz: -18,
    y: 2.4,
    outerRadius: 4.4,
  },
  // Location 01 — Snowfall Arrival Village Waterfront Pier Deck
  {
    id: 'arrival_harbour_pier_deck',
    cx: -62,
    cz: 65,
    y: 2.1,
    outerRadius: 7.4,
  },
];

/**
 * Authoritative staircases & sloped ramps connecting every elevation tier.
 */
export const ICE_STAIRS: IceStairDef[] = [
  // Frozen Waterfall lower pool -> Upper Viewing Pavilion
  {
    id: 'waterfall_to_upper_stair',
    style: 'timber',
    ax: -53,
    az: 19,
    ay: 2.7,
    bx: -53,
    bz: 10,
    by: 9.4,
    width: 3.8,
  },
  // Snow Mountain Trail lower climb (Upper Waterfall -> Mid Trail)
  {
    id: 'trail_climb_lower',
    style: 'stone_snow',
    ax: -54,
    az: 4,
    ay: 9.4,
    bx: -58,
    bz: -14,
    by: 12.6,
    width: 4.0,
  },
  // Snow Mountain Trail upper switchback -> Summit Approach
  {
    id: 'trail_climb_upper',
    style: 'stone_snow',
    ax: -58,
    az: -20,
    ay: 12.8,
    bx: -51,
    bz: -37,
    by: 16.5,
    width: 4.0,
  },
  // Final Summit Staircase -> Northern Lights Viewpoint Deck
  {
    id: 'summit_final_stair',
    style: 'timber',
    ax: -51,
    az: -37,
    ay: 16.5,
    bx: -48,
    bz: -44.5,
    by: 21.0,
    width: 4.4,
  },
  // Ice Sculpture Garden -> Crystal Ice Palace Grand Crystal Staircase
  {
    id: 'palace_grand_stair',
    style: 'crystal',
    ax: 60,
    az: -15,
    ay: 5.4,
    bx: 60,
    bz: -29,
    by: 12.8,
    width: 5.4,
  },
  // Snowfall Arrival Village -> Glacier Bridge West Abutment Ramp
  {
    id: 'arrival_to_glacier_west_ramp',
    style: 'stone_snow',
    ax: -46,
    az: 46,
    ay: 2.8,
    bx: -28,
    bz: 38,
    by: 7.4,
    width: 4.4,
  },
  // Glacier Bridge East Abutment -> Snow Village Ramp
  {
    id: 'glacier_east_to_village_ramp',
    style: 'stone_snow',
    ax: 28,
    az: 38,
    ay: 7.4,
    bx: 45,
    bz: 37,
    by: 4.5,
    width: 4.4,
  },
  // Snow Mountain Trail East Branch -> Frozen Lake NW Gazebo
  {
    id: 'trail_to_lake_nw_stair',
    style: 'stone_snow',
    ax: -48,
    az: -16,
    ay: 11.4,
    bx: -31,
    bz: -18,
    by: 2.4,
    width: 3.6,
  },
];

export const FROZEN_LAKE_Y = 1.5;
export const HARBOUR_WATER_Y = 0.65;
export const ALPINE_STREAM_Y = 2.65;

/**
 * Evaluates water/ice/chasm masks matching the exact Master Map geography.
 */
export function sampleIceBasins(x: number, z: number): {
  lakeMask: number;
  harborMask: number;
  chasmMask: number;
  streamMask: number;
  wfPoolMask: number;
} {
  // 1. Vast Central Frozen Lake
  const dLake = Math.hypot((x + 2) / 36, (z + 4) / 24);
  let lakeMask = 1.0 - smoothstep(0.70, 1.04, dLake);

  // Exclude Central Pavilion Island & Southern Cabin Islet
  const dCenterIsle = Math.hypot((x + 2) / 8.2, (z + 8) / 6.4);
  const dSouthIsle = Math.hypot((x - 14) / 7.2, (z - 10) / 5.4);
  const isleKeep = Math.max(
    1.0 - smoothstep(0.62, 1.04, dCenterIsle),
    1.0 - smoothstep(0.58, 1.04, dSouthIsle)
  );
  lakeMask = Math.max(0, lakeMask - isleKeep * 1.15);

  // 2. Bottom-Left Arctic Harbour Bay (below Snowfall Arrival Village)
  const dHarbor = Math.hypot((x + 68) / 34, (z - 72) / 18);
  const harborMask = 1.0 - smoothstep(0.52, 1.02, dHarbor);

  // 3. Mid-Left Frozen Waterfall Plunge Pool
  const dWfPool = Math.hypot((x + 64) / 13.5, (z - 16) / 9.5);
  const wfPoolMask = 1.0 - smoothstep(0.58, 1.04, dWfPool);

  // 4. Deep Glacial Chasm beneath Glacier Bridge (front-center)
  const dChasm = Math.hypot((x - 0) / 25, (z - 46) / 22);
  const chasmMask = 1.0 - smoothstep(0.46, 1.02, dChasm);

  // 5. Gently Flowing Unfrozen Alpine Stream meandering through Snow Village (lower-right)
  const streamZ = 43 + Math.sin((x - 40) * 0.14) * 3.8 + smoothstep(40, 82, x) * 4.5;
  const dStream = Math.abs(z - streamZ);
  const streamMask =
    (1.0 - smoothstep(2.6, 5.4, dStream)) *
    smoothstep(34, 44, x) *
    (1.0 - smoothstep(82, 95, x));

  return { lakeMask, harborMask, chasmMask, streamMask, wfPoolMask };
}

/**
 * Continuous sculpted snowy alpine terrain heightfield for the entire Ice Land open world.
 */
export function sampleIceTerrainHeight(x: number, z: number): {
  y: number;
  lakeMask: number;
  harborMask: number;
  chasmMask: number;
  streamMask: number;
  wfPoolMask: number;
  isPath: boolean;
  isRockSlope: boolean;
} {
  const n = hashNoise(x * 0.42, z * 0.42);
  const detail = hashNoise(x * 1.25, z * 1.25) * 0.85;

  // Base rolling alpine valley
  let y = 3.8 + n * 1.35 + detail * 0.32;

  // 1. Northern Lights Viewpoint soaring alpine summit (top-left)
  const dAuroraPeak = Math.hypot((x + 48) / 26, (z + 54) / 22);
  if (dAuroraPeak < 1.0) {
    y += Math.pow(1.0 - dAuroraPeak, 1.18) * 18.2 + Math.abs(detail) * 1.6;
  }
  const dAuroraPad = Math.hypot((x + 48) / 11.5, (z + 54) / 11.5);
  if (dAuroraPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 20.6, smoothstep(1.0, 0.35, dAuroraPad) * 0.92);
  }

  // 2. Snow Mountain Trail western alpine ridge (upper-left)
  const dTrail = Math.hypot((x + 60) / 24, (z + 20) / 22);
  if (dTrail < 1.0) {
    y += Math.pow(1.0 - dTrail, 1.2) * 9.8 + Math.abs(detail) * 0.9;
  }
  const dTrailPad = Math.hypot((x + 58) / 10, (z + 18) / 10);
  if (dTrailPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 12.6, smoothstep(1.0, 0.3, dTrailPad) * 0.85);
  }

  // 3. Frozen Waterfall upper cliff shelf (left-mid)
  const dWfCliff = Math.hypot((x + 64) / 22, (z - 2) / 14);
  if (dWfCliff < 1.0) {
    y += Math.pow(1.0 - dWfCliff, 1.22) * 7.2;
  }
  const dWfTopPad = Math.hypot((x + 62) / 14, (z - 5) / 7);
  if (dWfTopPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 9.2, smoothstep(1.0, 0.32, dWfTopPad) * 0.88);
  }

  // 4. Ice Castle elevated northern cliff plateau (upper-center)
  const dCastle = Math.hypot((x - 2) / 28, (z + 48) / 18);
  if (dCastle < 1.0) {
    y += Math.pow(1.0 - dCastle, 1.15) * 10.6;
  }
  const dCastlePad = Math.hypot((x - 2) / 17, (z + 48) / 12);
  if (dCastlePad < 1.0) {
    y = THREE.MathUtils.lerp(y, 13.5, smoothstep(1.0, 0.38, dCastlePad) * 0.95);
  }

  // 5. Crystal Ice Palace elevated northeast terrace (upper-right)
  const dPalace = Math.hypot((x - 60) / 28, (z + 42) / 19);
  if (dPalace < 1.0) {
    y += Math.pow(1.0 - dPalace, 1.15) * 9.8;
  }
  const dPalacePad = Math.hypot((x - 60) / 18, (z + 42) / 13);
  if (dPalacePad < 1.0) {
    y = THREE.MathUtils.lerp(y, 12.8, smoothstep(1.0, 0.38, dPalacePad) * 0.95);
  }

  // 6. Ice Sculpture Garden smooth eastern terrace (right-mid)
  const dGarden = Math.hypot((x - 62) / 22, (z + 2) / 16);
  if (dGarden < 1.0) {
    y = THREE.MathUtils.lerp(y, 5.2 + n * 0.14, smoothstep(1.0, 0.32, dGarden) * 0.92);
  }

  // 7. Snow Village cozy lower-right alpine hamlet (right-lower)
  const dVillage = Math.hypot((x - 58) / 24, (z - 36) / 18);
  if (dVillage < 1.0) {
    y = THREE.MathUtils.lerp(y, 4.4 + n * 0.22, smoothstep(1.0, 0.32, dVillage) * 0.90);
  }

  // 8. Snowfall Arrival Village gentle harbour terrace (bottom-left)
  const dArrival = Math.hypot((x + 62) / 24, (z - 52) / 16);
  if (dArrival < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.4 + n * 0.14, smoothstep(1.0, 0.3, dArrival) * 0.94);
  }

  // 9. Glacier Bridge cliff abutments on west & east sides of the chasm
  const dAbutW = Math.hypot((x + 28) / 12, (z - 38) / 11);
  const dAbutE = Math.hypot((x - 28) / 12, (z - 38) / 11);
  if (dAbutW < 1.0) y = THREE.MathUtils.lerp(y, 7.4, smoothstep(1.0, 0.28, dAbutW) * 0.92);
  if (dAbutE < 1.0) y = THREE.MathUtils.lerp(y, 7.4, smoothstep(1.0, 0.28, dAbutE) * 0.92);

  // 10. Dramatic alpine mountain ring framing the northern & outer boundaries
  const northRim = smoothstep(-58, -82, z);
  if (northRim > 0) {
    y += northRim * (18.0 + Math.abs(Math.sin(x * 0.08)) * 14.0);
  }
  const sideRim = smoothstep(82, 105, Math.abs(x));
  if (sideRim > 0) {
    y += sideRim * (12.0 + Math.abs(Math.cos(z * 0.09)) * 9.0);
  }

  // 11. Carve Frozen Lake, Arctic Harbour, Glacial Chasm, Waterfall Pool & Stream
  const b = sampleIceBasins(x, z);
  if (b.lakeMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -1.2, smoothstep(0.06, 0.78, b.lakeMask));
  }
  if (b.harborMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -2.4, smoothstep(0.05, 0.72, b.harborMask));
  }
  if (b.wfPoolMask > 0.01) {
    y = THREE.MathUtils.lerp(y, 0.2, smoothstep(0.05, 0.78, b.wfPoolMask));
  }
  if (b.chasmMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -7.2, smoothstep(0.05, 0.70, b.chasmMask));
  }
  if (b.streamMask > 0.01) {
    y = THREE.MathUtils.lerp(y, 1.4, smoothstep(0.06, 0.76, b.streamMask));
  }

  // Raise Frozen Lake's Central Island & Southern Cabin Islet above the ice
  const dCenterIsle = Math.hypot((x + 2) / 8.0, (z + 8) / 6.2);
  if (dCenterIsle < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.6, 2.55, smoothstep(1.0, 0.25, dCenterIsle)));
  }
  const dSouthIsle = Math.hypot((x - 14) / 7.0, (z - 10) / 5.2);
  if (dSouthIsle < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.6, 2.45, smoothstep(1.0, 0.25, dSouthIsle)));
  }

  // Snow-cleared cobblestone village paths
  const pathArrivalEast = Math.abs(z - (50 - (x + 62) * 0.32)) < 2.8 && x > -62 && x < -42;
  const pathVillageNorth = Math.abs(x - (60 + Math.sin(z * 0.09) * 2.5)) < 2.8 && z > 6 && z < 36;
  const pathGardenWest = Math.abs(z - (-2 + Math.sin(x * 0.08) * 1.8)) < 2.8 && x > 32 && x < 54;
  const isPath =
    b.lakeMask < 0.15 &&
    b.harborMask < 0.15 &&
    b.chasmMask < 0.15 &&
    (pathArrivalEast || pathVillageNorth || pathGardenWest);

  const isRockSlope = y > 9.0 && Math.abs(detail) > 0.26;

  return {
    y,
    lakeMask: b.lakeMask,
    harborMask: b.harborMask,
    chasmMask: b.chasmMask,
    streamMask: b.streamMask,
    wfPoolMask: b.wfPoolMask,
    isPath,
    isRockSlope,
  };
}

function sampleBridgeSurfaceY(x: number, z: number): number | null {
  let best: number | null = null;
  for (const br of ICE_BRIDGES) {
    const dx = br.bx - br.ax;
    const dz = br.bz - br.az;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    const rx = x - br.ax;
    const rz = z - br.az;
    const along = rx * ux + rz * uz;
    if (along < -1.0 || along > len + 1.0) continue;
    const perp = Math.abs(-rx * uz + rz * ux);
    if (perp > br.width * 0.5 + 0.35) continue;
    const t = clamp01(along / len);
    const y = THREE.MathUtils.lerp(br.ay, br.by, t) + Math.sin(t * Math.PI) * br.archHeight;
    if (best === null || y > best) best = y;
  }
  return best;
}

function sampleStairSurfaceY(x: number, z: number): number | null {
  let best: number | null = null;
  for (const st of ICE_STAIRS) {
    const dx = st.bx - st.ax;
    const dz = st.bz - st.az;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    const rx = x - st.ax;
    const rz = z - st.az;
    const along = rx * ux + rz * uz;
    if (along < -1.0 || along > len + 1.0) continue;
    const perp = Math.abs(-rx * uz + rz * ux);
    if (perp > st.width * 0.5 + 0.35) continue;
    const t = clamp01(along / len);
    const y = THREE.MathUtils.lerp(st.ay, st.by, t);
    if (best === null || y > best) best = y;
  }
  return best;
}

function sampleDeckSurfaceY(x: number, z: number): number | null {
  let best: number | null = null;
  for (const dk of ICE_DECKS) {
    const d = Math.hypot(x - dk.cx, z - dk.cz);
    if (d <= dk.outerRadius + 0.3 && (dk.innerRadius === undefined || d >= dk.innerRadius - 0.3)) {
      if (best === null || dk.y > best) best = dk.y;
    }
  }
  return best;
}

/**
 * Authoritative walkable Y sampler used by Sishna movement, A* NavGrid, and grounded seating.
 * Returns null when (x, z) is impassable (open Arctic harbour water, deep glacier chasm, unfrozen stream, or out-of-bounds).
 */
export function sampleIceWalkableY(x: number, z: number): number | null {
  if (x < -94 || x > 94 || z < -72 || z > 74) return null;

  // 1. Bridges, Elevated Decks & Staircases take priority (allowing walking over chasm, stream, cliffs & harbour pier)
  const deckY = sampleDeckSurfaceY(x, z);
  const bridgeY = sampleBridgeSurfaceY(x, z);
  const stairY = sampleStairSurfaceY(x, z);

  let structY: number | null = null;
  if (deckY !== null) structY = deckY;
  if (bridgeY !== null && (structY === null || bridgeY > structY)) structY = bridgeY;
  if (stairY !== null && (structY === null || stairY > structY)) structY = stairY;
  if (structY !== null) return structY;

  // 2. Sample terrain & water/chasm masks
  const t = sampleIceTerrainHeight(x, z);

  // Block open Arctic Harbour water, deep Glacier Chasm, and unfrozen Snow Village alpine stream
  if (t.harborMask > 0.36) return null;
  if (t.chasmMask > 0.32) return null;
  if (t.streamMask > 0.38) return null;

  // Frozen Lake & Waterfall Plunge Pool are WALKABLE frozen ice surfaces!
  if (t.lakeMask > 0.25 || t.wfPoolMask > 0.28) {
    return Math.max(t.y, FROZEN_LAKE_Y);
  }

  // Block extreme sheer outer mountain rim peaks
  if (t.y > 23.5) return null;

  return t.y;
}

/**
 * Returns the active Ice Land zone metadata for HUD display.
 */
export function getIceLandZoneInfo(x: number, z: number): {
  id: IceLandSpawnLocation;
  title: string;
  zoneName: string;
} {
  const zones: Array<{ id: IceLandSpawnLocation; cx: number; cz: number; title: string; zoneName: string }> = [
    { id: 'snowfall_arrival_village', cx: -62, cz: 52, title: '01 · SNOWFALL ARRIVAL VILLAGE', zoneName: 'Arctic Harbour & Sishna-World Arch' },
    { id: 'ice_castle', cx: 2, cz: -48, title: '02 · ICE CASTLE', zoneName: 'Royal Frozen Citadel' },
    { id: 'frozen_lake', cx: -2, cz: -4, title: '03 · FROZEN LAKE', zoneName: 'Cracked Blue Ice & Central Pavilion' },
    { id: 'crystal_ice_palace', cx: 60, cz: -42, title: '04 · CRYSTAL ICE PALACE', zoneName: 'Giant Crystal Dome & Terraces' },
    { id: 'snow_mountain_trail', cx: -58, cz: -20, title: '05 · SNOW MOUNTAIN TRAIL', zoneName: 'Lantern-Lit Alpine Switchbacks' },
    { id: 'ice_sculpture_garden', cx: 62, cz: -2, title: '06 · ICE SCULPTURE GARDEN', zoneName: 'Grand Ice Pegasus Gallery' },
    { id: 'snow_village', cx: 58, cz: 36, title: '07 · SNOW VILLAGE', zoneName: 'Alpine Cottages & Stone Stream Bridge' },
    { id: 'glacier_bridge', cx: 0, cz: 38, title: '08 · GLACIER BRIDGE', zoneName: 'Monumental Ice Viaduct' },
    { id: 'frozen_waterfall', cx: -64, cz: 14, title: '09 · FROZEN WATERFALL', zoneName: 'Layered Ice Cascades & Pavilions' },
    { id: 'northern_lights_viewpoint', cx: -48, cz: -54, title: '10 · NORTHERN LIGHTS VIEWPOINT', zoneName: 'Aurora Summit Observatory' },
  ];
  let best = zones[0];
  let bestD = Infinity;
  for (const zn of zones) {
    const d = Math.hypot(x - zn.cx, z - zn.cz);
    if (d < bestD) {
      bestD = d;
      best = zn;
    }
  }
  return { id: best.id, title: best.title, zoneName: best.zoneName };
}

/**
 * Builds an organic snow-laden alpine pine tree geometry for efficient GPU instancing.
 */
function createSnowPineGeometries(): {
  trunkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  snowCapGeo: THREE.BufferGeometry;
} {
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.28, 2.2, 7);
  trunkGeo.translate(0, 1.1, 0);

  // Merge 3 layered evergreen cones
  const foliageGeo = new THREE.ConeGeometry(1.75, 4.4, 9, 3);
  const fPos = foliageGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const y = fPos.getY(i);
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const ang = Math.atan2(z, x);
    const scall = 1.0 + Math.sin(ang * 7.0 + y * 1.4) * 0.14;
    fPos.setXYZ(i, x * scall, y, z * scall);
  }
  foliageGeo.translate(0, 3.6, 0);
  foliageGeo.computeVertexNormals();

  // Snow blanket cap draped over upper boughs
  const snowCapGeo = new THREE.ConeGeometry(1.52, 2.9, 9, 2);
  const sPos = snowCapGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const y = sPos.getY(i);
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    const ang = Math.atan2(z, x);
    const scall = 1.0 + Math.sin(ang * 7.0 + y * 1.4) * 0.12;
    sPos.setXYZ(i, x * scall, y, z * scall);
  }
  snowCapGeo.translate(0, 4.45, 0);
  snowCapGeo.computeVertexNormals();

  return { trunkGeo, foliageGeo, snowCapGeo };
}

/**
 * Builds all 3D terrain, water/ice planes, bridges, staircases, decks, instanced pines,
 * falling snowfall, and glacial chasm mist.
 */
export function buildIceLandTerrain(
  _textures: IceLandPlayableTextures,
  mats: IceLandMaterials,
  _boxColliders: IceBoxCollider[],
  circleColliders: IceCircleCollider[]
): IceTerrainHandle {
  const group = new THREE.Group();
  group.name = 'IceLandTerrain';
  const walkTargets: THREE.Object3D[] = [];

  // 1. Starry Arctic Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), mats.skyShader);
  group.add(skyDome);

  // 2. Sculpted Continuous Alpine Terrain Mesh
  const segX = 160;
  const segZ = 132;
  const terrainGeo = new THREE.PlaneGeometry(210, 168, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cSnow = new THREE.Color(0xc8dcf0);
  const cSnowShadow = new THREE.Color(0x7e9ec6);
  const cRock = new THREE.Color(0x3c4e6b);
  const cPath = new THREE.Color(0x7c8fa6);
  const cChasmIce = new THREE.Color(0x164a84);
  const tmpC = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const s = sampleIceTerrainHeight(x, z);
    posAttr.setY(i, s.y);

    if (s.chasmMask > 0.35) {
      tmpC.copy(cChasmIce).lerp(cRock, 0.35);
    } else if (s.isPath) {
      tmpC.copy(cPath);
    } else if (s.isRockSlope) {
      tmpC.copy(cRock).lerp(cSnowShadow, 0.28);
    } else {
      const snowMix = clamp01((s.y - 1.5) / 14.0);
      const driftShade = hashNoise(x * 0.55, z * 0.55) * 0.14;
      tmpC.copy(cSnowShadow).lerp(cSnow, clamp01(0.42 + snowMix * 0.48 + driftShade));
    }
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  walkTargets.push(terrainMesh);

  // 3. Vast Frozen Lake Surface (Custom Voronoi Cracked Translucent Ice Shader)
  const lakePlane = new THREE.Mesh(new THREE.CircleGeometry(38, 64), mats.frozenLakeIce);
  lakePlane.rotation.x = -Math.PI / 2;
  lakePlane.position.set(-2, FROZEN_LAKE_Y, -4);
  lakePlane.scale.set(1.0, 0.68, 1.0);
  lakePlane.receiveShadow = true;
  group.add(lakePlane);
  walkTargets.push(lakePlane);

  // Frozen Waterfall Plunge Pool Ice Surface
  const wfPoolPlane = new THREE.Mesh(new THREE.CircleGeometry(14, 32), mats.frozenLakeIce);
  wfPoolPlane.rotation.x = -Math.PI / 2;
  wfPoolPlane.position.set(-64, FROZEN_LAKE_Y, 16);
  wfPoolPlane.scale.set(1.0, 0.72, 1.0);
  group.add(wfPoolPlane);
  walkTargets.push(wfPoolPlane);

  // 4. Open Arctic Harbour Water (Bottom-Left Snowfall Arrival Village)
  const harborPlane = new THREE.Mesh(new THREE.PlaneGeometry(76, 42, 24, 16), mats.harborWaterShader);
  harborPlane.rotation.x = -Math.PI / 2;
  harborPlane.position.set(-68, HARBOUR_WATER_Y, 72);
  group.add(harborPlane);

  // Floating Arctic Ice Floes in the Harbour Bay
  const floeCoords: Array<[number, number, number]> = [
    [-76, 68, 2.2], [-68, 74, 2.8], [-55, 72, 1.9], [-48, 66, 2.4], [-82, 62, 2.6],
  ];
  for (const [fx, fz, fr] of floeCoords) {
    const floe = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr * 1.12, 0.28, 7), mats.frostedWhiteIce);
    floe.position.set(fx, HARBOUR_WATER_Y + 0.06, fz);
    floe.rotation.y = fx * 0.7;
    group.add(floe);
  }

  // 5. Gently Flowing Unfrozen Alpine Stream through Snow Village (Location 07)
  const streamGeo = new THREE.PlaneGeometry(54, 8.2, 42, 6);
  streamGeo.rotateX(-Math.PI / 2);
  const stPos = streamGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < stPos.count; i++) {
    const lx = stPos.getX(i);
    const wx = 60 + lx;
    const streamZ = 43 + Math.sin((wx - 40) * 0.14) * 3.8 + smoothstep(40, 82, wx) * 4.5;
    stPos.setZ(i, stPos.getZ(i) + (streamZ - 44));
  }
  streamGeo.computeVertexNormals();
  const streamMesh = new THREE.Mesh(streamGeo, mats.alpineStreamShader);
  streamMesh.position.set(60, ALPINE_STREAM_Y, 44);
  group.add(streamMesh);

  // 6. Build All Mapped Bridges (including Monumental Triple-Arch Glacier Bridge!)
  for (const br of ICE_BRIDGES) {
    const dx = br.bx - br.ax;
    const dz = br.bz - br.az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const yaw = Math.atan2(dx, dz);
    const steps = br.style === 'glacier' ? 28 : 14;

    const deckMat =
      br.style === 'glacier'
        ? mats.thickGlacierIce
        : br.style === 'ice_arch'
          ? mats.translucentArchitecturalIce
          : br.style === 'stone_arch'
            ? mats.bridgeStone
            : mats.alpineWood;

    const railMat =
      br.style === 'glacier'
        ? mats.polishedSculptureIce
        : br.style === 'ice_arch'
          ? mats.clearTransparentIce
          : br.style === 'stone_arch'
            ? mats.bridgeStone
            : mats.darkTimber;

    const segLen = len / steps;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const tm = (t0 + t1) * 0.5;
      const mx = br.ax + dx * tm;
      const mz = br.az + dz * tm;
      const y0 = THREE.MathUtils.lerp(br.ay, br.by, t0) + Math.sin(t0 * Math.PI) * br.archHeight;
      const y1 = THREE.MathUtils.lerp(br.ay, br.by, t1) + Math.sin(t1 * Math.PI) * br.archHeight;
      const my = (y0 + y1) * 0.5;
      const pitch = Math.atan2(y1 - y0, segLen);

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(br.width, br.style === 'glacier' ? 0.65 : 0.36, segLen + 0.14),
        deckMat
      );
      plank.position.set(mx, my - (br.style === 'glacier' ? 0.32 : 0.18), mz);
      plank.rotation.set(-pitch, yaw, 0, 'YXZ');
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);
      walkTargets.push(plank);

      // Left & right bridge railings
      for (const side of [-1, 1]) {
        const rx = mx - uz * side * (br.width * 0.5 - 0.18);
        const rz = mz + ux * side * (br.width * 0.5 - 0.18);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, segLen + 0.1), railMat);
        rail.position.set(rx, my + 0.48, rz);
        rail.rotation.set(-pitch, yaw, 0, 'YXZ');
        group.add(rail);

        // Hanging translucent icicles beneath Glacier Bridge & Ice Arch bridges
        if ((br.style === 'glacier' || br.style === 'ice_arch') && i % 2 === 0) {
          const icH = br.style === 'glacier' ? 2.4 + (i % 4) * 1.15 : 1.1 + (i % 3) * 0.45;
          const ic = new THREE.Mesh(new THREE.ConeGeometry(br.style === 'glacier' ? 0.28 : 0.16, icH, 5), mats.icicleIce);
          ic.rotation.x = Math.PI;
          ic.position.set(rx, my - 0.55 - icH * 0.5, rz);
          group.add(ic);
        }
      }
    }

    // Monumental Triple-Arch Glacier Ice Under-Structure & Piers for Glacier Bridge
    if (br.style === 'glacier') {
      const archCenters = [-16.5, 0, 16.5];
      for (const axOff of archCenters) {
        const archGeo = new THREE.TorusGeometry(8.0, 0.85, 8, 22, Math.PI);
        const archMesh = new THREE.Mesh(archGeo, mats.thickGlacierIce);
        archMesh.position.set(axOff, 1.8, 38);
        archMesh.scale.set(1.0, 1.05, 2.2);
        group.add(archMesh);
      }
      // Massive glacier piers descending into the abyss
      for (const px of [-24.5, -8.5, 8.5, 24.5]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 16.5, 8), mats.thickGlacierIce);
        pier.position.set(px, 0.6, 38);
        group.add(pier);
      }
    } else if (br.style === 'wooden_pier') {
      // Wooden support pilings into ice/water
      for (let p = 1; p < 5; p++) {
        const t = p / 5;
        const px = br.ax + dx * t;
        const pz = br.az + dz * t;
        const py = THREE.MathUtils.lerp(br.ay, br.by, t) + Math.sin(t * Math.PI) * br.archHeight;
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, py + 1.5, 6), mats.darkTimber);
          post.position.set(px - uz * side * (br.width * 0.44), py * 0.5 - 0.6, pz + ux * side * (br.width * 0.44));
          group.add(post);
        }
      }
    } else if (br.style === 'stone_arch') {
      // Stone arch under Snow Village bridge
      const stoneArch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.65, 8, 18, Math.PI), mats.bridgeStone);
      stoneArch.position.set((br.ax + br.bx) * 0.5, 1.4, (br.az + br.bz) * 0.5);
      stoneArch.rotation.y = yaw + Math.PI / 2;
      stoneArch.scale.set(1.0, 0.8, 2.4);
      group.add(stoneArch);
    }
  }

  // 7. Build All Mapped Staircases with Lantern-Lit Handrails
  for (const st of ICE_STAIRS) {
    const dx = st.bx - st.ax;
    const dz = st.bz - st.az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const yaw = Math.atan2(dx, dz);
    const count = Math.max(8, Math.round(len * 1.4));
    const stepMat =
      st.style === 'crystal'
        ? mats.crystallinePalaceIce
        : st.style === 'timber'
          ? mats.alpineWood
          : mats.cobbleStone;
    const railMat = st.style === 'crystal' ? mats.polishedSculptureIce : mats.darkTimber;

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const sx = st.ax + dx * t;
      const sz = st.az + dz * t;
      const sy = THREE.MathUtils.lerp(st.ay, st.by, t);
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(st.width, 0.42, len / count + 0.25),
        stepMat
      );
      tread.position.set(sx, sy - 0.21, sz);
      tread.rotation.y = yaw;
      tread.receiveShadow = true;
      group.add(tread);
      walkTargets.push(tread);

      // Periodic lantern posts along staircases
      if (i % 5 === 0 || i === count - 1) {
        for (const side of [-1, 1]) {
          const px = sx - uz * side * (st.width * 0.5 + 0.12);
          const pz = sz + ux * side * (st.width * 0.5 + 0.12);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.75, 6), railMat);
          post.position.set(px, sy + 0.85, pz);
          group.add(post);

          if (i % 10 === 0) {
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), mats.lanternGlow);
            lamp.position.set(px, sy + 1.82, pz);
            group.add(lamp);
          }
        }
      }
    }
  }

  // 8. Build Elevated Circular Wooden Decks
  for (const dk of ICE_DECKS) {
    const deckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(dk.outerRadius, dk.outerRadius * 1.03, 0.52, 16),
      mats.alpineWood
    );
    deckMesh.position.set(dk.cx, dk.y - 0.26, dk.cz);
    deckMesh.receiveShadow = true;
    group.add(deckMesh);
    walkTargets.push(deckMesh);

    // Support stilts underneath deck
    const stiltCount = 8;
    for (let i = 0; i < stiltCount; i++) {
      const ang = (i / stiltCount) * Math.PI * 2;
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.5, 6), mats.darkTimber);
      stilt.position.set(
        dk.cx + Math.cos(ang) * (dk.outerRadius - 0.8),
        dk.y - 2.4,
        dk.cz + Math.sin(ang) * (dk.outerRadius - 0.8)
      );
      group.add(stilt);
    }
  }

  // 9. Dramatic Alpine Crags & Snowy Mountain Peaks around the Rim & Trail
  const cragCoords: Array<[number, number, number, number]> = [
    [-78, -60, 14, 24], [-24, -68, 16, 28], [32, -68, 18, 30], [84, -58, 16, 26],
    [-86, -24, 12, 20], [-82, 4, 11, 16], [88, -14, 14, 22], [86, 22, 12, 18],
    [-20, 56, 8, 10], [22, 56, 8, 10],
  ];
  for (const [cx, cz, rad, ht] of cragCoords) {
    const baseY = sampleIceTerrainHeight(cx, cz).y - 1.5;
    const cragGeo = createAngularCragGeometry(rad, ht, Math.abs(cx * 3 + cz));
    const crag = new THREE.Mesh(cragGeo, mats.roughFrozenRock);
    crag.position.set(cx, baseY, cz);
    group.add(crag);

    // Snow cap on mountain summit
    const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.56, ht * 0.42, 7), mats.snowSurface);
    cap.position.set(cx, baseY + ht * 0.72, cz);
    group.add(cap);
  }

  // 10. Instanced Snow-Laden Evergreen Pine Forest (220 trees placed cleanly off paths/water/landmarks)
  const { trunkGeo, foliageGeo, snowCapGeo } = createSnowPineGeometries();
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b311e, roughness: 0.9 });
  const pineNeedleMat = new THREE.MeshStandardMaterial({ color: 0x163d32, roughness: 0.86 });

  const treeTransforms: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  const exclusionZones: Array<[number, number, number]> = [
    [-62, 52, 16], // Arrival Village
    [2, -48, 18],  // Ice Castle
    [-2, -4, 34],  // Frozen Lake
    [60, -42, 19], // Crystal Ice Palace
    [62, -2, 15],  // Ice Sculpture Garden
    [58, 36, 15],  // Snow Village
    [0, 38, 28],   // Glacier Bridge & Chasm
    [-64, 14, 14], // Frozen Waterfall
    [-48, -54, 13],// Northern Lights Viewpoint
    [-58, -18, 9], // Mountain Trail center
  ];

  for (let i = 0; i < 420 && treeTransforms.length < 220; i++) {
    const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1);
    const rz = ((Math.sin(i * 78.233 + 1.7) * 29751.1234) % 1);
    const tx = (Math.abs(rx) * 2 - 1) * 86;
    const tz = (Math.abs(rz) * 2 - 1) * 66;

    let blocked = false;
    for (const [ex, ez, er] of exclusionZones) {
      if (Math.hypot(tx - ex, tz - ez) < er) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const h = sampleIceTerrainHeight(tx, tz);
    if (h.lakeMask > 0.1 || h.harborMask > 0.1 || h.chasmMask > 0.1 || h.streamMask > 0.1 || h.isPath || h.y > 19.5) {
      continue;
    }

    const sc = 0.72 + (i % 7) * 0.12;
    treeTransforms.push({ x: tx, y: h.y - 0.15, z: tz, scale: sc, rot: (i * 1.9) % (Math.PI * 2) });
    if (treeTransforms.length <= 120) {
      circleColliders.push({ id: `pine_${i}`, x: tx, z: tz, radius: 0.75 * sc });
    }
  }

  // Also add scenic frosted pines on Frozen Lake's Southern Islet
  const isletPines: Array<[number, number, number]> = [
    [10.5, 11.2, 0.72], [17.8, 9.4, 0.85], [15.2, 13.6, 0.68], [11.4, 7.6, 0.64],
  ];
  for (const [px, pz, ps] of isletPines) {
    const py = sampleIceTerrainHeight(px, pz).y;
    treeTransforms.push({ x: px, y: py - 0.1, z: pz, scale: ps, rot: px });
  }

  const instTrunks = new THREE.InstancedMesh(trunkGeo, pineTrunkMat, treeTransforms.length);
  const instFoliage = new THREE.InstancedMesh(foliageGeo, pineNeedleMat, treeTransforms.length);
  const instSnow = new THREE.InstancedMesh(snowCapGeo, mats.snowSurface, treeTransforms.length);
  const dummy = new THREE.Object3D();

  treeTransforms.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(0, tr.rot, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();
    instTrunks.setMatrixAt(idx, dummy.matrix);
    instFoliage.setMatrixAt(idx, dummy.matrix);
    instSnow.setMatrixAt(idx, dummy.matrix);
  });
  instTrunks.instanceMatrix.needsUpdate = true;
  instFoliage.instanceMatrix.needsUpdate = true;
  instSnow.instanceMatrix.needsUpdate = true;
  group.add(instTrunks, instFoliage, instSnow);

  // 11. Gentle Falling Snowfall Particle System
  const snowCount = 900;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 185;
    snowPositions[i * 3 + 1] = 2 + Math.random() * 44;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 150;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: mats.snowFlakeTex,
    color: 0xd8ecff,
    size: 0.42,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  group.add(snowPoints);

  // 12. Drifting Glacial Gorge Mist beneath Glacier Bridge
  const mistSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const spMat = new THREE.SpriteMaterial({
      map: mats.mistTex,
      color: 0x7ac8ee,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(spMat);
    sp.position.set(-18 + i * 5.2, -1.8 + (i % 3) * 1.1, 41 + Math.sin(i) * 4.5);
    sp.scale.set(16, 8, 1);
    group.add(sp);
    mistSprites.push(sp);
  }

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      mats.frozenLakeIce.uniforms.uTime.value = elapsed;
      mats.layeredWaterfallIce.uniforms.uTime.value = elapsed;
      mats.harborWaterShader.uniforms.uTime.value = elapsed;
      mats.alpineStreamShader.uniforms.uTime.value = elapsed;
      for (const a of mats.auroraShaders) {
        a.uniforms.uTime.value = elapsed;
      }

      // Gentle falling snow drift
      const pos = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let y = pos.getY(i) - 0.045;
        let x = pos.getX(i) + Math.sin(elapsed * 0.6 + i) * 0.015;
        if (y < 0.8) {
          y = 44;
          x = ((i * 37.3) % 185) - 92.5;
        }
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;

      // Subtle gorge mist drift
      for (let i = 0; i < mistSprites.length; i++) {
        mistSprites[i].position.x = -18 + i * 5.2 + Math.sin(elapsed * 0.25 + i) * 2.4;
      }
    },
  };
}
