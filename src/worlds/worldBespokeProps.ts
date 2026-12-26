import * as THREE from 'three';
import { createSoftGlowSpriteTexture } from '../scenes/exploreShaders';
import type { WorldMapSceneHandle } from './worldMapTypes';
import { createBiomePbrMaterial, enhanceWorldScenePbrMaterials } from './worldPbrMaterials';

type AnimCallback = (dt: number, elapsed: number) => void;

let cachedGlowTex: THREE.CanvasTexture | null = null;
function getGlowTex(): THREE.CanvasTexture {
  if (!cachedGlowTex) cachedGlowTex = createSoftGlowSpriteTexture();
  return cachedGlowTex;
}

function makeGlowSprite(color: number, scale: number, opacity = 0.65): THREE.Sprite {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTex(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sp.scale.set(scale, scale, 1);
  return sp;
}

/**
 * Helper: Builds a catenary garland of lanterns, bunting flags, or Edison bulbs between two 3D points.
 */
function addCatenaryGarland(
  parent: THREE.Group,
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  sag: number,
  count: number,
  colors: number[],
  style: 'bunting' | 'lantern' | 'edison' | 'moroccan'
): THREE.Mesh[] {
  const mid = pA.clone().lerp(pB, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

  // Rope cable
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 16, 0.025, 5, false),
    new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.9 })
  );
  parent.add(rope);

  const animatedItems: THREE.Mesh[] = [];
  const buntingGeo = new THREE.ConeGeometry(0.18, 0.34, 3);
  buntingGeo.rotateX(Math.PI);
  const bulbGeo = new THREE.SphereGeometry(style === 'edison' ? 0.08 : 0.14, 7, 6);
  const moroccanGeo = new THREE.OctahedronGeometry(0.17, 0);

  for (let i = 1; i < count; i++) {
    const t = i / count;
    const pt = curve.getPoint(t);
    const hex = colors[i % colors.length];
    if (style === 'bunting') {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.65,
        side: THREE.DoubleSide,
      });
      const flag = new THREE.Mesh(buntingGeo, mat);
      flag.position.set(pt.x, pt.y - 0.16, pt.z);
      flag.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      parent.add(flag);
      animatedItems.push(flag);
    } else {
      const geo = style === 'moroccan' ? moroccanGeo : bulbGeo;
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.65,
        roughness: 0.2,
      });
      const lamp = new THREE.Mesh(geo, mat);
      lamp.position.set(pt.x, pt.y - (style === 'edison' ? 0.09 : 0.18), pt.z);
      parent.add(lamp);
      animatedItems.push(lamp);
    }
  }
  return animatedItems;
}

/**
 * Helper: Builds a shimmering animated particle field (fireflies, snow, petals, bubbles, embers, stardust).
 */
function createAmbientParticles(
  count: number,
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number },
  palette: number[],
  size: number,
  driftMode: 'rise' | 'fall' | 'hover' | 'swirl'
): { points: THREE.Points; update: AnimCallback } {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const basePos = new Float32Array(count * 3);

  const colors = palette.map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    const rx = (Math.sin(i * 12.9898 + 1.1) * 43758.5453) % 1;
    const ry = (Math.sin(i * 78.233 + 2.3) * 43758.5453) % 1;
    const rz = (Math.sin(i * 45.164 + 3.7) * 43758.5453) % 1;
    const ux = rx < 0 ? rx + 1 : rx;
    const uy = ry < 0 ? ry + 1 : ry;
    const uz = rz < 0 ? rz + 1 : rz;

    const x = THREE.MathUtils.lerp(bounds.xMin, bounds.xMax, ux);
    const y = THREE.MathUtils.lerp(bounds.yMin, bounds.yMax, uy);
    const z = THREE.MathUtils.lerp(bounds.zMin, bounds.zMax, uz);

    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    seeds[i * 3] = ux * Math.PI * 2;
    seeds[i * 3 + 1] = 0.55 + uy * 1.15;
    seeds[i * 3 + 2] = uz;

    const c = colors[i % colors.length];
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size,
      map: getGlowTex(),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const heightSpan = Math.max(1, bounds.yMax - bounds.yMin);
  const update: AnimCallback = (_dt, elapsed) => {
    const attr = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const ph = seeds[i * 3];
      const spd = seeds[i * 3 + 1];
      const bx = basePos[i * 3];
      const by = basePos[i * 3 + 1];
      const bz = basePos[i * 3 + 2];

      if (driftMode === 'rise') {
        const y = bounds.yMin + (((by - bounds.yMin) + elapsed * spd * 0.85) % heightSpan);
        attr.setXYZ(i, bx + Math.sin(elapsed * 0.9 + ph) * 0.45, y, bz + Math.cos(elapsed * 0.8 + ph) * 0.45);
      } else if (driftMode === 'fall') {
        const offset = (elapsed * spd * 1.15) % heightSpan;
        let y = by - offset;
        if (y < bounds.yMin) y += heightSpan;
        attr.setXYZ(i, bx + Math.sin(elapsed * 0.75 + ph) * 0.85, y, bz + Math.cos(elapsed * 0.6 + ph) * 0.65);
      } else if (driftMode === 'swirl') {
        const ang = ph + elapsed * spd * 0.35;
        attr.setXYZ(
          i,
          bx + Math.cos(ang) * 0.9,
          by + Math.sin(elapsed * 1.2 + ph) * 0.6,
          bz + Math.sin(ang) * 0.9
        );
      } else {
        attr.setXYZ(
          i,
          bx + Math.sin(elapsed * 0.8 + ph) * 0.5,
          by + Math.sin(elapsed * 1.3 + ph) * 0.55,
          bz + Math.cos(elapsed * 0.7 + ph) * 0.5
        );
      }
    }
    attr.needsUpdate = true;
  };

  return { points, update };
}

// ==================== 1. PARADISE ISLAND ====================

function buildParadiseIslandBespoke(root: THREE.Group): AnimCallback {
  const teakMat = createBiomePbrMaterial('teak_wood', { color: 0x9c683c, roughness: 0.82 });
  const canopyMat = createBiomePbrMaterial('woven_canopy', { color: 0xffd28e, roughness: 0.7 });
  const sandStoneMat = createBiomePbrMaterial('sandstone_carved', { color: 0xd8be94, roughness: 0.88 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd466,
    emissive: 0xff7b24,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });

  // 1) Carved Tiki Torches with flickering flames along Crystal Beach, Sunset Pier & Palm Resort
  const flameMeshes: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  const tikiCoords: Array<[number, number, number]> = [
    [-12.6, 0.85, 2.8], [-14.2, 0.85, 0.4], [-11.8, 0.9, -0.6],
    [13.4, 0.9, 9.6], [15.4, 0.9, 10.6], [16.2, 0.9, 11.8],
    [-3.2, 1.85, 0.4], [0.4, 1.85, 0.4], [7.8, 1.5, 5.8], [10.4, 1.5, 4.2],
  ];
  tikiCoords.forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 1.55, 7), teakMat);
    pole.position.y = 0.78;
    g.add(pole);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.28, 7), sandStoneMat);
    basket.position.y = 1.56;
    g.add(basket);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), flameMat);
    flame.position.y = 1.82;
    g.add(flame);
    const glow = makeGlowSprite(0xffae44, 1.15, 0.55);
    glow.position.y = 1.84;
    g.add(glow);
    root.add(g);
    flameMeshes.push({ mesh: flame, phase: i * 1.1 });
  });

  // 2) Outrigger Tropical Catamarans bobbing in Crystal Beach & Hidden Lagoon coves
  const catamarans: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const cataSpecs: Array<[number, number, number, number]> = [
    [-17.2, 0.12, 2.2, 0.55],
    [17.8, 0.12, 1.8, -0.8],
    [-5.8, 0.12, 12.6, 0.25],
  ];
  cataSpecs.forEach(([x, y, z, ry], i) => {
    const boat = new THREE.Group();
    boat.position.set(x, y, z);
    boat.rotation.y = ry;
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.35, 4, 8), teakMat);
    hull.rotation.x = Math.PI / 2;
    boat.add(hull);
    const outrigger = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 1.1, 4, 6), teakMat);
    outrigger.rotation.x = Math.PI / 2;
    outrigger.position.set(0.68, -0.04, 0);
    boat.add(outrigger);
    for (const zOff of [-0.35, 0.35]) {
      const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 5), teakMat);
      spar.rotation.z = Math.PI / 2;
      spar.position.set(0.34, 0.05, zOff);
      boat.add(spar);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.65, 6), teakMat);
    mast.position.set(0, 0.82, 0.1);
    boat.add(mast);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.32, 3), canopyMat);
    sail.position.set(0, 0.96, -0.05);
    sail.scale.set(0.18, 1, 1);
    boat.add(sail);
    root.add(boat);
    catamarans.push({ group: boat, baseY: y, phase: i * 1.9 });
  });

  // 3) Beach Umbrellas & Stacked Surfboards along Crystal Beach
  const umbrellaColors = [0xff6b8b, 0x38d9e8, 0xffc84a, 0x7ce88c];
  [[-12.8, 0.92, 0.8], [-13.6, 0.88, 2.2], [-11.8, 1.0, 2.6], [8.2, 1.52, 6.1]].forEach(([x, y, z], i) => {
    const u = new THREE.Group();
    u.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), teakMat);
    pole.position.y = 0.65;
    u.add(pole);
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 0.28, 8),
      createBiomePbrMaterial('woven_canopy', { color: umbrellaColors[i % umbrellaColors.length] })
    );
    top.position.y = 1.32;
    u.add(top);
    // Lounger beside umbrella
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.92), teakMat);
    lounger.position.set(0.42, 0.12, 0.15);
    u.add(lounger);
    root.add(u);
  });

  // 4) Soaring tropical birds & warm golden coastal fireflies
  const particles = createAmbientParticles(
    75,
    { xMin: -18, xMax: 18, yMin: 1.5, yMax: 9.5, zMin: -13, zMax: 12 },
    [0xfff2a8, 0x7ef8ff, 0xffc478],
    0.45,
    'hover'
  );
  root.add(particles.points);

  return (dt, elapsed) => {
    particles.update(dt, elapsed);
    for (const f of flameMeshes) {
      const s = 0.88 + Math.sin(elapsed * 9.5 + f.phase) * 0.16;
      f.mesh.scale.set(1, s, 1);
    }
    for (const c of catamarans) {
      c.group.position.y = c.baseY + Math.sin(elapsed * 1.8 + c.phase) * 0.07;
      c.group.rotation.z = Math.sin(elapsed * 1.4 + c.phase) * 0.07;
    }
  };
}

// ==================== 2. DREAM CARNIVAL ====================

function buildDreamCarnivalBespoke(root: THREE.Group): AnimCallback {
  const canopyMat = createBiomePbrMaterial('woven_canopy', { roughness: 0.65 });
  const woodMat = createBiomePbrMaterial('teak_wood', { color: 0xc27b48, roughness: 0.72 });

  // 1) Festive overhead bunting & lantern garlands across Carnival lanes
  const buntingColors = [0xff4f8b, 0xffd24c, 0x4de6ff, 0xa874ff, 0x62f29c];
  const lanterns: THREE.Mesh[] = [];
  lanterns.push(
    ...addCatenaryGarland(root, new THREE.Vector3(-4.5, 4.2, 8.2), new THREE.Vector3(4.5, 4.2, 8.2), 0.95, 11, buntingColors, 'bunting'),
    ...addCatenaryGarland(root, new THREE.Vector3(-7.4, 4.5, -1.2), new THREE.Vector3(0.4, 4.5, 0.8), 1.05, 10, buntingColors, 'lantern'),
    ...addCatenaryGarland(root, new THREE.Vector3(1.2, 4.5, 0.8), new THREE.Vector3(8.6, 4.4, -0.8), 1.0, 10, buntingColors, 'lantern'),
    ...addCatenaryGarland(root, new THREE.Vector3(7.6, 4.2, 4.4), new THREE.Vector3(15.2, 4.2, 5.2), 0.9, 9, buntingColors, 'bunting')
  );

  // 2) Vintage Popcorn / Cotton Candy Carts with spoked wheels
  const cartCoords: Array<[number, number, number, number]> = [
    [2.8, 1.55, 8.6, -0.4],
    [-4.2, 1.82, 2.2, 0.6],
    [6.6, 1.78, 1.8, -0.8],
    [12.4, 1.62, 5.2, 0.3],
  ];
  for (const [x, y, z, ry] of cartCoords) {
    const cart = new THREE.Group();
    cart.position.set(x, y, z);
    cart.rotation.y = ry;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.62), woodMat);
    body.position.y = 0.56;
    cart.add(body);
    for (const side of [-0.46, 0.46]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 14), woodMat);
      wheel.position.set(side, 0.26, 0.34);
      cart.add(wheel);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.44, 4), canopyMat);
    roof.position.y = 1.48;
    roof.rotation.y = Math.PI / 4;
    cart.add(roof);
    const glow = makeGlowSprite(0xffdf88, 1.3, 0.52);
    glow.position.y = 1.05;
    cart.add(glow);
    root.add(cart);
  }

  // 3) Floating Balloon Bouquets bobbing around Carousel Garden & Entrance
  const balloons: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const balloonGeo = new THREE.SphereGeometry(0.24, 10, 8);
  balloonGeo.scale(0.88, 1.15, 0.88);
  [[-2.8, 1.45, 9.8], [2.8, 1.45, 9.8], [-2.2, 1.82, 0.8], [3.2, 1.82, 0.6], [-11.5, 2.25, 2.0]].forEach(
    ([x, y, z], idx) => {
      const bGrp = new THREE.Group();
      bGrp.position.set(x, y + 1.6, z);
      for (let k = 0; k < 4; k++) {
        const c = buntingColors[(idx + k) % buntingColors.length];
        const b = new THREE.Mesh(
          balloonGeo,
          new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, roughness: 0.18 })
        );
        const a = (k / 4) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.24, (k % 2) * 0.22, Math.sin(a) * 0.24);
        bGrp.add(b);
      }
      root.add(bGrp);
      balloons.push({ group: bGrp, baseY: y + 1.6, phase: idx * 1.4 });
    }
  );

  // 4) Animated Fireworks Bursts above Fireworks Viewpoint & Ferris Wheel Plaza
  const bursts: Array<{ mesh: THREE.Points; origin: THREE.Vector3; phase: number }> = [];
  const burstOrigins = [
    new THREE.Vector3(-16.5, 11.2, -7.2),
    new THREE.Vector3(-7.8, 11.8, -10.5),
    new THREE.Vector3(8.5, 11.5, -9.2),
  ];
  burstOrigins.forEach((origin, bIdx) => {
    const n = 28;
    const dirs = new Float32Array(n * 3);
    const p = new Float32Array(n * 3);
    const cols = new Float32Array(n * 3);
    const c = new THREE.Color(buntingColors[bIdx % buntingColors.length]);
    for (let i = 0; i < n; i++) {
      const theta = (i / n) * Math.PI * 2;
      const phi = ((i * 7) % 11) / 11 * Math.PI;
      dirs[i * 3] = Math.sin(phi) * Math.cos(theta);
      dirs[i * 3 + 1] = Math.cos(phi);
      dirs[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.userData = { dirs };
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.72,
        map: getGlowTex(),
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pts.position.copy(origin);
    root.add(pts);
    bursts.push({ mesh: pts, origin, phase: bIdx * 2.1 });
  });

  return (_dt, elapsed) => {
    for (const b of balloons) {
      b.group.position.y = b.baseY + Math.sin(elapsed * 2.0 + b.phase) * 0.24;
      b.group.rotation.y = elapsed * 0.4 + b.phase;
    }
    lanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 2.2 + i * 0.5) * 0.12;
    });
    for (const fw of bursts) {
      const cycle = ((elapsed * 0.42 + fw.phase) % 1);
      const radius = Math.sin(cycle * Math.PI * 0.85) * 3.2;
      const droop = cycle * cycle * 1.4;
      const mat = fw.mesh.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1.0 - cycle * 1.05);
      const dirs = fw.mesh.geometry.userData.dirs as Float32Array;
      const attr = fw.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        attr.setXYZ(i, dirs[i * 3] * radius, dirs[i * 3 + 1] * radius - droop, dirs[i * 3 + 2] * radius);
      }
      attr.needsUpdate = true;
    }
  };
}

// ==================== 3. NEON CITY ====================

function buildNeonCityBespoke(root: THREE.Group): AnimCallback {
  const chromeMat = createBiomePbrMaterial('cyber_chrome', { metalness: 0.78, roughness: 0.24 });

  // 1) Rotating Holographic Cyber-Rings over Neon Downtown & Shopping District
  const holoRings: Array<{ group: THREE.Group; speed: number }> = [];
  const holoSpecs: Array<[number, number, number, number, number]> = [
    [0.0, 8.2, -1.6, 2.4, 0x00f0ff],
    [-11.4, 6.5, 1.4, 1.7, 0xff3ec8],
    [10.4, 6.8, 7.6, 1.65, 0x7a5cff],
    [-2.2, 6.2, 9.6, 1.8, 0x26ffbe],
  ];
  for (const [x, y, z, r, hex] of holoSpecs) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.76,
      roughness: 0.15,
    });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 32), mat);
    outer.rotation.x = Math.PI * 0.42;
    g.add(outer);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(r * 0.68, 0.04, 6, 24), mat);
    inner.rotation.x = -Math.PI * 0.36;
    g.add(inner);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.24, 0), mat);
    g.add(core);
    root.add(g);
    holoRings.push({ group: g, speed: 0.55 + (r * 0.12) });
  }

  // 2) Flying Hover-Spinner Traffic gliding on 3D aerial lanes between skyscrapers
  const laneCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-14, 5.2, -8),
      new THREE.Vector3(-4, 6.4, -10),
      new THREE.Vector3(11, 5.8, -7),
      new THREE.Vector3(15, 4.8, 3),
      new THREE.Vector3(6, 5.4, 9),
      new THREE.Vector3(-12, 4.8, 8),
    ],
    true
  );
  const spinners: Array<{ group: THREE.Group; offset: number; speed: number }> = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.92), chromeMat);
    s.add(hull);
    const trailCol = i % 2 === 0 ? 0x00f2ff : 0xff3ec8;
    const thruster = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: trailCol, emissive: trailCol, emissiveIntensity: 2.2 })
    );
    thruster.position.z = -0.5;
    s.add(thruster);
    root.add(s);
    spinners.push({ group: s, offset: i / 10, speed: 0.042 + (i % 3) * 0.01 });
  }

  // 3) Sweeping Cyber Searchlights from Entertainment Plaza & Neon Downtown
  const beams: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];
  const beamGeo = new THREE.ConeGeometry(1.1, 14, 12, 1, true);
  beamGeo.translate(0, 7, 0);
  [[-2.2, 1.3, 9.6, 0x00eaff], [0.0, 1.6, -1.6, 0xff42c8], [11.6, 2.0, -7.8, 0x7c64ff]].forEach(
    ([x, y, z, col], i) => {
      const m = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.position.set(x, y, z);
      root.add(m);
      beams.push({ mesh: m, baseRotZ: (i - 1) * 0.25, phase: i * 1.7 });
    }
  );

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return (_dt, elapsed) => {
    for (const h of holoRings) {
      h.group.rotation.y = elapsed * h.speed;
      h.group.children[1].rotation.z = -elapsed * h.speed * 1.4;
    }
    for (const sp of spinners) {
      const u = (elapsed * sp.speed + sp.offset) % 1;
      laneCurve.getPointAt(u, tmpPos);
      laneCurve.getTangentAt(u, tmpTan);
      sp.group.position.copy(tmpPos);
      sp.group.lookAt(tmpPos.x + tmpTan.x, tmpPos.y + tmpTan.y, tmpPos.z + tmpTan.z);
    }
    for (const b of beams) {
      b.mesh.rotation.z = b.baseRotZ + Math.sin(elapsed * 0.75 + b.phase) * 0.28;
      b.mesh.rotation.x = Math.cos(elapsed * 0.62 + b.phase) * 0.22;
    }
  };
}

// ==================== 4. MYSTERY FOREST ====================

function buildMysteryForestBespoke(root: THREE.Group): AnimCallback {
  const barkMat = createBiomePbrMaterial('ancient_bark_moss', { roughness: 0.88 });
  const runeStoneMat = createBiomePbrMaterial('moonlit_slate', { color: 0x627082, roughness: 0.85 });

  // 1) Arcane Carved Rune Monoliths forming mystical waystones around Ancient Tree & Secret Cave
  const runeGlows: THREE.MeshStandardMaterial[] = [];
  const monolithCoords: Array<[number, number, number, number]> = [
    [-3.6, 3.2, -5.2, 0x38ffbe],
    [2.2, 3.2, -6.4, 0xb874ff],
    [11.8, 1.55, 8.8, 0x38ffbe],
    [-12.2, 1.45, 9.2, 0x56d8ff],
    [5.4, 2.0, 0.2, 0xc882ff],
  ];
  for (const [x, y, z, hex] of monolithCoords) {
    const m = new THREE.Group();
    m.position.set(x, y, z);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 2.4, 6), runeStoneMat);
    stone.position.y = 1.15;
    m.add(stone);
    const rMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    runeGlows.push(rMat);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 12), rMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.35;
    m.add(band);
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), rMat);
    cap.position.y = 2.65;
    m.add(cap);
    root.add(m);
  }

  // 2) Giant Bioluminescent Shelf-Mushrooms & Spiral Ferns around Mushroom Valley & Glowing Flower Garden
  const capPalette = [0x42ffb8, 0xc86aff, 0x48d8ff, 0xff7ad8];
  const mushCoords: Array<[number, number, number, number]> = [
    [-3.4, 1.32, 8.6, 1.1], [-1.0, 1.32, 10.4, 0.9], [-5.2, 1.82, 1.2, 1.0],
    [-3.2, 1.82, -1.0, 0.85], [-10.8, 2.2, -8.6, 1.15], [10.8, 1.2, -0.4, 0.95],
  ];
  mushCoords.forEach(([x, y, z, sc], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(sc);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.05, 8), barkMat);
    stem.position.y = 0.52;
    g.add(stem);
    const c = capPalette[i % capPalette.length];
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.15, roughness: 0.35 })
    );
    cap.position.y = 0.96;
    g.add(cap);
    const glow = makeGlowSprite(c, 1.6, 0.45);
    glow.position.y = 1.1;
    g.add(glow);
    root.add(g);
  });

  // 3) Enchanted Firefly & Spore Swarm
  const fireflies = createAmbientParticles(
    110,
    { xMin: -17, xMax: 16, yMin: 1.4, yMax: 8.5, zMin: -12, zMax: 12 },
    [0x62ffbe, 0xd496ff, 0xfff094, 0x62e8ff],
    0.55,
    'swirl'
  );
  root.add(fireflies.points);

  return (dt, elapsed) => {
    fireflies.update(dt, elapsed);
    runeGlows.forEach((m, i) => {
      m.emissiveIntensity = 1.35 + Math.sin(elapsed * 2.4 + i * 1.1) * 0.55;
    });
  };
}

// ==================== 5. ICE LAND ====================

function buildIceLandBespoke(root: THREE.Group): AnimCallback {
  const iceMat = createBiomePbrMaterial('glacial_ice', {
    color: 0xcff4ff,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.88,
  });

  // 1) Shimmering Animated Aurora Borealis Ribbon Curtains arching over Northern Lights Viewpoint
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.16 + uTime * 0.85) * 2.2;
        p.y += cos(p.x * 0.11 - uTime * 0.65) * 0.9;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float bands = sin(vUv.x * 26.0 + uTime * 1.4) * 0.5 + 0.5;
        float shimmer = sin(vUv.x * 52.0 - uTime * 2.1) * 0.5 + 0.5;
        float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float hFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 col = mix(vec3(0.18, 0.98, 0.72), vec3(0.54, 0.36, 1.0), vUv.y * 0.85 + bands * 0.2);
        float alpha = vFade * hFade * (0.28 + 0.42 * bands * shimmer);
        gl_FragColor = vec4(col * 1.35, alpha);
      }
    `,
  });
  for (let r = 0; r < 2; r++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(46, 9.5, 42, 6), auroraMat);
    ribbon.position.set(-2 + r * 5, 16.5 + r * 2.4, -18 - r * 4);
    ribbon.rotation.y = (r - 0.5) * 0.22;
    root.add(ribbon);
  }

  // 2) Faceted Translucent Glacial Crystal Spires & Nordic Ice Sculptures
  const spireCoords: Array<[number, number, number, number]> = [
    [13.4, 2.05, -2.2, 1.1], [16.2, 2.05, 0.6, 0.95], [14.8, 2.05, 1.8, 0.85],
    [-13.4, 3.7, -3.4, 1.15], [-10.2, 6.4, -10.2, 1.2], [2.8, 4.15, -8.8, 1.05],
  ];
  for (const [x, y, z, sc] of spireCoords) {
    const cluster = new THREE.Group();
    cluster.position.set(x, y, z);
    cluster.scale.setScalar(sc);
    for (let k = 0; k < 3; k++) {
      const h = 1.6 + k * 0.65;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.32 - k * 0.05, h, 5), iceMat);
      shard.position.set((k - 1) * 0.28, h * 0.45, (k % 2 - 0.5) * 0.24);
      shard.rotation.z = (k - 1) * 0.24;
      cluster.add(shard);
    }
    root.add(cluster);
  }

  // 3) Swirling Crystalline Snowfall Particles
  const snow = createAmbientParticles(
    130,
    { xMin: -20, xMax: 20, yMin: 1.0, yMax: 15.0, zMin: -15, zMax: 14 },
    [0xffffff, 0xc8f2ff, 0xe0e8ff],
    0.42,
    'fall'
  );
  root.add(snow.points);

  return (dt, elapsed) => {
    auroraMat.uniforms.uTime.value = elapsed;
    snow.update(dt, elapsed);
  };
}

// ==================== 6. UNDERWATER WORLD ====================

function buildUnderwaterWorldBespoke(root: THREE.Group): AnimCallback {
  const pearlMat = createBiomePbrMaterial('coral_pearl', { roughness: 0.22, metalness: 0.2 });

  // 1) Pulsing Bioluminescent Jellyfish drifting through the water column
  const jellies: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const jellyColors = [0x68f6ff, 0xff8ce8, 0x9c8eff, 0x58ffd2];
  const jellyCoords: Array<[number, number, number]> = [
    [-9.5, 5.8, -5.2], [6.4, 6.2, -6.8], [-3.2, 5.4, 4.4],
    [13.2, 4.6, 4.2], [17.4, 4.2, -2.5], [-13.2, 4.8, 1.2],
  ];
  jellyCoords.forEach(([x, y, z], i) => {
    const j = new THREE.Group();
    j.position.set(x, y, z);
    const col = jellyColors[i % jellyColors.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15,
    });
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mat
    );
    j.add(bell);
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, 1.25, 5), mat);
      tent.position.set(Math.cos(a) * 0.24, -0.58, Math.sin(a) * 0.24);
      j.add(tent);
    }
    root.add(j);
    jellies.push({ group: j, baseY: y, phase: i * 1.3 });
  });

  // 2) Giant Iridescent Clams with Glowing Pearls at Coral Garden & Pearl Palace
  const clamCoords: Array<[number, number, number]> = [
    [2.6, 1.85, 5.2], [-0.4, 1.85, 7.2], [1.8, 5.15, -8.8], [9.6, 2.2, 2.6],
  ];
  for (const [x, y, z] of clamCoords) {
    const clam = new THREE.Group();
    clam.position.set(x, y, z);
    const lower = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 6, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), pearlMat);
    lower.scale.set(1.2, 0.55, 1.0);
    clam.add(lower);
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), pearlMat);
    upper.scale.set(1.2, 0.55, 1.0);
    upper.rotation.x = -0.65;
    upper.position.set(0, 0.22, -0.18);
    clam.add(upper);
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xc8f6ff, emissiveIntensity: 1.5, roughness: 0.08 })
    );
    pearl.position.set(0, 0.16, 0.04);
    clam.add(pearl);
    root.add(clam);
  }

  // 3) Graceful Manta Rays gliding in figure-8 currents
  const mantas: Array<{ group: THREE.Group; cx: number; cy: number; cz: number; r: number; speed: number; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), pearlMat);
    m.add(wing);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.2, 5), pearlMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.95;
    m.add(tail);
    root.add(m);
    mantas.push({
      group: m,
      cx: (i - 1) * 8.5,
      cy: 5.5 + i * 1.1,
      cz: -2 + i * 2.5,
      r: 5.2 + i * 1.4,
      speed: 0.35 + i * 0.08,
      phase: i * 2.1,
    });
  }

  // 4) Rising Pearlescent Ocean Bubbles
  const bubbles = createAmbientParticles(
    115,
    { xMin: -18, xMax: 19, yMin: 1.0, yMax: 11.5, zMin: -12, zMax: 12 },
    [0xc8fbff, 0x7cecff, 0xffffff],
    0.36,
    'rise'
  );
  root.add(bubbles.points);

  return (dt, elapsed) => {
    bubbles.update(dt, elapsed);
    for (const j of jellies) {
      const pulse = Math.sin(elapsed * 2.2 + j.phase);
      j.group.position.y = j.baseY + pulse * 0.55;
      j.group.scale.set(1 + pulse * 0.09, 1 - pulse * 0.08, 1 + pulse * 0.09);
    }
    for (const m of mantas) {
      const a = elapsed * m.speed + m.phase;
      const nx = m.cx + Math.cos(a) * m.r;
      const nz = m.cz + Math.sin(a * 2) * (m.r * 0.55);
      m.group.position.set(nx, m.cy + Math.sin(elapsed * 1.6 + m.phase) * 0.45, nz);
      m.group.rotation.y = Math.atan2(-Math.sin(a) * m.r, Math.cos(a * 2) * m.r * 1.1);
      m.group.rotation.z = Math.sin(elapsed * 2.4 + m.phase) * 0.16;
    }
  };
}

// ==================== 7. GALAXY ZONE ====================

function buildGalaxyZoneBespoke(root: THREE.Group): AnimCallback {
  const titaniumMat = createBiomePbrMaterial('titanium_hull', { metalness: 0.75, roughness: 0.28 });
  const solarMat = createBiomePbrMaterial('cyber_chrome', { color: 0x2662b8, metalness: 0.68, roughness: 0.22 });

  // 1) Orbiting Hex-Panel Communication Satellites around Central Space Station & Alien Planet
  const satellites: Array<{ group: THREE.Group; cx: number; cy: number; cz: number; r: number; speed: number; phase: number }> = [];
  const satSpecs: Array<[number, number, number, number, number]> = [
    [0.0, 5.2, 0.2, 6.2, 0.42],
    [3.6, 7.6, -10.4, 4.4, -0.52],
    [-14.2, 7.2, -10.0, 4.0, 0.48],
    [15.8, 7.0, -8.8, 4.2, -0.45],
  ];
  satSpecs.forEach(([cx, cy, cz, r, speed], i) => {
    const sat = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 6), titaniumMat);
    sat.add(core);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.44), solarMat);
      wing.position.x = s * 0.85;
      sat.add(wing);
    }
    const beacon = makeGlowSprite(i % 2 === 0 ? 0x62f4ff : 0xd084ff, 0.9, 0.75);
    beacon.position.y = 0.46;
    sat.add(beacon);
    root.add(sat);
    satellites.push({ group: sat, cx, cy, cz, r, speed, phase: i * 1.6 });
  });

  // 2) Rotating Warp-Gate Energy Rings at Interplanetary Dock & Nebula Zone
  const warpRings: THREE.Mesh[] = [];
  [[-15.8, 3.8, 4.8, 0x52ecff], [14.8, 3.6, 8.8, 0xd878ff]].forEach(([x, y, z, col]) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.09, 10, 32),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.7, roughness: 0.2 })
    );
    ring.position.set(x, y, z);
    root.add(ring);
    warpRings.push(ring);
  });

  // 3) Drifting Cosmic Stardust
  const stardust = createAmbientParticles(
    110,
    { xMin: -20, xMax: 20, yMin: 1.2, yMax: 12.5, zMin: -14, zMax: 14 },
    [0x76e8ff, 0xdc94ff, 0xfff0b2, 0xff8ed6],
    0.48,
    'swirl'
  );
  root.add(stardust.points);

  return (dt, elapsed) => {
    stardust.update(dt, elapsed);
    for (const s of satellites) {
      const a = elapsed * s.speed + s.phase;
      s.group.position.set(s.cx + Math.cos(a) * s.r, s.cy + Math.sin(a * 1.5) * 0.65, s.cz + Math.sin(a) * s.r);
      s.group.rotation.y = -a;
      s.group.rotation.z = 0.24;
    }
    warpRings.forEach((w, i) => {
      w.rotation.z = elapsed * (i % 2 === 0 ? 0.65 : -0.58);
    });
  };
}

// ==================== 8. SISHNA'S MANSION ====================

function buildSishnasMansionBespoke(root: THREE.Group): AnimCallback {
  const marbleMat = createBiomePbrMaterial('royal_marble', { roughness: 0.24, metalness: 0.08 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x267438, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4cb6c, metalness: 0.82, roughness: 0.24 });

  // 1) Classical Marble Rose Urns & Manicured Topiary Obelisks lining the Front Garden & Mansion Driveway
  const urnCoords: Array<[number, number, number]> = [
    [-3.6, 2.4, 4.4], [2.0, 2.4, 4.4], [-3.8, 2.2, 8.8], [3.0, 2.2, 8.8],
    [-10.4, 2.3, 2.2], [7.6, 2.9, -6.2], [7.8, 2.2, 8.8],
  ];
  for (const [x, y, z] of urnCoords) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.55), marbleMat);
    ped.position.y = 0.32;
    g.add(ped);
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.42, 10), marbleMat);
    urn.position.y = 0.84;
    g.add(urn);
    const topiary = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 8), leafMat);
    topiary.position.y = 1.52;
    g.add(topiary);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), goldMat);
    finial.position.y = 2.08;
    g.add(finial);
    root.add(g);
  }

  // 2) Floating Illuminated Lotus Candles on the Swimming Pool
  const lotuses: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  [[9.2, 2.45, 2.8], [10.8, 2.45, 3.8], [10.0, 2.45, 4.6], [9.6, 2.45, 2.0]].forEach(([x, y, z], i) => {
    const l = new THREE.Group();
    l.position.set(x, y, z);
    const petal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.14, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0xffb8d8, emissive: 0xff7ab8, emissiveIntensity: 0.75 })
    );
    l.add(petal);
    const glow = makeGlowSprite(0xffe29c, 0.85, 0.65);
    glow.position.y = 0.14;
    l.add(glow);
    root.add(l);
    lotuses.push({ group: l, baseY: y, phase: i * 1.4 });
  });

  // 3) Golden-Hour Garden Butterflies / Sparkles
  const sparkles = createAmbientParticles(
    70,
    { xMin: -14, xMax: 14, yMin: 2.5, yMax: 7.5, zMin: -12, zMax: 12 },
    [0xffe89c, 0xffb6d8, 0xffffff],
    0.42,
    'hover'
  );
  root.add(sparkles.points);

  return (dt, elapsed) => {
    sparkles.update(dt, elapsed);
    for (const l of lotuses) {
      l.group.position.y = l.baseY + Math.sin(elapsed * 1.9 + l.phase) * 0.04;
      l.group.rotation.y = elapsed * 0.35 + l.phase;
    }
  };
}

// ==================== 9. ASWIN'S SPECIAL SURPRISE ====================

function buildAswinsSpecialSurpriseBespoke(root: THREE.Group): AnimCallback {
  const terracottaMat = createBiomePbrMaterial('terracotta_tile', { roughness: 0.8 });
  const teakMat = createBiomePbrMaterial('teak_wood', { roughness: 0.78 });
  const chromeMat = createBiomePbrMaterial('cyber_chrome', { metalness: 0.72, roughness: 0.28 });

  // 1) HuggaMug Cafe Outdoor Bistro Tables & Warm Edison String-Light Garlands
  const edisonLights = addCatenaryGarland(
    root,
    new THREE.Vector3(9.2, 4.4, 7.2),
    new THREE.Vector3(14.2, 4.4, 10.2),
    0.75,
    10,
    [0xffe296, 0xffc668],
    'edison'
  );
  addCatenaryGarland(
    root,
    new THREE.Vector3(9.4, 4.4, 10.2),
    new THREE.Vector3(14.0, 4.4, 7.2),
    0.75,
    10,
    [0xffe296, 0xffc668],
    'edison'
  );
  for (const [bx, by, bz] of [[10.4, 2.32, 9.6], [12.6, 2.32, 9.8], [13.2, 2.32, 7.6]]) {
    const tbl = new THREE.Group();
    tbl.position.set(bx, by, bz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.62, 6), teakMat);
    leg.position.y = 0.31;
    tbl.add(leg);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 10), teakMat);
    top.position.y = 0.64;
    tbl.add(top);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.11, 7),
      new THREE.MeshStandardMaterial({ color: 0xfff4e2, roughness: 0.25 })
    );
    mug.position.set(0.12, 0.73, 0.06);
    tbl.add(mug);
    root.add(tbl);
  }

  // 2) Authentic Kerala Terracotta Campus Bus-Stop / Notice-Board Kiosks at GEC Thrissur & Jyothi College
  for (const [kx, ky, kz] of [[-9.6, 3.1, -6.2], [9.8, 3.1, -6.2]]) {
    const kiosk = new THREE.Group();
    kiosk.position.set(kx, ky, kz);
    for (const sx of [-0.55, 0.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), teakMat);
      post.position.set(sx, 0.68, 0);
      kiosk.add(post);
    }
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.65, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.6 })
    );
    board.position.y = 0.85;
    kiosk.add(board);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.42, 4), terracottaMat);
    roof.position.y = 1.56;
    roof.rotation.y = Math.PI / 4;
    kiosk.add(roof);
    root.add(kiosk);
  }

  // 3) Rapid Tech Autonomous Quadcopter Courier Drone patrolling between all 4 iconic landmarks!
  const droneRoute = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-11.8, 6.2, 8.6), // Rapid Tech
      new THREE.Vector3(-12.2, 7.2, -7.8), // Jyothi Engineering College
      new THREE.Vector3(12.4, 7.2, -7.8), // GEC Thrissur
      new THREE.Vector3(11.6, 6.2, 8.6), // HuggaMug Cafe
    ],
    true
  );
  const drone = new THREE.Group();
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.46), chromeMat);
  drone.add(dBody);
  const rotors: THREE.Mesh[] = [];
  for (const [rx, rz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.06), chromeMat);
    arm.position.set(rx * 0.5, 0, rz * 0.5);
    arm.rotation.y = Math.atan2(rz, rx);
    drone.add(arm);
    const rot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.02, 10),
      new THREE.MeshStandardMaterial({ color: 0x52f0ff, emissive: 0x38d8ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.72 })
    );
    rot.position.set(rx, 0.1, rz);
    drone.add(rot);
    rotors.push(rot);
  }
  const dGlow = makeGlowSprite(0x52f2ff, 1.3, 0.6);
  drone.add(dGlow);
  root.add(drone);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return (_dt, elapsed) => {
    const u = (elapsed * 0.048) % 1;
    droneRoute.getPointAt(u, tmpPos);
    droneRoute.getTangentAt(u, tmpTan);
    drone.position.set(tmpPos.x, tmpPos.y + Math.sin(elapsed * 2.5) * 0.22, tmpPos.z);
    drone.lookAt(tmpPos.x + tmpTan.x, tmpPos.y, tmpPos.z + tmpTan.z);
    for (const r of rotors) r.rotation.y = elapsed * 24;
    edisonLights.forEach((l, i) => {
      const m = l.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.0 + i) * 0.25;
    });
  };
}

// ==================== 10. MOONLIT CASTLE ====================

function buildMoonlitCastleBespoke(root: THREE.Group): AnimCallback {
  const slateMat = createBiomePbrMaterial('moonlit_slate', { roughness: 0.82 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xb6e8ff,
    emissive: 0x66c4ff,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // 1) Gothic Stone Braziers with Blue-Gold Moonlight Flames flanking Royal Castle Entrance & Courtyard
  const braziers: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  const brazierCoords: Array<[number, number, number]> = [
    [-3.0, 1.85, 11.4], [0.8, 1.85, 11.4],
    [-2.4, 3.45, -4.4], [3.2, 3.45, -4.4],
    [-2.2, 5.15, -9.2], [3.4, 5.15, -9.2],
  ];
  brazierCoords.forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.95, 7), slateMat);
    bowl.position.y = 0.48;
    g.add(bowl);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), flameMat);
    fl.position.y = 1.18;
    g.add(fl);
    const glow = makeGlowSprite(0x9ce2ff, 1.5, 0.55);
    glow.position.y = 1.24;
    g.add(glow);
    root.add(g);
    braziers.push({ mesh: fl, phase: i * 1.2 });
  });

  // 2) Royal Heraldic Pennant Banners gently rippling along the castle battlements
  const banners: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  const bannerMat = createBiomePbrMaterial('woven_canopy', { color: 0x4b3896, side: THREE.DoubleSide });
  [[-3.6, 6.2, -9.8], [4.8, 6.2, -9.8], [10.8, 6.8, -11.6], [-14.2, 3.8, -5.8]].forEach(([x, y, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), slateMat);
    pole.position.set(x, y + 1.1, z);
    root.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), bannerMat);
    flag.position.set(x + 0.48, y + 1.85, z);
    root.add(flag);
    banners.push({ mesh: flag, phase: i * 1.5 });
  });

  // 3) Ascending Glowing Sky-Lanterns over Moonlight Festival Plaza & Lantern Garden
  const skyLanterns = createAmbientParticles(
    85,
    { xMin: -18, xMax: 16, yMin: 2.8, yMax: 14.5, zMin: -10, zMax: 10 },
    [0xffd682, 0xffae52, 0xc8e4ff],
    0.62,
    'rise'
  );
  root.add(skyLanterns.points);

  return (dt, elapsed) => {
    skyLanterns.update(dt, elapsed);
    for (const b of braziers) {
      b.mesh.scale.set(1, 0.88 + Math.sin(elapsed * 8.2 + b.phase) * 0.18, 1);
    }
    for (const f of banners) {
      f.mesh.rotation.y = Math.sin(elapsed * 2.8 + f.phase) * 0.25;
    }
  };
}

// ==================== 11. ROYAL GARDEN ====================

function buildRoyalGardenBespoke(root: THREE.Group): AnimCallback {
  const marbleMat = createBiomePbrMaterial('royal_marble', { roughness: 0.24 });
  const roseMat = new THREE.MeshStandardMaterial({ color: 0xff4f86, emissive: 0x6a1432, emissiveIntensity: 0.35, roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x267e3e, roughness: 0.72 });

  // 1) Blooming Rose-Draped Pergola Arches along Flower Promenade & Rose Garden
  const archCoords: Array<[number, number, number, number]> = [
    [-0.6, 2.05, 9.2, 0], [-0.6, 2.05, 6.0, 0],
    [-14.2, 1.85, 6.2, Math.PI / 2], [-16.2, 1.85, 6.2, Math.PI / 2],
  ];
  for (const [x, y, z, ry] of archCoords) {
    const a = new THREE.Group();
    a.position.set(x, y, z);
    a.rotation.y = ry;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 8, 20, Math.PI), marbleMat);
    hoop.position.y = 1.1;
    a.add(hoop);
    for (const s of [-1.35, 1.35]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 8), marbleMat);
      col.position.set(s, 0.58, 0);
      a.add(col);
    }
    for (let k = 0; k < 7; k++) {
      const ang = (k / 6) * Math.PI;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), k % 2 === 0 ? roseMat : leafMat);
      bush.position.set(Math.cos(ang) * 1.38, 1.1 + Math.sin(ang) * 1.38, 0);
      a.add(bush);
    }
    root.add(a);
  }

  // 2) Graceful White Swans gliding across Royal Lake
  const swans: Array<{ group: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const swanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 });
  for (let i = 0; i < 3; i++) {
    const sw = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), swanMat);
    body.scale.set(0.85, 0.72, 1.4);
    sw.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.48, 6), swanMat);
    neck.position.set(0, 0.28, 0.28);
    neck.rotation.x = 0.25;
    sw.add(neck);
    root.add(sw);
    swans.push({ group: sw, cx: 11.6, cz: 5.4, rx: 2.2 + i * 0.7, rz: 1.8 + i * 0.5, speed: 0.32 + i * 0.08, phase: i * 2.1 });
  }

  // 3) Drifting Pink-Gold Rose Petals across the Royal Garden
  const petals = createAmbientParticles(
    95,
    { xMin: -17, xMax: 17, yMin: 1.8, yMax: 10.0, zMin: -12, zMax: 13 },
    [0xff9ec2, 0xffd2e4, 0xffe89e],
    0.44,
    'fall'
  );
  root.add(petals.points);

  return (dt, elapsed) => {
    petals.update(dt, elapsed);
    for (const s of swans) {
      const a = elapsed * s.speed + s.phase;
      s.group.position.set(s.cx + Math.cos(a) * s.rx, 0.45, s.cz + Math.sin(a) * s.rz);
      s.group.rotation.y = Math.atan2(-Math.sin(a) * s.rx, Math.cos(a) * s.rz);
    }
  };
}

// ==================== 12. STARLIGHT BEACH ====================

function buildStarlightBeachBespoke(root: THREE.Group): AnimCallback {
  const teakMat = createBiomePbrMaterial('teak_wood', { roughness: 0.85 });
  const sandMat = createBiomePbrMaterial('biolum_sand', { roughness: 0.75 });
  const fireMat = new THREE.MeshStandardMaterial({ color: 0xffd476, emissive: 0xff7e26, emissiveIntensity: 2.0 });

  // 1) Crackling Beach Bonfires with glowing embers along Moonlit Shore & Palm Tree Lounge
  const flames: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  [[-3.2, 0.65, 3.8], [1.4, 0.65, 3.6], [-13.8, 2.15, 4.2]].forEach(([x, y, z], i) => {
    const f = new THREE.Group();
    f.position.set(x, y, z);
    for (let k = 0; k < 4; k++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 6), teakMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (k / 4) * Math.PI;
      log.position.y = 0.08;
      f.add(log);
    }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), fireMat);
    cone.position.y = 0.38;
    f.add(cone);
    const glow = makeGlowSprite(0xffae44, 1.8, 0.62);
    glow.position.y = 0.48;
    f.add(glow);
    root.add(f);
    flames.push({ mesh: cone, phase: i * 1.4 });
  });

  // 2) Boho Driftwood Teepee Cabanas & Starlight String-Lights at Ocean Boardwalk & Lantern Pier
  addCatenaryGarland(
    root,
    new THREE.Vector3(16.2, 3.2, -3.4),
    new THREE.Vector3(21.4, 3.2, -3.4),
    0.65,
    9,
    [0x6cf6ff, 0xffe296, 0xb89cff],
    'lantern'
  );
  for (const [tx, ty, tz] of [[-5.6, 2.15, -6.2], [-1.6, 2.15, -6.4], [-13.2, 3.15, -2.6]]) {
    const teepee = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.65, 6, 1, true), sandMat);
    teepee.position.set(tx, ty + 0.82, tz);
    root.add(teepee);
    const lamp = makeGlowSprite(0xffe08e, 1.25, 0.55);
    lamp.position.set(tx, ty + 0.55, tz);
    root.add(lamp);
  }

  // 3) Glowing Bioluminescent Tide-Pool Sparkles rising along Bioluminescent Lagoon & Moonlit Shore
  const biolum = createAmbientParticles(
    105,
    { xMin: -16, xMax: 18, yMin: 0.4, yMax: 5.5, zMin: -4, zMax: 12 },
    [0x4ef6ff, 0x76b8ff, 0xffe49e],
    0.5,
    'hover'
  );
  root.add(biolum.points);

  return (dt, elapsed) => {
    biolum.update(dt, elapsed);
    for (const fl of flames) {
      fl.mesh.scale.set(1, 0.85 + Math.sin(elapsed * 9.0 + fl.phase) * 0.2, 1);
    }
  };
}

// ==================== 13. GRAND NIGHT BAZAAR ====================

function buildGrandNightBazaarBespoke(root: THREE.Group): AnimCallback {
  const sandstoneMat = createBiomePbrMaterial('sandstone_carved', { roughness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf4c45c, metalness: 0.85, roughness: 0.24 });

  // 1) Overhead Hanging Brass Moroccan Star-Lantern Garlands criss-crossing the Bazaar Avenues
  const moroccanColors = [0xffb844, 0xff5a6e, 0x3ce8d8, 0xffdf7a];
  const lanterns: THREE.Mesh[] = [];
  lanterns.push(
    ...addCatenaryGarland(root, new THREE.Vector3(-4.2, 5.2, 6.2), new THREE.Vector3(4.2, 5.2, 6.2), 0.9, 9, moroccanColors, 'moroccan'),
    ...addCatenaryGarland(root, new THREE.Vector3(-12.2, 5.0, 2.2), new THREE.Vector3(-8.4, 5.0, -3.2), 0.95, 9, moroccanColors, 'moroccan'),
    ...addCatenaryGarland(root, new THREE.Vector3(10.2, 5.0, 4.8), new THREE.Vector3(16.4, 5.0, -0.4), 0.95, 9, moroccanColors, 'moroccan'),
    ...addCatenaryGarland(root, new THREE.Vector3(-5.2, 5.6, -7.8), new THREE.Vector3(5.8, 5.6, -7.8), 1.0, 10, moroccanColors, 'moroccan')
  );

  // 2) Authentic Spice-Pyramid Market Tables (Saffron, Sumac, Turmeric, Cardamom in Brass Bowls)
  const spiceColors = [0xffa61a, 0xc82834, 0xe8c41c, 0x4ca242];
  const spiceStalls: Array<[number, number, number]> = [
    [15.8, 1.65, 0.8], [18.4, 1.65, -1.6], [10.8, 1.5, 4.2], [-8.8, 1.5, 4.2], [-16.8, 1.85, 0.4],
  ];
  for (const [x, y, z] of spiceStalls) {
    const stall = new THREE.Group();
    stall.position.set(x, y, z);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 0.72), sandstoneMat);
    counter.position.y = 0.29;
    stall.add(counter);
    for (let k = 0; k < 4; k++) {
      const bx = -0.52 + k * 0.35;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.1, 8), brassMat);
      bowl.position.set(bx, 0.62, 0);
      stall.add(bowl);
      const mound = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: spiceColors[k], roughness: 0.92 })
      );
      mound.position.set(bx, 0.74, 0);
      stall.add(mound);
    }
    root.add(stall);
  }

  // 3) Warm Amber Bazaar Lantern Embers & Aromatic Incense Motes rising through the Night Market
  const motes = createAmbientParticles(
    90,
    { xMin: -19, xMax: 19, yMin: 1.8, yMax: 10.5, zMin: -11, zMax: 11 },
    [0xffd678, 0xff9a44, 0x52f0e0],
    0.48,
    'rise'
  );
  root.add(motes.points);

  return (dt, elapsed) => {
    motes.update(dt, elapsed);
    lanterns.forEach((l, i) => {
      l.rotation.y = elapsed * 0.8 + i * 0.6;
    });
  };
}

// ==================== UNIFIED DECORATOR ====================

const WORLD_BESPOKE_BUILDERS: Record<string, (root: THREE.Group) => AnimCallback> = {
  paradise_island: buildParadiseIslandBespoke,
  dream_carnival: buildDreamCarnivalBespoke,
  neon_city: buildNeonCityBespoke,
  mystery_forest: buildMysteryForestBespoke,
  ice_land: buildIceLandBespoke,
  underwater_world: buildUnderwaterWorldBespoke,
  galaxy_zone: buildGalaxyZoneBespoke,
  sishnas_mansion: buildSishnasMansionBespoke,
  aswins_special_surprise: buildAswinsSpecialSurpriseBespoke,
  moonlit_castle: buildMoonlitCastleBespoke,
  royal_garden: buildRoyalGardenBespoke,
  starlight_beach: buildStarlightBeachBespoke,
  grand_night_bazaar: buildGrandNightBazaarBespoke,
};

/**
 * Enhances any WorldMapSceneHandle with:
 * 1. World-authentic procedural PBR bump & roughness micro-detail across existing surfaces.
 * 2. Bespoke, non-repeating world-specific 3D props, landmarks, and animated environmental life.
 * Preserves all existing sublocation markers, hit targets, camera presets, and navigation.
 */
export function decorateWorldMapHandle(handle: WorldMapSceneHandle): WorldMapSceneHandle {
  // 1. Upgrade existing architectural & terrain materials with world-specific procedural PBR maps
  enhanceWorldScenePbrMaterials(handle.group, handle.worldId);

  // 2. Attach bespoke world-specific 3D props & animated atmosphere
  const builder = WORLD_BESPOKE_BUILDERS[handle.worldId];
  if (!builder) return handle;

  const bespokeGroup = new THREE.Group();
  bespokeGroup.name = `BespokeEnv_${handle.worldId}`;
  const bespokeUpdate = builder(bespokeGroup);
  handle.group.add(bespokeGroup);

  const origUpdate = handle.update;
  return {
    ...handle,
    update(dt: number, elapsed: number) {
      origUpdate(dt, elapsed);
      bespokeUpdate(dt, elapsed);
    },
  };
}
