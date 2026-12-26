import * as THREE from 'three';
import { universalInteraction } from '../../interactionSystem';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildUnderwaterLocationsEast } from './underwaterLocationsEast';
import { buildUnderwaterLocationsWest } from './underwaterLocationsWest';
import { buildUnderwaterMarineLife } from './underwaterMarineLife';
import { createUnderwaterMaterials } from './underwaterMaterials';
import {
  buildUnderwaterSubmarines,
  type SubVehicleInstance,
} from './underwaterSubmarines';
import {
  buildUnderwaterTerrain,
  getUnderwaterZoneInfo,
  sampleUnderwaterWalkableY,
} from './underwaterTerrain';
import {
  UNDERWATER_ZONE_BY_ID,
  UNDERWATER_ZONES,
  type UnderwaterAerialMarker,
  type UnderwaterBoxCollider,
  type UnderwaterCircleCollider,
  type UnderwaterHUDState,
  type UnderwaterInteractable,
  type UnderwaterModalKind,
  type UnderwaterPlayableTextures,
  type UnderwaterSpawnLocation,
} from './underwaterTypes';

export interface UnderwaterAtmosphereState {
  isAboveWater: boolean;
  deepBlend: number;
  depthMeters: number;
}

export interface UnderwaterWorldPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: UnderwaterSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): UnderwaterHUDState;
  getAtmosphereState(): UnderwaterAtmosphereState;
  triggerInteract(): boolean;
  setActiveModal(modal: UnderwaterModalKind): void;
  exitVista(): void;
  disembarkSubmarine(): boolean;
  startSubmarineAutopilot(destId: UnderwaterSpawnLocation): boolean;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: UnderwaterSpawnLocation): void;
  walkToDestination(destId: UnderwaterSpawnLocation): boolean;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  walkToPoint(x: number, z: number): boolean;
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
    uniforms: { uOpacity: { value: 0.40 } },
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
        gl_FragColor = vec4(0.01, 0.05, 0.12, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildUnderwaterWorldPlayableScene(
  textures: UnderwaterPlayableTextures
): UnderwaterWorldPlayableHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterWorldPlayableGroup';

  const mats = createUnderwaterMaterials(textures);
  const interactables: UnderwaterInteractable[] = [];
  const boxColliders: UnderwaterBoxCollider[] = [];
  const circleColliders: UnderwaterCircleCollider[] = [];

  // 1. Sculpted Seabed Terrain + ONLY Location 07 Above-Water Island + Ocean Surface + Glass Transport Tubes
  const terrain = buildUnderwaterTerrain(textures, mats, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Western/Northern/Island Destinations (07 Island, 01 Arrival, 02 Coral Kingdom, 03 Underwater City, 04 Pearl Palace)
  const west = buildUnderwaterLocationsWest(mats, interactables, boxColliders, circleColliders);
  group.add(west.group);

  // 3. Eastern/Southern Destinations (05 Sanctuary, 06 Deep Ocean Zone, 08 Coral Garden, 09 Sunken Ruins, 10 Observatory)
  const east = buildUnderwaterLocationsEast(mats, interactables, boxColliders, circleColliders);
  group.add(east.group);

  // 4. Realistic Animated 3D Marine Life (Whales, Turtles, Manta Rays, Anglerfish, Jellyfish, Schooling Tropical Fish)
  const marineLife = buildUnderwaterMarineLife();
  group.add(marineLife.group);

  // 5. Realistic Drivable 3D Passenger Submarines & Travel Pods
  const submarines = buildUnderwaterSubmarines(interactables);
  group.add(submarines.group);

  // 5b. Streamed km-scale Deep Ocean Frontier Expansion (Kelp Forest, Shipwreck, Thermal Caves, Research Dome)
  const openWorldExp = buildOpenWorldExpansion('underwater_world');
  group.add(openWorldExp.group);

  const allWalkTargets: THREE.Object3D[] = [
    ...terrain.walkTargets,
    ...west.walkTargets,
    ...east.walkTargets,
  ];

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // 6. Unified A* NavGrid spanning Location 07 Island, Descending Glass Tubes & All 9 Underwater Locations
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -90,
    maxX: 92,
    minZ: -64,
    maxZ: 70,
    cellSize: 1.5,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleUnderwaterWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  // Default spawn: Location 07 Submarine Station (Above-Water Small Natural Island)
  const playerPos = new THREE.Vector3(-28, 1.8, 58);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  const seatExitPos = new THREE.Vector3();

  // Submarine piloting state
  let activeSub: SubVehicleInstance | null = null;
  let autopilotTarget: THREE.Vector3 | null = null;
  let autopilotDestLabel = '';

  let vistaView: { origin: THREE.Vector3; lookAt: THREE.Vector3; yawOffset: number; pitchOffset: number } | null = null;
  let activeModal: UnderwaterModalKind = null;
  const discoveredPearls = new Set<string>();
  const TOTAL_PEARLS = 4;

  let nearestInteractable: UnderwaterInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: UnderwaterInteractable | null = null;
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

  // Camera state
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 7.4;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_UW_TARGET = new THREE.Vector3(2, -10, 4);
  const FULL_UW_DIST = 196;
  const FULL_UW_PITCH = 0.82;
  const FULL_UW_YAW = 0.04;
  const aerialTarget = FULL_UW_TARGET.clone();
  let aerialDist = FULL_UW_DIST;
  let aerialPitch = FULL_UW_PITCH;
  let aerialYaw = FULL_UW_YAW;
  let selectedAerialDest: UnderwaterSpawnLocation | null = null;

  const aerialMarkers: UnderwaterAerialMarker[] = UNDERWATER_ZONES.map((z) => ({
    id: z.id,
    index: z.index,
    label: z.label,
    isAboveWater: z.isAboveWater,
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
    destMarker.hide();
    stuckTimer = 0;
  };

  const resolveCollisions = (nx: number, nz: number): { x: number; z: number; blocked: boolean } => {
    let x = nx;
    let z = nz;
    let blocked = false;

    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + PLAYER_RADIUS;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        x = c.x + (dx / d) * minD;
        z = c.z + (dz / d) * minD;
        blocked = true;
      }
    }

    for (let i = 0; i < boxColliders.length; i++) {
      const b = boxColliders[i];
      if (b.enabled === false) continue;
      if (
        x + PLAYER_RADIUS > b.minX &&
        x - PLAYER_RADIUS < b.maxX &&
        z + PLAYER_RADIUS > b.minZ &&
        z - PLAYER_RADIUS < b.maxZ
      ) {
        const penL = Math.abs(x + PLAYER_RADIUS - b.minX);
        const penR = Math.abs(b.maxX - (x - PLAYER_RADIUS));
        const penT = Math.abs(z + PLAYER_RADIUS - b.minZ);
        const penB = Math.abs(b.maxZ - (z - PLAYER_RADIUS));
        const m = Math.min(penL, penR, penT, penB);
        if (m === penL) x = b.minX - PLAYER_RADIUS;
        else if (m === penR) x = b.maxX + PLAYER_RADIUS;
        else if (m === penT) z = b.minZ - PLAYER_RADIUS;
        else z = b.maxZ + PLAYER_RADIUS;
        blocked = true;
      }
    }
    return { x, z, blocked };
  };

  const standUp = () => {
    if (!isSeated) return;
    isSeated = false;
    seatedLabel = '';
    playerPos.copy(seatExitPos);
    const wy = sampleUnderwaterWalkableY(playerPos.x, playerPos.z);
    if (wy !== null) playerPos.y = wy;
    if (activeAvatar) {
      activeAvatar.setMode('idle');
      activeAvatar.root.position.copy(playerPos);
    }
  };

  const boardSubmarine = (vehicleId: string): boolean => {
    const sub = submarines.getById(vehicleId);
    if (!sub) return false;
    clearAutoWalk();
    if (isSeated) standUp();
    activeSub = sub;
    autopilotTarget = null;
    autopilotDestLabel = '';
    camDist = 12.5;
    camPitch = 0.24;
    if (activeAvatar) {
      activeAvatar.setMode('sit_chair');
    }
    showNavFeedback(`🚤 Piloting ${sub.label} — WASD to steer, Space/C to ascend/dive, or click Dive!`, 4.0);
    return true;
  };

  const disembarkSubmarine = (): boolean => {
    if (!activeSub) return false;
    const subPos = activeSub.position;
    // Find nearest safe walkable landing point (either Island Pier if near surface, or nearby seabed)
    const dIsland = Math.hypot(subPos.x + 28, subPos.z - 54);
    if (dIsland < 28 && subPos.y > -4.5) {
      playerPos.set(-37.5, sampleUnderwaterWalkableY(-37.5, 57) ?? 0.9, 57);
    } else {
      const wy = sampleUnderwaterWalkableY(subPos.x, subPos.z);
      if (wy !== null) {
        playerPos.set(subPos.x, wy, subPos.z);
      } else {
        // Fallback to Underwater Arrival Station pier
        playerPos.set(-62, -13.0, 38);
      }
    }
    activeSub.speed = 0;
    activeSub.verticalSpeed = 0;
    activeSub = null;
    autopilotTarget = null;
    autopilotDestLabel = '';
    camDist = 7.4;
    if (activeAvatar) {
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.setMode('idle');
    }
    showNavFeedback('⚓ Disembarked Submarine', 2.4);
    return true;
  };

  const startSubmarineAutopilot = (destId: UnderwaterSpawnLocation): boolean => {
    if (!activeSub) return false;
    const zDef = UNDERWATER_ZONE_BY_ID.get(destId);
    if (!zDef) return false;
    autopilotTarget = new THREE.Vector3(zDef.subDockX, zDef.subDockY, zDef.subDockZ);
    autopilotDestLabel = zDef.label;
    showNavFeedback(
      zDef.isAboveWater
        ? `⬆️ Surfacing to ${zDef.label}…`
        : `⬇️ Diving to ${zDef.label}…`,
      3.5
    );
    return true;
  };

  const executeInteractable = (target: UnderwaterInteractable): boolean => {
    clearAutoWalk();

    if ((target.kind === 'board_submarine' || target.kind === 'board_pod') && target.vehicleId) {
      return boardSubmarine(target.vehicleId);
    }

    if (target.kind === 'sit' && target.seatPosition && target.exitPosition) {
      isSeated = true;
      seatedLabel = target.label;
      seatExitPos.copy(target.exitPosition);
      playerPos.copy(target.seatPosition);
      if (target.seatRotationY !== undefined) playerRotY = target.seatRotationY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.y = playerRotY;
        activeAvatar.setMode('sit_chair');
      }
      showNavFeedback(`Seated on ${target.label}`, 2.2);
      return true;
    }

    if (target.kind === 'info_sign') {
      activeModal = 'info_sign';
      return true;
    }

    if (target.kind === 'statue_inspect') {
      activeModal = 'statue_inspect';
      return true;
    }

    if (target.kind === 'pearl_relic') {
      discoveredPearls.add(target.id);
      activeModal = 'pearl_relic';
      showNavFeedback(`🫧 Ocean Pearl Attuned (${discoveredPearls.size}/${TOTAL_PEARLS})`, 3.0);
      return true;
    }

    if (target.kind === 'observatory_vista' && target.viewOrigin && target.viewLookAt) {
      vistaView = {
        origin: target.viewOrigin.clone(),
        lookAt: target.viewLookAt.clone(),
        yawOffset: 0,
        pitchOffset: 0,
      };
      return true;
    }

    return false;
  };

  const walkToPoint = (tx: number, tz: number, label = ''): boolean => {
    if (activeSub) disembarkSubmarine();
    if (isSeated) standUp();
    vistaView = null;
    activeModal = null;
    if (cameraMode === 'aerial') cameraMode = 'follow';

    const waypoints = navGrid.findPath(playerPos.x, playerPos.z, tx, tz);
    if (!waypoints || waypoints.length === 0) {
      showNavFeedback('🌊 Use the glass tubes or board a submarine to reach that area', 2.6);
      return false;
    }

    activePath = waypoints;
    pendingInteractable = null;
    autoWalkLabel = label;
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;

    const last = activePath[activePath.length - 1];
    const destY = sampleUnderwaterWalkableY(last.x, last.z) ?? playerPos.y;
    destMarker.show(last.x, destY, last.z, 'move');
    if (label) showNavFeedback(`🚶 Travelling to ${label}…`, 2.6);
    return true;
  };

  const walkToDestination = (destId: UnderwaterSpawnLocation): boolean => {
    const zDef = UNDERWATER_ZONE_BY_ID.get(destId);
    if (!zDef) return false;
    if (activeSub) {
      if (cameraMode === 'aerial') cameraMode = 'follow';
      return startSubmarineAutopilot(destId);
    }
    return walkToPoint(zDef.walkX, zDef.walkZ, zDef.label);
  };

  const focusAerialDestination = (destId: UnderwaterSpawnLocation) => {
    const zDef = UNDERWATER_ZONE_BY_ID.get(destId);
    if (!zDef) return;
    selectedAerialDest = destId;
    aerialTarget.set(zDef.aerialX, zDef.aerialY, zDef.aerialZ);
    aerialDist = zDef.aerialFocusDist;
    aerialPitch = 0.72;
  };

  const resetAerialView = () => {
    selectedAerialDest = null;
    aerialTarget.copy(FULL_UW_TARGET);
    aerialDist = FULL_UW_DIST;
    aerialPitch = FULL_UW_PITCH;
    aerialYaw = FULL_UW_YAW;
  };

  const setCameraMode = (mode: 'follow' | 'aerial') => {
    cameraMode = mode;
    if (mode === 'aerial') {
      vistaView = null;
      resetAerialView();
    }
  };

  const toggleCameraMode = (): 'follow' | 'aerial' => {
    setCameraMode(cameraMode === 'follow' ? 'aerial' : 'follow');
    return cameraMode;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    keys.add(code);

    if (code === 'KeyV') {
      if (!activeModal && !vistaView) toggleCameraMode();
      return;
    }
    if (code === 'Escape') {
      if (activeModal) activeModal = null;
      else if (vistaView) vistaView = null;
      else if (cameraMode === 'aerial') setCameraMode('follow');
      else if (activeSub) disembarkSubmarine();
      else if (isSeated) standUp();
      return;
    }
    if (code === 'KeyE') {
      if (vistaView) {
        vistaView = null;
        return;
      }
      if (activeModal) {
        activeModal = null;
        return;
      }
      if (activeSub) {
        disembarkSubmarine();
        return;
      }
      if (isSeated) {
        standUp();
        return;
      }
      if (nearestInteractable) {
        executeInteractable(nearestInteractable);
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const syncFollowCamera = (camera: THREE.PerspectiveCamera, snap = false) => {
    const focusX = activeSub ? activeSub.position.x : playerPos.x;
    const focusY = activeSub ? activeSub.position.y + 1.5 : playerPos.y + 1.45;
    const focusZ = activeSub ? activeSub.position.z : playerPos.z;
    const targetLook = new THREE.Vector3(focusX, focusY, focusZ);

    const horiz = Math.cos(camPitch) * camDist;
    const idealPos = new THREE.Vector3(
      focusX + Math.sin(camYaw) * horiz,
      focusY + Math.sin(camPitch) * camDist,
      focusZ + Math.cos(camYaw) * horiz
    );
    const gY = sampleUnderwaterWalkableY(idealPos.x, idealPos.z);
    if (gY !== null && idealPos.y < gY + 1.1) idealPos.y = gY + 1.1;

    if (snap) {
      camCurrentPos.copy(idealPos);
      camCurrentLook.copy(targetLook);
    } else {
      camCurrentPos.lerp(idealPos, 0.14);
      camCurrentLook.lerp(targetLook, 0.18);
    }
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);
  };

  const updateAerialProjection = (camera: THREE.PerspectiveCamera) => {
    for (let i = 0; i < UNDERWATER_ZONES.length; i++) {
      const z = UNDERWATER_ZONES[i];
      const m = aerialMarkers[i];
      tmpProj.set(z.aerialX, z.aerialY + 3.2, z.aerialZ).project(camera);
      m.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
      m.screenX = (tmpProj.x + 1) * 0.5;
      m.screenY = (1 - tmpProj.y) * 0.5;
    }
    const px = activeSub ? activeSub.position.x : playerPos.x;
    const py = activeSub ? activeSub.position.y + 3.0 : playerPos.y + 2.4;
    const pz = activeSub ? activeSub.position.z : playerPos.z;
    tmpProj.set(px, py, pz).project(camera);
    aerialPlayerPin.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
    aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
    aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
  };

  const getAtmosphereState = (): UnderwaterAtmosphereState => {
    const px = activeSub ? activeSub.position.x : playerPos.x;
    const py = activeSub ? activeSub.position.y : playerPos.y;
    const pz = activeSub ? activeSub.position.z : playerPos.z;
    const info = getUnderwaterZoneInfo(px, pz, py);
    return {
      isAboveWater: cameraMode === 'aerial' ? true : info.isAboveWater,
      deepBlend: cameraMode === 'aerial' ? 0 : info.deepBlend,
      depthMeters: py,
    };
  };

  return {
    group,

    onEnter(avatar, camera, spawnLocation = 'submarine_station') {
      isActive = true;
      activeAvatar = avatar;
      isSeated = false;
      seatedLabel = '';
      activeSub = null;
      autopilotTarget = null;
      autopilotDestLabel = '';
      vistaView = null;
      activeModal = null;
      cameraMode = 'follow';
      clearAutoWalk();
      keys.clear();

      const zDef = UNDERWATER_ZONE_BY_ID.get(spawnLocation) ?? UNDERWATER_ZONES[6];
      const wy = sampleUnderwaterWalkableY(zDef.spawnX, zDef.spawnZ) ?? (zDef.isAboveWater ? 1.8 : -13.0);
      playerPos.set(zDef.spawnX, wy, zDef.spawnZ);
      playerRotY = zDef.spawnRotY;
      camYaw = zDef.camYaw;
      camPitch = 0.24;
      camDist = 7.4;

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('idle');

      contactShadow.position.set(playerPos.x, playerPos.y + 0.04, playerPos.z);
      syncFollowCamera(camera, true);

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
    },

    onExit() {
      isActive = false;
      activeAvatar = null;
      activeSub = null;
      autopilotTarget = null;
      clearAutoWalk();
      keys.clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },

    update(dt, elapsed, avatar, camera) {
      const atm = getAtmosphereState();
      mats.update(elapsed, atm.isAboveWater, atm.deepBlend);
      terrain.update(elapsed);
      west.update(elapsed);
      east.update(elapsed);
      destMarker.update(dt, elapsed);

      const avoidTarget = activeSub ? activeSub.position : playerPos;
      marineLife.update(dt, elapsed, avoidTarget);
      submarines.updateIdle(elapsed, activeSub?.id ?? null);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // 1. Ocean Observatory Panoramic Vista
      if (vistaView) {
        const dir = vistaView.lookAt.clone().sub(vistaView.origin).normalize();
        const baseYaw = Math.atan2(dir.x, dir.z);
        const basePitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.7, 0.7));
        const y = baseYaw + vistaView.yawOffset;
        const p = THREE.MathUtils.clamp(basePitch + vistaView.pitchOffset, -0.45, 0.65);
        camera.position.lerp(vistaView.origin, 0.14);
        const look = vistaView.origin.clone().add(
          new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(25)
        );
        camera.lookAt(look);
        return;
      }

      // 2. Aerial View Camera Mode
      if (cameraMode === 'aerial') {
        const panSpeed = Math.max(24, aerialDist * 0.42) * dt;
        const fwdX = -Math.sin(aerialYaw);
        const fwdZ = -Math.cos(aerialYaw);
        const rightX = Math.cos(aerialYaw);
        const rightZ = -Math.sin(aerialYaw);
        if (keys.has('KeyW') || keys.has('ArrowUp')) {
          aerialTarget.x += fwdX * panSpeed;
          aerialTarget.z += fwdZ * panSpeed;
        }
        if (keys.has('KeyS') || keys.has('ArrowDown')) {
          aerialTarget.x -= fwdX * panSpeed;
          aerialTarget.z -= fwdZ * panSpeed;
        }
        if (keys.has('KeyA') || keys.has('ArrowLeft')) {
          aerialTarget.x -= rightX * panSpeed;
          aerialTarget.z -= rightZ * panSpeed;
        }
        if (keys.has('KeyD') || keys.has('ArrowRight')) {
          aerialTarget.x += rightX * panSpeed;
          aerialTarget.z += rightZ * panSpeed;
        }
        aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x, -85, 85);
        aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z, -65, 65);

        const horiz = Math.cos(aerialPitch) * aerialDist;
        const idealPos = new THREE.Vector3(
          aerialTarget.x + Math.sin(aerialYaw) * horiz,
          aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
          aerialTarget.z + Math.cos(aerialYaw) * horiz
        );
        camera.position.lerp(idealPos, 0.12);
        camera.lookAt(aerialTarget);
        updateAerialProjection(camera);
        return;
      }

      // 3. Piloting Submarine / Travel Pod
      if (activeSub) {
        let throttle = -touchMoveZ;
        let steer = touchMoveX;
        let vert = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) throttle += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) throttle -= 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
        if (keys.has('Space') || keys.has('KeyQ')) vert += 1;
        if (keys.has('KeyC') || keys.has('ShiftLeft') || keys.has('ControlLeft')) vert -= 1;

        if (Math.abs(throttle) > 0.1 || Math.abs(steer) > 0.1 || Math.abs(vert) > 0.1) {
          autopilotTarget = null;
          autopilotDestLabel = '';
        }

        if (autopilotTarget) {
          const arrived = submarines.updateAutopilotDive(activeSub, dt, autopilotTarget);
          if (arrived) {
            showNavFeedback(`⚓ Arrived at ${autopilotDestLabel}! Press E to Disembark`, 3.4);
            autopilotTarget = null;
            autopilotDestLabel = '';
          }
        } else {
          submarines.updatePiloted(
            activeSub,
            dt,
            THREE.MathUtils.clamp(throttle, -1, 1),
            THREE.MathUtils.clamp(steer, -1, 1),
            THREE.MathUtils.clamp(vert, -1, 1)
          );
        }

        // Keep Sishna seated visibly inside the glass cockpit canopy!
        const seatLocal = new THREE.Vector3(0, 0.72, activeSub.kind === 'passenger_submarine' ? 1.55 : 0.2);
        seatLocal.applyEuler(activeSub.root.rotation).add(activeSub.position);
        playerPos.copy(seatLocal);
        avatar.root.position.copy(seatLocal);
        avatar.root.rotation.set(0, activeSub.yaw, 0);
        avatar.setMode('sit_chair');
        contactShadow.visible = false;

        // Smooth chase yaw trailing behind submarine
        const chaseYaw = activeSub.yaw + Math.PI;
        let yDiff = chaseYaw - camYaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        if (Math.abs(activeSub.speed) > 1.2 || autopilotTarget) {
          camYaw += yDiff * Math.min(1, dt * 1.8);
        }

        nearestInteractable = null;
        syncFollowCamera(camera, false);
        return;
      }

      // 4. On-Foot / Underwater Exploration Movement (WASD / Touch + A* Auto-Walk)
      let moveX = touchMoveX;
      let moveZ = touchMoveZ;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;

      const hasManualInput = Math.hypot(moveX, moveZ) > 0.08;
      const isRunning = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchRun;

      if (hasManualInput && !activeModal) {
        if (isSeated) standUp();
        clearAutoWalk();
        const len = Math.hypot(moveX, moveZ);
        const nx = moveX / len;
        const nz = moveZ / len;
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);
        const wx = nx * cosY + nz * sinY;
        const wz = -nx * sinY + nz * cosY;

        const speed = isRunning ? 8.6 : 5.6;
        const stepX = playerPos.x + wx * speed * dt;
        const stepZ = playerPos.z + wz * speed * dt;
        const col = resolveCollisions(stepX, stepZ);
        const wy = sampleUnderwaterWalkableY(col.x, col.z);
        if (wy !== null && Math.abs(wy - playerPos.y) <= 3.0) {
          playerPos.set(col.x, wy, col.z);
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, speed, 0.25);
        } else {
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, 0.25);
        }

        const targetRot = Math.atan2(wx, wz);
        let diff = targetRot - playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerRotY += diff * Math.min(1, dt * 11);
      } else if (activePath.length > 0 && !isSeated && !activeModal) {
        const wp = activePath[0];
        const dx = wp.x - playerPos.x;
        const dz = wp.z - playerPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.72) {
          activePath.shift();
          if (activePath.length === 0) {
            destMarker.hide();
            const pending = pendingInteractable;
            pendingInteractable = null;
            autoWalkLabel = '';
            if (pending) executeInteractable(pending);
          }
        } else {
          const speed = activePath.length > 5 ? 7.8 : 5.8;
          const step = Math.min(dist, speed * dt);
          const nx = playerPos.x + (dx / dist) * step;
          const nz = playerPos.z + (dz / dist) * step;
          const col = resolveCollisions(nx, nz);
          const wy = sampleUnderwaterWalkableY(col.x, col.z);
          if (wy !== null) {
            playerPos.set(col.x, wy, col.z);
            smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, speed, 0.25);
          }
          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, dt * 12);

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
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, 0.22);
      }

      // 5. Avatar Animation, Grounded Contact Shadow & Footsteps
      if (!isSeated) {
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.y = playerRotY;
        if (smoothMoveSpeed > 0.35) {
          avatar.setMode('walk');
          footstepTimer += dt * (smoothMoveSpeed > 6.5 ? 1.3 : 1.0);
          if (footstepTimer >= 0.42) {
            footstepTimer = 0;
            footstepHook?.(playerPos.y >= 0 ? 'sand' : 'stone');
          }
        } else {
          avatar.setMode('idle');
        }
      }
      contactShadow.position.set(playerPos.x, playerPos.y + 0.04, playerPos.z);
      contactShadow.visible = !isSeated;

      // 6. Nearest Interactable Detection
      let best: UnderwaterInteractable | null = null;
      let bestD = Infinity;
      for (const it of interactables) {
        const d = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
        const dy = Math.abs(playerPos.y - it.position.y);
        if (d <= it.radius && dy < 4.5 && d < bestD) {
          bestD = d;
          best = it;
        }
      }
      nearestInteractable = best;

      syncFollowCamera(camera, false);
    },

    getHUDState(): UnderwaterHUDState {
      const px = activeSub ? activeSub.position.x : playerPos.x;
      const py = activeSub ? activeSub.position.y : playerPos.y;
      const pz = activeSub ? activeSub.position.z : playerPos.z;
      const zInfo = getUnderwaterZoneInfo(px, pz, py);
      return {
        locationTitle: zInfo.title,
        zoneName: zInfo.zoneName,
        depthMeters: py,
        isAboveWater: zInfo.isAboveWater,
        inDeepOcean: zInfo.deepBlend > 0.35,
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
        isPilotingSub: activeSub !== null,
        activeSubLabel: activeSub?.label ?? '',
        subSpeedKnots: activeSub ? Math.abs(activeSub.speed) * 1.94 : 0,
        isDivingAutopilot: autopilotTarget !== null,
        isViewingVista: vistaView !== null,
        activeModal,
        pearlsDiscovered: discoveredPearls.size,
        totalPearls: TOTAL_PEARLS,
        playerPos: { x: px, y: py, z: pz },
        isRunning: keys.has('ShiftLeft') || keys.has('ShiftRight') || touchRun,
        isAutoWalking: activePath.length > 0,
        autoWalkLabel,
        navFeedback,
        cameraMode,
        aerialMarkers,
        aerialPlayerPin,
        selectedAerialDest,
      };
    },

    getAtmosphereState,

    triggerInteract(): boolean {
      if (vistaView) {
        vistaView = null;
        return true;
      }
      if (activeSub) {
        return disembarkSubmarine();
      }
      if (isSeated) {
        standUp();
        return true;
      }
      if (nearestInteractable) {
        return executeInteractable(nearestInteractable);
      }
      return false;
    },

    setActiveModal(modal) {
      activeModal = modal;
    },

    exitVista() {
      vistaView = null;
    },

    disembarkSubmarine,
    startSubmarineAutopilot,

    setMoveInput(x, z, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },

    adjustCameraOrbit(dx, dy) {
      if (vistaView) {
        vistaView.yawOffset -= dx * 0.0045;
        vistaView.pitchOffset = THREE.MathUtils.clamp(vistaView.pitchOffset - dy * 0.0035, -0.35, 0.55);
        return;
      }
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.005;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.004, 0.35, 1.32);
        return;
      }
      camYaw -= dx * 0.0055;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, 0.06, 0.74);
    },

    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.08, 36, 235);
        return;
      }
      camDist = THREE.MathUtils.clamp(camDist + delta * 0.006, 4.0, 22.0);
    },

    setCameraMode,
    toggleCameraMode,
    resetAerialView,
    focusAerialDestination,
    walkToDestination,

    handleTap(clientX, clientY, camera, rect): boolean {
      if (activeModal || vistaView || cameraMode === 'aerial' || activeSub) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);
      const hits = tapRaycaster.intersectObjects(allWalkTargets, false);
      if (hits.length === 0) return false;
      const hitPt = hits[0].point;

      // Check if user tapped near an interactable (including submarines!)
      for (const it of interactables) {
        if (Math.hypot(hitPt.x - it.position.x, hitPt.z - it.position.z) < it.radius + 1.2) {
          universalInteraction.open({
            id: it.id,
            title: it.label,
            subtitle: 'Underwater World · Confirm to swim over and interact',
            categoryIcon: '🌊',
            options: [
              {
                id: 'confirm',
                label: it.actionVerb || 'Interact',
                icon: '✨',
                primary: true,
                onConfirm: () => {
                  if (Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z) <= it.radius) {
                    executeInteractable(it);
                  } else if (walkToPoint(it.position.x, it.position.z, it.label)) {
                    pendingInteractable = it;
                  }
                },
              },
            ],
          });
          return true;
        }
      }

      universalInteraction.clear();
      return walkToPoint(hitPt.x, hitPt.z);
    },

    walkToPoint,

    teleportPlayer(x, z, rotY) {
      if (activeSub) disembarkSubmarine();
      if (isSeated) standUp();
      clearAutoWalk();
      const wy = sampleUnderwaterWalkableY(x, z) ?? -13.0;
      playerPos.set(x, wy, z);
      if (rotY !== undefined) playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.y = playerRotY;
      }
    },

    interactWithId(id: string): boolean {
      const target = interactables.find((it) => it.id === id);
      if (!target) return false;
      return executeInteractable(target);
    },

    setFootstepHook(fn) {
      footstepHook = fn;
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
