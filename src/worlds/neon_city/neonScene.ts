import * as THREE from 'three';
import { universalInteraction } from '../../interactionSystem';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import {
  buildNeonCoreDistricts,
  type PlayableRaceCar,
} from './neonDistrictsCore';
import { buildNeonWaterfrontDistricts } from './neonDistrictsWaterfront';
import { createNeonCityMaterialPalette } from './neonMaterials';
import {
  buildNeonCityTerrain,
  getNeonCityZoneInfo,
  sampleNeonCityWalkableY,
} from './neonTerrain';
import {
  NEON_CITY_ZONE_BY_ID,
  NEON_CITY_ZONES,
  type NeonArcadeGameId,
  type NeonCityAerialMarker,
  type NeonCityBoxCollider,
  type NeonCityCircleCollider,
  type NeonCityHUDState,
  type NeonCityInteractable,
  type NeonCityPlayableTextures,
  type NeonCitySpawnLocation,
  type NeonModalKind,
} from './neonTypes';
import { buildNeonSkyTrainInfrastructure } from './neonSkyTrain';

export interface NeonCityPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: NeonCitySpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): NeonCityHUDState;
  triggerInteract(): boolean;
  setActiveModal(modal: NeonModalKind): void;
  buyShopItem(itemName: string): void;
  orderRefreshment(itemName: string): void;
  playArcadeGame(game: NeonArcadeGameId): string;
  redeemArcadePrize(prizeName: string, cost: number): boolean;
  activateMetroPass(): void;
  exitVehicleOrView(): void;
  /** True while Sishna is driving the race car or riding a pedal boat. */
  isDrivingVehicle(): boolean;
  resetActiveRaceCar(): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: NeonCitySpawnLocation): void;
  walkToDestination(destId: NeonCitySpawnLocation): boolean;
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
        gl_FragColor = vec4(0.02, 0.03, 0.08, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildNeonCityPlayableScene(
  textures: NeonCityPlayableTextures
): NeonCityPlayableHandle {
  const group = new THREE.Group();
  group.name = 'NeonCityPlayableGroup';

  const mats = createNeonCityMaterialPalette(textures);
  const interactables: NeonCityInteractable[] = [];
  const boxColliders: NeonCityBoxCollider[] = [];
  const circleColliders: NeonCityCircleCollider[] = [];

  // 1. Continuous Terrain, Road Network, Bridges, Harbour Basin & Sky Dome
  const terrain = buildNeonCityTerrain(mats, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Locations 01–05 (Downtown, Shopping District, Residential, Racing Circuit, Rooftop Lounge)
  const core = buildNeonCoreDistricts(mats, interactables, boxColliders, circleColliders);
  group.add(core.group);

  // 3. Locations 06–10 (Futuristic Park, Vehicle Garage, Night Street, Entertainment Plaza, Skybridge District)
  const waterfront = buildNeonWaterfrontDistricts(
    mats,
    interactables,
    boxColliders,
    circleColliders,
    core.raceCars.length
  );
  group.add(waterfront.group);

  // 3b. Elevated Maglev Sky Train Network (5 Stations + Ambient Commuter Train + 4 Flying Taxi Pads)
  const skyTrainInfra = buildNeonSkyTrainInfrastructure();
  group.add(skyTrainInfra.group);

  // 3c. Streamed Outer Futuristic Districts & Elevated Ring Highway
  const openWorldExp = buildOpenWorldExpansion('neon_city');
  group.add(openWorldExp.group);

  const allCars: PlayableRaceCar[] = [...core.raceCars, ...waterfront.garageCars];

  const allWalkTargets: THREE.Object3D[] = [
    ...terrain.walkTargets,
    ...core.walkTargets,
    ...waterfront.walkTargets,
  ];

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // 4. Unified 2D A* NavGrid across the entire organic Neon City archipelago
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -112,
    maxX: 116,
    minZ: -80,
    maxZ: 82,
    cellSize: 1.35,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleNeonCityWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(0, 0, 14);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();
  let isDancing = false;

  // Drivable Sports Car State (Racing Circuit + Vehicle Garage + City Boulevards)
  let activeCar: PlayableRaceCar | null = null;
  let lapTimeSec = 0;
  let bestLapSec: number | null = null;
  let lapCount = 0;
  let lapCheckpointHalf = false;

  // Luxury Yacht State
  let isRidingBoat = false;
  let boatExitPos = new THREE.Vector3(-68, 0, 72.5);

  // Telescope Panorama View
  let telescopeView: { origin: THREE.Vector3; lookAt: THREE.Vector3; yawOffset: number; pitchOffset: number } | null = null;

  let activeModal: NeonModalKind = null;
  let neonCredits = 40;
  let evChargeReady = false;
  let lastPurchaseLabel = '';
  let lastRefreshmentLabel = '';
  let lastArcadeResult = '';

  let nearestInteractable: NeonCityInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: NeonCityInteractable | null = null;
  let activeGoalX = 0;
  let activeGoalZ = 0;
  let autoWalkLabel = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;
  let stuckTimer = 0;
  let stuckAnchorX = 0;
  let stuckAnchorZ = 0;
  let stuckRecalcCount = 0;

  const keys = new Set<string>();
  let touchMoveX = 0;
  let touchMoveZ = 0;
  let touchRun = false;

  // Camera state (Follow + Complete Archipelago Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 6.6;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_CITY_TARGET = new THREE.Vector3(4, 4, 4);
  const FULL_CITY_DIST = 236;
  const FULL_CITY_PITCH = 0.88;
  const FULL_CITY_YAW = 0.05;
  const aerialTarget = FULL_CITY_TARGET.clone();
  let aerialDist = FULL_CITY_DIST;
  let aerialPitch = FULL_CITY_PITCH;
  let aerialYaw = FULL_CITY_YAW;
  let selectedAerialDest: NeonCitySpawnLocation | null = null;

  const aerialMarkers: NeonCityAerialMarker[] = NEON_CITY_ZONES.map((z) => ({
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

  const showNavFeedback = (msg: string, duration = 2.8) => {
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
    const wy = sampleNeonCityWalkableY(x, z);
    if (wy === null) return true;
    // Only test surface-level box/circle colliders when on ground plane
    if (wy > -1.0 && wy < 2.0) {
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
      const wy = sampleNeonCityWalkableY(playerPos.x, playerPos.z);
      if (wy !== null) playerPos.y = wy;
    }
    if (activeCar) {
      const car = activeCar;
      car.speed = 0;
      activeCar = null;
      // Safely find a nearby walkable ground exit spot around the car
      const offsets: Array<[number, number]> = [
        [-Math.cos(car.yaw) * 2.5, Math.sin(car.yaw) * 2.5],
        [Math.cos(car.yaw) * 2.5, -Math.sin(car.yaw) * 2.5],
        [-Math.sin(car.yaw) * 3.2, -Math.cos(car.yaw) * 3.2],
        [Math.sin(car.yaw) * 3.2, Math.cos(car.yaw) * 3.2],
        [0, 0],
      ];
      let placed = false;
      for (const [ox, oz] of offsets) {
        const ex = car.x + ox;
        const ez = car.z + oz;
        const wy = sampleNeonCityWalkableY(ex, ez);
        if (wy !== null && !isPositionBlocked(ex, ez, PLAYER_RADIUS)) {
          playerPos.set(ex, wy, ez);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const wy = sampleNeonCityWalkableY(car.x, car.z) ?? 0;
        playerPos.set(car.x, wy, car.z);
      }
      camDist = 6.6;
      camPitch = 0.24;
    }
    if (isRidingBoat) {
      isRidingBoat = false;
      const boat = waterfront.waterTaxi;
      boat.speed = 0;
      // Find nearest walkable shoreline/dock from the boat's CURRENT position (never teleport back to starting dock!)
      let foundShore = false;
      for (let r = 3; r <= 36 && !foundShore; r += 2.5) {
        for (let step = 0; step < 16; step++) {
          const ang = (step / 16) * Math.PI * 2;
          const sx = boat.x + Math.cos(ang) * r;
          const sz = boat.z + Math.sin(ang) * r;
          const wy = sampleNeonCityWalkableY(sx, sz);
          if (wy !== null && wy < 2.2 && !isPositionBlocked(sx, sz, PLAYER_RADIUS)) {
            playerPos.set(sx, wy, sz);
            foundShore = true;
            break;
          }
        }
      }
      if (!foundShore) {
        playerPos.copy(boatExitPos);
      }
      camDist = 6.6;
      camPitch = 0.24;
    }
    if (isDancing) isDancing = false;
    if (telescopeView) telescopeView = null;

    if (activeAvatar) {
      activeAvatar.root.visible = true;
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.setMode('idle');
    }
  };

  const executeInteraction = (target: NeonCityInteractable): boolean => {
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
    if (target.kind === 'sky_lift' && target.targetPosition) {
      exitSpecialStates();
      playerPos.copy(target.targetPosition);
      if (activeAvatar) activeAvatar.root.position.copy(playerPos);
      showNavFeedback(`Arrived via ${target.label}!`);
      return true;
    }
    if (target.kind === 'drive_race_car') {
      const idx = target.vehicleIndex ?? 0;
      const car = allCars[idx] ?? allCars[0];
      if (!car) return false;
      exitSpecialStates();
      activeCar = car;
      lapTimeSec = 0;
      lapCheckpointHalf = false;
      camDist = 9.2;
      camPitch = 0.25;
      showNavFeedback(`Driving ${car.label}! W/S: Gas/Brake · A/D: Steer · R: Reset · E: Exit`);
      return true;
    }
    if (target.kind === 'board_water_taxi') {
      exitSpecialStates();
      isRidingBoat = true;
      boatExitPos.copy(target.exitPosition ?? new THREE.Vector3(-68, 0, 72.5));
      camDist = 13.5;
      camPitch = 0.28;
      showNavFeedback('Cruising in Neon City Luxury Yacht! W/S: Throttle · A/D: Steer · E: Exit');
      return true;
    }
    if (target.kind === 'stage_dance') {
      exitSpecialStates();
      isDancing = true;
      playerPos.set(-11, 0.88, 42.5);
      playerRotY = 0;
      showNavFeedback('Dancing on Entertainment Plaza Stage! Move or Press E to Stop');
      return true;
    }
    if (target.kind === 'telescope_view' && target.viewOrigin && target.viewLookAt) {
      exitSpecialStates();
      telescopeView = {
        origin: target.viewOrigin.clone(),
        lookAt: target.viewLookAt.clone(),
        yawOffset: 0,
        pitchOffset: 0,
      };
      showNavFeedback('Skybridge District Telescope · Drag to Scan Archipelago · E/Esc to Exit');
      return true;
    }
    // Modals
    if (
      target.kind === 'info_kiosk' ||
      target.kind === 'shopping_mall' ||
      target.kind === 'rooftop_cafe' ||
      target.kind === 'night_street_cafe' ||
      target.kind === 'vehicle_garage_hub' ||
      target.kind === 'ev_charging' ||
      target.kind === 'arcade_cyber_racer' ||
      target.kind === 'arcade_neon_rhythm' ||
      target.kind === 'arcade_vr_arena' ||
      target.kind === 'arcade_prize'
    ) {
      activeModal = target.kind;
      return true;
    }
    return false;
  };

  const startWalkTo = (gx: number, gz: number, interact: NeonCityInteractable | null): boolean => {
    if (isSeated || activeCar || isRidingBoat || isDancing || telescopeView) {
      exitSpecialStates();
    }
    if (
      interact &&
      Math.hypot(playerPos.x - interact.position.x, playerPos.z - interact.position.z) <= interact.radius * 0.95 &&
      Math.abs(playerPos.y - interact.position.y) < 2.4
    ) {
      return executeInteraction(interact);
    }

    const path = navGrid.findPath(playerPos.x, playerPos.z, gx, gz, interact ? 3.8 : 2.8);
    if (!path || path.length === 0) {
      const wy = sampleNeonCityWalkableY(gx, gz) ?? 0;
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
    const wy = sampleNeonCityWalkableY(endPt.x, endPt.z) ?? 0;
    destMarker.show(endPt.x, wy, endPt.z, interact ? 'interact' : 'move');
    return true;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    keys.add(e.code);
    if (e.code === 'KeyV' && !activeModal) {
      e.preventDefault();
      handle.toggleCameraMode();
    } else if (e.code === 'KeyR' && activeCar && !activeModal) {
      e.preventDefault();
      handle.resetActiveRaceCar();
    } else if (e.code === 'KeyE') {
      if (activeModal) {
        activeModal = null;
      } else {
        handle.triggerInteract();
      }
    } else if (e.code === 'Escape') {
      if (activeModal) {
        activeModal = null;
      } else if (telescopeView || activeCar || isRidingBoat || isSeated || isDancing) {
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

  const handle: NeonCityPlayableHandle = {
    group,

    onEnter(avatar, camera, spawnLocation = 'neon_downtown') {
      isActive = true;
      activeAvatar = avatar;
      keys.clear();
      touchMoveX = 0;
      touchMoveZ = 0;
      touchRun = false;
      clearAutoWalk();
      exitSpecialStates();
      activeModal = null;
      cameraMode = 'follow';
      selectedAerialDest = null;

      const zDef = NEON_CITY_ZONE_BY_ID.get(spawnLocation) ?? NEON_CITY_ZONES[0];
      const spawnY = zDef.spawnY ?? (sampleNeonCityWalkableY(zDef.spawnX, zDef.spawnZ) ?? 0);
      playerPos.set(zDef.spawnX, spawnY, zDef.spawnZ);
      playerRotY = zDef.spawnRotY;
      camYaw = zDef.camYaw;
      camPitch = 0.24;
      camDist = 6.6;

      avatar.root.visible = true;
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMoveSpeed(0);
      avatar.setMode('idle');

      contactShadow.visible = true;
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);

      camCurrentPos.set(
        playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        playerPos.y + 1.7 + Math.sin(camPitch) * camDist,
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
      exitSpecialStates();
      activeModal = null;
    },

    setCameraMode(mode) {
      if (telescopeView) telescopeView = null;
      cameraMode = mode;
      selectedAerialDest = null;
      if (mode === 'aerial') {
        aerialTarget.copy(FULL_CITY_TARGET);
        aerialDist = FULL_CITY_DIST;
        aerialPitch = FULL_CITY_PITCH;
        aerialYaw = FULL_CITY_YAW;
        showNavFeedback('Neon City Aerial View · All 10 Archipelago Districts · Click any pin to Focus or Walk');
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
      aerialTarget.copy(FULL_CITY_TARGET);
      aerialDist = FULL_CITY_DIST;
      aerialPitch = FULL_CITY_PITCH;
      aerialYaw = FULL_CITY_YAW;
      showNavFeedback('Reset to Full Neon City Archipelago Overview');
    },

    focusAerialDestination(destId) {
      const zDef = NEON_CITY_ZONE_BY_ID.get(destId);
      if (!zDef) return;
      if (cameraMode !== 'aerial') cameraMode = 'aerial';
      selectedAerialDest = destId;
      aerialTarget.set(zDef.aerialX, Math.max(2.0, zDef.aerialY * 0.45), zDef.aerialZ);
      aerialDist = zDef.aerialFocusDist;
      aerialPitch = 0.72;
      showNavFeedback(`Aerial Focus: ${zDef.index}. ${zDef.label}`);
    },

    walkToDestination(destId) {
      const zDef = NEON_CITY_ZONE_BY_ID.get(destId);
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
      if (!isActive || activeModal || cameraMode === 'aerial' || telescopeView || activeCar || isRidingBoat) {
        return false;
      }
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);

      // Raycast core & waterfront groups (catches asynchronously loaded GLB supercars & yachts too!)
      const sceneHits = tapRaycaster.intersectObjects([core.group, waterfront.group], true);
      for (let i = 0; i < Math.min(sceneHits.length, 4); i++) {
        let cur: THREE.Object3D | null = sceneHits[i].object;
        while (cur) {
          const hitId = cur.userData?.neonInteractId as string | undefined;
          if (hitId) {
            const target = interactables.find((it) => it.id === hitId);
            if (target) {
              universalInteraction.open({
                id: target.id,
                title: target.label,
                subtitle: 'Neon City · Confirm to walk over and interact',
                categoryIcon: '🌃',
                options: [
                  {
                    id: 'confirm',
                    label: target.actionVerb || 'Interact',
                    icon: '⚡',
                    primary: true,
                    onConfirm: () => {
                      startWalkTo(target.position.x, target.position.z, target);
                    },
                  },
                ],
              });
              return true;
            }
            break;
          }
          cur = cur.parent;
        }
      }

      universalInteraction.clear();
      const walkHits = tapRaycaster.intersectObjects(allWalkTargets, false);
      if (walkHits.length > 0) {
        const pt = walkHits[0].point;
        return startWalkTo(pt.x, pt.z, null);
      }

      const oceanHits = tapRaycaster.intersectObject(terrain.oceanMesh, false);
      if (oceanHits.length > 0) {
        const pt = oceanHits[0].point;
        destMarker.show(pt.x, -2.1, pt.z, 'blocked');
        showNavFeedback('Board a Luxury Yacht at 08 Night Street Pier to cruise the harbour!');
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
      const wy = sampleNeonCityWalkableY(x, z) ?? 0;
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
      if (telescopeView || activeCar || isRidingBoat || isSeated || isDancing) {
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

    buyShopItem(itemName) {
      lastPurchaseLabel = itemName;
      showNavFeedback(`Selected ${itemName}!`);
    },

    orderRefreshment(itemName) {
      lastRefreshmentLabel = itemName;
      showNavFeedback(`Enjoying ${itemName}!`);
    },

    playArcadeGame(game) {
      const win = Math.random() > 0.22;
      const spec =
        game === 'cyber_racer'
          ? { reward: 25, msg: '🏎️ New Cyber Lap Record! Won +25 Neon Credits!', miss: 'Solid drift run — earned +8 Neon Credits!' }
          : game === 'neon_rhythm'
            ? { reward: 22, msg: '🎵 Perfect Synthwave Full Combo! Won +22 Neon Credits!', miss: 'Great groove — earned +8 Neon Credits!' }
            : { reward: 30, msg: '🥽 Hyper VR Arena Champion! Won +30 Neon Credits!', miss: 'Cleared Wave 2 — earned +10 Neon Credits!' };
      neonCredits += win ? spec.reward : 8;
      lastArcadeResult = win ? spec.msg : spec.miss;
      showNavFeedback(lastArcadeResult);
      return lastArcadeResult;
    },

    redeemArcadePrize(prizeName, cost) {
      if (neonCredits < cost) {
        lastArcadeResult = `Need ⚡ ${cost} Credits for ${prizeName} (you have ⚡ ${neonCredits}).`;
        showNavFeedback(lastArcadeResult);
        return false;
      }
      neonCredits -= cost;
      lastPurchaseLabel = prizeName;
      lastArcadeResult = `🏆 Redeemed ${prizeName}! Remaining Credits: ⚡ ${neonCredits}`;
      showNavFeedback(lastArcadeResult);
      return true;
    },

    activateMetroPass() {
      evChargeReady = true;
      neonCredits += 25;
      showNavFeedback('Neon Motors EV Fleet Supercharged to 100% (+25 Neon Credits)!');
    },

    exitVehicleOrView() {
      exitSpecialStates();
    },

    isDrivingVehicle: () => Boolean(activeCar || isRidingBoat),

    resetActiveRaceCar() {
      if (!activeCar) return;
      activeCar.x = activeCar.homePos.x;
      activeCar.y = activeCar.homePos.y;
      activeCar.z = activeCar.homePos.z;
      activeCar.yaw = activeCar.homeYaw;
      activeCar.speed = 0;
      activeCar.group.position.set(activeCar.x, activeCar.y, activeCar.z);
      activeCar.group.rotation.y = activeCar.yaw;
      lapTimeSec = 0;
      lapCheckpointHalf = false;
      showNavFeedback(`${activeCar.label} recovered to parking bay!`);
    },

    setMoveInput(x, z, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },

    adjustCameraOrbit(dx, dy) {
      if (telescopeView) {
        telescopeView.yawOffset = THREE.MathUtils.clamp(telescopeView.yawOffset - dx * 0.004, -1.2, 1.2);
        telescopeView.pitchOffset = THREE.MathUtils.clamp(telescopeView.pitchOffset - dy * 0.003, -0.35, 0.45);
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
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.06, 28, 245);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.005, 3.0, 20.0);
      }
    },

    setFootstepHook(fn) {
      footstepHook = fn;
    },

    update(dt, elapsed, avatar, camera) {
      activeAvatar = avatar;
      terrain.update(dt, elapsed);
      core.update(dt, elapsed);
      waterfront.update(dt, elapsed);
      skyTrainInfra.update(dt, elapsed);
      destMarker.update(dt, elapsed);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // Movement Inputs
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
      const isRunning = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');
      const inputLen = Math.hypot(inX, inZ);

      // Aerial View Pan
      if (cameraMode === 'aerial' && !activeModal && inputLen > 0.05) {
        const panSpeed = Math.max(30, aerialDist * 0.45);
        const nx = inX / Math.max(1, inputLen);
        const nz = inZ / Math.max(1, inputLen);
        const sinY = Math.sin(aerialYaw);
        const cosY = Math.cos(aerialYaw);
        aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x + (nx * cosY + nz * sinY) * panSpeed * dt, -95, 108);
        aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z + (-nx * sinY + nz * cosY) * panSpeed * dt, -70, 74);
        inX = 0;
        inZ = 0;
      }

      const effInputLen = Math.hypot(inX, inZ);
      if (effInputLen > 0.12 && activePath.length > 0 && !activeCar && !isRidingBoat) {
        clearAutoWalk();
      }
      if (effInputLen > 0.15 && !activeModal && (isSeated || isDancing || telescopeView)) {
        exitSpecialStates();
      }

      // ==================== VEHICLE / AVATAR STATE MACHINE ====================
      if (activeCar && !activeModal) {
        const throttle = -inZ; // W/Up = +1
        const steer = -inX; // A/Left = +1
        if (throttle > 0.05) {
          activeCar.speed = Math.min(28, activeCar.speed + 22 * throttle * dt);
        } else if (throttle < -0.05) {
          activeCar.speed = Math.max(-10, activeCar.speed + 26 * throttle * dt);
        } else {
          activeCar.speed *= Math.max(0, 1 - 1.8 * dt);
          if (Math.abs(activeCar.speed) < 0.08) activeCar.speed = 0;
        }

        activeCar.steerAngle = THREE.MathUtils.lerp(activeCar.steerAngle, steer * 0.45, Math.min(1, dt * 8));
        const turnFactor = Math.min(1, Math.abs(activeCar.speed) / 5.5) * (activeCar.speed >= 0 ? 1 : -1);
        activeCar.yaw += steer * 2.15 * turnFactor * dt;

        const nextX = activeCar.x + Math.sin(activeCar.yaw) * activeCar.speed * dt;
        const nextZ = activeCar.z + Math.cos(activeCar.yaw) * activeCar.speed * dt;

        // Free-roam across the entire Neon City archipelago & arched bridges (stays off water & elevated walkways > 2.2m)
        const nextWy = sampleNeonCityWalkableY(nextX, nextZ);
        const canDrive =
          nextWy !== null &&
          nextWy < 2.2 &&
          !isPositionBlocked(nextX, nextZ, 1.05);

        if (canDrive) {
          activeCar.x = nextX;
          activeCar.z = nextZ;
          activeCar.y = THREE.MathUtils.lerp(activeCar.y, nextWy + 0.04, Math.min(1, dt * 14));
        } else {
          activeCar.speed *= 0.35;
        }

        activeCar.group.position.set(activeCar.x, activeCar.y, activeCar.z);
        activeCar.group.rotation.y = activeCar.yaw;
        // Rotate & steer articulated GLB wheels!
        for (const w of activeCar.wheels) {
          w.rotation.x += (activeCar.speed * dt) / 0.38;
        }
        for (const fp of activeCar.frontWheelPivots) {
          fp.rotation.y = activeCar.steerAngle;
        }

        // Keep interactable synced to car's current position
        const carInter = interactables.find(
          (it) => it.kind === 'drive_race_car' && allCars[it.vehicleIndex ?? 0] === activeCar
        );
        if (carInter) carInter.position.set(activeCar.x, activeCar.y, activeCar.z);

        // Automatic Lap Timer when driving on the Racing Circuit (Location 04)
        const onRaceTrack = activeCar.x > 34 && activeCar.x < 98 && activeCar.z > -69 && activeCar.z < -26;
        if (onRaceTrack) {
          lapTimeSec += dt;
          if (activeCar.z < -56) lapCheckpointHalf = true;
          if (lapCheckpointHalf && activeCar.z > -38 && Math.abs(activeCar.x - 66) < 5.0) {
            lapCheckpointHalf = false;
            lapCount += 1;
            if (bestLapSec === null || lapTimeSec < bestLapSec) {
              bestLapSec = lapTimeSec;
            }
            neonCredits += 15;
            showNavFeedback(`🏁 Lap ${lapCount} Complete! (${lapTimeSec.toFixed(1)}s) · +15 Neon Credits!`);
            lapTimeSec = 0;
          }
        }

        // Seat Sishna smoothly inside the sports car cockpit
        playerPos.set(activeCar.x, activeCar.y + 0.38, activeCar.z);
        playerRotY = activeCar.yaw;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
        // Auto-align chase camera behind sports car
        if (cameraMode === 'follow') {
          const targetYaw = activeCar.yaw + Math.PI;
          let dYaw = targetYaw - camYaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          camYaw += dYaw * Math.min(1, dt * 3.8);
        }
      } else if (isRidingBoat && !activeModal) {
        const boat = waterfront.waterTaxi;
        const throttle = -inZ;
        const steer = -inX;
        if (throttle > 0.05) {
          boat.speed = Math.min(16, boat.speed + 11 * throttle * dt);
        } else if (throttle < -0.05) {
          boat.speed = Math.max(-6, boat.speed + 12 * throttle * dt);
        } else {
          boat.speed *= Math.max(0, 1 - 1.5 * dt);
        }
        boat.yaw += steer * 1.35 * dt;
        const nx = boat.x + Math.sin(boat.yaw) * boat.speed * dt;
        const nz = boat.z + Math.cos(boat.yaw) * boat.speed * dt;
        // Cruise freely in the surrounding harbour ocean (keep outside land mask)
        const landWy = sampleNeonCityWalkableY(nx, nz);
        if (landWy === null && nx > -165 && nx < 165 && nz > -130 && nz < 145) {
          boat.x = nx;
          boat.z = nz;
        } else {
          boat.speed *= 0.35;
        }
        boat.group.position.x = boat.x;
        boat.group.position.z = boat.z;
        boat.group.rotation.y = boat.yaw;

        playerPos.set(boat.x, boat.group.position.y + 1.85, boat.z);
        playerRotY = boat.yaw;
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

        if (dist <= 0.45) {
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
          const walkSpeed = 3.2;
          const step = Math.min(dist, walkSpeed * dt);
          const dirX = dx / dist;
          const dirZ = dz / dist;

          const slide = tryMoveWithSlide(playerPos.x, playerPos.z, dirX, dirZ, step, PLAYER_RADIUS);
          if (slide.moved) {
            playerPos.x = slide.x;
            playerPos.z = slide.z;
          }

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
                const newPath = navGrid.findPath(playerPos.x, playerPos.z, activeGoalX, activeGoalZ, 3.2);
                if (newPath && newPath.length > 0) activePath = newPath;
                else clearAutoWalk();
              } else {
                clearAutoWalk();
              }
            }
          }

          const floorY = sampleNeonCityWalkableY(playerPos.x, playerPos.z);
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

        const speed = isRunning ? 5.2 : 3.0;
        const slide = tryMoveWithSlide(playerPos.x, playerPos.z, worldDirX, worldDirZ, speed * dt, PLAYER_RADIUS);
        if (slide.moved) {
          playerPos.x = slide.x;
          playerPos.z = slide.z;
        }
        const floorY = sampleNeonCityWalkableY(playerPos.x, playerPos.z);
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

      // Footsteps
      if (!isSeated && !activeCar && !isRidingBoat && !isDancing && !telescopeView && smoothMoveSpeed > 0.45) {
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          footstepHook?.('stone');
          footstepTimer = smoothMoveSpeed > 3.6 ? 0.28 : 0.42;
        }
      }

      // Nearest Interactable Scan
      nearestInteractable = null;
      if (!isSeated && !activeCar && !isRidingBoat && !telescopeView) {
        let bestD = Infinity;
        for (const it of interactables) {
          const d = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
          if (d <= it.radius && Math.abs(playerPos.y - it.position.y) < 2.6 && d < bestD) {
            bestD = d;
            nearestInteractable = it;
          }
        }
      }

      // Camera Update
      const camAlpha = Math.min(1, dt * 7.5);
      if (telescopeView) {
        camCurrentPos.lerp(telescopeView.origin, camAlpha);
        const dir = telescopeView.lookAt.clone().sub(telescopeView.origin).normalize();
        const yaw = Math.atan2(dir.x, dir.z) + telescopeView.yawOffset;
        const pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.8, 0.8)) + telescopeView.pitchOffset;
        const lookPt = telescopeView.origin.clone().add(
          new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(50)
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
        const goalLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.5, playerPos.z);
        const goalPos = new THREE.Vector3(
          playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
          Math.max(playerPos.y + 0.8, playerPos.y + 1.8 + Math.sin(camPitch) * camDist),
          playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
        );
        camCurrentPos.lerp(goalPos, camAlpha);
        camCurrentLook.lerp(goalLook, camAlpha);
      }
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      // Project 10 Aerial Markers & Player Pin
      if (cameraMode === 'aerial') {
        camera.updateMatrixWorld();
        for (let i = 0; i < NEON_CITY_ZONES.length; i++) {
          const z = NEON_CITY_ZONES[i];
          tmpProj.set(z.aerialX, z.aerialY, z.aerialZ).project(camera);
          const vis = tmpProj.z > -1 && tmpProj.z < 1 && Math.abs(tmpProj.x) <= 0.96 && Math.abs(tmpProj.y) <= 0.94;
          aerialMarkers[i].screenX = (tmpProj.x + 1) * 0.5;
          aerialMarkers[i].screenY = (1 - tmpProj.y) * 0.5;
          aerialMarkers[i].visible = vis;
        }
        tmpProj.set(playerPos.x, playerPos.y + 2.4, playerPos.z).project(camera);
        aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
        aerialPlayerPin.visible = tmpProj.z > -1 && tmpProj.z < 1;
      }
    },

    getHUDState(): NeonCityHUDState {
      const zone = getNeonCityZoneInfo(playerPos.x, playerPos.z, playerPos.y);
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
        isDancing,
        isDrivingCar: activeCar !== null,
        carName: activeCar ? activeCar.label : '',
        carSpeedKmh: activeCar ? Math.abs(activeCar.speed) * 6.5 : 0,
        lapTimeSec,
        bestLapSec,
        lapCount,
        isRidingBoat,
        boatSpeedKts: isRidingBoat ? Math.abs(waterfront.waterTaxi.speed) * 1.94 : 0,
        isViewingTelescope: telescopeView !== null,
        activeModal,
        neonCredits,
        evChargeReady,
        lastPurchaseLabel,
        lastRefreshmentLabel,
        lastArcadeResult,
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
      skyTrainInfra.dispose();
      destMarker.dispose();
    },
  };

  return handle;
}
