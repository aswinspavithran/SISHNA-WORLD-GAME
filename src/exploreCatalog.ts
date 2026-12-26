import { PARADISE_ISLAND_CONFIG, PARADISE_ISLAND_SUBLOCATIONS } from './worlds/paradiseIslandData';
import { DREAM_CARNIVAL_CONFIG, DREAM_CARNIVAL_SUBLOCATIONS } from './worlds/dreamCarnivalData';
import { NEON_CITY_CONFIG, NEON_CITY_SUBLOCATIONS } from './worlds/neonCityData';
import { MYSTERY_FOREST_CONFIG, MYSTERY_FOREST_SUBLOCATIONS } from './worlds/mysteryForestData';
import { ICE_LAND_CONFIG, ICE_LAND_SUBLOCATIONS } from './worlds/iceLandData';
import { UNDERWATER_WORLD_CONFIG, UNDERWATER_WORLD_SUBLOCATIONS } from './worlds/underwaterWorldData';
import { GALAXY_ZONE_CONFIG, GALAXY_ZONE_SUBLOCATIONS } from './worlds/galaxyZoneData';
import { SISHNAS_MANSION_CONFIG, SISHNAS_MANSION_SUBLOCATIONS } from './worlds/sishnasMansionData';
import {
  ASWINS_SPECIAL_SURPRISE_CONFIG,
  ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS,
} from './worlds/aswinsSpecialSurpriseData';
import {
  MOONLIT_CASTLE_CONFIG,
  MOONLIT_CASTLE_SUBLOCATIONS,
} from './worlds/moonlitCastleData';
import {
  ROYAL_GARDEN_CONFIG,
  ROYAL_GARDEN_SUBLOCATIONS,
} from './worlds/royalGardenData';
import {
  STARLIGHT_BEACH_CONFIG,
  STARLIGHT_BEACH_SUBLOCATIONS,
} from './worlds/starlightBeachData';
import {
  GRAND_NIGHT_BAZAAR_CONFIG,
  GRAND_NIGHT_BAZAAR_SUBLOCATIONS,
} from './worlds/grandNightBazaarData';

export type ExploreWorldCategory = 'all' | 'nature' | 'fantasy' | 'city' | 'royal' | 'special';

export interface ExploreSublocationRef {
  id: string;
  name: string;
  previewImage: string | null;
  sceneRoute: string | null;
}

export interface ExploreWorldDef {
  index: number;
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: Exclude<ExploreWorldCategory, 'all'>;
  categoryLabel: string;
  accentHex: string;
  accentColor: number;
  /** 3D position [x, y, z] in the Explore Universe archipelago */
  position: [number, number, number];
  /** Island radius for hit detection & selection ring */
  radius: number;
  /** World-space offset for the floating numbered pill label */
  labelOffset: [number, number, number];
  /** Camera focus offset [dx, dy, dz] from island center when selected */
  cameraOffset: [number, number, number];
  /** Explore Page 1 miniature portal preview artwork */
  portalPreviewImage: string;
  /** Stage 2 slot: Official approved geographical world map image */
  approvedMapImage: string | null;
  /** Stage 3 slot: Sublocations inside the world map */
  sublocations: ExploreSublocationRef[];
  /** Stage 4/5 navigation route key */
  navigationDestination: string;
}

export const EXPLORE_CATEGORIES: Array<{ id: ExploreWorldCategory; label: string }> = [
  { id: 'all', label: 'All 13 Worlds' },
  { id: 'nature', label: 'Nature & Sea' },
  { id: 'fantasy', label: 'Fantasy & Magic' },
  { id: 'royal', label: 'Royal & Heritage' },
  { id: 'city', label: 'Modern & Wonder' },
  { id: 'special', label: 'Personal Realms' },
];

export const EXPLORE_WORLDS: ExploreWorldDef[] = [
  {
    index: 1,
    id: 'paradise_island',
    name: 'Paradise Island',
    tagline: 'Tropical Dreams • Endless Moments',
    description:
      'A sun-kissed tropical island sanctuary featuring Crystal Beach, Palm Tree Resort, Waterfall Valley, Hidden Lagoon, Island Arrival Harbour, and Sunset Pier.',
    category: 'nature',
    categoryLabel: 'Tropical Sanctuary · 10 Places',
    accentHex: '#3ce6d4',
    accentColor: 0x3ce6d4,
    position: [-23.5, 0.2, 1.8],
    radius: 5.4,
    labelOffset: [0, 3.8, 1.2],
    cameraOffset: [2.5, 11.5, 15.5],
    portalPreviewImage: PARADISE_ISLAND_CONFIG.approvedMapImage,
    approvedMapImage: PARADISE_ISLAND_CONFIG.approvedMapImage,
    sublocations: PARADISE_ISLAND_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:paradise_island',
  },
  {
    index: 2,
    id: 'dream_carnival',
    name: 'Dream Carnival',
    tagline: 'Where Imagination Comes to Life',
    description:
      'A dazzling twilight fairground featuring Grand Carnival Entrance, Ferris Wheel Plaza, Roller Coaster Zone, Carousel Garden, Festival Stage, Fun Games Arena, and Fireworks Viewpoint.',
    category: 'city',
    categoryLabel: 'Festival Wonder · 10 Places',
    accentHex: '#ff7eb6',
    accentColor: 0xff7eb6,
    position: [-12.2, 0.25, 9.2],
    radius: 5.2,
    labelOffset: [0, 4.8, 1.0],
    cameraOffset: [2.5, 11.2, 15.0],
    portalPreviewImage: DREAM_CARNIVAL_CONFIG.approvedMapImage,
    approvedMapImage: DREAM_CARNIVAL_CONFIG.approvedMapImage,
    sublocations: DREAM_CARNIVAL_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:dream_carnival',
  },
  {
    index: 3,
    id: 'neon_city',
    name: 'Neon City',
    tagline: 'Technology • People • Infinite Possibilities',
    description:
      'A vibrant futuristic metropolis featuring Neon Downtown, Shopping District, Residential Tower Zone, Racing Circuit, Rooftop Lounge, Futuristic Park, Vehicle Garage, Night Street, Entertainment Plaza, and Skybridge District.',
    category: 'city',
    categoryLabel: 'Futuristic Metropolis · 10 Places',
    accentHex: '#5ce1ff',
    accentColor: 0x5ce1ff,
    position: [-15.2, 0.35, -7.8],
    radius: 5.0,
    labelOffset: [0, 6.2, 0.8],
    cameraOffset: [3.0, 12.0, 15.5],
    portalPreviewImage: NEON_CITY_CONFIG.approvedMapImage,
    approvedMapImage: NEON_CITY_CONFIG.approvedMapImage,
    sublocations: NEON_CITY_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:neon_city',
  },
  {
    index: 4,
    id: 'mystery_forest',
    name: 'Mystery Forest',
    tagline: 'A Realm of Nature, Magic and Hidden Wonders',
    description:
      'An enchanted woodland realm featuring Forest Entrance, Ancient Tree Sanctuary, Glowing Flower Garden, Hidden Waterfall, Wooden Cottage Village, Crystal Lake, Enchanted Bridge, Mushroom Valley, Secret Cave, and Forest Viewpoint.',
    category: 'fantasy',
    categoryLabel: 'Enchanted Realm · 10 Places',
    accentHex: '#56f2a8',
    accentColor: 0x56f2a8,
    position: [-4.6, 0.4, -4.4],
    radius: 4.8,
    labelOffset: [0, 4.6, 0.8],
    cameraOffset: [2.0, 10.8, 14.5],
    portalPreviewImage: MYSTERY_FOREST_CONFIG.approvedMapImage,
    approvedMapImage: MYSTERY_FOREST_CONFIG.approvedMapImage,
    sublocations: MYSTERY_FOREST_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:mystery_forest',
  },
  {
    index: 5,
    id: 'ice_land',
    name: 'Ice Land',
    tagline: 'A Kingdom Carved in Snow, a World of Wonder',
    description:
      'A magical frozen kingdom featuring Snowfall Arrival Village, Ice Castle, Frozen Lake, Crystal Ice Palace, Snow Mountain Trail, Ice Sculpture Garden, Snow Village, Glacier Bridge, Frozen Waterfall, and Northern Lights Viewpoint.',
    category: 'fantasy',
    categoryLabel: 'Frozen Kingdom · 10 Places',
    accentHex: '#7ce4ff',
    accentColor: 0x7ce4ff,
    position: [-17.5, 0.7, -17.5],
    radius: 5.4,
    labelOffset: [0, 6.6, 0.6],
    cameraOffset: [3.2, 12.8, 16.5],
    portalPreviewImage: ICE_LAND_CONFIG.approvedMapImage,
    approvedMapImage: ICE_LAND_CONFIG.approvedMapImage,
    sublocations: ICE_LAND_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:ice_land',
  },
  {
    index: 6,
    id: 'underwater_world',
    name: 'Underwater World',
    tagline: 'Dive Into a Brighter Tomorrow',
    description:
      'A luminous aquatic realm featuring Underwater Arrival Station, Coral Kingdom, Underwater City, Pearl Palace, Marine Life Sanctuary, Deep Ocean Zone, Submarine Station, Coral Garden, Sunken Ruins, and Ocean Observatory.',
    category: 'nature',
    categoryLabel: 'Aquatic Sanctuary · 10 Places',
    accentHex: '#38d6ff',
    accentColor: 0x38d6ff,
    position: [-24.0, -0.15, 14.2],
    radius: 5.2,
    labelOffset: [0, 3.6, 1.0],
    cameraOffset: [3.0, 10.5, 14.8],
    portalPreviewImage: UNDERWATER_WORLD_CONFIG.approvedMapImage,
    approvedMapImage: UNDERWATER_WORLD_CONFIG.approvedMapImage,
    sublocations: UNDERWATER_WORLD_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:underwater_world',
  },
  {
    index: 7,
    id: 'galaxy_zone',
    name: 'Galaxy Zone',
    tagline: 'A Universe Beyond Imagination',
    description:
      'Travel beyond Earth and discover a mysterious galaxy filled with extraordinary planets, futuristic space stations, cosmic landscapes and exciting interplanetary adventures.',
    category: 'fantasy',
    categoryLabel: 'Cosmic Frontier · 10 Places',
    accentHex: '#b983ff',
    accentColor: 0xb983ff,
    position: [-2.4, 5.4, -17.8],
    radius: 4.8,
    labelOffset: [0, 5.6, 0.4],
    cameraOffset: [2.0, 9.8, 16.0],
    portalPreviewImage: GALAXY_ZONE_CONFIG.approvedMapImage,
    approvedMapImage: GALAXY_ZONE_CONFIG.approvedMapImage,
    sublocations: GALAXY_ZONE_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:galaxy_zone',
  },
  {
    index: 8,
    id: 'sishnas_mansion',
    name: "Sishna's Mansion",
    tagline: 'A Home of Beautiful Moments',
    description:
      "Welcome to Sishna's private mansion — a beautiful personal home surrounded by gardens, relaxing outdoor spaces and special places to enjoy everyday life.",
    category: 'special',
    categoryLabel: 'Personal Sanctuary · 10 Places',
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [-2.2, 0.25, 16.2],
    radius: 5.0,
    labelOffset: [0, 4.0, 1.0],
    cameraOffset: [2.2, 10.4, 14.2],
    portalPreviewImage: SISHNAS_MANSION_CONFIG.approvedMapImage,
    approvedMapImage: SISHNAS_MANSION_CONFIG.approvedMapImage,
    sublocations: SISHNAS_MANSION_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:sishnas_mansion',
  },
  {
    index: 9,
    id: 'aswins_special_surprise',
    name: "Aswin's Special Surprise",
    tagline: 'A Cherished Island, One Memorable World',
    description:
      'A special journey through meaningful places, engineering memories, robotics experiences and a favourite cafe.',
    category: 'special',
    categoryLabel: 'Cherished Memories · 4 Places',
    accentHex: '#f5c76b',
    accentColor: 0xf5c76b,
    position: [6.8, 0.35, 5.2],
    radius: 6.4,
    labelOffset: [0, 4.6, 0.8],
    cameraOffset: [2.5, 12.2, 16.5],
    portalPreviewImage: ASWINS_SPECIAL_SURPRISE_CONFIG.approvedMapImage,
    approvedMapImage: ASWINS_SPECIAL_SURPRISE_CONFIG.approvedMapImage,
    sublocations: ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:aswins_special_surprise',
  },
  {
    index: 10,
    id: 'moonlit_castle',
    name: 'Moonlit Castle',
    tagline: 'A Kingdom Where Dreams Shine Brighter at Night',
    description:
      'Discover a magical royal kingdom beneath the moonlight, featuring an illuminated castle, beautiful gardens, sparkling waterfalls and unforgettable nighttime experiences.',
    category: 'royal',
    categoryLabel: 'Royal Fantasy · 10 Places',
    accentHex: '#9cb8ff',
    accentColor: 0x9cb8ff,
    position: [13.5, 2.0, -15.5],
    radius: 5.6,
    labelOffset: [0, 7.2, 0.6],
    cameraOffset: [-2.0, 12.5, 17.0],
    portalPreviewImage: MOONLIT_CASTLE_CONFIG.approvedMapImage,
    approvedMapImage: MOONLIT_CASTLE_CONFIG.approvedMapImage,
    sublocations: MOONLIT_CASTLE_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:moonlit_castle',
  },
  {
    index: 11,
    id: 'royal_garden',
    name: 'Royal Garden',
    tagline: 'A Kingdom of Nature and Elegance',
    description:
      'Explore a magnificent royal garden filled with beautiful flowers, elegant palace architecture, sparkling fountains, peaceful lakes and scenic garden pathways.',
    category: 'royal',
    categoryLabel: 'Palace Gardens · 10 Places',
    accentHex: '#ff96d2',
    accentColor: 0xff96d2,
    position: [13.2, 0.35, -3.6],
    radius: 5.2,
    labelOffset: [0, 4.8, 0.8],
    cameraOffset: [-2.2, 11.2, 15.0],
    portalPreviewImage: ROYAL_GARDEN_CONFIG.approvedMapImage,
    approvedMapImage: ROYAL_GARDEN_CONFIG.approvedMapImage,
    sublocations: ROYAL_GARDEN_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:royal_garden',
  },
  {
    index: 12,
    id: 'starlight_beach',
    name: 'Starlight Beach',
    tagline: 'Moonlit Waves • Brighter Days',
    description:
      'A tropical night beach with glowing turquoise bioluminescent waves, lantern-lit piers, luxury cabanas, and starlit ocean views.',
    category: 'nature',
    categoryLabel: 'Starlit Coast · 10 Places',
    accentHex: '#46f0e4',
    accentColor: 0x46f0e4,
    position: [18.8, 0.2, 14.2],
    radius: 5.0,
    labelOffset: [0, 3.8, 1.0],
    cameraOffset: [-2.8, 10.5, 14.5],
    portalPreviewImage: STARLIGHT_BEACH_CONFIG.approvedMapImage,
    approvedMapImage: STARLIGHT_BEACH_CONFIG.approvedMapImage,
    sublocations: STARLIGHT_BEACH_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:starlight_beach',
  },
  {
    index: 13,
    id: 'grand_night_bazaar',
    name: 'Grand Night Bazaar',
    tagline: 'Shop • Explore • Experience • Together',
    description:
      'A bustling traditional royal night market of warm sandstone domes, glowing hanging lanterns, colourful silk-draped stalls, ornate fountains, and festive harbour views.',
    category: 'royal',
    categoryLabel: 'Royal Night Market · 10 Places',
    accentHex: '#ffae4c',
    accentColor: 0xffae4c,
    position: [24.2, 0.4, 2.0],
    radius: 5.2,
    labelOffset: [0, 4.8, 0.8],
    cameraOffset: [-3.2, 11.5, 15.5],
    portalPreviewImage: 'assets/explore/grand_bazaar.png',
    approvedMapImage: GRAND_NIGHT_BAZAAR_CONFIG.approvedMapImage,
    sublocations: GRAND_NIGHT_BAZAAR_SUBLOCATIONS.map((s) => ({
      id: s.id,
      name: s.name,
      previewImage: s.previewImage,
      sceneRoute: s.sceneRoute,
    })),
    navigationDestination: 'world_map:grand_night_bazaar',
  },
];

export const EXPLORE_WORLD_BY_ID = new Map<string, ExploreWorldDef>(
  EXPLORE_WORLDS.map((w) => [w.id, w])
);

export const UNIVERSE_OVERVIEW_INFO = {
  title: 'The Heart of Sishna-World',
  subtitle: 'Central Astral Crystal · 13 Connected Realms',
  description:
    'The Astral Core links all 13 floating realms through golden light-bridges across the Starlight Sea. Select any glowing island or numbered destination marker to preview it and open its dedicated World Map.',
  stats: [
    { label: 'Main Worlds', value: '13' },
    { label: 'Realm Categories', value: '5' },
    { label: 'Light Bridges', value: '14' },
    { label: 'Universe Status', value: 'Alive' },
  ],
};
