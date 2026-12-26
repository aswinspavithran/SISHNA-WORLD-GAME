import {
  DEFAULT_BEAUTY_STATE,
  hydrateBeautyState,
  type BeautyCategory,
  type BeautyState,
  type FacialExpression,
} from './beautyCatalog';
import {
  bindBeautyCategoryControlsEvents,
  buildBeautyCategoryControlsHtml,
} from './beautyStudioUI';
import {
  HAIR_COLORS,
  HAIR_COLOR_BY_ID,
  HAIRSTYLE_BY_ID,
  resolveHairId,
} from './hairCatalog';
import {
  ALL_SEPARATE_BOTTOM_IDS,
  TEMP_PREVIEW_BOTTOM_ID,
  TEMP_PREVIEW_BOTTOM_NAME,
  UNIFIED_WARDROBE_BY_ID,
  WARDROBE_MAIN_CATEGORIES,
  getItemsForCategory,
  getSubcategoriesForMain,
  getWardrobeItemLabel,
  isCompleteOutfitId,
  isSeparateTopId,
  type UnifiedWardrobeItem,
  type WardrobeMainCategoryId,
} from './wardrobeCatalog';
import { INNERWEAR_DEFAULT_ID, type SavedGameState, type WardrobeState } from './types';

export type WearingRemoveSlot =
  | 'outfit'
  | 'top'
  | 'bottom'
  | 'footwear'
  | 'hair'
  | 'makeup'
  | 'all_clothes';

export interface WardrobeViewState {
  save: SavedGameState;
  draft: WardrobeState;
  saved: WardrobeState;
  mainCategory: WardrobeMainCategoryId;
  subCategory: string;
  searchQuery: string;
  focusedItemId: string | null;
  tempBottomActive: boolean;
  isDirty: boolean;
  showExitConfirm: boolean;
  showWearingBox: boolean;
  keepSuccessFlash: boolean;
  camPreset: string;
  dragCueFaded: boolean;
  isCoarsePointer: boolean;
  devBypass: boolean;
  makeupComparingOriginal: boolean;
  makeupExpression: FacialExpression;
  makeupLookNameInput: string;
}

export interface WardrobeUIHandlers {
  onSelectMainCategory(cat: WardrobeMainCategoryId): void;
  onSelectSubCategory(sub: string): void;
  onSearchChange(query: string): void;
  onSelectItem(item: UnifiedWardrobeItem): void;
  onSelectHairColor(colorId: string): void;
  onRemoveAccessory(id: string, kind: 'jewellery_hair' | 'jewellery_body' | 'other_acc'): void;
  onRemoveSlot(slot: WearingRemoveSlot): void;
  onEquipDefaultOutfit(): void;
  onToggleWearingBox(open: boolean): void;
  onKeep(): void;
  onUndo(): void;
  onRequestExit(): void;
  onExitKeep(): void;
  onExitDiscard(): void;
  onExitCancel(): void;
  onCameraAction(action: string): void;
  onGoToBottoms(): void;
  // Integrated Makeup / Beauty controls
  onPatchBeauty(patch: Partial<BeautyState>, rerender?: boolean): void;
  onResetBeautyCategory(): void;
  onResetBeautyAll(): void;
  onToggleBeautyCompare(): void;
  onSetExpression(expr: FacialExpression): void;
  onSaveBeautyLook(name: string): void;
  onLoadBeautyLook(lookId: string): void;
  onDeleteBeautyLook(lookId: string): void;
  onUpdateLookName(val: string): void;
}

const CAT_ICONS: Record<WardrobeMainCategoryId, string> = {
  outfits: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 4.5L14 7l3.5-2.5 2 3-2.5 3.5 4.5 12.5H6.5L11 11 8.5 7.5l2-3z"/><path d="M10.5 11h7"/><path d="M12 11l-1.2 12.5M16 11l1.2 12.5"/></svg>`,
  tops: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5.5L5 8.5l2.5 4.5 2-1.2V22.5h9V11.8l2 1.2L23 8.5l-4.5-3a4.8 4.8 0 0 1-9 0z"/></svg>`,
  bottoms: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 5.5h11l1.2 17h-4.4L14 13.5l-2.3 9H7.3l1.2-17z"/><path d="M8.3 9h11.4"/><path d="M14 5.5v4"/></svg>`,
  hair: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 13c0-4.2 2.8-7.5 6.5-7.5s6.5 3.3 6.5 7.5c0 3.6 1 7.2-1.5 9.8-.8-1.4-1.3-3-1.4-5.2"/><path d="M7.5 13c0 3.6-1 7.2 1.5 9.8.8-1.4 1.3-3 1.4-5.2"/><path d="M10.2 12.2c1.2-1.2 2.4-1.6 3.8-1.6s2.6.4 3.8 1.6"/></svg>`,
  makeup: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 13h6v9.5a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 11 22.5V13z"/><path d="M12 13V8.2c0-.9 1.6-2.7 3.2-3.2.5-.1.8.3.8.8V13"/><path d="M11 17h6"/></svg>`,
  jewellery: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 7.5c1.5 6.8 4.5 10.5 7.5 10.5s6-3.7 7.5-10.5"/><path d="M14 18l-2.2 3.2L14 23.5l2.2-2.3L14 18z"/><circle cx="10" cy="15.8" r="1"/><circle cx="18" cy="15.8" r="1"/></svg>`,
  footwear: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5c2.2 1.8 4.8 5.2 9.5 6.3 2.5.6 5.2.5 6.5 1.8.4.4.4 1.4-.5 1.4H14c-2.5 0-4.2-1.8-6-4.2V22H6v-9.5z"/></svg>`,
  others: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="10.5" width="16" height="12" rx="3"/><path d="M10 10.5V8.8a4 4 0 0 1 8 0v1.7"/><path d="M6 14.5h16"/><circle cx="14" cy="16.5" r="1.2"/></svg>`,
};

const ICON_UNDO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>`;
const ICON_CAM_RESET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`;
const ICON_BACK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`;
const ICON_SEARCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
const ICON_SPARKLE = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z"/></svg>`;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderThumbVisual(item: UnifiedWardrobeItem, extraClass = ''): string {
  const t = item.thumb;
  if (t.type === 'batch_atlas' || t.type === 'footwear_atlas') {
    return `<div class="wd-thumb-media saree-thumb ${t.thumbClass ?? ''} ${extraClass}" style="background-position:${t.bgPos ?? '0% 0%'};"></div>`;
  }
  if (t.type === 'jewellery_atlas') {
    return `<div class="wd-thumb-media wd-thumb-jewel ${extraClass}" style="background-position:${t.bgPos ?? '0% 0%'};"></div>`;
  }
  if (t.type === 'hair_atlas') {
    return `<div class="wd-thumb-media wd-thumb-hair ${extraClass}" style="background-position:${t.bgPos ?? '0% 0%'};"></div>`;
  }
  if (t.type === 'custom_2x2' && t.atlasUrl) {
    return `<div class="wd-thumb-media wd-thumb-2x2 ${extraClass}" style="background-image:url('${t.atlasUrl}');background-position:${t.bgPos ?? '0% 0%'};"></div>`;
  }
  return `
    <div class="wd-thumb-media wd-thumb-swatch ${extraClass}" style="--swatch:${t.swatch};">
      <div class="wd-swatch-orb" style="background:${t.swatch};"></div>
      <span class="wd-swatch-emblem">${t.badgeIcon ?? '✦'}</span>
    </div>`;
}

function isBeautyEqual(a?: BeautyState, b?: BeautyState): boolean {
  return JSON.stringify(hydrateBeautyState(a)) === JSON.stringify(hydrateBeautyState(b));
}

function describeActiveMakeup(beauty?: BeautyState): { summary: string; isCustomized: boolean } {
  const b = hydrateBeautyState(beauty);
  const parts: string[] = [];
  if (b.lipstickIntensity > 0.05) parts.push('Lipstick');
  if (b.eyeshadowIntensity > 0.05) parts.push('Eyeshadow');
  if (b.eyelinerStyle !== 'none' && b.eyelinerIntensity > 0.05) parts.push('Eyeliner');
  if (b.blushIntensity > 0.05) parts.push('Blush');
  if (b.highlighterIntensity > 0.05) parts.push('Highlighter');
  if (b.bindiDesign !== 'none') parts.push('Bindi');
  if (b.noseJewelStyle !== 'none') parts.push('Nose Jewel');
  const isCustomized = !isBeautyEqual(b, DEFAULT_BEAUTY_STATE);
  if (parts.length > 0) {
    return { summary: parts.join(' · '), isCustomized };
  }
  if (isCustomized) {
    return { summary: 'Custom Facial & Skin Styling', isCustomized: true };
  }
  return { summary: 'Natural Sishna Look', isCustomized: false };
}

function isItemInDraft(item: UnifiedWardrobeItem, draft: WardrobeState, tempBottomActive: boolean): boolean {
  if (item.kind === 'outfit') return draft.top === item.id;
  if (item.kind === 'top') return draft.top === item.id;
  if (item.kind === 'bottom') {
    if (isCompleteOutfitId(draft.top)) return false;
    if (tempBottomActive && draft.bottom === item.id) return false;
    return draft.bottom === item.id;
  }
  if (item.kind === 'hairstyle') return resolveHairId(draft.hair) === item.id;
  if (item.kind === 'hair_color') return (draft.hairColor ?? 'natural_black') === item.hairColorId;
  if (item.kind === 'footwear') return draft.footwear === item.id;
  if (item.kind === 'jewellery_hair') return (draft.hairAccessories ?? []).includes(item.id);
  return (draft.accessories ?? []).includes(item.id);
}

function isItemInSaved(item: UnifiedWardrobeItem, saved: WardrobeState): boolean {
  if (item.kind === 'outfit') return saved.top === item.id;
  if (item.kind === 'top') return saved.top === item.id;
  if (item.kind === 'bottom') {
    if (isCompleteOutfitId(saved.top)) return false;
    return saved.bottom === item.id;
  }
  if (item.kind === 'hairstyle') return resolveHairId(saved.hair) === item.id;
  if (item.kind === 'hair_color') return (saved.hairColor ?? 'natural_black') === item.hairColorId;
  if (item.kind === 'footwear') return saved.footwear === item.id;
  if (item.kind === 'jewellery_hair') return (saved.hairAccessories ?? []).includes(item.id);
  return (saved.accessories ?? []).includes(item.id);
}

function hasCategoryPendingChanges(
  cat: WardrobeMainCategoryId,
  draft: WardrobeState,
  saved: WardrobeState,
  tempBottomActive: boolean
): boolean {
  if (cat === 'outfits') {
    return (isCompleteOutfitId(draft.top) || isCompleteOutfitId(saved.top)) && draft.top !== saved.top;
  }
  if (cat === 'tops') {
    return (
      (isSeparateTopId(draft.top) ||
        isSeparateTopId(saved.top) ||
        draft.top === INNERWEAR_DEFAULT_ID ||
        saved.top === INNERWEAR_DEFAULT_ID) &&
      draft.top !== saved.top
    );
  }
  if (cat === 'bottoms') {
    if (tempBottomActive) return false;
    return !isCompleteOutfitId(draft.top) && draft.bottom !== saved.bottom;
  }
  if (cat === 'hair') {
    return (
      resolveHairId(draft.hair) !== resolveHairId(saved.hair) ||
      (draft.hairColor ?? 'natural_black') !== (saved.hairColor ?? 'natural_black')
    );
  }
  if (cat === 'makeup') {
    return !isBeautyEqual(draft.beauty, saved.beauty);
  }
  if (cat === 'footwear') {
    return draft.footwear !== saved.footwear;
  }
  if (cat === 'jewellery') {
    const draftHair = JSON.stringify([...(draft.hairAccessories ?? [])].sort());
    const savedHair = JSON.stringify([...(saved.hairAccessories ?? [])].sort());
    if (draftHair !== savedHair) return true;
    const isOther = (id: string) => UNIFIED_WARDROBE_BY_ID.get(id)?.mainCategory === 'others';
    const dJewel = JSON.stringify((draft.accessories ?? []).filter((id) => !isOther(id)).sort());
    const sJewel = JSON.stringify((saved.accessories ?? []).filter((id) => !isOther(id)).sort());
    return dJewel !== sJewel;
  }
  if (cat === 'others') {
    const isOther = (id: string) => UNIFIED_WARDROBE_BY_ID.get(id)?.mainCategory === 'others';
    const dOther = JSON.stringify((draft.accessories ?? []).filter(isOther).sort());
    const sOther = JSON.stringify((saved.accessories ?? []).filter(isOther).sort());
    return dOther !== sOther;
  }
  return false;
}

function buildPendingSummaryList(draft: WardrobeState, saved: WardrobeState, tempBottomActive: boolean): string[] {
  const changes: string[] = [];
  if (draft.top !== saved.top) {
    if (draft.top === INNERWEAR_DEFAULT_ID) {
      changes.push('Top / Outfit: Default Modest Innerwear');
    } else {
      const kindLbl = isCompleteOutfitId(draft.top) ? 'Outfit' : 'Top';
      changes.push(`${kindLbl}: ${getWardrobeItemLabel(draft.top)}`);
    }
  }
  if (!isCompleteOutfitId(draft.top) && !tempBottomActive && draft.bottom !== saved.bottom) {
    changes.push(
      `Bottom: ${draft.bottom === INNERWEAR_DEFAULT_ID ? 'Default Innerwear Shorts' : getWardrobeItemLabel(draft.bottom)}`
    );
  }
  if (resolveHairId(draft.hair) !== resolveHairId(saved.hair) || (draft.hairColor ?? 'natural_black') !== (saved.hairColor ?? 'natural_black')) {
    const hName = HAIRSTYLE_BY_ID.get(resolveHairId(draft.hair))?.name ?? getWardrobeItemLabel(draft.hair);
    const cName = HAIR_COLOR_BY_ID.get(draft.hairColor ?? 'natural_black')?.name ?? 'Natural Black';
    changes.push(`Hair: ${hName} (${cName})`);
  }
  if (!isBeautyEqual(draft.beauty, saved.beauty)) {
    changes.push(`Makeup: ${describeActiveMakeup(draft.beauty).summary}`);
  }
  if (draft.footwear !== saved.footwear) {
    changes.push(`Footwear: ${getWardrobeItemLabel(draft.footwear)}`);
  }
  const dAcc = [...(draft.accessories ?? []), ...(draft.hairAccessories ?? [])].sort().join(',');
  const sAcc = [...(saved.accessories ?? []), ...(saved.hairAccessories ?? [])].sort().join(',');
  if (dAcc !== sAcc) {
    const totalAcc = (draft.accessories ?? []).length + (draft.hairAccessories ?? []).length;
    changes.push(`Jewellery & Accessories (${totalAcc} active)`);
  }
  return changes;
}

function countWornItems(draft: WardrobeState): number {
  let count = 0;
  const fullOutfit = isCompleteOutfitId(draft.top);
  if (fullOutfit) {
    count += 1;
  } else {
    if (draft.top && draft.top !== INNERWEAR_DEFAULT_ID) count += 1;
    if (draft.bottom && draft.bottom !== INNERWEAR_DEFAULT_ID) count += 1;
  }
  if (draft.footwear && draft.footwear !== 'barefoot') count += 1;
  count += (draft.hairAccessories ?? []).length;
  count += (draft.accessories ?? []).length;
  if (describeActiveMakeup(draft.beauty).isCustomized) count += 1;
  return count;
}

function buildWearingBoxHtml(draft: WardrobeState): string {
  const fullOutfit = isCompleteOutfitId(draft.top);
  const hasOuterTop = Boolean(draft.top) && draft.top !== INNERWEAR_DEFAULT_ID;
  const hasOuterBottom = !fullOutfit && Boolean(draft.bottom) && draft.bottom !== INNERWEAR_DEFAULT_ID;
  const hasFootwear = Boolean(draft.footwear) && draft.footwear !== 'barefoot';
  const resolvedHair = resolveHairId(draft.hair);
  const hairName = HAIRSTYLE_BY_ID.get(resolvedHair)?.name ?? getWardrobeItemLabel(resolvedHair);
  const hairColorName = HAIR_COLOR_BY_ID.get(draft.hairColor ?? 'natural_black')?.name ?? 'Natural Black';
  const isDefaultHair =
    resolvedHair === 'hair_01_long_straight_center' && (draft.hairColor ?? 'natural_black') === 'natural_black';
  const makeupInfo = describeActiveMakeup(draft.beauty);

  const jewelItems: Array<{ id: string; name: string; kind: 'jewellery_hair' | 'jewellery_body' }> = [];
  const otherItems: Array<{ id: string; name: string }> = [];

  for (const hid of draft.hairAccessories ?? []) {
    jewelItems.push({ id: hid, name: getWardrobeItemLabel(hid), kind: 'jewellery_hair' });
  }
  for (const aid of draft.accessories ?? []) {
    const u = UNIFIED_WARDROBE_BY_ID.get(aid);
    if (u?.mainCategory === 'others') {
      otherItems.push({ id: aid, name: u.name });
    } else {
      jewelItems.push({ id: aid, name: u?.name ?? getWardrobeItemLabel(aid), kind: 'jewellery_body' });
    }
  }

  const hasAnyOuterClothing = hasOuterTop || hasOuterBottom;

  return `
    <div class="wd-confirm-backdrop interactive" id="wd-wearing-backdrop">
      <div class="wd-wearing-card interactive" role="dialog" aria-modal="true" aria-label="Currently Wearing">
        <div class="wd-wearing-head">
          <div>
            <div class="wd-confirm-eyebrow">SISHNA'S ACTIVE LOOK</div>
            <h3 class="wd-confirm-title">Currently Wearing</h3>
          </div>
          <button class="close-btn interactive" id="wd-wearing-close" aria-label="Close Currently Wearing">✕</button>
        </div>

        <div class="wd-wearing-note">
          <span>🛡️</span>
          <span>Removing outer clothes automatically equips Sishna's modest default innerwear — she is never undressed.</span>
        </div>

        <div class="wd-wearing-list" data-scroll-key="wd:wearing">
          ${
            fullOutfit
              ? `
                <div class="wd-wearing-row">
                  <div class="wd-wearing-info">
                    <span class="wd-wearing-slot">Outfit</span>
                    <span class="wd-wearing-val">${escapeHtml(getWardrobeItemLabel(draft.top))}</span>
                  </div>
                  <button class="wd-remove-btn interactive" data-wd-remove-slot="outfit">Remove</button>
                </div>`
              : `
                <div class="wd-wearing-row">
                  <div class="wd-wearing-info">
                    <span class="wd-wearing-slot">Top</span>
                    <span class="wd-wearing-val">${hasOuterTop ? escapeHtml(getWardrobeItemLabel(draft.top)) : 'Default Innerwear Camisole'}</span>
                  </div>
                  ${
                    hasOuterTop
                      ? `<button class="wd-remove-btn interactive" data-wd-remove-slot="top">Remove</button>`
                      : `<span class="wd-modest-badge">Modest Base</span>`
                  }
                </div>
                <div class="wd-wearing-row">
                  <div class="wd-wearing-info">
                    <span class="wd-wearing-slot">Bottom</span>
                    <span class="wd-wearing-val">${hasOuterBottom ? escapeHtml(getWardrobeItemLabel(draft.bottom)) : 'Default Innerwear Shorts'}</span>
                  </div>
                  ${
                    hasOuterBottom
                      ? `<button class="wd-remove-btn interactive" data-wd-remove-slot="bottom">Remove</button>`
                      : `<span class="wd-modest-badge">Modest Base</span>`
                  }
                </div>`
          }

          <div class="wd-wearing-row">
            <div class="wd-wearing-info">
              <span class="wd-wearing-slot">Footwear</span>
              <span class="wd-wearing-val">${hasFootwear ? escapeHtml(getWardrobeItemLabel(draft.footwear)) : 'Barefoot'}</span>
            </div>
            ${
              hasFootwear
                ? `<button class="wd-remove-btn interactive" data-wd-remove-slot="footwear">Remove</button>`
                : `<span class="wd-modest-badge">Barefoot</span>`
            }
          </div>

          <div class="wd-wearing-row">
            <div class="wd-wearing-info">
              <span class="wd-wearing-slot">Hair</span>
              <span class="wd-wearing-val">${escapeHtml(hairName)} · ${escapeHtml(hairColorName)}</span>
            </div>
            ${
              !isDefaultHair
                ? `<button class="wd-remove-btn interactive" data-wd-remove-slot="hair">Reset</button>`
                : `<span class="wd-modest-badge">Default</span>`
            }
          </div>

          <div class="wd-wearing-row">
            <div class="wd-wearing-info">
              <span class="wd-wearing-slot">Makeup</span>
              <span class="wd-wearing-val">${escapeHtml(makeupInfo.summary)}</span>
            </div>
            ${
              makeupInfo.isCustomized
                ? `<button class="wd-remove-btn interactive" data-wd-remove-slot="makeup">Remove</button>`
                : `<span class="wd-modest-badge">Natural</span>`
            }
          </div>

          <div class="wd-wearing-section-lbl">Jewellery (${jewelItems.length})</div>
          ${
            jewelItems.length > 0
              ? jewelItems
                  .map(
                    (j) => `
                <div class="wd-wearing-row">
                  <div class="wd-wearing-info">
                    <span class="wd-wearing-slot">Jewellery</span>
                    <span class="wd-wearing-val">${escapeHtml(j.name)}</span>
                  </div>
                  <button class="wd-remove-btn interactive" data-wd-remove-acc="${j.id}" data-wd-remove-kind="${j.kind}">Remove</button>
                </div>`
                  )
                  .join('')
              : `<div class="wd-wearing-empty">No jewellery worn</div>`
          }

          <div class="wd-wearing-section-lbl">Others (${otherItems.length})</div>
          ${
            otherItems.length > 0
              ? otherItems
                  .map(
                    (o) => `
                <div class="wd-wearing-row">
                  <div class="wd-wearing-info">
                    <span class="wd-wearing-slot">Other</span>
                    <span class="wd-wearing-val">${escapeHtml(o.name)}</span>
                  </div>
                  <button class="wd-remove-btn interactive" data-wd-remove-acc="${o.id}" data-wd-remove-kind="other_acc">Remove</button>
                </div>`
                  )
                  .join('')
              : `<div class="wd-wearing-empty">No bags, scarves, or hats worn</div>`
          }
        </div>

        <div class="wd-wearing-footer">
          <button class="wd-btn-discard interactive" id="wd-remove-all-clothes" ${!hasAnyOuterClothing ? 'disabled' : ''}>
            Remove All Clothes
          </button>
          <button class="wd-btn-keep-sm interactive" id="wd-wearing-default-btn">
            ✨ Default Lobby Outfit
          </button>
        </div>
      </div>
    </div>
  `;
}

export function buildWardrobeScreenHtml(st: WardrobeViewState): string {
  const {
    save,
    draft,
    saved,
    mainCategory,
    subCategory,
    searchQuery,
    focusedItemId,
    tempBottomActive,
    isDirty,
    showExitConfirm,
    showWearingBox,
    keepSuccessFlash,
    camPreset,
    dragCueFaded,
    isCoarsePointer,
    devBypass,
    makeupComparingOriginal,
    makeupExpression,
    makeupLookNameInput,
  } = st;

  const playerLevel = save.profile.level;
  const subcats = getSubcategoriesForMain(mainCategory);
  const validSub =
    mainCategory === 'makeup'
      ? subcats.some((sc) => sc.id === subCategory)
        ? subCategory
        : subcats[0]?.id ?? 'makeup_presets'
      : subCategory === 'all' || subcats.some((sc) => sc.id === subCategory)
        ? subCategory
        : subcats[0]?.id ?? 'all';
  const items = mainCategory === 'makeup' ? [] : getItemsForCategory(mainCategory, validSub, searchQuery);

  const activeMainDef = WARDROBE_MAIN_CATEGORIES.find((c) => c.id === mainCategory) ?? WARDROBE_MAIN_CATEGORIES[0];
  const activeSubDef = subcats.find((s) => s.id === validSub);

  const resolvedHairId = resolveHairId(draft.hair);
  const currentHairEntry = HAIRSTYLE_BY_ID.get(resolvedHairId);
  const currentHairColorId = draft.hairColor ?? 'natural_black';

  // Determine the summary item shown in the bottom footer
  const focusedItem =
    (focusedItemId ? UNIFIED_WARDROBE_BY_ID.get(focusedItemId) : undefined) ??
    (mainCategory === 'hair'
      ? UNIFIED_WARDROBE_BY_ID.get(resolvedHairId)
      : mainCategory === 'footwear'
        ? UNIFIED_WARDROBE_BY_ID.get(draft.footwear)
        : mainCategory === 'bottoms' && ALL_SEPARATE_BOTTOM_IDS.has(draft.bottom)
          ? UNIFIED_WARDROBE_BY_ID.get(draft.bottom)
          : UNIFIED_WARDROBE_BY_ID.get(draft.top)) ??
    items[0];

  // Context bars at top of right panel
  let activeChipsHtml = '';
  if (mainCategory === 'hair') {
    activeChipsHtml = `
      <div class="wd-hair-color-strip">
        <span class="wd-equipped-strip-lbl">Colour:</span>
        <div class="wd-hair-swatches">
          ${HAIR_COLORS.map(
            (c) =>
              `<button class="wd-hair-swatch interactive ${currentHairColorId === c.id ? 'active' : ''}" data-wd-hair-color="${c.id}" style="background:${c.swatch};" title="${escapeHtml(c.name)}" aria-label="${escapeHtml(c.name)}"></button>`
          ).join('')}
        </div>
        <span class="wd-hair-color-name">${escapeHtml(HAIR_COLOR_BY_ID.get(currentHairColorId)?.name ?? 'Natural Black')}</span>
      </div>`;
  } else if (mainCategory === 'makeup') {
    const exprs: Array<{ id: FacialExpression; label: string }> = [
      { id: 'neutral', label: 'Neutral' },
      { id: 'smile', label: 'Smile' },
      { id: 'happy', label: 'Happy' },
      { id: 'surprised', label: 'Surprised' },
      { id: 'talk', label: 'Talk' },
    ];
    activeChipsHtml = `
      <div class="wd-makeup-toolbar">
        <div class="wd-makeup-actions">
          <button class="wd-mk-pill interactive ${makeupComparingOriginal ? 'active' : ''}" id="wd-mk-compare">
            ${makeupComparingOriginal ? '👁️ Original' : '👁️ Compare'}
          </button>
          <button class="wd-mk-pill interactive" id="wd-mk-reset-cat">Reset Tab</button>
          <button class="wd-mk-pill interactive" id="wd-mk-reset-all">↺ Natural Sishna</button>
        </div>
        <div class="wd-makeup-exprs">
          ${exprs
            .map(
              (ex) =>
                `<button class="wd-mk-expr interactive ${makeupExpression === ex.id ? 'active' : ''}" data-wd-expr="${ex.id}">${ex.label}</button>`
            )
            .join('')}
        </div>
      </div>`;
  } else if (mainCategory === 'jewellery') {
    const activeJewelChips: Array<{ id: string; name: string; kind: 'jewellery_hair' | 'jewellery_body' }> = [];
    for (const hid of draft.hairAccessories ?? []) {
      const u = UNIFIED_WARDROBE_BY_ID.get(hid);
      activeJewelChips.push({ id: hid, name: u?.name ?? getWardrobeItemLabel(hid), kind: 'jewellery_hair' });
    }
    for (const aid of draft.accessories ?? []) {
      const u = UNIFIED_WARDROBE_BY_ID.get(aid);
      if (u && u.mainCategory === 'others') continue;
      activeJewelChips.push({ id: aid, name: u?.name ?? getWardrobeItemLabel(aid), kind: 'jewellery_body' });
    }
    activeChipsHtml = `
      <div class="wd-equipped-strip">
        <span class="wd-equipped-strip-lbl">Wearing (${activeJewelChips.length}):</span>
        ${
          activeJewelChips.length > 0
            ? activeJewelChips
                .map(
                  (c) =>
                    `<button class="wd-wear-chip interactive" data-wd-remove-acc="${c.id}" data-wd-remove-kind="${c.kind}" title="Click to remove ${escapeHtml(c.name)}">${escapeHtml(c.name)} <span class="wd-chip-x">×</span></button>`
                )
                .join('')
            : `<span class="wd-equipped-empty">None — tap items below to layer jewellery</span>`
        }
      </div>`;
  } else if (mainCategory === 'others') {
    const activeOtherChips = (draft.accessories ?? [])
      .map((aid) => UNIFIED_WARDROBE_BY_ID.get(aid))
      .filter((u): u is UnifiedWardrobeItem => Boolean(u && u.mainCategory === 'others'));
    activeChipsHtml = `
      <div class="wd-equipped-strip">
        <span class="wd-equipped-strip-lbl">Wearing (${activeOtherChips.length}):</span>
        ${
          activeOtherChips.length > 0
            ? activeOtherChips
                .map(
                  (c) =>
                    `<button class="wd-wear-chip interactive" data-wd-remove-acc="${c.id}" data-wd-remove-kind="other_acc" title="Click to remove ${escapeHtml(c.name)}">${escapeHtml(c.name)} <span class="wd-chip-x">×</span></button>`
                )
                .join('')
            : `<span class="wd-equipped-empty">None — tap any accessory below to preview</span>`
        }
      </div>`;
  }

  // Combination status banner for Tops / Bottoms / Temporary Bottom / Modest Innerwear
  let comboNoticeHtml = '';
  if (tempBottomActive && isSeparateTopId(draft.top)) {
    comboNoticeHtml = `
      <div class="wd-temp-banner interactive">
        <div class="wd-temp-banner-copy">
          <span class="wd-temp-dot"></span>
          <span><strong>Temporary Preview Bottom</strong> (${escapeHtml(getWardrobeItemLabel(draft.bottom))}) — not saved permanently.</span>
        </div>
        ${
          mainCategory !== 'bottoms'
            ? `<button class="wd-temp-cta interactive" id="wd-go-bottoms-btn">Choose Bottom →</button>`
            : `<span class="wd-temp-hint">Select a bottom below</span>`
        }
      </div>`;
  } else if (
    (mainCategory === 'tops' || mainCategory === 'bottoms') &&
    (isSeparateTopId(draft.top) || draft.top === INNERWEAR_DEFAULT_ID)
  ) {
    const topLabel = draft.top === INNERWEAR_DEFAULT_ID ? 'Default Innerwear Camisole' : getWardrobeItemLabel(draft.top);
    const botLabel = draft.bottom === INNERWEAR_DEFAULT_ID ? 'Default Innerwear Shorts' : getWardrobeItemLabel(draft.bottom);
    comboNoticeHtml = `
      <div class="wd-combo-bar">
        <span><strong>Top:</strong> ${escapeHtml(topLabel)}</span>
        <span class="wd-combo-plus">+</span>
        <span><strong>Bottom:</strong> ${escapeHtml(botLabel)}</span>
      </div>`;
  }

  // Main scrollable content: either integrated Makeup controls OR Garment/Hair/Jewellery Grid
  let bodyContentHtml = '';
  if (mainCategory === 'makeup') {
    const beautyDraft = hydrateBeautyState(draft.beauty);
    const beautyControls = buildBeautyCategoryControlsHtml({
      category: validSub as BeautyCategory,
      draft: beautyDraft,
      savedLooks: save.savedBeautyLooks ?? [],
      camPreset,
      expression: makeupExpression,
      comparingOriginal: makeupComparingOriginal,
      lookNameInput: makeupLookNameInput,
    });
    bodyContentHtml = `
      <div class="wd-makeup-wrap">
        ${
          makeupComparingOriginal
            ? `<div class="dev-bypass-banner"><span>👁️</span><span><strong>Before View Active:</strong> Showing Original Approved Sishna. Tap Compare again to resume editing.</span></div>`
            : ''
        }
        ${beautyControls}
      </div>`;
  } else {
    const cardsHtml =
      items.length > 0
        ? items
            .map((item) => {
              const inDraft = isItemInDraft(item, draft, tempBottomActive);
              const inSaved = isItemInSaved(item, saved);
              const isTempBottomCard =
                item.kind === 'bottom' && tempBottomActive && draft.bottom === item.id;
              const locked = Boolean(item.unlockLevel && playerLevel < item.unlockLevel && !devBypass);
              const isPreviewOnly = inDraft && !inSaved;
              const isCompatHint =
                mainCategory === 'hair' &&
                validSub === 'hair_accessories' &&
                currentHairEntry &&
                !currentHairEntry.compatibleAccessories.includes(item.id);

              let badgeHtml = '';
              if (locked) {
                badgeHtml = `<span class="wd-badge locked">🔒 Lv.${item.unlockLevel}</span>`;
              } else if (isTempBottomCard) {
                badgeHtml = `<span class="wd-badge temp">TEMP</span>`;
              } else if (isPreviewOnly) {
                badgeHtml = `<span class="wd-badge preview">PREVIEW</span>`;
              } else if (inDraft && inSaved) {
                badgeHtml = `<span class="wd-badge equipped">EQUIPPED</span>`;
              } else if (inSaved) {
                badgeHtml = `<span class="wd-badge saved-subtle">SAVED</span>`;
              } else if (isCompatHint) {
                badgeHtml = `<span class="wd-badge saved-subtle">STYLE</span>`;
              }

              const cardClasses = [
                'wd-card',
                'interactive',
                inDraft ? 'is-selected' : '',
                isPreviewOnly ? 'is-preview' : '',
                inDraft && inSaved ? 'is-equipped' : '',
                isTempBottomCard ? 'is-temp' : '',
                locked ? 'is-locked' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return `
                <button class="${cardClasses}" data-wd-item="${item.id}" title="${escapeHtml(item.name)} — ${escapeHtml(item.subtitle)}">
                  <div class="wd-thumb-wrap">
                    ${renderThumbVisual(item)}
                    ${badgeHtml}
                  </div>
                  <div class="wd-card-name">${escapeHtml(item.name)}</div>
                </button>`;
            })
            .join('')
        : `<div class="wd-empty-state">No items match "${escapeHtml(searchQuery)}". Try another keyword or subcategory.</div>`;

    bodyContentHtml = `<div class="wd-items-grid">${cardsHtml}</div>`;
  }

  // Footer summary copy
  let footerRoleLabel = 'SELECTED ITEM';
  let footerTitle = focusedItem?.name ?? getWardrobeItemLabel(draft.top);
  let footerSub = focusedItem ? `Category: ${focusedItem.subCategoryLabel}` : '';
  if (mainCategory === 'outfits') {
    footerRoleLabel = 'SELECTED OUTFIT';
    if (draft.top === INNERWEAR_DEFAULT_ID) {
      footerTitle = 'Default Modest Innerwear';
      footerSub = 'No outer outfit worn';
    }
  } else if (mainCategory === 'tops' || mainCategory === 'bottoms') {
    if (isSeparateTopId(draft.top) || draft.top === INNERWEAR_DEFAULT_ID) {
      footerRoleLabel = tempBottomActive ? 'TOP + TEMPORARY BOTTOM' : 'TOP & BOTTOM COMBINATION';
      footerTitle = draft.top === INNERWEAR_DEFAULT_ID ? 'Default Innerwear Camisole' : getWardrobeItemLabel(draft.top);
      footerSub = tempBottomActive
        ? `Previewing with ${TEMP_PREVIEW_BOTTOM_NAME}`
        : `Paired with ${draft.bottom === INNERWEAR_DEFAULT_ID ? 'Default Innerwear Shorts' : getWardrobeItemLabel(draft.bottom)}`;
    }
  } else if (mainCategory === 'hair') {
    footerRoleLabel = 'SELECTED HAIRSTYLE';
    footerTitle = currentHairEntry?.name ?? getWardrobeItemLabel(resolvedHairId);
    footerSub = `Colour: ${HAIR_COLOR_BY_ID.get(currentHairColorId)?.name ?? 'Natural Black'}`;
  } else if (mainCategory === 'makeup') {
    const mk = describeActiveMakeup(draft.beauty);
    footerRoleLabel = 'FACE & MAKEUP';
    footerTitle = activeSubDef?.label ?? 'Makeup';
    footerSub = mk.summary;
  } else if (mainCategory === 'jewellery') {
    const jCount =
      (draft.hairAccessories ?? []).length +
      (draft.accessories ?? []).filter((id) => UNIFIED_WARDROBE_BY_ID.get(id)?.mainCategory !== 'others').length;
    footerRoleLabel = `JEWELLERY (${jCount} ACTIVE)`;
  } else if (mainCategory === 'footwear') {
    footerRoleLabel = 'SELECTED FOOTWEAR';
    footerTitle = getWardrobeItemLabel(draft.footwear);
  } else if (mainCategory === 'others') {
    footerRoleLabel = 'ACCESSORIES';
  }

  const wornCount = countWornItems(draft);

  // Exit confirmation modal when leaving with unsaved changes
  const pendingChanges = buildPendingSummaryList(draft, saved, tempBottomActive);
  const exitDialogHtml = showExitConfirm
    ? `
      <div class="wd-confirm-backdrop interactive" id="wd-exit-backdrop">
        <div class="wd-confirm-card interactive" role="dialog" aria-modal="true" aria-label="Unsaved Wardrobe Changes">
          <div class="wd-confirm-eyebrow">UNSAVED APPEARANCE</div>
          <h3 class="wd-confirm-title">Keep Your New Look?</h3>
          <p class="wd-confirm-desc">You have pending changes in your wardrobe preview:</p>
          <ul class="wd-confirm-list">
            ${pendingChanges.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
          ${
            tempBottomActive
              ? `<div class="wd-confirm-temp-note">Note: The temporary preview bottom will not be equipped permanently — your previously saved bottom will be preserved.</div>`
              : ''
          }
          <div class="wd-confirm-actions">
            <button class="wd-btn-keep-sm interactive" id="wd-exit-keep">Keep Changes</button>
            <button class="wd-btn-discard interactive" id="wd-exit-discard">Discard Changes</button>
            <button class="wd-btn-ghost interactive" id="wd-exit-cancel">Continue Styling</button>
          </div>
        </div>
      </div>`
    : '';

  const wearingBoxHtml = showWearingBox ? buildWearingBoxHtml(draft) : '';

  const keepFlashHtml = keepSuccessFlash
    ? `<div class="wd-keep-toast"><span class="wd-keep-toast-icon">✦</span><span>Appearance Saved to Sishna!</span></div>`
    : '';

  return `
    <div id="wardrobe-screen" aria-label="Sishna-World Wardrobe">
      <div class="wd-vignette" aria-hidden="true"></div>

      <!-- LEFT SIDEBAR: Brand Title, 8 Main Categories (incl. HAIR & MAKEUP), Wearing/Default Actions & Utilities -->
      <aside class="wd-sidebar interactive" aria-label="Wardrobe Categories">
        <div class="wd-brand-block">
          <h1 class="wd-brand-title">SISHNA-WORLD<br/><span>WARDROBE</span></h1>
          <div class="wd-brand-rule"></div>
        </div>

        <nav class="wd-cat-nav" aria-label="Main Categories">
          ${WARDROBE_MAIN_CATEGORIES.map((cat) => {
            const active = cat.id === mainCategory;
            const dirtyDot = hasCategoryPendingChanges(cat.id, draft, saved, tempBottomActive);
            return `
              <button class="wd-cat-btn interactive ${active ? 'active' : ''}" data-wd-main="${cat.id}" aria-pressed="${active ? 'true' : 'false'}">
                <span class="wd-cat-icon">${CAT_ICONS[cat.id]}</span>
                <span class="wd-cat-label">${cat.label}</span>
                ${dirtyDot ? `<span class="wd-cat-dirty-dot" title="Unsaved changes"></span>` : ''}
                ${active ? `<span class="wd-cat-pointer" aria-hidden="true">✦</span>` : ''}
              </button>`;
          }).join('')}
        </nav>

        <div class="wd-quick-actions">
          <button class="wd-quick-btn interactive ${showWearingBox ? 'active' : ''}" id="wd-wearing-btn" title="View & remove items currently worn by Sishna">
            <span>👗</span><span>Wearing (${wornCount})</span>
          </button>
          <button class="wd-quick-btn wd-quick-default interactive" id="wd-default-outfit-btn" title="Equip Sishna's default lobby outfit (Pink Butterfly Top, Blue Jeans & White Sneakers)">
            <span>✨</span><span>Default Outfit</span>
          </button>
        </div>

        <div class="wd-util-row">
          <button class="wd-util-btn interactive ${isDirty ? 'has-changes' : ''}" id="wd-undo-btn" title="Revert unsaved changes" aria-label="Revert unsaved changes">
            ${ICON_UNDO}
          </button>
          <button class="wd-util-btn interactive" id="wd-cam-reset-btn" title="Reset camera view" aria-label="Reset camera view">
            ${ICON_CAM_RESET}
          </button>
          <button class="wd-util-btn wd-util-back interactive" id="wd-exit-btn" title="Back to Lobby" aria-label="Back to Lobby">
            ${ICON_BACK}
          </button>
        </div>
      </aside>

      <!-- CENTER 3D CHARACTER PREVIEW STAGE (Pointer-transparent for 360° orbit & zoom) -->
      <main class="wd-stage" aria-label="3D Character Preview">
        <div class="wd-stage-top">
          ${
            isDirty
              ? `<div class="wd-unsaved-pill"><span>✦</span><span>Previewing Unsaved Look</span></div>`
              : `<div class="wd-saved-pill"><span>✓</span><span>Saved Look</span></div>`
          }
          ${
            tempBottomActive && isSeparateTopId(draft.top)
              ? `<div class="wd-stage-temp-pill interactive" id="wd-stage-temp-cta">Temporary Preview Bottom · Tap BOTTOMS to choose</div>`
              : ''
          }
          ${keepFlashHtml}
        </div>

        <div class="wd-stage-bottom">
          <div class="wd-cam-strip interactive" aria-label="Camera View Controls">
            <button class="wd-cam-btn interactive ${camPreset === 'wd_front' ? 'active' : ''}" data-wd-cam="wd_front">Front</button>
            <button class="wd-cam-btn interactive ${camPreset === 'wd_34' ? 'active' : ''}" data-wd-cam="wd_34">3/4</button>
            <button class="wd-cam-btn interactive ${camPreset === 'wd_side' ? 'active' : ''}" data-wd-cam="wd_side">Side</button>
            <button class="wd-cam-btn interactive ${camPreset === 'wd_back' ? 'active' : ''}" data-wd-cam="wd_back">Back</button>
            <button class="wd-cam-btn interactive ${camPreset === 'wd_face' ? 'active' : ''}" data-wd-cam="wd_face">Face</button>
            <span class="wd-cam-div"></span>
            <button class="wd-cam-btn interactive" data-wd-cam="zoom_in" title="Zoom In" aria-label="Zoom In">+</button>
            <button class="wd-cam-btn interactive" data-wd-cam="zoom_out" title="Zoom Out" aria-label="Zoom Out">−</button>
          </div>
          <div class="wd-drag-cue ${dragCueFaded ? 'faded' : ''}">
            <span>⟲</span>
            <span>${isCoarsePointer ? 'SWIPE TO ROTATE · PINCH TO ZOOM' : 'DRAG TO ROTATE'}</span>
            <span>⟳</span>
          </div>
        </div>
      </main>

      <!-- RIGHT SELECTION PANEL: Subcategories, Grid / Makeup Controls, Selected Summary & KEEP Button -->
      <section class="wd-panel interactive" aria-label="Item Selection Panel">
        <div class="wd-panel-top">
          <div class="wd-panel-head-row">
            <div class="wd-breadcrumb">
              <span class="wd-crumb-main">${activeMainDef.label}</span>
              <span class="wd-crumb-sep">›</span>
              <span class="wd-crumb-sub">${escapeHtml(activeSubDef ? activeSubDef.label : 'All')}</span>
              ${mainCategory !== 'makeup' ? `<span class="wd-crumb-count">(${items.length})</span>` : ''}
            </div>
            ${
              mainCategory !== 'makeup'
                ? `
                  <div class="wd-search-wrap">
                    <span class="wd-search-icon">${ICON_SEARCH}</span>
                    <input
                      type="search"
                      id="wd-search-input"
                      class="wd-search-input interactive"
                      placeholder="Search ${activeMainDef.shortLabel.toLowerCase()}…"
                      value="${escapeHtml(searchQuery)}"
                      aria-label="Search wardrobe items"
                    />
                  </div>`
                : ''
            }
          </div>

          <div class="wd-subcat-strip" data-scroll-key="wd:subcat:${mainCategory}">
            ${
              mainCategory !== 'makeup' && subcats.length > 1
                ? `<button class="wd-subcat-pill interactive ${validSub === 'all' ? 'active' : ''}" data-wd-sub="all">All</button>`
                : ''
            }
            ${subcats
              .map(
                (sc) =>
                  `<button class="wd-subcat-pill interactive ${validSub === sc.id ? 'active' : ''}" data-wd-sub="${sc.id}">${escapeHtml(sc.label)}${sc.count > 0 ? ` <span class="wd-sub-cnt">${sc.count}</span>` : ''}</button>`
              )
              .join('')}
          </div>

          ${comboNoticeHtml}
          ${activeChipsHtml}
        </div>

        <div class="wd-grid-scroll" data-scroll-key="wd:grid:${mainCategory}:${validSub}:${encodeURIComponent(searchQuery)}">
          ${bodyContentHtml}
        </div>

        <div class="wd-footer">
          <div class="wd-footer-selected">
            ${
              focusedItem && mainCategory !== 'makeup'
                ? `<div class="wd-footer-thumb">${renderThumbVisual(focusedItem, 'wd-mini-thumb')}</div>`
                : ''
            }
            <div class="wd-footer-meta">
              <div class="wd-footer-role">${escapeHtml(footerRoleLabel)}</div>
              <div class="wd-footer-name">${escapeHtml(footerTitle)}</div>
              <div class="wd-footer-sub">${escapeHtml(footerSub)}</div>
            </div>
          </div>

          <div class="wd-keep-col">
            <button class="wd-keep-btn interactive ${isDirty ? 'is-dirty' : ''}" id="wd-keep-btn">
              <span class="wd-keep-text">KEEP</span>
              <span class="wd-keep-sparkle">${ICON_SPARKLE}</span>
            </button>
            <div class="wd-keep-caption">${isDirty ? 'Confirm your selected appearance' : 'Current look is saved'}</div>
          </div>
        </div>
      </section>

      ${wearingBoxHtml}
      ${exitDialogHtml}
    </div>
  `;
}

export function bindWardrobeScreenEvents(root: HTMLElement, h: WardrobeUIHandlers): void {
  root.querySelector<HTMLElement>('.wd-subcat-pill.active')?.scrollIntoView({
    inline: 'nearest',
    block: 'nearest',
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-main]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onSelectMainCategory(btn.dataset.wdMain as WardrobeMainCategoryId);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onSelectSubCategory(btn.dataset.wdSub!);
    });
  });

  const searchInput = root.querySelector<HTMLInputElement>('#wd-search-input');
  searchInput?.addEventListener('input', () => {
    const pos = searchInput.selectionStart ?? searchInput.value.length;
    h.onSearchChange(searchInput.value);
    const nextEl = root.querySelector<HTMLInputElement>('#wd-search-input');
    if (nextEl) {
      nextEl.focus({ preventScroll: true });
      nextEl.setSelectionRange(pos, pos);
    }
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.wdItem!;
      const item = UNIFIED_WARDROBE_BY_ID.get(id);
      if (item) h.onSelectItem(item);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-hair-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onSelectHairColor(btn.dataset.wdHairColor!);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-remove-acc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.wdRemoveAcc!;
      const kind = btn.dataset.wdRemoveKind as 'jewellery_hair' | 'jewellery_body' | 'other_acc';
      h.onRemoveAccessory(id, kind);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wd-remove-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onRemoveSlot(btn.dataset.wdRemoveSlot as WearingRemoveSlot);
    });
  });

  root.querySelector('#wd-wearing-btn')?.addEventListener('click', () => h.onToggleWearingBox(true));
  root.querySelector('#wd-wearing-close')?.addEventListener('click', () => h.onToggleWearingBox(false));
  root.querySelector('#wd-wearing-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) h.onToggleWearingBox(false);
  });
  root.querySelector('#wd-remove-all-clothes')?.addEventListener('click', () => h.onRemoveSlot('all_clothes'));
  root.querySelector('#wd-wearing-default-btn')?.addEventListener('click', () => {
    h.onEquipDefaultOutfit();
    h.onToggleWearingBox(false);
  });
  root.querySelector('#wd-default-outfit-btn')?.addEventListener('click', () => h.onEquipDefaultOutfit());

  root.querySelector('#wd-keep-btn')?.addEventListener('click', () => h.onKeep());
  root.querySelector('#wd-undo-btn')?.addEventListener('click', () => h.onUndo());
  root.querySelector('#wd-cam-reset-btn')?.addEventListener('click', () => h.onCameraAction('wd_front'));
  root.querySelector('#wd-exit-btn')?.addEventListener('click', () => h.onRequestExit());
  root.querySelector('#wd-go-bottoms-btn')?.addEventListener('click', () => h.onGoToBottoms());
  root.querySelector('#wd-stage-temp-cta')?.addEventListener('click', () => h.onGoToBottoms());

  root.querySelectorAll<HTMLButtonElement>('[data-wd-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onCameraAction(btn.dataset.wdCam!);
    });
  });

  // Integrated Makeup toolbar & controls
  root.querySelector('#wd-mk-compare')?.addEventListener('click', () => h.onToggleBeautyCompare());
  root.querySelector('#wd-mk-reset-cat')?.addEventListener('click', () => h.onResetBeautyCategory());
  root.querySelector('#wd-mk-reset-all')?.addEventListener('click', () => h.onResetBeautyAll());
  root.querySelectorAll<HTMLButtonElement>('[data-wd-expr]').forEach((btn) => {
    btn.addEventListener('click', () => h.onSetExpression(btn.dataset.wdExpr as FacialExpression));
  });

  bindBeautyCategoryControlsEvents(root, {
    onPatchDraft: (patch, rerender) => h.onPatchBeauty(patch, rerender),
    onUpdateLookName: (val) => h.onUpdateLookName(val),
    onSaveLook: (name) => h.onSaveBeautyLook(name),
    onLoadLook: (id) => h.onLoadBeautyLook(id),
    onDeleteLook: (id) => h.onDeleteBeautyLook(id),
  });

  // Exit confirmation modal buttons
  root.querySelector('#wd-exit-keep')?.addEventListener('click', () => h.onExitKeep());
  root.querySelector('#wd-exit-discard')?.addEventListener('click', () => h.onExitDiscard());
  root.querySelector('#wd-exit-cancel')?.addEventListener('click', () => h.onExitCancel());
  root.querySelector('#wd-exit-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) h.onExitCancel();
  });
}

export function getTempBottomId(): string {
  return TEMP_PREVIEW_BOTTOM_ID;
}
