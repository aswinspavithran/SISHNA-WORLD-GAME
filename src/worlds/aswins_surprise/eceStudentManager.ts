import * as THREE from 'three';
import type { HarbourNavGrid, NavWaypoint } from '../paradise_island/harbourNav';
import type { CampusBoxCollider, CampusCircleCollider } from './campusTypes';
import { EceStudentAvatar, type EceStudentAnimMode } from './eceStudentAvatar';
import {
  ECE_DIALOGUE_TOPIC_LABELS,
  ECE_STUDENT_PROFILES,
  type EceActivityKind,
  type EceStudentDialogueState,
  type EceStudentId,
  type EceStudentProfile,
} from './eceStudentsData';

interface EceActivitySlot {
  id: string;
  kind: EceActivityKind;
  areaLabel: string;
  x: number;
  z: number;
  rotY: number;
  exitX?: number;
  exitZ?: number;
  animMode: EceStudentAnimMode;
  occupiedBy: EceStudentId | null;
}

/**
 * Grounded ECE Department activity anchors matching the reconstructed 1km × 500m
 * ECE Department at (cx = 116, cz = -124) in gecDepartmentBuilder.ts:
 * - 4 Year-wise Classrooms (North row: z in [-140, -126.5])
 * - Central Corridor (z = -124)
 * - Electronics & Communication Labs (South wing: z in [-121, -108])
 * - Front Verandah, Water Purifier & Outdoor Tree-Swing Recreation Area (z in [-106, -98])
 */
function createEceActivitySlots(): EceActivitySlot[] {
  const cx = 116;
  const cz = -124;
  return [
    // 6 Grounded Classroom Bench Seats across 1st–4th Year ECE Classrooms
    { id: 'cls_y1_l', kind: 'classroom_sit', areaLabel: 'ECE 1st Year Classroom', x: cx - 23.4, z: cz - 11.52, rotY: Math.PI, exitX: cx - 23.4, exitZ: cz - 10.6, animMode: 'write_notes', occupiedBy: null },
    { id: 'cls_y2_l', kind: 'classroom_sit', areaLabel: 'ECE 2nd Year Classroom', x: cx - 12.6, z: cz - 11.52, rotY: Math.PI, exitX: cx - 12.6, exitZ: cz - 10.6, animMode: 'sit_chair', occupiedBy: null },
    { id: 'cls_y2_r', kind: 'classroom_sit', areaLabel: 'ECE 2nd Year Classroom', x: cx - 7.8, z: cz - 9.12, rotY: Math.PI, exitX: cx - 7.8, exitZ: cz - 8.2, animMode: 'write_notes', occupiedBy: null },
    { id: 'cls_y3_l', kind: 'classroom_sit', areaLabel: 'ECE 3rd Year Classroom', x: cx - 1.8, z: cz - 11.52, rotY: Math.PI, exitX: cx - 1.8, exitZ: cz - 10.6, animMode: 'write_notes', occupiedBy: null },
    { id: 'cls_y3_r', kind: 'classroom_sit', areaLabel: 'ECE 3rd Year Classroom', x: cx + 3.0, z: cz - 9.12, rotY: Math.PI, exitX: cx + 3.0, exitZ: cz - 8.2, animMode: 'sit_chair', occupiedBy: null },
    { id: 'cls_y4_l', kind: 'classroom_sit', areaLabel: 'ECE 4th Year Classroom', x: cx + 9.0, z: cz - 11.52, rotY: Math.PI, exitX: cx + 9.0, exitZ: cz - 10.6, animMode: 'write_notes', occupiedBy: null },

    // 4 ECE Lab Bench Observation Stations (West Electronics Lab & East Communication Lab)
    { id: 'lab_w1', kind: 'lab_work', areaLabel: 'ECE Electronics Lab', x: cx - 18.6, z: cz + 7.2, rotY: -Math.PI * 0.5, animMode: 'observe_lab', occupiedBy: null },
    { id: 'lab_w2', kind: 'lab_work', areaLabel: 'ECE Electronics Lab', x: cx - 18.6, z: cz + 10.2, rotY: -Math.PI * 0.5, animMode: 'observe_lab', occupiedBy: null },
    { id: 'lab_w3', kind: 'lab_work', areaLabel: 'ECE Digital Circuits Lab', x: cx - 11.2, z: cz + 9.2, rotY: -Math.PI * 0.5, animMode: 'observe_lab', occupiedBy: null },
    { id: 'lab_e1', kind: 'lab_work', areaLabel: 'ECE Communication Lab', x: cx + 7.8, z: cz + 9.5, rotY: Math.PI * 0.5, animMode: 'observe_lab', occupiedBy: null },

    // 6 Grounded Common-Area, Verandah & Outdoor Recreation Benches
    { id: 'bench_rec1', kind: 'common_sit', areaLabel: 'ECE Garden Bench', x: cx - 18.1, z: cz + 25.9, rotY: 0, exitX: cx - 18.1, exitZ: cz + 27.0, animMode: 'sit_chair', occupiedBy: null },
    { id: 'bench_rec2', kind: 'common_sit', areaLabel: 'ECE Garden Bench', x: cx - 17.1, z: cz + 25.9, rotY: 0, exitX: cx - 17.1, exitZ: cz + 27.0, animMode: 'sit_chair', occupiedBy: null },
    { id: 'cor_bench1', kind: 'common_sit', areaLabel: 'ECE Central Corridor', x: cx - 8.5, z: cz + 0.2, rotY: 0.4, animMode: 'talk', occupiedBy: null },
    { id: 'cor_bench2', kind: 'common_sit', areaLabel: 'ECE Central Corridor', x: cx + 8.5, z: cz - 0.2, rotY: -0.4, animMode: 'talk', occupiedBy: null },
    { id: 'water_pt', kind: 'common_sit', areaLabel: 'ECE Drinking Water Purifier', x: cx + 21.0, z: cz + 19.6, rotY: Math.PI, animMode: 'idle', occupiedBy: null },
    { id: 'swing_area', kind: 'common_sit', areaLabel: 'ECE Tree Swing Lawn', x: cx - 20.5, z: cz + 26.8, rotY: 0.5, animMode: 'talk', occupiedBy: null },

    // 4 ECE Entrance & Verandah Social Spots
    { id: 'ent_1', kind: 'entrance_chat', areaLabel: 'ECE Entrance Verandah', x: cx - 3.2, z: cz + 19.0, rotY: 0.55, animMode: 'talk', occupiedBy: null },
    { id: 'ent_2', kind: 'entrance_chat', areaLabel: 'ECE Entrance Verandah', x: cx - 1.8, z: cz + 19.3, rotY: -2.4, animMode: 'talk', occupiedBy: null },
    { id: 'ent_3', kind: 'entrance_chat', areaLabel: 'ECE Entrance Verandah', x: cx + 2.4, z: cz + 19.1, rotY: -0.6, animMode: 'idle', occupiedBy: null },
    { id: 'ent_4', kind: 'entrance_chat', areaLabel: 'ECE Entrance Verandah', x: cx + 3.8, z: cz + 19.4, rotY: -2.5, animMode: 'talk', occupiedBy: null },

    // 3 Phone Break Spots (Verandah & Corridor)
    { id: 'ph_1', kind: 'phone_break', areaLabel: 'ECE Verandah', x: cx - 6.8, z: cz + 18.8, rotY: 0.25, animMode: 'check_phone', occupiedBy: null },
    { id: 'ph_2', kind: 'phone_break', areaLabel: 'ECE Corridor', x: cx + 1.2, z: cz + 0.4, rotY: 1.2, animMode: 'check_phone', occupiedBy: null },
    { id: 'ph_3', kind: 'phone_break', areaLabel: 'ECE Verandah', x: cx + 7.4, z: cz + 18.8, rotY: -0.3, animMode: 'check_phone', occupiedBy: null },

    // 5 Corridor Walk / Social Waypoints
    { id: 'cor_1', kind: 'corridor_walk', areaLabel: 'ECE Central Corridor', x: cx - 12.0, z: cz, rotY: Math.PI * 0.5, animMode: 'idle', occupiedBy: null },
    { id: 'cor_2', kind: 'corridor_walk', areaLabel: 'ECE Central Corridor', x: cx - 2.0, z: cz, rotY: 0, animMode: 'talk', occupiedBy: null },
    { id: 'cor_3', kind: 'corridor_walk', areaLabel: 'ECE Central Corridor', x: cx + 10.0, z: cz, rotY: -Math.PI * 0.5, animMode: 'idle', occupiedBy: null },
    { id: 'cor_4', kind: 'corridor_walk', areaLabel: 'ECE Entrance Foyer', x: cx, z: cz + 11.0, rotY: 0, animMode: 'idle', occupiedBy: null },
    { id: 'cor_5', kind: 'corridor_walk', areaLabel: 'ECE South Walkway', x: cx - 10.0, z: cz + 21.5, rotY: 1.1, animMode: 'idle', occupiedBy: null },
  ];
}

interface EceStudentRuntime {
  profile: EceStudentProfile;
  avatar: EceStudentAvatar;
  pos: THREE.Vector3;
  rotY: number;
  slot: EceActivitySlot | null;
  path: NavWaypoint[];
  state: 'at_slot' | 'walking' | 'talking_player';
  activityTimer: number;
  greetCooldown: number;
  waveTimer: number;
  currentAreaLabel: string;
}

import type { NpcNameLabelSystem } from './npcNameLabelSystem';

export interface EceStudentManagerDeps {
  navGrid: HarbourNavGrid;
  boxColliders: CampusBoxCollider[];
  circleColliders: CampusCircleCollider[];
  sampleWalkableY: (x: number, z: number) => number | null;
  nameLabels?: NpcNameLabelSystem;
}

const SCHEDULE_SLOT_DURATION = 48; // seconds per routine block
const STUDENT_RADIUS = 0.36;
const ECE_BOUNDS = { minX: 88, maxX: 144, minZ: -141, maxZ: -95 };

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function getTopicReply(profile: EceStudentProfile, topicIdx: number): string {
  const d = profile.dialogue;
  switch (topicIdx) {
    case 0: return d.greeting;
    case 1: return d.casual;
    case 2: return d.classes;
    case 3: return d.eceDept;
    case 4: return d.otherStudents;
    case 5: return d.projects;
    default: return d.goodbye;
  }
}

/**
 * Local GECT ECE Student NPC Manager (14 students).
 * STRICT RULE:
 * - Instantiated ONLY inside GEC Thrissur.
 * - Never registers any student in the companion system or companion phone.
 */
export class EceStudentManager {
  readonly group = new THREE.Group();
  private slots: EceActivitySlot[];
  private runtimes: EceStudentRuntime[] = [];
  private deps: EceStudentManagerDeps;
  private scheduleClock = 0;
  private activeDialogue: EceStudentDialogueState | null = null;
  private activeDialogueStudentId: EceStudentId | null = null;
  private disposed = false;

  constructor(deps: EceStudentManagerDeps) {
    this.deps = deps;
    this.group.name = 'GectEceStudentsGroup';
    this.slots = createEceActivitySlots();

    ECE_STUDENT_PROFILES.forEach((profile, idx) => {
      const avatar = new EceStudentAvatar(profile, idx + 1);
      this.group.add(avatar.root);

      // Assign initial staggered slot from schedule[0] so all 14 students spawn naturally distributed
      const initialSlot = this.claimBestSlot(profile, profile.schedule[0], idx);
      const sx = initialSlot ? initialSlot.x : 114 + (idx % 4) * 1.4;
      const sz = initialSlot ? initialSlot.z : -105 - Math.floor(idx / 4) * 1.4;
      const sy = deps.sampleWalkableY(sx, sz) ?? 0.08;
      const rotY = initialSlot ? initialSlot.rotY : 0;

      const rt: EceStudentRuntime = {
        profile,
        avatar,
        pos: new THREE.Vector3(sx, sy, sz),
        rotY,
        slot: initialSlot,
        path: [],
        state: 'at_slot',
        activityTimer: 16 + (idx * 7.3) % 24,
        greetCooldown: 0,
        waveTimer: 0,
        currentAreaLabel: initialSlot?.areaLabel ?? 'ECE Department',
      };

      avatar.root.position.copy(rt.pos);
      avatar.root.rotation.set(0, rt.rotY, 0);
      if (initialSlot) {
        avatar.setMode(initialSlot.animMode);
      }
      deps.nameLabels?.register({
        id: `ece_${profile.id}`,
        displayName: profile.name,
        accentColor: '#cfe6ff',
        getHeadWorldPos: (out) => avatar.getHeadWorldPosition(out),
        isNpcVisible: () => avatar.root.visible,
      });
      this.runtimes.push(rt);
    });
  }

  /** Lazy-load all 14 GLBs when entering GEC Thrissur (never loaded in other worlds!). */
  preloadAll(): void {
    for (const rt of this.runtimes) {
      void rt.avatar.load().catch((err) => {
        console.warn(`[GECT ECE] Failed to load ${rt.profile.modelPath}:`, err);
      });
    }
  }

  private releaseSlot(rt: EceStudentRuntime): void {
    if (rt.slot) {
      if (rt.slot.occupiedBy === rt.profile.id) {
        rt.slot.occupiedBy = null;
      }
      if (rt.slot.exitX !== undefined && rt.slot.exitZ !== undefined) {
        rt.pos.x = rt.slot.exitX;
        rt.pos.z = rt.slot.exitZ;
      }
      rt.slot = null;
    }
  }

  private claimBestSlot(
    profile: EceStudentProfile,
    desiredKind: EceActivityKind,
    tieSeed: number
  ): EceActivitySlot | null {
    const freePreferred = this.slots.filter((s) => s.kind === desiredKind && s.occupiedBy === null);
    if (freePreferred.length > 0) {
      const chosen = freePreferred[tieSeed % freePreferred.length];
      chosen.occupiedBy = profile.id;
      return chosen;
    }
    // Fallback to any free slot in ECE
    const freeAny = this.slots.filter((s) => s.occupiedBy === null);
    if (freeAny.length > 0) {
      const chosen = freeAny[tieSeed % freeAny.length];
      chosen.occupiedBy = profile.id;
      return chosen;
    }
    return null;
  }

  private resolveStudentCollisions(rt: EceStudentRuntime, nx: number, nz: number): [number, number] {
    let rx = THREE.MathUtils.clamp(nx, ECE_BOUNDS.minX, ECE_BOUNDS.maxX);
    let rz = THREE.MathUtils.clamp(nz, ECE_BOUNDS.minZ, ECE_BOUNDS.maxZ);

    for (const b of this.deps.boxColliders) {
      if (b.enabled === false) continue;
      const cx = Math.max(b.minX, Math.min(rx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < STUDENT_RADIUS * STUDENT_RADIUS && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = STUDENT_RADIUS - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    // Soft personal-space separation from other standing/walking students
    for (const other of this.runtimes) {
      if (other === rt) continue;
      if (other.state === 'at_slot' && (other.slot?.animMode === 'sit_chair' || other.slot?.animMode === 'write_notes')) {
        continue;
      }
      const dx = rx - other.pos.x;
      const dz = rz - other.pos.z;
      const minSep = 0.78;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSep * minSep && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = (minSep - d) * 0.45;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return [rx, rz];
  }

  private transitionStudentActivity(rt: EceStudentRuntime, idx: number): void {
    const slotIdx = Math.floor(this.scheduleClock / SCHEDULE_SLOT_DURATION) % 4;
    const desiredKind = rt.profile.schedule[slotIdx];
    const currentSlotId = rt.slot?.id ?? null;

    this.releaseSlot(rt);
    const nextSlot = this.claimBestSlot(rt.profile, desiredKind, idx + Math.floor(this.scheduleClock / 13));
    if (!nextSlot || nextSlot.id === currentSlotId) {
      rt.activityTimer = 18 + (idx * 5) % 14;
      return;
    }

    const goalX = nextSlot.exitX ?? nextSlot.x;
    const goalZ = nextSlot.exitZ ?? nextSlot.z;
    const path = this.deps.navGrid.findPath(rt.pos.x, rt.pos.z, goalX, goalZ);

    rt.slot = nextSlot;
    rt.currentAreaLabel = nextSlot.areaLabel;
    if (path && path.length > 0) {
      rt.path = path;
      rt.state = 'walking';
    } else {
      // Fallback: keep walking directly along clear corridor if nav cell is tight
      rt.path = [{ x: goalX, z: goalZ }];
      rt.state = 'walking';
    }
    rt.activityTimer = 26 + ((idx * 11 + Math.floor(this.scheduleClock)) % 22);
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    if (this.disposed) return;
    const clampedDt = Math.min(dt, 0.05);
    this.scheduleClock += clampedDt;

    // Close active dialogue automatically if Sishna walks far away
    if (this.activeDialogueStudentId) {
      const talkRt = this.runtimes.find((r) => r.profile.id === this.activeDialogueStudentId);
      if (talkRt && talkRt.pos.distanceTo(playerPos) > 6.5) {
        this.closeDialogue();
      }
    }

    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const distToPlayer = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);

      if (rt.greetCooldown > 0) rt.greetCooldown = Math.max(0, rt.greetCooldown - clampedDt);
      if (rt.waveTimer > 0) rt.waveTimer = Math.max(0, rt.waveTimer - clampedDt);

      // 1. Active conversation with Sishna
      if (rt.profile.id === this.activeDialogueStudentId) {
        rt.state = 'talking_player';
        const isSeated = rt.slot && (rt.slot.animMode === 'sit_chair' || rt.slot.animMode === 'write_notes');
        if (!isSeated) {
          const angleToPlayer = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
          rt.rotY = lerpAngle(rt.rotY, angleToPlayer, Math.min(1, clampedDt * 8));
          rt.avatar.setMode('talk');
        } else {
          rt.avatar.setMode('sit_chair');
        }
        rt.avatar.setExpression('talking');
        rt.avatar.setLookTarget(playerPos);
        rt.avatar.root.position.copy(rt.pos);
        rt.avatar.root.rotation.set(0, rt.rotY, 0);
        rt.avatar.update(clampedDt, distToPlayer);
        continue;
      }

      // 2. Walking smoothly between ECE rooms / corridors
      if (rt.state === 'walking' && rt.path.length > 0) {
        const wp = rt.path[0];
        const dx = wp.x - rt.pos.x;
        const dz = wp.z - rt.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.42) {
          rt.path.shift();
          if (rt.path.length === 0) {
            rt.state = 'at_slot';
            if (rt.slot) {
              rt.pos.x = rt.slot.x;
              rt.pos.z = rt.slot.z;
              rt.pos.y = this.deps.sampleWalkableY(rt.pos.x, rt.pos.z) ?? 0.08;
              rt.rotY = rt.slot.rotY;
            }
          }
        } else {
          const walkSpd = 1.48 + (i % 3) * 0.12;
          const stepX = rt.pos.x + (dx / dist) * walkSpd * clampedDt;
          const stepZ = rt.pos.z + (dz / dist) * walkSpd * clampedDt;
          const [rx, rz] = this.resolveStudentCollisions(rt, stepX, stepZ);
          const ry = this.deps.sampleWalkableY(rx, rz) ?? 0.08;
          rt.pos.set(rx, ry, rz);
          const targetRot = Math.atan2(dx, dz);
          rt.rotY = lerpAngle(rt.rotY, targetRot, Math.min(1, clampedDt * 8));
          rt.avatar.setMoveSpeed(walkSpd);
          rt.avatar.setMode('walk');
          rt.avatar.setExpression('neutral');
          rt.avatar.setLookTarget(null);
        }
      } else {
        // 3. Performing grounded ECE activity at assigned slot
        rt.activityTimer -= clampedDt;
        if (rt.activityTimer <= 0) {
          this.transitionStudentActivity(rt, i);
        }

        const slotMode = rt.slot?.animMode ?? 'idle';
        const isSeated = slotMode === 'sit_chair' || slotMode === 'write_notes';

        // Notice Sishna when she approaches within 3.6m
        if (distToPlayer < 3.6) {
          rt.avatar.setLookTarget(playerPos);
          if (!isSeated && slotMode !== 'observe_lab') {
            const angleToPlayer = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
            rt.rotY = lerpAngle(rt.rotY, angleToPlayer, Math.min(1, clampedDt * 5));
          }
          if (rt.greetCooldown <= 0 && !isSeated) {
            rt.waveTimer = 1.8;
            rt.greetCooldown = 16.0;
          }
          if (rt.waveTimer > 0 && !isSeated) {
            rt.avatar.setMode('wave');
            rt.avatar.setExpression('smile');
          } else {
            rt.avatar.setMode(slotMode);
            rt.avatar.setExpression('smile');
          }
        } else {
          // Social awareness with nearby ECE friends
          let nearbyFriend: EceStudentRuntime | null = null;
          for (const other of this.runtimes) {
            if (other === rt || other.state === 'walking') continue;
            const d = Math.hypot(rt.pos.x - other.pos.x, rt.pos.z - other.pos.z);
            if (d < 2.6) {
              nearbyFriend = other;
              break;
            }
          }

          if (nearbyFriend && !isSeated && slotMode !== 'observe_lab' && slotMode !== 'check_phone') {
            rt.avatar.setLookTarget(nearbyFriend.pos);
            const chatCycle = Math.sin(elapsed * 0.55 + i * 1.9);
            if (chatCycle > 0.35) {
              rt.avatar.setMode('talk');
              rt.avatar.setExpression('talking');
            } else if (chatCycle < -0.55) {
              rt.avatar.setMode('laugh');
              rt.avatar.setExpression('happy');
            } else {
              rt.avatar.setMode('idle');
              rt.avatar.setExpression('smile');
            }
          } else {
            rt.avatar.setLookTarget(null);
            rt.avatar.setMode(slotMode);
            rt.avatar.setExpression(slotMode === 'check_phone' ? 'neutral' : 'smile');
            if (rt.slot) {
              rt.rotY = lerpAngle(rt.rotY, rt.slot.rotY, Math.min(1, clampedDt * 4));
            }
          }
        }
      }

      rt.avatar.root.position.copy(rt.pos);
      rt.avatar.root.rotation.set(0, rt.rotY, 0);
      rt.avatar.update(clampedDt, distToPlayer);
    }
  }

  /** Finds the nearest ECE student within interaction range (2.9m) for Sishna's optional talk prompt. */
  getNearestInteractableStudent(playerPos: THREE.Vector3): {
    id: string;
    studentId: EceStudentId;
    name: string;
    dist: number;
  } | null {
    let best: { id: string; studentId: EceStudentId; name: string; dist: number } | null = null;
    for (const rt of this.runtimes) {
      const d = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);
      if (d <= 2.9 && (!best || d < best.dist)) {
        best = {
          id: `ece_npc_${rt.profile.id}`,
          studentId: rt.profile.id,
          name: rt.profile.name,
          dist: d,
        };
      }
    }
    return best;
  }

  openDialogue(studentId: EceStudentId): boolean {
    const rt = this.runtimes.find((r) => r.profile.id === studentId);
    if (!rt) return false;
    this.activeDialogueStudentId = studentId;
    this.activeDialogue = {
      studentId,
      studentName: rt.profile.name,
      portraitPath: rt.profile.portraitPath,
      activityLabel: rt.currentAreaLabel,
      personalityTrait: rt.profile.personalityTrait,
      text: rt.profile.dialogue.greeting,
      topics: ECE_DIALOGUE_TOPIC_LABELS,
      activeTopicIndex: 0,
    };
    return true;
  }

  selectDialogueTopic(topicIndex: number): void {
    if (!this.activeDialogue || !this.activeDialogueStudentId) return;
    const rt = this.runtimes.find((r) => r.profile.id === this.activeDialogueStudentId);
    if (!rt) return;

    // Last topic ("Goodbye") ends the conversation naturally
    if (topicIndex >= ECE_DIALOGUE_TOPIC_LABELS.length - 1) {
      this.closeDialogue();
      return;
    }

    this.activeDialogue = {
      ...this.activeDialogue,
      text: getTopicReply(rt.profile, topicIndex),
      activeTopicIndex: topicIndex,
    };
  }

  closeDialogue(): void {
    if (this.activeDialogueStudentId) {
      const rt = this.runtimes.find((r) => r.profile.id === this.activeDialogueStudentId);
      if (rt) {
        rt.state = 'at_slot';
        rt.avatar.setExpression('smile');
      }
    }
    this.activeDialogue = null;
    this.activeDialogueStudentId = null;
  }

  getDialogueState(): EceStudentDialogueState | null {
    return this.activeDialogue;
  }

  getDebugState() {
    return {
      totalStudents: this.runtimes.length,
      loadedCount: this.runtimes.filter((r) => r.avatar.isLoaded()).length,
      activeDialogueStudent: this.activeDialogueStudentId,
      students: this.runtimes.map((r) => ({
        id: r.profile.id,
        name: r.profile.name,
        gender: r.profile.gender,
        bodyType: r.profile.bodyType,
        loaded: r.avatar.isLoaded(),
        state: r.state,
        anim: r.avatar.getMode(),
        area: r.currentAreaLabel,
        pos: {
          x: Number(r.pos.x.toFixed(2)),
          y: Number(r.pos.y.toFixed(2)),
          z: Number(r.pos.z.toFixed(2)),
        },
      })),
    };
  }

  dispose(): void {
    this.disposed = true;
    this.closeDialogue();
    for (const rt of this.runtimes) {
      this.deps.nameLabels?.unregister(`ece_${rt.profile.id}`);
      rt.avatar.dispose();
    }
  }
}
