import * as THREE from 'three';
import { OpenWorldRegionStreamer } from '../worldStreaming';
import type { GalaxyMaterialSet } from './galaxyMaterials';
import type {
  GalaxyCircleCollider,
  GalaxyDestinationDef,
  GalaxyDestinationId,
  GalaxyInteractable,
} from './galaxyTypes';

export interface GalaxyPlanetPhysics {
  /** Gravity multiplier relative to Earth 1.0g (e.g. 0.32 on Lunar Base, 0.25 on Asteroid Station) */
  gravityScale: number;
  /** Upward jump impulse in m/s */
  jumpSpeed: number;
  /** Surface traction / walk speed multiplier */
  walkSpeedScale: number;
  /** Friendly HUD label describing the planet's gravity feel */
  gravityLabel: string;
}

export const GALAXY_PLANET_PHYSICS: Record<GalaxyDestinationId, GalaxyPlanetPhysics> = {
  central_space_station: { gravityScale: 1.0, jumpSpeed: 7.2, walkSpeedScale: 1.0, gravityLabel: '1.00g · Artificial' },
  lunar_base: { gravityScale: 0.32, jumpSpeed: 6.8, walkSpeedScale: 1.12, gravityLabel: '0.32g · Low Lunar' },
  alien_planet: { gravityScale: 0.85, jumpSpeed: 7.6, walkSpeedScale: 1.04, gravityLabel: '0.85g · Lush Bio' },
  crystal_planet: { gravityScale: 0.92, jumpSpeed: 7.4, walkSpeedScale: 1.02, gravityLabel: '0.92g · Resonant' },
  cosmic_observatory: { gravityScale: 0.78, jumpSpeed: 7.5, walkSpeedScale: 1.05, gravityLabel: '0.78g · Sky Isle' },
  nebula_zone: { gravityScale: 0.45, jumpSpeed: 7.0, walkSpeedScale: 1.10, gravityLabel: '0.45g · Buoyant' },
  space_research_centre: { gravityScale: 0.95, jumpSpeed: 7.2, walkSpeedScale: 1.02, gravityLabel: '0.95g · Stabilised' },
  asteroid_station: { gravityScale: 0.25, jumpSpeed: 6.4, walkSpeedScale: 1.15, gravityLabel: '0.25g · Micro-G' },
  interplanetary_dock: { gravityScale: 1.0, jumpSpeed: 7.2, walkSpeedScale: 1.0, gravityLabel: '1.00g · Deck Mag' },
  galactic_viewpoint: { gravityScale: 0.65, jumpSpeed: 7.3, walkSpeedScale: 1.06, gravityLabel: '0.65g · Horizon' },
};

export interface GalaxyCollectibleItem {
  id: string;
  label: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface GalaxyExpansionHandle {
  group: THREE.Group;
  boundsRadius: number;
  streamer: OpenWorldRegionStreamer;
  collectibles: GalaxyCollectibleItem[];
  update(playerX: number, playerZ: number, dt: number, elapsed: number): string | null;
  collectById(id: string): boolean;
  getCollectedCount(): { collected: number; total: number };
  dispose(): void;
}

interface OutpostSpec {
  id: string;
  name: string;
  role: string;
  angle: number;
  radius: number;
  npcName: string;
  npcTitle: string;
  npcLine: string;
  activityTitle: string;
  activityDesc: string;
}

function getOutpostsForDestination(def: GalaxyDestinationDef): OutpostSpec[] {
  const id = def.id;
  if (id === 'lunar_base') {
    return [
      { id: 'lunar_n', name: 'Mare Tranquillitatis Rover Track', role: 'rover_circuit', angle: -Math.PI * 0.5, radius: 138, npcName: 'Dr. Aarav Menon', npcTitle: 'Lunar Exo-Geologist', npcLine: 'Our six-wheeled Space Rovers map regolith craters 150 metres out from the central spire. Try a low-gravity leap along the ridge!', activityTitle: 'Lunar Regolith Survey', activityDesc: 'Drive the Space Rover along the outer crater highway and scan luminescent helium-3 sample beacons.' },
      { id: 'lunar_e', name: 'Helios Deep Solar Array', role: 'solar_outpost', angle: 0, radius: 132, npcName: 'Commander Lyra', npcTitle: 'Solar Grid Engineer', npcLine: 'These outer photovoltaic wings power all pressurised domes. Hover vehicles glide effortlessly across the flats.', activityTitle: 'Solar Relay Calibration', activityDesc: 'Inspect the outer collector mirrors and verify maximum starlight energy transfer.' },
      { id: 'lunar_s', name: 'South Orbital Shuttle Apron', role: 'landing_pad', angle: Math.PI * 0.5, radius: 130, npcName: 'Flight Officer Kael', npcTitle: 'Shuttle Traffic Control', npcLine: 'Flying Space Taxis and Interplanetary Shuttles dock right here. All five Galaxy landing corridors are clear!', activityTitle: 'Orbital Launch Clearance', activityDesc: 'Board any spacecraft from your Personal Vehicle Manager and cruise above the lunar craters.' },
      { id: 'lunar_w', name: 'Lava Tube Research Cavern', role: 'research_dome', angle: Math.PI, radius: 136, npcName: 'Dr. Mira Solis', npcTitle: 'Sub-Surface Biologist', npcLine: 'Beneath this outer crater lies a kilometres-long lava tube shelter protected from cosmic radiation.', activityTitle: 'Low-G Beacon Hop', activityDesc: 'Use Spacebar in 0.32g lunar gravity to bound across the outer crater observation platforms.' },
    ];
  }
  if (id === 'alien_planet') {
    return [
      { id: 'alien_n', name: 'Bioluminescent Canopy Frontier', role: 'alien_grove', angle: -Math.PI * 0.5, radius: 142, npcName: 'Sylva-9', npcTitle: 'Sylvan Biosphere Guide', npcLine: 'Welcome, Sishna! Beyond the waterfall cliffs grow giant luminescent canopy trees that hum when travellers pass.', activityTitle: 'Alien Flora Catalog', activityDesc: 'Scan the glowing magenta and cyan blossoms along the outer jungle loop.' },
      { id: 'alien_e', name: 'Floating Spire Sanctuary', role: 'floating_outpost', angle: 0, radius: 138, npcName: 'Zephira', npcTitle: 'Sky-Islet Keeper', npcLine: 'Our Alien Hover Vehicles skim smoothly over the mossy canyon paths without disturbing the wildlife.', activityTitle: 'Hover Valley Run', activityDesc: 'Summon the Alien Hover Vehicle and weave beneath the floating mineral islands.' },
      { id: 'alien_s', name: 'Emerald River Landing Meadow', role: 'landing_pad', angle: Math.PI * 0.5, radius: 130, npcName: 'Explorer Orin', npcTitle: 'Xenobiology Scout', npcLine: 'Gentle bioluminescent striders gather near the outer riverbanks at dusk. Take your time exploring!', activityTitle: 'Alien Wildlife Observation', activityDesc: 'Observe the luminous grazing striders and floating spore-jellies across the outer meadow.' },
      { id: 'alien_w', name: 'Amethyst Grotto Outpost', role: 'research_dome', angle: Math.PI, radius: 140, npcName: 'Dr. Tara Vex', npcTitle: 'Exobotany Lead', npcLine: 'We study how the alien river minerals feed the glowing pink forests across this valley.', activityTitle: 'Xenobotany Field Scan', activityDesc: 'Collect glowing spore cores along the western canyon road to advance research.' },
    ];
  }
  if (id === 'crystal_planet') {
    return [
      { id: 'crys_n', name: 'Sapphire Cathedral Ridge', role: 'crystal_spire', angle: -Math.PI * 0.5, radius: 144, npcName: 'Crystalis', npcTitle: 'Prism Archivist', npcLine: 'Every giant crystal spire resonates with a musical chord when starlight strikes its facets.', activityTitle: 'Crystal Resonance Scan', activityDesc: 'Collect resonant prism shards along the outer reflective crystal highway.' },
      { id: 'crys_e', name: 'Amethyst Cavern Observatory', role: 'research_dome', angle: 0, radius: 136, npcName: 'Dr. Nova Lin', npcTitle: 'Photonic Physicist', npcLine: 'The eastern crystal plains are wide enough for high-speed Space Rover and Alien Hover runs.', activityTitle: 'Photonic Field Test', activityDesc: 'Test high-speed traversal across the outer crystal ring road.' },
      { id: 'crys_s', name: 'Prismatic Shuttle Pad', role: 'landing_pad', angle: Math.PI * 0.5, radius: 130, npcName: 'Pilot Riven', npcTitle: 'Crystal Sector Pilot', npcLine: 'Approach vectors are illuminated by sapphire prism pylons visible from orbit.', activityTitle: 'Orbital Approach Check', activityDesc: 'Launch a personal spacecraft or flying taxi from the southern crystal apron.' },
      { id: 'crys_w', name: 'Mirror Lagoon Promenade', role: 'crystal_spire', angle: Math.PI, radius: 138, npcName: 'Kora-7', npcTitle: 'Mineral Cartographer', npcLine: 'The western crystalline basins reflect the entire spiral galaxy overhead.', activityTitle: 'Crystal Cartography', activityDesc: 'Map the four outer crystal beacons around the Mirror Lagoon.' },
    ];
  }
  if (id === 'asteroid_station') {
    return [
      { id: 'ast_n', name: 'Deep Core Excavation Ridge', role: 'mining_outpost', angle: -Math.PI * 0.5, radius: 138, npcName: 'Chief Foreman Bram', npcTitle: 'Asteroid Mining Lead', npcLine: 'Watch your step in 0.25g micro-gravity! A single jump can carry you over the haulage trenches.', activityTitle: 'Micro-G Jump Challenge', activityDesc: 'Use Spacebar to bound cleanly between the amber-lit outer mining platforms.' },
      { id: 'ast_e', name: 'Amber Plasma Refinery', role: 'solar_outpost', angle: 0, radius: 134, npcName: 'Engineer Soren', npcTitle: 'Ore Smelting Specialist', npcLine: 'The outer haul road loops all the way around the asteroid rim — built for Space Rovers and heavy haulers.', activityTitle: 'Ore Route Inspection', activityDesc: 'Drive the Space Rover around the perimeter industrial ring.' },
      { id: 'ast_s', name: 'Freight Shuttle Pad Delta', role: 'landing_pad', angle: Math.PI * 0.5, radius: 128, npcName: 'Dispatcher Rhea', npcTitle: 'Cargo Flight Control', npcLine: 'Heavy Exploration Craft and Interplanetary Shuttles dock along our southern steel apron.', activityTitle: 'Freight Dispatch Log', activityDesc: 'Check outgoing ore shipments and launch into deep space.' },
      { id: 'ast_w', name: 'Meteorite Assay Outpost', role: 'research_dome', angle: Math.PI, radius: 136, npcName: 'Dr. Halcyon', npcTitle: 'Astro-Mineralogist', npcLine: 'Rare glowing cosmic cores are embedded in the outer crags. Bring any you discover back to the lab!', activityTitle: 'Meteorite Core Harvest', activityDesc: 'Gather glowing rare-earth cores along the western asteroid crags.' },
    ];
  }
  // Default rich outposts for Space Station, Cosmic Observatory, Nebula Zone, Space Research Centre, Interplanetary Dock, Galactic Viewpoint
  return [
    { id: `${id}_n`, name: `${def.name} North Frontier Deck`, role: 'research_dome', angle: -Math.PI * 0.5, radius: 138, npcName: 'Commander Selene', npcTitle: 'Sector Navigator', npcLine: `Welcome to the expanded outer frontier of ${def.name}! Follow the illuminated orbital ring road to visit all four outer stations.`, activityTitle: 'Outer Frontier Survey', activityDesc: `Explore the expanded perimeter ring of ${def.name} and collect cosmic data cores.` },
    { id: `${id}_e`, name: `${def.name} East Hoverway Plaza`, role: 'solar_outpost', angle: 0, radius: 134, npcName: 'Captain Orion', npcTitle: 'Fleet Specialist', npcLine: 'This entire outer boulevard is calibrated for Space Rovers, Alien Hover Vehicles, and low-altitude spacecraft cruises.', activityTitle: 'Hover Corridor Run', activityDesc: 'Test your Personal Vehicle Manager crafts along the wide illuminated ring road.' },
    { id: `${id}_s`, name: `${def.name} South Shuttle Port`, role: 'landing_pad', angle: Math.PI * 0.5, radius: 128, npcName: 'Navigator Vesper', npcTitle: 'Spaceport Controller', npcLine: 'All interplanetary flight corridors and Flying Space Taxi pads are green across Galaxy Zone!', activityTitle: 'Flight Corridor Telemetry', activityDesc: 'Board a Flying Space Taxi, Shuttle, or Exploration Craft from the southern pad.' },
    { id: `${id}_w`, name: `${def.name} West Starlight Outpost`, role: 'crystal_spire', angle: Math.PI, radius: 136, npcName: 'Dr. Elara Vance', npcTitle: 'Astrophysics Lead', npcLine: 'From this outer deck you can observe distant nebulae and track friendly alien life drifting through the sector.', activityTitle: 'Deep-Space Signal Scan', activityDesc: 'Inspect the outer relay dishes and gather glowing starlight data cores.' },
  ];
}

function buildAlienNpcMesh(
  accentHex: number,
  variant: number,
  mats: GalaxyMaterialSet
): THREE.Group {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({
    color: variant % 2 === 0 ? 0x263858 : 0x3b2458,
    roughness: 0.45,
    metalness: 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });

  // Boots & legs
  for (const sx of [-0.16, 0.16]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.78, 8), suitMat);
    leg.position.set(sx, 0.39, 0);
    g.add(leg);
  }
  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.72, 10), suitMat);
  torso.position.y = 1.12;
  g.add(torso);
  // Glowing chest emblem
  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
  badge.position.set(0, 1.2, 0.24);
  g.add(badge);
  // Arms
  for (const sx of [-0.34, 0.34]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 8), suitMat);
    arm.position.set(sx, 1.12, 0);
    arm.rotation.z = sx < 0 ? 0.16 : -0.16;
    g.add(arm);
  }
  // Distinct alien / astronaut head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    variant % 3 === 0 ? mats.glassDome : glowMat
  );
  head.position.y = 1.72;
  g.add(head);

  // Subtle holographic halo / antennae
  if (variant % 2 === 1) {
    for (const sx of [-0.11, 0.11]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.26, 6), glowMat);
      ant.position.set(sx, 2.02, 0);
      ant.rotation.z = sx < 0 ? 0.22 : -0.22;
      g.add(ant);
    }
  } else {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 16), glowMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.50;
    g.add(collar);
  }

  return g;
}

function buildAlienWildlifeMesh(
  destId: GalaxyDestinationId,
  accentHex: number,
  mats: GalaxyMaterialSet
): THREE.Group {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  if (destId === 'alien_planet' || destId === 'nebula_zone' || destId === 'galactic_viewpoint') {
    // Floating luminous Sky-Manta / Nebula Jelly
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mats.alienFoliageCyan
    );
    bell.scale.set(1.2, 0.72, 1.2);
    g.add(bell);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
    core.position.y = -0.15;
    g.add(core);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.5, 6), glowMat);
      tail.rotation.x = Math.PI;
      tail.position.set(Math.cos(a) * 0.55, -0.85, Math.sin(a) * 0.55);
      g.add(tail);
    }
  } else if (destId === 'crystal_planet') {
    // Floating Crystal Prism-Sprite
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mats.crystalBlue);
    g.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.07, 6, 20), glowMat);
    ring.rotation.x = Math.PI * 0.35;
    g.add(ring);
  } else {
    // Autonomous Orbital / Planetary Survey Drone
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), mats.stationHull);
    hull.scale.set(1.25, 0.65, 1.25);
    g.add(hull);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 6, 20), glowMat);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), glowMat);
    eye.position.set(0, 0, 0.78);
    g.add(eye);
  }

  return g;
}

/**
 * Expands any of the 10 Galaxy Zone destinations into a massive ~520m diameter
 * multi-region planetary frontier with streamed outer outposts, Rover/Hover
 * perimeter highways, Shuttle/Taxi landing pads, alien NPCs, alien wildlife,
 * and interactive collectible data cores.
 */
export function buildGalaxyDestinationExpansion(
  def: GalaxyDestinationDef,
  mats: GalaxyMaterialSet,
  walkTargets: THREE.Object3D[],
  interactables: GalaxyInteractable[],
  circleColliders: GalaxyCircleCollider[]
): GalaxyExpansionHandle {
  const group = new THREE.Group();
  group.name = `GalaxyExpansion_${def.id}`;
  const streamer = new OpenWorldRegionStreamer();
  const collectibles: GalaxyCollectibleItem[] = [];
  const wildlifeRigs: Array<{ mesh: THREE.Group; baseAngle: number; orbitR: number; baseY: number; speed: number }> = [];
  const npcRigs: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const disposables: Array<{ dispose(): void }> = [];

  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    emissive: def.accentColor,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  disposables.push(accentGlowMat);

  // Pick planet-appropriate outer terrain material
  const outerGroundMat =
    def.id === 'lunar_base'
      ? mats.lunarRegolith
      : def.id === 'alien_planet'
        ? mats.alienSoil
        : def.id === 'crystal_planet'
          ? mats.crystalGround
          : def.id === 'asteroid_station'
            ? mats.asteroidRock
            : def.id === 'cosmic_observatory'
              ? mats.observatoryStone
              : def.id === 'space_research_centre'
                ? mats.researchWhite
                : mats.stationDeck;

  // 1. Expanded Outer Planetary Terrain Ring (r = 50m -> 265m) so rovers, hover vehicles & spacecraft have huge space
  const outerRingGeo = new THREE.RingGeometry(48, 265, 64, 3);
  outerRingGeo.rotateX(-Math.PI / 2);
  disposables.push(outerRingGeo);
  const outerGround = new THREE.Mesh(outerRingGeo, outerGroundMat);
  outerGround.position.y = -0.06;
  outerGround.receiveShadow = true;
  group.add(outerGround);
  walkTargets.push(outerGround);

  // 2. Wide Illuminated Outer Planetary Highway / Rover & Hover Ring (r = 128m..140m)
  const highwayGeo = new THREE.RingGeometry(126, 140, 72);
  highwayGeo.rotateX(-Math.PI / 2);
  disposables.push(highwayGeo);
  const highway = new THREE.Mesh(highwayGeo, mats.runwayAsphalt);
  highway.position.y = 0.02;
  highway.receiveShadow = true;
  group.add(highway);
  walkTargets.push(highway);

  for (const r of [126.2, 139.8, 258.0]) {
    const railGeo = new THREE.TorusGeometry(r, r > 200 ? 0.55 : 0.22, 8, 96);
    disposables.push(railGeo);
    const rail = new THREE.Mesh(railGeo, r > 200 ? mats.stationGoldTrim : accentGlowMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.14;
    group.add(rail);
  }

  // 4 Wide Radial Spokes connecting Inner Hub (r=44m) to Outer Highway (r=136m)
  const spokeAngles = [-Math.PI * 0.5, 0, Math.PI * 0.5, Math.PI];
  for (const ang of spokeAngles) {
    const len = 94;
    const midR = 44 + len * 0.5;
    const roadGeo = new THREE.BoxGeometry(8.5, 0.16, len);
    disposables.push(roadGeo);
    const road = new THREE.Mesh(roadGeo, mats.stationDarkMetal);
    road.position.set(Math.cos(ang) * midR, 0.01, Math.sin(ang) * midR);
    road.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang));
    road.receiveShadow = true;
    group.add(road);
    walkTargets.push(road);

    for (const side of [-1, 1]) {
      const stripGeo = new THREE.BoxGeometry(0.22, 0.1, len);
      disposables.push(stripGeo);
      const strip = new THREE.Mesh(stripGeo, accentGlowMat);
      const nx = -Math.sin(ang) * 4.15 * side;
      const nz = Math.cos(ang) * 4.15 * side;
      strip.position.set(Math.cos(ang) * midR + nx, 0.11, Math.sin(ang) * midR + nz);
      strip.rotation.y = road.rotation.y;
      group.add(strip);
    }
  }

  // 3. Elevated Hover Vehicle & Spacecraft Aerial Gate Rings along the outer highway
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const gx = Math.cos(a) * 133;
    const gz = Math.sin(a) * 133;
    const gateGeo = new THREE.TorusGeometry(6.8, 0.28, 8, 28, Math.PI);
    disposables.push(gateGeo);
    const gate = new THREE.Mesh(gateGeo, accentGlowMat);
    gate.position.set(gx, 0.1, gz);
    gate.rotation.y = -a;
    group.add(gate);
  }

  // 4. Four Streamed Outer Frontier Outposts (North, East, South, West)
  const outposts = getOutpostsForDestination(def);
  outposts.forEach((op, idx) => {
    const ox = Math.cos(op.angle) * op.radius;
    const oz = Math.sin(op.angle) * op.radius;
    const regionGroup = new THREE.Group();
    regionGroup.name = `Outpost_${op.id}`;
    group.add(regionGroup);

    const detailGroup = new THREE.Group();
    regionGroup.add(detailGroup);

    // Plaza platform
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 0.45, 28), mats.stationDeck);
    pad.position.set(ox, 0.06, oz);
    pad.receiveShadow = true;
    regionGroup.add(pad);
    walkTargets.push(pad);

    const padRim = new THREE.Mesh(new THREE.TorusGeometry(15.8, 0.22, 8, 36), accentGlowMat);
    padRim.rotation.x = Math.PI / 2;
    padRim.position.set(ox, 0.30, oz);
    regionGroup.add(padRim);

    // Distinct landmark structure per outpost role
    if (op.role === 'landing_pad') {
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.2, 24), mats.runwayAsphalt);
      apron.position.set(ox, 0.32, oz);
      regionGroup.add(apron);
      const beaconTower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 14, 10), mats.stationHull);
      beaconTower.position.set(ox + 12, 7.0, oz - 6);
      regionGroup.add(beaconTower);
      const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), accentGlowMat);
      beaconOrb.position.set(ox + 12, 14.8, oz - 6);
      regionGroup.add(beaconOrb);
      circleColliders.push({ x: ox + 12, z: oz - 6, radius: 1.8 });
    } else if (op.role === 'research_dome') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(8.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        mats.glassDome
      );
      dome.position.set(ox - 5, 0.3, oz - 4);
      regionGroup.add(dome);
      const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 6.2, 10), accentGlowMat);
      innerCore.position.set(ox - 5, 3.3, oz - 4);
      detailGroup.add(innerCore);
      circleColliders.push({ x: ox - 5, z: oz - 4, radius: 7.4 });
    } else if (op.role === 'crystal_spire' || op.role === 'alien_grove') {
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2;
        const h = 8 + (k % 3) * 4.5;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.3, h, 6),
          op.role === 'crystal_spire' ? mats.crystalBlue : mats.alienFoliagePink
        );
        spire.position.set(ox + Math.cos(ka) * 11, h * 0.48, oz + Math.sin(ka) * 11);
        regionGroup.add(spire);
        circleColliders.push({ x: ox + Math.cos(ka) * 11, z: oz + Math.sin(ka) * 11, radius: 1.6 });
      }
    } else {
      // Industrial / Solar / Rover outpost tower + solar array
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.5, 16, 12), mats.stationHull);
      tower.position.set(ox + 8, 8.0, oz - 6);
      regionGroup.add(tower);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 8, 24), accentGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(ox + 8, 12.5, oz - 6);
      detailGroup.add(ring);
      circleColliders.push({ x: ox + 8, z: oz - 6, radius: 2.8 });
    }

    // Alien NPC standing at the outpost with interactive dialogue
    const npcX = ox + 4.2;
    const npcZ = oz + 4.2;
    const npcMesh = buildAlienNpcMesh(def.accentColor, idx, mats);
    npcMesh.position.set(npcX, 0.28, npcZ);
    npcMesh.rotation.y = Math.atan2(-ox, -oz);
    detailGroup.add(npcMesh);
    npcRigs.push({ mesh: npcMesh, baseY: 0.28, phase: idx * 1.4 });

    interactables.push({
      id: `gx_npc_${op.id}`,
      label: `${op.npcName} (${op.npcTitle})`,
      actionVerb: 'Talk to Inhabitant',
      kind: 'console',
      x: npcX,
      y: 0.3,
      z: npcZ,
      radius: 3.8,
      infoTitle: `${op.npcName} · ${op.npcTitle}`,
      infoBody: `"${op.npcLine}" — Location: ${op.name}`,
    });

    // Interactive Planetary Activity Terminal at each outpost
    const termX = ox - 4.2;
    const termZ = oz + 5.0;
    const termBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 0.8), mats.stationDarkMetal);
    termBase.position.set(termX, 0.9, termZ);
    detailGroup.add(termBase);
    const termScreen = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.12), accentGlowMat);
    termScreen.position.set(termX, 1.45, termZ + 0.38);
    detailGroup.add(termScreen);

    interactables.push({
      id: `gx_activity_${op.id}`,
      label: op.activityTitle,
      actionVerb: 'Start Mission Console',
      kind: 'console',
      x: termX,
      y: 0.3,
      z: termZ,
      radius: 3.6,
      infoTitle: `Mission: ${op.activityTitle}`,
      infoBody: op.activityDesc,
    });

    streamer.register({
      id: op.id,
      name: op.name,
      centerX: ox,
      centerZ: oz,
      loadRadius: 280,
      detailRadius: 155,
      group: regionGroup,
      detailGroup,
    });
  });

  // 5. Outer Planetary Scenic Landmarks (r = 175m..235m) — streamed in 4 quadrants
  for (let q = 0; q < 4; q++) {
    const qAng = q * (Math.PI * 0.5) + Math.PI * 0.25;
    const qx = Math.cos(qAng) * 195;
    const qz = Math.sin(qAng) * 195;
    const qGroup = new THREE.Group();
    group.add(qGroup);

    for (let j = 0; j < 7; j++) {
      const a = qAng + (j - 3) * 0.14;
      const r = 178 + (j % 3) * 24;
      const h = 14 + (j % 4) * 7;
      const geo =
        def.id === 'crystal_planet'
          ? new THREE.ConeGeometry(3.2, h * 1.4, 6)
          : def.id === 'alien_planet'
            ? new THREE.DodecahedronGeometry(4.8 + (j % 3) * 1.8, 1)
            : new THREE.ConeGeometry(6.5, h, 7);
      disposables.push(geo);
      const m = new THREE.Mesh(
        geo,
        def.id === 'crystal_planet'
          ? mats.crystalViolet
          : def.id === 'alien_planet'
            ? mats.alienFoliageViolet
            : outerGroundMat
      );
      m.position.set(Math.cos(a) * r, h * 0.42, Math.sin(a) * r);
      qGroup.add(m);
    }

    streamer.register({
      id: `outer_rim_${def.id}_${q}`,
      name: `${def.name} Outer Sector ${q + 1}`,
      centerX: qx,
      centerZ: qz,
      loadRadius: 340,
      group: qGroup,
    });
  }

  // 6. Animated Alien Wildlife / Survey Drones orbiting above the outer highway
  for (let w = 0; w < 8; w++) {
    const mesh = buildAlienWildlifeMesh(def.id, def.accentColor, mats);
    const baseAngle = (w / 8) * Math.PI * 2;
    const orbitR = 72 + (w % 3) * 34;
    const baseY = 7.5 + (w % 4) * 3.2;
    mesh.position.set(Math.cos(baseAngle) * orbitR, baseY, Math.sin(baseAngle) * orbitR);
    group.add(mesh);
    wildlifeRigs.push({ mesh, baseAngle, orbitR, baseY, speed: 0.08 + (w % 3) * 0.03 });
  }

  // 7. Eight Collectible Cosmic Energy Cores / Data Shards along the outer highway & spokes
  for (let c = 0; c < 8; c++) {
    const a = (c / 8) * Math.PI * 2;
    const rad = c % 2 === 0 ? 92 : 133;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    const holder = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), accentGlowMat);
    core.position.y = 1.45;
    holder.add(core);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 20), mats.stationGoldTrim);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.2;
    holder.add(halo);
    holder.position.set(cx, 0, cz);
    group.add(holder);

    const cid = `gx_core_${def.id}_${c + 1}`;
    const label = `Cosmic Data Core #${c + 1}`;
    collectibles.push({ id: cid, label, x: cx, z: cz, mesh: holder, collected: false });
    interactables.push({
      id: cid,
      label,
      actionVerb: 'Collect Cosmic Core',
      kind: 'landmark',
      x: cx,
      y: 0,
      z: cz,
      radius: 3.4,
      infoTitle: `${label} Collected!`,
      infoBody: `You recovered a luminous Cosmic Data Core from ${def.name}'s expanded frontier. Keep exploring the outer highway to collect all 8 cores!`,
    });
  }

  return {
    group,
    boundsRadius: 255,
    streamer,
    collectibles,
    update(playerX, playerZ, dt, elapsed) {
      const discovered = streamer.update(playerX, playerZ, dt, elapsed);

      // Animate wildlife gracefully
      for (let i = 0; i < wildlifeRigs.length; i++) {
        const w = wildlifeRigs[i];
        const ang = w.baseAngle + elapsed * w.speed;
        const nx = Math.cos(ang) * w.orbitR;
        const nz = Math.sin(ang) * w.orbitR;
        w.mesh.position.set(nx, w.baseY + Math.sin(elapsed * 1.4 + i) * 1.2, nz);
        w.mesh.rotation.y = -ang;
      }

      // Subtle idle bob for alien NPCs
      for (let i = 0; i < npcRigs.length; i++) {
        const n = npcRigs[i];
        n.mesh.position.y = n.baseY + Math.sin(elapsed * 2.1 + n.phase) * 0.05;
      }

      // Spin uncollected cosmic cores
      for (let i = 0; i < collectibles.length; i++) {
        const c = collectibles[i];
        if (!c.collected) {
          c.mesh.children[0].rotation.y += dt * 1.8;
          c.mesh.children[0].position.y = 1.45 + Math.sin(elapsed * 2.4 + i) * 0.22;
        }
      }

      return discovered;
    },
    collectById(id: string): boolean {
      const item = collectibles.find((c) => c.id === id);
      if (!item || item.collected) return false;
      item.collected = true;
      item.mesh.visible = false;
      return true;
    },
    getCollectedCount() {
      let collected = 0;
      for (const c of collectibles) if (c.collected) collected++;
      return { collected, total: collectibles.length };
    },
    dispose() {
      streamer.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
