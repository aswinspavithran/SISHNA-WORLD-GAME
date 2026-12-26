import * as THREE from 'three';
import {
  createPortalRingShader,
  createRealisticOceanShader,
  createSoftGlowSpriteTexture,
  createTerrainSplatMaterial,
} from '../scenes/exploreShaders';
import {
  TropicalFoliageBatcher,
  addWarmGlowBox,
  createArchedStoneBridge,
  createSculptedCliffCluster,
} from '../scenes/exploreTerrain';
import {
  ASWINS_SPECIAL_SURPRISE_CONFIG,
  ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS,
} from './aswinsSpecialSurpriseData';
import type {
  ProjectedSublocationLabel,
  WorldMapSceneHandle,
} from './worldMapTypes';

export interface AswinsSpecialSurpriseTextures {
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
  const s1 = Math.sin(x * 0.37 + 0.6) * Math.cos(z * 0.33 - 1.1);
  const s2 = Math.sin(x * 0.78 - z * 0.69 + 2.1) * 0.5;
  const s3 = Math.cos(x * 1.42 + z * 1.18 - 0.8) * 0.25;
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
 * Signed landmass field for Aswin's Special Surprise matching Max_a___SISHNA-WORLD___MAS__7_.png:
 * Four clearly separated lush Kerala precincts divided by a central winding river & green hills,
 * joined at the central roundabout & southern arched bridge.
 */
function sampleAswinLandMask(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.045 * Math.sin(ang * 3.0 + 0.5) +
    0.03 * Math.cos(ang * 5.0 - 0.8) +
    0.018 * Math.sin(ang * 7.0 + 1.2);

  const nx = x / (24.5 * (1 + wobble));
  const nz = (z + 0.4) / (18.8 * (1 + wobble));
  let mask = 1.0 - Math.sqrt(nx * nx + nz * nz);

  // Four distinct precinct promontories (NW Jyothi, NE GEC Thrissur, SW Rapid Tech, SE Huggamug)
  const dJyothi = Math.hypot((x + 12.6) / 11.4, (z + 8.4) / 8.8);
  mask = Math.max(mask, (1.0 - dJyothi) * 0.94);

  const dGec = Math.hypot((x - 12.8) / 11.4, (z + 8.4) / 8.8);
  mask = Math.max(mask, (1.0 - dGec) * 0.94);

  const dRapid = Math.hypot((x + 12.2) / 10.6, (z - 8.6) / 7.8);
  mask = Math.max(mask, (1.0 - dRapid) * 0.90);

  const dHugga = Math.hypot((x - 12.0) / 10.6, (z - 8.6) / 7.8);
  mask = Math.max(mask, (1.0 - dHugga) * 0.90);

  // Carve southern coastal bay opening where the central river flows into the sea
  const dBay = Math.hypot((x - 0.4) / 5.4, (z - 16.4) / 5.6);
  if (dBay < 1.0) {
    mask -= (1.0 - dBay) * 0.95;
  }

  return mask;
}

function getRiverCenterX(z: number): number {
  return Math.sin(z * 0.17 + 0.35) * 1.45;
}

function sampleAswinHeight(x: number, z: number): {
  y: number;
  mask: number;
  isRoad: boolean;
  isRiver: boolean;
} {
  const mask = sampleAswinLandMask(x, z);
  const n = hashNoise(x * 0.4, z * 0.4);
  const detail = hashNoise(x * 1.05, z * 1.05) * 0.18;

  if (mask <= -0.05) {
    const depth = THREE.MathUtils.lerp(-0.2, -3.0, smoothstep(-0.05, -0.45, mask));
    return { y: depth, mask, isRoad: false, isRiver: false };
  }

  const cliffRise = smoothstep(-0.05, 0.12, mask);
  let y = cliffRise * 2.05 + n * 0.18 + detail * 0.08;

  // Gentle northward elevation rise toward the Cheruthuruthy & Thrissur hills
  const northSlope = smoothstep(10.0, -16.0, z);
  y += northSlope * 1.35 * cliffRise;

  // Flatten Precinct 1: Jyothi Engineering College (NW)
  const dJyothi = Math.hypot((x + 12.2) / 9.2, (z + 7.8) / 6.8);
  if (dJyothi < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.95, smoothstep(1.0, 0.3, dJyothi) * 0.94);
  }

  // Flatten Precinct 2: GEC Thrissur (NE)
  const dGec = Math.hypot((x - 12.4) / 9.2, (z + 7.8) / 6.8);
  if (dGec < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.95, smoothstep(1.0, 0.3, dGec) * 0.94);
  }

  // Flatten Precinct 3: Rapid Tech (SW)
  const dRapid = Math.hypot((x + 11.8) / 8.2, (z - 8.6) / 6.0);
  if (dRapid < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.22, smoothstep(1.0, 0.28, dRapid) * 0.94);
  }

  // Flatten Precinct 4: Huggamug Cafe (SE)
  const dHugga = Math.hypot((x - 11.6) / 8.2, (z - 8.6) / 6.0);
  if (dHugga < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.22, smoothstep(1.0, 0.28, dHugga) * 0.94);
  }

  // Flatten Central Roundabout plaza
  const dRound = Math.hypot(x / 5.4, (z - 3.0) / 4.8);
  if (dRound < 1.0 && mask > 0.06) {
    y = THREE.MathUtils.lerp(y, 2.15, smoothstep(1.0, 0.28, dRound) * 0.94);
  }

  // Carve central river flowing from north hills (-19) down to southern bay (+15), passing behind roundabout
  const riverX = getRiverCenterX(z);
  const dRiver = Math.abs(x - riverX);
  const riverWidth = z > 10 ? 2.6 : 1.85;
  const inRiverZ = z > -18.5 && z < 16.5;
  // River goes under the roundabout bridge zone cleanly
  const isRiver = inRiverZ && dRiver < riverWidth && (z < -0.6 || z > 7.4);
  if (inRiverZ && dRiver < riverWidth + 1.2 && (z < -0.6 || z > 7.4)) {
    const carve = smoothstep(riverWidth + 1.2, riverWidth * 0.45, dRiver);
    y = THREE.MathUtils.lerp(y, 0.28, carve * 0.92);
  }

  // Connecting road network (curved branches from central roundabout to each of the 4 precincts)
  const onRoundabout = Math.hypot(x, z - 3.0) < 3.7 && Math.hypot(x, z - 3.0) > 1.25;
  const onSouthBridgeRoad = Math.abs(x - 0.2) < 1.5 && z > 6.0 && z < 15.2;
  const onSwRoad = Math.abs(z - (5.4 + (-x) * 0.22)) < 1.2 && x < -2.2 && x > -12.0;
  const onSeRoad = Math.abs(z - (5.4 + x * 0.22)) < 1.2 && x > 2.2 && x < 12.0;
  const onNwRoad = Math.abs(z - (0.4 + x * 0.34)) < 1.15 && x < -2.4 && x > -12.5;
  const onNeRoad = Math.abs(z - (0.4 - x * 0.34)) < 1.15 && x > 2.4 && x < 12.5;
  const isRoad =
    mask > 0.1 && !isRiver && (onRoundabout || onSouthBridgeRoad || onSwRoad || onSeRoad || onNwRoad || onNeRoad);

  return { y, mask, isRoad, isRiver };
}

function createSignCanvasTexture(
  lines: string[],
  bgTop: string,
  bgBottom: string,
  borderColor: string,
  textColor: string,
  w = 512,
  h = 160
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = h / (lines.length + 1);
  lines.forEach((line, idx) => {
    const fontSize = idx === 0 ? Math.min(40, Math.floor(h * 0.34)) : Math.min(24, Math.floor(h * 0.2));
    ctx.font = `bold ${fontSize}px Georgia, serif`;
    ctx.fillText(line, w / 2, step * (idx + 1));
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoldenKeralaSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x2864a8) },
      uMidSkyColor: { value: new THREE.Color(0x64a4d8) },
      uHorizonColor: { value: new THREE.Color(0xe6d6b8) },
      uSunGlowColor: { value: new THREE.Color(0xffe09c) },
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
      uniform vec3 uSunGlowColor;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidSkyColor, smoothstep(0.0, 0.26, h));
        col = mix(col, uZenithColor, smoothstep(0.24, 0.85, h));

        vec3 sunDir = normalize(vec3(-0.48, 0.28, -0.82));
        float sunGlow = pow(max(dot(d, sunDir), 0.0), 5.0);
        col += uSunGlowColor * sunGlow * 0.45 * (1.0 - smoothstep(0.0, 0.65, h));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(225, 32, 20), mat);
}

/**
 * Precinct 1: Jyothi Engineering College (Cheruthuruthy, Kerala)
 * Faithfully interprets image_3.png (curved white colonnaded block, central pediment,
 * orange signboard, forecourt statue) and image_4.png (rear amphitheatre, red-roofed side wings,
 * library, data centre, hostels, lush hillside).
 */
function buildJyothiPrecinct(
  parent: THREE.Group,
  mats: {
    whiteWall: THREE.MeshStandardMaterial;
    terracottaRoof: THREE.MeshStandardMaterial;
    windowGlass: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
    darkTrim: THREE.MeshStandardMaterial;
    grassLawn: THREE.MeshStandardMaterial;
  }
): void {
  const jec = new THREE.Group();
  jec.position.set(-12.2, 2.95, -7.8);
  parent.add(jec);

  // Curved White Colonnaded Main Academic Block (matching image_3.png)
  const curveSegments = 9;
  const arcRadius = 4.6;
  const arcSpan = Math.PI * 0.56;
  for (let i = 0; i < curveSegments; i++) {
    const t = (i / (curveSegments - 1)) - 0.5;
    const ang = t * arcSpan;
    const bx = Math.sin(ang) * arcRadius;
    const bz = Math.cos(ang) * arcRadius - 3.6;

    const bay = new THREE.Group();
    bay.position.set(bx, 0, bz);
    bay.rotation.y = ang;

    // 3-story white main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.95, 1.45), mats.whiteWall);
    body.position.y = 0.98;
    body.castShadow = true;
    body.receiveShadow = true;
    bay.add(body);

    // Recessed dark window bands (3 floors)
    for (let fl = 0; fl < 3; fl++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.08), mats.windowGlass);
      win.position.set(0, 0.42 + fl * 0.56, 0.72);
      bay.add(win);
    }

    // Tall signature white colonnade pillars in front
    for (const px of [-0.42, 0.42]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.02, 8), mats.whiteWall);
      col.position.set(px, 1.01, 0.82);
      col.castShadow = true;
      bay.add(col);
    }

    // Flat overhanging cornice slab
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 1.82), mats.whiteWall);
    cornice.position.set(0, 2.02, 0.1);
    bay.add(cornice);

    jec.add(bay);
  }

  // Central Triangular Pediment & Red Emblem Crown (matching image_3.png)
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.9), mats.whiteWall);
  pedBase.position.set(0, 2.32, 0.85);
  pedBase.castShadow = true;
  jec.add(pedBase);

  const pedRoof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.92, 4), mats.terracottaRoof);
  pedRoof.rotation.y = Math.PI / 4;
  pedRoof.scale.set(1.15, 1.0, 0.82);
  pedRoof.position.set(0, 3.02, 0.85);
  pedRoof.castShadow = true;
  jec.add(pedRoof);

  // Red circular college emblem on pediment front
  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xc9352b, roughness: 0.4 })
  );
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, 2.52, 1.84);
  jec.add(emblem);

  // Iconic Orange "Jyothi ENGINEERING COLLEGE" entrance signboard & portico
  const portico = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 1.15), mats.whiteWall);
  portico.position.set(0, 0.48, 2.15);
  jec.add(portico);

  const jecSignTex = createSignCanvasTexture(
    ['JYOTHI ENGINEERING COLLEGE', 'CHERUTHURUTHY'],
    '#e86a1f',
    '#c84e10',
    '#fff2dc',
    '#ffffff',
    512,
    128
  );
  const jecSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.46, 0.08),
    new THREE.MeshStandardMaterial({ map: jecSignTex, roughness: 0.4 })
  );
  jecSign.position.set(0, 1.18, 2.75);
  jec.add(jecSign);

  // Forecourt steps & statue pedestal (matching image_3.png)
  const steps = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.28, 1.1), mats.terracottaRoof);
  steps.position.set(0, 0.14, 3.15);
  jec.add(steps);

  const statueBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), mats.stoneMat);
  statueBase.position.set(0.75, 0.22, 3.85);
  jec.add(statueBase);
  const statueFig = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.72, 10), mats.whiteWall);
  statueFig.position.set(0.75, 0.80, 3.85);
  jec.add(statueFig);

  // Semi-Circular Terraced Amphitheatre behind main block (matching image_4.png)
  for (let tier = 0; tier < 4; tier++) {
    const r = 1.65 + tier * 0.52;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r + 0.18, 0.18, 22, 1, false, Math.PI * 0.12, Math.PI * 0.76),
      tier % 2 === 0 ? mats.grassLawn : mats.stoneMat
    );
    ring.position.set(0, 0.12 + tier * 0.16, -2.5);
    ring.rotation.y = Math.PI;
    ring.receiveShadow = true;
    jec.add(ring);
  }

  // Left & Right Red-Roofed Academic Department Wings (Mechanical, Civil, EEE on West; Mechatronics, CSE, AI on East)
  const wings: Array<{ x: number; z: number; w: number; h: number; d: number; rotY: number }> = [
    { x: -4.8, z: -1.2, w: 3.4, h: 1.7, d: 1.7, rotY: 0.32 }, // Mechanical / Library wing
    { x: -5.4, z: 1.8, w: 2.8, h: 1.45, d: 1.5, rotY: 0.18 }, // Civil / EEE wing
    { x: 4.8, z: -1.2, w: 3.4, h: 1.7, d: 1.7, rotY: -0.32 }, // Mechatronics / CSE wing
    { x: 5.2, z: 1.8, w: 2.6, h: 1.45, d: 1.4, rotY: -0.2 }, // AI Dept wing
    { x: -3.2, z: -4.4, w: 2.8, h: 1.6, d: 1.5, rotY: 0.15 }, // Hostels & Library upper block
    { x: 3.4, z: -4.4, w: 2.4, h: 1.5, d: 1.5, rotY: -0.15 }, // Data Centre block
  ];
  for (const w of wings) {
    const wg = new THREE.Group();
    wg.position.set(w.x, 0, w.z);
    wg.rotation.y = w.rotY;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), mats.whiteWall);
    b.position.y = w.h / 2;
    b.castShadow = true;
    b.receiveShadow = true;
    wg.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w.w, w.d) * 0.68, 0.72, 4), mats.terracottaRoof);
    r.rotation.y = Math.PI / 4;
    r.scale.set(w.w / Math.max(w.w, w.d), 1, w.d / Math.max(w.w, w.d));
    r.position.y = w.h + 0.34;
    r.castShadow = true;
    wg.add(r);
    jec.add(wg);
  }
}

/**
 * Procedural CanvasTextures for the real-life Huggamug Cafe (front & corner views).
 */
function createStoneTileGrassJointTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Lush grass base for joints
  ctx.fillStyle = '#3f6c28';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle grass grain
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 148, 52, 0.35)' : 'rgba(32, 58, 18, 0.35)';
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 6, 4);
  }
  // Rectangular grey paved stone slabs with crisp grass joints
  const rows = 4;
  const cols = 4;
  const pad = 12;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const rx = col * cw + xOff + pad * 0.5;
      const ry = r * ch + pad * 0.5;
      const rw = cw - pad;
      const rh = ch - pad;
      const shade = 140 + ((r * 7 + col * 11) % 18);
      ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 6})`;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(72, 70, 64, 0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.4);
  return tex;
}

function createDarkStoneCounterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#555860');
  grad.addColorStop(0.5, '#464950');
  grad.addColorStop(1, '#393c42');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle natural stone mottling
  for (let i = 0; i < 360; i++) {
    const x = (i * 59) % 256;
    const y = (i * 103) % 256;
    const r = 4 + (i % 14);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle horizontal stone panel seam
  ctx.strokeStyle = 'rgba(24, 26, 30, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function drawWoodPlankBg(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#724424');
  grad.addColorStop(0.5, '#60351a');
  grad.addColorStop(1, '#522c14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Horizontal wood grain streaks
  for (let y = 0; y < h; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255, 200, 140, 0.06)' : 'rgba(24, 10, 4, 0.09)';
    ctx.fillRect(0, y, w, 3);
  }
  ctx.strokeStyle = 'rgba(28, 14, 6, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

function createHuggamugFrontSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  drawWoodPlankBg(ctx, 512, 192);

  ctx.fillStyle = '#fff6e8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText('HUGGA', 256, 68);
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText('MUG', 208, 134);
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('Caffe', 338, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHuggamugCornerLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  drawWoodPlankBg(ctx, 256, 192);

  // White mug silhouette with two warm-wood hugging hands (matching image_2.png)
  ctx.fillStyle = '#f8f2e6';
  ctx.beginPath();
  ctx.roundRect(72, 42, 92, 106, [8, 8, 36, 36]);
  ctx.fill();
  // Mug handle on right
  ctx.strokeStyle = '#f8f2e6';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(166, 92, 22, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  // Two stylized hugging hands across the mug in warm wood tone
  ctx.fillStyle = '#5c3318';
  ctx.beginPath();
  ctx.roundRect(96, 76, 52, 18, 9);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(82, 104, 48, 16, 8);
  ctx.fill();
  // Fingers hints
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(138, 72 + i * 7, 14, 4);
    ctx.fillRect(72, 102 + i * 6, 14, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHuggamugMenuBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d4d8df';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.fillStyle = '#ffe599';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HUGGA MUG MENU', 128, 34);

  ctx.fillStyle = '#eef2f8';
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  const leftItems = ['Lemon Tea ..... 15', 'Mint Lemon .... 20', 'Ginger Tea .... 20', 'Honey Lemon ... 25', 'Black Coffee .. 15', 'Cold Coffee ... 50'];
  const rightItems = ['Lime Juice .... 25', 'Bun Maska ..... 30', 'Veg Sandwich .. 55', 'French Fries .. 60', 'Egg Puffs ..... 25', 'Special Tea ... 25'];
  leftItems.forEach((it, i) => ctx.fillText(it, 18, 66 + i * 28));
  rightItems.forEach((it, i) => ctx.fillText(it, 134, 66 + i * 28));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Precinct 2: GEC Thrissur (Government Engineering College, Thrissur, Kerala)
 * Faithfully reflects GEC_Thrissur_Campus_Map.png:
 *   - Main Building with terracotta roofs beside the oval GECT Main Ground & Small Ground
 *   - Iconic red-and-white parabolic Entrance Arch & red-and-yellow Main Building facade
 *   - Civil Workshop/Dept, Mechanical Workshop/Dept, Chemical Engineering, Production/CSE/ECE Depts,
 *     Architecture Block, PG Block along the campus road network
 *   - Men's Hostel Area & Mess, Staff Quarters Areas 1-4, Ladies Hostel Area & Mess,
 *     Government Dispensary, and College Canteen surrounded by lush Kerala vegetation.
 */
function buildGecThrissurPrecinct(
  parent: THREE.Group,
  mats: {
    whiteWall: THREE.MeshStandardMaterial;
    terracottaRoof: THREE.MeshStandardMaterial;
    windowGlass: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
    grassLawn: THREE.MeshStandardMaterial;
  }
): void {
  const gec = new THREE.Group();
  gec.position.set(12.4, 2.95, -7.8);
  parent.add(gec);

  const gecRedMat = new THREE.MeshStandardMaterial({ color: 0xb93828, roughness: 0.52 });
  const gecYellowMat = new THREE.MeshStandardMaterial({ color: 0xefd074, roughness: 0.55 });
  const gecGreyStone = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b8a34, roughness: 0.8 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x4d525c, roughness: 0.86 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0xcab68a, roughness: 0.85 });
  const brightGrassMat = new THREE.MeshStandardMaterial({ color: 0x67b546, roughness: 0.84 });
  const hostelWallMat = new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.62 });
  const quartersRoofMat = new THREE.MeshStandardMaterial({ color: 0xb08a72, roughness: 0.68 });
  const treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2a7a30, roughness: 0.84 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.85 });

  // 1. Campus Road Network (Perimeter Loop + Internal Cross Roads matching sketch)
  const addRoad = (x: number, z: number, w: number, d: number) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), roadMat);
    r.position.set(x, 0.03, z);
    r.receiveShadow = true;
    gec.add(r);
  };
  // Perimeter loop road
  addRoad(0.0, -3.55, 12.6, 0.42); // North perimeter road
  addRoad(0.0, 3.45, 12.6, 0.42);  // South perimeter road
  addRoad(-6.1, -0.05, 0.42, 7.2); // West perimeter road
  addRoad(6.1, -0.05, 0.42, 7.2);  // East perimeter road
  // Internal N-S and E-W roads
  addRoad(-4.25, -0.05, 0.32, 6.8); // Between Canteen/Small Ground and Civil/Main Building
  addRoad(-1.35, -0.05, 0.32, 6.8); // Between Main Building/Mech and GECT Main Ground
  addRoad(2.95, -0.05, 0.30, 6.8);  // East of Men's Hostel / Architecture Block
  addRoad(4.75, -0.05, 0.30, 6.8);  // West of Ladies Hostel & Govt Dispensary
  addRoad(-3.75, -1.75, 4.8, 0.28); // Between Workshops (north) and Civil/Mech (mid)
  addRoad(-0.6, -1.0, 6.8, 0.26);   // South of Production/CSE/ECE & north of Main Ground/Hostel
  addRoad(3.85, 0.95, 1.9, 0.24);   // Winding road through Staff Quarters Areas 1-3

  // 2. GECT Main Ground (Large Oval Green Field + Track beside Main Building)
  const mainTrack = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.40, 0.05, 28), trackMat);
  mainTrack.scale.set(0.95, 1, 1.48);
  mainTrack.position.set(0.0, 0.03, 0.95);
  mainTrack.receiveShadow = true;
  gec.add(mainTrack);

  const mainField = new THREE.Mesh(new THREE.CylinderGeometry(1.20, 1.22, 0.07, 28), brightGrassMat);
  mainField.scale.set(0.94, 1, 1.46);
  mainField.position.set(0.0, 0.04, 0.95);
  mainField.receiveShadow = true;
  gec.add(mainField);

  // 3. Small Ground (South-West Rectangular Open Field)
  const smallGround = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 2.25), brightGrassMat);
  smallGround.position.set(-5.18, 0.04, 1.95);
  smallGround.receiveShadow = true;
  gec.add(smallGround);

  // 4. MAIN BUILDING (Terracotta Roofs + Signature Red-and-Yellow Gridded Facade + Iconic Parabolic Arch)
  const mb = new THREE.Group();
  mb.position.set(-2.8, 0, 1.15);
  gec.add(mb);

  const mainW = 2.35;
  const mainH = 1.65;
  const mainD = 1.05;
  const mainCore = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), gecYellowMat);
  mainCore.position.set(0, mainH / 2, 0);
  mainCore.castShadow = true;
  mainCore.receiveShadow = true;
  mb.add(mainCore);

  // Side terracotta-roofed wings forming the classic Main Building footprint
  for (const sx of [-0.95, 0.95]) {
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.35, 1.55), mats.whiteWall);
    sideWing.position.set(sx, 0.68, -0.15);
    sideWing.castShadow = true;
    mb.add(sideWing);
    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.42, 4), mats.terracottaRoof);
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(0.55, 1, 1.35);
    wingRoof.position.set(sx, 1.55, -0.15);
    mb.add(wingRoof);
  }

  // Pitched terracotta roof over the Main Building
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.52, 4), mats.terracottaRoof);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.25, 1, 0.62);
  mainRoof.position.set(0, mainH + 0.25, 0);
  mainRoof.castShadow = true;
  mb.add(mainRoof);

  // Signature red-and-yellow front facade grid
  const winBackdrop = new THREE.Mesh(new THREE.BoxGeometry(mainW - 0.16, mainH - 0.3, 0.06), mats.windowGlass);
  winBackdrop.position.set(0, mainH / 2 + 0.05, mainD / 2 + 0.01);
  mb.add(winBackdrop);
  for (let fl = 0; fl < 3; fl++) {
    const redBand = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.06, 0.08, 0.1), gecRedMat);
    redBand.position.set(0, 0.4 + fl * 0.42, mainD / 2 + 0.04);
    mb.add(redBand);
  }
  for (let col = -4; col <= 4; col++) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, mainH - 0.15, 0.12), gecRedMat);
    mullion.position.set(col * 0.26, mainH / 2 + 0.04, mainD / 2 + 0.05);
    mb.add(mullion);
  }

  // ICONIC GEC THRISSUR PARABOLIC ENTRANCE ARCH in front of Main Building
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, 1.15);
  mb.add(archGroup);

  const titleWall = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.22, 0.44), gecYellowMat);
  titleWall.position.set(0, 0.61, -0.18);
  titleWall.castShadow = true;
  archGroup.add(titleWall);

  for (const sx of [-0.92, 0.92]) {
    const stonePier = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.88, 0.48), gecGreyStone);
    stonePier.position.set(sx, 0.44, -0.14);
    archGroup.add(stonePier);
  }

  const gecSignTex = createSignCanvasTexture(
    ['GOVT. ENGINEERING COLLEGE', 'THRISSUR'],
    '#f2d57c',
    '#e4c262',
    '#b93828',
    '#2a1a10',
    512,
    128
  );
  const gecSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 0.36),
    new THREE.MeshStandardMaterial({ map: gecSignTex, roughness: 0.45 })
  );
  gecSign.position.set(0, 1.02, 0.06);
  archGroup.add(gecSign);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.68), gecRedMat);
  canopy.position.set(0, 0.72, 0.18);
  archGroup.add(canopy);

  const outerArch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 10, 22, Math.PI), gecRedMat);
  outerArch.position.set(0, 0.08, 0.48);
  archGroup.add(outerArch);
  const innerWhiteArch = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 10, 22, Math.PI), mats.whiteWall);
  innerWhiteArch.position.set(0, 0.08, 0.49);
  archGroup.add(innerWhiteArch);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, 1.45, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6e8ee, metalness: 0.6, roughness: 0.3 })
  );
  pole.position.set(0, 0.72, 0.85);
  archGroup.add(pole);

  // Manicured front hedges beside the entrance
  for (const hx of [-0.95, 0.95]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.55), hedgeMat);
    hedge.position.set(hx, 0.12, 0.78);
    archGroup.add(hedge);
  }

  // Helper to place pitched terracotta-roofed academic / hostel / quarters blocks
  const addCampusBlock = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    pitched = true
  ) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    gec.add(b);
    if (pitched) {
      const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 0.34, 4), roofMat);
      r.rotation.y = Math.PI / 4;
      r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      r.position.set(x, h + 0.16, z);
      r.castShadow = true;
      gec.add(r);
    } else {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.12), roofMat);
      r.position.set(x, h + 0.07, z);
      gec.add(r);
    }
  };

  // 5. Academic Department Blocks along the Campus Road Network (matching sketch positions!)
  // Far West: Hugga Mug Cafe corner stall & College Canteen
  addCampusBlock(-5.18, -2.55, 1.15, 0.68, 0.95, hostelWallMat, mats.terracottaRoof, false); // Hugga Mug campus corner
  addCampusBlock(-5.18, -0.75, 1.15, 0.78, 1.05, hostelWallMat, mats.terracottaRoof, true);  // College Canteen

  // North-West Academic Row: Civil Workshop / Civil Engg, Mechanical Workshop, Chemical Engg
  addCampusBlock(-3.45, -2.62, 1.35, 0.92, 1.05, mats.whiteWall, mats.terracottaRoof, true); // Civil Workshop
  addCampusBlock(-2.05, -2.62, 1.15, 0.92, 1.05, mats.whiteWall, mats.terracottaRoof, true); // Mechanical Workshop
  addCampusBlock(-0.55, -2.62, 1.25, 1.08, 1.10, mats.whiteWall, gecRedMat, true);           // Chemical Engg Dept

  // Mid-West Academic Row: Civil Engineering & Mechanical Engineering
  addCampusBlock(-3.45, -0.95, 1.30, 0.98, 0.95, mats.whiteWall, mats.terracottaRoof, true); // Civil Engineering
  addCampusBlock(-2.05, -0.95, 1.20, 0.98, 0.95, mats.whiteWall, mats.terracottaRoof, true); // Mechanical Engineering

  // North-Central Row above GECT Main Ground: Production Dept, CSE Dept, ECE Dept (Priority)
  addCampusBlock(0.55, -1.75, 0.74, 0.96, 0.85, mats.whiteWall, mats.terracottaRoof, true);  // Production Dept
  addCampusBlock(1.42, -1.75, 0.74, 1.02, 0.85, mats.whiteWall, mats.terracottaRoof, true);  // CSE Dept
  addCampusBlock(2.28, -1.75, 0.78, 1.12, 0.88, gecYellowMat, gecRedMat, true);              // ECE Dept (Priority)

  // East-Central Academic Blocks: Architecture Block & PG Block
  addCampusBlock(2.25, -0.25, 0.98, 0.98, 0.78, mats.whiteWall, mats.terracottaRoof, true);  // Architecture Block
  addCampusBlock(3.52, -0.25, 0.82, 1.04, 0.78, mats.whiteWall, mats.terracottaRoof, true);  // PG Block

  // 6. Hostels, Staff Quarters & Facilities (East Half of Campus matching sketch!)
  // Men's Hostel Area & Men's Hostel Mess (east of GECT Main Ground)
  addCampusBlock(1.65, 0.95, 1.10, 0.92, 0.78, hostelWallMat, mats.terracottaRoof, true);    // Men's Hostel North
  addCampusBlock(2.35, 1.65, 0.92, 0.88, 0.68, hostelWallMat, mats.terracottaRoof, true);    // Men's Hostel East
  addCampusBlock(1.85, 2.45, 0.96, 0.78, 0.66, hostelWallMat, quartersRoofMat, true);        // Men's Hostel Mess

  // Staff Quarters Areas 1, 2, 3, 4 (clustered cottages in lush eastern groves)
  addCampusBlock(4.15, -2.45, 0.72, 0.64, 0.62, hostelWallMat, quartersRoofMat, true);       // Staff Quarters Area 4
  addCampusBlock(5.05, -2.25, 0.62, 0.58, 0.56, hostelWallMat, quartersRoofMat, true);       // Staff Quarters Area 4b
  addCampusBlock(3.72, 1.05, 0.74, 0.64, 0.60, hostelWallMat, quartersRoofMat, true);        // Staff Quarters Area 1
  addCampusBlock(4.02, 2.55, 0.78, 0.64, 0.60, hostelWallMat, quartersRoofMat, true);        // Staff Quarters Area 2
  addCampusBlock(4.42, 0.25, 0.68, 0.62, 0.58, hostelWallMat, quartersRoofMat, true);        // Staff Quarters Area 3

  // Ladies Hostel Area & Mess (Far East terracotta-roofed hostel cluster)
  addCampusBlock(5.45, -0.75, 0.82, 0.98, 1.35, hostelWallMat, mats.terracottaRoof, true);   // Ladies Hostel Main
  addCampusBlock(5.38, 0.45, 0.72, 0.78, 0.72, hostelWallMat, mats.terracottaRoof, true);    // Ladies Hostel Mess

  // Government Dispensary (Far South-East Corner)
  addCampusBlock(5.42, 2.38, 0.95, 0.76, 0.82, hostelWallMat, mats.terracottaRoof, true);    // Government Dispensary

  // 7. Lush Green Campus Trees tucked between blocks (matching the vegetated campus sketch)
  const treeCoords: Array<[number, number, number]> = [
    [-5.3, 0.45, 0.55], [-3.8, 0.15, 0.52], [-1.8, 2.65, 0.55], [1.2, -0.55, 0.58],
    [1.3, 2.75, 0.56], [2.7, -2.75, 0.62], [3.5, -2.75, 0.60], [3.3, 0.55, 0.55],
    [3.4, 2.15, 0.56], [4.5, -1.25, 0.55], [4.5, 1.55, 0.55], [5.4, 1.35, 0.52],
    [0.8, -2.75, 0.58], [1.8, -2.75, 0.60], [-4.5, 2.85, 0.50],
  ];
  for (const [tx, tz, ts] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * ts, 0.07 * ts, 0.42 * ts, 6), treeTrunkMat);
    trunk.position.set(tx, 0.21 * ts, tz);
    gec.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.36 * ts, 8, 6), treeFoliageMat);
    crown.scale.set(1.1, 0.85, 1.1);
    crown.position.set(tx, 0.52 * ts, tz);
    crown.castShadow = true;
    gec.add(crown);
  }
}

/**
 * Precinct 3: Rapid Tech Robotics & Embedded Systems Project Centre (Thrissur, Kerala)
 * Appropriately scaled 2-story practical modern project centre (NOT a giant sci-fi factory),
 * matching Max_a___SISHNA-WORLD___MAS__7_.png.
 */
function buildRapidTechPrecinct(
  parent: THREE.Group,
  mats: {
    whiteWall: THREE.MeshStandardMaterial;
    windowGlass: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
    darkTrim: THREE.MeshStandardMaterial;
  }
): void {
  const rt = new THREE.Group();
  rt.position.set(-11.8, 2.22, 8.6);
  parent.add(rt);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.62 });
  const warmAccentMat = new THREE.MeshStandardMaterial({ color: 0xd2a878, roughness: 0.58 });
  const blueGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e94,
    roughness: 0.18,
    metalness: 0.45,
    emissive: 0x1a3e58,
    emissiveIntensity: 0.35,
  });

  // Ground courtyard & neat concrete parking apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 7.6), mats.stoneMat);
  apron.position.set(0, 0.06, 0.4);
  apron.receiveShadow = true;
  rt.add(apron);

  // Main 2-story L-shaped Project Centre building
  const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.55, 3.2), concreteMat);
  mainBlock.position.set(-0.4, 1.32, -1.0);
  mainBlock.castShadow = true;
  mainBlock.receiveShadow = true;
  rt.add(mainBlock);

  // Left Project Lab & Workshop wing (glass curtain wall)
  const labWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 3.8), concreteMat);
  labWing.position.set(-3.4, 1.22, 0.6);
  labWing.castShadow = true;
  rt.add(labWing);

  const labGlass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 0.1), blueGlassMat);
  labGlass.position.set(-3.4, 1.18, 2.52);
  rt.add(labGlass);

  // Right Prototype & Demo wing
  const protoWing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.25, 2.8), concreteMat);
  protoWing.position.set(3.2, 1.16, -0.4);
  protoWing.castShadow = true;
  rt.add(protoWing);

  // Vertical glass bay windows on right wing
  for (const wx of [2.5, 3.2, 3.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.75, 0.1), blueGlassMat);
    win.position.set(wx, 1.15, 1.02);
    rt.add(win);
  }

  // Warm timber entrance canopy
  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.1), warmAccentMat);
  entryCanopy.position.set(0.4, 1.25, 1.05);
  rt.add(entryCanopy);
  const entryGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 0.1), blueGlassMat);
  entryGlass.position.set(0.4, 0.64, 0.64);
  rt.add(entryGlass);

  // Crisp "RAPID TECH" Signage on main concrete fascia
  const rtSignTex = createSignCanvasTexture(
    ['RAPID TECH', 'ROBOTICS · EMBEDDED SYSTEMS'],
    '#f4f6fa',
    '#e2e8f0',
    '#2a76b8',
    '#163b64',
    512,
    144
  );
  const rtSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.05),
    new THREE.MeshStandardMaterial({ map: rtSignTex, roughness: 0.4 })
  );
  rtSign.position.set(0.2, 1.92, 0.64);
  rt.add(rtSign);

  // Parked cars in front lot (practical everyday scale)
  const carColors = [0xd8dce2, 0x3b4858, 0xb84038];
  carColors.forEach((col, i) => {
    const car = new THREE.Group();
    car.position.set(1.2 + i * 1.45, 0.14, 2.75);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.28, 1.25),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.35 })
    );
    body.position.y = 0.18;
    car.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.66), mats.windowGlass);
    cabin.position.set(0, 0.40, -0.05);
    car.add(cabin);
    rt.add(car);
  });
}

/**
 * Precinct 4: Huggamug Cafe (Kerala)
 * Faithfully matches the real-life evening open-air cafe photos (front & corner views):
 *   - Corner kiosk/counter with glossy white canopy overhang & warm LED strip under eaves
 *   - Dark grey stone-textured lower counter + black granite counter top
 *   - Warm wood-panelled front sign ("HUGGA MUG Caffe") & corner hand-holding-mug icon
 *   - White-framed glass serving windows on the left corner, open serving counter & menu board inside
 *   - Overhead canopy of warm golden string lights (fairy lights) criss-crossing above the patio
 *   - Subtle festive red/gold hanging accents along the awning
 *   - Outdoor seating with dark-frame wooden benches & tables on paved stone tiles with grass joints
 */
function buildHuggamugPrecinct(
  parent: THREE.Group,
  mats: {
    woodMat: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
    warmGlow: THREE.MeshStandardMaterial;
    darkTrim: THREE.MeshStandardMaterial;
  }
): void {
  const hm = new THREE.Group();
  hm.position.set(11.6, 2.22, 8.6);
  parent.add(hm);

  const stoneTileTex = createStoneTileGrassJointTexture();
  const darkStoneTex = createDarkStoneCounterTexture();
  const frontSignTex = createHuggamugFrontSignTexture();
  const cornerLogoTex = createHuggamugCornerLogoTexture();
  const menuBoardTex = createHuggamugMenuBoardTexture();

  const patioTileMat = new THREE.MeshStandardMaterial({ map: stoneTileTex, roughness: 0.82 });
  const darkCounterMat = new THREE.MeshStandardMaterial({ map: darkStoneTex, roughness: 0.72 });
  const graniteTopMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.24, metalness: 0.25 });
  const whiteCanopyMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f8, roughness: 0.22, metalness: 0.14 });
  const whiteFrameMat = new THREE.MeshStandardMaterial({ color: 0xf6f7fa, roughness: 0.35 });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5ef,
    emissive: 0xfff0d4,
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });
  const clearWindowMat = new THREE.MeshStandardMaterial({
    color: 0xd8ecff,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.42,
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e8,
    emissive: 0xffe4a8,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const warmBenchWoodMat = new THREE.MeshStandardMaterial({ color: 0x9c6538, roughness: 0.65 });
  const metalFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.42, metalness: 0.55 });
  const festiveRedMat = new THREE.MeshStandardMaterial({
    color: 0xc91e28,
    emissive: 0x5c0a10,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.3,
  });
  const festiveGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf5c84c,
    emissive: 0x8a5d10,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.65,
  });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f7d2e, roughness: 0.82 });

  // 1. Paved Stone Tiles with Grass Joints Outdoor Patio Deck
  const patio = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 7.6), patioTileMat);
  patio.position.set(0, 0.06, 0.4);
  patio.receiveShadow = true;
  hm.add(patio);

  // 2. Corner Kiosk / Counter Structure (positioned back-right/center facing +Z and -X corner)
  const kiosk = new THREE.Group();
  kiosk.position.set(0.65, 0.12, -1.55);
  hm.add(kiosk);

  // Bright white-tiled interior back & right walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.35, 0.22), interiorWallMat);
  backWall.position.set(0, 1.18, -1.45);
  backWall.castShadow = true;
  kiosk.add(backWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.35, 2.95), interiorWallMat);
  rightWall.position.set(2.45, 1.18, -0.05);
  rightWall.castShadow = true;
  kiosk.add(rightWall);

  // Interior floor & warm overhead counter glow
  const kFloor = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.06, 2.8), mats.stoneMat);
  kFloor.position.set(0, 0.03, -0.05);
  kiosk.add(kFloor);
  addWarmGlowBox(kiosk, 4.4, 0.08, 2.2, 0.0, 2.28, -0.1, 0xfff0cc);

  // Black menu board mounted on interior back wall (visible through open counter)
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.12),
    new THREE.MeshStandardMaterial({ map: menuBoardTex, roughness: 0.45 })
  );
  menuBoard.position.set(0.45, 1.56, -1.32);
  kiosk.add(menuBoard);

  // Stainless steel kettle / tea urn & water purifier inside counter
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.72, roughness: 0.25 });
  const teaUrn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.42, 12), steelMat);
  teaUrn.position.set(-1.35, 1.12, 0.82);
  kiosk.add(teaUrn);
  const purifier = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.44, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x3b8ed4, roughness: 0.35 })
  );
  purifier.position.set(-0.75, 1.48, -1.25);
  kiosk.add(purifier);
  // Display case on right side of counter
  const displayCase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.58), clearWindowMat);
  displayCase.position.set(1.65, 1.18, 0.92);
  kiosk.add(displayCase);

  // Dark grey stone-textured lower counter (Front +Z and Left -X corner wrap)
  const frontCounterBase = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.92, 0.58), darkCounterMat);
  frontCounterBase.position.set(0.02, 0.46, 1.12);
  frontCounterBase.castShadow = true;
  frontCounterBase.receiveShadow = true;
  kiosk.add(frontCounterBase);

  const leftCounterBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, 2.75), darkCounterMat);
  leftCounterBase.position.set(-2.22, 0.46, 0.04);
  leftCounterBase.castShadow = true;
  leftCounterBase.receiveShadow = true;
  kiosk.add(leftCounterBase);

  // Sleek black granite counter tops
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.07, 0.68), graniteTopMat);
  frontTop.position.set(0.02, 0.95, 1.12);
  kiosk.add(frontTop);
  const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 2.86), graniteTopMat);
  leftTop.position.set(-2.22, 0.95, 0.04);
  kiosk.add(leftTop);

  // Warm wood-panelled front sign ("HUGGA MUG Caffe") mounted on front dark stone counter
  const frontWoodSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.52, 0.06),
    new THREE.MeshStandardMaterial({ map: frontSignTex, roughness: 0.52 })
  );
  frontWoodSign.position.set(-0.92, 0.54, 1.43);
  kiosk.add(frontWoodSign);

  // Warm wood-panelled corner logo (hand-holding-mug icon) on left side of corner counter
  const cornerLogoSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.52, 1.05),
    new THREE.MeshStandardMaterial({ map: cornerLogoTex, roughness: 0.52 })
  );
  cornerLogoSign.position.set(-2.53, 0.54, 0.88);
  kiosk.add(cornerLogoSign);

  // Corner dark structural post & front counter posts
  for (const [px, pz] of [[-2.36, 1.32], [0.55, 1.32], [2.42, 1.32]] as Array<[number, number]>) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.38, 0.11), metalFrameMat);
    post.position.set(px, 1.65, pz);
    kiosk.add(post);
  }

  // White-framed glass serving windows on the left corner side (-X, matching image_2.png)
  const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.24, 2.48), clearWindowMat);
  winGlass.position.set(-2.36, 1.62, -0.05);
  kiosk.add(winGlass);
  // White horizontal top/bottom window frame rails
  for (const wy of [1.02, 2.24]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 2.58), whiteFrameMat);
    rail.position.set(-2.36, wy, -0.05);
    kiosk.add(rail);
  }
  // White vertical window mullions
  for (const wz of [-1.28, -0.42, 0.44, 1.22]) {
    const mul = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.26, 0.08), whiteFrameMat);
    mul.position.set(-2.36, 1.63, wz);
    kiosk.add(mul);
  }

  // Glossy White Overhanging Canopy Fascia (wrapping front & corner, matching both photos!)
  const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.72, 3.85), whiteCanopyMat);
  canopyFascia.position.set(-0.08, 2.66, 0.05);
  canopyFascia.castShadow = true;
  canopyFascia.receiveShadow = true;
  kiosk.add(canopyFascia);

  // Bright warm-white LED strip light bars along the underside perimeter of the white canopy
  const frontLed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.05, 0.07), ledStripMat);
  frontLed.position.set(-0.08, 2.29, 1.88);
  kiosk.add(frontLed);
  const leftLed = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 3.65), ledStripMat);
  leftLed.position.set(-3.04, 2.29, 0.05);
  kiosk.add(leftLed);

  // Subtle Festive Red & Gold Hanging Accents along the awning edge (matching image.png & image_2.png)
  for (let i = 0; i < 9; i++) {
    const fx = -2.65 + i * 0.65;
    const tasselH = 0.28 + (i % 3) * 0.1;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, tasselH, 7), festiveRedMat);
    tassel.position.set(fx, 2.26 - tasselH / 2, 1.86);
    kiosk.add(tassel);
    if (i % 2 === 0) {
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 8), festiveGoldMat);
      bell.position.set(fx + 0.26, 2.12, 1.86);
      kiosk.add(bell);
    }
  }
  for (let i = 0; i < 4; i++) {
    const fz = -1.1 + i * 0.85;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 7), festiveRedMat);
    tassel.position.set(-3.02, 2.09, fz);
    kiosk.add(tassel);
  }

  // 3. Overhead Canopy of Warm Golden String Lights (Fairy Lights) criss-crossing above the patio
  const poleCoords: Array<[number, number]> = [
    [-4.65, -2.5],
    [-4.65, 3.65],
    [4.65, 3.65],
    [4.65, -2.5],
  ];
  for (const [px, pz] of poleCoords) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.55, 8), metalFrameMat);
    p.position.set(px, 1.88, pz);
    hm.add(p);
  }

  const wirePositions: number[] = [];
  const bulbMatrices: THREE.Matrix4[] = [];
  const dummyMat = new THREE.Matrix4();
  const strandCount = 8;
  const bulbsPerStrand = 11;

  // Parallel & criss-crossing overhead golden fairy light strands spanning the outdoor seating
  for (let s = 0; s < strandCount; s++) {
    const t = s / (strandCount - 1);
    const startX = -4.55;
    const endX = 4.55;
    const startZ = -1.8 + t * 5.2;
    const endZ = -0.9 + t * 4.5;
    const startY = 3.55;
    const endY = 3.25;
    for (let b = 0; b < bulbsPerStrand; b++) {
      const u = b / (bulbsPerStrand - 1);
      const bx = THREE.MathUtils.lerp(startX, endX, u);
      const bz = THREE.MathUtils.lerp(startZ, endZ, u);
      const sag = Math.sin(u * Math.PI) * 0.24;
      const by = THREE.MathUtils.lerp(startY, endY, u) - sag;
      if (b > 0) {
        const pu = (b - 1) / (bulbsPerStrand - 1);
        const px = THREE.MathUtils.lerp(startX, endX, pu);
        const pz = THREE.MathUtils.lerp(startZ, endZ, pu);
        const py = THREE.MathUtils.lerp(startY, endY, pu) - Math.sin(pu * Math.PI) * 0.24;
        wirePositions.push(px, py, pz, bx, by, bz);
      }
      dummyMat.makeTranslation(bx, by - 0.03, bz);
      bulbMatrices.push(dummyMat.clone());
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
  const wires = new THREE.LineSegments(
    wireGeo,
    new THREE.LineBasicMaterial({ color: 0x26221e, transparent: true, opacity: 0.72 })
  );
  hm.add(wires);

  const bulbGeo = new THREE.SphereGeometry(0.048, 6, 6);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffa832,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbMatrices.length);
  bulbMatrices.forEach((m, idx) => bulbsInst.setMatrixAt(idx, m));
  bulbsInst.instanceMatrix.needsUpdate = true;
  hm.add(bulbsInst);

  // 4. Outdoor Seating: Dark-Frame Wooden Benches & Tables (matching image.png!)
  const addBenchTableSet = (tx: number, tz: number, rotY = 0) => {
    const set = new THREE.Group();
    set.position.set(tx, 0.12, tz);
    set.rotation.y = rotY;

    // Rectangular dark-frame table
    const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.78), metalFrameMat);
    tblTop.position.y = 0.62;
    tblTop.castShadow = true;
    tblTop.receiveShadow = true;
    set.add(tblTop);
    for (const lx of [-0.58, 0.58]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.60, 0.66), metalFrameMat);
      leg.position.set(lx, 0.30, 0);
      set.add(leg);
    }

    // Two steaming golden lemon tea cups on the table
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xd4961c,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    for (const [cx, cz] of [[-0.28, 0.12], [0.24, -0.10]] as Array<[number, number]>) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 8), cupMat);
      cup.position.set(cx, 0.70, cz);
      set.add(cup);
    }

    // Matching dark-frame wooden benches on front and back sides
    for (const bz of [-0.66, 0.66]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.32), warmBenchWoodMat);
      seat.position.set(0, 0.38, bz);
      seat.castShadow = true;
      seat.receiveShadow = true;
      set.add(seat);
      for (const lx of [-0.56, 0.56]) {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.28), metalFrameMat);
        bLeg.position.set(lx, 0.18, bz);
        set.add(bLeg);
      }
    }

    hm.add(set);
  };

  addBenchTableSet(-2.6, 1.55, 0.06);
  addBenchTableSet(-0.2, 2.05, 0.0);
  addBenchTableSet(2.25, 1.85, -0.05);

  // Potted green bushes along the left corner of the cafe (matching image.png & image_2.png)
  for (const [bx, bz] of [[-2.4, -0.45], [-3.2, -0.25], [-4.1, 0.35], [-4.2, 1.65]] as Array<[number, number]>) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 7), bushMat);
    bush.scale.set(1.05, 0.9, 1.05);
    bush.position.set(bx, 0.48, bz);
    bush.castShadow = true;
    hm.add(bush);
  }

  // Signature "Lemon Tea Better Ideas" freestanding board near front corner
  const teaSignTex = createSignCanvasTexture(
    ['LEMON TEA', 'BETTER IDEAS'],
    '#26201c',
    '#161210',
    '#ffe066',
    '#ffe89a',
    256,
    192
  );
  const teaBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.84, 0.12),
    new THREE.MeshStandardMaterial({ map: teaSignTex, roughness: 0.45 })
  );
  teaBoard.position.set(3.85, 0.56, 3.05);
  teaBoard.rotation.y = -0.24;
  hm.add(teaBoard);
}

export function buildAswinsSpecialSurpriseWorldMap(
  textures: AswinsSpecialSurpriseTextures
): WorldMapSceneHandle {
  const group = new THREE.Group();
  group.name = 'aswins_special_surprise_world_map';

  const glowSpriteTex = createSoftGlowSpriteTexture();

  // 1. Warm Golden-Afternoon Kerala Sky Dome
  const skyDome = createGoldenKeralaSkyDome();
  group.add(skyDome);

  // 2. Surrounding Turquoise Coastal Sea & River Water Plane
  const oceanMat = createRealisticOceanShader([
    { x: 0, z: 0, r: 22.0 },
    { x: -12, z: -8, r: 9.5 },
    { x: 12, z: -8, r: 9.5 },
    { x: -12, z: 8, r: 8.5 },
    { x: 12, z: 8, r: 8.5 },
  ]);
  oceanMat.uniforms.uDeepColor.value.setHex(0x0b4c7a);
  oceanMat.uniforms.uMidColor.value.setHex(0x1680ad);
  oceanMat.uniforms.uLagoonColor.value.setHex(0x3ad8e6);
  oceanMat.uniforms.uHorizonColor.value.setHex(0x7cb4d4);
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340, 88, 88), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0.0;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // Central freshwater river strip flowing down the valley (y = 0.65)
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x269ec4,
    roughness: 0.16,
    metalness: 0.25,
    emissive: 0x0b3a52,
    emissiveIntensity: 0.25,
  });
  const riverRibbon = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 34, 8, 36), riverMat);
  riverRibbon.rotation.x = -Math.PI / 2;
  const rPos = riverRibbon.geometry.attributes.position as THREE.BufferAttribute;
  if (rPos) {
    for (let i = 0; i < rPos.count; i++) {
      const lx = rPos.getX(i);
      const lz = rPos.getZ(i);
      rPos.setX(i, lx + getRiverCenterX(lz));
    }
    riverRibbon.geometry.computeVertexNormals();
  }
  riverRibbon.position.set(0, 0.72, -1.5);
  group.add(riverRibbon);

  // 3. Sculpted Lush Kerala Terrain Mesh
  const segX = 112;
  const segZ = 96;
  const terrainW = 60;
  const terrainD = 50;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vColors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x2f7d32);
  const cLawn = new THREE.Color(0x52a644);
  const cCliff = new THREE.Color(0x6e6256);
  const cRoad = new THREE.Color(0x464a54);
  const cRiverBed = new THREE.Color(0x2d6b7a);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = sampleAswinHeight(x, z);
    posAttr.setY(i, h.y);

    if (h.mask < 0.06) {
      cTmp.copy(cCliff);
    } else if (h.isRiver) {
      cTmp.copy(cRiverBed);
    } else if (h.isRoad) {
      cTmp.copy(cRoad);
    } else {
      const blend = smoothstep(0.12, 0.4, h.mask) * (0.5 + 0.5 * hashNoise(x * 0.28, z * 0.28));
      cTmp.copy(cGrass).lerp(cLawn, blend);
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

  // Shared Materials
  const whiteWall = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.48, metalness: 0.04 });
  const terracottaRoof = new THREE.MeshStandardMaterial({ color: 0xc24c2e, roughness: 0.62, metalness: 0.06 });
  const windowGlass = new THREE.MeshStandardMaterial({ color: 0x26384c, roughness: 0.22, metalness: 0.42 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.cliffTex, 2, 2),
    color: 0xc8bba4,
    roughness: 0.78,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.woodTex, 2, 2),
    color: 0x7c4e2c,
    roughness: 0.72,
  });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x282b34, roughness: 0.45, metalness: 0.4 });
  const grassLawn = new THREE.MeshStandardMaterial({ color: 0x45943c, roughness: 0.85 });
  const warmGlow = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffb84d,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: configureTileTex(textures.volcanicCliffTex, 2, 2),
    vertexColors: true,
    roughness: 0.86,
  });

  // 4. Central Roundabout & "ASWIN'S SPECIAL SURPRISE - KNOWLEDGE CONNECTS BEAUTIFUL PLACES" Stone Arch
  const centerGroup = new THREE.Group();
  centerGroup.position.set(0, 2.15, 3.0);
  group.add(centerGroup);

  // Floral roundabout island
  const roundRim = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.65, 0.24, 24), stoneMat);
  roundRim.position.y = 0.12;
  centerGroup.add(roundRim);
  const flowerBed = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.38, 0.28, 20),
    new THREE.MeshStandardMaterial({ color: 0xd94e7a, roughness: 0.75 })
  );
  flowerBed.position.y = 0.18;
  centerGroup.add(flowerBed);

  // Grand Stone Arch north of the roundabout (exact landmark from Max_a___SISHNA-WORLD___MAS__7_.png)
  const archBase = new THREE.Group();
  archBase.position.set(0, 0, -2.2);
  centerGroup.add(archBase);

  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.7, 0.75), stoneMat);
    pillar.position.set(sx, 1.35, 0);
    pillar.castShadow = true;
    archBase.add(pillar);
  }
  const archLintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.95, 0.82), stoneMat);
  archLintel.position.set(0, 2.95, 0);
  archLintel.castShadow = true;
  archBase.add(archLintel);

  const archSignTex = createSignCanvasTexture(
    ["ASWIN'S SPECIAL SURPRISE", 'KNOWLEDGE CONNECTS BEAUTIFUL PLACES'],
    '#e4d4b4',
    '#cbb692',
    '#7c5e34',
    '#2a1d10',
    768,
    160
  );
  const archSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.3, 0.82),
    new THREE.MeshStandardMaterial({ map: archSignTex, roughness: 0.45 })
  );
  archSign.position.set(0, 2.95, 0.43);
  archBase.add(archSign);

  // Southern Arched Stone Bridge over the river bay ("Different Places · Same Dreams")
  const southBridge = createArchedStoneBridge(
    new THREE.Vector3(-2.6, 1.85, 11.4),
    new THREE.Vector3(3.0, 1.85, 11.4),
    0.95,
    textures.cliffTex
  );
  group.add(southBridge);

  // 5. Build the FOUR Approved Main Destination Precincts
  buildJyothiPrecinct(group, {
    whiteWall,
    terracottaRoof,
    windowGlass,
    stoneMat,
    darkTrim,
    grassLawn,
  });
  buildGecThrissurPrecinct(group, {
    whiteWall,
    terracottaRoof,
    windowGlass,
    stoneMat,
    grassLawn,
  });
  buildRapidTechPrecinct(group, {
    whiteWall,
    windowGlass,
    stoneMat,
    darkTrim,
  });
  buildHuggamugPrecinct(group, {
    woodMat,
    stoneMat,
    warmGlow,
    darkTrim,
  });

  // 6. Background Kerala Hills & Coastal Cliffs
  const hillSpots: Array<[number, number, number, number]> = [
    [-20, -15, 7.0, 5.2],
    [-8, -17, 6.2, 4.6],
    [7, -17, 6.6, 4.8],
    [20, -15, 7.2, 5.4],
    [-22, 1.5, 4.8, 3.2],
    [22, 1.5, 4.8, 3.2],
  ];
  for (let i = 0; i < hillSpots.length; i++) {
    const [hx, hz, hr, hh] = hillSpots[i];
    const cluster = createSculptedCliffCluster(hr, hh, 11 + i * 7, rockMat, true);
    cluster.position.set(hx, 1.2, hz);
    group.add(cluster);
  }

  // 7. Lush Kerala Palms & Tropical Greenery separating the 4 precincts
  const foliage = new TropicalFoliageBatcher();
  const palmSpots: Array<[number, number, number]> = [
    // Riverbank & central greenery separating West & East precincts
    [-3.2, -5.0, 1.05], [-3.8, -1.8, 0.95], [3.4, -5.2, 1.0], [3.8, -1.5, 0.98],
    [-4.2, 3.8, 0.95], [4.4, 3.8, 1.0], [-4.8, 9.8, 1.05], [4.6, 9.8, 1.05],
    // Green belt separating North (Colleges) & South (Rapid Tech / Huggamug)
    [-16.5, 0.8, 1.1], [-12.0, 1.0, 1.0], [-7.6, 1.2, 0.95],
    [7.8, 1.2, 0.95], [12.4, 1.0, 1.05], [16.8, 0.8, 1.1],
    // Around Jyothi hills
    [-19.5, -10.5, 1.1], [-18.5, -5.5, 1.0], [-6.2, -11.5, 1.05],
    // Around GEC gardens
    [6.4, -11.5, 1.05], [19.2, -10.0, 1.1], [19.0, -4.8, 1.0],
    // Around Rapid Tech & Huggamug
    [-18.8, 8.2, 1.0], [-16.2, 13.4, 0.95], [18.5, 8.2, 1.0], [16.2, 13.4, 0.95],
    [-6.2, 14.0, 0.92], [6.2, 14.0, 0.92],
  ];
  for (let i = 0; i < palmSpots.length; i++) {
    const [px, pz, ps] = palmSpots[i];
    const h = sampleAswinHeight(px, pz);
    if (h.mask > 0.04) {
      foliage.addPalm(px, h.y - 0.08, pz, ps, i * 1.1);
    }
  }
  const canopySpots: Array<[number, number, number]> = [
    [-17.8, -12.0, 1.35], [-7.5, -13.2, 1.3], [7.5, -13.2, 1.3], [17.8, -12.0, 1.35],
    [-15.4, 1.6, 1.2], [-9.2, 1.8, 1.15], [9.2, 1.8, 1.15], [15.4, 1.6, 1.2],
    [-4.8, -8.5, 1.1], [4.8, -8.5, 1.1], [-17.5, 5.2, 1.15], [17.5, 5.2, 1.15],
  ];
  for (let i = 0; i < canopySpots.length; i++) {
    const [tx, tz, ts] = canopySpots[i];
    const h = sampleAswinHeight(tx, tz);
    if (h.mask > 0.04) {
      foliage.addCanopyTree(tx, h.y - 0.05, tz, ts, i % 2 === 0 ? 0x2d843a : 0x3b9642);
    }
  }
  foliage.build(group);

  // 8. Interactive Selection Rings, Glow Beacons & Hit Targets for the EXACTLY 4 Main Destinations
  const hitTargets: THREE.Object3D[] = [];
  const ringMats = new Map<string, THREE.ShaderMaterial>();
  const beaconSprites = new Map<string, THREE.Sprite>();
  let hoveredSubId: string | null = null;
  let selectedSubId: string | null = null;

  for (const sub of ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS) {
    const [sx, sy, sz] = sub.position;

    const ringMat = createPortalRingShader();
    ringMat.uniforms.uColor.value.setHex(sub.accentColor);
    ringMats.set(sub.id, ringMat);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(sub.highlightRadius * 2, sub.highlightRadius * 2), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sx, sy + 0.14, sz);
    group.add(ring);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: sub.accentColor,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(sx + sub.markerOffset[0], sy + sub.markerOffset[1] - 1.0, sz + sub.markerOffset[2]);
    sprite.scale.set(2.4, 2.4, 1);
    beaconSprites.set(sub.id, sprite);
    group.add(sprite);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(sub.highlightRadius * 0.92, sub.highlightRadius * 0.92, 4.8, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(sx, sy + 1.8, sz);
    hitMesh.userData = { subId: sub.id };
    group.add(hitMesh);
    hitTargets.push(hitMesh);
  }

  const updateHighlights = () => {
    for (const sub of ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS) {
      const mat = ringMats.get(sub.id);
      const sp = beaconSprites.get(sub.id);
      const isSel = sub.id === selectedSubId;
      const isHov = sub.id === hoveredSubId;
      if (mat) {
        mat.uniforms.uIntensity.value = isSel ? 1.55 : isHov ? 1.1 : 0.45;
      }
      if (sp) {
        sp.material.opacity = isSel ? 0.95 : isHov ? 0.78 : 0.48;
      }
    }
  };
  updateHighlights();

  const tempVec = new THREE.Vector3();

  return {
    worldId: ASWINS_SPECIAL_SURPRISE_CONFIG.worldId,
    config: ASWINS_SPECIAL_SURPRISE_CONFIG,
    group,
    lighting: {
      fogColor: 0x9ac0d8,
      fogDensity: 0.0026,
      envIntensity: 0.44,
      hemiSkyColor: 0xd8ecff,
      hemiGroundColor: 0x485e3a,
      hemiIntensity: 1.18,
      keyColor: 0xfff0d4,
      keyIntensity: 2.15,
      keyPosition: [-22, 34, 24],
      rimColor: 0x8cc8ff,
      rimIntensity: 0.78,
      rimPosition: [26, 20, -24],
      bloomStrength: 0.14,
      bloomThreshold: 1.15,
      exposure: 1.0,
    },
    defaultCameraPosition: new THREE.Vector3(0.0, 27.5, 34.5),
    defaultCameraTarget: new THREE.Vector3(0.0, 2.2, 0.2),
    portraitCameraPosition: new THREE.Vector3(0.0, 36.5, 45.0),
    minDistance: 12,
    maxDistance: 64,
    panBounds: { x: 24, z: 20, minY: 0.5, maxY: 10 },
    hitTargets,
    update(_dt: number, elapsed: number) {
      oceanMat.uniforms.uTime.value = elapsed;
      for (const mat of ringMats.values()) {
        mat.uniforms.uTime.value = elapsed;
      }
      for (const sub of ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS) {
        const sp = beaconSprites.get(sub.id);
        if (sp) {
          const baseY = sub.position[1] + sub.markerOffset[1] - 1.0;
          sp.position.y = baseY + Math.sin(elapsed * 2.1 + sub.index) * 0.24;
        }
      }
    },
    setHoveredSublocation(subId: string | null) {
      hoveredSubId = subId;
      updateHighlights();
    },
    setSelectedSublocation(subId: string | null) {
      selectedSubId = subId;
      updateHighlights();
    },
    getSublocationFocusCamera(subId: string) {
      const sub = ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS.find((s) => s.id === subId);
      if (!sub) return null;
      const target = new THREE.Vector3(sub.position[0], sub.position[1] + 1.2, sub.position[2]);
      const position = target
        .clone()
        .add(new THREE.Vector3(sub.cameraOffset[0], sub.cameraOffset[1], sub.cameraOffset[2]));
      return { position, target };
    },
    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[] {
      const out: ProjectedSublocationLabel[] = [];
      for (const sub of ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS) {
        tempVec.set(
          sub.position[0] + sub.markerOffset[0],
          sub.position[1] + sub.markerOffset[1],
          sub.position[2] + sub.markerOffset[2]
        );
        tempVec.project(camera);
        const visible = tempVec.z >= -1 && tempVec.z <= 1;
        const x = (tempVec.x * 0.5 + 0.5) * width;
        const y = (-tempVec.y * 0.5 + 0.5) * height;
        out.push({
          id: sub.id,
          index: sub.index,
          name: sub.name,
          x,
          y,
          visible,
          scale: 1,
        });
      }
      return out;
    },
  };
}
