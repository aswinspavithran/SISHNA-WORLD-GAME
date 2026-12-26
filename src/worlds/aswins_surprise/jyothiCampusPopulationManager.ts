import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { GectFacultyDialogueState } from './gectFacultyData';
import type { NpcNameLabelSystem } from './npcNameLabelSystem';
import {
  buildJyothiPopulationSpecs,
  JEC_POP_DIALOGUE_TOPICS,
  type JyothiArchetypeId,
  type JyothiPopulationNpcSpec,
} from './jyothiCampusPopulationData';

interface JyothiPopRuntime {
  spec: JyothiPopulationNpcSpec;
  root: THREE.Group;
  model: THREE.Object3D | null;
  bones: Map<string, THREE.Bone>;
  restRot: Map<string, THREE.Euler>;
  pos: THREE.Vector3;
  rotY: number;
  goingToPatrol: boolean;
  waitTimer: number;
  walkPhase: number;
  phaseSeed: number;
  updateAccum: number;
  isTalkingToPlayer: boolean;
}

export interface JyothiCampusPopulationManagerDeps {
  sampleWalkableY: (x: number, z: number) => number | null;
  nameLabels: NpcNameLabelSystem;
}

const JEC_ARCHETYPE_PATHS: Record<JyothiArchetypeId, string> = {
  jec_bg_f_churidar: 'assets/models/jec_bg_f_churidar.glb',
  jec_bg_f_modern: 'assets/models/jec_bg_f_modern.glb',
  jec_bg_f_specs: 'assets/models/jec_bg_f_specs.glb',
  jec_bg_m_casual: 'assets/models/jec_bg_m_casual.glb',
  jec_bg_m_shirt_specs: 'assets/models/jec_bg_m_shirt_specs.glb',
  jec_bg_f_faculty: 'assets/models/jec_bg_f_faculty.glb',
  jec_bg_m_faculty: 'assets/models/jec_bg_m_faculty.glb',
  jec_bg_staff: 'assets/models/jec_bg_staff.glb',
};

const CULL_DISTANCE = 58.0;
const MID_LOD_DISTANCE = 26.0;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Performance-optimised Campus-Wide NPC Population Manager for Jyothi Engineering College.
 * - Loads 8 original Jyothi-only rigged Indian archetype GLBs once and instantiates diverse
 *   students, teaching faculty, and non-teaching staff across all 6 Main Block departments
 *   and all shared campus facilities.
 * - Distance-based culling (>58m hidden) and LOD throttling (26..58m low-rate skeletal tick).
 * - Strictly Jyothi-only: zero companion options or Companion Phone integration.
 */
export class JyothiCampusPopulationManager {
  readonly group = new THREE.Group();
  private specs: JyothiPopulationNpcSpec[];
  private runtimes: JyothiPopRuntime[] = [];
  private deps: JyothiCampusPopulationManagerDeps;
  private loader = new GLTFLoader();
  private templates = new Map<JyothiArchetypeId, THREE.Group>();
  private loadingStarted = false;
  private loadedTemplatesCount = 0;
  private activeDialogue: GectFacultyDialogueState | null = null;
  private activeNpcId: string | null = null;
  private disposed = false;

  constructor(deps: JyothiCampusPopulationManagerDeps) {
    this.deps = deps;
    this.group.name = 'JyothiCampusPopulationGroup';
    this.specs = buildJyothiPopulationSpecs();

    this.specs.forEach((spec, idx) => {
      const root = new THREE.Group();
      root.name = `JyothiPop_${spec.id}`;
      const sy = deps.sampleWalkableY(spec.x, spec.z) ?? 0.08;
      const pos = new THREE.Vector3(spec.x, sy, spec.z);
      root.position.copy(pos);
      root.rotation.set(0, spec.rotY, 0);
      root.visible = false;
      this.group.add(root);

      const rt: JyothiPopRuntime = {
        spec,
        root,
        model: null,
        bones: new Map(),
        restRot: new Map(),
        pos,
        rotY: spec.rotY,
        goingToPatrol: idx % 2 === 0,
        waitTimer: (idx * 2.1) % 5.0,
        walkPhase: idx * 1.13,
        phaseSeed: idx * 1.71,
        updateAccum: 0,
        isTalkingToPlayer: false,
      };

      const accent =
        spec.role === 'faculty'
          ? '#ffe29c'
          : spec.role !== 'student'
            ? '#b8dcff'
            : '#e8e2d4';

      deps.nameLabels.register({
        id: `jec_pop_${spec.id}`,
        displayName: spec.name,
        roleTag: spec.role !== 'student' ? spec.roleTag : undefined,
        accentColor: accent,
        getHeadWorldPos: (out) => {
          const head = rt.bones.get('Head');
          if (head && rt.model) {
            head.getWorldPosition(out);
            out.y += 0.14;
          } else {
            out.set(rt.pos.x, rt.pos.y + 1.66 * spec.scaleY, rt.pos.z);
          }
        },
        isNpcVisible: () => rt.root.visible && rt.model !== null,
      });

      this.runtimes.push(rt);
    });
  }

  preloadAll(): void {
    if (this.loadingStarted || this.disposed) return;
    this.loadingStarted = true;

    const entries = Object.entries(JEC_ARCHETYPE_PATHS) as Array<[JyothiArchetypeId, string]>;
    for (const [archId, path] of entries) {
      void this.loader
        .loadAsync(path)
        .then((gltf) => {
          if (this.disposed) return;
          const scene = gltf.scene;
          const box = new THREE.Box3().setFromObject(scene);
          if (Number.isFinite(box.min.y)) {
            scene.position.y -= box.min.y;
          }
          this.templates.set(archId, scene);
          this.loadedTemplatesCount += 1;
          this.populateArchetypeInstances(archId, scene);
        })
        .catch((err) => {
          console.warn(`[Jyothi Population] Failed to load archetype ${path}:`, err);
        });
    }
  }

  private populateArchetypeInstances(archId: JyothiArchetypeId, template: THREE.Group): void {
    for (const rt of this.runtimes) {
      if (rt.spec.archetype !== archId || rt.model) continue;

      const clone = SkeletonUtils.clone(template);
      clone.scale.set(rt.spec.scaleXZ, rt.spec.scaleY, rt.spec.scaleXZ);

      clone.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = true;

          const srcMat = obj.material;
          if (srcMat instanceof THREE.MeshStandardMaterial) {
            const m = srcMat.clone();
            if (m.name === 'Mat_BgFace' || m.name === 'Mat_BgSkin') {
              m.color.setHex(rt.spec.skinTint);
              m.envMapIntensity = 0.44;
              m.emissive = new THREE.Color(0x3a1e15);
              m.emissiveIntensity = 0.09;
            } else if (m.name === 'Mat_BgTop') {
              m.color.setHex(rt.spec.topTint);
              m.envMapIntensity = 0.40;
            } else if (m.name === 'Mat_BgBottom') {
              m.color.setHex(rt.spec.botTint);
              m.envMapIntensity = 0.40;
            } else if (m.name === 'Mat_BgShawl') {
              m.color.setHex(rt.spec.shawlTint);
              m.envMapIntensity = 0.40;
            } else {
              m.envMapIntensity = 0.36;
            }
            obj.material = m;
          }
        }
        if (obj instanceof THREE.Bone) {
          rt.bones.set(obj.name, obj);
          rt.restRot.set(obj.name, obj.rotation.clone());
        }
      });

      rt.model = clone;
      rt.root.add(clone);
    }
  }

  private setBoneOffset(rt: JyothiPopRuntime, name: string, rx: number, ry: number, rz: number, lerpAmt: number): void {
    const b = rt.bones.get(name);
    const rest = rt.restRot.get(name);
    if (!b || !rest) return;
    b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, rest.x + rx, lerpAmt);
    b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, rest.y + ry, lerpAmt);
    b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, rest.z + rz, lerpAmt);
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    if (this.disposed) return;
    const clampedDt = Math.min(dt, 0.05);

    if (this.activeNpcId) {
      const talkRt = this.runtimes.find((r) => r.spec.id === this.activeNpcId);
      if (talkRt && talkRt.pos.distanceTo(playerPos) > 6.2) {
        this.closeDialogue();
      }
    }

    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const dist = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);

      if (dist > CULL_DISTANCE || !rt.model) {
        rt.root.visible = false;
        continue;
      }
      rt.root.visible = true;

      const minInterval = dist > MID_LOD_DISTANCE ? 0.14 : 0;
      rt.updateAccum += clampedDt;
      if (minInterval > 0 && rt.updateAccum < minInterval) continue;
      const stepDt = Math.min(rt.updateAccum, 0.12);
      rt.updateAccum = 0;

      const t = elapsed + rt.phaseSeed;
      const lerp = Math.min(1, stepDt * 8.0);
      const isTalking = rt.spec.id === this.activeNpcId;
      rt.isTalkingToPlayer = isTalking;

      let walkingNow = false;
      if (isTalking) {
        const ang = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
        rt.rotY = lerpAngle(rt.rotY, ang, Math.min(1, stepDt * 8));
      } else if (
        rt.spec.behavior === 'walk_patrol' &&
        rt.spec.patrolX !== undefined &&
        rt.spec.patrolZ !== undefined
      ) {
        if (rt.waitTimer > 0) {
          rt.waitTimer = Math.max(0, rt.waitTimer - stepDt);
        } else {
          const tx = rt.goingToPatrol ? rt.spec.patrolX : rt.spec.x;
          const tz = rt.goingToPatrol ? rt.spec.patrolZ : rt.spec.z;
          const dx = tx - rt.pos.x;
          const dz = tz - rt.pos.z;
          const dGoal = Math.hypot(dx, dz);
          if (dGoal < 0.45) {
            rt.goingToPatrol = !rt.goingToPatrol;
            rt.waitTimer = 2.2 + (i % 4) * 1.1;
          } else {
            const spd = 1.25 + (i % 3) * 0.1;
            rt.pos.x += (dx / dGoal) * spd * stepDt;
            rt.pos.z += (dz / dGoal) * spd * stepDt;
            rt.pos.y = this.deps.sampleWalkableY(rt.pos.x, rt.pos.z) ?? 0.08;
            rt.rotY = lerpAngle(rt.rotY, Math.atan2(dx, dz), Math.min(1, stepDt * 7));
            walkingNow = true;
          }
        }
      }

      rt.root.position.copy(rt.pos);
      rt.root.rotation.set(0, rt.rotY, 0);

      if (walkingNow) {
        rt.walkPhase += stepDt * 5.6;
        const s = Math.sin(rt.walkPhase);
        const c = Math.cos(rt.walkPhase);
        this.setBoneOffset(rt, 'Thigh_L', -s * 0.34, 0, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', Math.max(0, c) * 0.42 + 0.04, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', s * 0.34, 0, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', Math.max(0, -c) * 0.42 + 0.04, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', s * 0.26, 0, -0.07, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.18, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -s * 0.26, 0, 0.07, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.18, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0, Math.sin(t * 0.8) * 0.04, 0, lerp);
      } else if (isTalking || rt.spec.behavior === 'talk') {
        const g1 = Math.sin(t * 2.8);
        const g2 = Math.cos(t * 2.2);
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.30 + g1 * 0.14, 0, 0.12, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.74 + g2 * 0.16, 0, -0.12, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.18 - g2 * 0.08, 0, -0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.52, 0, 0.10, lerp);
        this.setBoneOffset(rt, 'Head', Math.sin(t * 2.6) * 0.04, g2 * 0.06, 0, lerp);
      } else if (rt.spec.behavior === 'eat_tea') {
        // Drinking tea / snacking gesture at the JEC College Canteen
        const sip = Math.max(0, Math.sin(t * 1.1));
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.45 - sip * 0.25, 0, 0.14, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.96 - sip * 0.34, 0, -0.18, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.12, 0, -0.08, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.34, 0, 0.06, lerp);
        this.setBoneOffset(rt, 'Head', -sip * 0.06, Math.sin(t * 0.6) * 0.05, 0, lerp);
      } else if (rt.spec.behavior === 'check_phone' || rt.spec.behavior === 'read_study') {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0.24 + Math.sin(t * 0.9) * 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.48, 0, 0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -1.08, 0, -0.18, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.30, 0, -0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.78, 0, 0.14, lerp);
      } else if (rt.spec.behavior === 'work_lab') {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0.10, Math.sin(t * 0.7) * 0.12, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.38, 0, 0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.84 + Math.sin(t * 1.8) * 0.06, 0, -0.10, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.22, 0, -0.08, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.52, 0, 0.08, lerp);
      } else {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', 0.02, 0, -0.06, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.14, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', 0.02, 0, 0.06, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.14, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', Math.sin(t * 0.7) * 0.02, Math.sin(t * 0.45) * 0.06, 0, lerp);
      }
    }
  }

  getNearestInteractableNpc(playerPos: THREE.Vector3): {
    id: string;
    npcId: string;
    name: string;
    dist: number;
  } | null {
    let best: { id: string; npcId: string; name: string; dist: number } | null = null;
    for (const rt of this.runtimes) {
      if (!rt.root.visible) continue;
      const d = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);
      if (d <= 2.6 && (!best || d < best.dist)) {
        best = {
          id: `jec_pop_npc_${rt.spec.id}`,
          npcId: rt.spec.id,
          name: rt.spec.name,
          dist: d,
        };
      }
    }
    return best;
  }

  openDialogue(npcId: string): boolean {
    const rt = this.runtimes.find((r) => r.spec.id === npcId);
    if (!rt) return false;
    this.activeNpcId = npcId;
    this.activeDialogue = {
      npcKind: rt.spec.role === 'faculty' ? 'faculty' : 'background',
      npcId,
      speakerName: rt.spec.name,
      departmentTag: `JEC · ${rt.spec.roleTag}`,
      portraitPath: '',
      activityLabel: rt.spec.zone,
      subtitle:
        rt.spec.role === 'student'
          ? 'Jyothi Engineering College Student'
          : rt.spec.role === 'faculty'
            ? `Jyothi Teaching Faculty · ${rt.spec.zone}`
            : `Jyothi ${rt.spec.roleTag}`,
      text: rt.spec.greetingLine,
      topics: JEC_POP_DIALOGUE_TOPICS,
      activeTopicIndex: 0,
    };
    return true;
  }

  selectDialogueTopic(topicIndex: number): void {
    if (!this.activeDialogue || !this.activeNpcId) return;
    const rt = this.runtimes.find((r) => r.spec.id === this.activeNpcId);
    if (!rt) return;

    if (topicIndex >= JEC_POP_DIALOGUE_TOPICS.length - 1) {
      this.closeDialogue();
      return;
    }

    this.activeDialogue = {
      ...this.activeDialogue,
      text: topicIndex === 0 ? rt.spec.greetingLine : rt.spec.campusTipLine,
      activeTopicIndex: topicIndex,
    };
  }

  closeDialogue(): void {
    this.activeDialogue = null;
    this.activeNpcId = null;
  }

  getDialogueState(): GectFacultyDialogueState | null {
    return this.activeDialogue;
  }

  getDebugState() {
    let visibleCount = 0;
    const byZone: Record<string, number> = {};
    const byRole: Record<string, number> = {};
    for (const rt of this.runtimes) {
      if (rt.root.visible) visibleCount++;
      byZone[rt.spec.zone] = (byZone[rt.spec.zone] ?? 0) + 1;
      byRole[rt.spec.role] = (byRole[rt.spec.role] ?? 0) + 1;
    }
    return {
      totalPopulation: this.runtimes.length,
      visibleCount,
      loadedArchetypes: this.loadedTemplatesCount,
      totalArchetypes: Object.keys(JEC_ARCHETYPE_PATHS).length,
      byZone,
      byRole,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.closeDialogue();
    for (const rt of this.runtimes) {
      this.deps.nameLabels.unregister(`jec_pop_${rt.spec.id}`);
      if (rt.model) {
        rt.model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) m.dispose();
          }
        });
      }
    }
    for (const tpl of this.templates.values()) {
      tpl.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    }
    this.templates.clear();
  }
}
