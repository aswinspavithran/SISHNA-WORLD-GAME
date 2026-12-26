import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { createGlobalCompanionController } from '../../globalCompanion';
import type { GlobalCompanionId } from '../../companionState';
import type { CompanionCommand, CompanionMode } from '../aswins_surprise/campusTypes';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildGrandNightBazaarWorld } from './grandNightBazaarBuilder';
import { buildMoonlitCastleWorld } from './moonlitCastleBuilder';
import { createRealmMaterialPalette } from './realmMaterials';
import {
  FINAL_REALMS_BY_ID,
  type BuiltRealmWorld,
  type FinalRealmHUDState,
  type FinalRealmId,
  type FinalRealmTextures,
  type RealmAerialMarker,
  type RealmBoxCollider,
  type RealmCircleCollider,
  type RealmInteractable,
  type RealmModalKind,
} from './realmTypes';
import { buildRoyalGardenWorld } from './royalGardenBuilder';
import { buildStarlightBeachWorld } from './starlightBeachBuilder';

export interface FinalRealmPlayableHandle {
  realmId: FinalRealmId;
  group: THREE.Group;
  onEnter(avatar: SishnaAvatar, camera: THREE.PerspectiveCamera, initialSubId?: string): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): FinalRealmHUDState;
  triggerInteract(): boolean;
  interactWithId(id: string): boolean;
  setActiveModal(modal: RealmModalKind): void;
  orderDish(dishName: string): void;
  inspectMarketItem(itemName: string): void;
  exitSpecialActivity(): void;
  setActiveGlobalCompanion(id: GlobalCompanionId): void;
  cycleCompanionMode(): CompanionMode;
  issueCompanionCommand(cmd: CompanionCommand): CompanionMode;
  selectCompanionDialogueTopic(topicIndex: number): void;
  closeCompanionDialogue(): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(zoneId: string): void;
  walkToDestination(zoneId: string): boolean;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  walkToPoint(x: number, z: number): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  setFootstepHook(fn: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void): void;
  setCompanionExternalControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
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

export function buildFinalRealmPlayableScene(
  realmId: FinalRealmId,
  textures: FinalRealmTextures
): FinalRealmPlayableHandle {
  const config = FINAL_REALMS_BY_ID[realmId];
  const group = new THREE.Group();
  group.name = `FinalRealmPlayable_${realmId}`;

  const mats = createRealmMaterialPalette(textures);
  const interactables: RealmInteractable[] = [];
  const boxColliders: RealmBoxCollider[] = [];
  const circleColliders: RealmCircleCollider[] = [];

  const world: BuiltRealmWorld =
    realmId === 'starlight_beach'
      ? buildStarlightBeachWorld(mats, interactables, boxColliders, circleColliders)
      : realmId === 'moonlit_castle'
        ? buildMoonlitCastleWorld(mats, interactables, boxColliders, circleColliders)
        : realmId === 'royal_garden'
          ? buildRoyalGardenWorld(mats, interactables, boxColliders, circleColliders)
          : buildGrandNightBazaarWorld(mats, interactables, boxColliders, circleColliders);
  group.add(world.group);

  const companion = createGlobalCompanionController();
  let companionExternallyControlled = false;
  group.add(companion.root);

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  const interactTargets: THREE.Object3D[] = [];
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.userData.realmInteractId) {
      interactTargets.push(obj);
    }
  });

  const PLAYER_RADIUS = 0.44;
  const navGrid = new HarbourNavGrid({
    minX: world.navBounds.minX,
    maxX: world.navBounds.maxX,
    minZ: world.navBounds.minZ,
    maxZ: world.navBounds.maxZ,
    cellSize: 1.0,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: world.sampleWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const defaultZone = config.zones[0];
  const playerPos = new THREE.Vector3(defaultZone.spawnX, 2, defaultZone.spawnZ);
  let playerRotY = defaultZone.spawnRotY;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  const seatExitPos = new THREE.Vector3();
  let activeRide: null | 'ferris_ride' | 'boat_ride' = null;
  let rideLabel = '';
  const rideExitPos = new THREE.Vector3();
  let isDancing = false;
  let activeVista: { origin: THREE.Vector3; lookAt: THREE.Vector3; label: string; yawOff: number; pitchOff: number } | null = null;

  let activeModal: RealmModalKind = null;
  let activeMarketCategory = 'jewellery';
  let lanternsReleased = 0;
  let lastOrderLabel = '';
  let nearestInteractable: RealmInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: RealmInteractable | null = null;
  let autoWalkLabel = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;
  let stuckTimer = 0;
  let stuckAnchorX = 0;
  let stuckAnchorZ = 0;

  // Movement input
  const keys = new Set<string>();
  let touchMoveX = 0;
  let touchMoveZ = 0;
  let touchRun = false;

  // Camera state (Follow + Complete World Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = defaultZone.camYaw;
  let camPitch = 0.24;
  let camDist = 6.4;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_TARGET = new THREE.Vector3(...config.aerialTarget);
  const aerialTarget = FULL_TARGET.clone();
  let aerialDist = config.aerialDist;
  let aerialPitch = config.aerialPitch;
  let aerialYaw = config.aerialYaw;
  let selectedAerialDest: string | null = null;

  const aerialMarkers: RealmAerialMarker[] = config.zones.map((z) => ({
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

  const showNavFeedback = (msg: string, duration = 2.8) => {
    navFeedback = msg;
    navFeedbackTimer = duration;
  };

  const clearAutoWalk = () => {
    activePath = [];
    pendingInteractable = null;
    autoWalkLabel = '';
    stuckTimer = 0;
    destMarker.hide();
  };

  const isPositionBlocked = (x: number, z: number, radius = PLAYER_RADIUS): boolean => {
    if (world.sampleWalkableY(x, z) === null) return true;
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
    step: number
  ): { x: number; z: number; moved: boolean } => {
    const nx = curX + dirX * step;
    const nz = curZ + dirZ * step;
    if (!isPositionBlocked(nx, nz)) return { x: nx, z: nz, moved: true };
    if (!isPositionBlocked(nx, curZ)) return { x: nx, z: curZ, moved: true };
    if (!isPositionBlocked(curX, nz)) return { x: curX, z: nz, moved: true };
    return { x: curX, z: curZ, moved: false };
  };

  const exitSpecialActivity = () => {
    if (isSeated) {
      isSeated = false;
      seatedLabel = '';
      playerPos.copy(seatExitPos);
      const wy = world.sampleWalkableY(playerPos.x, playerPos.z);
      if (wy !== null) playerPos.y = wy;
    }
    if (activeRide) {
      activeRide = null;
      rideLabel = '';
      playerPos.copy(rideExitPos);
      const wy = world.sampleWalkableY(playerPos.x, playerPos.z);
      if (wy !== null) playerPos.y = wy;
      camDist = 6.4;
      camPitch = 0.24;
    }
    if (isDancing) {
      isDancing = false;
    }
    if (activeVista) {
      activeVista = null;
    }
    if (activeAvatar) {
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.setMode('idle');
    }
  };

  const executeInteraction = (target: RealmInteractable): boolean => {
    clearAutoWalk();
    if (target.kind === 'sit' && target.seatPosition) {
      exitSpecialActivity();
      isSeated = true;
      seatedLabel = target.label;
      playerPos.copy(target.seatPosition);
      playerRotY = target.seatRotationY ?? playerRotY;
      seatExitPos.copy(target.exitPosition ?? target.position);
      showNavFeedback(`Seated at ${target.label} · Press E or Move to Stand`);
      return true;
    }
    if (target.kind === 'ferris_ride' || target.kind === 'boat_ride') {
      exitSpecialActivity();
      activeRide = target.kind;
      rideLabel = target.label;
      rideExitPos.copy(target.exitPosition ?? target.position);
      camDist = target.kind === 'ferris_ride' ? 10.5 : 8.5;
      camPitch = 0.2;
      showNavFeedback(`Enjoying ${target.label}! Drag to look around · Press E to Exit`);
      return true;
    }
    if (target.kind === 'dance_stage') {
      exitSpecialActivity();
      isDancing = true;
      showNavFeedback(`Sishna is dancing at ${target.label}! · Move or Press E to Stop`);
      return true;
    }
    if (target.kind === 'lantern_release') {
      lanternsReleased += 1;
      world.releaseLantern?.(playerPos.x, playerPos.y, playerPos.z);
      showNavFeedback(`✨ Released Sky Lantern #${lanternsReleased} into the night sky!`);
      return true;
    }
    if (target.kind === 'viewpoint_vista' && target.viewOrigin && target.viewLookAt) {
      exitSpecialActivity();
      activeVista = {
        origin: target.viewOrigin.clone(),
        lookAt: target.viewLookAt.clone(),
        label: target.label,
        yawOff: 0,
        pitchOff: 0,
      };
      showNavFeedback(`Gazing from ${target.label} · Drag to look around · E / Esc to Exit`);
      return true;
    }
    if (target.kind === 'dine') {
      activeModal = 'dine';
      return true;
    }
    if (target.kind === 'market_browse') {
      activeMarketCategory = target.marketCategory ?? 'jewellery';
      activeModal = 'market_browse';
      return true;
    }
    if (target.kind === 'info_sign') {
      activeModal = 'info_sign';
      return true;
    }
    return false;
  };

  const walkToPoint = (tx: number, tz: number, label = ''): boolean => {
    if (activeModal) return false;
    if (isSeated || activeRide || isDancing || activeVista) exitSpecialActivity();
    const path = navGrid.findPath(playerPos.x, playerPos.z, tx, tz);
    if (!path || path.length === 0) {
      showNavFeedback('Could not reach that spot — try tapping an open path!');
      return false;
    }
    activePath = path;
    pendingInteractable = null;
    autoWalkLabel = label;
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;
    const endPt = path[path.length - 1];
    const gy = world.sampleWalkableY(endPt.x, endPt.z) ?? playerPos.y;
    destMarker.show(endPt.x, gy, endPt.z, 'move');
    if (label) showNavFeedback(`Walking to ${label}…`, 2.2);
    return true;
  };

  const walkToInteractable = (target: RealmInteractable): boolean => {
    const dist = Math.hypot(playerPos.x - target.position.x, playerPos.z - target.position.z);
    if (dist <= target.radius) {
      return executeInteraction(target);
    }
    const ok = walkToPoint(target.position.x, target.position.z, target.label);
    if (ok) pendingInteractable = target;
    return ok;
  };

  const setCameraMode = (mode: 'follow' | 'aerial') => {
    cameraMode = mode;
    if (mode === 'aerial') {
      selectedAerialDest = null;
    }
  };

  const toggleCameraMode = (): 'follow' | 'aerial' => {
    setCameraMode(cameraMode === 'follow' ? 'aerial' : 'follow');
    return cameraMode;
  };

  const resetAerialView = () => {
    aerialTarget.copy(FULL_TARGET);
    aerialDist = config.aerialDist;
    aerialPitch = config.aerialPitch;
    aerialYaw = config.aerialYaw;
    selectedAerialDest = null;
  };

  const focusAerialDestination = (zoneId: string) => {
    const zDef = config.zones.find((z) => z.id === zoneId);
    if (!zDef) return;
    selectedAerialDest = zDef.id;
    aerialTarget.set(zDef.aerialX, zDef.aerialY * 0.4, zDef.aerialZ);
    aerialDist = zDef.aerialFocusDist;
    aerialPitch = 0.78;
  };

  const walkToDestination = (zoneId: string): boolean => {
    const zDef = config.zones.find((z) => z.id === zoneId);
    if (!zDef) return false;
    cameraMode = 'follow';
    selectedAerialDest = null;
    return walkToPoint(zDef.walkX, zDef.walkZ, zDef.label);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const code = e.code;
    keys.add(code);
    if (code === 'KeyV' && !activeModal && !activeVista) {
      toggleCameraMode();
      return;
    }
    if (code === 'KeyC' && !activeModal && !activeVista) {
      const m = companion.cycleMode(playerPos, playerRotY);
      showNavFeedback(
        m === 'follow'
          ? '🤝 Aswin joined your journey!'
          : m === 'wait'
            ? '⏳ Aswin is waiting here.'
            : '👋 Aswin stepped aside.'
      );
      return;
    }
    if (code === 'Escape') {
      if (activeModal) {
        activeModal = null;
      } else if (activeVista || activeRide || isSeated || isDancing) {
        exitSpecialActivity();
      } else if (cameraMode === 'aerial') {
        cameraMode = 'follow';
      }
      return;
    }
    if (code === 'KeyE' && !activeModal) {
      if (activeVista || activeRide || isSeated || isDancing) {
        exitSpecialActivity();
      } else if (nearestInteractable) {
        executeInteraction(nearestInteractable);
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onEnter = (avatar: SishnaAvatar, camera: THREE.PerspectiveCamera, initialSubId?: string) => {
    isActive = true;
    activeAvatar = avatar;
    keys.clear();
    clearAutoWalk();
    exitSpecialActivity();
    activeModal = null;
    cameraMode = 'follow';
    selectedAerialDest = null;
    companion.setMode('off');

    const zDef = config.zones.find((z) => z.id === initialSubId) ?? config.zones[0];
    const wy = world.sampleWalkableY(zDef.spawnX, zDef.spawnZ) ?? 2.0;
    playerPos.set(zDef.spawnX, wy, zDef.spawnZ);
    playerRotY = zDef.spawnRotY;
    camYaw = zDef.camYaw;
    camPitch = 0.24;
    camDist = 6.4;

    avatar.root.position.copy(playerPos);
    avatar.root.rotation.set(0, playerRotY, 0);
    avatar.setMode('idle');

    const cx = playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const cy = playerPos.y + 1.55 + Math.sin(camPitch) * camDist;
    const cz = playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camCurrentPos.set(cx, cy, cz);
    camCurrentLook.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  };

  const onExit = () => {
    isActive = false;
    keys.clear();
    clearAutoWalk();
    exitSpecialActivity();
    companion.setMode('off');
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };

  const update = (dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera) => {
    world.update(dt, elapsed);
    destMarker.update(dt, elapsed);

    if (navFeedbackTimer > 0) {
      navFeedbackTimer -= dt;
      if (navFeedbackTimer <= 0) navFeedback = '';
    }

    // Active ride attachment (Ferris wheel / Sailboat / Rowboat)
    if (activeRide && world.getRideTransform) {
      const { rotY } = world.getRideTransform(activeRide, elapsed, tmpRidePos);
      playerPos.copy(tmpRidePos);
      playerRotY = rotY;
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('sit_chair');
      contactShadow.visible = false;
    } else if (isSeated) {
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('sit_chair');
      contactShadow.visible = false;
    } else if (isDancing) {
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('dance');
      contactShadow.visible = true;
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
    } else {
      // Manual WASD / Arrow / Touch input
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
      const isRun = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');

      if (cameraMode === 'aerial') {
        // Pan aerial camera with WASD
        const panSpeed = aerialDist * 0.48 * dt;
        const sinY = Math.sin(aerialYaw);
        const cosY = Math.cos(aerialYaw);
        aerialTarget.x += (inX * cosY + inZ * sinY) * panSpeed;
        aerialTarget.z += (-inX * sinY + inZ * cosY) * panSpeed;
        aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x, world.navBounds.minX, world.navBounds.maxX);
        aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z, world.navBounds.minZ, world.navBounds.maxZ);
        smoothMoveSpeed = 0;
      } else if (!activeModal && !activeVista) {
        const hasManual = Math.hypot(inX, inZ) > 0.08;
        if (hasManual) {
          clearAutoWalk();
          const len = Math.hypot(inX, inZ);
          inX /= len;
          inZ /= len;
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          const worldDx = inX * cosY + inZ * sinY;
          const worldDz = -inX * sinY + inZ * cosY;
          const speed = isRun ? 7.4 : 4.6;
          const moved = tryMoveWithSlide(playerPos.x, playerPos.z, worldDx, worldDz, speed * dt);
          playerPos.x = moved.x;
          playerPos.z = moved.z;
          const wy = world.sampleWalkableY(playerPos.x, playerPos.z);
          if (wy !== null) playerPos.y = THREE.MathUtils.lerp(playerPos.y, wy, Math.min(1, dt * 14));
          const targetRot = Math.atan2(worldDx, worldDz);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, dt * 11);
          smoothMoveSpeed = moved.moved ? speed : 0;
        } else if (activePath.length > 0) {
          const wp = activePath[0];
          const dx = wp.x - playerPos.x;
          const dz = wp.z - playerPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.55) {
            activePath.shift();
            if (activePath.length === 0) {
              const pend = pendingInteractable;
              clearAutoWalk();
              if (pend) executeInteraction(pend);
            }
          } else {
            const speed = 5.4;
            const dirX = dx / dist;
            const dirZ = dz / dist;
            const moved = tryMoveWithSlide(playerPos.x, playerPos.z, dirX, dirZ, Math.min(dist, speed * dt));
            playerPos.x = moved.x;
            playerPos.z = moved.z;
            const wy = world.sampleWalkableY(playerPos.x, playerPos.z);
            if (wy !== null) playerPos.y = THREE.MathUtils.lerp(playerPos.y, wy, Math.min(1, dt * 14));
            const targetRot = Math.atan2(dirX, dirZ);
            let diff = targetRot - playerRotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            playerRotY += diff * Math.min(1, dt * 10);
            smoothMoveSpeed = moved.moved ? speed : 0;

            stuckTimer += dt;
            if (stuckTimer > 1.2) {
              if (Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ) < 0.35) {
                clearAutoWalk();
              } else {
                stuckAnchorX = playerPos.x;
                stuckAnchorZ = playerPos.z;
                stuckTimer = 0;
              }
            }
          }
        } else {
          smoothMoveSpeed = 0;
        }
      } else {
        smoothMoveSpeed = 0;
      }

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode(smoothMoveSpeed > 0.35 ? 'walk' : 'idle');
      contactShadow.visible = true;
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);

      if (smoothMoveSpeed > 0.35 && footstepHook) {
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          footstepHook(world.getSurfaceType(playerPos.x, playerPos.z));
          footstepTimer = smoothMoveSpeed > 5.8 ? 0.3 : 0.44;
        }
      }
    }

    // Update optional Aswin/Sahishna companion
    if (!companionExternallyControlled) {
      companion.update(dt, elapsed, playerPos, playerRotY, isSeated, world.sampleWalkableY);
    }

    // Find nearest interactable
    nearestInteractable = null;
    let bestDist = Infinity;
    for (const item of interactables) {
      const d = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        nearestInteractable = item;
      }
    }

    // Update Camera
    if (activeVista) {
      const lookDir = activeVista.lookAt.clone().sub(activeVista.origin);
      const dist = lookDir.length();
      const baseYaw = Math.atan2(lookDir.x, lookDir.z) + activeVista.yawOff;
      const basePitch = Math.asin(THREE.MathUtils.clamp(lookDir.y / dist, -0.7, 0.7)) + activeVista.pitchOff;
      const clampedPitch = THREE.MathUtils.clamp(basePitch, -0.45, 0.55);
      const targetLook = activeVista.origin.clone().add(
        new THREE.Vector3(
          Math.sin(baseYaw) * Math.cos(clampedPitch) * dist,
          Math.sin(clampedPitch) * dist,
          Math.cos(baseYaw) * Math.cos(clampedPitch) * dist
        )
      );
      camCurrentPos.lerp(activeVista.origin, Math.min(1, dt * 5));
      camCurrentLook.lerp(targetLook, Math.min(1, dt * 6));
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    } else if (cameraMode === 'aerial') {
      const goalPos = new THREE.Vector3(
        aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist,
        aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
        aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist
      );
      camCurrentPos.lerp(goalPos, Math.min(1, dt * 6));
      camCurrentLook.lerp(aerialTarget, Math.min(1, dt * 6));
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      // Project all 10 destination markers & Sishna pin
      for (const m of aerialMarkers) {
        const zDef = config.zones.find((z) => z.id === m.id);
        tmpProj.set(m.worldX, (zDef?.aerialY ?? 6) + 1.5, m.worldZ).project(camera);
        m.visible = tmpProj.z < 1 && tmpProj.x > -1.05 && tmpProj.x < 1.05 && tmpProj.y > -1.05 && tmpProj.y < 1.05;
        m.screenX = (tmpProj.x + 1) * 0.5;
        m.screenY = (1 - tmpProj.y) * 0.5;
      }
      tmpProj.set(playerPos.x, playerPos.y + 2.4, playerPos.z).project(camera);
      aerialPlayerPin.visible = tmpProj.z < 1;
      aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
      aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
    } else {
      const goalPos = new THREE.Vector3(
        playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        playerPos.y + 1.55 + Math.sin(camPitch) * camDist,
        playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      const goalLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
      camCurrentPos.lerp(goalPos, Math.min(1, dt * 8.5));
      camCurrentLook.lerp(goalLook, Math.min(1, dt * 9.5));
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    }
  };

  const handleTap = (
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect
  ): boolean => {
    if (activeModal || activeVista || cameraMode === 'aerial') return false;
    tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    tapRaycaster.setFromCamera(tapNdc, camera);

    const iHits = tapRaycaster.intersectObjects(interactTargets, false);
    if (iHits.length > 0) {
      const id = iHits[0].object.userData.realmInteractId as string;
      const target = interactables.find((it) => it.id === id);
      if (target) return walkToInteractable(target);
    }

    const groundHits = tapRaycaster.intersectObjects(world.group.children, true);
    for (const h of groundHits) {
      if (world.sampleWalkableY(h.point.x, h.point.z) !== null) {
        return walkToPoint(h.point.x, h.point.z);
      }
    }
    return false;
  };

  return {
    realmId,
    group,
    onEnter,
    onExit,
    update,
    getHUDState(): FinalRealmHUDState {
      const zInfo = world.getZoneInfo(playerPos.x, playerPos.z);
      return {
        realmId,
        realmName: config.name,
        accentHex: config.accentHex,
        accentRgba: config.accentRgba,
        icon: config.icon,
        locationTitle: zInfo.locationTitle,
        zoneName: zInfo.zoneName,
        elevationMeters: playerPos.y,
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
        rideLabel,
        isDancing,
        isViewingVista: Boolean(activeVista),
        vistaLabel: activeVista?.label ?? '',
        activeModal,
        activeMarketCategory,
        lanternsReleased,
        lastOrderLabel,
        companionMode: companion.getMode(),
        companionStatusLabel: companion.getStatusLabel(),
        companionDialogue: companion.getDialogueState(),
        playerPos: {
          x: Number(playerPos.x.toFixed(2)),
          y: Number(playerPos.y.toFixed(2)),
          z: Number(playerPos.z.toFixed(2)),
        },
        isRunning: smoothMoveSpeed > 5.8,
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
      if (activeVista || activeRide || isSeated || isDancing) {
        exitSpecialActivity();
        return true;
      }
      if (nearestInteractable) return executeInteraction(nearestInteractable);
      return false;
    },
    interactWithId(id: string): boolean {
      const item = interactables.find((it) => it.id === id);
      if (!item) return false;
      return executeInteraction(item);
    },
    setActiveModal(modal: RealmModalKind) {
      activeModal = modal;
    },
    orderDish(dishName: string) {
      lastOrderLabel = dishName;
      activeModal = null;
      showNavFeedback(`🍽️ Ordered ${dishName}! Enjoy your meal by the view.`);
    },
    inspectMarketItem(itemName: string) {
      lastOrderLabel = itemName;
      showNavFeedback(`✨ Admired ${itemName} at ${config.name}!`);
    },
    exitSpecialActivity,
    setActiveGlobalCompanion(id: GlobalCompanionId) {
      companion.setActiveCompanion(id, playerPos, playerRotY);
    },
    cycleCompanionMode() {
      const m = companion.cycleMode(playerPos, playerRotY);
      const cname = companion.getActiveId() === 'sahishna' ? 'Sahishna' : 'Aswin';
      showNavFeedback(
        m === 'beside' || m === 'follow'
          ? `🤝 ${cname} joined your journey!`
          : m === 'wait'
            ? `⏳ ${cname} is waiting here.`
            : `👋 ${cname} stepped aside.`
      );
      return m;
    },
    issueCompanionCommand(cmd: CompanionCommand) {
      const zNow = world.getZoneInfo(playerPos.x, playerPos.z);
      const seatCandidates = interactables
        .filter((it) => it.kind === 'sit' && it.seatPosition)
        .map((it) => ({
          position: it.seatPosition!,
          rotationY: it.seatRotationY ?? 0,
          label: it.label,
        }));
      const res = companion.issueCommand(cmd, playerPos, playerRotY, world.sampleWalkableY, {
        locationId: realmId,
        locationName: config.name,
        navGrid,
        boxColliders,
        circleColliders,
        seatCandidates,
        currentZoneLabel: zNow.zoneName,
      });
      if (res.feedback) showNavFeedback(res.feedback);
      return res.mode;
    },
    selectCompanionDialogueTopic(topicIndex: number) {
      const zNow = world.getZoneInfo(playerPos.x, playerPos.z);
      companion.selectDialogueTopic(topicIndex, {
        locationId: realmId,
        locationName: config.name,
        currentZoneLabel: zNow.zoneName,
      });
    },
    closeCompanionDialogue() {
      companion.closeDialogue();
    },
    setMoveInput(x: number, z: number, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },
    adjustCameraOrbit(dx: number, dy: number) {
      if (activeVista) {
        activeVista.yawOff = THREE.MathUtils.clamp(activeVista.yawOff - dx * 0.004, -1.2, 1.2);
        activeVista.pitchOff = THREE.MathUtils.clamp(activeVista.pitchOff - dy * 0.003, -0.35, 0.35);
        return;
      }
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.006;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.005, 0.42, 1.32);
      } else {
        camYaw -= dx * 0.007;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.06, 0.72);
      }
    },
    adjustCameraZoom(delta: number) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.14, 34, 245);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.008, 3.2, 14.5);
      }
    },
    setCameraMode,
    toggleCameraMode,
    resetAerialView,
    focusAerialDestination,
    walkToDestination,
    handleTap,
    walkToPoint(x: number, z: number) {
      return walkToPoint(x, z);
    },
    teleportPlayer(x: number, z: number, rotY?: number) {
      clearAutoWalk();
      exitSpecialActivity();
      const wy = world.sampleWalkableY(x, z) ?? 2.0;
      playerPos.set(x, wy, z);
      if (typeof rotY === 'number') playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
      }
    },
    setFootstepHook(fn) {
      footstepHook = fn;
    },
    setCompanionExternalControl(id, controlled) {
      companionExternallyControlled = controlled;
      companion.setExternalControl(id, controlled);
    },
    dispose() {
      onExit();
      world.dispose();
      mats.dispose();
      companion.dispose();
    },
  };
}
