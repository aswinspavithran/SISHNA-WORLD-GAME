import * as THREE from 'three';
import {
  createPortalRingShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
} from '../scenes/exploreShaders';
import {
  addBushCluster,
  addLushPalmTree,
  addWarmGlowBox,
} from '../scenes/exploreTerrain';
import {
  GRAND_NIGHT_BAZAAR_CONFIG,
  GRAND_NIGHT_BAZAAR_SUBLOCATIONS,
} from './grandNightBazaarData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface GrandNightBazaarTextures {
  cliffTex: THREE.Texture;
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

/**
 * Generates a warm sandstone cobblestone plaza pavement texture unique to Grand Night Bazaar.
 */
function createBazaarCobbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b6a4b';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 12;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const tones = ['#b58c60', '#a67d54', '#c49b6d', '#98724b', '#ba9166', '#ad8459'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      ctx.fillStyle = tones[(r * 7 + c * 5 + 32) % tones.length];
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(46, 30, 18, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  return tex;
}

/**
 * Generates an ornate carved sandstone bazaar arch facade texture with glowing golden windows.
 */
function createSandstoneArchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c89e68';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal sandstone courses
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255, 232, 188, 0.14)' : 'rgba(92, 60, 28, 0.16)';
    ctx.fillRect(0, y, 512, 3);
  }

  // Two rows of arched illuminated bazaar alcoves
  const archCols = 4;
  const cellW = 512 / archCols;
  for (const rowY of [82, 306]) {
    for (let i = 0; i < archCols; i++) {
      const cx = i * cellW + cellW * 0.5;
      // Outer carved frame
      ctx.fillStyle = '#8d6236';
      ctx.beginPath();
      ctx.arc(cx, rowY + 34, 34, Math.PI, 0);
      ctx.lineTo(cx + 34, rowY + 132);
      ctx.lineTo(cx - 34, rowY + 132);
      ctx.closePath();
      ctx.fill();

      // Warm glowing interior
      const grad = ctx.createLinearGradient(cx, rowY, cx, rowY + 132);
      grad.addColorStop(0, '#ffe89c');
      grad.addColorStop(0.55, '#ffae44');
      grad.addColorStop(1, '#c96b20');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, rowY + 36, 26, Math.PI, 0);
      ctx.lineTo(cx + 26, rowY + 126);
      ctx.lineTo(cx - 26, rowY + 126);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates an intricate woven carpet/tapestry texture for Carpet Street & royal banners.
 */
function createCarpetTapestryTexture(primaryHex: string, borderHex: string, goldHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 384);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 22;
  ctx.strokeRect(14, 14, 228, 356);

  ctx.strokeStyle = goldHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, 196, 324);

  // Central ornamental medallion
  ctx.fillStyle = goldHex;
  ctx.beginPath();
  ctx.moveTo(128, 86);
  ctx.lineTo(186, 192);
  ctx.lineTo(128, 298);
  ctx.lineTo(70, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = borderHex;
  ctx.beginPath();
  ctx.moveTo(128, 120);
  ctx.lineTo(164, 192);
  ctx.lineTo(128, 264);
  ctx.lineTo(92, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff0b8';
  ctx.beginPath();
  ctx.arc(128, 192, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Night Sky Dome Shader for Grand Night Bazaar:
 * Deep velvety royal-indigo starry sky with warm amber-gold distant city-horizon glow.
 */
function createBazaarNightSkyShader(): THREE.ShaderMaterial {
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
        float h = clamp(d.y, -0.2, 1.0);

        vec3 horizonGlow = vec3(0.32, 0.22, 0.36);
        vec3 midNight    = vec3(0.10, 0.12, 0.30);
        vec3 zenithDeep  = vec3(0.03, 0.05, 0.15);

        vec3 col = mix(horizonGlow, midNight, smoothstep(-0.02, 0.22, h));
        col = mix(col, zenithDeep, smoothstep(0.20, 0.70, h));

        // Warm golden bazaar city haze near the northern horizon
        float warmHorizon = exp(-abs(h - 0.03) * 14.0) * smoothstep(-0.3, 0.65, -d.z);
        col += vec3(0.55, 0.30, 0.14) * warmHorizon * 0.52;

        // Crisp twinkling stars
        vec2 starUv = vec2(atan(d.x, d.z) * 44.0, asin(clamp(d.y, -1.0, 1.0)) * 44.0);
        vec2 cell = floor(starUv);
        vec2 f = fract(starUv) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.945 && h > 0.05) {
          float dist = length(f);
          float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 4.5) + rnd * 36.0);
          float star = smoothstep(0.16, 0.02, dist) * twinkle;
          col += vec3(1.0, 0.94, 0.84) * star * 1.15;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Harbour Water Shader for Grand Night Bazaar:
 * Deep midnight sapphire harbour water with rich golden lantern shimmer reflections
 * below the arched entrance bridge, seawall, and sailboat.
 */
function createBazaarHarbourWaterShader(): THREE.ShaderMaterial {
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
        p.y += sin(p.x * 0.45 + uTime * 1.4) * 0.04 + cos(p.z * 0.55 - uTime * 1.1) * 0.04;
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
        float r1 = sin(p.x * 1.2 + p.y * 0.85 - uTime * 2.1);
        float r2 = cos(p.x * 0.9 - p.y * 1.35 + uTime * 1.6);
        float ripple = 0.5 + 0.5 * (r1 * 0.55 + r2 * 0.45);

        vec3 deepWater = vec3(0.03, 0.09, 0.22);
        vec3 midHarbour = vec3(0.06, 0.18, 0.34);
        vec3 goldGlow = vec3(1.00, 0.72, 0.32);

        vec3 col = mix(deepWater, midHarbour, smoothstep(26.0, 9.0, p.y));

        // Warm golden lantern reflections shimmering along the southern seawall & entrance bridge
        float wallBand = exp(-pow((p.y - 12.6) * 0.22, 2.0)) * smoothstep(28.0, 2.0, abs(p.x));
        float bridgeBand = exp(-pow(p.x * 0.24, 2.0)) * smoothstep(8.0, 18.0, p.y) * smoothstep(24.0, 14.0, p.y);
        float shimmer = smoothstep(0.25, 0.92, ripple);
        col += goldGlow * (wallBand * 0.36 + bridgeBand * 0.48) * (0.45 + 0.55 * shimmer);

        gl_FragColor = vec4(col, 0.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Signed heightfield for Grand Night Bazaar preserving the uploaded map's exact geography:
 * - Southern harbour water (z > 10.6..12.2, curving slightly inward on left/right)
 * - Broad flat sandstone bazaar terrace (y ~ 1.45) across the center, left & right markets
 * - Slightly elevated northern Festival Courtyard (y ~ 1.95) & Royal Shopping Arcade (y ~ 2.35)
 * - Elevated upper-left Palace Balcony Viewpoint rocky/sandstone terrace (y ~ 5.4)
 */
function sampleBazaarTerrainHeight(x: number, z: number): { y: number; isWater: boolean; isUpper: boolean } {
  // Southern harbour coastline curves gently back toward z ~ 9.6 on the far left/right
  const coastZ = 11.4 - Math.pow(Math.abs(x) / 24.0, 1.8) * 2.4;
  if (z > coastZ) {
    const t = smoothstep(coastZ, coastZ + 2.8, z);
    return { y: THREE.MathUtils.lerp(0.2, -2.2, t), isWater: true, isUpper: false };
  }

  let y = 1.45;
  let isUpper = false;

  // Gentle rise toward Carpet Street & northern markets
  if (z < -1.0) {
    y += smoothstep(-1.0, -9.5, z) * 0.55;
  }

  // Royal Shopping Arcade slightly elevated terrace (upper-right)
  const dArcade = Math.hypot((x - 14.2) / 7.2, (z + 8.2) / 4.8);
  if (dArcade < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(y, 2.35, smoothstep(1.0, 0.25, dArcade)));
    isUpper = true;
  }

  // Palace Balcony Viewpoint grand elevated terrace (upper-left)
  const dPalace = Math.hypot((x + 14.4) / 7.8, (z + 11.4) / 5.4);
  if (dPalace < 1.0) {
    const t = smoothstep(1.0, 0.28, dPalace);
    y = Math.max(y, THREE.MathUtils.lerp(y, 5.4, t));
    isUpper = true;
  }

  // Far-left watchtower stone plinth
  const dTower = Math.hypot((x + 21.8) / 3.4, (z + 0.8) / 3.4);
  if (dTower < 1.0) {
    y = Math.max(y, THREE.MathUtils.lerp(y, 2.3, smoothstep(1.0, 0.3, dTower)));
  }

  return { y, isWater: false, isUpper };
}

/**
 * Helper: Sandstone dome pavilion with spire finial
 */
function addSandstoneDome(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  domeMat: THREE.Material,
  goldMat: THREE.Material
): void {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    domeMat
  );
  dome.position.set(x, y, z);
  dome.castShadow = true;
  parent.add(dome);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.06, 0.16, 16), goldMat);
  ring.position.set(x, y + 0.04, z);
  parent.add(ring);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.12, radius * 0.72, 6), goldMat);
  spire.position.set(x, y + radius * 1.15, z);
  parent.add(spire);
}

/**
 * Helper: Hanging glowing lantern post / string lantern
 */
function addLanternPost(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  height: number,
  poleMat: THREE.Material,
  lampMat: THREE.Material
): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, height, 6), poleMat);
  pole.position.set(x, y + height * 0.5, z);
  parent.add(pole);

  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), lampMat);
  lamp.position.set(x, y + height + 0.14, z);
  parent.add(lamp);
}

/**
 * Helper: Colourful draped bazaar stall with warm interior glow
 */
function addMarketStall(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  canopyColor: number,
  woodMat: THREE.Material,
  scale = 1.0
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.7 * scale, 0.52 * scale, 1.05 * scale), woodMat);
  counter.position.y = 0.26 * scale;
  counter.castShadow = true;
  g.add(counter);

  for (const px of [-0.78, 0.78]) {
    for (const pz of [-0.46, 0.46]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.38 * scale, 6), woodMat);
      post.position.set(px * scale, 0.72 * scale, pz * scale);
      g.add(post);
    }
  }

  const canopyMat = new THREE.MeshStandardMaterial({
    color: canopyColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.38 * scale, 0.58 * scale, 4), canopyMat);
  canopy.position.y = 1.62 * scale;
  canopy.rotation.y = Math.PI / 4;
  canopy.castShadow = true;
  g.add(canopy);

  addWarmGlowBox(g, 1.3 * scale, 0.62 * scale, 0.72 * scale, 0, 0.85 * scale, 0, 0xffbe54, 1.65);

  parent.add(g);
}

/**
 * Helper: Wooden harbour sailboat gliding gently in the bottom-left harbour
 */
function createHarbourSailboat(woodMat: THREE.Material, lampMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 2.1), woodMat);
  hull.position.y = 0.14;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.68, 5), woodMat);
  bow.rotation.x = Math.PI / 2;
  bow.position.set(0, 0.18, 1.35);
  g.add(bow);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.5, 6), woodMat);
  mast.position.set(0, 1.4, 0.05);
  g.add(mast);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 2.1);
  sailShape.lineTo(1.2, 0.25);
  sailShape.closePath();
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf4e4c4,
    emissive: 0x6b451c,
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  sail.rotation.y = Math.PI / 2;
  sail.position.set(0.05, 0.45, 0.1);
  g.add(sail);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), lampMat);
  lantern.position.set(0, 0.52, -0.95);
  g.add(lantern);

  return g;
}

/**
 * Builds the Batch 13 interactive 3D Grand Night Bazaar World Map scene.
 */
export function buildGrandNightBazaarWorldMap(textures: GrandNightBazaarTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'WorldMap_GrandNightBazaar';

  const { cliffTex, grassTex, woodTex, cloudTex } = textures;

  const cobbleTex = createBazaarCobbleTexture();
  const archTex = createSandstoneArchTexture();
  const carpetRedTex = createCarpetTapestryTexture('#8d1828', '#22305c', '#e6b84c');
  const carpetBlueTex = createCarpetTapestryTexture('#1e3268', '#8a1e38', '#f2c864');
  const carpetGoldTex = createCarpetTapestryTexture('#7c3a14', '#4e1438', '#ffcf66');
  const softGlowTex = createSoftGlowSpriteTexture();
  const portalRingMat = createPortalRingShader();

  // Shared materials
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xdcb47e,
    map: archTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const plainSandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa74,
    roughness: 0.76,
    metalness: 0.06,
  });
  const darkSandstoneMat = new THREE.MeshStandardMaterial({
    color: 0x8f6b46,
    roughness: 0.82,
    metalness: 0.06,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c45c,
    roughness: 0.32,
    metalness: 0.78,
    emissive: 0x4a2c08,
    emissiveIntensity: 0.25,
  });
  const blueDomeMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d78,
    roughness: 0.42,
    metalness: 0.45,
  });
  const goldDomeMat = new THREE.MeshStandardMaterial({
    color: 0xe6b65c,
    roughness: 0.36,
    metalness: 0.68,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7a4e2c,
    map: woodTex,
    roughness: 0.82,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x563c24,
    roughness: 0.45,
    metalness: 0.65,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffae38,
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });
  const bannerRedMat = new THREE.MeshStandardMaterial({
    map: carpetRedTex,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const bannerBlueMat = new THREE.MeshStandardMaterial({
    map: carpetBlueTex,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const bannerGoldMat = new THREE.MeshStandardMaterial({
    map: carpetGoldTex,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  // 1. Starry Night Sky Dome
  const skyMat = createBazaarNightSkyShader();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 36, 24), skyMat);
  group.add(skyDome);

  // 2. Reflective Harbour Water Plane
  const waterMat = createBazaarHarbourWaterShader();
  const waterGeo = new THREE.PlaneGeometry(175, 155, 76, 68);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.0;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Continuous Sculpted Bazaar Landmass & Sandstone Terraces
  const terrainW = 54;
  const terrainD = 38;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 108, 76);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const splatWeights = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { y, isWater, isUpper } = sampleBazaarTerrainHeight(x, z);
    posAttr.setY(i, y);

    const wCobble = isWater ? 0.1 : 0.85;
    const wCliff = isUpper ? 0.35 : 0.12;
    const wGrass = isWater ? 0.05 : 0.08;
    const sum = wCobble + wCliff + wGrass;
    splatWeights[i * 4 + 0] = wCobble / sum;
    splatWeights[i * 4 + 1] = wGrass / sum;
    splatWeights[i * 4 + 2] = wCliff / sum;
    splatWeights[i * 4 + 3] = 0;

    if (isWater) {
      colors[i * 3 + 0] = 0.16;
      colors[i * 3 + 1] = 0.22;
      colors[i * 3 + 2] = 0.34;
    } else if (isUpper) {
      colors[i * 3 + 0] = 0.84;
      colors[i * 3 + 1] = 0.68;
      colors[i * 3 + 2] = 0.48;
    } else {
      colors[i * 3 + 0] = 0.78;
      colors[i * 3 + 1] = 0.63;
      colors[i * 3 + 2] = 0.46;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatWeights, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(grassTex, cobbleTex, cliffTex, 0.2);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Southern Sandstone Harbour Seawall with Royal Crimson Banners
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) <= 1) continue; // opening for Grand Bazaar Entrance bridge
    const sx = i * 2.6;
    const sz = 11.1 - Math.pow(Math.abs(sx) / 24.0, 1.8) * 2.3;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.65, 0.85), plainSandstoneMat);
    wall.position.set(sx, 0.72, sz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Warm seawall lantern
    if (i % 2 === 0) {
      addLanternPost(group, sx, 1.54, sz + 0.18, 0.62, bronzeMat, warmLampMat);
    }
    // Royal crimson-gold hanging harbour banners (matching uploaded reference!)
    if (Math.abs(i) === 3 || Math.abs(i) === 5 || i === -7) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.05), bannerRedMat);
      banner.position.set(sx, 0.85, sz + 0.48);
      group.add(banner);
    }
  }

  // ==================== 1. GRAND BAZAAR ENTRANCE (Bottom-Center) ====================
  const entranceGroup = new THREE.Group();
  entranceGroup.position.set(0.0, 1.35, 11.6);

  // Twin-arched stone harbour bridge extending south over the water
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.36, 7.2), plainSandstoneMat);
  bridgeDeck.position.set(0, -0.02, 3.4);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  entranceGroup.add(bridgeDeck);

  for (const side of [-1.95, 1.95]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 7.1), darkSandstoneMat);
    parapet.position.set(side, 0.34, 3.4);
    entranceGroup.add(parapet);
    for (const bz of [1.0, 3.4, 5.8]) {
      addLanternPost(entranceGroup, side, 0.62, bz, 0.55, bronzeMat, warmLampMat);
    }
  }
  // Bridge stone arch piers dipping into harbour water
  for (const pz of [1.4, 4.2, 6.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.5, 0.72), darkSandstoneMat);
    pier.position.set(0, -0.82, pz);
    entranceGroup.add(pier);
  }

  // Triple-arched Grand Sandstone Gatehouse
  const gateBase = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 1.9), sandstoneMat);
  gateBase.position.set(0, 1.6, -0.4);
  gateBase.castShadow = true;
  entranceGroup.add(gateBase);

  // Glowing central archway & flanking side arches
  addWarmGlowBox(entranceGroup, 2.4, 2.2, 2.05, 0, 1.12, -0.4, 0xffbe52, 2.1);
  addWarmGlowBox(entranceGroup, 1.25, 1.65, 2.05, -2.8, 0.85, -0.4, 0xffae42, 1.6);
  addWarmGlowBox(entranceGroup, 1.25, 1.65, 2.05, 2.8, 0.85, -0.4, 0xffae42, 1.6);

  // Gatehouse flanking bastions with crimson banners & golden dome finials
  for (const bx of [-4.6, 4.6]) {
    const bastion = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.6, 2.2), plainSandstoneMat);
    bastion.position.set(bx, 1.3, 0.2);
    bastion.castShadow = true;
    entranceGroup.add(bastion);
    addSandstoneDome(entranceGroup, bx, 2.6, 0.2, 0.72, goldDomeMat, goldMat);

    const bHang = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.85), bannerRedMat);
    bHang.position.set(bx, 1.25, 1.35);
    entranceGroup.add(bHang);
  }
  addSandstoneDome(entranceGroup, 0, 3.2, -0.4, 1.05, blueDomeMat, goldMat);
  group.add(entranceGroup);

  // ==================== 2. ROYAL FOUNTAIN PLAZA (Center) ====================
  const plazaGroup = new THREE.Group();
  plazaGroup.position.set(0.0, 1.45, 0.6);

  // Circular paved plaza rim
  const plazaRing = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.16, 32), plainSandstoneMat);
  plazaRing.position.y = 0.08;
  plazaRing.receiveShadow = true;
  plazaGroup.add(plazaRing);

  // Illuminated turquoise circular fountain basin
  const basinWall = new THREE.Mesh(
    new THREE.TorusGeometry(3.85, 0.28, 10, 36),
    plainSandstoneMat
  );
  basinWall.rotation.x = Math.PI / 2;
  basinWall.position.y = 0.28;
  plazaGroup.add(basinWall);

  const basinWaterMat = new THREE.MeshStandardMaterial({
    color: 0x38d8ff,
    emissive: 0x1aa8e8,
    emissiveIntensity: 1.45,
    roughness: 0.14,
    metalness: 0.25,
  });
  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.14, 32), basinWaterMat);
  basinWater.position.y = 0.22;
  plazaGroup.add(basinWater);

  // Three-tier golden sandstone fountain centerpiece
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.3, 0.42, 20), plainSandstoneMat);
  tier1.position.y = 0.62;
  plazaGroup.add(tier1);
  const col1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.95, 14), goldMat);
  col1.position.y = 1.2;
  plazaGroup.add(col1);
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.82, 0.32, 18), plainSandstoneMat);
  tier2.position.y = 1.65;
  plazaGroup.add(tier2);
  const col2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.8, 12), goldMat);
  col2.position.y = 2.15;
  plazaGroup.add(col2);
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.42, 0.24, 14), goldMat);
  tier3.position.y = 2.58;
  plazaGroup.add(tier3);

  const fountainSpout = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xd8f8ff,
      emissive: 0x7ceeff,
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.88,
    })
  );
  fountainSpout.position.y = 3.05;
  plazaGroup.add(fountainSpout);

  // Surrounding lantern pillars & palms around Royal Fountain Plaza
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.38;
    addLanternPost(plazaGroup, Math.cos(a) * 4.85, 0.16, Math.sin(a) * 4.85, 1.15, bronzeMat, warmLampMat);
  }
  for (const [px, pz] of [[-4.8, 3.2], [4.8, 3.2], [-5.2, -2.8], [5.2, -2.8]]) {
    addLushPalmTree(group, px, 1.45, 0.6 + pz, 1.05);
  }
  group.add(plazaGroup);

  // ==================== 3. JEWELLERY MARKET (Lower-Right) ====================
  const jewelGroup = new THREE.Group();
  jewelGroup.position.set(12.2, 1.5, 5.4);

  const jewelBuildings: Array<[number, number, number, number, number, boolean]> = [
    [-2.4, -0.8, 3.4, 2.3, 2.6, true],
    [1.6, 0.2, 3.8, 2.5, 2.8, true],
    [5.2, 1.8, 3.0, 2.0, 2.4, false],
    [-1.2, 2.4, 3.2, 2.1, 2.4, false],
  ];
  for (const [bx, bz, bw, bh, bd, isBlueDome] of jewelBuildings) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), sandstoneMat);
    bldg.position.set(bx, bh * 0.5, bz);
    bldg.castShadow = true;
    bldg.receiveShadow = true;
    jewelGroup.add(bldg);
    addWarmGlowBox(jewelGroup, bw * 0.72, bh * 0.45, bd + 0.14, bx, bh * 0.35, bz, 0xffd066, 1.8);
    addSandstoneDome(jewelGroup, bx, bh, bz, Math.min(bw, bd) * 0.38, isBlueDome ? blueDomeMat : goldDomeMat, goldMat);
  }
  for (let i = 0; i < 4; i++) {
    addLanternPost(jewelGroup, -3.2 + i * 2.3, 0, 1.8, 1.05, bronzeMat, warmLampMat);
  }
  group.add(jewelGroup);

  // ==================== 4. TRADITIONAL TEXTILE MARKET (Lower-Left) ====================
  const textileGroup = new THREE.Group();
  textileGroup.position.set(-10.4, 1.5, 4.8);
  const textilePalette = [0xc92248, 0x244cb8, 0x9c2694, 0xd8881c, 0x1e6e8c, 0xb82458];
  const textileOffsets: Array<[number, number, number]> = [
    [-3.2, -1.6, 0.2],
    [-0.8, -1.2, 0.15],
    [1.8, -0.8, 0.1],
    [-2.6, 1.2, -0.15],
    [0.0, 1.6, 0.05],
    [2.6, 1.8, -0.1],
  ];
  textileOffsets.forEach(([sx, sz, rot], idx) => {
    addMarketStall(textileGroup, sx, 0, sz, rot, textilePalette[idx % textilePalette.length], woodMat, 1.08);
  });
  addLushPalmTree(group, -14.8, 1.45, 7.6, 1.1);
  addLushPalmTree(group, -6.2, 1.45, 8.2, 1.0);
  group.add(textileGroup);

  // ==================== 5. CARPET STREET (Mid-Left) ====================
  const carpetGroup = new THREE.Group();
  carpetGroup.position.set(-10.2, 2.05, -2.4);

  const carpetWalls: Array<[number, number, number, THREE.Material]> = [
    [-3.0, -1.2, 0.18, bannerRedMat],
    [-0.8, -1.6, 0.12, bannerBlueMat],
    [1.6, -1.4, -0.08, bannerGoldMat],
    [3.4, -0.6, -0.22, bannerRedMat],
    [-2.2, 1.4, 0.25, bannerGoldMat],
    [0.8, 1.5, -0.1, bannerBlueMat],
  ];
  for (const [cx, cz, ry, mat] of carpetWalls) {
    const facade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 1.2), sandstoneMat);
    facade.position.set(cx, 1.3, cz);
    facade.rotation.y = ry;
    facade.castShadow = true;
    carpetGroup.add(facade);

    // Tall hanging Persian/Indian woven carpet display on street face
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.15), mat);
    rug.position.set(cx, 1.35, cz + 0.65);
    rug.rotation.y = ry;
    carpetGroup.add(rug);
  }
  for (let i = 0; i < 4; i++) {
    addLanternPost(carpetGroup, -2.8 + i * 2.0, 0, 0.1, 1.25, bronzeMat, warmLampMat);
  }
  group.add(carpetGroup);

  // ==================== 6. LANTERN MARKET (Far-Left) ====================
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(-18.6, 1.85, -0.6);

  // Western domed stone watchtower framing Lantern Market (matching reference!)
  const watchTower = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 4.2, 8), plainSandstoneMat);
  watchTower.position.set(-3.4, 2.1, -0.4);
  watchTower.castShadow = true;
  lanternGroup.add(watchTower);
  addSandstoneDome(lanternGroup, -3.4, 4.2, -0.4, 1.45, blueDomeMat, goldMat);

  // Glowing colourful lantern bazaar stalls & overhead rainbow-gold lantern clusters
  addMarketStall(lanternGroup, -0.4, 0, -1.6, 0.2, 0x9b2c5c, woodMat, 0.96);
  addMarketStall(lanternGroup, 2.2, 0, -1.2, -0.15, 0xc26e22, woodMat, 0.96);
  addMarketStall(lanternGroup, 0.2, 0, 1.8, 0.12, 0x6c2488, woodMat, 0.96);
  addMarketStall(lanternGroup, 2.8, 0, 1.6, -0.1, 0xb83848, woodMat, 0.92);

  const lanternColors = [0xffae38, 0xff4fa0, 0xffd852, 0x4ae8ff, 0xff7042, 0xd462ff];
  const lanternOrbs: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  for (let i = 0; i < 24; i++) {
    const col = lanternColors[i % lanternColors.length];
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 7, 7),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: col,
        emissiveIntensity: 2.8,
        roughness: 0.15,
      })
    );
    const lx = -1.6 + (i % 6) * 0.95;
    const lz = -1.4 + Math.floor(i / 6) * 0.95;
    const ly = 2.05 + (i % 3) * 0.24;
    orb.position.set(lx, ly, lz);
    lanternGroup.add(orb);
    lanternOrbs.push({ mesh: orb, baseY: ly, phase: i * 0.7 });
  }
  group.add(lanternGroup);

  // ==================== 7. FOOD STREET (Mid-Right) ====================
  const foodGroup = new THREE.Group();
  foodGroup.position.set(17.4, 1.65, -0.4);

  const foodStallCoords: Array<[number, number, number, number]> = [
    [-2.8, -2.0, 0.15, 0xc82c38],
    [0.2, -2.4, -0.1, 0xd87a24],
    [3.0, -1.4, -0.25, 0xb82452],
    [-2.4, 1.8, 0.12, 0xc85a24],
    [1.8, 2.2, -0.15, 0x9c2848],
  ];
  for (const [fx, fz, rot, col] of foodStallCoords) {
    addMarketStall(foodGroup, fx, 0, fz, rot, col, woodMat, 1.0);
  }

  // Open-air dining tables with crimson-and-gold parasols
  const parasolMat = new THREE.MeshStandardMaterial({ color: 0xb82032, roughness: 0.72 });
  for (const [tx, tz] of [[-1.0, 0.2], [0.8, 0.4], [2.4, -0.1], [-0.2, 1.4]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.25, 6), woodMat);
    pole.position.set(tx, 0.62, tz);
    foodGroup.add(pole);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.32, 8), parasolMat);
    umbrella.position.set(tx, 1.28, tz);
    foodGroup.add(umbrella);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.38, 10), woodMat);
    table.position.set(tx, 0.2, tz);
    foodGroup.add(table);
  }
  group.add(foodGroup);

  // ==================== 8. ROYAL SHOPPING ARCADE (Upper-Right) ====================
  const arcadeGroup = new THREE.Group();
  arcadeGroup.position.set(14.2, 2.35, -8.2);
  arcadeGroup.rotation.y = -0.32;

  // Main sandstone arcade gallery body
  const arcadeBody = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.5, 3.6), sandstoneMat);
  arcadeBody.position.y = 1.25;
  arcadeBody.castShadow = true;
  arcadeBody.receiveShadow = true;
  arcadeGroup.add(arcadeBody);

  // Glowing barrel-vaulted glass skylight roof (signature feature on uploaded map!)
  const glassVaultMat = new THREE.MeshStandardMaterial({
    color: 0xd8f0ff,
    emissive: 0xffd27a,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const vaultGeo = new THREE.CylinderGeometry(1.55, 1.55, 6.8, 16, 1, false, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  const vault = new THREE.Mesh(vaultGeo, glassVaultMat);
  vault.position.set(0, 2.45, 0);
  arcadeGroup.add(vault);

  // Golden structural ribs along the glass vault
  for (let r = -3; r <= 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.06, 6, 18, Math.PI), goldMat);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(r * 1.05, 2.45, 0);
    arcadeGroup.add(rib);
  }

  addWarmGlowBox(arcadeGroup, 6.6, 1.4, 3.76, 0, 0.88, 0, 0xffcc64, 1.75);
  addSandstoneDome(arcadeGroup, -4.2, 2.7, -0.4, 1.1, goldDomeMat, goldMat);
  addSandstoneDome(arcadeGroup, 4.2, 2.7, -0.4, 1.05, blueDomeMat, goldMat);
  group.add(arcadeGroup);

  // ==================== 9. FESTIVAL COURTYARD (Upper-Center) ====================
  const festGroup = new THREE.Group();
  festGroup.position.set(0.4, 1.95, -8.8);

  // Raised performance stage platform
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 3.6), plainSandstoneMat);
  stageDeck.position.set(0, 0.28, -1.8);
  stageDeck.castShadow = true;
  stageDeck.receiveShadow = true;
  festGroup.add(stageDeck);

  // Grand purple-and-gold draped stage canopy (matching uploaded map!)
  const purpleSilkMat = new THREE.MeshStandardMaterial({
    color: 0x7c24a8,
    emissive: 0x420e68,
    emissiveIntensity: 0.55,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const stageBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.9, 0.35), purpleSilkMat);
  stageBack.position.set(0, 1.95, -3.4);
  festGroup.add(stageBack);

  const stageCanopy = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.45, 4), purpleSilkMat);
  stageCanopy.position.set(0, 3.95, -2.0);
  stageCanopy.rotation.y = Math.PI / 4;
  festGroup.add(stageCanopy);

  // Stage golden pillars & magenta-gold spotlight glow
  for (const sx of [-3.0, -1.0, 1.0, 3.0]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), goldMat);
    pillar.position.set(sx, 2.0, -0.4);
    festGroup.add(pillar);
  }
  addWarmGlowBox(festGroup, 4.8, 1.85, 1.6, 0, 1.55, -2.1, 0xff7ae6, 1.85);

  // Flanking festive draped banners
  for (const bx of [-4.4, 4.4]) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), bannerRedMat);
    flag.position.set(bx, 1.9, -1.6);
    festGroup.add(flag);
    addLanternPost(festGroup, bx, 0, 1.2, 1.45, bronzeMat, warmLampMat);
  }
  group.add(festGroup);

  // ==================== 10. PALACE BALCONY VIEWPOINT (Upper-Left) ====================
  const palaceGroup = new THREE.Group();
  palaceGroup.position.set(-14.0, 5.4, -11.4);

  // Grand elevated sandstone palace terrace & balustrade
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.2, 5.8), plainSandstoneMat);
  terrace.position.set(0, -0.52, 0);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  palaceGroup.add(terrace);

  const balustrade = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.55, 0.32), darkSandstoneMat);
  balustrade.position.set(0, 0.35, 2.78);
  palaceGroup.add(balustrade);

  // Palace main building & golden onion domes
  const palaceMain = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.1, 3.2), sandstoneMat);
  palaceMain.position.set(-0.2, 1.65, -1.1);
  palaceMain.castShadow = true;
  palaceGroup.add(palaceMain);

  addWarmGlowBox(palaceGroup, 5.4, 1.8, 3.35, -0.2, 1.15, -1.1, 0xffca64, 1.8);
  addSandstoneDome(palaceGroup, -0.2, 3.2, -1.1, 1.45, goldDomeMat, goldMat);
  addSandstoneDome(palaceGroup, -3.2, 2.8, -0.8, 0.92, goldDomeMat, goldMat);
  addSandstoneDome(palaceGroup, 2.8, 2.8, -0.8, 0.92, goldDomeMat, goldMat);

  // Grand stone staircase descending from Palace Balcony toward Carpet Street
  for (let s = 0; s < 10; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.38, 0.62), plainSandstoneMat);
    step.position.set(3.4 + s * 0.25, -0.15 - s * 0.34, 2.6 + s * 0.52);
    step.receiveShadow = true;
    palaceGroup.add(step);
  }
  for (const lx of [-3.8, -1.4, 1.4, 3.8]) {
    addLanternPost(palaceGroup, lx, 0.62, 2.78, 0.72, bronzeMat, warmLampMat);
  }
  group.add(palaceGroup);

  // ==================== DISTANT HORIZON CITY SILHOUETTES & GREENERY ====================
  const distantDomedCoords: Array<[number, number, number]> = [
    [-21, 2.6, -18.5],
    [-8, 3.0, -19.5],
    [6, 3.2, -19.8],
    [19, 2.8, -18.6],
    [24, 2.2, -14.2],
  ];
  for (const [dx, dy, dz] of distantDomedCoords) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 2.8), darkSandstoneMat);
    blk.position.set(dx, dy, dz);
    group.add(blk);
    addSandstoneDome(group, dx, dy + 1.6, dz, 1.35, blueDomeMat, goldMat);
    addWarmGlowBox(group, 3.2, 1.0, 2.9, dx, dy - 0.2, dz, 0xffa840, 0.95);
  }

  // Lush oasis palms & courtyard greenery accents
  const palmSpots: Array<[number, number, number]> = [
    [-19.5, 1.5, 6.2],
    [-16.2, 1.5, 8.0],
    [8.2, 1.5, 8.8],
    [16.8, 1.5, 7.2],
    [21.2, 1.6, 3.8],
    [-7.8, 2.0, -7.8],
    [7.8, 2.1, -7.4],
  ];
  for (const [px, py, pz] of palmSpots) {
    addLushPalmTree(group, px, py, pz, 0.95);
    addBushCluster(group, px + 0.5, py, pz + 0.4, 0.75);
  }

  // Harbour sailboat in bottom-left cove (matching reference!)
  const sailboat = createHarbourSailboat(woodMat, warmLampMat);
  sailboat.position.set(-18.2, 0.04, 14.4);
  sailboat.rotation.y = 0.65;
  group.add(sailboat);

  // Soft night-sky clouds & drifting Food Street steam / golden lantern motes
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  for (let i = 0; i < 6; i++) {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: i % 2 === 0 ? 0x4e4278 : 0x6b4668,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      })
    );
    const cx = -24 + i * 9.8;
    const cy = 9.2 + (i % 3) * 1.4;
    const cz = -23.5 - (i % 2) * 4.5;
    spr.position.set(cx, cy, cz);
    spr.scale.set(14.0, 4.4, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.3 + (i % 3) * 0.14 });
  }

  // Warm floating golden lantern motes & turquoise fountain sparkles
  const moteCount = 130;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const mBaseX = new Float32Array(moteCount);
  const mBaseY = new Float32Array(moteCount);
  const mPhase = new Float32Array(moteCount);
  const cGold = new THREE.Color(0xffc966);
  const cRose = new THREE.Color(0xff7ec8);
  const cAqua = new THREE.Color(0x5eeeff);

  for (let i = 0; i < moteCount; i++) {
    const isFountain = i < 28;
    const mx = isFountain
      ? Math.sin(i * 11.3) * 3.2
      : (Math.sin(i * 15.7) * 0.5 + Math.cos(i * 7.1) * 0.5) * 23;
    const mz = isFountain
      ? 0.6 + Math.cos(i * 9.7) * 3.2
      : (Math.cos(i * 13.3) * 0.5 + Math.sin(i * 5.3) * 0.5) * 14;
    const my = isFountain ? 1.85 + ((i * 19) % 100) * 0.02 : 2.1 + ((i * 23) % 100) * 0.065;
    motePositions[i * 3 + 0] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    mBaseX[i] = mx;
    mBaseY[i] = my;
    mPhase[i] = i * 0.63;
    const col = isFountain ? cAqua : i % 5 === 0 ? cRose : cGold;
    moteColors[i * 3 + 0] = col.r;
    moteColors[i * 3 + 1] = col.g;
    moteColors[i * 3 + 2] = col.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
  const moteMat = new THREE.PointsMaterial({
    map: softGlowTex,
    vertexColors: true,
    size: 0.46,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ==================== INTERACTIVE HIT TARGETS & HIGHLIGHT RING ====================
  const hitTargets: THREE.Object3D[] = [];
  for (const sub of GRAND_NIGHT_BAZAAR_SUBLOCATIONS) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.72, sub.highlightRadius * 0.78, 4.8, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(sub.position[0], sub.position[1] + 1.6, sub.position[2]);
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
      color: 0xffae4c,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  highlightBeacon.scale.set(4.6, 4.6, 1);
  highlightBeacon.position.set(0, -100, 0);
  group.add(highlightBeacon);

  const defaultCameraPosition = new THREE.Vector3(0.0, 21.8, 34.8);
  const defaultCameraTarget = new THREE.Vector3(0.0, 1.9, -0.2);
  const portraitCameraPosition = new THREE.Vector3(0.0, 30.0, 45.0);

  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;
  const projVec = new THREE.Vector3();

  return {
    worldId: 'grand_night_bazaar',
    config: GRAND_NIGHT_BAZAAR_CONFIG,
    group,
    lighting: {
      fogColor: 0x1b1530,
      fogDensity: 0.0018,
      envIntensity: 0.44,
      hemiSkyColor: 0x8ea4e8,
      hemiGroundColor: 0x3b2618,
      hemiIntensity: 1.02,
      keyColor: 0xffd296,
      keyIntensity: 1.58,
      keyPosition: [22, 28, 22],
      rimColor: 0x9c88ff,
      rimIntensity: 0.72,
      rimPosition: [-22, 18, -24],
      bloomStrength: 0.25,
      bloomThreshold: 1.02,
      exposure: 1.02,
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
      const sub = GRAND_NIGHT_BAZAAR_SUBLOCATIONS.find((s) => s.id === subId);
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
      for (const sub of GRAND_NIGHT_BAZAAR_SUBLOCATIONS) {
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
      portalRingMat.uniforms.uTime.value = elapsed;

      // Gently gliding sailboat in the bottom-left harbour
      sailboat.position.x = -18.2 + Math.sin(elapsed * 0.22) * 1.4;
      sailboat.position.y = 0.03 + Math.sin(elapsed * 1.8) * 0.04;
      sailboat.rotation.z = Math.sin(elapsed * 1.4) * 0.045;

      // Subtle fountain spout shimmer
      const fPulse = 0.92 + Math.sin(elapsed * 4.2) * 0.14;
      fountainSpout.scale.set(fPulse, fPulse * 1.18, fPulse);

      // Gentle sway on Lantern Market glowing orbs
      for (const orb of lanternOrbs) {
        orb.mesh.position.y = orb.baseY + Math.sin(elapsed * 1.8 + orb.phase) * 0.06;
      }

      // Drifting night clouds & lantern/fountain sparkle motes
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.04 * c.speed + c.baseX) * 2.4;
      }
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        attr.setX(i, mBaseX[i] + Math.sin(elapsed * 0.55 + mPhase[i]) * 0.42);
        attr.setY(i, mBaseY[i] + Math.sin(elapsed * 1.15 + mPhase[i]) * 0.34);
      }
      attr.needsUpdate = true;

      // Active / Hovered Sublocation Highlight Ring & Beacon
      const activeId = selectedSubId ?? hoveredSubId;
      if (activeId) {
        const sub = GRAND_NIGHT_BAZAAR_SUBLOCATIONS.find((s) => s.id === activeId);
        if (sub) {
          const isSel = selectedSubId === activeId;
          highlightRing.position.set(sub.position[0], sub.position[1] + 0.32, sub.position[2]);
          const s = (sub.highlightRadius / 4.2) * (isSel ? 1.08 : 0.95);
          highlightRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(sub.accentColor);
          portalRingMat.uniforms.uIntensity.value = isSel ? 0.85 : 0.48;

          highlightBeacon.position.set(
            sub.position[0],
            sub.position[1] + 2.0 + Math.sin(elapsed * 2.8) * 0.2,
            sub.position[2]
          );
          (highlightBeacon.material as THREE.SpriteMaterial).color.setHex(sub.accentColor);
          (highlightBeacon.material as THREE.SpriteMaterial).opacity = isSel ? 0.58 : 0.34;
        }
      } else {
        highlightRing.position.y = -100;
        highlightBeacon.position.y = -100;
      }
    },
  };
}
