export type HairCategory =
  | 'open'
  | 'ponytails'
  | 'braids'
  | 'buns'
  | 'modern'
  | 'special'
  | 'traditional';

export type HairStructure = 'open' | 'ponytail' | 'braid' | 'bun' | 'half_up';
export type HairPhysicsProfile = 'open' | 'ponytail' | 'braid' | 'bun' | 'short';

export interface HairstyleEntry {
  id: string;
  num: number;
  name: string;
  category: HairCategory;
  batch: string;
  packUrl: string;
  refImageUrl: string;
  structure: HairStructure;
  physicsProfile: HairPhysicsProfile;
  thumbCol: number;
  thumbRow: number;
  compatibleAccessories: string[];
  defaultAccessories: string[];
}

export interface HairColorOption {
  id: string;
  name: string;
  swatch: string;
  /** RGB tint multiplied with Sishna's base 1024x1024 hair strand PBR albedo */
  tintHex: number;
  sheenHex: number;
}

export interface HairAccessoryOption {
  id: string;
  name: string;
  tag: string;
  swatch: string;
  attachToTail?: boolean;
  compatibleStructures: HairStructure[];
}

export const HAIR_CATEGORIES: Array<{ id: 'all' | HairCategory; label: string }> = [
  { id: 'all', label: 'All (56)' },
  { id: 'open', label: 'Open' },
  { id: 'ponytails', label: 'Ponytails' },
  { id: 'braids', label: 'Braids' },
  { id: 'buns', label: 'Buns' },
  { id: 'modern', label: 'Modern' },
  { id: 'special', label: 'Special' },
  { id: 'traditional', label: 'Indian Traditional' },
];

export const HAIR_COLORS: HairColorOption[] = [
  { id: 'natural_black', name: 'Natural Black', swatch: '#141114', tintHex: 0xffffff, sheenHex: 0x3a2620 },
  { id: 'soft_black', name: 'Soft Black', swatch: '#221d21', tintHex: 0xe6dcd8, sheenHex: 0x4c362e },
  { id: 'dark_brown', name: 'Dark Brown', swatch: '#33221a', tintHex: 0xd8a88c, sheenHex: 0x6b432e },
  { id: 'chocolate_brown', name: 'Chocolate Brown', swatch: '#4a2e20', tintHex: 0xeeae82, sheenHex: 0x855032 },
  { id: 'dark_chestnut', name: 'Dark Chestnut', swatch: '#5e3422', tintHex: 0xffa874, sheenHex: 0x995232 },
  { id: 'warm_highlights', name: 'Warm Brown Highlights', swatch: '#73482b', tintHex: 0xffc084, sheenHex: 0xb57442 },
  { id: 'deep_burgundy', name: 'Deep Burgundy-Brown', swatch: '#4f1e2a', tintHex: 0xff8ea6, sheenHex: 0x822840 },
];

export const HAIR_ACCESSORIES: HairAccessoryOption[] = [
  {
    id: 'acc_mullappoo_bun',
    name: 'Mullappoo Jasmine Garland',
    tag: 'Fresh Jasmine (Bun)',
    swatch: '#faf5e4',
    compatibleStructures: ['bun'],
  },
  {
    id: 'acc_gajra_garland',
    name: 'Bridal Gajra & Rose Garland',
    tag: 'Double-Row Gajra (Bun)',
    swatch: '#f7ece0',
    compatibleStructures: ['bun'],
  },
  {
    id: 'acc_mullappoo_braid',
    name: 'Mullappoo Braid Flowers',
    tag: 'Fresh Jasmine (Braid)',
    swatch: '#f6f0dc',
    attachToTail: true,
    compatibleStructures: ['braid'],
  },
  {
    id: 'acc_mullappoo_ears',
    name: 'Kerala Jasmine Ear Clusters',
    tag: 'Festive Jasmine',
    swatch: '#fff8e8',
    compatibleStructures: ['open', 'half_up', 'ponytail'],
  },
  {
    id: 'acc_red_roses',
    name: 'Bridal Crimson Roses',
    tag: 'Rose Bun Wreath',
    swatch: '#b81628',
    compatibleStructures: ['bun'],
  },
  {
    id: 'acc_gold_rakodi',
    name: 'Gold Rakodi',
    tag: 'South Indian Bridal',
    swatch: '#e8bd4c',
    compatibleStructures: ['bun', 'braid'],
  },
  {
    id: 'acc_jadai_billai',
    name: 'Gold Jadai Billai',
    tag: 'Tamil Braid Ornaments',
    swatch: '#dfa938',
    attachToTail: true,
    compatibleStructures: ['braid'],
  },
  {
    id: 'acc_gold_hair_chains',
    name: 'Gold Hair Chains',
    tag: 'Traditional Bridal',
    swatch: '#f0c95e',
    compatibleStructures: ['braid', 'bun'],
  },
  {
    id: 'acc_netti_chutti',
    name: 'Gold Netti Chutti',
    tag: 'Forehead Ornament',
    swatch: '#e6b842',
    compatibleStructures: ['open', 'ponytail', 'braid', 'bun', 'half_up'],
  },
  {
    id: 'acc_maang_tikka',
    name: 'Gold Maang Tikka',
    tag: 'Bridal Pendant',
    swatch: '#f2ca62',
    compatibleStructures: ['open', 'ponytail', 'braid', 'bun', 'half_up'],
  },
  {
    id: 'acc_decorative_pins',
    name: 'Pearl & Gold Hairband',
    tag: 'Modern Hairband',
    swatch: '#f2ead8',
    compatibleStructures: ['open', 'ponytail', 'bun', 'half_up', 'braid'],
  },
  {
    id: 'acc_decorative_hairpins',
    name: 'Pearl & Gold Hairpins',
    tag: 'Decorative Pins',
    swatch: '#f5e8cc',
    compatibleStructures: ['open', 'ponytail', 'bun', 'half_up', 'braid'],
  },
  {
    id: 'acc_crystal_hair_clip',
    name: 'Ornate Floral Hair Clip',
    tag: 'Side Hair Clip',
    swatch: '#e8c468',
    compatibleStructures: ['open', 'ponytail', 'bun', 'half_up', 'braid'],
  },
  {
    id: 'acc_floral_hair_pins',
    name: 'Floral Blossom Pins',
    tag: 'Romantic Floral Pins',
    swatch: '#fff4e0',
    compatibleStructures: ['open', 'ponytail', 'bun', 'half_up', 'braid'],
  },
];

function compatFor(structure: HairStructure): string[] {
  return HAIR_ACCESSORIES.filter((a) => a.compatibleStructures.includes(structure)).map((a) => a.id);
}

const RAW_STYLES: Array<{
  id: string;
  name: string;
  category: HairCategory;
  batch: string;
  pack: string;
  structure: HairStructure;
  defaultAcc?: string[];
}> = [
  // Batch 1 — Open Hairstyles (#1–#6)
  { id: 'hair_01_long_straight_center', name: 'Long Straight Silky (Centre Part)', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },
  { id: 'hair_02_long_straight_side', name: 'Long Straight Hair (Side Part)', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },
  { id: 'hair_03_long_layered_framing', name: 'Long Layered with Face-Framing', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },
  { id: 'hair_04_long_soft_waves', name: 'Long Soft Waves', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },
  { id: 'hair_05_long_voluminous_curls', name: 'Long Voluminous Curls', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },
  { id: 'hair_06_long_butterfly_layer', name: 'Long Butterfly-Layer Haircut', category: 'open', batch: 'Batch 1', pack: 'pack_open', structure: 'open' },

  // Batch 2 — Ponytails (#7–#12)
  { id: 'hair_07_high_sleek_ponytail', name: 'High Sleek Ponytail', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },
  { id: 'hair_08_high_voluminous_ponytail', name: 'High Voluminous Ponytail', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },
  { id: 'hair_09_low_elegant_ponytail', name: 'Low Elegant Ponytail', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },
  { id: 'hair_10_side_ponytail', name: 'Side Ponytail', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },
  { id: 'hair_11_wavy_high_ponytail', name: 'Wavy High Ponytail', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },
  { id: 'hair_12_ponytail_face_framing', name: 'Ponytail with Face-Framing Strands', category: 'ponytails', batch: 'Batch 2', pack: 'pack_ponytails', structure: 'ponytail' },

  // Batch 3 — Braids (#13–#18)
  { id: 'hair_13_single_long_braid', name: 'Single Long Traditional Braid', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'braid' },
  { id: 'hair_14_thick_loose_side_braid', name: 'Thick Loose Side Braid', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'braid' },
  { id: 'hair_15_two_symmetrical_braids', name: 'Two Symmetrical Braids', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'braid' },
  { id: 'hair_16_french_braid', name: 'French Braid', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'braid' },
  { id: 'hair_17_dutch_braid', name: 'Dutch Braid', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'braid' },
  { id: 'hair_18_crown_braid', name: 'Crown Braid', category: 'braids', batch: 'Batch 3', pack: 'pack_braids', structure: 'bun' },

  // Batch 4 — Buns (#19–#24)
  { id: 'hair_19_high_elegant_bun', name: 'High Elegant Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun' },
  { id: 'hair_20_low_messy_bun', name: 'Low Messy Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun' },
  { id: 'hair_21_sleek_low_bun', name: 'Sleek Low Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun' },
  { id: 'hair_22_romantic_loose_bun', name: 'Romantic Loose Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun' },
  { id: 'hair_23_traditional_indian_flower_bun', name: 'Traditional Indian Flower Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun', defaultAcc: ['acc_mullappoo_bun'] },
  { id: 'hair_24_twisted_braided_bun', name: 'Twisted Braided Bun', category: 'buns', batch: 'Batch 4', pack: 'pack_buns', structure: 'bun' },

  // Batch 5 — Modern / Half-up (#25–#30)
  { id: 'hair_25_half_up_half_down', name: 'Half-Up, Half-Down Hairstyle', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'half_up' },
  { id: 'hair_26_half_up_ponytail_waves', name: 'Half-Up Ponytail with Waves', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'half_up' },
  { id: 'hair_27_shoulder_length_layered', name: 'Shoulder-Length Layered Cut', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'open' },
  { id: 'hair_28_curtain_bangs_soft_waves', name: 'Long Curtain Bangs with Waves', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'open' },
  { id: 'hair_29_butterfly_voluminous_layers', name: 'Butterfly Voluminous Layers', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'open' },
  { id: 'hair_30_korean_soft_layered', name: 'Korean-Inspired Soft Layered', category: 'modern', batch: 'Batch 5', pack: 'pack_modern', structure: 'open' },

  // Batch 6 — Special Hairstyles (#31–#36)
  { id: 'hair_31_decorative_hair_clip', name: 'Elegant Style with Hair Clip', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'half_up', defaultAcc: ['acc_decorative_pins'] },
  { id: 'hair_32_wavy_delicate_hairband', name: 'Long Wavy with Delicate Hairband', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'open', defaultAcc: ['acc_decorative_pins'] },
  { id: 'hair_33_festive_indian_jasmine_bun', name: 'Festive Indian Jasmine Bun', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'bun', defaultAcc: ['acc_mullappoo_bun'] },
  { id: 'hair_34_side_swept_accessories', name: 'Side-Swept with Subtle Pins', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'open', defaultAcc: ['acc_decorative_pins'] },
  { id: 'hair_35_messy_braided_half_up', name: 'Messy Braided Half-Up Waves', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'half_up' },
  { id: 'hair_36_double_space_buns', name: 'Double Space Buns with Strands', category: 'special', batch: 'Batch 6', pack: 'pack_special', structure: 'bun' },

  // Batch 7 — Indian Traditional (Kerala, Tamil Jadai, South & North Indian Bridal #37–#56)
  { id: 'hair_37_kerala_long_mullappoo_braid', name: 'Kerala Traditional Mullappoo Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_mullappoo_braid'] },
  { id: 'hair_38_kerala_bridal_gold_braid', name: 'Kerala Bridal Gold Ornament Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_jadai_billai', 'acc_maang_tikka'] },
  { id: 'hair_39_long_thick_jasmine_braid', name: 'Long Thick Jasmine Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_mullappoo_braid'] },
  { id: 'hair_40_kerala_low_bun_garland', name: 'Kerala Low Bun with Jasmine Garland', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'bun', defaultAcc: ['acc_mullappoo_bun'] },
  { id: 'hair_41_kerala_festive_side_waves', name: 'Kerala Festive Waves & Ear Jasmine', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'open', defaultAcc: ['acc_mullappoo_ears'] },
  { id: 'hair_42_nair_style_long_braid', name: 'Nair-Style Long Braid with Gold', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_jadai_billai'] },
  { id: 'hair_43_kerala_bridal_bun_gold', name: 'Classic Kerala Bridal Bun', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'bun', defaultAcc: ['acc_mullappoo_bun', 'acc_gold_rakodi', 'acc_maang_tikka'] },
  { id: 'hair_44_long_braid_rakodi', name: 'Long Braid with Gold Rakodi', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_gold_rakodi', 'acc_jadai_billai'] },
  { id: 'hair_45_netti_chutti_bun', name: 'Netti Chutti & Decorated Bun', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'bun', defaultAcc: ['acc_netti_chutti', 'acc_mullappoo_bun', 'acc_gold_rakodi'] },
  { id: 'hair_46_kerala_temple_braid', name: 'Kerala Temple-Style Gold Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_kerala', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_jadai_billai', 'acc_gold_rakodi', 'acc_maang_tikka'] },
  { id: 'hair_47_tamil_bridal_braid', name: 'Tamil Bridal Complete Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_jadai_billai', 'acc_gold_rakodi', 'acc_netti_chutti'] },
  { id: 'hair_48_jadai_billai_braid', name: 'Traditional Jadai Billai Braid', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'braid', defaultAcc: ['acc_jadai_billai', 'acc_mullappoo_braid', 'acc_maang_tikka'] },
  { id: 'hair_49_south_indian_rakodi_bun', name: 'South Indian Bridal Rakodi Bun', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'bun', defaultAcc: ['acc_mullappoo_bun', 'acc_gold_rakodi', 'acc_maang_tikka'] },
  { id: 'hair_50_braid_gold_chains', name: 'Braid with Golden Hair Chains', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'braid', defaultAcc: ['acc_gold_hair_chains', 'acc_mullappoo_braid'] },
  { id: 'hair_51_braid_flowers_gold', name: 'Long Braid with Flowers & Gold', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_jadai_billai'] },
  { id: 'hair_52_north_indian_rose_bun', name: 'North Indian Bridal Red Rose Bun', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'bun', defaultAcc: ['acc_red_roses', 'acc_gold_rakodi', 'acc_maang_tikka'] },
  { id: 'hair_53_gajra_jasmine_bun', name: 'Elegant Gajra Bun with Jasmine', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'bun', defaultAcc: ['acc_mullappoo_bun', 'acc_gold_rakodi', 'acc_maang_tikka'] },
  { id: 'hair_54_side_parted_low_bun_pins', name: 'Side-Parted Low Bun with Pins', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'bun', defaultAcc: ['acc_decorative_pins'] },
  { id: 'hair_55_long_wavy_maang_tikka', name: 'Long Wavy with Maang Tikka', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'open', defaultAcc: ['acc_maang_tikka', 'acc_decorative_pins'] },
  { id: 'hair_56_braided_floral_jewellery', name: 'Braided Style with Floral Jewellery', category: 'traditional', batch: 'Batch 7', pack: 'pack_traditional_bridal', structure: 'braid', defaultAcc: ['acc_mullappoo_braid', 'acc_maang_tikka'] },
];

const SHORT_STYLE_IDS = new Set([
  'hair_27_shoulder_length_layered',
  'hair_30_korean_soft_layered',
]);

export const HAIRSTYLE_CATALOG: HairstyleEntry[] = RAW_STYLES.map((s, idx) => {
  const physicsProfile: HairPhysicsProfile = SHORT_STYLE_IDS.has(s.id)
    ? 'short'
    : s.structure === 'ponytail'
      ? 'ponytail'
      : s.structure === 'braid'
        ? 'braid'
        : s.structure === 'bun'
          ? 'bun'
          : 'open';
  return {
    id: s.id,
    num: idx + 1,
    name: s.name,
    category: s.category,
    batch: s.batch,
    packUrl: `assets/models/hair/${s.pack}.glb`,
    refImageUrl: `assets/ui/hair_refs/${s.id}.jpg`,
    structure: s.structure,
    physicsProfile,
    thumbCol: idx % 8,
    thumbRow: Math.floor(idx / 8),
    compatibleAccessories: compatFor(s.structure),
    defaultAccessories: s.defaultAcc ?? [],
  };
});

export const HAIRSTYLE_BY_ID = new Map<string, HairstyleEntry>(
  HAIRSTYLE_CATALOG.map((h) => [h.id, h])
);

export const HAIR_COLOR_BY_ID = new Map<string, HairColorOption>(
  HAIR_COLORS.map((c) => [c.id, c])
);

export const HAIR_ACC_BY_ID = new Map<string, HairAccessoryOption>(
  HAIR_ACCESSORIES.map((a) => [a.id, a])
);

/** Map legacy Phase 1 hair IDs cleanly into the new 56-hairstyle catalog */
export function resolveHairId(id: string): string {
  if (HAIRSTYLE_BY_ID.has(id)) return id;
  if (id === 'hair_long_black') return 'hair_01_long_straight_center';
  if (id === 'hair_soft_waves') return 'hair_04_long_soft_waves';
  if (id === 'hair_royal_bun') return 'hair_21_sleek_low_bun';
  return 'hair_01_long_straight_center';
}
