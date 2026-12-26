import * as THREE from 'three';
import {
  addBench,
  addLampPost,
  addPalmTree,
  addStringLights,
  addTieredFountain,
  addWalkableBridge,
  createRealmSkyDome,
  createRealmWaterMesh,
  createSignboardTexture,
  tagInteractable,
  type RealmMaterialPalette,
} from './realmMaterials';
import {
  GRAND_NIGHT_BAZAAR_REALM,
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
 * City plateau terrain height for Grand Night Bazaar (excludes the southern Harbour Bridge
 * so terrain never spikes up through the sandstone bridge deck).
 */
function sampleBazaarTerrainY(x: number, z: number): number | null {
  // Palace Balcony Viewpoint elevated sandstone terrace & grand stairs (NW: x -74..-38, z -60..-32)
  if (x >= -74 && x <= -40 && z >= -60 && z <= -34) {
    return 7.4;
  }
  if (x >= -56 && x <= -34 && z >= -36 && z <= -14) {
    const t = smoothstep(-16, -35, z);
    return THREE.MathUtils.lerp(2.4, 7.4, t);
  }

  // Main illuminated Bazaar city plateau
  if (x >= -84 && x <= 82 && z >= -48 && z <= 46) {
    if (x < -14 && z > 34) return null;
    if (x > 14 && z > 36) return null;
    const tNorth = smoothstep(38, -36, z);
    return THREE.MathUtils.lerp(1.9, 2.8, tNorth);
  }
  return null;
}

/**
 * Continuous walkable heightfield for Grand Night Bazaar matching the uploaded reference map:
 * - South: Harbour twin-arch bridge -> Grand Bazaar Entrance gatehouse -> Royal Fountain Plaza (Center)
 * - West: Traditional Textile Market (SW) -> Carpet Street (Mid-W) -> Lantern Market (Far W) -> Palace Balcony Viewpoint (NW elevated terrace)
 * - East: Jewellery Market (SE) -> Food Street (E) -> Royal Shopping Arcade (NE glass-vaulted gallery)
 * - North: Festival Courtyard (N performance stage)
 */
export function sampleBazaarWalkableY(x: number, z: number): number | null {
  // 1. Harbour Twin-Arch Entrance Bridge (South: x -7..7, z 44..66)
  if (Math.abs(x) <= 7.2 && z >= 44 && z <= 66) {
    const t = smoothstep(66, 48, z);
    return 1.85 + Math.sin(t * Math.PI) * 0.55;
  }

  return sampleBazaarTerrainY(x, z);
}

export function buildGrandNightBazaarWorld(
  mats: RealmMaterialPalette,
  interactables: RealmInteractable[],
  boxColliders: RealmBoxCollider[],
  circleColliders: RealmCircleCollider[]
): BuiltRealmWorld {
  const group = new THREE.Group();
  group.name = 'GrandNightBazaarPlayableWorld';

  // 1. Warm Starlit Arabian/Indian Night Sky
  const sky = createRealmSkyDome({
    zenith: 0x0b0a24,
    mid: 0x241846,
    horizon: 0x623648,
    stars: true,
    moonDir: [-0.35, 0.38, -0.85],
  });
  group.add(sky.mesh);

  // 2. Shimmering Bazaar Harbour Night Water
  const water = createRealmWaterMesh({
    width: 480,
    depth: 420,
    deepColor: 0x071532,
    shallowColor: 0x103664,
    glowColor: 0xffbe5c,
    glowCenter: [0, 56],
    glowRadius: 36,
    bioluminescentWaves: false,
  });
  water.mesh.position.y = 0;
  group.add(water.mesh);

  // 3. Continuous Mosaic & Sandstone Bazaar Terrain Mesh (city plateau only — harbour bridge spans cleanly!)
  const terrainGeo = new THREE.PlaneGeometry(210, 170, 110, 92);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cTile = new THREE.Color(0xe6c496);
  const cSandstone = new THREE.Color(0xd2a46c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const wy = sampleBazaarTerrainY(vx, vz);
    pos.setY(i, wy !== null ? wy : -2.4);
    tmp.copy(wy !== null ? (Math.hypot(vx, vz - 4) < 22 ? cTile : cSandstone) : new THREE.Color(0x16243a));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: mats.mosaicTileMat.map,
    vertexColors: true,
    roughness: 0.68,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Helper: Domed Sandstone Shop Pavilion
  const addDomedShop = (sx: number, sy: number, sz: number, w: number, h: number, d: number) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.sandstoneMat);
    body.position.set(sx, sy + h * 0.5, sz);
    body.castShadow = true;
    group.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.goldMat);
    dome.position.set(sx, sy + h, sz);
    group.add(dome);
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.46, d + 0.14), mats.warmLampMat);
    win.position.set(sx, sy + h * 0.44, sz);
    group.add(win);
  };

  // ==================== 1. GRAND BAZAAR ENTRANCE (South: 0, 52) ====================
  addWalkableBridge(
    group,
    new THREE.Vector3(0, 1.85, 64),
    new THREE.Vector3(0, 1.9, 44),
    12.5,
    0.55,
    mats.sandstoneMat,
    mats.sandstoneMat,
    mats.warmLampMat
  );
  // Grand Triple-Arch Sandstone Gatehouse
  const gY = 1.95;
  for (const gx of [-11, -5, 5, 11]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 2.8), mats.sandstoneMat);
    pier.position.set(gx, gY + 4.1, 44);
    pier.castShadow = true;
    group.add(pier);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 0.16), mats.crimsonBannerMat);
    banner.position.set(gx, gY + 4.4, 45.6);
    group.add(banner);
  }
  const gateLint = new THREE.Mesh(new THREE.BoxGeometry(25, 2.4, 3.0), mats.sandstoneMat);
  gateLint.position.set(0, gY + 8.6, 44);
  group.add(gateLint);
  const gateDome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.goldMat);
  gateDome.position.set(0, gY + 9.8, 44);
  group.add(gateDome);

  const entSignTex = createSignboardTexture('GRAND NIGHT BAZAAR', 'SHOP · EXPLORE · EXPERIENCE · TOGETHER', '#361614', '#ffbe5c', '#fff6dc');
  const entSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 1.8, 0.28),
    new THREE.MeshStandardMaterial({ map: entSignTex, emissiveMap: entSignTex, emissive: 0xffffff, emissiveIntensity: 0.72 })
  );
  entSign.position.set(0, gY + 8.6, 45.65);
  group.add(entSign);
  tagInteractable(entSign, 'gnb_welcome_sign');
  interactables.push({
    id: 'gnb_welcome_sign',
    kind: 'info_sign',
    label: 'Grand Night Bazaar Directory',
    actionVerb: 'Read Bazaar Guide',
    position: new THREE.Vector3(0, gY + 1.5, 48),
    radius: 5.5,
  });

  // Harbour Sailboat gliding in SW waters
  const harbourBoat = new THREE.Group();
  const hHull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.2), mats.darkWoodMat);
  hHull.position.y = 0.45;
  const hSail = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.8, 3), mats.curtainMat);
  hSail.scale.set(0.15, 1, 1);
  hSail.position.set(0, 3.8, 0.4);
  const hLamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 6), mats.warmLampMat);
  hLamp.position.set(0, 1.4, -2.5);
  harbourBoat.add(hHull, hSail, hLamp);
  harbourBoat.position.set(-42, 0.1, 52);
  group.add(harbourBoat);

  // ==================== 2. ROYAL FOUNTAIN PLAZA (Center: 0, 4) ====================
  const fpY = sampleBazaarWalkableY(0, 4) ?? 2.3;
  addTieredFountain(group, 0, fpY, 4, 6.8, mats.sandstoneMat, mats.cyanGlowMat);
  circleColliders.push({ id: 'gnb_fountain', x: 0, z: 4, radius: 7.2 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPalmTree(group, Math.cos(a) * 14, fpY, 4 + Math.sin(a) * 14, 7.6, Math.cos(a) * 0.4, Math.sin(a) * 0.4, mats);
    circleColliders.push({ id: `gnb_fp_palm_${i}`, x: Math.cos(a) * 14, z: 4 + Math.sin(a) * 14, radius: 0.7 });
  }
  addBench(group, -10, fpY, 12, 0.7, mats.sandstoneMat, mats.goldMat, 'gnb_fountain_seat');
  interactables.push({
    id: 'gnb_fountain_seat',
    kind: 'sit',
    label: 'Royal Fountain Plaza Bench',
    actionVerb: 'Sit by Fountain',
    position: new THREE.Vector3(-10, fpY + 0.6, 12),
    radius: 3.6,
    seatPosition: new THREE.Vector3(-10, fpY + 0.48, 12),
    seatRotationY: 0.7,
    exitPosition: new THREE.Vector3(-8, fpY, 14),
  });

  // ==================== 3. JEWELLERY MARKET (SE: 50, 24) ====================
  const jmY = sampleBazaarWalkableY(50, 24) ?? 2.1;
  addDomedShop(56, jmY, 20, 9, 6.2, 7.5);
  addDomedShop(56, jmY, 30, 9, 5.8, 7.5);
  const jewCase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 1.8), mats.goldMat);
  jewCase.position.set(50, jmY + 0.7, 24);
  group.add(jewCase);
  tagInteractable(jewCase, 'gnb_jewellery_browse');
  interactables.push({
    id: 'gnb_jewellery_browse',
    kind: 'market_browse',
    label: 'Royal Jewellery Showrooms',
    actionVerb: 'Browse Heritage Jewellery',
    position: new THREE.Vector3(50, jmY + 1.0, 24),
    radius: 4.8,
    marketCategory: 'jewellery',
  });

  // ==================== 4. TRADITIONAL TEXTILE MARKET (SW: -44, 20) ====================
  const tmY = sampleBazaarWalkableY(-44, 20) ?? 2.1;
  for (let i = 0; i < 4; i++) {
    const sx = -56 + i * 8.5;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 5.8), mats.canopyMats[i % mats.canopyMats.length]);
    canopy.position.set(sx, tmY + 3.8, 22);
    canopy.rotation.x = 0.14;
    group.add(canopy);
    for (const px of [-3.0, 3.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.8, 6), mats.darkWoodMat);
      post.position.set(sx + px, tmY + 1.9, 24.4);
      group.add(post);
    }
    const silkBolt = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 1.8), mats.canopyMats[(i + 1) % mats.canopyMats.length]);
    silkBolt.position.set(sx, tmY + 0.6, 22);
    group.add(silkBolt);
  }
  const texCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 1.8), mats.canopyMats[2]);
  texCounter.position.set(-44, tmY + 0.6, 22);
  group.add(texCounter);
  tagInteractable(texCounter, 'gnb_textile_browse');
  interactables.push({
    id: 'gnb_textile_browse',
    kind: 'market_browse',
    label: 'Traditional Silk & Saree Stalls',
    actionVerb: 'Browse Indian Textiles',
    position: new THREE.Vector3(-44, tmY + 1.0, 21),
    radius: 4.8,
    marketCategory: 'textiles',
  });

  // ==================== 5. CARPET STREET (West-Mid: -34, -8 — leaves Palace Balcony stairs x:-56..-34 wide open!) ====================
  const csY = sampleBazaarWalkableY(-34, -8) ?? 2.4;
  for (let i = 0; i < 5; i++) {
    const cz = -12 + i * 4.8;
    const mat = mats.carpetMats[i % mats.carpetMats.length];
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.2), mat);
    carpet.position.set(-60, csY + 3.0, cz);
    carpet.rotation.y = Math.PI * 0.5;
    group.add(carpet);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 3.8), mats.darkWoodMat);
    frame.position.set(-60, csY + 5.7, cz);
    group.add(frame);
  }
  const carpetPed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.0), mats.carpetMats[0]);
  carpetPed.position.set(-55, csY + 0.55, -6);
  group.add(carpetPed);
  boxColliders.push({ id: 'gnb_carpet_ped', minX: -56.8, maxX: -53.2, minZ: -7.2, maxZ: -4.8 });
  tagInteractable(carpetPed, 'gnb_carpet_browse');
  interactables.push({
    id: 'gnb_carpet_browse',
    kind: 'market_browse',
    label: 'Carpet Street Tapestries',
    actionVerb: 'Inspect Woven Carpets',
    position: new THREE.Vector3(-55, csY + 1.0, -6),
    radius: 4.8,
    marketCategory: 'carpets',
  });

  // ==================== 6. LANTERN MARKET (Far West: -74, -2) ====================
  const lmY = sampleBazaarWalkableY(-74, -2) ?? 2.3;
  // Western Watchtower
  const watchtower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 13, 8), mats.sandstoneMat);
  watchtower.position.set(-80, lmY + 6.5, -6);
  watchtower.castShadow = true;
  group.add(watchtower);
  circleColliders.push({ id: 'gnb_watchtower', x: -80, z: -6, radius: 5.0 });
  // Dense canopy of colorful glowing paper & glass lanterns
  const lanternMats = [mats.warmLampMat, mats.pinkGlowMat, mats.cyanGlowMat, mats.purpleGlowMat];
  for (let i = 0; i < 24; i++) {
    const lx = -78 + (i % 6) * 3.2;
    const lz = -10 + Math.floor(i / 6) * 5.2;
    const ly = lmY + 4.2 + ((i * 7) % 10) * 0.12;
    const lMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 7), lanternMats[i % lanternMats.length]);
    lMesh.scale.set(0.85, 1.25, 0.85);
    lMesh.position.set(lx, ly, lz);
    group.add(lMesh);
  }
  const lmStand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.2, 8), mats.warmLampMat);
  lmStand.position.set(-72, lmY + 0.6, -2);
  group.add(lmStand);
  tagInteractable(lmStand, 'gnb_lantern_release');
  interactables.push({
    id: 'gnb_lantern_release',
    kind: 'lantern_release',
    label: 'Lantern Market Wish Lamp',
    actionVerb: 'Release Festival Lantern',
    position: new THREE.Vector3(-72, lmY + 1.0, -2),
    radius: 4.8,
  });

  // ==================== 7. FOOD STREET (East: 70, -2) ====================
  const fsY = sampleBazaarWalkableY(70, -2) ?? 2.3;
  for (let i = 0; i < 3; i++) {
    const fz = -12 + i * 10;
    const stall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 4.4), mats.sandstoneMat);
    stall.position.set(76, fsY + 1.4, fz);
    group.add(stall);
    boxColliders.push({ id: `gnb_food_stall_${i}`, minX: 73.1, maxX: 78.9, minZ: fz - 2.3, maxZ: fz + 2.3 });
    const awning = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.8, 6), mats.crimsonBannerMat);
    awning.position.set(76, fsY + 3.6, fz);
    group.add(awning);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 3.4), mats.warmLampMat);
    glow.position.set(73.2, fsY + 1.5, fz);
    group.add(glow);
  }
  const foodOrder = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 4.0), mats.warmLampMat);
  foodOrder.position.set(72, fsY + 0.6, -2);
  group.add(foodOrder);
  tagInteractable(foodOrder, 'gnb_food_order');
  interactables.push({
    id: 'gnb_food_order',
    kind: 'dine',
    label: 'Food Street Spice Kitchen',
    actionVerb: 'Order & Dine',
    position: new THREE.Vector3(70, fsY + 1.0, -2),
    radius: 4.8,
  });
  addBench(group, 65, fsY, 2, Math.PI * 0.5, mats.woodMat, mats.darkWoodMat, 'gnb_food_seat');
  interactables.push({
    id: 'gnb_food_seat',
    kind: 'sit',
    label: 'Food Street Dining Table',
    actionVerb: 'Sit & Feast',
    position: new THREE.Vector3(65, fsY + 0.6, 2),
    radius: 3.4,
    seatPosition: new THREE.Vector3(65, fsY + 0.48, 2),
    seatRotationY: Math.PI * 0.5,
    exitPosition: new THREE.Vector3(62, fsY, 2),
  });

  // ==================== 8. ROYAL SHOPPING ARCADE (NE: 58, -34) ====================
  const arcY = sampleBazaarWalkableY(58, -34) ?? 2.7;
  // Glass-vaulted sandstone arcade tunnel
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.5, 22, 14, 1, true, 0, Math.PI),
    mats.glassMat
  );
  vault.rotation.z = Math.PI / 2;
  vault.rotation.y = Math.PI / 2;
  vault.position.set(58, arcY + 5.8, -36);
  group.add(vault);
  for (const ax of [49, 67]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 22), mats.sandstoneMat);
    wall.position.set(ax, arcY + 3.1, -36);
    group.add(wall);
    boxColliders.push({ id: `gnb_arcade_wall_${ax}`, minX: ax - 1.2, maxX: ax + 1.2, minZ: -47.2, maxZ: -24.8 });
    const shopGlow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 18), mats.warmLampMat);
    shopGlow.position.set(ax, arcY + 2.4, -36);
    group.add(shopGlow);
  }
  const arcPed = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.3, 2.0), mats.goldMat);
  arcPed.position.set(58, arcY + 0.65, -34);
  group.add(arcPed);
  tagInteractable(arcPed, 'gnb_arcade_browse');
  interactables.push({
    id: 'gnb_arcade_browse',
    kind: 'market_browse',
    label: 'Royal Shopping Arcade Boutiques',
    actionVerb: 'Browse Royal Boutiques',
    position: new THREE.Vector3(58, arcY + 1.0, -34),
    radius: 4.8,
    marketCategory: 'arcade',
  });

  // ==================== 9. FESTIVAL COURTYARD (North-Center: 2, -36) ====================
  const fcY = sampleBazaarWalkableY(2, -36) ?? 2.8;
  const fcStage = new THREE.Mesh(new THREE.BoxGeometry(18, 1.0, 10), mats.sandstoneMat);
  fcStage.position.set(2, fcY + 0.5, -38);
  fcStage.receiveShadow = true;
  group.add(fcStage);
  const fcDrapery = new THREE.Mesh(new THREE.BoxGeometry(16, 6.4, 0.6), mats.purpleGlowMat);
  fcDrapery.position.set(2, fcY + 4.2, -43);
  group.add(fcDrapery);
  for (const sx of [-7, 11]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.6, 8), mats.goldMat);
    col.position.set(sx, fcY + 3.8, -33.5);
    group.add(col);
  }
  addStringLights(
    group,
    new THREE.Vector3(-7, fcY + 7.4, -33.5),
    new THREE.Vector3(11, fcY + 7.4, -33.5),
    8,
    0.8,
    mats.warmLampMat
  );
  tagInteractable(fcStage, 'gnb_festival_dance');
  interactables.push({
    id: 'gnb_festival_dance',
    kind: 'dance_stage',
    label: 'Festival Courtyard Stage',
    actionVerb: 'Dance on Stage',
    position: new THREE.Vector3(2, fcY + 1.0, -34),
    radius: 5.8,
  });

  // ==================== 10. PALACE BALCONY VIEWPOINT (NW Terrace: -58, -48) ====================
  const pbY = 7.4;
  const pbDeck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 20), mats.sandstoneMat);
  pbDeck.position.set(-58, pbY - 0.25, -48);
  pbDeck.receiveShadow = true;
  group.add(pbDeck);
  addDomedShop(-62, pbY, -54, 14, 7.2, 8);
  for (let bx = -68; bx <= -46; bx += 5.5) {
    addLampPost(group, bx, pbY, -39, 2.4, mats.goldMat, mats.warmLampMat);
  }
  const pbVista = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 1.35, 8), mats.goldMat);
  pbVista.position.set(-52, pbY + 0.68, -42);
  group.add(pbVista);
  tagInteractable(pbVista, 'gnb_palace_vista');
  interactables.push({
    id: 'gnb_palace_vista',
    kind: 'viewpoint_vista',
    label: 'Palace Balcony Bazaar Viewpoint',
    actionVerb: 'Overlook Grand Bazaar',
    position: new THREE.Vector3(-52, pbY + 1.0, -42),
    radius: 4.5,
    viewOrigin: new THREE.Vector3(-50, pbY + 4.4, -40),
    viewLookAt: new THREE.Vector3(10, 3.0, 12),
  });

  // Floating festival lanterns
  const lanterns: Array<{ mesh: THREE.Mesh; bx: number; bz: number; sp: number; ph: number }> = [];
  const lGeo = new THREE.CylinderGeometry(0.3, 0.22, 0.56, 7);
  for (let i = 0; i < 16; i++) {
    const lx = -65 + ((i * 23) % 135);
    const lz = -45 + ((i * 17) % 90);
    const mesh = new THREE.Mesh(lGeo, mats.warmLampMat);
    mesh.position.set(lx, 11 + (i % 12) * 1.8, lz);
    group.add(mesh);
    lanterns.push({ mesh, bx: lx, bz: lz, sp: 0.42 + (i % 3) * 0.16, ph: i });
  }

  return {
    group,
    navBounds: { minX: -86, maxX: 84, minZ: -62, maxZ: 68 },
    sampleWalkableY: sampleBazaarWalkableY,
    getZoneInfo(x: number, z: number) {
      let best = GRAND_NIGHT_BAZAAR_REALM.zones[0];
      let bestD = Infinity;
      for (const zDef of GRAND_NIGHT_BAZAAR_REALM.zones) {
        const d = Math.hypot(x - zDef.spawnX, z - zDef.spawnZ);
        if (d < bestD) {
          bestD = d;
          best = zDef;
        }
      }
      return { locationTitle: best.title, zoneName: best.label };
    },
    getSurfaceType() {
      return 'stone';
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
      harbourBoat.position.x = -42 + Math.sin(elapsed * 0.16) * 8.5;
      harbourBoat.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
      for (const l of lanterns) {
        l.mesh.position.y += l.sp * dt;
        l.mesh.position.x = l.bx + Math.sin(elapsed * 0.5 + l.ph) * 1.2;
        if (l.mesh.position.y > 46) l.mesh.position.y = 7;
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
