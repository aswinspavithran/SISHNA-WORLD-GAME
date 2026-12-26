import * as THREE from 'three';
import {
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';
import { createRopeBoundPost, createWaterfallBench } from './waterfallValleyStructures';

function createTrailSignTexture(
  title: string,
  subtitle?: string,
  drawHorseIcon = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 148);
  grad.addColorStop(0, '#5a361a');
  grad.addColorStop(0.5, '#724623');
  grad.addColorStop(1, '#4c2c14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 148);

  ctx.strokeStyle = '#d4a964';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 132);

  if (drawHorseIcon) {
    ctx.fillStyle = '#f5dfb2';
    ctx.font = '36px serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐴', 256, 46);
  }

  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, drawHorseIcon ? 92 : subtitle ? 56 : 74);

  if (subtitle) {
    ctx.fillStyle = '#e8cfa0';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(subtitle, 256, 108);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1. "HORSE RIDING TRAIL" Stone & Timber Entrance Arch with Hanging Lanterns & Open Timber Gate
 * Matching Reference 3 (Trail Entrance & Gate) and Reference 5 (Top-Right).
 */
export function buildHorseTrailEntranceArch(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorseRidingTrailEntranceArch';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const spanHalf = 3.05;
  const pillarH = 4.25;

  // River-stone masonry bases & heavy vertical timber logs
  for (const side of [-1, 1]) {
    const px = side * spanHalf;
    const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 1.55, 8), mats.stonePillar);
    stoneBase.position.set(px, 0.72, 0);
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;
    g.add(stoneBase);

    const logPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, pillarH, 10), mats.darkTeak);
    logPost.position.set(px, pillarH * 0.5 + 0.15, 0);
    logPost.castShadow = true;
    g.add(logPost);

    // Decorative diagonal timber knee-braces
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 1.35, 8), mats.warmTimber);
    brace.position.set(px - side * 0.52, pillarH - 0.62, 0);
    brace.rotation.z = side * 0.76;
    g.add(brace);

    // Hanging glowing brass lantern
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), mats.ropeMat);
    chain.position.set(px - side * 0.68, pillarH - 0.36, 0);
    g.add(chain);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.30, 6), mats.warmLampGlow);
    lantern.position.set(px - side * 0.68, pillarH - 0.68, 0);
    g.add(lantern);

    // Open double wooden gates swung back invitingly
    const gateFrame = new THREE.Group();
    gateFrame.position.set(px - side * 0.35, 0.65, 0.45);
    gateFrame.rotation.y = side * -1.18;
    const gRailTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.11, 0.09), mats.warmTimber);
    gRailTop.position.set(-side * 0.72, 0.42, 0);
    gateFrame.add(gRailTop);
    const gRailBot = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.11, 0.09), mats.warmTimber);
    gRailBot.position.set(-side * 0.72, -0.32, 0);
    gateFrame.add(gRailBot);
    const gDiag = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.09, 0.08), mats.darkTeak);
    gDiag.position.set(-side * 0.72, 0.05, 0);
    gDiag.rotation.z = side * 0.46;
    gateFrame.add(gDiag);
    g.add(gateFrame);

    // World-space collider for each stone pillar
    const wx = x + Math.cos(rotY) * px;
    const wz = z - Math.sin(rotY) * px;
    circleColliders.push({ id: `col_hrt_arch_${side}`, x: wx, z: wz, radius: 0.78 });
  }

  // Heavy top crossbeam & curved roof beam
  const topBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, spanHalf * 2 + 1.35, 10), mats.darkTeak);
  topBeam.rotation.z = Math.PI / 2;
  topBeam.position.set(0, pillarH + 0.05, 0);
  topBeam.castShadow = true;
  g.add(topBeam);

  // Carved wooden sign plaque ("HORSE RIDING TRAIL") visible on both sides
  const signTex = createTrailSignTexture('HORSE RIDING TRAIL', undefined, true);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.96, 0.16), signMat);
  signBoard.position.set(0, pillarH - 0.68, 0);
  signBoard.castShadow = true;
  g.add(signBoard);

  return g;
}

/**
 * 2. Open-Air Tropical Thatched Stable Building with 4 Individual Horse Stalls
 * Matching Reference 3 (Stable Building & Horse Stalls).
 */
export function buildTropicalHorseStable(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  boxColliders: HarbourBoxCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorseRidingStableBuilding';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const width = 12.4;
  const depth = 5.4;
  const eaveH = 3.25;
  const ridgeH = 4.75;

  // Compacted earth & timber-framed stable floor pad
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.24, depth + 0.8), mats.forestSoilPath);
  floor.position.set(0, -0.06, 0);
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  const hayMat = new THREE.MeshStandardMaterial({ color: 0xc9a34c, roughness: 0.92 });

  // 5 timber post columns along front & back creating 4 individual horse stalls (each 3.0m wide)
  const postXs = [-6.0, -3.0, 0.0, 3.0, 6.0];
  for (const px of postXs) {
    for (const pz of [-depth * 0.5, depth * 0.5]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mats.stonePillar);
      base.position.set(px, 0.22, pz);
      g.add(base);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, eaveH, 8), mats.darkTeak);
      post.position.set(px, eaveH * 0.5, pz);
      post.castShadow = true;
      g.add(post);
    }

    // Stall partition wall (timber planks up to 1.45m)
    const partWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, depth - 0.35), mats.warmTimber);
    partWall.position.set(px, 0.72, 0);
    partWall.castShadow = true;
    partWall.receiveShadow = true;
    g.add(partWall);
  }

  // Rear solid slatted wall & half-height front stall doors
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, 2.2, 0.18), mats.warmTimber);
  backWall.position.set(0, 1.12, -depth * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);

  for (let i = 0; i < 4; i++) {
    const stallCX = -4.5 + i * 3.0;

    // Half-height wooden stall front gate (left stalls open, right stalls half-closed)
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.15, 0.12), mats.dockTimber);
    door.position.set(stallCX, 0.62, depth * 0.5 - 0.08);
    door.castShadow = true;
    g.add(door);

    // Golden straw bedding inside each stall
    const straw = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, depth - 1.0), hayMat);
    straw.position.set(stallCX, 0.12, -0.1);
    straw.receiveShadow = true;
    g.add(straw);

    // Corner feed bucket
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 10), mats.darkTeak);
    bucket.position.set(stallCX - 1.0, 0.25, -depth * 0.5 + 0.55);
    g.add(bucket);

    // Hanging warm brass lantern above stall entrance
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6), mats.warmLampGlow);
    lantern.position.set(stallCX, eaveH - 0.32, depth * 0.5 + 0.12);
    g.add(lantern);
  }

  // Heavy top eave beams & pitched tropical palm-thatch roof
  const eaveF = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 0.22, 0.22), mats.darkTeak);
  eaveF.position.set(0, eaveH, depth * 0.5);
  g.add(eaveF);
  const eaveB = eaveF.clone();
  eaveB.position.z = -depth * 0.5;
  g.add(eaveB);

  const roofSlopeLen = Math.hypot(depth * 0.5 + 1.15, ridgeH - eaveH + 0.25);
  const roofAngle = Math.atan2(ridgeH - eaveH, depth * 0.5 + 0.5);
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.8, 0.28, roofSlopeLen),
      mats.thatchRoof
    );
    slope.position.set(0, (eaveH + ridgeH) * 0.5 - 0.05, side * (depth * 0.28));
    slope.rotation.x = side * roofAngle;
    slope.castShadow = true;
    slope.receiveShadow = true;
    g.add(slope);
  }

  const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, width + 1.9, 8), mats.darkTeak);
  ridgeBeam.rotation.z = Math.PI / 2;
  ridgeBeam.position.set(0, ridgeH + 0.08, 0);
  g.add(ridgeBeam);

  // Conservative world-space AABB collider for the stable footprint (keeps horses & player from clipping walls)
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfW = (width * 0.5 + 0.3) * cos + (depth * 0.5 + 0.3) * sin;
  const halfD = (width * 0.5 + 0.3) * sin + (depth * 0.5 + 0.3) * cos;
  boxColliders.push({
    id: 'col_hrt_stable',
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
  });

  return g;
}

/**
 * 3. Open Horse Shelter (4-post shaded thatched paddock shelter) — Reference 3.
 */
export function buildOpenHorseShelter(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OpenHorseShelter';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const w = 5.6;
  const d = 4.0;
  const h = 2.95;

  const corners: [number, number][] = [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ];
  corners.forEach(([cx, cz], idx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, h, 8), mats.darkTeak);
    post.position.set(cx, h * 0.5, cz);
    post.castShadow = true;
    g.add(post);

    const wx = x + cx * Math.cos(rotY) + cz * Math.sin(rotY);
    const wz = z - cx * Math.sin(rotY) + cz * Math.cos(rotY);
    circleColliders.push({ id: `col_hrt_shelter_p_${idx}`, x: wx, z: wz, radius: 0.28 });
  });

  // Back rustic rail fence
  for (const ry of [0.55, 1.05]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w, 6), mats.warmTimber);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, ry, -d * 0.5);
    g.add(rail);
  }

  // Hip-style palm thatch canopy
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.55, 4), mats.thatchRoof);
  roof.position.set(0, h + 0.65, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.12, 1.0, 0.85);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

/**
 * 4. Mounting / Dismounting Timber Platform — Reference 3 & Reference 5 (Bottom-Center).
 */
export function buildMountingPlatform(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorseMountingPlatform';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 1.25), mats.dockTimber);
  topDeck.position.set(0, 0.36, 0);
  topDeck.castShadow = true;
  topDeck.receiveShadow = true;
  g.add(topDeck);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.38, 0.48), mats.warmTimber);
  step1.position.set(0, 0.19, 0.84);
  step1.castShadow = true;
  g.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.19, 0.42), mats.warmTimber);
  step2.position.set(0, 0.095, 1.26);
  step2.castShadow = true;
  g.add(step2);

  // Back safety rail
  for (const sx of [-0.64, 0.64]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 0.11), mats.darkTeak);
    p.position.set(sx, 0.72, -0.58);
    g.add(p);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.10, 0.10), mats.darkTeak);
  topRail.position.set(0, 1.40, -0.58);
  g.add(topRail);

  circleColliders.push({ id: 'col_hrt_mount_plat', x, z, radius: 1.05 });
  return g;
}

/**
 * 5. Grooming & Tack Area (Thatched Lean-To with Saddle Racks, Tack Chest & Buckets) — Reference 3.
 */
export function buildGroomingAndTackArea(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  boxColliders: HarbourBoxCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'GroomingAndTackArea';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const w = 5.2;
  const d = 2.6;
  const h = 2.85;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, d + 0.4), mats.dockTimber);
  floor.position.set(0, 0.04, 0);
  floor.receiveShadow = true;
  g.add(floor);

  for (const px of [-w * 0.46, 0, w * 0.46]) {
    const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, h, 8), mats.darkTeak);
    postB.position.set(px, h * 0.5, -d * 0.45);
    postB.castShadow = true;
    g.add(postB);
    if (px !== 0) {
      const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, h - 0.3, 8), mats.darkTeak);
      postF.position.set(px, (h - 0.3) * 0.5, d * 0.45);
      postF.castShadow = true;
      g.add(postF);
    }
  }

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, 0.16), mats.warmTimber);
  backWall.position.set(0, 1.15, -d * 0.45);
  backWall.castShadow = true;
  g.add(backWall);

  // Sloped thatched roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.24, d + 1.1), mats.thatchRoof);
  roof.position.set(0, h + 0.05, 0);
  roof.rotation.x = 0.16;
  roof.castShadow = true;
  g.add(roof);

  // 3 wall-mounted leather saddles on racks
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4f2711, roughness: 0.48 });
  for (const sx of [-1.45, 0, 1.45]) {
    const rack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 6), mats.darkTeak);
    rack.rotation.x = Math.PI / 2;
    rack.position.set(sx, 1.38, -d * 0.45 + 0.34);
    g.add(rack);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.46), leatherMat);
    saddle.position.set(sx, 1.46, -d * 0.45 + 0.36);
    g.add(saddle);
  }

  // Wooden tack storage chest + grooming buckets
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.58), mats.darkTeak);
  chest.position.set(-1.35, 0.40, -0.32);
  chest.castShadow = true;
  g.add(chest);

  for (const bx of [0.85, 1.55]) {
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 10), mats.warmTimber);
    bucket.position.set(bx, 0.26, -0.25);
    g.add(bucket);
  }

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfW = (w * 0.5 + 0.25) * cos + (d * 0.5 + 0.25) * sin;
  const halfD = (w * 0.5 + 0.25) * sin + (d * 0.5 + 0.25) * cos;
  boxColliders.push({
    id: 'col_hrt_tack_area',
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
  });

  return g;
}

/**
 * 6. Covered Hay Feeder & Stone Water Trough — Reference 3 (Feeding & Water Facilities).
 */
export function buildHayFeeder(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorseHayFeeder';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd2ac4c, roughness: 0.92 });

  // 4 corner posts
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-0.55, 0.55]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.25, 7), mats.darkTeak);
      p.position.set(sx, 1.12, sz);
      p.castShadow = true;
      g.add(p);
    }
  }

  // Wooden manger crib filled with golden hay
  const crib = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 1.05), mats.warmTimber);
  crib.position.set(0, 0.85, 0);
  crib.castShadow = true;
  g.add(crib);

  const hayMound = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), hayMat);
  hayMound.scale.set(1.08, 0.45, 0.55);
  hayMound.position.set(0, 1.24, 0);
  g.add(hayMound);

  // Small pitched thatch canopy
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.82, 4), mats.thatchRoof);
  canopy.position.set(0, 2.48, 0);
  canopy.rotation.y = Math.PI / 4;
  canopy.scale.set(1.1, 1.0, 0.72);
  canopy.castShadow = true;
  g.add(canopy);

  circleColliders.push({ id: `col_hrt_hay_${Math.round(x)}`, x, z, radius: 1.25 });
  return g;
}

export function buildStoneWaterTrough(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorseStoneWaterTrough';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.82, 1.18), mats.stonePillar);
  base.position.set(0, 0.41, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3ecae0,
    roughness: 0.14,
    metalness: 0.18,
  });
  const water = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.84), waterMat);
  water.position.set(0, 0.80, 0);
  g.add(water);

  // Rustic timber spout post
  const spoutPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.32, 0.32), mats.stonePillar);
  spoutPost.position.set(-1.12, 0.66, 0);
  g.add(spoutPost);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), mats.darkTeak);
  spout.rotation.z = Math.PI / 2;
  spout.position.set(-0.88, 1.15, 0);
  g.add(spout);

  circleColliders.push({ id: `col_hrt_trough_${Math.round(x)}`, x, z, radius: 1.25 });
  return g;
}

/**
 * 7. Rustic Split-Rail Paddock Fence Line (with rope-bound posts & optional colliders) — Reference 3.
 */
export function buildPaddockFenceLine(
  points: [number, number][],
  sampleY: (x: number, z: number) => number,
  mats: HarbourMaterialPalette,
  boxColliders: HarbourBoxCollider[],
  idPrefix: string,
  addColliders = true
): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.round(segLen / 3.4));
    const yaw = Math.atan2(x1 - x0, z1 - z0);

    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const ax = THREE.MathUtils.lerp(x0, x1, t0);
      const az = THREE.MathUtils.lerp(z0, z1, t0);
      const bx = THREE.MathUtils.lerp(x0, x1, t1);
      const bz = THREE.MathUtils.lerp(z0, z1, t1);
      const ay = sampleY(ax, az);
      const by = sampleY(bx, bz);

      const post = createRopeBoundPost(1.18, mats, 0.14, true);
      post.position.set(ax, ay, az);
      g.add(post);

      const subLen = Math.hypot(bx - ax, bz - az);
      for (const railY of [0.96, 0.56]) {
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.06, subLen + 0.08, 6),
          mats.warmTimber
        );
        rail.position.set((ax + bx) * 0.5, (ay + by) * 0.5 + railY, (az + bz) * 0.5);
        rail.rotation.order = 'YXZ';
        rail.rotation.y = yaw;
        rail.rotation.x = Math.PI / 2;
        rail.castShadow = true;
        g.add(rail);
      }

      if (addColliders) {
        const minX = Math.min(ax, bx) - 0.18;
        const maxX = Math.max(ax, bx) + 0.18;
        const minZ = Math.min(az, bz) - 0.18;
        const maxZ = Math.max(az, bz) + 0.18;
        boxColliders.push({
          id: `${idPrefix}_${i}_${s}`,
          minX,
          maxX,
          minZ,
          maxZ,
        });
      }
    }

    // End post of segment
    if (i === points.length - 2) {
      const endY = sampleY(x1, z1);
      const endPost = createRopeBoundPost(1.18, mats, 0.14, true);
      endPost.position.set(x1, endY, z1);
      g.add(endPost);
    }
  }
  return g;
}

/**
 * 8. Interactive Trail Information Board — Reference 3 (Trail Signs & Information).
 */
export function buildHorseTrailInfoBoard(
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = `HorseTrailInfoBoard_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (const sx of [-0.92, 0.92]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.35, 8), mats.darkTeak);
    post.position.set(sx, 1.15, 0);
    post.castShadow = true;
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 0.85), mats.thatchRoof);
  roof.position.set(0, 2.35, 0);
  roof.castShadow = true;
  g.add(roof);

  const tex = createTrailSignTexture('HORSE RIDING TRAIL', 'Scenic Loop · Stables · Paddock', false);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 1.05, 0.12),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })
  );
  board.position.set(0, 1.48, 0);
  board.castShadow = true;
  g.add(board);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.72 });
  interactables.push({
    id,
    kind: 'hrt_info_board',
    label: 'Horse Riding Trail Guide',
    actionVerb: 'Read Trail Map',
    position: new THREE.Vector3(x + Math.sin(rotY) * 1.15, y, z + Math.cos(rotY) * 1.15),
    radius: 2.5,
  });

  return g;
}

/**
 * 9. Sittable Trailside Wooden Bench — Reference 3.
 */
export function buildHorseTrailBench(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  return createWaterfallBench(id, label, x, y, z, rotY, mats, circleColliders, interactables);
}
