import * as THREE from 'three';
import type { FinalRealmTextures } from './realmTypes';

export interface RealmMaterialPalette {
  sandMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  thatchMat: THREE.MeshStandardMaterial;
  marbleMat: THREE.MeshStandardMaterial;
  castleStoneMat: THREE.MeshStandardMaterial;
  sandstoneMat: THREE.MeshStandardMaterial;
  mosaicTileMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  wroughtIronMat: THREE.MeshStandardMaterial;
  blueRoofMat: THREE.MeshStandardMaterial;
  purpleBannerMat: THREE.MeshStandardMaterial;
  crimsonBannerMat: THREE.MeshStandardMaterial;
  curtainMat: THREE.MeshStandardMaterial;
  warmLampMat: THREE.MeshStandardMaterial;
  cyanGlowMat: THREE.MeshStandardMaterial;
  pinkGlowMat: THREE.MeshStandardMaterial;
  purpleGlowMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  blossomPinkMat: THREE.MeshStandardMaterial;
  roseRedMat: THREE.MeshStandardMaterial;
  carpetMats: THREE.MeshStandardMaterial[];
  canopyMats: THREE.MeshStandardMaterial[];
  softGlowTex: THREE.CanvasTexture;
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

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function createCarpetTexture(primary: string, border: string, accent: string): THREE.CanvasTexture {
  return makeCanvasTex(256, 384, (ctx, w, h) => {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 18;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(30, 30, w - 60, h - 60);
    // Central medallion diamond
    ctx.fillStyle = border;
    ctx.beginPath();
    ctx.moveTo(w / 2, 68);
    ctx.lineTo(w - 58, h / 2);
    ctx.lineTo(w / 2, h - 68);
    ctx.lineTo(58, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(w / 2, 110);
    ctx.lineTo(w - 86, h / 2);
    ctx.lineTo(w / 2, h - 110);
    ctx.lineTo(86, h / 2);
    ctx.closePath();
    ctx.fill();
    // Fringe at bottom
    ctx.fillStyle = '#f5e6c8';
    for (let x = 8; x < w; x += 10) {
      ctx.fillRect(x, h - 12, 4, 12);
    }
  });
}

export function createSignboardTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  textHex: string
): THREE.CanvasTexture {
  return makeCanvasTex(512, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#1a1224');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = borderHex;
    ctx.shadowBlur = 12;
    ctx.fillStyle = textHex;
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText(title, w / 2, subtitle ? 64 : 82, w - 44);
    if (subtitle) {
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = borderHex;
      ctx.fillText(subtitle, w / 2, 114, w - 60);
    }
  });
}

export function createRealmSkyDome(opts: {
  zenith: number;
  mid: number;
  horizon: number;
  stars: boolean;
  moonDir?: [number, number, number];
  sunDir?: [number, number, number];
}): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(opts.zenith) },
      uMid: { value: new THREE.Color(opts.mid) },
      uHorizon: { value: new THREE.Color(opts.horizon) },
      uStars: { value: opts.stars ? 1.0 : 0.0 },
      uHasMoon: { value: opts.moonDir ? 1.0 : 0.0 },
      uMoonDir: {
        value: opts.moonDir
          ? new THREE.Vector3(...opts.moonDir).normalize()
          : new THREE.Vector3(0.4, 0.3, -0.85).normalize(),
      },
      uHasSun: { value: opts.sunDir ? 1.0 : 0.0 },
      uSunDir: {
        value: opts.sunDir
          ? new THREE.Vector3(...opts.sunDir).normalize()
          : new THREE.Vector3(0.6, 0.14, -0.78).normalize(),
      },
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
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uStars;
      uniform float uHasMoon;
      uniform vec3 uMoonDir;
      uniform float uHasSun;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.15, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.72, h));

        if (uStars > 0.5 && h > 0.04) {
          float mw = exp(-pow(d.x * 1.1 - d.y * 0.8 + 0.15, 2.0) * 6.0) * smoothstep(0.05, 0.55, h);
          col += vec3(0.14, 0.14, 0.30) * mw * 0.6;
          vec2 suv = vec2(atan(d.x, d.z) * 44.0, asin(clamp(d.y, -1.0, 1.0)) * 44.0);
          vec2 cell = floor(suv);
          vec2 f = fract(suv) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.935) {
            float tw = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 4.5) + rnd * 38.0);
            col += vec3(0.90, 0.94, 1.0) * smoothstep(0.16, 0.02, length(f)) * tw * 1.15;
          }
        }

        if (uHasMoon > 0.5) {
          float mDot = max(dot(d, uMoonDir), 0.0);
          col += vec3(0.68, 0.80, 1.0) * (pow(mDot, 12.0) * 0.38 + pow(mDot, 72.0) * 0.68);
          float disc = smoothstep(0.9940, 0.9956, mDot);
          float crater = sin(d.x * 90.0) * cos(d.y * 82.0) * 0.07;
          col = mix(col, vec3(0.94, 0.97, 1.0) * (1.22 + crater), disc);
        }

        if (uHasSun > 0.5) {
          float sDot = max(dot(d, uSunDir), 0.0);
          col += vec3(1.0, 0.68, 0.42) * pow(sDot, 8.0) * 0.55;
          col += vec3(1.0, 0.90, 0.72) * pow(sDot, 64.0) * 0.75;
          float sDisc = smoothstep(0.9965, 0.9978, sDot);
          col = mix(col, vec3(1.0, 0.96, 0.84) * 1.4, sDisc);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 36, 24), mat);
  return { mesh, material: mat };
}

export function createRealmWaterMesh(opts: {
  width: number;
  depth: number;
  deepColor: number;
  shallowColor: number;
  glowColor?: number;
  glowCenter?: [number, number];
  glowRadius?: number;
  bioluminescentWaves?: boolean;
}): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(opts.deepColor) },
      uShallow: { value: new THREE.Color(opts.shallowColor) },
      uGlow: { value: new THREE.Color(opts.glowColor ?? 0x38f8ff) },
      uGlowCenter: { value: new THREE.Vector2(...(opts.glowCenter ?? [9999, 9999])) },
      uGlowRadius: { value: opts.glowRadius ?? 30.0 },
      uBioWaves: { value: opts.bioluminescentWaves ? 1.0 : 0.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        p.y += sin(p.x * 0.14 + uTime * 1.4) * 0.08 + cos(p.z * 0.16 - uTime * 1.1) * 0.07;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uGlow;
      uniform vec2 uGlowCenter;
      uniform float uGlowRadius;
      uniform float uBioWaves;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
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
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float n1 = fbm(p * 0.065 + vec2(uTime * 0.14, -uTime * 0.09));
        float n2 = fbm(p * 0.14 + vec2(-uTime * 0.12, uTime * 0.11));
        float ripple = n1 * 0.6 + n2 * 0.4;

        float distCenter = length(p);
        vec3 col = mix(uShallow, uDeep, smoothstep(26.0, 155.0, distCenter));
        col += vec3(0.08, 0.16, 0.24) * smoothstep(0.42, 0.84, ripple) * 0.55;

        // Moonlight / warm reflection band
        float sheen = exp(-pow((p.x - 42.0) * 0.032, 2.0)) * smoothstep(40.0, -120.0, p.y);
        col += vec3(0.72, 0.84, 1.0) * sheen * (0.14 + 0.34 * smoothstep(0.35, 0.8, ripple));

        // Optional bioluminescent shore waves & glowing lagoon
        float gDist = length(p - uGlowCenter) / max(uGlowRadius, 1.0);
        float gZone = smoothstep(1.3, 0.15, gDist);
        col = mix(col, uGlow * 0.92, gZone * 0.64);

        if (uBioWaves > 0.5) {
          float bayDist = length((p - vec2(-8.0, 26.0)) * vec2(0.025, 0.042));
          float bayZone = smoothstep(1.3, 0.2, bayDist);
          float ribbon = exp(-pow(sin((p.x * 0.08 + p.y * 0.15 + n1 * 2.2) - uTime * 1.0) * 2.6, 2.0));
          col = mix(col, uGlow * 0.72, bayZone * 0.38);
          col += vec3(0.42, 0.96, 1.0) * ribbon * bayZone * 0.62;
          vec2 cell = floor(p * 0.65);
          float rnd = hash21(cell);
          float spark = smoothstep(0.80, 0.98, rnd) * (0.5 + 0.5 * sin(uTime * 3.0 + rnd * 22.0));
          col += vec3(0.55, 1.0, 1.0) * spark * (gZone * 0.90 + bayZone * 0.42);
        }

        gl_FragColor = vec4(col, 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(opts.width, opts.depth, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, material: mat };
}

export function createRealmMaterialPalette(textures: FinalRealmTextures): RealmMaterialPalette {
  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const marbleTex = track(
    makeCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#f2ece2';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(182, 168, 150, 0.32)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 16; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * 34);
          ctx.bezierCurveTo(w * 0.35, i * 34 + 18, w * 0.7, i * 34 - 16, w, i * 34 + 6);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(195, 178, 148, 0.45)';
        ctx.lineWidth = 2;
        for (let x = 0; x <= w; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 128) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      },
      12,
      12
    )
  );

  const mosaicTex = track(
    makeCanvasTex(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#cfa97c';
        ctx.fillRect(0, 0, w, h);
        const step = 64;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#dab88c' : '#c69e70';
            ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
            ctx.strokeStyle = 'rgba(110, 68, 32, 0.30)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 8, y + 8, step - 16, step - 16);
          }
        }
      },
      24,
      24
    )
  );

  const softGlowTex = track(
    makeCanvasTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,245,215,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    })
  );

  const sandMap = track(tileTex(textures.sandTex, 14, 14));
  const grassMap = track(tileTex(textures.grassTex, 18, 18));
  const cliffMap = track(tileTex(textures.cliffTex, 6, 6));
  const woodMap = track(tileTex(textures.woodTex, 4, 4));
  const thatchMap = track(tileTex(textures.thatchTex, 3, 3));
  const palaceMap = track(tileTex(textures.palaceTex, 4, 4));

  const carpetMats = [
    track(new THREE.MeshStandardMaterial({ map: track(createCarpetTexture('#8e1b2c', '#e6b24c', '#204a78')), roughness: 0.8, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ map: track(createCarpetTexture('#233878', '#d99e3e', '#a8224a')), roughness: 0.8, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ map: track(createCarpetTexture('#6c1e6e', '#f0be58', '#1b7a72')), roughness: 0.8, side: THREE.DoubleSide })),
  ];

  const canopyColors = [0xc4243e, 0x254ea8, 0xa82688, 0xdc8824, 0x1a8880];
  const canopyMats = canopyColors.map((col) =>
    track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, side: THREE.DoubleSide }))
  );

  return {
    sandMat: track(new THREE.MeshStandardMaterial({ map: sandMap, color: 0xdec9a4, roughness: 0.86 })),
    grassMat: track(new THREE.MeshStandardMaterial({ map: grassMap, color: 0x458046, roughness: 0.88 })),
    cliffMat: track(new THREE.MeshStandardMaterial({ map: cliffMap, color: 0x868a98, roughness: 0.9 })),
    woodMat: track(new THREE.MeshStandardMaterial({ map: woodMap, color: 0xb88454, roughness: 0.78 })),
    darkWoodMat: track(new THREE.MeshStandardMaterial({ map: woodMap, color: 0x6a4428, roughness: 0.82 })),
    thatchMat: track(new THREE.MeshStandardMaterial({ map: thatchMap, color: 0xb89056, roughness: 0.92 })),
    marbleMat: track(new THREE.MeshStandardMaterial({ map: marbleTex, color: 0xfaf4ea, roughness: 0.34, metalness: 0.08 })),
    castleStoneMat: track(new THREE.MeshStandardMaterial({ map: palaceMap, color: 0xc8c6dc, roughness: 0.74 })),
    sandstoneMat: track(new THREE.MeshStandardMaterial({ map: palaceMap, color: 0xdfb882, roughness: 0.72 })),
    mosaicTileMat: track(new THREE.MeshStandardMaterial({ map: mosaicTex, roughness: 0.56 })),
    goldMat: track(new THREE.MeshStandardMaterial({ color: 0xf4c85c, emissive: 0x8a5812, emissiveIntensity: 0.25, roughness: 0.28, metalness: 0.78 })),
    wroughtIronMat: track(new THREE.MeshStandardMaterial({ color: 0x242630, roughness: 0.42, metalness: 0.82 })),
    blueRoofMat: track(new THREE.MeshStandardMaterial({ color: 0x2a458e, roughness: 0.42, metalness: 0.26 })),
    purpleBannerMat: track(new THREE.MeshStandardMaterial({ color: 0x6b2898, roughness: 0.62, side: THREE.DoubleSide })),
    crimsonBannerMat: track(new THREE.MeshStandardMaterial({ color: 0xa81d32, roughness: 0.62, side: THREE.DoubleSide })),
    curtainMat: track(new THREE.MeshStandardMaterial({ color: 0xede0cc, roughness: 0.82, side: THREE.DoubleSide })),
    warmLampMat: track(new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffb844, emissiveIntensity: 2.1, roughness: 0.2 })),
    cyanGlowMat: track(new THREE.MeshStandardMaterial({ color: 0x98ffff, emissive: 0x24e8ff, emissiveIntensity: 2.0, roughness: 0.18 })),
    pinkGlowMat: track(new THREE.MeshStandardMaterial({ color: 0xffb4e6, emissive: 0xff4ec0, emissiveIntensity: 1.9, roughness: 0.2 })),
    purpleGlowMat: track(new THREE.MeshStandardMaterial({ color: 0xd8a6ff, emissive: 0x984eff, emissiveIntensity: 1.9, roughness: 0.2 })),
    glassMat: track(new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.48, roughness: 0.12, metalness: 0.35 })),
    foliageMat: track(new THREE.MeshStandardMaterial({ color: 0x286e38, roughness: 0.82 })),
    blossomPinkMat: track(new THREE.MeshStandardMaterial({ color: 0xff94c8, emissive: 0x5c183c, emissiveIntensity: 0.24, roughness: 0.72 })),
    roseRedMat: track(new THREE.MeshStandardMaterial({ color: 0xe63664, roughness: 0.68 })),
    carpetMats,
    canopyMats,
    softGlowTex,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

// ============================================================================
// SHARED ARCHITECTURAL & NATURE PROP HELPERS
// ============================================================================

export function tagInteractable(obj: THREE.Object3D, interactId: string): void {
  obj.traverse((child) => {
    child.userData.realmInteractId = interactId;
  });
}

export function addPalmTree(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  height: number,
  leanX: number,
  leanZ: number,
  mats: RealmMaterialPalette
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const segs = 5;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const h = height / segs;
    const rBot = 0.24 * (1 - t * 0.42);
    const rTop = 0.24 * (1 - (t + 0.2) * 0.42);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h * 1.08, 7), mats.darkWoodMat);
    cx += leanX * (t * 0.45);
    cz += leanZ * (t * 0.45);
    seg.position.set(cx, cy + h * 0.5, cz);
    seg.rotation.z = -leanX * 0.12;
    seg.rotation.x = leanZ * 0.12;
    seg.castShadow = true;
    g.add(seg);
    cy += h;
  }
  const frondCount = 7;
  for (let f = 0; f < frondCount; f++) {
    const ang = (f / frondCount) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.1, 4), mats.foliageMat);
    frond.scale.set(0.5, 1.0, 0.22);
    frond.position.set(cx + Math.cos(ang) * 1.15, cy - 0.1, cz + Math.sin(ang) * 1.15);
    frond.rotation.y = -ang + Math.PI / 2;
    frond.rotation.x = 1.08;
    frond.castShadow = true;
    g.add(frond);
  }
  parent.add(g);
}

export function addBlossomTree(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale: number,
  isPink: boolean,
  mats: RealmMaterialPalette
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.3 * scale, 2.8 * scale, 7), mats.darkWoodMat);
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = isPink ? mats.blossomPinkMat : mats.foliageMat;
  const puffs: Array<[number, number, number, number]> = [
    [0, 3.2, 0, 1.65],
    [-1.0, 2.7, 0.5, 1.25],
    [1.05, 2.8, -0.45, 1.3],
    [0.2, 2.7, 1.0, 1.15],
    [-0.4, 2.9, -0.95, 1.2],
  ];
  for (const [px, py, pz, r] of puffs) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), leafMat);
    crown.position.set(px * scale, py * scale, pz * scale);
    crown.scale.set(1.15, 0.78, 1.15);
    crown.castShadow = true;
    g.add(crown);
  }
  parent.add(g);
}

export function addLampPost(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  height: number,
  poleMat: THREE.Material,
  lampMat: THREE.Material
): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, height, 6), poleMat);
  pole.position.set(x, y + height * 0.5, z);
  pole.castShadow = true;
  parent.add(pole);

  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.34, 6), lampMat);
  housing.position.set(x, y + height + 0.16, z);
  parent.add(housing);
}

export function addBench(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  seatMat: THREE.Material,
  frameMat: THREE.Material,
  interactId?: string
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.65), seatMat);
  seat.position.y = 0.48;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.52, 0.1), seatMat);
  back.position.set(0, 0.78, -0.28);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);
  for (const lx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.58), frameMat);
    leg.position.set(lx, 0.24, 0);
    g.add(leg);
  }
  if (interactId) tagInteractable(g, interactId);
  parent.add(g);
  return g;
}

export function addTieredFountain(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  stoneMat: THREE.Material,
  waterGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.68, 20), stoneMat);
  rim.position.y = 0.34;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const pool = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.12, 20), waterGlowMat);
  pool.position.y = 0.64;
  g.add(pool);

  const tiers: Array<[number, number, number]> = [
    [radius * 0.48, 1.75, 0.45],
    [radius * 0.3, 3.05, 0.38],
    [radius * 0.16, 4.15, 0.3],
  ];
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 4.5, 12), stoneMat);
  stem.position.y = 2.25;
  stem.castShadow = true;
  g.add(stem);

  for (const [r, ty, h] of tiers) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.45, h, 16), stoneMat);
    bowl.position.y = ty;
    bowl.castShadow = true;
    g.add(bowl);
    const shimmer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.08, 16), waterGlowMat);
    shimmer.position.y = ty + h * 0.45;
    g.add(shimmer);
  }

  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 10), waterGlowMat);
  jet.position.y = 5.2;
  g.add(jet);

  parent.add(g);
  return g;
}

export function addWaterfallCascade(
  parent: THREE.Group,
  x: number,
  topY: number,
  bottomY: number,
  z: number,
  width: number,
  rotY: number,
  glowHex = 0x72efff
): THREE.Mesh {
  const h = Math.max(2, topY - bottomY);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd8f8ff,
    emissive: glowHex,
    emissiveIntensity: 0.72,
    transparent: true,
    opacity: 0.82,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), mat);
  mesh.position.set(x, bottomY + h * 0.5, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

export function addStringLights(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  bulbs: number,
  sag: number,
  lampMat: THREE.Material
): void {
  const mid = p1.clone().lerp(p2, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 12, 0.025, 4, false),
    new THREE.MeshBasicMaterial({ color: 0x262028 })
  );
  parent.add(wire);
  const bulbGeo = new THREE.SphereGeometry(0.11, 6, 6);
  for (let i = 1; i < bulbs; i++) {
    const pt = curve.getPoint(i / bulbs);
    const bulb = new THREE.Mesh(bulbGeo, lampMat);
    bulb.position.copy(pt);
    parent.add(bulb);
  }
}

export function addSculptedCliff(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  mats: RealmMaterialPalette
): void {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  // Tiered coastal rock outcrop rather than a single protruding dark boulder sphere
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.0, 1.0, 9), mats.cliffMat);
  base.scale.set(rx, ry, rz);
  base.castShadow = true;
  base.receiveShadow = true;
  grp.add(base);

  const ledge = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.76, 0.65, 8), mats.cliffMat);
  ledge.position.set(rx * 0.14, ry * 0.32, -rz * 0.1);
  ledge.scale.set(rx * 0.78, ry * 0.72, rz * 0.78);
  ledge.castShadow = true;
  ledge.receiveShadow = true;
  grp.add(ledge);

  parent.add(grp);
}

export function addWalkableBridge(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  width: number,
  archHeight: number,
  deckMat: THREE.Material,
  railMat: THREE.Material,
  lampMat: THREE.Material
): void {
  const mid = start.clone().lerp(end, 0.5);
  mid.y += archHeight;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const steps = 14;
  const up = new THREE.Vector3(0, 1, 0);
  const segLen = start.distanceTo(end) / steps + 0.35;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();

    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.28, segLen), deckMat);
    plank.position.set(pt.x, pt.y - 0.14, pt.z);
    plank.lookAt(pt.clone().add(tan));
    plank.castShadow = true;
    plank.receiveShadow = true;
    parent.add(plank);

    if (i % 3 === 0) {
      for (const side of [-width * 0.46, width * 0.46]) {
        const postPos = pt.clone().addScaledVector(right, side);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), railMat);
        post.position.set(postPos.x, postPos.y + 0.55, postPos.z);
        parent.add(post);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), lampMat);
        bulb.position.set(postPos.x, postPos.y + 1.18, postPos.z);
        parent.add(bulb);

        // Grounded support piling extending cleanly down into water/seabed
        if (i > 0 && i < steps) {
          const pilingH = Math.max(2.0, postPos.y + 1.8);
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, pilingH, 6), railMat);
          piling.position.set(postPos.x, postPos.y - 0.14 - pilingH * 0.5, postPos.z);
          parent.add(piling);
        }
      }
    }
  }
}
