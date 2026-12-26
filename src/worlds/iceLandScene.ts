import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
} from '../scenes/exploreShaders';
import {
  addWarmGlowBox,
  createAngularCragGeometry,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  ICE_LAND_CONFIG,
  ICE_LAND_SUBLOCATIONS,
} from './iceLandData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface IceLandTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.42 + 1.1) * Math.cos(z * 0.39 - 0.8);
  const s2 = Math.sin(x * 0.88 - z * 0.76 + 2.1) * 0.5;
  const s3 = Math.cos(x * 1.62 + z * 1.44 - 0.5) * 0.25;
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
 * Creates a crisp illuminated golden archway plaque ("SISHNA-WORLD") for Snowfall Arrival Village.
 */
function createArrivalArchSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#1e3050');
  grad.addColorStop(0.5, '#2b4770');
  grad.addColorStop(1, '#1a2a46');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#ffd984';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.strokeStyle = 'rgba(170, 232, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffd070';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff3cf';
  ctx.font = 'bold 46px serif';
  ctx.fillText('SISHNA-WORLD', 256, 66, 456);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Evaluates water/ice basin depressions across Ice Land:
 * - Central Frozen Lake (with central gazebo island & southern cabin islet)
 * - Bottom-left Arctic Harbour bay at Snowfall Arrival Village
 * - Mid-left Frozen Waterfall plunge pool
 * - Foreground-center deep glacial chasm beneath Glacier Bridge
 * - Lower-right icy stream flowing past Snow Village
 */
function sampleIceBasin(x: number, z: number): {
  lakeMask: number;
  harborMask: number;
  chasmMask: number;
  streamMask: number;
  wfPoolMask: number;
} {
  // 1. Central Frozen Lake basin
  const dLake = Math.hypot((x + 0.6) / 9.4, (z + 0.6) / 6.2);
  let lakeMask = 1.0 - smoothstep(0.68, 1.04, dLake);

  // Exclude central island & southern mini islet inside Frozen Lake
  const dCenterIsle = Math.hypot((x + 0.6) / 2.5, (z + 1.4) / 1.9);
  const dSouthIsle = Math.hypot((x - 3.6) / 2.0, (z - 2.6) / 1.55);
  const isleKeep = Math.max(
    1.0 - smoothstep(0.58, 1.05, dCenterIsle),
    1.0 - smoothstep(0.55, 1.05, dSouthIsle)
  );
  lakeMask = Math.max(0, lakeMask - isleKeep * 1.15);

  // 2. Bottom-left Arctic Harbour water (below Snowfall Arrival Village)
  const dHarbor = Math.hypot((x + 16.4) / 9.2, (z - 16.4) / 5.4);
  const harborMask = 1.0 - smoothstep(0.52, 1.02, dHarbor);

  // 3. Mid-left Frozen Waterfall plunge pool
  const dWfPool = Math.hypot((x + 14.8) / 3.8, (z - 3.4) / 2.6);
  const wfPoolMask = 1.0 - smoothstep(0.55, 1.05, dWfPool);

  // 4. Deep glacial chasm beneath Glacier Bridge (foreground-center)
  const dChasm = Math.hypot((x + 0.2) / 6.6, (z - 10.6) / 5.8);
  const chasmMask = 1.0 - smoothstep(0.45, 1.02, dChasm);

  // 5. Lower-right icy stream meandering past Snow Village
  const streamZ = 9.2 + Math.sin((x - 10.0) * 0.42) * 1.2 + smoothstep(8.0, 18.0, x) * 1.1;
  const dEastStream = Math.abs(z - streamZ);
  const streamMask =
    (1.0 - smoothstep(0.95, 2.05, dEastStream)) *
    smoothstep(7.2, 10.0, x) *
    (1.0 - smoothstep(18.5, 22.0, x));

  return { lakeMask, harborMask, chasmMask, streamMask, wfPoolMask };
}

/**
 * Continuous sculpted snowy alpine terrain heightfield matching the uploaded Ice Land map reference.
 */
function sampleIceLandHeight(x: number, z: number): {
  y: number;
  lakeMask: number;
  harborMask: number;
  chasmMask: number;
  isPath: boolean;
  isRockSlope: boolean;
} {
  const n = hashNoise(x * 0.36, z * 0.36);
  const detail = hashNoise(x * 1.12, z * 1.12) * 0.34;

  // Base rolling snowy valley floor
  let y = 1.75 + n * 0.45 + detail * 0.16;

  // 1. Northern Lights Viewpoint soaring alpine summit (top-left)
  const dAuroraPeak = Math.hypot((x + 12.2) / 7.8, (z + 11.8) / 6.6);
  if (dAuroraPeak < 1.0) {
    y += Math.pow(1.0 - dAuroraPeak, 1.2) * 5.6 + Math.abs(detail) * 0.9;
  }
  const dAuroraPad = Math.hypot((x + 11.8) / 3.0, (z + 11.4) / 2.5);
  if (dAuroraPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 6.4, smoothstep(1.0, 0.25, dAuroraPad) * 0.9);
  }

  // 2. Snow Mountain Trail western alpine ridge (upper-left)
  const dTrailSlope = Math.hypot((x + 15.2) / 7.6, (z + 4.4) / 6.2);
  if (dTrailSlope < 1.0) {
    y += Math.pow(1.0 - dTrailSlope, 1.25) * 2.55 + Math.abs(detail) * 0.45;
  }

  // 3. Frozen Waterfall cliff behind the mid-left cascade
  const dWfCliff = Math.hypot((x + 17.8) / 5.2, (z - 0.6) / 4.2);
  if (dWfCliff < 1.0) {
    y += Math.pow(1.0 - dWfCliff, 1.3) * 4.4 + Math.abs(detail) * 0.8;
  }

  // 4. Ice Castle elevated northern cliff plateau (top-center)
  const dCastle = Math.hypot((x - 0.6) / 8.2, (z + 10.6) / 5.4);
  if (dCastle < 1.0) {
    y += Math.pow(1.0 - dCastle, 1.18) * 3.15;
  }
  const dCastlePad = Math.hypot((x - 0.6) / 5.2, (z + 9.8) / 3.2);
  if (dCastlePad < 1.0) {
    y = THREE.MathUtils.lerp(y, 4.1, smoothstep(1.0, 0.35, dCastlePad) * 0.92);
  }

  // 5. Crystal Ice Palace elevated northeast terrace (top-right)
  const dPalace = Math.hypot((x - 14.2) / 8.4, (z + 9.6) / 5.6);
  if (dPalace < 1.0) {
    y += Math.pow(1.0 - dPalace, 1.18) * 2.95;
  }
  const dPalacePad = Math.hypot((x - 14.2) / 5.4, (z + 9.0) / 3.4);
  if (dPalacePad < 1.0) {
    y = THREE.MathUtils.lerp(y, 3.85, smoothstep(1.0, 0.35, dPalacePad) * 0.92);
  }

  // 6. Ice Sculpture Garden smooth eastern terrace (mid-right)
  const dGarden = Math.hypot((x - 14.8) / 6.2, (z + 0.8) / 4.2);
  if (dGarden < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.02 + n * 0.08, smoothstep(1.0, 0.28, dGarden) * 0.9);
  }

  // 7. Snow Village cozy lower-right hillside (lower-right)
  const dVillage = Math.hypot((x - 14.0) / 6.8, (z - 6.8) / 4.8);
  if (dVillage < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.85 + n * 0.14, smoothstep(1.0, 0.28, dVillage) * 0.88);
  }

  // 8. Snowfall Arrival Village gentle harbour terrace (bottom-left)
  const dArrival = Math.hypot((x + 14.6) / 6.6, (z - 11.2) / 4.8);
  if (dArrival < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.32 + n * 0.08, smoothstep(1.0, 0.25, dArrival) * 0.92);
  }

  // 9. Glacier Bridge cliff abutments on west & east sides of the chasm
  const dAbutW = Math.hypot((x + 7.4) / 3.6, (z - 7.8) / 3.2);
  const dAbutE = Math.hypot((x - 7.2) / 3.6, (z - 7.8) / 3.2);
  if (dAbutW < 1.0) y = THREE.MathUtils.lerp(y, 2.55, smoothstep(1.0, 0.25, dAbutW) * 0.88);
  if (dAbutE < 1.0) y = THREE.MathUtils.lerp(y, 2.55, smoothstep(1.0, 0.25, dAbutE) * 0.88);

  // 10. Framing alpine ridges along far north & far sides
  const northRim = smoothstep(-13.8, -23.5, z);
  if (northRim > 0) {
    y += northRim * (6.2 + Math.abs(Math.sin(x * 0.24)) * 5.2);
  }
  const sideRim = smoothstep(21.5, 29.0, Math.abs(x));
  if (sideRim > 0) {
    y += sideRim * (3.2 + Math.abs(Math.cos(z * 0.28)) * 2.8);
  }

  // 11. Carve Frozen Lake, Arctic Harbour, Glacial Chasm, Waterfall Pool & Stream
  const b = sampleIceBasin(x, z);
  if (b.lakeMask > 0.01) {
    y = THREE.MathUtils.lerp(y, 0.15, smoothstep(0.06, 0.76, b.lakeMask));
  }
  if (b.harborMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -0.85, smoothstep(0.05, 0.72, b.harborMask));
  }
  if (b.wfPoolMask > 0.01) {
    y = THREE.MathUtils.lerp(y, 0.25, smoothstep(0.05, 0.75, b.wfPoolMask));
  }
  if (b.chasmMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -3.4, smoothstep(0.05, 0.72, b.chasmMask));
  }
  if (b.streamMask > 0.01) {
    y = THREE.MathUtils.lerp(y, 0.12, smoothstep(0.06, 0.78, b.streamMask));
  }

  // Raise Frozen Lake's central island and southern cabin islet cleanly above ice
  const dCenterIsle = Math.hypot((x + 0.6) / 2.5, (z + 1.4) / 1.9);
  if (dCenterIsle < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.4, 1.52, smoothstep(1.0, 0.22, dCenterIsle)));
  }
  const dSouthIsle = Math.hypot((x - 3.6) / 2.0, (z - 2.6) / 1.55);
  if (dSouthIsle < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(0.4, 1.38, smoothstep(1.0, 0.22, dSouthIsle)));
  }

  // Snow-cleared stone/cobble paths connecting landmarks
  const pathArrivalToBridge =
    Math.abs(z - (10.4 - (x + 14.0) * 0.34)) < 1.1 && x > -14.5 && x < -6.8;
  const pathBridgeToVillage =
    Math.abs(z - (7.6 - (x - 7.0) * 0.12)) < 1.1 && x > 6.8 && x < 14.8;
  const pathVillageToGarden =
    Math.abs(x - (14.4 + Math.sin(z * 0.35) * 0.8)) < 1.05 && z > -2.0 && z < 7.2;
  const pathWestTrail =
    Math.abs(x - (-14.8 + Math.sin(z * 0.45) * 2.1)) < 1.05 && z > -11.0 && z < 2.2;

  const isPath =
    b.lakeMask < 0.12 &&
    b.harborMask < 0.12 &&
    b.chasmMask < 0.12 &&
    (pathArrivalToBridge || pathBridgeToVillage || pathVillageToGarden || pathWestTrail);

  const isRockSlope = y > 3.6 && Math.abs(detail) > 0.12;

  return {
    y,
    lakeMask: b.lakeMask,
    harborMask: b.harborMask,
    chasmMask: b.chasmMask,
    isPath,
    isRockSlope,
  };
}

/**
 * Starry Arctic Midnight Sky Dome Shader with subtle rose-violet twilight horizon glow.
 */
function createIceLandSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x050a22) },
      uMidSky: { value: new THREE.Color(0x132656) },
      uHorizon: { value: new THREE.Color(0x3a528a) },
      uEastGlow: { value: new THREE.Color(0xc88cb8) },
      uAuroraGlow: { value: new THREE.Color(0x28d6a8) },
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
      uniform vec3 uEastGlow;
      uniform vec3 uAuroraGlow;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.78, h));

        // Soft violet-rose alpine dusk glow on the far eastern horizon
        float eastDot = max(dot(d, normalize(vec3(0.78, 0.14, -0.60))), 0.0);
        col += uEastGlow * pow(eastDot, 4.5) * 0.36;

        // Ambient emerald-cyan aurora sky bounce in the northwest sky
        float nwDot = max(dot(d, normalize(vec3(-0.52, 0.34, -0.78))), 0.0);
        col += uAuroraGlow * pow(nwDot, 3.8) * 0.28;

        // Crisp twinkling arctic stars
        vec2 starUv = floor(d.xz / max(d.y + 0.22, 0.08) * 165.0);
        float star = step(0.9958, hash(starUv)) * smoothstep(0.14, 0.56, h);
        col += vec3(0.88, 0.95, 1.0) * star * 0.82;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Animated 3D Aurora Borealis Curtain Shader (emerald green -> luminous cyan -> ethereal violet).
 */
function createAuroraBorealisShader(phaseOffset: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phaseOffset },
      uGreen: { value: new THREE.Color(0x28ff9e) },
      uCyan: { value: new THREE.Color(0x36e6ff) },
      uViolet: { value: new THREE.Color(0xa652ff) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uv.x * 7.5 + uTime * 0.75 + uPhase) * 1.45
                   + cos(uv.x * 13.0 - uTime * 0.45 + uPhase * 1.7) * 0.65;
        p.z += sway;
        p.y += sin(uv.x * 5.0 + uTime * 0.5 + uPhase) * 0.65;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhase;
      uniform vec3 uGreen;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      varying vec2 vUv;

      void main() {
        // Vertical ribbon rays
        float ray1 = sin(vUv.x * 26.0 + uTime * 0.9 + uPhase) * 0.5 + 0.5;
        float ray2 = sin(vUv.x * 52.0 - uTime * 1.3 + uPhase * 2.1) * 0.5 + 0.5;
        float rays = pow(ray1 * 0.62 + ray2 * 0.38, 1.6);

        // Soft vertical curtain profile (brightest near lower edge, fading upward)
        float vFade = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
        // Soft horizontal ends
        float hFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        vec3 col = mix(uGreen, uCyan, smoothstep(0.15, 0.55, vUv.y));
        col = mix(col, uViolet, smoothstep(0.45, 0.92, vUv.y + sin(vUv.x * 6.0 + uTime * 0.4) * 0.12));

        float alpha = vFade * hFade * (0.28 + rays * 0.58);
        gl_FragColor = vec4(col * (0.85 + rays * 0.75), alpha);
      }
    `,
  });
}

/**
 * Luminous Cracked Frozen Lake Ice Shader with glowing cyan fracture veins & subtle shimmer.
 */
function createFrozenIceLakeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepIce: { value: new THREE.Color(0x165e9e) },
      uMidIce: { value: new THREE.Color(0x46b2e8) },
      uFrost: { value: new THREE.Color(0xc8f0ff) },
      uCrackGlow: { value: new THREE.Color(0x8af6ff) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepIce;
      uniform vec3 uMidIce;
      uniform vec3 uFrost;
      uniform vec3 uCrackGlow;
      varying vec3 vWorldPos;

      // Procedural Voronoi-like angular fracture cracks in ice
      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float voronoiEdge(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md = 8.0;
        vec2 mr = vec2(0.0);
        vec2 mg = vec2(0.0);
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) {
              md = d;
              mr = r;
              mg = g;
            }
          }
        }
        md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = mg + vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            if (dot(mr - r, mr - r) > 0.0001) {
              md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
            }
          }
        }
        return md;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e1 = voronoiEdge(p * 0.36);
        float e2 = voronoiEdge(p * 0.85 + vec2(3.7, -2.1));
        float majorCrack = 1.0 - smoothstep(0.0, 0.065, e1);
        float minorCrack = (1.0 - smoothstep(0.0, 0.045, e2)) * 0.55;
        float crack = clamp(majorCrack + minorCrack, 0.0, 1.0);

        float distCenter = length((p - vec2(-0.6, -0.6)) / vec2(9.2, 6.0));
        float frostEdge = smoothstep(0.68, 1.02, distCenter);

        float shimmer = sin(p.x * 1.4 + uTime * 1.2) * cos(p.y * 1.3 - uTime * 0.9) * 0.5 + 0.5;
        vec3 col = mix(uDeepIce, uMidIce, clamp(0.45 + shimmer * 0.25 + (1.0 - distCenter) * 0.28, 0.0, 1.0));
        col = mix(col, uFrost, frostEdge * 0.72);

        float pulse = 0.78 + 0.22 * sin(uTime * 1.8 + p.x * 0.45 - p.y * 0.35);
        col += uCrackGlow * crack * (0.72 * pulse);

        // Subtle warm golden lantern glint near center island
        float islandGlow = 1.0 - smoothstep(1.2, 4.8, length(p - vec2(-0.6, -1.4)));
        col += vec3(1.0, 0.85, 0.52) * islandGlow * 0.16;

        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Arctic Harbour Open Water Shader for Snowfall Arrival Village bay.
 */
function createArcticHarborWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x36c8e8) },
      uDeep: { value: new THREE.Color(0x0c426e) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.8 + uTime * 1.7) * 0.025 + cos(wp.z * 0.9 - uTime * 1.4) * 0.02;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 2.1 + uTime * 1.4) * cos(p.y * 1.9 - uTime * 1.2) * 0.5 + 0.5;
        float w2 = sin(p.x * 3.8 - uTime * 1.9) * cos(p.y * 3.2 + uTime * 1.5) * 0.5 + 0.5;
        vec3 col = mix(uDeep, uShallow, clamp(0.32 + w1 * 0.42, 0.0, 1.0));
        float glint = smoothstep(0.82, 0.98, w1 * w2);
        col += vec3(0.85, 0.96, 1.0) * glint * 0.55;
        gl_FragColor = vec4(col, 0.90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Shimmering Frozen Waterfall Ice Curtain Shader.
 */
function createFrozenWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(0xd8f8ff) },
      uMidColor: { value: new THREE.Color(0x46d8ff) },
      uDeepColor: { value: new THREE.Color(0x1674c4) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      varying vec2 vUv;
      void main() {
        float rib = sin(vUv.x * 24.0) * 0.5 + 0.5;
        float glint = pow(sin(vUv.y * 18.0 + uTime * 1.6 + vUv.x * 9.0) * 0.5 + 0.5, 4.0);
        vec3 col = mix(uDeepColor, uMidColor, clamp(0.45 + rib * 0.4, 0.0, 1.0));
        col = mix(col, uTopColor, smoothstep(0.65, 1.0, vUv.y) * 0.65 + glint * 0.35);
        float alpha = (0.76 + rib * 0.2) * smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Builds a snow-covered alpine timber cottage with thick white snow roof, chimney, and warm glowing windows.
 */
function createSnowCottage(
  woodMat: THREE.Material,
  darkWoodMat: THREE.Material,
  snowRoofMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Stone/timber base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 1.95), darkWoodMat);
  base.position.y = 0.21;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Warm timber walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.22, 1.55), woodMat);
  body.position.set(0, 1.02, -0.04);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Steep snow-blanketed roof
  const roofGeo = new THREE.ConeGeometry(1.66, 1.18, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, snowRoofMat);
  roof.position.set(0, 2.2, -0.04);
  roof.scale.set(1.12, 1.0, 0.96);
  roof.castShadow = true;
  g.add(roof);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.74, 0.26), darkWoodMat);
  chimney.position.set(0.56, 2.38, -0.32);
  g.add(chimney);

  // Warm golden doorway & glowing windows
  addWarmGlowBox(g, 0.4, 0.66, 0.08, 0, 0.8, 0.75, 0xffd27a, 2.0);
  addWarmGlowBox(g, 0.34, 0.34, 0.08, -0.56, 1.1, 0.75, 0xffe29a, 1.9);
  addWarmGlowBox(g, 0.34, 0.34, 0.08, 0.56, 1.1, 0.75, 0xffe29a, 1.9);
  addWarmGlowBox(g, 0.08, 0.36, 0.42, 0.97, 1.1, -0.04, 0xffd98a, 1.7);
  addWarmGlowBox(g, 0.08, 0.36, 0.42, -0.97, 1.1, -0.04, 0xffd98a, 1.7);

  // Subtle crystalline icicles along front eave
  const icicleMat = new THREE.MeshStandardMaterial({
    color: 0xc8f4ff,
    emissive: 0x3ec8ff,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.15,
  });
  for (let i = -3; i <= 3; i++) {
    const ih = 0.16 + ((Math.abs(i * 3) + 1) % 3) * 0.06;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.032, ih, 4), icicleMat);
    ic.rotation.x = Math.PI;
    ic.position.set(i * 0.28, 1.62 - ih * 0.5, 0.84);
    g.add(ic);
  }

  return g;
}

/**
 * Merges an array of non-indexed or indexed BufferGeometries that share position, normal, and optional color attributes.
 */
function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    if (!g.attributes.normal) g.computeVertexNormals();
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const col = g.attributes.color as THREE.BufferAttribute | undefined;

    for (let i = 0; i < pos.count; i++) {
      const idx = (offset + i) * 3;
      positions[idx] = pos.getX(i);
      positions[idx + 1] = pos.getY(i);
      positions[idx + 2] = pos.getZ(i);
      normals[idx] = norm.getX(i);
      normals[idx + 1] = norm.getY(i);
      normals[idx + 2] = norm.getZ(i);
      if (col) {
        colors[idx] = col.getX(i);
        colors[idx + 1] = col.getY(i);
        colors[idx + 2] = col.getZ(i);
      } else {
        colors[idx] = 1;
        colors[idx + 1] = 1;
        colors[idx + 2] = 1;
      }
    }
    offset += pos.count;
    if (g !== geos[nonIndexed.indexOf(g)]) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

/**
 * Builds realistic, organic multi-tiered snow-laden evergreen spruce/pine geometries
 * with natural bark trunk, drooping scalloped branching boughs, and soft layered snow caps.
 */
function createOrganicPineGeometries(): {
  trunkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  snowGeo: THREE.BufferGeometry;
} {
  // 1. Natural tapered cedar/spruce trunk with gentle root flare
  const trunkGeo = new THREE.CylinderGeometry(0.05, 0.16, 1.55, 7, 4);
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    // Subtle root flare near base (y < -0.5)
    if (y < -0.45) {
      const flare = 1.0 + Math.pow((-0.45 - y) / 0.35, 1.5) * 0.42;
      const angle = Math.atan2(z, x);
      const lobe = 1.0 + Math.sin(angle * 4.0) * 0.14;
      tPos.setX(i, x * flare * lobe);
      tPos.setZ(i, z * flare * lobe);
    }
  }
  trunkGeo.translate(0, 0.72, 0);
  trunkGeo.computeVertexNormals();

  // 2. Multi-tiered organic drooping spruce boughs (4 overlapping frond tiers + crown tuft)
  const foliageTiers: THREE.BufferGeometry[] = [];
  const snowTiers: THREE.BufferGeometry[] = [];

  const tierSpecs: Array<{
    y: number;
    rBottom: number;
    rTop: number;
    h: number;
    lobes: number;
    phase: number;
    droop: number;
    snowCoverage: number;
  }> = [
    { y: 1.08, rBottom: 1.06, rTop: 0.26, h: 0.92, lobes: 7, phase: 0.0, droop: 0.22, snowCoverage: 0.72 },
    { y: 1.66, rBottom: 0.88, rTop: 0.22, h: 0.86, lobes: 7, phase: 0.48, droop: 0.20, snowCoverage: 0.78 },
    { y: 2.22, rBottom: 0.68, rTop: 0.16, h: 0.78, lobes: 6, phase: 1.02, droop: 0.17, snowCoverage: 0.84 },
    { y: 2.74, rBottom: 0.46, rTop: 0.04, h: 0.74, lobes: 5, phase: 1.65, droop: 0.13, snowCoverage: 0.92 },
  ];

  const cDeepNeedle = new THREE.Color(0x103028);
  const cMidPine = new THREE.Color(0x1f523e);
  const cBrightTip = new THREE.Color(0x317056);
  const cSnowShadow = new THREE.Color(0x9ec0e6);
  const cSnowBright = new THREE.Color(0xe6f3ff);
  const tmpC = new THREE.Color();

  for (const t of tierSpecs) {
    // Organic scalloped bough skirt
    const fGeo = new THREE.CylinderGeometry(t.rTop, t.rBottom, t.h, 18, 3, false);
    const fPos = fGeo.attributes.position as THREE.BufferAttribute;
    const fCols = new Float32Array(fPos.count * 3);

    for (let i = 0; i < fPos.count; i++) {
      const x = fPos.getX(i);
      const y = fPos.getY(i);
      const z = fPos.getZ(i);
      const r = Math.hypot(x, z);
      const ny = clamp01((y + t.h * 0.5) / t.h); // 0 at bottom rim, 1 at top
      const angle = Math.atan2(z, x);

      if (r > 0.01) {
        // Radial branching frond lobes + natural irregularity
        const branchWave = Math.sin(angle * t.lobes + t.phase) * 0.24 + Math.cos(angle * (t.lobes * 2 - 1) - t.phase) * 0.09;
        const radialScale = 1.0 + branchWave * (1.0 - ny * 0.55);
        const nx = x * radialScale;
        const nz = z * radialScale;
        // Downward bough droop at outer tips
        const droopAmt = Math.pow(1.0 - ny, 1.35) * t.droop * (0.75 + Math.max(0, branchWave) * 1.4);
        fPos.setXYZ(i, nx, y - droopAmt, nz);

        // Rich pine needle vertex shading: dark shadow inside, lush evergreen at bough tips
        const tipMix = clamp01((1.0 - ny) * 0.65 + Math.max(0, branchWave) * 1.1);
        tmpC.copy(cDeepNeedle).lerp(cMidPine, clamp01(ny * 0.5 + tipMix * 0.55));
        tmpC.lerp(cBrightTip, clamp01(tipMix * 0.55));
      } else {
        tmpC.copy(cDeepNeedle);
      }

      fCols[i * 3] = tmpC.r;
      fCols[i * 3 + 1] = tmpC.g;
      fCols[i * 3 + 2] = tmpC.b;
    }
    fGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
    fGeo.translate(0, t.y, 0);
    fGeo.computeVertexNormals();
    foliageTiers.push(fGeo);

    // Matching soft sculpted snow blanket resting on the upper surface of the boughs
    const sGeo = new THREE.CylinderGeometry(
      t.rTop * 1.02,
      t.rBottom * t.snowCoverage,
      t.h * 0.56,
      18,
      2,
      false
    );
    const sPos = sGeo.attributes.position as THREE.BufferAttribute;
    const sCols = new Float32Array(sPos.count * 3);

    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      const z = sPos.getZ(i);
      const r = Math.hypot(x, z);
      const ny = clamp01((y + t.h * 0.28) / (t.h * 0.56));
      const angle = Math.atan2(z, x);

      if (r > 0.01) {
        const branchWave = Math.sin(angle * t.lobes + t.phase) * 0.26 + Math.cos(angle * (t.lobes * 2 - 1) - t.phase) * 0.08;
        const radialScale = 1.0 + branchWave * (1.0 - ny * 0.45);
        const droopAmt = Math.pow(1.0 - ny, 1.4) * (t.droop * 0.72) * (0.8 + Math.max(0, branchWave) * 1.2);
        sPos.setXYZ(i, x * radialScale, y - droopAmt, z * radialScale);
      }
      tmpC.copy(cSnowShadow).lerp(cSnowBright, clamp01(0.35 + ny * 0.65));
      sCols[i * 3] = tmpC.r;
      sCols[i * 3 + 1] = tmpC.g;
      sCols[i * 3 + 2] = tmpC.b;
    }
    sGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
    sGeo.translate(0, t.y + t.h * 0.26, 0);
    sGeo.computeVertexNormals();
    snowTiers.push(sGeo);
  }

  const foliageGeo = mergeSimpleGeometries(foliageTiers);
  const snowGeo = mergeSimpleGeometries(snowTiers);
  foliageTiers.forEach((g) => g.dispose());
  snowTiers.forEach((g) => g.dispose());

  return { trunkGeo, foliageGeo, snowGeo };
}

/**
 * Builds an octagonal snow-roofed alpine timber gazebo with warm golden lantern glow.
 */
function createWinterGazebo(
  darkWoodMat: THREE.Material,
  snowRoofMat: THREE.Material,
  lanternMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.28, 8), darkWoodMat);
  floor.position.y = 0.14;
  floor.castShadow = true;
  floor.receiveShadow = true;
  g.add(floor);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.35, 6), darkWoodMat);
    post.position.set(Math.cos(a) * 0.95, 0.95, Math.sin(a) * 0.95);
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.92, 8), snowRoofMat);
  roof.position.y = 2.04;
  roof.castShadow = true;
  g.add(roof);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lanternMat);
  lantern.position.y = 1.42;
  g.add(lantern);

  return g;
}

/**
 * Builds a translucent faceted ice spire tower for Ice Castle and Crystal Ice Palace.
 */
function createIceTower(
  radius: number,
  height: number,
  spireHeight: number,
  iceWallMat: THREE.Material,
  iceSpireMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 1.05, height, 8),
    iceWallMat
  );
  shaft.position.y = height * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Crown ring
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.1, radius * 0.95, 0.32, 8),
    iceSpireMat
  );
  crown.position.y = height + 0.14;
  g.add(crown);

  // Glowing crystal band
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.93, radius * 0.93, 0.22, 8),
    glowMat
  );
  band.position.y = height * 0.72;
  g.add(band);

  // Tall faceted ice spire
  const spire = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.02, spireHeight, 8), iceSpireMat);
  spire.position.y = height + 0.28 + spireHeight * 0.5;
  spire.castShadow = true;
  g.add(spire);

  // Glowing finial crystal
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.24, 0), glowMat);
  finial.position.y = height + 0.34 + spireHeight;
  g.add(finial);

  return g;
}

/**
 * Builds a curved lantern-lit timber footbridge.
 */
function createSnowFootbridge(
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  archHeight: number,
  width: number,
  woodMat: THREE.Material,
  darkWoodMat: THREE.Material,
  lanternMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const mid = pA.clone().lerp(pB, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

  const steps = 14;
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < steps; i++) {
    const pt0 = curve.getPoint(i / steps);
    const pt1 = curve.getPoint((i + 1) / steps);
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
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, segLen), darkWoodMat);
      rail.position.copy(segMid).addScaledVector(right, side);
      rail.position.y += 0.22;
      rail.lookAt(pt1.clone().addScaledVector(right, side).add(new THREE.Vector3(0, 0.22, 0)));
      g.add(rail);
    }

    if (i % 4 === 1) {
      for (const side of [-halfW, halfW]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.52, 6), darkWoodMat);
        post.position.copy(segMid).addScaledVector(right, side);
        post.position.y += 0.42;
        g.add(post);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lanternMat);
        orb.position.copy(segMid).addScaledVector(right, side);
        orb.position.y += 0.7;
        g.add(orb);
      }
    }
  }
  return g;
}

/**
 * Builds the complete interactive 3D Ice Land World Map (Batch 5)
 * faithfully preserving the geographical layout, icy magical atmosphere, and all 10 sublocations
 * of the uploaded Ice Land map reference.
 */
export function buildIceLandWorldMap(textures: IceLandTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'IceLandWorldMap';

  const defaultCameraPosition = new THREE.Vector3(0.4, 17.6, 35.2);
  const defaultCameraTarget = new THREE.Vector3(0.0, 3.8, -2.2);
  const portraitCameraPosition = new THREE.Vector3(0.4, 28.0, 44.5);

  // Shared PBR Materials (rich arctic twilight contrast so golden lanterns & cyan ice glow vividly)
  const woodTileTex = configureTileTex(textures.woodTex, 2, 2);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0x7a4e32,
    roughness: 0.82,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0x3e281b,
    roughness: 0.88,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xc2daf4,
    emissive: 0x1c3258,
    emissiveIntensity: 0.14,
    roughness: 0.58,
    metalness: 0.04,
  });
  const iceWallMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.palaceTex, 2, 2),
    color: 0x4ca4ec,
    emissive: 0x144896,
    emissiveIntensity: 0.52,
    roughness: 0.22,
    metalness: 0.22,
  });
  const iceSpireMat = new THREE.MeshStandardMaterial({
    color: 0x86d4ff,
    emissive: 0x1c72d4,
    emissiveIntensity: 0.62,
    roughness: 0.18,
    metalness: 0.26,
    flatShading: true,
  });
  const crystalGlowMat = new THREE.MeshStandardMaterial({
    color: 0xb8f4ff,
    emissive: 0x2cd8ff,
    emissiveIntensity: 1.45,
    roughness: 0.14,
    metalness: 0.2,
  });
  const crystalVioletGlowMat = new THREE.MeshStandardMaterial({
    color: 0xbec4ff,
    emissive: 0x5c7cff,
    emissiveIntensity: 1.32,
    roughness: 0.16,
    metalness: 0.22,
  });
  const bridgeStoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 3, 2),
    color: 0x6e8cb4,
    emissive: 0x122648,
    emissiveIntensity: 0.24,
    roughness: 0.72,
    metalness: 0.08,
  });
  const snowRockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 2, 2),
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });
  const lanternOrbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d0,
    emissive: 0xffb844,
    emissiveIntensity: 2.55,
    roughness: 0.14,
  });

  const softGlowTex = createSoftGlowSpriteTexture();
  const portalRingMat = createPortalRingShader();
  const frozenLakeMat = createFrozenIceLakeShader();
  const harborWaterMat = createArcticHarborWaterShader();
  const frozenWfMat = createFrozenWaterfallShader();

  // ==================== 1. ARCTIC NIGHT SKY DOME & ANIMATED AURORA BOREALIS ====================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 20), createIceLandSkyShader());
  group.add(skyDome);

  const auroraMats: THREE.ShaderMaterial[] = [];
  const auroraSpecs: Array<{
    pts: THREE.Vector3[];
    height: number;
    phase: number;
  }> = [
    {
      pts: [
        new THREE.Vector3(-40, 10.5, -24),
        new THREE.Vector3(-22, 12.6, -26),
        new THREE.Vector3(-8, 13.4, -24),
        new THREE.Vector3(8, 11.8, -27),
      ],
      height: 11.5,
      phase: 0.0,
    },
    {
      pts: [
        new THREE.Vector3(-32, 12.2, -31),
        new THREE.Vector3(-14, 14.5, -33),
        new THREE.Vector3(4, 13.8, -30),
        new THREE.Vector3(20, 11.4, -34),
      ],
      height: 10.5,
      phase: 2.1,
    },
    {
      pts: [
        new THREE.Vector3(-44, 9.2, -19),
        new THREE.Vector3(-26, 11.2, -21),
        new THREE.Vector3(-10, 11.8, -19),
      ],
      height: 9.0,
      phase: 4.3,
    },
  ];

  for (const spec of auroraSpecs) {
    const curve = new THREE.CatmullRomCurve3(spec.pts);
    const segs = 40;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = curve.getPoint(u);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, 0);
      positions.push(p.x, p.y + spec.height, p.z - 2.2);
      uvs.push(u, 1);
      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mat = createAuroraBorealisShader(spec.phase);
    auroraMats.push(mat);
    const ribbon = new THREE.Mesh(geo, mat);
    group.add(ribbon);
  }

  // ==================== 2. DISTANT SNOW-CAPPED ALPINE MOUNTAIN RING ====================
  const distantPeaks: Array<[number, number, number, number, number]> = [
    [-40, -30, 12, 18, 1.2],
    [-26, -34, 14, 24, 2.4],
    [-11, -36, 13, 21, 3.6],
    [4, -36, 14, 25, 4.8],
    [19, -34, 14, 26, 5.9],
    [34, -30, 13, 22, 7.1],
    [44, -18, 12, 17, 8.2],
    [-44, -16, 12, 16, 9.5],
  ];
  const alpinePeakMat = new THREE.MeshStandardMaterial({
    color: 0x6f94c4,
    emissive: 0x102246,
    emissiveIntensity: 0.28,
    roughness: 0.78,
    flatShading: true,
  });
  for (const [mx, mz, mr, mh, seed] of distantPeaks) {
    const peakGeo = createAngularCragGeometry(mr, mh, seed, false);
    const peak = new THREE.Mesh(peakGeo, alpinePeakMat);
    peak.position.set(mx, mh * 0.34 - 2.2, mz);
    group.add(peak);
  }

  // ==================== 3. CONTINUOUS SCULPTED SNOWY ALPINE TERRAIN ====================
  const terrainW = 64;
  const terrainD = 48;
  const segX = 120;
  const segZ = 90;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);

  const cSnowPure = new THREE.Color(0xd2e6fb);
  const cSnowBlue = new THREE.Color(0x6e92c8);
  const cSlateRock = new THREE.Color(0x3a4d70);
  const cPathCobble = new THREE.Color(0x989088);
  const cIceBed = new THREE.Color(0x0f3d6e);
  const cChasmGlow = new THREE.Color(0x1a82cc);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const s = sampleIceLandHeight(x, z);
    tPos.setY(i, s.y);

    const n = hashNoise(x * 0.52, z * 0.52);
    const micro = hashNoise(x * 1.45, z * 1.45);
    if (s.chasmMask > 0.38) {
      tmpCol.copy(cChasmGlow).lerp(cIceBed, 0.45);
    } else if (s.lakeMask > 0.42 || s.harborMask > 0.42) {
      tmpCol.copy(cIceBed);
    } else if (s.isPath) {
      tmpCol.copy(cPathCobble).lerp(cSnowPure, 0.32);
    } else if (s.isRockSlope) {
      // Smooth organic alpine granite poking gently through snow rather than harsh stripes
      const snowDust = smoothstep(-0.35, 0.55, n * 0.65 + micro * 0.35);
      tmpCol.copy(cSlateRock).lerp(cSnowBlue, 0.35 + snowDust * 0.42).lerp(cSnowPure, snowDust * 0.35);
    } else {
      tmpCol.copy(cSnowPure).lerp(cSnowBlue, clamp01(0.24 - n * 0.22 + micro * 0.08));
    }

    tColors[i * 3] = tmpCol.r;
    tColors[i * 3 + 1] = tmpCol.g;
    tColors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.sandTex, 12, 10),
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Broad surrounding arctic ice-sea & snowy glacier shelf so orbiting never reveals floating terrain edges
  const outerIceShelf = new THREE.Mesh(
    new THREE.CircleGeometry(135, 48),
    new THREE.MeshStandardMaterial({
      color: 0x162d54,
      emissive: 0x081632,
      emissiveIntensity: 0.35,
      roughness: 0.42,
      metalness: 0.14,
    })
  );
  outerIceShelf.rotation.x = -Math.PI / 2;
  outerIceShelf.position.set(0, -1.35, -4);
  group.add(outerIceShelf);

  // ==================== 4. FROZEN LAKE (#3), ARCTIC HARBOUR & EASTERN STREAM ====================
  const lakePlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 17, 36, 28), frozenLakeMat);
  lakePlane.rotation.x = -Math.PI / 2;
  lakePlane.position.set(-0.6, 0.68, -0.6);
  group.add(lakePlane);

  // Frozen Waterfall plunge pool ice surface
  const wfPoolIce = new THREE.Mesh(new THREE.CircleGeometry(3.8, 24), frozenLakeMat);
  wfPoolIce.rotation.x = -Math.PI / 2;
  wfPoolIce.position.set(-14.8, 0.72, 3.4);
  group.add(wfPoolIce);

  // Eastern Snow Village icy stream surface
  const eastStreamIce = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), frozenLakeMat);
  eastStreamIce.rotation.x = -Math.PI / 2;
  eastStreamIce.position.set(13.8, 0.64, 9.6);
  group.add(eastStreamIce);

  // Bottom-left Arctic Harbour open water
  const harborPlane = new THREE.Mesh(new THREE.PlaneGeometry(22, 14, 24, 18), harborWaterMat);
  harborPlane.rotation.x = -Math.PI / 2;
  harborPlane.position.set(-16.4, 0.25, 16.4);
  group.add(harborPlane);

  // Floating arctic ice floes in harbour
  const floeCoords: Array<[number, number, number]> = [
    [-20.8, 15.6, 1.3],
    [-17.4, 17.8, 1.1],
    [-12.6, 16.9, 0.95],
    [-10.2, 15.2, 1.2],
  ];
  for (const [fx, fz, fr] of floeCoords) {
    const floe = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr * 1.12, 0.2, 7), snowRoofMat);
    floe.position.set(fx, 0.28, fz);
    group.add(floe);
  }

  // Deep glacial chasm glowing ice floor beneath Glacier Bridge
  const chasmFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 13),
    new THREE.MeshBasicMaterial({ color: 0x3ec8ff, transparent: true, opacity: 0.65 })
  );
  chasmFloor.rotation.x = -Math.PI / 2;
  chasmFloor.position.set(-0.2, -2.6, 10.6);
  group.add(chasmFloor);

  // ==================== 5. SUBLOCATION #1: SNOWFALL ARRIVAL VILLAGE (Bottom-Left) ====================
  const arrivalGroup = new THREE.Group();
  const archX = -14.6;
  const archZ = 10.8;
  const archY = sampleIceLandHeight(archX, archZ).y;

  // Grand curved SISHNA-WORLD entrance archway
  for (const side of [-1.45, 1.45]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.35, 0.55), bridgeStoneMat);
    pillar.position.set(archX + side, archY + 1.18, archZ);
    pillar.castShadow = true;
    arrivalGroup.add(pillar);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.52, 4), snowRoofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(archX + side, archY + 2.58, archZ);
    arrivalGroup.add(cap);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lanternOrbMat);
    lamp.position.set(archX + side, archY + 1.95, archZ + 0.36);
    arrivalGroup.add(lamp);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.62, 0.48), bridgeStoneMat);
  archBeam.position.set(archX, archY + 2.38, archZ);
  arrivalGroup.add(archBeam);

  const archSignTex = createArrivalArchSignTexture();
  const archSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 0.72),
    new THREE.MeshBasicMaterial({ map: archSignTex })
  );
  archSign.position.set(archX, archY + 2.38, archZ + 0.26);
  arrivalGroup.add(archSign);

  // Cozy snow-covered harbor cottages
  const arrivalCottages: Array<[number, number, number, number]> = [
    [-18.6, 11.4, 0.42, 0.92],
    [-17.2, 9.6, 0.25, 0.85],
    [-11.2, 11.2, -0.35, 0.95],
    [-10.0, 12.6, -0.52, 0.82],
    [-19.8, 13.6, 0.68, 0.88],
  ];
  for (const [cx, cz, ry, sc] of arrivalCottages) {
    const c = createSnowCottage(woodMat, darkWoodMat, snowRoofMat, sc);
    c.position.set(cx, sampleIceLandHeight(cx, cz).y - 0.08, cz);
    c.rotation.y = ry;
    arrivalGroup.add(c);
  }

  // Wooden harbour piers & pavilion
  const pierMain = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 4.4), woodMat);
  pierMain.position.set(-14.6, 0.78, 14.4);
  pierMain.castShadow = true;
  arrivalGroup.add(pierMain);

  const pierEast = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.3), woodMat);
  pierEast.position.set(-10.8, 0.78, 14.8);
  pierEast.rotation.y = -0.32;
  arrivalGroup.add(pierEast);

  const harborGazebo = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 0.88);
  harborGazebo.position.set(-17.4, 0.82, 14.1);
  arrivalGroup.add(harborGazebo);

  // Moored arctic wooden sailing ship
  const shipGroup = new THREE.Group();
  shipGroup.position.set(-12.6, 0.42, 15.6);
  shipGroup.rotation.y = 0.45;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 2.85), darkWoodMat);
  hull.position.y = 0.22;
  shipGroup.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.8, 6), woodMat);
  mast.position.set(0, 1.6, 0.1);
  shipGroup.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), woodMat);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 2.15, 0.1);
  shipGroup.add(yard);
  addWarmGlowBox(shipGroup, 0.55, 0.36, 0.65, 0, 0.68, -0.78, 0xffd27a, 1.85);
  arrivalGroup.add(shipGroup);
  group.add(arrivalGroup);

  // ==================== 6. SUBLOCATION #2: ICE CASTLE (Top-Center) ====================
  const castleGroup = new THREE.Group();
  const casX = 0.6;
  const casZ = -9.8;
  const casY = sampleIceLandHeight(casX, casZ).y;
  castleGroup.position.set(casX, casY - 0.15, casZ);

  // Stepped ice bastion foundation
  const castleBase = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.6, 5.2), iceWallMat);
  castleBase.position.y = 0.7;
  castleBase.castShadow = true;
  castleBase.receiveShadow = true;
  castleGroup.add(castleBase);

  // Main central keep
  const keep = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 3.0), iceWallMat);
  keep.position.set(0, 2.8, -0.2);
  keep.castShadow = true;
  castleGroup.add(keep);

  // Glowing blue castle arched entrance & upper windows
  addWarmGlowBox(castleGroup, 1.15, 1.55, 0.18, 0, 1.6, 1.38, 0x72eeff, 2.1);
  for (const wx of [-1.25, 0, 1.25]) {
    addWarmGlowBox(castleGroup, 0.42, 0.78, 0.14, wx, 3.2, 1.34, 0x9cf6ff, 1.85);
  }

  // Towering Gothic ice spires (matching reference silhouette!)
  const castleTowers: Array<[number, number, number, number, number]> = [
    [0.0, -0.4, 0.92, 5.4, 3.6],
    [-1.65, -0.6, 0.72, 4.6, 3.0],
    [1.65, -0.5, 0.74, 4.8, 3.1],
    [-3.4, 0.6, 0.62, 3.5, 2.3],
    [3.4, 0.6, 0.62, 3.5, 2.3],
    [-2.6, -1.6, 0.56, 3.8, 2.4],
    [2.6, -1.6, 0.56, 3.8, 2.4],
  ];
  for (const [tx, tz, tr, th, sh] of castleTowers) {
    const tower = createIceTower(tr, th, sh, iceWallMat, iceSpireMat, crystalGlowMat);
    tower.position.set(tx, 1.1, tz);
    castleGroup.add(tower);
  }

  // Frozen cliff cascades spilling down from Ice Castle into Frozen Lake
  for (const fx of [-2.4, 0.2, 2.5]) {
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6), frozenWfMat);
    fall.position.set(fx, -1.35, 3.15);
    fall.rotation.x = -0.24;
    castleGroup.add(fall);
  }
  group.add(castleGroup);

  // Arched Ice-Stone Viaduct connecting Ice Castle (#2) to Crystal Ice Palace (#4)
  const palaceLinkBridge = createSnowFootbridge(
    new THREE.Vector3(4.6, casY + 0.35, -8.8),
    new THREE.Vector3(9.4, 3.85, -8.6),
    0.85,
    1.25,
    bridgeStoneMat,
    iceSpireMat,
    lanternOrbMat
  );
  group.add(palaceLinkBridge);

  // ==================== 7. SUBLOCATION #3: FROZEN LAKE LANDMARKS (Center) ====================
  // Central Island Gazebo + East Wooden Pier + Southern Cabin Islet
  const lakeGazebo = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 1.18);
  lakeGazebo.position.set(-0.6, 1.48, -1.4);
  group.add(lakeGazebo);

  const lakePier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.95), woodMat);
  lakePier.position.set(2.9, 0.88, -1.2);
  lakePier.rotation.y = -0.14;
  group.add(lakePier);

  // Southern mini island cozy lantern cabin
  const southIsletCabin = createSnowCottage(woodMat, darkWoodMat, snowRoofMat, 0.66);
  southIsletCabin.position.set(3.6, 1.32, 2.6);
  southIsletCabin.rotation.y = -0.45;
  group.add(southIsletCabin);

  // Western lakeside timber dock & north-west lakeside pavilion
  const westDockGazebo = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 0.85);
  westDockGazebo.position.set(-7.6, 1.02, -4.6);
  group.add(westDockGazebo);

  const nwLakeBridge = createSnowFootbridge(
    new THREE.Vector3(-9.8, 1.45, -4.8),
    new THREE.Vector3(-5.2, 1.15, -4.4),
    0.65,
    0.95,
    woodMat,
    darkWoodMat,
    lanternOrbMat
  );
  group.add(nwLakeBridge);

  // ==================== 8. SUBLOCATION #4: CRYSTAL ICE PALACE (Top-Right) ====================
  const palaceGroup = new THREE.Group();
  const palX = 14.2;
  const palZ = -9.0;
  const palY = sampleIceLandHeight(palX, palZ).y;
  palaceGroup.position.set(palX, palY - 0.12, palZ);

  // Grand terraced palace base
  const palBase = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.5, 5.8), iceWallMat);
  palBase.position.y = 0.72;
  palBase.castShadow = true;
  palBase.receiveShadow = true;
  palaceGroup.add(palBase);

  // Main domed hall drum
  const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 2.4, 12), iceWallMat);
  domeDrum.position.set(0, 2.55, -0.2);
  domeDrum.castShadow = true;
  palaceGroup.add(domeDrum);

  // Colossal faceted luminous cyan central dome
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    crystalGlowMat
  );
  mainDome.position.set(0, 3.65, -0.2);
  palaceGroup.add(mainDome);

  // Radiant crown spire atop main dome
  const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 8), iceSpireMat);
  domeSpire.position.set(0, 7.2, -0.2);
  palaceGroup.add(domeSpire);

  // Flanking crystal domes & slender palace minarets
  const sideDomes: Array<[number, number, number]> = [
    [-2.9, 0.35, 1.25],
    [2.9, 0.35, 1.25],
    [-1.9, -1.6, 1.05],
    [1.9, -1.6, 1.05],
  ];
  for (const [dx, dz, dr] of sideDomes) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.92, dr, 2.1, 10), iceWallMat);
    drum.position.set(dx, 2.2, dz);
    palaceGroup.add(drum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(dr, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      crystalVioletGlowMat
    );
    dome.position.set(dx, 3.15, dz);
    palaceGroup.add(dome);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(dr * 0.22, 1.25, 6), iceSpireMat);
    tip.position.set(dx, 3.15 + dr + 0.55, dz);
    palaceGroup.add(tip);
  }

  // Grand warm golden palace entrance doors & glowing side arches
  addWarmGlowBox(palaceGroup, 1.35, 1.65, 0.2, 0, 1.72, 2.75, 0xffd888, 2.2);
  for (const ax of [-2.4, 2.4]) {
    addWarmGlowBox(palaceGroup, 0.72, 1.2, 0.16, ax, 1.72, 2.75, 0x86f2ff, 1.85);
  }
  group.add(palaceGroup);

  // ==================== 9. SUBLOCATION #5: SNOW MOUNTAIN TRAIL (Upper-Left) ====================
  const trailGazebo1 = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 0.85);
  trailGazebo1.position.set(-16.2, sampleIceLandHeight(-16.2, -3.2).y - 0.05, -3.2);
  group.add(trailGazebo1);

  const trailGazebo2 = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 0.78);
  trailGazebo2.position.set(-13.8, sampleIceLandHeight(-13.8, -6.8).y - 0.05, -6.8);
  group.add(trailGazebo2);

  // ==================== 10. SUBLOCATION #6: ICE SCULPTURE GARDEN (Mid-Right) ====================
  const gardenGroup = new THREE.Group();
  const garX = 14.8;
  const garZ = -0.8;
  const garY = sampleIceLandHeight(garX, garZ).y;
  gardenGroup.position.set(garX, garY, garZ);

  // Glowing circular ice plaza
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.0, 0.18, 24),
    new THREE.MeshStandardMaterial({
      color: 0x2a76b8,
      emissive: 0x124c8c,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.22,
    })
  );
  plazaDisc.position.y = 0.08;
  gardenGroup.add(plazaDisc);

  // Centerpiece Winged Crystal Pegasus / Ice Horse Sculpture (matching reference!)
  const pegasus = new THREE.Group();
  pegasus.position.set(0.4, 0.25, -0.3);
  pegasus.rotation.y = -0.55;
  const pPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.55, 8), iceSpireMat);
  pPedestal.position.y = 0.28;
  pegasus.add(pPedestal);
  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 1.45), crystalGlowMat);
  pTorso.position.set(0, 1.25, 0);
  pTorso.rotation.x = -0.18;
  pegasus.add(pTorso);
  const pNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.92, 6), crystalGlowMat);
  pNeck.position.set(0, 1.85, 0.62);
  pNeck.rotation.x = 0.35;
  pegasus.add(pNeck);
  const pHead = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 6), crystalGlowMat);
  pHead.position.set(0, 2.25, 0.85);
  pHead.rotation.x = Math.PI * 0.62;
  pegasus.add(pHead);
  // Sweeping crystalline wings
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.25, 4), crystalGlowMat);
    wing.position.set(side * 0.88, 2.05, -0.15);
    wing.rotation.z = side * -0.68;
    wing.rotation.x = -0.35;
    wing.scale.set(0.28, 1.0, 0.9);
    pegasus.add(wing);
  }
  gardenGroup.add(pegasus);

  // Carved glowing ice arches & crystal obelisks framing the garden
  const archCoords: Array<[number, number, number]> = [
    [-2.4, -1.6, 0.4],
    [2.6, -1.5, -0.5],
    [-2.2, 1.6, 0.8],
  ];
  for (const [ax, az, ary] of archCoords) {
    const arch = new THREE.Group();
    arch.position.set(ax, 0.15, az);
    arch.rotation.y = ary;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 8, 16, Math.PI), crystalGlowMat);
    torus.position.y = 0.85;
    arch.add(torus);
    for (const s of [-0.95, 0.95]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.92, 6), iceSpireMat);
      col.position.set(s, 0.46, 0);
      arch.add(col);
    }
    gardenGroup.add(arch);
  }
  group.add(gardenGroup);

  // ==================== 11. SUBLOCATION #7: SNOW VILLAGE (Lower-Right) ====================
  const villageGroup = new THREE.Group();
  const vilCottages: Array<[number, number, number, number]> = [
    [11.4, 5.4, -0.35, 0.92],
    [14.2, 4.8, -0.15, 0.96],
    [16.8, 5.8, -0.52, 0.88],
    [12.4, 7.6, 0.22, 0.85],
    [15.8, 7.8, -0.28, 0.94],
    [18.2, 7.2, -0.62, 0.82],
  ];
  for (const [vx, vz, ry, sc] of vilCottages) {
    const c = createSnowCottage(woodMat, darkWoodMat, snowRoofMat, sc);
    c.position.set(vx, sampleIceLandHeight(vx, vz).y - 0.08, vz);
    c.rotation.y = ry;
    villageGroup.add(c);
  }

  // Central Snow Village Church / Clock-Tower Spire (distinct landmark in reference)
  const spireX = 14.0;
  const spireZ = 6.2;
  const spireY = sampleIceLandHeight(spireX, spireZ).y;
  const churchTower = new THREE.Group();
  churchTower.position.set(spireX, spireY - 0.05, spireZ);
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.5, 1.45), woodMat);
  cBody.position.y = 1.25;
  cBody.castShadow = true;
  churchTower.add(cBody);
  const cSpire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.3, 4), snowRoofMat);
  cSpire.rotation.y = Math.PI / 4;
  cSpire.position.y = 3.6;
  churchTower.add(cSpire);
  addWarmGlowBox(churchTower, 0.45, 0.55, 0.1, 0, 1.85, 0.74, 0xffe296, 2.1);
  addWarmGlowBox(churchTower, 0.42, 0.72, 0.1, 0, 0.72, 0.74, 0xffd27a, 1.9);
  villageGroup.add(churchTower);

  // Arched stone bridge over the lower-right icy stream
  const villageStreamBridge = createSnowFootbridge(
    new THREE.Vector3(12.2, 1.25, 8.1),
    new THREE.Vector3(15.6, 1.25, 10.6),
    0.65,
    1.15,
    bridgeStoneMat,
    darkWoodMat,
    lanternOrbMat
  );
  villageGroup.add(villageStreamBridge);
  group.add(villageGroup);

  // ==================== 12. SUBLOCATION #8: GLACIER BRIDGE (Foreground-Center) ====================
  const bridgeGroup = new THREE.Group();
  const brZ = 7.8;
  const brDeckY = 2.65;
  const brLen = 15.2;

  // Main snow-dusted stone roadway deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(brLen, 0.42, 2.15), bridgeStoneMat);
  deck.position.set(-0.2, brDeckY, brZ);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  // Snow blanket strip atop roadway
  const snowRoad = new THREE.Mesh(new THREE.BoxGeometry(brLen - 0.4, 0.08, 1.65), snowRoofMat);
  snowRoad.position.set(-0.2, brDeckY + 0.24, brZ);
  bridgeGroup.add(snowRoad);

  // Parapet walls
  for (const sz of [-0.98, 0.98]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(brLen, 0.45, 0.2), bridgeStoneMat);
    wall.position.set(-0.2, brDeckY + 0.4, brZ + sz);
    bridgeGroup.add(wall);
  }

  // 3 Soaring Carved Ice Arches & Hanging Icicle Curtains spanning the glacial chasm
  const archCenters = [-4.6, -0.2, 4.2];
  for (const acx of archCenters) {
    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.34, 8, 18, Math.PI),
      iceSpireMat
    );
    archRing.position.set(acx, brDeckY - 2.35, brZ);
    bridgeGroup.add(archRing);

    // Dramatic hanging glowing cyan icicles under each arch
    for (let k = -3; k <= 3; k++) {
      const ix = acx + k * 0.58;
      const h = 1.6 + (3 - Math.abs(k)) * 0.55 + (k % 2 === 0 ? 0.4 : 0);
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.18, h, 5), crystalGlowMat);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ix, brDeckY - 0.45 - h * 0.5, brZ + 0.82);
      bridgeGroup.add(icicle);
    }
  }

  // Tall glacial piers & 4 lantern-lit Gothic bridge turrets
  const pierXs = [-6.8, -2.4, 2.0, 6.4];
  for (const px of pierXs) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.4, 2.3), bridgeStoneMat);
    pier.position.set(px, brDeckY - 2.7, brZ);
    bridgeGroup.add(pier);

    // Frozen icicle column sheathing each pier
    const sheath = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 4.8), frozenWfMat);
    sheath.position.set(px, brDeckY - 2.5, brZ + 1.22);
    bridgeGroup.add(sheath);

    // Gothic bridge turret + warm golden lantern
    const turret = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.45, 0.82), bridgeStoneMat);
    turret.position.set(px, brDeckY + 0.85, brZ + 0.92);
    bridgeGroup.add(turret);
    const tCap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.88, 4), iceSpireMat);
    tCap.rotation.y = Math.PI / 4;
    tCap.position.set(px, brDeckY + 1.98, brZ + 0.92);
    bridgeGroup.add(tCap);
    addWarmGlowBox(bridgeGroup, 0.34, 0.46, 0.14, px, brDeckY + 1.05, brZ + 1.36, 0xffd67c, 2.2);
  }
  group.add(bridgeGroup);

  // ==================== 13. SUBLOCATION #9: FROZEN WATERFALL (Mid-Left) ====================
  const wfGroup = new THREE.Group();
  const wfCliffSpecs: Array<[number, number, number, number, number, number]> = [
    [-17.2, 1.4, 0.8, 3.2, 4.8, 1.3],
    [-14.2, 1.2, 0.6, 2.8, 4.2, 2.7],
    [-18.4, 1.0, 2.6, 2.6, 3.8, 4.1],
  ];
  for (const [cx, cy, cz, cr, ch, cseed] of wfCliffSpecs) {
    const cliff = createSculptedCliffCluster(cr, ch, cseed, snowRockMat, false);
    cliff.position.set(cx, cy, cz);
    wfGroup.add(cliff);
  }

  // Multi-stream frozen cascading blue ice ribbons
  const wfCurtains: Array<[number, number, number, number, number]> = [
    [-16.4, 2.85, 2.05, 2.2, 4.2],
    [-14.6, 2.65, 2.15, 1.8, 3.9],
    [-13.0, 2.35, 2.35, 1.4, 3.4],
  ];
  for (const [wx, wy, wz, ww, wh] of wfCurtains) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), frozenWfMat);
    sheet.position.set(wx, wy, wz);
    sheet.rotation.x = -0.22;
    wfGroup.add(sheet);

    // Sculpted 3D icicle pillars in front of the cascade
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, wh * 0.88, 6), crystalGlowMat);
    col.position.set(wx + 0.3, wy - 0.1, wz + 0.28);
    wfGroup.add(col);
  }

  // Timber cliffside lookout gazebo perched atop Frozen Waterfall
  const wfTopGazebo = createWinterGazebo(darkWoodMat, snowRoofMat, lanternOrbMat, 0.92);
  wfTopGazebo.position.set(-15.0, 4.65, 0.4);
  wfGroup.add(wfTopGazebo);

  // Curved lantern-lit bridge below Frozen Waterfall
  const wfLowerBridge = createSnowFootbridge(
    new THREE.Vector3(-17.8, 1.65, 5.4),
    new THREE.Vector3(-11.8, 1.55, 5.2),
    0.58,
    1.05,
    woodMat,
    darkWoodMat,
    lanternOrbMat
  );
  wfGroup.add(wfLowerBridge);
  group.add(wfGroup);

  // ==================== 14. SUBLOCATION #10: NORTHERN LIGHTS VIEWPOINT (Top-Left) ====================
  const auroraDeckGroup = new THREE.Group();
  const vpX = -11.8;
  const vpZ = -11.4;
  const vpY = sampleIceLandHeight(vpX, vpZ).y;
  auroraDeckGroup.position.set(vpX, vpY, vpZ);

  const deckBase = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.95, 0.45, 12), darkWoodMat);
  deckBase.position.y = 0.22;
  deckBase.castShadow = true;
  auroraDeckGroup.add(deckBase);

  const snowDeckTop = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.1, 12), snowRoofMat);
  snowDeckTop.position.y = 0.48;
  auroraDeckGroup.add(snowDeckTop);

  // 6 Tall warm golden observatory lantern beacons under the Aurora Borealis
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 2.25;
    const bz = Math.sin(a) * 2.25;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.65, 6), darkWoodMat);
    post.position.set(bx, 1.25, bz);
    auroraDeckGroup.add(post);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lanternOrbMat);
    orb.position.set(bx, 2.15, bz);
    auroraDeckGroup.add(orb);
  }
  // Central tall aurora star beacon
  const centerBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.4, 6), darkWoodMat);
  centerBeacon.position.y = 1.6;
  auroraDeckGroup.add(centerBeacon);
  const starOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lanternOrbMat);
  starOrb.position.y = 2.95;
  auroraDeckGroup.add(starOrb);
  group.add(auroraDeckGroup);

  // ==================== 15. ORGANIC SNOW-LADEN ALPINE PINE FOREST & SNOWDRIFTS ====================
  const pinePositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; leanX: number; leanZ: number; rotY: number; tint: number }> = [];
  const landmarkClearZones: Array<[number, number, number]> = [
    [-14.6, 11.2, 4.3], // Snowfall Arrival Village
    [0.6, -9.8, 5.5],   // Ice Castle
    [14.2, -9.0, 5.5],  // Crystal Ice Palace
    [14.8, -0.8, 4.3],  // Ice Sculpture Garden
    [14.0, 6.8, 4.3],   // Snow Village
    [-0.2, 7.8, 4.7],   // Glacier Bridge
    [-15.2, 2.6, 3.7],  // Frozen Waterfall
    [-11.8, -11.4, 3.5],// Northern Lights Viewpoint
  ];

  for (let i = 0; i < 400; i++) {
    const rx = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const rz = Math.sin(i * 78.233 + 1.7171) * 28461.1234;
    const r3 = Math.sin(i * 45.164 + 9.231) * 19432.512;
    const u = rx - Math.floor(rx);
    const v = rz - Math.floor(rz);
    const w = r3 - Math.floor(r3);
    const px = (u - 0.5) * 48;
    const pz = (v - 0.5) * 34;

    const sample = sampleIceLandHeight(px, pz);
    if (sample.lakeMask > 0.08 || sample.harborMask > 0.08 || sample.chasmMask > 0.08 || sample.isPath) {
      continue;
    }
    if (sample.y < 1.05 || sample.y > 7.2) continue;

    let blocked = false;
    for (const [lx, lz, lr] of landmarkClearZones) {
      if (Math.hypot(px - lx, pz - lz) < lr) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Natural non-uniform height/width & subtle wind-lean variation
    const baseS = 0.62 + w * 0.72;
    const sx = baseS * (0.86 + ((i * 19) % 100) / 340);
    const sy = baseS * (0.88 + ((i * 37) % 100) / 230);
    const leanX = (((i * 29) % 100) / 100 - 0.5) * 0.09;
    const leanZ = (((i * 53) % 100) / 100 - 0.5) * 0.09;
    const rotY = ((i * 67) % 360) * (Math.PI / 180);
    const tint = 0.84 + ((i * 43) % 100) / 320;
    pinePositions.push({ x: px, y: sample.y - 0.08, z: pz, sx, sy, leanX, leanZ, rotY, tint });
  }

  // Add a few scenic organic pines on Frozen Lake's central island
  for (const [ix, iz, isc, r] of [
    [-2.0, -1.6, 0.76, 0.4],
    [0.9, -1.9, 0.72, 1.9],
    [-1.2, -0.2, 0.65, 3.2],
  ]) {
    pinePositions.push({ x: ix, y: 1.38, z: iz, sx: isc * 0.94, sy: isc * 1.08, leanX: 0.02, leanZ: -0.02, rotY: r, tint: 1.0 });
  }

  const pineCount = pinePositions.length;
  const { trunkGeo, foliageGeo, snowGeo: pineSnowGeo } = createOrganicPineGeometries();
  const pineBarkMat = new THREE.MeshStandardMaterial({
    map: woodTileTex,
    color: 0x5c3c28,
    roughness: 0.92,
  });
  const pineNeedleMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
  });
  const pineSnowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x1e365e,
    emissiveIntensity: 0.16,
    roughness: 0.54,
    metalness: 0.04,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, pineBarkMat, pineCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, pineNeedleMat, pineCount);
  const snowCapInst = new THREE.InstancedMesh(pineSnowGeo, pineSnowMat, pineCount);
  trunkInst.castShadow = true;
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;
  snowCapInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const instCol = new THREE.Color();
  pinePositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(p.sx, p.sy, p.sx);
    dummy.rotation.set(p.leanX, p.rotY, p.leanZ);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    foliageInst.setMatrixAt(idx, dummy.matrix);
    snowCapInst.setMatrixAt(idx, dummy.matrix);

    // Subtle per-tree organic pine hue variation (deep boreal spruce to blue-spruce)
    instCol.setRGB(p.tint * 0.94, p.tint * 1.04, p.tint * 0.98);
    foliageInst.setColorAt(idx, instCol);
    instCol.setRGB(0.95 + (p.tint - 0.9) * 0.2, 0.97 + (p.tint - 0.9) * 0.15, 1.0);
    snowCapInst.setColorAt(idx, instCol);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;
  snowCapInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  if (snowCapInst.instanceColor) snowCapInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, foliageInst, snowCapInst);

  // Sculpted wind-swept snowdrifts & frost boulders nestled around shores, villages & trails
  const driftGeo = new THREE.SphereGeometry(1.0, 12, 8);
  const dPos = driftGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    const y = dPos.getY(i);
    const z = dPos.getZ(i);
    const wave = Math.sin(x * 2.2 + z * 1.6) * 0.14;
    dPos.setXYZ(i, x * 1.35, Math.max(-0.15, y * 0.36 + wave * 0.22), z * 0.92);
  }
  driftGeo.computeVertexNormals();
  const driftMat = new THREE.MeshStandardMaterial({
    color: 0xd8ecff,
    emissive: 0x1e3864,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    metalness: 0.06,
  });
  const driftCoords: Array<[number, number, number, number]> = [
    [-16.2, 12.6, 1.45, 0.3],
    [-11.8, 9.6, 1.25, -0.4],
    [-8.6, 6.4, 1.55, 0.8],
    [8.6, 6.2, 1.5, -0.6],
    [11.6, 3.2, 1.35, 0.2],
    [17.4, 2.2, 1.4, -0.8],
    [11.2, -5.2, 1.6, 0.5],
    [-9.2, -6.4, 1.55, -0.3],
    [-4.8, 5.4, 1.3, 0.4],
    [5.2, 4.8, 1.35, -0.5],
    [-12.6, 0.8, 1.4, 0.7],
    [16.8, 9.4, 1.3, -0.2],
  ];
  const driftInst = new THREE.InstancedMesh(driftGeo, driftMat, driftCoords.length);
  driftCoords.forEach(([dx, dz, ds, dry], idx) => {
    const dy = sampleIceLandHeight(dx, dz).y;
    dummy.position.set(dx, dy - 0.04, dz);
    dummy.scale.set(ds, ds * 0.85, ds);
    dummy.rotation.set(0, dry, 0);
    dummy.updateMatrix();
    driftInst.setMatrixAt(idx, dummy.matrix);
  });
  driftInst.instanceMatrix.needsUpdate = true;
  driftInst.receiveShadow = true;
  group.add(driftInst);

  // Soft warm atmospheric glow halos around village hearths & icy landmarks
  const haloSpecs: Array<[number, number, number, number, number]> = [
    [-14.6, 2.8, 11.0, 0xffd27a, 4.8],
    [14.0, 3.2, 6.4, 0xffc86a, 5.2],
    [-0.6, 2.6, -1.4, 0xffd888, 3.6],
    [0.6, 7.6, -9.6, 0x62e2ff, 8.2],
    [14.2, 7.4, -9.0, 0x86d8ff, 8.2],
    [14.8, 3.8, -0.8, 0x56f0ff, 5.4],
    [-11.8, 8.8, -11.4, 0x6effc8, 6.2],
  ];
  for (const [hx, hy, hz, hcol, hs] of haloSpecs) {
    const hSpr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: hcol,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    hSpr.position.set(hx, hy, hz);
    hSpr.scale.set(hs, hs, 1);
    group.add(hSpr);
  }

  // ==================== 16. FALLING SNOW PARTICLES & GLACIAL MIST ====================
  const snowCount = 460;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowBaseX = new Float32Array(snowCount);
  const snowPhase = new Float32Array(snowCount);
  const snowSpeed = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    const sx = (((i * 73.13) % 100) / 100 - 0.5) * 56;
    const sy = 1.0 + (((i * 41.71) % 100) / 100) * 20;
    const sz = (((i * 91.37) % 100) / 100 - 0.5) * 42;
    snowPositions[i * 3] = sx;
    snowPositions[i * 3 + 1] = sy;
    snowPositions[i * 3 + 2] = sz;
    snowBaseX[i] = sx;
    snowPhase[i] = i * 0.77;
    snowSpeed[i] = 0.65 + (i % 7) * 0.14;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      size: 0.34,
      map: softGlowTex,
      color: 0xeaf8ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(snowPoints);

  // Soft glacial chasm & horizon mist sprites
  const mistSprites: Array<{ sprite: THREE.Sprite; baseX: number; baseScale: number; phase: number }> = [];
  const mistCoords: Array<[number, number, number, number]> = [
    [-0.4, -0.4, 11.4, 11.0],
    [-4.2, -0.2, 10.6, 8.5],
    [3.8, -0.3, 10.8, 8.5],
    [-14.8, 1.4, 3.6, 6.2],
  ];
  mistCoords.forEach(([mx, my, mz, ms], idx) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.cloudTex,
        color: 0xb6e8ff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    spr.position.set(mx, my, mz);
    spr.scale.set(ms, ms * 0.58, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseX: mx, baseScale: ms, phase: idx * 1.4 });
  });

  // ==================== 17. INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================
  const hitTargets: THREE.Object3D[] = [];
  for (const sub of ICE_LAND_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 5.0, 12),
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
      color: 0x8cf2ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.6, 4.6, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'ice_land',
    config: ICE_LAND_CONFIG,
    group,
    lighting: {
      fogColor: 0x0e1c42,
      fogDensity: 0.002,
      envIntensity: 0.24,
      hemiSkyColor: 0x7ea8e8,
      hemiGroundColor: 0x101c3a,
      hemiIntensity: 0.62,
      keyColor: 0xc2dfff,
      keyIntensity: 0.96,
      keyPosition: [24, 30, 22],
      rimColor: 0x42e4ff,
      rimIntensity: 0.78,
      rimPosition: [-26, 20, -24],
      bloomStrength: 0.22,
      bloomThreshold: 1.18,
      exposure: 0.88,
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
      const sub = ICE_LAND_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of ICE_LAND_SUBLOCATIONS) {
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

    update(dt: number, elapsed: number) {
      frozenLakeMat.uniforms.uTime.value = elapsed;
      harborWaterMat.uniforms.uTime.value = elapsed;
      frozenWfMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;
      for (const am of auroraMats) {
        am.uniforms.uTime.value = elapsed;
      }

      // Gentle falling snow particles
      const sAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let ny = sAttr.getY(i) - dt * snowSpeed[i];
        if (ny < 0.4) ny = 21.0;
        sAttr.setY(i, ny);
        sAttr.setX(i, snowBaseX[i] + Math.sin(elapsed * 0.55 + snowPhase[i]) * 0.75);
      }
      sAttr.needsUpdate = true;

      // Drifting glacial mist
      for (const m of mistSprites) {
        const pulse = 0.94 + Math.sin(elapsed * 1.6 + m.phase) * 0.1;
        m.sprite.position.x = m.baseX + Math.sin(elapsed * 0.22 + m.phase) * 1.2;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.58 * pulse, 1);
      }

      // Active sublocation selection / hover highlight ring & beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = ICE_LAND_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.42, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.82 : 0.46;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.9 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.54 : 0.3;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
