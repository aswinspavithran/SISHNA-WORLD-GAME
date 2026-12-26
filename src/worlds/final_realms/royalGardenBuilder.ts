import * as THREE from 'three';
import {
  addBench,
  addBlossomTree,
  addLampPost,
  addSculptedCliff,
  addTieredFountain,
  addWalkableBridge,
  addWaterfallCascade,
  createRealmSkyDome,
  createRealmWaterMesh,
  createSignboardTexture,
  tagInteractable,
  type RealmMaterialPalette,
} from './realmMaterials';
import {
  ROYAL_GARDEN_REALM,
  type BuiltRealmWorld,
  type RealmBoxCollider,
  type RealmCircleCollider,
  type RealmInteractable,
} from './realmTypes';

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Landmass-only terrain height for Royal Garden (excludes lake bridges so terrain never
 * spikes up through arched marble bridges).
 */
function sampleRoyalGardenTerrainY(x: number, z: number): number | null {
  // Garden Pavilion island (East: centered at 68, -2)
  if (Math.hypot(x - 68, z + 2) <= 13.5) {
    return 2.2;
  }

  // Sunset Viewpoint NW cliff rotunda & connecting floral ramp from Floral Archway
  if (Math.hypot(x + 62, z + 46) <= 14.0) {
    return 8.0;
  }
  if (x >= -64 && x <= -38 && z >= -46 && z <= -8) {
    const t = smoothstep(-10, -42, z);
    return THREE.MathUtils.lerp(3.2, 8.0, t);
  }

  // Grand Royal Palace upper terrace & Palace Courtyard
  if (x >= -16 && x <= 40 && z >= -60 && z <= -32) {
    return 6.6;
  }
  if (x >= -14 && x <= 38 && z >= -34 && z <= -12) {
    const t = smoothstep(-14, -33, z);
    return THREE.MathUtils.lerp(4.0, 6.6, t);
  }

  // Main Royal Garden grounds
  const inCentral = x >= -28 && x <= 28 && z >= -16 && z <= 64;
  const inRose = x >= -80 && x <= -24 && z >= 4 && z <= 46;
  const inArchway = x >= -62 && x <= -22 && z >= -24 && z <= 12;

  if (!inCentral && !inRose && !inArchway) return null;

  if (inRose) return 2.1;
  if (inArchway) return 3.2;
  const tNorth = smoothstep(56, -12, z);
  return THREE.MathUtils.lerp(1.8, 4.0, tNorth);
}

/**
 * Continuous walkable heightfield for Royal Garden matching the uploaded reference map:
 * - South: Royal Garden Entrance -> Flower Promenade -> Royal Fountain Plaza (Center) -> Palace Courtyard -> Grand Royal Palace (N)
 * - West: Rose Garden (SW circular parterre) -> Floral Archway (W terraced walkway) -> Sunset Viewpoint (NW cliffside rotunda)
 * - East: Royal Lake (SE turquoise water with arched bridges, swans & rowboat) -> Garden Pavilion (E domed island rotunda)
 */
export function sampleRoyalGardenWalkableY(x: number, z: number): number | null {
  // 1. Arched Stone Bridge across Royal Lake to Garden Pavilion island (x: 22..58, z around -2)
  if (x >= 22 && x <= 58 && Math.abs(z + 2) <= 3.8) {
    const t = (x - 22) / 36;
    return 2.2 + Math.sin(t * Math.PI) * 1.6;
  }

  // 2. Second lakeside pier/bridge on south bank (x: 20..46, z around 24)
  if (x >= 20 && x <= 46 && Math.abs(z - 24) <= 3.8) {
    return 1.65;
  }

  return sampleRoyalGardenTerrainY(x, z);
}

export function buildRoyalGardenWorld(
  mats: RealmMaterialPalette,
  interactables: RealmInteractable[],
  boxColliders: RealmBoxCollider[],
  circleColliders: RealmCircleCollider[]
): BuiltRealmWorld {
  const group = new THREE.Group();
  group.name = 'RoyalGardenPlayableWorld';

  // 1. Golden-Hour Sunset Sky Dome
  const sky = createRealmSkyDome({
    zenith: 0x3b3578,
    mid: 0xb66494,
    horizon: 0xffb878,
    stars: false,
    sunDir: [0.68, 0.14, -0.72],
  });
  group.add(sky.mesh);

  // 2. Sparkling Turquoise Royal Lake Water
  const water = createRealmWaterMesh({
    width: 480,
    depth: 420,
    deepColor: 0x104e82,
    shallowColor: 0x26a8c8,
    glowColor: 0x70f0ff,
    glowCenter: [54, 16],
    glowRadius: 34,
    bioluminescentWaves: false,
  });
  water.mesh.position.y = 0;
  group.add(water.mesh);

  // 3. Sculpted Continuous Royal Garden Terrain Mesh (landmass only — bridges span cleanly over lake!)
  const terrainGeo = new THREE.PlaneGeometry(210, 170, 110, 92);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cMarble = new THREE.Color(0xf2e6d6);
  const cGrass = new THREE.Color(0x3f8446);
  const cRose = new THREE.Color(0xc84478);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const wy = sampleRoyalGardenTerrainY(vx, vz);
    pos.setY(i, wy !== null ? wy : -2.4);

    if (wy === null) {
      tmp.setHex(0x285670);
    } else if (Math.abs(vx + 2) < 10 || Math.hypot(vx + 4, vz - 4) < 16 || vz < -14) {
      tmp.copy(cMarble);
    } else if (Math.hypot(vx + 64, vz - 26) < 18) {
      const ring = Math.sin(Math.hypot(vx + 64, vz - 26) * 1.1);
      tmp.copy(ring > 0.2 ? cRose : cGrass);
    } else {
      tmp.copy(cGrass).lerp(cMarble, 0.2);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: mats.marbleMat.map,
    vertexColors: true,
    roughness: 0.72,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // ==================== 1. ROYAL GARDEN ENTRANCE (South: -4, 58) ====================
  const entY = sampleRoyalGardenWalkableY(-4, 58) ?? 1.8;
  for (const sx of [-11, -5.5, 2.5, 8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.5), mats.marbleMat);
    pillar.position.set(sx, entY + 2.6, 54);
    pillar.castShadow = true;
    group.add(pillar);
    const urn = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), mats.goldMat);
    urn.position.set(sx, entY + 5.6, 54);
    group.add(urn);
  }
  // Ornate wrought-iron & gold open double gates
  for (const [gx, rot] of [
    [-5.5, 0.65],
    [2.5, -0.65],
  ]) {
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 0.16), mats.wroughtIronMat);
    gateLeaf.position.set(gx + (rot > 0 ? 1.5 : -1.5), entY + 2.0, 52.8);
    gateLeaf.rotation.y = rot;
    group.add(gateLeaf);
  }
  const entSignTex = createSignboardTexture('ROYAL GARDEN', 'WHERE BEAUTY BLOOMS BRIGHTER LIVES', '#2e1634', '#ff96d2', '#fff7e6');
  const entSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 1.5, 0.25),
    new THREE.MeshStandardMaterial({ map: entSignTex, emissiveMap: entSignTex, emissive: 0xffffff, emissiveIntensity: 0.65 })
  );
  entSign.position.set(-1.5, entY + 5.6, 54.4);
  group.add(entSign);
  tagInteractable(entSign, 'rg_welcome_sign');
  interactables.push({
    id: 'rg_welcome_sign',
    kind: 'info_sign',
    label: 'Royal Garden Directory',
    actionVerb: 'Read Garden Guide',
    position: new THREE.Vector3(-1.5, entY + 1.5, 55),
    radius: 5.5,
  });

  // ==================== 2. GRAND ROYAL PALACE (North: 12, -48) ====================
  const palY = 6.6;
  const palMain = new THREE.Mesh(new THREE.BoxGeometry(36, 13, 14), mats.marbleMat);
  palMain.position.set(12, palY + 6.5, -53);
  palMain.castShadow = true;
  group.add(palMain);
  // Classical golden domes
  for (const [dx, r, h] of [
    [12, 6.2, 16],
    [-2, 4.0, 13.5],
    [26, 4.0, 13.5],
  ]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.goldMat);
    dome.position.set(dx, palY + h, -53);
    dome.castShadow = true;
    group.add(dome);
  }
  // Colonnade & glowing arched windows
  for (let cx = -4; cx <= 28; cx += 4) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 10, 8), mats.marbleMat);
    col.position.set(cx, palY + 5, -45.6);
    group.add(col);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.4, 0.35), mats.warmLampMat);
    win.position.set(cx, palY + 7.2, -45.9);
    group.add(win);
  }

  // ==================== 3. FLOWER PROMENADE (South-Mid: -2, 32) ====================
  for (const pz of [44, 36, 28]) {
    const py = sampleRoyalGardenWalkableY(-2, pz) ?? 2.4;
    addLampPost(group, -8, py, pz, 3.0, mats.wroughtIronMat, mats.warmLampMat);
    addLampPost(group, 4, py, pz, 3.0, mats.wroughtIronMat, mats.warmLampMat);
    addBlossomTree(group, -14, py, pz, 1.15, true, mats);
    addBlossomTree(group, 10, py, pz, 1.15, true, mats);
  }
  const promY = sampleRoyalGardenWalkableY(-7, 32) ?? 2.6;
  addBench(group, -7, promY, 32, Math.PI * 0.5, mats.marbleMat, mats.goldMat, 'rg_promenade_seat');
  interactables.push({
    id: 'rg_promenade_seat',
    kind: 'sit',
    label: 'Flower Promenade Bench',
    actionVerb: 'Sit Among Blossoms',
    position: new THREE.Vector3(-7, promY + 0.6, 32),
    radius: 3.4,
    seatPosition: new THREE.Vector3(-7, promY + 0.48, 32),
    seatRotationY: Math.PI * 0.5,
    exitPosition: new THREE.Vector3(-4.5, promY, 32),
  });

  // ==================== 4. ROYAL FOUNTAIN PLAZA (Center: -4, 4) ====================
  const fpY = sampleRoyalGardenWalkableY(-4, 4) ?? 3.1;
  addTieredFountain(group, -4, fpY, 4, 6.2, mats.marbleMat, mats.cyanGlowMat);
  circleColliders.push({ id: 'rg_central_fountain', x: -4, z: 4, radius: 6.6 });
  for (const [bx, bz, rot, idx] of [
    [-12, 10, 0.7, 0],
    [4, 10, -0.7, 1],
  ] as Array<[number, number, number, number]>) {
    const by = sampleRoyalGardenWalkableY(bx, bz) ?? fpY;
    addBench(group, bx, by, bz, rot, mats.marbleMat, mats.goldMat, `rg_fountain_seat_${idx}`);
    interactables.push({
      id: `rg_fountain_seat_${idx}`,
      kind: 'sit',
      label: 'Royal Fountain Plaza Seat',
      actionVerb: 'Sit by Royal Fountain',
      position: new THREE.Vector3(bx, by + 0.6, bz),
      radius: 3.4,
      seatPosition: new THREE.Vector3(bx, by + 0.48, bz),
      seatRotationY: rot,
      exitPosition: new THREE.Vector3(bx, by, bz + 2.2),
    });
  }

  // ==================== 5. ROSE GARDEN (SW: -64, 26) ====================
  const rgY = 2.1;
  const rgDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.35, 12), mats.marbleMat);
  rgDeck.position.set(-64, rgY + 0.18, 26);
  group.add(rgDeck);
  const rgDome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.marbleMat);
  rgDome.position.set(-64, rgY + 4.4, 26);
  group.add(rgDome);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.2, 6), mats.marbleMat);
    col.position.set(-64 + Math.cos(a) * 4.2, rgY + 2.2, 26 + Math.sin(a) * 4.2);
    group.add(col);
  }
  // Concentric blooming rose bushes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), i % 2 === 0 ? mats.roseRedMat : mats.blossomPinkMat);
    bush.position.set(-64 + Math.cos(a) * 11.5, rgY + 0.85, 26 + Math.sin(a) * 11.5);
    group.add(bush);
  }
  addBench(group, -64, rgY + 0.35, 26, Math.PI * 0.5, mats.marbleMat, mats.goldMat, 'rg_rose_gazebo_seat');
  interactables.push({
    id: 'rg_rose_gazebo_seat',
    kind: 'sit',
    label: 'Rose Garden Central Gazebo',
    actionVerb: 'Relax in Rose Gazebo',
    position: new THREE.Vector3(-64, rgY + 0.9, 26),
    radius: 4.5,
    seatPosition: new THREE.Vector3(-64, rgY + 0.82, 26),
    seatRotationY: Math.PI * 0.5,
    exitPosition: new THREE.Vector3(-58, rgY, 26),
  });

  // ==================== 6. PALACE COURTYARD (Level Upper Terrace: 12, -36) ====================
  const pcY = 6.6;
  addTieredFountain(group, 12, pcY, -36, 3.6, mats.marbleMat, mats.cyanGlowMat);
  circleColliders.push({ id: 'rg_palace_courtyard_fountain', x: 12, z: -36, radius: 4.0 });
  boxColliders.push({ id: 'rg_grand_palace_main', minX: -6.5, maxX: 30.5, minZ: -60.5, maxZ: -45.5 });

  // ==================== 7. FLORAL ARCHWAY (West Hillside: -48, -8) ====================
  for (let i = 0; i < 6; i++) {
    const az = 6 - i * 6.5;
    const ay = sampleRoyalGardenWalkableY(-48, az) ?? 3.2;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.65, 8, 18, Math.PI), mats.blossomPinkMat);
    arch.position.set(-48, ay + 1.8, az);
    arch.castShadow = true;
    group.add(arch);
    for (const sx of [-4.2, 4.2]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.2, 6), mats.marbleMat);
      base.position.set(-48 + sx, ay + 1.1, az);
      group.add(base);
    }
    const fairy = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mats.warmLampMat);
    fairy.position.set(-48, ay + 5.8, az);
    group.add(fairy);
  }

  // ==================== 8. ROYAL LAKE & 9. GARDEN PAVILION (East: 48, 24 & 68, -2) ====================
  addWalkableBridge(
    group,
    new THREE.Vector3(22, 2.2, -2),
    new THREE.Vector3(58, 2.2, -2),
    5.4,
    1.6,
    mats.marbleMat,
    mats.marbleMat,
    mats.warmLampMat
  );
  // South lakeside boarding pier for the Royal Rowboat (x: 20..46, z: 24)
  addWalkableBridge(
    group,
    new THREE.Vector3(20, 1.65, 24),
    new THREE.Vector3(46, 1.65, 24),
    5.0,
    0.1,
    mats.marbleMat,
    mats.goldMat,
    mats.warmLampMat
  );
  // Domed Garden Pavilion on East Island
  const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.45, 12), mats.marbleMat);
  pavDeck.position.set(68, 2.22, -2);
  group.add(pavDeck);
  const pavDome = new THREE.Mesh(new THREE.SphereGeometry(6.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.goldMat);
  pavDome.position.set(68, 7.2, -2);
  group.add(pavDome);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.0, 8), mats.marbleMat);
    col.position.set(68 + Math.cos(a) * 5.6, 4.8, -2 + Math.sin(a) * 5.6);
    group.add(col);
  }
  addBench(group, 68, 2.45, -2, -Math.PI * 0.5, mats.curtainMat, mats.goldMat, 'rg_pavilion_seat');
  interactables.push({
    id: 'rg_pavilion_seat',
    kind: 'sit',
    label: 'Lakeside Garden Pavilion',
    actionVerb: 'Sit in Garden Pavilion',
    position: new THREE.Vector3(68, 3.0, -2),
    radius: 4.6,
    seatPosition: new THREE.Vector3(68, 2.95, -2),
    seatRotationY: -Math.PI * 0.5,
    exitPosition: new THREE.Vector3(63, 2.2, -2),
  });

  // Gliding White Swans & Boardable Royal Rowboat on Royal Lake
  const swans: Array<{ grp: THREE.Group; cx: number; cz: number; r: number; ph: number }> = [];
  for (const [cx, cz, r, ph] of [
    [46, 14, 6, 0],
    [58, 28, 7, 2.4],
    [42, 34, 5, 4.2],
  ]) {
    const sw = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mats.curtainMat);
    body.scale.set(0.8, 0.65, 1.3);
    body.position.y = 0.28;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 6), mats.curtainMat);
    neck.position.set(0, 0.75, 0.45);
    neck.rotation.x = 0.25;
    sw.add(body, neck);
    sw.position.set(cx, 0.06, cz);
    group.add(sw);
    swans.push({ grp: sw, cx, cz, r, ph });
  }

  const rowboat = new THREE.Group();
  const rbHull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 4.6), mats.woodMat);
  rbHull.position.y = 0.32;
  const rbTrim = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 4.5), mats.goldMat);
  rbTrim.position.y = 0.62;
  rowboat.add(rbHull, rbTrim);
  rowboat.position.set(50, 0.08, 24);
  group.add(rowboat);

  const lakePierPost = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.4), mats.goldMat);
  lakePierPost.position.set(44, 2.25, 24);
  group.add(lakePierPost);
  tagInteractable(lakePierPost, 'rg_boat_ride');
  interactables.push({
    id: 'rg_boat_ride',
    kind: 'boat_ride',
    label: 'Royal Lake Gondola Boat',
    actionVerb: 'Board Royal Rowboat',
    position: new THREE.Vector3(44, 2.4, 24),
    radius: 4.8,
    exitPosition: new THREE.Vector3(40, 1.65, 24),
  });

  // ==================== 10. SUNSET VIEWPOINT (NW Cliff Rotunda: -62, -46) ====================
  const svY = 8.0;
  const svDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.55, 14), mats.marbleMat);
  svDeck.position.set(-62, svY - 0.1, -46);
  group.add(svDeck);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.4, 8), mats.marbleMat);
    col.position.set(-62 + Math.cos(a) * 6.8, svY + 2.7, -46 + Math.sin(a) * 6.8);
    group.add(col);
  }
  const svRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 8, 24), mats.marbleMat);
  svRing.rotation.x = Math.PI / 2;
  svRing.position.set(-62, svY + 5.5, -46);
  group.add(svRing);

  const svPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.35, 8), mats.goldMat);
  svPedestal.position.set(-58, svY + 0.68, -42);
  group.add(svPedestal);
  tagInteractable(svPedestal, 'rg_sunset_vista');
  interactables.push({
    id: 'rg_sunset_vista',
    kind: 'viewpoint_vista',
    label: 'Royal Sunset Viewpoint',
    actionVerb: 'Watch Golden Sunset',
    position: new THREE.Vector3(-58, svY + 1.0, -42),
    radius: 4.5,
    viewOrigin: new THREE.Vector3(-56, svY + 4.4, -40),
    viewLookAt: new THREE.Vector3(16, 6.0, -24),
  });
  // Cascading cliff waterfalls tucked cleanly clear of Sunset ramp and Garden Pavilion island
  addSculptedCliff(group, -77, 4.2, -34, 6.5, 6.2, 5.5, mats);
  addWaterfallCascade(group, -75, 7.6, 0, -28, 4.4, 0.35, 0xbef2ff);
  addSculptedCliff(group, 84, 4.2, -20, 7.0, 6.2, 6.0, mats);
  addWaterfallCascade(group, 82, 7.6, 0, -13, 4.8, -0.3, 0xbef2ff);

  return {
    group,
    navBounds: { minX: -84, maxX: 84, minZ: -62, maxZ: 66 },
    sampleWalkableY: sampleRoyalGardenWalkableY,
    getZoneInfo(x: number, z: number) {
      let best = ROYAL_GARDEN_REALM.zones[0];
      let bestD = Infinity;
      for (const zDef of ROYAL_GARDEN_REALM.zones) {
        const d = Math.hypot(x - zDef.spawnX, z - zDef.spawnZ);
        if (d < bestD) {
          bestD = d;
          best = zDef;
        }
      }
      return { locationTitle: best.title, zoneName: best.label };
    },
    getSurfaceType(x: number, z: number) {
      if (Math.hypot(x + 64, z - 26) < 18) return 'grass';
      return 'stone';
    },
    getRideTransform(_ride, elapsed, outPos) {
      const a = elapsed * 0.22;
      outPos.set(56 + Math.cos(a) * 14, 0.78, 22 + Math.sin(a) * 12);
      return { rotY: -a };
    },
    update(_dt: number, elapsed: number) {
      sky.material.uniforms.uTime.value = elapsed;
      water.material.uniforms.uTime.value = elapsed;
      const ba = elapsed * 0.22;
      rowboat.position.set(56 + Math.cos(ba) * 14, 0.08 + Math.sin(elapsed * 2) * 0.05, 22 + Math.sin(ba) * 12);
      rowboat.rotation.y = -ba;
      for (const s of swans) {
        const sa = elapsed * 0.18 + s.ph;
        s.grp.position.set(s.cx + Math.cos(sa) * s.r, 0.06, s.cz + Math.sin(sa) * s.r);
        s.grp.rotation.y = -sa;
      }
    },
    dispose() {
      terrainGeo.dispose();
      terrainMat.dispose();
      sky.material.dispose();
      water.material.dispose();
    },
  };
}
