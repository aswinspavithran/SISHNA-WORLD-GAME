export interface FootwearBatchItem {
  id: string;
  batchId: 'footwear_batch_a_traditional' | 'footwear_batch_b_modern';
  code: string;
  num: number;
  name: string;
  subtitle: string;
  materialLabel: string;
  description: string;
  packUrl: string;
  meshName: string;
  thumbCol: number;
  thumbRow: number;
  thumbClass: string;
  /** Vertical ground-contact offset (meters) so the outsole rests flush at y = 0. */
  heelLift: number;
  /** Natural plantarflexion angle (radians) for heeled/wedged shoes so heel & forefoot sit coplanar. */
  footPitch: number;
}

export const FOOTWEAR_BATCH_A_TRADITIONAL: FootwearBatchItem[] = [
  {
    id: 'footwear_a01_kerala_sandals',
    batchId: 'footwear_batch_a_traditional',
    code: 'A01',
    num: 1,
    name: 'Kerala Traditional Sandals',
    subtitle: 'Kasavu Cream & Gold',
    materialLabel: 'Kasavu Zari & Tan Leather',
    description:
      'Traditional Kerala-style flat sandals featuring a cream-and-gold kasavu embroidered instep band, cream-piped big-toe ring loop with metallic gold bridge, and cushioned tan leather sole.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a01_kerala_sandals',
    thumbCol: 0,
    thumbRow: 0,
    thumbClass: 'footwear-a',
    heelLift: 0.0085,
    footPitch: 0.0,
  },
  {
    id: 'footwear_a02_embroidered_flats',
    batchId: 'footwear_batch_a_traditional',
    code: 'A02',
    num: 2,
    name: 'Indian Embroidered Flats',
    subtitle: 'Pastel Floral Silk',
    materialLabel: 'Embroidered Cream Silk',
    description:
      'Closed-toe cream raw-silk ballet flats adorned with pastel rose-pink floral & sage-green leaf embroidery, antique-gold zari accents, warm tan leather piping, and embossed tan sole.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a02_embroidered_flats',
    thumbCol: 1,
    thumbRow: 0,
    thumbClass: 'footwear-a',
    heelLift: 0.0085,
    footPitch: 0.0,
  },
  {
    id: 'footwear_a03_traditional_juttis',
    batchId: 'footwear_batch_a_traditional',
    code: 'A03',
    num: 3,
    name: 'Traditional Juttis',
    subtitle: 'Crimson Zari & Pearls',
    materialLabel: 'Crimson Velvet & Zari',
    description:
      'Handcrafted closed-toe crimson velvet juttis richly embroidered with gold zari medallions, 3D ivory pearl border trim along the collar, tan leather piping, and stitched embossed sole.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a03_traditional_juttis',
    thumbCol: 2,
    thumbRow: 0,
    thumbClass: 'footwear-a',
    heelLift: 0.0072,
    footPitch: 0.0,
  },
  {
    id: 'footwear_a04_kolhapuri_sandals',
    batchId: 'footwear_batch_a_traditional',
    code: 'A04',
    num: 4,
    name: 'Kolhapuri-Style Sandals',
    subtitle: 'Hand-Tooled Chestnut Leather',
    materialLabel: 'Oiled Chestnut Leather',
    description:
      'Authentic handcrafted chestnut-tan Kolhapuri leather sandals with geometric embossed tooling, 3D braided central leather bridge cord, sculpted medial toe loop, and double-stitched sole.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a04_kolhapuri_sandals',
    thumbCol: 0,
    thumbRow: 1,
    thumbClass: 'footwear-a',
    heelLift: 0.0102,
    footPitch: 0.0,
  },
  {
    id: 'footwear_a05_bridal_heels',
    batchId: 'footwear_batch_a_traditional',
    code: 'A05',
    num: 5,
    name: 'Traditional Bridal Footwear',
    subtitle: 'Crimson Gold Bridal Heels',
    materialLabel: 'Bridal Velvet, Gold & Pearls',
    description:
      'Opulent pointed-toe crimson bridal heels embellished with dense gold zari embroidery, 3D pearl collar border, 3-row pearl & gold-bead ankle strap, crimson arch, and sculpted gold heel.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a05_bridal_heels',
    thumbCol: 1,
    thumbRow: 1,
    thumbClass: 'footwear-a',
    heelLift: 0.036,
    footPitch: 0.19,
  },
  {
    id: 'footwear_a06_ethnic_wedges',
    batchId: 'footwear_batch_a_traditional',
    code: 'A06',
    num: 6,
    name: 'Ethnic Wedge Sandals',
    subtitle: 'Champagne Gold Brocade',
    materialLabel: 'Champagne Zari & Leather',
    description:
      'Festive champagne-gold embroidered wedge sandals featuring a peep-toe brocade vamp strap with gold piping, matching floral-embroidered wedge heel, and buckled ankle strap.',
    packUrl: 'assets/models/clothing/footwear_batch_a_traditional.glb',
    meshName: 'footwear_a06_ethnic_wedges',
    thumbCol: 2,
    thumbRow: 1,
    thumbClass: 'footwear-a',
    heelLift: 0.038,
    footPitch: 0.19,
  },
];

export const FOOTWEAR_BATCH_B_MODERN: FootwearBatchItem[] = [
  {
    id: 'footwear_b01_casual_sneakers',
    batchId: 'footwear_batch_b_modern',
    code: 'B01',
    num: 1,
    name: 'Casual Sneakers',
    subtitle: 'White Leather & Blush Tab',
    materialLabel: 'Calfskin Leather & Rubber',
    description:
      'Crisp white smooth-leather low-top court sneakers featuring blush-pink heel counter tabs, 6-eyelet flat white criss-cross laces over a padded tongue, and a sculpted white rubber cupsole.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b01_casual_sneakers',
    thumbCol: 0,
    thumbRow: 0,
    thumbClass: 'footwear-b',
    heelLift: 0.0165,
    footPitch: 0.0,
  },
  {
    id: 'footwear_b02_running_shoes',
    batchId: 'footwear_batch_b_modern',
    code: 'B02',
    num: 2,
    name: 'Running Shoes',
    subtitle: 'Charcoal Mesh & Rose-Pink',
    materialLabel: 'Knit Mesh & EVA Midsole',
    description:
      'Breathable charcoal-black athletic knit running shoes with vibrant rose-pink side wing accents, dark overlays and laces, a contoured white-and-pink EVA midsole, and flex-groove rubber tread.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b02_running_shoes',
    thumbCol: 1,
    thumbRow: 0,
    thumbClass: 'footwear-b',
    heelLift: 0.0225,
    footPitch: 0.04,
  },
  {
    id: 'footwear_b03_ballet_flats',
    batchId: 'footwear_batch_b_modern',
    code: 'B03',
    num: 3,
    name: 'Ballet Flats',
    subtitle: 'Soft Blush-Pink Leather',
    materialLabel: 'Satin Leather & Gold Tips',
    description:
      'Dainty soft blush-pink smooth leather ballerina flats finished with a delicate 3D ribbon bow with gold aglet tips on the low-cut vamp and a flexible low tan rubber outsole.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b03_ballet_flats',
    thumbCol: 2,
    thumbRow: 0,
    thumbClass: 'footwear-b',
    heelLift: 0.0092,
    footPitch: 0.0,
  },
  {
    id: 'footwear_b04_high_heels',
    batchId: 'footwear_batch_b_modern',
    code: 'B04',
    num: 4,
    name: 'High Heels',
    subtitle: 'Glossy Blush-Nude Stiletto',
    materialLabel: 'Patent Leather & Tan Sole',
    description:
      'Classic glossy blush-nude patent leather pointed-toe stiletto pumps with an elongated sleek vamp, high-shine mirror finish, slender curved stiletto heel, and warm tan outsole.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b04_high_heels',
    thumbCol: 0,
    thumbRow: 1,
    thumbClass: 'footwear-b',
    heelLift: 0.056,
    footPitch: 0.28,
  },
  {
    id: 'footwear_b05_block_heels',
    batchId: 'footwear_batch_b_modern',
    code: 'B05',
    num: 5,
    name: 'Block Heels',
    subtitle: 'Warm Tan Open-Toe Sandals',
    materialLabel: 'Camel Leather & Gold Buckle',
    description:
      'Contemporary warm tan-camel leather open-toe sandals featuring a wide front toe strap, closed heel counter cup, slender ankle strap with 3D metallic gold buckle, and sturdy stacked block heel.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b05_block_heels',
    thumbCol: 1,
    thumbRow: 1,
    thumbClass: 'footwear-b',
    heelLift: 0.048,
    footPitch: 0.24,
  },
  {
    id: 'footwear_b06_ankle_boots',
    batchId: 'footwear_batch_b_modern',
    code: 'B06',
    num: 6,
    name: 'Ankle Boots',
    subtitle: 'Sleek Black Leather Side-Zip',
    materialLabel: 'Black Calfskin & Lug Sole',
    description:
      'Sleek jet-black smooth calfskin leather ankle boots with a seamless fitted shaft, metallic side zipper and dangling pull tab, rounded almond toe, lugged rubber outsole, and chunky block heel.',
    packUrl: 'assets/models/clothing/footwear_batch_b_modern.glb',
    meshName: 'footwear_b06_ankle_boots',
    thumbCol: 2,
    thumbRow: 1,
    thumbClass: 'footwear-b',
    heelLift: 0.048,
    footPitch: 0.23,
  },
];

export const FOOTWEAR_BATCH_ALL: FootwearBatchItem[] = [
  ...FOOTWEAR_BATCH_A_TRADITIONAL,
  ...FOOTWEAR_BATCH_B_MODERN,
];

export const FOOTWEAR_BATCH_BY_ID = new Map<string, FootwearBatchItem>(
  FOOTWEAR_BATCH_ALL.map((item) => [item.id, item])
);

export const FOOTWEAR_BATCH_IDS = new Set<string>(FOOTWEAR_BATCH_ALL.map((item) => item.id));
