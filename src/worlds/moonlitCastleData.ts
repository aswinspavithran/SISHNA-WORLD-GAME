import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 10: MOONLIT CASTLE — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Moonlit Castle geographical map reference (assets/explore/moonlit_castle_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above river/harbour water level (water = 0)
 */
export interface MoonlitCastleFutureInteraction {
  sublocationId: string;
  plannedActivities: string[];
  companionSupported: boolean;
}

export const MOONLIT_CASTLE_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'royal_castle_entrance',
    index: 1,
    name: 'Royal Castle Entrance',
    category: 'Grand Kingdom Gateway',
    tagline: 'Illuminated Royal Gates, Purple Banners & Lantern Bridge',
    description:
      'The majestic arrival gateway to the Moonlit Castle kingdom, framed by crenellated stone towers, royal violet banners, warm glowing arches, and a lantern-lined approach bridge.',
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [-1.2, 1.85, 11.8],
    markerOffset: [0, 3.2, 1.1],
    cameraOffset: [0.6, 8.8, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/moonlit_castle/royal_castle_entrance.png',
    sceneRoute: 'playable:moonlit_castle:royal_castle_entrance',
  },
  {
    id: 'grand_moonlit_castle',
    index: 2,
    name: 'Grand Moonlit Castle',
    category: 'Central Royal Landmark',
    tagline: 'Illuminated Spires, Grand Windows & Moonlit Battlements',
    description:
      'The magnificent royal castle crowning the central cliffs, glowing with towering sapphire-roofed spires, grand illuminated windows, royal banners, and enchanting silver-gold moonlight.',
    accentHex: '#9cb8ff',
    accentColor: 0x9cb8ff,
    position: [0.6, 5.15, -10.8],
    markerOffset: [0, 6.2, 1.2],
    cameraOffset: [0.8, 11.8, 16.5],
    highlightRadius: 6.2,
    previewImage: 'assets/explore/moonlit_castle/grand_moonlit_castle.png',
    sceneRoute: 'playable:moonlit_castle:grand_moonlit_castle',
  },
  {
    id: 'royal_courtyard',
    index: 3,
    name: 'Royal Courtyard',
    category: 'Palace Gathering Plaza',
    tagline: 'Glowing Central Fountain, Grand Staircase & Royal Terraces',
    description:
      'An elegant open courtyard directly before the castle gates, featuring decorative stone paving, a luminous sapphire fountain, grand ceremonial steps, garden alcoves, and serene seating areas.',
    accentHex: '#7ad8ff',
    accentColor: 0x7ad8ff,
    position: [0.4, 3.45, -4.4],
    markerOffset: [0, 3.3, 0.9],
    cameraOffset: [1.4, 8.8, 12.2],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/moonlit_castle/royal_courtyard.png',
    sceneRoute: 'playable:moonlit_castle:royal_courtyard',
  },
  {
    id: 'waterfall_bridge',
    index: 4,
    name: 'Waterfall Bridge',
    category: 'Scenic River Crossing',
    tagline: 'Arched Stone Spans Above Cascading Moonlit Waterfalls',
    description:
      'A graceful multi-arch stone bridge sweeping across the mist-filled waterfall river, lined with glowing lanterns and offering breathtaking views of the illuminated cascades below.',
    accentHex: '#6ce8ff',
    accentColor: 0x6ce8ff,
    position: [12.6, 3.05, -2.6],
    markerOffset: [0.4, 3.4, 0.8],
    cameraOffset: [4.2, 9.2, 13.0],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/moonlit_castle/waterfall_bridge.png',
    sceneRoute: 'playable:moonlit_castle:waterfall_bridge',
  },
  {
    id: 'moonlight_festival_plaza',
    index: 5,
    name: 'Moonlight Festival Plaza',
    category: 'Nighttime Celebration Square',
    tagline: 'Glowing Canopy Stage, Festival Tents & Floating Lanterns',
    description:
      'A vibrant open celebration plaza glowing with draped fairy lights, ornate festival pavilions, a radiant performance stage, and drifting sky lanterns beneath floating hot-air balloons.',
    accentHex: '#ff96d2',
    accentColor: 0xff96d2,
    position: [-15.4, 2.75, -6.4],
    markerOffset: [-0.3, 3.8, 0.9],
    cameraOffset: [-4.4, 9.6, 13.6],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/moonlit_castle/moonlight_festival_plaza.png',
    sceneRoute: 'playable:moonlit_castle:moonlight_festival_plaza',
  },
  {
    id: 'ferris_wheel_promenade',
    index: 6,
    name: 'Ferris Wheel Promenade',
    category: 'Waterfront Entertainment Walk',
    tagline: 'Illuminated Pink & Gold Ferris Wheel & Scenic Boardwalk',
    description:
      'A romantic waterfront promenade anchored by a towering illuminated rose-and-gold Ferris wheel, bordered by warm-lit timber chalets, glowing lamps, and sweeping views toward the castle.',
    accentHex: '#ff7ec4',
    accentColor: 0xff7ec4,
    position: [-17.6, 1.55, 3.2],
    markerOffset: [-0.4, 5.4, 1.0],
    cameraOffset: [-4.8, 10.6, 14.5],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/moonlit_castle/ferris_wheel_promenade.png',
    sceneRoute: 'playable:moonlit_castle:ferris_wheel_promenade',
  },
  {
    id: 'lantern_garden',
    index: 7,
    name: 'Lantern Garden',
    category: 'Tranquil Illuminated Garden',
    tagline: 'Glowing Gazebos, Blossom Trees & Tranquil Garden Ponds',
    description:
      'A peaceful terraced garden woven with winding lantern-lit pathways, glowing wooden pavilions, shimmering blue ponds, blossoming trees, and quiet benches for moonlit strolls.',
    accentHex: '#ffd478',
    accentColor: 0xffd478,
    position: [-8.4, 2.35, 1.6],
    markerOffset: [-0.2, 3.1, 0.7],
    cameraOffset: [-2.8, 8.6, 12.0],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/moonlit_castle/lantern_garden.png',
    sceneRoute: 'playable:moonlit_castle:lantern_garden',
  },
  {
    id: 'castle_tower_viewpoint',
    index: 8,
    name: 'Castle Tower Viewpoint',
    category: 'Panoramic Moonlit Spire',
    tagline: 'Elevated Observation Tower Directly Beneath the Full Moon',
    description:
      'An elevated royal observation tower perched on the upper-right cliffside beneath the radiant full moon, offering panoramic railings and sweeping vistas across waterfalls, bridges, and spires.',
    accentHex: '#c8b8ff',
    accentColor: 0xc8b8ff,
    position: [11.4, 5.95, -12.4],
    markerOffset: [0.3, 4.8, 0.9],
    cameraOffset: [4.2, 11.2, 14.8],
    highlightRadius: 4.4,
    previewImage: 'assets/explore/moonlit_castle/castle_tower_viewpoint.png',
    sceneRoute: 'playable:moonlit_castle:castle_tower_viewpoint',
  },
  {
    id: 'riverside_walk',
    index: 9,
    name: 'Riverside Walk',
    category: 'Illuminated Embankment',
    tagline: 'Domed Pavilion, Glowing Fountain & Blossom-Lined Riverfront',
    description:
      'A serene walking promenade curving along the moonlit riverfront, featuring a domed royal gazebo, glowing fountain square, blossoming trees, warm lamps, and comfortable benches.',
    accentHex: '#84e4ff',
    accentColor: 0x84e4ff,
    position: [18.6, 1.85, 3.2],
    markerOffset: [0.4, 3.2, 0.8],
    cameraOffset: [5.4, 9.0, 12.6],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/moonlit_castle/riverside_walk.png',
    sceneRoute: 'playable:moonlit_castle:riverside_walk',
  },
  {
    id: 'royal_boat_harbour',
    index: 10,
    name: 'Royal Boat Harbour',
    category: 'Royal Waterfront Dock',
    tagline: 'Illuminated Royal Boats, Timber Piers & Moonlit Reflections',
    description:
      'A picturesque sheltered harbour nestled beside the castle cliffs, complete with wooden docking piers, glowing royal sailboats, a domed harbour pavilion, and shimmering moonlit waters.',
    accentHex: '#ffd984',
    accentColor: 0xffd984,
    position: [9.2, 1.35, 10.6],
    markerOffset: [0.3, 3.0, 0.8],
    cameraOffset: [3.8, 8.6, 12.4],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/moonlit_castle/royal_boat_harbour.png',
    sceneRoute: 'playable:moonlit_castle:royal_boat_harbour',
  },
];

export const MOONLIT_CASTLE_FUTURE_INTERACTIONS: MoonlitCastleFutureInteraction[] = [
  {
    sublocationId: 'grand_moonlit_castle',
    plannedActivities: [
      'Entering the castle',
      'Exploring royal interior rooms',
      'Walking through castle corridors',
      'Accessing balconies and observation areas',
    ],
    companionSupported: true,
  },
  {
    sublocationId: 'royal_courtyard',
    plannedActivities: ['Character interactions', 'Social gatherings', 'Fountain seating'],
    companionSupported: true,
  },
  {
    sublocationId: 'moonlight_festival_plaza',
    plannedActivities: ['Character gatherings', 'Dancing', 'Festival activities', 'Special event interactions'],
    companionSupported: true,
  },
  {
    sublocationId: 'ferris_wheel_promenade',
    plannedActivities: ['Selecting and boarding a Ferris wheel cabin', 'Ride animation', 'Viewing the kingdom from above'],
    companionSupported: true,
  },
  {
    sublocationId: 'lantern_garden',
    plannedActivities: ['Walking through the garden', 'Sitting on benches', 'Peaceful companion interactions'],
    companionSupported: true,
  },
  {
    sublocationId: 'royal_boat_harbour',
    plannedActivities: ['Selecting a boat', 'Boarding a boat', 'Future boat rides'],
    companionSupported: true,
  },
  {
    sublocationId: 'riverside_walk',
    plannedActivities: ['Walking', 'Sitting', 'Scenic observation'],
    companionSupported: true,
  },
  {
    sublocationId: 'castle_tower_viewpoint',
    plannedActivities: ['Panoramic observation', 'Moonlit photography', 'Companion stargazing'],
    companionSupported: true,
  },
];

export const MOONLIT_CASTLE_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  MOONLIT_CASTLE_SUBLOCATIONS.map((s) => [s.id, s])
);

export const MOONLIT_CASTLE_CONFIG: WorldMapConfig = {
  worldId: 'moonlit_castle',
  name: 'Moonlit Castle',
  subtitle: 'A KINGDOM WHERE DREAMS SHINE BRIGHTER AT NIGHT',
  poeticQuote: '“Under the same moon, a more magical you.”',
  approvedMapImage: 'assets/explore/moonlit_castle_map_ref.png',
  accentHex: '#9cb8ff',
  sublocations: MOONLIT_CASTLE_SUBLOCATIONS,
};
