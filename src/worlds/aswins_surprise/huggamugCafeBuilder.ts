import * as THREE from 'three';
import type { CampusMaterialLibrary } from './campusMaterials';
import {
  HUGGAMUG_ZONES,
  type AnimatedCampusDoor,
  type BuiltCampusWorld,
  type CampusBoxCollider,
  type CampusCircleCollider,
  type CampusInteractable,
  type CampusZoneDef,
} from './campusTypes';

function createNightSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x060a16) },
      uMid: { value: new THREE.Color(0x0f1830) },
      uHorizon: { value: new THREE.Color(0x282130) },
      uGlow: { value: new THREE.Color(0x6e4326) },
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
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      varying vec3 vDir;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.80, h));
        col += uGlow * (1.0 - smoothstep(0.0, 0.16, h)) * 0.35;
        // Subtle night stars overhead
        vec2 starUv = floor(d.xz / max(d.y, 0.08) * 18.0);
        float s = hash(starUv);
        if (h > 0.25 && s > 0.992) {
          col += vec3(0.9, 0.93, 1.0) * (s - 0.992) * 85.0 * smoothstep(0.25, 0.55, h);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(180, 28, 18), mat);
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

/**
 * Rectangular grey stone tiles with lush green grass-lined joints
 * (exact visual match to the real-life HUGGA MUG Caffe courtyard photo).
 */
function createGrassJointStoneTileTex(): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      // Rich dark-green grass joint base
      ctx.fillStyle = '#2d521c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(92,148,48,0.45)' : 'rgba(26,48,14,0.45)';
        ctx.fillRect((i * 67) % w, (i * 131) % h, 5, 3);
      }
      // Staggered rectangular grey stone pavers
      const rows = 4;
      const cols = 3;
      const gap = 14;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        const xShift = (r % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const rx = col * cw + xShift + gap * 0.5;
          const ry = r * ch + gap * 0.5;
          const rw = cw - gap;
          const rh = ch - gap;
          const shade = 146 + ((r * 13 + col * 19 + 40) % 22);
          ctx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 8})`;
          ctx.fillRect(rx, ry, rw, rh);
          // Subtle natural stone grain speckles
          for (let s = 0; s < 18; s++) {
            const sx = rx + ((s * 37 + r * 11) % Math.max(4, rw - 6));
            const sy = ry + ((s * 53 + col * 17) % Math.max(4, rh - 6));
            ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(30,28,24,0.08)';
            ctx.fillRect(sx, sy, 8, 5);
          }
          ctx.strokeStyle = 'rgba(54, 52, 46, 0.42)';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
        }
      }
    },
    6.5,
    5.5
  );
}

/**
 * Dark charcoal-grey mottled stone lower counter texture (exact match to image.png & image_2.png).
 */
function createDarkStoneCounterTex(): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5a5e66');
      grad.addColorStop(0.5, '#494c54');
      grad.addColorStop(1, '#3b3e45');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = (i * 59) % w;
        const y = (i * 103) % h;
        const r = 3 + (i % 13);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(24, 26, 30, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.lineTo(w, 128);
      ctx.stroke();
    },
    2,
    1
  );
}

function drawWarmWoodPanel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#784624');
  grad.addColorStop(0.5, '#64371a');
  grad.addColorStop(1, '#542c13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(255, 206, 150, 0.07)' : 'rgba(26, 11, 4, 0.10)';
    ctx.fillRect(0, y, w, 2);
  }
  // Subtle plank seam
  ctx.strokeStyle = 'rgba(30, 14, 6, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 10, 4, 0.52)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

/**
 * Front warm wood-clad panel displaying "HUGGA MUG Caffe" in crisp white serif lettering.
 */
function createHuggamugFrontSignTex(): THREE.CanvasTexture {
  return makeCanvasTex(512, 192, (ctx, w, h) => {
    drawWarmWoodPanel(ctx, w, h);
    ctx.fillStyle = '#fff8ec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 66px Georgia, serif';
    ctx.fillText('HUGGA', w * 0.48, 66);
    ctx.font = '700 64px Georgia, serif';
    ctx.fillText('MUG', w * 0.39, 134);
    ctx.font = 'italic 36px Georgia, serif';
    ctx.fillText('Caffe', w * 0.67, 138);
  });
}

/**
 * Left corner warm wood-clad panel displaying the white cup-with-hugging-hands logo.
 */
function createHuggamugLogoTex(): THREE.CanvasTexture {
  return makeCanvasTex(320, 192, (ctx, w, h) => {
    drawWarmWoodPanel(ctx, w, h);
    // White mug body
    ctx.fillStyle = '#faf4e8';
    ctx.beginPath();
    ctx.roundRect(96, 36, 102, 116, [8, 8, 40, 40]);
    ctx.fill();
    // Mug handle on right
    ctx.strokeStyle = '#faf4e8';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(200, 90, 24, -Math.PI * 0.46, Math.PI * 0.46);
    ctx.stroke();
    // Two warm-wood hugging hands across the white mug
    ctx.fillStyle = '#62361a';
    ctx.beginPath();
    ctx.roundRect(126, 72, 56, 19, 9);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(108, 104, 54, 18, 9);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(172, 68 + i * 7, 15, 4);
      ctx.fillRect(96, 101 + i * 6, 15, 4);
    }
  });
}

/**
 * Black-and-white menu board mounted on the bright white back wall of the serving counter.
 */
function createMenuBoardTex(): THREE.CanvasTexture {
  return makeCanvasTex(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#12151a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e4e8ee';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#ffe599';
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HUGGA MUG CAFFE · MENU', w / 2, 42);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 62);
    ctx.lineTo(w - 24, 62);
    ctx.moveTo(w / 2, 74);
    ctx.lineTo(w / 2, h - 22);
    ctx.stroke();

    ctx.fillStyle = '#f2f5fa';
    ctx.font = '600 18px monospace';
    ctx.textAlign = 'left';
    const leftItems = [
      '01. Lemon Tea ...... ₹15',
      '02. Mint Lemon ..... ₹20',
      '03. Ginger Lemon ... ₹20',
      '04. Honey Lemon .... ₹25',
      '05. Sulaimani ...... ₹20',
      '06. Black Coffee ... ₹15',
      '07. Filter Coffee .. ₹25',
      '08. Cold Coffee .... ₹55',
      '09. Fresh Lime ..... ₹25',
    ];
    const rightItems = [
      '10. Bun Maska ...... ₹35',
      '11. Veg Sandwich ... ₹55',
      '12. Chicken Roll ... ₹65',
      '13. Egg Puffs ...... ₹25',
      '14. Pazhampori ..... ₹15',
      '15. Parippuvada .... ₹15',
      '16. French Fries ... ₹60',
      '17. Boost Shake .... ₹65',
      '18. Special Tea .... ₹20',
    ];
    leftItems.forEach((it, i) => ctx.fillText(it, 22, 96 + i * 30));
    rightItems.forEach((it, i) => ctx.fillText(it, w / 2 + 16, 96 + i * 30));
  });
}

function createOpen24SignTex(): THREE.CanvasTexture {
  return makeCanvasTex(160, 220, (ctx, w, h) => {
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c83428';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#c83428';
    ctx.textAlign = 'center';
    ctx.font = '800 32px sans-serif';
    ctx.fillText('OPEN', w / 2, 54);
    ctx.font = '800 44px sans-serif';
    ctx.fillText('24 HRS', w / 2, 108);
    ctx.fillStyle = '#22262e';
    ctx.font = '700 18px sans-serif';
    ctx.fillText('FRESH', w / 2, 152);
    ctx.fillText('LEMON TEA', w / 2, 178);
  });
}

/**
 * Builds the playable 3D Huggamug Cafe (HUGGA MUG Caffe) night-time open-air courtyard
 * faithfully modelled from the user's two real-life photographs.
 */
export function buildHuggamugCafeWorld(
  mats: CampusMaterialLibrary,
  interactables: CampusInteractable[],
  boxColliders: CampusBoxCollider[],
  circleColliders: CampusCircleCollider[]
): BuiltCampusWorld {
  const group = new THREE.Group();
  group.name = 'HuggamugCafePlayableWorld';

  const walkTargets: THREE.Object3D[] = [];
  const doors: AnimatedCampusDoor[] = [];

  // Night sky dome
  group.add(createNightSkyDome());

  // ==================== CUSTOM CAFE MATERIALS ====================
  const grassStoneTex = createGrassJointStoneTileTex();
  const darkStoneTex = createDarkStoneCounterTex();
  const frontSignTex = createHuggamugFrontSignTex();
  const cornerLogoTex = createHuggamugLogoTex();
  const menuBoardTex = createMenuBoardTex();
  const open24Tex = createOpen24SignTex();

  const courtyardTileMat = new THREE.MeshStandardMaterial({
    map: grassStoneTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const whiteFasciaMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f8,
    roughness: 0.22,
    metalness: 0.14,
  });
  const whiteKitchenWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7f7f4,
    roughness: 0.52,
  });
  const warmLedStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffd584,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  const darkStoneCounterMat = new THREE.MeshStandardMaterial({
    map: darkStoneTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const blackGraniteMat = new THREE.MeshStandardMaterial({
    color: 0x1e2128,
    roughness: 0.22,
    metalness: 0.28,
  });
  const whiteWindowFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf6f8fa,
    roughness: 0.36,
    metalness: 0.08,
  });
  const clearGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdff2ff,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.28,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.42,
    metalness: 0.65,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9c6638,
    roughness: 0.56,
    metalness: 0.04,
  });
  const tableTopMat = new THREE.MeshStandardMaterial({
    color: 0x262a32,
    roughness: 0.66,
    metalness: 0.14,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd6dde6,
    roughness: 0.2,
    metalness: 0.88,
  });
  const festiveRedMat = new THREE.MeshStandardMaterial({
    color: 0xc91e2b,
    emissive: 0x52080e,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.45,
  });
  const festiveGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffcf58,
    emissive: 0x8a5c14,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.75,
  });
  const orangeShopFasciaMat = new THREE.MeshStandardMaterial({
    color: 0xf08c28,
    emissive: 0x6b3208,
    emissiveIntensity: 0.42,
    roughness: 0.38,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.62,
    metalness: 0.4,
  });
  const lemonTeaLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xe69c24,
    emissive: 0x7c4408,
    emissiveIntensity: 0.48,
    roughness: 0.18,
    transparent: true,
    opacity: 0.9,
  });
  const lemonSliceMat = new THREE.MeshStandardMaterial({
    color: 0xffe44d,
    emissive: 0x554408,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e8,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  // ==================== 1. COURTYARD PAVING & SURROUNDINGS ====================
  // Outer night road / earth apron
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mats.asphaltMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Main grass-jointed rectangular stone tile courtyard (exact match to image_2.png)
  const courtyardFloor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 22), courtyardTileMat);
  courtyardFloor.position.set(0, -0.02, 5.5);
  courtyardFloor.receiveShadow = true;
  group.add(courtyardFloor);
  walkTargets.push(courtyardFloor);

  // Raised concrete step under the counter front (matching photo curb)
  const counterCurb = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 0.65), darkStoneCounterMat);
  counterCurb.position.set(-0.2, 0.05, -4.15);
  counterCurb.receiveShadow = true;
  group.add(counterCurb);

  // ==================== 2. CORNER CAFE KIOSK (EXACT MATCH TO PHOTOS) ====================
  const kiosk = new THREE.Group();
  kiosk.position.set(-0.2, 0, -7.2);
  group.add(kiosk);

  // Kitchen interior floor (bright tiled)
  const kitchenFloor = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.12, 6.2), mats.corridorFloorMat);
  kitchenFloor.position.set(0, 0.06, 0);
  kitchenFloor.receiveShadow = true;
  kiosk.add(kitchenFloor);

  // Bright white back wall & right interior wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 0.28), whiteKitchenWallMat);
  backWall.position.set(0, 1.85, -3.0);
  backWall.receiveShadow = true;
  kiosk.add(backWall);

  const rightInteriorWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 6.0), whiteKitchenWallMat);
  rightInteriorWall.position.set(5.7, 1.85, 0);
  kiosk.add(rightInteriorWall);

  // Left side solid knee wall + white-framed glass window (matching image.png left side)
  const leftKneeWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.12, 5.8), darkStoneCounterMat);
  leftKneeWall.position.set(-5.65, 0.56, 0.15);
  leftKneeWall.castShadow = true;
  leftKneeWall.receiveShadow = true;
  kiosk.add(leftKneeWall);

  // Warm wood-clad corner logo panel on the left face of the counter (white mug + hugging hands!)
  const cornerLogoPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.64, 1.55),
    new THREE.MeshStandardMaterial({ map: cornerLogoTex, roughness: 0.56 })
  );
  cornerLogoPanel.position.set(-5.83, 0.56, 2.05);
  kiosk.add(cornerLogoPanel);

  // Left white-framed glass sliding window (3-panel uPVC frame)
  const leftWinGroup = new THREE.Group();
  leftWinGroup.position.set(-5.65, 2.22, 0.35);
  kiosk.add(leftWinGroup);
  const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 5.1), clearGlassMat);
  leftWinGroup.add(winPane);
  // Top & bottom white uPVC frame bars
  for (const fy of [-0.98, 0.98]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 5.28), whiteWindowFrameMat);
    bar.position.y = fy;
    leftWinGroup.add(bar);
  }
  // Vertical white uPVC mullions
  for (const fz of [-2.58, -0.86, 0.86, 2.58]) {
    const mul = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.04, 0.12), whiteWindowFrameMat);
    mul.position.z = fz;
    leftWinGroup.add(mul);
  }

  // Dark grey stone front lower counter (matching image.png & image_2.png)
  const frontCounterBase = new THREE.Mesh(new THREE.BoxGeometry(11.55, 1.12, 0.68), darkStoneCounterMat);
  frontCounterBase.position.set(0, 0.56, 2.8);
  frontCounterBase.castShadow = true;
  frontCounterBase.receiveShadow = true;
  kiosk.add(frontCounterBase);

  // Sleek black granite countertop slab
  const graniteTop = new THREE.Mesh(new THREE.BoxGeometry(11.78, 0.09, 0.86), blackGraniteMat);
  graniteTop.position.set(0, 1.14, 2.8);
  graniteTop.castShadow = true;
  graniteTop.receiveShadow = true;
  kiosk.add(graniteTop);

  // Left granite sill under window
  const leftGraniteSill = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 5.95), blackGraniteMat);
  leftGraniteSill.position.set(-5.65, 1.14, 0.15);
  kiosk.add(leftGraniteSill);

  // Warm wood-clad front panel displaying "HUGGA MUG Caffe" (exact placement on dark grey lower counter)
  const frontSignPanel = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 0.64, 0.05),
    new THREE.MeshStandardMaterial({ map: frontSignTex, roughness: 0.56 })
  );
  frontSignPanel.position.set(-3.1, 0.56, 3.16);
  kiosk.add(frontSignPanel);

  // Corner & intermediate slender black steel posts supporting the white fascia
  for (const px of [-5.65, -0.8, 3.4, 5.65]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), steelFrameMat);
    post.position.set(px, 2.35, 2.85);
    post.castShadow = true;
    kiosk.add(post);
  }

  // "OPEN 24 HRS" red-and-white vertical sign on the center post
  const open24Sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.64, 0.04),
    new THREE.MeshStandardMaterial({ map: open24Tex, roughness: 0.4 })
  );
  open24Sign.position.set(-0.8, 2.02, 2.94);
  kiosk.add(open24Sign);

  // Sleek glossy white overhanging fascia (L-shaped corner canopy matching image.png & image_2.png)
  const fasciaOverhang = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.28, 7.4), whiteFasciaMat);
  fasciaOverhang.position.set(-0.1, 4.18, 0.25);
  fasciaOverhang.castShadow = true;
  fasciaOverhang.receiveShadow = true;
  kiosk.add(fasciaOverhang);

  // Bright warm linear LED strip lighting underneath the overhang (front & left edges)
  const frontLedStrip = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.06, 0.09), warmLedStripMat);
  frontLedStrip.position.set(-0.1, 3.52, 3.62);
  kiosk.add(frontLedStrip);

  const leftLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 7.0), warmLedStripMat);
  leftLedStrip.position.set(-6.42, 3.52, 0.25);
  kiosk.add(leftLedStrip);

  // Kitchen ceiling warm-white LED tube light
  const kitchenLed = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.06, 0.22), warmLedStripMat);
  kitchenLed.position.set(0, 3.48, 0.2);
  kiosk.add(kitchenLed);

  // Subtle festive red garlands & golden ornaments hanging neatly along the eaves (matching photos)
  for (let i = 0; i < 9; i++) {
    const gx = -5.6 + i * 1.4;
    const dropLen = i % 2 === 0 ? 0.65 : 0.45;
    const garland = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, dropLen, 8), festiveRedMat);
    garland.position.set(gx, 3.5 - dropLen * 0.5, 3.58);
    kiosk.add(garland);

    const bauble = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), i % 2 === 0 ? festiveGoldMat : festiveRedMat);
    bauble.position.set(gx + 0.55, 3.22 - (i % 3) * 0.08, 3.58);
    kiosk.add(bauble);
  }
  for (let i = 0; i < 4; i++) {
    const gz = -2.2 + i * 1.75;
    const garland = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.55, 8), festiveRedMat);
    garland.position.set(-6.38, 3.22, gz);
    kiosk.add(garland);
  }

  // ==================== 3. KIOSK INTERIOR DETAILS (MENU, URNS, DISPLAY, BARISTA) ====================
  // Large black-and-white menu board on the back wall
  const menuBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.15, 0.06),
    new THREE.MeshStandardMaterial({ map: menuBoardTex, roughness: 0.4 })
  );
  menuBoard.position.set(1.1, 2.22, -2.82);
  kiosk.add(menuBoard);

  // Blue wall-mounted water purifier box on left-center back wall (visible in image_2.png)
  const purifier = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.72, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x2682d6, roughness: 0.32 })
  );
  purifier.position.set(-2.2, 2.0, -2.72);
  kiosk.add(purifier);
  const purifierTop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.29), whiteFasciaMat);
  purifierTop.position.set(-2.2, 2.28, -2.72);
  kiosk.add(purifierTop);

  // Stainless steel rear prep table & wall shelf
  const prepTable = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.9, 0.9), stainlessMat);
  prepTable.position.set(-1.2, 0.5, -2.35);
  kiosk.add(prepTable);

  const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.42), stainlessMat);
  wallShelf.position.set(-3.9, 2.18, -2.65);
  kiosk.add(wallShelf);

  // Stainless steel tea & coffee brewing urns on the left-front counter (exact match to photos)
  const urnGroup = new THREE.Group();
  urnGroup.position.set(-3.6, 1.18, 2.65);
  kiosk.add(urnGroup);
  for (let u = 0; u < 2; u++) {
    const ux = u * 0.75;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.62, 16), stainlessMat);
    body.position.set(ux, 0.31, 0);
    body.castShadow = true;
    urnGroup.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 16), blackGraniteMat);
    lid.position.set(ux, 0.64, 0);
    urnGroup.add(lid);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), blackGraniteMat);
    spout.rotation.x = Math.PI / 2;
    spout.position.set(ux, 0.16, 0.24);
    urnGroup.add(spout);
  }

  // Red syrup/sauce bottle on the counter (visible in both photos!)
  const redBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.052, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0xc82222, roughness: 0.25 })
  );
  redBottle.position.set(-1.35, 1.32, 2.95);
  kiosk.add(redBottle);

  // Glass snack display cabinet on the right end of the counter (matching image_2.png)
  const displayCase = new THREE.Group();
  displayCase.position.set(4.5, 1.18, 2.68);
  kiosk.add(displayCase);
  const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 0.64), clearGlassMat);
  caseGlass.position.y = 0.39;
  displayCase.add(caseGlass);
  const caseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.05, 0.68), stainlessMat);
  caseFrame.position.y = 0.79;
  displayCase.add(caseFrame);
  // Warm snack trays inside
  const snackMat = new THREE.MeshStandardMaterial({ color: 0xd48e3c, roughness: 0.68 });
  for (let s = 0; s < 5; s++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), snackMat);
    puff.position.set(-0.68 + s * 0.34, 0.18, 0);
    displayCase.add(puff);
  }

  // Friendly Cafe Barista behind the counter
  const barista = new THREE.Group();
  barista.position.set(0.6, 0.12, 1.45);
  kiosk.add(barista);
  const bSkin = new THREE.MeshStandardMaterial({ color: 0xb9825c, roughness: 0.6 });
  const bShirt = new THREE.MeshStandardMaterial({ color: 0xe8ece8, roughness: 0.68 });
  const bHair = new THREE.MeshStandardMaterial({ color: 0x1a1818, roughness: 0.7 });
  const bTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.24), bShirt);
  bTorso.position.y = 1.15;
  barista.add(bTorso);
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), bSkin);
  bHead.position.y = 1.62;
  barista.add(bHead);
  const bHairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bHair
  );
  bHairCap.position.set(0, 1.65, -0.01);
  barista.add(bHairCap);

  // Kiosk collider (protects counter & kitchen footprint)
  boxColliders.push({
    id: 'hm_kiosk_main',
    minX: -6.2,
    maxX: 5.9,
    minZ: -10.8,
    maxZ: -3.7,
  });

  // ==================== 4. ADJACENT RIGHT BUILDING & LEFT POTTED HEDGES ====================
  // Adjacent right-side commercial building edge with warm orange-amber upper fascia (matching image_2.png)
  const rightBldg = new THREE.Group();
  rightBldg.position.set(10.6, 0, -2.2);
  group.add(rightBldg);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 7.6, 17.5), mats.whitePlasterMat);
  rightWall.position.y = 3.8;
  rightWall.receiveShadow = true;
  rightBldg.add(rightWall);
  const rightShutter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 11.5), shutterMat);
  rightShutter.position.set(-2.95, 1.6, 1.5);
  rightBldg.add(rightShutter);
  const orangeSign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.1, 13.5), orangeShopFasciaMat);
  orangeSign.position.set(-2.95, 4.35, 1.2);
  rightBldg.add(orangeSign);

  boxColliders.push({
    id: 'hm_right_bldg',
    minX: 7.4,
    maxX: 13.8,
    minZ: -11.5,
    maxZ: 7.2,
  });

  // Lush green potted hedges along the left side of the courtyard & beside the corner window
  const potMat = new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.78 });
  const hedgeCoords: Array<[number, number, number]> = [
    [-6.65, -5.0, 0.85],
    [-6.85, -3.5, 0.9],
    [-8.6, -1.8, 1.15],
    [-9.2, 0.4, 1.2],
    [-9.2, 2.8, 1.2],
    [-9.2, 5.2, 1.15],
    [-9.2, 7.6, 1.15],
    [-9.2, 10.0, 1.1],
  ];
  for (let i = 0; i < hedgeCoords.length; i++) {
    const [hx, hz, hs] = hedgeCoords[i];
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * hs, 0.34 * hs, 0.46, 10), potMat);
    pot.position.set(hx, 0.23, hz);
    pot.castShadow = true;
    group.add(pot);

    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * hs, 1), mats.hedgeMat);
    bush1.scale.set(1.0, 1.25, 1.0);
    bush1.position.set(hx, 0.92 * hs, hz);
    bush1.castShadow = true;
    group.add(bush1);

    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52 * hs, 1), mats.leafLightMat);
    bush2.position.set(hx + 0.14, 1.35 * hs, hz - 0.12);
    group.add(bush2);

    circleColliders.push({ id: `hm_hedge_${i}`, x: hx, z: hz, radius: 0.65 * hs });
  }

  // ==================== 5. OVERHEAD GOLDEN-AMBER STRING LIGHT CANOPY ====================
  // Tall black steel perimeter posts supporting the crisscrossing overhead fairy-light canopy
  const postCoords: Array<[number, number]> = [
    [-8.8, 11.8],
    [-2.5, 12.2],
    [3.8, 12.2],
    [8.6, 11.8],
    [-8.8, 3.6],
    [7.4, 5.2],
  ];
  for (let i = 0; i < postCoords.length; i++) {
    const [px, pz] = postCoords[i];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 5.1, 8), steelFrameMat);
    pole.position.set(px, 2.55, pz);
    group.add(pole);
    circleColliders.push({ id: `hm_pole_${i}`, x: px, z: pz, radius: 0.22 });
  }

  // Crisscrossing overhead warm golden-amber string light strands (InstancedMesh bulbs + wire lines)
  const strandDefs: Array<[THREE.Vector3, THREE.Vector3]> = [];
  // Longitudinal strands from cafe white fascia out across the courtyard (matching image_2.png!)
  for (let i = 0; i < 10; i++) {
    const sx = -6.8 + i * 1.52;
    const ex = -8.6 + i * 1.92;
    strandDefs.push([new THREE.Vector3(sx, 3.88, -3.5), new THREE.Vector3(ex, 4.18, 11.8)]);
  }
  // Cross strands creating a warm crisscrossing canopy
  for (let j = 0; j < 4; j++) {
    const sz = -0.8 + j * 3.6;
    strandDefs.push([new THREE.Vector3(-8.8, 3.85, sz), new THREE.Vector3(8.2, 4.02, sz + 0.5)]);
  }

  const wireMat = new THREE.LineBasicMaterial({ color: 0x22201c, transparent: true, opacity: 0.6 });
  const bulbPositions: THREE.Vector3[] = [];
  for (const [a, b] of strandDefs) {
    const pts: THREE.Vector3[] = [];
    const segs = 12;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * 0.45; // gentle natural catenary sag into third-person sightline
      pts.push(p);
      if (s > 0 && s < segs) {
        bulbPositions.push(p.clone());
      }
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(lineGeo, wireMat));
  }

  const bulbGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffa42c,
    emissiveIntensity: 2.55,
    roughness: 0.2,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length);
  const dummy = new THREE.Object3D();
  bulbPositions.forEach((p, idx) => {
    dummy.position.copy(p);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  bulbInst.instanceMatrix.needsUpdate = true;
  group.add(bulbInst);

  // Two warm local lights (1 bright white inside kiosk, 1 warm golden amber over courtyard)
  const kioskLight = new THREE.PointLight(0xfff4de, 10.0, 16, 1.5);
  kioskLight.position.set(0, 3.1, -6.2);
  group.add(kioskLight);

  const patioLight = new THREE.PointLight(0xffb04a, 11.5, 24, 1.45);
  patioLight.position.set(-0.5, 4.1, 3.4);
  group.add(patioLight);

  // ==================== 6. BLACK STEEL-FRAME WOODEN BENCHES & TABLES ====================
  // Dynamic Lemon Tea glasses that become visible when Sishna orders Lemon Tea!
  const lemonTeaGlasses: THREE.Group[] = [];
  const steamWisps: THREE.Mesh[] = [];

  const createLemonTeaGlass = (x: number, y: number, z: number, initiallyVisible: boolean): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.visible = initiallyVisible;

    const glassCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.036, 0.13, 12),
      clearGlassMat
    );
    glassCup.position.y = 0.065;
    g.add(glassCup);

    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.032, 0.10, 12),
      lemonTeaLiquidMat
    );
    tea.position.y = 0.055;
    g.add(tea);

    const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 10), lemonSliceMat);
    lemon.rotation.z = Math.PI * 0.35;
    lemon.position.set(0.035, 0.125, 0);
    g.add(lemon);

    const steam = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), steamMat);
    steam.position.y = 0.18;
    g.add(steam);
    steamWisps.push(steam);

    group.add(g);
    lemonTeaGlasses.push(g);
    return g;
  };

  // Counter serving Lemon Tea glass (appears when ordered)
  createLemonTeaGlass(-0.4, 1.2, -4.3, false);

  const buildTableAndBenches = (
    id: string,
    label: string,
    tx: number,
    tz: number,
    tableW: number,
    tableD: number
  ) => {
    // Table
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    group.add(tGroup);

    const top = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.06, tableD), tableTopMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    tGroup.add(top);

    for (const lx of [-tableW * 0.44, tableW * 0.44]) {
      for (const lz of [-tableD * 0.42, tableD * 0.42]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.74, 0.055), steelFrameMat);
        leg.position.set(lx, 0.37, lz);
        leg.castShadow = true;
        tGroup.add(leg);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, tableD * 0.84), steelFrameMat);
      rail.position.set(lx, 0.14, 0);
      tGroup.add(rail);
    }

    // Two small coasters / glasses appear on the table when Lemon Tea is ordered
    createLemonTeaGlass(tx - 0.25, 0.79, tz + 0.12, false);
    createLemonTeaGlass(tx + 0.28, 0.79, tz - 0.14, false);

    // Table collider
    boxColliders.push({
      id: `${id}_table_col`,
      minX: tx - tableW * 0.5 - 0.12,
      maxX: tx + tableW * 0.5 + 0.12,
      minZ: tz - tableD * 0.5 - 0.12,
      maxZ: tz + tableD * 0.5 + 0.12,
    });

    // Two black steel-frame wooden benches flanking north & south of the table (exact match to image_2.png)
    const benchW = tableW * 0.94;
    const benchD = 0.44;
    const benchSides: Array<{ zOff: number; rotY: number; exitZOff: number; suffix: string }> = [
      { zOff: tableD * 0.5 + 0.52, rotY: Math.PI, exitZOff: tableD * 0.5 + 1.15, suffix: 'south' },
      { zOff: -(tableD * 0.5 + 0.52), rotY: 0, exitZOff: -(tableD * 0.5 + 1.15), suffix: 'north' },
    ];

    for (const side of benchSides) {
      const bz = tz + side.zOff;
      const bGroup = new THREE.Group();
      bGroup.position.set(tx, 0, bz);
      group.add(bGroup);

      const plank = new THREE.Mesh(new THREE.BoxGeometry(benchW, 0.06, benchD), benchWoodMat);
      plank.position.y = 0.46;
      plank.castShadow = true;
      plank.receiveShadow = true;
      bGroup.add(plank);

      for (const lx of [-benchW * 0.44, benchW * 0.44]) {
        const legF = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.44, 0.045), steelFrameMat);
        legF.position.set(lx, 0.22, benchD * 0.4);
        bGroup.add(legF);
        const legB = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.44, 0.045), steelFrameMat);
        legB.position.set(lx, 0.22, -benchD * 0.4);
        bGroup.add(legB);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, benchD * 0.85), steelFrameMat);
        foot.position.set(lx, 0.04, 0);
        bGroup.add(foot);
      }

      boxColliders.push({
        id: `${id}_bench_${side.suffix}_col`,
        minX: tx - benchW * 0.5,
        maxX: tx + benchW * 0.5,
        minZ: bz - benchD * 0.5,
        maxZ: bz + benchD * 0.5,
      });

      // Add grounded seat interactable on the south-facing bench (easy approach)
      if (side.suffix === 'south') {
        interactables.push({
          id: `${id}_sit`,
          kind: 'sit',
          label,
          actionVerb: 'Sit & Enjoy Lemon Tea',
          position: new THREE.Vector3(tx, 0.04, bz + 0.55),
          radius: 2.0,
          seatPosition: new THREE.Vector3(tx, 0.48, bz),
          seatRotationY: side.rotY,
          exitPosition: new THREE.Vector3(tx, 0.04, tz + side.exitZOff),
        });
      }
    }
  };

  // Four well-spaced seating clusters across the grass-jointed stone courtyard
  buildTableAndBenches('hm_tbl_center_front', 'Center String-Light Bench', -0.4, 3.2, 1.75, 1.05);
  buildTableAndBenches('hm_tbl_left_front', 'Hedge-Side Wooden Bench', -5.4, 3.4, 1.65, 1.0);
  buildTableAndBenches('hm_tbl_center_back', 'Courtyard Evening Bench', -0.4, 8.2, 1.75, 1.05);
  buildTableAndBenches('hm_tbl_right_back', 'Lantern Corner Table', 4.6, 7.6, 1.65, 1.0);

  // ==================== 7. INTERACTABLES ====================
  interactables.push(
    {
      id: 'hm_order_lemon_tea',
      kind: 'lemon_tea_order',
      label: 'HUGGA MUG Counter · Signature Lemon Tea',
      actionVerb: 'Order Lemon Tea',
      position: new THREE.Vector3(-0.6, 0.04, -2.5),
      radius: 2.8,
      xpReward: 25,
    },
    {
      id: 'hm_inspect_menu',
      kind: 'dept_inspect',
      label: 'HUGGA MUG Caffe Menu Board',
      actionVerb: 'Read Menu',
      position: new THREE.Vector3(2.2, 0.04, -2.5),
      radius: 2.4,
      xpReward: 15,
    },
    {
      id: 'hm_brew_urns',
      kind: 'equipment_use',
      label: 'Stainless Tea & Coffee Urns',
      actionVerb: 'Watch Fresh Brew',
      position: new THREE.Vector3(-3.8, 0.04, -2.5),
      radius: 2.4,
      xpReward: 15,
    },
    {
      id: 'hm_snack_display',
      kind: 'canteen_snack',
      label: 'Kerala Evening Snacks Display',
      actionVerb: 'Sample Snacks',
      position: new THREE.Vector3(4.5, 0.04, -2.5),
      radius: 2.4,
      xpReward: 15,
    },
    {
      id: 'hm_cafe_guide',
      kind: 'directory_open',
      label: 'HUGGA MUG Caffe Guide',
      actionVerb: 'Open Guide',
      position: new THREE.Vector3(-6.2, 0.04, -1.0),
      radius: 2.4,
      xpReward: 10,
    }
  );

  // ==================== 8. WALKABLE Y & ZONE LOOKUP ====================
  const sampleWalkableY = (x: number, z: number): number | null => {
    if (x < -11.5 || x > 11.2 || z < -5.2 || z > 15.8) return null;
    return 0.04;
  };

  const getZoneInfo = (x: number, z: number): CampusZoneDef => {
    if (z < -0.8 && x > -5.5 && x < 5.5) return HUGGAMUG_ZONES[1]; // Serving Counter
    if (x <= -5.5 && z < 1.5) return HUGGAMUG_ZONES[2]; // Corner Window & Brew Bar
    if (x <= -4.2 && z >= 1.5) return HUGGAMUG_ZONES[4]; // Potted Hedge Lounge
    if (z >= 0.5 && z <= 10.5) return HUGGAMUG_ZONES[3]; // String-Light Bench Patio
    return HUGGAMUG_ZONES[0]; // Courtyard Entrance
  };

  let teaServed = false;

  const onCustomAction = (action: string) => {
    if (action === 'order_lemon_tea') {
      teaServed = true;
      for (const g of lemonTeaGlasses) {
        g.visible = true;
      }
    }
  };

  const updateDynamic = (_dt: number, elapsed: number) => {
    // Gentle warm shimmer on the overhead golden-amber string lights
    bulbMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 2.4) * 0.2;
    patioLight.intensity = 15.5 + Math.sin(elapsed * 1.9) * 0.8;

    // Gentle rising steam wisps above served Lemon Tea glasses
    if (teaServed) {
      for (let i = 0; i < steamWisps.length; i++) {
        const w = steamWisps[i];
        const phase = (elapsed * 0.7 + i * 0.37) % 1;
        w.position.y = 0.14 + phase * 0.18;
        w.scale.setScalar(0.7 + phase * 0.65);
      }
    }
  };

  return {
    group,
    zones: HUGGAMUG_ZONES,
    walkTargets,
    doors,
    sampleWalkableY,
    getZoneInfo,
    bounds: { minX: -11.5, maxX: 11.2, minZ: -5.2, maxZ: 15.8 },
    defaultAerialTarget: new THREE.Vector3(-0.4, 2.0, 2.2),
    defaultAerialDist: 26,
    navCellSize: 0.85,
    defaultCamDist: 6.2,
    updateDynamic,
    onCustomAction,
  };
}
