import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * Future Underwater Gameplay Readiness Hooks (Batch 6 modular architecture)
 * Structured so Stage 3–5 playable sublocations can plug in underwater locomotion,
 * submarine boarding, oxygen gear, marine-life interactions, and companion rules
 * without rebuilding the world map.
 */
export interface UnderwaterGameplayHooks {
  locomotionModes: readonly ('underwater_walk' | 'underwater_swim' | 'submarine_cruise')[];
  cameraBehavior: {
    buoyancySmoothing: number;
    underwaterFogDensity: number;
    causticOverlayEnabled: boolean;
  };
  equipmentDefaults: {
    oxygenHelmetAvailable: boolean;
    autoEquipOutsideDomes: boolean;
    companionGearSync: boolean;
  };
  companionRule: 'sishna_controlled';
  submarineDockSublocationId: string;
  marineInteractionSublocationIds: readonly string[];
}

export const UNDERWATER_GAMEPLAY_HOOKS: UnderwaterGameplayHooks = {
  locomotionModes: ['underwater_walk', 'underwater_swim', 'submarine_cruise'],
  cameraBehavior: {
    buoyancySmoothing: 0.08,
    underwaterFogDensity: 0.0045,
    causticOverlayEnabled: true,
  },
  equipmentDefaults: {
    oxygenHelmetAvailable: true,
    autoEquipOutsideDomes: true,
    companionGearSync: true,
  },
  companionRule: 'sishna_controlled',
  submarineDockSublocationId: 'submarine_station',
  marineInteractionSublocationIds: ['marine_life_sanctuary', 'coral_kingdom', 'coral_garden', 'deep_ocean_zone'],
};

/**
 * BATCH 6: UNDERWATER WORLD — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Underwater World geographical map reference (assets/explore/underwater_world_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above the seafloor basin (~ 0.0 .. 6.0)
 */
export const UNDERWATER_WORLD_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'underwater_arrival_station',
    index: 1,
    name: 'Underwater Arrival Station',
    category: 'Crystal Dome Entry Hub',
    tagline: 'Grand Geodesic Glass Dome, Illuminated Welcome Arch & Arrival Canal',
    description:
      'The main underwater arrival and exploration station, featuring a protected transparent geodesic dome, illuminated welcome archway, observation pods, and docking channels for arriving submarines.',
    accentHex: '#4ef2ff',
    accentColor: 0x4ef2ff,
    position: [-15.4, 2.2, 5.4],
    markerOffset: [-0.2, 4.4, 1.2],
    cameraOffset: [-4.0, 9.6, 13.8],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/underwater_world/underwater_arrival_station.png',
    sceneRoute: 'playable:underwater_world:underwater_arrival_station',
  },
  {
    id: 'coral_kingdom',
    index: 2,
    name: 'Coral Kingdom',
    category: 'Vibrant Reef Citadel',
    tagline: 'Colourful Coral Spires, Reef Palaces & Tropical Marine Life',
    description:
      'A beautiful underwater region filled with colourful coral reefs, ornate coral-sculpted spires, tropical fish schools, and diverse marine life glowing along the northwestern ridge.',
    accentHex: '#ff7ec4',
    accentColor: 0xff7ec4,
    position: [-13.8, 4.6, -9.8],
    markerOffset: [-0.2, 4.2, 0.8],
    cameraOffset: [-4.2, 10.6, 14.4],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/underwater_world/coral_kingdom.png',
    sceneRoute: 'playable:underwater_world:coral_kingdom',
  },
  {
    id: 'underwater_city',
    index: 3,
    name: 'Underwater City',
    category: 'Domed Aquatic Metropolis',
    tagline: 'Interconnected Crystal Domes, Glowing Towers & Glass Tunnels',
    description:
      'A distinctive underwater settlement with illuminated buildings, transparent geodesic structures, golden interior promenades, and connected glass tube pathways.',
    accentHex: '#62e0ff',
    accentColor: 0x62e0ff,
    position: [-6.8, 3.0, -1.8],
    markerOffset: [0.0, 4.2, 0.8],
    cameraOffset: [-1.8, 10.2, 14.2],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/underwater_world/underwater_city.png',
    sceneRoute: 'playable:underwater_world:underwater_city',
  },
  {
    id: 'pearl_palace',
    index: 4,
    name: 'Pearl Palace',
    category: 'Royal Pearlescent Citadel',
    tagline: 'Radiant Giant Pearl Dome, Grand Spires & Cascading Reef Falls',
    description:
      'An elegant underwater palace with pearl-inspired architecture, glowing iridescent decorations, grand arched entrances, and shimmering waterfalls cascading into the central lagoon.',
    accentHex: '#ffe9b8',
    accentColor: 0xffe9b8,
    position: [0.2, 5.2, -10.2],
    markerOffset: [0.0, 5.5, 1.0],
    cameraOffset: [0.6, 11.6, 16.0],
    highlightRadius: 6.0,
    previewImage: 'assets/explore/underwater_world/pearl_palace.png',
    sceneRoute: 'playable:underwater_world:pearl_palace',
  },
  {
    id: 'marine_life_sanctuary',
    index: 5,
    name: 'Marine Life Sanctuary',
    category: 'Protected Ocean Reef',
    tagline: 'Gliding Whales, Sea Turtles, Manta Rays & Sunlit Coral Gardens',
    description:
      'A protected marine environment featuring colourful schooling fish, graceful sea turtles, majestic whales, manta rays, and peaceful aquatic creatures swimming beneath golden ocean sunbeams.',
    accentHex: '#46f5d2',
    accentColor: 0x46f5d2,
    position: [12.6, 3.4, -7.8],
    markerOffset: [0.2, 3.8, 0.8],
    cameraOffset: [3.8, 10.4, 14.6],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/underwater_world/marine_life_sanctuary.png',
    sceneRoute: 'playable:underwater_world:marine_life_sanctuary',
  },
  {
    id: 'deep_ocean_zone',
    index: 6,
    name: 'Deep Ocean Zone',
    category: 'Bioluminescent Abyssal Trench',
    tagline: 'Glowing Jellyfish, Abyssal Crags & Mysterious Deep-Sea Life',
    description:
      'A mysterious deeper section of the ocean with dramatic underwater terrain, dark abyssal canyons, pulsing bioluminescent jellyfish, and atmospheric deep-sea lighting.',
    accentHex: '#9478ff',
    accentColor: 0x9478ff,
    position: [19.4, 1.0, -0.4],
    markerOffset: [-0.4, 4.0, 0.6],
    cameraOffset: [5.2, 9.8, 13.8],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/underwater_world/deep_ocean_zone.png',
    sceneRoute: 'playable:underwater_world:deep_ocean_zone',
  },
  {
    id: 'submarine_station',
    index: 7,
    name: 'Submarine Station',
    category: 'Aquatic Vehicle Dock',
    tagline: 'Illuminated Docking Piers, Sleek Submarines & Exploration Terminal',
    description:
      'A dedicated docking and exploration station where the player can inspect and access sleek illuminated underwater vehicles along glowing submarine berths.',
    accentHex: '#ffd16e',
    accentColor: 0xffd16e,
    position: [-6.6, 1.1, 11.4],
    markerOffset: [0.0, 3.2, 0.8],
    cameraOffset: [-2.0, 9.2, 13.4],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/underwater_world/submarine_station.png',
    sceneRoute: 'playable:underwater_world:submarine_station',
  },
  {
    id: 'coral_garden',
    index: 8,
    name: 'Coral Garden',
    category: 'Bioluminescent Reef Park',
    tagline: 'Glowing Coral Trees, Aquatic Plants & Illuminated Tube Walkways',
    description:
      'A decorative underwater garden containing colourful bioluminescent coral formations, giant glowing coral canopies, aquatic plants, and illuminated pathways.',
    accentHex: '#ff6ce0',
    accentColor: 0xff6ce0,
    position: [1.4, 1.8, 6.2],
    markerOffset: [0.0, 3.6, 0.6],
    cameraOffset: [0.6, 9.4, 13.4],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/underwater_world/coral_garden.png',
    sceneRoute: 'playable:underwater_world:coral_garden',
  },
  {
    id: 'sunken_ruins',
    index: 9,
    name: 'Sunken Ruins',
    category: 'Ancient Submerged Temple',
    tagline: 'Weathered Stone Arches, Mossy Columns & Sea-Guardian Statue',
    description:
      'An ancient underwater architectural site with submerged stone temple arches, mossy colonnades, a monumental trident guardian statue, and mysterious historical details.',
    accentHex: '#66d6c4',
    accentColor: 0x66d6c4,
    position: [10.4, 2.2, 1.4],
    markerOffset: [0.2, 4.0, 0.6],
    cameraOffset: [3.2, 9.6, 13.6],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/underwater_world/sunken_ruins.png',
    sceneRoute: 'playable:underwater_world:sunken_ruins',
  },
  {
    id: 'ocean_observatory',
    index: 10,
    name: 'Ocean Observatory',
    category: 'Panoramic Deep-Sea Dome',
    tagline: 'Crystal Viewing Dome, Holographic Ocean Core & Abyssal Overlook',
    description:
      'An underwater observation facility with expansive transparent viewing domes, a luminous holographic ocean-core chamber, and panoramic vistas overlooking marine life and the deep sea.',
    accentHex: '#52e4ff',
    accentColor: 0x52e4ff,
    position: [15.6, 2.1, 10.2],
    markerOffset: [0.0, 4.0, 0.8],
    cameraOffset: [4.2, 9.6, 13.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/underwater_world/ocean_observatory.png',
    sceneRoute: 'playable:underwater_world:ocean_observatory',
  },
];

export const UNDERWATER_WORLD_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  UNDERWATER_WORLD_SUBLOCATIONS.map((s) => [s.id, s])
);

export const UNDERWATER_WORLD_CONFIG: WorldMapConfig = {
  worldId: 'underwater_world',
  name: 'Underwater World',
  subtitle: 'DIVE INTO A BRIGHTER TOMORROW',
  poeticQuote: '“A Deeper World, A Brighter You”',
  approvedMapImage: 'assets/explore/underwater_world_map_ref.png',
  accentHex: '#38d6ff',
  sublocations: UNDERWATER_WORLD_SUBLOCATIONS,
};
