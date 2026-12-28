import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildMansionLocationsEast } from './mansionLocationsEast';
import { buildMansionLocationsMain } from './mansionLocationsMain';
import { createMansionMaterials } from './mansionMaterials';
import {
  buildMansionTerrain,
  getMansionZoneInfo,
  sampleMansionWalkableY,
  type AnimatedGateHandle,
} from './mansionTerrain';
import {
  MANSION_ZONE_BY_ID,
  MANSION_ZONES,
  type MansionAerialMarker,
  type MansionBoxCollider,
  type MansionCircleCollider,
  type MansionHUDState,
  type MansionInteractable,
  type MansionLightingMood,
  type MansionModalKind,
  type MansionPlayableTextures,
  type MansionSpawnLocation,
} from './mansionTypes';
import { createMansionLuxuryCar } from './mansionCar';
import { createMansionPersonalYacht } from './mansionYacht';
import {
  createMansionFamilySystem,
  type MansionFamilyMemberId,
} from './mansionFamily';
import {
  DEFAULT_COMPANION_PERSISTENCE,
  type CompanionPersistenceState,
} from '../../companionState';
import { universalInteraction, type InteractionOption } from '../../interactionSystem';
import { NpcNameLabelSystem } from '../aswins_surprise/npcNameLabelSystem';
import {
  MANSION_FIRST_FLOOR_Y,
  MANSION_GROUND_FLOOR_Y,
} from './mansionInteriorExpanded';

export interface MansionAtmosphereState {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyHex: number;
  keyIntensity: number;
  exposure: number;
}

export interface MansionPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: MansionSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): MansionHUDState;
  getAtmosphereState(): MansionAtmosphereState;
  triggerInteract(): boolean;
  setActiveModal(modal: MansionModalKind): void;
  selectInteriorRoom(roomId: string): void;
  setLightingMood(mood: MansionLightingMood): void;
  boardYacht(): boolean;
  disembarkYacht(): boolean;
  returnYachtToDock(): void;
  enterCar(): boolean;
  exitCar(): boolean;
  /** True while Sishna is driving the mansion luxury car. */
  isDrivingCar(): boolean;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: MansionSpawnLocation): void;
  walkToDestination(destId: MansionSpawnLocation): boolean;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  walkToPoint(x: number, z: number): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  interactWithId(id: string): boolean;
  talkToFamilyMember(memberId: MansionFamilyMemberId): boolean;
  selectFamilyTopic(topicIndex: number): void;
  closeFamilyDialogue(): void;
  setCompanionStateProvider(fn: () => CompanionPersistenceState): void;
  setSahishnaUnlockHook(fn: () => void): void;
  setFootstepHook(fn: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void): void;
  setWardrobeHook(fn: () => void): void;
  dispose(): void;
}

function createContactShadow(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.95, 0.95);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.44 } },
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

export function buildSishnasMansionPlayableScene(
  textures: MansionPlayableTextures
): MansionPlayableHandle {
  const group = new THREE.Group();
  group.name = 'SishnasMansionPlayableGroup';

  const mats = createMansionMaterials(textures);
  const interactables: MansionInteractable[] = [];
  const boxColliders: MansionBoxCollider[] = [];
  const circleColliders: MansionCircleCollider[] = [];

  // 1. Water-Surrounded Coastal Island Terrain, Boundary Wall, Small Harbour Access Gate & Wooden Dock
  const terrain = buildMansionTerrain(textures, mats, interactables, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Locations 01, 02 (with walkable interior), 03, 06, 07
  const mainLocs = buildMansionLocationsMain(mats, interactables, boxColliders, circleColliders);
  group.add(mainLocs.group);

  // 3. Locations 04, 05, 08, 09, 10 (with kickable football & fire pit)
  const eastLocs = buildMansionLocationsEast(mats, interactables, boxColliders, circleColliders);
  group.add(eastLocs.group);

  // 4. Interactive Personal Yacht moored at the Wooden Harbour Dock
  const yacht = createMansionPersonalYacht(mats);
  group.add(yacht.group);
  interactables.push({
    id: 'personal_yacht_board',
    kind: 'yacht_board',
    label: "Sishna's Personal Yacht",
    actionVerb: 'Board',
    position: yacht.getBoardPromptPosition(),
    radius: 5.5,
  });

  // 4b. Drivable Luxury Sedan parked on the Grand Entrance Driveway
  const luxuryCar = createMansionLuxuryCar(mats);
  group.add(luxuryCar.group);
  circleColliders.push(luxuryCar.collider);
  const carInteractable: MansionInteractable = {
    id: 'luxury_car_drive',
    kind: 'car_drive',
    label: "Sishna's Luxury Car",
    actionVerb: 'Drive',
    position: luxuryCar.getInteractPosition(),
    radius: 4.2,
  };
  interactables.push(carInteractable);

  // 4c. Living Family NPCs inside Sishna's Mansion ONLY (Swapna, Mohanan, and Sahishna)
  const family = createMansionFamilySystem(interactables);
  group.add(family.group);

  // Floating name labels for the 3 permanent family residents (no random NPCs in Mansion)
  const familyNameLabels = new NpcNameLabelSystem();
  group.add(familyNameLabels.group);
  for (const info of [
    { id: 'swapna' as const, displayName: 'Swapna', roleTag: 'Amma · Mother', accentColor: '#ffd28a' },
    { id: 'mohanan' as const, displayName: 'Mohanan', roleTag: 'Achan · Father', accentColor: '#9ed4ff' },
    { id: 'sahishna' as const, displayName: 'Sahishna', roleTag: 'Little Sister', accentColor: '#ffb6e0' },
  ]) {
    familyNameLabels.register({
      id: `mansion_family_${info.id}`,
      displayName: info.displayName,
      roleTag: info.roleTag,
      accentColor: info.accentColor,
      getHeadWorldPos: (out) => {
        const st = family.getMemberStates().find((m) => m.id === info.id);
        if (st) out.set(st.pos.x, st.pos.y + 1.65, st.pos.z);
        else out.set(0, -100, 0);
      },
    });
  }

  const gatesById = new Map<string, AnimatedGateHandle>([
    [terrain.harbourGate.id, terrain.harbourGate],
    [mainLocs.mainGate.id, mainLocs.mainGate],
    [mainLocs.mansionDoor.id, mainLocs.mansionDoor],
  ]);

  const allWalkTargets: THREE.Object3D[] = [
    ...terrain.walkTargets,
    ...mainLocs.walkTargets,
    ...eastLocs.walkTargets,
  ];

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // Streamed Outer Estate Boulevard & Garden Pavilions
  const openWorldExp = buildOpenWorldExpansion('sishnas_mansion');
  group.add(openWorldExp.group);

  // 5. Unified 2D A* NavGrid covering the entire estate, harbour gate stairs, wooden dock & mansion interior
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -72,
    maxX: 72,
    minZ: -64,
    maxZ: 68,
    cellSize: 1.25,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleMansionWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let wardrobeHook: (() => void) | null = null;
  let companionStateProvider: () => CompanionPersistenceState = () => DEFAULT_COMPANION_PERSISTENCE;
  let sahishnaUnlockHook: (() => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(-2, 4.2, 54);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();
  let isSwimming = false;
  let isOnUpperFloor = false;

  let lightingMood: MansionLightingMood = 'twilight';
  let activeModal: MansionModalKind = null;
  let activeInteriorRoomId = 'living_room';
  let goalsScored = 0;

  let lastZoneId = '';
  let zoneBannerText = '';
  let zoneBannerTimer = 0;

  let nearestInteractable: MansionInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: MansionInteractable | null = null;
  let autoWalkLabel = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;
  let stuckTimer = 0;
  let stuckAnchorX = 0;
  let stuckAnchorZ = 0;

  const keys = new Set<string>();
  let touchMoveX = 0;
  let touchMoveZ = 0;
  let touchRun = false;

  // Camera state (Follow + Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.25;
  let camDist = 7.4;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const aerialTarget = new THREE.Vector3(-2, 5.2, -2);
  let aerialYaw = 0.0;
  let aerialPitch = 0.76;
  let aerialDist = 144;
  let selectedAerialDest: MansionSpawnLocation | null = null;

  const aerialMarkers: MansionAerialMarker[] = MANSION_ZONES.map((z) => ({
    id: z.id,
    index: z.index,
    label: z.label,
    screenX: 0.5,
    screenY: 0.5,
    visible: false,
    worldX: z.aerialX,
    worldZ: z.aerialZ,
  }));
  const aerialPlayerPin = { screenX: 0.5, screenY: 0.5, visible: false };

  const raycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  const showFeedback = (msg: string, duration = 2.6) => {
    navFeedback = msg;
    navFeedbackTimer = duration;
  };

  const clearAutoWalk = () => {
    activePath = [];
    pendingInteractable = null;
    autoWalkLabel = '';
    destMarker.hide();
  };

  const resolvePlayerCollisions = (x: number, z: number): [number, number] => {
    let rx = x;
    let rz = z;
    for (let i = 0; i < boxColliders.length; i++) {
      const b = boxColliders[i];
      if (b.enabled === false) continue;
      const cx = Math.max(b.minX, Math.min(rx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = PLAYER_RADIUS - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        } else {
          const dLeft = Math.abs(rx - b.minX);
          const dRight = Math.abs(b.maxX - rx);
          const dTop = Math.abs(rz - b.minZ);
          const dBot = Math.abs(b.maxZ - rz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) rx = b.minX - PLAYER_RADIUS;
          else if (m === dRight) rx = b.maxX + PLAYER_RADIUS;
          else if (m === dTop) rz = b.minZ - PLAYER_RADIUS;
          else rz = b.maxZ + PLAYER_RADIUS;
        }
      }
    }
    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = c.radius + PLAYER_RADIUS;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return [rx, rz];
  };

  const toggleGate = (gateId: string): boolean => {
    const g = gatesById.get(gateId);
    if (!g) return false;
    g.isOpen = !g.isOpen;
    g.collider.enabled = !g.isOpen;
    navGrid.rebuildRegion(g.collider.minX, g.collider.maxX, g.collider.minZ, g.collider.maxZ);
    showFeedback(
      `${gateId === 'harbour_gate' ? 'Harbour Access Gate' : gateId === 'mansion_front_door' ? 'Main Mansion Doors' : 'Grand Iron Gates'} ${g.isOpen ? 'opened' : 'closed'}`
    );
    return true;
  };

  const exitSwimmingPool = (): void => {
    if (!isSwimming) return;
    isSwimming = false;
    playerPos.set(24.5, 5.4, 13.0);
    playerRotY = -Math.PI * 0.5;
    if (activeAvatar) activeAvatar.setMode('idle');
    showFeedback('Exited the Infinity Swimming Pool onto the pool deck');
  };

  const executeInteractable = (item: MansionInteractable): boolean => {
    clearAutoWalk();
    if (item.kind === 'family_talk' && item.familyMemberId) {
      family.startInteraction(item.familyMemberId, companionStateProvider());
      return true;
    }
    if (item.kind === 'gate_toggle' || item.kind === 'door_toggle') {
      return item.gateId ? toggleGate(item.gateId) : false;
    }
    if (item.kind === 'mansion_interior') {
      activeModal = 'mansion_interior';
      return true;
    }
    if (item.kind === 'wardrobe_open') {
      activeInteriorRoomId = 'dressing_wardrobe_room';
      if (wardrobeHook) {
        wardrobeHook();
      } else {
        activeModal = 'mansion_interior';
      }
      return true;
    }
    if (item.kind === 'yacht_board') {
      return boardYacht();
    }
    if (item.kind === 'car_drive') {
      return enterCar();
    }
    if (item.kind === 'kick_ball') {
      eastLocs.football.kickFrom(playerPos, playerRotY);
      showFeedback('⚽ Nice kick!');
      return true;
    }
    if (item.kind === 'pool_swim') {
      standUp();
      isSwimming = true;
      playerPos.set(34.5, 4.75, 13.0);
      playerRotY = Math.PI * 0.5;
      if (activeAvatar) activeAvatar.setMode('idle');
      showFeedback('🏊 Swimming in the Infinity Pool — WASD to swim, E to exit pool');
      return true;
    }
    if (item.kind === 'tv_interact') {
      showFeedback(mainLocs.expandedInterior.cycleTvChannel(), 3.2);
      return true;
    }
    if (item.kind === 'kitchen_action' || item.kind === 'bathroom_use' || item.kind === 'appliance_toggle') {
      showFeedback(mainLocs.expandedInterior.toggleAppliance(item.id), 3.2);
      return true;
    }
    if (item.kind === 'light_fan_toggle') {
      showFeedback(mainLocs.expandedInterior.toggleLights(), 2.8);
      return true;
    }
    if (item.kind === 'floor_transition') {
      standUp();
      if (item.id === 'mansion_stairs_up') {
        isOnUpperFloor = true;
        playerPos.set(-2, MANSION_FIRST_FLOOR_Y, -6.5);
        playerRotY = 0;
        showFeedback('🏛️ First Floor — 3 Bedrooms, 3 Attached Bathrooms & Upper Balcony', 3.6);
      } else {
        isOnUpperFloor = false;
        playerPos.set(-2, MANSION_GROUND_FLOOR_Y, -16.8);
        playerRotY = 0;
        showFeedback('🏛️ Ground Floor — Living Hall, Kitchen, Dining & 2 Bedrooms', 3.2);
      }
      return true;
    }
    if (
      (item.kind === 'sit' ||
        item.kind === 'dine' ||
        item.kind === 'firepit' ||
        item.kind === 'pool_relax') &&
      item.seatPosition
    ) {
      isSeated = true;
      seatedLabel = item.label;
      playerPos.copy(item.seatPosition);
      if (item.seatRotationY !== undefined) playerRotY = item.seatRotationY;
      seatExitPos.copy(item.exitPosition ?? item.seatPosition);
      if (activeAvatar) activeAvatar.setMode('sit_chair');
      showFeedback(`Relaxing at ${item.label}`);
      return true;
    }
    return false;
  };

  /**
   * Universal Two-Step Interaction confirmation for Mansion objects, furniture, appliances, pool, vehicles & family.
   * Step 1: Select -> display action options. Step 2: Confirm -> walk & execute.
   */
  const openTwoStepForInteractable = (item: MansionInteractable): boolean => {
    const walkThenExecute = (customExec?: () => void) => {
      const distNow = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
      if (distNow <= item.radius || isOnUpperFloor) {
        if (customExec) customExec();
        else executeInteractable(item);
        return;
      }
      const ok = walkToPoint(item.position.x, item.position.z, item.label);
      if (ok) {
        pendingInteractable = item;
      } else if (customExec) {
        customExec();
      } else {
        executeInteractable(item);
      }
    };

    const options: InteractionOption[] = [];
    let categoryIcon = '✨';
    let subtitle = 'Confirm to walk over and interact';

    if (item.kind === 'tv_interact') {
      categoryIcon = '📺';
      subtitle = mainLocs.expandedInterior.tvOn ? 'Living Hall Smart TV is ON' : 'Living Hall Smart TV is OFF';
      options.push(
        {
          id: 'tv_watch',
          label: 'Watch TV / Next Channel',
          icon: '📺',
          primary: true,
          onConfirm: () => walkThenExecute(() => showFeedback(mainLocs.expandedInterior.cycleTvChannel(), 3.2)),
        },
        {
          id: 'tv_power',
          label: mainLocs.expandedInterior.tvOn ? 'Turn Off TV' : 'Turn On TV',
          icon: '⏻',
          onConfirm: () => walkThenExecute(() => showFeedback(mainLocs.expandedInterior.toggleTv(), 2.8)),
        }
      );
    } else if (item.kind === 'light_fan_toggle') {
      categoryIcon = '💡';
      subtitle = `Lights: ${mainLocs.expandedInterior.lightsOn ? 'ON' : 'OFF'} · Ceiling Fans: ${mainLocs.expandedInterior.fansOn ? 'ON' : 'OFF'}`;
      options.push(
        {
          id: 'toggle_lights',
          label: mainLocs.expandedInterior.lightsOn ? 'Switch Lights Off' : 'Switch Lights On',
          icon: '💡',
          primary: true,
          onConfirm: () => showFeedback(mainLocs.expandedInterior.toggleLights(), 2.8),
        },
        {
          id: 'toggle_fans',
          label: mainLocs.expandedInterior.fansOn ? 'Turn Fans Off' : 'Turn Fans On',
          icon: '🌀',
          onConfirm: () => showFeedback(mainLocs.expandedInterior.toggleFans(), 2.8),
        }
      );
    } else if (item.kind === 'pool_swim') {
      categoryIcon = '🏊';
      subtitle = 'Enter via pool steps and swim in the turquoise infinity pool';
      options.push({
        id: 'swim_enter',
        label: 'Swim',
        icon: '🏊',
        primary: true,
        onConfirm: () => walkThenExecute(),
      });
    } else if (item.kind === 'family_talk') {
      categoryIcon = '💬';
      subtitle = 'Mansion Family Member';
      options.push(
        {
          id: 'talk',
          label: 'Talk',
          icon: '💬',
          primary: true,
          onConfirm: () => walkThenExecute(),
        },
        {
          id: 'greet',
          label: 'Greet',
          icon: '👋',
          onConfirm: () => showFeedback(`👋 Greeted ${item.label}!`, 2.6),
        }
      );
    } else {
      if (item.kind === 'car_drive') categoryIcon = '🚗';
      else if (item.kind === 'yacht_board') categoryIcon = '🛥️';
      else if (item.kind === 'sit' || item.kind === 'pool_relax') categoryIcon = '🛋️';
      else if (item.kind === 'dine') categoryIcon = '🍽️';
      else if (item.kind === 'kitchen_action') categoryIcon = '🍳';
      else if (item.kind === 'bathroom_use') categoryIcon = '🚿';
      else if (item.kind === 'floor_transition') categoryIcon = '🏛️';
      else if (item.kind === 'door_toggle' || item.kind === 'gate_toggle') categoryIcon = '🚪';
      else if (item.kind === 'wardrobe_open') categoryIcon = '👗';
      options.push({
        id: 'confirm',
        label: item.actionVerb || 'Interact',
        icon: categoryIcon,
        primary: true,
        onConfirm: () => walkThenExecute(),
      });
    }

    universalInteraction.open({
      id: item.id,
      title: item.label,
      subtitle,
      categoryIcon,
      options,
    });
    return true;
  };

  const standUp = () => {
    if (!isSeated) return;
    isSeated = false;
    seatedLabel = '';
    const wy = sampleMansionWalkableY(seatExitPos.x, seatExitPos.z);
    playerPos.set(seatExitPos.x, wy ?? seatExitPos.y, seatExitPos.z);
    if (activeAvatar) activeAvatar.setMode('idle');
  };

  const enterCar = (): boolean => {
    if (luxuryCar.isDriving) return true;
    if (yacht.isAboard) disembarkYacht();
    standUp();
    clearAutoWalk();
    luxuryCar.enter();
    cameraMode = 'follow';
    camDist = 9.2;
    camPitch = 0.24;
    camYaw = luxuryCar.yaw + Math.PI;
    showFeedback("Driving Sishna's Luxury Car — WASD / Arrows to steer, E to exit");
    return true;
  };

  const exitCar = (): boolean => {
    if (!luxuryCar.isDriving) return false;
    luxuryCar.exit();
    const exitPos = luxuryCar.getExitPosition();
    playerPos.copy(exitPos);
    playerRotY = luxuryCar.yaw;
    camDist = 7.4;
    if (activeAvatar) activeAvatar.setMode('idle');
    showFeedback('Parked Luxury Car');
    return true;
  };

  const boardYacht = (): boolean => {
    if (yacht.isAboard) return true;
    if (luxuryCar.isDriving) exitCar();
    standUp();
    clearAutoWalk();
    yacht.board();
    cameraMode = 'follow';
    camDist = 14.5;
    camPitch = 0.28;
    showFeedback("Aboard Sishna's Personal Yacht — WASD/Arrows to cruise!");
    return true;
  };

  const disembarkYacht = (): boolean => {
    if (!yacht.isAboard) return false;
    if (!yacht.isNearDock()) {
      yacht.returnToDock();
    }
    yacht.disembark();
    const dockPos = yacht.getDisembarkPosition();
    playerPos.copy(dockPos);
    playerRotY = Math.PI * 0.25;
    camDist = 7.4;
    if (activeAvatar) activeAvatar.setMode('idle');
    showFeedback('Disembarked onto the Wooden Harbour Dock');
    return true;
  };

  const triggerInteract = (): boolean => {
    if (!isActive) return false;
    if (activeModal) {
      activeModal = null;
      return true;
    }
    if (isSwimming) {
      universalInteraction.open({
        id: 'mansion_pool_exit',
        title: 'Infinity Swimming Pool',
        subtitle: 'Swimming in the turquoise pool',
        categoryIcon: '🏊',
        options: [
          {
            id: 'exit_pool',
            label: 'Exit Pool',
            icon: '🪜',
            primary: true,
            onConfirm: () => exitSwimmingPool(),
          },
          {
            id: 'float_relax',
            label: 'Float & Relax',
            icon: '✨',
            onConfirm: () => showFeedback('✨ Floating peacefully in the Infinity Pool'),
          },
        ],
      });
      return true;
    }
    if (luxuryCar.isDriving) {
      universalInteraction.open({
        id: 'mansion_car_exit',
        title: "Sishna's Luxury Car",
        subtitle: 'Confirm to park and exit the vehicle',
        categoryIcon: '🚗',
        options: [
          {
            id: 'exit_car',
            label: 'Exit Vehicle',
            icon: '🚪',
            primary: true,
            onConfirm: () => exitCar(),
          },
        ],
      });
      return true;
    }
    if (yacht.isAboard) {
      universalInteraction.open({
        id: 'mansion_yacht_exit',
        title: "Sishna's Personal Yacht",
        subtitle: 'Confirm to disembark onto the Wooden Harbour Dock',
        categoryIcon: '🛥️',
        options: [
          {
            id: 'disembark_yacht',
            label: 'Disembark Yacht',
            icon: '⚓',
            primary: true,
            onConfirm: () => disembarkYacht(),
          },
        ],
      });
      return true;
    }
    if (isSeated) {
      standUp();
      return true;
    }
    if (nearestInteractable) {
      return openTwoStepForInteractable(nearestInteractable);
    }
    return false;
  };

  const walkToPoint = (tx: number, tz: number, label = ''): boolean => {
    if (luxuryCar.isDriving) {
      showFeedback('Exit the Luxury Car first to walk');
      return false;
    }
    if (yacht.isAboard) {
      showFeedback('Disembark from the Personal Yacht first to walk');
      return false;
    }
    standUp();
    activeModal = null;
    const path = navGrid.findPath(playerPos.x, playerPos.z, tx, tz);
    if (!path || path.length === 0) {
      showFeedback('Cannot reach that spot (try opening a gate first)');
      return false;
    }
    activePath = path;
    pendingInteractable = null;
    autoWalkLabel = label;
    const end = path[path.length - 1];
    const ey = sampleMansionWalkableY(end.x, end.z) ?? playerPos.y;
    destMarker.show(end.x, ey, end.z, 'move');
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;
    return true;
  };

  const walkToDestination = (destId: MansionSpawnLocation): boolean => {
    const z = MANSION_ZONE_BY_ID.get(destId);
    if (!z) return false;
    cameraMode = 'follow';
    selectedAerialDest = null;
    return walkToPoint(z.walkX, z.walkZ, z.label);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'e') {
      triggerInteract();
    } else if (k === 'v') {
      if (!activeModal) {
        cameraMode = cameraMode === 'aerial' ? 'follow' : 'aerial';
        if (cameraMode === 'aerial') {
          aerialTarget.set(playerPos.x * 0.4, 5.2, playerPos.z * 0.4);
        }
      }
    } else if (k === 'escape') {
      if (activeModal) {
        activeModal = null;
      } else if (cameraMode === 'aerial') {
        cameraMode = 'follow';
      } else if (isSeated) {
        standUp();
      }
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
  };

  const applyLightingMood = (mood: MansionLightingMood) => {
    lightingMood = mood;
    mats.applyLightingMood(mood);
  };

  const getAtmosphereState = (): MansionAtmosphereState => {
    if (lightingMood === 'daylight') {
      return {
        bgHex: 0x8ac8f2,
        fogHex: 0xbce2f8,
        fogDensity: 0.0022,
        hemiSky: 0xdff2ff,
        hemiGround: 0x5c7258,
        hemiIntensity: 1.45,
        keyHex: 0xfff8e6,
        keyIntensity: 2.3,
        exposure: 1.05,
      };
    }
    if (lightingMood === 'sunset') {
      return {
        bgHex: 0x5c3e68,
        fogHex: 0x8e5d72,
        fogDensity: 0.0028,
        hemiSky: 0xffb88c,
        hemiGround: 0x3a2c44,
        hemiIntensity: 1.25,
        keyHex: 0xffb470,
        keyIntensity: 2.0,
        exposure: 1.08,
      };
    }
    return {
      bgHex: 0x101c42,
      fogHex: 0x1c2c58,
      fogDensity: 0.0026,
      hemiSky: 0x7a96d4,
      hemiGround: 0x262438,
      hemiIntensity: 1.15,
      keyHex: 0xffd292,
      keyIntensity: 1.75,
      exposure: 1.12,
    };
  };

  const updateZoneBanner = (x: number, z: number, dt: number) => {
    const info = getMansionZoneInfo(x, z);
    if (info.id !== lastZoneId) {
      lastZoneId = info.id;
      zoneBannerText = info.title;
      zoneBannerTimer = 3.2;
    }
    if (zoneBannerTimer > 0) {
      zoneBannerTimer = Math.max(0, zoneBannerTimer - dt);
    }
  };

  return {
    group,
    onEnter(avatar, camera, spawnLocation = 'grand_mansion_entrance') {
      isActive = true;
      activeAvatar = avatar;
      activeModal = null;
      isSeated = false;
      seatedLabel = '';
      clearAutoWalk();
      keys.clear();

      if (yacht.isAboard) yacht.disembark();
      yacht.returnToDock();
      if (luxuryCar.isDriving) luxuryCar.exit();
      luxuryCar.resetToDriveway();

      const zone = MANSION_ZONE_BY_ID.get(spawnLocation) ?? MANSION_ZONES[0];
      const wy = sampleMansionWalkableY(zone.spawnX, zone.spawnZ) ?? 4.2;
      playerPos.set(zone.spawnX, wy, zone.spawnZ);
      playerRotY = zone.spawnRotY;
      camYaw = zone.camYaw;
      camPitch = 0.25;
      camDist = 7.4;
      cameraMode = 'follow';
      selectedAerialDest = null;

      lastZoneId = zone.id;
      zoneBannerText = zone.title;
      zoneBannerTimer = 3.2;

      avatar.root.visible = true;
      avatar.root.scale.setScalar(1.0);
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('idle');

      // Immediate camera framing
      const lookX = playerPos.x;
      const lookY = playerPos.y + 1.45;
      const lookZ = playerPos.z;
      camCurrentLook.set(lookX, lookY, lookZ);
      camCurrentPos.set(
        lookX + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        lookY + Math.sin(camPitch) * camDist,
        lookZ + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      family.onEnter(companionStateProvider());
    },

    onExit() {
      isActive = false;
      keys.clear();
      clearAutoWalk();
      activeModal = null;
      family.onExit();
      if (yacht.isAboard) yacht.disembark();
      if (luxuryCar.isDriving) luxuryCar.exit();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    },

    update(dt, elapsed, avatar, camera) {
      if (!isActive) return;

      mats.updateShaders(elapsed);
      terrain.update(elapsed);
      mainLocs.update(elapsed);
      eastLocs.update(dt, elapsed, () => {
        goalsScored += 1;
        showFeedback(`⚽ GOAL! (${goalsScored} scored)`);
      });
      family.update(dt, elapsed, playerPos, companionStateProvider());
      destMarker.update(dt, elapsed);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer <= 0) navFeedback = '';
      }

      // Smoothly animate openable gates & doors
      for (const g of gatesById.values()) {
        const target = g.isOpen ? 1 : 0;
        g.openProgress += (target - g.openProgress) * Math.min(1, dt * 6.5);
        g.leftPivot.rotation.y = -g.openProgress * g.maxAngle;
        if (g.rightPivot) {
          g.rightPivot.rotation.y = g.openProgress * g.maxAngle;
        }
      }

      // Gather directional input
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('w') || keys.has('arrowup')) inZ -= 1;
      if (keys.has('s') || keys.has('arrowdown')) inZ += 1;
      if (keys.has('a') || keys.has('arrowleft')) inX -= 1;
      if (keys.has('d') || keys.has('arrowright')) inX += 1;
      const hasInput = Math.hypot(inX, inZ) > 0.08;

      if (cameraMode === 'aerial') {
        if (hasInput && !activeModal) {
          const panSpeed = 48 * dt;
          const sinY = Math.sin(aerialYaw);
          const cosY = Math.cos(aerialYaw);
          aerialTarget.x += (inX * cosY + inZ * sinY) * panSpeed;
          aerialTarget.z += (-inX * sinY + inZ * cosY) * panSpeed;
          aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x, -75, 75);
          aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z, -65, 65);
        }
        yacht.update(dt, elapsed, 0, 0);
        luxuryCar.update(dt, elapsed, 0, 0, boxColliders, circleColliders);
      } else if (luxuryCar.isDriving) {
        // Drivable Luxury Sedan physics & smooth chase camera alignment
        const throttle = activeModal ? 0 : -inZ;
        const steer = activeModal ? 0 : inX;
        yacht.update(dt, elapsed, 0, 0);
        luxuryCar.update(dt, elapsed, throttle, steer, boxColliders, circleColliders);
        const seat = luxuryCar.getDriverSeatWorldTransform();
        playerPos.copy(seat.pos);
        playerRotY = seat.rotY;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMode('sit_chair');
        contactShadow.visible = false;

        // Gently follow behind the car as it turns & drives
        if (Math.abs(luxuryCar.speed) > 0.6) {
          const desiredCamYaw = luxuryCar.yaw + Math.PI;
          let yawDiff = desiredCamYaw - camYaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          camYaw += yawDiff * Math.min(1, dt * 3.4);
        }
      } else if (yacht.isAboard) {
        // Personal Yacht cruising physics
        const throttle = activeModal ? 0 : -inZ;
        const steer = activeModal ? 0 : inX;
        yacht.update(dt, elapsed, throttle, steer);
        luxuryCar.update(dt, elapsed, 0, 0, boxColliders, circleColliders);
        const seat = yacht.getSeatWorldTransform();
        playerPos.copy(seat.pos);
        playerRotY = seat.rotY;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else {
        yacht.update(dt, elapsed, 0, 0);
        luxuryCar.update(dt, elapsed, 0, 0, boxColliders, circleColliders);
        contactShadow.visible = !isSeated;

        if (!activeModal) {
          if (hasInput) {
            clearAutoWalk();
            if (isSeated) standUp();
            const len = Math.hypot(inX, inZ);
            const nx = inX / len;
            const nz = inZ / len;
            const sinY = Math.sin(camYaw);
            const cosY = Math.cos(camYaw);
            const worldX = nx * cosY + nz * sinY;
            const worldZ = -nx * sinY + nz * cosY;
            const run = touchRun || keys.has('shift');
            const speed = run ? 7.6 : 4.6;
            const candX = playerPos.x + worldX * speed * dt;
            const candZ = playerPos.z + worldZ * speed * dt;
            const [rx, rz] = resolvePlayerCollisions(candX, candZ);
            const wy = sampleMansionWalkableY(rx, rz);
            if (wy !== null) {
              playerPos.set(rx, wy, rz);
              const desiredYaw = Math.atan2(worldX, worldZ);
              let diff = desiredYaw - playerRotY;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              playerRotY += diff * Math.min(1, dt * 12);
              smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, speed, Math.min(1, dt * 10));
            }
          } else if (activePath.length > 0 && !isSeated) {
            const wp = activePath[0];
            const dx = wp.x - playerPos.x;
            const dz = wp.z - playerPos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.55) {
              activePath.shift();
              if (activePath.length === 0) {
                destMarker.hide();
                autoWalkLabel = '';
                if (pendingInteractable) {
                  const target = pendingInteractable;
                  pendingInteractable = null;
                  executeInteractable(target);
                }
              }
            } else {
              const stepSpeed = 5.4;
              const vx = (dx / dist) * stepSpeed;
              const vz = (dz / dist) * stepSpeed;
              const [rx, rz] = resolvePlayerCollisions(playerPos.x + vx * dt, playerPos.z + vz * dt);
              const wy = sampleMansionWalkableY(rx, rz);
              if (wy !== null) {
                playerPos.set(rx, wy, rz);
                const desiredYaw = Math.atan2(vx, vz);
                let diff = desiredYaw - playerRotY;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                playerRotY += diff * Math.min(1, dt * 12);
                smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, stepSpeed, Math.min(1, dt * 10));
              }
              stuckTimer += dt;
              if (stuckTimer > 1.2) {
                if (Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ) < 0.35) {
                  clearAutoWalk();
                }
                stuckTimer = 0;
                stuckAnchorX = playerPos.x;
                stuckAnchorZ = playerPos.z;
              }
            }
          } else {
            smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, Math.min(1, dt * 10));
          }
        }

        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        if (!isSeated) {
          avatar.setMode(smoothMoveSpeed > 0.35 ? 'walk' : 'idle');
        }
        contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);

        // Footstep audio cadence
        if (smoothMoveSpeed > 0.6 && !isSeated) {
          footstepTimer -= dt;
          if (footstepTimer <= 0) {
            footstepTimer = smoothMoveSpeed > 6.0 ? 0.3 : 0.42;
            footstepHook?.(playerPos.y < 1.6 ? 'wood' : 'stone');
          }
        }
      }

      // Keep car interactable tracking its parked world position
      carInteractable.position.copy(luxuryCar.getInteractPosition());

      // Update zone banner & nearest interactable
      updateZoneBanner(playerPos.x, playerPos.z, dt);
      nearestInteractable = null;
      let bestDist = Infinity;
      for (const item of interactables) {
        const d = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
        if (d <= item.radius && d < bestDist) {
          bestDist = d;
          nearestInteractable = item;
        }
      }

      // Camera Update
      if (cameraMode === 'aerial') {
        const desiredPos = new THREE.Vector3(
          aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist,
          aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
          aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist
        );
        camCurrentPos.lerp(desiredPos, Math.min(1, dt * 7.5));
        camCurrentLook.lerp(aerialTarget, Math.min(1, dt * 7.5));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);

        // Project 10 aerial destination markers + live player pin
        for (let i = 0; i < MANSION_ZONES.length; i++) {
          const z = MANSION_ZONES[i];
          projVec.set(z.aerialX, z.aerialY, z.aerialZ).project(camera);
          const m = aerialMarkers[i];
          m.visible = projVec.z >= -1 && projVec.z <= 1;
          m.screenX = (projVec.x + 1) * 0.5;
          m.screenY = (1 - projVec.y) * 0.5;
        }
        projVec.set(playerPos.x, playerPos.y + 2.2, playerPos.z).project(camera);
        aerialPlayerPin.visible = projVec.z >= -1 && projVec.z <= 1;
        aerialPlayerPin.screenX = (projVec.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - projVec.y) * 0.5;
      } else {
        const lookBase = luxuryCar.isDriving ? luxuryCar.position : playerPos;
        const targetLook = new THREE.Vector3(
          lookBase.x,
          lookBase.y + (yacht.isAboard ? 1.8 : luxuryCar.isDriving ? 1.35 : 1.48),
          lookBase.z
        );
        const desiredPos = new THREE.Vector3(
          targetLook.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
          targetLook.y + Math.sin(camPitch) * camDist,
          targetLook.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
        );
        camCurrentPos.lerp(desiredPos, Math.min(1, dt * 9.0));
        camCurrentLook.lerp(targetLook, Math.min(1, dt * 11.0));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);
      }
    },

    getHUDState(): MansionHUDState {
      const zone = getMansionZoneInfo(playerPos.x, playerPos.z);
      return {
        locationTitle: zone.title,
        zoneName: zone.zoneName,
        zoneBannerText,
        zoneBannerVisible: zoneBannerTimer > 0,
        elevationMeters: playerPos.y,
        lightingMood,
        nearestInteractable: nearestInteractable
          ? {
              id: nearestInteractable.id,
              kind: nearestInteractable.kind,
              label: nearestInteractable.label,
              actionVerb: nearestInteractable.actionVerb,
            }
          : null,
        isSeated,
        seatedLabel,
        isAboardYacht: yacht.isAboard,
        yachtSpeedKnots: Math.abs(yacht.speed) * 1.1,
        yachtNearDock: yacht.isNearDock(),
        isDrivingCar: luxuryCar.isDriving,
        carSpeedKmh: Math.abs(luxuryCar.speed) * 3.6,
        harbourGateOpen: terrain.harbourGate.isOpen,
        mainGateOpen: mainLocs.mainGate.isOpen,
        mansionDoorOpen: mainLocs.mansionDoor.isOpen,
        goalsScored,
        activeModal,
        activeInteriorRoomId,
        playerPos: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
        isRunning: touchRun || keys.has('shift'),
        isAutoWalking: activePath.length > 0,
        autoWalkLabel,
        navFeedback,
        cameraMode,
        aerialMarkers,
        aerialPlayerPin,
        selectedAerialDest,
        familyDialogue: family.getDialogue(),
        familyMembers: family.getMemberStates(),
      };
    },

    getAtmosphereState,
    triggerInteract,
    setActiveModal(modal) {
      activeModal = modal;
    },
    selectInteriorRoom(roomId) {
      activeInteriorRoomId = roomId;
    },
    setLightingMood: applyLightingMood,
    boardYacht,
    disembarkYacht,
    returnYachtToDock() {
      yacht.returnToDock();
      showFeedback('Personal Yacht returned to the Wooden Harbour Dock');
    },
    enterCar,
    exitCar,

    isDrivingCar: () => luxuryCar.isDriving,
    setMoveInput(x, z, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },
    adjustCameraOrbit(dx, dy) {
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.006;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.005, 0.35, 1.38);
      } else {
        camYaw -= dx * 0.006;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, -0.05, 1.05);
      }
    },
    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.05, 34, 175);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.008, 3.8, 22.0);
      }
    },
    setCameraMode(mode) {
      cameraMode = mode;
      if (mode === 'aerial') {
        aerialTarget.set(0, 5.2, 2);
      }
    },
    toggleCameraMode() {
      cameraMode = cameraMode === 'aerial' ? 'follow' : 'aerial';
      if (cameraMode === 'aerial') {
        aerialTarget.set(0, 5.2, 2);
      }
      return cameraMode;
    },
    resetAerialView() {
      aerialTarget.set(0, 5.2, 2);
      aerialYaw = 0;
      aerialPitch = 0.72;
      aerialDist = 112;
      selectedAerialDest = null;
    },
    focusAerialDestination(destId) {
      const z = MANSION_ZONE_BY_ID.get(destId);
      if (!z) return;
      cameraMode = 'aerial';
      selectedAerialDest = destId;
      aerialTarget.set(z.aerialX, z.aerialY * 0.5, z.aerialZ);
      aerialDist = z.aerialFocusDist;
    },
    walkToDestination,
    handleTap(clientX, clientY, camera, rect) {
      if (!isActive || activeModal || cameraMode === 'aerial' || yacht.isAboard || luxuryCar.isDriving) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(tapNdc, camera);
      const hits = raycaster.intersectObjects(allWalkTargets, true);
      if (hits.length === 0) return false;
      const pt = hits[0].point;

      // Universal Two-Step Interaction: selecting any object/family/pool/vehicle opens confirmation first!
      for (const item of interactables) {
        if (Math.abs(pt.y - item.position.y) > 3.5) continue;
        if (Math.hypot(pt.x - item.position.x, pt.z - item.position.z) < Math.max(2.6, item.radius * 0.7)) {
          return openTwoStepForInteractable(item);
        }
      }
      universalInteraction.clear();
      if (isOnUpperFloor) return false;
      return walkToPoint(pt.x, pt.z);
    },
    walkToPoint,
    teleportPlayer(x, z, rotY) {
      standUp();
      clearAutoWalk();
      if (yacht.isAboard) yacht.disembark();
      if (luxuryCar.isDriving) luxuryCar.exit();
      const wy = sampleMansionWalkableY(x, z) ?? 4.8;
      playerPos.set(x, wy, z);
      if (rotY !== undefined) playerRotY = rotY;
    },
    interactWithId(id) {
      const item = interactables.find((it) => it.id === id);
      if (!item) return false;
      return executeInteractable(item);
    },
    talkToFamilyMember(memberId) {
      family.startInteraction(memberId, companionStateProvider());
      return true;
    },
    selectFamilyTopic(topicIndex) {
      const res = family.selectTopic(topicIndex, companionStateProvider());
      if (res.unlockedSahishna) {
        sahishnaUnlockHook?.();
      }
      if (res.feedback) {
        showFeedback(res.feedback, 4.2);
      }
    },
    closeFamilyDialogue() {
      family.closeDialogue();
    },
    setCompanionStateProvider(fn) {
      companionStateProvider = fn;
    },
    setSahishnaUnlockHook(fn) {
      sahishnaUnlockHook = fn;
    },
    setFootstepHook(fn) {
      footstepHook = fn;
    },
    setWardrobeHook(fn) {
      wardrobeHook = fn;
    },
    dispose() {
      this.onExit();
      family.dispose();
      mats.dispose();
    },
  };
}
