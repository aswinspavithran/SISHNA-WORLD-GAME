import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface UnderwaterMarineLifeHandle {
  group: THREE.Group;
  update(dt: number, elapsed: number, avoidPos: THREE.Vector3): void;
}

interface SwimmingOrbitAgent {
  root: THREE.Group;
  centerX: number;
  centerY: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  bankFactor: number;
  kind: 'whale' | 'turtle' | 'manta' | 'angler';
}

interface JellyfishAgent {
  root: THREE.Group;
  bell: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  driftSpeed: number;
}

interface FishSchool {
  mesh: THREE.InstancedMesh;
  count: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phases: Float32Array;
  offsets: Float32Array;
}

/**
 * Builds a translucent bioluminescent jellyfish with bell dome and trailing tentacles.
 */
function createJellyfish(colorHex: number, scale: number): { root: THREE.Group; bell: THREE.Mesh } {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bellMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.56,
    roughness: 0.15,
    clearcoat: 0.8,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    bellMat
  );
  root.add(bell);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  core.position.y = 0.28;
  root.add(core);

  const tentacleMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.42;
    const len = 1.65 + (i % 3) * 0.55;
    const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, len, 5), tentacleMat);
    tent.position.set(Math.cos(a) * r, -len * 0.45, Math.sin(a) * r);
    root.add(tent);
  }
  return { root, bell };
}

/**
 * Builds a contoured 3D tropical fish geometry (streamlined body + tail fin + dorsal fin)
 * for high-performance GPU InstancedMesh schooling across reef habitats.
 */
function createTropicalFishGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  // Streamlined diamond-fusiform 3D fish with forked tail
  const verts = new Float32Array([
    // Nose (+Z) to mid-body
    0, 0, 0.42,   -0.09, 0.12, 0.12,   0.09, 0.12, 0.12,
    0, 0, 0.42,    0.09, 0.12, 0.12,   0.09,-0.10, 0.12,
    0, 0, 0.42,    0.09,-0.10, 0.12,  -0.09,-0.10, 0.12,
    0, 0, 0.42,   -0.09,-0.10, 0.12,  -0.09, 0.12, 0.12,
    // Mid-body to tail peduncle (-Z)
    -0.09, 0.12, 0.12,   0, 0, -0.32,   0.09, 0.12, 0.12,
     0.09, 0.12, 0.12,   0, 0, -0.32,   0.09,-0.10, 0.12,
     0.09,-0.10, 0.12,   0, 0, -0.32,  -0.09,-0.10, 0.12,
    -0.09,-0.10, 0.12,   0, 0, -0.32,  -0.09, 0.12, 0.12,
    // Forked vertical tail fin
    0, 0, -0.28,   0, 0.22, -0.52,   0, -0.22, -0.52,
    // Dorsal fin
    0, 0.11, 0.14,  0, 0.25, -0.04,   0, 0.08, -0.18,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildUnderwaterMarineLife(): UnderwaterMarineLifeHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterMarineLife';

  const gltfLoader = new GLTFLoader();
  const orbitAgents: SwimmingOrbitAgent[] = [];
  const jellies: JellyfishAgent[] = [];
  const fishSchools: FishSchool[] = [];

  // 1. Load Sculpted Realistic 3D Marine Creatures (.glb) by Habitat
  const loadCreatureOrbit = (
    url: string,
    scale: number,
    spec: Omit<SwimmingOrbitAgent, 'root'>
  ) => {
    const anchor = new THREE.Group();
    anchor.position.set(spec.centerX, spec.centerY, spec.centerZ);
    group.add(anchor);
    orbitAgents.push({ root: anchor, ...spec });

    gltfLoader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(scale);
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = false;
            obj.receiveShadow = false;
          }
        });
        anchor.add(model);
      },
      undefined,
      (err) => console.warn(`Marine life GLB load failed (${url}):`, err)
    );
  };

  // Whales: Open sunlit water above Marine Life Sanctuary & Pearl Palace
  loadCreatureOrbit('assets/models/underwater_world/whale.glb', 1.35, {
    centerX: 46,
    centerY: -4.2,
    centerZ: -36,
    radiusX: 24,
    radiusZ: 15,
    speed: 0.14,
    phase: 0.4,
    bobAmp: 0.85,
    bobFreq: 0.42,
    bankFactor: 0.16,
    kind: 'whale',
  });
  loadCreatureOrbit('assets/models/underwater_world/whale.glb', 1.05, {
    centerX: -10,
    centerY: -3.6,
    centerZ: -44,
    radiusX: 28,
    radiusZ: 12,
    speed: 0.12,
    phase: 3.1,
    bobAmp: 0.72,
    bobFreq: 0.36,
    bankFactor: 0.14,
    kind: 'whale',
  });

  // Sea Turtles: Marine Life Sanctuary, Coral Kingdom & Coral Garden
  const turtleSpecs: Array<[number, number, number, number, number, number]> = [
    [52, -9.2, -32, 10.5, 7.5, 0.28],
    [58, -8.5, -26, 8.5, 9.2, 0.32],
    [-54, -7.8, -38, 11.0, 8.0, 0.26],
    [8, -10.8, 24, 12.0, 9.0, 0.30],
  ];
  turtleSpecs.forEach(([cx, cy, cz, rx, rz, sp], idx) => {
    loadCreatureOrbit('assets/models/underwater_world/sea_turtle.glb', 1.15, {
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      radiusX: rx,
      radiusZ: rz,
      speed: sp,
      phase: idx * 1.6,
      bobAmp: 0.55,
      bobFreq: 0.85,
      bankFactor: 0.22,
      kind: 'turtle',
    });
  });

  // Manta Rays: Graceful gliding over Sanctuary, Underwater City & Ocean Observatory
  const mantaSpecs: Array<[number, number, number, number, number, number]> = [
    [48, -7.2, -28, 16, 11, 0.24],
    [-28, -6.5, -6, 18, 14, 0.22],
    [60, -6.8, 36, 14, 10, 0.25],
  ];
  mantaSpecs.forEach(([cx, cy, cz, rx, rz, sp], idx) => {
    loadCreatureOrbit('assets/models/underwater_world/manta_ray.glb', 1.15, {
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      radiusX: rx,
      radiusZ: rz,
      speed: sp,
      phase: idx * 2.1,
      bobAmp: 0.9,
      bobFreq: 0.55,
      bankFactor: 0.28,
      kind: 'manta',
    });
  });

  // Deep-Sea Anglerfish: Strictly inside the dark Deep Ocean Zone (Location 06)
  const anglerSpecs: Array<[number, number, number, number, number, number]> = [
    [79, -18.5, -3, 7.5, 6.2, 0.22],
    [84, -17.0, 4, 6.0, 7.0, 0.19],
    [76, -19.2, -9, 6.5, 5.5, 0.24],
  ];
  anglerSpecs.forEach(([cx, cy, cz, rx, rz, sp], idx) => {
    loadCreatureOrbit('assets/models/underwater_world/anglerfish.glb', 1.25, {
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      radiusX: rx,
      radiusZ: rz,
      speed: sp,
      phase: idx * 2.0,
      bobAmp: 0.45,
      bobFreq: 0.72,
      bankFactor: 0.18,
      kind: 'angler',
    });
  });

  // 2. Bioluminescent Jellyfish (Deep Ocean Zone, Coral Kingdom & Sunken Ruins)
  const jellySpecs: Array<[number, number, number, number, number]> = [
    [75, -16.5, -4, 0x7a68ff, 1.35],
    [83, -15.2, 1, 0x4ee8ff, 1.5],
    [78, -14.0, 7, 0xb66eff, 1.25],
    [85, -17.8, -8, 0x52c8ff, 1.4],
    [72, -16.0, 6, 0x9c72ff, 1.15],
    [-50, -7.2, -38, 0xff7ae2, 0.95],
    [-64, -7.8, -42, 0x62f2ff, 1.05],
    [42, -9.2, 10, 0x5ef8d8, 0.95],
    [50, -8.8, 2, 0x82a4ff, 1.0],
  ];
  jellySpecs.forEach(([jx, jy, jz, col, sc], idx) => {
    const jf = createJellyfish(col, sc);
    jf.root.position.set(jx, jy, jz);
    group.add(jf.root);
    jellies.push({
      root: jf.root,
      bell: jf.bell,
      baseX: jx,
      baseY: jy,
      baseZ: jz,
      phase: idx * 1.15,
      driftSpeed: 0.55 + (idx % 3) * 0.18,
    });
  });

  // 3. Multi-Species Schooling Tropical Fish (InstancedMesh for crisp 60fps!)
  const fishGeo = createTropicalFishGeometry();
  const schoolConfigs: Array<[number, number, number, number, number, number, number]> = [
    // [x, y, z, radius, count, hexColor, speed]
    [54, -10.0, -34, 11.5, 42, 0xff8c28, 0.62], // Clownfish orange school (Sanctuary)
    [48, -9.2, -30, 10.0, 36, 0x26b8ff, 0.72],  // Blue Tang school (Sanctuary)
    [6, -11.5, 26, 11.0, 40, 0xffe442, 0.68],   // Yellow Butterflyfish (Coral Garden)
    [10, -11.8, 22, 9.5, 32, 0xff5ec4, 0.64],   // Pink Coral Anthias (Coral Garden)
    [-58, -8.5, -42, 10.5, 34, 0x48f2ff, 0.66], // Reef Chromis (Coral Kingdom)
    [-66, -10.5, 24, 12.0, 30, 0x72ffd4, 0.58], // Arrival Station reef fish
    [2, -7.8, -42, 12.0, 28, 0xffe89c, 0.55],   // Golden Pearl Palace fish
    [44, -11.0, 6, 9.5, 24, 0x62d8c8, 0.54],    // Sunken Ruins reef fish
  ];

  for (const [cx, cy, cz, radius, count, colorHex, speed] of schoolConfigs) {
    const fMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(fishGeo, fMat, count);
    inst.frustumCulled = false;
    group.add(inst);

    const phases = new Float32Array(count);
    const offsets = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      phases[i] = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      offsets[i * 3] = (Math.random() - 0.5) * 4.2;
      offsets[i * 3 + 1] = (Math.random() - 0.5) * 2.6;
      offsets[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
    }
    fishSchools.push({
      mesh: inst,
      count,
      centerX: cx,
      centerY: cy,
      centerZ: cz,
      radius,
      speed,
      phases,
      offsets,
    });
  }

  const dummy = new THREE.Object3D();

  return {
    group,
    update(_dt: number, elapsed: number, avoidPos: THREE.Vector3) {
      // Animate whales, sea turtles, manta rays, anglerfish
      for (const a of orbitAgents) {
        const t = elapsed * a.speed + a.phase;
        const x = a.centerX + Math.cos(t) * a.radiusX;
        const z = a.centerZ + Math.sin(t) * a.radiusZ;
        const y = a.centerY + Math.sin(elapsed * a.bobFreq + a.phase) * a.bobAmp;

        const vx = -Math.sin(t) * a.radiusX;
        const vz = Math.cos(t) * a.radiusZ;

        a.root.position.set(x, y, z);
        a.root.rotation.y = Math.atan2(vx, vz);
        // Natural swimming undulation / gliding bank
        if (a.kind === 'turtle') {
          a.root.rotation.z = Math.sin(elapsed * 2.8 + a.phase) * 0.14;
          a.root.rotation.x = Math.cos(elapsed * 1.4 + a.phase) * 0.08;
        } else if (a.kind === 'manta') {
          a.root.rotation.z = Math.sin(elapsed * 1.8 + a.phase) * a.bankFactor;
          a.root.rotation.x = Math.sin(elapsed * 0.9 + a.phase) * 0.09;
        } else if (a.kind === 'whale') {
          a.root.rotation.x = Math.cos(elapsed * a.bobFreq + a.phase) * 0.08;
          a.root.rotation.z = Math.sin(elapsed * 0.6 + a.phase) * 0.07;
        } else {
          a.root.rotation.z = Math.sin(elapsed * 2.2 + a.phase) * 0.10;
        }
      }

      // Animate pulsing bioluminescent jellyfish
      for (const jf of jellies) {
        const pulse = Math.sin(elapsed * 2.1 + jf.phase);
        jf.root.position.y = jf.baseY + Math.sin(elapsed * jf.driftSpeed + jf.phase) * 1.6;
        jf.root.position.x = jf.baseX + Math.cos(elapsed * 0.35 + jf.phase) * 0.85;
        jf.bell.scale.set(1.0 + pulse * 0.14, 1.0 - pulse * 0.12, 1.0 + pulse * 0.14);
      }

      // Animate schooling tropical fish with smooth submarine/player avoidance
      for (const sc of fishSchools) {
        for (let i = 0; i < sc.count; i++) {
          const ang = elapsed * sc.speed + sc.phases[i];
          const ox = sc.offsets[i * 3];
          const oy = sc.offsets[i * 3 + 1];
          const oz = sc.offsets[i * 3 + 2];
          let fx = sc.centerX + Math.cos(ang) * sc.radius + ox;
          let fy = sc.centerY + Math.sin(elapsed * 1.6 + sc.phases[i]) * 0.65 + oy;
          let fz = sc.centerZ + Math.sin(ang) * sc.radius + oz;

          // Gentle avoidance when player or submarine approaches closely
          const adx = fx - avoidPos.x;
          const ady = fy - avoidPos.y;
          const adz = fz - avoidPos.z;
          const dist2 = adx * adx + ady * ady + adz * adz;
          if (dist2 < 30.0 && dist2 > 0.01) {
            const dist = Math.sqrt(dist2);
            const push = (5.5 - dist) * 0.65;
            fx += (adx / dist) * push;
            fy += (ady / dist) * push * 0.45;
            fz += (adz / dist) * push;
          }

          const vx = -Math.sin(ang);
          const vz = Math.cos(ang);
          dummy.position.set(fx, fy, fz);
          dummy.rotation.set(0, Math.atan2(vx, vz) + Math.sin(elapsed * 9.5 + i) * 0.12, 0);
          const s = 0.72 + (i % 4) * 0.16;
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          sc.mesh.setMatrixAt(i, dummy.matrix);
        }
        sc.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
