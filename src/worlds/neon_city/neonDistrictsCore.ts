import * as THREE from 'three';
import {
  addCyberBench,
  addInfoKiosk,
  addNeonSignBoard,
  addNeonSkyscraper,
  addUrbanPalmPlanter,
  type NeonCityMaterialPalette,
} from './neonMaterials';
import type {
  NeonCityBoxCollider,
  NeonCityCircleCollider,
  NeonCityInteractable,
} from './neonTypes';

import {
  spawnNeonSupercarMesh,
  type PlayableSupercar,
} from './neonVehicles';

export type PlayableRaceCar = PlayableSupercar;

export interface NeonCoreDistrictsHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  raceCars: PlayableSupercar[];
  update(dt: number, elapsed: number): void;
}

export function buildNeonCoreDistricts(
  mats: NeonCityMaterialPalette,
  interactables: NeonCityInteractable[],
  boxColliders: NeonCityBoxCollider[],
  circleColliders: NeonCityCircleCollider[]
): NeonCoreDistrictsHandle {
  const group = new THREE.Group();
  group.name = 'NeonCoreDistrictsGroup';
  const walkTargets: THREE.Object3D[] = [];

  // =========================================================================
  // LOCATION 01 — NEON DOWNTOWN (Center: 0, -8)
  // =========================================================================
  const dtGroup = new THREE.Group();
  dtGroup.position.set(0, 0, -8);

  // Circular Central Technology Plaza (radius 15m)
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.6, 0.14, 40), mats.plazaTileMat);
  plazaDisc.position.set(0, 0.07, 4);
  plazaDisc.receiveShadow = true;
  dtGroup.add(plazaDisc);
  walkTargets.push(plazaDisc);

  for (const [r, mat] of [
    [14.8, mats.neonCyanMat],
    [11.0, mats.neonVioletMat],
    [6.8, mats.neonCyanMat],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 8, 48), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.16, 4);
    dtGroup.add(ring);
  }

  // Central Illuminated Energy Globe & Rotating Architectural Rings
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 0.75, 24), mats.darkSteelMat);
  pedBase.position.set(0, 0.375, 4);
  dtGroup.add(pedBase);
  circleColliders.push({ id: 'col_dt_globe_ped', x: 0, z: -4, radius: 3.4 });

  const holoGlobe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.2, 2),
    new THREE.MeshStandardMaterial({
      color: 0x62f2ff,
      emissive: 0x1ec8ff,
      emissiveIntensity: 1.45,
      wireframe: true,
    })
  );
  holoGlobe.position.set(0, 4.6, 4);
  dtGroup.add(holoGlobe);

  const holoRing1 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.09, 8, 36), mats.neonMagentaMat);
  holoRing1.position.set(0, 4.6, 4);
  dtGroup.add(holoRing1);
  const holoRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.08, 8, 36), mats.neonCyanMat);
  holoRing2.position.set(0, 4.6, 4);
  dtGroup.add(holoRing2);

  // Iconic Central Landmark Skyscraper ("SISHNA WORLD" Tower — 38m tall, directly north of plaza)
  const heroTower = addNeonSkyscraper(
    dtGroup,
    mats,
    null,
    'dt_hero_tower',
    0,
    0,
    -10,
    10.5,
    38,
    9.5,
    mats.glassTowerCyanMat,
    mats.neonCyanMat,
    true
  );
  addNeonSignBoard(
    heroTower,
    0,
    24,
    4.92,
    8.2,
    3.6,
    0,
    'SISHNA WORLD',
    '#091840',
    '#48e6ff',
    '#ffffff',
    'NEON DOWNTOWN'
  );
  // Glass entrance canopy at tower base
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 3.2), mats.glassClearMat);
  canopy.position.set(0, 4.2, 6.2);
  heroTower.add(canopy);
  boxColliders.push({ id: 'col_dt_hero', minX: -5.6, maxX: 5.6, minZ: -23.1, maxZ: -12.9 });

  // Surrounding Futuristic Downtown Skyscrapers & Digital Billboards
  const dtTowers: Array<[string, number, number, number, number, number, THREE.Material, THREE.Material, string, string]> = [
    ['dt_t_nw', -13, -12, 8.2, 28, 7.8, mats.glassTowerVioletMat, mats.neonMagentaMat, 'A BRIGHTER', 'TOMORROW'],
    ['dt_t_ne', 13, -12, 8.2, 31, 7.8, mats.glassTowerCyanMat, mats.neonCyanMat, 'INFINITE', 'POSSIBILITIES'],
    ['dt_t_w', -15, 2, 7.4, 24, 7.4, mats.glassTowerWarmMat, mats.neonGoldMat, 'FUTURE', 'TECH HUB'],
    ['dt_t_e', 15, 2, 7.4, 26, 7.4, mats.glassTowerVioletMat, mats.neonVioletMat, 'CYBER', 'TOWER'],
  ];
  for (const [id, tx, tz, w, h, d, wm, tm, l1, l2] of dtTowers) {
    const tGrp = addNeonSkyscraper(dtGroup, mats, null, id, tx, 0, tz, w, h, d, wm, tm, h >= 28);
    addNeonSignBoard(tGrp, 0, h * 0.56, d * 0.5 + 0.16, w * 0.84, 3.2, 0, l1, '#12103c', '#ff64d8', '#ffffff', l2);
    boxColliders.push({
      id: `col_${id}`,
      minX: tx - w * 0.5 - 0.35,
      maxX: tx + w * 0.5 + 0.35,
      minZ: tz - 8 - d * 0.5 - 0.35,
      maxZ: tz - 8 + d * 0.5 + 0.35,
    });
  }

  // Downtown Plaza Benches & Interactive Info Kiosks
  addCyberBench(group, mats, interactables, boxColliders, 'dt_bench_1', 'Downtown Plaza Bench West', -9.2, 0, -4, Math.PI * 0.5, mats.neonCyanMat);
  addCyberBench(group, mats, interactables, boxColliders, 'dt_bench_2', 'Downtown Plaza Bench East', 9.2, 0, -4, -Math.PI * 0.5, mats.neonMagentaMat);
  addInfoKiosk(group, mats, interactables, circleColliders, 'dt_kiosk_1', 'Downtown Hologram Directory', -6.8, 0, 5.5, Math.PI * 0.15);
  addInfoKiosk(group, mats, interactables, circleColliders, 'dt_kiosk_2', 'Neon City Smart Kiosk', 6.8, 0, 5.5, -Math.PI * 0.15);

  group.add(dtGroup);

  // =========================================================================
  // LOCATION 02 — SHOPPING DISTRICT ("NEON MALL", Center: -64, 4)
  // =========================================================================
  const shopGroup = new THREE.Group();
  shopGroup.position.set(-64, 0, 4);

  // Main Curved Multi-Storey NEON MALL Complex (open-front enterable Glass Atrium!)
  const mallBack = new THREE.Mesh(new THREE.BoxGeometry(30, 12.5, 4.5), mats.modernFacadeMat);
  mallBack.position.set(0, 6.25, -10.5);
  shopGroup.add(mallBack);
  boxColliders.push({ id: 'col_mall_back', minX: -79.2, maxX: -48.8, minZ: -8.9, maxZ: -4.1 });

  // Left & Right Retail Wings framing the open walkable Atrium
  for (const [side, name1, name2, borderHex] of [
    [-1, 'NOVA STYLE', 'FASHION & FOOTWEAR', '#ff64d8'],
    [1, 'TECH ZONE', 'ELECTRONICS & GIFTS', '#48e6ff'],
  ] as const) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11.2, 15.5), mats.modernFacadeMat);
    wing.position.set(side * 12.8, 5.6, -1.2);
    shopGroup.add(wing);

    const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.35, 15.7), side < 0 ? mats.neonMagentaMat : mats.neonCyanMat);
    wingTrim.position.set(side * 12.8, 11.3, -1.2);
    shopGroup.add(wingTrim);

    addNeonSignBoard(
      shopGroup,
      side * 12.8,
      8.6,
      6.75,
      6.4,
      2.2,
      0,
      name1,
      '#1a0f3c',
      borderHex,
      '#ffffff',
      name2
    );

    boxColliders.push({
      id: `col_mall_wing_${side > 0 ? 'e' : 'w'}`,
      minX: -64 + side * 12.8 - 3.8,
      maxX: -64 + side * 12.8 + 3.8,
      minZ: 4 - 9.1,
      maxZ: 4 + 6.7,
    });
  }

  // Iconic Illuminated Glass Atrium Roof & Main "NEON MALL" Facade Header
  const atriumRoof = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.45, 16.5), mats.glassClearMat);
  atriumRoof.position.set(0, 12.4, -1.0);
  shopGroup.add(atriumRoof);
  const mallSign = addNeonSignBoard(
    shopGroup,
    0,
    10.4,
    7.2,
    12.4,
    2.8,
    0,
    'NEON MALL',
    '#140e42',
    '#ff64d8',
    '#ffffff',
    'SHOP • DINE • EXPERIENCE'
  );
  mallSign.userData.neonInteractId = 'shop_mall_counter';

  // Enterable Atrium Floor, Interior Balconies, Escalators & Boutique Display Counters
  const atriumFloor = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.12, 15.5), mats.plazaTileMat);
  atriumFloor.position.set(0, 0.06, -1.0);
  atriumFloor.receiveShadow = true;
  shopGroup.add(atriumFloor);
  walkTargets.push(atriumFloor);

  // Interior Boutique Counters (Fashion, Jewellery, Beauty, Electronics)
  const boutiques: Array<[string, number, number, string, string]> = [
    ['shop_fashion', -6.2, -3.5, 'NOVA FASHION', '#ff64d8'],
    ['shop_jewellery', 6.2, -3.5, 'LUMIÈRE JEWELS', '#ffd166'],
    ['shop_beauty', -6.2, 2.2, 'GLOW BEAUTY', '#c87aff'],
    ['shop_tech', 6.2, 2.2, 'CYBER TECH', '#48e6ff'],
  ];
  for (const [bid, bx, bz, label, hex] of boutiques) {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 1.4), mats.darkSteelMat);
    counter.position.set(bx, 0.58, bz);
    counter.userData.neonInteractId = 'shop_mall_counter';
    shopGroup.add(counter);
    const glassTop = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.45, 1.3), mats.glassClearMat);
    glassTop.position.set(bx, 1.35, bz);
    glassTop.userData.neonInteractId = 'shop_mall_counter';
    shopGroup.add(glassTop);
    addNeonSignBoard(shopGroup, bx, 2.8, bz - 0.5, 3.0, 0.9, 0, label, '#101438', hex, '#ffffff');
    boxColliders.push({
      id: `col_${bid}`,
      minX: -64 + bx - 1.85,
      maxX: -64 + bx + 1.85,
      minZ: 4 + bz - 0.85,
      maxZ: 4 + bz + 0.85,
    });
  }

  // Central Atrium Interactive Reception & Shopping Directory
  const mallDesk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 1.1, 14), mats.darkSteelMat);
  mallDesk.position.set(0, 0.55, -2.0);
  mallDesk.userData.neonInteractId = 'shop_mall_counter';
  shopGroup.add(mallDesk);
  const deskRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.08, 6, 20), mats.neonMagentaMat);
  deskRing.rotation.x = Math.PI / 2;
  deskRing.position.set(0, 1.12, -2.0);
  shopGroup.add(deskRing);
  circleColliders.push({ id: 'col_mall_desk', x: -64, z: 2, radius: 1.75 });

  interactables.push({
    id: 'shop_mall_counter',
    kind: 'shopping_mall',
    label: 'Neon Mall Boutiques & Stores',
    actionVerb: 'Browse Shops',
    position: new THREE.Vector3(-64, 0, 5.2),
    radius: 4.5,
  });

  // Shopping Promenade Benches & Palms
  addCyberBench(group, mats, interactables, boxColliders, 'shop_bench_1', 'Shopping Boulevard Bench', -56, 0, 14.5, Math.PI, mats.neonMagentaMat);
  addCyberBench(group, mats, interactables, boxColliders, 'shop_bench_2', 'Neon Mall Atrium Lounge', -72, 0, 14.5, Math.PI, mats.neonCyanMat);
  addUrbanPalmPlanter(group, mats, circleColliders, -50, 0, 11, 0.95, mats.neonMagentaMat);
  addUrbanPalmPlanter(group, mats, circleColliders, -78, 0, 11, 0.95, mats.neonCyanMat);

  group.add(shopGroup);

  // =========================================================================
  // LOCATION 03 — RESIDENTIAL TOWER ZONE (Center: -74, -50)
  // =========================================================================
  const resGroup = new THREE.Group();
  resGroup.position.set(-74, 0, -50);

  // 4 Modern High-Rise Residential Towers with warm-lit windows & wraparound balcony bands
  const resTowers: Array<[string, number, number, number, number, number]> = [
    ['res_t1', -12, -12, 8.8, 25, 8.2],
    ['res_t2', 8, -13, 9.2, 29, 8.4],
    ['res_t3', -13, 8, 8.4, 21, 7.8],
    ['res_t4', 12, 8, 8.6, 23, 8.0],
  ];
  for (const [id, tx, tz, w, h, d] of resTowers) {
    const t = addNeonSkyscraper(resGroup, mats, null, id, tx, 0, tz, w, h, d, mats.glassTowerWarmMat, mats.neonGoldMat, false);
    // Horizontal wraparound balconies every 5m
    for (let by = 5; by < h - 2; by += 5) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.25, d + 1.1), mats.silverSteelMat);
      bal.position.y = by;
      t.add(bal);
    }
    boxColliders.push({
      id: `col_${id}`,
      minX: -74 + tx - w * 0.5 - 0.5,
      maxX: -74 + tx + w * 0.5 + 0.5,
      minZ: -50 + tz - d * 0.5 - 0.5,
      maxZ: -50 + tz + d * 0.5 + 0.5,
    });
  }
  addNeonSignBoard(resGroup, 8, 5.2, -8.5, 7.2, 1.5, 0, 'RIVERSIDE TOWER', '#1a1834', '#ffd166', '#fff6dc', 'RESIDENTIAL LOUNGE');
  addNeonSignBoard(resGroup, 12, 4.6, 12.3, 6.4, 1.4, 0, 'NEON MART & CAFÉ', '#121c3c', '#48e6ff', '#ffffff');

  // Landscaped Courtyard & Glowing Turquoise Swimming Pool Deck
  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.28, 10.4), mats.whiteRibMat);
  poolBorder.position.set(-3, 0.14, -1);
  resGroup.add(poolBorder);
  const poolWater = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.30, 8.8), mats.poolWaterMat);
  poolWater.position.set(-3, 0.16, -1);
  resGroup.add(poolWater);

  // Poolside Lounge Benches & Courtyard Palms
  addCyberBench(group, mats, interactables, boxColliders, 'res_bench_1', 'Riverside Pool Lounger', -77, 0, -44.2, Math.PI, mats.neonGoldMat);
  addCyberBench(group, mats, interactables, boxColliders, 'res_bench_2', 'Residential Courtyard Bench', -66, 0, -44.2, Math.PI, mats.neonCyanMat);
  addUrbanPalmPlanter(group, mats, circleColliders, -85, 0, -45, 0.9, mats.neonGoldMat);
  addUrbanPalmPlanter(group, mats, circleColliders, -61, 0, -54, 0.9, mats.neonGoldMat);

  group.add(resGroup);

  // =========================================================================
  // LOCATION 04 — RACING CIRCUIT (Center: 66, -48)
  // =========================================================================
  const raceGroup = new THREE.Group();
  raceGroup.position.set(66, 0, -48);

  // Continuous Elliptical Asphalt Racing Track (rx = 26m, rz = 16m, width = 8.4m)
  const trackSegs = 48;
  const rx = 25.5;
  const rz = 15.5;
  const trackW = 8.2;
  for (let i = 0; i < trackSegs; i++) {
    const a0 = (i / trackSegs) * Math.PI * 2;
    const a1 = ((i + 1) / trackSegs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const x0 = Math.cos(a0) * rx;
    const z0 = Math.sin(a0) * rz;
    const x1 = Math.cos(a1) * rx;
    const z1 = Math.sin(a1) * rz;
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const xm = (x0 + x1) * 0.5;
    const zm = (z0 + z1) * 0.5;
    const yaw = Math.atan2(x1 - x0, z1 - z0);

    const seg = new THREE.Mesh(new THREE.BoxGeometry(trackW, 0.1, segLen + 0.45), mats.asphaltMat);
    seg.position.set(xm, 0.05, zm);
    seg.rotation.y = yaw;
    seg.receiveShadow = true;
    raceGroup.add(seg);
    walkTargets.push(seg);

    // Alternating Red/White Racing Kerbs & Neon Barriers on outer/inner edges
    const nx = Math.cos(am);
    const nz = Math.sin(am);
    const kerbMat = i % 2 === 0 ? mats.kerbRedMat : mats.kerbWhiteMat;
    for (const side of [-1, 1]) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.15, segLen + 0.25), kerbMat);
      k.position.set(xm + nx * side * (trackW * 0.5 + 0.22), 0.07, zm + nz * side * (trackW * 0.5 + 0.22));
      k.rotation.y = yaw;
      raceGroup.add(k);
    }

    // Outer glowing neon track safety rail
    if (i % 2 === 0) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, segLen * 2.05), mats.neonVioletMat);
      bar.position.set(xm + nx * (trackW * 0.5 + 1.15), 0.44, zm + nz * (trackW * 0.5 + 1.15));
      bar.rotation.y = yaw;
      raceGroup.add(bar);
    }
  }

  // Green infield lawn inside circuit
  const infield = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.08, 32), mats.grassMat);
  infield.scale.set(1.25, 1, 0.65);
  infield.position.set(0, 0.04, 0);
  raceGroup.add(infield);
  walkTargets.push(infield);

  // Starting Grid Gantry ("NEON RACING") on south straight (z = +15.5)
  for (const gx of [-4.8, 4.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), mats.darkSteelMat);
    pillar.position.set(0, 3.1, 15.5 + gx);
    raceGroup.add(pillar);
  }
  addNeonSignBoard(raceGroup, 0, 5.8, 15.5, 9.6, 2.0, Math.PI * 0.5, 'NEON RACING', '#180c42', '#b86bff', '#ffffff', 'START / FINISH');

  // Giant "SPEED BEYOND LIMITS" LED Billboard on East Curve
  addNeonSignBoard(raceGroup, 31.5, 7.2, 0, 12.5, 5.2, -Math.PI * 0.5, 'SPEED', '#1a0a48', '#ff64d8', '#ffffff', 'BEYOND', 'LIMITS');

  // Pit Lane Garages & Control Tower (inside north straight)
  const pitBuilding = new THREE.Mesh(new THREE.BoxGeometry(20, 4.8, 5.2), mats.darkSteelMat);
  pitBuilding.position.set(-2, 2.4, -7.2);
  raceGroup.add(pitBuilding);
  addNeonSignBoard(raceGroup, -2, 5.3, -4.4, 12.0, 1.4, 0, 'PIT LANE • GARAGES 01–04', '#14103a', '#48e6ff', '#ffffff');
  boxColliders.push({ id: 'col_race_pit', minX: 53.8, maxX: 74.2, minZ: -58.0, maxZ: -52.4 });

  // Cylindrical Race Control Tower
  const ctrlTower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 11.5, 16), mats.glassTowerCyanMat);
  ctrlTower.position.set(12, 5.75, -6.5);
  raceGroup.add(ctrlTower);
  const ctrlRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.14, 8, 24), mats.neonCyanMat);
  ctrlRing.rotation.x = Math.PI / 2;
  ctrlRing.position.set(12, 11.2, -6.5);
  raceGroup.add(ctrlRing);
  circleColliders.push({ id: 'col_race_ctrl', x: 78, z: -54.5, radius: 3.0 });

  // Spectator Grandstand (north outer edge)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(22, 6.4, 5.8), mats.modernFacadeMat);
  stand.position.set(0, 3.2, -23.5);
  raceGroup.add(stand);
  boxColliders.push({ id: 'col_race_stand', minX: 54.8, maxX: 77.2, minZ: -74.5, maxZ: -68.4 });

  // 2 Hyper-Realistic Drivable Sports Cars on the Racing Circuit Starting Grid + 1 Boulevard Cruiser!
  const raceCars: PlayableSupercar[] = [];
  const carSpecs: Array<[string, string, number, number, number, number, number, boolean]> = [
    ['race_car_0', 'Neon Apex GT (Electric Cyan)', 61, -32.8, Math.PI * 0.5, 0x0c348c, 0x28e8ff, true],
    ['race_car_1', 'Cyber Velocity RS (Hyper Violet)', 55, -31.0, Math.PI * 0.5, 0x5c1488, 0xff46d4, true],
    ['city_car_0', 'Sishna Boulevard GT (Pearl White)', -20, 14, Math.PI * 0.35, 0xe8f2ff, 0x28e8ff, false],
  ];
  carSpecs.forEach(([cid, clabel, cx, cz, cyaw, colorHex, accentHex, isTrack], idx) => {
    const built = spawnNeonSupercarMesh(colorHex, accentHex, cid, 1.0);
    built.group.position.set(cx, 0.04, cz);
    built.group.rotation.y = cyaw;
    group.add(built.group);

    raceCars.push({
      id: cid,
      label: clabel,
      group: built.group,
      wheels: built.wheels,
      frontWheelPivots: built.frontWheelPivots,
      homePos: new THREE.Vector3(cx, 0.04, cz),
      homeYaw: cyaw,
      x: cx,
      y: 0.04,
      z: cz,
      yaw: cyaw,
      speed: 0,
      steerAngle: 0,
      isRaceTrackCar: isTrack,
    });

    interactables.push({
      id: cid,
      kind: 'drive_race_car',
      label: clabel,
      actionVerb: 'Drive Sports Car',
      position: new THREE.Vector3(cx, 0, cz),
      radius: 4.5,
      vehicleIndex: idx,
    });
  });

  group.add(raceGroup);

  // =========================================================================
  // LOCATION 05 — ROOFTOP LOUNGE (Center: -30, -56, Terrace Y = 8.0)
  // =========================================================================
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(-30, 0, -56);

  // Supported 8m-tall Futuristic "LOUNGE" Building Base (no floating rooftop!)
  const loungeTower = new THREE.Mesh(new THREE.BoxGeometry(28, 8.0, 18), mats.glassTowerVioletMat);
  loungeTower.position.set(0, 4.0, 0);
  loungeTower.receiveShadow = true;
  loungeGroup.add(loungeTower);
  addNeonSignBoard(loungeGroup, 0, 4.6, 9.18, 9.4, 2.2, 0, 'ROOFTOP LOUNGE', '#140c3c', '#63d8ff', '#ffffff', 'ELEVATE YOUR MOMENTS');

  // Accessible Glass Sky-Ramp on South Face (z: +9 -> +17 in local, i.e. world z: -47 -> -39, Y: 8.0 -> 0.0)
  const rampGeo = new THREE.BoxGeometry(8.0, 0.28, 11.4);
  const rampMesh = new THREE.Mesh(rampGeo, mats.glassFloorMat);
  rampMesh.position.set(0, 4.0, 13.0);
  rampMesh.rotation.x = Math.atan2(8.0, 8.0);
  loungeGroup.add(rampMesh);
  walkTargets.push(rampMesh);

  for (const sx of [-3.9, 3.9]) {
    const rRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 11.4), mats.neonCyanMat);
    rRail.position.set(sx, 4.55, 13.0);
    rRail.rotation.x = Math.atan2(8.0, 8.0);
    loungeGroup.add(rRail);
  }

  // Ground-floor Sky Lift quick-access interactable
  interactables.push({
    id: 'lounge_sky_lift_up',
    kind: 'sky_lift',
    label: 'Rooftop Lounge Sky Lift (Up)',
    actionVerb: 'Take Sky Lift',
    position: new THREE.Vector3(-30, 0, -37.5),
    radius: 3.4,
    targetPosition: new THREE.Vector3(-30, 8.0, -50),
  });
  interactables.push({
    id: 'lounge_sky_lift_down',
    kind: 'sky_lift',
    label: 'Ground Lobby Sky Lift (Down)',
    actionVerb: 'Take Sky Lift',
    position: new THREE.Vector3(-30, 8.0, -48.0),
    radius: 2.8,
    targetPosition: new THREE.Vector3(-30, 0, -37.5),
  });

  // Elevated Multi-Level Rooftop Terrace Deck (Y = 8.0)
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.35, 18.4), mats.woodDeckMat);
  roofDeck.position.set(0, 8.0, 0);
  roofDeck.receiveShadow = true;
  loungeGroup.add(roofDeck);
  walkTargets.push(roofDeck);

  // Transparent Glass Safety Railings around perimeter
  const addGlassRail = (x: number, z: number, w: number, d: number) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, d), mats.glassClearMat);
    rail.position.set(x, 8.65, z);
    loungeGroup.add(rail);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), mats.neonCyanMat);
    cap.position.set(x, 9.25, z);
    loungeGroup.add(cap);
  };
  addGlassRail(0, -9.0, 28.0, 0.14);
  addGlassRail(-14.0, 0, 0.14, 18.0);
  addGlassRail(14.0, 0, 0.14, 18.0);
  addGlassRail(-9.0, 9.0, 10.0, 0.14);
  addGlassRail(9.0, 9.0, 10.0, 0.14);

  // Glowing Sapphire Infinity Pool on Rooftop Terrace
  const rPoolRim = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.35, 6.8), mats.whiteRibMat);
  rPoolRim.position.set(-7.5, 8.2, -3.5);
  loungeGroup.add(rPoolRim);
  const rPool = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.38, 5.8), mats.poolWaterMat);
  rPool.position.set(-7.5, 8.22, -3.5);
  loungeGroup.add(rPool);

  // Curved Futuristic Lounge Pavilion & Refreshment Counter (East side of terrace)
  const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 9.2), mats.whiteRibMat);
  pavRoof.position.set(7.2, 12.2, -2.5);
  loungeGroup.add(pavRoof);
  const pavGlow = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.14, 9.4), mats.neonGoldMat);
  pavGlow.position.set(7.2, 12.48, -2.5);
  loungeGroup.add(pavGlow);
  for (const px of [2.0, 12.4]) {
    for (const pz of [-6.6, 1.6]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8), mats.silverSteelMat);
      col.position.set(px, 10.1, pz);
      loungeGroup.add(col);
    }
  }

  // Refreshment Counter (Fresh Juices, Mocktails, Desserts)
  const cafeBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 1.4), mats.darkSteelMat);
  cafeBar.position.set(7.2, 8.65, -5.6);
  cafeBar.userData.neonInteractId = 'rooftop_cafe_counter';
  loungeGroup.add(cafeBar);
  addNeonSignBoard(loungeGroup, 7.2, 10.8, -6.2, 5.6, 1.3, 0, 'JUICES • MOCKTAILS', '#18103c', '#ffd166', '#fff8e0', 'DESSERTS');

  interactables.push({
    id: 'rooftop_cafe_counter',
    kind: 'rooftop_cafe',
    label: 'Rooftop Lounge Café & Mocktail Bar',
    actionVerb: 'Order Refreshments',
    position: new THREE.Vector3(-22.8, 8.0, -60.0),
    radius: 3.4,
  });

  // Luxury Rooftop Sofas (Sittable!) & Rooftop Palms
  addCyberBench(group, mats, interactables, boxColliders, 'lounge_sofa_1', 'Skyline Panorama Sofa', -36, 8.0, -51.5, Math.PI, mats.neonGoldMat);
  addCyberBench(group, mats, interactables, boxColliders, 'lounge_sofa_2', 'Pavilion Luxury Sofa', -22.5, 8.0, -54.5, 0, mats.neonCyanMat);
  addUrbanPalmPlanter(group, mats, null, -42, 8.0, -62, 0.72, mats.neonGoldMat);
  addUrbanPalmPlanter(group, mats, null, -18, 8.0, -62, 0.72, mats.neonCyanMat);

  group.add(loungeGroup);

  return {
    group,
    walkTargets,
    raceCars,
    update(dt: number, elapsed: number) {
      holoGlobe.rotation.y += dt * 0.65;
      holoGlobe.position.y = 4.6 + Math.sin(elapsed * 1.8) * 0.25;
      holoRing1.rotation.x = elapsed * 0.85;
      holoRing1.rotation.y = elapsed * 0.55;
      holoRing2.rotation.z = -elapsed * 0.72;
      holoRing2.rotation.x = Math.PI * 0.35 + Math.sin(elapsed * 0.9) * 0.25;
    },
  };
}
