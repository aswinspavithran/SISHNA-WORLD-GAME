import * as THREE from 'three';
import {
  addCyberStreetlight,
  addUrbanPalmPlanter,
  type NeonCityMaterialPalette,
} from './neonMaterials';
import type {
  NeonCityBoxCollider,
  NeonCityCircleCollider,
  NeonCitySpawnLocation,
} from './neonTypes';

export interface NeonCityTerrainHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  oceanMesh: THREE.Mesh;
  update(dt: number, elapsed: number): void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Signed organic island-over-water archipelago mask matching the official Neon City Master Map.
 * > 0.0 = land (peninsulas, headlands, central core), <= 0.0 = ocean, canals, bays & lakes.
 */
export function sampleNeonArchipelagoMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.045 * Math.sin(ang * 3.0 + 0.45) +
    0.032 * Math.cos(ang * 5.0 - 0.65) +
    0.02 * Math.sin(ang * 7.0 + 1.1);

  // 1. Main Central Core (01 Neon Downtown, 02 Shopping District, 06 Futuristic Park)
  const nx = (x - 1.0) / (76.0 * (1 + wobble));
  const nz = (z - 1.0) / (50.0 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // 2. NW Peninsula — 03 Residential Tower Zone
  const dRes = Math.hypot((x + 73) / 34, (z + 46) / 23);
  mask = Math.max(mask, (1.0 - dRes) * 0.92);

  // 3. N-Center-Left Headland — 05 Rooftop Lounge
  const dLounge = Math.hypot((x + 30) / 23, (z + 56) / 18);
  mask = Math.max(mask, (1.0 - dLounge) * 0.90);

  // 4. NE Plateau — 04 Racing Circuit
  const dRace = Math.hypot((x - 62) / 45, (z + 42) / 29);
  mask = Math.max(mask, (1.0 - dRace) * 0.95);

  // 5. Far-East Peninsula — 07 Vehicle Garage (NEON MOTORS)
  const dGarage = Math.hypot((x - 88) / 27, (z - 12) / 22);
  mask = Math.max(mask, (1.0 - dGarage) * 0.92);

  // 6. SW Waterfront Peninsula — 08 Night Street
  const dNight = Math.hypot((x + 73) / 31, (z - 44) / 25);
  mask = Math.max(mask, (1.0 - dNight) * 0.92);

  // 7. S-Center Semi-Circular Waterfront Peninsula — 09 Entertainment Plaza
  const dEnt = Math.hypot((x + 11) / 31, (z - 49) / 24);
  mask = Math.max(mask, (1.0 - dEnt) * 0.92);

  // 8. SE Headland — 10 Skybridge District
  const dSky = Math.hypot((x - 53) / 30, (z - 39) / 24);
  mask = Math.max(mask, (1.0 - dSky) * 0.92);

  // --- CARVE ORGANIC WATER CANALS & BAYS ---
  // NW Canal separating 03 Residential & 02 Shopping District
  const dNwCanal = Math.hypot((x + 76) / 32, (z + 19) / 10.5);
  if (dNwCanal < 1.0) {
    mask -= (1.0 - dNwCanal) * 0.82;
  }

  // North Bay separating 05 Rooftop Lounge & 04 Racing Circuit
  const dNorthBay = Math.hypot((x - 6) / 25, (z + 65) / 18);
  if (dNorthBay < 1.0) {
    mask -= (1.0 - dNorthBay) * 0.78;
  }

  // SW Harbour Inlet separating 08 Night Street & 09 Entertainment Plaza
  const dSwInlet = Math.hypot((x + 44) / 16.5, (z - 52) / 22);
  if (dSwInlet < 1.0) {
    mask -= (1.0 - dSwInlet) * 0.88;
  }

  // SE Bay separating 09 Entertainment Plaza & 10 Skybridge District
  const dSeBay = Math.hypot((x - 21) / 18.5, (z - 57) / 22);
  if (dSeBay < 1.0) {
    mask -= (1.0 - dSeBay) * 0.88;
  }

  // ESE Canal separating 10 Skybridge District & 07 Vehicle Garage
  const dEseCanal = Math.hypot((x - 81) / 22, (z - 42) / 15);
  if (dEseCanal < 1.0) {
    mask -= (1.0 - dEseCanal) * 0.84;
  }

  return mask;
}

interface CurvedBridgeSpec {
  id: string;
  p0: THREE.Vector2;
  p1: THREE.Vector2;
  p2: THREE.Vector2;
  width: number;
  archHeight: number;
  railColor: 'cyan' | 'magenta' | 'violet';
}

const ARCHIPELAGO_BRIDGES: CurvedBridgeSpec[] = [
  // 1. NW Canal Arched Bridge (02 Shopping District <-> 03 Residential Tower Zone)
  {
    id: 'bridge_nw_west',
    p0: new THREE.Vector2(-62, -9),
    p1: new THREE.Vector2(-63, -19),
    p2: new THREE.Vector2(-62, -30),
    width: 10.2,
    archHeight: 1.25,
    railColor: 'cyan',
  },
  // 2. NW Canal East Connector (01 Downtown/02 Shopping <-> 05 Rooftop/03 Residential)
  {
    id: 'bridge_nw_east',
    p0: new THREE.Vector2(-40, -10),
    p1: new THREE.Vector2(-38, -20),
    p2: new THREE.Vector2(-40, -30),
    width: 9.2,
    archHeight: 1.0,
    railColor: 'magenta',
  },
  // 3. SW Inlet Waterfront Bridge (08 Night Street <-> 09 Entertainment Plaza)
  {
    id: 'bridge_sw_inlet_south',
    p0: new THREE.Vector2(-56, 46),
    p1: new THREE.Vector2(-44, 48),
    p2: new THREE.Vector2(-30, 46),
    width: 9.6,
    archHeight: 1.35,
    railColor: 'magenta',
  },
  // 4. SW Inlet Upper Curved Boulevard Bridge
  {
    id: 'bridge_sw_inlet_north',
    p0: new THREE.Vector2(-55, 31),
    p1: new THREE.Vector2(-43, 33),
    p2: new THREE.Vector2(-30, 32),
    width: 9.0,
    archHeight: 0.95,
    railColor: 'cyan',
  },
  // 5. SE Bay Arched Bridge (09 Entertainment Plaza <-> 10 Skybridge District)
  {
    id: 'bridge_se_bay',
    p0: new THREE.Vector2(9, 44),
    p1: new THREE.Vector2(21, 47),
    p2: new THREE.Vector2(34, 42),
    width: 9.8,
    archHeight: 1.45,
    railColor: 'cyan',
  },
  // 6. ESE Canal Arched Bridge (10 Skybridge District <-> 07 Vehicle Garage)
  {
    id: 'bridge_ese_canal',
    p0: new THREE.Vector2(66, 30),
    p1: new THREE.Vector2(76, 28),
    p2: new THREE.Vector2(85, 22),
    width: 9.6,
    archHeight: 1.2,
    railColor: 'violet',
  },
];

function sampleBridgeSurfaceY(x: number, z: number): number | null {
  for (let i = 0; i < ARCHIPELAGO_BRIDGES.length; i++) {
    const b = ARCHIPELAGO_BRIDGES[i];
    // Fast AABB reject
    const minX = Math.min(b.p0.x, b.p1.x, b.p2.x) - b.width;
    const maxX = Math.max(b.p0.x, b.p1.x, b.p2.x) + b.width;
    const minZ = Math.min(b.p0.y, b.p1.y, b.p2.y) - b.width;
    const maxZ = Math.max(b.p0.y, b.p1.y, b.p2.y) + b.width;
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;

    // Sample 10 segments along quadratic bezier for closest point
    let bestD2 = Infinity;
    let bestT = 0;
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const it = 1 - t;
      const bx = it * it * b.p0.x + 2 * it * t * b.p1.x + t * t * b.p2.x;
      const bz = it * it * b.p0.y + 2 * it * t * b.p1.y + t * t * b.p2.y;
      const d2 = (x - bx) * (x - bx) + (z - bz) * (z - bz);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = t;
      }
    }
    const halfW = b.width * 0.5;
    if (bestD2 <= halfW * halfW) {
      return Math.sin(bestT * Math.PI) * b.archHeight;
    }
  }
  return null;
}

/**
 * Authoritative walkable & drivable floor height sampler for the entire organic Neon City archipelago.
 * Returns null over deep ocean, canals, bays & lakes (outside bridges, piers & elevated decks).
 */
export function sampleNeonCityWalkableY(x: number, z: number): number | null {
  // 1. Rooftop Lounge Elevated Terrace (Y = 8.0) & South Glass Sky-Ramp (z: -39 -> -47)
  if (x >= -44 && x <= -16 && z >= -65 && z <= -47) {
    return 8.0;
  }
  if (x >= -34 && x <= -26 && z > -47 && z <= -39) {
    const t = (-39 - z) / 8.0;
    return Math.max(0, Math.min(8.0, t * 8.0));
  }

  // 2. Location 10 — Skybridge District Elevated Glass Walkways (Y = 9.0) & North Glass Sky-Ramp (z: 24 -> 32)
  if (x >= 48 && x <= 56 && z >= 24 && z <= 32) {
    const t = (z - 24) / 8.0;
    return Math.max(0, Math.min(9.0, t * 9.0));
  }
  if (z >= 31 && z <= 52 && x >= 34 && x <= 74) {
    const inWestTower = Math.hypot(x - 43, z - 40) <= 8.5;
    const inCenterTower = Math.hypot(x - 53, z - 38) <= 8.5;
    const inEastTower = Math.hypot(x - 65, z - 40) <= 8.5;
    const inMainBridge = x >= 42 && x <= 66 && z >= 35.5 && z <= 42.5;
    const inSouthBridge = x >= 48 && x <= 57 && z >= 38 && z <= 50;
    const inRampLanding = x >= 47 && x <= 57 && z >= 31 && z <= 38;
    if (inWestTower || inCenterTower || inEastTower || inMainBridge || inSouthBridge || inRampLanding) {
      return 9.0;
    }
  }

  // 3. Night Street Waterfront Piers (Location 08 — extending south into harbour at Y = 0.0)
  if (z > 61 && z <= 76) {
    if (
      (x >= -84 && x <= -78) ||
      (x >= -71 && x <= -65) ||
      (x >= -58 && x <= -52)
    ) {
      return 0.0;
    }
  }

  // 4. Curved Arched Bridges over Canals & Bays (always walkable & drivable!)
  const bridgeY = sampleBridgeSurfaceY(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }

  // 5. Futuristic Park Interior Lake (Location 06 — non-walkable water except central pedestrian bridge)
  const dParkLake = Math.hypot((x - 46) / 9.4, (z - 1) / 7.2);
  if (dParkLake < 1.0) {
    if (Math.abs(z - 1) < 1.8 && x > 35 && x < 57) {
      return 0.22;
    }
    return null;
  }

  // 6. Residential Pool interior (Location 03 — non-walkable water)
  if (x > -84.5 && x < -69.5 && z > -53.5 && z < -44.5) {
    return null;
  }

  // 7. Organic Archipelago Island Landmass
  const mask = sampleNeonArchipelagoMask(x, z);
  if (mask > 0.03) {
    return 0.0;
  }

  return null;
}

export function getNeonCityZoneInfo(
  x: number,
  z: number,
  y = 0
): { id: NeonCitySpawnLocation; locationTitle: string; zoneName: string } {
  if (y > 4.0 && z < -34) {
    return {
      id: 'rooftop_lounge',
      locationTitle: 'ROOFTOP LOUNGE',
      zoneName: 'Panoramic Sky Terrace & Infinity Pool',
    };
  }
  if (y > 4.5 && z > 22) {
    return {
      id: 'skybridge_district',
      locationTitle: 'SKYBRIDGE DISTRICT',
      zoneName: 'Elevated Glass Skybridges & Towers',
    };
  }
  if (x > 66 && z > -10 && z < 34) {
    return {
      id: 'vehicle_garage',
      locationTitle: 'VEHICLE GARAGE',
      zoneName: 'Neon Motors Showroom, Workshop & EV Hub',
    };
  }
  if (x < -44 && z < -20) {
    return {
      id: 'residential_tower_zone',
      locationTitle: 'RESIDENTIAL TOWER ZONE',
      zoneName: 'Waterfront Towers & Pool Courtyard',
    };
  }
  if (x > 26 && z < -16) {
    return {
      id: 'racing_circuit',
      locationTitle: 'RACING CIRCUIT',
      zoneName: 'High-Speed Neon Track & Pit Lane',
    };
  }
  if (x >= -44 && x <= -14 && z < -34) {
    return {
      id: 'rooftop_lounge',
      locationTitle: 'ROOFTOP LOUNGE',
      zoneName: 'Lounge Tower Entrance & Sky Ramp',
    };
  }
  if (x < -34 && z >= -18 && z <= 26) {
    return {
      id: 'shopping_district',
      locationTitle: 'SHOPPING DISTRICT',
      zoneName: 'Neon Mall & Retail Promenade',
    };
  }
  if (x < -40 && z > 26) {
    return {
      id: 'night_street',
      locationTitle: 'NIGHT STREET',
      zoneName: 'Neon Bites, Luna Café, Sky Bar & Yacht Piers',
    };
  }
  if (x >= -40 && x <= 22 && z > 26) {
    return {
      id: 'entertainment_plaza',
      locationTitle: 'ENTERTAINMENT PLAZA',
      zoneName: 'Waterfront Concert Stage, Hologram Globe & Fountains',
    };
  }
  if (x > 22 && z > 22) {
    return {
      id: 'skybridge_district',
      locationTitle: 'SKYBRIDGE DISTRICT',
      zoneName: 'Connected Glass Towers & Skybridge Base',
    };
  }
  if (x > 22 && z >= -16 && z <= 22) {
    return {
      id: 'futuristic_park',
      locationTitle: 'FUTURISTIC PARK',
      zoneName: 'Illuminated Gardens, Reflective Lake & Pergola',
    };
  }
  return {
    id: 'neon_downtown',
    locationTitle: 'NEON DOWNTOWN',
    zoneName: 'Central Technology Plaza & Sishna Tower',
  };
}

/**
 * Build a smooth curved ribbon road or elevated skyway along a CatmullRomCurve3 with neon guardrails.
 */
function addCurvedNeonRoad(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  walkTargets: THREE.Object3D[] | null,
  points: THREE.Vector3[],
  width: number,
  railMat: THREE.Material,
  closed = false,
  elevated = false,
  segments = 36
): void {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.5);
  const pts = curve.getPoints(segments);
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = a.distanceTo(b);
    if (segLen < 0.05) continue;
    const mid = a.clone().lerp(b, 0.5);
    const dir = b.clone().sub(a).normalize();
    const right = new THREE.Vector3().crossVectors(dir, up).normalize();

    const deckH = elevated ? 0.42 : 0.10;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, deckH, segLen + 0.35),
      mats.asphaltMat
    );
    deck.position.copy(mid);
    if (!elevated) deck.position.y += 0.04;
    deck.lookAt(b.x, deck.position.y + (elevated ? b.y - mid.y : 0), b.z);
    deck.receiveShadow = true;
    parent.add(deck);
    if (walkTargets && !elevated) walkTargets.push(deck);

    // Glowing neon side edge rails
    for (const side of [-1, 1]) {
      const railH = elevated ? 0.55 : 0.10;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, railH, segLen + 0.25),
        railMat
      );
      rail.position.copy(mid).addScaledVector(right, side * (width * 0.5 - 0.14));
      rail.position.y += elevated ? 0.36 : 0.06;
      const lookT = b.clone().addScaledVector(right, side * (width * 0.5 - 0.14));
      lookT.y += elevated ? 0.36 : 0.06;
      rail.lookAt(lookT);
      parent.add(rail);
    }

    // Center dashed lane markings
    if (i % 2 === 0) {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.06, segLen * 0.55),
        mats.kerbWhiteMat
      );
      dash.position.copy(mid);
      dash.position.y += elevated ? 0.23 : 0.095;
      dash.lookAt(b.x, dash.position.y, b.z);
      parent.add(dash);
    }

    // Support pylons for elevated skyways
    if (elevated && i > 1 && i < pts.length - 2 && i % 5 === 0) {
      const pylonH = Math.max(2.0, mid.y + 2.4);
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.62, pylonH, 8),
        mats.darkSteelMat
      );
      pylon.position.set(mid.x, mid.y - pylonH * 0.5 - 0.2, mid.z);
      parent.add(pylon);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 6, 16), railMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(mid.x, mid.y - 1.2, mid.z);
      parent.add(ring);
    }
  }
}

/**
 * Build a tall illuminated Border Shipping Bridge spanning an outer harbour channel
 * with glowing twin pylons and high clearance for luxury yachts & ships to pass underneath!
 */
function addBorderShippingBridge(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  start: THREE.Vector3,
  end: THREE.Vector3,
  clearanceY: number,
  width: number,
  accentMat: THREE.Material
): void {
  const g = new THREE.Group();
  const mid = start.clone().lerp(end, 0.5);
  mid.y = clearanceY;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const segs = 24;
  const pts = curve.getPoints(segs);
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = a.distanceTo(b);
    const center = a.clone().lerp(b, 0.5);
    const dir = b.clone().sub(a).normalize();
    const right = new THREE.Vector3().crossVectors(dir, up).normalize();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.55, segLen + 0.3), mats.asphaltMat);
    deck.position.copy(center);
    deck.lookAt(b);
    g.add(deck);

    for (const side of [-1, 1]) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, segLen + 0.2), accentMat);
      glow.position.copy(center).addScaledVector(right, side * (width * 0.48));
      glow.position.y += 0.42;
      glow.lookAt(b.clone().addScaledVector(right, side * (width * 0.48)).add(new THREE.Vector3(0, 0.42, 0)));
      g.add(glow);
    }
  }

  // Twin monumental illuminated shipping-channel pylons at t = 0.28 and t = 0.72
  for (const t of [0.28, 0.72]) {
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const towerH = p.y + 12.5;
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, towerH, 1.25), mats.darkSteelMat);
      col.position.copy(p).addScaledVector(right, side * (width * 0.54));
      col.position.y = towerH * 0.5 - 2.4;
      g.add(col);

      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.25, towerH * 0.9, 0.28), accentMat);
      neonStrip.position.copy(col.position);
      neonStrip.position.y += 0.6;
      g.add(neonStrip);
    }
    // Cross-beam crown joining twin pylon legs
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.75, 0.9), accentMat);
    beam.position.set(p.x, towerH - 3.0, p.z);
    beam.lookAt(p.x + tangent.x, towerH - 3.0, p.z + tangent.z);
    g.add(beam);
  }

  parent.add(g);
}

/**
 * Build small organic peripheral rocky/wooded neon-lit islets around the outer harbour
 * matching the Master Map perimeter details.
 */
function addPeripheralIslet(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  x: number,
  z: number,
  rx: number,
  rz: number,
  height: number,
  hasBeacon = false
): void {
  const g = new THREE.Group();
  g.position.set(x, -2.2, z);

  // Sculpted organic rocky island base
  const rockGeo = new THREE.CylinderGeometry(rx * 0.65, rx, height, 14);
  rockGeo.scale(1.0, 1.0, rz / Math.max(0.1, rx));
  const rock = new THREE.Mesh(rockGeo, mats.seawallMat);
  rock.position.y = height * 0.5;
  g.add(rock);

  // Lush mossy/grassy top cap
  const capGeo = new THREE.CylinderGeometry(rx * 0.58, rx * 0.68, 0.6, 14);
  capGeo.scale(1.0, 1.0, rz / Math.max(0.1, rx));
  const cap = new THREE.Mesh(capGeo, mats.grassMat);
  cap.position.y = height + 0.15;
  g.add(cap);

  // Subtle glowing coastline ring
  const ringGeo = new THREE.TorusGeometry(rx * 0.92, 0.16, 6, 20);
  ringGeo.scale(1.0, rz / Math.max(0.1, rx), 1.0);
  const ring = new THREE.Mesh(ringGeo, mats.neonCyanMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  g.add(ring);

  // 2–3 decorative palms on top
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + x * 0.1;
    const px = Math.cos(a) * rx * 0.34;
    const pz = Math.sin(a) * rz * 0.34;
    addUrbanPalmPlanter(g, mats, null, px, height + 0.35, pz, 0.85, i % 2 === 0 ? mats.neonCyanMat : mats.neonMagentaMat);
  }

  if (hasBeacon) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 7.5, 10), mats.glassTowerCyanMat);
    spire.position.set(0, height + 4.0, 0);
    g.add(spire);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), mats.neonGoldMat);
    light.position.set(0, height + 8.1, 0);
    g.add(light);
  }

  parent.add(g);
}

export function buildNeonCityTerrain(
  mats: NeonCityMaterialPalette,
  _boxColliders: NeonCityBoxCollider[],
  circleColliders: NeonCityCircleCollider[]
): NeonCityTerrainHandle {
  const group = new THREE.Group();
  group.name = 'NeonCityTerrainGroup';
  const walkTargets: THREE.Object3D[] = [];

  // 1. Midnight Cyberpunk Starry Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(600, 36, 24), mats.skyMat);
  group.add(skyDome);

  // 2. Deep Reflective Harbour Ocean surrounding the entire archipelago (Y = -2.2)
  const oceanGeo = new THREE.PlaneGeometry(1200, 1200, 104, 104);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.oceanMat);
  oceanMesh.position.y = -2.2;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Sculpted Organic Island-Over-Water Archipelago Mesh (NO square slabs!)
  const terrainW = 260;
  const terrainD = 200;
  const segX = 160;
  const segZ = 124;
  const islandGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  islandGeo.rotateX(-Math.PI / 2);
  const posAttr = islandGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cSeabed = new THREE.Color(0x061938);
  const cSeawall = new THREE.Color(0x1b2644);
  const cUrban = new THREE.Color(0x222c48);
  const cPlaza = new THREE.Color(0x2d3a5e);
  const cPark = new THREE.Color(0x1f8e52);
  const cParkGlow = new THREE.Color(0x2ec474);
  const cWarmStreet = new THREE.Color(0x3a2f46);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const mask = sampleNeonArchipelagoMask(vx, vz);

    // Carve Futuristic Park interior lake smoothly
    const dParkLake = Math.hypot((vx - 46) / 9.8, (vz - 1) / 7.6);
    const inParkLake = dParkLake < 1.0;

    let y: number;
    if (mask <= -0.02) {
      y = THREE.MathUtils.lerp(-2.4, -4.6, smoothstep(-0.02, -0.35, mask));
    } else if (mask < 0.04) {
      // Crisp terraced seawall rising from ocean (-2.4) to island deck (0.0)
      y = THREE.MathUtils.lerp(-2.4, 0.0, smoothstep(-0.02, 0.04, mask));
    } else {
      y = 0.0;
    }

    if (inParkLake && mask > 0.04) {
      y = THREE.MathUtils.lerp(0.0, -1.8, smoothstep(1.0, 0.55, dParkLake));
    }

    posAttr.setY(i, y);

    // Biome vertex coloring matching Master Map districts
    const dPark = Math.hypot((vx - 45) / 23, (vz - 1) / 18);
    const dNight = Math.hypot((vx + 72) / 25, (vz - 43) / 19);
    const dDowntown = Math.hypot(vx, vz + 4);
    const dEnt = Math.hypot(vx + 11, vz - 48);

    if (y < -1.2) {
      tmpCol.copy(cSeabed);
    } else if (y < -0.05) {
      tmpCol.copy(cSeawall);
    } else if (dPark < 1.0 && !inParkLake) {
      const f = smoothstep(1.0, 0.35, dPark);
      tmpCol.copy(cUrban).lerp(cPark, f).lerp(cParkGlow, f * 0.25);
    } else if (dNight < 1.0) {
      tmpCol.copy(cUrban).lerp(cWarmStreet, smoothstep(1.0, 0.3, dNight) * 0.72);
    } else if (dDowntown < 22 || dEnt < 20) {
      tmpCol.copy(cPlaza);
    } else {
      tmpCol.copy(cUrban);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  islandGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  islandGeo.computeVertexNormals();

  const islandMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.22,
  });
  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.receiveShadow = true;
  group.add(islandMesh);
  walkTargets.push(islandMesh);

  // 4. Build the 6 Walkable & Drivable Arched Canal Bridges (matching ARCHIPELAGO_BRIDGES)
  for (const b of ARCHIPELAGO_BRIDGES) {
    const railMat =
      b.railColor === 'magenta'
        ? mats.neonMagentaMat
        : b.railColor === 'violet'
          ? mats.neonVioletMat
          : mats.neonCyanMat;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(b.p0.x, 0, b.p0.y),
      new THREE.Vector3(b.p1.x, b.archHeight * 2.0, b.p1.y),
      new THREE.Vector3(b.p2.x, 0, b.p2.y)
    );
    const segs = 14;
    const pts = curve.getPoints(segs);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const c = pts[i + 1];
      const tm = (i + 0.5) / segs;
      const ym = Math.sin(tm * Math.PI) * b.archHeight;
      const segLen = Math.hypot(c.x - a.x, c.z - a.z);
      const midX = (a.x + c.x) * 0.5;
      const midZ = (a.z + c.z) * 0.5;
      const dir = new THREE.Vector3(c.x - a.x, 0, c.z - a.z).normalize();
      const right = new THREE.Vector3().crossVectors(dir, up).normalize();

      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(b.width, 0.34, segLen + 0.3),
        mats.asphaltMat
      );
      seg.position.set(midX, ym - 0.14, midZ);
      seg.lookAt(c.x, ym - 0.14, c.z);
      seg.receiveShadow = true;
      group.add(seg);
      walkTargets.push(seg);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.20, 0.85, segLen + 0.22),
          railMat
        );
        rail.position.set(
          midX + right.x * side * (b.width * 0.48),
          ym + 0.42,
          midZ + right.z * side * (b.width * 0.48)
        );
        rail.lookAt(
          c.x + right.x * side * (b.width * 0.48),
          ym + 0.42,
          c.z + right.z * side * (b.width * 0.48)
        );
        group.add(rail);
      }
    }
  }

  // 5. Organic Curved Neon Road Network (NO straight grid!)
  // 5a. Central Downtown Ring Boulevard (loops around 01 Neon Downtown plaza)
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * 23.5, 0, -4 + Math.sin(a) * 20.5));
  }
  addCurvedNeonRoad(group, mats, walkTargets, ringPts, 7.6, mats.neonCyanMat, true, false, 48);

  // 5b. West Sweeping Boulevard: 02 Shopping District <-> 01 Downtown <-> 08 Night Street
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(-64, 0, -9),
      new THREE.Vector3(-52, 0, 12),
      new THREE.Vector3(-34, 0, 18),
      new THREE.Vector3(-22, 0, 12),
    ],
    7.4,
    mats.neonMagentaMat,
    false,
    false,
    24
  );

  // 5c. South-West Curved Promenade: 02 Shopping <-> 08 Night Street
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(-52, 0, 15),
      new THREE.Vector3(-58, 0, 26),
      new THREE.Vector3(-64, 0, 38),
      new THREE.Vector3(-72, 0, 48),
    ],
    7.2,
    mats.neonGoldMat,
    false,
    false,
    20
  );

  // 5d. South-Center Curved Avenue: 01 Downtown <-> 09 Entertainment Plaza
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(-6, 0, 16),
      new THREE.Vector3(-12, 0, 26),
      new THREE.Vector3(-11, 0, 36),
    ],
    7.4,
    mats.neonVioletMat,
    false,
    false,
    16
  );

  // 5e. East Curved Avenue: 01 Downtown <-> 06 Futuristic Park <-> 07 Vehicle Garage
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(23, 0, 4),
      new THREE.Vector3(34, 0, 16),
      new THREE.Vector3(56, 0, 19),
      new THREE.Vector3(74, 0, 16),
    ],
    7.6,
    mats.neonCyanMat,
    false,
    false,
    26
  );

  // 5f. North-East Sweeping Curve: 01 Downtown <-> 04 Racing Circuit <-> 07 Vehicle Garage
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(18, 0, -18),
      new THREE.Vector3(34, 0, -24),
      new THREE.Vector3(56, 0, -20),
      new THREE.Vector3(76, 0, -6),
      new THREE.Vector3(82, 0, 8),
    ],
    7.4,
    mats.neonVioletMat,
    false,
    false,
    28
  );

  // 5g. South-East Connector: 06 Park / 01 Downtown <-> 10 Skybridge District
  addCurvedNeonRoad(
    group,
    mats,
    walkTargets,
    [
      new THREE.Vector3(22, 0, 12),
      new THREE.Vector3(36, 0, 22),
      new THREE.Vector3(48, 0, 28),
    ],
    7.2,
    mats.neonCyanMat,
    false,
    false,
    16
  );

  // 6. Iconic Curved Elevated Neon Skyway Highways (Sweeping over Downtown & Park, matching Master Map!)
  addCurvedNeonRoad(
    group,
    mats,
    null,
    [
      new THREE.Vector3(-68, 5.2, 22),
      new THREE.Vector3(-36, 7.6, 10),
      new THREE.Vector3(-14, 9.2, -16),
      new THREE.Vector3(18, 9.6, -18),
      new THREE.Vector3(46, 8.2, -16),
      new THREE.Vector3(86, 5.4, -12),
    ],
    4.6,
    mats.neonMagentaMat,
    false,
    true,
    40
  );
  addCurvedNeonRoad(
    group,
    mats,
    null,
    [
      new THREE.Vector3(-42, 4.8, 32),
      new THREE.Vector3(-24, 7.2, 16),
      new THREE.Vector3(6, 8.8, 12),
      new THREE.Vector3(34, 7.8, 18),
      new THREE.Vector3(68, 5.8, 22),
    ],
    4.2,
    mats.neonCyanMat,
    false,
    true,
    36
  );

  // 7. Tall Illuminated Border Shipping Bridges (high clearance for luxury yachts & ships!)
  // South-West Grand Shipping Bridge (in front of 08 Night Street & 09 Entertainment Plaza)
  addBorderShippingBridge(
    group,
    mats,
    new THREE.Vector3(-92, 0.2, 70),
    new THREE.Vector3(-12, 0.2, 88),
    10.2,
    6.4,
    mats.neonCyanMat
  );
  // West Outer Shipping Bridge
  addBorderShippingBridge(
    group,
    mats,
    new THREE.Vector3(-126, 0.2, 22),
    new THREE.Vector3(-88, 0.2, 6),
    9.2,
    5.8,
    mats.neonMagentaMat
  );
  // East Outer Shipping Bridge (south-east of 07 Vehicle Garage & 10 Skybridge District)
  addBorderShippingBridge(
    group,
    mats,
    new THREE.Vector3(88, 0.2, 46),
    new THREE.Vector3(132, 0.2, 18),
    9.5,
    5.8,
    mats.neonVioletMat
  );

  // 8. Nearby Small Peripheral Islands (matching Master Map surrounding archipelago!)
  addPeripheralIslet(group, mats, -112, 68, 13, 10, 3.2, false);
  addPeripheralIslet(group, mats, 18, 92, 11, 8, 2.8, false);
  addPeripheralIslet(group, mats, 86, 74, 14, 10, 3.6, true);
  addPeripheralIslet(group, mats, 128, -22, 15, 11, 4.0, true);
  addPeripheralIslet(group, mats, -118, -44, 14, 10, 3.5, false);
  addPeripheralIslet(group, mats, -12, -104, 18, 12, 4.8, false);
  addPeripheralIslet(group, mats, 58, -102, 16, 11, 4.4, false);

  // 9. Curved Boulevard Streetlights & Urban Palm Planters
  const lampRingSpots: Array<[number, number, number, boolean]> = [
    [-25, 4, 0, true], [-18, 18, 0.7, false], [0, 20, Math.PI, true],
    [18, 16, -0.7, false], [26, 2, Math.PI * 0.5, true], [20, -18, -2.4, false],
    [-20, -18, 2.4, true], [-38, 16, 0, false], [36, 14, Math.PI, true],
    [62, 18, Math.PI, false], [-54, 24, 0.4, true], [-18, 30, 0, false],
  ];
  for (const [lx, lz, rot, cyan] of lampRingSpots) {
    addCyberStreetlight(group, mats, lx, 0, lz, rot, cyan ? mats.neonCyanMat : mats.neonMagentaMat);
  }
  const palmSpots: Array<[number, number]> = [
    [-32, 11], [-22, 18], [16, 18], [30, 18], [66, 22], [-44, 24], [-22, 34], [24, 24],
  ];
  for (const [px, pz] of palmSpots) {
    addUrbanPalmPlanter(group, mats, circleColliders, px, 0, pz, 0.92, mats.neonCyanMat);
  }

  // 10. Distant Background Skyline Silhouette Ring & Coastal Mountains across the Bay
  const skylineRing = new THREE.Group();
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const dist = 225 + (i % 4) * 26;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;
    const bw = 10 + (i % 5) * 3.5;
    const bh = 22 + ((i * 19) % 44);
    const mat = i % 3 === 0 ? mats.glassTowerCyanMat : i % 3 === 1 ? mats.glassTowerVioletMat : mats.glassTowerWarmMat;
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), mat);
    bMesh.position.set(bx, bh * 0.5 - 2.2, bz);
    skylineRing.add(bMesh);
  }
  group.add(skylineRing);

  return {
    group,
    walkTargets,
    oceanMesh,
    update(_dt: number, elapsed: number) {
      mats.skyMat.uniforms.uTime.value = elapsed;
      mats.oceanMat.uniforms.uTime.value = elapsed;
    },
  };
}
