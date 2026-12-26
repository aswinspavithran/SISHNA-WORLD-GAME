import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 1: PARADISE ISLAND — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Paradise Island geographical map reference (assets/explore/paradise_island_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above sea level (sea = 0)
 */
export const PARADISE_ISLAND_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'island_arrival_harbour',
    index: 1,
    name: 'Island Arrival Harbour',
    category: 'Waterfront Marina',
    tagline: 'Wooden Piers, Luxury Yachts & Island Welcome',
    description:
      'The sun-drenched southern gateway to Paradise Island, featuring multi-finger timber piers, bobbing luxury yachts, a breezy welcome pavilion, and crystal turquoise shallows.',
    accentHex: '#42e6d4',
    accentColor: 0x42e6d4,
    position: [-1.2, 0.7, 10.6],
    markerOffset: [0, 2.5, 0.8],
    cameraOffset: [1.5, 9.2, 13.0],
    highlightRadius: 4.4,
    previewImage: 'assets/explore/paradise_island/island_arrival_harbour.png',
    sceneRoute: 'playable:paradise_island:island_arrival_harbour',
  },
  {
    id: 'crystal_beach',
    index: 2,
    name: 'Crystal Beach',
    category: 'Turquoise Crescent Bay',
    tagline: 'Powdery White Sands & Shimmering Shallows',
    description:
      'A sweeping western crescent bay of dazzling white sand and translucent turquoise water, lined with colourful beach umbrellas, timber loungers, and swaying coastal palms.',
    accentHex: '#3ce8f5',
    accentColor: 0x3ce8f5,
    position: [-13.6, 0.75, 1.4],
    markerOffset: [-0.6, 2.6, 0.6],
    cameraOffset: [-4.5, 9.5, 12.2],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/paradise_island/crystal_beach.png',
    sceneRoute: 'playable:paradise_island:crystal_beach',
  },
  {
    id: 'palm_tree_resort',
    index: 3,
    name: 'Palm Tree Resort',
    category: 'Luxury Tropical Sanctuary',
    tagline: 'Lagoon Pools, Thatched Villas & Garden Bridges',
    description:
      'The vibrant heart of the island where luxury tropical timber villas surround a sparkling curved lagoon swimming pool, linked by stone garden walkways and an arched bridge.',
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [-1.8, 1.85, -1.6],
    markerOffset: [0, 3.2, 0.2],
    cameraOffset: [2.2, 10.2, 12.6],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/paradise_island/palm_tree_resort.png',
    sceneRoute: 'playable:paradise_island:palm_tree_resort',
  },
  {
    id: 'waterfall_valley',
    index: 4,
    name: 'Waterfall Valley',
    category: 'Mountain Cascades',
    tagline: 'Triple Cliffside Waterfalls & Misty Bridges',
    description:
      'Towering emerald volcanic peaks in the north where three roaring waterfalls plunge down mossy rock faces into a sunlit turquoise plunge pool crossed by twin wooden bridges.',
    accentHex: '#7ceeff',
    accentColor: 0x7ceeff,
    position: [-0.6, 4.6, -11.4],
    markerOffset: [0.4, 3.8, 1.2],
    cameraOffset: [1.5, 10.0, 14.5],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/paradise_island/waterfall_valley.png',
    sceneRoute: 'playable:paradise_island:waterfall_valley',
  },
  {
    id: 'tropical_forest',
    index: 5,
    name: 'Tropical Forest',
    category: 'Lush Rainforest Canopy',
    tagline: 'Blossoming Jungle Trails & Hidden Clearings',
    description:
      'A verdant northeastern rainforest bursting with towering palms, crimson-and-gold flowering canopies, mossy stone paths, and sunlit woodland clearings.',
    accentHex: '#56e88a',
    accentColor: 0x56e88a,
    position: [9.4, 3.4, -10.2],
    markerOffset: [0, 3.2, 0.5],
    cameraOffset: [3.2, 9.8, 12.8],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/paradise_island/tropical_forest.png',
    sceneRoute: 'playable:paradise_island:tropical_forest',
  },
  {
    id: 'horse_riding_trail',
    index: 6,
    name: 'Horse Riding Trail',
    category: 'Scenic Ridge Path',
    tagline: 'Sunlit Coastal Ridge & Trotting Steeds',
    description:
      'A winding golden dirt trail along the eastern clifftop ridge framed by rustic timber fences and tropical palms, where horses canter overlooking the turquoise sea.',
    accentHex: '#f0b86c',
    accentColor: 0xf0b86c,
    position: [16.8, 2.75, -5.6],
    markerOffset: [0.4, 2.9, 0.4],
    cameraOffset: [5.5, 9.2, 11.8],
    highlightRadius: 4.0,
    previewImage: 'assets/explore/paradise_island/horse_riding_trail.png',
    sceneRoute: 'playable:paradise_island:horse_riding_trail',
  },
  {
    id: 'island_viewpoint',
    index: 7,
    name: 'Island Viewpoint',
    category: 'Cliffside Panorama',
    tagline: 'Elevated Gazebo Overlooking the Whole Island',
    description:
      'Perched high atop the northwestern craggy headland, this lantern-lit thatched lookout gazebo and stone staircase offer sweeping 360-degree views of Crystal Beach and the bay.',
    accentHex: '#ffd87a',
    accentColor: 0xffd87a,
    position: [-14.2, 5.4, -8.8],
    markerOffset: [-0.2, 3.4, 0.6],
    cameraOffset: [-4.5, 9.4, 13.0],
    highlightRadius: 3.8,
    previewImage: 'assets/explore/paradise_island/island_viewpoint.png',
    sceneRoute: 'playable:paradise_island:island_viewpoint',
  },
  {
    id: 'beachside_restaurant',
    index: 8,
    name: 'Beachside Restaurant',
    category: 'Seaside Dining Deck',
    tagline: 'Lantern-Lit Thatched Pavilion & Ocean Breeze',
    description:
      'An inviting curved timber dining terrace nestled above the southeastern shore, glowing with warm pendant lanterns, open-air tables, and tropical ocean aromas.',
    accentHex: '#ffae62',
    accentColor: 0xffae62,
    position: [9.0, 1.5, 4.8],
    markerOffset: [0, 2.8, 0.5],
    cameraOffset: [3.6, 8.8, 11.5],
    highlightRadius: 4.0,
    previewImage: 'assets/explore/paradise_island/beachside_restaurant.png',
    sceneRoute: 'playable:paradise_island:beachside_restaurant',
  },
  {
    id: 'hidden_lagoon',
    index: 9,
    name: 'Hidden Lagoon',
    category: 'Secluded Rock Cove',
    tagline: 'Secret Turquoise Grotto & Cliffside Cascade',
    description:
      'A tranquil eastern sanctuary ringed by sculpted sea cliffs and a natural stone arch, fed by a foaming rock waterfall with a secluded wooden jetty floating over glowing water.',
    accentHex: '#38f0e4',
    accentColor: 0x38f0e4,
    position: [15.4, 0.85, 1.0],
    markerOffset: [0.4, 2.7, 0.4],
    cameraOffset: [5.4, 8.8, 11.5],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/paradise_island/hidden_lagoon.png',
    sceneRoute: 'playable:paradise_island:hidden_lagoon',
  },
  {
    id: 'sunset_pier',
    index: 10,
    name: 'Sunset Pier',
    category: 'Oceanfront Boardwalk',
    tagline: 'Golden-Hour Boardwalk & Overwater Gazebo',
    description:
      'A graceful lantern-lined timber pier stretching far into the shimmering southeastern sea, culminating in an intimate thatched sunset gazebo where sailboats drift by.',
    accentHex: '#ffcb74',
    accentColor: 0xffcb74,
    position: [15.0, 0.75, 11.0],
    markerOffset: [0.2, 2.5, 0.6],
    cameraOffset: [4.8, 8.6, 12.2],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/paradise_island/sunset_pier.png',
    sceneRoute: 'playable:paradise_island:sunset_pier',
  },
];

export const PARADISE_ISLAND_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  PARADISE_ISLAND_SUBLOCATIONS.map((s) => [s.id, s])
);

export const PARADISE_ISLAND_CONFIG: WorldMapConfig = {
  worldId: 'paradise_island',
  name: 'Paradise Island',
  subtitle: 'TROPICAL DREAMS • ENDLESS MOMENTS',
  poeticQuote: '“More Than a Destination — A Brighter You”',
  approvedMapImage: 'assets/explore/paradise_island_map_ref.png',
  accentHex: '#3ce6d4',
  sublocations: PARADISE_ISLAND_SUBLOCATIONS,
};
