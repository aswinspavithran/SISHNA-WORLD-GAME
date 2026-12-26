import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 2: DREAM CARNIVAL — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Dream Carnival geographical map reference (assets/explore/dream_carnival_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above sea level (sea = 0)
 */
export const DREAM_CARNIVAL_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'grand_carnival_entrance',
    index: 1,
    name: 'Grand Carnival Entrance',
    category: 'Royal Festival Gateway',
    tagline: 'Illuminated Arches, Twin Fountains & Grand Boulevard',
    description:
      'The dazzling waterfront gateway to Dream Carnival, crowned by fairytale spire towers, a glowing DREAM CARNIVAL arch banner, twin turquoise fountains, and stone harbour bridges.',
    accentHex: '#ffbe5c',
    accentColor: 0xffbe5c,
    position: [0.0, 1.35, 11.2],
    markerOffset: [0, 3.3, 1.0],
    cameraOffset: [0.8, 9.2, 13.5],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/dream_carnival/grand_carnival_entrance.png',
    sceneRoute: 'playable:dream_carnival:grand_carnival_entrance',
  },
  {
    id: 'ferris_wheel_plaza',
    index: 2,
    name: 'Ferris Wheel Plaza',
    category: 'Skyline Landmark',
    tagline: 'Giant Neon Pink & Blue Wheel Overlooking the Bay',
    description:
      'An iconic waterfront plaza dominated by the towering illuminated Dream Carnival Ferris wheel glowing in neon pink and sapphire, framed by festive promenade lamps and harbour views.',
    accentHex: '#ff6ec7',
    accentColor: 0xff6ec7,
    position: [-8.2, 2.05, -9.2],
    markerOffset: [-0.4, 5.2, 1.0],
    cameraOffset: [-2.8, 10.8, 15.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/dream_carnival/ferris_wheel_plaza.png',
    sceneRoute: 'playable:dream_carnival:ferris_wheel_plaza',
  },
  {
    id: 'roller_coaster_zone',
    index: 3,
    name: 'Roller Coaster Zone',
    category: 'Thrill Ride District',
    tagline: 'Looping Red-and-Gold Tracks & Sky Thrill Marquee',
    description:
      'An adrenaline-charged northeastern coaster district featuring sweeping red-and-gold looping tracks, racing illuminated coaster trains, and the glowing SKY THRILL entrance arch.',
    accentHex: '#ff5e6c',
    accentColor: 0xff5e6c,
    position: [10.4, 2.35, -8.4],
    markerOffset: [0.4, 4.6, 1.0],
    cameraOffset: [4.2, 10.6, 15.0],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/dream_carnival/roller_coaster_zone.png',
    sceneRoute: 'playable:dream_carnival:roller_coaster_zone',
  },
  {
    id: 'carousel_garden',
    index: 4,
    name: 'Carousel Garden',
    category: 'Central Royal Plaza',
    tagline: 'Golden Rotating Carousel & Blossoming Flower Rings',
    description:
      'The magical heart of Dream Carnival where a classic red-and-gold striped carousel spins beneath warm fairy lights, encircled by manicured floral gardens and lantern-lit pathways.',
    accentHex: '#ffd86b',
    accentColor: 0xffd86b,
    position: [0.6, 1.78, 0.8],
    markerOffset: [0, 3.6, 0.6],
    cameraOffset: [1.6, 9.6, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/dream_carnival/carousel_garden.png',
    sceneRoute: 'playable:dream_carnival:carousel_garden',
  },
  {
    id: 'fantasy_ride_street',
    index: 5,
    name: 'Fantasy Ride Street',
    category: 'Whimsical Attractions',
    tagline: 'Glowing Arches, Striped Pavilions & Fantasy Rides',
    description:
      'A lively avenue linking Carousel Garden to the western waterfront, packed with whimsical spinning fantasy rides, glowing colourful arches, and enchanting carnival pavilions.',
    accentHex: '#b97aff',
    accentColor: 0xb97aff,
    position: [-6.8, 1.78, -0.2],
    markerOffset: [-0.2, 3.0, 0.6],
    cameraOffset: [-2.8, 9.2, 12.6],
    highlightRadius: 4.4,
    previewImage: 'assets/explore/dream_carnival/fantasy_ride_street.png',
    sceneRoute: 'playable:dream_carnival:fantasy_ride_street',
  },
  {
    id: 'festival_stage',
    index: 6,
    name: 'Festival Stage',
    category: 'Live Concert Arena',
    tagline: 'Electric Purple-Blue Concert Shell & Audience Plaza',
    description:
      'A grand open-air lakeside amphitheatre lit by dazzling purple and cyan stage beams, twin side screens, and a bustling festive plaza for nightly music and magic shows.',
    accentHex: '#7c8cff',
    accentColor: 0x7c8cff,
    position: [-14.2, 2.25, 2.4],
    markerOffset: [-0.4, 3.4, 0.8],
    cameraOffset: [-4.8, 9.6, 13.0],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/dream_carnival/festival_stage.png',
    sceneRoute: 'playable:dream_carnival:festival_stage',
  },
  {
    id: 'food_and_refreshment_street',
    index: 7,
    name: 'Food and Refreshment Street',
    category: 'Culinary Promenade',
    tagline: 'Glowing Food Stalls, Sweet Treats & Outdoor Dining',
    description:
      'A mouth-watering twilight promenade glowing with colourful food counters, festive dining tables, warm string lights, and carnival delicacies from around the world.',
    accentHex: '#ff9d52',
    accentColor: 0xff9d52,
    position: [8.4, 1.78, -1.2],
    markerOffset: [0.2, 2.9, 0.6],
    cameraOffset: [3.2, 9.0, 12.2],
    highlightRadius: 4.4,
    previewImage: 'assets/explore/dream_carnival/food_and_refreshment_street.png',
    sceneRoute: 'playable:dream_carnival:food_and_refreshment_street',
  },
  {
    id: 'carnival_shopping_lane',
    index: 8,
    name: 'Carnival Shopping Lane',
    category: 'Souvenir Boulevard',
    tagline: 'Illuminated Boutiques, Gift Stalls & Keepsakes',
    description:
      'A charming lantern-lit shopping street filled with ornate carnival boutiques, glowing SHOP marquees, striped awnings, and whimsical festival souvenirs.',
    accentHex: '#f584d8',
    accentColor: 0xf584d8,
    position: [8.6, 1.62, 4.6],
    markerOffset: [0.2, 2.8, 0.6],
    cameraOffset: [3.4, 8.8, 12.0],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/dream_carnival/carnival_shopping_lane.png',
    sceneRoute: 'playable:dream_carnival:carnival_shopping_lane',
  },
  {
    id: 'fun_games_arena',
    index: 9,
    name: 'Fun Games Arena',
    category: 'Waterfront Game Plaza',
    tagline: 'Striped Game Booths, Prize Tents & Play Win Smile',
    description:
      'An energetic waterfront peninsula reached by arched stone bridges, bursting with colourful carnival game tents, prize booths, glowing PLAY WIN SMILE signs, and classic fairground challenges.',
    accentHex: '#4ce8ff',
    accentColor: 0x4ce8ff,
    position: [16.4, 1.55, 5.4],
    markerOffset: [0.4, 2.9, 0.6],
    cameraOffset: [5.4, 9.0, 12.4],
    highlightRadius: 4.5,
    previewImage: 'assets/explore/dream_carnival/fun_games_arena.png',
    sceneRoute: 'playable:dream_carnival:fun_games_arena',
  },
  {
    id: 'fireworks_viewpoint',
    index: 10,
    name: 'Fireworks Viewpoint',
    category: 'Cliffside Castle Terrace',
    tagline: 'Fairytale Towers, Cascading Waterfalls & Night Fireworks',
    description:
      'Perched high atop the western waterfalls and craggy cliffs, this enchanting castle terrace and domed lookout pavilion offer breathtaking panoramic views beneath blooming twilight fireworks.',
    accentHex: '#c89bff',
    accentColor: 0xc89bff,
    position: [-17.4, 4.65, -5.8],
    markerOffset: [-0.2, 3.6, 0.8],
    cameraOffset: [-5.2, 10.2, 13.8],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/dream_carnival/fireworks_viewpoint.png',
    sceneRoute: 'playable:dream_carnival:fireworks_viewpoint',
  },
];

export const DREAM_CARNIVAL_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  DREAM_CARNIVAL_SUBLOCATIONS.map((s) => [s.id, s])
);

export const DREAM_CARNIVAL_CONFIG: WorldMapConfig = {
  worldId: 'dream_carnival',
  name: 'Dream Carnival',
  subtitle: 'WHERE IMAGINATION COMES TO LIFE',
  poeticQuote: '“More Than a Carnival — A Happier You”',
  approvedMapImage: 'assets/explore/dream_carnival_map_ref.png',
  accentHex: '#ff7eb6',
  sublocations: DREAM_CARNIVAL_SUBLOCATIONS,
};
