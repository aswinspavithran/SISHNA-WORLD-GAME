import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  addWarmGlowBox,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  GALAXY_ZONE_CONFIG,
  GALAXY_ZONE_SUBLOCATIONS,
} from './galaxyZoneData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface GalaxyZoneTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  modernTex: THREE.Texture;
  palaceTex: THREE.Texture;
  cloudTex: THREE.Texture;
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
 * Deep Space Cosmic Sky Dome Shader with multi-layered colourful nebulae & twinkling star bands.
 */
function createGalaxySkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x040718) },
      uMidSpace: { value: new THREE.Color(0x0b1236) },
      uNebulaA: { value: new THREE.Color(0x521d7c) },
      uNebulaB: { value: new THREE.Color(0x145e98) },
      uNebulaC: { value: new THREE.Color(0xa62e8c) },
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
      uniform vec3 uMidSpace;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      uniform vec3 uNebulaC;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uMidSpace, uZenith, smoothstep(0.18, 0.85, h));

        // Sweeping galactic nebula bands across the cosmos
        float band1 = sin(d.x * 3.2 + d.y * 2.4 - d.z * 2.1) * 0.5 + 0.5;
        float band2 = cos(d.x * 2.1 - d.z * 3.4 + d.y * 1.8) * 0.5 + 0.5;
        float veil = smoothstep(0.25, 0.92, band1 * band2);
        col += uNebulaA * veil * 0.42;
        col += uNebulaB * smoothstep(0.38, 0.95, band2 * (1.0 - abs(d.y))) * 0.34;
        col += uNebulaC * smoothstep(0.55, 0.96, band1 * (0.65 + 0.35 * sin(d.z * 4.0 + uTime * 0.08))) * 0.26;

        // Subtle warm-gold horizon glow on the left (behind Galactic Viewpoint)
        float westGlow = max(dot(d, normalize(vec3(-0.85, 0.12, -0.35))), 0.0);
        col += vec3(0.45, 0.26, 0.65) * pow(westGlow, 4.0) * 0.38;

        // Subtle magenta-cyan glow on lower-right (Nebula Zone backdrop)
        float seGlow = max(dot(d, normalize(vec3(0.75, -0.05, 0.55))), 0.0);
        col += vec3(0.62, 0.22, 0.72) * pow(seGlow, 3.5) * 0.42;

        // Crisp procedural background starfield
        vec3 starCell = floor(d * 180.0);
        float sVal = hash(starCell);
        if (sVal > 0.992) {
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + sVal * 120.0);
          col += vec3(0.85, 0.92, 1.0) * twinkle * 0.85;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Animated Swirling Nebula Vortex Shader for Nebula Zone (Sublocation 6).
 */
function createNebulaVortexShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(0x9cf8ff) },
      uMid: { value: new THREE.Color(0xe04eff) },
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

        float swirl1 = sin(ang * 3.0 - r * 7.5 + uTime * 0.55) * 0.5 + 0.5;
        float swirl2 = cos(ang * 5.0 - r * 11.0 - uTime * 0.38) * 0.5 + 0.5;
        float arms = smoothstep(0.18, 0.92, swirl1 * 0.68 + swirl2 * 0.32);

        float radial = (1.0 - smoothstep(0.05, 1.0, r));
        float coreGlow = exp(-r * 4.2);

        vec3 col = mix(uOuter, uMid, clamp(arms * 0.85 + radial * 0.3, 0.0, 1.0));
        col = mix(col, uCore, clamp(coreGlow * 1.15 + arms * (1.0 - r) * 0.35, 0.0, 1.0));

        float alpha = clamp((arms * 0.62 + coreGlow * 0.85) * radial * 1.15, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Procedural Luminous Spiral Galaxy CanvasTexture (for Galactic Viewpoint & upper-right sky).
 */
function createSpiralGalaxyTexture(warmCoreHex: string, armHex: string, outerHex: string): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer halo
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  halo.addColorStop(0, warmCoreHex);
  halo.addColorStop(0.24, armHex);
  halo.addColorStop(0.58, outerHex);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Swirling spiral star arms
  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 4; arm++) {
    const baseAngle = (arm / 4) * Math.PI * 2;
    for (let i = 0; i < 160; i++) {
      const t = i / 160;
      const r = t * size * 0.44;
      const a = baseAngle + t * 4.8 + Math.sin(i * 1.7) * 0.14;
      const spread = (1.0 - t * 0.45) * 18;
      const px = Math.cos(a) * r + (Math.sin(i * 12.3 + arm) * spread);
      const py = Math.sin(a) * r + (Math.cos(i * 9.7 + arm) * spread);
      const rad = (1.0 - t * 0.65) * 4.2 + 0.8;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,210,0.68)' : i % 3 === 1 ? 'rgba(148,224,255,0.52)' : 'rgba(226,142,255,0.48)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Bright radiant galactic core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.14);
  core.addColorStop(0, 'rgba(255, 252, 235, 1)');
  core.addColorStop(0.45, 'rgba(255, 220, 140, 0.78)');
  core.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a sleek futuristic illuminated spacecraft with cockpit canopy, wings, and glowing thrusters.
 */
function createSpacecraft(
  hullMat: THREE.Material,
  glassMat: THREE.Material,
  glowMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Streamlined fuselage
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.75, 8), hullMat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.1, 1.0, 0.62);
  g.add(body);

  // Mid hull fairing
  const mid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.85), hullMat);
  mid.position.set(0, 0, -0.22);
  g.add(mid);

  // Glowing cyan cockpit canopy
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glassMat);
  cockpit.scale.set(0.95, 0.62, 1.65);
  cockpit.position.set(0, 0.12, 0.15);
  g.add(cockpit);

  // Swept delta wings
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.56), hullMat);
  wingL.position.set(-0.56, -0.02, -0.35);
  wingL.rotation.y = 0.28;
  g.add(wingL);
  const wingR = wingL.clone();
  wingR.position.x = 0.56;
  wingR.rotation.y = -0.28;
  g.add(wingR);

  // Glowing wingtip strips
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), glowMat);
  tipL.position.set(-0.98, -0.02, -0.45);
  g.add(tipL);
  const tipR = tipL.clone();
  tipR.position.x = 0.98;
  g.add(tipR);

  // Twin rear thruster rings
  for (const tx of [-0.18, 0.18]) {
    const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 8), glowMat);
    thr.rotation.x = Math.PI / 2;
    thr.position.set(tx, 0, -0.78);
    g.add(thr);
  }

  return g;
}

/**
 * Builds a floating craggy planetoid / asteroid island base with tapered underside.
 */
function createFloatingPlanetoidBase(
  radius: number,
  depth: number,
  topMat: THREE.Material,
  rockMat: THREE.Material,
  seed: number
): THREE.Group {
  const g = new THREE.Group();

  // Craggy tapered rock underside
  const underGeo = new THREE.ConeGeometry(radius, depth, 14, 3);
  const uPos = underGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uPos.count; i++) {
    const x = uPos.getX(i);
    const y = uPos.getY(i);
    const z = uPos.getZ(i);
    const disp = 0.85 + 0.24 * Math.sin(x * 1.3 + seed) * Math.cos(z * 1.4 - seed * 0.7) + 0.1 * Math.sin(y * 2.1);
    uPos.setXYZ(i, x * disp, y, z * disp);
  }
  underGeo.computeVertexNormals();
  const underMesh = new THREE.Mesh(underGeo, rockMat);
  underMesh.rotation.x = Math.PI;
  underMesh.position.y = -depth * 0.5;
  underMesh.castShadow = true;
  underMesh.receiveShadow = true;
  g.add(underMesh);

  // Sculpted upper plateau cap
  const topGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 1.02, 0.55, 18);
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = 0.15;
  topMesh.receiveShadow = true;
  g.add(topMesh);

  return g;
}

/**
 * Builds a futuristic geodesic glass dome with structural ribs and warm illuminated interior.
 */
function createSpaceGeodesicDome(
  radius: number,
  glassMat: THREE.Material,
  ribMat: THREE.Material,
  baseMat: THREE.Material,
  warmGlowMat: THREE.Material,
  cyanGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.05, radius * 1.12, 0.48, 24),
    baseMat
  );
  baseRing.position.y = 0.24;
  g.add(baseRing);

  const glowBand = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.04, 0.065, 8, 32),
    cyanGlowMat
  );
  glowBand.rotation.x = Math.PI / 2;
  glowBand.position.y = 0.5;
  g.add(glowBand);

  // Interior warm illuminated core
  const innerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.52, radius * 0.65, radius * 0.55, 12),
    warmGlowMat
  );
  innerCore.position.y = 0.48 + radius * 0.26;
  g.add(innerCore);

  // Transparent glass dome shell
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    glassMat
  );
  dome.position.y = 0.46;
  g.add(dome);

  // Meridian ribs
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.008, 0.04, 6, 18, Math.PI),
      ribMat
    );
    rib.position.y = 0.46;
    rib.rotation.y = (i / 6) * Math.PI;
    g.add(rib);
  }

  return g;
}

/**
 * Builds a glowing interplanetary light-bridge connecting two cosmic destinations.
 */
function createInterplanetaryLightBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  arcLift: number,
  bridgeMat: THREE.Material,
  ringMat: THREE.Material
): { group: THREE.Group; curve: THREE.CatmullRomCurve3 } {
  const g = new THREE.Group();
  const mid = start.clone().lerp(end, 0.5);
  mid.y += arcLift;
  const curve = new THREE.CatmullRomCurve3([start, mid, end]);

  // Core glowing energy lane
  const mainTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.14, 8, false), bridgeMat);
  g.add(mainTube);

  // Parallel guide rails
  const sideOffset = new THREE.Vector3().subVectors(end, start).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.32);
  for (const sign of [-1, 1]) {
    const railCurve = new THREE.CatmullRomCurve3([
      start.clone().addScaledVector(sideOffset, sign),
      mid.clone().addScaledVector(sideOffset, sign),
      end.clone().addScaledVector(sideOffset, sign),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.045, 6, false), ringMat));
  }

  // Spaced glowing navigation rings along the bridge
  const ringCount = Math.max(3, Math.floor(curve.getLength() / 3.4));
  const tangent = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const quat = new THREE.Quaternion();
  for (let i = 1; i < ringCount; i++) {
    const t = i / ringCount;
    const pt = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();
    quat.setFromUnitVectors(zAxis, tangent);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.036, 6, 14), ringMat);
    ring.position.copy(pt);
    ring.quaternion.copy(quat);
    g.add(ring);
  }

  return { group: g, curve };
}

/**
 * Builds the complete interactive 3D Galaxy Zone World Map (Batch 7)
 * faithfully preserving the geographical layout, Central Space Station hub,
 * all 10 approved sublocations, interplanetary light-bridges, swirling nebulae,
 * spiral galaxies, and cruising spaceships from the uploaded map reference.
 */
export function buildGalaxyZoneWorldMap(textures: GalaxyZoneTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'GalaxyZoneWorldMap';

  const defaultCameraPosition = new THREE.Vector3(0.0, 20.5, 36.8);
  const defaultCameraTarget = new THREE.Vector3(0.2, 2.2, -0.4);
  const portraitCameraPosition = new THREE.Vector3(0.0, 31.0, 46.5);

  // ==================== SHARED MATERIALS ====================
  const alloyMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.modernTex, 2, 2),
    color: 0xb8c8e2,
    emissive: 0x162442,
    emissiveIntensity: 0.3,
    roughness: 0.34,
    metalness: 0.62,
  });
  const whiteHullMat = new THREE.MeshStandardMaterial({
    color: 0xe6eefc,
    emissive: 0x1b2b4a,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.45,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4868,
    emissive: 0x0c1428,
    emissiveIntensity: 0.25,
    roughness: 0.42,
    metalness: 0.72,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffd888,
    emissive: 0xc88a28,
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.78,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x9cf0ff,
    emissive: 0x26c8ee,
    emissiveIntensity: 1.28,
    roughness: 0.16,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a6,
    emissive: 0xf0a030,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffc878,
    emissive: 0xf07820,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffa6ee,
    emissive: 0xd842ee,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x62d8ff,
    emissive: 0x0c3c68,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.16,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const spaceRockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.volcanicCliffTex, 2, 2),
    color: 0x484e68,
    emissive: 0x101428,
    emissiveIntensity: 0.28,
    roughness: 0.88,
    flatShading: true,
  });
  const asteroidBrownMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 2, 2),
    color: 0x6c5c52,
    emissive: 0x1c1410,
    emissiveIntensity: 0.25,
    roughness: 0.9,
    flatShading: true,
  });
  const lunarSurfaceMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 3, 3),
    color: 0x9aa4b6,
    emissive: 0x1a2234,
    emissiveIntensity: 0.22,
    roughness: 0.86,
  });
  const bridgeEnergyMat = new THREE.MeshStandardMaterial({
    color: 0x6ee6ff,
    emissive: 0x26b8f0,
    emissiveIntensity: 1.12,
    transparent: true,
    opacity: 0.72,
    roughness: 0.18,
  });
  const bridgeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffdc92,
    emissive: 0xe69830,
    emissiveIntensity: 1.05,
    roughness: 0.22,
  });

  const softGlowTex = createSoftGlowSpriteTexture();
  const portalRingMat = createPortalRingShader();
  const skyMat = createGalaxySkyShader();
  const nebulaVortexMat = createNebulaVortexShader();
  const waterfallMat = createWaterfallShader();

  // ==================== 1. DEEP SPACE SKY DOME, STARFIELD & SPIRAL GALAXIES ====================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 32, 20), skyMat);
  group.add(skyDome);

  // 3D Multi-colour Twinkling Starfield & Cosmic Stardust
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0x9ce8ff),
    new THREE.Color(0xffe6a6),
    new THREE.Color(0xd8a6ff),
    new THREE.Color(0xff9ee4),
  ];
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 73.13) % 360) * (Math.PI / 180);
    const phi = Math.acos(2 * (((i * 41.77) % 1000) / 1000) - 1);
    const r = 46 + ((i * 19.31) % 68);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) * 0.75 + 6;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = starPalette[i % starPalette.length];
    starCol[i * 3] = c.r;
    starCol[i * 3 + 1] = c.g;
    starCol[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 0.38,
      map: softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(starPoints);

  // Drifting cosmic stardust particles throughout the playable galaxy plane
  const dustCount = 220;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBaseY = new Float32Array(dustCount);
  const dustPhase = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (((i * 61.7) % 100) / 100 - 0.5) * 48;
    const by = -1.5 + (((i * 37.3) % 100) / 100) * 14;
    dustPos[i * 3 + 1] = by;
    dustPos[i * 3 + 2] = (((i * 83.9) % 100) / 100 - 0.5) * 34;
    dustBaseY[i] = by;
    dustPhase[i] = i * 0.53;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.34,
      map: softGlowTex,
      color: 0xa6e8ff,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(dustPoints);

  // Grand Swirling Spiral Galaxy behind Galactic Viewpoint (mid-left landmark from reference map!)
  const westGalaxyTex = createSpiralGalaxyTexture(
    'rgba(255, 232, 168, 0.95)',
    'rgba(186, 118, 255, 0.52)',
    'rgba(54, 116, 224, 0.22)'
  );
  const westGalaxyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(17.5, 17.5),
    new THREE.MeshBasicMaterial({
      map: westGalaxyTex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  westGalaxyMesh.position.set(-24.0, 5.2, -7.8);
  westGalaxyMesh.rotation.set(-0.48, 0.52, 0.25);
  group.add(westGalaxyMesh);

  // Upper-Right Distant Spiral Galaxy (between Alien Planet & Crystal Planet)
  const neGalaxyTex = createSpiralGalaxyTexture(
    'rgba(255, 228, 178, 0.9)',
    'rgba(128, 186, 255, 0.45)',
    'rgba(120, 62, 198, 0.18)'
  );
  const neGalaxyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 9.2),
    new THREE.MeshBasicMaterial({
      map: neGalaxyTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  neGalaxyMesh.position.set(11.6, 10.2, -19.5);
  neGalaxyMesh.rotation.set(-0.35, -0.28, -0.4);
  group.add(neGalaxyMesh);

  // Cosmic Backdrop Planets & Moons matching the uploaded Galaxy Zone map
  const backdropPlanets: Array<{
    pos: [number, number, number];
    r: number;
    col: number;
    emissive: number;
    hasRing?: boolean;
  }> = [
    { pos: [9.0, 2.2, -4.6], r: 2.55, col: 0x3b3d68, emissive: 0x161838 },
    { pos: [-21.4, 5.8, -13.6], r: 1.15, col: 0x7682a4, emissive: 0x1a2238 },
    { pos: [-19.2, 3.6, -7.2], r: 0.92, col: 0x627098, emissive: 0x182038 },
    { pos: [-9.2, 8.2, -16.8], r: 1.05, col: 0x5c6488, emissive: 0x141a30 },
    { pos: [2.0, -0.4, 5.4], r: 0.88, col: 0x4e5c8a, emissive: 0x182042 },
    { pos: [28.5, 9.2, -18.0], r: 6.2, col: 0x2a385c, emissive: 0x101c3a, hasRing: true },
  ];
  for (const bp of backdropPlanets) {
    const pg = new THREE.Group();
    pg.position.set(bp.pos[0], bp.pos[1], bp.pos[2]);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(bp.r, 24, 18),
      new THREE.MeshStandardMaterial({
        map: configureTileTex(textures.cliffTex, 2, 1),
        color: bp.col,
        emissive: bp.emissive,
        emissiveIntensity: 0.42,
        roughness: 0.72,
      })
    );
    pg.add(sphere);
    if (bp.hasRing) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(bp.r * 1.28, bp.r * 1.62, 36),
        new THREE.MeshBasicMaterial({
          color: 0x8cc8ff,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.y = 0.25;
      pg.add(ring);
    }
    group.add(pg);
  }

  // ==================== 2. SUBLOCATION 1: CENTRAL SPACE STATION (CENTER HUB) ====================
  const centralGroup = new THREE.Group();
  centralGroup.position.set(0.0, 1.4, 0.2);

  // Lower reactor core & under-hull cone
  const lowerHull = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.4, 1.8, 24), darkMetalMat);
  lowerHull.position.y = -0.9;
  centralGroup.add(lowerHull);
  const underBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), cyanGlowMat);
  underBeacon.position.y = -1.95;
  centralGroup.add(underBeacon);

  // Central inner hub deck
  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.45, 0.72, 28), alloyMat);
  innerDeck.position.y = 0.25;
  innerDeck.castShadow = true;
  innerDeck.receiveShadow = true;
  centralGroup.add(innerDeck);

  // Central glowing cyan geodesic dome
  const centralDome = createSpaceGeodesicDome(2.05, glassMat, cyanGlowMat, alloyMat, goldGlowMat, cyanGlowMat);
  centralDome.position.y = 0.55;
  centralGroup.add(centralDome);

  // Tall glowing central spire rising through the dome
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 2.8, 12), whiteHullMat);
  spireBase.position.y = 2.65;
  centralGroup.add(spireBase);
  const spireCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 4.1, 10), cyanGlowMat);
  spireCore.position.y = 3.55;
  centralGroup.add(spireCore);
  const spireRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 8, 28), cyanGlowMat);
  spireRing1.rotation.x = Math.PI / 2;
  spireRing1.position.y = 3.45;
  centralGroup.add(spireRing1);
  const spireTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), cyanGlowMat);
  spireTip.position.y = 5.75;
  centralGroup.add(spireTip);

  // Slowly rotating grand outer orbital ring with glowing track & docking modules
  const orbitalRingGroup = new THREE.Group();
  orbitalRingGroup.position.y = 0.35;
  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.62, 12, 48), alloyMat);
  mainRing.rotation.x = Math.PI / 2;
  mainRing.scale.set(1, 1, 0.52);
  orbitalRingGroup.add(mainRing);

  const ringGlowTop = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.08, 8, 48), cyanGlowMat);
  ringGlowTop.rotation.x = Math.PI / 2;
  ringGlowTop.position.y = 0.34;
  orbitalRingGroup.add(ringGlowTop);

  const ringGlowOuter = new THREE.Mesh(new THREE.TorusGeometry(5.78, 0.06, 8, 48), goldGlowMat);
  ringGlowOuter.rotation.x = Math.PI / 2;
  ringGlowOuter.position.y = 0.04;
  orbitalRingGroup.add(ringGlowOuter);

  // 8 radial connecting spokes & docking arms around the ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 2.5), darkMetalMat);
    spoke.position.set(Math.sin(a) * 3.85, 0.0, Math.cos(a) * 3.85);
    spoke.rotation.y = a;
    orbitalRingGroup.add(spoke);

    // Outer docking pier / module pod
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 1.35), whiteHullMat);
    pod.position.set(Math.sin(a) * 6.05, 0.04, Math.cos(a) * 6.05);
    pod.rotation.y = a;
    orbitalRingGroup.add(pod);
    addWarmGlowBox(orbitalRingGroup, 0.55, 0.16, 0.8, Math.sin(a) * 6.05, 0.16, Math.cos(a) * 6.05, 0xffe49c, 1.4);

    // Alternating small dome or comm tower on the ring
    if (i % 2 === 0) {
      const miniDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        glassMat
      );
      miniDome.position.set(Math.sin(a) * 5.15, 0.32, Math.cos(a) * 5.15);
      orbitalRingGroup.add(miniDome);
    } else {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.25, 8), whiteHullMat);
      tower.position.set(Math.sin(a) * 5.15, 0.85, Math.cos(a) * 5.15);
      orbitalRingGroup.add(tower);
    }
  }
  centralGroup.add(orbitalRingGroup);
  group.add(centralGroup);

  // ==================== 3. SUBLOCATION 2: LUNAR BASE (UPPER-LEFT) ====================
  const lunarGroup = new THREE.Group();
  lunarGroup.position.set(-14.2, 4.2, -10.0);

  // Sculpted curved moon horizon surface
  const moonShell = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
    lunarSurfaceMat
  );
  moonShell.scale.set(1.15, 0.52, 0.96);
  moonShell.position.y = -2.2;
  moonShell.receiveShadow = true;
  lunarGroup.add(moonShell);

  // Lunar craters
  for (const [cx, cz, cr] of [
    [-3.4, 0.8, 0.82],
    [2.8, 1.2, 0.65],
    [-1.4, 2.2, 0.72],
    [3.6, -1.2, 0.58],
  ]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(cr, 0.12, 6, 16), lunarSurfaceMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(cx, 0.28, cz);
    lunarGroup.add(rim);
  }

  // Lunar habitat domes & research buildings
  const lunarDome1 = createSpaceGeodesicDome(1.25, glassMat, goldTrimMat, whiteHullMat, goldGlowMat, cyanGlowMat);
  lunarDome1.position.set(-2.1, 0.28, -0.5);
  lunarGroup.add(lunarDome1);

  const lunarDome2 = createSpaceGeodesicDome(0.88, glassMat, cyanGlowMat, whiteHullMat, goldGlowMat, cyanGlowMat);
  lunarDome2.position.set(1.6, 0.28, 0.65);
  lunarGroup.add(lunarDome2);

  // Tall lunar communication spires
  for (const [sx, sz, sh] of [
    [0.0, -0.8, 3.3],
    [0.75, -1.0, 2.4],
    [-0.7, -1.1, 2.1],
  ]) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, sh, 8), whiteHullMat);
    spire.position.set(sx, 0.35 + sh * 0.5, sz);
    lunarGroup.add(spire);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), goldGlowMat);
    tip.position.set(sx, 0.4 + sh, sz);
    lunarGroup.add(tip);
  }

  // Research wing & glowing landing pad
  const labWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.15), whiteHullMat);
  labWing.position.set(-0.2, 0.62, 0.45);
  lunarGroup.add(labWing);
  addWarmGlowBox(lunarGroup, 2.2, 0.24, 1.2, -0.2, 0.66, 0.45, 0xffe49e, 1.45);

  const lunarPad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.18, 0.14, 18), darkMetalMat);
  lunarPad.position.set(2.4, 0.38, -0.35);
  lunarGroup.add(lunarPad);
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 6, 20), goldGlowMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(2.4, 0.47, -0.35);
  lunarGroup.add(padRing);
  group.add(lunarGroup);

  // ==================== 4. SUBLOCATION 3: ALIEN PLANET (UPPER-CENTER-RIGHT) ====================
  const alienGroup = new THREE.Group();
  alienGroup.position.set(3.6, 4.4, -10.4);

  const alienTopMat = new THREE.MeshStandardMaterial({
    color: 0x2d6870,
    emissive: 0x163848,
    emissiveIntensity: 0.36,
    roughness: 0.72,
  });
  alienGroup.add(createFloatingPlanetoidBase(4.6, 3.2, alienTopMat, spaceRockMat, 3.4));

  // Exotic sculpted rock spires & central cliff ridge
  const alienPeakC = createSculptedCliffCluster(1.65, 3.2, 2.2, spaceRockMat, true);
  alienPeakC.position.set(0.1, 0.35, -1.65);
  alienGroup.add(alienPeakC);
  const alienPeakR = createSculptedCliffCluster(1.15, 2.6, 5.1, spaceRockMat, true);
  alienPeakR.position.set(1.9, 0.35, -1.45);
  alienGroup.add(alienPeakR);
  const alienPeakL = createSculptedCliffCluster(1.2, 2.3, 7.3, spaceRockMat, true);
  alienPeakL.position.set(-1.8, 0.35, -1.25);
  alienGroup.add(alienPeakL);

  // Glowing alien waterfall & pool
  const alienWf = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.45), waterfallMat);
  alienWf.position.set(0.15, 1.45, -0.45);
  alienGroup.add(alienWf);
  const alienPool = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 20),
    new THREE.MeshStandardMaterial({
      color: 0x38f2ff,
      emissive: 0x16a8c8,
      emissiveIntensity: 0.9,
      roughness: 0.14,
    })
  );
  alienPool.rotation.x = -Math.PI / 2;
  alienPool.position.set(0.15, 0.45, 0.85);
  alienGroup.add(alienPool);

  // Bioluminescent magenta, pink, cyan & gold alien flora canopies
  const floraSpecs: Array<[number, number, number, number]> = [
    [-2.6, 0.6, 0.95, 0xff52c8],
    [-1.9, 1.6, 0.78, 0x42f5e6],
    [2.4, 0.8, 0.92, 0xff62b2],
    [1.8, 1.85, 0.74, 0x9864ff],
    [-2.8, -0.6, 0.82, 0xff82e2],
    [2.7, -0.4, 0.86, 0x46e8ff],
    [-0.9, 2.1, 0.65, 0xffb84c],
    [0.95, 2.15, 0.68, 0xff52c8],
  ];
  for (const [fx, fz, sc, col] of floraSpecs) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08 * sc, 0.15 * sc, 1.1 * sc, 6),
      new THREE.MeshStandardMaterial({ color: 0x46285a, roughness: 0.7 })
    );
    stem.position.set(fx, 0.42 + 0.55 * sc, fz);
    alienGroup.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.68 * sc, 10, 8),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.95,
        roughness: 0.35,
      })
    );
    cap.scale.set(1.15, 0.56, 1.15);
    cap.position.set(fx, 0.42 + 1.15 * sc, fz);
    alienGroup.add(cap);
  }
  group.add(alienGroup);

  // ==================== 5. SUBLOCATION 4: CRYSTAL PLANET (UPPER-RIGHT) ====================
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(15.8, 4.0, -8.8);

  const crystalTopMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c78,
    emissive: 0x241664,
    emissiveIntensity: 0.52,
    roughness: 0.32,
    metalness: 0.35,
  });
  crystalGroup.add(createFloatingPlanetoidBase(5.0, 3.6, crystalTopMat, spaceRockMat, 6.2));

  // Giant glowing cyan, sapphire & violet crystal mountains/spires
  const crystalMaterials: THREE.MeshStandardMaterial[] = [];
  const crystalSpireSpecs: Array<[number, number, number, number, number, number, number]> = [
    [0.2, -0.8, 0.85, 5.2, 0x52e8ff, 0.08, -0.05],
    [-1.4, -0.4, 0.72, 4.1, 0x8a64ff, -0.18, 0.12],
    [1.6, -0.5, 0.76, 4.3, 0x44b8ff, 0.2, 0.08],
    [-2.5, 0.6, 0.58, 3.1, 0xc05cff, -0.26, -0.1],
    [2.6, 0.7, 0.62, 3.2, 0x62f2ff, 0.25, -0.12],
    [-0.6, 0.9, 0.52, 2.7, 0x72c8ff, -0.1, 0.16],
    [1.1, 1.1, 0.55, 2.9, 0xa86eff, 0.12, 0.18],
    [-1.8, -1.6, 0.62, 3.6, 0x4ec8ff, -0.14, -0.18],
    [1.8, -1.7, 0.58, 3.5, 0x9c5eff, 0.16, -0.16],
  ];
  for (const [cx, cz, cr, ch, col, rx, rz] of crystalSpireSpecs) {
    const cMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.24,
      transparent: true,
      opacity: 0.88,
    });
    crystalMaterials.push(cMat);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 6), cMat);
    spire.position.set(cx, 0.35 + ch * 0.48, cz);
    spire.rotation.set(rx, cx * 0.7, rz);
    crystalGroup.add(spire);
  }

  // Illuminated circular crystal landing plaza at front-left of Crystal Planet
  const crystalPad = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 24), cyanGlowMat);
  crystalPad.rotation.x = Math.PI / 2;
  crystalPad.position.set(-2.2, 0.52, 1.65);
  crystalGroup.add(crystalPad);
  group.add(crystalGroup);

  // ==================== 6. SUBLOCATION 5: COSMIC OBSERVATORY (MIDDLE-RIGHT) ====================
  const obsGroup = new THREE.Group();
  obsGroup.position.set(16.8, 1.8, -0.2);

  obsGroup.add(createFloatingPlanetoidBase(4.5, 3.0, lunarSurfaceMat, spaceRockMat, 8.7));

  // Twin silver observatory domes flanking the giant telescope
  for (const [dx, dz, dr] of [
    [-2.05, -0.35, 1.15],
    [2.15, -0.25, 1.05],
  ]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(dr * 1.04, dr * 1.08, 0.72, 18), whiteHullMat);
    base.position.set(dx, 0.74, dz);
    obsGroup.add(base);
    addWarmGlowBox(obsGroup, dr * 1.4, 0.22, dr * 1.4, dx, 0.76, dz, 0xffe096, 1.4);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(dr, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      alloyMat
    );
    dome.position.set(dx, 1.08, dz);
    obsGroup.add(dome);
    // Observatory shutter slit
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.24, dr * 0.9, dr * 0.85), darkMetalMat);
    slit.position.set(dx, 1.45, dz + dr * 0.35);
    obsGroup.add(slit);
  }

  // Giant angled astronomical telescope / dish in center
  const teleMount = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 0.95, 16), darkMetalMat);
  teleMount.position.set(0.1, 0.85, -0.1);
  obsGroup.add(teleMount);

  const telescopePivot = new THREE.Group();
  telescopePivot.position.set(0.1, 1.55, -0.1);
  telescopePivot.rotation.set(-0.55, 0.38, -0.22);

  const dishRing = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.18, 0.95, 22, 1, true), alloyMat);
  telescopePivot.add(dishRing);
  const dishBack = new THREE.Mesh(new THREE.SphereGeometry(1.18, 18, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), darkMetalMat);
  dishBack.position.y = -0.35;
  telescopePivot.add(dishBack);
  const dishGlowRim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 8, 28), cyanGlowMat);
  dishGlowRim.rotation.x = Math.PI / 2;
  dishGlowRim.position.y = 0.48;
  telescopePivot.add(dishGlowRim);
  const focalSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.65, 8), cyanGlowMat);
  focalSpire.position.y = 0.72;
  telescopePivot.add(focalSpire);
  obsGroup.add(telescopePivot);
  group.add(obsGroup);

  // ==================== 7. SUBLOCATION 6: NEBULA ZONE (LOWER-RIGHT) ====================
  const nebulaGroup = new THREE.Group();
  nebulaGroup.position.set(14.8, 0.8, 8.8);

  // Animated swirling cosmic nebula vortex disc
  const nebulaDisc = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 13.2), nebulaVortexMat);
  nebulaDisc.rotation.x = -Math.PI / 2;
  nebulaDisc.position.y = -0.35;
  nebulaGroup.add(nebulaDisc);

  // Secondary angled nebula cloud veil for 3D depth
  const nebulaVeil = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 10.4), nebulaVortexMat);
  nebulaVeil.rotation.set(-Math.PI * 0.32, 0.4, 0.2);
  nebulaVeil.position.y = 0.6;
  nebulaGroup.add(nebulaVeil);

  // Futuristic circular ring observation platform hovering over the nebula
  const nebRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.24, 10, 36), alloyMat);
  nebRing.rotation.x = Math.PI / 2;
  nebRing.position.y = 0.55;
  nebulaGroup.add(nebRing);

  const nebGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.06, 8, 36), magentaGlowMat);
  nebGlowRing.rotation.x = Math.PI / 2;
  nebGlowRing.position.y = 0.72;
  nebulaGroup.add(nebGlowRing);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.65, 6), whiteHullMat);
    pylon.position.set(Math.cos(a) * 2.65, 1.35, Math.sin(a) * 2.65);
    nebulaGroup.add(pylon);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), cyanGlowMat);
    orb.position.set(Math.cos(a) * 2.65, 2.22, Math.sin(a) * 2.65);
    nebulaGroup.add(orb);
  }
  group.add(nebulaGroup);

  // ==================== 8. SUBLOCATION 7: SPACE RESEARCH CENTRE (LOWER-CENTER-RIGHT) ====================
  const researchGroup = new THREE.Group();
  researchGroup.position.set(5.8, 1.0, 10.6);

  researchGroup.add(createFloatingPlanetoidBase(4.5, 3.2, darkMetalMat, spaceRockMat, 11.2));

  // Large central geodesic laboratory dome
  const resDome = createSpaceGeodesicDome(1.55, glassMat, cyanGlowMat, whiteHullMat, goldGlowMat, cyanGlowMat);
  resDome.position.set(-1.1, 0.38, -0.35);
  researchGroup.add(resDome);

  // Twin tall white futuristic research/comm towers
  for (const [tx, tz, th] of [
    [1.35, -0.95, 3.6],
    [2.1, -0.45, 2.6],
  ]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, th, 10), whiteHullMat);
    tw.position.set(tx, 0.42 + th * 0.5, tz);
    researchGroup.add(tw);
    addWarmGlowBox(researchGroup, 0.62, th * 0.45, 0.62, tx, 0.42 + th * 0.55, tz, 0xffe49c, 1.3);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.0, 6), cyanGlowMat);
    ant.position.set(tx, 0.42 + th + 0.45, tz);
    researchGroup.add(ant);
  }

  // Connected lab corridors & illuminated circular research pad
  const resWing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 1.25), whiteHullMat);
  resWing.position.set(0.35, 0.75, 0.85);
  researchGroup.add(resWing);
  addWarmGlowBox(researchGroup, 2.0, 0.25, 1.3, 0.35, 0.78, 0.85, 0x8ef2ff, 1.35);

  const resPad = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.06, 6, 24), cyanGlowMat);
  resPad.rotation.x = Math.PI / 2;
  resPad.position.set(1.55, 0.48, 1.45);
  researchGroup.add(resPad);
  group.add(researchGroup);

  // ==================== 9. SUBLOCATION 8: ASTEROID STATION (LOWER-CENTER-LEFT) ====================
  const asteroidGroup = new THREE.Group();
  asteroidGroup.position.set(-7.2, 1.0, 10.8);

  // Craggy brown/slate asteroid formation
  asteroidGroup.add(createFloatingPlanetoidBase(4.6, 3.8, asteroidBrownMat, asteroidBrownMat, 14.5));
  const cragBack = createSculptedCliffCluster(1.9, 2.8, 9.1, asteroidBrownMat, true);
  cragBack.position.set(1.2, 0.35, -1.6);
  asteroidGroup.add(cragBack);

  // Warm amber-lit mining & industrial research modules
  const mineMain = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 1.65), darkMetalMat);
  mineMain.position.set(-0.35, 0.95, 0.15);
  asteroidGroup.add(mineMain);
  addWarmGlowBox(asteroidGroup, 2.1, 0.42, 1.72, -0.35, 1.0, 0.15, 0xff9e38, 1.85);

  // Industrial gantry crane / mining derrick tower
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.85, 0.68), darkMetalMat);
  gantry.position.set(-0.65, 2.15, -0.65);
  asteroidGroup.add(gantry);
  const craneArm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.26), goldTrimMat);
  craneArm.position.set(0.25, 3.35, -0.65);
  asteroidGroup.add(craneArm);
  const amberBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), amberGlowMat);
  amberBeacon.position.set(-0.65, 3.72, -0.65);
  asteroidGroup.add(amberBeacon);

  // Metallic walkways & amber-lit docking pad
  const mineWalk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.58), alloyMat);
  mineWalk.position.set(-1.6, 0.58, 1.15);
  mineWalk.rotation.y = 0.25;
  asteroidGroup.add(mineWalk);
  const minePad = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 6, 20), amberGlowMat);
  minePad.rotation.x = Math.PI / 2;
  minePad.position.set(1.65, 0.48, 1.15);
  asteroidGroup.add(minePad);
  group.add(asteroidGroup);

  // ==================== 10. SUBLOCATION 9: INTERPLANETARY DOCK (LOWER-LEFT) ====================
  const dockGroup = new THREE.Group();
  dockGroup.position.set(-16.2, 1.2, 4.8);

  // Main multi-berth metallic spaceport deck
  const dockMainDeck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 3.6), darkMetalMat);
  dockMainDeck.position.set(0, 0.1, 0);
  dockGroup.add(dockMainDeck);
  const dockGlowBorder = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.1, 3.75), cyanGlowMat);
  dockGlowBorder.position.set(0, 0.36, 0);
  dockGroup.add(dockGlowBorder);

  // Extended spacecraft docking piers
  for (const pz of [-1.25, 1.25]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 0.72), alloyMat);
    pier.position.set(3.8, 0.15, pz);
    dockGroup.add(pier);
  }

  // Tall spaceport traffic control tower
  const ctrlTower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 0.95), whiteHullMat);
  ctrlTower.position.set(-2.0, 1.85, -0.5);
  dockGroup.add(ctrlTower);
  addWarmGlowBox(dockGroup, 1.02, 0.55, 1.02, -2.0, 2.95, -0.5, 0xffe49e, 1.65);
  const ctrlAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.15, 6), cyanGlowMat);
  ctrlAnt.position.set(-2.0, 3.95, -0.5);
  dockGroup.add(ctrlAnt);

  // 4 parked sleek spacecraft at the docking berths
  const parkedSpecs: Array<[number, number, number, number]> = [
    [1.6, 0.58, -1.9, 0.35],
    [2.6, 0.58, 0.0, 0.12],
    [1.4, 0.58, 2.0, -0.25],
    [-0.4, 0.58, 1.4, 0.55],
  ];
  for (const [px, py, pz, ry] of parkedSpecs) {
    const ship = createSpacecraft(whiteHullMat, glassMat, cyanGlowMat, 0.85);
    ship.position.set(px, py, pz);
    ship.rotation.y = ry;
    dockGroup.add(ship);
  }
  group.add(dockGroup);

  // ==================== 11. SUBLOCATION 10: GALACTIC VIEWPOINT (MIDDLE-LEFT) ====================
  const viewpointGroup = new THREE.Group();
  viewpointGroup.position.set(-16.6, 2.6, -2.8);

  // Tapered futuristic observation pedestal
  const vpPedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.85, 2.4, 24), darkMetalMat);
  vpPedestal.position.y = -1.2;
  viewpointGroup.add(vpPedestal);

  // Circular glass-and-gold panoramic observation deck
  const vpDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.3, 0.32, 32), alloyMat);
  vpDeck.position.y = 0.16;
  viewpointGroup.add(vpDeck);

  const vpGoldRim = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.09, 8, 40), goldTrimMat);
  vpGoldRim.rotation.x = Math.PI / 2;
  vpGoldRim.position.y = 0.34;
  viewpointGroup.add(vpGoldRim);

  // Translucent glass perimeter railing + golden stanchions
  const vpRailGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(3.42, 3.42, 0.72, 32, 1, true),
    glassMat
  );
  vpRailGlass.position.y = 0.7;
  viewpointGroup.add(vpRailGlass);

  const vpTopRail = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.055, 8, 40), goldGlowMat);
  vpTopRail.rotation.x = Math.PI / 2;
  vpTopRail.position.y = 1.06;
  viewpointGroup.add(vpTopRail);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.76, 6), goldTrimMat);
    post.position.set(Math.cos(a) * 3.42, 0.7, Math.sin(a) * 3.42);
    viewpointGroup.add(post);
  }

  // Luminous cyan celestial fountain / hologram beacon at center of Galactic Viewpoint
  const vpHologram = new THREE.Group();
  vpHologram.position.y = 1.25;
  const holoOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), cyanGlowMat);
  vpHologram.add(holoOrb);
  const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 8, 28), goldGlowMat);
  holoRing.rotation.x = Math.PI * 0.38;
  vpHologram.add(holoRing);
  viewpointGroup.add(vpHologram);
  group.add(viewpointGroup);

  // ==================== 12. INTERPLANETARY LIGHT-BRIDGES & CRUISING SPACECRAFT ====================
  const bridgeSpecs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    // Radial bridges from Central Space Station to surrounding worlds
    [new THREE.Vector3(-3.8, 1.7, -3.5), new THREE.Vector3(-11.4, 4.4, -8.2), 1.4], // -> Lunar Base
    [new THREE.Vector3(1.8, 1.7, -4.6), new THREE.Vector3(3.2, 4.6, -7.2), 1.2], // -> Alien Planet
    [new THREE.Vector3(4.8, 1.7, -2.8), new THREE.Vector3(12.2, 4.3, -6.8), 1.6], // -> Crystal Planet
    [new THREE.Vector3(5.6, 1.7, 0.0), new THREE.Vector3(12.8, 2.2, -0.2), 1.1], // -> Cosmic Observatory
    [new THREE.Vector3(2.8, 1.7, 4.8), new THREE.Vector3(4.8, 1.4, 7.2), 0.9], // -> Space Research Centre
    [new THREE.Vector3(-3.2, 1.7, 4.5), new THREE.Vector3(-5.6, 1.4, 7.6), 0.9], // -> Asteroid Station
    [new THREE.Vector3(-5.5, 1.7, 2.2), new THREE.Vector3(-12.2, 1.5, 4.2), 0.8], // -> Interplanetary Dock
    [new THREE.Vector3(-5.6, 1.7, -1.2), new THREE.Vector3(-13.2, 2.9, -2.6), 1.2], // -> Galactic Viewpoint
    // Outer interplanetary connecting lanes
    [new THREE.Vector3(15.6, 2.2, 3.2), new THREE.Vector3(14.8, 1.5, 6.2), 0.9], // Observatory -> Nebula Zone
    [new THREE.Vector3(-13.0, 1.5, 6.6), new THREE.Vector3(-10.2, 1.4, 9.6), 0.8], // Dock -> Asteroid Station
    [new THREE.Vector3(-3.2, 1.4, 10.6), new THREE.Vector3(2.2, 1.4, 10.6), 0.8], // Asteroid -> Research Centre
  ];

  const flightRoutes: THREE.CatmullRomCurve3[] = [];
  for (const [s, e, lift] of bridgeSpecs) {
    const br = createInterplanetaryLightBridge(s, e, lift, bridgeEnergyMat, bridgeGoldMat);
    group.add(br.group);
    flightRoutes.push(br.curve);
  }

  // Animated cruising spaceships gliding along the interplanetary routes
  const cruisingShips: Array<{
    mesh: THREE.Group;
    curve: THREE.CatmullRomCurve3;
    speed: number;
    phase: number;
    yOffset: number;
  }> = [];
  for (let i = 0; i < 7; i++) {
    const route = flightRoutes[i % flightRoutes.length];
    const ship = createSpacecraft(
      whiteHullMat,
      glassMat,
      i % 2 === 0 ? cyanGlowMat : goldGlowMat,
      0.72
    );
    group.add(ship);
    cruisingShips.push({
      mesh: ship,
      curve: route,
      speed: 0.14 + (i % 3) * 0.04,
      phase: i * 0.17,
      yOffset: 0.72 + (i % 2) * 0.35,
    });
  }

  // ==================== 13. FLOATING ASTEROID BELT & ATMOSPHERIC GLOW HALOS ====================
  const floatingAsteroids: Array<{
    mesh: THREE.Mesh;
    baseY: number;
    speed: number;
    phase: number;
    rotSpeed: number;
  }> = [];
  const asteroidGeo = new THREE.DodecahedronGeometry(0.65, 0);
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const radX = 21.5 + ((i * 7) % 9);
    const radZ = 14.5 + ((i * 5) % 7);
    const ax = Math.cos(a) * radX + Math.sin(i * 3.1) * 1.8;
    const az = Math.sin(a) * radZ + Math.cos(i * 2.7) * 1.5;
    const ay = -1.2 + ((i * 11) % 10) * 0.72;
    const sc = 0.45 + ((i * 13) % 10) * 0.11;
    const rock = new THREE.Mesh(asteroidGeo, i % 2 === 0 ? spaceRockMat : asteroidBrownMat);
    rock.position.set(ax, ay, az);
    rock.scale.set(sc * 1.15, sc * 0.85, sc);
    rock.rotation.set(i * 0.6, i * 1.1, i * 0.4);
    group.add(rock);
    floatingAsteroids.push({
      mesh: rock,
      baseY: ay,
      speed: 0.65 + (i % 5) * 0.14,
      phase: i * 0.8,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 4) * 0.05),
    });
  }

  // Soft cosmic glow halos over hero landmarks
  const haloSpecs: Array<[number, number, number, number, number]> = [
    [0.0, 4.4, 0.2, 0x4eeeff, 11.5],
    [15.8, 6.8, -8.8, 0x7cb8ff, 9.6],
    [14.8, 1.8, 8.8, 0xe864ff, 11.2],
    [3.6, 6.2, -10.4, 0xff7ae2, 8.0],
    [-16.6, 4.2, -2.8, 0xffd27a, 7.8],
    [-7.2, 3.2, 10.8, 0xff9e42, 7.2],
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

  // ==================== 14. INTERACTIVE SUBLOCATION HIT TARGETS & HIGHLIGHT RING ====================
  const hitTargets: THREE.Object3D[] = [];
  for (const sub of GALAXY_ZONE_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.76, sub.highlightRadius * 0.82, 5.4, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.8, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x7ce8ff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(5.2, 5.2, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();
  const shipPosVec = new THREE.Vector3();
  const shipNextVec = new THREE.Vector3();

  return {
    worldId: 'galaxy_zone',
    config: GALAXY_ZONE_CONFIG,
    group,
    lighting: {
      fogColor: 0x070a22,
      fogDensity: 0.0024,
      envIntensity: 0.44,
      hemiSkyColor: 0x88b2ff,
      hemiGroundColor: 0x241446,
      hemiIntensity: 0.9,
      keyColor: 0xd8ecff,
      keyIntensity: 1.28,
      keyPosition: [20, 36, 22],
      rimColor: 0xb46eff,
      rimIntensity: 0.85,
      rimPosition: [-24, 22, -22],
      bloomStrength: 0.18,
      bloomThreshold: 1.18,
      exposure: 0.93,
    },
    defaultCameraPosition,
    defaultCameraTarget,
    portraitCameraPosition,
    minDistance: 10,
    maxDistance: 62,
    panBounds: { x: 24, z: 17, minY: 0, maxY: 11 },
    hitTargets,

    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
    },

    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
    },

    getSublocationFocusCamera(subId: string) {
      const sub = GALAXY_ZONE_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of GALAXY_ZONE_SUBLOCATIONS) {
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
      nebulaVortexMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;

      // Slowly rotate Central Space Station outer orbital ring & spire ring
      orbitalRingGroup.rotation.y = elapsed * 0.14;
      spireRing1.rotation.z = elapsed * 0.45;
      spireTip.rotation.y = elapsed * 0.9;

      // Gently rotate Galactic Viewpoint holographic fountain & distant spiral galaxies
      vpHologram.rotation.y = elapsed * 0.65;
      holoRing.rotation.z = elapsed * 0.8;
      westGalaxyMesh.rotation.z = 0.25 + elapsed * 0.04;
      neGalaxyMesh.rotation.z = -0.4 - elapsed * 0.05;

      // Gentle pulsing luminescence on Crystal Planet spires
      for (let i = 0; i < crystalMaterials.length; i++) {
        crystalMaterials[i].emissiveIntensity = 0.95 + Math.sin(elapsed * 1.8 + i * 0.7) * 0.28;
      }

      // Subtle Cosmic Observatory telescope sweep
      telescopePivot.rotation.y = 0.38 + Math.sin(elapsed * 0.32) * 0.16;

      // Animate cruising spacecraft along interplanetary light-bridges
      for (const s of cruisingShips) {
        const rawT = (elapsed * s.speed + s.phase) % 2.0;
        const forward = rawT <= 1.0;
        const t = forward ? rawT : 2.0 - rawT;
        const tNext = forward ? Math.min(1.0, t + 0.03) : Math.max(0.0, t - 0.03);
        s.curve.getPoint(t, shipPosVec);
        s.curve.getPoint(tNext, shipNextVec);
        shipPosVec.y += s.yOffset + Math.sin(elapsed * 2.2 + s.phase * 10) * 0.12;
        shipNextVec.y += s.yOffset;
        s.mesh.position.copy(shipPosVec);
        if (shipPosVec.distanceToSquared(shipNextVec) > 1e-5) {
          s.mesh.lookAt(shipNextVec);
        }
      }

      // Gently bob & tumble perimeter asteroids
      for (const ast of floatingAsteroids) {
        ast.mesh.position.y = ast.baseY + Math.sin(elapsed * ast.speed + ast.phase) * 0.32;
        ast.mesh.rotation.y += dt * ast.rotSpeed;
      }

      // Drifting cosmic stardust
      const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        dAttr.setY(i, dustBaseY[i] + Math.sin(elapsed * 0.7 + dustPhase[i]) * 0.45);
      }
      dAttr.needsUpdate = true;

      // Active sublocation selection / hover highlight ring & beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = GALAXY_ZONE_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.42, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.88 : 0.5;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 2.4 + Math.sin(elapsed * 2.8) * 0.24,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.6 : 0.34;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
