import * as THREE from 'three';
import type { MansionMaterials } from './mansionMaterials';
import type { MansionInteractable } from './mansionTypes';

export interface MansionExpandedInteriorHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  tvOn: boolean;
  tvChannel: number;
  lightsOn: boolean;
  fansOn: boolean;
  toggleTv(): string;
  cycleTvChannel(): string;
  toggleLights(): string;
  toggleFans(): string;
  toggleAppliance(id: string): string;
  update(dt: number, elapsed: number): void;
  getSummary(): {
    bedrooms: number;
    groundFloorBedrooms: number;
    firstFloorBedrooms: number;
    bathrooms: number;
    attachedBathrooms: number;
    commonBathrooms: number;
    hasUpperBalcony: boolean;
  };
}

const MANSION_ORIGIN_X = -2;
const MANSION_ORIGIN_Y = 6.2;
const MANSION_ORIGIN_Z = -12;

export const MANSION_GROUND_FLOOR_Y = MANSION_ORIGIN_Y + 0.46; // 6.66
export const MANSION_FIRST_FLOOR_Y = MANSION_ORIGIN_Y + 5.98;  // 12.18 (aligns cleanly with porticoDeck at local y=5.95)

function createTvScreenCanvas(on: boolean, channel: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  if (!on) {
    ctx.fillStyle = '#0c0e16';
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(14, 14, 484, 260);
    ctx.fillStyle = '#3c4560';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SMART TV · STANDBY', 256, 152);
  } else {
    const channels = [
      { bg: ['#1a2d6b', '#522b7a'], title: 'SISHNA-WORLD LIVE', sub: 'Evening Coastal Palace Special ✨' },
      { bg: ['#0e4a5a', '#1b8a7a'], title: 'KERALA NATURE HD', sub: 'Backwaters & Western Ghats 🌿' },
      { bg: ['#4a1c40', '#b84266'], title: 'MELODY MUSIC TV', sub: 'Acoustic Evening Hits 🎵' },
      { bg: ['#162447', '#1f4068'], title: 'GALAXY EXPLORER', sub: 'Journey Across the Stars 🌌' },
    ];
    const ch = channels[channel % channels.length];
    const grad = ctx.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, ch.bg[0]);
    grad.addColorStop(1, ch.bg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(410, 82, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8dc';
    ctx.font = '800 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ch.title, 256, 134);
    ctx.fillStyle = '#e2ecff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(ch.sub, 256, 174);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(16, 236, 150, 34);
    ctx.fillStyle = '#ffe599';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`CH 0${(channel % channels.length) + 1} · HD`, 91, 258);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBedroomSuite(
  parent: THREE.Group,
  mats: MansionMaterials,
  interactables: MansionInteractable[],
  cfg: {
    id: string;
    name: string;
    floorLabel: string;
    localX: number;
    localY: number;
    localZ: number;
    bedColor: number;
    hasWardrobeLink?: boolean;
    bathOffsetX: number;
    bathOffsetZ: number;
    bathId: string;
    bathName: string;
  }
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(cfg.localX, cfg.localY, cfg.localZ);
  parent.add(g);

  const wx = MANSION_ORIGIN_X + cfg.localX;
  const wy = MANSION_ORIGIN_Y + cfg.localY;
  const wz = MANSION_ORIGIN_Z + cfg.localZ;

  // Bed frame + mattress + sheet + pillows
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.32, 2.5), mats.darkTimber);
  frame.position.set(0, 0.22, 0);
  frame.castShadow = true;
  g.add(frame);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 2.34), mats.cushionCream);
  mattress.position.set(0, 0.48, 0);
  g.add(mattress);

  const sheetMat = new THREE.MeshStandardMaterial({ color: cfg.bedColor, roughness: 0.72 });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 1.65), sheetMat);
  sheet.position.set(0, 0.59, 0.34);
  g.add(sheet);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.15, 0.16), mats.teakWood);
  headboard.position.set(0, 0.72, -1.2);
  g.add(headboard);

  for (const px of [-0.52, 0.52]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.42), mats.cushionCream);
    pillow.position.set(px, 0.68, -0.82);
    g.add(pillow);
  }

  // Bedside table + warm lamp
  const nightStand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.54), mats.teakWood);
  nightStand.position.set(1.52, 0.29, -0.85);
  g.add(nightStand);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 10), mats.lanternGlow);
  lampShade.position.set(1.52, 0.78, -0.85);
  g.add(lampShade);

  // Wardrobe / Cupboard
  const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.25, 0.64), mats.ivoryStucco);
  wardrobe.position.set(-1.75, 1.12, -0.9);
  wardrobe.castShadow = true;
  g.add(wardrobe);
  const mirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xd8ecff, metalness: 0.85, roughness: 0.12 })
  );
  mirror.position.set(-1.75, 1.22, -0.57);
  g.add(mirror);

  interactables.push({
    id: `${cfg.id}_bed`,
    kind: 'sit',
    label: `${cfg.name} Bed (${cfg.floorLabel})`,
    actionVerb: 'Rest on',
    position: new THREE.Vector3(wx, wy + 0.7, wz),
    radius: 3.1,
    seatPosition: new THREE.Vector3(wx, wy + 0.66, wz + 0.25),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(wx, wy, wz + 1.85),
  });

  interactables.push({
    id: `${cfg.id}_wardrobe`,
    kind: cfg.hasWardrobeLink ? 'wardrobe_open' : 'appliance_toggle',
    label: cfg.hasWardrobeLink ? "Sishna's Suite Wardrobe" : `${cfg.name} Cupboard`,
    actionVerb: cfg.hasWardrobeLink ? 'Open Wardrobe' : 'Open Cupboard',
    position: new THREE.Vector3(wx - 1.75, wy + 1.0, wz - 0.9),
    radius: 2.8,
  });

  // Attached Bathroom fixture group (toilet + flush, washbasin + tap, mirror, shower enclosure)
  addBathroomFixtures(
    parent,
    mats,
    interactables,
    cfg.bathId,
    cfg.bathName,
    cfg.localX + cfg.bathOffsetX,
    cfg.localY,
    cfg.localZ + cfg.bathOffsetZ
  );

  return g;
}

function addBathroomFixtures(
  parent: THREE.Group,
  mats: MansionMaterials,
  interactables: MansionInteractable[],
  id: string,
  name: string,
  localX: number,
  localY: number,
  localZ: number
): void {
  const g = new THREE.Group();
  g.position.set(localX, localY, localZ);
  parent.add(g);

  const wx = MANSION_ORIGIN_X + localX;
  const wy = MANSION_ORIGIN_Y + localY;
  const wz = MANSION_ORIGIN_Z + localZ;

  // Tiled bathroom floor pad
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xe2eef5, roughness: 0.25, metalness: 0.1 });
  const tileFloor = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.04, 2.4), tileMat);
  tileFloor.position.set(0, 0.02, 0);
  g.add(tileFloor);

  // Privacy low partition wall
  const partWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 2.3), mats.ivoryStucco);
  partWall.position.set(-1.22, 1.3, 0);
  g.add(partWall);

  // Toilet closet + flush tank
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.06 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.42, 12), porcelainMat);
  bowl.position.set(-0.62, 0.23, -0.72);
  g.add(bowl);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.2), porcelainMat);
  tank.position.set(-0.62, 0.62, -0.94);
  g.add(tank);

  // Washbasin + faucet + mirror
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.78, 0.48), mats.creamStone);
  vanity.position.set(0.32, 0.40, -0.88);
  g.add(vanity);
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8), mats.goldTrim);
  tap.position.set(0.32, 0.88, -0.98);
  g.add(tap);
  const mirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.92),
    new THREE.MeshStandardMaterial({ color: 0xdff2ff, metalness: 0.88, roughness: 0.1 })
  );
  mirror.position.set(0.32, 1.48, -1.10);
  g.add(mirror);

  // Glass Shower Stall
  const showerGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.1, 0.95),
    new THREE.MeshPhysicalMaterial({ color: 0xc2ecff, transparent: true, opacity: 0.34, roughness: 0.1 })
  );
  showerGlass.position.set(0.72, 1.06, 0.56);
  g.add(showerGlass);

  interactables.push({
    id: `${id}_use`,
    kind: 'bathroom_use',
    label: name,
    actionVerb: 'Use Bathroom',
    position: new THREE.Vector3(wx, wy + 0.9, wz),
    radius: 2.4,
  });
}

/**
 * Builds the Complete Two-Storey Sishna's Mansion Expanded Interior:
 * - Ground Floor: Living Hall (interactive Smart TV, sofas, cupboards, fan, lights),
 *   Kitchen (counters, cabinets, fridge, stove, sink), Dining Room (6 chairs + crockery),
 *   2 Ground-Floor Bedrooms (each with attached bathroom), 1 Common Bathroom, Study Nook, Grand Staircase.
 * - First Floor: Walkable Upper Gallery, 3 Upper-Floor Bedrooms (each with attached bathroom),
 *   Walkable Upper-Floor Balcony with railing, lounge chairs, plants, and open estate view.
 * Total: 5 Bedrooms, 6 Bathrooms (5 attached + 1 common).
 */
export function buildMansionExpandedInterior(
  mansionGroup: THREE.Group,
  mats: MansionMaterials,
  interactables: MansionInteractable[]
): MansionExpandedInteriorHandle {
  const group = new THREE.Group();
  group.name = 'MansionTwoStoreyExpandedInterior';
  mansionGroup.add(group);

  const walkTargets: THREE.Object3D[] = [];
  const fanRotors: THREE.Group[] = [];
  const interiorGlowMeshes: THREE.Mesh[] = [];
  const applianceOpenState = new Map<string, boolean>();

  let tvOn = true;
  let tvChannel = 0;
  let lightsOn = true;
  let fansOn = true;

  // =========================================================================
  // GROUND FLOOR (localY = 0.46 -> worldY = 6.66)
  // =========================================================================
  const gfY = 0.46;

  // --- 1. MAIN LIVING HALL: Large Interactive Smart TV + Console + Cupboards + Ceiling Fan ---
  const tvConsole = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 0.62), mats.darkTimber);
  tvConsole.position.set(-8.5, gfY + 0.31, 7.6);
  tvConsole.castShadow = true;
  group.add(tvConsole);

  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.82, 0.12), mats.darkIron);
  tvFrame.position.set(-8.5, gfY + 1.85, 7.72);
  group.add(tvFrame);

  let tvTex = createTvScreenCanvas(tvOn, tvChannel);
  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tvTex,
    emissive: 0xffffff,
    emissiveMap: tvTex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.62), tvScreenMat);
  tvScreen.position.set(-8.5, gfY + 1.85, 7.64);
  tvScreen.rotation.y = Math.PI;
  group.add(tvScreen);

  interactables.push({
    id: 'mansion_living_tv',
    kind: 'tv_interact',
    label: 'Living Hall Smart TV',
    actionVerb: 'Watch TV',
    position: new THREE.Vector3(MANSION_ORIGIN_X - 8.5, MANSION_GROUND_FLOOR_Y + 1.5, MANSION_ORIGIN_Z + 7.2),
    radius: 4.4,
  });

  // Living Hall Display Cupboard (interactive)
  const livingCupboard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.58), mats.teakWood);
  livingCupboard.position.set(-14.2, gfY + 1.1, 3.8);
  group.add(livingCupboard);
  interactables.push({
    id: 'mansion_living_cupboard',
    kind: 'appliance_toggle',
    label: 'Living Hall Display Cupboard',
    actionVerb: 'Open Cupboard',
    position: new THREE.Vector3(MANSION_ORIGIN_X - 14.0, MANSION_GROUND_FLOOR_Y + 1.0, MANSION_ORIGIN_Z + 3.8),
    radius: 3.0,
  });

  // Living Hall Light & Fan Wall Switch
  interactables.push({
    id: 'mansion_hall_controls',
    kind: 'light_fan_toggle',
    label: 'Living Hall Lights & Ceiling Fan',
    actionVerb: 'Toggle Lights / Fan',
    position: new THREE.Vector3(MANSION_ORIGIN_X - 4.8, MANSION_GROUND_FLOOR_Y + 1.2, MANSION_ORIGIN_Z + 4.8),
    radius: 3.4,
  });

  // Animated Ceiling Fans (Living Hall + Dining Room)
  for (const [fx, fz] of [
    [-8.5, 2.5],
    [8.2, 2.5],
  ]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8), mats.goldTrim);
    rod.position.set(fx, gfY + 4.85, fz);
    group.add(rod);
    const rotor = new THREE.Group();
    rotor.position.set(fx, gfY + 4.48, fz);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.04, 0.24), mats.teakWood);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.position.set(Math.cos((b * Math.PI) / 2) * 0.65, 0, Math.sin((b * Math.PI) / 2) * 0.65);
      rotor.add(blade);
    }
    group.add(rotor);
    fanRotors.push(rotor);
  }

  // --- 2. FAMILY KITCHEN (back-west: localX -14.5..-7.5, localZ -7.5..-2.0) ---
  const counterL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 0.85), mats.warmMarble);
  counterL.position.set(-11.4, gfY + 0.46, -7.4);
  group.add(counterL);

  const overheadCab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.85, 0.48), mats.ivoryStucco);
  overheadCab.position.set(-11.4, gfY + 2.35, -7.65);
  group.add(overheadCab);

  // Double-door Refrigerator
  const fridge = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 2.25, 0.88),
    new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.55, roughness: 0.24 })
  );
  fridge.position.set(-14.3, gfY + 1.12, -5.8);
  group.add(fridge);

  // Cooking Stove + Exhaust Chimney
  const stoveTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.68), mats.darkIron);
  stoveTop.position.set(-11.4, gfY + 0.95, -7.35);
  group.add(stoveTop);
  const chimney = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.95, 4), mats.darkIron);
  chimney.rotation.y = Math.PI / 4;
  chimney.position.set(-11.4, gfY + 2.55, -7.35);
  group.add(chimney);

  // Kitchen Sink & Tap
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.52), mats.darkIron);
  sinkBasin.position.set(-9.4, gfY + 0.94, -7.35);
  group.add(sinkBasin);
  const kitchenTap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 8), mats.goldTrim);
  kitchenTap.position.set(-9.4, gfY + 1.1, -7.58);
  group.add(kitchenTap);

  interactables.push(
    {
      id: 'mansion_kitchen_fridge',
      kind: 'kitchen_action',
      label: 'Kitchen Refrigerator',
      actionVerb: 'Open Fridge',
      position: new THREE.Vector3(MANSION_ORIGIN_X - 14.0, MANSION_GROUND_FLOOR_Y + 1.0, MANSION_ORIGIN_Z - 5.8),
      radius: 3.0,
    },
    {
      id: 'mansion_kitchen_stove',
      kind: 'kitchen_action',
      label: 'Kitchen Cooking Range',
      actionVerb: 'Prepare Tea / Snacks',
      position: new THREE.Vector3(MANSION_ORIGIN_X - 11.4, MANSION_GROUND_FLOOR_Y + 1.0, MANSION_ORIGIN_Z - 7.1),
      radius: 3.1,
    },
    {
      id: 'mansion_kitchen_sink',
      kind: 'kitchen_action',
      label: 'Kitchen Sink & Tap',
      actionVerb: 'Use Sink',
      position: new THREE.Vector3(MANSION_ORIGIN_X - 9.4, MANSION_GROUND_FLOOR_Y + 1.0, MANSION_ORIGIN_Z - 7.1),
      radius: 2.8,
    }
  );

  // --- 3. FORMAL DINING ROOM INTERACTION (East front) ---
  const crockeryCab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.15, 0.56), mats.darkTimber);
  crockeryCab.position.set(14.0, gfY + 1.08, 3.4);
  group.add(crockeryCab);
  interactables.push({
    id: 'mansion_dining_table',
    kind: 'dine',
    label: 'Formal Family Dining Table',
    actionVerb: 'Sit & Dine',
    position: new THREE.Vector3(MANSION_ORIGIN_X + 8.2, MANSION_GROUND_FLOOR_Y + 1.0, MANSION_ORIGIN_Z + 0.4),
    radius: 3.6,
    seatPosition: new THREE.Vector3(MANSION_ORIGIN_X + 8.2, MANSION_GROUND_FLOOR_Y + 0.62, MANSION_ORIGIN_Z + 1.6),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(MANSION_ORIGIN_X + 8.2, MANSION_GROUND_FLOOR_Y, MANSION_ORIGIN_Z + 2.8),
  });

  // --- 4. GROUND FLOOR BEDROOM 1 (Parents' Suite) + ATTACHED BATHROOM 1 ---
  addBedroomSuite(group, mats, interactables, {
    id: 'gf_bedroom_1',
    name: "Parents' Master Bedroom",
    floorLabel: 'Ground Floor',
    localX: 6.2,
    localY: gfY,
    localZ: -5.2,
    bedColor: 0xc9964e,
    bathOffsetX: 2.8,
    bathOffsetZ: -1.4,
    bathId: 'bath_attached_1',
    bathName: "Parents' Attached Bathroom",
  });

  // --- 5. GROUND FLOOR BEDROOM 2 (Guest Suite) + ATTACHED BATHROOM 2 ---
  addBedroomSuite(group, mats, interactables, {
    id: 'gf_bedroom_2',
    name: 'Garden Guest Bedroom',
    floorLabel: 'Ground Floor',
    localX: 12.2,
    localY: gfY,
    localZ: -5.2,
    bedColor: 0x6f9e86,
    bathOffsetX: 1.6,
    bathOffsetZ: 2.8,
    bathId: 'bath_attached_2',
    bathName: 'Guest Suite Attached Bathroom',
  });

  // --- 6. GROUND FLOOR COMMON BATHROOM (Bathroom #6 overall) ---
  addBathroomFixtures(
    group,
    mats,
    interactables,
    'bath_common_gf',
    'Ground-Floor Common Bathroom',
    -5.4,
    gfY,
    -6.4
  );

  // --- 7. GRAND STAIRCASE FLOOR TRANSITION (Ground Floor <-> First Floor) ---
  interactables.push({
    id: 'mansion_stairs_up',
    kind: 'floor_transition',
    label: 'Grand Staircase to First Floor',
    actionVerb: 'Go Upstairs',
    position: new THREE.Vector3(MANSION_ORIGIN_X, MANSION_GROUND_FLOOR_Y + 1.2, MANSION_ORIGIN_Z - 5.2),
    radius: 3.8,
  });

  // =========================================================================
  // FIRST FLOOR (localY = 5.98 -> worldY = 12.18)
  // =========================================================================
  const ffY = 5.98;

  // Walkable First-Floor Interior Slab + Balcony Access
  const upperFloorSlab = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.16, 13.8), mats.warmMarble);
  upperFloorSlab.position.set(0, ffY - 0.08, -0.4);
  upperFloorSlab.receiveShadow = true;
  group.add(upperFloorSlab);
  walkTargets.push(upperFloorSlab);

  // Walkable Upper-Floor Balcony Terrace Floor (over portico at localZ +6.5..+11.2)
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 4.6), mats.travertineDeck);
  balconyDeck.position.set(0, ffY - 0.06, 9.2);
  balconyDeck.receiveShadow = true;
  group.add(balconyDeck);
  walkTargets.push(balconyDeck);

  // Balcony Lounge Chairs & Flower Pots with open exterior view
  for (const bx of [-3.6, 3.6]) {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.45, 0.95), mats.teakWood);
    chair.position.set(bx, ffY + 0.24, 9.6);
    group.add(chair);
    const cush = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.85), mats.cushionCream);
    cush.position.set(bx, ffY + 0.50, 9.6);
    group.add(cush);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.48, 10), mats.creamStone);
    pot.position.set(bx * 1.38, ffY + 0.24, 10.75);
    group.add(pot);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), mats.flowerPink);
    bush.position.set(bx * 1.38, ffY + 0.65, 10.75);
    group.add(bush);
  }

  interactables.push({
    id: 'mansion_balcony_chair',
    kind: 'sit',
    label: 'Upper-Floor Balcony Lounge Chair',
    actionVerb: 'Sit & Enjoy View',
    position: new THREE.Vector3(MANSION_ORIGIN_X + 3.6, MANSION_FIRST_FLOOR_Y + 0.8, MANSION_ORIGIN_Z + 9.6),
    radius: 3.2,
    seatPosition: new THREE.Vector3(MANSION_ORIGIN_X + 3.6, MANSION_FIRST_FLOOR_Y + 0.56, MANSION_ORIGIN_Z + 9.6),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(MANSION_ORIGIN_X + 2.2, MANSION_FIRST_FLOOR_Y, MANSION_ORIGIN_Z + 9.2),
  });

  interactables.push({
    id: 'mansion_stairs_down',
    kind: 'floor_transition',
    label: 'Grand Staircase to Ground Floor',
    actionVerb: 'Go Downstairs',
    position: new THREE.Vector3(MANSION_ORIGIN_X, MANSION_FIRST_FLOOR_Y + 1.0, MANSION_ORIGIN_Z + 4.8),
    radius: 3.6,
  });

  // --- FIRST FLOOR BEDROOM 3: Sishna's Royal Suite + Attached Bathroom 3 ---
  addBedroomSuite(group, mats, interactables, {
    id: 'ff_bedroom_3',
    name: "Sishna's Royal Suite",
    floorLabel: 'First Floor',
    localX: -8.2,
    localY: ffY,
    localZ: 1.5,
    bedColor: 0xe68cb4,
    hasWardrobeLink: true,
    bathOffsetX: -1.8,
    bathOffsetZ: -4.2,
    bathId: 'bath_attached_3',
    bathName: "Sishna's Attached Bathroom",
  });

  // --- FIRST FLOOR BEDROOM 4: Sahishna's Cozy Suite + Attached Bathroom 4 ---
  addBedroomSuite(group, mats, interactables, {
    id: 'ff_bedroom_4',
    name: "Sahishna's Cozy Bedroom",
    floorLabel: 'First Floor',
    localX: 0.0,
    localY: ffY,
    localZ: -3.2,
    bedColor: 0x9c88e8,
    bathOffsetX: -3.6,
    bathOffsetZ: -1.6,
    bathId: 'bath_attached_4',
    bathName: "Sahishna's Attached Bathroom",
  });

  // --- FIRST FLOOR BEDROOM 5: Ocean-View Suite + Attached Bathroom 5 ---
  addBedroomSuite(group, mats, interactables, {
    id: 'ff_bedroom_5',
    name: 'Ocean-View Bedroom',
    floorLabel: 'First Floor',
    localX: 8.2,
    localY: ffY,
    localZ: 1.5,
    bedColor: 0x5ba8c8,
    bathOffsetX: 1.8,
    bathOffsetZ: -4.2,
    bathId: 'bath_attached_5',
    bathName: 'Ocean-View Attached Bathroom',
  });

  // Warm ambient interior ceiling globes (toggleable via Living Hall Lights)
  for (const [lx, ly, lz] of [
    [-8.5, gfY + 4.7, 2.5],
    [8.2, gfY + 4.7, 2.5],
    [-11.2, gfY + 4.7, -5.0],
    [0, ffY + 4.0, 0.5],
  ]) {
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      mats.lanternGlow.clone()
    );
    globe.position.set(lx, ly, lz);
    group.add(globe);
    interiorGlowMeshes.push(globe);
  }

  const refreshTvTexture = () => {
    const old = tvTex;
    tvTex = createTvScreenCanvas(tvOn, tvChannel);
    tvScreenMat.map = tvTex;
    tvScreenMat.emissiveMap = tvTex;
    tvScreenMat.emissiveIntensity = tvOn ? 0.72 : 0.08;
    tvScreenMat.needsUpdate = true;
    old.dispose();
  };

  return {
    group,
    walkTargets,
    get tvOn() {
      return tvOn;
    },
    get tvChannel() {
      return tvChannel;
    },
    get lightsOn() {
      return lightsOn;
    },
    get fansOn() {
      return fansOn;
    },
    toggleTv() {
      tvOn = !tvOn;
      refreshTvTexture();
      return tvOn ? '📺 Living Hall TV turned ON' : '📺 Living Hall TV turned OFF';
    },
    cycleTvChannel() {
      tvOn = true;
      tvChannel = (tvChannel + 1) % 4;
      refreshTvTexture();
      const names = ['Sishna-World Live', 'Kerala Nature HD', 'Melody Music TV', 'Galaxy Explorer'];
      return `📺 Watching Channel ${tvChannel + 1}: ${names[tvChannel]}`;
    },
    toggleLights() {
      lightsOn = !lightsOn;
      for (const m of interiorGlowMeshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        if ('emissiveIntensity' in mat) {
          mat.emissiveIntensity = lightsOn ? 1.0 : 0.08;
        }
      }
      return lightsOn ? '💡 Mansion interior lights switched ON' : '💡 Mansion interior lights switched OFF';
    },
    toggleFans() {
      fansOn = !fansOn;
      return fansOn ? '🌀 Ceiling fans switched ON' : '🌀 Ceiling fans switched OFF';
    },
    toggleAppliance(id: string) {
      const next = !(applianceOpenState.get(id) ?? false);
      applianceOpenState.set(id, next);
      if (id.includes('fridge')) {
        return next ? '🧊 Opened Refrigerator — fresh juice & fruit chilled inside!' : '🧊 Closed Refrigerator';
      }
      if (id.includes('stove')) {
        return '☕ Simmering aromatic Kerala masala tea & snacks safely on the range!';
      }
      if (id.includes('sink')) {
        return '🚰 Running fresh clean water at the sink.';
      }
      if (id.includes('bath')) {
        return '🚿 Refreshed at the bathroom — washbasin, shower & flush working cleanly.';
      }
      return next ? '🚪 Opened cupboard doors' : '🚪 Closed cupboard doors';
    },
    update(dt: number, _elapsed: number) {
      if (fansOn) {
        for (const r of fanRotors) {
          r.rotation.y += dt * 4.2;
        }
      }
    },
    getSummary() {
      return {
        bedrooms: 5,
        groundFloorBedrooms: 2,
        firstFloorBedrooms: 3,
        bathrooms: 6,
        attachedBathrooms: 5,
        commonBathrooms: 1,
        hasUpperBalcony: true,
      };
    },
  };
}
