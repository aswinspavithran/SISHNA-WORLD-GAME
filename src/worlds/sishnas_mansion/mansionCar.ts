import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MansionMaterials } from './mansionMaterials';
import {
  isInsideSwimmingPoolWater,
  sampleEstateMask,
  sampleMansionTerrainHeight,
  sampleMansionWalkableY,
} from './mansionTerrain';
import type { MansionBoxCollider, MansionCircleCollider } from './mansionTypes';

export interface MansionCarHandle {
  group: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  isDriving: boolean;
  collider: MansionCircleCollider;
  getInteractPosition(): THREE.Vector3;
  getDriverSeatWorldTransform(): { pos: THREE.Vector3; rotY: number };
  getExitPosition(): THREE.Vector3;
  enter(): void;
  exit(): void;
  resetToDriveway(): void;
  update(
    dt: number,
    elapsed: number,
    throttle: number,
    steer: number,
    boxColliders: MansionBoxCollider[],
    circleColliders: MansionCircleCollider[]
  ): void;
}

// Parked gracefully on the Grand Entrance driveway facing north toward the Mansion & roundabout
const HOME_POS = new THREE.Vector3(1.8, 4.2, 55.2);
const HOME_YAW = Math.PI + 0.06;
const CAR_COLLISION_RADIUS = 1.65;
const WHEEL_RADIUS = 0.36;

function createCarShadowDecal(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(2.7, 5.4);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: { uOpacity: { value: 0.56 } },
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
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(vec2(p.x * 1.15, p.y * 0.92));
        float alpha = (1.0 - smoothstep(0.32, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.02, 0.03, 0.06, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.04;
  mesh.renderOrder = 2;
  return mesh;
}

export function createMansionLuxuryCar(mats: MansionMaterials): MansionCarHandle {
  const group = new THREE.Group();
  group.name = 'SishnasLuxurySedan';

  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  const shadowDecal = createCarShadowDecal();
  group.add(shadowDecal);

  // Articulated wheel steering & spinning references
  const frontSteerPivots: THREE.Object3D[] = [];
  const wheelSpinGroups: THREE.Object3D[] = [];

  // Sleek temporary placeholder while GLB resolves (~40ms)
  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.95, 4.8),
    mats.darkIron
  );
  placeholder.position.y = 0.52;
  bodyTiltGroup.add(placeholder);

  const loader = new GLTFLoader();
  loader.load(
    'assets/models/sishnas_mansion/luxury_sedan.glb',
    (gltf) => {
      const root = gltf.scene;
      // Blender +Y (front grille) exports to glTF -Z; rotate 180° around Y so +Z is forward!
      root.rotation.y = Math.PI;
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      // Ground minY = 0 cleanly
      root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(root);
      root.position.y -= b.min.y;

      // Wire articulated wheel pivots (Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR)
      const wheelNames = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'];
      for (const wn of wheelNames) {
        const pivot = root.getObjectByName(wn);
        if (!pivot) continue;
        // Move spinning tire/rim/spokes into a dedicated inner spin group so steering (Y)
        // and rolling spin (X) never gimbal-lock or fight each other!
        const spinGroup = new THREE.Group();
        spinGroup.name = `${wn}_Spin`;
        const children = [...pivot.children];
        for (const ch of children) {
          if (ch.name.includes('Caliper')) continue; // Keep brake caliper stationary when wheel spins!
          pivot.remove(ch);
          spinGroup.add(ch);
        }
        pivot.add(spinGroup);
        wheelSpinGroups.push(spinGroup);
        if (wn === 'Wheel_FL' || wn === 'Wheel_FR') {
          frontSteerPivots.push(pivot);
        }
      }

      bodyTiltGroup.remove(placeholder);
      bodyTiltGroup.add(root);
    },
    undefined,
    () => {
      // Keep placeholder silently if GLB fails
    }
  );

  const startY = sampleMansionTerrainHeight(HOME_POS.x, HOME_POS.z).y;
  const position = new THREE.Vector3(HOME_POS.x, startY, HOME_POS.z);
  let yaw = HOME_YAW;
  let speed = 0;
  let steerAngle = 0;
  let wheelSpinAngle = 0;
  let isDriving = false;
  let smoothPitch = 0;
  let smoothRoll = 0;

  const collider: MansionCircleCollider = {
    id: 'entrance_sedan',
    x: position.x,
    z: position.z,
    radius: 2.15,
  };

  group.position.copy(position);
  group.rotation.y = yaw;

  const isDriveablePoint = (
    nx: number,
    nz: number,
    boxColliders: MansionBoxCollider[],
    circleColliders: MansionCircleCollider[]
  ): boolean => {
    // Keep inside estate landmass (away from cliff edge drops)
    const mask = sampleEstateMask(nx, nz);
    if (mask < 0.12) return false;
    const h = sampleMansionTerrainHeight(nx, nz);
    if (h.isStream) return false;
    if (isInsideSwimmingPoolWater(nx, nz)) return false;
    // Keep outside Main Mansion interior footprint
    if (nx >= -18.5 && nx <= 14.5 && nz >= -21.5 && nz <= -2.2) return false;

    for (let i = 0; i < boxColliders.length; i++) {
      const b = boxColliders[i];
      if (b.enabled === false) continue;
      const cx = Math.max(b.minX, Math.min(nx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - cx;
      const dz = nz - cz;
      if (dx * dx + dz * dz < CAR_COLLISION_RADIUS * CAR_COLLISION_RADIUS) {
        return false;
      }
    }
    for (let i = 0; i < circleColliders.length; i++) {
      const c = circleColliders[i];
      if (c.id === collider.id) continue;
      const dx = nx - c.x;
      const dz = nz - c.z;
      const minD = c.radius + CAR_COLLISION_RADIUS;
      if (dx * dx + dz * dz < minD * minD) {
        return false;
      }
    }
    return true;
  };

  return {
    group,
    position,
    collider,
    get yaw() {
      return yaw;
    },
    get speed() {
      return speed;
    },
    get isDriving() {
      return isDriving;
    },
    getInteractPosition() {
      return new THREE.Vector3(position.x, position.y + 1.0, position.z);
    },
    getDriverSeatWorldTransform() {
      // Positioned cleanly inside the sculpted driver's seat facing forward (+Z local)
      const local = new THREE.Vector3(-0.38, 0.42, 0.05);
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      return {
        pos: position.clone().add(local),
        rotY: yaw,
      };
    },
    getExitPosition() {
      // Try left driver-side door first, then right side, then behind car
      const candidates = [
        new THREE.Vector3(-2.15, 0, 0.0),
        new THREE.Vector3(2.15, 0, 0.0),
        new THREE.Vector3(0.0, 0, -3.2),
      ];
      for (const offset of candidates) {
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        const ex = position.x + offset.x;
        const ez = position.z + offset.z;
        const wy = sampleMansionWalkableY(ex, ez);
        if (wy !== null) {
          return new THREE.Vector3(ex, wy, ez);
        }
      }
      return new THREE.Vector3(position.x - 2.0, position.y, position.z);
    },
    enter() {
      isDriving = true;
      speed = 0;
    },
    exit() {
      isDriving = false;
      speed = 0;
      steerAngle = 0;
      collider.x = position.x;
      collider.z = position.z;
    },
    resetToDriveway() {
      const y = sampleMansionTerrainHeight(HOME_POS.x, HOME_POS.z).y;
      position.set(HOME_POS.x, y, HOME_POS.z);
      yaw = HOME_YAW;
      speed = 0;
      steerAngle = 0;
      isDriving = false;
      collider.x = position.x;
      collider.z = position.z;
      group.position.copy(position);
      group.rotation.set(0, yaw, 0);
    },
    update(dt, _elapsed, throttle, steer, boxColliders, circleColliders) {
      const clampedDt = Math.min(dt, 0.05);
      let accelPitch = 0;
      let turnRoll = 0;

      if (isDriving) {
        const maxFwd = 17.5;
        const maxRev = -7.0;
        if (throttle > 0.05) {
          const target = maxFwd * throttle;
          const rate = speed < 0 ? 18.0 : 9.5;
          speed = THREE.MathUtils.lerp(speed, target, Math.min(1, clampedDt * (rate / 10)));
          accelPitch = -0.025 * throttle;
        } else if (throttle < -0.05) {
          const target = maxRev * Math.abs(throttle);
          const rate = speed > 0 ? 22.0 : 8.5;
          speed = THREE.MathUtils.lerp(speed, target, Math.min(1, clampedDt * (rate / 10)));
          accelPitch = 0.03 * Math.abs(throttle);
        } else {
          speed = THREE.MathUtils.lerp(speed, 0, Math.min(1, clampedDt * 2.8));
          if (Math.abs(speed) < 0.05) speed = 0;
        }

        // Smooth front-wheel steering angle (radians)
        const targetSteer = -steer * 0.48;
        steerAngle = THREE.MathUtils.lerp(steerAngle, targetSteer, Math.min(1, clampedDt * 10));

        // Ackermann yaw rotation proportional to speed
        if (Math.abs(speed) > 0.08) {
          const speedRatio = Math.min(1.0, Math.abs(speed) / 4.0);
          const dir = speed >= 0 ? 1 : -1;
          yaw += steerAngle * 2.45 * speedRatio * dir * clampedDt;
          turnRoll = -steerAngle * Math.min(1.0, Math.abs(speed) / 14.0) * 0.075 * dir;
        }

        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const candX = position.x + fwdX * speed * clampedDt;
        const candZ = position.z + fwdZ * speed * clampedDt;

        // Check front & rear bumper clearance
        const frontOk = isDriveablePoint(
          candX + fwdX * 1.45,
          candZ + fwdZ * 1.45,
          boxColliders,
          circleColliders
        );
        const rearOk = isDriveablePoint(
          candX - fwdX * 1.35,
          candZ - fwdZ * 1.35,
          boxColliders,
          circleColliders
        );
        const midOk = isDriveablePoint(candX, candZ, boxColliders, circleColliders);

        if (frontOk && rearOk && midOk) {
          position.x = candX;
          position.z = candZ;
        } else {
          // Gentle bumper stop & slight slide along unobstructed axis
          const xOnlyOk = isDriveablePoint(candX, position.z, boxColliders, circleColliders);
          const zOnlyOk = isDriveablePoint(position.x, candZ, boxColliders, circleColliders);
          if (xOnlyOk) {
            position.x = candX;
            speed *= 0.65;
          } else if (zOnlyOk) {
            position.z = candZ;
            speed *= 0.65;
          } else {
            speed *= -0.18;
          }
        }

        // Spin wheels proportionally to linear travel
        wheelSpinAngle += (speed * clampedDt) / WHEEL_RADIUS;
      } else {
        speed = THREE.MathUtils.lerp(speed, 0, Math.min(1, clampedDt * 5));
        steerAngle = THREE.MathUtils.lerp(steerAngle, 0, Math.min(1, clampedDt * 6));
      }

      // Align car height & slope pitch/roll cleanly to terrain beneath wheels
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const hCenter = sampleMansionTerrainHeight(position.x, position.z).y;
      const hFront = sampleMansionTerrainHeight(position.x + fwdX * 1.45, position.z + fwdZ * 1.45).y;
      const hRear = sampleMansionTerrainHeight(position.x - fwdX * 1.45, position.z - fwdZ * 1.45).y;
      const hLeft = sampleMansionTerrainHeight(position.x - rightX * 0.9, position.z - rightZ * 0.9).y;
      const hRight = sampleMansionTerrainHeight(position.x + rightX * 0.9, position.z + rightZ * 0.9).y;

      position.y = Math.max(hCenter, (hFront + hRear) * 0.5);
      const slopePitch = -Math.atan2(hFront - hRear, 2.9);
      const slopeRoll = Math.atan2(hRight - hLeft, 1.8);

      smoothPitch = THREE.MathUtils.lerp(smoothPitch, slopePitch + accelPitch, Math.min(1, clampedDt * 10));
      smoothRoll = THREE.MathUtils.lerp(smoothRoll, slopeRoll + turnRoll, Math.min(1, clampedDt * 10));

      group.position.copy(position);
      group.rotation.y = yaw;
      bodyTiltGroup.rotation.set(smoothPitch, 0, smoothRoll);

      // Update dynamic collider position when parked
      collider.x = position.x;
      collider.z = position.z;

      // Apply articulated steering to front wheels & rolling spin to all 4 wheels
      for (const p of frontSteerPivots) {
        p.rotation.y = steerAngle;
      }
      for (const w of wheelSpinGroups) {
        // Because root is rotated 180 deg, spinning forward around local X is -wheelSpinAngle
        w.rotation.x = -wheelSpinAngle;
      }
    },
  };
}
