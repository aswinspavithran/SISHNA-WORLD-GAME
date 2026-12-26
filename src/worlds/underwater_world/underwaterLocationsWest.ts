import * as THREE from 'three';
import type { UnderwaterMaterials } from './underwaterMaterials';
import type {
  UnderwaterBoxCollider,
  UnderwaterCircleCollider,
  UnderwaterInteractable,
} from './underwaterTypes';

export interface UnderwaterLocationsHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  update(elapsed: number): void;
}

/**
 * Reusable detailed geodesic glass dome with structural ribs, illuminated foundation,
 * and open arched entryways so Sishna can walk right inside!
 */
export function buildGeodesicDome(
  radius: number,
  mats: UnderwaterMaterials,
  opts?: {
    goldRibs?: boolean;
    glassMat?: THREE.Material;
    withCenterGlobe?: boolean;
    withInteriorBuildings?: boolean;
  }
): { group: THREE.Group; floor: THREE.Mesh; globe?: THREE.Mesh } {
  const g = new THREE.Group();
  const ribMat = opts?.goldRibs ? mats.goldMetal : mats.domeRib;
  const glassMat = opts?.glassMat ?? mats.crystalGlass;

  // Walkable stone plaza floor
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.04, radius * 1.12, 0.55, 28),
    mats.pathStone
  );
  floor.position.y = -0.27;
  floor.receiveShadow = true;
  g.add(floor);

  // Glowing cyan rim around floor perimeter
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.02, 0.14, 8, 36), mats.cyanGlow);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  g.add(rim);

  // Transparent crystal glass hemisphere
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    glassMat
  );
  g.add(shell);

  // Meridian ribs (offset by half-step so entrance sightlines stay unobstructed)
  const ribCount = radius >= 9 ? 10 : 8;
  for (let i = 0; i < ribCount; i++) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.005, 0.11, 6, 24, Math.PI),
      ribMat
    );
    arch.rotation.y = ((i + 0.5) / ribCount) * Math.PI;
    g.add(arch);
  }
  // Latitude rings
  for (const frac of [0.32, 0.64]) {
    const phi = frac * Math.PI * 0.5;
    const rr = Math.cos(phi) * radius * 1.005;
    const ry = Math.sin(phi) * radius;
    const lat = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.10, 6, 32), ribMat);
    lat.rotation.x = Math.PI / 2;
    lat.position.y = ry;
    g.add(lat);
  }
  // Apex finial
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.08, 0), mats.cyanGlow);
  finial.position.y = radius + radius * 0.08;
  g.add(finial);

  let globe: THREE.Mesh | undefined;
  if (opts?.withCenterGlobe) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.0, 16), mats.stationMetal);
    ped.position.y = 0.5;
    g.add(ped);
    globe = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 2), mats.cyanGlow);
    globe.position.y = 3.2;
    g.add(globe);
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.08, 6, 28), mats.goldGlow);
    orbit.position.y = 3.2;
    orbit.rotation.x = 0.55;
    g.add(orbit);
  }

  if (opts?.withInteriorBuildings) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const d = radius * 0.52;
      const th = radius * (0.42 + (i % 2) * 0.12);
      const tw = radius * 0.17;
      const bld = new THREE.Mesh(new THREE.CylinderGeometry(tw * 0.85, tw, th, 8), mats.stationMetal);
      bld.position.set(Math.cos(a) * d, th * 0.5, Math.sin(a) * d);
      g.add(bld);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(tw * 0.9, tw * 0.96, th * 0.25, 8), mats.goldGlow);
      band.position.set(Math.cos(a) * d, th * 0.62, Math.sin(a) * d);
      g.add(band);
    }
  }

  return { group: g, floor, globe };
}

/**
 * Helper to create an ornate curved archway with optional overhead sign.
 */
function buildEntranceArch(
  width: number,
  height: number,
  mats: UnderwaterMaterials,
  signMat?: THREE.Material,
  goldTheme = false
): THREE.Group {
  const g = new THREE.Group();
  const pillarMat = goldTheme ? mats.goldMetal : mats.stationMetal;
  const trimMat = goldTheme ? mats.goldGlow : mats.cyanGlow;

  for (const sx of [-width * 0.5, width * 0.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, height, 12), pillarMat);
    col.position.set(sx, height * 0.5, 0);
    g.add(col);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), trimMat);
    lantern.position.set(sx, height + 0.25, 0);
    g.add(lantern);
  }
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(width * 0.5, 0.34, 8, 22, Math.PI),
    pillarMat
  );
  arch.position.y = height;
  g.add(arch);

  const glowArch = new THREE.Mesh(
    new THREE.TorusGeometry(width * 0.48, 0.10, 6, 22, Math.PI),
    trimMat
  );
  glowArch.position.y = height;
  g.add(glowArch);

  if (signMat) {
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 1.55, 0.24), signMat);
    signBoard.position.set(0, height + 0.65, 0.18);
    g.add(signBoard);
  }
  return g;
}

/**
 * Helper to scatter organic multi-branching coral clusters.
 */
export function buildCoralCluster(
  mats: UnderwaterMaterials,
  colorIdx: number,
  scale = 1.0
): THREE.Group {
  const palette = [mats.coralPink, mats.coralOrange, mats.coralPurple, mats.coralBlue, mats.coralRed];
  const mat = palette[colorIdx % palette.length];
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const branches = 5;
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + colorIdx * 0.5;
    const h = 1.1 + (i % 3) * 0.45;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, h, 7), mat);
    stalk.position.set(Math.cos(a) * 0.35, h * 0.45, Math.sin(a) * 0.35);
    stalk.rotation.z = Math.cos(a) * 0.34;
    stalk.rotation.x = Math.sin(a) * 0.34;
    g.add(stalk);

    const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 2) * 0.12, 0), mat);
    bulb.position.set(Math.cos(a) * 0.62, h * 0.88, Math.sin(a) * 0.62);
    g.add(bulb);
  }
  return g;
}

/**
 * Small coastal palm tree for the ONLY above-water island (Location 07).
 */
function buildCoastalPalm(mats: UnderwaterMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.88 });
  const frondMat = mats.islandGrass;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 4.6, 8), trunkMat);
  trunk.position.y = 2.3;
  trunk.rotation.z = 0.08;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.4, 5), frondMat);
    frond.position.set(Math.cos(a) * 1.05 + 0.2, 4.45, Math.sin(a) * 1.05);
    frond.rotation.z = -Math.PI * 0.36;
    frond.rotation.y = -a;
    g.add(frond);
  }
  return g;
}

/**
 * Builds Western, Northern & Above-Water Locations:
 *   - Location 07: SUBMARINE STATION (ONLY Above-Water Small Natural Island at -28, +1.8, 54)
 *   - Location 01: UNDERWATER ARRIVAL STATION (-66, -13.0, 24)
 *   - Location 02: CORAL KINGDOM (-58, -10.5, -44)
 *   - Location 03: UNDERWATER CITY (-28, -12.5, -8)
 *   - Location 04: PEARL PALACE (2, -9.5, -46)
 */
export function buildUnderwaterLocationsWest(
  mats: UnderwaterMaterials,
  interactables: UnderwaterInteractable[],
  _boxColliders: UnderwaterBoxCollider[],
  circleColliders: UnderwaterCircleCollider[]
): UnderwaterLocationsHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterLocationsWest';
  const walkTargets: THREE.Object3D[] = [];
  const animatedSpinners: THREE.Object3D[] = [];

  // =========================================================================
  // LOCATION 07 — SUBMARINE STATION (ONLY ABOVE-WATER SMALL NATURAL ISLAND!)
  // =========================================================================
  {
    const ix = -28;
    const iy = 1.8;
    const iz = 54;
    const islandGrp = new THREE.Group();
    islandGrp.position.set(ix, iy, iz);
    group.add(islandGrp);

    // Futuristic glass-domed Submarine Station terminal on the island
    const terminal = buildGeodesicDome(7.6, mats, { withCenterGlobe: false });
    terminal.group.position.set(0, 0, -2.5);
    islandGrp.add(terminal.group);
    walkTargets.push(terminal.floor);

    // Grand entrance arch with "SUBMARINE STATION" signage
    const arch = buildEntranceArch(6.4, 4.2, mats, mats.subStationSignMat, false);
    arch.position.set(0, 0, 5.2);
    islandGrp.add(arch);

    // Coastal natural palms & decorative island boulders around the small island
    const palmCoords: Array<[number, number, number]> = [
      [-10.5, 0.2, -5.5],
      [10.2, 0.2, -5.2],
      [-11.8, -0.3, 3.2],
      [11.4, -0.2, 2.8],
      [-5.2, 1.4, -10.2],
      [6.4, 1.2, -9.8],
    ];
    for (const [px, py, pz] of palmCoords) {
      const palm = buildCoastalPalm(mats, 0.95 + Math.abs(Math.sin(px)) * 0.28);
      palm.position.set(px, py, pz);
      islandGrp.add(palm);
      circleColliders.push({ id: `island_palm_${px}_${pz}`, x: ix + px, z: iz + pz, radius: 0.45 });
    }

    // Coastal boulders along shoreline
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rx = Math.cos(a) * 14.2;
      const rz = Math.sin(a) * 11.4;
      if (rz > 4 && Math.abs(rx) < 6) continue; // Keep south pier clear
      if (rx < -8 && rz > 0 && rz < 6) continue; // Keep west submarine dock clear
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.1 + (i % 3) * 0.45, 0),
        mats.islandRock
      );
      rock.position.set(rx, -0.9, rz);
      rock.scale.set(1.2, 0.72, 1.0);
      islandGrp.add(rock);
    }

    // Illuminated Submarine Port Docking Piers (jutting into the surface bay at y = +0.75)
    const westPier = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.5, 3.8), mats.pierDeck);
    westPier.position.set(-11.2, -1.05, 3.0);
    westPier.receiveShadow = true;
    islandGrp.add(westPier);
    walkTargets.push(westPier);

    const southPier = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.5, 10.5), mats.pierDeck);
    southPier.position.set(0, -1.05, 10.5);
    southPier.receiveShadow = true;
    islandGrp.add(southPier);
    walkTargets.push(southPier);

    // Pier glowing bollards
    for (const [bx, bz] of [
      [-15.5, 1.4],
      [-15.5, 4.6],
      [-1.7, 14.8],
      [1.7, 14.8],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 1.2, 8), mats.stationMetal);
      post.position.set(bx, -0.35, bz);
      islandGrp.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mats.goldGlow);
      lamp.position.set(bx, 0.32, bz);
      islandGrp.add(lamp);
    }

    // Departure Info Kiosk & Lounge Bench on Island
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.35), mats.stationMetal);
    kiosk.position.set(4.8, 1.1, 3.2);
    kiosk.rotation.y = -0.35;
    islandGrp.add(kiosk);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), mats.cyanGlow);
    screen.position.set(4.72, 1.35, 3.38);
    screen.rotation.y = -0.35;
    islandGrp.add(screen);

    interactables.push({
      id: 'sub_station_info',
      kind: 'info_sign',
      label: 'Submarine Station Departure Directory',
      actionVerb: 'Read Directory',
      position: new THREE.Vector3(ix + 4.8, iy, iz + 3.2),
      radius: 3.4,
    });

    // Island waiting bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.8), mats.seatFabric);
    bench.position.set(-4.6, 0.28, 3.2);
    islandGrp.add(bench);
    interactables.push({
      id: 'sub_station_bench',
      kind: 'sit',
      label: 'Island Port Lounge Bench',
      actionVerb: 'Sit',
      position: new THREE.Vector3(ix - 4.6, iy, iz + 3.2),
      radius: 2.8,
      seatPosition: new THREE.Vector3(ix - 4.6, iy + 0.52, iz + 3.2),
      seatRotationY: 0,
      exitPosition: new THREE.Vector3(ix - 4.6, iy, iz + 4.6),
    });
  }

  // =========================================================================
  // LOCATION 01 — UNDERWATER ARRIVAL STATION (-66, -13.0, 24)
  // =========================================================================
  {
    const ax = -66;
    const ay = -13.0;
    const az = 24;
    const arrGrp = new THREE.Group();
    arrGrp.position.set(ax, ay, az);
    group.add(arrGrp);

    const dome = buildGeodesicDome(11.5, mats, { withCenterGlobe: true });
    arrGrp.add(dome.group);
    walkTargets.push(dome.floor);
    if (dome.globe) animatedSpinners.push(dome.globe);
    circleColliders.push({ id: 'arr_globe_ped', x: ax, z: az, radius: 1.8 });

    // Grand "WELCOME TO UNDERWATER WORLD" Entrance Arch
    const welcomeArch = buildEntranceArch(8.2, 5.2, mats, mats.welcomeSignMat, false);
    welcomeArch.position.set(0, 0, 11.4);
    arrGrp.add(welcomeArch);

    // Flanking satellite arrival domes
    for (const sx of [-12.5, 12.5]) {
      const sat = buildGeodesicDome(4.2, mats);
      sat.group.position.set(sx, 0, 4.5);
      arrGrp.add(sat.group);
      walkTargets.push(sat.floor);
    }

    // Illuminated underwater submarine docking pier extending south
    const arrPier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 11.0), mats.pierDeck);
    arrPier.position.set(4.0, 0.05, 16.5);
    arrGrp.add(arrPier);
    walkTargets.push(arrPier);

    // Arrival hall seating
    const arrBench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.85), mats.seatFabric);
    arrBench.position.set(-4.5, 0.28, 5.5);
    arrGrp.add(arrBench);
    interactables.push({
      id: 'arrival_bench',
      kind: 'sit',
      label: 'Arrival Hall Observation Bench',
      actionVerb: 'Sit',
      position: new THREE.Vector3(ax - 4.5, ay, az + 5.5),
      radius: 2.8,
      seatPosition: new THREE.Vector3(ax - 4.5, ay + 0.52, az + 5.5),
      seatRotationY: Math.PI,
      exitPosition: new THREE.Vector3(ax - 4.5, ay, az + 6.9),
    });

    // Reef corals around Arrival Station
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const coral = buildCoralCluster(mats, i, 1.3);
      coral.position.set(Math.cos(a) * 16.2, -0.4, Math.sin(a) * 15.2);
      arrGrp.add(coral);
    }
  }

  // =========================================================================
  // LOCATION 02 — CORAL KINGDOM (-58, -14.5, -44)
  // =========================================================================
  {
    const kx = -58;
    const ky = -14.5;
    const kz = -44;
    const kingGrp = new THREE.Group();
    kingGrp.position.set(kx, ky, kz);
    group.add(kingGrp);

    // Royal stone terrace
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 15.2, 0.7, 24), mats.pearlMarble);
    terrace.position.y = -0.35;
    terrace.receiveShadow = true;
    kingGrp.add(terrace);
    walkTargets.push(terrace);

    // Grand central golden-ribbed royal dome
    const mainDome = buildGeodesicDome(7.2, mats, { goldRibs: true });
    mainDome.group.position.set(0, 0, -2.5);
    kingGrp.add(mainDome.group);
    walkTargets.push(mainDome.floor);

    // Golden royal palace spire towers integrated with coral reefs
    const towerCoords: Array<[number, number, number, number]> = [
      [-8.5, -5.0, 8.2, 1.5],
      [8.5, -5.0, 8.2, 1.5],
      [-10.2, 2.2, 6.4, 1.3],
      [10.2, 2.2, 6.4, 1.3],
      [0, -10.2, 9.6, 1.9],
    ];
    for (const [tx, tz, th, tr] of towerCoords) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.85, tr, th, 12), mats.pearlMarble);
      shaft.position.set(tx, th * 0.5, tz);
      kingGrp.add(shaft);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(tr * 1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.goldMetal);
      cap.position.set(tx, th, tz);
      kingGrp.add(cap);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(tr * 0.35, 2.8, 8), mats.goldMetal);
      spire.position.set(tx, th + tr * 1.05 + 1.2, tz);
      kingGrp.add(spire);
      const glowBand = new THREE.Mesh(new THREE.TorusGeometry(tr * 0.96, 0.12, 6, 16), mats.goldGlow);
      glowBand.rotation.x = Math.PI / 2;
      glowBand.position.set(tx, th * 0.75, tz);
      kingGrp.add(glowBand);
      circleColliders.push({ id: `ck_tower_${tx}_${tz}`, x: kx + tx, z: kz + tz, radius: tr + 0.35 });
    }

    // Royal golden gate arch
    const gate = buildEntranceArch(6.8, 5.4, mats, undefined, true);
    gate.position.set(0, 0, 9.2);
    kingGrp.add(gate);

    // Lush pink, purple, red coral reefs growing into the palace terraces
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = 11.2 + (i % 3) * 2.2;
      const coral = buildCoralCluster(mats, i % 5, 1.55 + (i % 2) * 0.45);
      coral.position.set(Math.cos(a) * dist, -0.2, Math.sin(a) * dist);
      kingGrp.add(coral);
    }

    // Collectible Royal Coral Pearl Relic
    const relic = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), mats.pearlOrb);
    relic.position.set(0, 1.35, -2.5);
    kingGrp.add(relic);
    animatedSpinners.push(relic);
    interactables.push({
      id: 'pearl_coral_kingdom',
      kind: 'pearl_relic',
      label: 'Coral Kingdom Crown Pearl',
      actionVerb: 'Attune Pearl',
      position: new THREE.Vector3(kx, ky, kz - 2.5),
      radius: 3.2,
    });
  }

  // =========================================================================
  // LOCATION 03 — UNDERWATER CITY (-28, -13.5, -8)
  // =========================================================================
  {
    const cx = -28;
    const cy = -13.5;
    const cz = -8;
    const cityGrp = new THREE.Group();
    cityGrp.position.set(cx, cy, cz);
    group.add(cityGrp);

    // Grand Central Metropolis Glass Dome
    const central = buildGeodesicDome(10.5, mats, { withInteriorBuildings: true });
    cityGrp.add(central.group);
    walkTargets.push(central.floor);

    // 4 Satellite Residential & Public Domes arranged around the metropolis
    const satOffsets: Array<[number, number, number]> = [
      [-13.5, -6.5, 5.4],
      [13.5, -6.5, 5.4],
      [-12.5, 7.5, 4.8],
      [12.5, 7.5, 4.8],
    ];
    for (const [sx, sz, sr] of satOffsets) {
      const sat = buildGeodesicDome(sr, mats, { withInteriorBuildings: true });
      sat.group.position.set(sx, 0, sz);
      cityGrp.add(sat.group);
      walkTargets.push(sat.floor);

      // Short crystal connecting tube from central dome to satellite dome
      const dir = new THREE.Vector3(sx, 0, sz);
      const dist = dir.length();
      const mid = dir.clone().multiplyScalar(0.5);
      const tMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.7, dist - sr * 0.6, 14, 1, true),
        mats.tunnelGlass
      );
      tMesh.position.set(mid.x, 1.6, mid.z);
      tMesh.rotation.x = Math.PI / 2;
      tMesh.rotation.z = -Math.atan2(sx, sz);
      cityGrp.add(tMesh);
    }

    // Glowing city fountain plaza
    const cityBench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.85), mats.seatFabric);
    cityBench.position.set(0, 0.28, 7.8);
    cityGrp.add(cityBench);
    interactables.push({
      id: 'city_plaza_bench',
      kind: 'sit',
      label: 'Underwater City Promenade Bench',
      actionVerb: 'Sit',
      position: new THREE.Vector3(cx, cy, cz + 7.8),
      radius: 2.8,
      seatPosition: new THREE.Vector3(cx, cy + 0.52, cz + 7.8),
      seatRotationY: 0,
      exitPosition: new THREE.Vector3(cx, cy, cz + 9.2),
    });
  }

  // =========================================================================
  // LOCATION 04 — PEARL PALACE (2, -15.5, -46)
  // =========================================================================
  {
    const px = 2;
    const py = -15.5;
    const pz = -46;
    const palGrp = new THREE.Group();
    palGrp.position.set(px, py, pz);
    group.add(palGrp);

    // Grand tiered white-and-gold marble terrace
    const base = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 18.5, 1.2, 28), mats.pearlMarble);
    base.position.y = -0.6;
    base.receiveShadow = true;
    palGrp.add(base);
    walkTargets.push(base);

    // GIANT GLOWING IRIDESCENT PEARL Dome Centerpiece!
    const pearlShell = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      mats.crystalGlass
    );
    pearlShell.position.set(0, 3.8, -4.5);
    palGrp.add(pearlShell);

    // Golden onion-dome filigree ribs cradling the giant pearl
    for (let i = 0; i < 10; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(7.3, 0.16, 6, 24, Math.PI), mats.goldMetal);
      rib.position.set(0, 3.8, -4.5);
      rib.rotation.y = ((i + 0.5) / 10) * Math.PI;
      palGrp.add(rib);
    }
    const giantPearl = new THREE.Mesh(new THREE.SphereGeometry(4.1, 24, 18), mats.pearlOrb);
    giantPearl.position.set(0, 5.6, -4.5);
    palGrp.add(giantPearl);
    animatedSpinners.push(giantPearl);

    const crownFinial = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 10), mats.goldMetal);
    crownFinial.position.set(0, 12.6, -4.5);
    palGrp.add(crownFinial);

    // Palace colonnade & flanking golden towers (strictly submerged below y=0!)
    const pTowers: Array<[number, number, number, number]> = [
      [-10.5, -6.5, 9.2, 1.7],
      [10.5, -6.5, 9.2, 1.7],
      [-13.2, 1.5, 7.0, 1.5],
      [13.2, 1.5, 7.0, 1.5],
      [-5.8, -11.5, 10.2, 1.6],
      [5.8, -11.5, 10.2, 1.6],
    ];
    for (const [tx, tz, th, tr] of pTowers) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.85, tr, th, 12), mats.pearlMarble);
      col.position.set(tx, th * 0.5, tz);
      palGrp.add(col);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(tr * 1.15, 14, 10), mats.goldMetal);
      dome.position.set(tx, th, tz);
      palGrp.add(dome);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(tr * 0.35, 2.6, 8), mats.goldMetal);
      spire.position.set(tx, th + tr + 1.1, tz);
      palGrp.add(spire);
      circleColliders.push({ id: `pp_tower_${tx}_${tz}`, x: px + tx, z: pz + tz, radius: tr + 0.35 });
    }

    // Royal Entrance Arch + Blue Trident Banners
    const palGate = buildEntranceArch(7.6, 6.2, mats, undefined, true);
    palGate.position.set(0, 0, 7.2);
    palGrp.add(palGate);
    for (const bx of [-5.2, 5.2]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.8), mats.royalBannerMat);
      banner.position.set(bx, 4.0, 7.6);
      palGrp.add(banner);
    }

    // Cascading Underwater Waterfalls pouring down the front palace cliffs!
    for (const [wx, wz, ww] of [
      [-6.5, 14.5, 4.4],
      [0, 16.0, 5.8],
      [6.5, 14.5, 4.4],
    ]) {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(ww, 7.5), mats.waterfallMat);
      fall.position.set(wx, -3.5, wz);
      fall.rotation.x = -0.18;
      palGrp.add(fall);
    }

    // Pearl Palace Relic Interactable
    interactables.push({
      id: 'pearl_palace_heart',
      kind: 'pearl_relic',
      label: 'Heart of the Pearl Palace',
      actionVerb: 'Attune Pearl',
      position: new THREE.Vector3(px, py, pz + 2.2),
      radius: 3.8,
    });
  }

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      for (let i = 0; i < animatedSpinners.length; i++) {
        animatedSpinners[i].rotation.y = elapsed * 0.45 + i;
      }
    },
  };
}
