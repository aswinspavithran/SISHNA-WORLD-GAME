import * as THREE from 'three';
import type { GalaxyPlayableTextures } from './galaxyTypes';

export interface GalaxyMaterialSet {
  // Space station & sci-fi metals
  stationDeck: THREE.MeshStandardMaterial;
  stationHull: THREE.MeshStandardMaterial;
  stationDarkMetal: THREE.MeshStandardMaterial;
  stationGoldTrim: THREE.MeshStandardMaterial;
  glassDome: THREE.MeshPhysicalMaterial;
  glassRailing: THREE.MeshPhysicalMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  blueGlow: THREE.MeshStandardMaterial;
  goldGlow: THREE.MeshStandardMaterial;
  magentaGlow: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  emeraldGlow: THREE.MeshStandardMaterial;

  // Planetary surfaces
  lunarRegolith: THREE.MeshStandardMaterial;
  lunarRock: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshStandardMaterial;
  alienSoil: THREE.MeshStandardMaterial;
  alienRock: THREE.MeshStandardMaterial;
  alienFoliagePink: THREE.MeshStandardMaterial;
  alienFoliageViolet: THREE.MeshStandardMaterial;
  alienFoliageCyan: THREE.MeshStandardMaterial;
  crystalGround: THREE.MeshStandardMaterial;
  crystalBlue: THREE.MeshPhysicalMaterial;
  crystalViolet: THREE.MeshPhysicalMaterial;
  crystalClear: THREE.MeshPhysicalMaterial;
  crystalLake: THREE.MeshPhysicalMaterial;
  observatoryStone: THREE.MeshStandardMaterial;
  observatorySilver: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  researchWhite: THREE.MeshStandardMaterial;
  researchGrass: THREE.MeshStandardMaterial;
  asteroidRock: THREE.MeshStandardMaterial;
  industrialSteel: THREE.MeshStandardMaterial;
  machineryYellow: THREE.MeshStandardMaterial;
  runwayAsphalt: THREE.MeshStandardMaterial;

  // Animated & procedural textures / shaders
  spiralGalaxyTex: THREE.CanvasTexture;
  nebulaCloudTex: THREE.CanvasTexture;
  glowSpriteTex: THREE.CanvasTexture;
  waterfallMat: THREE.ShaderMaterial;
  nebulaVortexMat: THREE.ShaderMaterial;
  dispose(): void;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createSpiralGalaxyCanvasTex(
  coreHex = 'rgba(255, 248, 220, 1)',
  armHex = 'rgba(136, 198, 255, 0.72)',
  outerHex = 'rgba(132, 54, 212, 0.34)'
): THREE.CanvasTexture {
  return makeCanvasTex(512, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, s * 0.48);
    halo.addColorStop(0, coreHex);
    halo.addColorStop(0.24, armHex);
    halo.addColorStop(0.58, outerHex);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, s, s);

    ctx.save();
    ctx.translate(cx, cy);
    for (let arm = 0; arm < 4; arm++) {
      const baseAngle = (arm / 4) * Math.PI * 2;
      for (let i = 0; i < 180; i++) {
        const t = i / 180;
        const r = t * s * 0.45;
        const a = baseAngle + t * 5.2 + Math.sin(i * 1.9) * 0.14;
        const spread = (1.0 - t * 0.42) * 18;
        const px = Math.cos(a) * r + Math.sin(i * 11.7 + arm) * spread;
        const py = Math.sin(a) * r + Math.cos(i * 8.9 + arm) * spread;
        const rad = (1.0 - t * 0.65) * 4.0 + 0.7;
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(255, 244, 206, 0.75)'
            : i % 3 === 1
              ? 'rgba(134, 224, 255, 0.56)'
              : 'rgba(232, 134, 255, 0.52)';
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.15);
    core.addColorStop(0, 'rgba(255, 254, 242, 1)');
    core.addColorStop(0.42, 'rgba(255, 218, 146, 0.85)');
    core.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, s, s);
  });
}

export function createCosmicSkyDomeShader(
  zenith: number,
  horizon: number,
  nebulaA: number,
  nebulaB: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(zenith) },
      uHorizon: { value: new THREE.Color(horizon) },
      uNebulaA: { value: new THREE.Color(nebulaA) },
      uNebulaB: { value: new THREE.Color(nebulaB) },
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
      uniform vec3 uHorizon;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, smoothstep(0.22, 0.88, h));

        float b1 = sin(d.x * 3.4 + d.y * 2.2 - d.z * 2.6) * 0.5 + 0.5;
        float b2 = cos(d.x * 2.3 - d.z * 3.2 + d.y * 1.9) * 0.5 + 0.5;
        float veil = smoothstep(0.24, 0.92, b1 * b2);
        col += uNebulaA * veil * 0.44;
        col += uNebulaB * smoothstep(0.36, 0.94, b2 * (1.0 - abs(d.y) * 0.7)) * 0.36;

        // Subtle animated starfield
        vec3 cell = floor(d * 190.0);
        float sv = hash(cell);
        if (sv > 0.991) {
          float tw = 0.65 + 0.35 * sin(uTime * 2.4 + sv * 90.0);
          col += vec3(0.88, 0.94, 1.0) * tw * 0.92;
        }
        vec3 cell2 = floor(d * 110.0 + 13.7);
        float sv2 = hash(cell2);
        if (sv2 > 0.995) {
          col += vec3(1.0, 0.86, 0.72) * 0.95;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createGalaxyMaterials(_textures: GalaxyPlayableTextures): GalaxyMaterialSet {
  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // Tech deck tile texture
  const deckTex = track(
    makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#24304a';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#384c74';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      ctx.strokeStyle = 'rgba(92, 232, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.stroke();
      ctx.fillStyle = '#2d3b5a';
      ctx.fillRect(24, 24, s / 2 - 36, s / 2 - 36);
      ctx.fillRect(s / 2 + 12, s / 2 + 12, s / 2 - 36, s / 2 - 36);
    }, 10, 10)
  );

  // Cratered Lunar Regolith texture
  const lunarTex = track(
    makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#6f7480';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) {
        const x = ((i * 73) % s);
        const y = ((i * 139) % s);
        const r = 4 + (i % 18);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(48,52,60,0.42)' : 'rgba(165,172,184,0.32)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 12, 12)
  );

  // Alien bioluminescent terrain texture
  const alienTex = track(
    makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#3c1c4e';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 80; i++) {
        const x = (i * 89) % s;
        const y = (i * 151) % s;
        const r = 6 + (i % 16);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(220,76,184,0.22)' : 'rgba(84,38,118,0.38)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 12, 12)
  );

  // Spaceport runway asphalt with blue-white markings
  const runwayTex = track(
    makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#1b2232';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#252f44';
      ctx.fillRect(10, 0, s - 20, s);
      ctx.fillStyle = 'rgba(130, 224, 255, 0.72)';
      ctx.fillRect(s / 2 - 4, 20, 8, 80);
      ctx.fillRect(s / 2 - 4, 150, 8, 80);
      ctx.fillStyle = 'rgba(255, 206, 110, 0.55)';
      ctx.fillRect(14, 0, 5, s);
      ctx.fillRect(s - 19, 0, 5, s);
    }, 1, 8)
  );

  // Solar panel grid texture
  const solarTex = track(
    makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = '#0d2248';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#4ea6ff';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
    }, 2, 2)
  );

  // Asteroid craggy rock texture
  const asteroidTex = track(
    makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#47362b';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 110; i++) {
        const x = (i * 67) % s;
        const y = (i * 127) % s;
        const r = 4 + (i % 15);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(30,22,18,0.48)' : 'rgba(116,86,62,0.34)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 10, 10)
  );

  const spiralGalaxyTex = track(createSpiralGalaxyCanvasTex());

  const nebulaCloudTex = track(
    makeCanvasTex(256, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 8, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255, 160, 245, 0.85)');
      g.addColorStop(0.38, 'rgba(182, 72, 240, 0.45)');
      g.addColorStop(0.72, 'rgba(66, 146, 255, 0.20)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    })
  );

  const glowSpriteTex = track(
    makeCanvasTex(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(160,232,255,0.65)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    })
  );

  const waterfallMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(0x58e8ff) },
        uColorB: { value: new THREE.Color(0xdcfaff) },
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
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float flow = fract(vUv.y * 3.0 + uTime * 1.4);
          float streak = sin(vUv.x * 24.0 + flow * 6.2831) * 0.5 + 0.5;
          float foam = smoothstep(0.65, 1.0, streak);
          vec3 col = mix(uColorA, uColorB, foam * 0.7 + (1.0 - vUv.y) * 0.25);
          float alpha = (0.62 + foam * 0.28) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  const nebulaVortexMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCore: { value: new THREE.Color(0x96f4ff) },
        uMid: { value: new THREE.Color(0xe652ff) },
        uOuter: { value: new THREE.Color(0x4b24b8) },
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
        uniform vec3 uCore;
        uniform vec3 uMid;
        uniform vec3 uOuter;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float s1 = sin(ang * 3.0 - r * 7.5 + uTime * 0.55) * 0.5 + 0.5;
          float s2 = cos(ang * 5.0 - r * 10.5 - uTime * 0.4) * 0.5 + 0.5;
          float arms = smoothstep(0.18, 0.92, s1 * 0.65 + s2 * 0.35);
          float rad = 1.0 - smoothstep(0.06, 1.0, r);
          float core = exp(-r * 4.2);
          vec3 col = mix(uOuter, uMid, clamp(arms * 0.85 + rad * 0.3, 0.0, 1.0));
          col = mix(col, uCore, clamp(core * 1.15 + arms * (1.0 - r) * 0.35, 0.0, 1.0));
          float alpha = clamp((arms * 0.65 + core * 0.85) * rad * 1.15, 0.0, 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  return {
    stationDeck: track(new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42, metalness: 0.55 })),
    stationHull: track(new THREE.MeshStandardMaterial({ color: 0xd8e4f6, roughness: 0.30, metalness: 0.62 })),
    stationDarkMetal: track(new THREE.MeshStandardMaterial({ color: 0x1e283e, roughness: 0.44, metalness: 0.72 })),
    stationGoldTrim: track(new THREE.MeshStandardMaterial({ color: 0xe6be68, roughness: 0.28, metalness: 0.84 })),
    glassDome: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x86dcff,
        roughness: 0.12,
        metalness: 0.08,
        transmission: 0.55,
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
      })
    ),
    glassRailing: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xa6ecff,
        roughness: 0.14,
        metalness: 0.1,
        transparent: true,
        opacity: 0.36,
      })
    ),
    cyanGlow: track(new THREE.MeshStandardMaterial({ color: 0x62eeff, emissive: 0x3ce0ff, emissiveIntensity: 1.85, roughness: 0.2 })),
    blueGlow: track(new THREE.MeshStandardMaterial({ color: 0x4698ff, emissive: 0x2674ff, emissiveIntensity: 1.9, roughness: 0.2 })),
    goldGlow: track(new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffb848, emissiveIntensity: 1.6, roughness: 0.25 })),
    magentaGlow: track(new THREE.MeshStandardMaterial({ color: 0xff7ae8, emissive: 0xe842d4, emissiveIntensity: 1.75, roughness: 0.25 })),
    amberGlow: track(new THREE.MeshStandardMaterial({ color: 0xffb45c, emissive: 0xff8424, emissiveIntensity: 1.7, roughness: 0.25 })),
    emeraldGlow: track(new THREE.MeshStandardMaterial({ color: 0x66ffbe, emissive: 0x22e49a, emissiveIntensity: 1.5, roughness: 0.25 })),

    lunarRegolith: track(new THREE.MeshStandardMaterial({ map: lunarTex, roughness: 0.92, metalness: 0.04 })),
    lunarRock: track(new THREE.MeshStandardMaterial({ color: 0x5c626e, roughness: 0.90, metalness: 0.06 })),
    solarPanel: track(new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.22, metalness: 0.78 })),

    alienSoil: track(new THREE.MeshStandardMaterial({ map: alienTex, roughness: 0.85, metalness: 0.05 })),
    alienRock: track(new THREE.MeshStandardMaterial({ color: 0x4b2a5a, roughness: 0.84, metalness: 0.08 })),
    alienFoliagePink: track(new THREE.MeshStandardMaterial({ color: 0xff52b8, emissive: 0x7c1456, emissiveIntensity: 0.45, roughness: 0.55 })),
    alienFoliageViolet: track(new THREE.MeshStandardMaterial({ color: 0x9c4cff, emissive: 0x421686, emissiveIntensity: 0.42, roughness: 0.55 })),
    alienFoliageCyan: track(new THREE.MeshStandardMaterial({ color: 0x42f2ff, emissive: 0x16809c, emissiveIntensity: 0.65, roughness: 0.45 })),

    crystalGround: track(new THREE.MeshStandardMaterial({ color: 0x1e244c, roughness: 0.32, metalness: 0.42 })),
    crystalBlue: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x48c4ff,
        emissive: 0x1868c8,
        emissiveIntensity: 0.85,
        roughness: 0.10,
        metalness: 0.15,
        transmission: 0.45,
        transparent: true,
        opacity: 0.88,
      })
    ),
    crystalViolet: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xa45eff,
        emissive: 0x5820b8,
        emissiveIntensity: 0.82,
        roughness: 0.12,
        metalness: 0.15,
        transmission: 0.40,
        transparent: true,
        opacity: 0.88,
      })
    ),
    crystalClear: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdaf6ff,
        emissive: 0x3880c8,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.1,
        transmission: 0.65,
        transparent: true,
        opacity: 0.72,
      })
    ),
    crystalLake: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x2686d8,
        emissive: 0x0c3478,
        emissiveIntensity: 0.4,
        roughness: 0.08,
        metalness: 0.35,
        transparent: true,
        opacity: 0.84,
      })
    ),

    observatoryStone: track(new THREE.MeshStandardMaterial({ color: 0x585662, roughness: 0.82, metalness: 0.12 })),
    observatorySilver: track(new THREE.MeshStandardMaterial({ color: 0xd4dce8, roughness: 0.28, metalness: 0.74 })),
    palmTrunk: track(new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.88 })),
    palmFrond: track(new THREE.MeshStandardMaterial({ color: 0x2e7d4a, roughness: 0.65 })),

    researchWhite: track(new THREE.MeshStandardMaterial({ color: 0xeef4fc, roughness: 0.28, metalness: 0.32 })),
    researchGrass: track(new THREE.MeshStandardMaterial({ color: 0x348a5c, roughness: 0.82 })),

    asteroidRock: track(new THREE.MeshStandardMaterial({ map: asteroidTex, roughness: 0.94, metalness: 0.08 })),
    industrialSteel: track(new THREE.MeshStandardMaterial({ color: 0x363d48, roughness: 0.52, metalness: 0.76 })),
    machineryYellow: track(new THREE.MeshStandardMaterial({ color: 0xe6a824, roughness: 0.42, metalness: 0.45 })),
    runwayAsphalt: track(new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.68, metalness: 0.12 })),

    spiralGalaxyTex,
    nebulaCloudTex,
    glowSpriteTex,
    waterfallMat,
    nebulaVortexMat,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
