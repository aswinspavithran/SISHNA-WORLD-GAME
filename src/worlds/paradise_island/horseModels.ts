import * as THREE from 'three';
import { tagHarbourInteractable } from './harbourMaterials';
import type { HorseGait } from './harbourTypes';

export type HorseCoatId =
  | 'chestnut'
  | 'black'
  | 'white_grey'
  | 'dark_bay'
  | 'buckskin'
  | 'pinto';

export interface HorseSpec {
  id: string;
  name: string;
  coatId: HorseCoatId;
  coatLabel: string;
  homeX: number;
  homeZ: number;
  homeRotY: number;
  wanderCenterX: number;
  wanderCenterZ: number;
  wanderRadius: number;
  canWander: boolean;
  saddled: boolean;
  phaseOffset: number;
}

export interface HorseUpdateContext {
  dt: number;
  elapsed: number;
  sampleGroundY: (x: number, z: number) => number | null;
  isBlocked: (x: number, z: number, radius: number) => boolean;
  playerPos: THREE.Vector3;
  onHoofbeat?: (isWood: boolean, intensity: number) => void;
  isOnWoodBridge?: (x: number, z: number) => boolean;
}

export interface InteractiveHorseHandle {
  id: string;
  name: string;
  coatId: HorseCoatId;
  coatLabel: string;
  group: THREE.Group;
  position: THREE.Vector3;
  rotationY: number;
  homePos: THREE.Vector3;
  bondLevel: number;
  isMounted: boolean;
  isFollowing: boolean;
  isReturningHome: boolean;
  currentSpeed: number;
  gait: HorseGait;
  /** Returns world-space position & facing for Sishna's saddle seat */
  getSaddleWorldTransform(outPos: THREE.Vector3): number;
  /** Returns world-space left-side approach/dismount position */
  getMountSidePosition(outPos: THREE.Vector3): void;
  /** Trigger a short affectionate reaction when petted, fed, or brushed */
  triggerReaction(kind: 'pet' | 'feed' | 'brush'): void;
  /** Drive horse while mounted */
  setMountedMotion(speed: number, turnRate: number, gait: HorseGait): void;
  /** Toggle follow player mode */
  setFollowing(follow: boolean): void;
  /** Send horse calmly back to its home paddock/stable spot */
  sendHome(): void;
  /** Advance idle/wander/follow/mounted animations & physics */
  update(ctx: HorseUpdateContext): void;
  dispose(): void;
}

const coatTextureCache = new Map<HorseCoatId, THREE.CanvasTexture>();

function createHorseCoatTexture(coatId: HorseCoatId): THREE.CanvasTexture {
  const cached = coatTextureCache.get(coatId);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<
    HorseCoatId,
    { base: string; shade: string; highlight: string; spot?: string }
  > = {
    chestnut: { base: '#8c4322', shade: '#6b2e14', highlight: '#b05d33' },
    black: { base: '#1c1b20', shade: '#101014', highlight: '#343540' },
    white_grey: { base: '#e4e3df', shade: '#c4c5c8', highlight: '#f6f6f2', spot: '#b4b7be' },
    dark_bay: { base: '#592914', shade: '#3c180a', highlight: '#7a3b1f' },
    buckskin: { base: '#c5985b', shade: '#9e723a', highlight: '#dcb67a' },
    pinto: { base: '#8b4624', shade: '#682f15', highlight: '#aa5b33', spot: '#f4f1ea' },
  };
  const pal = palettes[coatId];

  // Base gradient (slightly lighter topline, deeper belly)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, pal.highlight);
  grad.addColorStop(0.5, pal.base);
  grad.addColorStop(1, pal.shade);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine directional coat hair-grain strokes
  let seed = coatId.length * 917 + 13;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 650; i++) {
    ctx.strokeStyle = rand() > 0.5 ? pal.highlight : pal.shade;
    ctx.lineWidth = 1 + rand() * 1.4;
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 + rand() * 10, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Pinto white organic patches
  if (coatId === 'pinto' && pal.spot) {
    ctx.fillStyle = pal.spot;
    const patches = [
      [62, 128, 48, 36, 0.2],
      [182, 92, 54, 42, -0.3],
      [126, 200, 44, 30, 0.1],
      [218, 195, 38, 32, -0.15],
      [28, 52, 34, 28, 0.4],
    ];
    for (const [px, py, rx, ry, rot] of patches) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle dappled grey spots on White/Grey coat
  if (coatId === 'white_grey' && pal.spot) {
    ctx.fillStyle = pal.spot;
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 42; i++) {
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 6 + rand() * 10, 4 + rand() * 8, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  coatTextureCache.set(coatId, tex);
  return tex;
}

interface LegRig {
  upper: THREE.Group;
  lower: THREE.Group;
}

/**
 * Creates a realistic, anatomically proportioned, articulated 3D horse with
 * PBR coat texture, flowing mane & tail, leather saddle & bridle, contact shadow,
 * natural idle/grazing/wandering AI, and synchronized riding gait kinematics!
 */
export function createInteractiveHorse(spec: HorseSpec): InteractiveHorseHandle {
  const group = new THREE.Group();
  group.name = `Horse_${spec.id}`;

  const coatTex = createHorseCoatTexture(spec.coatId);
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatTex,
    roughness: spec.coatId === 'black' ? 0.42 : 0.56,
    metalness: 0.04,
  });

  const darkPoints = spec.coatId === 'dark_bay' || spec.coatId === 'buckskin' || spec.coatId === 'black';
  const lowerLegMat = new THREE.MeshStandardMaterial({
    color:
      spec.coatId === 'white_grey'
        ? 0xd6d7da
        : spec.coatId === 'pinto'
          ? 0xf0ede6
          : darkPoints
            ? 0x1b1715
            : 0x6e3319,
    roughness: 0.62,
    metalness: 0.03,
  });

  const maneColor =
    spec.coatId === 'white_grey'
      ? 0xe8e8e6
      : spec.coatId === 'chestnut'
        ? 0x5c2610
        : spec.coatId === 'pinto'
          ? 0x4b2312
          : 0x161418;
  const maneMat = new THREE.MeshStandardMaterial({
    color: maneColor,
    roughness: 0.72,
    metalness: 0.02,
  });

  const muzzleMat = new THREE.MeshStandardMaterial({
    color: spec.coatId === 'white_grey' ? 0x6c6664 : 0x2a2422,
    roughness: 0.55,
    metalness: 0.05,
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x221f1c,
    roughness: 0.48,
    metalness: 0.08,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x120e0b,
    roughness: 0.14,
    metalness: 0.12,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4e2812,
    roughness: 0.46,
    metalness: 0.08,
  });

  const padMat = new THREE.MeshStandardMaterial({
    color: 0x243b5c,
    roughness: 0.78,
    metalness: 0.02,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc8cdd4,
    roughness: 0.28,
    metalness: 0.85,
  });

  // Grounded soft oval contact shadow decal beneath horse
  const shadowGeo = new THREE.PlaneGeometry(1.45, 2.35);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.42 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float alpha = (1.0 - smoothstep(0.18, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.05, 0.04, 0.05, alpha);
      }
    `,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.03;
  contactShadow.renderOrder = 2;
  group.add(contactShadow);

  // Main articulated body root (horse faces +Z in local space)
  const bodyGroup = new THREE.Group();
  const BASE_BODY_Y = 1.18;
  bodyGroup.position.set(0, BASE_BODY_Y, 0);
  group.add(bodyGroup);

  // Muscular layered torso: barrel + chest + withers + croup/rump
  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.78, 10, 16), coatMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.92, 1.0, 1.04);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  bodyGroup.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), coatMat);
  chest.position.set(0, 0.03, 0.48);
  chest.scale.set(0.92, 1.05, 1.08);
  chest.castShadow = true;
  bodyGroup.add(chest);

  const withers = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), coatMat);
  withers.position.set(0, 0.22, 0.36);
  withers.scale.set(0.82, 0.92, 1.15);
  withers.castShadow = true;
  bodyGroup.add(withers);

  const croup = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), coatMat);
  croup.position.set(0, 0.05, -0.46);
  croup.scale.set(0.96, 1.02, 1.18);
  croup.castShadow = true;
  bodyGroup.add(croup);

  // =========================================================================
  // NECK, HEAD, EARS, EYES, MANE & BRIDLE
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.16, 0.58);
  bodyGroup.add(neckPivot);

  const neckLower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.64, 12), coatMat);
  neckLower.position.set(0, 0.26, 0.16);
  neckLower.rotation.x = 0.56;
  neckLower.scale.set(0.82, 1.0, 1.05);
  neckLower.castShadow = true;
  neckPivot.add(neckLower);

  const neckUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.17, 0.44, 12), coatMat);
  neckUpper.position.set(0, 0.52, 0.32);
  neckUpper.rotation.x = 0.42;
  neckUpper.scale.set(0.84, 1.0, 1.04);
  neckUpper.castShadow = true;
  neckPivot.add(neckUpper);

  // Flowing sculpted mane ridge along crest of neck
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17 + (1 - t) * 0.05, 0.13), maneMat);
    lock.position.set(
      0.045,
      THREE.MathUtils.lerp(0.18, 0.68, t),
      THREE.MathUtils.lerp(0.02, 0.28, t)
    );
    lock.rotation.set(0.5 - t * 0.18, 0, -0.22);
    lock.castShadow = true;
    neckPivot.add(lock);
  }

  // Articulated Head pivot at top of neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.66, 0.42);
  neckPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), coatMat);
  cranium.scale.set(0.82, 0.94, 1.24);
  cranium.castShadow = true;
  headPivot.add(cranium);

  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.125, 0.34, 10), coatMat);
  bridge.position.set(0, -0.10, 0.20);
  bridge.rotation.x = 1.18;
  bridge.scale.set(0.86, 1.0, 0.96);
  bridge.castShadow = true;
  headPivot.add(bridge);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), muzzleMat);
  muzzle.position.set(0, -0.17, 0.35);
  muzzle.scale.set(0.88, 0.85, 1.02);
  headPivot.add(muzzle);

  // White forehead blaze on Chestnut & Black horses for authentic variety
  if (spec.coatId === 'chestnut' || spec.coatId === 'black') {
    const blaze = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.18, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.7 })
    );
    blaze.position.set(0, -0.02, 0.18);
    blaze.rotation.x = -0.38;
    headPivot.add(blaze);
  }

  // Forelock tuft
  const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 7), maneMat);
  forelock.position.set(0, 0.09, 0.11);
  forelock.rotation.x = 2.4;
  headPivot.add(forelock);

  // Expressive eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    eye.position.set(side * 0.105, 0.02, 0.08);
    headPivot.add(eye);
  }

  // Articulated ears
  const earGeo = new THREE.ConeGeometry(0.036, 0.13, 6);
  const earL = new THREE.Mesh(earGeo, coatMat);
  earL.position.set(-0.072, 0.15, -0.02);
  earL.rotation.set(0.18, 0, 0.18);
  headPivot.add(earL);

  const earR = new THREE.Mesh(earGeo, coatMat);
  earR.position.set(0.072, 0.15, -0.02);
  earR.rotation.set(0.18, 0, -0.18);
  headPivot.add(earR);

  // Leather Bridle & Reins (when saddled)
  if (spec.saddled) {
    const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.012, 6, 14), leatherMat);
    noseband.position.set(0, -0.12, 0.25);
    noseband.rotation.x = 1.18;
    headPivot.add(noseband);

    const browband = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.011, 6, 14), leatherMat);
    browband.position.set(0, 0.06, 0.05);
    browband.rotation.x = 0.5;
    headPivot.add(browband);

    for (const side of [-1, 1]) {
      const cheekStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6), leatherMat);
      cheekStrap.position.set(side * 0.10, -0.04, 0.14);
      cheekStrap.rotation.x = 1.18;
      headPivot.add(cheekStrap);

      const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 10), metalMat);
      bitRing.position.set(side * 0.095, -0.15, 0.28);
      bitRing.rotation.y = Math.PI / 2;
      headPivot.add(bitRing);

      // Reins curving back toward rider's hands
      const reinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.095, -0.15, 0.28),
        new THREE.Vector3(side * 0.14, -0.26, -0.04),
        new THREE.Vector3(side * 0.12, -0.32, -0.44),
      ]);
      const rein = new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 8, 0.008, 5, false), leatherMat);
      headPivot.add(rein);
    }
  }

  // =========================================================================
  // ARTICULATED FLOWING TAIL
  // =========================================================================
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.18, -0.78);
  bodyGroup.add(tailPivot);

  const tailTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.075, 0.42, 8), maneMat);
  tailTop.position.set(0, -0.18, -0.08);
  tailTop.rotation.x = -0.38;
  tailTop.castShadow = true;
  tailPivot.add(tailTop);

  const tailTipPivot = new THREE.Group();
  tailTipPivot.position.set(0, -0.38, -0.15);
  tailPivot.add(tailTipPivot);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56, 8), maneMat);
  tailTip.position.set(0, -0.26, -0.03);
  tailTip.rotation.x = Math.PI;
  tailTip.castShadow = true;
  tailTipPivot.add(tailTip);

  // =========================================================================
  // SADDLE, QUILTED PAD, GIRTH & STIRRUPS + RIDER ANCHOR
  // =========================================================================
  const saddleAnchor = new THREE.Group();
  saddleAnchor.position.set(0, 0.25, 0.02);
  bodyGroup.add(saddleAnchor);

  if (spec.saddled) {
    // Quilted navy saddle pad
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.62, 14, 1, true, -1.25, 2.5), padMat);
    pad.rotation.z = Math.PI / 2;
    pad.rotation.y = Math.PI / 2;
    pad.position.set(0, 0.02, 0.02);
    bodyGroup.add(pad);

    // Sculpted leather saddle seat, pommel & cantle
    const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.48), leatherMat);
    saddleSeat.position.set(0, 0.32, 0.01);
    saddleSeat.castShadow = true;
    bodyGroup.add(saddleSeat);

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), leatherMat);
    pommel.scale.set(1.4, 0.72, 0.8);
    pommel.position.set(0, 0.36, 0.22);
    bodyGroup.add(pommel);

    const cantle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), leatherMat);
    cantle.scale.set(1.5, 0.85, 0.7);
    cantle.position.set(0, 0.38, -0.20);
    bodyGroup.add(cantle);

    // Girth strap around barrel
    const girth = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.022, 6, 18), leatherMat);
    girth.position.set(0, 0.0, 0.14);
    bodyGroup.add(girth);

    // Saddle flaps & metallic stirrups on both sides
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.32), leatherMat);
      flap.position.set(side * 0.29, 0.14, 0.05);
      flap.rotation.z = side * 0.18;
      bodyGroup.add(flap);

      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 6), leatherMat);
      strap.position.set(side * 0.34, -0.02, 0.06);
      bodyGroup.add(strap);

      const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 10), metalMat);
      stirrup.position.set(side * 0.34, -0.25, 0.06);
      stirrup.rotation.y = Math.PI / 2;
      bodyGroup.add(stirrup);
    }
  }

  // =========================================================================
  // FOUR ARTICULATED LEGS (UPPER + LOWER KNEE/HOCK + FETLOCK + HOOF)
  // =========================================================================
  const buildLeg = (x: number, y: number, z: number, isBack: boolean): LegRig => {
    const upper = new THREE.Group();
    upper.position.set(x, y, z);
    bodyGroup.add(upper);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isBack ? 0.125 : 0.105, 0.072, 0.56, 10),
      coatMat
    );
    thigh.position.set(0, -0.26, isBack ? -0.03 : 0.0);
    thigh.rotation.x = isBack ? 0.12 : 0;
    thigh.castShadow = true;
    upper.add(thigh);

    const lower = new THREE.Group();
    lower.position.set(0, -0.52, isBack ? -0.05 : 0.0);
    upper.add(lower);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), lowerLegMat);
    lower.add(knee);

    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.52, 9), lowerLegMat);
    cannon.position.set(0, -0.26, 0.01);
    cannon.castShadow = true;
    lower.add(cannon);

    const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), lowerLegMat);
    fetlock.position.set(0, -0.52, 0.02);
    lower.add(fetlock);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 0.10, 9), hoofMat);
    hoof.position.set(0, -0.59, 0.03);
    hoof.castShadow = true;
    lower.add(hoof);

    return { upper, lower };
  };

  const legFL = buildLeg(-0.20, -0.04, 0.48, false);
  const legFR = buildLeg(0.20, -0.04, 0.48, false);
  const legBL = buildLeg(-0.21, -0.02, -0.50, true);
  const legBR = buildLeg(0.21, -0.02, -0.50, true);

  // Tag entire horse hierarchy for tap-to-interact raycasting!
  tagHarbourInteractable(group, spec.id);

  // State
  const position = new THREE.Vector3(spec.homeX, 4.35, spec.homeZ);
  const homePos = new THREE.Vector3(spec.homeX, 4.35, spec.homeZ);
  let rotationY = spec.homeRotY;
  group.position.copy(position);
  group.rotation.y = rotationY;

  let bondLevel = 1;
  let isMounted = false;
  let isFollowing = false;
  let isReturningHome = false;
  let currentSpeed = 0;
  let mountedTargetSpeed = 0;
  let mountedTurnRate = 0;
  let gait: HorseGait = 'walk';

  // Autonomous idle/wander AI state (desynchronized via spec.phaseOffset!)
  let aiMode: 'stand' | 'graze' | 'wander' = spec.phaseOffset % 2 < 1 ? 'graze' : 'stand';
  let aiTimer = 3.5 + (spec.phaseOffset * 1.7) % 6.0;
  let wanderTargetX = spec.homeX;
  let wanderTargetZ = spec.homeZ;
  let reactionTimer = 0;
  let reactionKind: 'pet' | 'feed' | 'brush' | null = null;
  let stridePhase = spec.phaseOffset * 3.1;
  let lastHoofStep = -1;

  const tmpSaddleWorld = new THREE.Vector3();

  const pickWanderTarget = () => {
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.6 + Math.random() * Math.max(1.0, spec.wanderRadius - 1.6);
    wanderTargetX = spec.wanderCenterX + Math.cos(ang) * rad;
    wanderTargetZ = spec.wanderCenterZ + Math.sin(ang) * rad;
  };

  return {
    id: spec.id,
    name: spec.name,
    coatId: spec.coatId,
    coatLabel: spec.coatLabel,
    group,
    position,
    get rotationY() {
      return rotationY;
    },
    set rotationY(val: number) {
      rotationY = val;
      group.rotation.y = val;
    },
    homePos,
    get bondLevel() {
      return bondLevel;
    },
    get isMounted() {
      return isMounted;
    },
    set isMounted(val: boolean) {
      isMounted = val;
      if (val) {
        isFollowing = false;
        isReturningHome = false;
        aiMode = 'stand';
      } else {
        mountedTargetSpeed = 0;
        mountedTurnRate = 0;
      }
    },
    get isFollowing() {
      return isFollowing;
    },
    get isReturningHome() {
      return isReturningHome;
    },
    get currentSpeed() {
      return currentSpeed;
    },
    get gait() {
      return gait;
    },

    getSaddleWorldTransform(outPos: THREE.Vector3): number {
      group.updateMatrixWorld(true);
      saddleAnchor.getWorldPosition(tmpSaddleWorld);
      outPos.copy(tmpSaddleWorld);
      // Offset Y down slightly so Sishna's hips (offset by -0.34 in ride_horse mode) sit flush in saddle
      outPos.y -= 0.42;
      return rotationY;
    },

    getMountSidePosition(outPos: THREE.Vector3): void {
      // Left side of horse (+X local when facing +Z is left? Wait: facing +Z, cross(+Y, +Z) = +X -> left side is +X!)
      const leftX = Math.cos(rotationY);
      const leftZ = -Math.sin(rotationY);
      outPos.set(position.x + leftX * 1.15, position.y, position.z + leftZ * 1.15);
    },

    triggerReaction(kind: 'pet' | 'feed' | 'brush'): void {
      reactionKind = kind;
      reactionTimer = 2.4;
      bondLevel = Math.min(5, bondLevel + 1);
      aiMode = 'stand';
    },

    setMountedMotion(speed: number, turnRate: number, nextGait: HorseGait): void {
      mountedTargetSpeed = speed;
      mountedTurnRate = turnRate;
      gait = nextGait;
    },

    setFollowing(follow: boolean): void {
      isFollowing = follow;
      if (follow) {
        isReturningHome = false;
        aiMode = 'stand';
      }
    },

    sendHome(): void {
      isFollowing = false;
      isReturningHome = true;
      aiMode = 'wander';
    },

    update(ctx: HorseUpdateContext): void {
      const { dt, elapsed, sampleGroundY, isBlocked, playerPos, onHoofbeat, isOnWoodBridge } = ctx;
      const t = elapsed + spec.phaseOffset * 2.3;

      if (reactionTimer > 0) {
        reactionTimer = Math.max(0, reactionTimer - dt);
        if (reactionTimer === 0) reactionKind = null;
      }

      // 1. Determine movement velocity (mounted vs follow vs returning home vs autonomous paddock wander)
      let moveSpeed = 0;
      let turnVisual = 0;

      if (isMounted) {
        currentSpeed = THREE.MathUtils.lerp(currentSpeed, mountedTargetSpeed, Math.min(1, dt * 6.5));
        moveSpeed = currentSpeed;
        turnVisual = mountedTurnRate;
      } else if (isReturningHome) {
        const dx = homePos.x - position.x;
        const dz = homePos.z - position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.2) {
          isReturningHome = false;
          currentSpeed = 0;
          aiMode = 'stand';
        } else {
          const desiredRot = Math.atan2(dx, dz);
          let diff = desiredRot - rotationY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rotationY += diff * Math.min(1, dt * 3.5);
          turnVisual = THREE.MathUtils.clamp(diff, -1, 1);
          const sp = dist > 5 ? 3.2 : 1.75;
          const tryX = position.x + Math.sin(rotationY) * sp * dt;
          const tryZ = position.z + Math.cos(rotationY) * sp * dt;
          if (!isBlocked(tryX, tryZ, 0.72)) {
            position.x = tryX;
            position.z = tryZ;
            currentSpeed = THREE.MathUtils.lerp(currentSpeed, sp, Math.min(1, dt * 6));
          } else {
            isReturningHome = false;
            currentSpeed = 0;
          }
          moveSpeed = currentSpeed;
        }
      } else if (isFollowing) {
        const dx = playerPos.x - position.x;
        const dz = playerPos.z - position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 3.2 && dist < 38) {
          const desiredRot = Math.atan2(dx, dz);
          let diff = desiredRot - rotationY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rotationY += diff * Math.min(1, dt * 4.2);
          turnVisual = THREE.MathUtils.clamp(diff, -1, 1);
          const sp = dist > 7.0 ? 3.4 : 1.9;
          const tryX = position.x + Math.sin(rotationY) * sp * dt;
          const tryZ = position.z + Math.cos(rotationY) * sp * dt;
          if (!isBlocked(tryX, tryZ, 0.75)) {
            position.x = tryX;
            position.z = tryZ;
            currentSpeed = THREE.MathUtils.lerp(currentSpeed, sp, Math.min(1, dt * 6));
          } else {
            currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 8));
          }
        } else {
          currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 7));
        }
        moveSpeed = currentSpeed;
      } else {
        // Peaceful autonomous idle / grazing / gentle paddock wander
        const distToPlayer = Math.hypot(playerPos.x - position.x, playerPos.z - position.z);
        aiTimer -= dt;
        if (reactionTimer > 0 || distToPlayer < 2.8) {
          // Pause respectfully when Sishna is right beside the horse
          currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 7));
          if (aiMode === 'wander') aiMode = 'stand';
        } else {
          if (aiTimer <= 0) {
            const roll = Math.random();
            if (spec.canWander && roll < 0.36) {
              aiMode = 'wander';
              pickWanderTarget();
              aiTimer = 5.5 + Math.random() * 4.5;
            } else if (roll < 0.72) {
              aiMode = 'graze';
              aiTimer = 4.5 + Math.random() * 5.0;
            } else {
              aiMode = 'stand';
              aiTimer = 3.5 + Math.random() * 4.0;
            }
          }

          if (aiMode === 'wander') {
            const dx = wanderTargetX - position.x;
            const dz = wanderTargetZ - position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.8) {
              aiMode = 'graze';
              aiTimer = 4.0 + Math.random() * 4.0;
              currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 6));
            } else {
              const desiredRot = Math.atan2(dx, dz);
              let diff = desiredRot - rotationY;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              rotationY += diff * Math.min(1, dt * 2.4);
              const sp = 1.25;
              const tryX = position.x + Math.sin(rotationY) * sp * dt;
              const tryZ = position.z + Math.cos(rotationY) * sp * dt;
              if (!isBlocked(tryX, tryZ, 0.72)) {
                position.x = tryX;
                position.z = tryZ;
                currentSpeed = THREE.MathUtils.lerp(currentSpeed, sp, Math.min(1, dt * 5));
              } else {
                aiMode = 'stand';
                aiTimer = 2.5;
                currentSpeed = 0;
              }
            }
          } else {
            currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, dt * 6));
          }
        }
        moveSpeed = currentSpeed;
      }

      // Snap smoothly to ground elevation
      const gy = sampleGroundY(position.x, position.z);
      if (gy !== null) {
        position.y = THREE.MathUtils.lerp(position.y, gy, Math.min(1, dt * 14));
      }
      group.position.copy(position);
      group.rotation.y = rotationY;

      // 2. Articulated Gait & Idle Animations
      const absSpeed = Math.abs(moveSpeed);
      const isMoving = absSpeed > 0.14;
      const animLerp = Math.min(1, dt * 10);

      // Subtle breathing
      const breath = Math.sin(t * 2.1) * 0.015;
      barrel.scale.set(0.92 + breath * 0.6, 1.0, 1.04 + breath * 0.5);

      if (isMoving) {
        const isCanter = absSpeed > 4.6;
        const isTrot = absSpeed > 2.5 && !isCanter;
        const freq = isCanter ? 11.2 : isTrot ? 8.6 : 5.4;
        const amp = isCanter ? 0.64 : isTrot ? 0.46 : 0.30;
        stridePhase += freq * dt;

        // Hoofbeat SFX synced to mounted horse stride
        if (isMounted && onHoofbeat) {
          const stepBucket = Math.floor(stridePhase / Math.PI);
          if (stepBucket !== lastHoofStep) {
            lastHoofStep = stepBucket;
            const onWood = isOnWoodBridge ? isOnWoodBridge(position.x, position.z) : false;
            onHoofbeat(onWood, isCanter ? 1.0 : isTrot ? 0.75 : 0.52);
          }
        }

        // Phase offsets: Walk (4-beat), Trot (diagonal pairs), Canter (asymmetric rocking lead)
        const pFL = stridePhase;
        const pFR = stridePhase + (isCanter ? 0.65 : Math.PI);
        const pBL = stridePhase + (isCanter ? Math.PI + 0.3 : isTrot ? Math.PI : Math.PI * 1.5);
        const pBR = stridePhase + (isCanter ? Math.PI + 0.95 : isTrot ? 0 : Math.PI * 0.5);

        const applyLeg = (leg: LegRig, ph: number, isBack: boolean) => {
          const s = Math.sin(ph);
          const c = Math.cos(ph);
          leg.upper.rotation.x = THREE.MathUtils.lerp(leg.upper.rotation.x, s * amp, animLerp);
          const bend = isBack
            ? -Math.max(0, c) * amp * 1.15
            : Math.max(0, c) * amp * 1.25;
          leg.lower.rotation.x = THREE.MathUtils.lerp(leg.lower.rotation.x, bend, animLerp);
        };
        applyLeg(legFL, pFL, false);
        applyLeg(legFR, pFR, false);
        applyLeg(legBL, pBL, true);
        applyLeg(legBR, pBR, true);

        const bodyBob = isCanter
          ? Math.sin(stridePhase) * 0.085
          : Math.abs(Math.sin(stridePhase)) * (isTrot ? 0.055 : 0.025);
        const bodyPitch = isCanter ? Math.cos(stridePhase) * 0.095 : Math.sin(stridePhase * 2) * 0.02;
        bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, BASE_BODY_Y + bodyBob, animLerp);
        bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, bodyPitch, animLerp);
        bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, -turnVisual * 0.12, animLerp);

        neckPivot.rotation.x = THREE.MathUtils.lerp(
          neckPivot.rotation.x,
          0.12 + Math.sin(stridePhase - 0.5) * (isCanter ? 0.14 : 0.06),
          animLerp
        );
        neckPivot.rotation.y = THREE.MathUtils.lerp(neckPivot.rotation.y, turnVisual * 0.28, animLerp);
        headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, 0.06, animLerp);
        headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, turnVisual * 0.18, animLerp);

        tailPivot.rotation.x = THREE.MathUtils.lerp(
          tailPivot.rotation.x,
          isCanter ? -0.52 : -0.24,
          animLerp
        );
        tailPivot.rotation.z = Math.sin(stridePhase * 0.5) * 0.14;
        tailTipPivot.rotation.x = -0.18 + Math.sin(stridePhase) * 0.12;
      } else {
        // Standing / Grazing / Looking around / Reaction
        bodyGroup.position.y = THREE.MathUtils.lerp(bodyGroup.position.y, BASE_BODY_Y + breath * 0.4, animLerp);
        bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, 0, animLerp);
        bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, animLerp);

        for (const leg of [legFL, legFR, legBL, legBR]) {
          leg.upper.rotation.x = THREE.MathUtils.lerp(leg.upper.rotation.x, 0, animLerp);
          leg.lower.rotation.x = THREE.MathUtils.lerp(leg.lower.rotation.x, 0, animLerp);
        }

        if (reactionTimer > 0 && reactionKind) {
          if (reactionKind === 'feed') {
            // Happy munching nod
            neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 0.34 + Math.sin(t * 7.5) * 0.09, animLerp);
            neckPivot.rotation.y = THREE.MathUtils.lerp(neckPivot.rotation.y, 0.16, animLerp);
            headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, Math.sin(t * 9.0) * 0.12, animLerp);
          } else {
            // Affectionate gentle head nod & ear perk for pet/brush
            neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 0.06 + Math.sin(t * 4.5) * 0.08, animLerp);
            neckPivot.rotation.y = THREE.MathUtils.lerp(neckPivot.rotation.y, 0.24, animLerp);
            headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, Math.sin(t * 4.5) * 0.10, animLerp);
          }
          tailPivot.rotation.z = Math.sin(t * 4.8) * 0.22;
        } else if (aiMode === 'graze' && !isMounted) {
          // Natural grazing: neck lowers gracefully to grass with gentle nibbling motion
          neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 1.02 + Math.sin(t * 2.8) * 0.06, animLerp * 0.55);
          neckPivot.rotation.y = THREE.MathUtils.lerp(neckPivot.rotation.y, Math.sin(t * 0.55) * 0.18, animLerp * 0.5);
          headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, -0.35 + Math.sin(t * 4.2) * 0.07, animLerp * 0.6);
          headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, 0, animLerp);
          tailPivot.rotation.x = THREE.MathUtils.lerp(tailPivot.rotation.x, -0.05, animLerp);
          tailPivot.rotation.z = Math.sin(t * 1.4) * 0.10;
        } else {
          // Relaxed alert standing, looking gently around with ear flicks & tail swish
          neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 0.04 + Math.sin(t * 0.9) * 0.04, animLerp * 0.6);
          neckPivot.rotation.y = THREE.MathUtils.lerp(neckPivot.rotation.y, Math.sin(t * 0.42) * 0.22, animLerp * 0.5);
          headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, Math.sin(t * 0.7) * 0.05, animLerp * 0.6);
          headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, Math.sin(t * 0.55) * 0.18, animLerp * 0.6);
          tailPivot.rotation.x = THREE.MathUtils.lerp(tailPivot.rotation.x, -0.04, animLerp);
          tailPivot.rotation.z = Math.sin(t * 1.9) * 0.14;
        }
        tailTipPivot.rotation.x = Math.sin(t * 1.9 + 0.5) * 0.08;
      }

      // Natural subtle ear twitches
      const earTwitch = Math.pow(Math.max(0, Math.sin(t * 1.3)), 10) * 0.28;
      earL.rotation.z = 0.18 + earTwitch;
      earR.rotation.z = -0.18 - earTwitch * 0.7;
    },

    dispose(): void {
      coatMat.dispose();
      lowerLegMat.dispose();
      maneMat.dispose();
      muzzleMat.dispose();
      hoofMat.dispose();
      eyeMat.dispose();
      leatherMat.dispose();
      padMat.dispose();
      metalMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}
