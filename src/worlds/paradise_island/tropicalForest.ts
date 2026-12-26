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
  createRopeBoundPost,
  createWaterfallBench,
} from './waterfallValleyStructures';
import {
  buildForestBridge,
  buildForestEntranceGate,
  buildForestGazebo,
  buildOctagonalViewingPlatform,
  buildPathwayLanternLamp,
  buildTrailDirectionSignpost,
  type ForestBridgeSpec,
} from './tropicalForestStructures';

/**
 * TROPICAL FOREST — Geographical Anchor & Elevation Constants
 * Positioned in the Northeast / Upper-Right rainforest zone of Paradise Island
 * (X in [+25 .. +112], Z in [-162 .. -78]), directly East of Waterfall Valley,
 * matching Reference 1 (Master Map) and Reference 2 (Close-up Aerial Map).
 */
export const TF_ENTRANCE_Y = 3.65;
export const TF_CLEARING_Y = 5.40;
export const TF_VIEWPOINT_Y = 10.60;
export const TF_GAZEBO_Y = 6.20;
export const TF_SE_CLEARING_Y = 4.20;

/** Default player spawn when entering Tropical Forest directly from Paradise Island World Map. */
export const TROPICAL_FOREST_SPAWN = {
  x: 31.6,
  z: -110.5,
  rotY: Math.PI * 0.54, // Facing East-Northeast directly through the "TROPICAL FOREST" Entrance Gate!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface ForestPathDef {
  id: string;
  halfWidth: number;
  style: 'soil' | 'stone_steps' | 'wood_stairs';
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

function defineForestPath(
  id: string,
  halfWidth: number,
  style: 'soil' | 'stone_steps' | 'wood_stairs',
  points: [number, number, number][],
  opts?: { steps?: number; hasRopeRailings?: boolean }
): ForestPathDef {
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
 * Mapped Wooden Bridges across the Tropical Forest Stream (Reference 2 & Reference 3 #2, #3).
 */
export const FOREST_MAIN_BRIDGE: ForestBridgeSpec = {
  name: 'TropicalForestMainWalkingBridge',
  startX: 42.5,
  startZ: -113.5,
  endX: 52.5,
  endZ: -115.2,
  startY: 4.10,
  endY: 4.60,
  archH: 0.62,
  halfW: 1.55,
  segments: 14,
  pilingBottomY: 1.15,
  pilingIndices: [4, 10],
  railingStyle: 'rope',
};

export const FOREST_SMALL_STREAM_BRIDGE: ForestBridgeSpec = {
  name: 'TropicalForestSmallStreamBridge',
  startX: 43.2,
  startZ: -124.2,
  endX: 51.6,
  endZ: -124.8,
  startY: 4.95,
  endY: 5.38,
  archH: 0.44,
  halfW: 1.32,
  segments: 10,
  pilingBottomY: 2.15,
  pilingIndices: [3, 7],
  railingStyle: 'timber',
};

/**
 * Octagonal Wooden Viewing Platform / Observation Deck (Reference 3 #4).
 */
export const FOREST_VIEWPOINT = {
  id: 'tf_viewing_platform',
  x: 57.0,
  y: TF_VIEWPOINT_Y,
  z: -139.2,
  radius: 3.55,
};

/**
 * Small Thatched Shelter / Forest Gazebo (Reference 3 #9).
 */
export const FOREST_GAZEBO = {
  id: 'tf_forest_gazebo',
  x: 77.5,
  y: TF_GAZEBO_Y,
  z: -123.5,
  radius: 2.75,
  rotY: -0.65,
};

/**
 * Complete continuous walking-trail network seamlessly connecting Waterfall Valley's
 * East Bridge Landing Plaza (22.8, 3.35, -113.0) through the Forest Entrance Gate,
 * Main & Small Stream Bridges, Central Clearing, Wooden Staircase to the Viewing Platform,
 * Stone Steps to the Forest Gazebo, and the Sunlit Southeast Forest Clearing.
 */
export const FOREST_PATHS: ForestPathDef[] = [
  // 1. Waterfall Valley -> Forest Entrance Gate -> Main Wooden Bridge West Abutment
  defineForestPath(
    'tf_waterfall_connector',
    1.95,
    'soil',
    [
      [22.8, 3.35, -113.0],
      [27.5, 3.45, -112.2],
      [31.8, 3.55, -111.6],
      [35.5, TF_ENTRANCE_Y, -111.4],
      [39.0, 3.86, -112.4],
      [42.5, 4.10, -113.5],
    ],
    { steps: 40, hasRopeRailings: false }
  ),
  // 2. Main Wooden Bridge East Abutment -> Central Sunlit Forest Clearing
  defineForestPath(
    'tf_main_central_trail',
    1.85,
    'soil',
    [
      [52.5, 4.60, -115.2],
      [57.2, 5.02, -115.9],
      [62.0, TF_CLEARING_Y, -116.5],
    ],
    { steps: 24, hasRopeRailings: true }
  ),
  // 3. Central Clearing -> Mid-Slope Trail Junction -> Wooden Staircase up to Octagonal Viewing Platform!
  defineForestPath(
    'tf_viewpoint_lower_approach',
    1.75,
    'soil',
    [
      [62.0, TF_CLEARING_Y, -116.5],
      [61.2, 5.92, -119.3],
      [60.4, 6.42, -122.0],
    ],
    { steps: 18, hasRopeRailings: false }
  ),
  defineForestPath(
    'tf_viewpoint_wood_stairs',
    1.62,
    'wood_stairs',
    [
      [60.4, 6.42, -122.0],
      [59.4, 7.65, -126.8],
      [58.2, 9.05, -131.6],
      [57.2, TF_VIEWPOINT_Y, -136.0],
    ],
    { steps: 34, hasRopeRailings: true }
  ),
  // 4. Secondary North Loop: Mid-Slope Junction -> Small Stream Bridge East Abutment
  defineForestPath(
    'tf_stream_bridge_east_link',
    1.65,
    'stone_steps',
    [
      [60.4, 6.42, -122.0],
      [56.2, 5.88, -123.6],
      [51.6, 5.38, -124.8],
    ],
    { steps: 22, hasRopeRailings: false }
  ),
  // 5. Secondary West Stream Return: Small Stream Bridge West Abutment -> Entrance Trail Loop!
  defineForestPath(
    'tf_stream_bridge_west_return',
    1.65,
    'soil',
    [
      [43.2, 4.95, -124.2],
      [39.2, 4.55, -121.2],
      [37.8, 4.15, -116.8],
      [39.0, 3.86, -112.4],
    ],
    { steps: 28, hasRopeRailings: true }
  ),
  // 6. Stone Steps Trail: Central Clearing -> Small Thatched Forest Gazebo
  defineForestPath(
    'tf_east_gazebo_stone_steps',
    1.72,
    'stone_steps',
    [
      [62.0, TF_CLEARING_Y, -116.5],
      [67.4, 5.72, -118.6],
      [72.6, 6.02, -121.2],
      [77.5, TF_GAZEBO_Y, -123.5],
    ],
    { steps: 30, hasRopeRailings: false }
  ),
  // 7. Sunlit Southeast Exploration Trail: Central Clearing -> Southeast Forest Clearing
  defineForestPath(
    'tf_southeast_trail',
    1.78,
    'soil',
    [
      [62.0, TF_CLEARING_Y, -116.5],
      [68.4, 5.05, -110.6],
      [75.0, 4.62, -104.2],
      [81.5, TF_SE_CLEARING_Y, -98.0],
    ],
    { steps: 34, hasRopeRailings: false }
  ),
  // 8. East Ridge Loop connecting Forest Gazebo -> Southeast Forest Clearing!
  defineForestPath(
    'tf_east_ridge_loop',
    1.65,
    'soil',
    [
      [77.5, TF_GAZEBO_Y, -123.5],
      [82.4, 5.55, -116.0],
      [83.6, 4.85, -107.2],
      [81.5, TF_SE_CLEARING_Y, -98.0],
    ],
    { steps: 32, hasRopeRailings: false }
  ),
];

export const FOREST_CLEARINGS: { x: number; y: number; z: number; r: number }[] = [
  { x: 39.0, y: 3.86, z: -112.4, r: 2.3 },          // Post-Gate Loop Junction
  { x: 62.0, y: TF_CLEARING_Y, z: -116.5, r: 4.1 }, // Central Sunlit Forest Clearing
  { x: 60.4, y: 6.42, z: -122.0, r: 2.3 },          // Mid-Slope Stair & Stream Junction
  { x: 81.5, y: TF_SE_CLEARING_Y, z: -98.0, r: 4.2 }, // Southeast Sunlit Forest Clearing
];

function sampleForestBridgeY(x: number, z: number, spec: ForestBridgeSpec): number | null {
  const dx = spec.endX - spec.startX;
  const dz = spec.endZ - spec.startZ;
  const lenSq = dx * dx + dz * dz;
  const t = ((x - spec.startX) * dx + (z - spec.startZ) * dz) / lenSq;
  if (t < -0.04 || t > 1.04) return null;
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const px = spec.startX + dx * tc;
  const pz = spec.startZ + dz * tc;
  if (Math.hypot(x - px, z - pz) > spec.halfW - 0.12) return null;
  return THREE.MathUtils.lerp(spec.startY, spec.endY, tc) + Math.sin(tc * Math.PI) * spec.archH;
}

function sampleNearestForestPathGrade(x: number, z: number): { dist: number; y: number; onPath: boolean } {
  let bestD = Infinity;
  let bestY = TF_CLEARING_Y;
  let onPath = false;

  for (let i = 0; i < FOREST_CLEARINGS.length; i++) {
    const cl = FOREST_CLEARINGS[i];
    const d = Math.hypot(x - cl.x, z - cl.z) - cl.r;
    if (d < bestD) {
      bestD = d;
      bestY = cl.y;
      if (d <= 0) onPath = true;
    }
  }

  for (let p = 0; p < FOREST_PATHS.length; p++) {
    const path = FOREST_PATHS[p];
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
 * Unified walkable elevation query across ALL of Tropical Forest:
 * Main Walking Bridge, Small Stream Bridge, Octagonal Viewing Platform,
 * Thatched Forest Gazebo, Wooden Staircase, Stone Steps, Clearings, and Forest Trails.
 */
export function sampleTropicalForestWalkableY(x: number, z: number): number | null {
  if (x < 21.5 || x > 98.0 || z > -86.0 || z < -152.0) return null;

  const mainBr = sampleForestBridgeY(x, z, FOREST_MAIN_BRIDGE);
  if (mainBr !== null) return mainBr;

  const smallBr = sampleForestBridgeY(x, z, FOREST_SMALL_STREAM_BRIDGE);
  if (smallBr !== null) return smallBr;

  // Octagonal Viewing Platform deck
  if (Math.hypot(x - FOREST_VIEWPOINT.x, z - FOREST_VIEWPOINT.z) <= FOREST_VIEWPOINT.radius - 0.18) {
    return FOREST_VIEWPOINT.y;
  }

  // Thatched Forest Gazebo floor
  if (Math.hypot(x - FOREST_GAZEBO.x, z - FOREST_GAZEBO.z) <= FOREST_GAZEBO.radius - 0.12) {
    return FOREST_GAZEBO.y + 0.12;
  }

  const pg = sampleNearestForestPathGrade(x, z);
  if (pg.onPath) return pg.y;

  return null;
}

export function getTropicalForestZoneName(x: number, z: number): string | null {
  if (x < 26.5 || x > 106.0 || z > -84.0 || z < -158.0) return null;

  if (sampleForestBridgeY(x, z, FOREST_MAIN_BRIDGE) !== null) {
    return 'Tropical Forest · Main Wooden Bridge';
  }
  if (sampleForestBridgeY(x, z, FOREST_SMALL_STREAM_BRIDGE) !== null) {
    return 'Tropical Forest · Upper Stream Bridge';
  }
  if (Math.hypot(x - FOREST_VIEWPOINT.x, z - FOREST_VIEWPOINT.z) <= FOREST_VIEWPOINT.radius + 0.4) {
    return 'Tropical Forest · Canopy Viewing Platform';
  }
  if (Math.hypot(x - FOREST_GAZEBO.x, z - FOREST_GAZEBO.z) <= FOREST_GAZEBO.radius + 0.6) {
    return 'Tropical Forest · Thatched Resting Gazebo';
  }
  if (Math.hypot(x - 35.5, z + 111.4) <= 4.5) {
    return 'Tropical Forest · Entrance Gate';
  }
  if (Math.hypot(x - 62.0, z + 116.5) <= 5.0) {
    return 'Tropical Forest · Central Sunlit Clearing';
  }
  if (Math.hypot(x - 81.5, z + 98.0) <= 5.5) {
    return 'Tropical Forest · Southeast Coastal Clearing';
  }
  if (z < -123 && x > 54 && x < 63) {
    return 'Tropical Forest · Canopy Staircase';
  }
  return 'Tropical Forest · Jungle Nature Trail';
}

/**
 * Seamless terrain height contribution for Tropical Forest (X > 26, Z < -78):
 * Sculpted rainforest slopes rising toward the north canopy ridge, carved forest stream
 * channel with upper & lower rock pools, gentle transition into Waterfall Valley on the West,
 * and sloping northeast coastal headland down to the turquoise sea!
 */
export function blendTropicalForestTerrainY(x: number, z: number, baseY: number): number {
  if (x < 21.5 || z > -76.0) return baseY;

  const maskX =
    THREE.MathUtils.smoothstep(x, 25.0, 33.5) *
    (1.0 - THREE.MathUtils.smoothstep(x, 94.0, 114.0));
  const maskZ =
    THREE.MathUtils.smoothstep(-z, 78.0, 92.0) *
    (1.0 - THREE.MathUtils.smoothstep(-z, 148.0, 166.0));
  const mask = maskX * maskZ;

  // Base undulating rainforest hill rising toward North-Central canopy ridge
  const northSlope = THREE.MathUtils.clamp((-z - 94.0) / 52.0, 0, 1);
  let forestY = 3.4 + northSlope * 5.6;

  // Elevated rainforest hill peak around the Viewing Platform & North Canopy (X~57..74, Z~-136..-148)
  const dCanopyHill = Math.hypot((x - 62.0) / 22.0, (z + 139.0) / 14.0);
  if (dCanopyHill < 1.2) {
    forestY += Math.pow(1.0 - dCanopyHill / 1.2, 1.35) * 2.4;
  }

  // Organic rainforest floor undulations
  forestY +=
    Math.sin(x * 0.19 + z * 0.17) * 0.55 +
    Math.cos(x * 0.31 - z * 0.24) * 0.34;

  // Northeast coastal taper dropping down to white-sand shoreline & turquoise ocean (Ref 2 top-right!)
  const coastDist = (x - 84.0) * 0.72 + (-z - 122.0) * 0.68;
  if (coastDist > 4.0) {
    const tCoast = THREE.MathUtils.smoothstep(coastDist, 4.0, 26.0);
    forestY = THREE.MathUtils.lerp(forestY, -1.15, tCoast);
  }

  // Carve Forest Stream Channel flowing North -> South around X ≈ 47.4, Z in [-135 .. -99]
  const streamCenterX = 47.4 + Math.sin(z * 0.14) * 1.4;
  const distStreamX = Math.abs(x - streamCenterX);
  const inStreamZ =
    THREE.MathUtils.smoothstep(-z, 97.0, 102.0) *
    (1.0 - THREE.MathUtils.smoothstep(-z, 132.0, 138.0));
  if (distStreamX < 5.6 && inStreamZ > 0.01) {
    const carve = (1.0 - THREE.MathUtils.smoothstep(distStreamX, 1.8, 5.6)) * inStreamZ;
    const streamBedY = THREE.MathUtils.lerp(0.85, 3.35, THREE.MathUtils.clamp((-z - 101.0) / 31.0, 0, 1));
    forestY = THREE.MathUtils.lerp(forestY, streamBedY, carve);
  }

  // Keep terrain cleanly below the elevated Octagonal Viewing Platform so it stands on timber stilts!
  const dView = Math.hypot(x - FOREST_VIEWPOINT.x, z - FOREST_VIEWPOINT.z);
  if (dView < FOREST_VIEWPOINT.radius + 4.2) {
    const vBlend = 1.0 - THREE.MathUtils.smoothstep(dView, FOREST_VIEWPOINT.radius * 0.6, FOREST_VIEWPOINT.radius + 4.2);
    forestY = THREE.MathUtils.lerp(forestY, TF_VIEWPOINT_Y - 2.4, vBlend);
  }

  const dGaz = Math.hypot(x - FOREST_GAZEBO.x, z - FOREST_GAZEBO.z);
  if (dGaz < 4.4) {
    const gBlend = 1.0 - THREE.MathUtils.smoothstep(dGaz, 2.2, 4.4);
    forestY = THREE.MathUtils.lerp(forestY, FOREST_GAZEBO.y - 0.14, gBlend);
  }

  let outY = mask > 0.001 ? THREE.MathUtils.lerp(baseY, forestY, mask) : baseY;

  // ALWAYS grade cleanly underneath all forest paths & Waterfall Valley junction (even in X=[22..33]!)
  const pg = sampleNearestForestPathGrade(x, z);
  if (pg.dist < 2.8) {
    const pBlend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.15, 2.8);
    outY = THREE.MathUtils.lerp(outY, pg.y - 0.16, pBlend);
  }

  return outY;
}

/**
 * Rich natural vertex coloring for Tropical Forest ground (Reference 4 #3):
 * dark forest soil, fallen leaf litter, mossy ground patches, grassy clearings,
 * wet stream pebbles, weathered granite, and northeast coastal sand!
 */
export function sampleTropicalForestTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x < 28.0 || x > 114.0 || z > -82.0 || z < -164.0) return false;

  const cDarkSoil = new THREE.Color(0x4d3724);
  const cFallenLeaves = new THREE.Color(0x7c542d);
  const cMossFloor = new THREE.Color(0x366e26);
  const cLushGrass = new THREE.Color(0x4f8a2e);
  const cDeepJungle = new THREE.Color(0x1f4b1d);
  const cStreamBed = new THREE.Color(0x44a6a2);
  const cCoastalSand = new THREE.Color(0xead6b3);
  const cGranite = new THREE.Color(0x807970);

  const n1 = Math.sin(x * 0.27 + z * 0.23) * 0.5 + 0.5;
  const n2 = Math.cos(x * 0.43 - z * 0.37) * 0.5 + 0.5;

  // Northeast coastal beach & turquoise seabed edge
  if (y < 0.05) {
    out.copy(cStreamBed).lerp(cCoastalSand, THREE.MathUtils.clamp((y + 0.9) / 0.95, 0, 1));
    return true;
  }
  if (y < 1.15 && x > 86.0) {
    out.copy(cCoastalSand).lerp(cLushGrass, THREE.MathUtils.clamp((y - 0.35) / 0.8, 0, 1));
    return true;
  }

  // Wet rocky forest stream bed
  const streamCenterX = 47.4 + Math.sin(z * 0.14) * 1.4;
  if (Math.abs(x - streamCenterX) < 3.6 && z < -99 && z > -135 && y < 3.6) {
    out.copy(cStreamBed).lerp(cGranite, 0.28 + n2 * 0.22);
    return true;
  }

  // Near trails & clearings: warm forest soil + fallen leaves + mossy grass blend
  const pg = sampleNearestForestPathGrade(x, z);
  if (pg.dist < 3.2) {
    const soilT = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.2, 3.2);
    out.copy(cMossFloor).lerp(cDarkSoil, soilT * 0.65).lerp(cFallenLeaves, n2 * 0.32 * soilT);
    return true;
  }

  // Natural varied forest canopy floor (never uniform flat green!)
  out.copy(cMossFloor).lerp(cDeepJungle, n1 * 0.55);
  if (n2 > 0.64) {
    out.lerp(cDarkSoil, 0.28).lerp(cFallenLeaves, 0.22);
  } else if (n2 < 0.30) {
    out.lerp(cLushGrass, 0.36);
  }
  if (y > 11.2) {
    out.lerp(cGranite, THREE.MathUtils.clamp((y - 11.2) / 5.5, 0.12, 0.55));
  }
  return true;
}

/**
 * Builds a realistic natural soil forest path, stone-stepped trail, or wooden slope staircase
 * with rustic rope-and-post railings where mapped (Reference 3 #5, #6, #10, #12).
 */
function buildForestPathMesh(path: ForestPathDef, mats: HarbourMaterialPalette): THREE.Group {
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

    const cIn = hw - 0.04;
    const cOut = hw + 0.28;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.04, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.40, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.04, s[i].z + nz * cIn,
      s[i].x + nx * cOut, y - 0.40, s[i].z + nz * cOut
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
      : path.style === 'stone_steps'
        ? mats.coastalPathStone
        : mats.forestSoilPath;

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
    path.style === 'wood_stairs' ? mats.darkTeak : mats.mossRockMat
  );
  curbMesh.receiveShadow = true;
  g.add(curbMesh);

  // Wooden Staircase treads (Reference 3 #5)
  if (path.style === 'wood_stairs') {
    const treadGeo = new THREE.BoxGeometry(hw * 1.92, 0.16, 0.42);
    for (let i = 1; i < n - 1; i += 2) {
      const pt = s[i];
      const tread = new THREE.Mesh(treadGeo, mats.warmTimber);
      tread.position.set(pt.x, pt.y + 0.04, pt.z);
      tread.rotation.y = Math.atan2(pt.tx, pt.tz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      g.add(tread);
    }
  }

  // Stone Steps treads (Reference 3 #6)
  if (path.style === 'stone_steps') {
    const stepGeo = new THREE.BoxGeometry(hw * 1.84, 0.18, 0.50);
    for (let i = 3; i < n - 3; i += 3) {
      const pt = s[i];
      const step = new THREE.Mesh(stepGeo, mats.stonePillar);
      step.position.set(pt.x, pt.y + 0.03, pt.z);
      step.rotation.y = Math.atan2(pt.tx, pt.tz);
      step.receiveShadow = true;
      g.add(step);
    }
  }

  // Rustic Wooden Posts with Draped Rope Safety Railings (Reference 3 #10)
  if (path.hasRopeRailings) {
    const step = 5;
    for (let i = 3; i <= n - 4; i += step) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      for (const side of [-1, 1]) {
        const px = pt.x + nx * side * (hw + 0.08);
        const pz = pt.z + nz * side * (hw + 0.08);
        const post = createRopeBoundPost(0.96, mats, 0.14, true);
        post.position.set(px, pt.y + 0.01, pz);
        g.add(post);

        if (i + step <= n - 4) {
          const pt2 = s[i + step];
          const nx2 = -pt2.tz;
          const nz2 = pt2.tx;
          const px2 = pt2.x + nx2 * side * (hw + 0.08);
          const pz2 = pt2.z + nz2 * side * (hw + 0.08);
          for (const hOff of [0.80, 0.44]) {
            const curve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(px, pt.y + hOff, pz),
              new THREE.Vector3((px + px2) * 0.5, (pt.y + pt2.y) * 0.5 + hOff - 0.13, (pz + pz2) * 0.5),
              new THREE.Vector3(px2, pt2.y + hOff, pz2),
            ]);
            const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 7, 0.032, 6, false), mats.ropeMat);
            g.add(rope);
          }
        }
      }
    }
  }

  return g;
}

export interface TropicalForestBuildResult {
  group: THREE.Group;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, realistic, fully playable TROPICAL FOREST destination
 * seamlessly connected East/Northeast of Waterfall Valley in Paradise Island!
 */
export function buildTropicalForestEnvironment(
  mats: HarbourMaterialPalette,
  valleyWaterfallMat: THREE.ShaderMaterial,
  valleyWaterMat: THREE.ShaderMaterial,
  sampleTerrainY: (x: number, z: number) => number
): TropicalForestBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_TropicalForest';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const mistClouds: THREE.Mesh[] = [];

  // =========================================================================
  // 1. FOREST TRAIL NETWORK, CLEARINGS, WOODEN STAIRCASE & STONE STEPS
  // =========================================================================
  const pathGroup = new THREE.Group();
  pathGroup.name = 'TropicalForestTrails';

  for (const cl of FOREST_CLEARINGS) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(cl.r, cl.r + 0.35, 0.24, 22),
      mats.forestSoilPath
    );
    disc.position.set(cl.x, cl.y - 0.09, cl.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }

  for (const pathDef of FOREST_PATHS) {
    pathGroup.add(buildForestPathMesh(pathDef, mats));
  }
  group.add(pathGroup);

  // =========================================================================
  // 2. ALL MAPPED STRUCTURES (Reference 3 Architecture Collage)
  // =========================================================================
  const structGroup = new THREE.Group();
  structGroup.name = 'TropicalForestStructures';

  // 2A. Forest Entrance Gate ("TROPICAL FOREST" carved wood sign + 4 hanging lanterns)
  structGroup.add(
    buildForestEntranceGate(
      35.5,
      TF_ENTRANCE_Y,
      -111.4,
      Math.atan2(11.7, -3.1),
      mats,
      circleColliders
    )
  );

  // 2B. Wooden Walking Bridge (Main Trail) & Small Stream Bridge
  structGroup.add(buildForestBridge(FOREST_MAIN_BRIDGE, mats));
  structGroup.add(buildForestBridge(FOREST_SMALL_STREAM_BRIDGE, mats));

  // 2C. Octagonal Wooden Viewing Platform / Observation Deck
  structGroup.add(
    buildOctagonalViewingPlatform(
      FOREST_VIEWPOINT.id,
      FOREST_VIEWPOINT.x,
      FOREST_VIEWPOINT.y,
      FOREST_VIEWPOINT.z,
      FOREST_VIEWPOINT.radius,
      5.5,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2D. Small Thatched Shelter / Forest Gazebo (with 2 interactive benches)
  structGroup.add(
    buildForestGazebo(
      FOREST_GAZEBO.id,
      FOREST_GAZEBO.x,
      FOREST_GAZEBO.y,
      FOREST_GAZEBO.z,
      FOREST_GAZEBO.rotY,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2E. Trail Direction Signposts (Reference 3 #7)
  structGroup.add(
    buildTrailDirectionSignpost(
      'tf_sign_central',
      'Central Clearing Trail Signpost',
      64.8,
      TF_CLEARING_Y - 0.06,
      -114.2,
      -0.65,
      ['← WATERFALL', 'VIEWPOINT ↑', 'FOREST TRAIL →'],
      mats,
      circleColliders,
      interactables
    )
  );
  structGroup.add(
    buildTrailDirectionSignpost(
      'tf_sign_se_clearing',
      'Southeast Forest Trail Signpost',
      84.2,
      TF_SE_CLEARING_Y - 0.06,
      -96.4,
      -0.85,
      ['← WATERFALL', 'GAZEBO LOOP ↑', 'COASTAL RIDGE →'],
      mats,
      circleColliders,
      interactables
    )
  );

  // 2F. Interactive Resting Benches along clearings (Reference 3 #8)
  structGroup.add(
    createWaterfallBench(
      'tf_bench_central',
      'Central Forest Clearing Bench',
      59.6,
      TF_CLEARING_Y,
      -113.5,
      0.35,
      mats,
      circleColliders,
      interactables
    )
  );
  structGroup.add(
    createWaterfallBench(
      'tf_bench_se_clearing',
      'Southeast Clearing Rest Bench',
      79.2,
      TF_SE_CLEARING_Y,
      -95.2,
      Math.PI - 0.35,
      mats,
      circleColliders,
      interactables
    )
  );

  // 2G. Pathway Lantern Lamps framing trails & clearings (Reference 3 #11)
  const lampSites: [number, number, number, number][] = [
    [32.6, 3.55, -108.6, 0.25],
    [41.4, 4.05, -111.4, 0.15],
    [54.2, 4.76, -113.6, 0.20],
    [60.2, 5.40, -119.2, 1.35],
    [64.4, 5.40, -119.0, -1.20],
    [71.8, 5.95, -123.0, 0.45],
    [78.8, 4.28, -101.2, 0.55],
    [54.0, 5.55, -126.4, -0.35],
  ];
  for (const [lx, ly, lz, lrot] of lampSites) {
    structGroup.add(buildPathwayLanternLamp(lx, ly - 0.06, lz, lrot, mats));
  }

  group.add(structGroup);

  // =========================================================================
  // 3. FOREST STREAM, SMALL CASCADE & SHALLOW ROCK POOLS (Reference 4 #5)
  // =========================================================================
  const waterGroup = new THREE.Group();
  waterGroup.name = 'TropicalForestStreamAndPools';

  // Upper shallow rock pool below the small mossy cascade (under Small Stream Bridge)
  const upperStreamPoolGeo = new THREE.CircleGeometry(4.8, 24);
  upperStreamPoolGeo.rotateX(-Math.PI / 2);
  upperStreamPoolGeo.scale(0.82, 1.0, 1.35);
  const upperStreamPool = new THREE.Mesh(upperStreamPoolGeo, valleyWaterMat);
  upperStreamPool.position.set(47.6, 3.05, -125.6);
  upperStreamPool.renderOrder = 1;
  waterGroup.add(upperStreamPool);

  // Flowing mid-stream ribbon under the Main Wooden Walking Bridge
  const midStreamGeo = new THREE.PlaneGeometry(5.6, 15.5, 10, 16);
  midStreamGeo.rotateX(-Math.PI / 2);
  const msPos = midStreamGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < msPos.count; i++) {
    const lz = msPos.getZ(i); // -7.75 (North) -> +7.75 (South)
    const t = (lz + 7.75) / 15.5;
    msPos.setY(i, THREE.MathUtils.lerp(2.85, 1.92, t));
  }
  midStreamGeo.computeVertexNormals();
  const midStream = new THREE.Mesh(midStreamGeo, valleyWaterMat);
  midStream.position.set(47.4, 0, -114.6);
  midStream.renderOrder = 1;
  waterGroup.add(midStream);

  // Lower forest rock pool south of the Main Bridge
  const lowerStreamPoolGeo = new THREE.CircleGeometry(5.2, 24);
  lowerStreamPoolGeo.rotateX(-Math.PI / 2);
  lowerStreamPoolGeo.scale(0.95, 1.0, 1.15);
  const lowerStreamPool = new THREE.Mesh(lowerStreamPoolGeo, valleyWaterMat);
  lowerStreamPool.position.set(47.2, 1.72, -104.2);
  lowerStreamPool.renderOrder = 1;
  waterGroup.add(lowerStreamPool);

  // Small mossy forest waterfall cascade feeding the upper stream pool
  const cascadeGeo = new THREE.PlaneGeometry(3.4, 4.4, 6, 10);
  const cascade = new THREE.Mesh(cascadeGeo, valleyWaterfallMat);
  cascade.position.set(47.8, 5.15, -132.2);
  cascade.rotation.set(-0.24, 0.08, 0);
  cascade.renderOrder = 2;
  waterGroup.add(cascade);

  // Subtle mist puffs at small cascade impact
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1.5, 8, 7);
  [
    [47.8, 3.35, -130.6, 1.15],
    [46.8, 3.25, -129.8, 0.90],
  ].forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.4, sc * 0.45, sc * 1.15);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = idx * 1.9 + 1.1;
    waterGroup.add(m);
    mistClouds.push(m);
  });

  group.add(waterGroup);

  // =========================================================================
  // 4. MOSSY BOULDERS, STREAM ROCKS & COASTAL GRANITE CLUSTERS (Reference 4 #4)
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'TropicalForestRocks';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.88, 2);
  const addForestRock = (
    rx: number,
    rz: number,
    sc: number,
    seed: number,
    addCol: boolean,
    yOverride?: number
  ) => {
    const ry = yOverride ?? sampleTerrainY(rx, rz) - sc * 0.25;
    const cluster = createSculptedCliffCluster(sc * 1.10, sc * 1.38, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
    cap.scale.set(sc * 0.62, sc * 0.22, sc * 0.56);
    cap.position.set(rx, ry + sc * 0.65, rz);
    rocksGroup.add(cap);

    if (addCol) {
      circleColliders.push({ id: `col_tf_rock_${seed}`, x: rx, z: rz, radius: sc * 0.78 });
    }
  };

  const forestBoulders: [number, number, number, boolean, number?][] = [
    // Stream bank & cascade mossy rocks
    [44.6, -132.4, 2.3, false],
    [51.2, -132.0, 2.4, false],
    [47.8, -134.8, 2.6, false],
    [44.2, -128.0, 1.6, false],
    [51.4, -128.2, 1.7, false],
    [44.5, -119.5, 1.5, false],
    [50.6, -119.2, 1.5, false],
    [44.4, -108.5, 1.6, false],
    [50.8, -108.8, 1.6, false],
    [45.5, -102.0, 1.8, false],
    [49.8, -101.4, 1.7, false],
    // Trailside boulders & moss-covered clusters (clear of walkable trails!)
    [33.5, -116.2, 1.45, true],
    [35.2, -107.6, 1.45, true],
    [55.6, -112.2, 1.50, true],
    [66.4, -122.6, 1.75, true],
    [71.2, -114.8, 1.60, true],
    [65.5, -107.2, 1.65, true],
    [76.8, -110.2, 1.55, true],
    [86.5, -102.5, 2.10, true],
    [85.2, -122.0, 2.20, true],
    // Viewing platform hill cliff outcrops
    [51.5, -140.5, 2.8, false],
    [63.2, -141.0, 2.9, false],
    [57.2, -145.2, 3.1, false],
    // Northeast coastal granite outcrops (matching Reference 2 top-right!)
    [92.0, -132.0, 3.6, false, 0.8],
    [96.5, -124.5, 3.2, false, 0.4],
    [99.0, -114.0, 2.8, false, 0.2],
    [103.5, -136.0, 2.5, false, -0.2],
    [106.5, -128.0, 2.2, false, -0.3],
  ];
  forestBoulders.forEach(([rx, rz, sc, col, yo], i) =>
    addForestRock(rx, rz, sc, 2100 + i * 11, col, yo)
  );
  group.add(rocksGroup);

  // =========================================================================
  // 5. INSTANCED VARIED TROPICAL TREES, PALMS, BANANA, ROOTS & UNDERGROWTH
  //    (Optimized via InstancedMesh for smooth 60fps performance!)
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'TropicalForestVegetation';

  // Helper to verify a candidate vegetation point isn't blocking any trail, clearing, bridge or structure
  const isClearOfTrails = (tx: number, tz: number, minPad = 2.65): boolean => {
    if (sampleTropicalForestWalkableY(tx, tz) !== null) return false;
    const pg = sampleNearestForestPathGrade(tx, tz);
    if (pg.dist < minPad) return false;
    if (Math.hypot(tx - FOREST_VIEWPOINT.x, tz - FOREST_VIEWPOINT.z) < FOREST_VIEWPOINT.radius + 2.4) {
      return false;
    }
    if (Math.hypot(tx - FOREST_GAZEBO.x, tz - FOREST_GAZEBO.z) < FOREST_GAZEBO.radius + 2.2) {
      return false;
    }
    if (Math.hypot(tx - 35.5, tz + 111.4) < 3.6) return false;
    // Keep stream center open
    const streamCenterX = 47.4 + Math.sin(tz * 0.14) * 1.4;
    if (Math.abs(tx - streamCenterX) < 3.0 && tz < -100 && tz > -134) return false;
    return true;
  };

  // Deterministic pseudo-random generator for organic non-grid distribution
  let rngState = 133742;
  const rand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  };

  // 5A. Organic Broad-Canopy Rainforest Trees, Flowering Flame Trees & Exposed Roots!
  const treeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.52, 5.4, 8);
  treeTrunkGeo.translate(0, 2.7, 0);

  // Sculpted multi-lobe organic canopy geometry
  const canopyGeo = new THREE.IcosahedronGeometry(2.55, 2);
  const cPos = canopyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cy = cPos.getY(i);
    const cz = cPos.getZ(i);
    const bump =
      1.0 +
      Math.sin(cx * 2.2 + cy * 1.8) * 0.15 +
      Math.cos(cz * 2.4 - cx * 1.7) * 0.13;
    cPos.setXYZ(i, cx * bump * 1.18, cy * bump * 0.72, cz * bump * 1.18);
  }
  canopyGeo.computeVertexNormals();

  // Exposed buttress root flare geometry
  const rootGeo = new THREE.ConeGeometry(0.95, 1.35, 5);
  rootGeo.translate(0, 0.55, 0);

  interface TreeInstanceSpec {
    x: number;
    y: number;
    z: number;
    sc: number;
    rotY: number;
    kind: 'large' | 'flame' | 'medium' | 'small';
  }
  const treeList: TreeInstanceSpec[] = [];

  // Hand-curated hero flowering flame trees & large canopy trees framing key views (Reference 2!)
  const curatedTrees: [number, number, number, 'large' | 'flame' | 'medium'][] = [
    [40.5, -106.5, 1.25, 'flame'],
    [53.5, -120.5, 1.32, 'flame'],
    [68.5, -128.5, 1.38, 'flame'],
    [76.0, -108.5, 1.28, 'flame'],
    [87.5, -110.0, 1.30, 'flame'],
    [65.5, -142.5, 1.35, 'flame'],
    [43.5, -135.5, 1.42, 'large'],
    [51.5, -136.0, 1.40, 'large'],
    [71.5, -136.5, 1.44, 'large'],
    [84.5, -128.5, 1.38, 'large'],
    [72.0, -96.5, 1.32, 'large'],
    [56.5, -106.0, 1.34, 'large'],
    [36.5, -126.5, 1.30, 'large'],
  ];
  for (const [cx, cz, sc, kind] of curatedTrees) {
    if (isClearOfTrails(cx, cz, 2.2)) {
      treeList.push({
        x: cx,
        y: sampleTerrainY(cx, cz) - 0.35,
        z: cz,
        sc,
        rotY: rand() * Math.PI * 2,
        kind,
      });
    }
  }

  // Natural density-zoned rainforest distribution across the Tropical Forest footprint
  for (let attempt = 0; attempt < 260 && treeList.length < 92; attempt++) {
    const tx = 30.0 + rand() * 68.0;
    const tz = -150.0 + rand() * 62.0;
    const ty = sampleTerrainY(tx, tz);
    if (ty < 1.35) continue;
    if (!isClearOfTrails(tx, tz, 2.55)) continue;

    // Maintain organic spacing so trunks don't clip into each other
    let tooClose = false;
    for (let k = 0; k < treeList.length; k++) {
      if (Math.hypot(tx - treeList[k].x, tz - treeList[k].z) < 4.2) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const r = rand();
    const kind: TreeInstanceSpec['kind'] =
      r < 0.13 ? 'flame' : r < 0.48 ? 'large' : r < 0.80 ? 'medium' : 'small';
    const sc =
      kind === 'large'
        ? 1.18 + rand() * 0.34
        : kind === 'flame'
          ? 1.12 + rand() * 0.28
          : kind === 'medium'
            ? 0.88 + rand() * 0.28
            : 0.62 + rand() * 0.22;

    treeList.push({
      x: tx,
      y: ty - 0.32,
      z: tz,
      sc,
      rotY: rand() * Math.PI * 2,
      kind,
    });
  }

  const greenTrees = treeList.filter((t) => t.kind !== 'flame');
  const flameTrees = treeList.filter((t) => t.kind === 'flame');

  const trunkInst = new THREE.InstancedMesh(treeTrunkGeo, mats.palmBarkMat, treeList.length);
  const rootInst = new THREE.InstancedMesh(rootGeo, mats.palmBarkMat, treeList.length);
  // 2 layered canopy lobes per tree for rich, full silhouettes!
  const canopyInst = new THREE.InstancedMesh(
    canopyGeo,
    mats.tropicalBushMat,
    Math.max(1, greenTrees.length * 2)
  );

  // Dedicated vibrant crimson-orange blossom material for Flowering Flame Trees (no green texture multiply!)
  const flameCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    bumpMap: mats.tropicalBushMat.bumpMap,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.02,
  });
  const flameCanopyInst = new THREE.InstancedMesh(
    canopyGeo,
    flameCanopyMat,
    Math.max(1, flameTrees.length * 2)
  );

  const dummy = new THREE.Object3D();
  const cDarkGreen = new THREE.Color(0x528848);
  const cMidGreen = new THREE.Color(0x6ea458);
  const cSunGreen = new THREE.Color(0x8ec064);
  const cFlameRed = new THREE.Color(0xe63b1e);
  const cFlameOrange = new THREE.Color(0xf46d24);

  let gIdx = 0;
  let fIdx = 0;

  treeList.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set((rand() - 0.5) * 0.08, tr.rotY, (rand() - 0.5) * 0.08);
    dummy.scale.set(tr.sc, tr.sc, tr.sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Exposed buttress roots flared around trunk base
    dummy.position.set(tr.x, tr.y + 0.15, tr.z);
    dummy.scale.set(tr.sc * 1.15, tr.sc * 0.85, tr.sc * 1.15);
    dummy.updateMatrix();
    rootInst.setMatrixAt(idx, dummy.matrix);

    const targetInst = tr.kind === 'flame' ? flameCanopyInst : canopyInst;
    const baseIdx = tr.kind === 'flame' ? fIdx++ * 2 : gIdx++ * 2;

    // Primary upper canopy crown
    dummy.position.set(tr.x, tr.y + 5.2 * tr.sc, tr.z);
    dummy.rotation.set(0, tr.rotY, 0);
    dummy.scale.set(tr.sc * 1.08, tr.sc * 0.92, tr.sc * 1.08);
    dummy.updateMatrix();
    targetInst.setMatrixAt(baseIdx, dummy.matrix);

    // Secondary offset lower canopy lobe for natural asymmetry
    const offA = tr.rotY + 1.4;
    dummy.position.set(
      tr.x + Math.cos(offA) * 1.25 * tr.sc,
      tr.y + 4.3 * tr.sc,
      tr.z + Math.sin(offA) * 1.25 * tr.sc
    );
    dummy.scale.set(tr.sc * 0.78, tr.sc * 0.74, tr.sc * 0.78);
    dummy.updateMatrix();
    targetInst.setMatrixAt(baseIdx + 1, dummy.matrix);

    if (tr.kind === 'flame') {
      targetInst.setColorAt(baseIdx, cFlameRed);
      targetInst.setColorAt(baseIdx + 1, cFlameOrange);
    } else {
      const col1 = idx % 3 === 0 ? cDarkGreen : idx % 3 === 1 ? cMidGreen : cSunGreen;
      targetInst.setColorAt(baseIdx, col1);
      targetInst.setColorAt(baseIdx + 1, cMidGreen);
    }

    // Add trunk collider for trees near playable paths
    if (sampleNearestForestPathGrade(tr.x, tr.z).dist < 6.5) {
      circleColliders.push({
        id: `col_tf_tree_${idx}`,
        x: tr.x,
        z: tr.z,
        radius: 0.48 * tr.sc,
      });
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  rootInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  flameCanopyInst.instanceMatrix.needsUpdate = true;
  if (flameCanopyInst.instanceColor) flameCanopyInst.instanceColor.needsUpdate = true;
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  flameCanopyInst.castShadow = true;
  flameCanopyInst.receiveShadow = true;
  vegGroup.add(trunkInst, rootInst, canopyInst, flameCanopyInst);

  // 5B. Tall Tropical Coconut Palms scattered across ridges, clearings & northeast coast (Ref 4 #1)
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

  const palmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.4, 0),
    new THREE.Vector3(0.70, 4.8, 0),
    new THREE.Vector3(1.08, 6.8, 0),
  ]);
  const palmTrunkGeo = new THREE.TubeGeometry(palmCurve, 10, 0.19, 8, false);
  const palmTip = new THREE.Vector3(1.08, 6.8, 0);

  const forestPalms: [number, number, number][] = [
    [32.0, -114.5, 1.18], [38.2, -107.2, 1.22], [44.2, -105.5, 1.15],
    [51.5, -109.2, 1.24], [58.0, -111.0, 1.16], [66.5, -111.2, 1.22],
    [72.5, -115.2, 1.18], [80.8, -119.5, 1.24], [87.5, -116.5, 1.28],
    [88.2, -106.0, 1.22], [86.0, -94.0, 1.18], [76.5, -94.5, 1.20],
    [66.2, -125.0, 1.26], [53.2, -130.5, 1.24], [43.0, -130.5, 1.22],
    [62.5, -138.0, 1.28], [74.5, -132.0, 1.30], [82.5, -134.5, 1.25],
    // Northeast sandy coast palms (Reference 2 top-right!)
    [91.5, -128.0, 1.16], [93.2, -121.0, 1.20], [95.0, -114.5, 1.15],
    [89.5, -136.5, 1.22], [79.5, -142.0, 1.26], [69.0, -146.5, 1.28],
  ];

  for (let i = 0; i < forestPalms.length; i++) {
    const [px, pz, sc] = forestPalms[i];
    if (!isClearOfTrails(px, pz, 1.8)) continue;
    const py = sampleTerrainY(px, pz) - 0.18;
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    palm.rotation.y = (i * 2.23) % (Math.PI * 2);
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(palmTrunkGeo, mats.palmBarkMat);
    trunk.castShadow = i < 12;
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

  // 5C. Instanced Dense Rainforest Undergrowth: Broadleaf Ferns, Monstera, Banana Clumps & Wildflowers
  const shrubGeo = new THREE.IcosahedronGeometry(0.76, 1);
  const leafCardGeo = new THREE.PlaneGeometry(1.55, 1.45);
  const flowerCardGeo = new THREE.PlaneGeometry(0.95, 0.95);

  const undergrowthSites: [number, number, number][] = [];
  for (let attempt = 0; attempt < 260 && undergrowthSites.length < 110; attempt++) {
    const bx = 29.0 + rand() * 64.0;
    const bz = -146.0 + rand() * 56.0;
    const by = sampleTerrainY(bx, bz);
    if (by < 1.2) continue;
    if (!isClearOfTrails(bx, bz, 1.55)) continue;
    undergrowthSites.push([bx, bz, 0.95 + rand() * 0.85]);
  }

  const shrubInst = new THREE.InstancedMesh(
    shrubGeo,
    mats.tropicalBushLimeMat,
    undergrowthSites.length
  );
  const leafInst = new THREE.InstancedMesh(
    leafCardGeo,
    mats.leafClusterCardMat,
    undergrowthSites.length * 2
  );

  undergrowthSites.forEach(([bx, bz, r], idx) => {
    const by = sampleTerrainY(bx, bz);
    dummy.position.set(bx, by + r * 0.30, bz);
    dummy.rotation.set(0, idx * 1.13, 0);
    dummy.scale.set(r * 1.15, r * 0.65, r * 1.12);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx, dummy.matrix);

    for (let c = 0; c < 2; c++) {
      dummy.position.set(bx, by + r * 0.56, bz);
      dummy.rotation.set(0, c * Math.PI * 0.5 + idx * 0.65, 0);
      dummy.scale.setScalar(r * 0.78);
      dummy.updateMatrix();
      leafInst.setMatrixAt(idx * 2 + c, dummy.matrix);
    }

    // Vibrant hibiscus & bougainvillea accents near trails and clearings (every 3rd cluster)
    if (idx % 3 === 0) {
      const fMat = mats.flowerCardMats[idx % mats.flowerCardMats.length];
      const fl = new THREE.Mesh(flowerCardGeo, fMat);
      fl.scale.setScalar(r * 0.58);
      fl.position.set(bx + 0.25, by + r * 0.72, bz - 0.20);
      fl.rotation.y = idx * 0.85;
      vegGroup.add(fl);
    }
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
  vegGroup.add(shrubInst, leafInst);

  // 5D. Soft Canopy-Filtered Sunbeam Shafts in Main Clearings (Reference 4 #6 Atmosphere!)
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.8);
        float alpha = vFade * edge * 0.095;
        gl_FragColor = vec4(1.0, 0.95, 0.78, alpha);
      }
    `,
  });
  const beamGeo = new THREE.CylinderGeometry(1.1, 3.6, 17.0, 14, 1, true);
  const beamSites: [number, number, number][] = [
    [36.5, TF_ENTRANCE_Y + 7.5, -111.5],
    [61.5, TF_CLEARING_Y + 7.5, -116.5],
    [76.8, TF_GAZEBO_Y + 7.5, -123.0],
    [81.2, TF_SE_CLEARING_Y + 7.5, -98.0],
  ];
  for (const [bx, by, bz] of beamSites) {
    const beam = new THREE.Mesh(beamGeo, sunbeamMat);
    beam.position.set(bx, by, bz);
    beam.rotation.set(0.18, 0.25, -0.22);
    vegGroup.add(beam);
  }

  group.add(vegGroup);

  return {
    group,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
  };
}
