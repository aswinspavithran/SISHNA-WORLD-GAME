import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildCarnivalAttractions } from './carnivalAttractions';
import { createCarnivalMaterialPalette } from './carnivalMaterials';
import { buildCarnivalStreetsAndViewpoint } from './carnivalStreets';
import {
  buildCarnivalTerrain,
  getCarnivalZoneInfo,
  sampleCarnivalWalkableY,
} from './carnivalTerrain';
import {
  CARNIVAL_ZONE_BY_ID,
  CARNIVAL_ZONES,
  type CarnivalAerialMarker,
  type CarnivalBoxCollider,
  type CarnivalCircleCollider,
  type CarnivalHUDState,
  type CarnivalInteractable,
  type CarnivalMiniGameId,
  type CarnivalModalKind,
  type CarnivalRideId,
  type CarnivalSpawnLocation,
  type CarnivalTextures,
} from './carnivalTypes';

export interface DreamCarnivalPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: CarnivalSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): CarnivalHUDState;
  triggerInteract(): boolean;
  setActiveModal(modal: CarnivalModalKind): void;
  collectTicketPass(): void;
  orderTreat(treatName: string): void;
  pickSouvenir(souvenirName: string): void;
  playCarnivalGame(game: CarnivalMiniGameId): string;
  redeemPrize(prizeName: string, cost: number): boolean;
  exitRideOrView(): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: CarnivalSpawnLocation): void;
  walkToDestination(destId: CarnivalSpawnLocation): boolean;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  walkToPoint(x: number, z: number): boolean;
  walkToInteractable(id: string): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  interactWithId(id: string): boolean;
  setFootstepHook(fn: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void): void;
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
        gl_FragColor = vec4(0.03, 0.02, 0.08, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildDreamCarnivalPlayableScene(
  textures: CarnivalTextures
): DreamCarnivalPlayableHandle {
  const group = new THREE.Group();
  group.name = 'DreamCarnivalPlayableGroup';

  const mats = createCarnivalMaterialPalette(textures);
  const interactables: CarnivalInteractable[] = [];
  const boxColliders: CarnivalBoxCollider[] = [];
  const circleColliders: CarnivalCircleCollider[] = [];

  // 1. Build continuous terrain, winding rivers, 7 arched bridges, Entrance Ship, waterfalls, palms, sky & night ocean
  const terrain = buildCarnivalTerrain(mats, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Build Zones 1–6 (Entrance, Ferris Wheel, Roller Coaster, Carousel, Fantasy Rides, Festival Stage)
  const attractions = buildCarnivalAttractions(mats, interactables, boxColliders, circleColliders);
  group.add(attractions.group);

  // 3. Build Zones 7–10 (Food Street, Shopping Lane, Fun Games Arena, Fireworks Viewpoint & 3D Fireworks)
  const streets = buildCarnivalStreetsAndViewpoint(mats, interactables, boxColliders, circleColliders);
  group.add(streets.group);

  // Collect raycast interact targets
  const interactTargets: THREE.Object3D[] = [];
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.userData.carnivalInteractId) {
      interactTargets.push(obj);
    }
  });

  // Grounded contact shadow & tap destination ring
  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // 4. Unified 2D A* NavGrid across the entire continuous Dream Carnival park
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -106,
    maxX: 112,
    minZ: -74,
    maxZ: 86,
    cellSize: 1.0,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleCarnivalWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(0, 0, 68);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();
  let activeRide: null | CarnivalRideId = null;
  let rideExitPos = new THREE.Vector3();
  let isDancing = false;
  let fireworksView: { origin: THREE.Vector3; lookAt: THREE.Vector3; yawOffset: number; pitchOffset: number } | null = null;

  let activeModal: CarnivalModalKind = null;
  let ticketsCollected = false;
  let carnivalTokens = 30;
  let lastTreatLabel = '';
  let lastSouvenirLabel = '';
  let lastGameResult = '';

  let nearestInteractable: CarnivalInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: CarnivalInteractable | null = null;
  let activeGoalX = 0;
  let activeGoalZ = 0;
  let autoWalkLabel = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;
  let stuckTimer = 0;
  let stuckAnchorX = 0;
  let stuckAnchorZ = 0;
  let stuckRecalcCount = 0;

  // Movement input
  const keys = new Set<string>();
  let touchMoveX = 0;
  let touchMoveZ = 0;
  let touchRun = false;

  // Camera state (Follow + Complete Park Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 6.2;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_PARK_TARGET = new THREE.Vector3(0, 2, 10);
  const FULL_PARK_DIST = 208;
  const FULL_PARK_PITCH = 0.92;
  const FULL_PARK_YAW = 0.04;
  const aerialTarget = FULL_PARK_TARGET.clone();
  let aerialDist = FULL_PARK_DIST;
  let aerialPitch = FULL_PARK_PITCH;
  let aerialYaw = FULL_PARK_YAW;
  let selectedAerialDest: CarnivalSpawnLocation | null = null;

  const aerialMarkers: CarnivalAerialMarker[] = CARNIVAL_ZONES.map((z) => ({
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

  const tapRaycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  const tmpProj = new THREE.Vector3();
  const tmpRidePos = new THREE.Vector3();

  const showNavFeedback = (msg: string, duration = 2.6) => {
    navFeedback = msg;
    navFeedbackTimer = duration;
  };

  const clearAutoWalk = () => {
    activePath = [];
    pendingInteractable = null;
    autoWalkLabel = '';
    stuckTimer = 0;
    stuckRecalcCount = 0;
    destMarker.hide();
  };

  const isPositionBlocked = (x: number, z: number, radius = PLAYER_RADIUS): boolean => {
    if (sampleCarnivalWalkableY(x, z) === null) return true;
    for (let i = 0; i < boxColliders.length; i++) {
      const b = boxColliders[i];
      if (b.enabled === false) continue;
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return true;
      }
    }
    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + radius;
      if (dx * dx + dz * dz < minD * minD) return true;
    }
    return false;
  };

  const tryMoveWithSlide = (
    curX: number,
    curZ: number,
    dirX: number,
    dirZ: number,
    step: number,
    radius: number
  ): { x: number; z: number; moved: boolean } => {
    const nx = curX + dirX * step;
    const nz = curZ + dirZ * step;
    if (!isPositionBlocked(nx, nz, radius)) return { x: nx, z: nz, moved: true };
    if (!isPositionBlocked(nx, curZ, radius)) return { x: nx, z: curZ, moved: true };
    if (!isPositionBlocked(curX, nz, radius)) return { x: curX, z: nz, moved: true };
    return { x: curX, z: curZ, moved: false };
  };

  const exitSpecialStates = () => {
    if (isSeated) {
      isSeated = false;
      seatedLabel = '';
      playerPos.copy(seatExitPos);
      const wy = sampleCarnivalWalkableY(playerPos.x, playerPos.z);
      if (wy !== null) playerPos.y = wy;
    }
    if (activeRide) {
      activeRide = null;
      playerPos.copy(rideExitPos);
      const wy = sampleCarnivalWalkableY(playerPos.x, playerPos.z);
      if (wy !== null) playerPos.y = wy;
      camDist = 6.2;
      camPitch = 0.24;
    }
    if (isDancing) {
      isDancing = false;
    }
    if (fireworksView) {
      fireworksView = null;
    }
    if (activeAvatar) {
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.setMode('idle');
    }
  };

  const executeInteraction = (target: CarnivalInteractable): boolean => {
    clearAutoWalk();
    if (target.kind === 'sit' && target.seatPosition) {
      exitSpecialStates();
      isSeated = true;
      seatedLabel = target.label;
      playerPos.copy(target.seatPosition);
      playerRotY = target.seatRotationY ?? playerRotY;
      seatExitPos.copy(target.exitPosition ?? target.position);
      showNavFeedback(`Seated on ${target.label} · Press E or Move to Stand`);
      return true;
    }
    if (target.kind === 'ride_ferris_wheel') {
      exitSpecialStates();
      activeRide = 'ferris_wheel';
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = 9.5;
      camPitch = 0.14;
      showNavFeedback('Riding the Dream Sky Ferris Wheel! Drag to enjoy the skyline · E to Exit');
      return true;
    }
    if (target.kind === 'ride_carousel') {
      exitSpecialStates();
      activeRide = 'carousel';
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = 7.8;
      camPitch = 0.22;
      showNavFeedback('Riding the Royal Dream Carousel! · E to Exit Ride');
      return true;
    }
    if (target.kind === 'ride_coaster') {
      exitSpecialStates();
      activeRide = 'coaster';
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = 9.2;
      camPitch = 0.22;
      showNavFeedback('Riding the Sky Thrill Roller Coaster! · E to Exit Ride');
      return true;
    }
    if (target.kind === 'ride_teacups') {
      exitSpecialStates();
      activeRide = 'teacups';
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = 6.8;
      camPitch = 0.24;
      showNavFeedback('Spinning in the Fantasy Tea Cups! · E to Exit Ride');
      return true;
    }
    if (target.kind === 'ride_flying_chairs') {
      exitSpecialStates();
      activeRide = 'flying_chairs';
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = 9.0;
      camPitch = 0.18;
      showNavFeedback('Soaring on the Flying Chairs Ride! · E to Exit Ride');
      return true;
    }
    if (target.kind === 'stage_dance') {
      exitSpecialStates();
      isDancing = true;
      playerPos.set(target.position.x, 0, target.position.z);
      playerRotY = -Math.PI / 2;
      showNavFeedback('Dancing at the Festival Stage! · Move or Press E to Stop');
      return true;
    }
    if (target.kind === 'fireworks_view' && target.viewOrigin && target.viewLookAt) {
      exitSpecialStates();
      fireworksView = {
        origin: target.viewOrigin.clone(),
        lookAt: target.viewLookAt.clone(),
        yawOffset: 0,
        pitchOffset: 0,
      };
      showNavFeedback('Watching Dream Carnival Fireworks Panorama · Drag to Pan · E/Esc to Exit');
      return true;
    }
    // Interactive Counter / Booth Modals
    if (
      target.kind === 'ticket_booth' ||
      target.kind === 'food_counter' ||
      target.kind === 'shopping_counter' ||
      target.kind === 'game_ring_toss' ||
      target.kind === 'game_balloon_dart' ||
      target.kind === 'game_basketball' ||
      target.kind === 'game_can_knockdown' ||
      target.kind === 'game_milk_bottle' ||
      target.kind === 'game_fishing_game' ||
      target.kind === 'game_lucky_wheel' ||
      target.kind === 'game_strength_tester' ||
      target.kind === 'game_prize_booth' ||
      target.kind === 'coaster_station' ||
      target.kind === 'fantasy_kiosk'
    ) {
      activeModal = target.kind;
      return true;
    }
    return false;
  };

  const startWalkTo = (gx: number, gz: number, interact: CarnivalInteractable | null): boolean => {
    if (isSeated || activeRide || isDancing || fireworksView) {
      exitSpecialStates();
    }
    if (interact && Math.hypot(playerPos.x - interact.position.x, playerPos.z - interact.position.z) <= interact.radius * 0.95) {
      return executeInteraction(interact);
    }

    const path = navGrid.findPath(playerPos.x, playerPos.z, gx, gz, interact ? 3.2 : 2.5);
    if (!path || path.length === 0) {
      const wy = sampleCarnivalWalkableY(gx, gz) ?? 0;
      destMarker.show(gx, wy, gz, 'blocked');
      showNavFeedback("Can't walk there");
      return false;
    }

    activePath = path;
    pendingInteractable = interact;
    activeGoalX = gx;
    activeGoalZ = gz;
    autoWalkLabel = interact ? interact.label : '';
    stuckTimer = 0;
    stuckRecalcCount = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;

    const endPt = path[path.length - 1];
    const wy = sampleCarnivalWalkableY(endPt.x, endPt.z) ?? 0;
    destMarker.show(endPt.x, wy, endPt.z, interact ? 'interact' : 'move');
    return true;
  };

  // Keyboard listener (active only while Dream Carnival 3D is open)
  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    keys.add(e.code);
    if (e.code === 'KeyV' && !activeModal) {
      e.preventDefault();
      handle.toggleCameraMode();
    } else if (e.code === 'KeyE') {
      if (activeModal) {
        activeModal = null;
      } else {
        handle.triggerInteract();
      }
    } else if (e.code === 'Escape') {
      if (activeModal) {
        activeModal = null;
      } else if (fireworksView || activeRide || isSeated || isDancing) {
        exitSpecialStates();
      } else if (cameraMode === 'aerial') {
        handle.setCameraMode('follow');
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const handle: DreamCarnivalPlayableHandle = {
    group,

    onEnter(avatar, camera, spawnLocation = 'grand_carnival_entrance') {
      isActive = true;
      activeAvatar = avatar;
      keys.clear();
      touchMoveX = 0;
      touchMoveZ = 0;
      touchRun = false;
      clearAutoWalk();
      isSeated = false;
      activeRide = null;
      isDancing = false;
      fireworksView = null;
      activeModal = null;
      cameraMode = 'follow';
      selectedAerialDest = null;

      const zDef = CARNIVAL_ZONE_BY_ID.get(spawnLocation) ?? CARNIVAL_ZONES[0];
      const spawnY = sampleCarnivalWalkableY(zDef.spawnX, zDef.spawnZ) ?? 0;
      playerPos.set(zDef.spawnX, spawnY, zDef.spawnZ);
      playerRotY = zDef.spawnRotY;
      camYaw = zDef.camYaw;
      camPitch = 0.24;
      camDist = 6.2;

      avatar.root.visible = true;
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMoveSpeed(0);
      avatar.setMode('idle');

      contactShadow.visible = true;
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);

      camCurrentPos.set(
        playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        playerPos.y + 1.65 + Math.sin(camPitch) * camDist,
        playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      camCurrentLook.set(playerPos.x, playerPos.y + 1.45, playerPos.z);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    },

    onExit() {
      isActive = false;
      keys.clear();
      touchMoveX = 0;
      touchMoveZ = 0;
      clearAutoWalk();
      isSeated = false;
      activeRide = null;
      isDancing = false;
      fireworksView = null;
      activeModal = null;
    },

    setCameraMode(mode) {
      if (fireworksView) fireworksView = null;
      cameraMode = mode;
      selectedAerialDest = null;
      if (mode === 'aerial') {
        aerialTarget.copy(FULL_PARK_TARGET);
        aerialDist = FULL_PARK_DIST;
        aerialPitch = FULL_PARK_PITCH;
        aerialYaw = FULL_PARK_YAW;
        showNavFeedback('Dream Carnival Aerial View · All 10 Destinations · Click any pin to Focus or Walk');
      } else {
        showNavFeedback('Third-Person Follow View');
      }
    },

    toggleCameraMode() {
      const next = cameraMode === 'follow' ? 'aerial' : 'follow';
      this.setCameraMode(next);
      return next;
    },

    resetAerialView() {
      if (cameraMode !== 'aerial') cameraMode = 'aerial';
      selectedAerialDest = null;
      aerialTarget.copy(FULL_PARK_TARGET);
      aerialDist = FULL_PARK_DIST;
      aerialPitch = FULL_PARK_PITCH;
      aerialYaw = FULL_PARK_YAW;
      showNavFeedback('Reset to Full Dream Carnival Overview');
    },

    focusAerialDestination(destId) {
      const zDef = CARNIVAL_ZONE_BY_ID.get(destId);
      if (!zDef) return;
      if (cameraMode !== 'aerial') cameraMode = 'aerial';
      selectedAerialDest = destId;
      aerialTarget.set(zDef.aerialX, Math.max(1.5, zDef.aerialY * 0.45), zDef.aerialZ);
      aerialDist = zDef.aerialFocusDist;
      aerialPitch = 0.72;
      showNavFeedback(`Aerial Focus: ${zDef.index}. ${zDef.label}`);
    },

    walkToDestination(destId) {
      const zDef = CARNIVAL_ZONE_BY_ID.get(destId);
      if (!zDef) return false;
      cameraMode = 'follow';
      selectedAerialDest = null;
      const ok = startWalkTo(zDef.walkX, zDef.walkZ, null);
      if (ok) {
        autoWalkLabel = zDef.label;
        showNavFeedback(`Walking to ${zDef.label}…`);
      }
      return ok;
    },

    handleTap(clientX, clientY, camera, rect) {
      if (!isActive || activeModal || cameraMode === 'aerial' || fireworksView) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);

      const interactHits = tapRaycaster.intersectObjects(interactTargets, false);
      if (interactHits.length > 0) {
        const hitId = interactHits[0].object.userData.carnivalInteractId as string | undefined;
        const target = interactables.find((it) => it.id === hitId);
        if (target) {
          return startWalkTo(target.position.x, target.position.z, target);
        }
      }

      const walkHits = tapRaycaster.intersectObjects(terrain.walkTargets, false);
      if (walkHits.length > 0) {
        const pt = walkHits[0].point;
        return startWalkTo(pt.x, pt.z, null);
      }

      const oceanHits = tapRaycaster.intersectObject(terrain.oceanMesh, false);
      if (oceanHits.length > 0) {
        const pt = oceanHits[0].point;
        destMarker.show(pt.x, -2.0, pt.z, 'blocked');
        showNavFeedback("Can't walk into the night bay");
      }
      return false;
    },

    walkToPoint(x, z) {
      return startWalkTo(x, z, null);
    },

    walkToInteractable(id) {
      const target = interactables.find((it) => it.id === id);
      if (!target) return false;
      return startWalkTo(target.position.x, target.position.z, target);
    },

    teleportPlayer(x, z, rotY) {
      exitSpecialStates();
      clearAutoWalk();
      const wy = sampleCarnivalWalkableY(x, z) ?? 0;
      playerPos.set(x, wy, z);
      if (rotY !== undefined) playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
      }
    },

    interactWithId(id) {
      const target = interactables.find((it) => it.id === id);
      if (!target) return false;
      return executeInteraction(target);
    },

    triggerInteract() {
      if (fireworksView || activeRide || isSeated || isDancing) {
        exitSpecialStates();
        return true;
      }
      if (nearestInteractable) {
        return executeInteraction(nearestInteractable);
      }
      return false;
    },

    setActiveModal(modal) {
      activeModal = modal;
    },

    collectTicketPass() {
      ticketsCollected = true;
      carnivalTokens += 25;
      showNavFeedback('All-Access Dream Carnival Pass collected (+25 Carnival Tokens)!');
    },

    orderTreat(treatName) {
      lastTreatLabel = treatName;
      showNavFeedback(`Enjoying ${treatName} along Food Street!`);
    },

    pickSouvenir(souvenirName) {
      lastSouvenirLabel = souvenirName;
      showNavFeedback(`Picked up ${souvenirName} from Carnival Shopping Lane!`);
    },

    playCarnivalGame(game) {
      const win = Math.random() > 0.24;
      const winResults: Record<CarnivalMiniGameId, { reward: number; msg: string; miss: string }> = {
        ring_toss: {
          reward: 20,
          msg: '🎯 Ring landed on the Golden Bottle! Won +20 Tokens!',
          miss: 'Almost! Rim bounce — earned +5 Participation Tokens!',
        },
        balloon_dart: {
          reward: 25,
          msg: '🎈 Bullseye Balloon Pop! Won +25 Tokens!',
          miss: 'Grazed the balloon — earned +5 Participation Tokens!',
        },
        basketball: {
          reward: 25,
          msg: '🏀 Clean Swish! 3-Pointer through the neon hoop! Won +25 Tokens!',
          miss: 'Off the rim — earned +5 Participation Tokens!',
        },
        can_knockdown: {
          reward: 20,
          msg: '🥫 Strike! Knocked down the entire can pyramid! Won +20 Tokens!',
          miss: 'Left one can standing — earned +5 Participation Tokens!',
        },
        milk_bottle: {
          reward: 22,
          msg: '🍼 Clean Sweep! Every milk bottle toppled! Won +22 Tokens!',
          miss: 'One bottle wobbled — earned +5 Participation Tokens!',
        },
        fishing_game: {
          reward: 18,
          msg: '🎣 Hooked the Golden Star Duck! Won +18 Tokens!',
          miss: 'Caught a tiny silver duck — earned +5 Participation Tokens!',
        },
        lucky_wheel: {
          reward: 30,
          msg: '✨ JACKPOT! Lucky Wheel landed on the Golden Star! Won +30 Tokens!',
          miss: 'Landed on Bonus Spin — earned +8 Tokens!',
        },
        strength_tester: {
          reward: 28,
          msg: '🔨 DING!! Rang the High-Striker Bell at the top! Won +28 Tokens!',
          miss: 'So close to the bell — earned +6 Participation Tokens!',
        },
      };
      const spec = winResults[game];
      if (win) {
        carnivalTokens += spec.reward;
        lastGameResult = spec.msg;
      } else {
        carnivalTokens += game === 'lucky_wheel' ? 8 : 5;
        lastGameResult = spec.miss;
      }
      showNavFeedback(lastGameResult);
      return lastGameResult;
    },

    redeemPrize(prizeName, cost) {
      if (carnivalTokens < cost) {
        lastGameResult = `Need ${cost} Tokens for ${prizeName} (you have ${carnivalTokens}). Play Ring Toss or Balloon Dart!`;
        showNavFeedback(lastGameResult);
        return false;
      }
      carnivalTokens -= cost;
      lastSouvenirLabel = prizeName;
      lastGameResult = `🏆 Redeemed ${prizeName}! Remaining Tokens: ${carnivalTokens}`;
      showNavFeedback(lastGameResult);
      return true;
    },

    exitRideOrView() {
      exitSpecialStates();
    },

    setMoveInput(x, z, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },

    adjustCameraOrbit(dx, dy) {
      if (fireworksView) {
        fireworksView.yawOffset = THREE.MathUtils.clamp(fireworksView.yawOffset - dx * 0.004, -1.1, 1.1);
        fireworksView.pitchOffset = THREE.MathUtils.clamp(fireworksView.pitchOffset - dy * 0.003, -0.35, 0.55);
        return;
      }
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.006;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.005, 0.28, 1.38);
        return;
      }
      camYaw -= dx * 0.006;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, -0.05, 0.92);
    },

    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.06, 26, 220);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.005, 2.8, 18.0);
      }
    },

    setFootstepHook(fn) {
      footstepHook = fn;
    },

    update(dt, elapsed, avatar, camera) {
      activeAvatar = avatar;

      // 1. Animate Sky, Night Ocean, Ship/Waterfalls/Balloon, Ferris Wheel, Carousel, Roller Coaster, Fantasy Rides, Stage & 3D Fireworks
      mats.skyMat.uniforms.uTime.value = elapsed;
      mats.oceanMat.uniforms.uTime.value = elapsed;
      terrain.update(dt, elapsed);
      attractions.update(dt, elapsed);
      streets.update(dt, elapsed);
      destMarker.update(dt, elapsed);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // 2. Movement inputs
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;

      const isRunning = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');
      const inputLen = Math.hypot(inX, inZ);

      // Aerial View pan with WASD/Arrows
      if (cameraMode === 'aerial' && !activeModal && inputLen > 0.05) {
        const panSpeed = Math.max(28, aerialDist * 0.45);
        const nx = inX / Math.max(1, inputLen);
        const nz = inZ / Math.max(1, inputLen);
        const sinY = Math.sin(aerialYaw);
        const cosY = Math.cos(aerialYaw);
        aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x + (nx * cosY + nz * sinY) * panSpeed * dt, -95, 95);
        aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z + (-nx * sinY + nz * cosY) * panSpeed * dt, -65, 75);
        inX = 0;
        inZ = 0;
      }

      const effInputLen = Math.hypot(inX, inZ);
      if (effInputLen > 0.12 && activePath.length > 0) {
        clearAutoWalk();
      }
      if (effInputLen > 0.15 && !activeModal && (isSeated || isDancing || fireworksView)) {
        exitSpecialStates();
      }

      // 3. Avatar state machine (5 Rides / Seated / Dancing / A* Auto-Walk / Direct WASD / Idle)
      if (activeRide === 'ferris_wheel') {
        playerRotY = attractions.getFerrisRiderTransform(tmpRidePos);
        playerPos.copy(tmpRidePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (activeRide === 'carousel') {
        playerRotY = attractions.getCarouselRiderTransform(tmpRidePos);
        playerPos.copy(tmpRidePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'ride_horse') avatar.setMode('ride_horse');
        contactShadow.visible = false;
      } else if (activeRide === 'coaster') {
        playerRotY = attractions.getCoasterRiderTransform(tmpRidePos);
        playerPos.copy(tmpRidePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (activeRide === 'teacups') {
        playerRotY = attractions.getTeacupsRiderTransform(tmpRidePos);
        playerPos.copy(tmpRidePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (activeRide === 'flying_chairs') {
        playerRotY = attractions.getFlyingChairsRiderTransform(tmpRidePos);
        playerPos.copy(tmpRidePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (isSeated) {
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (isDancing) {
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'dance') avatar.setMode('dance');
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      } else if (activePath.length > 0 && !activeModal) {
        const wp = activePath[0];
        const dx = wp.x - playerPos.x;
        const dz = wp.z - playerPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.35) {
          activePath.shift();
          stuckTimer = 0;
          stuckAnchorX = playerPos.x;
          stuckAnchorZ = playerPos.z;
          if (activePath.length === 0) {
            const target = pendingInteractable;
            clearAutoWalk();
            smoothMoveSpeed = 0;
            avatar.setMoveSpeed(0);
            if (target) {
              executeInteraction(target);
            } else if (avatar.getMode() !== 'idle') {
              avatar.setMode('idle');
            }
          }
        } else {
          const prevX = playerPos.x;
          const prevZ = playerPos.z;
          const walkSpeed = 2.65;
          const step = Math.min(dist, walkSpeed * dt);
          const dirX = dx / dist;
          const dirZ = dz / dist;

          const slide = tryMoveWithSlide(playerPos.x, playerPos.z, dirX, dirZ, step, PLAYER_RADIUS);
          if (slide.moved) {
            playerPos.x = slide.x;
            playerPos.z = slide.z;
          }

          // Stuck monitor & A* auto-replan
          if (Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ) >= 0.14) {
            stuckAnchorX = playerPos.x;
            stuckAnchorZ = playerPos.z;
            stuckTimer = 0;
          } else {
            stuckTimer += dt;
            if (stuckTimer >= 0.65) {
              stuckTimer = 0;
              stuckRecalcCount++;
              if (stuckRecalcCount <= 2) {
                const newPath = navGrid.findPath(playerPos.x, playerPos.z, activeGoalX, activeGoalZ, 3.0);
                if (newPath && newPath.length > 0) {
                  activePath = newPath;
                } else {
                  clearAutoWalk();
                }
              } else {
                clearAutoWalk();
              }
            }
          }

          const floorY = sampleCarnivalWalkableY(playerPos.x, playerPos.z);
          if (floorY !== null) {
            playerPos.y = THREE.MathUtils.lerp(playerPos.y, floorY, Math.min(1, dt * 14));
          }

          const targetRot = Math.atan2(dirX, dirZ);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, dt * 11);

          const actualSpeed = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / Math.max(0.001, dt);
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, actualSpeed, Math.min(1, dt * 12));
          avatar.setMoveSpeed(smoothMoveSpeed);
          avatar.root.position.copy(playerPos);
          avatar.root.rotation.set(0, playerRotY, 0);
          if (smoothMoveSpeed > 0.12 && avatar.getMode() !== 'walk') avatar.setMode('walk');
        }
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      } else if (effInputLen > 0.05 && !activeModal) {
        const prevX = playerPos.x;
        const prevZ = playerPos.z;
        const nx = inX / Math.max(1, effInputLen);
        const nz = inZ / Math.max(1, effInputLen);
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const worldDirX = nx * cosY + nz * sinY;
        const worldDirZ = -nx * sinY + nz * cosY;

        const speed = isRunning ? 4.4 : 2.55;
        const slide = tryMoveWithSlide(playerPos.x, playerPos.z, worldDirX, worldDirZ, speed * dt, PLAYER_RADIUS);
        if (slide.moved) {
          playerPos.x = slide.x;
          playerPos.z = slide.z;
        }
        const floorY = sampleCarnivalWalkableY(playerPos.x, playerPos.z);
        if (floorY !== null) {
          playerPos.y = THREE.MathUtils.lerp(playerPos.y, floorY, Math.min(1, dt * 14));
        }
        const targetRot = Math.atan2(worldDirX, worldDirZ);
        let diff = targetRot - playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerRotY += diff * Math.min(1, dt * 10);

        const actualSpeed = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / Math.max(0.001, dt);
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, actualSpeed, Math.min(1, dt * 12));
        avatar.setMoveSpeed(smoothMoveSpeed);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        if (smoothMoveSpeed > 0.12 && avatar.getMode() !== 'walk') avatar.setMode('walk');
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      } else {
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, Math.min(1, dt * 14));
        avatar.setMoveSpeed(0);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        if (avatar.getMode() !== 'idle') avatar.setMode('idle');
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      }

      // Footsteps audio hook
      if (!isSeated && !activeRide && !isDancing && !fireworksView && smoothMoveSpeed > 0.45) {
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          footstepHook?.('stone');
          footstepTimer = smoothMoveSpeed > 3.2 ? 0.30 : 0.44;
        }
      }

      // 4. Nearest interactable scan
      nearestInteractable = null;
      if (!isSeated && !activeRide && !fireworksView) {
        let bestD = Infinity;
        for (const it of interactables) {
          const d = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
          if (d <= it.radius && Math.abs(playerPos.y - it.position.y) < 2.2 && d < bestD) {
            bestD = d;
            nearestInteractable = it;
          }
        }
      }

      // 5. Camera Update (Fireworks Panorama / Aerial View / Third-Person Follow)
      const camAlpha = Math.min(1, dt * 7.5);
      if (fireworksView) {
        camCurrentPos.lerp(fireworksView.origin, camAlpha);
        const dir = fireworksView.lookAt.clone().sub(fireworksView.origin).normalize();
        const yaw = Math.atan2(dir.x, dir.z) + fireworksView.yawOffset;
        const pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.8, 0.8)) + fireworksView.pitchOffset;
        const lookPt = fireworksView.origin.clone().add(
          new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(40)
        );
        camCurrentLook.lerp(lookPt, camAlpha);
      } else if (cameraMode === 'aerial') {
        const goalPos = new THREE.Vector3(
          aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist,
          aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
          aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist
        );
        camCurrentPos.lerp(goalPos, camAlpha);
        camCurrentLook.lerp(aerialTarget, camAlpha);
      } else {
        const goalLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.48, playerPos.z);
        const goalPos = new THREE.Vector3(
          playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
          Math.max(playerPos.y + 0.65, playerPos.y + 1.65 + Math.sin(camPitch) * camDist),
          playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
        );
        camCurrentPos.lerp(goalPos, camAlpha);
        camCurrentLook.lerp(goalLook, camAlpha);
      }
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      // 6. Project 10 Aerial Destination Markers & Sishna Pin when in Aerial View
      if (cameraMode === 'aerial') {
        camera.updateMatrixWorld();
        for (let i = 0; i < CARNIVAL_ZONES.length; i++) {
          const z = CARNIVAL_ZONES[i];
          tmpProj.set(z.aerialX, z.aerialY, z.aerialZ).project(camera);
          const vis = tmpProj.z > -1 && tmpProj.z < 1 && Math.abs(tmpProj.x) <= 0.96 && Math.abs(tmpProj.y) <= 0.94;
          aerialMarkers[i].screenX = (tmpProj.x + 1) * 0.5;
          aerialMarkers[i].screenY = (1 - tmpProj.y) * 0.5;
          aerialMarkers[i].visible = vis;
        }
        tmpProj.set(playerPos.x, playerPos.y + 2.2, playerPos.z).project(camera);
        aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
        aerialPlayerPin.visible = tmpProj.z > -1 && tmpProj.z < 1;
      }
    },

    getHUDState(): CarnivalHUDState {
      const zone = getCarnivalZoneInfo(playerPos.x, playerPos.z);
      return {
        locationTitle: zone.locationTitle,
        zoneName: zone.zoneName,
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
        activeRide,
        isDancing,
        isViewingFireworks: fireworksView !== null,
        activeModal,
        ticketsCollected,
        carnivalTokens,
        lastTreatLabel,
        lastSouvenirLabel,
        lastGameResult,
        playerPos: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
        isRunning: touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight'),
        isAutoWalking: activePath.length > 0,
        autoWalkLabel,
        navFeedback,
        cameraMode,
        aerialMarkers,
        aerialPlayerPin,
        selectedAerialDest,
      };
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      destMarker.dispose();
    },
  };

  return handle;
}
