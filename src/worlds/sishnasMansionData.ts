import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * Modular Mansion Interior Room Record (strictly separate from the 10 outdoor sublocations).
 * Accessed by selecting "Main Mansion" on the Sishna's Mansion geographical map and pressing Enter Location.
 */
export interface MansionInteriorRoomDef {
  id: string;
  index: number;
  name: string;
  floor: 'Ground Floor' | 'Upper Floor';
  icon: string;
  tagline: string;
  description: string;
  previewImage: string;
  accentHex: string;
  furnitureFeatures: string[];
  dailyLifeActions: string[];
  companionActivities: string[];
  connectsToWardrobe?: boolean;
  sceneRoute: string;
}

/**
 * Future-ready interactive mansion hooks (Batch 8 modular architecture).
 * Keeps furniture interactions, daily-life flows, Sishna-controlled companion rules,
 * and reversible personalisation cleanly structured without overwriting the approved base design.
 */
export interface MansionGameplayHooks {
  furnitureInteractions: {
    sofasReady: boolean;
    outdoorChairsReady: boolean;
    diningFurnitureReady: boolean;
    poolsideRelaxReady: boolean;
    gazeboSeatingReady: boolean;
  };
  dailyLifeInteractions: {
    roomTransitionsReady: boolean;
    dressingRoomWardrobeLink: boolean;
    gardenExplorationReady: boolean;
    propertyWalkingPaths: ReadonlyArray<readonly [string, string]>;
  };
  companionInteractions: {
    rule: 'sishna_controlled';
    autoSpawnCompanions: false;
    activities: readonly string[];
    interactionSublocationIds: readonly string[];
  };
  customisation: {
    reversible: true;
    preserveApprovedBaseDesign: true;
    slots: readonly string[];
  };
}

export const MANSION_GAMEPLAY_HOOKS: MansionGameplayHooks = {
  furnitureInteractions: {
    sofasReady: true,
    outdoorChairsReady: true,
    diningFurnitureReady: true,
    poolsideRelaxReady: true,
    gazeboSeatingReady: true,
  },
  dailyLifeInteractions: {
    roomTransitionsReady: true,
    dressingRoomWardrobeLink: true,
    gardenExplorationReady: true,
    propertyWalkingPaths: [
      ['grand_mansion_entrance', 'front_garden'],
      ['front_garden', 'main_mansion'],
      ['front_garden', 'flower_garden'],
      ['front_garden', 'swimming_pool'],
      ['flower_garden', 'outdoor_dining_area'],
      ['outdoor_dining_area', 'main_mansion'],
      ['swimming_pool', 'poolside_lounge'],
      ['swimming_pool', 'private_gazebo'],
      ['poolside_lounge', 'walking_garden'],
      ['walking_garden', 'backyard_recreation_area'],
      ['main_mansion', 'walking_garden'],
    ],
  },
  companionInteractions: {
    rule: 'sishna_controlled',
    autoSpawnCompanions: false,
    activities: [
      'Sitting and talking',
      'Walking together in the garden',
      'Relaxing beside the pool',
      'Having meals at the dining area',
      'Spending time in the gazebo',
    ],
    interactionSublocationIds: [
      'main_mansion',
      'front_garden',
      'swimming_pool',
      'poolside_lounge',
      'flower_garden',
      'outdoor_dining_area',
      'private_gazebo',
      'walking_garden',
      'backyard_recreation_area',
    ],
  },
  customisation: {
    reversible: true,
    preserveApprovedBaseDesign: true,
    slots: [
      'garden_decorations',
      'outdoor_furniture',
      'lighting_choices',
      'interior_decoration',
      'furniture_arrangements',
    ],
  },
};

/**
 * Seven approved interior spaces accessible through Main Mansion.
 */
export const SISHNAS_MANSION_INTERIOR_ROOMS: MansionInteriorRoomDef[] = [
  {
    id: 'living_room',
    index: 1,
    name: 'Living Room',
    floor: 'Ground Floor',
    icon: '🛋️',
    tagline: 'Plush Sofas, Chandelier Glow & Garden Views',
    description:
      'A warm, inviting personal living room with plush cream-and-rose sofas, a marble centre table, sleek entertainment area, golden chandelier lighting, and tall arched windows overlooking the illuminated mansion gardens.',
    previewImage: 'assets/explore/sishnas_mansion/interior/living_room.png',
    accentHex: '#f6d27a',
    furnitureFeatures: ['Comfortable sofas', 'Centre table', 'Television & entertainment area', 'Decorative lighting'],
    dailyLifeActions: ['Relax on sofa', 'Watch entertainment', 'Admire garden view'],
    companionActivities: ['Sitting and talking together'],
    sceneRoute: 'playable:sishnas_mansion:interior:living_room',
  },
  {
    id: 'main_bedroom',
    index: 2,
    name: 'Main Bedroom',
    floor: 'Upper Floor',
    icon: '🛏️',
    tagline: 'Canopy Suite, Soft Fairy Lights & Private Balcony',
    description:
      "Sishna's dreamy private bedroom suite featuring an elegant silk canopy bed, ornate bedside tables with warm lamps, built-in ivory wardrobe, soft ambient lighting, and personal residential touches.",
    previewImage: 'assets/explore/sishnas_mansion/interior/main_bedroom.png',
    accentHex: '#ffb6d5',
    furnitureFeatures: ['Canopy bed', 'Built-in wardrobe', 'Bedside tables', 'Warm decorative lighting'],
    dailyLifeActions: ['Rest and unwind', 'Open balcony doors', 'Enjoy quiet evening'],
    companionActivities: ['Private quiet retreat'],
    sceneRoute: 'playable:sishnas_mansion:interior:main_bedroom',
  },
  {
    id: 'kitchen',
    index: 3,
    name: 'Kitchen',
    floor: 'Ground Floor',
    icon: '🍳',
    tagline: 'Marble Island, Warm Pendant Lights & Modern Appliances',
    description:
      'A bright, elegant residential kitchen equipped with white marble counters, cream-and-gold cabinetry, a modern refrigerator, cooking range, brass sink, and a sunlit window overlooking the lush estate grounds.',
    previewImage: 'assets/explore/sishnas_mansion/interior/kitchen.png',
    accentHex: '#ffd894',
    furnitureFeatures: ['Marble kitchen counters', 'Ivory cabinets', 'Refrigerator', 'Cooking area & sink'],
    dailyLifeActions: ['Prepare tea or snacks', 'Cook favourite meals', 'Arrange fresh fruit'],
    companionActivities: ['Preparing snacks together'],
    sceneRoute: 'playable:sishnas_mansion:interior:kitchen',
  },
  {
    id: 'dining_room',
    index: 4,
    name: 'Dining Room',
    floor: 'Ground Floor',
    icon: '🍽️',
    tagline: 'Chandelier-Lit Table, Floral Centrepiece & Warm Ambience',
    description:
      'A graceful indoor dining room centred around a polished walnut-and-marble dining table with upholstered chairs, delicate floral decor, crystal chandelier lighting, and evening garden views.',
    previewImage: 'assets/explore/sishnas_mansion/interior/dining_room.png',
    accentHex: '#f5c278',
    furnitureFeatures: ['Formal dining table', 'Comfortable dining chairs', 'Interior decorations', 'Chandelier lighting'],
    dailyLifeActions: ['Enjoy a quiet dinner', 'Set the table', 'Host tea time'],
    companionActivities: ['Having meals together'],
    sceneRoute: 'playable:sishnas_mansion:interior:dining_room',
  },
  {
    id: 'dressing_wardrobe_room',
    index: 5,
    name: 'Dressing and Wardrobe Room',
    floor: 'Upper Floor',
    icon: '👗',
    tagline: 'Walk-In Closet, Full-Length Mirror & Direct Wardrobe Access',
    description:
      "Sishna's personal dressing sanctuary with illuminated clothing showcases, a full-length gilded mirror, and a velvet vanity dressing table — connected directly to the SISHNA-WORLD Wardrobe system.",
    previewImage: 'assets/explore/sishnas_mansion/interior/dressing_wardrobe_room.png',
    accentHex: '#ff96d2',
    furnitureFeatures: ['Walk-in wardrobe storage', 'Full-length mirror', 'Dressing table', 'Outfit & jewellery display'],
    dailyLifeActions: ['Open SISHNA-WORLD Wardrobe', 'Style outfits, hair & makeup', 'Check look in mirror'],
    companionActivities: ['Personal styling space'],
    connectsToWardrobe: true,
    sceneRoute: 'playable:sishnas_mansion:interior:dressing_wardrobe_room',
  },
  {
    id: 'lounge_room',
    index: 6,
    name: 'Lounge Room',
    floor: 'Upper Floor',
    icon: '✨',
    tagline: 'Cozy Corner Sofas, Music Nook & Starlit Windows',
    description:
      'A serene personal relaxation lounge featuring deep cushioned corner seating, warm ambient floor lamps, a cozy entertainment and reading nook, and panoramic windows facing the twilight sky.',
    previewImage: 'assets/explore/sishnas_mansion/interior/lounge_room.png',
    accentHex: '#b4a6ff',
    furnitureFeatures: ['Deep cushioned seating', 'Entertainment & music nook', 'Decorative interior accents', 'Ambient lamps'],
    dailyLifeActions: ['Listen to music', 'Relax in the evening', 'Read by the window'],
    companionActivities: ['Sitting and talking', 'Relaxing together'],
    sceneRoute: 'playable:sishnas_mansion:interior:lounge_room',
  },
  {
    id: 'balcony_terrace',
    index: 7,
    name: 'Balcony and Terrace',
    floor: 'Upper Floor',
    icon: '🌅',
    tagline: 'Panoramic Pool, Flower Garden & Coastal Ocean Vista',
    description:
      'An airy upper-floor stone terrace framed by classical balustrades and pink bougainvillea, with cushioned outdoor seating, warm lanterns, and sweeping views across the swimming pool, gardens, and starlit ocean.',
    previewImage: 'assets/explore/sishnas_mansion/interior/balcony_terrace.png',
    accentHex: '#62ecff',
    furnitureFeatures: ['Cushioned terrace seating', 'Classical stone balustrade', 'Warm lanterns', 'Panoramic overlook'],
    dailyLifeActions: ['Watch the ocean breeze', 'Admire estate lights', 'Enjoy morning coffee'],
    companionActivities: ['Stargazing and conversation'],
    sceneRoute: 'playable:sishnas_mansion:interior:balcony_terrace',
  },
];

export const SISHNAS_MANSION_INTERIOR_BY_ID = new Map<string, MansionInteriorRoomDef>(
  SISHNAS_MANSION_INTERIOR_ROOMS.map((r) => [r.id, r])
);

/**
 * BATCH 8: SISHNA'S MANSION — Approved Geographical World Map Data
 * All 10 outdoor sublocations preserve their exact relative positions from the uploaded
 * Sishna's Mansion geographical map reference (assets/explore/sishnas_mansion_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-22 .. +22]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above coastal sea level (0.0 = ocean surface)
 */
export const SISHNAS_MANSION_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'grand_mansion_entrance',
    index: 1,
    name: 'Grand Mansion Entrance',
    category: 'Main Estate Arrival',
    tagline: 'Ornate Iron Gates, Fountain Roundabout & Illuminated Approach',
    description:
      "The welcoming main entrance to Sishna's private estate, featuring ornate gold-trimmed wrought-iron gates, a stone driveway approach, central fountain roundabout, warm pillar lanterns, and the signature Sishna's Mansion stone crest.",
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [-0.4, 2.0, 12.6],
    markerOffset: [0.0, 3.0, 0.8],
    cameraOffset: [0.6, 8.6, 12.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/sishnas_mansion/grand_mansion_entrance.png',
    sceneRoute: 'playable:sishnas_mansion:grand_mansion_entrance',
  },
  {
    id: 'main_mansion',
    index: 2,
    name: 'Main Mansion',
    category: 'Private Residence · Interior Access',
    tagline: 'Classical 2-Story Residence, Illuminated Cupola & 7 Interior Rooms',
    description:
      "The heart of Sishna's private estate — a distinctive ivory classical two-story mansion with a glowing glass cupola, columned portico, balconies, and warm arched windows. Enter here to navigate all seven personal interior rooms.",
    accentHex: '#ffe49e',
    accentColor: 0xffe49e,
    position: [-0.8, 3.2, -3.4],
    markerOffset: [0.0, 5.2, 1.0],
    cameraOffset: [0.8, 10.6, 14.4],
    highlightRadius: 6.2,
    previewImage: 'assets/explore/sishnas_mansion/main_mansion.png',
    sceneRoute: 'interior:sishnas_mansion:main_mansion',
  },
  {
    id: 'front_garden',
    index: 3,
    name: 'Front Garden',
    category: 'Manicured Courtyard',
    tagline: 'Tiered Marble Fountain, Symmetrical Flower Beds & Garden Seating',
    description:
      'A manicured courtyard garden directly before the Main Mansion, centred around a sparkling tiered marble fountain surrounded by blooming flower beds, curved walking paths, benches, and warm garden lighting.',
    accentHex: '#7ef2a8',
    accentColor: 0x7ef2a8,
    position: [-0.8, 2.4, 4.4],
    markerOffset: [0.0, 2.8, 0.8],
    cameraOffset: [0.4, 8.4, 11.8],
    highlightRadius: 4.5,
    previewImage: 'assets/explore/sishnas_mansion/front_garden.png',
    sceneRoute: 'playable:sishnas_mansion:front_garden',
  },
  {
    id: 'swimming_pool',
    index: 4,
    name: 'Swimming Pool',
    category: 'Private Infinity Pool',
    tagline: 'Glowing Turquoise Water, Sun Loungers & Coastal Infinity Waterfall',
    description:
      'A serene private residential swimming pool with luminous turquoise water, a stone poolside deck with loungers and umbrellas, ambient underwater lighting, and a cascading infinity waterfall edge overlooking the ocean.',
    accentHex: '#46f2ff',
    accentColor: 0x46f2ff,
    position: [10.0, 2.4, 3.4],
    markerOffset: [0.0, 2.8, 0.8],
    cameraOffset: [3.6, 8.8, 12.2],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/sishnas_mansion/swimming_pool.png',
    sceneRoute: 'playable:sishnas_mansion:swimming_pool',
  },
  {
    id: 'poolside_lounge',
    index: 5,
    name: 'Poolside Lounge',
    category: 'Shaded Relaxation Deck',
    tagline: 'Covered Pergola, Plush Lounge Sofas & Warm Poolside Views',
    description:
      'A cozy shaded relaxation pavilion beside the swimming pool, furnished with plush lounge chairs, cushioned sofas, low side tables, and warm decorative lighting looking out across the glowing water.',
    accentHex: '#ffcf86',
    accentColor: 0xffcf86,
    position: [11.6, 2.7, -1.6],
    markerOffset: [0.0, 3.1, 0.6],
    cameraOffset: [3.8, 8.6, 11.8],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/sishnas_mansion/poolside_lounge.png',
    sceneRoute: 'playable:sishnas_mansion:poolside_lounge',
  },
  {
    id: 'flower_garden',
    index: 6,
    name: 'Flower Garden',
    category: 'Botanical Rose Sanctuary',
    tagline: 'Rose-Draped Floral Arches, Colourful Blooms & Peaceful Pathways',
    description:
      'An enchanting botanical sanctuary filled with vibrant pink and rose flower beds, blooming floral arches, winding stone pathways, decorative garden lanterns, and quiet benches overlooking the coastal dock.',
    accentHex: '#ff8cd4',
    accentColor: 0xff8cd4,
    position: [-12.2, 2.3, 2.2],
    markerOffset: [0.0, 3.0, 0.8],
    cameraOffset: [-4.0, 8.8, 12.2],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/sishnas_mansion/flower_garden.png',
    sceneRoute: 'playable:sishnas_mansion:flower_garden',
  },
  {
    id: 'outdoor_dining_area',
    index: 7,
    name: 'Outdoor Dining Area',
    category: 'Al-Fresco Garden Pavilion',
    tagline: 'Warm-Lit Timber Pergola, Dining Table & Fragrant Garden Surroundings',
    description:
      'A private al-fresco dining terrace on the western grounds beneath a warm-lit timber pergola, complete with a welcoming dining table, comfortable chairs, ambient chandeliers, and lush flowering surroundings.',
    accentHex: '#ffba6a',
    accentColor: 0xffba6a,
    position: [-12.4, 2.7, -5.4],
    markerOffset: [0.0, 3.2, 0.6],
    cameraOffset: [-4.2, 8.8, 12.2],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/sishnas_mansion/outdoor_dining_area.png',
    sceneRoute: 'playable:sishnas_mansion:outdoor_dining_area',
  },
  {
    id: 'private_gazebo',
    index: 8,
    name: 'Private Gazebo',
    category: 'Intimate Garden Pavilion',
    tagline: 'Pink-Draped Octagonal Gazebo, Warm Glow & Ocean Breeze',
    description:
      'A dreamy private gazebo nestled on the southern coastal overlook, adorned with flowing blush curtains, warm interior lanterns, comfortable circular seating, and tranquil views of the sea and pool.',
    accentHex: '#ffa8d8',
    accentColor: 0xffa8d8,
    position: [9.0, 2.2, 9.6],
    markerOffset: [0.0, 3.2, 0.6],
    cameraOffset: [3.2, 8.2, 11.4],
    highlightRadius: 3.8,
    previewImage: 'assets/explore/sishnas_mansion/private_gazebo.png',
    sceneRoute: 'playable:sishnas_mansion:private_gazebo',
  },
  {
    id: 'walking_garden',
    index: 9,
    name: 'Walking Garden',
    category: 'Scenic Stream & Pathways',
    tagline: 'Arched Stone Bridge, Cascading Stream & Lantern-Lit Stroll Paths',
    description:
      'A peaceful landscaped walking garden weaving through the eastern hillside, featuring an arched bridge over a shimmering cascading stream, shady trees, decorative stone paths, and quiet seating nooks.',
    accentHex: '#6ee8c6',
    accentColor: 0x6ee8c6,
    position: [9.8, 2.9, -6.6],
    markerOffset: [0.0, 3.2, 0.6],
    cameraOffset: [3.4, 9.0, 12.4],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/sishnas_mansion/walking_garden.png',
    sceneRoute: 'playable:sishnas_mansion:walking_garden',
  },
  {
    id: 'backyard_recreation_area',
    index: 10,
    name: 'Backyard Recreation Area',
    category: 'Private Lawn & Firepit',
    tagline: 'Open Green Lawn, Cozy Firepit Lounge, Mini Goal & Rear Pavilions',
    description:
      'A spacious private outdoor recreation lawn behind the mansion on the upper coastal terrace, featuring a warm circular firepit with cushioned lounge seating, a mini goal on open turf, and shaded garden pavilions.',
    accentHex: '#a4f27a',
    accentColor: 0xa4f27a,
    position: [11.0, 3.5, -12.6],
    markerOffset: [0.0, 3.4, 0.6],
    cameraOffset: [4.0, 9.8, 13.6],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/sishnas_mansion/backyard_recreation_area.png',
    sceneRoute: 'playable:sishnas_mansion:backyard_recreation_area',
  },
];

export const SISHNAS_MANSION_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  SISHNAS_MANSION_SUBLOCATIONS.map((s) => [s.id, s])
);

export const SISHNAS_MANSION_CONFIG: WorldMapConfig = {
  worldId: 'sishnas_mansion',
  name: "Sishna's Mansion",
  subtitle: 'A HOME OF BEAUTIFUL MOMENTS',
  poeticQuote: '“More Than A House · A Place Called Home”',
  approvedMapImage: 'assets/explore/sishnas_mansion_map_ref.png',
  accentHex: '#f6d27a',
  sublocations: SISHNAS_MANSION_SUBLOCATIONS,
};
