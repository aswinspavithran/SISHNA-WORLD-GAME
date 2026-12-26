import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
} from '../scenes/exploreShaders';
import {
  addWarmGlowBox,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  UNDERWATER_WORLD_CONFIG,
  UNDERWATER_WORLD_SUBLOCATIONS,
} from './underwaterWorldData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface UnderwaterWorldTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  sandTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hashNoise(x: number, z: number): number {
  const s1 = Math.sin(x * 0.38 + 1.4) * Math.cos(z * 0.41 - 0.7);
  const s2 = Math.sin(x * 0.82 - z * 0.71 + 2.3) * 0.5;
  const s3 = Math.cos(x * 1.54 + z * 1.36 - 0.4) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

function configureTileTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = tex.clone();
  c.needsUpdate = true;
  c.colorSpace = THREE.SRGBColorSpace;
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

/**
 * Crisp illuminated welcome archway sign for Underwater Arrival Station.
 */
function createUnderwaterWelcomeSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#092544');
  grad.addColorStop(0.5, '#114474');
  grad.addColorStop(1, '#08203c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#5eeeff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.strokeStyle = 'rgba(255, 218, 130, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#4ef2ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#c8f8ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('WELCOME TO', 256, 42, 460);

  ctx.shadowColor = '#ffd87a';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff3d4';
  ctx.font = 'bold 34px serif';
  ctx.fillText('UNDERWATER WORLD', 256, 82, 468);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Continuous sculpted underwater seafloor & reef plateau heightfield matching
 * the uploaded Underwater World geographical map reference.
 */
function sampleUnderwaterHeight(x: number, z: number): {
  y: number;
  isAbyss: boolean;
  isChannel: boolean;
  isReef: boolean;
} {
  const n = hashNoise(x * 0.34, z * 0.34);
  const detail = hashNoise(x * 1.05, z * 1.05) * 0.32;

  // Base turquoise sandy ocean floor
  let y = 0.25 + n * 0.42 + detail * 0.14;

  // 1. Underwater Arrival Station reef terrace (lower-left)
  const dArrival = Math.hypot((x + 15.4) / 7.2, (z - 5.4) / 5.4);
  if (dArrival < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.05 + n * 0.12, smoothstep(1.0, 0.25, dArrival) * 0.94);
  }

  // 2. Coral Kingdom high northwestern reef ridge (upper-left)
  const dCoralKing = Math.hypot((x + 13.8) / 7.8, (z + 9.8) / 5.6);
  if (dCoralKing < 1.0) {
    y += Math.pow(1.0 - dCoralKing, 1.15) * 4.4 + Math.abs(detail) * 0.55;
  }
  const dCoralKingPad = Math.hypot((x + 13.8) / 4.8, (z + 9.8) / 3.4);
  if (dCoralKingPad < 1.0) {
    y = THREE.MathUtils.lerp(y, 4.45, smoothstep(1.0, 0.3, dCoralKingPad) * 0.88);
  }

  // 3. Underwater City terraced central-left plateau (mid-left)
  const dCity = Math.hypot((x + 6.8) / 7.4, (z + 1.8) / 5.4);
  if (dCity < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.95 + n * 0.15, smoothstep(1.0, 0.28, dCity) * 0.92);
  }

  // 4. Pearl Palace soaring northern reef plateau (top-center)
  const dPalace = Math.hypot((x - 0.2) / 8.2, (z + 10.2) / 5.6);
  if (dPalace < 1.0) {
    y += Math.pow(1.0 - dPalace, 1.1) * 5.0;
  }
  const dPalacePad = Math.hypot((x - 0.2) / 5.6, (z + 10.2) / 3.6);
  if (dPalacePad < 1.0) {
    y = THREE.MathUtils.lerp(y, 5.1, smoothstep(1.0, 0.32, dPalacePad) * 0.92);
  }

  // 5. Marine Life Sanctuary sunlit northeastern reef shelf (upper-right)
  const dSanctuary = Math.hypot((x - 12.6) / 7.8, (z + 7.8) / 5.4);
  if (dSanctuary < 1.0) {
    y = THREE.MathUtils.lerp(y, 3.25 + n * 0.25, smoothstep(1.0, 0.25, dSanctuary) * 0.9);
  }

  // 6. Deep Ocean Zone dramatic abyssal trench drop-off (far-right)
  const dAbyss = Math.hypot((x - 20.2) / 7.8, (z + 0.4) / 7.2);
  const abyssMask = 1.0 - smoothstep(0.35, 1.02, dAbyss);
  if (abyssMask > 0.01) {
    y = THREE.MathUtils.lerp(y, -2.85 + detail * 0.4, abyssMask);
  }

  // 7. Submarine Station lower-left canal & pier basin
  const dSubBasin = Math.hypot((x + 9.2) / 8.5, (z - 12.2) / 4.8);
  if (dSubBasin < 1.0) {
    y = THREE.MathUtils.lerp(y, -0.55, smoothstep(1.0, 0.32, dSubBasin) * 0.85);
  }

  // 8. Coral Garden central-south reef mound
  const dGarden = Math.hypot((x - 1.4) / 6.2, (z - 6.2) / 4.4);
  if (dGarden < 1.0) {
    y = THREE.MathUtils.lerp(y, 1.75 + n * 0.14, smoothstep(1.0, 0.25, dGarden) * 0.9);
  }

  // 9. Sunken Ruins mid-right elevated temple shoal
  const dRuins = Math.hypot((x - 10.4) / 6.2, (z - 1.4) / 4.6);
  if (dRuins < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.15 + n * 0.16, smoothstep(1.0, 0.26, dRuins) * 0.9);
  }

  // 10. Ocean Observatory bottom-right cliff overlook
  const dObs = Math.hypot((x - 15.6) / 6.0, (z - 10.2) / 4.6);
  if (dObs < 1.0) {
    y = THREE.MathUtils.lerp(y, 2.05 + n * 0.1, smoothstep(1.0, 0.24, dObs) * 0.92);
  }

  // Outer underwater rim cliffs in far background so the ocean feels vast
  const northRim = smoothstep(-14.5, -24.0, z);
  if (northRim > 0) {
    y += northRim * (2.6 + Math.abs(Math.sin(x * 0.25)) * 2.4);
  }

  const isAbyss = abyssMask > 0.28 || (x > 16.5 && z > -6 && z < 6);
  const isChannel = y < 0.72 && !isAbyss;
  const isReef = y >= 1.55 && !isAbyss;

  return { y, isAbyss, isChannel, isReef };
}

/**
 * Luminous Deep-Ocean Underwater Sky Dome Shader with shimmering ocean surface overhead & sun refraction.
 */
function createUnderwaterSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSurface: { value: new THREE.Color(0x46e6ff) },
      uMidWater: { value: new THREE.Color(0x0a5e96) },
      uDeepWater: { value: new THREE.Color(0x041e42) },
      uAbyss: { value: new THREE.Color(0x030c24) },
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
      uniform vec3 uSurface;
      uniform vec3 uMidWater;
      uniform vec3 uDeepWater;
      uniform vec3 uAbyss;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        vec3 col;
        if (h >= 0.0) {
          col = mix(uDeepWater, uMidWater, smoothstep(0.0, 0.34, h));
          col = mix(col, uSurface, smoothstep(0.32, 0.88, h));

          // Overhead sunlit ocean surface shimmer & ripples
          vec2 surfUv = d.xz / max(h + 0.16, 0.16);
          float r1 = sin(surfUv.x * 4.5 + uTime * 0.9) * cos(surfUv.y * 4.2 - uTime * 0.75);
          float r2 = sin(surfUv.x * 8.2 - surfUv.y * 6.4 + uTime * 1.35) * 0.5;
          float ripple = smoothstep(0.15, 0.95, (r1 + r2) * 0.5 + 0.5);
          col += vec3(0.45, 0.96, 1.0) * ripple * smoothstep(0.32, 0.85, h) * 0.35;

          // Bright refracted ocean sun window above Pearl Palace / Marine Sanctuary
          float sunDot = max(dot(d, normalize(vec3(0.22, 0.86, -0.45))), 0.0);
          col += vec3(0.75, 0.98, 1.0) * pow(sunDot, 7.0) * 0.65;
        } else {
          col = mix(uDeepWater, uAbyss, smoothstep(0.0, -0.5, h));
        }

        // Subtle deep-sea indigo-violet tint on far eastern horizon (Deep Ocean Zone)
        float eastAbyss = max(dot(d, normalize(vec3(0.88, 0.06, -0.15))), 0.0);
        col = mix(col, vec3(0.04, 0.06, 0.22), pow(eastAbyss, 3.0) * 0.58);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Animated Underwater Caustics Water-Channel Shader projecting dancing turquoise light webs across the seafloor.
 */
function createCausticChannelShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x36f0ff) },
      uColorB: { value: new THREE.Color(0x62ffe8) },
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
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vWorldPos;

      float causticPattern(vec2 p, float t) {
        vec2 a = p * 0.52 + vec2(t * 0.28, -t * 0.22);
        vec2 b = p * 0.78 + vec2(-t * 0.24, t * 0.31);
        float w1 = abs(sin(a.x + sin(a.y * 1.4 + t * 0.6)) + cos(a.y + cos(a.x * 1.3 - t * 0.5)));
        float w2 = abs(sin(b.x * 1.2 - cos(b.y * 1.1 + t * 0.7)) + cos(b.y * 1.3 + sin(b.x * 1.2)));
        float c1 = pow(clamp(1.0 - w1 * 0.52, 0.0, 1.0), 3.2);
        float c2 = pow(clamp(1.0 - w2 * 0.52, 0.0, 1.0), 3.0);
        return clamp(c1 * 0.65 + c2 * 0.55, 0.0, 1.0);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float caust = causticPattern(p, uTime);
        float radialFade = 1.0 - smoothstep(14.0, 30.0, length(p * vec2(0.85, 1.05)));
        // Dim caustics inside the dark abyssal right trench
        float abyssDim = 1.0 - smoothstep(12.5, 19.5, p.x);
        vec3 col = mix(uColorA, uColorB, caust);
        float alpha = caust * radialFade * (0.14 + 0.24 * abyssDim);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Volumetric Underwater Sunbeam (God-Ray) Shader.
 */
function createSunbeamShader(phase: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uColor: { value: new THREE.Color(0x6cf2ff) },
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
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float hFade = smoothstep(0.0, 0.35, vUv.x) * (1.0 - smoothstep(0.65, 1.0, vUv.x));
        float vFade = smoothstep(0.0, 0.42, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        float shimmer = 0.72 + 0.28 * sin(uTime * 1.1 + vUv.x * 8.0 + uPhase);
        float alpha = hFade * vFade * shimmer * 0.16;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Builds a realistic transparent crystal geodesic glass dome with structural cyan/gold ribs
 * and a warm illuminated aquatic habitat interior clearly visible through the glass.
 */
function createGeodesicGlassDome(
  radius: number,
  glassMat: THREE.Material,
  ribMat: THREE.Material,
  baseMat: THREE.Material,
  goldGlowMat: THREE.Material,
  cyanGlowMat: THREE.Material,
  withInteriorTowers = true
): THREE.Group {
  const g = new THREE.Group();

  // Illuminated stone/alloy foundation ring
  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.04, radius * 1.12, 0.55, 24),
    baseMat
  );
  baseRing.position.y = 0.27;
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;
  g.add(baseRing);

  // Glowing cyan rim band around dome base
  const glowRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.03, 0.075, 8, 32),
    cyanGlowMat
  );
  glowRim.rotation.x = Math.PI / 2;
  glowRim.position.y = 0.56;
  g.add(glowRim);

  // Warm illuminated interior plaza floor
  const floorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.96, 24),
    new THREE.MeshStandardMaterial({
      color: 0x264e78,
      emissive: 0x164470,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    })
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = 0.56;
  g.add(floorDisc);

  // Detailed interior buildings visible through the transparent glass dome
  if (withInteriorTowers) {
    const towerCount = radius >= 2.2 ? 5 : 3;
    for (let i = 0; i < towerCount; i++) {
      const a = (i / towerCount) * Math.PI * 2 + 0.4;
      const dist = i === 0 ? 0 : radius * 0.44;
      const th = i === 0 ? radius * 0.72 : radius * (0.38 + (i % 2) * 0.16);
      const tw = radius * (i === 0 ? 0.32 : 0.22);
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(tw * 0.78, tw, th, 8),
        baseMat
      );
      tower.position.set(Math.cos(a) * dist, 0.56 + th * 0.5, Math.sin(a) * dist);
      g.add(tower);

      // Warm golden glowing window band
      const winBand = new THREE.Mesh(
        new THREE.CylinderGeometry(tw * 0.85, tw * 0.92, th * 0.32, 8),
        goldGlowMat
      );
      winBand.position.set(Math.cos(a) * dist, 0.56 + th * 0.58, Math.sin(a) * dist);
      g.add(winBand);

      if (i === 0) {
        const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(tw * 0.45, 10, 8), goldGlowMat);
        coreOrb.position.set(0, 0.56 + th + tw * 0.3, 0);
        g.add(coreOrb);
      }
    }
  }

  // Transparent crystal glass hemisphere shell
  const glassDome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    glassMat
  );
  glassDome.position.y = 0.52;
  g.add(glassDome);

  // Geodesic structural meridian ribs
  const ribCount = radius >= 2.4 ? 8 : 6;
  for (let i = 0; i < ribCount; i++) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.005, 0.045, 6, 20, Math.PI),
      ribMat
    );
    arch.position.y = 0.52;
    arch.rotation.y = (i / ribCount) * Math.PI;
    g.add(arch);
  }
  // Horizontal structural latitude rings
  for (const frac of [0.34, 0.68]) {
    const phi = frac * Math.PI * 0.5;
    const rr = Math.cos(phi) * radius * 1.005;
    const ry = 0.52 + Math.sin(phi) * radius;
    const latRing = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.036, 6, 28), ribMat);
    latRing.rotation.x = Math.PI / 2;
    latRing.position.y = ry;
    g.add(latRing);
  }

  // Glowing apex finial crown
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.09, 0), cyanGlowMat);
  finial.position.y = 0.52 + radius + radius * 0.1;
  g.add(finial);

  return g;
}

/**
 * Builds a curved transparent glass underwater tube tunnel with illuminated structural rings
 * and a glowing interior walkway connecting domes & districts.
 */
function createUnderwaterGlassTunnel(
  points: THREE.Vector3[],
  radius: number,
  glassMat: THREE.Material,
  ribMat: THREE.Material,
  walkwayMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);

  // Outer transparent crystal glass tube
  const tubeGeo = new THREE.TubeGeometry(curve, 26, radius, 12, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, glassMat);
  g.add(tubeMesh);

  // Inner glowing golden-cyan walkway strip along the bottom of the tube
  const floorPts = points.map((p) => new THREE.Vector3(p.x, p.y - radius * 0.58, p.z));
  const floorCurve = new THREE.CatmullRomCurve3(floorPts);
  const floorTube = new THREE.Mesh(
    new THREE.TubeGeometry(floorCurve, 22, radius * 0.28, 6, false),
    walkwayMat
  );
  g.add(floorTube);

  // Structural glowing rib rings spaced along the tunnel
  const ringCount = Math.max(5, Math.floor(curve.getLength() / 1.55));
  const tangent = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const quat = new THREE.Quaternion();

  for (let i = 1; i < ringCount; i++) {
    const t = i / ringCount;
    const pt = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();
    quat.setFromUnitVectors(zAxis, tangent);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.04, 0.055, 6, 16), ribMat);
    ring.position.copy(pt);
    ring.quaternion.copy(quat);
    g.add(ring);
  }

  return g;
}

/**
 * Builds a sleek futuristic glass-nosed submarine with glowing headlights and cyan hull trim.
 */
function createSubmarine(
  hullMat: THREE.Material,
  glassMat: THREE.Material,
  cyanGlowMat: THREE.Material,
  goldGlowMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Streamlined teardrop hull
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.85, 8, 14), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.castShadow = true;
  g.add(hull);

  // Transparent panoramic glass nose cockpit
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), glassMat);
  nose.position.set(0, 0.02, 1.08);
  g.add(nose);

  // Warm interior cockpit glow
  const cockpitGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), goldGlowMat);
  cockpitGlow.position.set(0, 0.02, 0.96);
  g.add(cockpitGlow);

  // Conning tower & glowing stripe
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.62), hullMat);
  tower.position.set(0, 0.48, 0.12);
  g.add(tower);

  const sideStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 1.65), cyanGlowMat);
  sideStripeL.position.set(-0.46, 0.06, 0);
  g.add(sideStripeL);
  const sideStripeR = sideStripeL.clone();
  sideStripeR.position.x = 0.46;
  g.add(sideStripeR);

  // Tail fins & glowing thruster ring
  const finH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.36), hullMat);
  finH.position.set(0, 0, -1.15);
  g.add(finH);
  const finV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.36), hullMat);
  finV.position.set(0, 0.12, -1.15);
  g.add(finV);
  const thruster = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 12), cyanGlowMat);
  thruster.position.set(0, 0, -1.36);
  g.add(thruster);

  // Volumetric headlight cone
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x8ef8ff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.8, 12, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, -0.05, 2.75);
  g.add(beam);

  return g;
}

/**
 * Builds a glowing bioluminescent umbrella coral tree for Coral Garden & Coral Kingdom.
 */
function createBioluminescentCoralTree(
  stemColor: number,
  canopyColor: number,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const stemMat = new THREE.MeshStandardMaterial({
    color: stemColor,
    emissive: stemColor,
    emissiveIntensity: 0.42,
    roughness: 0.55,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: canopyColor,
    emissive: canopyColor,
    emissiveIntensity: 1.05,
    roughness: 0.32,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 1.45, 7), stemMat);
  trunk.position.y = 0.72;
  g.add(trunk);

  // Branching coral arms + luminous scalloped umbrella discs
  const branches: Array<[number, number, number, number]> = [
    [0, 1.55, 0, 0.95],
    [-0.68, 1.28, 0.35, 0.62],
    [0.65, 1.32, -0.28, 0.66],
    [0.12, 1.18, 0.68, 0.54],
  ];
  for (const [bx, by, bz, br] of branches) {
    if (bx !== 0 || bz !== 0) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.75, 5), stemMat);
      arm.position.set(bx * 0.5, by - 0.3, bz * 0.5);
      arm.lookAt(bx, by, bz);
      arm.rotateX(Math.PI / 2);
      g.add(arm);
    }
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(br, br * 0.48, 0.22, 10),
      canopyMat
    );
    disc.position.set(bx, by, bz);
    g.add(disc);
  }
  return g;
}

/**
 * Builds the complete interactive 3D Underwater World Map (Batch 6)
 * faithfully preserving the geographical layout, luminous transparent domes,
 * coral reefs, swimming marine life, submarines, and all 10 sublocations
 * of the uploaded Underwater World map reference.
 */
export function buildUnderwaterWorldMap(textures: UnderwaterWorldTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterWorldMap';

  const defaultCameraPosition = new THREE.Vector3(0.2, 18.2, 35.6);
  const defaultCameraTarget = new THREE.Vector3(0.4, 2.8, -1.2);
  const portraitCameraPosition = new THREE.Vector3(0.2, 29.0, 45.2);

  // ==================== SHARED PBR MATERIALS ====================
  const crystalGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x76e8ff,
    emissive: 0x105482,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tunnelGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x86f0ff,
    emissive: 0x186698,
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.3,
    roughness: 0.09,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const domeRibMat = new THREE.MeshStandardMaterial({
    color: 0xd4f4ff,
    emissive: 0x2ec8f0,
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.65,
  });
  const goldRibMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xd69638,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.72,
  });
  const domeBaseMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.modernTex, 2, 2),
    color: 0x4c789c,
    emissive: 0x0e2a48,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.34,
  });
  const pearlWallMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.palaceTex, 2, 2),
    color: 0xe6f2ff,
    emissive: 0x4a78b4,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.26,
  });
  const pearlOrbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffdfaa,
    emissiveIntensity: 1.42,
    roughness: 0.12,
    metalness: 0.18,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0xb6fbff,
    emissive: 0x2eeeff,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff2c6,
    emissive: 0xffb848,
    emissiveIntensity: 2.05,
    roughness: 0.16,
  });
  const ruinsStoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 2, 2),
    color: 0x5c8486,
    emissive: 0x0d2b32,
    emissiveIntensity: 0.25,
    roughness: 0.86,
    metalness: 0.04,
  });
  const subHullMat = new THREE.MeshStandardMaterial({
    color: 0x2a4d78,
    emissive: 0x0c2444,
    emissiveIntensity: 0.28,
    roughness: 0.28,
    metalness: 0.62,
  });
  const abyssRockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.volcanicCliffTex, 2, 2),
    color: 0x1b2452,
    emissive: 0x0b1034,
    emissiveIntensity: 0.35,
    roughness: 0.88,
    flatShading: true,
  });

  const softGlowTex = createSoftGlowSpriteTexture();
  const portalRingMat = createPortalRingShader();
  const skyMat = createUnderwaterSkyShader();
  const causticMat = createCausticChannelShader();

  // ==================== 1. UNDERWATER OCEAN SKY DOME & VOLUMETRIC SUNBEAMS ====================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(175, 32, 20), skyMat);
  group.add(skyDome);

  // Volumetric ocean god-rays streaming down from the sunlit ocean surface
  const sunbeamMats: THREE.ShaderMaterial[] = [];
  const beamSpecs: Array<[number, number, number, number, number, number]> = [
    [-12, 16, -9, 7.5, 28, 0.24],
    [1, 17, -10, 9.2, 30, 0.18],
    [12, 16, -8, 8.8, 28, 0.22],
    [3, 15, 4, 7.0, 26, 0.26],
    [-8, 15, 3, 6.8, 26, 0.20],
  ];
  beamSpecs.forEach(([bx, by, bz, bw, bh, tilt], idx) => {
    const bm = createSunbeamShader(idx * 1.45);
    sunbeamMats.push(bm);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bm);
    plane.position.set(bx, by, bz);
    plane.rotation.z = -tilt;
    plane.rotation.y = (idx - 2) * 0.18;
    group.add(plane);
  });

  // ==================== 2. CONTINUOUS SCULPTED SEAFLOOR & REEF TERRAIN ====================
  const terrainW = 66;
  const terrainD = 48;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 124, 92);
  terrainGeo.rotateX(-Math.PI / 2);

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tCols = new Float32Array(tPos.count * 3);

  const cSandAqua = new THREE.Color(0x2292b8);
  const cChannelTurq = new THREE.Color(0x16a8c6);
  const cReefTeal = new THREE.Color(0x195e82);
  const cReefCoral = new THREE.Color(0x3a548c);
  const cAbyssDark = new THREE.Color(0x0a1334);
  const tmpC = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const s = sampleUnderwaterHeight(x, z);
    tPos.setY(i, s.y);

    const n = hashNoise(x * 0.62, z * 0.62);
    if (s.isAbyss) {
      tmpC.copy(cAbyssDark).lerp(cReefCoral, clamp01(0.18 + n * 0.2));
    } else if (s.isChannel) {
      tmpC.copy(cChannelTurq).lerp(cSandAqua, clamp01(0.45 + n * 0.35));
    } else if (s.isReef) {
      tmpC.copy(cReefTeal).lerp(cReefCoral, clamp01(0.32 + n * 0.35));
    } else {
      tmpC.copy(cSandAqua).lerp(cReefTeal, clamp01(0.35 - n * 0.25));
    }

    tCols[i * 3] = tmpC.r;
    tCols[i * 3 + 1] = tmpC.g;
    tCols[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.sandTex, 12, 10),
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.08,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Broad surrounding deep ocean floor skirt so orbiting never shows hard terrain edges
  const outerOceanBed = new THREE.Mesh(
    new THREE.CircleGeometry(140, 48),
    new THREE.MeshStandardMaterial({
      color: 0x051c3c,
      emissive: 0x03112a,
      emissiveIntensity: 0.4,
      roughness: 0.85,
    })
  );
  outerOceanBed.rotation.x = -Math.PI / 2;
  outerOceanBed.position.set(0, -1.6, -2);
  group.add(outerOceanBed);

  // Animated Caustic Light Overlay plane hovering just over the turquoise seafloor channels
  const causticPlane = new THREE.Mesh(new THREE.PlaneGeometry(60, 44, 1, 1), causticMat);
  causticPlane.rotation.x = -Math.PI / 2;
  causticPlane.position.set(-1.5, 0.85, 1.0);
  group.add(causticPlane);

  // ==================== 3. SUBLOCATION #1: UNDERWATER ARRIVAL STATION (Lower-Left) ====================
  const arrivalGroup = new THREE.Group();
  const arrX = -15.4;
  const arrZ = 5.4;
  const arrY = sampleUnderwaterHeight(arrX, arrZ).y;
  arrivalGroup.position.set(arrX, arrY - 0.1, arrZ);

  // Grand crystal geodesic main arrival dome
  const arrivalDome = createGeodesicGlassDome(
    3.6,
    crystalGlassMat,
    domeRibMat,
    domeBaseMat,
    goldGlowMat,
    cyanGlowMat,
    true
  );
  arrivalGroup.add(arrivalDome);

  // Twin flanking observation glass pods
  for (const [px, pz, pr] of [
    [-3.7, 1.3, 1.35],
    [3.5, 1.4, 1.25],
  ]) {
    const pod = createGeodesicGlassDome(pr, crystalGlassMat, domeRibMat, domeBaseMat, goldGlowMat, cyanGlowMat, false);
    pod.position.set(px, -0.15, pz);
    arrivalGroup.add(pod);
  }

  // Grand illuminated "WELCOME TO UNDERWATER WORLD" arrival archway spanning the canal
  const archZ = 4.2;
  for (const side of [-2.2, 2.2]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.8, 8), domeBaseMat);
    pillar.position.set(side, 0.6, archZ);
    arrivalGroup.add(pillar);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), goldGlowMat);
    orb.position.set(side, 2.15, archZ);
    arrivalGroup.add(orb);
  }
  const archSpan = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.24, 8, 20, Math.PI),
    domeRibMat
  );
  archSpan.position.set(0, 1.9, archZ);
  arrivalGroup.add(archSpan);

  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: createUnderwaterWelcomeSignTexture() })
  );
  signMesh.position.set(0, 2.65, archZ + 0.25);
  arrivalGroup.add(signMesh);
  group.add(arrivalGroup);

  // ==================== 4. SUBLOCATION #2: CORAL KINGDOM (Upper-Left) ====================
  const coralKingGroup = new THREE.Group();
  const ckX = -13.8;
  const ckZ = -9.8;
  const ckY = sampleUnderwaterHeight(ckX, ckZ).y;
  coralKingGroup.position.set(ckX, ckY - 0.15, ckZ);

  const coralPalaceColors = [0xff68b4, 0xff9458, 0xc46eff, 0x4ae8ff, 0xffd26a];
  const coralSpires: Array<[number, number, number, number, number]> = [
    [0, 0, 1.25, 3.6, 0],
    [-2.2, 0.4, 0.92, 2.8, 1],
    [2.1, 0.2, 0.96, 3.1, 2],
    [-1.1, -1.6, 0.85, 3.2, 3],
    [1.3, -1.5, 0.82, 2.9, 4],
  ];
  for (const [sx, sz, sr, sh, ci] of coralSpires) {
    const col = coralPalaceColors[ci % coralPalaceColors.length];
    const spireMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.18,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(sr * 0.82, sr * 1.08, sh * 0.65, 10), pearlWallMat);
    base.position.set(sx, sh * 0.32, sz);
    coralKingGroup.add(base);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(sr * 0.95, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      spireMat
    );
    dome.position.set(sx, sh * 0.64, sz);
    coralKingGroup.add(dome);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(sr * 0.3, sh * 0.55, 7), goldRibMat);
    tip.position.set(sx, sh * 0.64 + sr * 0.9 + sh * 0.25, sz);
    coralKingGroup.add(tip);

    addWarmGlowBox(coralKingGroup, sr * 0.45, sh * 0.25, 0.12, sx, sh * 0.34, sz + sr * 0.94, 0xffe296, 1.9);
  }
  // Lush colourful reef corals framing Coral Kingdom
  for (const [tx, tz, sc, c1, c2] of [
    [-3.6, 1.8, 0.95, 0xd84692, 0xff82c8],
    [3.4, 1.6, 0.92, 0xe86c3a, 0xffb26b],
    [-2.8, -2.4, 0.88, 0x7c44e6, 0xc286ff],
    [3.1, -1.8, 0.85, 0x20a4b8, 0x62f4ff],
  ]) {
    const ct = createBioluminescentCoralTree(c1, c2, sc);
    ct.position.set(tx, -0.1, tz);
    coralKingGroup.add(ct);
  }
  group.add(coralKingGroup);

  // ==================== 5. SUBLOCATION #3: UNDERWATER CITY (Mid-Left) ====================
  const cityGroup = new THREE.Group();
  const cityDomes: Array<[number, number, number]> = [
    [-6.8, -1.8, 2.35],
    [-10.4, -2.4, 1.65],
    [-3.2, -1.4, 1.75],
    [-7.6, -5.2, 1.55],
    [-5.2, 1.2, 1.45],
  ];
  for (const [dx, dz, dr] of cityDomes) {
    const dy = sampleUnderwaterHeight(dx, dz).y;
    const d = createGeodesicGlassDome(
      dr,
      crystalGlassMat,
      domeRibMat,
      domeBaseMat,
      goldGlowMat,
      cyanGlowMat,
      true
    );
    d.position.set(dx, dy - 0.12, dz);
    cityGroup.add(d);
  }
  group.add(cityGroup);

  // ==================== 6. SUBLOCATION #4: PEARL PALACE (Top-Center) ====================
  const palaceGroup = new THREE.Group();
  const palX = 0.2;
  const palZ = -10.2;
  const palY = sampleUnderwaterHeight(palX, palZ).y;
  palaceGroup.position.set(palX, palY - 0.15, palZ);

  // Grand terraced pearlescent foundation
  const palBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.4, 16), pearlWallMat);
  palBase.position.y = 0.65;
  palBase.castShadow = true;
  palBase.receiveShadow = true;
  palaceGroup.add(palBase);

  // Central palace pavilion & colossal glowing iridescent Pearl Dome
  const palDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 2.4, 16), pearlWallMat);
  palDrum.position.set(0, 2.4, -0.2);
  palaceGroup.add(palDrum);

  // Glowing giant pearl orb cradled beneath a crystalline lattice crown
  const giantPearl = new THREE.Mesh(new THREE.SphereGeometry(1.75, 20, 16), pearlOrbMat);
  giantPearl.position.set(0, 4.45, -0.2);
  palaceGroup.add(giantPearl);

  const pearlCrownShell = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    crystalGlassMat
  );
  pearlCrownShell.position.set(0, 3.65, -0.2);
  palaceGroup.add(pearlCrownShell);

  const palSpire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.35, 8), goldRibMat);
  palSpire.position.set(0, 7.15, -0.2);
  palaceGroup.add(palSpire);

  // Twin flanking domed palace wings & slender minarets
  for (const [wx, wz, wr, wh] of [
    [-3.4, 0.3, 1.35, 2.1],
    [3.4, 0.3, 1.35, 2.1],
    [-2.2, -1.9, 0.72, 3.6],
    [2.2, -1.9, 0.72, 3.6],
  ]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.9, wr, wh, 12), pearlWallMat);
    drum.position.set(wx, 1.2 + wh * 0.5, wz);
    palaceGroup.add(drum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(wr * 0.96, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      wr > 1 ? crystalGlassMat : pearlOrbMat
    );
    dome.position.set(wx, 1.2 + wh, wz);
    palaceGroup.add(dome);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(wr * 0.22, 1.25, 6), goldRibMat);
    tip.position.set(wx, 1.2 + wh + wr + 0.5, wz);
    palaceGroup.add(tip);
  }

  // Grand golden palace entrance arch
  addWarmGlowBox(palaceGroup, 1.4, 1.75, 0.24, 0, 2.0, 2.55, 0xffe49c, 2.2);

  // Shimmering underwater waterfall ribbons cascading down Pearl Palace terrace
  const wfMat = new THREE.MeshBasicMaterial({
    color: 0x7ef8ff,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const fx of [-2.4, 0, 2.4]) {
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 3.8), wfMat);
    fall.position.set(fx, -1.3, 4.4);
    fall.rotation.x = -0.22;
    palaceGroup.add(fall);
  }
  group.add(palaceGroup);

  // ==================== 7. SUBLOCATION #5: MARINE LIFE SANCTUARY (Upper-Right) ====================
  const sanctuaryGroup = new THREE.Group();
  const sanCorals: Array<[number, number, number, number, number]> = [
    [10.2, -8.2, 0.95, 0x24a8a4, 0x5effe2],
    [13.4, -9.4, 1.08, 0xd84c9e, 0xff8ed4],
    [15.6, -7.2, 0.92, 0x3680e6, 0x6ce8ff],
    [11.8, -6.2, 0.85, 0xe87c3c, 0xffc472],
    [14.4, -5.8, 0.88, 0x864ce6, 0xc88cff],
  ];
  for (const [cx, cz, cs, c1, c2] of sanCorals) {
    const ct = createBioluminescentCoralTree(c1, c2, cs);
    ct.position.set(cx, sampleUnderwaterHeight(cx, cz).y - 0.08, cz);
    sanctuaryGroup.add(ct);
  }
  group.add(sanctuaryGroup);

  // ==================== 8. SUBLOCATION #6: DEEP OCEAN ZONE (Far-Right Abyss) ====================
  const abyssGroup = new THREE.Group();
  const abyssCliffs: Array<[number, number, number, number, number, number]> = [
    [22.4, -0.8, -4.6, 3.4, 6.2, 1.7],
    [23.2, -1.2, 1.8, 3.6, 6.8, 3.1],
    [20.6, -1.8, 5.4, 2.8, 4.6, 4.9],
    [18.8, -1.6, -6.2, 2.6, 4.2, 6.2],
  ];
  for (const [cx, cy, cz, cr, ch, seed] of abyssCliffs) {
    const cliff = createSculptedCliffCluster(cr, ch, seed, abyssRockMat, false);
    cliff.position.set(cx, cy, cz);
    abyssGroup.add(cliff);
  }

  // Deep-Sea Bioluminescent Anglerfish lurking in the abyssal cavern
  const anglerGroup = new THREE.Group();
  anglerGroup.position.set(19.6, 2.1, -1.4);
  anglerGroup.rotation.y = -Math.PI * 0.65;
  const anglerMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c5c,
    emissive: 0x162458,
    emissiveIntensity: 0.45,
    roughness: 0.42,
  });
  const aBody = new THREE.Mesh(new THREE.SphereGeometry(0.92, 12, 10), anglerMat);
  aBody.scale.set(0.85, 0.92, 1.35);
  anglerGroup.add(aBody);
  const aTail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.15, 6), anglerMat);
  aTail.rotation.x = -Math.PI / 2;
  aTail.position.set(0, 0, -1.45);
  anglerGroup.add(aTail);
  // Glowing eyes
  for (const sx of [-0.36, 0.36]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), cyanGlowMat);
    eye.position.set(sx, 0.22, 0.85);
    anglerGroup.add(eye);
  }
  // Bioluminescent curved esca lure stalk + glowing orb
  const lurePivot = new THREE.Group();
  lurePivot.position.set(0, 0.55, 0.55);
  const lureStalk = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.035, 6, 12, Math.PI * 0.72), cyanGlowMat);
  lureStalk.rotation.y = Math.PI / 2;
  lureStalk.position.set(0, 0.25, 0.45);
  lurePivot.add(lureStalk);
  const lureBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), cyanGlowMat);
  lureBulb.position.set(0, 0.42, 1.1);
  lurePivot.add(lureBulb);
  anglerGroup.add(lurePivot);
  abyssGroup.add(anglerGroup);
  group.add(abyssGroup);

  // ==================== 9. SUBLOCATION #7: SUBMARINE STATION (Bottom-Left/Center) ====================
  const subStationGroup = new THREE.Group();
  const ssX = -6.6;
  const ssZ = 11.4;
  subStationGroup.position.set(ssX, 0.55, ssZ);

  // Illuminated docking pier & glass submarine terminal dome
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 2.2), domeBaseMat);
  pierDeck.position.set(0.4, 0.35, -0.4);
  pierDeck.rotation.y = -0.24;
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  subStationGroup.add(pierDeck);

  // Glowing pier runway strip
  const pierGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.28), cyanGlowMat);
  pierGlow.position.set(0.4, 0.56, -0.4);
  pierGlow.rotation.y = -0.24;
  subStationGroup.add(pierGlow);

  // Terminal glass dome at pier hub
  const subTermDome = createGeodesicGlassDome(
    1.55,
    crystalGlassMat,
    domeRibMat,
    domeBaseMat,
    goldGlowMat,
    cyanGlowMat,
    false
  );
  subTermDome.position.set(-1.6, 0.48, -1.2);
  subStationGroup.add(subTermDome);

  // 2 sleek illuminated submarines docked at the Submarine Station piers
  const dockedSub1 = createSubmarine(subHullMat, crystalGlassMat, cyanGlowMat, goldGlowMat, 1.05);
  dockedSub1.position.set(-2.4, 0.48, 1.45);
  dockedSub1.rotation.y = -0.78;
  subStationGroup.add(dockedSub1);

  const dockedSub2 = createSubmarine(subHullMat, crystalGlassMat, cyanGlowMat, goldGlowMat, 0.96);
  dockedSub2.position.set(1.2, 0.48, 2.2);
  dockedSub2.rotation.y = -0.82;
  subStationGroup.add(dockedSub2);
  group.add(subStationGroup);

  // ==================== 10. SUBLOCATION #8: CORAL GARDEN (Bottom-Center) ====================
  const gardenGroup = new THREE.Group();
  const cgX = 1.4;
  const cgZ = 6.2;
  const cgY = sampleUnderwaterHeight(cgX, cgZ).y;
  gardenGroup.position.set(cgX, cgY, cgZ);

  // Glowing circular garden plaza & stone rings
  const cgPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.1, 0.22, 24),
    new THREE.MeshStandardMaterial({
      color: 0x1b4e78,
      emissive: 0x0e3862,
      emissiveIntensity: 0.45,
      roughness: 0.32,
    })
  );
  cgPlaza.position.y = 0.08;
  gardenGroup.add(cgPlaza);

  const cgGlowRing = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.08, 8, 32), goldGlowMat);
  cgGlowRing.rotation.x = Math.PI / 2;
  cgGlowRing.position.y = 0.22;
  gardenGroup.add(cgGlowRing);

  // Centerpiece Giant Bioluminescent Coral Tree + surrounding vibrant coral canopy
  const centerCoral = createBioluminescentCoralTree(0xd458a8, 0xff7ce2, 1.55);
  centerCoral.position.set(0, 0.16, -0.35);
  gardenGroup.add(centerCoral);

  const gardenTrees: Array<[number, number, number, number, number]> = [
    [-2.3, -1.1, 0.92, 0xe87c32, 0xffcc68],
    [2.4, -0.9, 0.96, 0x229eb8, 0x56f6ff],
    [-1.9, 1.6, 0.82, 0x8a48e6, 0xd084ff],
    [2.1, 1.5, 0.86, 0xe64886, 0xff82b8],
  ];
  for (const [tx, tz, ts, c1, c2] of gardenTrees) {
    const t = createBioluminescentCoralTree(c1, c2, ts);
    t.position.set(tx, 0.14, tz);
    gardenGroup.add(t);
  }
  group.add(gardenGroup);

  // ==================== 11. SUBLOCATION #9: SUNKEN RUINS (Mid-Right) ====================
  const ruinsGroup = new THREE.Group();
  const ruX = 10.4;
  const ruZ = 1.4;
  const ruY = sampleUnderwaterHeight(ruX, ruZ).y;
  ruinsGroup.position.set(ruX, ruY - 0.1, ruZ);

  // Stepped ancient temple platform
  const templeBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 5.2), ruinsStoneMat);
  templeBase.position.y = 0.22;
  templeBase.receiveShadow = true;
  ruinsGroup.add(templeBase);

  // Submerged classical stone arches
  const ruinArches: Array<[number, number, number, number]> = [
    [-1.8, -1.4, 0.2, 1.15],
    [-2.4, 1.2, 0.85, 0.95],
    [0.6, -1.8, -0.25, 1.05],
  ];
  for (const [ax, az, ary, asc] of ruinArches) {
    const ag = new THREE.Group();
    ag.position.set(ax, 0.42, az);
    ag.rotation.y = ary;
    ag.scale.setScalar(asc);
    for (const sx of [-1.05, 1.05]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.85, 8), ruinsStoneMat);
      col.position.set(sx, 0.92, 0);
      ag.add(col);
    }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.2, 7, 16, Math.PI), ruinsStoneMat);
    archTop.position.y = 1.82;
    ag.add(archTop);
    ruinsGroup.add(ag);
  }

  // Monumental Weathered Stone Trident Sea-Guardian Statue (iconic landmark in reference!)
  const statue = new THREE.Group();
  statue.position.set(2.0, 0.44, -0.1);
  statue.rotation.y = -0.35;
  const sPed = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.85, 8), ruinsStoneMat);
  sPed.position.y = 0.42;
  statue.add(sPed);
  const sTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.75, 8), ruinsStoneMat);
  sTorso.position.y = 1.65;
  statue.add(sTorso);
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), ruinsStoneMat);
  sHead.position.y = 2.75;
  statue.add(sHead);
  // Tall glowing golden-teal trident held upright
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.3, 6), goldRibMat);
  tShaft.position.set(0.62, 2.0, 0.15);
  statue.add(tShaft);
  const tCross = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.09), goldRibMat);
  tCross.position.set(0.62, 3.5, 0.15);
  statue.add(tCross);
  for (const px of [-0.3, 0, 0.3]) {
    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.055, px === 0 ? 0.56 : 0.42, 5), cyanGlowMat);
    prong.position.set(0.62 + px, 3.76 + (px === 0 ? 0.06 : 0), 0.15);
    statue.add(prong);
  }
  ruinsGroup.add(statue);
  group.add(ruinsGroup);

  // ==================== 12. SUBLOCATION #10: OCEAN OBSERVATORY (Bottom-Right) ====================
  const obsGroup = new THREE.Group();
  const obsX = 15.6;
  const obsZ = 10.2;
  const obsY = sampleUnderwaterHeight(obsX, obsZ).y;
  obsGroup.position.set(obsX, obsY - 0.1, obsZ);

  const obsDome = createGeodesicGlassDome(
    3.1,
    crystalGlassMat,
    domeRibMat,
    domeBaseMat,
    goldGlowMat,
    cyanGlowMat,
    false
  );
  obsGroup.add(obsDome);

  // Rotating Holographic Glowing Cyan Ocean-Core inside the Observatory Dome
  const obsCore = new THREE.Group();
  obsCore.position.set(0, 1.75, 0);
  const coreSphere = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), cyanGlowMat);
  obsCore.add(coreSphere);
  const coreRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 8, 24), cyanGlowMat);
  coreRing1.rotation.x = 0.65;
  obsCore.add(coreRing1);
  const coreRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 8, 24), goldGlowMat);
  coreRing2.rotation.y = 0.75;
  coreRing2.rotation.x = -0.45;
  obsCore.add(coreRing2);
  obsGroup.add(obsCore);
  group.add(obsGroup);

  // ==================== 13. INTERCONNECTING TRANSPARENT GLASS UNDERWATER TUNNELS ====================
  const tunnelRoutes: Array<Array<[number, number, number]>> = [
    // Arrival Station -> Underwater City
    [
      [-13.0, 2.7, 3.2],
      [-10.4, 3.1, 1.0],
      [-8.2, 3.4, -0.6],
    ],
    // Arrival Station -> Submarine Station
    [
      [-12.4, 2.3, 6.8],
      [-10.2, 1.9, 8.8],
      [-7.8, 1.6, 10.2],
    ],
    // Underwater City -> Coral Kingdom
    [
      [-8.8, 3.5, -3.6],
      [-11.2, 4.1, -6.6],
      [-13.0, 4.8, -8.8],
    ],
    // Underwater City -> Pearl Palace
    [
      [-4.8, 3.5, -3.4],
      [-2.4, 4.4, -6.4],
      [-0.6, 5.4, -8.8],
    ],
    // Underwater City -> Coral Garden
    [
      [-4.6, 3.0, 0.4],
      [-1.8, 2.5, 3.4],
      [0.4, 2.3, 5.2],
    ],
    // Submarine Station -> Coral Garden
    [
      [-4.8, 1.5, 10.4],
      [-2.0, 1.9, 8.4],
      [0.2, 2.2, 7.2],
    ],
    // Coral Garden -> Ocean Observatory
    [
      [4.2, 2.2, 6.8],
      [8.8, 2.2, 8.4],
      [13.0, 2.5, 9.8],
    ],
    // Pearl Palace -> Marine Life Sanctuary
    [
      [3.2, 5.3, -9.6],
      [7.4, 4.5, -8.8],
      [11.2, 3.8, -8.0],
    ],
    // Sunken Ruins -> Ocean Observatory
    [
      [11.6, 2.6, 3.4],
      [13.4, 2.5, 6.4],
      [14.8, 2.5, 8.4],
    ],
  ];

  for (const pts of tunnelRoutes) {
    const vecs = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const tunnel = createUnderwaterGlassTunnel(vecs, 0.52, tunnelGlassMat, domeRibMat, goldGlowMat);
    group.add(tunnel);
  }

  // ==================== 14. ANIMATED LIVING MARINE LIFE & CRUISING SUBMARINES ====================
  // A. Majestic Swimming Whale gliding over Marine Life Sanctuary
  const whaleGroup = new THREE.Group();
  const whaleMat = new THREE.MeshStandardMaterial({
    color: 0x2a6c9e,
    emissive: 0x0c345c,
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });
  const whaleBellyMat = new THREE.MeshStandardMaterial({
    color: 0x9cdcf4,
    roughness: 0.42,
  });
  const wBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 2.8, 8, 14), whaleMat);
  wBody.rotation.x = Math.PI / 2;
  wBody.scale.set(1.0, 1.0, 0.88);
  whaleGroup.add(wBody);
  const wBelly = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 2.2, 6, 10), whaleBellyMat);
  wBelly.rotation.x = Math.PI / 2;
  wBelly.position.set(0, -0.26, 0.15);
  whaleGroup.add(wBelly);
  for (const sx of [-1, 1]) {
    const flipper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.55), whaleMat);
    flipper.position.set(sx * 1.05, -0.18, 0.45);
    flipper.rotation.y = sx * -0.4;
    flipper.rotation.z = sx * -0.18;
    whaleGroup.add(flipper);
  }
  const whaleTailPivot = new THREE.Group();
  whaleTailPivot.position.set(0, 0, -1.85);
  const wTailStem = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 8), whaleMat);
  wTailStem.rotation.x = -Math.PI / 2;
  wTailStem.position.z = -0.5;
  whaleTailPivot.add(wTailStem);
  const wFluke = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.65), whaleMat);
  wFluke.position.z = -1.05;
  whaleTailPivot.add(wFluke);
  whaleGroup.add(whaleTailPivot);
  whaleGroup.position.set(14.5, 9.8, -10.0);
  group.add(whaleGroup);

  // B. Graceful Swimming Sea Turtle
  const turtleGroup = new THREE.Group();
  const turtleShellMat = new THREE.MeshStandardMaterial({ color: 0x2e7a58, roughness: 0.55 });
  const turtleSkinMat = new THREE.MeshStandardMaterial({ color: 0x56a876, roughness: 0.65 });
  const tShell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 8), turtleShellMat);
  tShell.scale.set(0.9, 0.42, 1.15);
  turtleGroup.add(tShell);
  const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), turtleSkinMat);
  tHead.position.set(0, 0.02, 0.88);
  turtleGroup.add(tHead);
  const turtleFlippers: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.32), turtleSkinMat);
    fl.position.set(sx * 0.72, -0.04, 0.25);
    turtleGroup.add(fl);
    turtleFlippers.push(fl);
  }
  turtleGroup.position.set(7.4, 6.2, -4.5);
  group.add(turtleGroup);

  // C. 3 Gliding Manta Rays
  const mantaRays: Array<{ group: THREE.Group; cx: number; cz: number; y: number; r: number; speed: number; phase: number }> = [];
  const mantaMat = new THREE.MeshStandardMaterial({
    color: 0x1e4c7c,
    emissive: 0x0d3258,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  for (const [cx, y, cz, r, speed, phase] of [
    [14.2, 7.6, -5.2, 4.2, 0.36, 0.0],
    [16.8, 6.4, -2.0, 3.4, 0.42, 2.2],
    [-8.4, 8.2, -8.6, 4.6, 0.32, 4.1],
  ]) {
    const mg = new THREE.Group();
    const mBody = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.2, 4), mantaMat);
    mBody.scale.set(1.65, 1.0, 1.0);
    mBody.rotation.y = Math.PI / 4;
    mg.add(mBody);
    const mTail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 1.4, 5), mantaMat);
    mTail.rotation.x = Math.PI / 2;
    mTail.position.z = -1.1;
    mg.add(mTail);
    group.add(mg);
    mantaRays.push({ group: mg, cx, cz, y, r, speed, phase });
  }

  // D. 7 Pulsing Bioluminescent Jellyfish (Deep Ocean Zone & outer reefs)
  const jellyfishes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const jellyCoords: Array<[number, number, number, number, number]> = [
    [17.6, 4.2, 1.8, 0.95, 0x7a6eff],
    [20.2, 5.4, 3.2, 0.85, 0x4ae8ff],
    [18.8, 6.2, -3.4, 0.78, 0xc26eff],
    [21.6, 3.6, -2.6, 0.82, 0x52c8ff],
    [16.4, 4.8, 5.2, 0.72, 0x8c72ff],
    [-20.4, 6.8, -6.4, 0.88, 0x52e8ff],
    [-19.2, 5.6, -1.8, 0.76, 0x9c74ff],
  ];
  jellyCoords.forEach(([jx, jy, jz, jsc, jcol], idx) => {
    const jg = new THREE.Group();
    jg.position.set(jx, jy, jz);
    jg.scale.setScalar(jsc);
    const jMat = new THREE.MeshStandardMaterial({
      color: jcol,
      emissive: jcol,
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.76,
      roughness: 0.18,
    });
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      jMat
    );
    jg.add(bell);
    for (let t = 0; t < 5; t++) {
      const a = (t / 5) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.01, 1.15, 4), jMat);
      tent.position.set(Math.cos(a) * 0.24, -0.55, Math.sin(a) * 0.24);
      jg.add(tent);
    }
    group.add(jg);
    jellyfishes.push({ group: jg, baseY: jy, phase: idx * 1.15 });
  });

  // E. Instanced Schooling Tropical Fish swimming in curved reef orbits
  const fishCount = 84;
  const fishGeo = new THREE.ConeGeometry(0.11, 0.38, 5);
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x305878,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const fishInst = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  const fishData: Array<{ cx: number; cy: number; cz: number; r: number; speed: number; phase: number; offset: number }> = [];
  const fishPalette = [0xffb84c, 0x48f2ff, 0xff6ec4, 0xffe66b, 0x62ffba];
  const fishCenters: Array<[number, number, number]> = [
    [11.8, 5.2, -6.4],
    [1.8, 4.0, 5.6],
    [-12.2, 6.2, -8.4],
    [8.2, 3.6, 8.6],
  ];
  const tmpCol = new THREE.Color();
  for (let i = 0; i < fishCount; i++) {
    const c = fishCenters[i % fishCenters.length];
    fishData.push({
      cx: c[0],
      cy: c[1] + ((i * 17) % 100) / 55 - 0.8,
      cz: c[2],
      r: 2.2 + ((i * 29) % 100) / 36,
      speed: 0.45 + (i % 5) * 0.08,
      phase: i * 0.42,
      offset: (i % 7) * 0.14,
    });
    tmpCol.setHex(fishPalette[i % fishPalette.length]);
    fishInst.setColorAt(i, tmpCol);
  }
  if (fishInst.instanceColor) fishInst.instanceColor.needsUpdate = true;
  group.add(fishInst);

  // F. 2 Cruising Submarines patrolling the Arrival Station & Submarine Station canals
  const cruisingSubs: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; y: number; speed: number; phase: number }> = [];
  const cSub1 = createSubmarine(subHullMat, crystalGlassMat, cyanGlowMat, goldGlowMat, 0.86);
  group.add(cSub1);
  cruisingSubs.push({ mesh: cSub1, cx: -14.8, cz: 12.6, rx: 4.8, rz: 2.4, y: 1.4, speed: 0.24, phase: 0.2 });

  const cSub2 = createSubmarine(subHullMat, crystalGlassMat, cyanGlowMat, goldGlowMat, 0.78);
  group.add(cSub2);
  cruisingSubs.push({ mesh: cSub2, cx: 4.8, cz: 12.4, rx: 5.4, rz: 2.2, y: 1.7, speed: -0.22, phase: 2.4 });

  // ==================== 15. RISING BUBBLE STREAMS & BIOLUMINESCENT PLANKTON ====================
  const bubbleCount = 420;
  const bubblePositions = new Float32Array(bubbleCount * 3);
  const bubbleBaseX = new Float32Array(bubbleCount);
  const bubblePhase = new Float32Array(bubbleCount);
  const bubbleSpeed = new Float32Array(bubbleCount);

  for (let i = 0; i < bubbleCount; i++) {
    const bx = (((i * 67.31) % 100) / 100 - 0.5) * 52;
    const by = 0.6 + (((i * 43.19) % 100) / 100) * 16;
    const bz = (((i * 89.23) % 100) / 100 - 0.5) * 38;
    bubblePositions[i * 3] = bx;
    bubblePositions[i * 3 + 1] = by;
    bubblePositions[i * 3 + 2] = bz;
    bubbleBaseX[i] = bx;
    bubblePhase[i] = i * 0.68;
    bubbleSpeed[i] = 0.55 + (i % 7) * 0.14;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePositions, 3));
  const bubblePoints = new THREE.Points(
    bubbleGeo,
    new THREE.PointsMaterial({
      size: 0.32,
      map: softGlowTex,
      color: 0xaef8ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(bubblePoints);

  // Soft atmospheric glow halos over key domes & landmarks
  const haloSpecs: Array<[number, number, number, number, number]> = [
    [-15.4, 4.6, 5.4, 0x4ef2ff, 8.0],
    [-6.8, 5.2, -1.8, 0x5ae2ff, 7.6],
    [0.2, 9.6, -10.2, 0xffe6a6, 9.2],
    [1.4, 3.8, 6.2, 0xff7ae2, 6.8],
    [15.6, 4.5, 10.2, 0x52e8ff, 7.4],
    [19.4, 3.6, -0.4, 0x7c62ff, 7.8],
  ];
  for (const [hx, hy, hz, hcol, hs] of haloSpecs) {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: hcol,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(hx, hy, hz);
    spr.scale.set(hs, hs, 1);
    group.add(spr);
  }

  // ==================== 16. INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================
  const hitTargets: THREE.Object3D[] = [];
  for (const sub of UNDERWATER_WORLD_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.74, sub.highlightRadius * 0.8, 5.2, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.8, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x5eeeff,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.8, 4.8, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();
  const fishDummy = new THREE.Object3D();

  return {
    worldId: 'underwater_world',
    config: UNDERWATER_WORLD_CONFIG,
    group,
    lighting: {
      fogColor: 0x062d56,
      fogDensity: 0.0038,
      envIntensity: 0.42,
      hemiSkyColor: 0x6ce8ff,
      hemiGroundColor: 0x092446,
      hemiIntensity: 0.92,
      keyColor: 0xb8f6ff,
      keyIntensity: 1.38,
      keyPosition: [18, 34, 20],
      rimColor: 0x46c8ff,
      rimIntensity: 0.86,
      rimPosition: [-24, 22, -22],
      bloomStrength: 0.24,
      bloomThreshold: 1.12,
      exposure: 0.96,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 58,
    panBounds: { x: 22, z: 16, minY: 0, maxY: 10 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = UNDERWATER_WORLD_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 1.0, sub.position[2]);
      const position = new THREE.Vector3(
        sub.position[0] + sub.cameraOffset[0],
        sub.position[1] + sub.cameraOffset[1],
        sub.position[2] + sub.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of UNDERWATER_WORLD_SUBLOCATIONS) {
        projVec.set(
          sub.position[0] + sub.markerOffset[0],
          sub.position[1] + sub.markerOffset[1],
          sub.position[2] + sub.markerOffset[2]
        );
        projVec.project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        const x = (projVec.x * 0.5 + 0.5) * width;
        const y = (-projVec.y * 0.5 + 0.5) * height;
        const scale = THREE.MathUtils.clamp(1.16 - projVec.z * 0.22, 0.84, 1.14);
        out.push({ id: sub.id, index: sub.index, name: sub.name, x, y, visible, scale });
      }
      return out;
    },

    update(dt: number, elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      causticMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;
      for (const bm of sunbeamMats) {
        bm.uniforms.uTime.value = elapsed;
      }

      // Rotate Ocean Observatory glowing holographic ocean-core
      obsCore.rotation.y = elapsed * 0.65;
      coreRing1.rotation.z = elapsed * 0.9;
      coreRing2.rotation.z = -elapsed * 0.7;

      // Animate Swimming Whale
      const wAngle = elapsed * 0.16;
      const wx = 12.6 + Math.cos(wAngle) * 5.8;
      const wz = -8.6 + Math.sin(wAngle) * 3.4;
      const wNextX = 12.6 + Math.cos(wAngle + 0.05) * 5.8;
      const wNextZ = -8.6 + Math.sin(wAngle + 0.05) * 3.4;
      whaleGroup.position.set(wx, 9.6 + Math.sin(elapsed * 0.9) * 0.35, wz);
      whaleGroup.lookAt(wNextX, whaleGroup.position.y, wNextZ);
      whaleTailPivot.rotation.x = Math.sin(elapsed * 2.4) * 0.24;

      // Animate Sea Turtle
      const tAngle = -elapsed * 0.22 + 0.8;
      const tx = 7.4 + Math.cos(tAngle) * 3.4;
      const tz = -4.6 + Math.sin(tAngle) * 2.5;
      turtleGroup.position.set(tx, 6.2 + Math.sin(elapsed * 1.4) * 0.25, tz);
      turtleGroup.lookAt(
        7.4 + Math.cos(tAngle - 0.06) * 3.4,
        turtleGroup.position.y,
        -4.6 + Math.sin(tAngle - 0.06) * 2.5
      );
      const flap = Math.sin(elapsed * 3.4) * 0.38;
      turtleFlippers[0].rotation.z = flap;
      turtleFlippers[1].rotation.z = -flap;

      // Animate Gliding Manta Rays
      for (const m of mantaRays) {
        const a = elapsed * m.speed + m.phase;
        const mx = m.cx + Math.cos(a) * m.r;
        const mz = m.cz + Math.sin(a) * m.r * 0.72;
        const my = m.y + Math.sin(elapsed * 1.2 + m.phase) * 0.3;
        m.group.position.set(mx, my, mz);
        m.group.lookAt(
          m.cx + Math.cos(a + 0.06) * m.r,
          my,
          m.cz + Math.sin(a + 0.06) * m.r * 0.72
        );
        m.group.rotation.z += Math.sin(elapsed * 2.6 + m.phase) * 0.14;
      }

      // Animate Pulsing Bioluminescent Jellyfish
      for (const jf of jellyfishes) {
        jf.group.position.y = jf.baseY + Math.sin(elapsed * 1.3 + jf.phase) * 0.45;
        const pulse = 1.0 + Math.sin(elapsed * 2.8 + jf.phase) * 0.1;
        jf.group.scale.y = pulse;
      }

      // Animate Deep-Sea Anglerfish lure sway
      lurePivot.rotation.z = Math.sin(elapsed * 2.2) * 0.22;
      anglerGroup.position.y = 2.1 + Math.sin(elapsed * 1.1) * 0.22;

      // Animate Schooling Tropical Fish
      for (let i = 0; i < fishCount; i++) {
        const f = fishData[i];
        const a = elapsed * f.speed + f.phase;
        const fx = f.cx + Math.cos(a) * f.r;
        const fz = f.cz + Math.sin(a) * f.r * 0.78;
        const fy = f.cy + Math.sin(elapsed * 2.0 + f.phase) * 0.22;
        fishDummy.position.set(fx, fy, fz);
        fishDummy.lookAt(
          f.cx + Math.cos(a + 0.08) * f.r,
          fy,
          f.cz + Math.sin(a + 0.08) * f.r * 0.78
        );
        fishDummy.scale.setScalar(0.85 + f.offset);
        fishDummy.updateMatrix();
        fishInst.setMatrixAt(i, fishDummy.matrix);
      }
      fishInst.instanceMatrix.needsUpdate = true;

      // Animate Cruising Submarines
      for (const s of cruisingSubs) {
        const a = elapsed * s.speed + s.phase;
        const sx = s.cx + Math.cos(a) * s.rx;
        const sz = s.cz + Math.sin(a) * s.rz;
        const sy = s.y + Math.sin(elapsed * 1.1 + s.phase) * 0.14;
        s.mesh.position.set(sx, sy, sz);
        s.mesh.lookAt(
          s.cx + Math.cos(a + Math.sign(s.speed) * 0.08) * s.rx,
          sy,
          s.cz + Math.sin(a + Math.sign(s.speed) * 0.08) * s.rz
        );
      }

      // Rising ocean bubbles
      const bAttr = bubbleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < bubbleCount; i++) {
        let ny = bAttr.getY(i) + dt * bubbleSpeed[i];
        if (ny > 17.5) ny = 0.5;
        bAttr.setY(i, ny);
        bAttr.setX(i, bubbleBaseX[i] + Math.sin(elapsed * 0.8 + bubblePhase[i]) * 0.45);
      }
      bAttr.needsUpdate = true;

      // Active sublocation selection / hover highlight ring & beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = UNDERWATER_WORLD_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.45, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.85 : 0.48;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 2.2 + Math.sin(elapsed * 2.8) * 0.22,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.58 : 0.32;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
