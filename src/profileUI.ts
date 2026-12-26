import { CLOTHING_BATCH_BY_ID, CLOTHING_BATCH_IDS } from './clothingCatalog';
import { FOOTWEAR_BATCH_BY_ID } from './footwearCatalog';
import {
  HAIR_ACC_BY_ID,
  HAIR_COLOR_BY_ID,
  HAIRSTYLE_BY_ID,
  resolveHairId,
} from './hairCatalog';
import { JEWELLERY_BY_ID } from './jewelleryCatalog';
import { WARDROBE_CATALOG } from './sishnaAvatar';
import {
  DEFAULT_PROFILE_PREFS,
  type ProfileCameraFraming,
  type ProfileDisplayPrefs,
  type ProfileLightingMood,
  type ProfileTabId,
  type SavedGameState,
  type WardrobeState,
} from './types';

export interface ProfileTabDefinition {
  id: ProfileTabId;
  label: string;
  iconSvg: string;
}

// Modular tab registry: future phases can append Achievements, Exploration, Memories, Favourites here.
export const PROFILE_PHASE1_TABS: readonly ProfileTabDefinition[] = [
  {
    id: 'overview',
    label: 'OVERVIEW',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4"/>
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>
    </svg>`,
  },
  {
    id: 'appearance',
    label: 'APPEARANCE',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3l1.6 3.8L17.5 8l-3.9 1.2L12 13l-1.6-3.8L6.5 8l3.9-1.2L12 3z"/>
      <path d="M6 19.5c1.6-2 3.8-3 6-3s4.4 1 6 3"/>
      <path d="M9 13.5l-1.5 5.5M15 13.5l1.5 5.5"/>
    </svg>`,
  },
  {
    id: 'settings',
    label: 'SETTINGS',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>`,
  },
];

const BACK_ARROW_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 14L4 9l5-5"/>
  <path d="M20 20v-7a4 4 0 0 0-4-4H4"/>
</svg>`;

const GEAR_ICON_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="3"/>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
</svg>`;

const PENCIL_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 20h9"/>
  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
</svg>`;

const WARDROBE_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 6a2 2 0 1 0-2-2"/>
  <path d="M12 6v2l8 5.2a1.5 1.5 0 0 1-.8 2.8H4.8a1.5 1.5 0 0 1-.8-2.8L12 8z"/>
</svg>`;

const STAR_ORNAMENT_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 2l2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1L12 2z"/>
</svg>`;

export interface ResolvedAppearanceSummary {
  outfitName: string;
  outfitTag: string;
  outfitSwatch: string;
  isFullEnsemble: boolean;
  bottomName: string | null;
  bottomTag: string | null;
  bottomSwatch: string | null;
  hairName: string;
  hairTag: string;
  hairColorName: string;
  hairColorHex: string;
  hairAccessories: string[];
  footwearName: string;
  footwearTag: string;
  footwearSwatch: string;
  accessories: string[];
  lipName: string;
  lipSwatch: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveEquippedAppearance(w: WardrobeState): ResolvedAppearanceSummary {
  // Outfit / Top
  let outfitName = 'Signature Ensemble';
  let outfitTag = 'Equipped Look';
  let outfitSwatch = '#9a4d6e';
  let isFullEnsemble = false;

  const batchTop = CLOTHING_BATCH_BY_ID.get(w.top);
  if (batchTop) {
    outfitName = batchTop.name;
    outfitTag = `${batchTop.subtitle} · ${batchTop.fabricLabel}`;
    outfitSwatch = '#d8a596';
    isFullEnsemble = CLOTHING_BATCH_IDS.has(w.top) && !w.bottom;
    // Most batch sarees/dresses/lehengas/anarkalis/half-sarees/pavadas are complete looks
    if (
      w.top.startsWith('saree_') ||
      w.top.startsWith('dress_') ||
      w.top.startsWith('lehenga_') ||
      w.top.startsWith('anarkali_') ||
      w.top.startsWith('halfsaree_') ||
      w.top.startsWith('pavada_') ||
      w.top.startsWith('salwar_') ||
      w.top.startsWith('fusion_') ||
      w.top.startsWith('travel_') ||
      w.top.startsWith('sport_') ||
      w.top.startsWith('night_')
    ) {
      isFullEnsemble = true;
    }
  } else {
    const classicTop =
      WARDROBE_CATALOG.tops.find((i) => i.id === w.top) ??
      WARDROBE_CATALOG.dresses.find((i) => i.id === w.top);
    if (classicTop) {
      outfitName = classicTop.name;
      outfitTag = classicTop.tag;
      outfitSwatch = classicTop.color;
      isFullEnsemble = classicTop.category === 'dress' || classicTop.category === 'saree';
    }
  }

  // Bottom
  let bottomName: string | null = null;
  let bottomTag: string | null = null;
  let bottomSwatch: string | null = null;
  if (!isFullEnsemble && w.bottom) {
    const batchBottom = CLOTHING_BATCH_BY_ID.get(w.bottom);
    if (batchBottom) {
      bottomName = batchBottom.name;
      bottomTag = `${batchBottom.subtitle} · ${batchBottom.fabricLabel}`;
      bottomSwatch = '#c8b5e8';
    } else {
      const classicBottom = WARDROBE_CATALOG.bottoms.find((i) => i.id === w.bottom);
      if (classicBottom) {
        bottomName = classicBottom.name;
        bottomTag = classicBottom.tag;
        bottomSwatch = classicBottom.color;
      }
    }
  }

  // Hairstyle & Colour
  const resolvedHair = resolveHairId(w.hair);
  const studioHair = HAIRSTYLE_BY_ID.get(resolvedHair);
  const classicHair = WARDROBE_CATALOG.hair.find((i) => i.id === w.hair);
  const hairName = studioHair?.name ?? classicHair?.name ?? 'Long Flowing Black';
  const hairTag = studioHair?.batch ?? classicHair?.tag ?? 'Signature Style';

  const hairColorEntry = HAIR_COLOR_BY_ID.get(w.hairColor ?? 'natural_black');
  const hairColorName = hairColorEntry?.name ?? 'Natural Black';
  const hairColorHex = hairColorEntry?.swatch ?? '#171318';

  // Hair Accessories
  const hairAccessories = (w.hairAccessories ?? [])
    .map((id) => HAIR_ACC_BY_ID.get(id)?.name)
    .filter((n): n is string => Boolean(n));

  // Footwear
  const batchFoot = FOOTWEAR_BATCH_BY_ID.get(w.footwear);
  const classicFoot = WARDROBE_CATALOG.footwear.find((i) => i.id === w.footwear);
  const footwearName = batchFoot?.name ?? classicFoot?.name ?? 'Classic White Sneakers';
  const footwearTag = batchFoot ? `${batchFoot.subtitle} · ${batchFoot.materialLabel}` : classicFoot?.tag ?? 'Footwear';
  const footwearSwatch = classicFoot?.color ?? '#e5c17d';

  // Jewellery & Accessories
  const accessories = (w.accessories ?? [])
    .map((id) => {
      const j = JEWELLERY_BY_ID.get(id);
      if (j) return j.name;
      const c = WARDROBE_CATALOG.accessories.find((a) => a.id === id);
      return c?.name ?? null;
    })
    .filter((n): n is string => Boolean(n));

  // Lip / Beauty
  const lipEntry = WARDROBE_CATALOG.makeup.find((m) => m.id === w.lipTint);
  const lipName = lipEntry?.name ?? 'Natural Rose Glow';
  const lipSwatch = lipEntry?.color ?? '#9c4c4a';

  return {
    outfitName,
    outfitTag,
    outfitSwatch,
    isFullEnsemble,
    bottomName,
    bottomTag,
    bottomSwatch,
    hairName,
    hairTag,
    hairColorName,
    hairColorHex,
    hairAccessories,
    footwearName,
    footwearTag,
    footwearSwatch,
    accessories,
    lipName,
    lipSwatch,
  };
}

export interface ProfileRenderOptions {
  save: SavedGameState;
  activeTab: ProfileTabId;
  editingBio: boolean;
  bioDraft: string;
  dragCueFaded: boolean;
  isCoarsePointer: boolean;
  activeCamView: 'full_body' | 'portrait' | 'footwear';
}

export interface ProfileEventCallbacks {
  onBackToLobby(): void;
  onSelectTab(tab: ProfileTabId): void;
  onStartEditBio(): void;
  onCancelEditBio(): void;
  onSaveBio(bio: string): void;
  onOpenWardrobe(): void;
  onUpdatePrefs(patch: Partial<ProfileDisplayPrefs>): void;
  onResetPrefs(): void;
  onCameraView(view: 'full_body' | 'portrait' | 'footwear'): void;
}

const LIGHTING_MOOD_OPTIONS: Array<{
  id: ProfileLightingMood;
  name: string;
  desc: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'royal_twilight',
    name: 'Royal Twilight',
    desc: 'Deep plum dusk with warm champagne studio key.',
    swatches: ['#2b1b42', '#d8a596', '#f4d599'],
  },
  {
    id: 'rose_studio',
    name: 'Rose Gold Studio',
    desc: 'Soft blush-lavender studio glow and rose-gold highlights.',
    swatches: ['#3d2042', '#d695b2', '#f7dec4'],
  },
  {
    id: 'moonlit_palace',
    name: 'Moonlit Palace',
    desc: 'Midnight blue atmosphere with cool silver-lavender rim.',
    swatches: ['#15193a', '#8c9ce8', '#e6ecff'],
  },
];

export function buildProfileScreenHtml(opts: ProfileRenderOptions): string {
  const { save, activeTab, editingBio, bioDraft, dragCueFaded, isCoarsePointer, activeCamView } = opts;
  const prefs: ProfileDisplayPrefs = { ...DEFAULT_PROFILE_PREFS, ...(save.profilePrefs ?? {}) };
  const appearance = resolveEquippedAppearance(save.wardrobe);
  const savedBio = (save.profile.bio ?? '').trim();
  const displayName = 'Sishna';

  let leftColumnHtml = '';
  let rightColumnHtml = '';

  if (activeTab === 'overview') {
    const bioSectionHtml = !prefs.showBio
      ? `
        <div class="pf-bio-hidden-note">
          <span>Personal introduction is hidden in Profile Settings.</span>
          <button class="pf-link-btn interactive" id="profile-show-bio-shortcut" type="button">Show in Settings</button>
        </div>`
      : editingBio
        ? `
        <div class="pf-bio-editor">
          <textarea
            id="profile-bio-input"
            class="pf-bio-textarea interactive"
            maxlength="220"
            rows="3"
            placeholder="Write a short personal introduction for Sishna's profile…"
            aria-label="Personal introduction"
          >${escapeHtml(bioDraft)}</textarea>
          <div class="pf-bio-editor-foot">
            <span class="pf-bio-counter" id="profile-bio-counter">${bioDraft.length} / 220</span>
            <div class="pf-bio-editor-actions">
              <button class="pf-btn-ghost interactive" id="profile-cancel-bio-btn" type="button">Cancel</button>
              <button class="pf-btn-gold interactive" id="profile-save-bio-btn" type="button">Save</button>
            </div>
          </div>
        </div>`
        : `
        <div class="pf-bio-display">
          <p class="pf-bio-text ${savedBio ? '' : 'is-placeholder'}">${savedBio ? escapeHtml(savedBio) : "Write a short personal introduction for Sishna's profile…"}</p>
        </div>`;

    leftColumnHtml = `
      <div class="pf-identity-strip interactive">
        <div class="pf-identity-avatar">
          <img src="assets/ui/sishna_portrait.png" alt="Sishna" />
        </div>
        <div class="pf-identity-meta">
          <div class="pf-identity-name-row">
            <span class="pf-identity-name">${displayName}</span>
            ${
              prefs.showBio && !editingBio
                ? `<button class="pf-icon-edit interactive" id="profile-edit-bio-btn" type="button" title="Edit personal introduction" aria-label="Edit personal introduction">${PENCIL_ICON_SVG}</button>`
                : ''
            }
          </div>
          <div class="pf-identity-sub">Sishna-World Profile</div>
        </div>
      </div>

      <section class="pf-card interactive" aria-label="About Sishna">
        <div class="pf-card-head">
          <h3 class="pf-card-title">ABOUT SISHNA</h3>
          ${
            prefs.showBio && !editingBio
              ? `<button class="pf-chip-btn interactive" id="profile-edit-bio-chip" type="button">Edit</button>`
              : ''
          }
        </div>
        ${bioSectionHtml}
      </section>

      <section class="pf-card interactive" aria-label="Player Information">
        <div class="pf-card-head">
          <h3 class="pf-card-title">PLAYER INFORMATION</h3>
          <span class="pf-ornament-mini" aria-hidden="true">✦</span>
        </div>
        <div class="pf-info-list">
          <div class="pf-info-row">
            <span class="pf-info-label">Player Name</span>
            <span class="pf-info-value">${displayName}</span>
          </div>
          <div class="pf-info-row">
            <span class="pf-info-label">World</span>
            <span class="pf-info-value">Sishna-World</span>
          </div>
          <div class="pf-info-row">
            <span class="pf-info-label">Current Ensemble</span>
            <span class="pf-info-value">${escapeHtml(appearance.outfitName)}</span>
          </div>
          <div class="pf-info-row">
            <span class="pf-info-label">Hairstyle</span>
            <span class="pf-info-value">${escapeHtml(appearance.hairName)}</span>
          </div>
        </div>
      </section>
    `;

    const accPreviewText =
      appearance.accessories.length > 0
        ? appearance.accessories.slice(0, 2).join(', ') +
          (appearance.accessories.length > 2 ? ` +${appearance.accessories.length - 2}` : '')
        : 'None equipped';

    rightColumnHtml = `
      <section class="pf-card interactive" aria-label="Current Outfit Preview">
        <div class="pf-card-head">
          <h3 class="pf-card-title">CURRENT OUTFIT</h3>
          <button class="pf-chip-btn interactive" id="profile-goto-appearance-btn" type="button">DETAILS</button>
        </div>

        <div class="pf-look-list">
          <div class="pf-look-item">
            <span class="pf-swatch" style="background:${appearance.outfitSwatch};"></span>
            <div class="pf-look-text">
              <div class="pf-look-slot">${appearance.isFullEnsemble ? 'Ensemble' : 'Top'}</div>
              <div class="pf-look-name">${escapeHtml(appearance.outfitName)}</div>
            </div>
          </div>

          ${
            appearance.bottomName
              ? `
          <div class="pf-look-item">
            <span class="pf-swatch" style="background:${appearance.bottomSwatch ?? '#c8b5e8'};"></span>
            <div class="pf-look-text">
              <div class="pf-look-slot">Bottom</div>
              <div class="pf-look-name">${escapeHtml(appearance.bottomName)}</div>
            </div>
          </div>`
              : ''
          }

          <div class="pf-look-item">
            <span class="pf-swatch" style="background:${appearance.hairColorHex};"></span>
            <div class="pf-look-text">
              <div class="pf-look-slot">Hairstyle</div>
              <div class="pf-look-name">${escapeHtml(appearance.hairName)}</div>
            </div>
          </div>

          <div class="pf-look-item">
            <span class="pf-swatch" style="background:${appearance.footwearSwatch};"></span>
            <div class="pf-look-text">
              <div class="pf-look-slot">Footwear</div>
              <div class="pf-look-name">${escapeHtml(appearance.footwearName)}</div>
            </div>
          </div>

          <div class="pf-look-item">
            <span class="pf-swatch pf-swatch-gold"></span>
            <div class="pf-look-text">
              <div class="pf-look-slot">Accessories</div>
              <div class="pf-look-name">${escapeHtml(accPreviewText)}</div>
            </div>
          </div>
        </div>

        <button class="pf-wardrobe-cta interactive" id="profile-overview-wardrobe-btn" type="button">
          ${WARDROBE_ICON_SVG}
          <span>OPEN WARDROBE</span>
        </button>
      </section>
    `;
  } else if (activeTab === 'appearance') {
    leftColumnHtml = `
      <section class="pf-card interactive" aria-label="Equipped Outfit and Footwear">
        <div class="pf-card-head">
          <h3 class="pf-card-title">EQUIPPED OUTFIT</h3>
          <span class="pf-ornament-mini" aria-hidden="true">✦</span>
        </div>

        <div class="pf-appearance-cards">
          <div class="pf-app-row">
            <span class="pf-swatch lg" style="background:${appearance.outfitSwatch};"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">${appearance.isFullEnsemble ? 'Full Ensemble' : 'Top Wear'}</div>
              <div class="pf-app-name">${escapeHtml(appearance.outfitName)}</div>
              <div class="pf-app-tag">${escapeHtml(appearance.outfitTag)}</div>
            </div>
          </div>

          ${
            appearance.bottomName
              ? `
          <div class="pf-app-row">
            <span class="pf-swatch lg" style="background:${appearance.bottomSwatch ?? '#c8b5e8'};"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">Bottom Wear</div>
              <div class="pf-app-name">${escapeHtml(appearance.bottomName)}</div>
              <div class="pf-app-tag">${escapeHtml(appearance.bottomTag ?? 'Paired Bottom')}</div>
            </div>
          </div>`
              : `
          <div class="pf-app-row pf-app-row-muted">
            <span class="pf-swatch lg pf-swatch-plum"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">Styling Note</div>
              <div class="pf-app-name">Complete Full-Body Look</div>
              <div class="pf-app-tag">Styled as a coordinated ensemble</div>
            </div>
          </div>`
          }

          <div class="pf-app-row">
            <span class="pf-swatch lg" style="background:${appearance.footwearSwatch};"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">Footwear</div>
              <div class="pf-app-name">${escapeHtml(appearance.footwearName)}</div>
              <div class="pf-app-tag">${escapeHtml(appearance.footwearTag)}</div>
            </div>
          </div>
        </div>

        <button class="pf-wardrobe-cta interactive" id="profile-open-wardrobe-btn" type="button">
          ${WARDROBE_ICON_SVG}
          <span>OPEN WARDROBE</span>
        </button>
      </section>
    `;

    const allJewelleryHtml =
      appearance.accessories.length > 0
        ? `<div class="pf-tag-wrap">${appearance.accessories
            .map((name) => `<span class="pf-item-pill">${escapeHtml(name)}</span>`)
            .join('')}</div>`
        : `<div class="pf-empty-note">No jewellery or accessories equipped</div>`;

    const hairAccHtml =
      appearance.hairAccessories.length > 0
        ? `<div class="pf-tag-wrap">${appearance.hairAccessories
            .map((name) => `<span class="pf-item-pill">${escapeHtml(name)}</span>`)
            .join('')}</div>`
        : `<div class="pf-empty-note">No hair ornaments equipped</div>`;

    rightColumnHtml = `
      <section class="pf-card interactive" aria-label="Hair and Beauty">
        <div class="pf-card-head">
          <h3 class="pf-card-title">HAIR &amp; BEAUTY</h3>
          <span class="pf-ornament-mini" aria-hidden="true">✦</span>
        </div>

        <div class="pf-appearance-cards">
          <div class="pf-app-row">
            <span class="pf-swatch lg" style="background:${appearance.hairColorHex};"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">Hairstyle</div>
              <div class="pf-app-name">${escapeHtml(appearance.hairName)}</div>
              <div class="pf-app-tag">${escapeHtml(appearance.hairColorName)} · ${escapeHtml(appearance.hairTag)}</div>
            </div>
          </div>

          <div class="pf-app-row">
            <span class="pf-swatch lg" style="background:${appearance.lipSwatch};"></span>
            <div class="pf-app-copy">
              <div class="pf-app-slot">Lip &amp; Beauty Finish</div>
              <div class="pf-app-name">${escapeHtml(appearance.lipName)}</div>
              <div class="pf-app-tag">Active Studio Makeup</div>
            </div>
          </div>
        </div>

        <div class="pf-subblock">
          <div class="pf-subblock-label">Hair Ornaments</div>
          ${hairAccHtml}
        </div>

        <div class="pf-subblock">
          <div class="pf-subblock-label">Jewellery &amp; Accessories</div>
          ${allJewelleryHtml}
        </div>

        <div class="pf-subblock">
          <div class="pf-subblock-label">Inspect Camera</div>
          <div class="pf-cam-pills">
            <button class="pf-cam-pill interactive ${activeCamView === 'full_body' ? 'active' : ''}" data-pf-cam="full_body" type="button">Full Body</button>
            <button class="pf-cam-pill interactive ${activeCamView === 'portrait' ? 'active' : ''}" data-pf-cam="portrait" type="button">Portrait</button>
            <button class="pf-cam-pill interactive ${activeCamView === 'footwear' ? 'active' : ''}" data-pf-cam="footwear" type="button">Footwear</button>
          </div>
        </div>
      </section>
    `;
  } else {
    // SETTINGS TAB
    leftColumnHtml = `
      <section class="pf-card interactive" aria-label="Showcase Lighting Mood">
        <div class="pf-card-head">
          <h3 class="pf-card-title">STUDIO ATMOSPHERE</h3>
          <span class="pf-ornament-mini" aria-hidden="true">✦</span>
        </div>

        <div class="pf-mood-list">
          ${LIGHTING_MOOD_OPTIONS.map((m) => {
            const selected = prefs.lightingMood === m.id;
            return `
              <button class="pf-mood-card interactive ${selected ? 'active' : ''}" data-pf-mood="${m.id}" type="button">
                <div class="pf-mood-swatches" aria-hidden="true">
                  <span style="background:${m.swatches[0]};"></span>
                  <span style="background:${m.swatches[1]};"></span>
                  <span style="background:${m.swatches[2]};"></span>
                </div>
                <div class="pf-mood-copy">
                  <div class="pf-mood-name">${m.name}</div>
                  <div class="pf-mood-desc">${m.desc}</div>
                </div>
              </button>`;
          }).join('')}
        </div>

        <div class="pf-subblock" style="margin-top:4px;">
          <div class="pf-subblock-label">Default Showcase Framing</div>
          <div class="pf-cam-pills">
            <button class="pf-cam-pill interactive ${prefs.cameraFraming === 'full_body' ? 'active' : ''}" data-pf-framing="full_body" type="button">Full Body</button>
            <button class="pf-cam-pill interactive ${prefs.cameraFraming === 'portrait' ? 'active' : ''}" data-pf-framing="portrait" type="button">Portrait Focus</button>
          </div>
        </div>
      </section>
    `;

    rightColumnHtml = `
      <section class="pf-card interactive" aria-label="Profile Display Preferences">
        <div class="pf-card-head">
          <h3 class="pf-card-title">DISPLAY PREFERENCES</h3>
          <span class="pf-ornament-mini" aria-hidden="true">✦</span>
        </div>

        <div class="pf-pref-list">
          <label class="pf-toggle-row interactive">
            <div class="pf-toggle-copy">
              <div class="pf-toggle-title">Auto-Rotate Showcase</div>
              <div class="pf-toggle-desc">Gently orbit around Sishna when idle</div>
            </div>
            <input type="checkbox" class="pf-switch" id="pf-pref-autorotate" ${prefs.autoRotate ? 'checked' : ''} />
          </label>

          <label class="pf-toggle-row interactive">
            <div class="pf-toggle-copy">
              <div class="pf-toggle-title">Show Personal Introduction</div>
              <div class="pf-toggle-desc">Display your editable bio on Overview</div>
            </div>
            <input type="checkbox" class="pf-switch" id="pf-pref-showbio" ${prefs.showBio ? 'checked' : ''} />
          </label>

          <label class="pf-toggle-row interactive">
            <div class="pf-toggle-copy">
              <div class="pf-toggle-title">Show Rotation Hint</div>
              <div class="pf-toggle-desc">Show the 360° drag guide beneath Sishna</div>
            </div>
            <input type="checkbox" class="pf-switch" id="pf-pref-showhint" ${prefs.showRotationHint ? 'checked' : ''} />
          </label>
        </div>

        <button class="pf-btn-ghost pf-reset-btn interactive" id="profile-reset-prefs-btn" type="button">
          Reset Profile Preferences
        </button>
      </section>
    `;
  }

  const navTabsHtml = PROFILE_PHASE1_TABS.map((tab) => {
    const isActive = activeTab === tab.id;
    return `
      <button
        class="pf-rail-tab interactive ${isActive ? 'active' : ''}"
        data-pf-tab="${tab.id}"
        role="tab"
        aria-selected="${isActive ? 'true' : 'false'}"
        type="button"
      >
        <span class="pf-rail-icon">${tab.iconSvg}</span>
        <span class="pf-rail-label">${tab.label}</span>
      </button>`;
  }).join('');

  return `
    <div id="profile-screen" class="pf-mood-${prefs.lightingMood}" role="region" aria-label="Sishna's Profile">
      <div class="pf-vignette" aria-hidden="true"></div>

      <header class="pf-header">
        <div class="pf-header-left interactive">
          <div class="pf-header-avatar">
            <img src="assets/ui/sishna_portrait.png" alt="Sishna" />
          </div>
          <div class="pf-header-titles">
            <div class="pf-title-row">
              <h1 class="pf-main-title">SISHNA'S PROFILE</h1>
              <span class="pf-title-star" aria-hidden="true">${STAR_ORNAMENT_SVG}</span>
            </div>
            <div class="pf-title-rule" aria-hidden="true"></div>
          </div>
        </div>

        <div class="pf-header-right interactive">
          <button class="pf-back-btn interactive" id="profile-back-btn" type="button">
            ${BACK_ARROW_SVG}
            <span>BACK TO LOBBY</span>
          </button>
          <button
            class="pf-gear-btn interactive ${activeTab === 'settings' ? 'active' : ''}"
            id="profile-header-settings-btn"
            type="button"
            title="Profile Settings"
            aria-label="Profile Settings"
          >
            ${GEAR_ICON_SVG}
          </button>
        </div>
      </header>

      <div class="pf-workspace">
        <aside class="pf-rail interactive" role="tablist" aria-label="Profile Sections">
          <div class="pf-rail-tabs">
            ${navTabsHtml}
          </div>
          <div class="pf-rail-emblem" aria-hidden="true">
            <span class="pf-emblem-star">✦</span>
            <span class="pf-emblem-word">SISHNA</span>
            <span class="pf-emblem-word sub">WORLD</span>
          </div>
        </aside>

        <div class="pf-stage-grid" data-pf-active-tab="${activeTab}">
          <div class="pf-col pf-col-left" data-scroll-key="profile-left">
            ${leftColumnHtml}
          </div>

          <div class="pf-center-stage" aria-label="3D Character Showcase">
            ${
              prefs.showRotationHint
                ? `<div class="pf-rotate-hint ${dragCueFaded ? 'faded' : ''}">
                    <span>⟲</span>
                    <span>${isCoarsePointer ? 'SWIPE TO ROTATE 360°' : 'DRAG TO ROTATE 360° · SCROLL TO ZOOM'}</span>
                  </div>`
                : ''
            }
          </div>

          <div class="pf-col pf-col-right" data-scroll-key="profile-right">
            ${rightColumnHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindProfileScreenEvents(root: HTMLElement, cb: ProfileEventCallbacks): void {
  root.querySelector('#profile-back-btn')?.addEventListener('click', () => {
    cb.onBackToLobby();
  });

  root.querySelector('#profile-header-settings-btn')?.addEventListener('click', () => {
    cb.onSelectTab('settings');
  });

  root.querySelectorAll<HTMLButtonElement>('[data-pf-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.pfTab as ProfileTabId;
      cb.onSelectTab(tab);
    });
  });

  // Bio editing
  root.querySelector('#profile-edit-bio-btn')?.addEventListener('click', () => cb.onStartEditBio());
  root.querySelector('#profile-edit-bio-chip')?.addEventListener('click', () => cb.onStartEditBio());
  root.querySelector('#profile-cancel-bio-btn')?.addEventListener('click', () => cb.onCancelEditBio());

  const bioInput = root.querySelector<HTMLTextAreaElement>('#profile-bio-input');
  const bioCounter = root.querySelector<HTMLElement>('#profile-bio-counter');
  if (bioInput) {
    bioInput.focus();
    bioInput.setSelectionRange(bioInput.value.length, bioInput.value.length);
    bioInput.addEventListener('input', () => {
      if (bioCounter) bioCounter.textContent = `${bioInput.value.length} / 220`;
    });
    bioInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cb.onCancelEditBio();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        cb.onSaveBio(bioInput.value);
      }
    });
  }

  root.querySelector('#profile-save-bio-btn')?.addEventListener('click', () => {
    const val = root.querySelector<HTMLTextAreaElement>('#profile-bio-input')?.value ?? '';
    cb.onSaveBio(val);
  });

  root.querySelector('#profile-show-bio-shortcut')?.addEventListener('click', () => {
    cb.onSelectTab('settings');
  });

  // Appearance & Wardrobe navigation
  root.querySelector('#profile-goto-appearance-btn')?.addEventListener('click', () => {
    cb.onSelectTab('appearance');
  });
  root.querySelector('#profile-overview-wardrobe-btn')?.addEventListener('click', () => {
    cb.onOpenWardrobe();
  });
  root.querySelector('#profile-open-wardrobe-btn')?.addEventListener('click', () => {
    cb.onOpenWardrobe();
  });

  // Appearance inspect camera pills
  root.querySelectorAll<HTMLButtonElement>('[data-pf-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.pfCam as 'full_body' | 'portrait' | 'footwear';
      cb.onCameraView(view);
    });
  });

  // Settings lighting mood cards
  root.querySelectorAll<HTMLButtonElement>('[data-pf-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lightingMood = btn.dataset.pfMood as ProfileLightingMood;
      cb.onUpdatePrefs({ lightingMood });
    });
  });

  // Settings framing pills
  root.querySelectorAll<HTMLButtonElement>('[data-pf-framing]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cameraFraming = btn.dataset.pfFraming as ProfileCameraFraming;
      cb.onUpdatePrefs({ cameraFraming });
      cb.onCameraView(cameraFraming);
    });
  });

  // Settings toggle switches
  root.querySelector<HTMLInputElement>('#pf-pref-autorotate')?.addEventListener('change', (e) => {
    cb.onUpdatePrefs({ autoRotate: (e.target as HTMLInputElement).checked });
  });
  root.querySelector<HTMLInputElement>('#pf-pref-showbio')?.addEventListener('change', (e) => {
    cb.onUpdatePrefs({ showBio: (e.target as HTMLInputElement).checked });
  });
  root.querySelector<HTMLInputElement>('#pf-pref-showhint')?.addEventListener('change', (e) => {
    cb.onUpdatePrefs({ showRotationHint: (e.target as HTMLInputElement).checked });
  });

  root.querySelector('#profile-reset-prefs-btn')?.addEventListener('click', () => {
    cb.onResetPrefs();
  });
}
