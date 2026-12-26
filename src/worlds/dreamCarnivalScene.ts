import * as THREE from 'three';
import {
  createBoatWakeTexture,
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createStripedTentTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
  createArchedStoneBridge,
  createDetailedSailboat,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  DREAM_CARNIVAL_CONFIG,
  DREAM_CARNIVAL_SUBLOCATIONS,
} from './dreamCarnivalData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface DreamCarnivalTextures {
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
  const s1 = Math.sin(x * 0.44 + 0.9) * Math.cos(z * 0.37 - 1.2);
  const s2 = Math.sin(x * 0.81 - z * 0.63 + 1.8) * 0.5;
  const s3 = Math.cos(x * 1.42 + z * 1.29 - 0.7) * 0.25;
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
 * Crisp illuminated canvas marquee signboard texture (e.g. DREAM CARNIVAL, SKY THRILL, SHOP, GOOD FOOD, PLAY WIN SMILE)
 */
function createNeonSignTexture(
  text: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  subText?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#1a1236');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  // Decorative bulb dots along border
  ctx.fillStyle = '#fff5cc';
  for (let x = 24; x <= 488; x += 28) {
    ctx.beginPath();
    ctx.arc(x, 14, 3.5, 0, Math.PI * 2);
    ctx.arc(x, 146, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = textHex;
  ctx.font = subText ? 'bold 54px sans-serif' : 'bold 62px sans-serif';
  ctx.fillText(text, 256, subText ? 64 : 82, 460);

  if (subText) {
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(subText, 256, 116, 440);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Illuminated hot-air balloon envelope texture with "DREAM HIGHER" lettering
 */
function createBalloonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const stripes = ['#3b2a7a', '#d84f8e', '#f59c4a', '#52348e', '#c83c82', '#f7b952', '#3a2c7c', '#e65b78'];
  const sw = 512 / stripes.length;
  for (let i = 0; i < stripes.length; i++) {
    ctx.fillStyle = stripes[i];
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }
  // Golden horizontal band across equator
  ctx.fillStyle = 'rgba(26, 16, 56, 0.72)';
  ctx.fillRect(0, 86, 512, 84);
  ctx.fillStyle = '#ffd978';
  ctx.fillRect(0, 84, 512, 4);
  ctx.fillRect(0, 168, 512, 4);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('DREAM', 128, 114);
  ctx.fillText('HIGHER', 128, 148);
  ctx.fillText('DREAM', 384, 114);
  ctx.fillText('HIGHER', 384, 148);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Signed landmass field for Dream Carnival matching the uploaded Batch 2 map reference:
 * > 0 = land, <= 0 = water.
 */
function sampleCarnivalMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.06 * Math.sin(ang * 3.0 + 0.4) +
    0.04 * Math.cos(ang * 5.0 - 0.8) +
    0.02 * Math.sin(ang * 7.0 + 1.5);

  // Main central carnival island
  const nx = (x + 0.6) / (19.6 * (1 + wobble));
  const nz = (z + 0.6) / (13.4 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Far-Left Fireworks Viewpoint cliff promontory
  const dFireworks = Math.hypot((x + 17.5) / 5.4, (z + 5.8) / 4.8);
  mask = Math.max(mask, (1.0 - dFireworks) * 0.88);

  // Left Festival Stage waterfront terrace
  const dStage = Math.hypot((x + 14.5) / 5.6, (z - 2.6) / 4.6);
  mask = Math.max(mask, (1.0 - dStage) * 0.82);

  // Upper-Left Ferris Wheel Plaza peninsula
  const dFerris = Math.hypot((x + 8.6) / 6.2, (z + 9.4) / 4.8);
  mask = Math.max(mask, (1.0 - dFerris) * 0.82);

  // Upper-Right Roller Coaster Zone headland
  const dCoaster = Math.hypot((x - 11.2) / 7.8, (z + 8.6) / 5.2);
  mask = Math.max(mask, (1.0 - dCoaster) * 0.86);

  // Front-Centre Grand Carnival Entrance & Arrival Boulevard
  const dEntrance = Math.hypot(x / 5.6, (z - 11.8) / 5.8);
  mask = Math.max(mask, (1.0 - dEntrance) * 0.82);

  // Far-Right Fun Games Arena waterfront peninsula
  const dGames = Math.hypot((x - 16.6) / 5.8, (z - 5.4) / 5.0);
  mask = Math.max(mask, (1.0 - dGames) * 0.82);

  // Carve SW harbour cove (between Festival Stage & Grand Entrance, spanned by stone bridge)
  const dSwCove = Math.hypot((x + 9.8) / 5.6, (z - 10.6) / 4.4);
  if (dSwCove < 1.0) {
    mask -= (1.0 - dSwCove) * 0.72;
  }

  // Carve SE cove (between Grand Entrance & Fun Games Arena, spanned by stone bridge)
  const dSeCove = Math.hypot((x - 9.6) / 5.0, (z - 11.4) / 4.2);
  if (dSeCove < 1.0) {
    mask -= (1.0 - dSeCove) * 0.72;
  }

  // Carve North central inlet (between Ferris Wheel & Roller Coaster)
  const dNorthBay = Math.hypot((x - 0.8) / 4.2, (z + 12.8) / 3.8);
  if (dNorthBay < 1.0) {
    mask -= (1.0 - dNorthBay) * 0.56;
  }

  // Carve East canal between Roller Coaster & Fun Games Arena (spanned by curved viaduct bridge)
  const dEastCanal = Math.hypot((x - 17.8) / 4.4, (z + 0.6) / 3.4);
  if (dEastCanal < 1.0) {
    mask -= (1.0 - dEastCanal) * 0.62;
  }

  return mask;
}

/**
 * Exact elevation heightfield matching the Batch 2 Dream Carnival reference.
 */
function sampleCarnivalHeight(x: number, z: number): { y: number; mask: number; isPlaza: boolean; isRoad: boolean } {
  const mask = sampleCarnivalMask(x, z);
  const n = hashNoise(x * 0.45, z * 0.45);
  const detail = hashNoise(x * 1.15, z * 1.15) * 0.3;

  if (mask <= -0.04) {
    const depth = THREE.MathUtils.lerp(-0.15, -2.8, smoothstep(-0.04, -0.45, mask));
    return { y: depth, mask, isPlaza: false, isRoad: false };
  }

  let y = smoothstep(-0.04, 0.22, mask) * 1.65 + n * 0.16 + detail * 0.08;

  // 1. Far-Left Fireworks Viewpoint elevated cliffside castle plateau
  const dFw = Math.hypot((x + 17.4) / 5.2, (z + 5.8) / 4.6);
  if (dFw < 1.0) {
    y += smoothstep(1.0, 0.25, dFw) * 3.15 + Math.abs(detail) * 0.45;
  }

  // 2. Left Festival Stage terrace (slightly elevated overlooking harbour waterfalls)
  const dStg = Math.hypot((x + 14.2) / 5.4, (z - 2.4) / 4.4);
  if (dStg < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.22 + n * 0.05, smoothstep(1.0, 0.3, dStg) * 0.85);
  }

  // 3. Upper-Left Ferris Wheel Plaza
  const dFwPlaza = Math.hypot((x + 8.2) / 5.8, (z + 9.2) / 4.4);
  if (dFwPlaza < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.02 + n * 0.05, smoothstep(1.0, 0.3, dFwPlaza) * 0.84);
  }

  // 4. Upper-Right Roller Coaster Zone gentle rise
  const dRc = Math.hypot((x - 10.6) / 7.2, (z + 8.4) / 4.8);
  if (dRc < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.32 + n * 0.12, smoothstep(1.0, 0.28, dRc) * 0.82);
  }

  // 5. Flatten Central Carousel Garden, Fantasy Ride Street, Food Street, Shopping Lane
  const dCenter = Math.hypot((x - 0.5) / 11.2, (z - 0.8) / 7.4);
  if (dCenter < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.76 + n * 0.04, smoothstep(1.0, 0.3, dCenter) * 0.9);
  }

  // 6. Front-Centre Grand Carnival Entrance & Arrival Boulevard
  const dEnt = Math.hypot(x / 5.6, (z - 11.2) / 5.2);
  if (dEnt < 1.0 && mask > 0.0) {
    y = THREE.MathUtils.lerp(y, 1.32, smoothstep(1.0, 0.25, dEnt) * 0.88);
  }

  // 7. Far-Right Fun Games Arena waterfront peninsula
  const dGames = Math.hypot((x - 16.4) / 5.2, (z - 5.4) / 4.6);
  if (dGames < 1.0 && mask > 0.0) {
    y = THREE.MathUtils.lerp(y, 1.52, smoothstep(1.0, 0.28, dGames) * 0.86);
  }

  // Paved carnival walkways & central circular plaza ring
  const distCarousel = Math.hypot(x - 0.6, z - 0.8);
  const isCarouselRing = distCarousel < 4.8;
  const isMainAvenue = Math.abs(x - 0.2) < 1.45 && z > 1.2 && z < 16.5;
  const isCrossStreet =
    (Math.abs(z - 0.2 + Math.sin(x * 0.22) * 0.8) < 1.15 && x > -13.5 && x < 12.5) ||
    (Math.abs(z - 4.6) < 0.95 && x > 2.2 && x < 13.5);
  const isNorthWalk = Math.abs(x + 4.0) < 1.0 && z > -9.2 && z < 0.8;

  const isPlaza = isCarouselRing || Math.hypot(x - 16.4, z - 5.4) < 3.6 || Math.hypot(x + 14.2, z - 2.4) < 3.5;
  const isRoad = isMainAvenue || isCrossStreet || isNorthWalk;

  return { y, mask, isPlaza, isRoad };
}

/**
 * Magical Twilight-Sunset Sky Dome Shader for Dream Carnival
 * Deep starry royal indigo zenith -> dreamy magenta-violet dusk -> warm golden-peach sunset horizon.
 */
function createCarnivalTwilightSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x10133a) },
      uMidSky: { value: new THREE.Color(0x522a6e) },
      uSunsetBand: { value: new THREE.Color(0xd86b7a) },
      uHorizon: { value: new THREE.Color(0xf8a46c) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.14, -0.88).normalize() },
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
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uSunsetBand;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uSunsetBand, smoothstep(0.0, 0.16, h));
        col = mix(col, uMidSky, smoothstep(0.12, 0.42, h));
        col = mix(col, uZenith, smoothstep(0.34, 0.82, h));

        // Warm twilight sunset afterglow along the northern horizon
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.68, 0.48) * pow(sunDot, 7.0) * 0.46;
        col += vec3(1.0, 0.88, 0.68) * pow(sunDot, 52.0) * 0.42;

        // Subtle twinkling twilight stars in upper sky
        vec3 cell = floor(d * 185.0);
        float rnd = hash31(cell);
        if (rnd > 0.992 && h > 0.18) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + rnd * 90.0);
          col += vec3(1.0, 0.95, 0.88) * smoothstep(0.18, 0.48, h) * twinkle * 0.85;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Shimmering Twilight Coastal Ocean Shader tailored to Dream Carnival
 * Deep twilight sapphire ocean + luminous turquoise harbour shallows + warm carnival light reflections.
 */
function createCarnivalOceanShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.24, -0.86).normalize() },
      uDeepColor: { value: new THREE.Color(0x071d48) },
      uMidColor: { value: new THREE.Color(0x0d528a) },
      uTurquoise: { value: new THREE.Color(0x18d6e2) },
      uFoamColor: { value: new THREE.Color(0xebfaff) },
      uHorizonColor: { value: new THREE.Color(0x4c3468) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.28 + wp.z * 0.20 + uTime * 1.35) * 0.068;
        float w2 = cos(wp.x * 0.46 - wp.z * 0.36 + uTime * 1.85) * 0.04;
        wp.y += w1 + w2;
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
        vec2 q = vec2((p.x + 0.6) / 19.8, (p.y + 0.6) / 13.6);
        float d = (length(q) - 1.0) * 15.8;
        d = min(d, length((p - vec2(-17.5, -5.8)) / vec2(5.4, 4.8)) * 4.6 - 4.2);
        d = min(d, length((p - vec2(16.6, 5.4)) / vec2(5.8, 5.0)) * 4.8 - 4.4);
        d = min(d, length((p - vec2(0.0, 11.8)) / vec2(5.6, 5.8)) * 4.8 - 4.2);
        // Carve SW & SE coves
        float dSw = length((p - vec2(-9.8, 10.6)) / vec2(5.6, 4.4));
        if (dSw < 1.0) d += (1.0 - dSw) * 4.8;
        float dSe = length((p - vec2(9.6, 11.4)) / vec2(5.0, 4.2));
        if (dSe < 1.0) d += (1.0 - dSe) * 4.8;
        return d;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distFromCenter = length(p);
        float coastD = approxCoastDist(p);

        vec2 uv1 = p * 0.28 + vec2(uTime * 0.08, -uTime * 0.055);
        vec2 uv2 = p * 0.52 + vec2(-uTime * 0.10, uTime * 0.08);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float ripple = n1 * 0.58 + n2 * 0.42;

        float eps = 0.16;
        float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) * 0.65 + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.35;
        float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) * 0.65 + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.35;
        vec3 N = normalize(vec3(-nx * 3.0, 1.0, -nz * 3.0));
        vec3 V = normalize(cameraPosition - vWorldPos);

        float shallow = 1.0 - smoothstep(-0.6, 10.0, coastD);
        float deepMask = smoothstep(24.0, 84.0, distFromCenter);
        vec3 col = mix(uMidColor, uDeepColor, deepMask);
        col = mix(col, uTurquoise, shallow * (0.64 + 0.22 * ripple));

        // Subtle shimmering carnival light reflections on nearby harbour water
        float carnivalGlow = exp(-max(coastD, 0.0) * 0.24) * (0.4 + 0.6 * ripple);
        vec3 warmNeon = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.42, 0.82), 0.35 + 0.35 * sin(p.x * 0.22 + uTime));
        col += warmNeon * carnivalGlow * 0.28;

        // Lacy breaking shoreline surf
        float waveBand = sin(coastD * 3.8 - uTime * 2.4 + n2 * 4.0) * 0.5 + 0.5;
        float innerFoam = (1.0 - smoothstep(-0.25, 1.0, coastD)) * smoothstep(0.32, 0.78, n2 + 0.18);
        float surfLine = smoothstep(0.6, 1.6, coastD) * (1.0 - smoothstep(1.6, 3.0, coastD))
          * pow(waveBand, 3.2) * smoothstep(0.42, 0.78, n1);
        float foam = clamp(innerFoam * 0.74 + surfLine * 0.48, 0.0, 0.84);
        col = mix(col, uFoamColor, foam);

        // Fresnel twilight magenta-amber sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 skyRefl = mix(vec3(0.34, 0.24, 0.54), vec3(0.98, 0.62, 0.48), 0.45);
        col = mix(col, skyRefl, fresnel * 0.42);

        // Sunset & twilight specular shimmer
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 76.0);
        float glint = pow(max(dot(N, H), 0.0), 210.0) * smoothstep(0.42, 0.76, n2);
        col += vec3(1.0, 0.82, 0.64) * (spec * 0.38 + glint * 1.1);

        float horizonFade = smoothstep(70.0, 140.0, distFromCenter);
        col = mix(col, uHorizonColor, horizonFade * 0.9);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Reusable festive carnival pavilion/booth with striped tent roof, warm illuminated interior & corner posts
 */
function createCarnivalStall(
  w: number,
  h: number,
  d: number,
  tentMat: THREE.Material,
  wallMat: THREE.Material,
  goldMat: THREE.Material,
  glowHex = 0xffd27a
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  base.position.y = h * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Warm illuminated storefront window
  addWarmGlowBox(g, w * 0.72, h * 0.48, d + 0.04, 0, h * 0.52, 0, glowHex, 1.35);
  addWarmGlowBox(g, w + 0.04, h * 0.48, d * 0.62, 0, h * 0.52, 0, glowHex, 1.2);

  // Pitched striped circus canopy roof
  const roofH = Math.max(w, d) * 0.58;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.88, roofH, 8), tentMat);
  roof.position.y = h + roofH * 0.45;
  roof.scale.set(w / Math.max(w, d) * 1.04, 1, d / Math.max(w, d) * 1.04);
  roof.castShadow = true;
  g.add(roof);

  // Golden finial spire
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), goldMat);
  finial.position.y = h + roofH * 0.94;
  g.add(finial);

  return g;
}

/**
 * Luxury white harbour yacht (for Dream Carnival SW harbour pier & cruising bay)
 */
function createHarbourYacht(scale = 1, withWake = false, wakeTex?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.22, metalness: 0.14 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1a3868, roughness: 0.3, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x10243e, roughness: 0.08, metalness: 0.75 });
  const warmMat = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffb848, emissiveIntensity: 1.8 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 2.7), hullMat);
  hull.position.y = 0.19;
  hull.castShadow = true;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.9, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.22, 1.72);
  g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 2.4), navyMat);
  stripe.position.set(0, 0.24, 0);
  g.add(stripe);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 1.35), hullMat);
  cabin.position.set(0, 0.55, -0.15);
  g.add(cabin);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.82), glassMat);
  bridge.position.set(0, 0.6, 0.08);
  g.add(bridge);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), warmMat);
  lamp.position.set(0, 0.56, -0.95);
  g.add(lamp);

  if (withWake && wakeTex) {
    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 4.4),
      new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, opacity: 0.68, depthWrite: false })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.05, -3.2);
    g.add(wake);
  }
  g.scale.setScalar(scale);
  return g;
}

// ==================== MAIN DREAM CARNIVAL 3D WORLD MAP BUILDER ====================

export function buildDreamCarnivalWorldMap(textures: DreamCarnivalTextures): WorldMapSceneHandle {
  const { volcanicCliffTex, grassTex, sandTex, woodTex, palaceTex, cloudTex } = textures;

  const group = new THREE.Group();
  group.name = 'DreamCarnivalWorldMapGroup';

  const defaultCameraPosition = new THREE.Vector3(0.4, 22.8, 34.8);
  const defaultCameraTarget = new THREE.Vector3(0.0, 1.6, -0.4);
  const portraitCameraPosition = new THREE.Vector3(0.4, 31.2, 43.0);

  const softGlowTex = createSoftGlowSpriteTexture();
  const wakeTex = createBoatWakeTexture();
  const waterfallMat = createWaterfallShader();
  const portalRingMat = createPortalRingShader();

  // 1. Magical Twilight-Sunset Sky Dome with Twinkling Stars
  const skyMat = createCarnivalTwilightSkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(172, 40, 26), skyMat);
  group.add(skyDome);

  // 2. Shimmering Twilight Coastal Ocean
  const oceanMat = createCarnivalOceanShader();
  const oceanGeo = new THREE.PlaneGeometry(300, 300, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0.0;
  ocean.receiveShadow = true;
  group.add(ocean);

  // 3. High-Resolution Sculpted Dream Carnival Island Terrain
  const segX = 140;
  const segZ = 112;
  const widthX = 52;
  const depthZ = 42;
  const terrainGeo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cGrass = new THREE.Color(0x286e3e);
  const cGrassBright = new THREE.Color(0x40944c);
  const cRock = new THREE.Color(0x7c747a);
  const cRockDark = new THREE.Color(0x4c4652);
  const cPlaza = new THREE.Color(0xe6d2b6);
  const cRoad = new THREE.Color(0xd2bfa4);
  const cShoal = new THREE.Color(0x1ac8d6);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const sample = sampleCarnivalHeight(vx, vz);
    posAttr.setY(i, sample.y);

    const n = hashNoise(vx * 0.72, vz * 0.72);
    if (sample.y < -0.05) {
      tmpCol.copy(cRoad).lerp(cShoal, clamp01(-sample.y * 0.85));
    } else if (sample.isPlaza && sample.y < 3.4) {
      tmpCol.copy(cPlaza);
    } else if (sample.isRoad && sample.y < 3.2) {
      tmpCol.copy(cRoad);
    } else if (sample.y > 3.2 || (sample.mask < 0.16 && sample.y > 0.65)) {
      const rockBlend = clamp01((sample.y - 2.6) * 0.4 + (n > 0.05 ? 0.25 : 0));
      tmpCol.copy(cRock).lerp(cRockDark, clamp01(n * 0.45 + 0.25)).lerp(cGrass, (1 - rockBlend) * 0.32);
    } else {
      tmpCol.copy(cGrass).lerp(cGrassBright, clamp01(0.5 + n * 0.6));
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

  // Shared PBR Carnival Materials
  const rockTex = configureTileTex(volcanicCliffTex, 1.8, 1.8);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const woodTexTiled = configureTileTex(woodTex, 2.4, 1.2);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTexTiled, color: 0xdcb88e, roughness: 0.76 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: palaceTex, color: 0xeee0cc, roughness: 0.66 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xfff0dc, roughness: 0.56 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: 0xffa828,
    emissiveIntensity: 0.55,
    roughness: 0.26,
    metalness: 0.72,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d2,
    emissive: 0xffbe48,
    emissiveIntensity: 2.3,
    roughness: 0.16,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xff8ce0,
    emissive: 0xff3ab8,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x8ef2ff,
    emissive: 0x2ed8ff,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  const neonPurpleMat = new THREE.MeshStandardMaterial({
    color: 0xc298ff,
    emissive: 0x8a44ff,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: 0xd42c44, roughness: 0.45, metalness: 0.12 });
  const blueRoofMat = new THREE.MeshStandardMaterial({ color: 0x2c56b8, roughness: 0.42, metalness: 0.18 });

  const redStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#d82c44', '#fff3dc'),
    roughness: 0.54,
  });
  const purpleStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#7834c8', '#ffe48a'),
    roughness: 0.54,
  });
  const tealStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#18a4c4', '#fff2d8'),
    roughness: 0.54,
  });
  const roseStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#e64892', '#fff0d8'),
    roughness: 0.54,
  });

  const foliage = new TropicalFoliageBatcher();
  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMist = (x: number, y: number, z: number, scale = 2.4) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xd6f6ff,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.65, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.8 + z * 0.5 });
  };

  // Helper to place warm streetlamps along carnival walkways
  const addLampPost = (x: number, z: number, height = 1.25) => {
    const hy = sampleCarnivalHeight(x, z).y;
    if (hy < 0.2) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, height, 5), goldMat);
    pole.position.set(x, hy + height * 0.5, z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    bulb.position.set(x, hy + height + 0.06, z);
    group.add(bulb);
  };

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- SUBLOCATION 1: GRAND CARNIVAL ENTRANCE (Front-Centre Harbour) ---
  const entGroup = new THREE.Group();
  const entY = sampleCarnivalHeight(0, 11.2).y;
  entGroup.position.set(0, entY - 0.05, 11.2);

  // Grand central arched gateway
  const archLeftPier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 1.15), stoneMat);
  archLeftPier.position.set(-2.2, 1.4, 0);
  archLeftPier.castShadow = true;
  entGroup.add(archLeftPier);

  const archRightPier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 1.15), stoneMat);
  archRightPier.position.set(2.2, 1.4, 0);
  archRightPier.castShadow = true;
  entGroup.add(archRightPier);

  // Curved arched bridge span over the grand entrance
  const mainArch = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.34, 8, 22, Math.PI), stoneMat);
  mainArch.position.set(0, 1.9, 0);
  mainArch.castShadow = true;
  entGroup.add(mainArch);

  // Illuminated "DREAM CARNIVAL" banner above the arch
  const entranceBannerTex = createNeonSignTexture('DREAM CARNIVAL', '#b81d38', '#ffd86b', '#fff8e2');
  const entranceBanner = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 1.05, 0.24),
    new THREE.MeshStandardMaterial({
      map: entranceBannerTex,
      emissiveMap: entranceBannerTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
      roughness: 0.28,
    })
  );
  entranceBanner.position.set(0, 3.65, 0.16);
  entGroup.add(entranceBanner);

  // 4 Fairytale Spire Towers framing the Grand Entrance (2 tall inner, 2 outer)
  const spireSpecs: Array<[number, number, number, boolean]> = [
    [-2.2, 3.4, 0.56, true],
    [2.2, 3.4, 0.56, true],
    [-4.3, 2.5, 0.46, false],
    [4.3, 2.5, 0.46, false],
  ];
  for (const [tx, th, tr, isRed] of spireSpecs) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.88, tr, th, 8), stoneMat);
    tower.position.set(tx, th * 0.5, 0);
    tower.castShadow = true;
    entGroup.add(tower);
    addWarmGlowBox(entGroup, tr * 0.7, th * 0.26, tr * 2.04, tx, th * 0.62, 0, 0xffd278, 1.4);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(tr * 1.18, th * 0.52, 8), isRed ? redRoofMat : blueRoofMat);
    roof.position.set(tx, th + th * 0.25, 0);
    roof.castShadow = true;
    entGroup.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), goldMat);
    finial.position.set(tx, th + th * 0.54, 0);
    entGroup.add(finial);
  }
  // Flanking side arches connecting inner & outer towers
  for (const sx of [-3.25, 3.25]) {
    const sideArch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.2, 6, 14, Math.PI), stoneMat);
    sideArch.position.set(sx, 1.35, 0);
    entGroup.add(sideArch);
  }
  // Fairy bulbs along main arch
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), warmLampMat);
    bulb.position.set(Math.cos(a) * 2.2, 1.9 + Math.sin(a) * 2.2, 0.36);
    entGroup.add(bulb);
  }

  // Twin glowing turquoise fountains flanking the front entrance plaza
  for (const fx of [-5.2, 5.2]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.34, 14), stoneMat);
    basin.position.set(fx, 0.16, 1.5);
    entGroup.add(basin);
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 0.98, 0.08, 14),
      new THREE.MeshStandardMaterial({
        color: 0x38ecff,
        emissive: 0x18c4e8,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      })
    );
    pool.position.set(fx, 0.34, 1.5);
    entGroup.add(pool);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 8), neonCyanMat);
    jet.position.set(fx, 0.85, 1.5);
    entGroup.add(jet);
  }
  group.add(entGroup);

  // SW Wooden Pier & Moored Luxury Yacht + SE Waterfront Lantern Pavilion
  const swPier = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 1.2), woodMat);
  swPier.position.set(-11.8, 0.36, 12.2);
  swPier.rotation.y = 0.24;
  swPier.castShadow = true;
  group.add(swPier);
  for (let i = 0; i < 4; i++) {
    const lx = -13.4 + i * 1.1;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 5), woodMat);
    post.position.set(lx, 0.68, 12.6 - i * 0.25);
    group.add(post);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), warmLampMat);
    orb.position.set(lx, 1.04, 12.6 - i * 0.25);
    group.add(orb);
  }
  const mooredYacht = createHarbourYacht(1.05, false);
  mooredYacht.position.set(-14.6, 0.04, 13.8);
  mooredYacht.rotation.y = 0.85;
  group.add(mooredYacht);

  // SE Waterfront Pavilion near entrance
  const sePav = createCarnivalStall(1.8, 1.05, 1.6, redRoofMat, woodMat, goldMat, 0xffc864);
  sePav.position.set(8.2, 0.35, 13.2);
  group.add(sePav);
  const seDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 2.4), woodMat);
  seDeck.position.set(8.2, 0.26, 13.2);
  group.add(seDeck);

  // Arched Stone Bridges spanning the coves & canals (matching reference)
  group.add(createArchedStoneBridge(new THREE.Vector3(-4.8, 1.15, 9.6), new THREE.Vector3(-11.2, 1.55, 6.2), 1.4, palaceTex));
  group.add(createArchedStoneBridge(new THREE.Vector3(5.2, 1.15, 9.4), new THREE.Vector3(12.2, 1.35, 6.8), 1.4, palaceTex));
  group.add(createArchedStoneBridge(new THREE.Vector3(14.6, 1.5, 1.6), new THREE.Vector3(19.6, 1.55, -2.6), 1.6, palaceTex));
  group.add(createArchedStoneBridge(new THREE.Vector3(-2.8, 1.65, -10.8), new THREE.Vector3(3.2, 1.8, -10.4), 1.25, palaceTex));

  // --- SUBLOCATION 2: FERRIS WHEEL PLAZA (Upper-Left Overlooking Water) ---
  const ferrisGroup = new THREE.Group();
  const ferrisY = sampleCarnivalHeight(-8.2, -9.2).y;
  ferrisGroup.position.set(-8.2, ferrisY - 0.05, -9.2);

  // Plaza circular base pad
  const ferrisPad = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.34, 24), stoneMat);
  ferrisPad.position.y = 0.17;
  ferrisPad.receiveShadow = true;
  ferrisGroup.add(ferrisPad);

  const wheelRadius = 4.65;
  const hubHeight = 5.45;

  // Heavy A-frame steel support towers
  for (const sz of [-0.95, 0.95]) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 6.0, 6), stoneMat);
      leg.position.set(sx * 1.35, hubHeight * 0.5, sz);
      leg.rotation.z = sx * 0.24;
      leg.castShadow = true;
      ferrisGroup.add(leg);
    }
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.2, 10), goldMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, hubHeight, 0);
  ferrisGroup.add(axle);

  // Rotating Ferris wheel assembly
  const ferrisWheelRot = new THREE.Group();
  ferrisWheelRot.position.set(0, hubHeight, 0);
  ferrisGroup.add(ferrisWheelRot);

  // Dual glowing neon pink & electric cyan rims
  for (const [rz, mat] of [
    [-0.55, neonPinkMat],
    [0.55, neonPinkMat],
    [0.0, neonCyanMat],
  ] as const) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.11, 8, 40), mat);
    outerRim.position.z = rz;
    ferrisWheelRot.add(outerRim);
  }
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.62, 0.075, 6, 32), neonCyanMat);
  ferrisWheelRot.add(innerRim);

  // Glowing radial spokes + upright-hanging passenger gondolas
  const ferrisGondolas: THREE.Group[] = [];
  const gondolaCount = 16;
  const gondolaColors = [0xff54b8, 0x4ae4ff, 0xffd25a, 0xa868ff];
  for (let i = 0; i < gondolaCount; i++) {
    const a = (i / gondolaCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, wheelRadius * 2, 5),
      i % 2 === 0 ? neonCyanMat : neonPinkMat
    );
    spoke.rotation.z = a;
    ferrisWheelRot.add(spoke);

    const gond = new THREE.Group();
    gond.position.set(Math.cos(a) * wheelRadius, Math.sin(a) * wheelRadius, 0);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.62, 0.72),
      new THREE.MeshStandardMaterial({
        color: gondolaColors[i % gondolaColors.length],
        emissive: gondolaColors[i % gondolaColors.length],
        emissiveIntensity: 0.95,
        roughness: 0.3,
      })
    );
    cabin.position.y = -0.34;
    gond.add(cabin);
    ferrisWheelRot.add(gond);
    ferrisGondolas.push(gond);
  }

  // Central illuminated "DREAM CARNIVAL" wheel hub medallion (upright disc facing front)
  const hubSignTex = createNeonSignTexture('DREAM', '#34165c', '#ff62c8', '#ffffff', 'CARNIVAL');
  const hubMedallionBack = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.38, 0.24, 24),
    new THREE.MeshStandardMaterial({ color: 0x34165c, roughness: 0.35 })
  );
  hubMedallionBack.rotation.x = Math.PI / 2;
  hubMedallionBack.position.set(0, hubHeight, 0.78);
  ferrisGroup.add(hubMedallionBack);
  const hubMedallion = new THREE.Mesh(
    new THREE.CircleGeometry(1.34, 24),
    new THREE.MeshStandardMaterial({
      map: hubSignTex,
      emissiveMap: hubSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.0,
    })
  );
  hubMedallion.position.set(0, hubHeight, 0.92);
  ferrisGroup.add(hubMedallion);

  // Surrounding festive plaza booths & glowing fantasy spire
  const fwSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 3.6, 8), neonPurpleMat);
  fwSpire.position.set(4.5, 1.8, 0.6);
  ferrisGroup.add(fwSpire);
  const fwTopStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
  fwTopStar.position.set(4.5, 3.9, 0.6);
  ferrisGroup.add(fwTopStar);
  group.add(ferrisGroup);

  // --- SUBLOCATION 3: ROLLER COASTER ZONE (Upper-Right with SKY THRILL sign) ---
  const rcGroup = new THREE.Group();
  const rcY = sampleCarnivalHeight(10.4, -8.4).y;
  rcGroup.position.set(10.4, rcY - 0.1, -8.4);

  // Sweeping closed-loop 3D roller coaster spline with high hills & vertical loop
  const rcPoints = [
    new THREE.Vector3(-6.2, 1.2, 2.2),
    new THREE.Vector3(-4.6, 5.4, -1.6),
    new THREE.Vector3(-1.4, 7.6, -2.6),
    new THREE.Vector3(1.2, 3.4, -0.4),
    // Vertical thrill loop
    new THREE.Vector3(2.4, 5.2, -1.2),
    new THREE.Vector3(3.2, 7.8, -1.8),
    new THREE.Vector3(4.6, 5.8, -2.0),
    new THREE.Vector3(5.8, 2.2, 0.8),
    new THREE.Vector3(4.4, 4.6, 3.4),
    new THREE.Vector3(1.2, 2.0, 3.6),
    new THREE.Vector3(-3.2, 1.4, 3.2),
  ];
  const rcCurve = new THREE.CatmullRomCurve3(rcPoints, true, 'catmullrom', 0.45);
  const rcRailMat = new THREE.MeshStandardMaterial({
    color: 0xe62c3c,
    emissive: 0x8a1220,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.55,
  });
  const rcGoldRailMat = new THREE.MeshStandardMaterial({
    color: 0xffd260,
    emissive: 0xffaa28,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.7,
  });

  const mainTrack = new THREE.Mesh(new THREE.TubeGeometry(rcCurve, 110, 0.22, 8, true), rcRailMat);
  mainTrack.castShadow = true;
  rcGroup.add(mainTrack);

  // Secondary golden glowing accent rail offset slightly above
  const upperPts = rcCurve.getPoints(72).map((p) => new THREE.Vector3(p.x, p.y + 0.28, p.z));
  const upperCurve = new THREE.CatmullRomCurve3(upperPts, true);
  rcGroup.add(new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 90, 0.08, 6, true), rcGoldRailMat));

  // Steel support columns grounded cleanly to terrain
  const supportMat = new THREE.MeshStandardMaterial({ color: 0xdfd8e8, roughness: 0.5, metalness: 0.4 });
  for (let i = 0; i < 22; i++) {
    const pt = rcCurve.getPointAt(i / 22);
    if (pt.y > 0.6) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, pt.y + 0.5, 6), supportMat);
      col.position.set(pt.x, (pt.y - 0.5) * 0.5, pt.z);
      rcGroup.add(col);
    }
  }

  // Animated illuminated roller coaster train (4 linked glowing cars)
  const coasterCars: THREE.Group[] = [];
  const carColors = [0xff4258, 0xffc842, 0x42d8ff, 0xff54c4];
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.34, 0.72),
      new THREE.MeshStandardMaterial({
        color: carColors[i],
        emissive: carColors[i],
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    car.add(body);
    rcGroup.add(car);
    coasterCars.push(car);
  }

  // Illuminated "SKY THRILL" neon entrance arch
  const skyThrillTex = createNeonSignTexture('SKY THRILL', '#162c84', '#4ae8ff', '#ffffff');
  const skyThrillSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.95, 0.22),
    new THREE.MeshStandardMaterial({
      map: skyThrillTex,
      emissiveMap: skyThrillTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.0,
    })
  );
  skyThrillSign.position.set(-3.2, 2.35, 3.8);
  skyThrillSign.rotation.y = -0.18;
  rcGroup.add(skyThrillSign);
  for (const sx of [-4.4, -2.0]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.4, 6), goldMat);
    pillar.position.set(sx, 1.2, 3.8);
    rcGroup.add(pillar);
  }
  group.add(rcGroup);

  // --- SUBLOCATION 4: CAROUSEL GARDEN (Central Circular Royal Plaza) ---
  const carGroup = new THREE.Group();
  const carY = sampleCarnivalHeight(0.6, 0.8).y;
  carGroup.position.set(0.6, carY - 0.05, 0.8);

  // Concentric circular flowerbeds & stone plaza steps
  const outerGardenRing = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.42, 8, 32), new THREE.MeshStandardMaterial({ color: 0x2f8844, roughness: 0.82 }));
  outerGardenRing.rotation.x = Math.PI / 2;
  outerGardenRing.position.y = 0.14;
  carGroup.add(outerGardenRing);

  // Colourful flower blossoms around the circular garden ring
  const flowerColors = [0xff5ea8, 0xffd254, 0xc26eff, 0xff7c54];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 5),
      new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        emissive: flowerColors[i % flowerColors.length],
        emissiveIntensity: 0.28,
        roughness: 0.65,
      })
    );
    fl.position.set(Math.cos(a) * 4.1, 0.42, Math.sin(a) * 4.1);
    fl.scale.set(1.2, 0.65, 1.2);
    carGroup.add(fl);
  }

  // Stepped golden carousel base platform
  const carBase = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.1, 0.45, 24), stoneMat);
  carBase.position.y = 0.22;
  carBase.receiveShadow = true;
  carGroup.add(carBase);

  // Rotating Carousel Core (columns, horses, canopy, bulbs)
  const carouselRot = new THREE.Group();
  carGroup.add(carouselRot);

  const carCore = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.9, 2.2, 12), goldMat);
  carCore.position.y = 1.5;
  carouselRot.add(carCore);

  const horseMat = new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xffd898, emissiveIntensity: 0.35, roughness: 0.3 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 2.05;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.25, 6), goldMat);
    pole.position.set(Math.cos(a) * r, 1.55, Math.sin(a) * r);
    carouselRot.add(pole);

    const horse = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.62), horseMat);
    horse.position.set(Math.cos(a) * r, 1.25 + (i % 2 === 0 ? 0.16 : -0.1), Math.sin(a) * r);
    horse.rotation.y = -a;
    carouselRot.add(horse);
  }

  const carCanopy = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.75, 16), redStripeMat);
  carCanopy.position.y = 3.5;
  carCanopy.castShadow = true;
  carouselRot.add(carCanopy);

  const carCrown = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), goldMat);
  carCrown.position.y = 4.45;
  carouselRot.add(carCrown);

  // Warm rim bulbs around carousel canopy edge
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), warmLampMat);
    bulb.position.set(Math.cos(a) * 3.02, 2.66, Math.sin(a) * 3.02);
    carouselRot.add(bulb);
  }
  group.add(carGroup);

  // --- SUBLOCATION 5: FANTASY RIDE STREET (Left-Mid Colourful Rides & Glowing Arches) ---
  const fantasyGroup = new THREE.Group();
  const fanY = sampleCarnivalHeight(-6.8, -0.2).y;
  fantasyGroup.position.set(-6.8, fanY - 0.05, -0.2);

  // Spinning mini fantasy swing ride
  const swingRideRot = new THREE.Group();
  swingRideRot.position.set(-0.4, 0, -2.2);
  const swingPole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.5, 8), goldMat);
  swingPole.position.y = 1.25;
  swingRideRot.add(swingPole);
  const swingTop = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.85, 10), purpleStripeMat);
  swingTop.position.y = 2.75;
  swingRideRot.add(swingTop);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), i % 2 === 0 ? neonPinkMat : neonCyanMat);
    seat.position.set(Math.cos(a) * 1.65, 1.25, Math.sin(a) * 1.65);
    swingRideRot.add(seat);
  }
  fantasyGroup.add(swingRideRot);

  // Colourful striped fantasy pavilions lining the street
  const fanStalls: Array<[number, number, THREE.Material, number]> = [
    [-2.4, 2.0, roseStripeMat, 0xff94d8],
    [1.4, -2.8, tealStripeMat, 0x62e8ff],
    [0.8, 2.6, purpleStripeMat, 0xc88cff],
    [-2.8, -1.6, redStripeMat, 0xffcc68],
  ];
  for (const [sx, sz, tMat, glow] of fanStalls) {
    const st = createCarnivalStall(1.5, 1.1, 1.4, tMat, creamWallMat, goldMat, glow);
    st.position.set(sx, 0, sz);
    st.rotation.y = sx * 0.2;
    fantasyGroup.add(st);
  }

  // Glowing neon arches spanning Fantasy Ride Street
  for (const ax of [-2.2, 0.4, 2.6]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 6, 16, Math.PI), ax === 0.4 ? neonPinkMat : neonPurpleMat);
    arch.position.set(ax, 0.2, 0.3);
    arch.rotation.y = Math.PI * 0.42;
    fantasyGroup.add(arch);
  }
  group.add(fantasyGroup);

  // --- SUBLOCATION 6: FESTIVAL STAGE (Left-Side Open-Air Concert Arena) ---
  const stageGroup = new THREE.Group();
  const stgY = sampleCarnivalHeight(-14.2, 2.4).y;
  stageGroup.position.set(-14.2, stgY - 0.05, 2.4);
  stageGroup.rotation.y = 0.52;

  // Stage platform
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.65, 3.2), stoneMat);
  stageDeck.position.set(0, 0.32, -1.2);
  stageDeck.castShadow = true;
  stageDeck.receiveShadow = true;
  stageGroup.add(stageDeck);

  // Curved illuminated concert shell arch
  const stageShell = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.65, 3.0, 18, 1, true, 0, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x261c54,
      emissive: 0x3b2288,
      emissiveIntensity: 0.7,
      roughness: 0.35,
      side: THREE.DoubleSide,
    })
  );
  stageShell.rotation.z = Math.PI / 2;
  stageShell.rotation.y = Math.PI / 2;
  stageShell.position.set(0, 0.65, -1.2);
  stageGroup.add(stageShell);

  // Glowing purple/cyan stage backdrop & truss arch
  const stageRim = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.14, 8, 22, Math.PI), neonPurpleMat);
  stageRim.position.set(0, 0.65, 0.3);
  stageGroup.add(stageRim);
  addWarmGlowBox(stageGroup, 3.8, 1.8, 0.18, 0, 1.65, -2.4, 0x6288ff, 1.85);

  // Twin side concert video screens
  for (const sx of [-3.3, 3.3]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.8, 0.18), stoneMat);
    frame.position.set(sx, 1.6, 0.2);
    stageGroup.add(frame);
    addWarmGlowBox(stageGroup, 0.96, 1.48, 0.22, sx, 1.6, 0.2, sx < 0 ? 0xc068ff : 0x4ae4ff, 1.6);
  }

  // Animated purple/cyan stage spotlight beams
  const stageBeams: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 3.6, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x8e54ff : 0x3ce8ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.set(-1.5 + i * 1.0, 2.4, -0.4);
    beam.rotation.x = 0.42;
    stageGroup.add(beam);
    stageBeams.push(beam);
  }

  // Audience gathering plaza with glowing festival crowd clusters
  const plazaFloor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.16, 18), stoneMat);
  plazaFloor.position.set(0, 0.08, 2.4);
  stageGroup.add(plazaFloor);
  for (let i = 0; i < 18; i++) {
    const r = 1.0 + (i % 4) * 0.62;
    const a = ((i / 18) - 0.5) * 2.1;
    const guest = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.24, 4, 5),
      new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xff94cc : i % 3 === 1 ? 0x84d8ff : 0xffe094,
        roughness: 0.65,
      })
    );
    guest.position.set(Math.sin(a) * r * 1.25, 0.34, 1.4 + Math.cos(a) * r * 0.85);
    stageGroup.add(guest);
  }
  group.add(stageGroup);

  // --- SUBLOCATION 7: FOOD AND REFRESHMENT STREET (Right-Mid Dining & Stalls) ---
  const foodGroup = new THREE.Group();
  const foodY = sampleCarnivalHeight(8.4, -1.2).y;
  foodGroup.position.set(8.4, foodY - 0.05, -1.2);

  const foodStallSpecs: Array<[number, number, THREE.Material]> = [
    [-2.4, -1.6, redStripeMat],
    [0.2, -1.8, tealStripeMat],
    [2.8, -1.4, roseStripeMat],
    [-1.4, 1.8, purpleStripeMat],
    [1.8, 1.7, redStripeMat],
  ];
  for (const [fx, fz, mat] of foodStallSpecs) {
    const st = createCarnivalStall(1.55, 1.05, 1.35, mat, creamWallMat, goldMat, 0xffb858);
    st.position.set(fx, 0, fz);
    foodGroup.add(st);
  }
  // Illuminated "GOOD FOOD" signboard
  const foodSignTex = createNeonSignTexture('GOOD FOOD', '#9c2648', '#ffcf5c', '#fff6dc');
  const foodSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.72, 0.16),
    new THREE.MeshStandardMaterial({
      map: foodSignTex,
      emissiveMap: foodSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
    })
  );
  foodSign.position.set(2.2, 2.25, -1.4);
  foodGroup.add(foodSign);

  // Outdoor dining tables with warm glowing lanterns
  for (const [tx, tz] of [[-1.2, 0.1], [0.4, 0.2], [2.0, 0.1], [-2.6, 0.3]]) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.42, 8), woodMat);
    tbl.position.set(tx, 0.21, tz);
    foodGroup.add(tbl);
    const lmp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), warmLampMat);
    lmp.position.set(tx, 0.48, tz);
    foodGroup.add(lmp);
  }
  group.add(foodGroup);

  // --- SUBLOCATION 8: CARNIVAL SHOPPING LANE (Lower-Right Boutique Street) ---
  const shopGroup = new THREE.Group();
  const shopY = sampleCarnivalHeight(8.6, 4.6).y;
  shopGroup.position.set(8.6, shopY - 0.05, 4.6);

  const shopSpecs: Array<[number, number, THREE.Material, number]> = [
    [-2.4, -0.8, purpleStripeMat, 0xf698ff],
    [0.0, -1.0, roseStripeMat, 0xffd078],
    [2.3, -0.6, tealStripeMat, 0x7ae8ff],
    [-1.4, 1.6, redStripeMat, 0xffd274],
    [1.4, 1.5, purpleStripeMat, 0xff9ad8],
  ];
  for (const [sx, sz, tMat, glow] of shopSpecs) {
    const boutique = createCarnivalStall(1.5, 1.15, 1.35, tMat, creamWallMat, goldMat, glow);
    boutique.position.set(sx, 0, sz);
    shopGroup.add(boutique);
  }

  // Illuminated "SHOP" marquee
  const shopSignTex = createNeonSignTexture('SHOP', '#6e2298', '#ff8ce0', '#fff4cc');
  const shopSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.68, 0.16),
    new THREE.MeshStandardMaterial({
      map: shopSignTex,
      emissiveMap: shopSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
    })
  );
  shopSign.position.set(0.0, 2.35, -0.8);
  shopGroup.add(shopSign);
  group.add(shopGroup);

  // --- SUBLOCATION 9: FUN GAMES ARENA (Far-Right Waterfront Peninsula) ---
  const gamesGroup = new THREE.Group();
  const gamesY = sampleCarnivalHeight(16.4, 5.4).y;
  gamesGroup.position.set(16.4, gamesY - 0.05, 5.4);

  const gameBooths: Array<[number, number, THREE.Material]> = [
    [-2.2, -1.8, redStripeMat],
    [0.4, -2.1, purpleStripeMat],
    [2.6, -1.4, roseStripeMat],
    [-2.4, 1.2, tealStripeMat],
  ];
  for (const [gx, gz, tMat] of gameBooths) {
    const booth = createCarnivalStall(1.65, 1.15, 1.45, tMat, creamWallMat, goldMat, 0xffd670);
    booth.position.set(gx, 0, gz);
    gamesGroup.add(booth);
  }

  // Illuminated "PLAY WIN SMILE" prize arena banner
  const gamesSignTex = createNeonSignTexture('PLAY WIN', '#c8244a', '#ffd862', '#fff8dc', 'SMILE');
  const gamesSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.85, 0.18),
    new THREE.MeshStandardMaterial({
      map: gamesSignTex,
      emissiveMap: gamesSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.0,
    })
  );
  gamesSign.position.set(0.4, 2.55, -2.0);
  gamesGroup.add(gamesSign);

  // Mini glowing carnival game ring / spinning prize platform
  const miniRing = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.8, 0.36, 18), stoneMat);
  miniRing.position.set(1.2, 0.18, 1.6);
  gamesGroup.add(miniRing);
  const miniNeon = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 6, 22), neonCyanMat);
  miniNeon.rotation.x = Math.PI / 2;
  miniNeon.position.set(1.2, 0.42, 1.6);
  gamesGroup.add(miniNeon);
  const miniCanopy = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.85, 10), redStripeMat);
  miniCanopy.position.set(1.2, 1.45, 1.6);
  gamesGroup.add(miniCanopy);
  group.add(gamesGroup);

  // Small waterfall spilling off the southern Fun Games Arena cliff
  const gamesWf = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), waterfallMat);
  gamesWf.position.set(14.8, 0.8, 9.6);
  gamesWf.rotation.y = 0.25;
  group.add(gamesWf);
  addMist(14.8, 0.25, 10.0, 2.0);

  // --- SUBLOCATION 10: FIREWORKS VIEWPOINT (Far-Left Cliffside Castle Terrace & Waterfalls) ---
  const fwGroup = new THREE.Group();
  const fwY = sampleCarnivalHeight(-17.4, -5.8).y;
  fwGroup.position.set(-17.4, fwY - 0.15, -5.8);

  // Craggy granite headland reinforcement
  const fwCrag = createSculptedCliffCluster(4.2, 4.4, 7.4, rockMat, true);
  fwCrag.position.set(-0.6, -3.4, 0.4);
  fwGroup.add(fwCrag);

  // Curved stone viewing terrace with railing & lanterns
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.42, 16), stoneMat);
  terrace.position.set(0.2, 0.2, 0.6);
  terrace.receiveShadow = true;
  fwGroup.add(terrace);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.07, 6, 24), goldMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(0.2, 0.72, 0.6);
  fwGroup.add(rail);

  // Fairytale Castle Towers on the Viewpoint
  const castleSpecs: Array<[number, number, number, number, boolean]> = [
    [-1.4, -1.2, 2.8, 0.7, true],
    [-0.2, -1.8, 3.6, 0.82, false],
    [1.1, -1.4, 2.5, 0.62, true],
  ];
  for (const [cx, cz, ch, cr, isRed] of castleSpecs) {
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.88, cr, ch, 10), stoneMat);
    keep.position.set(cx, ch * 0.5, cz);
    keep.castShadow = true;
    fwGroup.add(keep);
    addWarmGlowBox(fwGroup, cr * 0.65, ch * 0.26, cr * 2.04, cx, ch * 0.6, cz, 0xffd278, 1.5);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(cr * 1.18, ch * 0.56, 10), isRed ? redRoofMat : blueRoofMat);
    spire.position.set(cx, ch + ch * 0.26, cz);
    fwGroup.add(spire);
  }

  // Domed star-gazing lookout pavilion
  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.1, 10), stoneMat);
  domeBase.position.set(2.2, 0.55, -0.4);
  fwGroup.add(domeBase);
  const domeTop = new THREE.Mesh(new THREE.SphereGeometry(1.02, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), neonCyanMat);
  domeTop.position.set(2.2, 1.1, -0.4);
  fwGroup.add(domeTop);
  group.add(fwGroup);

  // Triple cascading western cliffside waterfalls plunging into the sea
  const wfSpecs: Array<[number, number, number, number, number, number]> = [
    [-20.4, 2.2, -3.2, 1.8, 4.6, -0.55],
    [-19.8, 1.7, 0.8, 1.6, 3.6, -0.42],
    [-17.2, 1.35, 4.8, 1.7, 2.9, -0.22],
  ];
  for (const [wx, wy, wz, ww, wh, ry] of wfSpecs) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), waterfallMat);
    wf.position.set(wx, wy, wz);
    wf.rotation.y = ry;
    group.add(wf);
    addMist(wx - 0.3, 0.35, wz + 0.5, 2.6);
  }

  // ==================== ANIMATED FIREWORKS BURSTS IN THE TWILIGHT SKY ====================

  interface FireworkBurst {
    points: THREE.Points;
    dirs: Float32Array;
    center: THREE.Vector3;
    cycleLen: number;
    phase: number;
    maxRadius: number;
  }

  const fireworks: FireworkBurst[] = [];
  const fwBurstSpecs: Array<[number, number, number, number, number, number]> = [
    [-16.4, 9.6, -9.6, 0xff72dc, 3.8, 0.0],
    [-13.4, 10.4, -10.8, 0xffe06e, 4.2, 1.4],
    [-18.6, 8.8, -7.8, 0x5ce8ff, 3.5, 2.7],
    [-14.8, 9.2, -8.4, 0xc884ff, 3.6, 0.8],
  ];

  const SPARK_COUNT = 54;
  for (const [bx, by, bz, colHex, cycleLen, phase] of fwBurstSpecs) {
    const pos = new Float32Array(SPARK_COUNT * 3);
    const dirs = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const spd = 0.65 + Math.random() * 0.45;
      dirs[i * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      dirs[i * 3 + 1] = Math.cos(phi) * spd;
      dirs[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.96,
      map: softGlowTex,
      color: colHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.position.set(bx, by, bz);
    group.add(pts);
    fireworks.push({
      points: pts,
      dirs,
      center: new THREE.Vector3(bx, by, bz),
      cycleLen,
      phase,
      maxRadius: 3.0,
    });
  }

  // ==================== FLOATING "DREAM HIGHER" HOT-AIR BALLOON ====================

  const balloonGroup = new THREE.Group();
  balloonGroup.position.set(18.8, 7.8, -11.8);
  const balloonTex = createBalloonTexture();
  const envelope = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 24, 18),
    new THREE.MeshStandardMaterial({
      map: balloonTex,
      emissiveMap: balloonTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.42,
    })
  );
  envelope.scale.set(1.0, 1.18, 1.0);
  envelope.position.y = 1.6;
  balloonGroup.add(envelope);

  const neck = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.25, 14), purpleStripeMat);
  neck.rotation.x = Math.PI;
  neck.position.y = -0.35;
  balloonGroup.add(neck);

  const burnerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), warmLampMat);
  burnerGlow.position.y = -0.95;
  balloonGroup.add(burnerGlow);

  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), woodMat);
  basket.position.y = -1.65;
  balloonGroup.add(basket);
  group.add(balloonGroup);

  // ==================== DISTANT FAIRYTALE CASTLE ISLET (UPPER-RIGHT HORIZON) ====================

  const distantIslet = new THREE.Group();
  distantIslet.position.set(24.5, 0.0, -25.5);
  const dRock = createSculptedCliffCluster(3.2, 2.2, 19.2, rockMat, true);
  distantIslet.add(dRock);
  for (const [cx, cz, ch] of [[-0.6, 0, 2.2], [0.4, -0.3, 3.0], [1.1, 0.2, 1.9]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, ch, 8), stoneMat);
    t.position.set(cx, 1.2 + ch * 0.5, cz);
    distantIslet.add(t);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 8), blueRoofMat);
    sp.position.set(cx, 1.2 + ch + 0.5, cz);
    distantIslet.add(sp);
  }
  addWarmGlowBox(distantIslet, 1.6, 0.65, 1.0, 0.2, 1.85, 0, 0xffd072, 1.3);
  group.add(distantIslet);

  // ==================== CRUISING BOATS, FOLIAGE, LAMPS, CLOUDS & MOTES ====================

  const cruisingBoats: Array<{
    mesh: THREE.Group;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }> = [];

  const yacht1 = createHarbourYacht(0.95, true, wakeTex);
  group.add(yacht1);
  cruisingBoats.push({ mesh: yacht1, cx: -12.0, cz: 19.5, rx: 7.5, rz: 3.4, speed: 0.16, phase: 0.3 });

  const sail1 = createDetailedSailboat();
  sail1.scale.setScalar(1.05);
  group.add(sail1);
  cruisingBoats.push({ mesh: sail1, cx: 14.5, cz: 16.5, rx: 6.2, rz: 4.0, speed: -0.18, phase: 1.8 });

  // Warm streetlamps across the carnival walkways
  const lampCoords: Array<[number, number]> = [
    [-1.6, 13.8], [1.6, 13.8], [-1.8, 8.2], [1.8, 8.2],
    [-4.2, 2.2], [4.2, 2.2], [-4.2, -1.6], [4.2, -1.6],
    [-10.4, 1.6], [-10.6, -4.4], [11.6, 1.4], [11.6, 5.8],
    [4.4, 5.4], [-3.2, -5.6],
  ];
  for (const [lx, lz] of lampCoords) addLampPost(lx, lz);

  // Lush coastal palms & flowering twilight carnival trees via TropicalFoliageBatcher
  const palmSpots: Array<[number, number, number]> = [
    [-2.8, 13.6, 0.85], [2.8, 13.6, 0.85], [-6.6, 10.6, 0.82], [6.6, 10.6, 0.82],
    [-12.2, 6.2, 0.86], [-15.8, -1.8, 0.88], [-13.4, -7.8, 0.9], [-4.2, -10.8, 0.84],
    [4.2, -10.2, 0.88], [15.4, -8.8, 0.86], [19.4, 2.8, 0.84], [18.6, 8.2, 0.82],
    [12.4, 8.4, 0.8], [-8.8, 4.6, 0.78], [4.6, -5.2, 0.84],
  ];
  for (const [px, pz, sc] of palmSpots) {
    const h = sampleCarnivalHeight(px, pz);
    if (h.y > 0.35) {
      foliage.addPalm(px, h.y - 0.05, pz, sc, Math.sin(px + pz) * 0.25);
    }
  }
  const treeSpots: Array<[number, number, number, boolean]> = [
    [-11.2, -4.2, 0.95, true], [-4.8, -6.2, 0.9, false], [4.6, -6.4, 0.95, true],
    [14.2, -4.2, 0.92, true], [13.2, 2.4, 0.85, false], [-9.4, 3.8, 0.9, true],
    [-18.8, -8.2, 0.9, true], [18.8, 4.2, 0.85, false], [5.4, 7.6, 0.82, true],
    [-4.6, 6.8, 0.84, false],
  ];
  for (const [tx, tz, sc, flowery] of treeSpots) {
    const h = sampleCarnivalHeight(tx, tz);
    if (h.y > 0.35) {
      foliage.addCanopyTree(tx, h.y - 0.05, tz, sc, flowery ? 0xd858a8 : 0x2a7e3a);
    }
  }
  foliage.build(group);

  // Soft twilight sunset horizon clouds
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  const cloudSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-42, 13.0, -36, 28, 13, 0.56, 0xd888b8],
    [-10, 15.0, -44, 32, 15, 0.52, 0xf29c84],
    [22, 13.5, -40, 30, 14, 0.58, 0xffaa7c],
    [46, 10.5, -24, 26, 12, 0.54, 0xe88ca2],
    [-46, 9.0, -14, 24, 11, 0.48, 0x8c72b8],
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
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.16 + (idx % 3) * 0.05 });
  });

  // Floating magical golden & rose carnival fairy-light motes
  const moteCount = 150;
  const mPos = new Float32Array(moteCount * 3);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * 40;
    mBaseY[i] = 1.6 + Math.random() * 8.5;
    mPos[i * 3 + 1] = mBaseY[i];
    mPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
    mPhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.44,
      map: softGlowTex,
      color: 0xffd89c,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(motes);

  // ==================== INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of DREAM_CARNIVAL_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.4, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.5, sub.position[2]);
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
      color: 0xffa8e2,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.4, 4.4, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    worldId: 'dream_carnival',
    config: DREAM_CARNIVAL_CONFIG,
    group,
    lighting: {
      fogColor: 0x3b2858,
      fogDensity: 0.0022,
      envIntensity: 0.42,
      hemiSkyColor: 0xc2a8ff,
      hemiGroundColor: 0x342444,
      hemiIntensity: 0.96,
      keyColor: 0xffcc9a,
      keyIntensity: 1.52,
      keyPosition: [26, 30, 22],
      rimColor: 0x8a9cff,
      rimIntensity: 0.72,
      rimPosition: [-24, 20, -24],
      bloomStrength: 0.22,
      bloomThreshold: 1.06,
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
      const sub = DREAM_CARNIVAL_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of DREAM_CARNIVAL_SUBLOCATIONS) {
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
      oceanMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;

      // 1. Rotating Ferris Wheel + upright-hanging gondolas
      ferrisWheelRot.rotation.z = elapsed * 0.22;
      for (const gond of ferrisGondolas) {
        gond.rotation.z = -ferrisWheelRot.rotation.z;
      }

      // 2. Spinning Carousel & Fantasy Swing Ride
      carouselRot.rotation.y = elapsed * 0.65;
      swingRideRot.rotation.y = -elapsed * 1.15;

      // 3. Racing Roller Coaster Train along closed spline
      for (let i = 0; i < coasterCars.length; i++) {
        const u = ((elapsed * 0.14 - i * 0.022) % 1 + 1) % 1;
        rcCurve.getPointAt(u, tmpPt);
        rcCurve.getTangentAt(u, tmpTan);
        coasterCars[i].position.copy(tmpPt).add(new THREE.Vector3(0, 0.24, 0));
        coasterCars[i].lookAt(tmpPt.x + tmpTan.x, tmpPt.y + 0.24 + tmpTan.y, tmpPt.z + tmpTan.z);
      }

      // 4. Sweeping Concert Stage Spotlight Beams
      for (let i = 0; i < stageBeams.length; i++) {
        stageBeams[i].rotation.z = Math.sin(elapsed * 1.4 + i * 1.3) * 0.36;
      }

      // 5. Animated Multi-Color Fireworks Bursts above Fireworks Viewpoint
      for (const fw of fireworks) {
        const t = ((elapsed + fw.phase) % fw.cycleLen) / fw.cycleLen;
        const attr = fw.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const mat = fw.points.material as THREE.PointsMaterial;
        if (t < 0.78) {
          const prog = t / 0.78;
          const easeOut = 1.0 - Math.pow(1.0 - prog, 2.4);
          const rad = easeOut * fw.maxRadius;
          const gravity = prog * prog * 1.15;
          for (let i = 0; i < SPARK_COUNT; i++) {
            attr.setXYZ(
              i,
              fw.dirs[i * 3] * rad,
              fw.dirs[i * 3 + 1] * rad - gravity,
              fw.dirs[i * 3 + 2] * rad
            );
          }
          attr.needsUpdate = true;
          mat.opacity = prog < 0.15 ? prog / 0.15 : Math.max(0, 1.0 - (prog - 0.15) / 0.85);
        } else {
          mat.opacity = 0;
        }
      }

      // 6. Floating "DREAM HIGHER" Hot-Air Balloon
      balloonGroup.position.y = 7.8 + Math.sin(elapsed * 0.72) * 0.65;
      balloonGroup.rotation.y = Math.sin(elapsed * 0.24) * 0.35;

      // 7. Cruising Harbour Boats
      for (const cb of cruisingBoats) {
        const a = elapsed * cb.speed + cb.phase;
        const nx = cb.cx + Math.cos(a) * cb.rx;
        const nz = cb.cz + Math.sin(a) * cb.rz;
        cb.mesh.position.set(nx, 0.04 + Math.sin(elapsed * 2.1 + cb.phase) * 0.05, nz);
        cb.mesh.rotation.y = Math.atan2(-Math.sin(a) * cb.rx * cb.speed, Math.cos(a) * cb.rz * cb.speed);
        cb.mesh.rotation.z = Math.sin(elapsed * 1.5 + cb.phase) * 0.045;
      }

      // 8. Drifting Twilight Clouds, Waterfall Mist & Fairy Motes
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.05 * c.speed + c.baseX) * 3.0;
      }
      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.4 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.65 * pulse, 1);
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.1 + mPhase[i]) * 0.45);
      }
      attr.needsUpdate = true;

      // 9. Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = DREAM_CARNIVAL_SUBLOCATIONS.find((s) => s.id === activeId);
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
