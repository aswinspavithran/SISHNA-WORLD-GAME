import * as THREE from 'three';
import { universalInteraction } from '../../interactionSystem';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildIceLocationsEast } from './iceLocationsEast';
import { buildIceLocationsWest } from './iceLocationsWest';
import { createIceLandMaterials } from './iceMaterials';
import {
  buildIceLandTerrain,
  getIceLandZoneInfo,
  sampleIceWalkableY,
} from './iceTerrain';
import {
  ICE_LAND_ZONE_BY_ID,
  ICE_LAND_ZONES,
  type IceAerialMarker,
  type IceBoxCollider,
  type IceCircleCollider,
  type IceInteractable,
  type IceLandHUDState,
  type IceLandPlayableTextures,
  type IceLandSpawnLocation,
  type IceModalKind,
} from './iceTypes';
import { buildIceSkiLiftInfrastructure } from './iceSkiLift';

export interface IceLandPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: IceLandSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): IceLandHUDState;
  triggerInteract(): boolean;
  setActiveModal(modal: IceModalKind): void;
  exitVista(): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: IceLandSpawnLocation): void;
  walkToDestination(destId: IceLandSpawnLocation): boolean;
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
        float d = length(vUv - 0.5) * 2.0;
        float alpha = (1.0 - smoothstep(0.15, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.02, 0.05, 0.12, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildIceLandPlayableScene(
  textures: IceLandPlayableTextures
): IceLandPlayableHandle {
  const group = new THREE.Group();
  group.name = 'IceLandPlayableGroup';

  const mats = createIceLandMaterials(textures);
  const interactables: IceInteractable[] = [];
  const boxColliders: IceBoxCollider[] = [];
  const circleColliders: IceCircleCollider[] = [];

  // 1. Continuous Multi-Level Alpine Terrain, Frozen Lake, Harbour, Stream, 8 Bridges, 8 Staircases, 6 Decks & Snowfall
  const terrain = buildIceLandTerrain(textures, mats, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Western & Northern Destinations (01 Arrival Village, 02 Ice Castle, 03 Frozen Lake, 05 Mountain Trail, 09 Frozen Waterfall, 10 Northern Lights Viewpoint)
  const west = buildIceLocationsWest(mats, interactables, boxColliders, circleColliders);
  group.add(west.group);

  // 3. Eastern & Front-Center Destinations (04 Crystal Ice Palace, 06 Ice Sculpture Garden, 07 Snow Village, 08 Glacier Bridge)
  const east = buildIceLocationsEast(mats, interactables, boxColliders, circleColliders);
  group.add(east.group);

  // 3b. Mountain Ski Lift System (Lower & Upper Terminals, Towers, Cables & Moving Gondolas)
  const skiLiftInfra = buildIceSkiLiftInfrastructure();
  group.add(skiLiftInfra.group);

  // 3c. Streamed Outer Alpine Valleys, Ice Caves & Snowmobile Highway Loop
  const openWorldExp = buildOpenWorldExpansion('ice_land');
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

  // 4. Unified 2D A* NavGrid spanning all 10 locations, bridges, staircases & Frozen Lake
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -92,
    maxX: 92,
    minZ: -70,
    maxZ: 72,
    cellSize: 1.25,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleIceWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(-62, 2.4, 56);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();

  let vistaView: { origin: THREE.Vector3; lookAt: THREE.Vector3; yawOffset: number; pitchOffset: number } | null = null;
  let activeModal: IceModalKind = null;
  const discoveredCrystals = new Set<string>();
  const TOTAL_CRYSTALS = 4;

  let nearestInteractable: IceInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: IceInteractable | null = null;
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

  // Camera state (Follow + Complete Ice Land Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 7.2;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_ICE_TARGET = new THREE.Vector3(0, 8, 2);
  const FULL_ICE_DIST = 204;
  const FULL_ICE_PITCH = 0.84;
  const FULL_ICE_YAW = 0.04;
  const aerialTarget = FULL_ICE_TARGET.clone();
  let aerialDist = FULL_ICE_DIST;
  let aerialPitch = FULL_ICE_PITCH;
  let aerialYaw = FULL_ICE_YAW;
  let selectedAerialDest: IceLandSpawnLocation | null = null;

  const aerialMarkers: IceAerialMarker[] = ICE_LAND_ZONES.map((z) => ({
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
    const wy = sampleIceWalkableY(playerPos.x, playerPos.z);
    if (wy !== null) playerPos.y = wy;
    if (activeAvatar) {
      activeAvatar.setMode('idle');
      activeAvatar.root.position.copy(playerPos);
    }
  };

  const executeInteractable = (target: IceInteractable): boolean => {
    clearAutoWalk();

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

    if (target.kind === 'sculpture_inspect') {
      activeModal = 'sculpture_inspect';
      return true;
    }

    if (target.kind === 'ice_crystal') {
      discoveredCrystals.add(target.id);
      activeModal = 'ice_crystal';
      showNavFeedback(`💎 Frost Crystal Attuned (${discoveredCrystals.size}/${TOTAL_CRYSTALS})`, 3.0);
      return true;
    }

    if (target.kind === 'viewpoint_vista' && target.viewOrigin && target.viewLookAt) {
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
    if (isSeated) standUp();
    vistaView = null;
    activeModal = null;
    if (cameraMode === 'aerial') {
      cameraMode = 'follow';
    }

    const waypoints = navGrid.findPath(playerPos.x, playerPos.z, tx, tz);
    if (!waypoints || waypoints.length === 0) {
      showNavFeedback('❄️ That area is blocked by cliffs or open water', 2.2);
      return false;
    }

    activePath = waypoints;
    pendingInteractable = null;
    autoWalkLabel = label;
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;

    const last = activePath[activePath.length - 1];
    const destY = sampleIceWalkableY(last.x, last.z) ?? playerPos.y;
    destMarker.show(last.x, destY, last.z, 'move');
    if (label) showNavFeedback(`🚶 Walking to ${label}…`, 2.6);
    return true;
  };

  const walkToDestination = (destId: IceLandSpawnLocation): boolean => {
    const zDef = ICE_LAND_ZONE_BY_ID.get(destId);
    if (!zDef) return false;
    return walkToPoint(zDef.walkX, zDef.walkZ, zDef.label);
  };

  const focusAerialDestination = (destId: IceLandSpawnLocation) => {
    const zDef = ICE_LAND_ZONE_BY_ID.get(destId);
    if (!zDef) return;
    selectedAerialDest = destId;
    aerialTarget.set(zDef.aerialX, zDef.aerialY, zDef.aerialZ);
    aerialDist = zDef.aerialFocusDist;
    aerialPitch = 0.72;
  };

  const resetAerialView = () => {
    selectedAerialDest = null;
    aerialTarget.copy(FULL_ICE_TARGET);
    aerialDist = FULL_ICE_DIST;
    aerialPitch = FULL_ICE_PITCH;
    aerialYaw = FULL_ICE_YAW;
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
      if (!activeModal && !vistaView) {
        toggleCameraMode();
      }
      return;
    }

    if (code === 'Escape') {
      if (activeModal) {
        activeModal = null;
      } else if (vistaView) {
        vistaView = null;
      } else if (cameraMode === 'aerial') {
        setCameraMode('follow');
      } else if (isSeated) {
        standUp();
      }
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
    const targetLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.45, playerPos.z);
    const horiz = Math.cos(camPitch) * camDist;
    const idealPos = new THREE.Vector3(
      playerPos.x + Math.sin(camYaw) * horiz,
      playerPos.y + 1.45 + Math.sin(camPitch) * camDist,
      playerPos.z + Math.cos(camYaw) * horiz
    );
    const gY = sampleIceWalkableY(idealPos.x, idealPos.z);
    if (gY !== null && idealPos.y < gY + 1.2) idealPos.y = gY + 1.2;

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
    for (let i = 0; i < ICE_LAND_ZONES.length; i++) {
      const z = ICE_LAND_ZONES[i];
      const m = aerialMarkers[i];
      tmpProj.set(z.aerialX, z.aerialY + 2.6, z.aerialZ).project(camera);
      m.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
      m.screenX = (tmpProj.x + 1) * 0.5;
      m.screenY = (1 - tmpProj.y) * 0.5;
    }
    tmpProj.set(playerPos.x, playerPos.y + 2.4, playerPos.z).project(camera);
    aerialPlayerPin.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
    aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
    aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
  };

  return {
    group,

    onEnter(avatar, camera, spawnLocation = 'snowfall_arrival_village') {
      isActive = true;
      activeAvatar = avatar;
      isSeated = false;
      seatedLabel = '';
      vistaView = null;
      activeModal = null;
      cameraMode = 'follow';
      clearAutoWalk();
      keys.clear();

      const zDef = ICE_LAND_ZONE_BY_ID.get(spawnLocation) ?? ICE_LAND_ZONES[0];
      const wy = sampleIceWalkableY(zDef.spawnX, zDef.spawnZ) ?? 2.4;
      playerPos.set(zDef.spawnX, wy, zDef.spawnZ);
      playerRotY = zDef.spawnRotY;
      camYaw = zDef.camYaw;
      camPitch = 0.24;
      camDist = 7.2;

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('idle');

      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      syncFollowCamera(camera, true);

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
    },

    onExit() {
      isActive = false;
      activeAvatar = null;
      clearAutoWalk();
      keys.clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },

    update(dt, elapsed, avatar, camera) {
      terrain.update(elapsed);
      west.update(elapsed);
      east.update(elapsed);
      skiLiftInfra.update(dt, elapsed);
      destMarker.update(dt, elapsed);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // 1. Aurora Panorama Vista Mode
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

      // 3. Player Movement (WASD / Touch + A* Tap-to-Move Auto-Walk)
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

        const speed = isRunning ? 8.2 : 5.4;
        const stepX = playerPos.x + wx * speed * dt;
        const stepZ = playerPos.z + wz * speed * dt;
        const col = resolveCollisions(stepX, stepZ);
        const wy = sampleIceWalkableY(col.x, col.z);
        if (wy !== null && Math.abs(wy - playerPos.y) <= 2.4) {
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

        if (dist < 0.65) {
          activePath.shift();
          if (activePath.length === 0) {
            destMarker.hide();
            const pending = pendingInteractable;
            pendingInteractable = null;
            autoWalkLabel = '';
            if (pending) executeInteractable(pending);
          }
        } else {
          const speed = activePath.length > 6 ? 7.4 : 5.6;
          const step = Math.min(dist, speed * dt);
          const nx = playerPos.x + (dx / dist) * step;
          const nz = playerPos.z + (dz / dist) * step;
          const col = resolveCollisions(nx, nz);
          const wy = sampleIceWalkableY(col.x, col.z);
          if (wy !== null) {
            playerPos.set(col.x, wy, col.z);
            smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, speed, 0.25);
          }
          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, dt * 12);

          // Stuck-prevention safeguard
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

      // 4. Avatar Animation, Grounded Contact Shadow & Crisp Footstep Audio
      if (!isSeated) {
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.y = playerRotY;
        if (smoothMoveSpeed > 0.35) {
          avatar.setMode('walk');
          footstepTimer += dt * (smoothMoveSpeed > 6.5 ? 1.35 : 1.0);
          if (footstepTimer >= 0.42) {
            footstepTimer = 0;
            footstepHook?.('stone');
          }
        } else {
          avatar.setMode('idle');
        }
      }
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      contactShadow.visible = !isSeated;

      // 5. Nearest Interactable Detection
      let best: IceInteractable | null = null;
      let bestD = Infinity;
      for (const it of interactables) {
        const d = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
        if (d <= it.radius && d < bestD) {
          bestD = d;
          best = it;
        }
      }
      nearestInteractable = best;

      // 6. Follow Camera Update
      syncFollowCamera(camera, false);
    },

    getHUDState(): IceLandHUDState {
      const zInfo = getIceLandZoneInfo(playerPos.x, playerPos.z);
      return {
        locationTitle: zInfo.title,
        zoneName: zInfo.zoneName,
        elevationMeters: Math.max(0, playerPos.y),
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
        isViewingVista: vistaView !== null,
        activeModal,
        crystalsDiscovered: discoveredCrystals.size,
        totalCrystals: TOTAL_CRYSTALS,
        playerPos: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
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

    triggerInteract(): boolean {
      if (vistaView) {
        vistaView = null;
        return true;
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
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, 0.08, 0.72);
    },

    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.08, 36, 235);
        return;
      }
      camDist = THREE.MathUtils.clamp(camDist + delta * 0.006, 3.6, 15.0);
    },

    setCameraMode,
    toggleCameraMode,
    resetAerialView,
    focusAerialDestination,
    walkToDestination,

    handleTap(clientX, clientY, camera, rect): boolean {
      if (activeModal || vistaView || cameraMode === 'aerial') return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);
      const hits = tapRaycaster.intersectObjects(allWalkTargets, false);
      if (hits.length === 0) return false;

      const hitPt = hits[0].point;

      // Check if user tapped near an interactable (bench, signboard, Pegasus sculpture, crystal, vista)
      for (const it of interactables) {
        if (Math.hypot(hitPt.x - it.position.x, hitPt.z - it.position.z) <= Math.max(2.2, it.radius * 0.85)) {
          universalInteraction.open({
            id: it.id,
            title: it.label,
            subtitle: 'Ice Land · Confirm to walk over and interact',
            categoryIcon: '❄️',
            options: [
              {
                id: 'confirm',
                label: it.actionVerb || 'Interact',
                icon: '✨',
                primary: true,
                onConfirm: () => {
                  const distNow = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
                  if (distNow <= it.radius) {
                    executeInteractable(it);
                  } else {
                    const ok = walkToPoint(it.position.x, it.position.z, it.label);
                    if (ok) pendingInteractable = it;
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

    walkToPoint(x, z): boolean {
      return walkToPoint(x, z);
    },

    teleportPlayer(x, z, rotY) {
      clearAutoWalk();
      if (isSeated) standUp();
      vistaView = null;
      const wy = sampleIceWalkableY(x, z) ?? playerPos.y;
      playerPos.set(x, wy, z);
      if (rotY !== undefined) playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.y = playerRotY;
      }
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
    },

    interactWithId(id): boolean {
      const target = interactables.find((i) => i.id === id);
      if (!target) return false;
      return executeInteractable(target);
    },

    setFootstepHook(fn) {
      footstepHook = fn;
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      skiLiftInfra.dispose();
      mats.dispose();
    },
  };
}
