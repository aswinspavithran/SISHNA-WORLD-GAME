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
  spawnNeonAirshipMesh,
  spawnNeonLuxuryYachtMesh,
  spawnNeonSupercarMesh,
  type PlayableSupercar,
} from './neonVehicles';

export interface PlayableWaterTaxi {
  group: THREE.Group;
  homePos: THREE.Vector3;
  homeYaw: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export interface NeonWaterfrontDistrictsHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  garageCars: PlayableSupercar[];
  waterTaxi: PlayableWaterTaxi;
  update(dt: number, elapsed: number): void;
}

export function buildNeonWaterfrontDistricts(
  mats: NeonCityMaterialPalette,
  interactables: NeonCityInteractable[],
  boxColliders: NeonCityBoxCollider[],
  circleColliders: NeonCityCircleCollider[],
  startCarIndex: number
): NeonWaterfrontDistrictsHandle {
  const group = new THREE.Group();
  group.name = 'NeonWaterfrontDistrictsGroup';
  const walkTargets: THREE.Object3D[] = [];
  const garageCars: PlayableSupercar[] = [];

  // =========================================================================
  // LOCATION 06 — FUTURISTIC PARK (Center: 46, 1)
  // =========================================================================
  const parkGroup = new THREE.Group();
  parkGroup.position.set(46, 0, 1);

  // Park Entrance Neon Arch ("FUTURISTIC PARK") on west approach
  const archGeo = new THREE.TorusGeometry(4.6, 0.24, 8, 28, Math.PI);
  const arch = new THREE.Mesh(archGeo, mats.neonCyanMat);
  arch.position.set(-16.2, 0.2, 0);
  arch.rotation.y = Math.PI * 0.5;
  parkGroup.add(arch);
  addNeonSignBoard(parkGroup, -16.2, 5.2, 0, 6.8, 1.35, -Math.PI * 0.5, 'FUTURISTIC PARK', '#0b2238', '#48f5a8', '#ffffff');

  // Curved Illuminated Park Walkways around Interior Lake
  const walkRing = new THREE.Mesh(new THREE.RingGeometry(9.6, 12.6, 36), mats.sidewalkMat);
  walkRing.rotation.x = -Math.PI / 2;
  walkRing.position.set(0, 0.08, 0);
  parkGroup.add(walkRing);
  walkTargets.push(walkRing);

  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(9.55, 0.09, 6, 40), mats.neonGreenMat);
  ringGlow.rotation.x = Math.PI / 2;
  ringGlow.position.set(0, 0.12, 0);
  parkGroup.add(ringGlow);

  // Reflective Park Lake Surface + Glowing Spherical Lattice Fountain
  const lakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.14, 32), mats.poolWaterMat);
  lakeDisc.scale.set(1.0, 1, 0.78);
  lakeDisc.position.set(0, -0.35, 0);
  parkGroup.add(lakeDisc);

  // East-West Pedestrian Bridge across the Park Lake
  const lakeBridge = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.24, 3.2), mats.woodDeckMat);
  lakeBridge.position.set(0, 0.22, 0);
  parkGroup.add(lakeBridge);
  walkTargets.push(lakeBridge);

  // Glowing Spherical Lattice Fountain in center of lake
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 0.9, 16), mats.whiteRibMat);
  fBase.position.set(0, 0.2, 0);
  parkGroup.add(fBase);
  circleColliders.push({ id: 'col_park_fountain', x: 46, z: 1, radius: 2.2 });

  const fSphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.6, 2),
    new THREE.MeshStandardMaterial({
      color: 0x62f6ff,
      emissive: 0x1ee2ff,
      emissiveIntensity: 1.35,
      wireframe: true,
    })
  );
  fSphere.position.set(0, 3.3, 0);
  parkGroup.add(fSphere);

  const fJets: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.4, 8), mats.poolWaterMat);
    jet.position.set(Math.cos(a) * 1.1, 1.6, Math.sin(a) * 1.1);
    parkGroup.add(jet);
    fJets.push(jet);
  }

  // Iconic White-Ribbed Futuristic Pergola Pavilion (North-East of lake)
  const pergGroup = new THREE.Group();
  pergGroup.position.set(11.5, 0, -9.0);
  const pergFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.2, 0.16, 24), mats.plazaTileMat);
  pergFloor.position.y = 0.08;
  pergGroup.add(pergFloor);
  walkTargets.push(pergFloor);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.16, 6, 20, Math.PI), mats.whiteRibMat);
    rib.position.y = 0.2;
    rib.rotation.y = a;
    pergGroup.add(rib);
  }
  const pergRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.1, 6, 24), mats.neonGreenMat);
  pergRing.rotation.x = Math.PI / 2;
  pergRing.position.y = 4.4;
  pergGroup.add(pergRing);
  parkGroup.add(pergGroup);

  // Glowing Flowering Trees & Park Benches
  const treeSpots: Array<[number, number, boolean]> = [
    [-11, -10, true], [-13, 9, false], [11, 10, true], [14, -1, false], [-3, -12, false], [4, 12, true],
  ];
  for (const [tx, tz, pink] of treeSpots) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 3.2, 7), mats.palmTrunkMat);
    trunk.position.set(tx, 1.6, tz);
    parkGroup.add(trunk);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), pink ? mats.bloomTreePinkMat : mats.bloomTreeCyanMat);
    crown.position.set(tx, 3.8, tz);
    parkGroup.add(crown);
    circleColliders.push({ id: `col_ptree_${tx}_${tz}`, x: 46 + tx, z: 1 + tz, radius: 0.75 });
  }

  addCyberBench(group, mats, interactables, boxColliders, 'park_bench_1', 'Futuristic Park Lakeside Bench', 36.5, 0, -4.5, Math.PI * 0.35, mats.neonGreenMat);
  addCyberBench(group, mats, interactables, boxColliders, 'park_bench_2', 'White Pergola Pavilion Bench', 57.5, 0, -7.0, 0, mats.neonCyanMat);
  addInfoKiosk(group, mats, interactables, circleColliders, 'park_kiosk', 'Futuristic Park Guide', 32.5, 0, 8.5, -Math.PI * 0.5);

  group.add(parkGroup);

  // =========================================================================
  // LOCATION 07 — VEHICLE GARAGE ("NEON MOTORS", Center: 88, 12)
  // Faithful to Master Map + 07 Vehicle Garage reference collage:
  // Showroom, Customization Workshop, EV Charging Station & Drivable Sports Cars!
  // =========================================================================
  const garageGroup = new THREE.Group();
  garageGroup.position.set(88, 0, 12);

  // Main Showroom Forecourt Apron
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(32, 0.1, 24), mats.plazaTileMat);
  forecourt.position.set(0, 0.05, 4.5);
  forecourt.receiveShadow = true;
  garageGroup.add(forecourt);
  walkTargets.push(forecourt);

  // Main NEON MOTORS Glass & Steel Showroom Complex (back + left/right wings, enterable center hall)
  const showBack = new THREE.Mesh(new THREE.BoxGeometry(24, 8.2, 3.2), mats.darkSteelMat);
  showBack.position.set(0, 4.1, -8.5);
  garageGroup.add(showBack);
  boxColliders.push({ id: 'col_garage_back', minX: 75.8, maxX: 100.2, minZ: 1.8, maxZ: 5.2 });

  // Left Wing — "DRIVE • CUSTOMIZE • EXPLORE" illuminated blue glass corner
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 8.2, 11.5), mats.glassTowerCyanMat);
  leftWing.position.set(-9.5, 4.1, -2.5);
  leftWing.userData.neonInteractId = 'garage_showroom_desk';
  garageGroup.add(leftWing);
  addNeonSignBoard(
    garageGroup,
    -9.5,
    4.6,
    3.42,
    5.6,
    4.4,
    0,
    'DRIVE',
    '#0a2052',
    '#48e6ff',
    '#ffffff',
    'CUSTOMIZE',
    'EXPLORE'
  );
  boxColliders.push({ id: 'col_garage_left', minX: 75.2, maxX: 81.8, minZ: 3.6, maxZ: 15.4 });

  // Right Wing — Customization Workshop ("CUSTOMIZE • UPGRADE • PERFORM")
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.6, 11.5), mats.modernFacadeMat);
  rightWing.position.set(9.8, 3.8, -2.5);
  rightWing.userData.neonInteractId = 'garage_showroom_desk';
  garageGroup.add(rightWing);
  addNeonSignBoard(
    garageGroup,
    9.8,
    4.8,
    3.42,
    6.0,
    3.6,
    0,
    'CUSTOMIZE',
    '#141038',
    '#ff64d8',
    '#ffffff',
    'UPGRADE',
    'PERFORM'
  );
  boxColliders.push({ id: 'col_garage_right', minX: 94.2, maxX: 101.4, minZ: 3.6, maxZ: 15.4 });

  // Showroom Roof & Circular LED Ceiling Halo + "NEON MOTORS" Flagship Header
  const showRoof = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.55, 13.8), mats.darkSteelMat);
  showRoof.position.set(0, 8.35, -2.6);
  garageGroup.add(showRoof);
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.16, 14.1), mats.neonCyanMat);
  roofTrim.position.set(0, 8.66, -2.6);
  garageGroup.add(roofTrim);

  const ceilingHalo = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 36), mats.neonCyanMat);
  ceilingHalo.rotation.x = Math.PI / 2;
  ceilingHalo.position.set(0, 7.9, -2.4);
  garageGroup.add(ceilingHalo);

  const motorsSign = addNeonSignBoard(
    garageGroup,
    0,
    7.2,
    4.4,
    11.6,
    2.2,
    0,
    'NEON MOTORS',
    '#0a1638',
    '#56c8ff',
    '#ffffff',
    'SALES • CUSTOMIZATION • TEST DRIVE'
  );
  motorsSign.userData.neonInteractId = 'garage_showroom_desk';

  // Showroom Rotating Display Turntable inside Hall (showcasing a Crimson Supercar!)
  const turntable = new THREE.Group();
  turntable.position.set(0, 0.12, -2.8);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.24, 28), mats.darkSteelMat);
  turntable.add(ped);
  const pedGlow = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.08, 6, 32), mats.neonCyanMat);
  pedGlow.rotation.x = Math.PI / 2;
  pedGlow.position.y = 0.14;
  turntable.add(pedGlow);
  const displayCar = spawnNeonSupercarMesh(0xb8162c, 0xff4488, 'garage_showroom_desk', 0.96);
  displayCar.group.position.y = 0.14;
  turntable.add(displayCar.group);
  garageGroup.add(turntable);
  circleColliders.push({ id: 'col_garage_turntable', x: 88, z: 9.2, radius: 3.4 });

  // Red Workshop Tool Cabinets inside showroom bay
  for (const tx of [-5.2, 5.2]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.3, 0.85), mats.kerbRedMat);
    cab.position.set(tx, 0.65, -6.4);
    garageGroup.add(cab);
  }

  // Interactive NEON MOTORS Showroom & Customization Desk
  interactables.push({
    id: 'garage_showroom_desk',
    kind: 'vehicle_garage_hub',
    label: 'Neon Motors Showroom & Customizer',
    actionVerb: 'Inspect Showroom',
    position: new THREE.Vector3(88, 0, 15.6),
    radius: 4.2,
  });

  // EV Charging Station Bay (West edge of forecourt: local x = -13.5, z = 8.5)
  const evBay = new THREE.Group();
  evBay.position.set(-13.2, 0, 8.5);
  const evCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 7.6), mats.darkSteelMat);
  evCanopy.position.y = 3.8;
  evBay.add(evCanopy);
  const evCanopyGlow = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.10, 7.75), mats.neonGreenMat);
  evCanopyGlow.position.y = 3.96;
  evBay.add(evCanopyGlow);
  for (const ez of [-2.6, 0, 2.6]) {
    const charger = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.9, 0.55), mats.darkSteelMat);
    charger.position.set(-1.3, 0.95, ez);
    charger.userData.neonInteractId = 'garage_ev_station';
    evBay.add(charger);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.36), mats.neonGreenMat);
    screen.position.set(-0.94, 1.25, ez);
    screen.userData.neonInteractId = 'garage_ev_station';
    evBay.add(screen);
  }
  addNeonSignBoard(evBay, 0, 4.4, 0, 5.6, 1.0, Math.PI * 0.5, 'EV SUPERCHARGER', '#082428', '#48f5a8', '#ffffff');
  garageGroup.add(evBay);

  interactables.push({
    id: 'garage_ev_station',
    kind: 'ev_charging',
    label: 'Neon Motors EV Supercharging Bay',
    actionVerb: 'Charge & Boost',
    position: new THREE.Vector3(76.2, 0, 20.5),
    radius: 3.6,
  });

  // 3 Drivable Hyper-Realistic Test-Drive Sports Cars parked in the NEON MOTORS Forecourt!
  const testDriveSpecs: Array<[string, string, number, number, number, number, number]> = [
    ['garage_car_0', 'Neon Motors Hyperion (Electric Blue)', 81.5, 22.8, -Math.PI * 0.62, 0x0e44b8, 0x38eeff],
    ['garage_car_1', 'Neon Motors Crimson GT (Ruby Red)', 88.0, 23.6, -Math.PI * 0.58, 0xc41832, 0xff5a8a],
    ['garage_car_2', 'Neon Motors Solaris EV (Cyber Gold)', 94.5, 22.4, -Math.PI * 0.52, 0xd8961c, 0xffe26a],
  ];
  testDriveSpecs.forEach(([cid, clabel, cx, cz, cyaw, paintHex, accHex], i) => {
    const built = spawnNeonSupercarMesh(paintHex, accHex, cid, 1.0);
    built.group.position.set(cx, 0.04, cz);
    built.group.rotation.y = cyaw;
    group.add(built.group);

    garageCars.push({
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
      isRaceTrackCar: false,
    });

    interactables.push({
      id: cid,
      kind: 'drive_race_car',
      label: clabel,
      actionVerb: 'Test Drive Car',
      position: new THREE.Vector3(cx, 0, cz),
      radius: 4.5,
      vehicleIndex: startCarIndex + i,
    });
  });

  addCyberBench(group, mats, interactables, boxColliders, 'garage_bench_1', 'Neon Motors Lounge Bench', 78.5, 0, 16.5, Math.PI * 0.5, mats.neonCyanMat);
  addUrbanPalmPlanter(group, mats, circleColliders, 73, 0, 10, 0.92, mats.neonCyanMat);
  addUrbanPalmPlanter(group, mats, circleColliders, 102, 0, 22, 0.92, mats.neonMagentaMat);
  group.add(garageGroup);

  // =========================================================================
  // LOCATION 08 — NIGHT STREET (Center: -72, 43, Piers Z = 61..76)
  // Faithful to Master Map + 08 Night Street reference collage:
  // GOOD FOOD GREAT PEOPLE, NEON BITES, LUNA CAFE, SKY BAR, NEON MART & Yachts!
  // =========================================================================
  const nightGroup = new THREE.Group();
  nightGroup.position.set(-72, 0, 43);

  // Warm Cobblestone-Style Night Street Promenade
  const streetDeck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.10, 28), mats.sidewalkMat);
  streetDeck.position.set(0, 0.05, 2);
  streetDeck.receiveShadow = true;
  nightGroup.add(streetDeck);
  walkTargets.push(streetDeck);

  // Signature Waterfront Buildings along the lively pedestrian lane
  const shopBuildings: Array<[string, number, number, number, number, number, string, string, string, string]> = [
    ['ns_bites', -12.5, -5.5, 9.2, 7.2, 7.4, 'NEON BITES', '#2a1236', '#ff965a', 'STREET FOOD & GRILL'],
    ['ns_luna', -1.8, -5.8, 8.6, 8.4, 7.2, 'LUNA CAFE', '#1e1634', '#ffd166', 'ARTISAN COFFEE & PASTRIES'],
    ['ns_skybar', 9.2, -5.2, 10.2, 9.8, 7.6, 'SKY BAR', '#1c0c42', '#ff64d8', 'ROOFTOP NIGHTLIFE & MUSIC'],
    ['ns_mart', -13.0, 7.5, 8.4, 5.8, 6.8, 'NEON MART', '#0a1c42', '#48e6ff', '24/7 NIGHT MARKET'],
  ];
  for (const [id, bx, bz, bw, bh, bd, line1, bgHex, borderHex, line2] of shopBuildings) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.glassTowerWarmMat);
    bldg.position.set(bx, bh * 0.5, bz);
    bldg.userData.neonInteractId = 'night_street_dining';
    nightGroup.add(bldg);

    // Warm glowing awning & storefront sign
    const awning = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.25, 1.8), mats.neonGoldMat);
    awning.position.set(bx, 3.2, bz + bd * 0.5 + 0.7);
    nightGroup.add(awning);

    addNeonSignBoard(nightGroup, bx, 4.8, bz + bd * 0.5 + 0.22, bw * 0.86, 1.7, 0, line1, bgHex, borderHex, '#ffffff', line2);

    boxColliders.push({
      id: `col_${id}`,
      minX: -72 + bx - bw * 0.5 - 0.35,
      maxX: -72 + bx + bw * 0.5 + 0.35,
      minZ: 43 + bz - bd * 0.5 - 0.35,
      maxZ: 43 + bz + bd * 0.5 + 0.35,
    });
  }

  // Iconic "GOOD FOOD GREAT PEOPLE" Illuminated Vertical Billboard (matching Master Map & 08 reference!)
  addNeonSignBoard(
    nightGroup,
    -12.5,
    9.2,
    -1.6,
    5.4,
    3.8,
    0,
    'GOOD FOOD',
    '#1a0c46',
    '#ff64d8',
    '#ffffff',
    'GREAT',
    'PEOPLE'
  );

  // Interactive Night Street Dining & Café Hub
  interactables.push({
    id: 'night_street_dining',
    kind: 'night_street_cafe',
    label: 'Night Street — Neon Bites, Luna Café & Sky Bar',
    actionVerb: 'Order Food & Drinks',
    position: new THREE.Vector3(-73.8, 0, 42.5),
    radius: 5.5,
  });

  // Waterfront Benches & Warm Lantern Streetlamps
  addCyberBench(group, mats, interactables, boxColliders, 'ns_bench_1', 'Luna Café Waterfront Seating', -73, 0, 52.5, 0, mats.neonGoldMat);
  addCyberBench(group, mats, interactables, boxColliders, 'ns_bench_2', 'Sky Bar Promenade Bench', -62, 0, 52.5, 0, mats.neonMagentaMat);

  // 3 Illuminated Waterfront Yacht Piers extending south into the harbour (z = 61..76)
  for (const px of [-9, 4, 17]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.45, 16.0), mats.woodDeckMat);
    pier.position.set(px, -0.15, 25.0);
    pier.receiveShadow = true;
    nightGroup.add(pier);
    walkTargets.push(pier);

    for (const sx of [-2.65, 2.65]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 16.0), mats.neonGoldMat);
      strip.position.set(px + sx, 0.12, 25.0);
      nightGroup.add(strip);
    }
  }

  // Boardable & Drivable Hyper-Realistic Luxury Yacht moored at Night Street Center Pier!
  const yachtMesh = spawnNeonLuxuryYachtMesh(0.85, 0x2ae8ff, 'ns_luxury_yacht');
  const taxiHome = new THREE.Vector3(-63.5, -2.18, 75.0);
  yachtMesh.position.copy(taxiHome);
  yachtMesh.rotation.y = Math.PI;
  group.add(yachtMesh);

  const waterTaxi: PlayableWaterTaxi = {
    group: yachtMesh,
    homePos: taxiHome.clone(),
    homeYaw: Math.PI,
    x: taxiHome.x,
    z: taxiHome.z,
    yaw: Math.PI,
    speed: 0,
  };

  interactables.push({
    id: 'ns_luxury_yacht',
    kind: 'board_water_taxi',
    label: 'Neon City Luxury Yacht',
    actionVerb: 'Board Luxury Yacht',
    position: new THREE.Vector3(-68, 0, 74.0),
    radius: 6.2,
    exitPosition: new THREE.Vector3(-68, 0, 72.5),
  });

  // Additional Docked Hyper-Realistic Luxury Yachts at Night Street West & East Piers
  const dockedYacht1 = spawnNeonLuxuryYachtMesh(0.78, 0xff64d8);
  dockedYacht1.position.set(-76.5, -2.18, 74.5);
  dockedYacht1.rotation.y = Math.PI * 0.92;
  group.add(dockedYacht1);

  const dockedYacht2 = spawnNeonLuxuryYachtMesh(0.92, 0xffd166);
  dockedYacht2.position.set(-50.5, -2.18, 73.5);
  dockedYacht2.rotation.y = Math.PI * 1.08;
  group.add(dockedYacht2);

  addUrbanPalmPlanter(group, mats, circleColliders, -86, 0, 52, 0.95, mats.neonGoldMat);
  addUrbanPalmPlanter(group, mats, circleColliders, -56, 0, 52, 0.95, mats.neonMagentaMat);
  group.add(nightGroup);

  // =========================================================================
  // LOCATION 09 — ENTERTAINMENT PLAZA (Center: -11, 48)
  // Faithful to Master Map: Waterfront Concert Stage, Glowing Globe Installation,
  // Triple Illuminated Turquoise Fountains & Cyber Arcade!
  // =========================================================================
  const entGroup = new THREE.Group();
  entGroup.position.set(-11, 0, 48);

  // Semi-Circular Waterfront Entertainment Plaza Floor
  const entFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 18.8, 0.14, 40), mats.plazaTileMat);
  entFloor.position.set(0, 0.07, 0);
  entFloor.receiveShadow = true;
  entGroup.add(entFloor);
  walkTargets.push(entFloor);

  // Grand Curved Violet/Magenta Waterfront Concert Stage (North-Center of Plaza facing South Fountains)
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.85, 7.4), mats.darkSteelMat);
  stageDeck.position.set(0, 0.42, -5.5);
  stageDeck.userData.neonInteractId = 'ent_stage_dance';
  entGroup.add(stageDeck);
  const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(16.7, 0.14, 7.6), mats.neonMagentaMat);
  stageTrim.position.set(0, 0.86, -5.5);
  entGroup.add(stageTrim);

  const stageArch = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.38, 8, 28, Math.PI), mats.neonVioletMat);
  stageArch.position.set(0, 0.9, -7.8);
  entGroup.add(stageArch);
  addNeonSignBoard(entGroup, 0, 5.4, -8.6, 14.0, 4.2, 0, 'ENTERTAINMENT PLAZA', '#1c0c46', '#c87aff', '#ffffff', 'LIVE CONCERTS • LIGHT SHOWS');
  boxColliders.push({ id: 'col_ent_stage', minX: -19.5, maxX: -2.5, minZ: 38.6, maxZ: 46.2 });

  interactables.push({
    id: 'ent_stage_dance',
    kind: 'stage_dance',
    label: 'Entertainment Plaza Concert Stage',
    actionVerb: 'Dance on Stage',
    position: new THREE.Vector3(-11, 0, 47.0),
    radius: 4.8,
  });

  // Towering Glowing Holographic Globe Installation on Illuminated Crystal Column (West of Stage!)
  const globePillar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 5.6, 16), mats.glassClearMat);
  globePillar.position.set(-12.2, 2.8, -4.5);
  entGroup.add(globePillar);
  const globeCoreBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.6, 12), mats.neonCyanMat);
  globeCoreBeam.position.set(-12.2, 2.8, -4.5);
  entGroup.add(globeCoreBeam);
  circleColliders.push({ id: 'col_ent_globe', x: -23.2, z: 43.5, radius: 2.3 });

  const entGlobe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.1, 2),
    new THREE.MeshStandardMaterial({
      color: 0xff82e6,
      emissive: 0xc842ff,
      emissiveIntensity: 1.5,
      wireframe: true,
    })
  );
  entGlobe.position.set(-12.2, 8.2, -4.5);
  entGroup.add(entGlobe);

  // Triple Illuminated Turquoise Waterfront Fountains (matching Master Map!)
  const entFountainJets: THREE.Mesh[] = [];
  const fountainPositions: Array<[number, number, number]> = [
    [-9.5, 11.5, 2.8],
    [0.0, 14.2, 3.6],
    [9.5, 11.5, 2.8],
  ];
  for (const [fx, fz, fr] of fountainPositions) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(fr, fr + 0.35, 0.45, 24), mats.darkSteelMat);
    basin.position.set(fx, 0.22, fz);
    entGroup.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(fr - 0.2, fr - 0.2, 0.48, 24), mats.poolWaterMat);
    pool.position.set(fx, 0.24, fz);
    entGroup.add(pool);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(fr, 0.08, 6, 28), mats.neonCyanMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(fx, 0.48, fz);
    entGroup.add(ring);

    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.55, fr * 1.35, 10), mats.poolWaterMat);
    jet.position.set(fx, 0.5 + fr * 0.65, fz);
    entGroup.add(jet);
    entFountainJets.push(jet);
    circleColliders.push({ id: `col_ent_fnt_${fx}`, x: -11 + fx, z: 48 + fz, radius: fr + 0.35 });
  }

  // Interactive Cyber Arcade Kiosk Pavilion on East side of Entertainment Plaza
  const arcGroup = new THREE.Group();
  arcGroup.position.set(13.5, 0, -2.5);
  const arcRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 9.2), mats.darkSteelMat);
  arcRoof.position.set(0, 5.0, 0);
  arcGroup.add(arcRoof);
  addNeonSignBoard(arcGroup, 0, 5.9, 4.6, 7.6, 1.5, 0, 'CYBER ARCADE', '#1a0a3e', '#ff64d8', '#ffffff', 'RACING • RHYTHM • VR');

  const stations: Array<[string, NeonCityInteractable['kind'], string, string, number, number, string]> = [
    ['arc_racer', 'arcade_cyber_racer', 'Cyber Racer Simulator', 'Play Cyber Racer', -2.6, -2.2, '#48e6ff'],
    ['arc_rhythm', 'arcade_neon_rhythm', 'Neon Rhythm Dance Pad', 'Play Rhythm Game', -0.9, -2.2, '#ff64d8'],
    ['arc_vr', 'arcade_vr_arena', 'Hyper VR Arena Pod', 'Play VR Arena', 0.9, -2.2, '#b86bff'],
    ['arc_prize', 'arcade_prize', 'Cyber Arcade Prize Desk', 'Redeem Prizes', 2.6, -2.2, '#ffd166'],
  ];
  for (const [sid, kind, label, verb, sx, sz, hex] of stations) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 1.1), mats.darkSteelMat);
    cab.position.set(sx, 1.05, sz);
    cab.userData.neonInteractId = sid;
    arcGroup.add(cab);
    const scr = addNeonSignBoard(arcGroup, sx, 1.4, sz + 0.6, 1.25, 0.95, 0, label.split(' ')[0].toUpperCase(), '#0c1038', hex, '#ffffff', 'PLAY');
    scr.userData.neonInteractId = sid;
    interactables.push({
      id: sid,
      kind,
      label,
      actionVerb: verb,
      position: new THREE.Vector3(-11 + 13.5 + sx, 0, 48 - 2.5 + sz + 1.5),
      radius: 2.4,
    });
  }
  entGroup.add(arcGroup);

  addCyberBench(group, mats, interactables, boxColliders, 'ent_bench_1', 'Entertainment Plaza Lounge', -19, 0, 52.5, Math.PI * 0.2, mats.neonVioletMat);
  group.add(entGroup);

  // =========================================================================
  // LOCATION 10 — SKYBRIDGE DISTRICT (Center: 52, 38, Elevated Skybridges Y = 9.0)
  // Faithful to Master Map: Cluster of 4 Glass-and-Neon Towers Linked by Elevated Skybridges!
  // =========================================================================
  const skyGroup = new THREE.Group();

  // 4 Sleek Glass-and-Neon Towers (West, Center, East, South) connected by Elevated Glass Skybridges!
  const skyTowers: Array<[string, number, number, number, string, THREE.Material]> = [
    ['sky_t_w', 43, 40, 22, 'SKYBRIDGE WEST', mats.glassTowerCyanMat],
    ['sky_t_c', 53, 38, 28, 'SKYBRIDGE CENTRAL', mats.glassTowerVioletMat],
    ['sky_t_e', 65, 40, 24, 'SKYBRIDGE EAST', mats.glassTowerCyanMat],
    ['sky_t_s', 53, 50, 20, 'HARBOUR SPIRE', mats.glassTowerWarmMat],
  ];
  for (const [id, tx, tz, th, label, wallMat] of skyTowers) {
    // Ground-level tower shaft up to Y=9.0
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 9.0, 20), wallMat);
    shaft.position.set(tx, 4.5, tz);
    skyGroup.add(shaft);

    // Upper tower skyscraper rising cleanly above the skybridge observation ring
    addNeonSkyscraper(skyGroup, mats, null, id, tx, 9.2, tz, 6.2, th - 9.2, 6.2, wallMat, mats.neonCyanMat, th >= 26);

    // Walkable Observation Ring Deck at Y = 9.0
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 7.9, 0.42, 28), mats.plazaTileMat);
    deck.position.set(tx, 8.85, tz);
    deck.receiveShadow = true;
    skyGroup.add(deck);
    walkTargets.push(deck);

    const railRing = new THREE.Mesh(new THREE.CylinderGeometry(8.3, 8.3, 1.1, 28, 1, true), mats.glassClearMat);
    railRing.position.set(tx, 9.6, tz);
    skyGroup.add(railRing);
    const topGlow = new THREE.Mesh(new THREE.TorusGeometry(8.3, 0.1, 6, 32), mats.neonCyanMat);
    topGlow.rotation.x = Math.PI / 2;
    topGlow.position.set(tx, 10.18, tz);
    skyGroup.add(topGlow);

    addNeonSignBoard(skyGroup, tx, th + 1.8, tz - 3.3, 6.8, 1.3, Math.PI, label, '#0c1640', '#64f0ff', '#ffffff');
    circleColliders.push({ id: `col_${id}_base`, x: tx, z: tz, radius: 5.4 });
  }

  // Elevated Glass Pedestrian Skybridge 1: West (43,40) <-> Center (53,38) <-> East (65,40) at Y = 9.0
  const mainSkybridge = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.34, 6.8), mats.glassFloorMat);
  mainSkybridge.position.set(54, 8.9, 39);
  mainSkybridge.receiveShadow = true;
  skyGroup.add(mainSkybridge);
  walkTargets.push(mainSkybridge);

  for (const sz of [-3.35, 3.35]) {
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(24.0, 1.25, 0.14), mats.glassClearMat);
    bRail.position.set(54, 9.68, 39 + sz);
    skyGroup.add(bRail);
    const bGlow = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.14, 0.18), mats.neonCyanMat);
    bGlow.position.set(54, 10.34, 39 + sz);
    skyGroup.add(bGlow);
  }
  addNeonSignBoard(skyGroup, 54, 12.6, 35.4, 12.6, 1.8, Math.PI, 'SKYBRIDGE DISTRICT', '#0a143c', '#64f0ff', '#ffffff', 'CONNECTED GLASS WALKWAYS');

  // Elevated Glass Skybridge 2: Center (53,38) <-> South Harbour Spire (53,50) at Y = 9.0
  const southSkybridge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.34, 12.5), mats.glassFloorMat);
  southSkybridge.position.set(53, 8.9, 44);
  southSkybridge.receiveShadow = true;
  skyGroup.add(southSkybridge);
  walkTargets.push(southSkybridge);

  // Upper Decorative Double-Deck Skybridge Tube at Y = 16.5 (iconic Master Map multi-level look!)
  const upperBridge = new THREE.Mesh(new THREE.BoxGeometry(22.0, 2.2, 3.4), mats.glassClearMat);
  upperBridge.position.set(54, 16.8, 39.5);
  skyGroup.add(upperBridge);
  const upperGlow = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.22, 3.6), mats.neonMagentaMat);
  upperGlow.position.set(54, 15.6, 39.5);
  skyGroup.add(upperGlow);

  // Accessible North Glass Sky-Ramp (x: 48..56, z: 24 -> 32, Y: 0.0 -> 9.0)
  const skyRamp = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.3, 12.1), mats.glassFloorMat);
  skyRamp.position.set(52, 4.5, 28);
  skyRamp.rotation.x = -Math.atan2(9.0, 8.0);
  skyGroup.add(skyRamp);
  walkTargets.push(skyRamp);
  for (const sx of [-3.9, 3.9]) {
    const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 12.1), mats.neonCyanMat);
    sRail.position.set(52 + sx, 5.1, 28);
    sRail.rotation.x = -Math.atan2(9.0, 8.0);
    skyGroup.add(sRail);
  }

  // Ground & Deck Glass Elevator Quick-Access
  interactables.push({
    id: 'skybridge_lift_up',
    kind: 'sky_lift',
    label: 'Skybridge Glass Elevator (Up)',
    actionVerb: 'Take Sky Elevator',
    position: new THREE.Vector3(52, 0, 22.8),
    radius: 3.6,
    targetPosition: new THREE.Vector3(52, 9.0, 35.5),
  });
  interactables.push({
    id: 'skybridge_lift_down',
    kind: 'sky_lift',
    label: 'Skybridge Glass Elevator (Down)',
    actionVerb: 'Take Sky Elevator',
    position: new THREE.Vector3(52, 9.0, 32.8),
    radius: 2.8,
    targetPosition: new THREE.Vector3(52, 0, 22.8),
  });

  // Panoramic Observation Telescopes on Skybridge Deck
  for (const [tid, tx, tz, lookX, lookZ] of [
    ['sky_tele_1', 43, 33.4, 0, -10],
    ['sky_tele_2', 65, 33.4, 88, 12],
  ] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.35, 8), mats.silverSteelMat);
    post.position.set(tx, 9.68, tz);
    post.userData.neonInteractId = tid;
    skyGroup.add(post);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.72, 10), mats.neonCyanMat);
    tube.rotation.x = Math.PI * 0.45;
    tube.position.set(tx, 10.42, tz);
    tube.userData.neonInteractId = tid;
    skyGroup.add(tube);

    interactables.push({
      id: tid,
      kind: 'telescope_view',
      label: 'Skybridge Panoramic Telescope',
      actionVerb: 'Look Through Telescope',
      position: new THREE.Vector3(tx, 9.0, tz + 1.2),
      radius: 2.6,
      viewOrigin: new THREE.Vector3(tx, 10.8, tz - 0.5),
      viewLookAt: new THREE.Vector3(lookX, 12.0, lookZ),
    });
  }

  addCyberBench(group, mats, interactables, boxColliders, 'sky_bench_1', 'Skybridge Deck Lounge', 43, 9.0, 44.5, Math.PI, mats.neonCyanMat);
  addCyberBench(group, mats, interactables, boxColliders, 'sky_bench_2', 'East Skybridge Bench', 65, 9.0, 44.5, Math.PI, mats.neonMagentaMat);
  group.add(skyGroup);

  // =========================================================================
  // ANIMATED CRUISING LUXURY SHIPS (passing under border shipping bridges!)
  // & ICONIC NEON CITY AIRSHIP / BLIMP floating above the skyline!
  // =========================================================================
  interface CruisingShip {
    mesh: THREE.Group;
    curve: THREE.CatmullRomCurve3;
    speed: number;
    phase: number;
  }

  const shipRoutes: Array<{ pts: THREE.Vector3[]; speed: number; phase: number; scale: number; accent: number }> = [
    // South Harbour Channel — passes right underneath the SW Grand Border Shipping Bridge!
    {
      pts: [
        new THREE.Vector3(-118, -2.18, 92),
        new THREE.Vector3(-56, -2.18, 82),
        new THREE.Vector3(8, -2.18, 86),
        new THREE.Vector3(74, -2.18, 82),
        new THREE.Vector3(114, -2.18, 56),
        new THREE.Vector3(64, -2.18, 108),
        new THREE.Vector3(-48, -2.18, 114),
      ],
      speed: 0.011,
      phase: 0.08,
      scale: 1.05,
      accent: 0x2ae8ff,
    },
    // West Outer Shipping Channel — passes underneath the West Border Shipping Bridge!
    {
      pts: [
        new THREE.Vector3(-110, -2.18, 48),
        new THREE.Vector3(-106, -2.18, 12),
        new THREE.Vector3(-108, -2.18, -24),
        new THREE.Vector3(-134, -2.18, -8),
        new THREE.Vector3(-136, -2.18, 34),
      ],
      speed: 0.013,
      phase: 0.35,
      scale: 0.92,
      accent: 0xff64d8,
    },
    // East Outer Shipping Channel — passes underneath the East Border Shipping Bridge!
    {
      pts: [
        new THREE.Vector3(110, -2.18, 60),
        new THREE.Vector3(112, -2.18, 28),
        new THREE.Vector3(114, -2.18, -12),
        new THREE.Vector3(142, -2.18, 10),
        new THREE.Vector3(136, -2.18, 52),
      ],
      speed: 0.012,
      phase: 0.62,
      scale: 0.96,
      accent: 0xffd166,
    },
    // South-East Marina Cruiser (near Skybridge District)
    {
      pts: [
        new THREE.Vector3(36, -2.18, 70),
        new THREE.Vector3(68, -2.18, 62),
        new THREE.Vector3(96, -2.18, 66),
        new THREE.Vector3(66, -2.18, 92),
      ],
      speed: 0.015,
      phase: 0.80,
      scale: 0.85,
      accent: 0x48f5a8,
    },
  ];

  const cruisingShips: CruisingShip[] = shipRoutes.map((r) => {
    const mesh = spawnNeonLuxuryYachtMesh(r.scale, r.accent);
    group.add(mesh);
    return {
      mesh,
      curve: new THREE.CatmullRomCurve3(r.pts, true, 'catmullrom', 0.5),
      speed: r.speed,
      phase: r.phase,
    };
  });

  // Animated NEON CITY Airship / Blimp cruising majestically above the skyline!
  const airship = spawnNeonAirshipMesh(1.45);
  airship.position.set(62, 42, 48);
  group.add(airship);

  const tmpShipPos = new THREE.Vector3();
  const tmpShipTan = new THREE.Vector3();

  return {
    group,
    walkTargets,
    garageCars,
    waterTaxi,
    update(dt: number, elapsed: number) {
      fSphere.rotation.y += dt * 0.55;
      entGlobe.rotation.y -= dt * 0.68;
      entGlobe.position.y = 8.2 + Math.sin(elapsed * 2.0) * 0.28;
      turntable.rotation.y += dt * 0.45;

      for (let i = 0; i < fJets.length; i++) {
        fJets[i].scale.y = 0.8 + 0.35 * Math.sin(elapsed * 4.2 + i * 1.1);
      }
      for (let i = 0; i < entFountainJets.length; i++) {
        entFountainJets[i].scale.y = 0.78 + 0.32 * Math.sin(elapsed * 4.8 + i * 1.6);
      }

      // Gentle harbour bobbing for docked luxury yachts
      waterTaxi.group.position.y = -2.18 + Math.sin(elapsed * 1.8) * 0.09;
      dockedYacht1.position.y = -2.18 + Math.sin(elapsed * 1.6 + 1.2) * 0.09;
      dockedYacht2.position.y = -2.18 + Math.sin(elapsed * 1.5 + 2.5) * 0.09;

      // Update cruising luxury ships gliding under the border shipping bridges
      for (let i = 0; i < cruisingShips.length; i++) {
        const s = cruisingShips[i];
        const u = (s.phase + elapsed * s.speed) % 1.0;
        s.curve.getPointAt(u, tmpShipPos);
        s.curve.getTangentAt(u, tmpShipTan);
        s.mesh.position.set(
          tmpShipPos.x,
          -2.18 + Math.sin(elapsed * 1.7 + i * 1.5) * 0.09,
          tmpShipPos.z
        );
        s.mesh.rotation.y = Math.atan2(tmpShipTan.x, tmpShipTan.z);
      }

      // Update animated NEON CITY Airship cruising gracefully above the skyline
      const blimpAngle = elapsed * 0.055 + 0.65;
      const bx = Math.cos(blimpAngle) * 86;
      const bz = Math.sin(blimpAngle) * 64 + 6;
      const by = 42 + Math.sin(elapsed * 0.5) * 2.2;
      const nextAngle = blimpAngle + 0.02;
      const nbx = Math.cos(nextAngle) * 86;
      const nbz = Math.sin(nextAngle) * 64 + 6;
      airship.position.set(bx, by, bz);
      airship.rotation.y = Math.atan2(nbx - bx, nbz - bz);
      airship.rotation.z = Math.sin(elapsed * 0.6) * 0.04;
    },
  };
}
