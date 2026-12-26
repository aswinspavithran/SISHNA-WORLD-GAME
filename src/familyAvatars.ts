import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  DEFAULT_SAHISHNA_WARDROBE,
  SAHISHNA_ACCESSORIES,
  SAHISHNA_OUTFITS,
  getOrCreateFabricTexture,
  type SahishnaWardrobeState,
} from './companionWardrobeCatalog';

export type FamilyAnimationMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'sit_chair'
  | 'wave'
  | 'nod'
  | 'talk'
  | 'laugh'
  | 'blessing'
  | 'look_around'
  | 'excited';

export type FamilyExpression = 'neutral' | 'smile' | 'happy' | 'talking' | 'surprised';

interface Spring1D {
  pos: number;
  vel: number;
}

function stepSpring(
  s: Spring1D,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  minVal: number,
  maxVal: number
): number {
  const subDt = dt * 0.5;
  for (let i = 0; i < 2; i++) {
    const acc = -stiffness * (s.pos - target) - damping * s.vel;
    s.vel += acc * subDt;
    s.pos += s.vel * subDt;
    if (s.pos < minVal) {
      s.pos = minVal;
      if (s.vel < 0) s.vel *= -0.15;
    } else if (s.pos > maxVal) {
      s.pos = maxVal;
      if (s.vel > 0) s.vel *= -0.15;
    }
  }
  return s.pos;
}

function createContactShadow(name: string, radius = 0.88): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius, radius);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.40 } },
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

export interface FamilyCharacterConfig {
  id: 'swapna' | 'mohanan' | 'sahishna';
  modelPath: string;
  rootName: string;
  faceMatName: string;
  skinMatName: string;
  hairMatName: string;
  legLen: number;
  seatHipOffset: number;
  eyeHeight: number;
  youthfulEnergy: boolean;
  hasPallu?: boolean;
  hasPonytails?: boolean;
}

/**
 * Shared production-quality rigged 3D family character controller matching Sishna & Aswin's
 * skin shading, facial morph targets, eye blinking, gaze tracking, and grounded skeletal animation.
 */
export class FamilyHumanAvatar {
  readonly root = new THREE.Group();
  readonly config: FamilyCharacterConfig;
  private model: THREE.Group | null = null;
  private contactShadow: THREE.Mesh;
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

  private mode: FamilyAnimationMode = 'idle';
  private expression: FamilyExpression = 'neutral';
  private moveSpeed = 0;
  private time = 0;
  private walkPhase = 0;
  private blinkTimer = 2.4;
  private blinkProgress = 0;
  private lookTarget: THREE.Vector3 | null = null;

  private exprWeights: Record<string, number> = {
    expr_blink: 0,
    expr_smile: 0,
    expr_happy: 0,
    expr_surprised: 0,
    expr_talk_a: 0,
    expr_talk_o: 0,
  };

  private hairSpring: Spring1D = { pos: 0, vel: 0 };
  private clothSpring: Spring1D = { pos: 0, vel: 0 };

  // Dedicated Child Wardrobe state for Sahishna (age-appropriate, child proportions)
  private sahishnaWardrobe: SahishnaWardrobeState = { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] };
  private wardrobeMats = new Map<string, THREE.MeshStandardMaterial>();
  private origMatBackups = new Map<string, { color: THREE.Color; map: THREE.Texture | null; roughness: number; metalness: number; emissive: THREE.Color; emissiveIntensity: number }>();
  private overlayNodes: THREE.Object3D[] = [];
  private handHoldPose: 'left' | 'right' | 'none' = 'none';

  constructor(config: FamilyCharacterConfig) {
    this.config = config;
    this.root.name = config.rootName;
    this.contactShadow = createContactShadow(`${config.id}_contact_shadow`, config.youthfulEnergy ? 0.78 : 0.90);
    this.root.add(this.contactShadow);
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  async load(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = this.gltfLoader.loadAsync(this.config.modelPath).then((gltf) => {
      this.model = gltf.scene;
      this.model.name = `${this.config.id}_model`;

      // Ground soles precisely to y = 0
      const box = new THREE.Box3().setFromObject(this.model);
      if (Number.isFinite(box.min.y)) {
        this.model.position.y -= box.min.y;
      }

      this.morphMeshes = [];
      this.model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;

          if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
            this.morphMeshes.push(obj);
          }

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              if (
                this.config.id === 'sahishna' &&
                (m.name === 'Mat_SahishnaKurti' ||
                  m.name === 'Mat_SahishnaLeggings' ||
                  m.name === 'Mat_SahishnaHairband' ||
                  m.name === 'Mat_SahishnaHairTie' ||
                  m.name === 'Mat_SahishnaSandal')
              ) {
                this.wardrobeMats.set(m.name, m);
                if (!this.origMatBackups.has(m.name)) {
                  this.origMatBackups.set(m.name, {
                    color: m.color.clone(),
                    map: m.map,
                    roughness: m.roughness,
                    metalness: m.metalness,
                    emissive: m.emissive.clone(),
                    emissiveIntensity: m.emissiveIntensity,
                  });
                }
              }
              if (m.name === this.config.faceMatName || m.name === this.config.skinMatName) {
                // Match Sishna & Aswin's warm realistic subsurface skin shading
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
              } else if (m.name === this.config.hairMatName) {
                m.envMapIntensity = 0.28;
                if (m instanceof THREE.MeshPhysicalMaterial) {
                  m.sheen = 0.16;
                  m.sheenRoughness = 0.58;
                  m.sheenColor = new THREE.Color(0x28201e);
                  m.clearcoat = 0.06;
                  m.clearcoatRoughness = 0.50;
                }
              } else {
                m.envMapIntensity = 0.44;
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

      this.root.add(this.model);
      this.root.updateMatrixWorld(true);
      this.loaded = true;
      if (this.config.id === 'sahishna') {
        this.applySahishnaWardrobe(this.sahishnaWardrobe);
      }
    });

    return this.loadPromise;
  }

  setHandHoldPose(side: 'left' | 'right' | 'none'): void {
    this.handHoldPose = side;
  }

  private clearWardrobeOverlays(): void {
    for (const n of this.overlayNodes) {
      n.parent?.remove(n);
    }
    this.overlayNodes = [];
  }

  private attachOverlay(boneName: string, obj: THREE.Object3D): void {
    const bone = this.bones.get(boneName);
    if (bone) {
      bone.add(obj);
      this.overlayNodes.push(obj);
    }
  }

  applySahishnaWardrobe(state: SahishnaWardrobeState): void {
    if (this.config.id !== 'sahishna') return;
    this.sahishnaWardrobe = { outfitId: state.outfitId, accessories: [...state.accessories] };
    if (!this.loaded) return;

    const outfit = SAHISHNA_OUTFITS.find((o) => o.id === state.outfitId) ?? SAHISHNA_OUTFITS[0];
    this.clearWardrobeOverlays();

    const restoreMat = (name: string) => {
      const m = this.wardrobeMats.get(name);
      const b = this.origMatBackups.get(name);
      if (!m || !b) return;
      m.color.copy(b.color);
      m.map = b.map;
      m.roughness = b.roughness;
      m.metalness = b.metalness;
      m.emissive.copy(b.emissive);
      m.emissiveIntensity = b.emissiveIntensity;
      m.needsUpdate = true;
    };

    if (outfit.isDefault) {
      restoreMat('Mat_SahishnaKurti');
      restoreMat('Mat_SahishnaLeggings');
      restoreMat('Mat_SahishnaHairband');
      restoreMat('Mat_SahishnaHairTie');
      restoreMat('Mat_SahishnaSandal');
    } else {
      const kurtiMat = this.wardrobeMats.get('Mat_SahishnaKurti');
      if (kurtiMat) {
        kurtiMat.color.set('#ffffff');
        kurtiMat.map = getOrCreateFabricTexture(`sahishna_top_${outfit.id}`, outfit.topColor, outfit.topAccent, outfit.pattern);
        kurtiMat.roughness = 0.66;
        kurtiMat.emissive.set(outfit.emissive ?? '#000000');
        kurtiMat.emissiveIntensity = outfit.emissiveIntensity ?? 0;
        kurtiMat.needsUpdate = true;
      }
      const legMat = this.wardrobeMats.get('Mat_SahishnaLeggings');
      if (legMat) {
        legMat.color.set('#ffffff');
        legMat.map = getOrCreateFabricTexture(`sahishna_bot_${outfit.id}`, outfit.bottomColor, outfit.bottomAccent, 'solid');
        legMat.roughness = 0.72;
        legMat.needsUpdate = true;
      }
      const bandMat = this.wardrobeMats.get('Mat_SahishnaHairband');
      if (bandMat) {
        bandMat.color.set(outfit.hairbandColor);
        bandMat.needsUpdate = true;
      }
      const tieMat = this.wardrobeMats.get('Mat_SahishnaHairTie');
      if (tieMat) {
        tieMat.color.set(outfit.hairbandColor);
        tieMat.needsUpdate = true;
      }
      const sandalMat = this.wardrobeMats.get('Mat_SahishnaSandal');
      if (sandalMat) {
        sandalMat.color.set(outfit.shoeColor);
        sandalMat.needsUpdate = true;
      }
    }

    // Age-appropriate, child-proportioned 3D garment overlays
    if (outfit.overlay === 'pavada_skirt' || outfit.overlay === 'party_frock' || outfit.overlay === 'fairy_wings') {
      const skirtMat = new THREE.MeshStandardMaterial({
        map: getOrCreateFabricTexture(
          `sahishna_skirt_${outfit.id}`,
          outfit.bottomColor,
          outfit.bottomAccent,
          outfit.pattern
        ),
        roughness: 0.62,
        side: THREE.DoubleSide,
      });
      const isLongPavada = outfit.overlay === 'pavada_skirt';
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, isLongPavada ? 0.25 : 0.28, isLongPavada ? 0.62 : 0.44, 22, 1, true),
        skirtMat
      );
      skirt.position.set(0, isLongPavada ? -0.34 : -0.24, 0);
      skirt.castShadow = true;
      this.attachOverlay('Hips', skirt);
    }

    if (outfit.overlay === 'fairy_wings') {
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0xf4dcff,
        emissive: 0xc288f5,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      });
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), wingMat);
        wing.scale.set(0.65, 1.1, 1);
        wing.position.set(s * 0.14, 0.06, -0.14);
        wing.rotation.y = s * -0.45;
        this.attachOverlay('Chest', wing);
      }
    } else if (outfit.overlay === 'winter_scarf') {
      const scarfMat = new THREE.MeshStandardMaterial({ color: outfit.topAccent, roughness: 0.88 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.035, 10, 18), scarfMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.18, 0.01);
      this.attachOverlay('Chest', ring);
    } else if (outfit.overlay === 'neon_stars') {
      const starMat = new THREE.MeshStandardMaterial({
        color: outfit.topAccent,
        emissive: outfit.topAccent,
        emissiveIntensity: 1.2,
      });
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), starMat);
      badge.position.set(0.05, 0.08, 0.11);
      this.attachOverlay('Chest', badge);
    } else if (outfit.overlay === 'space_gear' || outfit.overlay === 'dive_gear') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.24, 0.09),
        new THREE.MeshStandardMaterial({
          color: outfit.overlay === 'space_gear' ? 0xe4e8f8 : 0xffbe68,
          metalness: 0.45,
          roughness: 0.3,
        })
      );
      pack.position.set(0, 0.04, -0.13);
      this.attachOverlay('Chest', pack);
    }

    // Child-appropriate accessories
    for (const accId of state.accessories) {
      const acc = SAHISHNA_ACCESSORIES.find((a) => a.id === accId);
      if (!acc) continue;

      if (acc.hairbandOverride) {
        const bandMat = this.wardrobeMats.get('Mat_SahishnaHairband');
        if (bandMat) {
          bandMat.color.set(acc.hairbandOverride);
          bandMat.needsUpdate = true;
        }
      }
      if (acc.shoeOverride) {
        const sandalMat = this.wardrobeMats.get('Mat_SahishnaSandal');
        if (sandalMat) {
          sandalMat.color.set(acc.shoeOverride);
          sandalMat.needsUpdate = true;
        }
      }
      if (acc.slot === 'clips') {
        const clipMat = new THREE.MeshStandardMaterial({ color: acc.color, roughness: 0.32, metalness: 0.15 });
        for (const s of [-1, 1]) {
          const clip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.018), clipMat);
          clip.position.set(s * 0.085, 0.145, 0.04);
          clip.rotation.z = s * -0.3;
          this.attachOverlay('Head', clip);
        }
      } else if (acc.slot === 'jewellery') {
        if (acc.id === 'sahishna_acc_jewel_chain') {
          const chain = new THREE.Mesh(
            new THREE.TorusGeometry(0.082, 0.006, 8, 20),
            new THREE.MeshStandardMaterial({ color: acc.color, metalness: 0.88, roughness: 0.2 })
          );
          chain.rotation.x = Math.PI / 2 + 0.3;
          chain.position.set(0, 0.155, 0.03);
          this.attachOverlay('Chest', chain);
        } else {
          const bangle = new THREE.Mesh(
            new THREE.TorusGeometry(0.034, 0.007, 8, 16),
            new THREE.MeshStandardMaterial({ color: acc.color, metalness: 0.65, roughness: 0.24 })
          );
          bangle.rotation.x = Math.PI / 2;
          bangle.position.set(0, -0.18, 0);
          this.attachOverlay('Forearm_R', bangle);
        }
      } else if (acc.slot === 'bag') {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.22, 0.09),
          new THREE.MeshStandardMaterial({ color: acc.color, roughness: 0.7 })
        );
        bag.position.set(0, 0.02, -0.13);
        this.attachOverlay('Chest', bag);
      }
    }
  }

  setMode(mode: FamilyAnimationMode): void {
    this.mode = mode;
  }

  getMode(): FamilyAnimationMode {
    return this.mode;
  }

  setExpression(expr: FamilyExpression): void {
    this.expression = expr;
  }

  getExpression(): FamilyExpression {
    return this.expression;
  }

  setMoveSpeed(speed: number): void {
    this.moveSpeed = Math.max(0, speed);
  }

  setLookTarget(worldPos: THREE.Vector3 | null): void {
    this.lookTarget = worldPos;
  }

  getBoneNames(): string[] {
    return Array.from(this.bones.keys());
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
      targets.expr_smile = 0.85;
    } else if (this.expression === 'happy') {
      targets.expr_happy = 0.88;
    } else if (this.expression === 'surprised') {
      targets.expr_surprised = 0.80;
    } else if (this.expression === 'talking') {
      const syll = Math.sin(t * 9.4) * 0.5 + 0.5;
      const syll2 = Math.sin(t * 5.8 + 1.1) * 0.5 + 0.5;
      targets.expr_smile = 0.36;
      targets.expr_talk_a = syll * 0.68;
      targets.expr_talk_o = syll2 * 0.44 * (1 - syll * 0.5);
    } else {
      targets.expr_smile = this.config.youthfulEnergy ? 0.24 + Math.sin(t * 0.8) * 0.06 : 0.18 + Math.sin(t * 0.5) * 0.04;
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
        if (idx !== undefined) {
          inf[idx] = val;
        }
      }
    }
  }

  update(dt: number): void {
    if (!this.model) return;
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;
    const t = this.time;
    const lerp = Math.min(1, clampedDt * 8.5);
    const youth = this.config.youthfulEnergy;
    const breath = Math.sin(t * (youth ? 2.4 : 1.9));

    // 1. Periodic natural blinking
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += clampedDt * 8.0;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.3 + Math.abs(Math.sin(t * 3.3)) * 2.0;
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
    this.updateFacialExpressions(clampedDt, t, blinkAmt);

    // Subtle gaze tracking toward Sishna
    let lookYaw = 0;
    let lookPitch = 0;
    if (this.lookTarget && this.mode !== 'walk' && this.mode !== 'run') {
      this.root.getWorldPosition(this.tmpWorldPos);
      this.tmpLocalTarget.copy(this.lookTarget).sub(this.tmpWorldPos);
      const worldAngle = Math.atan2(this.tmpLocalTarget.x, this.tmpLocalTarget.z);
      let relYaw = worldAngle - this.root.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      lookYaw = THREE.MathUtils.clamp(relYaw, -0.52, 0.52);
      const horiz = Math.max(0.5, Math.hypot(this.tmpLocalTarget.x, this.tmpLocalTarget.z));
      const dy = (this.lookTarget.y + 1.50) - (this.tmpWorldPos.y + this.config.eyeHeight);
      lookPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.24, 0.24);
    }

    this.contactShadow.visible = this.mode !== 'sit_chair';

    // 2. Skeletal Animation State Machine
    if (this.mode === 'walk' || this.mode === 'run') {
      const isRun = this.mode === 'run' || this.moveSpeed > 3.6;
      const effectiveSpeed = this.moveSpeed > 0.05 ? this.moveSpeed : isRun ? 4.6 : 1.9;
      // Shorter, bouncier stride for 15yo Sahishna; graceful measured stride for Swapna/Mohanan
      const strideCap = this.config.id === 'swapna' ? 0.36 : youth ? 0.56 : 0.44;
      const strideAmp = THREE.MathUtils.clamp(0.22 + effectiveSpeed * 0.088, 0.22, strideCap);
      const fullStrideDist = 4 * this.config.legLen * Math.sin(strideAmp);
      const walkOmega = (effectiveSpeed / Math.max(0.45, fullStrideDist)) * Math.PI * 2;
      this.walkPhase += walkOmega * clampedDt;

      const w = this.walkPhase;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const walkLerp = Math.min(1, clampedDt * 15.0);
      const runRatio = THREE.MathUtils.clamp((effectiveSpeed - 2.6) / 2.0, 0, 1);
      const bounceBoost = youth ? 1.35 : 0.85;
      const bob = Math.abs(c) * (0.012 + strideAmp * 0.028) * bounceBoost;
      const kneeLift = strideAmp * (1.32 + runRatio * 0.30);
      const armAmp = strideAmp * (youth ? 0.98 : 0.72);
      const torsoLean = 0.02 + runRatio * 0.09;

      this.setBonePosOffset('Hips', s * 0.010, bob - 0.008 - runRatio * 0.012, 0, walkLerp);
      this.setBoneOffset('Hips', torsoLean * 0.5, -s * (0.04 + strideAmp * 0.04), s * 0.018, walkLerp);
      this.setBoneOffset('Spine', torsoLean, s * 0.035, -s * 0.014, walkLerp);
      this.setBoneOffset('Chest', torsoLean * 0.5 + breath * 0.014, s * 0.04, -s * 0.010, walkLerp);
      this.setBoneOffset('Neck', -torsoLean * 0.4, -s * 0.02, 0, walkLerp);
      this.setBoneOffset('Head', Math.sin(t * 1.2) * 0.015, -s * 0.02 + Math.sin(t * 0.6) * 0.03, 0, walkLerp);

      this.setBoneOffset('Thigh_L', -s * strideAmp, 0, -0.02, walkLerp);
      this.setBoneOffset('Shin_L', Math.max(0, c) * kneeLift + 0.04 + runRatio * 0.08, 0, 0, walkLerp);
      this.setBoneOffset('Foot_L', -Math.max(0, c) * 0.12 + Math.max(0, -s) * 0.07, 0, 0, walkLerp);

      this.setBoneOffset('Thigh_R', s * strideAmp, 0, 0.02, walkLerp);
      this.setBoneOffset('Shin_R', Math.max(0, -c) * kneeLift + 0.04 + runRatio * 0.08, 0, 0, walkLerp);
      this.setBoneOffset('Foot_R', -Math.max(0, -c) * 0.12 + Math.max(0, s) * 0.07, 0, 0, walkLerp);

      const elbowBase = -0.18 - runRatio * 0.48;
      this.setBoneOffset('UpperArm_L', s * armAmp, 0, -0.08, walkLerp);
      this.setBoneOffset('Forearm_L', elbowBase - Math.max(0, -s) * 0.18, 0, 0, walkLerp);
      this.setBoneOffset('Hand_L', -s * 0.04, 0, 0.04, walkLerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16, walkLerp);

      this.setBoneOffset('UpperArm_R', -s * armAmp, 0, 0.08, walkLerp);
      this.setBoneOffset('Forearm_R', elbowBase - Math.max(0, s) * 0.18, 0, 0, walkLerp);
      this.setBoneOffset('Hand_R', s * 0.04, 0, -0.04, walkLerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.16, walkLerp);
    } else if (this.mode === 'sit_chair') {
      this.setBonePosOffset('Hips', 0, this.config.seatHipOffset, 0.02, lerp);
      this.setBoneOffset('Hips', 0.02, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.03 + breath * 0.014, Math.sin(t * 0.45) * 0.02, 0, lerp);
      this.setBoneOffset('Neck', 0.01 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.01 + lookPitch * 0.65, lookYaw * 0.65 + Math.sin(t * 0.42) * 0.04, 0, lerp);

      const kneeSpread = this.config.id === 'mohanan' ? 0.09 : 0.03;
      this.setBoneOffset('Thigh_L', -1.48, -kneeSpread, -0.04, lerp);
      this.setBoneOffset('Shin_L', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.04, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.48, kneeSpread, 0.04, lerp);
      this.setBoneOffset('Shin_R', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.04, 0, 0, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.42, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.72, 0, 0.18, lerp);
      this.setBoneQuatOffset('Hand_L', 0.08, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.18, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.42, 0, 0.12, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.72, 0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', 0.08, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.18, lerp);
    } else if (this.mode === 'wave' || this.mode === 'excited') {
      const waveRate = youth ? 8.6 : 6.4;
      const bounce = this.mode === 'excited' ? Math.abs(Math.sin(t * 7.5)) * 0.022 : 0;
      this.setBonePosOffset('Hips', 0, breath * 0.004 + bounce, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.04, -0.015, lerp);
      this.setBoneOffset('Spine', breath * 0.014, -0.03, 0.015, lerp);
      this.setBoneOffset('Chest', breath * 0.018, -0.04, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.02 + lookPitch * 0.65, lookYaw * 0.65, youth ? Math.sin(t * 3.8) * 0.06 : 0.04, lerp);

      this.setBoneOffset('UpperArm_R', -0.26, 0, youth ? 2.20 : 1.95, lerp);
      this.setBoneOffset('Forearm_R', -0.50, 0, Math.sin(t * waveRate) * 0.42, lerp);
      this.setBoneOffset('Hand_R', 0, 0, Math.sin(t * waveRate) * 0.22, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.05, lerp);

      this.setBoneOffset('UpperArm_L', 0.03, 0, this.mode === 'excited' ? -0.32 : -0.08, lerp);
      this.setBoneOffset('Forearm_L', this.mode === 'excited' ? -0.45 : -0.16, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
    } else if (this.mode === 'blessing') {
      // Warm traditional Kerala parent welcoming / blessing gesture
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.02, 0, lerp);
      this.setBoneOffset('Spine', 0.03 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.04 + breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Neck', 0.03 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', 0.04 + lookPitch * 0.6, lookYaw * 0.65, 0.03, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.78, 0, 0.24, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.52 + Math.sin(t * 2.2) * 0.06, 0, -0.10, lerp);
      this.setBoneQuatOffset('Hand_R', -0.14, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.04, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.26, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.68, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.14, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'talk' || this.mode === 'laugh') {
      const g1 = Math.sin(t * (youth ? 3.8 : 2.9));
      const g2 = Math.cos(t * (youth ? 2.9 : 2.2));
      const laughBounce = this.mode === 'laugh' ? Math.sin(t * 10.0) * (youth ? 0.036 : 0.024) : 0;

      this.setBonePosOffset('Hips', g2 * 0.006, breath * 0.004 + Math.abs(laughBounce) * 0.35, 0, lerp);
      this.setBoneOffset('Hips', 0, g2 * 0.03, 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.015 + laughBounce, -g2 * 0.02, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.020 + laughBounce, g1 * 0.035, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3 + Math.sin(t * 2.6) * 0.03, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.65 + Math.sin(t * 3.4) * 0.045, lookYaw * 0.65 + g2 * 0.05, g1 * 0.03, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.34 + g1 * 0.15, 0, 0.14 + Math.max(0, g1) * 0.08, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.82 + g2 * 0.22, 0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06 + g1 * 0.12, 0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.10, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.24 - g2 * 0.12, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.64 - g1 * 0.16, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.12, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'look_around') {
      const scan = Math.sin(t * 1.15);
      this.setBonePosOffset('Hips', scan * 0.008, breath * 0.005, 0, lerp);
      this.setBoneOffset('Hips', 0, scan * 0.05, 0, lerp);
      this.setBoneOffset('Spine', breath * 0.015, scan * 0.06, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.02, scan * 0.08, 0, lerp);
      this.setBoneOffset('Neck', Math.sin(t * 1.6) * 0.04, scan * 0.18, 0, lerp);
      this.setBoneOffset('Head', Math.sin(t * 1.6) * 0.06, scan * 0.34, Math.cos(t * 1.1) * 0.05, lerp);
      this.setBoneOffset('UpperArm_L', 0.04, 0, -0.10, lerp);
      this.setBoneOffset('Forearm_L', -0.24, 0, 0, lerp);
      this.setBoneOffset('UpperArm_R', 0.04, 0, 0.10, lerp);
      this.setBoneOffset('Forearm_R', -0.24, 0, 0, lerp);
      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'nod') {
      const nodWave = Math.sin(t * 7.2) * 0.14;
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Spine', breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.018, 0, 0, lerp);
      this.setBoneOffset('Neck', nodWave * 0.35 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', nodWave + lookPitch * 0.6, lookYaw * 0.65, 0, lerp);
      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.07, lerp);
      this.setBoneOffset('Forearm_L', -0.14, 0, 0, lerp);
      this.setBoneOffset('UpperArm_R', 0.02, 0, 0.07, lerp);
      this.setBoneOffset('Forearm_R', -0.14, 0, 0, lerp);
    } else {
      // Natural character-appropriate Idle
      const sway = Math.sin(t * (youth ? 1.25 : 0.80));
      this.setBonePosOffset('Hips', sway * (youth ? 0.010 : 0.005), breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.02 + sway * (youth ? 0.03 : 0.015), 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.014, 0.02, -0.01, lerp);
      this.setBoneOffset('Chest', breath * 0.018, 0.02, -0.006, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35 + Math.sin(t * 0.5) * 0.025, 0, lerp);
      this.setBoneOffset(
        'Head',
        lookPitch * 0.65 + Math.sin(t * 0.8) * 0.02,
        lookYaw * 0.65 + Math.sin(t * (youth ? 0.72 : 0.42)) * (youth ? 0.09 : 0.05),
        Math.cos(t * 0.55) * (youth ? 0.035 : 0.015),
        lerp
      );

      if (this.config.id === 'swapna') {
        // Gentle folded-hands-in-front graceful motherly stance matching Swapna's reference sheet!
        this.setBoneQuatOffset('UpperArm_L', -0.24, 0, -0.10, lerp);
        this.setBoneQuatOffset('Forearm_L', -0.62, 0, 0.24, lerp);
        this.setBoneQuatOffset('Hand_L', 0.06, 0, 0.06, lerp);
        this.setBoneOffset('Fingers_L', 0, 0, 0.14, lerp);

        this.setBoneQuatOffset('UpperArm_R', -0.24, 0, 0.10, lerp);
        this.setBoneQuatOffset('Forearm_R', -0.62, 0, -0.24, lerp);
        this.setBoneQuatOffset('Hand_R', 0.06, 0, -0.06, lerp);
        this.setBoneOffset('Fingers_R', 0, 0, -0.14, lerp);
      } else {
        this.setBoneOffset('UpperArm_L', 0.02, 0, youth ? -0.085 : -0.065, lerp);
        this.setBoneOffset('Forearm_L', youth ? -0.18 : -0.12, 0, 0, lerp);
        this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
        this.setBoneOffset('Fingers_L', 0, 0, 0.16 + breath * 0.02, lerp);

        this.setBoneOffset('UpperArm_R', 0.02, 0, youth ? 0.085 : 0.065, lerp);
        this.setBoneOffset('Forearm_R', youth ? -0.18 : -0.12, 0, 0, lerp);
        this.setBoneOffset('Hand_R', 0, 0, -0.04, lerp);
        this.setBoneOffset('Fingers_R', 0, 0, -0.16 - breath * 0.02, lerp);
      }

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.02, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.02, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
    }

    // 3. Secondary cloth & hair spring motion
    const hairTarget =
      this.mode === 'walk' || this.mode === 'run'
        ? Math.cos(this.walkPhase * 2) * 0.04 + this.moveSpeed * 0.012
        : Math.sin(t * 1.8) * 0.012;
    const hb = stepSpring(this.hairSpring, hairTarget, 52, 9.5, clampedDt, -0.12, 0.16);
    this.setBoneOffset('HairTop', hb * 0.45, 0, Math.sin(t * 1.4) * 0.008, 0.85);

    if (this.config.hasPonytails) {
      // Lively twin-ponytail bounce for 15yo Sahishna!
      const sideSway = Math.sin(t * (this.mode === 'walk' || this.mode === 'run' ? 6.8 : 2.1)) * (this.mode === 'run' ? 0.16 : 0.06);
      this.setBoneOffset('Pony_L', hb * 1.35 + (this.mode === 'run' ? 0.18 : 0.02), 0, -Math.abs(hb) * 0.65 - sideSway, 0.80);
      this.setBoneOffset('Pony_R', hb * 1.35 + (this.mode === 'run' ? 0.18 : 0.02), 0, Math.abs(hb) * 0.65 - sideSway, 0.80);
    }

    if (this.config.hasPallu) {
      // Gentle natural saree pallu sway for Swapna
      const palluTarget =
        this.mode === 'walk'
          ? Math.sin(this.walkPhase) * 0.06 + 0.05
          : Math.sin(t * 1.2) * 0.018;
      const pb = stepSpring(this.clothSpring, palluTarget, 28, 7.5, clampedDt, -0.10, 0.14);
      this.setBoneOffset('Pallu', pb, 0, Math.sin(t * 1.0) * 0.025, 0.75);
    }
    // 4. Synchronized hand-holding arm override for Walk Together mode
    if (this.handHoldPose !== 'none') {
      const holdLerp = Math.min(1, clampedDt * 12);
      const gentleSwing = this.mode === 'walk' || this.mode === 'run' ? Math.sin(this.walkPhase) * 0.08 : Math.sin(t * 1.4) * 0.02;
      if (this.handHoldPose === 'left') {
        this.setBoneOffset('UpperArm_L', -0.26 + gentleSwing, 0.08, -0.40, holdLerp);
        this.setBoneOffset('Forearm_L', -0.32, 0, 0.08, holdLerp);
        this.setBoneOffset('Hand_L', 0.06, 0, 0.08, holdLerp);
      } else if (this.handHoldPose === 'right') {
        this.setBoneOffset('UpperArm_R', -0.26 - gentleSwing, -0.08, 0.40, holdLerp);
        this.setBoneOffset('Forearm_R', -0.32, 0, -0.08, holdLerp);
        this.setBoneOffset('Hand_R', 0.06, 0, -0.08, holdLerp);
      }
    }
  }
}

export function createSwapnaAvatar(): FamilyHumanAvatar {
  return new FamilyHumanAvatar({
    id: 'swapna',
    modelPath: 'assets/models/swapna.glb',
    rootName: 'SwapnaAvatarRoot',
    faceMatName: 'Mat_SwapnaFace',
    skinMatName: 'Mat_SwapnaSkin',
    hairMatName: 'Mat_SwapnaHair',
    legLen: 0.82,
    seatHipOffset: -0.365,
    eyeHeight: 1.50,
    youthfulEnergy: false,
    hasPallu: true,
  });
}

export function createMohananAvatar(): FamilyHumanAvatar {
  return new FamilyHumanAvatar({
    id: 'mohanan',
    modelPath: 'assets/models/mohanan.glb',
    rootName: 'MohananAvatarRoot',
    faceMatName: 'Mat_MohananFace',
    skinMatName: 'Mat_MohananSkin',
    hairMatName: 'Mat_MohananHair',
    legLen: 0.88,
    seatHipOffset: -0.395,
    eyeHeight: 1.60,
    youthfulEnergy: false,
  });
}

export function createSahishnaAvatar(): FamilyHumanAvatar {
  return new FamilyHumanAvatar({
    id: 'sahishna',
    modelPath: 'assets/models/sahishna.glb',
    rootName: 'SahishnaAvatarRoot',
    faceMatName: 'Mat_SahishnaFace',
    skinMatName: 'Mat_SahishnaSkin',
    hairMatName: 'Mat_SahishnaHair',
    legLen: 0.78,
    seatHipOffset: -0.345,
    eyeHeight: 1.42,
    youthfulEnergy: true,
    hasPonytails: true,
  });
}

// ============================================================
// SHARED PERSISTENT SINGLETON FOR SAHISHNA (NEVER DUPLICATES!)
// Swapna & Mohanan are Mansion-only and have NO global singleton.
// ============================================================
let sharedSahishnaInstance: FamilyHumanAvatar | null = null;

export function getSharedSahishnaAvatar(): FamilyHumanAvatar {
  if (!sharedSahishnaInstance) {
    sharedSahishnaInstance = createSahishnaAvatar();
  }
  return sharedSahishnaInstance;
}

export function preloadSahishnaAvatar(): Promise<void> {
  return getSharedSahishnaAvatar().load();
}
