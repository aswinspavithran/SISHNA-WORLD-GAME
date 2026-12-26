import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { HarbourNavGrid, NavWaypoint } from '../paradise_island/harbourNav';
import type { CampusBoxCollider, CampusCircleCollider } from './campusTypes';
import type { GectFacultyDialogueState } from './gectFacultyData';
import type { NpcNameLabelSystem } from './npcNameLabelSystem';
import {
  JYOTHI_SPECIAL_PROFILES,
  SNEHA_INDRAJITH_ENCOUNTER_BEATS,
  type JyothiSpecialActivityKind,
  type JyothiSpecialNpcId,
  type JyothiSpecialNpcProfile,
} from './jyothiSpecialNpcsData';

type SpecialAnimMode = 'idle' | 'walk' | 'talk' | 'wave' | 'check_phone' | 'work_lab' | 'read_study';
type SpecialExpression = 'neutral' | 'smile' | 'happy' | 'talking';

interface SpecialSlot {
  id: string;
  owner: JyothiSpecialNpcId;
  kind: JyothiSpecialActivityKind;
  areaLabel: string;
  x: number;
  z: number;
  rotY: number;
  animMode: SpecialAnimMode;
}

/**
 * Grounded walkable anchors inside Jyothi Engineering College (matched to jyothiCampusBuilder.ts):
 * - Sneha: CSE Wing (East Wing South), Main Block Forecourt, College Canteen, Central Library
 * - Indrajith: Mechanical Wing (West Wing Mid-South), Main Block Forecourt (near Sneha for light encounters), Canteen, West Corridor
 * - Anusree: Civil Wing (East Wing North), East Corridor, Central Library, Garden Area 2 (completely separate from Sneha/Indrajith!)
 */
const SPECIAL_SLOTS: SpecialSlot[] = [
  // SNEHA (CSE Dept)
  { id: 'sneha_cse_lab', owner: 'jec_sneha', kind: 'dept_lab', areaLabel: 'CSE Computer Lab', x: 24.4, z: 7.5, rotY: Math.PI * 0.5, animMode: 'work_lab' },
  { id: 'sneha_forecourt', owner: 'jec_sneha', kind: 'shared_forecourt', areaLabel: 'Main Block Forecourt', x: 4.2, z: 27.6, rotY: -0.4, animMode: 'idle' },
  { id: 'sneha_canteen', owner: 'jec_sneha', kind: 'canteen_break', areaLabel: 'JEC College Canteen', x: -50.8, z: 45.4, rotY: -0.5, animMode: 'talk' },
  { id: 'sneha_library', owner: 'jec_sneha', kind: 'library_study', areaLabel: 'Central Library', x: -53.2, z: 6.4, rotY: 0.4, animMode: 'read_study' },

  // INDRAJITH (Mechanical Engineering)
  { id: 'indrajith_mech_lab', owner: 'jec_indrajith', kind: 'dept_lab', areaLabel: 'Mechanical Engineering Lab', x: -24.8, z: 4.2, rotY: -Math.PI * 0.5, animMode: 'work_lab' },
  { id: 'indrajith_forecourt', owner: 'jec_indrajith', kind: 'shared_forecourt', areaLabel: 'Main Block Forecourt', x: 2.4, z: 28.1, rotY: 1.35, animMode: 'talk' },
  { id: 'indrajith_canteen', owner: 'jec_indrajith', kind: 'canteen_break', areaLabel: 'JEC College Canteen', x: -49.2, z: 46.2, rotY: -2.1, animMode: 'talk' },
  { id: 'indrajith_corridor', owner: 'jec_indrajith', kind: 'dept_corridor', areaLabel: 'West Wing Corridor', x: -19.2, z: 6.8, rotY: 0.2, animMode: 'check_phone' },

  // ANUSREE (Civil Engineering — 100% independent of Sneha & Indrajith!)
  { id: 'anusree_civil_lab', owner: 'jec_anusree', kind: 'dept_lab', areaLabel: 'Civil Structural Lab', x: 24.6, z: -11.5, rotY: Math.PI * 0.5, animMode: 'work_lab' },
  { id: 'anusree_corridor', owner: 'jec_anusree', kind: 'dept_corridor', areaLabel: 'Civil Wing Corridor', x: 19.6, z: -14.2, rotY: -0.4, animMode: 'read_study' },
  { id: 'anusree_library', owner: 'jec_anusree', kind: 'library_study', areaLabel: 'Central Library', x: -51.4, z: 1.8, rotY: -0.8, animMode: 'read_study' },
  { id: 'anusree_garden2', owner: 'jec_anusree', kind: 'garden_hangout', areaLabel: 'Garden Area 2', x: 24.5, z: 41.2, rotY: -0.6, animMode: 'idle' },
];

interface SpecialRuntime {
  profile: JyothiSpecialNpcProfile;
  root: THREE.Group;
  model: THREE.Group | null;
  loaded: boolean;
  bones: Map<string, THREE.Bone>;
  restRot: Map<string, THREE.Euler>;
  restPos: Map<string, THREE.Vector3>;
  morphMeshes: THREE.Mesh[];
  topMaterials: THREE.MeshStandardMaterial[];
  phoneMesh: THREE.Mesh | null;
  pos: THREE.Vector3;
  rotY: number;
  slot: SpecialSlot;
  path: NavWaypoint[];
  state: 'at_slot' | 'walking' | 'talking_player';
  animMode: SpecialAnimMode;
  expression: SpecialExpression;
  activityTimer: number;
  scheduleIndex: number;
  walkPhase: number;
  time: number;
  blinkTimer: number;
  blinkProgress: number;
  exprWeights: Record<string, number>;
  currentAreaLabel: string;
}

export interface JyothiSpecialNpcManagerDeps {
  navGrid: HarbourNavGrid;
  boxColliders: CampusBoxCollider[];
  circleColliders: CampusCircleCollider[];
  sampleWalkableY: (x: number, z: number) => number | null;
  nameLabels: NpcNameLabelSystem;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function createContactShadow(name: string): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.86, 0.86);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.38 } },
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
  mesh.name = name;
  mesh.position.y = 0.02;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Manages the 3 Special Named Jyothi Engineering College Characters:
 * Sneha (CSE), Indrajith (Mechanical), and Anusree (Civil).
 *
 * STRICT RULES:
 * - Instantiated ONLY inside Jyothi Engineering College.
 * - Zero companion mechanics, zero Companion Phone integration.
 * - Sneha & Indrajith share a light, natural, non-repeating one-sided crush storyline in shared areas.
 * - Anusree has a completely independent Civil Engineering routine with zero link to Sneha/Indrajith or Aswin romance.
 */
export class JyothiSpecialNpcManager {
  readonly group = new THREE.Group();
  private runtimes: SpecialRuntime[] = [];
  private deps: JyothiSpecialNpcManagerDeps;
  private loader = new GLTFLoader();
  private loadingStarted = false;
  private disposed = false;

  private activeDialogue: GectFacultyDialogueState | null = null;
  private activeNpcId: JyothiSpecialNpcId | null = null;

  // Sneha & Indrajith light storyline state
  private encounterActive = false;
  private encounterBeatIndex = 0;
  private encounterTimer = 0;

  constructor(deps: JyothiSpecialNpcManagerDeps) {
    this.deps = deps;
    this.group.name = 'JyothiSpecialNpcsGroup';

    JYOTHI_SPECIAL_PROFILES.forEach((profile, idx) => {
      const root = new THREE.Group();
      root.name = `JyothiSpecial_${profile.id}`;
      root.add(createContactShadow(`${profile.id}_shadow`));
      this.group.add(root);

      // Start Sneha & Indrajith at the Main Block Forecourt on initial entry so Sishna can immediately see them,
      // and Anusree in her Civil Engineering Lab (completely independent!)
      const startKind: JyothiSpecialActivityKind =
        profile.id === 'jec_anusree' ? 'dept_lab' : 'shared_forecourt';
      const initialSlot =
        SPECIAL_SLOTS.find((s) => s.owner === profile.id && s.kind === startKind) ??
        SPECIAL_SLOTS.find((s) => s.owner === profile.id)!;

      const sy = deps.sampleWalkableY(initialSlot.x, initialSlot.z) ?? 0.08;
      const pos = new THREE.Vector3(initialSlot.x, sy, initialSlot.z);
      root.position.copy(pos);
      root.rotation.set(0, initialSlot.rotY, 0);

      const rt: SpecialRuntime = {
        profile,
        root,
        model: null,
        loaded: false,
        bones: new Map(),
        restRot: new Map(),
        restPos: new Map(),
        morphMeshes: [],
        topMaterials: [],
        phoneMesh: null,
        pos,
        rotY: initialSlot.rotY,
        slot: initialSlot,
        path: [],
        state: 'at_slot',
        animMode: initialSlot.animMode,
        expression: 'smile',
        activityTimer: 36 + idx * 14,
        scheduleIndex: profile.id === 'jec_anusree' ? 0 : 1,
        walkPhase: idx * 1.4,
        time: idx * 2.1,
        blinkTimer: 1.8 + idx * 0.6,
        blinkProgress: 0,
        exprWeights: {
          expr_blink: 0,
          expr_smile: 0,
          expr_happy: 0,
          expr_surprised: 0,
          expr_talk_a: 0,
          expr_talk_o: 0,
        },
        currentAreaLabel: initialSlot.areaLabel,
      };

      deps.nameLabels.register({
        id: `jec_special_${profile.id}`,
        displayName: profile.name,
        roleTag: profile.roleTag,
        accentColor: profile.accentColor,
        getHeadWorldPos: (out) => {
          const head = rt.bones.get('Head');
          if (head && rt.loaded) {
            head.getWorldPosition(out);
            out.y += 0.14;
          } else {
            out.set(rt.pos.x, rt.pos.y + profile.eyeHeight + 0.14, rt.pos.z);
          }
        },
        isNpcVisible: () => rt.root.visible && rt.loaded,
      });

      this.runtimes.push(rt);
    });
  }

  preloadAll(): void {
    if (this.loadingStarted || this.disposed) return;
    this.loadingStarted = true;

    for (const rt of this.runtimes) {
      void this.loader
        .loadAsync(rt.profile.modelPath)
        .then((gltf) => {
          if (this.disposed) return;
          const model = gltf.scene;
          model.name = `${rt.profile.id}_model`;
          const box = new THREE.Box3().setFromObject(model);
          if (Number.isFinite(box.min.y)) {
            model.position.y -= box.min.y;
          }

          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.frustumCulled = true;
              if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
                rt.morphMeshes.push(obj);
              }
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (m instanceof THREE.MeshStandardMaterial) {
                  if (m.name === 'Mat_StudentFace' || m.name === 'Mat_StudentSkin') {
                    m.envMapIntensity = 0.48;
                    m.emissive = new THREE.Color(0x3a1e15);
                    m.emissiveIntensity = 0.10;
                    if (m instanceof THREE.MeshPhysicalMaterial) {
                      m.sheen = 0.24;
                      m.sheenRoughness = 0.72;
                      m.sheenColor = new THREE.Color(0xe8bc9c);
                    }
                  } else if (m.name === 'Mat_StudentTop') {
                    m.envMapIntensity = 0.42;
                    rt.topMaterials.push(m);
                  } else {
                    m.envMapIntensity = 0.40;
                  }
                }
              }
            }
            if (obj instanceof THREE.Bone) {
              rt.bones.set(obj.name, obj);
              rt.restRot.set(obj.name, obj.rotation.clone());
              rt.restPos.set(obj.name, obj.position.clone());
            }
          });

          const handR = rt.bones.get('Hand_R');
          if (handR) {
            const phone = new THREE.Mesh(
              new THREE.BoxGeometry(0.072, 0.145, 0.011),
              new THREE.MeshStandardMaterial({
                color: 0x1a1e28,
                emissive: 0x4a78c8,
                emissiveIntensity: 0.45,
                roughness: 0.22,
                metalness: 0.4,
              })
            );
            phone.position.set(0.012, 0.065, -0.024);
            phone.rotation.set(0.25, 0.15, 0);
            phone.visible = false;
            handR.add(phone);
            rt.phoneMesh = phone;
          }

          rt.model = model;
          rt.root.add(model);
          rt.root.updateMatrixWorld(true);
          rt.loaded = true;
        })
        .catch((err) => {
          console.warn(`[Jyothi Special] Failed to load ${rt.profile.modelPath}:`, err);
        });
    }
  }

  private setBoneOffset(rt: SpecialRuntime, name: string, rx: number, ry: number, rz: number, lerpAmt: number): void {
    const b = rt.bones.get(name);
    const rest = rt.restRot.get(name);
    if (!b || !rest) return;
    b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, rest.x + rx, lerpAmt);
    b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, rest.y + ry, lerpAmt);
    b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, rest.z + rz, lerpAmt);
  }

  private advanceRoutine(rt: SpecialRuntime): void {
    rt.scheduleIndex = (rt.scheduleIndex + 1) % rt.profile.schedule.length;
    const desiredKind = rt.profile.schedule[rt.scheduleIndex];
    const nextSlot = SPECIAL_SLOTS.find((s) => s.owner === rt.profile.id && s.kind === desiredKind);
    if (!nextSlot || nextSlot.id === rt.slot.id) {
      rt.activityTimer = 32;
      return;
    }

    // Subtle stylish outfit color variation when rotating routines (keeps character identity & spectacles/hair constant)
    if (rt.topMaterials.length > 0 && rt.profile.outfitTopTints.length > 1) {
      const tint = rt.profile.outfitTopTints[rt.scheduleIndex % rt.profile.outfitTopTints.length];
      for (const m of rt.topMaterials) {
        m.color.setHex(tint);
      }
    }

    const path = this.deps.navGrid.findPath(rt.pos.x, rt.pos.z, nextSlot.x, nextSlot.z);
    rt.slot = nextSlot;
    rt.currentAreaLabel = nextSlot.areaLabel;
    rt.path = path && path.length > 0 ? path : [{ x: nextSlot.x, z: nextSlot.z }];
    rt.state = 'walking';
    rt.activityTimer = 42 + (rt.scheduleIndex % 3) * 12;
  }

  private updateFacialMorphs(rt: SpecialRuntime, dt: number, t: number, distToPlayer: number): void {
    if (distToPlayer > 30 || rt.morphMeshes.length === 0) return;

    rt.blinkTimer -= dt;
    if (rt.blinkTimer <= 0) {
      rt.blinkProgress += dt * 8.0;
      if (rt.blinkProgress >= Math.PI) {
        rt.blinkProgress = 0;
        rt.blinkTimer = 2.4 + Math.abs(Math.sin(t * 2.7)) * 2.2;
      }
    }
    const blinkAmt = Math.sin(rt.blinkProgress);
    const k = Math.min(1, dt * 8.5);
    const targets: Record<string, number> = {
      expr_blink: blinkAmt,
      expr_smile: 0,
      expr_happy: 0,
      expr_surprised: 0,
      expr_talk_a: 0,
      expr_talk_o: 0,
    };

    if (rt.expression === 'talking') {
      const s1 = Math.sin(t * 8.6) * 0.5 + 0.5;
      const s2 = Math.sin(t * 5.2 + 1.1) * 0.5 + 0.5;
      targets.expr_smile = 0.30;
      targets.expr_talk_a = s1 * 0.64;
      targets.expr_talk_o = s2 * 0.40 * (1 - s1 * 0.5);
    } else if (rt.expression === 'happy') {
      targets.expr_happy = 0.82;
    } else if (rt.expression === 'smile') {
      targets.expr_smile = 0.68;
    } else {
      targets.expr_smile = 0.16;
    }

    for (const key of Object.keys(rt.exprWeights)) {
      const rate = key === 'expr_blink' ? Math.min(1, dt * 24) : k;
      rt.exprWeights[key] = THREE.MathUtils.lerp(rt.exprWeights[key], targets[key] ?? 0, rate);
    }
    for (const mesh of rt.morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const [key, val] of Object.entries(rt.exprWeights)) {
        const idx = dict[key];
        if (idx !== undefined) inf[idx] = val;
      }
    }
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    if (this.disposed) return;
    const clampedDt = Math.min(dt, 0.05);

    if (this.activeNpcId) {
      const talkRt = this.runtimes.find((r) => r.profile.id === this.activeNpcId);
      if (talkRt && talkRt.pos.distanceTo(playerPos) > 6.5) {
        this.closeDialogue();
      }
    }

    // Natural Sneha & Indrajith encounter check (ONLY when both are stationary in a shared area; never involves Anusree!)
    const sneha = this.runtimes.find((r) => r.profile.id === 'jec_sneha');
    const indrajith = this.runtimes.find((r) => r.profile.id === 'jec_indrajith');
    if (
      sneha &&
      indrajith &&
      sneha.state === 'at_slot' &&
      indrajith.state === 'at_slot' &&
      this.activeNpcId !== 'jec_sneha' &&
      this.activeNpcId !== 'jec_indrajith' &&
      sneha.pos.distanceTo(indrajith.pos) < 4.0
    ) {
      this.encounterActive = true;
      this.encounterTimer += clampedDt;
      if (this.encounterTimer > 18) {
        this.encounterTimer = 0;
        this.encounterBeatIndex = (this.encounterBeatIndex + 1) % SNEHA_INDRAJITH_ENCOUNTER_BEATS.length;
      }
    } else {
      this.encounterActive = false;
    }

    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      rt.time += clampedDt;
      const t = rt.time;
      const distToPlayer = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);

      if (rt.profile.id === this.activeNpcId) {
        rt.state = 'talking_player';
        const ang = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
        rt.rotY = lerpAngle(rt.rotY, ang, Math.min(1, clampedDt * 8));
        rt.animMode = 'talk';
        rt.expression = 'talking';
      } else if (rt.state === 'walking' && rt.path.length > 0) {
        const wp = rt.path[0];
        const dx = wp.x - rt.pos.x;
        const dz = wp.z - rt.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.45) {
          rt.path.shift();
          if (rt.path.length === 0) {
            rt.state = 'at_slot';
            rt.pos.x = rt.slot.x;
            rt.pos.z = rt.slot.z;
            rt.pos.y = this.deps.sampleWalkableY(rt.pos.x, rt.pos.z) ?? 0.08;
            rt.rotY = rt.slot.rotY;
          }
        } else {
          const spd = 1.55;
          rt.pos.x += (dx / d) * spd * clampedDt;
          rt.pos.z += (dz / d) * spd * clampedDt;
          rt.pos.y = this.deps.sampleWalkableY(rt.pos.x, rt.pos.z) ?? 0.08;
          rt.rotY = lerpAngle(rt.rotY, Math.atan2(dx, dz), Math.min(1, clampedDt * 7));
          rt.animMode = 'walk';
          rt.expression = 'neutral';
        }
      } else {
        rt.activityTimer -= clampedDt;
        if (rt.activityTimer <= 0) {
          this.advanceRoutine(rt);
        }

        if (distToPlayer < 3.6) {
          const ang = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
          rt.rotY = lerpAngle(rt.rotY, ang, Math.min(1, clampedDt * 5));
          rt.animMode = distToPlayer < 2.6 ? 'wave' : 'idle';
          rt.expression = 'smile';
        } else if (this.encounterActive && (rt.profile.id === 'jec_sneha' || rt.profile.id === 'jec_indrajith')) {
          const beat = SNEHA_INDRAJITH_ENCOUNTER_BEATS[this.encounterBeatIndex];
          const partner = rt.profile.id === 'jec_sneha' ? indrajith! : sneha!;
          const ang = Math.atan2(partner.pos.x - rt.pos.x, partner.pos.z - rt.pos.z);
          rt.rotY = lerpAngle(rt.rotY, ang, Math.min(1, clampedDt * 4));
          if (rt.profile.id === 'jec_indrajith') {
            rt.animMode = beat.indrajithAnim;
            rt.expression = beat.indrajithAnim === 'talk' ? 'talking' : 'smile';
          } else {
            // Sneha remains polite/composed/independent
            rt.animMode = beat.snehaAnim;
            rt.expression = beat.snehaAnim === 'talk' ? 'talking' : 'neutral';
          }
        } else {
          rt.rotY = lerpAngle(rt.rotY, rt.slot.rotY, Math.min(1, clampedDt * 4));
          rt.animMode = rt.slot.animMode;
          rt.expression = rt.animMode === 'check_phone' ? 'neutral' : 'smile';
        }
      }

      rt.root.position.copy(rt.pos);
      rt.root.rotation.set(0, rt.rotY, 0);

      if (!rt.loaded) continue;
      if (rt.phoneMesh) {
        rt.phoneMesh.visible = rt.animMode === 'check_phone';
      }

      this.updateFacialMorphs(rt, clampedDt, t, distToPlayer);

      const lerp = Math.min(1, clampedDt * 9.0);
      const breath = Math.sin(t * 2.1 + i);

      if (rt.animMode === 'walk') {
        rt.walkPhase += clampedDt * 5.8;
        const s = Math.sin(rt.walkPhase);
        const c = Math.cos(rt.walkPhase);
        this.setBoneOffset(rt, 'Thigh_L', -s * 0.36, 0, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', Math.max(0, c) * 0.44 + 0.04, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', s * 0.36, 0, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', Math.max(0, -c) * 0.44 + 0.04, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', s * 0.28, 0, -0.07, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.18, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -s * 0.28, 0, 0.07, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.18, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0, Math.sin(t * 0.8) * 0.04, 0, lerp);
      } else if (rt.animMode === 'wave') {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.58, 0, 0.42, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -1.24, 0, -0.16 + Math.sin(t * 7.0) * 0.22, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', 0.02, 0, -0.07, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.14, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', -0.02, Math.sin(t * 1.2) * 0.05, 0.03, lerp);
      } else if (rt.animMode === 'talk') {
        const g1 = Math.sin(t * 3.0);
        const g2 = Math.cos(t * 2.4);
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.32 + g1 * 0.14, 0, 0.12, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.78 + g2 * 0.18, 0, -0.14, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.20 - g2 * 0.09, 0, -0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.56, 0, 0.12, lerp);
        this.setBoneOffset(rt, 'Head', Math.sin(t * 2.8) * 0.04, g2 * 0.05, 0, lerp);
      } else if (rt.animMode === 'check_phone' || rt.animMode === 'read_study') {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0.24 + Math.sin(t * 0.9) * 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.52, 0, 0.12, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -1.16, 0, -0.20, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.28, 0, -0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.72, 0, 0.14, lerp);
      } else if (rt.animMode === 'work_lab') {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', 0.10, Math.sin(t * 0.7) * 0.10, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', -0.40, 0, 0.10, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.88 + Math.sin(t * 1.8) * 0.06, 0, -0.12, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', -0.24, 0, -0.08, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.54, 0, 0.08, lerp);
      } else {
        this.setBoneOffset(rt, 'Thigh_L', -0.02, -0.03, -0.02, lerp);
        this.setBoneOffset(rt, 'Shin_L', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Thigh_R', 0.02, 0.03, 0.02, lerp);
        this.setBoneOffset(rt, 'Shin_R', 0.02, 0, 0, lerp);
        this.setBoneOffset(rt, 'Chest', breath * 0.015, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_L', 0.02, 0, -0.06, lerp);
        this.setBoneOffset(rt, 'Forearm_L', -0.14, 0, 0, lerp);
        this.setBoneOffset(rt, 'UpperArm_R', 0.02, 0, 0.06, lerp);
        this.setBoneOffset(rt, 'Forearm_R', -0.14, 0, 0, lerp);
        this.setBoneOffset(rt, 'Head', Math.sin(t * 0.7) * 0.02, Math.sin(t * 0.45) * 0.06, 0, lerp);
      }
    }
    void elapsed;
  }

  getNearestInteractableNpc(playerPos: THREE.Vector3): {
    id: string;
    npcId: JyothiSpecialNpcId;
    name: string;
    dist: number;
  } | null {
    let best: { id: string; npcId: JyothiSpecialNpcId; name: string; dist: number } | null = null;
    for (const rt of this.runtimes) {
      const d = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);
      if (d <= 3.1 && (!best || d < best.dist)) {
        best = {
          id: `jec_special_npc_${rt.profile.id}`,
          npcId: rt.profile.id,
          name: rt.profile.name,
          dist: d,
        };
      }
    }
    return best;
  }

  private getTopicsFor(profile: JyothiSpecialNpcProfile): string[] {
    return [
      'Greeting',
      'College Life',
      profile.roleTag,
      profile.dialogue.personalTopicLabel,
      profile.dialogue.extraTopicLabel,
      'Goodbye',
    ];
  }

  openDialogue(npcId: JyothiSpecialNpcId): boolean {
    const rt = this.runtimes.find((r) => r.profile.id === npcId);
    if (!rt) return false;
    this.activeNpcId = npcId;

    // If Sishna talks to Sneha or Indrajith right during a live shared-area encounter, show the current beat naturally
    let openingText = rt.profile.dialogue.greeting;
    if (this.encounterActive && (npcId === 'jec_sneha' || npcId === 'jec_indrajith')) {
      const beat = SNEHA_INDRAJITH_ENCOUNTER_BEATS[this.encounterBeatIndex];
      openingText =
        npcId === 'jec_indrajith'
          ? `${beat.indrajithLine} Oh—hey Sishna! Didn’t see you walk up!`
          : `${beat.snehaReply} Hey Sishna, good timing! How’s your campus walk going?`;
    }

    this.activeDialogue = {
      npcKind: 'background',
      npcId,
      speakerName: rt.profile.name,
      departmentTag: `JEC · ${rt.profile.department}`,
      portraitPath: rt.profile.portraitPath,
      activityLabel: rt.currentAreaLabel,
      subtitle: rt.profile.personalityTrait,
      text: openingText,
      topics: this.getTopicsFor(rt.profile),
      activeTopicIndex: 0,
    };
    return true;
  }

  selectDialogueTopic(topicIndex: number): void {
    if (!this.activeDialogue || !this.activeNpcId) return;
    const rt = this.runtimes.find((r) => r.profile.id === this.activeNpcId);
    if (!rt) return;

    const topics = this.getTopicsFor(rt.profile);
    if (topicIndex >= topics.length - 1) {
      this.closeDialogue();
      return;
    }

    const d = rt.profile.dialogue;
    const replies = [
      d.greeting,
      d.collegeLife,
      d.department,
      d.personalTopicReply,
      d.extraTopicReply,
    ];
    this.activeDialogue = {
      ...this.activeDialogue,
      text: replies[topicIndex] ?? d.greeting,
      activeTopicIndex: topicIndex,
    };
  }

  closeDialogue(): void {
    if (this.activeNpcId) {
      const rt = this.runtimes.find((r) => r.profile.id === this.activeNpcId);
      if (rt) {
        rt.state = 'at_slot';
        rt.expression = 'smile';
      }
    }
    this.activeDialogue = null;
    this.activeNpcId = null;
  }

  getDialogueState(): GectFacultyDialogueState | null {
    return this.activeDialogue;
  }

  getDebugState() {
    return {
      totalSpecialNpcs: this.runtimes.length,
      loadedCount: this.runtimes.filter((r) => r.loaded).length,
      activeDialogueNpc: this.activeNpcId,
      snehaIndrajithEncounterActive: this.encounterActive,
      snehaIndrajithBeatId: SNEHA_INDRAJITH_ENCOUNTER_BEATS[this.encounterBeatIndex].id,
      npcs: this.runtimes.map((r) => ({
        id: r.profile.id,
        name: r.profile.name,
        department: r.profile.department,
        bodyType: r.profile.bodyType,
        hasSpectacles: r.profile.hasSpectacles,
        loaded: r.loaded,
        state: r.state,
        anim: r.animMode,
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
      this.deps.nameLabels.unregister(`jec_special_${rt.profile.id}`);
      rt.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    }
  }
}
