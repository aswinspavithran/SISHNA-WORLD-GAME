import * as THREE from 'three';
import type { IceLandPlayableTextures } from './iceTypes';

/**
 * Complete Realistic Ice Material System for ICE LAND:
 * 10 distinct physical & shader-driven ice materials so every structure, glacier,
 * frozen lake, waterfall, castle, palace, and ice sculpture has physically believable
 * internal crystalline structure, fractures, trapped air bubbles, Fresnel sheen,
 * and thickness-dependent transparency.
 */
export interface IceLandMaterials {
  // === 10 DISTINCT REALISTIC ICE MATERIALS ===
  clearTransparentIce: THREE.MeshPhysicalMaterial;
  thickGlacierIce: THREE.MeshPhysicalMaterial;
  frostedWhiteIce: THREE.MeshStandardMaterial;
  crystallinePalaceIce: THREE.MeshPhysicalMaterial;
  polishedSculptureIce: THREE.MeshPhysicalMaterial;
  roughFrozenRock: THREE.MeshStandardMaterial;
  layeredWaterfallIce: THREE.ShaderMaterial;
  frozenLakeIce: THREE.ShaderMaterial;
  translucentArchitecturalIce: THREE.MeshPhysicalMaterial;
  icicleIce: THREE.MeshPhysicalMaterial;

  // === ARCHITECTURE, TIMBER, SNOW & ACCENT MATERIALS ===
  snowSurface: THREE.MeshStandardMaterial;
  snowRoof: THREE.MeshStandardMaterial;
  alpineWood: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  cobbleStone: THREE.MeshStandardMaterial;
  bridgeStone: THREE.MeshStandardMaterial;
  warmWindowGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  brazierFireGlow: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  snowflakeBanner: THREE.MeshStandardMaterial;
  boatSail: THREE.MeshStandardMaterial;

  // === ENVIRONMENT SHADERS & TEXTURES ===
  harborWaterShader: THREE.ShaderMaterial;
  alpineStreamShader: THREE.ShaderMaterial;
  skyShader: THREE.ShaderMaterial;
  auroraShaders: THREE.ShaderMaterial[];
  arrivalSignTex: THREE.CanvasTexture;
  snowflakeMedallionTex: THREE.CanvasTexture;
  mistTex: THREE.CanvasTexture;
  snowFlakeTex: THREE.CanvasTexture;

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

/**
 * Generates a high-detail procedural internal ice structure texture (cracks, trapped air bubbles,
 * crystalline stress veins, and layered depth) for PBR ice maps.
 */
function createIceCrystalStructureTexture(
  palette: 'clear' | 'glacier' | 'palace' | 'sculpture' | 'architectural' | 'frosted'
): { colorMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base tones per ice type
  const bases: Record<typeof palette, [string, string, string, number]> = {
    clear: ['#d4f6ff', '#a8e8ff', '#ffffff', 22],
    glacier: ['#1d74c8', '#38a6ec', '#aef0ff', 48],
    palace: ['#5aa8ff', '#8c7eff', '#dff6ff', 32],
    sculpture: ['#b6f2ff', '#7cd8ff', '#ffffff', 16],
    architectural: ['#6cc4f8', '#4298e4', '#e4f8ff', 42],
    frosted: ['#d8eeff', '#bcdbf5', '#ffffff', 120],
  };
  const [c1, c2, crackCol, baseRough] = bases[palette];

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle crystalline facet clouds (layered frozen strata)
  for (let i = 0; i < 36; i++) {
    const x = ((i * 73 + 19) % size);
    const y = ((i * 59 + 41) % size);
    const r = 18 + (i % 5) * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, palette === 'palace' ? 'rgba(182, 148, 255, 0.24)' : 'rgba(235, 252, 255, 0.22)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const rg = rCtx.createRadialGradient(x, y, 2, x, y, r);
    const rv = Math.min(240, baseRough + 38);
    rg.addColorStop(0, `rgba(${rv},${rv},${rv},0.45)`);
    rg.addColorStop(1, `rgba(${baseRough},${baseRough},${baseRough},0)`);
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Internal fracture & stress veins
  const crackCount = palette === 'sculpture' ? 14 : palette === 'frosted' ? 10 : 24;
  for (let i = 0; i < crackCount; i++) {
    let cx = ((i * 97 + 13) % size);
    let cy = ((i * 61 + 29) % size);
    const segs = 3 + (i % 4);
    ctx.strokeStyle = crackCol;
    ctx.globalAlpha = palette === 'sculpture' ? 0.34 : 0.48;
    ctx.lineWidth = palette === 'glacier' ? 1.8 : 1.1;
    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = 1.4;

    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < segs; s++) {
      const ang = (i * 1.37 + s * 0.92) % (Math.PI * 2);
      const len = 18 + ((i + s * 7) % 28);
      cx += Math.cos(ang) * len;
      cy += Math.sin(ang) * len;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }
  ctx.globalAlpha = 1.0;

  // Trapped micro air bubbles inside the ice
  const bubbleCount = palette === 'frosted' ? 75 : 44;
  for (let i = 0; i < bubbleCount; i++) {
    const bx = (i * 43 + 11) % size;
    const by = (i * 89 + 23) % size;
    const br = 1.0 + (i % 4) * 0.75;
    ctx.fillStyle = 'rgba(245, 254, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = '#a8a8a8';
    bCtx.beginPath();
    bCtx.arc(bx, by, br, 0, Math.PI * 2);
    bCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { colorMap, roughnessMap, bumpMap };
}

function createSnowflakeBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#123166');
  grad.addColorStop(0.6, '#1b4a8f');
  grad.addColorStop(1, '#0e254e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Gold embroidered border
  ctx.strokeStyle = '#f2c972';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 240);

  // Crisp 6-pointed snowflake emblem
  ctx.save();
  ctx.translate(64, 118);
  ctx.strokeStyle = '#e8f9ff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -38);
    ctx.moveTo(0, -22);
    ctx.lineTo(-10, -30);
    ctx.moveTo(0, -22);
    ctx.lineTo(10, -30);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArrivalArchSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#2a1d14');
  grad.addColorStop(0.5, '#463020');
  grad.addColorStop(1, '#261a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#f6cf78';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.strokeStyle = 'rgba(180, 236, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffd070';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff3d4';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('SISHNA-WORLD', 256, 66, 460);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowflakeMedallionTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  g.addColorStop(0, 'rgba(166, 244, 255, 0.92)');
  g.addColorStop(0.55, 'rgba(66, 186, 255, 0.45)');
  g.addColorStop(1, 'rgba(28, 108, 198, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  ctx.strokeStyle = '#e8fcff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -96);
    ctx.moveTo(0, -45);
    ctx.lineTo(-18, -62);
    ctx.moveTo(0, -45);
    ctx.lineTo(18, -62);
    ctx.moveTo(0, -72);
    ctx.lineTo(-14, -84);
    ctx.moveTo(0, -72);
    ctx.lineTo(14, -84);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftRadialTexture(r: number, g: number, b: number, a0: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r},${g},${b},${a0})`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},${a0 * 0.45})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFrozenLakeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepWater: { value: new THREE.Color(0x0a2e58) },
      uMidIce: { value: new THREE.Color(0x2d94da) },
      uClearIce: { value: new THREE.Color(0x74d8ff) },
      uFrost: { value: new THREE.Color(0xdcf4ff) },
      uCrackGlow: { value: new THREE.Color(0xb8fbff) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepWater;
      uniform vec3 uMidIce;
      uniform vec3 uClearIce;
      uniform vec3 uFrost;
      uniform vec3 uCrackGlow;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;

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
            if (d < md) { md = d; mr = r; mg = g; }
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
        // Parallax offset for deep ice cracks beneath the polished surface
        vec2 parallaxP = p - vViewDir.xz * 0.42;

        float eSurface = voronoiEdge(p * 0.14);
        float eDeep = voronoiEdge(parallaxP * 0.24 + vec2(4.2, -3.1));
        float majorCrack = 1.0 - smoothstep(0.0, 0.055, eSurface);
        float deepCrack = (1.0 - smoothstep(0.0, 0.06, eDeep)) * 0.55;

        // Trapped air bubble rings beneath clear ice
        vec2 bCell = fract(parallaxP * 0.55) - 0.5;
        float bubble = 1.0 - smoothstep(0.06, 0.14, length(bCell));

        // Distance from lake center for shoreline snow-frost transition
        float distNorm = length((p - vec2(-2.0, -4.0)) / vec2(36.0, 24.0));
        float frostEdge = smoothstep(0.72, 1.04, distNorm);

        // Fresnel sky reflection on polished lake ice
        float fresnel = pow(1.0 - max(dot(vec3(0.0, 1.0, 0.0), normalize(vViewDir)), 0.0), 3.0);

        float depthWave = sin(p.x * 0.18 + 0.6) * cos(p.y * 0.21 - 0.4) * 0.5 + 0.5;
        vec3 col = mix(uDeepWater, uMidIce, clamp(0.35 + depthWave * 0.35 + (1.0 - distNorm) * 0.22, 0.0, 1.0));
        col = mix(col, uClearIce, fresnel * 0.52 + deepCrack * 0.25);
        col += vec3(0.75, 0.94, 1.0) * bubble * 0.18 * (1.0 - frostEdge);
        col = mix(col, uFrost, frostEdge * 0.72);

        float pulse = 0.84 + 0.16 * sin(uTime * 1.4 + p.x * 0.12 - p.y * 0.10);
        col += uCrackGlow * majorCrack * 0.72 * pulse;
        col += vec3(0.55, 0.88, 1.0) * deepCrack * 0.36;

        // Subtle warm golden lantern reflection near central pavilion island
        float isleGlow = 1.0 - smoothstep(5.0, 16.0, length(p - vec2(-2.0, -8.0)));
        col += vec3(1.0, 0.84, 0.52) * isleGlow * 0.14;

        gl_FragColor = vec4(col, mix(0.86, 0.96, clamp(frostEdge + majorCrack * 0.5, 0.0, 1.0)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLayeredWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSnowCrest: { value: new THREE.Color(0xe6fbff) },
      uMidIce: { value: new THREE.Color(0x46ccf8) },
      uDeepGlacier: { value: new THREE.Color(0x145cb4) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSnowCrest;
      uniform vec3 uMidIce;
      uniform vec3 uDeepGlacier;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        // Layered vertical frozen icicle ribs & frozen cascade strata
        float rib1 = sin(vUv.x * 34.0 + sin(vUv.y * 6.0) * 0.6) * 0.5 + 0.5;
        float rib2 = sin(vUv.x * 72.0 - vUv.y * 4.0) * 0.5 + 0.5;
        float strata = sin(vUv.y * 22.0 + rib1 * 2.4) * 0.5 + 0.5;
        float glint = pow(sin(vUv.y * 14.0 + uTime * 1.4 + vUv.x * 11.0) * 0.5 + 0.5, 5.0);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.2);

        vec3 col = mix(uDeepGlacier, uMidIce, clamp(0.35 + rib1 * 0.45 + strata * 0.2, 0.0, 1.0));
        col = mix(col, uSnowCrest, smoothstep(0.66, 1.0, vUv.y) * 0.65 + rib2 * 0.16 + fresnel * 0.28 + glint * 0.35);

        float edgeFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        float alpha = (0.68 + rib1 * 0.24) * edgeFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createOpenWaterShader(shallowHex: number, deepHex: number, flowSpeed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(shallowHex) },
      uDeep: { value: new THREE.Color(deepHex) },
      uSpeed: { value: flowSpeed },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSpeed;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.45 + uTime * uSpeed) * 0.035 + cos(wp.z * 0.52 - uTime * uSpeed * 0.8) * 0.03;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform float uSpeed;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.9 + uTime * uSpeed) * cos(p.y * 0.85 - uTime * uSpeed * 0.75) * 0.5 + 0.5;
        float w2 = sin(p.x * 1.9 - uTime * uSpeed * 1.3) * cos(p.y * 1.7 + uTime * uSpeed) * 0.5 + 0.5;
        vec3 col = mix(uDeep, uShallow, clamp(0.28 + w1 * 0.48, 0.0, 1.0));
        float foam = smoothstep(0.80, 0.97, w1 * w2);
        col += vec3(0.86, 0.97, 1.0) * foam * 0.52;
        gl_FragColor = vec4(col, 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createArcticSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x060d28) },
      uMidSky: { value: new THREE.Color(0x162d62) },
      uHorizon: { value: new THREE.Color(0x46649c) },
      uEastTwilight: { value: new THREE.Color(0xd092c0) },
      uAuroraBounce: { value: new THREE.Color(0x28e2b2) },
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
      uniform vec3 uEastTwilight;
      uniform vec3 uAuroraBounce;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.76, h));

        // Soft rose-lavender alpine twilight on eastern horizon behind Crystal Ice Palace
        float eastDot = max(dot(d, normalize(vec3(0.76, 0.14, -0.62))), 0.0);
        col += uEastTwilight * pow(eastDot, 4.0) * 0.34;

        // Ambient aurora glow in the northwest sky above Northern Lights Viewpoint
        float nwDot = max(dot(d, normalize(vec3(-0.56, 0.34, -0.76))), 0.0);
        col += uAuroraBounce * pow(nwDot, 3.6) * 0.30;

        // Crisp arctic stars
        vec2 starUv = floor(d.xz / max(d.y + 0.20, 0.08) * 175.0);
        float star = step(0.9958, hash(starUv)) * smoothstep(0.12, 0.54, h);
        col += vec3(0.90, 0.96, 1.0) * star * 0.85;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createAuroraCurtainShader(phaseOffset: number): THREE.ShaderMaterial {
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
      uCyan: { value: new THREE.Color(0x38e4ff) },
      uViolet: { value: new THREE.Color(0xa652ff) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uv.x * 7.2 + uTime * 0.65 + uPhase) * 3.8 + cos(uv.x * 13.0 - uTime * 0.4 + uPhase) * 1.6;
        p.y += sin(uv.x * 5.0 + uTime * 0.45 + uPhase) * 1.4;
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
        float ray1 = sin(vUv.x * 26.0 + uTime * 0.85 + uPhase) * 0.5 + 0.5;
        float ray2 = sin(vUv.x * 54.0 - uTime * 1.2 + uPhase * 1.9) * 0.5 + 0.5;
        float rays = pow(ray1 * 0.62 + ray2 * 0.38, 1.55);

        float vFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.34, 1.0, vUv.y));
        float hFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));

        vec3 col = mix(uGreen, uCyan, smoothstep(0.14, 0.54, vUv.y));
        col = mix(col, uViolet, smoothstep(0.46, 0.92, vUv.y + sin(vUv.x * 6.0 + uTime * 0.35) * 0.12));

        float alpha = vFade * hFade * (0.28 + rays * 0.56);
        gl_FragColor = vec4(col * (0.85 + rays * 0.72), alpha);
      }
    `,
  });
}

export function createIceLandMaterials(textures: IceLandPlayableTextures): IceLandMaterials {
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  // Generate distinct internal ice structure maps for our 10-material ice system
  const clearMaps = createIceCrystalStructureTexture('clear');
  const glacierMaps = createIceCrystalStructureTexture('glacier');
  const palaceMaps = createIceCrystalStructureTexture('palace');
  const sculptureMaps = createIceCrystalStructureTexture('sculpture');
  const archMaps = createIceCrystalStructureTexture('architectural');
  const frostedMaps = createIceCrystalStructureTexture('frosted');

  for (const m of [clearMaps, glacierMaps, palaceMaps, sculptureMaps, archMaps, frostedMaps]) {
    trackTex(m.colorMap);
    trackTex(m.roughnessMap);
    trackTex(m.bumpMap);
  }

  // 1. Clear Transparent Ice (thin polished panes, clear ledges, window sheets)
  const clearTransparentIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8f8ff,
      map: clearMaps.colorMap,
      roughnessMap: clearMaps.roughnessMap,
      bumpMap: clearMaps.bumpMap,
      bumpScale: 0.04,
      roughness: 0.06,
      metalness: 0.04,
      ior: 1.31,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // 2. Thick Blue Glacier Ice (Glacier Bridge massive arches, deep glacial walls)
  const thickGlacierIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x42aee8,
      map: glacierMaps.colorMap,
      roughnessMap: glacierMaps.roughnessMap,
      bumpMap: glacierMaps.bumpMap,
      bumpScale: 0.14,
      emissive: 0x0e5ca8,
      emissiveIntensity: 0.24,
      roughness: 0.18,
      metalness: 0.10,
      ior: 1.31,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.88,
    })
  );

  // 3. Frosted White Ice (snow-crusted ice transitions, frosted caps & eaves)
  const frostedWhiteIce = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ddf4,
      map: frostedMaps.colorMap,
      roughnessMap: frostedMaps.roughnessMap,
      bumpMap: frostedMaps.bumpMap,
      bumpScale: 0.08,
      roughness: 0.58,
      metalness: 0.02,
    })
  );

  // 4. Crystalline Palace Ice (radiant blue-violet faceted Crystal Ice Palace dome & spires)
  const crystallinePalaceIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7ac8f8,
      map: palaceMaps.colorMap,
      roughnessMap: palaceMaps.roughnessMap,
      bumpMap: palaceMaps.bumpMap,
      bumpScale: 0.10,
      emissive: 0x3b66f2,
      emissiveIntensity: 0.36,
      roughness: 0.10,
      metalness: 0.16,
      ior: 1.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.84,
    })
  );

  // 5. Polished Sculpture Ice (museum-grade carved translucent ice for Pegasus, Wolf, Dancer, Arches)
  const polishedSculptureIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xa4e6fa,
      map: sculptureMaps.colorMap,
      roughnessMap: sculptureMaps.roughnessMap,
      bumpMap: sculptureMaps.bumpMap,
      bumpScale: 0.05,
      emissive: 0x2ca8f0,
      emissiveIntensity: 0.28,
      roughness: 0.06,
      metalness: 0.08,
      ior: 1.31,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.78,
    })
  );

  // 6. Rough Natural Frozen Rock (alpine slate & frost-rimed cliff faces)
  const rockTex = trackTex(tileTex(textures.cliffTex, 4, 4));
  const roughFrozenRock = trackMat(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x5c7294,
      roughness: 0.86,
      metalness: 0.05,
    })
  );

  // 7. Layered Frozen Waterfall Ice (animated translucent ribbed ice cascade shader)
  const layeredWaterfallIce = trackMat(createLayeredWaterfallShader());

  // 8. Frozen Lake Surface (multi-layer Voronoi cracks, deep water parallax, bubbles, Fresnel)
  const frozenLakeIce = trackMat(createFrozenLakeShader());

  // 9. Translucent Architectural Ice (Ice Castle walls, spires, gothic arches & columns)
  const translucentArchitecturalIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x6ac8f8,
      map: archMaps.colorMap,
      roughnessMap: archMaps.roughnessMap,
      bumpMap: archMaps.bumpMap,
      bumpScale: 0.12,
      emissive: 0x1874c8,
      emissiveIntensity: 0.30,
      roughness: 0.15,
      metalness: 0.12,
      ior: 1.31,
      clearcoat: 0.78,
      clearcoatRoughness: 0.10,
      transparent: true,
      opacity: 0.90,
    })
  );

  // 10. Icicles & Hanging Frozen Formations
  const icicleIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2eefc,
      emissive: 0x3ec8ff,
      emissiveIntensity: 0.20,
      roughness: 0.08,
      metalness: 0.06,
      ior: 1.31,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    })
  );

  // === ARCHITECTURE, TIMBER, SNOW & ACCENT MATERIALS ===
  const woodTiled = trackTex(tileTex(textures.woodTex, 2, 2));
  const cobbleTiled = trackTex(tileTex(textures.sandTex, 6, 6));
  const stoneTiled = trackTex(tileTex(textures.palaceTex, 3, 3));

  const snowSurface = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbdff2,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const snowRoof = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6e6f6,
      roughness: 0.84,
      metalness: 0.0,
    })
  );

  const alpineWood = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTiled,
      color: 0xa66d3e,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const darkTimber = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTiled,
      color: 0x543620,
      roughness: 0.84,
      metalness: 0.04,
    })
  );

  const cobbleStone = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobbleTiled,
      color: 0x8ea0b8,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const bridgeStone = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTiled,
      color: 0x849ab8,
      roughness: 0.80,
      metalness: 0.06,
    })
  );

  const warmWindowGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffdf94,
      emissive: 0xffb242,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    })
  );

  const lanternGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffecba,
      emissive: 0xffbc4e,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    })
  );

  const brazierFireGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffc65c,
      emissive: 0xff8020,
      emissiveIntensity: 1.85,
      roughness: 0.25,
    })
  );

  const goldTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0c86e,
      emissive: 0x4a3410,
      emissiveIntensity: 0.2,
      roughness: 0.32,
      metalness: 0.78,
    })
  );

  const bannerTex = trackTex(createSnowflakeBannerTexture());
  const snowflakeBanner = trackMat(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
  );

  const boatSail = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ecdc,
      roughness: 0.78,
      side: THREE.DoubleSide,
    })
  );

  // Shaders & utility textures
  const harborWaterShader = trackMat(createOpenWaterShader(0x36c8e8, 0x0b3f6c, 1.3));
  const alpineStreamShader = trackMat(createOpenWaterShader(0x52e0f8, 0x1668a8, 2.6));
  const skyShader = trackMat(createArcticSkyShader());
  const auroraShaders = [
    trackMat(createAuroraCurtainShader(0.0)),
    trackMat(createAuroraCurtainShader(2.1)),
    trackMat(createAuroraCurtainShader(4.2)),
  ];

  const arrivalSignTex = trackTex(createArrivalArchSignTexture());
  const snowflakeMedallionTex = trackTex(createSnowflakeMedallionTexture());
  const mistTex = trackTex(createSoftRadialTexture(205, 240, 255, 0.55));
  const snowFlakeTex = trackTex(createSoftRadialTexture(245, 252, 255, 0.92));

  return {
    clearTransparentIce,
    thickGlacierIce,
    frostedWhiteIce,
    crystallinePalaceIce,
    polishedSculptureIce,
    roughFrozenRock,
    layeredWaterfallIce,
    frozenLakeIce,
    translucentArchitecturalIce,
    icicleIce,
    snowSurface,
    snowRoof,
    alpineWood,
    darkTimber,
    cobbleStone,
    bridgeStone,
    warmWindowGlow,
    lanternGlow,
    brazierFireGlow,
    goldTrim,
    snowflakeBanner,
    boatSail,
    harborWaterShader,
    alpineStreamShader,
    skyShader,
    auroraShaders,
    arrivalSignTex,
    snowflakeMedallionTex,
    mistTex,
    snowFlakeTex,
    dispose() {
      for (const t of disposableTextures) t.dispose();
      for (const m of disposableMaterials) m.dispose();
    },
  };
}
