export type FacialExpression = 'neutral' | 'smile' | 'happy' | 'surprised' | 'talk';

export type BeautyCategory =
  | 'face_shape'
  | 'eyes'
  | 'eyebrows'
  | 'eye_makeup'
  | 'nose'
  | 'lips'
  | 'skin'
  | 'makeup_presets'
  | 'bindi'
  | 'nose_jewellery'
  | 'saved_looks';

export type EyeShapePreset = 'natural_almond' | 'large_expressive' | 'soft_round' | 'elongated' | 'soft_lifted';
export type LashStyle = 'natural' | 'wispy' | 'full_glam' | 'winged';
export type EyebrowShapePreset = 'natural_thick' | 'soft_arched' | 'straight' | 'rounded' | 'thin' | 'defined' | 'feathered';
export type EyelinerStyle = 'none' | 'natural_upper' | 'kajal_waterline' | 'classic_wing' | 'bold_wing' | 'smokey_kohl';
export type LipShapePreset = 'natural_sishna' | 'soft_full' | 'cupids_bow' | 'delicate';
export type LipstickFinish = 'matte' | 'satin' | 'glossy';
export type SkinUndertone = 'warm' | 'neutral' | 'cool';
export type BeautyMarkPlacement = 'none' | 'left_cheek' | 'right_cheek' | 'near_lip' | 'above_brow';
export type BindiDesign =
  | 'none'
  | 'small_black'
  | 'round_traditional'
  | 'tiny_teardrop'
  | 'kerala_traditional'
  | 'stone_crystal'
  | 'golden_temple'
  | 'designer_crescent'
  | 'bridal_ornamental';
export type NoseJewelStyle =
  | 'none'
  | 'gold_stud'
  | 'diamond_stud'
  | 'silver_stud'
  | 'floral_pin'
  | 'small_ring'
  | 'traditional_nath'
  | 'bridal_nath';
export type NoseJewelMetal = 'yellow_gold' | 'rose_gold' | 'silver' | 'diamond' | 'ruby' | 'emerald';

export interface BeautyState {
  // 1. Face Shape morphs (-1.0 to +1.0, 0 = Original Approved Sishna)
  faceWidth: number;
  cheekFullness: number;
  cheekboneDef: number;
  jawWidth: number;
  chinShape: number;
  chinLength: number;
  forehead: number;
  noseWidth: number;
  noseBridge: number;
  noseTip: number;

  // 2. Eyes & Eyelashes
  eyeShape: EyeShapePreset;
  irisColor: string;
  eyeSize: number;
  eyeSpacing: number;
  eyeTilt: number;
  lashStyle: LashStyle;
  lashLength: number;     // 0.65 .. 1.55 (default 1.0)
  lashThickness: number;  // 0.70 .. 1.50 (default 1.0)

  // 3. Eyebrows
  browShape: EyebrowShapePreset;
  browColor: string;
  browThickness: number;  // -1 .. +1 (0 = default)
  browHeight: number;     // -1 .. +1 (0 = default)
  browIntensity: number;  // 0 .. 1 (0 = pure natural reference)

  // 4. Eye Makeup
  eyeshadowColor: string;
  eyeshadowIntensity: number; // 0 .. 1
  eyelinerStyle: EyelinerStyle;
  eyelinerIntensity: number;  // 0 .. 1

  // 5. Lips & Lipstick
  lipShape: LipShapePreset;
  lipUpperFullness: number;   // -1 .. +1
  lipLowerFullness: number;   // -1 .. +1
  lipstickColor: string;
  lipstickFinish: LipstickFinish;
  lipstickIntensity: number;  // 0 .. 1 (0 = natural Sishna lips)
  lipLinerEnabled: boolean;

  // 6. Skin & Face Makeup
  skinTone: string;
  skinUndertone: SkinUndertone;
  skinBrightness: number;     // -0.14 .. +0.10 (safe natural range)
  blushColor: string;
  blushIntensity: number;     // 0 .. 1
  highlighterColor: string;
  highlighterIntensity: number; // 0 .. 1
  contourIntensity: number;   // 0 .. 1
  frecklesIntensity: number;  // 0 .. 1
  beautyMark: BeautyMarkPlacement;

  // 7. Bindi Studio
  bindiDesign: BindiDesign;
  bindiColor: string;
  bindiSize: number;          // 0.65 .. 1.65 (default 1.0)
  bindiYOffset: number;       // -1 .. +1 (micro vertical position)

  // 8. Nose Jewellery
  noseJewelStyle: NoseJewelStyle;
  noseJewelMetal: NoseJewelMetal;
  noseJewelSide: 'left' | 'right';
}

export interface SavedBeautyLook {
  id: string;
  name: string;
  createdAt: number;
  state: BeautyState;
}

/**
 * IMMUTABLE ORIGINAL APPROVED SISHNA APPEARANCE
 * Built from SISHNA FACE DETAILS reference sheet — always reversible via Reset Default Sishna.
 */
export const DEFAULT_BEAUTY_STATE: BeautyState = {
  faceWidth: 0,
  cheekFullness: 0,
  cheekboneDef: 0,
  jawWidth: 0,
  chinShape: 0,
  chinLength: 0,
  forehead: 0,
  noseWidth: 0,
  noseBridge: 0,
  noseTip: 0,

  eyeShape: 'natural_almond',
  irisColor: 'dark_brown',
  eyeSize: 0,
  eyeSpacing: 0,
  eyeTilt: 0,
  lashStyle: 'natural',
  lashLength: 1.0,
  lashThickness: 1.0,

  browShape: 'natural_thick',
  browColor: 'natural_black',
  browThickness: 0,
  browHeight: 0,
  browIntensity: 0,

  eyeshadowColor: 'soft_brown',
  eyeshadowIntensity: 0,
  eyelinerStyle: 'none',
  eyelinerIntensity: 0.65,

  lipShape: 'natural_sishna',
  lipUpperFullness: 0,
  lipLowerFullness: 0,
  lipstickColor: 'natural_pink',
  lipstickFinish: 'satin',
  lipstickIntensity: 0,
  lipLinerEnabled: false,

  skinTone: 'indian_fair_warm',
  skinUndertone: 'warm',
  skinBrightness: 0,
  blushColor: 'soft_rose',
  blushIntensity: 0,
  highlighterColor: 'champagne_gold',
  highlighterIntensity: 0,
  contourIntensity: 0,
  frecklesIntensity: 0,
  beautyMark: 'none',

  bindiDesign: 'none',
  bindiColor: '#141114',
  bindiSize: 1.0,
  bindiYOffset: 0,

  noseJewelStyle: 'none',
  noseJewelMetal: 'yellow_gold',
  noseJewelSide: 'left',
};

export const BEAUTY_CATEGORIES: Array<{ id: BeautyCategory; label: string; icon: string }> = [
  { id: 'makeup_presets', label: 'Makeup Looks', icon: '✨' },
  { id: 'face_shape', label: 'Face Shape', icon: '👩' },
  { id: 'eyes', label: 'Eyes & Lashes', icon: '👁️' },
  { id: 'eyebrows', label: 'Eyebrows', icon: '〰️' },
  { id: 'eye_makeup', label: 'Eye Makeup', icon: '🎨' },
  { id: 'nose', label: 'Nose', icon: '👃' },
  { id: 'lips', label: 'Lips & Lipstick', icon: '💄' },
  { id: 'skin', label: 'Skin & Glow', icon: '🌸' },
  { id: 'bindi', label: 'Bindi Studio', icon: '🔴' },
  { id: 'nose_jewellery', label: 'Nose Jewellery', icon: '💎' },
  { id: 'saved_looks', label: 'Saved Looks', icon: '💾' },
];

export const IRIS_COLORS: Array<{ id: string; name: string; hex: string; ringHex: string; alpha: number }> = [
  { id: 'dark_brown', name: 'Natural Dark Brown', hex: '#2e1a12', ringHex: '#180d08', alpha: 0.0 },
  { id: 'deep_espresso', name: 'Deep Espresso', hex: '#1c100c', ringHex: '#0d0705', alpha: 0.45 },
  { id: 'warm_light_brown', name: 'Warm Light Brown', hex: '#7a4824', ringHex: '#422410', alpha: 0.52 },
  { id: 'golden_hazel', name: 'Golden Hazel', hex: '#8c682c', ringHex: '#483414', alpha: 0.56 },
  { id: 'honey_amber', name: 'Honey Amber', hex: '#a86b24', ringHex: '#543210', alpha: 0.55 },
  { id: 'soft_olive', name: 'Soft Olive Hazel', hex: '#5c6638', ringHex: '#2e341a', alpha: 0.54 },
];

export const EYE_SHAPE_PRESETS: Array<{ id: EyeShapePreset; name: string; size: number; spacing: number; tilt: number }> = [
  { id: 'natural_almond', name: 'Natural Indian Almond', size: 0.0, spacing: 0.0, tilt: 0.0 },
  { id: 'large_expressive', name: 'Large Expressive', size: 0.65, spacing: 0.05, tilt: 0.12 },
  { id: 'soft_round', name: 'Soft Round', size: 0.45, spacing: -0.05, tilt: -0.45 },
  { id: 'elongated', name: 'Slightly Elongated', size: 0.20, spacing: 0.25, tilt: 0.35 },
  { id: 'soft_lifted', name: 'Soft Lifted', size: 0.25, spacing: 0.10, tilt: 0.72 },
];

export const LASH_STYLES: Array<{ id: LashStyle; name: string; length: number; thickness: number }> = [
  { id: 'natural', name: 'Natural Fine', length: 1.0, thickness: 1.0 },
  { id: 'wispy', name: 'Soft Wispy', length: 1.22, thickness: 1.05 },
  { id: 'full_glam', name: 'Full Glam', length: 1.38, thickness: 1.35 },
  { id: 'winged', name: 'Winged Cat-Eye', length: 1.45, thickness: 1.22 },
];

export const EYEBROW_SHAPES: Array<{ id: EyebrowShapePreset; name: string; arch: number; thick: number }> = [
  { id: 'natural_thick', name: 'Natural Thick', arch: 0.0, thick: 0.0 },
  { id: 'soft_arched', name: 'Soft Arched', arch: 0.35, thick: -0.05 },
  { id: 'straight', name: 'Straight Classic', arch: -0.35, thick: 0.10 },
  { id: 'rounded', name: 'Soft Rounded', arch: 0.15, thick: 0.05 },
  { id: 'thin', name: 'Delicate Thin', arch: 0.20, thick: -0.45 },
  { id: 'defined', name: 'Defined Sculpted', arch: 0.45, thick: 0.25 },
  { id: 'feathered', name: 'Feathered Full', arch: 0.10, thick: 0.35 },
];

export const EYEBROW_COLORS: Array<{ id: string; name: string; hex: string }> = [
  { id: 'natural_black', name: 'Natural Black', hex: '#1a1514' },
  { id: 'espresso_brown', name: 'Espresso Brown', hex: '#2e1f18' },
  { id: 'soft_dark_brown', name: 'Soft Dark Brown', hex: '#422c20' },
  { id: 'warm_chestnut', name: 'Warm Chestnut', hex: '#593a28' },
];

export const EYESHADOW_COLORS: Array<{ id: string; name: string; hex: string; shimmer?: boolean }> = [
  { id: 'soft_brown', name: 'Soft Neutral Brown', hex: '#7c5442' },
  { id: 'rose_gold', name: 'Rose Gold Shimmer', hex: '#c87c76', shimmer: true },
  { id: 'champagne', name: 'Champagne Glow', hex: '#d8b484', shimmer: true },
  { id: 'terracotta', name: 'Warm Terracotta', hex: '#a8523a' },
  { id: 'smokey_charcoal', name: 'Smokey Charcoal', hex: '#2e2b34' },
  { id: 'plum_velvet', name: 'Plum Velvet', hex: '#5e2c4c' },
  { id: 'royal_emerald', name: 'Royal Emerald', hex: '#1e5c48', shimmer: true },
  { id: 'bridal_gold', name: 'Bridal Antique Gold', hex: '#c69438', shimmer: true },
];

export const EYELINER_STYLES: Array<{ id: EyelinerStyle; name: string }> = [
  { id: 'none', name: 'Natural (None)' },
  { id: 'natural_upper', name: 'Natural Upper Liner' },
  { id: 'kajal_waterline', name: 'Traditional Kajal' },
  { id: 'classic_wing', name: 'Classic Winged Liner' },
  { id: 'bold_wing', name: 'Bold Bridal Wing' },
  { id: 'smokey_kohl', name: 'Smokey Kohl' },
];

export const LIP_SHAPE_PRESETS: Array<{ id: LipShapePreset; name: string; upper: number; lower: number }> = [
  { id: 'natural_sishna', name: 'Natural Sishna', upper: 0.0, lower: 0.0 },
  { id: 'soft_full', name: 'Soft Full Lips', upper: 0.45, lower: 0.55 },
  { id: 'cupids_bow', name: 'Defined Cupid’s Bow', upper: 0.60, lower: 0.25 },
  { id: 'delicate', name: 'Soft Delicate', upper: -0.30, lower: -0.25 },
];

export const LIPSTICK_COLORS: Array<{ id: string; name: string; hex: string }> = [
  { id: 'natural_pink', name: 'Natural Pink', hex: '#c46a72' },
  { id: 'soft_nude', name: 'Warm Nude', hex: '#b87664' },
  { id: 'classic_red', name: 'Classic Red', hex: '#b61c2c' },
  { id: 'deep_maroon', name: 'Deep Maroon', hex: '#6e1628' },
  { id: 'dusty_rose', name: 'Dusty Rose', hex: '#ad5264' },
  { id: 'soft_peach', name: 'Soft Peach', hex: '#d47862' },
  { id: 'warm_brown', name: 'Cocoa Brown', hex: '#7a4234' },
  { id: 'berry_wine', name: 'Berry Wine', hex: '#7d2044' },
  { id: 'bridal_crimson', name: 'Bridal Crimson', hex: '#9e1424' },
];

export const SKIN_TONES: Array<{ id: string; name: string; hex: string; mulR: number; mulG: number; mulB: number }> = [
  { id: 'indian_fair_warm', name: 'Indian Fair (Default)', hex: '#e0ad94', mulR: 1.0, mulG: 1.0, mulB: 1.0 },
  { id: 'porcelain_warm', name: 'Soft Ivory Warm', hex: '#e8bca4', mulR: 1.05, mulG: 1.05, mulB: 1.04 },
  { id: 'wheatish_golden', name: 'Wheatish Golden', hex: '#d49d7a', mulR: 0.95, mulG: 0.91, mulB: 0.85 },
  { id: 'honey_warm', name: 'Warm Honey', hex: '#c48966', mulR: 0.89, mulG: 0.82, mulB: 0.74 },
  { id: 'medium_olive', name: 'Medium Olive', hex: '#b88262', mulR: 0.84, mulG: 0.78, mulB: 0.71 },
  { id: 'caramel_bronze', name: 'Caramel Bronze', hex: '#a46e4e', mulR: 0.76, mulG: 0.67, mulB: 0.59 },
  { id: 'rich_dusk', name: 'Rich Dusk', hex: '#88563c', mulR: 0.66, mulG: 0.55, mulB: 0.47 },
];

export const BLUSH_COLORS: Array<{ id: string; name: string; hex: string }> = [
  { id: 'soft_rose', name: 'Soft Rose', hex: '#d96e7a' },
  { id: 'peach_coral', name: 'Peach Coral', hex: '#e07e66' },
  { id: 'dusty_mauve', name: 'Dusty Mauve', hex: '#b8647c' },
  { id: 'terracotta_glow', name: 'Warm Terracotta', hex: '#bf6854' },
  { id: 'berry_flush', name: 'Berry Flush', hex: '#b23e5e' },
];

export const HIGHLIGHTER_COLORS: Array<{ id: string; name: string; hex: string }> = [
  { id: 'champagne_gold', name: 'Champagne Gold', hex: '#ffe8c2' },
  { id: 'rose_pearl', name: 'Rose Pearl', hex: '#ffdce4' },
  { id: 'warm_bronze', name: 'Warm Bronze', hex: '#f0be8c' },
];

export const BINDI_DESIGNS: Array<{ id: BindiDesign; name: string; tag: string; defaultColor: string }> = [
  { id: 'none', name: 'No Bindi', tag: 'Clean Forehead', defaultColor: '#141114' },
  { id: 'small_black', name: 'Small Black Bindi', tag: 'Classic Everyday', defaultColor: '#121012' },
  { id: 'round_traditional', name: 'Traditional Round', tag: 'Kumkum / Velvet', defaultColor: '#a8141c' },
  { id: 'tiny_teardrop', name: 'Tiny Teardrop', tag: 'Delicate Grace', defaultColor: '#8e1424' },
  { id: 'kerala_traditional', name: 'Kerala Chandanam', tag: 'Sandal & Kumkum', defaultColor: '#e8c474' },
  { id: 'stone_crystal', name: 'Crystal Stone Bindi', tag: 'Sparkling Diamond', defaultColor: '#f4f8ff' },
  { id: 'golden_temple', name: 'Golden Bindi', tag: 'Antique Gold', defaultColor: '#e8b948' },
  { id: 'designer_crescent', name: 'Designer Crescent', tag: 'Festive Chand', defaultColor: '#b81828' },
  { id: 'bridal_ornamental', name: 'Bridal Designer Bindi', tag: 'Royal Gold & Ruby', defaultColor: '#9c1220' },
];

export const BINDI_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Jet Black', hex: '#121012' },
  { name: 'Kumkum Red', hex: '#b8141c' },
  { name: 'Deep Maroon', hex: '#6e0e1e' },
  { name: 'Antique Gold', hex: '#e6b848' },
  { name: 'Sandal Cream', hex: '#e8c87a' },
  { name: 'Emerald Green', hex: '#146e46' },
  { name: 'Royal Blue', hex: '#1c3c8a' },
  { name: 'Pearl White', hex: '#f6f2ea' },
];

export const NOSE_JEWEL_STYLES: Array<{ id: NoseJewelStyle; name: string; tag: string }> = [
  { id: 'none', name: 'No Nose Jewellery', tag: 'Natural' },
  { id: 'gold_stud', name: 'Small Gold Stud', tag: 'Everyday Mookkuthi' },
  { id: 'diamond_stud', name: 'Diamond Solitaire Stud', tag: 'Classic Sparkle' },
  { id: 'silver_stud', name: 'Silver Nose Stud', tag: 'Minimal Silver' },
  { id: 'floral_pin', name: 'Traditional Nose Pin', tag: '7-Stone Floral' },
  { id: 'small_ring', name: 'Small Nose Ring', tag: 'Delicate Hoop' },
  { id: 'traditional_nath', name: 'Traditional Nath', tag: 'Pearl & Gold' },
  { id: 'bridal_nath', name: 'Bridal Nose Ring', tag: 'Nath with Ear Chain' },
];

export const NOSE_JEWEL_METALS: Array<{ id: NoseJewelMetal; name: string; swatch: string; hex: number; gemHex?: number }> = [
  { id: 'yellow_gold', name: 'Yellow Gold', swatch: '#eab949', hex: 0xeab949 },
  { id: 'rose_gold', name: 'Rose Gold', swatch: '#e4a490', hex: 0xe4a490 },
  { id: 'silver', name: 'Sterling Silver', swatch: '#dce4ef', hex: 0xdce4ef },
  { id: 'diamond', name: 'Diamond & Gold', swatch: '#eef6ff', hex: 0xeab949, gemHex: 0xf4faff },
  { id: 'ruby', name: 'Ruby & Gold', swatch: '#c41c34', hex: 0xeab949, gemHex: 0xc41c34 },
  { id: 'emerald', name: 'Emerald & Gold', swatch: '#148448', hex: 0xeab949, gemHex: 0x148448 },
];

export interface MakeupLookPreset {
  id: string;
  name: string;
  tag: string;
  desc: string;
  patch: Partial<BeautyState>;
}

export const MAKEUP_LOOK_PRESETS: MakeupLookPreset[] = [
  {
    id: 'default_sishna',
    name: 'Original Sishna',
    tag: 'Approved Natural',
    desc: 'Pure, fresh Indian beauty with zero heavy makeup or ornaments.',
    patch: { ...DEFAULT_BEAUTY_STATE },
  },
  {
    id: 'everyday_natural',
    name: 'Everyday Natural',
    tag: 'Soft Daylight',
    desc: 'Subtle kajal, soft rose blush, satin natural pink lips & tiny black bindi.',
    patch: {
      eyelinerStyle: 'natural_upper',
      eyelinerIntensity: 0.42,
      eyeshadowColor: 'soft_brown',
      eyeshadowIntensity: 0.18,
      blushColor: 'soft_rose',
      blushIntensity: 0.25,
      highlighterIntensity: 0.18,
      contourIntensity: 0.12,
      lipstickColor: 'natural_pink',
      lipstickFinish: 'satin',
      lipstickIntensity: 0.32,
      lipLinerEnabled: false,
      bindiDesign: 'small_black',
      bindiColor: '#121012',
      bindiSize: 0.85,
      noseJewelStyle: 'none',
    },
  },
  {
    id: 'college_fresh',
    name: 'College Fresh',
    tag: 'Youthful Glow',
    desc: 'Light kajal, peach blush, glossy soft peach tint & tiny diamond nose stud.',
    patch: {
      eyelinerStyle: 'kajal_waterline',
      eyelinerIntensity: 0.55,
      eyeshadowColor: 'champagne',
      eyeshadowIntensity: 0.22,
      blushColor: 'peach_coral',
      blushIntensity: 0.34,
      highlighterColor: 'rose_pearl',
      highlighterIntensity: 0.30,
      contourIntensity: 0.10,
      lipstickColor: 'soft_peach',
      lipstickFinish: 'glossy',
      lipstickIntensity: 0.45,
      lipLinerEnabled: false,
      bindiDesign: 'small_black',
      bindiColor: '#121012',
      bindiSize: 0.75,
      noseJewelStyle: 'diamond_stud',
      noseJewelMetal: 'diamond',
    },
  },
  {
    id: 'evening_party',
    name: 'Evening Party Glam',
    tag: 'Night Out',
    desc: 'Smokey rose-gold eyes, winged liner, sculpted contour & glossy berry wine lips.',
    patch: {
      eyelinerStyle: 'classic_wing',
      eyelinerIntensity: 0.80,
      eyeshadowColor: 'rose_gold',
      eyeshadowIntensity: 0.62,
      lashStyle: 'full_glam',
      lashLength: 1.35,
      lashThickness: 1.28,
      blushColor: 'dusty_mauve',
      blushIntensity: 0.45,
      highlighterColor: 'champagne_gold',
      highlighterIntensity: 0.58,
      contourIntensity: 0.48,
      lipstickColor: 'berry_wine',
      lipstickFinish: 'glossy',
      lipstickIntensity: 0.72,
      lipLinerEnabled: true,
      bindiDesign: 'stone_crystal',
      bindiColor: '#f4f8ff',
      bindiSize: 0.90,
      noseJewelStyle: 'diamond_stud',
      noseJewelMetal: 'diamond',
    },
  },
  {
    id: 'kerala_traditional',
    name: 'Kerala Traditional',
    tag: 'Festive Grace',
    desc: 'Expressive kajal, warm golden glow, rose lips, Chandanam bindi & gold nose stud.',
    patch: {
      eyelinerStyle: 'kajal_waterline',
      eyelinerIntensity: 0.78,
      eyeshadowColor: 'champagne',
      eyeshadowIntensity: 0.32,
      lashStyle: 'wispy',
      lashLength: 1.18,
      lashThickness: 1.08,
      blushColor: 'soft_rose',
      blushIntensity: 0.38,
      highlighterColor: 'champagne_gold',
      highlighterIntensity: 0.36,
      contourIntensity: 0.20,
      lipstickColor: 'dusty_rose',
      lipstickFinish: 'satin',
      lipstickIntensity: 0.56,
      lipLinerEnabled: true,
      bindiDesign: 'kerala_traditional',
      bindiColor: '#e8c474',
      bindiSize: 1.05,
      noseJewelStyle: 'gold_stud',
      noseJewelMetal: 'yellow_gold',
    },
  },
  {
    id: 'traditional_indian',
    name: 'Traditional Indian',
    tag: 'Classic Elegance',
    desc: 'Classic winged kajal, warm terracotta shadow, maroon lips, red bindi & floral pin.',
    patch: {
      eyelinerStyle: 'classic_wing',
      eyelinerIntensity: 0.76,
      eyeshadowColor: 'terracotta',
      eyeshadowIntensity: 0.48,
      blushColor: 'terracotta_glow',
      blushIntensity: 0.40,
      highlighterColor: 'champagne_gold',
      highlighterIntensity: 0.42,
      contourIntensity: 0.32,
      lipstickColor: 'deep_maroon',
      lipstickFinish: 'matte',
      lipstickIntensity: 0.68,
      lipLinerEnabled: true,
      bindiDesign: 'round_traditional',
      bindiColor: '#b8141c',
      bindiSize: 1.0,
      noseJewelStyle: 'floral_pin',
      noseJewelMetal: 'yellow_gold',
    },
  },
  {
    id: 'royal_bridal',
    name: 'Royal Indian Bridal',
    tag: 'Bridal Radiance',
    desc: 'Antique gold shimmer eyes, bold wing, bridal crimson lips, designer bindi & bridal Nath.',
    patch: {
      eyelinerStyle: 'bold_wing',
      eyelinerIntensity: 0.90,
      eyeshadowColor: 'bridal_gold',
      eyeshadowIntensity: 0.70,
      lashStyle: 'winged',
      lashLength: 1.42,
      lashThickness: 1.32,
      blushColor: 'berry_flush',
      blushIntensity: 0.46,
      highlighterColor: 'champagne_gold',
      highlighterIntensity: 0.65,
      contourIntensity: 0.52,
      lipstickColor: 'bridal_crimson',
      lipstickFinish: 'satin',
      lipstickIntensity: 0.82,
      lipLinerEnabled: true,
      bindiDesign: 'bridal_ornamental',
      bindiColor: '#9c1220',
      bindiSize: 1.15,
      noseJewelStyle: 'bridal_nath',
      noseJewelMetal: 'yellow_gold',
    },
  },
];

export function cloneBeautyState(s: BeautyState): BeautyState {
  return { ...s };
}

export function hydrateBeautyState(raw?: Partial<BeautyState> | null): BeautyState {
  if (!raw || typeof raw !== 'object') return cloneBeautyState(DEFAULT_BEAUTY_STATE);
  return { ...DEFAULT_BEAUTY_STATE, ...raw };
}
