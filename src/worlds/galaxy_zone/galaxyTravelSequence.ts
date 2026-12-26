import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { SishnaAvatar } from '../../sishnaAvatar';
import type { GalaxyDestinationId, SpacecraftTravelStage } from './galaxyTypes';

export interface TravelCallbacks {
  onSwapToDestinationWorld(destId: GalaxyDestinationId | null): void;
  onTravelComplete(destId: GalaxyDestinationId | null): void;
}

export interface SpacecraftTravelController {
  group: THREE.Group;
  spacecraftMesh: THREE.Group;
  isActive(): boolean;
  getStage(): SpacecraftTravelStage;
  getTargetName(): string;
  getTargetId(): GalaxyDestinationId | null;
  isReturningToGalaxy(): boolean;
  getProgress(): number;
  getWelcomeBanner(): string;
  parkAt(pos: THREE.Vector3, rotY?: number): void;
  startTravel(
    targetId: GalaxyDestinationId | null,
    targetName: string,
    startPadPos: THREE.Vector3,
    landingPadPos: THREE.Vector3
  ): boolean;
  skipToArrival(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  dispose(): void;
}

/**
 * Fallback procedural spacecraft geometry shown instantly while personal_spacecraft.glb loads.
 */
function createFallbackSpacecraft(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xdce6f5, metalness: 0.65, roughness: 0.25 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1a568a,
    emissive: 0x145080,
    emissiveIntensity: 0.45,
    roughness: 0.1,
    metalness: 0.2,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x62f2ff,
    emissive: 0x3ce4ff,
    emissiveIntensity: 2.2,
  });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.2, 10), hullMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 1.0;
  body.scale.set(1.0, 1.0, 0.52);
  g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), canopyMat);
  canopy.scale.set(0.9, 0.55, 1.8);
  canopy.position.set(0, 1.35, 0.6);
  g.add(canopy);
  const wings = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 1.8), hullMat);
  wings.position.set(0, 0.9, -0.8);
  g.add(wings);
  const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 12), glowMat);
  thr.rotation.x = Math.PI / 2;
  thr.position.set(0, 0.9, -2.5);
  g.add(thr);
  return g;
}

export function createSpacecraftTravelController(callbacks: TravelCallbacks): SpacecraftTravelController {
  const group = new THREE.Group();
  group.name = 'GalaxySpacecraftTravelRig';

  const spacecraftMesh = new THREE.Group();
  spacecraftMesh.name = 'PersonalSpacecraftRoot';
  const fallback = createFallbackSpacecraft();
  spacecraftMesh.add(fallback);
  group.add(spacecraftMesh);

  // Thruster exhaust cones (scaled up during takeoff, acceleration & hyperspace)
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0x5eeeff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plumeGroup = new THREE.Group();
  for (const [px, py, pz, r] of [
    [0, 0.85, 3.4, 0.42],
    [-1.18, 0.90, 3.1, 0.28],
    [1.18, 0.90, 3.1, 0.28],
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 3.2, 12, 1, true), plumeMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(px, py, pz);
    plumeGroup.add(cone);
  }
  spacecraftMesh.add(plumeGroup);

  // Load hero Blender GLB personal_spacecraft.glb asynchronously
  const gltfLoader = new GLTFLoader();
  gltfLoader.load(
    'assets/models/galaxy_zone/personal_spacecraft.glb',
    (gltf) => {
      const model = gltf.scene;
      // Rotate so nose points along -Z (forward) or +Z consistently
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      spacecraftMesh.remove(fallback);
      spacecraftMesh.add(model);
    },
    undefined,
    () => {
      // Keep fallback cleanly if model unavailable
    }
  );

  // ==================== HYPERSPACE / LIGHT-SPEED TUNNEL & STAR STREAKS ====================
  const warpGroup = new THREE.Group();
  warpGroup.visible = false;

  const warpTunnelMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float ang = vUv.x * 6.283185;
        float zFlow = fract(vUv.y * 4.0 - uTime * 3.8);
        float streak1 = pow(sin(ang * 18.0 + sin(vUv.y * 12.0 - uTime * 5.0)) * 0.5 + 0.5, 5.0);
        float streak2 = pow(cos(ang * 32.0 - vUv.y * 24.0 + uTime * 9.0) * 0.5 + 0.5, 7.0);
        float band = smoothstep(0.0, 0.25, zFlow) * (1.0 - smoothstep(0.75, 1.0, zFlow));
        vec3 colBlue = vec3(0.24, 0.72, 1.0);
        vec3 colViolet = vec3(0.68, 0.34, 1.0);
        vec3 colWhite = vec3(0.95, 0.98, 1.0);
        vec3 col = mix(colViolet, colBlue, sin(ang * 4.0 + uTime * 2.0) * 0.5 + 0.5);
        col = mix(col, colWhite, streak2 * 0.85);
        float edgeFade = sin(vUv.y * 3.14159);
        float alpha = (streak1 * 0.55 + streak2 * 0.75 + band * 0.25) * edgeFade * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const tunnelGeo = new THREE.CylinderGeometry(16, 16, 130, 32, 1, true);
  tunnelGeo.rotateX(Math.PI / 2);
  const tunnelMesh = new THREE.Mesh(tunnelGeo, warpTunnelMat);
  warpGroup.add(tunnelMesh);

  // Elongated luminous star streaks rushing past the spacecraft
  const streakCount = 260;
  const streakGeo = new THREE.BoxGeometry(0.08, 0.08, 9.5);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xc2f4ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
  const streakData: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < streakCount; i++) {
    const a = (i / streakCount) * Math.PI * 2 * 7.3;
    const r = 4.2 + (i % 11) * 1.15;
    const z = -60 + (i / streakCount) * 120;
    streakData.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z,
      speed: 75 + (i % 7) * 18,
      len: 0.6 + (i % 4) * 0.45,
    });
  }
  warpGroup.add(streakInst);
  group.add(warpGroup);

  // ==================== RUNTIME TRAVEL STATE ====================
  let active = false;
  let travelTimer = 0;
  const TOTAL_DURATION = 9.8;
  let stage: SpacecraftTravelStage = 'idle';
  let targetId: GalaxyDestinationId | null = null;
  let targetName = '';
  let swappedWorld = false;
  let welcomeBanner = '';
  const startPad = new THREE.Vector3();
  const landPad = new THREE.Vector3();
  const baseFov = 45;

  const computeStage = (t: number): SpacecraftTravelStage => {
    if (t < 0.85) return 'confirm';
    if (t < 2.0) return 'boarding';
    if (t < 3.3) return 'takeoff';
    if (t < 4.5) return 'acceleration';
    if (t < 6.7) return 'lightspeed';
    if (t < 8.0) return 'approach';
    if (t < 9.0) return 'arrival';
    return 'welcome';
  };

  const parkAt = (pos: THREE.Vector3, rotY = 0) => {
    spacecraftMesh.position.copy(pos);
    spacecraftMesh.rotation.set(0, rotY, 0);
    plumeMat.opacity = 0;
    warpGroup.visible = false;
  };

  return {
    group,
    spacecraftMesh,
    isActive: () => active,
    getStage: () => stage,
    getTargetName: () => targetName,
    getTargetId: () => targetId,
    isReturningToGalaxy: () => active && targetId === null,
    getProgress: () => (active ? Math.min(1, travelTimer / TOTAL_DURATION) : 0),
    getWelcomeBanner: () => welcomeBanner,
    parkAt,
    startTravel(nextTargetId, nextTargetName, startPadPos, landingPadPos) {
      if (active) return false;
      active = true;
      travelTimer = 0;
      stage = 'confirm';
      targetId = nextTargetId;
      targetName = nextTargetName;
      swappedWorld = false;
      welcomeBanner = '';
      startPad.copy(startPadPos);
      landPad.copy(landingPadPos);
      parkAt(startPad, 0);
      return true;
    },
    skipToArrival() {
      if (!active) return;
      if (!swappedWorld) {
        swappedWorld = true;
        callbacks.onSwapToDestinationWorld(targetId);
      }
      travelTimer = TOTAL_DURATION;
    },
    update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera) {
      if (!active) return;

      travelTimer += dt;
      stage = computeStage(travelTimer);

      // Swap world right in the middle of light-speed hyperspace so there is NEVER an empty scene!
      if (!swappedWorld && travelTimer >= 5.6) {
        swappedWorld = true;
        callbacks.onSwapToDestinationWorld(targetId);
      }

      if (stage === 'confirm') {
        const p = travelTimer / 0.85;
        spacecraftMesh.position.copy(startPad);
        spacecraftMesh.rotation.set(0, 0, 0);
        plumeMat.opacity = p * 0.25;
        warpGroup.visible = false;
        avatar.root.visible = true;
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        camera.position.set(startPad.x + 7.5 - p * 1.2, startPad.y + 4.0, startPad.z + 9.5);
        camera.lookAt(startPad.x, startPad.y + 1.4, startPad.z);
      } else if (stage === 'boarding') {
        const p = (travelTimer - 0.85) / 1.15;
        // Sishna walks smoothly toward the spacecraft boarding hatch and enters
        const startPos = new THREE.Vector3(startPad.x + 3.6, startPad.y, startPad.z + 2.8);
        avatar.root.position.lerpVectors(startPos, startPad, Math.min(1, p * 1.25));
        avatar.root.rotation.y = Math.atan2(startPad.x - startPos.x, startPad.z - startPos.z);
        avatar.setMode(p < 0.78 ? 'walk' : 'idle');
        avatar.root.visible = p < 0.82;
        plumeMat.opacity = 0.25 + p * 0.5;
        plumeGroup.scale.set(1, 1, 0.5 + p * 0.7);
        camera.position.set(startPad.x + 6.4, startPad.y + 3.2, startPad.z + 7.4);
        camera.lookAt(startPad.x, startPad.y + 1.3, startPad.z);
      } else if (stage === 'takeoff') {
        const p = (travelTimer - 2.0) / 1.3;
        const ease = p * p * (3 - 2 * p);
        avatar.root.visible = false;
        spacecraftMesh.position.set(startPad.x, startPad.y + ease * 14.0, startPad.z - ease * 18.0);
        spacecraftMesh.rotation.set(ease * 0.28, 0, Math.sin(p * Math.PI) * 0.14);
        plumeMat.opacity = 0.88;
        plumeGroup.scale.set(1, 1, 1.2 + ease * 1.4);
        camera.position.set(
          spacecraftMesh.position.x + 7.2,
          spacecraftMesh.position.y + 2.6,
          spacecraftMesh.position.z + 11.5
        );
        camera.lookAt(spacecraftMesh.position);
      } else if (stage === 'acceleration') {
        const p = (travelTimer - 3.3) / 1.2;
        const ease = p * p;
        avatar.root.visible = false;
        spacecraftMesh.position.set(startPad.x, startPad.y + 14 + ease * 12, startPad.z - 18 - ease * 58);
        spacecraftMesh.rotation.set(0.18 * (1 - p), 0, 0);
        plumeMat.opacity = 0.96;
        plumeGroup.scale.set(1.15, 1.15, 2.4 + p * 2.5);
        warpGroup.visible = true;
        warpGroup.position.copy(spacecraftMesh.position);
        warpTunnelMat.uniforms.uTime.value = elapsed;
        warpTunnelMat.uniforms.uIntensity.value = p * 0.65;
        streakMat.opacity = p * 0.85;
        for (let i = 0; i < streakCount; i++) {
          const sd = streakData[i];
          sd.z += dt * sd.speed * (0.4 + p * 1.4);
          if (sd.z > 60) sd.z -= 120;
          dummy.position.set(sd.x, sd.y, sd.z);
          dummy.scale.set(1, 1, sd.len * (0.35 + p * 1.6));
          dummy.updateMatrix();
          streakInst.setMatrixAt(i, dummy.matrix);
        }
        streakInst.instanceMatrix.needsUpdate = true;

        camera.fov = baseFov + p * 20;
        camera.updateProjectionMatrix();
        camera.position.set(
          spacecraftMesh.position.x + Math.sin(elapsed * 28) * 0.08 * p,
          spacecraftMesh.position.y + 2.2 + Math.cos(elapsed * 24) * 0.06 * p,
          spacecraftMesh.position.z + 10.2
        );
        camera.lookAt(spacecraftMesh.position.x, spacecraftMesh.position.y + 0.6, spacecraftMesh.position.z - 22);
      } else if (stage === 'lightspeed') {
        const p = (travelTimer - 4.5) / 2.2;
        avatar.root.visible = false;
        spacecraftMesh.position.set(0, 68, 0);
        spacecraftMesh.rotation.set(
          Math.sin(elapsed * 4.2) * 0.04,
          0,
          Math.sin(elapsed * 2.6) * 0.16
        );
        plumeMat.opacity = 1.0;
        plumeGroup.scale.set(1.3, 1.3, 4.8 + Math.sin(elapsed * 32) * 0.5);
        warpGroup.visible = true;
        warpGroup.position.copy(spacecraftMesh.position);
        warpTunnelMat.uniforms.uTime.value = elapsed;
        warpTunnelMat.uniforms.uIntensity.value = 0.96;
        streakMat.opacity = 0.96;

        for (let i = 0; i < streakCount; i++) {
          const sd = streakData[i];
          sd.z += dt * sd.speed * 2.4;
          if (sd.z > 60) sd.z -= 120;
          dummy.position.set(sd.x, sd.y, sd.z);
          dummy.scale.set(1.15, 1.15, sd.len * 2.8);
          dummy.updateMatrix();
          streakInst.setMatrixAt(i, dummy.matrix);
        }
        streakInst.instanceMatrix.needsUpdate = true;

        camera.fov = baseFov + 22 + Math.sin(p * Math.PI) * 5;
        camera.updateProjectionMatrix();
        camera.position.set(
          spacecraftMesh.position.x + Math.sin(elapsed * 35) * 0.14,
          spacecraftMesh.position.y + 2.1 + Math.cos(elapsed * 31) * 0.1,
          spacecraftMesh.position.z + 9.4
        );
        camera.lookAt(spacecraftMesh.position.x, spacecraftMesh.position.y + 0.5, spacecraftMesh.position.z - 30);
      } else if (stage === 'approach') {
        const p = (travelTimer - 6.7) / 1.3;
        const ease = 1 - Math.pow(1 - p, 3);
        avatar.root.visible = false;
        warpGroup.visible = p < 0.3;
        warpTunnelMat.uniforms.uIntensity.value = Math.max(0, (1 - p * 3.5) * 0.8);
        streakMat.opacity = Math.max(0, 1 - p * 3.5);

        spacecraftMesh.position.set(
          landPad.x,
          landPad.y + THREE.MathUtils.lerp(28, 5.2, ease),
          landPad.z + THREE.MathUtils.lerp(56, 8.0, ease)
        );
        spacecraftMesh.rotation.set(THREE.MathUtils.lerp(-0.22, -0.05, ease), 0, 0);
        plumeMat.opacity = THREE.MathUtils.lerp(0.95, 0.45, ease);
        plumeGroup.scale.set(1, 1, THREE.MathUtils.lerp(2.4, 0.8, ease));

        camera.fov = THREE.MathUtils.lerp(baseFov + 18, baseFov, ease);
        camera.updateProjectionMatrix();
        camera.position.set(
          spacecraftMesh.position.x + 8.5,
          spacecraftMesh.position.y + 4.4,
          spacecraftMesh.position.z + 12.5
        );
        camera.lookAt(landPad.x, landPad.y + 1.8, landPad.z);
      } else if (stage === 'arrival') {
        const p = (travelTimer - 8.0) / 1.0;
        const ease = 1 - Math.pow(1 - p, 2);
        avatar.root.visible = false;
        warpGroup.visible = false;
        spacecraftMesh.position.set(
          landPad.x,
          landPad.y + THREE.MathUtils.lerp(5.2, 0.0, ease),
          landPad.z + THREE.MathUtils.lerp(8.0, 0.0, ease)
        );
        spacecraftMesh.rotation.set(THREE.MathUtils.lerp(-0.05, 0, ease), 0, 0);
        plumeMat.opacity = (1 - ease) * 0.45;
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        camera.position.set(landPad.x + 7.2, landPad.y + 3.6, landPad.z + 9.2);
        camera.lookAt(landPad.x, landPad.y + 1.2, landPad.z);
      } else {
        // Stage 8: Welcome! Sishna steps out at the destination's main entrance
        const p = Math.min(1, (travelTimer - 9.0) / 0.8);
        warpGroup.visible = false;
        plumeMat.opacity = 0;
        spacecraftMesh.position.copy(landPad);
        spacecraftMesh.rotation.set(0, 0, 0);
        avatar.root.visible = true;
        avatar.setMode('idle');
        welcomeBanner = targetId === null ? 'WELCOME BACK TO GALAXY ZONE' : `WELCOME TO ${targetName.toUpperCase()}`;
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        camera.position.set(
          avatar.root.position.x + THREE.MathUtils.lerp(5.5, 0, p),
          avatar.root.position.y + THREE.MathUtils.lerp(3.4, 2.7, p),
          avatar.root.position.z + THREE.MathUtils.lerp(8.8, 7.2, p)
        );
        camera.lookAt(avatar.root.position.x, avatar.root.position.y + 1.35, avatar.root.position.z);
      }

      if (travelTimer >= TOTAL_DURATION) {
        active = false;
        stage = 'idle';
        warpGroup.visible = false;
        plumeMat.opacity = 0;
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        avatar.root.visible = true;
        const finishedId = targetId;
        callbacks.onTravelComplete(finishedId);
      }
    },
    dispose() {
      warpTunnelMat.dispose();
      tunnelGeo.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      plumeMat.dispose();
    },
  };
}
