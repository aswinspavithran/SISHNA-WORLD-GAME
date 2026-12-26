import * as THREE from 'three';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from '../paradise_island/harbourNav';
import { createAswinCompanion } from './aswinCompanion';
import { createCampusMaterials } from './campusMaterials';
import {
  type BuiltCampusWorld,
  type CampusAerialMarker,
  type CampusBoxCollider,
  type CampusCircleCollider,
  type CampusHUDState,
  type CampusInteractable,
  type CampusPlayableTextures,
  type CollegeCampusId,
  type CompanionCommand,
  type CompanionMode,
} from './campusTypes';
import { buildGecThrissurCampusWorld } from './gecThrissurCampusBuilder';
import { buildHuggamugCafeWorld } from './huggamugCafeBuilder';
import { buildJyothiCampusWorld, JYOTHI_CANTEEN_MENU } from './jyothiCampusBuilder';
import { buildRapidTechWorld } from './rapidTechBuilder';
import { EceStudentManager } from './eceStudentManager';
import type { EceStudentId } from './eceStudentsData';
import { NpcNameLabelSystem } from './npcNameLabelSystem';
import { GectFacultyManager } from './gectFacultyManager';
import type { GectFacultyId } from './gectFacultyData';
import { GectCampusCrowdManager } from './gectCampusCrowdManager';
import { JyothiSpecialNpcManager } from './jyothiSpecialNpcManager';
import type { JyothiSpecialNpcId } from './jyothiSpecialNpcsData';
import { JyothiCampusPopulationManager } from './jyothiCampusPopulationManager';
import { universalInteraction } from '../../interactionSystem';

export interface CollegeCampusPlayableHandle {
  campusId: CollegeCampusId;
  group: THREE.Group;
  onEnter(avatar: SishnaAvatar, camera: THREE.PerspectiveCamera, initialZoneId?: string): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): CampusHUDState;
  triggerInteract(): boolean;
  interactWithId(id: string): boolean;
  setActiveModal(modal: null | 'directory', zoneId?: string): void;
  cycleCompanionMode(): CompanionMode;
  issueCompanionCommand(cmd: CompanionCommand): CompanionMode;
  selectCompanionDialogueTopic(topicIndex: number): void;
  closeCompanionDialogue(): void;
  selectEceDialogueTopic(topicIndex: number): void;
  closeEceDialogue(): void;
  openEceStudentDialogue(studentId: EceStudentId): boolean;
  getEceStudentsDebugState(): ReturnType<EceStudentManager['getDebugState']> | null;
  selectFacultyDialogueTopic(topicIndex: number): void;
  closeFacultyDialogue(): void;
  openFacultyDialogue(facultyId: GectFacultyId): boolean;
  getFacultyDebugState(): ReturnType<GectFacultyManager['getDebugState']> | null;
  getCampusCrowdDebugState(): ReturnType<GectCampusCrowdManager['getDebugState']> | null;
  openJyothiSpecialDialogue(npcId: JyothiSpecialNpcId): boolean;
  getJyothiSpecialDebugState(): ReturnType<JyothiSpecialNpcManager['getDebugState']> | null;
  getJyothiPopulationDebugState(): ReturnType<JyothiCampusPopulationManager['getDebugState']> | null;
  setNpcNameLabelsEnabled(enabled: boolean): void;
  toggleNpcNameLabels(): boolean;
  getNpcLabelsDebugState(): ReturnType<NpcNameLabelSystem['getStats']> | null;
  getCompanionDebugState(): {
    mode: CompanionMode;
    anim: string;
    expression: string;
    pos: { x: number; y: number; z: number; rotY: number };
  };
  setAswinVehicleOverride(override: import('../../globalCompanion').CompanionTransportOverride | null): void;
  setCompanionExternalControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
  disembarkAswinTo(pos: THREE.Vector3, rotY: number): void;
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
  setXpHook(fn: (xp: number, reason: string) => void): void;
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
        gl_FragColor = vec4(0.03, 0.03, 0.06, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildCollegeCampusScene(
  campusId: CollegeCampusId,
  textures: CampusPlayableTextures
): CollegeCampusPlayableHandle {
  const group = new THREE.Group();
  group.name =
    campusId === 'jyothi_engineering_college'
      ? 'JyothiEngineeringCollegePlayableScene'
      : campusId === 'gec_thrissur'
        ? 'GecThrissurPlayableScene'
        : campusId === 'huggamug_cafe'
          ? 'HuggamugCafePlayableScene'
          : 'RapidTechPlayableScene';

  const mats = createCampusMaterials(textures);
  const interactables: CampusInteractable[] = [];
  const boxColliders: CampusBoxCollider[] = [];
  const circleColliders: CampusCircleCollider[] = [];

  const world: BuiltCampusWorld =
    campusId === 'jyothi_engineering_college'
      ? buildJyothiCampusWorld(mats, interactables, boxColliders, circleColliders)
      : campusId === 'gec_thrissur'
        ? buildGecThrissurCampusWorld(mats, interactables, boxColliders, circleColliders)
        : campusId === 'huggamug_cafe'
          ? buildHuggamugCafeWorld(mats, interactables, boxColliders, circleColliders)
          : buildRapidTechWorld(mats, interactables, boxColliders, circleColliders);
  group.add(world.group);

  // Streamed Outer Campus / Grounds Perimeter Ring & Activity Lawns
  const openWorldExp = buildOpenWorldExpansion(campusId);
  group.add(openWorldExp.group);

  const companion = createAswinCompanion();
  let aswinExternallyControlled = false;
  group.add(companion.root);

  const contactShadow = createContactShadow();
  group.add(contactShadow);
  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  const PLAYER_RADIUS = 0.42;
  const navGrid = new HarbourNavGrid({
    minX: world.bounds.minX,
    maxX: world.bounds.maxX,
    minZ: world.bounds.minZ,
    maxZ: world.bounds.maxZ,
    cellSize: world.navCellSize ?? 1.5,
    agentRadius: PLAYER_RADIUS + 0.08,
    sampleWalkableY: world.sampleWalkableY,
    boxColliders,
    circleColliders,
  });

  // Local campus-only floating name labels (GECT & Jyothi Engineering College)
  const nameLabels: NpcNameLabelSystem | null =
    campusId === 'gec_thrissur' || campusId === 'jyothi_engineering_college'
      ? new NpcNameLabelSystem()
      : null;
  if (nameLabels) {
    group.add(nameLabels.group);
  }

  // Strictly GECT-only local NPC systems (never instantiated in Jyothi, Rapid Tech, Huggamug, or other worlds)
  const eceStudents: EceStudentManager | null =
    campusId === 'gec_thrissur'
      ? new EceStudentManager({
          navGrid,
          boxColliders,
          circleColliders,
          sampleWalkableY: world.sampleWalkableY,
          nameLabels: nameLabels ?? undefined,
        })
      : null;
  if (eceStudents) {
    group.add(eceStudents.group);
  }

  const gectFaculty: GectFacultyManager | null =
    campusId === 'gec_thrissur' && nameLabels
      ? new GectFacultyManager({
          navGrid,
          boxColliders,
          circleColliders,
          sampleWalkableY: world.sampleWalkableY,
          nameLabels,
        })
      : null;
  if (gectFaculty) {
    group.add(gectFaculty.group);
  }

  const gectCrowd: GectCampusCrowdManager | null =
    campusId === 'gec_thrissur' && nameLabels
      ? new GectCampusCrowdManager({
          sampleWalkableY: world.sampleWalkableY,
          nameLabels,
        })
      : null;
  if (gectCrowd) {
    group.add(gectCrowd.group);
  }

  // Strictly Jyothi-only local NPC systems (Sneha, Indrajith, Jyothi Anusree + full campus population)
  const jyothiSpecial: JyothiSpecialNpcManager | null =
    campusId === 'jyothi_engineering_college' && nameLabels
      ? new JyothiSpecialNpcManager({
          navGrid,
          boxColliders,
          circleColliders,
          sampleWalkableY: world.sampleWalkableY,
          nameLabels,
        })
      : null;
  if (jyothiSpecial) {
    group.add(jyothiSpecial.group);
  }

  const jyothiPopulation: JyothiCampusPopulationManager | null =
    campusId === 'jyothi_engineering_college' && nameLabels
      ? new JyothiCampusPopulationManager({
          sampleWalkableY: world.sampleWalkableY,
          nameLabels,
        })
      : null;
  if (jyothiPopulation) {
    group.add(jyothiPopulation.group);
  }

  const zoneById = new Map(world.zones.map((z) => [z.id, z]));
  const doorById = new Map(world.doors.map((d) => [d.id, d]));

  const campusName =
    campusId === 'jyothi_engineering_college'
      ? 'JYOTHI ENGINEERING COLLEGE'
      : campusId === 'gec_thrissur'
        ? 'GEC THRISSUR (GECT)'
        : campusId === 'huggamug_cafe'
          ? 'HUGGA MUG CAFFE'
          : 'RAPID TECH PROJECT CENTRE';
  const campusSubtitle =
    campusId === 'jyothi_engineering_college'
      ? 'Cheruthuruthy, Thrissur, Kerala'
      : campusId === 'gec_thrissur'
        ? 'Ramavarmapuram, Thrissur, Kerala'
        : campusId === 'huggamug_cafe'
          ? 'Evening String-Light Courtyard, Kerala'
          : 'Robotics & Embedded Systems, Thrissur';

  // ==================== RUNTIME STATE ====================
  let isActive = false;
  let activeAvatar: SishnaAvatar | null = null;
  let footstepHook: ((surface: 'stone' | 'wood' | 'grass' | 'sand') => void) | null = null;
  let xpHook: ((xp: number, reason: string) => void) | null = null;
  let footstepTimer = 0;

  const defaultZone = world.zones[0];
  const playerPos = new THREE.Vector3(defaultZone.spawnX, 0.08, defaultZone.spawnZ);
  let playerRotY = defaultZone.spawnRotY;
  let smoothMoveSpeed = 0;

  let isSeated = false;
  let seatedLabel = '';
  let seatExitPos = new THREE.Vector3();
  let activeSwingSeat: THREE.Object3D | null = null;
  let activeSwingId: string | null = null;
  const tmpSwingPos = new THREE.Vector3();

  const LEMON_TEA_BLENDS = [
    'Classic Kerala Lemon Tea',
    'Ginger-Mint Lemon Tea',
    'Honey-Spiced Lemon Tea',
  ] as const;
  let lemonTeaBlendIdx = 0;
  let lemonTeaOrdered = false;
  let lemonTeaCupsEnjoyed = 0;

  let activeModal: null | 'directory' = null;
  let selectedDirectoryZoneId = defaultZone.id;
  const discoveredZones = new Set<string>();
  const rewardedInteractables = new Set<string>();
  let xpEarnedSession = 0;

  let lastZoneId = '';
  let zoneBannerText = '';
  let zoneBannerTimer = 0;
  let companionNote = '';

  let nearestInteractable: CampusInteractable | null = null;

  let activePath: NavWaypoint[] = [];
  let pendingInteractable: CampusInteractable | null = null;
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
  let camPitch = 0.26;
  let camDist = 7.6;
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();

  const aerialTarget = world.defaultAerialTarget.clone();
  let aerialYaw = 0;
  let aerialPitch = 0.78;
  let aerialDist = world.defaultAerialDist;
  let selectedAerialDest: string | null = null;

  const aerialMarkers: CampusAerialMarker[] = world.zones.map((z) => ({
    id: z.id,
    index: z.index,
    label: z.shortLabel,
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

  const showFeedback = (msg: string, duration = 2.8) => {
    navFeedback = msg;
    navFeedbackTimer = duration;
  };

  const awardXp = (xp: number, reason: string) => {
    if (xp <= 0) return;
    xpEarnedSession += xp;
    xpHook?.(xp, reason);
  };

  const clearAutoWalk = () => {
    activePath = [];
    pendingInteractable = null;
    autoWalkLabel = '';
    destMarker.hide();
  };

  const resolvePlayerCollisions = (x: number, z: number): [number, number] => {
    let rx = THREE.MathUtils.clamp(x, world.bounds.minX + 1, world.bounds.maxX - 1);
    let rz = THREE.MathUtils.clamp(z, world.bounds.minZ + 1, world.bounds.maxZ - 1);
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
          const dL = Math.abs(rx - b.minX);
          const dR = Math.abs(b.maxX - rx);
          const dT = Math.abs(rz - b.minZ);
          const dB = Math.abs(b.maxZ - rz);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) rx = b.minX - PLAYER_RADIUS;
          else if (m === dR) rx = b.maxX + PLAYER_RADIUS;
          else if (m === dT) rz = b.minZ - PLAYER_RADIUS;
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

  const standUp = () => {
    if (!isSeated) return;
    isSeated = false;
    seatedLabel = '';
    if (activeSwingId) {
      world.onCustomAction?.('swing_exit', activeSwingId);
      activeSwingId = null;
      activeSwingSeat = null;
    }
    playerPos.copy(seatExitPos);
    if (activeAvatar) {
      activeAvatar.root.position.copy(playerPos);
      activeAvatar.setMode('idle');
    }
  };

  const executeInteractable = (inter: CampusInteractable): boolean => {
    if ((inter.kind === 'sit' || inter.kind === 'swing_sit') && inter.seatPosition) {
      clearAutoWalk();
      isSeated = true;
      seatedLabel = inter.label;
      seatExitPos.copy(inter.exitPosition ?? playerPos);
      playerPos.copy(inter.seatPosition);
      playerRotY = inter.seatRotationY ?? playerRotY;
      if (inter.kind === 'swing_sit' && inter.swingSeatObject && inter.customActionId) {
        activeSwingSeat = inter.swingSeatObject;
        activeSwingId = inter.customActionId;
        world.onCustomAction?.('swing_enter', inter.customActionId);
      } else {
        activeSwingSeat = null;
        activeSwingId = null;
      }
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
        activeAvatar.setMode('sit_chair');
      }
      if (!rewardedInteractables.has(inter.id) && inter.xpReward) {
        rewardedInteractables.add(inter.id);
        awardXp(inter.xpReward, inter.label);
      }
      if (campusId === 'huggamug_cafe' && lemonTeaOrdered) {
        lemonTeaCupsEnjoyed += 1;
        const blend = LEMON_TEA_BLENDS[lemonTeaBlendIdx];
        if (!rewardedInteractables.has('hm_enjoy_lemon_tea')) {
          rewardedInteractables.add('hm_enjoy_lemon_tea');
          awardXp(25, `Enjoyed ${blend} at HUGGA MUG Caffe`);
        }
        showFeedback(`🍋 Enjoying steaming ${blend} at ${inter.label}! (Cups: ${lemonTeaCupsEnjoyed})`, 4.0);
      } else if (inter.kind === 'swing_sit') {
        showFeedback(`Swinging on ${inter.label}! Press E or move to hop off.`, 3.4);
      } else {
        showFeedback(`Seated at ${inter.label}`);
      }
      return true;
    }

    if (inter.kind === 'lemon_tea_order') {
      lemonTeaOrdered = true;
      const blend = LEMON_TEA_BLENDS[lemonTeaBlendIdx];
      lemonTeaBlendIdx = (lemonTeaBlendIdx + 1) % LEMON_TEA_BLENDS.length;
      world.onCustomAction?.('order_lemon_tea', blend);
      if (!rewardedInteractables.has(inter.id) && inter.xpReward) {
        rewardedInteractables.add(inter.id);
        awardXp(inter.xpReward, `Ordered ${blend}`);
      }
      showFeedback(`🍋 Ordered ${blend}! Take a seat at any courtyard bench to enjoy it.`, 4.2);
      return true;
    }

    if (inter.kind === 'door_toggle' && inter.doorId) {
      const door = doorById.get(inter.doorId);
      if (!door) return false;
      door.isOpen = !door.isOpen;
      const col = boxColliders.find((b) => b.id === door.colliderId);
      if (col) col.enabled = !door.isOpen;
      showFeedback(`${inter.label}: ${door.isOpen ? 'Opened' : 'Closed'}`);
      return true;
    }

    if (inter.kind === 'directory_open') {
      clearAutoWalk();
      activeModal = 'directory';
      selectedDirectoryZoneId = world.getZoneInfo(playerPos.x, playerPos.z).id;
      if (!rewardedInteractables.has(inter.id) && inter.xpReward) {
        rewardedInteractables.add(inter.id);
        awardXp(inter.xpReward, inter.label);
      }
      return true;
    }

    if (inter.kind === 'canteen_snack' && campusId === 'jyothi_engineering_college') {
      clearAutoWalk();
      universalInteraction.open({
        id: 'jec_canteen_menu',
        title: 'Jyothi College Canteen',
        subtitle: 'Select Kerala meals, snacks & beverages — then sit at any dining table to enjoy!',
        categoryIcon: '🍛',
        options: JYOTHI_CANTEEN_MENU.slice(0, 8).map((item, idx) => ({
          id: `canteen_${item.id}`,
          label: `${item.name} (${item.price})`,
          icon: item.icon,
          primary: idx === 0,
          onConfirm: () => {
            const reply = world.onCustomAction?.('canteen_snack', item.id);
            if (!rewardedInteractables.has(inter.id) && inter.xpReward) {
              rewardedInteractables.add(inter.id);
              awardXp(inter.xpReward, `Ordered ${item.name}`);
            }
            showFeedback(
              reply ?? `Ordered ${item.icon} ${item.name}! Take a seat at any canteen table.`,
              4.2
            );
          },
        })),
      });
      return true;
    }

    // Lab equipment, experiments, room toggles, writing boards, cupboards, washbasins, water purifiers
    let customMsg: string | void = undefined;
    if (inter.customActionId) {
      customMsg = world.onCustomAction?.(inter.kind, inter.customActionId);
      if (inter.customActionId.startsWith('floor_teleport:')) {
        const ny = world.sampleWalkableY(playerPos.x, playerPos.z);
        if (ny !== null) {
          playerPos.y = ny;
          if (activeAvatar) {
            activeAvatar.root.position.y = ny;
          }
        }
      }
    } else if (campusId === 'rapid_tech') {
      customMsg = world.onCustomAction?.('boost_demo', inter.id);
    }

    if (!rewardedInteractables.has(inter.id) && inter.xpReward) {
      rewardedInteractables.add(inter.id);
      awardXp(inter.xpReward, inter.label);
      showFeedback(
        customMsg ? `✦ ${customMsg} (+${inter.xpReward} XP)` : `✦ ${inter.label} (+${inter.xpReward} XP)`,
        3.6
      );
    } else {
      showFeedback(customMsg ? `✦ ${customMsg}` : `✦ Exploring ${inter.label}`, 3.2);
    }

    if (inter.deptId) {
      selectedDirectoryZoneId = inter.deptId;
    }
    return true;
  };

  const closeAllLocalNpcDialogues = () => {
    eceStudents?.closeDialogue();
    gectFaculty?.closeDialogue();
    gectCrowd?.closeDialogue();
    jyothiSpecial?.closeDialogue();
    jyothiPopulation?.closeDialogue();
  };

  const hasAnyLocalNpcDialogueOpen = () =>
    Boolean(
      eceStudents?.getDialogueState() ||
        gectFaculty?.getDialogueState() ||
        gectCrowd?.getDialogueState() ||
        jyothiSpecial?.getDialogueState() ||
        jyothiPopulation?.getDialogueState()
    );

  const triggerInteract = (): boolean => {
    if (hasAnyLocalNpcDialogueOpen()) {
      closeAllLocalNpcDialogues();
      return true;
    }
    if (isSeated) {
      standUp();
      return true;
    }
    if (nearestInteractable) {
      if (nearestInteractable.kind === 'npc_talk') {
        companion.closeDialogue();
        closeAllLocalNpcDialogues();
        if (nearestInteractable.id.startsWith('faculty_npc_') && gectFaculty) {
          const fid = nearestInteractable.id.replace(/^faculty_npc_/, '') as GectFacultyId;
          return gectFaculty.openDialogue(fid);
        }
        if (nearestInteractable.id.startsWith('crowd_npc_') && gectCrowd) {
          const cid = nearestInteractable.id.replace(/^crowd_npc_/, '');
          return gectCrowd.openDialogue(cid);
        }
        if (nearestInteractable.id.startsWith('ece_npc_') && eceStudents) {
          const sid = nearestInteractable.id.replace(/^ece_npc_/, '') as EceStudentId;
          return eceStudents.openDialogue(sid);
        }
        if (nearestInteractable.id.startsWith('jec_special_npc_') && jyothiSpecial) {
          const jid = nearestInteractable.id.replace(/^jec_special_npc_/, '') as JyothiSpecialNpcId;
          return jyothiSpecial.openDialogue(jid);
        }
        if (nearestInteractable.id.startsWith('jec_pop_npc_') && jyothiPopulation) {
          const pid = nearestInteractable.id.replace(/^jec_pop_npc_/, '');
          return jyothiPopulation.openDialogue(pid);
        }
      }
      return executeInteractable(nearestInteractable);
    }
    return false;
  };

  const interactWithId = (id: string): boolean => {
    if (id.startsWith('faculty_npc_') && gectFaculty) {
      const fid = id.replace(/^faculty_npc_/, '') as GectFacultyId;
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return gectFaculty.openDialogue(fid);
    }
    if (id.startsWith('crowd_npc_') && gectCrowd) {
      const cid = id.replace(/^crowd_npc_/, '');
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return gectCrowd.openDialogue(cid);
    }
    if (id.startsWith('ece_npc_') && eceStudents) {
      const sid = id.replace(/^ece_npc_/, '') as EceStudentId;
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return eceStudents.openDialogue(sid);
    }
    if (id.startsWith('jec_special_npc_') && jyothiSpecial) {
      const jid = id.replace(/^jec_special_npc_/, '') as JyothiSpecialNpcId;
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return jyothiSpecial.openDialogue(jid);
    }
    if (id.startsWith('jec_pop_npc_') && jyothiPopulation) {
      const pid = id.replace(/^jec_pop_npc_/, '');
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return jyothiPopulation.openDialogue(pid);
    }
    const found = interactables.find((i) => i.id === id);
    if (!found) return false;
    return executeInteractable(found);
  };

  const walkToPoint = (tx: number, tz: number, label = ''): boolean => {
    if (isSeated) standUp();
    const path = navGrid.findPath(playerPos.x, playerPos.z, tx, tz);
    if (!path || path.length === 0) {
      showFeedback('Path blocked — try another walkway');
      return false;
    }
    activePath = path;
    pendingInteractable = null;
    autoWalkLabel = label;
    const end = path[path.length - 1];
    destMarker.show(end.x, (world.sampleWalkableY(end.x, end.z) ?? 0.08) + 0.04, end.z, 'move');
    stuckTimer = 0;
    stuckAnchorX = playerPos.x;
    stuckAnchorZ = playerPos.z;
    if (cameraMode === 'aerial') {
      cameraMode = 'follow';
    }
    return true;
  };

  const walkToDestination = (zoneId: string): boolean => {
    const z = zoneById.get(zoneId);
    if (!z) return false;
    selectedAerialDest = zoneId;
    activeModal = null;
    const ok = walkToPoint(z.walkX, z.walkZ, z.label);
    if (ok) {
      showFeedback(`Walking to ${z.label}…`);
    }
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
    aerialTarget.copy(world.defaultAerialTarget);
    aerialYaw = 0;
    aerialPitch = 0.78;
    aerialDist = world.defaultAerialDist;
    selectedAerialDest = null;
  };

  const focusAerialDestination = (zoneId: string) => {
    const z = zoneById.get(zoneId);
    if (!z) return;
    cameraMode = 'aerial';
    selectedAerialDest = zoneId;
    aerialTarget.set(z.aerialX, 4, z.aerialZ);
    aerialDist = z.aerialFocusDist;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const code = e.code;
    keys.add(code);
    if (code === 'KeyE') {
      triggerInteract();
    } else if (code === 'KeyV') {
      toggleCameraMode();
    } else if (code === 'KeyC') {
      const m = companion.cycleMode(playerPos, playerRotY);
      showFeedback(
        m === 'follow'
          ? 'Aswin is walking with you across campus'
          : m === 'wait'
            ? 'Aswin will wait here'
            : 'Exploring solo'
      );
    } else if (code === 'Escape') {
      if (hasAnyLocalNpcDialogueOpen()) {
        closeAllLocalNpcDialogues();
      } else if (activeModal) {
        activeModal = null;
      } else if (cameraMode === 'aerial') {
        setCameraMode('follow');
      } else if (isSeated) {
        standUp();
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onEnter = (avatar: SishnaAvatar, camera: THREE.PerspectiveCamera, initialZoneId?: string) => {
    isActive = true;
    activeAvatar = avatar;
    keys.clear();
    clearAutoWalk();
    isSeated = false;
    activeModal = null;
    cameraMode = 'follow';

    eceStudents?.preloadAll();
    gectFaculty?.preloadAll();
    gectCrowd?.preloadAll();
    jyothiSpecial?.preloadAll();
    jyothiPopulation?.preloadAll();
    closeAllLocalNpcDialogues();

    const spawnZone = (initialZoneId && zoneById.get(initialZoneId)) || defaultZone;
    const sy = world.sampleWalkableY(spawnZone.spawnX, spawnZone.spawnZ) ?? 0.08;
    playerPos.set(spawnZone.spawnX, sy, spawnZone.spawnZ);
    playerRotY = spawnZone.spawnRotY;
    camYaw = spawnZone.camYaw;
    camPitch = 0.26;
    camDist = world.defaultCamDist ?? 7.6;

    // Inside Aswin's Special Surprise, Aswin always accompanies Sishna automatically on entry
    companion.setMode('beside', playerPos, playerRotY);

    avatar.root.position.copy(playerPos);
    avatar.root.rotation.set(0, playerRotY, 0);
    avatar.setMode('idle');

    // Position camera immediately behind Sishna
    const desiredCamX = playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const desiredCamY = playerPos.y + 1.55 + Math.sin(camPitch) * camDist;
    const desiredCamZ = playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camCurrentPos.set(desiredCamX, desiredCamY, desiredCamZ);
    camCurrentLook.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    lastZoneId = spawnZone.id;
    discoveredZones.add(spawnZone.id);
    zoneBannerText = spawnZone.title;
    zoneBannerTimer = 3.2;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  };

  const onExit = () => {
    isActive = false;
    activeAvatar = null;
    keys.clear();
    clearAutoWalk();
    activeModal = null;
    closeAllLocalNpcDialogues();
    companion.setMode('off');
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };

  const update = (dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera) => {
    if (!isActive) return;
    const clampedDt = Math.min(dt, 0.05);

    // Animate doors & campus dynamic props (e.g. Mechatronics robotic arm)
    for (const d of world.doors) {
      const target = d.isOpen ? d.openRotY : d.closedRotY;
      d.currentRotY = THREE.MathUtils.lerp(d.currentRotY, target, Math.min(1, clampedDt * 8));
      d.pivot.rotation.y = d.currentRotY;
    }
    world.updateDynamic?.(clampedDt, elapsed, playerPos);
    destMarker.update(clampedDt, elapsed);

    if (zoneBannerTimer > 0) zoneBannerTimer = Math.max(0, zoneBannerTimer - clampedDt);
    if (navFeedbackTimer > 0) {
      navFeedbackTimer = Math.max(0, navFeedbackTimer - clampedDt);
      if (navFeedbackTimer === 0) navFeedback = '';
    }

    // Aerial View panning & camera
    if (cameraMode === 'aerial') {
      let panX = 0;
      let panZ = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) panZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) panZ += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) panX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) panX += 1;
      if (panX !== 0 || panZ !== 0) {
        const len = Math.hypot(panX, panZ);
        const spd = Math.max(42, aerialDist * 0.42) * clampedDt;
        const cosY = Math.cos(aerialYaw);
        const sinY = Math.sin(aerialYaw);
        aerialTarget.x = THREE.MathUtils.clamp(
          aerialTarget.x + ((panX / len) * cosY + (panZ / len) * sinY) * spd,
          world.bounds.minX,
          world.bounds.maxX
        );
        aerialTarget.z = THREE.MathUtils.clamp(
          aerialTarget.z + (-(panX / len) * sinY + (panZ / len) * cosY) * spd,
          world.bounds.minZ,
          world.bounds.maxZ
        );
      }

      const goalPos = new THREE.Vector3(
        aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist,
        aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
        aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist
      );
      camCurrentPos.lerp(goalPos, Math.min(1, clampedDt * 6));
      camCurrentLook.lerp(aerialTarget, Math.min(1, clampedDt * 6));
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
      camera.updateMatrixWorld();

      // Project numbered campus markers
      for (const m of aerialMarkers) {
        const zDef = zoneById.get(m.id);
        projVec.set(m.worldX, zDef ? zDef.aerialY * 0.45 : 6, m.worldZ);
        projVec.project(camera);
        m.visible = projVec.z >= -1 && projVec.z <= 1;
        m.screenX = (projVec.x + 1) * 0.5;
        m.screenY = (1 - projVec.y) * 0.5;
      }
      projVec.set(playerPos.x, playerPos.y + 2.2, playerPos.z);
      projVec.project(camera);
      aerialPlayerPin.visible = projVec.z >= -1 && projVec.z <= 1;
      aerialPlayerPin.screenX = (projVec.x + 1) * 0.5;
      aerialPlayerPin.screenY = (1 - projVec.y) * 0.5;
    } else {
      // Third-person Follow movement
      let moveX = touchMoveX;
      let moveZ = touchMoveZ;
      if (!activeModal) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      }
      const hasManual = Math.hypot(moveX, moveZ) > 0.08;
      if (hasManual) {
        clearAutoWalk();
        if (isSeated) standUp();
      }

      const isRunning = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');
      let vx = 0;
      let vz = 0;
      const isLargeGect = campusId === 'gec_thrissur';

      if (hasManual) {
        const len = Math.hypot(moveX, moveZ);
        const nx = moveX / len;
        const nz = moveZ / len;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const spd = isLargeGect ? (isRunning ? 12.2 : 6.4) : isRunning ? 8.2 : 5.0;
        vx = (nx * cosY + nz * sinY) * spd;
        vz = (-nx * sinY + nz * cosY) * spd;
      } else if (activePath.length > 0 && !isSeated && !activeModal) {
        const wp = activePath[0];
        const dx = wp.x - playerPos.x;
        const dz = wp.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.75) {
          activePath.shift();
          if (activePath.length === 0) {
            destMarker.hide();
            autoWalkLabel = '';
            if (pendingInteractable) {
              const targetInter = pendingInteractable;
              pendingInteractable = null;
              executeInteractable(targetInter);
            }
          }
        } else {
          const spd = isLargeGect ? 9.6 : 6.2;
          vx = (dx / dist) * spd;
          vz = (dz / dist) * spd;
        }

        // Stuck detection
        stuckTimer += clampedDt;
        if (stuckTimer > 1.8) {
          if (Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ) < 0.35) {
            clearAutoWalk();
          }
          stuckTimer = 0;
          stuckAnchorX = playerPos.x;
          stuckAnchorZ = playerPos.z;
        }
      }

      const speed = Math.hypot(vx, vz);
      if (speed > 0.05 && !isSeated) {
        const [nx, nz] = resolvePlayerCollisions(playerPos.x + vx * clampedDt, playerPos.z + vz * clampedDt);
        const ny = world.sampleWalkableY(nx, nz);
        if (ny !== null) {
          playerPos.set(nx, ny, nz);
        }
        const targetRot = Math.atan2(vx, vz);
        let diff = targetRot - playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerRotY += diff * Math.min(1, clampedDt * 10);

        footstepTimer += clampedDt * (speed > 6.5 ? 2.8 : 2.1);
        if (footstepTimer >= 1) {
          footstepTimer = 0;
          footstepHook?.('stone');
        }
      }

      smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, speed, Math.min(1, clampedDt * 10));

      if (isSeated && activeSwingSeat) {
        activeSwingSeat.getWorldPosition(tmpSwingPos);
        playerPos.copy(tmpSwingPos);
      }

      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      if (isSeated) {
        avatar.setMode('sit_chair');
      } else if (smoothMoveSpeed > 0.4) {
        avatar.setMode('walk');
      } else {
        avatar.setMode('idle');
      }

      contactShadow.position.set(playerPos.x, playerPos.y + 0.02, playerPos.z);

      // Update persistent 3D Aswin companion with full A* pathfinding, obstacle avoidance & seat awareness
      const currentZoneNow = world.getZoneInfo(playerPos.x, playerPos.z);
      if (!aswinExternallyControlled) {
        companion.update(clampedDt, elapsed, playerPos, playerRotY, isSeated, world.sampleWalkableY, {
          locationId: campusId,
          locationName: campusName,
          navGrid,
          boxColliders,
          circleColliders,
          currentZoneLabel: currentZoneNow.label,
        });
      }

      // Smooth follow camera
      const goalPos = new THREE.Vector3(
        playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        playerPos.y + 1.55 + Math.sin(camPitch) * camDist,
        playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      const goalLook = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
      camCurrentPos.lerp(goalPos, Math.min(1, clampedDt * 8));
      camCurrentLook.lerp(goalLook, Math.min(1, clampedDt * 10));
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    }

    // Zone discovery & banner
    const currentZone = world.getZoneInfo(playerPos.x, playerPos.z);
    if (currentZone.id !== lastZoneId) {
      lastZoneId = currentZone.id;
      zoneBannerText = currentZone.title;
      zoneBannerTimer = 3.2;
      if (!discoveredZones.has(currentZone.id)) {
        discoveredZones.add(currentZone.id);
        awardXp(20, `Discovered ${currentZone.label}`);
      }
      const note = companion.notifyZoneChanged(currentZone.label);
      if (note) {
        companionNote = note;
        showFeedback(note, 3.0);
      }
    }

    // Update local campus NPCs & floating head name labels (strictly campus-local)
    eceStudents?.update(clampedDt, elapsed, playerPos);
    gectFaculty?.update(clampedDt, elapsed, playerPos);
    gectCrowd?.update(clampedDt, elapsed, playerPos);
    jyothiSpecial?.update(clampedDt, elapsed, playerPos);
    jyothiPopulation?.update(clampedDt, elapsed, playerPos);
    nameLabels?.update(camera, cameraMode === 'aerial');

    // Nearest interactable (includes optional Talk to Faculty / Student / Campus NPC when Sishna approaches)
    let best: CampusInteractable | null = null;
    let bestD = Infinity;
    for (const inter of interactables) {
      const d = Math.hypot(playerPos.x - inter.position.x, playerPos.z - inter.position.z);
      if (d <= inter.radius && d < bestD) {
        bestD = d;
        best = inter;
      }
    }
    const anyNpcDialogueOpen = hasAnyLocalNpcDialogueOpen();
    if (!anyNpcDialogueOpen) {
      let bestNpcDist = Math.min(3.1, bestD + 0.5);
      const nearFaculty = gectFaculty?.getNearestInteractableFaculty(playerPos) ?? null;
      if (nearFaculty && nearFaculty.dist <= bestNpcDist) {
        bestNpcDist = nearFaculty.dist;
        best = {
          id: nearFaculty.id,
          kind: 'npc_talk',
          label: nearFaculty.name,
          actionVerb: 'Talk to',
          position: playerPos.clone(),
          radius: 3.1,
        };
      }
      const nearStudent = eceStudents?.getNearestInteractableStudent(playerPos) ?? null;
      if (nearStudent && nearStudent.dist <= Math.min(2.9, bestNpcDist)) {
        bestNpcDist = nearStudent.dist;
        best = {
          id: nearStudent.id,
          kind: 'npc_talk',
          label: nearStudent.name,
          actionVerb: 'Talk to',
          position: playerPos.clone(),
          radius: 2.9,
        };
      }
      const nearCrowd = gectCrowd?.getNearestInteractableNpc(playerPos) ?? null;
      if (nearCrowd && nearCrowd.dist <= Math.min(2.6, bestNpcDist)) {
        bestNpcDist = nearCrowd.dist;
        best = {
          id: nearCrowd.id,
          kind: 'npc_talk',
          label: nearCrowd.name,
          actionVerb: 'Talk to',
          position: playerPos.clone(),
          radius: 2.6,
        };
      }
      const nearJyothiSpecial = jyothiSpecial?.getNearestInteractableNpc(playerPos) ?? null;
      if (nearJyothiSpecial && nearJyothiSpecial.dist <= bestNpcDist) {
        bestNpcDist = nearJyothiSpecial.dist;
        best = {
          id: nearJyothiSpecial.id,
          kind: 'npc_talk',
          label: nearJyothiSpecial.name,
          actionVerb: 'Talk to',
          position: playerPos.clone(),
          radius: 3.1,
        };
      }
      const nearJyothiPop = jyothiPopulation?.getNearestInteractableNpc(playerPos) ?? null;
      if (nearJyothiPop && nearJyothiPop.dist <= Math.min(2.6, bestNpcDist)) {
        best = {
          id: nearJyothiPop.id,
          kind: 'npc_talk',
          label: nearJyothiPop.name,
          actionVerb: 'Talk to',
          position: playerPos.clone(),
          radius: 2.6,
        };
      }
    }
    nearestInteractable = best;
  };

  const handleTap = (clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean => {
    if (!isActive || activeModal) return false;
    tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(tapNdc, camera);
    const hits = raycaster.intersectObjects(world.walkTargets, false);
    if (hits.length === 0) return false;
    const pt = hits[0].point;

    // Check if player tapped near an interactable
    let tappedInter: CampusInteractable | null = null;
    for (const inter of interactables) {
      if (Math.hypot(pt.x - inter.position.x, pt.z - inter.position.z) < 2.2) {
        tappedInter = inter;
        break;
      }
    }
    if (tappedInter) {
      const target = tappedInter;
      const isNpc =
        target.id.startsWith('ece_') ||
        target.id.startsWith('faculty_') ||
        target.id.startsWith('crowd_') ||
        target.id.startsWith('jec_') ||
        target.actionVerb.toLowerCase().includes('talk');
      universalInteraction.open({
        id: target.id,
        title: target.label,
        subtitle: isNpc ? 'Campus Character · Confirm to talk' : 'Confirm to walk over and interact',
        categoryIcon: isNpc ? '💬' : '✨',
        options: [
          {
            id: 'confirm',
            label: target.actionVerb || (isNpc ? 'Talk' : 'Interact'),
            icon: isNpc ? '💬' : '✨',
            primary: true,
            onConfirm: () => {
              if (Math.hypot(playerPos.x - target.position.x, playerPos.z - target.position.z) <= target.radius) {
                executeInteractable(target);
              } else {
                const ok = walkToPoint(target.position.x, target.position.z, target.label);
                if (ok) pendingInteractable = target;
              }
            },
          },
        ],
      });
      return true;
    }

    universalInteraction.clear();
    return walkToPoint(pt.x, pt.z);
  };

  const getHUDState = (): CampusHUDState => {
    const z = world.getZoneInfo(playerPos.x, playerPos.z);
    return {
      campusId,
      campusName,
      campusSubtitle,
      locationTitle: campusName,
      zoneName: z.label,
      zoneBannerText,
      zoneBannerVisible: zoneBannerTimer > 0,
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
      companionMode: companion.getMode(),
      companionStatusLabel: companion.getStatusLabel(),
      companionNote: companion.getMode() === 'off' ? '' : companionNote,
      companionDialogue: companion.getDialogueState(),
      eceDialogue: eceStudents ? eceStudents.getDialogueState() : null,
      facultyDialogue:
        gectFaculty?.getDialogueState() ??
        gectCrowd?.getDialogueState() ??
        jyothiSpecial?.getDialogueState() ??
        jyothiPopulation?.getDialogueState() ??
        null,
      npcLabelsEnabled: nameLabels ? nameLabels.isEnabled() : true,
      discoveredCount: discoveredZones.size,
      totalZones: world.zones.length,
      xpEarnedSession,
      activeModal,
      selectedDirectoryZoneId,
      playerPos: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
      isRunning: touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight'),
      isAutoWalking: activePath.length > 0,
      autoWalkLabel,
      navFeedback,
      cameraMode,
      aerialMarkers,
      aerialPlayerPin,
      selectedAerialDest,
      lemonTeaOrdered,
      lemonTeaBlend: LEMON_TEA_BLENDS[lemonTeaBlendIdx],
      lemonTeaCupsEnjoyed,
    };
  };

  const buildCompanionNavCtx = () => {
    const zNow = world.getZoneInfo(playerPos.x, playerPos.z);
    const seatCandidates = interactables
      .filter((it) => it.kind === 'sit' && it.seatPosition)
      .map((it) => ({
        position: it.seatPosition!,
        rotationY: it.seatRotationY ?? 0,
        label: it.label,
      }));
    return {
      locationId: campusId,
      locationName: campusName,
      navGrid,
      boxColliders,
      circleColliders,
      seatCandidates,
      currentZoneLabel: zNow.label,
    };
  };

  return {
    campusId,
    group,
    onEnter,
    onExit,
    update,
    getHUDState,
    triggerInteract,
    interactWithId,
    setActiveModal(modal, zoneId) {
      activeModal = modal;
      if (zoneId) selectedDirectoryZoneId = zoneId;
    },
    cycleCompanionMode() {
      const m = companion.cycleMode(playerPos, playerRotY);
      if (m === 'off') {
        // Inside Aswin's Special Surprise, Aswin always stays with Sishna
        companion.setMode('beside', playerPos, playerRotY);
        showFeedback("✨ Aswin always accompanies Sishna in Aswin's Special Surprise!");
        return 'beside';
      }
      showFeedback(
        m === 'beside' || m === 'follow'
          ? '🤝 Aswin joined your campus walk!'
          : '⏳ Aswin is waiting here.'
      );
      return m;
    },
    issueCompanionCommand(cmd: CompanionCommand) {
      if (cmd === 'dismiss') {
        showFeedback("✨ Aswin always accompanies Sishna in Aswin's Special Surprise!", 3.0);
        return companion.getMode();
      }
      const res = companion.issueCommand(
        cmd,
        playerPos,
        playerRotY,
        world.sampleWalkableY,
        buildCompanionNavCtx()
      );
      if (res.feedback) showFeedback(res.feedback, 3.0);
      return res.mode;
    },
    selectCompanionDialogueTopic(topicIndex: number) {
      companion.selectDialogueTopic(topicIndex, buildCompanionNavCtx());
    },
    closeCompanionDialogue() {
      companion.closeDialogue();
    },
    selectEceDialogueTopic(topicIndex: number) {
      eceStudents?.selectDialogueTopic(topicIndex);
    },
    closeEceDialogue() {
      eceStudents?.closeDialogue();
    },
    openEceStudentDialogue(studentId: EceStudentId) {
      if (!eceStudents) return false;
      companion.closeDialogue();
      return eceStudents.openDialogue(studentId);
    },
    getEceStudentsDebugState() {
      return eceStudents ? eceStudents.getDebugState() : null;
    },
    selectFacultyDialogueTopic(topicIndex: number) {
      if (gectFaculty?.getDialogueState()) {
        gectFaculty.selectDialogueTopic(topicIndex);
      } else if (gectCrowd?.getDialogueState()) {
        gectCrowd.selectDialogueTopic(topicIndex);
      } else if (jyothiSpecial?.getDialogueState()) {
        jyothiSpecial.selectDialogueTopic(topicIndex);
      } else if (jyothiPopulation?.getDialogueState()) {
        jyothiPopulation.selectDialogueTopic(topicIndex);
      }
    },
    closeFacultyDialogue() {
      gectFaculty?.closeDialogue();
      gectCrowd?.closeDialogue();
      jyothiSpecial?.closeDialogue();
      jyothiPopulation?.closeDialogue();
    },
    openFacultyDialogue(facultyId: GectFacultyId) {
      if (!gectFaculty) return false;
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return gectFaculty.openDialogue(facultyId);
    },
    getFacultyDebugState() {
      return gectFaculty ? gectFaculty.getDebugState() : null;
    },
    getCampusCrowdDebugState() {
      return gectCrowd ? gectCrowd.getDebugState() : null;
    },
    openJyothiSpecialDialogue(npcId: JyothiSpecialNpcId) {
      if (!jyothiSpecial) return false;
      companion.closeDialogue();
      closeAllLocalNpcDialogues();
      return jyothiSpecial.openDialogue(npcId);
    },
    getJyothiSpecialDebugState() {
      return jyothiSpecial ? jyothiSpecial.getDebugState() : null;
    },
    getJyothiPopulationDebugState() {
      return jyothiPopulation ? jyothiPopulation.getDebugState() : null;
    },
    setNpcNameLabelsEnabled(enabled: boolean) {
      nameLabels?.setEnabled(enabled);
    },
    toggleNpcNameLabels() {
      if (!nameLabels) return true;
      const next = !nameLabels.isEnabled();
      nameLabels.setEnabled(next);
      showFeedback(next ? '🏷️ NPC Name Labels: ON' : '🏷️ NPC Name Labels: OFF', 2.0);
      return next;
    },
    getNpcLabelsDebugState() {
      return nameLabels ? nameLabels.getStats() : null;
    },
    getCompanionDebugState() {
      return {
        mode: companion.getMode(),
        anim: companion.getAnimationMode(),
        expression: companion.getExpression(),
        pos: companion.getPosition(),
      };
    },
    setAswinVehicleOverride(override) {
      companion.setVehicleTransportOverride(override);
    },
    setCompanionExternalControl(id, controlled) {
      if (id === 'aswin') aswinExternallyControlled = controlled;
    },
    disembarkAswinTo(pos, rotY) {
      companion.disembarkTo(pos, rotY);
    },
    setMoveInput(x, z, run = false) {
      touchMoveX = x;
      touchMoveZ = z;
      touchRun = run;
    },
    adjustCameraOrbit(dx, dy) {
      if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.0055;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.0045, 0.32, 1.32);
      } else {
        camYaw -= dx * 0.0055;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, 0.06, 0.78);
      }
    },
    adjustCameraZoom(delta) {
      if (cameraMode === 'aerial') {
        const maxDist = world.maxAerialDist ?? 210;
        const stepScale = maxDist > 300 ? 0.28 : 0.08;
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * stepScale, 36, maxDist);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.008, 3.6, 15.5);
      }
    },
    setCameraMode,
    toggleCameraMode,
    resetAerialView,
    focusAerialDestination,
    walkToDestination,
    handleTap,
    walkToPoint: (x, z) => walkToPoint(x, z),
    teleportPlayer(x, z, rotY) {
      clearAutoWalk();
      if (isSeated) standUp();
      const ny = world.sampleWalkableY(x, z) ?? 0.08;
      playerPos.set(x, ny, z);
      if (typeof rotY === 'number') playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
      }
    },
    setFootstepHook(fn) {
      footstepHook = fn;
    },
    setXpHook(fn) {
      xpHook = fn;
    },
    dispose() {
      onExit();
      eceStudents?.dispose();
      gectFaculty?.dispose();
      gectCrowd?.dispose();
      jyothiSpecial?.dispose();
      jyothiPopulation?.dispose();
      nameLabels?.dispose();
      companion.dispose();
      mats.dispose();
    },
  };
}
