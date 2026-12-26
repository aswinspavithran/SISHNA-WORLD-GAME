import * as THREE from 'three';
import {
  createBoatWakeTexture,
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
} from '../scenes/exploreTerrain';
import {
  NEON_CITY_CONFIG,
  NEON_CITY_SUBLOCATIONS,
} from './neonCityData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface NeonCityTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  skyscraperTex: THREE.Texture;
  modernTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.42 + 1.1) * Math.cos(z * 0.36 - 0.9);
  const s2 = Math.sin(x * 0.85 - z * 0.68 + 2.1) * 0.5;
  const s3 = Math.cos(x * 1.48 + z * 1.24 - 0.5) * 0.25;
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
 * Crisp illuminated futuristic neon billboard / signage texture
 */
function createCyberSignTexture(
  line1: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  line2?: string,
  line3?: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0c1030');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < 192; y += 8) {
    ctx.fillRect(0, y, 512, 2);
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 9;
  ctx.strokeRect(9, 9, 494, 174);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = textHex;

  if (line3 && line2) {
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(line1, 256, 48, 460);
    ctx.fillText(line2, 256, 98, 460);
    ctx.fillStyle = borderHex;
    ctx.fillText(line3, 256, 146, 460);
  } else if (line2) {
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText(line1, 256, 68, 460);
    ctx.font = 'bold 38px sans-serif';
    ctx.fillStyle = '#d4f6ff';
    ctx.fillText(line2, 256, 128, 460);
  } else {
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(line1, 256, 98, 460);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Signed landmass field for Neon City faithfully preserving the uploaded Batch 3 map reference:
 * > 0 = land, <= 0 = water (bays, harbour channels, canals).
 */
function sampleNeonCityMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.04 * Math.sin(ang * 3.0 + 0.5) +
    0.03 * Math.cos(ang * 5.0 - 0.6);

  // Main central metropolis landmass (Neon Downtown, Shopping District, Futuristic Park, Skybridge District)
  const nx = (x - 0.2) / (16.4 * (1 + wobble));
  const nz = (z - 0.2) / (11.2 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Upper-Left Residential Tower Zone peninsula (north of NW canal)
  const dRes = Math.hypot((x + 14.5) / 6.8, (z + 9.2) / 4.6);
  mask = Math.max(mask, (1.0 - dRes) * 0.88);

  // Upper-Center-Left Rooftop Lounge waterfront headland
  const dLounge = Math.hypot((x + 6.0) / 4.4, (z + 11.2) / 3.4);
  mask = Math.max(mask, (1.0 - dLounge) * 0.86);

  // Upper-Right Racing Circuit plateau
  const dRace = Math.hypot((x - 12.2) / 8.8, (z + 8.0) / 5.4);
  mask = Math.max(mask, (1.0 - dRace) * 0.92);

  // Far-Right Vehicle Garage peninsula
  const dGarage = Math.hypot((x - 17.6) / 5.2, (z - 2.4) / 4.2);
  mask = Math.max(mask, (1.0 - dGarage) * 0.88);

  // Lower-Left Night Street waterfront peninsula
  const dNight = Math.hypot((x + 14.6) / 6.2, (z - 8.6) / 5.0);
  mask = Math.max(mask, (1.0 - dNight) * 0.86);

  // Lower-Center Entertainment Plaza waterfront promenade
  const dEnt = Math.hypot((x + 2.2) / 6.4, (z - 9.8) / 4.8);
  mask = Math.max(mask, (1.0 - dEnt) * 0.86);

  // Lower-Right Skybridge District headland
  const dSky = Math.hypot((x - 10.6) / 6.0, (z - 7.8) / 4.8);
  mask = Math.max(mask, (1.0 - dSky) * 0.86);

  // Carve NW canal between Residential Tower Zone & Shopping District
  const dNwCanal = Math.hypot((x + 15.2) / 6.2, (z + 3.8) / 2.2);
  if (dNwCanal < 1.0) {
    mask -= (1.0 - dNwCanal) * 0.72;
  }

  // Carve SW harbour inlet between Night Street & Entertainment Plaza
  const dSwInlet = Math.hypot((x + 8.8) / 3.6, (z - 10.2) / 4.4);
  if (dSwInlet < 1.0) {
    mask -= (1.0 - dSwInlet) * 0.76;
  }

  // Carve SE bay between Entertainment Plaza & Skybridge District
  const dSeBay = Math.hypot((x - 4.4) / 3.8, (z - 11.4) / 4.4);
  if (dSeBay < 1.0) {
    mask -= (1.0 - dSeBay) * 0.78;
  }

  // Carve East-South-East canal between Skybridge District & Vehicle Garage
  const dEseCanal = Math.hypot((x - 16.2) / 4.6, (z - 8.4) / 3.2);
  if (dEseCanal < 1.0) {
    mask -= (1.0 - dEseCanal) * 0.74;
  }

  // Carve North bay between Rooftop Lounge & Racing Circuit
  const dNorthBay = Math.hypot((x - 1.2) / 5.2, (z + 13.4) / 3.6);
  if (dNorthBay < 1.0) {
    mask -= (1.0 - dNorthBay) * 0.68;
  }

  return mask;
}

/**
 * Elevation & urban district biome sampler matching the Neon City reference.
 */
function sampleNeonCityHeight(x: number, z: number): {
  y: number;
  mask: number;
  isPark: boolean;
  isRoad: boolean;
  isPlaza: boolean;
} {
  const mask = sampleNeonCityMask(x, z);
  const n = hashNoise(x * 0.5, z * 0.5);

  if (mask <= -0.03) {
    const depth = THREE.MathUtils.lerp(-0.18, -2.6, smoothstep(-0.03, -0.45, mask));
    return { y: depth, mask, isPark: false, isRoad: false, isPlaza: false };
  }

  // Crisp terraced urban seawalls & level city blocks
  let y = smoothstep(-0.03, 0.14, mask) * 1.32 + n * 0.06;

  // Slightly elevated Rooftop Lounge promontory (north-center-left)
  const dLounge = Math.hypot((x + 6.0) / 4.2, (z + 11.2) / 3.2);
  if (dLounge < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.22, smoothstep(1.0, 0.25, dLounge) * 0.9);
  }

  // Slightly elevated Racing Circuit terrace (upper-right)
  const dRace = Math.hypot((x - 11.6) / 8.2, (z + 7.8) / 4.8);
  if (dRace < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.82, smoothstep(1.0, 0.3, dRace) * 0.88);
  }

  // Residential Tower Zone gentle terrace (upper-left)
  const dRes = Math.hypot((x + 14.2) / 6.2, (z + 8.8) / 4.2);
  if (dRes < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.52, smoothstep(1.0, 0.3, dRes) * 0.88);
  }

  // Waterfront Night Street & Entertainment Plaza lower promenade
  const dFront = Math.min(
    Math.hypot((x + 14.4) / 5.8, (z - 8.6) / 4.6),
    Math.hypot((x + 2.2) / 6.2, (z - 9.8) / 4.6)
  );
  if (dFront < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.14, smoothstep(1.0, 0.3, dFront) * 0.88);
  }

  // Futuristic Park green biome (mid-right)
  const dPark = Math.hypot((x - 8.8) / 5.4, (z - 0.2) / 4.4);
  const isPark = dPark < 0.95;

  // Circular Neon Downtown Plaza & Entertainment Plaza
  const dDowntown = Math.hypot(x - 0.0, z + 1.6);
  const isPlaza =
    dDowntown < 4.4 ||
    Math.hypot(x + 2.2, z - 9.6) < 4.5 ||
    Math.hypot(x + 11.4, z - 1.4) < 3.6;

  // Major urban avenues & ring road
  const isRingRoad = Math.abs(dDowntown - 5.2) < 0.85;
  const isCrossAve =
    (Math.abs(z - 4.2) < 0.85 && x > -15 && x < 14) ||
    (Math.abs(x - 4.8) < 0.8 && z > -9 && z < 9);
  const isRoad = isRingRoad || isCrossAve;

  return { y, mask, isPark, isRoad, isPlaza };
}

/**
 * Cyberpunk Midnight Starry Sky Dome Shader for Neon City
 * Deep midnight indigo zenith -> electric violet-blue city glow -> neon horizon haze.
 */
function createNeonCitySkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x05091e) },
      uMidSky: { value: new THREE.Color(0x141d4a) },
      uCityGlow: { value: new THREE.Color(0x2e2a6e) },
      uHorizon: { value: new THREE.Color(0x1f3668) },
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
      uniform vec3 uCityGlow;
      uniform vec3 uHorizon;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uCityGlow, smoothstep(0.0, 0.16, h));
        col = mix(col, uMidSky, smoothstep(0.14, 0.44, h));
        col = mix(col, uZenith, smoothstep(0.38, 0.86, h));

        // Subtle cyan-violet metropolis skyglow band near horizon
        float glowBand = exp(-h * 7.5);
        vec3 neonTint = mix(vec3(0.16, 0.56, 0.92), vec3(0.72, 0.24, 0.88), 0.5 + 0.5 * sin(d.x * 3.0 + uTime * 0.15));
        col += neonTint * glowBand * 0.26;

        // Crisp twinkling stars in upper midnight sky
        vec3 cell = floor(d * 200.0);
        float rnd = hash31(cell);
        if (rnd > 0.991 && h > 0.14) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + rnd * 90.0);
          col += vec3(0.84, 0.94, 1.0) * smoothstep(0.14, 0.46, h) * twinkle * 0.9;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Shimmering Midnight Harbour Water Shader with vibrant cyan, magenta & golden city reflections.
 */
function createNeonHarbourWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x04122d) },
      uMidColor: { value: new THREE.Color(0x082a5c) },
      uShallowColor: { value: new THREE.Color(0x105e94) },
      uHorizonColor: { value: new THREE.Color(0x142248) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.30 + wp.z * 0.22 + uTime * 1.35) * 0.055;
        float w2 = cos(wp.x * 0.48 - wp.z * 0.38 + uTime * 1.8) * 0.032;
        wp.y += w1 + w2;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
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
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);

        vec2 uv1 = p * 0.30 + vec2(uTime * 0.075, -uTime * 0.055);
        vec2 uv2 = p * 0.58 + vec2(-uTime * 0.095, uTime * 0.08);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float ripple = n1 * 0.56 + n2 * 0.44;

        float eps = 0.16;
        float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) * 0.62 + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.38;
        float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) * 0.62 + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.38;
        vec3 N = normalize(vec3(-nx * 3.4, 1.0, -nz * 3.4));
        vec3 V = normalize(cameraPosition - vWorldPos);

        float nearCity = 1.0 - smoothstep(10.0, 32.0, dist);
        float deepMask = smoothstep(22.0, 82.0, dist);
        vec3 col = mix(uMidColor, uDeepColor, deepMask);
        col = mix(col, uShallowColor, nearCity * (0.48 + 0.25 * ripple));

        // Shimmering cyberpunk neon reflections (cyan, magenta, warm amber) dancing on the waves
        float reflStreak = pow(ripple, 2.2) * nearCity;
        float waveMix1 = 0.5 + 0.5 * sin(p.x * 0.28 + uTime * 0.9);
        float waveMix2 = 0.5 + 0.5 * cos(p.y * 0.32 - uTime * 0.7);
        vec3 cyanRefl = vec3(0.18, 0.88, 1.0);
        vec3 magRefl = vec3(0.95, 0.28, 0.92);
        vec3 goldRefl = vec3(1.0, 0.78, 0.36);
        vec3 neonRefl = mix(mix(cyanRefl, magRefl, waveMix1), goldRefl, waveMix2 * 0.32);
        col += neonRefl * reflStreak * 0.68;

        // Fresnel sky sheen
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        col = mix(col, vec3(0.18, 0.32, 0.62), fresnel * 0.48);

        // Specular sparkle glints
        vec3 L = normalize(vec3(0.25, 0.35, -0.88));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 86.0);
        float glint = pow(max(dot(N, H), 0.0), 220.0) * smoothstep(0.45, 0.78, n2);
        col += vec3(0.75, 0.92, 1.0) * (spec * 0.42 + glint * 1.25);

        float horizonFade = smoothstep(72.0, 142.0, dist);
        col = mix(col, uHorizonColor, horizonFade * 0.92);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Futuristic illuminated skyscraper helper with glowing vertical edge trim & crown ring
 */
function createCyberTower(
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  roofMat: THREE.Material,
  withSpire = false
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Glowing vertical corner neon strips
  const stripW = 0.075;
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(stripW, h * 0.96, stripW), trimMat);
      strip.position.set(sx, h * 0.5, sz);
      g.add(strip);
    }
  }

  // Rooftop glowing neon crown bezel
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), roofMat);
  crown.position.y = h + 0.07;
  g.add(crown);

  if (withSpire) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.22, d * 0.62), wallMat);
    tier.position.y = h + h * 0.11;
    g.add(tier);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, h * 0.34, 6), trimMat);
    spire.position.y = h + h * 0.22 + h * 0.17;
    g.add(spire);
  }
  return g;
}

/**
 * Sleek illuminated harbour cruiser / futuristic boat
 */
function createNeonBoat(scale = 1, withWake = false, wakeTex?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.25, metalness: 0.28 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x62eeff,
    emissive: 0x24d4ff,
    emissiveIntensity: 1.9,
  });
  const warmMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c0,
    emissive: 0xffb848,
    emissiveIntensity: 1.9,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.32, 2.3), hullMat);
  hull.position.y = 0.16;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.78, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.18, 1.5);
  g.add(bow);
  const neonLine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 2.1), trimMat);
  neonLine.position.set(0, 0.24, 0);
  g.add(neonLine);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.32, 1.05), hullMat);
  cabin.position.set(0, 0.46, -0.1);
  g.add(cabin);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), warmMat);
  lamp.position.set(0, 0.56, -0.68);
  g.add(lamp);

  if (withWake && wakeTex) {
    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 3.8),
      new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.04, -2.8);
    g.add(wake);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Glowing neon-edged arched bridge spanning harbour canals
 */
function createNeonBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  width: number,
  deckMat: THREE.Material,
  railMat: THREE.Material,
  pylonMat: THREE.Material,
  archHeight = 0.9
): THREE.Group {
  const g = new THREE.Group();
  const mid = start.clone().lerp(end, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const pts = curve.getPoints(18);
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = a.distanceTo(b);
    const center = a.clone().lerp(b, 0.5);
    const dir = b.clone().sub(a).normalize();
    const right = new THREE.Vector3().crossVectors(dir, up).normalize();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, segLen + 0.06), deckMat);
    deck.position.copy(center);
    deck.lookAt(b);
    g.add(deck);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, segLen + 0.05), railMat);
      rail.position.copy(center).addScaledVector(right, side * (width * 0.48));
      rail.position.y += 0.14;
      rail.lookAt(b.clone().addScaledVector(right, side * (width * 0.48)).add(new THREE.Vector3(0, 0.14, 0)));
      g.add(rail);
    }
  }

  // Twin glowing bridge pylons at 1/3 and 2/3 spans
  for (const t of [0.3, 0.7]) {
    const p = curve.getPoint(t);
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, p.y + 1.4, 6), pylonMat);
    pCol.position.set(p.x, (p.y + 1.4) * 0.5 - 0.2, p.z);
    g.add(pCol);
  }
  return g;
}

// ==================== MAIN NEON CITY 3D WORLD MAP BUILDER ====================

export function buildNeonCityWorldMap(textures: NeonCityTextures): WorldMapSceneHandle {
  const { volcanicCliffTex, grassTex, sandTex, woodTex, skyscraperTex, modernTex, cloudTex } = textures;

  const group = new THREE.Group();
  group.name = 'NeonCityWorldMapGroup';

  const defaultCameraPosition = new THREE.Vector3(0.4, 23.0, 35.2);
  const defaultCameraTarget = new THREE.Vector3(0.0, 1.5, -0.4);
  const portraitCameraPosition = new THREE.Vector3(0.4, 31.6, 43.8);

  const softGlowTex = createSoftGlowSpriteTexture();
  const wakeTex = createBoatWakeTexture();
  const portalRingMat = createPortalRingShader();

  // 1. Starry Midnight Neon Sky Dome
  const skyMat = createNeonCitySkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(176, 40, 26), skyMat);
  group.add(skyDome);

  // 2. Shimmering Midnight Harbour Ocean with Neon Reflections
  const oceanMat = createNeonHarbourWaterShader();
  const oceanGeo = new THREE.PlaneGeometry(310, 310, 128, 128);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0.0;
  ocean.receiveShadow = true;
  group.add(ocean);

  // 3. High-Resolution Sculpted Neon City Urban Peninsula & Island Terrain
  const segX = 140;
  const segZ = 112;
  const widthX = 54;
  const depthZ = 42;
  const terrainGeo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cAsphalt = new THREE.Color(0x101628);
  const cRoad = new THREE.Color(0x1c2540);
  const cPlaza = new THREE.Color(0x283a62);
  const cPark = new THREE.Color(0x188848);
  const cParkBright = new THREE.Color(0x28b862);
  const cSeawall = new THREE.Color(0x1e2842);
  const cShoal = new THREE.Color(0x093a6b);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const sample = sampleNeonCityHeight(vx, vz);
    posAttr.setY(i, sample.y);

    const n = hashNoise(vx * 0.8, vz * 0.8);
    if (sample.y < -0.05) {
      tmpCol.copy(cSeawall).lerp(cShoal, clamp01(-sample.y * 0.85));
    } else if (sample.isPark) {
      tmpCol.copy(cPark).lerp(cParkBright, clamp01(0.5 + n * 0.6));
    } else if (sample.isPlaza) {
      tmpCol.copy(cPlaza);
    } else if (sample.isRoad) {
      tmpCol.copy(cRoad);
    } else if (sample.mask < 0.14) {
      tmpCol.copy(cSeawall);
    } else {
      tmpCol.copy(cAsphalt).lerp(cRoad, clamp01(0.35 + n * 0.35));
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(grassTex, sandTex, volcanicCliffTex, 0.18);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Shared Cyberpunk PBR & Emissive Materials
  const skyTex1 = configureTileTex(skyscraperTex, 1, 2);
  const skyTex2 = configureTileTex(skyscraperTex, 1.5, 2.5);
  const modTex = configureTileTex(modernTex, 1.5, 1.5);
  const woodTexTiled = configureTileTex(woodTex, 2.2, 1.2);

  const glassTowerBlueMat = new THREE.MeshStandardMaterial({
    map: skyTex1,
    emissiveMap: skyTex1,
    color: 0x264878,
    emissive: 0x2898ee,
    emissiveIntensity: 0.56,
    roughness: 0.22,
    metalness: 0.68,
  });
  const glassTowerWarmMat = new THREE.MeshStandardMaterial({
    map: skyTex2,
    emissiveMap: skyTex2,
    color: 0x3c3852,
    emissive: 0xffa842,
    emissiveIntensity: 0.52,
    roughness: 0.28,
    metalness: 0.58,
  });
  const glassTowerVioletMat = new THREE.MeshStandardMaterial({
    map: skyTex1,
    emissiveMap: skyTex1,
    color: 0x322662,
    emissive: 0x8e42f5,
    emissiveIntensity: 0.56,
    roughness: 0.22,
    metalness: 0.68,
  });
  const modernMallMat = new THREE.MeshStandardMaterial({
    map: modTex,
    emissiveMap: modTex,
    color: 0x3e4a6a,
    emissive: 0x5298e8,
    emissiveIntensity: 0.38,
    roughness: 0.34,
    metalness: 0.45,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x161d34,
    roughness: 0.44,
    metalness: 0.68,
  });
  const roadDeckMat = new THREE.MeshStandardMaterial({
    color: 0x141a30,
    roughness: 0.64,
    metalness: 0.25,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTexTiled,
    color: 0xa87c58,
    roughness: 0.72,
  });

  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x72eeff,
    emissive: 0x18c8ff,
    emissiveIntensity: 1.48,
    roughness: 0.18,
  });
  const neonMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xff7ae2,
    emissive: 0xf228ba,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const neonVioletMat = new THREE.MeshStandardMaterial({
    color: 0xb682ff,
    emissive: 0x7836f2,
    emissiveIntensity: 1.42,
    roughness: 0.2,
  });
  const neonGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffe088,
    emissive: 0xf59e28,
    emissiveIntensity: 1.38,
    roughness: 0.22,
  });
  const neonGreenMat = new THREE.MeshStandardMaterial({
    color: 0x78f8c4,
    emissive: 0x1cd888,
    emissiveIntensity: 1.38,
    roughness: 0.2,
  });
  const waterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x32e2ff,
    emissive: 0x12a8e2,
    emissiveIntensity: 1.25,
    roughness: 0.14,
    metalness: 0.22,
  });

  const foliage = new TropicalFoliageBatcher();

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- SUBLOCATION 1: NEON DOWNTOWN (Dead Center Skyscraper Cluster & Circular Neon Plaza) ---
  const dtGroup = new THREE.Group();
  const dtY = sampleNeonCityHeight(0.0, -1.6).y;
  dtGroup.position.set(0.0, dtY - 0.04, -1.6);

  // Iconic Circular Illuminated Downtown Plaza (concentric glowing cyan rings)
  const plazaBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.65, 0.24, 32), darkMetalMat);
  plazaBase.position.set(0, 0.12, 1.35);
  plazaBase.receiveShadow = true;
  dtGroup.add(plazaBase);

  for (const [r, mat] of [
    [3.35, neonCyanMat],
    [2.55, neonVioletMat],
    [1.65, neonCyanMat],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 8, 36), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.28, 1.35);
    dtGroup.add(ring);
  }

  // Towering Hero Central Needle Skyscraper (bright cyan crystal core + magenta spire pinnacle)
  const heroCore = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.92, 6.2, 8), glassTowerBlueMat);
  heroCore.position.set(0, 3.1, 1.35);
  heroCore.castShadow = true;
  dtGroup.add(heroCore);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6.1, 0.36), neonCyanMat);
    fin.position.set(Math.cos(a) * 0.72, 3.1, 1.35 + Math.sin(a) * 0.72);
    fin.rotation.y = -a;
    dtGroup.add(fin);
  }
  const heroCrown = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.2, 8), neonMagentaMat);
  heroCrown.position.set(0, 7.25, 1.35);
  dtGroup.add(heroCrown);

  // Surrounding Downtown Skyscraper Cluster (matching the reference silhouette)
  const dtTowers: Array<[number, number, number, number, number, THREE.Material, THREE.Material, boolean]> = [
    [-2.8, -0.4, 1.45, 5.4, 1.35, glassTowerBlueMat, neonCyanMat, false],
    [-1.4, -2.0, 1.35, 6.2, 1.3, glassTowerVioletMat, neonMagentaMat, true],
    [0.2, -3.2, 1.5, 7.6, 1.45, glassTowerBlueMat, neonMagentaMat, true],
    [2.1, -1.8, 1.4, 5.8, 1.35, glassTowerVioletMat, neonCyanMat, false],
    [3.4, -0.4, 1.3, 4.9, 1.25, glassTowerBlueMat, neonMagentaMat, false],
    [-4.1, -1.5, 1.2, 4.3, 1.15, glassTowerWarmMat, neonCyanMat, false],
    [2.8, 1.9, 1.25, 3.8, 1.15, glassTowerVioletMat, neonMagentaMat, false],
    [-2.9, 2.1, 1.15, 3.6, 1.1, glassTowerBlueMat, neonCyanMat, false],
  ];
  for (const [tx, tz, tw, th, td, wMat, tMat, spire] of dtTowers) {
    const tower = createCyberTower(tw, th, td, wMat, tMat, tMat, spire);
    tower.position.set(tx, 0, tz);
    dtGroup.add(tower);
  }

  // Holographic pulse ring ascending around the central needle
  const dtHoloRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.06, 8, 32), neonCyanMat);
  dtHoloRing.rotation.x = Math.PI / 2;
  dtHoloRing.position.set(0, 3.0, 1.35);
  dtGroup.add(dtHoloRing);
  group.add(dtGroup);

  // --- SUBLOCATION 2: SHOPPING DISTRICT (Mid-Left Futuristic Neon Malls & Storefronts) ---
  const shopGroup = new THREE.Group();
  const shopY = sampleNeonCityHeight(-11.4, 1.4).y;
  shopGroup.position.set(-11.4, shopY - 0.04, 1.4);

  // Main curved terraced futuristic mall complex
  const mallMain = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 2.6), modernMallMat);
  mallMain.position.set(0, 0.9, 0.6);
  mallMain.castShadow = true;
  shopGroup.add(mallMain);

  const mallUpper = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 2.0), modernMallMat);
  mallUpper.position.set(-0.4, 2.4, -0.2);
  mallUpper.castShadow = true;
  shopGroup.add(mallUpper);

  // Glowing pink/cyan mall trim bands & bright glass storefronts
  const mallTrim1 = new THREE.Mesh(new THREE.BoxGeometry(5.72, 0.14, 2.72), neonMagentaMat);
  mallTrim1.position.set(0, 1.82, 0.6);
  shopGroup.add(mallTrim1);
  const mallTrim2 = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.12, 2.12), neonCyanMat);
  mallTrim2.position.set(-0.4, 3.02, -0.2);
  shopGroup.add(mallTrim2);

  addWarmGlowBox(shopGroup, 1.5, 0.95, 0.14, -1.6, 0.85, 1.94, 0xff62d4, 1.7);
  addWarmGlowBox(shopGroup, 1.6, 0.95, 0.14, 0.2, 0.85, 1.94, 0x4ce8ff, 1.7);
  addWarmGlowBox(shopGroup, 1.4, 0.95, 0.14, 1.9, 0.85, 1.94, 0xffc864, 1.6);

  // Twin taller retail towers with vibrant pink/cyan digital billboards
  const shopTowerR = createCyberTower(1.75, 4.2, 1.65, glassTowerVioletMat, neonMagentaMat, neonMagentaMat, false);
  shopTowerR.position.set(2.4, 0, -2.0);
  shopGroup.add(shopTowerR);

  const shopTowerL = createCyberTower(1.55, 3.3, 1.45, glassTowerBlueMat, neonCyanMat, neonCyanMat, false);
  shopTowerL.position.set(-2.9, 0, -1.4);
  shopGroup.add(shopTowerL);

  const shopSignTex = createCyberSignTexture('NEON MALL', '#5e146e', '#ff5ed8', '#ffffff', 'FASHION • STYLE');
  const shopBillboard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.95, 0.16),
    new THREE.MeshStandardMaterial({
      map: shopSignTex,
      emissiveMap: shopSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.05,
    })
  );
  shopBillboard.position.set(2.4, 2.75, -1.12);
  shopGroup.add(shopBillboard);
  group.add(shopGroup);

  // --- SUBLOCATION 3: RESIDENTIAL TOWER ZONE (Upper-Left Warm-Lit High-Rises & Courtyard Pool) ---
  const resGroup = new THREE.Group();
  const resY = sampleNeonCityHeight(-14.2, -8.8).y;
  resGroup.position.set(-14.2, resY - 0.04, -8.8);

  // Warm-lit residential high-rises arranged in an arc around the central courtyard
  const resTowers: Array<[number, number, number, number, number]> = [
    [-3.6, -0.6, 1.25, 3.6, 1.15],
    [-1.6, -2.0, 1.35, 4.4, 1.25],
    [0.6, -2.2, 1.35, 4.8, 1.25],
    [2.8, -1.6, 1.3, 4.5, 1.2],
    [4.4, -0.4, 1.2, 3.8, 1.15],
    [-2.4, 1.6, 1.2, 2.6, 1.1],
    [1.8, 1.4, 1.25, 3.0, 1.15],
  ];
  for (const [rx, rz, rw, rh, rd] of resTowers) {
    const rt = createCyberTower(rw, rh, rd, glassTowerWarmMat, neonGoldMat, neonCyanMat, false);
    rt.position.set(rx, 0, rz);
    resGroup.add(rt);
  }

  // Glowing turquoise courtyard swimming pool & deck
  const poolDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 2.2), darkMetalMat);
  poolDeck.position.set(-0.5, 0.1, 0.4);
  resGroup.add(poolDeck);
  const resPool = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.6), waterGlowMat);
  resPool.position.set(-0.5, 0.22, 0.4);
  resGroup.add(resPool);
  group.add(resGroup);

  // --- SUBLOCATION 4: RACING CIRCUIT (Upper-Right Elevated Neon Track & SPEED BEYOND LIMITS Sign) ---
  const raceGroup = new THREE.Group();
  const raceY = sampleNeonCityHeight(11.6, -7.8).y;
  raceGroup.position.set(11.6, raceY - 0.04, -7.8);

  // Sweeping multi-turn oval racing circuit spline
  const trackPts = [
    new THREE.Vector3(-6.4, 0.45, 0.8),
    new THREE.Vector3(-5.8, 0.55, -2.4),
    new THREE.Vector3(-1.6, 0.65, -3.6),
    new THREE.Vector3(3.2, 0.65, -3.2),
    new THREE.Vector3(6.8, 0.55, -1.2),
    new THREE.Vector3(7.2, 0.48, 1.8),
    new THREE.Vector3(3.8, 0.45, 3.2),
    new THREE.Vector3(-0.2, 0.45, 2.0),
    new THREE.Vector3(-4.0, 0.45, 2.8),
  ];
  const raceCurve = new THREE.CatmullRomCurve3(trackPts, true, 'catmullrom', 0.48);

  // Wide asphalt race track ribbon
  const trackDeck = new THREE.Mesh(new THREE.TubeGeometry(raceCurve, 96, 0.76, 6, true), roadDeckMat);
  trackDeck.scale.set(1, 0.22, 1);
  trackDeck.position.y = 0.28;
  trackDeck.receiveShadow = true;
  raceGroup.add(trackDeck);

  // Glowing purple & cyan neon trackside LED barriers
  const innerPts = raceCurve.getPoints(64).map((p) => new THREE.Vector3(p.x * 0.86, p.y + 0.14, p.z * 0.84));
  const outerPts = raceCurve.getPoints(64).map((p) => new THREE.Vector3(p.x * 1.11, p.y + 0.14, p.z * 1.12));
  raceGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts, true), 80, 0.08, 6, true), neonCyanMat)
  );
  raceGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerPts, true), 80, 0.09, 6, true), neonMagentaMat)
  );

  // Spectator grandstand & pit paddock
  const grandstand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 1.5), modernMallMat);
  grandstand.position.set(-1.6, 0.58, -0.6);
  grandstand.rotation.y = 0.16;
  raceGroup.add(grandstand);
  const gsRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.7), neonVioletMat);
  gsRoof.position.set(-1.6, 1.24, -0.6);
  gsRoof.rotation.y = 0.16;
  raceGroup.add(gsRoof);

  // Iconic "SPEED BEYOND LIMITS" glowing jumbotron screen (upper-right of circuit)
  const speedTex = createCyberSignTexture('SPEED', '#421478', '#e048ff', '#ffffff', 'BEYOND', 'LIMITS');
  const speedSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 1.65, 0.22),
    new THREE.MeshStandardMaterial({
      map: speedTex,
      emissiveMap: speedTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.15,
    })
  );
  speedSign.position.set(4.0, 1.95, -0.8);
  speedSign.rotation.y = -0.35;
  raceGroup.add(speedSign);
  for (const px of [2.9, 5.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 6), darkMetalMat);
    leg.position.set(px, 0.7, -0.8);
    raceGroup.add(leg);
  }

  // Animated glowing racing cars speeding around the circuit
  const raceCars: THREE.Group[] = [];
  const racerColors = [0x3ceeff, 0xff3ec8, 0xffd248, 0x52ff98];
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.74),
      new THREE.MeshStandardMaterial({
        color: racerColors[i],
        emissive: racerColors[i],
        emissiveIntensity: 1.65,
        roughness: 0.2,
      })
    );
    car.add(chassis);
    raceGroup.add(car);
    raceCars.push(car);
  }
  group.add(raceGroup);

  // --- SUBLOCATION 5: ROOFTOP LOUNGE (Upper-Center-Left Waterfront Terrace & Infinity Pool) ---
  const loungeGroup = new THREE.Group();
  const loungeY = sampleNeonCityHeight(-6.0, -11.2).y;
  loungeGroup.position.set(-6.0, loungeY - 0.05, -11.2);

  // Elevated sleek white-and-glass terrace deck
  const loungeDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.6, 0.45, 20), modernMallMat);
  loungeDeck.position.y = 0.22;
  loungeDeck.receiveShadow = true;
  loungeGroup.add(loungeDeck);

  const loungeRim = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.08, 6, 28), neonCyanMat);
  loungeRim.rotation.x = Math.PI / 2;
  loungeRim.position.y = 0.48;
  loungeGroup.add(loungeRim);

  // Glowing blue-violet infinity pool on the terrace
  const loungePool = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.08, 18), waterGlowMat);
  loungePool.position.set(-0.95, 0.48, 0.35);
  loungeGroup.add(loungePool);

  // Modern open-air lounge pavilion with warm lighting
  const loungePav = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.8), darkMetalMat);
  loungePav.position.set(1.05, 0.96, -0.45);
  loungeGroup.add(loungePav);
  addWarmGlowBox(loungeGroup, 2.0, 0.65, 1.9, 1.05, 0.92, -0.45, 0xffd078, 1.55);
  const loungeRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 2.1), neonVioletMat);
  loungeRoof.position.set(1.05, 1.56, -0.45);
  loungeGroup.add(loungeRoof);
  group.add(loungeGroup);

  // --- SUBLOCATION 6: FUTURISTIC PARK (Mid-Right Green Park, Glowing Cyan Dome & Lake) ---
  const parkGroup = new THREE.Group();
  const parkY = sampleNeonCityHeight(8.8, 0.2).y;
  parkGroup.position.set(8.8, parkY - 0.04, 0.2);

  // Serene reflective glowing park pond
  const parkLake = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.08, 22), waterGlowMat);
  parkLake.scale.set(1.25, 1, 0.82);
  parkLake.position.set(0.4, 0.08, 0.9);
  parkGroup.add(parkLake);

  // Iconic Glowing Cyan/Blue Holographic Park Pavilion Dome
  const domePad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.72, 0.26, 20), darkMetalMat);
  domePad.position.set(-0.6, 0.14, -1.1);
  parkGroup.add(domePad);

  const parkDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({
      color: 0x62f2ff,
      emissive: 0x1ed8ff,
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.78,
      wireframe: false,
      roughness: 0.15,
    })
  );
  parkDome.position.set(-0.6, 0.24, -1.1);
  parkGroup.add(parkDome);

  const domeWire = new THREE.Mesh(
    new THREE.SphereGeometry(1.44, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({ color: 0xa4ffff, wireframe: true })
  );
  domeWire.position.set(-0.6, 0.24, -1.1);
  parkGroup.add(domeWire);

  // Secondary illuminated park gazebo on the left of the park
  const gazebo = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 0.9, 8), darkMetalMat);
  gazebo.position.set(-2.9, 0.45, -1.4);
  parkGroup.add(gazebo);
  const gazeboCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.65, 8), neonGreenMat);
  gazeboCap.position.set(-2.9, 1.22, -1.4);
  parkGroup.add(gazeboCap);

  // Glowing park pathway ring
  const parkPath = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.07, 6, 30), neonGreenMat);
  parkPath.rotation.x = Math.PI / 2;
  parkPath.position.set(0, 0.14, 0.1);
  parkGroup.add(parkPath);
  group.add(parkGroup);

  // --- SUBLOCATION 7: VEHICLE GARAGE (Far-Right Modern Showroom & Parked Cars) ---
  const garageGroup = new THREE.Group();
  const garY = sampleNeonCityHeight(17.4, 2.4).y;
  garageGroup.position.set(17.4, garY - 0.04, 2.4);
  garageGroup.rotation.y = -0.22;

  const showroom = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 3.2), modernMallMat);
  showroom.position.set(0, 1.05, -0.6);
  showroom.castShadow = true;
  garageGroup.add(showroom);

  const showroomTrim = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.14, 3.32), neonCyanMat);
  showroomTrim.position.set(0, 2.15, -0.6);
  garageGroup.add(showroomTrim);

  // Illuminated "DRIVE / CUSTOMIZE / EXPLORE" showroom facade sign
  const garSignTex = createCyberSignTexture('DRIVE', '#0e2854', '#48e8ff', '#ffffff', 'CUSTOMIZE', 'EXPLORE');
  const garSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.25, 0.18),
    new THREE.MeshStandardMaterial({
      map: garSignTex,
      emissiveMap: garSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.05,
    })
  );
  garSign.position.set(-0.7, 1.18, 1.04);
  garageGroup.add(garSign);

  // Open glass display bay on right side
  addWarmGlowBox(garageGroup, 1.8, 1.2, 0.16, 1.5, 0.85, 1.02, 0xffc862, 1.45);

  // Parked futuristic cars in the showroom forecourt
  const parkedCarColors = [0xff4258, 0x42e4ff, 0xfff0cc, 0xff9a3c, 0xa864ff];
  for (let i = 0; i < 5; i++) {
    const cx = -2.0 + i * 0.95;
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.22, 0.88),
      new THREE.MeshStandardMaterial({
        color: parkedCarColors[i],
        emissive: parkedCarColors[i],
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.55,
      })
    );
    carBody.position.set(cx, 0.14, 2.15);
    carBody.rotation.y = 0.22;
    garageGroup.add(carBody);
  }
  group.add(garageGroup);

  // --- SUBLOCATION 8: NIGHT STREET (Lower-Left Atmospheric Neon Street & Harbour Piers) ---
  const nightGroup = new THREE.Group();
  const nightY = sampleNeonCityHeight(-14.4, 8.6).y;
  nightGroup.position.set(-14.4, nightY - 0.04, 8.6);

  // Dense row of warm-lit atmospheric multi-story shopfronts flanking a bustling pedestrian street
  const shopBlocks: Array<[number, number, number, number, number, number]> = [
    [-2.8, -1.8, 1.5, 2.2, 1.3, 0xffb858],
    [-0.9, -2.0, 1.4, 1.9, 1.3, 0xff72c8],
    [1.1, -1.6, 1.5, 2.1, 1.3, 0x4ae8ff],
    [2.8, -0.8, 1.4, 1.8, 1.3, 0xffc468],
    [-2.4, 1.2, 1.5, 1.8, 1.3, 0xff9654],
    [-0.4, 1.6, 1.4, 2.0, 1.3, 0xc874ff],
    [1.6, 1.5, 1.5, 1.7, 1.3, 0xffb858],
  ];
  for (const [bx, bz, bw, bh, bd, glow] of shopBlocks) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), darkMetalMat);
    bldg.position.set(bx, bh * 0.5, bz);
    bldg.castShadow = true;
    nightGroup.add(bldg);
    addWarmGlowBox(nightGroup, bw * 0.78, bh * 0.42, bd + 0.06, bx, bh * 0.42, bz, glow, 1.55);
    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.08, 0.09, bd + 0.08),
      glow === 0x4ae8ff ? neonCyanMat : glow === 0xff72c8 ? neonMagentaMat : neonGoldMat
    );
    roofTrim.position.set(bx, bh + 0.05, bz);
    nightGroup.add(roofTrim);
  }

  // Iconic "GOOD FOOD GREAT PEOPLE" illuminated vertical sign
  const nightSignTex = createCyberSignTexture('GOOD FOOD', '#28184e', '#48e8ff', '#fff6dc', 'GREAT PEOPLE');
  const nightSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.15, 0.16),
    new THREE.MeshStandardMaterial({
      map: nightSignTex,
      emissiveMap: nightSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.05,
    })
  );
  nightSign.position.set(-2.6, 2.55, -1.0);
  nightSign.rotation.y = 0.28;
  nightGroup.add(nightSign);

  // Wooden harbour pier & moored glowing boats on SW waterfront
  const swPier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.05), woodMat);
  swPier.position.set(-3.4, -0.78, 3.6);
  swPier.rotation.y = 0.45;
  nightGroup.add(swPier);
  const mooredBoat = createNeonBoat(0.95, false);
  mooredBoat.position.set(-19.2, 0.04, 12.6);
  mooredBoat.rotation.y = 0.92;
  group.add(mooredBoat);
  group.add(nightGroup);

  // --- SUBLOCATION 9: ENTERTAINMENT PLAZA (Lower-Center Concert Stage, Holo Sphere & Fountains) ---
  const entGroup = new THREE.Group();
  const entY = sampleNeonCityHeight(-2.2, 9.6).y;
  entGroup.position.set(-2.2, entY - 0.04, 9.6);

  // Curved violet-illuminated concert stage shell
  const stageBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.55, 2.8), darkMetalMat);
  stageBase.position.set(0.2, 0.28, -1.9);
  entGroup.add(stageBase);

  const stageShell = new THREE.Mesh(
    new THREE.CylinderGeometry(2.55, 2.55, 2.6, 18, 1, true, 0, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x261654,
      emissive: 0x5c26b8,
      emissiveIntensity: 0.85,
      side: THREE.DoubleSide,
      roughness: 0.3,
    })
  );
  stageShell.rotation.z = Math.PI / 2;
  stageShell.rotation.y = Math.PI / 2;
  stageShell.position.set(0.2, 0.55, -1.9);
  entGroup.add(stageShell);

  const stageArch = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.12, 8, 24, Math.PI), neonMagentaMat);
  stageArch.position.set(0.2, 0.55, -0.6);
  entGroup.add(stageArch);
  addWarmGlowBox(entGroup, 3.6, 1.5, 0.16, 0.2, 1.45, -2.9, 0x9868ff, 1.9);

  // Animated sweeping concert spotlight beams
  const stageBeams: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 3.4, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xc458ff : 0x3ceeff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.set(-1.0 + i * 0.8, 2.2, -1.2);
    beam.rotation.x = 0.45;
    entGroup.add(beam);
    stageBeams.push(beam);
  }

  // Iconic Holographic Wireframe Crystal Sphere Tower (left of stage)
  const spherePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 2.2, 10), neonCyanMat);
  spherePillar.position.set(-3.1, 1.1, -1.4);
  entGroup.add(spherePillar);
  const holoSphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.12, 2),
    new THREE.MeshBasicMaterial({ color: 0xe68aff, wireframe: true })
  );
  holoSphere.position.set(-3.1, 2.95, -1.4);
  entGroup.add(holoSphere);
  const holoInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0x92f0ff,
      emissive: 0x628eff,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.72,
    })
  );
  holoInner.position.set(-3.1, 2.95, -1.4);
  entGroup.add(holoInner);

  // Triple glowing turquoise waterfront fountains in the open plaza
  const fountainCoords: Array<[number, number, number]> = [
    [-2.4, 1.8, 0.95],
    [0.2, 2.4, 1.25],
    [2.7, 1.7, 0.95],
  ];
  for (const [fx, fz, fr] of fountainCoords) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr * 1.12, 0.22, 16), darkMetalMat);
    basin.position.set(fx, 0.11, fz);
    entGroup.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(fr * 0.88, fr * 0.88, 0.08, 16), waterGlowMat);
    pool.position.set(fx, 0.24, fz);
    entGroup.add(pool);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(fr * 0.28, fr * 1.05, 8), neonCyanMat);
    jet.position.set(fx, 0.24 + fr * 0.5, fz);
    entGroup.add(jet);
  }
  group.add(entGroup);

  // --- SUBLOCATION 10: SKYBRIDGE DISTRICT (Lower-Right Connected Towers & Illuminated Skybridges) ---
  const skyGroup = new THREE.Group();
  const skyY = sampleNeonCityHeight(10.4, 7.6).y;
  skyGroup.position.set(10.4, skyY - 0.04, 7.6);

  // 4 Futuristic Towers with glowing rooftop rings
  const sbTowers: Array<[number, number, number, number, number, THREE.Material, THREE.Material]> = [
    [-2.6, -1.6, 1.35, 4.4, 1.35, glassTowerBlueMat, neonCyanMat],
    [0.0, -0.6, 1.48, 5.4, 1.48, glassTowerBlueMat, neonCyanMat],
    [2.5, -1.2, 1.4, 4.7, 1.4, glassTowerVioletMat, neonMagentaMat],
    [3.8, 1.6, 1.35, 3.9, 1.35, glassTowerVioletMat, neonVioletMat],
  ];
  for (const [tx, tz, tw, th, td, wMat, tMat] of sbTowers) {
    const tower = createCyberTower(tw, th, td, wMat, tMat, tMat, false);
    tower.position.set(tx, 0, tz);
    skyGroup.add(tower);
    const topHalo = new THREE.Mesh(new THREE.TorusGeometry(tw * 0.45, 0.07, 6, 20), tMat);
    topHalo.rotation.x = Math.PI / 2;
    topHalo.position.set(tx, th + 0.26, tz);
    skyGroup.add(topHalo);
  }

  // Elevated Illuminated Glass Pedestrian Skybridges connecting the towers
  const addSkybridge = (a: THREE.Vector3, b: THREE.Vector3) => {
    const len = a.distanceTo(b);
    const mid = a.clone().lerp(b, 0.5);
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.48, len),
      new THREE.MeshStandardMaterial({
        color: 0x8ef2ff,
        emissive: 0x2ec8ff,
        emissiveIntensity: 1.35,
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      })
    );
    tube.position.copy(mid);
    tube.lookAt(b);
    skyGroup.add(tube);
  };
  addSkybridge(new THREE.Vector3(-2.6, 2.8, -1.6), new THREE.Vector3(0.0, 3.0, -0.6));
  addSkybridge(new THREE.Vector3(0.0, 3.4, -0.6), new THREE.Vector3(2.5, 3.2, -1.2));
  addSkybridge(new THREE.Vector3(0.0, 2.2, -0.6), new THREE.Vector3(3.8, 2.4, 1.6));
  addSkybridge(new THREE.Vector3(2.5, 2.5, -1.2), new THREE.Vector3(3.8, 2.5, 1.6));

  // Waterfront illuminated pier & pavilion just south of Skybridge District
  const sbPier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.4), woodMat);
  sbPier.position.set(1.2, -0.9, 4.6);
  sbPier.rotation.y = -0.35;
  skyGroup.add(sbPier);
  addWarmGlowBox(skyGroup, 1.5, 0.55, 0.9, 1.2, -0.5, 4.6, 0xffc668, 1.4);
  group.add(skyGroup);

  // ==================== ELEVATED NEON SKYWAYS, HARBOUR BRIDGES & MOVING TRAFFIC ====================

  // Glowing neon-edged harbour bridges spanning the canals & foreground bay
  group.add(
    createNeonBridge(
      new THREE.Vector3(-19.2, 1.25, -4.6),
      new THREE.Vector3(-15.6, 1.35, -0.8),
      1.3,
      roadDeckMat,
      neonMagentaMat,
      neonCyanMat,
      0.85
    )
  );
  group.add(
    createNeonBridge(
      new THREE.Vector3(-10.8, 1.15, 11.4),
      new THREE.Vector3(1.8, 0.95, 15.8),
      1.45,
      roadDeckMat,
      neonCyanMat,
      neonMagentaMat,
      1.25
    )
  );
  group.add(
    createNeonBridge(
      new THREE.Vector3(13.2, 1.32, 5.2),
      new THREE.Vector3(21.4, 1.25, 8.8),
      1.35,
      roadDeckMat,
      neonCyanMat,
      neonVioletMat,
      0.95
    )
  );
  group.add(
    createNeonBridge(
      new THREE.Vector3(3.2, 1.15, 10.6),
      new THREE.Vector3(7.4, 1.25, 9.6),
      1.2,
      roadDeckMat,
      neonGoldMat,
      neonCyanMat,
      0.6
    )
  );

  // Sweeping elevated neon highway skyway curving around Neon Downtown
  const skywayPts = [
    new THREE.Vector3(-14.2, 2.35, 3.2),
    new THREE.Vector3(-7.4, 2.65, 2.8),
    new THREE.Vector3(-4.2, 2.85, -3.6),
    new THREE.Vector3(3.4, 2.9, -4.6),
    new THREE.Vector3(7.6, 2.6, 2.8),
    new THREE.Vector3(4.6, 2.45, 5.4),
    new THREE.Vector3(-4.8, 2.45, 5.2),
  ];
  const skywayCurve = new THREE.CatmullRomCurve3(skywayPts, true, 'catmullrom', 0.5);
  const skywayDeck = new THREE.Mesh(new THREE.TubeGeometry(skywayCurve, 84, 0.42, 6, true), roadDeckMat);
  skywayDeck.scale.set(1, 0.28, 1);
  skywayDeck.position.y = 1.92;
  group.add(skywayDeck);

  const skywayNeonRail = new THREE.Mesh(new THREE.TubeGeometry(skywayCurve, 84, 0.085, 6, true), neonMagentaMat);
  skywayNeonRail.position.y = 0.08;
  group.add(skywayNeonRail);

  // Animated glowing traffic light-streaks gliding along the elevated skyway
  const trafficCars: Array<{ mesh: THREE.Mesh; offset: number; speed: number }> = [];
  for (let i = 0; i < 12; i++) {
    const isWarm = i % 2 === 0;
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.58),
      isWarm ? neonGoldMat : neonCyanMat
    );
    group.add(car);
    trafficCars.push({ mesh: car, offset: i / 12, speed: isWarm ? 0.075 : -0.068 });
  }

  // ==================== FLOATING "NEON CITY" AIRSHIP / BLIMP (Lower-Right Bay) ====================

  const blimpGroup = new THREE.Group();
  blimpGroup.position.set(18.6, 4.9, 12.6);
  blimpGroup.rotation.y = -0.35;

  const blimpTex = createCyberSignTexture('NEON CITY', '#122266', '#46ecff', '#8cf8ff');
  const blimpHull = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 22, 16),
    new THREE.MeshStandardMaterial({
      map: blimpTex,
      emissiveMap: blimpTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.32,
      metalness: 0.35,
    })
  );
  blimpHull.scale.set(2.15, 0.78, 0.85);
  blimpGroup.add(blimpHull);

  const blimpRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 6, 24), neonMagentaMat);
  blimpRing.rotation.y = Math.PI / 2;
  blimpRing.position.x = -1.35;
  blimpGroup.add(blimpRing);

  const blimpGondola = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.32, 0.45), darkMetalMat);
  blimpGondola.position.y = -1.18;
  blimpGroup.add(blimpGondola);
  addWarmGlowBox(blimpGroup, 0.96, 0.16, 0.48, 0, -1.18, 0, 0x4ae8ff, 1.5);
  group.add(blimpGroup);

  // ==================== DISTANT NIGHT MOUNTAINS & FAR-HORIZON SKYLINE ====================

  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x0d1636,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const mountainSpecs: Array<[number, number, number, number]> = [
    [-30, -28, 12, 9.5],
    [-16, -32, 14, 11.2],
    [0, -34, 15, 8.8],
    [16, -31, 13, 12.4],
    [32, -26, 12, 9.2],
  ];
  for (const [mx, mz, mr, mh] of mountainSpecs) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), mountainMat);
    peak.position.set(mx, mh * 0.45 - 0.5, mz);
    group.add(peak);
  }

  // Distant glowing skyline towers across the northern bay
  for (let i = 0; i < 16; i++) {
    const sx = -20 + i * 2.65 + (i % 3) * 0.4;
    const sz = -22.5 - (i % 4) * 1.1;
    const sh = 2.0 + ((i * 7) % 5) * 0.85;
    const st = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, sh, 0.85),
      i % 2 === 0 ? glassTowerBlueMat : glassTowerWarmMat
    );
    st.position.set(sx, sh * 0.5, sz);
    group.add(st);
  }

  // ==================== CRUISING HARBOUR BOATS, URBAN TREES, CLOUDS & NEON MOTES ====================

  const cruisingBoats: Array<{
    mesh: THREE.Group;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }> = [];

  const boat1 = createNeonBoat(0.95, true, wakeTex);
  group.add(boat1);
  cruisingBoats.push({ mesh: boat1, cx: -8.5, cz: 17.5, rx: 6.5, rz: 2.6, speed: 0.16, phase: 0.4 });

  const boat2 = createNeonBoat(0.9, true, wakeTex);
  group.add(boat2);
  cruisingBoats.push({ mesh: boat2, cx: 12.5, cz: 16.0, rx: 5.8, rz: 3.0, speed: -0.18, phase: 2.1 });

  // Lush Futuristic Park trees & coastal palms
  const palmSpots: Array<[number, number, number]> = [
    [-7.8, -11.6, 0.78], [-4.2, -11.4, 0.76], [-6.6, -9.6, 0.72],
    [-4.8, 11.4, 0.76], [0.8, 12.0, 0.76], [8.2, 10.6, 0.78],
    [13.8, 9.2, 0.76], [19.4, 4.2, 0.74], [-17.2, 6.2, 0.78],
  ];
  for (const [px, pz, sc] of palmSpots) {
    const h = sampleNeonCityHeight(px, pz);
    if (h.y > 0.35) {
      foliage.addPalm(px, h.y - 0.05, pz, sc, Math.sin(px + pz) * 0.25);
    }
  }
  const parkTrees: Array<[number, number, number, number]> = [
    [6.6, -1.6, 0.92, 0x26b468], [10.8, -1.4, 0.96, 0x22cc78], [11.4, 1.8, 0.88, 0x26b468],
    [6.8, 2.0, 0.86, 0x48e0a8], [9.6, -2.6, 0.84, 0x22cc78], [12.4, -0.2, 0.82, 0x26b468],
    [-11.6, -7.8, 0.82, 0x26a864], [-16.8, -8.4, 0.85, 0x26a864], [-8.8, 4.8, 0.78, 0x28b874],
  ];
  for (const [tx, tz, sc, col] of parkTrees) {
    const h = sampleNeonCityHeight(tx, tz);
    if (h.y > 0.35) {
      foliage.addCanopyTree(tx, h.y - 0.05, tz, sc, col);
    }
  }
  foliage.build(group);

  // Subtle midnight horizon clouds
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  const cloudSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-40, 14.5, -38, 28, 12, 0.34, 0x3a4c8e],
    [-4, 16.0, -44, 34, 14, 0.32, 0x483882],
    [28, 14.0, -40, 30, 13, 0.36, 0x365496],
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
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.14 + (idx % 3) * 0.04 });
  });

  // Floating cyber-luminous ambient light motes
  const moteCount = 140;
  const mPos = new Float32Array(moteCount * 3);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * 42;
    mBaseY[i] = 1.8 + Math.random() * 9.0;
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
      color: 0x72e8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(motes);

  // ==================== INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of NEON_CITY_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 5.2, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 2.0, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x5ce1ff,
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
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    worldId: 'neon_city',
    config: NEON_CITY_CONFIG,
    group,
    lighting: {
      fogColor: 0x10183c,
      fogDensity: 0.0022,
      envIntensity: 0.44,
      hemiSkyColor: 0x78a8ff,
      hemiGroundColor: 0x1c1838,
      hemiIntensity: 0.92,
      keyColor: 0xc2d8ff,
      keyIntensity: 1.38,
      keyPosition: [26, 32, 24],
      rimColor: 0xb662ff,
      rimIntensity: 0.85,
      rimPosition: [-24, 22, -24],
      bloomStrength: 0.15,
      bloomThreshold: 1.18,
      exposure: 0.92,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 58,
    panBounds: { x: 23, z: 16, minY: 0, maxY: 10 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = NEON_CITY_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 1.0, sub.position[2]);
      const position = new THREE.Vector3(
        sub.position[0] + sub.cameraOffset[0],
        sub.position[1] + sub.cameraOffset[1],
        sub.position[2] + sub.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of NEON_CITY_SUBLOCATIONS) {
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
      portalRingMat.uniforms.uTime.value = elapsed;

      // 1. Pulsing holographic ring on Neon Downtown central needle
      dtHoloRing.position.y = 1.6 + ((elapsed * 1.15) % 4.4);
      const ringScale = 0.88 + Math.sin(elapsed * 2.2) * 0.14;
      dtHoloRing.scale.set(ringScale, ringScale, 1);

      // 2. Racing Circuit animated neon race cars
      for (let i = 0; i < raceCars.length; i++) {
        const u = ((elapsed * 0.22 + i * 0.25) % 1 + 1) % 1;
        raceCurve.getPointAt(u, tmpPt);
        raceCurve.getTangentAt(u, tmpTan);
        raceCars[i].position.set(tmpPt.x, tmpPt.y + 0.12, tmpPt.z);
        raceCars[i].lookAt(tmpPt.x + tmpTan.x, tmpPt.y + 0.12 + tmpTan.y, tmpPt.z + tmpTan.z);
      }

      // 3. Elevated Neon Skyway moving traffic
      for (const tc of trafficCars) {
        const u = ((elapsed * tc.speed + tc.offset) % 1 + 1) % 1;
        skywayCurve.getPointAt(u, tmpPt);
        skywayCurve.getTangentAt(u, tmpTan);
        tc.mesh.position.set(tmpPt.x, tmpPt.y + 0.16, tmpPt.z);
        tc.mesh.lookAt(tmpPt.x + tmpTan.x, tmpPt.y + 0.16 + tmpTan.y, tmpPt.z + tmpTan.z);
      }

      // 4. Entertainment Plaza rotating holographic sphere & sweeping concert beams
      holoSphere.rotation.y = elapsed * 0.65;
      holoSphere.rotation.x = Math.sin(elapsed * 0.45) * 0.28;
      for (let i = 0; i < stageBeams.length; i++) {
        stageBeams[i].rotation.z = Math.sin(elapsed * 1.5 + i * 1.4) * 0.38;
      }

      // 5. Floating "NEON CITY" Blimp gently hovering over SE bay
      blimpGroup.position.y = 4.9 + Math.sin(elapsed * 0.75) * 0.45;
      blimpGroup.rotation.y = -0.35 + Math.sin(elapsed * 0.25) * 0.16;

      // 6. Cruising Harbour Boats
      for (const cb of cruisingBoats) {
        const a = elapsed * cb.speed + cb.phase;
        const nx = cb.cx + Math.cos(a) * cb.rx;
        const nz = cb.cz + Math.sin(a) * cb.rz;
        cb.mesh.position.set(nx, 0.04 + Math.sin(elapsed * 2.1 + cb.phase) * 0.045, nz);
        cb.mesh.rotation.y = Math.atan2(-Math.sin(a) * cb.rx * cb.speed, Math.cos(a) * cb.rz * cb.speed);
        cb.mesh.rotation.z = Math.sin(elapsed * 1.5 + cb.phase) * 0.04;
      }

      // 7. Drifting Midnight Clouds & Luminous Motes
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.05 * c.speed + c.baseX) * 3.0;
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.15 + mPhase[i]) * 0.42);
      }
      attr.needsUpdate = true;

      // 8. Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = NEON_CITY_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.35, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.82 : 0.48;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 2.0 + Math.sin(elapsed * 2.8) * 0.22,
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
