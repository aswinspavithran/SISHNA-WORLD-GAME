import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 5: ICE LAND — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Ice Land geographical map reference (assets/explore/ice_land_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above Frozen Lake ice surface (~ 0.68)
 */
export const ICE_LAND_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'snowfall_arrival_village',
    index: 1,
    name: 'Snowfall Arrival Village',
    category: 'Winter Harbour Settlement',
    tagline: 'Sishna-World Archway, Snow-Draped Cottages & Arctic Pier',
    description:
      'The main arrival settlement in Ice Land, featuring snow-covered buildings, a grand illuminated Sishna-World entrance archway, wooden harbour piers, decorated pathways, and a welcoming winter atmosphere.',
    accentHex: '#ffd480',
    accentColor: 0xffd480,
    position: [-14.6, 1.35, 11.2],
    markerOffset: [-0.2, 3.6, 0.8],
    cameraOffset: [-3.8, 9.2, 13.0],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/ice_land/snowfall_arrival_village.png',
    sceneRoute: 'playable:ice_land:snowfall_arrival_village',
  },
  {
    id: 'ice_castle',
    index: 2,
    name: 'Ice Castle',
    category: 'Royal Frozen Citadel',
    tagline: 'Illuminated Ice Spires, Frost Battlements & Lake Overlook',
    description:
      'A magnificent castle constructed from ice and snow perched above the northern shore of Frozen Lake, with illuminated crystalline towers, cascading frozen cliff falls, and impressive frozen architecture.',
    accentHex: '#72d8ff',
    accentColor: 0x72d8ff,
    position: [0.6, 4.15, -9.8],
    markerOffset: [0.0, 5.2, 1.2],
    cameraOffset: [1.0, 11.2, 15.8],
    highlightRadius: 5.8,
    previewImage: 'assets/explore/ice_land/ice_castle.png',
    sceneRoute: 'playable:ice_land:ice_castle',
  },
  {
    id: 'frozen_lake',
    index: 3,
    name: 'Frozen Lake',
    category: 'Luminous Glacial Lake',
    tagline: 'Glowing Cracked Blue Ice, Central Island Gazebo & Pier',
    description:
      'A large frozen lake surrounded by snowy terrain, with a smooth luminous cracked-ice surface, a snow-dusted central island gazebo, wooden docks, and breathtaking winter scenery.',
    accentHex: '#4eeeff',
    accentColor: 0x4eeeff,
    position: [-1.0, 0.8, -0.4],
    markerOffset: [-0.4, 3.1, 0.6],
    cameraOffset: [-0.6, 10.0, 14.2],
    highlightRadius: 6.2,
    previewImage: 'assets/explore/ice_land/frozen_lake.png',
    sceneRoute: 'playable:ice_land:frozen_lake',
  },
  {
    id: 'crystal_ice_palace',
    index: 4,
    name: 'Crystal Ice Palace',
    category: 'Grand Domed Palace',
    tagline: 'Radiant Crystal Domes, Glowing Archways & Royal Terrace',
    description:
      'An elegant palace featuring grand faceted crystal-like ice domes, glowing frozen decorations, luminous blue archways, and majestic winter palace architecture overlooking the eastern cliffs.',
    accentHex: '#96c8ff',
    accentColor: 0x96c8ff,
    position: [14.2, 3.9, -9.0],
    markerOffset: [0.2, 5.1, 1.0],
    cameraOffset: [4.2, 11.0, 15.4],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/ice_land/crystal_ice_palace.png',
    sceneRoute: 'playable:ice_land:crystal_ice_palace',
  },
  {
    id: 'snow_mountain_trail',
    index: 5,
    name: 'Snow Mountain Trail',
    category: 'Alpine Ridge Pathway',
    tagline: 'Winding Snowy Switchbacks, Golden Lanterns & Scenic Lookouts',
    description:
      'A winding mountain pathway climbing through snowy alpine slopes, snow-laden pine groves, warm lantern-lit railings, and scenic elevated viewpoints leading toward the northern summit.',
    accentHex: '#ffcf7d',
    accentColor: 0xffcf7d,
    position: [-14.8, 3.7, -4.6],
    markerOffset: [-0.3, 3.5, 0.6],
    cameraOffset: [-4.2, 9.6, 13.4],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/ice_land/snow_mountain_trail.png',
    sceneRoute: 'playable:ice_land:snow_mountain_trail',
  },
  {
    id: 'ice_sculpture_garden',
    index: 6,
    name: 'Ice Sculpture Garden',
    category: 'Illuminated Frost Gallery',
    tagline: 'Winged Crystal Pegasus, Carved Ice Arches & Frozen Art',
    description:
      'An outdoor garden displaying decorative ice sculptures, a radiant winged ice Pegasus centerpiece, carved crystal archways, frozen artwork, and glowing blue illuminated installations.',
    accentHex: '#66f2ff',
    accentColor: 0x66f2ff,
    position: [14.8, 2.05, -0.8],
    markerOffset: [0.3, 3.6, 0.6],
    cameraOffset: [4.4, 9.2, 13.0],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/ice_land/ice_sculpture_garden.png',
    sceneRoute: 'playable:ice_land:ice_sculpture_garden',
  },
  {
    id: 'snow_village',
    index: 7,
    name: 'Snow Village',
    category: 'Cosy Alpine Hamlet',
    tagline: 'Snow-Capped Cottages, Village Spire & Warm Golden Windows',
    description:
      'A charming settlement with individual snow-covered cottages, a tall timber village spire, arched stone stream bridges, lantern-lit pathways, and festive winter decorations.',
    accentHex: '#ffbe6b',
    accentColor: 0xffbe6b,
    position: [14.0, 1.85, 6.8],
    markerOffset: [0.3, 3.6, 0.6],
    cameraOffset: [4.2, 9.2, 13.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/ice_land/snow_village.png',
    sceneRoute: 'playable:ice_land:snow_village',
  },
  {
    id: 'glacier_bridge',
    index: 8,
    name: 'Glacier Bridge',
    category: 'Monumental Ice Viaduct',
    tagline: 'Soaring Frozen Arches, Glowing Icicles & Lantern Turrets',
    description:
      'A distinctive multi-arch bridge crossing a dramatic frozen chasm, draped with glowing cyan icicle formations, stone turrets, and warm golden lamps linking the southern villages.',
    accentHex: '#62dcff',
    accentColor: 0x62dcff,
    position: [-0.2, 2.55, 7.8],
    markerOffset: [0.0, 3.4, 0.8],
    cameraOffset: [0.6, 9.4, 14.0],
    highlightRadius: 5.4,
    previewImage: 'assets/explore/ice_land/glacier_bridge.png',
    sceneRoute: 'playable:ice_land:glacier_bridge',
  },
  {
    id: 'frozen_waterfall',
    index: 9,
    name: 'Frozen Waterfall',
    category: 'Crystalline Ice Cascade',
    tagline: 'Cascading Frozen Ice Columns, Plunge Pool & Cliff Gazebo',
    description:
      'A beautiful multi-tier waterfall transformed into dramatic glowing frozen ice formations cascading down snowy cliffs into a turquoise ice pool, framed by rocks and a wooden cliffside gazebo.',
    accentHex: '#52e8ff',
    accentColor: 0x52e8ff,
    position: [-15.2, 2.25, 2.6],
    markerOffset: [-0.3, 4.1, 0.6],
    cameraOffset: [-4.4, 9.6, 13.4],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/ice_land/frozen_waterfall.png',
    sceneRoute: 'playable:ice_land:frozen_waterfall',
  },
  {
    id: 'northern_lights_viewpoint',
    index: 10,
    name: 'Northern Lights Viewpoint',
    category: 'Aurora Summit Observatory',
    tagline: 'Elevated Peak Deck Under Shimmering Aurora Borealis',
    description:
      'An elevated scenic mountain viewpoint crowned with warm glowing lantern beacons where the player can enjoy the colourful emerald, cyan, and violet Aurora Borealis illuminating the starry night sky.',
    accentHex: '#5effc8',
    accentColor: 0x5effc8,
    position: [-11.8, 6.45, -11.4],
    markerOffset: [0.6, 2.2, 1.4],
    cameraOffset: [-3.8, 10.6, 15.0],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/ice_land/northern_lights_viewpoint.png',
    sceneRoute: 'playable:ice_land:northern_lights_viewpoint',
  },
];

export const ICE_LAND_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  ICE_LAND_SUBLOCATIONS.map((s) => [s.id, s])
);

export const ICE_LAND_CONFIG: WorldMapConfig = {
  worldId: 'ice_land',
  name: 'Ice Land',
  subtitle: 'A KINGDOM CARVED IN SNOW, A WORLD OF WONDER',
  poeticQuote: '“Where Snow Turns to Magic”',
  approvedMapImage: 'assets/explore/ice_land_map_ref.png',
  accentHex: '#7ce4ff',
  sublocations: ICE_LAND_SUBLOCATIONS,
};
