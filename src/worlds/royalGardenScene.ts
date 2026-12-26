import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  addBushCluster,
  addLushPalmTree,
  addWarmGlowBox,
  createArchedStoneBridge,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  ROYAL_GARDEN_CONFIG,
  ROYAL_GARDEN_SUBLOCATIONS,
} from './royalGardenData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface RoyalGardenTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hashNoise(x: number, z: number): number {
  const s1 = Math.sin(x * 0.39 + 0.8) * Math.cos(z * 0.36 - 0.7);
  const s2 = Math.sin(x * 0.81 - z * 0.64 + 1.9) * 0.5;
  const s3 = Math.cos(x * 1.42 + z * 1.27 - 0.5) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

function configureTileTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

/**
 * Signed landmass field for Royal Garden matching the uploaded Batch 11 geographical map:
 * > 0 = terraced garden land & pavilion island, <= 0 = Royal Lake & outer waters.
 */
function sampleRoyalGardenMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.04 * Math.sin(ang * 3.0 + 0.4) +
    0.028 * Math.cos(ang * 5.0 - 0.6) +
    0.018 * Math.sin(ang * 7.0 + 1.0);

  // Main central & western garden landmass
  const nx = (x + 2.6) / (21.5 * (1 + wobble));
  const nz = (z + 0.6) / (16.4 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Upper-center Grand Royal Palace & Palace Courtyard terrace
  const dPalace = Math.hypot((x - 3.2) / 13.8, (z + 10.6) / 7.2);
  mask = Math.max(mask, (1.0 - dPalace) * 0.98);

  // Upper-left Sunset Viewpoint cliff plateau
  const dSunset = Math.hypot((x + 15.2) / 7.8, (z + 10.8) / 5.8);
  mask = Math.max(mask, (1.0 - dSunset) * 0.95);

  // Mid-left Floral Archway terraced hillside
  const dArch = Math.hypot((x + 11.8) / 7.2, (z + 2.4) / 6.2);
  mask = Math.max(mask, (1.0 - dArch) * 0.9);

  // Lower-left Rose Garden grand circular parterre
  const dRose = Math.hypot((x + 15.2) / 8.0, (z - 6.2) / 6.8);
  mask = Math.max(mask, (1.0 - dRose) * 0.92);

  // Bottom-center Royal Garden Entrance & Flower Promenade approach
  const dEntrance = Math.hypot((x + 0.8) / 6.8, (z - 12.6) / 5.8);
  mask = Math.max(mask, (1.0 - dEntrance) * 0.92);

  // Far-right upper cliff behind Garden Pavilion (waterfall cliff)
  const dEastCliff = Math.hypot((x - 21.8) / 5.8, (z + 6.4) / 6.4);
  mask = Math.max(mask, (1.0 - dEastCliff) * 0.88);

  // Lower-right lakeside terrace beside Royal Garden Entrance
  const dSeTerrace = Math.hypot((x - 7.8) / 5.2, (z - 11.4) / 3.8);
  mask = Math.max(mask, (1.0 - dSeTerrace) * 0.72);

  // Carve the wide Turquoise Royal Lake basin on the right side (x ~ 6..23, z ~ -4..12)
  const dLakeMain = Math.hypot((x - 13.6) / 9.2, (z - 3.6) / 8.8);
  if (dLakeMain < 1.0) {
    mask -= (1.0 - dLakeMain) * 1.32;
  }

  // Carve upper lake arm curving under the north arched bridge toward Palace Courtyard
  const dLakeNorth = Math.hypot((x - 12.2) / 6.2, (z + 2.8) / 4.2);
  if (dLakeNorth < 1.0) {
    mask -= (1.0 - dLakeNorth) * 0.95;
  }

  // Carve lower-right lake bay extending south-east
  const dLakeSouth = Math.hypot((x - 16.5) / 7.2, (z - 9.2) / 5.2);
  if (dLakeSouth < 1.0) {
    mask -= (1.0 - dLakeSouth) * 1.1;
  }

  // Raise the lush circular Garden Pavilion Island inside the Royal Lake!
  const dPavIsland = Math.hypot((x - 16.2) / 4.1, (z + 0.4) / 3.6);
  if (dPavIsland < 1.0) {
    mask = Math.max(mask, (1.0 - dPavIsland) * 0.85);
  }

  // Small eastern lakeside promenade pier bank east of the Pavilion Island
  const dEastBank = Math.hypot((x - 22.8) / 3.8, (z - 2.6) / 4.6);
  if (dEastBank < 1.0) {
    mask = Math.max(mask, (1.0 - dEastBank) * 0.72);
  }

  return mask;
}

/**
 * Continuous heightfield for Royal Garden preserving all garden terraces,
 * palace elevation, rose parterre, floral hillside, sunset cliff, and lake island.
 */
function sampleRoyalGardenHeight(x: number, z: number): { y: number; mask: number; isPlaza: boolean } {
  const mask = sampleRoyalGardenMask(x, z);
  const n = hashNoise(x * 0.42, z * 0.42);
  const detail = hashNoise(x * 1.1, z * 1.1) * 0.22;

  if (mask <= -0.04) {
    const depth = THREE.MathUtils.lerp(-0.18, -2.5, smoothstep(-0.04, -0.42, mask));
    return { y: depth, mask, isPlaza: false };
  }

  let y = smoothstep(-0.04, 0.24, mask) * 1.68 + n * 0.14 + detail * 0.06;
  let isPlaza = false;

  // 1. Grand Royal Palace elevated upper terrace (upper-center)
  const dPalace = Math.hypot((x - 3.2) / 10.6, (z + 11.2) / 5.4);
  if (dPalace < 1.0) {
    const t = smoothstep(1.0, 0.24, dPalace);
    y = Math.max(y, THREE.MathUtils.lerp(y, 4.95 + n * 0.05, t));
    if (dPalace < 0.72) isPlaza = true;
  }

  // 2. Sunset Viewpoint upper-left cliffside rotunda plateau (highest viewpoint)
  const dSunset = Math.hypot((x + 14.8) / 5.8, (z + 10.8) / 4.8);
  if (dSunset < 1.0) {
    const t = smoothstep(1.0, 0.22, dSunset);
    y = Math.max(y, THREE.MathUtils.lerp(y, 5.55 + n * 0.06, t));
    if (dSunset < 0.65) isPlaza = true;
  }

  // 3. Palace Courtyard ceremonial stone terrace (upper-mid center)
  const dCourt = Math.hypot((x - 3.0) / 6.8, (z + 4.8) / 4.4);
  if (dCourt < 1.0) {
    const t = smoothstep(1.0, 0.26, dCourt);
    y = THREE.MathUtils.lerp(y, 3.65 + n * 0.03, t * 0.92);
    if (dCourt < 0.76) isPlaza = true;
  }

  // 4. Floral Archway gently climbing western hillside
  const dArch = Math.hypot((x + 11.8) / 6.4, (z + 2.6) / 5.2);
  if (dArch < 1.0) {
    const t = smoothstep(1.0, 0.28, dArch);
    const slope = THREE.MathUtils.clamp((-z - 2.6) * 0.22, -0.7, 1.1);
    y = THREE.MathUtils.lerp(y, 3.15 + slope + n * 0.05, t * 0.86);
  }

  // 5. Royal Fountain Plaza circular central plateau
  const dFountain = Math.hypot((x + 1.0) / 6.2, (z - 0.8) / 5.4);
  if (dFountain < 1.0) {
    const t = smoothstep(1.0, 0.26, dFountain);
    y = THREE.MathUtils.lerp(y, 2.65 + n * 0.02, t * 0.94);
    if (dFountain < 0.76) isPlaza = true;
  }

  // 6. Flower Promenade descending avenue from fountain to entrance
  const dProm = Math.hypot((x + 0.6) / 3.8, (z - 7.6) / 4.6);
  if (dProm < 1.0) {
    const t = smoothstep(1.0, 0.25, dProm);
    y = THREE.MathUtils.lerp(y, 2.05 + (7.6 - z) * 0.08, t * 0.9);
    if (dProm < 0.72) isPlaza = true;
  }

  // 7. Royal Garden Entrance bottom-center plaza
  const dEnt = Math.hypot((x + 0.8) / 5.4, (z - 13.0) / 4.8);
  if (dEnt < 1.0) {
    const t = smoothstep(1.0, 0.28, dEnt);
    y = THREE.MathUtils.lerp(y, 1.55 + n * 0.02, t * 0.92);
    if (dEnt < 0.75) isPlaza = true;
  }

  // 8. Rose Garden flat lower-left circular parterre
  const dRose = Math.hypot((x + 15.2) / 6.8, (z - 6.2) / 5.8);
  if (dRose < 1.0) {
    const t = smoothstep(1.0, 0.26, dRose);
    y = THREE.MathUtils.lerp(y, 1.85 + n * 0.03, t * 0.92);
    if (dRose < 0.7) isPlaza = true;
  }

  // 9. Garden Pavilion Island inside Royal Lake
  const dPav = Math.hypot((x - 16.2) / 3.6, (z + 0.4) / 3.2);
  if (dPav < 1.0) {
    const t = smoothstep(1.0, 0.25, dPav);
    y = THREE.MathUtils.lerp(y, 1.55 + n * 0.02, t * 0.92);
    if (dPav < 0.72) isPlaza = true;
  }

  // 10. Upper-right waterfall cliff behind Garden Pavilion
  const dEastCliff = Math.hypot((x - 21.8) / 4.8, (z + 6.4) / 5.2);
  if (dEastCliff < 1.0) {
    const t = smoothstep(1.0, 0.24, dEastCliff);
    y = Math.max(y, THREE.MathUtils.lerp(y, 4.45 + Math.abs(detail) * 0.25, t));
  }

  return { y, mask, isPlaza };
}

/**
 * Golden-Hour Royal Sunset Sky Dome Shader with glowing sun on the upper-right horizon,
 * warm peach/amber horizon glow, soft rose-magenta mid-sky, and lavender-indigo zenith.
 */
function createRoyalSunsetSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);

        vec3 horizonGold = vec3(0.98, 0.66, 0.44);
        vec3 midRose     = vec3(0.72, 0.44, 0.62);
        vec3 upperLav    = vec3(0.32, 0.26, 0.56);
        vec3 zenithDeep  = vec3(0.14, 0.14, 0.34);

        vec3 col = mix(horizonGold, midRose, smoothstep(-0.04, 0.18, h));
        col = mix(col, upperLav, smoothstep(0.16, 0.44, h));
        col = mix(col, zenithDeep, smoothstep(0.42, 0.85, h));

        // Soft warm sunset cloud bands
        float band = sin(d.x * 4.2 + d.z * 2.2 + uTime * 0.04) * cos(d.y * 6.0 - d.x * 1.8);
        col += vec3(0.24, 0.12, 0.16) * smoothstep(-0.15, 0.85, band) * smoothstep(0.0, 0.38, h) * (1.0 - smoothstep(0.35, 0.72, h)) * 0.45;

        // Glowing golden sunset sun low on the upper-right horizon (matching uploaded map!)
        vec3 sunDir = normalize(vec3(0.56, 0.17, -0.81));
        float sDot = max(dot(d, sunDir), 0.0);
        float sunGlow = pow(sDot, 8.0) * 0.52 + pow(sDot, 48.0) * 0.75;
        col += vec3(1.0, 0.82, 0.48) * sunGlow;

        float sunDisc = smoothstep(0.9965, 0.9982, sDot);
        col = mix(col, vec3(1.0, 0.97, 0.86) * 1.35, sunDisc);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Shimmering Turquoise Royal Lake Water Shader with golden sunset reflections & ripples.
 */
function createRoyalLakeWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.42 + uTime * 1.25) * 0.04;
        float w2 = cos(p.z * 0.48 - uTime * 1.05) * 0.04;
        p.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float ripple =
          sin(p.x * 1.15 + uTime * 1.7) * cos(p.y * 1.05 - uTime * 1.3) * 0.5 +
          sin((p.x + p.y) * 1.65 - uTime * 2.0) * 0.35;

        vec3 deepCerulean = vec3(0.06, 0.30, 0.56);
        vec3 brightTurq   = vec3(0.14, 0.62, 0.78);
        vec3 sunsetGold   = vec3(1.00, 0.80, 0.48);

        // Brighter turquoise inside the Royal Lake basin (x ~ 8..22, z ~ -4..12)
        float dLake = length((p - vec2(13.5, 3.8)) * vec2(0.09, 0.09));
        vec3 col = mix(brightTurq, deepCerulean, smoothstep(0.35, 1.45, dLake));

        // Sparkling sky & sunset specular highlights on ripples
        float spec = smoothstep(0.38, 0.82, ripple);
        col += vec3(0.65, 0.94, 1.0) * spec * 0.28;

        // Warm golden lantern & pavilion reflections around Garden Pavilion & arched bridges
        float dPav = length((p - vec2(16.2, -0.4)) * 0.16);
        float dBridge = length((p - vec2(11.6, 3.0)) * 0.18);
        float warmRef = (smoothstep(1.15, 0.15, dPav) + smoothstep(1.1, 0.15, dBridge)) * (0.45 + 0.55 * max(ripple, 0.0));
        col += sunsetGold * warmRef * 0.36;

        gl_FragColor = vec4(col, 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Helper: royal violet-and-gold banner hanging from entrance pillars & palace facade
 */
function createRoyalGardenBanner(width: number, height: number, goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.05),
    new THREE.MeshStandardMaterial({
      color: 0x7b2298,
      emissive: 0x421056,
      emissiveIntensity: 0.42,
      roughness: 0.58,
    })
  );
  g.add(cloth);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, height * 0.82, 0.065), goldMat);
  g.add(crest);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, width * 1.25, 6), goldMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = height * 0.5;
  g.add(bar);
  return g;
}

/**
 * Helper: graceful white swan gliding on the Royal Lake
 */
function createRoyalSwan(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xff8a30, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), whiteMat);
  body.scale.set(0.75, 0.62, 1.35);
  body.position.y = 0.12;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.34, 6), whiteMat);
  neck.position.set(0, 0.32, 0.2);
  neck.rotation.x = 0.22;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), whiteMat);
  head.position.set(0, 0.49, 0.25);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.48, 0.33);
  g.add(beak);
  return g;
}

/**
 * Helper: romantic wooden royal gondola gliding on the Royal Lake
 */
function createRoyalGondola(woodMat: THREE.Material, goldMat: THREE.Material, warmLampMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 1.55), woodMat);
  hull.position.y = 0.1;
  g.add(hull);
  for (const sz of [-0.82, 0.82]) {
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 5), goldMat);
    prow.position.set(0, 0.26, sz);
    prow.rotation.x = sz > 0 ? 0.52 : -0.52;
    g.add(prow);
  }
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.12, 0.46),
    new THREE.MeshStandardMaterial({ color: 0xc8386e, roughness: 0.6 })
  );
  seat.position.set(0, 0.22, 0);
  g.add(seat);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), warmLampMat);
  lantern.position.set(0, 0.36, 0.62);
  g.add(lantern);
  return g;
}

/**
 * Helper: blooming rose-covered floral arch (used along Floral Archway & Flower Promenade)
 */
function createFloralArch(
  span: number,
  height: number,
  pinkMat: THREE.Material,
  magentaMat: THREE.Material,
  leafMat: THREE.Material,
  warmLampMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const arch = new THREE.Mesh(new THREE.TorusGeometry(span * 0.5, 0.24, 8, 18, Math.PI), leafMat);
  arch.position.y = height * 0.55;
  arch.castShadow = true;
  g.add(arch);

  for (const sx of [-span * 0.5, span * 0.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, height * 0.58, 7), leafMat);
    col.position.set(sx, height * 0.29, 0);
    g.add(col);
  }

  // Lush blooming rose clusters & fairy-light bulbs draped across the arch
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    const bx = Math.cos(a) * (span * 0.5);
    const by = height * 0.55 + Math.sin(a) * (span * 0.5);
    const blossom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (i % 2) * 0.06, 0),
      i % 2 === 0 ? pinkMat : magentaMat
    );
    blossom.position.set(bx, by, (i % 2 === 0 ? 1 : -1) * 0.14);
    g.add(blossom);

    if (i % 2 === 1) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 5, 5), warmLampMat);
      bulb.position.set(bx * 0.9, by - 0.12, 0.16);
      g.add(bulb);
    }
  }
  return g;
}

/**
 * Builds the Batch 11 interactive 3D Royal Garden World Map scene.
 */
export function buildRoyalGardenWorldMap(textures: RoyalGardenTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'WorldMap_RoyalGarden';

  const { cliffTex, grassTex, sandTex, woodTex, palaceTex, cloudTex } = textures;

  // 1. Golden-Hour Sunset Sky Dome
  const skyMat = createRoyalSunsetSkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 36, 24), skyMat);
  group.add(skyDome);

  // 2. Shimmering Turquoise Royal Lake & Outer Water Plane
  const waterMat = createRoyalLakeWaterShader();
  const waterGeo = new THREE.PlaneGeometry(165, 145, 76, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Continuous Sculpted Royal Garden Terrain Mesh
  const terrainW = 56;
  const terrainD = 44;
  const segX = 112;
  const segZ = 88;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const splatWeights = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { y, isPlaza } = sampleRoyalGardenHeight(x, z);
    posAttr.setY(i, y);

    const wSand = isPlaza ? 0.82 : clamp01(1.0 - smoothstep(0.12, 1.2, y));
    const wRock = clamp01(smoothstep(3.4, 5.4, y));
    const wGrass = clamp01(1.0 - wSand * 0.8 - wRock * 0.82);
    const sum = wSand + wRock + wGrass + 0.001;

    splatWeights[i * 4 + 0] = wSand / sum;
    splatWeights[i * 4 + 1] = wGrass / sum;
    splatWeights[i * 4 + 2] = wRock / sum;
    splatWeights[i * 4 + 3] = 0;

    // Warm sunlit cream marble plazas, lush emerald garden lawns, sunlit sandstone cliffs
    if (isPlaza) {
      colors[i * 3 + 0] = 0.96;
      colors[i * 3 + 1] = 0.90;
      colors[i * 3 + 2] = 0.80;
    } else if (y > 3.8) {
      colors[i * 3 + 0] = 0.62;
      colors[i * 3 + 1] = 0.66;
      colors[i * 3 + 2] = 0.56;
    } else {
      colors[i * 3 + 0] = 0.34;
      colors[i * 3 + 1] = 0.68;
      colors[i * 3 + 2] = 0.36;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatWeights, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(grassTex, sandTex, cliffTex, 0.2);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 4. Shared Materials & Animated Shaders
  const softGlowTex = createSoftGlowSpriteTexture();
  const waterfallMat = createWaterfallShader();
  const portalRingMat = createPortalRingShader();

  const marbleMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(palaceTex, 2, 2),
    color: 0xfff5e6,
    roughness: 0.42,
    metalness: 0.08,
  });
  const palaceWallMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(palaceTex, 3, 2),
    color: 0xfff0d8,
    roughness: 0.44,
    metalness: 0.1,
  });
  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: 0x26242c,
    roughness: 0.38,
    metalness: 0.82,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf7cf6a,
    emissive: 0x9c6816,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.84,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(woodTex, 2, 2),
    color: 0x6e4328,
    roughness: 0.7,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff4cf,
    emissive: 0xffbc52,
    emissiveIntensity: 1.7,
    roughness: 0.16,
  });
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: 0x38d8f0,
    emissive: 0x1692b8,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.18,
  });
  const fountainJetMat = new THREE.MeshStandardMaterial({
    color: 0xe6fbff,
    emissive: 0x72e6ff,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
  });
  const rosePinkMat = new THREE.MeshStandardMaterial({
    color: 0xff72b6,
    emissive: 0x7a1c4c,
    emissiveIntensity: 0.32,
    roughness: 0.62,
  });
  const roseMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xdc2e82,
    emissive: 0x68103c,
    emissiveIntensity: 0.32,
    roughness: 0.62,
  });
  const roseCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xc82448,
    emissive: 0x5c0c20,
    emissiveIntensity: 0.28,
    roughness: 0.65,
  });
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x266e3a,
    roughness: 0.78,
  });
  const cypressMat = new THREE.MeshStandardMaterial({
    color: 0x1d5432,
    roughness: 0.8,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(cliffTex, 2, 2),
    color: 0x766c74,
    roughness: 0.84,
  });

  // Helper: garden lamp post
  const addGardenLamp = (x: number, z: number, height = 1.15) => {
    const hy = sampleRoyalGardenHeight(x, z).y;
    if (hy < 0.2) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height, 6), goldMat);
    pole.position.set(x, hy + height * 0.5, z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    bulb.position.set(x, hy + height + 0.06, z);
    group.add(bulb);
  };

  // Helper: tall cypress or blooming garden tree
  const addGardenTree = (x: number, z: number, style: 'cypress' | 'blossom' | 'palm', scale = 1.0) => {
    const hy = sampleRoyalGardenHeight(x, z).y;
    if (hy < 0.25) return;
    if (style === 'palm') {
      addLushPalmTree(group, x, hy - 0.05, z, scale * 0.95, x * 0.7 + z * 0.5);
      return;
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, 0.8 * scale, 5), woodMat);
    trunk.position.set(x, hy + 0.36 * scale, z);
    group.add(trunk);
    if (style === 'cypress') {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42 * scale, 2.15 * scale, 7), cypressMat);
      spire.position.set(x, hy + 1.55 * scale, z);
      spire.castShadow = true;
      group.add(spire);
    } else {
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.72 * scale, 0),
        (Math.round(x + z) & 1) === 0 ? rosePinkMat : roseMagentaMat
      );
      crown.position.set(x, hy + 1.12 * scale, z);
      crown.castShadow = true;
      group.add(crown);
    }
  };

  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMist = (x: number, y: number, z: number, scale = 2.4, colorHex = 0xdcf8ff) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.62, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.5 + z * 0.4 });
  };

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- 1. ROYAL GARDEN ENTRANCE (Bottom Center Wrought-Iron Gates & Marble Pillars) ---
  const entGroup = new THREE.Group();
  const entY = sampleRoyalGardenHeight(-0.8, 13.0).y;
  entGroup.position.set(-0.8, entY - 0.04, 13.0);

  // Paved marble arrival forecourt
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 4.6), marbleMat);
  forecourt.position.set(0, 0.1, 1.4);
  forecourt.receiveShadow = true;
  entGroup.add(forecourt);

  // Central floral medallion in front of gates
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.24, 14), roseMagentaMat);
  medallion.position.set(0, 0.28, 2.35);
  entGroup.add(medallion);

  // 4 Grand Marble Gate Pillars with golden dome finials & purple royal banners
  for (const [px, isOuter] of [[-2.4, false], [2.4, false], [-4.2, true], [4.2, true]] as Array<[number, boolean]>) {
    const ph = isOuter ? 2.65 : 2.35;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.92, ph, 0.92), marbleMat);
    pillar.position.set(px, ph * 0.5, 0);
    pillar.castShadow = true;
    entGroup.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), marbleMat);
    cap.position.set(px, ph + 0.12, 0);
    entGroup.add(cap);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), goldMat);
    finial.position.set(px, ph + 0.42, 0);
    entGroup.add(finial);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), warmLampMat);
    lamp.position.set(px, ph + 0.72, 0);
    entGroup.add(lamp);

    if (!isOuter) {
      const ban = createRoyalGardenBanner(0.46, 1.38, goldMat);
      ban.position.set(px > 0 ? px + 0.9 : px - 0.9, 1.35, 0.15);
      entGroup.add(ban);
    }
  }

  // Ornate Wrought-Iron & Gold Double Gates
  for (const side of [-1, 1]) {
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.95, 0.08), wroughtIronMat);
    gateLeaf.position.set(side * 1.0, 1.05, 0);
    entGroup.add(gateLeaf);
    const goldScroll = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 14), goldMat);
    goldScroll.position.set(side * 1.0, 1.12, 0.06);
    entGroup.add(goldScroll);
  }
  const gateCrest = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.09, 6, 18, Math.PI), goldMat);
  gateCrest.position.set(0, 1.92, 0);
  entGroup.add(gateCrest);

  // Flanking marble garden balustrade walls & rich flower clusters
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 0.4), marbleMat);
    wall.position.set(side * 3.3, 0.68, 0);
    entGroup.add(wall);
    addBushCluster(entGroup, side * 4.9, 0.35, 0.9, 1.15, 0xff66b0, 0x7a1648);
    addBushCluster(entGroup, side * 3.5, 0.35, 1.9, 0.95, 0xe83a88, 0x681038);
  }
  group.add(entGroup);

  // --- 2. GRAND ROYAL PALACE (Upper Center Domed Golden-Lit Palace) ---
  const palaceGroup = new THREE.Group();
  const palaceY = sampleRoyalGardenHeight(3.2, -11.2).y;
  palaceGroup.position.set(3.2, palaceY - 0.08, -11.2);

  // Central Palatial Main Block + Elevated Upper Rotunda Story
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(10.4, 3.2, 4.4), palaceWallMat);
  mainBody.position.set(0, 1.6, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  palaceGroup.add(mainBody);

  const upperStory = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.95, 3.3), palaceWallMat);
  upperStory.position.set(0, 4.1, -0.2);
  upperStory.castShadow = true;
  palaceGroup.add(upperStory);

  // Sweeping Golden Domes (Grand central dome + flanking domes + wing cupolas)
  const domeSpecs: Array<[number, number, number, number]> = [
    [0.0, 5.1, -0.2, 1.65],
    [-2.4, 4.95, 0.1, 0.92],
    [2.4, 4.95, 0.1, 0.92],
    [-6.6, 3.1, 0.6, 0.85],
    [6.6, 3.1, 0.6, 0.85],
  ];
  for (const [dx, dy, dz, dr] of domeSpecs) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.94, dr * 1.0, dr * 0.55, 14), marbleMat);
    drum.position.set(dx, dy, dz);
    palaceGroup.add(drum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(dr, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      goldMat
    );
    dome.position.set(dx, dy + dr * 0.25, dz);
    dome.castShadow = true;
    palaceGroup.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(dr * 0.14, dr * 0.65, 6), goldMat);
    spire.position.set(dx, dy + dr * 1.25, dz);
    palaceGroup.add(spire);
  }

  // Flanking Grand Palace Wings with colonnade windows
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.2), palaceWallMat);
    wing.position.set(side * 6.8, 1.3, 0.65);
    wing.castShadow = true;
    palaceGroup.add(wing);

    addWarmGlowBox(palaceGroup, 3.1, 0.95, 0.16, side * 6.8, 1.45, 2.28, 0xffd888, 1.55);

    const ban = createRoyalGardenBanner(0.45, 1.5, goldMat);
    ban.position.set(side * 3.1, 1.75, 2.28);
    palaceGroup.add(ban);
  }

  // Grand Illuminated Palace Portal & Arched Windows
  addWarmGlowBox(palaceGroup, 2.1, 2.05, 0.2, 0, 1.1, 2.24, 0xffd47a, 1.85);
  for (let wx = -4.2; wx <= 4.2; wx += 1.2) {
    if (Math.abs(wx) < 1.0) continue;
    addWarmGlowBox(palaceGroup, 0.52, 0.92, 0.16, wx, 2.05, 2.24, 0xffe29c, 1.55);
  }
  for (let wx = -2.0; wx <= 2.0; wx += 1.0) {
    addWarmGlowBox(palaceGroup, 0.42, 0.78, 0.16, wx, 4.1, 1.48, 0xffe6a8, 1.55);
  }

  // Grand Ceremonial Steps descending from Palace Portal into Palace Courtyard
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.2 + s * 0.35, 0.26, 0.72), marbleMat);
    step.position.set(0, -0.05 - s * 0.24, 2.6 + s * 0.58);
    step.receiveShadow = true;
    palaceGroup.add(step);
  }
  group.add(palaceGroup);

  // --- 3. FLOWER PROMENADE (Lower-to-Mid Center Ceremonial Floral Avenue) ---
  const promGroup = new THREE.Group();
  const promY = sampleRoyalGardenHeight(-0.6, 7.6).y;
  promGroup.position.set(-0.6, promY - 0.02, 7.6);

  const promWalk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 8.6), marbleMat);
  promWalk.position.set(0, 0.08, 0);
  promWalk.rotation.x = 0.075;
  promWalk.receiveShadow = true;
  promGroup.add(promWalk);

  // Rows of blooming rose borders, floral arches & golden lamps along Flower Promenade
  for (let i = 0; i < 3; i++) {
    const pz = -2.4 + i * 2.4;
    const py = (2 - i) * 0.18;
    const arch = createFloralArch(3.1, 2.35, rosePinkMat, roseMagentaMat, hedgeMat, warmLampMat);
    arch.position.set(0, py, pz);
    promGroup.add(arch);

    for (const side of [-2.15, 2.15]) {
      addBushCluster(promGroup, side, py + 0.18, pz, 0.9, i % 2 === 0 ? 0xff70b6 : 0xe4368a, 0x6a1444);
    }
  }
  group.add(promGroup);

  // --- 4. ROYAL FOUNTAIN PLAZA (Center Grand Circular Tiered Fountain) ---
  const fountGroup = new THREE.Group();
  const fountY = sampleRoyalGardenHeight(-1.0, 0.8).y;
  fountGroup.position.set(-1.0, fountY - 0.03, 0.8);

  // Circular marble plaza apron
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.45, 0.24, 32), marbleMat);
  plazaDisc.position.y = 0.1;
  plazaDisc.receiveShadow = true;
  fountGroup.add(plazaDisc);

  // Outer turquoise fountain basin & marble rim
  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.24, 10, 32), marbleMat);
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.y = 0.36;
  fountGroup.add(basinRim);

  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(3.38, 3.38, 0.16, 28), poolWaterMat);
  basinWater.position.y = 0.28;
  fountGroup.add(basinWater);

  // Ornate 3-tier marble centerpiece
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.1, 0.55, 20), marbleMat);
  tier1.position.y = 0.65;
  fountGroup.add(tier1);
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.65, 0.5, 18), marbleMat);
  tier2.position.y = 1.38;
  fountGroup.add(tier2);
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.42, 14), marbleMat);
  tier3.position.y = 2.02;
  fountGroup.add(tier3);

  // Animated cascading water jets
  const fountainJets: THREE.Mesh[] = [];
  const mainJet = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 12), fountainJetMat);
  mainJet.position.y = 2.65;
  fountGroup.add(mainJet);
  fountainJets.push(mainJet);

  const cascadeCurtain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.55, 1.15, 18, 1, true),
    fountainJetMat
  );
  cascadeCurtain.position.y = 0.95;
  fountGroup.add(cascadeCurtain);
  fountainJets.push(cascadeCurtain);

  // Classical marble statues & lamps evenly spaced around the fountain plaza rim
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const sx = Math.cos(a) * 4.35;
    const sz = Math.sin(a) * 4.35;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.42), marbleMat);
    ped.position.set(sx, 0.48, sz);
    fountGroup.add(ped);
    const stat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.72, 8), marbleMat);
    stat.position.set(sx, 1.12, sz);
    fountGroup.add(stat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    lamp.position.set(sx * 1.1, 1.05, sz * 1.1);
    fountGroup.add(lamp);
  }
  addMist(-1.0, fountY + 1.3, 0.8, 3.2, 0xd4f6ff);
  group.add(fountGroup);

  // --- 5. ROSE GARDEN (Lower-Left Circular Symmetrical Parterre & Central Gazebo) ---
  const roseGroup = new THREE.Group();
  const roseY = sampleRoyalGardenHeight(-15.2, 6.2).y;
  roseGroup.position.set(-15.2, roseY - 0.03, 6.2);

  // Outer marble circular border & concentric pathways
  const roseBase = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.85, 0.22, 32), marbleMat);
  roseBase.position.y = 0.08;
  roseBase.receiveShadow = true;
  roseGroup.add(roseBase);

  // Symmetrical rose flower beds in 8 radial parterre wedges
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * 3.65;
    const bz = Math.sin(a) * 3.65;
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 1.35), hedgeMat);
    hedge.position.set(bx, 0.26, bz);
    hedge.rotation.y = -a;
    roseGroup.add(hedge);

    const flowerMat = i % 3 === 0 ? roseCrimsonMat : i % 3 === 1 ? rosePinkMat : roseMagentaMat;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.32, 1.04), flowerMat);
    bed.position.set(bx, 0.36, bz);
    bed.rotation.y = -a;
    roseGroup.add(bed);
  }

  // Central Rose Garden Reflecting Pool & White Domed Gazebo
  const rosePool = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.82, 0.16, 22), poolWaterMat);
  rosePool.position.y = 0.22;
  roseGroup.add(rosePool);

  const gazFloor = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.24, 0.24, 10), marbleMat);
  gazFloor.position.y = 0.34;
  roseGroup.add(gazFloor);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.35, 6), marbleMat);
    col.position.set(Math.cos(a) * 0.94, 1.08, Math.sin(a) * 0.94);
    roseGroup.add(col);
  }
  const gazDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    marbleMat
  );
  gazDome.position.y = 1.72;
  roseGroup.add(gazDome);
  const gazFinial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), goldMat);
  gazFinial.position.y = 2.92;
  roseGroup.add(gazFinial);
  const gazGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), warmLampMat);
  gazGlow.position.y = 1.28;
  roseGroup.add(gazGlow);
  group.add(roseGroup);

  // --- 6. PALACE COURTYARD (Upper-Mid Center Ceremonial Courtyard & Fountain) ---
  const courtGroup = new THREE.Group();
  const courtY = sampleRoyalGardenHeight(3.0, -4.8).y;
  courtGroup.position.set(3.0, courtY - 0.03, -4.8);

  const courtFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.24, 28), marbleMat);
  courtFloor.position.y = 0.08;
  courtFloor.receiveShadow = true;
  courtGroup.add(courtFloor);

  // Upper courtyard sparkling blue fountain
  const cfRim = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.16, 8, 24), marbleMat);
  cfRim.rotation.x = Math.PI / 2;
  cfRim.position.y = 0.3;
  courtGroup.add(cfRim);
  const cfWater = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.14, 20), poolWaterMat);
  cfWater.position.y = 0.24;
  courtGroup.add(cfWater);
  const cfJet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.98, 10), fountainJetMat);
  cfJet.position.y = 0.85;
  courtGroup.add(cfJet);
  fountainJets.push(cfJet);

  // Courtyard flanking banners & landscaped marble corners
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), goldMat);
    post.position.set(side * 4.6, 1.15, 0.6);
    courtGroup.add(post);
    const ban = createRoyalGardenBanner(0.44, 1.28, goldMat);
    ban.position.set(side * 4.6, 1.25, 0.72);
    courtGroup.add(ban);
    addBushCluster(courtGroup, side * 4.8, 0.28, -1.6, 0.95, 0xff70b6, 0x701648);
  }
  group.add(courtGroup);

  // --- 7. FLORAL ARCHWAY (Mid-Left Climbing Rose-Covered Arch Tunnel) ---
  const archPathPoints: Array<[number, number, number]> = [
    [-10.4, 2.2, -0.35],
    [-11.8, 0.2, -0.25],
    [-12.6, -2.0, 0.15],
    [-11.6, -4.2, 0.45],
    [-9.8, -6.0, 0.65],
    [-12.2, -7.6, -0.3],
  ];
  for (const [ax, az, rotY] of archPathPoints) {
    const ay = sampleRoyalGardenHeight(ax, az).y;
    const arch = createFloralArch(2.85, 2.3, rosePinkMat, roseMagentaMat, hedgeMat, warmLampMat);
    arch.position.set(ax, ay - 0.05, az);
    arch.rotation.y = rotY;
    group.add(arch);
  }

  // Far-left cliffside waterfall cascading beside Floral Archway & below Sunset Viewpoint
  const leftCliff = createSculptedCliffCluster(2.8, 4.4, 3.2, cliffMat, true);
  leftCliff.position.set(-18.6, 1.6, -5.8);
  group.add(leftCliff);
  const leftWf = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 3.8), waterfallMat);
  leftWf.position.set(-17.8, 2.8, -4.1);
  leftWf.rotation.y = 0.25;
  group.add(leftWf);
  addMist(-17.8, 1.1, -3.7, 3.0, 0xdcf8ff);

  // --- 8. ROYAL LAKE (Right Side Turquoise Lake, Arched Bridges, Swans & Gondolas) ---
  // Arched stone bridges spanning the Royal Lake
  const bridge1 = createArchedStoneBridge(
    new THREE.Vector3(6.2, 1.45, 1.4),
    new THREE.Vector3(12.8, 1.45, 0.6),
    1.55,
    palaceTex
  );
  group.add(bridge1);

  const bridge2 = createArchedStoneBridge(
    new THREE.Vector3(7.4, 2.15, -3.2),
    new THREE.Vector3(13.6, 1.55, -2.4),
    1.45,
    palaceTex
  );
  group.add(bridge2);

  const bridge3 = createArchedStoneBridge(
    new THREE.Vector3(19.2, 1.45, 1.2),
    new THREE.Vector3(22.4, 1.25, 3.8),
    1.25,
    palaceTex
  );
  group.add(bridge3);

  // Upper-right waterfall cascading into Royal Lake behind Garden Pavilion
  const eastCliff = createSculptedCliffCluster(2.6, 4.2, 5.1, cliffMat, true);
  eastCliff.position.set(21.4, 1.6, -5.8);
  group.add(eastCliff);
  const eastWf = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.8), waterfallMat);
  eastWf.position.set(20.6, 2.2, -3.6);
  eastWf.rotation.y = -0.25;
  group.add(eastWf);
  addMist(20.5, 0.35, -3.1, 3.0, 0xdcf8ff);

  // Lower-right foreground waterfall cascading beneath the lakeside cafe terrace
  const southWf = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.6), waterfallMat);
  southWf.position.set(9.4, 0.4, 14.8);
  group.add(southWf);
  addMist(9.4, -0.3, 15.2, 2.6, 0xdcf8ff);

  // Animated gliding swans & wooden gondolas on the Royal Lake
  const lakeSwans: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const swanPaths: Array<[number, number, number, number, number]> = [
    [13.4, 6.2, 1.6, 1.2, 0.24],
    [16.8, 5.4, 1.4, 1.0, -0.2],
    [10.2, 4.8, 1.2, 0.9, 0.18],
  ];
  swanPaths.forEach(([cx, cz, rx, rz, spd], idx) => {
    const sw = createRoyalSwan();
    group.add(sw);
    lakeSwans.push({ mesh: sw, cx, cz, rx, rz, speed: spd, phase: idx * 2.1 });
  });

  const lakeGondolas: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const gondolaPaths: Array<[number, number, number, number, number]> = [
    [11.4, 4.6, 1.9, 1.4, 0.16],
    [15.4, 7.6, 1.6, 1.1, -0.14],
  ];
  gondolaPaths.forEach(([cx, cz, rx, rz, spd], idx) => {
    const gond = createRoyalGondola(woodMat, goldMat, warmLampMat);
    group.add(gond);
    lakeGondolas.push({ mesh: gond, cx, cz, rx, rz, speed: spd, phase: idx * 3.1 });
  });

  // --- 9. GARDEN PAVILION (Mid-Right Domed Waterfront Pavilion on Island) ---
  const pavGroup = new THREE.Group();
  const pavY = sampleRoyalGardenHeight(16.2, -0.4).y;
  pavGroup.position.set(16.2, pavY - 0.04, -0.4);

  const pavTerrace = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.9, 0.34, 20), marbleMat);
  pavTerrace.position.y = 0.16;
  pavTerrace.receiveShadow = true;
  pavGroup.add(pavTerrace);

  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.92, 0.32, 12), marbleMat);
  pavBase.position.y = 0.45;
  pavGroup.add(pavBase);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 1.85, 8), marbleMat);
    col.position.set(Math.cos(a) * 1.48, 1.52, Math.sin(a) * 1.48);
    col.castShadow = true;
    pavGroup.add(col);
  }

  const pavRing = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.14, 8, 20), marbleMat);
  pavRing.rotation.x = Math.PI / 2;
  pavRing.position.y = 2.46;
  pavGroup.add(pavRing);

  const pavDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.58, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    goldMat
  );
  pavDome.position.y = 2.48;
  pavDome.castShadow = true;
  pavGroup.add(pavDome);

  const pavFinial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 6), goldMat);
  pavFinial.position.y = 4.25;
  pavGroup.add(pavFinial);

  // Warm interior chandelier glow
  const pavGlow = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), warmLampMat);
  pavGlow.position.y = 1.85;
  pavGroup.add(pavGlow);

  // Blooming pink flowers rimming the pavilion island
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBushCluster(pavGroup, Math.cos(a) * 2.45, 0.25, Math.sin(a) * 2.45, 0.72, 0xff72b6, 0x7a1c4c);
  }
  group.add(pavGroup);

  // --- 10. SUNSET VIEWPOINT (Upper-Left Elevated Cliffside Rotunda) ---
  const sunGroup = new THREE.Group();
  const sunY = sampleRoyalGardenHeight(-14.8, -10.8).y;
  sunGroup.position.set(-14.8, sunY - 0.05, -10.8);

  const sunDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.55, 0.36, 24), marbleMat);
  sunDeck.position.y = 0.18;
  sunDeck.receiveShadow = true;
  sunGroup.add(sunDeck);

  // Classical circular colonnade rotunda (matching uploaded upper-left rotunda!)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 2.05, 8), marbleMat);
    col.position.set(Math.cos(a) * 1.95, 1.38, Math.sin(a) * 1.95);
    col.castShadow = true;
    sunGroup.add(col);
  }
  const rotundaTop = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.15, 0.34, 20), marbleMat);
  rotundaTop.position.y = 2.52;
  sunGroup.add(rotundaTop);

  const rotundaGoldRim = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.08, 8, 24), goldMat);
  rotundaGoldRim.rotation.x = Math.PI / 2;
  rotundaGoldRim.position.y = 2.7;
  sunGroup.add(rotundaGoldRim);

  const sunLantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), warmLampMat);
  sunLantern.position.y = 1.65;
  sunGroup.add(sunLantern);

  // Flanking scenic terrace lookout tower to the right of the rotunda
  const lookoutTower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.8, 2.3, 10), palaceWallMat);
  lookoutTower.position.set(4.1, 1.15, -0.4);
  sunGroup.add(lookoutTower);
  const lookoutDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    goldMat
  );
  lookoutDome.position.set(4.1, 2.3, -0.4);
  sunGroup.add(lookoutDome);
  group.add(sunGroup);

  // ==================== GARDENS, TREES, LAMPS & DISTANT MOUNTAINS ====================

  const treeSpecs: Array<[number, number, 'cypress' | 'blossom' | 'palm', number]> = [
    [-6.2, 11.4, 'blossom', 1.15],
    [4.4, 11.2, 'blossom', 1.1],
    [-4.6, 6.2, 'palm', 1.05],
    [3.8, 6.4, 'palm', 1.05],
    [-6.8, 1.4, 'blossom', 1.1],
    [-18.8, 1.2, 'blossom', 1.2],
    [-19.2, 9.2, 'palm', 1.0],
    [-8.6, 9.4, 'blossom', 1.05],
    [-5.4, -5.8, 'cypress', 1.25],
    [-2.4, -7.8, 'cypress', 1.2],
    [9.4, -7.4, 'cypress', 1.25],
    [12.2, -9.2, 'cypress', 1.2],
    [-8.4, -12.6, 'cypress', 1.3],
    [14.8, -12.2, 'cypress', 1.25],
    [18.2, -1.8, 'palm', 0.95],
    [14.6, 1.6, 'palm', 0.9],
    [8.2, 10.2, 'palm', 1.0],
    [6.4, 9.4, 'blossom', 1.0],
  ];
  for (const [tx, tz, st, sc] of treeSpecs) {
    addGardenTree(tx, tz, st, sc);
  }

  const lampCoords: Array<[number, number]> = [
    [-2.4, 9.6],
    [1.2, 9.6],
    [-4.8, 3.6],
    [3.6, 3.4],
    [-9.2, 4.4],
    [-11.4, 8.6],
    [-6.4, -2.6],
    [6.4, -2.8],
    [0.2, -7.2],
    [6.0, -7.2],
    [18.4, 0.8],
    [-11.8, -9.2],
  ];
  for (const [lx, lz] of lampCoords) {
    addGardenLamp(lx, lz, 1.15);
  }

  // Distant Sunset Mountain Silhouettes along the northern & eastern horizon
  const mtnMat = new THREE.MeshStandardMaterial({
    color: 0x564676,
    roughness: 0.92,
    flatShading: true,
  });
  const mountainSpecs: Array<[number, number, number, number]> = [
    [-28, -28, 10.5, 14.0],
    [-14, -32, 12.0, 15.5],
    [6, -34, 11.5, 13.5],
    [24, -30, 11.0, 14.5],
    [34, -20, 9.5, 12.0],
  ];
  for (const [mx, mz, mr, mh] of mountainSpecs) {
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), mtnMat);
    mtn.position.set(mx, mh * 0.4 - 1.5, mz);
    group.add(mtn);
  }

  // Warm rose-gold sunset cloud sprites drifting gently along the horizon
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  for (let i = 0; i < 8; i++) {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: i % 2 === 0 ? 0xffcaa4 : 0xf4b2cc,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    const cx = -24 + i * 7.2;
    const cy = 6.2 + (i % 3) * 1.4;
    const cz = -18.5 - (i % 2) * 5.0;
    spr.position.set(cx, cy, cz);
    spr.scale.set(12.5, 4.6, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.45 + (i % 3) * 0.2 });
  }

  // Drifting pink rose petals & warm golden fireflies floating gently across the garden
  const moteCount = 110;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const mBaseX = new Float32Array(moteCount);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  const cGold = new THREE.Color(0xffe08a);
  const cPetal = new THREE.Color(0xff8ec8);
  for (let i = 0; i < moteCount; i++) {
    const mx = (Math.sin(i * 19.3) * 0.5 + Math.cos(i * 7.1) * 0.5) * 23;
    const mz = (Math.cos(i * 13.7) * 0.5 + Math.sin(i * 5.3) * 0.5) * 16;
    const my = 2.2 + ((i * 31) % 100) * 0.085;
    motePositions[i * 3 + 0] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    mBaseX[i] = mx;
    mBaseY[i] = my;
    mPhase[i] = i * 0.71;
    const col = i % 2 === 0 ? cPetal : cGold;
    moteColors[i * 3 + 0] = col.r;
    moteColors[i * 3 + 1] = col.g;
    moteColors[i * 3 + 2] = col.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
  const moteMat = new THREE.PointsMaterial({
    map: softGlowTex,
    vertexColors: true,
    size: 0.44,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ==================== INTERACTIVE HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of ROYAL_GARDEN_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.6, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.6, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xff96d2,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.4, 4.4, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  const defaultCameraPosition = new THREE.Vector3(0.0, 21.8, 34.8);
  const defaultCameraTarget = new THREE.Vector3(0.2, 2.0, -0.6);
  const portraitCameraPosition = new THREE.Vector3(0.0, 29.8, 44.5);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'royal_garden',
    config: ROYAL_GARDEN_CONFIG,
    group,
    lighting: {
      fogColor: 0x483058,
      fogDensity: 0.0018,
      envIntensity: 0.52,
      hemiSkyColor: 0xffd8bc,
      hemiGroundColor: 0x4a3852,
      hemiIntensity: 1.18,
      keyColor: 0xffd296,
      keyIntensity: 1.72,
      keyPosition: [28, 28, -22],
      rimColor: 0xff96c8,
      rimIntensity: 0.82,
      rimPosition: [-22, 18, 22],
      bloomStrength: 0.2,
      bloomThreshold: 1.08,
      exposure: 1.0,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 58,
    panBounds: { x: 22, z: 16, minY: 0, maxY: 10 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = ROYAL_GARDEN_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 0.9, sub.position[2]);
      const position = new THREE.Vector3(
        sub.position[0] + sub.cameraOffset[0],
        sub.position[1] + sub.cameraOffset[1],
        sub.position[2] + sub.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of ROYAL_GARDEN_SUBLOCATIONS) {
        projVec.set(
          sub.position[0] + sub.markerOffset[0],
          sub.position[1] + sub.markerOffset[1],
          sub.position[2] + sub.markerOffset[2]
        );
        projVec.project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        const x = (projVec.x * 0.5 + 0.5) * width;
        const y = (-projVec.y * 0.5 + 0.5) * height;
        const scale = THREE.MathUtils.clamp(1.16 - projVec.z * 0.22, 0.84, 1.14);
        out.push({ id: sub.id, index: sub.index, name: sub.name, x, y, visible, scale });
      }
      return out;
    },

    update(_dt: number, elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      waterMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;

      // 1. Sparkling animated fountain water jets
      fountainJets.forEach((jet, idx) => {
        const pulse = 0.92 + Math.sin(elapsed * 4.2 + idx * 1.4) * 0.12;
        jet.scale.set(1.0 + Math.sin(elapsed * 3.1 + idx) * 0.05, pulse, 1.0 + Math.cos(elapsed * 3.1 + idx) * 0.05);
      });

      // 2. Gliding white swans on Royal Lake
      for (const sw of lakeSwans) {
        const a = elapsed * sw.speed + sw.phase;
        const nx = sw.cx + Math.cos(a) * sw.rx;
        const nz = sw.cz + Math.sin(a) * sw.rz;
        sw.mesh.position.set(nx, 0.03 + Math.sin(elapsed * 2.4 + sw.phase) * 0.025, nz);
        sw.mesh.rotation.y = Math.atan2(-Math.sin(a) * sw.rx * sw.speed, Math.cos(a) * sw.rz * sw.speed);
      }

      // 3. Gently cruising wooden gondolas on Royal Lake
      for (const gd of lakeGondolas) {
        const a = elapsed * gd.speed + gd.phase;
        const nx = gd.cx + Math.cos(a) * gd.rx;
        const nz = gd.cz + Math.sin(a) * gd.rz;
        gd.mesh.position.set(nx, 0.03 + Math.sin(elapsed * 1.8 + gd.phase) * 0.035, nz);
        gd.mesh.rotation.y = Math.atan2(-Math.sin(a) * gd.rx * gd.speed, Math.cos(a) * gd.rz * gd.speed);
        gd.mesh.rotation.z = Math.sin(elapsed * 1.3 + gd.phase) * 0.035;
      }

      // 4. Drifting sunset clouds, waterfall/fountain mist, and rose petals/fireflies
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.045 * c.speed + c.baseX) * 2.8;
      }
      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.2 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.62 * pulse, 1);
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setX(i, mBaseX[i] + Math.sin(elapsed * 0.55 + mPhase[i]) * 0.55);
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.05 + mPhase[i]) * 0.45);
      }
      attr.needsUpdate = true;

      // 5. Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = ROYAL_GARDEN_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.35, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.78 : 0.45;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.8 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.52 : 0.3;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
