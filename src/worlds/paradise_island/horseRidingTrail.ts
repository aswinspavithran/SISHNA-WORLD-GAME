import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import { tagHarbourWalkable, type HarbourMaterialPalette } from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';
import { buildForestBridge, buildTrailDirectionSignpost, type ForestBridgeSpec } from './tropicalForestStructures';
import {
  createInteractiveHorse,
  type HorseSpec,
  type InteractiveHorseHandle,
} from './horseModels';
import {
  buildGroomingAndTackArea,
  buildHayFeeder,
  buildHorseTrailBench,
  buildHorseTrailEntranceArch,
  buildHorseTrailInfoBoard,
  buildMountingPlatform,
  buildOpenHorseShelter,
  buildPaddockFenceLine,
  buildStoneWaterTrough,
  buildTropicalHorseStable,
} from './horseRidingStructures';

/**
 * HORSE RIDING TRAIL — Geographical Anchor & Elevation Constants
 * Positioned on the Eastern Headland of Paradise Island (X in [+82 .. +170], Z in [-126 .. -48]),
 * directly East/Southeast of Tropical Forest's Southeast Sunlit Clearing (81.5, 4.20, -98.0),
 * matching Reference 1 (Master Aerial Map) and Reference 2 (Close-Up Aerial Map).
 */
export const HRT_BASE_Y = 4.35;

/** Default player spawn when entering Horse Riding Trail from Paradise Island World Map. */
export const HORSE_RIDING_TRAIL_SPAWN = {
  x: 98.4,
  z: -91.8,
  rotY: Math.PI * 0.58, // Facing East-Southeast directly into the Central Paddock, Stables & Horses!
};

interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

interface RidingTrailDef {
  id: string;
  halfWidth: number;
  points: [number, number, number][];
  samples: SplineSample[];
}

function buildTrailSamples(points: [number, number, number][], steps = 34): SplineSample[] {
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

function defineRidingTrail(
  id: string,
  halfWidth: number,
  points: [number, number, number][],
  steps = 36
): RidingTrailDef {
  return {
    id,
    halfWidth,
    points,
    samples: buildTrailSamples(points, steps),
  };
}

/**
 * Wooden Trail Bridge over the small South-West Horse Trail Forest Stream (Reference 3 & 5).
 */
export const HRT_STREAM_BRIDGE: ForestBridgeSpec = {
  name: 'HorseRidingTrailStreamBridge',
  startX: 112.4,
  startZ: -69.2,
  endX: 103.6,
  endZ: -74.8,
  startY: 4.25,
  endY: 4.18,
  archH: 0.56,
  halfW: 2.05,
  segments: 14,
  pilingBottomY: 1.4,
  pilingIndices: [4, 10],
  railingStyle: 'timber',
};

/**
 * Complete continuous packed-earth horse-riding trail network:
 * Seamlessly connects Tropical Forest SE Clearing (81.5, 4.20, -98.0) -> Entrance Arch ->
 * Central Paddock & Stable Apron -> North Coastal Ridge -> Eastern Clifftop Overlook ->
 * South Scenic Return -> Wooden Stream Bridge -> Entrance Junction!
 */
export const HORSE_RIDING_TRAILS: RidingTrailDef[] = [
  // 1. Tropical Forest SE Clearing -> Horse Riding Trail Entrance Arch -> Main Riding Junction
  defineRidingTrail(
    'hrt_forest_connector',
    2.25,
    [
      [81.5, 4.20, -98.0],
      [87.6, 4.18, -96.0],
      [93.2, 4.15, -94.0],
      [96.8, 4.15, -92.5],
      [103.5, 4.26, -90.0],
      [109.5, 4.36, -88.2],
    ],
    34
  ),
  // 2. North Coastal Ridge Riding Loop (Junction -> North Meadow -> NE Headland -> East Overlook)
  defineRidingTrail(
    'hrt_north_coastal_loop',
    2.35,
    [
      [103.5, 4.26, -90.0],
      [106.5, 4.48, -100.5],
      [114.5, 4.82, -109.2],
      [127.0, 5.10, -112.5],
      [140.5, 5.02, -109.0],
      [150.5, 4.82, -100.2],
      [154.5, 4.72, -88.0],
    ],
    46
  ),
  // 3. East Clifftop & South Scenic Return Loop (East Overlook -> South Ridge -> Stream Bridge East)
  defineRidingTrail(
    'hrt_south_coastal_loop',
    2.35,
    [
      [154.5, 4.72, -88.0],
      [152.0, 4.62, -74.5],
      [143.5, 4.48, -64.8],
      [130.0, 4.36, -61.8],
      [118.5, 4.30, -65.4],
      [112.4, 4.25, -69.2],
    ],
    44
  ),
  // 4. West Stream Bridge Return -> Entrance Junction
  defineRidingTrail(
    'hrt_west_return_trail',
    2.25,
    [
      [103.6, 4.18, -74.8],
      [100.2, 4.18, -81.8],
      [103.5, 4.26, -90.0],
    ],
    22
  ),
  // 5. East Paddock Meadow Connector (Central Paddock East Gate -> East Clifftop Overlook)
  defineRidingTrail(
    'hrt_east_paddock_link',
    2.2,
    [
      [137.0, 4.44, -86.5],
      [146.0, 4.58, -87.2],
      [154.5, 4.72, -88.0],
    ],
    18
  ),
  // 6. South Paddock Meadow Connector (Central Paddock South Gate -> South Scenic Trail)
  defineRidingTrail(
    'hrt_south_paddock_link',
    2.2,
    [
      [124.0, 4.38, -74.0],
      [126.8, 4.36, -67.8],
      [130.0, 4.36, -61.8],
    ],
    18
  ),
];

function sampleHorseBridgeY(x: number, z: number): number | null {
  const s = HRT_STREAM_BRIDGE;
  const dx = s.endX - s.startX;
  const dz = s.endZ - s.startZ;
  const lenSq = dx * dx + dz * dz;
  const t = ((x - s.startX) * dx + (z - s.startZ) * dz) / lenSq;
  if (t < -0.04 || t > 1.04) return null;
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const px = s.startX + dx * tc;
  const pz = s.startZ + dz * tc;
  if (Math.hypot(x - px, z - pz) > s.halfW - 0.14) return null;
  return THREE.MathUtils.lerp(s.startY, s.endY, tc) + Math.sin(tc * Math.PI) * s.archH;
}

export function isOnHorseTrailBridge(x: number, z: number): boolean {
  return sampleHorseBridgeY(x, z) !== null;
}

function sampleNearestRidingTrailGrade(
  x: number,
  z: number
): { dist: number; y: number; onTrail: boolean } {
  let bestD = Infinity;
  let bestY = HRT_BASE_Y;
  let onTrail = false;

  for (let p = 0; p < HORSE_RIDING_TRAILS.length; p++) {
    const trail = HORSE_RIDING_TRAILS[p];
    const samples = trail.samples;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lenSq = dx * dx + dz * dz || 1e-6;
      const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lenSq, 0, 1);
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const d = Math.hypot(x - px, z - pz) - trail.halfWidth;
      if (d < bestD) {
        bestD = d;
        bestY = THREE.MathUtils.lerp(a.y, b.y, t);
        if (d <= 0) onTrail = true;
      }
    }
  }
  return { dist: bestD, y: bestY, onTrail };
}

/**
 * Evaluates whether (x, z) is inside the open walkable/rideable Central Paddock & Grassland Meadow.
 */
function sampleCentralMeadowY(x: number, z: number): number | null {
  // Elliptical central paddock & sunlit riding meadow
  const dx = (x - 124.5) / 21.5;
  const dz = (z + 86.5) / 16.5;
  if (dx * dx + dz * dz <= 1.0) {
    // Gentle natural meadow grade matching stable (north) & paddock (center)
    const northSlope = THREE.MathUtils.clamp((-z - 72.0) / 30.0, 0, 1);
    return 4.32 + northSlope * 0.22 + Math.sin(x * 0.12) * 0.04;
  }
  return null;
}

/**
 * Unified walkable & rideable elevation query across ALL of Horse Riding Trail:
 * Forest Connector, Entrance Arch, Central Grassland Paddock, Stable Apron,
 * North/East/South Coastal Riding Loops, and Wooden Stream Bridge!
 */
export function sampleHorseRidingTrailWalkableY(x: number, z: number): number | null {
  if (x < 79.0 || x > 162.0 || z < -120.0 || z > -55.0) return null;

  const br = sampleHorseBridgeY(x, z);
  if (br !== null) return br;

  const tg = sampleNearestRidingTrailGrade(x, z);
  if (tg.onTrail) return tg.y;

  const meadowY = sampleCentralMeadowY(x, z);
  if (meadowY !== null) return meadowY;

  return null;
}

export function getHorseRidingTrailZoneName(x: number, z: number): string | null {
  if (x < 88.5 || x > 168.0 || z < -126.0 || z > -52.0) return null;

  if (sampleHorseBridgeY(x, z) !== null) {
    return 'Horse Riding Trail · Forest Stream Bridge';
  }
  if (Math.hypot(x - 96.8, z + 92.5) <= 5.5) {
    return 'Horse Riding Trail · Entrance Arch';
  }
  if (Math.hypot(x - 123.0, z + 97.5) <= 8.5) {
    return 'Horse Riding Trail · Tropical Horse Stables';
  }
  if (Math.hypot(x - 134.5, z + 94.5) <= 5.5) {
    return 'Horse Riding Trail · Grooming & Tack Area';
  }
  if (x >= 106 && x <= 141 && z >= -98 && z <= -74) {
    return 'Horse Riding Trail · Central Riding Paddock';
  }
  if (x > 147) {
    return 'Horse Riding Trail · Eastern Clifftop Overlook';
  }
  if (z < -104) {
    return 'Horse Riding Trail · North Coastal Ridge';
  }
  return 'Horse Riding Trail · Scenic Island Loop';
}

/**
 * Seamless terrain height contribution for the Eastern Headland (Horse Riding Trail):
 * Gently rolling sunlit green riding plateau (X in [88..166], Z in [-124..-52])
 * surrounded by dramatic coastal cliffs tapering down into the turquoise ocean!
 */
export function blendHorseRidingTrailTerrainY(x: number, z: number, baseY: number): number {
  if (x < 80.0 || z > -42.0 || z < -138.0) return baseY;

  // Smooth mask blending cleanly out of Tropical Forest on the West (X ~ 84..96)
  const maskX =
    THREE.MathUtils.smoothstep(x, 82.0, 95.0) *
    (1.0 - THREE.MathUtils.smoothstep(x, 160.0, 178.0));
  const maskZ =
    THREE.MathUtils.smoothstep(-z, 46.0, 60.0) *
    (1.0 - THREE.MathUtils.smoothstep(-z, 114.0, 132.0));
  const mask = maskX * maskZ;

  // Sculpted eastern headland plateau (~4.35..5.2m) with rolling hills and coastal drop-off
  const headlandDist = Math.hypot((x - 128.0) / 35.0, (z + 86.0) / 31.0);
  let hrtY: number;
  if (headlandDist < 0.85) {
    const northLift = THREE.MathUtils.clamp((-z - 70.0) / 42.0, 0, 1) * 0.75;
    hrtY = 4.35 + northLift + Math.sin(x * 0.14 + z * 0.12) * 0.28 + Math.cos(x * 0.22 - z * 0.18) * 0.16;
  } else {
    const tCoast = THREE.MathUtils.smoothstep(headlandDist, 0.85, 1.38);
    hrtY = THREE.MathUtils.lerp(4.6, -1.35, tCoast);
  }

  // Carve shallow Forest Stream channel beneath the Wooden Trail Bridge (X ~ 108, Z ~ -72)
  const streamLineDist = Math.abs((x - 108.0) * 0.56 + (z + 72.0) * 0.83);
  const streamAlong = Math.hypot(x - 108.0, z + 72.0);
  if (streamLineDist < 4.8 && streamAlong < 13.5) {
    const carve =
      (1.0 - THREE.MathUtils.smoothstep(streamLineDist, 1.4, 4.8)) *
      (1.0 - THREE.MathUtils.smoothstep(streamAlong, 8.5, 13.5));
    hrtY = THREE.MathUtils.lerp(hrtY, 1.95, carve);
  }

  let outY = mask > 0.001 ? THREE.MathUtils.lerp(baseY, hrtY, mask) : baseY;

  // Grade cleanly underneath the Central Paddock Meadow
  const meadowY = sampleCentralMeadowY(x, z);
  if (meadowY !== null) {
    outY = THREE.MathUtils.lerp(outY, meadowY - 0.04, 0.88);
  }

  // Grade cleanly underneath all packed-earth riding trails
  const tg = sampleNearestRidingTrailGrade(x, z);
  if (tg.dist < 2.8) {
    const pBlend = 1.0 - THREE.MathUtils.smoothstep(tg.dist, 0.15, 2.8);
    outY = THREE.MathUtils.lerp(outY, tg.y - 0.10, pBlend);
  }

  return outY;
}

/**
 * Rich sunlit vertex coloring for Horse Riding Trail (Reference 2 & 4):
 * Lush open sunlit meadow grass, warm packed-earth trails, worn earth around stable & paddock,
 * wet rocky stream bed, coastal white sand coves & weathered cliff granite!
 */
export function sampleHorseRidingTrailTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  if (x < 86.0 || x > 180.0 || z > -44.0 || z < -134.0) return false;

  const cMeadowGreen = new THREE.Color(0x639836);
  const cSunlitGrass = new THREE.Color(0x84ad42);
  const cForestEdge = new THREE.Color(0x3a6e28);
  const cPackedEarth = new THREE.Color(0x9e7748);
  const cWornSoil = new THREE.Color(0x7c5a34);
  const cStreamWater = new THREE.Color(0x42aeb0);
  const cCoastSand = new THREE.Color(0xead6b3);
  const cGranite = new THREE.Color(0x888178);

  const n1 = Math.sin(x * 0.21 + z * 0.19) * 0.5 + 0.5;
  const n2 = Math.cos(x * 0.37 - z * 0.29) * 0.5 + 0.5;

  if (y < 0.05) {
    out.copy(cStreamWater).lerp(cCoastSand, THREE.MathUtils.clamp((y + 0.9) / 0.95, 0, 1));
    return true;
  }
  if (y < 1.35) {
    out.copy(cCoastSand).lerp(cGranite, 0.35 + n1 * 0.25);
    return true;
  }
  if (y < 3.1 && Math.hypot(x - 108.0, z + 72.0) < 12.0) {
    out.copy(cStreamWater).lerp(cGranite, 0.32);
    return true;
  }

  // Packed-earth riding trails & worn paddock apron
  const tg = sampleNearestRidingTrailGrade(x, z);
  if (tg.dist < 2.4) {
    const soilT = 1.0 - THREE.MathUtils.smoothstep(tg.dist, 0.1, 2.4);
    out.copy(cMeadowGreen).lerp(cPackedEarth, soilT * 0.85).lerp(cWornSoil, n2 * 0.22 * soilT);
    return true;
  }

  // Worn earth in front of stable & mounting platform
  const dStable = Math.hypot((x - 123.0) / 11.0, (z + 94.5) / 5.5);
  if (dStable < 1.0) {
    out.copy(cPackedEarth).lerp(cWornSoil, n1 * 0.35);
    return true;
  }

  // Open sunlit riding grasslands with natural golden-green variation
  out.copy(cMeadowGreen).lerp(cSunlitGrass, n1 * 0.55);
  if (n2 > 0.68) {
    out.lerp(cForestEdge, 0.35);
  }
  return true;
}

/**
 * Builds a textured packed-earth riding trail ribbon mesh with natural sloped soil edges.
 */
function buildRidingTrailMesh(trail: RidingTrailDef, mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const s = trail.samples;
  const n = s.length;
  const hw = trail.halfWidth;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let arcLen = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) arcLen += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
    const nx = -s[i].tz;
    const nz = s[i].tx;
    const y = s[i].y + 0.045;

    positions.push(s[i].x - nx * hw, y, s[i].z - nz * hw);
    positions.push(s[i].x + nx * hw, y, s[i].z + nz * hw);
    uvs.push(0, arcLen * 0.26);
    uvs.push(hw * 0.45, arcLen * 0.26);

    if (i < n - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const ribbon = new THREE.Mesh(geo, mats.forestSoilPath);
  ribbon.receiveShadow = true;
  tagHarbourWalkable(ribbon);
  g.add(ribbon);
  return g;
}

export interface HorseRidingTrailBuildResult {
  group: THREE.Group;
  horses: InteractiveHorseHandle[];
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Builds the COMPLETE, playable HORSE RIDING TRAIL destination on Paradise Island's
 * Eastern Headland, seamlessly connected to Tropical Forest!
 */
export function buildHorseRidingTrailEnvironment(
  mats: HarbourMaterialPalette,
  valleyWaterMat: THREE.ShaderMaterial,
  sampleTerrainY: (x: number, z: number) => number
): HorseRidingTrailBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_HorseRidingTrail';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];

  // =========================================================================
  // 1. PACKED-EARTH RIDING TRAIL NETWORK & WOODEN STREAM BRIDGE
  // =========================================================================
  const trailsGroup = new THREE.Group();
  trailsGroup.name = 'HorseRidingTrails';
  for (const trail of HORSE_RIDING_TRAILS) {
    trailsGroup.add(buildRidingTrailMesh(trail, mats));
  }
  group.add(trailsGroup);

  // Wooden Trail Bridge over the small South-West forest stream
  group.add(buildForestBridge(HRT_STREAM_BRIDGE, mats));

  // Small crystal stream surface flowing beneath the bridge (Reference 4)
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(101.0, 2.55, -66.0),
    new THREE.Vector3(106.5, 2.38, -71.0),
    new THREE.Vector3(111.0, 2.15, -75.5),
    new THREE.Vector3(115.0, 1.85, -80.0),
  ]);
  const streamGeo = new THREE.TubeGeometry(streamCurve, 20, 1.65, 8, false);
  streamGeo.scale(1, 0.14, 1);
  const streamMesh = new THREE.Mesh(streamGeo, valleyWaterMat);
  streamMesh.position.y = 2.25;
  group.add(streamMesh);

  // =========================================================================
  // 2. ALL MAPPED FACILITIES & STRUCTURES (Reference 3 Architecture Collage)
  // =========================================================================
  const structGroup = new THREE.Group();
  structGroup.name = 'HorseRidingFacilities';

  // 2A. "HORSE RIDING TRAIL" Stone & Timber Entrance Arch
  structGroup.add(
    buildHorseTrailEntranceArch(96.8, 4.15, -92.5, Math.atan2(6.5, -2.5), mats, circleColliders)
  );

  // 2B. Open-Air Tropical Thatched Stable Building (4 individual stalls)
  structGroup.add(
    buildTropicalHorseStable(123.0, 4.50, -98.8, 0.0, mats, boxColliders)
  );

  // 2C. Open Horse Shelter in West Paddock
  structGroup.add(
    buildOpenHorseShelter(111.5, 4.44, -94.2, 0.48, mats, circleColliders)
  );

  // 2D. Grooming & Tack Area in East Paddock
  structGroup.add(
    buildGroomingAndTackArea(135.2, 4.48, -94.8, -0.52, mats, boxColliders)
  );

  // 2E. Mounting / Dismounting Platform near Stable & West Paddock
  structGroup.add(
    buildMountingPlatform(118.4, 4.42, -92.4, 0.12, mats, circleColliders)
  );

  // 2F. Covered Hay Feeder & Stone Water Trough
  structGroup.add(buildHayFeeder(113.8, 4.38, -81.8, 0.35, mats, circleColliders));
  structGroup.add(buildStoneWaterTrough(130.6, 4.42, -83.2, -0.45, mats, circleColliders));

  // 2G. Split-Rail Paddock Fences (with wide open riding gates on West, East & South!)
  const fenceY = (fx: number, fz: number) => sampleHorseRidingTrailWalkableY(fx, fz) ?? sampleTerrainY(fx, fz);
  structGroup.add(
    buildPaddockFenceLine(
      [
        [107.2, -91.5],
        [107.2, -99.5],
        [115.5, -101.2],
      ],
      fenceY,
      mats,
      boxColliders,
      'hrt_fence_nw'
    )
  );
  structGroup.add(
    buildPaddockFenceLine(
      [
        [107.2, -83.5],
        [107.8, -75.2],
        [119.5, -73.8],
      ],
      fenceY,
      mats,
      boxColliders,
      'hrt_fence_sw'
    )
  );
  structGroup.add(
    buildPaddockFenceLine(
      [
        [128.5, -73.8],
        [139.2, -76.5],
        [139.8, -82.8],
      ],
      fenceY,
      mats,
      boxColliders,
      'hrt_fence_se'
    )
  );
  structGroup.add(
    buildPaddockFenceLine(
      [
        [139.8, -90.2],
        [139.2, -97.8],
        [131.0, -101.0],
      ],
      fenceY,
      mats,
      boxColliders,
      'hrt_fence_ne'
    )
  );

  // Scenic outer coastal safety fence along East Clifftop Overlook (visual + boundary guide)
  structGroup.add(
    buildPaddockFenceLine(
      [
        [157.8, -96.0],
        [158.6, -86.0],
        [156.2, -74.0],
      ],
      (fx, fz) => sampleTerrainY(fx, fz),
      mats,
      boxColliders,
      'hrt_fence_cliff',
      false
    )
  );

  // 2H. Interactive Trail Information Board, Directional Signposts & Sittable Benches
  structGroup.add(
    buildHorseTrailInfoBoard(
      'hrt_info_board_main',
      102.6,
      4.26,
      -93.8,
      -0.38,
      mats,
      circleColliders,
      interactables
    )
  );

  structGroup.add(
    buildTrailDirectionSignpost(
      'hrt_sign_junction',
      'Riding Trail Junction Sign',
      105.6,
      4.28,
      -85.5,
      0.55,
      ['← TROPICAL FOREST', 'STABLES & PADDOCK →', 'COASTAL LOOP ↑'],
      mats,
      circleColliders,
      interactables
    )
  );

  structGroup.add(
    buildHorseTrailBench(
      'hrt_bench_overlook',
      'Clifftop Ocean View Bench',
      152.2,
      4.68,
      -84.5,
      -1.45,
      mats,
      circleColliders,
      interactables
    )
  );

  structGroup.add(
    buildHorseTrailBench(
      'hrt_bench_paddock',
      'Paddock Shade Bench',
      115.6,
      4.40,
      -76.2,
      -0.12,
      mats,
      circleColliders,
      interactables
    )
  );

  group.add(structGroup);

  // =========================================================================
  // 3. SIX REALISTIC INTERACTIVE 3D HORSES (Reference 4 Coats & Poses)
  // =========================================================================
  const horseSpecs: HorseSpec[] = [
    {
      id: 'horse_amber',
      name: 'Amber',
      coatId: 'chestnut',
      coatLabel: 'Chestnut Thoroughbred',
      homeX: 115.8,
      homeZ: -89.6,
      homeRotY: -0.65,
      wanderCenterX: 117.0,
      wanderCenterZ: -88.5,
      wanderRadius: 5.5,
      canWander: true,
      saddled: true,
      phaseOffset: 0.3,
    },
    {
      id: 'horse_midnight',
      name: 'Midnight',
      coatId: 'black',
      coatLabel: 'Black Friesian',
      homeX: 123.5,
      homeZ: -88.2,
      homeRotY: 0.42,
      wanderCenterX: 123.5,
      wanderCenterZ: -86.5,
      wanderRadius: 6.5,
      canWander: true,
      saddled: true,
      phaseOffset: 1.4,
    },
    {
      id: 'horse_cloud',
      name: 'Cloud',
      coatId: 'white_grey',
      coatLabel: 'Dappled White-Grey',
      homeX: 128.4,
      homeZ: -84.6,
      homeRotY: -1.15,
      wanderCenterX: 128.0,
      wanderCenterZ: -85.0,
      wanderRadius: 5.5,
      canWander: true,
      saddled: true,
      phaseOffset: 2.5,
    },
    {
      id: 'horse_mahogany',
      name: 'Mahogany',
      coatId: 'dark_bay',
      coatLabel: 'Dark Bay Warmblood',
      homeX: 116.8,
      homeZ: -82.4,
      homeRotY: 0.95,
      wanderCenterX: 118.5,
      wanderCenterZ: -82.0,
      wanderRadius: 5.0,
      canWander: true,
      saddled: true,
      phaseOffset: 3.6,
    },
    {
      id: 'horse_sahara',
      name: 'Sahara',
      coatId: 'buckskin',
      coatLabel: 'Golden Buckskin',
      homeX: 132.2,
      homeZ: -90.4,
      homeRotY: -2.25,
      wanderCenterX: 131.5,
      wanderCenterZ: -89.0,
      wanderRadius: 5.2,
      canWander: true,
      saddled: true,
      phaseOffset: 4.7,
    },
    {
      id: 'horse_patches',
      name: 'Patches',
      coatId: 'pinto',
      coatLabel: 'Chestnut Pinto',
      homeX: 124.2,
      homeZ: -78.8,
      homeRotY: 1.85,
      wanderCenterX: 124.0,
      wanderCenterZ: -79.5,
      wanderRadius: 5.5,
      canWander: true,
      saddled: true,
      phaseOffset: 5.8,
    },
  ];

  const horsesGroup = new THREE.Group();
  horsesGroup.name = 'ParadiseIsland_InteractiveHorses';
  const horses: InteractiveHorseHandle[] = [];

  for (const spec of horseSpecs) {
    const horse = createInteractiveHorse(spec);
    const hy = sampleHorseRidingTrailWalkableY(spec.homeX, spec.homeZ) ?? HRT_BASE_Y;
    horse.position.y = hy;
    horse.homePos.y = hy;
    horse.group.position.y = hy;
    horsesGroup.add(horse.group);
    horses.push(horse);

    interactables.push({
      id: spec.id,
      kind: 'horse',
      label: `${spec.name} (${spec.coatLabel})`,
      actionVerb: `Interact with ${spec.name}`,
      position: horse.position, // live reference so proximity & tap-to-approach track moving horses!
      radius: 3.1,
      horseId: spec.id,
    });
  }
  group.add(horsesGroup);

  // =========================================================================
  // 4. TROPICAL PALMS, SHADE TREES, COASTAL CLIFFS & INSTANCED MEADOW GRASS
  // =========================================================================
  const natureGroup = new THREE.Group();
  natureGroup.name = 'HorseRidingTrailNature';

  // Coastal granite cliffs framing the eastern headland (Reference 2)
  const cliffCoords: [number, number, number, number][] = [
    [161.0, 1.5, -104.0, 4.6],
    [164.5, 1.2, -92.0, 5.2],
    [163.0, 1.2, -78.0, 4.8],
    [156.5, 1.4, -65.0, 4.5],
    [144.0, 1.2, -56.0, 4.2],
    [129.0, 1.1, -54.0, 3.8],
    [116.0, 1.3, -58.0, 3.6],
    [149.0, 1.8, -115.0, 4.4],
    [134.0, 2.2, -120.0, 4.2],
    [118.0, 2.0, -118.0, 3.9],
  ];
  cliffCoords.forEach(([cx, cy, cz, sc], idx) => {
    const cliff = createSculptedCliffCluster(sc * 1.15, sc * 1.45, 720 + idx * 13, mats.cliffMat, true);
    cliff.position.set(cx, cy, cz);
    natureGroup.add(cliff);
  });

  // Tropical Coconut Palms & Shade Trees framing trails & clearings (never blocking trails!)
  const palmSpots: [number, number, number][] = [
    [93.2, -88.2, 1.05],
    [99.5, -97.5, 1.12],
    [104.5, -108.5, 1.0],
    [116.0, -116.8, 1.15],
    [131.5, -117.5, 1.08],
    [145.5, -113.0, 1.12],
    [156.8, -104.0, 1.0],
    [159.2, -81.5, 1.05],
    [149.5, -67.5, 1.1],
    [136.5, -58.5, 1.04],
    [122.0, -59.0, 1.12],
    [108.5, -64.0, 1.02],
    [96.8, -76.5, 1.1],
    [109.5, -101.8, 0.96],
    [136.8, -102.5, 1.05],
    [144.8, -94.5, 0.98],
    [143.5, -76.5, 1.04],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 7.6, 7);
  const frondGeo = new THREE.ConeGeometry(1.15, 3.6, 5);
  frondGeo.scale(1, 0.16, 1);

  palmSpots.forEach(([px, pz, sc], idx) => {
    const py = sampleTerrainY(px, pz);
    const palm = new THREE.Group();
    palm.position.set(px, py - 0.15, pz);
    palm.rotation.y = idx * 1.37;
    palm.scale.setScalar(sc);

    const trunk = new THREE.Mesh(trunkGeo, mats.palmBarkMat);
    trunk.position.y = 3.8;
    trunk.rotation.z = 0.08 * (idx % 2 === 0 ? 1 : -1);
    trunk.castShadow = true;
    palm.add(trunk);

    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, mats.palmFrondMat);
      frond.position.set(Math.cos(ang) * 1.4, 7.35, Math.sin(ang) * 1.4);
      frond.rotation.set(0.35, -ang, 0);
      frond.castShadow = true;
      palm.add(frond);
    }

    natureGroup.add(palm);
    circleColliders.push({ id: `col_hrt_palm_${idx}`, x: px, z: pz, radius: 0.45 * sc });
  });

  // Flowering tropical hibiscus/bougainvillea bushes along trail edges
  const bushGeo = new THREE.DodecahedronGeometry(0.85, 1);
  const flowerMatRed = new THREE.MeshStandardMaterial({ color: 0xe63b4d, roughness: 0.65 });
  const flowerMatPink = new THREE.MeshStandardMaterial({ color: 0xe858a2, roughness: 0.65 });
  const bushSpots: [number, number][] = [
    [94.2, -96.8], [99.8, -88.2], [103.8, -96.5], [111.0, -104.5],
    [122.0, -108.0], [136.0, -106.2], [147.2, -97.5], [149.8, -79.2],
    [138.8, -68.2], [123.0, -66.5], [113.5, -73.8], [102.5, -79.5],
  ];
  bushSpots.forEach(([bx, bz], idx) => {
    const by = sampleTerrainY(bx, bz);
    const bush = new THREE.Mesh(bushGeo, mats.tropicalBushMat);
    bush.position.set(bx, by + 0.45, bz);
    bush.scale.set(1.1, 0.72, 1.0);
    bush.castShadow = true;
    natureGroup.add(bush);

    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 6),
      idx % 2 === 0 ? flowerMatRed : flowerMatPink
    );
    bloom.position.set(bx + 0.35, by + 0.85, bz - 0.15);
    natureGroup.add(bloom);
  });

  // Instanced sunlit meadow grass tufts (delicate multi-blade grass clumps in a single draw call!)
  const makeGrassClumpGeo = (): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const blades = 5;
    for (let b = 0; b < blades; b++) {
      const ang = (b / blades) * Math.PI * 2 + b * 0.4;
      const lean = 0.14 + (b % 2) * 0.08;
      const h = 0.24 + (b % 3) * 0.07;
      const w = 0.028;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const px = -dz * w;
      const pz = dx * w;
      const tipX = dx * lean;
      const tipZ = dz * lean;
      positions.push(
        -px, 0, -pz,
        px, 0, pz,
        tipX, h, tipZ
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return geo;
  };
  const grassBladeGeo = makeGrassClumpGeo();
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x5c9632,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const GRASS_COUNT = 260;
  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, GRASS_COUNT);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let gSeed = 4091;
  const nextRand = () => {
    gSeed = (gSeed * 16807) % 2147483647;
    return (gSeed - 1) / 2147483646;
  };
  for (let tries = 0; tries < 800 && placed < GRASS_COUNT; tries++) {
    const gx = 98.0 + nextRand() * 58.0;
    const gz = -114.0 + nextRand() * 52.0;
    // Keep grass off the packed-earth trails & stable floor
    const tg = sampleNearestRidingTrailGrade(gx, gz);
    if (tg.dist < 0.9) continue;
    if (Math.abs(gx - 123.0) < 7.8 && Math.abs(gz + 98.8) < 4.2) continue;
    const gy = sampleTerrainY(gx, gz);
    if (gy < 3.4) continue;

    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    const s = 0.85 + nextRand() * 0.75;
    dummy.scale.set(s, s * (0.85 + nextRand() * 0.45), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed++, dummy.matrix);
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  grassInst.receiveShadow = true;
  natureGroup.add(grassInst);

  group.add(natureGroup);

  return {
    group,
    horses,
    boxColliders,
    circleColliders,
    interactables,
  };
}
