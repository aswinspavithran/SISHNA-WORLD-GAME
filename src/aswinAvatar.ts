import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  ASWIN_ACCESSORIES,
  ASWIN_OUTFITS,
  DEFAULT_ASWIN_WARDROBE,
  getOrCreateFabricTexture,
  type AswinWardrobeState,
} from './companionWardrobeCatalog';

export type AswinAnimationMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'sit_chair'
  | 'wave'
  | 'nod'
  | 'talk'
  | 'laugh'
  | 'examine';

export type AswinExpression = 'neutral' | 'smile' | 'happy' | 'talking' | 'surprised';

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

function createAswinContactShadow(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.92, 0.92);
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
  mesh.name = 'AswinContactShadow';
  mesh.position.y = 0.02;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Persistent, production-quality 3D Aswin character controller.
 * Loads assets/models/aswin.glb once and shares the same consistent 3D character
 * across all SISHNA-WORLD destinations (Jyothi Engineering College, GEC Thrissur,
 * Rapid Tech, Huggamug Cafe, and Final Realms).
 */
export class AswinAvatar {
  readonly root = new THREE.Group();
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

  private mode: AswinAnimationMode = 'idle';
  private expression: AswinExpression = 'neutral';
  private moveSpeed = 0;
  private time = 0;
  private walkPhase = 0;
  private blinkTimer = 2.8;
  private blinkProgress = 0;
  private lookTarget: THREE.Vector3 | null = null;

  // Smooth morph target weights
  private exprWeights: Record<string, number> = {
    expr_blink: 0,
    expr_smile: 0,
    expr_happy: 0,
    expr_surprised: 0,
    expr_talk_a: 0,
    expr_talk_o: 0,
  };

  // Subtle hair secondary-motion spring
  private hairBounce: Spring1D = { pos: 0, vel: 0 };

  // Dedicated Male Wardrobe state & bone-attached 3D garments/accessories
  private currentWardrobe: AswinWardrobeState = { ...DEFAULT_ASWIN_WARDROBE, accessories: [] };
  private wardrobeMats = new Map<string, THREE.MeshStandardMaterial>();
  private origMatBackups = new Map<string, { color: THREE.Color; map: THREE.Texture | null; roughness: number; metalness: number; emissive: THREE.Color; emissiveIntensity: number }>();
  private overlayNodes: THREE.Object3D[] = [];
  private handHoldPose: 'left' | 'right' | 'none' = 'none';

  constructor() {
    this.root.name = 'AswinAvatarRoot';
    this.contactShadow = createAswinContactShadow();
    this.root.add(this.contactShadow);
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  async load(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = this.gltfLoader.loadAsync('assets/models/aswin.glb').then((gltf) => {
      this.model = gltf.scene;
      this.model.name = 'AswinModel';

      // Normalize soles cleanly to y = 0
      const box = new THREE.Box3().setFromObject(this.model);
      if (Number.isFinite(box.min.y)) {
        this.model.position.y -= box.min.y;
      }

      this.morphMeshes = [];
      this.model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const isEyeDetail = obj.name === 'aswin_eyelashes' || obj.name.startsWith('aswin_lash');
          obj.castShadow = !isEyeDetail;
          obj.receiveShadow = !isEyeDetail;
          obj.frustumCulled = false;

          if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
            this.morphMeshes.push(obj);
          }

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              if (
                m.name === 'Mat_AswinShirt' ||
                m.name === 'Mat_AswinJeans' ||
                m.name === 'Mat_AswinShoeBlack' ||
                m.name === 'Mat_AswinShoeSole' ||
                m.name === 'Mat_AswinButton'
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
              if (m.name === 'Mat_AswinFace' || m.name === 'Mat_AswinSkin') {
                // Match Sishna's realistic warm subsurface skin shading
                m.envMapIntensity = 0.50;
                m.emissive = new THREE.Color(0x3a1e15);
                m.emissiveIntensity = 0.11;
                if (m instanceof THREE.MeshPhysicalMaterial) {
                  m.sheen = 0.24;
                  m.sheenRoughness = 0.74;
                  m.sheenColor = new THREE.Color(0xe6b898);
                  m.clearcoat = 0.02;
                  m.clearcoatRoughness = 0.64;
                }
              } else if (m.name === 'Mat_AswinHair') {
                m.envMapIntensity = 0.26;
                if (m instanceof THREE.MeshPhysicalMaterial) {
                  m.sheen = 0.14;
                  m.sheenRoughness = 0.62;
                  m.sheenColor = new THREE.Color(0x221b18);
                  m.clearcoat = 0.06;
                  m.clearcoatRoughness = 0.52;
                }
              } else if (m.name === 'Mat_AswinShirt' || m.name === 'Mat_AswinJeans') {
                m.envMapIntensity = 0.44;
              } else if (m.name === 'Mat_AswinShoeBlack' || m.name === 'Mat_AswinShoeSole') {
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

      this.root.add(this.model);
      this.root.updateMatrixWorld(true);
      this.loaded = true;
      this.applyWardrobe(this.currentWardrobe);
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

  applyWardrobe(state: AswinWardrobeState): void {
    this.currentWardrobe = { outfitId: state.outfitId, accessories: [...state.accessories] };
    if (!this.loaded) return;

    const outfit = ASWIN_OUTFITS.find((o) => o.id === state.outfitId) ?? ASWIN_OUTFITS[0];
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
      restoreMat('Mat_AswinShirt');
      restoreMat('Mat_AswinJeans');
      restoreMat('Mat_AswinShoeBlack');
      restoreMat('Mat_AswinShoeSole');
      restoreMat('Mat_AswinButton');
    } else {
      const shirtMat = this.wardrobeMats.get('Mat_AswinShirt');
      if (shirtMat) {
        shirtMat.color.set('#ffffff');
        shirtMat.map = getOrCreateFabricTexture(`aswin_top_${outfit.id}`, outfit.topColor, outfit.topAccent, outfit.pattern);
        shirtMat.roughness = outfit.roughness ?? 0.72;
        shirtMat.metalness = outfit.metalness ?? 0.04;
        shirtMat.emissive.set(outfit.emissive ?? '#000000');
        shirtMat.emissiveIntensity = outfit.emissiveIntensity ?? 0;
        shirtMat.needsUpdate = true;
      }

      const jeansMat = this.wardrobeMats.get('Mat_AswinJeans');
      if (jeansMat) {
        jeansMat.color.set('#ffffff');
        const bottomPat =
          outfit.pattern === 'kasavu_gold' || outfit.overlay === 'mundu_wrap'
            ? 'kasavu_gold'
            : outfit.pattern === 'sport_stripe' || outfit.pattern === 'cyber_neon' || outfit.pattern === 'space_suit' || outfit.pattern === 'dive_suit'
              ? outfit.pattern
              : 'solid';
        jeansMat.map = getOrCreateFabricTexture(`aswin_bot_${outfit.id}`, outfit.bottomColor, outfit.bottomAccent, bottomPat);
        jeansMat.roughness = outfit.roughness ?? 0.76;
        jeansMat.metalness = outfit.metalness ?? 0.03;
        jeansMat.emissive.set(outfit.emissive ?? '#000000');
        jeansMat.emissiveIntensity = (outfit.emissiveIntensity ?? 0) * 0.6;
        jeansMat.needsUpdate = true;
      }

      const shoeMat = this.wardrobeMats.get('Mat_AswinShoeBlack');
      if (shoeMat) {
        shoeMat.color.set(outfit.shoeColor);
        shoeMat.needsUpdate = true;
      }
      const soleMat = this.wardrobeMats.get('Mat_AswinShoeSole');
      if (soleMat) {
        soleMat.color.set(outfit.soleColor);
        soleMat.needsUpdate = true;
      }
    }

    // Tailored 3D garment overlays fitted to Aswin's male skeleton
    if (outfit.overlay === 'mundu_wrap') {
      const munduMat = new THREE.MeshStandardMaterial({
        map: getOrCreateFabricTexture(`aswin_mundu_${outfit.id}`, outfit.bottomColor, outfit.bottomAccent, 'kasavu_gold'),
        roughness: 0.74,
        side: THREE.DoubleSide,
      });
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.215, 0.82, 20, 1, true), munduMat);
      wrap.position.set(0, -0.44, 0.0);
      wrap.castShadow = true;
      this.attachOverlay('Hips', wrap);
    } else if (outfit.overlay === 'kurta_hem') {
      const kurtaMat = new THREE.MeshStandardMaterial({
        map: getOrCreateFabricTexture(`aswin_kurta_${outfit.id}`, outfit.topColor, outfit.topAccent, 'kurta_embroidered'),
        roughness: 0.68,
        side: THREE.DoubleSide,
      });
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.21, 0.34, 18, 1, true), kurtaMat);
      skirt.position.set(0, -0.14, 0);
      this.attachOverlay('Hips', skirt);
    } else if (outfit.overlay === 'blazer_tie' || outfit.overlay === 'blazer_bowtie') {
      const tieMat = new THREE.MeshStandardMaterial({ color: outfit.topAccent, roughness: 0.38, metalness: 0.1 });
      if (outfit.overlay === 'blazer_tie') {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.26, 0.018), tieMat);
        tie.position.set(0, 0.04, 0.132);
        this.attachOverlay('Chest', tie);
      } else {
        const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.055, 6), tieMat);
        bowL.rotation.z = -Math.PI / 2;
        bowL.position.set(-0.025, 0.175, 0.128);
        const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.055, 6), tieMat);
        bowR.rotation.z = Math.PI / 2;
        bowR.position.set(0.025, 0.175, 0.128);
        this.attachOverlay('Chest', bowL);
        this.attachOverlay('Chest', bowR);
      }
      const lapelMat = new THREE.MeshStandardMaterial({ color: outfit.topColor, roughness: 0.45 });
      for (const s of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.22, 0.024), lapelMat);
        lapel.position.set(s * 0.068, 0.08, 0.124);
        lapel.rotation.z = s * 0.22;
        this.attachOverlay('Chest', lapel);
      }
    } else if (outfit.overlay === 'hoodie_hood') {
      const hoodMat = new THREE.MeshStandardMaterial({ color: outfit.topColor, roughness: 0.84 });
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.042, 10, 18), hoodMat);
      hood.rotation.x = Math.PI / 2 + 0.25;
      hood.position.set(0, 0.21, -0.02);
      this.attachOverlay('Chest', hood);
    } else if (outfit.overlay === 'winter_scarf') {
      const scarfMat = new THREE.MeshStandardMaterial({ color: outfit.topAccent, roughness: 0.88 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.04, 10, 18), scarfMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.21, 0.01);
      this.attachOverlay('Chest', ring);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.032), scarfMat);
      tail.position.set(0.065, 0.08, 0.13);
      this.attachOverlay('Chest', tail);
    } else if (outfit.overlay === 'neon_collar') {
      const glowMat = new THREE.MeshStandardMaterial({
        color: outfit.topAccent,
        emissive: outfit.topAccent,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 8, 18), glowMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.21, 0);
      this.attachOverlay('Chest', collar);
    } else if (outfit.overlay === 'space_gear' || outfit.overlay === 'dive_gear') {
      const packMat = new THREE.MeshStandardMaterial({
        color: outfit.overlay === 'space_gear' ? 0xdbe4f4 : 0xf2c238,
        metalness: 0.5,
        roughness: 0.3,
      });
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.11), packMat);
      pack.position.set(0, 0.05, -0.16);
      this.attachOverlay('Chest', pack);
    }

    // Accessories fitted to Aswin's male proportions
    for (const accId of state.accessories) {
      const acc = ASWIN_ACCESSORIES.find((a) => a.id === accId);
      if (!acc) continue;

      if (acc.shoeOverride) {
        const shoeMat = this.wardrobeMats.get('Mat_AswinShoeBlack');
        const soleMat = this.wardrobeMats.get('Mat_AswinShoeSole');
        if (shoeMat) {
          shoeMat.color.set(acc.shoeOverride.body);
          shoeMat.needsUpdate = true;
        }
        if (soleMat) {
          soleMat.color.set(acc.shoeOverride.sole);
          soleMat.needsUpdate = true;
        }
      } else if (acc.slot === 'watch') {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.038, 0.024, 14),
          new THREE.MeshStandardMaterial({ color: acc.color, metalness: 0.78, roughness: 0.24 })
        );
        band.position.set(0, -0.21, 0);
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12),
          new THREE.MeshStandardMaterial({ color: acc.accent, metalness: 0.5, roughness: 0.2 })
        );
        dial.rotation.z = Math.PI / 2;
        dial.position.set(0.036, -0.21, 0.01);
        this.attachOverlay('Forearm_L', band);
        this.attachOverlay('Forearm_L', dial);
      } else if (acc.slot === 'glasses') {
        const lensMat = new THREE.MeshStandardMaterial({
          color: acc.color,
          emissive: acc.id === 'aswin_acc_glasses_cyber' ? acc.color : '#000000',
          emissiveIntensity: acc.id === 'aswin_acc_glasses_cyber' ? 0.9 : 0,
          transparent: true,
          opacity: acc.id === 'aswin_acc_glasses_smart' ? 0.35 : 0.78,
          roughness: 0.15,
          metalness: 0.4,
        });
        const frameMat = new THREE.MeshStandardMaterial({ color: acc.accent, metalness: 0.65, roughness: 0.25 });
        const grp = new THREE.Group();
        grp.position.set(0, 0.105, 0.105);
        for (const sx of [-0.034, 0.034]) {
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.012), lensMat);
          lens.position.set(sx, 0, 0);
          grp.add(lens);
        }
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.01), frameMat);
        grp.add(bridge);
        this.attachOverlay('Head', grp);
      } else if (acc.slot === 'belt') {
        const belt = new THREE.Mesh(
          new THREE.TorusGeometry(0.165, 0.018, 8, 22),
          new THREE.MeshStandardMaterial({ color: acc.color, roughness: 0.55 })
        );
        belt.rotation.x = Math.PI / 2;
        belt.position.set(0, 0.02, 0);
        const buckle = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.034, 0.02),
          new THREE.MeshStandardMaterial({ color: acc.accent, metalness: 0.82, roughness: 0.2 })
        );
        buckle.position.set(0, 0.02, 0.165);
        this.attachOverlay('Hips', belt);
        this.attachOverlay('Hips', buckle);
      } else if (acc.slot === 'bag') {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.32, 0.12),
          new THREE.MeshStandardMaterial({ color: acc.color, roughness: 0.72 })
        );
        bag.position.set(0, 0.04, -0.16);
        this.attachOverlay('Chest', bag);
      }
    }
  }

  setMode(mode: AswinAnimationMode): void {
    this.mode = mode;
  }

  getMode(): AswinAnimationMode {
    return this.mode;
  }

  setExpression(expr: AswinExpression): void {
    this.expression = expr;
  }

  getExpression(): AswinExpression {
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
      targets.expr_happy = 0.82;
    } else if (this.expression === 'surprised') {
      targets.expr_surprised = 0.78;
    } else if (this.expression === 'talking') {
      const syll = Math.sin(t * 9.2) * 0.5 + 0.5;
      const syll2 = Math.sin(t * 5.7 + 1.3) * 0.5 + 0.5;
      targets.expr_smile = 0.32;
      targets.expr_talk_a = syll * 0.65;
      targets.expr_talk_o = syll2 * 0.42 * (1 - syll * 0.5);
    } else {
      // Gentle relaxed natural warmth even in neutral
      targets.expr_smile = 0.14 + Math.sin(t * 0.5) * 0.04;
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
    const breath = Math.sin(t * 2.0);

    // 1. Natural periodic blinking
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += clampedDt * 7.8;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.5 + Math.abs(Math.sin(t * 3.1)) * 1.8;
      }
    }
    const blinkAmt = Math.sin(this.blinkProgress);
    const lidL = this.bones.get('Eyelid_L');
    const lidR = this.bones.get('Eyelid_R');
    if (lidL && lidR) {
      const restL = this.restPos.get('Eyelid_L')!;
      const restR = this.restPos.get('Eyelid_R')!;
      lidL.position.y = restL.y - blinkAmt * 0.0048;
      lidR.position.y = restR.y - blinkAmt * 0.0048;
    }
    this.updateFacialExpressions(clampedDt, t, blinkAmt);

    // Compute subtle head look-at yaw/pitch toward Sishna if set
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
      const dy = (this.lookTarget.y + 1.52) - (this.tmpWorldPos.y + 1.60);
      lookPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.22, 0.22);
    }

    // Contact shadow follows seated/standing cleanly
    this.contactShadow.visible = this.mode !== 'sit_chair';

    // 2. Body Animation State Machine
    if (this.mode === 'walk' || this.mode === 'run') {
      const isRun = this.mode === 'run' || this.moveSpeed > 3.8;
      const effectiveSpeed = this.moveSpeed > 0.05 ? this.moveSpeed : isRun ? 4.8 : 2.0;
      const strideAmp = THREE.MathUtils.clamp(0.24 + effectiveSpeed * 0.095, 0.24, 0.62);
      const legLen = 0.89;
      const fullStrideDist = 4 * legLen * Math.sin(strideAmp);
      const walkOmega = (effectiveSpeed / Math.max(0.5, fullStrideDist)) * Math.PI * 2;
      this.walkPhase += walkOmega * clampedDt;

      const w = this.walkPhase;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const walkLerp = Math.min(1, clampedDt * 15.0);
      const runRatio = THREE.MathUtils.clamp((effectiveSpeed - 2.6) / 2.0, 0, 1);
      const bob = Math.abs(c) * (0.014 + strideAmp * 0.032);
      const kneeLift = strideAmp * (1.38 + runRatio * 0.30);
      const armAmp = strideAmp * (0.86 + runRatio * 0.28);
      const torsoLean = 0.025 + runRatio * 0.095;

      this.setBonePosOffset('Hips', s * (0.010 + strideAmp * 0.010), bob - 0.010 - runRatio * 0.014, 0, walkLerp);
      this.setBoneOffset('Hips', torsoLean * 0.5, -s * (0.04 + strideAmp * 0.05), s * 0.02, walkLerp);
      this.setBoneOffset('Spine', torsoLean, s * (0.035 + strideAmp * 0.04), -s * 0.018, walkLerp);
      this.setBoneOffset('Chest', torsoLean * 0.6 + breath * 0.014, s * (0.045 + strideAmp * 0.05), -s * 0.012, walkLerp);
      this.setBoneOffset('Neck', -torsoLean * 0.45, -s * 0.02, 0, walkLerp);
      this.setBoneOffset('Head', Math.sin(t * 1.0) * 0.012, -s * 0.025 + Math.sin(t * 0.5) * 0.025, 0, walkLerp);

      this.setBoneOffset('Thigh_L', -s * strideAmp, 0, -0.02, walkLerp);
      this.setBoneOffset('Shin_L', Math.max(0, c) * kneeLift + 0.04 + runRatio * 0.09, 0, 0, walkLerp);
      this.setBoneOffset('Foot_L', -Math.max(0, c) * (0.12 + strideAmp * 0.14) + Math.max(0, -s) * 0.08, 0, 0, walkLerp);

      this.setBoneOffset('Thigh_R', s * strideAmp, 0, 0.02, walkLerp);
      this.setBoneOffset('Shin_R', Math.max(0, -c) * kneeLift + 0.04 + runRatio * 0.09, 0, 0, walkLerp);
      this.setBoneOffset('Foot_R', -Math.max(0, -c) * (0.12 + strideAmp * 0.14) + Math.max(0, s) * 0.08, 0, 0, walkLerp);

      const elbowBase = -0.18 - runRatio * 0.52;
      this.setBoneOffset('UpperArm_L', s * armAmp, 0, -0.08, walkLerp);
      this.setBoneOffset('Forearm_L', elbowBase - Math.max(0, -s) * (0.16 + runRatio * 0.25), 0, 0, walkLerp);
      this.setBoneOffset('Hand_L', -s * 0.05, 0, 0.04, walkLerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16 + Math.max(0, -s) * 0.08, walkLerp);

      this.setBoneOffset('UpperArm_R', -s * armAmp, 0, 0.08, walkLerp);
      this.setBoneOffset('Forearm_R', elbowBase - Math.max(0, s) * (0.16 + runRatio * 0.25), 0, 0, walkLerp);
      this.setBoneOffset('Hand_R', s * 0.05, 0, -0.04, walkLerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.16 - Math.max(0, s) * 0.08, walkLerp);
    } else if (this.mode === 'sit_chair') {
      // Relaxed seated posture matching Sishna's bench/chair height
      this.setBonePosOffset('Hips', 0, -0.395, 0.02, lerp);
      this.setBoneOffset('Hips', 0.02, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.05 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.03 + breath * 0.014, Math.sin(t * 0.42) * 0.02, 0, lerp);
      this.setBoneOffset('Neck', 0.01 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.01 + lookPitch * 0.65, lookYaw * 0.65 + Math.sin(t * 0.4) * 0.04, 0, lerp);

      // Knees comfortably spaced, soles flat
      this.setBoneOffset('Thigh_L', -1.50, -0.08, -0.06, lerp);
      this.setBoneOffset('Shin_L', 1.46, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.04, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.50, 0.08, 0.06, lerp);
      this.setBoneOffset('Shin_R', 1.46, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.04, 0, 0, lerp);

      // Hands resting naturally on thighs
      this.setBoneQuatOffset('UpperArm_L', -0.44, 0, -0.14, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.74, 0, 0.20, lerp);
      this.setBoneQuatOffset('Hand_L', 0.10, 0, 0.05, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.20, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.44, 0, 0.14, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.74, 0, -0.20, lerp);
      this.setBoneQuatOffset('Hand_R', 0.10, 0, -0.05, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.20, lerp);
    } else if (this.mode === 'wave') {
      // Warm friendly greeting wave with right hand
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.04, -0.015, lerp);
      this.setBoneOffset('Spine', breath * 0.014, -0.03, 0.015, lerp);
      this.setBoneOffset('Chest', breath * 0.018, -0.04, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', -0.02 + lookPitch * 0.65, lookYaw * 0.65, 0.04, lerp);

      this.setBoneOffset('UpperArm_R', -0.26, 0, 2.05, lerp);
      this.setBoneOffset('Forearm_R', -0.52, 0, Math.sin(t * 7.2) * 0.38, lerp);
      this.setBoneOffset('Hand_R', 0, 0, Math.sin(t * 7.2) * 0.20, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.06, lerp);

      this.setBoneOffset('UpperArm_L', 0.03, 0, -0.08, lerp);
      this.setBoneOffset('Forearm_L', -0.16, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.18, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
    } else if (this.mode === 'talk' || this.mode === 'laugh') {
      // Friendly conversational gestures + natural head engagement
      const g1 = Math.sin(t * 3.1);
      const g2 = Math.cos(t * 2.4);
      const laughBounce = this.mode === 'laugh' ? Math.sin(t * 9.5) * 0.028 : 0;

      this.setBonePosOffset('Hips', g2 * 0.006, breath * 0.004 + Math.abs(laughBounce) * 0.3, 0, lerp);
      this.setBoneOffset('Hips', 0, g2 * 0.03, 0.01, lerp);
      this.setBoneOffset('Spine', breath * 0.015 + laughBounce, -g2 * 0.02, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.020 + laughBounce, g1 * 0.035, 0, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3 + Math.sin(t * 2.6) * 0.03, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', lookPitch * 0.65 + Math.sin(t * 3.4) * 0.045, lookYaw * 0.65 + g2 * 0.04, g1 * 0.025, lerp);

      // Expressive open-palm conversational hand gestures
      this.setBoneQuatOffset('UpperArm_R', -0.34 + g1 * 0.14, 0, 0.14 + Math.max(0, g1) * 0.08, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.82 + g2 * 0.22, 0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', -0.06 + g1 * 0.12, 0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.10, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.22 - g2 * 0.10, 0, -0.12, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.62 - g1 * 0.16, 0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.04, 0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.12, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.05, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.05, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
    } else if (this.mode === 'nod') {
      // Friendly affirmative nod
      const nodWave = Math.sin(t * 7.2) * 0.14;
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, 0, 0, lerp);
      this.setBoneOffset('Spine', breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.018, 0, 0, lerp);
      this.setBoneOffset('Neck', nodWave * 0.35 + lookPitch * 0.3, lookYaw * 0.35, 0, lerp);
      this.setBoneOffset('Head', nodWave + lookPitch * 0.6, lookYaw * 0.65, 0, lerp);
      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.07, lerp);
      this.setBoneOffset('Forearm_L', -0.14, 0, 0, lerp);
      this.setBoneOffset('UpperArm_R', 0.02, 0, 0.07, lerp);
      this.setBoneOffset('Forearm_R', -0.14, 0, 0, lerp);
      this.setBoneOffset('Thigh_L', -0.02, -0.04, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
    } else if (this.mode === 'examine') {
      // Leaning slightly to examine lab equipment, computer monitor, or project display
      this.setBonePosOffset('Hips', 0, -0.01 + breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0.04, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.08 + breath * 0.012, 0.04, 0, lerp);
      this.setBoneOffset('Chest', 0.06 + breath * 0.014, 0.04, 0, lerp);
      this.setBoneOffset('Neck', -0.04, Math.sin(t * 0.8) * 0.06, 0, lerp);
      this.setBoneOffset('Head', -0.06 + Math.sin(t * 1.1) * 0.02, Math.sin(t * 0.8) * 0.10, 0, lerp);
      this.setBoneQuatOffset('UpperArm_R', -0.45, 0, 0.14, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.95 + Math.sin(t * 1.6) * 0.06, 0, -0.16, lerp);
      this.setBoneQuatOffset('UpperArm_L', -0.18, 0, -0.10, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.36, 0, 0.08, lerp);
      this.setBoneOffset('Thigh_L', -0.03, -0.04, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.04, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.02, 0.04, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.03, 0, 0, lerp);
    } else {
      // Calm, natural, confident male Idle stance (matches approved reference sheet!)
      const sway = Math.sin(t * 0.85);
      this.setBonePosOffset('Hips', sway * 0.006, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.03 + sway * 0.015, 0.012, lerp);
      this.setBoneOffset('Spine', breath * 0.014, 0.02, -0.01, lerp);
      this.setBoneOffset('Chest', breath * 0.020, 0.02, -0.006, lerp);
      this.setBoneOffset('Neck', lookPitch * 0.3, lookYaw * 0.35 + Math.sin(t * 0.42) * 0.025, 0, lerp);
      this.setBoneOffset(
        'Head',
        lookPitch * 0.65 + Math.sin(t * 0.72) * 0.018,
        lookYaw * 0.65 + Math.sin(t * 0.42) * 0.055,
        Math.cos(t * 0.48) * 0.018,
        lerp
      );

      // Natural relaxed arms at sides with gentle elbow bend
      this.setBoneOffset('UpperArm_L', 0.02, 0, -0.065, lerp);
      this.setBoneOffset('Forearm_L', -0.13, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.04, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.18 + breath * 0.02, lerp);

      this.setBoneOffset('UpperArm_R', 0.02, 0, 0.065, lerp);
      this.setBoneOffset('Forearm_R', -0.13, 0, 0, lerp);
      this.setBoneOffset('Hand_R', 0, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.18 - breath * 0.02, lerp);

      this.setBoneOffset('Thigh_L', -0.02, -0.05, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.03, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', 0.02, 0.05, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0, 0, 0, lerp);
    }

    // 3. Subtle spring-damped wavy hair top micro-physics
    const hairTarget =
      this.mode === 'walk' || this.mode === 'run'
        ? Math.cos(this.walkPhase * 2) * 0.025 + this.moveSpeed * 0.008
        : Math.sin(t * 1.6) * 0.006;
    const hb = stepSpring(this.hairBounce, hairTarget, 55, 10.5, clampedDt, -0.06, 0.08);
    this.setBoneOffset('HairTop', hb, 0, Math.sin(t * 1.4) * 0.008, 0.85);
    // 4. Synchronized hand-holding arm override for Walk Together mode
    if (this.handHoldPose !== 'none') {
      const holdLerp = Math.min(1, clampedDt * 12);
      const gentleSwing = this.mode === 'walk' || this.mode === 'run' ? Math.sin(this.walkPhase) * 0.08 : Math.sin(t * 1.4) * 0.02;
      if (this.handHoldPose === 'left') {
        this.setBoneOffset('UpperArm_L', -0.20 + gentleSwing, 0.08, -0.32, holdLerp);
        this.setBoneOffset('Forearm_L', -0.24, 0, 0.06, holdLerp);
        this.setBoneOffset('Hand_L', 0.05, 0, 0.06, holdLerp);
      } else if (this.handHoldPose === 'right') {
        this.setBoneOffset('UpperArm_R', -0.20 - gentleSwing, -0.08, 0.32, holdLerp);
        this.setBoneOffset('Forearm_R', -0.24, 0, -0.06, holdLerp);
        this.setBoneOffset('Hand_R', 0.05, 0, -0.06, holdLerp);
      }
    }
  }
}

// ============================================================
// SHARED PERSISTENT SINGLETON INSTANCE ACROSS ALL WORLDS
// ============================================================
let sharedAswinInstance: AswinAvatar | null = null;

export function getSharedAswinAvatar(): AswinAvatar {
  if (!sharedAswinInstance) {
    sharedAswinInstance = new AswinAvatar();
  }
  return sharedAswinInstance;
}

export function preloadAswinAvatar(): Promise<void> {
  return getSharedAswinAvatar().load();
}
