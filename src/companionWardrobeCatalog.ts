import * as THREE from 'three';

export type WardrobeCharacterTab = 'sishna' | 'aswin' | 'sahishna';

// ==================== ASWIN MALE WARDROBE ====================

export type AswinCategoryId =
  | 'casual'
  | 'college'
  | 'traditional'
  | 'formal'
  | 'special'
  | 'accessories';

export type AswinFabricPattern =
  | 'solid'
  | 'check_plaid'
  | 'vertical_stripe'
  | 'polo_collar'
  | 'hoodie_knit'
  | 'kasavu_gold'
  | 'kurta_embroidered'
  | 'suit_tailored'
  | 'sport_stripe'
  | 'winter_quilt'
  | 'cyber_neon'
  | 'space_suit'
  | 'dive_suit'
  | 'beach_floral';

export type AswinGarmentOverlay =
  | 'none'
  | 'mundu_wrap'
  | 'kurta_hem'
  | 'blazer_tie'
  | 'blazer_bowtie'
  | 'hoodie_hood'
  | 'winter_scarf'
  | 'neon_collar'
  | 'space_gear'
  | 'dive_gear'
  | 'varsity_trim';

export interface AswinOutfitDef {
  id: string;
  name: string;
  category: Exclude<AswinCategoryId, 'accessories'>;
  subtitle: string;
  topColor: string;
  topAccent: string;
  bottomColor: string;
  bottomAccent: string;
  shoeColor: string;
  soleColor: string;
  pattern: AswinFabricPattern;
  overlay: AswinGarmentOverlay;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  worldTags?: string[];
  isDefault?: boolean;
}

export type AswinAccessorySlot = 'watch' | 'glasses' | 'belt' | 'footwear' | 'outer' | 'bag';

export interface AswinAccessoryDef {
  id: string;
  name: string;
  slot: AswinAccessorySlot;
  subtitle: string;
  color: string;
  accent: string;
  icon: string;
  shoeOverride?: { body: string; sole: string };
}

export interface AswinWardrobeState {
  outfitId: string;
  accessories: string[];
}

export const DEFAULT_ASWIN_WARDROBE: AswinWardrobeState = {
  outfitId: 'aswin_default_casual',
  accessories: [],
};

export const ASWIN_WARDROBE_CATEGORIES: Array<{ id: AswinCategoryId; label: string; icon: string }> = [
  { id: 'casual', label: 'Casual Wear', icon: '👕' },
  { id: 'college', label: 'College Wear', icon: '🎓' },
  { id: 'traditional', label: 'Traditional', icon: '🪷' },
  { id: 'formal', label: 'Formal Wear', icon: '👔' },
  { id: 'special', label: 'Special Outfits', icon: '✨' },
  { id: 'accessories', label: 'Accessories', icon: '⌚' },
];

export const ASWIN_OUTFITS: AswinOutfitDef[] = [
  // A. CASUAL WEAR
  {
    id: 'aswin_default_casual',
    name: 'Signature Slate Shirt & Denim',
    category: 'casual',
    subtitle: 'Aswin’s classic everyday look',
    topColor: '#3a4a63',
    topAccent: '#6b7f9e',
    bottomColor: '#25334a',
    bottomAccent: '#1a2436',
    shoeColor: '#181a20',
    soleColor: '#eae8e2',
    pattern: 'solid',
    overlay: 'none',
    worldTags: ['sishnas_mansion', 'huggamug_cafe'],
    isDefault: true,
  },
  {
    id: 'aswin_casual_tee_jeans',
    name: 'Graphite Graphic Tee & Indigo Jeans',
    category: 'casual',
    subtitle: 'Relaxed cotton tee with washed jeans',
    topColor: '#2e3440',
    topAccent: '#e8b058',
    bottomColor: '#36547a',
    bottomAccent: '#29405e',
    shoeColor: '#e8eaef',
    soleColor: '#d0d4dc',
    pattern: 'solid',
    overlay: 'none',
    worldTags: ['huggamug_cafe', 'sishnas_mansion', 'dream_carnival'],
  },
  {
    id: 'aswin_casual_polo',
    name: 'Forest Green Polo & Beige Chinos',
    category: 'casual',
    subtitle: 'Breathable pique polo with tailored chinos',
    topColor: '#1f5642',
    topAccent: '#e6d3a8',
    bottomColor: '#cbb896',
    bottomAccent: '#b09a76',
    shoeColor: '#5c3c24',
    soleColor: '#eee6d8',
    pattern: 'polo_collar',
    overlay: 'none',
    worldTags: ['huggamug_cafe', 'royal_garden', 'sishnas_mansion'],
  },
  {
    id: 'aswin_casual_plaid',
    name: 'Burgundy Flannel Check & Charcoal',
    category: 'casual',
    subtitle: 'Soft woven check shirt & tapered trousers',
    topColor: '#6e2230',
    topAccent: '#1f2330',
    bottomColor: '#2d313c',
    bottomAccent: '#1e212a',
    shoeColor: '#2b2420',
    soleColor: '#ded8cc',
    pattern: 'check_plaid',
    overlay: 'none',
    worldTags: ['huggamug_cafe', 'mystery_forest'],
  },
  {
    id: 'aswin_casual_oversized',
    name: 'Sandstone Oversized Linen Shirt',
    category: 'casual',
    subtitle: 'Breezy dropped-shoulder shirt & olive cargos',
    topColor: '#d9c5a8',
    topAccent: '#b59d7c',
    bottomColor: '#48543c',
    bottomAccent: '#36402c',
    shoeColor: '#dcd5c7',
    soleColor: '#bfb5a2',
    pattern: 'vertical_stripe',
    overlay: 'none',
    worldTags: ['huggamug_cafe', 'paradise_island', 'starlight_beach'],
  },
  {
    id: 'aswin_casual_hoodie',
    name: 'Midnight Teal Street Hoodie',
    category: 'casual',
    subtitle: 'Cozy fleece hoodie with dark joggers',
    topColor: '#1b4f5c',
    topAccent: '#82d8e8',
    bottomColor: '#232833',
    bottomAccent: '#363d4d',
    shoeColor: '#f0f2f5',
    soleColor: '#cfd5df',
    pattern: 'hoodie_knit',
    overlay: 'hoodie_hood',
    worldTags: ['dream_carnival', 'huggamug_cafe', 'sishnas_mansion'],
  },
  {
    id: 'aswin_casual_sweatshirt',
    name: 'Heather Oatmeal Crew Sweatshirt',
    category: 'casual',
    subtitle: 'Warm knit sweatshirt & navy denim',
    topColor: '#b9aea0',
    topAccent: '#4b5b78',
    bottomColor: '#253958',
    bottomAccent: '#1c2b44',
    shoeColor: '#3a3c42',
    soleColor: '#e8e8e6',
    pattern: 'hoodie_knit',
    overlay: 'none',
    worldTags: ['sishnas_mansion', 'huggamug_cafe'],
  },
  {
    id: 'aswin_casual_varsity',
    name: 'Navy & Cream Varsity Jacket',
    category: 'casual',
    subtitle: 'Classic campus bomber with dark jeans',
    topColor: '#1d2d52',
    topAccent: '#f2e8d4',
    bottomColor: '#222a38',
    bottomAccent: '#171c26',
    shoeColor: '#1e222b',
    soleColor: '#f4f4f0',
    pattern: 'sport_stripe',
    overlay: 'varsity_trim',
    worldTags: ['dream_carnival', 'jyothi_engineering_college', 'gec_thrissur'],
  },

  // B. COLLEGE WEAR
  {
    id: 'aswin_college_formal',
    name: 'Crisp Sky-Blue Engineering Shirt',
    category: 'college',
    subtitle: 'Neat formal college shirt & navy trousers',
    topColor: '#8ebae0',
    topAccent: '#eef6ff',
    bottomColor: '#202b40',
    bottomAccent: '#151d2c',
    shoeColor: '#2c1e16',
    soleColor: '#1b1410',
    pattern: 'vertical_stripe',
    overlay: 'none',
    worldTags: ['jyothi_engineering_college', 'gec_thrissur', 'rapid_tech'],
  },
  {
    id: 'aswin_college_check',
    name: 'Blue-White Campus Check Shirt',
    category: 'college',
    subtitle: 'Everyday engineering college check & dark jeans',
    topColor: '#3b6ca8',
    topAccent: '#e6effa',
    bottomColor: '#28364e',
    bottomAccent: '#1d283b',
    shoeColor: '#22242a',
    soleColor: '#e6e6e2',
    pattern: 'check_plaid',
    overlay: 'none',
    worldTags: ['jyothi_engineering_college', 'gec_thrissur', 'rapid_tech'],
  },
  {
    id: 'aswin_college_smartcasual',
    name: 'Ivory Oxford & Charcoal Slacks',
    category: 'college',
    subtitle: 'Smart-casual seminar & project-day attire',
    topColor: '#e8e4da',
    topAccent: '#6a7a96',
    bottomColor: '#363b45',
    bottomAccent: '#262a32',
    shoeColor: '#482d1e',
    soleColor: '#261a12',
    pattern: 'solid',
    overlay: 'none',
    worldTags: ['jyothi_engineering_college', 'gec_thrissur', 'rapid_tech'],
  },
  {
    id: 'aswin_college_techpolo',
    name: 'Rapid Tech Navy Project Polo',
    category: 'college',
    subtitle: 'Practical workshop polo & utility chinos',
    topColor: '#1d365c',
    topAccent: '#48c6ef',
    bottomColor: '#585c54',
    bottomAccent: '#41453e',
    shoeColor: '#2c3038',
    soleColor: '#d8dce2',
    pattern: 'polo_collar',
    overlay: 'none',
    worldTags: ['rapid_tech', 'jyothi_engineering_college', 'gec_thrissur'],
  },

  // C. TRADITIONAL WEAR
  {
    id: 'aswin_trad_kasavu_mundu',
    name: 'Kerala Kasavu Mundu & Ivory Shirt',
    category: 'traditional',
    subtitle: 'Classic golden-border Kasavu mundu & silk shirt',
    topColor: '#f7f1e1',
    topAccent: '#d9ad42',
    bottomColor: '#f6efe0',
    bottomAccent: '#d8aa3b',
    shoeColor: '#5c381c',
    soleColor: '#3d2410',
    pattern: 'kasavu_gold',
    overlay: 'mundu_wrap',
    worldTags: ['sishnas_mansion', 'jyothi_engineering_college', 'gec_thrissur', 'grand_night_bazaar'],
  },
  {
    id: 'aswin_trad_maroon_mundu',
    name: 'Festive Maroon Kurta & Kasavu Mundu',
    category: 'traditional',
    subtitle: 'Rich Onam & Vishu Kerala traditional set',
    topColor: '#7a1c2e',
    topAccent: '#e2b850',
    bottomColor: '#f6efe0',
    bottomAccent: '#d9ad42',
    shoeColor: '#4a2b16',
    soleColor: '#2e1a0c',
    pattern: 'kurta_embroidered',
    overlay: 'mundu_wrap',
    worldTags: ['sishnas_mansion', 'birthday_surprise_island', 'grand_night_bazaar'],
  },
  {
    id: 'aswin_trad_royal_kurta',
    name: 'Royal Peacock Silk Kurta & Trousers',
    category: 'traditional',
    subtitle: 'Embroidered festive kurta with ivory churidar',
    topColor: '#165260',
    topAccent: '#e6c064',
    bottomColor: '#efe7d5',
    bottomAccent: '#d6c8ad',
    shoeColor: '#663f1f',
    soleColor: '#3d2511',
    pattern: 'kurta_embroidered',
    overlay: 'kurta_hem',
    worldTags: ['birthday_surprise_island', 'moonlit_castle', 'grand_night_bazaar'],
  },
  {
    id: 'aswin_trad_saffron_kurta',
    name: 'Warm Mustard Festive Kurta Set',
    category: 'traditional',
    subtitle: 'Handloom cotton-silk kurta & cream trousers',
    topColor: '#c98a28',
    topAccent: '#fff0c8',
    bottomColor: '#f2ead8',
    bottomAccent: '#dad0bc',
    shoeColor: '#5e391b',
    soleColor: '#382210',
    pattern: 'kurta_embroidered',
    overlay: 'kurta_hem',
    worldTags: ['grand_night_bazaar', 'royal_garden', 'sishnas_mansion'],
  },

  // D. FORMAL WEAR
  {
    id: 'aswin_formal_navy_suit',
    name: 'Royal Navy Tailored Suit',
    category: 'formal',
    subtitle: 'Structured navy blazer, crisp shirt & silk tie',
    topColor: '#1b2844',
    topAccent: '#f2f5fa',
    bottomColor: '#18233c',
    bottomAccent: '#10182b',
    shoeColor: '#1a1512',
    soleColor: '#120e0c',
    pattern: 'suit_tailored',
    overlay: 'blazer_tie',
    worldTags: ['sishnas_mansion', 'moonlit_castle', 'birthday_surprise_island'],
  },
  {
    id: 'aswin_formal_charcoal_blazer',
    name: 'Charcoal Executive Blazer & Slacks',
    category: 'formal',
    subtitle: 'Modern slim-fit blazer with burgundy tie',
    topColor: '#343840',
    topAccent: '#8e2840',
    bottomColor: '#2c3038',
    bottomAccent: '#1f2228',
    shoeColor: '#2b1b12',
    soleColor: '#1a100a',
    pattern: 'suit_tailored',
    overlay: 'blazer_tie',
    worldTags: ['sishnas_mansion', 'rapid_tech'],
  },
  {
    id: 'aswin_formal_tuxedo',
    name: 'Midnight Gala Tuxedo',
    category: 'formal',
    subtitle: 'Satin-lapel black tuxedo with crisp bow-tie',
    topColor: '#14161e',
    topAccent: '#ffffff',
    bottomColor: '#12141b',
    bottomAccent: '#0c0d12',
    shoeColor: '#111114',
    soleColor: '#0b0b0e',
    pattern: 'suit_tailored',
    overlay: 'blazer_bowtie',
    worldTags: ['birthday_surprise_island', 'moonlit_castle'],
  },
  {
    id: 'aswin_formal_business_crisp',
    name: 'White Business Shirt & Slate Trousers',
    category: 'formal',
    subtitle: 'Sharp button-down shirt & polished oxfords',
    topColor: '#f2f4f8',
    topAccent: '#364d74',
    bottomColor: '#3a404d',
    bottomAccent: '#282d38',
    shoeColor: '#362114',
    soleColor: '#1c110a',
    pattern: 'solid',
    overlay: 'none',
    worldTags: ['rapid_tech', 'sishnas_mansion'],
  },

  // E. SPECIAL OUTFITS
  {
    id: 'aswin_special_birthday',
    name: 'Birthday Velvet Celebration Blazer',
    category: 'special',
    subtitle: 'Deep wine-purple velvet blazer with gold lapel trim',
    topColor: '#4c1d4b',
    topAccent: '#f4c868',
    bottomColor: '#1b1826',
    bottomAccent: '#12101a',
    shoeColor: '#1b161c',
    soleColor: '#120e12',
    pattern: 'suit_tailored',
    overlay: 'blazer_bowtie',
    worldTags: ['birthday_surprise_island'],
  },
  {
    id: 'aswin_special_wedding_sherwani',
    name: 'Ivory & Gold Royal Sherwani',
    category: 'special',
    subtitle: 'Regal embroidered wedding guest ensemble',
    topColor: '#efe6d0',
    topAccent: '#d6a43c',
    bottomColor: '#e6dbc2',
    bottomAccent: '#c8b896',
    shoeColor: '#6d4420',
    soleColor: '#422812',
    pattern: 'kurta_embroidered',
    overlay: 'kurta_hem',
    worldTags: ['moonlit_castle', 'royal_garden', 'birthday_surprise_island'],
  },
  {
    id: 'aswin_special_beach',
    name: 'Tropical Breeze Linen Shirt & Shorts',
    category: 'special',
    subtitle: 'Light coastal palm-print shirt for island sun',
    topColor: '#46a8b8',
    topAccent: '#f8e6b4',
    bottomColor: '#dfd2b8',
    bottomAccent: '#c4b496',
    shoeColor: '#8c6239',
    soleColor: '#6b4a2b',
    pattern: 'beach_floral',
    overlay: 'none',
    worldTags: ['paradise_island', 'starlight_beach'],
  },
  {
    id: 'aswin_special_sports',
    name: 'Cobalt Athletic Tracksuit',
    category: 'special',
    subtitle: 'Breathable running top & tapered track pants',
    topColor: '#1e5cb3',
    topAccent: '#62e8ff',
    bottomColor: '#1b2434',
    bottomAccent: '#62e8ff',
    shoeColor: '#2878e0',
    soleColor: '#f2f6ff',
    pattern: 'sport_stripe',
    overlay: 'none',
    worldTags: ['paradise_island', 'dream_carnival'],
  },
  {
    id: 'aswin_special_travel',
    name: 'Explorer Khaki Field Jacket',
    category: 'special',
    subtitle: 'Adventure-ready multi-pocket travel outfit',
    topColor: '#6b5c42',
    topAccent: '#d6bc8e',
    bottomColor: '#3a3d34',
    bottomAccent: '#282b24',
    shoeColor: '#523822',
    soleColor: '#2c1e12',
    pattern: 'solid',
    overlay: 'varsity_trim',
    worldTags: ['mystery_forest', 'paradise_island'],
  },
  {
    id: 'aswin_special_winter_snow',
    name: 'Arctic Alpine Snow Parka',
    category: 'special',
    subtitle: 'Insulated quilted parka & thermal snow trousers',
    topColor: '#234a78',
    topAccent: '#e2effc',
    bottomColor: '#262d3a',
    bottomAccent: '#465266',
    shoeColor: '#402c1e',
    soleColor: '#1e1610',
    pattern: 'winter_quilt',
    overlay: 'winter_scarf',
    worldTags: ['ice_land'],
  },
  {
    id: 'aswin_special_neon_cyber',
    name: 'Neon City Cyber Tech Jacket',
    category: 'special',
    subtitle: 'Sleek futuristic jacket with cyan luminous trim',
    topColor: '#181c30',
    topAccent: '#38f0ff',
    bottomColor: '#141828',
    bottomAccent: '#38f0ff',
    shoeColor: '#161a2c',
    soleColor: '#38f0ff',
    pattern: 'cyber_neon',
    overlay: 'neon_collar',
    emissive: '#0e6678',
    emissiveIntensity: 0.32,
    worldTags: ['neon_city'],
  },
  {
    id: 'aswin_special_galaxy_space',
    name: 'Starlight Space Exploration Suit',
    category: 'special',
    subtitle: 'Pressurised astronaut suit with visor & thruster pack',
    topColor: '#e4eaf5',
    topAccent: '#2b6ee0',
    bottomColor: '#d4dceb',
    bottomAccent: '#2b6ee0',
    shoeColor: '#c4cee0',
    soleColor: '#3a4660',
    pattern: 'space_suit',
    overlay: 'space_gear',
    metalness: 0.25,
    roughness: 0.35,
    worldTags: ['galaxy_zone'],
  },
  {
    id: 'aswin_special_underwater',
    name: 'Deep-Sea Diving Exploration Suit',
    category: 'special',
    subtitle: 'Hydrodynamic neoprene wetsuit with oxygen tanks',
    topColor: '#163a52',
    topAccent: '#2ee2e8',
    bottomColor: '#122c3e',
    bottomAccent: '#2ee2e8',
    shoeColor: '#102432',
    soleColor: '#2ee2e8',
    pattern: 'dive_suit',
    overlay: 'dive_gear',
    roughness: 0.32,
    worldTags: ['underwater_world'],
  },
];

export const ASWIN_ACCESSORIES: AswinAccessoryDef[] = [
  { id: 'aswin_acc_watch_silver', name: 'Silver Chronograph Watch', slot: 'watch', subtitle: 'Brushed steel wrist timepiece', color: '#cfd8e6', accent: '#203860', icon: '⌚' },
  { id: 'aswin_acc_watch_gold', name: 'Classic Gold Dress Watch', slot: 'watch', subtitle: 'Warm gold watch with leather strap', color: '#e6bc58', accent: '#4a2c16', icon: '⌚' },
  { id: 'aswin_acc_glasses_aviator', name: 'Classic Dark Aviators', slot: 'glasses', subtitle: 'Sleek tinted sunglasses', color: '#1b1d24', accent: '#d8b458', icon: '🕶️' },
  { id: 'aswin_acc_glasses_smart', name: 'Smart Clear Frames', slot: 'glasses', subtitle: 'Lightweight campus spectacles', color: '#2b303c', accent: '#a8d8ff', icon: '👓' },
  { id: 'aswin_acc_glasses_cyber', name: 'Neon Cyan Visor Shades', slot: 'glasses', subtitle: 'Futuristic glowing visor', color: '#24e6ff', accent: '#0a2238', icon: '🥽' },
  { id: 'aswin_acc_belt_brown', name: 'Cognac Leather Belt', slot: 'belt', subtitle: 'Hand-stitched belt & brass buckle', color: '#5e361c', accent: '#e2bd5a', icon: '🎗️' },
  { id: 'aswin_acc_belt_black', name: 'Obsidian Formal Belt', slot: 'belt', subtitle: 'Polished black belt & silver clasp', color: '#1a1c22', accent: '#dce2ec', icon: '🎗️' },
  { id: 'aswin_acc_shoe_sneakers', name: 'Crisp White Sneakers', slot: 'footwear', subtitle: 'Clean everyday streetwear sneakers', color: '#f2f4f8', accent: '#d6dce6', icon: '👟', shoeOverride: { body: '#f2f4f8', sole: '#d4dae4' } },
  { id: 'aswin_acc_shoe_oxfords', name: 'Polished Leather Oxfords', slot: 'footwear', subtitle: 'Classic formal dress shoes', color: '#382012', accent: '#1e1008', icon: '👞', shoeOverride: { body: '#382012', sole: '#1e1008' } },
  { id: 'aswin_acc_shoe_sandals', name: 'Kerala Leather Sandals', slot: 'footwear', subtitle: 'Traditional warm brown sandals', color: '#784824', accent: '#4e2e16', icon: '🩴', shoeOverride: { body: '#784824', sole: '#4e2e16' } },
  { id: 'aswin_acc_bag_backpack', name: 'Campus Explorer Backpack', slot: 'bag', subtitle: 'Compact slate engineering backpack', color: '#2b364a', accent: '#e2b858', icon: '🎒' },
];

// ==================== SAHISHNA CHILD WARDROBE ====================

export type SahishnaCategoryId =
  | 'casual'
  | 'traditional'
  | 'special'
  | 'accessories';

export type SahishnaFabricPattern =
  | 'solid'
  | 'polka_dots'
  | 'floral_garden'
  | 'striped_playful'
  | 'kasavu_pavada'
  | 'silk_brocade'
  | 'party_sparkle'
  | 'winter_knit'
  | 'sport_active'
  | 'cyber_star'
  | 'space_junior'
  | 'dive_junior';

export type SahishnaGarmentOverlay =
  | 'none'
  | 'pavada_skirt'
  | 'party_frock'
  | 'winter_scarf'
  | 'fairy_wings'
  | 'neon_stars'
  | 'space_gear'
  | 'dive_gear';

export interface SahishnaOutfitDef {
  id: string;
  name: string;
  category: Exclude<SahishnaCategoryId, 'accessories'>;
  subtitle: string;
  topColor: string;
  topAccent: string;
  bottomColor: string;
  bottomAccent: string;
  hairbandColor: string;
  shoeColor: string;
  pattern: SahishnaFabricPattern;
  overlay: SahishnaGarmentOverlay;
  emissive?: string;
  emissiveIntensity?: number;
  worldTags?: string[];
  isDefault?: boolean;
}

export type SahishnaAccessorySlot = 'hairband' | 'clips' | 'jewellery' | 'footwear' | 'bag';

export interface SahishnaAccessoryDef {
  id: string;
  name: string;
  slot: SahishnaAccessorySlot;
  subtitle: string;
  color: string;
  accent: string;
  icon: string;
  shoeOverride?: string;
  hairbandOverride?: string;
}

export interface SahishnaWardrobeState {
  outfitId: string;
  accessories: string[];
}

export const DEFAULT_SAHISHNA_WARDROBE: SahishnaWardrobeState = {
  outfitId: 'sahishna_default_lavender',
  accessories: [],
};

export const SAHISHNA_WARDROBE_CATEGORIES: Array<{ id: SahishnaCategoryId; label: string; icon: string }> = [
  { id: 'casual', label: 'Casual Wear', icon: '🎀' },
  { id: 'traditional', label: 'Traditional', icon: '🌸' },
  { id: 'special', label: 'Special Outfits', icon: '✨' },
  { id: 'accessories', label: 'Accessories', icon: '🦋' },
];

export const SAHISHNA_OUTFITS: SahishnaOutfitDef[] = [
  // A. CASUAL WEAR (Age-appropriate, modest, playful)
  {
    id: 'sahishna_default_lavender',
    name: 'Signature Lavender Tunic & Cream Leggings',
    category: 'casual',
    subtitle: 'Sahishna’s approved everyday look',
    topColor: '#b798d6',
    topAccent: '#efe6fa',
    bottomColor: '#e8dec9',
    bottomAccent: '#d6c8ad',
    hairbandColor: '#bd9ee0',
    shoeColor: '#704224',
    pattern: 'solid',
    overlay: 'none',
    worldTags: ['sishnas_mansion', 'huggamug_cafe'],
    isDefault: true,
  },
  {
    id: 'sahishna_casual_mint_tee',
    name: 'Mint Butterfly Tee & Soft Jeans',
    category: 'casual',
    subtitle: 'Comfortable cotton T-shirt & sky-blue denim',
    topColor: '#7fd4b8',
    topAccent: '#ffffff',
    bottomColor: '#4870a0',
    bottomAccent: '#36567d',
    hairbandColor: '#7fd4b8',
    shoeColor: '#f2f4f8',
    pattern: 'polka_dots',
    overlay: 'none',
    worldTags: ['huggamug_cafe', 'dream_carnival', 'sishnas_mansion'],
  },
  {
    id: 'sahishna_casual_peach_skirt',
    name: 'Peach Polka Top & Navy Skirt',
    category: 'casual',
    subtitle: 'Cheerful top with modest pleated skirt',
    topColor: '#f5a98e',
    topAccent: '#fff6f0',
    bottomColor: '#2a3d66',
    bottomAccent: '#f5a98e',
    hairbandColor: '#f5a98e',
    shoeColor: '#f0e6dc',
    pattern: 'polka_dots',
    overlay: 'pavada_skirt',
    worldTags: ['huggamug_cafe', 'dream_carnival', 'royal_garden'],
  },
  {
    id: 'sahishna_casual_daisy_frock',
    name: 'Sunny Daisy Everyday Frock',
    category: 'casual',
    subtitle: 'Soft butter-yellow floral cotton dress',
    topColor: '#f6d878',
    topAccent: '#ffffff',
    bottomColor: '#f6d878',
    bottomAccent: '#fff8de',
    hairbandColor: '#f4c848',
    shoeColor: '#f5f2eb',
    pattern: 'floral_garden',
    overlay: 'party_frock',
    worldTags: ['royal_garden', 'paradise_island', 'sishnas_mansion'],
  },
  {
    id: 'sahishna_casual_striped_set',
    name: 'Berry Striped Two-Piece Play Set',
    category: 'casual',
    subtitle: 'Playful striped tunic & comfy soft trousers',
    topColor: '#e06d94',
    topAccent: '#fff2f7',
    bottomColor: '#3f4b6e',
    bottomAccent: '#2d3752',
    hairbandColor: '#e06d94',
    shoeColor: '#f4f4f6',
    pattern: 'striped_playful',
    overlay: 'none',
    worldTags: ['dream_carnival', 'huggamug_cafe'],
  },

  // B. TRADITIONAL WEAR (Child-appropriate Kerala & Festive)
  {
    id: 'sahishna_trad_kasavu_pavada',
    name: 'Kerala Kasavu Pattu Pavada',
    category: 'traditional',
    subtitle: 'Ivory & gold-border pavada with crimson silk blouse',
    topColor: '#a81c36',
    topAccent: '#f2ca58',
    bottomColor: '#f8f2e2',
    bottomAccent: '#e2b644',
    hairbandColor: '#e2b644',
    shoeColor: '#8c5628',
    pattern: 'kasavu_pavada',
    overlay: 'pavada_skirt',
    worldTags: ['sishnas_mansion', 'grand_night_bazaar', 'birthday_surprise_island'],
  },
  {
    id: 'sahishna_trad_magenta_pavada',
    name: 'Royal Magenta & Gold Pattu Pavada',
    category: 'traditional',
    subtitle: 'Vibrant silk blouse & zari-hemmed traditional skirt',
    topColor: '#1e6e58',
    topAccent: '#f2ca58',
    bottomColor: '#c2286c',
    bottomAccent: '#f2ca58',
    hairbandColor: '#f2ca58',
    shoeColor: '#9c6828',
    pattern: 'silk_brocade',
    overlay: 'pavada_skirt',
    worldTags: ['sishnas_mansion', 'birthday_surprise_island', 'grand_night_bazaar'],
  },
  {
    id: 'sahishna_trad_peacock_skirt',
    name: 'Peacock Blue Festive Skirt & Blouse',
    category: 'traditional',
    subtitle: 'Graceful brocade traditional skirt for celebrations',
    topColor: '#d98a26',
    topAccent: '#fff0c4',
    bottomColor: '#176c7c',
    bottomAccent: '#f0c85c',
    hairbandColor: '#f0c85c',
    shoeColor: '#7a4a24',
    pattern: 'silk_brocade',
    overlay: 'pavada_skirt',
    worldTags: ['grand_night_bazaar', 'moonlit_castle'],
  },
  {
    id: 'sahishna_trad_pastel_churidar',
    name: 'Rose-Peach Junior Churidar Set',
    category: 'traditional',
    subtitle: 'Comfortable modest embroidered child churidar',
    topColor: '#e88aa0',
    topAccent: '#f8e0a4',
    bottomColor: '#f5ebd8',
    bottomAccent: '#e6d6b8',
    hairbandColor: '#e88aa0',
    shoeColor: '#8e5c30',
    pattern: 'floral_garden',
    overlay: 'none',
    worldTags: ['sishnas_mansion', 'jyothi_engineering_college', 'gec_thrissur'],
  },

  // C. SPECIAL OUTFITS
  {
    id: 'sahishna_special_birthday',
    name: 'Blossom Princess Birthday Dress',
    category: 'special',
    subtitle: 'Soft rose-gold layered celebration frock',
    topColor: '#f490b8',
    topAccent: '#ffe8a8',
    bottomColor: '#f6a8c8',
    bottomAccent: '#ffe8a8',
    hairbandColor: '#ffe08a',
    shoeColor: '#f6dce8',
    pattern: 'party_sparkle',
    overlay: 'party_frock',
    worldTags: ['birthday_surprise_island'],
  },
  {
    id: 'sahishna_special_party',
    name: 'Starlight Periwinkle Party Frock',
    category: 'special',
    subtitle: 'Twinkling pastel blue celebration dress',
    topColor: '#7c96eb',
    topAccent: '#f4f7ff',
    bottomColor: '#8aa4f2',
    bottomAccent: '#e8efff',
    hairbandColor: '#d8e4ff',
    shoeColor: '#e6ecff',
    pattern: 'party_sparkle',
    overlay: 'party_frock',
    worldTags: ['birthday_surprise_island', 'dream_carnival', 'moonlit_castle'],
  },
  {
    id: 'sahishna_special_garden',
    name: 'Meadow Blossom Garden Sundress',
    category: 'special',
    subtitle: 'Breezy botanical-print outdoor dress',
    topColor: '#88cf96',
    topAccent: '#fff4d4',
    bottomColor: '#98db9f',
    bottomAccent: '#fff4d4',
    hairbandColor: '#f6b4c8',
    shoeColor: '#efe6d4',
    pattern: 'floral_garden',
    overlay: 'party_frock',
    worldTags: ['royal_garden', 'mystery_forest'],
  },
  {
    id: 'sahishna_special_beach',
    name: 'Coral Shell Beach Outfit',
    category: 'special',
    subtitle: 'Bright tropical sun-top & comfy beach shorts',
    topColor: '#ff8a78',
    topAccent: '#fff2cc',
    bottomColor: '#56c6d8',
    bottomAccent: '#e4fbff',
    hairbandColor: '#ff8a78',
    shoeColor: '#f8d888',
    pattern: 'striped_playful',
    overlay: 'none',
    worldTags: ['paradise_island', 'starlight_beach'],
  },
  {
    id: 'sahishna_special_fantasy',
    name: 'Paradise Fairy Blossom Dress',
    category: 'special',
    subtitle: 'Whimsical pastel fairy dress with soft gossamer wings',
    topColor: '#d496f5',
    topAccent: '#ffe8a8',
    bottomColor: '#e2b2fa',
    bottomAccent: '#ffe8a8',
    hairbandColor: '#ffe49e',
    shoeColor: '#f0d8ff',
    pattern: 'party_sparkle',
    overlay: 'fairy_wings',
    worldTags: ['paradise_island', 'mystery_forest', 'royal_garden'],
  },
  {
    id: 'sahishna_special_sports',
    name: 'Coral & Sky Active Sportswear',
    category: 'special',
    subtitle: 'Comfy athletic tee, joggers & running shoes',
    topColor: '#3ea8e8',
    topAccent: '#ff82a8',
    bottomColor: '#2a3652',
    bottomAccent: '#ff82a8',
    hairbandColor: '#ff82a8',
    shoeColor: '#ffffff',
    pattern: 'sport_active',
    overlay: 'none',
    worldTags: ['dream_carnival', 'paradise_island'],
  },
  {
    id: 'sahishna_special_winter',
    name: 'Berry Cozy Winter Snow Jacket',
    category: 'special',
    subtitle: 'Warm quilted snow parka & knitted scarf',
    topColor: '#d84a7e',
    topAccent: '#fff0f6',
    bottomColor: '#363c54',
    bottomAccent: '#586284',
    hairbandColor: '#ffd4e6',
    shoeColor: '#663c2c',
    pattern: 'winter_knit',
    overlay: 'winter_scarf',
    worldTags: ['ice_land'],
  },
  {
    id: 'sahishna_special_neon',
    name: 'Neon Starlight Cyber Jacket',
    category: 'special',
    subtitle: 'Playful glowing star-accent futuristic jacket',
    topColor: '#261e4a',
    topAccent: '#ff6ae0',
    bottomColor: '#1a1836',
    bottomAccent: '#58f2ff',
    hairbandColor: '#ff6ae0',
    shoeColor: '#241e46',
    pattern: 'cyber_star',
    overlay: 'neon_stars',
    emissive: '#6e1e64',
    emissiveIntensity: 0.30,
    worldTags: ['neon_city'],
  },
  {
    id: 'sahishna_special_underwater',
    name: 'Junior Coral Explorer Dive Suit',
    category: 'special',
    subtitle: 'Bright aqua wetsuit & kid-safe dive gear',
    topColor: '#248ea8',
    topAccent: '#ffbe68',
    bottomColor: '#1b6e84',
    bottomAccent: '#ffbe68',
    hairbandColor: '#ffbe68',
    shoeColor: '#18586b',
    pattern: 'dive_junior',
    overlay: 'dive_gear',
    worldTags: ['underwater_world'],
  },
  {
    id: 'sahishna_special_galaxy',
    name: 'Junior Star-Cadet Space Suit',
    category: 'special',
    subtitle: 'Pastel starlight astronaut suit with visor',
    topColor: '#ebeef8',
    topAccent: '#b478ff',
    bottomColor: '#dce2f4',
    bottomAccent: '#b478ff',
    hairbandColor: '#b478ff',
    shoeColor: '#cbd4ec',
    pattern: 'space_junior',
    overlay: 'space_gear',
    worldTags: ['galaxy_zone'],
  },
];

export const SAHISHNA_ACCESSORIES: SahishnaAccessoryDef[] = [
  { id: 'sahishna_acc_band_pearl', name: 'Lavender Pearl Hairband', slot: 'hairband', subtitle: 'Soft pastel headband with tiny pearls', color: '#c8a6ee', accent: '#fff8ec', icon: '👑', hairbandOverride: '#c8a6ee' },
  { id: 'sahishna_acc_band_bow', name: 'Rose Ribbon Bow Band', slot: 'hairband', subtitle: 'Sweet satin bow hairband', color: '#f278a8', accent: '#ffd8e8', icon: '🎀', hairbandOverride: '#f278a8' },
  { id: 'sahishna_acc_band_star', name: 'Golden Star Hairband', slot: 'hairband', subtitle: 'Sparkling golden star band', color: '#f4c858', accent: '#fff4c8', icon: '⭐', hairbandOverride: '#f4c858' },
  { id: 'sahishna_acc_clips_butterfly', name: 'Pastel Butterfly Hair Clips', slot: 'clips', subtitle: 'Pair of colourful butterfly clips', color: '#8ae0f8', accent: '#ff96c8', icon: '🦋' },
  { id: 'sahishna_acc_ribbons_twin', name: 'Twin Silk Ponytail Ribbons', slot: 'clips', subtitle: 'Festive bows for her twin ponytails', color: '#ff70a6', accent: '#ffe688', icon: '🎀' },
  { id: 'sahishna_acc_jewel_chain', name: 'Delicate Gold Star Necklace', slot: 'jewellery', subtitle: 'Child-sized dainty gold chain', color: '#f2c85c', accent: '#fff4d0', icon: '✨' },
  { id: 'sahishna_acc_jewel_bangles', name: 'Colourful Glass Bangles', slot: 'jewellery', subtitle: 'Festive pastel & gold wrist bangles', color: '#f082b4', accent: '#f4cc62', icon: '💫' },
  { id: 'sahishna_acc_shoe_sneakers', name: 'Cute White Sneakers', slot: 'footwear', subtitle: 'Comfy everyday walking sneakers', color: '#f5f6fa', accent: '#ffb2d0', icon: '👟', shoeOverride: '#f5f6fa' },
  { id: 'sahishna_acc_shoe_maryjane', name: 'Rose Party Mary Janes', slot: 'footwear', subtitle: 'Glossy celebration shoes', color: '#e678a4', accent: '#ffe4ee', icon: '🩰', shoeOverride: '#e678a4' },
  { id: 'sahishna_acc_shoe_sandals', name: 'Warm Honey Sandals', slot: 'footwear', subtitle: 'Traditional comfortable sandals', color: '#8a5428', accent: '#d6a45c', icon: '🩴', shoeOverride: '#8a5428' },
  { id: 'sahishna_acc_bag_bunny', name: 'Mini Pastel Bunny Backpack', slot: 'bag', subtitle: 'Adorable small backpack', color: '#f8b8d4', accent: '#ffffff', icon: '🎒' },
  { id: 'sahishna_acc_bag_star', name: 'Starlight Crossbody Pouch', slot: 'bag', subtitle: 'Cute little golden-star sling bag', color: '#9ec4f8', accent: '#ffe078', icon: '👜' },
];

export function hydrateAswinWardrobe(raw: unknown): AswinWardrobeState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ASWIN_WARDROBE, accessories: [] };
  const r = raw as Partial<AswinWardrobeState>;
  const validOutfit = ASWIN_OUTFITS.some((o) => o.id === r.outfitId)
    ? (r.outfitId as string)
    : DEFAULT_ASWIN_WARDROBE.outfitId;
  const validAccs = Array.isArray(r.accessories)
    ? r.accessories.filter((id) => ASWIN_ACCESSORIES.some((a) => a.id === id))
    : [];
  return { outfitId: validOutfit, accessories: validAccs };
}

export function hydrateSahishnaWardrobe(raw: unknown): SahishnaWardrobeState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] };
  const r = raw as Partial<SahishnaWardrobeState>;
  const validOutfit = SAHISHNA_OUTFITS.some((o) => o.id === r.outfitId)
    ? (r.outfitId as string)
    : DEFAULT_SAHISHNA_WARDROBE.outfitId;
  const validAccs = Array.isArray(r.accessories)
    ? r.accessories.filter((id) => SAHISHNA_ACCESSORIES.some((a) => a.id === id))
    : [];
  return { outfitId: validOutfit, accessories: validAccs };
}

export function getWorldSuggestionLabel(worldKey: string | null): string | null {
  if (!worldKey) return null;
  const map: Record<string, string> = {
    jyothi_engineering_college: 'College Wear, Casual & Traditional recommended for Jyothi Campus',
    gec_thrissur: 'College Wear, Casual & Traditional recommended for GEC Thrissur',
    rapid_tech: 'Smart-Casual & Tech Campus outfits recommended for Rapid Tech',
    huggamug_cafe: 'Casual & Cafe-friendly outfits recommended for Hugga Mug Cafe',
    sishnas_mansion: 'Casual, Comfortable, Traditional & Formal outfits for Sishna’s Mansion',
    paradise_island: 'Beachwear, Tropical & Breezy outfits recommended for Paradise Island',
    starlight_beach: 'Beachwear & Coastal outfits recommended for Starlight Beach',
    neon_city: 'Futuristic & Cyber-Modern outfits recommended for Neon City',
    ice_land: 'Warm Winter & Snow outfits recommended for Ice Land',
    underwater_world: 'Underwater Exploration Suits recommended for Underwater World',
    galaxy_zone: 'Space Exploration Suits recommended for Galaxy Zone',
    birthday_surprise_island: 'Birthday Celebration & Party outfits recommended for Birthday Island',
    dream_carnival: 'Playful Casual & Festive outfits recommended for Dream Carnival',
    royal_garden: 'Garden Floral & Traditional outfits recommended for Royal Garden',
    moonlit_castle: 'Formal, Royal & Festive outfits recommended for Moonlit Castle',
    grand_night_bazaar: 'Festive & Traditional outfits recommended for Grand Night Bazaar',
    mystery_forest: 'Explorer & Outdoor outfits recommended for Mystery Forest',
  };
  return map[worldKey] ?? null;
}

// ==================== PROCEDURAL PBR FABRIC TEXTURE GENERATOR ====================
// Lazily generates & caches 256x256 fabric textures per outfit ID so we never
// load all textures into VRAM simultaneously.

const fabricTexCache = new Map<string, THREE.CanvasTexture>();

export function getOrCreateFabricTexture(
  cacheKey: string,
  baseHex: string,
  accentHex: string,
  pattern: string
): THREE.CanvasTexture {
  const existing = fabricTexCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base cloth fill
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven linen/cotton micro-grain
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = '#000000';
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 1, 256);
  }
  ctx.globalAlpha = 1;

  if (pattern === 'check_plaid') {
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 256; i += 32) {
      ctx.fillRect(i, 0, 10, 256);
      ctx.fillRect(0, i, 256, 10);
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    for (let i = 16; i < 256; i += 32) {
      ctx.fillRect(i, 0, 2, 256);
      ctx.fillRect(0, i, 256, 2);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'vertical_stripe') {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = accentHex;
    for (let x = 0; x < 256; x += 14) {
      ctx.fillRect(x, 0, 4, 256);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'kasavu_gold' || pattern === 'kasavu_pavada') {
    // Rich golden Kerala kasavu zari bands
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 198, 256, 32);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(0, 194, 256, 4);
    ctx.fillRect(0, 230, 256, 4);
    ctx.fillStyle = '#9e6f18';
    for (let x = 8; x < 256; x += 16) {
      ctx.fillRect(x, 206, 6, 16);
    }
  } else if (pattern === 'kurta_embroidered' || pattern === 'silk_brocade') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    for (let y = 16; y < 256; y += 32) {
      for (let x = 16; x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 214, 256, 14);
    ctx.globalAlpha = 1;
  } else if (pattern === 'polka_dots') {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.72;
    for (let y = 16; y < 256; y += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 16;
      for (let x = 12 + offset; x < 256; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'floral_garden' || pattern === 'beach_floral') {
    for (let y = 20; y < 256; y += 44) {
      const off = (y / 44) % 2 === 0 ? 0 : 22;
      for (let x = 20 + off; x < 256; x += 44) {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.78;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'striped_playful' || pattern === 'sport_stripe' || pattern === 'sport_active') {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.65;
    for (let y = 0; y < 256; y += 28) {
      ctx.fillRect(0, y, 256, 8);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'winter_quilt' || pattern === 'winter_knit') {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 3;
    for (let y = 24; y < 256; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    for (let y = 10; y < 256; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'cyber_neon' || pattern === 'cyber_star') {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85;
    for (let i = 24; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'space_suit' || pattern === 'space_junior' || pattern === 'dive_suit' || pattern === 'dive_junior') {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 96, 256, 18);
    ctx.fillRect(0, 180, 256, 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 232, 232);
  } else if (pattern === 'party_sparkle') {
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 42; i++) {
      const sx = (i * 53 + 17) % 244 + 6;
      const sy = (i * 89 + 23) % 244 + 6;
      ctx.globalAlpha = 0.45 + (i % 4) * 0.14;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (pattern === 'suit_tailored') {
    // Crisp subtle pinstripe
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 0; x < 256; x += 12) {
      ctx.fillRect(x, 0, 1, 256);
    }
  } else if (pattern === 'polo_collar' || pattern === 'hoodie_knit') {
    // Subtle ribbed knit texture
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 256, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  fabricTexCache.set(cacheKey, tex);
  return tex;
}
