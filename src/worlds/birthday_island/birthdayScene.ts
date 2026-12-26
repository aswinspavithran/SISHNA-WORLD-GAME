import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { createBirthdayCastSystem } from './birthdayCast';
import { buildBirthdayIslandEnvironment } from './birthdayEnvironment';
import {
  buildBirthdayIslandTerrain,
  ISLAND_HALF_SIZE,
  sampleBirthdaySurface,
  sampleBirthdayWalkableY,
} from './birthdayTerrain';
import {
  BIRTHDAY_ZONES,
  INITIAL_BIRTHDAY_GIFTS,
  INITIAL_BIRTHDAY_WISHES,
  type BirthdayBoxCollider,
  type BirthdayCeremonyStage,
  type BirthdayCircleCollider,
  type BirthdayGiftBoxState,
  type BirthdayHUDState,
  type BirthdayInteractable,
  type BirthdayLightingMode,
  type BirthdayModalKind,
  type BirthdayNpcDialogueState,
  type BirthdaySeatSpot,
  type BirthdayWishCard,
  type SpecialCakeRecipientId,
  type SpecialCakeRecipientMeta,
} from './birthdayTypes';

export interface BirthdayAudioHooks {
  onFootstep?: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void;
  onBirthdaySong?: () => void;
  onCandleBlow?: () => void;
  onApplause?: () => void;
  onFireworkBurst?: () => void;
  onChime?: () => void;
}

export interface BirthdayIslandPlayableHandle {
  group: THREE.Group;
  onEnter(avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): BirthdayHUDState;
  getAtmosphereState(): {
    fogHex: number;
    fogDensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyHex: number;
    keyIntensity: number;
    exposure: number;
  };
  setAudioHooks(hooks: BirthdayAudioHooks): void;
  setLabelsVisible(visible: boolean): void;
  triggerInteract(): boolean;
  interactWithId(id: string): boolean;
  startBirthdayCeremony(): void;
  confirmWishAndBlowCandles(): void;
  cutBirthdayCake(): void;
  giveCakeToSpecial(recipientId: SpecialCakeRecipientId): boolean;
  receiveCakeFromSpecial(recipientId: SpecialCakeRecipientId): boolean;
  serveCakeToAllGuests(): void;
  openGiftBox(index: number): void;
  startPhotoMode(kind: 'solo' | 'family' | 'friends' | 'companions'): void;
  exitPhotoMode(): void;
  startDanceMode(kind: 'solo' | 'companion' | 'group'): void;
  stopDanceMode(): void;
  addBirthdayWish(text: string): void;
  toggleFireworks(): void;
  triggerFireworkSalvo(): void;
  toggleLanterns(): void;
  setLightingMode(mode: BirthdayLightingMode): void;
  standUpFromSeat(): void;
  closeModal(): void;
  walkToZone(zoneId: string): boolean;
  walkToPoint(x: number, z: number): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  getCompanionPositions(): {
    aswin: { x: number; y: number; z: number; rotY: number };
    sahishna: { x: number; y: number; z: number; rotY: number };
  };
  setCompanionExternalControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect, groundOnly?: boolean): boolean;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  dispose(): void;
}

function createPlayerShadow(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.92, 0.92);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.44 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float alpha = (1.0 - smoothstep(0.15, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.03, 0.03, 0.08, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildBirthdaySurpriseIslandScene(textures: {
  grassTex?: THREE.Texture;
  sandTex?: THREE.Texture;
}): BirthdayIslandPlayableHandle {
  const group = new THREE.Group();
  group.name = 'SishnaBirthdaySurpriseIsland';

  const interactables: BirthdayInteractable[] = [];
  const seats: BirthdaySeatSpot[] = [];
  const boxColliders: BirthdayBoxCollider[] = [];
  const circleColliders: BirthdayCircleCollider[] = [];

  const terrain = buildBirthdayIslandTerrain(textures.grassTex, textures.sandTex);
  group.add(terrain.group);

  const env = buildBirthdayIslandEnvironment(interactables, seats, boxColliders, circleColliders);
  group.add(env.group);

  const cast = createBirthdayCastSystem(seats, interactables);
  group.add(cast.group);

  const contactShadow = createPlayerShadow();
  group.add(contactShadow);

  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  const navGrid = new HarbourNavGrid({
    minX: -ISLAND_HALF_SIZE + 4,
    maxX: ISLAND_HALF_SIZE - 4,
    minZ: -ISLAND_HALF_SIZE + 4,
    maxZ: ISLAND_HALF_SIZE - 4,
    cellSize: 1.5,
    agentRadius: 0.52,
    sampleWalkableY: sampleBirthdayWalkableY,
    boxColliders: boxColliders.map((b, i) => ({ ...b, id: b.label ?? `bday_box_${i}` })),
    circleColliders: circleColliders.map((c, i) => ({ ...c, id: c.label ?? `bday_cir_${i}` })),
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let audioHooks: BirthdayAudioHooks = {};
  let lightingMode: BirthdayLightingMode = 'evening';
  let ceremonyStage: BirthdayCeremonyStage = 'idle';
  let candlesLit = true;
  let cakeCut = false;
  let cakeSlicesTaken = 0;
  let guestsServedCake = false;
  let fireworksActive = false;
  let lanternsGlowing = true;

  // Strictly ONLY 4 special recipients: Mother (Swapna), Father (Mohanan), Sahishna, Aswin
  const specialRecipients: SpecialCakeRecipientMeta[] = [
    { id: 'swapna', name: 'Swapna (Mother)', roleLabel: 'Amma', accentColor: '#ffd28a', givenToThem: false, receivedFromThem: false },
    { id: 'mohanan', name: 'Mohanan (Father)', roleLabel: 'Achan', accentColor: '#9ed4ff', givenToThem: false, receivedFromThem: false },
    { id: 'sahishna', name: 'Sahishna', roleLabel: 'Sister', accentColor: '#ffb8e8', givenToThem: false, receivedFromThem: false },
    { id: 'aswin', name: 'Aswin', roleLabel: 'Friend', accentColor: '#8ae2ff', givenToThem: false, receivedFromThem: false },
  ];

  const gifts: BirthdayGiftBoxState[] = INITIAL_BIRTHDAY_GIFTS.map((g) => ({ ...g }));
  const wishes: BirthdayWishCard[] = INITIAL_BIRTHDAY_WISHES.map((w) => ({ ...w }));
  const discoveredSurpriseIds = new Set<string>();

  let activeModal: BirthdayModalKind = null;
  let dialogue: BirthdayNpcDialogueState | null = null;
  let bannerText: string | null = null;
  let bannerTimer = 0;
  let feedbackText: string | null = null;
  let feedbackTimer = 0;

  // Ceremony / Action animation timers
  let actionTimer = 0;
  let activeSharingAction: string | null = null;
  let activeSharingRecipient: SpecialCakeRecipientId | null = null;
  let activeSharingDir: 'sishna_to_other' | 'other_to_sishna' | null = null;

  // Player state (arrives at the Grand Floral Arrival Arch facing the Central Birthday Plaza!)
  const SPAWN_X = 0;
  const SPAWN_Z = 59.5;
  const playerPos = new THREE.Vector3(SPAWN_X, sampleBirthdayWalkableY(SPAWN_X, SPAWN_Z) ?? 0.35, SPAWN_Z);
  let playerRotY = Math.PI; // Facing north toward central cake plaza
  let smoothSpeed = 0;
  let footstepTimer = 0;

  // Seating / Dance / Photo state
  let seatedSpot: BirthdaySeatSpot | null = null;
  let isDancing = false;
  let danceModeLabel = '';
  let photoModeLabel: string | null = null;

  // Navigation & input
  let activePath: NavWaypoint[] = [];
  let pendingInteract: BirthdayInteractable | null = null;
  let nearestInteractable: BirthdayInteractable | null = null;
  const keys = new Set<string>();

  // Smooth third-person camera state (Sishna is always primary target)
  let camYaw = 0;
  let camPitch = 0.25;
  let camDist = 6.8;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();
  let camOverridePos: THREE.Vector3 | null = null;
  let camOverrideLook: THREE.Vector3 | null = null;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const showBanner = (text: string, duration = 4.5) => {
    bannerText = text;
    bannerTimer = duration;
  };

  const showFeedback = (text: string, duration = 3.2) => {
    feedbackText = text;
    feedbackTimer = duration;
  };

  const resolveCollisions = (x: number, z: number): { x: number; z: number } => {
    let rx = x;
    let rz = z;
    for (const c of circleColliders) {
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = c.radius + 0.44;
      const d = Math.hypot(dx, dz);
      if (d > 0.0001 && d < minD) {
        rx = c.x + (dx / d) * minD;
        rz = c.z + (dz / d) * minD;
      }
    }
    for (const b of boxColliders) {
      const pad = 0.44;
      if (rx > b.minX - pad && rx < b.maxX + pad && rz > b.minZ - pad && rz < b.maxZ + pad) {
        const dl = Math.abs(rx - (b.minX - pad));
        const dr = Math.abs(b.maxX + pad - rx);
        const dt = Math.abs(rz - (b.minZ - pad));
        const db = Math.abs(b.maxZ + pad - rz);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) rx = b.minX - pad;
        else if (m === dr) rx = b.maxX + pad;
        else if (m === dt) rz = b.minZ - pad;
        else rz = b.maxZ + pad;
      }
    }
    return { x: rx, z: rz };
  };

  const standUp = () => {
    if (!seatedSpot) return;
    if (seatedSpot.occupiedBy === 'sishna') {
      seatedSpot.occupiedBy = null;
    }
    playerPos.x = seatedSpot.exitX;
    playerPos.z = seatedSpot.exitZ;
    playerPos.y = sampleBirthdayWalkableY(playerPos.x, playerPos.z) ?? 0.35;
    seatedSpot = null;
  };

  const getCurrentZone = () => {
    let best = BIRTHDAY_ZONES[1];
    let bestDist = Infinity;
    for (const z of BIRTHDAY_ZONES) {
      const d = Math.hypot(playerPos.x - z.x, playerPos.z - z.z);
      if (d < z.radius && d < bestDist) {
        best = z;
        bestDist = d;
      }
    }
    if (bestDist === Infinity) {
      return {
        name: "Sishna's Birthday Surprise Island",
        subtitle: '27 December · Magical Island Gardens & Celebration',
      };
    }
    return { name: best.name, subtitle: best.subtitle };
  };

  const executeInteractable = (item: BirthdayInteractable): boolean => {
    if (item.kind === 'cake_table') {
      if (ceremonyStage === 'idle') {
        startCeremonyInternal();
      } else if (ceremonyStage === 'candles_lit') {
        activeModal = 'ceremony_wish';
      } else if (ceremonyStage === 'ready_to_cut') {
        cutCakeInternal();
      } else if (ceremonyStage === 'special_sharing' || ceremonyStage === 'guest_distribution' || ceremonyStage === 'free_celebration') {
        activeModal = 'cake_sharing';
      }
      return true;
    }

    if (item.kind === 'seat') {
      const seat = seats.find((s) => s.id === item.seatId && (s.occupiedBy === null || s.occupiedBy === 'sishna'));
      if (!seat) {
        showFeedback('This seat is currently occupied—try another nearby bench or chair!');
        return false;
      }
      standUp();
      isDancing = false;
      activePath = [];
      seat.occupiedBy = 'sishna';
      seatedSpot = seat;
      playerPos.set(seat.x, seat.y - 0.45, seat.z);
      playerRotY = seat.rotY;
      showFeedback(`Seated on ${seat.label}`);
      return true;
    }

    if (item.kind === 'photo_area') {
      activeModal = 'photo_booth';
      return true;
    }
    if (item.kind === 'gift_box') {
      activeModal = 'gift_area';
      return true;
    }
    if (item.kind === 'dance_floor') {
      activeModal = 'dance_area';
      return true;
    }
    if (item.kind === 'refreshment_table') {
      activeModal = 'refreshments';
      return true;
    }
    if (item.kind === 'wishes_board') {
      activeModal = 'wishes_board';
      return true;
    }
    if (item.kind === 'fireworks_control') {
      env.triggerFireworkSalvo();
      audioHooks.onFireworkBurst?.();
      showBanner('🎆 Starlight Fireworks launched safely over the NE Lagoon!');
      return true;
    }
    if (item.kind === 'lantern_control') {
      lanternsGlowing = !lanternsGlowing;
      env.setLanternsGlowing(lanternsGlowing);
      audioHooks.onChime?.();
      showFeedback(lanternsGlowing ? '🏮 Magical Celebration Lanterns illuminated!' : '🏮 Lanterns dimmed softly.');
      return true;
    }
    if (item.kind === 'garden_surprise') {
      if (!discoveredSurpriseIds.has(item.id)) {
        discoveredSurpriseIds.add(item.id);
        audioHooks.onChime?.();
        showBanner(`✨ Discovered ${item.label}! (${discoveredSurpriseIds.size}/3 Garden Surprises)`);
      } else {
        showFeedback(`✨ ${item.label} glows softly in the garden.`);
      }
      return true;
    }
    if (item.kind === 'guest_talk' && item.guestId) {
      const dlg = cast.getDialogueForGuest(item.guestId, cakeCut);
      if (dlg) {
        dialogue = dlg;
        activeModal = 'npc_dialogue';
        return true;
      }
    }
    return false;
  };

  const startCeremonyInternal = () => {
    standUp();
    isDancing = false;
    activePath = [];
    ceremonyStage = 'gathering';
    actionTimer = 1.6;
    candlesLit = true;
    env.setCandlesLit(true);

    // Guide Sishna right in front of the central birthday cake facing the cake & family
    playerPos.set(0, sampleBirthdayWalkableY(0, 2.35) ?? 0.49, 2.35);
    playerRotY = Math.PI;

    // Gather family closely around cake + friends & staff in a natural semicircle
    cast.setCeremonyFormation('gather');

    // Frame Sishna, the cake, and family beautifully
    camOverridePos = new THREE.Vector3(0.4, 2.55, 6.2);
    camOverrideLook = new THREE.Vector3(0, 1.32, 0.2);

    showBanner('🎂 Everyone is gathering around Sishna’s Birthday Cake!', 3.2);
    audioHooks.onChime?.();
  };

  const cutCakeInternal = () => {
    ceremonyStage = 'cutting';
    actionTimer = 2.4;
    activeModal = null;
    playerPos.set(0, sampleBirthdayWalkableY(0, 2.35) ?? 0.49, 2.35);
    playerRotY = Math.PI;
    camOverridePos = new THREE.Vector3(1.8, 2.25, 4.35);
    camOverrideLook = new THREE.Vector3(0, 1.25, 0.2);
    showBanner('🍰 Sishna is cutting her Birthday Cake!', 2.6);
    audioHooks.onChime?.();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    keys.add(e.key.toLowerCase());
    if (e.key.toLowerCase() === 'e' && nearestInteractable && !activeModal) {
      executeInteractable(nearestInteractable);
    }
    if (e.key === 'Escape' && activeModal) {
      activeModal = null;
      camOverridePos = null;
      camOverrideLook = null;
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  return {
    group,

    onEnter(avatar, camera) {
      isActive = true;
      playerPos.set(SPAWN_X, sampleBirthdayWalkableY(SPAWN_X, SPAWN_Z) ?? 0.35, SPAWN_Z);
      playerRotY = Math.PI;
      camYaw = 0;
      camPitch = 0.24;
      camDist = 6.8;
      camOverridePos = null;
      camOverrideLook = null;
      activePath = [];
      pendingInteract = null;
      seatedSpot = null;
      isDancing = false;
      photoModeLabel = null;
      activeModal = null;

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('idle');

      camCurrentPos.set(playerPos.x, playerPos.y + 3.0, playerPos.z + camDist);
      camCurrentLook.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      env.setLightingMood(lightingMode);
      cast.onEnter();
      showBanner("🎂 Welcome to Sishna's Birthday Surprise Island — 27 December!", 5.2);
    },

    onExit() {
      isActive = false;
      standUp();
      keys.clear();
      activePath = [];
      camOverridePos = null;
      camOverrideLook = null;
      env.setContinuousFireworks(false);
      cast.onExit();
    },

    setAudioHooks(hooks) {
      audioHooks = hooks;
    },

    setLabelsVisible(visible) {
      cast.setLabelsVisible(visible);
    },

    getAtmosphereState() {
      if (lightingMode === 'daylight') {
        return {
          fogHex: 0xcbe8ff,
          fogDensity: 0.0022,
          hemiSky: 0xfff8eb,
          hemiGround: 0x4b744c,
          hemiIntensity: 1.25,
          keyHex: 0xfff5dd,
          keyIntensity: 2.15,
          exposure: 1.05,
        };
      }
      if (lightingMode === 'night') {
        return {
          fogHex: 0x13112c,
          fogDensity: 0.0038,
          hemiSky: 0x8ea4ff,
          hemiGround: 0x2c2044,
          hemiIntensity: 0.92,
          keyHex: 0xffd7a8,
          keyIntensity: 1.25,
          exposure: 1.02,
        };
      }
      // Rose-gold magical evening twilight (default)
      return {
        fogHex: 0x382046,
        fogDensity: 0.0032,
        hemiSky: 0xf4c2db,
        hemiGround: 0x382848,
        hemiIntensity: 0.86,
        keyHex: 0xffd7a4,
        keyIntensity: 1.18,
        exposure: 0.92,
      };
    },

    startBirthdayCeremony() {
      startCeremonyInternal();
    },

    confirmWishAndBlowCandles() {
      if (ceremonyStage !== 'candles_lit') return;
      activeModal = null;
      ceremonyStage = 'blowing';
      actionTimer = 2.0;
      audioHooks.onCandleBlow?.();
      showBanner('🕯️ Sishna blows out her birthday candles…', 2.4);
    },

    cutBirthdayCake() {
      if (ceremonyStage !== 'ready_to_cut' && ceremonyStage !== 'free_celebration') return;
      cutCakeInternal();
    },

    giveCakeToSpecial(recipientId) {
      const rec = specialRecipients.find((r) => r.id === recipientId);
      if (!rec) return false;
      // Immediately close the cake-sharing menu so the 3D cake-to-mouth animation is completely unobstructed
      activeModal = null;
      activeSharingRecipient = recipientId;
      activeSharingDir = 'sishna_to_other';
      activeSharingAction = `Sishna is feeding birthday cake to ${rec.name}…`;
      actionTimer = 3.0;
      rec.givenToThem = true;
      cakeSlicesTaken++;
      env.setCakeCutState(true, cakeSlicesTaken);
      cast.stageSpecialSharing(recipientId, 'sishna_to_other');
      playerPos.set(-0.35, sampleBirthdayWalkableY(-0.35, 2.35) ?? 0.49, 2.35);
      playerRotY = Math.PI * 0.5;
      // Close-up intimate framing showing Sishna, recipient, and the cake slice reaching their mouth clearly centered
      camOverridePos = new THREE.Vector3(0.14, 1.92, 5.15);
      camOverrideLook = new THREE.Vector3(0.14, 1.50, 2.35);
      audioHooks.onChime?.();
      showBanner(`🍰 Sishna feeds birthday cake to ${rec.name}!`, 3.2);
      return true;
    },

    receiveCakeFromSpecial(recipientId) {
      const rec = specialRecipients.find((r) => r.id === recipientId);
      if (!rec) return false;
      // Immediately close the cake-sharing menu so the 3D cake-to-mouth animation is completely unobstructed
      activeModal = null;
      activeSharingRecipient = recipientId;
      activeSharingDir = 'other_to_sishna';
      activeSharingAction = `${rec.name} is feeding birthday cake to Sishna…`;
      actionTimer = 3.0;
      rec.receivedFromThem = true;
      cast.stageSpecialSharing(recipientId, 'other_to_sishna');
      playerPos.set(-0.35, sampleBirthdayWalkableY(-0.35, 2.35) ?? 0.49, 2.35);
      playerRotY = Math.PI * 0.5;
      camOverridePos = new THREE.Vector3(0.14, 1.92, 5.15);
      camOverrideLook = new THREE.Vector3(0.14, 1.50, 2.35);
      audioHooks.onChime?.();
      showBanner(`💖 ${rec.name} warmly feeds birthday cake to Sishna!`, 3.2);
      return true;
    },

    serveCakeToAllGuests() {
      guestsServedCake = true;
      ceremonyStage = 'free_celebration';
      activeModal = null;
      camOverridePos = null;
      camOverrideLook = null;
      cast.setCeremonyFormation('serve_cake');
      audioHooks.onApplause?.();
      env.triggerFireworkSalvo();
      audioHooks.onFireworkBurst?.();
      showBanner('🎉 Birthday cake served to Niranjan, Antony, Sneha & all guests! Fireworks launched!', 5.0);
    },

    openGiftBox(index) {
      const g = gifts[index];
      if (!g) return;
      g.opened = true;
      env.openGiftBox(index);
      audioHooks.onChime?.();
      showBanner(`🎁 Opened "${g.title}" — ${g.fromLabel}!`, 4.0);
    },

    startPhotoMode(kind) {
      standUp();
      isDancing = false;
      activeModal = null;
      playerPos.set(-34.2, sampleBirthdayWalkableY(-34.2, 14) ?? 0.35, 14);
      playerRotY = Math.PI * 0.5;
      if (kind === 'solo') {
        photoModeLabel = 'Solo Birthday Portrait';
        cast.setPhotoFormation('none');
      } else {
        photoModeLabel =
          kind === 'family'
            ? 'Family Birthday Portrait'
            : kind === 'friends'
              ? 'Friends Group Photo'
              : 'Companions Birthday Photo';
        cast.setPhotoFormation(kind);
      }
      camOverridePos = new THREE.Vector3(-29.2, 2.15, 14.0);
      camOverrideLook = new THREE.Vector3(-34.4, 1.38, 14.0);
      audioHooks.onChime?.();
      showBanner(`📸 ${photoModeLabel} ready! Tap Hide UI for a clean screenshot.`, 4.0);
    },

    exitPhotoMode() {
      photoModeLabel = null;
      camOverridePos = null;
      camOverrideLook = null;
      cast.setPhotoFormation('none');
      cast.setCeremonyFormation('free');
    },

    startDanceMode(kind) {
      standUp();
      activeModal = null;
      photoModeLabel = null;
      camOverridePos = null;
      camOverrideLook = null;
      playerPos.set(0, sampleBirthdayWalkableY(0, -42) ?? 0.35, -42);
      playerRotY = 0;
      isDancing = true;
      danceModeLabel =
        kind === 'solo'
          ? 'Solo Starlight Dance'
          : kind === 'companion'
            ? 'Companion Dance'
            : 'Group Celebration Dance';
      if (kind === 'group' || kind === 'companion') {
        cast.setCeremonyFormation('dance_party');
      }
      audioHooks.onChime?.();
      showBanner(`💃 ${danceModeLabel} started on the Starlight Dance Floor!`, 3.5);
    },

    stopDanceMode() {
      isDancing = false;
      danceModeLabel = '';
      cast.setCeremonyFormation('free');
    },

    addBirthdayWish(text) {
      const clean = text.trim().slice(0, 140);
      if (!clean) return;
      wishes.unshift({
        id: `wish_user_${Date.now()}`,
        author: 'Sishna',
        text: clean,
        color: '#ffe0f0',
      });
      audioHooks.onChime?.();
      showFeedback('✨ Your birthday wish card was hung on the Magical Wishes Tree!');
    },

    toggleFireworks() {
      fireworksActive = !fireworksActive;
      env.setContinuousFireworks(fireworksActive);
      if (fireworksActive) {
        audioHooks.onFireworkBurst?.();
        showBanner('🎆 Continuous Starlight Fireworks Display activated!', 3.2);
      } else {
        showFeedback('🎆 Fireworks paused.');
      }
    },

    triggerFireworkSalvo() {
      env.triggerFireworkSalvo();
      audioHooks.onFireworkBurst?.();
      showBanner('🎆 Starlight Fireworks Salvo launched!', 3.0);
    },

    toggleLanterns() {
      lanternsGlowing = !lanternsGlowing;
      env.setLanternsGlowing(lanternsGlowing);
      audioHooks.onChime?.();
    },

    setLightingMode(mode) {
      lightingMode = mode;
      env.setLightingMood(mode);
      showFeedback(`Lighting switched to ${mode.toUpperCase()}`);
    },

    standUpFromSeat() {
      standUp();
    },

    closeModal() {
      activeModal = null;
      dialogue = null;
      if (ceremonyStage !== 'gathering' && ceremonyStage !== 'blowing' && ceremonyStage !== 'cutting' && !photoModeLabel) {
        camOverridePos = null;
        camOverrideLook = null;
      }
    },

    triggerInteract() {
      if (!nearestInteractable) return false;
      return executeInteractable(nearestInteractable);
    },

    interactWithId(id) {
      const found = interactables.find((i) => i.id === id);
      if (!found) return false;
      return executeInteractable(found);
    },

    walkToZone(zoneId) {
      const z = BIRTHDAY_ZONES.find((item) => item.id === zoneId);
      if (!z) return false;
      return this.walkToPoint(z.x, z.z + (z.id === 'central_cake_plaza' ? 3.2 : 0));
    },

    walkToPoint(x, z) {
      const gy = sampleBirthdayWalkableY(x, z);
      if (gy === null) return false;
      standUp();
      isDancing = false;
      if (photoModeLabel) this.exitPhotoMode();
      camOverridePos = null;
      camOverrideLook = null;
      const path = navGrid.findPath(playerPos.x, playerPos.z, x, z);
      if (path && path.length > 0) {
        activePath = path;
      } else {
        activePath = [{ x, z }];
      }
      pendingInteract = null;
      destMarker.show(x, gy, z, 'move');
      return true;
    },

    teleportPlayer(x, z, rotY) {
      standUp();
      isDancing = false;
      activePath = [];
      const gy = sampleBirthdayWalkableY(x, z) ?? 0.35;
      playerPos.set(x, gy, z);
      if (rotY !== undefined) playerRotY = rotY;
    },

    getCompanionPositions() {
      return cast.getCompanionPositions();
    },

    setCompanionExternalControl(id, controlled) {
      cast.setCompanionExternalControl(id, controlled);
    },

    handleTap(clientX, clientY, camera, rect, groundOnly = false) {
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const hits = raycaster.intersectObjects(group.children, true);
      for (const hit of hits) {
        if (!groundOnly) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur) {
            if (cur.userData.birthdayInteractId) {
              const id = String(cur.userData.birthdayInteractId);
              if (id.startsWith('gift_box_')) {
                const idx = Number(id.replace('gift_box_', ''));
                this.openGiftBox(idx);
                return true;
              }
              const target = interactables.find((i) => i.id === id);
              if (target) {
                const d = Math.hypot(target.position.x - playerPos.x, target.position.z - playerPos.z);
                if (d <= target.radius + 1.5) {
                  return executeInteractable(target);
                }
                this.walkToPoint(target.position.x, target.position.z + 2.3);
                pendingInteract = target;
                return true;
              }
            }
            cur = cur.parent;
          }
        }

        if (hit.object.userData.birthdayWalkable) {
          const ok = this.walkToPoint(hit.point.x, hit.point.z);
          return ok;
        }
      }
      return false;
    },

    adjustCameraOrbit(dx, dy) {
      if (camOverridePos) return;
      camYaw -= dx * 0.0052;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0038, 0.08, 1.05);
    },

    adjustCameraZoom(delta) {
      if (camOverridePos) return;
      camDist = THREE.MathUtils.clamp(camDist + delta * 0.006, 3.2, 16.5);
    },

    getHUDState() {
      const z = getCurrentZone();
      const promptVerb =
        nearestInteractable?.kind === 'cake_table'
          ? ceremonyStage === 'idle'
            ? 'START BIRTHDAY CELEBRATION'
            : ceremonyStage === 'candles_lit'
              ? 'MAKE WISH & BLOW CANDLES'
              : ceremonyStage === 'ready_to_cut'
                ? 'CUT BIRTHDAY CAKE'
                : 'CAKE SHARING CEREMONY'
          : nearestInteractable?.actionVerb ?? '';

      return {
        zoneName: z.name,
        zoneSubtitle: z.subtitle,
        lightingMode,
        ceremonyStage,
        candlesLit,
        cakeCut,
        cakeSlicesRemaining: Math.max(0, 8 - cakeSlicesTaken),
        specialRecipients: specialRecipients.map((r) => ({ ...r })),
        guestsServedCake,
        activeSharingAction,
        fireworksActive,
        lanternsGlowing,
        isSeated: seatedSpot !== null,
        seatedLabel: seatedSpot?.label ?? '',
        isDancing,
        danceModeLabel,
        photoModeLabel,
        gifts: gifts.map((g) => ({ ...g })),
        wishes: wishes.map((w) => ({ ...w })),
        discoveredSurprises: discoveredSurpriseIds.size,
        totalSurprises: 3,
        nearestPrompt: nearestInteractable
          ? { id: nearestInteractable.id, label: nearestInteractable.label, actionVerb: promptVerb }
          : null,
        activeModal,
        dialogue,
        bannerText,
        feedbackText,
        attendeeSummary: cast.getAttendeeSummary(),
      };
    },

    update(dt, elapsed, avatar, camera) {
      if (!isActive) return;

      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) bannerText = null;
      }
      if (feedbackTimer > 0) {
        feedbackTimer -= dt;
        if (feedbackTimer <= 0) feedbackText = null;
      }

      // ==================== CEREMONY TIMERS & PROP ANIMATION ====================
      if (ceremonyStage === 'gathering') {
        actionTimer -= dt;
        if (actionTimer <= 0) {
          ceremonyStage = 'candles_lit';
          cast.setCeremonyFormation('clap');
          audioHooks.onBirthdaySong?.();
          activeModal = 'ceremony_wish';
          showBanner('🎶 Happy Birthday song is playing! Close your eyes and make a wish…', 5.0);
        }
      } else if (ceremonyStage === 'blowing') {
        actionTimer -= dt;
        if (actionTimer <= 0.9 && candlesLit) {
          candlesLit = false;
          env.setCandlesLit(false);
          env.triggerCandleSmoke();
          audioHooks.onApplause?.();
          cast.setCeremonyFormation('celebrate');
        }
        if (actionTimer <= 0) {
          ceremonyStage = 'ready_to_cut';
          showBanner('👏 Candles blown out! Now cut your Birthday Cake, Sishna!', 4.5);
        }
      } else if (ceremonyStage === 'cutting') {
        actionTimer -= dt;
        const p = 1 - Math.max(0, actionTimer / 2.4);
        // Position cake knife cleanly between Sishna's right hand and the cake edge
        const cutDepth = Math.sin(p * Math.PI) * 0.32;
        env.cakeKnifeGroup.position.set(
          0.16,
          env.cakeTablePos.y + 1.48 - cutDepth,
          0.95 - p * 0.22
        );
        env.cakeKnifeGroup.rotation.set(0.35 + cutDepth * 0.6, Math.PI, 0);

        if (p > 0.55 && !cakeCut) {
          cakeCut = true;
          env.setCakeCutState(true, 0);
          audioHooks.onApplause?.();
        }
        if (actionTimer <= 0) {
          ceremonyStage = 'special_sharing';
          // Return knife neatly to table
          env.cakeKnifeGroup.position.set(0.7, env.cakeTablePos.y + 0.95, 1.15);
          env.cakeKnifeGroup.rotation.set(0, -0.6, 0);
          activeModal = 'cake_sharing';
          showBanner('🍰 Cake cut! Share the first pieces with Mother, Father, Sahishna & Aswin!', 5.0);
        }
      } else if (activeSharingAction && activeSharingRecipient) {
        actionTimer -= dt;
        const t = 1 - Math.max(0, actionTimer / 3.0);
        const otherPos = cast.getCompulsoryPosition(activeSharingRecipient);
        const recipientMouthOffsetY = activeSharingRecipient === 'sahishna' ? 1.38 : 1.50;
        const sishnaMouthOffsetY = 1.48;

        // 3-phase cake-to-mouth animation:
        // Phase 1 (0.00 -> 0.42): Lift cake slice smoothly along an arc to recipient's mouth
        // Phase 2 (0.42 -> 0.72): Hold right at mouth & shrink as they take a happy bite
        // Phase 3 (0.72 -> 1.00): Slice eaten -> warm celebration reaction
        if (t < 0.72) {
          env.cakeSliceProp.visible = true;
          const reachT = Math.min(1, t / 0.44);
          const easeT = reachT * reachT * (3 - 2 * reachT);
          const arcLift = Math.sin(easeT * Math.PI) * 0.14;

          if (activeSharingDir === 'sishna_to_other') {
            const startP = new THREE.Vector3(playerPos.x + 0.24, playerPos.y + 1.10, playerPos.z + 0.04);
            const mouthP = new THREE.Vector3(otherPos.x - 0.14, otherPos.y + recipientMouthOffsetY, otherPos.z + 0.04);
            env.cakeSliceProp.position.lerpVectors(startP, mouthP, easeT);
            env.cakeSliceProp.position.y += arcLift;
          } else {
            const startP = new THREE.Vector3(otherPos.x - 0.24, otherPos.y + 1.10, otherPos.z + 0.04);
            const mouthP = new THREE.Vector3(playerPos.x + 0.14, playerPos.y + sishnaMouthOffsetY, playerPos.z + 0.04);
            env.cakeSliceProp.position.lerpVectors(startP, mouthP, easeT);
            env.cakeSliceProp.position.y += arcLift;
          }

          // Bite shrink during 0.50 -> 0.72
          const biteScale = t > 0.50 ? Math.max(0.05, 1 - (t - 0.50) / 0.22) : 1.0;
          env.cakeSliceProp.scale.setScalar(biteScale);
        } else {
          env.cakeSliceProp.visible = false;
          env.cakeSliceProp.scale.setScalar(1);
        }

        if (actionTimer <= 0) {
          env.cakeSliceProp.visible = false;
          env.cakeSliceProp.scale.setScalar(1);
          activeSharingAction = null;
          activeSharingRecipient = null;
          activeSharingDir = null;
          camOverridePos = null;
          camOverrideLook = null;
          cast.endSpecialSharing();
          // Keep modal closed so the player enjoys the scene unobstructed; bottom button reopens Cake Sharing smoothly
          activeModal = null;
          showFeedback('💖 Cake shared! Tap "SHARE CAKE" below to share with another loved one or serve all guests.', 4.5);
        }
      } else {
        env.cakeSliceProp.visible = false;
        env.cakeSliceProp.scale.setScalar(1);
      }

      // ==================== PLAYER MOVEMENT (WASD + TAP-TO-MOVE) ====================
      const lockedByCeremony =
        ceremonyStage === 'gathering' ||
        ceremonyStage === 'blowing' ||
        ceremonyStage === 'cutting' ||
        activeSharingAction !== null;

      let moveX = 0;
      let moveZ = 0;
      if (!lockedByCeremony) {
        if (keys.has('w') || keys.has('arrowup')) moveZ -= 1;
        if (keys.has('s') || keys.has('arrowdown')) moveZ += 1;
        if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
        if (keys.has('d') || keys.has('arrowright')) moveX += 1;
      }

      let moving = false;
      if (moveX !== 0 || moveZ !== 0) {
        standUp();
        isDancing = false;
        if (photoModeLabel) this.exitPhotoMode();
        activePath = [];
        pendingInteract = null;
        destMarker.hide();
        camOverridePos = null;
        camOverrideLook = null;

        const len = Math.hypot(moveX, moveZ);
        const nx = moveX / len;
        const nz = moveZ / len;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const worldDx = nx * cosY + nz * sinY;
        const worldDz = -nx * sinY + nz * cosY;
        const speed = keys.has('shift') ? 6.2 : 3.9;
        const nextX = playerPos.x + worldDx * speed * dt;
        const nextZ = playerPos.z + worldDz * speed * dt;
        const resolved = resolveCollisions(nextX, nextZ);
        const gy = sampleBirthdayWalkableY(resolved.x, resolved.z);
        if (gy !== null) {
          playerPos.set(resolved.x, gy, resolved.z);
          const targetRot = Math.atan2(worldDx, worldDz);
          const diff = Math.atan2(Math.sin(targetRot - playerRotY), Math.cos(targetRot - playerRotY));
          playerRotY += diff * Math.min(1, dt * 11);
          moving = true;
          smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, speed, Math.min(1, dt * 10));
        }
      } else if (!lockedByCeremony && activePath.length > 0) {
        const wp = activePath[0];
        const dx = wp.x - playerPos.x;
        const dz = wp.z - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.45) {
          activePath.shift();
          if (activePath.length === 0) {
            destMarker.hide();
            if (pendingInteract) {
              const p = pendingInteract;
              pendingInteract = null;
              executeInteractable(p);
            }
          }
        } else {
          const speed = 4.2;
          const step = Math.min(d, speed * dt);
          const next = resolveCollisions(playerPos.x + (dx / d) * step, playerPos.z + (dz / d) * step);
          const gy = sampleBirthdayWalkableY(next.x, next.z);
          if (gy !== null) {
            playerPos.set(next.x, gy, next.z);
            const targetRot = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(targetRot - playerRotY), Math.cos(targetRot - playerRotY));
            playerRotY += diff * Math.min(1, dt * 10);
            moving = true;
            smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, speed, Math.min(1, dt * 10));
          } else {
            activePath = [];
            destMarker.hide();
          }
        }
      } else {
        smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, 0, Math.min(1, dt * 12));
      }

      // Sync Sishna avatar pose & footsteps
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      contactShadow.position.set(playerPos.x, playerPos.y + 0.02, playerPos.z);

      if (moving) {
        avatar.setMode('walk');
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          audioHooks.onFootstep?.(sampleBirthdaySurface(playerPos.x, playerPos.z));
          footstepTimer = 0.36;
        }
      } else if (seatedSpot) {
        avatar.setMode('sit_chair');
      } else if (isDancing) {
        avatar.setMode('dance');
      } else if (ceremonyStage === 'blowing' || ceremonyStage === 'cutting' || activeSharingAction) {
        avatar.setMode('wave');
      } else {
        avatar.setMode('idle');
      }

      // Find nearest interactable
      nearestInteractable = null;
      let bestDist = Infinity;
      for (const inter of interactables) {
        const d = Math.hypot(inter.position.x - playerPos.x, inter.position.z - playerPos.z);
        if (d <= inter.radius && d < bestDist) {
          bestDist = d;
          nearestInteractable = inter;
        }
      }

      // Update environment, terrain, marker, and all NPCs
      terrain.update(elapsed);
      env.update(dt, elapsed, playerPos);
      destMarker.update(dt, elapsed);
      const sharingProgress = activeSharingAction ? 1 - Math.max(0, actionTimer / 3.0) : 0;
      const pauseCompanionFollow =
        ceremonyStage === 'gathering' ||
        ceremonyStage === 'candles_lit' ||
        ceremonyStage === 'blowing' ||
        ceremonyStage === 'ready_to_cut' ||
        ceremonyStage === 'cutting' ||
        activeSharingAction !== null ||
        photoModeLabel !== null ||
        isDancing;
      cast.update(dt, elapsed, playerPos, playerRotY, camera, {
        pauseCompanionFollow,
        sharingProgress,
        sharingDirection: activeSharingDir,
      });

      // ==================== SMOOTH THIRD-PERSON CAMERA ====================
      const desiredPos = new THREE.Vector3();
      const desiredLook = new THREE.Vector3();
      if (camOverridePos && camOverrideLook) {
        desiredPos.copy(camOverridePos);
        desiredLook.copy(camOverrideLook);
      } else {
        const horiz = Math.cos(camPitch) * camDist;
        const vert = Math.sin(camPitch) * camDist + 1.55;
        desiredPos.set(
          playerPos.x + Math.sin(camYaw) * horiz,
          playerPos.y + vert,
          playerPos.z + Math.cos(camYaw) * horiz
        );
        const groundAtCam = sampleBirthdayWalkableY(desiredPos.x, desiredPos.z);
        if (groundAtCam !== null && desiredPos.y < groundAtCam + 0.65) {
          desiredPos.y = groundAtCam + 0.65;
        }
        desiredLook.set(playerPos.x, playerPos.y + 1.38, playerPos.z);
      }

      const camAlpha = 1 - Math.exp(-7.5 * Math.min(dt, 0.05));
      camCurrentPos.lerp(desiredPos, camAlpha);
      camCurrentLook.lerp(desiredLook, camAlpha);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    },

    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
      cast.dispose();
    },
  };
}
