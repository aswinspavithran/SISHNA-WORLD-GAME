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
 * Helper: builds a weathered timber railing post with rope-lashing collar and optional wooden peg,
 * matching Waterfall Valley Reference 3 (E.1 Wooden Railing Styles & F. Rope Binding).
 */
export function createRopeBoundPost(
  height: number,
  mats: HarbourMaterialPalette,
  thickness = 0.18,
  withRope = true
): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(thickness, height, thickness),
    mats.darkTeak
  );
  post.position.y = height * 0.5;
  post.castShadow = true;
  post.receiveShadow = true;
  g.add(post);

  // Weathered chamfered cap
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(thickness * 1.12, 0.06, thickness * 1.12),
    mats.warmTimber
  );
  cap.position.y = height + 0.02;
  g.add(cap);

  if (withRope) {
    // Upper & mid rope-lashing collars
    const ropeGeo = new THREE.TorusGeometry(thickness * 0.66, 0.032, 6, 12);
    for (const ry of [height * 0.82, height * 0.48]) {
      const rope = new THREE.Mesh(ropeGeo, mats.ropeMat);
      rope.rotation.x = Math.PI / 2;
      rope.position.y = ry;
      g.add(rope);
    }
  }

  return g;
}

/**
 * Helper: builds a rustic wooden resting bench matching Reference 3 (D.1 Bench Detail),
 * tagged as an interactive sittable object.
 */
export function createWaterfallBench(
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
  const bg = new THREE.Group();
  bg.position.set(x, y, z);
  bg.rotation.y = rotY;

  // Heavy timber plank seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.54), mats.warmTimber);
  seat.position.set(0, 0.45, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bg.add(seat);

  // Slatted backrest
  const backUpper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 0.07), mats.warmTimber);
  backUpper.position.set(0, 0.86, -0.24);
  backUpper.rotation.x = -0.14;
  bg.add(backUpper);

  const backLower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.07), mats.warmTimber);
  backLower.position.set(0, 0.66, -0.22);
  backLower.rotation.x = -0.14;
  bg.add(backLower);

  // Timber legs & backrest supports
  for (const lx of [-0.74, 0.74]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.45, 0.11), mats.darkTeak);
    legF.position.set(lx, 0.225, 0.18);
    legF.castShadow = true;
    bg.add(legF);

    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), mats.darkTeak);
    legB.position.set(lx, 0.48, -0.20);
    legB.castShadow = true;
    bg.add(legB);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), mats.darkTeak);
    brace.position.set(lx, 0.24, 0);
    bg.add(brace);
  }

  tagHarbourInteractable(bg, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.78 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.05);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit on Wooden Bench',
    position: exitPos.clone(),
    radius: 2.3,
    seatPosition: new THREE.Vector3(x, y + 0.06, z).addScaledVector(fwd, 0.05),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  return bg;
}

export interface ArchedBridgeSpec {
  name: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  baseY: number;
  archH: number;
  halfW: number;
  segments: number;
  pilingBottomY: number;
  pilingIndices: number[];
}

/**
 * Builds an arched weathered-timber bridge with rope-bound railing posts, double handrails,
 * curved side stringers, deep water timber pilings, and stone masonry abutments
 * (Reference 3A.1 Large Wooden Bridge & 3A.2 Small Wooden Bridge).
 */
export function buildArchedWaterfallBridge(
  spec: ArchedBridgeSpec,
  mats: HarbourMaterialPalette
): THREE.Group {
  const bridge = new THREE.Group();
  bridge.name = spec.name;

  const dx = spec.endX - spec.startX;
  const dz = spec.endZ - spec.startZ;
  const totalLen = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz); // local +Z goes from start -> end

  bridge.position.set(spec.startX, 0, spec.startZ);
  bridge.rotation.y = yaw;

  const w = spec.halfW * 2;
  const segs = spec.segments;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const z0 = t0 * totalLen;
    const z1 = t1 * totalLen;
    const zm = (z0 + z1) * 0.5;

    const y0 = spec.baseY + Math.sin(t0 * Math.PI) * spec.archH;
    const y1 = spec.baseY + Math.sin(t1 * Math.PI) * spec.archH;
    const ym = (y0 + y1) * 0.5;

    const segLen = Math.hypot(z1 - z0, y1 - y0) + 0.06;
    const slopeX = -Math.atan2(y1 - y0, z1 - z0);

    // Weathered plank deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, segLen), mats.dockTimber);
    deck.position.set(0, ym - 0.11, zm);
    deck.rotation.x = slopeX;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    bridge.add(deck);

    // Curved structural stringer beams & double rails on both sides
    for (const side of [-1, 1]) {
      const sx = side * (spec.halfW + 0.05);

      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, segLen + 0.03), mats.darkTeak);
      stringer.position.set(sx, ym - 0.18, zm);
      stringer.rotation.x = slopeX;
      stringer.castShadow = true;
      bridge.add(stringer);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, segLen + 0.05), mats.warmTimber);
      topRail.position.set(sx, ym + 0.96, zm);
      topRail.rotation.x = slopeX;
      bridge.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, segLen + 0.05), mats.warmTimber);
      midRail.position.set(sx, ym + 0.54, zm);
      midRail.rotation.x = slopeX;
      bridge.add(midRail);
    }
  }

  // Rope-bound railing posts & water support pilings with diagonal cross-bracing
  const postStep = Math.max(2, Math.round(segs / 7));
  for (let i = 0; i <= segs; i += postStep) {
    const t = i / segs;
    const pz = t * totalLen;
    const py = spec.baseY + Math.sin(t * Math.PI) * spec.archH;

    for (const side of [-1, 1]) {
      const sx = side * (spec.halfW + 0.05);
      const post = createRopeBoundPost(1.12, mats, 0.18, true);
      post.position.set(sx, py - 0.04, pz);
      bridge.add(post);
    }
  }

  // Ensure final end posts always exist
  for (const side of [-1, 1]) {
    const sx = side * (spec.halfW + 0.05);
    const endPost = createRopeBoundPost(1.12, mats, 0.18, true);
    endPost.position.set(sx, spec.baseY - 0.04, totalLen);
    bridge.add(endPost);
  }

  // Sturdy timber pilings descending into pool bed
  for (const pIdx of spec.pilingIndices) {
    const t = pIdx / segs;
    const pz = t * totalLen;
    const py = spec.baseY + Math.sin(t * Math.PI) * spec.archH;
    const pilingH = Math.max(1.8, py - spec.pilingBottomY);
    for (const side of [-1, 1]) {
      const pile = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.24, pilingH, 9),
        mats.darkTeak
      );
      pile.position.set(side * (spec.halfW - 0.18), py - pilingH * 0.5 - 0.16, pz);
      pile.castShadow = true;
      bridge.add(pile);
    }
    // Horizontal cross-beam tying the two pilings together
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.18, 0.18), mats.darkTeak);
    crossBeam.position.set(0, py - 0.45, pz);
    bridge.add(crossBeam);
  }

  // Stone masonry abutments at both ends grounded into the riverbanks
  for (const az of [-0.45, totalLen + 0.45]) {
    const abut = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.0, 2.8, 1.5),
      mats.stonePillar
    );
    abut.position.set(0, spec.baseY - 1.38, az);
    abut.receiveShadow = true;
    abut.castShadow = true;
    bridge.add(abut);
  }

  return bridge;
}

export interface ViewingPlatformSpec {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  /** Which side stays open for trail entry ('south' | 'north' | 'west' | 'east') */
  openSide: 'south' | 'north' | 'west' | 'east';
  stiltBottomY: number;
  withBench?: boolean;
  benchLabel?: string;
}

/**
 * Builds an elevated timber Waterfall Viewing Platform / Observation Deck with
 * braced timber stilts, stone footings, rope-bound corner posts, double railings,
 * and optional interactive viewing bench (Reference 3B.1 & 3B.2).
 */
export function buildViewingPlatform(
  spec: ViewingPlatformSpec,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, spec.y, spec.z);
  g.rotation.y = spec.rotY;

  const hw = spec.width * 0.5;
  const hd = spec.depth * 0.5;

  // Main timber plank deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.24, spec.depth), mats.dockTimber);
  deck.position.y = -0.12;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Perimeter rim beams
  const rimF = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.2, 0.30, 0.22), mats.darkTeak);
  rimF.position.set(0, -0.22, hd);
  g.add(rimF);
  const rimB = rimF.clone();
  rimB.position.set(0, -0.22, -hd);
  g.add(rimB);
  const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, spec.depth + 0.2), mats.darkTeak);
  rimL.position.set(-hw, -0.22, 0);
  g.add(rimL);
  const rimR = rimL.clone();
  rimR.position.set(hw, -0.22, 0);
  g.add(rimR);

  // Heavy braced support stilts descending down into the cliffside + stone footings
  const stiltH = Math.max(2.6, spec.y - spec.stiltBottomY);
  const stiltPositions: [number, number][] = [
    [-hw + 0.25, -hd + 0.25],
    [hw - 0.25, -hd + 0.25],
    [-hw + 0.25, hd - 0.25],
    [hw - 0.25, hd - 0.25],
  ];
  for (const [sx, sz] of stiltPositions) {
    const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.26, stiltH, 0.26), mats.darkTeak);
    stilt.position.set(sx, -stiltH * 0.5 - 0.15, sz);
    stilt.castShadow = true;
    g.add(stilt);

    const footing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.65, 0.56), mats.stonePillar);
    footing.position.set(sx, -stiltH + 0.15, sz);
    g.add(footing);
  }

  // Diagonal X-bracing beneath the deck (Reference 3B.1 Support Structure)
  const braceLen = Math.hypot(spec.width - 0.6, Math.min(2.8, stiltH * 0.65));
  const braceAng = Math.atan2(Math.min(2.8, stiltH * 0.65), spec.width - 0.6);
  for (const sz of [-hd + 0.25, hd - 0.25]) {
    for (const dir of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(braceLen, 0.14, 0.14), mats.darkTeak);
      br.position.set(0, -Math.min(1.55, stiltH * 0.35), sz);
      br.rotation.z = dir * braceAng;
      g.add(br);
    }
  }

  // Safety railings on 3 sides (leaving openSide clear for entry!)
  const addRailSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(x1 - x0, z1 - z0);
    const xm = (x0 + x1) * 0.5;
    const zm = (z0 + z1) * 0.5;

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, len + 0.08), mats.warmTimber);
    top.position.set(xm, 0.96, zm);
    top.rotation.y = ang;
    g.add(top);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len + 0.08), mats.warmTimber);
    mid.position.set(xm, 0.54, zm);
    mid.rotation.y = ang;
    g.add(mid);

    const p0 = createRopeBoundPost(1.12, mats, 0.18, true);
    p0.position.set(x0, 0, z0);
    g.add(p0);
    const pMid = createRopeBoundPost(1.06, mats, 0.14, false);
    pMid.position.set(xm, 0, zm);
    g.add(pMid);
    const p1 = createRopeBoundPost(1.12, mats, 0.18, true);
    p1.position.set(x1, 0, z1);
    g.add(p1);
  };

  if (spec.openSide !== 'north') addRailSegment(-hw, -hd, hw, -hd);
  if (spec.openSide !== 'south') addRailSegment(-hw, hd, hw, hd);
  if (spec.openSide !== 'west') addRailSegment(-hw, -hd, -hw, hd);
  if (spec.openSide !== 'east') addRailSegment(hw, -hd, hw, hd);

  // Optional interactive viewing bench placed near the back edge facing the waterfall
  if (spec.withBench) {
    // Bench sits offset toward the back of the platform facing local +X (or -X)
    const localBX = spec.openSide === 'west' ? -hw + 1.05 : spec.openSide === 'east' ? hw - 1.05 : 0;
    const localBZ = spec.openSide === 'south' ? hd - 1.15 : spec.openSide === 'north' ? -hd + 1.15 : 0;
    const localBenchRot =
      spec.openSide === 'west'
        ? Math.PI * 0.5
        : spec.openSide === 'east'
          ? -Math.PI * 0.5
          : spec.openSide === 'south'
            ? Math.PI
            : 0;
    const c = Math.cos(spec.rotY);
    const s = Math.sin(spec.rotY);
    const wx = spec.x + localBX * c + localBZ * s;
    const wz = spec.z - localBX * s + localBZ * c;
    const worldRot = spec.rotY + localBenchRot;

    const bench = createWaterfallBench(
      `${spec.id}_bench`,
      spec.benchLabel ?? `${spec.name} Bench`,
      wx,
      spec.y,
      wz,
      worldRot,
      mats,
      circleColliders,
      interactables
    );
    // Attach bench in world space by adding to parent group outside local transform?
    // Easier: build bench in world coordinates and return inside a wrapper, OR convert to local:
    bench.position.set(localBX, 0, localBZ);
    bench.rotation.y = localBenchRot;
    g.add(bench);
  }

  return g;
}

/**
 * Builds the Resting Gazebo / Small Shelter (Reference 3D.1) with pitched weathered thatch roof,
 * exposed timber rafters, 4 heavy teak columns on stone plinths, raised wooden floor,
 * and 2 interactive wooden resting benches!
 */
export function buildRestingGazebo(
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
  g.name = id;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const w = 4.6;
  const d = 3.8;
  const hw = w * 0.5;
  const hd = d * 0.5;

  // Stone foundation & warm plank floor
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.72, d + 0.4), mats.stonePillar);
  base.position.y = -0.34;
  base.receiveShadow = true;
  g.add(base);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), mats.dockTimber);
  floor.position.y = 0.04;
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  // 4 Heavy Teak Columns with stone base plinths & knee braces
  const colH = 2.85;
  const cols: [number, number][] = [
    [-hw + 0.32, -hd + 0.32],
    [hw - 0.32, -hd + 0.32],
    [-hw + 0.32, hd - 0.32],
    [hw - 0.32, hd - 0.32],
  ];
  for (const [cx, cz] of cols) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), mats.stonePillar);
    plinth.position.set(cx, 0.24, cz);
    g.add(plinth);

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, colH, 0.24), mats.darkTeak);
    col.position.set(cx, 0.12 + colH * 0.5, cz);
    col.castShadow = true;
    g.add(col);

    // Subtle column collider in world space
    const cs = Math.cos(rotY);
    const sn = Math.sin(rotY);
    circleColliders.push({
      id: `col_${id}_post_${cx.toFixed(1)}_${cz.toFixed(1)}`,
      x: x + cx * cs + cz * sn,
      z: z - cx * sn + cz * cs,
      radius: 0.34,
    });
  }

  // Horizontal eaves beams & exposed interior truss rafters
  const beamY = 0.12 + colH;
  for (const bz of [-hd + 0.32, hd - 0.32]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.22), mats.darkTeak);
    beam.position.set(0, beamY, bz);
    g.add(beam);
  }
  for (const bx of [-hw + 0.32, hw - 0.32]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, d), mats.darkTeak);
    beam.position.set(bx, beamY, 0);
    g.add(beam);
  }

  // Pitched Gable Thatch Roof (two sloped eaves + ridge beam)
  const roofH = 1.45;
  const slopeLen = Math.hypot(hd + 0.65, roofH);
  const slopeAng = Math.atan2(roofH, hd + 0.65);
  for (const side of [-1, 1]) {
    const roofSlope = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.1, 0.26, slopeLen),
      mats.thatchRoof
    );
    roofSlope.position.set(0, beamY + roofH * 0.5, side * (hd + 0.65) * 0.5);
    roofSlope.rotation.x = side * slopeAng;
    roofSlope.castShadow = true;
    roofSlope.receiveShadow = true;
    g.add(roofSlope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 1.18, 0.22, 0.28), mats.darkTeak);
  ridge.position.set(0, beamY + roofH + 0.04, 0);
  g.add(ridge);

  // 2 Interactive Wooden Benches inside the Resting Gazebo facing out toward the waterfall
  const benchOffsets: [number, number, string][] = [
    [-1.12, -0.78, 'Waterfall Valley Gazebo West Bench'],
    [1.12, -0.78, 'Waterfall Valley Gazebo East Bench'],
  ];
  benchOffsets.forEach(([bx, bz, label], idx) => {
    const cs = Math.cos(rotY);
    const sn = Math.sin(rotY);
    const wx = x + bx * cs + bz * sn;
    const wz = z - bx * sn + bz * cs;
    const bench = createWaterfallBench(
      `${id}_bench_${idx + 1}`,
      label,
      wx,
      y + 0.12,
      wz,
      rotY,
      mats,
      circleColliders,
      interactables
    );
    bench.position.set(bx, 0.12, bz);
    bench.rotation.y = 0;
    g.add(bench);
  });

  // Hanging warm rattan lantern at center ridge
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), mats.darkTeak);
  cord.position.set(0, beamY + 0.45, 0);
  g.add(cord);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), mats.warmLampGlow);
  lantern.position.set(0, beamY + 0.06, 0);
  g.add(lantern);

  return g;
}

/**
 * Builds the rustic wooden "Waterfall Valley" Trail Signboard (Reference 3E.2),
 * tagged as an interactive trail guide info sign.
 */
export function buildWaterfallSignboard(
  id: string,
  title: string,
  subtitle: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Rugged timber post anchored into mossy stones
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.35, 8), mats.darkTeak);
  post.position.y = 1.15;
  post.castShadow = true;
  g.add(post);

  // Stone base collar
  const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 1), mats.stonePillar);
  baseRock.scale.set(1.2, 0.55, 1.1);
  baseRock.position.y = 0.14;
  g.add(baseRock);

  // Wooden plank arrow signboard
  const signTex = createTextSignTexture(title, subtitle, {
    bg: '#4d3018',
    accent: '#f5dc9c',
    width: 512,
    height: 160,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.78,
    metalness: 0.04,
  });

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 0.10), [
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    signMat,
    signMat,
  ]);
  board.position.set(0, 1.88, 0.08);
  board.castShadow = true;
  g.add(board);

  // Rope binding around post & board
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), mats.ropeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 1.56;
  g.add(rope);

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.42 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'wf_info_sign',
    label: 'Waterfall Valley Trail Signboard',
    actionVerb: 'Read Trail Guide',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.15),
    radius: 2.5,
  });

  return g;
}

/**
 * Builds a traversable Stepping Stone Crossing over shallow turquoise stream water
 * (Reference 3C.4 Stepping Stone Crossing) with flat mossy stone tops and white water foam collars.
 */
export function buildSteppingStoneCrossing(
  stones: { x: number; z: number; r: number }[],
  waterY: number,
  mats: HarbourMaterialPalette
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'WaterfallValleySteppingStones';

  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe8ffff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  stones.forEach((st, idx) => {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(st.r * 0.92, st.r * 1.12, 0.65, 9),
      mats.stonePillar
    );
    stone.position.set(st.x, waterY - 0.14, st.z);
    stone.rotation.y = idx * 1.15;
    stone.castShadow = true;
    stone.receiveShadow = true;
    tagHarbourWalkable(stone);
    g.add(stone);

    // Subtle moss rim
    const moss = new THREE.Mesh(
      new THREE.CylinderGeometry(st.r * 0.86, st.r * 0.95, 0.08, 8),
      mats.mossRockMat
    );
    moss.position.set(st.x, waterY + 0.15, st.z);
    moss.scale.set(0.92, 1.0, 0.78);
    g.add(moss);

    // White water ripple collar around stone base
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(st.r * 0.96, st.r * 1.32, 16),
      foamMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.x, waterY + 0.025, st.z);
    g.add(ring);
  });

  return g;
}

/**
 * Unused box collider helper export for type parity if needed by callers.
 */
export type WaterfallColliderRef = HarbourBoxCollider;
