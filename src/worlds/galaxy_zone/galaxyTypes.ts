import type * as THREE from 'three';

export type GalaxyDestinationId =
  | 'central_space_station'
  | 'lunar_base'
  | 'alien_planet'
  | 'crystal_planet'
  | 'cosmic_observatory'
  | 'nebula_zone'
  | 'space_research_centre'
  | 'asteroid_station'
  | 'interplanetary_dock'
  | 'galactic_viewpoint';

export type GalaxyPlayMode = 'universe' | 'destination';

export type SpacecraftTravelStage =
  | 'idle'
  | 'confirm'
  | 'boarding'
  | 'takeoff'
  | 'acceleration'
  | 'lightspeed'
  | 'approach'
  | 'arrival'
  | 'welcome';

export type GalaxyModalKind =
  | null
  | 'spacecraft_console'
  | 'local_map'
  | 'info_console'
  | 'telescope_view';

export interface GalaxySubAreaDef {
  id: string;
  index: number;
  name: string;
  description: string;
  icon: string;
  /** World coordinates (x, z) inside this destination's independent 3D scene */
  x: number;
  z: number;
  /** Normalized 0..100 coordinates on this destination's local geographical map */
  mapX: number;
  mapY: number;
  isEntrance?: boolean;
}

export interface GalaxyDestinationAtmosphere {
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  skyZenith: number;
  skyHorizon: number;
  skyNebulaA: number;
  skyNebulaB: number;
}

export interface GalaxyDestinationDef {
  id: GalaxyDestinationId;
  index: number;
  name: string;
  category: string;
  tagline: string;
  description: string;
  entranceName: string;
  accentHex: string;
  accentColor: number;
  previewImage: string;
  /** Position in the Galaxy Zone main universe (matching the approved Master Map) */
  spacePos: [number, number, number];
  /** Local map shape archetype for the Explore This World geographical map */
  mapShape: 'ring' | 'crater_moon' | 'alien_valley' | 'crystal_crown' | 'floating_island' | 'nebula_ring' | 'research_campus' | 'asteroid_mine' | 'spaceport' | 'viewpoint_ring';
  isLowGravity?: boolean;
  atmosphere: GalaxyDestinationAtmosphere;
  subAreas: GalaxySubAreaDef[];
}

export interface GalaxyBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface GalaxyCircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface GalaxyInteractable {
  id: string;
  label: string;
  actionVerb: string;
  kind: 'spacecraft' | 'seat' | 'console' | 'telescope' | 'portal' | 'landmark';
  x: number;
  y: number;
  z: number;
  radius: number;
  seatPos?: THREE.Vector3;
  seatRotY?: number;
  vistaOrigin?: THREE.Vector3;
  vistaLookAt?: THREE.Vector3;
  infoTitle?: string;
  infoBody?: string;
}

export interface GalaxyAerialMarker {
  id: string;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface GalaxyHUDState {
  mode: GalaxyPlayMode;
  activeDestinationId: GalaxyDestinationId | null;
  destinationName: string;
  currentSubAreaName: string;
  activeModal: GalaxyModalKind;
  selectedSpacecraftDestId: GalaxyDestinationId;
  selectedLocalSubAreaId: string | null;
  travelStage: SpacecraftTravelStage;
  travelTargetName: string;
  travelIsReturning: boolean;
  travelProgress: number;
  welcomeBannerText: string;
  cameraMode: 'follow' | 'aerial';
  isSeated: boolean;
  seatedLabel: string;
  isViewingVista: boolean;
  vistaTitle: string;
  nearestInteractable: {
    id: string;
    label: string;
    actionVerb: string;
  } | null;
  infoModalTitle: string;
  infoModalBody: string;
  navFeedback: string;
  playerNormX: number;
  playerNormY: number;
  aerialMarkers: GalaxyAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDestId: string | null;
}

export interface GalaxyPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export const GALAXY_DESTINATIONS: GalaxyDestinationDef[] = [
  // ==================== 01. CENTRAL SPACE STATION ====================
  {
    id: 'central_space_station',
    index: 1,
    name: 'Central Space Station',
    category: 'Orbital Cosmic Hub',
    tagline: 'Circular Multi-Ring Station, Glowing Blue Central Spire & Illuminated Bridges',
    description:
      'The magnificent heart of Galaxy Zone — a vast circular futuristic orbital station crowned by a luminous blue central spire, concentric promenade rings, spacecraft docking arms, and panoramic deep-space decks.',
    entranceName: 'Grand Central Plaza',
    accentHex: '#5ce8ff',
    accentColor: 0x5ce8ff,
    previewImage: 'assets/explore/galaxy_zone/central_space_station.png',
    spacePos: [0, 4, 0],
    mapShape: 'ring',
    atmosphere: {
      fogColor: 0x070d26,
      fogDensity: 0.0022,
      hemiSky: 0x8ad4ff,
      hemiGround: 0x222c4a,
      hemiIntensity: 1.05,
      keyColor: 0xdcf4ff,
      keyIntensity: 1.95,
      rimColor: 0x58c8ff,
      rimIntensity: 0.95,
      exposure: 1.06,
      bloomStrength: 0.24,
      bloomThreshold: 0.92,
      skyZenith: 0x030616,
      skyHorizon: 0x0c1b46,
      skyNebulaA: 0x2654c8,
      skyNebulaB: 0x762eb8,
    },
    subAreas: [
      { id: 'grand_central_plaza', index: 1, name: 'Grand Central Plaza', description: 'Main arrival atrium surrounding the luminous blue central spire and geodesic dome.', icon: '🏛️', x: 0, z: 22, mapX: 50, mapY: 64, isEntrance: true },
      { id: 'orbital_ring_district', index: 2, name: 'Orbital Ring District', description: 'Sweeping concentric boulevard circling the station with illuminated skybridges.', icon: '⭕', x: 34, z: 6, mapX: 78, mapY: 54 },
      { id: 'spacecraft_docking_district', index: 3, name: 'Spacecraft Docking District', description: 'Extended docking arms and berths hosting sleek interplanetary vessels.', icon: '🚀', x: -38, z: 14, mapX: 20, mapY: 60 },
      { id: 'galaxy_transit_terminal', index: 4, name: 'Galaxy Transit Terminal', description: 'Departures concourse with holographic star-route boards for all ten worlds.', icon: '🛫', x: -24, z: -26, mapX: 30, mapY: 28 },
      { id: 'cosmic_observation_deck', index: 5, name: 'Cosmic Observation Deck', description: 'Panoramic glass terrace gazing out across spiral galaxies and ringed planets.', icon: '🔭', x: 0, z: -40, mapX: 50, mapY: 16 },
      { id: 'station_residential_quarter', index: 6, name: 'Station Residential Quarter', description: 'Warm-lit terraced living pods with indoor botanical gardens and seating.', icon: '🌿', x: 32, z: -24, mapX: 76, mapY: 30 },
      { id: 'research_navigation_centre', index: 7, name: 'Research and Navigation Centre', description: 'Holographic astrometrics command hub charting hyperspace lanes.', icon: '🧭', x: -34, z: -6, mapX: 22, mapY: 44 },
      { id: 'upper_spire_district', index: 8, name: 'Upper Spire District', description: 'Elevated central sanctuary beneath the glowing sapphire energy spire.', icon: '✨', x: 0, z: 0, mapX: 50, mapY: 46 },
    ],
  },

  // ==================== 02. LUNAR BASE ====================
  {
    id: 'lunar_base',
    index: 2,
    name: 'Lunar Base',
    category: 'Moon Settlement & Research',
    tagline: 'Cratered Grey Moon Surface, Pressurised Habitation Domes & Central Spire',
    description:
      'A sprawling realistic lunar settlement built across cratered silver-grey Moon regolith, featuring transparent geodesic habitation domes, solar energy arrays, lunar rovers, and an illuminated central spire.',
    entranceName: 'Lunar Central Settlement',
    accentHex: '#dce8ff',
    accentColor: 0xdce8ff,
    previewImage: 'assets/explore/galaxy_zone/lunar_base.png',
    spacePos: [-48, 14, -34],
    mapShape: 'crater_moon',
    isLowGravity: true,
    atmosphere: {
      fogColor: 0x0a1020,
      fogDensity: 0.0020,
      hemiSky: 0xc8daff,
      hemiGround: 0x3b404c,
      hemiIntensity: 0.95,
      keyColor: 0xf4f8ff,
      keyIntensity: 2.15,
      rimColor: 0x86b4ff,
      rimIntensity: 0.78,
      exposure: 1.04,
      bloomStrength: 0.18,
      bloomThreshold: 0.96,
      skyZenith: 0x02040a,
      skyHorizon: 0x0b1428,
      skyNebulaA: 0x1e3878,
      skyNebulaB: 0x3a2a68,
    },
    subAreas: [
      { id: 'lunar_central_settlement', index: 1, name: 'Lunar Central Settlement', description: 'Main arrival plaza beneath the tall illuminated lunar command spire.', icon: '🌕', x: 0, z: 24, mapX: 50, mapY: 68, isEntrance: true },
      { id: 'habitation_dome_district', index: 2, name: 'Habitation Dome District', description: 'Transparent pressurised biosphere domes glowing with lush green gardens.', icon: '🏡', x: 0, z: -2, mapX: 50, mapY: 48 },
      { id: 'lunar_research_campus', index: 3, name: 'Lunar Research Campus', description: 'Modular lunar science laboratories and atmospheric testing chambers.', icon: '🔬', x: 26, z: -12, mapX: 72, mapY: 38 },
      { id: 'crater_exploration_zone', index: 4, name: 'Crater Exploration Zone', description: 'Deep sculpted impact crater basin with geological sample beacons.', icon: '☄️', x: -32, z: -14, mapX: 24, mapY: 36 },
      { id: 'spacecraft_landing_port', index: 5, name: 'Spacecraft Landing Port', description: 'Illuminated lunar launchpads and orbital shuttle docking aprons.', icon: '🚀', x: -24, z: 24, mapX: 30, mapY: 68 },
      { id: 'lunar_rover_district', index: 6, name: 'Lunar Rover Exploration District', description: 'Six-wheeled lunar rovers parked along regolith survey tracks.', icon: '🚙', x: 28, z: 18, mapX: 74, mapY: 62 },
      { id: 'solar_energy_fields', index: 7, name: 'Solar Energy Fields', description: 'Gleaming rows of photovoltaic collector arrays harvesting unfiltered starlight.', icon: '☀️', x: 38, z: 4, mapX: 84, mapY: 50 },
      { id: 'underground_lunar_facility', index: 8, name: 'Underground Lunar Facility', description: 'Reinforced airlock tunnel portal descending into subterranean lava tubes.', icon: '🚇', x: -16, z: -32, mapX: 36, mapY: 22 },
      { id: 'lunar_observation_ridge', index: 9, name: 'Lunar Observation Ridge', description: 'Elevated crater rim overlooking the entire base and distant blue planets.', icon: '🏔️', x: 14, z: -36, mapX: 62, mapY: 18 },
      { id: 'comm_satellite_centre', index: 10, name: 'Communication and Satellite Centre', description: 'Deep-space relay dishes and telemetry spires linking Lunar Base to Galaxy Zone.', icon: '📡', x: -38, z: 6, mapX: 18, mapY: 52 },
    ],
  },

  // ==================== 03. ALIEN PLANET ====================
  {
    id: 'alien_planet',
    index: 3,
    name: 'Alien Planet',
    category: 'Extraterrestrial Biosphere',
    tagline: 'Pink & Magenta Forests, Bioluminescent Jungle, Waterfalls & Floating Islands',
    description:
      'A breathtaking extraterrestrial frontier bursting with magenta flora, glowing bioluminescent canopy trees, luminous waterfalls, serene alien riverlands, floating islands, and gentle alien creatures.',
    entranceName: 'Alien Arrival Valley',
    accentHex: '#ff7ae2',
    accentColor: 0xff7ae2,
    previewImage: 'assets/explore/galaxy_zone/alien_planet.png',
    spacePos: [14, 16, -38],
    mapShape: 'alien_valley',
    atmosphere: {
      fogColor: 0x240d34,
      fogDensity: 0.0028,
      hemiSky: 0xff9ce8,
      hemiGround: 0x3b1a4e,
      hemiIntensity: 1.15,
      keyColor: 0xffd2f4,
      keyIntensity: 1.85,
      rimColor: 0x70f4ff,
      rimIntensity: 0.92,
      exposure: 1.05,
      bloomStrength: 0.28,
      bloomThreshold: 0.88,
      skyZenith: 0x120624,
      skyHorizon: 0x4e195e,
      skyNebulaA: 0xd846b8,
      skyNebulaB: 0x4a28b8,
    },
    subAreas: [
      { id: 'alien_arrival_valley', index: 1, name: 'Alien Arrival Valley', description: 'Stone archway landing meadow ringed by glowing pink alien blossoms.', icon: '🌸', x: 0, z: 32, mapX: 50, mapY: 78, isEntrance: true },
      { id: 'magenta_forest', index: 2, name: 'Magenta Forest', description: 'Towering crimson-and-magenta canopy trees with luminous hanging tendrils.', icon: '🌺', x: -28, z: 16, mapX: 26, mapY: 64 },
      { id: 'bioluminescent_jungle', index: 3, name: 'Bioluminescent Jungle', description: 'Dense glowing cyan-and-violet flora and giant luminescent jelly-mushrooms.', icon: '🍄', x: 28, z: 16, mapX: 74, mapY: 64 },
      { id: 'floating_island_valley', index: 4, name: 'Floating Island Valley', description: 'Levitated mineral islets hovering above mist with glowing suspension walkways.', icon: '🏝️', x: -34, z: -12, mapX: 20, mapY: 38 },
      { id: 'alien_waterfall_cliffs', index: 5, name: 'Alien Waterfall Cliffs', description: 'Luminous turquoise cascades tumbling down terraced purple cliffs.', icon: '💧', x: 0, z: -26, mapX: 50, mapY: 26 },
      { id: 'alien_riverlands', index: 6, name: 'Alien Riverlands', description: 'Shimmering cyan alien river winding through glowing bridges and lily pads.', icon: '🌊', x: 0, z: 4, mapX: 50, mapY: 52 },
      { id: 'exotic_creature_sanctuary', index: 7, name: 'Exotic Creature Sanctuary', description: 'Peaceful glade home to tall gentle bioluminescent alien grazers.', icon: '🦕', x: -22, z: -30, mapX: 30, mapY: 22 },
      { id: 'alien_crystal_valley', index: 8, name: 'Alien Crystal Valley', description: 'Faceted amethyst and magenta crystal spires emerging from alien rock.', icon: '💎', x: 32, z: -12, mapX: 78, mapY: 38 },
      { id: 'alien_settlement_district', index: 9, name: 'Alien Settlement District', description: 'Organic golden-domed outpost harmonising with alien botanical architecture.', icon: '🏛️', x: 22, z: -30, mapX: 70, mapY: 22 },
      { id: 'planetary_viewpoint', index: 10, name: 'Planetary Viewpoint', description: 'High cliff terrace overlooking the twin moons, waterfalls, and magenta valleys.', icon: '🌌', x: 0, z: -42, mapX: 50, mapY: 12 },
    ],
  },

  // ==================== 04. CRYSTAL PLANET ====================
  {
    id: 'crystal_planet',
    index: 4,
    name: 'Crystal Planet',
    category: 'Luminous Mineral World',
    tagline: 'Electric-Blue & Violet Crystal Mountains, Crystal Caves & Orbital Ring',
    description:
      'A dazzling mineral world crowned by colossal electric-blue and violet faceted crystal spires, reflective crystal lakes, subterranean crystal caves, and an illuminated orbital ring platform.',
    entranceName: 'Crystal Arrival Platform',
    accentHex: '#7ad2ff',
    accentColor: 0x7ad2ff,
    previewImage: 'assets/explore/galaxy_zone/crystal_planet.png',
    spacePos: [56, 15, -28],
    mapShape: 'crystal_crown',
    atmosphere: {
      fogColor: 0x0c1438,
      fogDensity: 0.0024,
      hemiSky: 0x8ce2ff,
      hemiGround: 0x362468,
      hemiIntensity: 1.12,
      keyColor: 0xd8f2ff,
      keyIntensity: 2.0,
      rimColor: 0xb270ff,
      rimIntensity: 1.05,
      exposure: 1.06,
      bloomStrength: 0.28,
      bloomThreshold: 0.88,
      skyZenith: 0x050922,
      skyHorizon: 0x1a1e5a,
      skyNebulaA: 0x3896ff,
      skyNebulaB: 0x8e3eff,
    },
    subAreas: [
      { id: 'crystal_arrival_platform', index: 1, name: 'Crystal Arrival Platform', description: 'Illuminated landing deck framed by crystalline obelisks and prism arches.', icon: '💎', x: 0, z: 32, mapX: 50, mapY: 78, isEntrance: true },
      { id: 'giant_crystal_valley', index: 2, name: 'Giant Crystal Valley', description: 'Colossal cathedral-scale electric-blue quartz spires rising into the starlight.', icon: '🔷', x: 0, z: 0, mapX: 50, mapY: 48 },
      { id: 'blue_crystal_forest', index: 3, name: 'Blue Crystal Forest', description: 'Dense grove of translucent sapphire crystal clusters humming with light.', icon: '💠', x: -30, z: 10, mapX: 24, mapY: 58 },
      { id: 'violet_crystal_highlands', index: 4, name: 'Violet Crystal Highlands', description: 'Elevated amethyst terraces linked by glowing prismatic footbridges.', icon: '🔮', x: 30, z: 10, mapX: 76, mapY: 58 },
      { id: 'transparent_crystal_garden', index: 5, name: 'Transparent Crystal Garden', description: 'Delicate glass-clear crystal formations refracting rainbow starlight.', icon: '✨', x: -24, z: -18, mapX: 30, mapY: 32 },
      { id: 'crystal_cave_network', index: 6, name: 'Crystal Cave Network', description: 'Luminous crystalline archway grotto glowing with deep cyan mineral veins.', icon: '🕳️', x: 24, z: -18, mapX: 70, mapY: 32 },
      { id: 'crystal_lake_district', index: 7, name: 'Crystal Lake District', description: 'Mirror-still reflective lagoon mirroring the towering crystal spires above.', icon: '🌊', x: -16, z: 22, mapX: 36, mapY: 68 },
      { id: 'orbital_ring_platform', index: 8, name: 'Orbital Ring Platform', description: 'Curved futuristic ring-walkway cantilevered around the crystal crown.', icon: '⭕', x: 20, z: 24, mapX: 66, mapY: 70 },
      { id: 'crystal_research_centre', index: 9, name: 'Crystal Research Centre', description: 'Glass pavilion studying photonic crystal energy and refraction cores.', icon: '🔬', x: 0, z: -26, mapX: 50, mapY: 26 },
      { id: 'crystal_summit_viewpoint', index: 10, name: 'Crystal Summit Viewpoint', description: 'Highest crystalline ridge overlooking the entire luminous planet.', icon: '🏔️', x: 0, z: -40, mapX: 50, mapY: 14 },
    ],
  },

  // ==================== 05. COSMIC OBSERVATORY ====================
  {
    id: 'cosmic_observatory',
    index: 5,
    name: 'Cosmic Observatory',
    category: 'Floating Astronomy Island',
    tagline: 'Giant Satellite Dish, Telescope Domes, Palm Gardens & Cosmic Waterfalls',
    description:
      'A serene rocky floating island suspended in deep space, crowned by a colossal parabolic satellite dish, twin silver telescope domes, warm-lit palm-lined walkways, and waterfalls cascading into the cosmos.',
    entranceName: 'Observatory Arrival Plaza',
    accentHex: '#ffd87e',
    accentColor: 0xffd87e,
    previewImage: 'assets/explore/galaxy_zone/cosmic_observatory.png',
    spacePos: [60, 6, 4],
    mapShape: 'floating_island',
    atmosphere: {
      fogColor: 0x101630,
      fogDensity: 0.0022,
      hemiSky: 0xffe4b8,
      hemiGround: 0x36344a,
      hemiIntensity: 1.12,
      keyColor: 0xffebd0,
      keyIntensity: 2.0,
      rimColor: 0x7cb8ff,
      rimIntensity: 0.85,
      exposure: 1.06,
      bloomStrength: 0.22,
      bloomThreshold: 0.92,
      skyZenith: 0x05091e,
      skyHorizon: 0x1a2652,
      skyNebulaA: 0x5838a8,
      skyNebulaB: 0x2268a8,
    },
    subAreas: [
      { id: 'observatory_arrival_plaza', index: 1, name: 'Observatory Arrival Plaza', description: 'Warm-lit stone landing court welcoming visitors beneath starry skies.', icon: '🏛️', x: 0, z: 30, mapX: 50, mapY: 76, isEntrance: true },
      { id: 'giant_satellite_dish_district', index: 2, name: 'Giant Satellite Dish District', description: 'Colossal angled deep-space parabolic antenna tracking distant galaxies.', icon: '📡', x: 18, z: 6, mapX: 66, mapY: 54 },
      { id: 'telescope_dome_complex', index: 3, name: 'Telescope Dome Complex', description: 'Twin silver-ribbed observatory domes housing optical deep-space refractors.', icon: '🔭', x: 32, z: -14, mapX: 78, mapY: 36 },
      { id: 'cosmic_research_campus', index: 4, name: 'Cosmic Research Campus', description: 'Warm-lit astronomical halls and astrophysics archives.', icon: '📚', x: -24, z: 2, mapX: 28, mapY: 50 },
      { id: 'palm_garden_district', index: 5, name: 'Palm Garden District', description: 'Lantern-lit oasis walkways lined with starlit palm trees and benches.', icon: '🌴', x: -4, z: -8, mapX: 46, mapY: 42 },
      { id: 'floating_cliff_walkway', index: 6, name: 'Floating Cliff Walkway', description: 'Dramatic cliffside promenade hugging the western rim of the floating island.', icon: '🌉', x: -34, z: 16, mapX: 20, mapY: 64 },
      { id: 'astronomical_observation_terrace', index: 7, name: 'Astronomical Observation Terrace', description: 'East cliff terrace with brass stargazing scopes facing the nebula.', icon: '✨', x: 34, z: 20, mapX: 80, mapY: 66 },
      { id: 'satellite_comm_centre', index: 8, name: 'Satellite Communication Centre', description: 'Relay array towers beaming deep-space signals across the ten worlds.', icon: '🛰️', x: -28, z: -24, mapX: 24, mapY: 26 },
      { id: 'cosmic_waterfall_gardens', index: 9, name: 'Cosmic Waterfall Gardens', description: 'Luminous pools and waterfalls tumbling gracefully off the island edge into space.', icon: '💧', x: 14, z: 26, mapX: 62, mapY: 72 },
      { id: 'grand_universe_viewpoint', index: 10, name: 'Grand Universe Viewpoint', description: 'Summit terrace gazing directly into a colossal swirling spiral galaxy.', icon: '🌌', x: 0, z: -38, mapX: 50, mapY: 14 },
    ],
  },

  // ==================== 06. NEBULA ZONE ====================
  {
    id: 'nebula_zone',
    index: 6,
    name: 'Nebula Zone',
    category: 'Interstellar Cosmic Cloud',
    tagline: 'Swirling Pink & Violet Nebula Clouds, Floating Platforms & Grand Viewing Ring',
    description:
      'An awe-inspiring cosmic sanctuary suspended directly inside swirling pink, violet, and cyan stellar nurseries, anchored by the gigantic Grand Cosmic Viewing Ring and glowing skybridges.',
    entranceName: 'Nebula Arrival Platform',
    accentHex: '#e86eff',
    accentColor: 0xe86eff,
    previewImage: 'assets/explore/galaxy_zone/nebula_zone.png',
    spacePos: [50, 2, 32],
    mapShape: 'nebula_ring',
    atmosphere: {
      fogColor: 0x260c3c,
      fogDensity: 0.0026,
      hemiSky: 0xff9cff,
      hemiGround: 0x3a185e,
      hemiIntensity: 1.15,
      keyColor: 0xf6d8ff,
      keyIntensity: 1.85,
      rimColor: 0x62f4ff,
      rimIntensity: 1.05,
      exposure: 1.08,
      bloomStrength: 0.30,
      bloomThreshold: 0.86,
      skyZenith: 0x160428,
      skyHorizon: 0x541868,
      skyNebulaA: 0xff46c8,
      skyNebulaB: 0x5838ff,
    },
    subAreas: [
      { id: 'nebula_arrival_platform', index: 1, name: 'Nebula Arrival Platform', description: 'Suspended starlight landing deck at the southern gateway to the Viewing Ring.', icon: '🚀', x: 0, z: 36, mapX: 50, mapY: 82, isEntrance: true },
      { id: 'grand_cosmic_viewing_ring', index: 2, name: 'Grand Cosmic Viewing Ring', description: 'Gigantic circular illuminated walkway encircling a swirling nebula vortex.', icon: '⭕', x: 0, z: 0, mapX: 50, mapY: 50 },
      { id: 'pink_nebula_cloud_district', index: 3, name: 'Pink Nebula Cloud District', description: 'Radiant rose-pink stellar gas formations and floating observation pods.', icon: '🌸', x: -34, z: -10, mapX: 20, mapY: 42 },
      { id: 'violet_nebula_corridor', index: 4, name: 'Violet Nebula Corridor', description: 'Luminous energy-rail bridge gliding through deep violet cosmic mist.', icon: '🌉', x: 24, z: 20, mapX: 70, mapY: 66 },
      { id: 'star_birth_observatory', index: 5, name: 'Star Birth Observatory', description: 'Panoramic dome witnessing newborn protostars igniting in golden clusters.', icon: '⭐', x: 36, z: -12, mapX: 82, mapY: 40 },
      { id: 'floating_cosmic_island', index: 6, name: 'Floating Cosmic Island', description: 'Crystalline asteroid isle tethered to the ring by plasma light-bridges.', icon: '🏝️', x: -30, z: 20, mapX: 24, mapY: 66 },
      { id: 'luminous_gas_cloud_garden', index: 7, name: 'Luminous Gas Cloud Garden', description: 'Tranquil terrace bathed in drifting magenta and cyan nebula filaments.', icon: '✨', x: 34, z: 28, mapX: 80, mapY: 74 },
      { id: 'galaxy_observation_platform', index: 8, name: 'Galaxy Observation Platform', description: 'North-west cantilevered deck aligned with distant spiral galaxies.', icon: '🔭', x: -26, z: -32, mapX: 28, mapY: 22 },
      { id: 'nebula_research_station', index: 9, name: 'Nebula Research Station', description: 'Holographic spectroscopy lab analysing cosmic plasma and stardust.', icon: '🔬', x: 36, z: 6, mapX: 82, mapY: 54 },
      { id: 'deep_cosmic_viewpoint', index: 10, name: 'Deep Cosmic Viewpoint', description: 'Far northern spire platform peering into boundless interstellar space.', icon: '🌌', x: 22, z: -36, mapX: 68, mapY: 16 },
    ],
  },

  // ==================== 07. SPACE RESEARCH CENTRE ====================
  {
    id: 'space_research_centre',
    index: 7,
    name: 'Space Research Centre',
    category: 'Futuristic Scientific Campus',
    tagline: 'White Laboratory Towers, Glass Observatory Domes, Central Ring & Waterfalls',
    description:
      'A gleaming futuristic scientific campus on a floating cosmic island, centred around the glowing Central Research Ring, geodesic glass domes, sleek white laboratory towers, and lush waterfall gardens.',
    entranceName: 'Research Arrival Plaza',
    accentHex: '#66e6ff',
    accentColor: 0x66e6ff,
    previewImage: 'assets/explore/galaxy_zone/space_research_centre.png',
    spacePos: [20, 3, 38],
    mapShape: 'research_campus',
    atmosphere: {
      fogColor: 0x0b1a36,
      fogDensity: 0.0020,
      hemiSky: 0xc2ecff,
      hemiGround: 0x2c3c56,
      hemiIntensity: 1.18,
      keyColor: 0xf2fbff,
      keyIntensity: 2.05,
      rimColor: 0x5ce8ff,
      rimIntensity: 0.88,
      exposure: 1.06,
      bloomStrength: 0.22,
      bloomThreshold: 0.92,
      skyZenith: 0x050c24,
      skyHorizon: 0x123262,
      skyNebulaA: 0x2682d8,
      skyNebulaB: 0x6438b8,
    },
    subAreas: [
      { id: 'research_arrival_plaza', index: 1, name: 'Research Arrival Plaza', description: 'Sleek white arrival arch and landing terrace greeting visiting scientists.', icon: '🏛️', x: 0, z: 34, mapX: 50, mapY: 80, isEntrance: true },
      { id: 'central_research_ring', index: 2, name: 'Central Research Ring', description: 'Iconic circular glowing white-and-cyan portal ring at the campus heart.', icon: '⭕', x: 0, z: 0, mapX: 50, mapY: 48 },
      { id: 'advanced_laboratory_district', index: 3, name: 'Advanced Laboratory District', description: 'Holographic clean-room wings developing next-generation warp physics.', icon: '🧪', x: -26, z: 6, mapX: 26, mapY: 54 },
      { id: 'glass_observatory_dome_complex', index: 4, name: 'Glass Observatory Dome Complex', description: 'Luminous geodesic glass domes housing botanical & astronomical studies.', icon: '🔮', x: -24, z: -20, mapX: 28, mapY: 30 },
      { id: 'scientific_tower_district', index: 5, name: 'Scientific Tower District', description: 'Soaring twin white architectural spires with glowing cyan light ribs.', icon: '🏙️', x: 24, z: -20, mapX: 72, mapY: 30 },
      { id: 'space_tech_research_park', index: 6, name: 'Space Technology Research Park', description: 'Outdoor prototype courtyard showcasing experimental spacecraft engines.', icon: '🚀', x: 30, z: 8, mapX: 76, mapY: 56 },
      { id: 'waterfall_garden_district', index: 7, name: 'Waterfall Garden District', description: 'Emerald garden terraces with waterfalls spilling over the floating rim.', icon: '💧', x: -18, z: 26, mapX: 34, mapY: 72 },
      { id: 'cosmic_observation_terrace', index: 8, name: 'Cosmic Observation Terrace', description: 'North-facing glass balcony with deep-space telescopes and seating.', icon: '🔭', x: 0, z: -34, mapX: 50, mapY: 18 },
      { id: 'research_operations_centre', index: 9, name: 'Research Operations Centre', description: 'Mission telemetry hub coordinating expeditions across all ten worlds.', icon: '🖥️', x: 20, z: 24, mapX: 68, mapY: 70 },
      { id: 'floating_island_edge_walkway', index: 10, name: 'Floating Island Edge Walkway', description: 'Glass-railed perimeter path circling the dramatic floating cliff rim.', icon: '🌉', x: -34, z: -4, mapX: 18, mapY: 44 },
    ],
  },

  // ==================== 08. ASTEROID STATION ====================
  {
    id: 'asteroid_station',
    index: 8,
    name: 'Asteroid Station',
    category: 'Orbital Mining Outpost',
    tagline: 'Craggy Asteroid Terrain, Mining Cranes, Tunnels & Warm Amber Industrial Lighting',
    description:
      'A rugged, atmospheric industrial outpost carved directly into a colossal craggy asteroid, illuminated by warm amber floodlights, towering mining cranes, open-pit excavation craters, and deep mining tunnels.',
    entranceName: 'Asteroid Arrival Dock',
    accentHex: '#ffad52',
    accentColor: 0xffad52,
    previewImage: 'assets/explore/galaxy_zone/asteroid_station.png',
    spacePos: [-24, 2, 38],
    mapShape: 'asteroid_mine',
    isLowGravity: true,
    atmosphere: {
      fogColor: 0x160f0c,
      fogDensity: 0.0026,
      hemiSky: 0xffc68a,
      hemiGround: 0x3b2618,
      hemiIntensity: 1.0,
      keyColor: 0xffd098,
      keyIntensity: 2.0,
      rimColor: 0xff8c38,
      rimIntensity: 0.92,
      exposure: 1.05,
      bloomStrength: 0.24,
      bloomThreshold: 0.90,
      skyZenith: 0x06060e,
      skyHorizon: 0x221614,
      skyNebulaA: 0x984824,
      skyNebulaB: 0x322868,
    },
    subAreas: [
      { id: 'asteroid_arrival_dock', index: 1, name: 'Asteroid Arrival Dock', description: 'Steel cantilevered landing berth with warm amber approach beacons.', icon: '⚓', x: 0, z: 34, mapX: 50, mapY: 80, isEntrance: true },
      { id: 'central_mining_operations', index: 2, name: 'Central Mining Operations District', description: 'Heart of the industrial outpost with gantry cranes and steel catwalks.', icon: '🏗️', x: 0, z: 4, mapX: 50, mapY: 52 },
      { id: 'open_pit_mining_zone', index: 3, name: 'Open-Pit Mining Zone', description: 'Terraced rock excavation pit exposing glowing rare-earth mineral veins.', icon: '⛏️', x: 28, z: -6, mapX: 74, mapY: 44 },
      { id: 'underground_mining_tunnels', index: 4, name: 'Underground Mining Tunnels', description: 'Amber-lit reinforced tunnel portal bored deep into the asteroid core.', icon: '🚇', x: -26, z: -12, mapX: 26, mapY: 38 },
      { id: 'mineral_processing_plant', index: 5, name: 'Mineral Processing Plant', description: 'Refinery silos, conveyor bridges, and ore smelting furnaces.', icon: '🏭', x: 24, z: 18, mapX: 70, mapY: 66 },
      { id: 'heavy_machinery_yard', index: 6, name: 'Heavy Machinery Yard', description: 'Staging deck for colossal yellow asteroid excavators and haulers.', icon: '🚜', x: -28, z: 16, mapX: 24, mapY: 64 },
      { id: 'asteroid_cargo_terminal', index: 7, name: 'Asteroid Cargo Terminal', description: 'Automated freight cranes loading refined ore onto cargo shuttles.', icon: '📦', x: -16, z: 28, mapX: 36, mapY: 74 },
      { id: 'industrial_energy_station', index: 8, name: 'Industrial Energy Station', description: 'Plasma fusion generators glowing with warm amber power conduits.', icon: '⚡', x: 18, z: -26, mapX: 66, mapY: 26 },
      { id: 'asteroid_research_outpost', index: 9, name: 'Asteroid Research Outpost', description: 'Geological assay lab examining ancient meteorite strata.', icon: '🔬', x: -14, z: -30, mapX: 38, mapY: 22 },
      { id: 'outer_asteroid_ridge', index: 10, name: 'Outer Asteroid Observation Ridge', description: 'High craggy summit overlooking drifting asteroid belts and distant stars.', icon: '🪨', x: 0, z: -40, mapX: 50, mapY: 12 },
    ],
  },

  // ==================== 09. INTERPLANETARY DOCK ====================
  {
    id: 'interplanetary_dock',
    index: 9,
    name: 'Interplanetary Dock',
    category: 'Grand Orbital Spaceport',
    tagline: 'Multi-Runway Spaceport, Docking Bays, Control Towers & Berthed Spacecraft',
    description:
      'A colossal futuristic spaceport connecting every world in Galaxy Zone — complete with illuminated runways, berthed starliners, passenger terminals, heavy hangars, and towering orbital control spires.',
    entranceName: 'Grand Spaceport Entrance',
    accentHex: '#7ad8ff',
    accentColor: 0x7ad8ff,
    previewImage: 'assets/explore/galaxy_zone/interplanetary_dock.png',
    spacePos: [-56, 4, 22],
    mapShape: 'spaceport',
    atmosphere: {
      fogColor: 0x09132a,
      fogDensity: 0.0020,
      hemiSky: 0x9ed8ff,
      hemiGround: 0x262e42,
      hemiIntensity: 1.08,
      keyColor: 0xe6f4ff,
      keyIntensity: 2.0,
      rimColor: 0x5cc8ff,
      rimIntensity: 0.90,
      exposure: 1.05,
      bloomStrength: 0.22,
      bloomThreshold: 0.92,
      skyZenith: 0x030718,
      skyHorizon: 0x102248,
      skyNebulaA: 0x2266b8,
      skyNebulaB: 0x5a30a8,
    },
    subAreas: [
      { id: 'grand_spaceport_entrance', index: 1, name: 'Grand Spaceport Entrance', description: 'Monumental illuminated spaceport gateway welcoming interplanetary travellers.', icon: '🏛️', x: 0, z: 34, mapX: 50, mapY: 80, isEntrance: true },
      { id: 'main_passenger_terminal', index: 2, name: 'Main Passenger Terminal', description: 'Bustling departure hall with glowing holographic flight schedules.', icon: '🛫', x: 0, z: 12, mapX: 50, mapY: 58 },
      { id: 'grand_docking_bay_district', index: 3, name: 'Grand Docking Bay District', description: 'Primary starliner berths with boarding ramps and docked cruisers.', icon: '🚀', x: -30, z: 6, mapX: 24, mapY: 54 },
      { id: 'spacecraft_runway_complex', index: 4, name: 'Spacecraft Runway Complex', description: 'Twin illuminated launch runways lined with pulsing blue guidance beacons.', icon: '🛣️', x: 30, z: 4, mapX: 76, mapY: 52 },
      { id: 'shuttle_terminal_district', index: 5, name: 'Shuttle Terminal District', description: 'Short-range orbital shuttle gates A1–A4 for local planetary hops.', icon: '🚐', x: -24, z: 24, mapX: 28, mapY: 70 },
      { id: 'heavy_hangar_zone', index: 6, name: 'Heavy Spacecraft Hangar Zone', description: 'Vaulted titanium hangar bays sheltering deep-space explorer ships.', icon: '🏢', x: -30, z: -20, mapX: 24, mapY: 30 },
      { id: 'spacecraft_maintenance_yard', index: 7, name: 'Spacecraft Maintenance Yard', description: 'Robotic diagnostic cranes and hull servicing gantries.', icon: '🔧', x: 26, z: -20, mapX: 72, mapY: 30 },
      { id: 'cargo_logistics_district', index: 8, name: 'Cargo and Logistics District', description: 'Automated freight containers and orbital supply cranes.', icon: '📦', x: 24, z: 24, mapX: 70, mapY: 70 },
      { id: 'control_tower_complex', index: 9, name: 'Spaceport Control Tower Complex', description: 'Soaring radar & flight-control spires directing Galaxy Zone traffic.', icon: '🗼', x: 0, z: -18, mapX: 50, mapY: 32 },
      { id: 'outer_docking_observation_deck', index: 10, name: 'Outer Docking Observation Deck', description: 'Panoramic glass deck watching spacecraft launch into the starry abyss.', icon: '🔭', x: 0, z: -38, mapX: 50, mapY: 14 },
    ],
  },

  // ==================== 10. GALACTIC VIEWPOINT ====================
  {
    id: 'galactic_viewpoint',
    index: 10,
    name: 'Galactic Viewpoint',
    category: 'Ultimate Cosmic Panorama',
    tagline: 'Circular Glass & Gold Observation Platform, Blue Central Core & Spiral Galaxies',
    description:
      'An awe-inspiring circular glass-and-gold observation platform floating on the edge of a colossal spiral galaxy, featuring a radiant blue central energy core, panoramic galleries, and serene stargazing gardens.',
    entranceName: 'Grand Arrival Platform',
    accentHex: '#ffcf74',
    accentColor: 0xffcf74,
    previewImage: 'assets/explore/galaxy_zone/galactic_viewpoint.png',
    spacePos: [-58, 10, -10],
    mapShape: 'viewpoint_ring',
    atmosphere: {
      fogColor: 0x0b0e2a,
      fogDensity: 0.0018,
      hemiSky: 0xdcc8ff,
      hemiGround: 0x2e2648,
      hemiIntensity: 1.12,
      keyColor: 0xfff0d4,
      keyIntensity: 1.95,
      rimColor: 0x76d6ff,
      rimIntensity: 1.05,
      exposure: 1.08,
      bloomStrength: 0.28,
      bloomThreshold: 0.88,
      skyZenith: 0x040618,
      skyHorizon: 0x1e164c,
      skyNebulaA: 0x8642d8,
      skyNebulaB: 0x2c86e8,
    },
    subAreas: [
      { id: 'grand_arrival_platform', index: 1, name: 'Grand Arrival Platform', description: 'Illuminated golden-trimmed entrance bridge welcoming stargazers.', icon: '✨', x: 0, z: 36, mapX: 50, mapY: 82, isEntrance: true },
      { id: 'central_blue_core_plaza', index: 2, name: 'Central Blue Core Plaza', description: 'Radiant sapphire energy spire pulsing at the heart of the circular deck.', icon: '💎', x: 0, z: 0, mapX: 50, mapY: 48 },
      { id: 'inner_observation_ring', index: 3, name: 'Inner Observation Ring', description: 'Polished glass-and-gold circular promenade orbiting the central core.', icon: '⭕', x: 20, z: 12, mapX: 68, mapY: 58 },
      { id: 'panoramic_galaxy_gallery', index: 4, name: 'Panoramic Galaxy Gallery', description: 'Curved floor-to-ceiling crystal gallery framing the swirling spiral galaxy.', icon: '🖼️', x: -24, z: 10, mapX: 28, mapY: 56 },
      { id: 'spiral_galaxy_observation_deck', index: 5, name: 'Spiral Galaxy Observation Deck', description: 'Cantilevered deck facing the golden core of the grand spiral galaxy.', icon: '🌌', x: -34, z: -12, mapX: 20, mapY: 38 },
      { id: 'nebula_viewing_terrace', index: 6, name: 'Nebula Viewing Terrace', description: 'Eastern balcony bathed in pink and violet light from distant nebulae.', icon: '🌸', x: 34, z: -12, mapX: 80, mapY: 38 },
      { id: 'deep_space_telescope_district', index: 7, name: 'Deep Space Telescope District', description: 'Precision silver stargazing telescopes aimed at uncharted galaxies.', icon: '🔭', x: 22, z: -28, mapX: 68, mapY: 24 },
      { id: 'outer_edge_walkway', index: 8, name: 'Outer Edge Walkway', description: 'Breathtaking glass-floor rim walk suspended directly over deep space.', icon: '🌉', x: -22, z: -28, mapX: 32, mapY: 24 },
      { id: 'cosmic_relaxation_garden', index: 9, name: 'Cosmic Relaxation Garden', description: 'Serene starlit garden alcoves with illuminated trees and benches.', icon: '🌿', x: 18, z: 28, mapX: 66, mapY: 74 },
      { id: 'ultimate_galactic_panorama', index: 10, name: 'Ultimate Galactic Panorama', description: 'Crown overlook at the northern tip with an unobstructed 360° cosmos view.', icon: '👑', x: 0, z: -40, mapX: 50, mapY: 12 },
    ],
  },
];

export const GALAXY_DESTINATION_BY_ID = new Map<GalaxyDestinationId, GalaxyDestinationDef>(
  GALAXY_DESTINATIONS.map((d) => [d.id, d])
);

export function resolveGalaxyDestinationId(subId: string): GalaxyDestinationId | null {
  if (GALAXY_DESTINATION_BY_ID.has(subId as GalaxyDestinationId)) {
    return subId as GalaxyDestinationId;
  }
  return null;
}
