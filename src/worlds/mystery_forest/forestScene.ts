import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { buildForestLocationsEast } from './forestLocationsEast';
import { buildForestLocationsWest } from './forestLocationsWest';
import { createMysteryForestMaterials } from './forestMaterials';
import {
  buildMysteryForestTerrain,
  getMysteryForestZoneInfo,
  sampleForestWalkableY,
} from './forestTerrain';
import {
  MYSTERY_FOREST_ZONE_BY_ID,
  MYSTERY_FOREST_ZONES,
  type ForestAerialMarker,
  type ForestBoxCollider,
  type ForestCircleCollider,
  type ForestInteractable,
  type ForestModalKind,
  type MysteryForestHUDState,
  type MysteryForestPlayableTextures,
  type MysteryForestSpawnLocation,
} from './forestTypes';

export interface MysteryForestPlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: MysteryForestSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): MysteryForestHUDState;
  triggerInteract(): boolean;
  setActiveModal(modal: ForestModalKind): void;
  exitVista(): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: MysteryForestSpawnLocation): void;
  walkToDestination(destId: MysteryForestSpawnLocation): boolean;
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
        gl_FragColor = vec4(0.02, 0.04, 0.04, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildMysteryForestPlayableScene(
  textures: MysteryForestPlayableTextures
): MysteryForestPlayableHandle {
  const group = new THREE.Group();
  group.name = 'MysteryForestPlayableGroup';

  const mats = createMysteryForestMaterials(textures);
  const interactables: ForestInteractable[] = [];
  const boxColliders: ForestBoxCollider[] = [];
  const circleColliders: ForestCircleCollider[] = [];

  // 1. Continuous Multi-Level Terrain, Water Network, 10 Bridges, 6 Staircases & Instanced Foliage
  const terrain = buildMysteryForestTerrain(textures, mats, boxColliders, circleColliders);
  group.add(terrain.group);

  // 2. Locations 01–05 (Forest Entrance, Ancient Tree Sanctuary, Glowing Flower Garden, Hidden Waterfall, Wooden Cottage Village)
  const west = buildForestLocationsWest(mats, interactables, boxColliders, circleColliders);
  group.add(west.group);

  // 3. Locations 06–10 (Crystal Lake, Enchanted Bridge, Mushroom Valley, Secret Cave, Forest Viewpoint)
  const east = buildForestLocationsEast(mats, interactables, boxColliders, circleColliders);
  group.add(east.group);

  const allWalkTargets: THREE.Object3D[] = [
    ...terrain.walkTargets,
    ...west.walkTargets,
    ...east.walkTargets,
  ];

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // 4. Unified 2D A* NavGrid spanning all 10 locations, bridges, stairs & cave interior
  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: -88,
    maxX: 86,
    minZ: -68,
    maxZ: 70,
    cellSize: 1.25,
    agentRadius: PLAYER_RADIUS + 0.06,
    sampleWalkableY: sampleForestWalkableY,
    boxColliders,
    circleColliders,
  });

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(-56, 2.2, 55);
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();

  let vistaView: { origin: THREE.Vector3; lookAt: THREE.Vector3; yawOffset: number; pitchOffset: number } | null = null;
  let activeModal: ForestModalKind = null;
  const discoveredCrystals = new Set<string>();
  const TOTAL_CRYSTALS = 4;

  let nearestInteractable: ForestInteractable | null = null;

  // Tap-to-move A* state
  let activePath: NavWaypoint[] = [];
  let pendingInteractable: ForestInteractable | null = null;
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

  // Camera state (Follow + Complete Mystery Forest Aerial View)
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 6.8;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const FULL_FOREST_TARGET = new THREE.Vector3(0, 6, 0);
  const FULL_FOREST_DIST = 198;
  const FULL_FOREST_PITCH = 0.84;
  const FULL_FOREST_YAW = 0.04;
  const aerialTarget = FULL_FOREST_TARGET.clone();
  let aerialDist = FULL_FOREST_DIST;
  let aerialPitch = FULL_FOREST_PITCH;
  let aerialYaw = FULL_FOREST_YAW;
  let selectedAerialDest: MysteryForestSpawnLocation | null = null;

  const aerialMarkers: ForestAerialMarker[] = MYSTERY_FOREST_ZONES.map((z) => ({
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
      if (x + PLAYER_RADIUS > b.minX && x - PLAYER_RADIUS < b.maxX && z + PLAYER_RADIUS > b.minZ && z - PLAYER_RADIUS < b.maxZ) {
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
    const wy = sampleForestWalkableY(seatExitPos.x, seatExitPos.z);
    if (wy !== null) {
      playerPos.set(seatExitPos.x, wy, seatExitPos.z);
    }
    activeAvatar?.setMode('idle');
  };

  const executeInteraction = (it: ForestInteractable): boolean => {
    if (it.kind === 'sit' && it.seatPosition) {
      clearAutoWalk();
      isSeated = true;
      seatedLabel = it.label;
      if (it.exitPosition) seatExitPos.copy(it.exitPosition);
      else seatExitPos.copy(playerPos);
      playerPos.copy(it.seatPosition);
      playerRotY = it.seatRotationY ?? playerRotY;
      activeAvatar?.setMode('sit_chair');
      showNavFeedback(`Relaxing at ${it.label}`);
      return true;
    }

    if (it.kind === 'info_sign') {
      clearAutoWalk();
      activeModal = 'info_sign';
      return true;
    }

    if (it.kind === 'crystal_attune' || it.kind === 'cave_crystal') {
      clearAutoWalk();
      discoveredCrystals.add(it.id);
      activeModal = 'crystal_attune';
      showNavFeedback(`✨ Attuned: ${it.label} (${discoveredCrystals.size}/${TOTAL_CRYSTALS})`);
      return true;
    }

    if (it.kind === 'viewpoint_vista' && it.viewOrigin && it.viewLookAt) {
      clearAutoWalk();
      vistaView = {
        origin: it.viewOrigin.clone(),
        lookAt: it.viewLookAt.clone(),
        yawOffset: 0,
        pitchOffset: 0,
      };
      showNavFeedback('Gazing across Mystery Forest from the Sunset Summit');
      return true;
    }

    return false;
  };

  const walkToPointInternal = (gx: number, gz: number, label = ''): boolean => {
    if (isSeated) standUp();
    if (vistaView) vistaView = null;
    if (activeModal) activeModal = null;

    const path = navGrid.findPath(playerPos.x, playerPos.z, gx, gz, 4.5);
    if (!path || path.length === 0) {
      showNavFeedback('That spot is beyond the forest trail or in deep water');
      return false;
    }

    activePath = path;
    autoWalkLabel = label;
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;

    const last = path[path.length - 1];
    const destY = sampleForestWalkableY(last.x, last.z) ?? playerPos.y;
    destMarker.show(last.x, destY, last.z, 'move');
    if (label) showNavFeedback(`Walking to ${label}...`);
    return true;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;

    if (code === 'KeyV') {
      if (vistaView) {
        vistaView = null;
      } else {
        cameraMode = cameraMode === 'aerial' ? 'follow' : 'aerial';
        if (cameraMode === 'aerial') {
          selectedAerialDest = null;
          aerialTarget.copy(FULL_FOREST_TARGET);
          aerialDist = FULL_FOREST_DIST;
          aerialPitch = FULL_FOREST_PITCH;
          aerialYaw = FULL_FOREST_YAW;
        }
      }
      return;
    }

    if (code === 'Escape') {
      if (activeModal) {
        activeModal = null;
        return;
      }
      if (vistaView) {
        vistaView = null;
        return;
      }
      if (cameraMode === 'aerial') {
        cameraMode = 'follow';
        return;
      }
      if (isSeated) {
        standUp();
        return;
      }
    }

    if (code === 'KeyE') {
      if (vistaView) {
        vistaView = null;
        return;
      }
      if (isSeated) {
        standUp();
        return;
      }
      if (nearestInteractable) {
        executeInteraction(nearestInteractable);
      }
      return;
    }

    keys.add(code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    group,

    onEnter(avatar, camera, spawnLocation = 'forest_entrance') {
      isActive = true;
      activeAvatar = avatar;
      keys.clear();
      clearAutoWalk();
      isSeated = false;
      seatedLabel = '';
      vistaView = null;
      activeModal = null;
      cameraMode = 'follow';
      selectedAerialDest = null;

      const zDef = MYSTERY_FOREST_ZONE_BY_ID.get(spawnLocation) ?? MYSTERY_FOREST_ZONES[0];
      const wy = sampleForestWalkableY(zDef.spawnX, zDef.spawnZ) ?? 2.2;
      playerPos.set(zDef.spawnX, wy, zDef.spawnZ);
      playerRotY = zDef.spawnRotY;
      camYaw = zDef.camYaw;
      camPitch = 0.24;
      camDist = 6.8;

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMode('idle');

      const camOffX = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      const camOffY = Math.sin(camPitch) * camDist + 1.85;
      const camOffZ = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
      camCurrentPos.set(playerPos.x + camOffX, playerPos.y + camOffY, playerPos.z + camOffZ);
      camCurrentLook.set(playerPos.x, playerPos.y + 1.4, playerPos.z);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    },

    onExit() {
      isActive = false;
      keys.clear();
      clearAutoWalk();
      isSeated = false;
      vistaView = null;
      activeModal = null;
      cameraMode = 'follow';
    },

    update(dt, elapsed, avatar, camera) {
      if (!isActive) return;
      const safeDt = Math.min(dt, 0.05);

      terrain.update(elapsed);
      destMarker.update(safeDt, elapsed);

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - safeDt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // Keyboard movement input
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
      const isRunKey = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');

      const hasManualInput = Math.hypot(inX, inZ) > 0.08;

      if (cameraMode === 'aerial') {
        // Pan aerial camera with WASD
        if (hasManualInput) {
          const panSpeed = Math.max(24, aerialDist * 0.48) * safeDt;
          const sinY = Math.sin(aerialYaw);
          const cosY = Math.cos(aerialYaw);
          aerialTarget.x += (inX * cosY + inZ * sinY) * panSpeed;
          aerialTarget.z += (-inX * sinY + inZ * cosY) * panSpeed;
          aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x, -85, 85);
          aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z, -65, 65);
        }
      } else if (!vistaView && !activeModal) {
        if (hasManualInput) {
          clearAutoWalk();
          if (isSeated) standUp();

          const len = Math.hypot(inX, inZ);
          const nx = inX / len;
          const nz = inZ / len;
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          const worldDirX = nx * cosY + nz * sinY;
          const worldDirZ = -nx * sinY + nz * cosY;

          const targetSpeed = isRunKey ? 7.6 : 4.5;
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, targetSpeed, 1 - Math.exp(-10 * safeDt));

          const stepX = playerPos.x + worldDirX * smoothMoveSpeed * safeDt;
          const stepZ = playerPos.z + worldDirZ * smoothMoveSpeed * safeDt;
          const res = resolveCollisions(stepX, stepZ);
          const nextY = sampleForestWalkableY(res.x, res.z);
          if (nextY !== null && Math.abs(nextY - playerPos.y) < 3.2) {
            playerPos.x = res.x;
            playerPos.z = res.z;
            playerPos.y = THREE.MathUtils.lerp(playerPos.y, nextY, 1 - Math.exp(-16 * safeDt));
          }

          const targetRot = Math.atan2(worldDirX, worldDirZ);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, safeDt * 11);

          avatar.setMode('walk');
          footstepTimer += safeDt * (isRunKey ? 2.6 : 1.75);
          if (footstepTimer >= 1) {
            footstepTimer = 0;
            footstepHook?.(playerPos.y > 7.5 ? 'wood' : 'grass');
          }
        } else if (activePath.length > 0 && !isSeated) {
          // A* Tap-to-move auto-walk
          const wp = activePath[0];
          const dx = wp.x - playerPos.x;
          const dz = wp.z - playerPos.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.65) {
            activePath.shift();
            if (activePath.length === 0) {
              destMarker.hide();
              autoWalkLabel = '';
              if (pendingInteractable) {
                const target = pendingInteractable;
                pendingInteractable = null;
                executeInteraction(target);
              } else {
                avatar.setMode('idle');
              }
            }
          } else {
            const walkSpeed = 5.8;
            const vx = (dx / dist) * walkSpeed;
            const vz = (dz / dist) * walkSpeed;
            const candX = playerPos.x + vx * safeDt;
            const candZ = playerPos.z + vz * safeDt;
            const res = resolveCollisions(candX, candZ);
            const nextY = sampleForestWalkableY(res.x, res.z);
            if (nextY !== null) {
              playerPos.x = res.x;
              playerPos.z = res.z;
              playerPos.y = THREE.MathUtils.lerp(playerPos.y, nextY, 1 - Math.exp(-16 * safeDt));
            }

            const targetRot = Math.atan2(dx, dz);
            let diff = targetRot - playerRotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            playerRotY += diff * Math.min(1, safeDt * 10);

            avatar.setMode('walk');
            footstepTimer += safeDt * 2.0;
            if (footstepTimer >= 1) {
              footstepTimer = 0;
              footstepHook?.(playerPos.y > 7.5 ? 'wood' : 'grass');
            }

            stuckTimer += safeDt;
            if (stuckTimer > 1.4) {
              if (Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ) < 0.25) {
                clearAutoWalk();
                avatar.setMode('idle');
              } else {
                stuckTimer = 0;
                stuckAnchorX = playerPos.x;
                stuckAnchorZ = playerPos.z;
              }
            }
          }
        } else if (!isSeated) {
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, 1 - Math.exp(-12 * safeDt));
          avatar.setMode('idle');
        }
      }

      // Sync avatar transform & contact shadow
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      contactShadow.position.set(playerPos.x, playerPos.y + 0.03, playerPos.z);
      contactShadow.visible = !isSeated;

      // Nearest interactable scan
      nearestInteractable = null;
      let bestDist = Infinity;
      for (const it of interactables) {
        const d = Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z);
        const dy = Math.abs(playerPos.y - it.position.y);
        if (d <= it.radius && dy < 3.0 && d < bestDist) {
          bestDist = d;
          nearestInteractable = it;
        }
      }

      // Camera update
      if (vistaView) {
        const baseDir = vistaView.lookAt.clone().sub(vistaView.origin).normalize();
        const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), vistaView.yawOffset);
        baseDir.applyQuaternion(yawQ);
        baseDir.y = THREE.MathUtils.clamp(baseDir.y + vistaView.pitchOffset, -0.45, 0.35);
        const lookPt = vistaView.origin.clone().addScaledVector(baseDir, 40);
        camCurrentPos.lerp(vistaView.origin, 1 - Math.exp(-8 * safeDt));
        camCurrentLook.lerp(lookPt, 1 - Math.exp(-8 * safeDt));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);
      } else if (cameraMode === 'aerial') {
        const offX = Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist;
        const offY = Math.sin(aerialPitch) * aerialDist;
        const offZ = Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist;
        const desiredPos = new THREE.Vector3(
          aerialTarget.x + offX,
          aerialTarget.y + offY,
          aerialTarget.z + offZ
        );
        camCurrentPos.lerp(desiredPos, 1 - Math.exp(-8 * safeDt));
        camCurrentLook.lerp(aerialTarget, 1 - Math.exp(-8 * safeDt));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);
        camera.updateMatrixWorld();

        // Project 10 destination markers & Sishna live pin
        for (let i = 0; i < MYSTERY_FOREST_ZONES.length; i++) {
          const z = MYSTERY_FOREST_ZONES[i];
          const m = aerialMarkers[i];
          tmpProj.set(z.aerialX, z.aerialY, z.aerialZ).project(camera);
          m.visible = tmpProj.z > -1 && tmpProj.z < 1;
          m.screenX = (tmpProj.x + 1) * 0.5;
          m.screenY = (1 - tmpProj.y) * 0.5;
        }
        tmpProj.set(playerPos.x, playerPos.y + 2.5, playerPos.z).project(camera);
        aerialPlayerPin.visible = tmpProj.z > -1 && tmpProj.z < 1;
        aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
      } else {
        const offX = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
        const offY = Math.sin(camPitch) * camDist + 1.85;
        const offZ = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
        const desiredPos = new THREE.Vector3(playerPos.x + offX, playerPos.y + offY, playerPos.z + offZ);
        const desiredLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.42, playerPos.z);

        camCurrentPos.lerp(desiredPos, 1 - Math.exp(-9 * safeDt));
        camCurrentLook.lerp(desiredLook, 1 - Math.exp(-10 * safeDt));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);
      }
    },

    getHUDState(): MysteryForestHUDState {
      const zInfo = getMysteryForestZoneInfo(playerPos.x, playerPos.z);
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

    triggerInteract() {
      if (vistaView) {
        vistaView = null;
        return true;
      }
      if (isSeated) {
        standUp();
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
        vistaView.yawOffset -= dx * 0.004;
        vistaView.pitchOffset = THREE.MathUtils.clamp(vistaView.pitchOffset - dy * 0.003, -0.35, 0.25);
        return;
      }
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.0055;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.0045, 0.35, 1.38);
      } else {
        camYaw -= dx * 0.0065;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.06, 0.72);
      }
    },

    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.08, 36, 250);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.006, 3.6, 13.5);
      }
    },

    setCameraMode(mode) {
      cameraMode = mode;
      if (mode === 'aerial') {
        selectedAerialDest = null;
        aerialTarget.copy(FULL_FOREST_TARGET);
        aerialDist = FULL_FOREST_DIST;
        aerialPitch = FULL_FOREST_PITCH;
        aerialYaw = FULL_FOREST_YAW;
      }
    },

    toggleCameraMode() {
      this.setCameraMode(cameraMode === 'aerial' ? 'follow' : 'aerial');
      return cameraMode;
    },

    resetAerialView() {
      selectedAerialDest = null;
      aerialTarget.copy(FULL_FOREST_TARGET);
      aerialDist = FULL_FOREST_DIST;
      aerialPitch = FULL_FOREST_PITCH;
      aerialYaw = FULL_FOREST_YAW;
    },

    focusAerialDestination(destId) {
      const z = MYSTERY_FOREST_ZONE_BY_ID.get(destId);
      if (!z) return;
      cameraMode = 'aerial';
      selectedAerialDest = destId;
      aerialTarget.set(z.aerialX, z.aerialY, z.aerialZ);
      aerialDist = z.aerialFocusDist;
      aerialPitch = 0.68;
    },

    walkToDestination(destId) {
      const z = MYSTERY_FOREST_ZONE_BY_ID.get(destId);
      if (!z) return false;
      cameraMode = 'follow';
      selectedAerialDest = null;
      return walkToPointInternal(z.walkX, z.walkZ, z.label);
    },

    handleTap(clientX, clientY, camera, rect) {
      if (cameraMode === 'aerial' || vistaView || activeModal) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);

      const hits = tapRaycaster.intersectObjects(allWalkTargets, false);
      if (hits.length === 0) return false;

      const hitPt = hits[0].point;

      // Check if tap was near an interactable
      for (const it of interactables) {
        if (Math.hypot(hitPt.x - it.position.x, hitPt.z - it.position.z) < 2.2) {
          if (Math.hypot(playerPos.x - it.position.x, playerPos.z - it.position.z) <= it.radius) {
            return executeInteraction(it);
          }
          pendingInteractable = it;
          const ok = walkToPointInternal(it.exitPosition?.x ?? it.position.x, it.exitPosition?.z ?? it.position.z, it.label);
          if (!ok) pendingInteractable = null;
          return ok;
        }
      }

      return walkToPointInternal(hitPt.x, hitPt.z);
    },

    walkToPoint(x, z) {
      return walkToPointInternal(x, z);
    },

    teleportPlayer(x, z, rotY) {
      clearAutoWalk();
      if (isSeated) standUp();
      if (vistaView) vistaView = null;
      const wy = sampleForestWalkableY(x, z) ?? playerPos.y;
      playerPos.set(x, wy, z);
      if (rotY !== undefined) playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
      }
    },

    interactWithId(id) {
      const it = interactables.find((item) => item.id === id);
      if (!it) return false;
      return executeInteraction(it);
    },

    setFootstepHook(fn) {
      footstepHook = fn;
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      mats.dispose();
    },
  };
}
