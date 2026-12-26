import * as THREE from 'three';
import {
  addBench,
  addLampPost,
  addPalmTree,
  addSculptedCliff,
  addStringLights,
  addWalkableBridge,
  addWaterfallCascade,
  createRealmSkyDome,
  createRealmWaterMesh,
  createSignboardTexture,
  tagInteractable,
  type RealmMaterialPalette,
} from './realmMaterials';
import {
  STARLIGHT_BEACH_REALM,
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
 * Natural island/beach/cliff landmass height ONLY (excludes bridges, piers, and elevated boardwalk)
 * so the sand terrain mesh never spikes up through wooden structures or the glowing lagoon!
 */
function sampleStarlightTerrainY(x: number, z: number): number | null {
  // Sunset Viewing Deck NW cliff plateau & stepped hillside ramp
  if (Math.hypot(x + 68, z + 48) <= 13.5) {
    return 7.6;
  }
  if (x >= -72 && x <= -48 && z >= -48 && z <= -12) {
    const t = smoothstep(-14, -44, z);
    return THREE.MathUtils.lerp(2.4, 7.6, t);
  }

  const inWestHill = x >= -82 && x <= -34 && z >= -26 && z <= 64;
  const inCabanaTerrace = x >= -48 && x <= 26 && z >= -38 && z <= -6;
  const inShore = x >= -44 && x <= 38 && z >= -8 && z <= 36;
  const inSouthShore = x >= -68 && x <= 38 && z >= 28 && z <= 62;
  const inRestProm = x >= 22 && x <= 53 && z >= -26 && z <= 12;
  const inLagoonWestBank = x >= 22 && x <= 36 && z >= 10 && z <= 48;

  if (!inWestHill && !inCabanaTerrace && !inShore && !inSouthShore && !inRestProm && !inLagoonWestBank) {
    return null;
  }

  // Carve Bioluminescent Lagoon water basin cleanly
  const dLagoon = Math.hypot((x - 50) / 16, (z - 36) / 14);
  if (dLagoon < 0.90) return null;

  // Carve Moonlit Shore crescent bay water tongue
  const dBayWater = Math.hypot((x + 14) / 16, (z - 32) / 10);
  if (dBayWater < 0.72) return null;

  let y = 1.05;
  if (x < -42) {
    y = THREE.MathUtils.lerp(1.3, 2.5, smoothstep(-42, -72, x));
  }
  if (z < -12 && x > -46 && x < 24) {
    y = Math.max(y, THREE.MathUtils.lerp(1.4, 2.35, smoothstep(-10, -28, z)));
  }
  if (x > 24 && z > -26 && z < 10) {
    y = Math.max(y, THREE.MathUtils.lerp(1.4, 2.55, smoothstep(24, 34, x)));
  }
  const dShoreCenter = Math.hypot((x + 6) / 22, (z - 18) / 16);
  if (dShoreCenter < 1.0) {
    y = THREE.MathUtils.lerp(y, 0.72, smoothstep(1.0, 0.25, dShoreCenter) * 0.75);
  }
  return y;
}

/**
 * Continuous walkable heightfield for Starlight Beach matching the uploaded reference map:
 * - West hillside: Beach Arrival Point (SW) -> Palm Tree Lounge (W) -> Hammock Garden (Mid-W) -> Sunset Viewing Deck (NW cliff)
 * - Center: Moonlit Shore crescent bay -> Ocean Boardwalk -> Luxury Beach Cabanas (N terrace)
 * - East: Beachside Restaurant promontory -> Lantern Pier (far E over ocean) & Bioluminescent Lagoon (SE cove with arched bridge)
 */
export function sampleStarlightWalkableY(x: number, z: number): number | null {
  // 1. Lantern Pier (wooden pier extending far east from restaurant promontory, x: 50..88)
  if (x >= 49 && x <= 86 && Math.abs(z + 14) <= 3.6) {
    if (x < 52) {
      return THREE.MathUtils.lerp(2.55, 2.15, smoothstep(49, 52, x));
    }
    return 2.15;
  }
  if (Math.hypot(x - 86, z + 14) <= 5.5) {
    return 2.15;
  }

  // 2. Arched timber bridge over Bioluminescent Lagoon (x: 32..62, z around 34)
  if (x >= 32 && x <= 62 && Math.abs(z - 34) <= 2.6) {
    const t = (x - 32) / 30;
    const arch = Math.sin(t * Math.PI) * 2.1;
    return 1.45 + arch;
  }

  // 3. Bioluminescent Lagoon eastern waterside gazebo deck
  if (Math.hypot(x - 64, z - 34) <= 5.5) {
    return 1.45;
  }

  // 4. Beachside Restaurant level timber terrace (x: 30..50, z: -20..-4)
  if (x >= 30 && x <= 50 && z >= -20 && z <= -4) {
    return 2.55;
  }

  // 5. Ocean Boardwalk (elevated timber promenade connecting Cabanas & Center to Restaurant west edge)
  if (x >= -44 && x <= 30 && Math.abs(z + 10) <= 3.4) {
    if (x > 26) {
      return THREE.MathUtils.lerp(2.0, 2.55, smoothstep(26, 30, x));
    }
    return 2.0;
  }

  return sampleStarlightTerrainY(x, z);
}

export function buildStarlightBeachWorld(
  mats: RealmMaterialPalette,
  interactables: RealmInteractable[],
  boxColliders: RealmBoxCollider[],
  circleColliders: RealmCircleCollider[]
): BuiltRealmWorld {
  const group = new THREE.Group();
  group.name = 'StarlightBeachPlayableWorld';

  // 1. Starry Night Sky Dome with Radiant Full Moon
  const sky = createRealmSkyDome({
    zenith: 0x060b24,
    mid: 0x1a2052,
    horizon: 0x64325c,
    stars: true,
    moonDir: [0.44, 0.26, -0.86],
  });
  group.add(sky.mesh);

  // 2. Bioluminescent Starlight Ocean & Glowing Lagoon
  const water = createRealmWaterMesh({
    width: 480,
    depth: 420,
    deepColor: 0x041230,
    shallowColor: 0x083462,
    glowColor: 0x26f4ff,
    glowCenter: [50, 36],
    glowRadius: 22,
    bioluminescentWaves: true,
  });
  water.mesh.position.y = 0;
  group.add(water.mesh);

  // 3. Sculpted Continuous Terrain Mesh (landmass only — bridges & piers span cleanly over water!)
  const segX = 110;
  const segZ = 92;
  const terrainGeo = new THREE.PlaneGeometry(210, 170, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(0xdcc7a0);
  const cGrass = new THREE.Color(0x2d683c);
  const cRock = new THREE.Color(0x52586c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const wy = sampleStarlightTerrainY(vx, vz);
    const y = wy !== null ? wy : -2.4;
    pos.setY(i, y);

    if (y < 0.2) {
      tmp.copy(cSand).multiplyScalar(0.7);
    } else if (y > 4.2) {
      tmp.copy(cRock).lerp(cGrass, 0.35);
    } else if (vx < -46 || (vx > 28 && vz < 8)) {
      tmp.copy(cGrass).lerp(cSand, 0.25);
    } else {
      tmp.copy(cSand);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: mats.sandMat.map,
    vertexColors: true,
    roughness: 0.88,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Helper to add a thatched cabana
  const addCabana = (cx: number, cz: number, rotY: number, idx: number) => {
    const cy = sampleStarlightWalkableY(cx, cz) ?? 2.2;
    const g = new THREE.Group();
    g.position.set(cx, cy, cz);
    g.rotation.y = rotY;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 5.6), mats.woodMat);
    deck.position.y = 0.17;
    deck.receiveShadow = true;
    g.add(deck);
    for (const px of [-3.0, 3.0]) {
      for (const pz of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 6), mats.darkWoodMat);
        post.position.set(px, 1.95, pz);
        post.castShadow = true;
        g.add(post);
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.1, 0.22), mats.curtainMat);
        drape.position.set(px * 0.9, 1.85, pz * 0.9);
        g.add(drape);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.4, 4), mats.thatchMat);
    roof.position.y = 4.95;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    const daybed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 2.1), mats.curtainMat);
    daybed.position.set(0, 0.62, -0.4);
    daybed.castShadow = true;
    g.add(daybed);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mats.warmLampMat);
    lamp.position.set(0, 3.5, 0);
    g.add(lamp);

    const id = `sb_cabana_${idx}`;
    tagInteractable(daybed, id);
    interactables.push({
      id,
      kind: 'sit',
      label: `Luxury Beach Cabana #${idx + 1}`,
      actionVerb: 'Relax in Cabana',
      position: new THREE.Vector3(cx, cy + 0.7, cz),
      radius: 4.0,
      seatPosition: new THREE.Vector3(cx, cy + 0.58, cz - 0.3),
      seatRotationY: rotY,
      exitPosition: new THREE.Vector3(cx, cy, cz + 3.4),
    });
    group.add(g);
  };

  // ==================== 1. BEACH ARRIVAL POINT (SW: -62, 52) ====================
  const arrY = sampleStarlightWalkableY(-62, 52) ?? 1.8;
  const arrGroup = new THREE.Group();
  arrGroup.position.set(-62, arrY, 56);
  for (const sx of [-4.2, 4.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), mats.darkWoodMat);
    pillar.position.set(sx, 2.6, 0);
    pillar.castShadow = true;
    arrGroup.add(pillar);
    addLampPost(arrGroup, sx, 0, 1.2, 2.6, mats.darkWoodMat, mats.warmLampMat);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 1.2), mats.darkWoodMat);
  beam.position.set(0, 5.3, 0);
  arrGroup.add(beam);
  const archThatch = new THREE.Mesh(new THREE.ConeGeometry(6.8, 1.7, 4), mats.thatchMat);
  archThatch.scale.set(1.25, 1, 0.52);
  archThatch.rotation.y = Math.PI / 4;
  archThatch.position.set(0, 6.45, 0);
  arrGroup.add(archThatch);

  const signTex = createSignboardTexture('STARLIGHT BEACH', 'WHERE WAVES GLOW & DREAMS FLOW', '#2a1c12', '#ffd47e', '#fff7e0');
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.7, 0.25),
    new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.72 })
  );
  signMesh.position.set(0, 4.7, 0.65);
  arrGroup.add(signMesh);
  tagInteractable(signMesh, 'sb_welcome_sign');
  interactables.push({
    id: 'sb_welcome_sign',
    kind: 'info_sign',
    label: 'Starlight Beach Directory',
    actionVerb: 'Read Guide',
    position: new THREE.Vector3(-62, arrY + 1.5, 55),
    radius: 5.5,
  });
  group.add(arrGroup);

  // ==================== 2. MOONLIT SHORE (Center: -6, 18) ====================
  const loungerSpots: Array<[number, number, number]> = [
    [-16, 16, 0.25],
    [-4, 15, 0.1],
    [8, 14, -0.2],
    [18, 12, -0.3],
  ];
  loungerSpots.forEach(([lx, lz, rot], idx) => {
    const ly = sampleStarlightWalkableY(lx, lz) ?? 0.8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 6), mats.woodMat);
    pole.position.set(lx, ly + 1.5, lz - 0.8);
    group.add(pole);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.85, 8), mats.curtainMat);
    umbrella.position.set(lx, ly + 3.1, lz - 0.8);
    umbrella.castShadow = true;
    group.add(umbrella);
    const lounger = addBench(group, lx, ly, lz + 0.6, rot, mats.curtainMat, mats.woodMat, `sb_lounger_${idx}`);
    lounger.scale.set(1.1, 0.72, 1.3);
    interactables.push({
      id: `sb_lounger_${idx}`,
      kind: 'sit',
      label: `Moonlit Shore Lounger`,
      actionVerb: 'Sit & Watch Waves',
      position: new THREE.Vector3(lx, ly + 0.5, lz + 0.6),
      radius: 3.2,
      seatPosition: new THREE.Vector3(lx, ly + 0.35, lz + 0.6),
      seatRotationY: rot,
      exitPosition: new THREE.Vector3(lx, ly, lz + 2.2),
    });
  });

  // ==================== 3. LUXURY BEACH CABANAS (North-Center: -34..8, -28) ====================
  addCabana(-34, -29, 0.18, 0);
  addCabana(-20, -30, 0.08, 1);
  addCabana(-6, -29, -0.05, 2);
  addCabana(8, -27, -0.14, 3);

  // ==================== 5. OCEAN BOARDWALK (Elevated timber promenade z = -10, x: -44..30) ====================
  const bwMesh = new THREE.Mesh(new THREE.BoxGeometry(74, 0.38, 6.2), mats.woodMat);
  bwMesh.position.set(-7, 1.82, -10);
  bwMesh.receiveShadow = true;
  group.add(bwMesh);
  for (let bx = -40; bx <= 26; bx += 11) {
    addLampPost(group, bx, 2.0, -12.8, 2.8, mats.darkWoodMat, mats.warmLampMat);
    if (bx < 26) {
      addStringLights(
        group,
        new THREE.Vector3(bx, 4.7, -12.8),
        new THREE.Vector3(bx + 11, 4.7, -12.8),
        5,
        0.55,
        mats.warmLampMat
      );
    }
  }

  // ==================== 6. PALM TREE LOUNGE (West: -64, 14) ====================
  const loungeY = sampleStarlightWalkableY(-64, 14) ?? 2.2;
  const loungeDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.4, 16), mats.woodMat);
  loungeDeck.position.set(-64, loungeY + 0.2, 14);
  loungeDeck.receiveShadow = true;
  group.add(loungeDeck);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.0, 6), mats.darkWoodMat);
    post.position.set(-64 + Math.cos(a) * 6.2, loungeY + 2.2, 14 + Math.sin(a) * 6.2);
    group.add(post);
  }
  const loungeRoof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.2, 12), mats.thatchMat);
  loungeRoof.position.set(-64, loungeY + 5.7, 14);
  loungeRoof.castShadow = true;
  group.add(loungeRoof);
  addBench(group, -64, loungeY + 0.4, 14, Math.PI * 0.5, mats.curtainMat, mats.darkWoodMat, 'sb_palm_lounge_seat');
  interactables.push({
    id: 'sb_palm_lounge_seat',
    kind: 'sit',
    label: 'Palm Tree Lounge Pavilion',
    actionVerb: 'Relax in Lounge',
    position: new THREE.Vector3(-64, loungeY + 0.8, 14),
    radius: 4.5,
    seatPosition: new THREE.Vector3(-64, loungeY + 0.88, 14),
    seatRotationY: Math.PI * 0.5,
    exitPosition: new THREE.Vector3(-59, loungeY, 14),
  });

  // ==================== 7. HAMMOCK GARDEN (Mid-West Hillside: -64, -14 — clear of boardwalk & ramp!) ====================
  const hamY = sampleStarlightWalkableY(-64, -14) ?? 2.4;
  for (const [hx, hz, idx] of [
    [-66, -16, 0],
    [-62, -6, 1],
  ] as Array<[number, number, number]>) {
    addPalmTree(group, hx - 2.6, hamY, hz, 7.5, -0.4, 0.2, mats);
    addPalmTree(group, hx + 2.6, hamY, hz, 7.5, 0.4, -0.2, mats);
    circleColliders.push(
      { id: `sb_ham_p1_${idx}`, x: hx - 2.6, z: hz, radius: 0.55 },
      { id: `sb_ham_p2_${idx}`, x: hx + 2.6, z: hz, radius: 0.55 }
    );
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(hx - 2.3, hamY + 1.4, hz),
      new THREE.Vector3(hx, hamY + 0.65, hz),
      new THREE.Vector3(hx + 2.3, hamY + 1.4, hz)
    );
    const hammock = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.42, 6, false), mats.curtainMat);
    hammock.scale.set(1, 0.35, 1.5);
    group.add(hammock);
    addStringLights(
      group,
      new THREE.Vector3(hx - 2.5, hamY + 4.4, hz),
      new THREE.Vector3(hx + 2.5, hamY + 4.4, hz),
      5,
      0.5,
      mats.warmLampMat
    );
    const id = `sb_hammock_${idx}`;
    tagInteractable(hammock, id);
    interactables.push({
      id,
      kind: 'sit',
      label: `Hammock Garden Sway #${idx + 1}`,
      actionVerb: 'Rest in Hammock',
      position: new THREE.Vector3(hx, hamY + 0.9, hz),
      radius: 3.6,
      seatPosition: new THREE.Vector3(hx, hamY + 0.72, hz),
      seatRotationY: 0,
      exitPosition: new THREE.Vector3(hx, hamY, hz + 2.5),
    });
  }

  // ==================== 8. BEACHSIDE RESTAURANT (East Promontory: 40, -12, y = 2.55) ====================
  const restY = 2.55;
  const restDeck = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 16), mats.woodMat);
  restDeck.position.set(40, restY - 0.25, -12);
  restDeck.receiveShadow = true;
  group.add(restDeck);
  for (const px of [31, 40, 49]) {
    for (const pz of [-19, -5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.8, 7), mats.darkWoodMat);
      col.position.set(px, restY + 2.4, pz);
      col.castShadow = true;
      group.add(col);
    }
  }
  const restRoof = new THREE.Mesh(new THREE.ConeGeometry(14.5, 4.0, 4), mats.thatchMat);
  restRoof.scale.set(1.15, 1, 0.88);
  restRoof.rotation.y = Math.PI / 4;
  restRoof.position.set(40, restY + 6.6, -12);
  restRoof.castShadow = true;
  group.add(restRoof);

  // Dining counter + candlelit tables
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 1.4), mats.darkWoodMat);
  counter.position.set(40, restY + 0.58, -16.5);
  group.add(counter);
  boxColliders.push({ id: 'sb_rest_counter', minX: 37.0, maxX: 43.0, minZ: -17.4, maxZ: -15.6 });
  tagInteractable(counter, 'sb_restaurant_order');
  interactables.push({
    id: 'sb_restaurant_order',
    kind: 'dine',
    label: 'Beachside Restaurant Kitchen',
    actionVerb: 'Order & Dine',
    position: new THREE.Vector3(40, restY + 1.0, -15.5),
    radius: 4.5,
  });

  for (const [tx, tz, idx] of [
    [35, -11, 0],
    [45, -11, 1],
  ] as Array<[number, number, number]>) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 12), mats.woodMat);
    tbl.position.set(tx, restY + 0.82, tz);
    group.add(tbl);
    circleColliders.push({ id: `sb_rest_tbl_${idx}`, x: tx, z: tz, radius: 1.1 });
    const candle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), mats.warmLampMat);
    candle.position.set(tx, restY + 0.98, tz);
    group.add(candle);
    addBench(group, tx, restY, tz + 1.6, Math.PI, mats.woodMat, mats.darkWoodMat, `sb_rest_seat_${idx}`);
    interactables.push({
      id: `sb_rest_seat_${idx}`,
      kind: 'sit',
      label: `Oceanfront Dining Table #${idx + 1}`,
      actionVerb: 'Sit at Table',
      position: new THREE.Vector3(tx, restY + 0.6, tz + 1.6),
      radius: 3.4,
      seatPosition: new THREE.Vector3(tx, restY + 0.48, tz + 1.6),
      seatRotationY: Math.PI,
      exitPosition: new THREE.Vector3(tx, restY, tz + 3.0),
    });
  }

  // ==================== 4. LANTERN PIER (Far East: x 50..86, z = -14, y = 2.15) ====================
  const pierMesh = new THREE.Mesh(new THREE.BoxGeometry(36, 0.35, 6.2), mats.woodMat);
  pierMesh.position.set(68, 1.98, -14);
  pierMesh.receiveShadow = true;
  group.add(pierMesh);
  for (let px = 52; px <= 82; px += 6) {
    addLampPost(group, px, 2.15, -16.8, 2.7, mats.darkWoodMat, mats.warmLampMat);
    addLampPost(group, px, 2.15, -11.2, 2.7, mats.darkWoodMat, mats.warmLampMat);
    for (const pz of [-16.6, -11.4]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 6), mats.darkWoodMat);
      piling.position.set(px, -0.1, pz);
      group.add(piling);
    }
  }
  // Overwater Pier Gazebo
  const pierGazeboDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.35, 8), mats.woodMat);
  pierGazeboDeck.position.set(86, 1.98, -14);
  group.add(pierGazeboDeck);
  const pierGazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(6.0, 2.8, 8), mats.thatchMat);
  pierGazeboRoof.position.set(86, 6.5, -14);
  group.add(pierGazeboRoof);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 6), mats.darkWoodMat);
    p.position.set(86 + Math.cos(a) * 4.4, 3.9, -14 + Math.sin(a) * 4.4);
    group.add(p);
  }
  const lanternStand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.0, 8), mats.warmLampMat);
  lanternStand.position.set(86, 2.65, -14);
  group.add(lanternStand);
  tagInteractable(lanternStand, 'sb_release_lantern');
  interactables.push({
    id: 'sb_release_lantern',
    kind: 'lantern_release',
    label: 'Lantern Pier Sky Lanterns',
    actionVerb: 'Release Sky Lantern',
    position: new THREE.Vector3(86, 2.7, -14),
    radius: 4.5,
  });

  // ==================== 9. SUNSET VIEWING DECK (NW Cliff: -68, -48) ====================
  const svDeck = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 10.0, 0.5, 12), mats.woodMat);
  svDeck.position.set(-68, 7.35, -48);
  svDeck.receiveShadow = true;
  group.add(svDeck);
  const svRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.0, 8), mats.thatchMat);
  svRoof.position.set(-68, 12.6, -48);
  group.add(svRoof);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.0, 6), mats.darkWoodMat);
    post.position.set(-68 + Math.cos(a) * 5.6, 9.6, -48 + Math.sin(a) * 5.6);
    group.add(post);
  }
  const vistaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.3, 8), mats.goldMat);
  vistaPedestal.position.set(-63, 8.25, -44);
  group.add(vistaPedestal);
  tagInteractable(vistaPedestal, 'sb_sunset_vista');
  interactables.push({
    id: 'sb_sunset_vista',
    kind: 'viewpoint_vista',
    label: 'Sunset Viewing Deck Panorama',
    actionVerb: 'Enjoy Bay Panorama',
    position: new THREE.Vector3(-63, 8.4, -44),
    radius: 4.2,
    viewOrigin: new THREE.Vector3(-60, 12.5, -42),
    viewLookAt: new THREE.Vector3(16, 2.5, 4),
  });
  // Cliff rocks & waterfall cleanly tucked behind Sunset Viewing Deck (zero ramp/deck overlap!)
  addSculptedCliff(group, -50, 4.8, -58, 7.2, 6.8, 5.6, mats);
  addWaterfallCascade(group, -47, 8.4, 0.0, -51, 4.0, 0.35, 0x4ef6ff);

  // ==================== 10. BIOLUMINESCENT LAGOON (SE Cove: 50, 36) ====================
  addWalkableBridge(
    group,
    new THREE.Vector3(32, 1.45, 34),
    new THREE.Vector3(62, 1.45, 34),
    4.6,
    2.1,
    mats.woodMat,
    mats.darkWoodMat,
    mats.warmLampMat
  );
  // Waterside Lagoon Gazebo
  const lagDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.35, 8), mats.woodMat);
  lagDeck.position.set(64, 1.28, 34);
  group.add(lagDeck);
  const lagRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 8), mats.thatchMat);
  lagRoof.position.set(64, 5.4, 34);
  group.add(lagRoof);
  addBench(group, 64, 1.45, 34, -Math.PI * 0.5, mats.curtainMat, mats.darkWoodMat, 'sb_lagoon_seat');
  interactables.push({
    id: 'sb_lagoon_seat',
    kind: 'sit',
    label: 'Bioluminescent Lagoon Gazebo',
    actionVerb: 'Sit by Glowing Lagoon',
    position: new THREE.Vector3(64, 2.0, 34),
    radius: 4.2,
    seatPosition: new THREE.Vector3(64, 1.92, 34),
    seatRotationY: -Math.PI * 0.5,
    exitPosition: new THREE.Vector3(61, 1.45, 34),
  });
  // Lagoon rocky waterfall cleanly tucked behind lagoon cove (zero shore/restaurant overlap!)
  addSculptedCliff(group, 57, 2.2, 15, 5.2, 3.6, 4.0, mats);
  circleColliders.push({ id: 'sb_lagoon_cliff', x: 57, z: 15, radius: 5.4 });
  addWaterfallCascade(group, 55, 4.4, 0.0, 20, 3.4, -0.25, 0x38f8ff);

  // ==================== PALMS, FLOATING SKY LANTERNS & SAILBOATS ====================
  const palmSpots: Array<[number, number]> = [
    [-70, 44], [-52, 46], [-74, 26], [-54, 24], [-74, 2], [-46, 4],
    [-40, -24], [-26, -35], [-12, -35], [4, -35], [22, -28], [30, 8],
    [26, 24], [28, 44], [69, 25], [70, 43], [-28, 44], [-8, 46],
  ];
  for (const [px, pz] of palmSpots) {
    const py = sampleStarlightWalkableY(px, pz) ?? 1.4;
    addPalmTree(group, px, py, pz, 7.2 + ((Math.abs(px) * 7) % 3), Math.sin(px) * 0.5, Math.cos(pz) * 0.5, mats);
    circleColliders.push({ id: `sb_palm_${px}_${pz}`, x: px, z: pz, radius: 0.65 });
  }

  // Animated floating sky lanterns
  const skyLanterns: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number; maxY: number }> = [];
  const lanternGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.58, 7);
  for (let i = 0; i < 24; i++) {
    const lx = -50 + ((i * 19) % 135);
    const lz = -65 + ((i * 23) % 110);
    const mesh = new THREE.Mesh(lanternGeo, mats.warmLampMat);
    mesh.position.set(lx, 8 + (i % 18) * 1.8, lz);
    group.add(mesh);
    skyLanterns.push({ mesh, baseX: lx, baseZ: lz, speed: 0.45 + (i % 4) * 0.16, phase: i * 1.3, maxY: 42 });
  }

  // Distant moonlit sailboats on the open northern ocean
  const sailboats: Array<{ grp: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  for (const [sx, sz, ph] of [
    [24, -64, 0],
    [62, -52, 1.7],
    [94, -32, 3.1],
  ]) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.2), mats.darkWoodMat);
    hull.position.y = 0.45;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 7.2, 6), mats.woodMat);
    mast.position.y = 4.0;
    boat.add(mast);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.8, 3), mats.curtainMat);
    sail.scale.set(0.15, 1, 1);
    sail.position.set(0, 4.2, 0.6);
    boat.add(sail);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), mats.warmLampMat);
    lamp.position.set(0, 1.4, -2.6);
    boat.add(lamp);
    boat.position.set(sx, 0, sz);
    group.add(boat);
    sailboats.push({ grp: boat, baseX: sx, baseZ: sz, phase: ph });
  }

  return {
    group,
    navBounds: { minX: -84, maxX: 92, minZ: -62, maxZ: 66 },
    sampleWalkableY: sampleStarlightWalkableY,
    getZoneInfo(x: number, z: number) {
      let best = STARLIGHT_BEACH_REALM.zones[0];
      let bestD = Infinity;
      for (const zDef of STARLIGHT_BEACH_REALM.zones) {
        const d = Math.hypot(x - zDef.spawnX, z - zDef.spawnZ);
        if (d < bestD) {
          bestD = d;
          best = zDef;
        }
      }
      return { locationTitle: best.title, zoneName: best.label };
    },
    getSurfaceType(x: number, z: number) {
      if ((x >= 44 && Math.abs(z + 14) <= 4) || (Math.abs(z + 10) <= 4 && x >= -44 && x <= 48)) return 'wood';
      if (x < -46 || (x > 28 && z < 8)) return 'grass';
      return 'sand';
    },
    releaseLantern(x: number, y: number, z: number) {
      const mesh = new THREE.Mesh(lanternGeo, mats.warmLampMat);
      mesh.position.set(x, y + 1.4, z);
      group.add(mesh);
      skyLanterns.push({ mesh, baseX: x, baseZ: z, speed: 1.35, phase: Math.random() * 6, maxY: 48 });
    },
    update(dt: number, elapsed: number) {
      sky.material.uniforms.uTime.value = elapsed;
      water.material.uniforms.uTime.value = elapsed;
      for (const l of skyLanterns) {
        l.mesh.position.y += l.speed * dt;
        l.mesh.position.x = l.baseX + Math.sin(elapsed * 0.5 + l.phase) * 1.4;
        if (l.mesh.position.y > l.maxY) {
          l.mesh.position.y = 5.5;
        }
      }
      for (const b of sailboats) {
        b.grp.position.x = b.baseX + Math.sin(elapsed * 0.14 + b.phase) * 6.5;
        b.grp.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.04;
      }
    },
    dispose() {
      terrainGeo.dispose();
      terrainMat.dispose();
      lanternGeo.dispose();
      sky.material.dispose();
      water.material.dispose();
    },
  };
}
