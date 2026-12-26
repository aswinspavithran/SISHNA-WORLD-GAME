import * as THREE from 'three';
import {
  createBoatWakeTexture,
  createLagoonPoolShader,
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
  createAngularCragGeometry,
  createArchedStoneBridge,
  createDetailedSailboat,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  PARADISE_ISLAND_CONFIG,
  PARADISE_ISLAND_SUBLOCATIONS,
} from './paradiseIslandData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface ParadiseIslandTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  thatchTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.42 + 1.3) * Math.cos(z * 0.39 - 0.8);
  const s2 = Math.sin((x * 0.78 - z * 0.66) + 2.1) * 0.5;
  const s3 = Math.cos((x * 1.45 + z * 1.35) - 1.4) * 0.25;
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
 * Signed landmass field for Paradise Island matching the uploaded Batch 1 map reference:
 * > 0 = land, <= 0 = water.
 */
function sampleIslandMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.07 * Math.sin(ang * 3.0 + 0.5) +
    0.045 * Math.cos(ang * 5.0 - 0.9) +
    0.025 * Math.sin(ang * 7.0 + 1.7);

  const nx = x / (21.4 * (1 + wobble));
  const nz = (z + 0.8) / (15.2 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // NW Island Viewpoint promontory
  const dNw = Math.hypot((x + 14.5) / 5.4, (z + 8.8) / 4.6);
  mask = Math.max(mask, (1.0 - dNw) * 0.86);

  // SW rocky headland framing Crystal Beach south
  const dSw = Math.hypot((x + 14.2) / 5.1, (z - 7.8) / 4.2);
  mask = Math.max(mask, (1.0 - dSw) * 0.74);

  // Far-East Horse Riding Trail ridge peninsula
  const dEastRidge = Math.hypot((x - 18.2) / 5.6, (z + 5.2) / 4.8);
  mask = Math.max(mask, (1.0 - dEastRidge) * 0.8);

  // SE headland around Beachside Restaurant
  const dSe = Math.hypot((x - 10.2) / 5.5, (z - 5.4) / 4.3);
  mask = Math.max(mask, (1.0 - dSe) * 0.76);

  // Carve West Crystal Beach crescent bay
  const dCrystalBay = Math.hypot((x + 16.5) / 6.9, (z - 1.6) / 5.3);
  if (dCrystalBay < 1.0) {
    mask -= (1.0 - dCrystalBay) * 0.68;
  }

  // Carve East Hidden Lagoon secluded cove
  const dLagoonCove = Math.hypot((x - 16.6) / 4.6, (z - 1.2) / 3.7);
  if (dLagoonCove < 1.0) {
    mask -= (1.0 - dLagoonCove) * 0.62;
  }

  // Carve South Arrival Harbour bay
  const dHarbourBay = Math.hypot((x + 1.2) / 6.8, (z - 14.2) / 4.2);
  if (dHarbourBay < 1.0) {
    mask -= (1.0 - dHarbourBay) * 0.45;
  }

  return mask;
}

/**
 * Exact elevation heightfield matching the Batch 1 Paradise Island reference.
 */
function sampleIslandHeight(x: number, z: number): { y: number; mask: number; isBeach: boolean; isPath: boolean } {
  const mask = sampleIslandMask(x, z);
  const n = hashNoise(x * 0.45, z * 0.45);
  const detail = hashNoise(x * 1.18, z * 1.18) * 0.36;

  if (mask <= -0.04) {
    const depth = THREE.MathUtils.lerp(-0.14, -2.8, smoothstep(-0.04, -0.45, mask));
    return { y: depth, mask, isBeach: false, isPath: false };
  }

  let y = smoothstep(-0.04, 0.24, mask) * 1.55 + n * 0.26 + detail * 0.14;

  // 1. North-Central Mountain Range (Waterfall Valley peaks)
  const dPeakL = Math.hypot((x + 5.8) / 5.8, (z + 12.2) / 4.8);
  const dPeakC = Math.hypot((x + 0.2) / 6.5, (z + 13.4) / 5.2);
  const dPeakR = Math.hypot((x - 6.2) / 6.2, (z + 12.0) / 5.0);
  if (dPeakL < 1.0) y += Math.pow(1.0 - dPeakL, 1.5) * 8.0 + Math.abs(detail) * 1.25;
  if (dPeakC < 1.0) y += Math.pow(1.0 - dPeakC, 1.42) * 9.8 + Math.abs(detail) * 1.5;
  if (dPeakR < 1.0) y += Math.pow(1.0 - dPeakR, 1.55) * 7.0 + Math.abs(detail) * 1.0;

  // Waterfall Valley plunge basin
  const dBasin = Math.hypot((x + 0.6) / 4.3, (z + 7.4) / 2.7);
  if (dBasin < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.15, smoothstep(1.0, 0.25, dBasin));
  }

  // 2. NW Island Viewpoint cliff headland
  const dVp = Math.hypot((x + 14.2) / 4.6, (z + 8.8) / 4.0);
  if (dVp < 1.0) {
    y += smoothstep(1.0, 0.25, dVp) * 4.25;
  }

  // 3. NE Tropical Forest rolling hills
  const dForest = Math.hypot((x - 9.8) / 6.8, (z + 8.8) / 5.2);
  if (dForest < 1.0) {
    y += smoothstep(1.0, 0.15, dForest) * 2.6 + n * 0.35;
  }

  // 4. Far-East Horse Riding Trail ridge
  const dTrailHill = Math.hypot((x - 16.8) / 5.2, (z + 5.4) / 4.2);
  if (dTrailHill < 1.0) {
    y += smoothstep(1.0, 0.2, dTrailHill) * 1.8;
  }

  // 5. SW Rocky Headland
  const dSwHead = Math.hypot((x + 13.8) / 4.2, (z - 7.6) / 3.4);
  if (dSwHead < 1.0) {
    y += smoothstep(1.0, 0.2, dSwHead) * 2.5 + Math.abs(detail) * 0.65;
  }

  // 6. Flatten Central Palm Tree Resort valley gracefully
  const dResort = Math.hypot((x + 1.8) / 7.4, (z + 1.2) / 5.6);
  if (dResort < 1.0) {
    const flatBlend = smoothstep(1.0, 0.35, dResort);
    y = THREE.MathUtils.lerp(y, 1.75 + n * 0.06, flatBlend * 0.9);
  }

  // 7. Gentle sandy slope for Crystal Beach
  const dCrystalSand = Math.hypot((x + 13.2) / 5.8, (z - 1.5) / 5.5);
  const isCrystalZone = dCrystalSand < 1.0 && mask > -0.02 && mask < 0.28;
  if (dCrystalSand < 1.0 && mask > -0.04) {
    const beachFlat = smoothstep(1.0, 0.3, dCrystalSand) * (1.0 - smoothstep(0.18, 0.34, mask));
    y = THREE.MathUtils.lerp(y, Math.max(0.08, mask * 3.3), beachFlat * 0.88);
  }

  // 8. South Arrival Harbour terrace
  const dHarbour = Math.hypot((x + 1.2) / 6.2, (z - 8.6) / 3.6);
  if (dHarbour < 1.0 && mask > 0.0) {
    y = THREE.MathUtils.lerp(y, 0.88, smoothstep(1.0, 0.3, dHarbour) * 0.82);
  }

  // 9. SE Beachside Restaurant terrace
  const dRest = Math.hypot((x - 9.0) / 4.2, (z - 4.8) / 3.2);
  if (dRest < 1.0 && mask > 0.0) {
    y = THREE.MathUtils.lerp(y, 1.42, smoothstep(1.0, 0.25, dRest) * 0.8);
  }

  const isBeach =
    isCrystalZone ||
    (mask > -0.01 && mask < 0.13 && z > -2.5 && x < 12.0) ||
    (Math.hypot(x - 14.5, z - 1.2) < 3.8 && mask < 0.15);

  const isHorseTrail =
    Math.abs((z + 5.6) - Math.sin((x - 14.0) * 0.45) * 1.4) < 1.1 && x > 11.0 && x < 20.6;
  const isResortRoad =
    (Math.abs(x + 1.6 + Math.sin(z * 0.28) * 1.1) < 0.68 && z > -4.8 && z < 8.4) ||
    (Math.abs(z + 0.8 - Math.sin(x * 0.24) * 1.3) < 0.64 && x > -11.5 && x < 9.2);

  return { y, mask, isBeach, isPath: isHorseTrail || isResortRoad };
}

/**
 * Radiant Golden-Hour Tropical Sky Dome Shader for Paradise Island
 */
function createTropicalSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x165ca8) },
      uMidSky: { value: new THREE.Color(0x4ba0dc) },
      uHorizon: { value: new THREE.Color(0xf9d8a6) },
      uSunDir: { value: new THREE.Vector3(0.64, 0.24, -0.72).normalize() },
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
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.26, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.78, h));
        float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
        col += vec3(1.0, 0.84, 0.52) * pow(sunDot, 10.0) * 0.48;
        col += vec3(1.0, 0.96, 0.86) * pow(sunDot, 160.0) * 0.92;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Photorealistic Sunlit Crystal-Turquoise Tropical Ocean Shader tailored to Paradise Island
 * and all surrounding offshore sea stacks with depth transitions, submerged reefs,
 * dual-octave wave normals, lacy breaking shoreline waves, and golden-hour sun sparkle.
 */
function createParadiseOceanShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.60, 0.36, -0.71).normalize() },
      uDeepColor: { value: new THREE.Color(0x063d7c) },
      uMidColor: { value: new THREE.Color(0x0c76b2) },
      uTurquoise: { value: new THREE.Color(0x1ce6e6) },
      uReefColor: { value: new THREE.Color(0x0f5868) },
      uFoamColor: { value: new THREE.Color(0xf6feff) },
      uHorizonColor: { value: new THREE.Color(0x8ec8e8) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.30 + wp.z * 0.18 + uTime * 1.4) * 0.075;
        float w2 = cos(wp.x * 0.48 - wp.z * 0.38 + uTime * 1.95) * 0.045;
        float w3 = sin(wp.x * 0.72 + wp.z * 0.62 - uTime * 2.4) * 0.022;
        wp.y += w1 + w2 + w3;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uTurquoise;
      uniform vec3 uReefColor;
      uniform vec3 uFoamColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      float approxCoastDist(vec2 p) {
        float ang = atan(p.y, p.x);
        float wob = 0.07 * sin(ang * 3.0 + 0.5) + 0.045 * cos(ang * 5.0 - 0.9);
        vec2 q = vec2(p.x / (21.4 * (1.0 + wob)), (p.y + 0.8) / (15.2 * (1.0 + wob)));
        float d = (length(q) - 1.0) * 16.5;

        // Crystal beach bay indent
        float dBay = length((p - vec2(-16.5, 1.6)) / vec2(6.9, 5.3));
        if (dBay < 1.0) d += (1.0 - dBay) * 5.4;

        // Hidden lagoon indent
        float dLag = length((p - vec2(16.6, 1.2)) / vec2(4.6, 3.7));
        if (dLag < 1.0) d += (1.0 - dLag) * 4.5;

        // Offshore sea stacks so lacy surf foam wraps naturally around them
        d = min(d, length(p - vec2(-21.2, 2.6)) - 2.1);
        d = min(d, length(p - vec2(-19.4, -10.8)) - 1.7);
        d = min(d, length(p - vec2(-10.4, 14.8)) - 1.9);
        d = min(d, length(p - vec2(19.8, 3.6)) - 1.75);
        d = min(d, length(p - vec2(20.4, 0.6)) - 1.45);
        d = min(d, length(p - vec2(-19.0, 7.6)) - 1.4);
        return d;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distFromCenter = length(p);
        float coastD = approxCoastDist(p);

        // Dual-octave crisp wave normal calculation
        vec2 uv1 = p * 0.28 + vec2(uTime * 0.085, -uTime * 0.06);
        vec2 uv2 = p * 0.54 + vec2(-uTime * 0.11, uTime * 0.085);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float ripple = n1 * 0.58 + n2 * 0.42;

        float eps = 0.16;
        float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) * 0.65 + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.35;
        float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) * 0.65 + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.35;
        vec3 N = normalize(vec3(-nx * 3.0, 1.0, -nz * 3.0));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Depth-based color transition: deep cobalt -> azure -> crystal turquoise shallows
        float shallow = 1.0 - smoothstep(-0.6, 10.5, coastD);
        float deepMask = smoothstep(26.0, 86.0, distFromCenter);
        vec3 col = mix(uMidColor, uDeepColor, deepMask);
        col = mix(col, uTurquoise, shallow * (0.72 + 0.22 * ripple));

        // Subtle dark underwater coral/reef patches visible in crystal shallows
        float reefPatch = smoothstep(0.56, 0.78, fbm(p * 0.32 + vec2(4.2, -2.7)));
        col = mix(col, uReefColor, reefPatch * shallow * 0.38);

        // Shimmering sunlit underwater caustics in shallow coves & harbour
        float caustic = pow(max(0.0, 1.0 - abs(n1 - n2) * 3.9), 3.0);
        col += vec3(0.48, 0.98, 1.0) * caustic * shallow * 0.40;

        // Delicate lacy animated shoreline surf & rolling wave crests (no thick blobs)
        float waveBand = sin(coastD * 3.8 - uTime * 2.5 + n2 * 4.2) * 0.5 + 0.5;
        float innerFoam = (1.0 - smoothstep(-0.25, 1.05, coastD)) * smoothstep(0.32, 0.78, n2 + 0.18);
        float surfLine1 = smoothstep(0.6, 1.65, coastD) * (1.0 - smoothstep(1.65, 3.1, coastD))
          * pow(waveBand, 3.2) * smoothstep(0.40, 0.78, n1);
        float surfLine2 = smoothstep(2.2, 3.3, coastD) * (1.0 - smoothstep(3.3, 4.8, coastD))
          * pow(sin(coastD * 3.8 - uTime * 2.5 + 2.4 + n1 * 3.5) * 0.5 + 0.5, 4.0) * 0.55;
        float foam = clamp(innerFoam * 0.78 + surfLine1 * 0.52 + surfLine2 * 0.35, 0.0, 0.88);
        col = mix(col, uFoamColor, foam);

        // Fresnel golden-hour sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.8);
        vec3 skyRefl = mix(vec3(0.32, 0.70, 0.96), vec3(1.0, 0.85, 0.60), 0.42);
        col = mix(col, skyRefl, fresnel * 0.38);

        // Crisp golden-hour sun sparkle across wave crests
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 84.0);
        float glint = pow(max(dot(N, H), 0.0), 240.0) * smoothstep(0.42, 0.76, n2);
        col += vec3(1.0, 0.92, 0.72) * (spec * 0.44 + glint * 1.25);

        // Smooth distant atmospheric horizon blend
        float horizonFade = smoothstep(70.0, 140.0, distFromCenter);
        col = mix(col, uHorizonColor, horizonFade * 0.88);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Detailed multi-deck luxury white yacht with tinted bridge glass, teak deck, railings & optional wake
 */
function createLuxuryYacht(scale = 1, withWake = false, wakeTex?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.2, metalness: 0.12 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x164a7a, roughness: 0.28, metalness: 0.24 });
  const teakMat = new THREE.MeshStandardMaterial({ color: 0xa67442, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x102a44, roughness: 0.08, metalness: 0.75 });
  const warmLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffb848,
    emissiveIntensity: 1.6,
  });

  const hullGeo = new THREE.BoxGeometry(1.0, 0.4, 3.0, 2, 1, 6);
  const pos = hullGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const zn = z / 1.5;
    const bowTaper = zn > 0 ? 1.0 - Math.pow(zn, 1.65) * 0.84 : 1.0 - Math.pow(-zn, 2.6) * 0.2;
    const keel = y < 0 ? 0.7 : 1.0;
    pos.setXYZ(i, x * bowTaper * keel, y + (zn > 0.25 ? zn * 0.14 : 0), z);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.2;
  hull.castShadow = true;
  g.add(hull);

  // Navy hull waterline stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 2.35), stripeMat);
  stripe.position.set(0, 0.24, -0.1);
  g.add(stripe);

  // Teak aft deck & bow sunpad
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 1.65), teakMat);
  deck.position.set(0, 0.41, -0.38);
  g.add(deck);

  // Main cabin & wrap-around tinted bridge glass
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 1.38), hullMat);
  cabin.position.set(0, 0.58, -0.14);
  cabin.castShadow = true;
  g.add(cabin);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.17, 0.88), glassMat);
  bridge.position.set(0, 0.62, 0.08);
  g.add(bridge);

  // Upper flybridge deck & radar arch
  const flybridge = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.76), hullMat);
  flybridge.position.set(0, 0.86, -0.24);
  g.add(flybridge);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.09), stripeMat);
  radar.position.set(0, 1.08, -0.28);
  g.add(radar);

  // Warm stern deck light
  const sternLamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), warmLightMat);
  sternLamp.position.set(0, 0.52, -1.05);
  g.add(sternLamp);

  if (withWake && wakeTex) {
    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 4.8),
      new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.05, -3.55);
    g.add(wake);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Rich architectural Balinese tropical resort villa with textured thatch roof,
 * timber veranda posts, balustrade, eaves, ridge beam, and warm glowing interior windows.
 */
function createTropicalVilla(
  w: number,
  h: number,
  d: number,
  twoStory: boolean,
  mats: {
    wallMat: THREE.Material;
    timberMat: THREE.Material;
    darkTimberMat: THREE.Material;
    thatchMat: THREE.Material;
    lanternMat: THREE.Material;
  }
): THREE.Group {
  const g = new THREE.Group();
  const { wallMat, timberMat, darkTimberMat, thatchMat, lanternMat } = mats;

  // Raised teak veranda deck with subtle stone foundation
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.52, 0.26, d + 0.52), timberMat);
  foundation.position.y = 0.13;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  g.add(foundation);

  // Corner veranda timber columns & eaves support
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, h, 6), darkTimberMat);
      col.position.set(sx * (w * 0.5 + 0.16), 0.26 + h * 0.5, sz * (d * 0.5 + 0.16));
      g.add(col);
    }
  }

  // Main stucco & timber wall core
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.26 + h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Dark timber window mullions + warm glowing amber interior glass
  addWarmGlowBox(g, w * 0.62, h * 0.38, d + 0.03, 0, 0.26 + h * 0.48, 0, 0xffcc70, 0.95);
  addWarmGlowBox(g, w + 0.03, h * 0.38, d * 0.52, 0, 0.26 + h * 0.48, 0, 0xffcc70, 0.95);
  // Horizontal fascia beam
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, 0.08, d + 0.44), darkTimberMat);
  fascia.position.y = 0.26 + h;
  g.add(fascia);

  // Overhanging pitched Balinese woven-thatch roof
  const roofH = h * 0.85;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.96, roofH, 4), thatchMat);
  roof.position.y = 0.26 + h + roofH * 0.46;
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d) * 1.05, 1.0, d / Math.max(w, d) * 1.05);
  roof.castShadow = true;
  g.add(roof);

  // Hanging veranda lanterns at front corners
  for (const sx of [-w * 0.36, w * 0.36]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), lanternMat);
    lamp.position.set(sx, 0.26 + h * 0.82, d * 0.5 + 0.2);
    g.add(lamp);
  }

  if (twoStory) {
    const upperH = h * 0.68;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, upperH, d * 0.74), wallMat);
    upper.position.y = 0.26 + h + upperH * 0.5;
    upper.castShadow = true;
    g.add(upper);

    // Upper balcony deck
    const balc = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.08, d * 0.88), timberMat);
    balc.position.y = 0.26 + h + 0.04;
    g.add(balc);

    addWarmGlowBox(g, w * 0.48, upperH * 0.42, d * 0.76, 0, 0.26 + h + upperH * 0.5, 0, 0xffd478, 1.05);
    addWarmGlowBox(g, w * 0.76, upperH * 0.42, d * 0.44, 0, 0.26 + h + upperH * 0.5, 0, 0xffd478, 1.05);

    // Lower porch skirt roof + elevated upper main roof
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.98, h * 0.45, 4), thatchMat);
    lowerRoof.position.y = 0.26 + h + h * 0.14;
    lowerRoof.rotation.y = Math.PI / 4;
    g.add(lowerRoof);

    roof.position.y = 0.26 + h + upperH + roofH * 0.4;
    roof.scale.set(0.84, 0.9, 0.84);
  }

  return g;
}

/**
 * Sculpted horse mesh with curved torso, arched neck, mane, saddle & tapered legs
 */
function createHorseMesh(coatHex: number): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.68 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x24160e, roughness: 0.84 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x5c2e16, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 6, 8), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.56, 0);
  body.castShadow = true;
  g.add(body);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.28), saddleMat);
  saddle.position.set(0, 0.72, -0.02);
  g.add(saddle);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.42, 7), coatMat);
  neck.position.set(0, 0.78, 0.3);
  neck.rotation.x = 0.48;
  g.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.08), maneMat);
  mane.position.set(0, 0.84, 0.24);
  mane.rotation.x = 0.48;
  g.add(mane);

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.18, 5, 7), coatMat);
  head.rotation.x = Math.PI * 0.36;
  head.position.set(0, 0.95, 0.46);
  g.add(head);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.38, 6), maneMat);
  tail.position.set(0, 0.46, -0.4);
  tail.rotation.x = -0.32;
  g.add(tail);

  for (const [lx, lz] of [[-0.1, 0.22], [0.1, 0.22], [-0.1, -0.22], [0.1, -0.22]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.48, 6), coatMat);
    leg.position.set(lx, 0.24, lz);
    g.add(leg);
  }

  return g;
}

// ==================== MAIN PARADISE ISLAND 3D MAP BUILDER ====================

export function buildParadiseIslandWorldMap(textures: ParadiseIslandTextures): WorldMapSceneHandle {
  const { volcanicCliffTex, grassTex, sandTex, thatchTex, woodTex, palaceTex, cloudTex } = textures;

  const group = new THREE.Group();
  group.name = 'ParadiseIslandWorldMapGroup';

  const defaultCameraPosition = new THREE.Vector3(0.5, 22.0, 34.0);
  const defaultCameraTarget = new THREE.Vector3(0.2, 1.4, -0.8);
  const portraitCameraPosition = new THREE.Vector3(0.5, 30.5, 42.0);

  const softGlowTex = createSoftGlowSpriteTexture();
  const wakeTex = createBoatWakeTexture();
  const waterfallMat = createWaterfallShader();
  const portalRingMat = createPortalRingShader();
  const lagoonPoolMat = createLagoonPoolShader();

  // 1. Radiant Golden-Hour Tropical Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(170, 40, 26), createTropicalSkyShader());
  group.add(skyDome);

  // 2. Photorealistic Sunlit Crystal-Turquoise Tropical Ocean
  const oceanMat = createParadiseOceanShader();
  const oceanGeo = new THREE.PlaneGeometry(300, 300, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0.0;
  ocean.receiveShadow = true;
  group.add(ocean);

  // 3. High-Resolution Sculpted Paradise Island Terrain with Multi-Texture PBR Splat Shader
  const segX = 140;
  const segZ = 112;
  const widthX = 52;
  const depthZ = 42;
  const terrainGeo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cLush = new THREE.Color(0x2d943c);
  const cLushLight = new THREE.Color(0x52b64c);
  const cRock = new THREE.Color(0x9a9082);
  const cRockDark = new THREE.Color(0x645d54);
  const cSand = new THREE.Color(0xfbf0d4);
  const cPath = new THREE.Color(0xe6cca0);
  const cShoal = new THREE.Color(0x1fd8dc);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const sample = sampleIslandHeight(vx, vz);
    posAttr.setY(i, sample.y);

    const n = hashNoise(vx * 0.72, vz * 0.72);
    if (sample.y < -0.05) {
      tmpCol.copy(cSand).lerp(cShoal, clamp01(-sample.y * 0.85));
    } else if (sample.isBeach) {
      tmpCol.copy(cSand).lerp(cLushLight, clamp01((sample.y - 0.62) * 0.7));
    } else if (sample.isPath && sample.y < 3.8) {
      tmpCol.copy(cPath);
    } else if (sample.y > 4.0 || (sample.mask < 0.16 && sample.y > 0.78)) {
      const rockBlend = clamp01((sample.y - 3.4) * 0.38 + (n > 0.08 ? 0.25 : 0));
      tmpCol.copy(cRock).lerp(cRockDark, clamp01(n * 0.45 + 0.25)).lerp(cLush, (1 - rockBlend) * 0.34);
    } else {
      tmpCol.copy(cLush).lerp(cLushLight, clamp01(0.5 + n * 0.65));
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(grassTex, sandTex, volcanicCliffTex, 0.16);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Shared high-detail PBR architectural materials
  const rockTex = configureTileTex(volcanicCliffTex, 1.8, 1.8);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const woodTexTiled = configureTileTex(woodTex, 2.5, 1.2);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTexTiled, color: 0xe6c8a2, roughness: 0.78 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c381c, roughness: 0.84 });
  const thatchTexTiled = configureTileTex(thatchTex, 3.0, 2.0);
  const thatchMat = new THREE.MeshStandardMaterial({ map: thatchTexTiled, color: 0xf4dca8, roughness: 0.86 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd6, roughness: 0.68 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: palaceTex, color: 0xe4d6c0, roughness: 0.74 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff4cc,
    emissive: 0xffb844,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  const villaMats = { wallMat, timberMat: woodMat, darkTimberMat: darkWoodMat, thatchMat, lanternMat };
  const foliage = new TropicalFoliageBatcher();

  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMist = (x: number, y: number, z: number, scale = 2.6) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xe8fcff,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.65, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.9 + z * 0.6 });
  };

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- SUBLOCATION 7: ISLAND VIEWPOINT (NW Craggy Cliffside Two-Tier Gazebo & Stone Staircase) ---
  const vpGroup = new THREE.Group();
  const vpY = sampleIslandHeight(-14.2, -8.8).y;
  vpGroup.position.set(-14.2, vpY - 0.15, -8.8);
  // Craggy granite rock pedestal reinforcing the NW headland
  const vpCrag = createSculptedCliffCluster(3.4, 3.8, 11.2, rockMat, true);
  vpCrag.position.set(0, -3.2, 0.2);
  vpGroup.add(vpCrag);

  const vpDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.45, 0.35, 12), woodMat);
  vpDeck.position.y = 0.2;
  vpDeck.castShadow = true;
  vpDeck.receiveShadow = true;
  vpGroup.add(vpDeck);
  // Circular timber railing
  const vpRail = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.055, 6, 20), darkWoodMat);
  vpRail.rotation.x = Math.PI / 2;
  vpRail.position.y = 0.72;
  vpGroup.add(vpRail);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.65, 6), darkWoodMat);
    post.position.set(Math.cos(a) * 1.72, 1.08, Math.sin(a) * 1.72);
    vpGroup.add(post);
    if (i % 2 === 0) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), lanternMat);
      l.position.set(Math.cos(a) * 1.98, 1.45, Math.sin(a) * 1.98);
      vpGroup.add(l);
    }
  }
  const vpRoof1 = new THREE.Mesh(new THREE.ConeGeometry(2.68, 1.28, 10), thatchMat);
  vpRoof1.position.y = 2.3;
  vpRoof1.castShadow = true;
  vpGroup.add(vpRoof1);
  const vpRoof2 = new THREE.Mesh(new THREE.ConeGeometry(1.22, 0.78, 10), thatchMat);
  vpRoof2.position.y = 3.12;
  vpGroup.add(vpRoof2);
  addWarmGlowBox(vpGroup, 1.35, 0.55, 1.35, 0, 1.25, 0, 0xffd478, 1.45);
  group.add(vpGroup);

  // Winding stone staircase descending SE from Island Viewpoint toward Resort
  for (let s = 0; s < 12; s++) {
    const t = s / 11;
    const sx = THREE.MathUtils.lerp(-12.8, -8.8, t);
    const sz = THREE.MathUtils.lerp(-7.2, -3.4, t);
    const sy = sampleIslandHeight(sx, sz).y;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.62), stoneMat);
    step.position.set(sx, sy + 0.08, sz);
    step.rotation.y = 0.78;
    group.add(step);
  }

  // --- SUBLOCATION 4: WATERFALL VALLEY (Sculpted Volcanic Crags, Triple Cascades, Plunge Pool & Twin Bridges) ---
  // Sculpted angular granite peaks flanking the triple waterfalls
  for (const [cx, cz, rad, h, sd] of [
    [-7.2, -11.6, 2.8, 7.6, 1.4],
    [-3.0, -12.6, 2.6, 8.8, 2.7],
    [1.8, -12.8, 3.0, 9.2, 4.1],
    [5.8, -11.4, 2.6, 6.8, 5.3],
  ]) {
    const crag = createSculptedCliffCluster(rad, h, sd, rockMat, true);
    crag.position.set(cx, 1.2, cz);
    group.add(crag);
  }

  const wfSpecs: Array<[number, number, number, number, number, number]> = [
    [-5.2, 3.9, -9.8, 1.65, 5.2, 0.22],
    [-0.9, 5.1, -10.3, 2.7, 6.8, 0.05],
    [1.6, 3.85, -9.6, 1.5, 4.7, -0.18],
  ];
  for (const [wx, wy, wz, ww, wh, ry] of wfSpecs) {
    const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), waterfallMat);
    wfMesh.position.set(wx, wy, wz);
    wfMesh.rotation.y = ry;
    group.add(wfMesh);
    addMist(wx, 1.45, wz + 0.7, ww * 1.55);
  }

  // Sparkling animated caustic turquoise plunge pool in Waterfall Valley
  const plungePool = new THREE.Mesh(new THREE.CircleGeometry(3.9, 32), lagoonPoolMat);
  plungePool.rotation.x = -Math.PI / 2;
  plungePool.position.set(-0.6, 1.26, -7.2);
  group.add(plungePool);

  // Twin arched stone/timber footbridges across Waterfall Valley stream
  group.add(
    createArchedStoneBridge(
      new THREE.Vector3(-2.8, 1.45, -6.4),
      new THREE.Vector3(1.6, 1.45, -6.8),
      0.9,
      palaceTex
    )
  );
  group.add(
    createArchedStoneBridge(
      new THREE.Vector3(2.8, 1.55, -6.4),
      new THREE.Vector3(6.2, 1.75, -5.8),
      0.85,
      palaceTex
    )
  );

  // --- SUBLOCATION 5: TROPICAL FOREST (NE Dense Layered Rainforest Canopy & Flowering Trees) ---
  const forestTrees: Array<[number, number, number, number]> = [
    [5.4, -10.8, 1.5, 0x227836],
    [7.2, -11.6, 1.75, 0x2c8a3c],
    [9.4, -11.2, 1.65, 0x1e6c32],
    [11.6, -10.4, 1.55, 0x349640],
    [13.4, -9.2, 1.45, 0x257c38],
    [7.4, -8.8, 1.42, 0xd84638], // vibrant flame tree
    [9.8, -8.6, 1.55, 0x2a843b],
    [11.8, -7.8, 1.38, 0xe86480], // flowering pink canopy
    [8.6, -6.8, 1.32, 0x2a803a],
    [10.8, -6.4, 1.28, 0xe89638], // warm golden blossom
    [5.4, -8.4, 1.35, 0x2a7d3a],
    [13.6, -8.0, 1.3, 0x247838],
    [6.6, -7.2, 1.25, 0x369442],
    [12.2, -9.4, 1.42, 0x207234],
    [8.4, -10.0, 1.52, 0x328e3e],
    [10.2, -9.8, 1.35, 0xd95842],
  ];
  for (const [fx, fz, sc, col] of forestTrees) {
    const fy = sampleIslandHeight(fx, fz).y;
    foliage.addCanopyTree(fx, fy - 0.12, fz, sc, col);
  }
  const jPavY = sampleIslandHeight(9.2, -7.8).y;
  const jPav = createTropicalVilla(1.25, 0.72, 1.25, false, villaMats);
  jPav.position.set(9.2, jPavY - 0.12, -7.8);
  group.add(jPav);

  // --- SUBLOCATION 6: HORSE RIDING TRAIL (Far-East Ridge Trail, Timber Rail Fence & Trotting Horses) ---
  const trailPts = [
    new THREE.Vector3(12.2, sampleIslandHeight(12.2, -6.2).y + 0.08, -6.2),
    new THREE.Vector3(14.8, sampleIslandHeight(14.8, -5.6).y + 0.08, -5.6),
    new THREE.Vector3(17.2, sampleIslandHeight(17.2, -5.8).y + 0.08, -5.8),
    new THREE.Vector3(19.6, sampleIslandHeight(19.6, -4.6).y + 0.08, -4.6),
  ];
  const horseCurve = new THREE.CatmullRomCurve3(trailPts);
  // Continuous post-and-rail rustic wooden fence along both sides of the trail
  const fenceSamples = 12;
  for (const zOff of [-1.05, 1.05]) {
    let prevPt: THREE.Vector3 | null = null;
    for (let i = 0; i <= fenceSamples; i++) {
      const pt = horseCurve.getPoint(i / fenceSamples);
      const cur = new THREE.Vector3(pt.x, pt.y + 0.26, pt.z + zOff);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 5), darkWoodMat);
      post.position.copy(cur);
      group.add(post);
      if (prevPt) {
        const len = prevPt.distanceTo(cur);
        const mid = prevPt.clone().lerp(cur, 0.5);
        for (const rH of [0.16, 0.0]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, len), woodMat);
          rail.position.set(mid.x, mid.y + rH, mid.z);
          rail.lookAt(cur.x, cur.y + rH, cur.z);
          group.add(rail);
        }
      }
      prevPt = cur;
    }
  }
  const animatedHorses: Array<{ mesh: THREE.Group; offset: number; speed: number }> = [];
  const horseCoats = [0x6e3d20, 0x985e34, 0x3b2618];
  horseCoats.forEach((coat, idx) => {
    const horse = createHorseMesh(coat);
    horse.scale.setScalar(1.08);
    group.add(horse);
    animatedHorses.push({ mesh: horse, offset: idx * 0.3, speed: 0.045 + idx * 0.008 });
  });

  // --- SUBLOCATION 9: HIDDEN LAGOON (Sculpted Rock Grotto, Natural Stone Arch, Twin Falls & Jetty) ---
  const hlFall1 = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.9), waterfallMat);
  hlFall1.position.set(14.1, 2.15, -1.6);
  hlFall1.rotation.y = 0.25;
  group.add(hlFall1);
  addMist(14.3, 0.9, -1.2, 2.2);

  const hlFall2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.25), waterfallMat);
  hlFall2.position.set(17.4, 1.8, -1.4);
  hlFall2.rotation.y = -0.35;
  group.add(hlFall2);
  addMist(17.2, 0.72, -1.0, 2.0);

  // Sculpted angular granite grotto & natural arched cave (replaces floating balls!)
  const archLeft = createSculptedCliffCluster(1.75, 3.6, 8.3, rockMat, true);
  archLeft.position.set(12.9, 0.0, 0.15);
  group.add(archLeft);
  const archRight = createSculptedCliffCluster(1.55, 3.2, 9.7, rockMat, true);
  archRight.position.set(16.2, 0.0, -0.35);
  group.add(archRight);
  // Angular rock bridge keystone spanning the grotto arch
  const archSpanGeo = createAngularCragGeometry(1.1, 3.6, 12.1, true);
  archSpanGeo.rotateZ(Math.PI / 2);
  const archSpan = new THREE.Mesh(archSpanGeo, rockMat);
  archSpan.position.set(14.6, 2.55, -0.1);
  archSpan.scale.set(1.0, 0.55, 0.85);
  archSpan.castShadow = true;
  group.add(archSpan);

  // Secluded lantern-lit wooden jetty in Hidden Lagoon
  const hlJettyGroup = new THREE.Group();
  hlJettyGroup.position.set(14.8, 0.36, 2.55);
  hlJettyGroup.rotation.y = 0.34;
  const hlDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.92), woodMat);
  hlDeck.castShadow = true;
  hlJettyGroup.add(hlDeck);
  for (const px of [-1.1, 0, 1.1]) {
    for (const pz of [-0.4, 0.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.0, 6), darkWoodMat);
      p.position.set(px, -0.25, pz);
      hlJettyGroup.add(p);
    }
  }
  const hlLamp = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 6), lanternMat);
  hlLamp.position.set(1.25, 0.52, 0.4);
  hlJettyGroup.add(hlLamp);
  group.add(hlJettyGroup);

  // --- SUBLOCATION 2: CRYSTAL BEACH (West Crescent Powdery White Sand, 12 Umbrellas, Loungers & SW Cliff Fall) ---
  const umbrellaColors = [0xff5882, 0x30d8ea, 0xffb838, 0x9b6eff, 0xff6e54, 0x38d898, 0xff84a8, 0x4cc4ff];
  const beachSpots: Array<[number, number, number]> = [
    [-11.5, -2.1, 0.3],
    [-12.9, -0.9, 0.2],
    [-12.8, 0.8, 0.0],
    [-12.0, 2.5, -0.25],
    [-10.8, 4.1, -0.45],
    [-14.3, -2.9, 0.55],
    [-10.8, 0.3, 0.1],
    [-10.2, 2.1, -0.2],
    [-13.6, -2.0, 0.35],
    [-11.4, 3.4, -0.35],
    [-9.6, 4.8, -0.55],
    [-10.1, -1.2, 0.18],
  ];
  const loungerMat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.65 });
  beachSpots.forEach(([bx, bz, rot], idx) => {
    const by = sampleIslandHeight(bx, bz).y;
    const uGroup = new THREE.Group();
    uGroup.position.set(bx, Math.max(0.24, by), bz);
    uGroup.rotation.y = rot;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.92, 6), darkWoodMat);
    pole.position.y = 0.46;
    uGroup.add(pole);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.66, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: umbrellaColors[idx % umbrellaColors.length], roughness: 0.52 })
    );
    canopy.position.y = 0.92;
    canopy.castShadow = true;
    uGroup.add(canopy);
    for (const side of [-0.36, 0.42]) {
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.72), loungerMat);
      lounger.position.set(side, 0.1, 0.08);
      uGroup.add(lounger);
    }
    group.add(uGroup);
  });

  // SW Rocky Headland crags + coastal waterfall south of Crystal Beach
  const swCrag = createSculptedCliffCluster(2.6, 3.2, 15.6, rockMat, true);
  swCrag.position.set(-14.2, 0.4, 7.6);
  group.add(swCrag);
  const swFall = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.65), waterfallMat);
  swFall.position.set(-14.8, 1.35, 8.4);
  swFall.rotation.y = -0.35;
  group.add(swFall);
  addMist(-15.0, 0.25, 8.9, 2.2);

  // --- SUBLOCATION 3: PALM TREE RESORT (Central Caustic Lagoon Pool, 8 Balinese Villas & Arched Bridge) ---
  const resortY = 1.78;
  const poolRimMat = new THREE.MeshStandardMaterial({ map: stoneMat.map, color: 0xf4e8d2, roughness: 0.62 });
  for (const [px, pz, pr] of [[-1.8, 0.2, 2.45], [-3.5, 0.85, 1.55], [-0.1, 0.75, 1.65]]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(pr + 0.26, pr + 0.34, 0.18, 24), poolRimMat);
    rim.position.set(px, resortY + 0.03, pz);
    rim.receiveShadow = true;
    group.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(pr, 24), lagoonPoolMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(px, resortY + 0.14, pz);
    group.add(water);
  }
  // Central palm islet inside the lagoon pool
  const poolIslet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.88, 0.28, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b9a44, roughness: 0.82 })
  );
  poolIslet.position.set(-1.7, resortY + 0.14, 0.35);
  group.add(poolIslet);
  foliage.addPalm(-1.7, resortY + 0.24, 0.35, 0.92, 0.6, 0.2);

  // 8 Detailed Balinese Tropical Villas arranged around Palm Tree Resort
  const resortVillas: Array<[number, number, number, number, number, number, boolean]> = [
    [-5.8, -3.2, 2.3, 1.05, 1.7, 0.22, true],
    [-3.4, -4.5, 1.95, 0.92, 1.5, 0.08, false],
    [1.4, -3.9, 2.2, 1.02, 1.6, -0.24, true],
    [4.0, -2.0, 2.4, 1.12, 1.8, -0.45, true],
    [-8.6, -2.6, 1.85, 0.88, 1.4, 0.35, false],
    [-10.4, -3.9, 1.75, 0.84, 1.35, 0.42, false],
    [-6.8, -0.8, 1.8, 0.85, 1.38, 0.55, false],
    [5.2, 0.6, 1.85, 0.9, 1.4, -0.62, false],
  ];
  for (const [vx, vz, vw, vh, vd, rot, twoS] of resortVillas) {
    const vy = sampleIslandHeight(vx, vz).y;
    const villa = createTropicalVilla(vw, vh, vd, twoS, villaMats);
    villa.position.set(vx, vy - 0.12, vz);
    villa.rotation.y = rot;
    group.add(villa);
  }

  // Graceful Arched Stone Bridge linking Palm Tree Resort south to Arrival Harbour
  group.add(
    createArchedStoneBridge(
      new THREE.Vector3(-3.8, 1.48, 4.1),
      new THREE.Vector3(0.5, 1.48, 4.2),
      0.92,
      palaceTex
    )
  );

  // --- SUBLOCATION 8: BEACHSIDE RESTAURANT (SE Curved Teak Dining Terrace & Lantern Pavilion) ---
  const restGroup = new THREE.Group();
  const restY = sampleIslandHeight(9.0, 4.8).y;
  restGroup.position.set(9.0, restY - 0.1, 4.8);
  const restDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.55, 0.28, 20), woodMat);
  restDeck.position.y = 0.25;
  restDeck.castShadow = true;
  restDeck.receiveShadow = true;
  restGroup.add(restDeck);
  // Perimeter wooden railing + support pilings
  const restRail = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.05, 6, 28), darkWoodMat);
  restRail.rotation.x = Math.PI / 2;
  restRail.position.y = 0.72;
  restGroup.add(restRail);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.6, 6), darkWoodMat);
    piling.position.set(Math.cos(a) * 3.18, -0.25, Math.sin(a) * 3.18);
    restGroup.add(piling);
  }
  const restPav = createTropicalVilla(2.7, 1.08, 1.9, false, villaMats);
  restPav.position.set(0.45, 0.36, -0.45);
  restPav.rotation.y = -0.35;
  restGroup.add(restPav);

  const tableMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.48 });
  for (const [tx, tz] of [[-1.6, 1.0], [-0.5, 1.65], [0.85, 1.55], [1.95, 0.85], [-1.95, -0.3], [-1.1, 2.25], [1.5, 2.0]]) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10), tableMat);
    tbl.position.set(tx, 0.68, tz);
    restGroup.add(tbl);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.34, 6), darkWoodMat);
    leg.position.set(tx, 0.5, tz);
    restGroup.add(leg);
    const lnt = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), lanternMat);
    lnt.position.set(tx, 0.84, tz);
    restGroup.add(lnt);
  }
  group.add(restGroup);

  // --- SUBLOCATION 1: ISLAND ARRIVAL HARBOUR (South Teak Piers, Welcome Pavilion & Luxury Yachts) ---
  const harbourGroup = new THREE.Group();
  harbourGroup.position.set(-1.2, 0.0, 10.6);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 2.4), woodMat);
  quay.position.set(0, 0.55, -1.6);
  quay.receiveShadow = true;
  quay.castShadow = true;
  harbourGroup.add(quay);

  const welcomePav = createTropicalVilla(2.5, 1.0, 1.65, false, villaMats);
  welcomePav.position.set(-0.2, 0.68, -2.35);
  harbourGroup.add(welcomePav);

  // 4 Wooden finger piers extending into turquoise harbour water with pilings & warm lanterns
  const pierSpecs: Array<[number, number, number, number]> = [
    [-4.2, 0.85, 1.1, 3.6],
    [-1.4, 1.55, 1.25, 5.1],
    [1.6, 1.45, 1.2, 4.7],
    [4.4, 0.95, 1.1, 3.8],
  ];
  for (const [px, pz, pw, pd] of pierSpecs) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.16, pd), woodMat);
    deck.position.set(px, 0.48, pz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    harbourGroup.add(deck);
    for (let p = 0; p < 5; p++) {
      const zp = pz - pd * 0.42 + (p / 4) * pd * 0.88;
      for (const s of [-pw * 0.46, pw * 0.46]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.45, 6), darkWoodMat);
        piling.position.set(px + s, 0.08, zp);
        harbourGroup.add(piling);
      }
      if (p === 2 || p === 4) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), lanternMat);
        bulb.position.set(px + (p === 4 ? 0 : pw * 0.46), 0.96, zp);
        harbourGroup.add(bulb);
      }
    }
  }
  group.add(harbourGroup);

  // Docked & Bobbing Luxury Yachts at Island Arrival Harbour
  const bobbingBoats: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const dockedYachts: Array<[number, number, number, number]> = [
    [0.5, 14.0, 1.22, 0.16],
    [3.8, 12.8, 0.96, -0.22],
    [-4.6, 12.6, 0.78, 0.42],
    [6.6, 11.5, 0.72, -0.35],
    [-7.0, 11.4, 0.68, 0.65],
  ];
  dockedYachts.forEach(([yx, yz, sc, rot], idx) => {
    const yacht = createLuxuryYacht(sc, false);
    yacht.position.set(yx, 0.04, yz);
    yacht.rotation.y = rot;
    group.add(yacht);
    bobbingBoats.push({ mesh: yacht, baseY: 0.04, phase: idx * 1.4 });
  });

  // --- SUBLOCATION 10: SUNSET PIER (SE Long Lantern-Lit Teak Boardwalk & Overwater Gazebo) ---
  const pierGroup = new THREE.Group();
  pierGroup.position.set(11.4, 0.0, 8.2);
  pierGroup.rotation.y = 0.62;
  const longPier = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 7.8), woodMat);
  longPier.position.set(0, 0.52, 3.7);
  longPier.castShadow = true;
  longPier.receiveShadow = true;
  pierGroup.add(longPier);
  // Continuous side railings
  for (const side of [-0.56, 0.56]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 7.4), darkWoodMat);
    rail.position.set(side, 0.92, 3.6);
    pierGroup.add(rail);
  }
  for (let i = 0; i < 7; i++) {
    const lz = 0.4 + i * 1.15;
    for (const side of [-0.56, 0.56]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 1.38, 6), darkWoodMat);
      post.position.set(side, 0.28, lz);
      pierGroup.add(post);
      if (i % 2 === 1) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lanternMat);
        orb.position.set(side, 1.06, lz);
        pierGroup.add(orb);
      }
    }
  }
  // Octagonal Overwater Sunset Gazebo at the tip of Sunset Pier
  const gazBase = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 0.24, 8), woodMat);
  gazBase.position.set(0, 0.56, 7.9);
  gazBase.castShadow = true;
  pierGroup.add(gazBase);
  const gazRail = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.05, 6, 16), darkWoodMat);
  gazRail.rotation.x = Math.PI / 2;
  gazRail.position.set(0, 0.96, 7.9);
  pierGroup.add(gazRail);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.45, 6), darkWoodMat);
    p.position.set(Math.cos(a) * 1.45, 1.28, 7.9 + Math.sin(a) * 1.45);
    pierGroup.add(p);
  }
  const gazRoof = new THREE.Mesh(new THREE.ConeGeometry(2.28, 1.18, 8), thatchMat);
  gazRoof.position.set(0, 2.42, 7.9);
  gazRoof.castShadow = true;
  pierGroup.add(gazRoof);
  const gazCap = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.55, 8), thatchMat);
  gazCap.position.set(0, 3.12, 7.9);
  pierGroup.add(gazCap);
  addWarmGlowBox(pierGroup, 1.15, 0.52, 1.15, 0, 1.38, 7.9, 0xffd272, 1.6);
  group.add(pierGroup);

  // ==================== DENSE INSTANCED PALM GROVES, SHRUBS & SCULPTED SEA STACKS ====================

  // Hand-curated scenic hero palms + natural procedural grove across the entire island (115+ palms!)
  const heroPalms: Array<[number, number, number, number]> = [
    [-12.2, -5.2, 1.18, 0.3], [-10.4, -1.8, 1.28, 1.2], [-9.2, 2.8, 1.15, 2.4],
    [-8.6, 5.4, 1.22, -0.8], [-6.8, 6.2, 1.18, 0.5], [-5.2, -0.5, 1.22, 1.7],
    [-4.8, 2.6, 1.14, -1.1], [1.6, 1.8, 1.22, 0.9], [3.6, 2.6, 1.18, 2.1],
    [5.8, 3.2, 1.12, -0.4], [6.4, -0.8, 1.26, 1.5], [11.2, 2.6, 1.14, 0.6],
    [12.2, 4.6, 1.08, -1.4], [15.4, -3.4, 1.18, 0.8], [18.4, -3.8, 1.05, 2.2],
    [-15.8, -6.4, 1.12, -0.6], [-13.4, 6.4, 1.08, 1.9], [-7.2, -6.2, 1.18, 0.4],
    [3.8, -6.6, 1.22, -1.2], [6.8, 6.2, 1.05, 0.3], [-3.8, 7.2, 1.1, 1.4],
    [2.6, 7.0, 1.14, -0.9], [10.6, -2.4, 1.18, 2.6], [-8.0, 0.6, 1.14, -0.5],
  ];
  for (const [px, pz, sc, ry] of heroPalms) {
    const py = sampleIslandHeight(px, pz).y;
    if (py > 0.25) {
      foliage.addPalm(px, py - 0.14, pz, sc, ry, ((px * 13 + pz * 7) % 5) * 0.25);
    }
  }

  // Fill natural tropical palm clusters along beaches, resort perimeter, hills & harbour
  for (let i = 0; i < 120; i++) {
    const a = i * 2.399963; // golden angle
    const r = Math.sqrt((i + 1) / 120) * 19.5;
    const px = Math.cos(a) * r * 1.08;
    const pz = Math.sin(a) * r * 0.78 - 0.6;
    const sample = sampleIslandHeight(px, pz);
    // Avoid pool, villas center, waterfall basin, and steep high mountain peaks
    const distPool = Math.hypot(px + 1.8, pz - 0.4);
    const distHarbour = Math.hypot(px + 1.2, pz - 9.2);
    const distRest = Math.hypot(px - 9.0, pz - 4.8);
    if (
      sample.mask > 0.08 &&
      sample.y > 0.32 &&
      sample.y < 5.6 &&
      !sample.isPath &&
      distPool > 3.6 &&
      distHarbour > 3.2 &&
      distRest > 3.6
    ) {
      const sc = 0.84 + ((i * 17) % 10) * 0.045;
      foliage.addPalm(px, sample.y - 0.14, pz, sc, (i * 1.7) % (Math.PI * 2), ((i % 5) - 2) * 0.25);
    }
  }

  // Flowering tropical bougainvillea & lush shrub clusters
  const bushSpots: Array<[number, number, number, number]> = [
    [-13.0, -7.2, 1.15, 0xe85a92], [-7.6, 5.2, 1.05, 0xf06292], [6.2, 4.2, 1.1, 0xe85888],
    [12.8, -1.8, 1.15, 0xeb6494], [-3.2, 3.0, 1.0, 0x329648], [2.4, -0.6, 1.05, 0x2f9042],
    [7.8, -4.8, 1.2, 0x2c8a40], [-10.6, 5.8, 1.05, 0x2e8c42], [-5.4, 4.6, 1.0, 0xf26e9a],
    [4.4, 4.8, 1.05, 0xff7aa8], [10.4, 2.2, 1.1, 0x329244], [-11.8, -6.2, 1.1, 0xf08844],
    [14.4, -4.2, 1.05, 0x2e8c40], [16.8, -3.2, 1.0, 0xe85a8c],
  ];
  for (const [bx, bz, sc, col] of bushSpots) {
    const by = sampleIslandHeight(bx, bz).y;
    if (by > 0.1) foliage.addBush(bx, by - 0.08, bz, sc, col);
  }

  // Build all instanced palms, canopy trees & shrubs in 4 GPU draw calls!
  foliage.build(group);

  // Sculpted angular rocky sea stacks & offshore islets (ZERO round brown spheres!)
  const seaStacks: Array<[number, number, number, number, number]> = [
    [-21.2, 2.6, 2.0, 2.8, 1.3],   // West craggy islet outside Crystal Beach
    [-19.4, -10.8, 1.7, 2.5, 2.7], // NW offshore sea stack
    [-10.4, 14.8, 1.9, 2.4, 4.2],  // SW rocky islet near incoming yacht
    [19.8, 3.6, 1.75, 2.4, 5.8],   // East rocky stack outside Hidden Lagoon
    [20.4, 0.6, 1.45, 2.0, 7.1],
    [-19.0, 7.6, 1.45, 1.9, 8.9],
  ];
  for (const [rx, rz, rad, h, sd] of seaStacks) {
    const stack = createSculptedCliffCluster(rad, h, sd, rockMat, true);
    stack.position.set(rx, -0.35, rz);
    group.add(stack);
  }

  // ==================== ANIMATED OCEAN TRAFFIC, SEABIRDS, CLOUDS & MAGIC MOTES ====================

  const cruisingBoats: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const cruiseYacht = createLuxuryYacht(0.92, true, wakeTex);
  group.add(cruiseYacht);
  cruisingBoats.push({ mesh: cruiseYacht, cx: -14.5, cz: 15.2, rx: 4.5, rz: 2.2, speed: 0.22, phase: 0.4 });

  const sunsetSailboat = createDetailedSailboat();
  sunsetSailboat.scale.setScalar(1.38);
  group.add(sunsetSailboat);
  cruisingBoats.push({ mesh: sunsetSailboat, cx: 21.2, cz: 11.5, rx: 3.6, rz: 2.8, speed: -0.18, phase: 1.8 });

  // Soaring white seabirds
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const birds: Array<{
    group: THREE.Group;
    lw: THREE.Mesh;
    rw: THREE.Mesh;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    y: number;
    speed: number;
    phase: number;
  }> = [];
  for (let i = 0; i < 10; i++) {
    const bg = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.48, 0.18);
    const lw = new THREE.Mesh(wingGeo, birdMat);
    lw.position.x = -0.22;
    const rw = new THREE.Mesh(wingGeo, birdMat);
    rw.position.x = 0.22;
    bg.add(lw, rw);
    group.add(bg);
    birds.push({
      group: bg,
      lw,
      rw,
      cx: ((i % 3) - 1) * 10,
      cz: (Math.floor(i / 3) - 1) * 7,
      rx: 6.5 + (i % 4) * 2.5,
      rz: 5.0 + (i % 3) * 2.0,
      y: 7.8 + (i % 4) * 1.4,
      speed: 0.34 + (i % 3) * 0.08,
      phase: i * 1.1,
    });
  }

  // Sunlit puffy tropical cumulus clouds framing the horizon
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  const cloudSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-42, 12.0, -34, 28, 14, 0.72, 0xffffff],
    [-12, 14.5, -42, 32, 16, 0.68, 0xfff8f0],
    [22, 13.0, -38, 30, 15, 0.74, 0xfff0dc],
    [46, 10.5, -24, 26, 13, 0.72, 0xffe6cc],
    [-46, 8.5, -14, 24, 12, 0.62, 0xf2f8ff],
    [48, 8.0, 8, 24, 12, 0.64, 0xffe8d2],
    [-44, 6.5, 18, 22, 11, 0.56, 0xf6f8ff],
    [34, 6.0, 26, 22, 11, 0.54, 0xfff0e2],
  ];
  cloudSpecs.forEach(([cx, cy, cz, sx, sy, op, tint], idx) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: tint,
        transparent: true,
        opacity: op,
        depthWrite: false,
        fog: false,
      })
    );
    spr.position.set(cx, cy, cz);
    spr.scale.set(sx, sy, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.18 + (idx % 3) * 0.06 });
  });

  // Subtle floating golden tropical sun-motes & sparkles
  const moteCount = 140;
  const mPos = new Float32Array(moteCount * 3);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * 42;
    mBaseY[i] = 1.4 + Math.random() * 7.5;
    mPos[i * 3 + 1] = mBaseY[i];
    mPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    mPhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.42,
      map: softGlowTex,
      color: 0xffe8a6,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(motes);

  // ==================== INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of PARADISE_ISLAND_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.2, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.4, sub.position[2]);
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
  highlightBeacon.scale.set(4.2, 4.2, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    worldId: 'paradise_island',
    config: PARADISE_ISLAND_CONFIG,
    group,
    lighting: {
      fogColor: 0x86c2e4,
      fogDensity: 0.002,
      envIntensity: 0.44,
      hemiSkyColor: 0xcce8ff,
      hemiGroundColor: 0x355848,
      hemiIntensity: 0.88,
      keyColor: 0xffe2b4,
      keyIntensity: 1.72,
      keyPosition: [28, 32, 20],
      rimColor: 0x66c8f8,
      rimIntensity: 0.52,
      rimPosition: [-24, 18, -22],
      bloomStrength: 0.14,
      bloomThreshold: 1.22,
      exposure: 0.92,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 56,
    panBounds: { x: 22, z: 16, minY: 0, maxY: 8 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = PARADISE_ISLAND_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 0.8, sub.position[2]);
      const position = new THREE.Vector3(
        sub.position[0] + sub.cameraOffset[0],
        sub.position[1] + sub.cameraOffset[1],
        sub.position[2] + sub.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of PARADISE_ISLAND_SUBLOCATIONS) {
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
      oceanMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;
      lagoonPoolMat.uniforms.uTime.value = elapsed;

      for (const b of bobbingBoats) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * 0.055;
        b.mesh.rotation.z = Math.sin(elapsed * 1.5 + b.phase) * 0.045;
      }

      for (const cb of cruisingBoats) {
        const a = elapsed * cb.speed + cb.phase;
        const nx = cb.cx + Math.cos(a) * cb.rx;
        const nz = cb.cz + Math.sin(a) * cb.rz;
        cb.mesh.position.set(nx, 0.04 + Math.sin(elapsed * 2.2 + cb.phase) * 0.05, nz);
        cb.mesh.rotation.y = Math.atan2(-Math.sin(a) * cb.rx * cb.speed, Math.cos(a) * cb.rz * cb.speed);
        cb.mesh.rotation.z = Math.sin(elapsed * 1.6 + cb.phase) * 0.05;
      }

      for (const h of animatedHorses) {
        const pingPong = 0.5 + 0.5 * Math.sin(elapsed * h.speed * Math.PI * 2 + h.offset * 6.0);
        const u = 0.08 + pingPong * 0.84;
        horseCurve.getPointAt(u, tmpPt);
        horseCurve.getTangentAt(u, tmpTan);
        const dirSign = Math.cos(elapsed * h.speed * Math.PI * 2 + h.offset * 6.0) >= 0 ? 1 : -1;
        h.mesh.position.set(tmpPt.x, tmpPt.y + Math.abs(Math.sin(elapsed * 5.2 + h.offset * 8)) * 0.06, tmpPt.z);
        h.mesh.lookAt(tmpPt.x + tmpTan.x * dirSign, tmpPt.y, tmpPt.z + tmpTan.z * dirSign);
      }

      for (const b of birds) {
        const a = elapsed * b.speed + b.phase;
        b.group.position.set(
          b.cx + Math.cos(a) * b.rx,
          b.y + Math.sin(elapsed * 1.5 + b.phase) * 0.55,
          b.cz + Math.sin(a) * b.rz
        );
        b.group.rotation.y = -a;
        const flap = Math.sin(elapsed * 8.5 + b.phase) * 0.48;
        b.lw.rotation.z = flap;
        b.rw.rotation.z = -flap;
      }

      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.05 * c.speed + c.baseX) * 3.2;
      }

      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.4 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.65 * pulse, 1);
      }

      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.0 + mPhase[i]) * 0.45);
      }
      attr.needsUpdate = true;

      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = PARADISE_ISLAND_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.35, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.72 : 0.42;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.6 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.48 : 0.28;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
