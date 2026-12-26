import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import {
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourDoorController,
  HarbourInteractable,
} from './harbourTypes';
import {
  buildCrystalBeachBuildings,
  getCrystalBeachBuildingZoneName,
  isInsideCrystalBeachBuildingFootprint,
  sampleCrystalBeachBuildingWalkableY,
} from './crystalBeachBuildings';

/**
 * Geographical anchor for Crystal Beach in the continuous Paradise Island 3D world.
 * Positioned West-Northwest of Island Arrival Harbour (0, 0) matching the Paradise Island Master Map.
 */
export const CRYSTAL_BEACH_CENTER_X = -86.0;
export const CRYSTAL_BEACH_CENTER_Z = -31.5;

/** Default player spawn when entering Crystal Beach directly from the Paradise Island World Map. */
export const CRYSTAL_BEACH_SPAWN = {
  x: -63.8,
  z: -30.5,
  rotY: -Math.PI * 0.58, // Facing West-Southwest across the wide crescent sand, turquoise bay & waterfall headland
};

/** Wooden coastal footbridge spanning a rocky tidal gully along the Harbour -> Crystal Beach walkway. */
export const COASTAL_FOOTBRIDGE_X_MIN = -49.6;
export const COASTAL_FOOTBRIDGE_X_MAX = -42.4;
export const COASTAL_FOOTBRIDGE_Z = -19.5;
export const COASTAL_FOOTBRIDGE_BASE_Y = 2.08;
export const COASTAL_FOOTBRIDGE_ARCH_H = 0.42;
export const COASTAL_FOOTBRIDGE_HALF_W = 1.65;

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

export interface CoastalPathDef {
  id: string;
  halfWidth: number;
  points: [number, number, number][];
  samples: SplineSample[];
  hasSteps?: boolean;
  stoneBorder?: boolean;
}

function buildSplineSamples(points: [number, number, number][], steps = 40): SplineSample[] {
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

function defineCoastalPath(
  id: string,
  halfWidth: number,
  points: [number, number, number][],
  opts?: { steps?: number; hasSteps?: boolean; stoneBorder?: boolean }
): CoastalPathDef {
  return {
    id,
    halfWidth,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 40),
    hasSteps: opts?.hasSteps,
    stoneBorder: opts?.stoneBorder ?? true,
  };
}

/**
 * Continuous coastal stone pathways connecting Island Arrival Harbour's western exits
 * smoothly over the lush coastal ridge and wooden tidal footbridge to Crystal Beach's
 * crescent promenade, beach sand entries, and northwest headland overlook.
 */
export const CRYSTAL_BEACH_PATHS: CoastalPathDef[] = [
  // 1. Primary Continuous Coastal Path: Harbour West Outer Junction -> Coastal Ridge -> Footbridge -> Crystal Beach SE Entrance
  defineCoastalPath(
    'harbour_to_cb_main_east',
    1.62,
    [
      [-24.2, 1.52, -21.6], // Joins existing Harbour West Outer Junction Plaza seamlessly!
      [-29.2, 1.78, -20.2],
      [-34.6, 2.02, -19.2],
      [-39.2, 2.12, -19.3],
      [-42.6, 2.08, -19.5], // East abutment of the wooden tidal footbridge
    ],
    { steps: 36, hasSteps: true }
  ),
  // 2. Harbour West Coastal Direct Connector (from Harbour's west_outer_coastal at [-27.8, -14.8] onto the main coastal ridge)
  defineCoastalPath(
    'harbour_west_shore_to_cb',
    1.52,
    [
      [-27.8, 1.36, -14.8], // Joins existing west_outer_coastal directly!
      [-30.5, 1.66, -17.4],
      [-34.6, 2.02, -19.2],
    ],
    { steps: 20, hasSteps: true }
  ),
  // 3. West side of Wooden Tidal Footbridge -> Crystal Beach South-East Entrance Plaza
  defineCoastalPath(
    'harbour_to_cb_main_west',
    1.62,
    [
      [-49.4, 2.08, -19.5], // West abutment of the wooden tidal footbridge
      [-53.8, 1.88, -20.4],
      [-58.6, 1.58, -22.2],
      [-63.0, 1.32, -23.8], // Crystal Beach South-East Entrance Plaza
    ],
    { steps: 32, hasSteps: true }
  ),
  // 4. Crystal Beach Crescent Coastal Promenade hugging the lush back edge of the entire bay
  defineCoastalPath(
    'cb_crescent_promenade',
    1.6,
    [
      [-63.0, 1.32, -23.8],
      [-59.2, 1.38, -29.8],
      [-58.4, 1.44, -36.8],
      [-61.4, 1.48, -44.2],
      [-68.0, 1.46, -50.6],
      [-76.8, 1.40, -54.8],
      [-86.6, 1.36, -55.8],
      [-95.8, 1.38, -53.2],
      [-102.4, 1.48, -48.6],
    ],
    { steps: 64 }
  ),
  // 5. South-East Beach Sand Entry Spur (from SE Entrance Plaza gently down onto warm dry sand)
  defineCoastalPath(
    'cb_south_sand_entry',
    1.5,
    [
      [-63.0, 1.32, -23.8],
      [-66.5, 1.06, -23.2],
      [-70.2, 0.78, -22.4],
    ],
    { steps: 16, hasSteps: true }
  ),
  // 6. Central Beach Sand Entry Spur (from mid-promenade down onto the wide center crescent beach)
  defineCoastalPath(
    'cb_center_sand_entry',
    1.55,
    [
      [-58.6, 1.42, -34.2],
      [-62.4, 1.16, -33.6],
      [-65.8, 0.88, -33.0],
    ],
    { steps: 16, hasSteps: true }
  ),
  // 7. North Beach Sand Entry Spur (from northern promenade down onto the north crescent sand)
  defineCoastalPath(
    'cb_north_sand_entry',
    1.5,
    [
      [-80.8, 1.38, -55.4],
      [-82.4, 1.12, -52.2],
      [-83.8, 0.84, -49.2],
    ],
    { steps: 16, hasSteps: true }
  ),
  // 8. North-West Headland Scenic Overlook Trail (natural stone path onto the rocky NW promontory)
  defineCoastalPath(
    'cb_nw_headland_trail',
    1.45,
    [
      [-102.4, 1.48, -48.6],
      [-105.6, 1.66, -45.4],
      [-107.6, 1.78, -41.8],
    ],
    { steps: 18 }
  ),
];

export const CRYSTAL_BEACH_PLAZAS: { x: number; y: number; z: number; r: number }[] = [
  { x: -34.6, y: 2.02, z: -19.2, r: 2.4 }, // Coastal Ridge Overlook Junction
  { x: -63.0, y: 1.32, z: -23.8, r: 2.7 }, // Crystal Beach Entrance Stone Plaza
  { x: -107.6, y: 1.78, z: -41.8, r: 2.4 }, // NW Headland Overlook Terrace
];

/**
 * Polar shoreline radius of Crystal Beach's sweeping crescent bay around
 * (CRYSTAL_BEACH_CENTER_X, CRYSTAL_BEACH_CENTER_Z).
 * Valid for angles wrapping the North, East, and South-East sides of the bay:
 * theta in [-2.35, +1.05] (0 = East inland, -PI/2 = North inland, +PI/2 = South headland).
 */
export function sampleCrystalBeachShoreRadius(theta: number): number {
  // Smooth organic C-shaped bay curve: ~17.5m-19.5m water radius before the wet sand begins
  const organic =
    Math.sin(theta * 2.0 + 0.4) * 1.15 +
    Math.cos(theta * 3.0 - 0.6) * 0.55;
  // Slightly wider pocket in the northeast curve, tighter near the rocky headlands
  const bayPocket = Math.exp(-Math.pow((theta + 0.55) / 1.15, 2)) * 2.2;
  return 17.6 + bayPocket + organic;
}

/**
 * Evaluates whether (x, z) lies inside the Crystal Beach crescent bay geometry
 * and returns signed distance from the waterline (positive = inland on sand/land, negative = in cove water).
 */
function sampleCrescentBayMetrics(x: number, z: number): {
  r: number;
  theta: number;
  shoreR: number;
  inlandDist: number;
  inArc: boolean;
} {
  const dx = x - CRYSTAL_BEACH_CENTER_X;
  const dz = z - CRYSTAL_BEACH_CENTER_Z;
  const r = Math.hypot(dx, dz);
  const theta = Math.atan2(dz, dx); // [-PI, +PI]
  const shoreR = sampleCrystalBeachShoreRadius(theta);
  const inlandDist = r - shoreR;
  // Crescent land arc wraps from NW headland (-2.42 rad) through North (-PI/2) & East (0) to SE headland (+1.02 rad)
  const inArc = theta >= -2.42 && theta <= 1.02;
  return { r, theta, shoreR, inlandDist, inArc };
}

/**
 * Nearest distance & elevation to any Crystal Beach / Coastal Connection stone path or plaza,
 * used both for terrain grading (so zero grass pokes through paving) and walkability.
 */
export function sampleNearestCoastalPathGrade(x: number, z: number): {
  dist: number;
  y: number;
  onPath: boolean;
} {
  let bestD = Infinity;
  let bestY = 1.4;
  let onPath = false;

  for (let i = 0; i < CRYSTAL_BEACH_PLAZAS.length; i++) {
    const jp = CRYSTAL_BEACH_PLAZAS[i];
    const d = Math.hypot(x - jp.x, z - jp.z) - jp.r;
    if (d < bestD) {
      bestD = d;
      bestY = jp.y;
      if (d <= 0) onPath = true;
    }
  }

  for (let p = 0; p < CRYSTAL_BEACH_PATHS.length; p++) {
    const path = CRYSTAL_BEACH_PATHS[p];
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
 * Seamless terrain height contribution for Crystal Beach and the Harbour-to-Crystal-Beach
 * coastal corridor. Blends smoothly with Island Arrival Harbour's terrain around X in [-38, -26].
 */
export function blendCrystalBeachTerrainY(x: number, z: number, harbourY: number): number {
  // Smooth east-to-west blend weight: 0 at Harbour (x >= -28), 1 in Crystal Beach corridor (x <= -42)
  const westBlend = THREE.MathUtils.smoothstep(-x, 28.0, 44.0);
  if (westBlend <= 0.0001) {
    // Still grade gently under the easternmost coastal path spur near x = -28..-24
    const pg = sampleNearestCoastalPathGrade(x, z);
    if (pg.dist < 1.8) {
      const b = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.1, 1.8);
      return THREE.MathUtils.lerp(harbourY, pg.y - 0.14, b);
    }
    return harbourY;
  }

  const m = sampleCrescentBayMetrics(x, z);

  // Start with gentle deep seabed sloping down away from the island
  let cbY = -2.35;

  // 1. Main Island Landmass & Crescent Beach behind the bay (theta in [-2.55, +1.15])
  const arcFadeNW = THREE.MathUtils.smoothstep(m.theta, -2.62, -2.18);
  const arcFadeSE = 1.0 - THREE.MathUtils.smoothstep(m.theta, 0.85, 1.24);
  // Keep Crystal Beach's own crescent hill profile bounded to Crystal Beach (x < -52) and north of the south coast!
  const cbDomainX = THREE.MathUtils.smoothstep(-x, 48.0, 62.0);
  const cbDomainZ = 1.0 - THREE.MathUtils.smoothstep(z, -16.0, -4.0);
  const arcMask = arcFadeNW * arcFadeSE * Math.max(cbDomainX, cbDomainZ * THREE.MathUtils.smoothstep(-x, 38.0, 56.0));

  if (arcMask > 0.001) {
    let profileY: number;
    if (m.inlandDist < -10.0) {
      // Mid-to-deep bay seabed
      profileY = -2.1;
    } else if (m.inlandDist < 0.0) {
      // Crystal-clear shallow sandy seabed sloping gently up to the shoreline!
      const t = (m.inlandDist + 10.0) / 10.0; // 0 at -10m, 1 at waterline
      profileY = THREE.MathUtils.lerp(-1.95, 0.04, Math.pow(t, 1.35));
    } else if (m.inlandDist < 12.8) {
      // Wide crescent sandy beach: wet sand (0.04..0.32) -> warm dry powdery sand (0.32..1.18)
      const t = m.inlandDist / 12.8;
      profileY = 0.04 + Math.pow(t, 0.82) * 1.16;
    } else {
      // Lush green coastal berm & rolling tropical hills behind the beach (capped cleanly near the coastal corridor!)
      const behind = m.inlandDist - 12.8;
      const hillEnv = THREE.MathUtils.smoothstep(-z, 26.0, 48.0);
      const hillNoise =
        Math.sin(x * 0.09 + z * 0.07) * 1.5 +
        Math.cos(x * 0.17 - z * 0.13) * 0.95;
      const gentleBerm = 1.2 + Math.min(2.4, behind * 0.16);
      const backHills = 1.2 + Math.min(13.5, Math.pow(behind / 15.0, 1.2) * 8.5) + Math.max(0, hillNoise * THREE.MathUtils.smoothstep(behind, 4.0, 16.0));
      profileY = THREE.MathUtils.lerp(gentleBerm, backHills, hillEnv);
    }
    cbY = THREE.MathUtils.lerp(cbY, profileY, arcMask);
  }

  // 2. Coastal Ridge Land Bridge connecting Harbour West Headland (-34, -19) to Crystal Beach SE (-63, -24)
  const ridgeDistZ = Math.abs(z - (-19.8 - THREE.MathUtils.clamp((-x - 32) / 32, 0, 1) * 4.0));
  const ridgeMaskX = THREE.MathUtils.smoothstep(-x, 26.0, 34.0) * (1.0 - THREE.MathUtils.smoothstep(-x, 56.0, 66.0));
  if (ridgeMaskX > 0.001 && ridgeDistZ < 14.0) {
    const ridgeT = 1.0 - THREE.MathUtils.smoothstep(ridgeDistZ, 3.0, 14.0);
    const ridgeH = 2.05 + Math.sin(x * 0.22) * 0.25;
    cbY = Math.max(cbY, THREE.MathUtils.lerp(-1.6, ridgeH, ridgeT * ridgeMaskX));
  }

  // Carve scenic shallow rocky tidal gully right underneath the Wooden Coastal Footbridge (X in [-49.5, -42.5])!
  const gullyDistX = Math.abs(x - -46.0);
  if (gullyDistX < 5.5 && z > -28.0 && z < -6.0) {
    const gMaskX = 1.0 - THREE.MathUtils.smoothstep(gullyDistX, 1.6, 5.2);
    const gMaskZ = THREE.MathUtils.smoothstep(z, -27.5, -22.5);
    const gullyCarve = gMaskX * gMaskZ;
    cbY = THREE.MathUtils.lerp(cbY, -0.78, gullyCarve * 0.92);
  }

  // 3. South-West Rocky Waterfall Headland (framing the south mouth of Crystal Beach!)
  //    Matches Reference Images 2, 3, 4 & 5: craggy twin-peak granite headland with cascading waterfalls!
  const dSwHead1 = Math.hypot((x + 75.5) / 11.5, (z + 11.0) / 9.2);
  if (dSwHead1 < 1.2) {
    const lift = Math.pow(Math.max(0, 1.0 - dSwHead1 / 1.2), 1.25) * 9.8;
    cbY = Math.max(cbY, -0.5 + lift);
  }
  const dSwHead2 = Math.hypot((x + 87.5) / 9.8, (z + 7.5) / 8.5);
  if (dSwHead2 < 1.2) {
    const lift = Math.pow(Math.max(0, 1.0 - dSwHead2 / 1.2), 1.3) * 8.4;
    cbY = Math.max(cbY, -0.5 + lift);
  }

  // 4. Hero Offshore Palm-Crowned Sea-Stack Islet (West-Southwest mouth of Crystal Beach!)
  const dIslet = Math.hypot((x + 109.0) / 9.2, (z + 18.5) / 8.2);
  if (dIslet < 1.18) {
    const lift = Math.pow(Math.max(0, 1.0 - dIslet / 1.18), 1.35) * 7.2;
    cbY = Math.max(cbY, -0.6 + lift);
  }

  // 5. North-West Rocky Headland & Island Viewpoint Cliff Slope (framing the north mouth!)
  const dNwHead = Math.hypot((x + 110.5) / 11.8, (z + 45.5) / 10.5);
  if (dNwHead < 1.25) {
    const lift = Math.pow(Math.max(0, 1.0 - dNwHead / 1.25), 1.2) * 11.5;
    cbY = Math.max(cbY, -0.5 + lift);
  }

  // 6. Lush Northern & North-Eastern Mountain Backdrop behind Crystal Beach (Z < -54, X < -25)
  if (z < -52.0 && x < -20.0) {
    const distN = (-52.0 - z) / 22.0;
    const westEnv = THREE.MathUtils.smoothstep(-x, 22.0, 48.0) * (1.0 - THREE.MathUtils.smoothstep(-x, 118.0, 145.0));
    const ridge =
      Math.sin(x * 0.11) * 2.8 +
      Math.cos(x * 0.21 + z * 0.12) * 1.9 +
      Math.sin(x * 0.06 - z * 0.09) * 3.4;
    const mtnY = 2.0 + Math.pow(Math.max(0, distN), 1.08) * 18.5 + ridge;
    cbY = Math.max(cbY, THREE.MathUtils.lerp(cbY, mtnY, westEnv));
  }

  // Blend smoothly with Harbour terrain in the transition band X in [-44, -28]
  let y = THREE.MathUtils.lerp(harbourY, cbY, westBlend);

  // Grade terrain cleanly underneath all Crystal Beach & connecting coastal pathways
  const pg = sampleNearestCoastalPathGrade(x, z);
  if (pg.dist < 2.8) {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.15, 2.8);
    y = THREE.MathUtils.lerp(y, pg.y - 0.16, blend);
  }

  return y;
}

/**
 * Computes rich tropical vertex color for Crystal Beach & coastal corridor terrain
 * (seabed aqua sand -> wet golden sand -> powdery dry cream sand -> coastal grass -> deep jungle -> granite cliffs).
 */
export function sampleCrystalBeachTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x > -34.0) return false;

  const m = sampleCrescentBayMetrics(x, z);
  const isBeachArc = m.theta >= -2.38 && m.theta <= 0.98 && m.inlandDist >= -2.5 && m.inlandDist <= 13.4;

  const cSeabed = new THREE.Color(0x52c4bc);
  const cShallowSand = new THREE.Color(0x9ed8c8);
  const cWetSand = new THREE.Color(0xcab082);
  const cDrySand = new THREE.Color(0xf3e4c6);
  const cLushGrass = new THREE.Color(0x3b812e);
  const cDeepJungle = new THREE.Color(0x21521e);
  const cGranite = new THREE.Color(0x887f76);

  if (y < -0.15) {
    out.copy(cSeabed).lerp(cShallowSand, THREE.MathUtils.clamp((y + 1.8) / 1.65, 0, 1));
  } else if (isBeachArc && y < 0.34) {
    out.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.12) / 0.46, 0, 1));
  } else if (isBeachArc && y < 1.32) {
    const ripple = Math.sin(x * 0.9 + z * 0.8) * 0.04;
    out.copy(cDrySand).offsetHSL(0, 0, ripple);
  } else if (y < 10.5) {
    const grassMix = Math.sin(x * 0.25) * Math.cos(z * 0.24) * 0.5 + 0.5;
    out.copy(cLushGrass).lerp(cDeepJungle, grassMix * 0.52);
  } else {
    out.copy(cDeepJungle).lerp(cGranite, THREE.MathUtils.clamp((y - 10.5) / 8.5, 0.18, 0.72));
  }
  return true;
}

/**
 * Walkable elevation query for the entire Harbour -> Crystal Beach coastal path,
 * wooden tidal footbridge, crescent coastal promenade, sand entry spurs,
 * wide Crystal Beach sand, ankle-deep shoreline shallows, and NW headland overlook.
 */
export function sampleCrystalBeachWalkableY(x: number, z: number): number | null {
  // 0. Crystal Beach Building Decks, Pavilions, Porches & Connecting Aprons
  const buildingY = sampleCrystalBeachBuildingWalkableY(x, z);
  if (buildingY !== null) {
    return buildingY;
  }

  // 1. Wooden Coastal Tidal Footbridge (X in [-49.6, -42.4], Z around -19.5)
  if (
    x >= COASTAL_FOOTBRIDGE_X_MIN - 0.35 &&
    x <= COASTAL_FOOTBRIDGE_X_MAX + 0.35 &&
    Math.abs(z - COASTAL_FOOTBRIDGE_Z) <= COASTAL_FOOTBRIDGE_HALF_W - 0.12
  ) {
    const t = THREE.MathUtils.clamp(
      (x - COASTAL_FOOTBRIDGE_X_MIN) / (COASTAL_FOOTBRIDGE_X_MAX - COASTAL_FOOTBRIDGE_X_MIN),
      0,
      1
    );
    return COASTAL_FOOTBRIDGE_BASE_Y + Math.sin(t * Math.PI) * COASTAL_FOOTBRIDGE_ARCH_H;
  }

  // 2. All Coastal Connection & Crystal Beach Stone Pathways + Plazas
  const pg = sampleNearestCoastalPathGrade(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  // 3. Crystal Beach Crescent Sandy Beach + Walkable Ankle-Deep Turquoise Shallows!
  if (x <= -56.0 && x >= -112.0 && z >= -58.0 && z <= -12.0) {
    const m = sampleCrescentBayMetrics(x, z);
    // Walkable from shallow water edge (inlandDist >= -2.2, ankle-deep wading!) across the entire sand up to the lush berm (inlandDist <= 12.6)
    if (m.theta >= -2.22 && m.theta <= 0.88 && m.inlandDist >= -2.2 && m.inlandDist <= 12.6) {
      if (m.inlandDist < 0.0) {
        // Gentle ankle-deep shallow water wading slope (-0.14m to +0.06m)
        const t = (m.inlandDist + 2.2) / 2.2;
        return THREE.MathUtils.lerp(-0.14, 0.06, t);
      }
      const t = m.inlandDist / 12.6;
      return 0.06 + Math.pow(t, 0.82) * 1.14;
    }
  }

  return null;
}

/**
 * Zone name lookup for Crystal Beach & the continuous coastal walking corridor.
 */
export function getCrystalBeachZoneName(x: number, z: number): string | null {
  if (
    x >= COASTAL_FOOTBRIDGE_X_MIN - 1.2 &&
    x <= COASTAL_FOOTBRIDGE_X_MAX + 1.2 &&
    Math.abs(z - COASTAL_FOOTBRIDGE_Z) <= 3.0
  ) {
    return 'Coastal Tidal Footbridge';
  }
  const bldgZone = getCrystalBeachBuildingZoneName(x, z);
  if (bldgZone) return bldgZone;

  if (x <= -28.0 && x > -59.5 && z <= -14.0 && z >= -26.0) {
    return 'Harbour–Crystal Beach Coastal Path';
  }
  if (x <= -56.0) {
    if (Math.hypot(x + 107.6, z + 41.8) <= 6.2) {
      return 'Crystal Beach · NW Headland Overlook';
    }
    const m = sampleCrescentBayMetrics(x, z);
    if (m.inlandDist < 0.4 && m.inArc) {
      return 'Crystal Beach · Turquoise Shallows';
    }
    if (m.inlandDist >= 0.4 && m.inlandDist <= 12.6 && m.inArc) {
      return 'Crystal Beach · Crescent Sand';
    }
    return 'Crystal Beach · Coastal Promenade';
  }
  return null;
}

/**
 * Builds an irregular natural stone-paved coastal path ribbon matching path.png:
 * textured flagstone surface, natural rounded rock borders, and optional stone steps.
 */
function buildCoastalStonePathMesh(
  path: CoastalPathDef,
  mats: HarbourMaterialPalette,
  rockGeo: THREE.BufferGeometry
): THREE.Group {
  const g = new THREE.Group();
  const s = path.samples;
  const n = s.length;
  const hw = path.halfWidth;
  const isSandSpur = path.id.endsWith('_sand_entry');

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

    // Slight natural width organic undulation along the coastal walkway
    const endFade = isSandSpur ? 1.0 - THREE.MathUtils.smoothstep(i / (n - 1), 0.65, 1.0) : 1.0;
    const wMod = 1.0 + Math.sin(arcLen * 0.45) * 0.04;
    const curHw = hw * wMod;
    const y = s[i].y + 0.08 * endFade - (1.0 - endFade) * 0.04;

    positions.push(s[i].x - nx * curHw, y, s[i].z - nz * curHw);
    positions.push(s[i].x + nx * curHw, y, s[i].z + nz * curHw);

    uvs.push(0, arcLen * 0.32);
    uvs.push(curHw * 0.62, arcLen * 0.32);

    if (i < n - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }

    // Natural weathered stone edging curbs along both borders (taper flush at sand entries)
    const cIn = curHw - 0.04;
    const cOut = curHw + 0.28;
    const cyTop = y + 0.06 * endFade;
    const cyBot = y - 0.34;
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

  // Decorative stone treads on sloped segments
  if (path.hasSteps) {
    const stepGeo = new THREE.BoxGeometry(hw * 1.88, 0.09, 0.36);
    for (let i = 4; i < n - 3; i += 4) {
      const pt = s[i];
      const step = new THREE.Mesh(stepGeo, mats.stonePillar);
      step.position.set(pt.x, pt.y + 0.075, pt.z);
      step.rotation.y = Math.atan2(pt.tx, pt.tz);
      step.receiveShadow = true;
      g.add(step);
    }
  }

  // Embedded natural border stones along the path edges (InstancedMesh for 1 draw call per path)
  if (path.stoneBorder && n >= 6) {
    const borderMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 2; i < n - 2; i += 3) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      for (const side of [-1, 1]) {
        const hash = Math.abs(Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
        if (hash < 0.35) continue;
        const offset = hw + 0.28 + hash * 0.22;
        dummy.position.set(pt.x + nx * side * offset, pt.y - 0.02, pt.z + nz * side * offset);
        dummy.rotation.set(hash * 0.4, hash * Math.PI * 2, (hash - 0.5) * 0.3);
        const sx = 0.32 + hash * 0.34;
        const sy = 0.18 + hash * 0.18;
        const sz = 0.28 + hash * 0.32;
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        borderMatrices.push(dummy.matrix.clone());
      }
    }
    if (borderMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(rockGeo, mats.cliffMat, borderMatrices.length);
      for (let i = 0; i < borderMatrices.length; i++) {
        inst.setMatrixAt(i, borderMatrices[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      g.add(inst);
    }
  }

  return g;
}

/**
 * Builds the rustic tropical wooden coastal footbridge spanning the rocky tidal gully
 * between Harbour's western headland and Crystal Beach (matching path.png's boardwalk accents!).
 */
function buildCoastalFootbridge(mats: HarbourMaterialPalette): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = 'CoastalTidalFootbridge';

  const segments = 12;
  const xStart = COASTAL_FOOTBRIDGE_X_MIN;
  const xEnd = COASTAL_FOOTBRIDGE_X_MAX;
  const bridgeW = COASTAL_FOOTBRIDGE_HALF_W * 2;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const x0 = THREE.MathUtils.lerp(xStart, xEnd, t0);
    const x1 = THREE.MathUtils.lerp(xStart, xEnd, t1);
    const xm = (x0 + x1) * 0.5;

    const y0 = COASTAL_FOOTBRIDGE_BASE_Y + Math.sin(t0 * Math.PI) * COASTAL_FOOTBRIDGE_ARCH_H;
    const y1 = COASTAL_FOOTBRIDGE_BASE_Y + Math.sin(t1 * Math.PI) * COASTAL_FOOTBRIDGE_ARCH_H;
    const ym = (y0 + y1) * 0.5;

    const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.06;
    const slopeZ = Math.atan2(y1 - y0, x1 - x0);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.22, bridgeW), mats.dockTimber);
    deck.position.set(xm, ym - 0.11, COASTAL_FOOTBRIDGE_Z);
    deck.rotation.z = slopeZ;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    bridge.add(deck);

    for (const side of [-1, 1]) {
      const sz = COASTAL_FOOTBRIDGE_Z + side * (bridgeW * 0.5 + 0.04);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.30, 0.18), mats.darkTeak);
      beam.position.set(xm, ym - 0.15, sz);
      beam.rotation.z = slopeZ;
      bridge.add(beam);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.10, 0.12), mats.darkTeak);
      topRail.position.set(xm, ym + 0.90, sz);
      topRail.rotation.z = slopeZ;
      bridge.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.06, 0.08), mats.warmTimber);
      midRail.position.set(xm, ym + 0.48, sz);
      midRail.rotation.z = slopeZ;
      bridge.add(midRail);
    }
  }

  // Timber posts & stone abutments
  const postSteps = 6;
  for (let i = 0; i <= postSteps; i++) {
    const t = i / postSteps;
    const px = THREE.MathUtils.lerp(xStart, xEnd, t);
    const py = COASTAL_FOOTBRIDGE_BASE_Y + Math.sin(t * Math.PI) * COASTAL_FOOTBRIDGE_ARCH_H;

    for (const side of [-1, 1]) {
      const pz = COASTAL_FOOTBRIDGE_Z + side * (bridgeW * 0.5 + 0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.06, 0.16), mats.darkTeak);
      post.position.set(px, py + 0.45, pz);
      post.castShadow = true;
      bridge.add(post);

      if (i === 1 || i === 3 || i === 5) {
        const pileH = py + 1.4;
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, pileH, 8), mats.darkTeak);
        pile.position.set(px, py - pileH * 0.5 - 0.12, COASTAL_FOOTBRIDGE_Z + side * (bridgeW * 0.44));
        bridge.add(pile);
      }
    }
  }

  for (const ax of [xStart - 0.25, xEnd + 0.25]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, bridgeW + 0.7), mats.stonePillar);
    abut.position.set(ax, COASTAL_FOOTBRIDGE_BASE_Y - 1.15, COASTAL_FOOTBRIDGE_Z);
    abut.receiveShadow = true;
    bridge.add(abut);
  }

  return bridge;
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

function createWeatheredRockGeo(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.9, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1.0 +
      Math.sin(x * 3.6 + y * 2.9) * 0.14 +
      Math.cos(z * 4.1 - x * 2.3) * 0.12;
    pos.setXYZ(i, x * n, y * n * 0.78, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface CrystalBeachBuildResult {
  group: THREE.Group;
  mistClouds: THREE.Mesh[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  doors: HarbourDoorController[];
}

/**
 * Builds the complete 3D environment of CRYSTAL BEACH (natural terrain, coastline,
 * continuous Harbour-to-Crystal-Beach coastal stone walking path, AND all 8 architectural
 * structures, beach furniture, coastal props & interactive activities).
 */
export function buildCrystalBeachEnvironment(
  mats: HarbourMaterialPalette,
  waterfallMat: THREE.ShaderMaterial,
  sampleTerrainY: (x: number, z: number) => number
): CrystalBeachBuildResult {
  const group = new THREE.Group();
  group.name = 'CrystalBeachNaturalEnvironment';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const doors: HarbourDoorController[] = [];
  const mistClouds: THREE.Mesh[] = [];

  const weatheredRockGeo = createWeatheredRockGeo();
  const mossCapGeo = new THREE.IcosahedronGeometry(0.85, 2);

  // =========================================================================
  // 1. CONTINUOUS COASTAL STONE WALKWAYS, JUNCTION PLAZAS & TIDAL FOOTBRIDGE
  // =========================================================================
  const pathGroup = new THREE.Group();
  pathGroup.name = 'CrystalBeachCoastalPaths';

  for (const jp of CRYSTAL_BEACH_PLAZAS) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(jp.r, jp.r + 0.24, 0.22, 24),
      mats.coastalPathStone
    );
    disc.position.set(jp.x, jp.y - 0.08, jp.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }

  for (const pathDef of CRYSTAL_BEACH_PATHS) {
    pathGroup.add(buildCoastalStonePathMesh(pathDef, mats, weatheredRockGeo));
  }

  pathGroup.add(buildCoastalFootbridge(mats));
  group.add(pathGroup);

  // =========================================================================
  // 2. GRANITE COASTAL HEADLANDS, OFFSHORE SEA-STACK ISLET & BOULDERS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'CrystalBeachHeadlandsAndRocks';

  const addCliffBoulder = (
    rx: number,
    ry: number,
    rz: number,
    sc: number,
    seed: number,
    addCollider = false,
    withMoss = true
  ) => {
    const cluster = createSculptedCliffCluster(sc * 1.15, sc * 1.52, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    if (withMoss) {
      const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
      cap.scale.set(sc * 0.54, sc * 0.18, sc * 0.48);
      cap.position.set(rx + 0.1, ry + sc * 0.56, rz - 0.06);
      rocksGroup.add(cap);
    }
    if (addCollider) {
      circleColliders.push({ id: `col_cb_rock_${seed}`, x: rx, z: rz, radius: sc * 0.84 });
    }
  };

  // South-West Rocky Waterfall Headland (framing the south mouth of Crystal Beach!)
  const swHeadlandRocks: [number, number, number, number][] = [
    [-70.5, 0.4, -14.2, 3.0],
    [-74.8, 1.2, -11.4, 4.2],
    [-78.5, 1.8, -9.2, 4.5],
    [-82.8, 0.8, -10.5, 3.4],
    [-86.5, 1.4, -7.2, 4.4],
    [-91.2, 0.6, -6.5, 3.6],
    [-94.5, 0.1, -9.8, 2.8],
    [-80.2, 0.2, -15.4, 2.4],
    [-73.2, 0.0, -17.5, 2.0],
    [-68.0, 0.2, -11.5, 2.6],
  ];
  swHeadlandRocks.forEach(([x, y, z, sc], i) => addCliffBoulder(x, y, z, sc, 510 + i * 7, true));

  // Hero Offshore Palm-Crowned Sea-Stack Islet (iconic rock island off the SW mouth!)
  const isletRocks: [number, number, number, number][] = [
    [-109.0, 0.8, -18.5, 4.5],
    [-113.5, 0.3, -17.0, 3.4],
    [-105.2, 0.2, -20.6, 3.2],
    [-108.4, 0.0, -13.8, 2.9],
    [-112.4, -0.1, -22.8, 2.6],
    [-103.5, -0.2, -16.0, 2.2],
    [-116.5, -0.2, -19.8, 2.1],
  ];
  isletRocks.forEach(([x, y, z, sc], i) => addCliffBoulder(x, y, z, sc, 610 + i * 9, false));

  // North-West Rocky Headland & Cliff Point (framing the north mouth of Crystal Beach!)
  const nwHeadlandRocks: [number, number, number, number][] = [
    [-104.5, 0.5, -36.5, 2.8],
    [-108.5, 1.4, -39.5, 3.8],
    [-112.0, 2.2, -44.2, 4.6],
    [-115.2, 1.8, -48.8, 4.4],
    [-109.2, 2.8, -49.5, 4.8],
    [-102.5, 0.2, -33.2, 2.3],
    [-99.8, -0.1, -35.8, 1.8],
    [-116.8, 0.2, -41.5, 2.7],
  ];
  nwHeadlandRocks.forEach(([x, y, z, sc], i) => addCliffBoulder(x, y, z, sc, 710 + i * 7, true));

  // Coastal Ridge & Tidal Gully Framing Boulders along the Harbour -> Crystal Beach Path
  const ridgeRocks: [number, number, number, number][] = [
    [-46.2, -0.1, -14.8, 2.2],
    [-49.8, 0.4, -15.5, 2.1],
    [-42.5, 0.3, -15.2, 2.0],
    [-46.5, 0.2, -23.6, 2.1],
    [-55.5, 0.5, -16.8, 2.6],
    [-61.5, 0.3, -16.2, 2.4],
    [-33.5, 0.8, -24.0, 2.0],
  ];
  ridgeRocks.forEach(([x, y, z, sc], i) => addCliffBoulder(x, y, z, sc, 810 + i * 7, true));

  // Instanced Shoreline Coastal Boulders & Wet-Rock Clusters framing Crystal Beach's sand edges
  const wetRockMat = new THREE.MeshStandardMaterial({
    map: mats.cliffMat.map,
    bumpMap: mats.cliffMat.bumpMap,
    bumpScale: 0.08,
    color: 0x5c5750,
    roughness: 0.48,
    metalness: 0.08,
  });
  const shoreBoulderSites: [number, number, number, boolean][] = [
    [-75.5, -18.5, 1.35, true],
    [-78.0, -16.2, 1.55, false],
    [-71.2, -19.8, 1.05, true],
    [-98.5, -39.5, 1.45, true],
    [-101.2, -37.2, 1.6, false],
    [-95.8, -44.2, 1.25, true],
    [-89.5, -49.5, 1.15, true],
    [-69.5, -45.5, 1.1, true],
    [-65.0, -39.5, 0.95, true],
    [-67.8, -25.8, 0.92, true],
  ];
  const dummy = new THREE.Object3D();
  const shoreRockInst = new THREE.InstancedMesh(weatheredRockGeo, wetRockMat, shoreBoulderSites.length * 2);
  let srIdx = 0;
  for (let i = 0; i < shoreBoulderSites.length; i++) {
    const [bx, bz, sc, addCol] = shoreBoulderSites[i];
    const by = sampleTerrainY(bx, bz);
    dummy.position.set(bx, by + sc * 0.25, bz);
    dummy.rotation.set((i % 3) * 0.2, i * 1.4, 0.12);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc * 1.05);
    dummy.updateMatrix();
    shoreRockInst.setMatrixAt(srIdx++, dummy.matrix);

    // Companion smaller rock nestled beside it
    dummy.position.set(bx + sc * 0.78, by + sc * 0.12, bz - sc * 0.45);
    dummy.rotation.set(0.15, i * 2.1, -0.1);
    dummy.scale.set(sc * 0.65, sc * 0.45, sc * 0.62);
    dummy.updateMatrix();
    shoreRockInst.setMatrixAt(srIdx++, dummy.matrix);

    if (addCol) {
      circleColliders.push({ id: `col_cb_shore_rock_${i}`, x: bx, z: bz, radius: sc * 0.9 });
    }
  }
  shoreRockInst.instanceMatrix.needsUpdate = true;
  shoreRockInst.castShadow = true;
  shoreRockInst.receiveShadow = true;
  rocksGroup.add(shoreRockInst);

  // Instanced Underwater Coral Heads & Submerged Reef Stones across the Crystal Beach Turquoise Cove!
  const coralGeo = new THREE.IcosahedronGeometry(0.65, 1);
  const coralMat = new THREE.MeshStandardMaterial({
    color: 0x2b6a72,
    roughness: 0.86,
    metalness: 0.04,
  });
  const coralSites: [number, number, number][] = [];
  for (let i = 0; i < 42; i++) {
    const h1 = Math.abs((Math.sin(i * 19.19 + 3.7) * 43758.5453) % 1);
    const h2 = Math.abs((Math.sin(i * 73.13 + 9.1) * 43758.5453) % 1);
    const ang = -2.3 + h1 * 3.35;
    const rad = 4.2 + h2 * 13.5;
    const cx = CRYSTAL_BEACH_CENTER_X + Math.cos(ang) * rad;
    const cz = CRYSTAL_BEACH_CENTER_Z + Math.sin(ang) * rad;
    const sc = 0.65 + ((i * 7) % 10) * 0.12;
    coralSites.push([cx, cz, sc]);
  }
  const coralInst = new THREE.InstancedMesh(coralGeo, coralMat, coralSites.length * 2);
  const cTmp = new THREE.Color();
  const coralPalette = [0x296870, 0x3b7876, 0x4f6868, 0x7c5864, 0x30586a];
  let ci = 0;
  for (let i = 0; i < coralSites.length; i++) {
    const [cx, cz, sc] = coralSites[i];
    const cy = Math.min(-0.35, sampleTerrainY(cx, cz) + 0.18);
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0.2 * (i % 3), i * 1.1, 0.1);
    dummy.scale.set(sc * 1.25, sc * 0.52, sc * 1.05);
    dummy.updateMatrix();
    coralInst.setMatrixAt(ci, dummy.matrix);
    coralInst.setColorAt(ci, cTmp.setHex(coralPalette[i % coralPalette.length]));
    ci++;

    dummy.position.set(cx + sc * 0.62, cy - 0.06, cz + sc * 0.35);
    dummy.rotation.set(0.1, i * 1.9, -0.15);
    dummy.scale.set(sc * 0.72, sc * 0.4, sc * 0.68);
    dummy.updateMatrix();
    coralInst.setMatrixAt(ci, dummy.matrix);
    coralInst.setColorAt(ci, cTmp.setHex(coralPalette[(i + 2) % coralPalette.length]));
    ci++;
  }
  coralInst.instanceMatrix.needsUpdate = true;
  if (coralInst.instanceColor) coralInst.instanceColor.needsUpdate = true;
  rocksGroup.add(coralInst);

  group.add(rocksGroup);

  // =========================================================================
  // 3. CASCADING HEADLAND WATERFALLS & RISING MIST (SW Headland!)
  // =========================================================================
  const wfGroup = new THREE.Group();
  wfGroup.name = 'CrystalBeachHeadlandWaterfalls';

  // Primary cascade plunging off the SW headland into the surf (matches Ref 2, 3, 4 & 5!)
  const wf1 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 9.6, 5, 12), waterfallMat);
  wf1.position.set(-76.8, 3.8, -13.2);
  wf1.rotation.set(0.18, -2.55, 0);
  wfGroup.add(wf1);

  // Secondary side cascade on the outer SW headland face
  const wf2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 8.2, 4, 10), waterfallMat);
  wf2.position.set(-88.2, 3.3, -9.8);
  wf2.rotation.set(0.22, -2.95, 0);
  wfGroup.add(wf2);

  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1.9, 10, 8);
  const mistPts: [number, number, number, number][] = [
    [-77.4, 0.55, -14.4, 1.2],
    [-75.8, 0.48, -14.0, 1.0],
    [-88.6, 0.52, -11.2, 1.15],
  ];
  mistPts.forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.4, sc * 0.45, sc * 1.15);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = 2.4 + idx * 1.5;
    wfGroup.add(m);
    mistClouds.push(m);
  });
  group.add(wfGroup);

  // =========================================================================
  // 4. SCATTERED SHELLS & PEBBLES ON CRYSTAL BEACH SAND (INSTANCED)
  // =========================================================================
  const shellGeo = new THREE.ConeGeometry(0.11, 0.22, 6);
  shellGeo.rotateZ(Math.PI * 0.48);
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xf9efe0,
    roughness: 0.42,
    metalness: 0.05,
  });
  const pebbleGeo = new THREE.DodecahedronGeometry(0.13, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x9b9288,
    roughness: 0.78,
    metalness: 0.04,
  });

  const SHELL_COUNT = 90;
  const PEBBLE_COUNT = 120;
  const shellInst = new THREE.InstancedMesh(shellGeo, shellMat, SHELL_COUNT);
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, PEBBLE_COUNT);
  const shellColors = [0xfff4e4, 0xf7d8cf, 0xf2e2be, 0xead0c2];
  const pebbleColors = [0x8d857c, 0x6f6962, 0xa89d8e, 0x7a7672];

  for (let i = 0; i < SHELL_COUNT; i++) {
    const h1 = Math.abs((Math.sin(i * 31.7 + 1.3) * 43758.5453) % 1);
    const h2 = Math.abs((Math.sin(i * 91.3 + 4.7) * 43758.5453) % 1);
    const theta = -2.15 + h1 * 2.95;
    const shoreR = sampleCrystalBeachShoreRadius(theta);
    const r = shoreR + 0.6 + h2 * 9.5;
    const sx = CRYSTAL_BEACH_CENTER_X + Math.cos(theta) * r;
    const sz = CRYSTAL_BEACH_CENTER_Z + Math.sin(theta) * r;
    const sy = sampleCrystalBeachWalkableY(sx, sz) ?? sampleTerrainY(sx, sz);
    dummy.position.set(sx, sy + 0.035, sz);
    dummy.rotation.set(0.1, h1 * Math.PI * 2, 0);
    const sc = 0.75 + h2 * 0.75;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    shellInst.setMatrixAt(i, dummy.matrix);
    shellInst.setColorAt(i, cTmp.setHex(shellColors[i % shellColors.length]));
  }
  shellInst.instanceMatrix.needsUpdate = true;
  if (shellInst.instanceColor) shellInst.instanceColor.needsUpdate = true;
  group.add(shellInst);

  for (let i = 0; i < PEBBLE_COUNT; i++) {
    const h1 = Math.abs((Math.sin(i * 47.1 + 2.9) * 43758.5453) % 1);
    const h2 = Math.abs((Math.sin(i * 63.7 + 8.1) * 43758.5453) % 1);
    const theta = -2.2 + h1 * 3.05;
    const shoreR = sampleCrystalBeachShoreRadius(theta);
    const r = shoreR - 0.5 + h2 * 11.2;
    const px = CRYSTAL_BEACH_CENTER_X + Math.cos(theta) * r;
    const pz = CRYSTAL_BEACH_CENTER_Z + Math.sin(theta) * r;
    const py = sampleCrystalBeachWalkableY(px, pz) ?? sampleTerrainY(px, pz);
    dummy.position.set(px, py + 0.025, pz);
    dummy.rotation.set(h1, h2 * Math.PI * 2, h1 * 0.5);
    dummy.scale.set(0.8 + h2 * 1.1, 0.35 + h1 * 0.35, 0.75 + h1 * 0.95);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    pebbleInst.setColorAt(i, cTmp.setHex(pebbleColors[i % pebbleColors.length]));
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  group.add(pebbleInst);

  // =========================================================================
  // 5. INSTANCED LUSH COCONUT PALMS (COASTAL PATH, CRESCENT BEACH, HEADLANDS & HILLS)
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'CrystalBeachTropicalVegetation';

  // Curved organic palm trunk geometry (shared across all Crystal Beach palms via InstancedMesh!)
  const trunkCurvePts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.0, 0),
    new THREE.Vector3(0.72, 4.1, 0),
    new THREE.Vector3(1.06, 5.9, 0),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkCurvePts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.21, 9, false);
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < tPos.count; v++) {
    const y = tPos.getY(v);
    const frac = THREE.MathUtils.clamp(y / 5.9, 0, 1);
    const center = trunkCurve.getPoint(frac);
    const taper = THREE.MathUtils.lerp(1.22, 0.55, frac);
    tPos.setX(v, center.x + (tPos.getX(v) - center.x) * taper);
    tPos.setZ(v, center.z + (tPos.getZ(v) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunkTip = trunkCurvePts[3];

  const frondGeo = createCurvedPalmFrondGeo();
  const cocoGeo = new THREE.SphereGeometry(0.14, 7, 7);
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e1e, roughness: 0.82 });

  // [x, z, scale, yaw (optional override for beach-leaning palms), addCollider]
  const palmSpecs: [number, number, number, number | null, boolean][] = [
    // Coastal Path corridor (Harbour -> Footbridge -> Crystal Beach)
    [-29.0, -16.8, 1.05, null, false],
    [-32.5, -23.0, 1.12, null, false],
    [-37.5, -15.6, 1.10, null, false],
    [-39.8, -23.2, 1.16, null, false],
    [-43.5, -24.5, 1.12, null, false],
    [-51.8, -16.2, 1.08, null, false],
    [-53.2, -24.2, 1.14, null, false],
    [-58.4, -18.2, 1.12, null, false],
    [-60.2, -26.4, 1.06, null, false],
    // Crystal Beach Crescent Rim (leaning gracefully toward the turquoise cove!)
    [-64.5, -20.5, 1.12, Math.PI * 0.9, true],
    [-61.8, -28.0, 1.14, Math.PI * 1.0, true],
    [-55.4, -31.8, 1.18, Math.PI * 1.02, false],
    [-55.2, -37.5, 1.22, Math.PI * 0.96, false],
    [-57.5, -43.5, 1.16, Math.PI * 0.85, false],
    [-63.8, -48.2, 1.15, Math.PI * 0.72, true],
    [-69.5, -53.2, 1.22, Math.PI * 0.62, false],
    [-75.5, -57.6, 1.24, Math.PI * 0.55, false],
    [-82.8, -58.5, 1.20, Math.PI * 0.48, false],
    [-89.5, -58.0, 1.18, Math.PI * 0.42, false],
    [-96.2, -55.8, 1.16, Math.PI * 0.34, false],
    [-101.2, -52.2, 1.14, Math.PI * 0.25, false],
    // Leaning beach-edge accent palms (framing the sand without obstructing walking!)
    [-64.8, -39.0, 1.02, Math.PI * 1.04, true],
    [-70.8, -46.8, 1.04, Math.PI * 0.76, true],
    [-91.5, -50.8, 1.02, Math.PI * 0.38, true],
    [-67.5, -20.8, 0.98, Math.PI * 0.82, true],
    // South-West Waterfall Headland Palms
    [-74.2, -11.8, 1.12, null, false],
    [-78.2, -9.8, 1.18, null, false],
    [-85.5, -8.2, 1.14, null, false],
    [-89.5, -7.2, 1.08, null, false],
    [-71.2, -13.5, 1.04, null, false],
    // Hero Offshore Sea-Stack Islet Palms (5 iconic palms matching Reference 2, 3, 4 & 5!)
    [-109.2, -18.2, 1.05, Math.PI * 0.2, false],
    [-111.5, -17.4, 0.96, Math.PI * 1.3, false],
    [-107.0, -19.6, 0.98, Math.PI * 0.75, false],
    [-108.6, -16.0, 0.90, Math.PI * 1.7, false],
    [-110.5, -20.4, 0.88, Math.PI * 0.95, false],
    // North-West Rocky Headland Palms
    [-108.2, -44.8, 1.18, null, false],
    [-112.4, -47.2, 1.24, null, false],
    [-106.4, -48.6, 1.16, null, false],
    [-114.2, -43.5, 1.12, null, false],
    // Lush Rolling Hills & Mountain Slopes behind Crystal Beach
    [-52.0, -34.0, 1.24, null, false],
    [-50.5, -42.5, 1.28, null, false],
    [-56.0, -50.5, 1.30, null, false],
    [-64.0, -57.5, 1.32, null, false],
    [-72.0, -62.5, 1.36, null, false],
    [-82.0, -64.5, 1.38, null, false],
    [-92.0, -63.5, 1.35, null, false],
    [-102.0, -60.5, 1.32, null, false],
    [-112.0, -56.5, 1.28, null, false],
    [-46.0, -49.0, 1.28, null, false],
    [-38.0, -45.5, 1.26, null, false],
  ];

  const activePalmSpecs = palmSpecs.filter(
    ([px, pz]) => !isInsideCrystalBeachBuildingFootprint(px, pz)
  );
  const FRONDS_PER_PALM = 11;
  const COCOS_PER_PALM = 3;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.palmBarkMat, activePalmSpecs.length);
  const frondInst = new THREE.InstancedMesh(frondGeo, mats.palmFrondMat, activePalmSpecs.length * FRONDS_PER_PALM);
  const cocoInst = new THREE.InstancedMesh(cocoGeo, coconutMat, activePalmSpecs.length * COCOS_PER_PALM);

  const palmMat4 = new THREE.Matrix4();
  const localMat4 = new THREE.Matrix4();
  const frondObj = new THREE.Object3D();
  frondObj.rotation.order = 'YXZ';
  const cocoObj = new THREE.Object3D();

  let fi = 0;
  let kci = 0;
  for (let i = 0; i < activePalmSpecs.length; i++) {
    const [px, pz, sc, yawOverride, addCol] = activePalmSpecs[i];
    const py = Math.max(0.5, sampleTerrainY(px, pz) - 0.14);
    const yaw = yawOverride !== null ? yawOverride : (i * 2.17) % (Math.PI * 2);

    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    palmMat4.copy(dummy.matrix);
    trunkInst.setMatrixAt(i, palmMat4);

    // 3 coconuts beneath crown
    for (let c = 0; c < COCOS_PER_PALM; c++) {
      const ca = (c / COCOS_PER_PALM) * Math.PI * 2 + 0.4;
      cocoObj.position.set(
        trunkTip.x + Math.cos(ca) * 0.22,
        trunkTip.y - 0.18,
        trunkTip.z + Math.sin(ca) * 0.22
      );
      cocoObj.rotation.set(0, 0, 0);
      cocoObj.scale.setScalar(1);
      cocoObj.updateMatrix();
      localMat4.multiplyMatrices(palmMat4, cocoObj.matrix);
      cocoInst.setMatrixAt(kci++, localMat4);
    }

    // 11 arched feathered palm fronds in two staggered tiers
    for (let f = 0; f < FRONDS_PER_PALM; f++) {
      const isUpper = f >= 6;
      const tierCount = isUpper ? 5 : 6;
      const fa = ((f % tierCount) / tierCount) * Math.PI * 2 + (isUpper ? 0.52 : 0) + (i % 3) * 0.22;
      frondObj.position.copy(trunkTip);
      frondObj.rotation.set(isUpper ? 0.52 : 0.96, fa, 0);
      frondObj.scale.setScalar(isUpper ? 0.84 : 1.05);
      frondObj.updateMatrix();
      localMat4.multiplyMatrices(palmMat4, frondObj.matrix);
      frondInst.setMatrixAt(fi++, localMat4);
    }

    if (addCol) {
      circleColliders.push({ id: `col_cb_palm_${i}`, x: px, z: pz, radius: 0.65 });
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  cocoInst.instanceMatrix.needsUpdate = true;
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  vegGroup.add(trunkInst, frondInst, cocoInst);

  // =========================================================================
  // 6. INSTANCED TROPICAL SHRUBS, BROADLEAF FERNS & HIBISCUS/BOUGAINVILLEA
  // =========================================================================
  const shrubGeo = createOrganicShrubGeo();
  const leafCardGeo = new THREE.PlaneGeometry(1.45, 1.35);
  const flowerCardGeo = new THREE.PlaneGeometry(0.92, 0.92);

  const bushSites: [number, number, number][] = [
    // Flanking the Harbour -> Crystal Beach Coastal Stone Path
    [-29.8, -17.4, 1.5], [-33.0, -22.2, 1.6], [-37.2, -16.4, 1.65],
    [-39.8, -22.4, 1.7], [-43.4, -22.8, 1.5], [-51.4, -16.8, 1.6],
    [-53.6, -23.4, 1.7], [-57.8, -18.8, 1.65], [-60.4, -25.8, 1.55],
    // Lush tropical border behind Crystal Beach Crescent Promenade
    [-56.2, -29.2, 1.85], [-55.4, -34.2, 1.9], [-56.0, -40.2, 1.85],
    [-59.2, -46.8, 1.9], [-65.2, -52.2, 1.95], [-72.5, -56.4, 2.0],
    [-80.2, -58.0, 1.95], [-88.5, -58.2, 1.9], [-96.4, -55.8, 1.85],
    [-101.8, -51.6, 1.8], [-64.2, -21.2, 1.45], [-62.0, -31.2, 1.35],
    [-61.5, -39.2, 1.4], [-67.2, -47.8, 1.45], [-77.5, -52.8, 1.4],
    [-92.5, -52.4, 1.45],
    // SW Headland, Sea-Stack Islet & NW Headland tropical greenery
    [-74.8, -11.2, 1.9], [-79.2, -9.8, 1.85], [-86.2, -8.4, 1.85],
    [-108.8, -18.6, 1.65], [-110.8, -17.5, 1.35],
    [-107.8, -44.2, 1.85], [-112.2, -47.5, 1.95],
  ];

  const bushMatA = mats.tropicalBushMat;
  const bushMatB = mats.tropicalBushLimeMat;
  const bushMatricesA: THREE.Matrix4[] = [];
  const bushMatricesB: THREE.Matrix4[] = [];
  const leafMatrices: THREE.Matrix4[] = [];
  const flowerBuckets: THREE.Matrix4[][] = mats.flowerCardMats.map(() => []);

  for (let i = 0; i < bushSites.length; i++) {
    const [bx, bz, r] = bushSites[i];
    if (isInsideCrystalBeachBuildingFootprint(bx, bz)) continue;
    const by = Math.max(0.55, sampleTerrainY(bx, bz));

    for (let l = 0; l < 3; l++) {
      const la = (l / 3) * Math.PI * 2 + i * 0.7;
      const ld = l === 0 ? 0 : r * 0.42;
      const ls = l === 0 ? r * 1.0 : r * 0.74;
      dummy.position.set(bx + Math.cos(la) * ld, by + ls * 0.34, bz + Math.sin(la) * ld);
      dummy.rotation.set(0, la, 0);
      dummy.scale.set(ls * 1.15, ls * 0.66, ls * 1.08);
      dummy.updateMatrix();
      if ((i + l) % 2 === 0) bushMatricesA.push(dummy.matrix.clone());
      else bushMatricesB.push(dummy.matrix.clone());
    }

    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI + i * 0.45;
      dummy.position.set(bx + Math.cos(ca) * r * 0.25, by + r * 0.62, bz + Math.sin(ca) * r * 0.25);
      dummy.rotation.set(0, ca, 0);
      dummy.scale.setScalar(r * 0.68);
      dummy.updateMatrix();
      leafMatrices.push(dummy.matrix.clone());
    }

    const fIdx1 = i % mats.flowerCardMats.length;
    const fIdx2 = (i + 1) % mats.flowerCardMats.length;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + bx * 0.3;
      const fr = k === 0 ? 0.14 : r * 0.55;
      const fx = bx + Math.cos(a) * fr;
      const fy = by + r * 0.72 + (k % 2) * 0.12;
      const fz = bz + Math.sin(a) * fr;
      const bucket = flowerBuckets[k % 2 === 0 ? fIdx1 : fIdx2];

      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(r * 0.48);
      dummy.updateMatrix();
      bucket.push(dummy.matrix.clone());

      dummy.rotation.set(0, a + Math.PI / 2, 0);
      dummy.updateMatrix();
      bucket.push(dummy.matrix.clone());
    }
  }

  const addInstancedBatch = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[]
  ) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    vegGroup.add(inst);
  };

  addInstancedBatch(shrubGeo, bushMatA, bushMatricesA);
  addInstancedBatch(shrubGeo, bushMatB, bushMatricesB);
  addInstancedBatch(leafCardGeo, mats.leafClusterCardMat, leafMatrices);
  for (let b = 0; b < flowerBuckets.length; b++) {
    addInstancedBatch(flowerCardGeo, mats.flowerCardMats[b], flowerBuckets[b]);
  }

  group.add(vegGroup);

  // =========================================================================
  // 7. CRYSTAL BEACH ARCHITECTURAL STRUCTURES, BEACH FURNITURE & PROPS
  // =========================================================================
  const buildings = buildCrystalBeachBuildings(mats, sampleTerrainY);
  group.add(buildings.group);
  boxColliders.push(...buildings.boxColliders);
  circleColliders.push(...buildings.circleColliders);
  interactables.push(...buildings.interactables);
  doors.push(...buildings.doors);

  return {
    group,
    mistClouds,
    boxColliders,
    circleColliders,
    interactables,
    doors,
  };
}
