import * as THREE from 'three';
import {
  getIslandShoreRadius,
  isInsideDecorativePond,
  sampleBirthdayWalkableY,
} from './birthdayTerrain';
import {
  INITIAL_BIRTHDAY_GIFTS,
  type BirthdayBoxCollider,
  type BirthdayCircleCollider,
  type BirthdayInteractable,
  type BirthdayLightingMode,
  type BirthdaySeatSpot,
} from './birthdayTypes';

export interface BirthdayEnvironmentHandle {
  group: THREE.Group;
  cakeTablePos: THREE.Vector3;
  cakeKnifeGroup: THREE.Group;
  cakeSliceProp: THREE.Group;
  setCandlesLit(lit: boolean): void;
  triggerCandleSmoke(): void;
  setCakeCutState(cut: boolean, slicesTaken: number): void;
  openGiftBox(index: number): void;
  setLanternsGlowing(glowing: boolean): void;
  triggerFireworkSalvo(): void;
  setContinuousFireworks(active: boolean): void;
  setLightingMood(mode: BirthdayLightingMode): void;
  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a crisp high-resolution canvas texture displaying "SISHNA" on the birthday cake
 * with realistic piped frosting borders and celebratory accents.
 */
function createCakeNameTexture(isTopPlaque: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isTopPlaque ? 512 : 1024;
  canvas.height = isTopPlaque ? 512 : 256;
  const ctx = canvas.getContext('2d')!;

  if (isTopPlaque) {
    // Cream frosting circle with rose-gold scalloped border & crisp "SISHNA" calligraphy
    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 250);
    grad.addColorStop(0, '#fff9f0');
    grad.addColorStop(0.78, '#ffe6ee');
    grad.addColorStop(1, '#f4bfd2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#d49a3a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#a32356';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HAPPY BIRTHDAY', 256, 178);

    ctx.fillStyle = '#c8831e';
    ctx.font = 'bold 88px Georgia, serif';
    ctx.shadowColor = 'rgba(130, 45, 70, 0.35)';
    ctx.shadowBlur = 8;
    ctx.fillText('SISHNA', 256, 268);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#b43e6d';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('27 DECEMBER', 256, 344);
  } else {
    // Wraparound cake tier band with repeated "SISHNA" front & center
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fff4f7');
    grad.addColorStop(0.5, '#ffdbe8');
    grad.addColorStop(1, '#f7bfd4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    // Gold pearl trim lines
    ctx.fillStyle = '#e5b85c';
    for (let x = 16; x < 1024; x += 32) {
      ctx.beginPath();
      ctx.arc(x, 22, 8, 0, Math.PI * 2);
      ctx.arc(x, 234, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center & opposite side crisp "SISHNA" icing lettering so readable from all angles
    for (const cx of [256, 768]) {
      ctx.fillStyle = '#9e1c52';
      ctx.font = 'bold 74px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,255,255,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText('SISHNA', cx, 128);
      ctx.shadowBlur = 0;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a high-contrast festive banner texture ("HAPPY BIRTHDAY SISHNA · 27 DECEMBER").
 */
function createBannerTexture(title: string, subtitle: string, bgStart = '#3e1848', bgEnd = '#7c225a'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(0.5, bgEnd);
  grad.addColorStop(1, bgStart);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#f5cb6e';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#fff3cf';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(245, 203, 110, 0.55)';
  ctx.shadowBlur = 14;
  ctx.fillText(title, 512, 106);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd1e6';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(subtitle, 512, 182);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FireworkRocket {
  phase: 'rising' | 'burst' | 'dead';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  maxAge: number;
  particles: Array<{ pos: THREE.Vector3; vel: THREE.Vector3; mesh: THREE.Mesh }>;
  rocketMesh: THREE.Mesh;
}

export function buildBirthdayIslandEnvironment(
  interactables: BirthdayInteractable[],
  seats: BirthdaySeatSpot[],
  boxColliders: BirthdayBoxCollider[],
  circleColliders: BirthdayCircleCollider[]
): BirthdayEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'BirthdayIslandEnvironment';

  const rng = seededRand(27122026);
  const cakeTablePos = new THREE.Vector3(0, sampleBirthdayWalkableY(0, 0) ?? 0.49, 0);

  // ==================== SHARED MATERIALS ====================
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xcabca8, roughness: 0.52, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xefc468, roughness: 0.24, metalness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.72, metalness: 0.06 });
  const whiteFabricMat = new THREE.MeshStandardMaterial({ color: 0xe6d9ce, roughness: 0.86 });
  const roseFabricMat = new THREE.MeshStandardMaterial({ color: 0xd96e9c, roughness: 0.78 });
  const lavenderFabricMat = new THREE.MeshStandardMaterial({ color: 0xa682de, roughness: 0.78 });

  const fairyGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffc864,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd596,
    emissive: 0xffa84c,
    emissiveIntensity: 1.6,
    roughness: 0.28,
  });

  // ==================== 1. SKY DOME (Twilight / Night / Daylight) ====================
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x161238) },
      uHorizon: { value: new THREE.Color(0x6b3564) },
      uGround: { value: new THREE.Color(0x18152b) },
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
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(max(h, 0.001), 0.55))
          : mix(uHorizon, uGround, pow(max(-h, 0.001), 0.45));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), skyMat);
  skyDome.name = 'BirthdaySkyDome';
  group.add(skyDome);

  // ==================== 2. CENTRAL CELEBRATION PLAZA & HERO "SISHNA" CAKE ====================
  const plazaY = cakeTablePos.y;

  // Ornate circular marble dais
  const daisMesh = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 0.16, 48), marbleMat);
  daisMesh.position.set(0, plazaY - 0.08, 0);
  daisMesh.receiveShadow = true;
  group.add(daisMesh);

  const daisRing = new THREE.Mesh(new THREE.TorusGeometry(12.1, 0.11, 10, 64), goldMat);
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.set(0, plazaY + 0.02, 0);
  group.add(daisRing);

  // 8 Gazebo Floral Pillars around the Central Plaza with draped fairy lights
  const pillarCount = 8;
  const pillarRadius = 11.2;
  const pillarTops: THREE.Vector3[] = [];
  for (let i = 0; i < pillarCount; i++) {
    const a = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * pillarRadius;
    const pz = Math.sin(a) * pillarRadius;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 12), marbleMat);
    pillar.position.set(px, plazaY + 2.3, pz);
    pillar.castShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.24, 12), goldMat);
    cap.position.set(px, plazaY + 4.65, pz);
    group.add(cap);

    // Floral ring around each pillar
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.12, 8, 14),
      i % 2 === 0 ? roseFabricMat : lavenderFabricMat
    );
    wreath.rotation.x = Math.PI / 2;
    wreath.position.set(px, plazaY + 3.6, pz);
    group.add(wreath);

    pillarTops.push(new THREE.Vector3(px, plazaY + 4.6, pz));
    circleColliders.push({ x: px, z: pz, radius: 0.55, label: 'Plaza Pillar' });
  }

  // Overhead "HAPPY BIRTHDAY SISHNA" Banner Arch above the Central Cake Table
  const mainBannerTex = createBannerTexture('HAPPY BIRTHDAY SISHNA', '27 DECEMBER · MAGICAL CELEBRATION');
  const mainBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 1.85),
    new THREE.MeshStandardMaterial({
      map: mainBannerTex,
      emissive: 0x3b1838,
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.4,
    })
  );
  mainBanner.position.set(0, plazaY + 4.25, -4.4);
  group.add(mainBanner);

  // Two golden posts holding the banner
  for (const bx of [-3.9, 3.9]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.8, 10), goldMat);
    post.position.set(bx, plazaY + 2.4, -4.4);
    group.add(post);
    circleColliders.push({ x: bx, z: -4.4, radius: 0.35, label: 'Banner Post' });
  }

  // Central Large Decorated Birthday Table (radius 1.75m, height 0.92m)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, plazaY, 0);
  group.add(tableGroup);

  const tableCloth = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.92, 0.92, 32), whiteFabricMat);
  tableCloth.position.y = 0.46;
  tableCloth.castShadow = true;
  tableCloth.receiveShadow = true;
  tableGroup.add(tableCloth);

  const tableTrim = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.05, 8, 36), goldMat);
  tableTrim.rotation.x = Math.PI / 2;
  tableTrim.position.y = 0.91;
  tableGroup.add(tableTrim);

  const tableDrape = new THREE.Mesh(new THREE.CylinderGeometry(1.81, 1.84, 0.24, 32), roseFabricMat);
  tableDrape.position.y = 0.78;
  tableGroup.add(tableDrape);

  circleColliders.push({ x: 0, z: 0, radius: 2.08, label: 'Central Birthday Cake Table' });

  // Cake Plates, Serving Utensils, Mini Table Presents & Floral Centerpieces around the Cake
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.1 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.025, 16), plateMat);
    plate.position.set(Math.cos(a) * 1.38, 0.935, Math.sin(a) * 1.38);
    tableGroup.add(plate);
  }
  // Small floral arrangements at table rim
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bouquet = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.22, 0),
      i % 2 === 0 ? roseFabricMat : lavenderFabricMat
    );
    bouquet.position.set(Math.cos(a) * 1.48, 1.02, Math.sin(a) * 1.48);
    tableGroup.add(bouquet);
  }

  // ==================== HERO 3-TIER 3D BIRTHDAY CAKE WITH "SISHNA" ====================
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(0, 0.92, 0);
  cakeGroup.name = 'HeroBirthdayCake_SISHNA';
  tableGroup.add(cakeGroup);

  // Golden cake stand pedestal
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.72, 0.12, 28), goldMat);
  standBase.position.y = 0.06;
  cakeGroup.add(standBase);

  const cakeWrapTex = createCakeNameTexture(false);
  const cakeTopTex = createCakeNameTexture(true);

  const tier1Mat = new THREE.MeshStandardMaterial({ map: cakeWrapTex, roughness: 0.42 });
  const tier2Mat = new THREE.MeshStandardMaterial({ color: 0xffe6f0, roughness: 0.38 });
  const tier3Mat = new THREE.MeshStandardMaterial({ color: 0xfff5e8, roughness: 0.36 });
  const spongeInnerMat = new THREE.MeshStandardMaterial({ color: 0xf6c98e, roughness: 0.72 });

  // Tier 1 (large base tier with visible "SISHNA" wraparound + removable wedge cutout when cut!)
  const tier1Full = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.34, 32), tier1Mat);
  tier1Full.position.y = 0.29;
  tier1Full.castShadow = true;
  cakeGroup.add(tier1Full);

  // Sliced version of Tier 1 (missing a 42° wedge so cutting visually alters the cake!)
  const tier1Sliced = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.78, 0.34, 32, 1, false, 0.45, Math.PI * 2 - 0.72),
    tier1Mat
  );
  tier1Sliced.position.y = 0.29;
  tier1Sliced.visible = false;
  cakeGroup.add(tier1Sliced);

  // Sponge cross-section faces exposed when cake is cut
  const innerCutA = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), spongeInnerMat);
  innerCutA.position.set(Math.sin(0.45) * 0.38, 0.29, Math.cos(0.45) * 0.38);
  innerCutA.rotation.y = 0.45 - Math.PI / 2;
  innerCutA.visible = false;
  cakeGroup.add(innerCutA);

  const innerCutB = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), spongeInnerMat);
  innerCutB.position.set(Math.sin(-0.27) * 0.38, 0.29, Math.cos(-0.27) * 0.38);
  innerCutB.rotation.y = -0.27 + Math.PI / 2;
  innerCutB.visible = false;
  cakeGroup.add(innerCutB);

  // Separated cake wedge slice resting on a serving plate once cut
  const separatedSlice = new THREE.Group();
  const slicePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.025, 20), plateMat);
  separatedSlice.add(slicePlate);
  const sliceWedge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.35, 0.24, 12, 1, false, -0.32, 0.64),
    tier1Mat
  );
  sliceWedge.position.set(0, 0.13, -0.05);
  separatedSlice.add(sliceWedge);
  const sliceFrosting = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), roseFabricMat);
  sliceFrosting.position.set(0, 0.26, 0.08);
  separatedSlice.add(sliceFrosting);
  separatedSlice.position.set(0.32, 0.02, 1.18);
  separatedSlice.visible = false;
  cakeGroup.add(separatedSlice);

  // Tier 2 & Tier 3 + Top "SISHNA" Plaque
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.28, 28), tier2Mat);
  tier2.position.y = 0.60;
  tier2.castShadow = true;
  cakeGroup.add(tier2);

  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.24, 24), tier3Mat);
  tier3.position.y = 0.86;
  tier3.castShadow = true;
  cakeGroup.add(tier3);

  // Top flat plaque showing "HAPPY BIRTHDAY SISHNA · 27 DECEMBER"
  const topPlaque = new THREE.Mesh(
    new THREE.CircleGeometry(0.355, 24),
    new THREE.MeshStandardMaterial({ map: cakeTopTex, roughness: 0.32 })
  );
  topPlaque.rotation.x = -Math.PI / 2;
  topPlaque.position.y = 0.985;
  cakeGroup.add(topPlaque);

  // Upright decorative gold-framed "SISHNA" cake topper on Tier 3
  const topperTex = createBannerTexture('SISHNA', '27 DEC', '#b32864', '#e05b90');
  const topperPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.24),
    new THREE.MeshStandardMaterial({
      map: topperTex,
      emissive: 0x4f122c,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  topperPlate.position.set(0, 1.24, 0);
  cakeGroup.add(topperPlate);

  // 8 Interactive Candles with animated flames & smoke puffs
  const candleFlames: THREE.Mesh[] = [];
  const candleSmokePuffs: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; age: number }> = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfff5b8,
    emissive: 0xffae34,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xdcdde8,
    transparent: true,
    opacity: 0.0,
    roughness: 1.0,
    depthWrite: false,
  });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 0.44;
    const cz = Math.sin(a) * 0.44;
    const candleStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xff9ec4 : 0xffe08a, roughness: 0.4 })
    );
    candleStick.position.set(cx, 0.82, cz);
    cakeGroup.add(candleStick);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 8), flameMat);
    flame.position.set(cx, 0.955, cz);
    cakeGroup.add(flame);
    candleFlames.push(flame);

    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), smokeMat.clone());
    smoke.position.set(cx, 0.96, cz);
    smoke.visible = false;
    cakeGroup.add(smoke);
    candleSmokePuffs.push({ mesh: smoke, basePos: new THREE.Vector3(cx, 0.96, cz), age: 99 });
  }

  // Cake Knife Prop (positioned dynamically during cutting animation)
  const cakeKnifeGroup = new THREE.Group();
  cakeKnifeGroup.name = 'BirthdayCakeKnife';
  const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 8), goldMat);
  knifeHandle.rotation.x = Math.PI / 2;
  cakeKnifeGroup.add(knifeHandle);
  const knifeBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.032, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xeaf0f8, metalness: 0.92, roughness: 0.14 })
  );
  knifeBlade.position.set(0, 0, 0.19);
  cakeKnifeGroup.add(knifeBlade);
  cakeKnifeGroup.position.set(0.7, plazaY + 0.95, 1.15);
  cakeKnifeGroup.rotation.y = -0.6;
  group.add(cakeKnifeGroup);

  // Handheld Cake Slice Prop (visible during special sharing with Mother/Father/Sahishna/Aswin)
  const cakeSliceProp = new THREE.Group();
  cakeSliceProp.name = 'HandheldCakeSlice';
  const miniPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.015, 14), plateMat);
  cakeSliceProp.add(miniPlate);
  const miniSlice = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.12), tier2Mat);
  miniSlice.position.y = 0.055;
  cakeSliceProp.add(miniSlice);
  const miniBerry = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), roseFabricMat);
  miniBerry.position.y = 0.11;
  cakeSliceProp.add(miniBerry);
  cakeSliceProp.visible = false;
  group.add(cakeSliceProp);

  // Invisible tap hitbox on cake table
  const cakeHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 2.2, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  cakeHitbox.position.set(0, plazaY + 1.1, 0);
  cakeHitbox.userData.birthdayInteractId = 'central_cake_table';
  group.add(cakeHitbox);

  interactables.push({
    id: 'central_cake_table',
    kind: 'cake_table',
    label: "Sishna's Birthday Cake",
    actionVerb: 'START BIRTHDAY CELEBRATION',
    position: new THREE.Vector3(0, plazaY + 1.2, 0),
    radius: 4.5,
  });

  // ==================== 3. GRAND FLORAL ARRIVAL ARCH (South, z = +62) ====================
  const buildFloralArch = (x: number, z: number, rotY: number, title?: string) => {
    const y = sampleBirthdayWalkableY(x, z) ?? 0.35;
    const archGroup = new THREE.Group();
    archGroup.position.set(x, y, z);
    archGroup.rotation.y = rotY;
    group.add(archGroup);

    const archCurve = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.24, 10, 28, Math.PI), roseFabricMat);
    archCurve.position.y = 2.6;
    archGroup.add(archCurve);

    for (const sx of [-3.4, 3.4]) {
      const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.7, 10), marbleMat);
      colMesh.position.set(sx, 1.35, 0);
      archGroup.add(colMesh);
    }

    if (title) {
      const signTex = createBannerTexture(title, '27 DECEMBER · WELCOME SISHNA');
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.3),
        new THREE.MeshStandardMaterial({ map: signTex, side: THREE.DoubleSide, emissive: 0x2d102a, emissiveIntensity: 0.38 })
      );
      sign.position.set(0, 5.2, 0);
      archGroup.add(sign);
    }
  };

  buildFloralArch(0, 62, 0, "SISHNA'S BIRTHDAY ISLAND");
  buildFloralArch(0, 30, 0);
  buildFloralArch(-22, 14, Math.PI / 2);
  buildFloralArch(22, 14, Math.PI / 2);

  // ==================== 4. ACTIVITY A: BIRTHDAY PHOTO AREA (West, -36, 14) ====================
  const photoY = sampleBirthdayWalkableY(-36, 14) ?? 0.35;
  const photoGroup = new THREE.Group();
  photoGroup.position.set(-36, photoY, 14);
  photoGroup.rotation.y = Math.PI / 2;
  group.add(photoGroup);

  const photoBackdropTex = createBannerTexture('HAPPY BIRTHDAY SISHNA', '✨ PHOTO GARDEN · 27 DEC ✨', '#4a1b54', '#b53f7e');
  const photoWall = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 3.6, 0.28),
    new THREE.MeshStandardMaterial({ map: photoBackdropTex, roughness: 0.45 })
  );
  photoWall.position.set(0, 1.85, -1.6);
  photoWall.castShadow = true;
  photoGroup.add(photoWall);

  const photoCarpet = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.06, 3.6), roseFabricMat);
  photoCarpet.position.set(0, 0.03, 0.4);
  photoGroup.add(photoCarpet);

  boxColliders.push({ minX: -38.4, maxX: -37.2, minZ: 10.4, maxZ: 17.6, label: 'Photo Backdrop' });
  interactables.push({
    id: 'activity_photo_area',
    kind: 'photo_area',
    label: 'Birthday Photo Garden',
    actionVerb: 'Take Birthday Photos',
    position: new THREE.Vector3(-35.2, photoY + 1.0, 14),
    radius: 4.5,
  });

  // ==================== 5. ACTIVITY B: ROYAL GIFT PAVILION (East, +36, 14) ====================
  const giftY = sampleBirthdayWalkableY(36, 14) ?? 0.35;
  const giftDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 0.16, 28), marbleMat);
  giftDeck.position.set(36, giftY + 0.08, 14);
  giftDeck.receiveShadow = true;
  group.add(giftDeck);

  const giftMeshes: Array<{ lid: THREE.Mesh; glow: THREE.Mesh; baseY: number; opened: boolean }> = [];
  INITIAL_BIRTHDAY_GIFTS.forEach((gift, idx) => {
    const a = (idx / INITIAL_BIRTHDAY_GIFTS.length) * Math.PI * 2;
    const gx = 36 + Math.cos(a) * 3.1;
    const gz = 14 + Math.sin(a) * 3.1;
    const boxCol = new THREE.Color(gift.colorHex);
    const boxMat = new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.35, metalness: 0.12 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.92), boxMat);
    base.position.set(gx, giftY + 0.52, gz);
    base.castShadow = true;
    base.userData.birthdayInteractId = `gift_box_${idx}`;
    group.add(base);

    // Gold ribbon cross
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.74, 0.14), goldMat);
    ribbon.position.copy(base.position);
    group.add(ribbon);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 0.98), boxMat);
    lid.position.set(gx, giftY + 0.94, gz);
    lid.userData.birthdayInteractId = `gift_box_${idx}`;
    group.add(lid);

    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xfff0b2, emissive: 0xffcc55, emissiveIntensity: 1.8 })
    );
    glow.position.set(gx, giftY + 1.0, gz);
    glow.visible = false;
    group.add(glow);

    giftMeshes.push({ lid, glow, baseY: giftY + 0.94, opened: false });
    circleColliders.push({ x: gx, z: gz, radius: 0.68, label: gift.title });
  });

  interactables.push({
    id: 'activity_gift_area',
    kind: 'gift_box',
    label: 'Royal Gift Pavilion',
    actionVerb: 'Open Birthday Gifts',
    position: new THREE.Vector3(36, giftY + 1.0, 14),
    radius: 5.5,
  });

  // ==================== 6. ACTIVITY C: STARLIGHT DANCE FLOOR & STAGE (North, 0, -42) ====================
  const danceY = sampleBirthdayWalkableY(0, -42) ?? 0.35;
  const danceBase = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.14, 14),
    new THREE.MeshStandardMaterial({
      color: 0x261a4a,
      emissive: 0x3b1c6e,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.35,
    })
  );
  danceBase.position.set(0, danceY + 0.07, -42);
  danceBase.receiveShadow = true;
  group.add(danceBase);

  // Glowing dance tiles (instanced 6x6 grid)
  const tileGeo = new THREE.BoxGeometry(1.9, 0.04, 1.9);
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xffa6d8,
    emissive: 0xd956b0,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const danceTiles = new THREE.InstancedMesh(tileGeo, tileMat, 36);
  const tmpMat4 = new THREE.Matrix4();
  const tmpColor = new THREE.Color();
  const tilePalette = [0xff7ec6, 0xa87eff, 0xffd26a, 0x62e2ff];
  let ti = 0;
  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 6; gz++) {
      tmpMat4.makeTranslation(-5.0 + gx * 2.0, danceY + 0.15, -47.0 + gz * 2.0);
      danceTiles.setMatrixAt(ti, tmpMat4);
      tmpColor.setHex(tilePalette[(gx + gz) % tilePalette.length]);
      danceTiles.setColorAt(ti, tmpColor);
      ti++;
    }
  }
  danceTiles.instanceMatrix.needsUpdate = true;
  if (danceTiles.instanceColor) danceTiles.instanceColor.needsUpdate = true;
  group.add(danceTiles);

  // Stage backdrop at North end of Dance Floor
  const stageBannerTex = createBannerTexture('STARLIGHT DANCE STAGE', '♪ CELEBRATE & DANCE WITH SISHNA ♪', '#22154b', '#6d2587');
  const stageWall = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 4.0, 0.45),
    new THREE.MeshStandardMaterial({ map: stageBannerTex, roughness: 0.4 })
  );
  stageWall.position.set(0, danceY + 2.1, -50.2);
  group.add(stageWall);
  boxColliders.push({ minX: -6.0, maxX: 6.0, minZ: -50.8, maxZ: -49.6, label: 'Dance Stage Backdrop' });

  interactables.push({
    id: 'activity_dance_floor',
    kind: 'dance_floor',
    label: 'Starlight Dance Floor',
    actionVerb: 'Dance & Celebrate',
    position: new THREE.Vector3(0, danceY + 1.0, -42),
    radius: 7.5,
  });

  // ==================== 7. ACTIVITY D: REFRESHMENT TERRACE (East-South, +36, +42) ====================
  const refY = sampleBirthdayWalkableY(36, 42) ?? 0.35;
  const buffetTable = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 1.35), whiteFabricMat);
  buffetTable.position.set(36, refY + 0.45, 38);
  buffetTable.castShadow = true;
  group.add(buffetTable);
  boxColliders.push({ minX: 32.3, maxX: 39.7, minZ: 37.0, maxZ: 39.0, label: 'Refreshment Serving Table' });

  // Drinks dispensers, snack trays, and mini cupcakes on buffet table
  for (let i = -2; i <= 2; i++) {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.06, 16), goldMat);
    tray.position.set(36 + i * 1.25, refY + 0.93, 38);
    group.add(tray);
    const treat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.24, 12),
      i % 2 === 0 ? roseFabricMat : lavenderFabricMat
    );
    treat.position.set(36 + i * 1.25, refY + 1.08, 38);
    group.add(treat);
  }

  interactables.push({
    id: 'activity_refreshments',
    kind: 'refreshment_table',
    label: 'Refreshment & Cake Terrace',
    actionVerb: 'Enjoy Cake & Refreshments',
    position: new THREE.Vector3(36, refY + 1.1, 39.5),
    radius: 4.8,
  });

  // ==================== 8. ACTIVITY F & G: WISHES PAVILION & CELEBRATION LANTERNS (-42, -32) ====================
  const wishY = sampleBirthdayWalkableY(-42, -32) ?? 0.35;
  const wishTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 3.8, 12), woodMat);
  wishTrunk.position.set(-42, wishY + 1.9, -32);
  group.add(wishTrunk);
  const wishCanopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(3.2, 1),
    new THREE.MeshStandardMaterial({ color: 0xffb8dc, emissive: 0x6b2048, emissiveIntensity: 0.45, roughness: 0.65 })
  );
  wishCanopy.position.set(-42, wishY + 4.4, -32);
  group.add(wishCanopy);
  circleColliders.push({ x: -42, z: -32, radius: 1.0, label: 'Birthday Wishes Tree' });

  interactables.push({
    id: 'activity_wishes_board',
    kind: 'wishes_board',
    label: 'Magical Birthday Wishes Tree',
    actionVerb: 'Read & Add Birthday Wishes',
    position: new THREE.Vector3(-40, wishY + 1.2, -30),
    radius: 5.0,
  });

  interactables.push({
    id: 'activity_lantern_control',
    kind: 'lantern_control',
    label: 'Celebration Lantern Lights',
    actionVerb: 'Toggle Magical Lanterns',
    position: new THREE.Vector3(-46, wishY + 1.0, -28),
    radius: 4.0,
  });

  // ==================== 9. ACTIVITY H & FIREWORKS CONTROL (NE Overlook +44, -44) ====================
  const fwY = sampleBirthdayWalkableY(44, -44) ?? 0.35;
  const fwConsole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.1, 14), goldMat);
  fwConsole.position.set(44, fwY + 0.55, -44);
  group.add(fwConsole);
  const fwOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), fairyGlowMat);
  fwOrb.position.set(44, fwY + 1.32, -44);
  group.add(fwOrb);
  circleColliders.push({ x: 44, z: -44, radius: 0.85, label: 'Fireworks Control Pedestal' });

  interactables.push({
    id: 'activity_fireworks',
    kind: 'fireworks_control',
    label: 'Starlight Fireworks Launcher',
    actionVerb: 'Launch Fireworks Display',
    position: new THREE.Vector3(44, fwY + 1.2, -44),
    radius: 4.5,
  });

  // ==================== 10. HIDDEN GARDEN SURPRISES (Activity E: Garden Exploration) ====================
  const surpriseCoords: Array<{ id: string; x: number; z: number; label: string }> = [
    { id: 'surprise_1', x: -40, z: 46, label: 'Glowing Blossom Crystal' },
    { id: 'surprise_2', x: 56, z: -12, label: 'Starlight Butterfly Fountain' },
    { id: 'surprise_3', x: -58, z: -8, label: 'Golden Lotus Lantern Shrine' },
  ];
  const surpriseOrbs: THREE.Mesh[] = [];
  for (const s of surpriseCoords) {
    const sy = sampleBirthdayWalkableY(s.x, s.z) ?? 0.35;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.8, 12), marbleMat);
    ped.position.set(s.x, sy + 0.4, s.z);
    group.add(ped);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd7fa, emissive: 0xd966ff, emissiveIntensity: 1.5, roughness: 0.15 })
    );
    orb.position.set(s.x, sy + 1.25, s.z);
    group.add(orb);
    surpriseOrbs.push(orb);
    circleColliders.push({ x: s.x, z: s.z, radius: 0.72, label: s.label });
    interactables.push({
      id: s.id,
      kind: 'garden_surprise',
      label: s.label,
      actionVerb: 'Discover Garden Surprise',
      position: new THREE.Vector3(s.x, sy + 1.1, s.z),
      radius: 3.6,
    });
  }

  // ==================== 11. LARGE SEATING ARRANGEMENTS (24+ Usable Seats Without Clipping) ====================
  const addBench = (id: string, label: string, x: number, z: number, rotY: number) => {
    const y = sampleBirthdayWalkableY(x, z);
    if (y === null) return;
    const bench = new THREE.Group();
    bench.position.set(x, y, z);
    bench.rotation.y = rotY;
    group.add(bench);

    const seatPlank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.62), woodMat);
    seatPlank.position.y = 0.46;
    seatPlank.castShadow = true;
    bench.add(seatPlank);

    const backPlank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.10), woodMat);
    backPlank.position.set(0, 0.74, -0.26);
    bench.add(backPlank);

    for (const lx of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.56), goldMat);
      leg.position.set(lx, 0.23, 0);
      bench.add(leg);
    }

    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);

    // Two distinct seats per bench so 2 characters can sit side-by-side cleanly!
    for (const side of [-0.52, 0.52]) {
      const sx = x + rightX * side + fwdX * 0.06;
      const sz = z + rightZ * side + fwdZ * 0.06;
      const seatId = `${id}_${side < 0 ? 'L' : 'R'}`;
      seats.push({
        id: seatId,
        label,
        x: sx,
        y: y + 0.48,
        z: sz,
        rotY,
        exitX: sx + fwdX * 0.95,
        exitZ: sz + fwdZ * 0.95,
        occupiedBy: null,
      });
    }

    circleColliders.push({ x, z, radius: 0.95, label });
    interactables.push({
      id: `seat_${id}_L`,
      kind: 'seat',
      label,
      actionVerb: 'Sit on Bench',
      position: new THREE.Vector3(x, y + 0.8, z),
      radius: 2.8,
      seatId: `${id}_L`,
    });
  };

  // Benches around Central Plaza, Gardens, Pond, Dance Floor & Fireworks Overlook
  addBench('bench_plaza_sw', 'Central Plaza Garden Bench', -11.5, 11.5, Math.PI * 0.25);
  addBench('bench_plaza_se', 'Central Plaza Garden Bench', 11.5, 11.5, -Math.PI * 0.25);
  addBench('bench_plaza_nw', 'Central Plaza Garden Bench', -11.5, -11.5, Math.PI * 0.75);
  addBench('bench_plaza_ne', 'Central Plaza Garden Bench', 11.5, -11.5, -Math.PI * 0.75);
  addBench('bench_arrival_w', 'Arrival Promenade Bench', -6.8, 46, Math.PI * 0.5);
  addBench('bench_arrival_e', 'Arrival Promenade Bench', 6.8, 46, -Math.PI * 0.5);
  addBench('bench_pond', 'Lantern Pond Scenic Bench', -41, -38, -Math.PI * 0.35);
  addBench('bench_cascade', 'Blossom Cascade Bench', -39, 49, -Math.PI * 0.4);
  addBench('bench_fireworks', 'Fireworks Viewing Bench', 39, -38, Math.PI * 0.25);
  addBench('bench_dance_w', 'Starlight Lounge Sofa', -10.5, -42, Math.PI * 0.5);
  addBench('bench_dance_e', 'Starlight Lounge Sofa', 10.5, -42, -Math.PI * 0.5);

  // Round Banquet Tables with 4 chairs each at the Refreshment Terrace
  const banquetCenters = [
    { id: 'banquet_1', x: 31, z: 45 },
    { id: 'banquet_2', x: 41, z: 45 },
    { id: 'banquet_3', x: 36, z: 52 },
  ];
  for (const bc of banquetCenters) {
    const by = sampleBirthdayWalkableY(bc.x, bc.z);
    if (by === null) continue;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.82, 20), whiteFabricMat);
    tbl.position.set(bc.x, by + 0.41, bc.z);
    tbl.castShadow = true;
    group.add(tbl);
    circleColliders.push({ x: bc.x, z: bc.z, radius: 1.32, label: 'Banquet Table' });

    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.4;
      const cx = bc.x + Math.cos(ca) * 1.85;
      const cz = bc.z + Math.sin(ca) * 1.85;
      const facing = Math.atan2(bc.x - cx, bc.z - cz);
      const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.46, 12), roseFabricMat);
      chair.position.set(cx, by + 0.23, cz);
      group.add(chair);

      const sid = `${bc.id}_chair_${c}`;
      seats.push({
        id: sid,
        label: 'Banquet Table Chair',
        x: cx,
        y: by + 0.48,
        z: cz,
        rotY: facing,
        exitX: cx - Math.sin(facing) * 0.85,
        exitZ: cz - Math.cos(facing) * 0.85,
        occupiedBy: null,
      });
      if (c === 0) {
        interactables.push({
          id: `seat_${sid}`,
          kind: 'seat',
          label: 'Banquet Table Seating',
          actionVerb: 'Sit at Table',
          position: new THREE.Vector3(cx, by + 0.75, cz),
          radius: 2.5,
          seatId: sid,
        });
      }
    }
  }

  // ==================== 12. DENSE INSTANCED VEGETATION (200m x 200m Island) ====================
  // Optimized with InstancedMesh so 280+ trees, 260+ bushes & 420+ flowers render in ~6 draw calls!
  const treePositions: Array<{ x: number; y: number; z: number; scale: number; kind: number }> = [];
  const isClearPathOrZone = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    if (r < 19) return true; // Central plaza
    if (Math.abs(x) < 6.2 && z > -54 && z < 76) return true; // Main N-S promenade
    if (Math.abs(z - 14) < 5.5 && Math.abs(x) < 44) return true; // E-W boulevard
    if (Math.hypot(x, z + 42) < 16) return true; // Dance floor
    if (Math.hypot(x + 36, z - 14) < 12) return true; // Photo garden
    if (Math.hypot(x - 36, z - 14) < 12) return true; // Gift pavilion
    if (Math.hypot(x - 36, z - 42) < 14) return true; // Refreshment terrace
    if (Math.hypot(x + 42, z + 32) < 12) return true; // Wishes tree
    if (Math.hypot(x - 44, z + 44) < 12) return true; // Fireworks overlook
    if (isInsideDecorativePond(x, z)) return true;
    return false;
  };

  for (let i = 0; i < 420 && treePositions.length < 240; i++) {
    const angle = rng() * Math.PI * 2;
    const shoreR = getIslandShoreRadius(angle);
    // Denser around outer perimeter, airy inside
    const radBias = Math.pow(rng(), 0.58);
    const r = 20 + radBias * (shoreR - 28);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (isClearPathOrZone(x, z)) continue;
    const y = sampleBirthdayWalkableY(x, z);
    if (y === null) continue;
    const scale = 0.82 + rng() * 0.65;
    const kind = i % 3; // 0: Tall pine/cypress, 1: Flowering blossom tree, 2: Tropical palm
    treePositions.push({ x, y, z, scale, kind });
    if (r < 68) {
      circleColliders.push({ x, z, radius: 0.55 * scale });
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.9 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

  const greenFoliageGeo = new THREE.ConeGeometry(2.1, 4.8, 8);
  greenFoliageGeo.translate(0, 5.2, 0);
  const greenFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6b3f, roughness: 0.85 });

  const blossomGeo = new THREE.DodecahedronGeometry(2.35, 1);
  blossomGeo.translate(0, 4.9, 0);
  const blossomMat = new THREE.MeshStandardMaterial({ color: 0xffb4d4, roughness: 0.78 });

  const greenCount = treePositions.filter((t) => t.kind !== 1).length;
  const blossomCount = treePositions.length - greenCount;
  const greenInst = new THREE.InstancedMesh(greenFoliageGeo, greenFoliageMat, Math.max(1, greenCount));
  const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, Math.max(1, blossomCount));

  const dummy = new THREE.Object3D();
  let gi = 0;
  let bi = 0;
  const blossomPalette = [0xffa8d2, 0xd8a8ff, 0xfff0f8, 0xffc4a8];
  const greenPalette = [0x2c6e3f, 0x3b8449, 0x23593a, 0x458b4e];

  treePositions.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(t.scale, t.scale * (t.kind === 2 ? 1.25 : 1.0), t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    if (t.kind === 1) {
      blossomInst.setMatrixAt(bi, dummy.matrix);
      tmpColor.setHex(blossomPalette[bi % blossomPalette.length]);
      blossomInst.setColorAt(bi, tmpColor);
      bi++;
    } else {
      greenInst.setMatrixAt(gi, dummy.matrix);
      tmpColor.setHex(greenPalette[gi % greenPalette.length]);
      greenInst.setColorAt(gi, tmpColor);
      gi++;
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  greenInst.instanceMatrix.needsUpdate = true;
  blossomInst.instanceMatrix.needsUpdate = true;
  if (greenInst.instanceColor) greenInst.instanceColor.needsUpdate = true;
  if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, greenInst, blossomInst);

  // Instanced Flower Beds & Ornamental Bushes lining pathways and gardens
  const flowerCount = 360;
  const flowerGeo = new THREE.DodecahedronGeometry(0.32, 0);
  flowerGeo.translate(0, 0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x3a1428,
    emissiveIntensity: 0.25,
    roughness: 0.72,
  });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerColors = [0xff7eb6, 0xffe066, 0xc996ff, 0xffffff, 0xff9f68, 0x7be0ff];
  let fi = 0;
  for (let i = 0; i < 600 && fi < flowerCount; i++) {
    let fx: number;
    let fz: number;
    if (i < 120) {
      // Line main arrival walkway
      fx = (i % 2 === 0 ? -4.2 : 4.2) + (rng() - 0.5) * 1.4;
      fz = -32 + (i / 120) * 96;
    } else {
      const a = rng() * Math.PI * 2;
      const r = 13.5 + rng() * 64;
      fx = Math.cos(a) * r;
      fz = Math.sin(a) * r;
    }
    const fy = sampleBirthdayWalkableY(fx, fz);
    if (fy === null) continue;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const fs = 0.65 + rng() * 0.9;
    dummy.scale.set(fs, fs * 0.8, fs);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(fi, dummy.matrix);
    tmpColor.setHex(flowerColors[fi % flowerColors.length]);
    flowerInst.setColorAt(fi, tmpColor);
    fi++;
  }
  flowerInst.count = fi;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // ==================== 13. FAIRY LIGHTS, GLOWING LANTERNS & BALLOONS ====================
  const lanternBulbs: THREE.Mesh[] = [];
  // Fairy light bulbs strung between the 8 central plaza pillars + along arrival avenue
  const fairyBulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const fairyBulbsInst = new THREE.InstancedMesh(fairyBulbGeo, fairyGlowMat, 128);
  let fbi = 0;
  for (let i = 0; i < pillarTops.length; i++) {
    const a = pillarTops[i];
    const b = pillarTops[(i + 1) % pillarTops.length];
    for (let s = 1; s <= 7 && fbi < 128; s++) {
      const t = s / 8;
      const sag = Math.sin(t * Math.PI) * 0.65;
      dummy.position.set(
        THREE.MathUtils.lerp(a.x, b.x, t),
        THREE.MathUtils.lerp(a.y, b.y, t) - sag,
        THREE.MathUtils.lerp(a.z, b.z, t)
      );
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fairyBulbsInst.setMatrixAt(fbi++, dummy.matrix);
    }
  }
  // Glowing pathway lanterns along N-S and E-W promenades
  const lanternCoords: Array<[number, number]> = [
    [-5.2, 54], [5.2, 54], [-5.2, 40], [5.2, 40], [-5.2, 24], [5.2, 24],
    [-5.2, -22], [5.2, -22], [-22, 18], [-22, 10], [22, 18], [22, 10],
    [-46, -28], [-38, -26], [32, 34], [40, 34], [38, -36],
  ];
  for (const [lx, lz] of lanternCoords) {
    const ly = sampleBirthdayWalkableY(lx, lz);
    if (ly === null) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), goldMat);
    pole.position.set(lx, ly + 1.4, lz);
    group.add(pole);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lanternGlowMat);
    lamp.position.set(lx, ly + 2.9, lz);
    group.add(lamp);
    lanternBulbs.push(lamp);

    if (fbi < 128) {
      dummy.position.set(lx, ly + 2.9, lz);
      dummy.scale.setScalar(1.4);
      dummy.updateMatrix();
      fairyBulbsInst.setMatrixAt(fbi++, dummy.matrix);
    }
  }
  fairyBulbsInst.count = fbi;
  fairyBulbsInst.instanceMatrix.needsUpdate = true;
  group.add(fairyBulbsInst);

  // Elegant Floating Birthday Balloon Clusters
  const balloonClusters: THREE.Group[] = [];
  const balloonPalette = [0xff88bc, 0xf6c96c, 0xc39bff, 0xfff5f9];
  const balloonPositions: Array<[number, number]> = [
    [-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6],
    [-3.8, 60], [3.8, 60], [-33, 12], [33, 12], [-7.5, -36], [7.5, -36],
  ];
  balloonPositions.forEach(([bx, bz], idx) => {
    const by = sampleBirthdayWalkableY(bx, bz) ?? 0.35;
    const cluster = new THREE.Group();
    cluster.position.set(bx, by + 2.2, bz);
    for (let k = 0; k < 3; k++) {
      const bMat = new THREE.MeshStandardMaterial({
        color: balloonPalette[(idx + k) % balloonPalette.length],
        roughness: 0.22,
        metalness: 0.18,
      });
      const bMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bMat);
      bMesh.scale.set(0.92, 1.16, 0.92);
      bMesh.position.set((k - 1) * 0.36, (k % 2) * 0.28, (k === 1 ? 0.15 : -0.1));
      cluster.add(bMesh);
    }
    group.add(cluster);
    balloonClusters.push(cluster);
  });

  // ==================== 14. FLOATING MAGICAL SPARKLE PARTICLES (GPU Points) ====================
  const sparkleCount = 220;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * 68;
    sparklePositions[i * 3] = Math.cos(a) * r;
    sparklePositions[i * 3 + 1] = 0.8 + rng() * 7.5;
    sparklePositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    color: 0xffe7a8,
    size: 0.26,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  sparkles.name = 'BirthdayMagicSparkles';
  group.add(sparkles);

  // ==================== 15. SAFE OPEN-LAGOON FIREWORKS SYSTEM (NE x=+62, z=-64) ====================
  const fireworksGroup = new THREE.Group();
  fireworksGroup.name = 'BirthdayFireworks';
  group.add(fireworksGroup);
  const rockets: FireworkRocket[] = [];
  const fwGeo = new THREE.SphereGeometry(0.24, 6, 6);
  const fwPalette = [0xff6db8, 0xffd65e, 0x8a7dff, 0x5ce8ff, 0xff8a65, 0x7effb2];
  let continuousFireworks = false;
  let fwCooldown = 0;

  const spawnRocket = () => {
    if (rockets.length >= 6) return;
    const color = new THREE.Color(fwPalette[Math.floor(Math.random() * fwPalette.length)]);
    const startX = 56 + (Math.random() - 0.5) * 18;
    const startZ = -60 + (Math.random() - 0.5) * 16;
    const rocketMat = new THREE.MeshBasicMaterial({ color });
    const rocketMesh = new THREE.Mesh(fwGeo, rocketMat);
    rocketMesh.position.set(startX, 1.0, startZ);
    fireworksGroup.add(rocketMesh);

    rockets.push({
      phase: 'rising',
      pos: new THREE.Vector3(startX, 1.0, startZ),
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 22 + Math.random() * 6, (Math.random() - 0.5) * 2.5),
      color,
      age: 0,
      maxAge: 1.1 + Math.random() * 0.35,
      particles: [],
      rocketMesh,
    });
  };

  let candlesLit = true;
  let lanternsGlowing = true;

  return {
    group,
    cakeTablePos,
    cakeKnifeGroup,
    cakeSliceProp,

    setCandlesLit(lit: boolean) {
      candlesLit = lit;
      for (const fl of candleFlames) {
        fl.visible = lit;
      }
    },

    triggerCandleSmoke() {
      for (const puff of candleSmokePuffs) {
        puff.age = 0;
        puff.mesh.visible = true;
        puff.mesh.position.copy(puff.basePos);
        puff.mesh.scale.setScalar(0.7);
      }
    },

    setCakeCutState(cut: boolean, slicesTaken: number) {
      tier1Full.visible = !cut;
      tier1Sliced.visible = cut;
      innerCutA.visible = cut;
      innerCutB.visible = cut;
      separatedSlice.visible = cut && slicesTaken < 6;
    },

    openGiftBox(index: number) {
      const g = giftMeshes[index];
      if (!g) return;
      g.opened = true;
      g.lid.position.y = g.baseY + 0.55;
      g.lid.rotation.z = 0.38;
      g.glow.visible = true;
    },

    setLanternsGlowing(glowing: boolean) {
      lanternsGlowing = glowing;
      lanternGlowMat.emissiveIntensity = glowing ? 1.7 : 0.15;
      fairyGlowMat.emissiveIntensity = glowing ? 1.95 : 0.25;
      for (const b of lanternBulbs) {
        b.scale.setScalar(glowing ? 1.0 : 0.82);
      }
    },

    triggerFireworkSalvo() {
      spawnRocket();
      window.setTimeout(() => spawnRocket(), 260);
      window.setTimeout(() => spawnRocket(), 560);
    },

    setContinuousFireworks(active: boolean) {
      continuousFireworks = active;
      if (active) {
        spawnRocket();
      }
    },

    setLightingMood(mode: BirthdayLightingMode) {
      if (mode === 'daylight') {
        skyMat.uniforms.uZenith.value.setHex(0x4b93e6);
        skyMat.uniforms.uHorizon.value.setHex(0xd4ecff);
        skyMat.uniforms.uGround.value.setHex(0x527a58);
      } else if (mode === 'night') {
        skyMat.uniforms.uZenith.value.setHex(0x090b24);
        skyMat.uniforms.uHorizon.value.setHex(0x281e4e);
        skyMat.uniforms.uGround.value.setHex(0x0c0a1a);
      } else {
        // Enchanting rose-gold evening twilight
        skyMat.uniforms.uZenith.value.setHex(0x161238);
        skyMat.uniforms.uHorizon.value.setHex(0x7c3a6e);
        skyMat.uniforms.uGround.value.setHex(0x1a152e);
      }
    },

    update(dt: number, elapsed: number, _playerPos: THREE.Vector3) {
      // Gentle candle flame flicker
      if (candlesLit) {
        for (let i = 0; i < candleFlames.length; i++) {
          const fl = candleFlames[i];
          const flick = 0.92 + Math.sin(elapsed * 14 + i * 2.1) * 0.14;
          fl.scale.set(0.95, flick, 0.95);
        }
      }

      // Candle smoke puffs rising & fading after blowing out candles
      for (const puff of candleSmokePuffs) {
        if (puff.age < 2.2) {
          puff.age += dt;
          const t = puff.age / 2.2;
          puff.mesh.position.y = puff.basePos.y + t * 0.95;
          puff.mesh.position.x = puff.basePos.x + Math.sin(elapsed * 3 + puff.basePos.z * 5) * 0.08 * t;
          puff.mesh.scale.setScalar(0.7 + t * 2.1);
          const m = puff.mesh.material as THREE.MeshStandardMaterial;
          m.opacity = Math.max(0, (1 - t) * 0.55);
          if (t >= 1) puff.mesh.visible = false;
        }
      }

      // Gentle balloon bobbing
      for (let i = 0; i < balloonClusters.length; i++) {
        balloonClusters[i].position.y += Math.sin(elapsed * 1.6 + i * 1.1) * dt * 0.14;
      }

      // Opened gift glow rotation & garden surprise orbs
      for (let i = 0; i < giftMeshes.length; i++) {
        if (giftMeshes[i].opened) {
          giftMeshes[i].glow.rotation.y = elapsed * 1.8 + i;
          giftMeshes[i].glow.position.y = giftMeshes[i].baseY + 0.35 + Math.sin(elapsed * 3 + i) * 0.12;
        }
      }
      for (let i = 0; i < surpriseOrbs.length; i++) {
        surpriseOrbs[i].rotation.y = elapsed * 1.4 + i;
        surpriseOrbs[i].position.y += Math.sin(elapsed * 2.2 + i) * dt * 0.12;
      }

      // Subtle fairy sparkle drift
      sparkles.rotation.y = elapsed * 0.025;
      if (lanternsGlowing) {
        fairyGlowMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.8) * 0.25;
      }

      // Fireworks update
      if (continuousFireworks) {
        fwCooldown -= dt;
        if (fwCooldown <= 0) {
          spawnRocket();
          fwCooldown = 1.45 + Math.random() * 0.9;
        }
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.age += dt;
        if (rk.phase === 'rising') {
          rk.pos.addScaledVector(rk.vel, dt);
          rk.vel.y -= 6.5 * dt;
          rk.rocketMesh.position.copy(rk.pos);
          if (rk.age >= rk.maxAge) {
            rk.phase = 'burst';
            rk.age = 0;
            rk.maxAge = 2.0;
            rk.rocketMesh.visible = false;
            const pCount = 24;
            const pMat = new THREE.MeshBasicMaterial({ color: rk.color, transparent: true, opacity: 1 });
            for (let p = 0; p < pCount; p++) {
              const theta = (p / pCount) * Math.PI * 2;
              const phi = ((p % 4) - 1.5) * 0.55;
              const spd = 7.5 + (p % 3) * 2.8;
              const mesh = new THREE.Mesh(fwGeo, pMat);
              mesh.position.copy(rk.pos);
              mesh.scale.setScalar(0.85);
              fireworksGroup.add(mesh);
              rk.particles.push({
                pos: rk.pos.clone(),
                vel: new THREE.Vector3(
                  Math.cos(theta) * Math.cos(phi) * spd,
                  Math.sin(phi) * spd + 2.2,
                  Math.sin(theta) * Math.cos(phi) * spd
                ),
                mesh,
              });
            }
          }
        } else if (rk.phase === 'burst') {
          const t = Math.min(1, rk.age / rk.maxAge);
          for (const pt of rk.particles) {
            pt.pos.addScaledVector(pt.vel, dt);
            pt.vel.y -= 4.8 * dt;
            pt.vel.multiplyScalar(0.985);
            pt.mesh.position.copy(pt.pos);
            pt.mesh.scale.setScalar(Math.max(0.05, (1 - t) * 1.1));
            (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
          }
          if (t >= 1) {
            fireworksGroup.remove(rk.rocketMesh);
            for (const pt of rk.particles) fireworksGroup.remove(pt.mesh);
            rockets.splice(i, 1);
          }
        }
      }
    },
  };
}
