import * as THREE from 'three';
import type { MysteryForestPlayableTextures } from './forestTypes';

export interface MysteryForestMaterials {
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  plank: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  roofShingle: THREE.MeshStandardMaterial;
  mossyRock: THREE.MeshStandardMaterial;
  wetRock: THREE.MeshStandardMaterial;
  stonePath: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  warmWindowGlow: THREE.MeshStandardMaterial;
  crystalBlue: THREE.MeshStandardMaterial;
  crystalPurple: THREE.MeshStandardMaterial;
  crystalCyan: THREE.MeshStandardMaterial;
  gazeboGlass: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  bannerCloth: THREE.MeshStandardMaterial;
  foliageEmerald: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliagePurple: THREE.MeshStandardMaterial;
  mushStem: THREE.MeshStandardMaterial;
  mushCapPurple: THREE.MeshStandardMaterial;
  mushCapBlue: THREE.MeshStandardMaterial;
  mushCapOrange: THREE.MeshStandardMaterial;
  mushGillPurple: THREE.MeshStandardMaterial;
  mushGillBlue: THREE.MeshStandardMaterial;
  mushGillOrange: THREE.MeshStandardMaterial;
  entranceSignTex: THREE.CanvasTexture;
  villageSignTex: THREE.CanvasTexture;
  waterShader: THREE.ShaderMaterial;
  waterfallShader: THREE.ShaderMaterial;
  skyShader: THREE.ShaderMaterial;
  mistTex: THREE.CanvasTexture;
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

function createWoodenSignTexture(title: string, subtitle?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 144);
  grad.addColorStop(0, '#361f0e');
  grad.addColorStop(0.5, '#59361c');
  grad.addColorStop(1, '#2f1a0c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 144);

  // Subtle wood grain lines
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 14; y < 140; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(160, y + 4, 350, y - 4, 512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f5ca6d';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 128);

  ctx.strokeStyle = 'rgba(255, 228, 158, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 476, 108);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffb844';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fff1c8';
  ctx.font = subtitle ? 'bold 40px Georgia, serif' : 'bold 46px Georgia, serif';
  ctx.fillText(title, 256, subtitle ? 56 : 74, 456);

  if (subtitle) {
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffd996';
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText(subtitle, 256, 104, 440);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMushroomCapTexture(baseHex: string, rimHex: string, spotHex: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.68, baseHex);
  grad.addColorStop(1, rimHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const sx = ((i * 67 + 17) % 236) + 10;
    const sy = ((i * 53 + 29) % 192) + 18;
    const r = 4 + (i % 5) * 2.8;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, spotHex);
    g.addColorStop(0.6, spotHex);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftMistTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(215, 248, 255, 0.72)');
  g.addColorStop(0.45, 'rgba(180, 232, 250, 0.34)');
  g.addColorStop(1, 'rgba(160, 215, 245, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x0c1638) },
      uMidSky: { value: new THREE.Color(0x2c4276) },
      uHorizon: { value: new THREE.Color(0x7c689c) },
      uSunsetGold: { value: new THREE.Color(0xffb566) },
      uSunsetRose: { value: new THREE.Color(0xff7d96) },
      uSunDir: { value: new THREE.Vector3(0.65, 0.14, -0.74).normalize() },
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
      uniform vec3 uSunsetGold;
      uniform vec3 uSunsetRose;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.25, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.78, h));

        // Golden sunset glow over the NE horizon behind Forest Viewpoint
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += uSunsetRose * pow(sunDot, 2.8) * 0.34 * (1.0 - smoothstep(0.0, 0.42, h));
        col += uSunsetGold * pow(sunDot, 6.0) * 0.65;
        col += vec3(1.0, 0.94, 0.78) * pow(sunDot, 56.0) * 0.88;

        // Soft twilight stars overhead
        vec2 starUv = floor(d.xz / max(d.y + 0.22, 0.1) * 155.0);
        float star = step(0.9962, hash(starUv)) * smoothstep(0.22, 0.65, h);
        col += vec3(0.86, 0.93, 1.0) * star * 0.72;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createFlowingWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x52f8ff) },
      uMid: { value: new THREE.Color(0x16b6cc) },
      uDeep: { value: new THREE.Color(0x0b527c) },
      uFoam: { value: new THREE.Color(0xc8fbff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.22 + uTime * 2.1) * 0.045 + cos(wp.z * 0.26 - uTime * 1.7) * 0.04;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wave(vec2 p, float t) {
        return sin(p.x * 0.55 + t * 1.8) * cos(p.y * 0.52 - t * 1.45) * 0.5 + 0.5;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = wave(p * 0.85 + vec2(uTime * 0.75, -uTime * 0.55), uTime);
        float w2 = wave(p * 1.45 + vec2(-uTime * 0.62, uTime * 0.82), -uTime * 1.25);
        float caustic = pow(max(0.0, 1.0 - abs(w1 - w2) * 3.1), 2.8);

        float lakeGlow = 1.0 - smoothstep(4.0, 26.0, length(p - vec2(48.0, -8.0)));
        float poolGlow = 1.0 - smoothstep(3.0, 15.0, length(p - vec2(-46.0, -44.0)));
        float highlight = clamp(lakeGlow * 0.45 + poolGlow * 0.5, 0.0, 0.85);

        vec3 col = mix(uDeep, uMid, clamp(0.42 + w1 * 0.34 + highlight * 0.3, 0.0, 1.0));
        col = mix(col, uShallow, clamp(caustic * 0.68 + highlight * 0.32, 0.0, 1.0));
        col += uFoam * caustic * 0.36;

        // Warm golden lantern reflection sparkles
        float glint = smoothstep(0.84, 0.985, w1 * w2);
        col += vec3(1.0, 0.88, 0.58) * glint * 0.52;

        // Subtle flowing current foam streaks
        float streak = smoothstep(0.76, 0.95, sin(vUv.x * 18.0 + sin(vUv.y * 9.0 + uTime * 2.4)) * 0.5 + 0.5);
        col = mix(col, uFoam, streak * 0.14);

        gl_FragColor = vec4(col, 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createWaterfallCascadeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(0x6cf4ff) },
      uFoamColor: { value: new THREE.Color(0xecfeff) },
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
      uniform vec3 uFoamColor;
      varying vec2 vUv;

      void main() {
        float flow1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 4.5)) * 0.5 + 0.5;
        float flow2 = sin(vUv.x * 42.0 - vUv.y * 14.0 - uTime * 7.2) * 0.5 + 0.5;
        float streak = pow(flow1 * 0.55 + flow2 * 0.45, 1.6);

        float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float topFoam = smoothstep(0.82, 1.0, vUv.y);
        float bottomSplash = smoothstep(0.24, 0.0, vUv.y);

        vec3 col = mix(uTopColor, uFoamColor, clamp(streak * 0.72 + topFoam * 0.55 + bottomSplash * 0.75, 0.0, 1.0));
        float alpha = edgeFade * clamp(0.62 + streak * 0.34 + bottomSplash * 0.25, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createMysteryForestMaterials(
  textures: MysteryForestPlayableTextures
): MysteryForestMaterials {
  const disposableTextures: THREE.Texture[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const woodTex = trackTex(tileTex(textures.woodTex, 2, 2));
  const plankTex = trackTex(tileTex(textures.woodTex, 4, 1));
  const barkTex = trackTex(tileTex(textures.volcanicCliffTex, 3, 5));
  const cliffTex = trackTex(tileTex(textures.cliffTex, 3, 3));
  const stoneTex = trackTex(tileTex(textures.cliffTex, 5, 5));

  const entranceSignTex = trackTex(createWoodenSignTexture('MYSTERY FOREST', 'WHERE TREES WHISPER STORIES'));
  const villageSignTex = trackTex(createWoodenSignTexture('WOODEN COTTAGE VILLAGE'));
  const mistTex = trackTex(createSoftMistTexture());

  const purpleCapTex = trackTex(createMushroomCapTexture('#7d35df', '#cc6cff', '#f6dcff'));
  const blueCapTex = trackTex(createMushroomCapTexture('#1e78e8', '#52e8ff', '#dcfaff'));
  const orangeCapTex = trackTex(createMushroomCapTexture('#d95e1a', '#ffbe55', '#fff2cc'));

  const wood = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb68252, roughness: 0.78 })
  );
  const darkWood = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0x623d22, roughness: 0.86 })
  );
  const plank = trackMat(
    new THREE.MeshStandardMaterial({ map: plankTex, color: 0xc2905d, roughness: 0.76 })
  );
  const bark = trackMat(
    new THREE.MeshStandardMaterial({ map: barkTex, color: 0x573b26, roughness: 0.92 })
  );
  const roofShingle = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0x523726, roughness: 0.84 })
  );
  const mossyRock = trackMat(
    new THREE.MeshStandardMaterial({ map: cliffTex, color: 0x58665a, roughness: 0.88, flatShading: true })
  );
  const wetRock = trackMat(
    new THREE.MeshStandardMaterial({ map: cliffTex, color: 0x3a4d4c, roughness: 0.36, metalness: 0.08, flatShading: true })
  );
  const stonePath = trackMat(
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x9b9284, roughness: 0.84 })
  );
  const lanternGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d4,
      emissive: 0xffb844,
      emissiveIntensity: 2.35,
      roughness: 0.16,
    })
  );
  const warmWindowGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffa838,
      emissiveIntensity: 1.95,
      roughness: 0.22,
    })
  );
  const crystalBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ec8ff,
      emissive: 0x2692ff,
      emissiveIntensity: 1.95,
      roughness: 0.14,
      metalness: 0.15,
      flatShading: true,
    })
  );
  const crystalPurple = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc678ff,
      emissive: 0x9c42ff,
      emissiveIntensity: 1.9,
      roughness: 0.16,
      metalness: 0.14,
      flatShading: true,
    })
  );
  const crystalCyan = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x62fff2,
      emissive: 0x24d8e8,
      emissiveIntensity: 1.85,
      roughness: 0.15,
      metalness: 0.12,
      flatShading: true,
    })
  );
  const gazeboGlass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb6ecff,
      emissive: 0x56a8ff,
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide,
    })
  );
  const rope = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa48052, roughness: 0.92 })
  );
  const bannerCloth = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x234c3a, roughness: 0.85, side: THREE.DoubleSide })
  );
  const foliageEmerald = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a763a, roughness: 0.82 })
  );
  const foliageDeep = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c532e, roughness: 0.86 })
  );
  const foliagePurple = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b5be8,
      emissive: 0x4b1d84,
      emissiveIntensity: 0.48,
      roughness: 0.72,
    })
  );
  const mushStem = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xede0f8,
      emissive: 0x7248a8,
      emissiveIntensity: 0.24,
      roughness: 0.62,
    })
  );
  const mushCapPurple = trackMat(
    new THREE.MeshStandardMaterial({
      map: purpleCapTex,
      emissive: 0x9a44ff,
      emissiveIntensity: 1.02,
      roughness: 0.34,
    })
  );
  const mushCapBlue = trackMat(
    new THREE.MeshStandardMaterial({
      map: blueCapTex,
      emissive: 0x28b8ff,
      emissiveIntensity: 1.02,
      roughness: 0.34,
    })
  );
  const mushCapOrange = trackMat(
    new THREE.MeshStandardMaterial({
      map: orangeCapTex,
      emissive: 0xff8626,
      emissiveIntensity: 0.92,
      roughness: 0.36,
    })
  );
  const mushGillPurple = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4dcff,
      emissive: 0xb662ff,
      emissiveIntensity: 1.35,
      roughness: 0.4,
      side: THREE.DoubleSide,
    })
  );
  const mushGillBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcf8ff,
      emissive: 0x4cd8ff,
      emissiveIntensity: 1.35,
      roughness: 0.4,
      side: THREE.DoubleSide,
    })
  );
  const mushGillOrange = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d0,
      emissive: 0xff9c3e,
      emissiveIntensity: 1.25,
      roughness: 0.4,
      side: THREE.DoubleSide,
    })
  );

  const waterShader = trackMat(createFlowingWaterShader());
  const waterfallShader = trackMat(createWaterfallCascadeShader());
  const skyShader = trackMat(createSkyShader());

  return {
    wood,
    darkWood,
    plank,
    bark,
    roofShingle,
    mossyRock,
    wetRock,
    stonePath,
    lanternGlow,
    warmWindowGlow,
    crystalBlue,
    crystalPurple,
    crystalCyan,
    gazeboGlass,
    rope,
    bannerCloth,
    foliageEmerald,
    foliageDeep,
    foliagePurple,
    mushStem,
    mushCapPurple,
    mushCapBlue,
    mushCapOrange,
    mushGillPurple,
    mushGillBlue,
    mushGillOrange,
    entranceSignTex,
    villageSignTex,
    waterShader,
    waterfallShader,
    skyShader,
    mistTex,
    dispose() {
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTextures) t.dispose();
    },
  };
}
