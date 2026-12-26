import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MansionMaterials } from './mansionMaterials';
import { isNavigableOceanWater } from './mansionTerrain';

export interface MansionYachtHandle {
  group: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  isAboard: boolean;
  isNearDock(): boolean;
  getBoardPromptPosition(): THREE.Vector3;
  getSeatWorldTransform(): { pos: THREE.Vector3; rotY: number };
  getDisembarkPosition(): THREE.Vector3;
  board(): void;
  disembark(): void;
  returnToDock(): void;
  update(dt: number, elapsed: number, throttle: number, steer: number): void;
}

const DOCK_MOOR_POS = new THREE.Vector3(-61.8, 0.15, 44.8);
const DOCK_MOOR_YAW = -Math.PI * 0.85; // Moored cleanly parallel to finger pier facing SW ocean
const DOCK_DISEMBARK_POS = new THREE.Vector3(-54.5, 1.32, 43.2);

function buildProceduralFallbackYacht(mats: MansionMaterials): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.35, 10.6), mats.warmMarble);
  hull.position.y = 0.68;
  hull.castShadow = true;
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 9.4), mats.teakWood);
  deck.position.y = 1.4;
  g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 4.4), mats.ivoryStucco);
  cabin.position.set(0, 2.02, -0.4);
  cabin.castShadow = true;
  g.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.65, 3.8), mats.tintedGlass);
  glass.position.set(0, 2.1, 0.1);
  g.add(glass);
  return g;
}

export function createMansionPersonalYacht(mats: MansionMaterials): MansionYachtHandle {
  const group = new THREE.Group();
  group.name = 'SishnasPersonalYacht';

  const modelRoot = new THREE.Group();
  group.add(modelRoot);

  // Immediate fallback while GLB loads
  const fallback = buildProceduralFallbackYacht(mats);
  modelRoot.add(fallback);

  // Load sculpted Blender GLB
  const loader = new GLTFLoader();
  loader.load(
    'assets/models/sishnas_mansion/personal_yacht.glb',
    (gltf) => {
      const root = gltf.scene;
      // Blender +Y (pointed bow) exports to glTF -Z; rotate 180° around Y so +Z is forward!
      root.rotation.y = Math.PI;
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      // Normalize scale & ground minY = 0
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.z > 0.1 ? 12.2 / Math.max(size.x, size.z) : 1.0;
      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(root);
      root.position.y -= box2.min.y;
      modelRoot.clear();
      modelRoot.add(root);
    },
    undefined,
    () => {
      // Keep procedural fallback silently if GLB fails
    }
  );

  // Animated wake spray ribbon behind stern (-Z)
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 8.2), wakeMat);
  wakeMesh.rotation.x = -Math.PI / 2;
  wakeMesh.position.set(0, 0.12, -8.5);
  group.add(wakeMesh);

  const position = DOCK_MOOR_POS.clone();
  let yaw = DOCK_MOOR_YAW;
  let speed = 0;
  let isAboard = false;

  group.position.copy(position);
  group.rotation.y = yaw;

  const isNearDock = () => position.distanceTo(DOCK_MOOR_POS) < 15.0;

  return {
    group,
    position,
    get yaw() {
      return yaw;
    },
    get speed() {
      return speed;
    },
    get isAboard() {
      return isAboard;
    },
    isNearDock,
    getBoardPromptPosition() {
      return new THREE.Vector3(-55.8, 1.8, 43.2);
    },
    getSeatWorldTransform() {
      // Sishna sits comfortably at the flybridge captain's helm seat facing forward (+Z)
      const local = new THREE.Vector3(0, 2.95, -0.35);
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      return {
        pos: position.clone().add(local),
        rotY: yaw,
      };
    },
    getDisembarkPosition() {
      return DOCK_DISEMBARK_POS.clone();
    },
    board() {
      isAboard = true;
      speed = 0;
    },
    disembark() {
      isAboard = false;
      speed = 0;
      // Snap cleanly back to mooring if near dock
      if (isNearDock()) {
        position.copy(DOCK_MOOR_POS);
        yaw = DOCK_MOOR_YAW;
      }
    },
    returnToDock() {
      position.copy(DOCK_MOOR_POS);
      yaw = DOCK_MOOR_YAW;
      speed = 0;
      group.position.copy(position);
      group.rotation.y = yaw;
    },
    update(dt: number, elapsed: number, throttle: number, steer: number) {
      if (isAboard) {
        const accel = throttle > 0 ? 11.5 : throttle < 0 ? 7.5 : 0;
        const targetSpeed = throttle > 0 ? 18.0 : throttle < 0 ? -6.5 : 0;
        if (Math.abs(throttle) > 0.05) {
          speed = THREE.MathUtils.lerp(speed, targetSpeed, Math.min(1, dt * (accel / 12)));
        } else {
          speed = THREE.MathUtils.lerp(speed, 0, Math.min(1, dt * 1.8));
        }

        const turnFactor = Math.max(0.35, Math.min(1.0, Math.abs(speed) / 6.0));
        const turnDir = speed >= -0.2 ? 1 : -1;
        yaw -= steer * 1.15 * turnFactor * turnDir * dt;

        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const nextX = position.x + fwdX * speed * dt;
        const nextZ = position.z + fwdZ * speed * dt;

        // Check bow & stern clearance against island cliffs and harbour dock
        const bowClear = isNavigableOceanWater(nextX + fwdX * 5.2, nextZ + fwdZ * 5.2);
        const midClear = isNavigableOceanWater(nextX, nextZ);
        const sternClear = isNavigableOceanWater(nextX - fwdX * 4.8, nextZ - fwdZ * 4.8);

        if (bowClear && midClear && sternClear) {
          position.x = nextX;
          position.z = nextZ;
        } else {
          // Gentle bounce/slide damping against cliffs/dock
          speed *= -0.22;
        }
      } else {
        speed = 0;
      }

      // Realistic gentle ocean wave bobbing & roll
      const bob = Math.sin(elapsed * 1.55) * 0.14;
      const pitch = Math.sin(elapsed * 1.25 + 0.8) * 0.018 + (speed / 18) * -0.035;
      const roll = Math.cos(elapsed * 1.1) * 0.025 + steer * (speed / 18) * 0.08;

      group.position.set(position.x, position.y + bob, position.z);
      group.rotation.set(pitch, yaw, roll);

      const wakeAlpha = clamp01(Math.abs(speed) / 14.0) * 0.62;
      wakeMat.opacity = wakeAlpha;
      wakeMesh.scale.set(1 + wakeAlpha * 0.4, 0.6 + wakeAlpha * 1.1, 1);
    },
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
