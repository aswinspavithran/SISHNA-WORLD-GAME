import * as THREE from 'three';
import type { HarbourTextures } from './harbourTypes';

export interface HarbourMaterialPalette {
  plazaStone: THREE.MeshStandardMaterial;
  coastalPathStone: THREE.MeshStandardMaterial;
  forestSoilPath: THREE.MeshStandardMaterial;
  interiorTile: THREE.MeshStandardMaterial;
  dockTimber: THREE.MeshStandardMaterial;
  darkTeak: THREE.MeshStandardMaterial;
  warmTimber: THREE.MeshStandardMaterial;
  stonePillar: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  brassMetal: THREE.MeshStandardMaterial;
  chromeMetal: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  creamFabric: THREE.MeshStandardMaterial;
  navyFabric: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  warmLampGlow: THREE.MeshStandardMaterial;
  lifeRingOrange: THREE.MeshStandardMaterial;
  lifeRingWhite: THREE.MeshStandardMaterial;
  safetyRed: THREE.MeshStandardMaterial;
  sandMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  bannerBlueMat: THREE.MeshStandardMaterial;
  compassInlayMat: THREE.MeshStandardMaterial;
  radialPlazaMat: THREE.MeshStandardMaterial;
  bronzeMetal: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  mossRockMat: THREE.MeshStandardMaterial;
  lifeSavingBoxMat: THREE.MeshStandardMaterial;
  boardingSignMat: THREE.MeshStandardMaterial;
  palmBarkMat: THREE.MeshStandardMaterial;
  palmFrondMat: THREE.MeshStandardMaterial;
  tropicalBushMat: THREE.MeshStandardMaterial;
  tropicalBushLimeMat: THREE.MeshStandardMaterial;
  leafClusterCardMat: THREE.MeshStandardMaterial;
  flowerCardMats: THREE.MeshStandardMaterial[];
  terrainDetailTex: THREE.CanvasTexture;
  oceanMat: THREE.ShaderMaterial;
  skyMat: THREE.ShaderMaterial;
  dispose(): void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function tileCopy(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

function createPlazaStoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d6c1a2';
  ctx.fillRect(0, 0, 512, 512);

  const tones = ['#ddc8a8', '#cfb795', '#e2cfb1', '#c7ad8a', '#d7c09e'];
  const rows = 8;
  const cols = 6;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      ctx.fillStyle = tones[(r * 7 + col * 3 + 32) % tones.length];
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(110, 88, 62, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
    }
  }
  // Subtle natural stone grain
  for (let i = 0; i < 1600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,235,0.12)' : 'rgba(92,70,48,0.10)';
    ctx.fillRect(px, py, 2.5, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 4);
  return tex;
}

function createInteriorTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#efe3cf';
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#f4ead8' : '#eadbc2';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(150, 122, 86, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 4);
  return tex;
}

function createCompassMedallionTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;

  // Outer carved stone ring
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fillStyle = '#e7d8be';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#6c5a46';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 210, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#8b7355';
  ctx.stroke();

  // 8-point compass rose star
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const isMajor = i % 2 === 0;
    const len = isMajor ? 202 : 140;
    const halfW = isMajor ? 28 : 20;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);

    // Light half
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len);
    ctx.lineTo(halfW, -halfW);
    ctx.closePath();
    ctx.fillStyle = isMajor ? '#c8a66c' : '#a88c60';
    ctx.fill();

    // Dark half
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len);
    ctx.lineTo(-halfW, -halfW);
    ctx.closePath();
    ctx.fillStyle = isMajor ? '#4b433b' : '#65594c';
    ctx.fill();

    ctx.restore();
  }

  // Center brass boss
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#d4a94c';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#5a4320';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParadiseBannerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#143d8a');
  grad.addColorStop(0.5, '#1d56b8');
  grad.addColorStop(1, '#103478');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Gold border trim
  ctx.strokeStyle = '#f2cb68';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 16, 228, 480);

  // Golden circle emblem
  ctx.beginPath();
  ctx.arc(128, 210, 68, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 32, 74, 0.55)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f5d276';
  ctx.stroke();

  // Stylised palm silhouette inside emblem
  ctx.strokeStyle = '#ffe599';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(124, 260);
  ctx.quadraticCurveTo(128, 218, 134, 188);
  ctx.stroke();

  const fronds = [
    [-42, -8],
    [-34, -28],
    [-8, -36],
    [28, -28],
    [42, -6],
    [22, 8],
  ];
  ctx.lineWidth = 5.5;
  for (const [dx, dy] of fronds) {
    ctx.beginPath();
    ctx.moveTo(134, 188);
    ctx.quadraticCurveTo(134 + dx * 0.6, 188 + dy * 0.9 - 6, 134 + dx, 188 + dy);
    ctx.stroke();
  }

  // Banner caption
  ctx.fillStyle = '#fff0be';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PARADISE', 128, 345);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('ISLAND', 128, 378);
  ctx.fillStyle = '#7ceeff';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('HARBOUR', 128, 412);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTextSignTexture(
  title: string,
  subtitle: string,
  opts?: { bg?: string; accent?: string; width?: number; height?: number }
): THREE.CanvasTexture {
  const w = opts?.width ?? 512;
  const h = opts?.height ?? 192;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = opts?.bg ?? '#2b1d12';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = opts?.accent ?? '#f0c66c';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#fff4d8';
  const titleSize = Math.min(Math.round(h * 0.24), Math.round(w * 0.11));
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, subtitle ? h * 0.4 : h * 0.5, w - 48);

  if (subtitle) {
    ctx.fillStyle = opts?.accent ?? '#f2cf78';
    const subSize = Math.min(Math.round(h * 0.13), Math.round(w * 0.065));
    ctx.font = `600 ${subSize}px sans-serif`;
    ctx.fillText(subtitle, w / 2, h * 0.72, w - 48);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialPlazaTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;

  // Soft outer stone medallion disc
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fillStyle = '#e5d4b7';
  ctx.fill();

  const tones = ['#ead9bc', '#dec9a6', '#f0e2c8', '#d6bf9b', '#e3d0b0'];
  const ringRadii = [58, 92, 128, 166, 206, 246];
  let prevR = 32;

  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    const outerR = ringRadii[rIdx];
    const segs = 16 + rIdx * 8;
    const step = (Math.PI * 2) / segs;
    const offset = (rIdx % 2) * (step * 0.5);

    for (let s = 0; s < segs; s++) {
      const a0 = s * step + offset;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, a0, a1);
      ctx.arc(cx, cy, prevR, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = tones[(rIdx * 5 + s * 3) % tones.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(116, 94, 68, 0.44)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    prevR = outerR;
  }

  // Outer carved beige-stone border curb ring
  ctx.beginPath();
  ctx.arc(cx, cy, 245, 0, Math.PI * 2);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#9c8364';
  ctx.stroke();

  // Subtle natural stone grain
  for (let i = 0; i < 1400; i++) {
    const a = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * Math.PI * 2;
    const rr = Math.sqrt(Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1)) * 242;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.14)' : 'rgba(90,70,48,0.10)';
    ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHarbourOceanShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.48, 0.64, -0.58).normalize() },
      uDeepColor: { value: new THREE.Color(0x042b6b) },
      uMidColor: { value: new THREE.Color(0x0b79bc) },
      uShallowColor: { value: new THREE.Color(0x32e6d8) },
      uFoamColor: { value: new THREE.Color(0xf7ffff) },
      uHorizonColor: { value: new THREE.Color(0x82cff2) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.18 + wp.z * 0.14 + uTime * 1.35) * 0.075;
        float w2 = cos(wp.x * 0.34 - wp.z * 0.27 + uTime * 1.85) * 0.042;
        float w3 = sin(wp.x * 0.58 + wp.z * 0.46 - uTime * 2.35) * 0.020;
        wp.y += w1 + w2 + w3;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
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
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      float smin(float a, float b, float k) {
        float h = max(k - abs(a - b), 0.0) / k;
        return min(a, b) - h * h * k * 0.25;
      }

      // Matches ISLAND_LOBES in islandCoastline.ts so shallow turquoise water & white surf
      // wrap naturally around ALL 360 degrees of Paradise Island including the back (North)!
      float sampleIslandCoastMetric(vec2 p) {
        float d = 9.0;
        d = smin(d, length((p - vec2(0.0, -8.0)) / vec2(46.0, 28.0)), 0.26);
        d = smin(d, length((p - vec2(2.0, -66.0)) / vec2(48.0, 36.0)), 0.26);
        d = smin(d, length((p - vec2(-76.0, -34.0)) / vec2(42.0, 32.0)), 0.26);
        d = smin(d, length((p - vec2(-86.0, -94.0)) / vec2(38.0, 32.0)), 0.26);
        d = smin(d, length((p - vec2(-2.0, -128.0)) / vec2(56.0, 44.0)), 0.26);
        d = smin(d, length((p - vec2(60.0, -116.0)) / vec2(44.0, 38.0)), 0.26);
        d = smin(d, length((p - vec2(122.0, -86.0)) / vec2(42.0, 34.0)), 0.26);
        d = smin(d, length((p - vec2(112.0, -40.0)) / vec2(32.0, 26.0)), 0.26);
        d = smin(d, length((p - vec2(74.0, -14.0)) / vec2(28.0, 22.0)), 0.26);
        d = smin(d, length((p - vec2(100.0, 13.0)) / vec2(18.0, 16.0)), 0.26);
        float coastNoise =
          sin(p.x * 0.055 + p.y * 0.048) * 0.055 +
          cos(p.x * 0.095 - p.y * 0.082) * 0.032 +
          sin(p.x * 0.16 + p.y * 0.13) * 0.016;
        return d + coastNoise;
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // Dual-octave animated ripple normal
        vec2 uv1 = p * 0.22 + vec2(uTime * 0.07, -uTime * 0.05);
        vec2 uv2 = p * 0.46 + vec2(-uTime * 0.085, uTime * 0.07);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float ripple = n1 * 0.58 + n2 * 0.42;

        float eps = 0.18;
        float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) * 0.65 + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.35;
        float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) * 0.65 + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.35;
        vec3 N = normalize(vec3(-nx * 2.9, 1.0, -nz * 2.9));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // 360-degree Island Coastal Depth Gradient (matches all 10 destinations + back/north coast!)
        float islandM = sampleIslandCoastMetric(p);
        float coastShallow360 = (1.0 - smoothstep(1.00, 1.48, islandM)) * 0.92;
        float deepMask = smoothstep(1.22, 2.05, islandM);

        // Specific crystal-clear shallow coves & lagoons
        float inLagoon = smoothstep(-12.0, -15.0, p.y) * (1.0 - smoothstep(-32.0, -35.0, p.y)) * (1.0 - smoothstep(8.5, 11.5, abs(p.x)));
        float inUpperLeftCove = 1.0 - smoothstep(4.5, 12.5, length(p - vec2(-36.5, -30.2)));
        float inEastWfCove = 1.0 - smoothstep(5.5, 14.5, length(p - vec2(44.5, -15.2)));
        // Properly bounded tidal gully beneath the Crystal Beach footbridge (Z in [-28, -6])
        float inTidalGully = (1.0 - smoothstep(2.0, 7.5, abs(p.x + 46.0)))
          * smoothstep(-28.0, -23.0, p.y) * (1.0 - smoothstep(-10.0, -5.0, p.y));

        // Crystal Beach crescent bay shallow turquoise cove centered at (-86.0, -31.5)
        vec2 cbRel = p - vec2(-86.0, -31.5);
        float cbR = length(cbRel);
        float cbTheta = atan(cbRel.y, cbRel.x);
        float cbShoreR = 17.6
          + exp(-pow((cbTheta + 0.55) / 1.15, 2.0)) * 2.2
          + sin(cbTheta * 2.0 + 0.4) * 1.15
          + cos(cbTheta * 3.0 - 0.6) * 0.55;
        float inCrystalBay = 1.0 - smoothstep(cbShoreR - 14.0, cbShoreR + 6.0, abs(cbR - cbShoreR * 0.55));
        float cbShallow = (1.0 - smoothstep(6.0, 29.0, cbR)) * 0.96;

        float distFromHarbourShore = max(0.0, p.y - 11.4);
        float harbourShallow = (1.0 - smoothstep(0.0, 32.0, distFromHarbourShore)) * (1.0 - smoothstep(32.0, 58.0, abs(p.x)));
        float brShallow = (1.0 - smoothstep(10.0, 34.0, length(p - vec2(74.0, -4.0)))) * 0.94;
        float spShallow = (1.0 - smoothstep(8.0, 32.0, length(p - vec2(108.0, 18.0)))) * 0.96;

        // Shallow turquoise halos around offshore sea-stacks!
        float dStackMin = 999.0;
        dStackMin = min(dStackMin, length(p - vec2(-31.5, 31.0)) - 7.5);
        dStackMin = min(dStackMin, length(p - vec2(-109.0, -18.5)) - 8.6);
        dStackMin = min(dStackMin, length(p - vec2(-128.0, -96.0)) - 9.2);
        dStackMin = min(dStackMin, length(p - vec2(-124.5, -72.0)) - 8.0);
        dStackMin = min(dStackMin, length(p - vec2(-116.5, -121.0)) - 9.6);
        dStackMin = min(dStackMin, length(p - vec2(-72.0, -158.0)) - 10.5);
        dStackMin = min(dStackMin, length(p - vec2(-34.0, -194.0)) - 9.0);
        dStackMin = min(dStackMin, length(p - vec2(24.0, -198.0)) - 11.0);
        dStackMin = min(dStackMin, length(p - vec2(84.0, -172.0)) - 9.4);
        dStackMin = min(dStackMin, length(p - vec2(132.0, -144.0)) - 8.8);
        dStackMin = min(dStackMin, length(p - vec2(176.0, -92.0)) - 9.5);
        dStackMin = min(dStackMin, length(p - vec2(162.0, -44.0)) - 8.2);
        dStackMin = min(dStackMin, length(p - vec2(146.0, 34.0)) - 7.8);
        dStackMin = min(dStackMin, length(p - vec2(46.0, 36.0)) - 7.2);
        dStackMin = min(dStackMin, length(p - vec2(-78.0, 22.0)) - 8.4);
        float stackShallow = (1.0 - smoothstep(0.0, 14.0, max(0.0, dStackMin))) * 0.86;

        float shallowMask = max(
          max(max(coastShallow360, stackShallow), max(inLagoon * 0.98, max(inUpperLeftCove * 0.92, inEastWfCove * 0.94))),
          max(max(harbourShallow, max(brShallow, spShallow)), max(inTidalGully * 0.85, max(cbShallow, inCrystalBay * 0.82)))
        );

        vec3 col = mix(uMidColor, uDeepColor, deepMask);
        col = mix(col, uShallowColor, shallowMask * (0.76 + 0.20 * ripple));

        // Subtle underwater sand ripples & coral silhouettes in mid/shallow zones
        float sandRipple = sin(p.x * 1.4 + p.y * 1.1 + n1 * 2.2) * 0.5 + 0.5;
        col = mix(col, vec3(0.56, 0.94, 0.88), sandRipple * shallowMask * 0.16);
        float reef = smoothstep(0.54, 0.78, fbm(p * 0.14 + vec2(3.1, -1.7)));
        col = mix(col, vec3(0.06, 0.34, 0.46), reef * shallowMask * 0.24);

        // Shimmering sunlit caustics visible in shallow bays, coves & lagoon
        float caustic = pow(max(0.0, 1.0 - abs(n1 - n2) * 3.6), 2.7);
        col += vec3(0.64, 0.99, 1.0) * caustic * shallowMask * 0.50;

        // Animated white foam/surf around the ENTIRE 360-degree coastline, beaches, headlands & sea-stacks!
        float ax = abs(p.x);
        float shoreZ = 11.6
          - exp(-pow((ax - 22.0) / 6.5, 2.0)) * 1.5
          - max(0.0, (ax - 27.5) * 0.55);
        float shoreLine = abs(p.y - shoreZ) + smoothstep(29.0, 35.0, ax) * 8.0;
        float headL = abs(length((p - vec2(-35.5, 3.0)) * vec2(0.95, 0.82)) - 6.8);
        float headR = abs(length((p - vec2(35.0, 3.0)) * vec2(1.0, 0.85)) - 6.2);
        float wfBase = length(p - vec2(41.5, -23.6)) - 3.6;
        float lagoonRim = abs(length((p - vec2(0.0, -17.0)) * vec2(0.92, 1.85)) - 8.2);
        float brHeadFoam = abs(length((p - vec2(77.5, -13.0)) * vec2(0.76, 1.08)) - 13.8);
        float brCoveFoam = abs(length((p - vec2(60.4, -0.2)) * vec2(0.92, 1.25)) - 5.2);
        float spHeadFoam = abs(length((p - vec2(99.5, 13.0)) * vec2(0.90, 0.95)) - 10.6);

        float cbArcMask = smoothstep(-2.45, -2.05, cbTheta) * (1.0 - smoothstep(0.85, 1.25, cbTheta));
        float cbShoreLine = abs(cbR - cbShoreR) + (1.0 - cbArcMask) * 14.0;
        float cbSwHead = abs(length((p - vec2(-81.0, -9.5)) * vec2(0.76, 1.05)) - 8.6);
        float cbNwHead = abs(length((p - vec2(-110.5, -44.5)) * vec2(0.88, 0.96)) - 8.2);
        float cbWf1 = length(p - vec2(-77.2, -14.2)) - 3.0;
        float cbWf2 = length(p - vec2(-88.5, -11.0)) - 2.8;

        // 360-degree outer island shoreline foam (islandM ≈ 1.06 is the waterline!)
        float outerCoastDist = abs(islandM - 1.06) * 42.0;

        float dCoastHarbour = min(min(shoreLine, min(headL, headR)), min(abs(wfBase), lagoonRim));
        float dCoastCB = min(min(cbShoreLine, cbSwHead), cbNwHead);
        float dCoast = min(min(dCoastHarbour, dCoastCB), min(min(brHeadFoam, brCoveFoam), spHeadFoam));
        dCoast = min(dCoast, min(outerCoastDist, abs(dStackMin)));

        float waveCrest = sin(dCoast * 2.2 - uTime * 2.3 + n2 * 4.0) * 0.5 + 0.5;
        float foamEdge = (1.0 - smoothstep(0.0, 2.8, dCoast)) * smoothstep(0.24, 0.72, n2 + 0.24);
        float foamBand = smoothstep(1.4, 3.0, dCoast) * (1.0 - smoothstep(3.0, 5.8, dCoast)) * pow(waveCrest, 2.6) * 0.58;
        float wfFoam = (1.0 - smoothstep(0.0, 3.8, max(0.0, wfBase))) * 0.78
          + (1.0 - smoothstep(0.0, 3.4, max(0.0, cbWf1))) * 0.76
          + (1.0 - smoothstep(0.0, 3.2, max(0.0, cbWf2))) * 0.72;

        // Subtle wind-driven whitecap swells in outer deep ocean
        float whitecap = smoothstep(0.74, 0.89, ripple) * deepMask * 0.26;

        float foam = clamp(foamEdge * 0.88 + foamBand + wfFoam + whitecap, 0.0, 0.94);
        col = mix(col, uFoamColor, foam);

        // Fresnel tropical sky reflection (inherits uHorizonColor warmth at golden hour!)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 skyRefl = mix(uHorizonColor, vec3(1.0, 0.93, 0.78), 0.28);
        col = mix(col, skyRefl, fresnel * 0.44);

        // Sunlit specular sparkle & golden reflection ribbon
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 72.0);
        float glint = pow(max(dot(N, H), 0.0), 210.0) * smoothstep(0.38, 0.74, n2);
        col += vec3(1.0, 0.90, 0.68) * (spec * 0.55 + glint * 1.40);

        // Seamless far ocean-to-horizon atmospheric blend (zero square edges!)
        float horizonFade = smoothstep(360.0, 860.0, length(p - vec2(10.0, -64.0)));
        col = mix(col, uHorizonColor, horizonFade * 0.94);

        // Crystal-clear shallow water transparency (lets 3D sandy seabed, coral reefs & submerged rocks shine through!)
        float waterAlpha = clamp(mix(0.96, 0.56, shallowMask) + foam * 0.34 + fresnel * 0.14, 0.52, 0.99);
        gl_FragColor = vec4(col, waterAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createHarbourSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x1464bd) },
      uMidSky: { value: new THREE.Color(0x4eb0ec) },
      uHorizon: { value: new THREE.Color(0xbce8fa) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.56, -0.68).normalize() },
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
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float sHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float sNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x),
          mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.78, h));

        // Soft wispy tropical cumulus clouds painted across the sky dome
        vec2 cloudUv = d.xz / (max(d.y, 0.08) + 0.16) * 1.45;
        float c1 = sNoise(cloudUv * 1.8) * 0.6 + sNoise(cloudUv * 4.1) * 0.4;
        float cloudMask = smoothstep(0.54, 0.80, c1) * smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.42, 0.78, h));
        col = mix(col, vec3(0.98, 0.99, 1.0), cloudMask * 0.48);

        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.91, 0.68) * pow(sunDot, 12.0) * 0.38;
        col += vec3(1.0, 0.98, 0.90) * pow(sunDot, 180.0) * 0.85;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

const cachedHarbourTextures = new Map<string, THREE.Texture>();

function getCachedPbrTexture(url: string): THREE.Texture {
  let base = cachedHarbourTextures.get(url);
  if (!base) {
    const loader = new THREE.TextureLoader();
    base = loader.load(url);
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 8;
    cachedHarbourTextures.set(url, base);
  }
  return base;
}

/** Kick off background decoding of the 4 Harbour PBR textures during boot. */
export function preloadHarbourPbrTextures(): void {
  getCachedPbrTexture('assets/harbour/tex_plaza_stone.png');
  getCachedPbrTexture('assets/harbour/tex_teak_planks.png');
  getCachedPbrTexture('assets/harbour/tex_thatch_roof.png');
  getCachedPbrTexture('assets/harbour/tex_coastal_stone.png');
}

function loadTiledPbrTexture(
  url: string,
  rx: number,
  ry: number
): THREE.Texture {
  const base = getCachedPbrTexture(url);
  const t = base.clone();
  t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

export function tagHarbourWalkable(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.harbourWalkable = true;
    }
  });
}

export function tagHarbourInteractable(obj: THREE.Object3D, interactId: string): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.harbourInteractId = interactId;
    }
  });
}

function createCoastalFlagstoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Warm sandy-earth mortar base with subtle mossy undertones
  ctx.fillStyle = '#9c8a6c';
  ctx.fillRect(0, 0, 512, 512);

  // Irregular organic natural limestone/sandstone slabs (path.png style!)
  const tones = ['#e3d4b8', '#d7c5a5', '#cbb796', '#e8dcc4', '#d2be9d', '#c3af90'];
  const grid = 6;
  const cell = 512 / grid;
  for (let r = -1; r <= grid; r++) {
    for (let col = -1; col <= grid; col++) {
      const h1 = Math.abs((Math.sin((r * 17 + col * 31) * 12.9898) * 43758.5453) % 1);
      const h2 = Math.abs((Math.sin((r * 29 + col * 13) * 78.233) * 43758.5453) % 1);
      const cx = (col + 0.5 + (h1 - 0.5) * 0.28) * cell;
      const cy = (r + 0.5 + (h2 - 0.5) * 0.28) * cell;
      const rx = cell * (0.40 + h1 * 0.14);
      const ry = cell * (0.38 + h2 * 0.14);

      ctx.beginPath();
      const verts = 7;
      for (let v = 0; v < verts; v++) {
        const ang = (v / verts) * Math.PI * 2 + h1 * 0.7;
        const radMod = 0.84 + Math.abs((Math.sin((r * 7 + col * 11 + v * 19) * 33.1) * 43758.5) % 1) * 0.24;
        const vx = cx + Math.cos(ang) * rx * radMod;
        const vy = cy + Math.sin(ang) * ry * radMod;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fillStyle = tones[Math.floor((h1 + h2) * 10) % tones.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(84, 70, 52, 0.52)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }
  }

  // Embedded small pebbles & coastal sand grit in crevices
  for (let i = 0; i < 420; i++) {
    const px = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 71.17) * 43758.5453) % 1) * 512;
    const rad = 1.6 + (i % 4) * 0.85;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 118, 96, 0.35)' : i % 3 === 1 ? 'rgba(246, 236, 214, 0.22)' : 'rgba(92, 108, 68, 0.18)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createForestSoilPathTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Warm packed tropical rainforest earth trail (Reference 3 #12 & Reference 4 #3)
  ctx.fillStyle = '#9c7852';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker soil mottling & sunlit sandy patches
  for (let i = 0; i < 480; i++) {
    const px = Math.abs((Math.sin(i * 17.31) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 43.17) * 43758.5453) % 1) * 512;
    const rad = 10 + (i % 7) * 5.5;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(110, 78, 46, 0.24)'
        : i % 3 === 1
          ? 'rgba(196, 162, 114, 0.22)'
          : 'rgba(72, 92, 42, 0.14)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scattered small pebbles & fallen brown forest leaves along trail edges
  for (let i = 0; i < 520; i++) {
    const px = Math.abs((Math.sin(i * 29.71) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 89.13) * 43758.5453) % 1) * 512;
    const rad = 1.8 + (i % 4) * 1.1;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(128, 118, 102, 0.55)'
        : i % 4 === 1
          ? 'rgba(116, 68, 30, 0.45)'
          : i % 4 === 2
            ? 'rgba(218, 192, 146, 0.32)'
            : 'rgba(64, 44, 24, 0.36)';
    ctx.beginPath();
    ctx.ellipse(px, py, rad * 1.35, rad * 0.85, (i * 0.7) % Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function createHarbourMaterialPalette(tex: HarbourTextures): HarbourMaterialPalette {
  const plazaTex = loadTiledPbrTexture('assets/harbour/tex_plaza_stone.png', 10, 4);
  const coastalFlagstoneTex = createCoastalFlagstoneTexture();
  const forestSoilTex = createForestSoilPathTexture();
  const interiorTex = createInteriorTileTexture();
  const compassTex = createCompassMedallionTexture();
  const radialPlazaTex = createRadialPlazaTexture();
  const bannerTex = createParadiseBannerTexture();
  const lifeSavingTex = createTextSignTexture('LIFE SAVING', 'EQUIPMENT', {
    bg: '#b61e1c',
    accent: '#ffffff',
    width: 256,
    height: 192,
  });
  const boardingSignTex = createTextSignTexture('BOARDING', 'PARADISE ISLAND PIER', {
    bg: '#104698',
    accent: '#ffe27a',
    width: 384,
    height: 128,
  });
  const dockWoodTex = loadTiledPbrTexture('assets/harbour/tex_teak_planks.png', 4, 8);
  const darkWoodTex = loadTiledPbrTexture('assets/harbour/tex_teak_planks.png', 2, 2);
  const thatchTex = loadTiledPbrTexture('assets/harbour/tex_thatch_roof.png', 5, 2.5);
  const stoneTex = loadTiledPbrTexture('assets/harbour/tex_coastal_stone.png', 2.5, 2);
  const sandTex = tileCopy(tex.sandTex, 8, 8);
  const grassTex = tileCopy(tex.grassTex, 10, 10);

  const disposableTextures: THREE.Texture[] = [
    plazaTex,
    coastalFlagstoneTex,
    forestSoilTex,
    interiorTex,
    compassTex,
    radialPlazaTex,
    bannerTex,
    lifeSavingTex,
    boardingSignTex,
    dockWoodTex,
    darkWoodTex,
    thatchTex,
    stoneTex,
    sandTex,
    grassTex,
  ];

  const plazaStone = new THREE.MeshStandardMaterial({
    map: plazaTex,
    bumpMap: plazaTex,
    bumpScale: 0.035,
    color: 0xf4e8d6,
    roughness: 0.76,
    metalness: 0.04,
  });
  const coastalPathStone = new THREE.MeshStandardMaterial({
    map: coastalFlagstoneTex,
    bumpMap: coastalFlagstoneTex,
    bumpScale: 0.048,
    color: 0xf2e6d2,
    roughness: 0.82,
    metalness: 0.03,
  });
  const forestSoilPath = new THREE.MeshStandardMaterial({
    map: forestSoilTex,
    bumpMap: forestSoilTex,
    bumpScale: 0.052,
    color: 0xe6d2b6,
    roughness: 0.90,
    metalness: 0.02,
  });
  const interiorTile = new THREE.MeshStandardMaterial({
    map: interiorTex,
    roughness: 0.28,
    metalness: 0.08,
  });
  const dockTimber = new THREE.MeshStandardMaterial({
    map: dockWoodTex,
    bumpMap: dockWoodTex,
    bumpScale: 0.04,
    color: 0xe6c8a4,
    roughness: 0.74,
    metalness: 0.04,
  });
  const darkTeak = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    bumpMap: darkWoodTex,
    bumpScale: 0.03,
    color: 0x6e4324,
    roughness: 0.58,
    metalness: 0.06,
  });
  const warmTimber = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    bumpMap: darkWoodTex,
    bumpScale: 0.025,
    color: 0xb97f4c,
    roughness: 0.62,
    metalness: 0.05,
  });
  const stonePillar = new THREE.MeshStandardMaterial({
    map: stoneTex,
    bumpMap: stoneTex,
    bumpScale: 0.05,
    color: 0xded0bc,
    roughness: 0.86,
    metalness: 0.03,
  });
  const thatchRoof = new THREE.MeshStandardMaterial({
    map: thatchTex,
    bumpMap: thatchTex,
    bumpScale: 0.08,
    color: 0xebd19c,
    roughness: 0.92,
    metalness: 0.02,
  });
  const brassMetal = new THREE.MeshStandardMaterial({
    color: 0xe0b24e,
    roughness: 0.24,
    metalness: 0.88,
  });
  const bronzeMetal = new THREE.MeshStandardMaterial({
    color: 0x543f2a,
    roughness: 0.34,
    metalness: 0.78,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x2c323a,
    roughness: 0.44,
    metalness: 0.82,
  });
  const chromeMetal = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.22,
    metalness: 0.88,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xcab082,
    roughness: 0.95,
    metalness: 0.0,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6f2ff,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.55,
    transparent: true,
    opacity: 0.52,
  });
  const creamFabric = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    roughness: 0.88,
    metalness: 0.02,
  });
  const navyFabric = new THREE.MeshStandardMaterial({
    color: 0x1b3f7a,
    roughness: 0.78,
    metalness: 0.05,
  });
  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xb66748,
    roughness: 0.84,
    metalness: 0.04,
  });
  const warmLampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: 0xffb84d,
    emissiveIntensity: 1.55,
    roughness: 0.3,
  });
  const lifeRingOrange = new THREE.MeshStandardMaterial({
    color: 0xe85324,
    roughness: 0.55,
    metalness: 0.04,
  });
  const lifeRingWhite = new THREE.MeshStandardMaterial({
    color: 0xf6f8fa,
    roughness: 0.5,
    metalness: 0.04,
  });
  const safetyRed = new THREE.MeshStandardMaterial({
    color: 0xb82420,
    roughness: 0.55,
    metalness: 0.1,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    color: 0xf8ebd0,
    roughness: 0.92,
    metalness: 0.02,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    bumpMap: stoneTex,
    bumpScale: 0.075,
    color: 0x877d73,
    roughness: 0.92,
    metalness: 0.04,
  });
  const mossRockMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    bumpMap: stoneTex,
    bumpScale: 0.06,
    color: 0x5c754d,
    roughness: 0.94,
    metalness: 0.02,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    color: 0x56943c,
    roughness: 0.88,
    metalness: 0.02,
  });
  const bannerBlueMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const compassInlayMat = new THREE.MeshStandardMaterial({
    map: compassTex,
    roughness: 0.56,
    metalness: 0.12,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const radialPlazaMat = new THREE.MeshStandardMaterial({
    map: radialPlazaTex,
    roughness: 0.72,
    metalness: 0.04,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
function createPalmBarkTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#73563c';
  ctx.fillRect(0, 0, 256, 512);
  // Ringed horizontal palm trunk scars with organic tonal variation
  const rings = 22;
  const rh = 512 / rings;
  for (let i = 0; i < rings; i++) {
    const y = i * rh;
    const shade = (i % 3) * 8;
    ctx.fillStyle = `rgb(${112 + shade}, ${84 + shade}, ${58 + Math.round(shade * 0.7)})`;
    ctx.fillRect(0, y, 256, rh);
    // Dark recessed scar line
    ctx.fillStyle = 'rgba(42, 26, 14, 0.55)';
    ctx.fillRect(0, y, 256, 3.2);
    // Sunlit ridge highlight below scar
    ctx.fillStyle = 'rgba(182, 148, 110, 0.34)';
    ctx.fillRect(0, y + 3.2, 256, 2.5);
  }
  // Vertical fibrous bark streaks
  for (let i = 0; i < 420; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 256;
    const y = Math.abs((Math.sin(i * 71.17) * 43758.5453) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(45,30,18,0.22)' : 'rgba(175,146,112,0.16)';
    ctx.fillRect(x, y, 2, 14);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function createPalmFrondTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Central golden-green rachis spine running from bottom (y=505) to tip (y=10)
  const spineGrad = ctx.createLinearGradient(256, 505, 256, 10);
  spineGrad.addColorStop(0, '#6e8f2c');
  spineGrad.addColorStop(0.55, '#598d2b');
  spineGrad.addColorStop(1, '#84b83a');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 505);
  ctx.lineTo(256, 14);
  ctx.stroke();

  // Lush overlapping feathered tropical leaflets on both sides of the spine
  const pairs = 28;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const y = 480 - t * 452;
    const env = Math.sin(Math.pow(t, 0.68) * Math.PI * 0.94 + 0.12);
    const len = 62 + env * 194;
    const leafW = 19 + (1 - t) * 11;
    const sweep = 24 + t * 56;

    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(256, y, 256 + side * len, y - sweep);
      grad.addColorStop(0, '#1e5c20');
      grad.addColorStop(0.42, '#2f8229');
      grad.addColorStop(0.8, '#4fa632');
      grad.addColorStop(1, '#84c840');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(256, y + leafW * 0.45);
      ctx.quadraticCurveTo(
        256 + side * len * 0.5,
        y - sweep * 0.4 - leafW * 0.65,
        256 + side * len,
        y - sweep
      );
      ctx.quadraticCurveTo(
        256 + side * len * 0.48,
        y - sweep * 0.3 + leafW * 0.85,
        256,
        y - leafW * 0.45
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTropicalFoliageSurfaceTexture(baseHex: string, lightHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Overlapping painted glossy broadleaf canopy texture
  for (let i = 0; i < 160; i++) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 256;
    const y = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 256;
    const ang = ((i * 1.618) % 1) * Math.PI * 2;
    const rx = 12 + (i % 5) * 3.5;
    const ry = 6 + (i % 4) * 2.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = i % 3 === 0 ? lightHex : i % 3 === 1 ? baseHex : '#1b4e1e';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 232, 118, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, 0);
    ctx.lineTo(rx * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createLeafClusterCardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Fan of 7 glossy tropical broadleaf foliage blades
  const leaves = [
    [-0.95, 0.78],
    [-0.62, 0.92],
    [-0.28, 1.0],
    [0.0, 1.05],
    [0.28, 1.0],
    [0.62, 0.92],
    [0.95, 0.78],
  ];
  for (let i = 0; i < leaves.length; i++) {
    const [ang, sc] = leaves[i];
    ctx.save();
    ctx.translate(128, 232);
    ctx.rotate(ang);
    const len = 148 * sc;
    const w = 34 * sc;
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, '#1a4c1d');
    g.addColorStop(0.5, i % 2 === 0 ? '#2f7a2c' : '#3d8f32');
    g.addColorStop(1, '#6cb83e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-w, -len * 0.32, -w * 0.8, -len * 0.78, 0, -len);
    ctx.bezierCurveTo(w * 0.8, -len * 0.78, w, -len * 0.32, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(182, 230, 110, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, -len * 0.86);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHibiscusFlowerClusterTexture(petalMain: string, petalLight: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const drawBloom = (cx: number, cy: number, radius: number, rot: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    // 5 lush overlapping hibiscus petals
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI * 2) / 5);
      const grad = ctx.createRadialGradient(0, -radius * 0.25, 2, 0, -radius * 0.55, radius);
      grad.addColorStop(0, '#7c1028');
      grad.addColorStop(0.28, petalMain);
      grad.addColorStop(1, petalLight);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.65, -radius * 0.35, -radius * 0.55, -radius * 1.05, 0, -radius);
      ctx.bezierCurveTo(radius * 0.55, -radius * 1.05, radius * 0.65, -radius * 0.35, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Golden stamen center
    ctx.fillStyle = '#ffe268';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBloom(128, 110, 56, 0.2);
  drawBloom(74, 158, 44, -0.5);
  drawBloom(180, 154, 46, 0.8);
  drawBloom(128, 178, 38, 1.3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTerrainDetailTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 256;
    const y = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 256;
    const v = 212 + (i % 40);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 30);
  return tex;
}

  const palmBarkTex = createPalmBarkTexture();
  const palmFrondTex = createPalmFrondTexture();
  const bushSurfaceTex = createTropicalFoliageSurfaceTexture('#246a28', '#459634');
  const bushLimeTex = createTropicalFoliageSurfaceTexture('#378430', '#68b642');
  const leafCardTex = createLeafClusterCardTexture();
  const flowerCardTextures = [
    createHibiscusFlowerClusterTexture('#e62e78', '#ff80b5'), // Pink bougainvillea
    createHibiscusFlowerClusterTexture('#cf1e36', '#ff6472'), // Crimson hibiscus
    createHibiscusFlowerClusterTexture('#e8a318', '#ffe46b'), // Golden yellow ixora
    createHibiscusFlowerClusterTexture('#eb5528', '#ffa36c'), // Coral-orange tropical bloom
  ];
  const terrainDetailTex = createTerrainDetailTexture();

  disposableTextures.push(
    palmBarkTex,
    palmFrondTex,
    bushSurfaceTex,
    bushLimeTex,
    leafCardTex,
    terrainDetailTex,
    ...flowerCardTextures
  );

  const palmBarkMat = new THREE.MeshStandardMaterial({
    map: palmBarkTex,
    bumpMap: palmBarkTex,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.02,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.38,
    roughness: 0.56,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const tropicalBushMat = new THREE.MeshStandardMaterial({
    map: bushSurfaceTex,
    bumpMap: bushSurfaceTex,
    bumpScale: 0.045,
    roughness: 0.72,
    metalness: 0.02,
  });
  const tropicalBushLimeMat = new THREE.MeshStandardMaterial({
    map: bushLimeTex,
    bumpMap: bushLimeTex,
    bumpScale: 0.045,
    roughness: 0.68,
    metalness: 0.02,
  });
  const leafClusterCardMat = new THREE.MeshStandardMaterial({
    map: leafCardTex,
    alphaTest: 0.42,
    roughness: 0.58,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const flowerCardMats = flowerCardTextures.map(
    (ft) =>
      new THREE.MeshStandardMaterial({
        map: ft,
        alphaTest: 0.42,
        roughness: 0.52,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
  );

  const lifeSavingBoxMat = new THREE.MeshStandardMaterial({
    map: lifeSavingTex,
    roughness: 0.48,
    metalness: 0.08,
  });
  const boardingSignMat = new THREE.MeshStandardMaterial({
    map: boardingSignTex,
    roughness: 0.42,
    metalness: 0.06,
  });
  const oceanMat = createHarbourOceanShader();
  const skyMat = createHarbourSkyShader();

  const allMats: THREE.Material[] = [
    plazaStone,
    coastalPathStone,
    forestSoilPath,
    interiorTile,
    dockTimber,
    darkTeak,
    warmTimber,
    stonePillar,
    thatchRoof,
    brassMetal,
    bronzeMetal,
    darkIron,
    chromeMetal,
    ropeMat,
    glassMat,
    creamFabric,
    navyFabric,
    terracotta,
    warmLampGlow,
    lifeRingOrange,
    lifeRingWhite,
    safetyRed,
    sandMat,
    cliffMat,
    mossRockMat,
    grassMat,
    bannerBlueMat,
    compassInlayMat,
    radialPlazaMat,
    lifeSavingBoxMat,
    boardingSignMat,
    palmBarkMat,
    palmFrondMat,
    tropicalBushMat,
    tropicalBushLimeMat,
    leafClusterCardMat,
    ...flowerCardMats,
    oceanMat,
    skyMat,
  ];

  return {
    plazaStone,
    coastalPathStone,
    forestSoilPath,
    interiorTile,
    dockTimber,
    darkTeak,
    warmTimber,
    stonePillar,
    thatchRoof,
    brassMetal,
    bronzeMetal,
    darkIron,
    chromeMetal,
    ropeMat,
    glassMat,
    creamFabric,
    navyFabric,
    terracotta,
    warmLampGlow,
    lifeRingOrange,
    lifeRingWhite,
    safetyRed,
    sandMat,
    cliffMat,
    mossRockMat,
    grassMat,
    bannerBlueMat,
    compassInlayMat,
    radialPlazaMat,
    lifeSavingBoxMat,
    boardingSignMat,
    palmBarkMat,
    palmFrondMat,
    tropicalBushMat,
    tropicalBushLimeMat,
    leafClusterCardMat,
    flowerCardMats,
    terrainDetailTex,
    oceanMat,
    skyMat,
    dispose() {
      for (const t of disposableTextures) t.dispose();
      for (const m of allMats) m.dispose();
    },
  };
}
