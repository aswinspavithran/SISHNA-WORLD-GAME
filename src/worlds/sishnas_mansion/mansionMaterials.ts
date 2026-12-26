import * as THREE from 'three';
import {
  createLagoonPoolShader,
  createRealisticOceanShader,
  createSoftGlowSpriteTexture,
  createWaterfallShader,
} from '../../scenes/exploreShaders';
import type { MansionLightingMood, MansionPlayableTextures } from './mansionTypes';

export interface MansionMaterials {
  ivoryStucco: THREE.MeshStandardMaterial;
  creamStone: THREE.MeshStandardMaterial;
  warmMarble: THREE.MeshStandardMaterial;
  travertineDeck: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  teakWood: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  stoneWall: THREE.MeshStandardMaterial;
  cliffRock: THREE.MeshStandardMaterial;
  asphaltDrive: THREE.MeshStandardMaterial;
  flagstonePath: THREE.MeshStandardMaterial;
  cushionCream: THREE.MeshStandardMaterial;
  cushionRose: THREE.MeshStandardMaterial;
  cushionNavy: THREE.MeshStandardMaterial;
  umbrellaFabric: THREE.MeshStandardMaterial;
  warmWindowGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  tintedGlass: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageLush: THREE.MeshStandardMaterial;
  hedgeGreen: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerPurple: THREE.MeshStandardMaterial;
  flowerWhite: THREE.MeshStandardMaterial;
  flowerMagenta: THREE.MeshStandardMaterial;
  oceanShader: THREE.ShaderMaterial;
  poolShader: THREE.ShaderMaterial;
  waterfallShader: THREE.ShaderMaterial;
  streamShader: THREE.ShaderMaterial;
  fireShader: THREE.ShaderMaterial;
  skyShader: THREE.ShaderMaterial;
  glowSpriteTex: THREE.Texture;
  mansionSignTex: THREE.CanvasTexture;
  applyLightingMood(mood: MansionLightingMood): void;
  updateShaders(elapsed: number): void;
  dispose(): void;
}

function tileTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

function createMansionCrestTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#36271d');
  grad.addColorStop(1, '#1c1410');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#f2cc78';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 164);
  ctx.strokeStyle = 'rgba(242, 204, 120, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 144);

  ctx.fillStyle = '#ffebb4';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText("SISHNA'S", 256, 74);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('MANSION', 256, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 6.5 + p.y * 5.0 + p.x * 4.0) * 0.08 * uv.y;
        p.x += sway;
        p.z += cos(uTime * 5.2 + p.y * 4.0) * 0.06 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float flicker = 0.82 + 0.18 * sin(uTime * 11.0 + y * 9.0);
        float shape = (1.0 - smoothstep(0.0, 0.95 - y * 0.65, abs(x))) * (1.0 - smoothstep(0.55, 1.0, y));
        float core = smoothstep(0.15, 0.85, shape) * flicker;
        vec3 col = mix(vec3(1.0, 0.28, 0.02), vec3(1.0, 0.82, 0.24), clamp(1.0 - y * 0.9, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.98, 0.82), smoothstep(0.65, 1.0, core) * (1.0 - y));
        gl_FragColor = vec4(col, core * 0.92);
      }
    `,
  });
}

function createSkyDomeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x0b1a40) },
      uMidSky: { value: new THREE.Color(0x213d76) },
      uHorizon: { value: new THREE.Color(0x6c5d86) },
      uSunset: { value: new THREE.Color(0xffaa6c) },
      uStarStrength: { value: 0.9 },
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
      uniform vec3 uSunset;
      uniform float uStarStrength;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.30, h));
        col = mix(col, uZenith, smoothstep(0.25, 0.85, h));

        vec3 sunDir = normalize(vec3(0.66, 0.16, -0.73));
        float sunGlow = pow(max(dot(d, sunDir), 0.0), 4.0);
        col += uSunset * sunGlow * 0.62 * (1.0 - smoothstep(0.0, 0.58, h));

        if (uStarStrength > 0.05 && h > 0.14) {
          vec2 uv = floor(vec2(atan(d.z, d.x) * 85.0, h * 115.0));
          float s = hash(uv);
          if (s > 0.992) {
            float tw = smoothstep(0.14, 0.42, h) * (0.55 + 0.45 * fract(s * 93.1));
            col += vec3(1.0, 0.96, 0.88) * tw * uStarStrength;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createLimestoneStuccoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe5d3';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm plaster tonal variation
  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % 512);
    const y = ((i * 137) % 512);
    const r = 14 + (i % 26);
    const shade = i % 2 === 0 ? 'rgba(214, 198, 174, 0.16)' : 'rgba(255, 250, 240, 0.16)';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle architectural ashlar stone coursing lines
  ctx.strokeStyle = 'rgba(155, 140, 118, 0.24)';
  ctx.lineWidth = 2;
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = (r % 2) * 64;
    for (let x = offset; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAshlarWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b4a58d';
  ctx.fillRect(0, 0, 512, 256);

  const rows = 6;
  const rowH = 256 / rows;
  const tones = ['#c8ba9f', '#bfb096', '#b6a78c', '#cec1a8', '#aba088'];
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 42;
    for (let x = -42; x < 512; x += 84) {
      const idx = Math.abs((r * 7 + Math.floor(x / 84) * 3)) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x + offset + 2, y + 2, 80, rowH - 4);
    }
  }
  ctx.strokeStyle = 'rgba(84, 74, 60, 0.45)';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(512, r * rowH);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createMansionMaterials(textures: MansionPlayableTextures): MansionMaterials {
  const glowSpriteTex = createSoftGlowSpriteTexture();
  const mansionSignTex = createMansionCrestTexture();
  const limestoneTex = createLimestoneStuccoTexture();
  const ashlarWallTex = createAshlarWallTexture();

  const clonedTextures: THREE.Texture[] = [glowSpriteTex, mansionSignTex, limestoneTex, ashlarWallTex];
  const regTex = (t: THREE.Texture, rx: number, ry: number) => {
    const c = tileTex(t, rx, ry);
    clonedTextures.push(c);
    return c;
  };

  const ivoryStucco = new THREE.MeshStandardMaterial({
    map: regTex(limestoneTex, 2, 2),
    color: 0xf7efe0,
    roughness: 0.56,
    metalness: 0.03,
  });
  const creamStone = new THREE.MeshStandardMaterial({
    map: regTex(limestoneTex, 1.5, 1.5),
    color: 0xe4d5bc,
    roughness: 0.64,
    metalness: 0.04,
  });
  const warmMarble = new THREE.MeshStandardMaterial({
    map: regTex(limestoneTex, 1, 1),
    color: 0xf7f1e6,
    roughness: 0.22,
    metalness: 0.08,
  });
  const travertineDeck = new THREE.MeshStandardMaterial({
    map: regTex(textures.sandTex, 6, 6),
    color: 0xe6d6bc,
    roughness: 0.52,
    metalness: 0.05,
  });
  const slateRoof = new THREE.MeshStandardMaterial({
    map: regTex(textures.modernTex, 4, 3),
    color: 0x3b5278,
    roughness: 0.42,
    metalness: 0.22,
  });
  const goldTrim = new THREE.MeshStandardMaterial({
    color: 0xdcb45c,
    roughness: 0.28,
    metalness: 0.82,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x1a1f28,
    roughness: 0.36,
    metalness: 0.78,
  });
  const teakWood = new THREE.MeshStandardMaterial({
    map: regTex(textures.woodTex, 3, 3),
    color: 0x9b643b,
    roughness: 0.62,
    metalness: 0.04,
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    map: regTex(textures.woodTex, 2, 2),
    color: 0x5c361c,
    roughness: 0.70,
    metalness: 0.04,
  });
  const stoneWall = new THREE.MeshStandardMaterial({
    map: regTex(ashlarWallTex, 3, 1.2),
    color: 0xd6c7ae,
    roughness: 0.78,
    metalness: 0.02,
  });
  const cliffRock = new THREE.MeshStandardMaterial({
    map: regTex(textures.volcanicCliffTex, 3, 3),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const asphaltDrive = new THREE.MeshStandardMaterial({
    map: regTex(textures.cliffTex, 8, 8),
    color: 0x6e6a68,
    roughness: 0.72,
    metalness: 0.06,
  });
  const flagstonePath = new THREE.MeshStandardMaterial({
    map: regTex(textures.sandTex, 5, 5),
    color: 0xd4c3a7,
    roughness: 0.68,
    metalness: 0.04,
  });
  const cushionCream = new THREE.MeshStandardMaterial({
    color: 0xf5ecd9,
    roughness: 0.82,
    metalness: 0.0,
  });
  const cushionRose = new THREE.MeshStandardMaterial({
    color: 0xe88cb2,
    roughness: 0.78,
    metalness: 0.0,
  });
  const cushionNavy = new THREE.MeshStandardMaterial({
    color: 0x2a4572,
    roughness: 0.78,
    metalness: 0.0,
  });
  const umbrellaFabric = new THREE.MeshStandardMaterial({
    color: 0xf8f3e8,
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const warmWindowGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffb94c,
    emissiveIntensity: 1.85,
    roughness: 0.16,
  });
  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffc052,
    emissiveIntensity: 2.2,
    roughness: 0.18,
  });
  const tintedGlass = new THREE.MeshStandardMaterial({
    color: 0x90d6f0,
    roughness: 0.12,
    metalness: 0.32,
    transparent: true,
    opacity: 0.52,
  });
  const foliageDeep = new THREE.MeshStandardMaterial({
    color: 0x1e4d28,
    roughness: 0.84,
    metalness: 0.02,
  });
  const foliageLush = new THREE.MeshStandardMaterial({
    color: 0x316b35,
    roughness: 0.80,
    metalness: 0.02,
  });
  const hedgeGreen = new THREE.MeshStandardMaterial({
    color: 0x26592c,
    roughness: 0.86,
    metalness: 0.02,
  });
  const flowerPink = new THREE.MeshStandardMaterial({
    color: 0xe6729c,
    emissive: 0x3a1020,
    emissiveIntensity: 0.08,
    roughness: 0.74,
  });
  const flowerPurple = new THREE.MeshStandardMaterial({
    color: 0x9868c8,
    emissive: 0x24103c,
    emissiveIntensity: 0.08,
    roughness: 0.74,
  });
  const flowerWhite = new THREE.MeshStandardMaterial({
    color: 0xfdf6f2,
    emissive: 0x36302a,
    emissiveIntensity: 0.06,
    roughness: 0.70,
  });
  const flowerMagenta = new THREE.MeshStandardMaterial({
    color: 0xcf4276,
    emissive: 0x380c1e,
    emissiveIntensity: 0.10,
    roughness: 0.74,
  });

  // 3D Animated Ocean Shader with shoreline foam around the estate promontories
  const oceanShader = createRealisticOceanShader([
    { x: 0, z: 0, r: 70 },
    { x: -44, z: 6, r: 26 },
    { x: 40, z: -42, r: 28 },
    { x: 38, z: 18, r: 26 },
    { x: -2, z: 50, r: 22 },
  ]);
  oceanShader.uniforms.uDeepColor.value.setHex(0x052448);
  oceanShader.uniforms.uMidColor.value.setHex(0x0d6598);
  oceanShader.uniforms.uLagoonColor.value.setHex(0x28e2ea);
  oceanShader.uniforms.uHorizonColor.value.setHex(0x22325a);

  const poolShader = createLagoonPoolShader();
  const waterfallShader = createWaterfallShader();
  const streamShader = createLagoonPoolShader();
  const fireShader = createFireShader();
  const skyShader = createSkyDomeShader();

  const allMaterials: THREE.Material[] = [
    ivoryStucco, creamStone, warmMarble, travertineDeck, slateRoof, goldTrim,
    darkIron, teakWood, darkTimber, stoneWall, cliffRock, asphaltDrive,
    flagstonePath, cushionCream, cushionRose, cushionNavy, umbrellaFabric,
    warmWindowGlow, lanternGlow, tintedGlass, foliageDeep, foliageLush,
    hedgeGreen, flowerPink, flowerPurple, flowerWhite, flowerMagenta,
    oceanShader, poolShader, waterfallShader, streamShader, fireShader, skyShader,
  ];

  const applyLightingMood = (mood: MansionLightingMood) => {
    if (mood === 'daylight') {
      skyShader.uniforms.uZenith.value.setHex(0x2a76c8);
      skyShader.uniforms.uMidSky.value.setHex(0x68b4ec);
      skyShader.uniforms.uHorizon.value.setHex(0xc8e8fa);
      skyShader.uniforms.uSunset.value.setHex(0xfff4d0);
      skyShader.uniforms.uStarStrength.value = 0.0;
      oceanShader.uniforms.uDeepColor.value.setHex(0x084c82);
      oceanShader.uniforms.uMidColor.value.setHex(0x148cc4);
      oceanShader.uniforms.uLagoonColor.value.setHex(0x3af0f2);
      oceanShader.uniforms.uHorizonColor.value.setHex(0xa8daf2);
      warmWindowGlow.emissiveIntensity = 0.65;
      lanternGlow.emissiveIntensity = 0.85;
    } else if (mood === 'sunset') {
      skyShader.uniforms.uZenith.value.setHex(0x262862);
      skyShader.uniforms.uMidSky.value.setHex(0x7c4878);
      skyShader.uniforms.uHorizon.value.setHex(0xf29668);
      skyShader.uniforms.uSunset.value.setHex(0xffc068);
      skyShader.uniforms.uStarStrength.value = 0.35;
      oceanShader.uniforms.uDeepColor.value.setHex(0x102854);
      oceanShader.uniforms.uMidColor.value.setHex(0x1e6094);
      oceanShader.uniforms.uLagoonColor.value.setHex(0x32d2dc);
      oceanShader.uniforms.uHorizonColor.value.setHex(0xd4846a);
      warmWindowGlow.emissiveIntensity = 1.65;
      lanternGlow.emissiveIntensity = 2.0;
    } else {
      // Iconic twilight matching Master Map
      skyShader.uniforms.uZenith.value.setHex(0x0b1a40);
      skyShader.uniforms.uMidSky.value.setHex(0x213d76);
      skyShader.uniforms.uHorizon.value.setHex(0x6c5d86);
      skyShader.uniforms.uSunset.value.setHex(0xffaa6c);
      skyShader.uniforms.uStarStrength.value = 0.9;
      oceanShader.uniforms.uDeepColor.value.setHex(0x052448);
      oceanShader.uniforms.uMidColor.value.setHex(0x0d6598);
      oceanShader.uniforms.uLagoonColor.value.setHex(0x28e2ea);
      oceanShader.uniforms.uHorizonColor.value.setHex(0x22325a);
      warmWindowGlow.emissiveIntensity = 1.95;
      lanternGlow.emissiveIntensity = 2.25;
    }
  };

  return {
    ivoryStucco,
    creamStone,
    warmMarble,
    travertineDeck,
    slateRoof,
    goldTrim,
    darkIron,
    teakWood,
    darkTimber,
    stoneWall,
    cliffRock,
    asphaltDrive,
    flagstonePath,
    cushionCream,
    cushionRose,
    cushionNavy,
    umbrellaFabric,
    warmWindowGlow,
    lanternGlow,
    tintedGlass,
    foliageDeep,
    foliageLush,
    hedgeGreen,
    flowerPink,
    flowerPurple,
    flowerWhite,
    flowerMagenta,
    oceanShader,
    poolShader,
    waterfallShader,
    streamShader,
    fireShader,
    skyShader,
    glowSpriteTex,
    mansionSignTex,
    applyLightingMood,
    updateShaders(elapsed: number) {
      if (oceanShader.uniforms.uTime) oceanShader.uniforms.uTime.value = elapsed;
      if (poolShader.uniforms.uTime) poolShader.uniforms.uTime.value = elapsed;
      if (waterfallShader.uniforms.uTime) waterfallShader.uniforms.uTime.value = elapsed;
      if (streamShader.uniforms.uTime) streamShader.uniforms.uTime.value = elapsed;
      fireShader.uniforms.uTime.value = elapsed;
    },
    dispose() {
      for (const m of allMaterials) m.dispose();
      for (const t of clonedTextures) t.dispose();
    },
  };
}
