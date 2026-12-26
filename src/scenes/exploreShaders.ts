import * as THREE from 'three';

export interface IslandCoastUniform {
  x: number;
  z: number;
  r: number;
}

/**
 * Photorealistic twilight/night tropical ocean shader with:
 * - Multi-directional Gerstner-inspired animated wave swells & dual-octave analytical normals
 * - Per-island shallow turquoise coastal lagoons & delicate lacy breaking shoreline surf
 * - Deep sapphire-cobalt open ocean with moonlight specular glitter & warm island light reflections
 * - Smooth atmospheric twilight horizon blend
 */
export function createRealisticOceanShader(islands: IslandCoastUniform[]): THREE.ShaderMaterial {
  const MAX_ISLANDS = 13;
  const islandVecs: THREE.Vector3[] = [];
  for (let i = 0; i < MAX_ISLANDS; i++) {
    const isl = islands[i];
    if (isl) {
      islandVecs.push(new THREE.Vector3(isl.x, isl.z, isl.r));
    } else {
      islandVecs.push(new THREE.Vector3(999, 999, 1));
    }
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIslands: { value: islandVecs },
      uDeepColor: { value: new THREE.Color(0x041634) },
      uMidColor: { value: new THREE.Color(0x08467a) },
      uLagoonColor: { value: new THREE.Color(0x16d8e0) },
      uFoamColor: { value: new THREE.Color(0xe4fbff) },
      uHorizonColor: { value: new THREE.Color(0x282046) },
      uMoonColor: { value: new THREE.Color(0xffe9c6) },
      uMoonDir: { value: new THREE.Vector3(0.32, 0.34, -0.88).normalize() },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.22 + wp.z * 0.14 + uTime * 1.15) * 0.10;
        float w2 = cos(wp.x * 0.34 - wp.z * 0.28 + uTime * 1.48) * 0.065;
        float w3 = sin(wp.x * 0.56 + wp.z * 0.44 - uTime * 1.85) * 0.032;
        float h = w1 + w2 + w3;
        wp.y += h;
        vWaveH = h;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uIslands[13];
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uLagoonColor;
      uniform vec3 uFoamColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uMoonColor;
      uniform vec3 uMoonDir;

      varying vec3 vWorldPos;
      varying float vWaveH;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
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
        float distFromCenter = length(p);

        float minCoast = 99.0;
        float warmGlow = 0.0;
        for (int i = 0; i < 13; i++) {
          vec3 isl = uIslands[i];
          vec2 delta = p - isl.xy;
          float ang = atan(delta.y, delta.x);
          float organicR = isl.z * (1.0 + 0.07 * sin(ang * 3.0 + isl.x) + 0.05 * cos(ang * 5.0 - isl.y));
          float d = length(delta) - organicR;
          minCoast = min(minCoast, d);
          warmGlow += exp(-max(d, 0.0) * 0.48) * 0.16;
        }

        // Dual-octave animated wave ripples for crisp micro-normals
        vec2 uv1 = p * 0.22 + vec2(uTime * 0.075, -uTime * 0.055);
        vec2 uv2 = p * 0.44 + vec2(-uTime * 0.095, uTime * 0.085);
        float n1 = fbm(uv1);
        float n2 = fbm(uv2);
        float ripple = n1 * 0.58 + n2 * 0.42;

        float eps = 0.18;
        float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) * 0.65 + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.35;
        float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) * 0.65 + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.35;
        vec3 N = normalize(vec3(-nx * 3.2, 1.0, -nz * 3.2));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Depth-based color gradient: deep sapphire -> cerulean -> luminous turquoise shallows
        float shallowMask = 1.0 - smoothstep(-0.2, 4.6, minCoast);
        float deepMask = smoothstep(16.0, 58.0, distFromCenter);
        vec3 waterCol = mix(uMidColor, uDeepColor, deepMask);
        waterCol = mix(waterCol, uLagoonColor, shallowMask * (0.62 + 0.24 * ripple));

        // Shimmering underwater caustics in shallow lagoons
        float caustic = pow(max(0.0, 1.0 - abs(n1 - n2) * 4.0), 3.0);
        waterCol += vec3(0.28, 0.92, 0.98) * caustic * shallowMask * 0.34;

        // Delicate lacy breaking shoreline surf & rolling foam wave
        float surfPhase = sin(minCoast * 5.0 - uTime * 2.2 + n2 * 4.2) * 0.5 + 0.5;
        float innerFoam = (1.0 - smoothstep(-0.1, 0.72, minCoast)) * smoothstep(0.30, 0.76, n2 + 0.20);
        float outerSurf = smoothstep(0.45, 1.1, minCoast) * (1.0 - smoothstep(1.1, 2.0, minCoast))
          * pow(surfPhase, 3.0) * smoothstep(0.40, 0.76, n1);
        float foam = clamp(innerFoam * 0.68 + outerSurf * 0.42, 0.0, 0.82);
        waterCol = mix(waterCol, uFoamColor, foam);

        // Warm golden island lantern reflection shimmering on adjacent sea
        waterCol += vec3(1.0, 0.76, 0.44) * min(warmGlow, 0.30) * (0.35 + 0.65 * ripple) * (1.0 - foam * 0.65);

        // Fresnel twilight sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.8);
        vec3 skyRefl = mix(vec3(0.08, 0.18, 0.38), vec3(0.36, 0.24, 0.46), clamp(distFromCenter / 90.0, 0.0, 1.0));
        waterCol = mix(waterCol, skyRefl, fresnel * 0.46);

        // Crisp moonlight & twilight specular sparkle across waves
        vec3 H = normalize(uMoonDir + V);
        float spec = pow(max(dot(N, H), 0.0), 72.0);
        float glint = pow(max(dot(N, H), 0.0), 220.0) * smoothstep(0.42, 0.78, n2);
        waterCol += uMoonColor * (spec * 0.38 + glint * 1.15) * (1.0 - deepMask * 0.35);

        // Seamless circular atmospheric horizon blend
        float horizonFade = smoothstep(66.0, 134.0, distFromCenter);
        waterCol = mix(waterCol, uHorizonColor, horizonFade * 0.92);

        gl_FragColor = vec4(waterCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Multi-layer PBR Terrain Splat Material using MeshStandardMaterial + onBeforeCompile.
 * Blends lush tropical grass, sunlit white-golden beach sand, and stratified volcanic cliff rock
 * based on world slope, elevation, and vertex color tint while preserving full PBR shadows,
 * golden-hour directional lighting, hemisphere fill, and PMREM environment reflections.
 */
export function createTerrainSplatMaterial(
  grassTex: THREE.Texture,
  sandTex: THREE.Texture,
  cliffTex: THREE.Texture,
  tileScale = 0.22
): THREE.MeshStandardMaterial {
  const configureTex = (t: THREE.Texture): THREE.Texture => {
    const c = t.clone();
    c.needsUpdate = true;
    c.colorSpace = THREE.SRGBColorSpace;
    c.wrapS = THREE.RepeatWrapping;
    c.wrapT = THREE.RepeatWrapping;
    return c;
  };

  const uGrass = configureTex(grassTex);
  const uSand = configureTex(sandTex);
  const uCliff = configureTex(cliffTex);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });

  mat.customProgramCacheKey = () => `terrain-splat-v2-${tileScale.toFixed(3)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassMap = { value: uGrass };
    shader.uniforms.uSandMap = { value: uSand };
    shader.uniforms.uCliffMap = { value: uCliff };
    shader.uniforms.uTileScale = { value: tileScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vSplatWorldPos;
         varying vec3 vSplatWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 splatWp = modelMatrix * vec4(transformed, 1.0);
         vSplatWorldPos = splatWp.xyz;
         vSplatWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uGrassMap;
         uniform sampler2D uSandMap;
         uniform sampler2D uCliffMap;
         uniform float uTileScale;
         varying vec3 vSplatWorldPos;
         varying vec3 vSplatWorldNormal;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec2 wpUv = vSplatWorldPos.xz * uTileScale;
         vec2 cliffUvX = vSplatWorldPos.zy * (uTileScale * 1.35);
         vec2 cliffUvZ = vSplatWorldPos.xy * (uTileScale * 1.35);
         vec3 blendW = abs(vSplatWorldNormal);
         blendW = blendW / max(blendW.x + blendW.y + blendW.z, 0.001);

         vec3 grassSample = texture2D(uGrassMap, wpUv).rgb;
         vec3 sandSample = texture2D(uSandMap, wpUv * 1.15).rgb;
         vec3 cliffSample = texture2D(uCliffMap, cliffUvX).rgb * blendW.x
                          + texture2D(uCliffMap, wpUv * 1.1).rgb * blendW.y
                          + texture2D(uCliffMap, cliffUvZ).rgb * blendW.z;

         // Detect slope & beach/rock zones from world normal + vertex color luminance/hue
         float slopeRock = smoothstep(0.84, 0.56, vSplatWorldNormal.y);
         // Vertex color encodes biome: warm pale -> sand/path, vivid green -> grass, grey/brown -> rock
         float greenness = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 3.5, 0.0, 1.0);
         float sandness = clamp((diffuseColor.r + diffuseColor.g - diffuseColor.b * 1.4) * 1.25 - greenness * 1.2, 0.0, 1.0);
         float rockWeight = clamp(slopeRock * 0.92 + (1.0 - greenness) * (1.0 - sandness) * 0.72, 0.0, 1.0);

         vec3 baseTex = mix(grassSample, sandSample, clamp(sandness * 1.15, 0.0, 1.0));
         baseTex = mix(baseTex, cliffSample, rockWeight);

         // Combine high-detail PBR texture with biome vertex tint at physically balanced albedo (zero whitewash)
         diffuseColor.rgb = mix(diffuseColor.rgb * baseTex * 1.04, baseTex * 0.92, 0.24);`
      );
  };

  return mat;
}

/**
 * Animated sunlit pool/lagoon caustic water shader for Palm Tree Resort & Waterfall Valley pools
 */
export function createLagoonPoolShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x36f0f0) },
      uDeepColor: { value: new THREE.Color(0x0ea4c4) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 3.4 + t * 1.8) * cos(p.y * 3.1 - t * 1.4) * 0.5 + 0.5;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = wave(p * 1.1, uTime);
        float w2 = wave(p * 1.8 + vec2(1.7, -2.3), -uTime * 1.2);
        float caustic = pow(max(0.0, 1.0 - abs(w1 - w2) * 3.0), 3.0);

        float edgeDist = length(vUv - 0.5) * 2.0;
        vec3 col = mix(uDeepColor, uShallowColor, clamp(edgeDist * 0.72 + w1 * 0.25, 0.0, 1.0));
        col += vec3(0.55, 0.98, 1.0) * caustic * 0.42;
        col += vec3(1.0, 0.96, 0.84) * smoothstep(0.86, 0.99, w1 * w2) * 0.55;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Lush multi-layered cascading frothy waterfall shader
 */
export function createWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(0xc8f6ff) },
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
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.0, 0.20, vUv.x) * smoothstep(1.0, 0.80, vUv.x);
        float topFade = smoothstep(1.0, 0.88, vUv.y);
        float botFade = smoothstep(0.0, 0.14, vUv.y);
        float s1 = sin(vUv.x * 28.0 + sin(vUv.y * 10.0 + uTime * 4.6)) * 0.5 + 0.5;
        float s2 = sin(vUv.y * 26.0 + uTime * 8.2 + vUv.x * 9.0) * 0.5 + 0.5;
        float s3 = sin(vUv.x * 46.0 - uTime * 2.5 + vUv.y * 14.0) * 0.5 + 0.5;
        float foamTop = smoothstep(0.76, 0.97, vUv.y) * 0.55;
        float foamBot = smoothstep(0.36, 0.02, vUv.y) * 0.82;
        float streak = clamp(s1 * s2 * 0.62 + s3 * 0.24 + foamTop + foamBot, 0.0, 1.0);
        vec3 col = mix(uTint * 0.84, vec3(1.0, 1.0, 1.0), streak);
        float alpha = edge * topFade * (0.52 + 0.42 * s1 * s2 + foamBot * 0.36) * (0.42 + 0.58 * botFade);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
  });
}

/**
 * Shimmering golden starlight energy path shader (matches Explore Universe reference)
 */
export function createLightBridgeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffe08a) },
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
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float pulse1 = pow(0.5 + 0.5 * sin(vUv.x * 18.0 - uTime * 2.8), 3.0);
        float pulse2 = pow(0.5 + 0.5 * sin(vUv.x * 32.0 + uTime * 1.6), 4.0);
        float endFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float alpha = endFade * (0.34 + 0.52 * pulse1 + 0.24 * pulse2);
        vec3 col = uColor * (1.25 + 0.65 * pulse1);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Active world selection/hover portal aura ring shader
 */
export function createPortalRingShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffe08a) },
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
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        float ring = smoothstep(0.74, 0.85, r) * smoothstep(1.0, 0.87, r);
        float innerRing = smoothstep(0.58, 0.63, r) * smoothstep(0.69, 0.63, r) * 0.4;
        float swirl = 0.68 + 0.32 * sin(a * 6.0 - uTime * 3.0);
        float alpha = (ring * swirl + innerRing) * uIntensity;
        gl_FragColor = vec4(uColor * 1.35, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

// ==================== PROCEDURAL CANVAS TEXTURES ====================

/**
 * Realistic cratered Full Moon texture
 */
export function createMoonTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#f7f3ea');
  grad.addColorStop(0.5, '#e6e2da');
  grad.addColorStop(1, '#d3d0cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const maria = [
    [72, 96, 42, 0.24],
    [138, 84, 34, 0.2],
    [172, 134, 38, 0.22],
    [98, 156, 30, 0.18],
    [194, 92, 24, 0.16],
    [52, 146, 26, 0.17],
  ];
  for (const [x, y, r, a] of maria) {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(110, 118, 138, ${a})`);
    g.addColorStop(1, 'rgba(110, 118, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 42; i++) {
    const cx = ((i * 73) % 236) + 10;
    const cy = ((i * 137) % 216) + 20;
    const cr = 3 + (i % 7) * 1.9;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(130, 135, 150, 0.14)';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Banded cosmic gas-giant planet texture
 */
export function createPlanetTexture(baseHex: string, bandHex: string, glowHex: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    const t = y / size;
    const alpha = 0.14 + 0.18 * Math.sin(t * Math.PI * 7.0);
    ctx.fillStyle = bandHex;
    ctx.globalAlpha = Math.max(0.05, alpha);
    ctx.fillRect(0, y, size, 4 + (y % 5));
  }
  ctx.globalAlpha = 0.28;
  const storm = ctx.createRadialGradient(145, 132, 4, 145, 132, 34);
  storm.addColorStop(0, glowHex);
  storm.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = storm;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial glow sprite texture for fireflies, mist, moon halo, and stars
 */
export function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 250, 240, 0.65)');
  g.addColorStop(0.62, 'rgba(220, 235, 255, 0.18)');
  g.addColorStop(1, 'rgba(200, 220, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp striped circus tent fabric texture (Dream Carnival)
 */
export function createStripedTentTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const stripes = 16;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw + 1, size);
  }
  ctx.fillStyle = '#f6cc68';
  ctx.fillRect(0, size - 14, size, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Asphalt road texture with crisp lane markings for Aswin's Special Surprise
 */
export function createRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383d4a';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#9aa0ac';
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(118, 0, 10, 256);
  ctx.fillStyle = '#f0e2b8';
  for (let y = 12; y < 256; y += 36) {
    ctx.fillRect(61, y, 6, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Soft V-shaped white foamy boat wake texture for yachts & sailboats
 */
export function createBoatWakeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  // Outer V foam arms
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(64, 16, 64 + side * 52, 248);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    grad.addColorStop(0.45, 'rgba(224, 252, 255, 0.42)');
    grad.addColorStop(1, 'rgba(200, 248, 255, 0.0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64 + side * 4, 18);
    ctx.quadraticCurveTo(64 + side * 26, 120, 64 + side * 52, 244);
    ctx.stroke();
  }

  // Center propeller froth trail
  const centerGrad = ctx.createLinearGradient(64, 12, 64, 230);
  centerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  centerGrad.addColorStop(0.5, 'rgba(220, 252, 255, 0.25)');
  centerGrad.addColorStop(1, 'rgba(200, 248, 255, 0.0)');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.moveTo(54, 14);
  ctx.lineTo(74, 14);
  ctx.lineTo(86, 230);
  ctx.lineTo(42, 230);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
