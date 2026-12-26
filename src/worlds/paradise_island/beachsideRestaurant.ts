import * as THREE from 'three';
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
  RestaurantDishId,
} from './harbourTypes';
import {
  buildCircularOutdoorBar,
  buildDiningTableSet,
  buildKitchenServiceWing,
  buildMainRestaurantPavilion,
  buildMenuStand,
  buildPrivateDiningCabana,
  buildRestaurantSignboard,
  buildSideDiningPavilion,
  createDeckLanternPost,
  createServedDishMesh,
  createTropicalPlanter,
  type RestaurantStructureContext,
} from './beachsideRestaurantStructures';

/**
 * BEACHSIDE RESTAURANT — Geographical Anchor & Elevation Constants
 * Positioned on the Southeastern Rocky Coastal Headland directly East of Island Arrival Harbour
 * (X in [+52 .. +102], Z in [-29 .. +14]), connected seamlessly to Harbour's East Timber Pier
 * at (52.8, 1.28, -1.6) via a curved floral stone entrance path & sandy cove access!
 * Matches Reference 1 (Master Aerial Map) & Reference 2 (Close-Up Aerial Map).
 */
export const BR_CENTER_X = 76.0;
export const BR_CENTER_Z = -12.0;
export const BR_DECK_Y = 3.20;
export const BR_HALL_Y = 3.32;

// Main Pavilion footprint
const MAIN_X = 76.0;
const MAIN_Z = -15.0;
// Rear Kitchen Wing footprint (directly North of Main Pavilion)
const KITCHEN_X = 76.0;
const KITCHEN_Z = -22.6;
// East Covered Dining Pavilion (overlooking eastern turquoise bay)
const EAST_PAV_X = 87.2;
const EAST_PAV_Z = -10.2;
// Southeast Wooden Ocean Pier extending from South Deck stairs toward Sunset Pier
export const BR_PIER_START = new THREE.Vector2(82.4, 0.2);
export const BR_PIER_END = new THREE.Vector2(94.6, 11.4);
export const BR_PIER_Y = 1.32;
export const BR_PIER_HALF_W = 1.55;

/** Default player spawn when entering Beachside Restaurant from Paradise Island World Map. */
export const BEACHSIDE_RESTAURANT_SPAWN = {
  x: 63.8,
  z: -15.0,
  rotY: Math.PI * 0.5, // Facing East straight into the "BEACHSIDE RESTAURANT" signboard & glowing thatched pavilion!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface RestaurantPathDef {
  id: string;
  halfWidth: number;
  style: 'stone' | 'stairs';
  points: [number, number, number][];
  samples: SplineSample[];
}

function buildSplineSamples(points: [number, number, number][], steps = 30): SplineSample[] {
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
  style: 'stone' | 'stairs',
  points: [number, number, number][],
  steps = 30
): RestaurantPathDef {
  return { id, halfWidth, style, points, samples: buildSplineSamples(points, steps) };
}

/**
 * Connected coastal pathways linking Island Arrival Harbour's East Timber Pier (52.8, 1.28, -1.6)
 * seamlessly to the Restaurant's Floral Entrance Plaza, Sandy Cove Beach, and Southeast Pier!
 */
export const BR_PATHS: RestaurantPathDef[] = [
  // 1. Curved Floral Stone Entrance Path (Harbour East Pier End -> Restaurant Main Entrance Plaza)
  definePath(
    'br_entrance_curve',
    1.72,
    'stone',
    [
      [52.4, 1.28, -1.6], // Seamless join with Harbour East Timber Pier!
      [55.6, 1.68, -6.2],
      [58.8, 2.45, -11.4],
      [62.4, 3.12, -14.6],
      [66.2, BR_DECK_Y, -15.0],
      [69.4, BR_HALL_Y, -15.0], // Flush into Main Pavilion West Entrance!
    ],
    38
  ),
  // 2. Southwest Beach Cove Access Ramp (branches from entrance path down onto the Sandy Cove!)
  definePath(
    'br_cove_ramp',
    1.55,
    'stone',
    [
      [54.2, 1.38, -3.6],
      [56.8, 0.96, -2.4],
      [59.4, 0.62, -1.2],
    ],
    18
  ),
  // 3. Deck-to-Cove Stone & Timber Stairs (South-West Deck -> Sandy Beach Cove!)
  definePath(
    'br_deck_to_cove_stairs',
    1.45,
    'stairs',
    [
      [66.4, BR_DECK_Y, -4.6],
      [65.0, 2.15, -2.6],
      [63.4, 1.25, -1.2],
      [61.8, 0.62, -0.4],
    ],
    22
  ),
  // 4. South Deck-to-Ocean Pier Stairs (South Deck -> Southeast Wooden Pier!)
  definePath(
    'br_deck_to_pier_stairs',
    1.55,
    'stairs',
    [
      [80.2, BR_DECK_Y, -3.2],
      [81.3, 2.25, -1.5],
      [82.4, BR_PIER_Y, 0.2],
    ],
    18
  ),
];

function sampleBRPierCoords(x: number, z: number): { alongT: number; perpDist: number } | null {
  const vx = BR_PIER_END.x - BR_PIER_START.x;
  const vz = BR_PIER_END.y - BR_PIER_START.y;
  const lenSq = vx * vx + vz * vz;
  const len = Math.sqrt(lenSq);
  const px = x - BR_PIER_START.x;
  const pz = z - BR_PIER_START.y;
  const t = (px * vx + pz * vz) / lenSq;
  if (t < -0.02 || t > 1.0) return null;
  const projX = BR_PIER_START.x + vx * t;
  const projZ = BR_PIER_START.y + vz * t;
  return { alongT: t * len, perpDist: Math.hypot(x - projX, z - projZ) };
}

function sampleNearestBRPath(x: number, z: number): {
  dist: number;
  y: number;
  onPath: boolean;
  style: 'stone' | 'stairs';
} {
  let bestD = Infinity;
  let bestY = BR_DECK_Y;
  let onPath = false;
  let bestStyle: 'stone' | 'stairs' = 'stone';

  for (const path of BR_PATHS) {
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
 * Evaluates whether (x, z) is on any walkable surface of Beachside Restaurant
 * and returns the exact floor/deck/sand elevation Y, or null if outside.
 */
export function sampleBeachsideRestaurantWalkableY(x: number, z: number): number | null {
  if (x < 50.5 || x > 100.0 || z < -28.0 || z > 15.0) return null;

  // 1. Main Restaurant Pavilion Interior (X: 69.2 .. 82.8, Z: -19.9 .. -10.1)
  if (x >= 69.2 && x <= 82.8 && z >= -19.9 && z <= -10.1) {
    return BR_HALL_Y;
  }

  // 2. Rear Kitchen & Service Wing Interior (X: 70.3 .. 81.7, Z: -25.3 .. -19.8)
  if (x >= 70.3 && x <= 81.7 && z >= -25.3 && z <= -19.8) {
    return BR_HALL_Y;
  }

  // 3. Wrap-Around Ocean-Facing Timber Dining Deck + Private Cabana Deck + East Covered Pavilion Deck
  //    Main South/East/West timber deck: X in [64.4 .. 91.2], Z in [-14.2 .. -2.6]
  if (x >= 64.4 && x <= 91.2 && z >= -14.2 && z <= -2.6) {
    // Chamfer southeast & southwest corners slightly to match curved cliffside deck
    const swCorner = (66.0 - x) + (z + 4.0);
    if (swCorner > 1.8) {
      // Allow stairs ramp to handle SW exit
    } else {
      return BR_DECK_Y;
    }
  }

  // 4. Entrance Forecourt Plaza (X: 64.0 .. 69.5, Z: -18.2 .. -12.2)
  if (x >= 64.0 && x <= 69.5 && z >= -18.2 && z <= -12.2) {
    return BR_DECK_Y;
  }

  // 5. Southeast Wooden Ocean Pier
  const pier = sampleBRPierCoords(x, z);
  if (pier && pier.perpDist <= BR_PIER_HALF_W - 0.16) {
    return BR_PIER_Y;
  }

  // 6. Curved Entrance Path, Cove Ramp & Stone/Timber Staircases
  const pg = sampleNearestBRPath(x, z);
  if (pg.onPath) {
    return pg.y;
  }

  // 7. Sandy Beach Cove nestled below the West/Southwest Deck (X: 55.0 .. 66.2, Z: -4.2 .. +3.6)
  const dCove = Math.hypot((x - 60.4) / 5.4, (z - -0.2) / 3.8);
  if (dCove <= 1.0) {
    return THREE.MathUtils.lerp(0.66, 0.34, dCove);
  }

  return null;
}

/**
 * Returns surface material type at (x, z) for surface-aware footsteps!
 */
export function sampleBeachsideRestaurantSurface(
  x: number,
  z: number
): 'wood' | 'stone' | 'sand' | null {
  if (x < 50.5 || x > 100.0 || z < -28.0 || z > 15.0) return null;

  if (x >= 69.2 && x <= 82.8 && z >= -19.9 && z <= -10.1) return 'wood';
  if (x >= 70.3 && x <= 81.7 && z >= -25.3 && z <= -19.8) return 'stone';
  if (x >= 64.4 && x <= 91.2 && z >= -14.2 && z <= -2.6) return 'wood';
  const pier = sampleBRPierCoords(x, z);
  if (pier && pier.perpDist <= BR_PIER_HALF_W) return 'wood';
  const dCove = Math.hypot((x - 60.4) / 5.4, (z - -0.2) / 3.8);
  if (dCove <= 1.0) return 'sand';
  const pg = sampleNearestBRPath(x, z);
  if (pg.onPath) return 'stone';
  return null;
}

/**
 * Display zone name for the HUD when Sishna is exploring Beachside Restaurant.
 */
export function getBeachsideRestaurantZoneName(x: number, z: number): string | null {
  if (x < 52.2 || x > 100.0 || z < -28.0 || z > 15.0) return null;

  if (x >= 70.0 && x <= 82.0 && z <= -19.9 && z >= -25.6) return "Chef's Kitchen & Service Wing";
  if (x >= 69.2 && x <= 82.8 && z >= -19.9 && z <= -10.1) return 'Main Thatched Dining Hall';
  if (x >= 83.2 && x <= 91.5 && z >= -14.2 && z <= -6.8) return 'East Covered Ocean Pavilion';
  if (x >= 64.0 && x <= 69.2 && z >= -13.8 && z <= -5.0) return 'Private Ocean-View Cabanas';
  if (Math.hypot(x - 74.5, z - -6.8) <= 3.6) return 'Circular Tropical Beach Bar';
  if (x >= 64.4 && x <= 91.5 && z >= -10.2 && z <= -2.4) return 'Ocean-Facing Timber Dining Deck';
  const pier = sampleBRPierCoords(x, z);
  if (pier && pier.perpDist <= BR_PIER_HALF_W + 0.8) return 'Beachside Ocean Pier';
  if (Math.hypot((x - 60.4) / 6.0, (z - -0.2) / 4.4) <= 1.0) return 'Restaurant Sandy Cove';
  if (x >= 52.5 && x <= 69.5 && z >= -19.5 && z <= -1.0) return 'Floral Stone Entrance Path';
  return null;
}

/**
 * Sculpted rocky coastal headland, sandy beach cove & shallow turquoise cove seabed
 * blended smoothly into the continuous Paradise Island terrain mesh.
 */
export function blendBeachsideRestaurantTerrainY(x: number, z: number, baseY: number): number {
  if (x < 48.0 || x > 108.0 || z < -34.0 || z > 18.0) return baseY;

  let y = baseY;

  // 1. Primary Rocky Coastal Headland supporting the Restaurant & Kitchen (X ~ 76, Z ~ -14)
  const dHead = Math.hypot((x - 76.5) / 18.5, (z - -14.5) / 13.8);
  if (dHead < 1.25) {
    const t = Math.max(0, 1.0 - dHead / 1.25);
    const lift = Math.pow(t, 0.82) * 4.55;
    y = Math.max(y, -1.6 + lift);
  }

  // 2. Northern Lush Garden Backdrop Ridge behind the Kitchen (X ~ 72, Z ~ -26)
  const dGarden = Math.hypot((x - 68.0) / 14.0, (z - -23.0) / 9.5);
  if (dGarden < 1.2) {
    const t = Math.max(0, 1.0 - dGarden / 1.2);
    y = Math.max(y, -1.2 + Math.pow(t, 1.1) * 4.2);
  }

  // 3. Sandy Beach Cove Shelf (X ~ 60.4, Z ~ -0.2) sloping gently into crystal shallows
  const dCove = Math.hypot((x - 60.4) / 6.4, (z - -0.2) / 4.8);
  if (dCove < 1.22) {
    const t = 1.0 - THREE.MathUtils.smoothstep(dCove, 0.55, 1.22);
    const sandH = THREE.MathUtils.lerp(0.62, -0.35, THREE.MathUtils.clamp(dCove / 1.15, 0, 1));
    y = THREE.MathUtils.lerp(y, Math.max(y * 0.25, sandH), t);
  }

  // 4. Keep terrain neatly below the Timber Deck & Pavilion Floor so zero grass pokes through!
  if (x >= 64.0 && x <= 91.8 && z >= -25.8 && z <= -2.2) {
    y = Math.min(y, BR_DECK_Y - 0.35);
  }

  // 5. Grade smoothly underneath the curved stone entrance path
  const pg = sampleNearestBRPath(x, z);
  if (pg.dist < 2.4 && pg.style === 'stone') {
    const blend = 1.0 - THREE.MathUtils.smoothstep(pg.dist, 0.15, 2.4);
    y = THREE.MathUtils.lerp(y, pg.y - 0.16, blend);
  }

  return y;
}

/**
 * Vertex terrain coloring for Beachside Restaurant:
 * fine dry sand -> wet shoreline sand -> weathered granite headland -> lush tropical grass.
 */
export function sampleBeachsideRestaurantTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x < 52.0 || x > 104.0 || z < -32.0 || z > 16.0) return false;

  const cSeabed = new THREE.Color(0x45c4be);
  const cDrySand = new THREE.Color(0xedd9b6);
  const cWetSand = new THREE.Color(0xc7aa7d);
  const cGranite = new THREE.Color(0x8a8278);
  const cGrass = new THREE.Color(0x3a7f2e);
  const cDeepJungle = new THREE.Color(0x255622);

  const dCove = Math.hypot((x - 60.4) / 6.6, (z - -0.2) / 5.0);
  if (y < -0.15) {
    out.copy(cSeabed).lerp(cWetSand, THREE.MathUtils.clamp((y + 1.4) / 1.25, 0, 1));
    return true;
  }
  if (dCove < 1.08 && y < 1.15) {
    if (y < 0.34) {
      out.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.15) / 0.49, 0, 1));
    } else {
      out.copy(cDrySand);
    }
    return true;
  }
  // Steep coastal edge shows granite, top headland shows lush tropical grass
  const dHead = Math.hypot((x - 76.5) / 17.0, (z - -14.5) / 12.5);
  if (dHead > 0.72 && y < 2.6) {
    out.copy(cGranite);
  } else {
    const n = Math.sin(x * 0.25 + z * 0.22) * 0.5 + 0.5;
    out.copy(cGrass).lerp(cDeepJungle, n * 0.48);
  }
  return true;
}

function buildPathRibbonMesh(path: RestaurantPathDef, mats: HarbourMaterialPalette): THREE.Group {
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
    uvs.push(0, arcLen * 0.32);
    uvs.push(hw * 0.6, arcLen * 0.32);

    if (i < n - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }

    const cIn = hw - 0.02;
    const cOut = hw + 0.24;
    curbPositions.push(
      s[i].x - nx * cIn, y + 0.07, s[i].z - nz * cIn,
      s[i].x - nx * cOut, y - 0.55, s[i].z - nz * cOut,
      s[i].x + nx * cIn, y + 0.07, s[i].z + nz * cIn,
      s[i].x + nx * cOut, y - 0.55, s[i].z + nz * cOut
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

  const ribbon = new THREE.Mesh(geo, path.style === 'stairs' ? mats.dockTimber : mats.plazaStone);
  ribbon.receiveShadow = true;
  tagHarbourWalkable(ribbon);
  g.add(ribbon);

  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();
  const curb = new THREE.Mesh(curbGeo, path.style === 'stairs' ? mats.darkTeak : mats.stonePillar);
  curb.receiveShadow = true;
  g.add(curb);

  if (path.style === 'stairs') {
    const treadGeo = new THREE.BoxGeometry(hw * 1.92, 0.14, 0.36);
    for (let i = 1; i < n - 1; i++) {
      const pt = s[i];
      const tread = new THREE.Mesh(treadGeo, mats.warmTimber);
      tread.position.set(pt.x, pt.y + 0.03, pt.z);
      tread.rotation.y = Math.atan2(pt.tx, pt.tz);
      tread.receiveShadow = true;
      g.add(tread);
    }
  }

  return g;
}

function buildOceanPier(mats: HarbourMaterialPalette): THREE.Group {
  const pierGroup = new THREE.Group();
  pierGroup.name = 'BeachsideRestaurant_OceanPier';

  const dx = BR_PIER_END.x - BR_PIER_START.x;
  const dz = BR_PIER_END.y - BR_PIER_START.y;
  const len = Math.hypot(dx, dz);
  const angleY = Math.atan2(dx, dz);

  pierGroup.position.set(BR_PIER_START.x, BR_PIER_Y, BR_PIER_START.y);
  pierGroup.rotation.y = angleY;

  const w = BR_PIER_HALF_W * 2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, len), mats.dockTimber);
  deck.position.set(0, -0.11, len * 0.5);
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  pierGroup.add(deck);

  for (const side of [-1, 1]) {
    const sx = side * (w * 0.5 + 0.04);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, len), mats.darkTeak);
    beam.position.set(sx, -0.15, len * 0.5);
    pierGroup.add(beam);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, len), mats.darkTeak);
    topRail.position.set(sx, 0.90, len * 0.5);
    pierGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, len), mats.warmTimber);
    midRail.position.set(sx, 0.46, len * 0.5);
    pierGroup.add(midRail);
  }

  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const pz = (i / steps) * len;
    for (const side of [-1, 1]) {
      const sx = side * (w * 0.5 + 0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.02, 0.15), mats.darkTeak);
      post.position.set(sx, 0.46, pz);
      post.castShadow = true;
      pierGroup.add(post);

      if (i % 2 === 0 || i === steps) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 3.4, 8), mats.darkTeak);
        pile.position.set(side * (w * 0.44), -1.7, pz);
        pierGroup.add(pile);
      }
      if (i === steps || i === 4) {
        const lantern = createDeckLanternPost(mats, 0.42);
        lantern.position.set(sx, 0.94, pz);
        pierGroup.add(lantern);
      }
    }
  }

  return pierGroup;
}

export interface BeachsideRestaurantBuildResult {
  group: THREE.Group;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  ceilingFans: THREE.Object3D[];
  serveDishAtTable(tableId: string, dishId: RestaurantDishId): boolean;
}

/**
 * Builds the COMPLETE, playable 3D Beachside Restaurant destination seamlessly
 * integrated into the eastern coastal headland of Paradise Island!
 */
export function buildBeachsideRestaurantEnvironment(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number
): BeachsideRestaurantBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_BeachsideRestaurant';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const ceilingFans: THREE.Object3D[] = [];
  const tableAnchors = new Map<string, THREE.Vector3>();
  const servedDishMeshes = new Map<string, THREE.Object3D>();
  const servedDishesGroup = new THREE.Group();
  servedDishesGroup.name = 'BeachsideRestaurant_ServedDishes';
  group.add(servedDishesGroup);

  const ctx: RestaurantStructureContext = {
    mats,
    boxColliders,
    circleColliders,
    interactables,
    ceilingFans,
    tableAnchors,
  };

  // =========================================================================
  // 1. CONNECTED PATHWAYS, FORECOURT PLAZA, WRAP-AROUND TIMBER DECK & PIER
  // =========================================================================
  const pathsGroup = new THREE.Group();
  pathsGroup.name = 'BeachsideRestaurant_PathsAndDeck';

  for (const pathDef of BR_PATHS) {
    pathsGroup.add(buildPathRibbonMesh(pathDef, mats));
  }

  // Entrance stone forecourt plaza (X: 64.0 .. 69.5, Z: -18.2 .. -12.2)
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 6.2), mats.plazaStone);
  forecourt.position.set(66.75, BR_DECK_Y - 0.10, -15.2);
  forecourt.receiveShadow = true;
  tagHarbourWalkable(forecourt);
  pathsGroup.add(forecourt);

  // Wrap-Around Ocean-Facing Timber Dining Deck (X: 64.4 .. 91.2, Z: -14.2 .. -2.6)
  const deckW = 26.8;
  const deckD = 11.6;
  const deckCenterX = 77.8;
  const deckCenterZ = -8.4;
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.26, deckD), mats.dockTimber);
  deckSlab.position.set(deckCenterX, BR_DECK_Y - 0.13, deckCenterZ);
  deckSlab.castShadow = true;
  deckSlab.receiveShadow = true;
  tagHarbourWalkable(deckSlab);
  pathsGroup.add(deckSlab);

  // Heavy Timber Support Pilings anchoring the cliffside deck into the coastal boulders
  const pilingGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8);
  for (let px = 65.2; px <= 90.8; px += 4.2) {
    for (const pz of [-3.0, -7.8, -13.4]) {
      const piling = new THREE.Mesh(pilingGeo, mats.darkTeak);
      piling.position.set(px, BR_DECK_Y - 2.4, pz);
      pathsGroup.add(piling);
    }
  }

  // Wooden Safety Railings along Ocean-Facing South, East & West Deck Edges
  // (leaving wide openings for the SW Cove Stairs at X=66.4 and SE Pier Stairs at X=80.2!)
  const addRailingSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, len), mats.darkTeak);
    topRail.position.set(cx, BR_DECK_Y + 0.94, cz);
    topRail.rotation.y = yaw;
    pathsGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, len), mats.warmTimber);
    midRail.position.set(cx, BR_DECK_Y + 0.50, cz);
    midRail.rotation.y = yaw;
    pathsGroup.add(midRail);

    const posts = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.02, 0.14), mats.darkTeak);
      post.position.set(THREE.MathUtils.lerp(x0, x1, t), BR_DECK_Y + 0.48, THREE.MathUtils.lerp(z0, z1, t));
      post.castShadow = true;
      pathsGroup.add(post);
    }
  };

  // South oceanfront railing (split cleanly around Cove Stairs [64.8..68.0] & Pier Stairs [78.6..81.8])
  addRailingSegment(68.1, -2.7, 78.5, -2.7);
  addRailingSegment(81.9, -2.7, 91.1, -2.7);
  // East oceanfront railing
  addRailingSegment(91.1, -2.7, 91.1, -14.0);
  // West cliffside railing overlooking the Sandy Cove
  addRailingSegment(64.5, -4.6, 64.5, -13.6);

  // Warm Deck Lantern Posts along the oceanfront railing
  const lanternCoords: [number, number][] = [
    [68.2, -2.7], [73.4, -2.7], [78.4, -2.7],
    [82.0, -2.7], [86.8, -2.7], [91.0, -2.7],
    [91.0, -8.4], [91.0, -13.8], [64.6, -8.8],
  ];
  for (const [lx, lz] of lanternCoords) {
    const lantern = createDeckLanternPost(mats, 1.24);
    lantern.position.set(lx, BR_DECK_Y, lz);
    pathsGroup.add(lantern);
  }

  // Southeast Wooden Ocean Pier
  pathsGroup.add(buildOceanPier(mats));
  group.add(pathsGroup);

  // =========================================================================
  // 2. MAIN PAVILION, REAR KITCHEN WING, EAST PAVILION, CABANAS & BAR
  // =========================================================================
  group.add(buildMainRestaurantPavilion(MAIN_X, BR_HALL_Y, MAIN_Z, ctx));
  group.add(buildKitchenServiceWing(KITCHEN_X, BR_HALL_Y, KITCHEN_Z, ctx));
  group.add(buildSideDiningPavilion(EAST_PAV_X, BR_DECK_Y, EAST_PAV_Z, ctx));

  // Two Small Thatched Private Ocean-View Cabanas on West Deck Edge (Reference 2)
  group.add(
    buildPrivateDiningCabana(
      'br_cabana_north',
      'Private Cove-View Cabana (North)',
      66.7,
      BR_DECK_Y,
      -10.6,
      ctx
    )
  );
  group.add(
    buildPrivateDiningCabana(
      'br_cabana_south',
      'Private Cove-View Cabana (South)',
      66.7,
      BR_DECK_Y,
      -6.6,
      ctx
    )
  );

  // Circular Outdoor Bar & Central Planter (Reference 2)
  group.add(buildCircularOutdoorBar(74.5, BR_DECK_Y, -6.8, ctx));

  // Entrance "BEACHSIDE RESTAURANT" Wooden Signboard & Interactive Menu Stand
  group.add(buildRestaurantSignboard(67.2, BR_DECK_Y, -17.4, -0.45, ctx));
  group.add(buildMenuStand(68.2, BR_DECK_Y, -13.0, -Math.PI * 0.5, ctx));

  // =========================================================================
  // 3. OUTDOOR OCEAN-FACING DINING TABLES WITH CREAM BEACH UMBRELLAS
  // =========================================================================
  const outdoorTables: [string, string, number, number][] = [
    ['br_out_t1', 'Oceanfront Umbrella Table (West)', 71.2, -4.4],
    ['br_out_t2', 'Oceanfront Umbrella Table (Center)', 76.2, -4.2],
    ['br_out_t3', 'Oceanfront Umbrella Table (Pier View)', 84.4, -4.4],
    ['br_out_t4', 'East Terrace Umbrella Table', 88.6, -4.6],
  ];
  for (const [tid, tlabel, tx, tz] of outdoorTables) {
    group.add(
      buildDiningTableSet({
        id: tid,
        label: tlabel,
        x: tx,
        y: BR_DECK_Y,
        z: tz,
        variant: '4_seater',
        withUmbrella: true,
        chairStyle: 'woven',
        ctx,
      })
    );
  }

  // Outdoor Planters framing the entrance forecourt
  const deckPlanters: [number, number][] = [
    [65.0, -16.8], [68.4, -17.6], [83.2, -13.6], [83.2, -6.2],
  ];
  deckPlanters.forEach(([px, pz], idx) => {
    const p = createTropicalPlanter(mats, 1.12);
    p.position.set(px, BR_DECK_Y, pz);
    group.add(p);
    circleColliders.push({ id: `col_br_dp_${idx}`, x: px, z: pz, radius: 0.45 });
  });

  // =========================================================================
  // 4. SANDY BEACH COVE SUN LOUNGERS & UMBRELLAS (REFERENCE 2 & 5)
  // =========================================================================
  const coveProps = new THREE.Group();
  coveProps.name = 'BeachsideRestaurant_CoveLoungers';

  const addCoveLounger = (id: string, label: string, x: number, z: number, rotY: number) => {
    const y = sampleBeachsideRestaurantWalkableY(x, z) ?? 0.52;
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    lg.rotation.y = rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 2.35, 8), mats.darkTeak);
    pole.position.set(-0.85, 1.18, -0.15);
    lg.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.48, 10), mats.creamFabric);
    canopy.position.set(-0.85, 2.30, -0.15);
    canopy.castShadow = true;
    lg.add(canopy);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.65), mats.warmTimber);
    frame.position.set(0, 0.30, 0);
    frame.castShadow = true;
    lg.add(frame);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.08, 1.56), mats.creamFabric);
    cushion.position.set(0, 0.39, 0);
    lg.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.52, 0.10), mats.creamFabric);
    back.position.set(0, 0.62, -0.68);
    back.rotation.x = -0.35;
    lg.add(back);

    tagHarbourInteractable(lg, id);
    coveProps.add(lg);
    circleColliders.push({ id: `col_${id}`, x, z, radius: 0.95 });

    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    const exitWorld = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.25);
    interactables.push({
      id,
      kind: 'sit',
      label,
      actionVerb: 'Relax on Cove Sun Lounger',
      position: exitWorld.clone(),
      radius: 2.1,
      seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.08),
      seatRotationY: rotY,
      exitPosition: exitWorld,
    });
  };

  addCoveLounger('br_cove_lounger_1', 'Sandy Cove Sun Lounger (West)', 58.2, 0.4, 0.32);
  addCoveLounger('br_cove_lounger_2', 'Sandy Cove Sun Lounger (Center)', 60.8, 1.0, 0.18);
  addCoveLounger('br_cove_lounger_3', 'Sandy Cove Sun Lounger (East)', 63.4, 0.2, -0.12);
  group.add(coveProps);

  // =========================================================================
  // 5. COASTAL GRANITE BOULDERS & NATURAL HEADLAND FORMATIONS (REFERENCE 4)
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'BeachsideRestaurant_CoastalBoulders';

  const mossCapGeo = new THREE.IcosahedronGeometry(0.85, 2);
  const boulderSites: [number, number, number, number][] = [
    // Dramatic granite cliffs supporting the ocean-facing deck (seated cleanly under the timber deck!)
    [66.2, -0.35, -2.0, 2.7],
    [70.4, -0.25, -1.2, 3.0],
    [74.8, -0.30, -0.8, 3.1],
    [78.6, -0.35, -1.0, 2.9],
    [85.2, -0.30, -1.4, 3.0],
    [89.6, -0.25, -2.2, 3.1],
    [93.2, -0.30, -5.8, 3.0],
    [93.6, -0.25, -10.8, 3.1],
    [92.0, -0.20, -16.2, 2.9],
    // Emergent turquoise-cove sea boulders
    [72.5, -0.45, 3.8, 1.9],
    [77.2, -0.45, 4.6, 2.1],
    [88.5, -0.50, 2.6, 1.8],
    [96.8, -0.45, -2.4, 2.0],
    [66.0, -0.30, 2.4, 1.7],
  ];
  boulderSites.forEach(([rx, ry, rz, sc], idx) => {
    const cluster = createSculptedCliffCluster(sc * 1.18, sc * 0.92, 700 + idx * 7, mats.cliffMat, true);
    cluster.position.set(rx, ry, rz);
    rocksGroup.add(cluster);

    const cap = new THREE.Mesh(mossCapGeo, mats.mossRockMat);
    cap.scale.set(sc * 0.52, sc * 0.16, sc * 0.48);
    cap.position.set(rx + 0.1, ry + sc * 0.42, rz - 0.08);
    rocksGroup.add(cap);
  });
  group.add(rocksGroup);

  // =========================================================================
  // 6. TROPICAL PALMS, BROADLEAF TREES & FLOWERING HIBISCUS/BOUGAINVILLEA
  // =========================================================================
  const vegGroup = new THREE.Group();
  vegGroup.name = 'BeachsideRestaurant_Vegetation';

  // Curved palm trunk & fronds matching Harbour's lush PBR style
  const frondGeo = new THREE.PlaneGeometry(2.05, 4.1, 4, 7);
  frondGeo.translate(0, 2.05, 0);
  const fPos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const t = fy / 4.1;
    fPos.setXYZ(i, fx, fy * 0.92, Math.pow(t, 1.85) * 1.55 + Math.abs(fx) * 0.15);
  }
  frondGeo.computeVertexNormals();

  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 2.0, 0),
    new THREE.Vector3(0.55, 4.1, 0),
    new THREE.Vector3(0.84, 5.8, 0),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.20, 8, false);

  const palmSites: [number, number, number][] = [
    [61.5, -18.8, 1.08],
    [65.5, -21.2, 1.14],
    [70.2, -26.8, 1.18],
    [77.8, -27.2, 1.22],
    [84.5, -24.0, 1.16],
    [87.6, -18.6, 1.10],
    [91.8, -15.4, 1.04],
    [57.2, -14.8, 1.06],
    [55.6, -9.8, 1.02],
    [62.4, -7.8, 0.98],
  ];

  palmSites.forEach(([px, pz, sc], idx) => {
    const py = Math.max(0.8, sampleTerrainY(px, pz) - 0.15);
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    palm.rotation.y = idx * 1.9;
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(trunkGeo, mats.palmBarkMat);
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.copy(trunkPts[3]);
    for (let f = 0; f < 10; f++) {
      const fa = (f / 10) * Math.PI * 2 + (idx % 3) * 0.2;
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = fa;
      frond.rotation.x = f >= 6 ? 0.52 : 0.94;
      frond.scale.setScalar(f >= 6 ? 0.82 : 1.02);
      crown.add(frond);
    }
    palm.add(crown);
    vegGroup.add(palm);
  });

  // Flowering Hibiscus & Bougainvillea Shrubs lining the Curved Stone Entrance Path (Reference 5!)
  const shrubGeo = new THREE.IcosahedronGeometry(0.68, 2);
  const flowerCardGeo = new THREE.PlaneGeometry(0.88, 0.88);
  const shrubSites: [number, number, number][] = [
    [56.2, -10.8, 1.45],
    [59.4, -15.6, 1.55],
    [63.0, -18.6, 1.50],
    [60.8, -9.6, 1.35],
    [64.2, -11.4, 1.25],
    [68.4, -22.2, 1.65],
    [83.8, -20.5, 1.60],
    [86.5, -16.8, 1.45],
    [55.2, -5.2, 1.30],
  ];
  shrubSites.forEach(([bx, bz, r], i) => {
    const by = Math.max(0.65, sampleTerrainY(bx, bz));
    const mound = new THREE.Mesh(
      shrubGeo,
      i % 2 === 0 ? mats.tropicalBushMat : mats.tropicalBushLimeMat
    );
    mound.scale.set(r * 1.15, r * 0.68, r * 1.05);
    mound.position.set(bx, by + r * 0.34, bz);
    vegGroup.add(mound);

    const fMat = mats.flowerCardMats[i % mats.flowerCardMats.length];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i * 0.5;
      const fl = new THREE.Mesh(flowerCardGeo, fMat);
      fl.scale.setScalar(r * 0.52);
      fl.position.set(bx + Math.cos(a) * r * 0.45, by + r * 0.70, bz + Math.sin(a) * r * 0.45);
      fl.rotation.y = a;
      vegGroup.add(fl);
    }
  });
  group.add(vegGroup);

  // =========================================================================
  // 7. INTERACTIVE SERVED DISH SPAWNER
  // =========================================================================
  const serveDishAtTable = (tableId: string, dishId: RestaurantDishId): boolean => {
    const anchor = tableAnchors.get(tableId);
    if (!anchor) return false;
    const prev = servedDishMeshes.get(tableId);
    if (prev) {
      servedDishesGroup.remove(prev);
    }
    const dishMesh = createServedDishMesh(dishId, mats);
    dishMesh.position.copy(anchor);
    servedDishesGroup.add(dishMesh);
    servedDishMeshes.set(tableId, dishMesh);
    return true;
  };

  return {
    group,
    boxColliders,
    circleColliders,
    interactables,
    ceilingFans,
    serveDishAtTable,
  };
}
