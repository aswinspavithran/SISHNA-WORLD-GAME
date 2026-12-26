import * as THREE from 'three';
import {
  addBench,
  addBlossomTree,
  addLampPost,
  addSculptedCliff,
  addStringLights,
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
  MOONLIT_CASTLE_REALM,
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
 * Landmass-only terrain height for Moonlit Castle (excludes bridges over the river gorge
 * and harbour so terrain never spikes up through bridge decks).
 */
function sampleMoonlitCastleTerrainY(x: number, z: number): number | null {
  // Royal Boat Harbour wooden docks (SE: x 24..54, z 34..54)
  if (x >= 24 && x <= 54 && z >= 34 && z <= 54) {
    return 1.65;
  }

  // Castle Tower Viewpoint cliff plateau & walkway from Castle (NE: x 24..58, z -60..-34)
  if (x >= 24 && x <= 58 && z >= -60 && z <= -34) {
    const t = smoothstep(24, 46, x);
    return THREE.MathUtils.lerp(7.2, 9.2, t);
  }

  // Grand Moonlit Castle upper terrace & grand stairs from Royal Courtyard
  if (Math.abs(x - 2) <= 24 && z >= -60 && z <= -28) {
    return 7.2;
  }
  if (Math.abs(x - 2) <= 10 && z >= -30 && z <= -18) {
    const t = smoothstep(-18, -29, z);
    return THREE.MathUtils.lerp(4.6, 7.2, t);
  }

  // Royal Courtyard & central approach from Entrance
  if (Math.abs(x - 2) <= 24 && z >= -20 && z <= 2) {
    return 4.6;
  }
  if (Math.abs(x + 2) <= 12 && z >= 0 && z <= 64) {
    const t = smoothstep(42, 0, z);
    return THREE.MathUtils.lerp(2.2, 4.6, t);
  }

  // Western Kingdom & Eastern Riverside landmass
  const inLantern = x >= -50 && x <= -10 && z >= -20 && z <= 28;
  const inFerris = x >= -84 && x <= -44 && z >= -4 && z <= 28;
  const inFestival = x >= -80 && x <= -22 && z >= -42 && z <= -8;
  const inRiverside = x >= 60 && x <= 88 && z >= -20 && z <= 38;

  if (!inLantern && !inFerris && !inFestival && !inRiverside) return null;

  if (inFestival) return 3.8;
  if (inFerris) return 2.2;
  if (inRiverside) return 2.4;
  return 3.1;
}

/**
 * Continuous walkable heightfield for Moonlit Castle matching the uploaded reference map:
 * - South: Royal Castle Entrance gatehouse & bridge -> central avenue -> Royal Courtyard -> Grand Moonlit Castle (N cliff)
 * - West: Lantern Garden -> Ferris Wheel Promenade (SW waterfront) & Moonlight Festival Plaza (NW)
 * - East: Waterfall Bridge spanning gorge -> Riverside Walk (E) & Castle Tower Viewpoint (NE cliff) & Royal Boat Harbour (SE)
 */
export function sampleMoonlitCastleWalkableY(x: number, z: number): number | null {
  // 1. Waterfall Bridge spanning east river gorge (x: 22..70, z around -10)
  if (x >= 22 && x <= 70 && Math.abs(z + 10) <= 4.2) {
    const t = (x - 22) / 48;
    return 4.6 + Math.sin(t * Math.PI) * 1.4;
  }

  // 2. Harbour footbridge from Entrance/Riverside to Royal Boat Harbour
  if (x >= 10 && x <= 68 && Math.abs(z - 34) <= 3.6) {
    return 1.9;
  }

  return sampleMoonlitCastleTerrainY(x, z);
}

export function buildMoonlitCastleWorld(
  mats: RealmMaterialPalette,
  interactables: RealmInteractable[],
  boxColliders: RealmBoxCollider[],
  circleColliders: RealmCircleCollider[]
): BuiltRealmWorld {
  const group = new THREE.Group();
  group.name = 'MoonlitCastlePlayableWorld';

  // 1. Magical Starlit Night Sky with Giant Full Moon
  const sky = createRealmSkyDome({
    zenith: 0x080c28,
    mid: 0x1d2358,
    horizon: 0x4b3474,
    stars: true,
    moonDir: [0.38, 0.34, -0.86],
  });
  group.add(sky.mesh);

  // 2. Moonlit River & Royal Harbour Water
  const water = createRealmWaterMesh({
    width: 480,
    depth: 420,
    deepColor: 0x08163a,
    shallowColor: 0x164482,
    glowColor: 0x62d4ff,
    glowCenter: [44, 6],
    glowRadius: 26,
    bioluminescentWaves: false,
  });
  water.mesh.position.y = 0;
  group.add(water.mesh);

  // 3. Continuous Kingdom Terrain Mesh (landmass only — bridges span cleanly over moonlit river!)
  const terrainGeo = new THREE.PlaneGeometry(210, 170, 110, 92);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cStone = new THREE.Color(0xc2bfd4);
  const cGrass = new THREE.Color(0x2d5e48);
  const cCliff = new THREE.Color(0x4e506e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const wy = sampleMoonlitCastleTerrainY(vx, vz);
    pos.setY(i, wy !== null ? wy : -2.4);

    if (wy === null) {
      tmp.copy(cCliff).multiplyScalar(0.5);
    } else if (Math.abs(vx) < 22 || (vx > 22 && Math.abs(vz + 10) < 5)) {
      tmp.copy(cStone);
    } else if (wy > 6.5) {
      tmp.copy(cCliff).lerp(cStone, 0.5);
    } else {
      tmp.copy(cGrass).lerp(cStone, 0.35);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: mats.castleStoneMat.map,
    vertexColors: true,
    roughness: 0.78,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Helper: Castle Spire Tower
  const addCastleTower = (tx: number, ty: number, tz: number, r: number, h: number) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 10), mats.castleStoneMat);
    body.position.set(tx, ty + h * 0.5, tz);
    body.castShadow = true;
    group.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.24, h * 0.52, 10), mats.blueRoofMat);
    roof.position.set(tx, ty + h + h * 0.25, tz);
    roof.castShadow = true;
    group.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), mats.goldMat);
    finial.position.set(tx, ty + h + h * 0.52, tz);
    group.add(finial);
    const win = new THREE.Mesh(new THREE.BoxGeometry(r * 0.55, h * 0.22, r * 2.04), mats.warmLampMat);
    win.position.set(tx, ty + h * 0.62, tz);
    group.add(win);
  };

  // ==================== 1. ROYAL CASTLE ENTRANCE (South: -4, 52) ====================
  const entY = sampleMoonlitCastleWalkableY(-4, 52) ?? 2.2;
  addCastleTower(-11, entY, 48, 2.2, 8.5);
  addCastleTower(3, entY, 48, 2.2, 8.5);
  circleColliders.push(
    { id: 'mc_gate_tower_l', x: -11, z: 48, radius: 2.4 },
    { id: 'mc_gate_tower_r', x: 3, z: 48, radius: 2.4 }
  );
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(12, 2.6, 2.4), mats.castleStoneMat);
  gateArch.position.set(-4, entY + 6.8, 48);
  group.add(gateArch);
  for (const bx of [-8.8, 0.8]) {
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 0.14), mats.purpleBannerMat);
    banner.position.set(bx, entY + 4.4, 49.4);
    group.add(banner);
    addLampPost(group, bx, entY, 52, 3.0, mats.wroughtIronMat, mats.warmLampMat);
  }
  const entSignTex = createSignboardTexture('MOONLIT CASTLE', 'A KINGDOM OF DREAMS AT NIGHT', '#1c1842', '#9cb8ff', '#fff6dc');
  const entSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ map: entSignTex, emissiveMap: entSignTex, emissive: 0xffffff, emissiveIntensity: 0.72 })
  );
  entSign.position.set(-4, entY + 6.8, 49.3);
  group.add(entSign);
  tagInteractable(entSign, 'mc_welcome_sign');
  interactables.push({
    id: 'mc_welcome_sign',
    kind: 'info_sign',
    label: 'Moonlit Castle Royal Directory',
    actionVerb: 'Read Kingdom Guide',
    position: new THREE.Vector3(-4, entY + 1.5, 50),
    radius: 5.5,
  });

  // ==================== 2. GRAND MOONLIT CASTLE (North Cliff: 2, -48) ====================
  const castleY = 7.2;
  const keep = new THREE.Mesh(new THREE.BoxGeometry(26, 14, 14), mats.castleStoneMat);
  keep.position.set(2, castleY + 7, -54);
  keep.castShadow = true;
  group.add(keep);
  boxColliders.push({ id: 'mc_castle_keep', minX: -11.5, maxX: 15.5, minZ: -61.5, maxZ: -46.5 });
  // Warm illuminated castle portal & arched windows
  const portalGlow = new THREE.Mesh(new THREE.BoxGeometry(4.8, 6.2, 0.6), mats.warmLampMat);
  portalGlow.position.set(2, castleY + 3.1, -46.8);
  group.add(portalGlow);
  for (const wx of [-8, -4, 8, 12]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.4, 0.4), mats.warmLampMat);
    win.position.set(wx, castleY + 9.2, -46.9);
    group.add(win);
  }
  addCastleTower(2, castleY + 12, -55, 3.8, 16);
  addCastleTower(-9, castleY + 4, -50, 2.8, 15);
  addCastleTower(13, castleY + 4, -50, 2.8, 15);
  addCastleTower(-14, castleY, -46, 2.4, 12);
  addCastleTower(18, castleY, -46, 2.4, 12);

  // ==================== 3. ROYAL COURTYARD (Center-North: 2, -14) ====================
  addTieredFountain(group, 2, 4.6, -15, 4.8, mats.castleStoneMat, mats.cyanGlowMat);
  circleColliders.push({ id: 'mc_courtyard_fountain', x: 2, z: -15, radius: 5.2 });
  for (const [bx, bz, rot, idx] of [
    [-6, -11, 0.6, 0],
    [10, -11, -0.6, 1],
  ] as Array<[number, number, number, number]>) {
    addBench(group, bx, 4.6, bz, rot, mats.marbleMat, mats.goldMat, `mc_courtyard_seat_${idx}`);
    interactables.push({
      id: `mc_courtyard_seat_${idx}`,
      kind: 'sit',
      label: 'Royal Courtyard Marble Bench',
      actionVerb: 'Sit by Fountain',
      position: new THREE.Vector3(bx, 5.1, bz),
      radius: 3.4,
      seatPosition: new THREE.Vector3(bx, 5.08, bz),
      seatRotationY: rot,
      exitPosition: new THREE.Vector3(bx, 4.6, bz + 2.2),
    });
  }

  // ==================== 4. WATERFALL BRIDGE (East: x 22..70, z = -10) & HARBOUR BRIDGE (z = 34) ====================
  addWalkableBridge(
    group,
    new THREE.Vector3(22, 4.6, -10),
    new THREE.Vector3(70, 4.6, -10),
    6.4,
    1.4,
    mats.castleStoneMat,
    mats.castleStoneMat,
    mats.warmLampMat
  );
  addWalkableBridge(
    group,
    new THREE.Vector3(10, 1.9, 34),
    new THREE.Vector3(64, 1.9, 34),
    5.4,
    0.45,
    mats.woodMat,
    mats.darkWoodMat,
    mats.warmLampMat
  );
  // Cascading waterfalls tucked cleanly in the gorge (zero overlap with Castle Tower Viewpoint walkway!)
  addSculptedCliff(group, 34, 4.2, -23, 7.2, 6.4, 5.4, mats);
  addSculptedCliff(group, 54, 4.6, -24, 7.8, 6.8, 5.4, mats);
  addWaterfallCascade(group, 34, 9.6, 0, -18, 5.2, 0, 0x70e8ff);
  addWaterfallCascade(group, 52, 10.4, 0, -19, 5.8, -0.18, 0x70e8ff);

  // ==================== 5. MOONLIGHT FESTIVAL PLAZA (NW: -62, -26) ====================
  const festY = 3.8;
  const stage = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 9), mats.darkWoodMat);
  stage.position.set(-62, festY + 0.45, -31);
  stage.receiveShadow = true;
  group.add(stage);
  const stageBackdrop = new THREE.Mesh(new THREE.BoxGeometry(12, 5.6, 0.5), mats.purpleGlowMat);
  stageBackdrop.position.set(-62, festY + 3.6, -35);
  group.add(stageBackdrop);
  for (const sx of [-69, -55]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.4, 7), mats.goldMat);
    pillar.position.set(sx, festY + 3.2, -27);
    group.add(pillar);
  }
  addStringLights(
    group,
    new THREE.Vector3(-69, festY + 6.2, -27),
    new THREE.Vector3(-55, festY + 6.2, -27),
    7,
    0.7,
    mats.warmLampMat
  );
  // Festival tents
  for (const [tx, tz, cIdx] of [
    [-74, -22, 0],
    [-48, -22, 2],
  ]) {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.2, 6), mats.canopyMats[cIdx]);
    tent.position.set(tx, festY + 3.8, tz);
    group.add(tent);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 6), mats.curtainMat);
    base.position.set(tx, festY + 1.1, tz);
    group.add(base);
  }
  tagInteractable(stage, 'mc_festival_dance');
  interactables.push({
    id: 'mc_festival_dance',
    kind: 'dance_stage',
    label: 'Moonlight Festival Stage',
    actionVerb: 'Dance on Stage',
    position: new THREE.Vector3(-62, festY + 1.0, -29),
    radius: 5.5,
  });

  // Two drifting hot-air balloons above Moonlight Festival Plaza
  const balloons: Array<{ grp: THREE.Group; baseY: number; phase: number }> = [];
  for (const [bx, by, bz, col, ph] of [
    [-58, 26, -42, 0xe864a8, 0],
    [-46, 31, -48, 0x8664f0, 2.1],
  ] as Array<[number, number, number, number, number]>) {
    const bGrp = new THREE.Group();
    const env = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 14, 12),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.55 })
    );
    env.scale.set(1, 1.22, 1);
    bGrp.add(env);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), mats.darkWoodMat);
    basket.position.y = -4.6;
    bGrp.add(basket);
    bGrp.position.set(bx, by, bz);
    group.add(bGrp);
    balloons.push({ grp: bGrp, baseY: by, phase: ph });
  }

  // ==================== 6. FERRIS WHEEL PROMENADE (Far West: -74, 14) ====================
  const fwY = 2.2;
  const fwCenter = new THREE.Vector3(-76, fwY + 12.5, 14);
  const fwRadius = 10.5;
  const fwWheel = new THREE.Group();
  fwWheel.position.copy(fwCenter);
  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(fwRadius, 0.38, 8, 36), mats.pinkGlowMat);
  fwWheel.add(rimOuter);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(fwRadius * 0.65, 0.22, 6, 24), mats.goldMat);
  fwWheel.add(rimInner);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, fwRadius * 2, 5), mats.goldMat);
    spoke.rotation.z = a;
    fwWheel.add(spoke);
  }
  const cabins: THREE.Group[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cab = new THREE.Group();
    cab.position.set(Math.cos(a) * fwRadius, Math.sin(a) * fwRadius, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 1.6), mats.goldMat);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.66), mats.warmLampMat);
    cab.add(box, glow);
    fwWheel.add(cab);
    cabins.push(cab);
  }
  group.add(fwWheel);
  // A-frame support legs
  for (const sz of [-1.4, 1.4]) {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 14, 6), mats.castleStoneMat);
      leg.position.set(fwCenter.x + sx * 3.4, fwY + 6.4, fwCenter.z + sz);
      leg.rotation.z = sx * 0.26;
      group.add(leg);
    }
  }
  const fwBoardStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.2), mats.pinkGlowMat);
  fwBoardStand.position.set(-70, fwY + 0.6, 14);
  group.add(fwBoardStand);
  tagInteractable(fwBoardStand, 'mc_ferris_ride');
  interactables.push({
    id: 'mc_ferris_ride',
    kind: 'ferris_ride',
    label: 'Moonlit Ferris Wheel',
    actionVerb: 'Board Ferris Wheel',
    position: new THREE.Vector3(-70, fwY + 1.0, 14),
    radius: 5.0,
    exitPosition: new THREE.Vector3(-67, fwY, 14),
  });

  // ==================== 7. LANTERN GARDEN (West-Center: -34, 8) ====================
  const lgY = 3.1;
  const lgGazebo = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.35, 8), mats.woodMat);
  lgGazebo.position.set(-34, lgY + 0.18, 8);
  group.add(lgGazebo);
  const lgRoof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 2.6, 8), mats.blueRoofMat);
  lgRoof.position.set(-34, lgY + 4.8, 8);
  group.add(lgRoof);
  const lgLantern = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mats.warmLampMat);
  lgLantern.position.set(-34, lgY + 2.6, 8);
  group.add(lgLantern);
  tagInteractable(lgLantern, 'mc_lantern_release');
  interactables.push({
    id: 'mc_lantern_release',
    kind: 'lantern_release',
    label: 'Lantern Garden Wish Shrine',
    actionVerb: 'Release Sky Lantern',
    position: new THREE.Vector3(-34, lgY + 1.4, 8),
    radius: 4.5,
  });
  addBlossomTree(group, -42, lgY, 4, 1.35, true, mats);
  addBlossomTree(group, -26, lgY, 12, 1.3, true, mats);
  addBlossomTree(group, -30, lgY, 0, 1.2, true, mats);

  // ==================== 8. CASTLE TOWER VIEWPOINT (NE Cliff Spire: 48, -52) ====================
  const tvY = 9.2;
  addCastleTower(52, tvY, -55, 3.2, 13);
  const tvDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.6, 0.5, 12), mats.castleStoneMat);
  tvDeck.position.set(48, tvY - 0.1, -50);
  group.add(tvDeck);
  const tvScope = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.4, 8), mats.goldMat);
  tvScope.position.set(45, tvY + 0.7, -47);
  group.add(tvScope);
  tagInteractable(tvScope, 'mc_tower_vista');
  interactables.push({
    id: 'mc_tower_vista',
    kind: 'viewpoint_vista',
    label: 'Castle Tower Kingdom Viewpoint',
    actionVerb: 'Gaze Over Kingdom',
    position: new THREE.Vector3(45, tvY + 1.0, -47),
    radius: 4.5,
    viewOrigin: new THREE.Vector3(44, tvY + 4.8, -45),
    viewLookAt: new THREE.Vector3(-12, 5.0, 12),
  });

  // ==================== 9. RIVERSIDE WALK (Far East: 74, 14) ====================
  const rwY = 2.4;
  const rwGazeboRoof = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.goldMat);
  rwGazeboRoof.position.set(78, rwY + 4.0, 14);
  group.add(rwGazeboRoof);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.0, 6), mats.marbleMat);
    col.position.set(78 + Math.cos(a) * 3.4, rwY + 2.0, 14 + Math.sin(a) * 3.4);
    group.add(col);
  }
  addBench(group, 75, rwY, 14, -Math.PI * 0.5, mats.marbleMat, mats.goldMat, 'mc_riverside_seat');
  interactables.push({
    id: 'mc_riverside_seat',
    kind: 'sit',
    label: 'Riverside Walk Gazebo',
    actionVerb: 'Sit by River',
    position: new THREE.Vector3(75, rwY + 0.6, 14),
    radius: 4.0,
    seatPosition: new THREE.Vector3(75, rwY + 0.48, 14),
    seatRotationY: -Math.PI * 0.5,
    exitPosition: new THREE.Vector3(72, rwY, 14),
  });
  addBlossomTree(group, 72, rwY, 4, 1.25, true, mats);
  addBlossomTree(group, 76, rwY, 24, 1.3, true, mats);

  // ==================== 10. ROYAL BOAT HARBOUR (SE: 38, 44) ====================
  const hbY = 1.65;
  const dock = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 14), mats.woodMat);
  dock.position.set(38, hbY - 0.15, 44);
  dock.receiveShadow = true;
  group.add(dock);
  addLampPost(group, 30, hbY, 39, 3.0, mats.darkWoodMat, mats.warmLampMat);
  addLampPost(group, 46, hbY, 39, 3.0, mats.darkWoodMat, mats.warmLampMat);

  // Boardable Royal Sailboat cruising harbour loop
  const royalBoat = new THREE.Group();
  const boatHull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 6.0), mats.darkWoodMat);
  boatHull.position.y = 0.42;
  royalBoat.add(boatHull);
  const boatTrim = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 5.8), mats.goldMat);
  boatTrim.position.y = 0.82;
  royalBoat.add(boatTrim);
  const boatMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.2, 6), mats.woodMat);
  boatMast.position.y = 3.6;
  royalBoat.add(boatMast);
  const boatSail = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.0, 3), mats.curtainMat);
  boatSail.scale.set(0.14, 1, 1);
  boatSail.position.set(0, 3.8, 0.5);
  royalBoat.add(boatSail);
  const boatLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mats.warmLampMat);
  boatLamp.position.set(0, 1.4, 2.7);
  royalBoat.add(boatLamp);
  royalBoat.position.set(42, 0.1, 56);
  group.add(royalBoat);

  const harbourSign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.6), mats.goldMat);
  harbourSign.position.set(42, hbY + 0.6, 50);
  group.add(harbourSign);
  tagInteractable(harbourSign, 'mc_boat_ride');
  interactables.push({
    id: 'mc_boat_ride',
    kind: 'boat_ride',
    label: 'Royal Moonlit Sailboat',
    actionVerb: 'Board Royal Sailboat',
    position: new THREE.Vector3(42, hbY + 0.8, 50),
    radius: 4.8,
    exitPosition: new THREE.Vector3(42, hbY, 47),
  });

  // Floating sky lanterns
  const lanterns: Array<{ mesh: THREE.Mesh; bx: number; bz: number; sp: number; ph: number }> = [];
  const lGeo = new THREE.CylinderGeometry(0.3, 0.2, 0.54, 7);
  for (let i = 0; i < 18; i++) {
    const lx = -65 + ((i * 21) % 140);
    const lz = -55 + ((i * 19) % 100);
    const mesh = new THREE.Mesh(lGeo, mats.warmLampMat);
    mesh.position.set(lx, 10 + (i % 15) * 1.6, lz);
    group.add(mesh);
    lanterns.push({ mesh, bx: lx, bz: lz, sp: 0.45 + (i % 3) * 0.15, ph: i });
  }

  return {
    group,
    navBounds: { minX: -86, maxX: 90, minZ: -62, maxZ: 66 },
    sampleWalkableY: sampleMoonlitCastleWalkableY,
    getZoneInfo(x: number, z: number) {
      let best = MOONLIT_CASTLE_REALM.zones[0];
      let bestD = Infinity;
      for (const zDef of MOONLIT_CASTLE_REALM.zones) {
        const d = Math.hypot(x - zDef.spawnX, z - zDef.spawnZ);
        if (d < bestD) {
          bestD = d;
          best = zDef;
        }
      }
      return { locationTitle: best.title, zoneName: best.label };
    },
    getSurfaceType(x: number, z: number) {
      if (x >= 24 && z >= 34) return 'wood';
      if (x < -20 && z > -10 && z < 24) return 'grass';
      return 'stone';
    },
    getRideTransform(ride, elapsed, outPos) {
      if (ride === 'ferris_ride') {
        const ang = elapsed * 0.28;
        outPos.set(
          fwCenter.x + Math.cos(ang) * fwRadius,
          fwCenter.y + Math.sin(ang) * fwRadius - 0.5,
          fwCenter.z
        );
        return { rotY: Math.PI * 0.5 };
      }
      const a = elapsed * 0.22;
      const rx = 44 + Math.cos(a) * 18;
      const rz = 66 + Math.sin(a) * 11;
      outPos.set(rx, 0.95, rz);
      return { rotY: -a };
    },
    releaseLantern(x, y, z) {
      const mesh = new THREE.Mesh(lGeo, mats.warmLampMat);
      mesh.position.set(x, y + 1.4, z);
      group.add(mesh);
      lanterns.push({ mesh, bx: x, bz: z, sp: 1.3, ph: Math.random() * 6 });
    },
    update(dt: number, elapsed: number) {
      sky.material.uniforms.uTime.value = elapsed;
      water.material.uniforms.uTime.value = elapsed;
      const fwAng = elapsed * 0.28;
      fwWheel.rotation.z = fwAng;
      for (const cab of cabins) {
        cab.rotation.z = -fwAng;
      }
      const ba = elapsed * 0.22;
      royalBoat.position.set(44 + Math.cos(ba) * 18, 0.1 + Math.sin(elapsed * 2) * 0.08, 66 + Math.sin(ba) * 11);
      royalBoat.rotation.y = -ba;
      for (const b of balloons) {
        b.grp.position.y = b.baseY + Math.sin(elapsed * 0.7 + b.phase) * 1.4;
      }
      for (const l of lanterns) {
        l.mesh.position.y += l.sp * dt;
        l.mesh.position.x = l.bx + Math.sin(elapsed * 0.5 + l.ph) * 1.2;
        if (l.mesh.position.y > 46) l.mesh.position.y = 6;
      }
    },
    dispose() {
      terrainGeo.dispose();
      terrainMat.dispose();
      lGeo.dispose();
      sky.material.dispose();
      water.material.dispose();
    },
  };
}
