import * as THREE from 'three';
import {
  createLagoonPoolShader,
  createPortalRingShader,
  createRealisticOceanShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
  createWaterfallShader,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
  createArchedStoneBridge,
  createDetailedSailboat,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  SISHNAS_MANSION_CONFIG,
  SISHNAS_MANSION_SUBLOCATIONS,
} from './sishnasMansionData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface SishnasMansionTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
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
  const s1 = Math.sin(x * 0.41 + 0.9) * Math.cos(z * 0.37 - 1.2);
  const s2 = Math.sin(x * 0.82 - z * 0.71 + 2.4) * 0.5;
  const s3 = Math.cos(x * 1.48 + z * 1.29 - 0.7) * 0.25;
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
 * Signed landmass field for Sishna's Mansion coastal peninsula matching the uploaded
 * Batch 8 reference map (assets/explore/sishnas_mansion_map_ref.png).
 * > 0 = estate land, <= 0 = surrounding turquoise coastal ocean.
 */
function sampleMansionMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.055 * Math.sin(ang * 3.0 + 0.4) +
    0.035 * Math.cos(ang * 5.0 - 1.1) +
    0.02 * Math.sin(ang * 7.0 + 1.5);

  const nx = x / (20.8 * (1 + wobble));
  const nz = (z + 0.6) / (16.4 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Upper-right Backyard Recreation Area promontory
  const dNe = Math.hypot((x - 12.2) / 9.2, (z + 11.4) / 6.2);
  mask = Math.max(mask, (1.0 - dNe) * 0.92);

  // Upper-left Outdoor Dining & rear garden terrace
  const dNw = Math.hypot((x + 12.6) / 8.8, (z + 6.4) / 6.4);
  mask = Math.max(mask, (1.0 - dNw) * 0.88);

  // Left Flower Garden coastal wall promontory
  const dW = Math.hypot((x + 13.8) / 7.4, (z - 2.0) / 6.2);
  mask = Math.max(mask, (1.0 - dW) * 0.82);

  // Right Swimming Pool & Gazebo coastal cliff headland
  const dSe = Math.hypot((x - 11.2) / 8.6, (z - 4.8) / 7.2);
  mask = Math.max(mask, (1.0 - dSe) * 0.85);

  // Bottom-center Grand Entrance driveway peninsula
  const dSouth = Math.hypot((x + 0.2) / 7.2, (z - 14.0) / 5.4);
  mask = Math.max(mask, (1.0 - dSouth) * 0.88);

  // Carve Bottom-Left Yacht Dock Cove
  const dDockCove = Math.hypot((x + 16.4) / 7.2, (z - 12.4) / 6.0);
  if (dDockCove < 1.0) {
    mask -= (1.0 - dDockCove) * 0.82;
  }

  // Carve Bottom-Right Sailboat Cove
  const dSailCove = Math.hypot((x - 17.8) / 6.6, (z - 13.0) / 6.2);
  if (dSailCove < 1.0) {
    mask -= (1.0 - dSailCove) * 0.84;
  }

  return mask;
}

/**
 * Multi-tiered estate elevation heightfield matching the Batch 8 reference geography:
 * - Upper-center Main Mansion terrace (~3.0)
 * - Top-right Backyard Recreation Area lawn (~3.4)
 * - Mid-tier Front Garden, Flower Garden, Swimming Pool, Poolside Lounge (~2.2–2.6)
 * - Front Grand Entrance driveway & roundabout (~1.95)
 */
function sampleMansionHeight(x: number, z: number): {
  y: number;
  mask: number;
  isPath: boolean;
  isStream: boolean;
} {
  const mask = sampleMansionMask(x, z);
  const n = hashNoise(x * 0.45, z * 0.45);
  const detail = hashNoise(x * 1.15, z * 1.15) * 0.22;

  if (mask <= -0.05) {
    const depth = THREE.MathUtils.lerp(-0.2, -3.2, smoothstep(-0.05, -0.45, mask));
    return { y: depth, mask, isPath: false, isStream: false };
  }

  // Steep coastal rocky cliff walls rising cleanly to a flat manicured estate plateau
  const cliffRise = smoothstep(-0.05, 0.14, mask);
  let y = cliffRise * 2.15 + n * 0.12 + detail * 0.08;

  // Gentle northward elevation rise toward Main Mansion & Backyard Recreation Area
  const northSlope = smoothstep(8.0, -13.0, z);
  y += northSlope * 1.15 * cliffRise;

  // Flatten Main Mansion grand terrace
  const dMansion = Math.hypot((x + 0.8) / 8.2, (z + 3.6) / 5.2);
  if (dMansion < 1.0 && mask > 0.08) {
    y = THREE.MathUtils.lerp(y, 2.95, smoothstep(1.0, 0.3, dMansion) * 0.92);
  }

  // Flatten Front Garden courtyard
  const dFront = Math.hypot((x + 0.8) / 6.0, (z - 4.4) / 4.2);
  if (dFront < 1.0 && mask > 0.08) {
    y = THREE.MathUtils.lerp(y, 2.32, smoothstep(1.0, 0.3, dFront) * 0.9);
  }

  // Flatten Grand Entrance driveway & roundabout
  const dEnt = Math.hypot((x + 0.4) / 5.8, (z - 12.2) / 4.8);
  if (dEnt < 1.0 && mask > 0.05) {
    y = THREE.MathUtils.lerp(y, 1.98, smoothstep(1.0, 0.25, dEnt) * 0.92);
  }

  // Flatten Swimming Pool & Poolside Lounge deck
  const dPool = Math.hypot((x - 10.2) / 6.6, (z - 2.0) / 5.6);
  if (dPool < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.38, smoothstep(1.0, 0.3, dPool) * 0.92);
  }

  // Flatten Flower Garden & Outdoor Dining western terraces
  const dFlower = Math.hypot((x + 12.2) / 6.2, (z - 2.0) / 5.2);
  if (dFlower < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.28, smoothstep(1.0, 0.3, dFlower) * 0.88);
  }
  const dDining = Math.hypot((x + 12.4) / 5.4, (z + 5.4) / 4.2);
  if (dDining < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.68, smoothstep(1.0, 0.3, dDining) * 0.9);
  }

  // Flatten Private Gazebo overlook
  const dGaz = Math.hypot((x - 9.0) / 4.2, (z - 9.6) / 3.6);
  if (dGaz < 1.0 && mask > 0.05) {
    y = THREE.MathUtils.lerp(y, 2.18, smoothstep(1.0, 0.3, dGaz) * 0.9);
  }

  // Flatten top-right Backyard Recreation Area lawn
  const dBackyard = Math.hypot((x - 11.4) / 7.8, (z + 12.4) / 4.8);
  if (dBackyard < 1.0 && mask > 0.08) {
    y = THREE.MathUtils.lerp(y, 3.45, smoothstep(1.0, 0.28, dBackyard) * 0.94);
  }

  // Carve Walking Garden cascading stream channel (flows from near [6.2, -10.5] through [9.8, -6.6] to [14.2, -2.5])
  const streamT = clamp01((x - 5.5) / 9.5);
  const streamZ = -10.6 + streamT * 8.0 + Math.sin(streamT * Math.PI * 1.4) * 0.9;
  const dStream = Math.abs(z - streamZ);
  const inStreamX = x > 5.0 && x < 15.2 && mask > 0.08;
  const isStream = inStreamX && dStream < 1.25;
  if (inStreamX && dStream < 2.2) {
    const carve = smoothstep(2.2, 0.55, dStream);
    y -= carve * 0.65;
  }

  // Paved driveway & estate pathways
  const onDriveway = Math.abs(x + 0.6) < 2.4 && z > 5.5 && z < 17.5;
  const onRoundabout = Math.hypot(x + 0.6, z - 9.6) < 3.4;
  const onFrontPlaza = Math.hypot((x + 0.8) / 5.4, (z - 2.6) / 4.0) < 1.0;
  const onPoolDeck = Math.hypot((x - 10.0) / 6.0, (z - 2.2) / 5.2) < 1.0;
  const onWestPath = Math.abs(z - 1.6) < 1.2 && x > -13.0 && x < -3.0;
  const isPath = mask > 0.1 && (onDriveway || onRoundabout || onFrontPlaza || onPoolDeck || onWestPath);

  return { y, mask, isPath, isStream };
}

function createMansionSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#3a2c22');
  grad.addColorStop(1, '#1e1612');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#f2cc78';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 164);

  ctx.fillStyle = '#ffeab2';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText("SISHNA'S", 256, 76);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('MANSION', 256, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTwilightEstateSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x091636) },
      uMidSkyColor: { value: new THREE.Color(0x1a3264) },
      uHorizonColor: { value: new THREE.Color(0x4c4a72) },
      uSunsetColor: { value: new THREE.Color(0xffb478) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunsetColor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenithColor, smoothstep(0.24, 0.85, h));

        // Warm rosy-golden sunset afterglow on the north-east horizon (matching reference top-right)
        vec3 sunsetDir = normalize(vec3(0.68, 0.14, -0.72));
        float sunGlow = pow(max(dot(d, sunsetDir), 0.0), 4.5);
        col += uSunsetColor * sunGlow * 0.58 * (1.0 - smoothstep(0.0, 0.55, h));

        // Subtle stars in the upper twilight dome
        if (h > 0.15) {
          vec2 starUv = floor(vec2(atan(d.z, d.x) * 80.0, h * 110.0));
          float s = hash(starUv);
          if (s > 0.992) {
            float tw = smoothstep(0.15, 0.45, h) * (0.55 + 0.45 * fract(s * 91.7));
            col += vec3(1.0, 0.96, 0.86) * tw * 0.95;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), mat);
  return dome;
}

export function buildSishnasMansionWorldMap(textures: SishnasMansionTextures): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'sishnas_mansion_world_map';

  const glowSpriteTex = createSoftGlowSpriteTexture();

  // 1. Twilight Starry Coastal Sky Dome
  const skyDome = createTwilightEstateSkyDome();
  group.add(skyDome);

  // 2. Surrounding Animated Turquoise Coastal Ocean
  const oceanMat = createRealisticOceanShader([
    { x: 0, z: 0, r: 19.2 },
    { x: -12, z: 2, r: 7.0 },
    { x: 11, z: -11, r: 8.0 },
    { x: 10, z: 5, r: 7.4 },
    { x: 0, z: 13.5, r: 6.0 },
  ]);
  oceanMat.uniforms.uDeepColor.value.setHex(0x052042);
  oceanMat.uniforms.uMidColor.value.setHex(0x0c5b8c);
  oceanMat.uniforms.uLagoonColor.value.setHex(0x22e4ea);
  oceanMat.uniforms.uHorizonColor.value.setHex(0x1f2a4f);
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 88, 88), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0.0;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // 3. Sculpted Multi-Tiered Coastal Peninsula Terrain Mesh
  const segX = 112;
  const segZ = 96;
  const terrainW = 54;
  const terrainD = 46;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vColors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x2f7c3c);
  const cLawn = new THREE.Color(0x479e4b);
  const cCliff = new THREE.Color(0x6c655f);
  const cPath = new THREE.Color(0xdccdb4);
  const cStream = new THREE.Color(0x28b8d6);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = sampleMansionHeight(x, z);
    posAttr.setY(i, h.y);

    if (h.mask < 0.07) {
      cTmp.copy(cCliff).multiplyScalar(0.85 + 0.15 * Math.sin(x * 0.7 + z * 0.6));
    } else if (h.isStream) {
      cTmp.copy(cStream);
    } else if (h.isPath) {
      cTmp.copy(cPath);
    } else {
      const lawnBlend = smoothstep(0.12, 0.38, h.mask) * (0.55 + 0.45 * hashNoise(x * 0.3, z * 0.3));
      cTmp.copy(cGrass).lerp(cLawn, lawnBlend);
    }
    vColors[i * 3] = cTmp.r;
    vColors[i * 3 + 1] = cTmp.g;
    vColors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = createTerrainSplatMaterial(
    textures.grassTex,
    textures.sandTex,
    textures.cliffTex,
    0.22
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Shared Architectural & Decorative Materials (balanced for rich twilight contrast)
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.48, metalness: 0.04 });
  const creamStoneMat = new THREE.MeshStandardMaterial({ color: 0xd0c1a6, roughness: 0.64, metalness: 0.04 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4c6b, roughness: 0.48, metalness: 0.16 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe8bc64, roughness: 0.28, metalness: 0.72 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x222632, roughness: 0.42, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.woodTex, 2, 2),
    color: 0x7d4e2d,
    roughness: 0.72,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 3, 1.5),
    color: 0xb5a48c,
    roughness: 0.78,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.volcanicCliffTex, 2, 2),
    vertexColors: true,
    roughness: 0.86,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffb84d,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  const pinkFloralMat = new THREE.MeshStandardMaterial({
    color: 0xe2589a,
    emissive: 0x6c1a44,
    emissiveIntensity: 0.22,
    roughness: 0.68,
  });
  const roseFloralMat = new THREE.MeshStandardMaterial({
    color: 0xf07cb4,
    emissive: 0x621e40,
    emissiveIntensity: 0.18,
    roughness: 0.68,
  });
  const pinkDrapeMat = new THREE.MeshStandardMaterial({
    color: 0xf4a4c4,
    emissive: 0x8e3a60,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  // Helper to place warm garden lantern posts with soft glow halo
  const addLantern = (x: number, y: number, z: number, height = 0.95, scale = 1.0) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * scale, 0.06 * scale, height, 6), darkIronMat);
    post.position.set(x, y + height * 0.5, z);
    group.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 8, 8), warmGlowMat);
    bulb.position.set(x, y + height + 0.06 * scale, z);
    group.add(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffd280,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(x, y + height + 0.08 * scale, z);
    halo.scale.set(1.15 * scale, 1.15 * scale, 1);
    group.add(halo);
  };

  // ============================================================================
  // COASTAL ROCKY CLIFFS & RETAINING WALLS AROUND THE ESTATE PERIMETER
  // ============================================================================
  const cliffCoords: Array<[number, number, number, number]> = [
    [-19.5, 5.2, 2.8, 3.2],
    [-18.8, -1.8, 3.1, 3.6],
    [-18.2, -8.8, 3.2, 3.9],
    [-10.8, 13.8, 2.6, 2.9],
    [-6.6, 15.8, 2.4, 2.8],
    [6.6, 15.6, 2.5, 2.9],
    [14.2, 11.4, 2.8, 3.2],
    [18.8, 5.8, 3.2, 3.8],
    [19.4, -1.8, 3.4, 4.1],
    [20.2, -9.2, 3.6, 4.4],
    [17.6, -15.4, 3.2, 4.2],
    [3.5, -16.8, 3.4, 4.0],
    [-8.8, -15.2, 3.3, 3.8],
  ];
  for (let i = 0; i < cliffCoords.length; i++) {
    const [cx, cz, cr, ch] = cliffCoords[i];
    const cluster = createSculptedCliffCluster(cr, ch, i * 3.1 + 1.4, rockMat, true);
    cluster.position.set(cx, -0.35, cz);
    group.add(cluster);
  }

  // Stone retaining seawall along the left Flower Garden terrace
  for (let i = 0; i < 6; i++) {
    const a = 2.35 + i * 0.21;
    const wx = -10.5 + Math.cos(a) * 7.6;
    const wz = 2.0 + Math.sin(a) * 6.8;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 0.55), stoneWallMat);
    wall.position.set(wx, 1.55, wz);
    wall.rotation.y = -a + Math.PI * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  // ============================================================================
  // 2. MAIN MANSION (Upper-Center Classical 2-Story Residence + Cupola)
  // ============================================================================
  const mansionG = new THREE.Group();
  const mBaseY = sampleMansionHeight(-0.8, -3.4).y;
  mansionG.position.set(-0.8, mBaseY, -3.4);

  // Raised stone plinth & sweeping front entrance stairs
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.45, 7.2), creamStoneMat);
  plinth.position.set(0, 0.22, 0);
  plinth.receiveShadow = true;
  mansionG.add(plinth);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.8 + s * 0.45, 0.14, 0.45), creamStoneMat);
    step.position.set(0, 0.36 - s * 0.13, 3.72 + s * 0.34);
    mansionG.add(step);
  }

  // Ground floor main hall & symmetrical wings
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.35, 5.4), ivoryMat);
  mainBody.position.set(0, 1.6, -0.2);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  mansionG.add(mainBody);

  // Left & Right 1-story side pavilions
  for (const sx of [-5.2, 5.2]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 3.8), ivoryMat);
    wing.position.set(sx, 1.35, 0.3);
    wing.castShadow = true;
    mansionG.add(wing);
    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 4.05), creamStoneMat);
    wingRoof.position.set(sx, 2.32, 0.3);
    mansionG.add(wingRoof);
    addWarmGlowBox(mansionG, 1.7, 1.15, 0.16, sx, 1.35, 2.22, 0xffd682, 1.8);
  }

  // Upper floor central volume
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.95, 4.6), ivoryMat);
  upperBody.position.set(0, 3.7, -0.35);
  upperBody.castShadow = true;
  mansionG.add(upperBody);

  // Classical columned central portico & upper balcony
  for (const cx of [-1.55, -0.68, 0.68, 1.55]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.35, 10), ivoryMat);
    col.position.set(cx, 1.62, 2.85);
    col.castShadow = true;
    mansionG.add(col);
  }
  const porticoDeck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 1.4), creamStoneMat);
  porticoDeck.position.set(0, 2.82, 2.6);
  mansionG.add(porticoDeck);

  // Balcony balustrades (center + left/right upper balconies)
  const balBar = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.38, 0.12), ivoryMat);
  balBar.position.set(0, 3.1, 3.24);
  mansionG.add(balBar);
  for (const bx of [-3.1, 3.1]) {
    const sideBal = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.34, 0.12), ivoryMat);
    sideBal.position.set(bx, 3.05, 2.52);
    mansionG.add(sideBal);
  }

  // Grand warm glowing arched windows across ground & upper floors
  for (const wx of [-3.1, -2.0, 0, 2.0, 3.1]) {
    const wW = wx === 0 ? 1.55 : 0.78;
    addWarmGlowBox(mansionG, wW, 1.55, 0.16, wx, 1.48, 2.52, 0xffd98a, 1.9);
  }
  for (const wx of [-2.4, -1.25, 0, 1.25, 2.4]) {
    const wW = wx === 0 ? 1.35 : 0.72;
    addWarmGlowBox(mansionG, wW, 1.22, 0.16, wx, 3.68, 1.98, 0xffe09c, 1.85);
  }
  // Rear glowing windows
  addWarmGlowBox(mansionG, 5.4, 1.2, 0.16, 0, 1.5, -2.92, 0xffd27a, 1.4);
  addWarmGlowBox(mansionG, 4.4, 1.0, 0.16, 0, 3.6, -2.68, 0xffd888, 1.3);

  // Hipped Slate-Blue Classical Roof (symmetrical eave cornice + pitched hipped crown)
  const roofEave = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.22, 5.25), creamStoneMat);
  roofEave.position.set(0, 4.72, -0.35);
  mansionG.add(roofEave);

  const roofMain = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.45, 1.55, 4), slateRoofMat);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.scale.set(1.06, 1.0, 0.72);
  roofMain.position.set(0, 5.58, -0.35);
  roofMain.castShadow = true;
  mansionG.add(roofMain);

  // Front triangular pediment over portico
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.9, 3), slateRoofMat);
  pediment.rotation.y = Math.PI / 6;
  pediment.scale.set(1.0, 1.0, 0.55);
  pediment.position.set(0, 5.05, 1.95);
  mansionG.add(pediment);

  // Iconic Central Glowing Glass & Ivory Octagonal Cupola Dome
  const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.95, 8), ivoryMat);
  cupolaBase.position.set(0, 6.35, -0.35);
  mansionG.add(cupolaBase);
  const cupolaGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 1.06, 0.65, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfff2c6,
      emissive: 0xffc660,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    })
  );
  cupolaGlow.position.set(0, 6.42, -0.35);
  mansionG.add(cupolaGlow);
  const cupolaDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    slateRoofMat
  );
  cupolaDome.position.set(0, 6.8, -0.35);
  mansionG.add(cupolaDome);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 8), goldTrimMat);
  finial.position.set(0, 8.22, -0.35);
  mansionG.add(finial);

  group.add(mansionG);

  // ============================================================================
  // 3. FRONT GARDEN (Central Tiered Fountain + Symmetrical Rose Flower Beds)
  // ============================================================================
  const fgY = sampleMansionHeight(-0.8, 4.4).y;
  const fountainPoolMat = createLagoonPoolShader();
  const fountainRim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.24, 10, 28), ivoryMat);
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(-0.8, fgY + 0.24, 4.4);
  group.add(fountainRim);

  const fountainWater = new THREE.Mesh(new THREE.CircleGeometry(1.98, 28), fountainPoolMat);
  fountainWater.rotation.x = -Math.PI / 2;
  fountainWater.position.set(-0.8, fgY + 0.26, 4.4);
  group.add(fountainWater);

  const fTier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.95, 10), ivoryMat);
  fTier1.position.set(-0.8, fgY + 0.65, 4.4);
  group.add(fTier1);
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.25, 0.28, 14), ivoryMat);
  fBowl.position.set(-0.8, fgY + 1.15, 4.4);
  group.add(fBowl);
  const fPlume = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.15, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xb8f8ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  fPlume.position.set(-0.8, fgY + 1.65, 4.4);
  group.add(fPlume);

  // Symmetrical manicured flower beds framing the Front Garden
  for (const [fx, fz] of [
    [-3.6, 3.2],
    [2.0, 3.2],
    [-3.6, 5.6],
    [2.0, 5.6],
  ]) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.35), pinkFloralMat);
    bed.position.set(fx, fgY + 0.12, fz);
    group.add(bed);
    addLantern(fx + (fx < 0 ? -1.1 : 1.1), fgY, fz, 0.75, 0.85);
  }

  // ============================================================================
  // 1. GRAND MANSION ENTRANCE (Ornate Gates, Roundabout, Car & Stone Sign)
  // ============================================================================
  const entY = sampleMansionHeight(-0.4, 12.6).y;

  // Inner Fountain Roundabout
  const rbRim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.2, 8, 24), creamStoneMat);
  rbRim.rotation.x = Math.PI / 2;
  rbRim.position.set(-0.6, entY + 0.2, 9.6);
  group.add(rbRim);
  const rbWater = new THREE.Mesh(new THREE.CircleGeometry(1.36, 22), fountainPoolMat);
  rbWater.rotation.x = -Math.PI / 2;
  rbWater.position.set(-0.6, entY + 0.22, 9.6);
  group.add(rbWater);
  const rbJet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.75, 8), ivoryMat);
  rbJet.position.set(-0.6, entY + 0.5, 9.6);
  group.add(rbJet);

  // Grand Stone Gate Pillars with Glowing Lantern Crowns
  for (const gx of [-3.4, 2.3]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.7, 1.05), ivoryMat);
    pillar.position.set(gx, entY + 1.35, 13.0);
    pillar.castShadow = true;
    group.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 1.22), creamStoneMat);
    cap.position.set(gx, entY + 2.75, 13.0);
    group.add(cap);
    addLantern(gx, entY + 2.82, 13.0, 0.45, 1.1);
  }

  // Ornate Wrought-Iron & Gold Entrance Gates (curved double arch)
  const gateBarMat = darkIronMat;
  for (let b = -8; b <= 8; b++) {
    const bx = -0.55 + b * 0.31;
    const h = 1.85 + Math.cos((b / 8) * Math.PI * 0.5) * 0.58;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, h, 5), gateBarMat);
    bar.position.set(bx, entY + h * 0.5 + 0.15, 13.0);
    group.add(bar);
  }
  const gateGoldCrest = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 20), goldTrimMat);
  gateGoldCrest.position.set(-0.55, entY + 1.65, 13.02);
  group.add(gateGoldCrest);

  // Signature "SISHNA'S MANSION" Monument Sign right of the gates
  const signWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 0.45), creamStoneMat);
  signWall.position.set(4.6, entY + 0.82, 13.5);
  signWall.rotation.y = -0.18;
  group.add(signWall);
  const signPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 1.15),
    new THREE.MeshStandardMaterial({
      map: createMansionSignTexture(),
      emissive: 0xffe49c,
      emissiveIntensity: 0.22,
      roughness: 0.35,
    })
  );
  signPlaque.position.set(4.56, entY + 0.88, 13.75);
  signPlaque.rotation.y = -0.18;
  group.add(signPlaque);

  // Sleek Dark Luxury Car arriving in the entrance driveway
  const carG = new THREE.Group();
  carG.position.set(-0.55, entY + 0.14, 15.2);
  carG.rotation.y = 0.08;
  const carBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e2434, roughness: 0.22, metalness: 0.78 });
  const carChassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 2.35), carBodyMat);
  carChassis.position.y = 0.32;
  carG.add(carChassis);
  const carCabin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 1.25), carBodyMat);
  carCabin.position.set(0, 0.66, -0.08);
  carG.add(carCabin);
  for (const hx of [-0.38, 0.38]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), warmGlowMat);
    hl.position.set(hx, 0.36, -1.18);
    carG.add(hl);
  }
  group.add(carG);

  // ============================================================================
  // 4. SWIMMING POOL (Right-Center Turquoise Infinity Pool + Coastal Waterfall)
  // ============================================================================
  const poolY = sampleMansionHeight(10.0, 3.4).y;
  const poolDeck = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.28, 7.6), creamStoneMat);
  poolDeck.position.set(10.0, poolY + 0.1, 3.2);
  poolDeck.rotation.y = -0.18;
  poolDeck.receiveShadow = true;
  group.add(poolDeck);

  const poolWaterMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.6), fountainPoolMat);
  poolWaterMesh.rotation.x = -Math.PI / 2;
  poolWaterMesh.rotation.z = 0.18;
  poolWaterMesh.position.set(10.4, poolY + 0.28, 3.5);
  group.add(poolWaterMesh);

  // Curved infinity edge wall + glowing waterfall cascading into the sea
  const infEdge = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 0.65, 20, 1, true, -Math.PI * 0.2, Math.PI * 0.65),
    ivoryMat
  );
  infEdge.position.set(13.6, poolY + 0.1, 4.4);
  group.add(infEdge);

  const waterfallMat = createWaterfallShader();
  const poolWaterfall = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.2), waterfallMat);
  poolWaterfall.position.set(15.3, poolY - 1.15, 5.2);
  poolWaterfall.rotation.y = 0.55;
  group.add(poolWaterfall);

  // White sun loungers & cream umbrellas around the pool deck
  for (const [lx, lz, rot] of [
    [5.8, 2.1, 0.2],
    [5.4, 3.2, 0.2],
    [13.4, 1.5, -0.4],
  ]) {
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.52), ivoryMat);
    lounger.position.set(lx, poolY + 0.34, lz);
    lounger.rotation.y = rot;
    group.add(lounger);
  }
  for (const [ux, uz] of [
    [5.8, 1.4],
    [13.8, 1.0],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 6), woodMat);
    pole.position.set(ux, poolY + 0.9, uz);
    group.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.42, 8), ivoryMat);
    canopy.position.set(ux, poolY + 1.65, uz);
    group.add(canopy);
  }

  // ============================================================================
  // 5. POOLSIDE LOUNGE (Shaded Pergola & Plush Sofas beside Swimming Pool)
  // ============================================================================
  const plY = sampleMansionHeight(11.6, -1.6).y;
  const plGroup = new THREE.Group();
  plGroup.position.set(11.6, plY, -1.6);
  plGroup.rotation.y = -0.22;

  const plFloor = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.24, 3.4), creamStoneMat);
  plFloor.position.y = 0.12;
  plGroup.add(plFloor);
  for (const [px, pz] of [
    [-2.2, -1.45],
    [2.2, -1.45],
    [-2.2, 1.45],
    [2.2, 1.45],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), woodMat);
    post.position.set(px, 1.25, pz);
    plGroup.add(post);
  }
  const plRoof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.22, 3.8), woodMat);
  plRoof.position.y = 2.4;
  plGroup.add(plRoof);
  // Plush L-shaped cream sofa & glowing pendant strip
  const plSofa1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.48, 0.9), ivoryMat);
  plSofa1.position.set(0, 0.48, -0.75);
  plGroup.add(plSofa1);
  const plTable = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.75), woodMat);
  plTable.position.set(0, 0.36, 0.35);
  plGroup.add(plTable);
  addWarmGlowBox(plGroup, 3.8, 0.16, 0.18, 0, 2.2, 0.2, 0xffd278, 2.2);
  group.add(plGroup);

  // ============================================================================
  // 6. FLOWER GARDEN (Left-Center Rose Arches, Circular Beds & Benches)
  // ============================================================================
  const flY = sampleMansionHeight(-12.2, 2.2).y;
  // Pink/Rose floral arches framing the walking paths
  for (const [ax, az, rot] of [
    [-11.4, -0.2, 0.45],
    [-9.2, 1.6, -0.35],
    [-13.8, 3.4, 0.75],
  ]) {
    const ay = sampleMansionHeight(ax, az).y;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.26, 8, 18, Math.PI), pinkFloralMat);
    arch.position.set(ax, ay + 1.15, az);
    arch.rotation.y = rot;
    group.add(arch);
    for (const side of [-1.32, 1.32]) {
      const lx = ax + Math.cos(rot) * side;
      const lz = az - Math.sin(rot) * side;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.25, 6), ivoryMat);
      p.position.set(lx, ay + 0.62, lz);
      group.add(p);
    }
  }
  // Circular colourful flower beds
  for (const [bx, bz, r, mat] of [
    [-13.2, 1.8, 2.1, pinkFloralMat],
    [-10.2, 4.4, 1.75, roseFloralMat],
    [-14.6, -1.2, 1.45, roseFloralMat],
  ] as const) {
    const by = sampleMansionHeight(bx, bz).y;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.24, 18), mat);
    ring.position.set(bx, by + 0.12, bz);
    group.add(ring);
    addLantern(bx + r * 0.85, by, bz + 0.4, 0.8, 0.85);
  }
  // White garden bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 0.55), ivoryMat);
  bench.position.set(-9.6, flY + 0.22, 2.6);
  bench.rotation.y = -0.5;
  group.add(bench);

  // ============================================================================
  // 7. OUTDOOR DINING AREA (Upper-Left Covered Pergola & Dining Table)
  // ============================================================================
  const odY = sampleMansionHeight(-12.4, -5.4).y;
  const odGroup = new THREE.Group();
  odGroup.position.set(-12.4, odY, -5.4);
  odGroup.rotation.y = 0.28;

  const odDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 4.2), creamStoneMat);
  odDeck.position.y = 0.13;
  odGroup.add(odDeck);
  for (const [px, pz] of [
    [-2.75, -1.75],
    [0, -1.75],
    [2.75, -1.75],
    [-2.75, 1.75],
    [0, 1.75],
    [2.75, 1.75],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.25, 0.2), woodMat);
    post.position.set(px, 1.25, pz);
    odGroup.add(post);
  }
  const odRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 4.6), woodMat);
  odRoof.position.y = 2.45;
  odGroup.add(odRoof);
  // Long dining table & warm chandelier glow
  const dTable = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.35), woodMat);
  dTable.position.set(0.4, 0.72, 0);
  odGroup.add(dTable);
  for (const cx of [-0.8, 0.4, 1.6]) {
    for (const cz of [-0.95, 0.95]) {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), ivoryMat);
      chair.position.set(cx, 0.48, cz);
      odGroup.add(chair);
    }
  }
  addWarmGlowBox(odGroup, 4.2, 0.18, 0.22, 0, 2.2, 0, 0xffcc70, 2.3);
  group.add(odGroup);

  // ============================================================================
  // 8. PRIVATE GAZEBO (Bottom-Right Pink-Draped Octagonal Gazebo)
  // ============================================================================
  const gzY = sampleMansionHeight(9.0, 9.6).y;
  const gzGroup = new THREE.Group();
  gzGroup.position.set(9.0, gzY, 9.6);

  const gzBase = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.45, 0.34, 8), creamStoneMat);
  gzBase.position.y = 0.17;
  gzGroup.add(gzBase);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 6), ivoryMat);
    col.position.set(Math.cos(a) * 1.9, 1.35, Math.sin(a) * 1.9);
    gzGroup.add(col);
    // Flowing pink drapes on alternating sides
    if (i % 2 === 0) {
      const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.85), pinkDrapeMat);
      drape.position.set(Math.cos(a + 0.2) * 1.88, 1.38, Math.sin(a + 0.2) * 1.88);
      drape.rotation.y = -a - 0.2 + Math.PI / 2;
      gzGroup.add(drape);
    }
  }
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.35, 8), slateRoofMat);
  gzRoof.position.y = 3.12;
  gzGroup.add(gzRoof);
  const gzSeat = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.28, 8, 16), ivoryMat);
  gzSeat.rotation.x = Math.PI / 2;
  gzSeat.position.y = 0.56;
  gzGroup.add(gzSeat);
  const gzGlow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), warmGlowMat);
  gzGlow.position.y = 2.25;
  gzGroup.add(gzGlow);
  group.add(gzGroup);

  // ============================================================================
  // 9. WALKING GARDEN (Upper-Right Cascading Stream & Arched Stone Bridge)
  // ============================================================================
  const streamMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.2), fountainPoolMat);
  streamMesh.rotation.x = -Math.PI / 2;
  streamMesh.rotation.z = -0.68;
  streamMesh.position.set(9.8, 2.52, -6.6);
  group.add(streamMesh);

  // Arched wooden & stone footbridge over the stream
  const bridge = createArchedStoneBridge(
    new THREE.Vector3(7.6, 2.58, -8.2),
    new THREE.Vector3(11.1, 2.52, -5.4),
    1.15,
    textures.cliffTex
  );
  group.add(bridge);

  // Small cascading brook waterfall at upper stream head & eastern cliff edge
  const brookFall = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.8), waterfallMat);
  brookFall.position.set(6.2, 3.1, -9.8);
  brookFall.rotation.y = 0.5;
  group.add(brookFall);

  const eastCliffFall = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.9), waterfallMat);
  eastCliffFall.position.set(16.8, 1.4, -1.8);
  eastCliffFall.rotation.y = 1.25;
  group.add(eastCliffFall);

  addLantern(7.8, 2.8, -7.8, 0.85, 0.9);
  addLantern(11.4, 2.7, -5.6, 0.85, 0.9);

  // ============================================================================
  // 10. BACKYARD RECREATION AREA (Top-Right Lawn, Firepit Lounge & Mini Goal)
  // ============================================================================
  const byY = sampleMansionHeight(11.0, -12.6).y;
  // Circular stone firepit with glowing embers & surrounding cushioned lounge chairs
  const firepitRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.22, 8, 16), stoneWallMat);
  firepitRing.rotation.x = Math.PI / 2;
  firepitRing.position.set(9.8, byY + 0.24, -12.4);
  group.add(firepitRing);
  const fireCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd274, emissive: 0xff7824, emissiveIntensity: 2.6 })
  );
  fireCore.position.set(9.8, byY + 0.34, -12.4);
  group.add(fireCore);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.46, 0.65), ivoryMat);
    ch.position.set(9.8 + Math.cos(a) * 2.05, byY + 0.28, -12.4 + Math.sin(a) * 2.05);
    ch.rotation.y = -a + Math.PI / 2;
    group.add(ch);
  }

  // Mini white soccer/football goal on the recreation lawn
  const goalG = new THREE.Group();
  goalG.position.set(13.6, byY, -11.4);
  goalG.rotation.y = -0.35;
  for (const gx of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6), ivoryMat);
    post.position.set(gx, 0.58, 0);
    goalG.add(post);
  }
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.15, 6), ivoryMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 1.15, 0);
  goalG.add(crossbar);
  group.add(goalG);

  // Rear garden pavilion overlooking the backyard lawn
  const rearPav = new THREE.Group();
  rearPav.position.set(14.8, byY, -14.2);
  rearPav.rotation.y = -0.4;
  const rpRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 2.6), woodMat);
  rpRoof.position.y = 2.05;
  rearPav.add(rpRoof);
  for (const [px, pz] of [
    [-1.85, -1.05],
    [1.85, -1.05],
    [-1.85, 1.05],
    [1.85, 1.05],
  ]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.0, 0.16), woodMat);
    p.position.set(px, 1.0, pz);
    rearPav.add(p);
  }
  addWarmGlowBox(rearPav, 2.8, 0.16, 0.18, 0, 1.85, 0, 0xffd078, 1.9);
  group.add(rearPav);

  // ============================================================================
  // COASTAL DOCK + LUXURY YACHT (Bottom-Left) & SAILBOAT (Bottom-Right)
  // ============================================================================
  const dockG = new THREE.Group();
  dockG.position.set(-16.2, 0.65, 11.4);
  dockG.rotation.y = 0.52;
  const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.65), woodMat);
  dockG.add(dockDeck);
  for (const dx of [-2.8, -1.0, 0.8, 2.6]) {
    for (const dz of [-0.7, 0.7]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.9, 6), woodMat);
      piling.position.set(dx, -0.55, dz);
      dockG.add(piling);
    }
    if (dx === -2.8 || dx === 0.8 || dx === 2.6) {
      addLantern(
        -16.2 + Math.cos(-0.52) * dx,
        0.75,
        11.4 + Math.sin(-0.52) * dx,
        0.72,
        0.85
      );
    }
  }
  group.add(dockG);

  // Sleek White Luxury Yacht moored at the private dock
  const yachtG = new THREE.Group();
  yachtG.position.set(-16.8, 0.18, 13.6);
  yachtG.rotation.y = 0.65;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 4.4), ivoryMat);
  hull.position.y = 0.28;
  yachtG.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.45, 4), ivoryMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.3, 2.75);
  yachtG.add(bow);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.68, 2.1), ivoryMat);
  cabin.position.set(0, 0.82, -0.2);
  yachtG.add(cabin);
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.3, 1.35), darkIronMat);
  cabinGlass.position.set(0, 0.86, 0.1);
  yachtG.add(cabinGlass);
  group.add(yachtG);

  // Graceful Sailboat gliding near bottom-right cove
  const sailboat = createDetailedSailboat();
  sailboat.position.set(17.6, 0.12, 13.2);
  sailboat.rotation.y = -0.65;
  sailboat.scale.setScalar(1.35);
  group.add(sailboat);

  // ============================================================================
  // LUSH TROPICAL PALMS, FLOWERING SHRUBS & MAGICAL FIREFLIES
  // ============================================================================
  const foliage = new TropicalFoliageBatcher();
  const palmSpots: Array<[number, number, number]> = [
    [-5.8, -1.6, 1.1],
    [4.4, -1.8, 1.15],
    [-6.6, 5.2, 1.05],
    [4.6, 5.4, 1.0],
    [-14.8, -1.4, 1.15],
    [-16.0, 5.4, 1.05],
    [-8.6, -9.8, 1.2],
    [-3.2, -10.8, 1.25],
    [3.8, -10.4, 1.2],
    [14.2, -5.8, 1.1],
    [15.8, 0.4, 1.05],
    [12.8, 9.6, 1.0],
    [4.8, 11.4, 1.05],
    [-6.4, 11.8, 1.0],
    [7.4, -14.8, 1.15],
  ];
  for (let i = 0; i < palmSpots.length; i++) {
    const [px, pz, sc] = palmSpots[i];
    const py = sampleMansionHeight(px, pz).y;
    if (py > 0.6) {
      foliage.addPalm(px, py - 0.1, pz, sc, i * 1.3);
    }
  }
  const treeSpots: Array<[number, number, number]> = [
    [-9.8, -10.2, 1.15],
    [-5.8, -11.4, 1.25],
    [2.6, -12.2, 1.2],
    [16.2, -8.8, 1.15],
    [-16.4, -6.8, 1.1],
    [-7.4, 8.2, 1.0],
    [5.8, 8.8, 1.05],
    [12.2, 11.4, 0.95],
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc] = treeSpots[i];
    const ty = sampleMansionHeight(tx, tz).y;
    if (ty > 0.6) {
      foliage.addCanopyTree(tx, ty - 0.1, tz, sc, i % 2 === 0 ? 0x246e3b : 0x2e8042);
    }
  }
  const bushSpots: Array<[number, number, number]> = [
    [-13.4, 4.6, 0xff78b8],
    [-11.2, 6.2, 0xff9cd0],
    [-8.2, 3.6, 0x328a46],
    [5.8, 7.2, 0x2c7e3e],
    [11.4, 8.2, 0xff82c2],
    [7.4, 11.4, 0xff9ad0],
    [-4.8, 13.8, 0xff7ec0],
    [6.6, 12.8, 0x368c48],
  ];
  for (const [bx, bz, col] of bushSpots) {
    const by = sampleMansionHeight(bx, bz).y;
    if (by > 0.6) {
      foliage.addBush(bx, by - 0.05, bz, 0.95, col);
    }
  }
  foliage.build(group);

  // Magical Twilight Fireflies / Golden Sparkles drifting gently over the gardens
  const fireflyCount = 64;
  const ffPositions = new Float32Array(fireflyCount * 3);
  const ffPhases = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    const a = (i / fireflyCount) * Math.PI * 2 * 3.7;
    const r = 3.5 + ((i * 19) % 16);
    ffPositions[i * 3] = Math.cos(a) * r;
    ffPositions[i * 3 + 1] = 2.8 + ((i * 7) % 5) * 0.85;
    ffPositions[i * 3 + 2] = Math.sin(a) * r * 0.78;
    ffPhases[i] = i * 0.73;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
  const ffMat = new THREE.PointsMaterial({
    map: glowSpriteTex,
    color: 0xffe59c,
    size: 0.72,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  // ============================================================================
  // 10 INTERACTIVE SUBLOCATION MARKERS, HIGHLIGHT RINGS & RAYCAST HIT TARGETS
  // ============================================================================
  const hitTargets: THREE.Object3D[] = [];
  const subRings = new Map<string, { mat: THREE.ShaderMaterial; mesh: THREE.Mesh }>();
  const subBeacons = new Map<string, THREE.Sprite>();
  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;

  for (const sub of SISHNAS_MANSION_SUBLOCATIONS) {
    const [sx, , sz] = sub.position;
    const sy = Math.max(1.8, sampleMansionHeight(sx, sz).y);

    // Subtle magical ground highlight ring
    const ringMat = createPortalRingShader();
    ringMat.uniforms.uColor.value.setHex(sub.accentColor);
    ringMat.uniforms.uIntensity.value = 0.25;
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(sub.highlightRadius * 0.72, sub.highlightRadius, 40),
      ringMat
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(sx, sy + 0.14, sz);
    group.add(ringMesh);
    subRings.set(sub.id, { mat: ringMat, mesh: ringMesh });

    // Soft glowing beacon sprite
    const beacon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: sub.accentColor,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beacon.position.set(sx + sub.markerOffset[0], sy + sub.markerOffset[1] * 0.55, sz + sub.markerOffset[2]);
    beacon.scale.set(1.75, 1.75, 1);
    group.add(beacon);
    subBeacons.set(sub.id, beacon);

    // Invisible hit cylinder for easy 3D clicking/hovering
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.68, sub.highlightRadius * 0.72, 3.6, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(sx, sy + 1.6, sz);
    hitMesh.userData = { subId: sub.id };
    group.add(hitMesh);
    hitTargets.push(hitMesh);
  }

  const syncMarkerVisuals = () => {
    for (const sub of SISHNAS_MANSION_SUBLOCATIONS) {
      const isSel = sub.id === selectedSubId;
      const isHov = sub.id === hoveredSubId;
      const r = subRings.get(sub.id);
      if (r) {
        r.mat.uniforms.uIntensity.value = isSel ? 1.55 : isHov ? 1.0 : 0.22;
      }
      const b = subBeacons.get(sub.id);
      if (b) {
        const s = isSel ? 2.5 : isHov ? 2.1 : 1.5;
        b.scale.set(s, s, 1);
      }
    }
  };
  syncMarkerVisuals();

  const tmpVec = new THREE.Vector3();

  return {
    worldId: SISHNAS_MANSION_CONFIG.worldId,
    config: SISHNAS_MANSION_CONFIG,
    group,
    lighting: {
      fogColor: 0x132042,
      fogDensity: 0.0022,
      envIntensity: 0.34,
      hemiSkyColor: 0x8eaaf0,
      hemiGroundColor: 0x262e2a,
      hemiIntensity: 0.78,
      keyColor: 0xffd6a0,
      keyIntensity: 1.18,
      keyPosition: [26, 32, 24],
      rimColor: 0x76c2ff,
      rimIntensity: 0.68,
      rimPosition: [-26, 22, -24],
      bloomStrength: 0.2,
      bloomThreshold: 1.24,
      exposure: 0.86,
    },
    defaultCameraPosition: new THREE.Vector3(0.2, 24.5, 34.8),
    defaultCameraTarget: new THREE.Vector3(0.2, 2.2, 1.0),
    portraitCameraPosition: new THREE.Vector3(0.4, 31.5, 44.5),
    minDistance: 10.5,
    maxDistance: 56.0,
    panBounds: { x: 18, z: 16, minY: 0.8, maxY: 8.0 },
    hitTargets,
    update(_dt: number, elapsed: number) {
      oceanMat.uniforms.uTime.value = elapsed;
      fountainPoolMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;

      // Gentle yacht & sailboat bobbing on coastal waves
      yachtG.position.y = 0.18 + Math.sin(elapsed * 1.45) * 0.07;
      yachtG.rotation.z = Math.sin(elapsed * 1.1) * 0.035;
      sailboat.position.y = 0.12 + Math.sin(elapsed * 1.3 + 1.2) * 0.08;
      sailboat.rotation.z = Math.cos(elapsed * 1.05) * 0.04;

      // Animate fountain plume shimmer
      fPlume.scale.y = 0.92 + Math.sin(elapsed * 5.2) * 0.12;
      fPlume.rotation.y = elapsed * 1.2;

      // Animate gentle golden fireflies
      const pArr = ffGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        const baseY = 2.8 + ((i * 7) % 5) * 0.85;
        pArr.setY(i, baseY + Math.sin(elapsed * 1.15 + ffPhases[i]) * 0.45);
      }
      pArr.needsUpdate = true;

      for (const r of subRings.values()) {
        r.mat.uniforms.uTime.value = elapsed;
      }
    },
    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
      syncMarkerVisuals();
    },
    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
      syncMarkerVisuals();
    },
    getSublocationFocusCamera(subId: string) {
      const sub = SISHNAS_MANSION_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const sy = Math.max(1.8, sampleMansionHeight(sub.position[0], sub.position[2]).y);
      const target = new THREE.Vector3(sub.position[0], sy + 1.1, sub.position[2]);
      const position = target
        .clone()
        .add(new THREE.Vector3(sub.cameraOffset[0], sub.cameraOffset[1], sub.cameraOffset[2]));
      return { position, target };
    },
    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of SISHNAS_MANSION_SUBLOCATIONS) {
        const sy = Math.max(1.8, sampleMansionHeight(sub.position[0], sub.position[2]).y);
        tmpVec.set(
          sub.position[0] + sub.markerOffset[0],
          sy + sub.markerOffset[1],
          sub.position[2] + sub.markerOffset[2]
        );
        tmpVec.project(camera);
        const visible = tmpVec.z < 1.0 && tmpVec.z > -1.0;
        const x = (tmpVec.x * 0.5 + 0.5) * width;
        const y = (-tmpVec.y * 0.5 + 0.5) * height;
        const dist = camera.position.distanceTo(
          new THREE.Vector3(sub.position[0], sy, sub.position[2])
        );
        const scale = THREE.MathUtils.clamp(34 / Math.max(dist, 12), 0.78, 1.08);
        out.push({
          id: sub.id,
          index: sub.index,
          name: sub.name,
          x,
          y,
          visible,
          scale,
        });
      }
      return out;
    },
  };
}
