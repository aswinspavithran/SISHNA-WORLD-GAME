import * as THREE from 'three';
import type { UnderwaterPlayableTextures } from './underwaterTypes';

function cfgTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

export interface UnderwaterMaterials {
  crystalGlass: THREE.MeshPhysicalMaterial;
  tunnelGlass: THREE.MeshPhysicalMaterial;
  observatoryGlass: THREE.MeshPhysicalMaterial;
  domeRib: THREE.MeshStandardMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  stationMetal: THREE.MeshStandardMaterial;
  pearlMarble: THREE.MeshStandardMaterial;
  pearlOrb: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  goldGlow: THREE.MeshStandardMaterial;
  violetGlow: THREE.MeshStandardMaterial;
  pathStone: THREE.MeshStandardMaterial;
  ruinsStone: THREE.MeshStandardMaterial;
  abyssRock: THREE.MeshStandardMaterial;
  islandRock: THREE.MeshStandardMaterial;
  islandSand: THREE.MeshStandardMaterial;
  islandGrass: THREE.MeshStandardMaterial;
  pierDeck: THREE.MeshStandardMaterial;
  waterfallMat: THREE.ShaderMaterial;
  coralPink: THREE.MeshStandardMaterial;
  coralOrange: THREE.MeshStandardMaterial;
  coralPurple: THREE.MeshStandardMaterial;
  coralBlue: THREE.MeshStandardMaterial;
  coralRed: THREE.MeshStandardMaterial;
  seaPlantMat: THREE.MeshStandardMaterial;
  royalBannerMat: THREE.MeshStandardMaterial;
  seatFabric: THREE.MeshStandardMaterial;
  welcomeSignMat: THREE.MeshStandardMaterial;
  subStationSignMat: THREE.MeshStandardMaterial;
  skyMat: THREE.ShaderMaterial;
  oceanSurfaceMat: THREE.ShaderMaterial;
  causticsMat: THREE.ShaderMaterial;
  sunbeamMats: THREE.ShaderMaterial[];
  update(elapsed: number, isAboveWater: boolean, deepBlend: number): void;
}

function createSignMaterial(topLine: string, mainLine: string, accentHex: string): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#071d38');
  grad.addColorStop(0.5, '#0e3c68');
  grad.addColorStop(1, '#061a32');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.strokeStyle = 'rgba(255, 224, 145, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#c8f8ff';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(topLine, 256, 42, 460);

  ctx.shadowColor = '#ffd87a';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fff5da';
  ctx.font = 'bold 33px serif';
  ctx.fillText(mainLine, 256, 84, 468);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color(accentHex),
    emissiveMap: tex,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.2,
  });
}

function createUnderwaterSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uAboveWater: { value: 1.0 },
      uDeepBlend: { value: 0.0 },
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
      uniform float uAboveWater;
      uniform float uDeepBlend;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        // Above-water bright coastal sky (for Location 07 Island)
        vec3 skyHorizon = vec3(0.60, 0.86, 0.98);
        vec3 skyZenith = vec3(0.14, 0.46, 0.84);
        vec3 skyBelow = vec3(0.05, 0.22, 0.42);
        vec3 aboveCol = h >= 0.0
          ? mix(skyHorizon, skyZenith, pow(max(h, 1e-4), 0.52))
          : mix(skyHorizon * 0.45, skyBelow, smoothstep(0.0, -0.45, h));
        float sunDot = max(dot(d, normalize(vec3(0.32, 0.56, -0.64))), 0.0);
        aboveCol += vec3(1.0, 0.94, 0.78) * pow(sunDot, 16.0) * 0.55;

        // Underwater ocean gradient (surface turquoise shimmer overhead -> deep blue below)
        vec3 uwSurface = vec3(0.24, 0.84, 0.96);
        vec3 uwMid = vec3(0.04, 0.34, 0.58);
        vec3 uwDeep = vec3(0.02, 0.11, 0.26);
        vec3 uwAbyss = vec3(0.01, 0.03, 0.10);

        vec3 underCol;
        if (h >= 0.0) {
          underCol = mix(uwDeep, uwMid, smoothstep(0.0, 0.36, h));
          underCol = mix(underCol, uwSurface, smoothstep(0.34, 0.88, h));
          vec2 uv = d.xz / max(h + 0.18, 0.18);
          float r1 = sin(uv.x * 4.5 + uTime * 0.85) * cos(uv.y * 4.2 - uTime * 0.7);
          float r2 = sin(uv.x * 7.8 - uv.y * 6.2 + uTime * 1.2) * 0.5;
          float rip = smoothstep(0.2, 0.95, (r1 + r2) * 0.5 + 0.5);
          underCol += vec3(0.35, 0.92, 1.0) * rip * smoothstep(0.35, 0.88, h) * 0.28;
        } else {
          underCol = mix(uwDeep, uwAbyss, smoothstep(0.0, -0.5, h));
        }

        // Darken into Deep Ocean Zone abyssal indigo
        underCol = mix(underCol, uwAbyss * 1.15, uDeepBlend * 0.72);

        vec3 finalCol = mix(underCol, aboveCol, uAboveWater);
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createOceanSurfaceShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAboveWater: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        float wave = sin(wp.x * 0.18 + uTime * 1.15) * 0.14
                   + cos(wp.z * 0.16 - uTime * 0.95) * 0.12
                   + sin((wp.x + wp.z) * 0.34 + uTime * 1.6) * 0.06;
        wp.y += wave;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uAboveWater;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.14 + p.y * 0.09 + uTime * 0.9);
        float w2 = cos(p.x * 0.08 - p.y * 0.17 - uTime * 0.75);
        float w3 = sin(p.x * 0.29 - p.y * 0.23 + uTime * 1.35) * 0.45;
        float ripple = clamp((w1 + w2 + w3) * 0.28 + 0.5, 0.0, 1.0);
        float glint = pow(ripple, 5.0);

        // Above-water crystal-clear tropical ocean blue-teal
        vec3 aboveCol = mix(vec3(0.03, 0.28, 0.50), vec3(0.10, 0.58, 0.76), ripple);
        aboveCol += vec3(0.55, 0.92, 1.0) * glint * 0.42;

        // Soft white surf foam ring around Location 07 small natural island (-28, 54)
        float dIsland = length(p - vec2(-28.0, 54.0));
        float foam = (1.0 - smoothstep(14.5, 19.5, dIsland)) * smoothstep(11.5, 14.8, dIsland);
        aboveCol = mix(aboveCol, vec3(0.88, 0.98, 1.0), foam * 0.58);

        // Seen from underwater looking up: luminous sunlit turquoise canopy
        vec3 underCol = mix(vec3(0.10, 0.62, 0.84), vec3(0.45, 0.94, 1.0), ripple);

        vec3 col = mix(underCol, aboveCol, uAboveWater);
        // Translucent enough to admire the underwater civilisation below!
        float alpha = mix(0.32, 0.44, uAboveWater);
        float edgeFade = 1.0 - smoothstep(135.0, 210.0, length(p));
        gl_FragColor = vec4(col, alpha * edgeFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createCausticsShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec3 vWorldPos;

      float caustic(vec2 p, float t) {
        vec2 a = p * 0.22 + vec2(t * 0.25, -t * 0.19);
        vec2 b = p * 0.34 + vec2(-t * 0.21, t * 0.27);
        float w1 = abs(sin(a.x + sin(a.y * 1.4 + t * 0.5)) + cos(a.y + cos(a.x * 1.3 - t * 0.45)));
        float w2 = abs(sin(b.x * 1.2 - cos(b.y * 1.1 + t * 0.6)) + cos(b.y * 1.3 + sin(b.x * 1.2)));
        return clamp(pow(clamp(1.0 - w1 * 0.52, 0.0, 1.0), 3.0) * 0.6 + pow(clamp(1.0 - w2 * 0.52, 0.0, 1.0), 3.0) * 0.5, 0.0, 1.0);
      }

      void main() {
        // Only show caustics below ocean surface
        if (vWorldPos.y > -0.5) discard;
        float c = caustic(vWorldPos.xz, uTime);
        // Dim caustics inside the dark Deep Ocean Zone (east)
        float abyssFade = 1.0 - smoothstep(55.0, 78.0, vWorldPos.x);
        float depthFade = 1.0 - smoothstep(12.0, 26.0, -vWorldPos.y);
        float alpha = c * (0.08 + 0.20 * abyssFade) * (0.35 + 0.65 * depthFade);
        gl_FragColor = vec4(vec3(0.28, 0.92, 1.0), alpha);
      }
    `,
  });
}

function createWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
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
        float flow = fract(vUv.y * 3.0 + uTime * 1.1);
        float streaks = 0.5 + 0.5 * sin(vUv.x * 26.0 + sin(vUv.y * 12.0 + uTime * 3.0));
        float foam = smoothstep(0.18, 0.92, streaks * (0.55 + 0.45 * sin(flow * 6.283)));
        vec3 col = mix(vec3(0.32, 0.85, 1.0), vec3(0.92, 0.99, 1.0), foam);
        float edge = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        gl_FragColor = vec4(col, edge * (0.45 + foam * 0.35));
      }
    `,
  });
}

export function createSunbeamShader(phase: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uIntensity: { value: 1.0 },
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
      uniform float uPhase;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float hFade = smoothstep(0.0, 0.35, vUv.x) * (1.0 - smoothstep(0.65, 1.0, vUv.x));
        float vFade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
        float shimmer = 0.72 + 0.28 * sin(uTime * 1.0 + vUv.x * 7.0 + uPhase);
        float alpha = hFade * vFade * shimmer * 0.13 * uIntensity;
        gl_FragColor = vec4(0.42, 0.94, 1.0, alpha);
      }
    `,
  });
}

export function createUnderwaterMaterials(textures: UnderwaterPlayableTextures): UnderwaterMaterials {
  const skyMat = createUnderwaterSkyShader();
  const oceanSurfaceMat = createOceanSurfaceShader();
  const causticsMat = createCausticsShader();
  const waterfallMat = createWaterfallShader();
  const sunbeamMats: THREE.ShaderMaterial[] = [];

  const crystalGlass = new THREE.MeshPhysicalMaterial({
    color: 0x76e8ff,
    emissive: 0x0c446e,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.30,
    roughness: 0.06,
    metalness: 0.10,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const tunnelGlass = new THREE.MeshPhysicalMaterial({
    color: 0x86f2ff,
    emissive: 0x10507c,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.26,
    roughness: 0.07,
    metalness: 0.10,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const observatoryGlass = new THREE.MeshPhysicalMaterial({
    color: 0x6ce4ff,
    emissive: 0x0e4c84,
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.28,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const domeRib = new THREE.MeshStandardMaterial({
    color: 0xd0f2ff,
    emissive: 0x249ec8,
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.72,
  });

  const goldMetal = new THREE.MeshStandardMaterial({
    color: 0xf4cf76,
    emissive: 0x9c6b1c,
    emissiveIntensity: 0.32,
    roughness: 0.24,
    metalness: 0.84,
  });

  const stationMetal = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.modernTex, 2, 2),
    color: 0x729ab8,
    emissive: 0x0d263e,
    emissiveIntensity: 0.22,
    roughness: 0.36,
    metalness: 0.52,
  });

  const pearlMarble = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.palaceTex, 2, 2),
    color: 0xf0f6ff,
    emissive: 0x2a4f78,
    emissiveIntensity: 0.24,
    roughness: 0.22,
    metalness: 0.22,
  });

  const pearlOrb = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: 0xffe4b2,
    emissiveIntensity: 1.45,
    roughness: 0.10,
    metalness: 0.18,
  });

  const cyanGlow = new THREE.MeshStandardMaterial({
    color: 0xb6fbff,
    emissive: 0x2ceeff,
    emissiveIntensity: 1.75,
    roughness: 0.14,
  });

  const goldGlow = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffb848,
    emissiveIntensity: 1.85,
    roughness: 0.18,
  });

  const violetGlow = new THREE.MeshStandardMaterial({
    color: 0xc2b0ff,
    emissive: 0x7c5cff,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });

  const pathStone = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.palaceTex, 3, 3),
    color: 0x76b0c8,
    emissive: 0x10364c,
    emissiveIntensity: 0.26,
    roughness: 0.48,
    metalness: 0.16,
  });

  const ruinsStone = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.cliffTex, 2, 2),
    color: 0x5c8480,
    emissive: 0x0a2426,
    emissiveIntensity: 0.22,
    roughness: 0.86,
    metalness: 0.04,
  });

  const abyssRock = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.volcanicCliffTex, 2, 2),
    color: 0x182246,
    emissive: 0x080e2a,
    emissiveIntensity: 0.28,
    roughness: 0.90,
    flatShading: true,
  });

  const islandRock = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.cliffTex, 3, 3),
    color: 0x6c747a,
    roughness: 0.86,
    metalness: 0.04,
  });

  const islandSand = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.sandTex, 4, 4),
    color: 0xead4a8,
    roughness: 0.84,
  });

  const islandGrass = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.grassTex, 3, 3),
    color: 0x4ea058,
    roughness: 0.82,
  });

  const pierDeck = new THREE.MeshStandardMaterial({
    map: cfgTex(textures.woodTex, 3, 3),
    color: 0x8ea8bc,
    roughness: 0.42,
    metalness: 0.35,
  });

  const coralPink = new THREE.MeshStandardMaterial({
    color: 0xff62a8,
    emissive: 0xc4286e,
    emissiveIntensity: 0.45,
    roughness: 0.48,
  });

  const coralOrange = new THREE.MeshStandardMaterial({
    color: 0xff8844,
    emissive: 0xc84818,
    emissiveIntensity: 0.42,
    roughness: 0.50,
  });

  const coralPurple = new THREE.MeshStandardMaterial({
    color: 0xa45eff,
    emissive: 0x5824b8,
    emissiveIntensity: 0.52,
    roughness: 0.44,
  });

  const coralBlue = new THREE.MeshStandardMaterial({
    color: 0x3cc6ff,
    emissive: 0x1278b8,
    emissiveIntensity: 0.52,
    roughness: 0.42,
  });

  const coralRed = new THREE.MeshStandardMaterial({
    color: 0xf0485e,
    emissive: 0x9e1c30,
    emissiveIntensity: 0.40,
    roughness: 0.52,
  });

  const seaPlantMat = new THREE.MeshStandardMaterial({
    color: 0x26b88e,
    emissive: 0x0b4c3c,
    emissiveIntensity: 0.32,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const royalBannerMat = new THREE.MeshStandardMaterial({
    color: 0x184c96,
    emissive: 0x0c2b5c,
    emissiveIntensity: 0.35,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  const seatFabric = new THREE.MeshStandardMaterial({
    color: 0x2a4668,
    roughness: 0.64,
    metalness: 0.12,
  });

  const welcomeSignMat = createSignMaterial('WELCOME TO', 'UNDERWATER WORLD', '#4ef2ff');
  const subStationSignMat = createSignMaterial('SURFACE GATEWAY PORT', 'SUBMARINE STATION', '#ffd87a');

  return {
    crystalGlass,
    tunnelGlass,
    observatoryGlass,
    domeRib,
    goldMetal,
    stationMetal,
    pearlMarble,
    pearlOrb,
    cyanGlow,
    goldGlow,
    violetGlow,
    pathStone,
    ruinsStone,
    abyssRock,
    islandRock,
    islandSand,
    islandGrass,
    pierDeck,
    waterfallMat,
    coralPink,
    coralOrange,
    coralPurple,
    coralBlue,
    coralRed,
    seaPlantMat,
    royalBannerMat,
    seatFabric,
    welcomeSignMat,
    subStationSignMat,
    skyMat,
    oceanSurfaceMat,
    causticsMat,
    sunbeamMats,
    update(elapsed: number, isAboveWater: boolean, deepBlend: number) {
      skyMat.uniforms.uTime.value = elapsed;
      skyMat.uniforms.uAboveWater.value = THREE.MathUtils.lerp(
        skyMat.uniforms.uAboveWater.value,
        isAboveWater ? 1.0 : 0.0,
        0.08
      );
      skyMat.uniforms.uDeepBlend.value = THREE.MathUtils.lerp(
        skyMat.uniforms.uDeepBlend.value,
        deepBlend,
        0.06
      );
      oceanSurfaceMat.uniforms.uTime.value = elapsed;
      oceanSurfaceMat.uniforms.uAboveWater.value = skyMat.uniforms.uAboveWater.value;
      causticsMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      const beamStrength = isAboveWater ? 0.12 : THREE.MathUtils.lerp(1.0, 0.12, deepBlend);
      for (const bm of sunbeamMats) {
        bm.uniforms.uTime.value = elapsed;
        bm.uniforms.uIntensity.value = beamStrength;
      }
    },
  };
}
