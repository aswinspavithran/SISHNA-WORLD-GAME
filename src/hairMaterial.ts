import * as THREE from 'three';

export interface HairShaderUniforms {
  uTime: { value: number };
  uSwayX: { value: number };
  uSwayZ: { value: number };
  uGravityX: { value: number };
  uGravityZ: { value: number };
  uBounceY: { value: number };
  uFlowAmp: { value: number };
  uSheenColor: { value: THREE.Color };
  /** 12 live world-space anatomical head, face & body colliders (xyz = center, w = radius):
   *  0: Cranium, 1: Face/Forehead, 2: CheekL, 3: CheekR, 4: Jaw/Chin,
   *  5: Neck, 6: UpperChest, 7: MidTorso, 8: ShoulderL, 9: ShoulderR, 10: UpperArmL, 11: UpperArmR */
  uColliders: { value: THREE.Vector4[] };
}

export interface HairMaterialSet {
  denseMat: THREE.MeshStandardMaterial;
  denseFlowMat: THREE.MeshStandardMaterial;
  cardMat: THREE.MeshStandardMaterial;
  wispMat: THREE.MeshStandardMaterial;
  crownCardMat: THREE.MeshStandardMaterial;
  crownWispMat: THREE.MeshStandardMaterial;
  uniforms: HairShaderUniforms;
  setColor(tintHex: number, sheenHex: number): void;
  updatePhysicsUniforms(
    time: number,
    swayX: number,
    swayZ: number,
    flowAmp: number,
    bounceY?: number,
    gravityX?: number,
    gravityZ?: number
  ): void;
  setBodyCollider(index: number, x: number, y: number, z: number, radius: number): void;
}

/**
 * Inject Kajiya-Kay / Marschner-style silky anisotropic hair shading +
 * root-locked, gravity-aligned, inertia-driven, live world-space head/face/body-colliding vertex physics
 * into MeshStandardMaterial with stable customProgramCacheKey (zero runtime recompiles).
 */
function enhanceHairMaterial(
  mat: THREE.MeshStandardMaterial,
  uniforms: HairShaderUniforms,
  cacheKey: string,
  enableVertexFlow: boolean,
  specScale = 1.0,
  flowMultiplier = 1.0
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSwayX = uniforms.uSwayX;
    shader.uniforms.uSwayZ = uniforms.uSwayZ;
    shader.uniforms.uGravityX = uniforms.uGravityX;
    shader.uniforms.uGravityZ = uniforms.uGravityZ;
    shader.uniforms.uBounceY = uniforms.uBounceY;
    shader.uniforms.uFlowAmp = uniforms.uFlowAmp;
    shader.uniforms.uSheenColor = uniforms.uSheenColor;
    shader.uniforms.uColliders = uniforms.uColliders;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayX;
        uniform float uSwayZ;
        uniform float uGravityX;
        uniform float uGravityZ;
        uniform float uBounceY;
        uniform float uFlowAmp;
        uniform vec4 uColliders[12];
        varying vec2 vHairUv;
        varying vec3 vHairWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vHairUv = uv;
        ${
          enableVertexFlow
            ? `
        // Root & upper crown (uv.y <= 0.18) stays locked to scalp/hairline; supple progressive flex toward tips
        float vCoord = clamp(uv.y, 0.0, 1.0);
        float tipW = smoothstep(0.18, 1.0, vCoord);
        float bend = pow(tipW, 1.85) * uFlowAmp * ${flowMultiplier.toFixed(2)};
        float tipLag = pow(tipW, 2.65) * uFlowAmp * ${flowMultiplier.toFixed(2)};
        float phase = position.x * 10.5 + position.z * 7.5 + vCoord * 4.2;

        // Soft, fluid multi-harmonic palace breeze + inertia follow-through + Head-local gravity alignment
        float breezeX = sin(uTime * 1.75 + phase) * 0.0065 + sin(uTime * 2.95 - phase * 0.65) * 0.0030;
        float breezeZ = cos(uTime * 1.55 + phase * 0.75) * 0.0050 + sin(uTime * 2.60 + phase * 0.40) * 0.0024;

        float dx = (uSwayX * 0.062 + uGravityX * 0.044 + breezeX) * bend + (uSwayX * 0.022) * tipLag;
        float dz = (uSwayZ * 0.056 + uGravityZ * 0.042 + breezeZ) * bend + (uSwayZ * 0.018) * tipLag;

        // Prevent front-framing strands (position.z > 0 in Head space) from swinging INWARD across cheeks/face
        float frontBias = smoothstep(-0.015, 0.035, position.z);
        if (position.x * dx < 0.0) {
          dx *= mix(1.0, 0.16, frontBias);
        }
        // Keep front strands gently drifting outward/back rather than diving inward into the face
        if (dz < 0.0 && frontBias > 0.2 && vCoord < 0.58) {
          dz *= mix(1.0, 0.25, frontBias);
        }

        transformed.x += dx;
        // Natural pendulum arc lift as strands swing out (preserves strand length cleanly!)
        transformed.y += uBounceY * 0.012 * bend + min(0.018, (dx * dx + dz * dz) * 1.25) * tipW;
        transformed.z += dz;

        // 2-pass live world-space anatomical Head, Face, Cheek, Jaw, Neck, Chest, Shoulder & Arm collision:
        // - Head/Face/Cheek/Jaw (0..4) active from vCoord >= 0.05 so NO strand ever enters face or cheeks!
        // - Neck/Torso/Shoulders/Arms (5..11) active from vCoord >= 0.14 for silky draping over body!
        float headColMask = smoothstep(0.05, 0.16, vCoord);
        float bodyColMask = smoothstep(0.14, 0.34, vCoord);
        if (headColMask > 0.001) {
          vec3 wOrig = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vec3 wPos = wOrig;
          for (int iter = 0; iter < 2; iter++) {
            for (int ci = 0; ci < 12; ci++) {
              vec4 col = uColliders[ci];
              float mask = (ci < 5) ? headColMask : bodyColMask;
              if (col.w > 0.001 && mask > 0.001) {
                vec3 diff = wPos - col.xyz;
                float d = length(diff);
                if (d < col.w && d > 1e-4) {
                  float pen = (col.w - d) * mask;
                  wPos += (diff / d) * pen;
                }
              }
            }
          }
          vec3 wPush = wPos - wOrig;
          float mScaleSq = max(1e-6, dot(modelMatrix[0].xyz, modelMatrix[0].xyz));
          vec3 localPush = vec3(
            dot(modelMatrix[0].xyz, wPush),
            dot(modelMatrix[1].xyz, wPush),
            dot(modelMatrix[2].xyz, wPush)
          ) / mScaleSq;
          transformed += localPush;
        }
        `
            : ''
        }`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vHairWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSheenColor;
        varying vec2 vHairUv;
        varying vec3 vHairWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        // Silky dual-lobe Kajiya-Kay / Marschner anisotropic hair highlight (natural silk sheen, ZERO plastic glare!)
        {
          vec3 N = normalize(normal);
          vec3 V = normalize(vViewPosition);
          vec3 downView = normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
          vec3 T = normalize(downView - N * dot(downView, N) + vec3(1e-4, 0.0, 0.0));

          vec3 Lkey = normalize((viewMatrix * vec4(0.38, 0.74, 0.55, 0.0)).xyz);
          vec3 Lrim = normalize((viewMatrix * vec4(-0.46, 0.54, -0.70, 0.0)).xyz);

          // Multi-frequency strand micro-shift for authentic separated silk fiber breakup
          float strandShift = sin(vHairUv.x * 320.0 + vHairUv.y * 14.0) * 0.14
                            + sin(vHairUv.x * 680.0 - vHairUv.y * 8.0) * 0.07;
          vec3 T1 = normalize(T + N * (-0.12 + strandShift * 0.52));
          vec3 T2 = normalize(T + N * (0.15 + strandShift * 0.74));

          vec3 H1 = normalize(Lkey + V);
          float dotTH1 = dot(T1, H1);
          float sinTH1 = sqrt(max(0.0, 1.0 - dotTH1 * dotTH1));
          // Soft primary specular band (never harsh white plastic highlight)
          float specPrimary = pow(sinTH1, 52.0) * 0.068;

          float dotTH2 = dot(T2, H1);
          float sinTH2 = sqrt(max(0.0, 1.0 - dotTH2 * dotTH2));
          // Warm tinted secondary hair sheen
          float specSecondary = pow(sinTH2, 16.0) * 0.16;

          // Delicate silhouette rim translucency
          vec3 Hrim = normalize(Lrim + V);
          float dotTHr = dot(T1, Hrim);
          float sinTHr = sqrt(max(0.0, 1.0 - dotTHr * dotTHr));
          float fresnel = pow(1.0 - max(0.0, abs(dot(N, V))), 3.0);
          float rimGlow = (pow(sinTHr, 20.0) * 0.078 + fresnel * 0.038);

          float rootMask = smoothstep(0.0, 0.24, vHairUv.y);
          float tipTrans = smoothstep(0.48, 1.0, vHairUv.y) * 0.052;

          vec3 aniso = (vec3(0.96, 0.92, 0.88) * specPrimary * (0.42 + 0.58 * rootMask)
                     + uSheenColor * (specSecondary + tipTrans) * (0.46 + 0.54 * rootMask)
                     + mix(uSheenColor, vec3(0.60, 0.64, 0.82), 0.26) * rimGlow) * ${specScale.toFixed(2)};

          gl_FragColor.rgb += aniso;
        }
        #include <dithering_fragment>`
      );
  };
}

export async function createHairMaterialSet(loader: THREE.TextureLoader): Promise<HairMaterialSet> {
  const [cardAlbedo, cardNormal, cardRough, denseAlbedo, denseNormal] = await Promise.all([
    loader.loadAsync('assets/textures/hair_card_albedo.png'),
    loader.loadAsync('assets/textures/hair_card_normal.png'),
    loader.loadAsync('assets/textures/hair_card_roughness.png'),
    loader.loadAsync('assets/textures/hair_dense_albedo.png'),
    loader.loadAsync('assets/textures/hair_dense_normal.png'),
  ]);

  cardAlbedo.colorSpace = THREE.SRGBColorSpace;
  denseAlbedo.colorSpace = THREE.SRGBColorSpace;

  for (const t of [cardAlbedo, cardNormal, cardRough]) {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    t.flipY = false;
  }
  for (const t of [denseAlbedo, denseNormal]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.anisotropy = 4;
    t.flipY = false;
  }

  const uniforms: HairShaderUniforms = {
    uTime: { value: 0 },
    uSwayX: { value: 0 },
    uSwayZ: { value: 0 },
    uGravityX: { value: 0 },
    uGravityZ: { value: 0 },
    uBounceY: { value: 0 },
    uFlowAmp: { value: 1.0 },
    uSheenColor: { value: new THREE.Color(0x4a3128) },
    uColliders: {
      value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)),
    },
  };

  // 1. Static dense combed-strand material for scalp under-base & coiled buns (matched sheen to cards!)
  const denseMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairDense_Runtime',
    map: denseAlbedo,
    normalMap: denseNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: cardRough,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.20,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(denseMat, uniforms, 'sishna_hair_dense_v8', false, 0.54, 1.0);

  // 1b. Flowing dense combed-strand material for long 3-strand braids (smooth S-curve gravity & inertia bend!)
  const denseFlowMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairDenseFlow_Runtime',
    map: denseAlbedo,
    normalMap: denseNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: cardRough,
    roughness: 0.60,
    metalness: 0.0,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(denseFlowMat, uniforms, 'sishna_hair_denseflow_v8', true, 0.65, 0.85);

  // 2. Alpha-tested layered hair-card material (ultra-fine micro-strands + feathered tips + physics flow)
  const cardMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairCard_Runtime',
    map: cardAlbedo,
    normalMap: cardNormal,
    normalScale: new THREE.Vector2(1.18, 1.18),
    roughnessMap: cardRough,
    roughness: 0.60,
    metalness: 0.0,
    alphaTest: 0.18,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(cardMat, uniforms, 'sishna_hair_card_v8', true, 0.78, 1.0);

  // 3. Soft alpha-blended flyaway & face-framing wisp material
  const wispMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairWisp_Runtime',
    map: cardAlbedo,
    normalMap: cardNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: cardRough,
    roughness: 0.58,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(wispMat, uniforms, 'sishna_hair_wisp_v8', true, 0.80, 1.05);

  // 4. Static layered crown hair-card & wisp materials (100% locked to skull -> ZERO bald scalp!)
  const crownCardMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairCrownCard_Runtime',
    map: cardAlbedo,
    normalMap: cardNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: cardRough,
    roughness: 0.60,
    metalness: 0.0,
    alphaTest: 0.18,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(crownCardMat, uniforms, 'sishna_hair_crowncard_v8', false, 0.74, 1.0);

  const crownWispMat = new THREE.MeshStandardMaterial({
    name: 'Mat_HairCrownWisp_Runtime',
    map: cardAlbedo,
    normalMap: cardNormal,
    normalScale: new THREE.Vector2(1.00, 1.00),
    roughnessMap: cardRough,
    roughness: 0.58,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    opacity: 0.90,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  enhanceHairMaterial(crownWispMat, uniforms, 'sishna_hair_crownwisp_v8', false, 0.76, 1.0);

  return {
    denseMat,
    denseFlowMat,
    cardMat,
    wispMat,
    crownCardMat,
    crownWispMat,
    uniforms,
    setColor(tintHex: number, sheenHex: number) {
      denseMat.color.setHex(tintHex);
      denseFlowMat.color.setHex(tintHex);
      cardMat.color.setHex(tintHex);
      wispMat.color.setHex(tintHex);
      crownCardMat.color.setHex(tintHex);
      crownWispMat.color.setHex(tintHex);
      uniforms.uSheenColor.value.setHex(sheenHex);
    },
    updatePhysicsUniforms(
      time: number,
      swayX: number,
      swayZ: number,
      flowAmp: number,
      bounceY = 0,
      gravityX = 0,
      gravityZ = 0
    ) {
      uniforms.uTime.value = time;
      uniforms.uSwayX.value = swayX;
      uniforms.uSwayZ.value = swayZ;
      uniforms.uGravityX.value = gravityX;
      uniforms.uGravityZ.value = gravityZ;
      uniforms.uBounceY.value = bounceY;
      uniforms.uFlowAmp.value = flowAmp;
    },
    setBodyCollider(index: number, x: number, y: number, z: number, radius: number) {
      const c = uniforms.uColliders.value[index];
      if (c) c.set(x, y, z, radius);
    },
  };
}
