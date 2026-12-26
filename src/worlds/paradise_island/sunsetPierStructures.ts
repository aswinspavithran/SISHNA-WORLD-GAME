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

/**
 * Sunset Pier Master Coordinate Frame
 * Anchored on the Southeastern Rocky Headland of Paradise Island,
 * extending East-Southeast into the shimmering ocean (Reference 1 & 2).
 */
export const SP_ARCH_X = 104.0;
export const SP_ARCH_Z = 15.0;
export const SP_HEADING = 0.52; // ~30 deg South of East
export const SP_DIR_X = Math.cos(SP_HEADING);
export const SP_DIR_Z = Math.sin(SP_HEADING);
// Right-hand perpendicular (+v points South-Southwest, -v points North-Northeast)
export const SP_PERP_X = -SP_DIR_Z;
export const SP_PERP_Z = SP_DIR_X;

export const SP_DECK_Y = 2.05;
export const SP_LOWER_Y = 0.72;
export const SP_NORTH_JETTY_Y = 0.86;

/** Rotation Y in Three.js so local +Z faces seaward along +u. */
export const SP_ROT_Y = Math.atan2(SP_DIR_X, SP_DIR_Z);

/** Convert pier-local (u along pier, v right-perp) to world (x, z). */
export function spToWorld(u: number, v: number): { x: number; z: number } {
  return {
    x: SP_ARCH_X + u * SP_DIR_X + v * SP_PERP_X,
    z: SP_ARCH_Z + u * SP_DIR_Z + v * SP_PERP_Z,
  };
}

/** Convert world (x, z) to pier-local (u along pier, v right-perp). */
export function worldToSp(x: number, z: number): { u: number; v: number } {
  const dx = x - SP_ARCH_X;
  const dz = z - SP_ARCH_Z;
  return {
    u: dx * SP_DIR_X + dz * SP_DIR_Z,
    v: dx * SP_PERP_X + dz * SP_PERP_Z,
  };
}

export interface SunsetPierStructureContext {
  mats: HarbourMaterialPalette;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
  interactables: HarbourInteractable[];
}

/**
 * Creates a weathered timber water piling with dark wet/barnacle base and iron collar bracket (Ref 3).
 */
export function createWaterPiling(
  mats: HarbourMaterialPalette,
  topY: number,
  bottomY = -3.4,
  radius = 0.165
): THREE.Group {
  const g = new THREE.Group();
  const totalH = Math.max(1.2, topY - bottomY);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 1.08, totalH, 9),
    mats.darkTeak
  );
  shaft.position.y = bottomY + totalH * 0.5;
  shaft.castShadow = false;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Darker wet waterline & barnacle collar at ocean surface (local Y = -SP_DECK_Y)
  const wetCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.09, radius * 1.15, 0.72, 9),
    mats.mossRockMat
  );
  wetCollar.position.y = -SP_DECK_Y;
  g.add(wetCollar);

  // Dark iron mounting bracket & bolts near deck underside
  const bracket = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, 0.18, 8),
    mats.darkIron
  );
  bracket.position.y = topY - 0.18;
  g.add(bracket);

  return g;
}

/**
 * Creates a warm lighting fixture matching Reference 3's 5 lighting styles:
 * - 'lamp_post': Tall curved pier lamp post with hanging warm lantern
 * - 'deck_lantern': Low square timber/iron deck lantern perched on railings or corners
 * - 'hanging': Suspended iron lantern for pergolas, entrance arch & thatched gazebo
 * - 'pathway': Low coastal bollard pathway light
 * - 'deck_edge': Compact low deck-edge accent light
 */
export function createSunsetLantern(
  mats: HarbourMaterialPalette,
  style: 'lamp_post' | 'deck_lantern' | 'hanging' | 'pathway' | 'deck_edge' = 'deck_lantern'
): THREE.Group {
  const g = new THREE.Group();

  if (style === 'pathway') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.55, 8), mats.darkTeak);
    base.position.y = 0.275;
    g.add(base);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.20, 8), mats.warmLampGlow);
    glass.position.y = 0.64;
    g.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.10, 8), mats.darkIron);
    cap.position.y = 0.78;
    g.add(cap);
    return g;
  }

  if (style === 'deck_edge') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.14), mats.darkTeak);
    box.position.y = 0.08;
    g.add(box);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.155), mats.warmLampGlow);
    glow.position.y = 0.08;
    g.add(glow);
    return g;
  }

  if (style === 'deck_lantern') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.26), mats.darkIron);
    base.position.y = 0.03;
    g.add(base);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.19), mats.warmLampGlow);
    glass.position.y = 0.20;
    g.add(glass);
    for (const cx of [-0.095, 0.095]) {
      for (const cz of [-0.095, 0.095]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.30, 0.022), mats.darkIron);
        rib.position.set(cx, 0.20, cz);
        g.add(rib);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.14, 4), mats.darkIron);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.41;
    g.add(roof);
    return g;
  }

  if (style === 'hanging') {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6), mats.darkIron);
    chain.position.y = -0.17;
    g.add(chain);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), mats.darkIron);
    cap.position.y = -0.36;
    g.add(cap);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.24, 6), mats.warmLampGlow);
    glass.position.y = -0.52;
    g.add(glass);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.07, 0.05, 6), mats.darkIron);
    bottom.position.y = -0.66;
    g.add(bottom);
    return g;
  }

  // 'lamp_post': Tall weathered timber post with iron arm & hanging warm lantern
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.35, 0.13), mats.darkTeak);
  post.position.y = 1.175;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), mats.darkIron);
  arm.position.set(0.20, 2.26, 0);
  g.add(arm);

  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), mats.darkIron);
  brace.position.set(0.12, 2.12, 0);
  brace.rotation.z = 0.72;
  g.add(brace);

  const lantern = createSunsetLantern(mats, 'hanging');
  lantern.position.set(0.36, 2.24, 0);
  g.add(lantern);

  return g;
}

/**
 * Builds a wooden X-braced or rope-accent railing span between two local 3D points (Ref 3).
 */
export function buildPierRailingSpan(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  mats: HarbourMaterialPalette,
  style: 'x_brace' | 'rope' = 'x_brace',
  addEndPosts = true
): THREE.Group {
  const g = new THREE.Group();
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;
  const horizLen = Math.hypot(dx, dz);
  const fullLen = Math.hypot(horizLen, dy);
  if (fullLen < 0.1) return g;

  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, horizLen);
  const railH = 0.96;

  const spanGroup = new THREE.Group();
  spanGroup.position.copy(p0);
  spanGroup.rotation.y = yaw;

  const bays = Math.max(1, Math.round(horizLen / 2.2));
  const bayLen = horizLen / bays;

  for (let i = 0; i <= bays; i++) {
    if (!addEndPosts && (i === 0 || i === bays)) continue;
    const t = i / bays;
    const pz = t * horizLen;
    const py = t * dy;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.125, railH + 0.08, 0.125), mats.darkTeak);
    post.position.set(0, py + railH * 0.5, pz);
    post.castShadow = true;
    spanGroup.add(post);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.05, 0.155), mats.warmTimber);
    cap.position.set(0, py + railH + 0.05, pz);
    spanGroup.add(cap);
  }

  // Top handrail
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.085, fullLen + 0.04), mats.warmTimber);
  topRail.position.set(0, dy * 0.5 + railH - 0.03, horizLen * 0.5);
  topRail.rotation.x = pitch;
  topRail.castShadow = true;
  spanGroup.add(topRail);

  if (style === 'rope') {
    for (let i = 0; i < bays; i++) {
      const z0 = i * bayLen;
      const z1 = (i + 1) * bayLen;
      const y0 = (i / bays) * dy;
      const y1 = ((i + 1) / bays) * dy;
      for (const ry of [0.38, 0.68]) {
        const a = new THREE.Vector3(0, y0 + ry, z0);
        const b = new THREE.Vector3(0, y1 + ry, z1);
        const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
        mid.y -= 0.11;
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.028, 6, false), mats.ropeMat);
        spanGroup.add(rope);
      }
    }
  } else {
    // Lower horizontal rail + signature wooden X-bracing per bay (Reference 3)
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, fullLen + 0.02), mats.darkTeak);
    botRail.position.set(0, dy * 0.5 + 0.16, horizLen * 0.5);
    botRail.rotation.x = pitch;
    spanGroup.add(botRail);

    for (let i = 0; i < bays; i++) {
      const zMid = (i + 0.5) * bayLen;
      const yMid = ((i + 0.5) / bays) * dy + 0.54;
      const diagLen = Math.hypot(bayLen - 0.14, 0.68);
      const diagAngle = Math.atan2(0.68, bayLen - 0.14);

      for (const sign of [-1, 1]) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, diagLen), mats.warmTimber);
        diag.position.set(0, yMid, zMid);
        diag.rotation.x = sign * diagAngle + pitch;
        spanGroup.add(diag);
      }
    }
  }

  g.add(spanGroup);
  return g;
}

/**
 * Timber Pier Entrance Arch resting on twin stone-masonry pedestals with warm lanterns (Ref 2, 3, 5).
 */
export function buildSunsetPierEntranceArch(
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders } = ctx;
  const g = new THREE.Group();
  g.name = 'SunsetPier_EntranceArch';

  const archWorld = spToWorld(0, 0);
  g.position.set(archWorld.x, SP_DECK_Y, archWorld.z);
  g.rotation.y = SP_ROT_Y;

  const spanHalf = 2.02;
  const postH = 3.45;

  for (const side of [-1, 1]) {
    const px = side * spanHalf;

    // Stacked coastal stone pedestal base
    const stonePed = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.18, 0.88), mats.stonePillar);
    stonePed.position.set(px, 0.48, 0);
    stonePed.castShadow = true;
    stonePed.receiveShadow = true;
    g.add(stonePed);

    const stoneCap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.98), mats.plazaStone);
    stoneCap.position.set(px, 1.12, 0);
    g.add(stoneCap);

    // Warm deck lantern perched on the inner edge of each stone pedestal (Ref 5 top-right!)
    const pedLantern = createSunsetLantern(mats, 'deck_lantern');
    pedLantern.position.set(px - side * 0.12, 1.18, -0.26);
    g.add(pedLantern);

    // Heavy timber arch column rising behind/inside the stone pedestal
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, postH, 0.24), mats.darkTeak);
    post.position.set(px, postH * 0.5, 0.14);
    post.castShadow = true;
    g.add(post);

    // Iron mounting bracket at top of column
    const ironCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), mats.darkIron);
    ironCap.position.set(px, postH - 0.14, 0.14);
    g.add(ironCap);

    // Curved diagonal knee brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), mats.warmTimber);
    brace.position.set(px - side * 0.36, postH - 0.56, 0.14);
    brace.rotation.z = side * 0.78;
    g.add(brace);

    // Hanging lantern inside arch
    const hangL = createSunsetLantern(mats, 'hanging');
    hangL.position.set(px - side * 0.52, postH - 0.22, 0.14);
    g.add(hangL);

    // World collider for pedestal
    const wPost = spToWorld(0, -px);
    circleColliders.push({
      id: `col_sp_arch_post_${side > 0 ? 'l' : 'r'}`,
      x: wPost.x,
      z: wPost.z,
      radius: 0.52,
    });
  }

  // Graceful arched timber crossbeam spanning the entrance (Ref 3 & 5)
  const archPts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = THREE.MathUtils.lerp(-spanHalf - 0.25, spanHalf + 0.25, t);
    const y = postH - 0.18 + Math.sin(t * Math.PI) * 0.62;
    archPts.push(new THREE.Vector3(x, y, 0.14));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archBeam = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, 18, 0.145, 8, false),
    mats.darkTeak
  );
  archBeam.castShadow = true;
  g.add(archBeam);

  // Carved "SUNSET PIER" timber fascia plaque
  const signTex = createTextSignTexture('SUNSET PIER', 'PARADISE ISLAND WATERFRONT', {
    bg: '#342114',
    accent: '#ffcb74',
    width: 512,
    height: 156,
  });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.62 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.54, 0.10), [
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    signMat,
    signMat,
  ]);
  signBoard.position.set(0, postH + 0.08, 0.14);
  signBoard.castShadow = true;
  g.add(signBoard);

  return g;
}

/**
 * Interactive Standalone Wooden Bench (Reference 3).
 */
export function buildSunsetBench(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_Bench_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (let p = 0; p < 3; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.15), mats.warmTimber);
    plank.position.set(0, 0.45, -0.15 + p * 0.16);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }
  for (const sx of [-0.66, 0.66]) {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.09), mats.darkTeak);
    frontLeg.position.set(sx, 0.22, 0.16);
    g.add(frontLeg);
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.90, 0.09), mats.darkTeak);
    backLeg.position.set(sx, 0.45, -0.20);
    backLeg.rotation.x = -0.14;
    g.add(backLeg);
  }
  for (const by of [0.68, 0.84]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.05), mats.warmTimber);
    slat.position.set(0, by, -0.24);
    slat.rotation.x = -0.14;
    g.add(slat);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.56 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 0.98);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: `Sit on ${label}`,
    position: exitPos.clone(),
    radius: 2.15,
    seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.06),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Interactive Outdoor Lounge Chair with cream cushions (Reference 3).
 */
export function buildSunsetLoungeChair(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_LoungeChair_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.10, 0.78), mats.darkTeak);
  base.position.set(0, 0.34, 0);
  base.castShadow = true;
  g.add(base);

  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.33, 0.33]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), mats.darkTeak);
      leg.position.set(sx, 0.17, sz);
      g.add(leg);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.76), mats.warmTimber);
    arm.position.set(sx, 0.50, 0);
    g.add(arm);
  }

  const seatCush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.68), mats.creamFabric);
  seatCush.position.set(0, 0.45, 0.02);
  seatCush.castShadow = true;
  g.add(seatCush);

  const backCush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.14), mats.creamFabric);
  backCush.position.set(0, 0.70, -0.28);
  backCush.rotation.x = -0.18;
  g.add(backCush);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.48 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 0.96);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: `Relax in ${label}`,
    position: exitPos.clone(),
    radius: 2.05,
    seatPosition: new THREE.Vector3(x, y + 0.05, z).addScaledVector(fwd, 0.04),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Interactive Reclining Wooden Deck Lounger with cream pad & pillow (Reference 3).
 */
export function buildSunsetDeckLounger(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_DeckLounger_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 1.82), mats.warmTimber);
  frame.position.set(0, 0.30, 0);
  frame.castShadow = true;
  g.add(frame);

  for (const sx of [-0.32, 0.32]) {
    for (const sz of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.30, 0.07), mats.darkTeak);
      leg.position.set(sx, 0.15, sz);
      g.add(leg);
    }
  }

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 1.24), mats.creamFabric);
  mattress.position.set(0, 0.40, 0.24);
  g.add(mattress);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 0.62), mats.creamFabric);
  backrest.position.set(0, 0.56, -0.58);
  backrest.rotation.x = 0.55;
  g.add(backrest);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.24), mats.navyFabric);
  pillow.position.set(0, 0.68, -0.72);
  pillow.rotation.x = 0.45;
  g.add(pillow);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.65 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.28);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: `Lounge on ${label}`,
    position: exitPos.clone(),
    radius: 2.2,
    seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.02),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return g;
}

/**
 * Small square wooden side table (Reference 3).
 */
export function createSmallWoodenTable(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.72), mats.warmTimber);
  top.position.y = 0.52;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  for (const sx of [-0.28, 0.28]) {
    for (const sz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.50, 0.075), mats.darkTeak);
      leg.position.set(sx, 0.25, sz);
      g.add(leg);
    }
  }
  return g;
}

/**
 * Wooden Planter Box with lush tropical foliage (Reference 3).
 */
export function createPierPlanterBox(mats: HarbourMaterialPalette, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.68), mats.warmTimber);
  box.position.y = 0.27;
  box.castShadow = true;
  g.add(box);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.07, 0.74), mats.darkTeak);
  rim.position.y = 0.54;
  g.add(rim);

  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), mats.tropicalBushMat);
  bush.scale.set(1.15, 0.85, 1.15);
  bush.position.y = 0.74;
  g.add(bush);

  const leafGeo = new THREE.PlaneGeometry(0.62, 0.58);
  for (let i = 0; i < 3; i++) {
    const card = new THREE.Mesh(leafGeo, mats.leafClusterCardMat);
    card.position.set(0, 0.88, 0);
    card.rotation.y = (i / 3) * Math.PI;
    g.add(card);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Wooden slatted Waste Bin (Reference 3).
 */
export function createPierWasteBin(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.46), mats.warmTimber);
  body.position.y = 0.36;
  body.castShadow = true;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.06, 0.50), mats.darkTeak);
  rim.position.y = 0.72;
  g.add(rim);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.36), mats.darkIron);
  inner.position.y = 0.73;
  g.add(inner);
  return g;
}

/**
 * Orange & White Lifebuoy Safety Ring mounted on a timber post (Reference 3).
 */
export function createLifebuoyPost(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.38, 8), mats.darkTeak);
  post.position.y = 0.69;
  post.castShadow = true;
  g.add(post);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.085, 8, 18), mats.lifeRingOrange);
  ring.position.set(0, 0.96, 0.12);
  g.add(ring);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.18), mats.lifeRingWhite);
    stripe.position.set(Math.cos(a) * 0.30, 0.96 + Math.sin(a) * 0.30, 0.12);
    stripe.rotation.z = a;
    g.add(stripe);
  }
  return g;
}

/**
 * Yellow "CAUTION: DEEP WATER" Safety Sign on timber post (Reference 3).
 */
export function createCautionWaterSign(mats: HarbourMaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.45, 0.085), mats.darkTeak);
  post.position.y = 0.725;
  g.add(post);

  const tex = createTextSignTexture('CAUTION', 'DEEP WATER', {
    bg: '#f0b828',
    accent: '#1b1a18',
    width: 256,
    height: 256,
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.04), [
    mats.darkIron,
    mats.darkIron,
    mats.darkIron,
    mats.darkIron,
    mat,
    mats.darkIron,
  ]);
  plate.position.set(0, 1.24, 0.05);
  g.add(plate);
  return g;
}

/**
 * Metallic Safety Ladder descending from the Lower Boat-Landing Deck into the water (Ref 2 & 3).
 */
export function createWaterSafetyLadder(mats: HarbourMaterialPalette, height = 1.65): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, height + 0.55, 8), mats.chromeMetal);
    rail.position.set(sx, -height * 0.5 + 0.25, 0);
    g.add(rail);
  }
  const rungs = 5;
  for (let i = 0; i < rungs; i++) {
    const ry = 0.08 - i * (height / rungs);
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), mats.chromeMetal);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, ry, 0);
    g.add(rung);
  }
  return g;
}

/**
 * Builds one of the two Side Pergola Viewing Platforms (Left or Right branch off Main Walkway)
 * with slatted pergola roof, hanging lanterns, built-in L-shaped cushioned sofa & small table (Ref 2 & 3).
 */
export function buildSidePergolaPlatform(
  side: 'north' | 'south',
  uCenter: number,
  vCenter: number,
  uLen: number,
  vWidth: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_SidePergola_${side}`;

  const wPos = spToWorld(uCenter, vCenter);
  g.position.set(wPos.x, SP_DECK_Y, wPos.z);
  g.rotation.y = SP_ROT_Y;

  // In local coords (rotated by SP_ROT_Y):
  // local +Z = +u (seaward), local -X = +v (south/right), local +X = -v (north/left)
  const signX = side === 'north' ? 1 : -1;
  const hwX = vWidth * 0.5;
  const hwZ = uLen * 0.5;

  // Timber platform deck slab
  const deck = new THREE.Mesh(new THREE.BoxGeometry(vWidth, 0.22, uLen), mats.dockTimber);
  deck.position.y = -0.11;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Dark teak edge fascia beams
  const beamOuter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, uLen + 0.08), mats.darkTeak);
  beamOuter.position.set(signX * (hwX - 0.06), -0.16, 0);
  g.add(beamOuter);

  // 4 water pilings beneath corners
  for (const sx of [-hwX + 0.3, hwX - 0.3]) {
    for (const sz of [-hwZ + 0.3, hwZ - 0.3]) {
      const pile = createWaterPiling(mats, -0.18, -3.5 - SP_DECK_Y, 0.155);
      pile.position.set(sx, 0, sz);
      g.add(pile);
    }
  }

  // Slatted Pergola Canopy over outer 3.3m of platform
  const pH = 2.72;
  const pX0 = signX * (hwX - 0.24);
  const pX1 = signX * (hwX - 3.35);
  const pZ0 = -hwZ + 0.28;
  const pZ1 = hwZ - 0.28;

  for (const px of [pX0, pX1]) {
    for (const pz of [pZ0, pZ1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, pH, 0.16), mats.darkTeak);
      col.position.set(px, pH * 0.5, pz);
      col.castShadow = true;
      g.add(col);
    }
  }

  // Pergola crossbeams & slatted rafters
  for (const pz of [pZ0, pZ1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(pX0 - pX1) + 0.55, 0.16, 0.14), mats.darkTeak);
    beam.position.set((pX0 + pX1) * 0.5, pH + 0.04, pz);
    beam.castShadow = true;
    g.add(beam);
  }
  const slatCount = 10;
  for (let i = 0; i < slatCount; i++) {
    const t = i / (slatCount - 1);
    const sz = THREE.MathUtils.lerp(pZ0 - 0.22, pZ1 + 0.22, t);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(pX0 - pX1) + 0.42, 0.08, 0.11), mats.warmTimber);
    slat.position.set((pX0 + pX1) * 0.5, pH + 0.15, sz);
    slat.castShadow = true;
    g.add(slat);
  }

  // Two warm hanging lanterns under the pergola
  for (const lz of [-0.95, 0.95]) {
    const l = createSunsetLantern(mats, 'hanging');
    l.position.set((pX0 + pX1) * 0.5, pH + 0.02, lz);
    g.add(l);
  }

  // Wooden X-braced safety railings along outer, seaward, and landward edges (inner edge open to main walkway!)
  const outerX = signX * (hwX - 0.08);
  const innerX = -signX * (hwX - 0.08);
  g.add(buildPierRailingSpan(new THREE.Vector3(outerX, 0, -hwZ + 0.08), new THREE.Vector3(outerX, 0, hwZ - 0.08), mats, 'x_brace'));
  g.add(buildPierRailingSpan(new THREE.Vector3(innerX, 0, -hwZ + 0.08), new THREE.Vector3(outerX, 0, -hwZ + 0.08), mats, 'x_brace'));
  g.add(buildPierRailingSpan(new THREE.Vector3(innerX, 0, hwZ - 0.08), new THREE.Vector3(outerX, 0, hwZ - 0.08), mats, 'x_brace'));

  // Corner deck lanterns on outer railing posts
  for (const sz of [-hwZ + 0.12, hwZ - 0.12]) {
    const dl = createSunsetLantern(mats, 'deck_lantern');
    dl.position.set(outerX, 0.98, sz);
    g.add(dl);
  }

  // Built-in Cushioned Sofa along the outer railing facing inward/seaward + Small Wooden Table
  const sofaX = signX * (hwX - 0.68);
  const sofaGroup = new THREE.Group();
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 2.45), mats.darkTeak);
  sofaBase.position.set(sofaX, 0.18, 0);
  sofaBase.castShadow = true;
  sofaGroup.add(sofaBase);

  const sofaCush = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.14, 2.36), mats.creamFabric);
  sofaCush.position.set(sofaX, 0.43, 0);
  sofaGroup.add(sofaCush);

  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 2.36), mats.creamFabric);
  sofaBack.position.set(sofaX + signX * 0.28, 0.68, 0);
  sofaGroup.add(sofaBack);

  // Throw pillows
  for (const pz of [-0.75, 0.75]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.34), mats.navyFabric);
    pil.position.set(sofaX + signX * 0.16, 0.64, pz);
    pil.rotation.z = -signX * 0.22;
    sofaGroup.add(pil);
  }

  const sofaId = `sp_pergola_sofa_${side}`;
  tagHarbourInteractable(sofaGroup, sofaId);
  g.add(sofaGroup);

  // Small wooden table in front of sofa
  const tableX = signX * (hwX - 1.65);
  const table = createSmallWoodenTable(mats);
  table.position.set(tableX, 0, 0);
  g.add(table);

  // World-space collider & interactive Sit trigger for the Pergola Sofa
  const sofaV = vCenter - sofaX; // remember local X = -v!
  const sofaWorld = spToWorld(uCenter, sofaV);
  circleColliders.push({ id: `col_${sofaId}`, x: sofaWorld.x, z: sofaWorld.z, radius: 0.72 });

  const tableWorld = spToWorld(uCenter, vCenter - tableX);
  circleColliders.push({ id: `col_sp_pergola_tbl_${side}`, x: tableWorld.x, z: tableWorld.z, radius: 0.44 });

  // Seat facing inward toward the table & ocean view
  const seatRotY = SP_ROT_Y + (side === 'north' ? -Math.PI * 0.5 : Math.PI * 0.5);
  const exitWorld = spToWorld(uCenter, vCenter - (sofaX - signX * 1.45));
  interactables.push({
    id: sofaId,
    kind: 'sit',
    label: side === 'north' ? 'North Pergola Lounge Sofa' : 'South Pergola Lounge Sofa',
    actionVerb: 'Relax on Pergola Sofa',
    position: new THREE.Vector3(exitWorld.x, SP_DECK_Y, exitWorld.z),
    radius: 2.35,
    seatPosition: new THREE.Vector3(sofaWorld.x, SP_DECK_Y + 0.06, sofaWorld.z),
    seatRotationY: seatRotY,
    exitPosition: new THREE.Vector3(exitWorld.x, SP_DECK_Y, exitWorld.z),
  });

  return g;
}

/**
 * Builds the Grand Thatched-Roof Sunset Gazebo on the Main Panoramic Viewing Deck
 * with tiered palm-thatch hipped roof, heavy teak columns, iron brackets, hanging lanterns,
 * built-in L-shaped cushioned seating & wooden coffee table (Reference 2, 3 & 5).
 */
export function buildMainSunsetGazebo(
  uCenter: number,
  vCenter: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = 'SunsetPier_MainThatchedGazebo';

  const wPos = spToWorld(uCenter, vCenter);
  g.position.set(wPos.x, SP_DECK_Y, wPos.z);
  g.rotation.y = SP_ROT_Y;

  const halfW = 2.45;
  const halfD = 2.45;
  const postH = 3.05;

  // Slightly raised hardwood gazebo plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.2, 0.10, halfD * 2 + 0.2), mats.warmTimber);
  plinth.position.y = 0.05;
  plinth.receiveShadow = true;
  tagHarbourWalkable(plinth);
  g.add(plinth);

  // 4 Heavy corner timber posts with stone/iron bases & knee braces
  let pIdx = 0;
  for (const sx of [-halfW + 0.18, halfW - 0.18]) {
    for (const sz of [-halfD + 0.18, halfD - 0.18]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, postH, 0.22), mats.darkTeak);
      col.position.set(sx, postH * 0.5 + 0.08, sz);
      col.castShadow = true;
      g.add(col);

      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.26), mats.darkIron);
      bracket.position.set(sx, 0.22, sz);
      g.add(bracket);

      const topBracket = bracket.clone();
      topBracket.position.y = postH - 0.05;
      g.add(topBracket);

      const wCol = spToWorld(uCenter + sz, vCenter - sx);
      circleColliders.push({
        id: `col_sp_gaz_post_${pIdx++}`,
        x: wCol.x,
        z: wCol.z,
        radius: 0.26,
      });
    }
  }

  // Timber eaves beams
  const beamW = new THREE.BoxGeometry(halfW * 2 + 0.55, 0.20, 0.18);
  const beamD = new THREE.BoxGeometry(0.18, 0.20, halfD * 2 + 0.55);
  for (const sz of [-halfD + 0.18, halfD - 0.18]) {
    const b = new THREE.Mesh(beamW, mats.darkTeak);
    b.position.set(0, postH + 0.08, sz);
    g.add(b);
  }
  for (const sx of [-halfW + 0.18, halfW - 0.18]) {
    const b = new THREE.Mesh(beamD, mats.darkTeak);
    b.position.set(sx, postH + 0.08, 0);
    g.add(b);
  }

  // Tiered Tropical Palm-Thatch Hipped Roof (matching Reference 2 & 3!)
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.45, 1.55, 4), mats.thatchRoof);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.position.y = postH + 0.88;
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  g.add(lowerRoof);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.95, 4), mats.thatchRoof);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.y = postH + 1.98;
  upperRoof.castShadow = true;
  g.add(upperRoof);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.42, 8), mats.darkTeak);
  finial.position.y = postH + 2.58;
  g.add(finial);

  // Warm central hanging chandelier lantern + 2 corner lanterns
  const centerLantern = createSunsetLantern(mats, 'hanging');
  centerLantern.position.set(0, postH + 0.02, 0);
  g.add(centerLantern);

  for (const sx of [-1.45, 1.45]) {
    const sideL = createSunsetLantern(mats, 'hanging');
    sideL.position.set(sx, postH, 1.45);
    g.add(sideL);
  }

  // Built-in L-shaped Cushioned Gazebo Sofa along the back-north edges facing the sunset horizon!
  const sofaGroup = new THREE.Group();
  // Back section (along -Z / landward side facing +Z seaward sunset)
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.36, 0.78), mats.darkTeak);
  b1.position.set(0.35, 0.24, -1.52);
  sofaGroup.add(b1);
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.14, 0.72), mats.creamFabric);
  c1.position.set(0.35, 0.49, -1.52);
  sofaGroup.add(c1);
  const bk1 = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.44, 0.16), mats.creamFabric);
  bk1.position.set(0.35, 0.74, -1.82);
  sofaGroup.add(bk1);

  // Side return section (along +X / north edge facing -X south)
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.36, 2.25), mats.darkTeak);
  b2.position.set(1.42, 0.24, -0.35);
  sofaGroup.add(b2);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 2.18), mats.creamFabric);
  c2.position.set(1.42, 0.49, -0.35);
  sofaGroup.add(c2);
  const bk2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 2.18), mats.creamFabric);
  bk2.position.set(1.72, 0.74, -0.35);
  sofaGroup.add(bk2);

  // Decorative accent pillows
  for (const [px, pz] of [[-0.45, -1.68], [0.95, -1.68], [1.56, 0.15]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.16), mats.navyFabric);
    pil.position.set(px, 0.70, pz);
    sofaGroup.add(pil);
  }

  tagHarbourInteractable(sofaGroup, 'sp_gazebo_lsofa');
  g.add(sofaGroup);

  // Wooden coffee table inside gazebo
  const table = createSmallWoodenTable(mats);
  table.position.set(-0.05, 0.08, -0.15);
  g.add(table);

  const tblWorld = spToWorld(uCenter - 0.15, vCenter + 0.05);
  circleColliders.push({ id: 'col_sp_gazebo_table', x: tblWorld.x, z: tblWorld.z, radius: 0.48 });

  const seatWorld = spToWorld(uCenter - 1.48, vCenter - 0.35);
  const exitWorld = spToWorld(uCenter - 0.25, vCenter + 1.15);
  circleColliders.push({ id: 'col_sp_gazebo_sofa_1', x: seatWorld.x, z: seatWorld.z, radius: 0.65 });

  interactables.push({
    id: 'sp_gazebo_lsofa',
    kind: 'sit',
    label: 'Sunset Gazebo Sofa',
    actionVerb: 'Relax inside Sunset Gazebo',
    position: new THREE.Vector3(exitWorld.x, SP_DECK_Y, exitWorld.z),
    radius: 2.6,
    seatPosition: new THREE.Vector3(seatWorld.x, SP_DECK_Y + 0.12, seatWorld.z),
    seatRotationY: SP_ROT_Y, // Facing directly seaward toward the golden sunset horizon!
    exitPosition: new THREE.Vector3(exitWorld.x, SP_DECK_Y, exitWorld.z),
  });

  return g;
}

/**
 * Interactive Sunset Pier Information Board with custom painted pier map (Reference 3).
 */
export function buildSunsetInfoBoard(
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_InfoBoard_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  for (const sx of [-0.74, 0.74]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.18, 0.11), mats.darkTeak);
    post.position.set(sx, 1.09, 0);
    post.castShadow = true;
    g.add(post);
  }

  // Painted Sunset Pier map canvas
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx2 = c.getContext('2d')!;
  const bgGrad = ctx2.createLinearGradient(0, 0, 0, 320);
  bgGrad.addColorStop(0, '#f8e6c8');
  bgGrad.addColorStop(1, '#e8cfa6');
  ctx2.fillStyle = bgGrad;
  ctx2.fillRect(0, 0, 512, 320);
  ctx2.strokeStyle = '#4e331c';
  ctx2.lineWidth = 10;
  ctx2.strokeRect(10, 10, 492, 300);

  ctx2.fillStyle = '#3b2414';
  ctx2.fillRect(20, 20, 472, 52);
  ctx2.fillStyle = '#ffd584';
  ctx2.font = 'bold 26px Georgia, serif';
  ctx2.textAlign = 'center';
  ctx2.fillText('SUNSET PIER · PARADISE ISLAND', 256, 54);

  // Stylized pier layout diagram
  ctx2.fillStyle = '#24b4ba';
  ctx2.fillRect(24, 82, 464, 212);
  // Pier stem + branches + viewing deck
  ctx2.fillStyle = '#9c6838';
  ctx2.fillRect(62, 174, 290, 28); // Main walkway
  ctx2.fillRect(168, 126, 44, 124); // Side pergolas
  ctx2.fillRect(245, 200, 36, 52); // Boat landing
  ctx2.fillRect(344, 124, 108, 128); // Main viewing deck
  ctx2.fillStyle = '#d4a660';
  ctx2.fillRect(374, 146, 56, 56); // Thatched gazebo

  ctx2.fillStyle = '#fff9eb';
  ctx2.font = 'bold 14px sans-serif';
  ctx2.fillText('Entrance Arch', 92, 162);
  ctx2.fillText('Side Pergolas', 190, 118);
  ctx2.fillText('Boat Landing', 262, 272);
  ctx2.fillText('Sunset Gazebo', 398, 274);

  const mapTex = new THREE.CanvasTexture(c);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const mapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.68 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.98, 0.09), mats.darkTeak);
  frame.position.set(0, 1.48, 0);
  frame.castShadow = true;
  g.add(frame);

  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.84), mapMat);
  panel.position.set(0, 1.48, 0.052);
  g.add(panel);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.10, 0.42), mats.warmTimber);
  cap.position.set(0, 2.08, 0);
  cap.castShadow = true;
  g.add(cap);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.62 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'sp_info_board',
    label: 'Sunset Pier Guide Board',
    actionVerb: 'Read Sunset Pier Map',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.15),
    radius: 2.35,
  });

  return g;
}

/**
 * Interactive Multi-Blade Directional Signpost (Reference 3).
 */
export function buildSunsetDirectionSign(
  id: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  blades: { label: string; yaw: number; height: number }[],
  ctx: SunsetPierStructureContext
): THREE.Group {
  const { mats, circleColliders, interactables } = ctx;
  const g = new THREE.Group();
  g.name = `SunsetPier_DirectionSign_${id}`;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.32, 0.12), mats.darkTeak);
  post.position.y = 1.16;
  post.castShadow = true;
  g.add(post);

  for (const b of blades) {
    const tex = createTextSignTexture(b.label, '', {
      bg: '#4b301c',
      accent: '#ffd480',
      width: 384,
      height: 96,
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.76 });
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
    kind: 'sp_direction_sign',
    label: 'Sunset Pier Directional Sign',
    actionVerb: 'Read Island Directions',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.05),
    radius: 2.25,
  });

  return g;
}
