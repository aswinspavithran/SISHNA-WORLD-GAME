import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 11: ROYAL GARDEN — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Royal Garden geographical map reference (assets/explore/royal_garden_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above Royal Lake water level (water = 0)
 */
export interface RoyalGardenFutureInteraction {
  sublocationId: string;
  plannedActivities: string[];
  companionSupported: boolean;
}

export const ROYAL_GARDEN_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'royal_garden_entrance',
    index: 1,
    name: 'Royal Garden Entrance',
    category: 'Grand Royal Gateway',
    tagline: 'Wrought-Iron Gates, Marble Pillars & Lantern-Lined Approach',
    description:
      'The majestic main arrival gateway into the Royal Garden, framed by ornate wrought-iron and gold double gates, grand marble pillars draped with royal banners, blooming flower beds, and warm glowing lanterns.',
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [-0.8, 1.55, 13.0],
    markerOffset: [0, 3.0, 1.1],
    cameraOffset: [0.6, 8.6, 12.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/royal_garden/royal_garden_entrance.png',
    sceneRoute: 'playable:royal_garden:royal_garden_entrance',
  },
  {
    id: 'grand_royal_palace',
    index: 2,
    name: 'Grand Royal Palace',
    category: 'Central Architectural Landmark',
    tagline: 'Golden Domes, Illuminated Colonnades & Royal Balconies',
    description:
      'The magnificent central palace crowning the upper garden terraces, glowing with golden domes, graceful arched windows, ornate balconies, and sweeping views across the entire Royal Garden.',
    accentHex: '#ffd87e',
    accentColor: 0xffd87e,
    position: [3.2, 4.95, -11.2],
    markerOffset: [0, 5.8, 1.2],
    cameraOffset: [1.0, 11.4, 16.2],
    highlightRadius: 6.4,
    previewImage: 'assets/explore/royal_garden/grand_royal_palace.png',
    sceneRoute: 'playable:royal_garden:grand_royal_palace',
  },
  {
    id: 'flower_promenade',
    index: 3,
    name: 'Flower Promenade',
    category: 'Landscaped Garden Avenue',
    tagline: 'Blossoming Pathways, Floral Arches & Warm Garden Lamps',
    description:
      'A serene ceremonial walking avenue ascending from the entrance gates toward the central fountain, bordered by vibrant pink and magenta flower beds, decorative trees, glowing lamps, and quiet seating alcoves.',
    accentHex: '#ff8ec8',
    accentColor: 0xff8ec8,
    position: [-0.6, 2.05, 7.6],
    markerOffset: [0, 2.8, 0.8],
    cameraOffset: [1.2, 8.4, 12.0],
    highlightRadius: 4.4,
    previewImage: 'assets/explore/royal_garden/flower_promenade.png',
    sceneRoute: 'playable:royal_garden:flower_promenade',
  },
  {
    id: 'royal_fountain_plaza',
    index: 4,
    name: 'Royal Fountain Plaza',
    category: 'Grand Central Plaza',
    tagline: 'Multi-Tiered Marble Fountain, Reflecting Pool & Statues',
    description:
      'An expansive circular marble plaza anchored by an ornate multi-tiered fountain with sparkling cascading water jets, classical statues, floral borders, paved walking rings, and glowing sunset lanterns.',
    accentHex: '#6ce8ff',
    accentColor: 0x6ce8ff,
    position: [-1.0, 2.65, 0.8],
    markerOffset: [0, 3.6, 0.9],
    cameraOffset: [1.4, 9.0, 12.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/royal_garden/royal_fountain_plaza.png',
    sceneRoute: 'playable:royal_garden:royal_fountain_plaza',
  },
  {
    id: 'rose_garden',
    index: 5,
    name: 'Rose Garden',
    category: 'Symmetrical Floral Parterre',
    tagline: 'Curved Rose Beds, Clipped Hedges & Central Garden Gazebo',
    description:
      'A lush circular rose garden laid out in symmetrical parterres of crimson, blush, and magenta roses, woven with curved stone pathways, manicured greenery, seating areas, and a graceful central domed gazebo.',
    accentHex: '#ff6ea8',
    accentColor: 0xff6ea8,
    position: [-15.2, 1.85, 6.2],
    markerOffset: [-0.2, 3.2, 0.8],
    cameraOffset: [-3.8, 9.0, 13.0],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/royal_garden/rose_garden.png',
    sceneRoute: 'playable:royal_garden:rose_garden',
  },
  {
    id: 'palace_courtyard',
    index: 6,
    name: 'Palace Courtyard',
    category: 'Ceremonial Palace Terrace',
    tagline: 'Patterned Marble Paving, Grand Staircase & Courtyard Fountain',
    description:
      'An elegant open ceremonial courtyard directly before the Grand Royal Palace, featuring decorative marble flooring, a sparkling upper fountain, sweeping palace steps, landscaped corners, and warm lighting.',
    accentHex: '#ffe29c',
    accentColor: 0xffe29c,
    position: [3.0, 3.65, -4.8],
    markerOffset: [0, 3.2, 0.9],
    cameraOffset: [1.6, 8.8, 12.6],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/royal_garden/palace_courtyard.png',
    sceneRoute: 'playable:royal_garden:palace_courtyard',
  },
  {
    id: 'floral_archway',
    index: 7,
    name: 'Floral Archway',
    category: 'Terraced Rose Tunnel',
    tagline: 'Climbing Rose Arches, Fairy Lights & Hillside Cascade',
    description:
      'A signature terraced walkway winding up the western hillside beneath a picturesque sequence of blooming rose-covered arches, glowing fairy lights, lush climbing foliage, and scenic garden overlooks.',
    accentHex: '#ff96d2',
    accentColor: 0xff96d2,
    position: [-11.8, 3.15, -2.6],
    markerOffset: [-0.3, 3.4, 0.8],
    cameraOffset: [-3.6, 9.2, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/royal_garden/floral_archway.png',
    sceneRoute: 'playable:royal_garden:floral_archway',
  },
  {
    id: 'royal_lake',
    index: 8,
    name: 'Royal Lake',
    category: 'Peaceful Waterfront Basin',
    tagline: 'Turquoise Waters, Arched Stone Bridges, Swans & Gondolas',
    description:
      'A tranquil turquoise-blue lake winding along the eastern garden terraces, crossed by graceful arched stone bridges and dotted with gliding white swans, wooden gondolas, and shimmering sunset reflections.',
    accentHex: '#46e8f2',
    accentColor: 0x46e8f2,
    position: [11.6, 0.35, 5.4],
    markerOffset: [0.3, 2.8, 0.8],
    cameraOffset: [4.0, 8.8, 12.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/royal_garden/royal_lake.png',
    sceneRoute: 'playable:royal_garden:royal_lake',
  },
  {
    id: 'garden_pavilion',
    index: 9,
    name: 'Garden Pavilion',
    category: 'Waterfront Island Rotunda',
    tagline: 'Domed Marble Pavilion, Lakeside Bridges & Blossom Island',
    description:
      'An exquisite domed marble-and-gold pavilion nestled on a flower-rimmed island in the Royal Lake, linked by arched stone bridges and glowing with warm lantern light and serene waterfront views.',
    accentHex: '#ffd480',
    accentColor: 0xffd480,
    position: [16.2, 1.55, -0.4],
    markerOffset: [0.3, 3.6, 0.8],
    cameraOffset: [4.6, 9.2, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/royal_garden/garden_pavilion.png',
    sceneRoute: 'playable:royal_garden:garden_pavilion',
  },
  {
    id: 'sunset_viewpoint',
    index: 10,
    name: 'Sunset Viewpoint',
    category: 'Panoramic Cliffside Belvedere',
    tagline: 'Elevated Marble Rotunda Overlooking Golden Sunset Horizons',
    description:
      'A peaceful elevated marble rotunda perched high on the upper-left cliffside above cascading falls, offering comfortable seating and breathtaking panoramic views of the Grand Royal Palace bathed in sunset gold.',
    accentHex: '#ffad7a',
    accentColor: 0xffad7a,
    position: [-14.8, 5.55, -10.8],
    markerOffset: [-0.3, 4.2, 0.9],
    cameraOffset: [-4.4, 10.6, 14.5],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/royal_garden/sunset_viewpoint.png',
    sceneRoute: 'playable:royal_garden:sunset_viewpoint',
  },
];

export const ROYAL_GARDEN_FUTURE_INTERACTIONS: RoyalGardenFutureInteraction[] = [
  {
    sublocationId: 'grand_royal_palace',
    plannedActivities: [
      'Entering the Grand Royal Palace',
      'Navigating future interior rooms',
      'Exploring balconies and terraces',
    ],
    companionSupported: true,
  },
  {
    sublocationId: 'flower_promenade',
    plannedActivities: ['Walking along flower promenades', 'Garden photography', 'Seasonal flower events'],
    companionSupported: true,
  },
  {
    sublocationId: 'royal_fountain_plaza',
    plannedActivities: ['Sitting near the fountain', 'Fountain-side gathering', 'Companion conversations'],
    companionSupported: true,
  },
  {
    sublocationId: 'rose_garden',
    plannedActivities: ['Exploring the Rose Garden', 'Sitting on rose garden benches', 'Floral photography'],
    companionSupported: true,
  },
  {
    sublocationId: 'palace_courtyard',
    plannedActivities: ['Exploring the palace courtyard', 'Character gatherings', 'Royal ceremonies'],
    companionSupported: true,
  },
  {
    sublocationId: 'floral_archway',
    plannedActivities: ['Walking through floral archways', 'Romantic lantern strolls', 'Photo spots'],
    companionSupported: true,
  },
  {
    sublocationId: 'royal_lake',
    plannedActivities: ['Relaxing beside the Royal Lake', 'Optional boating at the Royal Lake', 'Feeding swans'],
    companionSupported: true,
  },
  {
    sublocationId: 'garden_pavilion',
    plannedActivities: ['Sitting in the Garden Pavilion', 'Companion tea & relaxation', 'Lakeside viewing'],
    companionSupported: true,
  },
  {
    sublocationId: 'sunset_viewpoint',
    plannedActivities: ['Enjoying the Sunset Viewpoint', 'Panoramic photography', 'Companion sunset watching'],
    companionSupported: true,
  },
];

export const ROYAL_GARDEN_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  ROYAL_GARDEN_SUBLOCATIONS.map((s) => [s.id, s])
);

export const ROYAL_GARDEN_CONFIG: WorldMapConfig = {
  worldId: 'royal_garden',
  name: 'Royal Garden',
  subtitle: 'A KINGDOM OF NATURE AND ELEGANCE',
  poeticQuote: '“Where beauty blooms, brighter lives.”',
  approvedMapImage: 'assets/explore/royal_garden_map_ref.png',
  accentHex: '#ff96d2',
  sublocations: ROYAL_GARDEN_SUBLOCATIONS,
};
