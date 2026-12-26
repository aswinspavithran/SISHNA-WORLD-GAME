import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
  createAngularCragGeometry,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  MYSTERY_FOREST_CONFIG,
  MYSTERY_FOREST_SUBLOCATIONS,
} from './mysteryForestData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface MysteryForestTextures {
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
  const s1 = Math.sin(x * 0.44 + 0.9) * Math.cos(z * 0.41 - 1.2);
  const s2 = Math.sin(x * 0.86 - z * 0.72 + 1.7) * 0.5;
  const s3 = Math.cos(x * 1.54 + z * 1.38 - 0.6) * 0.25;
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
 * Creates a crisp illuminated wooden/golden sign plaque ("MYSTERY FOREST") for the Forest Entrance archway.
 */
function createForestEntranceSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#3e2412');
  grad.addColorStop(0.5, '#5a361a');
  grad.addColorStop(1, '#341e0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#f6cc74';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffbe55';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff0c4';
  ctx.font = 'bold 46px serif';
  ctx.fillText('MYSTERY FOREST', 256, 66, 456);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a bioluminescent spotted mushroom cap texture.
 */
function createMushroomCapTexture(baseHex: string, rimHex: string, spotHex: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.7, baseHex);
  grad.addColorStop(1, rimHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const sx = ((i * 67 + 19) % 236) + 10;
    const sy = ((i * 53 + 23) % 195) + 18;
    const r = 4 + (i % 5) * 2.6;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, spotHex);
    g.addColorStop(0.65, spotHex);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Evaluates water basin depression depth across Mystery Forest:
 * - Upper-left Hidden Waterfall pool
 * - Western stream curving past Wooden Cottage Village
 * - Mid-right Crystal Lake basin (with two raised crystal islands)
 * - Central-right waterfall gorge flowing under Enchanted Bridge
 * - Lower-right Secret Cave stream
 */
function sampleWaterBasin(x: number, z: number): { inWater: number; isGorge: boolean; waterLevel: number } {
  // 1. Hidden Waterfall turquoise plunge pool (upper-left)
  const dWfPool = Math.hypot((x + 11.4) / 4.2, (z + 8.6) / 3.0);
  const wfPool = 1.0 - smoothstep(0.55, 1.05, dWfPool);

  // 2. Western stream from Hidden Waterfall past Wooden Cottage Village & Glowing Flower Garden
  const streamX = -10.8 + Math.sin((z + 7.5) * 0.28) * 2.2 - smoothstep(-6.0, 2.5, z) * 1.6;
  const dWestStream = Math.abs(x - streamX);
  const westStreamMask =
    (1.0 - smoothstep(0.85, 1.95, dWestStream)) *
    smoothstep(-9.5, -7.2, z) *
    (1.0 - smoothstep(1.8, 4.4, z));

  // 3. Crystal Lake basin (mid-right)
  const dLake = Math.hypot((x - 12.2) / 7.8, (z + 1.8) / 5.2);
  let lake = 1.0 - smoothstep(0.65, 1.04, dLake);

  // Exclude the two crystal islands inside Crystal Lake
  const dIsleNorth = Math.hypot((x - 9.2) / 2.2, (z + 4.4) / 1.7);
  const dIsleEast = Math.hypot((x - 14.6) / 2.1, (z + 0.6) / 1.65);
  const islandKeep = Math.max(
    1.0 - smoothstep(0.55, 1.05, dIsleNorth),
    1.0 - smoothstep(0.55, 1.05, dIsleEast)
  );
  lake = Math.max(0, lake - islandKeep * 1.15);

  // 4. River channel connecting Crystal Lake under Enchanted Bridge into the misty gorge
  const riverZ = 0.8 + Math.sin((x - 4.0) * 0.35) * 1.2 + smoothstep(8.0, 2.0, x) * 1.4;
  const dBridgeRiver = Math.abs(z - riverZ);
  const bridgeRiver =
    (1.0 - smoothstep(1.15, 2.35, dBridgeRiver)) *
    smoothstep(1.5, 4.2, x) *
    (1.0 - smoothstep(8.2, 10.8, x));

  // 5. Lower misty waterfall chasm below Enchanted Bridge (center-right -> south-right)
  const dGorge = Math.hypot((x - 5.2) / 4.2, (z - 5.6) / 3.8);
  const gorge = 1.0 - smoothstep(0.48, 1.02, dGorge);

  // 6. Secret Cave foreground stream curving south-east from gorge
  const caveStreamZ = 10.2 + Math.sin((x - 7.0) * 0.4) * 1.1 + smoothstep(6.0, 14.0, x) * 1.8;
  const dCaveStream = Math.abs(z - caveStreamZ);
  const caveStream =
    (1.0 - smoothstep(0.85, 1.9, dCaveStream)) *
    smoothstep(4.2, 6.8, x) *
    (1.0 - smoothstep(14.5, 17.5, x));

  const inWater = clamp01(Math.max(wfPool, westStreamMask, lake, bridgeRiver, gorge, caveStream));
  const isGorge = gorge > 0.35 || caveStream > 0.35;
  const waterLevel = isGorge ? -0.65 : 0.62;
  return { inWater, isGorge, waterLevel };
}

/**
 * Continuous Mystery Forest elevation heightfield matching the Batch 4 reference image.
 */
function sampleForestHeight(x: number, z: number): {
  y: number;
  inWater: number;
  isGorge: boolean;
  isPath: boolean;
  isGarden: boolean;
  isMushroomZone: boolean;
} {
  const n = hashNoise(x * 0.38, z * 0.38);
  const detail = hashNoise(x * 1.15, z * 1.15) * 0.32;

  // Base rolling woodland elevation
  let y = 1.55 + n * 0.42 + detail * 0.16;

  // 1. Ancient Tree Sanctuary elevated central-north mound
  const dTree = Math.hypot((x + 0.8) / 7.8, (z + 5.8) / 5.8);
  if (dTree < 1.0) {
    y += Math.pow(1.0 - dTree, 1.25) * 2.15;
  }

  // 2. Hidden Waterfall towering mossy cliffs (north-west behind the pool)
  const dWfCliffL = Math.hypot((x + 15.8) / 6.2, (z + 13.8) / 4.8);
  const dWfCliffR = Math.hypot((x + 9.2) / 5.4, (z + 14.6) / 4.6);
  if (dWfCliffL < 1.0) y += Math.pow(1.0 - dWfCliffL, 1.35) * 7.6 + Math.abs(detail) * 1.1;
  if (dWfCliffR < 1.0) y += Math.pow(1.0 - dWfCliffR, 1.4) * 6.8 + Math.abs(detail) * 1.0;

  // 3. Wooden Cottage Village gentle hillside terrace (mid-left)
  const dVillage = Math.hypot((x + 15.2) / 6.4, (z + 2.6) / 4.6);
  if (dVillage < 1.0) {
    const b = smoothstep(1.0, 0.25, dVillage);
    y = THREE.MathUtils.lerp(y, 2.18 + n * 0.16, b * 0.88);
  }

  // 4. Forest Viewpoint towering rocky promontory (top-right)
  const dViewpoint = Math.hypot((x - 14.4) / 6.6, (z + 11.2) / 5.4);
  if (dViewpoint < 1.0) {
    y += Math.pow(1.0 - dViewpoint, 1.22) * 4.45 + Math.abs(detail) * 0.65;
  }
  // Flatten the Viewpoint summit pad slightly for the wooden lookout deck
  const dVpPad = Math.hypot((x - 14.4) / 3.4, (z + 10.8) / 2.8);
  if (dVpPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 5.15, smoothstep(1.0, 0.3, dVpPad) * 0.85);
  }

  // 5. Secret Cave craggy mossy cliff hill (bottom-right)
  const dCaveHill = Math.hypot((x - 15.2) / 6.0, (z - 9.4) / 4.8);
  if (dCaveHill < 1.0) {
    y += Math.pow(1.0 - dCaveHill, 1.3) * 3.15 + Math.abs(detail) * 0.6;
  }

  // 6. Glowing Flower Garden gentle terrace (center-left)
  const dGarden = Math.hypot((x + 4.4) / 4.8, (z - 0.2) / 3.6);
  if (dGarden < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.82 + n * 0.08, smoothstep(1.0, 0.25, dGarden) * 0.88);
  }

  // 7. Mushroom Valley cozy sunken glade (bottom-center)
  const dMush = Math.hypot((x + 2.2) / 6.2, (z - 9.6) / 4.4);
  if (dMush < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.24 + n * 0.1, smoothstep(1.0, 0.25, dMush) * 0.86);
  }

  // 8. Forest Entrance welcoming clearing (bottom-left)
  const dEntrance = Math.hypot((x + 14.2) / 5.4, (z - 10.8) / 4.6);
  if (dEntrance < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.32 + n * 0.06, smoothstep(1.0, 0.25, dEntrance) * 0.9);
  }

  // 9. Outer woodland mountain rim framing the north & far west/east edges
  const northRim = smoothstep(-13.5, -22.5, z);
  if (northRim > 0) {
    y += northRim * (4.2 + Math.abs(Math.sin(x * 0.26)) * 3.6);
  }
  const sideRim = smoothstep(20.5, 28.0, Math.abs(x));
  if (sideRim > 0) {
    y += sideRim * (2.6 + Math.abs(Math.cos(z * 0.32)) * 2.2);
  }

  // 10. Carve water basins, Crystal Lake, streams & waterfall gorge
  const water = sampleWaterBasin(x, z);
  if (water.inWater > 0.01) {
    const bedY = water.isGorge ? -2.05 : -0.45;
    y = THREE.MathUtils.lerp(y, bedY, smoothstep(0.05, 0.78, water.inWater));
  }

  // Raise Crystal Lake's two magical islands cleanly above water
  const dIsleNorth = Math.hypot((x - 9.2) / 2.2, (z + 4.4) / 1.7);
  if (dIsleNorth < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.2, 1.55, smoothstep(1.0, 0.2, dIsleNorth)));
  }
  const dIsleEast = Math.hypot((x - 14.6) / 2.1, (z + 0.6) / 1.65);
  if (dIsleEast < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.2, 1.38, smoothstep(1.0, 0.2, dIsleEast)));
  }

  // Cobblestone & lantern-lit forest pathways
  const pathEntranceToMush =
    Math.abs(z - (10.6 - (x + 14.2) * 0.09 + Math.sin(x * 0.35) * 0.7)) < 1.15 && x > -15.5 && x < -1.5;
  const pathEntranceSouth = Math.abs(x + 14.2) < 1.35 && z > 8.2 && z < 16.5;
  const pathGardenToMush =
    Math.abs(x + 3.4 - Math.sin(z * 0.32) * 1.1) < 1.0 && z > -2.5 && z < 9.5;
  const pathGardenToBridge =
    Math.abs(z - (0.8 + (x + 4.4) * 0.1)) < 1.0 && x > -5.0 && x < 7.2;
  const pathTreeLoop = Math.abs(Math.hypot(x + 0.8, z + 5.8) - 5.2) < 0.85;

  const isPath =
    water.inWater < 0.15 &&
    (pathEntranceToMush || pathEntranceSouth || pathGardenToMush || pathGardenToBridge || pathTreeLoop);

  return {
    y,
    inWater: water.inWater,
    isGorge: water.isGorge,
    isPath,
    isGarden: dGarden < 0.92,
    isMushroomZone: dMush < 0.92,
  };
}

/**
 * Enchanted Twilight-to-Golden-Dawn Forest Sky Dome Shader matching the Mystery Forest reference.
 */
function createMysteryForestSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x0d1536) },
      uMidSky: { value: new THREE.Color(0x2d3f72) },
      uHorizon: { value: new THREE.Color(0x6b6096) },
      uDawnGlow: { value: new THREE.Color(0xffbd7a) },
      uSunDir: { value: new THREE.Vector3(0.62, 0.16, -0.76).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uDawnGlow;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.26, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.78, h));

        // Warm magical dawn/sunset glow behind Forest Viewpoint (top-right horizon)
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += uDawnGlow * pow(sunDot, 5.5) * 0.58;
        col += vec3(1.0, 0.92, 0.76) * pow(sunDot, 52.0) * 0.75;

        // Subtle twinkling twilight stars in upper sky
        vec2 starUv = floor(d.xz / max(d.y + 0.25, 0.1) * 140.0);
        float star = step(0.9965, hash(starUv)) * smoothstep(0.24, 0.62, h);
        col += vec3(0.86, 0.92, 1.0) * star * 0.65;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Luminous Turquoise Crystal Lake & Forest River Water Shader with animated caustics,
 * glowing cyan-emerald depth, and warm lantern shimmer.
 */
function createForestWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x4ef6ff) },
      uMid: { value: new THREE.Color(0x16b8cc) },
      uDeep: { value: new THREE.Color(0x0b5882) },
      uGlow: { value: new THREE.Color(0x9efeff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.65 + uTime * 1.8) * 0.024 + cos(wp.z * 0.72 - uTime * 1.5) * 0.02;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uGlow;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 2.2 + t * 1.6) * cos(p.y * 2.0 - t * 1.3) * 0.5 + 0.5;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = wave(p * 0.75 + vec2(uTime * 0.15, -uTime * 0.12), uTime);
        float w2 = wave(p * 1.35 + vec2(-uTime * 0.22, uTime * 0.18), -uTime * 1.15);
        float caustic = pow(max(0.0, 1.0 - abs(w1 - w2) * 3.2), 3.0);

        float lakeCenter = 1.0 - smoothstep(1.5, 9.5, length(p - vec2(12.2, -1.8)));
        vec3 col = mix(uDeep, uMid, clamp(0.45 + w1 * 0.35 + lakeCenter * 0.25, 0.0, 1.0));
        col = mix(col, uShallow, clamp(caustic * 0.75 + lakeCenter * 0.28, 0.0, 1.0));
        col += uGlow * caustic * 0.45;

        // Subtle warm golden lantern reflection sparkles
        float glint = smoothstep(0.84, 0.98, w1 * w2);
        col += vec3(1.0, 0.88, 0.58) * glint * 0.48;

        gl_FragColor = vec4(col, 0.90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Helper to create a faceted glowing crystal cluster (used in Crystal Lake, Secret Cave & Glowing Flower Garden).
 */
function createCrystalCluster(
  colorHex: number,
  emissiveHex: number,
  scale = 1.0,
  count = 5,
  emissiveIntensity = 1.85
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
    roughness: 0.18,
    metalness: 0.12,
    flatShading: true,
  });

  for (let i = 0; i < count; i++) {
    const h = (0.75 + ((i * 37) % 5) * 0.34) * scale;
    const r = (0.14 + ((i * 19) % 4) * 0.05) * scale;
    const geo = new THREE.CylinderGeometry(0.02 * scale, r, h, 5, 1);
    geo.translate(0, h * 0.5, 0);
    const shard = new THREE.Mesh(geo, mat);
    const a = (i / count) * Math.PI * 2 + scale;
    const spread = i === 0 ? 0 : (0.18 + (i % 3) * 0.11) * scale;
    shard.position.set(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    if (i > 0) {
      shard.rotation.set(Math.sin(a) * 0.32, a, -Math.cos(a) * 0.32);
    }
    g.add(shard);
  }
  return g;
}

/**
 * Helper to build a charming rustic wooden forest cottage with peaked shingle roof,
 * timber porch, chimney, and warm glowing windows (Wooden Cottage Village).
 */
function createWoodenCottage(
  woodMat: THREE.Material,
  roofMat: THREE.Material,
  darkWoodMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Raised stone/timber foundation deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 2.0), darkWoodMat);
  deck.position.y = 0.22;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Main cabin body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 1.55), woodMat);
  body.position.set(0, 1.05, -0.08);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Peaked pitched roof
  const roofGeo = new THREE.ConeGeometry(1.62, 1.12, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 2.18, -0.06);
  roof.scale.set(1.12, 1.0, 0.96);
  roof.castShadow = true;
  g.add(roof);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.28), darkWoodMat);
  chimney.position.set(0.55, 2.32, -0.35);
  g.add(chimney);

  // Warm glowing doorway & windows
  addWarmGlowBox(g, 0.42, 0.68, 0.08, 0, 0.84, 0.72, 0xffd27a, 1.85);
  addWarmGlowBox(g, 0.36, 0.34, 0.08, -0.58, 1.12, 0.72, 0xffe096, 1.75);
  addWarmGlowBox(g, 0.36, 0.34, 0.08, 0.58, 1.12, 0.72, 0xffe096, 1.75);
  addWarmGlowBox(g, 0.08, 0.36, 0.44, 0.97, 1.12, -0.08, 0xffd888, 1.6);
  addWarmGlowBox(g, 0.08, 0.36, 0.44, -0.97, 1.12, -0.08, 0xffd888, 1.6);

  // Porch posts & hanging lantern
  for (const px of [-0.92, 0.92]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 6), darkWoodMat);
    post.position.set(px, 1.02, 0.86);
    g.add(post);
  }
  addWarmGlowBox(g, 0.16, 0.22, 0.16, 0.86, 1.38, 0.86, 0xffc966, 2.2);

  return g;
}

/**
 * Helper to create a curved wooden footbridge with warm glowing lanterns.
 */
function createWoodenForestBridge(
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  archHeight: number,
  width: number,
  woodMat: THREE.Material,
  darkWoodMat: THREE.Material,
  lanternMat: THREE.Material,
  lanternEvery = 3
): THREE.Group {
  const g = new THREE.Group();
  const mid = pA.clone().lerp(pB, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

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

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, segLen), woodMat);
    deck.position.copy(segMid);
    deck.lookAt(pt1);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    const halfW = width * 0.48;
    for (const side of [-halfW, halfW]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, segLen), darkWoodMat);
      rail.position.copy(segMid).addScaledVector(right, side);
      rail.position.y += 0.24;
      rail.lookAt(pt1.clone().addScaledVector(right, side).add(new THREE.Vector3(0, 0.24, 0)));
      g.add(rail);
    }

    if (i > 1 && i < steps - 2 && i % 4 === 0) {
      const pierH = Math.max(0.8, segMid.y + 1.4);
      for (const side of [-halfW * 0.8, halfW * 0.8]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, pierH, 6), darkWoodMat);
        pier.position.copy(segMid).addScaledVector(right, side);
        pier.position.y = segMid.y - pierH * 0.5;
        g.add(pier);
      }
    }

    if (i % lanternEvery === 1) {
      for (const side of [-halfW, halfW]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.56, 6), darkWoodMat);
        post.position.copy(segMid).addScaledVector(right, side);
        post.position.y += 0.44;
        g.add(post);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lanternMat);
        orb.position.copy(segMid).addScaledVector(right, side);
        orb.position.y += 0.72;
        g.add(orb);
      }
    }
  }

  return g;
}

/**
 * Helper to create a giant bioluminescent mushroom (Mushroom Valley).
 */
function createGiantMushroom(
  capTex: THREE.Texture,
  emissiveHex: number,
  stemHeight: number,
  capRadius: number,
  leanX = 0,
  leanZ = 0
): THREE.Group {
  const g = new THREE.Group();

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xe8dcf8,
    emissive: emissiveHex,
    emissiveIntensity: 0.22,
    roughness: 0.62,
  });

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(capRadius * 0.18, capRadius * 0.3, stemHeight, 10),
    stemMat
  );
  stem.position.y = stemHeight * 0.5;
  stem.rotation.set(leanX, 0, leanZ);
  stem.castShadow = true;
  g.add(stem);

  const capGeo = new THREE.SphereGeometry(capRadius, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
  capGeo.scale(1.0, 0.62, 1.0);
  const capMat = new THREE.MeshStandardMaterial({
    map: capTex,
    emissive: emissiveHex,
    emissiveIntensity: 1.05,
    roughness: 0.32,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.set(Math.sin(leanZ) * stemHeight * -0.45, stemHeight * 0.96, Math.sin(leanX) * stemHeight * 0.45);
  cap.rotation.set(leanX * 0.7, 0, leanZ * 0.7);
  cap.castShadow = true;
  g.add(cap);

  // Glowing gill underside
  const gillMat = new THREE.MeshStandardMaterial({
    color: 0xfff0ff,
    emissive: emissiveHex,
    emissiveIntensity: 1.35,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const gill = new THREE.Mesh(new THREE.CircleGeometry(capRadius * 0.94, 14), gillMat);
  gill.rotation.x = Math.PI / 2;
  gill.position.copy(cap.position);
  gill.position.y -= 0.04;
  g.add(gill);

  return g;
}

/**
 * Builds the complete interactive 3D Mystery Forest World Map (Batch 4)
 * faithfully preserving the geographical layout, atmosphere, and all 10 sublocations
 * of the uploaded Mystery Forest map reference.
 */
export function buildMysteryForestWorldMap(textures: MysteryForestTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'MysteryForestWorldMap';

  const defaultCameraPosition = new THREE.Vector3(0.4, 24.5, 31.8);
  const defaultCameraTarget = new THREE.Vector3(0.0, 1.8, 0.4);
  const portraitCameraPosition = new THREE.Vector3(0.4, 34.5, 42.5);

  // Shared materials
  const woodTileTex = configureTileTex(textures.woodTex, 2, 2);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0xb68152,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0x6b4528,
    roughness: 0.85,
  });
  const roofShingleMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0x5c3c28,
    roughness: 0.82,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 2, 2),
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });
  const lanternOrbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffba48,
    emissiveIntensity: 2.35,
    roughness: 0.16,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.volcanicCliffTex, 3, 3),
    color: 0x5a3e28,
    roughness: 0.9,
  });

  const softGlowTex = createSoftGlowSpriteTexture();
  const waterfallMat = createWaterfallShader();
  const forestWaterMat = createForestWaterShader();
  const portalRingMat = createPortalRingShader();

  // ==================== 1. TWILIGHT SKY DOME & DISTANT MOUNTAIN RING ====================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), createMysteryForestSkyShader());
  group.add(skyDome);

  // Distant atmospheric mountain silhouettes ringing the north & far east horizon
  const distMtnMat = new THREE.MeshStandardMaterial({
    color: 0x242e52,
    roughness: 0.95,
    flatShading: true,
  });
  const distantPeaks: Array<[number, number, number, number, number]> = [
    [-38, -32, 12, 16, 1.1],
    [-22, -36, 13, 19, 2.3],
    [-6, -38, 14, 17, 3.7],
    [10, -35, 13, 21, 4.9],
    [25, -34, 14, 24, 6.2],
    [40, -28, 12, 18, 7.5],
    [-42, -16, 11, 13, 8.1],
    [42, -12, 11, 14, 9.4],
  ];
  for (const [mx, mz, mr, mh, seed] of distantPeaks) {
    const peakGeo = createAngularCragGeometry(mr, mh, seed, false);
    const peak = new THREE.Mesh(peakGeo, distMtnMat);
    peak.position.set(mx, mh * 0.36 - 1.5, mz);
    group.add(peak);
  }

  // ==================== 2. CONTINUOUS SCULPTED FOREST TERRAIN ====================
  const terrainW = 62;
  const terrainD = 46;
  const segX = 116;
  const segZ = 88;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);

  const cForestGrass = new THREE.Color(0x2d7438);
  const cMossBright = new THREE.Color(0x429148);
  const cDeepShade = new THREE.Color(0x1b4c2c);
  const cPath = new THREE.Color(0xcab088);
  const cRock = new THREE.Color(0x646268);
  const cRiverBed = new THREE.Color(0x134e62);
  const cGardenTint = new THREE.Color(0x407a68);
  const cMushTint = new THREE.Color(0x3a4868);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const sample = sampleForestHeight(x, z);
    tPos.setY(i, sample.y);

    const n = hashNoise(x * 0.65, z * 0.65);
    if (sample.inWater > 0.38) {
      tmpCol.copy(cRiverBed);
    } else if (sample.isPath) {
      tmpCol.copy(cPath).lerp(cMossBright, 0.14);
    } else if (sample.y > 4.2) {
      tmpCol.copy(cRock).lerp(cMossBright, clamp01(0.45 + n * 0.4));
    } else if (sample.isGarden) {
      tmpCol.copy(cGardenTint).lerp(cMossBright, 0.45 + n * 0.25);
    } else if (sample.isMushroomZone) {
      tmpCol.copy(cMushTint).lerp(cForestGrass, 0.55 + n * 0.25);
    } else {
      tmpCol.copy(cForestGrass).lerp(n > 0 ? cMossBright : cDeepShade, Math.abs(n) * 0.65);
    }

    tColors[i * 3] = tmpCol.r;
    tColors[i * 3 + 1] = tmpCol.g;
    tColors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(
    textures.grassTex,
    textures.sandTex,
    textures.cliffTex,
    0.20
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // ==================== 3. CRYSTAL LAKE, FOREST RIVER & GORGE WATER PLANES ====================
  // Upper water plane (Hidden Waterfall pool, Western Stream, Crystal Lake, upper Enchanted Bridge river)
  const upperWaterPlane = new THREE.Mesh(new THREE.PlaneGeometry(54, 34, 48, 32), forestWaterMat);
  upperWaterPlane.rotation.x = -Math.PI / 2;
  upperWaterPlane.position.set(1.0, 0.62, -2.8);
  group.add(upperWaterPlane);

  // Lower gorge & Secret Cave stream water plane
  const lowerWaterPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 18, 24, 18), forestWaterMat);
  lowerWaterPlane.rotation.x = -Math.PI / 2;
  lowerWaterPlane.position.set(9.8, -0.62, 8.8);
  group.add(lowerWaterPlane);

  // Animated mist sprites list
  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMistPuff = (x: number, y: number, z: number, scale: number, tint = 0xc8f4ff, opacity = 0.36) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.cloudTex,
        color: tint,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.62, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.7 + z * 0.5 });
  };

  // ==================== 4. LANDMARK 1: FOREST ENTRANCE (Bottom-Left) ====================
  {
    const ex = -14.2;
    const ez = 10.6;
    const ey = sampleForestHeight(ex, ez).y;
    const entrance = new THREE.Group();
    entrance.position.set(ex, ey, ez);

    // Cobblestone entrance pathway slabs
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: configureTileTex(textures.cliffTex, 2, 3),
      color: 0xd8c8ae,
      roughness: 0.85,
    });
    const pathSlab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 7.2), cobbleMat);
    pathSlab.position.set(0, 0.04, 1.4);
    pathSlab.receiveShadow = true;
    entrance.add(pathSlab);

    // Grand gnarled living-tree archway pillars
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 3.6, 8), barkMat);
      pillar.position.set(side * 1.95, 1.7, 0);
      pillar.rotation.z = side * 0.14;
      pillar.castShadow = true;
      entrance.add(pillar);

      // Stone lantern pedestal flanking the entrance
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.05, 6), cobbleMat);
      ped.position.set(side * 2.55, 0.52, 1.15);
      entrance.add(ped);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lanternOrbMat);
      lantern.position.set(side * 2.55, 1.24, 1.15);
      entrance.add(lantern);

      // Foreground path lanterns
      const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.78, 6), cobbleMat);
      ped2.position.set(side * 1.7, 0.39, 3.4);
      entrance.add(ped2);
      const lantern2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternOrbMat);
      lantern2.position.set(side * 1.7, 0.92, 3.4);
      entrance.add(lantern2);
    }

    // Arch crown beam
    const archGeo = new THREE.TorusGeometry(2.05, 0.42, 8, 18, Math.PI);
    const archMesh = new THREE.Mesh(archGeo, barkMat);
    archMesh.position.set(0, 2.75, 0);
    archMesh.castShadow = true;
    entrance.add(archMesh);

    // Lush mossy foliage draping over the arch
    const archLeafMat = new THREE.MeshStandardMaterial({ color: 0x348c3e, roughness: 0.74 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58 + (i % 2) * 0.16, 1), archLeafMat);
      puff.position.set(Math.cos(a) * 2.18, 2.95 + Math.sin(a) * 2.08, (i % 3 - 1) * 0.25);
      puff.castShadow = true;
      entrance.add(puff);
    }

    // Illuminated "MYSTERY FOREST" plaque under the arch
    const signTex = createForestEntranceSignTexture();
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffbe55,
      emissiveMap: signTex,
      emissiveIntensity: 0.55,
      roughness: 0.42,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.68, 0.14), signMat);
    signBoard.position.set(0, 3.32, 0.22);
    entrance.add(signBoard);

    group.add(entrance);
  }

  // ==================== 5. LANDMARK 2: ANCIENT TREE SANCTUARY (Upper-Center) ====================
  const hangingLanterns: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3; phase: number }> = [];
  {
    const tx = -0.8;
    const tz = -5.8;
    const ty = sampleForestHeight(tx, tz).y;
    const treeGroup = new THREE.Group();
    treeGroup.position.set(tx, ty - 0.15, tz);

    // Massive gnarled trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.75, 5.4, 12), barkMat);
    trunk.position.y = 2.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    // Flaring ancient buttress roots gripping the central mound
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 3.8, 7), barkMat);
      root.position.set(Math.cos(a) * 2.35, 0.72, Math.sin(a) * 2.35);
      root.rotation.set(Math.sin(a) * 0.72, -a, -Math.cos(a) * 0.72);
      root.castShadow = true;
      treeGroup.add(root);
    }

    // Sprawling upper boughs
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.66, 4.4, 7), barkMat);
      bough.position.set(Math.cos(a) * 2.1, 4.95, Math.sin(a) * 2.1);
      bough.rotation.set(Math.sin(a) * 0.68, -a, -Math.cos(a) * 0.68);
      bough.castShadow = true;
      treeGroup.add(bough);
    }

    // Colossal multi-layered emerald & sunlit-gold canopy
    const canopyClusters: Array<[number, number, number, number, number]> = [
      [0, 6.9, 0, 3.4, 0x3b8c36],
      [-2.8, 6.2, 1.2, 2.5, 0x2d7b32],
      [2.9, 6.1, 1.0, 2.6, 0x358434],
      [-2.4, 6.3, -2.0, 2.4, 0x266c2e],
      [2.5, 6.4, -1.9, 2.5, 0x317c32],
      [0.2, 7.6, -1.2, 2.3, 0x4b9e3e],
      [-4.2, 5.5, -0.4, 1.9, 0x2d7430],
      [4.3, 5.4, -0.2, 2.0, 0x398836],
      [0.0, 5.8, 2.8, 2.2, 0x489c3c],
    ];
    for (const [cx, cy, cz, cr, col] of canopyClusters) {
      const cGeo = new THREE.IcosahedronGeometry(cr, 2);
      const cPos = cGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < cPos.count; i++) {
        const vx = cPos.getX(i);
        const vy = cPos.getY(i);
        const vz = cPos.getZ(i);
        const bump = 0.85 + 0.24 * Math.sin(vx * 1.4 + vz * 1.3) * Math.cos(vy * 1.6);
        cPos.setXYZ(i, vx * bump * 1.15, vy * bump * 0.66, vz * bump * 1.15);
      }
      cGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(
        cGeo,
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: 0x102a0c,
          emissiveIntensity: 0.22,
          roughness: 0.72,
        })
      );
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      treeGroup.add(mesh);
    }

    // Elevated circular wooden sanctuary walkway encircling the trunk
    const deckRing = new THREE.Mesh(new THREE.RingGeometry(2.4, 4.4, 24), woodMat);
    deckRing.rotation.x = -Math.PI / 2;
    deckRing.position.y = 2.05;
    deckRing.receiveShadow = true;
    treeGroup.add(deckRing);

    const deckRim = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.35, 0.24, 24, 1, true), darkWoodMat);
    deckRim.position.y = 1.94;
    treeGroup.add(deckRim);

    // Support stilts & wooden railing posts + hanging golden lanterns
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = Math.cos(a) * 4.25;
      const rz = Math.sin(a) * 4.25;

      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), darkWoodMat);
      stilt.position.set(rx, 0.85, rz);
      treeGroup.add(stilt);

      const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 6), darkWoodMat);
      railPost.position.set(rx, 2.38, rz);
      treeGroup.add(railPost);

      if (i % 2 === 0) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternOrbMat);
        lan.position.set(rx, 2.78, rz);
        treeGroup.add(lan);
      }
    }

    // Hanging magical golden lanterns suspended beneath the ancient canopy
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.35;
      const r = 2.6 + (i % 3) * 1.15;
      const ly = 3.6 + (i % 4) * 0.45;
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lanternOrbMat);
      lan.position.set(Math.cos(a) * r, ly, Math.sin(a) * r);
      treeGroup.add(lan);
      hangingLanterns.push({ mesh: lan, basePos: lan.position.clone(), phase: i * 0.9 });
    }

    // Twin wooden/stone staircases descending SE and SW from the sanctuary deck
    for (const stairAng of [0.68, 2.42]) {
      for (let s = 0; s < 8; s++) {
        const frac = s / 7;
        const dist = 4.2 + frac * 2.2;
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, 0.38), woodMat);
        step.position.set(Math.cos(stairAng) * dist, 1.95 - frac * 1.85, Math.sin(stairAng) * dist);
        step.rotation.y = -stairAng + Math.PI / 2;
        treeGroup.add(step);
      }
    }

    group.add(treeGroup);
  }

  // ==================== 6. LANDMARK 3: GLOWING FLOWER GARDEN (Center-Left) ====================
  const pulsingGlowMeshes: Array<{ mat: THREE.MeshStandardMaterial; base: number; phase: number }> = [];
  {
    const gx = -4.4;
    const gz = 0.2;
    const gy = sampleForestHeight(gx, gz).y;
    const garden = new THREE.Group();
    garden.position.set(gx, gy, gz);

    // Central illuminated crystal-domed gazebo
    const gazeboBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.4, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xbecad8, roughness: 0.65 })
    );
    gazeboBase.position.y = 0.11;
    garden.add(gazeboBase);

    const gazeboMat = new THREE.MeshStandardMaterial({
      color: 0x7ef5ff,
      emissive: 0x2cd8ff,
      emissiveIntensity: 0.72,
      roughness: 0.25,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.55, 6), gazeboMat);
      col.position.set(Math.cos(a) * 1.05, 0.95, Math.sin(a) * 1.05);
      garden.add(col);
    }
    const domeGeo = new THREE.SphereGeometry(1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const dome = new THREE.Mesh(
      domeGeo,
      new THREE.MeshStandardMaterial({
        color: 0x8ef8ff,
        emissive: 0x3ce8ff,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
      })
    );
    dome.position.y = 1.7;
    garden.add(dome);

    // Warm golden inner shrine lantern
    const coreLantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lanternOrbMat);
    coreLantern.position.y = 0.85;
    garden.add(coreLantern);

    // Bioluminescent glowing flower clusters in magenta, violet, cyan & gold
    const flowerPalette = [0xff64e2, 0x9b6eff, 0x48f5ff, 0xffd86b, 0xff7eb6];
    for (let i = 0; i < 34; i++) {
      const a = i * 2.399;
      const r = 1.55 + Math.sqrt(i / 34) * 2.65;
      const fx = Math.cos(a) * r;
      const fz = Math.sin(a) * r * 0.84;
      const colHex = flowerPalette[i % flowerPalette.length];
      const fMat = new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: colHex,
        emissiveIntensity: 1.55,
        roughness: 0.28,
      });
      if (i < 5) pulsingGlowMeshes.push({ mat: fMat, base: 1.55, phase: i * 1.1 });

      const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.07, 0), fMat);
      blossom.position.set(fx, 0.26 + (i % 3) * 0.08, fz);
      garden.add(blossom);
    }

    // Luminous violet blossom trees framing the garden's western edge
    for (const [bx, bz, sc] of [
      [-2.8, -1.6, 1.15],
      [2.6, -1.4, 0.95],
      [-2.4, 1.5, 0.85],
    ]) {
      const bTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.4 * sc, 6), barkMat);
      bTrunk.position.set(bx, 0.7 * sc, bz);
      garden.add(bTrunk);
      const bCrown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.95 * sc, 1),
        new THREE.MeshStandardMaterial({
          color: 0xc478ff,
          emissive: 0x7b38e6,
          emissiveIntensity: 0.82,
          roughness: 0.45,
        })
      );
      bCrown.position.set(bx, 1.65 * sc, bz);
      garden.add(bCrown);
    }

    group.add(garden);
  }

  // ==================== 7. LANDMARK 4: HIDDEN WATERFALL (Top-Left) ====================
  {
    // Towering mossy cliff clusters behind the waterfall pool
    const cliffL = createSculptedCliffCluster(3.6, 7.6, 4.1, rockMat, true);
    cliffL.position.set(-14.6, 0.4, -12.8);
    group.add(cliffL);

    const cliffR = createSculptedCliffCluster(3.2, 6.8, 7.3, rockMat, true);
    cliffR.position.set(-9.4, 0.4, -13.2);
    group.add(cliffR);

    // Twin/triple cascading frothy waterfalls plunging into the turquoise pool
    const wfConfigs: Array<[number, number, number, number, number, number]> = [
      [-12.6, 3.55, -11.4, 1.9, 5.8, 0.18],
      [-10.6, 3.35, -11.6, 1.55, 5.4, -0.15],
      [-15.6, 2.55, -10.8, 1.1, 3.8, 0.35],
    ];
    for (const [wx, wy, wz, ww, wh, rotY] of wfConfigs) {
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), waterfallMat);
      wf.position.set(wx, wy, wz);
      wf.rotation.y = rotY;
      group.add(wf);
    }

    // Soft rising mist at the base of the waterfalls
    addMistPuff(-12.2, 1.25, -10.5, 4.6, 0xd8f8ff, 0.46);
    addMistPuff(-10.2, 1.15, -10.6, 3.8, 0xcaf4ff, 0.40);
    addMistPuff(-15.2, 1.05, -10.0, 3.2, 0xd4f6ff, 0.34);

    // Elevated cliffside wooden lookout gazebo beside the left waterfall
    const gzX = -14.8;
    const gzZ = -10.2;
    const gzY = Math.max(3.6, sampleForestHeight(gzX, gzZ).y);
    const lookout = new THREE.Group();
    lookout.position.set(gzX, gzY, gzZ);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.1, 0.18, 8), woodMat);
    lookout.add(deck);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 6), darkWoodMat);
      post.position.set(Math.cos(a) * 0.92, 0.65, Math.sin(a) * 0.92);
      lookout.add(post);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.9, 8), roofShingleMat);
    roof.position.y = 1.58;
    lookout.add(roof);
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lanternOrbMat);
    lan.position.y = 0.88;
    lookout.add(lan);
    group.add(lookout);
  }

  // ==================== 8. LANDMARK 5: WOODEN COTTAGE VILLAGE (Mid-Left) ====================
  {
    const cottages: Array<[number, number, number, number]> = [
      [-16.4, -3.2, 0.45, 0.98],
      [-13.8, -4.6, 0.25, 0.92],
      [-15.2, -1.2, 0.68, 0.88],
      [-12.6, -2.4, -0.35, 0.84],
      [-17.2, -5.2, 0.18, 0.82],
    ];
    for (const [cx, cz, rotY, sc] of cottages) {
      const cy = sampleForestHeight(cx, cz).y;
      const cot = createWoodenCottage(woodMat, roofShingleMat, darkWoodMat, sc);
      cot.position.set(cx, cy - 0.1, cz);
      cot.rotation.y = rotY;
      group.add(cot);
    }

    // Two curved wooden footbridges crossing the western stream from the village toward the central forest
    const b1A = new THREE.Vector3(-12.0, sampleForestHeight(-12.0, -3.2).y + 0.1, -3.2);
    const b1B = new THREE.Vector3(-8.2, sampleForestHeight(-8.2, -2.8).y + 0.1, -2.8);
    group.add(createWoodenForestBridge(b1A, b1B, 0.85, 0.95, woodMat, darkWoodMat, lanternOrbMat, 4));

    const b2A = new THREE.Vector3(-12.4, sampleForestHeight(-12.4, 0.4).y + 0.1, 0.4);
    const b2B = new THREE.Vector3(-8.6, sampleForestHeight(-8.6, 0.8).y + 0.1, 0.8);
    group.add(createWoodenForestBridge(b2A, b2B, 0.78, 0.9, woodMat, darkWoodMat, lanternOrbMat, 4));
  }

  // ==================== 9. LANDMARK 6: CRYSTAL LAKE (Mid-Right) ====================
  {
    // Northern Crystal Island (luminous violet crystals + lilac trees)
    const nIsleY = sampleForestHeight(9.2, -4.4).y;
    const violetCluster = createCrystalCluster(0xd48cff, 0xa848ff, 1.35, 7, 1.95);
    violetCluster.position.set(9.1, nIsleY, -4.5);
    group.add(violetCluster);

    const lilacCrown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.1, 1),
      new THREE.MeshStandardMaterial({
        color: 0xd088ff,
        emissive: 0x8642ee,
        emissiveIntensity: 0.78,
        roughness: 0.42,
      })
    );
    lilacCrown.position.set(10.2, nIsleY + 1.5, -4.1);
    group.add(lilacCrown);
    const lilacTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.4, 6), barkMat);
    lilacTrunk.position.set(10.2, nIsleY + 0.65, -4.1);
    group.add(lilacTrunk);

    // Central-Right Crystal Island (glowing sapphire-cyan & magenta crystals + wooden dock)
    const eIsleY = sampleForestHeight(14.6, -0.6).y;
    const cyanCluster = createCrystalCluster(0x6ef6ff, 0x1ee2ff, 1.48, 7, 2.05);
    cyanCluster.position.set(14.9, eIsleY, -0.8);
    group.add(cyanCluster);

    const pinkCluster = createCrystalCluster(0xff8ce8, 0xe848d2, 0.95, 5, 1.85);
    pinkCluster.position.set(13.9, eIsleY, -0.2);
    group.add(pinkCluster);

    // Wooden dock jutting out into Crystal Lake
    const dock = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.6), woodMat);
    dock.position.set(12.6, 0.88, -0.4);
    dock.rotation.y = 0.45;
    group.add(dock);
    for (const [px, pz] of [
      [12.0, -1.2],
      [13.2, 0.4],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 6), darkWoodMat);
      post.position.set(px, 0.92, pz);
      group.add(post);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lanternOrbMat);
      lan.position.set(px, 1.44, pz);
      group.add(lan);
    }

    // Curved lakeside walkway bridge on the eastern shore of Crystal Lake
    const shoreA = new THREE.Vector3(11.4, 1.0, -5.2);
    const shoreB = new THREE.Vector3(16.2, 1.15, -4.4);
    group.add(createWoodenForestBridge(shoreA, shoreB, 0.72, 0.85, woodMat, darkWoodMat, lanternOrbMat, 5));
  }

  // ==================== 10. LANDMARK 7: ENCHANTED BRIDGE & GORGE FALLS (Center-Right) ====================
  {
    const brA = new THREE.Vector3(2.8, sampleForestHeight(2.8, 1.9).y + 0.18, 1.9);
    const brB = new THREE.Vector3(10.8, sampleForestHeight(10.8, 2.2).y + 0.18, 2.2);
    const enchantedBridge = createWoodenForestBridge(
      brA,
      brB,
      1.65,
      1.35,
      woodMat,
      darkWoodMat,
      lanternOrbMat,
      2
    );
    group.add(enchantedBridge);

    // Multi-tiered waterfalls cascading down beneath Enchanted Bridge into the misty gorge
    const gorgeFalls: Array<[number, number, number, number, number, number]> = [
      [4.8, 0.35, 3.6, 1.75, 2.75, 0.12],
      [6.9, 0.25, 3.9, 1.6, 2.55, -0.15],
      [8.5, 0.15, 4.2, 1.2, 2.2, -0.32],
    ];
    for (const [wx, wy, wz, ww, wh, rotY] of gorgeFalls) {
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), waterfallMat);
      wf.position.set(wx, wy, wz);
      wf.rotation.y = rotY;
      group.add(wf);
    }

    // Gorge cliff boulders & glowing mist
    const gorgeRockL = createSculptedCliffCluster(1.8, 3.2, 11.4, rockMat, true);
    gorgeRockL.position.set(3.2, -0.6, 4.2);
    group.add(gorgeRockL);
    const gorgeRockR = createSculptedCliffCluster(1.7, 3.0, 14.2, rockMat, true);
    gorgeRockR.position.set(9.4, -0.6, 4.6);
    group.add(gorgeRockR);

    addMistPuff(5.6, -0.15, 5.1, 4.6, 0xc8f0ff, 0.45);
    addMistPuff(7.8, -0.2, 5.4, 3.8, 0xd4f4ff, 0.38);
  }

  // ==================== 11. LANDMARK 8: MUSHROOM VALLEY (Bottom-Center) ====================
  {
    const violetCap = createMushroomCapTexture('#7238d8', '#b876ff', '#f0d6ff');
    const pinkCap = createMushroomCapTexture('#d83898', '#ff82cc', '#ffe2f6');
    const blueCap = createMushroomCapTexture('#2868e8', '#5ce2ff', '#d4f8ff');

    const mushrooms: Array<[number, number, THREE.Texture, number, number, number, number, number]> = [
      [-5.2, 9.2, violetCap, 0x9b56ff, 1.85, 1.48, 0.08, -0.06],
      [-3.4, 7.6, pinkCap, 0xff5cc8, 2.15, 1.38, -0.06, 0.08],
      [-0.4, 8.4, blueCap, 0x48d8ff, 1.55, 1.12, 0.06, 0.05],
      [1.2, 9.6, pinkCap, 0xff62cc, 1.95, 1.34, -0.08, -0.05],
      [-1.8, 10.6, violetCap, 0x8e52ff, 1.45, 1.05, 0.05, -0.08],
      [-6.2, 10.4, blueCap, 0x3ec8ff, 1.15, 0.82, -0.04, 0.06],
      [0.2, 7.2, violetCap, 0xa864ff, 1.35, 0.95, 0.04, 0.04],
      [-4.2, 11.2, pinkCap, 0xff6ad0, 1.1, 0.78, 0.05, -0.04],
      [-2.8, 9.4, blueCap, 0x46e0ff, 1.25, 0.88, -0.05, 0.04],
      [2.2, 11.0, violetCap, 0x9b56ff, 1.2, 0.86, 0.06, 0.06],
    ];
    for (const [mx, mz, tex, em, sh, cr, lx, lz] of mushrooms) {
      const my = sampleForestHeight(mx, mz).y;
      const mush = createGiantMushroom(tex, em, sh, cr, lx, lz);
      mush.position.set(mx, my - 0.08, mz);
      group.add(mush);
    }

    // Cozy miniature mushroom-roofed fairy huts with warm golden windows
    for (const [hx, hz, tex, em] of [
      [-1.4, 8.8, violetCap, 0x884eff] as const,
      [1.4, 11.4, blueCap, 0x3ebeff] as const,
    ]) {
      const hy = sampleForestHeight(hx, hz).y;
      const hut = new THREE.Group();
      hut.position.set(hx, hy - 0.05, hz);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.95, 10), woodMat);
      wall.position.y = 0.48;
      hut.add(wall);
      const roof = new THREE.Mesh(
        new THREE.SphereGeometry(1.02, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ map: tex, emissive: em, emissiveIntensity: 0.75, roughness: 0.35 })
      );
      roof.scale.set(1, 0.65, 1);
      roof.position.y = 0.92;
      hut.add(roof);
      addWarmGlowBox(hut, 0.28, 0.44, 0.14, 0, 0.36, 0.65, 0xffd27a, 2.0);
      group.add(hut);
    }
  }

  // ==================== 12. LANDMARK 9: SECRET CAVE (Bottom-Right) ====================
  {
    const cx = 14.6;
    const cz = 9.4;
    const cy = sampleForestHeight(cx, cz).y;

    // Dramatic mossy rock cliff grotto arch
    const caveMound = createSculptedCliffCluster(3.6, 5.2, 19.7, rockMat, true);
    caveMound.position.set(cx + 0.6, cy - 1.2, cz - 0.6);
    group.add(caveMound);

    // Dark recessed cavern entrance facing south-west toward the camera
    const caveGroup = new THREE.Group();
    caveGroup.position.set(cx - 0.6, cy - 0.25, cz + 0.8);
    caveGroup.rotation.y = -0.35;

    const mouthBg = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 14, 10, 0, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x050a1e, side: THREE.BackSide })
    );
    mouthBg.scale.set(1.05, 1.25, 0.9);
    mouthBg.position.set(0, 1.35, -0.2);
    caveGroup.add(mouthBg);

    // Radiant electric-blue & amethyst crystals glowing intensely inside & around the cave mouth
    const blueInner = createCrystalCluster(0x52c8ff, 0x2298ff, 1.55, 7, 2.45);
    blueInner.position.set(0.15, 0.1, 0.1);
    caveGroup.add(blueInner);

    const purpleLeft = createCrystalCluster(0xd474ff, 0xa838ff, 1.15, 5, 2.25);
    purpleLeft.position.set(-1.35, 0.1, 0.9);
    caveGroup.add(purpleLeft);

    const purpleRight = createCrystalCluster(0xe07eff, 0xb842ff, 1.25, 6, 2.25);
    purpleRight.position.set(1.25, 0.1, 0.85);
    caveGroup.add(purpleRight);

    // Glowing magical aura sprite inside the cave mouth
    const caveGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0x4ca8ff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    caveGlow.position.set(0, 1.45, 0.6);
    caveGlow.scale.set(5.2, 4.4, 1);
    caveGroup.add(caveGlow);
    group.add(caveGroup);

    // Small foreground stream waterfall, tiny footbridge & lantern shrine in front of Secret Cave
    const caveFall = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.0), waterfallMat);
    caveFall.position.set(11.6, -0.1, 11.4);
    caveFall.rotation.y = 0.25;
    group.add(caveFall);
    addMistPuff(11.6, -0.5, 11.8, 2.8, 0xc2ecff, 0.36);

    const cBrA = new THREE.Vector3(10.6, 0.18, 10.6);
    const cBrB = new THREE.Vector3(13.6, 0.25, 11.4);
    group.add(createWoodenForestBridge(cBrA, cBrB, 0.42, 0.72, woodMat, darkWoodMat, lanternOrbMat, 5));
  }

  // ==================== 13. LANDMARK 10: FOREST VIEWPOINT (Top-Right) ====================
  {
    const vx = 14.4;
    const vz = -10.8;
    const vy = sampleForestHeight(vx, vz).y;
    const vpGroup = new THREE.Group();
    vpGroup.position.set(vx, vy, vz);

    // Dramatic cliff support crag under the summit lookout
    const cliffUnder = createSculptedCliffCluster(3.4, 4.8, 27.3, rockMat, true);
    cliffUnder.position.set(0.4, -3.4, 0.2);
    vpGroup.add(cliffUnder);

    // Grand octagonal elevated wooden lookout deck
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 0.26, 12), woodMat);
    deck.position.y = 0.25;
    deck.castShadow = true;
    deck.receiveShadow = true;
    vpGroup.add(deck);

    // Balustrade posts & warm glowing perimeter lanterns
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * 2.95;
      const pz = Math.sin(a) * 2.95;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.72, 6), darkWoodMat);
      post.position.set(px, 0.72, pz);
      vpGroup.add(post);
      if (i % 2 === 0) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), lanternOrbMat);
        lan.position.set(px, 1.15, pz);
        vpGroup.add(lan);
      }
    }

    // Twin peaked timber lookout pavilions on the summit deck
    for (const [px, pz, sc] of [
      [-1.15, -0.55, 1.05],
      [1.25, -0.35, 0.85],
    ]) {
      const pav = new THREE.Group();
      pav.position.set(px, 0.38, pz);
      pav.scale.setScalar(sc);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 6), darkWoodMat);
        p.position.set(Math.cos(a) * 0.85, 0.68, Math.sin(a) * 0.85);
        pav.add(p);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.98, 4), roofShingleMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.72;
      roof.castShadow = true;
      pav.add(roof);
      addWarmGlowBox(pav, 0.45, 0.45, 0.45, 0, 0.82, 0, 0xffd27a, 2.0);
      vpGroup.add(pav);
    }

    // Winding wooden staircase descending from Forest Viewpoint toward Crystal Lake
    for (let s = 0; s < 14; s++) {
      const t = s / 13;
      const sx = -2.2 - t * 2.4 + Math.sin(t * Math.PI) * 0.8;
      const sy = 0.15 - t * 3.55;
      const sz = 1.6 + t * 4.4;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.42), woodMat);
      step.position.set(sx, sy, sz);
      step.rotation.y = 0.55;
      vpGroup.add(step);
    }

    // Delicate hillside waterfall tumbling down the eastern face of Forest Viewpoint
    const vpFall = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.6), waterfallMat);
    vpFall.position.set(2.4, -1.8, 2.2);
    vpFall.rotation.y = -0.3;
    vpGroup.add(vpFall);

    group.add(vpGroup);
  }

  // ==================== 14. DENSE INSTANCED FOREST FOLIAGE & PATH LANTERNS ====================
  const foliage = new TropicalFoliageBatcher();
  const forestGreens = [0x1f5e2e, 0x2a7636, 0x35883c, 0x1a4f28, 0x3e9240, 0x246b3a];

  // Clearings where we keep trees out so landmarks, rivers & lakes read cleanly
  const clearZones: Array<[number, number, number]> = [
    [-14.2, 10.6, 3.8], // Forest Entrance
    [-0.8, -5.8, 5.2], // Ancient Tree Sanctuary
    [-4.4, 0.2, 3.8], // Glowing Flower Garden
    [-11.8, -9.8, 4.2], // Hidden Waterfall
    [-14.6, -2.6, 4.5], // Wooden Cottage Village
    [12.4, -1.6, 6.2], // Crystal Lake
    [6.8, 1.8, 3.6], // Enchanted Bridge
    [-2.2, 9.6, 4.6], // Mushroom Valley
    [13.8, 9.8, 3.8], // Secret Cave
    [14.4, -10.8, 4.2], // Forest Viewpoint
  ];

  let seedIdx = 0;
  for (let gx = -24; gx <= 24; gx += 2.15) {
    for (let gz = -16; gz <= 15; gz += 2.15) {
      seedIdx++;
      const jx = gx + Math.sin(seedIdx * 3.7) * 0.85;
      const jz = gz + Math.cos(seedIdx * 2.9) * 0.85;

      let blocked = false;
      for (const [cx, cz, cr] of clearZones) {
        if (Math.hypot(jx - cx, jz - cz) < cr) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const s = sampleForestHeight(jx, jz);
      if (s.inWater > 0.12 || s.isPath) continue;

      const sc = 0.82 + ((seedIdx * 17) % 7) * 0.14;
      const leafCol = forestGreens[seedIdx % forestGreens.length];
      foliage.addCanopyTree(jx, s.y - 0.12, jz, sc, leafCol);

      if (seedIdx % 3 === 0) {
        foliage.addBush(jx + 0.7, s.y - 0.05, jz + 0.5, sc * 0.72, leafCol);
      }
    }
  }
  foliage.build(group);

  // Instanced warm glowing golden lanterns along forest pathways
  const pathLanternCoords: Array<[number, number]> = [
    [-11.4, 9.8],
    [-8.6, 9.4],
    [-5.8, 9.2],
    [-3.8, 5.2],
    [-3.2, 2.8],
    [-6.6, 0.8],
    [-1.4, 1.2],
    [1.6, 1.6],
    [11.6, 2.6],
    [13.2, 4.8],
    [9.4, 7.6],
    [4.4, -4.2],
    [6.6, -6.2],
    [-7.8, -5.8],
    [-10.4, -4.4],
    [11.2, -7.8],
  ];
  const lPostGeo = new THREE.CylinderGeometry(0.04, 0.055, 0.85, 6);
  const lOrbGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const postInst = new THREE.InstancedMesh(lPostGeo, darkWoodMat, pathLanternCoords.length);
  const orbInst = new THREE.InstancedMesh(lOrbGeo, lanternOrbMat, pathLanternCoords.length);
  const dummy = new THREE.Object3D();
  pathLanternCoords.forEach(([lx, lz], i) => {
    const ly = sampleForestHeight(lx, lz).y;
    dummy.position.set(lx, ly + 0.42, lz);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, ly + 0.92, lz);
    dummy.updateMatrix();
    orbInst.setMatrixAt(i, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  orbInst.instanceMatrix.needsUpdate = true;
  group.add(postInst, orbInst);

  // ==================== 15. ANIMATED FIREFLIES, MAGICAL SPORES & DRIFTING CLOUDS ====================
  const fireflyCount = 220;
  const fPos = new Float32Array(fireflyCount * 3);
  const fColors = new Float32Array(fireflyCount * 3);
  const fBaseY = new Float32Array(fireflyCount);
  const fBaseX = new Float32Array(fireflyCount);
  const fPhase = new Float32Array(fireflyCount);
  const fireflyPalette = [
    new THREE.Color(0xffe07d), // warm golden firefly
    new THREE.Color(0x64f8e8), // turquoise forest wisp
    new THREE.Color(0xdc88ff), // violet mushroom spore
  ];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (Math.random() - 0.5) * 44;
    const fz = (Math.random() - 0.5) * 32;
    const fy = Math.max(1.2, sampleForestHeight(fx, fz).y) + 0.8 + Math.random() * 5.8;
    fBaseX[i] = fx;
    fBaseY[i] = fy;
    fPos[i * 3] = fx;
    fPos[i * 3 + 1] = fy;
    fPos[i * 3 + 2] = fz;
    fPhase[i] = Math.random() * Math.PI * 2;
    const col = fireflyPalette[i % fireflyPalette.length];
    fColors[i * 3] = col.r;
    fColors[i * 3 + 1] = col.g;
    fColors[i * 3 + 2] = col.b;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fireflyGeo.setAttribute('color', new THREE.BufferAttribute(fColors, 3));
  const fireflies = new THREE.Points(
    fireflyGeo,
    new THREE.PointsMaterial({
      size: 0.44,
      map: softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(fireflies);

  // Soft misty horizon clouds
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  const cloudCoords: Array<[number, number, number, number, number]> = [
    [-26, 13.5, -24, 15, 5.2],
    [-6, 15.2, -28, 17, 5.8],
    [16, 14.0, -25, 16, 5.4],
    [32, 12.2, -18, 14, 4.8],
  ];
  cloudCoords.forEach(([cx, cy, cz, sx, sy], idx) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.cloudTex,
        color: idx >= 2 ? 0xffd6b0 : 0xb8c4ec,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    spr.position.set(cx, cy, cz);
    spr.scale.set(sx, sy, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.16 + (idx % 3) * 0.05 });
  });

  // ==================== 16. INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================
  const hitTargets: THREE.Object3D[] = [];
  for (const sub of MYSTERY_FOREST_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.8, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.6, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xffe49c,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.5, 4.5, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'mystery_forest',
    config: MYSTERY_FOREST_CONFIG,
    group,
    lighting: {
      fogColor: 0x1e254a,
      fogDensity: 0.0024,
      envIntensity: 0.38,
      hemiSkyColor: 0x9ab4f5,
      hemiGroundColor: 0x1d382a,
      hemiIntensity: 0.88,
      keyColor: 0xffd29e,
      keyIntensity: 1.54,
      keyPosition: [26, 28, -18],
      rimColor: 0x62d8ff,
      rimIntensity: 0.68,
      rimPosition: [-24, 20, 22],
      bloomStrength: 0.24,
      bloomThreshold: 1.05,
      exposure: 0.96,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 56,
    panBounds: { x: 22, z: 16, minY: 0, maxY: 9 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = MYSTERY_FOREST_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of MYSTERY_FOREST_SUBLOCATIONS) {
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
      waterfallMat.uniforms.uTime.value = elapsed;
      forestWaterMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;

      // Gentle sway of Ancient Tree Sanctuary hanging lanterns
      for (const hl of hangingLanterns) {
        hl.mesh.position.x = hl.basePos.x + Math.sin(elapsed * 1.4 + hl.phase) * 0.08;
        hl.mesh.position.y = hl.basePos.y + Math.cos(elapsed * 1.8 + hl.phase) * 0.06;
      }

      // Subtle bioluminescent flower pulse
      for (const pg of pulsingGlowMeshes) {
        pg.mat.emissiveIntensity = pg.base + Math.sin(elapsed * 2.2 + pg.phase) * 0.35;
      }

      // Waterfall mist breathing
      for (const m of mistSprites) {
        const pulse = 0.92 + Math.sin(elapsed * 2.2 + m.phase) * 0.12;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.62 * pulse, 1);
      }

      // Drifting twilight clouds
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.05 * c.speed + c.baseX) * 3.0;
      }

      // Drifting magical fireflies & glowing spores
      const attr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        attr.setX(i, fBaseX[i] + Math.sin(elapsed * 0.65 + fPhase[i]) * 0.55);
        attr.setY(i, fBaseY[i] + Math.sin(elapsed * 1.15 + fPhase[i] * 1.3) * 0.42);
      }
      attr.needsUpdate = true;

      // Active sublocation selection / hover highlight ring & beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = MYSTERY_FOREST_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.42, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.78 : 0.44;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.8 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.52 : 0.30;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
