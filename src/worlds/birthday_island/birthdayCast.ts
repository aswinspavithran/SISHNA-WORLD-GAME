import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getSharedAswinAvatar, type AswinAvatar } from '../../aswinAvatar';
import {
  createMohananAvatar,
  createSwapnaAvatar,
  getSharedSahishnaAvatar,
  type FamilyAnimationMode,
  type FamilyExpression,
  type FamilyHumanAvatar,
} from '../../familyAvatars';
import { NpcNameLabelSystem } from '../aswins_surprise/npcNameLabelSystem';
import { sampleBirthdayWalkableY } from './birthdayTerrain';
import type {
  BirthdayInteractable,
  BirthdayNpcDialogueState,
  BirthdaySeatSpot,
  SpecialCakeRecipientId,
} from './birthdayTypes';

export type GuestActivityMode =
  | 'chat'
  | 'sit'
  | 'stroll'
  | 'admire'
  | 'photo'
  | 'clap'
  | 'dance'
  | 'eat_cake'
  | 'ceremony_watch';

interface InvitedGuestSpec {
  id: string;
  name: string;
  roleLabel: string;
  accentColor: string;
  modelPath: string;
  homeX: number;
  homeZ: number;
  ceremonyX: number;
  ceremonyZ: number;
  greeting: string;
  celebrationLine: string;
}

const INVITED_GUESTS: InvitedGuestSpec[] = [
  {
    id: 'niranjan',
    name: 'Niranjan',
    roleLabel: 'Friend',
    accentColor: '#7fd8ff',
    modelPath: 'assets/models/jec_bg_m_casual.glb',
    homeX: -7.5,
    homeZ: 10.5,
    ceremonyX: -5.4,
    ceremonyZ: 2.2,
    greeting: 'Happy Birthday, Sishna! This island looks unreal—what an awesome surprise celebration!',
    celebrationLine: 'Happy Birthday, Sishna! Save us a slice of that giant cake!',
  },
  {
    id: 'antony',
    name: 'Antony',
    roleLabel: 'Friend',
    accentColor: '#9be7a8',
    modelPath: 'assets/models/jec_bg_m_shirt_specs.glb',
    homeX: -5.8,
    homeZ: 11.4,
    ceremonyX: -4.2,
    ceremonyZ: -3.2,
    greeting: 'Happy Birthday, Sishna! Niranjan and I were just admiring all the lanterns and flower arches.',
    celebrationLine: 'Wishing you the best year ahead, Sishna! Those fireworks are going to look epic!',
  },
  {
    id: 'sneha',
    name: 'Sneha',
    roleLabel: 'Friend · CSE Dept',
    accentColor: '#ff9fd2',
    modelPath: 'assets/models/jec_sneha.glb',
    homeX: 7.4,
    homeZ: 9.8,
    ceremonyX: 5.2,
    ceremonyZ: 2.0,
    greeting: 'Happy Birthday, Sishna!! Everything is so aesthetic—we definitely have to click tons of photos at the Photo Garden!',
    celebrationLine: 'Happy Birthday, Sishna! Your cake looks gorgeous!',
  },
  {
    id: 'anusree',
    name: 'Anusree',
    roleLabel: 'ECE Friend',
    accentColor: '#f7b2ff',
    modelPath: 'assets/models/ece_anusree.glb',
    homeX: 9.2,
    homeZ: 8.6,
    ceremonyX: 4.5,
    ceremonyZ: -3.0,
    greeting: 'Happy Birthday, Sishna! The fairy lights and flower arches feel straight out of a dream.',
    celebrationLine: 'Happy Birthday, Sishna! Let’s all hit the Starlight Dance Floor after cake!',
  },
  {
    id: 'mubi',
    name: 'Mubi',
    roleLabel: 'ECE Friend',
    accentColor: '#ffd485',
    modelPath: 'assets/models/ece_mubi.glb',
    homeX: -28.0,
    homeZ: 16.5,
    ceremonyX: -6.2,
    ceremonyZ: -1.2,
    greeting: 'Happy Birthday, Sishna! Wishing you so much joy, peace, and success this year.',
    celebrationLine: 'Make the sweetest birthday wish, Sishna!',
  },
  {
    id: 'farah',
    name: 'Farah',
    roleLabel: 'ECE Friend',
    accentColor: '#a6e5ff',
    modelPath: 'assets/models/ece_farah.glb',
    homeX: -26.2,
    homeZ: 17.5,
    ceremonyX: 6.2,
    ceremonyZ: -1.0,
    greeting: 'Happy Birthday, Sishna! Mubi and I loved walking through the blossom garden on the way in.',
    celebrationLine: 'Cheers to 27 December! Happy Birthday, Sishna!',
  },
  {
    id: 'aravind',
    name: 'Aravind',
    roleLabel: 'ECE Friend',
    accentColor: '#8ad4b8',
    modelPath: 'assets/models/ece_aravind.glb',
    homeX: 28.5,
    homeZ: 36.0,
    ceremonyX: -2.8,
    ceremonyZ: -5.4,
    greeting: 'Happy Birthday, Sishna! The refreshment terrace has an incredible spread ready for everyone.',
    celebrationLine: 'Happy Birthday, Sishna! That cake ceremony was awesome!',
  },
  {
    id: 'amal',
    name: 'Amal',
    roleLabel: 'ECE Friend',
    accentColor: '#94bfff',
    modelPath: 'assets/models/ece_amal.glb',
    homeX: 30.2,
    homeZ: 37.2,
    ceremonyX: 2.8,
    ceremonyZ: -5.4,
    greeting: 'Happy Birthday, Sishna! Everyone from campus is so happy to celebrate with you today.',
    celebrationLine: 'Happy Birthday, Sishna! Time to dance and launch fireworks!',
  },
  {
    id: 'kiran',
    name: 'Kiran',
    roleLabel: 'ECE Friend',
    accentColor: '#ffb78c',
    modelPath: 'assets/models/ece_kiran.glb',
    homeX: -6.2,
    homeZ: -35.0,
    ceremonyX: 0.0,
    ceremonyZ: -6.2,
    greeting: 'Happy Birthday, Sishna! I was just checking out the Starlight Dance Floor—music is ready whenever you are!',
    celebrationLine: 'Happy Birthday, Sishna! Let’s celebrate!',
  },
  {
    id: 'jayan_sir',
    name: 'Jayan Sir',
    roleLabel: 'ECE Faculty',
    accentColor: '#ffe09e',
    modelPath: 'assets/models/faculty_jayan.glb',
    homeX: 11.0,
    homeZ: -9.5,
    ceremonyX: 5.8,
    ceremonyZ: 4.5,
    greeting: 'Warmest birthday wishes, Sishna. May you continue to shine brightly in everything you pursue.',
    celebrationLine: 'A very Happy Birthday to you, Sishna. Wonderful gathering!',
  },
  {
    id: 'neethu_maam',
    name: "Neethu Ma'am",
    roleLabel: 'ECE Faculty',
    accentColor: '#f5b8d9',
    modelPath: 'assets/models/faculty_neethu.glb',
    homeX: 12.6,
    homeZ: -8.2,
    ceremonyX: -5.8,
    ceremonyZ: 4.5,
    greeting: 'Happy Birthday, Sishna! What a lovely, graceful birthday island your family and friends prepared.',
    celebrationLine: 'Happy Birthday, Sishna! Wishing you a joyful year ahead!',
  },
  {
    id: 'athira_maam',
    name: "Athira Ma'am",
    roleLabel: 'ECE Faculty',
    accentColor: '#d4b8ff',
    modelPath: 'assets/models/faculty_athira.glb',
    homeX: -12.5,
    homeZ: -8.5,
    ceremonyX: -6.8,
    ceremonyZ: 1.5,
    greeting: 'Happy Birthday, Sishna! All the floral decorations and lights look truly magical.',
    celebrationLine: 'Happy Birthday, Sishna! Enjoy every moment of your special day!',
  },
  {
    id: 'lalu_sir',
    name: 'Lalu Sir',
    roleLabel: 'Mechanical Faculty',
    accentColor: '#a6d9ff',
    modelPath: 'assets/models/faculty_lalu.glb',
    homeX: -11.0,
    homeZ: -10.2,
    ceremonyX: 6.8,
    ceremonyZ: 1.5,
    greeting: 'Happy Birthday, Sishna! Wishing you great energy, curiosity, and happiness all year long.',
    celebrationLine: 'Happy Birthday, Sishna! Splendid celebration!',
  },
];

interface GuestRuntime {
  spec: InvitedGuestSpec;
  root: THREE.Group;
  model: THREE.Group | null;
  loaded: boolean;
  bones: Map<string, THREE.Bone>;
  restRot: Map<string, THREE.Euler>;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  rotY: number;
  activity: GuestActivityMode;
  timer: number;
  walkPhase: number;
  seatId: string | null;
  plateMesh: THREE.Mesh;
  hasCakePlate: boolean;
  updateAccum: number;
}

export interface BirthdayCastHandle {
  group: THREE.Group;
  onEnter(): void;
  onExit(): void;
  setLabelsVisible(visible: boolean): void;
  setCeremonyFormation(mode: 'free' | 'gather' | 'clap' | 'celebrate' | 'dance_party' | 'serve_cake'): void;
  setPhotoFormation(kind: 'family' | 'friends' | 'companions' | 'none'): void;
  stageSpecialSharing(recipientId: SpecialCakeRecipientId, direction: 'sishna_to_other' | 'other_to_sishna'): THREE.Vector3;
  endSpecialSharing(): void;
  getCompulsoryPosition(id: SpecialCakeRecipientId): THREE.Vector3;
  getCompanionPositions(): {
    aswin: { x: number; y: number; z: number; rotY: number };
    sahishna: { x: number; y: number; z: number; rotY: number };
  };
  setCompanionExternalControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
  getDialogueForGuest(guestId: string, ceremonyDone: boolean): BirthdayNpcDialogueState | null;
  getAttendeeSummary(): { compulsoryPresent: string[]; friendsAndStaffCount: number };
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    camera: THREE.PerspectiveCamera,
    options?: { pauseCompanionFollow?: boolean; sharingProgress?: number; sharingDirection?: 'sishna_to_other' | 'other_to_sishna' | null }
  ): void;
  dispose(): void;
}

/**
 * Manages all compulsory family & companions (Mother Swapna, Father Mohanan, Sahishna, Aswin)
 * plus 13 established friends & staff (Niranjan, Antony, Sneha, ECE friends, GECT faculty)
 * with natural autonomous activities, seat reservation, and synchronized ceremony reactions.
 */
export function createBirthdayCastSystem(
  seats: BirthdaySeatSpot[],
  interactables: BirthdayInteractable[]
): BirthdayCastHandle {
  const group = new THREE.Group();
  group.name = 'BirthdayCastGroup';

  const gltfLoader = new GLTFLoader();
  const labelSystem = new NpcNameLabelSystem();
  let labelsVisible = true;

  // ==================== 1. COMPULSORY FAMILY & COMPANIONS ====================
  // Swapna (Mother) & Mohanan (Father) are strictly limited to Sishna's Mansion & Birthday Surprise Island ONLY.
  const swapnaAvatar: FamilyHumanAvatar = createSwapnaAvatar();
  const mohananAvatar: FamilyHumanAvatar = createMohananAvatar();
  const sahishnaAvatar: FamilyHumanAvatar = getSharedSahishnaAvatar();
  const aswinAvatar: AswinAvatar = getSharedAswinAvatar();

  void swapnaAvatar.load();
  void mohananAvatar.load();
  void sahishnaAvatar.load();
  void aswinAvatar.load();

  interface CompulsoryRuntime {
    id: SpecialCakeRecipientId;
    name: string;
    roleLabel: string;
    accentColor: string;
    root: THREE.Group;
    homePos: THREE.Vector3;
    ceremonyPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    targetRotY: number;
    setAnim: (anim: FamilyAnimationMode, expr: FamilyExpression) => void;
    setSpeed: (s: number) => void;
    updateFn: (dt: number) => void;
    greeting: string;
  }

  const makePos = (x: number, z: number) => new THREE.Vector3(x, sampleBirthdayWalkableY(x, z) ?? 0.45, z);

  const compulsory: Record<SpecialCakeRecipientId, CompulsoryRuntime> = {
    swapna: {
      id: 'swapna',
      name: 'Swapna',
      roleLabel: 'Amma · Mother',
      accentColor: '#ffd28a',
      root: swapnaAvatar.root,
      homePos: makePos(-2.6, 5.2),
      ceremonyPos: makePos(-2.1, 1.4),
      targetPos: makePos(-2.6, 5.2),
      targetRotY: 0.4,
      setAnim: (a, e) => {
        swapnaAvatar.setMode(a);
        swapnaAvatar.setExpression(e);
      },
      setSpeed: (s) => swapnaAvatar.setMoveSpeed(s),
      updateFn: (dt) => swapnaAvatar.update(dt),
      greeting: 'Happy Birthday, Sishna mole! Achan, Sahishna, Aswin and all your friends put this whole island together for you!',
    },
    mohanan: {
      id: 'mohanan',
      name: 'Mohanan',
      roleLabel: 'Achan · Father',
      accentColor: '#9ed4ff',
      root: mohananAvatar.root,
      homePos: makePos(2.6, 5.2),
      ceremonyPos: makePos(2.1, 1.4),
      targetPos: makePos(2.6, 5.2),
      targetRotY: -0.4,
      setAnim: (a, e) => {
        mohananAvatar.setMode(a);
        mohananAvatar.setExpression(e);
      },
      setSpeed: (s) => mohananAvatar.setMoveSpeed(s),
      updateFn: (dt) => mohananAvatar.update(dt),
      greeting: 'Happy Birthday, Sishna! Seeing you smile on 27 December is our greatest gift. Come cut your cake whenever you’re ready!',
    },
    sahishna: {
      id: 'sahishna',
      name: 'Sahishna',
      roleLabel: 'Sister · Companion',
      accentColor: '#ffb8e8',
      root: sahishnaAvatar.root,
      homePos: makePos(-3.2, 56.5),
      ceremonyPos: makePos(-2.4, -1.5),
      targetPos: makePos(-3.2, 56.5),
      targetRotY: 0.25,
      setAnim: (a, e) => {
        sahishnaAvatar.setMode(a);
        sahishnaAvatar.setExpression(e);
      },
      setSpeed: (s) => sahishnaAvatar.setMoveSpeed(s),
      updateFn: (dt) => sahishnaAvatar.update(dt),
      greeting: 'HAPPY BIRTHDAY CHECHI!! Surprise!! Look at the fairy lights, the cake with your name, and the fireworks!',
    },
    aswin: {
      id: 'aswin',
      name: 'Aswin',
      roleLabel: 'Friend · Companion',
      accentColor: '#8ae2ff',
      root: aswinAvatar.root,
      homePos: makePos(3.2, 56.5),
      ceremonyPos: makePos(2.4, -1.5),
      targetPos: makePos(3.2, 56.5),
      targetRotY: -0.25,
      setAnim: (a, e) => {
        const mapped =
          a === 'excited' || a === 'blessing' || a === 'laugh'
            ? 'wave'
            : a === 'walk' || a === 'run' || a === 'sit_chair' || a === 'talk' || a === 'nod' || a === 'wave'
              ? a
              : 'idle';
        aswinAvatar.setMode(mapped);
        aswinAvatar.setExpression(e === 'surprised' ? 'happy' : e);
      },
      setSpeed: (s) => aswinAvatar.setMoveSpeed(s),
      updateFn: (dt) => aswinAvatar.update(dt),
      greeting: 'Happy Birthday, Sishna! Welcome to your Birthday Surprise Island—everyone from family and college is here to celebrate with you!',
    },
  };

  for (const c of Object.values(compulsory)) {
    interactables.push({
      id: `guest_${c.id}`,
      kind: 'guest_talk',
      label: `${c.name} (${c.roleLabel})`,
      actionVerb: `Talk to ${c.name}`,
      position: c.homePos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      radius: 3.0,
      guestId: c.id,
    });
  }

  // ==================== 2. INVITED FRIENDS & STAFF ====================
  const guests: GuestRuntime[] = [];
  const plateGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.02, 10);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.25 });

  INVITED_GUESTS.forEach((spec, idx) => {
    const gRoot = new THREE.Group();
    gRoot.name = `BirthdayGuest_${spec.id}`;
    const startPos = makePos(spec.homeX, spec.homeZ);
    gRoot.position.copy(startPos);
    group.add(gRoot);

    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.set(0.24, 1.05, 0.34);
    plateMesh.visible = false;
    gRoot.add(plateMesh);

    const rt: GuestRuntime = {
      spec,
      root: gRoot,
      model: null,
      loaded: false,
      bones: new Map(),
      restRot: new Map(),
      pos: startPos.clone(),
      targetPos: startPos.clone(),
      rotY: Math.atan2(-spec.homeX, -spec.homeZ),
      activity: idx % 3 === 0 ? 'chat' : idx % 3 === 1 ? 'admire' : 'stroll',
      timer: 2.5 + (idx % 5) * 1.4,
      walkPhase: idx * 0.9,
      seatId: null,
      plateMesh,
      hasCakePlate: false,
      updateAccum: 0,
    };

    // Load established GLB asynchronously
    gltfLoader.loadAsync(spec.modelPath).then((gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      if (Number.isFinite(box.min.y)) {
        model.position.y -= box.min.y;
      }
      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
        if (obj instanceof THREE.Bone) {
          rt.bones.set(obj.name, obj);
          rt.restRot.set(obj.name, obj.rotation.clone());
        }
      });
      rt.model = model;
      rt.loaded = true;
      gRoot.add(model);
    }).catch(() => {
      // Fallback simple stylized figure if a GLB fails to load
      const fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 1.1, 6, 8),
        new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.65 })
      );
      fallback.position.y = 0.85;
      gRoot.add(fallback);
      rt.loaded = true;
    });

    guests.push(rt);
    interactables.push({
      id: `guest_${spec.id}`,
      kind: 'guest_talk',
      label: `${spec.name} (${spec.roleLabel})`,
      actionVerb: `Chat with ${spec.name}`,
      position: startPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      radius: 2.8,
      guestId: spec.id,
    });
  });

  // ==================== FORMATION & AUTONOMOUS AI ====================
  let currentFormation: 'free' | 'gather' | 'clap' | 'celebrate' | 'dance_party' | 'serve_cake' = 'free';
  let activeSharingId: SpecialCakeRecipientId | null = null;
  let activePhotoMode: 'family' | 'friends' | 'companions' | 'none' = 'none';
  const externalControl = { aswin: false, sahishna: false };

  const releaseSeat = (g: GuestRuntime) => {
    if (!g.seatId) return;
    const s = seats.find((st) => st.id === g.seatId);
    if (s && s.occupiedBy === g.spec.id) {
      s.occupiedBy = null;
    }
    g.seatId = null;
  };

  const reserveFreeSeat = (g: GuestRuntime): BirthdaySeatSpot | null => {
    let best: BirthdaySeatSpot | null = null;
    let bestDist = Infinity;
    for (const s of seats) {
      if (s.occupiedBy !== null) continue;
      const d = Math.hypot(s.x - g.pos.x, s.z - g.pos.z);
      if (d < bestDist && d < 32) {
        bestDist = d;
        best = s;
      }
    }
    if (best) {
      best.occupiedBy = g.spec.id;
      g.seatId = best.id;
    }
    return best;
  };

  const pickNextAutonomousActivity = (g: GuestRuntime, idx: number) => {
    releaseSeat(g);
    const roll = (idx + Math.floor(Math.random() * 100)) % 6;
    if (roll === 0) {
      const seat = reserveFreeSeat(g);
      if (seat) {
        g.activity = 'sit';
        g.targetPos.set(seat.x, seat.y - 0.45, seat.z);
        g.timer = 9 + Math.random() * 7;
        return;
      }
    }
    if (roll === 1) {
      g.activity = 'photo';
      g.targetPos.copy(makePos(-31 + (Math.random() - 0.5) * 6, 14 + (Math.random() - 0.5) * 6));
      g.timer = 6 + Math.random() * 5;
    } else if (roll === 2) {
      g.activity = 'admire';
      const angle = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 24;
      g.targetPos.copy(makePos(Math.cos(angle) * r, Math.sin(angle) * r));
      g.timer = 7 + Math.random() * 6;
    } else if (roll === 3) {
      g.activity = 'eat_cake';
      g.targetPos.copy(makePos(34 + (Math.random() - 0.5) * 7, 42 + (Math.random() - 0.5) * 6));
      g.timer = 8 + Math.random() * 5;
    } else if (roll === 4) {
      g.activity = 'dance';
      g.targetPos.copy(makePos((Math.random() - 0.5) * 9, -42 + (Math.random() - 0.5) * 9));
      g.timer = 8 + Math.random() * 6;
    } else {
      g.activity = 'chat';
      g.targetPos.copy(makePos(g.spec.homeX + (Math.random() - 0.5) * 5, g.spec.homeZ + (Math.random() - 0.5) * 5));
      g.timer = 6 + Math.random() * 6;
    }
  };

  const animateGuestBones = (g: GuestRuntime, dt: number, elapsed: number, moving: boolean) => {
    if (!g.loaded || g.bones.size === 0) return;
    const setRot = (name: string, rx: number, ry: number, rz: number) => {
      const b = g.bones.get(name);
      const r = g.restRot.get(name);
      if (!b || !r) return;
      const k = Math.min(1, dt * 10);
      b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, r.x + rx, k);
      b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, r.y + ry, k);
      b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, r.z + rz, k);
    };

    if (moving) {
      g.walkPhase += dt * 7.2;
      const sw = Math.sin(g.walkPhase) * 0.42;
      setRot('UpperLeg_L', sw, 0, 0);
      setRot('UpperLeg_R', -sw, 0, 0);
      setRot('UpperArm_L', -sw * 0.65, 0, 0);
      setRot('UpperArm_R', sw * 0.65, 0, 0);
      setRot('Spine', 0.04, Math.sin(g.walkPhase) * 0.05, 0);
      return;
    }

    if (g.activity === 'sit') {
      setRot('UpperLeg_L', -1.35, 0, 0);
      setRot('UpperLeg_R', -1.35, 0, 0);
      setRot('LowerLeg_L', 1.32, 0, 0);
      setRot('LowerLeg_R', 1.32, 0, 0);
      setRot('UpperArm_L', -0.22, 0, 0);
      setRot('UpperArm_R', -0.22, 0, 0);
      setRot('Head', Math.sin(elapsed * 1.4 + g.walkPhase) * 0.08, Math.sin(elapsed * 0.9 + g.walkPhase) * 0.16, 0);
    } else if (g.activity === 'clap' || currentFormation === 'clap' || currentFormation === 'celebrate') {
      const clap = Math.abs(Math.sin(elapsed * 6.8 + g.walkPhase));
      setRot('UpperLeg_L', 0, 0, 0);
      setRot('UpperLeg_R', 0, 0, 0);
      setRot('LowerLeg_L', 0, 0, 0);
      setRot('LowerLeg_R', 0, 0, 0);
      setRot('UpperArm_L', -0.85, 0.25 + clap * 0.22, 0);
      setRot('UpperArm_R', -0.85, -0.25 - clap * 0.22, 0);
      setRot('Head', Math.sin(elapsed * 4.5) * 0.08, 0, 0);
    } else if (g.activity === 'dance' || currentFormation === 'dance_party') {
      const beat = elapsed * 5.2 + g.walkPhase;
      setRot('UpperLeg_L', Math.sin(beat) * 0.18, 0, 0);
      setRot('UpperLeg_R', -Math.sin(beat) * 0.18, 0, 0);
      setRot('UpperArm_L', -1.1 + Math.sin(beat) * 0.35, 0, 0.3);
      setRot('UpperArm_R', -1.1 - Math.sin(beat) * 0.35, 0, -0.3);
      setRot('Spine', 0, Math.sin(beat) * 0.18, Math.cos(beat) * 0.08);
    } else if (g.activity === 'photo') {
      setRot('UpperArm_R', -1.25, -0.15, 0);
      setRot('UpperArm_L', -0.3, 0, 0);
      setRot('UpperLeg_L', 0, 0, 0);
      setRot('UpperLeg_R', 0, 0, 0);
    } else {
      // Natural conversational idle
      const talk = Math.sin(elapsed * 2.8 + g.walkPhase) * 0.14;
      setRot('UpperLeg_L', 0, 0, 0);
      setRot('UpperLeg_R', 0, 0, 0);
      setRot('LowerLeg_L', 0, 0, 0);
      setRot('LowerLeg_R', 0, 0, 0);
      setRot('UpperArm_L', -0.18 + talk * 0.5, 0, 0);
      setRot('UpperArm_R', -0.22 - talk * 0.6, 0, 0);
      setRot('Head', Math.sin(elapsed * 1.6 + g.walkPhase) * 0.06, Math.sin(elapsed * 1.1 + g.walkPhase) * 0.15, 0);
    }
  };

  return {
    group,

    onEnter() {
      // Attach all 4 compulsory characters cleanly (never omitted by companion settings)
      for (const c of Object.values(compulsory)) {
        if (c.root.parent !== group) {
          group.add(c.root);
        }
        c.root.visible = true;
        c.root.position.copy(c.homePos);
        c.targetPos.copy(c.homePos);
        c.root.rotation.set(0, c.targetRotY, 0);
        c.setAnim('wave', 'happy');
      }

      // Register floating 3D sprite name labels for all family, companions, and invited guests
      if (labelSystem.group.parent !== group) {
        group.add(labelSystem.group);
      }
      for (const c of Object.values(compulsory)) {
        labelSystem.register({
          id: `bday_${c.id}`,
          displayName: c.name,
          roleTag: c.roleLabel,
          accentColor: c.accentColor,
          getHeadWorldPos: (out) => out.set(c.root.position.x, c.root.position.y + 1.82, c.root.position.z),
          isNpcVisible: () => c.root.visible,
        });
      }
      for (const g of guests) {
        labelSystem.register({
          id: `bday_${g.spec.id}`,
          displayName: g.spec.name,
          roleTag: g.spec.roleLabel,
          accentColor: g.spec.accentColor,
          getHeadWorldPos: (out) => out.set(g.pos.x, g.pos.y + 1.78, g.pos.z),
          isNpcVisible: () => true,
        });
      }
      labelSystem.setEnabled(labelsVisible);
    },

    onExit() {
      for (const g of guests) releaseSeat(g);
      labelSystem.setEnabled(false);
    },

    setLabelsVisible(visible: boolean) {
      labelsVisible = visible;
      labelSystem.setEnabled(visible);
    },

    setCeremonyFormation(mode) {
      currentFormation = mode;
      activePhotoMode = 'none';
      activeSharingId = null;

      if (mode === 'gather' || mode === 'clap' || mode === 'celebrate') {
        for (const c of Object.values(compulsory)) {
          c.targetPos.copy(c.ceremonyPos);
          c.targetRotY = Math.atan2(-c.ceremonyPos.x, -c.ceremonyPos.z);
        }
        for (const g of guests) {
          releaseSeat(g);
          g.targetPos.copy(makePos(g.spec.ceremonyX, g.spec.ceremonyZ));
          g.activity = mode === 'gather' ? 'ceremony_watch' : 'clap';
        }
      } else if (mode === 'dance_party') {
        const familyDanceCoords: Record<SpecialCakeRecipientId, [number, number]> = {
          swapna: [-3.2, -39.5],
          mohanan: [3.2, -39.5],
          sahishna: [-2.4, -43.5],
          aswin: [2.4, -43.5],
        };
        for (const [id, [dx, dz]] of Object.entries(familyDanceCoords) as Array<[SpecialCakeRecipientId, [number, number]]>) {
          compulsory[id].targetPos.copy(makePos(dx, dz));
        }
        guests.forEach((g, idx) => {
          releaseSeat(g);
          const a = (idx / guests.length) * Math.PI * 2;
          g.targetPos.copy(makePos(Math.cos(a) * 5.6, -42 + Math.sin(a) * 5.6));
          g.activity = 'dance';
        });
      } else if (mode === 'serve_cake') {
        guests.forEach((g, idx) => {
          releaseSeat(g);
          g.hasCakePlate = true;
          g.plateMesh.visible = true;
          // Distribute guests naturally between refreshment terrace and banquet seats
          if (idx < 8) {
            const seat = reserveFreeSeat(g);
            if (seat) {
              g.activity = 'sit';
              g.targetPos.set(seat.x, seat.y - 0.45, seat.z);
              return;
            }
          }
          g.activity = 'eat_cake';
          g.targetPos.copy(makePos(33 + (idx % 4) * 2.2, 41 + Math.floor(idx / 4) * 2.1));
        });
      } else {
        for (const c of Object.values(compulsory)) {
          c.targetPos.copy(c.homePos);
        }
        guests.forEach((g, idx) => pickNextAutonomousActivity(g, idx));
      }
    },

    setPhotoFormation(kind) {
      activePhotoMode = kind;
      if (kind === 'none') return;
      const baseX = -34.2;
      const baseZ = 14.0;
      if (kind === 'family') {
        compulsory.swapna.targetPos.copy(makePos(baseX, baseZ - 1.4));
        compulsory.mohanan.targetPos.copy(makePos(baseX, baseZ + 1.4));
        compulsory.sahishna.targetPos.copy(makePos(baseX + 0.3, baseZ - 2.4));
        compulsory.aswin.targetPos.copy(makePos(baseX + 0.3, baseZ + 2.4));
      } else if (kind === 'companions') {
        compulsory.sahishna.targetPos.copy(makePos(baseX, baseZ - 1.2));
        compulsory.aswin.targetPos.copy(makePos(baseX, baseZ + 1.2));
      } else if (kind === 'friends') {
        const friendIds = ['niranjan', 'antony', 'sneha', 'anusree', 'mubi', 'farah'];
        let k = 0;
        for (const g of guests) {
          if (friendIds.includes(g.spec.id)) {
            releaseSeat(g);
            const offsetZ = (k - 2.5) * 1.05;
            g.targetPos.copy(makePos(baseX - 0.25, baseZ + offsetZ));
            g.activity = 'chat';
            k++;
          }
        }
      }
    },

    stageSpecialSharing(recipientId, _direction) {
      activeSharingId = recipientId;
      const c = compulsory[recipientId];
      // Place recipient warmly right across from Sishna at the front of the cake table for clear cake-to-mouth feeding
      const spot = makePos(0.62, 2.35);
      c.root.position.copy(spot);
      c.targetPos.copy(spot);
      c.targetRotY = -Math.PI * 0.5;
      c.root.rotation.y = -Math.PI * 0.5;
      return c.targetPos.clone();
    },

    endSpecialSharing() {
      if (activeSharingId) {
        const c = compulsory[activeSharingId];
        c.targetPos.copy(c.ceremonyPos);
        activeSharingId = null;
      }
    },

    getCompulsoryPosition(id) {
      return compulsory[id].root.position.clone();
    },

    getCompanionPositions() {
      return {
        aswin: {
          x: compulsory.aswin.root.position.x,
          y: compulsory.aswin.root.position.y,
          z: compulsory.aswin.root.position.z,
          rotY: compulsory.aswin.root.rotation.y,
        },
        sahishna: {
          x: compulsory.sahishna.root.position.x,
          y: compulsory.sahishna.root.position.y,
          z: compulsory.sahishna.root.position.z,
          rotY: compulsory.sahishna.root.rotation.y,
        },
      };
    },

    setCompanionExternalControl(id, controlled) {
      if (id === 'aswin') externalControl.aswin = controlled;
      else externalControl.sahishna = controlled;
    },

    getDialogueForGuest(guestId, ceremonyDone) {
      const comp = compulsory[guestId as SpecialCakeRecipientId];
      if (comp) {
        return {
          id: comp.id,
          name: comp.name,
          roleLabel: comp.roleLabel,
          text: comp.greeting,
          accentColor: comp.accentColor,
        };
      }
      const g = guests.find((x) => x.spec.id === guestId);
      if (!g) return null;
      return {
        id: g.spec.id,
        name: g.spec.name,
        roleLabel: g.spec.roleLabel,
        text: ceremonyDone ? g.spec.celebrationLine : g.spec.greeting,
        accentColor: g.spec.accentColor,
      };
    },

    getAttendeeSummary() {
      return {
        compulsoryPresent: ['Sishna', 'Swapna (Mother)', 'Mohanan (Father)', 'Sahishna', 'Aswin'],
        friendsAndStaffCount: guests.length,
      };
    },

    update(dt, elapsed, playerPos, playerRotY, camera, options) {
      const pauseCompanionFollow = Boolean(options?.pauseCompanionFollow);
      const sharingProgress = options?.sharingProgress ?? 0;
      const sharingDirection = options?.sharingDirection ?? null;

      // Dynamic companion-following targets for Aswin & Sahishna during free exploration
      const allowCompanionFollow =
        currentFormation === 'free' &&
        activePhotoMode === 'none' &&
        activeSharingId === null &&
        !pauseCompanionFollow;

      if (allowCompanionFollow) {
        const rightX = Math.cos(playerRotY);
        const rightZ = -Math.sin(playerRotY);
        const fwdX = Math.sin(playerRotY);
        const fwdZ = Math.cos(playerRotY);

        const followConfigs: Array<{
          id: 'aswin' | 'sahishna';
          sideOffset: number;
          backOffset: number;
        }> = [
          { id: 'aswin', sideOffset: 1.35, backOffset: 0.45 },
          { id: 'sahishna', sideOffset: -1.35, backOffset: 0.72 },
        ];

        for (const fc of followConfigs) {
          if (externalControl[fc.id]) continue;
          const comp = compulsory[fc.id];
          const tx = playerPos.x + rightX * fc.sideOffset - fwdX * fc.backOffset;
          const tz = playerPos.z + rightZ * fc.sideOffset - fwdZ * fc.backOffset;
          const ty = sampleBirthdayWalkableY(tx, tz);
          if (ty !== null) {
            comp.targetPos.set(tx, ty, tz);
          } else {
            // Fallback right behind Sishna
            const bx = playerPos.x - fwdX * 1.45;
            const bz = playerPos.z - fwdZ * 1.45;
            const by = sampleBirthdayWalkableY(bx, bz) ?? playerPos.y;
            comp.targetPos.set(bx, by, bz);
          }
          // Gentle regroup if Sishna teleported or moved very far away
          const distToPlayer = Math.hypot(
            comp.root.position.x - playerPos.x,
            comp.root.position.z - playerPos.z
          );
          if (distToPlayer > 22) {
            comp.root.position.copy(comp.targetPos);
          }
        }
      }

      // 1. Update 4 Compulsory Family & Companions
      for (const c of Object.values(compulsory)) {
        if ((c.id === 'aswin' && externalControl.aswin) || (c.id === 'sahishna' && externalControl.sahishna)) {
          // Driven externally by Universal Companion Animations Controller
          c.updateFn(dt);
          const inter = interactables.find((i) => i.guestId === c.id);
          if (inter) {
            inter.position.set(c.root.position.x, c.root.position.y + 1.1, c.root.position.z);
          }
          continue;
        }

        const isCompanion = c.id === 'aswin' || c.id === 'sahishna';
        const dist = Math.hypot(c.targetPos.x - c.root.position.x, c.targetPos.z - c.root.position.z);
        const stopRadius = isCompanion && allowCompanionFollow ? 0.34 : 0.14;
        if (dist > stopRadius) {
          const speed = isCompanion && allowCompanionFollow
            ? dist > 5.0 ? 5.6 : dist > 2.4 ? 4.2 : 3.2
            : 2.8;
          const step = Math.min(dist, dt * speed);
          const dx = (c.targetPos.x - c.root.position.x) / dist;
          const dz = (c.targetPos.z - c.root.position.z) / dist;
          c.root.position.x += dx * step;
          c.root.position.z += dz * step;
          c.root.position.y = sampleBirthdayWalkableY(c.root.position.x, c.root.position.z) ?? c.targetPos.y;
          const moveYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(moveYaw - c.root.rotation.y), Math.cos(moveYaw - c.root.rotation.y));
          c.root.rotation.y += diff * Math.min(1, dt * 8.5);
          c.setAnim(speed > 4.6 ? 'run' : 'walk', 'smile');
          c.setSpeed(speed);
        } else {
          c.setSpeed(0);
          let desiredYaw = c.targetRotY;
          if (activePhotoMode !== 'none') {
            desiredYaw = Math.PI * 0.5;
          } else if (activeSharingId === c.id) {
            desiredYaw = Math.atan2(playerPos.x - c.root.position.x, playerPos.z - c.root.position.z);
          } else if (c.root.position.distanceTo(playerPos) < 6.5) {
            desiredYaw = Math.atan2(playerPos.x - c.root.position.x, playerPos.z - c.root.position.z);
          }
          const diff = Math.atan2(Math.sin(desiredYaw - c.root.rotation.y), Math.cos(desiredYaw - c.root.rotation.y));
          c.root.rotation.y += diff * Math.min(1, dt * 6);

          if (currentFormation === 'clap' || currentFormation === 'celebrate' || currentFormation === 'dance_party') {
            c.setAnim('excited', 'happy');
          } else if (activeSharingId === c.id) {
            if (sharingDirection === 'sishna_to_other') {
              // Recipient leans in happily, opens mouth for the bite, then celebrates!
              if (sharingProgress < 0.35) {
                c.setAnim('nod', 'smile');
              } else if (sharingProgress < 0.72) {
                c.setAnim('talk', 'happy');
              } else {
                c.setAnim('excited', 'happy');
              }
            } else {
              // Recipient offers cake to Sishna, then beams happily!
              if (sharingProgress < 0.72) {
                c.setAnim('blessing', 'happy');
              } else {
                c.setAnim('excited', 'happy');
              }
            }
          } else {
            c.setAnim('idle', 'smile');
          }
        }
        c.updateFn(dt);

        // Update interactable position to follow character
        const inter = interactables.find((i) => i.guestId === c.id);
        if (inter) {
          inter.position.set(c.root.position.x, c.root.position.y + 1.1, c.root.position.z);
        }
      }

      // 2. Update 13 Invited Friends & Staff (distance-throttled for smooth FPS)
      guests.forEach((g, idx) => {
        const distToPlayer = Math.hypot(g.pos.x - playerPos.x, g.pos.z - playerPos.z);
        g.updateAccum += dt;
        const stepInterval = distToPlayer > 48 ? 0.08 : distToPlayer > 24 ? 0.04 : 0;
        if (g.updateAccum < stepInterval) return;
        const effDt = Math.min(0.1, g.updateAccum);
        g.updateAccum = 0;

        if (currentFormation === 'free' && activePhotoMode === 'none') {
          g.timer -= effDt;
          if (g.timer <= 0) {
            pickNextAutonomousActivity(g, idx);
          }
        }

        const dx = g.targetPos.x - g.pos.x;
        const dz = g.targetPos.z - g.pos.z;
        const dist = Math.hypot(dx, dz);
        let moving = false;

        if (dist > 0.22) {
          moving = true;
          const speed = currentFormation === 'free' ? 1.75 : 2.9;
          const step = Math.min(dist, effDt * speed);
          g.pos.x += (dx / dist) * step;
          g.pos.z += (dz / dist) * step;
          g.pos.y = sampleBirthdayWalkableY(g.pos.x, g.pos.z) ?? g.targetPos.y;
          const moveYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(moveYaw - g.rotY), Math.cos(moveYaw - g.rotY));
          g.rotY += diff * Math.min(1, effDt * 7.5);
        } else {
          if (g.activity === 'sit' && g.seatId) {
            const seat = seats.find((s) => s.id === g.seatId);
            if (seat) {
              g.pos.set(seat.x, seat.y - 0.44, seat.z);
              g.rotY = seat.rotY;
            }
          } else if (currentFormation === 'gather' || currentFormation === 'clap' || currentFormation === 'celebrate') {
            const faceCake = Math.atan2(-g.pos.x, -g.pos.z);
            const diff = Math.atan2(Math.sin(faceCake - g.rotY), Math.cos(faceCake - g.rotY));
            g.rotY += diff * Math.min(1, effDt * 5);
          } else if (activePhotoMode === 'friends') {
            g.rotY = Math.PI * 0.5;
          }
        }

        g.root.position.copy(g.pos);
        g.root.rotation.set(0, g.rotY, 0);
        animateGuestBones(g, effDt, elapsed, moving);

        const inter = interactables.find((i) => i.guestId === g.spec.id);
        if (inter) {
          inter.position.set(g.pos.x, g.pos.y + 1.1, g.pos.z);
        }
      });

      // 3. Project floating 3D sprite NPC name labels
      if (labelsVisible) {
        labelSystem.update(camera, false);
      }
    },

    dispose() {
      labelSystem.dispose();
    },
  };
}
