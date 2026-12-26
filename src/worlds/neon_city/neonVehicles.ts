import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addNeonSignBoard } from './neonMaterials';

const gltfLoader = new GLTFLoader();

let supercarPromise: Promise<THREE.Group> | null = null;
let yachtPromise: Promise<THREE.Group> | null = null;
let airshipPromise: Promise<THREE.Group> | null = null;

function loadGlbCached(url: string, cacheRef: 'car' | 'yacht' | 'airship'): Promise<THREE.Group> {
  if (cacheRef === 'car' && supercarPromise) return supercarPromise;
  if (cacheRef === 'yacht' && yachtPromise) return yachtPromise;
  if (cacheRef === 'airship' && airshipPromise) return airshipPromise;

  const p = new Promise<THREE.Group>((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        // Blender +Y exports to GLTF -Z; rotate 180deg around Y so +Z is forward!
        root.rotation.y = Math.PI;
        resolve(root);
      },
      undefined,
      (err) => reject(err)
    );
  });

  if (cacheRef === 'car') supercarPromise = p;
  if (cacheRef === 'yacht') yachtPromise = p;
  if (cacheRef === 'airship') airshipPromise = p;
  return p;
}

export interface PlayableSupercar {
  id: string;
  label: string;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  homePos: THREE.Vector3;
  homeYaw: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  isRaceTrackCar?: boolean;
}

/**
 * Creates a hyper-realistic drivable (or showroom display) futuristic sports car
 * backed by the sculpted Blender asset `assets/models/neon_city/neon_supercar.glb`.
 */
export function spawnNeonSupercarMesh(
  paintHex: number,
  accentHex: number,
  interactId?: string,
  scale = 1.0
): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
} {
  const wrapper = new THREE.Group();
  wrapper.scale.setScalar(scale);

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];

  // Lightweight sleek placeholder while GLB resolves (~50ms)
  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.7, 4.5),
    new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.25, metalness: 0.78 })
  );
  placeholder.position.y = 0.52;
  if (interactId) placeholder.userData.neonInteractId = interactId;
  wrapper.add(placeholder);

  loadGlbCached('assets/models/neon_city/neon_supercar.glb', 'car')
    .then((template) => {
      wrapper.remove(placeholder);
      const clone = template.clone(true);

      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (interactId) m.userData.neonInteractId = interactId;
          m.castShadow = false;
          m.receiveShadow = true;

          if (m.material && !Array.isArray(m.material)) {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat.name === 'CarPaint') {
              const paintClone = mat.clone();
              paintClone.color.setHex(paintHex);
              m.material = paintClone;
            } else if (mat.name === 'NeonAccent') {
              const accClone = mat.clone();
              accClone.color.setHex(accentHex);
              accClone.emissive.setHex(accentHex);
              accClone.emissiveIntensity = 1.85;
              m.material = accClone;
            }
          }
        }
      });

      // Extract articulated wheel pivots (Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR)
      const wheelNames = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'];
      for (const wn of wheelNames) {
        const pivot = clone.getObjectByName(wn);
        if (!pivot) continue;
        // Wrap spinning children inside a steer pivot if front wheel
        if (wn === 'Wheel_FL' || wn === 'Wheel_FR') {
          frontWheelPivots.push(pivot);
        }
        for (const child of pivot.children) {
          wheels.push(child);
        }
      }

      wrapper.add(clone);
    })
    .catch(() => {
      // Keep placeholder if GLB fails
    });

  return { group: wrapper, wheels, frontWheelPivots };
}

/**
 * Creates a hyper-realistic multi-deck luxury yacht / harbour ship
 * backed by `assets/models/neon_city/neon_luxury_yacht.glb`.
 */
export function spawnNeonLuxuryYachtMesh(
  scale = 1.0,
  accentHex = 0x2ae8ff,
  interactId?: string
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.scale.setScalar(scale);

  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.8, 10.5),
    new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.25, metalness: 0.3 })
  );
  placeholder.position.y = 1.0;
  if (interactId) placeholder.userData.neonInteractId = interactId;
  wrapper.add(placeholder);

  loadGlbCached('assets/models/neon_city/neon_luxury_yacht.glb', 'yacht')
    .then((template) => {
      wrapper.remove(placeholder);
      const clone = template.clone(true);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (interactId) m.userData.neonInteractId = interactId;
          m.receiveShadow = true;
          if (m.material && !Array.isArray(m.material)) {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat.name === 'YachtNeonCyan') {
              const c = mat.clone();
              c.color.setHex(accentHex);
              c.emissive.setHex(accentHex);
              c.emissiveIntensity = 1.8;
              m.material = c;
            }
          }
        }
      });
      wrapper.add(clone);
    })
    .catch(() => {
      // Keep placeholder
    });

  return wrapper;
}

/**
 * Creates the iconic animated NEON CITY Airship / Blimp floating above the skyline,
 * backed by `assets/models/neon_city/neon_airship.glb` + crisp glowing `NEON CITY` LED panels.
 */
export function spawnNeonAirshipMesh(scale = 1.35): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.scale.setScalar(scale);

  // Add glowing side LED signs ("NEON CITY") matching the Master Map blimp
  addNeonSignBoard(
    wrapper,
    3.52,
    4.5,
    0.4,
    7.4,
    1.7,
    Math.PI * 0.5,
    'NEON CITY',
    '#14104e',
    '#48e6ff',
    '#ffffff',
    'SISHNA-WORLD'
  );
  addNeonSignBoard(
    wrapper,
    -3.52,
    4.5,
    0.4,
    7.4,
    1.7,
    -Math.PI * 0.5,
    'NEON CITY',
    '#14104e',
    '#ff64d8',
    '#ffffff',
    'SISHNA-WORLD'
  );

  loadGlbCached('assets/models/neon_city/neon_airship.glb', 'airship')
    .then((template) => {
      const clone = template.clone(true);
      wrapper.add(clone);
    })
    .catch(() => {
      // Fallback envelope if GLB fails
      const env = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 20, 12),
        new THREE.MeshStandardMaterial({ color: 0x1a2866, roughness: 0.3, metalness: 0.55 })
      );
      env.scale.set(1, 0.95, 2.8);
      env.position.y = 4.5;
      wrapper.add(env);
    });

  return wrapper;
}
