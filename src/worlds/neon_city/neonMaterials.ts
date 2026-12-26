import * as THREE from 'three';
import type {
  NeonCityBoxCollider,
  NeonCityCircleCollider,
  NeonCityInteractable,
  NeonCityPlayableTextures,
} from './neonTypes';

export interface NeonCityMaterialPalette {
  asphaltMat: THREE.MeshStandardMaterial;
  sidewalkMat: THREE.MeshStandardMaterial;
  plazaTileMat: THREE.MeshStandardMaterial;
  seawallMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  woodDeckMat: THREE.MeshStandardMaterial;
  glassTowerCyanMat: THREE.MeshStandardMaterial;
  glassTowerVioletMat: THREE.MeshStandardMaterial;
  glassTowerWarmMat: THREE.MeshStandardMaterial;
  modernFacadeMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  silverSteelMat: THREE.MeshStandardMaterial;
  whiteRibMat: THREE.MeshStandardMaterial;
  glassClearMat: THREE.MeshStandardMaterial;
  glassFloorMat: THREE.MeshStandardMaterial;
  neonCyanMat: THREE.MeshStandardMaterial;
  neonMagentaMat: THREE.MeshStandardMaterial;
  neonVioletMat: THREE.MeshStandardMaterial;
  neonBlueMat: THREE.MeshStandardMaterial;
  neonGoldMat: THREE.MeshStandardMaterial;
  neonGreenMat: THREE.MeshStandardMaterial;
  neonPinkMat: THREE.MeshStandardMaterial;
  warmLampMat: THREE.MeshStandardMaterial;
  poolWaterMat: THREE.MeshStandardMaterial;
  kerbRedMat: THREE.MeshStandardMaterial;
  kerbWhiteMat: THREE.MeshStandardMaterial;
  palmTrunkMat: THREE.MeshStandardMaterial;
  palmFrondMat: THREE.MeshStandardMaterial;
  bloomTreePinkMat: THREE.MeshStandardMaterial;
  bloomTreeCyanMat: THREE.MeshStandardMaterial;
  sofaMat: THREE.MeshStandardMaterial;
  cushionMat: THREE.MeshStandardMaterial;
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

function createAsphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181e30';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 24 + (i % 18);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  return tex;
}

function createSidewalkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252d44';
  ctx.fillRect(0, 0, 256, 256);
  const step = 64;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#2e3854' : '#28314b';
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(92, 225, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col * step + 3, r * step + 3, step - 6, step - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  return tex;
}

function createNeonPlazaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#182240';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const rings = [242, 200, 152, 102, 54];
  const cols = ['#48e6ff', '#b86bff', '#48e6ff', '#ff64d8', '#48e6ff'];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, rings[i], 0, Math.PI * 2);
    ctx.strokeStyle = cols[i];
    ctx.lineWidth = i % 2 === 0 ? 6 : 3.5;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(72, 230, 255, 0.32)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54);
    ctx.lineTo(cx + Math.cos(a) * 242, cy + Math.sin(a) * 242);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp illuminated futuristic neon billboard / LED sign texture.
 */
export function createNeonSignTexture(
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
  grad.addColorStop(1, '#090e26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle LED scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = 0; y < 192; y += 8) {
    ctx.fillRect(0, y, 512, 2);
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 9;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = textHex;

  if (line3 && line2) {
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(line1, 256, 46, 464);
    ctx.fillText(line2, 256, 98, 464);
    ctx.fillStyle = borderHex;
    ctx.fillText(line3, 256, 148, 464);
  } else if (line2) {
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText(line1, 256, 68, 464);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#d4f6ff';
    ctx.fillText(line2, 256, 128, 464);
  } else {
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(line1, 256, 98, 464);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNeonCitySkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x060b24) },
      uMidSky: { value: new THREE.Color(0x162254) },
      uCityGlow: { value: new THREE.Color(0x302c78) },
      uHorizon: { value: new THREE.Color(0x213b70) },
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
        col = mix(col, uMidSky, smoothstep(0.14, 0.45, h));
        col = mix(col, uZenith, smoothstep(0.38, 0.86, h));

        float glowBand = exp(-h * 7.2);
        vec3 neonTint = mix(vec3(0.18, 0.62, 0.96), vec3(0.76, 0.28, 0.92), 0.5 + 0.5 * sin(d.x * 3.0 + uTime * 0.12));
        col += neonTint * glowBand * 0.26;

        vec3 cell = floor(d * 210.0);
        float rnd = hash31(cell);
        if (rnd > 0.992 && h > 0.14) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + rnd * 90.0);
          col += vec3(0.86, 0.95, 1.0) * smoothstep(0.14, 0.46, h) * twinkle * 0.88;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createNeonHarbourWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x04132e) },
      uMidColor: { value: new THREE.Color(0x092c60) },
      uShallowColor: { value: new THREE.Color(0x12629a) },
      uHorizonColor: { value: new THREE.Color(0x16244c) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.08 + wp.z * 0.06 + uTime * 1.4) * 0.09;
        float w2 = cos(wp.x * 0.14 - wp.z * 0.11 + uTime * 1.9) * 0.05;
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

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);

        vec2 uv1 = p * 0.09 + vec2(uTime * 0.08, -uTime * 0.06);
        vec2 uv2 = p * 0.18 + vec2(-uTime * 0.11, uTime * 0.09);
        float n1 = vnoise(uv1);
        float n2 = vnoise(uv2);
        float ripple = n1 * 0.56 + n2 * 0.44;

        vec3 N = normalize(vec3((n1 - 0.5) * 0.38, 1.0, (n2 - 0.5) * 0.38));
        vec3 V = normalize(cameraPosition - vWorldPos);

        float nearCity = 1.0 - smoothstep(60.0, 165.0, dist);
        float deepMask = smoothstep(105.0, 320.0, dist);
        vec3 col = mix(uMidColor, uDeepColor, deepMask);
        col = mix(col, uShallowColor, nearCity * (0.45 + 0.25 * ripple));

        // Shimmering cyan, magenta & warm amber city reflections
        float reflStreak = pow(ripple, 2.0) * nearCity;
        float m1 = 0.5 + 0.5 * sin(p.x * 0.08 + uTime * 0.9);
        float m2 = 0.5 + 0.5 * cos(p.y * 0.09 - uTime * 0.7);
        vec3 neonRefl = mix(
          mix(vec3(0.18, 0.88, 1.0), vec3(0.95, 0.30, 0.92), m1),
          vec3(1.0, 0.78, 0.38),
          m2 * 0.30
        );
        col += neonRefl * reflStreak * 0.65;

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        col = mix(col, vec3(0.18, 0.34, 0.64), fresnel * 0.46);

        float horizonFade = smoothstep(260.0, 520.0, dist);
        col = mix(col, uHorizonColor, horizonFade * 0.92);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createNeonCityMaterialPalette(
  textures: NeonCityPlayableTextures
): NeonCityMaterialPalette {
  const skyTex1 = tileTex(textures.skyscraperTex, 1.5, 3.0);
  const skyTex2 = tileTex(textures.skyscraperTex, 2.0, 3.5);
  const modTex = tileTex(textures.modernTex, 2.0, 2.0);
  const grassTiled = tileTex(textures.grassTex, 18, 18);
  const woodTiled = tileTex(textures.woodTex, 3, 2);

  return {
    asphaltMat: new THREE.MeshStandardMaterial({
      map: createAsphaltTexture(),
      roughness: 0.74,
      metalness: 0.14,
    }),
    sidewalkMat: new THREE.MeshStandardMaterial({
      map: createSidewalkTexture(),
      roughness: 0.56,
      metalness: 0.24,
    }),
    plazaTileMat: new THREE.MeshStandardMaterial({
      map: createNeonPlazaTexture(),
      roughness: 0.38,
      metalness: 0.35,
    }),
    seawallMat: new THREE.MeshStandardMaterial({
      color: 0x202a46,
      roughness: 0.68,
      metalness: 0.28,
    }),
    grassMat: new THREE.MeshStandardMaterial({
      map: grassTiled,
      color: 0x30b668,
      roughness: 0.86,
      metalness: 0.04,
    }),
    woodDeckMat: new THREE.MeshStandardMaterial({
      map: woodTiled,
      color: 0xb08460,
      roughness: 0.72,
      metalness: 0.08,
    }),
    glassTowerCyanMat: new THREE.MeshStandardMaterial({
      map: skyTex1,
      emissiveMap: skyTex1,
      color: 0x2a4e82,
      emissive: 0x2ca8f8,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.68,
    }),
    glassTowerVioletMat: new THREE.MeshStandardMaterial({
      map: skyTex1,
      emissiveMap: skyTex1,
      color: 0x352a68,
      emissive: 0x9848f8,
      emissiveIntensity: 0.54,
      roughness: 0.22,
      metalness: 0.68,
    }),
    glassTowerWarmMat: new THREE.MeshStandardMaterial({
      map: skyTex2,
      emissiveMap: skyTex2,
      color: 0x423a56,
      emissive: 0xffac48,
      emissiveIntensity: 0.52,
      roughness: 0.28,
      metalness: 0.56,
    }),
    modernFacadeMat: new THREE.MeshStandardMaterial({
      map: modTex,
      emissiveMap: modTex,
      color: 0x3e4c6e,
      emissive: 0x569ee8,
      emissiveIntensity: 0.36,
      roughness: 0.34,
      metalness: 0.46,
    }),
    darkSteelMat: new THREE.MeshStandardMaterial({
      color: 0x182038,
      roughness: 0.42,
      metalness: 0.72,
    }),
    silverSteelMat: new THREE.MeshStandardMaterial({
      color: 0x8ea6c8,
      roughness: 0.28,
      metalness: 0.76,
    }),
    whiteRibMat: new THREE.MeshStandardMaterial({
      color: 0xeaf4ff,
      roughness: 0.32,
      metalness: 0.28,
    }),
    glassClearMat: new THREE.MeshStandardMaterial({
      color: 0x76d8ff,
      emissive: 0x166898,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
      metalness: 0.35,
    }),
    glassFloorMat: new THREE.MeshStandardMaterial({
      color: 0x6ce8ff,
      emissive: 0x1a88c8,
      emissiveIntensity: 0.36,
      transparent: true,
      opacity: 0.55,
      roughness: 0.14,
      metalness: 0.28,
    }),
    neonCyanMat: new THREE.MeshStandardMaterial({
      color: 0x7ef2ff,
      emissive: 0x1cd4ff,
      emissiveIntensity: 1.42,
      roughness: 0.18,
    }),
    neonMagentaMat: new THREE.MeshStandardMaterial({
      color: 0xff82e6,
      emissive: 0xf42cc0,
      emissiveIntensity: 1.38,
      roughness: 0.18,
    }),
    neonVioletMat: new THREE.MeshStandardMaterial({
      color: 0xbc88ff,
      emissive: 0x823cf6,
      emissiveIntensity: 1.36,
      roughness: 0.2,
    }),
    neonBlueMat: new THREE.MeshStandardMaterial({
      color: 0x62a8ff,
      emissive: 0x2468ff,
      emissiveIntensity: 1.38,
      roughness: 0.2,
    }),
    neonGoldMat: new THREE.MeshStandardMaterial({
      color: 0xffe492,
      emissive: 0xf8a42c,
      emissiveIntensity: 1.32,
      roughness: 0.22,
    }),
    neonGreenMat: new THREE.MeshStandardMaterial({
      color: 0x7cffc8,
      emissive: 0x1ee28c,
      emissiveIntensity: 1.32,
      roughness: 0.2,
    }),
    neonPinkMat: new THREE.MeshStandardMaterial({
      color: 0xff9ec8,
      emissive: 0xff4694,
      emissiveIntensity: 1.36,
      roughness: 0.2,
    }),
    warmLampMat: new THREE.MeshStandardMaterial({
      color: 0xfff2cc,
      emissive: 0xffc668,
      emissiveIntensity: 1.48,
      roughness: 0.2,
    }),
    poolWaterMat: new THREE.MeshStandardMaterial({
      color: 0x2ae8ff,
      emissive: 0x12a4de,
      emissiveIntensity: 0.95,
      roughness: 0.14,
      metalness: 0.22,
    }),
    kerbRedMat: new THREE.MeshStandardMaterial({
      color: 0xe62e48,
      emissive: 0x6e0c1a,
      emissiveIntensity: 0.35,
      roughness: 0.48,
    }),
    kerbWhiteMat: new THREE.MeshStandardMaterial({
      color: 0xf2f6ff,
      roughness: 0.44,
    }),
    palmTrunkMat: new THREE.MeshStandardMaterial({
      color: 0x6e5440,
      roughness: 0.88,
    }),
    palmFrondMat: new THREE.MeshStandardMaterial({
      color: 0x26884c,
      emissive: 0x0a2e1a,
      emissiveIntensity: 0.22,
      roughness: 0.68,
      side: THREE.DoubleSide,
    }),
    bloomTreePinkMat: new THREE.MeshStandardMaterial({
      color: 0xe474f0,
      emissive: 0x9e2cc8,
      emissiveIntensity: 0.58,
      roughness: 0.55,
    }),
    bloomTreeCyanMat: new THREE.MeshStandardMaterial({
      color: 0x58e4ff,
      emissive: 0x1888cc,
      emissiveIntensity: 0.55,
      roughness: 0.55,
    }),
    sofaMat: new THREE.MeshStandardMaterial({
      color: 0x2a3352,
      roughness: 0.72,
      metalness: 0.14,
    }),
    cushionMat: new THREE.MeshStandardMaterial({
      color: 0xd6dff5,
      roughness: 0.68,
      metalness: 0.08,
    }),
    skyMat: createNeonCitySkyShader(),
    oceanMat: createNeonHarbourWaterShader(),
  };
}

// ==================== SHARED FUTURISTIC URBAN PROP BUILDERS ====================

export function addNeonSignBoard(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  line1: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  line2?: string,
  line3?: string
): THREE.Mesh {
  const tex = createNeonSignTexture(line1, bgHex, borderHex, textHex, line2, line3);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.92,
    roughness: 0.24,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), mat);
  board.position.set(x, y, z);
  board.rotation.y = rotY;
  parent.add(board);
  return board;
}

export function addCyberBench(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  interactables: NeonCityInteractable[],
  boxColliders: NeonCityBoxCollider[],
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  accentMat: THREE.Material = mats.neonCyanMat
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 0.78), mats.darkSteelMat);
  base.position.y = 0.21;
  base.userData.neonInteractId = id;
  g.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.12, 0.74), mats.cushionMat);
  seat.position.y = 0.46;
  seat.userData.neonInteractId = id;
  g.add(seat);

  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.07, 0.82), accentMat);
  glowStrip.position.y = 0.08;
  g.add(glowStrip);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.44, 0.10), mats.sofaMat);
  back.position.set(0, 0.72, -0.32);
  g.add(back);

  parent.add(g);

  const fwdX = Math.sin(rotY);
  const fwdZ = Math.cos(rotY);
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit',
    position: new THREE.Vector3(x + fwdX * 1.15, y, z + fwdZ * 1.15),
    radius: 2.3,
    seatPosition: new THREE.Vector3(x + fwdX * 0.06, y + 0.04, z + fwdZ * 0.06),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + fwdX * 1.35, y, z + fwdZ * 1.35),
  });

  if (y < 1.5 && y > -1.0) {
    const hw = Math.abs(Math.cos(rotY)) * 1.15 + Math.abs(Math.sin(rotY)) * 0.42;
    const hd = Math.abs(Math.sin(rotY)) * 1.15 + Math.abs(Math.cos(rotY)) * 0.42;
    boxColliders.push({
      id: `col_${id}`,
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
    });
  }
}

export function addCyberStreetlight(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  accentMat: THREE.Material = mats.neonCyanMat
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.4, 8), mats.darkSteelMat);
  pole.position.y = 2.7;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.5), mats.silverSteelMat);
  arm.position.set(0, 5.35, 0.65);
  g.add(arm);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.68), mats.warmLampMat);
  lamp.position.set(0, 5.28, 1.25);
  g.add(lamp);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 8), accentMat);
  ring.position.y = 3.2;
  g.add(ring);

  parent.add(g);
}

export function addUrbanPalmPlanter(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  circleColliders: NeonCityCircleCollider[] | null,
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  accentMat: THREE.Material = mats.neonCyanMat
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * scale, 1.25 * scale, 0.55, 10), mats.darkSteelMat);
  planter.position.y = 0.275;
  g.add(planter);

  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.12 * scale, 0.055, 6, 16), accentMat);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.52;
  g.add(trim);

  const trunkH = 4.2 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.24 * scale, trunkH, 7), mats.palmTrunkMat);
  trunk.position.y = 0.5 + trunkH * 0.5;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.58 * scale, 2.5 * scale, 4), mats.palmFrondMat);
    frond.position.set(Math.cos(a) * 1.15 * scale, 0.5 + trunkH - 0.15, Math.sin(a) * 1.15 * scale);
    frond.rotation.z = -Math.cos(a) * 1.18;
    frond.rotation.x = Math.sin(a) * 1.18;
    g.add(frond);
  }

  parent.add(g);
  if (circleColliders && y < 1.5 && y > -1.0) {
    circleColliders.push({ id: `palm_${Math.round(x)}_${Math.round(z)}`, x, z, radius: 1.25 * scale });
  }
}

export function addNeonSkyscraper(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  boxColliders: NeonCityBoxCollider[] | null,
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  withSpire = false
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = false;
  body.receiveShadow = true;
  g.add(body);

  // Corner glowing neon vertical fins
  const sw = 0.22;
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(sw, h * 0.98, sw), trimMat);
      strip.position.set(sx, h * 0.5, sz);
      g.add(strip);
    }
  }

  // Rooftop glowing crown bezel
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.42, d + 0.35), trimMat);
  crown.position.y = h + 0.21;
  g.add(crown);

  if (withSpire) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.22, d * 0.62), wallMat);
    tier.position.y = h + h * 0.11;
    g.add(tier);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, h * 0.28, 6), trimMat);
    spire.position.y = h + h * 0.22 + h * 0.14;
    g.add(spire);
  }

  parent.add(g);
  if (boxColliders) {
    boxColliders.push({
      id: `col_${id}`,
      minX: x - w * 0.5 - 0.3,
      maxX: x + w * 0.5 + 0.3,
      minZ: z - d * 0.5 - 0.3,
      maxZ: z + d * 0.5 + 0.3,
    });
  }
  return g;
}

export function addInfoKiosk(
  parent: THREE.Group,
  mats: NeonCityMaterialPalette,
  interactables: NeonCityInteractable[],
  circleColliders: NeonCityCircleCollider[],
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY = 0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.35, 10), mats.darkSteelMat);
  base.position.y = 0.175;
  g.add(base);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 0.26), mats.darkSteelMat);
  stand.position.y = 1.35;
  stand.userData.neonInteractId = id;
  g.add(stand);

  const screen = addNeonSignBoard(
    g,
    0,
    1.55,
    0.16,
    0.92,
    1.32,
    0,
    'NEON CITY',
    '#0b1d48',
    '#48e6ff',
    '#ffffff',
    'CITY GUIDE',
    'TAP / E'
  );
  screen.userData.neonInteractId = id;

  parent.add(g);

  const fwdX = Math.sin(rotY);
  const fwdZ = Math.cos(rotY);
  interactables.push({
    id,
    kind: 'info_kiosk',
    label,
    actionVerb: 'City Guide',
    position: new THREE.Vector3(x + fwdX * 1.4, y, z + fwdZ * 1.4),
    radius: 2.5,
  });
  if (y < 1.5 && y > -1.0) {
    circleColliders.push({ id: `col_${id}`, x, z, radius: 0.85 });
  }
}
