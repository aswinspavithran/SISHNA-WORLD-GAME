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
} from './harbourTypes';

export interface LagoonStructureContext {
  mats: HarbourMaterialPalette;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Creates a weathered timber post wrapped with natural hemp rope lashings.
 */
export function createRopePost(
  mats: HarbourMaterialPalette,
  height = 1.08,
  radius = 0.085
): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 1.08, height, 8),
    mats.darkTeak
  );
  post.position.y = height * 0.5;
  post.castShadow = true;
  post.receiveShadow = true;
  g.add(post);

  // Hemp rope lashing coils near top
  const ropeRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.06, 0.024, 6, 12),
    mats.ropeMat
  );
  ropeRing.rotation.x = Math.PI / 2;
  ropeRing.position.y = height - 0.16;
  g.add(ropeRing);

  const ropeRing2 = ropeRing.clone();
  ropeRing2.position.y = height - 0.21;
  g.add(ropeRing2);

  return g;
}

/**
 * Adds a sagging catenary hemp rope segment between two world/local 3D points.
 */
export function createRopeSpan(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  sag: number,
  mats: HarbourMaterialPalette
): THREE.Mesh {
  const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
  const geo = new THREE.TubeGeometry(curve, 10, 0.026, 6, false);
  const mesh = new THREE.Mesh(geo, mats.ropeMat);
  mesh.castShadow = false;
  return mesh;
}

/**
 * Hanging or post-mounted weathered iron/timber pathway lantern (Reference 3).
 */
export function createLagoonLantern(
  mats: HarbourMaterialPalette,
  style: 'post' | 'stone' | 'hanging' = 'post'
): THREE.Group {
  const g = new THREE.Group();
  if (style === 'stone') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.32), mats.stonePillar);
    base.position.y = 0.31;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.33), mats.warmLampGlow);
    glow.position.y = 0.40;
    g.add(glow);

    const glowSide = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.22, 0.18), mats.warmLampGlow);
    glowSide.position.y = 0.40;
    g.add(glowSide);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.38), mats.stonePillar);
    cap.position.y = 0.66;
    g.add(cap);
    return g;
  }

  if (style === 'post') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 1.15, 7), mats.darkTeak);
    post.position.y = 0.575;
    post.castShadow = true;
    g.add(post);
  }

  const ly = style === 'post' ? 1.24 : -0.24;
  if (style === 'hanging') {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), mats.darkIron);
    chain.position.y = -0.12;
    g.add(chain);
  }

  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 8), mats.darkIron);
  baseCap.position.y = ly - 0.12;
  g.add(baseCap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.22, 8), mats.warmLampGlow);
  glass.position.y = ly;
  g.add(glass);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.11, 8), mats.darkIron);
  hood.position.y = ly + 0.15;
  g.add(hood);

  return g;
}

/**
 * Timber Entrance Gate with rope-lashed crossbeam, carved signboard & hanging lanterns (Reference 3 & 5).
 */
export function buildLagoonEntranceGate(
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, circleColliders } = ctx;
  const g = new THREE.Group();
  g.name = 'HiddenLagoon_EntranceGate';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const spanHalf = 1.95;
  const postH = 3.55;

  // Twin heavy weathered timber posts with stone footings
  for (const side of [-1, 1]) {
    const px = side * spanHalf;
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8), mats.stonePillar);
    footing.position.set(px, 0.18, 0);
    footing.receiveShadow = true;
    g.add(footing);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.185, postH, 9), mats.darkTeak);
    post.position.set(px, postH * 0.5, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);

    // Diagonal timber brace
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.15, 7), mats.warmTimber);
    brace.position.set(px - side * 0.36, postH - 0.62, 0);
    brace.rotation.z = side * 0.78;
    g.add(brace);

    // Hemp rope lashing coils at top joints
    for (let r = 0; r < 3; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 12), mats.ropeMat);
      coil.position.set(px, postH - 0.36 + r * 0.06, 0);
      coil.rotation.x = Math.PI / 2 + (r - 1) * 0.18;
      g.add(coil);
    }

    // Hanging lantern inside the gate frame
    const lantern = createLagoonLantern(mats, 'hanging');
    lantern.position.set(px - side * 0.48, postH - 0.32, 0);
    g.add(lantern);

    // World-space pillar collider (leaving wide 3.4m clear walkthrough between posts!)
    const wx = x + Math.cos(rotY) * px;
    const wz = z - Math.sin(rotY) * px;
    circleColliders.push({
      id: `col_hl_gate_post_${side > 0 ? 'r' : 'l'}`,
      x: wx,
      z: wz,
      radius: 0.34,
    });
  }

  // Heavy rustic top crossbeam log
  const lintel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.15, spanHalf * 2 + 1.15, 9),
    mats.darkTeak
  );
  lintel.rotation.z = Math.PI / 2;
  lintel.position.set(0, postH - 0.25, 0);
  lintel.castShadow = true;
  g.add(lintel);

  // Carved timber signboard suspended below the crossbeam
  const signTex = createTextSignTexture('HIDDEN LAGOON', 'PARADISE ISLAND SANCTUARY', {
    bg: '#2b1e14',
    accent: '#7ee6dc',
    width: 512,
    height: 160,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.65,
    metalness: 0.05,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.62, 0.11), [
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    signMat,
    signMat,
  ]);
  signBoard.position.set(0, postH - 0.72, 0);
  signBoard.castShadow = true;
  g.add(signBoard);

  return g;
}

/**
 * Builds a wooden or stone bench with interactive Sit trigger (Reference 3).
 */
export function buildLagoonBench(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  style: 'wood' | 'stone',
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `HiddenLagoon_Bench_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  if (style === 'stone') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.56), mats.stonePillar);
    slab.position.y = 0.44;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    for (const sx of [-0.62, 0.62]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.40, 0.46), mats.stonePillar);
      leg.position.set(sx, 0.20, 0);
      leg.castShadow = true;
      g.add(leg);
    }
  } else {
    // Weathered wooden bench with backrest
    for (let p = 0; p < 3; p++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.15), mats.warmTimber);
      plank.position.set(0, 0.45, -0.15 + p * 0.16);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);
    }
    for (const sx of [-0.68, 0.68]) {
      const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.09), mats.darkTeak);
      frontLeg.position.set(sx, 0.22, 0.17);
      g.add(frontLeg);
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.09), mats.darkTeak);
      backLeg.position.set(sx, 0.46, -0.20);
      backLeg.rotation.x = -0.14;
      g.add(backLeg);
    }
    for (const by of [0.68, 0.84]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.11, 0.05), mats.warmTimber);
      slat.position.set(0, by, -0.24);
      slat.rotation.x = -0.14;
      g.add(slat);
    }
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.62 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.05);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: `Sit on ${label}`,
    position: exitPos.clone(),
    radius: 2.2,
    seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.08),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Thatched Resting Gazebo / Shelter with built-in seating & wooden table (Reference 3).
 */
export function buildLagoonRestingGazebo(
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = 'HiddenLagoon_RestingGazebo';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const radius = 2.65;
  // Raised octagonal timber floor deck
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.14, 0.24, 8), mats.dockTimber);
  deck.position.y = -0.10;
  deck.receiveShadow = true;
  deck.castShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Stone foundation ring
  const stoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.18, radius + 0.34, 0.9, 8),
    mats.stonePillar
  );
  stoneBase.position.y = -0.64;
  stoneBase.receiveShadow = true;
  g.add(stoneBase);

  // 6 weathered timber posts around perimeter (open on front face toward lagoon)
  const postAngles = [0.55, 1.42, 2.28, -2.28, -1.42, -0.55];
  const postH = 2.85;
  for (let i = 0; i < postAngles.length; i++) {
    const a = postAngles[i];
    const px = Math.sin(a) * (radius - 0.28);
    const pz = Math.cos(a) * (radius - 0.28);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, postH, 8), mats.darkTeak);
    post.position.set(px, postH * 0.5, pz);
    post.castShadow = true;
    g.add(post);

    // World collider for outer post
    const wx = x + px * Math.cos(rotY) + pz * Math.sin(rotY);
    const wz = z - px * Math.sin(rotY) + pz * Math.cos(rotY);
    circleColliders.push({ id: `col_hl_gaz_p_${i}`, x: wx, z: wz, radius: 0.22 });
  }

  // Timber eaves ring + conical palm-thatch roof
  const ringBeam = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.22, 0.09, 6, 8), mats.darkTeak);
  ringBeam.rotation.x = Math.PI / 2;
  ringBeam.position.y = postH - 0.08;
  g.add(ringBeam);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius + 0.62, 1.68, 8), mats.thatchRoof);
  roof.position.y = postH + 0.72;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.32, 8), mats.darkTeak);
  finial.position.y = postH + 1.62;
  g.add(finial);

  // Warm hanging center lantern
  const lantern = createLagoonLantern(mats, 'hanging');
  lantern.position.set(0, postH - 0.15, 0);
  g.add(lantern);

  // Low timber balustrade along rear 3 bays
  for (let i = 1; i < postAngles.length - 1; i++) {
    const a0 = postAngles[i];
    const a1 = postAngles[i + 1];
    const p0 = new THREE.Vector3(Math.sin(a0) * (radius - 0.28), 0.72, Math.cos(a0) * (radius - 0.28));
    const p1 = new THREE.Vector3(Math.sin(a1) * (radius - 0.28), 0.72, Math.cos(a1) * (radius - 0.28));
    g.add(createRopeSpan(p0, p1, 0.14, mats));
  }

  // Built-in rear wooden bench facing the lagoon
  const benchLocalZ = -1.42;
  const benchGroup = new THREE.Group();
  const seatPlank = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.48), mats.warmTimber);
  seatPlank.position.set(0, 0.44, benchLocalZ);
  seatPlank.castShadow = true;
  benchGroup.add(seatPlank);
  for (const bx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.40), mats.darkTeak);
    leg.position.set(bx, 0.21, benchLocalZ);
    benchGroup.add(leg);
  }
  tagHarbourInteractable(benchGroup, 'hl_gazebo_bench');
  g.add(benchGroup);

  const localSeat = new THREE.Vector3(0, 0.04, benchLocalZ + 0.12);
  const localExit = new THREE.Vector3(0, 0.0, benchLocalZ + 1.05);
  localSeat.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, y, z));
  localExit.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, y, z));

  interactables.push({
    id: 'hl_gazebo_bench',
    kind: 'sit',
    label: 'Lagoon Resting Gazebo Bench',
    actionVerb: 'Rest inside Thatched Gazebo',
    position: localExit.clone(),
    radius: 2.35,
    seatPosition: localSeat,
    seatRotationY: rotY,
    exitPosition: localExit,
  });

  return g;
}

/**
 * Thatched-roof Hidden Lagoon Information Board with custom map canvas (Reference 3).
 */
export function buildLagoonInfoBoard(
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `HiddenLagoon_InfoBoard_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (const sx of [-0.76, 0.76]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 2.25, 8), mats.darkTeak);
    post.position.set(sx, 1.12, 0);
    post.castShadow = true;
    g.add(post);
  }

  // Painted trail map canvas
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx2 = c.getContext('2d')!;
  ctx2.fillStyle = '#efe3c6';
  ctx2.fillRect(0, 0, 512, 320);
  ctx2.strokeStyle = '#4e3722';
  ctx2.lineWidth = 10;
  ctx2.strokeRect(10, 10, 492, 300);

  // Header
  ctx2.fillStyle = '#264942';
  ctx2.fillRect(20, 20, 472, 52);
  ctx2.fillStyle = '#fff3d4';
  ctx2.font = 'bold 26px Georgia, serif';
  ctx2.textAlign = 'center';
  ctx2.fillText('HIDDEN LAGOON SANCTUARY', 256, 54);

  // Stylized turquoise lagoon map illustration
  ctx2.beginPath();
  ctx2.ellipse(256, 178, 128, 72, 0, 0, Math.PI * 2);
  ctx2.fillStyle = '#2cc6be';
  ctx2.fill();
  ctx2.lineWidth = 5;
  ctx2.strokeStyle = '#c9b07c';
  ctx2.stroke();

  ctx2.beginPath();
  ctx2.ellipse(260, 178, 76, 42, 0, 0, Math.PI * 2);
  ctx2.fillStyle = '#0e7d8a';
  ctx2.fill();

  // Labels on map
  ctx2.fillStyle = '#2d2015';
  ctx2.font = 'bold 15px sans-serif';
  ctx2.fillText('Twin Waterfalls', 102, 168);
  ctx2.fillText('Sea Cave', 256, 100);
  ctx2.fillText('Boardwalk & Pier', 406, 198);
  ctx2.fillText('Sandy Cove & Gazebo', 240, 276);

  const mapTex = new THREE.CanvasTexture(c);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const mapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.7 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.98, 0.09), mats.darkTeak);
  frame.position.set(0, 1.48, 0);
  frame.castShadow = true;
  g.add(frame);

  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.84), mapMat);
  panel.position.set(0, 1.48, 0.052);
  g.add(panel);

  // Slanted palm-thatch rain hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.78), mats.thatchRoof);
  hood.position.set(0, 2.18, 0.04);
  hood.rotation.x = 0.22;
  hood.castShadow = true;
  g.add(hood);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.65 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'hl_info_board',
    label: 'Hidden Lagoon Sanctuary Map',
    actionVerb: 'Read Lagoon Information Board',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.15),
    radius: 2.35,
  });

  return g;
}

/**
 * Weathered wooden multi-blade Directional Signpost (Reference 3).
 */
export function buildLagoonDirectionSign(
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  blades: { label: string; yaw: number; height: number }[],
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `HiddenLagoon_DirectionSign_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 2.32, 8), mats.darkTeak);
  post.position.y = 1.16;
  post.castShadow = true;
  g.add(post);

  for (const b of blades) {
    const tex = createTextSignTexture(b.label, '', {
      bg: '#4b331f',
      accent: '#f0d599',
      width: 384,
      height: 96,
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.055), [
      mats.darkTeak,
      mats.darkTeak,
      mats.darkTeak,
      mats.darkTeak,
      mat,
      mat,
    ]);
    blade.position.set(0, b.height, 0);
    blade.rotation.y = b.yaw;
    blade.castShadow = true;
    g.add(blade);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.42 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'hl_direction_sign',
    label: 'Hidden Lagoon Trail Signpost',
    actionVerb: 'Read Trail Directions',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.05),
    radius: 2.25,
  });

  return g;
}

/**
 * Builds a straight or gently arched wooden boardwalk / footbridge between two points
 * with deep water support pilings, cross-bracing, and rope-lashed railings (Reference 2 & 3).
 */
export interface LagoonBridgeSpec {
  name: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  startY: number;
  endY: number;
  archH: number;
  halfW: number;
  segments: number;
  pilingBottomY: number;
  lanternIndices?: number[];
}

export function sampleLagoonBridgeY(spec: LagoonBridgeSpec, x: number, z: number): number | null {
  const dx = spec.endX - spec.startX;
  const dz = spec.endZ - spec.startZ;
  const lenSq = dx * dx + dz * dz;
  const px = x - spec.startX;
  const pz = z - spec.startZ;
  const t = (px * dx + pz * dz) / lenSq;
  if (t < -0.02 || t > 1.02) return null;
  const projX = spec.startX + dx * t;
  const projZ = spec.startZ + dz * t;
  const perp = Math.hypot(x - projX, z - projZ);
  if (perp > spec.halfW - 0.12) return null;
  const ct = THREE.MathUtils.clamp(t, 0, 1);
  return THREE.MathUtils.lerp(spec.startY, spec.endY, ct) + Math.sin(ct * Math.PI) * spec.archH;
}

export function buildLagoonWoodenBridge(
  spec: LagoonBridgeSpec,
  mats: HarbourMaterialPalette
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.name;

  const dx = spec.endX - spec.startX;
  const dz = spec.endZ - spec.startZ;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const w = spec.halfW * 2;
  const segLen = len / spec.segments;

  g.position.set(spec.startX, 0, spec.startZ);
  g.rotation.y = yaw;

  const postPositionsL: THREE.Vector3[] = [];
  const postPositionsR: THREE.Vector3[] = [];

  for (let i = 0; i < spec.segments; i++) {
    const t0 = i / spec.segments;
    const t1 = (i + 1) / spec.segments;
    const tm = (t0 + t1) * 0.5;
    const y0 = THREE.MathUtils.lerp(spec.startY, spec.endY, t0) + Math.sin(t0 * Math.PI) * spec.archH;
    const y1 = THREE.MathUtils.lerp(spec.startY, spec.endY, t1) + Math.sin(t1 * Math.PI) * spec.archH;
    const ym = (y0 + y1) * 0.5;
    const pitch = -Math.atan2(y1 - y0, segLen);
    const zm = tm * len;

    // Deck plank slab
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, segLen + 0.05),
      mats.dockTimber
    );
    slab.position.set(0, ym - 0.08, zm);
    slab.rotation.x = pitch;
    slab.castShadow = true;
    slab.receiveShadow = true;
    tagHarbourWalkable(slab);
    g.add(slab);

    // Side stringer beams
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, segLen + 0.06),
        mats.darkTeak
      );
      beam.position.set(side * (spec.halfW - 0.06), ym - 0.16, zm);
      beam.rotation.x = pitch;
      g.add(beam);
    }
  }

  // Railing posts, rope spans & water pilings
  const postStep = Math.max(1, Math.round(spec.segments / 7));
  for (let i = 0; i <= spec.segments; i++) {
    if (i % postStep !== 0 && i !== spec.segments) continue;
    const t = i / spec.segments;
    const y = THREE.MathUtils.lerp(spec.startY, spec.endY, t) + Math.sin(t * Math.PI) * spec.archH;
    const z = t * len;

    for (const side of [-1, 1]) {
      const px = side * (spec.halfW + 0.02);
      const post = createRopePost(mats, 1.06, 0.078);
      post.position.set(px, y - 0.04, z);
      g.add(post);

      const topPt = new THREE.Vector3(px, y + 0.88, z);
      if (side < 0) postPositionsL.push(topPt);
      else postPositionsR.push(topPt);

      // Deep support piling down into lagoon seabed
      const pileH = Math.max(1.2, y - spec.pilingBottomY);
      const pile = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.165, pileH, 8),
        mats.darkTeak
      );
      pile.position.set(side * (spec.halfW - 0.14), y - pileH * 0.5 - 0.12, z);
      g.add(pile);

      if (spec.lanternIndices && spec.lanternIndices.includes(i) && side === 1) {
        const l = createLagoonLantern(mats, 'hanging');
        l.position.set(px - 0.14, y + 0.96, z);
        g.add(l);
      }
    }
  }

  // Dual catenary hemp rope railings (top + lower safety rope)
  for (const list of [postPositionsL, postPositionsR]) {
    for (let i = 0; i < list.length - 1; i++) {
      g.add(createRopeSpan(list[i], list[i + 1], 0.13, mats));
      const low0 = list[i].clone();
      low0.y -= 0.42;
      const low1 = list[i + 1].clone();
      low1.y -= 0.42;
      g.add(createRopeSpan(low0, low1, 0.10, mats));
    }
  }

  return g;
}

/**
 * Builds the Cantilevered Lagoon Viewing Platform with rope railings & scenic view interaction (Reference 3).
 */
export function buildLagoonViewingPlatform(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  rotY: number,
  stiltBottomY: number,
  scenicYaw: number,
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `HiddenLagoon_ViewingPlatform_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.20, depth), mats.dockTimber);
  deck.position.y = -0.10;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  const hw = width * 0.5;
  const hd = depth * 0.5;
  const stiltH = Math.max(1.5, y - stiltBottomY);
  for (const sx of [-hw + 0.25, hw - 0.25]) {
    for (const sz of [-hd + 0.25, hd - 0.25]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, stiltH, 8), mats.darkTeak);
      stilt.position.set(sx, -stiltH * 0.5 - 0.12, sz);
      g.add(stilt);
    }
  }

  // Rope railings on front, left, and right edges (rear -Z open to trail)
  const railPts: THREE.Vector3[] = [
    new THREE.Vector3(-hw + 0.08, 0.90, -hd + 0.12),
    new THREE.Vector3(-hw + 0.08, 0.90, hd - 0.08),
    new THREE.Vector3(0, 0.90, hd - 0.08),
    new THREE.Vector3(hw - 0.08, 0.90, hd - 0.08),
    new THREE.Vector3(hw - 0.08, 0.90, -hd + 0.12),
  ];
  for (const pt of railPts) {
    const post = createRopePost(mats, 1.06, 0.075);
    post.position.set(pt.x, -0.04, pt.z);
    g.add(post);
  }
  for (let i = 0; i < railPts.length - 1; i++) {
    g.add(createRopeSpan(railPts[i], railPts[i + 1], 0.12, mats));
    const low0 = railPts[i].clone();
    low0.y -= 0.42;
    const low1 = railPts[i + 1].clone();
    low1.y -= 0.42;
    g.add(createRopeSpan(low0, low1, 0.10, mats));
  }

  // Corner warm lantern
  const lantern = createLagoonLantern(mats, 'post');
  lantern.position.set(hw - 0.22, 0, hd - 0.22);
  g.add(lantern);

  // Scenic Viewpoint interaction trigger at front edge of platform
  const viewMarker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.26, 0.06, 12),
    mats.brassMetal
  );
  viewMarker.position.set(0, 0.03, hd - 0.65);
  tagHarbourInteractable(viewMarker, id);
  g.add(viewMarker);

  const worldTrigger = new THREE.Vector3(0, 0, hd - 0.75)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
    .add(new THREE.Vector3(x, y, z));
  const worldCam = new THREE.Vector3(0, 1.65, hd - 0.35)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
    .add(new THREE.Vector3(x, y, z));

  interactables.push({
    id,
    kind: 'hl_scenic_view',
    label,
    actionVerb: `Enjoy ${label}`,
    position: worldTrigger,
    radius: 2.35,
    binocularPos: worldCam,
    binocularYaw: scenicYaw,
  });

  return g;
}

/**
 * Circular Stone Viewing Terrace with low masonry wall & wooden bench (Reference 3).
 */
export function buildStoneViewingTerrace(
  x: number,
  y: number,
  z: number,
  radius: number,
  benchRotY: number,
  ctx: LagoonStructureContext
): THREE.Group {
  const { mats } = ctx;
  const g = new THREE.Group();
  g.name = 'HiddenLagoon_StoneViewingTerrace';

  const terrace = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.35, 1.65, 18),
    mats.stonePillar
  );
  terrace.position.set(x, y - 0.825, z);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  g.add(terrace);

  const topDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 0.08, radius - 0.04, 0.14, 18),
    mats.plazaStone
  );
  topDisc.position.set(x, y - 0.04, z);
  topDisc.receiveShadow = true;
  tagHarbourWalkable(topDisc);
  g.add(topDisc);

  // Subtle stone ground lights flanking the terrace
  for (const ang of [benchRotY - 1.0, benchRotY + 1.0]) {
    const sl = createLagoonLantern(mats, 'stone');
    sl.position.set(x + Math.sin(ang) * (radius - 0.45), y, z + Math.cos(ang) * (radius - 0.45));
    g.add(sl);
  }

  // Sittable wooden bench overlooking the lagoon
  g.add(
    buildLagoonBench(
      'hl_terrace_bench',
      'Stone Terrace Lagoon Bench',
      x - Math.sin(benchRotY) * 0.72,
      y,
      z - Math.cos(benchRotY) * 0.72,
      benchRotY,
      'wood',
      ctx
    )
  );

  return g;
}
