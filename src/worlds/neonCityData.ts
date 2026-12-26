import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 3: NEON CITY — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Neon City geographical map reference (assets/explore/neon_city_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above sea level (sea = 0)
 */
export const NEON_CITY_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'neon_downtown',
    index: 1,
    name: 'Neon Downtown',
    category: 'Futuristic City Centre',
    tagline: 'Illuminated Skyscrapers, Circular Neon Plaza & Skyways',
    description:
      'Main futuristic city centre with towering illuminated glass skyscrapers, a glowing circular central plaza, digital billboards, and sweeping elevated neon skyways.',
    accentHex: '#48e6ff',
    accentColor: 0x48e6ff,
    position: [0.0, 1.45, -1.6],
    markerOffset: [0.0, 6.8, 0.8],
    cameraOffset: [1.4, 11.4, 14.8],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/neon_city/neon_downtown.png',
    sceneRoute: 'playable:neon_city:neon_downtown',
  },
  {
    id: 'shopping_district',
    index: 2,
    name: 'Shopping District',
    category: 'Neon Retail Promenade',
    tagline: 'Modern Storefronts, Glowing Malls & Pedestrian Plazas',
    description:
      'Modern shopping streets lined with vibrant futuristic storefronts, multi-level illuminated retail malls, glowing holographic signage, and lively pedestrian promenades.',
    accentHex: '#ff64d8',
    accentColor: 0xff64d8,
    position: [-11.4, 1.35, 1.4],
    markerOffset: [-0.2, 3.8, 0.8],
    cameraOffset: [-3.2, 9.6, 13.0],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/neon_city/shopping_district.png',
    sceneRoute: 'playable:neon_city:shopping_district',
  },
  {
    id: 'residential_tower_zone',
    index: 3,
    name: 'Residential Tower Zone',
    category: 'Waterfront High-Rises',
    tagline: 'Illuminated Apartments, Courtyard Pool & Canal Views',
    description:
      'Futuristic residential high-rise towers overlooking the northern canal, complete with warm-lit apartment windows, a glowing turquoise courtyard pool, and landscaped public spaces.',
    accentHex: '#ffd166',
    accentColor: 0xffd166,
    position: [-14.2, 1.55, -8.8],
    markerOffset: [-0.4, 5.0, 0.8],
    cameraOffset: [-4.2, 10.6, 14.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/neon_city/residential_tower_zone.png',
    sceneRoute: 'playable:neon_city:residential_tower_zone',
  },
  {
    id: 'racing_circuit',
    index: 4,
    name: 'Racing Circuit',
    category: 'High-Speed Neon Track',
    tagline: 'Elevated Oval Circuit, LED Barriers & Speed Beyond Limits',
    description:
      'Dedicated futuristic racing track featuring sweeping banked curves, illuminated neon barriers, spectator grandstands, racing vehicles, and the iconic SPEED BEYOND LIMITS marquee.',
    accentHex: '#b86bff',
    accentColor: 0xb86bff,
    position: [11.6, 1.85, -7.8],
    markerOffset: [0.4, 3.8, 0.8],
    cameraOffset: [4.2, 10.8, 14.6],
    highlightRadius: 5.8,
    previewImage: 'assets/explore/neon_city/racing_circuit.png',
    sceneRoute: 'playable:neon_city:racing_circuit',
  },
  {
    id: 'rooftop_lounge',
    index: 5,
    name: 'Rooftop Lounge',
    category: 'Panoramic Sky Terrace',
    tagline: 'Elevated Infinity Pool, Palms & Harbour Skyline Views',
    description:
      'Elevated rooftop relaxation and entertainment terrace overlooking the northern bay, featuring a glowing sapphire infinity pool, open-air lounge pavilions, and panoramic city views.',
    accentHex: '#63d8ff',
    accentColor: 0x63d8ff,
    position: [-6.0, 2.25, -11.2],
    markerOffset: [-0.2, 3.4, 0.6],
    cameraOffset: [-2.2, 9.6, 13.4],
    highlightRadius: 4.2,
    previewImage: 'assets/explore/neon_city/rooftop_lounge.png',
    sceneRoute: 'playable:neon_city:rooftop_lounge',
  },
  {
    id: 'futuristic_park',
    index: 6,
    name: 'Futuristic Park',
    category: 'Illuminated Urban Oasis',
    tagline: 'Lush Green Gardens, Glowing Cyan Dome & Reflective Lake',
    description:
      'Green public park integrated into the futuristic city, with glowing cyan fountain domes, winding illuminated pathways, tranquil waters, and luminous garden pavilions.',
    accentHex: '#48f5a8',
    accentColor: 0x48f5a8,
    position: [8.8, 1.32, 0.2],
    markerOffset: [0.2, 3.2, 0.6],
    cameraOffset: [3.2, 9.2, 12.6],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/neon_city/futuristic_park.png',
    sceneRoute: 'playable:neon_city:futuristic_park',
  },
  {
    id: 'vehicle_garage',
    index: 7,
    name: 'Vehicle Garage',
    category: 'Showroom & Custom Hub',
    tagline: 'Drive • Customize • Explore — Cars, Bikes & Scooters',
    description:
      'Modern waterfront vehicle storage and customisation hub for the city’s futuristic cars, neon bikes, and sleek scooters, featuring glass showroom bays and an open forecourt.',
    accentHex: '#56c8ff',
    accentColor: 0x56c8ff,
    position: [17.4, 1.4, 2.4],
    markerOffset: [0.4, 3.2, 0.6],
    cameraOffset: [5.0, 9.2, 12.4],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/neon_city/vehicle_garage.png',
    sceneRoute: 'playable:neon_city:vehicle_garage',
  },
  {
    id: 'night_street',
    index: 8,
    name: 'Night Street',
    category: 'Waterfront Neon Lane',
    tagline: 'Warm Lantern Shops, Neon Signs & Harbour Piers',
    description:
      'Atmospheric neon-lit waterfront street filled with glowing shops, vibrant vertical signs, warm streetlights, bustling pedestrian lanes, and moored harbour boats.',
    accentHex: '#ff965a',
    accentColor: 0xff965a,
    position: [-14.4, 1.18, 8.6],
    markerOffset: [-0.4, 3.2, 0.6],
    cameraOffset: [-4.6, 9.0, 12.6],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/neon_city/night_street.png',
    sceneRoute: 'playable:neon_city:night_street',
  },
  {
    id: 'entertainment_plaza',
    index: 9,
    name: 'Entertainment Plaza',
    category: 'Waterfront Concert Arena',
    tagline: 'Illuminated Stage, Holographic Sphere & Glowing Fountains',
    description:
      'Open public waterfront entertainment plaza featuring a grand violet-lit concert stage, a towering holographic crystal sphere, triple glowing turquoise fountains, and festive gathering spaces.',
    accentHex: '#c87aff',
    accentColor: 0xc87aff,
    position: [-2.2, 1.15, 9.6],
    markerOffset: [0.0, 3.6, 0.8],
    cameraOffset: [-0.6, 9.4, 13.0],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/neon_city/entertainment_plaza.png',
    sceneRoute: 'playable:neon_city:entertainment_plaza',
  },
  {
    id: 'skybridge_district',
    index: 10,
    name: 'Skybridge District',
    category: 'Elevated Glass Walkways',
    tagline: 'Connected Futuristic Towers & Glowing Skybridges',
    description:
      'Iconic waterfront tower cluster linked high above the avenues by illuminated glass pedestrian skybridges offering breathtaking views across Neon City and the harbour.',
    accentHex: '#64f0ff',
    accentColor: 0x64f0ff,
    position: [10.4, 1.32, 7.6],
    markerOffset: [0.4, 5.4, 0.8],
    cameraOffset: [3.8, 10.4, 13.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/neon_city/skybridge_district.png',
    sceneRoute: 'playable:neon_city:skybridge_district',
  },
];

export const NEON_CITY_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  NEON_CITY_SUBLOCATIONS.map((s) => [s.id, s])
);

export const NEON_CITY_CONFIG: WorldMapConfig = {
  worldId: 'neon_city',
  name: 'Neon City',
  subtitle: 'TECHNOLOGY • PEOPLE • INFINITE POSSIBILITIES',
  poeticQuote: '“More Than a City — A Brighter You”',
  approvedMapImage: 'assets/explore/neon_city_map_ref.png',
  accentHex: '#5ce1ff',
  sublocations: NEON_CITY_SUBLOCATIONS,
};
