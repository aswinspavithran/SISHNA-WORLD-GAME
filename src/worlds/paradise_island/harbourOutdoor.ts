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
  HarbourDoorController,
  HarbourInteractable,
} from './harbourTypes';
import {
  blendCrystalBeachTerrainY,
  buildCrystalBeachEnvironment,
  getCrystalBeachZoneName,
  sampleCrystalBeachTerrainColor,
  sampleCrystalBeachWalkableY,
} from './crystalBeach';
import {
  blendPalmTreeResortTerrainY,
  buildPalmTreeResortEnvironment,
  getPalmTreeResortZoneName,
  samplePalmTreeResortTerrainColor,
  samplePalmTreeResortWalkableY,
} from './palmTreeResort';
import {
  blendWaterfallValleyTerrainY,
  buildWaterfallValleyEnvironment,
  getWaterfallValleyZoneName,
  sampleWaterfallValleyTerrainColor,
  sampleWaterfallValleyWalkableY,
} from './waterfallValley';
import {
  blendTropicalForestTerrainY,
  buildTropicalForestEnvironment,
  getTropicalForestZoneName,
  sampleTropicalForestTerrainColor,
  sampleTropicalForestWalkableY,
} from './tropicalForest';
import {
  blendHorseRidingTrailTerrainY,
  buildHorseRidingTrailEnvironment,
  getHorseRidingTrailZoneName,
  sampleHorseRidingTrailTerrainColor,
  sampleHorseRidingTrailWalkableY,
} from './horseRidingTrail';
import {
  blendIslandViewpointTerrainY,
  buildIslandViewpointEnvironment,
  getIslandViewpointZoneName,
  sampleIslandViewpointTerrainColor,
  sampleIslandViewpointWalkableY,
} from './islandViewpoint';
import {
  blendBeachsideRestaurantTerrainY,
  buildBeachsideRestaurantEnvironment,
  getBeachsideRestaurantZoneName,
  sampleBeachsideRestaurantTerrainColor,
  sampleBeachsideRestaurantWalkableY,
} from './beachsideRestaurant';
import {
  blendHiddenLagoonTerrainY,
  buildHiddenLagoonEnvironment,
  getHiddenLagoonZoneName,
  sampleHiddenLagoonTerrainColor,
  sampleHiddenLagoonWalkableY,
} from './hiddenLagoon';
import {
  blendSunsetPierTerrainY,
  buildSunsetPierEnvironment,
  getSunsetPierZoneName,
  sampleSunsetPierTerrainColor,
  sampleSunsetPierWalkableY,
} from './sunsetPier';
import type { MooredBoatHandle } from './harbourBoats';
import type { InteractiveHorseHandle } from './horseModels';
import type { RestaurantDishId } from './harbourTypes';
import {
  blendIslandRiverTerrainY,
  buildIslandRiverSystem,
  queryIslandRiver,
  sampleIslandRiverTerrainColor,
} from './islandRiver';
import {
  applyIslandCoastlineEnding,
  buildIslandCoastlineAndCanopy,
  createRealisticIslandTerrainMaterial,
  sampleOuterCoastTerrainColor,
} from './islandCoastline';

export const PLAZA_Y = 1.15;
export const BRIDGE_BASE_Y = 1.65;
export const BRIDGE_ARCH_H = 1.45;
export const BRIDGE_Z = -20.8;
export const BRIDGE_HALF_LEN = 10.2;
export const BRIDGE_HALF_W = 1.85;

// Right-side timber pier extending East-Southeast from the eastern headland over the turquoise cove
export const PIER_START = new THREE.Vector2(33.2, -11.2);
export const PIER_END = new THREE.Vector2(52.8, -1.6);
export const PIER_Y = 1.28;
export const PIER_HALF_W = 1.65;

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface CurvedPathDef {
  id: string;
  halfWidth: number;
  points: [number, number, number][];
  samples: SplineSample[];
  hasSteps?: boolean;
  lagoonGuardRail?: boolean;
}

function buildSplineSamples(points: [number, number, number][], steps = 36): SplineSample[] {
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

function definePath(
  id: string,
  halfWidth: number,
  points: [number, number, number][],
  opts?: { steps?: number; hasSteps?: boolean; lagoonGuardRail?: boolean }
): CurvedPathDef {
  return {
    id,
    halfWidth,
    points,
    samples: buildSplineSamples(points, opts?.steps ?? 34),
    hasSteps: opts?.hasSteps,
    lagoonGuardRail: opts?.lagoonGuardRail,
  };
}

/**
 * Single source of truth for all curved stone pathways integrating seamlessly behind
 * and around the Main Arrival Terminal, Service Pavilions, Turquoise Lagoon & Arched Bridge.
 */
export const HARBOUR_CURVED_PATHS: CurvedPathDef[] = [
  // 1. South Lagoon Promenade Arc hugging the south edge of the central turquoise lagoon
  //    (Connects directly to the Main Terminal rear archway steps at (0, -11.85)!)
  definePath(
    'lagoon_south_arc',
    1.6,
    [
      [-11.5, 1.65, -20.3],
      [-9.8, 1.50, -15.8],
      [-5.4, 1.38, -13.0],
      [0.0, 1.36, -12.3],
      [5.4, 1.38, -13.0],
      [9.8, 1.50, -15.8],
      [11.5, 1.65, -20.3],
    ],
    { steps: 42, lagoonGuardRail: true }
  ),
  // 2. Left-side connector sweeping from Central Plaza around West Terminal wing up to Lagoon Rim
  definePath(
    'center_left_connector',
    1.55,
    [
      [-15.6, 1.15, -2.5],
      [-15.4, 1.22, -7.8],
      [-13.8, 1.36, -12.6],
      [-9.8, 1.50, -15.8],
    ],
    { steps: 24, hasSteps: true }
  ),
  // 3. Right-side connector sweeping from Central Plaza around East Terminal wing up to Lagoon Rim
  definePath(
    'center_right_connector',
    1.55,
    [
      [15.6, 1.15, -2.5],
      [15.4, 1.22, -7.8],
      [13.8, 1.36, -12.6],
      [9.8, 1.50, -15.8],
    ],
    { steps: 24, hasSteps: true }
  ),
  // 4. West Inner Curved Path (West Plaza/Beach -> Outside Left Service Pavilion -> Left Bridge Junction)
  definePath(
    'west_inner_curve',
    1.5,
    [
      [-22.6, 1.12, 1.6],
      [-23.2, 1.18, -5.2],
      [-19.2, 1.40, -13.6],
      [-11.5, 1.65, -20.3],
    ],
    { steps: 28, hasSteps: true }
  ),
  // 5. East Inner Curved Path (East Plaza/Beach -> Outside Right Service Pavilion -> Right Bridge Junction)
  definePath(
    'east_inner_curve',
    1.5,
    [
      [22.6, 1.12, 1.6],
      [23.2, 1.18, -5.2],
      [19.2, 1.40, -13.6],
      [11.5, 1.65, -20.3],
    ],
    { steps: 28, hasSteps: true }
  ),
  // 6. West Outer Coastal Path curving from Left Beach around headland to Upper-Left Cove
  definePath(
    'west_outer_coastal',
    1.45,
    [
      [-23.5, 1.05, 4.2],
      [-26.8, 1.14, -4.6],
      [-28.0, 1.36, -14.8],
      [-24.2, 1.52, -21.6],
      [-19.2, 1.70, -27.8],
      [-15.8, 1.82, -34.0],
    ],
    { steps: 42 }
  ),
  // 7. West Cross-Connector linking West Outer Coastal Path to Left Bridge Junction
  definePath(
    'west_bridge_link',
    1.45,
    [
      [-24.2, 1.52, -21.6],
      [-17.8, 1.60, -20.8],
      [-11.5, 1.65, -20.3],
    ],
    { steps: 20 }
  ),
  // 8. Spur down into the Upper-Left Secluded Beach Cove
  definePath(
    'upper_left_cove_spur',
    1.45,
    [
      [-24.2, 1.52, -21.6],
      [-27.2, 1.08, -25.3],
      [-29.2, 0.72, -29.0],
    ],
    { steps: 18 }
  ),
  // 9. East Outer Coastal Path curving from Right Beach up toward North-East
  definePath(
    'east_outer_coastal',
    1.45,
    [
      [23.5, 1.05, 4.2],
      [26.6, 1.14, -4.6],
      [27.6, 1.36, -15.0],
      [24.2, 1.54, -21.6],
      [19.5, 1.72, -27.8],
      [16.0, 1.82, -34.0],
    ],
    { steps: 42 }
  ),
  // 10. East Cross-Connector linking Right Bridge Junction to East Outer Coastal Path
  definePath(
    'east_bridge_link',
    1.45,
    [
      [11.5, 1.65, -20.3],
      [17.8, 1.60, -20.8],
      [24.2, 1.54, -21.6],
    ],
    { steps: 20 }
  ),
  // 11. East Pier & Waterfall Cove Access Path (connects East Outer Coastal -> Right Timber Pier!)
  definePath(
    'east_pier_access',
    1.5,
    [
      [26.6, 1.14, -8.4],
      [29.8, 1.22, -11.2],
      [33.5, 1.28, -11.2],
    ],
    { steps: 20 }
  ),
  // 12. East Waterfall Cove Beach Spur (branches north from pier approach down to waterfall cove sand)
  definePath(
    'east_waterfall_beach_spur',
    1.4,
    [
      [29.8, 1.22, -11.2],
      [34.2, 0.96, -14.0],
      [37.2, 0.72, -16.6],
    ],
    { steps: 18 }
  ),
  // 13. North Lagoon Perimeter Loop (behind the Arched Bridge around the Upper Lagoon Pool)
  definePath(
    'north_lagoon_loop',
    1.45,
    [
      [-11.5, 1.65, -20.3],
      [-13.0, 1.72, -27.0],
      [-10.2, 1.82, -33.6],
      [0.0, 1.86, -35.4],
      [10.2, 1.82, -33.6],
      [13.0, 1.72, -27.0],
      [11.5, 1.65, -20.3],
    ],
    { steps: 48 }
  ),
];

export const JUNCTION_PLAZAS: { x: number; y: number; z: number; r: number }[] = [
  { x: -11.5, y: 1.65, z: -20.3, r: 3.3 },
  { x: 11.5, y: 1.65, z: -20.3, r: 3.3 },
  { x: -24.2, y: 1.52, z: -21.6, r: 2.5 },
  { x: 24.2, y: 1.54, z: -21.6, r: 2.5 },
];

/**
 * Curved white-sand beach shoreline Z coordinate for X in [-32, +32].
 */
export function sampleShorelineZ(x: number): number {
  const ax = Math.abs(x);
  const sideCove = -Math.exp(-Math.pow((ax - 22.0) / 6.5, 2)) * 1.5;
  const headlandCurve = Math.max(0, (ax - 27.5) * 0.55);
  return 11.6 + sideCove - headlandCurve;
}

/**
 * Evaluates distance from (x, z) to the Right-Side Timber Pier segment.
 */
function samplePierCoords(x: number, z: number): { alongT: number; perpDist: number } | null {
  const vx = PIER_END.x - PIER_START.x;
  const vz = PIER_END.y - PIER_START.y;
  const lenSq = vx * vx + vz * vz;
  const len = Math.sqrt(lenSq);
  const px = x - PIER_START.x;
  const pz = z - PIER_START.y;
  const t = (px * vx + pz * vz) / lenSq;
  if (t < -0.02 || t > 1.0) return null;
  const projX = PIER_START.x + vx * t;
  const projZ = PIER_START.y + vz * t;
  const perpDist = Math.hypot(x - projX, z - projZ);
  return { alongT: t * len, perpDist };
}

/**
 * Evaluates whether (x, z) is inside any walkable outdoor surface of Island Arrival Harbour
 * and returns the exact ground elevation Y, or null if blocked.
 */
export function sampleOutdoorWalkableY(x: number, z: number): number | null {
  // 1. Central Arched Wooden Bridge (East-West across the Turquoise Lagoon!)
  if (Math.abs(x) <= BRIDGE_HALF_LEN + 0.5 && Math.abs(z - BRIDGE_Z) <= BRIDGE_HALF_W - 0.15) {
    const t = THREE.MathUtils.clamp((x + BRIDGE_HALF_LEN) / (BRIDGE_HALF_LEN * 2), 0, 1);
    return BRIDGE_BASE_Y + Math.sin(t * Math.PI) * BRIDGE_ARCH_H;
  }

  // 2. Right-Side Timber Pier over the turquoise cove
  const pier = samplePierCoords(x, z);
  if (pier && pier.perpDist <= PIER_HALF_W - 0.18) {
    return PIER_Y;
  }

  // 3. Stone Junction Plazas
  for (let i = 0; i < JUNCTION_PLAZAS.length; i++) {
    const jp = JUNCTION_PLAZAS[i];
    if (Math.hypot(x - jp.x, z - jp.z) <= jp.r) {
      return jp.y;
    }
  }

  // 4. Curved Stone Pathways (exact distance-to-spline query)
  let bestPathY: number | null = null;
  let bestPathD = Infinity;
  for (let p = 0; p < HARBOUR_CURVED_PATHS.length; p++) {
    const path = HARBOUR_CURVED_PATHS[p];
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
      const d = Math.hypot(x - px, z - pz);
      if (d <= path.halfWidth && d < bestPathD) {
        bestPathD = d;
        bestPathY = THREE.MathUtils.lerp(a.y, b.y, t);
      }
    }
  }
  if (bestPathY !== null) {
    return bestPathY;
  }

  // 5. West & East Curved White-Sand Beaches flanking the Central Stone Plaza
  if (x >= -29.5 && x <= 29.5 && z >= -4.0) {
    const shoreZ = sampleShorelineZ(x);
    if (z <= shoreZ - 0.85) {
      const distToWater = shoreZ - z;
      const t = THREE.MathUtils.clamp((distToWater - 0.85) / 5.5, 0, 1);
      return THREE.MathUtils.lerp(0.32, PLAZA_Y, t);
    }
  }

  // 6. Upper-Left Secluded Beach Cove (sand around the two white umbrellas)
  if (x >= -32.2 && x <= -25.2 && z >= -32.0 && z <= -25.0) {
    const dCenter = Math.hypot((x + 28.8) / 3.8, (z + 28.6) / 3.6);
    if (dCenter <= 1.0) {
      return THREE.MathUtils.lerp(0.75, 0.36, dCenter);
    }
  }

  // 7. East Waterfall Cove Beach (small sandy cove below the waterfall cliff)
  if (x >= 34.2 && x <= 40.6 && z >= -20.0 && z <= -12.0) {
    const dCenter = Math.hypot((x - 37.2) / 3.4, (z + 16.2) / 3.8);
    if (dCenter <= 1.0) {
      return THREE.MathUtils.lerp(0.76, 0.34, dCenter);
    }
  }

  // 8-16. All 9 connected Paradise Island destinations
  const rawY =
    samplePalmTreeResortWalkableY(x, z) ??
    sampleWaterfallValleyWalkableY(x, z) ??
    sampleTropicalForestWalkableY(x, z) ??
    sampleHorseRidingTrailWalkableY(x, z) ??
    sampleIslandViewpointWalkableY(x, z) ??
    sampleBeachsideRestaurantWalkableY(x, z) ??
    sampleHiddenLagoonWalkableY(x, z) ??
    sampleSunsetPierWalkableY(x, z) ??
    sampleCrystalBeachWalkableY(x, z);

  if (rawY === null) return null;

  // River water boundary: allow bridges & elevated paths (>= waterY + 0.55),
  // block walking straight across unbridged river water!
  const rq = queryIslandRiver(x, z);
  if (rq && rq.signedEdgeDist < -0.25 && rawY < rq.waterY + 0.55) {
    return null;
  }

  return rawY;
}

export function getOutdoorZoneName(x: number, z: number): string {
  const spZone = getSunsetPierZoneName(x, z);
  if (spZone) return spZone;

  const hlZone = getHiddenLagoonZoneName(x, z);
  if (hlZone) return hlZone;

  const brZone = getBeachsideRestaurantZoneName(x, z);
  if (brZone) return brZone;

  const ivZone = getIslandViewpointZoneName(x, z);
  if (ivZone) return ivZone;

  const hrtZone = getHorseRidingTrailZoneName(x, z);
  if (hrtZone) return hrtZone;

  const tfZone = getTropicalForestZoneName(x, z);
  if (tfZone) return tfZone;

  const wfZone = getWaterfallValleyZoneName(x, z);
  if (wfZone) return wfZone;

  const ptrZone = getPalmTreeResortZoneName(x, z);
  if (ptrZone) return ptrZone;

  const cbZone = getCrystalBeachZoneName(x, z);
  if (cbZone) return cbZone;

  if (Math.abs(x) <= BRIDGE_HALF_LEN + 0.8 && Math.abs(z - BRIDGE_Z) <= BRIDGE_HALF_W + 0.6) {
    return 'Arched Lagoon Bridge';
  }
  const pier = samplePierCoords(x, z);
  if (pier && pier.perpDist <= PIER_HALF_W + 0.8) {
    return 'East Timber Pier';
  }
  if (x > 33 && z < -11.5) return 'Waterfall Cove Beach';
  if (x < -24 && z < -23) return 'Upper-Left Secluded Cove';
  if (z < -25 && Math.abs(x) < 15) return 'North Lagoon Garden';
  if (z < -11.5 && Math.abs(x) < 13) return 'Turquoise Lagoon Promenade';
  if (x < -23 && z >= -4) return 'West Sandy Beach';
  if (x > 23 && z >= -4) return 'East Sandy Beach';
  return x < 0 ? 'West Coastal Stone Path' : 'East Coastal Stone Path';
}

/**
 * Builds a textured 3D stone-paved ribbon mesh + low raised stone curbs + optional steps/guardrail
 * directly from a CurvedPathDef spline.
 */
function buildCurvedPathMesh(path: CurvedPathDef, mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const s = path.samples;
  const n = s.length;
  const hw = path.halfWidth;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Raised stone curb borders on both sides
  const curbPositions: number[] = [];
  const curbIndices: number[] = [];

  let arcLen = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      arcLen += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
    }
    const nx = -s[i].tz;
    const nz = s[i].tx;

    // Raised stone deck surface cleanly above graded terrain
    const y = s[i].y + 0.08;
    positions.push(s[i].x - nx * hw, y, s[i].z - nz * hw);
    positions.push(s[i].x + nx * hw, y, s[i].z + nz * hw);

    uvs.push(0, arcLen * 0.28);
    uvs.push(hw * 0.55, arcLen * 0.28);

    if (i < n - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }

    // Thick stone curbing walls on left & right borders
    const cIn = hw - 0.03;
    const cOut = hw + 0.26;
    const cyTop = y + 0.07;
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

  const ribbon = new THREE.Mesh(geo, mats.plazaStone);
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

  // Decorative stone step treads on sloped connectors
  if (path.hasSteps) {
    const stepMat = mats.stonePillar;
    const stepGeo = new THREE.BoxGeometry(hw * 1.92, 0.1, 0.38);
    for (let i = 5; i < n - 3; i += 4) {
      const pt = s[i];
      const yaw = Math.atan2(pt.tx, pt.tz);
      const step = new THREE.Mesh(stepGeo, stepMat);
      step.position.set(pt.x, pt.y + 0.08, pt.z);
      step.rotation.y = yaw;
      step.receiveShadow = true;
      g.add(step);
    }
  }

  // Low wooden balustrade overlooking the turquoise lagoon on the south lagoon rim arc
  if (path.lagoonGuardRail) {
    const postGeo = new THREE.BoxGeometry(0.14, 0.84, 0.14);
    for (let i = 4; i <= n - 5; i += 3) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;
      const px = pt.x + nx * (hw + 0.05);
      const pz = pt.z + nz * (hw + 0.05);
      const post = new THREE.Mesh(postGeo, mats.darkTeak);
      post.position.set(px, pt.y + 0.48, pz);
      post.castShadow = true;
      g.add(post);

      if (i + 3 <= n - 5) {
        const pt2 = s[i + 3];
        const nx2 = -pt2.tz;
        const nz2 = pt2.tx;
        const px2 = pt2.x + nx2 * (hw + 0.05);
        const pz2 = pt2.z + nz2 * (hw + 0.05);
        const segLen = Math.hypot(px2 - px, pz2 - pz);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, segLen + 0.06), mats.warmTimber);
        rail.position.set((px + px2) * 0.5, (pt.y + pt2.y) * 0.5 + 0.82, (pz + pz2) * 0.5);
        rail.rotation.y = Math.atan2(px2 - px, pz2 - pz);
        g.add(rail);
      }
    }
  }

  return g;
}

/**
 * Helper to find the nearest curved stone path or junction plaza elevation at (x, z)
 * so the green terrain mesh grades cleanly underneath every pathway with zero grass poking through!
 */
function sampleNearestPathGrade(x: number, z: number): { dist: number; y: number } {
  let bestD = Infinity;
  let bestY = PLAZA_Y;

  for (let i = 0; i < JUNCTION_PLAZAS.length; i++) {
    const jp = JUNCTION_PLAZAS[i];
    const d = Math.hypot(x - jp.x, z - jp.z) - jp.r;
    if (d < bestD) {
      bestD = d;
      bestY = jp.y;
    }
  }

  for (let p = 0; p < HARBOUR_CURVED_PATHS.length; p++) {
    const path = HARBOUR_CURVED_PATHS[p];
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
      }
    }
  }

  return { dist: bestD, y: bestY };
}

/**
 * Builds the hero East-West Arched Wooden Bridge spanning the central turquoise lagoon,
 * matching the exact position, direction, arch curve, railings, and supports in the reference image.
 */
function buildEastWestArchedBridge(mats: HarbourMaterialPalette): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = 'HarbourEastWestArchedBridge';

  const segments = 20;
  const xStart = -BRIDGE_HALF_LEN;
  const xEnd = BRIDGE_HALF_LEN;
  const bridgeW = BRIDGE_HALF_W * 2;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const x0 = THREE.MathUtils.lerp(xStart, xEnd, t0);
    const x1 = THREE.MathUtils.lerp(xStart, xEnd, t1);
    const xm = (x0 + x1) * 0.5;

    const y0 = BRIDGE_BASE_Y + Math.sin(t0 * Math.PI) * BRIDGE_ARCH_H;
    const y1 = BRIDGE_BASE_Y + Math.sin(t1 * Math.PI) * BRIDGE_ARCH_H;
    const ym = (y0 + y1) * 0.5;

    const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.07;
    const slopeZ = Math.atan2(y1 - y0, x1 - x0);

    // Warm reddish-brown wooden plank deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.24, bridgeW), mats.dockTimber);
    deck.position.set(xm, ym - 0.12, BRIDGE_Z);
    deck.rotation.z = slopeZ;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    bridge.add(deck);

    // Curved side arch stringer beams & double handrails
    for (const side of [-1, 1]) {
      const sz = BRIDGE_Z + side * (bridgeW * 0.5 + 0.04);

      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.36, 0.22), mats.darkTeak);
      archBeam.position.set(xm, ym - 0.18, sz);
      archBeam.rotation.z = slopeZ;
      archBeam.castShadow = true;
      bridge.add(archBeam);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.11, 0.14), mats.darkTeak);
      topRail.position.set(xm, ym + 0.96, sz);
      topRail.rotation.z = slopeZ;
      bridge.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.07, 0.09), mats.warmTimber);
      midRail.position.set(xm, ym + 0.52, sz);
      midRail.rotation.z = slopeZ;
      bridge.add(midRail);
    }
  }

  // Balustrade posts & water support pilings
  const postCount = 10;
  for (let i = 0; i <= postCount; i++) {
    const t = i / postCount;
    const px = THREE.MathUtils.lerp(xStart, xEnd, t);
    const py = BRIDGE_BASE_Y + Math.sin(t * Math.PI) * BRIDGE_ARCH_H;

    for (const side of [-1, 1]) {
      const pz = BRIDGE_Z + side * (bridgeW * 0.5 + 0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.12, 0.18), mats.darkTeak);
      post.position.set(px, py + 0.48, pz);
      post.castShadow = true;
      bridge.add(post);

      // Structural pilings extending down into the lagoon seabed
      if (i === 2 || i === 5 || i === 8) {
        const pilingH = py + 1.5;
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, pilingH, 10), mats.darkTeak);
        piling.position.set(px, py - pilingH * 0.5 - 0.15, BRIDGE_Z + side * (bridgeW * 0.44));
        bridge.add(piling);
      }
    }
  }

  // Stone abutments at West and East ends connecting flush with the stone junction plazas
  for (const ax of [xStart - 0.35, xEnd + 0.35]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, bridgeW + 0.9), mats.stonePillar);
    abut.position.set(ax, BRIDGE_BASE_Y - 1.05, BRIDGE_Z);
    abut.receiveShadow = true;
    bridge.add(abut);
  }

  return bridge;
}

/**
 * Builds the Right-Side Timber Pier extending East-Southeast out over the turquoise cove.
 */
function buildRightTimberPier(mats: HarbourMaterialPalette): THREE.Group {
  const pierGroup = new THREE.Group();
  pierGroup.name = 'HarbourRightTimberPier';

  const dx = PIER_END.x - PIER_START.x;
  const dz = PIER_END.y - PIER_START.y;
  const len = Math.hypot(dx, dz);
  const angleY = Math.atan2(dx, dz); // local +Z along pier

  pierGroup.position.set(PIER_START.x, PIER_Y, PIER_START.y);
  pierGroup.rotation.y = angleY;

  const w = PIER_HALF_W * 2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, len), mats.dockTimber);
  deck.position.set(0, -0.12, len * 0.5);
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  pierGroup.add(deck);

  // Side stringers & timber handrails on both sides
  for (const side of [-1, 1]) {
    const sx = side * (w * 0.5 + 0.04);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, len), mats.darkTeak);
    beam.position.set(sx, -0.16, len * 0.5);
    pierGroup.add(beam);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), mats.darkTeak);
    topRail.position.set(sx, 0.92, len * 0.5);
    pierGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, len), mats.warmTimber);
    midRail.position.set(sx, 0.48, len * 0.5);
    pierGroup.add(midRail);
  }

  // Posts & deep water support pilings
  const postSteps = 9;
  for (let i = 0; i <= postSteps; i++) {
    const pz = (i / postSteps) * len;
    for (const side of [-1, 1]) {
      const sx = side * (w * 0.5 + 0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.04, 0.16), mats.darkTeak);
      post.position.set(sx, 0.48, pz);
      post.castShadow = true;
      pierGroup.add(post);

      if (i % 2 === 0 || i === postSteps) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8), mats.darkTeak);
        pile.position.set(side * (w * 0.45), -1.6, pz);
        pierGroup.add(pile);
      }
    }
  }

  return pierGroup;
}

/**
 * Builds realistic arching tropical coconut palm frond geometry with natural curve and V-rib fold.
 */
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

/**
 * Builds an organically displaced smooth foliage mound geometry (replaces faceted dodecahedrons!).
 */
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

/**
 * Computes the natural continuous terrain height Y at any (x, z) for the sculpted island mesh.
 */
export function sampleIslandTerrainY(x: number, z: number): number {
  const shoreZ = sampleShorelineZ(x);

  // Base ocean floor sloping away south
  let y = -1.9;
  if (z > shoreZ) {
    const seaDist = z - shoreZ;
    y = -0.15 - Math.min(2.6, seaDist * 0.11);
  } else {
    // Land rises gently from shoreline to central plaza & terraced garden
    const inland = shoreZ - z;
    y = Math.min(1.68, 0.08 + inland * 0.14);
    if (z < -18) {
      y += Math.min(0.65, (-18 - z) * 0.045);
    }
  }

  // Smooth grading beneath the Central Plaza Deck, Terminal Foundation & Service Pavilions
  // so zero terrain pokes through the stone paving or terminal floors!
  if (Math.abs(x) < 25.0 && z >= -12.0 && z <= shoreZ) {
    const distW = shoreZ - z;
    const t = THREE.MathUtils.clamp(distW / 4.2, 0, 1);
    y = THREE.MathUtils.lerp(0.2, PLAZA_Y - 0.16, t);
  }

  // Carve Central Turquoise Lagoon Basin (South pool in front of bridge & North pool behind bridge!)
  const dLagoonS = Math.hypot(x / 9.2, (z + 17.0) / 4.2);
  const dLagoonN = Math.hypot(x / 9.4, (z + 27.3) / 6.2);
  const dLagoon = Math.min(dLagoonS, dLagoonN);
  if (dLagoon < 1.18) {
    const carve = 1.0 - THREE.MathUtils.smoothstep(dLagoon, 0.72, 1.18);
    y = THREE.MathUtils.lerp(y, -1.35, carve);
  }

  // Left Rocky Granite Headland (X: -48 .. -29, Z: -14 .. +11) — lush coastal promontory south of the Crystal Beach walkway
  const dHeadL = Math.hypot((x + 36.5) / 9.5, (z - 2.0) / 10.5);
  if (dHeadL < 1.15) {
    const lift = Math.pow(Math.max(0, 1.0 - dHeadL / 1.15), 1.35) * 3.8;
    y = Math.max(y, -0.4 + lift);
  }

  // Right Rocky Granite Headland (X: +29 .. +46, Z: -14 .. +10)
  const dHeadR = Math.hypot((x - 36.0) / 8.8, (z - 2.0) / 10.0);
  if (dHeadR < 1.15) {
    const lift = Math.pow(Math.max(0, 1.0 - dHeadR / 1.15), 1.25) * 5.8;
    y = Math.max(y, -0.4 + lift);
  }

  // Bottom-Left Rocky Sea-Stack Island (X: -31.5, Z: +31.0 — frames the West finger pier & boats!)
  const dStack = Math.hypot((x + 31.5) / 7.8, (z - 31.0) / 6.6);
  if (dStack < 1.1) {
    const lift = Math.pow(Math.max(0, 1.0 - dStack / 1.1), 1.3) * 4.4;
    y = Math.max(y, -0.5 + lift);
  }

  // Upper-Left Secluded Turquoise Cove (X < -31, Z < -24)
  const dCoveUL = Math.hypot((x + 36.5) / 7.5, (z + 30.3) / 7.2);
  if (dCoveUL < 1.25) {
    const dip = 1.0 - THREE.MathUtils.smoothstep(dCoveUL, 0.55, 1.25);
    y = THREE.MathUtils.lerp(y, -1.15, dip);
  }

  // East Waterfall Cove Bay (X > 36, Z in [-25, +2])
  const dCoveE = Math.hypot((x - 45.5) / 8.5, (z + 12.3) / 11.5);
  if (dCoveE < 1.2) {
    const dip = 1.0 - THREE.MathUtils.smoothstep(dCoveE, 0.58, 1.2);
    y = THREE.MathUtils.lerp(y, -1.25, dip);
  }
  // Small sandy shelf for East Waterfall Cove Beach
  const dEastBeach = Math.hypot((x - 37.2) / 3.8, (z + 16.2) / 4.2);
  if (dEastBeach < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.72, 0.25, dEastBeach));
  }

  // Upper-Right Towering Waterfall Cliff & Mountain Ridge (X > 33, Z < -20)
  const dWfCliff = Math.hypot((x - 43.0) / 12.5, (z + 31.3) / 11.0);
  if (dWfCliff < 1.25) {
    const lift = Math.pow(Math.max(0, 1.0 - dWfCliff / 1.25), 1.1) * 14.5;
    y = Math.max(y, 1.0 + lift);
  }

  // Grade terrain smoothly underneath every curved stone pathway & junction plaza
  // so zero grass pokes through the stone paving!
  const pg = sampleNearestPathGrade(x, z);
  if (pg.dist < 1.8) {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.1, 1.8);
    y = THREE.MathUtils.lerp(y, pg.y - 0.14, blend);
  }

  // Seamless westwards continuation into Crystal Beach, northwards into Palm Tree Resort, Waterfall Valley & Tropical Forest!
  const withCB = blendCrystalBeachTerrainY(x, z, y);
  const withPTR = blendPalmTreeResortTerrainY(x, z, withCB);
  const withWF = blendWaterfallValleyTerrainY(x, z, withPTR);
  const withTF = blendTropicalForestTerrainY(x, z, withWF);
  const withHRT = blendHorseRidingTrailTerrainY(x, z, withTF);
  const withIV = blendIslandViewpointTerrainY(x, z, withHRT);
  const withBR = blendBeachsideRestaurantTerrainY(x, z, withIV);
  const withHL = blendHiddenLagoonTerrainY(x, z, withBR);
  const withSP = blendSunsetPierTerrainY(x, z, withHL);
  const withRiver = blendIslandRiverTerrainY(x, z, withSP);
  return applyIslandCoastlineEnding(x, z, withRiver);
}

export interface OutdoorHarbourBuildResult {
  group: THREE.Group;
  oceanMesh: THREE.Mesh;
  waterfallMat: THREE.ShaderMaterial;
  poolWaterMat: THREE.ShaderMaterial;
  valleyWaterfallMat: THREE.ShaderMaterial;
  valleyWaterMat: THREE.ShaderMaterial;
  lagoonWaterMat: THREE.ShaderMaterial;
  lagoonWaterfallMat: THREE.ShaderMaterial;
  riverWaterMat: THREE.ShaderMaterial;
  mistClouds: THREE.Mesh[];
  horses: InteractiveHorseHandle[];
  sunsetPierBoats: MooredBoatHandle[];
  restaurantCeilingFans: THREE.Object3D[];
  serveDishAtTable(tableId: string, dishId: RestaurantDishId): boolean;
  updateCoastline(elapsed: number): void;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  doors: HarbourDoorController[];
}

/**
 * Builds the outdoor tropical coastal foundation, curved stone pathways, turquoise lagoon,
 * East-West arched wooden bridge, right waterfall cliff & timber pier, granite headlands,
 * sea-stack island, lush PBR tropical palms, AND the continuous coastal walking path into Crystal Beach,
 * Palm Tree Resort, Waterfall Valley, Tropical Forest, Horse Riding Trail, Island Viewpoint,
 * Beachside Restaurant, Hidden Lagoon, and Sunset Pier.
 */
export function buildOutdoorHarbourEnvironment(
  mats: HarbourMaterialPalette
): OutdoorHarbourBuildResult {
  const group = new THREE.Group();
  group.name = 'HarbourOutdoorFoundation';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const doors: HarbourDoorController[] = [];

  // =========================================================================
  // 1. CONTINUOUS SCULPTED TERRAIN (COMPLETE 360° ROUNDED PARADISE ISLAND)
  // =========================================================================
  const terrainGeo = new THREE.PlaneGeometry(480, 400, 288, 248);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cDrySand = new THREE.Color(0xead6b3);
  const cWetSand = new THREE.Color(0xc5a87a);
  const cSeabed = new THREE.Color(0x4cb8b0);
  const cLushGrass = new THREE.Color(0x36762a);
  const cDeepJungle = new THREE.Color(0x1f4e1e);
  const cGranite = new THREE.Color(0x7c746c);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 12;
    const z = pos.getZ(i) - 66;
    pos.setX(i, x);
    pos.setZ(i, z);

    const y = sampleIslandTerrainY(x, z);
    pos.setY(i, y);

    if (
      !sampleIslandRiverTerrainColor(x, z, y, tmpC) &&
      !sampleSunsetPierTerrainColor(x, z, y, tmpC) &&
      !sampleHiddenLagoonTerrainColor(x, z, y, tmpC) &&
      !sampleBeachsideRestaurantTerrainColor(x, z, y, tmpC) &&
      !sampleIslandViewpointTerrainColor(x, z, y, tmpC) &&
      !sampleHorseRidingTrailTerrainColor(x, z, y, tmpC) &&
      !sampleTropicalForestTerrainColor(x, z, y, tmpC) &&
      !sampleWaterfallValleyTerrainColor(x, z, y, tmpC) &&
      !samplePalmTreeResortTerrainColor(x, z, y, tmpC) &&
      !sampleCrystalBeachTerrainColor(x, z, y, tmpC) &&
      !sampleOuterCoastTerrainColor(x, z, y, tmpC)
    ) {
      const shoreZ = sampleShorelineZ(x);
      const isBeachBand = Math.abs(x) < 31 && z >= -3.0 && z <= shoreZ + 1.4;
      const isUpperLeftBeach = Math.hypot((x + 28.8) / 4.8, (z + 28.6) / 4.8) < 1.0;
      const isEastCoveBeach = Math.hypot((x - 37.2) / 4.2, (z + 16.2) / 4.6) < 1.0;

      if (y < -0.15) {
        tmpC.copy(cSeabed).lerp(cWetSand, THREE.MathUtils.clamp((y + 1.45) / 1.3, 0, 1));
      } else if (y < 0.35 && (isBeachBand || isUpperLeftBeach || isEastCoveBeach)) {
        tmpC.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.15) / 0.5, 0, 1));
      } else if (isBeachBand || isUpperLeftBeach || isEastCoveBeach) {
        tmpC.copy(cDrySand);
      } else if (y < 10.5) {
        const grassMix = Math.sin(x * 0.28) * Math.cos(z * 0.26) * 0.5 + 0.5;
        tmpC.copy(cLushGrass).lerp(cDeepJungle, grassMix * 0.52);
      } else {
        tmpC.copy(cDeepJungle).lerp(cGranite, THREE.MathUtils.clamp((y - 10.5) / 8.5, 0.18, 0.72));
      }
    }

    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createRealisticIslandTerrainMaterial(mats);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  tagHarbourWalkable(terrainMesh);
  group.add(terrainMesh);

  // =========================================================================
  // 2. JUNCTION PLAZAS & CURVED STONE PATHWAYS
  // =========================================================================
  const pathGroup = new THREE.Group();
  pathGroup.name = 'HarbourCurvedStonePathways';

  // Circular stone junction plazas at bridge approaches & outer intersections
  for (const jp of JUNCTION_PLAZAS) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(jp.r, jp.r + 0.22, 0.2, 24), mats.plazaStone);
    disc.position.set(jp.x, jp.y - 0.08, jp.z);
    disc.receiveShadow = true;
    tagHarbourWalkable(disc);
    pathGroup.add(disc);
  }

  // All 13 interconnected curved stone pathways
  for (const pathDef of HARBOUR_CURVED_PATHS) {
    pathGroup.add(buildCurvedPathMesh(pathDef, mats));
  }
  group.add(pathGroup);

  // =========================================================================
  // 3. EAST-WEST ARCHED WOODEN BRIDGE & RIGHT-SIDE TIMBER PIER
  // =========================================================================
  group.add(buildEastWestArchedBridge(mats));
  group.add(buildRightTimberPier(mats));

  // =========================================================================
  // 4. COASTAL GRANITE HEADLANDS, SEA-STACK ISLAND, LAGOON ROCKS & CORAL CLUSTERS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'HarbourGraniteRocksAndReefs';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.85, 2);
  const addBoulderCluster = (
    rx: number,
    ry: number,
    rz: number,
    sc: number,
    seed: number,
    addCollider = false,
    withMoss = true
  ) => {
    const cluster = createSculptedCliffCluster(sc * 1.12, sc * 1.48, seed, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    if (withMoss) {
      const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
      cap.scale.set(sc * 0.54, sc * 0.18, sc * 0.48);
      cap.position.set(rx + 0.1, ry + sc * 0.56, rz - 0.06);
      rocksGroup.add(cap);
    }
    if (addCollider) {
      circleColliders.push({ id: `col_rock_${seed}`, x: rx, z: rz, radius: sc * 0.85 });
    }
  };

  // Left Rocky Granite Headland formations (massive coastal boulders crashing into surf)
  const leftHeadlandRocks: [number, number, number, number][] = [
    [-31.5, 0.2, 9.8, 2.6],
    [-34.8, 0.4, 7.2, 3.2],
    [-38.2, 0.5, 4.0, 3.5],
    [-33.0, 1.2, 2.0, 2.8],
    [-39.8, 0.8, -3.5, 3.6],
    [-36.5, 1.4, -10.5, 3.1],
    [-41.2, 0.4, -8.5, 2.9],
    [-35.0, 0.3, 12.2, 2.0],
    [-29.5, 0.1, 11.4, 1.6],
  ];
  leftHeadlandRocks.forEach(([x, y, z, sc], i) => addBoulderCluster(x, y, z, sc, 10 + i * 7, true));

  // Right Rocky Granite Headland formations
  const rightHeadlandRocks: [number, number, number, number][] = [
    [32.5, 0.2, 7.5, 2.5],
    [35.8, 0.5, 4.8, 3.2],
    [39.0, 0.4, 1.6, 2.8],
    [34.2, 1.1, -1.8, 2.6],
    [37.8, 0.2, 8.8, 2.1],
    [40.8, 0.0, 6.2, 1.9],
  ];
  rightHeadlandRocks.forEach(([x, y, z, sc], i) => addBoulderCluster(x, y, z, sc, 90 + i * 7, true));

  // Bottom-Left Rocky Sea-Stack Island (hero offshore rock islet in the turquoise/blue water!)
  const seaStackRocks: [number, number, number, number][] = [
    [-31.5, 0.2, 31.0, 3.4],
    [-35.3, 0.1, 29.6, 2.6],
    [-28.3, 0.1, 32.8, 2.5],
    [-32.0, 0.0, 35.2, 2.2],
    [-36.7, -0.1, 33.4, 1.9],
    [-26.7, -0.1, 28.8, 1.6],
    [-23.7, -0.2, 35.5, 1.4],
    [-39.3, -0.2, 27.5, 1.5],
  ];
  seaStackRocks.forEach(([x, y, z, sc], i) => addBoulderCluster(x, y, z, sc, 180 + i * 9, false));

  // Central Turquoise Lagoon Interior & Rim Rocks (matching the stepping-stone boulders in the lagoon!)
  const lagoonRocks: [number, number, number, number][] = [
    [-5.8, -0.2, -17.3, 1.45],
    [-1.2, -0.25, -18.2, 1.15],
    [3.8, -0.15, -17.0, 1.55],
    [6.6, -0.2, -16.0, 1.25],
    [-3.2, -0.3, -15.2, 0.95],
    [1.4, -0.3, -15.6, 0.88],
    [-4.8, -0.2, -26.6, 1.5],
    [0.8, -0.25, -28.0, 1.35],
    [5.2, -0.2, -26.0, 1.4],
    [-1.8, -0.3, -30.3, 1.1],
  ];
  lagoonRocks.forEach(([x, y, z, sc], i) => addBoulderCluster(x, y, z, sc, 260 + i * 5, false));

  // Upper-Right Waterfall Cliff Boulders (framing the cascading waterfall!)
  const waterfallCliffRocks: [number, number, number, number][] = [
    [35.2, 1.5, -26.3, 3.8],
    [38.5, 3.2, -30.3, 4.6],
    [44.2, 3.5, -29.6, 4.8],
    [47.5, 1.8, -24.3, 3.9],
    [42.0, 5.8, -33.3, 5.2],
    [34.5, 1.0, -21.6, 2.8],
    [46.8, 0.4, -19.3, 2.6],
  ];
  waterfallCliffRocks.forEach(([x, y, z, sc], i) => addBoulderCluster(x, y, z, sc, 340 + i * 7, true));

  // Upper-Left Cove Shoreline Rocks
  addBoulderCluster(-34.2, 0.3, -32.6, 2.2, 410, true);
  addBoulderCluster(-35.5, 0.2, -25.2, 2.1, 417, true);
  addBoulderCluster(-39.5, -0.1, -29.0, 1.4, 424, false);

  // Scattered Underwater / Semi-Emergent Coral & Reef Clusters across the shallow turquoise bay!
  const coralRockGeo = new THREE.IcosahedronGeometry(0.68, 1);
  const reefCoralMat = new THREE.MeshStandardMaterial({ color: 0x2c6169, roughness: 0.88 });
  const darkReefMat = new THREE.MeshStandardMaterial({ color: 0x455356, roughness: 0.92 });
  const coralBaySites: [number, number, number][] = [
    [-25.5, 19.8, 1.2], [-21.2, 24.5, 1.4], [-28.2, 22.5, 1.5],
    [-22.5, 29.8, 1.3], [-17.4, 33.2, 1.6], [-11.5, 35.5, 1.5],
    [-3.2, 34.2, 1.3], [4.5, 36.2, 1.4], [15.5, 33.8, 1.5],
    [22.4, 28.5, 1.4], [26.8, 22.5, 1.35], [31.5, 25.8, 1.6],
    [34.5, 19.2, 1.3], [37.8, 22.2, 1.4], [29.8, 32.2, 1.6],
    [-34.5, 19.8, 1.4], [-38.2, 23.2, 1.5],
  ];
  for (let i = 0; i < coralBaySites.length; i++) {
    const [cx, cz, sc] = coralBaySites[i];
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + i * 1.1;
      const dist = k === 0 ? 0 : sc * 0.52;
      const subSc = k === 0 ? sc : sc * 0.62;
      const m = new THREE.Mesh(coralRockGeo, (i + k) % 2 === 0 ? reefCoralMat : darkReefMat);
      m.scale.set(subSc * 1.15, subSc * 0.58, subSc * 0.95);
      m.position.set(cx + Math.cos(ang) * dist, -0.34 - (k % 2) * 0.12, cz + Math.sin(ang) * dist);
      m.rotation.set((i % 4) * 0.25, i * 1.3 + k, 0.15);
      rocksGroup.add(m);
    }
  }
  group.add(rocksGroup);

  // =========================================================================
  // 5. RIGHT-SIDE CASCADING WATERFALL & RISING MIST
  // =========================================================================
  const waterfallMat = createWaterfallShader();
  const wfGroup = new THREE.Group();
  wfGroup.name = 'HarbourRightWaterfall';

  const wfMain = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 13.5, 6, 14), waterfallMat);
  wfMain.position.set(40.2, 5.4, -24.4);
  wfMain.rotation.set(-0.22, -0.25, 0);
  wfGroup.add(wfMain);

  const wfSide = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 10.2, 4, 10), waterfallMat);
  wfSide.position.set(43.2, 4.2, -23.4);
  wfSide.rotation.set(-0.24, -0.42, 0);
  wfGroup.add(wfSide);

  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(2.2, 10, 8);
  const mistClouds: THREE.Mesh[] = [];
  const mistPts: [number, number, number, number][] = [
    [39.8, 0.72, -22.8, 1.35],
    [42.4, 0.62, -22.2, 1.15],
    [41.0, 0.85, -21.6, 1.2],
  ];
  mistPts.forEach(([mx, my, mz, sc], idx) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.scale.set(sc * 1.45, sc * 0.48, sc * 1.15);
    m.position.set(mx, my, mz);
    m.userData.baseY = my;
    m.userData.phase = idx * 1.7;
    wfGroup.add(m);
    mistClouds.push(m);
  });
  group.add(wfGroup);

  // =========================================================================
  // 6. LUSH CURVED-TRUNK PBR COCONUT PALMS & FLOWERING HIBISCUS/BOUGAINVILLEA
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'HarbourOutdoorVegetation';

  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3e1e, roughness: 0.82 });
  const frondGeo = createCurvedPalmFrondGeo();
  const cocoGeo = new THREE.SphereGeometry(0.14, 8, 8);

  // Pre-build 3 curved organic palm trunk geometries (tapered continuous TubeGeometry with bark UV!)
  const palmTrunkVariants = [0.22, 0.36, 0.16].map((leanAmt) => {
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanAmt * 0.8, 2.0, 0),
      new THREE.Vector3(leanAmt * 2.1, 4.1, 0),
      new THREE.Vector3(leanAmt * 3.1, 5.9, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 14, 0.21, 10, false);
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

  // Palm positions framing the Terminal, Service Pavilions, curved paths, lagoon, headlands, waterfall & sea-stack!
  const palmSpecs: [number, number, number, boolean][] = [
    // Framing the Main Terminal & Service Pavilions (clear of buildings & walkways!)
    [-16.2, -10.8, 1.06, true],
    [16.2, -10.8, 1.06, true],
    [-23.2, -1.0, 1.02, true],
    [23.2, -1.0, 1.02, true],
    [-24.8, 4.8, 1.05, true],
    [25.2, 4.4, 1.05, true],
    [-21.2, -9.8, 1.04, false],
    [21.2, -9.8, 1.04, false],
    // Lagoon rim & arched bridge framing palms
    [-8.6, -18.2, 1.04, false],
    [8.6, -18.2, 1.04, false],
    [-8.4, -23.6, 1.08, false],
    [8.4, -23.6, 1.08, false],
    [-15.2, -24.0, 1.14, false],
    [15.2, -24.0, 1.14, false],
    [-6.2, -33.3, 1.18, false],
    [6.2, -33.3, 1.18, false],
    [0.0, -37.3, 1.24, false],
    // Inner curve garden pockets
    [-19.2, -16.8, 1.08, false],
    [19.2, -16.8, 1.08, false],
    [-17.5, -13.6, 0.98, false],
    [17.5, -13.6, 0.98, false],
    // Left Rocky Headland & Upper-Left Cove lush palm grove
    [-31.8, 2.5, 1.10, false],
    [-34.5, -1.8, 1.16, false],
    [-32.0, -9.8, 1.14, false],
    [-36.2, -12.0, 1.20, false],
    [-33.5, -17.3, 1.16, false],
    [-38.5, -16.6, 1.14, false],
    [-31.2, -21.6, 1.10, false],
    [-25.8, -15.3, 1.04, false],
    [-22.5, -31.3, 1.16, false],
    [-15.2, -30.3, 1.14, false],
    // Right Rocky Headland & Waterfall Cliff lush palm grove
    [31.2, 0.5, 1.10, false],
    [34.2, -3.5, 1.14, false],
    [29.8, -14.6, 1.10, false],
    [32.5, -18.6, 1.16, false],
    [28.5, -21.0, 1.14, false],
    [32.0, -25.3, 1.24, false],
    [36.5, -29.0, 1.30, false],
    [40.2, -32.6, 1.34, false],
    [45.5, -28.0, 1.26, false],
    [46.8, -23.0, 1.20, false],
    [25.5, -29.3, 1.18, false],
    [20.2, -32.6, 1.20, false],
    // Bottom-Left Rocky Sea-Stack Island palms (5 iconic palms matching reference!)
    [-31.7, 30.4, 0.98, false],
    [-34.0, 29.2, 0.90, false],
    [-29.7, 31.8, 0.94, false],
    [-31.3, 33.2, 0.84, false],
    [-33.3, 31.6, 0.86, false],
  ];

  for (let i = 0; i < palmSpecs.length; i++) {
    const [px, pz, sc, addCol] = palmSpecs[i];
    const py = sampleIslandTerrainY(px, pz);
    const variant = palmTrunkVariants[i % palmTrunkVariants.length];
    const palm = new THREE.Group();
    palm.position.set(px, Math.max(0.45, py - 0.12), pz);
    palm.rotation.y = (i * 2.17) % (Math.PI * 2);
    palm.scale.setScalar(sc);

    const trunkMesh = new THREE.Mesh(variant.geo, mats.palmBarkMat);
    trunkMesh.castShadow = Math.abs(pz) < 32;
    trunkMesh.receiveShadow = true;
    palm.add(trunkMesh);

    const crown = new THREE.Group();
    crown.position.copy(variant.tip);

    // 4 coconuts tucked neatly under the frond crown
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.3;
      const coco = new THREE.Mesh(cocoGeo, coconutMat);
      coco.position.set(Math.cos(ca) * 0.22, -0.18, Math.sin(ca) * 0.22);
      crown.add(coco);
    }

    // 12 lush arched feathered fronds in two staggered tiers
    for (let f = 0; f < 12; f++) {
      const isUpper = f >= 7;
      const tierCount = isUpper ? 5 : 7;
      const fa = ((f % tierCount) / tierCount) * Math.PI * 2 + (isUpper ? 0.55 : 0) + (i % 3) * 0.25;
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = fa;
      frond.rotation.x = isUpper ? 0.52 : 0.96;
      frond.scale.setScalar(isUpper ? 0.84 : 1.05);
      crown.add(frond);
    }
    palm.add(crown);
    vegGroup.add(palm);

    if (addCol) {
      circleColliders.push({ id: `col_palm_island_${i}`, x: px, z: pz, radius: 0.72 });
    }
  }

  // Lush Organic Tropical Shrubs + Broadleaf Fern Cards + Multi-Petal Hibiscus/Bougainvillea Blossoms
  const shrubGeo = createOrganicShrubGeo();
  const leafCardGeo = new THREE.PlaneGeometry(1.45, 1.35);
  const flowerCardGeo = new THREE.PlaneGeometry(0.92, 0.92);

  const bushSites: [number, number, number][] = [
    // Flanking Terminal rear corners & Service Pavilions
    [-16.4, -10.4, 1.4], [16.4, -10.4, 1.4],
    [-23.4, -1.6, 1.35], [23.4, -1.6, 1.35],
    [-25.2, 4.4, 1.35], [25.4, 4.2, 1.35],
    // Lush green garden pockets between curved stone paths
    [-18.8, -10.2, 1.75], [-21.5, -14.2, 1.85], [-18.2, -17.3, 1.65],
    [18.8, -10.2, 1.75], [21.5, -14.2, 1.85], [18.2, -17.3, 1.65],
    [-12.2, -12.0, 1.35], [12.2, -12.0, 1.35],
    [-23.5, -26.3, 1.8], [-16.5, -27.3, 1.85],
    [23.5, -26.3, 1.8], [16.5, -27.3, 1.85],
    // Left & Right headland flowering slopes
    [-31.5, 1.0, 2.0], [-34.2, -7.5, 2.1], [-32.5, -16.6, 2.0],
    [-36.0, -19.6, 1.9], [-27.5, -20.0, 1.6],
    [30.5, -2.5, 1.95], [32.5, -13.6, 1.9], [30.2, -19.3, 2.0],
    [34.2, -23.8, 2.1], [27.5, -25.3, 1.8],
    // Bottom-left sea-stack island shrubs
    [-31.7, 31.0, 1.4], [-30.3, 32.2, 1.15],
  ];

  for (let i = 0; i < bushSites.length; i++) {
    const [bx, bz, r] = bushSites[i];
    const by = Math.max(0.55, sampleIslandTerrainY(bx, bz));
    // Smooth multi-lobe organic foliage mound
    for (let l = 0; l < 3; l++) {
      const la = (l / 3) * Math.PI * 2 + i * 0.7;
      const ld = l === 0 ? 0 : r * 0.42;
      const ls = l === 0 ? r * 1.02 : r * 0.76;
      const lobe = new THREE.Mesh(
        shrubGeo,
        (i + l) % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat
      );
      lobe.scale.set(ls * 1.16, ls * 0.68, ls * 1.08);
      lobe.position.set(bx + Math.cos(la) * ld, by + ls * 0.34, bz + Math.sin(la) * ld);
      lobe.rotation.set(0, la, 0);
      vegGroup.add(lobe);
    }

    // Crossed broadleaf tropical fern/monstera foliage sprigs rising from the shrub
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI + i * 0.45;
      const card = new THREE.Mesh(leafCardGeo, mats.leafClusterCardMat);
      card.scale.setScalar(r * 0.68);
      card.position.set(bx + Math.cos(ca) * r * 0.25, by + r * 0.62, bz + Math.sin(ca) * r * 0.25);
      card.rotation.y = ca;
      vegGroup.add(card);
    }

    // Vivid multi-petal hibiscus & bougainvillea blossom clusters perched across the canopy
    const fMat1 = mats.flowerCardMats[i % mats.flowerCardMats.length];
    const fMat2 = mats.flowerCardMats[(i + 1) % mats.flowerCardMats.length];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + bx * 0.3;
      const fr = k === 0 ? 0.15 : r * 0.56;
      const fx = bx + Math.cos(a) * fr;
      const fy = by + r * 0.72 + (k % 2) * 0.12;
      const fz = bz + Math.sin(a) * fr;
      const fl1 = new THREE.Mesh(flowerCardGeo, k % 2 === 0 ? fMat1 : fMat2);
      fl1.scale.setScalar(r * 0.48);
      fl1.position.set(fx, fy, fz);
      fl1.rotation.y = a;
      vegGroup.add(fl1);
      const fl2 = new THREE.Mesh(flowerCardGeo, k % 2 === 0 ? fMat1 : fMat2);
      fl2.scale.setScalar(r * 0.48);
      fl2.position.set(fx, fy, fz);
      fl2.rotation.y = a + Math.PI / 2;
      vegGroup.add(fl2);
    }
  }
  group.add(vegGroup);

  // =========================================================================
  // 7. BEACH UMBRELLAS & SITTABLE WOODEN LOUNGERS ON THE COVE BEACHES
  // =========================================================================
  const beachPropsGroup = new THREE.Group();
  beachPropsGroup.name = 'HarbourBeachUmbrellas';

  const addUmbrellaAndLounger = (
    id: string,
    label: string,
    x: number,
    z: number,
    rotY: number,
    sittable: boolean
  ) => {
    const y = sampleOutdoorWalkableY(x, z) ?? 0.65;
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    lg.rotation.y = rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), mats.darkTeak);
    pole.position.set(-0.9, 1.2, -0.2);
    lg.add(pole);

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.52, 10), mats.creamFabric);
    canopy.position.set(-0.9, 2.34, -0.2);
    canopy.castShadow = true;
    lg.add(canopy);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.72), mats.warmTimber);
    frame.position.set(0, 0.31, -0.05);
    frame.castShadow = true;
    lg.add(frame);
    for (const lx of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.31, 0.68), mats.darkTeak);
      leg.position.set(lx, 0.155, -0.05);
      lg.add(leg);
    }
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.66), mats.creamFabric);
    cushion.position.set(0, 0.41, -0.04);
    lg.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.12), mats.creamFabric);
    back.position.set(0, 0.67, -0.38);
    back.rotation.x = -0.22;
    lg.add(back);

    if (sittable) tagHarbourInteractable(lg, id);
    beachPropsGroup.add(lg);
    circleColliders.push({ id: `col_${id}`, x, z, radius: 1.05 });

    if (sittable) {
      const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
      const exitWorld = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.2);
      interactables.push({
        id,
        kind: 'sit',
        label,
        actionVerb: 'Relax on Beach Lounger',
        position: exitWorld.clone(),
        radius: 2.1,
        seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.04),
        seatRotationY: rotY,
        exitPosition: exitWorld,
      });
    }
  };

  addUmbrellaAndLounger('beach_lounger_left', 'West Cove Beach Lounger', -26.2, 6.2, 0.18, true);
  addUmbrellaAndLounger('beach_lounger_ul_1', 'Secluded Cove Lounger', -29.2, -28.3, -0.6, true);
  addUmbrellaAndLounger('beach_lounger_ul_2', 'Secluded Cove Umbrella', -27.4, -30.2, -0.45, false);
  addUmbrellaAndLounger('beach_lounger_wf_cove', 'Waterfall Cove Lounger', 37.8, -15.6, 0.85, true);

  group.add(beachPropsGroup);

  // =========================================================================
  // 8. CRYSTAL BEACH NATURAL ENVIRONMENT, BUILDINGS & CONTINUOUS COASTAL WALKWAY
  // =========================================================================
  const crystalBeach = buildCrystalBeachEnvironment(mats, waterfallMat, sampleIslandTerrainY);
  group.add(crystalBeach.group);
  mistClouds.push(...crystalBeach.mistClouds);
  boxColliders.push(...crystalBeach.boxColliders);
  circleColliders.push(...crystalBeach.circleColliders);
  interactables.push(...crystalBeach.interactables);
  doors.push(...crystalBeach.doors);

  // =========================================================================
  // 9. PALM TREE RESORT — SEAMLESSLY CONNECTED TO HARBOUR & CRYSTAL BEACH
  // =========================================================================
  const palmTreeResort = buildPalmTreeResortEnvironment(mats, waterfallMat, sampleIslandTerrainY);
  group.add(palmTreeResort.group);
  mistClouds.push(...palmTreeResort.mistClouds);
  boxColliders.push(...palmTreeResort.boxColliders);
  circleColliders.push(...palmTreeResort.circleColliders);
  interactables.push(...palmTreeResort.interactables);
  doors.push(...palmTreeResort.doors);

  // =========================================================================
  // 10. WATERFALL VALLEY — SEAMLESSLY CONNECTED NORTH OF PALM TREE RESORT
  // =========================================================================
  const waterfallValley = buildWaterfallValleyEnvironment(mats, sampleIslandTerrainY);
  group.add(waterfallValley.group);
  mistClouds.push(...waterfallValley.mistClouds);
  boxColliders.push(...waterfallValley.boxColliders);
  circleColliders.push(...waterfallValley.circleColliders);
  interactables.push(...waterfallValley.interactables);

  // =========================================================================
  // 11. TROPICAL FOREST — SEAMLESSLY CONNECTED EAST/NORTHEAST OF WATERFALL VALLEY
  // =========================================================================
  const tropicalForest = buildTropicalForestEnvironment(
    mats,
    waterfallValley.valleyWaterfallMat,
    waterfallValley.valleyWaterMat,
    sampleIslandTerrainY
  );
  group.add(tropicalForest.group);
  mistClouds.push(...tropicalForest.mistClouds);
  boxColliders.push(...tropicalForest.boxColliders);
  circleColliders.push(...tropicalForest.circleColliders);
  interactables.push(...tropicalForest.interactables);

  // =========================================================================
  // 11B. HORSE RIDING TRAIL — SEAMLESSLY CONNECTED EAST OF TROPICAL FOREST
  // =========================================================================
  const horseRidingTrail = buildHorseRidingTrailEnvironment(
    mats,
    waterfallValley.valleyWaterMat,
    sampleIslandTerrainY
  );
  group.add(horseRidingTrail.group);
  boxColliders.push(...horseRidingTrail.boxColliders);
  circleColliders.push(...horseRidingTrail.circleColliders);
  interactables.push(...horseRidingTrail.interactables);

  // =========================================================================
  // 11C. ISLAND VIEWPOINT — ELEVATED NW HEADLAND OVERLOOKING CRYSTAL BEACH & OCEAN
  // =========================================================================
  const islandViewpoint = buildIslandViewpointEnvironment(
    mats,
    waterfallMat,
    sampleIslandTerrainY
  );
  group.add(islandViewpoint.group);
  mistClouds.push(...islandViewpoint.mistClouds);
  boxColliders.push(...islandViewpoint.boxColliders);
  circleColliders.push(...islandViewpoint.circleColliders);
  interactables.push(...islandViewpoint.interactables);

  // =========================================================================
  // 11D. BEACHSIDE RESTAURANT — SOUTHEASTERN ROCKY HEADLAND, DECK, KITCHEN, COVE & PIER
  // =========================================================================
  const beachsideRestaurant = buildBeachsideRestaurantEnvironment(mats, sampleIslandTerrainY);
  group.add(beachsideRestaurant.group);
  boxColliders.push(...beachsideRestaurant.boxColliders);
  circleColliders.push(...beachsideRestaurant.circleColliders);
  interactables.push(...beachsideRestaurant.interactables);

  // =========================================================================
  // 11E. HIDDEN LAGOON — EASTERN TURQUOISE COVE, TWIN WATERFALLS, SEA CAVE, ARCH & PIER
  // =========================================================================
  const hiddenLagoon = buildHiddenLagoonEnvironment(mats, sampleIslandTerrainY);
  group.add(hiddenLagoon.group);
  mistClouds.push(...hiddenLagoon.mistClouds);
  boxColliders.push(...hiddenLagoon.boxColliders);
  circleColliders.push(...hiddenLagoon.circleColliders);
  interactables.push(...hiddenLagoon.interactables);

  // =========================================================================
  // 11F. SUNSET PIER — SOUTHEASTERN OCEANFRONT BOARDWALK, PERGOLAS, BOAT LANDING & GAZEBO
  // =========================================================================
  const sunsetPier = buildSunsetPierEnvironment(mats, sampleIslandTerrainY);
  group.add(sunsetPier.group);
  boxColliders.push(...sunsetPier.boxColliders);
  circleColliders.push(...sunsetPier.circleColliders);
  interactables.push(...sunsetPier.interactables);

  // =========================================================================
  // 11G. CONTINUOUS WATERFALL-TO-SEA 3D RIVER SYSTEM
  // =========================================================================
  const islandRiver = buildIslandRiverSystem(mats, sampleIslandTerrainY);
  group.add(islandRiver.group);

  // =========================================================================
  // 11H. 360° COASTAL CLIFFS, SEA-STACKS, INSTANCED RAINFOREST CANOPY, SAILBOATS & CLOUDS
  // =========================================================================
  const islandCoastline = buildIslandCoastlineAndCanopy(
    mats,
    sampleIslandTerrainY,
    sampleOutdoorWalkableY
  );
  group.add(islandCoastline.group);

  // =========================================================================
  // 12. ANIMATED CRYSTAL-CLEAR TURQUOISE TO DEEP ROYAL BLUE OCEAN + SKY DOME
  // =========================================================================
  const oceanGeo = new THREE.CircleGeometry(960, 96);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(10, 0.02, -64);
  oceanMesh.renderOrder = 1;
  group.add(oceanMesh);

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1080, 36, 24), mats.skyMat);
  skyDome.position.set(10, 0, -64);
  group.add(skyDome);

  return {
    group,
    oceanMesh,
    waterfallMat,
    poolWaterMat: palmTreeResort.poolWaterMat,
    valleyWaterfallMat: waterfallValley.valleyWaterfallMat,
    valleyWaterMat: waterfallValley.valleyWaterMat,
    lagoonWaterMat: hiddenLagoon.lagoonWaterMat,
    lagoonWaterfallMat: hiddenLagoon.lagoonWaterfallMat,
    riverWaterMat: islandRiver.riverWaterMat,
    mistClouds,
    horses: horseRidingTrail.horses,
    sunsetPierBoats: sunsetPier.boats,
    restaurantCeilingFans: beachsideRestaurant.ceilingFans,
    serveDishAtTable: beachsideRestaurant.serveDishAtTable,
    updateCoastline: islandCoastline.update,
    boxColliders,
    circleColliders,
    interactables,
    doors,
  };
}
