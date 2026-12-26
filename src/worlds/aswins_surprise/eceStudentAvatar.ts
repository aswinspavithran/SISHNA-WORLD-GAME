import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { EceStudentProfile } from './eceStudentsData';

export type EceStudentAnimMode =
  | 'idle'
  | 'walk'
  | 'turn'
  | 'sit_chair'
  | 'write_notes'
  | 'wave'
  | 'talk'
  | 'laugh'
  | 'check_phone'
  | 'observe_lab';

export type EceStudentExpression = 'neutral' | 'smile' | 'happy' | 'talking' | 'surprised';

function createStudentContactShadow(name: string): THREE.Mesh {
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
 * Production-quality rigged 3D GECT ECE student avatar controller.
 * Matches Sishna & Aswin's skin shading, facial morph targets, blinking, gaze tracking,
 * phone prop handling, seated writing, lab observation, and distance-throttled animation.
 */
export class EceStudentAvatar {
  readonly root = new THREE.Group();
  readonly profile: EceStudentProfile;

  private model: THREE.Group | null = null;
  private contactShadow: THREE.Mesh;
  private phoneMesh: THREE.Mesh | null = null;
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

  private mode: EceStudentAnimMode = 'idle';
  private expression: EceStudentExpression = 'neutral';
  private moveSpeed = 0;
  private time = 0;
  private walkPhase = 0;
  private blinkTimer = 2.0;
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

  constructor(profile: EceStudentProfile, phaseSeed = 0) {
    this.profile = profile;
    this.root.name = `EceStudent_${profile.id}`;
    this.time = phaseSeed * 1.73;
    this.blinkTimer = 1.6 + (phaseSeed % 5) * 0.45;
    this.contactShadow = createStudentContactShadow(`ece_${profile.id}_shadow`);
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
      this.model.name = `ece_${this.profile.id}_model`;

      // Ground soles cleanly to y = 0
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
                // Match Sishna & Aswin's realistic warm subsurface skin shading across all lighting
                m.envMapIntensity = 0.48;
                m.emissive = new THREE.Color(0x3a1e15);
                m.emissiveIntensity = 0.11;
                if (m instanceof THREE.MeshPhysicalMaterial) {
                  m.sheen = 0.24;
                  m.sheenRoughness = 0.72;
                  m.sheenColor = new THREE.Color(0xe8bc9c);
                  m.clearcoat = 0.02;
                  m.clearcoatRoughness = 0.62;
                }
              } else if (m.name === 'Mat_StudentHair') {
                m.envMapIntensity = 0.28;
                if (m instanceof THREE.MeshPhysicalMaterial && !this.profile.isThattam) {
                  m.sheen = 0.16;
                  m.sheenRoughness = 0.58;
                  m.sheenColor = new THREE.Color(0x28201e);
                  m.clearcoat = 0.06;
                  m.clearcoatRoughness = 0.50;
                }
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

      // Attach a small 3D smartphone prop to Hand_R (shown only during check_phone)
      const handR = this.bones.get('Hand_R');
      if (handR) {
        const phoneGeo = new THREE.BoxGeometry(0.072, 0.145, 0.011);
        const phoneMat = new THREE.MeshStandardMaterial({
          color: 0x1a1e28,
          emissive: 0x4a78c8,
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.4,
        });
        this.phoneMesh = new THREE.Mesh(phoneGeo, phoneMat);
        this.phoneMesh.position.set(0.012, 0.065, -0.024);
        this.phoneMesh.rotation.set(0.25, 0.15, 0);
        this.phoneMesh.visible = false;
        handR.add(this.phoneMesh);
      }

      this.root.add(this.model);
      this.root.updateMatrixWorld(true);
      this.loaded = true;
    });

    return this.loadPromise;
  }

  setMode(mode: EceStudentAnimMode): void {
    this.mode = mode;
  }

  getMode(): EceStudentAnimMode {
    return this.mode;
  }

  setExpression(expr: EceStudentExpression): void {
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
      targets.expr_smile = 0.80;
    } else if (this.expression === 'happy') {
      targets.expr_happy = 0.86;
    } else if (this.expression === 'surprised') {
      targets.expr_surprised = 0.76;
    } else if (this.expression === 'talking') {
      const syll = Math.sin(t * 9.0) * 0.5 + 0.5;
      const syll2 = Math.sin(t * 5.6 + 1.2) * 0.5 + 0.5;
      targets.expr_smile = 0.34;
      targets.expr_talk_a = syll * 0.66;
      targets.expr_talk_o = syll2 * 0.42 * (1 - syll * 0.5);
    } else {
      targets.expr_smile = 0.16 + Math.sin(t * 0.55) * 0.04;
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

  /**
   * Distance-aware update: full fidelity near Sishna, throttled skeletal ticks far away
   * so all 14 rigged students run smoothly without compromising close-up realism.
   */
  update(dt: number, distToPlayer: number): void {
    if (!this.model) return;
    const minInterval = distToPlayer > 48 ? 0.22 : distToPlayer > 24 ? 0.066 : 0;
    this.updateAccum += dt;
    if (minInterval > 0 && this.updateAccum < minInterval) return;

    const stepDt = Math.min(this.updateAccum, 0.08);
    this.updateAccum = 0;

    this.time += stepDt;
    const t = this.time;
    const lerp = Math.min(1, stepDt * 9.0);
    const breath = Math.sin(t * 2.1);

    // 1. Blinking & facial morphs (full detail within 28m)
    if (distToPlayer < 28) {
      this.blinkTimer -= stepDt;
      if (this.blinkTimer <= 0) {
        this.blinkProgress += stepDt * 8.0;
        if (this.blinkProgress >= Math.PI) {
          this.blinkProgress = 0;
          this.blinkTimer = 2.4 + Math.abs(Math.sin(t * 3.1)) * 2.1;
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

    // 2. Subtle gaze tracking
    let lookYaw = 0;
    let lookPitch = 0;
    if (this.lookTarget && this.mode !== 'walk' && this.mode !== 'check_phone') {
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

    const isSeated = this.mode === 'sit_chair' || this.mode === 'write_notes';
    this.contactShadow.visible = !isSeated;
    if (this.phoneMesh) {
      this.phoneMesh.visible = this.mode === 'check_phone';
    }

    // 3. Body Skeletal State Machine
    if (this.mode === 'walk') {
      const effectiveSpeed = this.moveSpeed > 0.05 ? this.moveSpeed : 1.55;
      const strideAmp = THREE.MathUtils.clamp(0.22 + effectiveSpeed * 0.09, 0.22, 0.48);
      const fullStrideDist = 4 * this.profile.legLen * Math.sin(strideAmp);
      const walkOmega = (effectiveSpeed / Math.max(0.45, fullStrideDist)) * Math.PI * 2;
      this.walkPhase += walkOmega * stepDt;

      const w = this.walkPhase;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const walkLerp = Math.min(1, stepDt * 14.0);
      const bob = Math.abs(c) * (0.011 + strideAmp * 0.025);
      const kneeLift = strideAmp * 1.32;
      const armAmp = strideAmp * 0.78;

      this.setBonePosOffset('Hips', s * 0.009, bob - 0.008, 0, walkLerp);
      this.setBoneOffset('Hips', 0.015, -s * 0.045, s * 0.016, walkLerp);
      this.setBoneOffset('Spine', 0.025, s * 0.032, -s * 0.012, walkLerp);
      this.setBoneOffset('Chest', 0.015 + breath * 0.012, s * 0.038, -s * 0.008, walkLerp);
      this.setBoneOffset('Neck', -0.01, -s * 0.02, 0, walkLerp);
      this.setBoneOffset('Head', Math.sin(t * 1.1) * 0.014, -s * 0.02 + Math.sin(t * 0.55) * 0.03, 0, walkLerp);

      this.setBoneOffset('Thigh_L', -s * strideAmp, 0, -0.02, walkLerp);
      this.setBoneOffset('Shin_L', Math.max(0, c) * kneeLift + 0.04, 0, 0, walkLerp);
      this.setBoneOffset('Foot_L', -Math.max(0, c) * 0.12 + Math.max(0, -s) * 0.07, 0, 0, walkLerp);

      this.setBoneOffset('Thigh_R', s * strideAmp, 0, 0.02, walkLerp);
      this.setBoneOffset('Shin_R', Math.max(0, -c) * kneeLift + 0.04, 0, 0, walkLerp);
      this.setBoneOffset('Foot_R', -Math.max(0, -c) * 0.12 + Math.max(0, s) * 0.07, 0, 0, walkLerp);

      this.setBoneOffset('UpperArm_L', s * armAmp, 0, -0.075, walkLerp);
      this.setBoneOffset('Forearm_L', -0.18 - Math.max(0, -s) * 0.15, 0, 0, walkLerp);
      this.setBoneOffset('Hand_L', -s * 0.04, 0, 0.04, walkLerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.15, walkLerp);

      this.setBoneOffset('UpperArm_R', -s * armAmp, 0, 0.075, walkLerp);
      this.setBoneOffset('Forearm_R', -0.18 - Math.max(0, s) * 0.15, 0, 0, walkLerp);
      this.setBoneOffset('Hand_R', s * 0.04, 0, -0.04, walkLerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.15, walkLerp);
    } else if (isSeated) {
      const writing = this.mode === 'write_notes';
      const kneeSpread = this.profile.gender === 'M' ? 0.08 : 0.03;
      this.setBonePosOffset('Hips', 0, this.profile.seatHipOffset, 0.02, lerp);
      this.setBoneOffset('Hips', 0.02, 0, 0, lerp);
      this.setBoneOffset('Spine', (writing ? 0.14 : 0.04) + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', (writing ? 0.10 : 0.03) + breath * 0.014, Math.sin(t * 0.45) * 0.02, 0, lerp);
      this.setBoneOffset('Neck', (writing ? 0.10 : 0.01) + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', (writing ? 0.14 : -0.01) + lookPitch * 0.65, lookYaw * 0.65 + Math.sin(t * 0.4) * 0.04, 0, lerp);

      this.setBoneOffset('Thigh_L', -1.48, -kneeSpread, -0.04, lerp);
      this.setBoneOffset('Shin_L', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.04, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.48, kneeSpread, 0.04, lerp);
      this.setBoneOffset('Shin_R', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.04, 0, 0, lerp);

      if (writing) {
        const scribble = Math.sin(t * 6.5) * 0.05;
        this.setBoneQuatOffset('UpperArm_L', -0.58, 0, -0.12, lerp);
        this.setBoneQuatOffset('Forearm_L', -0.88, 0, 0.22, lerp);
        this.setBoneQuatOffset('Hand_L', 0.08, 0, 0.05, lerp);

        this.setBoneQuatOffset('UpperArm_R', -0.64, 0, 0.10, lerp);
        this.setBoneQuatOffset('Forearm_R', -0.94 + scribble, 0, -0.22 + scribble * 0.6, lerp);
        this.setBoneQuatOffset('Hand_R', 0.06, scribble * 0.8, -0.06, lerp);
      } else {
        this.setBoneQuatOffset('UpperArm_L', -0.42, 0, -0.12, lerp);
        this.setBoneQuatOffset('Forearm_L', -0.72, 0, 0.18, lerp);
        this.setBoneQuatOffset('Hand_L', 0.08, 0, 0.04, lerp);

        this.setBoneQuatOffset('UpperArm_R', -0.42, 0, 0.12, lerp);
        this.setBoneQuatOffset('Forearm_R', -0.72, 0, -0.18, lerp);
        this.setBoneQuatOffset('Hand_R', 0.08, 0, -0.04, lerp);
      }
      this.setBoneOffset('Fingers_L', 0, 0, 0.18, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.18, lerp);
    } else if (this.mode === 'check_phone') {
      // Natural college student checking mobile phone
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.02, 0, lerp);
      this.setBoneOffset('Spine', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.05 + breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Neck', 0.16, -0.04, 0, lerp);
      this.setBoneOffset('Head', 0.26 + Math.sin(t * 0.9) * 0.02, -0.05, 0, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.58, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -1.24 + Math.sin(t * 1.4) * 0.02, 0, -0.26, lerp);
      this.setBoneQuatOffset('Hand_R', -0.18, 0.12, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.24, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.22, 0, -0.10, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.55, 0, 0.12, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'observe_lab') {
      // Observing oscilloscope / laboratory bench equipment
      this.setBonePosOffset('Hips', 0, -0.01 + breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0.04, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.08 + breath * 0.012, 0.03, 0, lerp);
      this.setBoneOffset('Chest', 0.06 + breath * 0.014, 0.03, 0, lerp);
      this.setBoneOffset('Neck', 0.04 + lookPitch * 0.25, lookYaw * 0.3 + Math.sin(t * 0.8) * 0.06, 0, lerp);
      this.setBoneOffset('Head', 0.06 + lookPitch * 0.5, lookYaw * 0.5 + Math.sin(t * 0.8) * 0.10, 0, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.46, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.96 + Math.sin(t * 1.9) * 0.06, 0, -0.14, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06, 0, -0.06, lerp);
      this.setBoneQuatOffset('UpperArm_L', -0.24, 0, -0.10, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.52, 0, 0.10, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.04, lerp);

      this.setBoneOffset('Thigh_L', -0.03, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.04, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.03, 0, 0, lerp);
    } else if (this.mode === 'wave') {
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.04, -0.012, lerp);
      this.setBoneOffset('Spine', breath * 0.014, -0.03, 0.012, lerp);
      this.setBoneOffset('Chest', breath * 0.018, -0.04, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.02 + lookPitch * 0.65, lookYaw * 0.65, 0.04, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.58, 0, 0.42, lerp);
      this.setBoneQuatOffset('Forearm_R', -1.28, 0, -0.18 + Math.sin(t * 7.2) * 0.24, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06, 0, Math.sin(t * 7.2) * 0.18, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.05, lerp);

      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.08, lerp);
      this.setBoneOffset('Forearm_L', -0.15, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'talk' || this.mode === 'laugh') {
      const g1 = Math.sin(t * 3.2);
      const g2 = Math.cos(t * 2.5);
      const laughBounce = this.mode === 'laugh' ? Math.sin(t * 9.6) * 0.026 : 0;

      this.setBonePosOffset('Hips', g2 * 0.005, breath * 0.004 + Math.abs(laughBounce) * 0.3, 0, lerp);
      this.setBoneOffset('Hips', 0, g2 * 0.03, 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.015 + laughBounce, -g2 * 0.02, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.020 + laughBounce, g1 * 0.035, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3 + Math.sin(t * 2.6) * 0.03, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.65 + Math.sin(t * 3.4) * 0.045, lookYaw * 0.65 + g2 * 0.04, g1 * 0.025, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.34 + g1 * 0.14, 0, 0.14 + Math.max(0, g1) * 0.08, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.82 + g2 * 0.22, 0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06 + g1 * 0.12, 0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.10, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.22 - g2 * 0.10, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.62 - g1 * 0.16, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.12, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else {
      // Natural student idle
      const sway = Math.sin(t * 0.9);
      this.setBonePosOffset('Hips', sway * 0.006, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.02 + sway * 0.015, 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.014, 0.02, -0.01, lerp);
      this.setBoneOffset('Chest', breath * 0.018, 0.02, -0.006, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35 + Math.sin(t * 0.45) * 0.025, 0, lerp);
      this.setBoneOffset(
        'Head',
        lookPitch * 0.65 + Math.sin(t * 0.75) * 0.018,
        lookYaw * 0.65 + Math.sin(t * 0.45) * 0.055,
        Math.cos(t * 0.5) * 0.018,
        lerp
      );

      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.068, lerp);
      this.setBoneOffset('Forearm_L', -0.14, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16 + breath * 0.02, lerp);

      this.setBoneOffset('UpperArm_R', 0.02, 0, 0.068, lerp);
      this.setBoneOffset('Forearm_R', -0.14, 0, 0, lerp);
      this.setBoneOffset('Hand_R', 0, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.16 - breath * 0.02, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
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
