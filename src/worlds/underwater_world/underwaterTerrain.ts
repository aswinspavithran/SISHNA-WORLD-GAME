import * as THREE from 'three';
import {
  createSunbeamShader,
  type UnderwaterMaterials,
} from './underwaterMaterials';
import type {
  UnderwaterBoxCollider,
  UnderwaterCircleCollider,
  UnderwaterPlayableTextures,
} from './underwaterTypes';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function hashNoise(x: number, z: number): number {
  const s1 = Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.12 - 0.8);
  const s2 = Math.sin(x * 0.24 - z * 0.21 + 2.1) * 0.5;
  const s3 = Math.cos(x * 0.45 + z * 0.39 - 0.5) * 0.25;
  return (s1 + s2 + s3) / 1.75;
}

/**
 * Defines a transparent underwater glass transport tube or stone pathway segment
 * that is both visually built AND smoothly walkable in sampleUnderwaterWalkableY.
 */
export interface UnderwaterTubeRoute {
  id: string;
  p0: [number, number, number]; // [x, y, z]
  p1: [number, number, number];
  width: number;
  isGlassTube: boolean;
}

/**
 * Authoritative network of transparent glass transport tubes & underwater pathways
 * matching the Original Underwater World Master Map.
 * Note: Routes from Location 07 (-28, +1.8, 54) descend smoothly from the above-water island
 * beneath y = 0 down to Location 01 (-66, -13.0, 24) and Location 08 (6, -14.0, 26)!
 */
export const UNDERWATER_ROUTES: UnderwaterTubeRoute[] = [
  // 07 Submarine Station (Above-Water Island) -> 01 Underwater Arrival Station (descending glass tube)
  { id: 'tube_07_01', p0: [-36, 1.5, 48], p1: [-58, -13.0, 31], width: 3.4, isGlassTube: true },
  // 07 Submarine Station (Above-Water Island) -> 08 Coral Garden (descending glass tube)
  { id: 'tube_07_08', p0: [-19, 1.5, 48], p1: [-3, -14.0, 32], width: 3.4, isGlassTube: true },
  // 01 Arrival Station -> 02 Coral Kingdom
  { id: 'tube_01_02', p0: [-66, -13.0, 12], p1: [-58, -14.5, -32], width: 3.4, isGlassTube: true },
  // 01 Arrival Station -> 03 Underwater City
  { id: 'tube_01_03', p0: [-55, -13.0, 18], p1: [-38, -13.5, -2], width: 3.6, isGlassTube: true },
  // 02 Coral Kingdom -> 03 Underwater City
  { id: 'tube_02_03', p0: [-50, -14.5, -34], p1: [-34, -13.5, -16], width: 3.4, isGlassTube: true },
  // 02 Coral Kingdom -> 04 Pearl Palace
  { id: 'tube_02_04', p0: [-46, -14.5, -44], p1: [-12, -15.5, -46], width: 3.4, isGlassTube: true },
  // 03 Underwater City -> 04 Pearl Palace
  { id: 'tube_03_04', p0: [-20, -13.5, -18], p1: [-6, -15.5, -35], width: 3.6, isGlassTube: true },
  // 03 Underwater City -> 08 Coral Garden
  { id: 'tube_03_08', p0: [-20, -13.5, 2], p1: [-2, -14.0, 20], width: 3.6, isGlassTube: true },
  // 04 Pearl Palace -> 05 Marine Life Sanctuary
  { id: 'tube_04_05', p0: [16, -15.5, -44], p1: [42, -12.0, -34], width: 3.4, isGlassTube: true },
  // 04 Pearl Palace -> 08 Coral Garden (grand central bridge/tube)
  { id: 'path_04_08', p0: [2, -15.5, -32], p1: [6, -14.0, 14], width: 3.6, isGlassTube: true },
  // 08 Coral Garden -> 09 Sunken Ruins
  { id: 'path_08_09', p0: [17, -14.0, 22], p1: [36, -13.5, 11], width: 3.6, isGlassTube: false },
  // 08 Coral Garden -> 10 Ocean Observatory
  { id: 'tube_08_10', p0: [18, -14.0, 30], p1: [54, -11.5, 42], width: 3.4, isGlassTube: true },
  // 09 Sunken Ruins -> 05 Marine Life Sanctuary
  { id: 'path_09_05', p0: [46, -13.5, -4], p1: [52, -12.0, -24], width: 3.6, isGlassTube: false },
  // 09 Sunken Ruins -> 06 Deep Ocean Zone (descending abyssal stone ridge)
  { id: 'path_09_06', p0: [54, -13.5, 4], p1: [72, -22.5, 0], width: 3.6, isGlassTube: false },
  // 09 Sunken Ruins -> 10 Ocean Observatory
  { id: 'tube_09_10', p0: [50, -13.5, 16], p1: [62, -11.5, 32], width: 3.4, isGlassTube: true },
  // 07 Island Pier Walkways (above water y = +0.85)
  { id: 'pier_07_west', p0: [-34, 1.5, 55], p1: [-44, 0.75, 57], width: 3.4, isGlassTube: false },
  { id: 'pier_07_south', p0: [-28, 1.5, 60], p1: [-28, 0.75, 68], width: 3.6, isGlassTube: false },
];

function sampleRouteHeight(x: number, z: number): number | null {
  let bestY: number | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < UNDERWATER_ROUTES.length; i++) {
    const r = UNDERWATER_ROUTES[i];
    const ax = r.p0[0];
    const az = r.p0[2];
    const bx = r.p1[0];
    const bz = r.p1[2];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 0.001) continue;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / len2);
    const px = ax + dx * t;
    const pz = az + dz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist <= r.width * 0.62 && dist < bestDist) {
      bestDist = dist;
      bestY = THREE.MathUtils.lerp(r.p0[1], r.p1[1], t);
    }
  }
  return bestY;
}

/**
 * Continuous seabed & above-water island heightfield.
 * ONLY Location 07 (-28, 54) rises above y = 0.0!
 * All other 9 destinations sit on sculpted seabed plateaus from y = -9.5m to y = -22.5m.
 */
export function sampleSeabedHeight(x: number, z: number): number {
  const n = hashNoise(x, z);
  const detail = hashNoise(x * 2.1, z * 2.1) * 0.45;

  // Base undulating sandy seabed (-16.5m)
  let y = -16.5 + n * 1.45 + detail * 0.4;

  // 07. SUBMARINE STATION — THE ONLY ABOVE-WATER SMALL NATURAL ISLAND (-28, 54)
  const dIsland = Math.hypot((x + 28) / 17.5, (z - 54) / 14.5);
  if (dIsland < 1.0) {
    const mound = smoothstep(1.0, 0.42, dIsland);
    y = THREE.MathUtils.lerp(y, 1.8 + n * 0.15, mound);
    // Gentle rocky knoll behind the terminal (north edge of island)
    const dKnoll = Math.hypot((x + 28) / 8.5, (z - 44.5) / 4.2);
    if (dKnoll < 1.0) {
      y += smoothstep(1.0, 0.25, dKnoll) * 2.1;
    }
  }

  // 01. Underwater Arrival Station (-66, 24, y = -13.0)
  const d01 = Math.hypot((x + 66) / 20, (z - 24) / 18);
  if (d01 < 1.0) {
    y = THREE.MathUtils.lerp(y, -13.0, smoothstep(1.0, 0.35, d01));
  }

  // 02. Coral Kingdom (-58, -44, y = -14.5)
  const d02 = Math.hypot((x + 58) / 20, (z + 44) / 18);
  if (d02 < 1.0) {
    y = THREE.MathUtils.lerp(y, -14.5, smoothstep(1.0, 0.35, d02));
  }

  // 03. Underwater City (-28, -8, y = -13.5)
  const d03 = Math.hypot((x + 28) / 22, (z + 8) / 18);
  if (d03 < 1.0) {
    y = THREE.MathUtils.lerp(y, -13.5, smoothstep(1.0, 0.35, d03));
  }

  // 04. Pearl Palace (2, -46, y = -15.5)
  const d04 = Math.hypot((x - 2) / 22, (z + 46) / 18);
  if (d04 < 1.0) {
    y = THREE.MathUtils.lerp(y, -15.5, smoothstep(1.0, 0.35, d04));
  }

  // 05. Marine Life Sanctuary (54, -34, y = -12.0)
  const d05 = Math.hypot((x - 54) / 22, (z + 34) / 18);
  if (d05 < 1.0) {
    y = THREE.MathUtils.lerp(y, -12.0 + n * 0.35, smoothstep(1.0, 0.32, d05));
  }

  // 06. Deep Ocean Zone (80, -2, y = -22.5 abyssal trench!)
  const d06 = Math.hypot((x - 80) / 22, (z + 2) / 20);
  if (d06 < 1.0) {
    y = THREE.MathUtils.lerp(y, -22.5 + detail * 0.35, smoothstep(1.0, 0.35, d06));
  }

  // 08. Coral Garden (6, 26, y = -14.0)
  const d08 = Math.hypot((x - 6) / 20, (z - 26) / 18);
  if (d08 < 1.0) {
    y = THREE.MathUtils.lerp(y, -14.0, smoothstep(1.0, 0.35, d08));
  }

  // 09. Sunken Ruins (44, 6, y = -13.5)
  const d09 = Math.hypot((x - 44) / 18, (z - 6) / 16);
  if (d09 < 1.0) {
    y = THREE.MathUtils.lerp(y, -13.5, smoothstep(1.0, 0.35, d09));
  }

  // 10. Ocean Observatory (66, 42, y = -11.5 cliff plateau)
  const d10 = Math.hypot((x - 66) / 17, (z - 42) / 16);
  if (d10 < 1.0) {
    y = THREE.MathUtils.lerp(y, -11.5, smoothstep(1.0, 0.35, d10));
  }

  return y;
}

/**
 * Walkable surface query used by player movement and HarbourNavGrid A* pathfinding.
 * Includes the above-water island (Location 07), all 9 underwater plateaus,
 * and every glass transport tube & underwater stone pathway connecting them.
 */
export function sampleUnderwaterWalkableY(x: number, z: number): number | null {
  if (x < -92 || x > 94 || z < -66 || z > 72) return null;

  // Priority 1: Transport tubes, bridges & piers (allows walking smoothly down from Island 07 to Underwater!)
  const routeY = sampleRouteHeight(x, z);
  if (routeY !== null) return routeY;

  // Priority 2: Above-water island plateau (Location 07)
  const dIsland = Math.hypot((x + 28) / 15.0, (z - 54) / 12.2);
  if (dIsland <= 1.0) {
    const sy = sampleSeabedHeight(x, z);
    return Math.max(0.7, sy);
  }

  // Prevent walking off the island directly into deep open water unless on a pier or glass tube
  if (dIsland < 1.38) return null;

  // Priority 3: All 9 underwater seabed plateaus & surrounding ocean floor
  const sy = sampleSeabedHeight(x, z);
  return sy;
}

export function getUnderwaterZoneInfo(x: number, z: number, y: number): {
  title: string;
  zoneName: string;
  isAboveWater: boolean;
  deepBlend: number;
} {
  const dIsland = Math.hypot(x + 28, z - 54);
  if (y >= -0.4 && dIsland < 24) {
    return {
      title: '07 · SUBMARINE STATION',
      zoneName: 'Surface Island Gateway',
      isAboveWater: true,
      deepBlend: 0,
    };
  }

  const deepDist = Math.hypot(x - 80, z + 2);
  const deepBlend = clamp01(1.0 - (deepDist - 16) / 22);

  const zones: Array<[number, number, string, string]> = [
    [-66, 24, '01 · UNDERWATER ARRIVAL STATION', 'Crystal Dome Entry Hub'],
    [-58, -44, '02 · CORAL KINGDOM', 'Royal Golden Reef Citadel'],
    [-28, -8, '03 · UNDERWATER CITY', 'Domed Aquatic Metropolis'],
    [2, -46, '04 · PEARL PALACE', 'Royal Pearlescent Citadel'],
    [54, -34, '05 · MARINE LIFE SANCTUARY', 'Protected Reef Lagoon'],
    [80, -2, '06 · DEEP OCEAN ZONE', 'Bioluminescent Abyssal Trench'],
    [-28, 54, '07 · SUBMARINE STATION', 'Submerged Port Basin'],
    [6, 26, '08 · CORAL GARDEN', 'Radiant Reef Park'],
    [44, 6, '09 · SUNKEN RUINS', 'Ancient Sea-God Temple'],
    [66, 42, '10 · OCEAN OBSERVATORY', 'Panoramic Cliff Sphere'],
  ];

  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < zones.length; i++) {
    const d = Math.hypot(x - zones[i][0], z - zones[i][1]);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }

  return {
    title: zones[bestIdx][2],
    zoneName: zones[bestIdx][3],
    isAboveWater: y >= -0.25,
    deepBlend,
  };
}

export interface UnderwaterTerrainHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  update(elapsed: number): void;
}

export function buildUnderwaterTerrain(
  textures: UnderwaterPlayableTextures,
  mats: UnderwaterMaterials,
  _boxColliders: UnderwaterBoxCollider[],
  _circleColliders: UnderwaterCircleCollider[]
): UnderwaterTerrainHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterTerrainGroup';
  const walkTargets: THREE.Object3D[] = [];

  // 1. Dual-Mode Ocean/Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), mats.skyMat);
  group.add(skyDome);

  // 2. Continuous Sculpted Seabed + Location 07 Above-Water Natural Island
  const terrainW = 220;
  const terrainD = 180;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 148, 120);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cIslandGrass = new THREE.Color(0x4c9e56);
  const cIslandSand = new THREE.Color(0xe6cf9e);
  const cIslandRock = new THREE.Color(0x6d777c);
  const cReefSand = new THREE.Color(0x288cb0);
  const cDeepFloor = new THREE.Color(0x164a6c);
  const cAbyss = new THREE.Color(0x09102c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleSeabedHeight(x, z);
    pos.setY(i, y);

    if (y > 0.65) {
      // Above-water natural island (Location 07)
      tmp.copy(cIslandSand).lerp(cIslandGrass, smoothstep(0.9, 1.85, y));
      if (y > 2.6) tmp.lerp(cIslandRock, smoothstep(2.6, 3.6, y));
    } else if (y > -1.2) {
      tmp.copy(cIslandSand).lerp(cReefSand, smoothstep(0.65, -1.2, y));
    } else {
      const abyssMask = smoothstep(55, 76, x);
      tmp.copy(cDeepFloor).lerp(cReefSand, smoothstep(-16.5, -10.5, y));
      tmp.lerp(cAbyss, abyssMask);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  terrainGeo.computeVertexNormals();

  const sandMap = textures.sandTex.clone();
  sandMap.needsUpdate = true;
  sandMap.colorSpace = THREE.SRGBColorSpace;
  sandMap.wrapS = THREE.RepeatWrapping;
  sandMap.wrapT = THREE.RepeatWrapping;
  sandMap.repeat.set(22, 18);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: sandMap,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  walkTargets.push(terrainMesh);

  // 3. Animated Caustics Projection Overlay hovering just above seabed
  const causticGeo = terrainGeo.clone();
  const cPos = causticGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    cPos.setY(i, cPos.getY(i) + 0.14);
  }
  const causticMesh = new THREE.Mesh(causticGeo, mats.causticsMat);
  causticMesh.renderOrder = 3;
  group.add(causticMesh);

  // 4. Shimmering Ocean Surface Plane at y = 0.0
  const oceanGeo = new THREE.PlaneGeometry(420, 420, 72, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.oceanSurfaceMat);
  oceanMesh.position.y = 0.0;
  oceanMesh.renderOrder = 4;
  group.add(oceanMesh);

  // 5. Volumetric Underwater Sunbeams (God-Rays descending from y = 0)
  const beamSpecs: Array<[number, number, number, number, number, number]> = [
    [-64, -6, 22, 14, 24, 0.22],
    [-56, -5, -42, 16, 22, 0.18],
    [-26, -6, -8, 16, 24, 0.24],
    [2, -4, -44, 18, 22, 0.16],
    [52, -5, -32, 20, 24, 0.20],
    [6, -6, 26, 16, 24, 0.22],
    [44, -6, 6, 14, 24, 0.18],
  ];
  beamSpecs.forEach(([bx, by, bz, bw, bh, tilt], idx) => {
    const bm = createSunbeamShader(idx * 1.35);
    mats.sunbeamMats.push(bm);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bm);
    beam.position.set(bx, by, bz);
    beam.rotation.z = -tilt;
    beam.rotation.y = (idx - 3) * 0.25;
    group.add(beam);
  });

  // 6. Transparent Glass Transport Tubes & Illuminated Underwater Pathways
  const tubeWalkMat = mats.pathStone;
  const zAxis = new THREE.Vector3(0, 0, 1);
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();

  for (const r of UNDERWATER_ROUTES) {
    const start = new THREE.Vector3(...r.p0);
    const end = new THREE.Vector3(...r.p1);
    const len = start.distanceTo(end);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    tmpDir.copy(end).sub(start).normalize();
    tmpQuat.setFromUnitVectors(zAxis, tmpDir);

    // Solid walkable deck/floor along route
    const deck = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.34, len + 0.8), tubeWalkMat);
    deck.position.copy(mid).add(new THREE.Vector3(0, -0.17, 0));
    deck.quaternion.copy(tmpQuat);
    deck.receiveShadow = true;
    group.add(deck);
    walkTargets.push(deck);

    // Glowing side trim strips along walkway
    for (const sx of [-r.width * 0.46, r.width * 0.46]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.12, len),
        r.isGlassTube ? mats.cyanGlow : mats.goldGlow
      );
      const localOff = new THREE.Vector3(sx, 0.08, 0).applyQuaternion(tmpQuat);
      strip.position.copy(mid).add(localOff);
      strip.quaternion.copy(tmpQuat);
      group.add(strip);
    }

    if (r.isGlassTube) {
      // Transparent crystal glass cylinder enclosing the walkway
      const tubeRadius = r.width * 0.68;
      const tubeGeo = new THREE.CylinderGeometry(tubeRadius, tubeRadius, len, 16, 1, true);
      tubeGeo.rotateX(Math.PI / 2);
      const tubeMesh = new THREE.Mesh(tubeGeo, mats.tunnelGlass);
      const tubeOffset = new THREE.Vector3(0, tubeRadius * 0.56, 0).applyQuaternion(tmpQuat);
      tubeMesh.position.copy(mid).add(tubeOffset);
      tubeMesh.quaternion.copy(tmpQuat);
      group.add(tubeMesh);

      // Structural titanium/glow rings spaced every ~6.5m
      const rings = Math.max(3, Math.floor(len / 6.5));
      for (let k = 1; k < rings; k++) {
        const t = k / rings;
        const pt = start.clone().lerp(end, t).add(tubeOffset);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(tubeRadius * 1.02, 0.10, 6, 18), mats.domeRib);
        ring.position.copy(pt);
        ring.quaternion.copy(tmpQuat);
        group.add(ring);
      }
    }
  }

  // 7. Ambient Rising Underwater Bubbles & Suspended Marine Snow Particles
  const bubbleCount = 340;
  const bubbleGeo = new THREE.BufferGeometry();
  const bubblePos = new Float32Array(bubbleCount * 3);
  const bubbleSpeed = new Float32Array(bubbleCount);
  for (let i = 0; i < bubbleCount; i++) {
    bubblePos[i * 3] = (Math.random() - 0.5) * 185;
    bubblePos[i * 3 + 1] = -24 + Math.random() * 23.2;
    bubblePos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    bubbleSpeed[i] = 0.55 + Math.random() * 1.1;
  }
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
  const bubbleMat = new THREE.PointsMaterial({
    color: 0xaef6ff,
    size: 0.34,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
  group.add(bubbles);

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      const bp = bubbleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bubbleCount; i++) {
        let y = bp.getY(i) + bubbleSpeed[i] * 0.016;
        if (y > -0.35) y = -23.5;
        bp.setY(i, y);
        bp.setX(i, bp.getX(i) + Math.sin(elapsed * 1.2 + i) * 0.008);
      }
      bp.needsUpdate = true;
    },
  };
}
