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
  buildDirectionalSign,
  buildMainObservationPlatform,
  buildSecondaryViewingDeck,
  buildViewpointInfoBoard,
  buildWasteBin,
  createStoneLanternPillar,
  type ViewpointDeckSpec,
} from './islandViewpointStructures';

/**
 * ISLAND VIEWPOINT — Geographical Anchor & Elevation Constants
 * Positioned on the elevated Northwest Headland overlooking Crystal Beach (to the south-southeast),
 * Palm Tree Resort (to the southeast), Waterfall Valley (to the east), and the turquoise ocean horizon
 * & offshore sea-stacks (to the west/northwest), matching Reference 1 (Master Aerial Map) & Reference 2.
 */
export const IV_MAIN_CENTER_X = -99.0;
export const IV_MAIN_CENTER_Z = -99.0;
export const IV_MAIN_Y = 14.8;
export const IV_MAIN_RADIUS = 7.8;

/** Default player spawn when entering Island Viewpoint directly from the Paradise Island World Map. */
export const ISLAND_VIEWPOINT_SPAWN = {
  x: -61.8,
  z: -63.4,
  rotY: Math.PI * 0.78, // Facing Northwest up the lantern-lined stone staircases toward the summit gazebo!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface ViewpointPathDef {
  id: string;
  halfWidth: number;
  style: 'stone' | 'stairs' | 'boardwalk';
  points: [number, number, number][];
  samples: SplineSample[];
  hasRailings: boolean;
  lanternStep?: number;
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

function defineViewpointPath(
  id: string,
  halfWidth: number,
  style: 'stone' | 'stairs' | 'boardwalk',
  points: [number, number, number][],
  opts?: { steps?: number; hasRailings?: boolean; lanternStep?: number }
): ViewpointPathDef {
  return {
    id,
    halfWidth,
    style,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 34),
    hasRailings: opts?.hasRailings ?? style !== 'stone',
    lanternStep: opts?.lanternStep ?? 6,
  };
}

/**
 * Secondary Cliffside Viewing Decks & Resting Decks along the ascent (Reference 2 & Reference 3).
 */
export const VIEWPOINT_SECONDARY_DECKS: ViewpointDeckSpec[] = [
  {
    id: 'iv_lower_cliff_deck',
    name: 'Crystal Bay Cliffside Deck',
    x: -77.4,
    y: 5.65,
    z: -74.0,
    width: 4.8,
    depth: 4.4,
    rotY: 0.34,
    openSide: '+x',
    stiltBottomY: 1.0,
    benchStyle: 'wood',
    withBinoculars: true,
    binocularYaw: -Math.PI * 0.72, // Facing SW/W over Crystal Beach & sea-stacks
    binocularLabel: 'Lower Cliffside Binoculars',
  },
  {
    id: 'iv_mid_resting_deck',
    name: 'Cliffside Resting Terrace',
    x: -85.2,
    y: 9.45,
    z: -80.4,
    width: 4.4,
    depth: 4.0,
    rotY: -0.45,
    openSide: '+x',
    stiltBottomY: 3.5,
    benchStyle: 'both',
    withBinoculars: false,
  },
];

/**
 * Complete continuous walking-path network connecting Crystal Beach / Palm Tree Resort
 * (ptr_crystal_beach_connector at [-53.0, 1.70, -45.0]) all the way up the rocky cliffside ridge
 * to the Main Observation Platform at (-99.0, 14.8, -99.0)!
 */
export const VIEWPOINT_PATHS: ViewpointPathDef[] = [
  // 1. Trailhead Approach Stone Path (branches smoothly from ptr_crystal_beach_connector -> Trailhead Plaza)
  defineViewpointPath(
    'iv_trailhead_approach',
    1.68,
    'stone',
    [
      [-53.0, 1.70, -45.0], // Seamless junction with Palm Tree Resort <-> Crystal Beach path!
      [-55.4, 2.08, -51.4],
      [-58.4, 2.58, -58.0],
      [-62.0, 3.10, -63.8], // Island Viewpoint Trailhead Plaza
    ],
    { steps: 32, hasRailings: true, lanternStep: 8 }
  ),
  // 2. Lower Stone Staircase (Trailhead Plaza -> Lower Cliffside Terrace Landing)
  defineViewpointPath(
    'iv_lower_stairs',
    1.62,
    'stairs',
    [
      [-62.0, 3.10, -63.8],
      [-65.8, 4.35, -67.8],
      [-70.0, 5.65, -71.2],
    ],
    { steps: 28, hasRailings: true, lanternStep: 7 }
  ),
  // 3. Spur from Lower Terrace Landing out to Crystal Bay Cliffside Deck
  defineViewpointPath(
    'iv_lower_deck_spur',
    1.48,
    'stone',
    [
      [-70.0, 5.65, -71.2],
      [-72.8, 5.65, -72.4],
      [-75.2, 5.65, -73.2],
    ],
    { steps: 14, hasRailings: true, lanternStep: 7 }
  ),
  // 4. Mid Ridge Stone Staircase (Lower Terrace Landing -> Mid-Slope Resting Terrace)
  defineViewpointPath(
    'iv_mid_stairs',
    1.60,
    'stairs',
    [
      [-70.0, 5.65, -71.2],
      [-73.2, 6.75, -75.8],
      [-76.8, 7.95, -79.4],
      [-80.8, 9.45, -82.4],
    ],
    { steps: 32, hasRailings: true, lanternStep: 8 }
  ),
  // 5. Spur from Mid-Slope Resting Terrace out to Cliffside Resting Deck
  defineViewpointPath(
    'iv_mid_deck_spur',
    1.45,
    'boardwalk',
    [
      [-80.8, 9.45, -82.4],
      [-82.2, 9.45, -81.6],
      [-83.4, 9.45, -81.0],
    ],
    { steps: 12, hasRailings: true, lanternStep: 6 }
  ),
  // 6. Elevated Wooden Walkway spanning a rocky ridge saddle toward the final staircase
  defineViewpointPath(
    'iv_elevated_walkway',
    1.56,
    'boardwalk',
    [
      [-80.8, 9.45, -82.4],
      [-83.2, 10.15, -84.8],
      [-85.6, 10.85, -87.2],
    ],
    { steps: 20, hasRailings: true, lanternStep: 6 }
  ),
  // 7. Grand Summit Stone Staircase climbing directly onto the Main Observation Platform!
  defineViewpointPath(
    'iv_summit_stairs',
    1.68,
    'stairs',
    [
      [-85.6, 10.85, -87.2],
      [-88.6, 12.25, -89.8],
      [-91.4, 13.65, -92.2],
      [-93.8, IV_MAIN_Y, -94.2], // Joins flush with the Main Observation Platform SE entrance!
    ],
    { steps: 28, hasRailings: true, lanternStep: 7 }
  ),
];

export const VIEWPOINT_PLAZAS: { x: number; y: number; z: number; r: number }[] = [
  { x: -62.0, y: 3.10, z: -63.8, r: 3.1 }, // Trailhead Plaza (Directional Sign + Info Board)
  { x: -70.0, y: 5.65, z: -71.2, r: 2.6 }, // Lower Terrace Junction
  { x: -80.8, y: 9.45, z: -82.4, r: 2.6 }, // Mid-Slope Terrace Junction
  { x: -85.6, y: 10.85, z: -87.2, r: 2.1 }, // Upper Walkway Landing
];

function sampleDeckWalkableY(x: number, z: number, spec: ViewpointDeckSpec): number | null {
  const dx = x - spec.x;
  const dz = z - spec.z;
  const cos = Math.cos(-spec.rotY);
  const sin = Math.sin(-spec.rotY);
  const lx = dx * cos + dz * sin;
  const lz = -dx * sin + dz * cos;
  const hw = spec.width * 0.5 - 0.34;
  const hd = spec.depth * 0.5 - 0.34;
  if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) {
    return spec.y;
  }
  return null;
}

/**
 * Nearest distance & elevation to any Island Viewpoint stone path, staircase, or plaza.
 */
function sampleNearestViewpointPathGrade(x: number, z: number): {
  dist: number;
  y: number;
  onPath: boolean;
  style: 'stone' | 'stairs' | 'boardwalk';
} {
  let bestD = Infinity;
  let bestY = 3.1;
  let onPath = false;
  let bestStyle: 'stone' | 'stairs' | 'boardwalk' = 'stone';

  for (let i = 0; i < VIEWPOINT_PLAZAS.length; i++) {
    const jp = VIEWPOINT_PLAZAS[i];
    const d = Math.hypot(x - jp.x, z - jp.z) - jp.r;
    if (d < bestD) {
      bestD = d;
      bestY = jp.y;
      bestStyle = 'stone';
      if (d <= 0) onPath = true;
    }
  }

  for (let p = 0; p < VIEWPOINT_PATHS.length; p++) {
    const path = VIEWPOINT_PATHS[p];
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
        bestStyle = path.style;
        if (d <= 0) onPath = true;
      }
    }
  }

  return { dist: bestD, y: bestY, onPath, style: bestStyle };
}

/**
 * Evaluates whether (x, z) is on any walkable surface of Island Viewpoint
 * (Main Observation Platform, Secondary Viewing Decks, Elevated Walkways, Stone Staircases, Plazas)
 * and returns the exact ground elevation Y, or null if outside.
 */
export function sampleIslandViewpointWalkableY(x: number, z: number): number | null {
  if (x > -49.0 || x < -120.0 || z > -42.0 || z < -118.0) return null;

  // 1. Main Observation Platform (circular/octagonal wooden deck inside safety railings)
  const dMain = Math.hypot(x - IV_MAIN_CENTER_X, z - IV_MAIN_CENTER_Z);
  if (dMain <= IV_MAIN_RADIUS - 0.42) {
    // Subtle +0.14m step onto inner gazebo plinth
    return dMain <= 3.95 ? IV_MAIN_Y + 0.14 : IV_MAIN_Y;
  }

  // 2. Secondary Cliffside Viewing Decks
  for (let i = 0; i < VIEWPOINT_SECONDARY_DECKS.length; i++) {
    const dy = sampleDeckWalkableY(x, z, VIEWPOINT_SECONDARY_DECKS[i]);
    if (dy !== null) return dy;
  }

  // 3. Stone Staircases, Elevated Walkways, Plazas & Trailhead Approach
  const pg = sampleNearestViewpointPathGrade(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  return null;
}

/**
 * Returns surface material type at (x, z) for realistic surface-aware footsteps!
 */
export function sampleIslandViewpointSurface(x: number, z: number): 'wood' | 'stone' | 'grass' | null {
  if (x > -49.0 || x < -120.0 || z > -42.0 || z < -118.0) return null;
  if (Math.hypot(x - IV_MAIN_CENTER_X, z - IV_MAIN_CENTER_Z) <= IV_MAIN_RADIUS) {
    return 'wood';
  }
  for (let i = 0; i < VIEWPOINT_SECONDARY_DECKS.length; i++) {
    if (sampleDeckWalkableY(x, z, VIEWPOINT_SECONDARY_DECKS[i]) !== null) return 'wood';
  }
  const pg = sampleNearestViewpointPathGrade(x, z);
  if (pg.onPath) {
    return pg.style === 'boardwalk' ? 'wood' : 'stone';
  }
  return null;
}

/**
 * Zone display name when Sishna is exploring Island Viewpoint.
 */
export function getIslandViewpointZoneName(x: number, z: number): string | null {
  if (x > -51.5 || x < -122.0 || z > -46.5 || z < -118.0) return null;

  if (Math.hypot(x - IV_MAIN_CENTER_X, z - IV_MAIN_CENTER_Z) <= IV_MAIN_RADIUS + 1.0) {
    return 'Summit Panoramic Gazebo';
  }
  for (const d of VIEWPOINT_SECONDARY_DECKS) {
    if (Math.hypot(x - d.x, z - d.z) <= 3.8) {
      return d.name;
    }
  }
  const pg = sampleNearestViewpointPathGrade(x, z);
  if (pg.dist <= 2.4) {
    if (z < -85.5) return 'Grand Summit Staircase';
    if (z < -77.5) return 'Mid-Slope Ridge Terrace';
    if (z < -66.5) return 'Cliffside Stone Staircase';
    return 'Island Viewpoint Trailhead';
  }
  return null;
}

/**
 * Sculpted elevated hilltop, steep coastal granite cliffs, rocky ridges, and offshore sea-stacks
 * for Island Viewpoint, blended seamlessly into the continuous Paradise Island terrain mesh.
 */
export function blendIslandViewpointTerrainY(x: number, z: number, baseY: number): number {
  // Fast spatial guard — keep zero impact on Harbour, Palm Tree Resort, Waterfall Valley, Forest, Horse Trail & Crystal Beach sand!
  if (x > -28.0 || z > -42.0) return baseY;

  // Smooth domain mask where Island Viewpoint owns the headland geometry (replaces old Crystal Beach placeholder backdrop mountain wall!)
  const westMask = THREE.MathUtils.smoothstep(-x, 30.0, 48.0);
  const northMask = THREE.MathUtils.smoothstep(-z, 56.0, 70.0);
  const ivDomainMask = westMask * northMask;

  // Start Island Viewpoint's own sculpted coastal headland from deep turquoise seabed (-2.2m)
  let ivY = -2.2;

  // 1. Primary Elevated Headland Hilltop supporting the Main Observation Platform (-99, -99, Y ~ 13.8)
  const dSummit = Math.hypot((x - IV_MAIN_CENTER_X) / 21.5, (z - IV_MAIN_CENTER_Z) / 20.5);
  if (dSummit < 1.28) {
    const t = Math.max(0, 1.0 - dSummit / 1.28);
    const crag =
      Math.sin(x * 0.24 + z * 0.19) * 0.85 +
      Math.cos(x * 0.37 - z * 0.29) * 0.55;
    const summitH =
      -1.6 +
      Math.pow(t, 0.72) * 15.6 +
      crag * (1.0 - THREE.MathUtils.smoothstep(t, 0.55, 0.92));
    ivY = Math.max(ivY, summitH);
  }

  // 2. Ascending Ridge Spine connecting Trailhead (-56, -54) -> Lower (-70, -71) -> Mid (-81, -82) -> Summit (-99, -99)
  const ridgeDx = -99.0 - -54.0;
  const ridgeDz = -99.0 - -50.0;
  const ridgeLenSq = ridgeDx * ridgeDx + ridgeDz * ridgeDz;
  const alongT = THREE.MathUtils.clamp(((x - -54.0) * ridgeDx + (z - -50.0) * ridgeDz) / ridgeLenSq, 0, 1);
  const projX = -54.0 + ridgeDx * alongT;
  const projZ = -50.0 + ridgeDz * alongT;
  const perpD = Math.hypot(x - projX, z - projZ);
  if (perpD < 22.0) {
    const ridgeFalloff = 1.0 - THREE.MathUtils.smoothstep(perpD, 3.2, 22.0);
    const targetRidgeH = THREE.MathUtils.lerp(2.2, 13.6, alongT);
    const naturalNoise = Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.65;
    const ridgeH = -1.8 + (targetRidgeH + 1.8 + naturalNoise) * ridgeFalloff;
    ivY = Math.max(ivY, ridgeH);
  }

  // 3. Lush forested eastern hillside shoulder linking gently back toward Palm Tree Resort & Waterfall Valley
  const dEastSlope = Math.hypot((x + 62.0) / 22.0, (z + 88.0) / 26.0);
  if (dEastSlope < 1.2) {
    const t = Math.max(0, 1.0 - dEastSlope / 1.2);
    const shoulderH = -1.2 + Math.pow(t, 1.15) * 10.5 + Math.sin(x * 0.16 + z * 0.14) * 0.8;
    ivY = Math.max(ivY, shoulderH);
  }

  // 4. Offshore Coastal Sea-Stack Islets framing the panoramic ocean view (Reference 2 & Reference 5)
  const seaStacks: [number, number, number, number][] = [
    [-128.0, -96.0, 9.5, 8.8],  // Hero NW sea-stack islet
    [-124.5, -72.0, 8.2, 6.8],  // Mid-west coastal rock islet
    [-116.5, -121.0, 10.0, 9.2], // Far north sea-stack
  ];
  for (const [sx, sz, rad, peakH] of seaStacks) {
    const ds = Math.hypot((x - sx) / rad, (z - sz) / rad);
    if (ds < 1.15) {
      const lift = Math.pow(Math.max(0, 1.0 - ds / 1.15), 1.25) * peakH;
      ivY = Math.max(ivY, -0.8 + lift);
    }
  }

  // Blend smoothly from baseY (Crystal Beach / Resort / Waterfall Valley) into Island Viewpoint's sculpted coastal headland
  let y = THREE.MathUtils.lerp(baseY, ivY, ivDomainMask);

  // 5. Grade terrain smoothly underneath every stone pathway, staircase & plaza
  //    so zero grass or cliff pokes through the steps!
  const pg = sampleNearestViewpointPathGrade(x, z);
  if (pg.dist < 3.4 && pg.style !== 'boardwalk') {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.25, 3.4);
    y = THREE.MathUtils.lerp(y, pg.y - 0.18, blend);
  }

  // Keep summit rock nicely seated right underneath the Main Observation Platform deck (no clipping through wood!)
  const dMainCap = Math.hypot(x - IV_MAIN_CENTER_X, z - IV_MAIN_CENTER_Z);
  if (dMainCap < IV_MAIN_RADIUS + 1.5) {
    const capBlend = 1.0 - THREE.MathUtils.smoothstep(dMainCap, IV_MAIN_RADIUS - 1.2, IV_MAIN_RADIUS + 1.5);
    y = THREE.MathUtils.lerp(y, Math.min(y, IV_MAIN_Y - 0.72), capBlend);
  }

  return y;
}

/**
 * Vertex terrain coloring for Island Viewpoint:
 * turquoise seabed -> wet shoreline rock -> weathered granite cliffs -> mossy hillside grass -> lush tropical canopy soil.
 */
export function sampleIslandViewpointTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  // Domain: Northwest headland north of Crystal Beach buildings & west of Waterfall Valley
  if (x > -52.0 || z > -58.0) return false;
  // Let Crystal Beach own its crescent beach & buildings (z > -62 and x > -98)
  if (z > -63.0 && x > -98.0 && Math.hypot(x + 73.4, z + 59.2) < 12.0) return false;

  const cSeabed = new THREE.Color(0x3cb8b4);
  const cGraniteDark = new THREE.Color(0x6b6660);
  const cGraniteLight = new THREE.Color(0x9a9186);
  const cMossGrass = new THREE.Color(0x3f7c2c);
  const cDeepJungle = new THREE.Color(0x235220);
  const cEarthSoil = new THREE.Color(0x6d583c);

  const noise = Math.sin(x * 0.27 + z * 0.21) * 0.5 + 0.5;
  const rockMix = Math.cos(x * 0.19 - z * 0.31) * 0.5 + 0.5;

  if (y < -0.15) {
    out.copy(cSeabed).lerp(cGraniteDark, THREE.MathUtils.clamp((y + 1.8) / 1.65, 0, 1));
  } else if (y < 2.2) {
    out.copy(cGraniteDark).lerp(cGraniteLight, rockMix * 0.65);
  } else {
    // Steep coastal west/northwest faces show exposed weathered granite + moss; inland slopes show lush grass
    const isSeawardCliff = x < -92.0 || (x < -78.0 && z > -76.0);
    if (isSeawardCliff && y < 12.8) {
      out.copy(cGraniteLight).lerp(cGraniteDark, rockMix * 0.55);
      out.lerp(cMossGrass, noise * 0.34);
    } else {
      out.copy(cMossGrass).lerp(cDeepJungle, noise * 0.58);
      if (y > 9.0) {
        out.lerp(cGraniteLight, THREE.MathUtils.clamp((y - 9.0) / 8.5, 0.12, 0.45));
      } else {
        out.lerp(cEarthSoil, rockMix * 0.16);
      }
    }
  }
  return true;
}

/**
 * Builds a 3D stone pathway, stepped stone staircase, or elevated wooden walkway
 * directly from a ViewpointPathDef spline with cliff-edge safety railings and warm lanterns.
 */
function buildViewpointPathMesh(path: ViewpointPathDef, mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  g.name = `IslandViewpointPath_${path.id}`;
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
    if (i > 0) {
      arcLen += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
    }
    const nx = -s[i].tz;
    const nz = s[i].tx;
    const y = s[i].y + 0.06;

    positions.push(s[i].x - nx * hw, y, s[i].z - nz * hw);
    positions.push(s[i].x + nx * hw, y, s[i].z + nz * hw);
    uvs.push(0, arcLen * 0.34);
    uvs.push(hw * 0.65, arcLen * 0.34);

    if (i < n - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }

    // Thick side retaining curbs (stone masonry for stone/stairs, dark teak fascia for boardwalk)
    const cIn = hw - 0.02;
    const cOut = hw + 0.24;
    const cyTop = y + 0.06;
    const cyBot = path.style === 'boardwalk' ? y - 0.34 : y - 0.85;
    curbPositions.push(
      s[i].x - nx * cIn, cyTop, s[i].z - nz * cIn,
      s[i].x - nx * cOut, cyBot, s[i].z - nz * cOut,
      s[i].x + nx * cIn, cyTop, s[i].z + nz * cIn,
      s[i].x + nx * cOut, cyBot, s[i].z + nz * cOut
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
  ribbon.castShadow = path.style === 'boardwalk';
  tagHarbourWalkable(ribbon);
  g.add(ribbon);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curbMesh = new THREE.Mesh(curbGeo, path.style === 'boardwalk' ? mats.darkTeak : mats.stonePillar);
  curbMesh.receiveShadow = true;
  g.add(curbMesh);

  // Carved stone stair treads on staircases (Reference 3: Stone Staircase)
  if (path.style === 'stairs') {
    const treadGeo = new THREE.BoxGeometry(hw * 1.94, 0.16, 0.42);
    for (let i = 1; i < n - 1; i++) {
      const pt = s[i];
      const yaw = Math.atan2(pt.tx, pt.tz);
      const tread = new THREE.Mesh(treadGeo, mats.plazaStone);
      tread.position.set(pt.x, pt.y + 0.04, pt.z);
      tread.rotation.y = yaw;
      tread.receiveShadow = true;
      tread.castShadow = true;
      g.add(tread);
    }
  }

  // Timber support stilts underneath elevated boardwalks (Reference 3: Elevated Walkway)
  if (path.style === 'boardwalk') {
    const stiltGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.2, 8);
    for (let i = 2; i < n - 1; i += 4) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      for (const side of [-1, 1]) {
        const stilt = new THREE.Mesh(stiltGeo, mats.darkTeak);
        stilt.position.set(pt.x + nx * side * (hw - 0.14), pt.y - 2.1, pt.z + nz * side * (hw - 0.14));
        g.add(stilt);
      }
    }
  }

  // Safety railings with stone-pillar lanterns along both sides (Reference 3 & Reference 5)
  if (path.hasRailings) {
    const stepIdx = 3;
    const lanternEvery = path.lanternStep ?? 6;
    const postGeo = new THREE.BoxGeometry(0.14, 0.96, 0.14);

    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i += stepIdx) {
        const pt = s[i];
        const nx = -pt.tz;
        const nz = pt.tx;
        const px = pt.x + nx * side * (hw + 0.08);
        const pz = pt.z + nz * side * (hw + 0.08);

        if (i % lanternEvery === 0 && path.style !== 'boardwalk') {
          const pillar = createStoneLanternPillar(mats, 0.98, true);
          pillar.scale.setScalar(0.84);
          pillar.position.set(px, pt.y, pz);
          g.add(pillar);
        } else {
          const post = new THREE.Mesh(postGeo, mats.darkTeak);
          post.position.set(px, pt.y + 0.48, pz);
          post.castShadow = true;
          g.add(post);
        }

        const nextI = Math.min(n - 1, i + stepIdx);
        if (nextI > i) {
          const pt2 = s[nextI];
          const nx2 = -pt2.tz;
          const nz2 = pt2.tx;
          const px2 = pt2.x + nx2 * side * (hw + 0.08);
          const pz2 = pt2.z + nz2 * side * (hw + 0.08);
          const dx = px2 - px;
          const dy = pt2.y - pt.y;
          const dz = pz2 - pz;
          const segLen = Math.hypot(dx, dy, dz) + 0.06;
          const yaw = Math.atan2(dx, dz);
          const pitch = -Math.atan2(dy, Math.hypot(dx, dz));

          const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, segLen), mats.darkTeak);
          topRail.position.set((px + px2) * 0.5, (pt.y + pt2.y) * 0.5 + 0.88, (pz + pz2) * 0.5);
          topRail.rotation.order = 'YXZ';
          topRail.rotation.y = yaw;
          topRail.rotation.x = pitch;
          g.add(topRail);

          const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, segLen), mats.warmTimber);
          midRail.position.set((px + px2) * 0.5, (pt.y + pt2.y) * 0.5 + 0.48, (pz + pz2) * 0.5);
          midRail.rotation.order = 'YXZ';
          midRail.rotation.y = yaw;
          midRail.rotation.x = pitch;
          g.add(midRail);
        }
      }
    }
  }

  return g;
}

export interface IslandViewpointBuildResult {
  group: THREE.Group;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, explorable 3D Island Viewpoint destination:
 * - Sculpted granite cliff faces, boulders, weathered rock outcrops & offshore sea-stack islets
 * - Cliffside coastal waterfall trickle & sea surf foam rings
 * - Instanced tropical palms, broadleaf shrubs, ferns & vivid hibiscus/bougainvillea flora
 * - Winding stone walkways, staircases, elevated wooden walkway, Trailhead Plaza, Info Board & Directional Sign
 * - Two Secondary Cliffside Viewing Decks with benches, lanterns & binoculars
 * - Hero Main Observation Platform & Octagonal Thatched Lookout Gazebo with 360° panoramic views!
 */
export function buildIslandViewpointEnvironment(
  mats: HarbourMaterialPalette,
  waterfallMat: THREE.ShaderMaterial,
  sampleTerrainY: (x: number, z: number) => number
): IslandViewpointBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_IslandViewpoint';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const mistClouds: THREE.Mesh[] = [];

  // =========================================================================
  // 1. JUNCTION PLAZAS & WINDING PATHWAYS / STAIRCASES / ELEVATED WALKWAY
  // =========================================================================
  const pathGroup = new THREE.Group();
  pathGroup.name = 'IslandViewpointPaths';

  for (const jp of VIEWPOINT_PLAZAS) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(jp.r, jp.r + 0.35, 0.45, 20),
      mats.coastalPathStone
    );
    disc.position.set(jp.x, jp.y - 0.18, jp.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }

  for (const pathDef of VIEWPOINT_PATHS) {
    pathGroup.add(buildViewpointPathMesh(pathDef, mats));
  }
  group.add(pathGroup);

  // =========================================================================
  // 2. HERO MAIN OBSERVATION PLATFORM (SUMMIT OCTAGONAL GAZEBO & VIEWPOINT)
  // =========================================================================
  // Entrance angle faces southeast toward the Grand Summit Staircase (-93.8, -94.2)
  const entranceAngle = Math.atan2(-93.8 - IV_MAIN_CENTER_X, -94.2 - IV_MAIN_CENTER_Z);
  const mainPlatform = buildMainObservationPlatform(
    IV_MAIN_CENTER_X,
    IV_MAIN_Y,
    IV_MAIN_CENTER_Z,
    IV_MAIN_RADIUS,
    entranceAngle,
    mats,
    interactables,
    circleColliders
  );
  group.add(mainPlatform);

  // =========================================================================
  // 3. SECONDARY CLIFFSIDE VIEWING DECKS & RESTING TERRACE
  // =========================================================================
  for (const deckSpec of VIEWPOINT_SECONDARY_DECKS) {
    group.add(
      buildSecondaryViewingDeck(deckSpec, mats, interactables, circleColliders, boxColliders)
    );
  }

  // =========================================================================
  // 4. TRAILHEAD FACILITIES (INFO BOARD, DIRECTIONAL SIGN, WASTE BIN)
  // =========================================================================
  group.add(
    buildViewpointInfoBoard(
      'iv_info_board',
      new THREE.Vector3(-59.8, 3.10, -64.4),
      -0.78,
      mats,
      interactables,
      circleColliders
    )
  );
  group.add(
    buildDirectionalSign(
      new THREE.Vector3(-63.8, 3.10, -61.8),
      0.72,
      mats,
      circleColliders
    )
  );
  group.add(buildWasteBin(new THREE.Vector3(-60.2, 3.10, -61.6), mats, circleColliders));

  // =========================================================================
  // 5. DRAMATIC GRANITE CLIFF FACES, BOULDERS & OFFSHORE SEA-STACK ISLETS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'IslandViewpointCliffsAndRocks';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.88, 2);
  const addCliffFormation = (
    rx: number,
    ry: number,
    rz: number,
    sc: number,
    seed: number,
    withMoss = true
  ) => {
    const cluster = createSculptedCliffCluster(sc * 1.18, sc * 1.65, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    if (withMoss) {
      const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
      cap.scale.set(sc * 0.56, sc * 0.22, sc * 0.52);
      cap.position.set(rx + 0.12, ry + sc * 0.68, rz - 0.08);
      rocksGroup.add(cap);
    }
  };

  // Steep craggy cliff walls ringing the summit gazebo & descending to the turquoise cove
  const summitCliffSites: [number, number, number, number][] = [
    [-108.5, 4.2, -101.0, 5.4],
    [-106.0, 6.2, -91.5, 5.2],
    [-101.5, 6.8, -87.5, 4.6],
    [-105.0, 5.5, -108.5, 5.6],
    [-95.0, 6.4, -110.0, 5.2],
    [-88.5, 5.8, -103.5, 4.8],
    [-112.0, 0.8, -96.5, 4.8],
    [-110.5, 0.6, -86.5, 4.4],
    [-102.5, 1.2, -80.5, 4.5],
    [-93.5, 1.8, -76.5, 4.2],
    [-86.0, 2.2, -73.0, 3.8],
    [-81.5, 1.2, -68.5, 3.6],
    // Rocky ridge boulders framing the ascent
    [-67.5, 3.6, -64.0, 2.8],
    [-73.0, 5.4, -67.5, 3.1],
    [-77.5, 7.2, -74.5, 2.6],
    [-84.5, 9.2, -88.0, 3.4],
    [-89.5, 10.6, -96.5, 3.8],
  ];
  summitCliffSites.forEach(([x, y, z, sc], i) => addCliffFormation(x, y, z, sc, 700 + i * 11, true));

  // Offshore coastal sea-stack islets (Reference 2 & Reference 5)
  const seaStackSites: [number, number, number, number][] = [
    [-128.0, 1.4, -96.0, 5.6],
    [-132.5, 0.2, -93.0, 3.6],
    [-124.0, 0.4, -99.5, 3.8],
    [-124.5, 1.0, -72.0, 4.8],
    [-128.2, 0.1, -69.5, 3.2],
    [-120.5, 0.1, -74.8, 3.0],
    [-116.5, 1.6, -121.0, 5.8],
    [-121.5, 0.2, -118.0, 3.5],
  ];
  seaStackSites.forEach(([x, y, z, sc], i) => addCliffFormation(x, y, z, sc, 910 + i * 13, true));

  // White ocean surf foam rings around the cliff base & offshore sea-stacks!
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xf0fcff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const foamSites: [number, number, number][] = [
    [-128.0, -96.0, 10.8],
    [-124.5, -72.0, 9.2],
    [-116.5, -121.0, 11.2],
    [-112.5, -92.0, 8.6],
    [-106.0, -82.0, 7.8],
  ];
  for (const [fx, fz, fr] of foamSites) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(fr * 0.72, fr, 24), foamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(fx, 0.08, fz);
    rocksGroup.add(ring);
  }
  group.add(rocksGroup);

  // =========================================================================
  // 6. CLIFFSIDE COASTAL WATERFALL TRICKLE & RISING MIST (Reference 2 & 3)
  // =========================================================================
  const cliffWf = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 11.5, 4, 10), waterfallMat);
  cliffWf.position.set(-108.4, 5.2, -89.8);
  cliffWf.rotation.set(-0.18, -Math.PI * 0.62, 0);
  group.add(cliffWf);

  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1.9, 10, 8);
  const mistPts: [number, number, number, number][] = [
    [-110.2, 0.65, -88.8, 1.3],
    [-108.8, 0.55, -87.4, 1.1],
  ];
  mistPts.forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.4, sc * 0.45, sc * 1.15);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = idx * 2.1 + 1.3;
    group.add(m);
    mistClouds.push(m);
  });

  // =========================================================================
  // 7. INSTANCED TROPICAL PALMS, SHRUBS, FERNS & HIBISCUS BLOSSOMS
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'IslandViewpointVegetation';

  // Curved palm trunk geometry
  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 2.0, 0),
    new THREE.Vector3(0.62, 4.1, 0),
    new THREE.Vector3(0.95, 5.8, 0),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.20, 8, false);
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < tPos.count; v++) {
    const frac = THREE.MathUtils.clamp(tPos.getY(v) / 5.8, 0, 1);
    const c = trunkCurve.getPoint(frac);
    const taper = THREE.MathUtils.lerp(1.2, 0.55, frac);
    tPos.setX(v, c.x + (tPos.getX(v) - c.x) * taper);
    tPos.setZ(v, c.z + (tPos.getZ(v) - c.z) * taper);
  }
  trunkGeo.computeVertexNormals();

  // Curved palm frond geometry
  const frondGeo = new THREE.PlaneGeometry(2.05, 4.2, 4, 7);
  frondGeo.translate(0, 2.1, 0);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const t = fy / 4.2;
    fPos.setXYZ(i, fx, fy * 0.92, Math.pow(t, 1.85) * 1.6 + Math.abs(fx) * 0.16);
  }
  frondGeo.computeVertexNormals();

  // Curated palm placements framing the summit gazebo, slopes, stairs & offshore sea-stacks (all clear of walkways!)
  const palmCoords: [number, number, number][] = [
    // Framing the summit gazebo (matches Reference 2 & Reference 5!)
    [-106.8, -104.2, 1.18],
    [-93.5, -108.5, 1.24],
    [-89.0, -98.5, 1.15],
    [-105.5, -90.5, 1.10],
    // Along the ascending cliffside slopes & staircases
    [-86.0, -94.0, 1.18],
    [-79.5, -89.5, 1.22],
    [-74.5, -84.5, 1.16],
    [-68.0, -78.5, 1.20],
    [-64.5, -72.5, 1.12],
    [-58.5, -67.5, 1.16],
    [-54.5, -60.5, 1.10],
    [-51.0, -53.5, 1.08],
    [-67.0, -59.5, 1.12],
    [-73.5, -66.5, 1.14],
    [-81.5, -72.5, 1.10],
    [-89.5, -77.5, 1.16],
    [-95.5, -84.0, 1.12],
    [-77.5, -96.5, 1.24],
    [-83.5, -104.5, 1.28],
    // Wind-shaped palms crowning the offshore sea-stacks!
    [-127.8, -95.6, 0.96],
    [-129.2, -97.2, 0.84],
    [-124.2, -71.8, 0.92],
    [-116.2, -120.8, 1.02],
  ];

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.palmBarkMat, palmCoords.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const frondsPerPalm = 10;
  const frondInst = new THREE.InstancedMesh(
    frondGeo,
    mats.palmFrondMat,
    palmCoords.length * frondsPerPalm
  );

  const dummy = new THREE.Object3D();
  const frondDummy = new THREE.Object3D();
  const tipWorld = new THREE.Vector3();
  let frondIdx = 0;

  for (let i = 0; i < palmCoords.length; i++) {
    const [px, pz, sc] = palmCoords[i];
    const py = Math.max(0.8, sampleTerrainY(px, pz) - 0.15);
    const yaw = (i * 2.13) % (Math.PI * 2);

    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    tipWorld.copy(trunkPts[3]).multiplyScalar(sc).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    tipWorld.add(dummy.position);

    for (let f = 0; f < frondsPerPalm; f++) {
      const isUpper = f >= 6;
      const tierCount = isUpper ? 4 : 6;
      const fa = ((f % tierCount) / tierCount) * Math.PI * 2 + (isUpper ? 0.55 : 0) + yaw;
      frondDummy.position.copy(tipWorld);
      frondDummy.rotation.order = 'YXZ';
      frondDummy.rotation.set(isUpper ? 0.52 : 0.95, fa, 0);
      frondDummy.scale.setScalar(sc * (isUpper ? 0.82 : 1.04));
      frondDummy.updateMatrix();
      frondInst.setMatrixAt(frondIdx++, frondDummy.matrix);
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  vegGroup.add(trunkInst);
  vegGroup.add(frondInst);

  // Instanced lush tropical hillside shrubs & cliffside flowering bushes
  const shrubGeo = new THREE.IcosahedronGeometry(0.72, 2);
  const sPos = shrubGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const n = 1.0 + Math.sin(x * 5.0 + y * 3.5) * 0.11 + Math.cos(z * 4.5 - x * 3.0) * 0.09;
    sPos.setXYZ(i, x * n, y * n, z * n);
  }
  shrubGeo.computeVertexNormals();

  const bushSites: [number, number, number][] = [
    [-56.8, -48.5, 1.5], [-52.2, -55.2, 1.7], [-61.5, -56.5, 1.6],
    [-65.8, -63.0, 1.6], [-66.5, -72.8, 1.8], [-73.5, -67.8, 1.85],
    [-75.5, -77.5, 1.75], [-80.5, -76.5, 1.65], [-85.0, -84.0, 1.7],
    [-89.5, -86.5, 1.8], [-92.5, -89.5, 1.75], [-96.5, -90.5, 1.9],
    [-105.2, -96.5, 1.85], [-104.8, -104.0, 1.95], [-95.5, -107.2, 1.9],
    [-89.0, -101.0, 1.8], [-78.5, -86.0, 2.0], [-71.5, -81.0, 2.1],
    [-66.5, -76.0, 1.9], [-83.5, -93.0, 2.0], [-87.0, -74.5, 1.85],
    [-93.5, -79.5, 1.95], [-101.5, -86.5, 1.85], [-106.5, -99.5, 1.75],
    [-127.6, -96.2, 1.5], [-124.6, -72.2, 1.4], [-116.6, -120.6, 1.6],
  ];

  const shrubInst = new THREE.InstancedMesh(shrubGeo, mats.tropicalBushMat, bushSites.length * 2);
  const flowerCardGeo = new THREE.PlaneGeometry(0.96, 0.96);
  let sIdx = 0;

  for (let i = 0; i < bushSites.length; i++) {
    const [bx, bz, r] = bushSites[i];
    const by = Math.max(0.8, sampleTerrainY(bx, bz));

    for (let l = 0; l < 2; l++) {
      const ang = i * 1.4 + l * 2.2;
      const ox = l === 0 ? 0 : Math.cos(ang) * r * 0.45;
      const oz = l === 0 ? 0 : Math.sin(ang) * r * 0.45;
      const ls = l === 0 ? r : r * 0.76;
      dummy.position.set(bx + ox, by + ls * 0.32, bz + oz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(ls * 1.18, ls * 0.68, ls * 1.12);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(sIdx++, dummy.matrix);
    }

    // Vivid hibiscus / bougainvillea blossoms along the viewpoint cliffs & stairs
    if (i % 2 === 0) {
      const fMat = mats.flowerCardMats[i % mats.flowerCardMats.length];
      for (let k = 0; k < 2; k++) {
        const fl = new THREE.Mesh(flowerCardGeo, fMat);
        fl.scale.setScalar(r * 0.56);
        fl.position.set(bx, by + r * 0.72, bz);
        fl.rotation.y = i * 0.7 + (k * Math.PI) / 2;
        vegGroup.add(fl);
      }
    }
  }
  shrubInst.instanceMatrix.needsUpdate = true;
  vegGroup.add(shrubInst);
  group.add(vegGroup);

  return {
    group,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
  };
}
