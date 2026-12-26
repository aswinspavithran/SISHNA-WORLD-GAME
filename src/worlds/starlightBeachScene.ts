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
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  STARLIGHT_BEACH_CONFIG,
  STARLIGHT_BEACH_SUBLOCATIONS,
} from './starlightBeachData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface StarlightBeachTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  thatchTex: THREE.Texture;
  woodTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.41 + 1.1) * Math.cos(z * 0.37 - 0.5);
  const s2 = Math.sin(x * 0.87 - z * 0.69 + 2.3) * 0.5;
  const s3 = Math.cos(x * 1.48 + z * 1.31 - 0.8) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Generates a custom non-repetitive moonlit beach sand texture with subtle wave ripples
 * and organic grain so Starlight Beach feels genuinely distinct.
 */
function createStarlightSandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c9b38f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle organic wind-rippled sand dunes
  for (let y = 0; y < 512; y += 3) {
    const wave = Math.sin(y * 0.085) * 10 + Math.cos(y * 0.03) * 6;
    ctx.strokeStyle = y % 6 === 0 ? 'rgba(248, 232, 198, 0.22)' : 'rgba(138, 114, 82, 0.16)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const py = y + Math.sin(x * 0.035 + y * 0.02) * 3.5 + wave * 0.15;
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();
  }

  // Fine mineral grain & moonlit quartz flecks
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const bright = rand() > 0.65;
    ctx.fillStyle = bright ? 'rgba(255, 246, 224, 0.34)' : 'rgba(104, 84, 58, 0.22)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

/**
 * Generates a custom weathered coastal boardwalk timber texture with varied plank tones.
 */
function createBoardwalkTimberTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const plankCount = 12;
  const plankH = 512 / plankCount;
  const tones = ['#7d5234', '#6d452a', '#8a5d3b', '#633e25', '#784e30', '#835737'];

  for (let i = 0; i < plankCount; i++) {
    ctx.fillStyle = tones[(i * 5 + 2) % tones.length];
    ctx.fillRect(0, i * plankH, 512, plankH);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(38, 22, 12, 0.22)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 5; g++) {
      const gy = i * plankH + 5 + g * (plankH / 6);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + ((i + g) % 2 === 0 ? 3 : -3), 340, gy - 2, 512, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(24, 14, 8, 0.65)';
    ctx.fillRect(0, (i + 1) * plankH - 2, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Generates a rich layered tropical palm-thatch roof texture with golden-brown fiber variation.
 */
function createTropicalThatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7c5b34';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 4209;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let tier = 0; tier < 10; tier++) {
    const ty = tier * 52;
    ctx.fillStyle = 'rgba(36, 22, 10, 0.35)';
    ctx.fillRect(0, ty, 512, 6);
    for (let s = 0; s < 140; s++) {
      const sx = rand() * 512;
      const len = 34 + rand() * 26;
      const col = rand() > 0.5 ? '#b38b52' : rand() > 0.35 ? '#916c3c' : '#5e4222';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, ty + 2);
      ctx.lineTo(sx + (rand() - 0.5) * 8, ty + len);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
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
 * Signed landmass field for Starlight Beach matching the uploaded Batch 12 geographical map:
 * > 0 = coastal hills, sandy bay rim, cabana terrace, restaurant promontory & lagoon rocks;
 * <= 0 = Starlight Ocean, Moonlit Shore bay water, and Bioluminescent Lagoon cove.
 */
function sampleStarlightBeachMask(x: number, z: number): number {
  let mask = -0.85;

  // 1. Western lush tropical hillside (Sunset Viewing Deck -> Hammock Garden -> Palm Tree Lounge -> Arrival)
  const dWestHill = Math.hypot((x + 16.5) / 11.2, (z + 0.5) / 17.8);
  mask = Math.max(mask, (1.0 - dWestHill) * 1.05);

  // 2. Upper-left Sunset Viewing Deck cliff & waterfall mountain peak
  const dNorthWestPeak = Math.hypot((x + 12.2) / 9.2, (z + 12.2) / 6.2);
  mask = Math.max(mask, (1.0 - dNorthWestPeak) * 1.05);

  // 3. Bottom-left Beach Arrival Point & curved coastal foreground rim
  const dArrival = Math.hypot((x + 12.8) / 11.5, (z - 12.6) / 6.4);
  mask = Math.max(mask, (1.0 - dArrival) * 0.96);

  // 4. Lower-center sandy shoreline curving south-east toward the lagoon entrance
  const dSouthShore = Math.hypot((x + 2.4) / 10.6, (z - 11.2) / 5.2);
  mask = Math.max(mask, (1.0 - dSouthShore) * 0.78);

  // 5. Upper-center Luxury Beach Cabanas & Ocean Boardwalk sandy terrace
  const dCabanaTerrace = Math.hypot((x + 2.2) / 10.5, (z + 5.8) / 5.4);
  mask = Math.max(mask, (1.0 - dCabanaTerrace) * 0.92);

  // 6. Mid-center gently sloping Moonlit Shore beach tongue
  const dCenterBeach = Math.hypot((x - 1.2) / 7.8, (z - 1.6) / 4.8);
  mask = Math.max(mask, (1.0 - dCenterBeach) * 0.72);

  // 7. Right-center elevated Beachside Restaurant rocky promontory
  const dRestProm = Math.hypot((x - 9.8) / 7.2, (z + 2.2) / 5.8);
  mask = Math.max(mask, (1.0 - dRestProm) * 0.98);

  // 8. South-eastern rocky sea-arms enclosing the Bioluminescent Lagoon
  const dLagoonSouthRock = Math.hypot((x - 6.2) / 4.4, (z - 13.6) / 4.2);
  mask = Math.max(mask, (1.0 - dLagoonSouthRock) * 0.85);
  const dLagoonEastRock = Math.hypot((x - 18.8) / 4.6, (z - 11.8) / 5.2);
  mask = Math.max(mask, (1.0 - dLagoonEastRock) * 0.82);

  // Carve the sweeping Moonlit Shore crescent bay (water flowing inward from center-south-east toward center-left!)
  const dBayCurve1 = Math.hypot((x + 6.4) / 4.8, (z - 3.4) / 4.2);
  if (dBayCurve1 < 1.0) {
    mask -= (1.0 - dBayCurve1) * 1.15;
  }
  const dBayCurve2 = Math.hypot((x + 1.4) / 6.4, (z - 6.8) / 3.8);
  if (dBayCurve2 < 1.0) {
    mask -= (1.0 - dBayCurve2) * 1.18;
  }

  // Carve the magical Bioluminescent Lagoon basin in the bottom-right (x ~ 8..18, z ~ 4..13)
  const dLagoon = Math.hypot((x - 12.8) / 6.2, (z - 8.4) / 5.2);
  if (dLagoon < 1.0) {
    mask -= (1.0 - dLagoon) * 1.48;
  }

  // Carve the open moonlit ocean channel along the north-east (behind cabanas & restaurant)
  const dNorthOcean = Math.hypot((x - 10.0) / 18.0, (z + 14.5) / 8.5);
  if (dNorthOcean < 1.0) {
    mask -= (1.0 - dNorthOcean) * 1.35;
  }

  return mask;
}

/**
 * Continuous heightfield for Starlight Beach preserving hillside elevation, sandy beach,
 * cabana terrace, elevated restaurant promontory, cliffside viewing deck, and lagoon basin.
 */
function sampleStarlightBeachHeight(
  x: number,
  z: number
): { y: number; mask: number; isSand: boolean; isRoad: boolean } {
  const mask = sampleStarlightBeachMask(x, z);
  const n = hashNoise(x * 0.42, z * 0.42);
  const detail = hashNoise(x * 1.12, z * 1.12) * 0.2;

  if (mask <= -0.05) {
    const depth = THREE.MathUtils.lerp(-0.14, -2.4, smoothstep(-0.05, -0.45, mask));
    return { y: depth, mask, isSand: true, isRoad: false };
  }

  let y = smoothstep(-0.05, 0.25, mask) * 1.25 + n * 0.14 + detail * 0.05;
  let isSand = y < 1.45;
  let isRoad = false;

  // 1. Sunset Viewing Deck top-left cliff plateau
  const dSunset = Math.hypot((x + 16.2) / 5.8, (z + 11.4) / 4.8);
  if (dSunset < 1.0) {
    const t = smoothstep(1.0, 0.24, dSunset);
    y = Math.max(y, THREE.MathUtils.lerp(y, 5.4 + n * 0.06, t));
    isSand = false;
  }

  // 2. Rocky waterfall peak just east of Sunset Viewing Deck
  const dPeak = Math.hypot((x + 10.2) / 4.4, (z + 13.0) / 3.8);
  if (dPeak < 1.0) {
    const t = smoothstep(1.0, 0.2, dPeak);
    y = Math.max(y, THREE.MathUtils.lerp(y, 6.2 + Math.abs(detail) * 0.45, t));
    isSand = false;
  }

  // 3. Hammock Garden terraced western hillside
  const dHammock = Math.hypot((x + 14.2) / 5.6, (z + 3.2) / 4.8);
  if (dHammock < 1.0) {
    const t = smoothstep(1.0, 0.25, dHammock);
    y = THREE.MathUtils.lerp(y, 3.15 + n * 0.05, t * 0.88);
    isSand = false;
  }

  // 4. Palm Tree Lounge lower-left coastal garden plateau
  const dLounge = Math.hypot((x + 15.4) / 5.6, (z - 3.6) / 4.8);
  if (dLounge < 1.0) {
    const t = smoothstep(1.0, 0.26, dLounge);
    y = THREE.MathUtils.lerp(y, 2.15 + n * 0.04, t * 0.9);
    isSand = false;
  }

  // 5. Beach Arrival Point bottom-left road & entrance plaza
  const dArrival = Math.hypot((x + 14.8) / 6.2, (z - 12.2) / 4.6);
  if (dArrival < 1.0) {
    const t = smoothstep(1.0, 0.28, dArrival);
    y = THREE.MathUtils.lerp(y, 1.55 + n * 0.02, t * 0.92);
    if (z > 12.4) isRoad = true;
    isSand = false;
  }

  // 6. Luxury Beach Cabanas sandy upper terrace
  const dCabanas = Math.hypot((x + 3.6) / 7.2, (z + 6.4) / 4.2);
  if (dCabanas < 1.0) {
    const t = smoothstep(1.0, 0.28, dCabanas);
    y = THREE.MathUtils.lerp(y, 2.15 + n * 0.03, t * 0.92);
    isSand = true;
  }

  // 7. Ocean Boardwalk gentle coastal terrace
  const dBoardwalk = Math.hypot((x - 0.4) / 6.2, (z + 2.2) / 3.8);
  if (dBoardwalk < 1.0) {
    const t = smoothstep(1.0, 0.28, dBoardwalk);
    y = THREE.MathUtils.lerp(y, 1.6 + n * 0.03, t * 0.86);
    isSand = true;
  }

  // 8. Moonlit Shore low crescent beach
  const dShore = Math.hypot((x + 1.6) / 6.6, (z - 3.8) / 4.2);
  if (dShore < 1.0 && mask > -0.02) {
    const t = smoothstep(1.0, 0.25, dShore);
    y = THREE.MathUtils.lerp(y, 0.55 + n * 0.04, t * 0.78);
    isSand = true;
  }

  // 9. Beachside Restaurant elevated rocky oceanfront promontory
  const dRest = Math.hypot((x - 9.8) / 6.2, (z + 2.4) / 4.8);
  if (dRest < 1.0) {
    const t = smoothstep(1.0, 0.24, dRest);
    y = Math.max(y, THREE.MathUtils.lerp(y, 2.55 + n * 0.03, t));
    isSand = false;
  }

  // 10. Rocky lagoon headlands framing the Bioluminescent Lagoon
  const dLagSouth = Math.hypot((x - 6.2) / 3.4, (z - 13.6) / 3.2);
  if (dLagSouth < 1.0) {
    y = Math.max(y, smoothstep(1.0, 0.2, dLagSouth) * 2.6);
    isSand = false;
  }
  const dLagEast = Math.hypot((x - 18.8) / 3.6, (z - 11.8) / 3.8);
  if (dLagEast < 1.0) {
    y = Math.max(y, smoothstep(1.0, 0.2, dLagEast) * 2.2);
    isSand = false;
  }

  return { y, mask, isSand, isRoad };
}

/**
 * Starlight Beach Night Sky Dome Shader:
 * Deep starry midnight-indigo zenith, subtle Milky Way band, warm magenta-rose twilight horizon,
 * and a luminous full moon in the upper-right sky matching the uploaded map.
 */
function createStarlightSkyShader(): THREE.ShaderMaterial {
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

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);

        vec3 horizonRose = vec3(0.56, 0.28, 0.50);
        vec3 midIndigo   = vec3(0.14, 0.17, 0.42);
        vec3 zenithNight = vec3(0.04, 0.06, 0.19);

        vec3 col = mix(horizonRose, midIndigo, smoothstep(-0.04, 0.22, h));
        col = mix(col, zenithNight, smoothstep(0.20, 0.72, h));

        // Subtle warm sunset-afterglow along the northern ocean horizon
        float horizonBand = exp(-abs(h - 0.04) * 14.0) * smoothstep(-0.2, 0.7, -d.z);
        col += vec3(0.45, 0.18, 0.26) * horizonBand * 0.55;

        // Soft violet Milky Way ribbon arching across the sky
        float mw = exp(-pow(d.x * 1.15 - d.y * 0.85 + 0.12, 2.0) * 6.5) * smoothstep(0.05, 0.55, h);
        col += vec3(0.18, 0.16, 0.36) * mw * 0.65;

        // Crisp twinkling stars
        vec2 starUv = vec2(atan(d.x, d.z) * 46.0, asin(clamp(d.y, -1.0, 1.0)) * 46.0);
        vec2 cell = floor(starUv);
        vec2 f = fract(starUv) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.94 && h > 0.04) {
          float dist = length(f);
          float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 5.0) + rnd * 40.0);
          float star = smoothstep(0.16, 0.02, dist) * twinkle;
          col += vec3(0.86, 0.92, 1.0) * star * 1.2;
        }

        // Luminous Full Moon in the upper-right sky (matching uploaded reference!)
        vec3 moonDir = normalize(vec3(0.44, 0.24, -0.86));
        float mDot = max(dot(d, moonDir), 0.0);
        float moonHalo = pow(mDot, 10.0) * 0.42 + pow(mDot, 64.0) * 0.72;
        col += vec3(0.68, 0.80, 1.0) * moonHalo;

        float moonDisc = smoothstep(0.9942, 0.9956, mDot);
        float crater = sin(d.x * 95.0) * cos(d.y * 85.0) * 0.08 + cos((d.x + d.y) * 140.0) * 0.05;
        vec3 moonCol = vec3(0.92, 0.96, 1.0) * (1.28 + crater);
        col = mix(col, moonCol, moonDisc);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Bioluminescent Starlight Ocean & Lagoon Water Shader:
 * - Deep moonlit navy-blue open ocean with silver-white moonlight shimmer path on upper-right
 * - Glowing electric-cyan bioluminescent surf ribbons curving along Moonlit Shore
 * - Luminous star-speckled turquoise-cyan Bioluminescent Lagoon in the bottom-right cove
 */
function createStarlightWaterShader(): THREE.ShaderMaterial {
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
        float w1 = sin(p.x * 0.38 + uTime * 1.3) * 0.045;
        float w2 = cos(p.z * 0.45 - uTime * 1.1) * 0.045;
        p.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vWorldPos.xz;

        float wave1 = sin(p.x * 0.85 + p.y * 0.65 - uTime * 1.85);
        float wave2 = cos(p.x * 1.25 - p.y * 0.95 + uTime * 1.45);
        float ripple = wave1 * 0.5 + wave2 * 0.5;

        vec3 deepOcean   = vec3(0.03, 0.11, 0.28);
        vec3 midSea      = vec3(0.05, 0.24, 0.46);
        vec3 bioCyan     = vec3(0.10, 0.88, 0.96);
        vec3 bioBright   = vec3(0.45, 0.98, 1.00);
        vec3 moonSilver  = vec3(0.84, 0.92, 1.00);
        vec3 warmLantern = vec3(1.00, 0.72, 0.34);

        vec3 col = mix(deepOcean, midSea, 0.5 + 0.5 * smoothstep(-28.0, 14.0, p.y));

        // 1. Moonlight shimmering reflection path across the upper-right ocean (under the full moon)
        float moonPathX = exp(-pow((p.x - 14.5) * 0.14, 2.0)) * smoothstep(2.0, -24.0, p.y);
        float moonSparkle = smoothstep(0.18, 0.85, ripple) * moonPathX;
        col += moonSilver * (moonPathX * 0.24 + moonSparkle * 0.62);

        // 2. Bioluminescent glowing waves curving through the Moonlit Shore bay
        float bayDist = length((p - vec2(-2.2, 5.4)) * vec2(0.10, 0.16));
        float bayZone = smoothstep(1.35, 0.25, bayDist);
        float waveRibbon1 = exp(-pow(sin((p.x * 0.32 + p.y * 0.58) - uTime * 0.95) * 2.8, 2.0));
        float waveRibbon2 = exp(-pow(sin((p.x * 0.48 + p.y * 0.72) - uTime * 1.25 + 1.4) * 3.2, 2.0));
        col = mix(col, bioCyan, bayZone * 0.52);
        col += bioBright * (waveRibbon1 * 0.65 + waveRibbon2 * 0.45) * bayZone;

        // 3. Magical glowing Bioluminescent Lagoon in the bottom-right cove (x ~ 12.6, z ~ 8.4)
        float lagDist = length((p - vec2(12.6, 8.4)) * vec2(0.14, 0.16));
        float lagZone = smoothstep(1.35, 0.18, lagDist);
        col = mix(col, bioCyan * 1.05, lagZone * 0.82);

        // Starry bioluminescent plankton sparkles inside the lagoon & bay
        vec2 cell = floor(p * 2.4);
        float rnd = hash21(cell);
        float spark = smoothstep(0.76, 0.98, rnd) * (0.5 + 0.5 * sin(uTime * 3.2 + rnd * 25.0));
        col += bioBright * spark * (lagZone * 0.95 + bayZone * 0.45);

        // 4. Warm golden lantern reflections beneath Lantern Pier & Beachside Restaurant
        float dPier = length((p - vec2(19.2, -3.4)) * vec2(0.14, 0.26));
        float dRest = length((p - vec2(10.8, 0.4)) * 0.18);
        float warmRef = (smoothstep(1.2, 0.12, dPier) + smoothstep(1.1, 0.15, dRest)) * (0.45 + 0.55 * max(ripple, 0.0));
        col += warmLantern * warmRef * 0.52;

        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Helper: curved tropical sailboat gliding gently across the moonlit ocean
 */
function createMoonlitSailboat(woodMat: THREE.Material, warmLampMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 1.75), woodMat);
  hull.position.y = 0.12;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 5), woodMat);
  bow.rotation.x = Math.PI / 2;
  bow.position.set(0, 0.16, 1.12);
  g.add(bow);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 6), woodMat);
  mast.position.set(0, 1.25, 0.05);
  g.add(mast);

  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d4,
    emissive: 0x3b4464,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 1.85);
  sailShape.lineTo(1.05, 0.25);
  sailShape.closePath();
  const mainSail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  mainSail.rotation.y = Math.PI / 2;
  mainSail.position.set(0.04, 0.42, 0.12);
  g.add(mainSail);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), warmLampMat);
  lantern.position.set(0, 0.42, -0.78);
  g.add(lantern);
  return g;
}

/**
 * Helper: open-air thatched luxury beach cabana with timber posts, cream curtains & warm interior glow
 */
function createLuxuryCabana(
  timberMat: THREE.Material,
  thatchMat: THREE.Material,
  curtainMat: THREE.Material,
  warmLampMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6 * scale, 0.22, 2.2 * scale), timberMat);
  deck.position.y = 0.11;
  deck.receiveShadow = true;
  g.add(deck);

  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-0.9, 0.9]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.55 * scale, 6), timberMat);
      post.position.set(sx * scale, 0.95 * scale, sz * scale);
      post.castShadow = true;
      g.add(post);

      // Soft breezy white corner curtain drape
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 1.28 * scale, 0.12 * scale), curtainMat);
      drape.position.set(sx * 0.94 * scale, 0.9 * scale, sz * 0.94 * scale);
      g.add(drape);
    }
  }

  // Cushioned cabana daybed & warm interior lantern glow
  const daybed = new THREE.Mesh(new THREE.BoxGeometry(1.45 * scale, 0.28 * scale, 1.15 * scale), curtainMat);
  daybed.position.set(0, 0.34 * scale, -0.1 * scale);
  g.add(daybed);

  addWarmGlowBox(g, 1.4 * scale, 0.55 * scale, 1.1 * scale, 0, 0.72 * scale, 0, 0xffcc6e, 1.5);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15 * scale, 1.18 * scale, 4), thatchMat);
  roof.position.y = 2.22 * scale;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13 * scale, 6, 6), warmLampMat);
  lamp.position.set(0, 1.52 * scale, 0.45 * scale);
  g.add(lamp);

  return g;
}

/**
 * Helper: beach umbrella & wooden sun lounger pair along Moonlit Shore
 */
function createBeachUmbrellaSet(timberMat: THREE.Material, warmLampMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.25, 6), timberMat);
  pole.position.y = 0.62;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.82, 0.34, 8),
    new THREE.MeshStandardMaterial({ color: 0xefe3ce, roughness: 0.68 })
  );
  canopy.position.y = 1.26;
  canopy.castShadow = true;
  g.add(canopy);

  for (const sx of [-0.46, 0.46]) {
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.95), timberMat);
    lounger.position.set(sx, 0.12, 0.15);
    g.add(lounger);
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.86),
      new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.75 })
    );
    cushion.position.set(sx, 0.21, 0.15);
    g.add(cushion);
  }

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), warmLampMat);
  lantern.position.set(0, 0.22, 0.56);
  g.add(lantern);
  return g;
}

/**
 * Helper: arched wooden lantern bridge crossing the Bioluminescent Lagoon
 */
function createArchedWoodenBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  archHeight: number,
  timberMat: THREE.Material,
  warmLampMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const mid = start.clone().lerp(end, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

  const steps = 16;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();

    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.55), timberMat);
    plank.position.copy(pt);
    plank.lookAt(pt.clone().add(tan));
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);

    if (i % 3 === 0) {
      for (const side of [-0.64, 0.64]) {
        const postPos = pt.clone().addScaledVector(right, side);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 6), timberMat);
        post.position.set(postPos.x, postPos.y + 0.42, postPos.z);
        g.add(post);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 6), warmLampMat);
        bulb.position.set(postPos.x, postPos.y + 0.85, postPos.z);
        g.add(bulb);
      }
    }
  }

  // Curved timber handrail tubes on both sides
  for (const side of [-0.64, 0.64]) {
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      railPts.push(pt.clone().addScaledVector(right, side).add(new THREE.Vector3(0, 0.68, 0)));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 22, 0.045, 6, false), timberMat);
    g.add(rail);
  }

  return g;
}

/**
 * Builds the Batch 12 interactive 3D Starlight Beach World Map scene.
 */
export function buildStarlightBeachWorldMap(textures: StarlightBeachTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'WorldMap_StarlightBeach';

  const { cliffTex, volcanicCliffTex, grassTex, cloudTex } = textures;

  // Custom procedural textures specific to Starlight Beach (breaks repetition vs earlier maps)
  const beachSandTex = createStarlightSandTexture();
  const boardwalkTex = createBoardwalkTimberTexture();
  const palmThatchTex = createTropicalThatchTexture();

  // 1. Starlit Night Sky Dome with Full Moon & Milky Way
  const skyMat = createStarlightSkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 36, 24), skyMat);
  group.add(skyDome);

  // 2. Bioluminescent Ocean & Lagoon Water Plane
  const waterMat = createStarlightWaterShader();
  const waterGeo = new THREE.PlaneGeometry(175, 155, 84, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Continuous Sculpted Coastal Terrain Mesh
  const terrainW = 58;
  const terrainD = 44;
  const segX = 116;
  const segZ = 88;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const splatWeights = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { y, isSand, isRoad } = sampleStarlightBeachHeight(x, z);
    posAttr.setY(i, y);

    const wSand = isSand ? 0.88 : clamp01(1.0 - smoothstep(0.15, 1.55, y));
    const wRock = isRoad ? 0.72 : clamp01(smoothstep(3.2, 5.2, y));
    const wGrass = clamp01(1.0 - wSand * 0.85 - wRock * 0.78);
    const sum = wSand + wRock + wGrass + 0.001;

    splatWeights[i * 4 + 0] = wSand / sum;
    splatWeights[i * 4 + 1] = wGrass / sum;
    splatWeights[i * 4 + 2] = wRock / sum;
    splatWeights[i * 4 + 3] = 0;

    if (isRoad) {
      colors[i * 3 + 0] = 0.42;
      colors[i * 3 + 1] = 0.40;
      colors[i * 3 + 2] = 0.46;
    } else if (isSand) {
      colors[i * 3 + 0] = 0.86;
      colors[i * 3 + 1] = 0.79;
      colors[i * 3 + 2] = 0.68;
    } else if (y > 3.6) {
      colors[i * 3 + 0] = 0.44;
      colors[i * 3 + 1] = 0.46;
      colors[i * 3 + 2] = 0.54;
    } else {
      colors[i * 3 + 0] = 0.22;
      colors[i * 3 + 1] = 0.50;
      colors[i * 3 + 2] = 0.34;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatWeights, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(grassTex, beachSandTex, cliffTex, 0.18);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 4. Shared Materials & Shaders
  const softGlowTex = createSoftGlowSpriteTexture();
  const waterfallMat = createWaterfallShader();
  const portalRingMat = createPortalRingShader();

  const timberMat = new THREE.MeshStandardMaterial({
    map: boardwalkTex,
    color: 0xb6865e,
    roughness: 0.72,
    metalness: 0.05,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: boardwalkTex,
    color: 0x6f4b32,
    roughness: 0.78,
  });
  const thatchMat = new THREE.MeshStandardMaterial({
    map: palmThatchTex,
    color: 0xc29e68,
    roughness: 0.88,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf7eee0,
    roughness: 0.65,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(cliffTex, 2, 2),
    color: 0x6f707d,
    roughness: 0.84,
  });
  const seaStackMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(volcanicCliffTex, 2, 2),
    color: 0x3b4258,
    roughness: 0.88,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffb344,
    emissiveIntensity: 1.9,
    roughness: 0.16,
  });
  const lanternAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffdea0,
    emissive: 0xff8c28,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x3e3c4a,
    roughness: 0.82,
  });

  // Helper: warm coastal lantern post
  const addCoastalLamp = (x: number, z: number, height = 1.2) => {
    const hy = sampleStarlightBeachHeight(x, z).y;
    if (hy < 0.15) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, height, 6), darkTimberMat);
    pole.position.set(x, hy + height * 0.5, z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    bulb.position.set(x, hy + height + 0.07, z);
    group.add(bulb);
  };

  // Helper: waterfall mist sprites
  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMist = (x: number, y: number, z: number, scale = 2.4, colorHex = 0x7cf8ff) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.62, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.4 + z * 0.5 });
  };

  // Helper: warm glowing fairy-light string between two 3D points
  const addFairyLightString = (a: THREE.Vector3, b: THREE.Vector3, sag = 0.35, bulbs = 6) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, 0.016, 4, false),
      darkTimberMat
    );
    group.add(wire);
    for (let i = 1; i < bulbs; i++) {
      const pt = curve.getPoint(i / bulbs);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 5, 5), warmLampMat);
      bulb.position.copy(pt);
      group.add(bulb);
    }
  };

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- 1. BEACH ARRIVAL POINT (Bottom-Left Thatched Entrance Archway & Coastal Road) ---
  const arrGroup = new THREE.Group();
  const arrY = sampleStarlightBeachHeight(-14.8, 12.2).y;
  arrGroup.position.set(-14.8, arrY - 0.04, 12.2);

  // Curved coastal arrival road sweeping from bottom-left toward bottom-center
  const roadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.5, 0.12, 1.8),
    new THREE.Vector3(-3.2, 0.12, 2.3),
    new THREE.Vector3(3.4, 0.12, 3.4),
    new THREE.Vector3(9.6, 0.08, 5.2),
  ]);
  const roadMesh = new THREE.Mesh(new THREE.TubeGeometry(roadCurve, 28, 1.15, 6, false), roadMat);
  roadMesh.scale.set(1, 0.14, 1);
  roadMesh.receiveShadow = true;
  arrGroup.add(roadMesh);

  // Stone entry forecourt & welcoming steps
  const arrPlaza = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 3.4), stoneMat);
  arrPlaza.position.set(0, 0.1, 0.2);
  arrPlaza.receiveShadow = true;
  arrGroup.add(arrPlaza);

  // Grand Timber & Stone "STARLIGHT BEACH" Thatched Entrance Archway
  for (const sx of [-2.15, 2.15]) {
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.25, 0.86), stoneMat);
    stoneBase.position.set(sx, 0.65, 0);
    stoneBase.castShadow = true;
    arrGroup.add(stoneBase);

    const timberCol = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.55, 0.56), darkTimberMat);
    timberCol.position.set(sx, 1.45, 0);
    timberCol.castShadow = true;
    arrGroup.add(timberCol);

    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.28), warmLampMat);
    lantern.position.set(sx, 2.05, 0.42);
    arrGroup.add(lantern);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.62, 0.72), darkTimberMat);
  archBeam.position.set(0, 2.65, 0);
  arrGroup.add(archBeam);
  addWarmGlowBox(arrGroup, 3.4, 0.28, 0.78, 0, 2.65, 0, 0xffe296, 1.55);

  const archRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.15, 4), thatchMat);
  archRoof.scale.set(1.25, 0.85, 0.55);
  archRoof.rotation.y = Math.PI / 4;
  archRoof.position.set(0, 3.35, 0);
  archRoof.castShadow = true;
  arrGroup.add(archRoof);

  // Tropical bougainvillea & lush palms framing the entrance
  addBushCluster(arrGroup, -3.4, 0.35, 0.8, 1.05, 0xd84ea6, 0x6a1a4e);
  addBushCluster(arrGroup, 3.4, 0.35, 0.7, 1.0, 0xe45cb8, 0x6a1a4e);
  group.add(arrGroup);

  // --- 2. MOONLIT SHORE (Central Glowing Crescent Beach, Umbrellas & Loungers) ---
  const shoreUmbrellas: Array<[number, number, number]> = [
    [-6.4, 9.6, 0.35],
    [-4.2, 10.6, -0.2],
    [2.6, 2.4, 0.25],
    [4.4, 3.3, -0.15],
    [6.4, 3.8, 0.1],
    [8.2, 4.1, -0.3],
  ];
  for (const [ux, uz, ry] of shoreUmbrellas) {
    const uy = sampleStarlightBeachHeight(ux, uz).y;
    if (uy < 0.15) continue;
    const set = createBeachUmbrellaSet(timberMat, warmLampMat);
    set.position.set(ux, uy - 0.04, uz);
    set.rotation.y = ry;
    group.add(set);
  }

  // --- 3. LUXURY BEACH CABANAS (Upper-Center Row of 4 Thatched Beachfront Cabanas) ---
  const cabanaSpecs: Array<[number, number, number, number]> = [
    [-8.0, -7.2, 0.28, 0.88],
    [-5.0, -6.6, 0.22, 0.96],
    [-2.0, -6.1, 0.16, 0.96],
    [1.6, -5.2, 0.12, 1.02],
  ];
  for (const [cx, cz, ry, sc] of cabanaSpecs) {
    const cy = sampleStarlightBeachHeight(cx, cz).y;
    const cab = createLuxuryCabana(timberMat, thatchMat, curtainMat, warmLampMat, sc);
    cab.position.set(cx, cy - 0.04, cz);
    cab.rotation.y = ry;
    group.add(cab);
  }

  // --- 4. LANTERN PIER (Far-Right Illuminated Wooden Pier Extending Over the Ocean) ---
  const pierGroup = new THREE.Group();
  pierGroup.position.set(14.8, 0.92, -2.6);
  pierGroup.rotation.y = 0.24;

  const pierLen = 10.6;
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.18, 1.85), timberMat);
  pierDeck.position.set(pierLen * 0.5, 0, 0);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  pierGroup.add(pierDeck);

  // Wooden pier pilings & glowing lantern posts lining both sides
  for (let i = 0; i <= 7; i++) {
    const px = 0.6 + i * 1.35;
    for (const sz of [-0.82, 0.82]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.75, 6), darkTimberMat);
      piling.position.set(px, -0.55, sz);
      pierGroup.add(piling);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 6), darkTimberMat);
      post.position.set(px, 0.55, sz);
      pierGroup.add(post);

      if (i % 2 === 1) {
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), warmLampMat);
        lantern.position.set(px, 1.18, sz);
        pierGroup.add(lantern);
      }
    }
  }

  // Pier side rails
  for (const sz of [-0.82, 0.82]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.07, 0.07), darkTimberMat);
    rail.position.set(pierLen * 0.5, 0.72, sz);
    pierGroup.add(rail);
  }

  // Overwater Thatched Gazebo at the eastern tip of Lantern Pier
  const gazX = pierLen + 0.65;
  const pierGazBase = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.65, 0.22, 8), timberMat);
  pierGazBase.position.set(gazX, 0.05, 0);
  pierGroup.add(pierGazBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.65, 6), darkTimberMat);
    col.position.set(gazX + Math.cos(a) * 1.25, 0.92, Math.sin(a) * 1.25);
    pierGroup.add(col);
  }
  const pierGazRoof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.15, 8), thatchMat);
  pierGazRoof.position.set(gazX, 2.25, 0);
  pierGazRoof.castShadow = true;
  pierGroup.add(pierGazRoof);
  const pierGazGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), warmLampMat);
  pierGazGlow.position.set(gazX, 1.45, 0);
  pierGroup.add(pierGazGlow);

  group.add(pierGroup);

  // --- 5. OCEAN BOARDWALK (Continuous Curved Seaside Timber Walkway with String Lights) ---
  const bwPts = [
    new THREE.Vector3(-12.6, 3.0, -7.8),
    new THREE.Vector3(-9.2, 2.15, -5.8),
    new THREE.Vector3(-5.2, 1.85, -4.4),
    new THREE.Vector3(-0.8, 1.68, -3.1),
    new THREE.Vector3(3.6, 1.95, -1.8),
    new THREE.Vector3(7.4, 2.38, -1.2),
  ];
  const bwCurve = new THREE.CatmullRomCurve3(bwPts);
  const bwSteps = 26;
  const upVec = new THREE.Vector3(0, 1, 0);
  const prevPostLeft: THREE.Vector3[] = [];

  for (let i = 0; i <= bwSteps; i++) {
    const t = i / bwSteps;
    const pt = bwCurve.getPoint(t);
    const tan = bwCurve.getTangent(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();

    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.16, 0.98), timberMat);
    plank.position.copy(pt);
    plank.lookAt(pt.clone().add(tan));
    plank.receiveShadow = true;
    group.add(plank);

    if (i % 4 === 0) {
      for (const side of [-0.75, 0.75]) {
        const pPos = pt.clone().addScaledVector(right, side);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 6), darkTimberMat);
        post.position.set(pPos.x, pPos.y + 0.52, pPos.z);
        group.add(post);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), warmLampMat);
        bulb.position.set(pPos.x, pPos.y + 1.08, pPos.z);
        group.add(bulb);
      }
      prevPostLeft.push(pt.clone().add(new THREE.Vector3(0, 1.06, 0)));
    }
  }
  for (let i = 1; i < prevPostLeft.length; i++) {
    addFairyLightString(prevPostLeft[i - 1], prevPostLeft[i], 0.24, 5);
  }

  // --- 6. PALM TREE LOUNGE (Left-Center Circular Thatched Pavilion & Lounge Seating) ---
  const loungeGroup = new THREE.Group();
  const loungeY = sampleStarlightBeachHeight(-15.4, 3.6).y;
  loungeGroup.position.set(-15.4, loungeY - 0.04, 3.6);

  const loungeDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.05, 0.28, 20), timberMat);
  loungeDeck.position.y = 0.14;
  loungeDeck.receiveShadow = true;
  loungeGroup.add(loungeDeck);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.75, 6), darkTimberMat);
    col.position.set(Math.cos(a) * 1.95, 1.05, Math.sin(a) * 1.95);
    col.castShadow = true;
    loungeGroup.add(col);
  }
  const loungeRoof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.38, 12), thatchMat);
  loungeRoof.position.y = 2.55;
  loungeRoof.castShadow = true;
  loungeGroup.add(loungeRoof);

  // Warm circular bar & glowing lounge seating inside the pavilion
  const barCounter = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.65, 12), darkTimberMat);
  barCounter.position.y = 0.56;
  loungeGroup.add(barCounter);
  addWarmGlowBox(loungeGroup, 1.35, 0.52, 1.35, 0, 1.08, 0, 0xffcc68, 1.65);

  // Surrounding lounge sofas on the sandy terrace beside the pavilion
  for (const [lx, lz] of [[3.1, -0.4], [2.6, 1.5], [1.4, -2.4]]) {
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.72), curtainMat);
    sofa.position.set(lx, 0.26, lz);
    loungeGroup.add(sofa);
  }
  group.add(loungeGroup);

  // --- 7. HAMMOCK GARDEN (Upper-Left Hillside Garden with Hammocks & Fairy Lights) ---
  const hamGroup = new THREE.Group();
  const hamY = sampleStarlightBeachHeight(-14.2, -3.2).y;
  hamGroup.position.set(-14.2, hamY - 0.04, -3.2);

  const hammockSpecs: Array<[number, number, number, number]> = [
    [-1.4, -0.6, 0.25, 0xff86b4],
    [1.3, 0.2, -0.35, 0xffc872],
    [-0.3, 1.8, 0.1, 0x76e6f4],
  ];
  for (const [hx, hz, rot, clothHex] of hammockSpecs) {
    const hUnit = new THREE.Group();
    hUnit.position.set(hx, 0, hz);
    hUnit.rotation.y = rot;

    for (const sx of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.65, 6), darkTimberMat);
      post.position.set(sx, 0.82, 0);
      hUnit.add(post);
    }
    const hamCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.2, 1.15, 0),
      new THREE.Vector3(0, 0.58, 0),
      new THREE.Vector3(1.2, 1.15, 0)
    );
    const hamMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hamCurve, 14, 0.22, 6, false),
      new THREE.MeshStandardMaterial({ color: clothHex, roughness: 0.72 })
    );
    hamMesh.scale.set(1, 0.42, 1.35);
    hUnit.add(hamMesh);
    hamGroup.add(hUnit);
  }

  // Crisscrossing warm fairy lights overhead in Hammock Garden
  addFairyLightString(
    new THREE.Vector3(-16.8, hamY + 2.5, -5.2),
    new THREE.Vector3(-11.4, hamY + 2.4, -1.6),
    0.45,
    7
  );
  addFairyLightString(
    new THREE.Vector3(-16.4, hamY + 2.4, -1.2),
    new THREE.Vector3(-11.8, hamY + 2.5, -5.0),
    0.45,
    7
  );
  addBushCluster(hamGroup, -2.8, 0.25, 1.2, 0.95, 0xd852b4, 0x62164c);
  addBushCluster(hamGroup, 2.5, 0.25, -1.4, 0.9, 0xf272c4, 0x681c52);
  group.add(hamGroup);

  // --- 8. BEACHSIDE RESTAURANT (Right-Center Elevated Thatched Dining Pavilion) ---
  const restGroup = new THREE.Group();
  const restY = sampleStarlightBeachHeight(9.8, -2.4).y;
  restGroup.position.set(9.8, restY - 0.05, -2.4);

  // Sweeping elevated semi-circular wooden oceanfront deck on pilings
  const restDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.1, 0.34, 24), timberMat);
  restDeck.scale.set(1.18, 1, 0.86);
  restDeck.position.set(0, 0.32, 0.35);
  restDeck.castShadow = true;
  restDeck.receiveShadow = true;
  restGroup.add(restDeck);

  // Wooden deck railings & warm perimeter string lamps
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rx = Math.cos(a) * 5.45;
    const rz = 0.35 + Math.sin(a) * 4.05;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.85, 6), darkTimberMat);
    post.position.set(rx, 0.86, rz);
    restGroup.add(post);
    if (i % 2 === 0) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), warmLampMat);
      bulb.position.set(rx, 1.32, rz);
      restGroup.add(bulb);
    }
  }

  // Grand double-pitched thatched main restaurant roof + side circular dining turret
  const restMainBlock = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.85, 3.3), darkTimberMat);
  restMainBlock.position.set(0.65, 1.4, -0.35);
  restGroup.add(restMainBlock);
  addWarmGlowBox(restGroup, 5.1, 1.25, 3.45, 0.65, 1.35, -0.35, 0xffcf72, 1.65);

  const restRoof = new THREE.Mesh(new THREE.ConeGeometry(4.25, 1.85, 4), thatchMat);
  restRoof.scale.set(1.38, 1.0, 0.88);
  restRoof.rotation.y = Math.PI / 4;
  restRoof.position.set(0.65, 3.15, -0.35);
  restRoof.castShadow = true;
  restGroup.add(restRoof);

  // Left circular dining annex
  const annexRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.25, 10), thatchMat);
  annexRoof.position.set(-3.1, 2.55, 0.15);
  annexRoof.castShadow = true;
  restGroup.add(annexRoof);
  addWarmGlowBox(restGroup, 1.8, 0.9, 1.8, -3.1, 1.25, 0.15, 0xffd67e, 1.5);

  // Candlelit outdoor dining tables along the front ocean terrace
  for (let t = -3.0; t <= 3.2; t += 1.55) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.45, 8), timberMat);
    tbl.position.set(t, 0.72, 2.55);
    restGroup.add(tbl);
    const candle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), warmLampMat);
    candle.position.set(t, 1.02, 2.55);
    restGroup.add(candle);
  }
  group.add(restGroup);

  // Cliffside waterfall pouring from beneath Beachside Restaurant into the Bioluminescent Lagoon!
  const restCliff = createSculptedCliffCluster(2.4, 3.2, 1.9, stoneMat, true);
  restCliff.position.set(13.2, 0.85, 1.6);
  group.add(restCliff);
  const restWf = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.6), waterfallMat);
  restWf.position.set(12.8, 1.25, 2.95);
  group.add(restWf);
  addMist(12.8, 0.2, 3.3, 2.8, 0x62f8ff);

  // --- 9. SUNSET VIEWING DECK (Top-Left Elevated Cliffside Two-Tier Gazebo) ---
  const sunGroup = new THREE.Group();
  const sunY = sampleStarlightBeachHeight(-16.2, -11.4).y;
  sunGroup.position.set(-16.2, sunY - 0.05, -11.4);

  const sunPlatform = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 3.8), timberMat);
  sunPlatform.position.y = 0.18;
  sunPlatform.receiveShadow = true;
  sunGroup.add(sunPlatform);

  // Two-tier viewing gazebo on the left side of the deck
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.85, 6), darkTimberMat);
    col.position.set(-0.9 + Math.cos(a) * 1.25, 1.25, Math.sin(a) * 1.25);
    col.castShadow = true;
    sunGroup.add(col);
  }
  const sunRoof1 = new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.95, 8), thatchMat);
  sunRoof1.position.set(-0.9, 2.55, 0);
  sunRoof1.castShadow = true;
  sunGroup.add(sunRoof1);
  const sunRoof2 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.72, 8), thatchMat);
  sunRoof2.position.set(-0.9, 3.28, 0);
  sunGroup.add(sunRoof2);
  addWarmGlowBox(sunGroup, 1.6, 0.85, 1.6, -0.9, 1.35, 0, 0xffcf70, 1.7);

  // Stone staircase descending from Sunset Viewing Deck toward Hammock Garden
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.65), stoneMat);
    step.position.set(1.8 + s * 0.28, -0.15 - s * 0.34, 1.9 + s * 0.56);
    sunGroup.add(step);
  }
  group.add(sunGroup);

  // Towering rocky peak & cascading waterfall beside Sunset Viewing Deck (upper-left background!)
  const nwCliff = createSculptedCliffCluster(3.4, 5.4, 2.4, stoneMat, true);
  nwCliff.position.set(-10.2, 2.8, -13.2);
  group.add(nwCliff);
  const nwWf = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.4), waterfallMat);
  nwWf.position.set(-9.6, 3.2, -10.8);
  nwWf.rotation.y = 0.22;
  group.add(nwWf);
  addMist(-9.6, 1.0, -10.2, 3.2, 0x72f8ff);

  // --- 10. BIOLUMINESCENT LAGOON (Bottom-Right Glowing Cyan Cove, Arched Bridge & Gazebo) ---
  const lagoonBridge = createArchedWoodenBridge(
    new THREE.Vector3(6.8, 1.15, 9.8),
    new THREE.Vector3(17.8, 1.1, 7.6),
    2.15,
    timberMat,
    warmLampMat
  );
  group.add(lagoonBridge);

  // Cozy waterside thatched gazebo overlooking the glowing lagoon (bottom-right)
  const lagGaz = new THREE.Group();
  lagGaz.position.set(18.6, 1.15, 10.6);
  const lgDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 2.2), timberMat);
  lgDeck.position.y = 0.1;
  lagGaz.add(lgDeck);
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.85, 0.85]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.55, 6), darkTimberMat);
      col.position.set(sx, 0.95, sz);
      lagGaz.add(col);
    }
  }
  const lgRoof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.1, 4), thatchMat);
  lgRoof.rotation.y = Math.PI / 4;
  lgRoof.position.y = 2.15;
  lagGaz.add(lgRoof);
  addWarmGlowBox(lagGaz, 1.25, 0.65, 1.2, 0, 0.82, 0, 0xffcc68, 1.6);
  group.add(lagGaz);

  // Lagoon waterfall cascading over rocks on the far right of the lagoon
  const lagWf = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), waterfallMat);
  lagWf.position.set(17.4, 0.95, 6.2);
  lagWf.rotation.y = -0.45;
  group.add(lagWf);
  addMist(17.1, 0.15, 6.6, 2.6, 0x52fbff);

  // Sculpted foreground rocky lagoon islets & glowing bioluminescent mist
  const fgRock1 = createSculptedCliffCluster(2.2, 2.4, 4.3, stoneMat, true);
  fgRock1.position.set(5.4, 0.4, 13.8);
  group.add(fgRock1);
  const fgRock2 = createSculptedCliffCluster(2.0, 2.0, 5.7, stoneMat, true);
  fgRock2.position.set(18.2, 0.35, 13.2);
  group.add(fgRock2);
  addMist(12.6, 0.25, 8.8, 5.2, 0x38f8ff);

  // ==================== TROPICAL PALMS, DISTANT SEA STACKS, SAILBOATS & SKY LANTERNS ====================

  const palmSpecs: Array<[number, number, number, number]> = [
    [-19.2, 11.4, 1.15, 0.4],
    [-10.4, 11.8, 1.1, -0.5],
    [-8.6, 9.2, 1.0, 1.2],
    [-18.8, 6.4, 1.15, 0.9],
    [-12.2, 5.4, 1.12, -1.1],
    [-11.2, 2.2, 1.08, 0.3],
    [-18.4, -0.4, 1.1, 1.8],
    [-11.4, -4.6, 1.05, -0.7],
    [-17.8, -6.8, 1.15, 0.5],
    [-6.6, -8.8, 1.05, -1.4],
    [-1.4, -8.6, 1.1, 0.8],
    [3.8, -6.8, 1.05, -0.4],
    [6.4, -5.8, 1.0, 1.5],
    [13.4, -5.4, 1.05, -0.9],
    [15.4, 4.6, 0.95, 0.6],
    [6.8, 11.8, 1.0, -1.2],
    [19.2, 9.4, 0.95, 2.1],
    [2.6, 11.2, 1.05, 0.2],
  ];
  for (const [px, pz, sc, ry] of palmSpecs) {
    const py = sampleStarlightBeachHeight(px, pz).y;
    if (py < 0.25) continue;
    addLushPalmTree(group, px, py - 0.05, pz, sc, ry);
  }

  const lampCoords: Array<[number, number]> = [
    [-12.2, 13.6],
    [-7.6, 13.2],
    [-12.4, 8.8],
    [-13.4, 1.2],
    [-12.6, -6.4],
    [-3.4, -3.4],
    [4.4, -0.8],
    [11.4, 1.2],
    [-14.2, -9.2],
  ];
  for (const [lx, lz] of lampCoords) {
    addCoastalLamp(lx, lz, 1.15);
  }

  // Distant rocky tropical sea-stack islands on the moonlit ocean horizon
  const seaStackSpecs: Array<[number, number, number, number]> = [
    [-4.5, -24.5, 4.2, 4.6],
    [5.8, -26.0, 3.6, 5.4],
    [15.5, -27.5, 3.2, 3.4],
    [26.5, -22.0, 4.0, 4.2],
  ];
  for (const [sx, sz, sr, sh] of seaStackSpecs) {
    const stack = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 7), seaStackMat);
    stack.position.set(sx, sh * 0.38 - 0.8, sz);
    group.add(stack);
  }

  // Animated Moonlit Sailboats gliding peacefully on the eastern ocean
  const sailboats: Array<{
    mesh: THREE.Group;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }> = [];
  const boatConfigs: Array<[number, number, number, number, number]> = [
    [9.4, -15.4, 2.2, 1.2, 0.14],
    [20.2, -13.6, 2.5, 1.4, -0.12],
    [24.4, 1.6, 1.2, 0.8, 0.09],
  ];
  boatConfigs.forEach(([cx, cz, rx, rz, spd], idx) => {
    const boat = createMoonlitSailboat(darkTimberMat, warmLampMat);
    group.add(boat);
    sailboats.push({ mesh: boat, cx, cz, rx, rz, speed: spd, phase: idx * 2.3 });
  });

  // Floating Glowing Sky Lanterns drifting gently above the moonlit sea
  const skyLanterns: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number; speed: number }> = [];
  const lanternStarts: Array<[number, number, number]> = [
    [2.8, 8.2, -17.5],
    [6.4, 5.8, -14.8],
    [11.2, 10.6, -18.2],
    [15.6, 6.4, -15.4],
    [22.4, 7.2, -12.6],
    [25.6, 8.8, -9.8],
    [18.8, 11.4, -20.0],
    [8.2, 12.2, -22.5],
    [23.2, 5.4, -6.2],
  ];
  lanternStarts.forEach(([lx, ly, lz], idx) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.44, 8), lanternAmberMat);
    mesh.position.set(lx, ly, lz);
    group.add(mesh);
    skyLanterns.push({
      mesh,
      baseX: lx,
      baseY: ly,
      baseZ: lz,
      phase: idx * 1.15,
      speed: 0.45 + (idx % 3) * 0.14,
    });
  });

  // Soft night horizon clouds
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  for (let i = 0; i < 6; i++) {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: i % 2 === 0 ? 0x625894 : 0x7a5688,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    const cx = -22 + i * 9.5;
    const cy = 8.4 + (i % 3) * 1.4;
    const cz = -22.5 - (i % 2) * 5.0;
    spr.position.set(cx, cy, cz);
    spr.scale.set(13.5, 4.4, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.35 + (i % 3) * 0.15 });
  }

  // Drifting warm coastal fireflies & cyan bioluminescent sea-mist sparkles
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const mBaseX = new Float32Array(moteCount);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  const cCyan = new THREE.Color(0x46f8ff);
  const cGold = new THREE.Color(0xffd274);
  for (let i = 0; i < moteCount; i++) {
    const isLagoonSpark = i < 45;
    const mx = isLagoonSpark
      ? 12.6 + Math.sin(i * 11.7) * 5.4
      : (Math.sin(i * 17.3) * 0.5 + Math.cos(i * 6.7) * 0.5) * 23;
    const mz = isLagoonSpark
      ? 8.4 + Math.cos(i * 9.3) * 4.4
      : (Math.cos(i * 14.1) * 0.5 + Math.sin(i * 5.9) * 0.5) * 16;
    const my = isLagoonSpark ? 0.35 + ((i * 17) % 100) * 0.018 : 1.6 + ((i * 29) % 100) * 0.07;
    motePositions[i * 3 + 0] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    mBaseX[i] = mx;
    mBaseY[i] = my;
    mPhase[i] = i * 0.67;
    const col = isLagoonSpark || i % 3 === 0 ? cCyan : cGold;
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
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ==================== INTERACTIVE HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of STARLIGHT_BEACH_SUBLOCATIONS) {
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
      color: 0x46f0e4,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.4, 4.4, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  const defaultCameraPosition = new THREE.Vector3(0.0, 21.6, 35.0);
  const defaultCameraTarget = new THREE.Vector3(0.4, 1.8, -0.4);
  const portraitCameraPosition = new THREE.Vector3(0.0, 29.8, 45.0);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'starlight_beach',
    config: STARLIGHT_BEACH_CONFIG,
    group,
    lighting: {
      fogColor: 0x161b3e,
      fogDensity: 0.0018,
      envIntensity: 0.44,
      hemiSkyColor: 0x8eb0f8,
      hemiGroundColor: 0x1e2b42,
      hemiIntensity: 1.05,
      keyColor: 0xc8dcff,
      keyIntensity: 1.48,
      keyPosition: [26, 26, -24],
      rimColor: 0xffb876,
      rimIntensity: 0.78,
      rimPosition: [-22, 16, 22],
      bloomStrength: 0.24,
      bloomThreshold: 1.02,
      exposure: 1.02,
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
      const sub = STARLIGHT_BEACH_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of STARLIGHT_BEACH_SUBLOCATIONS) {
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

      // 1. Gently gliding moonlit sailboats
      for (const sb of sailboats) {
        const a = elapsed * sb.speed + sb.phase;
        const nx = sb.cx + Math.cos(a) * sb.rx;
        const nz = sb.cz + Math.sin(a) * sb.rz;
        sb.mesh.position.set(nx, 0.02 + Math.sin(elapsed * 1.9 + sb.phase) * 0.04, nz);
        sb.mesh.rotation.y = Math.atan2(-Math.sin(a) * sb.rx * sb.speed, Math.cos(a) * sb.rz * sb.speed);
        sb.mesh.rotation.z = Math.sin(elapsed * 1.5 + sb.phase) * 0.045;
      }

      // 2. Floating orange-gold sky lanterns rising gently over the ocean
      for (const lan of skyLanterns) {
        lan.mesh.position.x = lan.baseX + Math.sin(elapsed * 0.42 + lan.phase) * 0.65;
        lan.mesh.position.y = lan.baseY + Math.sin(elapsed * lan.speed + lan.phase) * 0.72;
        lan.mesh.position.z = lan.baseZ + Math.cos(elapsed * 0.35 + lan.phase) * 0.45;
      }

      // 3. Drifting night clouds, bioluminescent mist, and firefly/plankton sparkles
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.04 * c.speed + c.baseX) * 2.5;
      }
      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.1 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.62 * pulse, 1);
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setX(i, mBaseX[i] + Math.sin(elapsed * 0.6 + mPhase[i]) * 0.48);
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.1 + mPhase[i]) * 0.36);
      }
      attr.needsUpdate = true;

      // 4. Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = STARLIGHT_BEACH_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.35, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.82 : 0.48;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.8 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.56 : 0.32;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
