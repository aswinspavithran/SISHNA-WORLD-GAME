import * as THREE from 'three';
import {
  createTextSignTexture,
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourCircleCollider,
  HarbourInteractable,
} from './harbourTypes';
import {
  createRopeBoundPost,
  createWaterfallBench,
} from './waterfallValleyStructures';

/**
 * Helper: builds a warm hanging iron-frame tropical trail lantern (Reference 3 #1 & #11).
 */
export function createHangingLantern(mats: HarbourMaterialPalette, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Chain / rod hanger
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), mats.darkIron);
  rod.position.y = -0.12;
  g.add(rod);

  // Tapered iron cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.16, 4), mats.darkIron);
  cap.position.y = -0.26;
  cap.rotation.y = Math.PI * 0.25;
  g.add(cap);

  // Glowing warm glass core
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.30, 0.20), mats.warmLampGlow);
  core.position.y = -0.47;
  g.add(core);

  // Corner iron bars
  for (const sx of [-0.11, 0.11]) {
    for (const sz of [-0.11, 0.11]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.32, 0.028), mats.darkIron);
      bar.position.set(sx, -0.47, sz);
      g.add(bar);
    }
  }

  // Bottom iron base plate
  const bot = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.25), mats.darkIron);
  bot.position.y = -0.64;
  g.add(bot);

  return g;
}

/**
 * 1. FOREST ENTRANCE GATE / TRAIL MARKER (Reference 3 #1 & Reference 5 top-right):
 * Rugged twin timber posts anchored on stacked mossy stone masonry piers,
 * carved cross-beam with rope lashings, hanging "TROPICAL FOREST" wooden sign plank,
 * and 4 warm hanging iron lanterns flanking the trail entrance.
 */
export function buildForestEntranceGate(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'TropicalForestEntranceGate';
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const halfSpan = 2.55;
  const postH = 3.85;

  // Twin stacked stone masonry base piers + heavy rustic log columns
  for (const side of [-1, 1]) {
    const px = side * halfSpan;

    // Stepped stone pier base
    const stoneLower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), mats.stonePillar);
    stoneLower.position.set(px, 0.30, 0);
    stoneLower.castShadow = true;
    stoneLower.receiveShadow = true;
    g.add(stoneLower);

    const stoneUpper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), mats.mossRockMat);
    stoneUpper.position.set(px, 0.90, 0);
    stoneUpper.castShadow = true;
    g.add(stoneUpper);

    // Heavy timber log post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, postH, 9), mats.darkTeak);
    post.position.set(px, 0.85 + postH * 0.5, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);

    // Rope-lashing collars near top cross-beam
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 7, 14), mats.ropeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(px, 3.85, 0);
    g.add(collar);

    // Outward & inward lantern bracket arms with hanging warm lanterns
    for (const dir of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.11), mats.darkTeak);
      arm.position.set(px + dir * 0.34, 3.42, 0);
      arm.castShadow = true;
      g.add(arm);

      const lantern = createHangingLantern(mats, 0.92);
      lantern.position.set(px + dir * 0.54, 3.38, 0);
      g.add(lantern);
    }

    // World-space collider for each gate pier (leaves 3.5m clear central walkway!)
    const cs = Math.cos(rotY);
    const sn = Math.sin(rotY);
    circleColliders.push({
      id: `col_tf_gate_pier_${side > 0 ? 'r' : 'l'}`,
      x: x + px * cs,
      z: z - px * sn,
      radius: 0.55,
    });
  }

  // Heavy rustic horizontal top cross-beam spanning both posts
  const topBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, halfSpan * 2 + 1.3, 9),
    mats.darkTeak
  );
  topBeam.rotation.z = Math.PI / 2;
  topBeam.position.set(0, 3.92, 0);
  topBeam.castShadow = true;
  g.add(topBeam);

  // Diagonal timber knee braces under cross-beam
  for (const side of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.12), mats.warmTimber);
    brace.position.set(side * (halfSpan - 0.36), 3.62, 0);
    brace.rotation.z = side * 0.72;
    g.add(brace);
  }

  // Hanging carved wooden "TROPICAL FOREST" signboard suspended by chains
  const signTex = createTextSignTexture('TROPICAL FOREST', 'PARADISE ISLAND · NATURE TRAIL', {
    bg: '#4b2d16',
    accent: '#f5dc9c',
    width: 512,
    height: 148,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.68, 0.12), [
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    mats.darkTeak,
    signMat,
    signMat,
  ]);
  signBoard.position.set(0, 3.24, 0);
  signBoard.castShadow = true;
  g.add(signBoard);

  for (const sx of [-0.92, 0.92]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6), mats.ropeMat);
    chain.position.set(sx, 3.66, 0);
    g.add(chain);
  }

  return g;
}

export interface ForestBridgeSpec {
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
  pilingIndices: number[];
  /** 'rope' = rope-and-post railing (Main Trail Bridge), 'timber' = rustic log rails (Small Stream Bridge) */
  railingStyle: 'rope' | 'timber';
}

/**
 * 2 & 3. WOODEN WALKING BRIDGE (MAIN TRAIL) & SMALL STREAM BRIDGE (Reference 3 #2 & #3):
 * Sloped/arched weathered timber plank bridge with rope-and-post OR rustic log railings,
 * heavy side stringers, water support pilings, and stone masonry abutments.
 */
export function buildForestBridge(
  spec: ForestBridgeSpec,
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

  const evalY = (t: number) =>
    THREE.MathUtils.lerp(spec.startY, spec.endY, t) + Math.sin(t * Math.PI) * spec.archH;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const z0 = t0 * totalLen;
    const z1 = t1 * totalLen;
    const zm = (z0 + z1) * 0.5;
    const y0 = evalY(t0);
    const y1 = evalY(t1);
    const ym = (y0 + y1) * 0.5;
    const segLen = Math.hypot(z1 - z0, y1 - y0) + 0.05;
    const slopeX = -Math.atan2(y1 - y0, z1 - z0);

    // Individual weathered plank deck segment
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.20, segLen), mats.dockTimber);
    deck.position.set(0, ym - 0.10, zm);
    deck.rotation.x = slopeX;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tagHarbourWalkable(deck);
    bridge.add(deck);

    // Side structural stringers
    for (const side of [-1, 1]) {
      const sx = side * (spec.halfW + 0.04);
      const stringer = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.30, segLen + 0.03),
        mats.darkTeak
      );
      stringer.position.set(sx, ym - 0.16, zm);
      stringer.rotation.x = slopeX;
      bridge.add(stringer);

      if (spec.railingStyle === 'timber') {
        const topRail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.065, segLen + 0.06, 7),
          mats.warmTimber
        );
        topRail.rotation.x = Math.PI * 0.5 + slopeX;
        topRail.position.set(sx, ym + 0.92, zm);
        bridge.add(topRail);

        const midRail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, segLen + 0.06, 7),
          mats.warmTimber
        );
        midRail.rotation.x = Math.PI * 0.5 + slopeX;
        midRail.position.set(sx, ym + 0.50, zm);
        bridge.add(midRail);
      }
    }
  }

  // Posts + sagging rope catenaries (when railingStyle === 'rope')
  const postStep = Math.max(2, Math.round(segs / 5));
  const postIndices: number[] = [];
  for (let i = 0; i <= segs; i += postStep) postIndices.push(i);
  if (postIndices[postIndices.length - 1] !== segs) postIndices.push(segs);

  for (let p = 0; p < postIndices.length; p++) {
    const t = postIndices[p] / segs;
    const pz = t * totalLen;
    const py = evalY(t);
    for (const side of [-1, 1]) {
      const sx = side * (spec.halfW + 0.05);
      const post = createRopeBoundPost(1.08, mats, 0.17, true);
      post.position.set(sx, py - 0.04, pz);
      bridge.add(post);

      // Draped catenary ropes between consecutive posts (Reference 3 #2!)
      if (spec.railingStyle === 'rope' && p < postIndices.length - 1) {
        const tNext = postIndices[p + 1] / segs;
        const pz2 = tNext * totalLen;
        const py2 = evalY(tNext);
        for (const hOff of [0.88, 0.48]) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx, py + hOff, pz),
            new THREE.Vector3(sx, (py + py2) * 0.5 + hOff - 0.14, (pz + pz2) * 0.5),
            new THREE.Vector3(sx, py2 + hOff, pz2),
          ]);
          const ropeMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.036, 6, false), mats.ropeMat);
          bridge.add(ropeMesh);
        }
      }
    }
  }

  // Timber pilings into stream bed
  for (const pIdx of spec.pilingIndices) {
    const t = pIdx / segs;
    const pz = t * totalLen;
    const py = evalY(t);
    const pilingH = Math.max(1.8, py - spec.pilingBottomY);
    for (const side of [-1, 1]) {
      const pile = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.21, pilingH, 8),
        mats.darkTeak
      );
      pile.position.set(side * (spec.halfW - 0.16), py - pilingH * 0.5 - 0.12, pz);
      pile.castShadow = true;
      bridge.add(pile);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.16, 0.16), mats.darkTeak);
    cross.position.set(0, py - 0.42, pz);
    bridge.add(cross);
  }

  // Stone masonry abutments at both ends
  for (const [az, ay] of [
    [-0.38, spec.startY],
    [totalLen + 0.38, spec.endY],
  ]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 2.4, 1.35), mats.stonePillar);
    abut.position.set(0, ay - 1.22, az);
    abut.receiveShadow = true;
    abut.castShadow = true;
    bridge.add(abut);
  }

  return bridge;
}

/**
 * 4. OCTAGONAL WOODEN VIEWING PLATFORM / OBSERVATION DECK (Reference 3 #4):
 * Elevated octagonal timber deck on X-braced stilts & stone footings,
 * perimeter rope-bound railings (open on South side for staircase entry),
 * warm corner pathway lanterns, and interactive Observation Bench!
 */
export function buildOctagonalViewingPlatform(
  id: string,
  x: number,
  y: number,
  z: number,
  radius: number,
  stiltBottomY: number,
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.set(x, y, z);

  // Octagonal timber plank deck (flat-sided orientation: rotate by PI/8)
  const deckGeo = new THREE.CylinderGeometry(radius, radius + 0.12, 0.26, 8);
  deckGeo.rotateY(Math.PI / 8);
  const deck = new THREE.Mesh(deckGeo, mats.dockTimber);
  deck.position.y = -0.13;
  deck.castShadow = true;
  deck.receiveShadow = true;
  tagHarbourWalkable(deck);
  g.add(deck);

  // Timber rim ring under deck
  const rimGeo = new THREE.CylinderGeometry(radius + 0.08, radius + 0.08, 0.28, 8, 1, true);
  rimGeo.rotateY(Math.PI / 8);
  const rim = new THREE.Mesh(rimGeo, mats.darkTeak);
  rim.position.y = -0.22;
  g.add(rim);

  // 8 corner vertices of the octagon (edge 2..3 is South +Z, kept open for staircase!)
  const verts: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    verts.push([Math.cos(ang) * (radius - 0.15), Math.sin(ang) * (radius - 0.15)]);
  }

  const stiltH = Math.max(3.2, y - stiltBottomY);
  for (let i = 0; i < 8; i++) {
    const [vx, vz] = verts[i];
    // Support stilt descending to cliff/forest floor
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, stiltH, 7), mats.darkTeak);
    stilt.position.set(vx * 0.88, -stiltH * 0.5 - 0.16, vz * 0.88);
    stilt.castShadow = true;
    g.add(stilt);

    const footing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.65, 0.52), mats.stonePillar);
    footing.position.set(vx * 0.88, -stiltH + 0.15, vz * 0.88);
    g.add(footing);

    // Perimeter corner post
    const post = createRopeBoundPost(1.12, mats, 0.16, true);
    post.position.set(vx, 0, vz);
    g.add(post);

    // Railings on 7 of the 8 sides — leave South (+Z, index 1 -> 2) open for stair entry!
    const nextIdx = (i + 1) % 8;
    const [nx, nz] = verts[nextIdx];
    const midZ = (vz + nz) * 0.5;
    const midX = (vx + nx) * 0.5;
    const isSouthEntry = midZ > radius * 0.72 && Math.abs(midX) < radius * 0.5;
    if (!isSouthEntry) {
      const segLen = Math.hypot(nx - vx, nz - vz);
      const ang = Math.atan2(nx - vx, nz - vz);
      const topR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, segLen + 0.08), mats.warmTimber);
      topR.position.set(midX, 0.96, midZ);
      topR.rotation.y = ang;
      g.add(topR);

      const midR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, segLen + 0.08), mats.warmTimber);
      midR.position.set(midX, 0.54, midZ);
      midR.rotation.y = ang;
      g.add(midR);

      // Diagonal X-brace between stilts underneath
      if (i % 2 === 0) {
        const braceH = Math.min(2.6, stiltH * 0.55);
        const bLen = Math.hypot(segLen * 0.88, braceH);
        const bAng = Math.atan2(braceH, segLen * 0.88);
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, bLen), mats.darkTeak);
        br.position.set(midX * 0.88, -braceH * 0.55 - 0.25, midZ * 0.88);
        br.rotation.order = 'YXZ';
        br.rotation.y = ang;
        br.rotation.x = bAng;
        g.add(br);
      }
    }
  }

  // Interactive Viewing Bench positioned along the East-South-East rim facing North-West toward Waterfall Valley & Canopy!
  const benchLocalX = 1.45;
  const benchLocalZ = -0.35;
  const benchRotY = -Math.PI * 0.58;
  const bench = createWaterfallBench(
    `${id}_bench`,
    'Canopy Observation Deck Bench',
    x + benchLocalX,
    y,
    z + benchLocalZ,
    benchRotY,
    mats,
    circleColliders,
    interactables
  );
  bench.position.set(benchLocalX, 0, benchLocalZ);
  bench.rotation.y = benchRotY;
  g.add(bench);

  return g;
}

/**
 * 9. SMALL THATCHED SHELTER / FOREST GAZEBO (Reference 3 #9):
 * Conical palm-thatch roof supported by 6 rustic timber columns on stone footings,
 * hexagonal timber deck floor, warm hanging ridge lantern, and 2 interactive benches!
 */
export function buildForestGazebo(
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

  const rad = 2.85;

  // Stone foundation & octagonal wooden floor
  const stoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(rad + 0.28, rad + 0.46, 0.72, 8),
    mats.stonePillar
  );
  stoneBase.position.y = -0.34;
  stoneBase.receiveShadow = true;
  g.add(stoneBase);

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad + 0.06, 0.16, 8), mats.dockTimber);
  floor.position.y = 0.04;
  floor.receiveShadow = true;
  tagHarbourWalkable(floor);
  g.add(floor);

  const colH = 2.75;
  const cs = Math.cos(rotY);
  const sn = Math.sin(rotY);

  // 6 timber posts around perimeter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const cx = Math.cos(a) * (rad - 0.28);
    const cz = Math.sin(a) * (rad - 0.28);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.30, 7), mats.stonePillar);
    plinth.position.set(cx, 0.20, cz);
    g.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, colH, 8), mats.darkTeak);
    col.position.set(cx, 0.12 + colH * 0.5, cz);
    col.castShadow = true;
    g.add(col);

    circleColliders.push({
      id: `col_${id}_p${i}`,
      x: x + cx * cs + cz * sn,
      z: z - cx * sn + cz * cs,
      radius: 0.28,
    });
  }

  // Conical thatched roof + rustic wood finial
  const roof = new THREE.Mesh(new THREE.ConeGeometry(rad + 0.95, 1.85, 10), mats.thatchRoof);
  roof.position.y = 0.12 + colH + 0.82;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.25, 0.11, 6, 12), mats.darkTeak);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.12 + colH;
  g.add(rimRing);

  // Warm hanging center lantern
  const lantern = createHangingLantern(mats, 0.95);
  lantern.position.set(0, 0.12 + colH + 0.12, 0);
  g.add(lantern);

  // 2 Interactive Wooden Benches inside facing the trail clearing
  const benchSpecs: [number, number, number, string][] = [
    [-0.95, -0.95, 0.35, 'Forest Gazebo North Bench'],
    [1.05, -0.75, -0.45, 'Forest Gazebo East Bench'],
  ];
  benchSpecs.forEach(([bx, bz, brot, label], idx) => {
    const wx = x + bx * cs + bz * sn;
    const wz = z - bx * sn + bz * cs;
    const bench = createWaterfallBench(
      `${id}_bench_${idx + 1}`,
      label,
      wx,
      y + 0.12,
      wz,
      rotY + brot,
      mats,
      circleColliders,
      interactables
    );
    bench.position.set(bx, 0.12, bz);
    bench.rotation.y = brot;
    g.add(bench);
  });

  return g;
}

/**
 * 7. TRAIL DIRECTION SIGNPOST (Reference 3 #7):
 * Rustic timber post with 3 carved directional wooden arrow boards
 * ("← WATERFALL", "VIEWPOINT ↑", "FOREST TRAIL →"), interactive!
 */
export function buildTrailDirectionSignpost(
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  lines: [string, string, string],
  mats: HarbourMaterialPalette,
  circleColliders: HarbourCircleCollider[],
  interactables: HarbourInteractable[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 2.55, 8), mats.darkTeak);
  post.position.y = 1.24;
  post.castShadow = true;
  g.add(post);

  const baseStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), mats.mossRockMat);
  baseStone.scale.set(1.25, 0.55, 1.15);
  baseStone.position.y = 0.14;
  g.add(baseStone);

  const heights = [2.22, 1.80, 1.38];
  const yaws = [-0.22, 0.08, 0.28];
  for (let i = 0; i < 3; i++) {
    const tex = createTextSignTexture(lines[i], '', {
      bg: '#56351a',
      accent: '#f5dc9c',
      width: 384,
      height: 96,
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.30, 0.07), [
      mats.darkTeak,
      mats.darkTeak,
      mats.darkTeak,
      mats.darkTeak,
      mat,
      mat,
    ]);
    plank.position.set((i % 2 === 0 ? -1 : 1) * 0.14, heights[i], 0.08);
    plank.rotation.y = yaws[i];
    plank.castShadow = true;
    g.add(plank);
  }

  tagHarbourInteractable(g, id);
  circleColliders.push({ id: `col_${id}`, x, z, radius: 0.38 });

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'tf_info_sign',
    label,
    actionVerb: 'Read Trail Signpost',
    position: new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.15),
    radius: 2.6,
  });

  return g;
}

/**
 * 11. PATHWAY LAMP / TRAIL LIGHT (Reference 3 #11):
 * Rustic carved wooden post anchored in mossy rocks with curved bracket & warm hanging lantern.
 */
export function buildPathwayLanternLamp(
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HarbourMaterialPalette
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), mats.mossRockMat);
  base.scale.set(1.2, 0.65, 1.2);
  base.position.y = 0.14;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.10, 2.35, 7), mats.darkTeak);
  post.position.y = 1.18;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.44), mats.darkTeak);
  arm.position.set(0, 2.26, 0.18);
  g.add(arm);

  const lantern = createHangingLantern(mats, 0.78);
  lantern.position.set(0, 2.22, 0.34);
  g.add(lantern);

  return g;
}
