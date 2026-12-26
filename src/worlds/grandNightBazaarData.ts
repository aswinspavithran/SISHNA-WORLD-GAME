import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 13: GRAND NIGHT BAZAAR — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Grand Night Bazaar geographical map reference (assets/explore/grand_night_bazaar_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above harbour water level (water = 0)
 */
export interface GrandNightBazaarFutureInteraction {
  sublocationId: string;
  plannedActivities: string[];
  inspectableItemsReady: boolean;
  companionSupported: boolean;
}

export const GRAND_NIGHT_BAZAAR_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'grand_bazaar_entrance',
    index: 1,
    name: 'Grand Bazaar Entrance',
    category: 'Royal Harbour Gateway',
    tagline: 'Arched Stone Bridge, Triple Gateway & Crimson Banners',
    description:
      'The impressive main entrance to the illuminated night bazaar, approached across a lantern-lit twin-arch harbour bridge framed by carved sandstone gates, royal crimson banners, and welcoming market streets.',
    accentHex: '#ffbe5c',
    accentColor: 0xffbe5c,
    position: [0.0, 1.35, 11.6],
    markerOffset: [0, 3.6, 1.0],
    cameraOffset: [0.0, 9.2, 13.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/grand_night_bazaar/grand_bazaar_entrance.png',
    sceneRoute: 'playable:grand_night_bazaar:grand_bazaar_entrance',
  },
  {
    id: 'royal_fountain_plaza',
    index: 2,
    name: 'Royal Fountain Plaza',
    category: 'Central Illuminated Plaza',
    tagline: 'Three-Tier Ornamental Fountain, Palms & Lantern Colonnades',
    description:
      'A beautiful central plaza anchored by an illuminated three-tier ornamental fountain in a glowing turquoise basin, surrounded by palm trees, stone seating, and decorative night-market lights.',
    accentHex: '#5ee8ff',
    accentColor: 0x5ee8ff,
    position: [0.0, 1.45, 0.6],
    markerOffset: [0, 3.2, 0.8],
    cameraOffset: [0.8, 9.4, 13.2],
    highlightRadius: 5.8,
    previewImage: 'assets/explore/grand_night_bazaar/royal_fountain_plaza.png',
    sceneRoute: 'playable:grand_night_bazaar:royal_fountain_plaza',
  },
  {
    id: 'jewellery_market',
    index: 3,
    name: 'Jewellery Market',
    category: 'Traditional Craft Street',
    tagline: 'Domed Sandstone Showrooms & Glowing Display Windows',
    description:
      'A traditional jewellery shopping street lined with domed sandstone architecture, warmly illuminated display windows, and intricate shopfronts showcasing heritage gold and gemstone artistry.',
    accentHex: '#ffd86b',
    accentColor: 0xffd86b,
    position: [12.2, 1.5, 5.4],
    markerOffset: [0.2, 3.6, 0.8],
    cameraOffset: [3.4, 9.0, 13.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/grand_night_bazaar/jewellery_market.png',
    sceneRoute: 'playable:grand_night_bazaar:jewellery_market',
  },
  {
    id: 'traditional_textile_market',
    index: 4,
    name: 'Traditional Textile Market',
    category: 'Silk & Saree Quarter',
    tagline: 'Vibrant Draped Canopies, Indian Fabrics & Garment Stalls',
    description:
      'A colourful waterfront market draped in crimson, royal blue, magenta, and gold canopies featuring traditional Indian fabrics, handwoven sarees, festive garments, and lively textile shops.',
    accentHex: '#ff74b8',
    accentColor: 0xff74b8,
    position: [-10.4, 1.5, 4.8],
    markerOffset: [-0.2, 3.4, 0.8],
    cameraOffset: [-3.2, 9.0, 13.0],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/grand_night_bazaar/traditional_textile_market.png',
    sceneRoute: 'playable:grand_night_bazaar:traditional_textile_market',
  },
  {
    id: 'carpet_street',
    index: 5,
    name: 'Carpet Street',
    category: 'Artisan Tapestry Lane',
    tagline: 'Woven Carpets, Handicraft Displays & Warm Sandstone Walls',
    description:
      'A distinctive shopping street lined with tall hanging woven carpets, intricate handicraft displays, traditional sandstone arches, and warm golden lantern lighting leading toward the upper terrace.',
    accentHex: '#ff8a5c',
    accentColor: 0xff8a5c,
    position: [-10.2, 2.05, -2.4],
    markerOffset: [-0.2, 3.5, 0.8],
    cameraOffset: [-3.2, 9.2, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/grand_night_bazaar/carpet_street.png',
    sceneRoute: 'playable:grand_night_bazaar:carpet_street',
  },
  {
    id: 'lantern_market',
    index: 6,
    name: 'Lantern Market',
    category: 'Illuminated Glass Alley',
    tagline: 'Glowing Colourful Lanterns, Watchtower & Radiant Stalls',
    description:
      'A magical market lane beside the western stone watchtower, filled from end to end with hundreds of decorative glass lanterns, glowing warm and jewel-toned lights, and traditional shopfronts.',
    accentHex: '#ffae42',
    accentColor: 0xffae42,
    position: [-18.6, 1.85, -0.6],
    markerOffset: [-0.2, 3.4, 0.8],
    cameraOffset: [-4.2, 9.0, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/grand_night_bazaar/lantern_market.png',
    sceneRoute: 'playable:grand_night_bazaar:lantern_market',
  },
  {
    id: 'food_street',
    index: 7,
    name: 'Food Street',
    category: 'Night Dining Avenue',
    tagline: 'Festive Food Stalls, Open-Air Seating & Warm Night Aromas',
    description:
      'A lively eastern dining street packed with glowing food stalls, crimson-and-gold parasols, open-air seating tables, and the warm festive atmosphere of a royal night market.',
    accentHex: '#ff9452',
    accentColor: 0xff9452,
    position: [17.4, 1.65, -0.4],
    markerOffset: [0.3, 3.2, 0.8],
    cameraOffset: [4.2, 9.0, 12.8],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/grand_night_bazaar/food_street.png',
    sceneRoute: 'playable:grand_night_bazaar:food_street',
  },
  {
    id: 'royal_shopping_arcade',
    index: 8,
    name: 'Royal Shopping Arcade',
    category: 'Vaulted Luxury Gallery',
    tagline: 'Glass-Vaulted Skylight Roof, Ornate Arches & Boutique Walkways',
    description:
      'An elegant upper-eastern shopping arcade crowned by a glowing arched glass skylight, housing curated boutiques, decorative sandstone colonnades, and grand illuminated walkways.',
    accentHex: '#ffe08a',
    accentColor: 0xffe08a,
    position: [14.2, 2.35, -8.2],
    markerOffset: [0.2, 4.0, 0.8],
    cameraOffset: [3.8, 9.6, 13.6],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/grand_night_bazaar/royal_shopping_arcade.png',
    sceneRoute: 'playable:grand_night_bazaar:royal_shopping_arcade',
  },
  {
    id: 'festival_courtyard',
    index: 9,
    name: 'Festival Courtyard',
    category: 'Cultural Performance Plaza',
    tagline: 'Purple-Draped Grand Stage, Spotlights & Festive Gatherings',
    description:
      'An expansive open courtyard north of the fountain plaza designed for cultural celebrations, live music and dance performances under purple-and-gold silk canopies, and joyful evening gatherings.',
    accentHex: '#d584ff',
    accentColor: 0xd584ff,
    position: [0.4, 1.95, -8.8],
    markerOffset: [0, 3.8, 0.8],
    cameraOffset: [0.6, 9.6, 13.6],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/grand_night_bazaar/festival_courtyard.png',
    sceneRoute: 'playable:grand_night_bazaar:festival_courtyard',
  },
  {
    id: 'palace_balcony_viewpoint',
    index: 10,
    name: 'Palace Balcony Viewpoint',
    category: 'Elevated Sandstone Terrace',
    tagline: 'Domed Palace Balustrade & Panoramic Illuminated Bazaar Vista',
    description:
      'An elevated sandstone palace terrace perched atop grand stone staircases in the north-west, offering breathtaking panoramic views across the glowing lanterns, fountain plaza, and night harbour below.',
    accentHex: '#ffd27a',
    accentColor: 0xffd27a,
    position: [-14.0, 5.4, -11.4],
    markerOffset: [-0.2, 4.4, 0.9],
    cameraOffset: [-4.2, 10.6, 14.6],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/grand_night_bazaar/palace_balcony_viewpoint.png',
    sceneRoute: 'playable:grand_night_bazaar:palace_balcony_viewpoint',
  },
];

export const GRAND_NIGHT_BAZAAR_FUTURE_INTERACTIONS: GrandNightBazaarFutureInteraction[] = [
  {
    sublocationId: 'grand_bazaar_entrance',
    plannedActivities: [
      'Walk across the arched harbour bridge into the Grand Bazaar Entrance',
      'Take evening photos beside the crimson royal banners',
    ],
    inspectableItemsReady: false,
    companionSupported: true,
  },
  {
    sublocationId: 'royal_fountain_plaza',
    plannedActivities: [
      'Relax on plaza seating beside the illuminated fountain',
      'Meet companions at the central bazaar landmark',
    ],
    inspectableItemsReady: false,
    companionSupported: true,
  },
  {
    sublocationId: 'jewellery_market',
    plannedActivities: [
      'Explore traditional jewellery shops and display windows',
      'Inspect and select heritage jewellery pieces (future wardrobe link)',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'traditional_textile_market',
    plannedActivities: [
      'Browse traditional Indian fabrics, handwoven sarees, and garments',
      'Inspect textile patterns and drape styles',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'carpet_street',
    plannedActivities: [
      'Explore woven carpet and handicraft shops',
      'Inspect artisan tapestries and decor pieces',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'lantern_market',
    plannedActivities: [
      'Walk through the illuminated Lantern Market alley',
      'Inspect glowing glass and brass decorative lanterns',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'food_street',
    plannedActivities: [
      'Visit night-market food stalls and browse local delicacies',
      'Sit at Food Street open-air dining tables',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'royal_shopping_arcade',
    plannedActivities: [
      'Stroll beneath the glass-vaulted Royal Shopping Arcade',
      'Inspect curated boutique displays',
    ],
    inspectableItemsReady: true,
    companionSupported: true,
  },
  {
    sublocationId: 'festival_courtyard',
    plannedActivities: [
      'Watch cultural performances on the draped Festival Courtyard stage',
      'Enjoy live music and festive celebrations',
    ],
    inspectableItemsReady: false,
    companionSupported: true,
  },
  {
    sublocationId: 'palace_balcony_viewpoint',
    plannedActivities: [
      'Enjoy the elevated view of the illuminated bazaar from the Palace Balcony',
      'Panoramic night photography spot',
    ],
    inspectableItemsReady: false,
    companionSupported: true,
  },
];

export const GRAND_NIGHT_BAZAAR_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  GRAND_NIGHT_BAZAAR_SUBLOCATIONS.map((s) => [s.id, s])
);

export const GRAND_NIGHT_BAZAAR_CONFIG: WorldMapConfig = {
  worldId: 'grand_night_bazaar',
  name: 'Grand Night Bazaar',
  subtitle: 'SHOP · EXPLORE · EXPERIENCE · TOGETHER',
  poeticQuote: '“More Than A Market, A Million Stories Await”',
  approvedMapImage: 'assets/explore/grand_night_bazaar_map_ref.png',
  accentHex: '#ffae4c',
  sublocations: GRAND_NIGHT_BAZAAR_SUBLOCATIONS,
};
