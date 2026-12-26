import * as THREE from 'three';
import {
  getSharedAswinAvatar,
  type AswinAnimationMode,
  type AswinExpression,
} from './aswinAvatar';
import {
  getSharedSahishnaAvatar,
  type FamilyAnimationMode,
  type FamilyExpression,
} from './familyAvatars';
import type { GlobalCompanionId, SingleCompanionId } from './companionState';
import { createUnderwaterDivingHelmet } from './worlds/underwater_world/underwaterOxygen';
import type { HarbourNavGrid, NavWaypoint } from './worlds/paradise_island/harbourNav';
import type {
  CampusBoxCollider,
  CampusCircleCollider,
  CompanionCommand,
  CompanionDialogueState,
  CompanionMode,
} from './worlds/aswins_surprise/campusTypes';

export interface GlobalCompanionNavContext {
  locationId: string;
  locationName: string;
  navGrid?: HarbourNavGrid;
  boxColliders?: CampusBoxCollider[];
  circleColliders?: CampusCircleCollider[];
  seatCandidates?: Array<{
    position: THREE.Vector3;
    rotationY: number;
    label: string;
  }>;
  currentZoneLabel?: string;
}

export interface CompanionVehicleSeat {
  position: THREE.Vector3;
  rotationY: number;
}

export interface CompanionTransportOverride {
  mode: 'walking_to_vehicle' | 'seated' | 'waiting_departure' | 'swimming';
  position: THREE.Vector3;
  rotationY: number;
  anim?: FamilyAnimationMode;
  expression?: FamilyExpression;
}

export interface CompanionTransportOverrides {
  aswin?: CompanionTransportOverride | null;
  sahishna?: CompanionTransportOverride | null;
}

export type CompanionWorldTheme =
  | 'default'
  | 'sishnas_mansion'
  | 'paradise_island'
  | 'neon_city'
  | 'ice_land'
  | 'underwater_world'
  | 'galaxy_zone'
  | 'college';

export interface GlobalCompanionHandle {
  root: THREE.Group;
  getActiveId(): GlobalCompanionId;
  getActiveMembers(): { aswin: boolean; sahishna: boolean };
  setActiveCompanion(
    id: GlobalCompanionId,
    anchorPos?: THREE.Vector3,
    anchorRotY?: number,
    options?: { skipSahishnaAttach?: boolean; skipAswinAttach?: boolean }
  ): void;
  setWorldTheme(theme: CompanionWorldTheme): void;
  setDivingHelmetVisible(visible: boolean): void;
  setVehiclePassengerSeats(seats: CompanionVehicleSeat[] | null): void;
  setVehicleTransportOverrides(overrides: CompanionTransportOverrides | null): void;
  setExternalControl(id: SingleCompanionId, controlled: boolean): void;
  disembarkCompanionTo(
    id: SingleCompanionId,
    pos: THREE.Vector3,
    rotY: number,
    regroupAround?: { pos: THREE.Vector3; rotY: number }
  ): void;
  getMode(): CompanionMode;
  getDialogueState(): CompanionDialogueState | null;
  getStatusLabel(): string;
  getPosition(): { x: number; y: number; z: number; rotY: number };
  getPositions(): {
    aswin: { x: number; y: number; z: number; rotY: number } | null;
    sahishna: { x: number; y: number; z: number; rotY: number } | null;
  };
  getAnimationMode(): string;
  getExpression(): string;
  setMode(mode: CompanionMode, anchorPos?: THREE.Vector3, anchorRotY?: number): void;
  issueCommand(
    cmd: CompanionCommand,
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: GlobalCompanionNavContext
  ): { mode: CompanionMode; feedback: string };
  selectDialogueTopic(topicIndex: number, navCtx?: GlobalCompanionNavContext): void;
  closeDialogue(): void;
  cycleMode(playerPos: THREE.Vector3, playerRotY: number): CompanionMode;
  notifyZoneChanged(zoneLabel: string): string | null;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    playerSeated: boolean,
    sampleY: (x: number, z: number) => number | null,
    navCtx?: GlobalCompanionNavContext
  ): void;
  dispose(): void;
}

interface DialogueEntry {
  topic: string;
  reply: string;
  expression: FamilyExpression;
  anim: FamilyAnimationMode;
}

function getSahishnaDialogues(zoneLabel?: string): DialogueEntry[] {
  const z = zoneLabel || 'this place';
  return [
    {
      topic: `Ask how she likes ${z}`,
      reply: `Chechi, ${z} is SO cool! Look at all the colours and lights—can we walk around a bit more?`,
      expression: 'happy',
      anim: 'excited',
    },
    {
      topic: 'Laugh & chat together',
      reply: 'Haha, Amma and Achan would love seeing this! Being out exploring with you is the best part of my day.',
      expression: 'happy',
      anim: 'laugh',
    },
    {
      topic: 'Tell her where to walk',
      reply: 'I will stay right beside you, Chechi! Tell me anytime if you want me to wait or sit down.',
      expression: 'smile',
      anim: 'wave',
    },
  ];
}

function getAswinDialogues(zoneLabel?: string): DialogueEntry[] {
  const z = zoneLabel || 'this place';
  return [
    {
      topic: `Ask about ${z}`,
      reply: `Exploring ${z} together is really peaceful. Where would you like to head next, Sishna?`,
      expression: 'smile',
      anim: 'talk',
    },
    {
      topic: 'Walk together',
      reply: 'Always happy to tag along! Tell me if you want me to walk beside you, follow behind, or wait right here.',
      expression: 'happy',
      anim: 'talk',
    },
    {
      topic: 'Take a quiet moment',
      reply: 'No rush at all. Enjoy the view and let me know whenever you feel like moving on.',
      expression: 'smile',
      anim: 'nod',
    },
  ];
}

/**
 * Builds non-destructive, world-specific accessory gear (diving oxygen helmet, space visor,
 * winter scarf/earmuffs, neon visor, or tropical hibiscus) that mounts cleanly onto a
 * companion host without altering their face or proportions.
 */
function buildWorldGearGroup(theme: CompanionWorldTheme, isSahishna: boolean): THREE.Group | null {
  if (theme === 'default' || theme === 'sishnas_mansion' || theme === 'college') {
    return null;
  }
  const g = new THREE.Group();
  g.name = `CompanionGear_${theme}`;
  const headY = isSahishna ? 1.46 : 1.62;
  const chestY = isSahishna ? 1.18 : 1.32;

  if (theme === 'underwater_world') {
    // Transparent glowing oxygen helmet + twin dive tanks
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaaf4ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.5,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), glassMat);
    dome.position.set(0, headY, 0.01);
    g.add(dome);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.024, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x35d6f5, emissive: 0x1680a0, emissiveIntensity: 0.4, metalness: 0.65, roughness: 0.25 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, headY - 0.15, 0);
    g.add(collar);

    const tankMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, metalness: 0.45, roughness: 0.32 });
    for (const tx of [-0.075, 0.075]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10), tankMat);
      tank.position.set(tx, chestY - 0.02, -0.17);
      g.add(tank);
    }
    return g;
  }

  if (theme === 'galaxy_zone') {
    // Sleek transparent space visor + glowing chest star-badge + compact jetpack
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0x99d8ff,
        transparent: true,
        opacity: 0.30,
        roughness: 0.06,
        metalness: 0.2,
      })
    );
    visor.position.set(0, headY, 0.01);
    g.add(visor);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.02, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xe6eeff, emissive: 0x4ca8ff, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.2 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, headY - 0.14, 0);
    g.add(rim);

    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xd8e2f5, metalness: 0.55, roughness: 0.28 })
    );
    pack.position.set(0, chestY, -0.17);
    g.add(pack);

    const thruster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.055, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0x55e8ff, emissive: 0x22c8ff, emissiveIntensity: 1.4 })
    );
    thruster.position.set(0, chestY - 0.18, -0.17);
    g.add(thruster);
    return g;
  }

  if (theme === 'ice_land') {
    // Warm winter knit scarf + cozy earmuff/beanie band
    const scarfMat = new THREE.MeshStandardMaterial({
      color: isSahishna ? 0xf06292 : 0x3b7dd8,
      roughness: 0.88,
    });
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.042, 8, 18), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, headY - 0.18, 0.01);
    g.add(scarf);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.04), scarfMat);
    scarfTail.position.set(0.08, headY - 0.30, 0.12);
    scarfTail.rotation.z = -0.15;
    g.add(scarfTail);

    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      scarfMat
    );
    beanie.position.set(0, headY + 0.03, -0.01);
    g.add(beanie);
    return g;
  }

  if (theme === 'neon_city') {
    // Subtle glowing cyber-visor glasses + neon wrist rings
    const visorMat = new THREE.MeshStandardMaterial({
      color: isSahishna ? 0xff62d4 : 0x42f5ff,
      emissive: isSahishna ? 0xff38b8 : 0x18e0ff,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.045, 0.04), visorMat);
    glasses.position.set(0, headY + 0.01, 0.115);
    g.add(glasses);
    return g;
  }

  if (theme === 'paradise_island') {
    // Festive island hibiscus / sun-band accent
    const lei = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.025, 8, 18),
      new THREE.MeshStandardMaterial({
        color: isSahishna ? 0xff8ab4 : 0xffd166,
        emissive: 0x331408,
        roughness: 0.6,
      })
    );
    lei.rotation.x = Math.PI / 2 + 0.25;
    lei.position.set(0, headY - 0.20, 0.02);
    g.add(lei);
    return g;
  }

  return null;
}

interface CompanionAgentRuntime {
  id: SingleCompanionId;
  host: THREE.Group;
  gearGroup: THREE.Group | null;
  active: boolean;
  skipAttach: boolean;
  currentSpeed: number;
  isSeated: boolean;
  seatLabel: string;
  gestureTimer: number;
  activeGesture: FamilyAnimationMode | null;
  activeGestureExpr: FamilyExpression;
  path: NavWaypoint[];
  repathTimer: number;
  stuckTimer: number;
  stuckAnchorX: number;
  stuckAnchorZ: number;
  comeTarget: THREE.Vector3 | null;
  exploreInspectTimer: number;
  /** Formation offsets in player local space (right, back) */
  besideRight: number;
  besideBack: number;
  followRight: number;
  followBack: number;
}

/**
 * Unified Dual-Companion Controller for BOTH Aswin and Sahishna.
 * - Supports inviting Aswin alone, Sahishna alone, OR BOTH together!
 * - Independent pathfinding, collision avoidance, mutual separation, and natural formation.
 * - World-specific gear/outfit adaptation without altering faces or proportions.
 * - Passenger seating support for multi-seat world vehicles.
 * - Reuses shared singletons so neither character is ever duplicated.
 * - Swapna and Mohanan are NEVER handled here.
 */
export function createGlobalCompanionController(): GlobalCompanionHandle {
  const root = new THREE.Group();
  root.name = 'GlobalDualCompanionHost';
  root.visible = false;

  const makeAgent = (
    id: SingleCompanionId,
    besideRight: number,
    besideBack: number,
    followRight: number,
    followBack: number
  ): CompanionAgentRuntime => {
    const host = new THREE.Group();
    host.name = `GlobalCompanion_${id}`;
    host.visible = false;
    root.add(host);
    return {
      id,
      host,
      gearGroup: null,
      active: false,
      skipAttach: false,
      currentSpeed: 0,
      isSeated: false,
      seatLabel: '',
      gestureTimer: 0,
      activeGesture: null,
      activeGestureExpr: 'smile',
      path: [],
      repathTimer: 0,
      stuckTimer: 0,
      stuckAnchorX: 0,
      stuckAnchorZ: 0,
      comeTarget: null,
      exploreInspectTimer: 0,
      besideRight,
      besideBack,
      followRight,
      followBack,
    };
  };

  // Natural dual formation: Aswin beside right, Sahishna opposite left & slightly behind
  const aswinAgent = makeAgent('aswin', 1.25, 0.20, 0.90, 1.45);
  const sahishnaAgent = makeAgent('sahishna', -1.25, 0.65, -0.95, 1.70);
  const agents: CompanionAgentRuntime[] = [aswinAgent, sahishnaAgent];

  let activeId: GlobalCompanionId = 'none';
  let mode: CompanionMode = 'off';
  let worldTheme: CompanionWorldTheme = 'default';
  let dialogueState: CompanionDialogueState | null = null;
  let dialogueSpeakerId: SingleCompanionId = 'aswin';
  let vehicleSeats: CompanionVehicleSeat[] | null = null;
  let transportOverrides: CompanionTransportOverrides | null = null;
  const externalControl: Record<SingleCompanionId, boolean> = { aswin: false, sahishna: false };
  const setExternalControl = (id: SingleCompanionId, controlled: boolean) => {
    externalControl[id] = controlled;
  };

  const AGENT_RADIUS = 0.40;
  const tmpLookVec = new THREE.Vector3();

  const syncGearForAgent = (ag: CompanionAgentRuntime) => {
    if (ag.gearGroup && ag.gearGroup.parent === ag.host) {
      ag.host.remove(ag.gearGroup);
    }
    ag.gearGroup = null;
    if (!ag.active || ag.skipAttach) return;
    const g = buildWorldGearGroup(worldTheme, ag.id === 'sahishna');
    if (g) {
      ag.gearGroup = g;
      ag.host.add(g);
    }
  };

  const attachAgentAvatar = (ag: CompanionAgentRuntime) => {
    if (!ag.active || ag.skipAttach) {
      const av = ag.id === 'aswin' ? getSharedAswinAvatar() : getSharedSahishnaAvatar();
      if (av.root.parent === ag.host) ag.host.remove(av.root);
      ag.host.visible = false;
      return;
    }
    const av = ag.id === 'aswin' ? getSharedAswinAvatar() : getSharedSahishnaAvatar();
    void av.load();
    if (av.root.parent !== ag.host) {
      ag.host.add(av.root);
    }
    av.root.position.set(0, 0, 0);
    av.root.rotation.set(0, 0, 0);
    av.root.visible = true;
    ag.host.visible = true;
    if (!ag.gearGroup && worldTheme !== 'default' && worldTheme !== 'sishnas_mansion' && worldTheme !== 'college') {
      syncGearForAgent(ag);
    }
  };

  const applyAvatarState = (
    ag: CompanionAgentRuntime,
    anim: FamilyAnimationMode,
    expr: FamilyExpression,
    speed: number,
    lookAt: THREE.Vector3 | null,
    dt: number
  ) => {
    if (!ag.active || ag.skipAttach) return;
    if (ag.id === 'sahishna') {
      const av = getSharedSahishnaAvatar();
      av.setMoveSpeed(speed);
      av.setLookTarget(lookAt);
      av.setMode(anim);
      av.setExpression(expr);
      av.update(dt);
    } else {
      const av = getSharedAswinAvatar();
      const mappedAnim: AswinAnimationMode =
        anim === 'look_around'
          ? 'examine'
          : anim === 'excited'
            ? 'wave'
            : anim === 'blessing'
              ? 'nod'
              : (anim as AswinAnimationMode);
      av.setMoveSpeed(speed);
      av.setLookTarget(lookAt);
      av.setMode(mappedAnim);
      av.setExpression(expr as AswinExpression);
      av.update(dt);
    }
  };

  const resolveCollisions = (
    x: number,
    z: number,
    navCtx?: GlobalCompanionNavContext
  ): [number, number] => {
    let rx = x;
    let rz = z;
    const boxes = navCtx?.boxColliders;
    if (boxes) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.enabled === false) continue;
        const cx = Math.max(b.minX, Math.min(rx, b.maxX));
        const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
        const dx = rx - cx;
        const dz = rz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < AGENT_RADIUS * AGENT_RADIUS && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = AGENT_RADIUS - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
    }
    const circles = navCtx?.circleColliders;
    if (circles) {
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minD = c.radius + AGENT_RADIUS;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
    }
    return [rx, rz];
  };

  const triggerGesture = (
    ag: CompanionAgentRuntime,
    anim: FamilyAnimationMode,
    expr: FamilyExpression,
    duration: number
  ) => {
    ag.activeGesture = anim;
    ag.activeGestureExpr = expr;
    ag.gestureTimer = duration;
  };

  const placeAgentNearPlayer = (
    ag: CompanionAgentRuntime,
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: GlobalCompanionNavContext
  ) => {
    const rightX = Math.cos(playerRotY);
    const rightZ = -Math.sin(playerRotY);
    const fwdX = Math.sin(playerRotY);
    const fwdZ = Math.cos(playerRotY);

    const primaryX = playerPos.x + rightX * ag.besideRight - fwdX * ag.besideBack;
    const primaryZ = playerPos.z + rightZ * ag.besideRight - fwdZ * ag.besideBack;
    const fallbackX = playerPos.x - rightX * ag.besideRight - fwdX * 1.4;
    const fallbackZ = playerPos.z - rightZ * ag.besideRight - fwdZ * 1.4;

    for (const [cx0, cz0] of [
      [primaryX, primaryZ],
      [fallbackX, fallbackZ],
    ]) {
      const [cx, cz] = resolveCollisions(cx0, cz0, navCtx);
      const cy = sampleY ? sampleY(cx, cz) : playerPos.y;
      if (cy !== null) {
        ag.host.position.set(cx, cy, cz);
        ag.host.rotation.y = Math.atan2(playerPos.x - cx, playerPos.z - cz);
        return;
      }
    }
    ag.host.position.set(primaryX, playerPos.y, primaryZ);
    ag.host.rotation.y = Math.atan2(playerPos.x - primaryX, playerPos.z - primaryZ);
  };

  const getDisplayName = (): string => {
    if (aswinAgent.active && sahishnaAgent.active) return 'Aswin & Sahishna';
    if (sahishnaAgent.active) return 'Sahishna';
    if (aswinAgent.active) return 'Aswin';
    return 'Companions';
  };

  const setActiveCompanion = (
    id: GlobalCompanionId,
    anchorPos?: THREE.Vector3,
    anchorRotY = 0,
    options?: { skipSahishnaAttach?: boolean; skipAswinAttach?: boolean }
  ) => {
    activeId = id;
    aswinAgent.active = id === 'aswin' || id === 'both';
    sahishnaAgent.active = id === 'sahishna' || id === 'both';
    aswinAgent.skipAttach = Boolean(options?.skipAswinAttach);
    sahishnaAgent.skipAttach = Boolean(options?.skipSahishnaAttach);

    const anyVisible =
      (aswinAgent.active && !aswinAgent.skipAttach) ||
      (sahishnaAgent.active && !sahishnaAgent.skipAttach);

    if (id === 'none' || !anyVisible) {
      mode = id === 'none' ? 'off' : 'beside';
      root.visible = false;
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        ag.path = [];
        ag.comeTarget = null;
        attachAgentAvatar(ag);
      }
      return;
    }

    mode = 'beside';
    root.visible = true;
    dialogueState = null;
    for (const ag of agents) {
      ag.isSeated = false;
      ag.path = [];
      ag.comeTarget = null;
      attachAgentAvatar(ag);
      syncGearForAgent(ag);
      if (ag.active && !ag.skipAttach) {
        if (anchorPos) {
          placeAgentNearPlayer(ag, anchorPos, anchorRotY);
        }
        triggerGesture(ag, 'wave', 'happy', 2.0);
      }
    }
  };

  const setWorldTheme = (theme: CompanionWorldTheme) => {
    if (worldTheme === theme) return;
    worldTheme = theme;
    for (const ag of agents) {
      syncGearForAgent(ag);
    }
  };

  const setVehiclePassengerSeats = (seats: CompanionVehicleSeat[] | null) => {
    vehicleSeats = seats;
  };

  const setVehicleTransportOverrides = (overrides: CompanionTransportOverrides | null) => {
    transportOverrides = overrides;
  };

  const disembarkCompanionTo = (
    id: SingleCompanionId,
    pos: THREE.Vector3,
    rotY: number,
    regroupAround?: { pos: THREE.Vector3; rotY: number }
  ) => {
    const ag = id === 'aswin' ? aswinAgent : sahishnaAgent;
    if (!ag.active || ag.skipAttach) return;
    ag.isSeated = false;
    ag.path = [];
    ag.host.position.copy(pos);
    ag.host.rotation.y = rotY;
    ag.currentSpeed = 0;
    if (mode === 'off' || mode === 'sit' || mode === 'wait') {
      mode = 'beside';
    }
    if (regroupAround) {
      const rightX = Math.cos(regroupAround.rotY);
      const rightZ = -Math.sin(regroupAround.rotY);
      const fwdX = Math.sin(regroupAround.rotY);
      const fwdZ = Math.cos(regroupAround.rotY);
      const targetX = regroupAround.pos.x + rightX * ag.besideRight - fwdX * (ag.besideBack + 0.35);
      const targetZ = regroupAround.pos.z + rightZ * ag.besideRight - fwdZ * (ag.besideBack + 0.35);
      ag.comeTarget = new THREE.Vector3(targetX, regroupAround.pos.y, targetZ);
    } else {
      ag.comeTarget = null;
    }
    triggerGesture(ag, 'nod', 'happy', 1.4);
  };

  const setMode = (next: CompanionMode, anchorPos?: THREE.Vector3, anchorRotY = 0) => {
    mode = activeId === 'none' ? 'off' : next;
    const anyVisible =
      mode !== 'off' &&
      ((aswinAgent.active && !aswinAgent.skipAttach) ||
        (sahishnaAgent.active && !sahishnaAgent.skipAttach));
    root.visible = anyVisible;
    for (const ag of agents) {
      if (mode === 'off') {
        ag.isSeated = false;
        ag.seatLabel = '';
        ag.path = [];
        ag.comeTarget = null;
      } else if (ag.active && !ag.skipAttach) {
        attachAgentAvatar(ag);
        if (anchorPos && (mode === 'follow' || mode === 'beside' || mode === 'explore')) {
          placeAgentNearPlayer(ag, anchorPos, anchorRotY);
        }
      }
    }
    if (mode === 'off') dialogueState = null;
  };

  const openConversation = (navCtx?: GlobalCompanionNavContext) => {
    dialogueSpeakerId = sahishnaAgent.active && !aswinAgent.active ? 'sahishna' : 'aswin';
    const speakerName = dialogueSpeakerId === 'sahishna' ? 'Sahishna' : 'Aswin';
    const entries =
      dialogueSpeakerId === 'sahishna'
        ? getSahishnaDialogues(navCtx?.currentZoneLabel)
        : getAswinDialogues(navCtx?.currentZoneLabel);
    dialogueState = {
      speaker: aswinAgent.active && sahishnaAgent.active ? 'Aswin & Sahishna' : speakerName,
      text:
        aswinAgent.active && sahishnaAgent.active
          ? `Aswin & Sahishna: Exploring ${navCtx?.currentZoneLabel || 'Sishna-World'} all together is the best! Where should we go next?`
          : dialogueSpeakerId === 'sahishna'
            ? `Chechi! I'm so happy you brought me along${navCtx?.currentZoneLabel ? ` to ${navCtx.currentZoneLabel}` : ''}! What should we do?`
            : `Hey Sishna! Good to be here with you${navCtx?.currentZoneLabel ? ` at ${navCtx.currentZoneLabel}` : ''}. What would you like to do?`,
      topics: entries.map((e) => e.topic),
      activeTopicIndex: -1,
    };
    for (const ag of agents) {
      if (ag.active && !ag.skipAttach) triggerGesture(ag, 'talk', 'talking', 3.4);
    }
  };

  const selectDialogueTopic = (topicIndex: number, navCtx?: GlobalCompanionNavContext) => {
    const entries =
      dialogueSpeakerId === 'sahishna'
        ? getSahishnaDialogues(navCtx?.currentZoneLabel)
        : getAswinDialogues(navCtx?.currentZoneLabel);
    const chosen = entries[topicIndex];
    if (!chosen) return;
    dialogueState = {
      speaker: dialogueSpeakerId === 'sahishna' ? 'Sahishna' : 'Aswin',
      text: chosen.reply,
      topics: entries.map((e) => e.topic),
      activeTopicIndex: topicIndex,
    };
    for (const ag of agents) {
      if (ag.active && !ag.skipAttach) {
        triggerGesture(ag, chosen.anim, chosen.anim === 'talk' ? 'talking' : chosen.expression, 3.6);
      }
    }
  };

  const closeDialogue = () => {
    dialogueState = null;
    for (const ag of agents) {
      if (ag.activeGesture === 'talk') {
        ag.activeGesture = null;
        ag.gestureTimer = 0;
      }
    }
  };

  const issueCommand = (
    cmd: CompanionCommand,
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: GlobalCompanionNavContext
  ): { mode: CompanionMode; feedback: string } => {
    const name = getDisplayName();
    if (activeId === 'none') {
      return { mode: 'off', feedback: '📱 Open the Companion Phone to invite Aswin or Sahishna.' };
    }
    if (cmd === 'dismiss') {
      setMode('off');
      return { mode, feedback: `👋 ${name} stepped aside — open Companion Phone anytime.` };
    }

    if (mode === 'off') {
      root.visible = true;
      for (const ag of agents) {
        if (ag.active && !ag.skipAttach) {
          attachAgentAvatar(ag);
          placeAgentNearPlayer(ag, playerPos, playerRotY, sampleY, navCtx);
        }
      }
    }

    if (cmd === 'call' || cmd === 'beside') {
      mode = 'beside';
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        ag.path = [];
        ag.comeTarget = null;
        if (ag.active && !ag.skipAttach) triggerGesture(ag, 'wave', 'happy', 2.0);
      }
      return { mode, feedback: `🤝 ${name} walking beside you!` };
    }
    if (cmd === 'follow') {
      mode = 'follow';
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        ag.comeTarget = null;
        if (ag.active && !ag.skipAttach) triggerGesture(ag, 'nod', 'smile', 1.2);
      }
      return { mode, feedback: `🚶 ${name} following behind you.` };
    }
    if (cmd === 'wait') {
      mode = 'wait';
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        ag.path = [];
        ag.comeTarget = null;
        if (ag.active && !ag.skipAttach) triggerGesture(ag, 'nod', 'smile', 1.3);
      }
      return { mode, feedback: `⏳ ${name} waiting right here.` };
    }
    if (cmd === 'come') {
      mode = 'beside';
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        const gx = playerPos.x + Math.cos(playerRotY) * ag.besideRight;
        const gz = playerPos.z - Math.sin(playerRotY) * ag.besideRight;
        ag.comeTarget = new THREE.Vector3(gx, playerPos.y, gz);
      }
      return { mode, feedback: `🏃 ${name} coming right over!` };
    }
    if (cmd === 'sit') {
      mode = 'sit';
      dialogueState = null;
      const usedIndices = new Set<number>();
      for (const ag of agents) {
        if (!ag.active || ag.skipAttach) continue;
        ag.path = [];
        ag.comeTarget = null;
        let chosenIdx = -1;
        let bestD = 9.0;
        if (navCtx?.seatCandidates) {
          for (let i = 0; i < navCtx.seatCandidates.length; i++) {
            if (usedIndices.has(i)) continue;
            const s = navCtx.seatCandidates[i];
            const dToPlayer = Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z);
            if (dToPlayer > 0.5 && dToPlayer < bestD) {
              bestD = dToPlayer;
              chosenIdx = i;
            }
          }
        }
        if (chosenIdx >= 0 && navCtx?.seatCandidates) {
          usedIndices.add(chosenIdx);
          const s = navCtx.seatCandidates[chosenIdx];
          ag.host.position.copy(s.position);
          ag.host.rotation.y = s.rotationY;
          ag.seatLabel = s.label;
        } else {
          ag.seatLabel = 'nearby';
        }
        ag.isSeated = true;
      }
      return { mode, feedback: `🪑 ${name} sat down nearby.` };
    }
    if (cmd === 'stand') {
      mode = 'beside';
      for (const ag of agents) {
        ag.isSeated = false;
        ag.seatLabel = '';
        if (ag.active && !ag.skipAttach) triggerGesture(ag, 'nod', 'smile', 1.0);
      }
      return { mode, feedback: `🧍 ${name} stood up and ready to walk.` };
    }
    if (cmd === 'explore') {
      mode = 'explore';
      dialogueState = null;
      for (const ag of agents) {
        ag.isSeated = false;
        ag.comeTarget = null;
        ag.exploreInspectTimer = 0;
        if (ag.active && !ag.skipAttach) {
          triggerGesture(ag, ag.id === 'sahishna' ? 'excited' : 'wave', 'happy', 1.8);
        }
      }
      return { mode, feedback: `🧭 ${name} exploring with you!` };
    }
    if (cmd === 'talk') {
      if (mode !== 'sit') mode = 'wait';
      openConversation(navCtx);
      return { mode, feedback: `💬 Talking with ${name}` };
    }
    return { mode, feedback: '' };
  };

  const cycleMode = (playerPos: THREE.Vector3, playerRotY: number): CompanionMode => {
    if (activeId === 'none') return 'off';
    if (mode === 'off') issueCommand('call', playerPos, playerRotY);
    else if (mode === 'beside' || mode === 'follow' || mode === 'explore') issueCommand('wait', playerPos, playerRotY);
    else issueCommand('dismiss', playerPos, playerRotY);
    return mode;
  };

  const notifyZoneChanged = (zoneLabel: string): string | null => {
    if (activeId === 'none' || mode === 'off' || mode === 'wait' || mode === 'sit') return null;
    if (aswinAgent.active && sahishnaAgent.active) {
      triggerGesture(aswinAgent, 'nod', 'happy', 1.6);
      triggerGesture(sahishnaAgent, 'look_around', 'happy', 2.2);
      return `Aswin & Sahishna: "Look at ${zoneLabel}!"`;
    }
    if (sahishnaAgent.active) {
      triggerGesture(sahishnaAgent, 'look_around', 'happy', 2.2);
      return `Sahishna: "Ooh Chechi, look at ${zoneLabel}!"`;
    }
    triggerGesture(aswinAgent, 'nod', 'happy', 1.6);
    return `Aswin: "We're at ${zoneLabel}!"`;
  };

  const getStatusLabel = (): string => {
    if (activeId === 'none') return '📱 Companions';
    const name = getDisplayName();
    switch (mode) {
      case 'follow':
        return `🚶 ${name}: Following`;
      case 'beside':
        return `🤝 ${name}: Beside You`;
      case 'wait':
        return dialogueState ? `💬 ${name}: Talking` : `⏳ ${name}: Waiting`;
      case 'sit':
        return `🪑 ${name}: Seated`;
      case 'explore':
        return `🧭 ${name}: Exploring`;
      default:
        return `🤝 Call ${name}`;
    }
  };

  const updateSingleAgent = (
    ag: CompanionAgentRuntime,
    other: CompanionAgentRuntime,
    clampedDt: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    playerSeated: boolean,
    sampleY: (x: number, z: number) => number | null,
    navCtx: GlobalCompanionNavContext | undefined,
    assignedVehicleSeat: CompanionVehicleSeat | null,
    transportOverride: CompanionTransportOverride | null
  ) => {
    if (!ag.active || ag.skipAttach || externalControl[ag.id]) return;
    attachAgentAvatar(ag);

    // Per-companion vehicle transport override (boarding walk, seated in own/shared vehicle, or waiting safely)
    if (transportOverride) {
      if (transportOverride.mode === 'seated') {
        ag.host.position.copy(transportOverride.position);
        ag.host.rotation.y = transportOverride.rotationY;
        ag.currentSpeed = 0;
        applyAvatarState(
          ag,
          transportOverride.anim ?? 'sit_chair',
          transportOverride.expression ?? 'happy',
          0,
          null,
          clampedDt
        );
        return;
      }
      if (transportOverride.mode === 'waiting_departure') {
        ag.currentSpeed = 0;
        applyAvatarState(ag, 'idle', 'smile', 0, null, clampedDt);
        return;
      }
      if (transportOverride.mode === 'swimming') {
        ag.host.position.copy(transportOverride.position);
        ag.host.rotation.y = transportOverride.rotationY;
        ag.currentSpeed = 2.6;
        applyAvatarState(
          ag,
          'walk',
          transportOverride.expression ?? 'smile',
          2.2,
          null,
          clampedDt
        );
        return;
      }
      if (transportOverride.mode === 'walking_to_vehicle') {
        const dx = transportOverride.position.x - ag.host.position.x;
        const dz = transportOverride.position.z - ag.host.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const spd = Math.min(5.2, Math.max(2.8, dist * 1.6));
          ag.currentSpeed = spd;
          const step = Math.min(dist, spd * clampedDt);
          let dirX = dx / dist;
          let dirZ = dz / dist;

          // Anti-stuck tangent detour if companion has stalled against an obstacle while approaching vehicle
          ag.stuckTimer += clampedDt;
          if (ag.stuckTimer > 0.85) {
            const moved = Math.hypot(ag.host.position.x - ag.stuckAnchorX, ag.host.position.z - ag.stuckAnchorZ);
            if (moved < 0.22) {
              // Steer tangentially around the obstacle
              const side = ag.id === 'aswin' ? 1 : -1;
              const tmpX = -dirZ * side;
              const tmpZ = dirX * side;
              dirX = tmpX * 0.72 + dirX * 0.28;
              dirZ = tmpZ * 0.72 + dirZ * 0.28;
              const len = Math.hypot(dirX, dirZ) || 1;
              dirX /= len;
              dirZ /= len;
              // If still wedged for > 2.2s, gently nudge closer along clear line
              if (ag.stuckTimer > 2.2) {
                const nudge = Math.min(dist, 2.2);
                const [rx, rz] = resolveCollisions(
                  ag.host.position.x + (dx / dist) * nudge,
                  ag.host.position.z + (dz / dist) * nudge,
                  navCtx
                );
                const ry = sampleY(rx, rz) ?? transportOverride.position.y;
                ag.host.position.set(rx, ry, rz);
                ag.stuckTimer = 0;
                ag.stuckAnchorX = rx;
                ag.stuckAnchorZ = rz;
              }
            } else {
              ag.stuckTimer = 0;
              ag.stuckAnchorX = ag.host.position.x;
              ag.stuckAnchorZ = ag.host.position.z;
            }
          }

          const [nx, nz] = resolveCollisions(
            ag.host.position.x + dirX * step,
            ag.host.position.z + dirZ * step,
            navCtx
          );
          const ny = sampleY(nx, nz) ?? transportOverride.position.y ?? ag.host.position.y;
          ag.host.position.set(nx, ny, nz);
          const targetRot = Math.atan2(dirX, dirZ);
          let diff = targetRot - ag.host.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ag.host.rotation.y += diff * Math.min(1, clampedDt * 10);
          applyAvatarState(ag, spd > 3.8 ? 'run' : 'walk', 'smile', spd, null, clampedDt);
        } else {
          ag.currentSpeed = 0;
          ag.stuckTimer = 0;
          applyAvatarState(ag, 'idle', 'happy', 0, null, clampedDt);
        }
        return;
      }
    }

    // Legacy single-vehicle passenger seat fallback
    if (assignedVehicleSeat) {
      ag.host.position.copy(assignedVehicleSeat.position);
      ag.host.rotation.y = assignedVehicleSeat.rotationY;
      ag.currentSpeed = 0;
      applyAvatarState(ag, 'sit_chair', 'happy', 0, null, clampedDt);
      return;
    }

    if (ag.gestureTimer > 0) {
      ag.gestureTimer = Math.max(0, ag.gestureTimer - clampedDt);
      if (ag.gestureTimer === 0) ag.activeGesture = null;
    }

    let moving = false;
    const isFollowingLike = mode === 'follow' || mode === 'beside' || mode === 'explore';
    let desiredX = ag.host.position.x;
    let desiredZ = ag.host.position.z;
    let hasTarget = false;

    const rightX = Math.cos(playerRotY);
    const rightZ = -Math.sin(playerRotY);
    const fwdX = Math.sin(playerRotY);
    const fwdZ = Math.cos(playerRotY);

    if (ag.comeTarget) {
      desiredX = ag.comeTarget.x;
      desiredZ = ag.comeTarget.z;
      hasTarget = true;
    } else if (isFollowingLike && !ag.isSeated) {
      if (mode === 'beside' || mode === 'explore') {
        desiredX = playerPos.x + rightX * ag.besideRight - fwdX * ag.besideBack;
        desiredZ = playerPos.z + rightZ * ag.besideRight - fwdZ * ag.besideBack;
      } else {
        desiredX = playerPos.x + rightX * ag.followRight - fwdX * ag.followBack;
        desiredZ = playerPos.z + rightZ * ag.followRight - fwdZ * ag.followBack;
      }
      hasTarget = true;
    }

    if (hasTarget) {
      const dxGoal = desiredX - ag.host.position.x;
      const dzGoal = desiredZ - ag.host.position.z;
      const distGoal = Math.hypot(dxGoal, dzGoal);

      if (distGoal > 20) {
        const [rx, rz] = resolveCollisions(desiredX, desiredZ, navCtx);
        const ry = sampleY(rx, rz) ?? playerPos.y;
        ag.host.position.set(rx, ry, rz);
        ag.host.rotation.y = playerRotY;
        ag.path = [];
        ag.comeTarget = null;
        ag.currentSpeed = 0;
      } else if (distGoal > 0.56) {
        ag.repathTimer -= clampedDt;
        if (navCtx?.navGrid && (ag.path.length === 0 || ag.repathTimer <= 0)) {
          ag.repathTimer = 0.65;
          const computed = navCtx.navGrid.findPath(ag.host.position.x, ag.host.position.z, desiredX, desiredZ);
          if (computed && computed.length > 0) ag.path = computed;
        }

        let tx = desiredX;
        let tz = desiredZ;
        while (ag.path.length > 0) {
          const wp = ag.path[0];
          if (Math.hypot(wp.x - ag.host.position.x, wp.z - ag.host.position.z) < 0.65) ag.path.shift();
          else {
            tx = wp.x;
            tz = wp.z;
            break;
          }
        }

        const dx = tx - ag.host.position.x;
        const dz = tz - ag.host.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05) {
          const targetSpd = distGoal > 4.0 ? Math.min(6.4, distGoal * 1.45) : Math.min(4.2, Math.max(1.75, distGoal * 1.65));
          ag.currentSpeed = THREE.MathUtils.lerp(ag.currentSpeed, targetSpd, Math.min(1, clampedDt * 8));
          const step = Math.min(d, ag.currentSpeed * clampedDt);
          let nx = ag.host.position.x + (dx / d) * step;
          let nz = ag.host.position.z + (dz / d) * step;

          // Keep personal space from Sishna so companions never block her
          const px = nx - playerPos.x;
          const pz = nz - playerPos.z;
          const pDist = Math.hypot(px, pz);
          if (pDist < 0.85 && pDist > 1e-4) {
            const push = 0.85 - pDist;
            nx += (px / pDist) * push;
            nz += (pz / pDist) * push;
          }

          // Mutual separation between Aswin & Sahishna so they never overlap
          if (other.active && !other.skipAttach) {
            const ox = nx - other.host.position.x;
            const oz = nz - other.host.position.z;
            const oDist = Math.hypot(ox, oz);
            if (oDist < 0.95 && oDist > 1e-4) {
              const push = (0.95 - oDist) * 0.6;
              nx += (ox / oDist) * push;
              nz += (oz / oDist) * push;
            }
          }

          const [rx, rz] = resolveCollisions(nx, nz, navCtx);
          const ny = sampleY(rx, rz);
          if (ny !== null) {
            const smoothY = THREE.MathUtils.lerp(ag.host.position.y, ny, Math.min(1, clampedDt * 14));
            ag.host.position.set(rx, Math.abs(ny - ag.host.position.y) > 0.6 ? ny : smoothY, rz);
          }

          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - ag.host.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ag.host.rotation.y += diff * Math.min(1, clampedDt * 9);
          moving = true;

          ag.stuckTimer += clampedDt;
          if (ag.stuckTimer > 1.6) {
            if (Math.hypot(ag.host.position.x - ag.stuckAnchorX, ag.host.position.z - ag.stuckAnchorZ) < 0.25) {
              ag.path = [];
              ag.repathTimer = 0;
              if (distGoal > 6.5) placeAgentNearPlayer(ag, playerPos, playerRotY, sampleY, navCtx);
            }
            ag.stuckTimer = 0;
            ag.stuckAnchorX = ag.host.position.x;
            ag.stuckAnchorZ = ag.host.position.z;
          }
        }
      } else {
        ag.currentSpeed = THREE.MathUtils.lerp(ag.currentSpeed, 0, Math.min(1, clampedDt * 10));
        ag.path = [];
        if (ag.comeTarget) {
          ag.comeTarget = null;
          triggerGesture(ag, 'wave', 'happy', 1.8);
        }
      }
    } else {
      ag.currentSpeed = THREE.MathUtils.lerp(ag.currentSpeed, 0, Math.min(1, clampedDt * 10));
    }

    const distToSishna = Math.hypot(playerPos.x - ag.host.position.x, playerPos.z - ag.host.position.z);
    if (!moving && !ag.isSeated && (dialogueState || distToSishna < 4.5)) {
      const lookRot = Math.atan2(playerPos.x - ag.host.position.x, playerPos.z - ag.host.position.z);
      let diff = lookRot - ag.host.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ag.host.rotation.y += diff * Math.min(1, clampedDt * 4.5);
    }

    const lookAt = distToSishna < 6.5 ? tmpLookVec.copy(playerPos) : null;

    let anim: FamilyAnimationMode = 'idle';
    let expr: FamilyExpression = distToSishna < 3.2 ? 'smile' : 'neutral';
    if (moving) {
      anim = ag.currentSpeed > 3.6 ? 'run' : 'walk';
      expr = mode === 'explore' || ag.id === 'sahishna' ? 'smile' : 'neutral';
      ag.exploreInspectTimer = 0;
    } else if (ag.isSeated || (playerSeated && isFollowingLike)) {
      anim = 'sit_chair';
      expr = dialogueState ? 'talking' : 'smile';
    } else if (dialogueState) {
      anim = ag.activeGesture ?? 'talk';
      expr = ag.gestureTimer > 0 ? ag.activeGestureExpr : 'smile';
    } else if (ag.activeGesture && ag.gestureTimer > 0) {
      anim = ag.activeGesture;
      expr = ag.activeGestureExpr;
    } else if (mode === 'explore') {
      ag.exploreInspectTimer += clampedDt;
      if (ag.exploreInspectTimer > 3.0 && ag.exploreInspectTimer < 7.0) {
        anim = 'look_around';
        expr = 'happy';
      } else {
        anim = 'idle';
        expr = 'smile';
        if (ag.exploreInspectTimer >= 8.8) ag.exploreInspectTimer = 0;
      }
    }

    applyAvatarState(ag, anim, expr, ag.currentSpeed, lookAt, clampedDt);
  };

  const update = (
    dt: number,
    _elapsed: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    playerSeated: boolean,
    sampleY: (x: number, z: number) => number | null,
    navCtx?: GlobalCompanionNavContext
  ) => {
    if (activeId === 'none' || mode === 'off') return;
    const clampedDt = Math.min(dt, 0.05);

    // Assign passenger seats or per-companion transport overrides
    let seatIdx = 0;
    const activeVisibleAgents = agents.filter((a) => a.active && !a.skipAttach);
    for (const ag of activeVisibleAgents) {
      const other = ag === aswinAgent ? sahishnaAgent : aswinAgent;
      const override = transportOverrides ? (transportOverrides[ag.id] ?? null) : null;
      const seat = !override && vehicleSeats && seatIdx < vehicleSeats.length ? vehicleSeats[seatIdx++] : null;
      updateSingleAgent(ag, other, clampedDt, playerPos, playerRotY, playerSeated, sampleY, navCtx, seat, override);
    }
  };

  const aswinDivingHelmet = createUnderwaterDivingHelmet(1.08);
  aswinDivingHelmet.position.set(0, 1.62, 0.02);
  aswinAgent.host.add(aswinDivingHelmet);

  const sahishnaDivingHelmet = createUnderwaterDivingHelmet(0.94);
  sahishnaDivingHelmet.position.set(0, 1.44, 0.02);
  sahishnaAgent.host.add(sahishnaDivingHelmet);

  const setDivingHelmetVisible = (visible: boolean) => {
    aswinDivingHelmet.visible = visible && aswinAgent.active && !aswinAgent.skipAttach;
    sahishnaDivingHelmet.visible = visible && sahishnaAgent.active && !sahishnaAgent.skipAttach;
  };

  const getPrimaryAgent = (): CompanionAgentRuntime =>
    aswinAgent.active && !aswinAgent.skipAttach ? aswinAgent : sahishnaAgent;

  return {
    root,
    getActiveId: () => activeId,
    getActiveMembers: () => ({ aswin: aswinAgent.active, sahishna: sahishnaAgent.active }),
    setActiveCompanion,
    setWorldTheme,
    setDivingHelmetVisible,
    setVehiclePassengerSeats,
    setVehicleTransportOverrides,
    setExternalControl,
    disembarkCompanionTo,
    getMode: () => mode,
    getDialogueState: () => dialogueState,
    getStatusLabel,
    getPosition: () => {
      const p = getPrimaryAgent().host;
      return {
        x: Number(p.position.x.toFixed(3)),
        y: Number(p.position.y.toFixed(3)),
        z: Number(p.position.z.toFixed(3)),
        rotY: Number(p.rotation.y.toFixed(3)),
      };
    },
    getPositions: () => ({
      aswin:
        aswinAgent.active && !aswinAgent.skipAttach
          ? {
              x: Number(aswinAgent.host.position.x.toFixed(3)),
              y: Number(aswinAgent.host.position.y.toFixed(3)),
              z: Number(aswinAgent.host.position.z.toFixed(3)),
              rotY: Number(aswinAgent.host.rotation.y.toFixed(3)),
            }
          : null,
      sahishna:
        sahishnaAgent.active && !sahishnaAgent.skipAttach
          ? {
              x: Number(sahishnaAgent.host.position.x.toFixed(3)),
              y: Number(sahishnaAgent.host.position.y.toFixed(3)),
              z: Number(sahishnaAgent.host.position.z.toFixed(3)),
              rotY: Number(sahishnaAgent.host.rotation.y.toFixed(3)),
            }
          : null,
    }),
    getAnimationMode: () => {
      const p = getPrimaryAgent();
      return p.id === 'sahishna'
        ? getSharedSahishnaAvatar().getMode()
        : getSharedAswinAvatar().getMode();
    },
    getExpression: () => {
      const p = getPrimaryAgent();
      return p.id === 'sahishna'
        ? getSharedSahishnaAvatar().getExpression()
        : getSharedAswinAvatar().getExpression();
    },
    setMode,
    issueCommand,
    selectDialogueTopic,
    closeDialogue,
    cycleMode,
    notifyZoneChanged,
    update,
    dispose() {
      const aswin = getSharedAswinAvatar();
      const sahishna = getSharedSahishnaAvatar();
      if (aswin.root.parent === aswinAgent.host) aswinAgent.host.remove(aswin.root);
      if (sahishna.root.parent === sahishnaAgent.host) sahishnaAgent.host.remove(sahishna.root);
    },
  };
}
