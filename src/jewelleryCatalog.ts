export type JewellerySlot =
  | 'necklace'
  | 'earrings'
  | 'wrist'
  | 'ring'
  | 'anklet'
  | 'waist'
  | 'armlet'
  | 'hat'
  | 'backpack'
  | 'handbag'
  | 'scarf';

export type AccessoryStudioCategory =
  | 'hats_bags'
  | 'hair_acc'
  | 'necklaces'
  | 'earrings'
  | 'bangles'
  | 'rings'
  | 'anklets'
  | 'traditional'
  | 'modern';

export interface JewelleryItem {
  id: string;
  name: string;
  tag: string;
  slot: JewellerySlot;
  style: 'traditional' | 'modern';
  swatch: string;
  /** Single bone name OR left/right split bones matching `<id>__L` and `<id>__R` in pack */
  bone?: string;
  splitBones?: { L?: string; R?: string };
  /** Optional alternate GLB pack URL (defaults to assets/models/jewellery_pack.glb) */
  packUrl?: string;
  /** Optional custom thumbnail atlas & grid position (2x2) */
  customThumb?: { atlasUrl: string; col: number; row: number };
  focusCam: 'face' | 'neck' | 'wrists' | 'ankles' | 'full';
}

export const ACCESSORY_STUDIO_CATEGORIES: Array<{ id: AccessoryStudioCategory; label: string }> = [
  { id: 'hats_bags', label: 'Hats, Bags & Scarves' },
  { id: 'hair_acc', label: 'Hair Accessories' },
  { id: 'necklaces', label: 'Necklaces' },
  { id: 'earrings', label: 'Earrings' },
  { id: 'bangles', label: 'Bangles & Bracelets' },
  { id: 'rings', label: 'Rings' },
  { id: 'anklets', label: 'Anklets' },
  { id: 'traditional', label: 'Traditional Jewellery' },
  { id: 'modern', label: 'Modern Jewellery' },
];

const BATCH_20_ACC_PACK = 'assets/models/clothing/batch20_accessories.glb';
const BATCH_20_ACC_ATLAS = 'assets/ui/batch20_accessories_thumbs.png';

export const JEWELLERY_CATALOG: JewelleryItem[] = [
  // ==================== UNIVERSAL HATS, BAGS & SCARVES (4 — works on ALL 56 hairstyles!) ====================
  {
    id: 'acc_straw_sun_hat',
    name: 'Wide-Brim Straw Sun Hat',
    tag: 'All Hairstyles · Beach',
    slot: 'hat',
    style: 'modern',
    swatch: '#d6b482',
    bone: 'Head',
    packUrl: BATCH_20_ACC_PACK,
    customThumb: { atlasUrl: BATCH_20_ACC_ATLAS, col: 0, row: 0 },
    focusCam: 'face',
  },
  {
    id: 'acc_black_backpack',
    name: 'Black Leather Backpack',
    tag: 'All Hairstyles · Travel',
    slot: 'backpack',
    style: 'modern',
    swatch: '#1c1c20',
    bone: 'Chest',
    packUrl: BATCH_20_ACC_PACK,
    customThumb: { atlasUrl: BATCH_20_ACC_ATLAS, col: 1, row: 0 },
    focusCam: 'full',
  },
  {
    id: 'acc_black_handbag',
    name: 'Black Leather Handbag',
    tag: 'All Hairstyles · Chic',
    slot: 'handbag',
    style: 'modern',
    swatch: '#222226',
    bone: 'Hand_R',
    packUrl: BATCH_20_ACC_PACK,
    customThumb: { atlasUrl: BATCH_20_ACC_ATLAS, col: 0, row: 1 },
    focusCam: 'full',
  },
  {
    id: 'acc_plaid_scarf',
    name: 'Plaid Tartan Winter Scarf',
    tag: 'All Hairstyles · Winter',
    slot: 'scarf',
    style: 'modern',
    swatch: '#9c9284',
    bone: 'Chest',
    packUrl: BATCH_20_ACC_PACK,
    customThumb: { atlasUrl: BATCH_20_ACC_ATLAS, col: 1, row: 1 },
    focusCam: 'neck',
  },

  // ==================== TRADITIONAL INDIAN NECKLACES (8) ====================
  { id: 'neck_kasavu_gold', name: 'Kerala Kasavu Gold Necklace', tag: 'Traditional Kerala', slot: 'necklace', style: 'traditional', swatch: '#eab949', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_palakka_mala', name: 'Palakka Mala', tag: 'Emerald & Gold Kerala', slot: 'necklace', style: 'traditional', swatch: '#1c8c4c', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_manga_mala', name: 'Manga Mala', tag: 'Mango Motif Gold', slot: 'necklace', style: 'traditional', swatch: '#e5b23e', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_mullamottu_mala', name: 'Mullamottu Mala', tag: 'Jasmine Bud Gold', slot: 'necklace', style: 'traditional', swatch: '#f2ca62', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_kasu_mala', name: 'Kasu Mala', tag: 'Traditional Coin Gold', slot: 'necklace', style: 'traditional', swatch: '#dfa832', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_nagapadam', name: 'Nagapadam Necklace', tag: 'Ruby & Emerald Kerala', slot: 'necklace', style: 'traditional', swatch: '#b62038', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_lakshmi_temple', name: 'Lakshmi Temple Necklace', tag: 'Antique Temple Gold', slot: 'necklace', style: 'traditional', swatch: '#c9962c', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_bridal_layered', name: 'Bridal Layered Haram', tag: 'South Indian Bridal', slot: 'necklace', style: 'traditional', swatch: '#d9a430', bone: 'Chest', focusCam: 'neck' },

  // ==================== MODERN NECKLACES (8) ====================
  { id: 'neck_delicate_chain', name: 'Delicate Gold Chain', tag: 'Minimalist Modern', slot: 'necklace', style: 'modern', swatch: '#f0ca68', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_simple_pendant', name: 'Simple Crystal Pendant', tag: 'Modern Elegant', slot: 'necklace', style: 'modern', swatch: '#e8eef5', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_heart_pendant', name: 'Rose-Gold Heart Pendant', tag: 'Romantic Modern', slot: 'necklace', style: 'modern', swatch: '#e8a290', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_pearl_strand', name: 'Lustrous Pearl Necklace', tag: 'Classic Pearls', slot: 'necklace', style: 'modern', swatch: '#f7f2e7', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_diamond_tennis', name: 'Diamond-Style Necklace', tag: 'Evening Glamour', slot: 'necklace', style: 'modern', swatch: '#eef6ff', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_velvet_choker', name: 'Velvet & Pearl Choker', tag: 'Chic Choker', slot: 'necklace', style: 'modern', swatch: '#4a1224', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_minimalist_layered', name: 'Dual-Layered Gold Chain', tag: 'Modern Layered', slot: 'necklace', style: 'modern', swatch: '#e8be56', bone: 'Chest', focusCam: 'neck' },
  { id: 'neck_gemstone_pendant', name: 'Emerald Gemstone Pendant', tag: 'Fine Jewellery', slot: 'necklace', style: 'modern', swatch: '#168044', bone: 'Chest', focusCam: 'neck' },

  // ==================== TRADITIONAL INDIAN EARRINGS (8) ====================
  { id: 'ear_gold_jhumka', name: 'Classic Gold Jhumka', tag: 'Traditional Bell', slot: 'earrings', style: 'traditional', swatch: '#eab949', bone: 'Head', focusCam: 'face' },
  { id: 'ear_temple_jhumka', name: 'Temple Jewellery Earrings', tag: 'Antique Gold', slot: 'earrings', style: 'traditional', swatch: '#c9962c', bone: 'Head', focusCam: 'face' },
  { id: 'ear_kerala_gold', name: 'Kerala Jimikki Kammal', tag: 'Kerala Traditional', slot: 'earrings', style: 'traditional', swatch: '#e8b642', bone: 'Head', focusCam: 'face' },
  { id: 'ear_chandbali', name: 'Royal Chandbali Earrings', tag: 'Crescent & Ruby', slot: 'earrings', style: 'traditional', swatch: '#c8243c', bone: 'Head', focusCam: 'face' },
  { id: 'ear_bridal_jhumka', name: 'South Indian Bridal Jhumka', tag: 'Layered Bridal', slot: 'earrings', style: 'traditional', swatch: '#e0ad38', bone: 'Head', focusCam: 'face' },
  { id: 'ear_floral_gold', name: 'Traditional Floral Studs', tag: 'Gold & Ruby', slot: 'earrings', style: 'traditional', swatch: '#d89b32', bone: 'Head', focusCam: 'face' },
  { id: 'ear_antique_hanging', name: 'Antique Gold Drops', tag: 'Emerald Accent', slot: 'earrings', style: 'traditional', swatch: '#b88628', bone: 'Head', focusCam: 'face' },
  { id: 'ear_pearl_jhumka', name: 'Lustrous Pearl Jhumkas', tag: 'Pearl & Gold', slot: 'earrings', style: 'traditional', swatch: '#f5efe3', bone: 'Head', focusCam: 'face' },

  // ==================== MODERN EARRINGS (8) ====================
  { id: 'ear_gold_studs', name: 'Small Gold Studs', tag: 'Everyday Minimal', slot: 'earrings', style: 'modern', swatch: '#f0c860', bone: 'Head', focusCam: 'face' },
  { id: 'ear_diamond_studs', name: 'Diamond-Style Studs', tag: 'Solitaire Sparkle', slot: 'earrings', style: 'modern', swatch: '#f0f7ff', bone: 'Head', focusCam: 'face' },
  { id: 'ear_pearl_studs', name: 'Classic Pearl Studs', tag: 'Soft Lustre', slot: 'earrings', style: 'modern', swatch: '#faf4e8', bone: 'Head', focusCam: 'face' },
  { id: 'ear_small_hoops', name: 'Small Gold Hoops', tag: 'Chic Daily', slot: 'earrings', style: 'modern', swatch: '#e8bd4c', bone: 'Head', focusCam: 'face' },
  { id: 'ear_large_hoops', name: 'Statement Large Hoops', tag: 'Bold Modern', slot: 'earrings', style: 'modern', swatch: '#f2ca62', bone: 'Head', focusCam: 'face' },
  { id: 'ear_crystal_drops', name: 'Crystal Teardrop Drops', tag: 'Evening Elegant', slot: 'earrings', style: 'modern', swatch: '#e4f0ff', bone: 'Head', focusCam: 'face' },
  { id: 'ear_minimalist_bar', name: 'Minimalist Gold Drops', tag: 'Sleek Hanging', slot: 'earrings', style: 'modern', swatch: '#e8c15a', bone: 'Head', focusCam: 'face' },
  { id: 'ear_gold_cuff', name: 'Sculpted Gold Ear Cuffs', tag: 'Modern Helix Cuff', slot: 'earrings', style: 'modern', swatch: '#dfa938', bone: 'Head', focusCam: 'face' },

  // ==================== BANGLES, BRACELETS & WATCHES (6) ====================
  { id: 'wrist_gold_bangles', name: 'Classic Gold Bangles', tag: 'Traditional Set', slot: 'wrist', style: 'traditional', swatch: '#eab949', splitBones: { L: 'Forearm_L', R: 'Forearm_R' }, focusCam: 'wrists' },
  { id: 'wrist_bridal_bangles', name: 'Kerala Bridal Ruby Bangles', tag: 'Bridal Stack', slot: 'wrist', style: 'traditional', swatch: '#c92a40', splitBones: { L: 'Forearm_L', R: 'Forearm_R' }, focusCam: 'wrists' },
  { id: 'wrist_pearl_bracelet', name: 'Pearl & Gold Bracelet', tag: 'Elegant Wrist', slot: 'wrist', style: 'modern', swatch: '#f7f2e7', splitBones: { L: 'Forearm_L', R: 'Forearm_R' }, focusCam: 'wrists' },
  { id: 'wrist_minimal_cuff', name: 'Rose-Gold Minimal Cuff', tag: 'Modern Cuff', slot: 'wrist', style: 'modern', swatch: '#e8a290', splitBones: { L: 'Forearm_L' }, focusCam: 'wrists' },
  { id: 'wrist_silver_bracelet', name: 'Silver Charm Bracelet', tag: 'Sterling Silver', slot: 'wrist', style: 'modern', swatch: '#dce4ef', splitBones: { L: 'Forearm_L', R: 'Forearm_R' }, focusCam: 'wrists' },
  { id: 'wrist_luxury_watch', name: 'Gold & Ivory Wristwatch', tag: 'Classic Watch', slot: 'wrist', style: 'modern', swatch: '#e5be60', splitBones: { L: 'Forearm_L' }, focusCam: 'wrists' },

  // ==================== RINGS (4) ====================
  { id: 'ring_diamond_solitaire', name: 'Diamond Solitaire Ring', tag: 'Left Ring Finger', slot: 'ring', style: 'modern', swatch: '#edf6ff', splitBones: { L: 'Hand_L' }, focusCam: 'wrists' },
  { id: 'ring_temple_gold', name: 'Antique Temple Gold Ring', tag: 'Traditional Ruby', slot: 'ring', style: 'traditional', swatch: '#c9962c', splitBones: { R: 'Hand_R' }, focusCam: 'wrists' },
  { id: 'ring_pearl_ruby', name: 'Royal Pearl & Gold Ring', tag: 'Classic Ring', slot: 'ring', style: 'traditional', swatch: '#f5efe3', splitBones: { L: 'Hand_L' }, focusCam: 'wrists' },
  { id: 'ring_minimal_band', name: 'Minimalist Rose Band', tag: 'Everyday Ring', slot: 'ring', style: 'modern', swatch: '#e8a290', splitBones: { R: 'Hand_R' }, focusCam: 'wrists' },

  // ==================== ANKLETS (3) ====================
  { id: 'anklet_gold_payal', name: 'Traditional Gold Payal', tag: 'Kolusu Anklets', slot: 'anklet', style: 'traditional', swatch: '#eab949', splitBones: { L: 'Shin_L', R: 'Shin_R' }, focusCam: 'ankles' },
  { id: 'anklet_silver_ghungroo', name: 'Silver Ghungroo Anklets', tag: 'Traditional Silver', slot: 'anklet', style: 'traditional', swatch: '#dfe6f0', splitBones: { L: 'Shin_L', R: 'Shin_R' }, focusCam: 'ankles' },
  { id: 'anklet_pearl_chain', name: 'Delicate Pearl Anklet', tag: 'Modern Chain', slot: 'anklet', style: 'modern', swatch: '#f7f2e7', splitBones: { L: 'Shin_L', R: 'Shin_R' }, focusCam: 'ankles' },

  // ==================== WAIST CHAINS & ARMLETS (3) ====================
  { id: 'waist_oddiyanam', name: 'Gold Oddiyanam Belt', tag: 'Traditional Waist', slot: 'waist', style: 'traditional', swatch: '#dfa832', bone: 'Spine', focusCam: 'full' },
  { id: 'waist_delicate_chain', name: 'Gold Kamarbandh Chain', tag: 'Pearl Waist Chain', slot: 'waist', style: 'traditional', swatch: '#f0ca68', bone: 'Spine', focusCam: 'full' },
  { id: 'armlet_gold_vanki', name: 'South Indian Gold Vanki', tag: 'Traditional Armlets', slot: 'armlet', style: 'traditional', swatch: '#e5b23e', splitBones: { L: 'UpperArm_L', R: 'UpperArm_R' }, focusCam: 'full' },
];

export const JEWELLERY_BY_ID = new Map<string, JewelleryItem>(
  JEWELLERY_CATALOG.map((j) => [j.id, j])
);

export interface JewelleryLookPreset {
  id: string;
  name: string;
  desc: string;
  hairAccessories: string[];
  jewellery: string[];
}

export const JEWELLERY_LOOK_PRESETS: JewelleryLookPreset[] = [
  {
    id: 'kerala_traditional',
    name: 'Kerala Traditional',
    desc: 'Kasavu gold necklace, Jimikki earrings, gold bangles & payal',
    hairAccessories: ['acc_mullappoo_ears'],
    jewellery: ['neck_palakka_mala', 'ear_kerala_gold', 'wrist_gold_bangles', 'anklet_gold_payal'],
  },
  {
    id: 'south_indian_bridal',
    name: 'South Indian Bridal',
    desc: 'Bridal Haram, Jhumkas, Ruby Bangles, Oddiyanam & Vanki',
    hairAccessories: ['acc_maang_tikka', 'acc_mullappoo_bun', 'acc_gold_rakodi'],
    jewellery: ['neck_bridal_layered', 'ear_bridal_jhumka', 'wrist_bridal_bangles', 'waist_oddiyanam', 'armlet_gold_vanki', 'ring_temple_gold'],
  },
  {
    id: 'modern_elegant',
    name: 'Modern Elegant',
    desc: 'Delicate pendant, pearl studs, luxury watch & solitaire ring',
    hairAccessories: ['acc_crystal_hair_clip'],
    jewellery: ['neck_simple_pendant', 'ear_pearl_studs', 'wrist_luxury_watch', 'ring_diamond_solitaire'],
  },
];
