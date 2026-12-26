import * as THREE from 'three';
import { createCosmicSkyDomeShader, type GalaxyMaterialSet } from './galaxyMaterials';
import type {
  GalaxyBoxCollider,
  GalaxyCircleCollider,
  GalaxyDestinationDef,
  GalaxyInteractable,
} from './galaxyTypes';

import {
  buildGalaxyDestinationExpansion,
  type GalaxyExpansionHandle,
} from './galaxyExpansion';

export interface BuiltDestinationWorld {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  interactables: GalaxyInteractable[];
  boxColliders: GalaxyBoxCollider[];
  circleColliders: GalaxyCircleCollider[];
  entrancePos: THREE.Vector3;
  spacecraftPadPos: THREE.Vector3;
  boundsRadius: number;
  expansion?: GalaxyExpansionHandle;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export function addSubAreaBeacon(
  parent: THREE.Group,
  x: number,
  z: number,
  colorHex: number,
  label: string,
  description: string,
  mats: GalaxyMaterialSet,
  interactables: GalaxyInteractable[],
  id: string
): void {
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.22, 16), mats.stationDarkMetal);
  plinth.position.set(x, 0.11, z);
  parent.add(plinth);

  const ringMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 8, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, 0.24, z);
  parent.add(ring);

  const holoPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.3, 8), mats.stationHull);
  holoPost.position.set(x + 2.2, 0.65, z - 1.6);
  parent.add(holoPost);

  const holoCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), ringMat);
  holoCap.position.set(x + 2.2, 1.65, z - 1.6);
  parent.add(holoCap);

  interactables.push({
    id: `sub_info_${id}`,
    label,
    actionVerb: 'Inspect Landmark',
    kind: 'landmark',
    x: x + 2.2,
    y: 0,
    z: z - 1.6,
    radius: 3.2,
    infoTitle: label,
    infoBody: description,
  });
}

export function addPathwayRibbon(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  mat: THREE.Material,
  glowMat: THREE.Material,
  walkTargets: THREE.Object3D[]
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) return;
  const angle = Math.atan2(dx, dz);
  const mx = (x1 + x2) * 0.5;
  const mz = (z1 + z2) * 0.5;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, len), mat);
  deck.position.set(mx, 0.04, mz);
  deck.rotation.y = angle;
  deck.receiveShadow = true;
  parent.add(deck);
  walkTargets.push(deck);

  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, len), glowMat);
    const nx = Math.cos(angle) * (width * 0.48) * side;
    const nz = -Math.sin(angle) * (width * 0.48) * side;
    strip.position.set(mx + nx, 0.11, mz + nz);
    strip.rotation.y = angle;
    parent.add(strip);
  }
}

export function addCosmicBench(
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  label: string,
  mats: GalaxyMaterialSet,
  interactables: GalaxyInteractable[],
  id: string
): void {
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.78), mats.stationHull);
  seat.position.set(x, 0.24, z);
  seat.rotation.y = rotY;
  parent.add(seat);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.08, 0.82), mats.cyanGlow);
  trim.position.set(x, 0.44, z);
  trim.rotation.y = rotY;
  parent.add(trim);

  interactables.push({
    id,
    label,
    actionVerb: 'Sit & Relax',
    kind: 'seat',
    x,
    y: 0,
    z,
    radius: 2.5,
    seatPos: new THREE.Vector3(x, 0.48, z),
    seatRotY: rotY,
  });
}

export function addDestinationSkyAndStars(
  group: THREE.Group,
  def: GalaxyDestinationDef,
  mats: GalaxyMaterialSet,
  disposables: Array<{ dispose(): void }>
): { skyMat: THREE.ShaderMaterial; galaxyMesh: THREE.Mesh } {
  const atm = def.atmosphere;
  const skyMat = createCosmicSkyDomeShader(atm.skyZenith, atm.skyHorizon, atm.skyNebulaA, atm.skyNebulaB);
  const skyGeo = new THREE.SphereGeometry(950, 28, 18);
  disposables.push(skyMat, skyGeo);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // Distant spiral galaxy painted in the sky
  const galMat = new THREE.MeshBasicMaterial({
    map: mats.spiralGalaxyTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const galGeo = new THREE.PlaneGeometry(240, 240);
  disposables.push(galMat, galGeo);
  const galaxyMesh = new THREE.Mesh(galGeo, galMat);
  galaxyMesh.position.set(-140, 145, -390);
  galaxyMesh.rotation.set(0.24, 0.35, 0.12);
  group.add(galaxyMesh);

  // Distant ringed planet on the horizon
  const pMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.72, metalness: 0.12 });
  const pGeo = new THREE.SphereGeometry(48, 22, 16);
  disposables.push(pMat, pGeo);
  const planet = new THREE.Mesh(pGeo, pMat);
  planet.position.set(245, 110, -370);
  group.add(planet);

  return { skyMat, galaxyMesh };
}

function addArrivalPad(
  group: THREE.Group,
  padPos: THREE.Vector3,
  accentMat: THREE.Material,
  mats: GalaxyMaterialSet,
  walkTargets: THREE.Object3D[],
  interactables: GalaxyInteractable[]
): void {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.2, 28), mats.stationDarkMetal);
  pad.position.set(padPos.x, 0.08, padPos.z);
  pad.receiveShadow = true;
  group.add(pad);
  walkTargets.push(pad);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 36), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(padPos.x, 0.2, padPos.z);
  group.add(ring);

  interactables.push({
    id: 'dest_personal_spacecraft',
    label: 'Personal Spacecraft',
    actionVerb: 'Open Spacecraft Travel',
    kind: 'spacecraft',
    x: padPos.x,
    y: 0,
    z: padPos.z,
    radius: 5.5,
  });
}

/**
 * Builds Destinations 01–05 as distinct, independent, richly detailed 3D worlds.
 */
export function buildGalaxyWorldA(
  def: GalaxyDestinationDef,
  mats: GalaxyMaterialSet
): BuiltDestinationWorld {
  const group = new THREE.Group();
  group.name = `GalaxyWorld_${def.id}`;
  const walkTargets: THREE.Object3D[] = [];
  const interactables: GalaxyInteractable[] = [];
  const boxColliders: GalaxyBoxCollider[] = [];
  const circleColliders: GalaxyCircleCollider[] = [];
  const disposables: Array<{ dispose(): void }> = [];
  const animRotators: THREE.Object3D[] = [];

  const { skyMat, galaxyMesh } = addDestinationSkyAndStars(group, def, mats, disposables);

  const entranceSub = def.subAreas.find((s) => s.isEntrance) ?? def.subAreas[0];
  const entrancePos = new THREE.Vector3(entranceSub.x, 0, entranceSub.z);
  const spacecraftPadPos = new THREE.Vector3(entranceSub.x - 8.5, 0.05, entranceSub.z + 5.5);

  // ==================== 01. CENTRAL SPACE STATION ====================
  if (def.id === 'central_space_station') {
    // Giant circular multi-ring orbital platform
    const mainDisc = new THREE.Mesh(new THREE.CylinderGeometry(52, 50, 1.2, 48), mats.stationDeck);
    mainDisc.position.y = -0.6;
    mainDisc.receiveShadow = true;
    group.add(mainDisc);
    walkTargets.push(mainDisc);

    // Concentric illuminated rings
    for (const [r, mat] of [
      [51.5, mats.cyanGlow],
      [34.0, mats.stationGoldTrim],
      [14.5, mats.cyanGlow],
    ] as Array<[number, THREE.Material]>) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 10, 56), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);
    }

    // Perimeter glass safety wall
    const outerRail = new THREE.Mesh(
      new THREE.CylinderGeometry(51.4, 51.4, 1.3, 48, 1, true),
      mats.glassRailing
    );
    outerRail.position.y = 0.65;
    group.add(outerRail);

    // Iconic Central Blue Spire & Geodesic Dome (Upper Spire District)
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 1.8, 28), mats.stationDarkMetal);
    domeBase.position.y = 0.9;
    group.add(domeBase);
    circleColliders.push({ x: 0, z: 0, radius: 6.2 });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.glassDome
    );
    dome.position.y = 1.6;
    group.add(dome);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.8, 22, 10), mats.cyanGlow);
    spire.position.y = 14.5;
    group.add(spire);

    const spireRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.28, 10, 32), mats.stationGoldTrim);
    spireRing.rotation.x = Math.PI / 2;
    spireRing.position.y = 11.5;
    group.add(spireRing);
    animRotators.push(spireRing);

    // Architectural district pavilions at each sub-area
    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 0, sub.x, sub.z, 3.6, mats.stationDarkMetal, mats.cyanGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);

      if (sub.id !== 'upper_spire_district' && sub.id !== 'grand_central_plaza') {
        const pav = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 4.6, 12), mats.stationHull);
        pav.position.set(sub.x * 1.12, 2.3, sub.z * 1.12);
        pav.castShadow = true;
        group.add(pav);
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(4.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          mats.glassDome
        );
        cap.position.set(sub.x * 1.12, 4.6, sub.z * 1.12);
        group.add(cap);
        circleColliders.push({ x: sub.x * 1.12, z: sub.z * 1.12, radius: 4.5 });
      }
    }

    // Cosmic Observation Deck panoramic vista
    interactables.push({
      id: 'css_observation_vista',
      label: 'Cosmic Observation Deck',
      actionVerb: 'Gaze at Cosmos',
      kind: 'telescope',
      x: 0,
      y: 0,
      z: -42,
      radius: 4.0,
      vistaOrigin: new THREE.Vector3(0, 5.2, -46),
      vistaLookAt: new THREE.Vector3(-25, 22, -120),
    });

    addCosmicBench(group, 6, 18, Math.PI, 'Grand Plaza Lounge Bench', mats, interactables, 'css_bench_1');
    addArrivalPad(group, spacecraftPadPos, mats.cyanGlow, mats, walkTargets, interactables);
  }

  // ==================== 02. LUNAR BASE ====================
  else if (def.id === 'lunar_base') {
    // Cratered grey lunar terrain disc
    const moonGround = new THREE.Mesh(new THREE.CylinderGeometry(58, 56, 1.4, 48), mats.lunarRegolith);
    moonGround.position.y = -0.7;
    moonGround.receiveShadow = true;
    group.add(moonGround);
    walkTargets.push(moonGround);

    // Sculpted Lunar Craters (raised crater rims around Crater Exploration Zone & outer lunar horizon)
    for (const [cx, cz, rad] of [
      [-32, -14, 9.5],
      [-42, -32, 8.0],
      [40, -28, 7.5],
      [42, 26, 6.8],
      [-36, 32, 7.2],
    ]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(rad, 1.1, 10, 28), mats.lunarRock);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(cx, 0.3, cz);
      rim.scale.set(1, 1, 0.55);
      group.add(rim);
    }

    // Central Illuminated Lunar Command Spire
    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 2.2, 12), mats.stationDarkMetal);
    spireBase.position.set(0, 1.1, 12);
    group.add(spireBase);
    const spireTower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.85, 18.0, 10), mats.stationHull);
    spireTower.position.set(0, 10.5, 12);
    group.add(spireTower);
    const spireTip = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), mats.cyanGlow);
    spireTip.position.set(0, 20.2, 12);
    group.add(spireTip);
    circleColliders.push({ x: 0, z: 12, radius: 4.0 });

    // Transparent Pressurised Habitation Domes with green trees inside
    for (const [dx, dz, r] of [
      [0, -4, 7.2],
      [-9, -6, 5.2],
      [9.5, -5, 5.2],
    ]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.9, 24), mats.stationDarkMetal);
      base.position.set(dx, 0.45, dz);
      group.add(base);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        mats.glassDome
      );
      dome.position.set(dx, 0.85, dz);
      group.add(dome);
      const innerGreenery = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.78, 0.35, 18), mats.researchGrass);
      innerGreenery.position.set(dx, 0.95, dz);
      group.add(innerGreenery);
      circleColliders.push({ x: dx, z: dz, radius: r * 0.85 });
    }

    // Solar Energy Fields (rows of glowing angled solar arrays at x=38, z=4)
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.2), mats.solarPanel);
        panel.position.set(32 + col * 4.2, 1.35, -2 + row * 4.2);
        panel.rotation.x = 0.42;
        group.add(panel);
      }
    }

    // Lunar Rovers parked at Lunar Rover Exploration District (28, 18)
    for (const [rx, rz] of [
      [25, 16],
      [31, 20],
    ]) {
      const roverBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 3.2), mats.stationHull);
      roverBody.position.set(rx, 0.95, rz);
      group.add(roverBody);
      const roverCab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 1.4), mats.glassDome);
      roverCab.position.set(rx, 1.65, rz + 0.4);
      group.add(roverCab);
      circleColliders.push({ x: rx, z: rz, radius: 1.9 });
    }

    // Underground Lunar Facility Tunnel Portal (-16, -32)
    const tunnelArch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.75, 10, 20, Math.PI), mats.industrialSteel);
    tunnelArch.position.set(-16, 0, -34);
    group.add(tunnelArch);
    const tunnelGlow = new THREE.Mesh(new THREE.CircleGeometry(3.1, 18, 0, Math.PI), mats.amberGlow);
    tunnelGlow.position.set(-16, 0.1, -34.2);
    group.add(tunnelGlow);

    // Communication Satellite Dish (-38, 6)
    const commDish = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
      mats.observatorySilver
    );
    commDish.position.set(-40, 4.8, 6);
    commDish.rotation.set(0.65, 0.5, -0.4);
    group.add(commDish);

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 24, sub.x, sub.z, 2.8, mats.stationDarkMetal, mats.blueGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6.5, 22, Math.PI, 'Lunar Plaza Viewing Bench', mats, interactables, 'lunar_bench_1');
    addArrivalPad(group, spacecraftPadPos, mats.cyanGlow, mats, walkTargets, interactables);
  }

  // ==================== 03. ALIEN PLANET ====================
  else if (def.id === 'alien_planet') {
    // Terraced purple-magenta alien valley terrain
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(58, 56, 1.4, 48), mats.alienSoil);
    ground.position.y = -0.7;
    ground.receiveShadow = true;
    group.add(ground);
    walkTargets.push(ground);

    // Shimmering Alien River winding through Alien Riverlands (z=4)
    const river = new THREE.Mesh(new THREE.BoxGeometry(88, 0.12, 6.5), mats.crystalLake);
    river.position.set(0, 0.02, 4);
    group.add(river);
    // Glowing alien bridge across the river
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.25, 10.5), mats.stationHull);
    bridge.position.set(0, 0.18, 4);
    group.add(bridge);
    walkTargets.push(bridge);

    // Alien Waterfall Cliffs (0, -26)
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 10), mats.alienRock);
    cliff.position.set(0, 9, -34);
    group.add(cliff);
    const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 16.5), mats.waterfallMat);
    waterfall.position.set(0, 8.4, -28.8);
    group.add(waterfall);

    // Magenta Forest & Bioluminescent Jungle Trees
    const treePositions: Array<[number, number, number, boolean]> = [
      [-28, 16, 6.5, true], [-35, 22, 5.2, true], [-22, 24, 5.8, true], [-34, 8, 6.0, true],
      [28, 16, 6.2, false], [35, 20, 5.4, false], [22, 22, 5.0, false], [36, 8, 6.4, false],
      [-16, -12, 5.5, true], [16, -14, 5.8, false],
    ];
    for (const [tx, tz, h, isPink] of treePositions) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.82, h, 8), mats.alienRock);
      trunk.position.set(tx, h * 0.5, tz);
      group.add(trunk);
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.8, 1),
        isPink ? mats.alienFoliagePink : mats.alienFoliageCyan
      );
      canopy.scale.set(1.25, 0.72, 1.25);
      canopy.position.set(tx, h + 0.8, tz);
      group.add(canopy);
      circleColliders.push({ x: tx, z: tz, radius: 1.2 });
    }

    // Floating Islands hovering in Floating Island Valley (-34, -12)
    for (const [fx, fy, fz, fr] of [
      [-38, 11, -14, 5.2],
      [-28, 15, -22, 4.2],
      [-44, 18, -6, 3.8],
    ]) {
      const isle = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(fr, fr * 1.4, 10), mats.alienRock);
      cone.rotation.x = Math.PI;
      cone.position.y = -fr * 0.7;
      isle.add(cone);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(fr * 0.95, fr, 0.6, 12), mats.alienFoliagePink);
      isle.add(top);
      isle.position.set(fx, fy, fz);
      group.add(isle);
      animRotators.push(isle);
    }

    // Alien Crystal Valley (32, -12)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cry = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.5 + (i % 3) * 2.2, 6), mats.crystalViolet);
      cry.position.set(32 + Math.cos(a) * 4.5, 3.5, -12 + Math.sin(a) * 4.5);
      group.add(cry);
    }

    // Exotic Creature Sanctuary gentle bioluminescent alien creatures (-22, -30)
    for (const [cx, cz] of [
      [-24, -28],
      [-19, -32],
    ]) {
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), mats.alienFoliageViolet);
      body.scale.set(0.85, 0.9, 1.45);
      body.position.set(cx, 2.2, cz);
      group.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.6, 8), mats.alienFoliagePink);
      neck.position.set(cx, 3.6, cz + 0.9);
      neck.rotation.x = 0.28;
      group.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mats.cyanGlow);
      head.position.set(cx, 4.9, cz + 1.35);
      group.add(head);
    }

    // Arrival Stone Archway at Alien Arrival Valley (0, 32)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.85, 10, 22, Math.PI), mats.alienRock);
    arch.position.set(0, 0, 27);
    group.add(arch);

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 32, sub.x, sub.z, 2.6, mats.alienRock, mats.magentaGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6, 28, Math.PI, 'Alien Valley Blossom Bench', mats, interactables, 'alien_bench_1');
    addArrivalPad(group, spacecraftPadPos, mats.magentaGlow, mats, walkTargets, interactables);
  }

  // ==================== 04. CRYSTAL PLANET ====================
  else if (def.id === 'crystal_planet') {
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(56, 54, 1.4, 48), mats.crystalGround);
    ground.position.y = -0.7;
    ground.receiveShadow = true;
    group.add(ground);
    walkTargets.push(ground);

    // Colossal Cathedral-Scale Electric-Blue & Violet Crystal Spires at Giant Crystal Valley (0, 0)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const rad = i < 4 ? 4.5 : 10 + (i % 5) * 6.5;
      const h = i < 4 ? 22 + i * 2.5 : 8 + (i % 4) * 4.5;
      const mat = i % 3 === 0 ? mats.crystalBlue : i % 3 === 1 ? mats.crystalViolet : mats.crystalClear;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4 + (i % 3) * 0.5, h, 6), mat);
      spire.position.set(Math.cos(a) * rad, h * 0.48, Math.sin(a) * rad - 4);
      spire.rotation.z = ((i % 5) - 2) * 0.1;
      group.add(spire);
      if (rad > 6) {
        circleColliders.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad - 4, radius: 1.8 });
      }
    }

    // Crystal Lake District (-16, 22)
    const lake = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.1, 28), mats.crystalLake);
    lake.position.set(-16, 0.04, 22);
    group.add(lake);

    // Orbital Ring Platform elevated perimeter halo
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(48, 1.6, 10, 56), mats.stationHull);
    orbRing.rotation.x = Math.PI / 2;
    orbRing.position.y = 0.2;
    group.add(orbRing);
    const orbGlow = new THREE.Mesh(new THREE.TorusGeometry(48, 0.24, 8, 56), mats.cyanGlow);
    orbGlow.rotation.x = Math.PI / 2;
    orbGlow.position.y = 1.05;
    group.add(orbGlow);

    // Crystal Research Centre glass pavilion (0, -26)
    const resDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.glassDome
    );
    resDome.position.set(0, 0.2, -26);
    group.add(resDome);

    // Crystal Cave Network luminous archway (24, -18)
    const caveArch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.9, 8, 16, Math.PI), mats.crystalBlue);
    caveArch.position.set(24, 0, -20);
    group.add(caveArch);

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 32, sub.x, sub.z, 2.8, mats.stationDarkMetal, mats.cyanGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 7, 29, Math.PI, 'Prismatic Crystal Bench', mats, interactables, 'cry_bench_1');
    addArrivalPad(group, spacecraftPadPos, mats.cyanGlow, mats, walkTargets, interactables);
  }

  // ==================== 05. COSMIC OBSERVATORY ====================
  else {
    // Floating rocky cosmic island
    const islandTop = new THREE.Mesh(new THREE.CylinderGeometry(52, 50, 1.4, 42), mats.observatoryStone);
    islandTop.position.y = -0.7;
    islandTop.receiveShadow = true;
    group.add(islandTop);
    walkTargets.push(islandTop);

    const underside = new THREE.Mesh(new THREE.ConeGeometry(50, 32, 24), mats.observatoryStone);
    underside.rotation.x = Math.PI;
    underside.position.y = -17;
    group.add(underside);

    // Giant Angled Parabolic Satellite Dish (18, 6)
    const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.4, 3.8, 16), mats.stationDarkMetal);
    dishBase.position.set(18, 1.9, 6);
    group.add(dishBase);
    const dishBowl = new THREE.Mesh(
      new THREE.SphereGeometry(11.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36),
      mats.observatorySilver
    );
    dishBowl.position.set(18, 11.2, 6);
    dishBowl.rotation.set(0.62, 0.35, -0.42);
    group.add(dishBowl);
    const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 7.5, 8), mats.goldGlow);
    dishFeed.position.set(20.5, 14.2, 8.0);
    dishFeed.rotation.set(0.62, 0.35, -0.42);
    group.add(dishFeed);
    circleColliders.push({ x: 18, z: 6, radius: 5.5 });

    // Twin Silver Telescope Domes (32, -14)
    for (const [dx, dz, r] of [
      [30, -14, 5.2],
      [38, -6, 4.2],
      [-26, 2, 4.8],
    ]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 3.6, 20), mats.stationHull);
      cyl.position.set(dx, 1.8, dz);
      group.add(cyl);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        mats.observatorySilver
      );
      dome.position.set(dx, 3.6, dz);
      group.add(dome);
      circleColliders.push({ x: dx, z: dz, radius: r * 0.95 });
    }

    // Palm Garden District (-4, -8) — Starlit Palm Trees
    for (const [px, pz] of [
      [-8, -6], [-2, -12], [4, -6], [-12, 6], [6, 16], [-10, 18],
    ]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.42, 6.2, 8), mats.palmTrunk);
      trunk.position.set(px, 3.1, pz);
      group.add(trunk);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 3.2), mats.palmFrond);
        frond.position.set(px + Math.sin(a) * 1.4, 6.1, pz + Math.cos(a) * 1.4);
        frond.rotation.set(0.32, a, 0);
        group.add(frond);
      }
      circleColliders.push({ x: px, z: pz, radius: 0.7 });
    }

    // Cosmic Waterfall Gardens cascading off the floating island edge (14, 26)
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 22), mats.waterfallMat);
    wf.position.set(14, -9.5, 49);
    group.add(wf);

    // Grand Universe Viewpoint Telescope (0, -38)
    interactables.push({
      id: 'obs_grand_telescope',
      label: 'Grand Universe Viewpoint Telescope',
      actionVerb: 'Look Through Telescope',
      kind: 'telescope',
      x: 0,
      y: 0,
      z: -38,
      radius: 4.0,
      vistaOrigin: new THREE.Vector3(0, 5.2, -44),
      vistaLookAt: new THREE.Vector3(-42, 46, -135),
    });

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 30, sub.x, sub.z, 2.8, mats.stationDarkMetal, mats.goldGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6, 26, Math.PI, 'Observatory Palm Bench', mats, interactables, 'obs_bench_1');
    addArrivalPad(group, spacecraftPadPos, mats.goldGlow, mats, walkTargets, interactables);
  }

  const expansion = buildGalaxyDestinationExpansion(def, mats, walkTargets, interactables, circleColliders);
  group.add(expansion.group);

  return {
    group,
    walkTargets,
    interactables,
    boxColliders,
    circleColliders,
    entrancePos,
    spacecraftPadPos,
    boundsRadius: expansion.boundsRadius,
    expansion,
    update(dt: number, elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      mats.waterfallMat.uniforms.uTime.value = elapsed;
      galaxyMesh.rotation.z += dt * 0.03;
      for (const r of animRotators) {
        r.rotation.y += dt * 0.22;
      }
    },
    dispose() {
      expansion.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
