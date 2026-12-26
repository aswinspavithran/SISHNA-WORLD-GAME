import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * BATCH 4: MYSTERY FOREST — Approved Geographical World Map Data
 * All 10 sublocations preserve their exact relative positions from the official
 * Mystery Forest geographical map reference (assets/explore/mystery_forest_map_ref.png).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-24 .. +24]
 *   Z: North (-) to South (+) [-18 .. +18]
 *   Y: Elevation above forest basin water level (river/lake surface ~ 0.65)
 */
export const MYSTERY_FOREST_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'forest_entrance',
    index: 1,
    name: 'Forest Entrance',
    category: 'Ancient Woodland Gateway',
    tagline: 'Living Tree Archway, Cobblestone Path & Warm Lanterns',
    description:
      'The main entrance into the mysterious forest, featuring a grand vine-draped wooden archway inscribed with Mystery Forest, warm glowing stone lanterns, and a welcoming cobblestone pathway surrounded by dense emerald trees.',
    accentHex: '#ffcf6e',
    accentColor: 0xffcf6e,
    position: [-14.2, 1.35, 10.6],
    markerOffset: [-0.2, 3.6, 0.8],
    cameraOffset: [-3.8, 9.2, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/mystery_forest/forest_entrance.png',
    sceneRoute: 'playable:mystery_forest:forest_entrance',
  },
  {
    id: 'ancient_tree_sanctuary',
    index: 2,
    name: 'Ancient Tree Sanctuary',
    category: 'Heart of the Forest',
    tagline: 'Colossal Ancient Tree, Hanging Lanterns & Elevated Walkways',
    description:
      'A special forest sanctuary dominated by an enormous ancient tree with sprawling roots, a vast emerald canopy, elevated wooden walkways draped with warm glowing lanterns, and a peaceful magical atmosphere.',
    accentHex: '#ffd97a',
    accentColor: 0xffd97a,
    position: [-0.8, 3.55, -5.8],
    markerOffset: [0.0, 3.9, 1.6],
    cameraOffset: [1.2, 11.4, 15.6],
    highlightRadius: 6.2,
    previewImage: 'assets/explore/mystery_forest/ancient_tree_sanctuary.png',
    sceneRoute: 'playable:mystery_forest:ancient_tree_sanctuary',
  },
  {
    id: 'glowing_flower_garden',
    index: 3,
    name: 'Glowing Flower Garden',
    category: 'Bioluminescent Grove',
    tagline: 'Illuminated Blossoms, Crystal Gazebo & Enchanted Paths',
    description:
      'A magical garden filled with unusual glowing flowers, colourful bioluminescent plants, lilac blossom trees, illuminated vegetation, and a delicate glowing crystal-domed gazebo.',
    accentHex: '#c47dff',
    accentColor: 0xc47dff,
    position: [-4.4, 1.85, 0.2],
    markerOffset: [-0.2, 3.3, 0.6],
    cameraOffset: [-1.8, 8.8, 12.2],
    highlightRadius: 4.6,
    previewImage: 'assets/explore/mystery_forest/glowing_flower_garden.png',
    sceneRoute: 'playable:mystery_forest:glowing_flower_garden',
  },
  {
    id: 'hidden_waterfall',
    index: 4,
    name: 'Hidden Waterfall',
    category: 'Secluded Cascade',
    tagline: 'Twin Cascading Falls, Misty Turquoise Pool & Cliff Lookout',
    description:
      'A secluded multi-tier waterfall tumbling down mossy rock cliffs into a glowing turquoise pool, framed by lush vegetation, soft rising mist, and an elevated cliffside wooden gazebo.',
    accentHex: '#5ceeff',
    accentColor: 0x5ceeff,
    position: [-11.8, 2.2, -9.8],
    markerOffset: [-0.2, 4.4, 0.6],
    cameraOffset: [-3.4, 10.2, 14.2],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/mystery_forest/hidden_waterfall.png',
    sceneRoute: 'playable:mystery_forest:hidden_waterfall',
  },
  {
    id: 'wooden_cottage_village',
    index: 5,
    name: 'Wooden Cottage Village',
    category: 'Hillside Woodland Hamlet',
    tagline: 'Warm Timber Cottages, Glowing Windows & Stream Bridges',
    description:
      'A small hillside village of charming rustic wooden cottages with warm glowing windows, peaked shingle roofs, lantern-lit porches, and curved footbridges connected by forest pathways.',
    accentHex: '#ffb566',
    accentColor: 0xffb566,
    position: [-14.6, 2.15, -2.6],
    markerOffset: [-0.4, 3.6, 0.6],
    cameraOffset: [-4.2, 9.4, 13.0],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/mystery_forest/wooden_cottage_village.png',
    sceneRoute: 'playable:mystery_forest:wooden_cottage_village',
  },
  {
    id: 'crystal_lake',
    index: 6,
    name: 'Crystal Lake',
    category: 'Luminous Forest Lake',
    tagline: 'Turquoise Waters, Glowing Crystal Islets & Lakeside Dock',
    description:
      'A beautiful forest lake with crystal-clear turquoise water, radiant amethyst and sapphire crystal formations rising from tiny islands, a rustic wooden dock, and lush surrounding woodland.',
    accentHex: '#46f5e8',
    accentColor: 0x46f5e8,
    position: [12.4, 0.95, -1.6],
    markerOffset: [0.4, 3.2, 0.6],
    cameraOffset: [4.0, 9.8, 13.4],
    highlightRadius: 5.6,
    previewImage: 'assets/explore/mystery_forest/crystal_lake.png',
    sceneRoute: 'playable:mystery_forest:crystal_lake',
  },
  {
    id: 'enchanted_bridge',
    index: 7,
    name: 'Enchanted Bridge',
    category: 'Lantern-Lit Gorge Crossing',
    tagline: 'Ornate Arched Timber Bridge Over Cascading Falls',
    description:
      'A distinctive arched wooden-and-stone bridge crossing the rushing forest waterfall gorge, adorned with warm glowing lanterns, carved railings, and magical decorative details.',
    accentHex: '#ffd275',
    accentColor: 0xffd275,
    position: [6.8, 2.15, 1.8],
    markerOffset: [-0.4, 1.25, 1.4],
    cameraOffset: [2.6, 9.0, 12.6],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/mystery_forest/enchanted_bridge.png',
    sceneRoute: 'playable:mystery_forest:enchanted_bridge',
  },
  {
    id: 'mushroom_valley',
    index: 8,
    name: 'Mushroom Valley',
    category: 'Bioluminescent Fantasy Valley',
    tagline: 'Giant Glowing Mushrooms, Fairy Huts & Luminous Trails',
    description:
      'A fantasy valley filled with oversized bioluminescent violet, pink, and blue mushrooms, cosy mushroom-capped forest huts with warm windows, unusual vegetation, and colourful glowing details.',
    accentHex: '#e66cff',
    accentColor: 0xe66cff,
    position: [-2.2, 1.3, 9.6],
    markerOffset: [0.0, 3.6, 0.8],
    cameraOffset: [-0.8, 9.0, 12.8],
    highlightRadius: 5.2,
    previewImage: 'assets/explore/mystery_forest/mushroom_valley.png',
    sceneRoute: 'playable:mystery_forest:mushroom_valley',
  },
  {
    id: 'secret_cave',
    index: 9,
    name: 'Secret Cave',
    category: 'Crystal-Lit Cavern',
    tagline: 'Mossy Rock Grotto, Electric-Blue Crystals & Hidden Stream',
    description:
      'A hidden rocky cave entrance surrounded by mossy cliffs, lush plants, a rushing stream with a tiny wooden bridge, and mysterious radiant blue and violet crystal lighting glowing from within.',
    accentHex: '#6ea8ff',
    accentColor: 0x6ea8ff,
    position: [13.8, 1.55, 9.8],
    markerOffset: [0.4, 3.8, 0.6],
    cameraOffset: [4.2, 9.2, 12.8],
    highlightRadius: 4.8,
    previewImage: 'assets/explore/mystery_forest/secret_cave.png',
    sceneRoute: 'playable:mystery_forest:secret_cave',
  },
  {
    id: 'forest_viewpoint',
    index: 10,
    name: 'Forest Viewpoint',
    category: 'Panoramic Summit Deck',
    tagline: 'Elevated Timber Pavilions, Winding Stairs & Sunset Vista',
    description:
      'An elevated rocky summit viewpoint crowned with lantern-lit wooden lookout pavilions and winding staircases, offering a breathtaking panoramic view across Mystery Forest and the distant twilight peaks.',
    accentHex: '#ffba6b',
    accentColor: 0xffba6b,
    position: [14.4, 5.2, -10.8],
    markerOffset: [0.4, 3.8, 0.6],
    cameraOffset: [4.8, 10.6, 14.4],
    highlightRadius: 5.0,
    previewImage: 'assets/explore/mystery_forest/forest_viewpoint.png',
    sceneRoute: 'playable:mystery_forest:forest_viewpoint',
  },
];

export const MYSTERY_FOREST_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  MYSTERY_FOREST_SUBLOCATIONS.map((s) => [s.id, s])
);

export const MYSTERY_FOREST_CONFIG: WorldMapConfig = {
  worldId: 'mystery_forest',
  name: 'Mystery Forest',
  subtitle: 'A REALM OF NATURE, MAGIC AND HIDDEN WONDERS',
  poeticQuote: '“Where Trees Whisper Stories and Every Path Leads to a Wonder”',
  approvedMapImage: 'assets/explore/mystery_forest_map_ref.png',
  accentHex: '#56f2a8',
  sublocations: MYSTERY_FOREST_SUBLOCATIONS,
};
