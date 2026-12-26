import * as THREE from 'three';
import {
  addCarnivalLampPost,
  addCarnivalPalmTree,
  addFloweringBush,
  addRoyalBannerPost,
  createCarnivalSignTexture,
  type CarnivalMaterialPalette,
} from './carnivalMaterials';
import {
  CARNIVAL_ZONES,
  type CarnivalBoxCollider,
  type CarnivalCircleCollider,
} from './carnivalTypes';

/**
 * Continuous analytical walkable-elevation query for the entire Dream Carnival 3D park.
 * Returns Y elevation in meters if (x, z) is walkable, or null if water / river / cliff drop-off.
 */
export const VIEWPOINT_ELEVATION = 7.5;

export interface CarnivalBridgeDef {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  archHeight: number;
  style: 'stone' | 'harbour';
}

/**
 * All 6 traversable arched bridges spanning the Dream Carnival rivers & entrance harbour cove.
 * Bridges override river water in sampleCarnivalWalkableY so Sishna & A* pathfinding walk
 * seamlessly up and over every arched stone & harbour bridge!
 */
export const CARNIVAL_BRIDGES: CarnivalBridgeDef[] = [
  // Bridge A1: West Stage Bridge (Fantasy Ride Street <-> Festival Stage over West River)
  { id: 'bridge_west_stage', minX: -66.5, maxX: -52.5, minZ: 10.0, maxZ: 18.0, axis: 'x', archHeight: 0.85, style: 'stone' },
  // Bridge A2: South-West Scenic Bridge (Entrance West <-> Stage South over West River)
  { id: 'bridge_sw_scenic', minX: -51.5, maxX: -33.5, minZ: 31.5, maxZ: 38.5, axis: 'x', archHeight: 0.85, style: 'stone' },
  // Bridge B1: North Grand Arch Bridge (Ferris Wheel Plaza <-> Roller Coaster Zone over North Canal)
  { id: 'bridge_north_grand', minX: -1.5, maxX: 17.5, minZ: -46.2, maxZ: -37.8, axis: 'x', archHeight: 1.05, style: 'stone' },
  // Bridge B2: Central-North Garden Bridge (Carousel Garden <-> Food Street / Coaster over North Canal)
  { id: 'bridge_central_north', minX: -1.5, maxX: 16.5, minZ: -25.8, maxZ: -18.2, axis: 'x', archHeight: 0.82, style: 'stone' },
  // Bridge C1: East Games Arch Bridge (Carnival Shopping Lane <-> Fun Games Arena over East River)
  { id: 'bridge_east_games', minX: 58.0, maxX: 74.5, minZ: 30.0, maxZ: 38.0, axis: 'x', archHeight: 0.92, style: 'stone' },
  // Bridge C2: East Food-Games Arch Bridge (Food Street <-> Fun Games / Coaster over East River)
  { id: 'bridge_east_food', minX: 59.5, maxX: 76.5, minZ: 2.0, maxZ: 10.0, axis: 'x', archHeight: 0.88, style: 'stone' },
  // Bridge D: Entrance West Harbour Pier Bridge leading out to the Carnival Ship!
  { id: 'bridge_harbour_ship', minX: -36.0, maxX: -14.0, minZ: 59.4, maxZ: 64.6, axis: 'x', archHeight: 0.65, style: 'harbour' },
];

interface RiverSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
}

const RIVER_SEGMENTS: RiverSegment[] = [
  // River A: West Cascade River (Fireworks waterfalls -> between Fantasy Ride & Festival Stage -> SW Bay)
  { ax: -74, az: -14, bx: -61, bz: -2, halfWidth: 4.5 },
  { ax: -61, az: -2, bx: -59.5, bz: 14, halfWidth: 4.6 },
  { ax: -59.5, az: 14, bx: -52, bz: 29, halfWidth: 4.6 },
  { ax: -52, az: 29, bx: -38, bz: 39, halfWidth: 4.8 },
  { ax: -38, az: 39, bx: -24, bz: 54, halfWidth: 5.2 },
  // River B: North Lagoon Canal (between Ferris Wheel Plaza & Roller Coaster Zone)
  { ax: 7.5, az: -16, bx: 8.0, bz: -32, halfWidth: 4.8 },
  { ax: 8.0, az: -32, bx: 8.0, bz: -52, halfWidth: 5.2 },
  { ax: 8.0, az: -52, bx: 6.5, bz: -74, halfWidth: 5.6 },
  // River C: East Carnival River (NE Bay -> between Food/Shopping & Fun Games Arena -> SE Bay)
  { ax: 76, az: -24, bx: 68, bz: -4, halfWidth: 4.6 },
  { ax: 68, az: -4, bx: 67.5, bz: 18, halfWidth: 4.8 },
  { ax: 67.5, az: 18, bx: 66.2, bz: 38, halfWidth: 4.8 },
  { ax: 66.2, az: 38, bx: 61, bz: 62, halfWidth: 5.4 },
];

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return Math.hypot(px - cx, pz - cz);
}

export function isInsideCarnivalRiver(x: number, z: number): boolean {
  for (let i = 0; i < RIVER_SEGMENTS.length; i++) {
    const s = RIVER_SEGMENTS[i];
    if (distToSegment(x, z, s.ax, s.az, s.bx, s.bz) < s.halfWidth) {
      return true;
    }
  }
  return false;
}

function sampleBridgeY(x: number, z: number): number | null {
  for (let i = 0; i < CARNIVAL_BRIDGES.length; i++) {
    const b = CARNIVAL_BRIDGES[i];
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      const t =
        b.axis === 'x'
          ? (x - b.minX) / Math.max(0.001, b.maxX - b.minX)
          : (z - b.minZ) / Math.max(0.001, b.maxZ - b.minZ);
      return Math.sin(t * Math.PI) * b.archHeight;
    }
  }
  return null;
}

export function sampleCarnivalWalkableY(x: number, z: number): number | null {
  // 1. Elevated Fireworks Viewpoint Terrace (NW cliffside plateau at Y = 7.5)
  if (x >= -100 && x <= -76 && z >= -48 && z <= -24) {
    return VIEWPOINT_ELEVATION;
  }

  // 2. Wide Arched Stone Bridge/Ramp connecting West Promenade (-58, -31) up to Fireworks Viewpoint (-76, -31)
  if (x >= -76 && x <= -58 && z >= -36 && z <= -26) {
    const t = THREE.MathUtils.clamp((-58 - x) / 18.0, 0, 1);
    return t * VIEWPOINT_ELEVATION;
  }

  // Keep cliff-side clearance wall around Fireworks terrace
  if (x < -74 && z < -20 && z > -54) {
    return null;
  }

  // 3. Traversable Arched Bridges (always walkable even over rivers & harbour cove!)
  const bridgeY = sampleBridgeY(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // 4. Harbour Ship Viewing Pier Platform at West end of Bridge D
  if (x >= -42 && x <= -34 && z >= 57.5 && z <= 66.5) {
    return 0.0;
  }

  // 5. Winding Carnival Rivers block walking unless on a bridge
  if (isInsideCarnivalRiver(x, z)) {
    return null;
  }

  // 6. Main Grand Carnival Park Island footprint
  const dMain = Math.hypot(x / 72, (z - 4) / 58);
  const dEntrance = Math.hypot(x / 22, (z - 64) / 22);
  const dFerris = Math.hypot((x + 48) / 28, (z + 44) / 24);
  const dCoaster = Math.hypot((x - 58) / 34, (z + 44) / 26);
  const dStage = Math.hypot((x + 78) / 26, (z - 14) / 24);
  const dGames = Math.hypot((x - 86) / 24, (z - 32) / 22);
  const dShopping = Math.hypot((x - 48) / 24, (z - 36) / 20);
  const dFood = Math.hypot((x - 48) / 24, (z + 4) / 20);

  if (
    dMain <= 1.0 ||
    dEntrance <= 1.0 ||
    dFerris <= 1.0 ||
    dCoaster <= 1.0 ||
    dStage <= 1.0 ||
    dGames <= 1.0 ||
    dShopping <= 1.0 ||
    dFood <= 1.0
  ) {
    return 0.0;
  }

  return null;
}

/**
 * Determines the current HUD locationTitle & zoneName for Sishna's position.
 */
export function getCarnivalZoneInfo(x: number, z: number): { locationTitle: string; zoneName: string } {
  if (x <= -72 && z <= -20) {
    return { locationTitle: 'FIREWORKS VIEWPOINT', zoneName: 'Cliffside Castle Terrace' };
  }
  if (x <= -58 && x > -76 && z <= -24 && z >= -38) {
    return { locationTitle: 'FIREWORKS VIEWPOINT', zoneName: 'Lantern Bridge Ascent' };
  }
  if (x <= -15 && z >= 56 && z <= 68) {
    return { locationTitle: 'GRAND CARNIVAL ENTRANCE', zoneName: 'Harbour Ship Bridge & Pier' };
  }

  let best = CARNIVAL_ZONES[3];
  let bestDist = Infinity;
  for (const zDef of CARNIVAL_ZONES) {
    const d = Math.hypot(x - zDef.aerialX, z - zDef.aerialZ);
    if (d < bestDist) {
      bestDist = d;
      best = zDef;
    }
  }
  return { locationTitle: best.title, zoneName: best.label };
}

export interface CarnivalTerrainResult {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  oceanMesh: THREE.Mesh;
  update(dt: number, elapsed: number): void;
}

/**
 * Builds an arched stone or harbour bridge mesh matching CARNIVAL_BRIDGES elevation 1:1.
 */
function buildArchedBridge(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  b: CarnivalBridgeDef,
  walkTargets: THREE.Object3D[],
  boxColliders: CarnivalBoxCollider[]
): void {
  const bGroup = new THREE.Group();
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const len = b.maxX - b.minX;
  const wid = b.maxZ - b.minZ;
  bGroup.position.set(cx, 0, cz);

  const steps = 12;
  const segLen = len / steps;
  const deckMat = b.style === 'harbour' ? mats.woodMat : mats.plazaStoneMat;

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const tm = (t0 + t1) * 0.5;
    const y0 = Math.sin(t0 * Math.PI) * b.archHeight;
    const y1 = Math.sin(t1 * Math.PI) * b.archHeight;
    const ym = (y0 + y1) * 0.5;
    const pitch = Math.atan2(y1 - y0, segLen);
    const slabLen = Math.hypot(segLen, y1 - y0) + 0.08;
    const lx = -len * 0.5 + tm * len;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 0.34, wid), deckMat);
    slab.position.set(lx, ym - 0.17, 0);
    slab.rotation.z = pitch;
    slab.receiveShadow = true;
    slab.castShadow = true;
    bGroup.add(slab);
    walkTargets.push(slab);

    // Side stone/wooden parapets
    for (const side of [-1, 1]) {
      const sz = side * (wid * 0.5 - 0.2);
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(slabLen, 0.72, 0.28),
        b.style === 'harbour' ? mats.darkWoodMat : mats.seawallMat
      );
      wall.position.set(lx, ym + 0.36, sz);
      wall.rotation.z = pitch;
      bGroup.add(wall);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(slabLen, 0.1, 0.34), mats.goldMat);
      rail.position.set(lx, ym + 0.76, sz);
      rail.rotation.z = pitch;
      bGroup.add(rail);
    }
  }

  // Stone arch piers descending into the turquoise river water
  for (const px of [-len * 0.42, 0, len * 0.42]) {
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 3.2, wid + 0.35),
      b.style === 'harbour' ? mats.darkWoodMat : mats.seawallMat
    );
    pier.position.set(px, -1.65, 0);
    bGroup.add(pier);
  }
  // Decorative glowing arch trim underneath
  const archSpan = new THREE.Mesh(
    new THREE.TorusGeometry(len * 0.36, 0.14, 6, 20, Math.PI),
    mats.goldMat
  );
  archSpan.position.set(0, -1.8, wid * 0.5 + 0.06);
  bGroup.add(archSpan);
  const archSpanBack = archSpan.clone();
  archSpanBack.position.z = -wid * 0.5 - 0.06;
  bGroup.add(archSpanBack);

  // Warm lantern posts along bridge railings
  const lampXs = [-len * 0.44, 0, len * 0.44];
  for (const lx of lampXs) {
    const t = (lx + len * 0.5) / len;
    const ly = Math.sin(t * Math.PI) * b.archHeight;
    for (const side of [-1, 1]) {
      const sz = side * (wid * 0.5 - 0.22);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6), mats.darkSteelMat);
      post.position.set(lx, ly + 1.15, sz);
      bGroup.add(post);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mats.warmLampMat);
      orb.position.set(lx, ly + 2.02, sz);
      bGroup.add(orb);
    }
  }

  parent.add(bGroup);

  // Narrow side-rail colliders so Sishna stays cleanly inside the bridge walkways
  boxColliders.push(
    { id: `col_${b.id}_n`, minX: b.minX + 0.4, maxX: b.maxX - 0.4, minZ: b.minZ - 0.35, maxZ: b.minZ + 0.25 },
    { id: `col_${b.id}_s`, minX: b.minX + 0.4, maxX: b.maxX - 0.4, minZ: b.maxZ - 0.25, maxZ: b.maxZ + 0.35 }
  );
}

/**
 * Builds the Entrance Harbour Cruise Yacht / Carnival Ship moored beside the SW pier.
 */
function buildCarnivalHarbourShip(mats: CarnivalMaterialPalette): THREE.Group {
  const ship = new THREE.Group();

  // Sculpted white hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.85, 3.6), mats.creamWallMat);
  hull.position.y = 0.6;
  hull.castShadow = true;
  ship.add(hull);

  // Tapered bow prow
  const prow = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.2, 4), mats.creamWallMat);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.scale.set(0.75, 1, 1.0);
  prow.position.set(7.5, 0.65, 0);
  ship.add(prow);

  // Navy & gold hull stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.28, 3.7), mats.blueRoofMat);
  stripe.position.y = 0.32;
  ship.add(stripe);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.14, 3.72), mats.goldMat);
  goldTrim.position.y = 1.48;
  ship.add(goldTrim);

  // Teak deck & upper saloon cabin
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 3.4), mats.woodMat);
  deck.position.y = 1.56;
  ship.add(deck);

  const cabin1 = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.45, 2.7), mats.creamWallMat);
  cabin1.position.set(-0.6, 2.35, 0);
  ship.add(cabin1);
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.62, 2.76), mats.warmLampMat);
  win1.position.set(-0.6, 2.42, 0);
  ship.add(win1);

  const cabin2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 2.1), mats.creamWallMat);
  cabin2.position.set(-1.1, 3.6, 0);
  ship.add(cabin2);
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 2.16), mats.neonCyanMat);
  bridgeWin.position.set(-1.0, 3.65, 0);
  ship.add(bridgeWin);

  // Illuminated radar mast & deck fairy bulbs
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.4, 6), mats.goldMat);
  mast.position.set(-1.5, 5.2, 0);
  ship.add(mast);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mats.warmLampMat);
  mastLight.position.set(-1.5, 6.5, 0);
  ship.add(mastLight);

  for (let i = -4; i <= 4; i += 2) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.warmLampMat);
    bulb.position.set(i, 1.85, 1.72);
    ship.add(bulb);
    const bulb2 = bulb.clone();
    bulb2.position.z = -1.72;
    ship.add(bulb2);
  }

  return ship;
}

/**
 * Builds the continuous 3D Dream Carnival island terrain, winding turquoise rivers,
 * 6 traversable arched stone/harbour bridges, Entrance Harbour Ship, cascading waterfalls,
 * lush tropical palm trees & flowering bushes, Fireworks Viewpoint cliff & arched viaduct,
 * floating DREAM HIGHER hot air balloon, starry sky dome, and shimmering night bay ocean.
 */
export function buildCarnivalTerrain(
  mats: CarnivalMaterialPalette,
  boxColliders: CarnivalBoxCollider[],
  circleColliders: CarnivalCircleCollider[]
): CarnivalTerrainResult {
  const group = new THREE.Group();
  group.name = 'DreamCarnivalTerrain';
  const walkTargets: THREE.Object3D[] = [];

  // 1. Starry Twilight Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 36, 24), mats.skyMat);
  group.add(skyDome);

  // 2. Shimmering Night Bay Ocean & Glowing Turquoise River Water Level (Y = -1.45)
  const oceanGeo = new THREE.PlaneGeometry(980, 980, 64, 64);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.oceanMat);
  oceanMesh.position.y = -1.45;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Sculpted Continuous Park Island Base with Carved Winding Rivers!
  const segX = 160;
  const segZ = 132;
  const spanX = 240;
  const spanZ = 196;
  const baseGeo = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
  baseGeo.rotateX(-Math.PI / 2);
  const posAttr = baseGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const inRiver = isInsideCarnivalRiver(vx, vz);
    const wy = sampleCarnivalWalkableY(vx, vz);
    if (inRiver) {
      // Carve river channels cleanly below the ocean/river water surface (-1.45)
      posAttr.setY(i, -2.9);
    } else if (wy !== null && wy <= 0.1) {
      posAttr.setY(i, -0.05);
    } else if (vx >= -104 && vx <= -72 && vz >= -52 && vz <= -20) {
      posAttr.setY(i, -0.05);
    } else {
      posAttr.setY(i, -3.4);
    }
  }
  baseGeo.computeVertexNormals();
  const grassIsland = new THREE.Mesh(baseGeo, mats.grassMat);
  grassIsland.receiveShadow = true;
  group.add(grassIsland);
  walkTargets.push(grassIsland);

  // 4. Cobblestone Main Plazas & Connected Promenades
  const addPlazaDisc = (cx: number, cz: number, radius: number, mat: THREE.Material = mats.plazaStoneMat) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.35, 0.22, 40), mat);
    mesh.position.set(cx, -0.085, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    walkTargets.push(mesh);
  };

  let roadIndex = 0;
  const addPromenadeRoad = (ax: number, az: number, bx: number, bz: number, width: number) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const topY = -0.006 + (roadIndex++ % 7) * 0.0018;
    const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, len), mats.cobbleMat);
    road.position.set((ax + bx) * 0.5, topY - 0.08, (az + bz) * 0.5);
    road.rotation.y = ang;
    road.receiveShadow = true;
    group.add(road);
    walkTargets.push(road);
  };

  // All 9 ground-level plazas (with ornate Compass-Rose Mosaic at Ferris Wheel Plaza!)
  addPlazaDisc(0, 64, 18, mats.plazaStoneMat);         // 1. Grand Carnival Entrance
  addPlazaDisc(0, 12, 22, mats.plazaStoneMat);         // 4. Carousel Garden (Central Hub)
  addPlazaDisc(-48, -44, 21, mats.compassPlazaMat);    // 2. Ferris Wheel Plaza (Compass-Rose Mosaic!)
  addPlazaDisc(58, -42, 23, mats.cobbleMat);           // 3. Roller Coaster Zone
  addPlazaDisc(-44, 6, 15, mats.cobbleMat);            // 5. Fantasy Ride Street
  addPlazaDisc(-78, 14, 17, mats.plazaStoneMat);       // 6. Festival Stage Plaza
  addPlazaDisc(48, -4, 15, mats.cobbleMat);            // 7. Food & Refreshment Street
  addPlazaDisc(48, 36, 15, mats.cobbleMat);            // 8. Carnival Shopping Lane
  addPlazaDisc(88, 32, 17, mats.plazaStoneMat);        // 9. Fun Games Arena

  // Land-side connected cobblestone promenades (stopping cleanly at bridge abutments so roads don't cut across rivers!)
  addPromenadeRoad(0, 74, 0, 12, 11);                  // Entrance -> Carousel Garden
  addPromenadeRoad(0, 12, -44, 6, 9);                  // Carousel -> Fantasy Ride Street
  addPromenadeRoad(-44, 6, -53, 14, 8.2);              // Fantasy Ride -> Bridge A1 East abutment
  addPromenadeRoad(-66, 14, -78, 14, 8.2);             // Bridge A1 West abutment -> Festival Stage
  addPromenadeRoad(-16, 48, -34, 35, 7.2);             // Entrance West -> Bridge A2 East abutment
  addPromenadeRoad(-51, 35, -72, 22, 7.2);             // Bridge A2 West abutment -> Stage South
  addPromenadeRoad(0, 12, -46, -42, 9);                // Carousel -> Ferris Wheel Plaza
  addPromenadeRoad(-44, 6, -48, -42, 8);               // Fantasy Ride -> Ferris Wheel Plaza
  addPromenadeRoad(-48, -42, -1, -42, 8.2);            // Ferris Wheel -> Bridge B1 West abutment
  addPromenadeRoad(17, -42, 56, -42, 8.2);             // Bridge B1 East abutment -> Roller Coaster
  addPromenadeRoad(0, 12, -1, -22, 7.8);               // Carousel -> Bridge B2 West abutment
  addPromenadeRoad(16, -22, 48, -4, 7.8);              // Bridge B2 East abutment -> Food Street
  addPromenadeRoad(0, 12, 48, -4, 8.5);                // Carousel -> Food Street
  addPromenadeRoad(48, -4, 58, -42, 8.5);              // Food Street -> Roller Coaster
  addPromenadeRoad(0, 12, 48, 36, 9);                  // Carousel -> Shopping Lane
  addPromenadeRoad(48, -4, 48, 36, 8.5);               // Food Street -> Shopping Lane
  addPromenadeRoad(48, 36, 58.5, 34, 8.0);             // Shopping Lane -> Bridge C1 West abutment
  addPromenadeRoad(74, 34, 88, 32, 8.0);               // Bridge C1 East abutment -> Fun Games Arena
  addPromenadeRoad(48, -4, 60, 6, 7.6);                // Food Street -> Bridge C2 West abutment
  addPromenadeRoad(76, 6, 88, 32, 7.6);                // Bridge C2 East abutment -> Fun Games Arena
  addPromenadeRoad(-48, -32, -58, -31, 9);             // Ferris Wheel -> Fireworks Bridge foot
  addPromenadeRoad(-44, 6, -58, -31, 8.5);             // Fantasy Ride -> Fireworks Bridge foot

  // 5. Build all 7 Traversable Arched Stone & Harbour Bridges!
  for (const b of CARNIVAL_BRIDGES) {
    buildArchedBridge(group, mats, b, walkTargets, boxColliders);
  }

  // 6. Entrance West Harbour Pier & Detailed Carnival Cruise Ship + East Waterfront Pavilion & Sailboat!
  const harbourPier = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.35, 9.2), mats.woodMat);
  harbourPier.position.set(-38, -0.17, 62);
  harbourPier.receiveShadow = true;
  group.add(harbourPier);
  walkTargets.push(harbourPier);
  for (const [px, pz] of [[-41.8, 57.8], [-34.2, 57.8], [-41.8, 66.2], [-34.2, 66.2]]) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 3.2, 8), mats.darkWoodMat);
    piling.position.set(px, -1.5, pz);
    group.add(piling);
    addCarnivalLampPost(group, mats, px, 0, pz, circleColliders, mats.warmLampMat);
  }

  const carnivalShip = buildCarnivalHarbourShip(mats);
  carnivalShip.position.set(-38, -1.4, 71.5);
  carnivalShip.rotation.y = 0.22;
  group.add(carnivalShip);

  // East Waterfront Lantern Pavilion & Sailboat (matching Master Map SE corner!)
  const eastPav = new THREE.Group();
  eastPav.position.set(27, -0.2, 69);
  const epDeck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.3, 6.5), mats.woodMat);
  eastPav.add(epDeck);
  for (const [cx, cz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), mats.darkWoodMat);
    post.position.set(cx, 1.7, cz);
    eastPav.add(post);
  }
  const epRoof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.2, 4), mats.purpleRoofMat);
  epRoof.rotation.y = Math.PI / 4;
  epRoof.position.y = 4.5;
  eastPav.add(epRoof);
  const epGlow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), mats.warmLampMat);
  epGlow.position.y = 2.6;
  eastPav.add(epGlow);
  group.add(eastPav);

  const sailboat = new THREE.Group();
  sailboat.position.set(39, -1.35, 73);
  sailboat.rotation.y = -0.55;
  const sbHull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.8, 1.7), mats.creamWallMat);
  sbHull.position.y = 0.25;
  sailboat.add(sbHull);
  const sbMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 6), mats.woodMat);
  sbMast.position.y = 2.9;
  sailboat.add(sbMast);
  const sbSail = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.4, 3), mats.creamWallMat);
  sbSail.position.set(0.35, 3.1, 0);
  sbSail.scale.set(0.12, 1, 1.15);
  sailboat.add(sbSail);
  group.add(sailboat);

  // 7. Elevated Fireworks Viewpoint Cliff Mass, Arched Viaduct Ramp & 3 Cascading Waterfalls!
  const cliffBlock = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 23.0, VIEWPOINT_ELEVATION + 2.8, 14), mats.cliffMat);
  cliffBlock.position.set(-88, (VIEWPOINT_ELEVATION - 2.8) * 0.5, -36);
  cliffBlock.castShadow = true;
  cliffBlock.receiveShadow = true;
  group.add(cliffBlock);

  // Secondary rocky cliff terrace beneath Festival Stage west shoreline
  const stageCliff = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 3.4, 10), mats.cliffMat);
  stageCliff.position.set(-96, -1.6, 10);
  group.add(stageCliff);

  // Compass-Rose Stone Terrace Slab at Fireworks Viewpoint
  const terraceSlab = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 24), mats.plazaStoneMat);
  terraceSlab.position.set(-88, VIEWPOINT_ELEVATION - 0.25, -36);
  terraceSlab.receiveShadow = true;
  terraceSlab.castShadow = true;
  group.add(terraceSlab);
  walkTargets.push(terraceSlab);

  const vpCompass = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.06, 32), mats.compassPlazaMat);
  vpCompass.position.set(-88, VIEWPOINT_ELEVATION + 0.03, -36);
  vpCompass.receiveShadow = true;
  group.add(vpCompass);

  // 3 Animated Cascading Waterfalls pouring from Fireworks Viewpoint & West Cliffs into the Bay!
  const wfConfigs: Array<{ x: number; y: number; z: number; rotY: number; w: number; h: number }> = [
    { x: -102.5, y: 3.1, z: -26, rotY: -Math.PI * 0.42, w: 6.2, h: 9.8 },
    { x: -94.0, y: 3.1, z: -18.8, rotY: 0.12, w: 5.5, h: 9.6 },
    { x: -101.0, y: 0.4, z: 22.0, rotY: -Math.PI * 0.35, w: 5.0, h: 4.5 },
  ];
  for (const wf of wfConfigs) {
    const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(wf.w, wf.h, 8, 12), mats.waterfallMat);
    wfMesh.position.set(wf.x, wf.y, wf.z);
    wfMesh.rotation.y = wf.rotY;
    group.add(wfMesh);
    // Glowing splash foam pool at waterfall base
    const splash = new THREE.Mesh(new THREE.CylinderGeometry(wf.w * 0.62, wf.w * 0.72, 0.25, 16), mats.fountainWaterMat);
    splash.position.set(wf.x, -1.35, wf.z);
    group.add(splash);
  }

  // Smooth Sloped Arched Stone Bridge Viaduct matching sampleCarnivalWalkableY (X: -58 -> -76, Z: -36 -> -26)
  const rampLen = Math.hypot(18, VIEWPOINT_ELEVATION);
  const rampPitch = Math.atan2(VIEWPOINT_ELEVATION, 18);
  const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.44, 10.2), mats.plazaStoneMat);
  rampMesh.position.set(-67, VIEWPOINT_ELEVATION * 0.5 - 0.22, -31);
  rampMesh.rotation.z = -rampPitch;
  rampMesh.receiveShadow = true;
  rampMesh.castShadow = true;
  group.add(rampMesh);
  walkTargets.push(rampMesh);

  // Arched stone piers under the viaduct ramp
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.5) / 3;
    const px = -58 - t * 18;
    const py = t * VIEWPOINT_ELEVATION;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, py + 1.5, 9.6), mats.seawallMat);
    pier.position.set(px, (py - 1.5) * 0.5, -31);
    group.add(pier);
  }

  for (const sz of [-35.8, -26.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.14, 0.22), mats.goldMat);
    rail.position.set(-67, VIEWPOINT_ELEVATION * 0.5 + 0.94, sz);
    rail.rotation.z = -rampPitch;
    group.add(rail);
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      const px = -58 - t * 18;
      const py = t * VIEWPOINT_ELEVATION;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.05, 6), mats.seawallMat);
      post.position.set(px, py + 0.52, sz);
      group.add(post);
      if (s % 2 === 0) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mats.warmLampMat);
        orb.position.set(px, py + 1.18, sz);
        group.add(orb);
      }
    }
  }

  // 8. Floating Illuminated "DREAM HIGHER" Hot Air Balloon (Master Map NE Sky!)
  const balloon = new THREE.Group();
  balloon.position.set(96, 32, -62);
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(6.2, 18, 14), mats.purpleStripeMat);
  envelope.scale.set(1, 1.24, 1);
  envelope.position.y = 7.5;
  balloon.add(envelope);
  const bRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 8, 24), mats.neonGoldMat);
  bRing.rotation.x = Math.PI / 2;
  bRing.position.y = 3.2;
  balloon.add(bRing);
  const burner = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), mats.warmLampMat);
  burner.position.y = 2.2;
  balloon.add(burner);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), mats.woodMat);
  basket.position.y = 0;
  balloon.add(basket);
  const dhTex = createCarnivalSignTexture('DREAM HIGHER', '#3d1d7a', '#ffd86b', '#fff8e2');
  const dhSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.8),
    new THREE.MeshStandardMaterial({ map: dhTex, emissiveMap: dhTex, emissive: 0xffffff, emissiveIntensity: 0.9, side: THREE.DoubleSide })
  );
  dhSign.position.set(0, 7.6, 6.25);
  balloon.add(dhSign);
  group.add(balloon);

  // 9. Distant Fairytale Castle Island Silhouette in the North Bay (Master Map top-right!)
  const distCastle = new THREE.Group();
  distCastle.position.set(98, -1.2, -135);
  const dcRock = new THREE.Mesh(new THREE.CylinderGeometry(14, 19, 5, 10), mats.cliffMat);
  dcRock.position.y = 1.8;
  distCastle.add(dcRock);
  const dcKeep = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 8), mats.creamWallMat);
  dcKeep.position.y = 10;
  distCastle.add(dcKeep);
  for (const [tx, tz, th] of [[-5.5, 3, 16], [5.5, 3, 15], [0, -3.5, 20]]) {
    const tCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, th, 8), mats.creamWallMat);
    tCyl.position.set(tx, th * 0.5 + 4, tz);
    distCastle.add(tCyl);
    const tCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.5, 8), mats.purpleRoofMat);
    tCone.position.set(tx, th + 6.5, tz);
    distCastle.add(tCone);
    const tOrb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), mats.warmLampMat);
    tOrb.position.set(tx, th + 9.4, tz);
    distCastle.add(tOrb);
  }
  group.add(distCastle);

  // 10. LUSH TROPICAL PALM TREES, FLOWERING BUSHES & ROYAL STAR BANNERS ACROSS ALL 10 ZONES!
  const palmCoords: [number, number, number][] = [
    // Entrance & Harbour perimeter
    [-16, 72, 1.05], [16, 72, 1.05], [-18, 56, 1.15], [18, 56, 1.1],
    [-16, 42, 1.0], [16, 42, 1.0], [-22, 66, 0.95], [22, 66, 1.0],
    [-12, 76, 0.92], [12, 76, 0.95],
    // Carousel Garden & Central Park ring
    [-22, 26, 1.1], [22, 26, 1.1], [-24, -2, 1.15], [24, -4, 1.12],
    [-20, -24, 1.05], [20, -28, 1.05], [-14, 34, 0.95], [14, 34, 0.98],
    // Ferris Wheel Plaza perimeter
    [-28, -56, 1.15], [-66, -56, 1.15], [-70, -42, 1.08], [-32, -62, 1.1],
    [-64, -64, 1.12], [-26, -34, 1.0],
    // Roller Coaster Zone perimeter
    [32, -58, 1.18], [80, -56, 1.15], [84, -36, 1.1], [34, -26, 1.05],
    [72, -64, 1.12], [44, -66, 1.1],
    // Fantasy Ride Street & West Riverbanks
    [-30, 18, 1.05], [-52, -16, 1.1], [-30, -14, 1.05], [-52, 22, 1.02],
    [-68, -4, 1.1], [-66, 26, 1.05],
    // Festival Stage perimeter
    [-86, 30, 1.15], [-92, 0, 1.12], [-72, 32, 1.05], [-88, -6, 1.08],
    // Food Street & Shopping Lane & East Riverbanks
    [32, -16, 1.05], [62, -18, 1.1], [32, 14, 1.02], [60, 18, 1.05],
    [32, 48, 1.08], [58, 50, 1.12], [24, 44, 1.0],
    // Fun Games Arena perimeter
    [76, 16, 1.08], [102, 20, 1.15], [102, 44, 1.12], [78, 48, 1.08],
    [94, 52, 1.05], [96, 14, 1.05],
    // North Canal banks
    [-6, -54, 1.1], [20, -54, 1.12], [-6, -30, 1.0], [20, -30, 1.0],
    // Extra scenic clusters
    [-40, 48, 1.05], [38, 54, 1.05], [26, 20, 0.98], [-26, 10, 0.96],
  ];

  for (let i = 0; i < palmCoords.length; i++) {
    const [px, pz, sc] = palmCoords[i];
    if (isInsideCarnivalRiver(px, pz)) continue;
    const wy = sampleCarnivalWalkableY(px, pz);
    const py = wy !== null ? wy : -0.15;
    addCarnivalPalmTree(group, mats, px, py, pz, sc, (i * 1.37) % (Math.PI * 2));
    circleColliders.push({ id: `palm_${i}`, x: px, z: pz, radius: 0.42 });
  }

  // Flowering bushes tucked along riverbanks, entrance, and plaza rims
  const bushCoords: [number, number][] = [
    [-14, 68], [14, 68], [-15, 50], [15, 50], [-14, 38], [14, 38],
    [-22, 18], [22, 18], [-22, 4], [22, 4], [-18, -12], [18, -12],
    [-34, -52], [-62, -52], [36, -52], [76, -50],
    [-76, 28], [-76, 0], [36, 46], [56, 46], [78, 44], [98, 38],
    [-54, -2], [-50, 24], [60, 24], [60, -12], [-4, -48], [18, -48],
    [-82, -26], [-94, -26], [-94, -46], [-82, -46],
  ];
  for (let i = 0; i < bushCoords.length; i++) {
    const [bx, bz] = bushCoords[i];
    if (isInsideCarnivalRiver(bx, bz)) continue;
    const wy = sampleCarnivalWalkableY(bx, bz);
    if (wy === null) continue;
    addFloweringBush(group, mats, bx, wy, bz, 0.85 + (i % 3) * 0.18, i);
  }

  // Royal Star Banner Posts framing key entrances & bridges
  const bannerCoords: [number, number, number][] = [
    [-8.5, 71, 0], [8.5, 71, Math.PI],
    [-8.5, 48, 0], [8.5, 48, Math.PI],
    [-52, 10, 0], [-52, 18, Math.PI],
    [58, 30, 0], [58, 38, Math.PI],
    [-2, -46, 0], [18, -46, Math.PI],
    [-77, -36, 0], [-77, -26, Math.PI],
  ];
  for (const [bx, bz, rot] of bannerCoords) {
    const wy = sampleCarnivalWalkableY(bx, bz) ?? 0;
    addRoyalBannerPost(group, mats, bx, wy, bz, rot);
  }

  return {
    group,
    walkTargets,
    oceanMesh,
    update(_dt: number, elapsed: number) {
      mats.waterfallMat.uniforms.uTime.value = elapsed;
      // Gently rock the moored Carnival Ship & East Sailboat
      carnivalShip.position.y = -1.4 + Math.sin(elapsed * 1.15) * 0.14;
      carnivalShip.rotation.z = Math.sin(elapsed * 0.9) * 0.025;
      sailboat.position.y = -1.35 + Math.cos(elapsed * 1.35) * 0.12;
      sailboat.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
      // Gently float the DREAM HIGHER hot air balloon
      balloon.position.y = 32 + Math.sin(elapsed * 0.55) * 1.8;
      balloon.rotation.y = Math.sin(elapsed * 0.25) * 0.35;
    },
  };
}
