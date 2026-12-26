import * as THREE from 'three';
import type { IceLandMaterials } from './iceMaterials';
import { HARBOUR_WATER_Y, sampleIceTerrainHeight } from './iceTerrain';
import type {
  IceBoxCollider,
  IceCircleCollider,
  IceInteractable,
} from './iceTypes';

export interface IceLocationsHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  update(elapsed: number): void;
}

/**
 * Helper: builds a detailed snow-covered alpine timber cottage with stone foundation,
 * steep snow-draped roof, chimney, eaves icicles, and warm golden glowing windows.
 */
function createAlpineCottage(mats: IceLandMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 4.4), mats.bridgeStone);
  base.position.y = 0.55;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 3.8), mats.alpineWood);
  walls.position.y = 2.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Timber corner framing beams
  for (const sx of [-2.28, 2.28]) {
    for (const sz of [-1.88, 1.88]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.9, 0.24), mats.darkTimber);
      beam.position.set(sx, 2.5, sz);
      g.add(beam);
    }
  }

  // Steep snow-blanketed gable roof
  const roofGeo = new THREE.ConeGeometry(3.8, 2.8, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, mats.snowRoof);
  roof.position.y = 5.2;
  roof.scale.set(1.12, 1.0, 0.96);
  roof.castShadow = true;
  g.add(roof);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 0.7), mats.bridgeStone);
  chimney.position.set(1.3, 5.6, -0.8);
  g.add(chimney);

  // Warm glowing doorway & windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.7, 0.14), mats.warmWindowGlow);
  door.position.set(0, 1.85, 1.92);
  g.add(door);

  for (const wx of [-1.35, 1.35]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.14), mats.warmWindowGlow);
    win.position.set(wx, 2.55, 1.92);
    g.add(win);
  }
  for (const side of [-1, 1]) {
    const swin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.1), mats.warmWindowGlow);
    swin.position.set(side * 2.32, 2.55, 0);
    g.add(swin);
  }

  // Hanging crystalline icicles along front eave
  for (let i = -3; i <= 3; i++) {
    const ih = 0.42 + ((Math.abs(i * 3) + 1) % 3) * 0.14;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.06, ih, 4), mats.icicleIce);
    ic.rotation.x = Math.PI;
    ic.position.set(i * 0.68, 3.85 - ih * 0.5, 2.25);
    g.add(ic);
  }

  return g;
}

/**
 * Helper: builds an ornate octagonal snow-draped wooden pavilion/gazebo with hanging warm lanterns.
 */
function createWoodenPavilion(mats: IceLandMaterials, radius = 3.8, height = 3.6): THREE.Group {
  const g = new THREE.Group();

  const pillars = 8;
  for (let i = 0; i < pillars; i++) {
    const ang = (i / pillars) * Math.PI * 2;
    const px = Math.cos(ang) * (radius - 0.35);
    const pz = Math.sin(ang) * (radius - 0.35);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, height, 8), mats.darkTimber);
    col.position.set(px, height * 0.5, pz);
    col.castShadow = true;
    g.add(col);

    // Warm hanging lantern on alternating pillars
    if (i % 2 === 0) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.32), mats.lanternGlow);
      lamp.position.set(px * 0.92, height - 0.55, pz * 0.92);
      g.add(lamp);
    }
  }

  // Snow-blanketed tiered octagonal roof
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(radius + 0.85, 2.2, 8), mats.snowRoof);
  roofLower.position.y = height + 1.05;
  roofLower.castShadow = true;
  g.add(roofLower);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.52, 1.5, 8), mats.snowRoof);
  roofUpper.position.y = height + 2.45;
  g.add(roofUpper);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), mats.goldTrim);
  finial.position.y = height + 3.45;
  g.add(finial);

  return g;
}

/**
 * Helper: builds a grounded wooden bench and registers a 'sit' interactable.
 */
function addWoodenBench(
  parent: THREE.Group,
  mats: IceLandMaterials,
  interactables: IceInteractable[],
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number
): void {
  const bench = new THREE.Group();
  bench.position.set(x, y, z);
  bench.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.62), mats.alpineWood);
  seat.position.y = 0.48;
  bench.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.1), mats.alpineWood);
  back.position.set(0, 0.78, -0.26);
  bench.add(back);

  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.56), mats.darkTimber);
    leg.position.set(lx, 0.24, 0);
    bench.add(leg);
  }
  parent.add(bench);

  const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit',
    position: new THREE.Vector3(x, y + 0.5, z),
    radius: 2.6,
    seatPosition: new THREE.Vector3(x, y + 0.52, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + forward.x * 1.15, y, z + forward.z * 1.15),
  });
}

/**
 * Helper: adds a glowing Frost Crystal cluster interactable.
 */
function addFrostCrystalCluster(
  parent: THREE.Group,
  mats: IceLandMaterials,
  interactables: IceInteractable[],
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  animatedCrystals: THREE.Object3D[]
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const specs: Array<[number, number, number, number, number]> = [
    [0, 1.0, 0, 0.36, 2.1],
    [-0.42, 0.72, 0.24, 0.24, 1.45],
    [0.44, 0.68, -0.22, 0.22, 1.35],
    [0.12, 0.52, 0.46, 0.18, 1.05],
  ];
  for (const [cx, cy, cz, r, h] of specs) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mats.crystallinePalaceIce);
    spire.position.set(cx, cy, cz);
    spire.rotation.set(cz * 0.4, cx * 1.2, -cx * 0.45);
    g.add(spire);
  }
  parent.add(g);
  animatedCrystals.push(g);

  interactables.push({
    id,
    kind: 'ice_crystal',
    label,
    actionVerb: 'Attune Crystal',
    position: new THREE.Vector3(x, y + 1.0, z),
    radius: 3.2,
  });
}

/**
 * Builds Ice Land Locations 01, 02, 03, 05, 09, 10 (Western & Northern Half):
 * - 01 Snowfall Arrival Village (Sishna-World Arch, cottages, harbour docks & boats)
 * - 02 Ice Castle (Tall blue-white translucent ice spires, walls, grand entrance & glowing hall)
 * - 03 Frozen Lake (Central Island Pavilion, Southern Cabin Islet, NW Gazebo)
 * - 05 Snow Mountain Trail (Scenic wooden resting gazebos & trail lanterns)
 * - 09 Frozen Waterfall (Layered translucent ice cascades, icicles & 2 upper viewing pavilions)
 * - 10 Northern Lights Viewpoint (Grand wooden summit deck, snowflake banners, star beacon & 3D Aurora curtains)
 */
export function buildIceLocationsWest(
  mats: IceLandMaterials,
  interactables: IceInteractable[],
  boxColliders: IceBoxCollider[],
  circleColliders: IceCircleCollider[]
): IceLocationsHandle {
  const group = new THREE.Group();
  group.name = 'IceLocationsWest';
  const walkTargets: THREE.Object3D[] = [];
  const animatedBoats: Array<{ obj: THREE.Object3D; baseY: number; phase: number }> = [];
  const animatedCrystals: THREE.Object3D[] = [];

  // =========================================================================
  // LOCATION 01 · SNOWFALL ARRIVAL VILLAGE (Bottom-Left Waterfront: -62, 52)
  // =========================================================================
  {
    const baseY = sampleIceTerrainHeight(-62, 52).y;

    // Grand Stone-and-Timber "SISHNA-WORLD" Entrance Archway (Collage 01!)
    const archGroup = new THREE.Group();
    archGroup.position.set(-62, baseY, 50);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.5), mats.bridgeStone);
      pillar.position.set(side * 4.2, 3.1, 0);
      pillar.castShadow = true;
      archGroup.add(pillar);
      circleColliders.push({ id: `arch_pillar_${side}`, x: -62 + side * 4.2, z: 50, radius: 1.0 });

      // Snow cap + warm golden lantern atop each pillar
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.35, 1.85), mats.snowRoof);
      cap.position.set(side * 4.2, 6.3, 0);
      archGroup.add(cap);

      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.65), mats.lanternGlow);
      lantern.position.set(side * 4.2, 7.05, 0);
      archGroup.add(lantern);

      // Hanging blue snowflake banner on each pillar
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.6), mats.snowflakeBanner);
      banner.position.set(side * 4.2, 3.6, 0.8);
      archGroup.add(banner);
    }

    // Grand arched beam + illuminated SISHNA-WORLD sign plaque
    const archSpan = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.45, 8, 22, Math.PI), mats.alpineWood);
    archSpan.position.set(0, 4.6, 0);
    archGroup.add(archSpan);

    const signMat = new THREE.MeshStandardMaterial({
      map: mats.arrivalSignTex,
      emissiveMap: mats.arrivalSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.35,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.55, 0.28), signMat);
    signBoard.position.set(0, 7.2, 0);
    archGroup.add(signBoard);
    group.add(archGroup);

    // Realm Directory Signboard right beside the arrival plaza
    const dirPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 6), mats.darkTimber);
    dirPost.position.set(-56.5, baseY + 1.1, 53.5);
    group.add(dirPost);
    const dirBoard = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.14), signMat);
    dirBoard.position.set(-56.5, baseY + 2.0, 53.5);
    dirBoard.rotation.y = -0.35;
    group.add(dirBoard);

    interactables.push({
      id: 'ice_realm_directory',
      kind: 'info_sign',
      label: 'Ice Land Kingdom Directory',
      actionVerb: 'Read Sign',
      position: new THREE.Vector3(-56.5, baseY + 1.5, 53.5),
      radius: 3.2,
    });

    // Snow-covered Arrival Village Cottages flanking the plaza
    const arrivalCabins: Array<[number, number, number, number]> = [
      [-74, 52, 0.35, 1.05],
      [-71, 44, 0.55, 0.96],
      [-51, 47, -0.45, 1.02],
      [-48, 56, -0.75, 0.95],
      [-76, 60, 0.15, 0.92],
    ];
    for (let i = 0; i < arrivalCabins.length; i++) {
      const [cx, cz, ry, sc] = arrivalCabins[i];
      const cy = sampleIceTerrainHeight(cx, cz).y;
      const cab = createAlpineCottage(mats, sc);
      cab.position.set(cx, cy - 0.1, cz);
      cab.rotation.y = ry;
      group.add(cab);
      boxColliders.push({
        id: `arrival_cabin_${i}`,
        minX: cx - 2.8 * sc,
        maxX: cx + 2.8 * sc,
        minZ: cz - 2.4 * sc,
        maxZ: cz + 2.4 * sc,
      });
    }

    // Waterfront Wooden Pavilion on the Arrival Harbour Pier (-62, 65)
    const pierPav = createWoodenPavilion(mats, 3.4, 3.2);
    pierPav.position.set(-62, 2.1, 65);
    group.add(pierPav);

    // Moored Wooden Arctic Sailboats gently bobbing in the harbour bay
    const boatSpecs: Array<[number, number, number]> = [
      [-53, 69, -0.4],
      [-73, 70, 0.55],
    ];
    for (let i = 0; i < boatSpecs.length; i++) {
      const [bx, bz, bry] = boatSpecs[i];
      const boat = new THREE.Group();
      boat.position.set(bx, HARBOUR_WATER_Y + 0.15, bz);
      boat.rotation.y = bry;

      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 5.6), mats.darkTimber);
      hull.position.y = 0.25;
      boat.add(hull);

      const prow = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 4), mats.darkTimber);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.z = Math.PI / 4;
      prow.position.set(0, 0.3, 3.8);
      boat.add(prow);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.8, 6), mats.alpineWood);
      mast.position.set(0, 3.1, 0.2);
      boat.add(mast);

      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.4), mats.boatSail);
      sail.position.set(0, 3.6, 0.45);
      boat.add(sail);

      const boatLamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), mats.lanternGlow);
      boatLamp.position.set(0, 1.35, -2.4);
      boat.add(boatLamp);

      group.add(boat);
      animatedBoats.push({ obj: boat, baseY: HARBOUR_WATER_Y + 0.15, phase: i * 1.9 });
    }

    // Grounded seating benches in Snowfall Arrival Village
    addWoodenBench(group, mats, interactables, 'sit_arrival_plaza', 'Arrival Harbour Bench', -58, baseY, 58, Math.PI * 0.1);
    addWoodenBench(group, mats, interactables, 'sit_arrival_pier', 'Harbour Pavilion Bench', -62, 2.1, 63.2, 0);
  }

  // =========================================================================
  // LOCATION 02 · ICE CASTLE (Upper-Center Cliff Plateau: +2, -48, Y: 13.5m)
  // =========================================================================
  {
    const cx = 2;
    const cz = -48;
    const cy = 13.5;
    const castle = new THREE.Group();
    castle.position.set(cx, cy, cz);

    // Monumental octagonal ice foundation terrace (walkable floor!)
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.5, 1.2, 12), mats.frostedWhiteIce);
    terrace.position.y = -0.6;
    terrace.receiveShadow = true;
    castle.add(terrace);
    walkTargets.push(terrace);

    // Accessible Glowing Grand Hall Floor & Open Vaulted Archway Interior
    const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.25, 13.5), mats.clearTransparentIce);
    hallFloor.position.set(0, 0.08, -2.0);
    castle.add(hallFloor);
    walkTargets.push(hallFloor);

    // Side & Back Ice Castle Curtain Walls (leaving front grand entrance open to walk inside!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 9.5, 1.4), mats.translucentArchitecturalIce);
    backWall.position.set(0, 4.75, -8.6);
    castle.add(backWall);
    boxColliders.push({ id: 'ice_castle_back_wall', minX: cx - 7.4, maxX: cx + 7.4, minZ: cz - 9.4, maxZ: cz - 7.8 });

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.8, 12.6), mats.translucentArchitecturalIce);
      sideWall.position.set(side * 6.8, 4.4, -2.2);
      castle.add(sideWall);
      boxColliders.push({
        id: `ice_castle_side_${side}`,
        minX: cx + side * 6.8 - 0.9,
        maxX: cx + side * 6.8 + 0.9,
        minZ: cz - 8.6,
        maxZ: cz + 4.0,
      });

      // Interior glowing gothic ice columns & snowflake banners
      for (const iz of [-5.2, -1.6, 2.0]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8.2, 8), mats.polishedSculptureIce);
        col.position.set(side * 5.2, 4.1, iz);
        castle.add(col);
      }
      const hallBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.6), mats.snowflakeBanner);
      hallBanner.position.set(side * 5.9, 5.2, -2.2);
      hallBanner.rotation.y = -side * Math.PI * 0.5;
      castle.add(hallBanner);
    }

    // Grand Pointed-Arch Crystal Entrance Portal (front of castle at z = +4.2)
    for (const side of [-1, 1]) {
      const gateTower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 12.5, 8), mats.translucentArchitecturalIce);
      gateTower.position.set(side * 4.4, 6.25, 4.2);
      castle.add(gateTower);
      const gateSpire = new THREE.Mesh(new THREE.ConeGeometry(1.85, 6.8, 8), mats.polishedSculptureIce);
      gateSpire.position.set(side * 4.4, 15.8, 4.2);
      castle.add(gateSpire);
      circleColliders.push({ id: `castle_gate_tower_${side}`, x: cx + side * 4.4, z: cz + 4.2, radius: 1.9 });

      // Glowing Ice Guardian Statue & Warm Brazier flanking the entrance (Collage 01!)
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), mats.thickGlacierIce);
      ped.position.set(side * 6.2, 0.7, 6.4);
      castle.add(ped);
      const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), mats.brazierFireGlow);
      brazier.position.set(side * 6.2, 1.75, 6.4);
      castle.add(brazier);
    }

    // Pointed arch lintel above entrance
    const archLintel = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.48, 8, 18, Math.PI), mats.polishedSculptureIce);
    archLintel.position.set(0, 5.8, 4.2);
    castle.add(archLintel);

    // Tall Slender Gothic Ice Castle Spires & Central Keep Towers (distinct from Crystal Palace's dome!)
    const towerSpecs: Array<[number, number, number, number, number]> = [
      [0, -7.8, 2.4, 16.5, 10.5],     // Tallest Central Citadel Spire
      [-5.6, -7.4, 1.8, 13.5, 8.2],   // NW Citadel Spire
      [5.6, -7.4, 1.8, 13.5, 8.2],    // NE Citadel Spire
      [-10.2, -3.2, 1.65, 11.2, 6.8], // West Outer Turret
      [10.2, -3.2, 1.65, 11.2, 6.8],  // East Outer Turret
      [-9.4, 3.0, 1.4, 9.6, 5.4],     // SW Watch Turret
      [9.4, 3.0, 1.4, 9.6, 5.4],      // SE Watch Turret
    ];
    for (let i = 0; i < towerSpecs.length; i++) {
      const [tx, tz, rad, h, spireH] = towerSpecs[i];
      const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad, h, 8), mats.translucentArchitecturalIce);
      body.position.set(tx, h * 0.5, tz);
      castle.add(body);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.15, spireH, 8), mats.polishedSculptureIce);
      spire.position.set(tx, h + spireH * 0.5, tz);
      castle.add(spire);

      // Glowing tall lancet window on tower
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 0.18), mats.clearTransparentIce);
      win.position.set(tx, h * 0.62, tz + rad * 0.92);
      castle.add(win);
    }

    // Hanging Crystal Chandelier inside the Grand Hall
    const chandelier = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 1), mats.polishedSculptureIce);
    chandelier.position.set(0, 7.6, -2.2);
    castle.add(chandelier);

    // Frozen cliff ice cascades spilling down from the Ice Castle cliff into Frozen Lake
    for (const fx of [-9.5, -4.5, 7.5, 11.5]) {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 11.5), mats.layeredWaterfallIce);
      fall.position.set(fx, -5.8, 13.5);
      castle.add(fall);
    }

    group.add(castle);

    addFrostCrystalCluster(group, mats, interactables, 'crystal_ice_castle', 'Ice Castle Grand Hall Crystal', cx, cy + 0.15, cz - 2.2, animatedCrystals);
    addWoodenBench(group, mats, interactables, 'sit_ice_castle', 'Ice Castle Terrace Bench', cx - 5.2, cy, cz + 8.5, 0.2);
  }

  // =========================================================================
  // LOCATION 03 · FROZEN LAKE LANDMARKS (Center: -2, -4)
  // =========================================================================
  {
    // Central Island Octagonal Wooden Pavilion (-2, -8, Y: 2.65)
    const centerPav = createWoodenPavilion(mats, 4.6, 3.9);
    centerPav.position.set(-2, 2.65, -8);
    group.add(centerPav);

    // Snowflake banners hanging on the Central Lake Pavilion
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.5), mats.snowflakeBanner);
      b.position.set(-2 + Math.cos(ang) * 4.2, 4.8, -8 + Math.sin(ang) * 4.2);
      b.rotation.y = -ang + Math.PI / 2;
      group.add(b);
    }

    addWoodenBench(group, mats, interactables, 'sit_lake_pavilion', 'Frozen Lake Pavilion Bench', -2, 2.65, -9.8, 0);
    addFrostCrystalCluster(group, mats, interactables, 'crystal_frozen_lake', 'Frozen Lake Heart Crystal', -2, 2.65, -5.8, animatedCrystals);

    // Southern Snow-Covered Islet Cozy Cabin (+14, +10)
    const sIsleY = sampleIceTerrainHeight(14, 10).y;
    const isleCabin = createAlpineCottage(mats, 0.72);
    isleCabin.position.set(14, sIsleY - 0.1, 10);
    isleCabin.rotation.y = -0.5;
    group.add(isleCabin);
    boxColliders.push({ id: 'lake_south_isle_cabin', minX: 11.8, maxX: 16.2, minZ: 8.2, maxZ: 11.8 });

    // Northwest Lakeside Wooden Gazebo (-28, -18, Y: 2.4)
    const nwGazebo = createWoodenPavilion(mats, 3.2, 3.2);
    nwGazebo.position.set(-28, 2.4, -18);
    group.add(nwGazebo);
    addWoodenBench(group, mats, interactables, 'sit_lake_nw_gazebo', 'Lakeside Gazebo Bench', -28, 2.4, -19.2, 0.4);
  }

  // =========================================================================
  // LOCATION 05 · SNOW MOUNTAIN TRAIL (Left-Upper Ridge: -58, -18)
  // =========================================================================
  {
    // Scenic Wooden Resting Gazebo 1 (mid trail overlook)
    const gz1Y = sampleIceTerrainHeight(-63, -17).y;
    const gz1 = createWoodenPavilion(mats, 2.9, 3.0);
    gz1.position.set(-63, gz1Y, -17);
    group.add(gz1);
    addWoodenBench(group, mats, interactables, 'sit_mountain_trail', 'Mountain Trail Resting Bench', -63, gz1Y, -17.8, 0.85);

    // Scenic Wooden Resting Gazebo 2 (upper switchback overlook)
    const gz2Y = sampleIceTerrainHeight(-56, -34).y;
    const gz2 = createWoodenPavilion(mats, 2.7, 2.9);
    gz2.position.set(-56, gz2Y, -34);
    group.add(gz2);
  }

  // =========================================================================
  // LOCATION 09 · FROZEN WATERFALL (Left-Mid Cliff Cascade: -64, +14)
  // =========================================================================
  {
    // Massive Multi-Tiered Layered Translucent Frozen Ice Cascades!
    const cascadeSpecs: Array<[number, number, number, number, number, number]> = [
      [-64, 5.6, 10.6, 10.5, 8.6, 0.08],
      [-71, 5.4, 9.8, 7.8, 8.4, 0.25],
      [-57, 5.2, 11.2, 6.8, 8.0, -0.18],
    ];
    for (const [wx, wy, wz, w, h, ry] of cascadeSpecs) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 8), mats.layeredWaterfallIce);
      sheet.position.set(wx, wy, wz);
      sheet.rotation.y = ry;
      group.add(sheet);

      // Sculpted thick glacier ice ribs behind the waterfall curtain
      for (let r = -2; r <= 2; r++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, h * 0.92, 6), mats.thickGlacierIce);
        col.position.set(wx + r * (w * 0.2), wy, wz - 0.55);
        group.add(col);
      }

      // Long shimmering icicles hanging along the waterfall crest
      for (let ic = -4; ic <= 4; ic++) {
        const ih = 1.6 + (Math.abs(ic * 3) % 4) * 0.65;
        const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.18, ih, 5), mats.icicleIce);
        icicle.rotation.x = Math.PI;
        icicle.position.set(wx + ic * (w * 0.1), wy + h * 0.44 - ih * 0.5, wz + 0.35);
        group.add(icicle);
      }
    }

    // Two Wooden Viewing Pavilions at the Top of the Frozen Waterfall (Collage 05!)
    const wfPavW = createWoodenPavilion(mats, 3.4, 3.2);
    wfPavW.position.set(-72, 9.4, 5);
    group.add(wfPavW);

    const wfPavE = createWoodenPavilion(mats, 3.4, 3.2);
    wfPavE.position.set(-53, 9.4, 7);
    group.add(wfPavE);

    addWoodenBench(group, mats, interactables, 'sit_waterfall_top', 'Upper Waterfall Pavilion Bench', -53, 9.4, 5.8, 0.2);
    addFrostCrystalCluster(group, mats, interactables, 'crystal_frozen_waterfall', 'Frozen Waterfall Cascade Crystal', -58, 2.2, 19.5, animatedCrystals);
  }

  // =========================================================================
  // LOCATION 10 · NORTHERN LIGHTS VIEWPOINT (Top-Left Summit: -48, -54, Y: 21.0m)
  // =========================================================================
  {
    const sx = -48;
    const sz = -54;
    const sy = 21.0;
    const summit = new THREE.Group();
    summit.position.set(sx, sy, sz);

    // Safe perimeter wooden observation railings + tall snowflake banner poles & warm lanterns (Collage 05!)
    const railSegs = 16;
    const deckR = 10.2;
    for (let i = 0; i < railSegs; i++) {
      // Leave south-southeast staircase entrance open!
      const ang = (i / railSegs) * Math.PI * 2;
      if (ang > Math.PI * 0.36 && ang < Math.PI * 0.64) continue;

      const rx = Math.cos(ang) * deckR;
      const rz = Math.sin(ang) * deckR;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 6), mats.darkTimber);
      post.position.set(rx, 0.68, rz);
      summit.add(post);

      const nextAng = ((i + 1) / railSegs) * Math.PI * 2;
      const nx = Math.cos(nextAng) * deckR;
      const nz = Math.sin(nextAng) * deckR;
      const midX = (rx + nx) * 0.5;
      const midZ = (rz + nz) * 0.5;
      const segLen = Math.hypot(nx - rx, nz - rz);
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, segLen), mats.alpineWood);
      railBar.position.set(midX, 1.15, midZ);
      railBar.rotation.y = Math.atan2(nx - rx, nz - rz);
      summit.add(railBar);

      // Tall banner & lantern poles around the summit rim
      if (i % 2 === 0) {
        const tallPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 6), mats.darkTimber);
        tallPole.position.set(rx * 0.96, 2.2, rz * 0.96);
        summit.add(tallPole);

        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.38), mats.lanternGlow);
        lamp.position.set(rx * 0.96, 4.55, rz * 0.96);
        summit.add(lamp);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.1), mats.snowflakeBanner);
        flag.position.set(rx * 0.92, 3.1, rz * 0.92);
        flag.rotation.y = -ang + Math.PI / 2;
        summit.add(flag);
      }
    }

    // Central Illuminated Aurora Star-Beacon Monument
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 1.4, 8), mats.bridgeStone);
    beaconBase.position.y = 0.7;
    summit.add(beaconBase);
    const beaconPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 4.6, 8), mats.goldTrim);
    beaconPillar.position.y = 3.6;
    summit.add(beaconPillar);
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mats.lanternGlow);
    starCore.position.y = 6.2;
    summit.add(starCore);
    circleColliders.push({ id: 'aurora_beacon_base', x: sx, z: sz, radius: 1.7 });

    group.add(summit);

    // Viewing Benches & Panoramic Aurora Borealis Vista Interactable
    addWoodenBench(group, mats, interactables, 'sit_aurora_summit', 'Aurora Summit Viewing Bench', sx + 4.5, sy, sz + 3.2, -0.8);
    interactables.push({
      id: 'aurora_summit_vista',
      kind: 'viewpoint_vista',
      label: 'Northern Lights Panorama',
      actionVerb: 'Gaze at Aurora',
      position: new THREE.Vector3(sx + 2.4, sy + 1.2, sz + 4.5),
      radius: 4.5,
      viewOrigin: new THREE.Vector3(sx + 3.5, sy + 3.4, sz + 5.0),
      viewLookAt: new THREE.Vector3(12, 16, -24),
    });

    // Sweeping Animated 3D Aurora Borealis Curtains overhead!
    const auroraSpecs: Array<[number, number, number, number, number, number]> = [
      [-32, 54, -84, 128, 34, 0.22],
      [-62, 60, -72, 110, 30, 0.62],
      [18, 56, -92, 124, 32, -0.18],
    ];
    for (let i = 0; i < auroraSpecs.length; i++) {
      const [ax, ay, az, w, h, ry] = auroraSpecs[i];
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h, 36, 4),
        mats.auroraShaders[i % mats.auroraShaders.length]
      );
      curtain.position.set(ax, ay, az);
      curtain.rotation.y = ry;
      group.add(curtain);
    }
  }

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      for (const b of animatedBoats) {
        b.obj.position.y = b.baseY + Math.sin(elapsed * 1.4 + b.phase) * 0.12;
        b.obj.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.04;
      }
      for (let i = 0; i < animatedCrystals.length; i++) {
        animatedCrystals[i].rotation.y = elapsed * 0.35 + i;
      }
    },
  };
}
