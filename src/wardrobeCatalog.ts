import {
  ALL_BLOUSE_IDS,
  ALL_CLOTHING_BATCH_ITEMS,
  BATCH_01_KERALA_SAREES,
  BATCH_02_SOUTH_INDIAN_SILK_SAREES,
  BATCH_03_CONTEMPORARY_DESIGNER_SAREES,
  BATCH_04_KERALA_PAVADAS,
  BATCH_05_HALF_SAREES,
  BATCH_06_LEHENGAS,
  BATCH_07_ANARKALIS,
  BATCH_08_KURTIS,
  BATCH_09_SALWAR_SUITS,
  BATCH_10_INDIAN_FUSION,
  BATCH_11_CASUAL_TOPS,
  BATCH_12_FASHION_TOPS,
  BATCH_13_SHIRTS_OUTERWEAR,
  BATCH_14_JEANS_DENIM,
  BATCH_15_TROUSERS_BOTTOMS,
  BATCH_16_WESTERN_SKIRTS,
  BATCH_17_CASUAL_DRESSES,
  BATCH_18_MODERN_FASHION_DRESSES,
  BATCH_19_EVENING_PARTY_DRESSES,
  BATCH_20_SPECIAL_TRAVEL,
  BATCH_21_SPORTS_ACTIVEWEAR,
  BATCH_22_NIGHTWEAR_LOUNGEWEAR,
  BATCH_23_TRADITIONAL_BLOUSES,
  BATCH_24_DESIGNER_BLOUSES,
  BATCH_BOTTOM_IDS,
  CLOTHING_BATCH_BY_ID,
  COMPATIBLE_BLOUSE_PAIR_IDS,
  type ClothingBatchItem,
} from './clothingCatalog';
import {
  FOOTWEAR_BATCH_A_TRADITIONAL,
  FOOTWEAR_BATCH_B_MODERN,
  FOOTWEAR_BATCH_BY_ID,
  type FootwearBatchItem,
} from './footwearCatalog';
import { BEAUTY_CATEGORIES } from './beautyCatalog';
import {
  HAIR_ACCESSORIES,
  HAIR_ACC_BY_ID,
  HAIR_COLORS,
  HAIR_COLOR_BY_ID,
  HAIRSTYLE_BY_ID,
  HAIRSTYLE_CATALOG,
} from './hairCatalog';
import { JEWELLERY_BY_ID, JEWELLERY_CATALOG, type JewelleryItem, type JewellerySlot } from './jewelleryCatalog';
import { JEWELLERY_ATLAS_COLS, JEWELLERY_ATLAS_ROWS, JEWELLERY_THUMB_COORDS } from './jewelleryThumbMap';
import { WARDROBE_CATALOG } from './sishnaAvatar';
import { INNERWEAR_DEFAULT_ID } from './types';

export type WardrobeMainCategoryId =
  | 'outfits'
  | 'tops'
  | 'bottoms'
  | 'hair'
  | 'makeup'
  | 'jewellery'
  | 'footwear'
  | 'others';

export type WardrobeItemKind =
  | 'outfit'
  | 'top'
  | 'bottom'
  | 'hairstyle'
  | 'hair_color'
  | 'jewellery_body'
  | 'jewellery_hair'
  | 'footwear'
  | 'other_acc';

export interface WardrobeThumbSpec {
  type: 'batch_atlas' | 'footwear_atlas' | 'jewellery_atlas' | 'hair_atlas' | 'custom_2x2' | 'swatch';
  thumbClass?: string;
  atlasUrl?: string;
  bgPos?: string;
  swatch: string;
  badgeIcon?: string;
}

export interface UnifiedWardrobeItem {
  id: string;
  name: string;
  subtitle: string;
  mainCategory: WardrobeMainCategoryId;
  subCategory: string;
  subCategoryLabel: string;
  kind: WardrobeItemKind;
  thumb: WardrobeThumbSpec;
  swatch: string;
  unlockLevel?: number;
  jewellerySlot?: JewellerySlot;
  focusCam?: 'full' | 'face' | 'neck' | 'wrists' | 'ankles' | 'footwear_front';
  isStandaloneTop?: boolean;
  isBlouse?: boolean;
  hairColorId?: string;
}

export interface WardrobeSubCategoryDef {
  id: string;
  label: string;
  mainCategory: WardrobeMainCategoryId;
}

export interface WardrobeMainCategoryDef {
  id: WardrobeMainCategoryId;
  label: string;
  shortLabel: string;
}

export const WARDROBE_MAIN_CATEGORIES: WardrobeMainCategoryDef[] = [
  { id: 'outfits', label: 'OUTFITS', shortLabel: 'Outfits' },
  { id: 'tops', label: 'TOPS', shortLabel: 'Tops' },
  { id: 'bottoms', label: 'BOTTOMS', shortLabel: 'Bottoms' },
  { id: 'hair', label: 'HAIR', shortLabel: 'Hair' },
  { id: 'makeup', label: 'MAKEUP', shortLabel: 'Makeup' },
  { id: 'jewellery', label: 'JEWELLERY', shortLabel: 'Jewellery' },
  { id: 'footwear', label: 'FOOTWEAR', shortLabel: 'Footwear' },
  { id: 'others', label: 'OTHERS', shortLabel: 'Others' },
];

export const WARDROBE_SUBCATEGORIES: WardrobeSubCategoryDef[] = [
  // OUTFITS
  { id: 'sarees', label: 'Sarees', mainCategory: 'outfits' },
  { id: 'half_sarees', label: 'Half Sarees', mainCategory: 'outfits' },
  { id: 'lehenga', label: 'Lehenga & Ghagra', mainCategory: 'outfits' },
  { id: 'anarkali', label: 'Anarkali Dresses', mainCategory: 'outfits' },
  { id: 'salwar', label: 'Salwar & Suit Sets', mainCategory: 'outfits' },
  { id: 'kurtis_sets', label: 'Kurtis & Tunics', mainCategory: 'outfits' },
  { id: 'traditional_indian', label: 'Traditional & Fusion', mainCategory: 'outfits' },
  { id: 'western_dresses', label: 'Western Dresses', mainCategory: 'outfits' },
  { id: 'party_dresses', label: 'Party & Evening', mainCategory: 'outfits' },
  { id: 'casual_dresses', label: 'Casual Dresses', mainCategory: 'outfits' },
  { id: 'sportswear', label: 'Sportswear', mainCategory: 'outfits' },
  { id: 'nightwear', label: 'Nightwear', mainCategory: 'outfits' },
  { id: 'special_occasion', label: 'Special Occasion', mainCategory: 'outfits' },
  { id: 'travel_outfits', label: 'Travel Outfits', mainCategory: 'outfits' },

  // TOPS
  { id: 'casual_tops', label: 'Casual Tops', mainCategory: 'tops' },
  { id: 'fashion_tops', label: 'Fashion Tops', mainCategory: 'tops' },
  { id: 'shirts', label: 'Shirts & Outerwear', mainCategory: 'tops' },
  { id: 'blouses', label: 'Blouses', mainCategory: 'tops' },
  { id: 'traditional_blouses', label: 'Traditional Blouses', mainCategory: 'tops' },
  { id: 'designer_blouses', label: 'Designer Blouses', mainCategory: 'tops' },
  { id: 'kurtis_tops', label: 'Kurtis & Tunics', mainCategory: 'tops' },
  { id: 'crop_tops', label: 'Crop Tops', mainCategory: 'tops' },

  // BOTTOMS
  { id: 'jeans', label: 'Jeans', mainCategory: 'bottoms' },
  { id: 'trousers', label: 'Trousers', mainCategory: 'bottoms' },
  { id: 'casual_pants', label: 'Casual Pants', mainCategory: 'bottoms' },
  { id: 'kerala_pavadas', label: 'Kerala Pavadas', mainCategory: 'bottoms' },
  { id: 'traditional_skirts', label: 'Traditional Skirts', mainCategory: 'bottoms' },
  { id: 'western_skirts', label: 'Western Skirts', mainCategory: 'bottoms' },

  // HAIR
  { id: 'open', label: 'Open', mainCategory: 'hair' },
  { id: 'ponytails', label: 'Ponytails', mainCategory: 'hair' },
  { id: 'braids', label: 'Braids', mainCategory: 'hair' },
  { id: 'buns', label: 'Buns', mainCategory: 'hair' },
  { id: 'modern', label: 'Modern', mainCategory: 'hair' },
  { id: 'special', label: 'Special', mainCategory: 'hair' },
  { id: 'traditional', label: 'Indian Traditional', mainCategory: 'hair' },
  { id: 'hair_colors', label: 'Hair Colour', mainCategory: 'hair' },
  { id: 'hair_accessories', label: 'Hair Accessories', mainCategory: 'hair' },

  // MAKEUP (all Beauty Studio categories unified inside Wardrobe)
  ...BEAUTY_CATEGORIES.map((bc) => ({
    id: bc.id,
    label: bc.label,
    mainCategory: 'makeup' as const,
  })),

  // JEWELLERY
  { id: 'head_hair', label: 'Head & Hair', mainCategory: 'jewellery' },
  { id: 'earrings', label: 'Earrings', mainCategory: 'jewellery' },
  { id: 'necklaces', label: 'Necklaces', mainCategory: 'jewellery' },
  { id: 'hand_jewellery', label: 'Hand Jewellery', mainCategory: 'jewellery' },
  { id: 'other_jewellery', label: 'Other Jewellery', mainCategory: 'jewellery' },

  // FOOTWEAR
  { id: 'traditional_footwear', label: 'Traditional Indian', mainCategory: 'footwear' },
  { id: 'sandals', label: 'Sandals', mainCategory: 'footwear' },
  { id: 'flats', label: 'Flats', mainCategory: 'footwear' },
  { id: 'sneakers', label: 'Sneakers', mainCategory: 'footwear' },
  { id: 'heels', label: 'Heels', mainCategory: 'footwear' },
  { id: 'boots', label: 'Boots', mainCategory: 'footwear' },
  { id: 'other_footwear', label: 'Barefoot', mainCategory: 'footwear' },

  // OTHERS
  { id: 'bags', label: 'Bags', mainCategory: 'others' },
  { id: 'backpacks', label: 'Backpacks', mainCategory: 'others' },
  { id: 'scarves', label: 'Scarves', mainCategory: 'others' },
  { id: 'other_accessories', label: 'Hats & Headwear', mainCategory: 'others' },
];

export const TEMP_PREVIEW_BOTTOM_ID = 'jeans_02_straight';
export const TEMP_PREVIEW_BOTTOM_NAME = 'Straight-Leg Jeans (Temporary Preview)';

export const BATCH_STANDALONE_TOP_IDS = new Set<string>([
  ...BATCH_11_CASUAL_TOPS.map((i) => i.id),
  ...BATCH_12_FASHION_TOPS.map((i) => i.id),
  ...BATCH_13_SHIRTS_OUTERWEAR.map((i) => i.id),
]);

export const LEGACY_TOP_IDS = new Set<string>(WARDROBE_CATALOG.tops.map((i) => i.id));
export const LEGACY_BOTTOM_IDS = new Set<string>(WARDROBE_CATALOG.bottoms.map((i) => i.id));
export const BATCH_PAVADA_IDS = new Set<string>(BATCH_04_KERALA_PAVADAS.map((i) => i.id));

export const ALL_SEPARATE_TOP_IDS = new Set<string>([
  ...LEGACY_TOP_IDS,
  ...BATCH_STANDALONE_TOP_IDS,
  ...ALL_BLOUSE_IDS,
]);

export const ALL_SEPARATE_BOTTOM_IDS = new Set<string>([
  ...LEGACY_BOTTOM_IDS,
  ...BATCH_BOTTOM_IDS,
  ...BATCH_PAVADA_IDS,
]);

function batchBgPos(col: number, row: number): string {
  const x = (col / 2) * 100;
  const y = row * 100;
  return `${x.toFixed(1)}% ${y.toFixed(1)}%`;
}

function jewelBgPos(id: string): string | undefined {
  const coord = JEWELLERY_THUMB_COORDS[id];
  if (!coord) return undefined;
  const x = (coord[0] / (JEWELLERY_ATLAS_COLS - 1)) * 100;
  const y = (coord[1] / (JEWELLERY_ATLAS_ROWS - 1)) * 100;
  return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
}

const SUBCAT_LABEL_MAP = new Map<string, string>(
  WARDROBE_SUBCATEGORIES.map((s) => [s.id, s.label])
);

function subLabel(id: string): string {
  return SUBCAT_LABEL_MAP.get(id) ?? id;
}

function makeBatchItem(
  item: ClothingBatchItem,
  mainCategory: WardrobeMainCategoryId,
  subCategory: string,
  kind: WardrobeItemKind
): UnifiedWardrobeItem {
  return {
    id: item.id,
    name: item.name,
    subtitle: item.subtitle,
    mainCategory,
    subCategory,
    subCategoryLabel: subLabel(subCategory),
    kind,
    thumb: {
      type: 'batch_atlas',
      thumbClass: item.thumbClass,
      atlasUrl: item.thumbAtlasUrl,
      bgPos: batchBgPos(item.thumbCol, item.thumbRow),
      swatch: item.swatch,
    },
    swatch: item.swatch,
    focusCam: 'full',
    isStandaloneTop: BATCH_STANDALONE_TOP_IDS.has(item.id),
    isBlouse: ALL_BLOUSE_IDS.has(item.id),
  };
}

function makeFootwearItem(
  item: FootwearBatchItem,
  subCategory: string
): UnifiedWardrobeItem {
  return {
    id: item.id,
    name: item.name,
    subtitle: item.subtitle,
    mainCategory: 'footwear',
    subCategory,
    subCategoryLabel: subLabel(subCategory),
    kind: 'footwear',
    thumb: {
      type: 'footwear_atlas',
      thumbClass: item.thumbClass,
      bgPos: batchBgPos(item.thumbCol, item.thumbRow),
      swatch: '#d4ab4e',
    },
    swatch: '#d4ab4e',
    focusCam: 'footwear_front',
  };
}

function makeJewelleryItem(
  item: JewelleryItem,
  mainCategory: WardrobeMainCategoryId,
  subCategory: string,
  kind: WardrobeItemKind
): UnifiedWardrobeItem {
  const custom = item.customThumb;
  const jPos = jewelBgPos(item.id);
  const thumb: WardrobeThumbSpec = custom
    ? {
        type: 'custom_2x2',
        atlasUrl: custom.atlasUrl,
        bgPos: `${custom.col * 100}% ${custom.row * 100}%`,
        swatch: item.swatch,
      }
    : jPos
      ? {
          type: 'jewellery_atlas',
          atlasUrl: 'assets/ui/jewellery_thumbs_atlas.png',
          bgPos: jPos,
          swatch: item.swatch,
        }
      : {
          type: 'swatch',
          swatch: item.swatch,
        };

  return {
    id: item.id,
    name: item.name,
    subtitle: item.tag,
    mainCategory,
    subCategory,
    subCategoryLabel: subLabel(subCategory),
    kind,
    thumb,
    swatch: item.swatch,
    jewellerySlot: item.slot,
    focusCam: item.focusCam,
  };
}

function buildUnifiedCatalog(): UnifiedWardrobeItem[] {
  const list: UnifiedWardrobeItem[] = [];
  const seen = new Set<string>();
  const pushUnique = (item: UnifiedWardrobeItem) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    list.push(item);
  };

  // ==================== 1. OUTFITS ====================
  // Sarees (Batches 01, 02, 03 + legacy Royal Emerald Saree)
  for (const s of [...BATCH_01_KERALA_SAREES, ...BATCH_02_SOUTH_INDIAN_SILK_SAREES, ...BATCH_03_CONTEMPORARY_DESIGNER_SAREES]) {
    pushUnique(makeBatchItem(s, 'outfits', 'sarees', 'outfit'));
  }
  const legacySaree = WARDROBE_CATALOG.dresses.find((d) => d.id === 'saree_royal_gold');
  if (legacySaree) {
    pushUnique({
      id: legacySaree.id,
      name: legacySaree.name,
      subtitle: legacySaree.tag,
      mainCategory: 'outfits',
      subCategory: 'sarees',
      subCategoryLabel: subLabel('sarees'),
      kind: 'outfit',
      thumb: { type: 'swatch', swatch: legacySaree.color, badgeIcon: '🥻' },
      swatch: legacySaree.color,
      unlockLevel: legacySaree.unlockLevel,
      focusCam: 'full',
    });
  }

  // Half Sarees (Batch 05)
  for (const hs of BATCH_05_HALF_SAREES) {
    pushUnique(makeBatchItem(hs, 'outfits', 'half_sarees', 'outfit'));
  }

  // Lehenga & Ghagra (Batch 06)
  for (const l of BATCH_06_LEHENGAS) {
    pushUnique(makeBatchItem(l, 'outfits', 'lehenga', 'outfit'));
  }

  // Anarkali Dresses (Batch 07)
  for (const a of BATCH_07_ANARKALIS) {
    pushUnique(makeBatchItem(a, 'outfits', 'anarkali', 'outfit'));
  }

  // Salwar & Suit Sets (Batch 09)
  for (const sw of BATCH_09_SALWAR_SUITS) {
    pushUnique(makeBatchItem(sw, 'outfits', 'salwar', 'outfit'));
  }

  // Kurtis & Tunics (Batch 08 full kurti sets)
  for (const k of BATCH_08_KURTIS) {
    pushUnique(makeBatchItem(k, 'outfits', 'kurtis_sets', 'outfit'));
  }

  // Traditional & Fusion Outfits (Batch 10)
  for (const f of BATCH_10_INDIAN_FUSION) {
    pushUnique(makeBatchItem(f, 'outfits', 'traditional_indian', 'outfit'));
  }

  // Western Dresses (Batch 18)
  for (const d of BATCH_18_MODERN_FASHION_DRESSES) {
    pushUnique(makeBatchItem(d, 'outfits', 'western_dresses', 'outfit'));
  }

  // Party & Evening Dresses (Batch 19 + legacy Starlight Evening Gown)
  for (const d of BATCH_19_EVENING_PARTY_DRESSES) {
    pushUnique(makeBatchItem(d, 'outfits', 'party_dresses', 'outfit'));
  }
  const legacyGown = WARDROBE_CATALOG.dresses.find((d) => d.id === 'dress_starlight_gown');
  if (legacyGown) {
    pushUnique({
      id: legacyGown.id,
      name: legacyGown.name,
      subtitle: legacyGown.tag,
      mainCategory: 'outfits',
      subCategory: 'party_dresses',
      subCategoryLabel: subLabel('party_dresses'),
      kind: 'outfit',
      thumb: { type: 'swatch', swatch: legacyGown.color, badgeIcon: '👗' },
      swatch: legacyGown.color,
      unlockLevel: legacyGown.unlockLevel,
      focusCam: 'full',
    });
  }

  // Casual Dresses (Batch 17)
  for (const d of BATCH_17_CASUAL_DRESSES) {
    pushUnique(makeBatchItem(d, 'outfits', 'casual_dresses', 'outfit'));
  }

  // Sportswear (Batch 21)
  for (const sp of BATCH_21_SPORTS_ACTIVEWEAR) {
    pushUnique(makeBatchItem(sp, 'outfits', 'sportswear', 'outfit'));
  }

  // Nightwear (Batch 22)
  for (const nw of BATCH_22_NIGHTWEAR_LOUNGEWEAR) {
    pushUnique(makeBatchItem(nw, 'outfits', 'nightwear', 'outfit'));
  }

  // Special Occasion & Travel Outfits (Batch 20 split by actual occasion)
  const travelIds = new Set([
    'special_20_03_beach_vacation',
    'special_20_04_travel_comfort',
    'special_20_05_winter_coat',
  ]);
  for (const st of BATCH_20_SPECIAL_TRAVEL) {
    const sub = travelIds.has(st.id) ? 'travel_outfits' : 'special_occasion';
    pushUnique(makeBatchItem(st, 'outfits', sub, 'outfit'));
  }

  // ==================== 2. TOPS ====================
  for (const t of BATCH_11_CASUAL_TOPS) {
    const sub = t.id === 'casual_04_crop_top' ? 'crop_tops' : 'casual_tops';
    pushUnique(makeBatchItem(t, 'tops', sub, 'top'));
  }
  for (const t of BATCH_12_FASHION_TOPS) {
    pushUnique(makeBatchItem(t, 'tops', 'fashion_tops', 'top'));
  }
  for (const t of BATCH_13_SHIRTS_OUTERWEAR) {
    pushUnique(makeBatchItem(t, 'tops', 'shirts', 'top'));
  }
  for (const t of BATCH_23_TRADITIONAL_BLOUSES) {
    pushUnique(makeBatchItem(t, 'tops', 'traditional_blouses', 'top'));
  }
  for (const t of BATCH_24_DESIGNER_BLOUSES) {
    pushUnique(makeBatchItem(t, 'tops', 'designer_blouses', 'top'));
  }
  for (const lt of WARDROBE_CATALOG.tops) {
    const sub =
      lt.id === 'top_maroon_kurti'
        ? 'kurtis_tops'
        : lt.id === 'top_lavender_blouse'
          ? 'blouses'
          : 'casual_tops';
    pushUnique({
      id: lt.id,
      name: lt.name,
      subtitle: lt.tag,
      mainCategory: 'tops',
      subCategory: sub,
      subCategoryLabel: subLabel(sub),
      kind: 'top',
      thumb: { type: 'swatch', swatch: lt.color, badgeIcon: '👚' },
      swatch: lt.color,
      unlockLevel: lt.unlockLevel,
      focusCam: 'full',
      isStandaloneTop: true,
    });
  }

  // ==================== 3. BOTTOMS ====================
  for (const j of BATCH_14_JEANS_DENIM) {
    pushUnique(makeBatchItem(j, 'bottoms', 'jeans', 'bottom'));
  }
  const casualPantIds = new Set(['trousers_04_cargo', 'trousers_05_jogger', 'trousers_06_dhoti']);
  for (const tr of BATCH_15_TROUSERS_BOTTOMS) {
    const sub = casualPantIds.has(tr.id) ? 'casual_pants' : 'trousers';
    pushUnique(makeBatchItem(tr, 'bottoms', sub, 'bottom'));
  }
  for (const pv of BATCH_04_KERALA_PAVADAS) {
    pushUnique(makeBatchItem(pv, 'bottoms', 'kerala_pavadas', 'bottom'));
  }
  for (const sk of BATCH_16_WESTERN_SKIRTS) {
    pushUnique(makeBatchItem(sk, 'bottoms', 'western_skirts', 'bottom'));
  }
  for (const lb of WARDROBE_CATALOG.bottoms) {
    const sub =
      lb.id === 'bottom_blue_jeans'
        ? 'jeans'
        : lb.id === 'bottom_cream_trousers'
          ? 'trousers'
          : lb.id === 'bottom_lehenga_skirt'
            ? 'traditional_skirts'
            : 'western_skirts';
    pushUnique({
      id: lb.id,
      name: lb.name,
      subtitle: lb.tag,
      mainCategory: 'bottoms',
      subCategory: sub,
      subCategoryLabel: subLabel(sub),
      kind: 'bottom',
      thumb: { type: 'swatch', swatch: lb.color, badgeIcon: '👖' },
      swatch: lb.color,
      unlockLevel: lb.unlockLevel,
      focusCam: 'full',
    });
  }

  // ==================== 4. JEWELLERY ====================
  // Head & Hair Jewellery (14 items from HAIR_ACCESSORIES)
  for (const ha of HAIR_ACCESSORIES) {
    const jPos = jewelBgPos(ha.id);
    pushUnique({
      id: ha.id,
      name: ha.name,
      subtitle: ha.tag,
      mainCategory: 'jewellery',
      subCategory: 'head_hair',
      subCategoryLabel: subLabel('head_hair'),
      kind: 'jewellery_hair',
      thumb: jPos
        ? {
            type: 'jewellery_atlas',
            atlasUrl: 'assets/ui/jewellery_thumbs_atlas.png',
            bgPos: jPos,
            swatch: ha.swatch,
          }
        : { type: 'swatch', swatch: ha.swatch, badgeIcon: '👑' },
      swatch: ha.swatch,
      focusCam: 'face',
    });
  }

  // Body Jewellery & Non-Jewellery Accessories from JEWELLERY_CATALOG
  for (const item of JEWELLERY_CATALOG) {
    if (item.slot === 'earrings') {
      pushUnique(makeJewelleryItem(item, 'jewellery', 'earrings', 'jewellery_body'));
    } else if (item.slot === 'necklace') {
      pushUnique(makeJewelleryItem(item, 'jewellery', 'necklaces', 'jewellery_body'));
    } else if (item.slot === 'wrist' || item.slot === 'ring') {
      pushUnique(makeJewelleryItem(item, 'jewellery', 'hand_jewellery', 'jewellery_body'));
    } else if (item.slot === 'anklet' || item.slot === 'waist' || item.slot === 'armlet') {
      pushUnique(makeJewelleryItem(item, 'jewellery', 'other_jewellery', 'jewellery_body'));
    } else if (item.slot === 'handbag') {
      pushUnique(makeJewelleryItem(item, 'others', 'bags', 'other_acc'));
    } else if (item.slot === 'backpack') {
      pushUnique(makeJewelleryItem(item, 'others', 'backpacks', 'other_acc'));
    } else if (item.slot === 'scarf') {
      pushUnique(makeJewelleryItem(item, 'others', 'scarves', 'other_acc'));
    } else if (item.slot === 'hat') {
      pushUnique(makeJewelleryItem(item, 'others', 'other_accessories', 'other_acc'));
    }
  }

  // Legacy built-in jewellery accessories
  for (const la of WARDROBE_CATALOG.accessories) {
    const sub =
      la.id === 'acc_hoop_earrings'
        ? 'earrings'
        : la.id === 'acc_gold_bracelet'
          ? 'hand_jewellery'
          : 'necklaces';
    const slot: JewellerySlot =
      la.id === 'acc_hoop_earrings'
        ? 'earrings'
        : la.id === 'acc_gold_bracelet'
          ? 'wrist'
          : 'necklace';
    pushUnique({
      id: la.id,
      name: la.name,
      subtitle: la.tag,
      mainCategory: 'jewellery',
      subCategory: sub,
      subCategoryLabel: subLabel(sub),
      kind: 'jewellery_body',
      thumb: { type: 'swatch', swatch: la.color, badgeIcon: '💎' },
      swatch: la.color,
      jewellerySlot: slot,
      focusCam: slot === 'earrings' ? 'face' : slot === 'necklace' ? 'neck' : 'wrists',
    });
  }

  // ==================== 5. FOOTWEAR ====================
  const fwSubMap: Record<string, string> = {
    footwear_a01_kerala_sandals: 'traditional_footwear',
    footwear_a02_embroidered_flats: 'flats',
    footwear_a03_traditional_juttis: 'traditional_footwear',
    footwear_a04_kolhapuri_sandals: 'sandals',
    footwear_a05_bridal_heels: 'traditional_footwear',
    footwear_a06_ethnic_wedges: 'sandals',
    footwear_b01_casual_sneakers: 'sneakers',
    footwear_b02_running_shoes: 'sneakers',
    footwear_b03_ballet_flats: 'flats',
    footwear_b04_high_heels: 'heels',
    footwear_b05_block_heels: 'heels',
    footwear_b06_ankle_boots: 'boots',
  };
  for (const fw of [...FOOTWEAR_BATCH_A_TRADITIONAL, ...FOOTWEAR_BATCH_B_MODERN]) {
    pushUnique(makeFootwearItem(fw, fwSubMap[fw.id] ?? 'traditional_footwear'));
  }
  for (const lf of WARDROBE_CATALOG.footwear) {
    const sub =
      lf.id === 'shoes_gold_juttis'
        ? 'traditional_footwear'
        : lf.id === 'shoes_pearl_heels'
          ? 'heels'
          : 'sneakers';
    pushUnique({
      id: lf.id,
      name: lf.name,
      subtitle: lf.tag,
      mainCategory: 'footwear',
      subCategory: sub,
      subCategoryLabel: subLabel(sub),
      kind: 'footwear',
      thumb: { type: 'swatch', swatch: lf.color, badgeIcon: '👠' },
      swatch: lf.color,
      unlockLevel: lf.unlockLevel,
      focusCam: 'footwear_front',
    });
  }
  pushUnique({
    id: 'barefoot',
    name: 'Barefoot',
    subtitle: 'No Footwear',
    mainCategory: 'footwear',
    subCategory: 'other_footwear',
    subCategoryLabel: subLabel('other_footwear'),
    kind: 'footwear',
    thumb: { type: 'swatch', swatch: '#b98c72', badgeIcon: '🦶' },
    swatch: '#b98c72',
    focusCam: 'footwear_front',
  });

  // ==================== 3.5 HAIR (56 Hairstyles + 7 Hair Colours) ====================
  for (const h of HAIRSTYLE_CATALOG) {
    const bgX = (h.thumbCol / 7) * 100;
    const bgY = (h.thumbRow / 6) * 100;
    pushUnique({
      id: h.id,
      name: h.name,
      subtitle: `#${h.num} · ${h.batch}`,
      mainCategory: 'hair',
      subCategory: h.category,
      subCategoryLabel: subLabel(h.category),
      kind: 'hairstyle',
      thumb: {
        type: 'hair_atlas',
        atlasUrl: 'assets/ui/hair_thumbs_atlas.png',
        bgPos: `${bgX.toFixed(2)}% ${bgY.toFixed(2)}%`,
        swatch: '#1c1822',
      },
      swatch: '#1c1822',
      focusCam: 'face',
    });
  }
  for (const hc of HAIR_COLORS) {
    pushUnique({
      id: `haircolor_${hc.id}`,
      name: hc.name,
      subtitle: 'Hair Colour',
      mainCategory: 'hair',
      subCategory: 'hair_colors',
      subCategoryLabel: subLabel('hair_colors'),
      kind: 'hair_color',
      thumb: {
        type: 'swatch',
        swatch: hc.swatch,
        badgeIcon: '🎨',
      },
      swatch: hc.swatch,
      focusCam: 'face',
      hairColorId: hc.id,
    });
  }

  // Safety check: ensure every single batch clothing item is included
  for (const item of ALL_CLOTHING_BATCH_ITEMS) {
    if (!seen.has(item.id)) {
      pushUnique(makeBatchItem(item, 'outfits', 'traditional_indian', 'outfit'));
    }
  }

  return list;
}

export const UNIFIED_WARDROBE_ITEMS: UnifiedWardrobeItem[] = buildUnifiedCatalog();

export const UNIFIED_WARDROBE_BY_ID = new Map<string, UnifiedWardrobeItem>(
  UNIFIED_WARDROBE_ITEMS.map((item) => [item.id, item])
);

const HAIR_ACCESSORY_ITEMS: UnifiedWardrobeItem[] = UNIFIED_WARDROBE_ITEMS.filter(
  (item) => item.kind === 'jewellery_hair'
);

export function getSubcategoriesForMain(mainCat: WardrobeMainCategoryId): Array<WardrobeSubCategoryDef & { count: number }> {
  if (mainCat === 'makeup') {
    return WARDROBE_SUBCATEGORIES.filter((sc) => sc.mainCategory === 'makeup').map((sc) => ({
      ...sc,
      count: 0,
    }));
  }
  const counts = new Map<string, number>();
  for (const item of UNIFIED_WARDROBE_ITEMS) {
    if (item.mainCategory === mainCat) {
      counts.set(item.subCategory, (counts.get(item.subCategory) ?? 0) + 1);
    }
  }
  if (mainCat === 'hair') {
    counts.set('hair_accessories', HAIR_ACCESSORY_ITEMS.length);
  }
  return WARDROBE_SUBCATEGORIES
    .filter((sc) => sc.mainCategory === mainCat && (counts.get(sc.id) ?? 0) > 0)
    .map((sc) => ({ ...sc, count: counts.get(sc.id) ?? 0 }));
}

export function getItemsForCategory(
  mainCat: WardrobeMainCategoryId,
  subCat: string | 'all',
  searchQuery = ''
): UnifiedWardrobeItem[] {
  const q = searchQuery.trim().toLowerCase();
  if (mainCat === 'hair' && subCat === 'hair_accessories') {
    return HAIR_ACCESSORY_ITEMS.filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.subCategoryLabel.toLowerCase().includes(q)
      );
    });
  }
  return UNIFIED_WARDROBE_ITEMS.filter((item) => {
    if (item.mainCategory !== mainCat) return false;
    if (mainCat === 'hair' && subCat === 'all' && item.kind === 'hair_color') return false;
    if (subCat !== 'all' && item.subCategory !== subCat) return false;
    if (q) {
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.subCategoryLabel.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function getWardrobeItemLabel(id: string): string {
  if (id === INNERWEAR_DEFAULT_ID || !id) return 'Default Innerwear';
  if (id === 'barefoot') return 'Barefoot';
  if (id.startsWith('haircolor_')) {
    const cid = id.slice('haircolor_'.length);
    return HAIR_COLOR_BY_ID.get(cid)?.name ?? id;
  }
  return (
    UNIFIED_WARDROBE_BY_ID.get(id)?.name ??
    HAIRSTYLE_BY_ID.get(id)?.name ??
    HAIR_COLOR_BY_ID.get(id)?.name ??
    CLOTHING_BATCH_BY_ID.get(id)?.name ??
    FOOTWEAR_BATCH_BY_ID.get(id)?.name ??
    JEWELLERY_BY_ID.get(id)?.name ??
    HAIR_ACC_BY_ID.get(id)?.name ??
    id
  );
}

export function isCompleteOutfitId(id: string): boolean {
  const item = UNIFIED_WARDROBE_BY_ID.get(id);
  return item?.kind === 'outfit';
}

export function isSeparateTopId(id: string): boolean {
  return ALL_SEPARATE_TOP_IDS.has(id);
}

export function isSeparateBottomId(id: string): boolean {
  return ALL_SEPARATE_BOTTOM_IDS.has(id);
}

export function isBlouseCompatibleBottom(bottomId: string): boolean {
  return COMPATIBLE_BLOUSE_PAIR_IDS.has(bottomId) || BATCH_BOTTOM_IDS.has(bottomId) || LEGACY_BOTTOM_IDS.has(bottomId);
}
