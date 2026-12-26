import * as THREE from 'three';
import type { GalaxyMaterialSet } from './galaxyMaterials';
import type {
  GalaxyBoxCollider,
  GalaxyCircleCollider,
  GalaxyDestinationDef,
  GalaxyInteractable,
} from './galaxyTypes';
import { buildGalaxyDestinationExpansion } from './galaxyExpansion';
import {
  addCosmicBench,
  addDestinationSkyAndStars,
  addPathwayRibbon,
  addSubAreaBeacon,
  buildGalaxyWorldA,
  type BuiltDestinationWorld,
} from './galaxyWorldsA';

function addArrivalPadB(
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
 * Builds Destinations 06–10 as distinct, independent, richly detailed 3D worlds.
 */
export function buildGalaxyWorldB(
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
  const spacecraftPadPos = new THREE.Vector3(entranceSub.x - 8.5, 0.05, entranceSub.z + 5.0);

  // ==================== 06. NEBULA ZONE ====================
  if (def.id === 'nebula_zone') {
    // Swirling nebula vortex directly below the Grand Cosmic Viewing Ring
    const vortex = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), mats.nebulaVortexMat);
    vortex.rotation.x = -Math.PI / 2;
    vortex.position.y = -3.2;
    group.add(vortex);

    // Volumetric glowing pink & violet nebula cloud sprites surrounding the platforms
    const nebCols = [0xff5ad4, 0x9c48ff, 0x4ae4ff, 0xe842c8];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 46 + (i % 4) * 14;
      const sm = new THREE.SpriteMaterial({
        map: mats.nebulaCloudTex,
        color: nebCols[i % nebCols.length],
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      disposables.push(sm);
      const sp = new THREE.Sprite(sm);
      sp.position.set(Math.cos(a) * r, -4 + (i % 5) * 8, Math.sin(a) * r);
      sp.scale.set(42, 42, 1);
      group.add(sp);
    }

    // Gigantic Circular Grand Cosmic Viewing Ring (walkable deck + glowing magenta/cyan rails)
    const centralRingFloor = new THREE.Mesh(new THREE.RingGeometry(13, 24, 48), mats.stationDeck);
    centralRingFloor.rotation.x = -Math.PI / 2;
    centralRingFloor.position.y = 0.02;
    centralRingFloor.receiveShadow = true;
    group.add(centralRingFloor);
    walkTargets.push(centralRingFloor);

    // Walkable translucent center platform so players can walk straight across the ring too
    const centerGlass = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 13.2, 0.14, 36), mats.glassRailing);
    centerGlass.position.y = -0.02;
    group.add(centerGlass);
    walkTargets.push(centerGlass);

    for (const [r, mat] of [
      [24.0, mats.magentaGlow],
      [13.2, mats.cyanGlow],
    ] as Array<[number, THREE.Material]>) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 10, 56), mat);
      t.rotation.x = Math.PI / 2;
      t.position.y = 0.16;
      group.add(t);
    }

    // Connected Floating Cosmic Platforms for every outer sub-area
    for (const sub of def.subAreas) {
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 6.2, 0.9, 20), mats.stationDeck);
      plat.position.set(sub.x, -0.45, sub.z);
      plat.receiveShadow = true;
      group.add(plat);
      walkTargets.push(plat);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.14, 8, 28), mats.magentaGlow);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sub.x, 0.05, sub.z);
      group.add(rim);

      addPathwayRibbon(group, 0, 0, sub.x, sub.z, 3.4, mats.stationDarkMetal, mats.magentaGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    // Star Birth Observatory Dome (36, -12)
    const sbDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.glassDome
    );
    sbDome.position.set(36, 0.1, -12);
    group.add(sbDome);

    // Deep Cosmic Viewpoint vista
    interactables.push({
      id: 'neb_deep_vista',
      label: 'Deep Cosmic Viewpoint',
      actionVerb: 'Behold the Nebula',
      kind: 'telescope',
      x: 22,
      y: 0,
      z: -36,
      radius: 4.0,
      vistaOrigin: new THREE.Vector3(22, 5.5, -40),
      vistaLookAt: new THREE.Vector3(-18, 22, -120),
    });

    addCosmicBench(group, 6, 32, Math.PI, 'Nebula Ring Viewing Bench', mats, interactables, 'neb_bench_1');
    addArrivalPadB(group, spacecraftPadPos, mats.magentaGlow, mats, walkTargets, interactables);
  }

  // ==================== 07. SPACE RESEARCH CENTRE ====================
  else if (def.id === 'space_research_centre') {
    // Floating scientific campus island
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(52, 50, 1.4, 48), mats.researchWhite);
    deck.position.y = -0.7;
    deck.receiveShadow = true;
    group.add(deck);
    walkTargets.push(deck);

    const rockUnder = new THREE.Mesh(new THREE.ConeGeometry(50, 30, 22), mats.observatoryStone);
    rockUnder.rotation.x = Math.PI;
    rockUnder.position.y = -16.5;
    group.add(rockUnder);

    // Iconic Central Research Ring (0, 0) — vertical glowing white-and-cyan scientific ring portal
    const ringArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.65, 12, 40), mats.researchWhite);
    ringArch.position.set(0, 7.2, 0);
    group.add(ringArch);
    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.22, 10, 40), mats.cyanGlow);
    ringGlow.position.set(0, 7.2, 0);
    group.add(ringGlow);
    animRotators.push(ringGlow);

    // Glass Observatory Dome Complex (-24, -20)
    for (const [dx, dz, r] of [
      [-24, -20, 6.2],
      [-32, -14, 4.2],
    ]) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        mats.glassDome
      );
      dome.position.set(dx, 0.2, dz);
      group.add(dome);
      circleColliders.push({ x: dx, z: dz, radius: r * 0.85 });
    }

    // Scientific Tower District (24, -20) — Twin White Laboratory Spires
    for (const [tx, tz, h] of [
      [22, -20, 20],
      [29, -16, 15],
      [26, -26, 13],
    ]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, h, 12), mats.researchWhite);
      tw.position.set(tx, h * 0.5, tz);
      group.add(tw);
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 2.32, 0.6, 12), mats.cyanGlow);
      rib.position.set(tx, h * 0.72, tz);
      group.add(rib);
      circleColliders.push({ x: tx, z: tz, radius: 2.3 });
    }

    // Waterfall Garden District (-18, 26)
    const gardenLawn = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.14, 24), mats.researchGrass);
    gardenLawn.position.set(-18, 0.04, 24);
    group.add(gardenLawn);
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 22), mats.waterfallMat);
    wf.position.set(-18, -9.5, 49);
    group.add(wf);

    // Research Arrival Plaza Gateway Arch (0, 34)
    const arrArch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.55, 10, 28, Math.PI), mats.researchWhite);
    arrArch.position.set(0, 0, 29);
    group.add(arrArch);

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 0, sub.x, sub.z, 3.0, mats.stationDarkMetal, mats.cyanGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6.5, 30, Math.PI, 'Research Campus Plaza Bench', mats, interactables, 'src_bench_1');
    addArrivalPadB(group, spacecraftPadPos, mats.cyanGlow, mats, walkTargets, interactables);
  }

  // ==================== 08. ASTEROID STATION ====================
  else if (def.id === 'asteroid_station') {
    // Craggy Asteroid Surface
    const rockSurface = new THREE.Mesh(new THREE.CylinderGeometry(54, 52, 1.8, 36), mats.asteroidRock);
    rockSurface.position.y = -0.9;
    rockSurface.receiveShadow = true;
    group.add(rockSurface);
    walkTargets.push(rockSurface);

    // Perimeter jagged asteroid rock spires
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 48 + (i % 3) * 4;
      const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5 + (i % 4) * 1.8, 0), mats.asteroidRock);
      crag.position.set(Math.cos(a) * r, 2.2 + (i % 3) * 1.6, Math.sin(a) * r);
      group.add(crag);
    }

    // Central Mining Operations Gantry Crane (0, 4)
    const craneTower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 18, 2.2), mats.machineryYellow);
    craneTower.position.set(0, 9, 0);
    group.add(craneTower);
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 1.6), mats.machineryYellow);
    craneBoom.position.set(6, 17.2, 0);
    group.add(craneBoom);
    const craneLamp = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 1.8), mats.amberGlow);
    craneLamp.position.set(6, 16.3, 0);
    group.add(craneLamp);
    circleColliders.push({ x: 0, z: 0, radius: 2.2 });

    // Underground Mining Tunnel Portal (-26, -12)
    const tunnelFrame = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.95, 8, 18, Math.PI), mats.industrialSteel);
    tunnelFrame.position.set(-28, 0, -14);
    tunnelFrame.rotation.y = 0.5;
    group.add(tunnelFrame);
    const tunnelInner = new THREE.Mesh(new THREE.CircleGeometry(3.8, 16, 0, Math.PI), mats.amberGlow);
    tunnelInner.position.set(-28, 0.1, -14.2);
    tunnelInner.rotation.y = 0.5;
    group.add(tunnelInner);

    // Mineral Processing Plant Refinery Silos (24, 18)
    for (const [sx, sz, h] of [
      [22, 18, 11],
      [28, 16, 14],
      [25, 23, 9],
    ]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, h, 14), mats.industrialSteel);
      silo.position.set(sx, h * 0.5, sz);
      group.add(silo);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.22, 0.55, 14), mats.amberGlow);
      band.position.set(sx, h * 0.78, sz);
      group.add(band);
      circleColliders.push({ x: sx, z: sz, radius: 2.5 });
    }

    // Heavy Machinery Yard Excavators (-28, 16)
    for (const [mx, mz] of [
      [-28, 16],
      [-34, 20],
    ]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.0, 4.4), mats.machineryYellow);
      body.position.set(mx, 1.3, mz);
      group.add(body);
      circleColliders.push({ x: mx, z: mz, radius: 2.4 });
    }

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 34, sub.x, sub.z, 3.0, mats.industrialSteel, mats.amberGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6, 30, Math.PI, 'Mining Dock Rest Bench', mats, interactables, 'ast_bench_1');
    addArrivalPadB(group, spacecraftPadPos, mats.amberGlow, mats, walkTargets, interactables);
  }

  // ==================== 09. INTERPLANETARY DOCK ====================
  else if (def.id === 'interplanetary_dock') {
    // Gigantic Multi-Runway Spaceport Deck
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(108, 1.4, 102), mats.stationDeck);
    mainDeck.position.y = -0.7;
    mainDeck.receiveShadow = true;
    group.add(mainDeck);
    walkTargets.push(mainDeck);

    // Twin Illuminated Spacecraft Runways (East & West flanks)
    for (const rx of [-32, 32]) {
      const rw = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 92), mats.runwayAsphalt);
      rw.position.set(rx, 0.05, 0);
      rw.receiveShadow = true;
      group.add(rw);
      walkTargets.push(rw);
      for (let z = -40; z <= 40; z += 10) {
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 1.8), mats.cyanGlow);
        beacon.position.set(rx - 6.6, 0.18, z);
        group.add(beacon);
        const beaconR = beacon.clone();
        beaconR.position.x = rx + 6.6;
        group.add(beaconR);
      }
    }

    // Grand Spaceport Entrance Arch (0, 34)
    const gate = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.65, 10, 26, Math.PI), mats.stationHull);
    gate.position.set(0, 0, 30);
    group.add(gate);

    // Spaceport Control Tower Complex (0, -18)
    const towerStem = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 22, 12), mats.stationHull);
    towerStem.position.set(0, 11, -18);
    group.add(towerStem);
    const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.6, 3.2, 16), mats.glassDome);
    towerCab.position.set(0, 22.8, -18);
    group.add(towerCab);
    const towerBeacon = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.2, 8, 32), mats.cyanGlow);
    towerBeacon.rotation.x = Math.PI / 2;
    towerBeacon.position.set(0, 24.4, -18);
    group.add(towerBeacon);
    circleColliders.push({ x: 0, z: -18, radius: 3.6 });

    // Heavy Spacecraft Hangar Vault (-30, -20)
    const hangar = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 16, 18, 1, true, 0, Math.PI),
      mats.stationDarkMetal
    );
    hangar.rotation.z = Math.PI / 2;
    hangar.rotation.y = Math.PI / 2;
    hangar.position.set(-30, 0.2, -20);
    group.add(hangar);

    // Berthed Starliner Cruiser at Grand Docking Bay District (-30, 6)
    const cruiser = new THREE.Mesh(new THREE.ConeGeometry(2.4, 14, 10), mats.stationHull);
    cruiser.rotation.x = Math.PI / 2;
    cruiser.position.set(-32, 2.4, 6);
    group.add(cruiser);
    circleColliders.push({ x: -32, z: 6, radius: 4.5 });

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 12, sub.x, sub.z, 3.2, mats.stationDarkMetal, mats.cyanGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 6.5, 28, Math.PI, 'Spaceport Concourse Bench', mats, interactables, 'dock_bench_1');
    addArrivalPadB(group, spacecraftPadPos, mats.cyanGlow, mats, walkTargets, interactables);
  }

  // ==================== 10. GALACTIC VIEWPOINT ====================
  else {
    // Colossal Spiral Galaxy filling the northern horizon right in front of the platform!
    galaxyMesh.position.set(0, 32, -108);
    galaxyMesh.scale.set(1.85, 1.85, 1);
    galaxyMesh.rotation.set(0.18, 0, 0.08);

    // Enormous Circular Glass & Gold Observation Platform
    const mainDisc = new THREE.Mesh(new THREE.CylinderGeometry(48, 46, 1.2, 56), mats.stationDeck);
    mainDisc.position.y = -0.6;
    mainDisc.receiveShadow = true;
    group.add(mainDisc);
    walkTargets.push(mainDisc);

    // Concentric Gold & Cyan Observation Rings
    for (const [r, mat] of [
      [47.8, mats.stationGoldTrim],
      [32.0, mats.cyanGlow],
      [14.0, mats.stationGoldTrim],
    ] as Array<[number, THREE.Material]>) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.26, 10, 64), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      group.add(ring);
    }

    // Panoramic Outer Glass Balustrade
    const glassWall = new THREE.Mesh(
      new THREE.CylinderGeometry(47.5, 47.5, 1.3, 56, 1, true),
      mats.glassRailing
    );
    glassWall.position.y = 0.65;
    group.add(glassWall);

    // Central Blue Core Plaza Radiant Spire (0, 0)
    const coreBase = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.4, 1.2, 28), mats.stationDarkMetal);
    coreBase.position.y = 0.6;
    group.add(coreBase);
    const coreCrystal = new THREE.Mesh(new THREE.ConeGeometry(1.9, 18.5, 8), mats.cyanGlow);
    coreCrystal.position.y = 10.5;
    group.add(coreCrystal);
    const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 10, 36), mats.stationGoldTrim);
    coreHalo.position.y = 9.5;
    group.add(coreHalo);
    animRotators.push(coreHalo);
    circleColliders.push({ x: 0, z: 0, radius: 5.5 });

    // Ultimate Galactic Panorama Vista (0, -40)
    interactables.push({
      id: 'gv_ultimate_panorama',
      label: 'Ultimate Galactic Panorama',
      actionVerb: 'Behold Spiral Galaxy',
      kind: 'telescope',
      x: 0,
      y: 0,
      z: -40,
      radius: 4.5,
      vistaOrigin: new THREE.Vector3(0, 4.8, -45),
      vistaLookAt: new THREE.Vector3(0, 30, -108),
    });

    for (const sub of def.subAreas) {
      addPathwayRibbon(group, 0, 0, sub.x, sub.z, 3.2, mats.stationDarkMetal, mats.goldGlow, walkTargets);
      addSubAreaBeacon(group, sub.x, sub.z, def.accentColor, sub.name, sub.description, mats, interactables, sub.id);
    }

    addCosmicBench(group, 7, 30, Math.PI, 'Galactic Panorama Bench', mats, interactables, 'gv_bench_1');
    addArrivalPadB(group, spacecraftPadPos, mats.goldGlow, mats, walkTargets, interactables);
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
      mats.nebulaVortexMat.uniforms.uTime.value = elapsed;
      galaxyMesh.rotation.z += dt * 0.032;
      for (const r of animRotators) {
        r.rotation.y += dt * 0.35;
      }
    },
    dispose() {
      expansion.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildGalaxyDestinationWorld(
  def: GalaxyDestinationDef,
  mats: GalaxyMaterialSet
): BuiltDestinationWorld {
  if (def.index <= 5) {
    return buildGalaxyWorldA(def, mats);
  }
  return buildGalaxyWorldB(def, mats);
}
