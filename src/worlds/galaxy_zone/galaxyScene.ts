import * as THREE from 'three';
import { universalInteraction } from '../../interactionSystem';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { createDestinationMarker } from '../paradise_island/harbourNav';
import { createGalaxyMaterials } from './galaxyMaterials';
import { createSpacecraftTravelController } from './galaxyTravelSequence';
import {
  GALAXY_DESTINATION_BY_ID,
  GALAXY_DESTINATIONS,
  type GalaxyAerialMarker,
  type GalaxyDestinationAtmosphere,
  type GalaxyDestinationId,
  type GalaxyHUDState,
  type GalaxyInteractable,
  type GalaxyModalKind,
  type GalaxyPlayableTextures,
  type GalaxyPlayMode,
} from './galaxyTypes';
import { buildGalaxyUniverseView } from './galaxyUniverseView';
import { buildGalaxyDestinationWorld } from './galaxyWorldsB';
import type { BuiltDestinationWorld } from './galaxyWorldsA';
import { GALAXY_PLANET_PHYSICS } from './galaxyExpansion';

export interface GalaxyZonePlayableHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    initialDestId?: GalaxyDestinationId | null
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): GalaxyHUDState;
  getActiveAtmosphere(): GalaxyDestinationAtmosphere;
  openSpacecraftConsole(preselectDestId?: GalaxyDestinationId): void;
  selectSpacecraftDestination(destId: GalaxyDestinationId): void;
  startSpacecraftTravel(destId: GalaxyDestinationId): boolean;
  returnToGalaxyZone(): boolean;
  skipTravelAnimation(): void;
  openLocalWorldMap(): void;
  selectLocalSubArea(subAreaId: string | null): void;
  travelToLocalSubArea(subAreaId: string): boolean;
  closeModal(): void;
  triggerInteract(): boolean;
  exitVista(): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  resetAerialView(): void;
  focusAerialDestination(id: string): void;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  setFootstepHook(fn: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void): void;
  dispose(): void;
}

const UNIVERSE_ATMOSPHERE: GalaxyDestinationAtmosphere = {
  fogColor: 0x05081a,
  fogDensity: 0.0014,
  hemiSky: 0x98c4ff,
  hemiGround: 0x241c42,
  hemiIntensity: 1.05,
  keyColor: 0xe6f2ff,
  keyIntensity: 1.9,
  rimColor: 0x8668ff,
  rimIntensity: 0.95,
  exposure: 1.06,
  bloomStrength: 0.26,
  bloomThreshold: 0.90,
  skyZenith: 0x030616,
  skyHorizon: 0x0e1438,
  skyNebulaA: 0x5c1f9c,
  skyNebulaB: 0x165da8,
};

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
        gl_FragColor = vec4(0.02, 0.04, 0.12, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildGalaxyZonePlayableScene(
  textures: GalaxyPlayableTextures
): GalaxyZonePlayableHandle {
  const group = new THREE.Group();
  group.name = 'GalaxyZonePlayableGroup';

  const mats = createGalaxyMaterials(textures);
  const universeInteractables: GalaxyInteractable[] = [];
  const universe = buildGalaxyUniverseView(mats, universeInteractables);
  group.add(universe.group);

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  // Active Destination World (lazily built on travel, previous world disposed cleanly!)
  let activeWorld: BuiltDestinationWorld | null = null;
  let activeDestId: GalaxyDestinationId | null = null;
  let mode: GalaxyPlayMode = 'universe';

  // Player & Navigation state
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let footstepTimer = 0;

  const playerPos = new THREE.Vector3(1.2, 0, 5.2);
  let playerVelY = 0;
  let playerRotY = Math.PI;
  let smoothMoveSpeed = 0;
  let walkTargetPos: THREE.Vector3 | null = null;
  let pendingInteractable: GalaxyInteractable | null = null;

  let isSeated = false;
  let seatedLabel = '';
  const seatExitPos = new THREE.Vector3();

  let vistaView: { origin: THREE.Vector3; lookAt: THREE.Vector3; title: string; yawOffset: number; pitchOffset: number } | null = null;
  let activeModal: GalaxyModalKind = null;
  let selectedSpacecraftDestId: GalaxyDestinationId = 'central_space_station';
  let selectedLocalSubAreaId: string | null = null;
  let infoModalTitle = '';
  let infoModalBody = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;
  let welcomeBannerTimer = 0;
  let welcomeBannerText = '';

  let nearestInteractable: GalaxyInteractable | null = null;

  // Camera state
  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 7.6;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const aerialTarget = new THREE.Vector3(0, 0, 0);
  let aerialDist = 110;
  let aerialPitch = 0.88;
  let aerialYaw = 0.0;
  let selectedAerialDestId: string | null = null;
  let aerialMarkers: GalaxyAerialMarker[] = [];
  const aerialPlayerPin = { screenX: 0.5, screenY: 0.5, visible: false };

  const keys = new Set<string>();
  const tapRaycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  const tmpProj = new THREE.Vector3();

  const showFeedback = (msg: string, duration = 2.8) => {
    navFeedback = msg;
    navFeedbackTimer = duration;
  };

  const rebuildAerialMarkers = () => {
    if (mode === 'destination' && activeDestId) {
      const def = GALAXY_DESTINATION_BY_ID.get(activeDestId);
      aerialMarkers = (def?.subAreas ?? []).map((s) => ({
        id: s.id,
        index: s.index,
        label: s.name,
        screenX: 0.5,
        screenY: 0.5,
        visible: false,
        worldX: s.x,
        worldZ: s.z,
      }));
    } else {
      aerialMarkers = GALAXY_DESTINATIONS.map((d) => ({
        id: d.id,
        index: d.index,
        label: d.name,
        screenX: 0.5,
        screenY: 0.5,
        visible: false,
        worldX: d.spacePos[0] * 1.18,
        worldZ: d.spacePos[2] * 1.18 - 42,
      }));
    }
  };

  const disposeActiveWorld = () => {
    if (activeWorld) {
      group.remove(activeWorld.group);
      activeWorld.dispose();
      activeWorld = null;
    }
  };

  const mountWorldImmediate = (destId: GalaxyDestinationId | null) => {
    disposeActiveWorld();
    isSeated = false;
    vistaView = null;
    walkTargetPos = null;
    pendingInteractable = null;
    destMarker.hide();
    selectedLocalSubAreaId = null;
    selectedAerialDestId = null;
    cameraMode = 'follow';

    if (destId === null) {
      mode = 'universe';
      activeDestId = null;
      universe.group.visible = true;
      playerPos.copy(universe.playerSpawn);
      playerRotY = Math.PI;
      travelCtrl.parkAt(universe.spacecraftAnchor, 0.25);
    } else {
      const def = GALAXY_DESTINATION_BY_ID.get(destId);
      if (!def) {
        mode = 'universe';
        activeDestId = null;
        universe.group.visible = true;
        playerPos.copy(universe.playerSpawn);
        return;
      }
      mode = 'destination';
      activeDestId = destId;
      universe.group.visible = false;
      activeWorld = buildGalaxyDestinationWorld(def, mats);
      group.add(activeWorld.group);
      playerPos.copy(activeWorld.entrancePos);
      playerRotY = Math.PI;
      selectedLocalSubAreaId = def.subAreas[0]?.id ?? null;
      travelCtrl.parkAt(activeWorld.spacecraftPadPos, 0.35);
    }

    if (activeAvatar) {
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.root.rotation.set(0, playerRotY, 0);
      activeAvatar.setMode('idle');
    }
    rebuildAerialMarkers();
  };

  // 8-stage Spacecraft Travel Controller
  const travelCtrl = createSpacecraftTravelController({
    onSwapToDestinationWorld(nextDestId) {
      mountWorldImmediate(nextDestId);
    },
    onTravelComplete(finishedDestId) {
      if (finishedDestId === null) {
        welcomeBannerText = 'WELCOME BACK TO GALAXY ZONE';
        showFeedback('Arrived at Galaxy Zone Orbital Hub');
      } else {
        const def = GALAXY_DESTINATION_BY_ID.get(finishedDestId);
        welcomeBannerText = `WELCOME TO ${(def?.name ?? 'DESTINATION').toUpperCase()}`;
        showFeedback(`Arrived at ${def?.entranceName ?? def?.name ?? 'Main Entrance'}`);
      }
      welcomeBannerTimer = 3.2;
      camYaw = 0;
      camPitch = 0.24;
      camDist = 7.6;
    },
  });
  group.add(travelCtrl.group);

  // Keyboard listener
  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (code === 'Escape') {
      if (activeModal) {
        activeModal = null;
      } else if (vistaView) {
        vistaView = null;
      } else if (cameraMode === 'aerial') {
        cameraMode = 'follow';
      }
      return;
    }
    if (travelCtrl.isActive() || activeModal) return;
    if (code === 'KeyV') {
      cameraMode = cameraMode === 'aerial' ? 'follow' : 'aerial';
      return;
    }
    if (code === 'KeyE') {
      triggerInteractInternal();
      return;
    }
    if (code === 'Space' && !isSeated && playerPos.y <= 0.05) {
      const phys =
        mode === 'destination' && activeDestId
          ? GALAXY_PLANET_PHYSICS[activeDestId]
          : { gravityScale: 0.72, jumpSpeed: 7.0, walkSpeedScale: 1.0, gravityLabel: '0.72g · Hub' };
      playerVelY = phys.jumpSpeed;
      return;
    }
    keys.add(code);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const getActiveInteractables = (): GalaxyInteractable[] =>
    mode === 'destination' && activeWorld ? activeWorld.interactables : universeInteractables;

  const getActiveWalkTargets = (): THREE.Object3D[] =>
    mode === 'destination' && activeWorld ? activeWorld.walkTargets : universe.walkTargets;

  const getBoundsRadius = (): number => (mode === 'destination' && activeWorld ? activeWorld.boundsRadius : 14.2);

  const resolveCollisions = (nx: number, nz: number): { x: number; z: number } => {
    let x = nx;
    let z = nz;
    const maxR = getBoundsRadius();
    const d = Math.hypot(x, z);
    if (d > maxR) {
      x = (x / d) * maxR;
      z = (z / d) * maxR;
    }
    if (mode === 'destination' && activeWorld) {
      const pr = 0.45;
      for (const c of activeWorld.circleColliders) {
        const dx = x - c.x;
        const dz = z - c.z;
        const dist = Math.hypot(dx, dz);
        const minDist = c.radius + pr;
        if (dist < minDist && dist > 0.0001) {
          x = c.x + (dx / dist) * minDist;
          z = c.z + (dz / dist) * minDist;
        }
      }
      for (const b of activeWorld.boxColliders) {
        const cx = THREE.MathUtils.clamp(x, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
        const dx = x - cx;
        const dz = z - cz;
        const dist = Math.hypot(dx, dz);
        if (dist < pr && dist > 0.0001) {
          x = cx + (dx / dist) * pr;
          z = cz + (dz / dist) * pr;
        }
      }
    }
    return { x, z };
  };

  const executeInteractable = (it: GalaxyInteractable): boolean => {
    if (it.kind === 'spacecraft') {
      activeModal = 'spacecraft_console';
      walkTargetPos = null;
      destMarker.hide();
      return true;
    }
    if (it.kind === 'seat' && it.seatPos) {
      seatExitPos.copy(playerPos);
      playerPos.copy(it.seatPos);
      playerRotY = it.seatRotY ?? 0;
      isSeated = true;
      seatedLabel = it.label;
      walkTargetPos = null;
      destMarker.hide();
      return true;
    }
    if (it.kind === 'telescope' && it.vistaOrigin && it.vistaLookAt) {
      vistaView = {
        origin: it.vistaOrigin.clone(),
        lookAt: it.vistaLookAt.clone(),
        title: it.label,
        yawOffset: 0,
        pitchOffset: 0,
      };
      walkTargetPos = null;
      destMarker.hide();
      return true;
    }
    if (it.kind === 'landmark' || it.kind === 'console') {
      if (it.id.startsWith('gx_core_') && activeWorld?.expansion?.collectById(it.id)) {
        const counts = activeWorld.expansion.getCollectedCount();
        showFeedback(`✨ ${it.label} collected! (${counts.collected}/${counts.total})`, 3.4);
      }
      infoModalTitle = it.infoTitle ?? it.label;
      infoModalBody = it.infoBody ?? '';
      activeModal = 'info_console';
      walkTargetPos = null;
      destMarker.hide();
      return true;
    }
    return false;
  };

  const triggerInteractInternal = (): boolean => {
    if (travelCtrl.isActive()) return false;
    if (vistaView) {
      vistaView = null;
      return true;
    }
    if (isSeated) {
      isSeated = false;
      seatedLabel = '';
      playerPos.copy(seatExitPos);
      return true;
    }
    if (nearestInteractable) {
      return executeInteractable(nearestInteractable);
    }
    return false;
  };

  const getCurrentSubAreaName = (): string => {
    if (mode === 'universe' || !activeDestId) return 'Galaxy Zone Orbital Hub';
    const def = GALAXY_DESTINATION_BY_ID.get(activeDestId);
    if (!def || def.subAreas.length === 0) return def?.entranceName ?? '';
    let best = def.subAreas[0];
    let bestDist = Infinity;
    for (const s of def.subAreas) {
      const d = Math.hypot(playerPos.x - s.x, playerPos.z - s.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best.name;
  };

  const startTravelInternal = (destId: GalaxyDestinationId | null): boolean => {
    if (travelCtrl.isActive()) return false;
    activeModal = null;
    vistaView = null;
    isSeated = false;
    cameraMode = 'follow';
    walkTargetPos = null;
    destMarker.hide();

    const startPad =
      mode === 'destination' && activeWorld
        ? activeWorld.spacecraftPadPos.clone()
        : universe.spacecraftAnchor.clone();

    let targetPad = universe.spacecraftAnchor.clone();
    let targetLabel = 'Galaxy Zone';
    if (destId !== null) {
      const def = GALAXY_DESTINATION_BY_ID.get(destId);
      if (!def) return false;
      targetLabel = def.name;
      const ent = def.subAreas.find((s) => s.isEntrance) ?? def.subAreas[0];
      targetPad = new THREE.Vector3(ent.x - 8.5, 0.05, ent.z + 5.5);
    }
    return travelCtrl.startTravel(destId, targetLabel, startPad, targetPad);
  };

  return {
    group,
    onEnter(avatar, camera, initialDestId = null) {
      isActive = true;
      activeAvatar = avatar;
      activeModal = null;
      vistaView = null;
      welcomeBannerTimer = 0;
      welcomeBannerText = '';
      keys.clear();

      // Enter directly in Universe Hub or a specific destination if requested
      if (initialDestId && GALAXY_DESTINATION_BY_ID.has(initialDestId)) {
        selectedSpacecraftDestId = initialDestId;
        mountWorldImmediate(initialDestId);
        const def = GALAXY_DESTINATION_BY_ID.get(initialDestId)!;
        welcomeBannerText = `WELCOME TO ${def.name.toUpperCase()}`;
        welcomeBannerTimer = 2.8;
      } else {
        mountWorldImmediate(null);
      }

      camYaw = 0;
      camPitch = 0.24;
      camDist = 7.6;
      camCurrentPos.set(playerPos.x, playerPos.y + 3.0, playerPos.z + 7.6);
      camCurrentLook.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    },
    onExit() {
      isActive = false;
      keys.clear();
      activeModal = null;
      vistaView = null;
      walkTargetPos = null;
      destMarker.hide();
      // Dispose destination world cleanly on exit to free VRAM
      disposeActiveWorld();
    },
    update(dt, elapsed, avatar, camera) {
      if (!isActive) return;

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }
      if (welcomeBannerTimer > 0) {
        welcomeBannerTimer = Math.max(0, welcomeBannerTimer - dt);
        if (welcomeBannerTimer === 0) welcomeBannerText = '';
      }

      if (mode === 'universe') {
        universe.update(dt, elapsed);
      } else if (activeWorld) {
        activeWorld.update(dt, elapsed);
        const discoveredName = activeWorld.expansion?.update(playerPos.x, playerPos.z, dt, elapsed) ?? null;
        if (discoveredName) {
          showFeedback(`🌌 Discovered Frontier: ${discoveredName}!`, 3.6);
        }
      }

      // 1. If Spacecraft Travel Sequence is running, delegate camera & animation to it
      if (travelCtrl.isActive()) {
        travelCtrl.update(dt, elapsed, avatar, camera);
        contactShadow.visible = false;
        return;
      }

      contactShadow.visible = true;
      avatar.root.visible = true;

      // 2. Vista / Telescope View Mode
      if (vistaView) {
        camera.position.copy(vistaView.origin);
        const look = vistaView.lookAt.clone();
        look.x += Math.sin(vistaView.yawOffset) * 28;
        look.y += Math.sin(vistaView.pitchOffset) * 18;
        camera.lookAt(look);
        avatar.setMode('idle');
        return;
      }

      // 3. Player Movement (WASD / Arrows + Tap-to-Move)
      let moveX = 0;
      let moveZ = 0;
      if (!activeModal && cameraMode === 'follow') {
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      }

      const hasManualInput = Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01;
      if (hasManualInput) {
        walkTargetPos = null;
        pendingInteractable = null;
        destMarker.hide();
        if (isSeated) {
          isSeated = false;
          seatedLabel = '';
          playerPos.copy(seatExitPos);
        }
      }

      const planetPhys =
        mode === 'destination' && activeDestId
          ? GALAXY_PLANET_PHYSICS[activeDestId]
          : { gravityScale: 0.72, jumpSpeed: 7.0, walkSpeedScale: 1.0, gravityLabel: '0.72g · Hub' };
      const moveSpeed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 9.4 : 5.8) * planetPhys.walkSpeedScale;

      let moving = false;
      if (!isSeated && hasManualInput) {
        const len = Math.hypot(moveX, moveZ);
        const ix = moveX / len;
        const iz = moveZ / len;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const wx = ix * cosY + iz * sinY;
        const wz = -ix * sinY + iz * cosY;
        const next = resolveCollisions(playerPos.x + wx * moveSpeed * dt, playerPos.z + wz * moveSpeed * dt);
        playerPos.x = next.x;
        playerPos.z = next.z;
        playerRotY = Math.atan2(wx, wz);
        moving = true;
      } else if (!isSeated && walkTargetPos) {
        const dx = walkTargetPos.x - playerPos.x;
        const dz = walkTargetPos.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.55) {
          walkTargetPos = null;
          destMarker.hide();
          if (pendingInteractable) {
            const it = pendingInteractable;
            pendingInteractable = null;
            executeInteractable(it);
          }
        } else {
          const step = Math.min(dist, moveSpeed * dt);
          const wx = (dx / dist) * step;
          const wz = (dz / dist) * step;
          const next = resolveCollisions(playerPos.x + wx, playerPos.z + wz);
          playerPos.x = next.x;
          playerPos.z = next.z;
          playerRotY = Math.atan2(dx, dz);
          moving = true;
        }
      }

      // Planet-specific vertical jump & gravity integration (safe bounded arcs)
      if (!isSeated && (playerPos.y > 0 || playerVelY !== 0)) {
        const gravityAccel = 19.6 * planetPhys.gravityScale;
        playerVelY -= gravityAccel * dt;
        playerPos.y += playerVelY * dt;
        if (playerPos.y <= 0) {
          playerPos.y = 0;
          playerVelY = 0;
        }
      } else if (isSeated) {
        playerVelY = 0;
      }

      // Sync Sishna Avatar transform & animation
      smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, moving ? 1 : 0, Math.min(1, dt * 10));
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      if (isSeated) {
        avatar.setMode('sit_chair');
      } else if (smoothMoveSpeed > 0.15) {
        avatar.setMode('walk');
        footstepTimer += dt;
        if (footstepTimer >= 0.42 && playerPos.y <= 0.05) {
          footstepTimer = 0;
          footstepHook?.('stone');
        }
      } else {
        avatar.setMode('idle');
      }

      const shadowScale = THREE.MathUtils.clamp(1 - playerPos.y * 0.07, 0.35, 1.0);
      contactShadow.scale.set(shadowScale, 1, shadowScale);
      contactShadow.position.set(playerPos.x, 0.03, playerPos.z);
      destMarker.update(dt, elapsed);

      // 4. Nearest interactable detection
      nearestInteractable = null;
      let bestDist = Infinity;
      for (const it of getActiveInteractables()) {
        const d = Math.hypot(playerPos.x - it.x, playerPos.z - it.z);
        if (d <= it.radius && d < bestDist) {
          bestDist = d;
          nearestInteractable = it;
        }
      }

      // 5. Camera Update (Follow vs Aerial)
      if (cameraMode === 'aerial') {
        const ax = aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist;
        const ay = aerialTarget.y + Math.sin(aerialPitch) * aerialDist;
        const az = aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist;
        camera.position.lerp(new THREE.Vector3(ax, ay, az), Math.min(1, dt * 6));
        camera.lookAt(aerialTarget);

        // Project aerial markers
        for (const m of aerialMarkers) {
          tmpProj.set(m.worldX, 3.0, m.worldZ).project(camera);
          m.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
          m.screenX = (tmpProj.x + 1) * 0.5;
          m.screenY = (1 - tmpProj.y) * 0.5;
        }
        tmpProj.set(playerPos.x, playerPos.y + 2.2, playerPos.z).project(camera);
        aerialPlayerPin.visible = tmpProj.z >= -1 && tmpProj.z <= 1;
        aerialPlayerPin.screenX = (tmpProj.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - tmpProj.y) * 0.5;
      } else {
        const desiredPos = new THREE.Vector3(
          playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
          playerPos.y + 1.65 + Math.sin(camPitch) * camDist,
          playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
        );
        const desiredLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
        camCurrentPos.lerp(desiredPos, Math.min(1, dt * 8));
        camCurrentLook.lerp(desiredLook, Math.min(1, dt * 10));
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);
      }
    },
    getHUDState(): GalaxyHUDState {
      const def = activeDestId ? GALAXY_DESTINATION_BY_ID.get(activeDestId) : null;
      const bounds = getBoundsRadius();
      const playerNormX = THREE.MathUtils.clamp(((playerPos.x / bounds) * 0.42 + 0.5) * 100, 6, 94);
      const playerNormY = THREE.MathUtils.clamp(((playerPos.z / bounds) * 0.42 + 0.5) * 100, 6, 94);

      return {
        mode,
        activeDestinationId: activeDestId,
        destinationName: def ? def.name : 'Galaxy Zone',
        currentSubAreaName: getCurrentSubAreaName(),
        activeModal,
        selectedSpacecraftDestId,
        selectedLocalSubAreaId,
        travelStage: travelCtrl.getStage(),
        travelTargetName: travelCtrl.getTargetName(),
        travelIsReturning: travelCtrl.isReturningToGalaxy(),
        travelProgress: travelCtrl.getProgress(),
        welcomeBannerText: travelCtrl.isActive() ? travelCtrl.getWelcomeBanner() : welcomeBannerText,
        cameraMode,
        isSeated,
        seatedLabel,
        isViewingVista: Boolean(vistaView),
        vistaTitle: vistaView?.title ?? '',
        nearestInteractable: nearestInteractable
          ? {
              id: nearestInteractable.id,
              label: nearestInteractable.label,
              actionVerb: nearestInteractable.actionVerb,
            }
          : null,
        infoModalTitle,
        infoModalBody,
        navFeedback,
        playerNormX,
        playerNormY,
        aerialMarkers,
        aerialPlayerPin,
        selectedAerialDestId,
      };
    },
    getActiveAtmosphere(): GalaxyDestinationAtmosphere {
      if (mode === 'destination' && activeDestId) {
        return GALAXY_DESTINATION_BY_ID.get(activeDestId)?.atmosphere ?? UNIVERSE_ATMOSPHERE;
      }
      return UNIVERSE_ATMOSPHERE;
    },
    openSpacecraftConsole(preselectDestId) {
      if (travelCtrl.isActive()) return;
      if (preselectDestId) selectedSpacecraftDestId = preselectDestId;
      activeModal = 'spacecraft_console';
    },
    selectSpacecraftDestination(destId) {
      if (GALAXY_DESTINATION_BY_ID.has(destId)) {
        selectedSpacecraftDestId = destId;
      }
    },
    startSpacecraftTravel(destId) {
      return startTravelInternal(destId);
    },
    returnToGalaxyZone() {
      return startTravelInternal(null);
    },
    skipTravelAnimation() {
      travelCtrl.skipToArrival();
    },
    openLocalWorldMap() {
      if (travelCtrl.isActive() || mode !== 'destination' || !activeDestId) return;
      const def = GALAXY_DESTINATION_BY_ID.get(activeDestId);
      if (def && !selectedLocalSubAreaId) {
        selectedLocalSubAreaId = def.subAreas[0]?.id ?? null;
      }
      activeModal = 'local_map';
    },
    selectLocalSubArea(subAreaId) {
      selectedLocalSubAreaId = subAreaId;
    },
    travelToLocalSubArea(subAreaId) {
      if (mode !== 'destination' || !activeDestId) return false;
      const def = GALAXY_DESTINATION_BY_ID.get(activeDestId);
      const sub = def?.subAreas.find((s) => s.id === subAreaId);
      if (!sub) return false;
      activeModal = null;
      cameraMode = 'follow';
      isSeated = false;
      seatedLabel = '';
      // Smooth arrival near the chosen sub-area with sparkle marker and short walk-in
      const dist = Math.hypot(playerPos.x - sub.x, playerPos.z - sub.z);
      if (dist > 28) {
        // Place Sishna just outside the sub-area so she walks smoothly onto the glowing beacon
        const angle = Math.atan2(playerPos.z - sub.z, playerPos.x - sub.x);
        playerPos.set(sub.x + Math.cos(angle) * 6.5, 0, sub.z + Math.sin(angle) * 6.5);
      }
      walkTargetPos = new THREE.Vector3(sub.x, 0, sub.z);
      destMarker.show(sub.x, 0.05, sub.z, 'move');
      showFeedback(`Navigating to ${sub.name}…`, 3.0);
      return true;
    },
    closeModal() {
      activeModal = null;
    },
    triggerInteract() {
      return triggerInteractInternal();
    },
    exitVista() {
      vistaView = null;
    },
    setCameraMode(m) {
      cameraMode = m;
    },
    toggleCameraMode() {
      cameraMode = cameraMode === 'aerial' ? 'follow' : 'aerial';
      return cameraMode;
    },
    adjustCameraOrbit(dx, dy) {
      if (travelCtrl.isActive() || activeModal) return;
      if (vistaView) {
        vistaView.yawOffset = THREE.MathUtils.clamp(vistaView.yawOffset - dx * 0.004, -1.1, 1.1);
        vistaView.pitchOffset = THREE.MathUtils.clamp(vistaView.pitchOffset - dy * 0.004, -0.5, 0.5);
        return;
      }
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.005;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.005, 0.35, 1.38);
      } else {
        camYaw -= dx * 0.006;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.08, 0.95);
      }
    },
    adjustCameraZoom(delta) {
      if (travelCtrl.isActive() || activeModal) return;
      if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.08, 36, 175);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.008, 3.8, 16.5);
      }
    },
    resetAerialView() {
      aerialTarget.set(0, 0, 0);
      aerialDist = 110;
      aerialPitch = 0.88;
      aerialYaw = 0;
      selectedAerialDestId = null;
    },
    focusAerialDestination(id) {
      selectedAerialDestId = id;
      const m = aerialMarkers.find((mk) => mk.id === id);
      if (m) {
        aerialTarget.set(m.worldX, 0, m.worldZ);
        aerialDist = 48;
      }
    },
    handleTap(clientX, clientY, camera, rect) {
      if (travelCtrl.isActive() || activeModal || vistaView) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);

      // In Universe mode, clicking a distant destination opens Personal Spacecraft pre-selected to it!
      if (mode === 'universe') {
        const destHits = tapRaycaster.intersectObjects(universe.destinationHitTargets, false);
        if (destHits.length > 0) {
          const hitId = destHits[0].object.userData?.galaxyDestId as GalaxyDestinationId | undefined;
          if (hitId) {
            selectedSpacecraftDestId = hitId;
            activeModal = 'spacecraft_console';
            return true;
          }
        }
      }

      const hits = tapRaycaster.intersectObjects(getActiveWalkTargets(), false);
      if (hits.length === 0) return false;
      const pt = hits[0].point;
      const clamped = resolveCollisions(pt.x, pt.z);
      // Check if tap was right next to an interactable -> Universal Two-Step Confirmation
      for (const it of getActiveInteractables()) {
        if (Math.hypot(clamped.x - it.x, clamped.z - it.z) <= it.radius) {
          universalInteraction.open({
            id: it.id,
            title: it.label,
            subtitle: 'Galaxy Zone · Confirm to walk over and interact',
            categoryIcon: '🌌',
            options: [
              {
                id: 'confirm',
                label: it.actionVerb || 'Interact',
                icon: '✨',
                primary: true,
                onConfirm: () => {
                  walkTargetPos = new THREE.Vector3(clamped.x, 0, clamped.z);
                  destMarker.show(clamped.x, 0.05, clamped.z, 'move');
                  pendingInteractable = it;
                },
              },
            ],
          });
          return true;
        }
      }
      universalInteraction.clear();
      walkTargetPos = new THREE.Vector3(clamped.x, 0, clamped.z);
      destMarker.show(clamped.x, 0.05, clamped.z, 'move');
      if (isSeated) {
        isSeated = false;
        seatedLabel = '';
      }
      pendingInteractable = null;
      return true;
    },
    teleportPlayer(x, z, rotY) {
      const c = resolveCollisions(x, z);
      playerPos.set(c.x, 0, c.z);
      if (rotY !== undefined) playerRotY = rotY;
      walkTargetPos = null;
      destMarker.hide();
    },
    setFootstepHook(fn) {
      footstepHook = fn;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      disposeActiveWorld();
      universe.dispose();
      travelCtrl.dispose();
      mats.dispose();
    },
  };
}
