import * as THREE from 'three';
import type { EnvironmentRequirement, PropKitId } from './companionAnimationsCatalog';

export interface EnvironmentCheckResult {
  ok: boolean;
  reason?: string;
}

export interface PropSeatTransform {
  position: THREE.Vector3;
  rotationY: number;
  isSeated: boolean;
}

export interface SpawnedPropSession {
  sessionId: string;
  kit: PropKitId;
  root: THREE.Group;
  center: THREE.Vector3;
  yaw: number;
  participantSlots: PropSeatTransform[];
  /** Dynamic prop references for real-time choreography animation */
  refs: {
    shuttlecock?: THREE.Object3D;
    ball?: THREE.Object3D;
    rackets?: THREE.Object3D[];
    books?: THREE.Object3D[];
    phone?: THREE.Object3D;
    phoneFlash?: THREE.Mesh;
    waterBottle?: THREE.Object3D;
    waterStream?: THREE.Mesh;
    waterParticles?: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; age: number; maxAge: number }>;
    splashParticles?: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; age: number; maxAge: number }>;
    bubbles?: Array<{ mesh: THREE.Mesh; baseOffset: THREE.Vector3; speed: number; phase: number }>;
    flames?: THREE.Mesh[];
    sparks?: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; age: number; maxAge: number }>;
    kite?: THREE.Object3D;
    kiteString?: THREE.Line;
    iceCream?: THREE.Object3D;
    chessPiece?: THREE.Object3D;
    cups?: THREE.Object3D[];
  };
  spawnProgress: number;
  closing: boolean;
  closeProgress: number;
}

const WATER_FRIENDLY_WORLDS = new Set([
  'paradise_island',
  'starlight_beach',
  'underwater_world',
  'birthday_surprise_island',
]);

const INDOOR_ONLY_WORLDS = new Set(['huggamug_cafe']);

const NO_FIRE_WORLDS = new Set([
  'underwater_world',
  'galaxy_zone',
  'huggamug_cafe',
  'rapid_tech',
]);

/**
 * Automatic Interaction Props & Temporary Environment Manager.
 * - Tracks every active interaction by unique `sessionId`.
 * - Strictly isolates temporary spawned props inside its own root group.
 * - Never touches or deletes permanent world furniture or scenery.
 * - Reuses shared geometries & materials for smooth 60 FPS performance.
 */
export class InteractionPropsSystem {
  readonly root = new THREE.Group();
  private sessions = new Map<string, SpawnedPropSession>();
  private nextSessionSeq = 1;

  // Shared pooled materials (avoid per-spawn shader compilation)
  private readonly matWood = new THREE.MeshStandardMaterial({ color: 0x7b5034, roughness: 0.68, metalness: 0.06 });
  private readonly matDarkWood = new THREE.MeshStandardMaterial({ color: 0x4d311f, roughness: 0.72, metalness: 0.08 });
  private readonly matPorcelain = new THREE.MeshStandardMaterial({ color: 0xfaf5ee, roughness: 0.22, metalness: 0.05 });
  private readonly matGold = new THREE.MeshStandardMaterial({ color: 0xe8be58, roughness: 0.25, metalness: 0.82 });
  private readonly matTea = new THREE.MeshStandardMaterial({ color: 0x9c5524, roughness: 0.2 });
  private readonly matBlanket = new THREE.MeshStandardMaterial({ color: 0xe66a88, roughness: 0.88 });
  private readonly matBlanketAccent = new THREE.MeshStandardMaterial({ color: 0xfff3e6, roughness: 0.86 });
  private readonly matStone = new THREE.MeshStandardMaterial({ color: 0x70747d, roughness: 0.88 });
  private readonly matWaterBottle = new THREE.MeshStandardMaterial({
    color: 0x62d6ff,
    transparent: true,
    opacity: 0.72,
    roughness: 0.14,
    metalness: 0.1,
  });
  private readonly matWaterDrop = new THREE.MeshStandardMaterial({
    color: 0x92ecff,
    emissive: 0x2692c8,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.82,
    roughness: 0.1,
  });
  private readonly matBubble = new THREE.MeshStandardMaterial({
    color: 0xc2f6ff,
    emissive: 0x86c6ff,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.56,
    roughness: 0.08,
  });
  private readonly matFlame = new THREE.MeshStandardMaterial({
    color: 0xffb844,
    emissive: 0xff6a18,
    emissiveIntensity: 1.65,
    transparent: true,
    opacity: 0.9,
    roughness: 0.3,
  });
  private readonly matPhoneBody = new THREE.MeshStandardMaterial({ color: 0x1d2030, roughness: 0.28, metalness: 0.7 });
  private readonly matPhoneScreen = new THREE.MeshStandardMaterial({
    color: 0x9ce2ff,
    emissive: 0x4ca8ff,
    emissiveIntensity: 0.95,
  });

  // Shared pooled geometries
  private readonly geoDrop = new THREE.SphereGeometry(0.026, 6, 5);
  private readonly geoBubble = new THREE.SphereGeometry(0.065, 10, 8);
  private readonly geoSpark = new THREE.SphereGeometry(0.018, 5, 4);

  constructor() {
    this.root.name = 'TemporaryInteractionPropsRoot';
  }

  /**
   * Validates whether the current world & ground surface support the requested interaction.
   */
  checkEnvironment(req: EnvironmentRequirement, worldKey: string | null): EnvironmentCheckResult {
    if (!worldKey) {
      return { ok: false, reason: 'Enter a playable world first.' };
    }
    if (req === 'any') return { ok: true };
    if (req === 'water_area') {
      if (!WATER_FRIENDLY_WORLDS.has(worldKey)) {
        return {
          ok: false,
          reason: 'Requires a water or beach area (Paradise Island, Starlight Beach, Birthday Island, or Underwater World).',
        };
      }
      return { ok: true };
    }
    if (req === 'safe_fire') {
      if (NO_FIRE_WORLDS.has(worldKey)) {
        return {
          ok: false,
          reason: 'Campfires are only safe in open outdoor worlds.',
        };
      }
      return { ok: true };
    }
    if (req === 'outdoor_open') {
      if (INDOOR_ONLY_WORLDS.has(worldKey) || worldKey === 'underwater_world' || worldKey === 'galaxy_zone') {
        return {
          ok: false,
          reason: 'Requires an open outdoor area.',
        };
      }
      return { ok: true };
    }
    if (req === 'dry_land') {
      if (worldKey === 'underwater_world') {
        return {
          ok: false,
          reason: 'Not suitable deep underwater.',
        };
      }
      return { ok: true };
    }
    return { ok: true };
  }

  /**
   * Finds a clean, flat, walkable anchor point near Sishna for spawning props and positioning participants.
   */
  findSuitableAnchor(
    origin: THREE.Vector3,
    facingYaw: number,
    sampleY: (x: number, z: number) => number | null
  ): THREE.Vector3 {
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    const rightX = Math.cos(facingYaw);
    const rightZ = -Math.sin(facingYaw);

    const candidates: Array<[number, number]> = [
      [origin.x + fwdX * 1.35, origin.z + fwdZ * 1.35],
      [origin.x, origin.z],
      [origin.x + rightX * 1.4, origin.z + rightZ * 1.4],
      [origin.x - rightX * 1.4, origin.z - rightZ * 1.4],
    ];

    for (const [cx, cz] of candidates) {
      const cy = sampleY(cx, cz);
      if (cy === null) continue;
      const y1 = sampleY(cx + 1.1, cz);
      const y2 = sampleY(cx - 1.1, cz);
      const y3 = sampleY(cx, cz + 1.1);
      const y4 = sampleY(cx, cz - 1.1);
      if (
        y1 !== null &&
        y2 !== null &&
        y3 !== null &&
        y4 !== null &&
        Math.abs(y1 - cy) < 0.45 &&
        Math.abs(y2 - cy) < 0.45 &&
        Math.abs(y3 - cy) < 0.45 &&
        Math.abs(y4 - cy) < 0.45
      ) {
        return new THREE.Vector3(cx, cy, cz);
      }
    }

    const fallbackY = sampleY(origin.x, origin.z) ?? origin.y;
    return new THREE.Vector3(origin.x, fallbackY, origin.z);
  }

  /**
   * Spawns temporary props for an interaction session and computes exact participant slots.
   */
  spawnSession(
    kit: PropKitId,
    center: THREE.Vector3,
    yaw: number,
    participantCount: number,
    sampleY: (x: number, z: number) => number | null
  ): SpawnedPropSession {
    const sessionId = `props_sess_${this.nextSessionSeq++}`;
    const sessGroup = new THREE.Group();
    sessGroup.name = `TempPropSession_${sessionId}_${kit}`;
    sessGroup.userData.isTemporaryInteractionProp = true;
    sessGroup.userData.interactionSessionId = sessionId;
    sessGroup.position.copy(center);
    sessGroup.rotation.y = yaw;
    sessGroup.scale.setScalar(0.01); // Smooth pop/fade-in transition

    const refs: SpawnedPropSession['refs'] = {};
    const participantSlots: PropSeatTransform[] = [];

    const toWorldSlot = (lx: number, lz: number, localRotY: number, isSeated: boolean): PropSeatTransform => {
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const wx = center.x + lx * cos + lz * sin;
      const wz = center.z - lx * sin + lz * cos;
      const wy = sampleY(wx, wz) ?? center.y;
      return {
        position: new THREE.Vector3(wx, wy, wz),
        rotationY: yaw + localRotY,
        isSeated,
      };
    };

    const addChair = (lx: number, lz: number, rotY: number) => {
      const chair = new THREE.Group();
      chair.position.set(lx, 0, lz);
      chair.rotation.y = rotY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.46), this.matWood);
      seat.position.y = 0.44;
      seat.castShadow = true;
      seat.receiveShadow = true;
      chair.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.05), this.matWood);
      back.position.set(0, 0.69, -0.205);
      back.castShadow = true;
      chair.add(back);
      for (const [legX, legZ] of [
        [-0.19, -0.19],
        [0.19, -0.19],
        [-0.19, 0.19],
        [0.19, 0.19],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.44, 6), this.matDarkWood);
        leg.position.set(legX, 0.22, legZ);
        chair.add(leg);
      }
      sessGroup.add(chair);
    };

    const addTable = (radius = 0.56, height = 0.74) => {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, 0.06, 20), this.matWood);
      top.position.y = height;
      top.castShadow = true;
      top.receiveShadow = true;
      sessGroup.add(top);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, height - 0.04, 10), this.matDarkWood);
      stem.position.y = (height - 0.04) * 0.5;
      sessGroup.add(stem);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 16), this.matDarkWood);
      base.position.y = 0.025;
      sessGroup.add(base);
    };

    // ==================== BUILD KIT-SPECIFIC PROPS & PARTICIPANT SLOTS ====================
    if (kit === 'tea_set' || kit === 'chess_set' || kit === 'drawing_set' || kit === 'board_game_set') {
      addTable(kit === 'board_game_set' ? 0.64 : 0.56, 0.74);

      const seatRadius = 0.92;
      const seatAngles =
        participantCount === 1
          ? [0]
          : participantCount === 2
            ? [-Math.PI * 0.5, Math.PI * 0.5]
            : [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

      for (const a of seatAngles) {
        const sx = Math.sin(a) * seatRadius;
        const sz = Math.cos(a) * seatRadius;
        const faceCenter = Math.atan2(-sx, -sz);
        addChair(sx, sz, faceCenter);
        participantSlots.push(toWorldSlot(sx, sz, faceCenter, true));
      }

      if (kit === 'tea_set') {
        // Kettle
        const kettle = new THREE.Group();
        kettle.position.set(0, 0.77, 0);
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), this.matPorcelain);
        body.position.y = 0.09;
        kettle.add(body);
        const lid = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), this.matGold);
        lid.position.y = 0.21;
        kettle.add(lid);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.11, 6), this.matPorcelain);
        spout.position.set(0.11, 0.11, 0);
        spout.rotation.z = -0.8;
        kettle.add(spout);
        sessGroup.add(kettle);

        // Cups & saucers for each participant
        refs.cups = [];
        for (const a of seatAngles) {
          const cx = Math.sin(a) * 0.34;
          const cz = Math.cos(a) * 0.34;
          const cupGroup = new THREE.Group();
          cupGroup.position.set(cx, 0.77, cz);
          const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.014, 12), this.matPorcelain);
          cupGroup.add(saucer);
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.068, 10), this.matPorcelain);
          cup.position.y = 0.042;
          cupGroup.add(cup);
          const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.01, 10), this.matTea);
          tea.position.y = 0.068;
          cupGroup.add(tea);
          sessGroup.add(cupGroup);
          refs.cups.push(cupGroup);
        }

        // Snack plate
        const snackPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.018, 14), this.matGold);
        snackPlate.position.set(0.16, 0.78, -0.18);
        sessGroup.add(snackPlate);
        for (let b = 0; b < 3; b++) {
          const biscuit = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.022, 8),
            new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.75 })
          );
          biscuit.position.set(0.16 + (b - 1) * 0.04, 0.80, -0.18 + (b % 2) * 0.03);
          sessGroup.add(biscuit);
        }
      } else if (kit === 'chess_set') {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.54), this.matDarkWood);
        board.position.y = 0.785;
        sessGroup.add(board);
        const lightSqMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.45 });
        const darkSqMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.55 });
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const sq = new THREE.Mesh(
              new THREE.BoxGeometry(0.115, 0.008, 0.115),
              (r + c) % 2 === 0 ? lightSqMat : darkSqMat
            );
            sq.position.set(-0.17 + c * 0.115, 0.804, -0.17 + r * 0.115);
            sessGroup.add(sq);
          }
        }
        // Sculpted chess pieces
        const whitePieceMat = new THREE.MeshStandardMaterial({ color: 0xfaf2e4, roughness: 0.3 });
        const blackPieceMat = new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.35 });
        for (let i = 0; i < 6; i++) {
          const wp = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 8), whitePieceMat);
          wp.position.set(-0.18 + (i % 3) * 0.12, 0.85, -0.16 + Math.floor(i / 3) * 0.10);
          sessGroup.add(wp);
          const bp = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 8), blackPieceMat);
          bp.position.set(-0.18 + (i % 3) * 0.12, 0.85, 0.08 + Math.floor(i / 3) * 0.10);
          sessGroup.add(bp);
          if (i === 1) refs.chessPiece = wp;
        }
      } else if (kit === 'drawing_set') {
        const paperMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.9 });
        for (const a of seatAngles) {
          const paper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.008, 0.20), paperMat);
          paper.position.set(Math.sin(a) * 0.28, 0.778, Math.cos(a) * 0.28);
          paper.rotation.y = a;
          sessGroup.add(paper);
        }
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.10, 10), this.matGold);
        cup.position.set(0, 0.82, 0);
        sessGroup.add(cup);
        const crayonCols = [0xff5277, 0x4ec8ff, 0xffd044, 0x5ee088];
        crayonCols.forEach((col, i) => {
          const pencil = new THREE.Mesh(
            new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })
          );
          pencil.position.set(Math.cos(i * 1.5) * 0.02, 0.88, Math.sin(i * 1.5) * 0.02);
          pencil.rotation.z = (i - 1.5) * 0.12;
          sessGroup.add(pencil);
        });
      } else if (kit === 'board_game_set') {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.024, 0.62),
          new THREE.MeshStandardMaterial({ color: 0x2f5f9e, roughness: 0.5 })
        );
        board.position.y = 0.785;
        sessGroup.add(board);
        const tokenCols = [0xff6b8b, 0x64d8ff, 0xffd966, 0x7ae89c];
        tokenCols.forEach((col, i) => {
          const tk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.03, 0.06, 10),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
          );
          tk.position.set(-0.15 + (i % 2) * 0.30, 0.825, -0.12 + Math.floor(i / 2) * 0.24);
          sessGroup.add(tk);
        });
      }
    } else if (kit === 'picnic_set') {
      // Checkered picnic blanket
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.025, 2.2), this.matBlanket);
      blanket.position.y = 0.015;
      blanket.receiveShadow = true;
      sessGroup.add(blanket);
      for (let i = -2; i <= 2; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.028, 0.18), this.matBlanketAccent);
        stripe.position.set(0, 0.016, i * 0.44);
        sessGroup.add(stripe);
      }
      // Woven picnic basket
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.30), this.matWood);
      basket.position.set(0, 0.14, -0.25);
      basket.castShadow = true;
      sessGroup.add(basket);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 14, Math.PI), this.matDarkWood);
      handle.position.set(0, 0.25, -0.25);
      sessGroup.add(handle);
      // Plates & drinks
      for (let p = 0; p < participantCount; p++) {
        const ang = (p / Math.max(1, participantCount)) * Math.PI * 2 + 0.4;
        const px = Math.sin(ang) * 0.46;
        const pz = Math.cos(ang) * 0.42 + 0.12;
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.015, 12), this.matPorcelain);
        plate.position.set(px, 0.04, pz);
        sessGroup.add(plate);
        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.028, 0.095, 10),
          new THREE.MeshStandardMaterial({ color: 0xffa652, transparent: true, opacity: 0.78 })
        );
        glass.position.set(px + 0.14, 0.08, pz);
        sessGroup.add(glass);

        const seatX = Math.sin(ang) * 0.92;
        const seatZ = Math.cos(ang) * 0.85;
        participantSlots.push(toWorldSlot(seatX, seatZ, Math.atan2(-seatX, -seatZ), true));
      }
    } else if (kit === 'campfire_set') {
      // Stone ring
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), this.matStone);
        stone.position.set(Math.cos(a) * 0.56, 0.08, Math.sin(a) * 0.56);
        stone.scale.set(1.2, 0.7, 1.0);
        sessGroup.add(stone);
      }
      // Crossed firewood logs
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 8), this.matDarkWood);
        log.rotation.z = Math.PI * 0.44;
        log.rotation.y = (i * Math.PI) / 4;
        log.position.y = 0.11;
        sessGroup.add(log);
      }
      // Animated flame cones + rising sparks
      refs.flames = [];
      for (let f = 0; f < 3; f++) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16 - f * 0.03, 0.48 + f * 0.12, 8), this.matFlame);
        flame.position.set((f - 1) * 0.08, 0.28 + f * 0.04, (f === 1 ? 0.05 : -0.04));
        sessGroup.add(flame);
        refs.flames.push(flame);
      }
      refs.sparks = [];
      for (let s = 0; s < 14; s++) {
        const sp = new THREE.Mesh(this.geoSpark, this.matFlame);
        sp.position.set((Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3);
        sessGroup.add(sp);
        refs.sparks.push({
          mesh: sp,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.25),
          age: Math.random() * 1.4,
          maxAge: 1.2 + Math.random() * 0.8,
        });
      }

      // Safe-distance log seats around the fire (1.68m radius)
      const logAngles =
        participantCount === 1
          ? [0]
          : participantCount === 2
            ? [-0.7, 0.7]
            : [-1.1, 0, 1.1];
      for (const a of logAngles) {
        const lx = Math.sin(a) * 1.68;
        const lz = Math.cos(a) * 1.68;
        const faceFire = Math.atan2(-lx, -lz);
        const logSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.85, 10), this.matWood);
        logSeat.rotation.z = Math.PI / 2;
        logSeat.rotation.y = faceFire;
        logSeat.position.set(lx, 0.22, lz);
        logSeat.castShadow = true;
        sessGroup.add(logSeat);
        participantSlots.push(toWorldSlot(lx, lz, faceFire, true));
      }
    } else if (kit === 'reading_set') {
      const offsets =
        participantCount === 1 ? [0] : participantCount === 2 ? [-0.55, 0.55] : [-0.95, 0, 0.95];
      refs.books = [];
      for (const ox of offsets) {
        addChair(ox, 0, 0);
        participantSlots.push(toWorldSlot(ox, 0, 0, true));
        const book = new THREE.Group();
        const coverL = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.014, 0.20),
          new THREE.MeshStandardMaterial({ color: 0x7c48b8, roughness: 0.6 })
        );
        coverL.position.x = -0.065;
        coverL.rotation.z = 0.22;
        const coverR = coverL.clone();
        coverR.position.x = 0.065;
        coverR.rotation.z = -0.22;
        const pages = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.016, 0.18),
          new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.9 })
        );
        pages.position.y = 0.012;
        book.add(coverL, coverR, pages);
        book.position.set(ox, 0.92, 0.34);
        book.rotation.x = 0.45;
        sessGroup.add(book);
        refs.books.push(book);
      }
    } else if (kit === 'badminton_set') {
      // Wide open court spacing for real shuttlecock flight!
      const coords: Array<[number, number]> =
        participantCount === 2
          ? [[-1.75, 0], [1.75, 0]]
          : [[-1.85, 0.55], [1.85, 0.55], [0, -1.65]];
      refs.rackets = [];
      for (const [cx, cz] of coords) {
        const faceCenter = Math.atan2(-cx, -cz);
        participantSlots.push(toWorldSlot(cx, cz, faceCenter, false));

        const racket = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.26, 6), this.matDarkWood);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 6), this.matGold);
        shaft.position.y = 0.22;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 6, 18), this.matGold);
        rim.position.y = 0.44;
        rim.scale.set(0.85, 1.12, 1);
        const meshNet = new THREE.Mesh(
          new THREE.CircleGeometry(0.10, 12),
          new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        meshNet.position.y = 0.44;
        meshNet.scale.set(0.85, 1.12, 1);
        racket.add(handle, shaft, rim, meshNet);
        racket.position.set(cx, 1.05, cz);
        sessGroup.add(racket);
        refs.rackets.push(racket);
      }
      // Shuttlecock
      const shuttle = new THREE.Group();
      const cork = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), this.matPorcelain);
      const skirt = new THREE.Mesh(
        new THREE.ConeGeometry(0.052, 0.085, 10, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.4 })
      );
      skirt.position.y = 0.05;
      shuttle.add(cork, skirt);
      shuttle.position.set(0, 1.8, 0);
      sessGroup.add(shuttle);
      refs.shuttlecock = shuttle;
    } else if (kit === 'ball_prop') {
      participantSlots.push(toWorldSlot(-1.55, 0, Math.PI * 0.5, false));
      participantSlots.push(toWorldSlot(1.55, 0, -Math.PI * 0.5, false));
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xff7096, emissive: 0x330816, roughness: 0.35 })
      );
      ball.castShadow = true;
      ball.position.set(0, 1.3, 0);
      sessGroup.add(ball);
      refs.ball = ball;
    } else if (kit === 'water_bottle_prop') {
      // Sishna on left (-0.42), Aswin on right (+0.42) facing each other for Water Bottle Surprise!
      participantSlots.push(toWorldSlot(-0.42, 0, Math.PI * 0.5, false));
      participantSlots.push(toWorldSlot(0.42, 0, -Math.PI * 0.5, false));

      const bottle = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.22, 12), this.matWaterBottle);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.045, 10), this.matWaterBottle);
      neck.position.y = 0.13;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.025, 10),
        new THREE.MeshStandardMaterial({ color: 0x1c78c8, roughness: 0.35 })
      );
      cap.position.y = 0.16;
      bottle.add(body, neck, cap);
      bottle.position.set(-0.20, 1.25, 0.12);
      sessGroup.add(bottle);
      refs.waterBottle = bottle;

      // Active pouring water stream cylinder
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.42, 8), this.matWaterDrop);
      stream.visible = false;
      sessGroup.add(stream);
      refs.waterStream = stream;

      // Water splash droplets bursting off Aswin's head & shoulders
      refs.waterParticles = [];
      for (let i = 0; i < 24; i++) {
        const drop = new THREE.Mesh(this.geoDrop, this.matWaterDrop);
        drop.visible = false;
        sessGroup.add(drop);
        refs.waterParticles.push({
          mesh: drop,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.1,
            0.35 + Math.random() * 0.75,
            (Math.random() - 0.5) * 1.1
          ),
          age: Math.random() * 0.65,
          maxAge: 0.55 + Math.random() * 0.35,
        });
      }
    } else if (kit === 'water_splash_fx') {
      participantSlots.push(toWorldSlot(-1.05, 0, Math.PI * 0.5, false));
      participantSlots.push(toWorldSlot(1.05, 0, -Math.PI * 0.5, false));
      refs.splashParticles = [];
      for (let i = 0; i < 26; i++) {
        const drop = new THREE.Mesh(this.geoDrop, this.matWaterDrop);
        drop.scale.setScalar(1.3);
        sessGroup.add(drop);
        refs.splashParticles.push({
          mesh: drop,
          vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 1.2),
          age: Math.random() * 0.8,
          maxAge: 0.65 + Math.random() * 0.35,
        });
      }
    } else if (kit === 'bubbles_prop') {
      const xs = participantCount === 1 ? [0] : [-0.55, 0.55];
      xs.forEach((x) => participantSlots.push(toWorldSlot(x, 0, 0, false)));
      refs.bubbles = [];
      for (let i = 0; i < 22; i++) {
        const b = new THREE.Mesh(this.geoBubble, this.matBubble);
        const baseOffset = new THREE.Vector3((Math.random() - 0.5) * 1.8, 0.9 + Math.random() * 0.4, 0.2 + (Math.random() - 0.5) * 1.2);
        b.position.copy(baseOffset);
        b.scale.setScalar(0.55 + Math.random() * 0.85);
        sessGroup.add(b);
        refs.bubbles.push({
          mesh: b,
          baseOffset,
          speed: 0.45 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2,
        });
      }
    } else if (kit === 'selfie_prop') {
      if (participantCount === 1) {
        participantSlots.push(toWorldSlot(0, 0, 0, false));
      } else if (participantCount === 2) {
        participantSlots.push(toWorldSlot(-0.34, 0, 0.14, false));
        participantSlots.push(toWorldSlot(0.34, 0, -0.14, false));
      } else {
        participantSlots.push(toWorldSlot(0, 0.08, 0, false));
        participantSlots.push(toWorldSlot(-0.62, -0.06, 0.22, false));
        participantSlots.push(toWorldSlot(0.62, -0.06, -0.22, false));
      }
      const phone = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.155, 0.012), this.matPhoneBody);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.14, 0.004), this.matPhoneScreen);
      screen.position.z = -0.006;
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff8d6,
          emissiveIntensity: 3.0,
          transparent: true,
          opacity: 0,
        })
      );
      flash.position.z = -0.03;
      phone.add(body, screen, flash);
      phone.position.set(0.18, 1.44, 0.58);
      sessGroup.add(phone);
      refs.phone = phone;
      refs.phoneFlash = flash;
    } else if (kit === 'ice_cream_prop') {
      participantSlots.push(toWorldSlot(0, 0, 0, false));
      const coneGrp = new THREE.Group();
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.13, 10),
        new THREE.MeshStandardMaterial({ color: 0xdba05c, roughness: 0.8 })
      );
      cone.rotation.x = Math.PI;
      const scoop = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xffb6d2, roughness: 0.45 })
      );
      scoop.position.y = 0.075;
      coneGrp.add(cone, scoop);
      coneGrp.position.set(0.18, 1.18, 0.28);
      sessGroup.add(coneGrp);
      refs.iceCream = coneGrp;
    } else if (kit === 'kite_prop') {
      participantSlots.push(toWorldSlot(0, 0, 0, false));
      const kite = new THREE.Group();
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0xff6b9d, emissive: 0x441022, roughness: 0.4 })
      );
      diamond.scale.set(0.85, 1.25, 0.08);
      kite.add(diamond);
      kite.position.set(0.6, 4.6, 1.8);
      sessGroup.add(kite);
      refs.kite = kite;

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0.18, 1.25, 0.24),
        kite.position.clone(),
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xfff6e0 });
      const kiteString = new THREE.Line(lineGeo, lineMat);
      sessGroup.add(kiteString);
      refs.kiteString = kiteString;
    } else if (kit === 'cooking_set') {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.86, 0.65), this.matWood);
      counter.position.set(0, 0.43, -0.45);
      counter.castShadow = true;
      counter.receiveShadow = true;
      sessGroup.add(counter);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.05, 0.70), this.matPorcelain);
      top.position.set(0, 0.88, -0.45);
      sessGroup.add(top);
      // Mixing bowl + vegetables + pot
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), this.matGold);
      bowl.position.set(-0.45, 0.99, -0.45);
      sessGroup.add(bowl);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.16, 12), this.matPhoneBody);
      pot.position.set(0.45, 0.98, -0.45);
      sessGroup.add(pot);
      const xs = participantCount === 1 ? [0] : participantCount === 2 ? [-0.48, 0.48] : [-0.72, 0, 0.72];
      xs.forEach((x) => participantSlots.push(toWorldSlot(x, 0.35, Math.PI, false)));
    } else {
      // 'none' — open space formation (1, 2, or 3 characters)
      if (participantCount === 1) {
        participantSlots.push(toWorldSlot(0, 0, 0, false));
      } else if (participantCount === 2) {
        participantSlots.push(toWorldSlot(-0.62, 0, Math.PI * 0.5, false));
        participantSlots.push(toWorldSlot(0.62, 0, -Math.PI * 0.5, false));
      } else {
        participantSlots.push(toWorldSlot(0, 0.35, 0, false));
        participantSlots.push(toWorldSlot(-0.95, -0.15, 0.28, false));
        participantSlots.push(toWorldSlot(0.95, -0.15, -0.28, false));
      }
    }

    this.root.add(sessGroup);
    const session: SpawnedPropSession = {
      sessionId,
      kit,
      root: sessGroup,
      center: center.clone(),
      yaw,
      participantSlots,
      refs,
      spawnProgress: 0,
      closing: false,
      closeProgress: 0,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  /**
   * Begins smooth fade/shrink cleanup for a single session (leaving all other sessions and permanent world furniture intact).
   */
  endSession(sessionId: string): void {
    const sess = this.sessions.get(sessionId);
    if (!sess) return;
    sess.closing = true;
  }

  /**
   * Immediately removes all temporary interaction props (e.g. on world switch).
   */
  clearAllSessions(): void {
    for (const sess of this.sessions.values()) {
      if (sess.root.parent === this.root) {
        this.root.remove(sess.root);
      }
    }
    this.sessions.clear();
  }

  getActiveSessionCount(): number {
    return this.sessions.size;
  }

  /**
   * Updates spawn/cleanup scale animations and real-time prop motion (water streams, shuttlecock, bubbles, fire, etc.).
   */
  update(dt: number, elapsed: number, sessionAnimPhase?: Map<string, number>): void {
    for (const [id, sess] of this.sessions.entries()) {
      if (sess.closing) {
        sess.closeProgress = Math.min(1, sess.closeProgress + dt / 0.28);
        const s = Math.max(0.01, 1 - sess.closeProgress);
        sess.root.scale.setScalar(s);
        if (sess.closeProgress >= 1) {
          if (sess.root.parent === this.root) {
            this.root.remove(sess.root);
          }
          this.sessions.delete(id);
        }
        continue;
      }

      if (sess.spawnProgress < 1) {
        sess.spawnProgress = Math.min(1, sess.spawnProgress + dt / 0.34);
        const ease = 1 - Math.pow(1 - sess.spawnProgress, 3);
        sess.root.scale.setScalar(Math.max(0.01, ease));
      }

      const phase = sessionAnimPhase?.get(id) ?? 0;

      // 1. Water Bottle Surprise: pouring stream + head splashes!
      if (sess.kit === 'water_bottle_prop' && sess.refs.waterBottle && sess.refs.waterStream && sess.refs.waterParticles) {
        const bottle = sess.refs.waterBottle;
        const stream = sess.refs.waterStream;
        const pouring = phase >= 0.22 && phase <= 0.58;
        if (phase < 0.22) {
          // Sishna lifts bottle smoothly up above Aswin's head!
          const liftT = phase / 0.22;
          bottle.position.set(
            THREE.MathUtils.lerp(-0.18, 0.34, liftT),
            THREE.MathUtils.lerp(1.18, 2.02, liftT),
            0.08
          );
          bottle.rotation.z = THREE.MathUtils.lerp(0, -1.65, liftT);
          stream.visible = false;
        } else if (pouring) {
          // Tilted pouring over Aswin's head (x=+0.42, head top y~1.72)
          bottle.position.set(0.36, 2.02 + Math.sin(elapsed * 12) * 0.02, 0.06);
          bottle.rotation.z = -2.25;
          stream.visible = true;
          stream.position.set(0.42, 1.78, 0.02);
          stream.scale.set(1 + Math.sin(elapsed * 24) * 0.14, 1, 1 + Math.cos(elapsed * 24) * 0.14);
        } else {
          // Sishna lowers bottle laughing
          const downT = Math.min(1, (phase - 0.58) / 0.18);
          bottle.position.set(
            THREE.MathUtils.lerp(0.36, -0.22, downT),
            THREE.MathUtils.lerp(2.02, 1.08, downT),
            0.12
          );
          bottle.rotation.z = THREE.MathUtils.lerp(-2.25, 0, downT);
          stream.visible = false;
        }

        const showSplashes = phase >= 0.24 && phase <= 0.72;
        for (const p of sess.refs.waterParticles) {
          p.mesh.visible = showSplashes;
          if (!showSplashes) continue;
          p.age += dt;
          if (p.age >= p.maxAge) {
            p.age = 0;
            p.mesh.position.set(0.42 + (Math.random() - 0.5) * 0.14, 1.66, (Math.random() - 0.5) * 0.14);
            p.vel.set((Math.random() - 0.5) * 1.3, 0.35 + Math.random() * 0.75, (Math.random() - 0.5) * 1.3);
          } else {
            p.vel.y -= 4.8 * dt;
            p.mesh.position.addScaledVector(p.vel, dt);
          }
        }
      }

      // 2. Water Splash Chase particles
      if (sess.kit === 'water_splash_fx' && sess.refs.splashParticles) {
        const dir = Math.sin(elapsed * 3.0) >= 0 ? 1 : -1;
        for (const p of sess.refs.splashParticles) {
          p.age += dt;
          if (p.age >= p.maxAge) {
            p.age = 0;
            p.mesh.position.set(-dir * 0.75, 0.55, (Math.random() - 0.5) * 0.3);
            p.vel.set(dir * (1.8 + Math.random() * 1.1), 1.35 + Math.random() * 0.8, (Math.random() - 0.5) * 0.9);
          } else {
            p.vel.y -= 4.2 * dt;
            p.mesh.position.addScaledVector(p.vel, dt);
          }
        }
      }

      // 3. Badminton Shuttlecock parabolic flight + racket swings
      if (sess.kit === 'badminton_set' && sess.refs.shuttlecock) {
        const cycle = (elapsed * 0.85) % 2;
        const forward = cycle < 1;
        const u = forward ? cycle : cycle - 1;
        const x = forward ? THREE.MathUtils.lerp(-1.45, 1.45, u) : THREE.MathUtils.lerp(1.45, -1.45, u);
        const y = 1.25 + Math.sin(u * Math.PI) * 1.65;
        sess.refs.shuttlecock.position.set(x, y, Math.sin(u * Math.PI) * 0.15);
        sess.refs.shuttlecock.rotation.z = forward ? -0.6 : 0.6;
        if (sess.refs.rackets) {
          sess.refs.rackets.forEach((r, idx) => {
            r.rotation.x = Math.sin(elapsed * 5.2 + idx * Math.PI) * 0.65;
          });
        }
      }

      // 4. Play Catch ball parabolic toss
      if (sess.kit === 'ball_prop' && sess.refs.ball) {
        const cycle = (elapsed * 0.75) % 2;
        const forward = cycle < 1;
        const u = forward ? cycle : cycle - 1;
        const x = forward ? THREE.MathUtils.lerp(-1.25, 1.25, u) : THREE.MathUtils.lerp(1.25, -1.25, u);
        const y = 1.15 + Math.sin(u * Math.PI) * 1.45;
        sess.refs.ball.position.set(x, y, 0);
        sess.refs.ball.rotation.z -= dt * 4.5;
      }

      // 5. Floating Soap Bubbles
      if (sess.kit === 'bubbles_prop' && sess.refs.bubbles) {
        for (const b of sess.refs.bubbles) {
          const rise = ((elapsed * b.speed + b.phase) % 2.4);
          b.mesh.position.set(
            b.baseOffset.x + Math.sin(elapsed * 1.8 + b.phase) * 0.22,
            b.baseOffset.y + rise,
            b.baseOffset.z + Math.cos(elapsed * 1.5 + b.phase) * 0.18
          );
        }
      }

      // 6. Campfire flickering flames & rising sparks
      if (sess.kit === 'campfire_set' && sess.refs.flames && sess.refs.sparks) {
        sess.refs.flames.forEach((f, idx) => {
          f.scale.set(
            0.9 + Math.sin(elapsed * 14 + idx * 2) * 0.16,
            0.85 + Math.sin(elapsed * 18 + idx) * 0.25,
            0.9 + Math.cos(elapsed * 13 + idx) * 0.16
          );
        });
        for (const sp of sess.refs.sparks) {
          sp.age += dt;
          if (sp.age >= sp.maxAge) {
            sp.age = 0;
            sp.mesh.position.set((Math.random() - 0.5) * 0.24, 0.22, (Math.random() - 0.5) * 0.24);
          } else {
            sp.mesh.position.addScaledVector(sp.vel, dt);
          }
        }
      }

      // 7. Kite flying overhead + updating string vertices
      if (sess.kit === 'kite_prop' && sess.refs.kite && sess.refs.kiteString) {
        sess.refs.kite.position.set(
          0.6 + Math.sin(elapsed * 1.7) * 0.85,
          4.5 + Math.sin(elapsed * 2.3) * 0.35,
          1.8 + Math.cos(elapsed * 1.3) * 0.45
        );
        sess.refs.kite.rotation.z = Math.sin(elapsed * 2.1) * 0.22;
        const posAttr = sess.refs.kiteString.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(1, sess.refs.kite.position.x, sess.refs.kite.position.y, sess.refs.kite.position.z);
        posAttr.needsUpdate = true;
      }

      // 8. Selfie camera flash pulse
      if (sess.kit === 'selfie_prop' && sess.refs.phoneFlash) {
        const flashMat = sess.refs.phoneFlash.material as THREE.MeshStandardMaterial;
        const flashPeak = Math.abs(phase - 0.55) < 0.07 ? 1 - Math.abs(phase - 0.55) / 0.07 : 0;
        flashMat.opacity = flashPeak * 0.92;
        sess.refs.phoneFlash.scale.setScalar(1 + flashPeak * 2.8);
      }

      // 9. Chess piece gentle move
      if (sess.kit === 'chess_set' && sess.refs.chessPiece) {
        const moveU = Math.min(1, Math.max(0, (phase - 0.25) / 0.25));
        sess.refs.chessPiece.position.z = THREE.MathUtils.lerp(-0.16, -0.02, moveU);
        sess.refs.chessPiece.position.y = 0.85 + Math.sin(moveU * Math.PI) * 0.09;
      }
    }
  }
}
