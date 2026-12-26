import * as THREE from 'three';

export interface SkyTrainSeatDef {
  id: string;
  carriage: 1 | 2 | 3;
  label: string;
  localX: number;
  localY: number;
  localZ: number;
  /** Local yaw facing into the aisle/forward */
  localRotY: number;
}

export interface SkyTrainStandingSpot {
  id: string;
  carriage: 1 | 2 | 3;
  label: string;
  localX: number;
  localY: number;
  localZ: number;
  localRotY: number;
}

export interface SkyTrainInteriorObject {
  id: string;
  kind: 'route_map' | 'dest_display' | 'window_view' | 'handrail' | 'gangway_door';
  label: string;
  carriage: 1 | 2 | 3;
  localX: number;
  localZ: number;
  message: string;
}

export const TRAIN_FLOOR_Y = 0.46;

/**
 * 12 realistic passenger seats across all 3 connected carriages (Car 1 Front, Car 2 Lounge, Car 3 Rear).
 * Local +Z is train forward.
 */
export const SKY_TRAIN_SEATS: SkyTrainSeatDef[] = [
  // Car 1 (Front Panoramic: z = +2.8 to +7.2)
  { id: 'c1_l1', carriage: 1, label: 'Car 1 · Front Left Window', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 5.8, localRotY: Math.PI * 0.14 },
  { id: 'c1_r1', carriage: 1, label: 'Car 1 · Front Right Window', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 5.8, localRotY: -Math.PI * 0.14 },
  { id: 'c1_l2', carriage: 1, label: 'Car 1 · Mid Left Window', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 4.1, localRotY: Math.PI * 0.14 },
  { id: 'c1_r2', carriage: 1, label: 'Car 1 · Mid Right Window', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 4.1, localRotY: -Math.PI * 0.14 },
  // Car 2 (Central Lounge: z = -2.2 to +2.2)
  { id: 'c2_l1', carriage: 2, label: 'Car 2 · Lounge Left A', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 1.1, localRotY: Math.PI * 0.5 },
  { id: 'c2_r1', carriage: 2, label: 'Car 2 · Lounge Right A', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: 1.1, localRotY: -Math.PI * 0.5 },
  { id: 'c2_l2', carriage: 2, label: 'Car 2 · Lounge Left B', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -1.1, localRotY: Math.PI * 0.5 },
  { id: 'c2_r2', carriage: 2, label: 'Car 2 · Lounge Right B', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -1.1, localRotY: -Math.PI * 0.5 },
  // Car 3 (Rear Observation: z = -7.2 to -2.8)
  { id: 'c3_l1', carriage: 3, label: 'Car 3 · Rear Left Window', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -4.1, localRotY: Math.PI * 0.14 },
  { id: 'c3_r1', carriage: 3, label: 'Car 3 · Rear Right Window', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -4.1, localRotY: -Math.PI * 0.14 },
  { id: 'c3_l2', carriage: 3, label: 'Car 3 · Observation Left', localX: -0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -5.8, localRotY: Math.PI * 0.14 },
  { id: 'c3_r2', carriage: 3, label: 'Car 3 · Observation Right', localX: 0.78, localY: TRAIN_FLOOR_Y + 0.34, localZ: -5.8, localRotY: -Math.PI * 0.14 },
];

export const SKY_TRAIN_STANDING_SPOTS: SkyTrainStandingSpot[] = [
  { id: 'stand_c1', carriage: 1, label: 'Car 1 · Handrail Aisle', localX: 0.0, localY: TRAIN_FLOOR_Y, localZ: 4.95, localRotY: 0 },
  { id: 'stand_c2_a', carriage: 2, label: 'Car 2 · Window Grab Rail Left', localX: -0.22, localY: TRAIN_FLOOR_Y, localZ: 0.0, localRotY: -Math.PI * 0.5 },
  { id: 'stand_c2_b', carriage: 2, label: 'Car 2 · Window Grab Rail Right', localX: 0.22, localY: TRAIN_FLOOR_Y, localZ: -0.35, localRotY: Math.PI * 0.5 },
  { id: 'stand_c3', carriage: 3, label: 'Car 3 · Observation Standing Deck', localX: 0.0, localY: TRAIN_FLOOR_Y, localZ: -4.95, localRotY: Math.PI },
];

export const SKY_TRAIN_INTERIOR_OBJECTS: SkyTrainInteriorObject[] = [
  {
    id: 'obj_dest_display_c1',
    kind: 'dest_display',
    label: 'Overhead Destination Display',
    carriage: 1,
    localX: 0,
    localZ: 6.75,
    message: '📺 Live LED Destination Board: Elevated Neon City Express — Smooth magnetic levitation at 14.5m altitude.',
  },
  {
    id: 'obj_route_map_c2',
    kind: 'route_map',
    label: 'Interactive Route Map Panel',
    carriage: 2,
    localX: -0.95,
    localZ: 0.0,
    message: '🗺️ Neon City Sky Train Loop: Downtown → Shopping → Residential → Racing Park → Skybridge (5 Elevated Stations).',
  },
  {
    id: 'obj_window_c2',
    kind: 'window_view',
    label: 'Panoramic City Window',
    carriage: 2,
    localX: 0.95,
    localZ: 0.0,
    message: '🌆 Panoramic View: Neon skyscrapers, holographic plazas, and glowing elevated tracks sweep past outside!',
  },
  {
    id: 'obj_handrail_c2',
    kind: 'handrail',
    label: 'Overhead Handrail & Grab Handle',
    carriage: 2,
    localX: 0.0,
    localZ: 0.4,
    message: '🤝 Holding overhead handrail — steady balance while the Sky Train glides smoothly around the curve.',
  },
  {
    id: 'obj_gangway_12',
    kind: 'gangway_door',
    label: 'Car 1 ↔ Car 2 Gangway Door',
    carriage: 2,
    localX: 0.0,
    localZ: 2.5,
    message: '🚪 Automatic sliding gangway between Car 1 (Front) and Car 2 (Lounge) — walk straight through!',
  },
  {
    id: 'obj_gangway_23',
    kind: 'gangway_door',
    label: 'Car 2 ↔ Car 3 Gangway Door',
    carriage: 2,
    localX: 0.0,
    localZ: -2.5,
    message: '🚪 Automatic sliding gangway between Car 2 (Lounge) and Car 3 (Observation) — walk straight through!',
  },
];

/**
 * Enforces realistic interior collision boundaries inside the 3-carriage Sky Train:
 * - Prevents walking through cabin side walls, front/rear bulkheads, and seat rows.
 * - Narrows cleanly through the automatic gangway doors between Car 1, Car 2, and Car 3.
 */
export function clampTrainInteriorPos(localX: number, localZ: number, radius = 0.24): { x: number; z: number; carriage: 1 | 2 | 3 } {
  const z = THREE.MathUtils.clamp(localZ, -6.55 + radius, 6.55 - radius);

  // Gangway doorway narrowing around z = +2.5 and z = -2.5
  const inGangway = Math.abs(z - 2.5) < 0.55 || Math.abs(z + 2.5) < 0.55;
  // Walkable central aisle width (keeps characters out of the window seat blocks & side walls)
  const maxHalfX = inGangway ? 0.36 : 0.46;
  const x = THREE.MathUtils.clamp(localX, -maxHalfX, maxHalfX);

  const carriage: 1 | 2 | 3 = z > 2.5 ? 1 : z < -2.5 ? 3 : 2;
  return { x, z, carriage };
}

export function findNearestAvailableTrainSeat(
  localX: number,
  localZ: number,
  occupiedSeatIds: Set<string>
): SkyTrainSeatDef | null {
  let best: SkyTrainSeatDef | null = null;
  let bestD = Infinity;
  for (const s of SKY_TRAIN_SEATS) {
    if (occupiedSeatIds.has(s.id)) continue;
    const d = Math.hypot(s.localX - localX, s.localZ - localZ);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function findNearestTrainObject(localX: number, localZ: number): SkyTrainInteriorObject {
  let best = SKY_TRAIN_INTERIOR_OBJECTS[0];
  let bestD = Infinity;
  for (const obj of SKY_TRAIN_INTERIOR_OBJECTS) {
    const d = Math.hypot(obj.localX - localX, obj.localZ - localZ);
    if (d < bestD) {
      bestD = d;
      best = obj;
    }
  }
  return best;
}

/**
 * Builds the detailed, walkable 3-carriage glass-windowed Neon City Sky Train interior cabin.
 * Mounted inside the maglev_train root and shown when in Interior View so the third-person
 * interior camera has crystal-clear visibility of Sishna, companions, seats, handrails,
 * route map panels, destination displays, and Neon City's skyline through panoramic windows.
 */
export function buildWalkableSkyTrainInterior(): THREE.Group {
  const cabin = new THREE.Group();
  cabin.name = 'SkyTrainWalkableInterior';
  cabin.visible = false;

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1b2438,
    roughness: 0.48,
    metalness: 0.32,
  });
  const aisleMat = new THREE.MeshStandardMaterial({
    color: 0x263554,
    roughness: 0.38,
    metalness: 0.25,
  });
  const trimCyanMat = new THREE.MeshStandardMaterial({
    color: 0x28ebff,
    emissive: 0x16d2ff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const trimMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xd062ff,
    emissive: 0x9b38ff,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });
  const wallLowerMat = new THREE.MeshStandardMaterial({
    color: 0xdbe5f4,
    roughness: 0.36,
    metalness: 0.22,
  });
  const seatCushionMat = new THREE.MeshStandardMaterial({
    color: 0x3b4896,
    roughness: 0.65,
    metalness: 0.12,
  });
  const seatFrameMat = new THREE.MeshStandardMaterial({
    color: 0xb8c6de,
    roughness: 0.28,
    metalness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce6f5,
    roughness: 0.18,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9fe4ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.06,
    metalness: 0.1,
    depthWrite: false,
  });

  // Full 3-carriage continuous walkable floor deck (length 14.4m, width 2.32m)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.16, 14.4), floorMat);
  floor.position.set(0, TRAIN_FLOOR_Y - 0.08, 0);
  floor.receiveShadow = true;
  cabin.add(floor);

  // Central illuminated aisle runner
  const aisle = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.02, 13.8), aisleMat);
  aisle.position.set(0, TRAIN_FLOOR_Y + 0.01, 0);
  cabin.add(aisle);

  for (const sx of [-0.49, 0.49]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 13.7), trimCyanMat);
    strip.position.set(sx, TRAIN_FLOOR_Y + 0.015, 0);
    cabin.add(strip);
  }

  // Lower side walls (below panoramic window sill) + translucent panoramic windows + slim structural ribs
  for (const side of [-1, 1]) {
    const wx = side * 1.14;
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 14.2), wallLowerMat);
    lowerWall.position.set(wx, TRAIN_FLOOR_Y + 0.39, 0);
    cabin.add(lowerWall);

    // Panoramic window glass band
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.38, 13.8), glassMat);
    win.position.set(wx, TRAIN_FLOOR_Y + 1.46, 0);
    cabin.add(win);

    // Upper window cornice rail
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 14.2), wallLowerMat);
    cornice.position.set(wx, TRAIN_FLOOR_Y + 2.18, 0);
    cabin.add(cornice);

    // Subtle interior warm-cyan ceiling light strip
    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 13.6), trimCyanMat);
    lightStrip.position.set(side * 0.88, TRAIN_FLOOR_Y + 2.12, 0);
    cabin.add(lightStrip);

    // Window mullions
    for (const mz of [-6.8, -4.6, -2.5, 0, 2.5, 4.6, 6.8]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.48, 0.12), chromeMat);
      mullion.position.set(wx, TRAIN_FLOOR_Y + 1.46, mz);
      cabin.add(mullion);
    }
  }

  // Front & rear panoramic windshield bulkheads
  for (const endZ of [-7.12, 7.12]) {
    const endLower = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.85, 0.12), wallLowerMat);
    endLower.position.set(0, TRAIN_FLOOR_Y + 0.42, endZ);
    cabin.add(endLower);
    const endGlass = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.32, 0.06), glassMat);
    endGlass.position.set(0, TRAIN_FLOOR_Y + 1.5, endZ);
    cabin.add(endGlass);
  }

  // Gangway frames separating Car 1 <-> Car 2 (z = +2.5) and Car 2 <-> Car 3 (z = -2.5)
  for (const gz of [-2.5, 2.5]) {
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.18, 0.16), wallLowerMat);
      pillar.position.set(side * 0.88, TRAIN_FLOOR_Y + 1.09, gz);
      cabin.add(pillar);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.18), trimMagentaMat);
      glow.position.set(side * 0.63, TRAIN_FLOOR_Y + 1.05, gz);
      cabin.add(glow);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 0.18), wallLowerMat);
    lintel.position.set(0, TRAIN_FLOOR_Y + 2.08, gz);
    cabin.add(lintel);
  }

  // Overhead stainless handrails + hanging grab handles along the aisle
  for (const hx of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 12.8, 8), chromeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(hx, TRAIN_FLOOR_Y + 1.98, 0);
    cabin.add(rail);

    for (let hz = -5.4; hz <= 5.4; hz += 1.8) {
      if (Math.abs(hz - 2.5) < 0.6 || Math.abs(hz + 2.5) < 0.6) continue;
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), chromeMat);
      strap.position.set(hx, TRAIN_FLOOR_Y + 1.84, hz);
      cabin.add(strap);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), trimCyanMat);
      ring.position.set(hx, TRAIN_FLOOR_Y + 1.67, hz);
      cabin.add(ring);
    }
  }

  // 12 ergonomic passenger seats matching SKY_TRAIN_SEATS
  const baseGeo = new THREE.BoxGeometry(0.52, 0.12, 0.50);
  const backGeo = new THREE.BoxGeometry(0.52, 0.62, 0.10);
  const pedGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.34, 8);
  for (const s of SKY_TRAIN_SEATS) {
    const sg = new THREE.Group();
    sg.position.set(s.localX, TRAIN_FLOOR_Y, s.localZ);
    sg.rotation.y = s.localRotY;

    const ped = new THREE.Mesh(pedGeo, seatFrameMat);
    ped.position.set(0, 0.17, 0);
    sg.add(ped);

    const cushion = new THREE.Mesh(baseGeo, seatCushionMat);
    cushion.position.set(0, 0.36, 0);
    sg.add(cushion);

    const backrest = new THREE.Mesh(backGeo, seatCushionMat);
    backrest.position.set(0, 0.68, -0.20);
    backrest.rotation.x = -0.12;
    sg.add(backrest);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.11), trimCyanMat);
    trim.position.set(0, 0.99, -0.23);
    sg.add(trim);

    cabin.add(sg);
  }

  // Glowing LED destination display at front bulkhead + interactive Route Map panel in Car 2
  const destBoard = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 0.08), trimCyanMat);
  destBoard.position.set(0, TRAIN_FLOOR_Y + 1.92, 6.95);
  cabin.add(destBoard);

  const routeMapPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.15), trimMagentaMat);
  routeMapPanel.position.set(-1.08, TRAIN_FLOOR_Y + 1.28, 0.0);
  cabin.add(routeMapPanel);

  // Soft cabin interior fill light (kept lightweight: no shadow cast)
  const cabinLight = new THREE.PointLight(0xbce8ff, 1.4, 14, 1.5);
  cabinLight.position.set(0, TRAIN_FLOOR_Y + 1.9, 0);
  cabin.add(cabinLight);

  return cabin;
}
