import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 12: STARLIGHT BEACH — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Starlight Beach geographical map reference (assets/explore/starlight_beach_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above Starlight Ocean & Lagoon water level (water = 0)
 */
export interface StarlightBeachFutureInteraction {
  sublocationId: string;
  plannedActivities: string[];
  companionSupported: boolean;
}

export const STARLIGHT_BEACH_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'beach_arrival_point',
    index: 1,
    name: 'Beach Arrival Point',
    category: 'Coastal Arrival Gateway',
    tagline: 'Thatched Timber Archway, Lantern Road & Palm Approach',
    description:
      'The welcoming main entrance to Starlight Beach along the palm-lined coastal road, framed by a grand wooden thatched archway, warm stone lanterns, and stone steps leading toward the shore and hillside gardens.',
    accentHex: '#ffd47e',
    accentColor: 0xffd47e,
    position: [-14.8, 1.55, 12.2],
    markerOffset: [0, 3.0, 1.0],
    cameraOffset: [-2.4, 8.8, 12.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/starlight_beach/beach_arrival_point.png',
    sceneRoute: 'playable:starlight_beach:beach_arrival_point',
  },
  {
    id: 'moonlit_shore',
    index: 2,
    name: 'Moonlit Shore',
    category: 'Bioluminescent Crescent Beach',
    tagline: 'Glowing Turquoise Waves, Soft Sand & Moonlit Reflections',
    description:
      'A serene crescent shoreline bathed in silver moonlight, where gentle bioluminescent turquoise waves shimmer along the sand beside beach umbrellas, wooden loungers, and glowing coastal lanterns.',
    accentHex: '#46f5ea',
    accentColor: 0x46f5ea,
    position: [-1.6, 0.55, 3.8],
    markerOffset: [0, 2.5, 0.8],
    cameraOffset: [1.0, 8.6, 12.8],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/starlight_beach/moonlit_shore.png',
    sceneRoute: 'playable:starlight_beach:moonlit_shore',
  },
  {
    id: 'luxury_beach_cabanas',
    index: 3,
    name: 'Luxury Beach Cabanas',
    category: 'Oceanfront Private Suites',
    tagline: 'Thatched Cabanas, Draped Curtains & Warm Lantern Glow',
    description:
      'A row of luxury open-air thatched beach cabanas perched along the upper sandy terrace, offering plush cushioned seating, breezy curtains, palm shade, and tranquil nighttime ocean views.',
    accentHex: '#ffcf76',
    accentColor: 0xffcf76,
    position: [-3.6, 2.15, -6.4],
    markerOffset: [0, 3.2, 0.9],
    cameraOffset: [0.8, 9.0, 13.0],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/starlight_beach/luxury_beach_cabanas.png',
    sceneRoute: 'playable:starlight_beach:luxury_beach_cabanas',
  },
  {
    id: 'lantern_pier',
    index: 4,
    name: 'Lantern Pier',
    category: 'Illuminated Ocean Pier',
    tagline: 'Warm Lantern Posts, Overwater Gazebo & Starlit Sea',
    description:
      'A picturesque wooden pier stretching far out over the calm moonlit ocean, lined with warmly glowing lanterns and crowned at its tip by an inviting thatched overwater gazebo.',
    accentHex: '#ffbe62',
    accentColor: 0xffbe62,
    position: [19.2, 1.15, -3.4],
    markerOffset: [0.3, 3.1, 0.8],
    cameraOffset: [4.2, 8.8, 13.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/starlight_beach/lantern_pier.png',
    sceneRoute: 'playable:starlight_beach:lantern_pier',
  },
  {
    id: 'ocean_boardwalk',
    index: 5,
    name: 'Ocean Boardwalk',
    category: 'Coastal Timber Promenade',
    tagline: 'Curved Seaside Walkway, String Lights & Panoramic Views',
    description:
      'A continuous elevated wooden boardwalk curving gracefully along the coastline, illuminated by decorative string lights and connecting the luxury cabanas, hillside paths, and beachside restaurant.',
    accentHex: '#ffd98e',
    accentColor: 0xffd98e,
    position: [0.4, 1.65, -2.2],
    markerOffset: [0, 2.8, 0.8],
    cameraOffset: [1.4, 8.5, 12.2],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/starlight_beach/ocean_boardwalk.png',
    sceneRoute: 'playable:starlight_beach:ocean_boardwalk',
  },
  {
    id: 'palm_tree_lounge',
    index: 6,
    name: 'Palm Tree Lounge',
    category: 'Tropical Pavilion Lounge',
    tagline: 'Circular Thatched Pavilion, Cozy Seating & Swaying Palms',
    description:
      'A relaxed beachside lounge nestled beneath swaying palms, centered around a circular thatched pavilion glowing with warm lights, cushioned daybeds, and breezy coastal ambience.',
    accentHex: '#7ef2c8',
    accentColor: 0x7ef2c8,
    position: [-15.4, 2.15, 3.6],
    markerOffset: [-0.2, 3.2, 0.8],
    cameraOffset: [-3.6, 8.8, 12.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/starlight_beach/palm_tree_lounge.png',
    sceneRoute: 'playable:starlight_beach:palm_tree_lounge',
  },
  {
    id: 'hammock_garden',
    index: 7,
    name: 'Hammock Garden',
    category: 'Hillside Relaxation Grove',
    tagline: 'Woven Hammocks, Overhead Fairy Lights & Tropical Blooms',
    description:
      'A peaceful terraced garden tucked into the western hillside where woven hammocks sway between tall palm trees under canopies of soft golden fairy lights and fragrant tropical blossoms.',
    accentHex: '#ffa8d8',
    accentColor: 0xffa8d8,
    position: [-14.2, 3.15, -3.2],
    markerOffset: [-0.2, 3.2, 0.8],
    cameraOffset: [-3.6, 9.0, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/starlight_beach/hammock_garden.png',
    sceneRoute: 'playable:starlight_beach:hammock_garden',
  },
  {
    id: 'beachside_restaurant',
    index: 8,
    name: 'Beachside Restaurant',
    category: 'Oceanfront Dining Pavilion',
    tagline: 'Candlelit Terrace Tables, Thatched Roof & Starlit Ocean Views',
    description:
      'An elevated open-air beachside restaurant perched above the shoreline and lagoon, featuring warm timber decks, candlelit dining tables, tropical hospitality, and sweeping ocean vistas.',
    accentHex: '#ffc46e',
    accentColor: 0xffc46e,
    position: [9.8, 2.55, -2.4],
    markerOffset: [0.2, 3.8, 0.9],
    cameraOffset: [3.2, 9.4, 13.4],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/starlight_beach/beachside_restaurant.png',
    sceneRoute: 'playable:starlight_beach:beachside_restaurant',
  },
  {
    id: 'sunset_viewing_deck',
    index: 9,
    name: 'Sunset Viewing Deck',
    category: 'Elevated Cliffside Belvedere',
    tagline: 'Hillside Wooden Gazebo, Stone Steps & Full-Bay Panorama',
    description:
      'An elevated two-tier wooden viewing deck perched high on the north-western rocky cliff beside cascading waterfalls, offering breathtaking views of the twilight horizon, full moon, and glowing bay below.',
    accentHex: '#ff9e7c',
    accentColor: 0xff9e7c,
    position: [-16.2, 5.4, -11.4],
    markerOffset: [-0.3, 4.1, 0.9],
    cameraOffset: [-4.4, 10.6, 14.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/starlight_beach/sunset_viewing_deck.png',
    sceneRoute: 'playable:starlight_beach:sunset_viewing_deck',
  },
  {
    id: 'bioluminescent_lagoon',
    index: 10,
    name: 'Bioluminescent Lagoon',
    category: 'Glowing Aquatic Sanctuary',
    tagline: 'Luminous Cyan Water, Arched Timber Bridge & Starlight Sparkles',
    description:
      'A magical secluded lagoon glowing with shimmering bioluminescent cyan light, crossed by a lantern-lit arched wooden bridge, fed by rocky waterfalls, and framed by an intimate waterside gazebo.',
    accentHex: '#38f8ff',
    accentColor: 0x38f8ff,
    position: [12.6, 0.25, 8.4],
    markerOffset: [0.3, 2.8, 0.9],
    cameraOffset: [4.0, 9.0, 13.0],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/starlight_beach/bioluminescent_lagoon.png',
    sceneRoute: 'playable:starlight_beach:bioluminescent_lagoon',
  },
];

export const STARLIGHT_BEACH_FUTURE_INTERACTIONS: StarlightBeachFutureInteraction[] = [
  {
    sublocationId: 'beach_arrival_point',
    plannedActivities: ['Arriving at Starlight Beach', 'Walking coastal welcome paths', 'Photo spot at entrance arch'],
    companionSupported: true,
  },
  {
    sublocationId: 'moonlit_shore',
    plannedActivities: ['Walking along the Moonlit Shore', 'Watching bioluminescent waves', 'Relaxing on beach loungers'],
    companionSupported: true,
  },
  {
    sublocationId: 'luxury_beach_cabanas',
    plannedActivities: ['Sitting inside the beach cabanas', 'Private seaside relaxation', 'Companion conversations'],
    companionSupported: true,
  },
  {
    sublocationId: 'lantern_pier',
    plannedActivities: ['Walking along Lantern Pier', 'Stargazing from the pier gazebo', 'Releasing sky lanterns'],
    companionSupported: true,
  },
  {
    sublocationId: 'ocean_boardwalk',
    plannedActivities: ['Strolling the Ocean Boardwalk', 'Evening seaside photography', 'Scenic coastal walk'],
    companionSupported: true,
  },
  {
    sublocationId: 'palm_tree_lounge',
    plannedActivities: ['Sitting and relaxing in the Palm Tree Lounge', 'Refreshing coastal drinks', 'Companion hangout'],
    companionSupported: true,
  },
  {
    sublocationId: 'hammock_garden',
    plannedActivities: ['Using the hammocks in the Hammock Garden', 'Listening to ocean breezes', 'Fairy-light relaxation'],
    companionSupported: true,
  },
  {
    sublocationId: 'beachside_restaurant',
    plannedActivities: ['Ordering food and sitting at the Beachside Restaurant', 'Candlelit oceanfront dining', 'Companion dinner'],
    companionSupported: true,
  },
  {
    sublocationId: 'sunset_viewing_deck',
    plannedActivities: ['Watching the sunset from the viewing deck', 'Panoramic bay photography', 'Moonrise viewing'],
    companionSupported: true,
  },
  {
    sublocationId: 'bioluminescent_lagoon',
    plannedActivities: ['Exploring the Bioluminescent Lagoon', 'Crossing the lantern bridge', 'Watching glowing aquatic sparkles'],
    companionSupported: true,
  },
];

export const STARLIGHT_BEACH_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  STARLIGHT_BEACH_SUBLOCATIONS.map((s) => [s.id, s])
);

export const STARLIGHT_BEACH_CONFIG: WorldMapConfig = {
  worldId: 'starlight_beach',
  name: 'Starlight Beach',
  subtitle: 'MOONLIT WAVES · BRIGHTER DAYS',
  poeticQuote: '“Where Waves Glow and Dreams Flow”',
  approvedMapImage: 'assets/explore/starlight_beach_map_ref.png',
  accentHex: '#46f0e4',
  sublocations: STARLIGHT_BEACH_SUBLOCATIONS,
};
