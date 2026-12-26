import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  HAIR_ACC_BY_ID,
  HAIR_COLOR_BY_ID,
  HAIRSTYLE_BY_ID,
  resolveHairId,
  type HairPhysicsProfile,
} from './hairCatalog';
import { createHairMaterialSet, type HairMaterialSet } from './hairMaterial';
import { DEFAULT_BEAUTY_STATE, type BeautyState, type FacialExpression } from './beautyCatalog';
import { FaceBeautyEngine } from './beautyEngine';
import { JEWELLERY_BY_ID } from './jewelleryCatalog';
import {
  ALL_BLOUSE_IDS,
  BATCH_22_NIGHTWEAR_LOUNGEWEAR_IDS,
  BATCH_23_BLOUSE_IDS,
  BATCH_24_BLOUSE_IDS,
  BATCH_BOTTOM_IDS,
  CLOTHING_BATCH_BY_ID,
  CLOTHING_BATCH_IDS,
  COMPATIBLE_BLOUSE_PAIR_IDS,
  DEFAULT_CLOTH_PHYSICS,
  type ClothPhysicsProfile,
} from './clothingCatalog';
import {
  FOOTWEAR_BATCH_BY_ID,
  FOOTWEAR_BATCH_IDS,
  type FootwearBatchItem,
} from './footwearCatalog';
import { INNERWEAR_DEFAULT_ID, type AnimationMode, type WardrobeState } from './types';
import { createUnderwaterDivingHelmet } from './worlds/underwater_world/underwaterOxygen';

export interface WardrobeCatalogItem {
  id: string;
  name: string;
  tag: string;
  color: string;
  category?: string;
  unlockLevel?: number;
}

export const WARDROBE_CATALOG: Record<
  'hair' | 'tops' | 'dresses' | 'bottoms' | 'footwear' | 'accessories' | 'makeup',
  WardrobeCatalogItem[]
> = {
  hair: [
    { id: 'hair_long_black', name: 'Long Flowing Black', tag: 'Signature Style', color: '#141218' },
    { id: 'hair_soft_waves', name: 'Soft Shoulder Waves', tag: 'Chic Casual', color: '#1c1822' },
    { id: 'hair_royal_bun', name: 'Royal Gold-Pin Bun', tag: 'Palace Updo', color: '#1a151c', unlockLevel: 2 },
  ],
  tops: [
    { id: 'top_maroon_kurti', name: 'Maroon Zari Kurti', tag: 'Lobby Signature', color: '#6e1d36', category: 'top' },
    { id: 'top_pink_butterfly', name: 'Pink Butterfly Knit', tag: 'Login Signature', color: '#e38aa8', category: 'top' },
    { id: 'top_lavender_blouse', name: 'Lavender Silk Blouse', tag: 'Pastel Chic', color: '#9f87cf', category: 'top' },
  ],
  dresses: [
    { id: 'dress_starlight_gown', name: 'Starlight Evening Gown', tag: 'Full Dress', color: '#1b2654', category: 'dress', unlockLevel: 3 },
    { id: 'saree_royal_gold', name: 'Royal Emerald Saree', tag: 'Traditional Saree', color: '#135c43', category: 'saree', unlockLevel: 2 },
  ],
  bottoms: [
    { id: 'bottom_cream_trousers', name: 'Cream Tailored Trousers', tag: 'Trousers', color: '#ede4d3', category: 'trousers' },
    { id: 'bottom_blue_jeans', name: 'Blue Wide-Leg Denim', tag: 'Trousers', color: '#426b9c', category: 'trousers' },
    { id: 'bottom_pleated_skirt', name: 'Rose Pleated Midi', tag: 'Skirts', color: '#c46b84', category: 'skirt' },
    { id: 'bottom_lehenga_skirt', name: 'Royal Teal Lehenga', tag: 'Traditional Skirts', color: '#185c6b', category: 'traditional', unlockLevel: 2 },
  ],
  footwear: [
    { id: 'shoes_white_sneakers', name: 'Classic White Sneakers', tag: 'Casual Comfort', color: '#f2f2f5' },
    { id: 'shoes_gold_juttis', name: 'Antique Gold Juttis', tag: 'Traditional', color: '#d4ab4e' },
    { id: 'shoes_pearl_heels', name: 'Pearl Ivory Heels', tag: 'Evening Wear', color: '#f5efe4', unlockLevel: 2 },
  ],
  accessories: [
    { id: 'acc_hoop_earrings', name: 'Gold Hoop Earrings', tag: 'Earrings', color: '#e8c15a' },
    { id: 'acc_gold_bracelet', name: 'Delicate Gold Bangles', tag: 'Wristwear', color: '#dfb44b' },
    { id: 'acc_butterfly_necklace', name: 'Butterfly Pendant', tag: 'Necklace', color: '#f2cb66' },
  ],
  makeup: [
    { id: 'natural_rose', name: 'Natural Rose Glow', tag: 'Signature', color: '#9c4c4a' },
    { id: 'berry_velvet', name: 'Berry Velvet', tag: 'Evening Glam', color: '#7a2238' },
    { id: 'peach_nude', name: 'Warm Peach Nude', tag: 'Soft Daylight', color: '#b86c58' },
    { id: 'ruby_royal', name: 'Royal Crimson', tag: 'Festive', color: '#991b2e' },
  ],
};

const FULL_BODY_GARMENTS = new Set(['dress_starlight_gown', 'saree_royal_gold']);

const ALL_MODULAR_MESHES = [
  'hair_long_black', 'hair_soft_waves', 'hair_royal_bun',
  'top_maroon_kurti', 'top_pink_butterfly', 'top_lavender_blouse',
  'dress_starlight_gown', 'saree_royal_gold',
  'bottom_cream_trousers', 'bottom_blue_jeans', 'bottom_pleated_skirt', 'bottom_lehenga_skirt',
  'shoes_white_sneakers', 'shoes_gold_juttis', 'shoes_pearl_heels',
  'acc_hoop_earrings', 'acc_gold_bracelet', 'acc_butterfly_necklace',
];

const LIP_COLORS: Record<string, number> = {
  natural_rose: 0x9c4c4a,
  berry_velvet: 0x7a2238,
  peach_nude: 0xb86c58,
  ruby_royal: 0x991b2e,
};

interface Spring1D {
  pos: number;
  vel: number;
}

function stepSpring(s: Spring1D, target: number, stiffness: number, damping: number, dt: number, minVal: number, maxVal: number): number {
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

export class SishnaAvatar {
  readonly root = new THREE.Group();
  private model: THREE.Group | null = null;
  private bones = new Map<string, THREE.Bone>();
  private restRot = new Map<string, THREE.Euler>();
  private restQuat = new Map<string, THREE.Quaternion>();
  private restPos = new Map<string, THREE.Vector3>();
  private tmpEuler = new THREE.Euler();
  private tmpQuat = new THREE.Quaternion();
  private targetQuat = new THREE.Quaternion();
  private modularMeshes = new Map<string, THREE.Object3D>();
  private faceMaterial: THREE.MeshStandardMaterial | null = null;
  private skinMaterial: THREE.MeshStandardMaterial | null = null;
  private torsoSkinMaterial: THREE.MeshStandardMaterial | null = null;
  private baseFaceMap: THREE.Texture | null = null;
  private bodyMorphMeshes: THREE.Mesh[] = [];
  private eyelashMesh: THREE.Mesh | null = null;
  private beautyEngine = new FaceBeautyEngine();

  // Hair Studio modular 3D hair & traditional accessories
  private gltfLoader = new GLTFLoader();
  private texLoader = new THREE.TextureLoader();
  private hairBaseMaterial: THREE.MeshStandardMaterial | null = null;
  private hairMaterials: HairMaterialSet | null = null;
  private studioHairMount = new THREE.Group();
  private studioAccMount = new THREE.Group();
  private divingHelmet = createUnderwaterDivingHelmet(1.04);
  private hairPackCache = new Map<string, THREE.Group>();
  private hairPackInFlight = new Map<string, Promise<THREE.Group>>();
  private hairAccPack: THREE.Group | null = null;
  private hairAccInFlight: Promise<THREE.Group> | null = null;
  private activeStudioTail: THREE.Object3D | null = null;
  private activeStudioFront: THREE.Object3D | null = null;
  private activePhysicsProfile: HairPhysicsProfile = 'open';
  private activeHairId = 'hair_01_long_straight_center';
  private activeHairRequestId = 0;
  private prevHeadRotY = 0;
  private prevHeadWorldPos = new THREE.Vector3();
  private hasPrevHeadWorldPos = false;
  private smoothHeadAngVelY = 0;
  private smoothHeadLocalVelX = 0;
  private smoothHeadLocalVelZ = 0;
  private tmpHeadPos = new THREE.Vector3();
  private tmpHeadQuat = new THREE.Quaternion();
  private tmpInvHeadQuat = new THREE.Quaternion();
  private tmpWorldDown = new THREE.Vector3(0, -1, 0);
  private tmpLocalVel = new THREE.Vector3();
  private tmpColA = new THREE.Vector3();
  private tmpColB = new THREE.Vector3();

  // Precision inverse-bind bone sockets for all 3D jewellery & body accessories
  private jewellerySockets = new Map<string, THREE.Group>();
  private jewelleryPack: THREE.Group | null = null;
  private jewelleryInFlight: Promise<THREE.Group> | null = null;
  private activeJewelleryRequestId = 0;

  // Modular 3D Clothing Batch Packs (live-rebound to SishnaRig skeleton!)
  private clothingMount = new THREE.Group();
  private innerwearMount = new THREE.Group();
  private clothingPackCache = new Map<string, THREE.Group>();
  private clothingPackInFlight = new Map<string, Promise<THREE.Group>>();
  private activeClothingRequestId = 0;
  private activeInnerwearRequestId = 0;
  private activeClothPhysics: ClothPhysicsProfile = DEFAULT_CLOTH_PHYSICS;

  // Modular 3D Footwear Batch Packs (live-rebound to SishnaRig Foot_L/R & Shin_L/R!)
  private footwearMount = new THREE.Group();
  private footwearPackCache = new Map<string, THREE.Group>();
  private footwearPackInFlight = new Map<string, Promise<THREE.Group>>();
  private activeFootwearRequestId = 0;
  private activeFootwearMeta: FootwearBatchItem | null = null;
  private baseModelY = 0;
  private currentHeelLift = 0;

  private mode: AnimationMode = 'idle';
  private time = 0;
  private moveSpeed = 0;
  private walkPhase = 0;
  private blinkTimer = 2.4;
  private blinkProgress = 0;
  private showcasePhase: 'walk_in' | 'pause_front' | 'turn_back' | 'walk_out' | 'pause_back' | 'turn_front' = 'walk_in';
  private showcaseTimer = 0;
  private isPausedForDrag = false;
  private autoShowcaseEnabled = true;

  // Root motion inside showcase pedestal
  private showcaseZ = -0.45;
  private showcaseRotY = 0;
  private prevShowcaseZ = -0.45;
  private prevShowcaseRotY = 0;

  // Real-time Hair, Cloth & Pallu secondary-motion spring oscillators
  private hairPitch: Spring1D = { pos: 0.04, vel: 0 };
  private hairPitchMid: Spring1D = { pos: 0.03, vel: 0 };
  private hairPitchTip: Spring1D = { pos: 0.02, vel: 0 };
  private hairSway: Spring1D = { pos: 0, vel: 0 };
  private hairSwayTip: Spring1D = { pos: 0, vel: 0 };
  private hairFrontL: Spring1D = { pos: 0, vel: 0 };
  private hairFrontR: Spring1D = { pos: 0, vel: 0 };

  private skirtFront: Spring1D = { pos: 0, vel: 0 };
  private skirtBack: Spring1D = { pos: 0, vel: 0 };
  private skirtL: Spring1D = { pos: 0, vel: 0 };
  private skirtR: Spring1D = { pos: 0, vel: 0 };
  private palluPitch: Spring1D = { pos: 0.02, vel: 0 };
  private palluSway: Spring1D = { pos: 0, vel: 0 };

  constructor() {
    this.root.name = 'SishnaAvatarRoot';
    this.studioHairMount.name = 'StudioHairMount';
    this.studioAccMount.name = 'StudioHairAccMount';
    this.clothingMount.name = 'ModularClothingMount';
    this.footwearMount.name = 'ModularFootwearMount';
  }

  async load(): Promise<void> {
    const [gltf, hairMats] = await Promise.all([
      this.gltfLoader.loadAsync('assets/models/sishna.glb'),
      createHairMaterialSet(this.texLoader),
      this.loadClothingPack('assets/models/clothing/default_innerwear.glb'),
    ]);
    this.hairMaterials = hairMats;
    this.model = gltf.scene;
    this.model.name = 'SishnaModel';

    // Normalize feet precisely to y = 0
    const box = new THREE.Box3().setFromObject(this.model);
    if (Number.isFinite(box.min.y)) {
      this.model.position.y -= box.min.y;
    }
    this.baseModelY = this.model.position.y;

    this.bodyMorphMeshes = [];
    this.model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const isEyeDetail =
          obj.name === 'sishna_eyelashes' ||
          obj.name.startsWith('sishna_eyelashes') ||
          obj.name.startsWith('sishna_eyelid_');
        obj.castShadow = !isEyeDetail;
        obj.receiveShadow = !isEyeDetail;
        obj.frustumCulled = false;
        if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
          this.bodyMorphMeshes.push(obj);
        }
        if (obj.name === 'sishna_eyelashes' || obj.name.startsWith('sishna_eyelashes')) {
          this.eyelashMesh = obj;
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            if (m.name === 'Mat_Face' || m.name === 'Mat_Skin' || m.name === 'Mat_TorsoSkin') {
              if (m.name === 'Mat_Face') {
                this.faceMaterial = m;
                this.baseFaceMap = m.map;
              } else if (m.name === 'Mat_Skin') {
                this.skinMaterial = m;
              } else if (m.name === 'Mat_TorsoSkin') {
                this.torsoSkinMaterial = m;
              }
              // Soft, radiant velvety doll-like subsurface skin response between head, jaw, neck & body
              m.envMapIntensity = 0.54;
              m.emissive = new THREE.Color(0x422219);
              m.emissiveIntensity = 0.14;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.32;
                m.sheenRoughness = 0.72;
                m.sheenColor = new THREE.Color(0xffdac6);
                m.clearcoat = 0.02;
                m.clearcoatRoughness = 0.62;
              }
            } else if (m.name === 'Mat_Hair') {
              this.hairBaseMaterial = m;
              m.envMapIntensity = 0.36;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.54;
                m.sheenColor = new THREE.Color(0x3a2620);
                m.clearcoat = 0.14;
                m.clearcoatRoughness = 0.42;
              }
            } else if (m.name === 'Mat_Emerald' || m.name === 'Mat_Kurti' || m.name === 'Mat_Starlight' || m.name === 'Mat_Lavender') {
              m.envMapIntensity = 0.58;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.48;
                m.sheenRoughness = 0.62;
              }
            } else if (m.name === 'Mat_GoldTrim') {
              m.envMapIntensity = 0.72;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.45;
              }
            } else if (m.name === 'Mat_PinkTop') {
              m.envMapIntensity = 0.55;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.55;
                m.sheenRoughness = 0.80;
                m.sheenColor = new THREE.Color(0xffb8cf);
              }
            } else if (m.name === 'Mat_Denim' || m.name === 'Mat_CreamPant') {
              m.envMapIntensity = 0.48;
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
      if (ALL_MODULAR_MESHES.includes(obj.name)) {
        this.modularMeshes.set(obj.name, obj);
      }
    });

    // Attach Hair Studio mounts directly to Sishna's Head bone so all 56 hairstyles & 14 accessories follow head motion seamlessly
    const headBone = this.bones.get('Head');
    if (headBone) {
      headBone.add(this.studioHairMount);
      headBone.add(this.studioAccMount);
      this.divingHelmet.position.set(0, 0.085, 0.01);
      headBone.add(this.divingHelmet);
    }

    this.model.add(this.clothingMount);
    this.model.add(this.innerwearMount);
    this.model.add(this.footwearMount);
    this.root.add(this.model);
    this.root.updateMatrixWorld(true);

    // Create exact inverse-bind bone sockets so world-space 3D jewellery attaches cleanly to any bone
    const socketBoneNames = [
      'Head',
      'Chest',
      'Spine',
      'UpperArm_L',
      'UpperArm_R',
      'Forearm_L',
      'Forearm_R',
      'Hand_L',
      'Hand_R',
      'Shin_L',
      'Shin_R',
    ];
    for (const bName of socketBoneNames) {
      const bone = this.bones.get(bName);
      if (!bone) continue;
      const socket = new THREE.Group();
      socket.name = `JewelSocket_${bName}`;
      const invMat = bone.matrixWorld.clone().invert();
      socket.applyMatrix4(invMat);
      bone.add(socket);
      this.jewellerySockets.set(bName, socket);
    }

    // Attach real-time 3D Face Beauty & Expression Engine on its own dedicated Head socket
    // (so applyJewellery clearing JewelSocket_Head never removes 3D Bindis or Nose Jewellery!)
    let beautyHeadSocket: THREE.Group | null = null;
    if (headBone) {
      beautyHeadSocket = new THREE.Group();
      beautyHeadSocket.name = 'BeautyHeadSocket';
      beautyHeadSocket.applyMatrix4(headBone.matrixWorld.clone().invert());
      headBone.add(beautyHeadSocket);
    }
    this.beautyEngine.attach({
      bodyMeshes: this.bodyMorphMeshes,
      eyelashMesh: this.eyelashMesh,
      faceMat: this.faceMaterial,
      skinMat: this.skinMaterial,
      torsoSkinMat: this.torsoSkinMaterial,
      baseFaceMap: this.baseFaceMap,
      headSocket: beautyHeadSocket,
    });
  }

  applyBeauty(state: BeautyState): void {
    this.beautyEngine.applyState(state);
  }

  getBeautyState(): BeautyState {
    return this.beautyEngine.getState();
  }

  setExpression(expr: FacialExpression): void {
    this.beautyEngine.setExpression(expr);
  }

  getExpression(): FacialExpression {
    return this.beautyEngine.getExpression();
  }

  private async loadHairPack(packUrl: string): Promise<THREE.Group> {
    const cached = this.hairPackCache.get(packUrl);
    if (cached) return cached;
    const inflight = this.hairPackInFlight.get(packUrl);
    if (inflight) return inflight;
    const promise = this.gltfLoader.loadAsync(packUrl).then((gltf) => {
      this.hairPackCache.set(packUrl, gltf.scene);
      this.hairPackInFlight.delete(packUrl);
      return gltf.scene;
    });
    this.hairPackInFlight.set(packUrl, promise);
    return promise;
  }

  private async loadHairAccPack(): Promise<THREE.Group> {
    if (this.hairAccPack) return this.hairAccPack;
    if (this.hairAccInFlight) return this.hairAccInFlight;
    this.hairAccInFlight = this.gltfLoader
      .loadAsync('assets/models/hair/hair_accessories.glb')
      .then((gltf) => {
        this.hairAccPack = gltf.scene;
        this.hairAccInFlight = null;
        return gltf.scene;
      });
    return this.hairAccInFlight;
  }

  applyHairColor(hairColorId: string): void {
    const opt = HAIR_COLOR_BY_ID.get(hairColorId) ?? HAIR_COLOR_BY_ID.get('natural_black')!;
    if (this.hairMaterials) {
      this.hairMaterials.setColor(opt.tintHex, opt.sheenHex);
    }
    if (this.hairBaseMaterial) {
      this.hairBaseMaterial.color.setHex(opt.tintHex);
      if (this.hairBaseMaterial instanceof THREE.MeshPhysicalMaterial) {
        this.hairBaseMaterial.sheenColor = new THREE.Color(opt.sheenHex);
      }
    }
  }

  private clearMount(mount: THREE.Group): void {
    while (mount.children.length > 0) {
      mount.remove(mount.children[0]);
    }
  }

  async applyStudioHair(hairId: string, hairColorId: string, hairAccessories: string[]): Promise<void> {
    const reqId = ++this.activeHairRequestId;
    this.applyHairColor(hairColorId);

    const resolvedId = resolveHairId(hairId);
    const entry = HAIRSTYLE_BY_ID.get(resolvedId);
    if (!entry) return;

    const [packScene, accScene] = await Promise.all([
      this.loadHairPack(entry.packUrl),
      hairAccessories.length > 0 ? this.loadHairAccPack() : Promise.resolve(null),
    ]);
    if (reqId !== this.activeHairRequestId) return;

    // Hide legacy built-in sishna.glb hair meshes so ultra-fine hair-card 3D hairstyles shine cleanly
    for (const [name, mesh] of this.modularMeshes.entries()) {
      if (name.startsWith('hair_')) mesh.visible = false;
    }

    this.clearMount(this.studioHairMount);
    this.clearMount(this.studioAccMount);
    this.activeStudioTail = null;
    this.activeStudioFront = null;
    this.activePhysicsProfile = entry.physicsProfile;
    this.activeHairId = entry.id;
    this.updateHatFitForHair();
    // Gently damp spring velocities when swapping hairstyles to prevent any initial whip/snap
    this.hairPitch.vel = 0;
    this.hairPitchMid.vel = 0;
    this.hairPitchTip.vel = 0;
    this.hairSway.vel = 0;
    this.hairSwayTip.vel = 0;
    this.hairFrontL.vel = 0;
    this.hairFrontR.vel = 0;

    const srcNode = packScene.getObjectByName(entry.id);
    let foundTail: THREE.Object3D | null = null;
    let foundFront: THREE.Object3D | null = null;
    if (srcNode) {
      const clone = srcNode.clone(true);
      clone.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.receiveShadow = true;
          child.frustumCulled = false;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          let isWispOnly = true;
          const isCrownMesh = child.name.endsWith('__crown');
          const isTailMesh = child.name.endsWith('__tail');
          const upgraded = mats.map((m) => {
            if (m instanceof THREE.Material && this.hairMaterials) {
              if (m.name === 'Mat_HairDense') {
                isWispOnly = false;
                return isTailMesh ? this.hairMaterials.denseFlowMat : this.hairMaterials.denseMat;
              }
              if (m.name === 'Mat_HairCard') {
                isWispOnly = false;
                return isCrownMesh ? this.hairMaterials.crownCardMat : this.hairMaterials.cardMat;
              }
              if (m.name === 'Mat_HairWisp') {
                return isCrownMesh ? this.hairMaterials.crownWispMat : this.hairMaterials.wispMat;
              }
              if (m.name === 'Mat_HairStudio') {
                isWispOnly = false;
                return isCrownMesh ? this.hairMaterials.crownCardMat : this.hairMaterials.cardMat;
              }
            }
            isWispOnly = false;
            return m;
          });
          // Only back hair tail casts shadows; crown/front wisps never cast harsh dark bars across forehead or eyes!
          child.castShadow = !isWispOnly && isTailMesh;
          child.material = Array.isArray(child.material) ? upgraded : upgraded[0];
        }
        if (child.name.endsWith('__tail')) {
          foundTail = child;
        } else if (child.name.endsWith('__front')) {
          foundFront = child;
        }
      });
      this.activeStudioTail = foundTail;
      this.activeStudioFront = foundFront;
      this.studioHairMount.add(clone);
    }

    // Mount selected compatible 3D Traditional Indian & Modern Hair Accessories with rich PBR shading
    if (accScene && hairAccessories.length > 0) {
      for (const accId of hairAccessories) {
        if (!entry.compatibleAccessories.includes(accId)) continue;
        const accMeta = HAIR_ACC_BY_ID.get(accId);
        const accSrc = accScene.getObjectByName(accId);
        if (!accSrc) continue;
        const accClone = accSrc.clone(true);
        accClone.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            c.frustumCulled = false;
            const amats = Array.isArray(c.material) ? c.material : [c.material];
            for (const m of amats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                if (m.name.includes('Gold')) {
                  m.envMapIntensity = 1.65;
                  m.emissive = new THREE.Color(0x3a2806);
                  m.emissiveIntensity = 0.14;
                } else if (m.name.includes('Ruby') || m.name.includes('Emerald')) {
                  m.envMapIntensity = 1.85;
                  m.emissive = m.name.includes('Ruby') ? new THREE.Color(0x3a040c) : new THREE.Color(0x042e12);
                  m.emissiveIntensity = 0.22;
                } else if (m.name.includes('Pearl')) {
                  m.envMapIntensity = 1.20;
                  m.emissive = new THREE.Color(0x282520);
                  m.emissiveIntensity = 0.12;
                } else if (m.name.includes('Jasmine')) {
                  m.envMapIntensity = 0.65;
                  m.emissive = new THREE.Color(0x302d24);
                  m.emissiveIntensity = 0.16;
                } else if (m.name.includes('Rose')) {
                  m.envMapIntensity = 0.62;
                  m.emissive = new THREE.Color(0x2a0408);
                  m.emissiveIntensity = 0.16;
                } else {
                  m.envMapIntensity = 0.72;
                }
              }
            }
          }
        });
        // Braid-mounted ornaments attach to the physics tail so they sway WITH the braid!
        const tailTarget = this.studioHairMount.getObjectByName(`${entry.id}__tail`);
        if (accMeta?.attachToTail && tailTarget) {
          accClone.position.set(0, 0, 0);
          tailTarget.add(accClone);
        } else {
          this.studioAccMount.add(accClone);
        }
      }
    }
  }

  private jewelleryPackCache = new Map<string, THREE.Group>();
  private jewelleryPackInFlight = new Map<string, Promise<THREE.Group>>();
  private activeHatNode: THREE.Object3D | null = null;

  private async loadAccessoryPackUrl(packUrl = 'assets/models/jewellery_pack.glb'): Promise<THREE.Group> {
    const cached = this.jewelleryPackCache.get(packUrl);
    if (cached) return cached;
    const inflight = this.jewelleryPackInFlight.get(packUrl);
    if (inflight) return inflight;
    const promise = this.gltfLoader
      .loadAsync(packUrl)
      .then((gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.side = THREE.DoubleSide;
                if (m.name.includes('Gold') || m.name.includes('Silver')) {
                  m.envMapIntensity = 1.45;
                  m.emissive = m.name.includes('Silver') ? new THREE.Color(0x1c2026) : new THREE.Color(0x382606);
                  m.emissiveIntensity = 0.14;
                } else if (m.name.includes('Diamond') || m.name.includes('Ruby') || m.name.includes('Emerald')) {
                  m.envMapIntensity = 1.75;
                  m.emissive = m.name.includes('Ruby')
                    ? new THREE.Color(0x3a040c)
                    : m.name.includes('Emerald')
                      ? new THREE.Color(0x042e12)
                      : new THREE.Color(0x28323e);
                  m.emissiveIntensity = 0.20;
                } else if (m.name.includes('Pearl')) {
                  m.envMapIntensity = 1.15;
                  m.emissive = new THREE.Color(0x282520);
                  m.emissiveIntensity = 0.12;
                } else if (m.name.includes('Acc20_BlackLeather')) {
                  m.envMapIntensity = 0.56;
                } else if (m.name.includes('Acc20_Straw') || m.name.includes('Acc20_PlaidScarf')) {
                  m.envMapIntensity = 0.48;
                } else {
                  m.envMapIntensity = 0.68;
                }
              }
            }
          }
        });
        this.jewelleryPackCache.set(packUrl, gltf.scene);
        this.jewelleryPackInFlight.delete(packUrl);
        return gltf.scene;
      });
    this.jewelleryPackInFlight.set(packUrl, promise);
    return promise;
  }

  /**
   * Automatically adapts universal headwear (e.g. Wide-Brim Straw Sun Hat) to fit cleanly
   * over ALL 56 hairstyles (open, ponytails, braids, high/low buns, double space buns, traditional)
   * without clipping through hair volume!
   */
  private updateHatFitForHair(): void {
    const hat = this.activeHatNode;
    if (!hat) return;
    const hair = HAIRSTYLE_BY_ID.get(this.activeHairId);
    const id = this.activeHairId;
    const structure = hair?.structure ?? 'open';

    // Hat vertices are built in world-space bind pose (brim crease at y=1.602, z=-0.006 in Three.js).
    // Scaling directly around world origin (0,0,0) shifts vertices by 1.60*(scaleY-1), causing floating!
    // Always pivot-compensate around Sishna's cranium center so the hat rests snugly on her head.
    const PIVOT_Y = 1.608;
    const PIVOT_Z = -0.006;

    let dy = 0.0;
    let dz = 0.0;
    let scaleXZ = 1.0;
    let scaleY = 1.0;

    if (id.includes('double_space_buns')) {
      dy = 0.012;
      scaleXZ = 1.06;
      scaleY = 1.06;
    } else if (id.includes('high_') && (structure === 'bun' || structure === 'ponytail')) {
      dy = 0.006;
      dz = 0.005;
      scaleXZ = 1.04;
      scaleY = 1.04;
    } else if (structure === 'bun') {
      dy = 0.0;
      dz = 0.004;
      scaleXZ = 1.02;
      scaleY = 1.0;
    } else if (structure === 'braid' || structure === 'ponytail' || structure === 'half_up') {
      dy = -0.002;
      scaleXZ = 1.01;
      scaleY = 1.0;
    } else {
      // Open hairstyles -> snug natural beach hat fit right on crown/hairline
      dy = -0.004;
      scaleXZ = 1.0;
      scaleY = 1.0;
    }

    hat.position.set(0, PIVOT_Y * (1.0 - scaleY) + dy, PIVOT_Z * (1.0 - scaleXZ) + dz);
    hat.scale.set(scaleXZ, scaleY, scaleXZ);
  }

  async applyJewellery(accessoryIds: string[]): Promise<void> {
    const reqId = ++this.activeJewelleryRequestId;
    const validIds = accessoryIds.filter((id) => JEWELLERY_BY_ID.has(id));

    this.activeHatNode = null;
    for (const socket of this.jewellerySockets.values()) {
      this.clearMount(socket);
    }

    if (validIds.length === 0) return;

    const neededUrls = new Set<string>();
    for (const id of validIds) {
      const meta = JEWELLERY_BY_ID.get(id);
      if (meta) neededUrls.add(meta.packUrl ?? 'assets/models/jewellery_pack.glb');
    }

    const packs = new Map<string, THREE.Group>();
    await Promise.all(
      Array.from(neededUrls).map(async (url) => {
        const scene = await this.loadAccessoryPackUrl(url);
        packs.set(url, scene);
      })
    );
    if (reqId !== this.activeJewelleryRequestId) return;

    for (const id of validIds) {
      const meta = JEWELLERY_BY_ID.get(id);
      if (!meta) continue;
      const pack = packs.get(meta.packUrl ?? 'assets/models/jewellery_pack.glb');
      if (!pack) continue;
      if (meta.bone) {
        const socket = this.jewellerySockets.get(meta.bone);
        const src = pack.getObjectByName(id);
        if (socket && src) {
          const clone = src.clone(true);
          if (meta.slot === 'hat') {
            this.activeHatNode = clone;
            this.updateHatFitForHair();
          }
          socket.add(clone);
        }
      } else if (meta.splitBones) {
        for (const side of ['L', 'R'] as const) {
          const bName = meta.splitBones[side];
          if (!bName) continue;
          const socket = this.jewellerySockets.get(bName);
          const src = pack.getObjectByName(`${id}__${side}`);
          if (socket && src) {
            socket.add(src.clone(true));
          }
        }
      }
    }
  }

  previewHair(hairId: string, hairColorId: string, hairAccessories: string[]): void {
    void this.applyStudioHair(hairId, hairColorId, hairAccessories);
  }

  previewAccessories(
    hairId: string,
    hairColorId: string,
    hairAccessories: string[],
    accessories: string[]
  ): void {
    void this.applyStudioHair(hairId, hairColorId, hairAccessories);
    for (const [name, mesh] of this.modularMeshes.entries()) {
      if (name.startsWith('acc_')) {
        mesh.visible = accessories.includes(name);
      }
    }
    void this.applyJewellery(accessories);
  }

  private async loadClothingPack(packUrl: string): Promise<THREE.Group> {
    const cached = this.clothingPackCache.get(packUrl);
    if (cached) return cached;
    const inflight = this.clothingPackInFlight.get(packUrl);
    if (inflight) return inflight;
    const promise = this.gltfLoader.loadAsync(packUrl).then((gltf) => {
      this.clothingPackCache.set(packUrl, gltf.scene);
      this.clothingPackInFlight.delete(packUrl);
      return gltf.scene;
    });
    this.clothingPackInFlight.set(packUrl, promise);
    return promise;
  }

  private async applyBatchClothing(
    garmentId: string,
    hideTank = false,
    pairedBottomId: string | null = null
  ): Promise<void> {
    const reqId = ++this.activeClothingRequestId;
    const entry = CLOTHING_BATCH_BY_ID.get(garmentId);
    if (!entry) {
      this.clearMount(this.clothingMount);
      this.activeClothPhysics = DEFAULT_CLOTH_PHYSICS;
      return;
    }

    const isStandaloneBatchTop =
      entry.category === 'casual_tops' ||
      entry.category === 'fashion_tops' ||
      entry.category === 'shirts_outerwear';
    const isBlouse = ALL_BLOUSE_IDS.has(garmentId);
    const useInnerwearBottom = pairedBottomId === INNERWEAR_DEFAULT_ID;
    const pairedLegacyBottom =
      (isBlouse || isStandaloneBatchTop) && Boolean(pairedBottomId && pairedBottomId.startsWith('bottom_'))
        ? pairedBottomId
        : null;
    const pairedBatchEntry =
      !pairedLegacyBottom &&
      !useInnerwearBottom &&
      pairedBottomId &&
      ((isBlouse && (COMPATIBLE_BLOUSE_PAIR_IDS.has(pairedBottomId) || BATCH_BOTTOM_IDS.has(pairedBottomId))) ||
        (isStandaloneBatchTop &&
          (BATCH_BOTTOM_IDS.has(pairedBottomId) ||
            CLOTHING_BATCH_BY_ID.get(pairedBottomId)?.category === 'pavada')))
        ? CLOTHING_BATCH_BY_ID.get(pairedBottomId)
        : undefined;

    this.activeClothPhysics = pairedBatchEntry ? pairedBatchEntry.physics : entry.physics;
    const [packScene, pairedPackScene] = await Promise.all([
      this.loadClothingPack(entry.packUrl),
      pairedBatchEntry ? this.loadClothingPack(pairedBatchEntry.packUrl) : Promise.resolve(null),
    ]);
    if (reqId !== this.activeClothingRequestId) return;

    this.clearMount(this.clothingMount);
    const srcNode = packScene.getObjectByName(entry.meshName);
    if (!srcNode) return;

    const mountGroup = new THREE.Group();
    mountGroup.name = `${entry.meshName}__mount`;
    const topClone = srcNode.clone(true);

    // When a Batch 11-13 standalone top is paired with an explicit bottom or modest innerwear shorts, hide its built-in preview trousers/jeans
    if (isStandaloneBatchTop && (pairedBatchEntry || pairedLegacyBottom || useInnerwearBottom)) {
      const builtInBottomRe =
        /(?:DenimYoke|DenimLeg|DenimCuff|BlackLegging|BlackSkinnyYoke|BlackSkinnyLeg|CreamTwillYoke|CreamTwillLeg|CargoYoke|CargoLeg|MetalButton)/;
      topClone.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          if (mats.some((m) => m instanceof THREE.Material && builtInBottomRe.test(m.name))) {
            child.visible = false;
          }
        }
      });
    }

    mountGroup.add(topClone);

    if (pairedBatchEntry && pairedPackScene) {
      const pairedSrc = pairedPackScene.getObjectByName(pairedBatchEntry.meshName);
      if (pairedSrc) {
        const pairedClone = pairedSrc.clone(true);
        const isTradSet = COMPATIBLE_BLOUSE_PAIR_IDS.has(pairedBatchEntry.id);
        if (isTradSet) {
          // Hide the saree/pavada/half-saree/lehenga's built-in blouse/choli primitive so the chosen top/blouse layers cleanly!
          pairedClone.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              const isBuiltInBlouse = mats.some(
                (m) =>
                  m instanceof THREE.Material &&
                  (m.name.includes('Blouse') || m.name.includes('Choli') || m.name.includes('Bodice'))
              );
              if (isBuiltInBlouse) {
                child.visible = false;
              } else if (
                isBlouse &&
                mats.some(
                  (m) =>
                    m instanceof THREE.Material &&
                    (m.name.includes('Pallu') ||
                      m.name.includes('Voni') ||
                      m.name.includes('Drape') ||
                      m.name.includes('Dupatta') ||
                      m.name.includes('GoldKasavu') ||
                      m.name.includes('GoldZari'))
                )
              ) {
                child.userData.blousePalluLift = true;
              }
            }
          });
        }
        mountGroup.add(pairedClone);
      }
    } else if (isBlouse && !pairedLegacyBottom && !useInnerwearBottom) {
      const refSkirtName = BATCH_24_BLOUSE_IDS.has(garmentId) ? 'blouse_24_ref_skirt' : 'blouse_23_ref_skirt';
      const refSkirt = packScene.getObjectByName(refSkirtName);
      if (refSkirt) {
        mountGroup.add(refSkirt.clone(true));
      }
    } else if (!hideTank && !isStandaloneBatchTop && !isBlouse) {
      const tankNode = packScene.getObjectByName(`${entry.meshName}__tank`);
      if (tankNode) {
        mountGroup.add(tankNode.clone(true));
      }
    }

    mountGroup.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh && child.skeleton) {
        // Rebind directly to Sishna's live 33-bone SishnaRig skeleton with exact inverse bind matrices
        const liveBones = child.skeleton.bones.map((b) => this.bones.get(b.name) ?? b);
        const inverses = child.skeleton.boneInverses.map((inv) => inv.clone());
        const liveSkeleton = new THREE.Skeleton(liveBones, inverses);
        const bindMat = child.bindMatrix.clone();
        if (child.userData.blousePalluLift) {
          // 15mm forward clearance so saree pallu/voni drapes cleanly over any Batch 23 blouse bust with zero clipping!
          bindMat.premultiply(new THREE.Matrix4().makeTranslation(0, 0, 0.015));
        }
        child.bind(liveSkeleton, bindMat);
      }
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.side = THREE.DoubleSide;
            if (
              m.name.includes('GoldKasavu') ||
              m.name.includes('GoldBrocade') ||
              m.name.includes('TasselGold') ||
              m.name.includes('GoldZari') ||
              m.name.includes('KamarbandhGold')
            ) {
              m.envMapIntensity = 1.38;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('KamarbandhRuby')) {
              m.envMapIntensity = 1.65;
              m.emissive = new THREE.Color(0x3a040c);
              m.emissiveIntensity = 0.20;
            } else if (m.name.includes('ChampagneZari')) {
              m.envMapIntensity = 1.18;
              m.emissive = new THREE.Color(0x261d10);
              m.emissiveIntensity = 0.06;
            } else if (m.name.includes('Silk01_Kanchipuram')) {
              // Heavy structured crimson mulberry silk with warm crimson-gold sheen
              m.envMapIntensity = 1.02;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0xff9c84);
              }
            } else if (m.name.includes('Silk02_Mysore') || m.name.includes('EmeraldZari')) {
              // Smooth luminous Mysore crepe silk with refined pearlescent sheen
              m.envMapIntensity = 1.06;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.34;
                m.sheenColor = m.name.includes('Blouse') || m.name.includes('Emerald')
                  ? new THREE.Color(0x52c48c)
                  : new THREE.Color(0xfff6e0);
              }
            } else if (m.name.includes('Silk03_Banarasi')) {
              // Rich magenta-purple Banarasi brocade with golden-plum sheen
              m.envMapIntensity = 1.12;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.66;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0xf49cd8);
              }
            } else if (m.name.includes('Silk04_Temple')) {
              // Vibrant royal cobalt korvai silk with crisp sapphire sheen
              m.envMapIntensity = 1.04;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0x88b4ff);
              }
            } else if (m.name.includes('Silk05_Soft')) {
              // Airy luminous pastel rose-pink soft silk with delicate silky sheen
              m.envMapIntensity = 1.08;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = new THREE.Color(0xffd2dc);
              }
            } else if (m.name.includes('Silk06_Bridal')) {
              // Grand heirloom South Indian Bridal crimson-gold brocade
              m.envMapIntensity = 1.22;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.70;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xffc978);
              }
            } else if (m.name.includes('Contemp01_Mauve')) {
              // Dusty mauve tailored crepe + champagne-silver beaded embroidery
              m.envMapIntensity = m.name.includes('Belt') ? 1.42 : m.name.includes('Blouse') ? 1.18 : 0.92;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0xe6c8d2);
              }
            } else if (m.name.includes('Contemp02_Blue_Ruffle')) {
              // Airy powder/slate-blue semi-sheer organza multi-tiered ruffles
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.86;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = new THREE.Color(0xd2e4f8);
              }
            } else if (m.name.includes('Contemp02_Blue_Lining')) {
              m.envMapIntensity = 1.04;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xb8d0ec);
              }
            } else if (m.name.includes('Contemp03_Blush_CapeSheer')) {
              // Separate sheer floral-embroidered blush tulle capelet
              m.envMapIntensity = 1.14;
              m.transparent = true;
              m.alphaTest = 0.04;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xffecee);
              }
            } else if (m.name.includes('Contemp03_Blush')) {
              m.envMapIntensity = m.name.includes('Trim') ? 1.32 : 0.98;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.66;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0xffd8dc);
              }
            } else if (m.name.includes('Contemp04_Ivory')) {
              // Ivory silk-crepe dhoti saree with burnished gold zari borders & high-collar embroidery
              m.envMapIntensity = m.name.includes('GoldTrim') ? 1.45 : 0.96;
              if (m.name.includes('GoldTrim')) {
                m.emissive = new THREE.Color(0x2e1e04);
                m.emissiveIntensity = 0.09;
              }
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0xfff4dc);
              }
            } else if (m.name.includes('Contemp05_Wine')) {
              // Deep maroon/wine crepe drape + structured tailored trousers
              m.envMapIntensity = m.name.includes('Blouse') ? 1.08 : 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Pant') ? 0.44 : 0.62;
                m.sheenRoughness = m.name.includes('Pant') ? 0.56 : 0.42;
                m.sheenColor = new THREE.Color(0xd26a7e);
              }
            } else if (m.name.includes('Contemp06_Navy_SheerPallu')) {
              // Translucent midnight-navy chiffon shoulder pallu
              m.envMapIntensity = 1.06;
              m.transparent = true;
              m.opacity = 0.68;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.76;
                m.sheenRoughness = 0.34;
                m.sheenColor = new THREE.Color(0x88a8dc);
              }
            } else if (m.name.includes('Contemp06_Navy')) {
              // Midnight navy silver-embellished bodice & voluminous starry gown skirt
              m.envMapIntensity = m.name.includes('SilverTrim') ? 1.55 : m.name.includes('Bodice') ? 1.24 : 1.02;
              if (m.name.includes('SilverTrim')) {
                m.emissive = new THREE.Color(0x182234);
                m.emissiveIntensity = 0.12;
              }
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0x7898cc);
              }
            } else if (m.name.includes('Pav04_GoldZari')) {
              m.envMapIntensity = 1.42;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.08;
            } else if (m.name.includes('Pav01_Cotton') || m.name.includes('Pav05_Layered')) {
              // Authentic Kerala handloom cotton: soft matte appearance with subtle organic sheen
              m.envMapIntensity = 0.62;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.80;
                m.sheenColor = new THREE.Color(0xf6ecd8);
              }
            } else if (m.name.includes('Pav02_Kasavu') || m.name.includes('Pav04_Pleated')) {
              // Crisp festive kasavu & knife-pleated Kerala cotton-silk
              m.envMapIntensity = 0.86;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.44;
                m.sheenRoughness = 0.56;
                m.sheenColor = new THREE.Color(0xfff2d2);
              }
            } else if (m.name.includes('Pav03_Silk')) {
              // Heavy traditional crimson/maroon brocade silk with rich natural sheen
              m.envMapIntensity = 1.08;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xff9c84);
              }
            } else if (m.name.includes('Pav06_Embroidered')) {
              // Embroidered dusty-rose & cream traditional pavada set
              m.envMapIntensity = 0.84;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.48;
                m.sheenRoughness = 0.54;
                m.sheenColor = new THREE.Color(0xffdce0);
              }
            } else if (m.name.includes('Half05_GoldZari') || m.name.includes('Half05_Kamarbandh')) {
              m.envMapIntensity = 1.48;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Half05_01_MaroonVoni')) {
              // Sheer maroon/burgundy chiffon voni with woven gold zari border
              m.envMapIntensity = 1.04;
              m.transparent = true;
              m.opacity = 0.86;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xe68896);
              }
            } else if (m.name.includes('Half05_02_Kasavu')) {
              // Kerala kasavu handloom cotton-silk langa & voni
              m.envMapIntensity = 0.86;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.42;
                m.sheenRoughness = 0.58;
                m.sheenColor = new THREE.Color(0xfff4d6);
              }
            } else if (m.name.includes('Half05_03_Pattu')) {
              // Rich teal & magenta Kanchipuram pattu silk
              m.envMapIntensity = 1.12;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
                m.sheenColor = m.name.includes('Langa')
                  ? new THREE.Color(0x64d4e0)
                  : new THREE.Color(0xf896c8);
              }
            } else if (m.name.includes('Half05_04_Pleated')) {
              // Structured lavender/violet pleated silk
              m.envMapIntensity = 1.06;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xdcc8ff);
              }
            } else if (m.name.includes('Half05_05_ChiffonVoni')) {
              // Airy semi-sheer blush-pink ruffled chiffon voni
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.84;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = new THREE.Color(0xffe0e8);
              }
            } else if (m.name.includes('Half05_05_ModernBlouse')) {
              // Beaded champagne-blush sleeveless modern blouse
              m.envMapIntensity = 1.24;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.60;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0xfff0e4);
              }
            } else if (m.name.includes('Half05_05_FloralLanga')) {
              // Soft blush-pink floral-printed flared langa
              m.envMapIntensity = 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.52;
                m.sheenRoughness = 0.50;
                m.sheenColor = new THREE.Color(0xffe6ec);
              }
            } else if (m.name.includes('Half05_06_Bridal')) {
              // Opulent crimson-and-champagne-gold bridal half saree
              m.envMapIntensity = 1.24;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.70;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xffd288);
              }
            } else if (m.name.includes('Leh06_GoldZari')) {
              m.envMapIntensity = 1.48;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Leh06_SilverZari')) {
              m.envMapIntensity = 1.52;
              m.emissive = new THREE.Color(0x1c1c26);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Leh06_06_BridalVeil')) {
              // Sheer deep bridal red veil/dupatta with antique-gold zari border
              m.envMapIntensity = 1.18;
              m.transparent = true;
              m.opacity = 0.74;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.76;
                m.sheenRoughness = 0.34;
                m.sheenColor = new THREE.Color(0xffa498);
              }
            } else if (m.name.includes('Leh06_04_RuffleDupatta') || m.name.includes('Leh06_03_MermaidDupatta')) {
              // Airy sheer pastel organza/net dupatta
              m.envMapIntensity = 1.10;
              m.transparent = true;
              m.opacity = 0.76;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = m.name.includes('Ruffle')
                  ? new THREE.Color(0xe8dcf8)
                  : new THREE.Color(0xffe6ea);
              }
            } else if (m.name.includes('Leh06_04_RuffleOrganza')) {
              // 5-tier layered lavender organza ruffles & flutter sleeves
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.88;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = new THREE.Color(0xe6daf8);
              }
            } else if (m.name.includes('Dupatta') && m.name.includes('Leh06_')) {
              // Sheer silk dupatta for Circular, Panelled & Sharara lehengas
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.84;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
              }
            } else if (m.name.includes('Leh06_01_Circular') || m.name.includes('Leh06_06_Bridal')) {
              // Deep crimson/bridal red velvet-silk & heavy gold zari embroidery
              m.envMapIntensity = m.name.includes('Bridal') ? 1.24 : 1.12;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xffb48a);
              }
            } else if (m.name.includes('Leh06_02_Panelled')) {
              // Deep peacock teal structured kalidar silk
              m.envMapIntensity = 1.10;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.66;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0x6ad0dc);
              }
            } else if (m.name.includes('Leh06_03_Mermaid')) {
              // Blush pink & silver-pearl mermaid lehenga
              m.envMapIntensity = 1.14;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xffe4e8);
              }
            } else if (m.name.includes('Leh06_05_Sharara')) {
              // Mustard-marigold & ivory-gold embroidered sharara set
              m.envMapIntensity = 1.06;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0xffe69c);
              }
            } else if (m.name.includes('Leh06_')) {
              m.envMapIntensity = 1.04;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.40;
              }
            } else if (m.name.includes('Anark07_GoldZari') || m.name.includes('Anark07_ChampZari')) {
              m.envMapIntensity = 1.46;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.08;
            } else if (m.name.includes('Anark07_05_NavyDupatta')) {
              m.envMapIntensity = 1.12;
              m.transparent = true;
              m.opacity = 0.70;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.78;
                m.sheenRoughness = 0.32;
                m.sheenColor = new THREE.Color(0x7c9ad8);
              }
            } else if (m.name.includes('Dupatta') && m.name.includes('Anark07_')) {
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.78;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.74;
                m.sheenRoughness = 0.34;
              }
            } else if (m.name.includes('Anark07_01_Cream')) {
              m.envMapIntensity = 0.94;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.58;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0xfff5df);
              }
            } else if (m.name.includes('Anark07_02_Teal')) {
              m.envMapIntensity = 1.04;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Churidar') ? 0.38 : 0.62;
                m.sheenRoughness = m.name.includes('Churidar') ? 0.58 : 0.42;
                m.sheenColor = new THREE.Color(0x64d0dc);
              }
            } else if (m.name.includes('Anark07_03_MaroonJacket')) {
              m.envMapIntensity = 1.24;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xffc088);
              }
            } else if (m.name.includes('Anark07_03_MaroonInner')) {
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.58;
                m.sheenRoughness = 0.46;
                m.sheenColor = new THREE.Color(0xd26a78);
              }
            } else if (m.name.includes('Anark07_04_Rose')) {
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.60;
                m.sheenRoughness = 0.46;
                m.sheenColor = new THREE.Color(0xf6ced0);
              }
            } else if (m.name.includes('Anark07_05_Navy')) {
              m.envMapIntensity = 1.18;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.70;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0x7c9ad8);
              }
            } else if (m.name.includes('Anark07_06_Olive')) {
              m.envMapIntensity = 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Trousers') ? 0.34 : 0.52;
                m.sheenRoughness = m.name.includes('Trousers') ? 0.60 : 0.50;
                m.sheenColor = new THREE.Color(0xd8e0bc);
              }
            } else if (m.name.includes('Anark07_')) {
              m.envMapIntensity = 0.98;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.56;
                m.sheenRoughness = 0.44;
              }
            } else if (m.name.includes('Kurti08_WoodButton')) {
              m.envMapIntensity = 0.68;
            } else if (m.name.includes('Kurti08_')) {
              // Authentic matte cotton, slubbed linen, block-print & cotton-twill (never glossy/silky!)
              m.envMapIntensity = m.name.includes('Trim') ? 0.62 : 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Trouser') ? 0.14 : 0.22;
                m.sheenRoughness = 0.84;
              }
            } else if (m.name.includes('Salwar09_GoldZari')) {
              m.envMapIntensity = 1.48;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Salwar09_SilverZari')) {
              m.envMapIntensity = 1.52;
              m.emissive = new THREE.Color(0x1c1c26);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Salwar09_') && m.name.includes('Dupatta')) {
              // Sheer chiffon/georgette/net dupattas with fabric-specific translucency
              m.envMapIntensity = 1.04;
              m.transparent = true;
              m.opacity = m.name.includes('Lav')
                ? 0.72
                : m.name.includes('Maroon') || m.name.includes('Teal')
                  ? 0.76
                  : 0.84;
              m.depthWrite = m.name.includes('Pink') || m.name.includes('Floral');
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.70;
                m.sheenRoughness = 0.36;
              }
            } else if (m.name.includes('Salwar09_03_')) {
              // Matte breathable cotton-chanderi floral Palazzo suit
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.22;
                m.sheenRoughness = 0.80;
              }
            } else if (m.name.includes('Salwar09_01_')) {
              // Cream cotton-silk kameez + lustrous hot-pink Patiala salwar
              m.envMapIntensity = m.name.includes('Pink') ? 0.94 : 0.68;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Pink') ? 0.54 : 0.28;
                m.sheenRoughness = m.name.includes('Pink') ? 0.48 : 0.72;
                m.sheenColor = m.name.includes('Pink') ? new THREE.Color(0xff9cc6) : new THREE.Color(0xfff4e0);
              }
            } else if (m.name.includes('Salwar09_04_')) {
              // Soft lavender shimmering sequin georgette Sharara suit
              m.envMapIntensity = 1.12;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xe6daf8);
              }
            } else if (m.name.includes('Salwar09_05_')) {
              // Rich deep maroon silk-georgette Gharara suit
              m.envMapIntensity = 1.14;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.66;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xf2a094);
              }
            } else if (m.name.includes('Salwar09_')) {
              // Peacock-teal Churidar & Mustard Dhoti-Salwar cotton-silk
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.52;
                m.sheenRoughness = 0.48;
              }
            } else if (m.name.includes('Fusion10_GoldTrim')) {
              m.envMapIntensity = 1.48;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.09;
            } else if (m.name.includes('Fusion10_SilverPearl')) {
              m.envMapIntensity = 1.42;
              m.emissive = new THREE.Color(0x221c1e);
              m.emissiveIntensity = 0.08;
            } else if (m.name.includes('Fusion10_04_SheerCape')) {
              // Translucent floral-embroidered navy-slate sheer georgette cape
              m.envMapIntensity = 1.08;
              m.transparent = true;
              m.opacity = 0.78;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0x88b0d8);
              }
            } else if (m.name.includes('Fusion10_03_RoseDrape')) {
              // Flowing semi-sheer dusty-rose pleated chiffon saree drape & back cowl
              m.envMapIntensity = 1.06;
              m.transparent = true;
              m.opacity = 0.86;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.76;
                m.sheenRoughness = 0.34;
                m.sheenColor = new THREE.Color(0xffdcd8);
              }
            } else if (m.name.includes('Fusion10_01_')) {
              // Cream/ivory floral-embroidered jacquard ethnic jacket & crepe inner trousers
              m.envMapIntensity = m.name.includes('Jacket') ? 0.84 : 0.62;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Jacket') ? 0.42 : 0.24;
                m.sheenRoughness = m.name.includes('Jacket') ? 0.58 : 0.74;
                m.sheenColor = new THREE.Color(0xfff4e2);
              }
            } else if (m.name.includes('Fusion10_02_')) {
              // Deep maroon silk-cotton peplum top & fluid ivory draped dhoti crepe
              m.envMapIntensity = m.name.includes('Maroon') ? 1.12 : 0.78;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Maroon') ? 0.64 : 0.46;
                m.sheenRoughness = m.name.includes('Maroon') ? 0.38 : 0.56;
                m.sheenColor = m.name.includes('Maroon')
                  ? new THREE.Color(0xf29892)
                  : new THREE.Color(0xfff6e6);
              }
            } else if (m.name.includes('Fusion10_03_')) {
              // Dusty rose embroidered bodice & airy pleated chiffon gown skirt
              m.envMapIntensity = m.name.includes('Bodice') ? 1.18 : 0.98;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.68;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xffd6d2);
              }
            } else if (m.name.includes('Fusion10_04_')) {
              // Deep slate-blue matte-sheen silk-crepe kurti & slim trousers
              m.envMapIntensity = 0.82;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.42;
                m.sheenRoughness = 0.58;
                m.sheenColor = new THREE.Color(0x7ca2c8);
              }
            } else if (m.name.includes('Fusion10_05_')) {
              // Mustard-yellow embroidered cotton-silk asymmetric tunic & matte ivory cotton pants
              m.envMapIntensity = m.name.includes('Pants') ? 0.54 : 0.92;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Pants') ? 0.18 : 0.48;
                m.sheenRoughness = m.name.includes('Pants') ? 0.82 : 0.52;
                m.sheenColor = m.name.includes('Pants')
                  ? new THREE.Color(0xfaf6ec)
                  : new THREE.Color(0xffe89c);
              }
            } else if (m.name.includes('Fusion10_06_')) {
              // Earthy olive slub-linen bodice/overskirt & airy pleated cream chiffon inner skirt
              m.envMapIntensity = m.name.includes('Ivory') ? 0.86 : 0.58;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = m.name.includes('Ivory') ? 0.58 : 0.24;
                m.sheenRoughness = m.name.includes('Ivory') ? 0.46 : 0.78;
                m.sheenColor = m.name.includes('Ivory')
                  ? new THREE.Color(0xfff8ec)
                  : new THREE.Color(0xc8d2a4);
              }
            } else if (m.name.includes('Fusion10_')) {
              m.envMapIntensity = 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.44;
                m.sheenRoughness = 0.54;
              }
            } else if (m.name.includes('Casual11_MetalButton')) {
              m.envMapIntensity = 1.28;
            } else if (m.name.includes('Casual11_PearlButton')) {
              m.envMapIntensity = 1.15;
            } else if (m.name.includes('Casual11_05_TealRayon')) {
              // Structured deep-teal cotton-rayon peplum top with soft matte-satin luster
              m.envMapIntensity = 0.68;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.34;
                m.sheenRoughness = 0.64;
                m.sheenColor = new THREE.Color(0x68b8b4);
              }
            } else if (m.name.includes('Casual11_03_WhiteRibKnit')) {
              // Crisp white vertical ribbed-knit cotton tank top (soft breathable matte knit)
              m.envMapIntensity = 0.50;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.82;
                m.sheenColor = new THREE.Color(0xffffff);
              }
            } else if (m.name.includes('Casual11_06_Chambray')) {
              // Authentic woven light-blue chambray cotton shirt
              m.envMapIntensity = 0.52;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.22;
                m.sheenRoughness = 0.80;
                m.sheenColor = new THREE.Color(0xc8dcf0);
              }
            } else if (m.name.includes('Casual11_') && (m.name.includes('Denim') || m.name.includes('Skinny') || m.name.includes('Twill'))) {
              // Matte authentic denim twill & cotton-twill trousers (never plastic!)
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Casual11_')) {
              // Soft matte cotton jersey, ribbed collar & stretch leggings
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.22;
                m.sheenRoughness = 0.84;
              }
            } else if (m.name.includes('Fashion12_03_Lavender')) {
              // Structured satin-twill boned corset & lustrous satin lacing ribbons
              m.envMapIntensity = 0.92;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xdcccf6);
              }
            } else if (m.name.includes('Fashion12_06_SlateBlueChiffon')) {
              // Airy layered slate-blue chiffon/georgette ruffle tiers
              m.envMapIntensity = 0.84;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.54;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0xb8d0ee);
              }
            } else if (m.name.includes('Fashion12_02_DustyRose')) {
              // Fluid silky modal jersey drape & flowing cape sleeve
              m.envMapIntensity = 0.78;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.46;
                m.sheenRoughness = 0.52;
                m.sheenColor = new THREE.Color(0xf0c2ca);
              }
            } else if (m.name.includes('Fashion12_01_Burgundy')) {
              // Deep burgundy stretch crepe off-shoulder ruffle top
              m.envMapIntensity = 0.64;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.36;
                m.sheenRoughness = 0.64;
                m.sheenColor = new THREE.Color(0x9a3a48);
              }
            } else if (m.name.includes('Fashion12_') && m.name.includes('Denim')) {
              // Authentic matte denim jeans
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Fashion12_')) {
              // Sage wrap knit & cream halter linen-crepe
              m.envMapIntensity = 0.54;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.26;
                m.sheenRoughness = 0.76;
              }
            } else if (m.name.includes('Shirts13_MetalButton') || m.name.includes('Shirts13_SilverEyelet')) {
              m.envMapIntensity = 1.32;
            } else if (m.name.includes('Shirts13_PearlButton')) {
              m.envMapIntensity = 1.15;
            } else if (m.name.includes('Shirts13_01_WhitePoplin') || m.name.includes('Shirts13_02_Striped')) {
              // Crisp cotton poplin button-down shirts with clean tailored finish
              m.envMapIntensity = 0.54;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.76;
                m.sheenColor = new THREE.Color(0xf6f8fc);
              }
            } else if (m.name.includes('Shirts13_03_OliveTwill')) {
              // Structured matte olive cotton twill utility shirt
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.18;
                m.sheenRoughness = 0.84;
                m.sheenColor = new THREE.Color(0x9ca684);
              }
            } else if (m.name.includes('Shirts13_05_BeigeRib')) {
              // Warm oatmeal chunky ribbed-knit long cardigan
              m.envMapIntensity = 0.46;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.90;
                m.sheenColor = new THREE.Color(0xe6d4be);
              }
            } else if (m.name.includes('Shirts13_06_Rose')) {
              // Soft brushed cotton fleece dusty-rose hoodie & ribbed cuffs/hem
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.88;
                m.sheenColor = new THREE.Color(0xf2c6cc);
              }
            } else if (m.name.includes('Shirts13_') && (m.name.includes('Denim') || m.name.includes('Cargo'))) {
              // Authentic matte textured denim jacket, jeans & charcoal cargo twill
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Shirts13_')) {
              // Inner tees, leggings, cords & matte buttons
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.20;
                m.sheenRoughness = 0.84;
              }
            } else if (
              m.name.includes('Jeans14_BrassButton') ||
              m.name.includes('Jeans14_SilverButton') ||
              m.name.includes('Jeans14_CopperRivet')
            ) {
              // Authentic brushed metallic denim shank buttons & copper rivets
              m.envMapIntensity = 1.38;
            } else if (m.name.includes('Jeans14_LeatherPatch')) {
              // Warm matte tan leather waistband brand patch
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.16;
                m.sheenRoughness = 0.78;
              }
            } else if (m.name.includes('Jeans14_WhiteRibTank')) {
              // Crisp white breathable vertical ribbed-knit crop tank top
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.82;
                m.sheenColor = new THREE.Color(0xffffff);
              }
            } else if (m.name.includes('Jeans14_')) {
              // Authentic matte cotton-twill denim (zero artificial plastic shine!)
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Trousers15_GoldButton')) {
              m.envMapIntensity = 1.52;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.10;
            } else if (m.name.includes('Trousers15_PearlButton')) {
              m.envMapIntensity = 1.18;
            } else if (m.name.includes('Trousers15_WhitePoplin') || m.name.includes('Trousers15_WhiteKnit')) {
              // Crisp breathable white poplin shirt & ribbed cotton tank/tee
              m.envMapIntensity = 0.50;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.80;
                m.sheenColor = new THREE.Color(0xffffff);
              }
            } else if (m.name.includes('Trousers15_02_Navy')) {
              // Deep midnight-navy structured suiting twill with refined matte-silk finish
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.70;
                m.sheenColor = new THREE.Color(0x4a6aa0);
              }
            } else if (m.name.includes('Trousers15_03_Palazzo')) {
              // Flowing sage-mint viscose-cotton with soft luminous embroidered hem border
              m.envMapIntensity = 0.62;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.34;
                m.sheenRoughness = 0.68;
                m.sheenColor = new THREE.Color(0xd2f0e0);
              }
            } else if (m.name.includes('Trousers15_04_Cargo') || m.name.includes('Trousers15_05_Jogger')) {
              // Matte rugged olive utility twill & cozy heather-grey brushed fleece
              m.envMapIntensity = 0.42;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.18;
                m.sheenRoughness = 0.90;
              }
            } else if (m.name.includes('Trousers15_')) {
              // Tailored oatmeal formal twill & warm sand draped cotton-linen dhoti pants
              m.envMapIntensity = 0.50;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.22;
                m.sheenRoughness = 0.82;
                m.sheenColor = new THREE.Color(0xf2e6d4);
              }
            } else if (m.name.includes('Skirts16_BrassButton')) {
              // Brushed antique-brass metallic denim placket buttons
              m.envMapIntensity = 1.44;
              m.emissive = new THREE.Color(0x281c08);
              m.emissiveIntensity = 0.08;
            } else if (m.name.includes('Skirts16_WhiteKnit')) {
              // Crisp white fitted sleeveless tank & V-neck top
              m.envMapIntensity = 0.50;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.82;
                m.sheenColor = new THREE.Color(0xffffff);
              }
            } else if (m.name.includes('Skirts16_01_PinkTartan')) {
              // Woven pastel-pink tartan plaid twill holding crisp knife pleats
              m.envMapIntensity = 0.54;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.78;
                m.sheenColor = new THREE.Color(0xf8d4de);
              }
            } else if (m.name.includes('Skirts16_02_IndigoDenim')) {
              // Authentic matte indigo cotton denim twill
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Skirts16_03_BlackSuiting')) {
              // Tailored matte jet-black wool-crepe suiting
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.26;
                m.sheenRoughness = 0.74;
                m.sheenColor = new THREE.Color(0x4a4e58);
              }
            } else if (m.name.includes('Skirts16_04_PowderBlue')) {
              // Soft bouncy powder-blue crepe-jersey circular skater skirt
              m.envMapIntensity = 0.64;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.40;
                m.sheenRoughness = 0.62;
                m.sheenColor = new THREE.Color(0xd2e4ff);
              }
            } else if (m.name.includes('Skirts16_05_FloralTier')) {
              // Airy cream-peach ditsy floral cotton-chiffon tiered maxi skirt
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.76;
                m.sheenColor = new THREE.Color(0xfff0dc);
              }
            } else if (m.name.includes('Skirts16_06_OliveCrepe')) {
              // Flowing earthy olive-green viscose-georgette asymmetrical wrap skirt
              m.envMapIntensity = 0.60;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.36;
                m.sheenRoughness = 0.68;
                m.sheenColor = new THREE.Color(0xb8c296);
              }
            } else if (m.name.includes('Dress17_SilverHardware')) {
              // Brushed metallic silver overall buckles & side shank buttons
              m.envMapIntensity = 1.48;
            } else if (m.name.includes('Dress17_NavyButton')) {
              m.envMapIntensity = 0.92;
            } else if (m.name.includes('Dress17_01_Shirt')) {
              // Crisp sky-blue & white vertical striped cotton poplin
              m.envMapIntensity = 0.54;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.78;
                m.sheenColor = new THREE.Color(0xe6f0fc);
              }
            } else if (m.name.includes('Dress17_02_WrapRose')) {
              // Soft draping dusty-rose floral viscose crepe
              m.envMapIntensity = 0.64;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.38;
                m.sheenRoughness = 0.62;
                m.sheenColor = new THREE.Color(0xf6d0ce);
              }
            } else if (m.name.includes('Dress17_03_ALineMustard')) {
              // Warm mustard-ochre ditsy floral woven cotton
              m.envMapIntensity = 0.54;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.26;
                m.sheenRoughness = 0.76;
                m.sheenColor = new THREE.Color(0xffe6a6);
              }
            } else if (m.name.includes('Dress17_04_SundressCream')) {
              // Airy cream-ivory vintage floral summer cotton
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.74;
                m.sheenColor = new THREE.Color(0xfff6e8);
              }
            } else if (m.name.includes('Dress17_05_SmockOlive')) {
              // Natural matte olive-green slubbed linen-cotton
              m.envMapIntensity = 0.46;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.20;
                m.sheenRoughness = 0.86;
                m.sheenColor = new THREE.Color(0xb4be92);
              }
            } else if (m.name.includes('Dress17_06_WhiteTee')) {
              // Crisp breathable white cotton tee layered under pinafore
              m.envMapIntensity = 0.50;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.22;
                m.sheenRoughness = 0.82;
                m.sheenColor = new THREE.Color(0xffffff);
              }
            } else if (m.name.includes('Dress17_06_Pinafore')) {
              // Authentic matte structured indigo denim twill
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.14;
                m.sheenRoughness = 0.88;
              }
            } else if (m.name.includes('Dress18_01_BodyconBurgundy')) {
              // Deep burgundy vertical ribbed stretch-knit jersey
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.72;
                m.sheenColor = new THREE.Color(0xc46074);
              }
            } else if (m.name.includes('Dress18_02_OffShoulderSlate')) {
              // Soft slate/periwinkle blue woven crepe
              m.envMapIntensity = 0.62;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.36;
                m.sheenRoughness = 0.66;
                m.sheenColor = new THREE.Color(0xbcd2ee);
              }
            } else if (m.name.includes('Dress18_03_OneShoulderEmerald')) {
              // Deep emerald green draped matte-luster crepe-jersey
              m.envMapIntensity = 0.68;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.46;
                m.sheenRoughness = 0.56;
                m.sheenColor = new THREE.Color(0x52a888);
              }
            } else if (m.name.includes('Dress18_04_MermaidBlushLace')) {
              // Textured blush-pink floral guipure lace over satin
              m.envMapIntensity = 0.74;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.48;
                m.sheenRoughness = 0.54;
                m.sheenColor = new THREE.Color(0xffdce0);
              }
            } else if (m.name.includes('Dress18_05_HighLowNavyChiffon')) {
              // Airy semi-sheer midnight navy chiffon/organza high-low layers
              m.envMapIntensity = 0.92;
              m.transparent = true;
              m.opacity = 0.78;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0x6e8ed4);
              }
            } else if (m.name.includes('Dress18_05_HighLowNavyBodice')) {
              // Deep midnight navy crepe bodice, waist bow, and opaque inner mini-lining
              m.envMapIntensity = 0.68;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.40;
                m.sheenRoughness = 0.58;
                m.sheenColor = new THREE.Color(0x5876b8);
              }
            } else if (m.name.includes('Dress18_06_TwoPieceFloral')) {
              // Cream/ivory rose floral woven cotton-viscose two-piece set
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.30;
                m.sheenRoughness = 0.72;
                m.sheenColor = new THREE.Color(0xfff5e8);
              }
            } else if (m.name.includes('Dress19_01_EveningBodice')) {
              // Royal sapphire blue beaded & sequined floral lace bodice
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.50;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0x6e98f2);
              }
            } else if (m.name.includes('Dress19_01_EveningTulle')) {
              // Flowing starry sapphire blue sparkling tulle outer skirt
              m.envMapIntensity = 0.86;
              m.transparent = true;
              m.opacity = 0.86;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.66;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0x7ca6f8);
              }
            } else if (m.name.includes('Dress19_01_EveningLining')) {
              // Opaque royal sapphire blue satin inner skirt lining
              m.envMapIntensity = 0.72;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.44;
                m.sheenRoughness = 0.48;
                m.sheenColor = new THREE.Color(0x4a72cc);
              }
            } else if (m.name.includes('Dress19_02_BurgundySatin')) {
              // Rich burgundy liquid silk-satin slip dress with soft directional sheen
              m.envMapIntensity = 0.82;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.34;
                m.sheenColor = new THREE.Color(0xc84e68);
              }
            } else if (m.name.includes('Dress19_03_BallGown')) {
              // Soft blush pink floral lace & voluminous princess tulle ball gown
              m.envMapIntensity = 0.64;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.48;
                m.sheenRoughness = 0.56;
                m.sheenColor = new THREE.Color(0xffdce0);
              }
            } else if (m.name.includes('Dress19_04_BlackCocktail')) {
              // Sleek jet-black matte-crepe one-shoulder cocktail dress (zero plastic glare!)
              m.envMapIntensity = 0.48;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.32;
                m.sheenRoughness = 0.62;
                m.sheenColor = new THREE.Color(0x464a58);
              }
            } else if (m.name.includes('Dress19_05_EmeraldLace')) {
              // Deep emerald floral guipure lace keyhole bodice
              m.envMapIntensity = 0.78;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.46;
                m.sheenRoughness = 0.52;
                m.sheenColor = new THREE.Color(0x3ea47e);
              }
            } else if (m.name.includes('Dress19_05_EmeraldCapeChiffon')) {
              // Lightweight sheer flowing emerald chiffon outer skirt & floor-length cape sleeves
              m.envMapIntensity = 0.76;
              m.transparent = true;
              m.opacity = 0.78;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0x4ab88e);
              }
            } else if (m.name.includes('Dress19_05_EmeraldLining')) {
              // Opaque emerald satin-crepe inner gown lining
              m.envMapIntensity = 0.66;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.40;
                m.sheenRoughness = 0.52;
                m.sheenColor = new THREE.Color(0x348668);
              }
            } else if (m.name.includes('Dress19_06_CorsetVelvet')) {
              // Structured matte-velvet boned black corset bodice (deep matte velvet response)
              m.envMapIntensity = 0.38;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.78;
                m.sheenColor = new THREE.Color(0x3c3e4a);
              }
            } else if (m.name.includes('Dress19_06_CorsetSatin')) {
              // Lustrous draped jet-black duchesse satin wrap skirt (refined silk sheen, zero plastic!)
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.52;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0x5a6070);
              }
            } else if (m.name.includes('Sp20_01_RoseSequinLace')) {
              m.envMapIntensity = 0.82;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.52;
                m.sheenRoughness = 0.44;
                m.sheenColor = new THREE.Color(0xf6b8c4);
              }
            } else if (m.name.includes('Sp20_02_WineSatin')) {
              m.envMapIntensity = 0.80;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.70;
                m.sheenRoughness = 0.34;
                m.sheenColor = new THREE.Color(0xc84a58);
              }
            } else if (m.name.includes('Sp20_03_PalmLinen') || m.name.includes('Sp20_03_WhiteTop')) {
              m.envMapIntensity = 0.52;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.76;
              }
            } else if (m.name.includes('Sp20_04_')) {
              // Comfort travel cotton twill, ribbed tank & hooded parka (natural matte fabric)
              m.envMapIntensity = 0.46;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.18;
                m.sheenRoughness = 0.82;
              }
            } else if (m.name.includes('Sp20_05_')) {
              // Winter wool overcoat, Glen-check plaid trousers & black ribbed turtleneck
              m.envMapIntensity = 0.44;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.26;
                m.sheenRoughness = 0.84;
              }
            } else if (m.name.includes('Sp20_06_LavCape')) {
              m.envMapIntensity = 0.78;
              m.transparent = true;
              m.opacity = 0.68;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0xdcc8f0);
              }
            } else if (m.name.includes('Sp20_06_')) {
              m.envMapIntensity = 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.56;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0xd8c2ec);
              }
            } else if (m.name.includes('Sports21_04_SilverZip')) {
              m.envMapIntensity = 1.45;
            } else if (m.name.includes('Sports21_06_Wristband')) {
              // Soft matte terry-cloth athletic wristbands
              m.envMapIntensity = 0.36;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.32;
                m.sheenRoughness = 0.90;
              }
            } else if (m.name.includes('Sports21_02_Mauve') || m.name.includes('Sports21_04_Lav')) {
              // Smooth matte-stretch nylon-spandex & athletic tracksuit tricot (never plastic!)
              m.envMapIntensity = 0.46;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.24;
                m.sheenRoughness = 0.74;
              }
            } else if (m.name.includes('Blouse23_GoldPiping') || m.name.includes('Blouse23_GoldButton') || (m.name.includes('Blouse23_') && (m.name.includes('GoldKasavu') || m.name.includes('GoldZari')))) {
              // Authentic burnished metallic gold zari, Kasavu cuffs, piping & shank buttons
              m.envMapIntensity = 1.46;
              m.emissive = new THREE.Color(0x2e1e04);
              m.emissiveIntensity = 0.08;
            } else if (m.name.includes('Blouse23_06_SheerBack')) {
              // Translucent dusty-rose illusion net/mesh back panel
              m.envMapIntensity = 0.86;
              m.transparent = true;
              m.opacity = 0.44;
              m.depthWrite = false;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.42;
                m.sheenColor = new THREE.Color(0xf6ccd0);
              }
            } else if (m.name.includes('Blouse23_06_EmbroideredStrip')) {
              m.envMapIntensity = 1.24;
              m.emissive = new THREE.Color(0x261808);
              m.emissiveIntensity = 0.06;
            } else if (m.name.includes('Blouse23_01_') || m.name.includes('Blouse23_RefCreamSkirt')) {
              // Warm ivory Kerala handloom cotton-silk (soft natural matte-silk sheen)
              m.envMapIntensity = 0.68;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.34;
                m.sheenRoughness = 0.68;
                m.sheenColor = new THREE.Color(0xfff4de);
              }
            } else if (m.name.includes('Blouse23_02_')) {
              // Deep maroon Kanchipuram silk brocade with rich warm sheen
              m.envMapIntensity = 1.06;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0xf29a8c);
              }
            } else if (m.name.includes('Blouse23_03_')) {
              // Deep emerald jacquard brocade silk
              m.envMapIntensity = 1.04;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.64;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0x52c48c);
              }
            } else if (m.name.includes('Blouse23_04_')) {
              // Deep navy blue handloom raw silk
              m.envMapIntensity = 0.88;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.48;
                m.sheenRoughness = 0.52;
                m.sheenColor = new THREE.Color(0x6e8ed4);
              }
            } else if (m.name.includes('Blouse23_05_')) {
              // Earthy olive-moss butti silk
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.54;
                m.sheenRoughness = 0.46;
                m.sheenColor = new THREE.Color(0xd2dc9a);
              }
            } else if (m.name.includes('Blouse23_06_')) {
              // Dusty rose floral brocade silk
              m.envMapIntensity = 1.02;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.62;
                m.sheenRoughness = 0.40;
                m.sheenColor = new THREE.Color(0xffd0d6);
              }
            } else if (m.name.includes('Sports21_')) {
              // Breathable matte athletic polyester knit, micro-mesh, yoga jersey & tennis pique
              m.envMapIntensity = 0.42;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.18;
                m.sheenRoughness = 0.84;
              }
            } else if (m.name.includes('TissuePallu')) {
              m.envMapIntensity = 1.15;
              m.transparent = true;
              m.opacity = 0.88;
              m.depthWrite = true;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.72;
                m.sheenRoughness = 0.36;
                m.sheenColor = new THREE.Color(0xffe8b0);
              }
            } else if (m.name.includes('Tissue')) {
              m.envMapIntensity = 1.12;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.65;
                m.sheenRoughness = 0.38;
                m.sheenColor = new THREE.Color(0xffdfa0);
              }
            } else if (m.name.includes('Kerala03')) {
              // Authentic matte handloom Matta cotton with subtle zari stripes
              m.envMapIntensity = 0.56;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.16;
                m.sheenRoughness = 0.85;
              }
            } else if (m.name.includes('Bridal') || m.name.includes('Kerala02')) {
              // Rich lustrous silk-kasavu sheen + gleaming metallic zari border
              m.envMapIntensity = 0.96;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.56;
                m.sheenRoughness = 0.48;
                m.sheenColor = new THREE.Color(0xfff1d6);
              }
            } else {
              m.envMapIntensity = 0.84;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.38;
                m.sheenRoughness = 0.60;
              }
            }
          }
        }
      }
    });

    // Atomically hide legacy top/bottom/dress meshes only once the batch garment is ready to mount
    for (const [name, mesh] of this.modularMeshes.entries()) {
      if (hideTank) {
        if (name.startsWith('bottom_') || name.startsWith('dress_') || name.startsWith('saree_')) {
          mesh.visible = false;
        }
      } else if (
        name.startsWith('top_') ||
        name.startsWith('dress_') ||
        name.startsWith('saree_') ||
        name.startsWith('bottom_')
      ) {
        mesh.visible = false;
      }
    }

    this.clothingMount.add(mountGroup);
  }

  private async loadFootwearPack(packUrl: string): Promise<THREE.Group> {
    const cached = this.footwearPackCache.get(packUrl);
    if (cached) return cached;
    const inflight = this.footwearPackInFlight.get(packUrl);
    if (inflight) return inflight;
    const promise = this.gltfLoader.loadAsync(packUrl).then((gltf) => {
      this.footwearPackCache.set(packUrl, gltf.scene);
      this.footwearPackInFlight.delete(packUrl);
      return gltf.scene;
    });
    this.footwearPackInFlight.set(packUrl, promise);
    return promise;
  }

  private async applyBatchFootwear(footwearId: string): Promise<void> {
    const reqId = ++this.activeFootwearRequestId;
    const entry = FOOTWEAR_BATCH_BY_ID.get(footwearId);
    if (!entry) {
      this.clearMount(this.footwearMount);
      this.activeFootwearMeta = null;
      return;
    }

    const packScene = await this.loadFootwearPack(entry.packUrl);
    if (reqId !== this.activeFootwearRequestId) return;

    this.clearMount(this.footwearMount);
    const srcNode = packScene.getObjectByName(entry.meshName);
    if (!srcNode) {
      this.activeFootwearMeta = null;
      return;
    }

    const mountGroup = new THREE.Group();
    mountGroup.name = `${entry.meshName}__mount`;
    mountGroup.add(srcNode.clone(true));

    mountGroup.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh && child.skeleton) {
        // Rebind directly to Sishna's live 33-bone SishnaRig skeleton (Foot_L/R & Shin_L/R)
        const liveBones = child.skeleton.bones.map((b) => this.bones.get(b.name) ?? b);
        const inverses = child.skeleton.boneInverses.map((inv) => inv.clone());
        const liveSkeleton = new THREE.Skeleton(liveBones, inverses);
        child.bind(liveSkeleton, child.bindMatrix.clone());
      }
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.side = THREE.DoubleSide;
            if (m.name.includes('FwA_GoldMetal')) {
              m.envMapIntensity = 1.65;
              m.emissive = new THREE.Color(0x3a2604);
              m.emissiveIntensity = 0.12;
            } else if (m.name.includes('FwA_PearlBead')) {
              m.envMapIntensity = 1.25;
              m.emissive = new THREE.Color(0x28241e);
              m.emissiveIntensity = 0.10;
            } else if (m.name.includes('FwA03_CrimsonVelvet') || m.name.includes('FwA05_BridalVelvet')) {
              m.envMapIntensity = 1.15;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.35;
                m.sheenRoughness = 0.45;
                m.sheenColor = new THREE.Color(0xc85862);
              }
            } else if (m.name.includes('FwA06_ChampagneBrocade') || m.name.includes('FwA01_KasavuStrap')) {
              m.envMapIntensity = 1.18;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.32;
                m.sheenRoughness = 0.46;
                m.sheenColor = new THREE.Color(0xffe8b4);
              }
            } else if (m.name.includes('FwA04_Kolhapuri')) {
              m.envMapIntensity = 0.72;
            } else if (m.name.includes('FwB_GoldHardware') || m.name.includes('FwB06_ZipperMetal')) {
              m.envMapIntensity = 1.65;
            } else if (m.name.includes('FwB04_PatentBlushNude')) {
              m.envMapIntensity = 1.45;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.clearcoat = 0.96;
                m.clearcoatRoughness = 0.06;
              }
            } else if (m.name.includes('FwB06_BlackLeather')) {
              m.envMapIntensity = 1.25;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.clearcoat = 0.32;
                m.clearcoatRoughness = 0.22;
              }
            } else {
              m.envMapIntensity = 0.82;
            }
          }
        }
      }
    });

    // Atomically hide legacy built-in sishna.glb shoes once the Batch A pair is ready
    for (const [name, mesh] of this.modularMeshes.entries()) {
      if (name.startsWith('shoes_')) {
        mesh.visible = false;
      }
    }

    this.activeFootwearMeta = entry;
    this.footwearMount.add(mountGroup);
  }

  private async applyDefaultInnerwear(needTop: boolean, needBottom: boolean): Promise<void> {
    const reqId = ++this.activeInnerwearRequestId;
    if (!needTop && !needBottom) {
      this.clearMount(this.innerwearMount);
      return;
    }

    const packUrl = 'assets/models/clothing/default_innerwear.glb';
    const packScene =
      this.clothingPackCache.get(packUrl) ?? (await this.loadClothingPack(packUrl));
    if (reqId !== this.activeInnerwearRequestId) return;

    this.clearMount(this.innerwearMount);
    const mountGroup = new THREE.Group();
    mountGroup.name = 'DefaultInnerwear__mount';

    const names: string[] = [];
    if (needTop) names.push('innerwear_camisole');
    if (needBottom) names.push('innerwear_shorts');

    for (const meshName of names) {
      const src = packScene.getObjectByName(meshName);
      if (!src) continue;
      const clone = src.clone(true);
      clone.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh && child.skeleton) {
          const liveBones = child.skeleton.bones.map((b) => this.bones.get(b.name) ?? b);
          const inverses = child.skeleton.boneInverses.map((inv) => inv.clone());
          const liveSkeleton = new THREE.Skeleton(liveBones, inverses);
          child.bind(liveSkeleton, child.bindMatrix.clone());
        }
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.frustumCulled = false;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.side = THREE.DoubleSide;
              m.envMapIntensity = 0.62;
              if (m instanceof THREE.MeshPhysicalMaterial) {
                m.sheen = 0.28;
                m.sheenRoughness = 0.68;
                m.sheenColor = new THREE.Color(0xffe8e2);
              }
            }
          }
        }
      });
      mountGroup.add(clone);
    }

    this.innerwearMount.add(mountGroup);
  }

  applyWardrobe(wardrobe: WardrobeState): void {
    const hasOuterTop = Boolean(wardrobe.top) && wardrobe.top !== INNERWEAR_DEFAULT_ID;
    const isBatchTop = hasOuterTop && CLOTHING_BATCH_IDS.has(wardrobe.top);
    const topEntry = isBatchTop ? CLOTHING_BATCH_BY_ID.get(wardrobe.top) : undefined;
    const isStandaloneBatchTop = Boolean(
      topEntry &&
        (topEntry.category === 'casual_tops' ||
          topEntry.category === 'fashion_tops' ||
          topEntry.category === 'shirts_outerwear')
    );
    const isBlouseTop = hasOuterTop && ALL_BLOUSE_IDS.has(wardrobe.top);
    const isFullDress =
      hasOuterTop && (FULL_BODY_GARMENTS.has(wardrobe.top) || (isBatchTop && !isStandaloneBatchTop && !isBlouseTop));
    const hasOuterBottom = !isFullDress && Boolean(wardrobe.bottom) && wardrobe.bottom !== INNERWEAR_DEFAULT_ID;
    const isBatchBottom =
      hasOuterBottom &&
      !isBatchTop &&
      (BATCH_BOTTOM_IDS.has(wardrobe.bottom) || CLOTHING_BATCH_BY_ID.get(wardrobe.bottom)?.category === 'pavada');
    const activeBatchId = isBatchTop ? wardrobe.top : isBatchBottom ? wardrobe.bottom : null;
    const batchEntry = activeBatchId ? CLOTHING_BATCH_BY_ID.get(activeBatchId) : undefined;
    const batchReadyNow = Boolean(batchEntry && this.clothingPackCache.has(batchEntry.packUrl));

    const isBarefootChoice = wardrobe.footwear === 'barefoot';
    const isBatchFootwear = FOOTWEAR_BATCH_IDS.has(wardrobe.footwear);
    const fwEntry = isBatchFootwear ? FOOTWEAR_BATCH_BY_ID.get(wardrobe.footwear) : undefined;
    const fwReadyNow = Boolean(fwEntry && this.footwearPackCache.has(fwEntry.packUrl));

    for (const [name, mesh] of this.modularMeshes.entries()) {
      if (name.startsWith('hair_')) {
        // Handled by applyStudioHair below
        continue;
      } else if (name.startsWith('top_') || name.startsWith('dress_') || name.startsWith('saree_')) {
        if (!hasOuterTop) {
          mesh.visible = false;
        } else if (!isBatchTop) {
          mesh.visible = name === wardrobe.top;
        } else if (batchReadyNow) {
          mesh.visible = false;
        }
      } else if (name.startsWith('bottom_')) {
        if (!hasOuterBottom) {
          mesh.visible = false;
        } else if (!isBatchTop && !isBatchBottom) {
          mesh.visible = !isFullDress && name === wardrobe.bottom;
        } else if (batchReadyNow) {
          mesh.visible = false;
        }
      } else if (name.startsWith('shoes_')) {
        if (isBarefootChoice) {
          mesh.visible = false;
        } else if (isBatchFootwear) {
          if (fwReadyNow) mesh.visible = false;
        } else {
          const isBarefootOutfit =
            wardrobe.top === 'sports_21_03_yoga_outfit' ||
            BATCH_22_NIGHTWEAR_LOUNGEWEAR_IDS.has(wardrobe.top);
          mesh.visible = !isBarefootOutfit && name === wardrobe.footwear;
        }
      } else if (name.startsWith('acc_')) {
        mesh.visible = wardrobe.accessories.includes(name);
      }
    }

    if (isBatchFootwear) {
      void this.applyBatchFootwear(wardrobe.footwear);
    } else {
      this.activeFootwearRequestId++;
      this.clearMount(this.footwearMount);
      this.activeFootwearMeta = null;
    }

    if (isBatchTop) {
      const isLegacyBottom = hasOuterBottom && wardrobe.bottom.startsWith('bottom_');
      const isBatchOrPavadaBottom =
        hasOuterBottom &&
        (BATCH_BOTTOM_IDS.has(wardrobe.bottom) ||
          CLOTHING_BATCH_BY_ID.get(wardrobe.bottom)?.category === 'pavada');
      const pairedBottom =
        isBlouseTop && !hasOuterBottom
          ? INNERWEAR_DEFAULT_ID
          : isBlouseTop && (COMPATIBLE_BLOUSE_PAIR_IDS.has(wardrobe.bottom) || isBatchOrPavadaBottom || isLegacyBottom)
            ? wardrobe.bottom
            : isStandaloneBatchTop && !hasOuterBottom
              ? INNERWEAR_DEFAULT_ID
              : isStandaloneBatchTop && (isBatchOrPavadaBottom || isLegacyBottom)
                ? wardrobe.bottom
                : null;
      void this.applyBatchClothing(wardrobe.top, false, pairedBottom);
    } else if (isBatchBottom) {
      void this.applyBatchClothing(wardrobe.bottom, true, null);
    } else {
      this.activeClothingRequestId++;
      this.clearMount(this.clothingMount);
      this.activeClothPhysics = DEFAULT_CLOTH_PHYSICS;
    }

    // Modesty guarantee: Sishna ALWAYS wears default innerwear camisole/shorts whenever an outer top or bottom is missing
    const needInnerTop = !hasOuterTop;
    const needInnerBottom = !isFullDress && !hasOuterBottom;
    void this.applyDefaultInnerwear(needInnerTop, needInnerBottom);

    void this.applyStudioHair(
      wardrobe.hair,
      wardrobe.hairColor ?? 'natural_black',
      wardrobe.hairAccessories ?? []
    );

    void this.applyJewellery(wardrobe.accessories ?? []);

    this.beautyEngine.applyState(wardrobe.beauty ?? DEFAULT_BEAUTY_STATE);
  }

  setMode(mode: AnimationMode): void {
    this.mode = mode;
    if (mode === 'showcase') {
      this.showcasePhase = 'walk_in';
      this.showcaseTimer = 0;
      this.showcaseZ = -0.55;
      this.showcaseRotY = 0;
    } else if (mode !== 'sit') {
      this.showcaseZ = 0;
      this.showcaseRotY = 0;
    }
  }

  private handHoldPose: 'left' | 'right' | 'both' | 'none' = 'none';

  setHandHoldPose(side: 'left' | 'right' | 'both' | 'none'): void {
    this.handHoldPose = side;
  }

  getMode(): AnimationMode {
    return this.mode;
  }

  setMoveSpeed(speed: number): void {
    this.moveSpeed = Math.max(0, speed);
  }

  setDivingHelmetVisible(visible: boolean): void {
    this.divingHelmet.visible = visible;
  }

  setPausedForDrag(paused: boolean): void {
    this.isPausedForDrag = paused;
  }

  setAutoShowcaseEnabled(enabled: boolean): void {
    this.autoShowcaseEnabled = enabled;
  }

  getBoneNames(): string[] {
    return Array.from(this.bones.keys());
  }

  getShowcaseTransform(): { z: number; rotY: number } {
    return { z: this.showcaseZ, rotY: this.showcaseRotY };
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

  update(dt: number): void {
    if (!this.model) return;
    this.time += dt;
    const t = this.time;
    const lerp = Math.min(1, dt * 8.5);

    // 1. Natural breathing
    const breath = Math.sin(t * 2.1);

    // 2. Natural periodic blinking + live 3D facial expressions (smile, happy, surprised, talking)
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.6 + Math.sin(t * 3.7) * 1.1;
      }
    }
    const blinkAmt = Math.sin(this.blinkProgress);
    const lidL = this.bones.get('Eyelid_L');
    const lidR = this.bones.get('Eyelid_R');
    if (lidL && lidR) {
      const restL = this.restPos.get('Eyelid_L')!;
      const restR = this.restPos.get('Eyelid_R')!;
      // Sweep eyelashes cleanly downward in lockstep with expr_blink (zero forward poke or clipping)
      lidL.position.y = restL.y - blinkAmt * 0.0046;
      lidR.position.y = restR.y - blinkAmt * 0.0046;
      lidL.position.z = restL.z + blinkAmt * 0.0006;
      lidR.position.z = restR.z + blinkAmt * 0.0006;
    }
    this.beautyEngine.updateExpressions(dt, t, blinkAmt);

    // Determine effective animation mode
    let activeMode = this.mode;
    let walkingSpeed = 0;

    if (this.mode === 'showcase') {
      if (this.isPausedForDrag || !this.autoShowcaseEnabled) {
        activeMode = 'idle';
      } else {
        this.showcaseTimer += dt;
        switch (this.showcasePhase) {
          case 'walk_in': {
            activeMode = 'walk';
            walkingSpeed = 0.52;
            this.showcaseZ = Math.min(0.55, this.showcaseZ + walkingSpeed * dt);
            this.showcaseRotY = THREE.MathUtils.lerp(this.showcaseRotY, 0, dt * 6);
            if (this.showcaseZ >= 0.54) {
              this.showcasePhase = 'pause_front';
              this.showcaseTimer = 0;
            }
            break;
          }
          case 'pause_front': {
            activeMode = 'idle';
            if (this.showcaseTimer >= 3.2) {
              this.showcasePhase = 'turn_back';
              this.showcaseTimer = 0;
            }
            break;
          }
          case 'turn_back': {
            activeMode = 'turn';
            this.showcaseRotY = Math.min(Math.PI, this.showcaseRotY + 2.1 * dt);
            if (this.showcaseRotY >= Math.PI - 0.02) {
              this.showcaseRotY = Math.PI;
              this.showcasePhase = 'walk_out';
              this.showcaseTimer = 0;
            }
            break;
          }
          case 'walk_out': {
            activeMode = 'walk';
            walkingSpeed = 0.52;
            this.showcaseZ = Math.max(-0.55, this.showcaseZ - walkingSpeed * dt);
            if (this.showcaseZ <= -0.54) {
              this.showcasePhase = 'pause_back';
              this.showcaseTimer = 0;
            }
            break;
          }
          case 'pause_back': {
            activeMode = 'idle';
            if (this.showcaseTimer >= 1.8) {
              this.showcasePhase = 'turn_front';
              this.showcaseTimer = 0;
            }
            break;
          }
          case 'turn_front': {
            activeMode = 'turn';
            this.showcaseRotY = Math.min(Math.PI * 2, this.showcaseRotY + 2.1 * dt);
            if (this.showcaseRotY >= Math.PI * 2 - 0.02) {
              this.showcaseRotY = 0;
              this.showcasePhase = 'walk_in';
              this.showcaseTimer = 0;
            }
            break;
          }
        }
      }
      this.model.position.z = this.showcaseZ;
      this.model.rotation.y = this.showcaseRotY;
    } else if (this.mode === 'turn') {
      this.model.position.z = THREE.MathUtils.lerp(this.model.position.z, 0, lerp);
      if (!this.isPausedForDrag) {
        this.showcaseRotY = (this.showcaseRotY + 1.45 * dt) % (Math.PI * 2);
      }
      this.model.rotation.y = this.showcaseRotY;
    } else if (this.mode !== 'sit' && this.mode !== 'sit_chair') {
      this.model.position.z = THREE.MathUtils.lerp(this.model.position.z, 0, lerp);
      this.showcaseRotY = THREE.MathUtils.lerp(this.showcaseRotY, 0, lerp);
      this.model.rotation.y = this.showcaseRotY;
    } else if (this.mode === 'sit_chair') {
      this.model.position.z = THREE.MathUtils.lerp(this.model.position.z, 0, lerp);
      this.showcaseRotY = THREE.MathUtils.lerp(this.showcaseRotY, 0, lerp);
      this.model.rotation.y = this.showcaseRotY;
    }

    // Ground-contact elevation & natural heel/wedge foot plantarflexion
    const isVehicleOrSwim =
      activeMode === 'sit' ||
      activeMode === 'sit_chair' ||
      activeMode === 'ride_horse' ||
      activeMode === 'drive_car' ||
      activeMode === 'ride_bike' ||
      activeMode === 'ride_moto' ||
      activeMode === 'swim';
    const targetHeelLift = isVehicleOrSwim ? 0 : (this.activeFootwearMeta?.heelLift ?? 0);
    this.currentHeelLift = THREE.MathUtils.lerp(this.currentHeelLift, targetHeelLift, lerp);
    this.model.position.y = this.baseModelY + this.currentHeelLift;
    const footPitch = this.activeFootwearMeta?.footPitch ?? 0;

    // Apply pose per activeMode
    if (activeMode === 'drive_car') {
      // Seated car/buggy/boat helm driving posture: head well inside cabin, hands gripping steering wheel, feet on pedals
      const steerSway = Math.sin(t * 1.4) * 0.04;
      this.setBonePosOffset('Hips', 0, -0.42, 0.02, lerp);
      this.setBoneOffset('Hips', -0.04, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.02 + breath * 0.01, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.02 + breath * 0.012, steerSway * 0.4, 0, lerp);
      this.setBoneOffset('Neck', 0.0, steerSway * 0.6, 0, lerp);
      this.setBoneOffset('Head', -0.02, steerSway, 0, lerp);

      // Legs extended forward cleanly toward floor pedals
      this.setBoneOffset('Thigh_L', -1.36, -0.04, -0.04, lerp);
      this.setBoneOffset('Shin_L', 1.12, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.14 + footPitch * 0.35, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.32, 0.04, 0.04, lerp);
      this.setBoneOffset('Shin_R', 1.04, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.22 + footPitch * 0.35, 0, 0, lerp);

      // Both hands raised forward gripping the steering wheel
      this.setBoneQuatOffset('UpperArm_L', -0.96 + steerSway, 0.0, -0.18, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.78, 0.0, 0.22, lerp);
      this.setBoneQuatOffset('Hand_L', 0.08, 0.0, 0.12, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.36, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.96 - steerSway, 0.0, 0.18, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.78, 0.0, -0.22, lerp);
      this.setBoneQuatOffset('Hand_R', 0.08, 0.0, -0.12, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.36, lerp);
    } else if (activeMode === 'ride_bike') {
      // Active bicycle & tandem cycling posture: hands on handlebars, synchronized circular pedalling!
      const pedalOmega = Math.max(0, this.moveSpeed) * 2.8;
      this.walkPhase += pedalOmega * dt;
      const pL = Math.sin(this.walkPhase);
      const pR = Math.sin(this.walkPhase + Math.PI);
      const isMoving = this.moveSpeed > 0.25;

      this.setBonePosOffset('Hips', 0, -0.30, 0.02, lerp);
      this.setBoneOffset('Hips', 0.18, 0, isMoving ? pL * 0.03 : 0, lerp);
      this.setBoneOffset('Spine', 0.16 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.12 + breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Neck', -0.22, 0, 0, lerp);
      this.setBoneOffset('Head', -0.16, Math.sin(t * 0.5) * 0.04, 0, lerp);

      // Alternating circular pedal strokes
      const hipL = isMoving ? -0.95 - pL * 0.36 : -0.92;
      const kneeL = isMoving ? 1.15 + Math.max(0, pL) * 0.48 : 1.08;
      const hipR = isMoving ? -0.95 - pR * 0.36 : -0.92;
      const kneeR = isMoving ? 1.15 + Math.max(0, pR) * 0.48 : 1.08;

      this.setBoneOffset('Thigh_L', hipL, -0.06, -0.10, lerp);
      this.setBoneOffset('Shin_L', kneeL, 0, 0, lerp);
      this.setBoneOffset('Foot_L', -0.10 + footPitch * 0.25, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', hipR, 0.06, 0.10, lerp);
      this.setBoneOffset('Shin_R', kneeR, 0, 0, lerp);
      this.setBoneOffset('Foot_R', -0.10 + footPitch * 0.25, 0, 0, lerp);

      // Arms reaching forward to grip cruiser/tandem handlebars
      this.setBoneQuatOffset('UpperArm_L', -0.82, 0.0, -0.22, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.52, 0.0, 0.14, lerp);
      this.setBoneQuatOffset('Hand_L', 0.10, 0.0, 0.08, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.38, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.82, 0.0, 0.22, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.52, 0.0, -0.14, lerp);
      this.setBoneQuatOffset('Hand_R', 0.10, 0.0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.38, lerp);
    } else if (activeMode === 'ride_moto') {
      // Motorcycle, Electric Scooter & Jet Ski riding posture: straddling seat, gripping handlebars
      const speedNorm = THREE.MathUtils.clamp(this.moveSpeed / 14, 0, 1);
      const lean = 0.14 + speedNorm * 0.16;
      this.setBonePosOffset('Hips', 0, -0.34, 0.02, lerp);
      this.setBoneOffset('Hips', lean * 0.6, 0, 0, lerp);
      this.setBoneOffset('Spine', lean * 0.8 + breath * 0.01, 0, 0, lerp);
      this.setBoneOffset('Chest', lean * 0.6 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Neck', -lean * 0.7, 0, 0, lerp);
      this.setBoneOffset('Head', -lean * 0.5, Math.sin(t * 0.45) * 0.04, 0, lerp);

      // Straddling tank/hull cleanly with feet on footrests
      this.setBoneOffset('Thigh_L', -1.04, -0.16, -0.24, lerp);
      this.setBoneOffset('Shin_L', 1.24, 0, 0.06, lerp);
      this.setBoneOffset('Foot_L', -0.12 + footPitch * 0.3, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.04, 0.16, 0.24, lerp);
      this.setBoneOffset('Shin_R', 1.24, 0, -0.06, lerp);
      this.setBoneOffset('Foot_R', -0.12 + footPitch * 0.3, 0, 0, lerp);

      // Gripping handlebars & throttle
      this.setBoneQuatOffset('UpperArm_L', -0.92, 0.0, -0.24, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.58, 0.0, 0.16, lerp);
      this.setBoneQuatOffset('Hand_L', 0.12, 0.0, 0.08, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.40, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.92, 0.0, 0.24, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.58, 0.0, -0.16, lerp);
      this.setBoneQuatOffset('Hand_R', 0.12, 0.0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.40, lerp);
    } else if (activeMode === 'swim') {
      // Natural prone surface swimming animation (freestyle / breaststroke arms + flutter kick)
      const swimRate = this.moveSpeed > 0.2 ? 4.8 : 2.2;
      this.walkPhase += swimRate * dt;
      const stroke = Math.sin(this.walkPhase);
      const kick = Math.sin(this.walkPhase * 2.0);
      const bob = Math.sin(t * 2.6) * 0.035;

      this.setBonePosOffset('Hips', 0, -0.52 + bob, 0, lerp);
      this.setBoneOffset('Hips', 1.28, stroke * 0.10, stroke * 0.06, lerp);
      this.setBoneOffset('Spine', -0.12, -stroke * 0.08, 0, lerp);
      this.setBoneOffset('Chest', -0.14, stroke * 0.10, 0, lerp);
      this.setBoneOffset('Neck', -0.45, 0, 0, lerp);
      this.setBoneOffset('Head', -0.48 + Math.sin(t * 1.8) * 0.04, 0, 0, lerp);

      // Flutter kick legs behind body
      this.setBoneOffset('Thigh_L', 0.12 + kick * 0.22, 0, -0.05, lerp);
      this.setBoneOffset('Shin_L', 0.18 + Math.max(0, -kick) * 0.26, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.35, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', 0.12 - kick * 0.22, 0, 0.05, lerp);
      this.setBoneOffset('Shin_R', 0.18 + Math.max(0, kick) * 0.26, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.35, 0, 0, lerp);

      // Alternating swimming arm strokes
      this.setBoneQuatOffset('UpperArm_L', -2.15 + stroke * 0.75, 0, -0.38 - Math.abs(stroke) * 0.22, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.45 - Math.max(0, stroke) * 0.55, 0, 0.12, lerp);
      this.setBoneQuatOffset('Hand_L', 0.12, 0, 0, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.08, lerp);

      this.setBoneQuatOffset('UpperArm_R', -2.15 - stroke * 0.75, 0, 0.38 + Math.abs(stroke) * 0.22, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.45 - Math.max(0, -stroke) * 0.55, 0, -0.12, lerp);
      this.setBoneQuatOffset('Hand_R', 0.12, 0, 0, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.08, lerp);
    } else if (activeMode === 'ride_horse') {
      // Equestrian seated saddle posture: straddling the horse barrel cleanly with zero clipping,
      // upright balanced torso responding to horse gait speed, hands forward holding the reins!
      const speedNorm = THREE.MathUtils.clamp(this.moveSpeed / 6.5, 0, 1);
      const gaitFreq = 3.2 + speedNorm * 6.8;
      const rideBob = Math.sin(t * gaitFreq) * (0.012 + speedNorm * 0.032);
      const rideLean = 0.06 + speedNorm * 0.14 + Math.cos(t * gaitFreq) * speedNorm * 0.04;

      this.setBonePosOffset('Hips', 0, -0.34 + rideBob, 0.01, lerp);
      this.setBoneOffset('Hips', rideLean * 0.45, 0, Math.sin(t * gaitFreq * 0.5) * speedNorm * 0.03, lerp);
      this.setBoneOffset('Spine', rideLean * 0.55 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', rideLean * 0.35 + breath * 0.014, 0, 0, lerp);
      this.setBoneOffset('Neck', -rideLean * 0.45, Math.sin(t * 0.4) * 0.03, 0, lerp);
      this.setBoneOffset('Head', -rideLean * 0.35 + Math.sin(t * 0.8) * 0.015, Math.sin(t * 0.4) * 0.06, 0, lerp);

      // Legs straddling outside the horse's saddle & barrel, knees bent comfortably into stirrups
      this.setBoneOffset('Thigh_L', -0.96, -0.22, -0.38, lerp);
      this.setBoneOffset('Shin_L', 1.12, 0, 0.08, lerp);
      this.setBoneOffset('Foot_L', -0.14 + footPitch * 0.35, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -0.96, 0.22, 0.38, lerp);
      this.setBoneOffset('Shin_R', 1.12, 0, -0.08, lerp);
      this.setBoneOffset('Foot_R', -0.14 + footPitch * 0.35, 0, 0, lerp);

      // Arms forward with elbows bent holding the leather reins gracefully
      const reinBob = Math.sin(t * gaitFreq + 0.6) * (0.02 + speedNorm * 0.04);
      this.setBoneQuatOffset('UpperArm_L', -0.58 + reinBob, 0.0, -0.16, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.96 - reinBob * 0.6, 0.0, 0.24, lerp);
      this.setBoneQuatOffset('Hand_L', 0.08, 0.0, 0.08, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.32, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.58 + reinBob, 0.0, 0.16, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.96 - reinBob * 0.6, 0.0, -0.24, lerp);
      this.setBoneQuatOffset('Hand_R', 0.08, 0.0, -0.08, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.32, lerp);
    } else if (activeMode === 'pet_horse') {
      // Warm gentle reaching & petting/grooming motion beside the horse
      const stroke = Math.sin(t * 4.2);
      this.setBonePosOffset('Hips', 0, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0.04, -0.08, 0, lerp);
      this.setBoneOffset('Spine', 0.07 + breath * 0.015, 0.06, 0, lerp);
      this.setBoneOffset('Chest', 0.05 + breath * 0.02, 0.08, 0, lerp);
      this.setBoneOffset('Neck', 0.02, 0.05, 0.04, lerp);
      this.setBoneOffset('Head', -0.04, 0.08, 0.06, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.95 + stroke * 0.16, 0, 0.18, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.45 + stroke * 0.24, 0, -0.14, lerp);
      this.setBoneQuatOffset('Hand_R', -0.08 + stroke * 0.12, 0, -0.06, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.12, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.24, 0, -0.14, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.48, 0, 0.12, lerp);
      this.setBoneQuatOffset('Hand_L', 0, 0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.14, lerp);

      this.setBoneOffset('Thigh_L', -0.03, -0.03, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.04, 0, 0, lerp);
      this.setBoneOffset('Foot_L', footPitch, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0.03, 0.04, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', footPitch, 0, 0, lerp);
    } else if (activeMode === 'sit_chair') {
      // Realistic seated pose for harbour benches, sofas, café chairs, loungers & boat seats:
      this.setBonePosOffset('Hips', 0, -0.385, 0.02, lerp);
      this.setBoneOffset('Hips', 0.02, 0, 0, lerp);
      this.setBoneOffset('Spine', 0.04 + breath * 0.012, 0, 0, lerp);
      this.setBoneOffset('Chest', 0.02 + breath * 0.014, Math.sin(t * 0.45) * 0.022, 0, lerp);
      this.setBoneOffset('Neck', 0.01, Math.sin(t * 0.35) * 0.04, 0, lerp);
      this.setBoneOffset('Head', -0.02 + Math.sin(t * 0.7) * 0.015, Math.sin(t * 0.35) * 0.08, Math.sin(t * 0.5) * 0.02, lerp);

      this.setBoneOffset('Thigh_L', -1.52, -0.03, -0.025, lerp);
      this.setBoneOffset('Shin_L', 1.48, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.04 + footPitch * 0.45, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.52, 0.03, 0.025, lerp);
      this.setBoneOffset('Shin_R', 1.48, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.04 + footPitch * 0.45, 0, 0, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.46, 0.0, -0.14, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.78, 0.0, 0.22, lerp);
      this.setBoneQuatOffset('Hand_L', 0.12, 0.0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.20 + breath * 0.02, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.46, 0.0, 0.14, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.78, 0.0, -0.22, lerp);
      this.setBoneQuatOffset('Hand_R', 0.12, 0.0, -0.06, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.20 - breath * 0.02, lerp);
    } else if (activeMode === 'sit') {
      this.setBonePosOffset('Hips', 0, -0.775, 0.04, lerp);
      this.setBoneOffset('Hips', -0.06, 0.22, 0.03, lerp);
      this.setBoneOffset('Spine', 0.10 + breath * 0.015, -0.08, -0.03, lerp);
      this.setBoneOffset('Chest', 0.06 + breath * 0.018, -0.08, 0.02, lerp);
      this.setBoneOffset('Neck', 0.03, -0.10, 0.05, lerp);
      this.setBoneOffset('Head', -0.02 + Math.sin(t * 0.8) * 0.018, -0.14 + Math.sin(t * 0.45) * 0.03, 0.08, lerp);

      this.setBoneOffset('Thigh_L', -1.52, -0.08, -0.05, lerp);
      this.setBoneOffset('Shin_L', 1.44, 0, 0, lerp);
      this.setBoneOffset('Foot_L', 0.14 + footPitch * 0.55, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', -1.28, 0.10, 0.05, lerp);
      this.setBoneOffset('Shin_R', 0.90, 0, 0, lerp);
      this.setBoneOffset('Foot_R', 0.22 + footPitch * 0.55, 0, 0, lerp);

      this.setBoneQuatOffset('UpperArm_L', -0.92, 0.0, -0.16, lerp);
      this.setBoneQuatOffset('Forearm_L', -1.82, 0.0, 0.20, lerp);
      this.setBoneQuatOffset('Hand_L', -0.14, 0.0, 0.12, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.22 + breath * 0.03, lerp);

      this.setBoneQuatOffset('UpperArm_R', -0.58, 0.0, 0.16, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.68, 0.0, -0.18, lerp);
      this.setBoneQuatOffset('Hand_R', 0.10, 0.0, 0.0, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.24 - breath * 0.03, lerp);
    } else if (activeMode === 'walk') {
      const effectiveSpeed =
        this.mode === 'showcase'
          ? walkingSpeed
          : this.moveSpeed > 0.02
            ? this.moveSpeed
            : 1.75;
      const strideAmp = THREE.MathUtils.clamp(0.22 + effectiveSpeed * 0.105, 0.22, 0.58);
      const legLen = 0.85;
      const fullStrideDist = 4 * legLen * Math.sin(strideAmp);
      const walkOmega = (effectiveSpeed / Math.max(0.45, fullStrideDist)) * Math.PI * 2;
      this.walkPhase += walkOmega * dt;

      const w = this.walkPhase;
      const s = Math.sin(w);
      const c = Math.cos(w);
      const walkLerp = Math.min(1, dt * 15.0);
      const jogRatio = THREE.MathUtils.clamp((effectiveSpeed - 2.1) / 1.4, 0, 1);
      const bob = Math.abs(c) * (0.012 + strideAmp * 0.032);
      const kneeLift = strideAmp * (1.42 + jogRatio * 0.25);
      const armAmp = strideAmp * (0.82 + jogRatio * 0.25);
      const torsoLean = 0.018 + jogRatio * 0.065;

      this.setBonePosOffset('Hips', s * (0.012 + strideAmp * 0.012), bob - 0.010 - jogRatio * 0.012, 0, walkLerp);
      this.setBoneOffset('Hips', torsoLean * 0.5, -s * (0.045 + strideAmp * 0.06), s * (0.028 + strideAmp * 0.025), walkLerp);
      this.setBoneOffset('Spine', torsoLean, s * (0.035 + strideAmp * 0.045), -s * 0.025, walkLerp);
      this.setBoneOffset('Chest', torsoLean * 0.6 + breath * 0.015, s * (0.04 + strideAmp * 0.05), -s * 0.015, walkLerp);
      this.setBoneOffset('Neck', -torsoLean * 0.5, -s * 0.025, 0, walkLerp);
      this.setBoneOffset('Head', Math.sin(t * 1.1) * 0.015, -s * 0.03 + Math.sin(t * 0.6) * 0.03, 0, walkLerp);

      this.setBoneOffset('Thigh_L', -s * strideAmp, 0, -0.02, walkLerp);
      this.setBoneOffset('Shin_L', Math.max(0, c) * kneeLift + 0.04 + jogRatio * 0.08, 0, 0, walkLerp);
      this.setBoneOffset('Foot_L', -Math.max(0, c) * (0.12 + strideAmp * 0.14) + Math.max(0, -s) * 0.08 + footPitch, 0, 0, walkLerp);

      this.setBoneOffset('Thigh_R', s * strideAmp, 0, 0.02, walkLerp);
      this.setBoneOffset('Shin_R', Math.max(0, -c) * kneeLift + 0.04 + jogRatio * 0.08, 0, 0, walkLerp);
      this.setBoneOffset('Foot_R', -Math.max(0, -c) * (0.12 + strideAmp * 0.14) + Math.max(0, s) * 0.08 + footPitch, 0, 0, walkLerp);

      const elbowBase = -0.18 - jogRatio * 0.42;
      this.setBoneOffset('UpperArm_L', s * armAmp, 0, -0.08, walkLerp);
      this.setBoneOffset('Forearm_L', elbowBase - Math.max(0, -s) * (0.16 + jogRatio * 0.22), 0, 0, walkLerp);
      this.setBoneOffset('Hand_L', -s * 0.06, 0, 0.04, walkLerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.16 + Math.max(0, -s) * 0.08, walkLerp);

      this.setBoneOffset('UpperArm_R', -s * armAmp, 0, 0.08, walkLerp);
      this.setBoneOffset('Forearm_R', elbowBase - Math.max(0, s) * (0.16 + jogRatio * 0.22), 0, 0, walkLerp);
      this.setBoneOffset('Hand_R', s * 0.06, 0, -0.04, walkLerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.16 - Math.max(0, s) * 0.08, walkLerp);
    } else if (activeMode === 'turn') {
      const sw = Math.sin(t * 6.5);
      this.setBonePosOffset('Hips', 0, Math.abs(sw) * 0.012, 0, lerp);
      this.setBoneOffset('Hips', 0, 0.12, 0, lerp);
      this.setBoneOffset('Spine', 0, 0.06, 0, lerp);
      this.setBoneOffset('Chest', breath * 0.02, 0.08, 0, lerp);
      this.setBoneOffset('Head', 0, 0.12, 0, lerp);
      this.setBoneOffset('Thigh_L', -sw * 0.14, 0, -0.02, lerp);
      this.setBoneOffset('Shin_L', Math.max(0, sw) * 0.22, 0, 0, lerp);
      this.setBoneOffset('Foot_L', footPitch, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', sw * 0.14, 0, 0.02, lerp);
      this.setBoneOffset('Shin_R', Math.max(0, -sw) * 0.22, 0, 0, lerp);
      this.setBoneOffset('Foot_R', footPitch, 0, 0, lerp);
      this.setBoneOffset('UpperArm_L', 0.06, 0, -0.12, lerp);
      this.setBoneOffset('Forearm_L', -0.22, 0, 0, lerp);
      this.setBoneOffset('Hand_L', 0, 0, 0.06, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.14, lerp);
      this.setBoneOffset('UpperArm_R', -0.06, 0, 0.12, lerp);
      this.setBoneOffset('Forearm_R', -0.22, 0, 0, lerp);
      this.setBoneOffset('Hand_R', 0, 0, -0.06, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.14, lerp);
    } else if (activeMode === 'dance') {
      const b = t * 4.4;
      const s = Math.sin(b);
      const c = Math.cos(b);
      this.setBonePosOffset('Hips', s * 0.04, Math.abs(c) * 0.03, 0, lerp);
      this.setBoneOffset('Hips', 0, s * 0.14, s * 0.08, lerp);
      this.setBoneOffset('Spine', 0.03, -s * 0.10, -s * 0.05, lerp);
      this.setBoneOffset('Chest', 0.02, s * 0.10, c * 0.04, lerp);
      this.setBoneOffset('Head', Math.sin(b * 0.5) * 0.05, -s * 0.08, c * 0.06, lerp);
      this.setBoneQuatOffset('UpperArm_L', -0.28 + s * 0.18, 0, -0.62 - Math.abs(c) * 0.25, lerp);
      this.setBoneQuatOffset('Forearm_L', -0.68 + c * 0.22, 0, -0.10, lerp);
      this.setBoneQuatOffset('Hand_L', s * 0.14, 0, 0.16 + c * 0.10, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.08 + s * 0.08, lerp);
      this.setBoneQuatOffset('UpperArm_R', -0.28 - s * 0.18, 0, 0.62 + Math.abs(c) * 0.25, lerp);
      this.setBoneQuatOffset('Forearm_R', -0.68 - c * 0.22, 0, 0.10, lerp);
      this.setBoneQuatOffset('Hand_R', -s * 0.14, 0, -0.16 - c * 0.10, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.08 - s * 0.08, lerp);
      this.setBoneOffset('Thigh_L', Math.max(0, s) * -0.22, 0, -0.04, lerp);
      this.setBoneOffset('Shin_L', Math.max(0, s) * 0.30, 0, 0, lerp);
      this.setBoneOffset('Foot_L', footPitch, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', Math.max(0, -s) * -0.22, 0, 0.04, lerp);
      this.setBoneOffset('Shin_R', Math.max(0, -s) * 0.30, 0, 0, lerp);
      this.setBoneOffset('Foot_R', footPitch, 0, 0, lerp);
    } else if (activeMode === 'wave') {
      this.setBonePosOffset('Hips', 0, 0, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.05, 0.02, lerp);
      this.setBoneOffset('Spine', breath * 0.015, 0.04, -0.02, lerp);
      this.setBoneOffset('Chest', breath * 0.02, 0.04, 0, lerp);
      this.setBoneOffset('Head', -0.03, 0.05, -0.06, lerp);
      this.setBoneOffset('UpperArm_L', -0.25, 0, -2.15, lerp);
      this.setBoneOffset('Forearm_L', -0.55, 0, Math.sin(t * 7.5) * 0.42, lerp);
      this.setBoneOffset('Hand_L', 0, 0, Math.sin(t * 7.5) * 0.25, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, -0.08 + Math.sin(t * 7.5) * 0.08, lerp);
      this.setBoneOffset('UpperArm_R', 0.04, 0, 0.10, lerp);
      this.setBoneOffset('Forearm_R', -0.22, 0, 0, lerp);
      this.setBoneOffset('Hand_R', 0, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.18, lerp);
      this.setBoneOffset('Thigh_L', 0, 0, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_L', footPitch, 0, 0, lerp);
      this.setBoneOffset('Thigh_R', 0, 0, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', footPitch, 0, 0, lerp);
    } else {
      const sway = Math.sin(t * 0.9);
      this.setBonePosOffset('Hips', sway * 0.008, breath * 0.004, 0, lerp);
      this.setBoneOffset('Hips', 0, -0.06 + sway * 0.02, 0.025, lerp);
      this.setBoneOffset('Spine', breath * 0.016, 0.04, -0.02, lerp);
      this.setBoneOffset('Chest', breath * 0.022, 0.04, -0.01, lerp);
      this.setBoneOffset('Neck', 0, 0.02, 0.02, lerp);
      this.setBoneOffset('Head', Math.sin(t * 0.7) * 0.025, Math.sin(t * 0.45) * 0.07, Math.cos(t * 0.5) * 0.03, lerp);

      this.setBoneOffset('UpperArm_L', -0.18, 0.10, -0.16, lerp);
      this.setBoneOffset('Forearm_L', -0.82, 0.35, 0.32, lerp);
      this.setBoneOffset('Hand_L', -0.08, 0, 0.08, lerp);
      this.setBoneOffset('Fingers_L', 0, 0, 0.14 + breath * 0.03, lerp);

      this.setBoneOffset('UpperArm_R', 0.03, -0.04, 0.09, lerp);
      this.setBoneOffset('Forearm_R', -0.14, 0, -0.04, lerp);
      this.setBoneOffset('Hand_R', 0, 0, -0.04, lerp);
      this.setBoneOffset('Fingers_R', 0, 0, -0.18 - breath * 0.03, lerp);

      this.setBoneOffset('Thigh_L', -0.03, -0.04, -0.03, lerp);
      this.setBoneOffset('Shin_L', 0.04, 0, 0, lerp);
      this.setBoneOffset('Foot_L', footPitch, 0, 0, lerp);

      this.setBoneOffset('Thigh_R', 0.02, 0.05, 0.03, lerp);
      this.setBoneOffset('Shin_R', 0.02, 0, 0, lerp);
      this.setBoneOffset('Foot_R', footPitch, 0, 0, lerp);
    }

    // ============================================================
    // 3. REAL-TIME SECONDARY-MOTION PHYSICS: HAIR, CLOTH & PALLU
    // ============================================================
    const safeDt = Math.max(0.001, Math.min(dt, 0.04));
    const linVelZ = (this.showcaseZ - this.prevShowcaseZ) / safeDt;
    let dRotY = this.showcaseRotY - this.prevShowcaseRotY;
    if (dRotY > Math.PI) dRotY -= Math.PI * 2;
    if (dRotY < -Math.PI) dRotY += Math.PI * 2;
    const angVelY = dRotY / safeDt;
    this.prevShowcaseZ = this.showcaseZ;
    this.prevShowcaseRotY = this.showcaseRotY;

    const speedMag = Math.max(Math.abs(linVelZ), this.mode === 'walk' || this.mode === 'ride_bike' || this.mode === 'ride_moto' ? this.moveSpeed * 0.45 : 0);
    const breeze = Math.sin(t * 1.45) * 0.034 + Math.sin(t * 2.65 + 0.8) * 0.018;
    const danceBoost = activeMode === 'dance' ? Math.sin(t * 4.4) : 0;
    const walkStride = activeMode === 'walk' ? Math.sin(this.walkPhase) : 0;
    const bounceY =
      activeMode === 'dance'
        ? Math.cos(t * 8.8) * 0.72
        : activeMode === 'walk'
          ? Math.cos(this.walkPhase * 2) * 0.48
          : breath * 0.18;

    // Synchronized hand-holding arm override for Walk Together mode
    if (this.handHoldPose !== 'none') {
      const holdLerp = Math.min(1, safeDt * 12);
      const gentleSwing = activeMode === 'walk' ? Math.sin(this.walkPhase) * 0.08 : Math.sin(t * 1.4) * 0.02;
      if (this.handHoldPose === 'left' || this.handHoldPose === 'both') {
        this.setBoneOffset('UpperArm_L', -0.22 + gentleSwing, 0.08, -0.34, holdLerp);
        this.setBoneOffset('Forearm_L', -0.28, 0, 0.06, holdLerp);
        this.setBoneOffset('Hand_L', 0.05, 0, 0.08, holdLerp);
      }
      if (this.handHoldPose === 'right' || this.handHoldPose === 'both') {
        this.setBoneOffset('UpperArm_R', -0.22 - gentleSwing, -0.08, 0.34, holdLerp);
        this.setBoneOffset('Forearm_R', -0.28, 0, -0.06, holdLerp);
        this.setBoneOffset('Hand_R', 0.05, 0, -0.08, holdLerp);
      }
    }

    this.root.updateMatrixWorld(true);

    const headBone = this.bones.get('Head');
    const headRotY = headBone ? headBone.rotation.y : 0;
    let dHeadRotY = headRotY - this.prevHeadRotY;
    if (dHeadRotY > Math.PI) dHeadRotY -= Math.PI * 2;
    if (dHeadRotY < -Math.PI) dHeadRotY += Math.PI * 2;
    const rawHeadAngVelY = THREE.MathUtils.clamp(dHeadRotY / safeDt, -5.0, 5.0);
    this.prevHeadRotY = headRotY;

    const velSmooth = Math.min(1, safeDt * 12.0);
    this.smoothHeadAngVelY = THREE.MathUtils.lerp(this.smoothHeadAngVelY, rawHeadAngVelY, velSmooth);

    let gravityLocalX = 0;
    let gravityLocalZ = 0;
    if (headBone) {
      headBone.getWorldPosition(this.tmpHeadPos);
      headBone.getWorldQuaternion(this.tmpHeadQuat);
      this.tmpInvHeadQuat.copy(this.tmpHeadQuat).invert();
      this.tmpWorldDown.set(0, -1, 0).applyQuaternion(this.tmpInvHeadQuat);
      gravityLocalX = THREE.MathUtils.clamp(this.tmpWorldDown.x, -0.45, 0.45);
      gravityLocalZ = THREE.MathUtils.clamp(this.tmpWorldDown.z, -0.45, 0.45);

      if (this.hasPrevHeadWorldPos) {
        this.tmpLocalVel
          .subVectors(this.tmpHeadPos, this.prevHeadWorldPos)
          .divideScalar(safeDt)
          .applyQuaternion(this.tmpInvHeadQuat);
        const rawVx = THREE.MathUtils.clamp(this.tmpLocalVel.x, -1.8, 1.8);
        const rawVz = THREE.MathUtils.clamp(this.tmpLocalVel.z, -1.8, 1.8);
        this.smoothHeadLocalVelX = THREE.MathUtils.lerp(this.smoothHeadLocalVelX, rawVx, velSmooth);
        this.smoothHeadLocalVelZ = THREE.MathUtils.lerp(this.smoothHeadLocalVelZ, rawVz, velSmooth);
      }
      this.prevHeadWorldPos.copy(this.tmpHeadPos);
      this.hasPrevHeadWorldPos = true;
    }

    if (this.hairMaterials) {
      const neckBone = this.bones.get('Neck');
      const chestBone = this.bones.get('Chest');
      const spineBone = this.bones.get('Spine');
      const armL = this.bones.get('UpperArm_L');
      const armR = this.bones.get('UpperArm_R');
      const foreL = this.bones.get('Forearm_L');
      const foreR = this.bones.get('Forearm_R');

      if (headBone) {
        const setHeadCol = (idx: number, lx: number, ly: number, lz: number, r: number) => {
          this.tmpColA.set(lx, ly, lz).applyQuaternion(this.tmpHeadQuat).add(this.tmpHeadPos);
          this.hairMaterials!.setBodyCollider(idx, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, r);
        };
        setHeadCol(0, 0.0, 0.150, -0.005, 0.079);
        setHeadCol(1, 0.0, 0.130, 0.025, 0.080);
        setHeadCol(2, 0.029, 0.095, 0.044, 0.059);
        setHeadCol(3, -0.029, 0.095, 0.044, 0.059);
        setHeadCol(4, 0.0, 0.052, 0.030, 0.057);
      }

      if (neckBone && headBone) {
        neckBone.getWorldPosition(this.tmpColA);
        headBone.getWorldPosition(this.tmpColB);
        this.tmpColA.lerp(this.tmpColB, 0.55);
        this.hairMaterials.setBodyCollider(5, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.058);
      }
      if (chestBone && neckBone) {
        chestBone.getWorldPosition(this.tmpColA);
        neckBone.getWorldPosition(this.tmpColB);
        this.tmpColA.lerp(this.tmpColB, 0.48);
        this.hairMaterials.setBodyCollider(6, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.122);
      }
      if (spineBone && chestBone) {
        spineBone.getWorldPosition(this.tmpColA);
        chestBone.getWorldPosition(this.tmpColB);
        this.tmpColA.lerp(this.tmpColB, 0.52);
        this.hairMaterials.setBodyCollider(7, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.114);
      }
      if (armL) {
        armL.getWorldPosition(this.tmpColA);
        this.hairMaterials.setBodyCollider(8, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.082);
        if (foreL) {
          foreL.getWorldPosition(this.tmpColB);
          this.tmpColA.lerp(this.tmpColB, 0.42);
          this.hairMaterials.setBodyCollider(10, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.064);
        }
      }
      if (armR) {
        armR.getWorldPosition(this.tmpColA);
        this.hairMaterials.setBodyCollider(9, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.082);
        if (foreR) {
          foreR.getWorldPosition(this.tmpColB);
          this.tmpColA.lerp(this.tmpColB, 0.42);
          this.hairMaterials.setBodyCollider(11, this.tmpColA.x, this.tmpColA.y, this.tmpColA.z, 0.064);
        }
      }
    }

    const totalYawVel = THREE.MathUtils.clamp(angVelY + this.smoothHeadAngVelY * 1.15, -4.5, 4.5);
    const profile = this.activePhysicsProfile;

    const [stiffP, dampP, stiffS, dampS, pitchScale, swayScale, flowAmp] =
      profile === 'bun'
        ? [58, 13.0, 58, 13.0, 0.0, 0.0, 0.16]
        : profile === 'braid'
          ? [24, 7.6, 22, 7.2, 0.68, 0.76, 0.34]
          : profile === 'ponytail'
            ? [28, 7.2, 24, 6.6, 0.98, 1.05, 1.05]
            : profile === 'short'
              ? [42, 9.8, 40, 9.4, 0.48, 0.54, 0.52]
              : [25, 7.4, 22, 6.8, 0.88, 0.92, 0.96];

    const targetHairPitch =
      (activeMode === 'sit' || activeMode === 'drive_car' ? 0.10 : activeMode === 'swim' ? 0.22 : 0.045)
      + speedMag * 0.17
      + Math.max(0, this.smoothHeadLocalVelZ) * 0.10
      + Math.abs(totalYawVel) * 0.058
      + Math.abs(walkStride) * 0.052
      + (activeMode === 'dance' ? Math.abs(danceBoost) * 0.085 : 0)
      + breath * 0.016
      + Math.max(0, breeze * 1.00);
    const targetHairSway =
      -totalYawVel * 0.16
      - this.smoothHeadLocalVelX * 0.13
      + gravityLocalX * 0.28
      + walkStride * 0.075
      + danceBoost * 0.18
      + breeze * 1.55;

    const hp0 = stepSpring(this.hairPitch, targetHairPitch, stiffP, dampP, safeDt, 0.015, 0.36);
    const hp1 = stepSpring(this.hairPitchMid, hp0 * 0.88 + speedMag * 0.07, Math.max(16, stiffP - 5), Math.max(5.8, dampP - 0.8), safeDt, 0.010, 0.40);
    const hp2 = stepSpring(this.hairPitchTip, hp1 * 0.94 + breeze * 0.68, Math.max(14, stiffP - 8), Math.max(5.2, dampP - 1.2), safeDt, -0.02, 0.42);
    const hs0 = stepSpring(this.hairSway, targetHairSway, stiffS, dampS, safeDt, -0.30, 0.30);
    const hs1 = stepSpring(this.hairSwayTip, hs0 * 1.18 + breeze * 0.95, Math.max(14, stiffS - 6), Math.max(5.2, dampS - 1.0), safeDt, -0.36, 0.36);

    const hfL = stepSpring(this.hairFrontL, 0.022 + Math.max(0, -totalYawVel) * 0.08 + Math.abs(walkStride) * 0.040 + Math.abs(danceBoost) * 0.048 + breeze * 0.72, 36, 8.6, safeDt, 0.0, 0.18);
    const hfR = stepSpring(this.hairFrontR, 0.022 + Math.max(0, totalYawVel) * 0.08 + Math.abs(walkStride) * 0.040 + Math.abs(danceBoost) * 0.048 - breeze * 0.72, 36, 8.6, safeDt, 0.0, 0.18);

    this.setBoneOffset('HairBack', hp0, hs0 * 0.25, hs0 * 0.55, 0.85);
    this.setBoneOffset('HairBack_Mid', hp1 * 0.65, hs0 * 0.20, hs1 * 0.45, 0.85);
    this.setBoneOffset('HairBack_Tip', hp2 * 0.60, hs1 * 0.15, hs1 * 0.50, 0.85);
    this.setBoneOffset('HairFront_L', hfL * 0.45, 0, -hfL * 0.65, 0.85);
    this.setBoneOffset('HairFront_R', hfR * 0.45, 0, hfR * 0.65, 0.85);

    if (this.activeStudioTail) {
      const isFrontBraid =
        this.activeHairId === 'hair_14_thick_loose_side_braid' ||
        this.activeHairId === 'hair_15_two_symmetrical_braids';
      if (isFrontBraid) {
        this.activeStudioTail.rotation.x = THREE.MathUtils.clamp((hp0 - 0.045) * 0.22, -0.04, 0.08);
        this.activeStudioTail.rotation.z = THREE.MathUtils.clamp(hs0 * 0.35, -0.14, 0.14);
      } else if (profile === 'ponytail' || profile === 'braid') {
        const safePitch = Math.max(0.015, hp0 * 0.68 * pitchScale);
        this.activeStudioTail.rotation.x = -safePitch;
        this.activeStudioTail.rotation.z = THREE.MathUtils.clamp(hs0 * 0.65 * swayScale, -0.26, 0.26);
      } else {
        this.activeStudioTail.rotation.set(0, 0, 0);
      }
    }
    if (this.activeStudioFront) {
      this.activeStudioFront.rotation.set(0, 0, 0);
    }

    if (this.hairMaterials) {
      this.hairMaterials.updatePhysicsUniforms(
        t,
        hs1 * swayScale,
        hp2 * pitchScale,
        flowAmp,
        bounceY,
        gravityLocalX,
        gravityLocalZ
      );
    }

    // B) Mode-Aware Cloth Physics & Anti-Clipping Leg/Seat Constraint (Skirt_Front/Back/L/R + Pallu_Trail)
    const thighL = this.bones.get('Thigh_L');
    const thighR = this.bones.get('Thigh_R');
    const restTL = this.restRot.get('Thigh_L');
    const restTR = this.restRot.get('Thigh_R');
    const legFwdL = thighL && restTL ? Math.max(0, -(thighL.rotation.x - restTL.x)) : 0;
    const legFwdR = thighR && restTR ? Math.max(0, -(thighR.rotation.x - restTR.x)) : 0;
    const legBackL = thighL && restTL ? Math.max(0, thighL.rotation.x - restTL.x) : 0;
    const legBackR = thighR && restTR ? Math.max(0, thighR.rotation.x - restTR.x) : 0;

    const maxLegFwd = Math.max(legFwdL, legFwdR);
    const maxLegBack = Math.max(legBackL, legBackR);

    const cp = this.activeClothPhysics;
    const effBreeze = breeze * cp.breezeScale;
    const isSeatedPose = activeMode === 'sit_chair' || activeMode === 'sit' || activeMode === 'drive_car';
    const isStraddlePose = activeMode === 'ride_bike' || activeMode === 'ride_moto' || activeMode === 'ride_horse';
    const isSwimmingPose = activeMode === 'swim';

    let targetSkirtFront = -maxLegFwd * 0.84 - speedMag * 0.07 - Math.max(0, effBreeze) * 0.42;
    let targetSkirtBack = maxLegBack * 0.74 + speedMag * 0.14 + Math.abs(angVelY) * 0.05 + effBreeze * 0.50;
    let targetSkirtL = -0.028 - Math.abs(angVelY) * 0.055 - Math.abs(danceBoost) * 0.075 - Math.max(0, walkStride) * 0.045;
    let targetSkirtR = 0.028 + Math.abs(angVelY) * 0.055 + Math.abs(danceBoost) * 0.075 + Math.max(0, -walkStride) * 0.045;

    if (isSeatedPose) {
      // Settle dress/saree neatly over lap & keep back tucked cleanly inside seat cushion (zero seat/door clipping!)
      targetSkirtFront = -Math.min(1.16, maxLegFwd * 0.78);
      targetSkirtBack = -0.05;
      targetSkirtL = -0.10;
      targetSkirtR = 0.10;
    } else if (isStraddlePose) {
      // Flare side skirt panels gracefully over straddled thighs on bicycles, motorcycles & horses
      targetSkirtFront = -Math.min(1.05, maxLegFwd * 0.80);
      targetSkirtBack = 0.12 + speedMag * 0.06;
      targetSkirtL = -0.24;
      targetSkirtR = 0.24;
    } else if (isSwimmingPose) {
      // Water-compatible streamlined cloth drag with gentle wave undulation
      const wave = Math.sin(t * 4.0) * 0.06;
      targetSkirtFront = -0.06 + wave;
      targetSkirtBack = 0.18 + wave;
      targetSkirtL = -0.08;
      targetSkirtR = 0.08;
    }

    const sf = stepSpring(this.skirtFront, targetSkirtFront, cp.skirtStiffness, cp.skirtDamping, safeDt, -1.20, -0.024);
    const sb = stepSpring(this.skirtBack, targetSkirtBack, cp.skirtStiffness * 0.88, cp.skirtDamping * 0.92, safeDt, -0.12, 0.45);
    const sl = stepSpring(this.skirtL, targetSkirtL, cp.skirtStiffness * 0.82, cp.skirtDamping * 0.88, safeDt, -0.32, -0.020);
    const sr = stepSpring(this.skirtR, targetSkirtR, cp.skirtStiffness * 0.82, cp.skirtDamping * 0.88, safeDt, 0.020, 0.32);

    const safeSkirtFront = isSwimmingPose ? sf : Math.min(sf, -maxLegFwd * 0.76, -0.024);
    const safeSkirtBack = isSeatedPose ? Math.min(sb, 0.02) : Math.max(sb, maxLegBack * 0.68, 0.018);

    this.setBoneOffset('Skirt_Front', safeSkirtFront, 0, isSeatedPose ? 0 : -angVelY * 0.035 + effBreeze * 0.35, 0.86);
    this.setBoneOffset('Skirt_Back', safeSkirtBack, 0, isSeatedPose ? 0 : angVelY * 0.045 + effBreeze * 0.50, 0.86);
    this.setBoneOffset('Skirt_L', 0, 0, sl, 0.86);
    this.setBoneOffset('Skirt_R', 0, 0, sr, 0.86);

    // C) Saree Pallu Hanging Back Tail Physics (kept tidy inside vehicle seats & streamlined while swimming)
    const targetPalluPitch = isSeatedPose
      ? 0.04
      : isSwimmingPose
        ? 0.24 + Math.sin(t * 3.8) * 0.05
        : (0.03 + speedMag * 0.18 + Math.abs(angVelY) * 0.06 + Math.max(0, effBreeze) * 1.2) * cp.palluPitchScale;
    const targetPalluSway = isSeatedPose
      ? 0.0
      : (-angVelY * 0.12 + walkStride * 0.05 + danceBoost * 0.10 + effBreeze * 1.8) * cp.palluSwayScale;
    const pp = stepSpring(this.palluPitch, targetPalluPitch, cp.palluStiffness, cp.palluDamping, safeDt, 0.015, 0.38);
    const ps = stepSpring(this.palluSway, targetPalluSway, cp.palluStiffness * 0.88, cp.palluDamping * 0.92, safeDt, -0.32, 0.32);
    this.setBoneOffset('Pallu_Trail', pp, ps * 0.25, ps * 0.65, 0.88);
  }
}
