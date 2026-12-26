import * as THREE from 'three';
import {
  createTextSignTexture,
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

export interface RestaurantTableAnchor {
  id: string;
  surfacePos: THREE.Vector3;
}

export interface RestaurantStructureContext {
  mats: HarbourMaterialPalette;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  ceilingFans: THREE.Object3D[];
  tableAnchors: Map<string, THREE.Vector3>;
}

// ============================================================================
// SHARED FURNITURE, LIGHTING & DECORATION HELPERS (MATCHING REFERENCE 3)
// ============================================================================

/**
 * Creates a detailed woven-rattan & teak dining chair with seat cushion,
 * curved armrests, and grounded seat/exit interactable metadata.
 */
function buildDiningChair(
  id: string,
  label: string,
  worldX: number,
  worldY: number,
  worldZ: number,
  rotY: number,
  tableId: string | undefined,
  style: 'woven' | 'wood' | 'bar_stool',
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.position.set(worldX, worldY, worldZ);
  g.rotation.y = rotY;

  const isStool = style === 'bar_stool';
  const seatH = isStool ? 0.66 : 0.44;
  const seatW = isStool ? 0.40 : 0.50;
  const seatD = isStool ? 0.40 : 0.48;

  // Four teak legs
  const legOffX = seatW * 0.42;
  const legOffZ = seatD * 0.42;
  const legGeo = new THREE.CylinderGeometry(0.026, 0.022, seatH, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, mats.darkTeak);
      leg.position.set(sx * legOffX, seatH * 0.5, sz * legOffZ);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Footrest ring for bar stools
  if (isStool) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 6, 14), mats.brassMetal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    g.add(ring);
  }

  // Seat base & cream fabric cushion
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(seatW, 0.06, seatD),
    style === 'woven' ? mats.warmTimber : mats.darkTeak
  );
  frame.position.y = seatH;
  frame.castShadow = true;
  g.add(frame);

  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(seatW - 0.04, 0.06, seatD - 0.04),
    mats.creamFabric
  );
  cushion.position.y = seatH + 0.05;
  g.add(cushion);

  // Backrest
  const backH = isStool ? 0.26 : 0.46;
  const backMat = style === 'woven' ? mats.warmTimber : mats.darkTeak;
  const back = new THREE.Mesh(new THREE.BoxGeometry(seatW - 0.02, backH, 0.06), backMat);
  back.position.set(0, seatH + backH * 0.5 + 0.02, -seatD * 0.45);
  back.rotation.x = -0.10;
  back.castShadow = true;
  g.add(back);

  // Armrests for woven dining chairs
  if (style === 'woven') {
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, seatD * 0.88), mats.warmTimber);
      arm.position.set(sx * (seatW * 0.47), seatH + 0.22, -0.02);
      g.add(arm);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.045), mats.darkTeak);
      post.position.set(sx * (seatW * 0.47), seatH + 0.11, seatD * 0.36);
      g.add(post);
    }
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x: worldX, z: worldZ, radius: 0.32 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const side = new THREE.Vector3(Math.cos(rotY), 0, -Math.sin(rotY));
  // Exit slightly behind/beside the chair so Sishna never clips into the table!
  const exitWorld = new THREE.Vector3(worldX, worldY, worldZ)
    .addScaledVector(fwd, -0.68)
    .addScaledVector(side, 0.22);

  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: isStool ? 'Sit at Tropical Bar' : 'Sit at Dining Table',
    position: exitWorld.clone(),
    radius: 1.95,
    seatPosition: new THREE.Vector3(
      worldX + fwd.x * 0.05,
      worldY + (isStool ? 0.22 : 0.04),
      worldZ + fwd.z * 0.05
    ),
    seatRotationY: rotY,
    exitPosition: exitWorld,
    tableId,
  });

  return g;
}

/**
 * Creates a complete wooden dining table (2-seater, 4-seater, or family 6-seater)
 * with table runner, warm glowing table lantern, plates, glasses, optional beach umbrella,
 * and sittable chairs properly facing the table.
 */
export function buildDiningTableSet(opts: {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  variant: '2_seater' | '4_seater' | 'family';
  withUmbrella?: boolean;
  chairStyle?: 'woven' | 'wood';
  ctx: RestaurantStructureContext;
}): THREE.Group {
  const {
    id,
    label,
    x,
    y,
    z,
    rotY = 0,
    variant,
    withUmbrella = false,
    chairStyle = 'woven',
    ctx,
  } = opts;
  const { mats, circleColliders, tableAnchors } = ctx;

  const root = new THREE.Group();
  root.name = `DiningTable_${id}`;

  const tableW = variant === 'family' ? 2.35 : variant === '4_seater' ? 1.25 : 0.92;
  const tableD = variant === 'family' ? 1.05 : variant === '4_seater' ? 1.25 : 0.88;
  const tableH = 0.76;

  const tableGroup = new THREE.Group();
  tableGroup.position.set(x, y, z);
  tableGroup.rotation.y = rotY;

  // Tabletop plank slab
  const top = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.075, tableD), mats.warmTimber);
  top.position.y = tableH;
  top.castShadow = true;
  top.receiveShadow = true;
  tableGroup.add(top);

  // Woven cream table runner
  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(tableW * 0.34, 0.012, tableD + 0.04),
    mats.creamFabric
  );
  runner.position.y = tableH + 0.042;
  tableGroup.add(runner);

  // Sturdy teak legs
  const lx = tableW * 0.42;
  const lz = tableD * 0.40;
  const legGeo = new THREE.BoxGeometry(0.085, tableH, 0.085);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, mats.darkTeak);
      leg.position.set(sx * lx, tableH * 0.5, sz * lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }
  }

  // Centerpiece warm lantern + small tropical flower bud vase
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.04, 10), mats.darkIron);
  lanternBase.position.set(0.12, tableH + 0.06, 0);
  tableGroup.add(lanternBase);
  const lanternGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 10), mats.warmLampGlow);
  lanternGlow.position.set(0.12, tableH + 0.14, 0);
  tableGroup.add(lanternGlow);

  // Decorative place settings (ceramic plates & water glasses)
  const plateGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.018, 12);
  const glassGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.09, 8);
  const placeOffsets: [number, number][] =
    variant === '2_seater'
      ? [[-0.28, 0], [0.28, 0]]
      : variant === '4_seater'
        ? [[0, -0.38], [0, 0.38], [-0.38, 0], [0.38, 0]]
        : [[-0.72, -0.32], [0, -0.32], [0.72, -0.32], [-0.72, 0.32], [0, 0.32], [0.72, 0.32]];

  for (const [px, pz] of placeOffsets) {
    const plate = new THREE.Mesh(plateGeo, mats.creamFabric);
    plate.position.set(px, tableH + 0.046, pz);
    tableGroup.add(plate);
    const glass = new THREE.Mesh(glassGeo, mats.glassMat);
    glass.position.set(px + 0.12, tableH + 0.085, pz * 0.85);
    tableGroup.add(glass);
  }

  // Optional Outdoor Cream Beach Umbrella (Reference 3 & 5)
  if (withUmbrella) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.55, 8), mats.darkTeak);
    pole.position.set(0, 1.28, 0);
    pole.castShadow = true;
    tableGroup.add(pole);

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.62, 0.50, 12), mats.creamFabric);
    canopy.position.set(0, 2.52, 0);
    canopy.castShadow = true;
    tableGroup.add(canopy);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.brassMetal);
    finial.position.set(0, 2.79, 0);
    tableGroup.add(finial);
  }

  root.add(tableGroup);

  // Register table anchor for 3D served dishes!
  tableAnchors.set(id, new THREE.Vector3(x, y + tableH + 0.04, z));

  // Collision around table core
  circleColliders.push({
    id: `col_table_${id}`,
    x,
    z,
    radius: variant === 'family' ? 1.05 : variant === '4_seater' ? 0.68 : 0.52,
  });

  // Helper to place chairs in table-local coordinates converted to world
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const addChair = (suffix: string, localX: number, localZ: number, localRotY: number) => {
    const wx = x + localX * cosR + localZ * sinR;
    const wz = z - localX * sinR + localZ * cosR;
    root.add(
      buildDiningChair(
        `${id}_${suffix}`,
        label,
        wx,
        y,
        wz,
        rotY + localRotY,
        id,
        chairStyle,
        ctx
      )
    );
  };

  if (variant === '2_seater') {
    addChair('c1', -0.78, 0, Math.PI * 0.5);
    addChair('c2', 0.78, 0, -Math.PI * 0.5);
  } else if (variant === '4_seater') {
    addChair('c1', 0, -0.94, 0);
    addChair('c2', 0, 0.94, Math.PI);
    addChair('c3', -0.94, 0, Math.PI * 0.5);
    addChair('c4', 0.94, 0, -Math.PI * 0.5);
  } else {
    // Family 6-seater: 3 chairs on each long side
    addChair('c1', -0.72, -0.86, 0);
    addChair('c2', 0.0, -0.86, 0);
    addChair('c3', 0.72, -0.86, 0);
    addChair('c4', -0.72, 0.86, Math.PI);
    addChair('c5', 0.0, 0.86, Math.PI);
    addChair('c6', 0.72, 0.86, Math.PI);
  }

  return root;
}

/**
 * Creates a warm glowing woven-rattan pendant lamp hanging from the timber rafters.
 */
function createWovenPendantLamp(mats: HarbourMaterialPalette, cordLen = 0.85): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, cordLen, 6), mats.darkIron);
  cord.position.y = -cordLen * 0.5;
  g.add(cord);

  // Bell-shaped woven rattan shade
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.30, 0.36, 12, 1, true),
    mats.warmTimber
  );
  shade.position.y = -cordLen - 0.14;
  g.add(shade);

  // Warm amber inner glow bulb
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mats.warmLampGlow);
  bulb.position.y = -cordLen - 0.18;
  g.add(bulb);

  return g;
}

/**
 * Creates a spinning tropical wood-blade ceiling fan.
 */
function createCeilingFan(mats: HarbourMaterialPalette): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), mats.darkIron);
  rod.position.y = -0.275;
  group.add(rod);

  const rotor = new THREE.Group();
  rotor.position.y = -0.58;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12), mats.brassMetal);
  rotor.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.18, 0.025, 0.88);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(bladeGeo, mats.darkTeak);
    const a = (i / 4) * Math.PI * 2;
    blade.position.set(Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52);
    blade.rotation.y = a;
    blade.rotation.x = 0.12;
    rotor.add(blade);
  }
  group.add(rotor);
  return { group, rotor };
}

/**
 * Creates a potted indoor/terrace tropical palm planter (Reference 3).
 */
export function createTropicalPlanter(mats: HarbourMaterialPalette, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.44, 12), mats.terracotta);
  pot.position.y = 0.22;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 10), mats.forestSoilPath);
  soil.position.y = 0.43;
  g.add(soil);

  const leafGeo = new THREE.PlaneGeometry(0.55, 0.72);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, mats.leafClusterCardMat);
    leaf.position.set(Math.cos(a) * 0.16, 0.72 + (i % 2) * 0.12, Math.sin(a) * 0.16);
    leaf.rotation.y = a;
    leaf.rotation.x = -0.35;
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Creates a warm deck or pathway lantern post (Reference 3).
 */
export function createDeckLanternPost(mats: HarbourMaterialPalette, height = 1.15): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 8), mats.darkIron);
  base.position.y = 0.07;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, height - 0.34, 8), mats.darkTeak);
  post.position.y = 0.14 + (height - 0.34) * 0.5;
  post.castShadow = true;
  g.add(post);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), mats.warmLampGlow);
  glass.position.y = height - 0.10;
  g.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), mats.darkIron);
  cap.position.y = height + 0.06;
  cap.rotation.y = Math.PI * 0.25;
  g.add(cap);
  return g;
}

// ============================================================================
// 1. MAIN RESTAURANT PAVILION (THATCHED ROOF, TEAK TRUSSES, RECEPTION & HALL)
// ============================================================================

export function buildMainRestaurantPavilion(
  centerX: number,
  floorY: number,
  centerZ: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, boxColliders, circleColliders, interactables, ceilingFans } = ctx;
  const g = new THREE.Group();
  g.name = 'BeachsideRestaurant_MainPavilion';

  const W = 13.6; // X: centerX - 6.8 .. centerX + 6.8
  const D = 9.8;  // Z: centerZ - 4.9 .. centerZ + 4.9
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const wallH = 3.65;
  const ridgeH = 6.25;

  // 1. Raised Stone Foundation & Warm Teak Plank Dining Floor
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.6, 1.4, D + 0.6),
    mats.stonePillar
  );
  foundation.position.set(centerX, floorY - 0.72, centerZ);
  foundation.receiveShadow = true;
  g.add(foundation);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), mats.dockTimber);
  floor.position.set(centerX, floorY - 0.05, centerZ);
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  // 2. Heavy Teak Structural Columns around Perimeter (Wide Open-Air Archways!)
  const colPositions: [number, number][] = [
    // Front (South / Ocean-facing) — wide open bays onto the deck
    [-halfW + 0.3, halfD - 0.25],
    [-2.4, halfD - 0.25],
    [2.4, halfD - 0.25],
    [halfW - 0.3, halfD - 0.25],
    // Rear (North / Kitchen-facing) — wide serving pass-through + open side entry
    [-halfW + 0.3, -halfD + 0.25],
    [-2.2, -halfD + 0.25],
    [2.2, -halfD + 0.25],
    [halfW - 0.3, -halfD + 0.25],
    // West Entrance side (generous 4.2m wide main entrance opening!)
    [-halfW + 0.3, -2.1],
    [-halfW + 0.3, 2.1],
    // East Side (open toward East Covered Pavilion!)
    [halfW - 0.3, -2.1],
    [halfW - 0.3, 2.1],
  ];

  const colGeo = new THREE.BoxGeometry(0.32, wallH, 0.32);
  const plinthGeo = new THREE.BoxGeometry(0.48, 0.55, 0.48);
  for (let i = 0; i < colPositions.length; i++) {
    const [ox, oz] = colPositions[i];
    const wx = centerX + ox;
    const wz = centerZ + oz;

    const plinth = new THREE.Mesh(plinthGeo, mats.stonePillar);
    plinth.position.set(wx, floorY + 0.275, wz);
    g.add(plinth);

    const col = new THREE.Mesh(colGeo, mats.darkTeak);
    col.position.set(wx, floorY + wallH * 0.5, wz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);

    circleColliders.push({ id: `col_br_col_${i}`, x: wx, z: wz, radius: 0.28 });
  }

  // Low knee-walls on corner bays only (keeping all central entrances wide open!)
  const addLowWall = (x: number, z: number, w: number, d: number, id: string) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, d), mats.stonePillar);
    wall.position.set(x, floorY + 0.46, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.08), mats.darkTeak);
    cap.position.set(x, floorY + 0.96, z);
    g.add(cap);
    boxColliders.push({
      id,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
    });
  };
  // North-West and North-East corner privacy walls (leaving center pass-through & east doorway open)
  addLowWall(centerX - 4.45, centerZ - halfD + 0.25, 4.1, 0.28, 'col_br_nw_wall');
  // West side flanking walls north & south of the 4.2m main entrance
  addLowWall(centerX - halfW + 0.3, centerZ - 3.45, 0.28, 2.4, 'col_br_w_wall_n');
  addLowWall(centerX - halfW + 0.3, centerZ + 3.45, 0.28, 2.4, 'col_br_w_wall_s');

  // 3. Exposed Teak Perimeter Tie Beams & King-Post Roof Trusses (Reference 3 & 5)
  const beamN = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.28, 0.28), mats.darkTeak);
  beamN.position.set(centerX, floorY + wallH, centerZ - halfD + 0.25);
  g.add(beamN);
  const beamS = beamN.clone();
  beamS.position.z = centerZ + halfD - 0.25;
  g.add(beamS);

  const beamW = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, D + 0.4), mats.darkTeak);
  beamW.position.set(centerX - halfW + 0.3, floorY + wallH, centerZ);
  g.add(beamW);
  const beamE = beamW.clone();
  beamE.position.x = centerX + halfW - 0.3;
  g.add(beamE);

  // 4 Exposed interior cross-trusses
  for (const tx of [-5.2, -1.8, 1.8, 5.2]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, D - 0.3), mats.darkTeak);
    tie.position.set(centerX + tx, floorY + wallH, centerZ);
    g.add(tie);

    const king = new THREE.Mesh(new THREE.BoxGeometry(0.20, ridgeH - wallH, 0.20), mats.darkTeak);
    king.position.set(centerX + tx, floorY + (wallH + ridgeH) * 0.5, centerZ);
    g.add(king);

    // Diagonal rafters
    const rafterLen = Math.hypot(halfD + 0.8, ridgeH - wallH);
    const rafterSlope = Math.atan2(ridgeH - wallH, halfD + 0.8);
    for (const sz of [-1, 1]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, rafterLen), mats.warmTimber);
      rafter.position.set(
        centerX + tx,
        floorY + (wallH + ridgeH) * 0.5,
        centerZ + sz * (halfD * 0.5 + 0.2)
      );
      rafter.rotation.x = sz * rafterSlope;
      g.add(rafter);
    }
  }

  // Ridge beam
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W + 1.6, 0.26, 0.26), mats.darkTeak);
  ridge.position.set(centerX, floorY + ridgeH, centerZ);
  g.add(ridge);

  // 4. Layered Tropical Thatched Gable-Hipped Roof with Generous Overhanging Eaves
  const roofSlopeLen = Math.hypot(halfD + 1.45, ridgeH - wallH + 0.4);
  const roofAngle = Math.atan2(ridgeH - wallH + 0.4, halfD + 1.45);
  for (const sz of [-1, 1]) {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(W + 2.4, 0.34, roofSlopeLen),
      mats.thatchRoof
    );
    slope.position.set(
      centerX,
      floorY + wallH + (ridgeH - wallH) * 0.5 + 0.14,
      centerZ + sz * (halfD * 0.5 + 0.35)
    );
    slope.rotation.x = sz * roofAngle;
    slope.castShadow = true;
    slope.receiveShadow = true;
    g.add(slope);
  }
  // Thatched ridge cap
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, W + 2.5, 8),
    mats.thatchRoof
  );
  ridgeCap.rotation.z = Math.PI * 0.5;
  ridgeCap.position.set(centerX, floorY + ridgeH + 0.32, centerZ);
  g.add(ridgeCap);

  // 5. Glowing Woven Pendant Lamps & 3 Rotating Ceiling Fans
  const lampSites: [number, number][] = [
    [-4.2, -2.0], [0.0, -2.0], [4.2, -2.0],
    [-4.2, 2.2], [0.0, 2.2], [4.2, 2.2],
  ];
  for (const [lx, lz] of lampSites) {
    const lamp = createWovenPendantLamp(mats, 0.92);
    lamp.position.set(centerX + lx, floorY + wallH + 0.1, centerZ + lz);
    g.add(lamp);
  }

  for (const fx of [-3.6, 0.0, 3.6]) {
    const fan = createCeilingFan(mats);
    fan.group.position.set(centerX + fx, floorY + ridgeH - 0.95, centerZ);
    g.add(fan.group);
    ceilingFans.push(fan.rotor);
  }

  // 6. Reception & Host Counter (just inside the West main entrance, north of walkway)
  const recX = centerX - 4.8;
  const recZ = centerZ - 2.6;
  const recGroup = new THREE.Group();
  recGroup.position.set(recX, floorY, recZ);

  const recBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.06, 0.78), mats.warmTimber);
  recBody.position.y = 0.53;
  recBody.castShadow = true;
  recBody.receiveShadow = true;
  recGroup.add(recBody);

  const recTop = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 0.88), mats.stonePillar);
  recTop.position.y = 1.10;
  recGroup.add(recTop);

  // Reception desk lamp & guest register book
  const deskLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.24, 10), mats.warmLampGlow);
  deskLamp.position.set(0.68, 1.26, 0);
  recGroup.add(deskLamp);
  const regBook = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.26), mats.darkTeak);
  regBook.position.set(-0.2, 1.16, 0.05);
  recGroup.add(regBook);

  tagHarbourInteractable(recGroup, 'br_reception');
  g.add(recGroup);
  boxColliders.push({
    id: 'col_br_reception',
    minX: recX - 1.15,
    maxX: recX + 1.15,
    minZ: recZ - 0.5,
    maxZ: recZ + 0.5,
  });
  interactables.push({
    id: 'br_reception',
    kind: 'br_reception',
    label: 'Restaurant Reception & Host Desk',
    actionVerb: 'Visit Host Counter',
    position: new THREE.Vector3(recX, floorY, recZ + 1.15),
    radius: 2.3,
  });

  // 7. Indoor Dining Furniture (Spacious Walkways Between All Tables!)
  // Two 4-Seater Tables in the sunlit south-central hall
  g.add(
    buildDiningTableSet({
      id: 'br_in_4s_west',
      label: 'Indoor Ocean-View Table (West)',
      x: centerX - 3.6,
      y: floorY,
      z: centerZ + 2.2,
      variant: '4_seater',
      chairStyle: 'woven',
      ctx,
    })
  );
  g.add(
    buildDiningTableSet({
      id: 'br_in_4s_center',
      label: 'Indoor Centerpiece Dining Table',
      x: centerX + 0.2,
      y: floorY,
      z: centerZ + 2.2,
      variant: '4_seater',
      chairStyle: 'wood',
      ctx,
    })
  );
  // One Family 6-Seater Dining Table on the east side of the hall
  g.add(
    buildDiningTableSet({
      id: 'br_in_family',
      label: 'Grand Family Dining Table',
      x: centerX + 4.0,
      y: floorY,
      z: centerZ + 1.5,
      rotY: Math.PI * 0.5,
      variant: 'family',
      chairStyle: 'woven',
      ctx,
    })
  );
  // Two 2-Seater Intimate Tables in the mid-north dining alcove
  g.add(
    buildDiningTableSet({
      id: 'br_in_2s_1',
      label: 'Cozy Indoor Two-Seater Table',
      x: centerX - 1.2,
      y: floorY,
      z: centerZ - 1.9,
      variant: '2_seater',
      chairStyle: 'wood',
      ctx,
    })
  );
  g.add(
    buildDiningTableSet({
      id: 'br_in_2s_2',
      label: 'Garden-View Two-Seater Table',
      x: centerX + 2.0,
      y: floorY,
      z: centerZ - 1.9,
      variant: '2_seater',
      chairStyle: 'woven',
      ctx,
    })
  );

  // Decorative Indoor Potted Palms at corners
  const planterOffsets: [number, number][] = [
    [-halfW + 0.9, halfD - 0.9],
    [halfW - 0.9, halfD - 0.9],
    [halfW - 0.9, -halfD + 0.9],
  ];
  planterOffsets.forEach(([px, pz], idx) => {
    const p = createTropicalPlanter(mats, 1.05);
    p.position.set(centerX + px, floorY, centerZ + pz);
    g.add(p);
    circleColliders.push({ id: `col_br_in_plant_${idx}`, x: centerX + px, z: centerZ + pz, radius: 0.42 });
  });

  return g;
}

// ============================================================================
// 2. REAR KITCHEN & SERVICE WING (MATCHING REFERENCE 3 EQUIPMENT)
// ============================================================================

export function buildKitchenServiceWing(
  centerX: number,
  floorY: number,
  centerZ: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, boxColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = 'BeachsideRestaurant_KitchenWing';

  const W = 11.4; // X: centerX - 5.7 .. centerX + 5.7
  const D = 5.4;  // Z: centerZ - 2.7 .. centerZ + 2.7 (connects seamlessly to Main Pavilion North edge!)
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const wallH = 3.2;

  // Stone foundation & interior tile floor
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 1.4, D + 0.4), mats.stonePillar);
  base.position.set(centerX, floorY - 0.72, centerZ);
  g.add(base);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), mats.interiorTile);
  floor.position.set(centerX, floorY - 0.04, centerZ);
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  // Solid back wall (North), West wall, and East wall (with wide 2.6m open passage on South-East side!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, 0.30), mats.stonePillar);
  backWall.position.set(centerX, floorY + wallH * 0.5, centerZ - halfD + 0.15);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);
  boxColliders.push({
    id: 'col_br_kit_north',
    minX: centerX - halfW,
    maxX: centerX + halfW,
    minZ: centerZ - halfD,
    maxZ: centerZ - halfD + 0.35,
  });

  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.30, wallH, D), mats.stonePillar);
  westWall.position.set(centerX - halfW + 0.15, floorY + wallH * 0.5, centerZ);
  westWall.castShadow = true;
  g.add(westWall);
  boxColliders.push({
    id: 'col_br_kit_west',
    minX: centerX - halfW,
    maxX: centerX - halfW + 0.35,
    minZ: centerZ - halfD,
    maxZ: centerZ + halfD,
  });

  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.30, wallH, D), mats.stonePillar);
  eastWall.position.set(centerX + halfW - 0.15, floorY + wallH * 0.5, centerZ);
  eastWall.castShadow = true;
  g.add(eastWall);
  boxColliders.push({
    id: 'col_br_kit_east',
    minX: centerX + halfW - 0.35,
    maxX: centerX + halfW,
    minZ: centerZ - halfD,
    maxZ: centerZ + halfD,
  });

  // Full overhanging thatched gable roof covering the entire rectangular kitchen wing
  const kitRidgeH = 2.05;
  const kitSlopeLen = Math.hypot(halfD + 1.05, kitRidgeH);
  const kitAngle = Math.atan2(kitRidgeH, halfD + 1.05);
  for (const sz of [-1, 1]) {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(W + 1.6, 0.28, kitSlopeLen),
      mats.thatchRoof
    );
    slope.position.set(
      centerX,
      floorY + wallH + kitRidgeH * 0.5 + 0.08,
      centerZ + sz * (halfD * 0.5 + 0.24)
    );
    slope.rotation.x = sz * kitAngle;
    slope.castShadow = true;
    slope.receiveShadow = true;
    g.add(slope);
  }
  const kitRidgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, W + 1.7, 8),
    mats.thatchRoof
  );
  kitRidgeCap.rotation.z = Math.PI * 0.5;
  kitRidgeCap.position.set(centerX, floorY + wallH + kitRidgeH + 0.16, centerZ);
  g.add(kitRidgeCap);

  // ---- KITCHEN EQUIPMENT ALONG NORTH BACK WALL (Reference 3) ----
  const eqZ = centerZ - halfD + 0.92;

  // 1. Stainless-Steel Commercial Cooking Station & Exhaust Hood
  const cookX = centerX - 3.6;
  const stove = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.90, 0.85), mats.chromeMetal);
  stove.position.set(cookX, floorY + 0.45, eqZ);
  stove.castShadow = true;
  g.add(stove);
  // 4 dark burners & steel stockpots
  for (const bx of [-0.65, -0.22, 0.22, 0.65]) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 10), mats.darkIron);
    burner.position.set(cookX + bx, floorY + 0.91, eqZ);
    g.add(burner);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.22, 12), mats.chromeMetal);
  pot.position.set(cookX - 0.42, floorY + 1.03, eqZ - 0.08);
  g.add(pot);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 0.96), mats.chromeMetal);
  hood.position.set(cookX, floorY + 2.25, eqZ);
  g.add(hood);

  // 2. Stainless-Steel Prep Table
  const prepX = centerX - 1.1;
  const prepTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.80), mats.chromeMetal);
  prepTop.position.set(prepX, floorY + 0.88, eqZ);
  g.add(prepTop);
  const prepShelf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.72), mats.chromeMetal);
  prepShelf.position.set(prepX, floorY + 0.28, eqZ);
  g.add(prepShelf);
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 6), mats.chromeMetal);
      leg.position.set(prepX + sx, floorY + 0.44, eqZ + sz);
      g.add(leg);
    }
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.035, 0.36), mats.warmTimber);
  board.position.set(prepX, floorY + 0.94, eqZ);
  g.add(board);

  // 3. Double-Door Commercial Refrigerator
  const fridgeX = centerX + 1.15;
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.08, 0.84), mats.chromeMetal);
  fridge.position.set(fridgeX, floorY + 1.04, eqZ);
  fridge.castShadow = true;
  g.add(fridge);
  for (const hx of [-0.08, 0.08]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.05), mats.darkIron);
    handle.position.set(fridgeX + hx, floorY + 1.18, eqZ + 0.44);
    g.add(handle);
  }

  // 4. Dishwashing Station & Utility Sink
  const sinkX = centerX + 3.25;
  const sinkUnit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.88, 0.80), mats.chromeMetal);
  sinkUnit.position.set(sinkX, floorY + 0.44, eqZ);
  g.add(sinkUnit);
  const faucet = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 10, Math.PI), mats.chromeMetal);
  faucet.position.set(sinkX, floorY + 1.12, eqZ - 0.22);
  g.add(faucet);

  // 5. Storage Rack & Waste Bin on East wall
  const rackX = centerX + 4.7;
  for (let s = 0; s < 4; s++) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.56), mats.chromeMetal);
    sh.position.set(rackX, floorY + 0.35 + s * 0.48, eqZ + 0.1);
    g.add(sh);
  }

  // Unified collider along North kitchen equipment line (leaves wide 2.6m central kitchen aisle!)
  boxColliders.push({
    id: 'col_br_kit_line',
    minX: centerX - 5.1,
    maxX: centerX + 5.2,
    minZ: eqZ - 0.52,
    maxZ: eqZ + 0.52,
  });

  // ---- SERVING PASS-THROUGH COUNTER & GLASS FOOD DISPLAY CABINET (South edge of Kitchen) ----
  const passZ = centerZ + halfD - 0.45;
  const passGroup = new THREE.Group();
  passGroup.position.set(centerX - 0.8, floorY, passZ);

  // Wooden base service counter (width 4.8m — leaves wide 3.2m open doorway on East side to walk into kitchen!)
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.96, 0.78), mats.warmTimber);
  counterBase.position.y = 0.48;
  counterBase.castShadow = true;
  passGroup.add(counterBase);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.07, 0.88), mats.stonePillar);
  counterTop.position.y = 0.99;
  passGroup.add(counterTop);

  // Glass-front Food Display Cabinet (Reference 3)
  const displayCase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.58, 0.62), mats.glassMat);
  displayCase.position.set(-1.1, 1.32, 0);
  passGroup.add(displayCase);
  const displayTray = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.48), mats.warmTimber);
  displayTray.position.set(-1.1, 1.16, 0);
  passGroup.add(displayTray);
  // Golden tropical pastries / dishes inside display
  for (let i = -2; i <= 2; i++) {
    const pastry = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mats.terracotta);
    pastry.scale.set(1.2, 0.55, 1.0);
    pastry.position.set(-1.1 + i * 0.28, 1.22, 0);
    passGroup.add(pastry);
  }

  // Stacked white ceramic plates & service tray on pass counter
  for (let p = 0; p < 4; p++) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.022, 12), mats.creamFabric);
    pl.position.set(1.3, 1.04 + p * 0.025, 0);
    passGroup.add(pl);
  }

  tagHarbourInteractable(passGroup, 'br_kitchen_counter');
  g.add(passGroup);

  boxColliders.push({
    id: 'col_br_pass_counter',
    minX: centerX - 0.8 - 2.45,
    maxX: centerX - 0.8 + 2.45,
    minZ: passZ - 0.46,
    maxZ: passZ + 0.46,
  });

  interactables.push({
    id: 'br_kitchen_counter',
    kind: 'br_kitchen_counter',
    label: "Chef's Serving Counter & Food Display",
    actionVerb: "View Chef's Kitchen Specials",
    position: new THREE.Vector3(centerX - 0.8, floorY, passZ + 1.1),
    radius: 2.5,
  });

  return g;
}

// ============================================================================
// 3. EAST COVERED DINING PAVILION (REFERENCE 2 RIGHT-SIDE THATCHED PAVILION)
// ============================================================================

export function buildSideDiningPavilion(
  centerX: number,
  floorY: number,
  centerZ: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders } = ctx;
  const g = new THREE.Group();
  g.name = 'BeachsideRestaurant_EastPavilion';

  const W = 6.6;
  const D = 6.2;
  const colH = 3.25;

  // 4 corner teak posts
  const corners: [number, number][] = [
    [-W * 0.46, -D * 0.46],
    [W * 0.46, -D * 0.46],
    [-W * 0.46, D * 0.46],
    [W * 0.46, D * 0.46],
  ];
  const colGeo = new THREE.BoxGeometry(0.26, colH, 0.26);
  corners.forEach(([ox, oz], idx) => {
    const col = new THREE.Mesh(colGeo, mats.darkTeak);
    col.position.set(centerX + ox, floorY + colH * 0.5, centerZ + oz);
    col.castShadow = true;
    g.add(col);
    circleColliders.push({ id: `col_br_epav_c${idx}`, x: centerX + ox, z: centerZ + oz, radius: 0.24 });
  });

  // Roof beams & thatched hipped roof
  const beamRing = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.22, D + 0.2), mats.darkTeak);
  beamRing.position.set(centerX, floorY + colH, centerZ);
  g.add(beamRing);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 4), mats.thatchRoof);
  roof.position.set(centerX, floorY + colH + 1.1, centerZ);
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  g.add(roof);

  // Hanging woven pendant lamps
  for (const lz of [-1.2, 1.2]) {
    const lamp = createWovenPendantLamp(mats, 0.72);
    lamp.position.set(centerX, floorY + colH, centerZ + lz);
    g.add(lamp);
  }

  // Two 4-Seater Ocean-Breeze Tables inside East Covered Pavilion
  g.add(
    buildDiningTableSet({
      id: 'br_epav_t1',
      label: 'East Pavilion Ocean Table (North)',
      x: centerX,
      y: floorY,
      z: centerZ - 1.55,
      variant: '4_seater',
      chairStyle: 'woven',
      ctx,
    })
  );
  g.add(
    buildDiningTableSet({
      id: 'br_epav_t2',
      label: 'East Pavilion Ocean Table (South)',
      x: centerX,
      y: floorY,
      z: centerZ + 1.55,
      variant: '4_seater',
      chairStyle: 'woven',
      ctx,
    })
  );

  return g;
}

// ============================================================================
// 4. PRIVATE THATCHED OCEAN-VIEW DINING CABANAS (REFERENCE 2 LEFT DECK)
// ============================================================================

export function buildPrivateDiningCabana(
  id: string,
  label: string,
  centerX: number,
  floorY: number,
  centerZ: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders } = ctx;
  const g = new THREE.Group();
  g.name = `BeachsideCabana_${id}`;

  const S = 3.2;
  const colH = 2.65;
  const postGeo = new THREE.BoxGeometry(0.18, colH, 0.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = centerX + sx * (S * 0.45);
      const pz = centerZ + sz * (S * 0.45);
      const post = new THREE.Mesh(postGeo, mats.darkTeak);
      post.position.set(px, floorY + colH * 0.5, pz);
      post.castShadow = true;
      g.add(post);
      circleColliders.push({ id: `col_${id}_p_${sx}_${sz}`, x: px, z: pz, radius: 0.18 });
    }
  }

  // Thatched pyramid roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.45, 4), mats.thatchRoof);
  roof.position.set(centerX, floorY + colH + 0.72, centerZ);
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  g.add(roof);

  // Warm pendant lamp inside cabana
  const lamp = createWovenPendantLamp(mats, 0.55);
  lamp.position.set(centerX, floorY + colH, centerZ);
  g.add(lamp);

  // Intimate 2-seater dining table inside cabana
  g.add(
    buildDiningTableSet({
      id: `${id}_table`,
      label,
      x: centerX,
      y: floorY,
      z: centerZ,
      variant: '2_seater',
      chairStyle: 'woven',
      ctx,
    })
  );

  return g;
}

// ============================================================================
// 5. CIRCULAR OUTDOOR BAR & PALM PLANTER (REFERENCE 2 CENTER DECK)
// ============================================================================

export function buildCircularOutdoorBar(
  centerX: number,
  floorY: number,
  centerZ: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables, tableAnchors } = ctx;
  const g = new THREE.Group();
  g.name = 'BeachsideRestaurant_CircularBar';

  // Circular teak bar counter ring
  const barOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.42, 1.04, 20), mats.warmTimber);
  barOuter.position.set(centerX, floorY + 0.52, centerZ);
  barOuter.castShadow = true;
  barOuter.receiveShadow = true;
  g.add(barOuter);

  const barTop = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.58, 0.08, 20), mats.stonePillar);
  barTop.position.set(centerX, floorY + 1.08, centerZ);
  g.add(barTop);

  // Central stone planter with lush tropical greenery rising from bar center
  const planter = createTropicalPlanter(mats, 1.45);
  planter.position.set(centerX, floorY + 1.08, centerZ);
  g.add(planter);

  // Tropical cocktail glasses on bar counter
  const glassGeo = new THREE.CylinderGeometry(0.04, 0.025, 0.14, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const gl = new THREE.Mesh(glassGeo, mats.glassMat);
    gl.position.set(centerX + Math.cos(a) * 1.32, floorY + 1.19, centerZ + Math.sin(a) * 1.32);
    g.add(gl);
  }

  tagHarbourInteractable(barOuter, 'br_outdoor_bar');
  tagHarbourInteractable(barTop, 'br_outdoor_bar');
  circleColliders.push({ id: 'col_br_circular_bar', x: centerX, z: centerZ, radius: 1.62 });
  tableAnchors.set('br_outdoor_bar', new THREE.Vector3(centerX, floorY + 1.13, centerZ + 1.35));

  interactables.push({
    id: 'br_outdoor_bar',
    kind: 'br_outdoor_bar',
    label: 'Circular Tropical Beach Bar',
    actionVerb: 'Order Tropical Refreshment',
    position: new THREE.Vector3(centerX, floorY, centerZ + 2.45),
    radius: 2.6,
  });

  // 4 Sittable Bar Stools around the circular bar
  const stoolAngles = [0.25, Math.PI * 0.5 + 0.25, Math.PI + 0.25, Math.PI * 1.5 + 0.25];
  stoolAngles.forEach((ang, idx) => {
    const sx = centerX + Math.sin(ang) * 2.02;
    const sz = centerZ + Math.cos(ang) * 2.02;
    g.add(
      buildDiningChair(
        `br_bar_stool_${idx}`,
        'Tropical Bar Stool',
        sx,
        floorY,
        sz,
        ang + Math.PI, // Facing inward toward bar counter!
        'br_outdoor_bar',
        'bar_stool',
        ctx
      )
    );
  });

  return g;
}

// ============================================================================
// 6. WOODEN SIGNBOARD & INTERACTIVE MENU STAND (REFERENCE 3)
// ============================================================================

export function buildRestaurantSignboard(
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders } = ctx;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Low stone planter base
  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.55, 0.68), mats.stonePillar);
  stoneBase.position.y = 0.275;
  stoneBase.castShadow = true;
  stoneBase.receiveShadow = true;
  g.add(stoneBase);

  // Two carved teak posts
  for (const px of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), mats.darkTeak);
    post.position.set(px, 1.25, 0);
    post.castShadow = true;
    g.add(post);
  }

  // Carved wooden signboard with "BEACHSIDE RESTAURANT" lettering
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.92, 0.12), mats.warmTimber);
  board.position.set(0, 1.55, 0);
  board.castShadow = true;
  g.add(board);

  const signTex = createTextSignTexture('BEACHSIDE', 'RESTAURANT', { bg: '#4b2f18', accent: '#f6d27a' });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.65,
    metalness: 0.05,
  });
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 0.80), signFaceMat);
  frontFace.position.set(0, 1.55, 0.068);
  g.add(frontFace);
  const backFace = frontFace.clone();
  backFace.position.z = -0.068;
  backFace.rotation.y = Math.PI;
  g.add(backFace);

  circleColliders.push({ id: 'col_br_signboard', x, z, radius: 1.15 });
  return g;
}

export function buildMenuStand(
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: RestaurantStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.08, 0.44), mats.warmTimber);
  pedestal.position.y = 0.54;
  pedestal.castShadow = true;
  g.add(pedestal);

  const lectin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.52), mats.darkTeak);
  lectin.position.set(0, 1.14, 0.02);
  lectin.rotation.x = 0.36;
  g.add(lectin);

  const menuTex = createTextSignTexture("TODAY'S MENU", 'TROPICAL CUISINE', { bg: '#3c2512', accent: '#f6d27a' });
  const menuMat = new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.6 });
  const menuPage = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42), menuMat);
  menuPage.position.set(0, 1.18, 0.04);
  menuPage.rotation.x = -Math.PI * 0.5 + 0.36;
  g.add(menuPage);

  tagHarbourInteractable(g, 'br_menu_stand');
  circleColliders.push({ id: 'col_br_menu_stand', x, z, radius: 0.45 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id: 'br_menu_stand',
    kind: 'br_menu_stand',
    label: 'Beachside Restaurant Menu Stand',
    actionVerb: 'Read Tropical Menu',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 0.95),
    radius: 2.1,
  });

  return g;
}

// ============================================================================
// 7. 3D SERVED FOOD & DRINK GENERATOR FOR INTERACTIVE DINING
// ============================================================================

export function createServedDishMesh(
  dishId: RestaurantDishId,
  mats: HarbourMaterialPalette
): THREE.Group {
  const g = new THREE.Group();
  g.name = `ServedDish_${dishId}`;

  if (dishId === 'tender_coconut') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x4f9436, roughness: 0.55 })
    );
    shell.scale.set(1.0, 1.12, 1.0);
    shell.position.y = 0.11;
    g.add(shell);
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.24, 6),
      mats.warmTimber
    );
    straw.position.set(0.03, 0.24, 0);
    straw.rotation.z = -0.28;
    g.add(straw);
    return g;
  }

  if (dishId === 'hibiscus_mocktail') {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.18, 12), mats.glassMat);
    glass.position.y = 0.09;
    g.add(glass);
    const drink = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.034, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0xff5b77, roughness: 0.2, emissive: 0x441018, emissiveIntensity: 0.25 })
    );
    drink.position.y = 0.085;
    g.add(drink);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.035, 8), mats.warmLampGlow);
    umbrella.position.set(0.04, 0.22, 0);
    umbrella.rotation.z = -0.35;
    g.add(umbrella);
    return g;
  }

  // Plated dishes (seafood_platter, fruit_bowl, coastal_curry)
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.025, 16), mats.creamFabric);
  plate.position.y = 0.015;
  g.add(plate);

  if (dishId === 'seafood_platter') {
    const foodMat = new THREE.MeshStandardMaterial({ color: 0xd97336, roughness: 0.45 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const item = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), foodMat);
      item.rotation.z = Math.PI * 0.5;
      item.rotation.y = a;
      item.position.set(Math.cos(a) * 0.06, 0.05, Math.sin(a) * 0.06);
      g.add(item);
    }
    const lime = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x6ec938, roughness: 0.5 })
    );
    lime.position.set(0, 0.055, 0);
    g.add(lime);
  } else if (dishId === 'fruit_bowl') {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.10, 0.09, 14), mats.warmTimber);
    bowl.position.y = 0.06;
    g.add(bowl);
    const colors = [0xffc938, 0xff6278, 0x72c83e, 0xff9a34];
    colors.forEach((hex, i) => {
      const a = (i / colors.length) * Math.PI * 2;
      const piece = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 8, 8),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 })
      );
      piece.position.set(Math.cos(a) * 0.055, 0.11, Math.sin(a) * 0.055);
      g.add(piece);
    });
  } else {
    // coastal_curry
    const curryBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.075, 12), mats.terracotta);
    curryBowl.position.set(-0.05, 0.06, 0);
    g.add(curryBowl);
    const curry = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: 0xd46a1e, roughness: 0.35 })
    );
    curry.position.set(-0.05, 0.095, 0);
    g.add(curry);
    const rice = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.78 })
    );
    rice.scale.set(1.0, 0.65, 1.0);
    rice.position.set(0.075, 0.05, 0.02);
    g.add(rice);
  }

  return g;
}
