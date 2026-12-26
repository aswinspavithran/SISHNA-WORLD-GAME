import * as THREE from 'three';
import { createBoatWakeTexture, createTerrainSplatMaterial } from './exploreShaders';

export interface ExploreTextures {
  skyTex: THREE.Texture;
  cliffTex: THREE.Texture;
  volcanicCliffTex?: THREE.Texture;
  grassTex?: THREE.Texture;
  sandTex?: THREE.Texture;
  thatchTex?: THREE.Texture;
  woodTex?: THREE.Texture;
  skyscraperTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface SculptedIslandOptions {
  radius: number;
  height: number;
  seed: number;
  topColor: number;
  topAccentColor?: number;
  cliffColor: number;
  beachColor?: number;
  hasBeach?: boolean;
  /** Extra craggy cliff height multiplier for mountainous islands */
  ruggedness?: number;
  /** Keep center flat for architectural plazas / campuses */
  flatCenterRadius?: number;
  cliffTex: THREE.Texture;
  grassTex?: THREE.Texture;
  sandTex?: THREE.Texture;
}

function deterministicNoise(x: number, z: number, seed: number): number {
  const s1 = Math.sin(x * 0.72 + seed * 1.7) * Math.cos(z * 0.68 - seed * 1.1);
  const s2 = Math.sin((x + z) * 1.15 + seed * 2.3) * 0.5;
  const s3 = Math.cos((x * 1.9 - z * 1.7) + seed * 0.9) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Builds a jagged, angular, stratified volcanic rock spire geometry (replaces round spheres!).
 * Vertex colors paint mossy emerald tops, sunlit grey-tan granite ledges, and darker wet bases.
 */
export function createAngularCragGeometry(
  radius: number,
  height: number,
  seed: number,
  mossyTop = true
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 0.18, radius * 1.05, height, 7, 5, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cBase = new THREE.Color(0x524c46);
  const cMid = new THREE.Color(0x9a9184);
  const cLight = new THREE.Color(0xb8aea0);
  const cMoss = new THREE.Color(0x3a7c3e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = clamp01((y + height * 0.5) / Math.max(height, 0.001));
    const ang = Math.atan2(z, x);

    // Sharp faceted vertical ridges + horizontal rock strata shelves
    const ridge = 0.76 + 0.34 * Math.abs(Math.sin(ang * 3.0 + seed * 1.3)) + 0.16 * Math.cos(ang * 5.0 - seed);
    const strata = 1.0 + 0.14 * Math.sin(hNorm * 14.0 + seed);
    const taper = 1.0 - Math.pow(hNorm, 1.45) * 0.58;
    const shearX = Math.sin(seed * 2.1) * hNorm * radius * 0.25;
    const shearZ = Math.cos(seed * 1.7) * hNorm * radius * 0.22;

    const nx = x * ridge * strata * (0.55 + 0.45 * taper) + shearX;
    const nz = z * ridge * strata * (0.55 + 0.45 * taper) + shearZ;
    const ny = y + Math.sin(ang * 2.0 + seed) * 0.12 * height * hNorm;

    pos.setXYZ(i, nx, ny, nz);

    if (hNorm < 0.26) {
      tmp.copy(cBase).lerp(cMid, hNorm / 0.26);
    } else if (mossyTop && hNorm > 0.76) {
      tmp.copy(cLight).lerp(cMoss, (hNorm - 0.76) / 0.24);
    } else {
      const ledgeTint = 0.5 + 0.5 * Math.sin(hNorm * 12.0 + ang * 2.0 + seed);
      tmp.copy(cMid).lerp(cLight, ledgeTint * 0.65);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic multi-spire sculpted volcanic cliff/sea-stack cluster
 * with jagged granite peaks, angled side buttresses, and optional mossy crest.
 */
export function createSculptedCliffCluster(
  radius: number,
  height: number,
  seed: number,
  rockMat: THREE.Material,
  mossyTop = true
): THREE.Group {
  const g = new THREE.Group();
  const mainGeo = createAngularCragGeometry(radius, height, seed, mossyTop);
  const mainMesh = new THREE.Mesh(mainGeo, rockMat);
  mainMesh.position.y = height * 0.42;
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  g.add(mainMesh);

  // 3 angled flanking granite buttresses for natural geological silhouette
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seed * 0.7;
    const subR = radius * (0.48 + (i % 2) * 0.16);
    const subH = height * (0.46 + ((i + 1) % 3) * 0.14);
    const subGeo = createAngularCragGeometry(subR, subH, seed + i * 3.1, mossyTop && i === 0);
    const sub = new THREE.Mesh(subGeo, rockMat);
    sub.position.set(Math.cos(a) * radius * 0.64, subH * 0.36, Math.sin(a) * radius * 0.64);
    sub.rotation.set((i - 1) * 0.14, a, (i % 2 === 0 ? 1 : -1) * 0.16);
    sub.castShadow = true;
    sub.receiveShadow = true;
    g.add(sub);
  }
  return g;
}

/**
 * Builds a high-resolution sculpted 3D organic island with:
 * - Organic irregular coastline matching the ocean shader
 * - Multi-texture PBR terrain splat shader (grass, sand, volcanic cliff rock)
 * - Sculpted angular coastal crag outcrops (never round spheres)
 */
export function createSculptedIsland(opts: SculptedIslandOptions): THREE.Group {
  const {
    radius,
    height,
    seed,
    topColor,
    topAccentColor,
    cliffColor,
    beachColor = 0xf2dcb0,
    hasBeach = true,
    ruggedness = 1.0,
    flatCenterRadius = 0.62,
    cliffTex,
    grassTex,
    sandTex,
  } = opts;

  const group = new THREE.Group();

  const angSegs = 56;
  const radSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cTop = new THREE.Color(topColor).multiplyScalar(1.08);
  const cTopAlt = new THREE.Color(topAccentColor ?? topColor).offsetHSL(0.02, 0.05, 0.05).multiplyScalar(1.08);
  const cCliff = new THREE.Color(cliffColor).multiplyScalar(1.02);
  const cCliffDark = cCliff.clone().multiplyScalar(0.58);
  const cBeach = new THREE.Color(beachColor).multiplyScalar(0.96);
  const cShoal = new THREE.Color(0x16b8c4);
  const tmpCol = new THREE.Color();

  positions.push(0, height, 0);
  uvs.push(0.5, 0.5);
  colors.push(cTop.r, cTop.g, cTop.b);

  for (let r = 1; r <= radSegs; r++) {
    const t = r / radSegs;
    for (let a = 0; a <= angSegs; a++) {
      const ang = (a / angSegs) * Math.PI * 2;
      const organicScale =
        1.0 +
        0.07 * Math.sin(ang * 3.0 + seed) +
        0.05 * Math.cos(ang * 5.0 - seed * 0.7) +
        0.03 * Math.sin(ang * 7.0 + seed * 1.4);

      const radialDist = t * radius * 1.12 * organicScale;
      const vx = Math.cos(ang) * radialDist;
      const vz = Math.sin(ang) * radialDist;
      const n = deterministicNoise(vx * 0.65, vz * 0.65, seed);

      let vy: number;
      if (t <= flatCenterRadius) {
        const edgeBlend = Math.pow(t / flatCenterRadius, 2.0);
        vy = height + n * 0.14 * ruggedness * edgeBlend;
        tmpCol.copy(cTop).lerp(cTopAlt, clamp01(0.5 + n * 0.6));
      } else if (t <= 0.84) {
        const u = (t - flatCenterRadius) / (0.84 - flatCenterRadius);
        const cliffCurve = 1.0 - Math.pow(u, 1.55);
        const crag = n * 0.28 * ruggedness * Math.sin(u * Math.PI);
        vy = THREE.MathUtils.lerp(hasBeach ? 0.16 : -0.15, height, cliffCurve) + crag;
        if (u < 0.22) {
          tmpCol.copy(cTop).lerp(cCliff, u / 0.22);
        } else {
          tmpCol.copy(cCliff).lerp(cCliffDark, clamp01((u - 0.22) * 0.85 + (n < 0 ? 0.22 : 0)));
        }
      } else if (t <= 0.94 && hasBeach) {
        const u = (t - 0.84) / 0.1;
        vy = THREE.MathUtils.lerp(0.16, -0.06, u) + n * 0.04;
        tmpCol.copy(cBeach).lerp(cCliff, 0.12 * (1.0 - u));
      } else {
        const u = (t - (hasBeach ? 0.94 : 0.84)) / (1.0 - (hasBeach ? 0.94 : 0.84));
        vy = THREE.MathUtils.lerp(hasBeach ? -0.06 : -0.15, -1.25, u);
        tmpCol.copy(hasBeach ? cBeach : cCliffDark).lerp(cShoal, clamp01(u * 0.72));
      }

      positions.push(vx, vy, vz);
      uvs.push(vx * 0.22 + 0.5, vz * 0.22 + 0.5);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = angSegs + 1;
  for (let a = 0; a < angSegs; a++) {
    indices.push(0, 1 + a + 1, 1 + a);
  }
  for (let r = 1; r < radSegs; r++) {
    const rowStart = 1 + (r - 1) * stride;
    const nextStart = 1 + r * stride;
    for (let a = 0; a < angSegs; a++) {
      const a0 = rowStart + a;
      const a1 = rowStart + a + 1;
      const b0 = nextStart + a;
      const b1 = nextStart + a + 1;
      indices.push(a0, a1, b0);
      indices.push(a1, b1, b0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat =
    grassTex && sandTex
      ? createTerrainSplatMaterial(grassTex, sandTex, cliffTex, 0.24)
      : new THREE.MeshStandardMaterial({
          map: cliffTex,
          vertexColors: true,
          roughness: 0.86,
          metalness: 0.04,
        });

  const terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Sculpted angular coastal crag outcrops (replaces round boulders!)
  const cragMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const rockCount = 9;
  for (let i = 0; i < rockCount; i++) {
    const ang = (i / rockCount) * Math.PI * 2 + seed * 0.37;
    const organicScale = 1.0 + 0.07 * Math.sin(ang * 3.0 + seed) + 0.05 * Math.cos(ang * 5.0 - seed * 0.7);
    const dist = radius * (0.84 + (i % 3) * 0.06) * organicScale;
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    const rSize = (0.34 + ((i * 19) % 5) * 0.1) * Math.min(1.2, radius / 4.8);
    const rHeight = rSize * (1.25 + (i % 3) * 0.35);
    const cragGeo = createAngularCragGeometry(rSize, rHeight, seed + i * 2.7, !hasBeach || i % 2 === 0);
    const crag = new THREE.Mesh(cragGeo, cragMat);
    crag.position.set(rx, rHeight * 0.28, rz);
    crag.rotation.set((i % 2) * 0.12, ang, ((i % 3) - 1) * 0.14);
    group.add(crag);
  }

  return group;
}

// ==================== HIGH-DETAIL BOTANICAL FOLIAGE & INSTANCED BATCHER ====================

const sharedTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7b5638, roughness: 0.9 });
const sharedDarkTrunkMat = new THREE.MeshStandardMaterial({ color: 0x523928, roughness: 0.92 });
const sharedCoconutMat = new THREE.MeshStandardMaterial({ color: 0x4f351e, roughness: 0.8 });
const sharedPalmFrondMat = new THREE.MeshStandardMaterial({
  color: 0x1a6828,
  roughness: 0.48,
  metalness: 0.04,
  side: THREE.DoubleSide,
});
const sharedPalmFrondLightMat = new THREE.MeshStandardMaterial({
  color: 0x2b7e30,
  roughness: 0.46,
  metalness: 0.04,
  side: THREE.DoubleSide,
});

/**
 * Builds a realistic feathered arched palm frond with serrated V-folded leaflets
 * so palm crowns look lush and botanical instead of flat green triangles.
 */
function buildFeatheredFrondGeo(): THREE.BufferGeometry {
  const segsY = 10;
  const geo = new THREE.PlaneGeometry(0.46, 1.38, 4, segsY);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i); // -0.23 .. +0.23
    const y = pos.getY(i) + 0.69; // 0 .. 1.38
    const t = y / 1.38;

    // Graceful botanical taper with serrated leaflet notches along outer edges
    const absX = Math.abs(rawX) / 0.23;
    const envelope = Math.sin(Math.pow(t, 0.68) * Math.PI) * (1.08 - t * 0.18);
    const serration = absX > 0.7 ? 0.72 + 0.34 * Math.abs(Math.sin(t * Math.PI * 9.0)) : 1.0;
    const x = rawX * envelope * serration;

    // Natural V-fold along the central rachis + dramatic tropical droop
    const vFold = -absX * 0.08 * envelope;
    const archZ = Math.sin(t * Math.PI * 0.82) * 0.28 - t * t * 0.58 + vFold;
    pos.setXYZ(i, x, y, archZ);
  }
  geo.rotateX(-Math.PI * 0.42);
  geo.computeVertexNormals();
  return geo;
}

const sharedFrondGeo = buildFeatheredFrondGeo();

// Curved single-mesh tapered palm trunk geometry (smooth 6-ring curve, ready for instancing)
const sharedCurvedPalmTrunkGeo = (() => {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.45, 0.02),
    new THREE.Vector3(0.18, 0.92, 0.04),
    new THREE.Vector3(0.32, 1.38, 0.02),
    new THREE.Vector3(0.42, 1.72, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 10;
  const radSegs = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();
    normal.crossVectors(tangent, new THREE.Vector3(0, 0, 1));
    if (normal.lengthSq() < 0.001) normal.crossVectors(tangent, up);
    normal.normalize();
    binormal.crossVectors(tangent, normal).normalize();

    const ringRidge = 1.0 + 0.08 * Math.sin(t * Math.PI * 12.0);
    const r = THREE.MathUtils.lerp(0.135, 0.052, t) * ringRidge;
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const vx = p.x + (Math.cos(a) * normal.x + Math.sin(a) * binormal.x) * r;
      const vy = p.y + (Math.cos(a) * normal.y + Math.sin(a) * binormal.y) * r;
      const vz = p.z + (Math.cos(a) * normal.z + Math.sin(a) * binormal.z) * r;
      positions.push(vx, vy, vz);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
})();

const sharedCanopyGeo = (() => {
  const g = new THREE.IcosahedronGeometry(0.62, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 0.82 + 0.28 * Math.sin(x * 5.6 + y * 4.4) * Math.cos(z * 5.2);
    pos.setXYZ(i, x * bump * 1.12, y * bump * 0.78, z * bump * 1.12);
  }
  g.computeVertexNormals();
  return g;
})();

const sharedCanopyTrunkGeo = new THREE.CylinderGeometry(0.085, 0.21, 1.0, 6);
sharedCanopyTrunkGeo.translate(0, 0.5, 0);

/**
 * High-performance InstancedMesh foliage batcher for 60 FPS dense tropical islands.
 * Renders hundreds of curved feathered palms, layered canopy trees, and flowering shrubs
 * in just 4 GPU draw calls!
 */
export class TropicalFoliageBatcher {
  private palmTrunks: THREE.Matrix4[] = [];
  private palmFronds: Array<{ matrix: THREE.Matrix4; color: THREE.Color }> = [];
  private canopyTrunks: THREE.Matrix4[] = [];
  private canopyPuffs: Array<{ matrix: THREE.Matrix4; color: THREE.Color }> = [];

  private tmpObj = new THREE.Object3D();
  private crownObj = new THREE.Object3D();
  private frondObj = new THREE.Object3D();
  private tmpMat = new THREE.Matrix4();

  addPalm(x: number, y: number, z: number, scale = 1, rotY = 0, lean = 0): void {
    this.tmpObj.position.set(x, y, z);
    this.tmpObj.rotation.set(lean * 0.14, rotY, lean * 0.08);
    this.tmpObj.scale.setScalar(scale);
    this.tmpObj.updateMatrix();
    const palmMat = this.tmpObj.matrix.clone();
    this.palmTrunks.push(palmMat);

    // Crown sits at tip of sharedCurvedPalmTrunkGeo (0.42, 1.72, 0)
    this.crownObj.position.set(0.42, 1.72, 0);
    this.crownObj.rotation.set(0, 0, 0);
    this.crownObj.scale.setScalar(1);
    this.crownObj.updateMatrix();
    const crownWorld = new THREE.Matrix4().multiplyMatrices(palmMat, this.crownObj.matrix);

    const frondPalette = [0x1a6426, 0x24742c, 0x2f8232, 0x155220];
    // Lower drooping tier (8 fronds) + Upper sunlit arching tier (5 fronds) = 13 fronds
    for (let i = 0; i < 13; i++) {
      const isUpper = i >= 8;
      const idx = isUpper ? i - 8 : i;
      const count = isUpper ? 5 : 8;
      const a = (idx / count) * Math.PI * 2 + (isUpper ? 0.38 : 0.0);
      this.frondObj.position.set(0, isUpper ? 0.06 : 0, 0);
      this.frondObj.rotation.set(isUpper ? -0.38 : 0.12, a, 0);
      const fScale = isUpper ? 0.78 + (idx % 2) * 0.1 : 0.94 + (idx % 3) * 0.1;
      this.frondObj.scale.setScalar(fScale);
      this.frondObj.updateMatrix();
      this.tmpMat.multiplyMatrices(crownWorld, this.frondObj.matrix);
      this.palmFronds.push({
        matrix: this.tmpMat.clone(),
        color: new THREE.Color(frondPalette[(i + Math.floor(Math.abs(x * 3))) % frondPalette.length]),
      });
    }
  }

  addCanopyTree(x: number, y: number, z: number, scale = 1, leafHex = 0x2a7e3a): void {
    this.tmpObj.position.set(x, y, z);
    this.tmpObj.rotation.set(0, (x * 1.7 + z * 1.3) % (Math.PI * 2), 0);
    this.tmpObj.scale.setScalar(scale);
    this.tmpObj.updateMatrix();
    const baseMat = this.tmpObj.matrix.clone();
    this.canopyTrunks.push(baseMat);

    const baseCol = new THREE.Color(leafHex);
    const offsets: Array<[number, number, number, number, number]> = [
      [0, 1.3, 0, 1.08, 0.06],
      [0.46, 1.06, 0.24, 0.82, -0.04],
      [-0.42, 1.1, -0.22, 0.84, 0.02],
      [0.14, 1.04, -0.44, 0.78, -0.06],
      [-0.2, 1.5, 0.18, 0.74, 0.1],
      [0.24, 1.44, -0.14, 0.68, 0.08],
    ];
    for (const [ox, oy, oz, sc, lightShift] of offsets) {
      this.frondObj.position.set(ox, oy, oz);
      this.frondObj.rotation.set(ox * 0.4, oz * 0.8, 0);
      this.frondObj.scale.setScalar(sc);
      this.frondObj.updateMatrix();
      this.tmpMat.multiplyMatrices(baseMat, this.frondObj.matrix);
      const col = baseCol.clone().offsetHSL(0, 0, lightShift);
      this.canopyPuffs.push({ matrix: this.tmpMat.clone(), color: col });
    }
  }

  addBush(x: number, y: number, z: number, scale = 1, leafHex = 0x2e883e): void {
    const baseCol = new THREE.Color(leafHex);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + x;
      const dist = i === 0 ? 0 : 0.28 * scale;
      this.tmpObj.position.set(x + Math.cos(a) * dist, y + (0.2 + (i === 0 ? 0.08 : 0)) * scale, z + Math.sin(a) * dist);
      this.tmpObj.rotation.set(0, a, 0);
      this.tmpObj.scale.set(0.68 * scale, 0.48 * scale, 0.68 * scale);
      this.tmpObj.updateMatrix();
      this.canopyPuffs.push({
        matrix: this.tmpObj.matrix.clone(),
        color: baseCol.clone().offsetHSL(0, 0, i === 0 ? 0.06 : -0.04),
      });
    }
  }

  build(parent: THREE.Group): void {
    if (this.palmTrunks.length > 0) {
      const trunkMesh = new THREE.InstancedMesh(sharedCurvedPalmTrunkGeo, sharedTrunkMat, this.palmTrunks.length);
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      this.palmTrunks.forEach((m, i) => trunkMesh.setMatrixAt(i, m));
      trunkMesh.instanceMatrix.needsUpdate = true;
      parent.add(trunkMesh);
    }

    if (this.palmFronds.length > 0) {
      const frondMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.03,
        side: THREE.DoubleSide,
      });
      const frondMesh = new THREE.InstancedMesh(sharedFrondGeo, frondMat, this.palmFronds.length);
      frondMesh.castShadow = true;
      this.palmFronds.forEach((f, i) => {
        frondMesh.setMatrixAt(i, f.matrix);
        frondMesh.setColorAt(i, f.color);
      });
      frondMesh.instanceMatrix.needsUpdate = true;
      if (frondMesh.instanceColor) frondMesh.instanceColor.needsUpdate = true;
      parent.add(frondMesh);
    }

    if (this.canopyTrunks.length > 0) {
      const cTrunks = new THREE.InstancedMesh(sharedCanopyTrunkGeo, sharedDarkTrunkMat, this.canopyTrunks.length);
      cTrunks.castShadow = true;
      this.canopyTrunks.forEach((m, i) => cTrunks.setMatrixAt(i, m));
      cTrunks.instanceMatrix.needsUpdate = true;
      parent.add(cTrunks);
    }

    if (this.canopyPuffs.length > 0) {
      const puffMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.02,
      });
      const puffMesh = new THREE.InstancedMesh(sharedCanopyGeo, puffMat, this.canopyPuffs.length);
      puffMesh.castShadow = true;
      puffMesh.receiveShadow = true;
      this.canopyPuffs.forEach((p, i) => {
        puffMesh.setMatrixAt(i, p.matrix);
        puffMesh.setColorAt(i, p.color);
      });
      puffMesh.instanceMatrix.needsUpdate = true;
      if (puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true;
      parent.add(puffMesh);
    }
  }
}

/**
 * Lush curved tropical palm tree with 12 feathered drooping fronds & coconuts
 */
export function addLushPalmTree(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  rotY = 0
): void {
  const palm = new THREE.Group();
  palm.position.set(x, y, z);
  palm.rotation.y = rotY;
  palm.scale.setScalar(scale);

  const trunk = new THREE.Mesh(sharedCurvedPalmTrunkGeo, sharedTrunkMat);
  trunk.castShadow = true;
  palm.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(0.42, 1.72, 0);

  // Cluster of 3 coconuts tucked under the fronds
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), sharedCoconutMat);
    nut.position.set(Math.cos(ca) * 0.09, -0.08, Math.sin(ca) * 0.09);
    crown.add(nut);
  }

  for (let i = 0; i < 12; i++) {
    const isUpper = i >= 7;
    const idx = isUpper ? i - 7 : i;
    const count = isUpper ? 5 : 7;
    const a = (idx / count) * Math.PI * 2 + (isUpper ? 0.35 : 0);
    const frond = new THREE.Mesh(sharedFrondGeo, i % 2 === 0 ? sharedPalmFrondMat : sharedPalmFrondLightMat);
    frond.position.y = isUpper ? 0.06 : 0;
    frond.rotation.y = a;
    frond.rotation.x = isUpper ? -0.36 : 0.12;
    frond.scale.setScalar(isUpper ? 0.78 : 0.96 + (idx % 3) * 0.08);
    crown.add(frond);
  }
  palm.add(crown);
  parent.add(palm);
}

/**
 * Rich multi-cluster organic broad-canopy tree
 */
export function addCanopyTree(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  leafHex = 0x2a7a3e,
  emissiveHex = 0x0b2614,
  emissiveIntensity = 0.18
): void {
  const tree = new THREE.Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);

  const trunk = new THREE.Mesh(sharedCanopyTrunkGeo, sharedDarkTrunkMat);
  trunk.castShadow = true;
  tree.add(trunk);

  const mat = new THREE.MeshStandardMaterial({
    color: leafHex,
    emissive: emissiveHex,
    emissiveIntensity,
    roughness: 0.72,
  });

  const offsets: Array<[number, number, number, number]> = [
    [0, 1.28, 0, 1.06],
    [0.44, 1.04, 0.22, 0.78],
    [-0.4, 1.08, -0.2, 0.82],
    [0.12, 1.02, -0.4, 0.74],
    [-0.18, 1.46, 0.16, 0.7],
  ];
  for (const [ox, oy, oz, sc] of offsets) {
    const puff = new THREE.Mesh(sharedCanopyGeo, mat);
    puff.position.set(ox, oy, oz);
    puff.scale.setScalar(sc);
    tree.add(puff);
  }
  parent.add(tree);
}

/**
 * Low lush bush / flower shrub cluster
 */
export function addBushCluster(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  leafHex = 0x2c8240,
  emissiveHex = 0x081e0e
): void {
  const mat = new THREE.MeshStandardMaterial({
    color: leafHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.18,
    roughness: 0.75,
  });
  const bush = new THREE.Mesh(sharedCanopyGeo, mat);
  bush.position.set(x, y + 0.18 * scale, z);
  bush.scale.set(0.68 * scale, 0.48 * scale, 0.68 * scale);
  parent.add(bush);
}

/**
 * Warm glowing window strip or architectural light accent
 */
export function addWarmGlowBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color = 0xffdd94,
  intensity = 1.35
): THREE.Mesh {
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: intensity,
      roughness: 0.18,
    })
  );
  win.position.set(x, y, z);
  parent.add(win);
  return win;
}

/**
 * Architectural arched stone bridge with piers, parapets, and warm glowing lanterns
 */
export function createArchedStoneBridge(
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  archHeight: number,
  stoneTex: THREE.Texture
): THREE.Group {
  const bridge = new THREE.Group();
  const mid = pA.clone().lerp(pB, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xe2d2bc,
    roughness: 0.74,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a34,
    roughness: 0.8,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff2c6,
    emissive: 0xffb844,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const steps = 16;
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const pt0 = curve.getPoint(t0);
    const pt1 = curve.getPoint(t1);
    const segMid = pt0.clone().lerp(pt1, 0.5);
    const segLen = pt0.distanceTo(pt1) + 0.08;
    dir.subVectors(pt1, pt0).normalize();
    right.crossVectors(dir, up).normalize();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, segLen), stoneMat);
    deck.position.copy(segMid);
    deck.lookAt(pt1);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);

    for (const side of [-0.48, 0.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, segLen), stoneMat);
      rail.position.copy(segMid).addScaledVector(right, side);
      rail.position.y += 0.2;
      rail.lookAt(pt1.clone().addScaledVector(right, side).add(new THREE.Vector3(0, 0.2, 0)));
      bridge.add(rail);
    }

    if (i > 1 && i < steps - 2 && i % 4 === 0) {
      const pierH = Math.max(0.6, segMid.y + 0.8);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.92, pierH, 0.44), stoneMat);
      pier.position.set(segMid.x, segMid.y - pierH * 0.5, segMid.z);
      pier.lookAt(pt1.x, pier.position.y, pt1.z);
      bridge.add(pier);
    }

    if (i % 3 === 1) {
      for (const side of [-0.48, 0.48]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.36, 6), trimMat);
        post.position.copy(segMid).addScaledVector(right, side);
        post.position.y += 0.42;
        bridge.add(post);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), lanternMat);
        orb.position.copy(segMid).addScaledVector(right, side);
        orb.position.y += 0.62;
        bridge.add(orb);
      }
    }
  }

  return bridge;
}

let cachedWakeTex: THREE.CanvasTexture | null = null;
function getWakeTex(): THREE.CanvasTexture {
  if (!cachedWakeTex) cachedWakeTex = createBoatWakeTexture();
  return cachedWakeTex;
}

/**
 * Detailed wooden sailing ship with curved hull, billowing canvas sails, deck lantern & water wake
 */
export function createDetailedSailboat(): THREE.Group {
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x6c3d22, roughness: 0.74 });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.42 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e6,
    emissive: 0xffe0b2,
    emissiveIntensity: 0.22,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });

  const hullGeo = new THREE.BoxGeometry(0.66, 0.3, 1.65, 2, 1, 5);
  const hPos = hullGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    const zNorm = Math.abs(z) / 0.825;
    const taper = 1.0 - Math.pow(zNorm, 1.75) * 0.76;
    const keel = y < 0 ? 0.66 : 1.0;
    hPos.setXYZ(i, x * taper * keel, y + (z > 0.35 ? zNorm * 0.1 : 0), z);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.12;
  hull.castShadow = true;
  boat.add(hull);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.56), whiteTrimMat);
  cabin.position.set(0, 0.3, -0.2);
  boat.add(cabin);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.04, 1.75, 6), hullMat);
  mast.position.set(0, 1.02, 0.08);
  boat.add(mast);

  const sailGeo = new THREE.PlaneGeometry(0.82, 1.2, 4, 4);
  const sPos = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    const billow = Math.cos((sx / 0.41) * Math.PI * 0.5) * Math.cos((sy / 0.6) * Math.PI * 0.5) * 0.24;
    sPos.setZ(i, billow);
  }
  sailGeo.computeVertexNormals();
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.position.set(0, 1.06, 0.14);
  boat.add(mainSail);

  const jib = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.92, 3), sailMat);
  jib.position.set(0, 0.78, 0.62);
  jib.rotation.x = 0.24;
  boat.add(jib);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffefc0, emissive: 0xffb848, emissiveIntensity: 2.2 })
  );
  lantern.position.set(0, 0.48, -0.54);
  boat.add(lantern);

  // Foamy V-shaped white water wake trailing behind the stern
  const wakeMat = new THREE.MeshBasicMaterial({
    map: getWakeTex(),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.2), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.04, -2.05);
  boat.add(wake);

  return boat;
}
