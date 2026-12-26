import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { HarbourNavGrid, NavWaypoint } from '../paradise_island/harbourNav';
import type { CampusBoxCollider, CampusCircleCollider } from './campusTypes';
import {
  FACULTY_DIALOGUE_TOPIC_LABELS,
  GECT_FACULTY_PROFILES,
  type FacultyActivityKind,
  type GectFacultyDialogueState,
  type GectFacultyId,
  type GectFacultyProfile,
} from './gectFacultyData';
import type { NpcNameLabelSystem } from './npcNameLabelSystem';

export type FacultyAnimMode =
  | 'idle'
  | 'walk'
  | 'sit_chair'
  | 'talk'
  | 'teach_board'
  | 'inspect_lab'
  | 'check_file';

export type FacultyExpression = 'neutral' | 'smile' | 'happy' | 'talking';

function createFacultyContactShadow(name: string): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.88, 0.88);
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

class GectFacultyAvatar {
  readonly root = new THREE.Group();
  readonly profile: GectFacultyProfile;

  private model: THREE.Group | null = null;
  private contactShadow: THREE.Mesh;
  private fileMesh: THREE.Mesh | null = null;
  private gltfLoader = new GLTFLoader();
  private loadPromise: Promise<void> | null = null;
  private loaded = false;

  private bones = new Map<string, THREE.Bone>();
  private restRot = new Map<string, THREE.Euler>();
  private restQuat = new Map<string, THREE.Quaternion>();
  private restPos = new Map<string, THREE.Vector3>();
  private morphMeshes: THREE.Mesh[] = [];

  private tmpEuler = new THREE.Euler();
  private tmpQuat = new THREE.Quaternion();
  private targetQuat = new THREE.Quaternion();
  private tmpWorldPos = new THREE.Vector3();
  private tmpLocalTarget = new THREE.Vector3();

  private mode: FacultyAnimMode = 'idle';
  private expression: FacultyExpression = 'neutral';
  private moveSpeed = 0;
  private time = 0;
  private walkPhase = 0;
  private blinkTimer = 2.2;
  private blinkProgress = 0;
  private lookTarget: THREE.Vector3 | null = null;
  private updateAccum = 0;

  private exprWeights: Record<string, number> = {
    expr_blink: 0,
    expr_smile: 0,
    expr_happy: 0,
    expr_surprised: 0,
    expr_talk_a: 0,
    expr_talk_o: 0,
  };

  constructor(profile: GectFacultyProfile, phaseSeed = 0) {
    this.profile = profile;
    this.root.name = `GectFaculty_${profile.id}`;
    this.time = phaseSeed * 1.91;
    this.blinkTimer = 1.8 + (phaseSeed % 5) * 0.42;
    this.contactShadow = createFacultyContactShadow(`fac_${profile.id}_shadow`);
    this.root.add(this.contactShadow);
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  getHeadWorldPosition(out: THREE.Vector3): void {
    const head = this.bones.get('Head');
    if (head && this.loaded) {
      head.getWorldPosition(out);
      out.y += 0.14;
    } else {
      this.root.getWorldPosition(out);
      out.y += this.profile.eyeHeight + 0.14;
    }
  }

  async load(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = this.gltfLoader.loadAsync(this.profile.modelPath).then((gltf) => {
      this.model = gltf.scene;
      this.model.name = `faculty_${this.profile.id}_model`;

      const box = new THREE.Box3().setFromObject(this.model);
      if (Number.isFinite(box.min.y)) {
        this.model.position.y -= box.min.y;
      }

      this.morphMeshes = [];
      this.model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = true;

          if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
            this.morphMeshes.push(obj);
          }

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              if (m.name === 'Mat_StudentFace' || m.name === 'Mat_StudentSkin') {
                m.envMapIntensity = 0.46;
                m.emissive = new THREE.Color(0x3a1e15);
                m.emissiveIntensity = 0.10;
                if (m instanceof THREE.MeshPhysicalMaterial) {
                  m.sheen = 0.22;
                  m.sheenRoughness = 0.72;
                  m.sheenColor = new THREE.Color(0xe6b898);
                  m.clearcoat = 0.02;
                  m.clearcoatRoughness = 0.64;
                }
              } else if (m.name === 'Mat_StudentHair') {
                m.envMapIntensity = 0.28;
              } else {
                m.envMapIntensity = 0.42;
              }
            }
          }
        }
        if (obj instanceof THREE.Bone) {
          this.bones.set(obj.name, obj);
          this.restRot.set(obj.name, obj.rotation.clone());
          this.restQuat.set(obj.name, obj.quaternion.clone());
          this.restPos.set(obj.name, obj.position.clone());
        }
      });

      // Attach a neat teacher document folder prop to Hand_L (visible during check_file / walk)
      const handL = this.bones.get('Hand_L');
      if (handL) {
        const fileGeo = new THREE.BoxGeometry(0.22, 0.30, 0.024);
        const fileMat = new THREE.MeshStandardMaterial({
          color: 0x264468,
          roughness: 0.62,
          metalness: 0.05,
        });
        this.fileMesh = new THREE.Mesh(fileGeo, fileMat);
        this.fileMesh.position.set(-0.02, 0.07, -0.04);
        this.fileMesh.rotation.set(0.2, 0.1, 0.15);
        this.fileMesh.visible = false;
        handL.add(this.fileMesh);
      }

      this.root.add(this.model);
      this.root.updateMatrixWorld(true);
      this.loaded = true;
    });

    return this.loadPromise;
  }

  setMode(mode: FacultyAnimMode): void {
    this.mode = mode;
  }

  getMode(): FacultyAnimMode {
    return this.mode;
  }

  setExpression(expr: FacultyExpression): void {
    this.expression = expr;
  }

  setMoveSpeed(speed: number): void {
    this.moveSpeed = Math.max(0, speed);
  }

  setLookTarget(worldPos: THREE.Vector3 | null): void {
    this.lookTarget = worldPos;
  }

  private setBoneOffset(name: string, rx: number, ry: number, rz: number, lerpAmt = 0.16): void {
    const b = this.bones.get(name);
    const rest = this.restRot.get(name);
    if (!b || !rest) return;
    b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, rest.x + rx, lerpAmt);
    b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, rest.y + ry, lerpAmt);
    b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, rest.z + rz, lerpAmt);
  }

  private setBoneQuatOffset(name: string, rx: number, ry: number, rz: number, lerpAmt = 0.16): void {
    const b = this.bones.get(name);
    const rq = this.restQuat.get(name);
    if (!b || !rq) return;
    this.tmpEuler.set(rx, ry, rz, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.targetQuat.copy(rq).multiply(this.tmpQuat);
    b.quaternion.slerp(this.targetQuat, lerpAmt);
  }

  private setBonePosOffset(name: string, dx: number, dy: number, dz: number, lerpAmt = 0.16): void {
    const b = this.bones.get(name);
    const rest = this.restPos.get(name);
    if (!b || !rest) return;
    b.position.x = THREE.MathUtils.lerp(b.position.x, rest.x + dx, lerpAmt);
    b.position.y = THREE.MathUtils.lerp(b.position.y, rest.y + dy, lerpAmt);
    b.position.z = THREE.MathUtils.lerp(b.position.z, rest.z + dz, lerpAmt);
  }

  private updateFacialExpressions(dt: number, t: number, blinkAmt: number): void {
    const k = Math.min(1, dt * 8.5);
    const targets: Record<string, number> = {
      expr_blink: blinkAmt,
      expr_smile: 0,
      expr_happy: 0,
      expr_surprised: 0,
      expr_talk_a: 0,
      expr_talk_o: 0,
    };

    if (this.expression === 'smile') {
      targets.expr_smile = 0.72;
    } else if (this.expression === 'happy') {
      targets.expr_happy = 0.80;
    } else if (this.expression === 'talking') {
      const syll = Math.sin(t * 8.4) * 0.5 + 0.5;
      const syll2 = Math.sin(t * 5.2 + 1.1) * 0.5 + 0.5;
      targets.expr_smile = 0.28;
      targets.expr_talk_a = syll * 0.62;
      targets.expr_talk_o = syll2 * 0.38 * (1 - syll * 0.5);
    } else {
      targets.expr_smile = 0.14 + Math.sin(t * 0.45) * 0.04;
    }

    for (const key of Object.keys(this.exprWeights)) {
      const rate = key === 'expr_blink' ? Math.min(1, dt * 24) : k;
      this.exprWeights[key] = THREE.MathUtils.lerp(this.exprWeights[key], targets[key] ?? 0, rate);
    }

    for (const mesh of this.morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const [key, val] of Object.entries(this.exprWeights)) {
        const idx = dict[key];
        if (idx !== undefined) inf[idx] = val;
      }
    }
  }

  update(dt: number, distToPlayer: number): void {
    if (!this.model) return;
    const minInterval = distToPlayer > 52 ? 0.24 : distToPlayer > 26 ? 0.066 : 0;
    this.updateAccum += dt;
    if (minInterval > 0 && this.updateAccum < minInterval) return;

    const stepDt = Math.min(this.updateAccum, 0.08);
    this.updateAccum = 0;

    this.time += stepDt;
    const t = this.time;
    const lerp = Math.min(1, stepDt * 8.5);
    const breath = Math.sin(t * 1.9);

    if (distToPlayer < 28) {
      this.blinkTimer -= stepDt;
      if (this.blinkTimer <= 0) {
        this.blinkProgress += stepDt * 8.0;
        if (this.blinkProgress >= Math.PI) {
          this.blinkProgress = 0;
          this.blinkTimer = 2.6 + Math.abs(Math.sin(t * 2.9)) * 2.2;
        }
      }
      const blinkAmt = Math.sin(this.blinkProgress);
      const lidL = this.bones.get('Eyelid_L');
      const lidR = this.bones.get('Eyelid_R');
      if (lidL && lidR) {
        const restL = this.restPos.get('Eyelid_L')!;
        const restR = this.restPos.get('Eyelid_R')!;
        lidL.position.y = restL.y - blinkAmt * 0.0044;
        lidR.position.y = restR.y - blinkAmt * 0.0044;
      }
      this.updateFacialExpressions(stepDt, t, blinkAmt);
    }

    let lookYaw = 0;
    let lookPitch = 0;
    if (this.lookTarget && this.mode !== 'walk') {
      this.root.getWorldPosition(this.tmpWorldPos);
      this.tmpLocalTarget.copy(this.lookTarget).sub(this.tmpWorldPos);
      const worldAngle = Math.atan2(this.tmpLocalTarget.x, this.tmpLocalTarget.z);
      let relYaw = worldAngle - this.root.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      lookYaw = THREE.MathUtils.clamp(relYaw, -0.52, 0.52);
      const horiz = Math.max(0.5, Math.hypot(this.tmpLocalTarget.x, this.tmpLocalTarget.z));
      const dy = this.lookTarget.y + 1.50 - (this.tmpWorldPos.y + this.profile.eyeHeight);
      lookPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.22, 0.22);
    }

    const isSeated = this.mode === 'sit_chair';
    this.contactShadow.visible = !isSeated;
    if (this.fileMesh) {
      this.fileMesh.visible = this.mode === 'check_file' || this.mode === 'walk';
    }

    if (this.mode === 'walk') {
      const effectiveSpeed = this.moveSpeed > 0.05 ? this.moveSpeed : 1.32;
      const strideAmp = THREE.MathUtils.clamp(0.20 + effectiveSpeed * 0.085, 0.20, 0.42);
      const fullStrideDist = 4 * this.profile.legLen * Math.sin(strideAmp);
      const walkOmega = (effectiveSpeed / Math.max(0.45, fullStrideDist)) * Math.PI * 2;
      this.walkPhase += walkOmega * stepDt;

      const w = this.walkPhase;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const walkLerp = Math.min(1, stepDt * 13.0);
      const bob = Math.abs(c) * (0.009 + strideAmp * 0.022);
      const kneeLift = strideAmp * 1.24;
      const armAmp = strideAmp * 0.68;

      this.setBonePosOffset('Hips', s * 0.007, bob - 0.006, 0, walkLerp);
      this.setBoneOffset('Hips', 0.012, -s * 0.036, s * 0.012, walkLerp);
      this.setBoneOffset('Spine', 0.02, s * 0.026, -s * 0.01, walkLerp);
      this.setBoneOffset('Chest', 0.014 + breath * 0.01, s * 0.03, -s * 0.006, walkLerp);
      this.setBoneOffset('Neck', -0.01, -s * 0.018, 0, walkLerp);
      this.setBoneOffset('Head', Math.sin(t * 0.9) * 0.012, -s * 0.018, 0, walkLerp);

      this.setBoneOffset('Thigh_L', -s * strideAmp, 0, -0.02, walkLerp);
      this.setBoneOffset('Shin_L', Math.max(0, c) * kneeLift + 0.04, 0, 0, walkLerp);
      this.setBoneOffset('Foot_L', -Math.max(0, c) * 0.10 + Math.max(0, -s) * 0.06, 0, 0, walkLerp);

      this.setBoneOffset('Thigh_R', s * strideAmp, 0, 0.02, walkLerp);
      this.setBoneOffset('Shin_R', Math.max(0, -c) * kneeLift + 0.04, 0, 0, walkLerp);
      this.setBoneOffset('Foot_R', -Math.max(0, -c) * 0.10 + Math.max(0, s) * 0.06, 0, 0, walkLerp);

      // Left arm gently carries folder while right arm swings naturally
      this.setBoneOffset('UpperArm_L', -0.18 + s * armAmp * 0.25, 0, -0.09, walkLerp);
      this.setBoneOffset('Forearm_L', -0.68, 0, 0, walkLerp);
      this.setBoneOffset('Hand_L', 0.04, 0, 0.06, walkLerp);

      this.setBoneOffset('UpperArm_R', -s * armAmp, 0, 0.075, walkLerp);
      this.setBoneOffset('Forearm_R', -0.16 - Math.max(0, s) * 0.12, 0, 0, walkLerp);
      this.setBoneOffset('Hand_R', s * 0.04, 0, -0.04, walkLerp);
    } else if (this.mode === 'teach_board') {
      // Natural classroom lecturing: alternating gesturing toward students and pointing toward chalkboard
      const g1 = Math.sin(t * 2.4);
      const g2 = Math.cos(t * 1.8);
      this.setBonePosOffset('Hips', g2 * 0.008, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, g2 * 0.04, 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.014, g1 * 0.03, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.018, g1 * 0.05, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35 + Math.sin(t * 0.7) * 0.12, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.6 + Math.sin(t * 2.2) * 0.03, lookYaw * 0.6 + Math.sin(t * 0.7) * 0.22, g1 * 0.02, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.52 + g1 * 0.24, 0, 0.22 + Math.max(0, g1) * 0.14, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.96 + g2 * 0.26, 0, -0.16, lerp);
      this.setBoneQuatOffset('Hand_R', -0.08 + g1 * 0.14, 0, -0.08, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.26 - g2 * 0.12, 0, -0.14, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.70 - g1 * 0.14, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.06, 0, 0.05, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'inspect_lab') {
      // Supervising student lab work & oscilloscopes
      this.setBonePosOffset('Hips', 0, -0.008 + breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0.03, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.07 + breath * 0.012, 0.03, 0, lerp);
      this.setBoneOffset('Chest', 0.05 + breath * 0.014, 0.03, 0, lerp);
      this.setBoneOffset('Neck', 0.05 + lookPitch * 0.25, lookYaw * 0.3 + Math.sin(t * 0.65) * 0.08, 0, lerp);
      this.setBoneOffset('Head', 0.08 + lookPitch * 0.5, lookYaw * 0.5 + Math.sin(t * 0.65) * 0.14, 0, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.40, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.88 + Math.sin(t * 1.6) * 0.07, 0, -0.14, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06, 0, -0.06, lerp);
      this.setBoneQuatOffset('UpperArm_L', -0.22, 0, -0.10, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.58, 0, 0.12, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.04, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.03, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.03, 0, 0, lerp);
    } else if (this.mode === 'check_file') {
      // Checking syllabus / attendance / project documents in corridor
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Spine', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Neck', 0.14, 0.05, 0, lerp);
      this.setBoneOffset('Head', 0.22 + Math.sin(t * 0.8) * 0.02, 0.06, 0, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.46, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -1.08, 0, 0.22, lerp);
      this.setBoneQuatOffset('Hand_L', -0.12, 0.08, 0.08, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.28, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.78 + Math.sin(t * 1.4) * 0.04, 0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', 0.02, 0, -0.06, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'talk') {
      const g1 = Math.sin(t * 2.8);
      const g2 = Math.cos(t * 2.2);
      this.setBonePosOffset('Hips', g2 * 0.004, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, g2 * 0.025, 0.008, lerp);
      this.setBoneOffset('Spine', breath * 0.014, -g2 * 0.018, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.018, g1 * 0.03, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3 + Math.sin(t * 2.2) * 0.025, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.65 + Math.sin(t * 2.8) * 0.035, lookYaw * 0.65 + g2 * 0.035, g1 * 0.02, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.32 + g1 * 0.12, 0, 0.14 + Math.max(0, g1) * 0.08, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.78 + g2 * 0.18, 0, -0.16, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06 + g1 * 0.10, 0, -0.06, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.22 - g2 * 0.08, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.60 - g1 * 0.14, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.06, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (isSeated) {
      const kneeSpread = this.profile.gender === 'M' ? 0.08 : 0.03;
      this.setBonePosOffset('Hips', 0, this.profile.seatHipOffset, 0.02, lerp);
      this.setBoneOffset('Hips', 0.02, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.03 + breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Neck', 0.01 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.01 + lookPitch * 0.65, lookYaw * 0.65, 0, lerp);

      this.setBoneOffset('Thigh_L', -1.48, -kneeSpread, -0.04, lerp);
      this.setBoneOffset('Shin_L', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.04, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', -1.48, kneeSpread, 0.04, lerp);
      this.setBoneOffset('Shin_R', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.04, 0, 0, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.40, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.70, 0, 0.18, lerp);
      this.setBoneQuatOffset('UpperArm_R', -0.40, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.70, 0, -0.18, lerp);
    } else {
      // Composed teacher idle
      const sway = Math.sin(t * 0.8);
      this.setBonePosOffset('Hips', sway * 0.005, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.02 + sway * 0.012, 0.008, lerp);
      this.setBoneOffset('Spine', breath * 0.012, 0.015, -0.008, lerp);
      this.setBoneOffset('Chest', breath * 0.016, 0.018, -0.005, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35 + Math.sin(t * 0.4) * 0.022, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.65 + Math.sin(t * 0.7) * 0.015, lookYaw * 0.65 + Math.sin(t * 0.4) * 0.045, 0, lerp);

      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.068, lerp);
      this.setBoneOffset('Forearm_L', -0.14, 0, 0, lerp);
      this.setBoneOffset('UpperArm_R', 0.02, 0, 0.068, lerp);
      this.setBoneOffset('Forearm_R', -0.14, 0, 0, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    }
  }

  dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  }
}

interface FacultyActivitySlot {
  id: string;
  kind: FacultyActivityKind;
  areaLabel: string;
  x: number;
  z: number;
  rotY: number;
  animMode: FacultyAnimMode;
  occupiedBy: GectFacultyId | null;
}

/**
 * Grounded GEC Thrissur faculty activity slots inside the reconstructed 1km × 500m
 * ECE Dept (116, -124), Mechanical Engineering Dept (-218, -66), and Main Block ROS Lab (-268, 62).
 */
function createFacultyActivitySlots(): FacultyActivitySlot[] {
  const eceX = 116;
  const eceZ = -124;
  return [
    // ECE Lecture Classroom Teaching Areas (in front of writing boards in 1st–3rd Year Classrooms)
    { id: 'fac_cls_y1', kind: 'classroom_teach', areaLabel: 'ECE 1st Year Classroom', x: eceX - 20.8, z: eceZ - 14.9, rotY: 0, animMode: 'teach_board', occupiedBy: null },
    { id: 'fac_cls_y2', kind: 'classroom_teach', areaLabel: 'ECE 2nd Year Classroom', x: eceX - 10.0, z: eceZ - 14.9, rotY: 0, animMode: 'teach_board', occupiedBy: null },
    { id: 'fac_cls_y3', kind: 'classroom_teach', areaLabel: 'ECE 3rd Year Classroom', x: eceX + 0.8, z: eceZ - 14.9, rotY: 0, animMode: 'teach_board', occupiedBy: null },

    // ECE Electronics & Communication Labs
    { id: 'fac_lab_1', kind: 'lab_supervise', areaLabel: 'ECE Electronics Lab', x: eceX - 17.5, z: eceZ + 8.5, rotY: -Math.PI * 0.5, animMode: 'inspect_lab', occupiedBy: null },
    { id: 'fac_lab_2', kind: 'lab_supervise', areaLabel: 'ECE Digital Circuits Lab', x: eceX - 10.2, z: eceZ + 9.5, rotY: -Math.PI * 0.5, animMode: 'inspect_lab', occupiedBy: null },
    { id: 'fac_lab_3', kind: 'lab_supervise', areaLabel: 'ECE Communication Lab', x: eceX + 7.2, z: eceZ + 8.2, rotY: Math.PI * 0.5, animMode: 'inspect_lab', occupiedBy: null },

    // ECE Corridors, HOD Room & Verandah
    { id: 'fac_cor_1', kind: 'corridor_walk', areaLabel: 'ECE Central Corridor', x: eceX - 6.0, z: eceZ, rotY: 0, animMode: 'check_file', occupiedBy: null },
    { id: 'fac_cor_2', kind: 'corridor_walk', areaLabel: 'ECE Central Corridor', x: eceX + 6.0, z: eceZ, rotY: Math.PI, animMode: 'check_file', occupiedBy: null },
    { id: 'fac_cor_3', kind: 'corridor_walk', areaLabel: 'ECE Verandah', x: eceX - 5.2, z: eceZ + 18.8, rotY: 0.2, animMode: 'idle', occupiedBy: null },
    { id: 'fac_cor_4', kind: 'corridor_walk', areaLabel: 'ECE Notice Board', x: eceX - 7.5, z: eceZ + 18.8, rotY: Math.PI, animMode: 'check_file', occupiedBy: null },

    // ECE HOD Office & Faculty Discussion Spots
    { id: 'fac_staff_1', kind: 'staff_chat', areaLabel: 'ECE HOD Office', x: eceX + 20.6, z: eceZ - 10.5, rotY: 1.2, animMode: 'talk', occupiedBy: null },
    { id: 'fac_staff_2', kind: 'staff_chat', areaLabel: 'ECE HOD Office', x: eceX + 22.8, z: eceZ - 9.2, rotY: -1.6, animMode: 'check_file', occupiedBy: null },
    { id: 'fac_staff_3', kind: 'staff_chat', areaLabel: 'ECE Verandah', x: eceX + 5.2, z: eceZ + 18.8, rotY: -0.6, animMode: 'talk', occupiedBy: null },
    { id: 'fac_staff_4', kind: 'staff_chat', areaLabel: 'ECE Verandah', x: eceX + 6.6, z: eceZ + 18.6, rotY: -2.4, animMode: 'talk', occupiedBy: null },

    // ROS Lab in GECT Main Academic Block (East Wing inside Main Building at x=-268, z=62)
    { id: 'fac_ros_1', kind: 'ros_lab_visit', areaLabel: 'Main Block · ROS Lab', x: -253.8, z: 59.0, rotY: Math.PI * 0.5, animMode: 'inspect_lab', occupiedBy: null },
    { id: 'fac_ros_2', kind: 'ros_lab_visit', areaLabel: 'Main Block · ROS Lab', x: -255.2, z: 61.4, rotY: 0.5, animMode: 'talk', occupiedBy: null },

    // Mechanical Engineering Department (Lalu Sir's home department at x=-218, z=-66)
    { id: 'fac_mech_1', kind: 'mech_dept_work', areaLabel: 'Mechanical Engineering Dept', x: -218.0, z: -66.0, rotY: 0, animMode: 'inspect_lab', occupiedBy: null },
    { id: 'fac_mech_2', kind: 'mech_dept_work', areaLabel: 'Mechanical Engineering HOD Office', x: -196.2, z: -76.0, rotY: -0.4, animMode: 'check_file', occupiedBy: null },
  ];
}

interface FacultyRuntime {
  profile: GectFacultyProfile;
  avatar: GectFacultyAvatar;
  pos: THREE.Vector3;
  rotY: number;
  slot: FacultyActivitySlot | null;
  path: NavWaypoint[];
  state: 'at_slot' | 'walking' | 'talking_player';
  activityTimer: number;
  currentAreaLabel: string;
}

export interface GectFacultyManagerDeps {
  navGrid: HarbourNavGrid;
  boxColliders: CampusBoxCollider[];
  circleColliders: CampusCircleCollider[];
  sampleWalkableY: (x: number, z: number) => number | null;
  nameLabels: NpcNameLabelSystem;
}

const FACULTY_SCHEDULE_DURATION = 56;
const FACULTY_RADIUS = 0.38;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function getFacultyTopicReply(profile: GectFacultyProfile, topicIdx: number): string {
  const d = profile.dialogue;
  switch (topicIdx) {
    case 0: return d.greeting;
    case 1: return d.generalCollege;
    case 2: return d.academic;
    case 3: return d.classes;
    case 4: return d.department;
    case 5: return d.guidance;
    default: return d.goodbye;
  }
}

/**
 * Local GEC Thrissur Named Faculty Manager (all 9 approved faculty).
 * STRICT RULE:
 * - Instantiated ONLY inside GEC Thrissur.
 * - Zero companion integration — teachers never follow Sishna outside GECT.
 */
export class GectFacultyManager {
  readonly group = new THREE.Group();
  private slots: FacultyActivitySlot[];
  private runtimes: FacultyRuntime[] = [];
  private deps: GectFacultyManagerDeps;
  private scheduleClock = 0;
  private activeDialogue: GectFacultyDialogueState | null = null;
  private activeFacultyId: GectFacultyId | null = null;
  private disposed = false;

  constructor(deps: GectFacultyManagerDeps) {
    this.deps = deps;
    this.group.name = 'GectNamedFacultyGroup';
    this.slots = createFacultyActivitySlots();

    GECT_FACULTY_PROFILES.forEach((profile, idx) => {
      const avatar = new GectFacultyAvatar(profile, idx + 1);
      this.group.add(avatar.root);

      const initialSlot = this.claimBestSlot(profile, profile.schedule[0], idx);
      const sx = initialSlot ? initialSlot.x : 114 + (idx % 3) * 1.4;
      const sz = initialSlot ? initialSlot.z : -124 - Math.floor(idx / 3) * 1.4;
      const sy = deps.sampleWalkableY(sx, sz) ?? 0.08;
      const rotY = initialSlot ? initialSlot.rotY : 0;

      const rt: FacultyRuntime = {
        profile,
        avatar,
        pos: new THREE.Vector3(sx, sy, sz),
        rotY,
        slot: initialSlot,
        path: [],
        state: 'at_slot',
        activityTimer: 20 + ((idx * 9.1) % 26),
        currentAreaLabel: initialSlot?.areaLabel ?? profile.department,
      };

      avatar.root.position.copy(rt.pos);
      avatar.root.rotation.set(0, rt.rotY, 0);
      if (initialSlot) {
        avatar.setMode(initialSlot.animMode);
      }

      // Register floating head name label (Sooryan Sir vs student Soorya clearly distinguished!)
      deps.nameLabels.register({
        id: `faculty_${profile.id}`,
        displayName: profile.name,
        roleTag: profile.roleTag,
        accentColor: profile.id === 'lalu' ? '#9ed4ff' : '#ffd88a',
        getHeadWorldPos: (out) => avatar.getHeadWorldPosition(out),
        isNpcVisible: () => avatar.root.visible,
      });

      this.runtimes.push(rt);
    });
  }

  preloadAll(): void {
    for (const rt of this.runtimes) {
      void rt.avatar.load().catch((err) => {
        console.warn(`[GECT Faculty] Failed to load ${rt.profile.modelPath}:`, err);
      });
    }
  }

  private releaseSlot(rt: FacultyRuntime): void {
    if (rt.slot) {
      if (rt.slot.occupiedBy === rt.profile.id) {
        rt.slot.occupiedBy = null;
      }
      rt.slot = null;
    }
  }

  private claimBestSlot(
    profile: GectFacultyProfile,
    desiredKind: FacultyActivityKind,
    tieSeed: number
  ): FacultyActivitySlot | null {
    const allowedKinds: FacultyActivityKind[] =
      profile.id === 'lalu'
        ? ['ros_lab_visit', 'mech_dept_work']
        : profile.id === 'sooryan'
          ? ['classroom_teach', 'lab_supervise', 'corridor_walk', 'staff_chat', 'ros_lab_visit']
          : ['classroom_teach', 'lab_supervise', 'corridor_walk', 'staff_chat'];

    const freePreferred = this.slots.filter((s) => s.kind === desiredKind && s.occupiedBy === null);
    if (freePreferred.length > 0) {
      const chosen = freePreferred[tieSeed % freePreferred.length];
      chosen.occupiedBy = profile.id;
      return chosen;
    }
    const freeAllowed = this.slots.filter((s) => allowedKinds.includes(s.kind) && s.occupiedBy === null);
    if (freeAllowed.length > 0) {
      const chosen = freeAllowed[tieSeed % freeAllowed.length];
      chosen.occupiedBy = profile.id;
      return chosen;
    }
    return null;
  }

  private resolveCollisions(rt: FacultyRuntime, nx: number, nz: number): [number, number] {
    let rx = THREE.MathUtils.clamp(nx, -490, 490);
    let rz = THREE.MathUtils.clamp(nz, -240, 240);

    for (const b of this.deps.boxColliders) {
      if (b.enabled === false) continue;
      const cx = Math.max(b.minX, Math.min(rx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < FACULTY_RADIUS * FACULTY_RADIUS && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = FACULTY_RADIUS - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    for (const other of this.runtimes) {
      if (other === rt) continue;
      const dx = rx - other.pos.x;
      const dz = rz - other.pos.z;
      const minSep = 0.85;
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

  private transitionActivity(rt: FacultyRuntime, idx: number): void {
    const slotIdx = Math.floor(this.scheduleClock / FACULTY_SCHEDULE_DURATION) % 4;
    const desiredKind = rt.profile.schedule[slotIdx];
    const currentSlotId = rt.slot?.id ?? null;

    this.releaseSlot(rt);
    const nextSlot = this.claimBestSlot(rt.profile, desiredKind, idx + Math.floor(this.scheduleClock / 17));
    if (!nextSlot || nextSlot.id === currentSlotId) {
      rt.activityTimer = 22 + ((idx * 7) % 16);
      return;
    }

    const path = this.deps.navGrid.findPath(rt.pos.x, rt.pos.z, nextSlot.x, nextSlot.z);
    rt.slot = nextSlot;
    rt.currentAreaLabel = nextSlot.areaLabel;
    rt.path = path && path.length > 0 ? path : [{ x: nextSlot.x, z: nextSlot.z }];
    rt.state = 'walking';
    rt.activityTimer = 30 + ((idx * 13 + Math.floor(this.scheduleClock)) % 24);
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    if (this.disposed) return;
    const clampedDt = Math.min(dt, 0.05);
    this.scheduleClock += clampedDt;

    if (this.activeFacultyId) {
      const talkRt = this.runtimes.find((r) => r.profile.id === this.activeFacultyId);
      if (talkRt && talkRt.pos.distanceTo(playerPos) > 6.8) {
        this.closeDialogue();
      }
    }

    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const distToPlayer = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);

      if (rt.profile.id === this.activeFacultyId) {
        rt.state = 'talking_player';
        const angleToPlayer = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
        rt.rotY = lerpAngle(rt.rotY, angleToPlayer, Math.min(1, clampedDt * 8));
        rt.avatar.setMode('talk');
        rt.avatar.setExpression('talking');
        rt.avatar.setLookTarget(playerPos);
        rt.avatar.root.position.copy(rt.pos);
        rt.avatar.root.rotation.set(0, rt.rotY, 0);
        rt.avatar.update(clampedDt, distToPlayer);
        continue;
      }

      if (rt.state === 'walking' && rt.path.length > 0) {
        const wp = rt.path[0];
        const dx = wp.x - rt.pos.x;
        const dz = wp.z - rt.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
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
          const walkSpd = 1.28 + (i % 3) * 0.08;
          const stepX = rt.pos.x + (dx / dist) * walkSpd * clampedDt;
          const stepZ = rt.pos.z + (dz / dist) * walkSpd * clampedDt;
          const [rx, rz] = this.resolveCollisions(rt, stepX, stepZ);
          const ry = this.deps.sampleWalkableY(rx, rz) ?? 0.08;
          rt.pos.set(rx, ry, rz);
          rt.rotY = lerpAngle(rt.rotY, Math.atan2(dx, dz), Math.min(1, clampedDt * 7));
          rt.avatar.setMoveSpeed(walkSpd);
          rt.avatar.setMode('walk');
          rt.avatar.setExpression('neutral');
          rt.avatar.setLookTarget(null);
        }
      } else {
        rt.activityTimer -= clampedDt;
        if (rt.activityTimer <= 0) {
          this.transitionActivity(rt, i);
        }

        const slotMode = rt.slot?.animMode ?? 'idle';
        if (distToPlayer < 3.8) {
          rt.avatar.setLookTarget(playerPos);
          if (slotMode !== 'teach_board' && slotMode !== 'inspect_lab') {
            const angleToPlayer = Math.atan2(playerPos.x - rt.pos.x, playerPos.z - rt.pos.z);
            rt.rotY = lerpAngle(rt.rotY, angleToPlayer, Math.min(1, clampedDt * 5));
          }
          rt.avatar.setMode(slotMode);
          rt.avatar.setExpression('smile');
        } else {
          // Staff-to-staff conversation awareness
          let nearbyColleague: FacultyRuntime | null = null;
          for (const other of this.runtimes) {
            if (other === rt || other.state === 'walking') continue;
            if (Math.hypot(rt.pos.x - other.pos.x, rt.pos.z - other.pos.z) < 2.6) {
              nearbyColleague = other;
              break;
            }
          }
          if (nearbyColleague && slotMode === 'talk') {
            rt.avatar.setLookTarget(nearbyColleague.pos);
            const chatCycle = Math.sin(elapsed * 0.5 + i * 2.1);
            rt.avatar.setMode(chatCycle > 0.2 ? 'talk' : 'idle');
            rt.avatar.setExpression(chatCycle > 0.2 ? 'talking' : 'smile');
          } else {
            rt.avatar.setLookTarget(null);
            rt.avatar.setMode(slotMode);
            rt.avatar.setExpression(slotMode === 'teach_board' ? 'talking' : 'smile');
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

  getNearestInteractableFaculty(playerPos: THREE.Vector3): {
    id: string;
    facultyId: GectFacultyId;
    name: string;
    dist: number;
  } | null {
    let best: { id: string; facultyId: GectFacultyId; name: string; dist: number } | null = null;
    for (const rt of this.runtimes) {
      const d = Math.hypot(rt.pos.x - playerPos.x, rt.pos.z - playerPos.z);
      if (d <= 3.1 && (!best || d < best.dist)) {
        best = {
          id: `faculty_npc_${rt.profile.id}`,
          facultyId: rt.profile.id,
          name: rt.profile.name,
          dist: d,
        };
      }
    }
    return best;
  }

  openDialogue(facultyId: GectFacultyId): boolean {
    const rt = this.runtimes.find((r) => r.profile.id === facultyId);
    if (!rt) return false;
    this.activeFacultyId = facultyId;
    this.activeDialogue = {
      npcKind: 'faculty',
      npcId: facultyId,
      speakerName: rt.profile.name,
      departmentTag: `GECT · ${rt.profile.department}`,
      portraitPath: rt.profile.portraitPath,
      activityLabel: rt.currentAreaLabel,
      subtitle: `${rt.profile.academicSpecialty} — ${rt.profile.personalityTrait}`,
      text: rt.profile.dialogue.greeting,
      topics: FACULTY_DIALOGUE_TOPIC_LABELS,
      activeTopicIndex: 0,
    };
    return true;
  }

  selectDialogueTopic(topicIndex: number): void {
    if (!this.activeDialogue || !this.activeFacultyId) return;
    const rt = this.runtimes.find((r) => r.profile.id === this.activeFacultyId);
    if (!rt) return;

    if (topicIndex >= FACULTY_DIALOGUE_TOPIC_LABELS.length - 1) {
      this.closeDialogue();
      return;
    }

    this.activeDialogue = {
      ...this.activeDialogue,
      text: getFacultyTopicReply(rt.profile, topicIndex),
      activeTopicIndex: topicIndex,
    };
  }

  closeDialogue(): void {
    if (this.activeFacultyId) {
      const rt = this.runtimes.find((r) => r.profile.id === this.activeFacultyId);
      if (rt) {
        rt.state = 'at_slot';
        rt.avatar.setExpression('smile');
      }
    }
    this.activeDialogue = null;
    this.activeFacultyId = null;
  }

  getDialogueState(): GectFacultyDialogueState | null {
    return this.activeDialogue;
  }

  getDebugState() {
    return {
      totalFaculty: this.runtimes.length,
      loadedCount: this.runtimes.filter((r) => r.avatar.isLoaded()).length,
      activeDialogueFaculty: this.activeFacultyId,
      faculty: this.runtimes.map((r) => ({
        id: r.profile.id,
        name: r.profile.name,
        department: r.profile.department,
        ageLabel: r.profile.ageLabel,
        bodyType: r.profile.bodyType,
        hasSpectacles: r.profile.hasSpectacles,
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
      this.deps.nameLabels.unregister(`faculty_${rt.profile.id}`);
      rt.avatar.dispose();
    }
  }
}
