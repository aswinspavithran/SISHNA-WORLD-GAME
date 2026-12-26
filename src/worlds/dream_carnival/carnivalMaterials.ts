import * as THREE from 'three';
import { createStripedTentTexture } from '../../scenes/exploreShaders';
import type {
  CarnivalBoxCollider,
  CarnivalCircleCollider,
  CarnivalInteractable,
  CarnivalTextures,
} from './carnivalTypes';

export interface CarnivalMaterialPalette {
  cobbleMat: THREE.MeshStandardMaterial;
  plazaStoneMat: THREE.MeshStandardMaterial;
  compassPlazaMat: THREE.MeshStandardMaterial;
  seawallMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  creamWallMat: THREE.MeshStandardMaterial;
  royalWallMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  whiteSteelMat: THREE.MeshStandardMaterial;
  redMetalMat: THREE.MeshStandardMaterial;
  blueRoofMat: THREE.MeshStandardMaterial;
  purpleRoofMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  warmLampMat: THREE.MeshStandardMaterial;
  neonPinkMat: THREE.MeshStandardMaterial;
  neonCyanMat: THREE.MeshStandardMaterial;
  neonPurpleMat: THREE.MeshStandardMaterial;
  neonGoldMat: THREE.MeshStandardMaterial;
  neonCoralMat: THREE.MeshStandardMaterial;
  redStripeMat: THREE.MeshStandardMaterial;
  purpleStripeMat: THREE.MeshStandardMaterial;
  tealStripeMat: THREE.MeshStandardMaterial;
  roseStripeMat: THREE.MeshStandardMaterial;
  hedgeMat: THREE.MeshStandardMaterial;
  palmTrunkMat: THREE.MeshStandardMaterial;
  palmFrondMat: THREE.MeshStandardMaterial;
  flowerPinkMat: THREE.MeshStandardMaterial;
  flowerGoldMat: THREE.MeshStandardMaterial;
  flowerPurpleMat: THREE.MeshStandardMaterial;
  bannerMat: THREE.MeshStandardMaterial;
  starLedMat: THREE.MeshStandardMaterial;
  fountainWaterMat: THREE.MeshStandardMaterial;
  waterfallMat: THREE.ShaderMaterial;
  skyMat: THREE.ShaderMaterial;
  oceanMat: THREE.ShaderMaterial;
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

function createCobbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#38324a';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 86 + ((r * 37 + col * 53) % 34);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade + 22})`;
      ctx.beginPath();
      ctx.roundRect(col * cw + offset + 3, r * rh + 3, cw - 6, rh - 6, 5);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  return tex;
}

function createPlazaTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a3f5c';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 4;
  const step = 256 / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let col = 0; col < tiles; col++) {
      const warm = (r + col) % 2 === 0;
      ctx.fillStyle = warm ? '#7c6b8e' : '#68587a';
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * step + 6, r * step + 6, step - 12, step - 12);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

/**
 * Ornate golden compass-rose stone mosaic for Ferris Wheel Plaza & Fireworks Viewpoint.
 */
function createCompassRoseTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c4d70';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  // Concentric stone rings
  const ringColors = ['#7c6b8e', '#483a62', '#8c7a9c', '#3c2e58'];
  const radii = [242, 210, 176, 130];
  for (let i = 0; i < radii.length; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, radii[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i];
    ctx.fill();
    ctx.strokeStyle = '#ffd876';
    ctx.lineWidth = i === 0 ? 7 : 4;
    ctx.stroke();
  }

  // 8-point golden star
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const outerR = i % 2 === 0 ? 202 : 148;
    const innerR = 46;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang - 0.22) * innerR, cy + Math.sin(ang - 0.22) * innerR);
    ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
    ctx.lineTo(cx + Math.cos(ang + 0.22) * innerR, cy + Math.sin(ang + 0.22) * innerR);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#f6c85e' : '#c98838';
    ctx.fill();
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#fff0b2';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Purple-and-gold royal star banner texture for festival posts and arches.
 */
function createRoyalBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5a1e96');
  grad.addColorStop(0.55, '#8c2890');
  grad.addColorStop(1, '#32105e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#ffd86b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 240);

  // Draw golden 5-point star in center
  ctx.fillStyle = '#ffe588';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 34 : 14;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = 64 + Math.cos(a) * r;
    const y = 112 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Glowing violet/cyan Star LED screen texture for Festival Stage side displays.
 */
function createStarLedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#1e1058');
  grad.addColorStop(0.5, '#6824b8');
  grad.addColorStop(1, '#261468');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  // Starburst rays
  ctx.strokeStyle = 'rgba(130, 224, 255, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 192);
    ctx.lineTo(128 + Math.cos(a) * 180, 192 + Math.sin(a) * 180);
    ctx.stroke();
  }

  // Glowing star emblem
  ctx.shadowColor = '#7cf0ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#62e8ff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 74 : 32;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = 128 + Math.cos(a) * r;
    const y = 192 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Illuminated marquee sign texture with glowing bulb border.
 */
export function createCarnivalSignTexture(
  title: string,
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
  grad.addColorStop(1, '#181034');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#fff5cc';
  for (let x = 24; x <= 488; x += 28) {
    ctx.beginPath();
    ctx.arc(x, 14, 3.8, 0, Math.PI * 2);
    ctx.arc(x, 146, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = textHex;
  ctx.font = subText ? 'bold 52px sans-serif' : 'bold 60px sans-serif';
  ctx.fillText(title, 256, subText ? 62 : 82, 464);

  if (subText) {
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(subText, 256, 118, 444);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated cascading waterfall shader for the Fireworks Viewpoint & Festival Stage cliffs.
 */
export function createCarnivalWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        float flow1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 3.0)) * 0.5 + 0.5;
        float flow2 = sin((vUv.y * 16.0 + uTime * 5.2) + vUv.x * 8.0) * 0.5 + 0.5;
        float streak = smoothstep(0.25, 0.9, flow1 * 0.55 + flow2 * 0.55);
        float mistBottom = smoothstep(0.25, 0.0, vUv.y);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 baseCol = mix(vec3(0.24, 0.78, 0.96), vec3(0.88, 0.97, 1.0), streak * 0.72 + mistBottom * 0.45);
        float alpha = edgeFade * (0.62 + streak * 0.28 + mistBottom * 0.1);
        gl_FragColor = vec4(baseCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createCarnivalSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x0b0f30) },
      uMidSky: { value: new THREE.Color(0x2e1e58) },
      uHorizon: { value: new THREE.Color(0x88446c) },
      uGlow: { value: new THREE.Color(0xdf7e6e) },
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
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.78, h));

        float northGlow = max(dot(d, normalize(vec3(0.25, 0.08, -0.96))), 0.0);
        col += uGlow * pow(northGlow, 5.0) * 0.34;

        vec3 cell = floor(d * 210.0);
        float rnd = hash31(cell);
        if (rnd > 0.991 && h > 0.10) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + rnd * 120.0);
          col += vec3(1.0, 0.96, 0.9) * smoothstep(0.10, 0.38, h) * twinkle * 0.92;
        }

        vec3 moonDir = normalize(vec3(-0.55, 0.48, -0.68));
        float mDot = max(dot(d, moonDir), 0.0);
        col += vec3(0.88, 0.92, 1.0) * smoothstep(0.9985, 0.9994, mDot) * 1.1;
        col += vec3(0.55, 0.65, 0.95) * pow(mDot, 28.0) * 0.25;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createCarnivalNightOceanShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x061638) },
      uMidColor: { value: new THREE.Color(0x0e4478) },
      uShoreGlow: { value: new THREE.Color(0x22c8e8) },
      uHorizonColor: { value: new THREE.Color(0x3a2452) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.09 + uTime * 1.1) * 0.11 + cos(wp.z * 0.11 - uTime * 1.4) * 0.09;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShoreGlow;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        float wave = sin(p.x * 0.28 + uTime * 1.5) * cos(p.y * 0.24 - uTime * 1.3) * 0.5 + 0.5;
        float nearPark = 1.0 - smoothstep(80.0, 175.0, dist);
        float riverSparkle = 1.0 - smoothstep(45.0, 115.0, dist);

        vec3 col = mix(uMidColor, uDeepColor, smoothstep(95.0, 260.0, dist));
        col = mix(col, uShoreGlow, (nearPark * 0.32 + riverSparkle * 0.22) * (0.55 + 0.45 * wave));

        float refl = nearPark * (0.4 + 0.6 * wave);
        vec3 neonTint = mix(vec3(1.0, 0.76, 0.42), vec3(1.0, 0.42, 0.85), 0.5 + 0.5 * sin(p.x * 0.05 + uTime * 0.8));
        col += neonTint * refl * 0.26;

        float horizonFade = smoothstep(220.0, 440.0, dist);
        col = mix(col, uHorizonColor, horizonFade * 0.88);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createCarnivalMaterialPalette(textures: CarnivalTextures): CarnivalMaterialPalette {
  const cobbleTex = createCobbleTexture();
  const plazaTileTex = createPlazaTileTexture();
  const compassTex = createCompassRoseTexture();
  const bannerTex = createRoyalBannerTexture();
  const starLedTex = createStarLedTexture();

  return {
    cobbleMat: new THREE.MeshStandardMaterial({
      map: cobbleTex,
      color: 0xc2b8d8,
      roughness: 0.72,
      metalness: 0.08,
    }),
    plazaStoneMat: new THREE.MeshStandardMaterial({
      map: plazaTileTex,
      color: 0xe6d6c4,
      roughness: 0.62,
      metalness: 0.08,
    }),
    compassPlazaMat: new THREE.MeshStandardMaterial({
      map: compassTex,
      color: 0xf4ece4,
      roughness: 0.52,
      metalness: 0.14,
    }),
    seawallMat: new THREE.MeshStandardMaterial({
      map: tileTex(textures.palaceTex, 4, 2),
      color: 0x8a8298,
      roughness: 0.76,
    }),
    cliffMat: new THREE.MeshStandardMaterial({
      map: tileTex(textures.volcanicCliffTex, 4, 3),
      color: 0x6a647a,
      roughness: 0.88,
      flatShading: true,
    }),
    grassMat: new THREE.MeshStandardMaterial({
      map: tileTex(textures.grassTex, 18, 18),
      color: 0x2f744c,
      roughness: 0.86,
    }),
    woodMat: new THREE.MeshStandardMaterial({
      map: tileTex(textures.woodTex, 2, 2),
      color: 0xc89868,
      roughness: 0.68,
    }),
    darkWoodMat: new THREE.MeshStandardMaterial({
      map: tileTex(textures.woodTex, 2, 2),
      color: 0x684430,
      roughness: 0.72,
    }),
    creamWallMat: new THREE.MeshStandardMaterial({
      color: 0xf4e8d8,
      roughness: 0.54,
    }),
    royalWallMat: new THREE.MeshStandardMaterial({
      color: 0x3b2c64,
      roughness: 0.48,
      metalness: 0.14,
    }),
    goldMat: new THREE.MeshStandardMaterial({
      color: 0xffd268,
      emissive: 0xffa624,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.72,
    }),
    darkSteelMat: new THREE.MeshStandardMaterial({
      color: 0x2c324a,
      roughness: 0.36,
      metalness: 0.75,
    }),
    whiteSteelMat: new THREE.MeshStandardMaterial({
      color: 0xeaf0ff,
      roughness: 0.34,
      metalness: 0.52,
    }),
    redMetalMat: new THREE.MeshStandardMaterial({
      color: 0xdc2638,
      roughness: 0.32,
      metalness: 0.48,
    }),
    blueRoofMat: new THREE.MeshStandardMaterial({
      color: 0x2854b8,
      roughness: 0.42,
      metalness: 0.22,
    }),
    purpleRoofMat: new THREE.MeshStandardMaterial({
      color: 0x6630b8,
      roughness: 0.42,
      metalness: 0.22,
    }),
    glassMat: new THREE.MeshStandardMaterial({
      color: 0x9ce8ff,
      emissive: 0x3a6494,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
    }),
    warmLampMat: new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffbe52,
      emissiveIntensity: 2.1,
      roughness: 0.18,
    }),
    neonPinkMat: new THREE.MeshStandardMaterial({
      color: 0xff94e4,
      emissive: 0xff3cb8,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
    neonCyanMat: new THREE.MeshStandardMaterial({
      color: 0x98f4ff,
      emissive: 0x2ad8ff,
      emissiveIntensity: 1.95,
      roughness: 0.2,
    }),
    neonPurpleMat: new THREE.MeshStandardMaterial({
      color: 0xc89eff,
      emissive: 0x8e48ff,
      emissiveIntensity: 1.95,
      roughness: 0.2,
    }),
    neonGoldMat: new THREE.MeshStandardMaterial({
      color: 0xffe48c,
      emissive: 0xffb228,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    }),
    neonCoralMat: new THREE.MeshStandardMaterial({
      color: 0xffa68a,
      emissive: 0xff5a42,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    }),
    redStripeMat: new THREE.MeshStandardMaterial({
      map: createStripedTentTexture('#d82c44', '#fff3dc'),
      roughness: 0.52,
    }),
    purpleStripeMat: new THREE.MeshStandardMaterial({
      map: createStripedTentTexture('#7834c8', '#ffe48a'),
      roughness: 0.52,
    }),
    tealStripeMat: new THREE.MeshStandardMaterial({
      map: createStripedTentTexture('#18a4c4', '#fff2d8'),
      roughness: 0.52,
    }),
    roseStripeMat: new THREE.MeshStandardMaterial({
      map: createStripedTentTexture('#e64892', '#fff0d8'),
      roughness: 0.52,
    }),
    hedgeMat: new THREE.MeshStandardMaterial({
      color: 0x1e603c,
      roughness: 0.88,
    }),
    palmTrunkMat: new THREE.MeshStandardMaterial({
      color: 0x7a5438,
      roughness: 0.86,
    }),
    palmFrondMat: new THREE.MeshStandardMaterial({
      color: 0x267e48,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
    flowerPinkMat: new THREE.MeshStandardMaterial({
      color: 0xff62b8,
      emissive: 0xc82278,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    }),
    flowerGoldMat: new THREE.MeshStandardMaterial({
      color: 0xffd65c,
      emissive: 0xd88818,
      emissiveIntensity: 0.32,
      roughness: 0.65,
    }),
    flowerPurpleMat: new THREE.MeshStandardMaterial({
      color: 0xb474ff,
      emissive: 0x6e2ec8,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    }),
    bannerMat: new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissiveMap: bannerTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.48,
      side: THREE.DoubleSide,
      roughness: 0.5,
    }),
    starLedMat: new THREE.MeshStandardMaterial({
      map: starLedTex,
      emissiveMap: starLedTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    }),
    fountainWaterMat: new THREE.MeshStandardMaterial({
      color: 0x48e6ff,
      emissive: 0x1aa4d8,
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.86,
    }),
    waterfallMat: createCarnivalWaterfallShader(),
    skyMat: createCarnivalSkyShader(),
    oceanMat: createCarnivalNightOceanShader(),
  };
}

export function tagCarnivalInteractable(obj: THREE.Object3D, interactId: string): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.carnivalInteractId = interactId;
    }
  });
}

// Shared low-poly geometries for palms, bushes & banners (high visual lushness, minimal memory)
const PALM_SEG_GEO = new THREE.CylinderGeometry(0.16, 0.22, 1.35, 6);
const PALM_FROND_GEO = new THREE.ConeGeometry(0.62, 2.85, 4);
PALM_FROND_GEO.scale(1, 1, 0.18);
const BUSH_GEO = new THREE.DodecahedronGeometry(0.75, 0);
const BLOSSOM_GEO = new THREE.SphereGeometry(0.22, 6, 5);
const BANNER_PLANE_GEO = new THREE.PlaneGeometry(0.68, 1.55);

/**
 * Adds a lush curved tropical palm tree with splayed fronds & warm carnival fairy uplight.
 */
export function addCarnivalPalmTree(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  leanAngle = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = leanAngle;
  g.scale.setScalar(scale);

  // 4-segment gently curving palm trunk
  let curY = 0;
  let curZ = 0;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(PALM_SEG_GEO, mats.palmTrunkMat);
    const tilt = i * 0.085;
    seg.position.set(0, curY + 0.65, curZ);
    seg.rotation.x = tilt;
    seg.scale.set(1 - i * 0.12, 1, 1 - i * 0.12);
    seg.castShadow = i < 2;
    g.add(seg);
    curY += 1.24 * Math.cos(tilt);
    curZ += 1.24 * Math.sin(tilt);
  }

  // Crown of 7 arched palm fronds
  const crown = new THREE.Group();
  crown.position.set(0, curY + 0.1, curZ);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = a;
    const frond = new THREE.Mesh(PALM_FROND_GEO, mats.palmFrondMat);
    frond.position.set(0, 0.25, 1.25);
    frond.rotation.x = 1.28 + (i % 2) * 0.18;
    frondPivot.add(frond);
    crown.add(frondPivot);
  }
  // Subtle warm fairy glow under the fronds
  const glow = new THREE.Mesh(BLOSSOM_GEO, mats.warmLampMat);
  glow.position.y = -0.18;
  crown.add(glow);
  g.add(crown);

  parent.add(g);
  return g;
}

/**
 * Adds a lush flowering carnival shrub cluster (pink, gold, or purple blossoms).
 */
export function addFloweringBush(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  flowerVariant = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const b1 = new THREE.Mesh(BUSH_GEO, mats.hedgeMat);
  b1.position.set(0, 0.52, 0);
  b1.scale.set(1.2, 0.85, 1.1);
  g.add(b1);

  const b2 = new THREE.Mesh(BUSH_GEO, mats.hedgeMat);
  b2.position.set(0.55, 0.42, 0.25);
  b2.scale.set(0.85, 0.72, 0.85);
  g.add(b2);

  const fMat =
    flowerVariant % 3 === 0
      ? mats.flowerPinkMat
      : flowerVariant % 3 === 1
        ? mats.flowerGoldMat
        : mats.flowerPurpleMat;

  const offsets: [number, number, number][] = [
    [-0.35, 0.85, 0.3],
    [0.25, 0.92, -0.2],
    [0.62, 0.68, 0.35],
    [-0.1, 0.78, -0.45],
  ];
  for (const [ox, oy, oz] of offsets) {
    const fl = new THREE.Mesh(BLOSSOM_GEO, fMat);
    fl.position.set(ox, oy, oz);
    g.add(fl);
  }

  parent.add(g);
  return g;
}

/**
 * Adds a tall royal purple-and-gold carnival banner post with a glowing finial.
 */
export function addRoyalBannerPost(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.4, 6), mats.darkSteelMat);
  pole.position.y = 2.2;
  g.add(pole);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.88, 6), mats.goldMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0.42, 3.85, 0);
  g.add(bar);

  const banner = new THREE.Mesh(BANNER_PLANE_GEO, mats.bannerMat);
  banner.position.set(0.45, 3.04, 0);
  g.add(banner);

  const orb = new THREE.Mesh(BLOSSOM_GEO, mats.warmLampMat);
  orb.position.y = 4.52;
  g.add(orb);

  parent.add(g);
  return g;
}

/**
 * Adds a grounded ornate park bench that Sishna can tap and sit on cleanly.
 */
export function addCarnivalBench(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  y: number,
  z: number,
  rotY: number,
  id: string,
  label: string,
  interactables: CarnivalInteractable[],
  boxColliders: CarnivalBoxCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.54), mats.woodMat);
  seat.position.set(0, 0.42, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.44, 0.07), mats.woodMat);
  back.position.set(0, 0.72, -0.24);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);

  for (const sx of [-0.76, 0.76]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.48), mats.darkSteelMat);
    leg.position.set(sx, 0.21, 0);
    g.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.48), mats.goldMat);
    arm.position.set(sx, 0.62, 0);
    g.add(arm);
  }

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.95, 0.72),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(0, 0.48, 0);
  g.add(hit);

  tagCarnivalInteractable(g, id);
  parent.add(g);

  const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const exitPos = new THREE.Vector3(x, y, z).addScaledVector(fwd, 1.05);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit',
    position: exitPos.clone(),
    radius: 2.1,
    seatPosition: new THREE.Vector3(x, y + 0.04, z).addScaledVector(fwd, 0.06),
    seatRotationY: rotY,
    exitPosition: exitPos,
  });

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const hx = 0.88 * cos + 0.30 * sin;
  const hz = 0.88 * sin + 0.30 * cos;
  boxColliders.push({
    id: `col_${id}`,
    minX: x - hx,
    maxX: x + hx,
    minZ: z - hz,
    maxZ: z + hz,
  });

  return g;
}

/**
 * Adds an ornate carnival street lamp post with warm glowing lantern globe.
 */
export function addCarnivalLampPost(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  y: number,
  z: number,
  circleColliders?: CarnivalCircleCollider[],
  accentMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 8), mats.darkSteelMat);
  base.position.y = 0.21;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8), mats.darkSteelMat);
  pole.position.y = 2.0;
  pole.castShadow = true;
  g.add(pole);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), mats.goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 3.65;
  g.add(collar);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), accentMat ?? mats.warmLampMat);
  globe.position.y = 3.92;
  g.add(globe);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 8), mats.goldMat);
  cap.position.y = 4.22;
  g.add(cap);

  parent.add(g);
  if (circleColliders) {
    circleColliders.push({ id: `lamp_${Math.round(x)}_${Math.round(z)}`, x, z, radius: 0.34 });
  }
  return g;
}

/**
 * Adds festive glowing overhead string lights between two world points.
 */
export function addFestiveStringLights(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  bulbs = 9
): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const sag = Math.sin(t * Math.PI) * 0.65;
    pts.push(
      new THREE.Vector3(
        THREE.MathUtils.lerp(ax, bx, t),
        THREE.MathUtils.lerp(ay, by, t) - sag,
        THREE.MathUtils.lerp(az, bz, t)
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.025, 4, false), mats.darkSteelMat);
  parent.add(wire);

  const bulbMats = [mats.warmLampMat, mats.neonPinkMat, mats.neonCyanMat, mats.neonGoldMat];
  const bulbGeo = new THREE.SphereGeometry(0.09, 6, 6);
  for (let i = 1; i < bulbs; i++) {
    const t = i / bulbs;
    const pt = curve.getPoint(t);
    const bulb = new THREE.Mesh(bulbGeo, bulbMats[i % bulbMats.length]);
    bulb.position.set(pt.x, pt.y - 0.1, pt.z);
    parent.add(bulb);
  }
}
