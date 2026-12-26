import * as THREE from 'three';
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

/**
 * Shared polar-to-world coordinates matching crystalBeach.ts crescent geometry
 * (duplicated constants kept in sync to avoid circular import init issues).
 */
const CB_CENTER_X = -86.0;
const CB_CENTER_Z = -31.5;

function sampleShoreRadius(theta: number): number {
  const organic =
    Math.sin(theta * 2.0 + 0.4) * 1.15 +
    Math.cos(theta * 3.0 - 0.6) * 0.55;
  const bayPocket = Math.exp(-Math.pow((theta + 0.55) / 1.15, 2)) * 2.2;
  return 17.6 + bayPocket + organic;
}

function polarToBeach(theta: number, inlandDist: number): { x: number; z: number; faceBayRotY: number } {
  const r = sampleShoreRadius(theta) + inlandDist;
  const x = CB_CENTER_X + Math.cos(theta) * r;
  const z = CB_CENTER_Z + Math.sin(theta) * r;
  // Direction pointing from (x,z) toward bay center (-cos, -sin)
  const faceBayRotY = Math.atan2(-Math.cos(theta), -Math.sin(theta));
  return { x, z, faceBayRotY };
}

/**
 * Oriented walkable deck/floor pad for Crystal Beach structures so Sishna
 * can walk seamlessly from the promenade onto porches, decks, and pavilions.
 */
interface WalkablePad {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  floorY: number;
}

/**
 * Canonical placements for the 8 Crystal Beach Architectural Structures
 * matching the Architectural Reference Collage & Crystal Beach Aerial Map.
 */
export const CB_BUILDING_LAYOUT = {
  entranceArch: { x: -60.4, z: -22.8, rotY: 1.92, y: 1.44 },
  reception: { x: -53.8, z: -28.6, rotY: -1.36, y: 1.54, w: 7.4, d: 4.8 },
  changingRooms: { x: -53.2, z: -38.8, rotY: -1.66, y: 1.58, w: 6.8, d: 4.2 },
  toilets: { x: -59.8, z: -49.8, rotY: -0.92, y: 1.58, w: 6.2, d: 4.0 },
  restaurant: { x: -73.4, z: -59.2, rotY: -0.34, y: 1.56, w: 11.4, d: 6.4 },
  rentalKiosk: { x: -88.0, z: -60.0, rotY: 0.08, y: 1.52, w: 4.6, d: 3.4 },
  lifeguardTower: { ...polarToBeach(-0.32, 5.2), y: 0.72 },
  cabanas: [
    { ...polarToBeach(-0.62, 4.7), y: 0.68, id: 'cb_cabana_1', label: 'South-East Beach Cabana' },
    { ...polarToBeach(-1.05, 4.4), y: 0.64, id: 'cb_cabana_2', label: 'Central Crescent Cabana' },
    { ...polarToBeach(-1.78, 3.3), y: 0.56, id: 'cb_cabana_3', label: 'North-West Cove Cabana' },
  ],
};

const WALKABLE_PADS: WalkablePad[] = [
  // 1. Reception Pavilion stone floor + front connecting apron to promenade
  {
    id: 'pad_cb_reception',
    cx: CB_BUILDING_LAYOUT.reception.x,
    cz: CB_BUILDING_LAYOUT.reception.z,
    halfW: 3.9,
    halfD: 2.6,
    rotY: CB_BUILDING_LAYOUT.reception.rotY,
    floorY: CB_BUILDING_LAYOUT.reception.y,
  },
  {
    id: 'pad_cb_reception_apron',
    cx: -57.2,
    cz: -29.2,
    halfW: 2.6,
    halfD: 2.8,
    rotY: CB_BUILDING_LAYOUT.reception.rotY,
    floorY: 1.44,
  },
  // 2. Beachside Restaurant & Bar timber deck + front promenade bridge apron
  {
    id: 'pad_cb_restaurant',
    cx: CB_BUILDING_LAYOUT.restaurant.x,
    cz: CB_BUILDING_LAYOUT.restaurant.z,
    halfW: 5.9,
    halfD: 3.5,
    rotY: CB_BUILDING_LAYOUT.restaurant.rotY,
    floorY: CB_BUILDING_LAYOUT.restaurant.y,
  },
  {
    id: 'pad_cb_restaurant_apron',
    cx: -72.2,
    cz: -55.2,
    halfW: 3.4,
    halfD: 2.2,
    rotY: CB_BUILDING_LAYOUT.restaurant.rotY,
    floorY: 1.46,
  },
  // 3. Changing Rooms front porch & outdoor shower deck
  {
    id: 'pad_cb_changing_porch',
    cx: -56.2,
    cz: -38.6,
    halfW: 2.2,
    halfD: 4.0,
    rotY: CB_BUILDING_LAYOUT.changingRooms.rotY,
    floorY: 1.48,
  },
  // 4. Toilets front stone porch connecting to promenade
  {
    id: 'pad_cb_toilets_porch',
    cx: -62.2,
    cz: -47.8,
    halfW: 3.2,
    halfD: 2.2,
    rotY: CB_BUILDING_LAYOUT.toilets.rotY,
    floorY: 1.48,
  },
  // 5. Rental Kiosk front apron connecting to north promenade
  {
    id: 'pad_cb_rental_apron',
    cx: -87.6,
    cz: -57.4,
    halfW: 3.6,
    halfD: 2.4,
    rotY: CB_BUILDING_LAYOUT.rentalKiosk.rotY,
    floorY: 1.42,
  },
];

/**
 * Checks whether (x, z) is on any Crystal Beach building deck, porch, or connecting apron
 * and returns its exact walkable floor elevation.
 */
export function sampleCrystalBeachBuildingWalkableY(x: number, z: number): number | null {
  for (let i = 0; i < WALKABLE_PADS.length; i++) {
    const p = WALKABLE_PADS[i];
    const dx = x - p.cx;
    const dz = z - p.cz;
    const c = Math.cos(-p.rotY);
    const s = Math.sin(-p.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD) {
      return p.floorY;
    }
  }
  return null;
}

/**
 * Returns true if (x, z) falls inside a Crystal Beach building's roof/floor clearance
 * so natural vegetation avoids poking through roofs or decks.
 */
export function isInsideCrystalBeachBuildingFootprint(x: number, z: number): boolean {
  const checks: [number, number, number][] = [
    [CB_BUILDING_LAYOUT.reception.x, CB_BUILDING_LAYOUT.reception.z, 5.2],
    [CB_BUILDING_LAYOUT.changingRooms.x, CB_BUILDING_LAYOUT.changingRooms.z, 4.8],
    [CB_BUILDING_LAYOUT.toilets.x, CB_BUILDING_LAYOUT.toilets.z, 4.4],
    [CB_BUILDING_LAYOUT.restaurant.x, CB_BUILDING_LAYOUT.restaurant.z, 7.2],
    [CB_BUILDING_LAYOUT.rentalKiosk.x, CB_BUILDING_LAYOUT.rentalKiosk.z, 4.2],
    [CB_BUILDING_LAYOUT.entranceArch.x, CB_BUILDING_LAYOUT.entranceArch.z, 3.0],
    [CB_BUILDING_LAYOUT.lifeguardTower.x, CB_BUILDING_LAYOUT.lifeguardTower.z, 2.8],
  ];
  for (const [bx, bz, r] of checks) {
    if (Math.hypot(x - bx, z - bz) < r) return true;
  }
  return false;
}

export function getCrystalBeachBuildingZoneName(x: number, z: number): string | null {
  if (Math.hypot(x - CB_BUILDING_LAYOUT.entranceArch.x, z - CB_BUILDING_LAYOUT.entranceArch.z) <= 4.2) {
    return 'Crystal Beach · Entrance Archway';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.reception.x, z - CB_BUILDING_LAYOUT.reception.z) <= 5.5) {
    return 'Crystal Beach · Reception & Info Pavilion';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.restaurant.x, z - CB_BUILDING_LAYOUT.restaurant.z) <= 7.2) {
    return 'Crystal Beach · Beachside Restaurant & Bar';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.changingRooms.x, z - CB_BUILDING_LAYOUT.changingRooms.z) <= 5.0) {
    return 'Crystal Beach · Changing Rooms & Showers';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.toilets.x, z - CB_BUILDING_LAYOUT.toilets.z) <= 4.6) {
    return 'Crystal Beach · Beach Washrooms';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.lifeguardTower.x, z - CB_BUILDING_LAYOUT.lifeguardTower.z) <= 4.0) {
    return 'Crystal Beach · Lifeguard Tower';
  }
  if (Math.hypot(x - CB_BUILDING_LAYOUT.rentalKiosk.x, z - CB_BUILDING_LAYOUT.rentalKiosk.z) <= 4.8) {
    return 'Crystal Beach · Equipment Rental Kiosk';
  }
  for (const cab of CB_BUILDING_LAYOUT.cabanas) {
    if (Math.hypot(x - cab.x, z - cab.z) <= 3.2) {
      return `Crystal Beach · ${cab.label}`;
    }
  }
  return null;
}

// =========================================================================
// PROCEDURAL PBR TEXTURES & SIGNAGE FOR CRYSTAL BEACH ARCHITECTURE
// =========================================================================

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createBambooTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c9a66b';
  ctx.fillRect(0, 0, 256, 256);
  const stalks = 12;
  const sw = 256 / stalks;
  for (let i = 0; i < stalks; i++) {
    const x = i * sw;
    const g = ctx.createLinearGradient(x, 0, x + sw, 0);
    g.addColorStop(0, '#7d5c32');
    g.addColorStop(0.28, '#cfa96c');
    g.addColorStop(0.55, '#e2c287');
    g.addColorStop(0.85, '#a88148');
    g.addColorStop(1, '#5e4220');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, sw, 256);
    // Horizontal bamboo nodes
    const nodeY = ((i * 53 + 29) % 180) + 32;
    ctx.fillStyle = 'rgba(65, 42, 18, 0.55)';
    ctx.fillRect(x, nodeY, sw, 4);
    ctx.fillStyle = 'rgba(250, 232, 185, 0.35)';
    ctx.fillRect(x, nodeY + 4, sw, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRattanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#b98f58';
  ctx.fillRect(0, 0, 256, 256);
  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const even = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = even ? '#d5af76' : '#966d3c';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      ctx.strokeStyle = 'rgba(66, 44, 20, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createCrystalBeachSignTexture(
  title: string,
  subtitle?: string,
  opts?: { bg?: string; text?: string; border?: string; withPalm?: boolean; w?: number; h?: number }
): THREE.CanvasTexture {
  const w = opts?.w ?? 512;
  const h = opts?.h ?? 160;
  const [c, ctx] = makeCanvas(w, h);

  // Carved warm teak wood background with grain
  ctx.fillStyle = opts?.bg ?? '#4a2b14';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,165,0.06)' : 'rgba(25,12,4,0.12)';
    ctx.fillRect(0, (i / 48) * h, w, 2);
  }

  ctx.strokeStyle = opts?.border ?? '#e8c476';
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  if (opts?.withPalm) {
    // Circular coastal palm emblem on left or top
    const cx = 66;
    const cy = h * 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#155c7a';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f4d37e';
    ctx.stroke();

    ctx.strokeStyle = '#fff0be';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 22);
    ctx.quadraticCurveTo(cx, cy + 2, cx + 4, cy - 10);
    ctx.stroke();
    const fronds = [[-22, -4], [-18, -16], [0, -20], [18, -14], [22, -2]];
    ctx.lineWidth = 3;
    for (const [fx, fy] of fronds) {
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 10);
      ctx.quadraticCurveTo(cx + 4 + fx * 0.55, cy - 12 + fy * 0.85, cx + 4 + fx, cy - 10 + fy);
      ctx.stroke();
    }
  }

  ctx.fillStyle = opts?.text ?? '#fff6e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textCenterX = opts?.withPalm ? w * 0.56 : w * 0.5;
  const maxW = opts?.withPalm ? w - 140 : w - 44;
  ctx.font = `bold ${Math.round(h * 0.34)}px Georgia, serif`;
  ctx.fillText(title, textCenterX, subtitle ? h * 0.42 : h * 0.52, maxW);

  if (subtitle) {
    ctx.fillStyle = '#f3d485';
    ctx.font = `600 ${Math.round(h * 0.16)}px sans-serif`;
    ctx.fillText(subtitle, textCenterX, h * 0.74, maxW);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChalkboardRentalTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.fillStyle = '#1e2c33';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#7c4c26';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 370);

  ctx.fillStyle = '#f8e4a0';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('RENTALS', 128, 56);

  ctx.strokeStyle = 'rgba(248,228,160,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 76);
  ctx.lineTo(220, 76);
  ctx.stroke();

  const items = [
    '• SURFBOARDS',
    '• KAYAKS',
    '• PADDLE BOARDS',
    '• SNORKEL GEAR',
    '• BEACH CHAIRS',
    '• UMBRELLAS',
  ];
  ctx.fillStyle = '#eef8ff';
  ctx.font = '600 19px sans-serif';
  ctx.textAlign = 'left';
  items.forEach((line, i) => {
    ctx.fillText(line, 34, 122 + i * 38);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPictogramPlaqueTexture(symbol: 'shower' | 'restroom', bgHex = '#19668c'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f4ead8';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 116, 116);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  if (symbol === 'shower') {
    ctx.beginPath();
    ctx.moveTo(36, 102);
    ctx.lineTo(36, 34);
    ctx.quadraticCurveTo(36, 22, 54, 22);
    ctx.lineTo(78, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(80, 32, 12, Math.PI, 0, true);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(68 + i * 8, 48);
      ctx.lineTo(66 + i * 8, 66);
      ctx.stroke();
    }
  } else {
    // Classic clean icon pair
    ctx.beginPath();
    ctx.arc(46, 36, 10, 0, Math.PI * 2);
    ctx.arc(82, 36, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(38, 52, 16, 38);
    ctx.beginPath();
    ctx.moveTo(82, 50);
    ctx.lineTo(68, 90);
    ctx.lineTo(96, 90);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPalmEmblemTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#145a78';
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#e7c16c';
  ctx.stroke();

  // Warm sunlit horizon
  ctx.beginPath();
  ctx.arc(128, 152, 60, Math.PI, 0);
  ctx.fillStyle = 'rgba(255, 214, 124, 0.35)';
  ctx.fill();

  // Palm silhouette
  ctx.strokeStyle = '#fff2c4';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(122, 206);
  ctx.quadraticCurveTo(128, 148, 138, 106);
  ctx.stroke();

  const fronds = [[-64, -10], [-52, -40], [-8, -54], [48, -42], [64, -8], [38, 18]];
  ctx.lineWidth = 8;
  for (const [fx, fy] of fronds) {
    ctx.beginPath();
    ctx.moveTo(138, 106);
    ctx.quadraticCurveTo(138 + fx * 0.55, 102 + fy * 0.85, 138 + fx, 106 + fy);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// REUSABLE ARCHITECTURAL HELPERS (THATCH ROOFS, COLUMNS, LANTERNS, PLANTS)
// =========================================================================

interface CrystalBeachLocalMats {
  bamboo: THREE.MeshStandardMaterial;
  rattan: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  coastalTeal: THREE.MeshStandardMaterial;
  coralRed: THREE.MeshStandardMaterial;
  sunYellow: THREE.MeshStandardMaterial;
  sandBeigeFabric: THREE.MeshStandardMaterial;
  cbSignMat: THREE.MeshStandardMaterial;
  rentalSignMat: THREE.MeshStandardMaterial;
  chalkboardMat: THREE.MeshStandardMaterial;
  palmEmblemMat: THREE.MeshStandardMaterial;
  showerPlaqueMat: THREE.MeshStandardMaterial;
  restroomPlaqueMat: THREE.MeshStandardMaterial;
  safetyBoardMat: THREE.MeshStandardMaterial;
  towelMats: THREE.MeshStandardMaterial[];
  surfboardMats: THREE.MeshStandardMaterial[];
}

function createLocalMaterials(): CrystalBeachLocalMats {
  const bambooTex = createBambooTexture();
  const rattanTex = createRattanTexture();
  const cbSignTex = createCrystalBeachSignTexture('CRYSTAL BEACH', 'PARADISE ISLAND', {
    withPalm: true,
  });
  const rentalSignTex = createCrystalBeachSignTexture('RENTALS', 'SURF • KAYAK • SNORKEL', {
    bg: '#144c6e',
    border: '#f2cf78',
  });
  const chalkboardTex = createChalkboardRentalTexture();
  const palmEmblemTex = createPalmEmblemTexture();
  const showerPlaqueTex = createPictogramPlaqueTexture('shower');
  const restroomPlaqueTex = createPictogramPlaqueTexture('restroom');
  const safetyBoardTex = createCrystalBeachSignTexture('BEACH SAFETY', 'SWIM WITHIN BAY • CALM WATERS', {
    bg: '#164b68',
    border: '#ffcf54',
    w: 512,
    h: 224,
  });

  return {
    bamboo: new THREE.MeshStandardMaterial({
      map: bambooTex,
      bumpMap: bambooTex,
      bumpScale: 0.035,
      roughness: 0.72,
      metalness: 0.04,
    }),
    rattan: new THREE.MeshStandardMaterial({
      map: rattanTex,
      bumpMap: rattanTex,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.02,
    }),
    plasterWall: new THREE.MeshStandardMaterial({
      color: 0xeae0cc,
      roughness: 0.88,
      metalness: 0.02,
    }),
    coastalTeal: new THREE.MeshStandardMaterial({
      color: 0x1c8ea8,
      roughness: 0.74,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    coralRed: new THREE.MeshStandardMaterial({
      color: 0xd95642,
      roughness: 0.76,
      metalness: 0.04,
    }),
    sunYellow: new THREE.MeshStandardMaterial({
      color: 0xf4c430,
      roughness: 0.68,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    sandBeigeFabric: new THREE.MeshStandardMaterial({
      color: 0xf2e6cf,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    cbSignMat: new THREE.MeshStandardMaterial({ map: cbSignTex, roughness: 0.56, metalness: 0.06 }),
    rentalSignMat: new THREE.MeshStandardMaterial({ map: rentalSignTex, roughness: 0.5, metalness: 0.08 }),
    chalkboardMat: new THREE.MeshStandardMaterial({ map: chalkboardTex, roughness: 0.85, metalness: 0.02 }),
    palmEmblemMat: new THREE.MeshStandardMaterial({
      map: palmEmblemTex,
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
    showerPlaqueMat: new THREE.MeshStandardMaterial({ map: showerPlaqueTex, roughness: 0.45 }),
    restroomPlaqueMat: new THREE.MeshStandardMaterial({ map: restroomPlaqueTex, roughness: 0.45 }),
    safetyBoardMat: new THREE.MeshStandardMaterial({ map: safetyBoardTex, roughness: 0.52 }),
    towelMats: [
      new THREE.MeshStandardMaterial({ color: 0x25a9b8, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xeb7a5c, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xf4c85a, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x3b7cb8, roughness: 0.9 }),
    ],
    surfboardMats: [
      new THREE.MeshStandardMaterial({ color: 0x1ea8c4, roughness: 0.32, metalness: 0.08 }),
      new THREE.MeshStandardMaterial({ color: 0xf0a63a, roughness: 0.32, metalness: 0.08 }),
      new THREE.MeshStandardMaterial({ color: 0xe65b4c, roughness: 0.32, metalness: 0.08 }),
      new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.35, metalness: 0.06 }),
    ],
  };
}

/**
 * Builds a realistic hipped thatched roof with overhanging eaves, layered thatch skirt,
 * ridge beam cap, and exposed dark-teak underside rafters.
 */
function createHippedThatchRoof(
  width: number,
  depth: number,
  height: number,
  mats: HarbourMaterialPalette,
  overhang = 0.85
): THREE.Group {
  const roof = new THREE.Group();
  const rw = width + overhang * 2;
  const rd = depth + overhang * 2;
  const ridgeHalf = Math.max(0.25, (rw - rd * 0.72) * 0.5);

  // Custom hipped roof geometry with proper UVs
  const hw = rw * 0.5;
  const hd = rd * 0.5;
  const rh = ridgeHalf;
  const verts = new Float32Array([
    // Front slope (+Z)
    -hw, 0, hd,   hw, 0, hd,   rh, height, 0,
    -hw, 0, hd,   rh, height, 0,  -rh, height, 0,
    // Back slope (-Z)
    hw, 0, -hd,  -hw, 0, -hd,  -rh, height, 0,
    hw, 0, -hd,  -rh, height, 0,   rh, height, 0,
    // Left hip (-X)
    -hw, 0, -hd, -hw, 0, hd,   -rh, height, 0,
    // Right hip (+X)
    hw, 0, hd,    hw, 0, -hd,   rh, height, 0,
  ]);
  const uvs = new Float32Array([
    0, 0, 3, 0, 2.4, 2,   0, 0, 2.4, 2, 0.6, 2,
    0, 0, 3, 0, 2.4, 2,   0, 0, 2.4, 2, 0.6, 2,
    0, 0, 2, 0, 1, 2,
    0, 0, 2, 0, 1, 2,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  const shell = new THREE.Mesh(geo, mats.thatchRoof);
  shell.castShadow = true;
  shell.receiveShadow = true;
  roof.add(shell);

  // Thick shaggy thatch eave fascia skirt around the perimeter
  const eaveH = 0.24;
  const fEave = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.14, eaveH, 0.18), mats.thatchRoof);
  fEave.position.set(0, -eaveH * 0.35, hd - 0.04);
  const bEave = fEave.clone();
  bEave.position.z = -hd + 0.04;
  const lEave = new THREE.Mesh(new THREE.BoxGeometry(0.18, eaveH, rd + 0.14), mats.thatchRoof);
  lEave.position.set(-hw + 0.04, -eaveH * 0.35, 0);
  const rEave = lEave.clone();
  rEave.position.x = hw - 0.04;
  roof.add(fEave, bEave, lEave, rEave);

  // Dark teak underside ceiling frame & exposed rafters
  const ringF = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.18, 0.18), mats.darkTeak);
  ringF.position.set(0, 0.02, depth * 0.5);
  const ringB = ringF.clone();
  ringB.position.z = -depth * 0.5;
  const ringL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, depth + 0.2), mats.darkTeak);
  ringL.position.set(-width * 0.5, 0.02, 0);
  const ringR = ringL.clone();
  ringR.position.x = width * 0.5;
  roof.add(ringF, ringB, ringL, ringR);

  // Woven ridge cap beam
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, rh * 2 + 0.4, 8),
    mats.darkTeak
  );
  ridgeCap.rotation.z = Math.PI / 2;
  ridgeCap.position.set(0, height + 0.02, 0);
  roof.add(ridgeCap);

  return roof;
}

/**
 * Teak-wood column with natural-stone plinth base and rope-lashing collar at the top.
 */
function createTeakStoneColumn(
  totalHeight: number,
  mats: HarbourMaterialPalette,
  opts?: { stoneBaseH?: number; radius?: number }
): THREE.Group {
  const g = new THREE.Group();
  const stoneH = opts?.stoneBaseH ?? 0.62;
  const r = opts?.radius ?? 0.13;

  if (stoneH > 0) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 3.4, stoneH, r * 3.4), mats.stonePillar);
    base.position.y = stoneH * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 3.8, 0.08, r * 3.8), mats.plazaStone);
    cap.position.y = stoneH + 0.04;
    g.add(cap);
  }

  const colH = Math.max(0.5, totalHeight - stoneH);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, colH, 10), mats.darkTeak);
  shaft.position.y = stoneH + colH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Decorative rope lashing collar near beam joint
  const rope = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, 0.042, 6, 12), mats.ropeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = totalHeight - 0.18;
  g.add(rope);

  return g;
}

/** Warm woven-rattan hanging pendant lantern (zero extra PointLights for 60fps shader stability!). */
function createRattanPendantLamp(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  dropLen = 0.55
): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dropLen, 6), mats.ropeMat);
  cord.position.y = -dropLen * 0.5;
  g.add(cord);

  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.30, 10, 1, true), localMats.rattan);
  shade.position.y = -dropLen - 0.12;
  g.add(shade);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.warmLampGlow);
  bulb.position.y = -dropLen - 0.16;
  g.add(bulb);
  return g;
}

/** Potted tropical palm in terracotta planter. */
function createPottedTropicalPlant(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.44, 10), mats.terracotta);
  pot.position.y = 0.22;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 10), mats.darkTeak);
  soil.position.y = 0.43;
  g.add(soil);

  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), mats.tropicalBushMat);
  bush.scale.set(1.1, 1.35, 1.1);
  bush.position.y = 0.72;
  g.add(bush);

  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), mats.leafClusterCardMat);
  leaf.position.y = 0.88;
  g.add(leaf);
  const leaf2 = leaf.clone();
  leaf2.rotation.y = Math.PI / 2;
  g.add(leaf2);

  return g;
}

/** Lifebuoy ring (orange with 4 white bands). */
function createLifebuoyRing(mats: HarbourMaterialPalette, radius = 0.32): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.24, 8, 18), mats.lifeRingOrange);
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, radius * 0.28, 8),
      mats.lifeRingWhite
    );
    band.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    band.rotation.z = a;
    g.add(band);
  }
  return g;
}

/** Transforms local (lx, lz) into world (x, z) for a rotated building group. */
function localToWorldXZ(
  cx: number,
  cz: number,
  rotY: number,
  lx: number,
  lz: number
): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// =========================================================================
// 8 ARCHITECTURAL STRUCTURES
// =========================================================================

/** #8. BEACH ENTRANCE STRUCTURE (Teak-wood archway with stone bases, palm emblem & warm lanterns) */
function buildBeachEntranceArchway(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.entranceArch;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_EntranceArchway';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  const spanHalf = 2.15;
  for (const side of [-1, 1]) {
    const px = side * spanHalf;
    // Deep-grounded natural stone pillar base
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.2, 0.92), mats.stonePillar);
    stoneBase.position.set(px, 0.45, 0);
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;
    g.add(stoneBase);

    const stoneCap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 1.06), mats.plazaStone);
    stoneCap.position.set(px, 1.56, 0);
    g.add(stoneCap);

    // Heavy teak upright log column
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 2.55, 12), mats.darkTeak);
    col.position.set(px, 2.82, 0);
    col.castShadow = true;
    g.add(col);

    // Rope-wrapped collar
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 12), mats.ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(px, 3.65, 0);
    g.add(rope);

    // Diagonal knee brace supporting main lintel
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.16), mats.darkTeak);
    brace.position.set(px - side * 0.42, 3.32, 0);
    brace.rotation.z = side * 0.72;
    g.add(brace);

    // Warm iron wall lantern mounted on both sides of the stone pillar
    for (const zSide of [-1, 1]) {
      const lHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.18), mats.darkIron);
      lHousing.position.set(px, 1.12, zSide * 0.50);
      g.add(lHousing);
      const lGlow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.14), mats.warmLampGlow);
      lGlow.position.set(px, 1.12, zSide * 0.52);
      g.add(lGlow);
    }

    // Pillar collider (leaves central 3.5m archway completely open!)
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, px, 0);
    circleColliders.push({ id: `col_cb_arch_pillar_${side > 0 ? 'r' : 'l'}`, x: wx, z: wz, radius: 0.58 });
  }

  // Heavy upper teak crossbeam lintel with protruding ends
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(spanHalf * 2 + 1.4, 0.44, 0.42), mats.darkTeak);
  mainBeam.position.set(0, 3.85, 0);
  mainBeam.castShadow = true;
  g.add(mainBeam);

  // Secondary lower timber beam
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(spanHalf * 2 + 0.6, 0.22, 0.28), mats.warmTimber);
  lowerBeam.position.set(0, 3.36, 0);
  g.add(lowerBeam);

  // Double-sided "CRYSTAL BEACH" carved sign board
  const signGeo = new THREE.BoxGeometry(3.55, 0.66, 0.12);
  const signMesh = new THREE.Mesh(signGeo, [
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    localMats.cbSignMat,
    localMats.cbSignMat,
  ]);
  signMesh.position.set(0, 3.86, 0.22);
  g.add(signMesh);
  const signBack = signMesh.clone();
  signBack.position.z = -0.22;
  g.add(signBack);

  // Circular carved palm emblem medallion crowning the archway center
  const emblemDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 20), mats.darkTeak);
  emblemDisc.rotation.x = Math.PI / 2;
  emblemDisc.position.set(0, 4.55, 0);
  g.add(emblemDisc);

  const emblemFaceF = new THREE.Mesh(new THREE.CircleGeometry(0.49, 20), localMats.palmEmblemMat);
  emblemFaceF.position.set(0, 4.55, 0.08);
  g.add(emblemFaceF);
  const emblemFaceB = emblemFaceF.clone();
  emblemFaceB.rotation.y = Math.PI;
  emblemFaceB.position.z = -0.08;
  g.add(emblemFaceB);

  return g;
}

/** #1. BEACH RECEPTION & INFORMATION PAVILION */
function buildReceptionPavilion(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.reception;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_ReceptionPavilion';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  // Raised stone foundation plinth extending below terrain so zero floating
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.4, 1.4, cfg.d + 0.4), mats.stonePillar);
  plinth.position.y = -0.7;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Walkable stone-tiled pavilion floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.12, cfg.d), mats.plazaStone);
  floor.position.y = -0.04;
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  // Front stone connecting apron toward promenade
  const apron = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.8), mats.coastalPathStone);
  apron.position.set(0, -0.09, cfg.d * 0.5 + 1.3);
  apron.receiveShadow = true;
  tagHarbourWalkable(apron);
  g.add(apron);

  // 8 perimeter teak columns with natural-stone bases
  const colPositions: [number, number][] = [
    [-3.3, -2.0], [-1.1, -2.0], [1.1, -2.0], [3.3, -2.0],
    [-3.3, 2.0], [3.3, 2.0],
    [-3.3, 0], [3.3, 0],
  ];
  colPositions.forEach(([cx, cz], idx) => {
    const col = createTeakStoneColumn(3.15, mats, { stoneBaseH: 0.68, radius: 0.14 });
    col.position.set(cx, 0, cz);
    g.add(col);
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, cx, cz);
    circleColliders.push({ id: `col_cb_rec_col_${idx}`, x: wx, z: wz, radius: 0.34 });
  });

  // Low rear decorative stone-and-bamboo half-wall behind desk
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.25, 0.26), mats.stonePillar);
  rearWall.position.set(0, 0.625, -2.0);
  g.add(rearWall);
  const rearBamboo = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.5, 0.14), localMats.bamboo);
  rearBamboo.position.set(0, 2.0, -2.0);
  g.add(rearBamboo);

  // Grand Hipped Thatch Roof + Front Gable Signage Pediment
  const roof = createHippedThatchRoof(cfg.w, cfg.d, 2.15, mats, 0.95);
  roof.position.y = 3.12;
  g.add(roof);

  // Prominent "CRYSTAL BEACH" front sign + palm emblem
  const frontSign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.72, 0.14), [
    mats.darkTeak, mats.darkTeak, mats.darkTeak, mats.darkTeak,
    localMats.cbSignMat, mats.darkTeak,
  ]);
  frontSign.position.set(0, 3.25, cfg.d * 0.5 + 0.65);
  g.add(frontSign);

  // Central Teak Reception Counter (interactive!)
  const deskGroup = new THREE.Group();
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 0.82), mats.warmTimber);
  deskBody.position.set(0, 0.51, -0.55);
  deskBody.castShadow = true;
  deskBody.receiveShadow = true;
  deskGroup.add(deskBody);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.10, 0.98), mats.darkTeak);
  deskTop.position.set(0, 1.06, -0.55);
  deskGroup.add(deskTop);

  // Rattan front accent panels on reception desk
  const deskFront = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 0.06), localMats.rattan);
  deskFront.position.set(0, 0.52, -0.12);
  deskGroup.add(deskFront);

  // Welcome folder & tropical vase on counter
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.28, 8), mats.terracotta);
  vase.position.set(-1.1, 1.24, -0.52);
  deskGroup.add(vase);
  const brochureStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.16), localMats.sandBeigeFabric);
  brochureStand.position.set(0.95, 1.20, -0.46);
  deskGroup.add(brochureStand);

  tagHarbourInteractable(deskGroup, 'cb_reception_counter');
  g.add(deskGroup);

  // Counter colliders
  for (const dx of [-1.05, 0, 1.05]) {
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, dx, -0.55);
    circleColliders.push({ id: `col_cb_rec_desk_${dx}`, x: wx, z: wz, radius: 0.62 });
  }

  // 3 warm hanging rattan pendant lamps
  for (const lx of [-1.8, 0, 1.8]) {
    const lamp = createRattanPendantLamp(mats, localMats, 0.52);
    lamp.position.set(lx, 3.08, 0.2);
    g.add(lamp);
  }

  // Potted tropical plants flanking front entrance
  for (const sx of [-2.4, 2.4]) {
    const plant = createPottedTropicalPlant(mats);
    plant.position.set(sx, 0, cfg.d * 0.5 + 0.35);
    g.add(plant);
  }

  const [ix, iz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, 0, 0.95);
  interactables.push({
    id: 'cb_reception_counter',
    kind: 'cb_reception',
    label: 'Crystal Beach Reception & Info',
    actionVerb: 'Visit Reception Desk',
    position: new THREE.Vector3(ix, cfg.y, iz),
    radius: 2.6,
  });

  return g;
}

/** #2. BEACHSIDE RESTAURANT & BAR */
function buildBeachsideRestaurantBar(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.restaurant;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_RestaurantAndBar';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  // Deep stone-and-timber foundation skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.5, 1.8, cfg.d + 0.5), mats.stonePillar);
  skirt.position.y = -0.92;
  skirt.receiveShadow = true;
  g.add(skirt);

  // Expansive walkable teak-plank deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.14, cfg.d), mats.dockTimber);
  deck.position.y = -0.05;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Broad front steps & promenade apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 2.6), mats.dockTimber);
  apron.position.set(0, -0.09, cfg.d * 0.5 + 1.1);
  apron.receiveShadow = true;
  tagHarbourWalkable(apron);
  g.add(apron);

  // 10 perimeter teak columns on stone plinths
  const colPts: [number, number][] = [
    [-5.2, -2.8], [-2.6, -2.8], [0, -2.8], [2.6, -2.8], [5.2, -2.8],
    [-5.2, 2.8], [-2.2, 2.8], [2.2, 2.8], [5.2, 2.8],
    [-5.2, 0], [5.2, 0],
  ];
  colPts.forEach(([cx, cz], i) => {
    const col = createTeakStoneColumn(3.35, mats, { stoneBaseH: 0.55, radius: 0.14 });
    col.position.set(cx, 0, cz);
    g.add(col);
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, cx, cz);
    circleColliders.push({ id: `col_cb_rest_col_${i}`, x: wx, z: wz, radius: 0.32 });
  });

  // Rope-and-post perimeter railings along side & front-outer edges (leaving center 4.4m entry wide open!)
  const addRopeSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (const ry of [0.46, 0.84]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6), mats.ropeMat);
      rope.position.set(midX, ry, midZ);
      rope.rotation.set(Math.PI / 2, 0, -ang);
      g.add(rope);
    }
  };
  addRopeSegment(-5.2, 2.8, -2.2, 2.8);
  addRopeSegment(2.2, 2.8, 5.2, 2.8);
  addRopeSegment(-5.2, -2.8, -5.2, 2.8);
  addRopeSegment(5.2, -2.8, 5.2, 2.8);

  // Two-tier multi-gable tropical thatched roof (matching Architecture Collage #2!)
  const mainRoof = createHippedThatchRoof(cfg.w, cfg.d, 2.2, mats, 1.05);
  mainRoof.position.y = 3.30;
  g.add(mainRoof);

  // Upper clerestory ventilation thatch gable crown
  const upperRoof = createHippedThatchRoof(cfg.w * 0.56, cfg.d * 0.44, 1.25, mats, 0.55);
  upperRoof.position.y = 4.72;
  g.add(upperRoof);

  // 6 warm hanging woven rattan pendant lamps
  for (const lx of [-3.8, -1.9, 0, 1.9, 3.8]) {
    const lamp = createRattanPendantLamp(mats, localMats, 0.62);
    lamp.position.set(lx, 3.24, 0.5);
    g.add(lamp);
  }

  // Long Tropical Bar Counter at rear-center (interactive!)
  const barGroup = new THREE.Group();
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.05, 0.92), localMats.bamboo);
  barBase.position.set(0, 0.525, -1.65);
  barBase.castShadow = true;
  barGroup.add(barBase);

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.11, 1.12), mats.darkTeak);
  barTop.position.set(0, 1.10, -1.65);
  barGroup.add(barTop);

  // Back-bar shelving with colorful tropical bottles/glasses
  const backShelf = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.1, 0.35), mats.darkTeak);
  backShelf.position.set(0, 1.05, -2.65);
  barGroup.add(backShelf);
  const bottleColors = [0x38d8c8, 0xf2b840, 0xe85a4a, 0x74d858, 0xf6e6b4];
  for (let b = 0; b < 10; b++) {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.28, 7),
      new THREE.MeshStandardMaterial({ color: bottleColors[b % bottleColors.length], roughness: 0.22, metalness: 0.1 })
    );
    bottle.position.set(-2.0 + b * 0.44, 1.48 + (b % 2) * 0.42, -2.54);
    barGroup.add(bottle);
  }

  // 3 bar stools in front of bar
  for (const sx of [-1.5, 0, 1.5]) {
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.68, 8), mats.darkTeak);
    stoolLeg.position.set(sx, 0.34, -0.78);
    barGroup.add(stoolLeg);
    const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.08, 12), localMats.rattan);
    stoolSeat.position.set(sx, 0.70, -0.78);
    barGroup.add(stoolSeat);
  }

  tagHarbourInteractable(barGroup, 'cb_restaurant_bar');
  g.add(barGroup);

  for (const bx of [-2.0, -0.7, 0.7, 2.0]) {
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, bx, -1.65);
    circleColliders.push({ id: `col_cb_bar_${bx}`, x: wx, z: wz, radius: 0.68 });
  }

  const [barIx, barIz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, 0, -0.05);
  interactables.push({
    id: 'cb_restaurant_bar',
    kind: 'cb_restaurant',
    label: 'Beachside Restaurant & Bar',
    actionVerb: 'Order Tropical Refreshments',
    position: new THREE.Vector3(barIx, cfg.y, barIz),
    radius: 2.6,
  });

  // 4 Wooden Dining Table Sets (with 4 interactive chairs!)
  const tablePositions: [number, number, string][] = [
    [-3.5, 1.0, 'cb_dine_1'],
    [3.5, 1.0, 'cb_dine_2'],
    [-3.5, -0.9, 'cb_dine_3'],
    [3.5, -0.9, 'cb_dine_4'],
  ];

  tablePositions.forEach(([tx, tz, id], idx) => {
    const tbl = new THREE.Group();
    tbl.position.set(tx, 0, tz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.92), mats.warmTimber);
    top.position.y = 0.76;
    top.castShadow = true;
    tbl.add(top);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.74, 8), mats.darkTeak);
    ped.position.y = 0.37;
    tbl.add(ped);

    // 2 dining chairs facing the table
    for (const side of [-1, 1]) {
      const ch = new THREE.Group();
      ch.position.set(side * 0.78, 0, 0);
      ch.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), localMats.rattan);
      seat.position.y = 0.45;
      ch.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.06), mats.darkTeak);
      back.position.set(0, 0.70, -0.20);
      ch.add(back);
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.18, 0.18]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), mats.darkTeak);
          leg.position.set(lx, 0.22, lz);
          ch.add(leg);
        }
      }
      if (side === -1) {
        tagHarbourInteractable(ch, id);
      }
      tbl.add(ch);
    }

    g.add(tbl);
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, tx, tz);
    circleColliders.push({ id: `col_cb_table_${idx}`, x: wx, z: wz, radius: 0.78 });

    // Interactive seat on the -X chair
    const [sx, sz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, tx - 0.78, tz);
    const [ex, ez] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, tx - 1.45, tz + 0.45);
    interactables.push({
      id,
      kind: 'sit',
      label: `Restaurant Table ${idx + 1}`,
      actionVerb: 'Sit & Dine',
      position: new THREE.Vector3(ex, cfg.y, ez),
      radius: 1.9,
      seatPosition: new THREE.Vector3(sx, cfg.y + 0.04, sz),
      seatRotationY: cfg.rotY + Math.PI / 2,
      exitPosition: new THREE.Vector3(ex, cfg.y, ez),
    });
  });

  // Tropical planters at front corners
  for (const px of [-2.5, 2.5]) {
    const plant = createPottedTropicalPlant(mats);
    plant.position.set(px, 0, cfg.d * 0.5 + 0.2);
    g.add(plant);
  }

  return g;
}

/** #3. BEACH CHANGING ROOMS & SHOWERS */
function buildChangingRoomsShowers(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[],
  boxColliders: HarbourBoxCollider[],
  interactables: HarbourInteractable[],
  doors: HarbourDoorController[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.changingRooms;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_ChangingRoomsAndShowers';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  // Stone foundation & front porch
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.4, 1.5, cfg.d + 1.6), mats.stonePillar);
  foundation.position.set(0, -0.76, 0.55);
  foundation.receiveShadow = true;
  g.add(foundation);

  const porch = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.2, 0.12, 1.6), mats.plazaStone);
  porch.position.set(0, -0.04, cfg.d * 0.5 + 0.55);
  porch.receiveShadow = true;
  tagHarbourWalkable(porch);
  g.add(porch);

  // Two-tone coastal walls: natural stacked stone lower half + warm plaster upper half
  const stoneLower = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 1.25, cfg.d), mats.stonePillar);
  stoneLower.position.y = 0.625;
  stoneLower.castShadow = true;
  stoneLower.receiveShadow = true;
  g.add(stoneLower);

  const plasterUpper = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.08, 1.65, cfg.d - 0.08), localMats.plasterWall);
  plasterUpper.position.y = 2.05;
  plasterUpper.castShadow = true;
  g.add(plasterUpper);

  // Corner & divider teak timber framing posts
  for (const cx of [-cfg.w * 0.5, 0, cfg.w * 0.5]) {
    for (const cz of [-cfg.d * 0.5, cfg.d * 0.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.95, 0.24), mats.darkTeak);
      post.position.set(cx, 1.48, cz);
      g.add(post);
    }
  }

  // Two detailed wooden doors (Left & Right changing bays, Left door openable!)
  for (const [idx, dx] of ([-1.35, 1.35] as const).entries()) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.28, 0.22), mats.darkTeak);
    frame.position.set(dx, 1.14, cfg.d * 0.5 + 0.02);
    g.add(frame);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(dx - 0.48, 0, cfg.d * 0.5 + 0.08);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.14, 0.09), mats.warmTimber);
    doorLeaf.position.set(0.48, 1.07, 0);
    doorLeaf.castShadow = true;
    doorPivot.add(doorLeaf);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6), mats.brassMetal);
    handle.position.set(0.84, 1.02, 0.08);
    doorPivot.add(handle);

    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), localMats.showerPlaqueMat);
    plaque.position.set(0.48, 1.56, 0.06);
    doorPivot.add(plaque);

    g.add(doorPivot);

    if (idx === 0) {
      const doorId = 'cb_changing_door_left';
      tagHarbourInteractable(doorPivot, doorId);
      const [dwx, dwz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, dx, cfg.d * 0.5 + 0.75);
      const dummyCol: HarbourBoxCollider = {
        id: `col_${doorId}`,
        minX: dwx - 0.1,
        maxX: dwx + 0.1,
        minZ: dwz - 0.1,
        maxZ: dwz + 0.1,
        enabled: false,
      };
      boxColliders.push(dummyCol);
      const ctrl: HarbourDoorController = {
        id: doorId,
        pivotLeft: doorPivot,
        isOpen: false,
        openProgress: 0,
        collider: dummyCol,
        maxAngle: -1.35,
      };
      doors.push(ctrl);
      interactables.push({
        id: doorId,
        kind: 'door',
        label: 'Changing Room Door',
        actionVerb: 'Open Changing Room',
        position: new THREE.Vector3(dwx, cfg.y, dwz),
        radius: 2.1,
        isOpen: false,
        onToggle: (open) => {
          ctrl.isOpen = open;
        },
      });
    }
  }

  // Hipped thatched roof overhanging front porch
  const roof = createHippedThatchRoof(cfg.w, cfg.d + 1.0, 1.95, mats, 0.85);
  roof.position.set(0, 2.86, 0.25);
  g.add(roof);

  // Attached Outdoor Beach Rinse Shower on right side (+X)
  const showerGroup = new THREE.Group();
  showerGroup.position.set(cfg.w * 0.5 + 0.85, 0, 0.5);
  const deckPad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.10, 1.3), mats.dockTimber);
  deckPad.position.y = 0.05;
  showerGroup.add(deckPad);
  const sPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.16), mats.darkTeak);
  sPost.position.set(-0.45, 1.18, 0);
  showerGroup.add(sPost);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8), mats.chromeMetal);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(-0.18, 2.18, 0);
  showerGroup.add(pipe);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 10), mats.chromeMetal);
  head.position.set(0.06, 2.12, 0);
  showerGroup.add(head);
  tagHarbourInteractable(showerGroup, 'cb_outdoor_shower');
  g.add(showerGroup);

  const [shX, shZ] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, cfg.w * 0.5 + 0.85, 1.45);
  interactables.push({
    id: 'cb_outdoor_shower',
    kind: 'cb_shower',
    label: 'Outdoor Beach Shower',
    actionVerb: 'Rinse Off Saltwater',
    position: new THREE.Vector3(shX, cfg.y, shZ),
    radius: 2.1,
  });

  // Potted plants
  for (const px of [-2.8, 2.8]) {
    const p = createPottedTropicalPlant(mats);
    p.position.set(px, 0, cfg.d * 0.5 + 0.9);
    g.add(p);
  }

  // Solid building body colliders
  for (const ox of [-2.2, 0, 2.2]) {
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, ox, 0);
    circleColliders.push({ id: `col_cb_changing_${ox}`, x: wx, z: wz, radius: 1.95 });
  }

  return g;
}

/** #4. BEACH TOILETS & WASHROOMS */
function buildToiletsWashrooms(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.toilets;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_ToiletsAndWashrooms';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.4, 1.5, cfg.d + 1.4), mats.stonePillar);
  foundation.position.set(0, -0.76, 0.45);
  foundation.receiveShadow = true;
  g.add(foundation);

  const porch = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.2, 0.12, 1.4), mats.plazaStone);
  porch.position.set(0, -0.04, cfg.d * 0.5 + 0.45);
  porch.receiveShadow = true;
  tagHarbourWalkable(porch);
  g.add(porch);

  const stoneLower = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 1.32, cfg.d), mats.stonePillar);
  stoneLower.position.y = 0.66;
  stoneLower.castShadow = true;
  g.add(stoneLower);

  const plasterUpper = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.08, 1.55, cfg.d - 0.08), localMats.plasterWall);
  plasterUpper.position.y = 2.08;
  plasterUpper.castShadow = true;
  g.add(plasterUpper);

  for (const cx of [-cfg.w * 0.5, 0, cfg.w * 0.5]) {
    for (const cz of [-cfg.d * 0.5, cfg.d * 0.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.88, 0.22), mats.darkTeak);
      post.position.set(cx, 1.44, cz);
      g.add(post);
    }
  }

  // Two wooden washroom doors + blue/white restroom plaques + warm wall sconces
  for (const dx of [-1.25, 1.25]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.22, 0.20), mats.darkTeak);
    frame.position.set(dx, 1.11, cfg.d * 0.5 + 0.02);
    g.add(frame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.10, 0.08), mats.warmTimber);
    door.position.set(dx, 1.05, cfg.d * 0.5 + 0.08);
    g.add(door);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), localMats.restroomPlaqueMat);
    plaque.position.set(dx, 1.56, cfg.d * 0.5 + 0.14);
    g.add(plaque);
  }

  const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mats.warmLampGlow);
  sconce.position.set(0, 2.22, cfg.d * 0.5 + 0.16);
  g.add(sconce);

  const roof = createHippedThatchRoof(cfg.w, cfg.d + 0.9, 1.85, mats, 0.85);
  roof.position.set(0, 2.84, 0.2);
  g.add(roof);

  for (const px of [-2.4, 2.4]) {
    const plant = createPottedTropicalPlant(mats);
    plant.position.set(px, 0, cfg.d * 0.5 + 0.8);
    g.add(plant);
  }

  for (const ox of [-1.9, 0, 1.9]) {
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, ox, 0);
    circleColliders.push({ id: `col_cb_toilet_${ox}`, x: wx, z: wz, radius: 1.85 });
  }

  return g;
}

/** #5. LIFEGUARD OBSERVATION TOWER */
function buildLifeguardTower(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  sampleTerrainY: (x: number, z: number) => number,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.lifeguardTower;
  const groundY = sampleTerrainY(cfg.x, cfg.z);
  const g = new THREE.Group();
  g.name = 'CrystalBeach_LifeguardTower';
  g.position.set(cfg.x, groundY, cfg.z);
  g.rotation.y = cfg.faceBayRotY;

  const deckY = 2.45;
  const halfS = 1.28;

  // 4 tall inclined-feeling sturdy teak stilts sunk 0.6m into sand
  for (const sx of [-halfS, halfS]) {
    for (const sz of [-halfS, halfS]) {
      const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.22, deckY + 2.8, 0.22), mats.darkTeak);
      stilt.position.set(sx, (deckY + 2.2) * 0.5 - 0.3, sz);
      stilt.castShadow = true;
      g.add(stilt);
    }
  }

  // X-bracing crossbeams on all 4 sides below deck
  const braceLen = Math.hypot(halfS * 2, deckY - 0.3);
  const braceAng = Math.atan2(deckY - 0.3, halfS * 2);
  for (const side of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const bFB = new THREE.Mesh(new THREE.BoxGeometry(braceLen, 0.11, 0.11), mats.warmTimber);
      bFB.position.set(0, deckY * 0.52, side * halfS);
      bFB.rotation.z = dir * braceAng;
      g.add(bFB);

      const bLR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, braceLen), mats.warmTimber);
      bLR.position.set(side * halfS, deckY * 0.52, 0);
      bLR.rotation.x = dir * braceAng;
      g.add(bLR);
    }
  }

  // Elevated observation wooden deck platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 3.0), mats.dockTimber);
  deck.position.y = deckY;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Wooden safety railings around observation deck (leaving right-side stair entry open)
  const railH = 0.92;
  const fRail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.10, 0.10), mats.darkTeak);
  fRail.position.set(0, deckY + railH, halfS);
  const fMid = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.08, 0.08), mats.warmTimber);
  fMid.position.set(0, deckY + railH * 0.5, halfS);
  const bRail = fRail.clone();
  bRail.position.z = -halfS;
  const lRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 2.85), mats.darkTeak);
  lRail.position.set(-halfS, deckY + railH, 0);
  g.add(fRail, fMid, bRail, lRail);

  // Wooden staircase descending on the right (+X) side down onto the sand
  const stairSteps = 8;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 1) / stairSteps;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.34), mats.dockTimber);
    tread.position.set(halfS + 0.55 + (1 - t) * 1.45, t * deckY - 0.08, 0);
    tread.castShadow = true;
    g.add(tread);
  }
  for (const sz of [-0.46, 0.46]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 0.08), mats.darkTeak);
    stringer.position.set(halfS + 1.25, deckY * 0.5, sz);
    stringer.rotation.z = -0.82;
    g.add(stringer);
  }

  // Lifeguard chair inside tower
  const lgSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.58), mats.warmTimber);
  lgSeat.position.set(0, deckY + 0.52, -0.2);
  g.add(lgSeat);

  // Hipped thatched roof atop observation tower
  const roof = createHippedThatchRoof(2.7, 2.7, 1.45, mats, 0.55);
  roof.position.y = deckY + 2.22;
  g.add(roof);

  // Orange-and-white Lifebuoy Ring mounted on front railing
  const lifebuoy = createLifebuoyRing(mats, 0.38);
  lifebuoy.position.set(0, deckY + 0.54, halfS + 0.14);
  g.add(lifebuoy);

  // Tall yellow beach safety flag pole beside tower
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 4.6, 8), mats.chromeMetal);
  flagPole.position.set(-halfS - 0.45, deckY + 1.65, halfS);
  g.add(flagPole);

  const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.62), localMats.sunYellow);
  flagMesh.position.set(-halfS + 0.08, deckY + 3.62, halfS);
  g.add(flagMesh);

  tagHarbourInteractable(g, 'cb_lifeguard_tower');

  // Tower + staircase colliders
  circleColliders.push({ id: 'col_cb_lifeguard_main', x: cfg.x, z: cfg.z, radius: 1.95 });
  const [stX, stZ] = localToWorldXZ(cfg.x, cfg.z, cfg.faceBayRotY, halfS + 1.4, 0);
  circleColliders.push({ id: 'col_cb_lifeguard_stairs', x: stX, z: stZ, radius: 1.05 });

  const [ix, iz] = localToWorldXZ(cfg.x, cfg.z, cfg.faceBayRotY, 0, halfS + 1.5);
  interactables.push({
    id: 'cb_lifeguard_tower',
    kind: 'cb_lifeguard',
    label: 'Lifeguard Observation Tower',
    actionVerb: 'Check Beach Conditions',
    position: new THREE.Vector3(ix, groundY, iz),
    radius: 2.5,
  });

  return g;
}

/** #6. BEACH EQUIPMENT RENTAL KIOSK */
function buildEquipmentRentalKiosk(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const cfg = CB_BUILDING_LAYOUT.rentalKiosk;
  const g = new THREE.Group();
  g.name = 'CrystalBeach_EquipmentRentalKiosk';
  g.position.set(cfg.x, cfg.y, cfg.z);
  g.rotation.y = cfg.rotY;

  // Grounded stone foundation & timber deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.4, 1.5, cfg.d + 0.4), mats.stonePillar);
  base.position.y = -0.76;
  g.add(base);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.12, cfg.d), mats.dockTimber);
  deck.position.y = -0.04;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // 4 corner teak posts
  for (const cx of [-cfg.w * 0.46, cfg.w * 0.46]) {
    for (const cz of [-cfg.d * 0.46, cfg.d * 0.46]) {
      const col = createTeakStoneColumn(2.85, mats, { stoneBaseH: 0.45, radius: 0.12 });
      col.position.set(cx, 0, cz);
      g.add(col);
    }
  }

  // Rear & side bamboo walls + open front counter
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.2, 2.75, 0.16), localMats.bamboo);
  backWall.position.set(0, 1.38, -cfg.d * 0.46);
  g.add(backWall);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.3, 1.05, 0.72), mats.warmTimber);
  counter.position.set(0, 0.525, cfg.d * 0.36);
  counter.castShadow = true;
  g.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.1, 0.09, 0.88), mats.darkTeak);
  counterTop.position.set(0, 1.08, cfg.d * 0.36);
  g.add(counterTop);

  // Compact thatched hip roof
  const roof = createHippedThatchRoof(cfg.w, cfg.d, 1.75, mats, 0.85);
  roof.position.y = 2.82;
  g.add(roof);

  // Bold "RENTALS" sign board beneath front eave
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.12), [
    mats.darkTeak, mats.darkTeak, mats.darkTeak, mats.darkTeak,
    localMats.rentalSignMat, mats.darkTeak,
  ]);
  sign.position.set(0, 2.76, cfg.d * 0.5 + 0.48);
  g.add(sign);

  // Hanging warm pendant lamp
  const lamp = createRattanPendantLamp(mats, localMats, 0.45);
  lamp.position.set(0, 2.78, 0.1);
  g.add(lamp);

  // Freestanding chalkboard menu beside front-left corner
  const chalk = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.15, 0.08), localMats.chalkboardMat);
  chalk.position.set(-cfg.w * 0.5 - 0.45, 0.62, cfg.d * 0.38);
  chalk.rotation.y = 0.24;
  chalk.rotation.x = -0.10;
  g.add(chalk);

  // Wooden Surfboard & Kayak Rack on right side (+X) with colorful upright surfboards
  const rackGroup = new THREE.Group();
  rackGroup.position.set(cfg.w * 0.5 + 1.15, 0, 0.15);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.9), mats.darkTeak);
  rackBase.position.y = 0.06;
  rackGroup.add(rackBase);
  const rackBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.10, 0.10), mats.darkTeak);
  rackBar.position.set(0, 1.18, -0.32);
  rackGroup.add(rackBar);
  for (const rx of [-0.82, 0.82]) {
    const rPost = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.25, 0.10), mats.darkTeak);
    rPost.position.set(rx, 0.62, -0.32);
    rackGroup.add(rPost);
  }
  // 4 colorful surfboards propped neatly in rack
  for (let s = 0; s < 4; s++) {
    const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 1.42, 4, 8), localMats.surfboardMats[s % localMats.surfboardMats.length]);
    sb.scale.set(1.0, 1.0, 0.22);
    sb.position.set(-0.62 + s * 0.42, 0.96, -0.14);
    sb.rotation.x = -0.16;
    sb.castShadow = true;
    rackGroup.add(sb);
  }
  g.add(rackGroup);

  tagHarbourInteractable(g, 'cb_equipment_rentals');

  // Colliders
  for (const ox of [-1.2, 1.2, cfg.w * 0.5 + 1.1]) {
    const [wx, wz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, ox, 0);
    circleColliders.push({ id: `col_cb_rental_${ox}`, x: wx, z: wz, radius: 1.45 });
  }

  const [ix, iz] = localToWorldXZ(cfg.x, cfg.z, cfg.rotY, 0, cfg.d * 0.5 + 1.35);
  interactables.push({
    id: 'cb_equipment_rentals',
    kind: 'cb_rental',
    label: 'Beach Equipment Rental Kiosk',
    actionVerb: 'Browse Surf & Beach Rentals',
    position: new THREE.Vector3(ix, cfg.y, iz),
    radius: 2.5,
  });

  return g;
}

/** Detailed wooden beach sun lounger with reclined backrest, linen cushion & optional towel. */
function createSunLoungerMesh(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  towelMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  // Teak frame rails
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 1.88), mats.warmTimber);
  frame.position.set(0, 0.30, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // 4 legs grounded into sand
  for (const lx of [-0.32, 0.32]) {
    for (const lz of [-0.74, 0.74]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), mats.darkTeak);
      leg.position.set(lx, 0.14, lz);
      g.add(leg);
    }
  }

  // Soft cream linen mattress cushion
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.09, 1.24), localMats.sandBeigeFabric);
  cushion.position.set(0, 0.39, 0.28);
  g.add(cushion);

  // Reclined angled backrest + pillow
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.68), mats.warmTimber);
  backFrame.position.set(0, 0.56, -0.58);
  backFrame.rotation.x = 0.58;
  g.add(backFrame);

  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.64), localMats.sandBeigeFabric);
  backCushion.position.set(0, 0.60, -0.55);
  backCushion.rotation.x = 0.58;
  g.add(backCushion);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.22), mats.creamFabric);
  pillow.position.set(0, 0.72, -0.72);
  pillow.rotation.x = 0.52;
  g.add(pillow);

  if (towelMat) {
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.42), towelMat);
    towel.position.set(0, 0.445, 0.52);
    g.add(towel);
  }

  return g;
}

/** #7. BEACH SHELTERS & RELAXATION PAVILIONS (Open 4-post thatched beach cabanas on the sand) */
function buildBeachCabana(
  cab: { x: number; z: number; faceBayRotY: number; id: string; label: string },
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  sampleTerrainY: (x: number, z: number) => number,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const groundY = sampleTerrainY(cab.x, cab.z);
  const g = new THREE.Group();
  g.name = `CrystalBeach_${cab.id}`;
  g.position.set(cab.x, groundY, cab.z);
  g.rotation.y = cab.faceBayRotY;

  const w = 3.5;
  const d = 3.3;

  // Low teak-plank sand deck platform grounded cleanly into sand
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, d), mats.dockTimber);
  deck.position.y = 0.02;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // 4 sturdy corner teak posts with rope lashings
  const posts: [number, number][] = [
    [-w * 0.44, -d * 0.44],
    [w * 0.44, -d * 0.44],
    [-w * 0.44, d * 0.44],
    [w * 0.44, d * 0.44],
  ];
  posts.forEach(([px, pz], idx) => {
    const col = createTeakStoneColumn(2.65, mats, { stoneBaseH: 0.0, radius: 0.11 });
    col.position.set(px, 0.10, pz);
    g.add(col);
    const [wx, wz] = localToWorldXZ(cab.x, cab.z, cab.faceBayRotY, px, pz);
    circleColliders.push({ id: `col_${cab.id}_p${idx}`, x: wx, z: wz, radius: 0.28 });
  });

  // Hipped thatched cabana roof
  const roof = createHippedThatchRoof(w, d, 1.45, mats, 0.65);
  roof.position.y = 2.72;
  g.add(roof);

  // 2 interactive sun loungers + small wooden side table inside cabana
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.44, 10), mats.warmTimber);
  table.position.set(0, 0.34, -0.15);
  g.add(table);

  const loungerOffsets: [number, string][] = [
    [-0.78, `${cab.id}_lounger_l`],
    [0.78, `${cab.id}_lounger_r`],
  ];
  loungerOffsets.forEach(([lx, lId], idx) => {
    const lounger = createSunLoungerMesh(mats, localMats, localMats.towelMats[idx % localMats.towelMats.length]);
    lounger.position.set(lx, 0.14, 0);
    tagHarbourInteractable(lounger, lId);
    g.add(lounger);

    const [wx, wz] = localToWorldXZ(cab.x, cab.z, cab.faceBayRotY, lx, 0);
    circleColliders.push({ id: `col_${lId}`, x: wx, z: wz, radius: 0.62 });

    const [ex, ez] = localToWorldXZ(cab.x, cab.z, cab.faceBayRotY, lx, 1.55);
    interactables.push({
      id: lId,
      kind: 'sit',
      label: `${cab.label} Lounger`,
      actionVerb: 'Recline in Beach Cabana',
      position: new THREE.Vector3(ex, groundY, ez),
      radius: 2.1,
      seatPosition: new THREE.Vector3(wx, groundY + 0.18, wz),
      seatRotationY: cab.faceBayRotY,
      exitPosition: new THREE.Vector3(ex, groundY, ez),
    });
  });

  return g;
}

// =========================================================================
// BEACH FURNITURE & COASTAL PROPS
// =========================================================================

function buildUmbrellaAndLoungers(
  id: string,
  label: string,
  theta: number,
  inlandDist: number,
  umbrellaStyle: 'thatch' | 'blue' | 'cream',
  towelIdx: number,
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  sampleTerrainY: (x: number, z: number) => number,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const { x, z, faceBayRotY } = polarToBeach(theta, inlandDist);
  const y = sampleTerrainY(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = faceBayRotY;

  // Umbrella pole grounded into sand
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.65, 8), mats.darkTeak);
  pole.position.set(0, 1.15, -0.25);
  pole.castShadow = true;
  g.add(pole);

  const canopyMat =
    umbrellaStyle === 'thatch'
      ? mats.thatchRoof
      : umbrellaStyle === 'blue'
        ? localMats.coastalTeal
        : localMats.sandBeigeFabric;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.62, 0.56, 12), canopyMat);
  canopy.position.set(0, 2.42, -0.25);
  canopy.castShadow = true;
  g.add(canopy);

  // Small wooden side table by pole
  const sideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.42, 8), mats.warmTimber);
  sideTbl.position.set(0, 0.21, 0.05);
  g.add(sideTbl);

  // 2 sun loungers flanking umbrella
  for (const [idx, lx] of ([-0.86, 0.86] as const).entries()) {
    const lId = `${id}_${idx === 0 ? 'a' : 'b'}`;
    const lounger = createSunLoungerMesh(
      mats,
      localMats,
      localMats.towelMats[(towelIdx + idx) % localMats.towelMats.length]
    );
    lounger.position.set(lx, 0, 0.08);
    tagHarbourInteractable(lounger, lId);
    g.add(lounger);

    const [wx, wz] = localToWorldXZ(x, z, faceBayRotY, lx, 0.08);
    circleColliders.push({ id: `col_${lId}`, x: wx, z: wz, radius: 0.65 });

    const [ex, ez] = localToWorldXZ(x, z, faceBayRotY, lx, 1.42);
    interactables.push({
      id: lId,
      kind: 'sit',
      label: `${label} ${idx === 0 ? 'Left' : 'Right'}`,
      actionVerb: 'Relax on Sun Lounger',
      position: new THREE.Vector3(ex, y, ez),
      radius: 2.0,
      seatPosition: new THREE.Vector3(wx, y + 0.04, wz),
      seatRotationY: faceBayRotY,
      exitPosition: new THREE.Vector3(ex, y, ez),
    });
  }

  return g;
}

function buildWoodenDeckChair(
  id: string,
  label: string,
  theta: number,
  inlandDist: number,
  fabricMat: THREE.Material,
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const { x, z, faceBayRotY } = polarToBeach(theta, inlandDist);
  const y = sampleTerrainY(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = faceBayRotY;

  for (const sx of [-0.34, 0.34]) {
    const railA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.12), mats.warmTimber);
    railA.position.set(sx, 0.42, -0.05);
    railA.rotation.x = 0.56;
    g.add(railA);
    const railB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.85), mats.darkTeak);
    railB.position.set(sx, 0.28, 0.12);
    railB.rotation.x = -0.68;
    g.add(railB);
  }
  const sling = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.04, 1.05), fabricMat);
  sling.position.set(0, 0.44, -0.06);
  sling.rotation.x = 0.56;
  sling.castShadow = true;
  g.add(sling);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.58 });

  const [ex, ez] = localToWorldXZ(x, z, faceBayRotY, 0, 1.15);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit on Beach Deck Chair',
    position: new THREE.Vector3(ex, y, ez),
    radius: 1.9,
    seatPosition: new THREE.Vector3(x, y + 0.04, z),
    seatRotationY: faceBayRotY,
    exitPosition: new THREE.Vector3(ex, y, ez),
  });

  return g;
}

function buildPromenadeBench(
  id: string,
  x: number,
  z: number,
  rotY: number,
  y: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.52), mats.warmTimber);
  seat.position.y = 0.46;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 0.07), mats.warmTimber);
  back.position.set(0, 0.72, -0.24);
  back.rotation.x = -0.16;
  g.add(back);

  for (const lx of [-0.70, 0.70]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.46), mats.stonePillar);
    leg.position.set(lx, 0.22, 0);
    g.add(leg);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.78 });

  const [ex, ez] = localToWorldXZ(x, z, rotY, 0, 1.05);
  interactables.push({
    id,
    kind: 'sit',
    label: 'Coastal Promenade Bench',
    actionVerb: 'Sit & Enjoy Bay View',
    position: new THREE.Vector3(ex, y, ez),
    radius: 2.0,
    seatPosition: new THREE.Vector3(x, y + 0.04, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(ex, y, ez),
  });

  return g;
}

function buildCoastalProps(
  mats: HarbourMaterialPalette,
  localMats: CrystalBeachLocalMats,
  sampleTerrainY: (x: number, z: number) => number,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CrystalBeach_CoastalProps';

  // 1. Slatted Teak Beach Waste Bins
  const binSites: [number, number][] = [
    [-61.5, -26.0],
    [-57.6, -36.8],
    [-70.5, -52.5],
    [-85.0, -56.4],
  ];
  binSites.forEach(([bx, bz], i) => {
    const by = sampleTerrainY(bx, bz);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.74, 10), mats.darkTeak);
    bin.position.set(bx, by + 0.34, bz);
    bin.castShadow = true;
    g.add(bin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 12), mats.bronzeMetal);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(bx, by + 0.71, bz);
    g.add(rim);
    circleColliders.push({ id: `col_cb_bin_${i}`, x: bx, z: bz, radius: 0.35 });
  });

  // 2. Warm Coastal Teak Lantern Posts along the Crescent Promenade
  const lanternSites: [number, number][] = [
    [-61.2, -25.8],
    [-57.8, -32.2],
    [-59.2, -41.5],
    [-65.6, -49.2],
    [-74.8, -53.8],
    [-84.5, -55.2],
    [-94.2, -52.6],
    [-101.2, -48.0],
  ];
  lanternSites.forEach(([lx, lz], i) => {
    const ly = sampleTerrainY(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.55, 8), mats.darkTeak);
    post.position.set(lx, ly + 1.2, lz);
    post.castShadow = true;
    g.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), mats.darkTeak);
    arm.position.set(lx, ly + 2.38, lz);
    g.add(arm);

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.30, 6), mats.darkIron);
    housing.position.set(lx + 0.16, ly + 2.20, lz);
    g.add(housing);

    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), mats.warmLampGlow);
    glow.position.set(lx + 0.16, ly + 2.18, lz);
    g.add(glow);

    circleColliders.push({ id: `col_cb_lantern_${i}`, x: lx, z: lz, radius: 0.26 });
  });

  // 3. Shoreline Lifebuoy Safety Posts
  const buoyThetas = [0.28, -0.82, -1.52];
  buoyThetas.forEach((th, i) => {
    const { x, z, faceBayRotY } = polarToBeach(th, 3.6);
    const y = sampleTerrainY(x, z);
    const stand = new THREE.Group();
    stand.position.set(x, y, z);
    stand.rotation.y = faceBayRotY;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), mats.darkTeak);
    p.position.y = 0.72;
    stand.add(p);
    const ring = createLifebuoyRing(mats, 0.34);
    ring.position.set(0, 1.12, 0.12);
    stand.add(ring);
    g.add(stand);
    circleColliders.push({ id: `col_cb_buoy_${i}`, x, z, radius: 0.35 });
  });

  // 4. Beach Safety Notice Board near Lifeguard Tower & Direction Fingerpost at SE Entrance Plaza
  const sPos = polarToBeach(-0.18, 5.8);
  const sy = sampleTerrainY(sPos.x, sPos.z);
  const safetyBoard = new THREE.Group();
  safetyBoard.position.set(sPos.x, sy, sPos.z);
  safetyBoard.rotation.y = sPos.faceBayRotY;
  for (const px of [-0.72, 0.72]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.95, 0.12), mats.darkTeak);
    post.position.set(px, 0.92, 0);
    safetyBoard.add(post);
  }
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.88, 0.08), [
    mats.darkTeak, mats.darkTeak, mats.darkTeak, mats.darkTeak,
    localMats.safetyBoardMat, mats.darkTeak,
  ]);
  boardMesh.position.set(0, 1.38, 0);
  safetyBoard.add(boardMesh);
  g.add(safetyBoard);
  circleColliders.push({ id: 'col_cb_safety_board', x: sPos.x, z: sPos.z, radius: 0.82 });

  // Direction Fingerpost at SE Entrance Plaza (-64.4, -25.4)
  const fpX = -64.2;
  const fpZ = -25.6;
  const fpY = sampleTerrainY(fpX, fpZ);
  const fingerPost = new THREE.Group();
  fingerPost.position.set(fpX, fpY, fpZ);
  const fpPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.45, 8), mats.darkTeak);
  fpPole.position.y = 1.18;
  fingerPost.add(fpPole);
  const dirAngles = [0.25, -0.85, 1.45, -2.3];
  dirAngles.forEach((ang, idx) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.06), mats.warmTimber);
    plank.position.set(0, 2.15 - idx * 0.28, 0);
    plank.rotation.y = ang;
    fingerPost.add(plank);
  });
  g.add(fingerPost);
  circleColliders.push({ id: 'col_cb_fingerpost', x: fpX, z: fpZ, radius: 0.35 });

  // 5. Pair of Decorative Surfboards stuck upright in the sand near the North Rentals Cove
  const surfPt = polarToBeach(-1.42, 3.0);
  const surfY = sampleTerrainY(surfPt.x, surfPt.z);
  for (let i = 0; i < 2; i++) {
    const sb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 1.45, 4, 8),
      localMats.surfboardMats[i]
    );
    sb.scale.set(1.0, 1.0, 0.22);
    sb.position.set(surfPt.x + i * 0.72, surfY + 0.75, surfPt.z + i * 0.25);
    sb.rotation.set(0.08, surfPt.faceBayRotY + (i === 0 ? -0.22 : 0.28), i === 0 ? 0.12 : -0.10);
    sb.castShadow = true;
    g.add(sb);
  }
  circleColliders.push({ id: 'col_cb_sand_surfboards', x: surfPt.x + 0.35, z: surfPt.z + 0.12, radius: 0.75 });

  return g;
}

// =========================================================================
// MAIN BUILDER ENTRYPOINT
// =========================================================================

export interface CrystalBeachBuildingsResult {
  group: THREE.Group;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
  doors: HarbourDoorController[];
}

/**
 * Builds all 8 Crystal Beach Architectural Structures, naturally arranged beach furniture,
 * coastal props, collision volumes, and SISHNA-WORLD interactive activities directly onto
 * the existing Crystal Beach terrain without altering the coastline or Harbour walking path.
 */
export function buildCrystalBeachBuildings(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number
): CrystalBeachBuildingsResult {
  const group = new THREE.Group();
  group.name = 'CrystalBeachBuildingsAndDetails';

  const boxColliders: HarbourBoxCollider[] = [];
  const circleColliders: HarbourCircleCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const doors: HarbourDoorController[] = [];

  const localMats = createLocalMaterials();

  // --- THE 8 CRYSTAL BEACH ARCHITECTURAL STRUCTURES ---
  group.add(buildBeachEntranceArchway(mats, localMats, circleColliders));
  group.add(buildReceptionPavilion(mats, localMats, circleColliders, interactables));
  group.add(buildBeachsideRestaurantBar(mats, localMats, circleColliders, interactables));
  group.add(buildChangingRoomsShowers(mats, localMats, circleColliders, boxColliders, interactables, doors));
  group.add(buildToiletsWashrooms(mats, localMats, circleColliders));
  group.add(buildLifeguardTower(mats, localMats, sampleTerrainY, circleColliders, interactables));
  group.add(buildEquipmentRentalKiosk(mats, localMats, circleColliders, interactables));

  for (const cab of CB_BUILDING_LAYOUT.cabanas) {
    group.add(buildBeachCabana(cab, mats, localMats, sampleTerrainY, circleColliders, interactables));
  }

  // --- BEACH UMBRELLAS & SUN LOUNGERS (6 naturally spaced pairs curving along the crescent) ---
  const umbrellaSpecs: [string, string, number, number, 'thatch' | 'blue' | 'cream'][] = [
    ['cb_umb_1', 'South Cove Sun Lounger', 0.38, 3.6, 'thatch'],
    ['cb_umb_2', 'East Crescent Sun Lounger', -0.05, 4.4, 'blue'],
    ['cb_umb_3', 'Mid-Bay Sun Lounger', -0.46, 3.5, 'thatch'],
    ['cb_umb_4', 'Turquoise Cove Sun Lounger', -0.84, 3.4, 'cream'],
    ['cb_umb_5', 'North Bay Sun Lounger', -1.28, 3.5, 'thatch'],
    ['cb_umb_6', 'NW Headland Sun Lounger', -1.62, 3.3, 'blue'],
  ];
  umbrellaSpecs.forEach(([id, label, theta, inland, style], i) => {
    group.add(
      buildUmbrellaAndLoungers(
        id,
        label,
        theta,
        inland,
        style,
        i,
        mats,
        localMats,
        sampleTerrainY,
        circleColliders,
        interactables
      )
    );
  });

  // --- WOODEN DECK CHAIRS (4 relaxed coastal chairs) ---
  const deckChairSpecs: [string, string, number, number][] = [
    ['cb_deck_chair_1', 'South Sand Deck Chair', 0.52, 2.9],
    ['cb_deck_chair_2', 'Central Sand Deck Chair', -0.22, 3.0],
    ['cb_deck_chair_3', 'North Cove Deck Chair', -1.14, 2.8],
    ['cb_deck_chair_4', 'NW Point Deck Chair', -1.94, 2.9],
  ];
  deckChairSpecs.forEach(([id, label, theta, inland], i) => {
    group.add(
      buildWoodenDeckChair(
        id,
        label,
        theta,
        inland,
        localMats.towelMats[i % localMats.towelMats.length],
        mats,
        sampleTerrainY,
        circleColliders,
        interactables
      )
    );
  });

  // --- PROMENADE BENCHES (4 teak-and-stone scenic benches) ---
  const benchSpecs: [string, number, number, number, number][] = [
    ['cb_bench_1', -60.2, -32.6, -1.52, 1.40],
    ['cb_bench_2', -63.4, -44.6, -0.98, 1.46],
    ['cb_bench_3', -78.2, -53.6, -0.24, 1.38],
    ['cb_bench_4', -97.2, -51.4, 0.52, 1.40],
  ];
  benchSpecs.forEach(([id, x, z, rotY, y]) => {
    group.add(buildPromenadeBench(id, x, z, rotY, y, mats, circleColliders, interactables));
  });

  // --- COASTAL PROPS (bins, lanterns, lifebuoys, safety & direction signs, surfboards) ---
  group.add(buildCoastalProps(mats, localMats, sampleTerrainY, circleColliders));

  return {
    group,
    boxColliders,
    circleColliders,
    interactables,
    doors,
  };
}
