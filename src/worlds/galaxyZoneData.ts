import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * Future Space Gameplay Readiness Hooks (Batch 7 modular architecture)
 * Structured so Stage 3–5 playable sublocations can plug in spacecraft boarding,
 * interplanetary travel, low-gravity planetary exploration, observatory telescope
 * viewing, space research terminals, and companion rules without rebuilding the map.
 */
export interface GalaxyGameplayHooks {
  spacecraftTransport: {
    selectionReady: boolean;
    boardingReady: boolean;
    dockSublocationId: string;
    hubSublocationId: string;
    interplanetaryRoutes: ReadonlyArray<readonly [string, string]>;
  };
  planetExploration: {
    surfaceWalkSublocationIds: readonly string[];
    lowGravitySublocationIds: readonly string[];
  };
  observationActivities: {
    telescopeSublocationId: string;
    panoramicViewpointId: string;
    nebulaVistaId: string;
  };
  researchActivities: {
    researchCentreId: string;
    terminalInteractionReady: boolean;
  };
  companionRule: 'sishna_controlled';
  spaceSuitSync: boolean;
}

export const GALAXY_GAMEPLAY_HOOKS: GalaxyGameplayHooks = {
  spacecraftTransport: {
    selectionReady: true,
    boardingReady: true,
    dockSublocationId: 'interplanetary_dock',
    hubSublocationId: 'central_space_station',
    interplanetaryRoutes: [
      ['central_space_station', 'lunar_base'],
      ['central_space_station', 'alien_planet'],
      ['central_space_station', 'crystal_planet'],
      ['central_space_station', 'cosmic_observatory'],
      ['central_space_station', 'space_research_centre'],
      ['central_space_station', 'asteroid_station'],
      ['central_space_station', 'interplanetary_dock'],
      ['central_space_station', 'galactic_viewpoint'],
      ['cosmic_observatory', 'nebula_zone'],
      ['interplanetary_dock', 'asteroid_station'],
      ['asteroid_station', 'space_research_centre'],
    ],
  },
  planetExploration: {
    surfaceWalkSublocationIds: ['lunar_base', 'alien_planet', 'crystal_planet', 'asteroid_station'],
    lowGravitySublocationIds: ['lunar_base', 'asteroid_station'],
  },
  observationActivities: {
    telescopeSublocationId: 'cosmic_observatory',
    panoramicViewpointId: 'galactic_viewpoint',
    nebulaVistaId: 'nebula_zone',
  },
  researchActivities: {
    researchCentreId: 'space_research_centre',
    terminalInteractionReady: true,
  },
  companionRule: 'sishna_controlled',
  spaceSuitSync: true,
};

/**
 * BATCH 7: GALAXY ZONE — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Galaxy Zone geographical map reference (assets/explore/galaxy_zone_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation in orbital space (~ 0.6 .. 5.2)
 */
export const GALAXY_ZONE_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'central_space_station',
    index: 1,
    name: 'Central Space Station',
    category: 'Orbital Arrival Hub',
    tagline: 'Glowing Orbital Ring, Central Cyan Dome & Interplanetary Light-Bridges',
    description:
      'The primary arrival and navigation hub of Galaxy Zone, featuring a grand futuristic orbital ring station, glowing cyan central dome and spire, docking arms, observation windows, and radiant interplanetary pathways.',
    accentHex: '#5ce8ff',
    accentColor: 0x5ce8ff,
    position: [0.0, 1.4, 0.2],
    markerOffset: [0.0, 4.8, 1.4],
    cameraOffset: [0.6, 11.4, 16.2],
    highlightRadius: 6.4,
    previewImage: 'assets/explore/galaxy_zone/central_space_station.png',
    sceneRoute: 'playable:galaxy_zone:central_space_station',
  },
  {
    id: 'lunar_base',
    index: 2,
    name: 'Lunar Base',
    category: 'Moon Research Settlement',
    tagline: 'Cratered Lunar Surface, Observation Domes, Spires & Landing Pads',
    description:
      'A futuristic research and exploration base situated on the Moon, complete with cratered lunar terrain, pressurized habitat domes, research laboratories, communication spires, and illuminated landing pads.',
    accentHex: '#dce8ff',
    accentColor: 0xdce8ff,
    position: [-14.2, 4.2, -10.0],
    markerOffset: [0.0, 3.8, 1.0],
    cameraOffset: [-4.0, 10.6, 14.6],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/galaxy_zone/lunar_base.png',
    sceneRoute: 'playable:galaxy_zone:lunar_base',
  },
  {
    id: 'alien_planet',
    index: 3,
    name: 'Alien Planet',
    category: 'Extraterrestrial Frontier',
    tagline: 'Bioluminescent Flora, Exotic Rock Spires & Glowing Cosmic Waterfall',
    description:
      'An imaginative extraterrestrial planet with unusual terraced terrain, colourful bioluminescent vegetation, exotic rock formations, and a luminous waterfall cascading beneath starry atmospheric lighting.',
    accentHex: '#ff7ae2',
    accentColor: 0xff7ae2,
    position: [3.6, 4.4, -10.4],
    markerOffset: [0.0, 4.2, 0.8],
    cameraOffset: [1.4, 10.6, 14.8],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/galaxy_zone/alien_planet.png',
    sceneRoute: 'playable:galaxy_zone:alien_planet',
  },
  {
    id: 'crystal_planet',
    index: 4,
    name: 'Crystal Planet',
    category: 'Luminous Mineral World',
    tagline: 'Giant Glowing Cyan & Violet Crystal Mountains & Reflective Valleys',
    description:
      'A breathtaking planet crowned by enormous natural cyan and violet crystal mountains, glowing mineral spires, reflective crystal valleys, and an illuminated orbital landing platform.',
    accentHex: '#84c4ff',
    accentColor: 0x84c4ff,
    position: [15.8, 4.0, -8.8],
    markerOffset: [0.0, 4.8, 0.8],
    cameraOffset: [4.2, 11.2, 15.2],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/galaxy_zone/crystal_planet.png',
    sceneRoute: 'playable:galaxy_zone:crystal_planet',
  },
  {
    id: 'cosmic_observatory',
    index: 5,
    name: 'Cosmic Observatory',
    category: 'Deep-Space Astronomy Hub',
    tagline: 'Twin Observatory Domes, Giant Angled Telescope & Star-Viewing Decks',
    description:
      'A dedicated astronomical observatory perched on a rocky planetoid, featuring twin silver domes, a giant angled deep-space telescope, panoramic windows, and peaceful planet-viewing platforms.',
    accentHex: '#ffd87e',
    accentColor: 0xffd87e,
    position: [16.8, 1.8, -0.2],
    markerOffset: [-0.2, 4.0, 0.8],
    cameraOffset: [4.8, 10.0, 14.2],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/galaxy_zone/cosmic_observatory.png',
    sceneRoute: 'playable:galaxy_zone:cosmic_observatory',
  },
  {
    id: 'nebula_zone',
    index: 6,
    name: 'Nebula Zone',
    category: 'Interstellar Cosmic Cloud',
    tagline: 'Swirling Magenta & Cyan Nebula Clouds, Star Clusters & Ring Platform',
    description:
      'A spectacular cosmic region filled with swirling magenta, violet, and cyan interstellar clouds, radiant star clusters, floating asteroids, and a suspended ring observation platform.',
    accentHex: '#e26eff',
    accentColor: 0xe26eff,
    position: [14.8, 0.8, 8.8],
    markerOffset: [-0.2, 3.6, 0.8],
    cameraOffset: [4.2, 9.8, 13.8],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/galaxy_zone/nebula_zone.png',
    sceneRoute: 'playable:galaxy_zone:nebula_zone',
  },
  {
    id: 'space_research_centre',
    index: 7,
    name: 'Space Research Centre',
    category: 'Futuristic Science Complex',
    tagline: 'Geodesic Research Dome, Comm Towers & Advanced Space Laboratories',
    description:
      'A futuristic scientific research complex featuring a luminous geodesic dome, twin communication towers, experimentation laboratories, space technology displays, and connected research corridors.',
    accentHex: '#66e6ff',
    accentColor: 0x66e6ff,
    position: [5.8, 1.0, 10.6],
    markerOffset: [0.0, 4.0, 0.8],
    cameraOffset: [2.0, 9.8, 14.0],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/galaxy_zone/space_research_centre.png',
    sceneRoute: 'playable:galaxy_zone:space_research_centre',
  },
  {
    id: 'asteroid_station',
    index: 8,
    name: 'Asteroid Station',
    category: 'Orbital Mining & Research Outpost',
    tagline: 'Warm Amber-Lit Outpost, Gantry Crane & Craggy Asteroid Walkways',
    description:
      'A rugged space facility anchored into a massive craggy asteroid formation, featuring warm amber-lit mining and research structures, metallic walkways, docking platforms, and distant planetary views.',
    accentHex: '#ffad52',
    accentColor: 0xffad52,
    position: [-7.2, 1.0, 10.8],
    markerOffset: [0.0, 3.8, 0.8],
    cameraOffset: [-2.2, 9.6, 13.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/galaxy_zone/asteroid_station.png',
    sceneRoute: 'playable:galaxy_zone:asteroid_station',
  },
  {
    id: 'interplanetary_dock',
    index: 9,
    name: 'Interplanetary Dock',
    category: 'Spacecraft Transportation Hub',
    tagline: 'Multi-Berth Docking Piers, Control Tower & Parked Spacecraft',
    description:
      'A major interplanetary transportation and docking destination featuring extended spacecraft piers, parked vessels, passenger transfer terminals, and a tall orbital navigation tower.',
    accentHex: '#7ad8ff',
    accentColor: 0x7ad8ff,
    position: [-16.2, 1.2, 4.8],
    markerOffset: [0.2, 3.8, 0.8],
    cameraOffset: [-4.4, 9.8, 14.0],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/galaxy_zone/interplanetary_dock.png',
    sceneRoute: 'playable:galaxy_zone:interplanetary_dock',
  },
  {
    id: 'galactic_viewpoint',
    index: 10,
    name: 'Galactic Viewpoint',
    category: 'Panoramic Cosmic Overlook',
    tagline: 'Elevated Glass & Gold Observation Deck Overlooking a Spiral Galaxy',
    description:
      'A serene elevated circular glass-and-gold observation deck offering a breathtaking panoramic view of a swirling spiral galaxy, star-filled deep space, and glowing cosmic nebulae.',
    accentHex: '#ffcf74',
    accentColor: 0xffcf74,
    position: [-16.6, 2.6, -2.8],
    markerOffset: [0.2, 3.8, 0.8],
    cameraOffset: [-4.6, 10.2, 14.0],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/galaxy_zone/galactic_viewpoint.png',
    sceneRoute: 'playable:galaxy_zone:galactic_viewpoint',
  },
];

export const GALAXY_ZONE_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  GALAXY_ZONE_SUBLOCATIONS.map((s) => [s.id, s])
);

export const GALAXY_ZONE_CONFIG: WorldMapConfig = {
  worldId: 'galaxy_zone',
  name: 'Galaxy Zone',
  subtitle: 'A UNIVERSE BEYOND IMAGINATION',
  poeticQuote: '“New Worlds · New Discoveries · A Brighter Tomorrow”',
  approvedMapImage: 'assets/explore/galaxy_zone_map_ref.png',
  accentHex: '#b983ff',
  sublocations: GALAXY_ZONE_SUBLOCATIONS,
};
