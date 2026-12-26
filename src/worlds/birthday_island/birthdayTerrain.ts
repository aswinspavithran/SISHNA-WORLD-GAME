import * as THREE from 'three';

export const ISLAND_HALF_SIZE = 100; // 200m x 200m explorable island (-100 to +100)
export const ISLAND_RADIUS_BASE = 92;

/**
 * Deterministic smooth coastline radius (~90-96m) so the island spans ~200m x 200m
 * with organic coves and a scenic NE fireworks lagoon.
 */
export function getIslandShoreRadius(angle: number): number {
  const wave1 = Math.sin(angle * 3 + 0.6) * 4.5;
  const wave2 = Math.cos(angle * 5 - 1.1) * 2.8;
  const wave3 = Math.sin(angle * 2 + 2.2) * 3.0;
  // Gentle cove on NE side (angle around -0.78 rad) for fireworks reflections over water
  const neDelta = Math.atan2(Math.sin(angle + 0.78), Math.cos(angle + 0.78));
  const neCove = -10.5 * Math.exp(-(neDelta * neDelta) / 0.14);
  return ISLAND_RADIUS_BASE + wave1 + wave2 + wave3 + neCove;
}

/**
 * Checks whether (x, z) is inside the decorative West-North Lantern Pond or SW Cascade Pool.
 */
export function isInsideDecorativePond(x: number, z: number): boolean {
  // West-North Lantern Pond centered around (-54, -36)
  const dx1 = (x + 54) / 10.5;
  const dz1 = (z + 36) / 7.5;
  if (dx1 * dx1 + dz1 * dz1 < 1.0) return true;

  // South-West Cascade Pool centered around (-52, 50)
  const dx2 = (x + 52) / 9.0;
  const dz2 = (z - 50) / 7.0;
  if (dx2 * dx2 + dz2 * dz2 < 1.0) return true;

  return false;
}

/**
 * Smooth walkable ground elevation for the 200m x 200m Birthday Surprise Island.
 * Returns null when in deep water or decorative ponds.
 */
export function sampleBirthdayWalkableY(x: number, z: number): number | null {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const shoreR = getIslandShoreRadius(angle);
  if (r > shoreR - 1.8) return null;
  if (isInsideDecorativePond(x, z)) return null;

  // Flat central plaza (r < 24), dance floor, photo garden, gift pavilion, arrival walk
  const distFromCenter = r;
  let h = 0.35;

  // Gentle natural meadow undulation outside the flat celebration plazas
  const flatMask =
    THREE.MathUtils.smoothstep(distFromCenter, 22, 42) *
    THREE.MathUtils.smoothstep(Math.hypot(x, z + 42), 14, 24) *
    THREE.MathUtils.smoothstep(Math.hypot(x + 36, z - 14), 12, 22) *
    THREE.MathUtils.smoothstep(Math.hypot(x - 36, z - 14), 12, 22) *
    THREE.MathUtils.smoothstep(Math.hypot(x - 36, z - 42), 12, 22) *
    THREE.MathUtils.smoothstep(Math.hypot(x, z - 62), 12, 22);

  const gentleHills =
    (Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.75 +
      Math.sin((x + z) * 0.032) * 0.45 +
      0.55) *
    flatMask;

  // Scenic outer rim slope down to sandy shore
  const shoreFade = 1 - THREE.MathUtils.smoothstep(r, shoreR - 14, shoreR - 1.5);
  h = (0.35 + gentleHills) * (0.25 + 0.75 * shoreFade);

  // Subtle elevated dais right under the Central Cake Pavilion (r < 12)
  if (distFromCenter < 13.5) {
    const dais = 1 - THREE.MathUtils.smoothstep(distFromCenter, 11.2, 13.5);
    h = Math.max(h, 0.35 + dais * 0.14);
  }

  return h;
}

export function sampleBirthdaySurface(x: number, z: number): 'stone' | 'wood' | 'grass' | 'sand' {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const shoreR = getIslandShoreRadius(angle);
  if (r > shoreR - 10) return 'sand';
  if (r < 18) return 'stone';
  if (Math.hypot(x, z + 42) < 12) return 'wood';
  // Main stone walkways
  if (Math.abs(x) < 3.6 && z > -42 && z < 70) return 'stone';
  if (Math.abs(z - 14) < 3.2 && Math.abs(x) < 42) return 'stone';
  return 'grass';
}

export interface BirthdayTerrainHandle {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  update(elapsed: number): void;
}

/**
 * Builds the 200m x 200m island terrain mesh (vertex-colored lush lawns, sandy beaches,
 * floral stone pathways), surrounding animated twilight ocean, and decorative garden ponds.
 */
export function buildBirthdayIslandTerrain(
  grassTex?: THREE.Texture,
  sandTex?: THREE.Texture
): BirthdayTerrainHandle {
  const group = new THREE.Group();
  group.name = 'BirthdayIslandTerrain';

  // 1. High-resolution sculpted 220m x 220m island terrain mesh
  const segs = 128;
  const size = 220;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();
  const grassRich = new THREE.Color(0x3f7c46);
  const grassBright = new THREE.Color(0x529552);
  const sandWarm = new THREE.Color(0xe6d2a8);
  const pathStone = new THREE.Color(0xdccbb8);
  const plazaMarble = new THREE.Color(0xefe4d6);
  const pondBed = new THREE.Color(0x1f5366);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const shoreR = getIslandShoreRadius(angle);

    let y: number;
    if (r >= shoreR) {
      const over = Math.min(18, r - shoreR);
      y = -0.35 - over * 0.24;
    } else if (isInsideDecorativePond(x, z)) {
      y = -0.38;
    } else {
      y = sampleBirthdayWalkableY(x, z) ?? 0.2;
    }
    posAttr.setY(i, y);

    // Vertex color blending: plaza marble, walkways, grass, sandy shore, pond bed
    if (isInsideDecorativePond(x, z)) {
      col.copy(pondBed);
    } else if (r > shoreR - 9.5) {
      const t = THREE.MathUtils.smoothstep(r, shoreR - 9.5, shoreR - 2.0);
      col.copy(grassRich).lerp(sandWarm, t);
    } else if (r < 17.5) {
      const t = 1 - THREE.MathUtils.smoothstep(r, 14.5, 17.5);
      col.copy(grassBright).lerp(plazaMarble, t);
    } else {
      const onMainNS = Math.abs(x) < 3.4 && z > -42 && z < 70;
      const onEW = Math.abs(z - 14) < 2.9 && Math.abs(x) < 39;
      const onNE = Math.abs(x - z * -0.95) < 3.0 && x > 10 && x < 44 && z < -10 && z > -46;
      const onNW = Math.abs(x - z * 1.25) < 3.0 && x < -10 && x > -44 && z < -8 && z > -36;
      const onSE = Math.abs(x - z * 0.85) < 3.0 && x > 10 && x < 38 && z > 10 && z < 44;
      const onSW = Math.abs(x + z * 0.85) < 3.0 && x < -10 && x > -42 && z > 10 && z < 48;

      if (onMainNS || onEW || onNE || onNW || onSE || onSW) {
        col.copy(pathStone);
      } else {
        const n = 0.5 + 0.5 * Math.sin(x * 0.09) * Math.cos(z * 0.09);
        col.copy(grassRich).lerp(grassBright, n);
      }
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  let tiledGrass: THREE.Texture | undefined;
  if (grassTex) {
    tiledGrass = grassTex.clone();
    tiledGrass.wrapS = THREE.RepeatWrapping;
    tiledGrass.wrapT = THREE.RepeatWrapping;
    tiledGrass.repeat.set(22, 22);
    tiledGrass.needsUpdate = true;
  }
  void sandTex;

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: tiledGrass ?? null,
    roughness: 0.86,
    metalness: 0.04,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.name = 'BirthdayIslandGround';
  terrainMesh.receiveShadow = true;
  terrainMesh.userData.birthdayWalkable = true;
  group.add(terrainMesh);

  // 2. Surrounding Animated Ocean Water (reflects moonlight & fireworks)
  const waterGeo = new THREE.PlaneGeometry(520, 520, 32, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x0d2140) },
      uShallowColor: { value: new THREE.Color(0x1f5f78) },
      uSparkleColor: { value: new THREE.Color(0xffdfa8) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.07 + uTime * 1.1) * 0.12 + cos(p.z * 0.06 + uTime * 0.85) * 0.12;
        p.y += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSparkleColor;
      varying vec3 vWorldPos;
      void main() {
        float dist = length(vWorldPos.xz);
        float shallow = 1.0 - smoothstep(82.0, 130.0, dist);
        vec3 base = mix(uDeepColor, uShallowColor, shallow);
        float shimmer = sin(vWorldPos.x * 0.35 + uTime * 1.8) * cos(vWorldPos.z * 0.32 - uTime * 1.4);
        float sparkle = smoothstep(0.82, 0.99, shimmer) * 0.38;
        vec3 finalCol = base + uSparkleColor * sparkle;
        gl_FragColor = vec4(finalCol, 0.92);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'BirthdayOceanWater';
  waterMesh.position.y = -0.18;
  group.add(waterMesh);

  // 3. Decorative Garden Ponds (glowing turquoise-lavender water surfaces)
  const pondMat = new THREE.MeshPhysicalMaterial({
    color: 0x3da8c2,
    emissive: 0x10354a,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.84,
  });

  const pond1 = new THREE.Mesh(new THREE.CircleGeometry(10.0, 28), pondMat);
  pond1.rotation.x = -Math.PI / 2;
  pond1.scale.set(1.02, 0.74, 1);
  pond1.position.set(-54, 0.04, -36);
  pond1.name = 'BirthdayWater_LanternPond';
  group.add(pond1);

  const pond2 = new THREE.Mesh(new THREE.CircleGeometry(8.8, 28), pondMat);
  pond2.rotation.x = -Math.PI / 2;
  pond2.scale.set(1.0, 0.78, 1);
  pond2.position.set(-52, 0.04, 50);
  pond2.name = 'BirthdayWater_CascadePool';
  group.add(pond2);

  return {
    group,
    waterMesh,
    update(elapsed: number) {
      waterMat.uniforms.uTime.value = elapsed;
    },
  };
}
