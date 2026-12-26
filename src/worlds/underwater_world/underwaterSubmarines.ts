import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sampleSeabedHeight } from './underwaterTerrain';
import type { UnderwaterInteractable } from './underwaterTypes';

export interface SubVehicleInstance {
  id: string;
  label: string;
  kind: 'passenger_submarine' | 'travel_pod';
  root: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  verticalSpeed: number;
  homePos: THREE.Vector3;
  homeYaw: number;
  interactable: UnderwaterInteractable;
}

export interface UnderwaterSubmarinesHandle {
  group: THREE.Group;
  vehicles: SubVehicleInstance[];
  getById(id: string): SubVehicleInstance | undefined;
  updatePiloted(
    sub: SubVehicleInstance,
    dt: number,
    throttle: number,
    steer: number,
    verticalInput: number
  ): void;
  updateAutopilotDive(
    sub: SubVehicleInstance,
    dt: number,
    targetPos: THREE.Vector3
  ): boolean; // returns true when arrived
  updateIdle(elapsed: number, activeSubId: string | null): void;
}

function addHeadlightBeam(parent: THREE.Group, zOffset: number, scale: number): void {
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x9cf8ff,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 6.2 * scale, 14, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.9 * scale, zOffset + 3.2 * scale);
  parent.add(beam);
}

/**
 * Loads realistic Blender .glb Passenger Submarines and Compact Travel Pods
 * moored at Location 07 (Above-Water Island Port) and Location 01 (Underwater Arrival Station).
 * Supports smooth underwater inertia, banking, depth control, and seabed collision clamping.
 */
export function buildUnderwaterSubmarines(
  interactables: UnderwaterInteractable[]
): UnderwaterSubmarinesHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterSubmarinesGroup';
  const vehicles: SubVehicleInstance[] = [];
  const gltfLoader = new GLTFLoader();

  const specs: Array<{
    id: string;
    label: string;
    kind: 'passenger_submarine' | 'travel_pod';
    url: string;
    scale: number;
    pos: [number, number, number];
    yaw: number;
    interactPos: [number, number, number];
  }> = [
    {
      id: 'sub_island_explorer',
      label: 'Nautilus-I Passenger Submarine',
      kind: 'passenger_submarine',
      url: 'assets/models/underwater_world/passenger_submarine.glb',
      scale: 0.92,
      pos: [-41.5, -0.45, 58.0],
      yaw: -Math.PI * 0.72,
      interactPos: [-39.0, 0.85, 57.0],
    },
    {
      id: 'pod_island_shuttle',
      label: 'AquaPod-II Compact Travel Pod',
      kind: 'travel_pod',
      url: 'assets/models/underwater_world/travel_pod.glb',
      scale: 0.96,
      pos: [-28.0, -0.35, 70.0],
      yaw: Math.PI,
      interactPos: [-28.0, 0.85, 66.5],
    },
    {
      id: 'sub_arrival_cruiser',
      label: 'DeepStar-III Reef Submarine',
      kind: 'passenger_submarine',
      url: 'assets/models/underwater_world/passenger_submarine.glb',
      scale: 0.92,
      pos: [-60.5, -12.6, 41.0],
      yaw: Math.PI * 0.45,
      interactPos: [-62.0, -13.0, 39.5],
    },
  ];

  for (const s of specs) {
    const root = new THREE.Group();
    root.position.set(...s.pos);
    root.rotation.y = s.yaw;
    group.add(root);

    addHeadlightBeam(root, s.kind === 'passenger_submarine' ? 3.8 : 1.5, s.scale);

    gltfLoader.load(
      s.url,
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(s.scale);
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        root.add(model);
      },
      undefined,
      (err) => console.warn(`Submarine GLB load failed (${s.url}):`, err)
    );

    const interactable: UnderwaterInteractable = {
      id: `board_${s.id}`,
      kind: s.kind === 'passenger_submarine' ? 'board_submarine' : 'board_pod',
      label: s.label,
      actionVerb: 'Board & Pilot',
      position: new THREE.Vector3(...s.interactPos),
      radius: 4.8,
      vehicleId: s.id,
    };
    interactables.push(interactable);

    vehicles.push({
      id: s.id,
      label: s.label,
      kind: s.kind,
      root,
      position: new THREE.Vector3(...s.pos),
      yaw: s.yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      verticalSpeed: 0,
      homePos: new THREE.Vector3(...s.pos),
      homeYaw: s.yaw,
      interactable,
    });
  }

  return {
    group,
    vehicles,

    getById(id: string) {
      return vehicles.find((v) => v.id === id);
    },

    updatePiloted(sub, dt, throttle, steer, verticalInput) {
      const maxForward = sub.kind === 'passenger_submarine' ? 14.5 : 17.0;
      const maxReverse = -6.5;
      const targetSpeed = throttle >= 0 ? throttle * maxForward : throttle * Math.abs(maxReverse);
      // Smooth underwater hydrodynamic inertia
      sub.speed = THREE.MathUtils.lerp(sub.speed, targetSpeed, Math.min(1, dt * 2.4));

      const turnRate = (0.95 + Math.min(1, Math.abs(sub.speed) / 8) * 0.45) * dt;
      sub.yaw -= steer * turnRate;

      const targetVert = verticalInput * 5.8;
      sub.verticalSpeed = THREE.MathUtils.lerp(sub.verticalSpeed, targetVert, Math.min(1, dt * 2.8));

      // Compute next position
      const fwdX = Math.sin(sub.yaw);
      const fwdZ = Math.cos(sub.yaw);
      let nx = THREE.MathUtils.clamp(sub.position.x + fwdX * sub.speed * dt, -88, 90);
      let nz = THREE.MathUtils.clamp(sub.position.z + fwdZ * sub.speed * dt, -62, 68);
      let ny = THREE.MathUtils.clamp(sub.position.y + sub.verticalSpeed * dt, -20.5, -0.35);

      // Avoid colliding into the above-water island core (-28, 54)
      const dIsland = Math.hypot(nx + 28, nz - 54);
      if (dIsland < 16.5 && ny > -5.0) {
        const pushAngle = Math.atan2(nz - 54, nx + 28);
        nx = -28 + Math.cos(pushAngle) * 16.5;
        nz = 54 + Math.sin(pushAngle) * 16.5;
      }

      // Maintain safe clearance above seabed terrain
      const seabedY = sampleSeabedHeight(nx, nz);
      if (ny < seabedY + 1.45) {
        ny = seabedY + 1.45;
        if (sub.verticalSpeed < 0) sub.verticalSpeed = 0;
      }

      sub.position.set(nx, ny, nz);

      // Smooth banking & dive pitch
      const targetRoll = THREE.MathUtils.clamp(-steer * 0.24 * Math.min(1, Math.abs(sub.speed) / 5 + 0.35), -0.28, 0.28);
      const targetPitch = THREE.MathUtils.clamp(-sub.verticalSpeed * 0.045, -0.26, 0.26);
      sub.roll = THREE.MathUtils.lerp(sub.roll, targetRoll, Math.min(1, dt * 3.5));
      sub.pitch = THREE.MathUtils.lerp(sub.pitch, targetPitch, Math.min(1, dt * 3.5));

      sub.root.position.copy(sub.position);
      sub.root.rotation.order = 'YXZ';
      sub.root.rotation.set(sub.pitch, sub.yaw, sub.roll);
      sub.interactable.position.copy(sub.position);
    },

    updateAutopilotDive(sub, dt, targetPos): boolean {
      const toTarget = targetPos.clone().sub(sub.position);
      const dist = toTarget.length();
      if (dist < 2.2) {
        sub.speed = 0;
        sub.verticalSpeed = 0;
        sub.pitch = THREE.MathUtils.lerp(sub.pitch, 0, Math.min(1, dt * 4));
        sub.roll = THREE.MathUtils.lerp(sub.roll, 0, Math.min(1, dt * 4));
        sub.root.rotation.set(sub.pitch, sub.yaw, sub.roll);
        return true;
      }
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      let diff = desiredYaw - sub.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      sub.yaw += diff * Math.min(1, dt * 2.8);

      const moveSpeed = Math.min(13.5, Math.max(4.5, dist * 0.65));
      sub.speed = THREE.MathUtils.lerp(sub.speed, moveSpeed, Math.min(1, dt * 2.5));
      const step = toTarget.normalize().multiplyScalar(sub.speed * dt);
      sub.position.add(step);

      // Keep safe seabed clearance during dive
      const floorY = sampleSeabedHeight(sub.position.x, sub.position.z);
      if (sub.position.y < floorY + 1.5) sub.position.y = floorY + 1.5;

      sub.pitch = THREE.MathUtils.lerp(sub.pitch, THREE.MathUtils.clamp(-step.y * 1.8, -0.28, 0.28), Math.min(1, dt * 3.5));
      sub.roll = THREE.MathUtils.lerp(sub.roll, THREE.MathUtils.clamp(-diff * 0.3, -0.22, 0.22), Math.min(1, dt * 3.5));

      sub.root.position.copy(sub.position);
      sub.root.rotation.order = 'YXZ';
      sub.root.rotation.set(sub.pitch, sub.yaw, sub.roll);
      sub.interactable.position.copy(sub.position);
      return false;
    },

    updateIdle(elapsed, activeSubId) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.id === activeSubId) continue;
        // Gentle buoyant bobbing at dock
        v.root.position.y = v.position.y + Math.sin(elapsed * 1.4 + i * 1.7) * 0.12;
        v.root.rotation.z = Math.sin(elapsed * 0.9 + i) * 0.025;
      }
    },
  };
}
