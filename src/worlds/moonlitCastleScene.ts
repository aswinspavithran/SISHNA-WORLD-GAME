import * as THREE from 'three';
import {
  createMoonTexture,
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createStripedTentTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  addWarmGlowBox,
  createArchedStoneBridge,
  createDetailedSailboat,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  MOONLIT_CASTLE_CONFIG,
  MOONLIT_CASTLE_SUBLOCATIONS,
} from './moonlitCastleData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface MoonlitCastleTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.41 + 1.1) * Math.cos(z * 0.38 - 0.9);
  const s2 = Math.sin(x * 0.85 - z * 0.67 + 2.1) * 0.5;
  const s3 = Math.cos(x * 1.48 + z * 1.31 - 0.6) * 0.25;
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
 * Signed landmass field for Moonlit Castle matching the uploaded Batch 10 geographical map:
 * > 0 = land, <= 0 = moonlit river / royal harbour bay.
 */
function sampleMoonlitMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.05 * Math.sin(ang * 3.0 + 0.6) +
    0.035 * Math.cos(ang * 5.0 - 0.5) +
    0.02 * Math.sin(ang * 7.0 + 1.1);

  // Main western + central castle landmass
  const nx = (x + 2.8) / (18.8 * (1 + wobble));
  const nz = (z + 2.2) / (14.4 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Central elevated castle plateau & north cliffs
  const dCastle = Math.hypot((x - 1.2) / 12.5, (z + 10.6) / 6.8);
  mask = Math.max(mask, (1.0 - dCastle) * 0.96);

  // Upper-Right Castle Tower Viewpoint crag
  const dTower = Math.hypot((x - 11.8) / 6.2, (z + 12.2) / 5.2);
  mask = Math.max(mask, (1.0 - dTower) * 0.94);

  // Upper-Left Moonlight Festival Plaza terrace
  const dFest = Math.hypot((x + 15.8) / 7.2, (z + 6.4) / 5.4);
  mask = Math.max(mask, (1.0 - dFest) * 0.88);

  // Lower-Left Ferris Wheel Promenade crescent
  const dFerris = Math.hypot((x + 17.4) / 6.4, (z - 3.2) / 5.2);
  mask = Math.max(mask, (1.0 - dFerris) * 0.86);

  // Mid-Left Lantern Garden terrace
  const dGarden = Math.hypot((x + 8.4) / 7.6, (z - 1.4) / 6.2);
  mask = Math.max(mask, (1.0 - dGarden) * 0.86);

  // Front-Centre Royal Castle Entrance peninsula & approach causeway
  const dEntrance = Math.hypot((x + 1.2) / 5.6, (z - 11.4) / 6.4);
  mask = Math.max(mask, (1.0 - dEntrance) * 0.88);

  // Far-Right Riverside Walk shore (beyond the waterfall river gorge)
  const dRiverside = Math.hypot((x - 19.6) / 6.8, (z - 2.6) / 9.2);
  mask = Math.max(mask, (1.0 - dRiverside) * 0.86);

  // Lower-Right Royal Boat Harbour shoreline behind the docks
  const dHarbourShore = Math.hypot((x - 9.4) / 5.2, (z - 8.2) / 3.6);
  mask = Math.max(mask, (1.0 - dHarbourShore) * 0.72);

  // Carve the wide Waterfall River Gorge from upper-right cliffs down into Royal Boat Harbour
  const riverCenterX = 11.6 + Math.sin((z + 5.0) * 0.24) * 1.4;
  const distToRiver = Math.abs(x - riverCenterX);
  const riverHalfWidth = z > 4.5 ? 5.6 : 4.2;
  if (z > -8.6 && z < 16.5 && distToRiver < riverHalfWidth) {
    const carve = (1.0 - distToRiver / riverHalfWidth) * smoothstep(-8.6, -5.2, z);
    mask -= carve * 1.15;
  }

  // Carve Royal Boat Harbour basin (lower-right cove)
  const dHarbourCove = Math.hypot((x - 9.8) / 7.6, (z - 12.2) / 5.4);
  if (dHarbourCove < 1.0) {
    mask -= (1.0 - dHarbourCove) * 0.92;
  }

  // Carve Southwest Moonlit Bay (below Ferris Wheel Promenade & left of Castle Entrance)
  const dSwBay = Math.hypot((x + 12.8) / 7.2, (z - 11.4) / 5.4);
  if (dSwBay < 1.0) {
    mask -= (1.0 - dSwBay) * 0.95;
  }

  // Small lagoon cove just north of Ferris Wheel
  const dWestCove = Math.hypot((x + 21.8) / 4.2, (z + 0.6) / 3.2);
  if (dWestCove < 1.0) {
    mask -= (1.0 - dWestCove) * 0.62;
  }

  return mask;
}

/**
 * Continuous heightfield for Moonlit Castle preserving all cliff tiers, courtyard,
 * lantern garden, waterfall river gorge, and harbour shorelines.
 */
function sampleMoonlitHeight(x: number, z: number): { y: number; mask: number; isPlaza: boolean } {
  const mask = sampleMoonlitMask(x, z);
  const n = hashNoise(x * 0.45, z * 0.45);
  const detail = hashNoise(x * 1.15, z * 1.15) * 0.28;

  if (mask <= -0.04) {
    const depth = THREE.MathUtils.lerp(-0.18, -2.8, smoothstep(-0.04, -0.45, mask));
    return { y: depth, mask, isPlaza: false };
  }

  let y = smoothstep(-0.04, 0.24, mask) * 1.72 + n * 0.16 + detail * 0.08;
  let isPlaza = false;

  // 1. Grand Moonlit Castle elevated cliff plateau (center-north)
  const dCastle = Math.hypot((x - 0.6) / 9.2, (z + 10.8) / 5.4);
  if (dCastle < 1.0) {
    const t = smoothstep(1.0, 0.24, dCastle);
    y = Math.max(y, THREE.MathUtils.lerp(y, 5.15 + n * 0.08, t));
    if (dCastle < 0.68) isPlaza = true;
  }

  // 2. Castle Tower Viewpoint upper-right crag (highest cliff point)
  const dTower = Math.hypot((x - 11.4) / 5.0, (z + 12.4) / 4.4);
  if (dTower < 1.0) {
    const t = smoothstep(1.0, 0.22, dTower);
    y = Math.max(y, THREE.MathUtils.lerp(y, 5.95 + Math.abs(detail) * 0.3, t));
  }

  // 3. Royal Courtyard terrace (mid-high plateau directly south of castle)
  const dCourt = Math.hypot((x - 0.4) / 6.2, (z + 4.4) / 4.4);
  if (dCourt < 1.0) {
    const t = smoothstep(1.0, 0.28, dCourt);
    y = THREE.MathUtils.lerp(y, 3.45 + n * 0.04, t * 0.92);
    if (dCourt < 0.72) isPlaza = true;
  }

  // 4. Moonlight Festival Plaza (upper-left flat celebration terrace)
  const dFest = Math.hypot((x + 15.4) / 6.6, (z + 6.4) / 4.8);
  if (dFest < 1.0) {
    const t = smoothstep(1.0, 0.28, dFest);
    y = THREE.MathUtils.lerp(y, 2.75 + n * 0.04, t * 0.9);
    if (dFest < 0.72) isPlaza = true;
  }

  // 5. Lantern Garden gently sloped terraced parkland
  const dGarden = Math.hypot((x + 8.4) / 6.8, (z - 1.6) / 5.4);
  if (dGarden < 1.0) {
    const t = smoothstep(1.0, 0.3, dGarden);
    y = THREE.MathUtils.lerp(y, 2.35 + n * 0.06, t * 0.85);
  }

  // 6. Ferris Wheel Promenade waterfront boardwalk
  const dFerris = Math.hypot((x + 17.6) / 5.8, (z - 3.2) / 4.6);
  if (dFerris < 1.0) {
    const t = smoothstep(1.0, 0.3, dFerris);
    y = THREE.MathUtils.lerp(y, 1.55 + n * 0.04, t * 0.88);
    if (dFerris < 0.74) isPlaza = true;
  }

  // 7. Royal Castle Entrance approach terrace
  const dEnt = Math.hypot((x + 1.2) / 5.0, (z - 11.8) / 5.2);
  if (dEnt < 1.0) {
    const t = smoothstep(1.0, 0.28, dEnt);
    y = THREE.MathUtils.lerp(y, 1.85 + n * 0.04, t * 0.88);
    if (dEnt < 0.74) isPlaza = true;
  }

  // 8. Riverside Walk eastern promenade
  const dRiv = Math.hypot((x - 18.6) / 5.6, (z - 3.2) / 6.8);
  if (dRiv < 1.0) {
    const t = smoothstep(1.0, 0.3, dRiv);
    y = THREE.MathUtils.lerp(y, 1.85 + n * 0.05, t * 0.86);
    if (dRiv < 0.68) isPlaza = true;
  }

  // 9. Royal Boat Harbour lower quay edge
  const dHarb = Math.hypot((x - 9.2) / 4.2, (z - 8.2) / 3.0);
  if (dHarb < 1.0) {
    const t = smoothstep(1.0, 0.3, dHarb);
    y = THREE.MathUtils.lerp(y, 1.35 + n * 0.03, t * 0.82);
    if (dHarb < 0.68) isPlaza = true;
  }

  return { y, mask, isPlaza };
}

/**
 * Moonlit Castle Night Sky Dome Shader with giant radiant full moon on the upper right
 * and shimmering starfield.
 */
function createMoonlitSkyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.25, 1.0);

        vec3 horizonCol = vec3(0.14, 0.17, 0.36);
        vec3 midCol     = vec3(0.08, 0.11, 0.28);
        vec3 zenithCol  = vec3(0.03, 0.05, 0.15);

        vec3 col = mix(horizonCol, midCol, smoothstep(-0.05, 0.28, h));
        col = mix(col, zenithCol, smoothstep(0.24, 0.78, h));

        // Soft purple-indigo nebula veil across upper sky
        float neb = sin(d.x * 3.8 + d.z * 2.4) * cos(d.y * 4.5 - d.x * 2.1);
        col += vec3(0.09, 0.06, 0.18) * smoothstep(-0.2, 0.85, neb) * smoothstep(0.0, 0.45, h) * 0.55;

        // Radiant full moon positioned in upper right sky above Castle Tower Viewpoint
        vec3 moonDir = normalize(vec3(0.36, 0.34, -0.87));
        float mDot = max(dot(d, moonDir), 0.0);
        float moonHalo = pow(mDot, 14.0) * 0.48 + pow(mDot, 80.0) * 0.65;
        col += vec3(0.62, 0.76, 1.0) * moonHalo;

        // Crisp full moon disc with subtle lunar maria mottling
        float moonDisc = smoothstep(0.9962, 0.9974, mDot);
        if (moonDisc > 0.01) {
          float crater = sin(d.x * 95.0) * cos(d.y * 110.0) * 0.08 + sin((d.x + d.y) * 65.0) * 0.05;
          vec3 moonSurface = vec3(0.95, 0.97, 1.0) - vec3(0.14, 0.12, 0.10) * clamp(crater + 0.08, 0.0, 0.25);
          col = mix(col, moonSurface * 1.18, moonDisc);
        }

        // Twinkling starfield
        if (h > 0.04) {
          vec2 uv = vec2(atan(d.z, d.x) * 32.0, asin(clamp(d.y, -1.0, 1.0)) * 32.0);
          vec2 gv = floor(uv);
          vec2 fv = fract(uv) - 0.5;
          float rnd = hash21(gv);
          if (rnd > 0.86) {
            float dist = length(fv - (vec2(hash21(gv + 7.1), hash21(gv + 13.7)) - 0.5) * 0.65);
            float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + rnd * 3.0) + rnd * 62.0);
            float star = smoothstep(0.08, 0.01, dist) * twinkle * smoothstep(0.04, 0.22, h);
            col += vec3(0.88, 0.94, 1.0) * star * 1.15;
          }
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Moonlit Royal River & Harbour Water Shader with silver moon reflection and golden lantern shimmer.
 */
function createMoonlitWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.38 + uTime * 1.15) * 0.05;
        float w2 = cos(p.z * 0.44 - uTime * 0.95) * 0.05;
        p.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float ripple =
          sin(p.x * 0.95 + uTime * 1.6) * cos(p.y * 0.85 - uTime * 1.2) * 0.5 +
          sin((p.x - p.y) * 1.45 + uTime * 2.1) * 0.35;

        vec3 deepWater    = vec3(0.02, 0.06, 0.19);
        vec3 royalWater   = vec3(0.05, 0.16, 0.38);
        vec3 moonShimmer  = vec3(0.54, 0.80, 1.00);
        vec3 lanternGlow  = vec3(1.00, 0.78, 0.42);

        float distCenter = length(p * vec2(0.045, 0.055));
        vec3 col = mix(royalWater, deepWater, smoothstep(0.45, 1.55, distCenter));

        // Waterfall splash pool turquoise glow around Waterfall Bridge (x ~ 12, z ~ -2..4)
        float dPool = length((p - vec2(11.6, 1.0)) * vec2(0.14, 0.11));
        col += vec3(0.16, 0.46, 0.64) * smoothstep(1.25, 0.1, dPool) * 0.72;

        // Silver moonlight specular ribbon across the river and harbour
        float spec = smoothstep(0.42, 0.82, ripple) * smoothstep(1.6, 0.15, abs(p.x - 10.5) * 0.075);
        col += moonShimmer * spec * 0.42;

        // Warm golden lantern reflections near Ferris Wheel, Castle Entrance & Royal Boat Harbour
        float dHarbour = length((p - vec2(9.2, 10.6)) * 0.14);
        float dFerris  = length((p - vec2(-16.0, 6.2)) * 0.14);
        float warmRef = (smoothstep(1.1, 0.15, dHarbour) + smoothstep(1.1, 0.15, dFerris)) * (0.45 + 0.55 * max(ripple, 0.0));
        col += lanternGlow * warmRef * 0.26;

        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Helper to create a royal violet banner hanging from castle towers or gates
 */
function createRoyalBanner(width: number, height: number, goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.05),
    new THREE.MeshStandardMaterial({
      color: 0x6f2ca8,
      emissive: 0x3a1468,
      emissiveIntensity: 0.45,
      roughness: 0.62,
    })
  );
  g.add(cloth);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, height * 0.85, 0.065), goldMat);
  g.add(trim);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, width * 1.25, 6), goldMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = height * 0.5;
  g.add(bar);
  return g;
}

/**
 * Builds an ornate royal gothic spire tower with illuminated windows & blue conical roof
 */
function createCastleSpireTower(
  radius: number,
  height: number,
  stoneMat: THREE.Material,
  roofMat: THREE.Material,
  goldMat: THREE.Material,
  hasBanner = false
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.04, height, 10), stoneMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Decorative stone corbel ring near top
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 0.96, height * 0.14, 10), stoneMat);
  crown.position.y = height * 0.93;
  g.add(crown);

  // Warm illuminated tower windows
  addWarmGlowBox(g, radius * 0.56, height * 0.2, radius * 2.02, 0, height * 0.66, 0, 0xffd682, 1.55);
  addWarmGlowBox(g, radius * 2.02, height * 0.2, radius * 0.56, 0, height * 0.66, 0, 0xffd682, 1.55);

  // Steep sapphire gothic spire roof
  const roofH = Math.max(1.5, height * 0.58);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.26, roofH, 10), roofMat);
  roof.position.y = height + roofH * 0.5;
  roof.castShadow = true;
  g.add(roof);

  // Golden spire finial
  const finial = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.16, 0.55, 6), goldMat);
  finial.position.y = height + roofH + 0.22;
  g.add(finial);

  if (hasBanner) {
    const banner = createRoyalBanner(radius * 0.55, height * 0.42, goldMat);
    banner.position.set(0, height * 0.42, radius * 1.02);
    g.add(banner);
  }
  return g;
}

/**
 * Builds an octagonal glowing lantern gazebo (used in Lantern Garden & Riverside Walk)
 */
function createMoonlitGazebo(
  radius: number,
  stoneMat: THREE.Material,
  roofMat: THREE.Material,
  goldMat: THREE.Material,
  warmLampMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.1, 0.28, 8), stoneMat);
  base.position.y = 0.14;
  g.add(base);

  const colCount = 6;
  for (let i = 0; i < colCount; i++) {
    const a = (i / colCount) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 1.35, 6), stoneMat);
    col.position.set(Math.cos(a) * (radius * 0.82), 0.92, Math.sin(a) * (radius * 0.82));
    g.add(col);
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.98, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    roofMat
  );
  dome.position.y = 1.56;
  dome.castShadow = true;
  g.add(dome);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), goldMat);
  finial.position.y = 1.56 + radius * 0.98 + 0.08;
  g.add(finial);

  const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), warmLampMat);
  coreGlow.position.y = 1.15;
  g.add(coreGlow);

  return g;
}

/**
 * Builds the Batch 10 interactive 3D Moonlit Castle World Map scene.
 */
export function buildMoonlitCastleWorldMap(textures: MoonlitCastleTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'WorldMap_MoonlitCastle';

  const { cliffTex, volcanicCliffTex, grassTex, sandTex, woodTex, palaceTex, cloudTex } = textures;

  // 1. Nighttime Moonlit Sky Dome with giant full moon & stars
  const skyMat = createMoonlitSkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 36, 24), skyMat);
  group.add(skyDome);

  // 2. Moonlit River & Royal Harbour Water Plane
  const waterMat = createMoonlitWaterShader();
  const waterGeo = new THREE.PlaneGeometry(165, 145, 76, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Continuous Sculpted Moonlit Kingdom Terrain Mesh
  const terrainW = 54;
  const terrainD = 42;
  const segX = 112;
  const segZ = 88;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const splatWeights = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { y, isPlaza } = sampleMoonlitHeight(x, z);
    posAttr.setY(i, y);

    const wSand = isPlaza ? 0.72 : clamp01(1.0 - smoothstep(0.15, 1.35, y));
    const wRock = clamp01(smoothstep(2.9, 5.1, y));
    const wGrass = clamp01(1.0 - wSand * 0.75 - wRock * 0.85);
    const sum = wSand + wRock + wGrass + 0.001;

    splatWeights[i * 4 + 0] = wSand / sum;
    splatWeights[i * 4 + 1] = wGrass / sum;
    splatWeights[i * 4 + 2] = wRock / sum;
    splatWeights[i * 4 + 3] = 0;

    // Moonlit cool indigo-stone tint on cliffs, lush midnight emerald on gardens, warm flagstones on plazas
    if (isPlaza) {
      colors[i * 3 + 0] = 0.72;
      colors[i * 3 + 1] = 0.70;
      colors[i * 3 + 2] = 0.84;
    } else if (y > 3.2) {
      colors[i * 3 + 0] = 0.56;
      colors[i * 3 + 1] = 0.62;
      colors[i * 3 + 2] = 0.82;
    } else {
      colors[i * 3 + 0] = 0.36;
      colors[i * 3 + 1] = 0.56;
      colors[i * 3 + 2] = 0.62;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatWeights, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(
    grassTex,
    sandTex,
    cliffTex,
    0.22
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // 4. Shared Materials & Shaders
  const softGlowTex = createSoftGlowSpriteTexture();
  const waterfallMat = createWaterfallShader();
  const portalRingMat = createPortalRingShader();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(palaceTex, 2, 2),
    color: 0xd8dcf0,
    roughness: 0.62,
    metalness: 0.08,
  });
  const castleWallMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(palaceTex, 3, 2),
    color: 0xe6e4f6,
    roughness: 0.55,
    metalness: 0.1,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(cliffTex, 2, 2),
    color: 0x627098,
    roughness: 0.78,
  });
  const royalRoofMat = new THREE.MeshStandardMaterial({
    color: 0x26387e,
    emissive: 0x101c48,
    emissiveIntensity: 0.45,
    roughness: 0.36,
    metalness: 0.28,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(woodTex, 2, 2),
    color: 0x9b6e4c,
    roughness: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf6cf74,
    emissive: 0x7c5412,
    emissiveIntensity: 0.38,
    roughness: 0.26,
    metalness: 0.84,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff4cf,
    emissive: 0xffbe52,
    emissiveIntensity: 1.75,
    roughness: 0.16,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x8ef2ff,
    emissive: 0x2ed8ff,
    emissiveIntensity: 1.55,
    roughness: 0.18,
  });
  const pinkGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff8ad8,
    emissive: 0xff3ab2,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const violetStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#6e2c9e', '#ffe49e'),
    roughness: 0.54,
  });
  const roseStripeMat = new THREE.MeshStandardMaterial({
    map: createStripedTentTexture('#c8367a', '#fff0d4'),
    roughness: 0.54,
  });
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xd974e6,
    emissive: 0x5c1c74,
    emissiveIntensity: 0.35,
    roughness: 0.65,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x1e4a52,
    roughness: 0.76,
  });

  // Helper: lantern post along roads & walkways
  const addLanternPost = (x: number, z: number, height = 1.2) => {
    const hy = sampleMoonlitHeight(x, z).y;
    if (hy < 0.25) return;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, height, 5), goldMat);
    pole.position.set(x, hy + height * 0.5, z);
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    bulb.position.set(x, hy + height + 0.06, z);
    group.add(bulb);
  };

  // Helper: blossom or moonlit pine tree
  const addTree = (x: number, z: number, isBlossom: boolean, scale = 1.0) => {
    const hy = sampleMoonlitHeight(x, z).y;
    if (hy < 0.35) return;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.14 * scale, 0.9 * scale, 5), woodMat);
    trunk.position.set(x, hy + 0.42 * scale, z);
    group.add(trunk);
    const crown = new THREE.Mesh(
      isBlossom ? new THREE.DodecahedronGeometry(0.68 * scale, 0) : new THREE.ConeGeometry(0.62 * scale, 1.55 * scale, 6),
      isBlossom ? blossomMat : pineMat
    );
    crown.position.set(x, hy + (isBlossom ? 1.08 : 1.35) * scale, z);
    crown.castShadow = true;
    group.add(crown);
  };

  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const addMist = (x: number, y: number, z: number, scale = 2.6, colorHex = 0xc8ebff) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.62, 1);
    group.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 0.6 + z * 0.4 });
  };

  // ==================== 10 FAITHFUL GEOGRAPHICAL SUBLOCATIONS ====================

  // --- 1. ROYAL CASTLE ENTRANCE (Foreground Center Grand Gate & Bridge) ---
  const entGroup = new THREE.Group();
  const entY = sampleMoonlitHeight(-1.2, 11.8).y;
  entGroup.position.set(-1.2, entY - 0.05, 11.8);

  // Grand stone approach bridge extending south into the foreground
  const approachDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 6.2), stoneMat);
  approachDeck.position.set(0, 0.14, 3.6);
  approachDeck.receiveShadow = true;
  entGroup.add(approachDeck);

  // Rows of warm golden pedestal lanterns & purple banners along the entrance causeway
  for (let i = 0; i < 4; i++) {
    const bz = 1.4 + i * 1.45;
    for (const bx of [-1.62, 1.62]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 6), stoneMat);
      post.position.set(bx, 0.56, bz);
      entGroup.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), warmLampMat);
      lamp.position.set(bx, 1.12, bz);
      entGroup.add(lamp);
    }
  }

  // Grand arched royal gatehouse
  for (const gx of [-1.75, 1.75]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.75, 1.1), stoneMat);
    pier.position.set(gx, 1.38, 0);
    pier.castShadow = true;
    entGroup.add(pier);

    const banner = createRoyalBanner(0.42, 1.45, goldMat);
    banner.position.set(gx, 1.45, 0.6);
    entGroup.add(banner);
  }
  const gateArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.32, 8, 22, Math.PI), stoneMat);
  gateArch.position.set(0, 1.85, 0);
  entGroup.add(gateArch);
  const gateCrown = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 1.15), stoneMat);
  gateCrown.position.set(0, 3.55, 0);
  entGroup.add(gateCrown);
  addWarmGlowBox(entGroup, 2.2, 1.9, 0.25, 0, 1.25, 0, 0xffd27a, 1.15);

  // Flanking crenellated round gatehouse towers & side curtain walls
  for (const tx of [-3.9, 3.9]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 2.65, 10), stoneMat);
    tower.position.set(tx, 1.32, 0.2);
    tower.castShadow = true;
    entGroup.add(tower);
    const parapet = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.72, 0.36, 10), stoneMat);
    parapet.position.set(tx, 2.74, 0.2);
    entGroup.add(parapet);
    const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), warmLampMat);
    brazier.position.set(tx, 3.06, 0.2);
    entGroup.add(brazier);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.7, 0.65), stoneMat);
    wall.position.set(tx * 0.72, 0.85, 0.1);
    entGroup.add(wall);
  }
  group.add(entGroup);

  // --- 2. GRAND MOONLIT CASTLE (Central Elevated Royal Landmark) ---
  const castleGroup = new THREE.Group();
  const castleY = sampleMoonlitHeight(0.6, -10.8).y;
  castleGroup.position.set(0.6, castleY - 0.1, -10.8);

  // Layered stone castle foundations & main central palace hall
  const mainKeep = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.4, 4.4), castleWallMat);
  mainKeep.position.set(0, 1.7, 0);
  mainKeep.castShadow = true;
  mainKeep.receiveShadow = true;
  castleGroup.add(mainKeep);

  const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.2), castleWallMat);
  upperKeep.position.set(0, 4.4, -0.2);
  upperKeep.castShadow = true;
  castleGroup.add(upperKeep);

  // Glowing royal entrance & rows of illuminated castle windows
  addWarmGlowBox(castleGroup, 1.65, 1.9, 0.22, 0, 1.05, 2.22, 0xffd278, 1.85);
  for (let wx = -3.4; wx <= 3.4; wx += 1.12) {
    if (Math.abs(wx) < 0.7) continue;
    addWarmGlowBox(castleGroup, 0.44, 0.76, 0.16, wx, 2.15, 2.22, 0xffdf96, 1.5);
  }
  for (let wx = -1.8; wx <= 1.8; wx += 0.9) {
    addWarmGlowBox(castleGroup, 0.36, 0.72, 0.16, wx, 4.45, 1.44, 0xffe4a6, 1.55);
  }

  // Grand central spire + 6 flanking fairytale gothic spire towers
  const castleSpires: Array<[number, number, number, number, number, boolean]> = [
    [0.0, 6.2, -0.4, 0.88, 3.8, false],
    [-1.9, 5.2, 0.6, 0.62, 3.1, true],
    [1.9, 5.2, 0.6, 0.62, 3.1, true],
    [-4.4, 4.4, 1.2, 0.72, 2.9, true],
    [4.4, 4.4, 1.2, 0.72, 2.9, true],
    [-6.6, 3.5, 0.2, 0.64, 2.5, true],
    [6.6, 3.5, 0.2, 0.64, 2.5, true],
  ];
  for (const [sx, sh, sz, sr, baseH, hasBan] of castleSpires) {
    const t = createCastleSpireTower(sr, baseH + sh * 0.45, castleWallMat, royalRoofMat, goldMat, hasBan);
    t.position.set(sx, 0, sz);
    castleGroup.add(t);
  }

  // Side palace wings connecting outer towers
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 2.6), castleWallMat);
    wing.position.set(side * 5.4, 1.25, 0.4);
    wing.castShadow = true;
    castleGroup.add(wing);
    addWarmGlowBox(castleGroup, 2.2, 0.65, 0.16, side * 5.4, 1.45, 1.72, 0xffd88a, 1.4);
  }
  group.add(castleGroup);

  // Sculpted cliff faces supporting the castle & upper-right tower
  const cliffRockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(volcanicCliffTex, 2, 2),
    vertexColors: true,
    roughness: 0.84,
  });
  for (const [cx, cy, cz, cr, ch, seed] of [
    [-7.2, 2.1, -9.8, 3.4, 4.2, 1.4],
    [7.8, 2.4, -9.4, 3.6, 4.6, 2.7],
    [12.2, 2.8, -12.6, 3.8, 5.2, 4.1],
  ]) {
    const cl = createSculptedCliffCluster(cr, ch, seed, cliffRockMat, false);
    cl.position.set(cx, cy, cz);
    group.add(cl);
  }

  // --- 3. ROYAL COURTYARD (Open Plaza with Glowing Sapphire Fountain & Grand Stairs) ---
  const courtGroup = new THREE.Group();
  const courtY = sampleMoonlitHeight(0.4, -4.4).y;
  courtGroup.position.set(0.4, courtY - 0.05, -4.4);

  const courtFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.34, 28), stoneMat);
  courtFloor.position.y = 0.14;
  courtFloor.receiveShadow = true;
  courtGroup.add(courtFloor);

  // Decorative balustrade ring around the front half of the courtyard
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    if (Math.abs(a - Math.PI * 0.5) < 0.28) continue; // opening for grand stairs
    const bx = Math.cos(a) * 4.65;
    const bz = Math.sin(a) * 4.65;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 6), stoneMat);
    post.position.set(bx, 0.65, bz);
    courtGroup.add(post);
    if (i % 2 === 0) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
      orb.position.set(bx, 1.12, bz);
      courtGroup.add(orb);
    }
  }

  // Grand ceremonial stone staircase descending from Royal Courtyard toward Entrance/Garden
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.55), stoneMat);
    step.position.set(0, 0.08 - s * 0.2, 4.9 + s * 0.45);
    step.receiveShadow = true;
    courtGroup.add(step);
  }

  // Glowing tiered blue royal fountain in the center of Royal Courtyard
  const fBasin = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.82, 0.36, 18), stoneMat);
  fBasin.position.y = 0.45;
  courtGroup.add(fBasin);
  const fPool = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.1, 18), cyanGlowMat);
  fPool.position.y = 0.64;
  courtGroup.add(fPool);
  const fPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 1.15, 10), stoneMat);
  fPedestal.position.y = 1.12;
  courtGroup.add(fPedestal);
  const fJet = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 10), cyanGlowMat);
  fJet.position.y = 1.82;
  courtGroup.add(fJet);

  // Courtyard seating benches
  for (const bx of [-3.2, 3.2]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.42), stoneMat);
    bench.position.set(bx, 0.42, 0.6);
    courtGroup.add(bench);
  }
  group.add(courtGroup);

  // --- 4. WATERFALL BRIDGE (Multi-Arch Stone Bridge & Cascading Waterfalls on the Right) ---
  const wbStart = new THREE.Vector3(6.4, 2.65, -3.4);
  const wbEnd = new THREE.Vector3(18.6, 2.25, -1.6);
  const waterfallBridgeMesh = createArchedStoneBridge(wbStart, wbEnd, 1.65, palaceTex);
  group.add(waterfallBridgeMesh);

  // Lanterns lining Waterfall Bridge
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const lx = THREE.MathUtils.lerp(wbStart.x, wbEnd.x, t);
    const lz = THREE.MathUtils.lerp(wbStart.z, wbEnd.z, t);
    const archLift = Math.sin(t * Math.PI) * 1.15;
    const ly = THREE.MathUtils.lerp(wbStart.y, wbEnd.y, t) + archLift;
    for (const side of [-0.78, 0.78]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.85, 5), goldMat);
      pole.position.set(lx, ly + 0.45, lz + side);
      group.add(pole);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), warmLampMat);
      orb.position.set(lx, ly + 0.92, lz + side);
      group.add(orb);
    }
  }

  // Multi-tiered animated waterfalls plunging beneath & beside Waterfall Bridge
  const waterfallSpecs: Array<[number, number, number, number, number, number]> = [
    [10.8, 3.2, -6.2, 2.8, 5.2, 0.12],
    [13.4, 2.8, -5.8, 2.2, 4.6, -0.15],
    [7.2, 1.8, -1.2, 1.9, 3.4, 0.45],
    [11.6, 1.6, -1.0, 2.4, 3.2, 0.0],
  ];
  for (const [wx, wy, wz, ww, wh, rotY] of waterfallSpecs) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh, 4, 8), waterfallMat);
    wf.position.set(wx, wy, wz);
    wf.rotation.y = rotY;
    group.add(wf);
    addMist(wx, 0.55, wz + 0.7, ww * 1.45, 0xb8ecff);
  }

  // --- 5. MOONLIGHT FESTIVAL PLAZA (Upper-Left Celebration Square & Hot-Air Balloons) ---
  const festGroup = new THREE.Group();
  const festY = sampleMoonlitHeight(-15.4, -6.4).y;
  festGroup.position.set(-15.4, festY - 0.05, -6.4);

  const festFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.28, 24), stoneMat);
  festFloor.position.y = 0.14;
  festFloor.receiveShadow = true;
  festGroup.add(festFloor);

  // Grand illuminated canopy performance stage
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.48, 2.4), stoneMat);
  stageDeck.position.set(0, 0.46, -1.6);
  festGroup.add(stageDeck);
  const stageBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 0.24), pinkGlowMat);
  stageBack.position.set(0, 1.68, -2.55);
  festGroup.add(stageBack);
  const stageCanopy = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 6), violetStripeMat);
  stageCanopy.position.set(0, 3.45, -1.6);
  festGroup.add(stageCanopy);
  for (const px of [-1.75, 1.75]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.8, 6), goldMat);
    pole.position.set(px, 1.65, -0.65);
    festGroup.add(pole);
  }

  // Surrounding festive pointed carnival/royal tents
  const tentSpecs: Array<[number, number, number, boolean]> = [
    [-3.6, -1.0, 1.15, false],
    [-4.0, 1.6, 1.05, true],
    [3.5, -0.8, 1.12, true],
    [3.4, 1.8, 0.98, false],
  ];
  for (const [tx, tz, ts, isRose] of tentSpecs) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(ts * 0.95, ts * 1.05, 1.05, 8), stoneMat);
    base.position.set(tx, 0.65, tz);
    festGroup.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(ts * 1.25, 1.25, 8), isRose ? roseStripeMat : violetStripeMat);
    roof.position.set(tx, 1.78, tz);
    festGroup.add(roof);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    bulb.position.set(tx, 2.48, tz);
    festGroup.add(bulb);
  }

  // Draped warm string-light ring around the festival plaza
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const lx = Math.cos(a) * 4.55;
    const lz = Math.sin(a) * 4.55;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), warmLampMat);
    bulb.position.set(lx, 2.35 + Math.sin(i * 1.5) * 0.16, lz);
    festGroup.add(bulb);
  }
  group.add(festGroup);

  // Two drifting Hot-Air Balloons floating above Moonlight Festival Plaza (matching reference!)
  const balloons: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const balloonSpecs: Array<[number, number, number, number, number]> = [
    [-16.2, 8.8, -12.6, 1.05, 0xd858a8],
    [-13.0, 10.2, -14.2, 0.82, 0x8a64e8],
  ];
  for (const [bx, by, bz, sc, col] of balloonSpecs) {
    const bg = new THREE.Group();
    const env = new THREE.Mesh(
      new THREE.SphereGeometry(0.95 * sc, 14, 12),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.45,
      })
    );
    env.scale.set(1, 1.22, 1);
    bg.add(env);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.36 * sc, 0.3 * sc, 0.36 * sc), woodMat);
    basket.position.y = -1.42 * sc;
    bg.add(basket);
    bg.position.set(bx, by, bz);
    group.add(bg);
    balloons.push({ mesh: bg, baseY: by, phase: bx * 0.5 });
  }

  // --- 6. FERRIS WHEEL PROMENADE (Lower-Left Waterfront Illuminated Ferris Wheel) ---
  const ferrisGroup = new THREE.Group();
  const ferrisY = sampleMoonlitHeight(-17.6, 3.2).y;
  ferrisGroup.position.set(-17.6, ferrisY - 0.05, 3.2);
  ferrisGroup.rotation.y = 0.32;

  const ferrisPad = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.32, 22), stoneMat);
  ferrisPad.position.y = 0.14;
  ferrisGroup.add(ferrisPad);

  const wheelRadius = 4.35;
  const hubHeight = 5.1;

  for (const sz of [-0.82, 0.82]) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.6, 6), stoneMat);
      leg.position.set(sx * 1.25, hubHeight * 0.5, sz);
      leg.rotation.z = sx * 0.24;
      ferrisGroup.add(leg);
    }
  }
  const wheelAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.9, 10), goldMat);
  wheelAxle.rotation.x = Math.PI / 2;
  wheelAxle.position.set(0, hubHeight, 0);
  ferrisGroup.add(wheelAxle);

  const ferrisWheelRot = new THREE.Group();
  ferrisWheelRot.position.set(0, hubHeight, 0);
  ferrisGroup.add(ferrisWheelRot);

  for (const [rz, mat] of [
    [-0.46, pinkGlowMat],
    [0.46, pinkGlowMat],
    [0.0, warmLampMat],
  ] as const) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.1, 8, 36), mat);
    rim.position.z = rz;
    ferrisWheelRot.add(rim);
  }
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.62, 0.07, 6, 28), warmLampMat);
  ferrisWheelRot.add(innerRim);

  const ferrisGondolas: THREE.Group[] = [];
  const gondolaCount = 14;
  for (let i = 0; i < gondolaCount; i++) {
    const a = (i / gondolaCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, wheelRadius * 2, 5),
      i % 2 === 0 ? warmLampMat : pinkGlowMat
    );
    spoke.rotation.z = a;
    ferrisWheelRot.add(spoke);

    const gond = new THREE.Group();
    gond.position.set(Math.cos(a) * wheelRadius, Math.sin(a) * wheelRadius, 0);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.54, 0.64),
      i % 2 === 0 ? pinkGlowMat : warmLampMat
    );
    cabin.position.y = -0.3;
    gond.add(cabin);
    ferrisWheelRot.add(gond);
    ferrisGondolas.push(gond);
  }

  // Waterfront promenade chalets beside the Ferris wheel
  for (const [cx, cz] of [
    [3.8, 1.8],
    [5.6, 2.8],
  ]) {
    const house = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.25), stoneMat);
    house.position.set(cx, 0.62, cz);
    ferrisGroup.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.72, 4), royalRoofMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(cx, 1.54, cz);
    ferrisGroup.add(roof);
    addWarmGlowBox(ferrisGroup, 0.85, 0.42, 0.12, cx, 0.66, cz + 0.64, 0xffd278, 1.5);
  }
  group.add(ferrisGroup);

  // --- 7. LANTERN GARDEN (Mid-Left Glowing Gazebos, Ponds & Lantern Pathways) ---
  const gardenGroup = new THREE.Group();
  const gardenY = sampleMoonlitHeight(-8.4, 1.6).y;
  gardenGroup.position.set(-8.4, gardenY - 0.05, 1.6);

  // Two luminous blue garden ponds
  for (const [px, pz, pr] of [
    [-1.4, -1.2, 1.55],
    [1.6, 1.3, 1.25],
  ]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(pr + 0.16, pr + 0.24, 0.22, 16), stoneMat);
    rim.position.set(px, 0.1, pz);
    gardenGroup.add(rim);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.08, 16), cyanGlowMat);
    water.position.set(px, 0.22, pz);
    gardenGroup.add(water);
  }

  // Two glowing octagonal garden gazebos
  const gaz1 = createMoonlitGazebo(1.1, stoneMat, royalRoofMat, goldMat, warmLampMat);
  gaz1.position.set(-1.4, 0.22, -1.2);
  gardenGroup.add(gaz1);

  const gaz2 = createMoonlitGazebo(0.95, stoneMat, royalRoofMat, goldMat, warmLampMat);
  gaz2.position.set(2.2, 0.05, -0.6);
  gardenGroup.add(gaz2);

  // Glowing hanging lantern clusters weaving through Lantern Garden
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rad = 2.6 + (i % 3) * 0.85;
    const lx = Math.cos(a) * rad;
    const lz = Math.sin(a) * rad * 0.82;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.15, 5), goldMat);
    pole.position.set(lx, 0.58, lz);
    gardenGroup.add(pole);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    orb.position.set(lx, 1.22, lz);
    gardenGroup.add(orb);
  }
  group.add(gardenGroup);

  // --- 8. CASTLE TOWER VIEWPOINT (Tallest Upper-Right Tower Beneath the Full Moon) ---
  const towerGroup = new THREE.Group();
  const towerY = sampleMoonlitHeight(11.4, -12.4).y;
  towerGroup.position.set(11.4, towerY - 0.15, -12.4);

  // Elevated stone observation platform with perimeter railings
  const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.55, 14), stoneMat);
  obsDeck.position.y = 0.25;
  obsDeck.receiveShadow = true;
  towerGroup.add(obsDeck);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.65, 5), stoneMat);
    railPost.position.set(Math.cos(a) * 2.65, 0.82, Math.sin(a) * 2.65);
    towerGroup.add(railPost);
  }
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.06, 6, 24), goldMat);
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = 1.12;
  towerGroup.add(railRing);

  // Tallest royal viewpoint spire tower
  const mainViewTower = createCastleSpireTower(1.12, 4.6, castleWallMat, royalRoofMat, goldMat, true);
  mainViewTower.position.set(0, 0.45, -0.35);
  towerGroup.add(mainViewTower);

  // Secondary lookout turret beside it
  const sideTurret = createCastleSpireTower(0.56, 2.8, castleWallMat, royalRoofMat, goldMat, false);
  sideTurret.position.set(-1.65, 0.4, 0.75);
  towerGroup.add(sideTurret);
  group.add(towerGroup);

  // --- 9. RIVERSIDE WALK (Eastern Illuminated Promenade, Domed Gazebo & Fountain) ---
  const rivGroup = new THREE.Group();
  const rivY = sampleMoonlitHeight(18.6, 3.2).y;
  rivGroup.position.set(18.6, rivY - 0.05, 3.2);

  // Circular glowing fountain plaza along the riverfront
  const rivPad = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.75, 0.26, 20), stoneMat);
  rivPad.position.set(0.6, 0.12, 1.8);
  rivGroup.add(rivPad);
  const rivPool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 16), cyanGlowMat);
  rivPool.position.set(0.6, 0.3, 1.8);
  rivGroup.add(rivPool);
  const rivJet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), cyanGlowMat);
  rivJet.position.set(0.6, 0.82, 1.8);
  rivGroup.add(rivJet);

  // Domed royal lakeside gazebo overlooking Waterfall Bridge & the river
  const rivGazebo = createMoonlitGazebo(1.25, stoneMat, royalRoofMat, goldMat, warmLampMat);
  rivGazebo.position.set(-0.4, 0.05, -1.8);
  rivGroup.add(rivGazebo);

  // Comfortable riverside benches
  for (const [bx, bz, rot] of [
    [-1.4, 0.4, 0.4],
    [-1.2, 2.4, 0.2],
  ]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.4), woodMat);
    bench.position.set(bx, 0.22, bz);
    bench.rotation.y = rot;
    rivGroup.add(bench);
  }
  group.add(rivGroup);

  // --- 10. ROYAL BOAT HARBOUR (Lower-Right Piers, Domed Pavilion & Royal Boats) ---
  const harbGroup = new THREE.Group();
  harbGroup.position.set(9.2, 0.0, 10.6);

  // Low arched stone bridge connecting Royal Boat Harbour to Riverside Walk
  group.add(createArchedStoneBridge(new THREE.Vector3(11.4, 1.25, 7.6), new THREE.Vector3(16.6, 1.45, 5.4), 1.15, palaceTex));

  // Domed harbour master pavilion & lantern-lit quay buildings
  const harbQuay = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 2.6), stoneMat);
  harbQuay.position.set(-0.6, 0.32, -2.2);
  harbGroup.add(harbQuay);

  const harbPav = createMoonlitGazebo(1.15, stoneMat, royalRoofMat, goldMat, warmLampMat);
  harbPav.position.set(-1.6, 0.62, -2.2);
  harbGroup.add(harbPav);

  const boatHouse = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.2, 1.5), stoneMat);
  boatHouse.position.set(0.8, 1.22, -2.2);
  harbGroup.add(boatHouse);
  const bhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.85, 4), royalRoofMat);
  bhRoof.rotation.y = Math.PI * 0.25;
  bhRoof.position.set(0.8, 2.22, -2.2);
  harbGroup.add(bhRoof);
  addWarmGlowBox(harbGroup, 1.0, 0.45, 0.14, 0.8, 1.18, -1.42, 0xffd278, 1.55);

  // Two illuminated timber docking piers extending into the harbour cove
  for (const [px, pz, rotY, len] of [
    [-2.4, 0.4, 0.42, 3.8],
    [1.6, 0.8, -0.22, 3.4],
  ]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, len), woodMat);
    pier.position.set(px, 0.34, pz);
    pier.rotation.y = rotY;
    pier.castShadow = true;
    harbGroup.add(pier);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    lantern.position.set(px + Math.sin(rotY) * (len * 0.45), 0.92, pz + Math.cos(rotY) * (len * 0.45));
    harbGroup.add(lantern);
  }
  group.add(harbGroup);

  // Moored & gently cruising royal sailboats in Royal Boat Harbour and SW Bay
  const harbourBoats: Array<{ mesh: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const boatConfigs: Array<[number, number, number, number, number, number, number]> = [
    [9.2, 11.4, 0.6, 0.4, 0.22, 0.0, 1.0],
    [12.4, 12.2, 1.1, 0.7, 0.18, 1.4, 0.92],
    [6.6, 13.8, 1.4, 0.9, 0.16, 2.7, 0.88],
    [-12.6, 10.8, 2.1, 1.2, 0.14, 0.8, 0.85],
    [15.4, 9.6, 1.0, 0.6, 0.19, 4.1, 0.82],
  ];
  for (const [cx, cz, rx, rz, speed, phase, sc] of boatConfigs) {
    const boat = createDetailedSailboat();
    boat.scale.setScalar(sc);
    // Add a warm royal lantern glow on each boat
    const boatGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmLampMat);
    boatGlow.position.set(0, 0.52, 0.2);
    boat.add(boatGlow);
    boat.position.set(cx, 0.04, cz);
    group.add(boat);
    harbourBoats.push({ mesh: boat, cx, cz, rx, rz, speed, phase });
  }

  // ==================== FOLIAGE, LAMPS, DISTANT MOUNTAINS & FLOATING MOTES ====================

  // Blossom & pine trees scattered faithfully around gardens, cliffs, entrance & riverside
  const treePlacements: Array<[number, number, boolean, number]> = [
    [-5.2, 9.8, true, 1.1],
    [2.8, 10.4, true, 1.05],
    [-6.6, 5.2, true, 1.15],
    [-11.8, 4.6, true, 1.1],
    [-10.8, -1.8, true, 1.0],
    [-4.8, -1.2, false, 1.15],
    [5.8, -6.2, false, 1.2],
    [15.8, -5.8, true, 1.15],
    [17.2, -0.6, true, 1.15],
    [20.4, 1.4, true, 1.1],
    [19.2, 6.2, false, 1.05],
    [-13.2, -10.4, false, 1.25],
    [-8.6, -12.2, false, 1.2],
    [14.8, -10.8, false, 1.15],
    [6.2, 7.6, true, 0.95],
  ];
  for (const [tx, tz, isBlos, sc] of treePlacements) {
    addTree(tx, tz, isBlos, sc);
  }

  // Warm streetlamps tracing the connected kingdom pathways
  const lampCoords: Array<[number, number]> = [
    [-1.2, 6.8],
    [-3.6, 5.2],
    [-5.8, 3.6],
    [-12.2, -1.2],
    [-14.2, 1.8],
    [-4.2, -4.8],
    [4.4, -4.8],
    [17.6, 0.8],
    [17.8, 4.6],
    [7.2, 8.6],
  ];
  for (const [lx, lz] of lampCoords) {
    addLanternPost(lx, lz, 1.15);
  }

  // Distant Moonlit Mountain Silhouettes along the northern horizon
  const mountainSpecs: Array<[number, number, number, number]> = [
    [-28, -28, 9.5, 13.5],
    [-14, -32, 11.0, 15.0],
    [22, -30, 10.5, 14.5],
    [32, -22, 8.5, 11.5],
  ];
  for (const [mx, mz, mr, mh] of mountainSpecs) {
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), darkStoneMat);
    mtn.position.set(mx, mh * 0.42 - 1.5, mz);
    group.add(mtn);
  }

  // Radiant Full Moon orb & silver halo directly behind Castle Tower Viewpoint (upper right)
  const moonTex = createMoonTexture();
  const moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 24, 20),
    new THREE.MeshBasicMaterial({
      map: moonTex,
      color: 0xf4f7ff,
      fog: false,
    })
  );
  moonOrb.position.set(14.5, 13.4, -27.5);
  group.add(moonOrb);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x9ec4ff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.set(14.5, 13.4, -28.2);
  moonHalo.scale.set(16.5, 16.5, 1);
  group.add(moonHalo);

  // Soft night mist clouds drifting around the distant castle cliffs
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  for (let i = 0; i < 8; i++) {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: 0x7e96d8,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    const cx = -24 + i * 7.0;
    const cy = 4.6 + (i % 3) * 1.4;
    const cz = -16.5 - (i % 2) * 5.0;
    spr.position.set(cx, cy, cz);
    spr.scale.set(11.5, 4.2, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.5 + (i % 3) * 0.22 });
  }

  // Floating golden moonlit firefly / lantern motes rising gently across the kingdom
  const moteCount = 96;
  const motePositions = new Float32Array(moteCount * 3);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const mx = (Math.sin(i * 19.7) * 0.5 + Math.cos(i * 7.3) * 0.5) * 23;
    const mz = (Math.cos(i * 13.1) * 0.5 + Math.sin(i * 5.9) * 0.5) * 16;
    const my = 2.4 + ((i * 37) % 100) * 0.085;
    motePositions[i * 3 + 0] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    mBaseY[i] = my;
    mPhase[i] = i * 0.73;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: softGlowTex,
    color: 0xffdf96,
    size: 0.42,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ==================== INTERACTIVE HIT TARGETS & HIGHLIGHT RING ====================

  const hitTargets: THREE.Object3D[] = [];
  for (const sub of MOONLIT_CASTLE_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.6, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.6, sub.position[2]);
    hit.userData = { subId: sub.id };
    group.add(hit);
    hitTargets.push(hit);
  }

  const highlightRing = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), portalRingMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0, -100, 0);
  group.add(highlightRing);

  const highlightBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x9cb8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.4, 4.4, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  const defaultCameraPosition = new THREE.Vector3(0.0, 21.8, 34.5);
  const defaultCameraTarget = new THREE.Vector3(0.2, 2.1, -1.2);
  const portraitCameraPosition = new THREE.Vector3(0.0, 29.5, 44.0);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'moonlit_castle',
    config: MOONLIT_CASTLE_CONFIG,
    group,
    lighting: {
      fogColor: 0x181c42,
      fogDensity: 0.0022,
      envIntensity: 0.42,
      hemiSkyColor: 0x9eb8ff,
      hemiGroundColor: 0x26224a,
      hemiIntensity: 1.04,
      keyColor: 0xc8dcff,
      keyIntensity: 1.56,
      keyPosition: [24, 34, -22],
      rimColor: 0xffd08c,
      rimIntensity: 0.78,
      rimPosition: [-22, 18, 24],
      bloomStrength: 0.24,
      bloomThreshold: 1.04,
      exposure: 0.98,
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
      const sub = MOONLIT_CASTLE_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 0.9, sub.position[2]);
      const position = new THREE.Vector3(
        sub.position[0] + sub.cameraOffset[0],
        sub.position[1] + sub.cameraOffset[1],
        sub.position[2] + sub.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of MOONLIT_CASTLE_SUBLOCATIONS) {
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

    update(_dt: number, elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      waterMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;

      // 1. Rotating Ferris Wheel + upright gondolas
      ferrisWheelRot.rotation.z = elapsed * 0.2;
      for (const gond of ferrisGondolas) {
        gond.rotation.z = -ferrisWheelRot.rotation.z;
      }

      // 2. Gently bobbing hot-air balloons
      for (const b of balloons) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 0.65 + b.phase) * 0.55;
        b.mesh.rotation.y = Math.sin(elapsed * 0.25 + b.phase) * 0.28;
      }

      // 3. Cruising & bobbing royal harbour boats
      for (const hb of harbourBoats) {
        const a = elapsed * hb.speed + hb.phase;
        const nx = hb.cx + Math.cos(a) * hb.rx;
        const nz = hb.cz + Math.sin(a) * hb.rz;
        hb.mesh.position.set(nx, 0.04 + Math.sin(elapsed * 2.0 + hb.phase) * 0.045, nz);
        hb.mesh.rotation.y = Math.atan2(-Math.sin(a) * hb.rx * hb.speed, Math.cos(a) * hb.rz * hb.speed);
        hb.mesh.rotation.z = Math.sin(elapsed * 1.4 + hb.phase) * 0.04;
      }

      // 4. Drifting night clouds, waterfall mist & rising lantern motes
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.045 * c.speed + c.baseX) * 2.8;
      }
      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.2 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.62 * pulse, 1);
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.05 + mPhase[i]) * 0.48);
      }
      attr.needsUpdate = true;

      // 5. Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = MOONLIT_CASTLE_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.35, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.78 : 0.45;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 1.8 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.52 : 0.3;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
