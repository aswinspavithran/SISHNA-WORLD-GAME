import * as THREE from 'three';
import { getSharedAswinAvatar } from './aswinAvatar';
import { getSharedSahishnaAvatar } from './familyAvatars';
import type { SishnaAvatar } from './sishnaAvatar';
import { clearHudSlot, getHudSlot } from './hudLayoutManager';
import {
  ASWIN_ACCESSORIES,
  ASWIN_OUTFITS,
  ASWIN_WARDROBE_CATEGORIES,
  DEFAULT_ASWIN_WARDROBE,
  DEFAULT_SAHISHNA_WARDROBE,
  SAHISHNA_ACCESSORIES,
  SAHISHNA_OUTFITS,
  SAHISHNA_WARDROBE_CATEGORIES,
  getWorldSuggestionLabel,
  type AswinCategoryId,
  type AswinWardrobeState,
  type SahishnaCategoryId,
  type SahishnaWardrobeState,
  type WardrobeCharacterTab,
} from './companionWardrobeCatalog';
import {
  UNIFIED_WARDROBE_BY_ID,
  WARDROBE_MAIN_CATEGORIES,
  getItemsForCategory,
  getSubcategoriesForMain,
  isCompleteOutfitId,
  type UnifiedWardrobeItem,
  type WardrobeMainCategoryId,
} from './wardrobeCatalog';
import { HAIR_COLORS, resolveHairId } from './hairCatalog';
import { LOBBY_DEFAULT_OUTFIT, type WardrobeState } from './types';
import { DEFAULT_BEAUTY_STATE, cloneBeautyState } from './beautyCatalog';

const HANGER_SVG = `<svg width="24" height="22" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M14 6.5a2.4 2.4 0 1 0-2.1-3.5"/>
  <path d="M14 6.5V9"/>
  <path d="M14 9L3.5 16.8a1.4 1.4 0 0 0 .8 2.5h19.4a1.4 1.4 0 0 0 .8-2.5L14 9z" fill="rgba(255,220,150,0.18)"/>
</svg>`;

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface UniversalWardrobeCallbacks {
  getSishnaWardrobe(): WardrobeState;
  onUpdateSishnaWardrobe(next: WardrobeState): void;
  getAswinWardrobe(): AswinWardrobeState;
  onUpdateAswinWardrobe(next: AswinWardrobeState): void;
  getSahishnaWardrobe(): SahishnaWardrobeState;
  onUpdateSahishnaWardrobe(next: SahishnaWardrobeState): void;
  onSetExternalCompanionControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
  onFeedback(msg: string): void;
}

interface SavedWorldSnapshot {
  sishnaPos: THREE.Vector3;
  sishnaRotY: number;
  sishnaVisible: boolean;
  camPos: THREE.Vector3;
  camQuat: THREE.Quaternion;
  camFov: number;
  aswinParent: THREE.Object3D | null;
  aswinPos: THREE.Vector3;
  aswinRotY: number;
  aswinVisible: boolean;
  sahishnaParent: THREE.Object3D | null;
  sahishnaPos: THREE.Vector3;
  sahishnaRotY: number;
  sahishnaVisible: boolean;
}

/**
 * Universal In-World Wardrobe System (SISHNA / ASWIN / SAHISHNA):
 * - Permanent WARDROBE button in every playable world (and included in Hide UI / Restore UI).
 * - Opens as an in-world overlay WITHOUT unloading the world or redirecting to the Lobby.
 * - Preserves Sishna's EXACT world, position, rotation, camera, companions, and vehicles on close!
 * - Live 3D in-place character preview with Front / Back / Side / 3/4 views, 360° drag rotation, and Zoom.
 */
export class UniversalWardrobeController {
  readonly previewStageRoot = new THREE.Group();

  private open = false;
  private activeTab: WardrobeCharacterTab = 'sishna';
  private activeWorldKey: string | null = null;

  // Sishna category state
  private sishnaMainCat: WardrobeMainCategoryId = 'outfits';
  private sishnaSubCat = 'sarees';
  private sishnaSearch = '';

  // Aswin & Sahishna category state
  private aswinCat: AswinCategoryId = 'casual';
  private sahishnaCat: SahishnaCategoryId = 'casual';

  // Live 3D preview camera orbit state
  private previewYaw = 0;
  private previewDist = 3.15;
  private previewPitch = 0.08;
  private isDraggingPreview = false;
  private dragLastX = 0;

  private snapshot: SavedWorldSnapshot | null = null;
  private activeAvatar: SishnaAvatar | null = null;
  private activeCamera: THREE.PerspectiveCamera | null = null;

  private btnRoot: HTMLDivElement | null = null;
  private overlayRoot: HTMLDivElement | null = null;
  private lastBtnHash = '';
  private callbacks: UniversalWardrobeCallbacks;

  constructor(callbacks: UniversalWardrobeCallbacks) {
    this.callbacks = callbacks;
    this.previewStageRoot.name = 'UniversalWardrobePreviewRoot';

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.open) {
          this.close();
        }
      });
    }
  }

  private ensureRoot(kind: 'btn' | 'overlay'): HTMLDivElement {
    if (kind === 'btn') {
      if (this.btnRoot && document.body.contains(this.btnRoot)) return this.btnRoot;
      const el = document.createElement('div');
      el.id = 'universal-wardrobe-btn-root';
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:52;';
      document.body.appendChild(el);
      this.btnRoot = el;
      return el;
    }
    if (this.overlayRoot && document.body.contains(this.overlayRoot)) return this.overlayRoot;
    const el = document.createElement('div');
    el.id = 'universal-wardrobe-overlay-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:92;';
    document.body.appendChild(el);
    this.overlayRoot = el;
    return el;
  }

  isOpen(): boolean {
    return this.open;
  }

  getActiveTab(): WardrobeCharacterTab {
    return this.activeTab;
  }

  openInWorld(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    worldKey: string | null,
    initialTab: WardrobeCharacterTab = 'sishna'
  ): boolean {
    if (this.open) {
      this.setTab(initialTab);
      return true;
    }
    this.activeAvatar = avatar;
    this.activeCamera = camera;
    this.activeWorldKey = worldKey;
    this.activeTab = initialTab;
    this.previewYaw = 0;
    this.previewDist = 3.15;
    this.previewPitch = 0.08;

    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();
    void aswin.load();
    void sahishna.load();

    // CRITICAL: Snapshot exact world state so closing restores EVERYTHING with zero drift/teleport
    this.snapshot = {
      sishnaPos: avatar.root.position.clone(),
      sishnaRotY: avatar.root.rotation.y,
      sishnaVisible: avatar.root.visible,
      camPos: camera.position.clone(),
      camQuat: camera.quaternion.clone(),
      camFov: camera.fov,
      aswinParent: aswin.root.parent,
      aswinPos: aswin.root.position.clone(),
      aswinRotY: aswin.root.rotation.y,
      aswinVisible: aswin.root.visible,
      sahishnaParent: sahishna.root.parent,
      sahishnaPos: sahishna.root.position.clone(),
      sahishnaRotY: sahishna.root.rotation.y,
      sahishnaVisible: sahishna.root.visible,
    };

    this.callbacks.onSetExternalCompanionControl('aswin', true);
    this.callbacks.onSetExternalCompanionControl('sahishna', true);

    this.open = true;
    document.body.classList.add('universal-wardrobe-open');
    this.applyPreviewCharacterVisibility();
    this.renderOverlay();
    this.renderButton(false);
    return true;
  }

  close(): void {
    if (!this.open) return;
    document.body.classList.remove('universal-wardrobe-open');
    const snap = this.snapshot;
    const avatar = this.activeAvatar;
    const camera = this.activeCamera;
    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();

    if (snap && avatar) {
      avatar.root.position.copy(snap.sishnaPos);
      avatar.root.rotation.set(0, snap.sishnaRotY, 0);
      avatar.root.visible = snap.sishnaVisible;
      avatar.setMode('idle');
    }

    if (snap) {
      if (snap.aswinParent) {
        snap.aswinParent.add(aswin.root);
      } else if (aswin.root.parent === this.previewStageRoot) {
        this.previewStageRoot.remove(aswin.root);
      }
      aswin.root.position.copy(snap.aswinPos);
      aswin.root.rotation.set(0, snap.aswinRotY, 0);
      aswin.root.visible = snap.aswinVisible;

      if (snap.sahishnaParent) {
        snap.sahishnaParent.add(sahishna.root);
      } else if (sahishna.root.parent === this.previewStageRoot) {
        this.previewStageRoot.remove(sahishna.root);
      }
      sahishna.root.position.copy(snap.sahishnaPos);
      sahishna.root.rotation.set(0, snap.sahishnaRotY, 0);
      sahishna.root.visible = snap.sahishnaVisible;
    }

    if (snap && camera) {
      camera.position.copy(snap.camPos);
      camera.quaternion.copy(snap.camQuat);
      camera.fov = snap.camFov;
      camera.updateProjectionMatrix();
    }

    this.callbacks.onSetExternalCompanionControl('aswin', false);
    this.callbacks.onSetExternalCompanionControl('sahishna', false);

    this.open = false;
    this.snapshot = null;
    if (this.overlayRoot) this.overlayRoot.innerHTML = '';
    this.callbacks.onFeedback('✨ Wardrobe closed — returned to your exact location!');
  }

  setTab(tab: WardrobeCharacterTab): void {
    this.activeTab = tab;
    this.previewYaw = 0;
    this.previewDist = tab === 'sahishna' ? 2.85 : 3.15;
    this.applyPreviewCharacterVisibility();
    this.renderOverlay();
  }

  private applyPreviewCharacterVisibility(): void {
    if (!this.open || !this.snapshot || !this.activeAvatar) return;
    const anchor = this.snapshot.sishnaPos;
    const baseRotY = this.snapshot.sishnaRotY;
    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();

    if (this.activeTab === 'sishna') {
      this.activeAvatar.root.visible = true;
      this.activeAvatar.root.position.copy(anchor);
      this.activeAvatar.root.rotation.set(0, baseRotY, 0);
      this.activeAvatar.setMode('idle');
      aswin.root.visible = false;
      sahishna.root.visible = false;
    } else if (this.activeTab === 'aswin') {
      this.activeAvatar.root.visible = false;
      sahishna.root.visible = false;
      if (aswin.root.parent !== this.previewStageRoot) {
        this.previewStageRoot.add(aswin.root);
      }
      aswin.root.visible = true;
      aswin.root.position.copy(anchor);
      aswin.root.rotation.set(0, baseRotY, 0);
      aswin.setMode('idle');
      aswin.setExpression('smile');
      aswin.applyWardrobe(this.callbacks.getAswinWardrobe());
    } else {
      this.activeAvatar.root.visible = false;
      aswin.root.visible = false;
      if (sahishna.root.parent !== this.previewStageRoot) {
        this.previewStageRoot.add(sahishna.root);
      }
      sahishna.root.visible = true;
      sahishna.root.position.copy(anchor);
      sahishna.root.rotation.set(0, baseRotY, 0);
      sahishna.setMode('idle');
      sahishna.setExpression('happy');
      sahishna.applySahishnaWardrobe(this.callbacks.getSahishnaWardrobe());
    }
  }

  /** Called every frame while open to animate the previewed character & orbit camera smoothly */
  update(dt: number, visibleInWorld: boolean, worldKey: string | null): boolean {
    this.activeWorldKey = worldKey;
    if (!this.open) {
      this.renderButton(visibleInWorld);
      return false;
    }

    if (this.activeTab === 'sishna' && this.activeAvatar) {
      this.activeAvatar.update(dt);
    } else if (this.activeTab === 'aswin') {
      getSharedAswinAvatar().update(dt);
    } else {
      getSharedSahishnaAvatar().update(dt);
    }

    if (this.snapshot && this.activeCamera) {
      const anchor = this.snapshot.sishnaPos;
      const baseRotY = this.snapshot.sishnaRotY;
      const yaw = baseRotY + this.previewYaw;
      const centerY = this.activeTab === 'sahishna' ? 0.84 : 0.96;

      // Offset camera target slightly right in screen space so the character stands cleanly
      // in the left/open preview stage next to the right-side wardrobe drawer!
      const sideRightX = Math.cos(yaw);
      const sideRightZ = -Math.sin(yaw);
      const lookX = anchor.x + sideRightX * 0.52;
      const lookY = anchor.y + centerY;
      const lookZ = anchor.z + sideRightZ * 0.52;

      const camX = lookX + Math.sin(yaw) * this.previewDist;
      const camY = lookY + 0.22 + this.previewPitch * this.previewDist;
      const camZ = lookZ + Math.cos(yaw) * this.previewDist;

      this.activeCamera.position.set(camX, camY, camZ);
      this.activeCamera.lookAt(lookX, lookY, lookZ);
    }

    return true;
  }

  private renderButton(visible: boolean): void {
    const slot = getHudSlot('hud-slot-wardrobe');
    const show = visible && !this.open;
    const hash = `${show}`;
    if (hash === this.lastBtnHash) return;
    this.lastBtnHash = hash;

    if (!show) {
      clearHudSlot('hud-slot-wardrobe');
      return;
    }

    slot.innerHTML = `
      <button
        type="button"
        id="btn-universal-wardrobe-hud"
        class="hud-rail-btn interactive"
        aria-label="Open Universal In-World Wardrobe"
        title="Wardrobe — Customise Sishna, Aswin & Sahishna In-World"
      >
        <span class="hud-rail-icon" aria-hidden="true">${HANGER_SVG}</span>
        <span class="hud-rail-copy">
          <span class="hud-rail-label">WARDROBE</span>
          <span class="hud-rail-sub">3 Characters</span>
        </span>
      </button>
    `;

    slot.querySelector('#btn-universal-wardrobe-hud')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onOpenRequestedHook?.();
    });
  }

  private onOpenRequestedHook: (() => void) | null = null;
  setOnOpenRequested(fn: () => void): void {
    this.onOpenRequestedHook = fn;
  }

  private handleSelectSishnaItem(item: UnifiedWardrobeItem): void {
    const cur = this.callbacks.getSishnaWardrobe();
    const next: WardrobeState = {
      ...cur,
      hairAccessories: [...(cur.hairAccessories ?? [])],
      accessories: [...(cur.accessories ?? [])],
      beauty: cloneBeautyState(cur.beauty ?? DEFAULT_BEAUTY_STATE),
    };

    if (item.kind === 'outfit' || item.kind === 'top') {
      next.top = item.id;
    } else if (item.kind === 'bottom') {
      next.bottom = item.id;
      if (isCompleteOutfitId(next.top)) {
        next.top = LOBBY_DEFAULT_OUTFIT.top;
      }
    } else if (item.kind === 'hairstyle') {
      next.hair = item.id;
    } else if (item.kind === 'hair_color' && item.hairColorId) {
      next.hairColor = item.hairColorId;
    } else if (item.kind === 'footwear') {
      next.footwear = item.id;
    } else if (item.kind === 'jewellery_hair') {
      const idx = next.hairAccessories.indexOf(item.id);
      if (idx >= 0) next.hairAccessories.splice(idx, 1);
      else next.hairAccessories.push(item.id);
    } else {
      const idx = next.accessories.indexOf(item.id);
      if (idx >= 0) next.accessories.splice(idx, 1);
      else next.accessories.push(item.id);
    }

    this.callbacks.onUpdateSishnaWardrobe(next);
    this.renderOverlay();
  }

  private renderOverlay(): void {
    const root = this.ensureRoot('overlay');
    if (!this.open) {
      root.innerHTML = '';
      return;
    }

    const suggestion = getWorldSuggestionLabel(this.activeWorldKey);
    const charTabs: Array<{ id: WardrobeCharacterTab; label: string; icon: string }> = [
      { id: 'sishna', label: 'SISHNA', icon: '👑' },
      { id: 'aswin', label: 'ASWIN', icon: '🎓' },
      { id: 'sahishna', label: 'SAHISHNA', icon: '🎀' },
    ];

    const topTabsHtml = charTabs
      .map((t) => {
        const active = this.activeTab === t.id;
        return `
          <button
            type="button"
            class="interactive"
            data-uwd-char="${t.id}"
            style="flex:1;min-height:44px;padding:8px 12px;border-radius:14px;border:1.5px solid ${active ? '#ffe08a' : 'rgba(255,255,255,0.16)'};background:${active ? 'linear-gradient(135deg,rgba(229,110,168,0.52),rgba(242,196,100,0.42))' : 'rgba(255,255,255,0.06)'};color:${active ? '#fff' : '#d2dcf4'};font-size:12.5px;font-weight:900;letter-spacing:0.08em;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;"
          >
            <span>${t.icon}</span>
            <span>${t.label}</span>
          </button>
        `;
      })
      .join('');

    let bodyHtml = '';

    if (this.activeTab === 'sishna') {
      const cur = this.callbacks.getSishnaWardrobe();
      const catTabs = WARDROBE_MAIN_CATEGORIES.filter((c) => c.id !== 'makeup')
        .map((c) => {
          const active = this.sishnaMainCat === c.id;
          return `<button type="button" class="interactive" data-sishna-cat="${c.id}" style="min-height:34px;padding:5px 10px;border-radius:999px;border:1px solid ${active ? '#f6d27a' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(242,196,100,0.28)' : 'rgba(255,255,255,0.06)'};color:${active ? '#fff' : '#cdd6ee'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">${esc(c.label)}</button>`;
        })
        .join('');

      const subCats = getSubcategoriesForMain(this.sishnaMainCat);
      if (!subCats.some((s) => s.id === this.sishnaSubCat) && subCats.length > 0) {
        this.sishnaSubCat = subCats[0].id;
      }
      const subTabs = subCats
        .map((s) => {
          const active = this.sishnaSubCat === s.id;
          return `<button type="button" class="interactive" data-sishna-sub="${s.id}" style="min-height:30px;padding:4px 9px;border-radius:999px;border:1px solid ${active ? '#ff96c8' : 'rgba(255,255,255,0.14)'};background:${active ? 'rgba(229,110,168,0.30)' : 'rgba(255,255,255,0.05)'};color:${active ? '#fff' : '#c6d0ea'};font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;">${esc(s.label)}</button>`;
        })
        .join('');

      const items = getItemsForCategory(this.sishnaMainCat, this.sishnaSubCat, this.sishnaSearch).slice(0, 60);
      const cardsHtml = items
        .map((it) => {
          const equipped =
            it.kind === 'outfit' || it.kind === 'top'
              ? cur.top === it.id
              : it.kind === 'bottom'
                ? !isCompleteOutfitId(cur.top) && cur.bottom === it.id
                : it.kind === 'hairstyle'
                  ? resolveHairId(cur.hair) === it.id
                  : it.kind === 'hair_color'
                    ? (cur.hairColor ?? 'natural_black') === it.hairColorId
                    : it.kind === 'footwear'
                      ? cur.footwear === it.id
                      : it.kind === 'jewellery_hair'
                        ? (cur.hairAccessories ?? []).includes(it.id)
                        : (cur.accessories ?? []).includes(it.id);

          return `
            <button
              type="button"
              class="interactive"
              data-sishna-item="${esc(it.id)}"
              style="padding:10px;border-radius:14px;border:1.5px solid ${equipped ? '#ffe08a' : 'rgba(255,255,255,0.14)'};background:${equipped ? 'rgba(242,196,100,0.20)' : 'rgba(255,255,255,0.05)'};color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;"
            >
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:28px;height:28px;border-radius:50%;background:${it.thumb.swatch || '#b882cc'};border:1.5px solid rgba(255,255,255,0.5);flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;font-size:13px;">${it.thumb.badgeIcon ?? '✦'}</span>
                <div style="font-size:12px;font-weight:800;line-height:1.2;">${esc(it.name)}</div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:${equipped ? '#ffe296' : '#bfc9e4'};">
                <span>${esc(it.subtitle || this.sishnaMainCat)}</span>
                <span style="font-weight:800;">${equipped ? '✓ Wearing' : 'Wear'}</span>
              </div>
            </button>
          `;
        })
        .join('');

      const hairColorsRow =
        this.sishnaMainCat === 'hair'
          ? `<div style="display:flex;gap:6px;flex-wrap:wrap;padding:6px 0 4px;">
              ${HAIR_COLORS.map(
                (hc) =>
                  `<button type="button" class="interactive" data-sishna-haircolor="${hc.id}" title="${esc(hc.name)}" style="width:26px;height:26px;border-radius:50%;border:2px solid ${(cur.hairColor ?? 'natural_black') === hc.id ? '#ffe08a' : 'rgba(255,255,255,0.3)'};background:${hc.swatch};cursor:pointer;"></button>`
              ).join('')}
            </div>`
          : '';

      bodyHtml = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;">${catTabs}</div>
        <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;">${subTabs}</div>
        ${hairColorsRow}
        <div style="flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding-right:2px;">
          ${cardsHtml || '<div style="grid-column:1/-1;color:#cbd4ee;font-size:12px;padding:12px;">No items in this category.</div>'}
        </div>
      `;
    } else if (this.activeTab === 'aswin') {
      const cur = this.callbacks.getAswinWardrobe();
      const catTabs = ASWIN_WARDROBE_CATEGORIES.map((c) => {
        const active = this.aswinCat === c.id;
        return `<button type="button" class="interactive" data-aswin-cat="${c.id}" style="min-height:34px;padding:5px 10px;border-radius:999px;border:1px solid ${active ? '#7ce2ff' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(84,186,255,0.28)' : 'rgba(255,255,255,0.06)'};color:${active ? '#fff' : '#cdd6ee'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">${c.icon} ${esc(c.label)}</button>`;
      }).join('');

      let cardsHtml = '';
      if (this.aswinCat === 'accessories') {
        cardsHtml = ASWIN_ACCESSORIES.map((acc) => {
          const worn = cur.accessories.includes(acc.id);
          return `
            <button type="button" class="interactive" data-aswin-acc="${acc.id}" style="padding:10px;border-radius:14px;border:1.5px solid ${worn ? '#7ce2ff' : 'rgba(255,255,255,0.14)'};background:${worn ? 'rgba(84,186,255,0.22)' : 'rgba(255,255,255,0.05)'};color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:30px;height:30px;border-radius:10px;background:${acc.color};border:1.5px solid ${acc.accent};display:inline-flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">${acc.icon}</span>
                <div>
                  <div style="font-size:12px;font-weight:800;line-height:1.2;">${esc(acc.name)}</div>
                  <div style="font-size:10px;color:#c2d0ee;">${esc(acc.subtitle)}</div>
                </div>
              </div>
              <div style="font-size:10.5px;font-weight:800;color:${worn ? '#8ef5be' : '#9ed4ff'};">${worn ? '✓ Equipped (Tap to Remove)' : '+ Equip Accessory'}</div>
            </button>
          `;
        }).join('');
      } else {
        const outfits = ASWIN_OUTFITS.filter((o) => o.category === this.aswinCat);
        cardsHtml = outfits
          .map((o) => {
            const worn = cur.outfitId === o.id;
            const suggested = Boolean(this.activeWorldKey && o.worldTags?.includes(this.activeWorldKey));
            return `
              <button type="button" class="interactive" data-aswin-outfit="${o.id}" style="padding:10px;border-radius:14px;border:1.5px solid ${worn ? '#ffe08a' : suggested ? 'rgba(136,238,200,0.55)' : 'rgba(255,255,255,0.14)'};background:${worn ? 'rgba(242,196,100,0.20)' : 'rgba(255,255,255,0.05)'};color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="width:34px;height:34px;border-radius:10px;overflow:hidden;border:1.5px solid rgba(255,255,255,0.4);flex-shrink:0;display:flex;flex-direction:column;">
                    <div style="flex:1;background:${o.topColor};border-bottom:2px solid ${o.topAccent};"></div>
                    <div style="flex:1;background:${o.bottomColor};"></div>
                  </div>
                  <div>
                    <div style="font-size:12px;font-weight:800;line-height:1.2;">${esc(o.name)}</div>
                    <div style="font-size:10px;color:#c2d0ee;">${esc(o.subtitle)}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;">
                  ${suggested ? '<span style="color:#8ef5be;font-weight:700;">★ World Match</span>' : '<span style="color:#9eb0d4;">Male Fit</span>'}
                  <span style="font-weight:800;color:${worn ? '#ffe08a' : '#dbe8ff'};">${worn ? '✓ Wearing' : 'Select / Wear'}</span>
                </div>
              </button>
            `;
          })
          .join('');
      }

      bodyHtml = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;">${catTabs}</div>
        <div style="flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding-right:2px;">
          ${cardsHtml}
        </div>
      `;
    } else {
      const cur = this.callbacks.getSahishnaWardrobe();
      const catTabs = SAHISHNA_WARDROBE_CATEGORIES.map((c) => {
        const active = this.sahishnaCat === c.id;
        return `<button type="button" class="interactive" data-sahishna-cat="${c.id}" style="min-height:34px;padding:5px 10px;border-radius:999px;border:1px solid ${active ? '#ff9ed0' : 'rgba(255,255,255,0.16)'};background:${active ? 'rgba(255,142,198,0.28)' : 'rgba(255,255,255,0.06)'};color:${active ? '#fff' : '#cdd6ee'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">${c.icon} ${esc(c.label)}</button>`;
      }).join('');

      let cardsHtml = '';
      if (this.sahishnaCat === 'accessories') {
        cardsHtml = SAHISHNA_ACCESSORIES.map((acc) => {
          const worn = cur.accessories.includes(acc.id);
          return `
            <button type="button" class="interactive" data-sahishna-acc="${acc.id}" style="padding:10px;border-radius:14px;border:1.5px solid ${worn ? '#ff9ed0' : 'rgba(255,255,255,0.14)'};background:${worn ? 'rgba(255,142,198,0.22)' : 'rgba(255,255,255,0.05)'};color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:30px;height:30px;border-radius:10px;background:${acc.color};border:1.5px solid ${acc.accent};display:inline-flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">${acc.icon}</span>
                <div>
                  <div style="font-size:12px;font-weight:800;line-height:1.2;">${esc(acc.name)}</div>
                  <div style="font-size:10px;color:#e6d0ec;">${esc(acc.subtitle)}</div>
                </div>
              </div>
              <div style="font-size:10.5px;font-weight:800;color:${worn ? '#8ef5be' : '#ffc0e2'};">${worn ? '✓ Equipped (Tap to Remove)' : '+ Equip Accessory'}</div>
            </button>
          `;
        }).join('');
      } else {
        const outfits = SAHISHNA_OUTFITS.filter((o) => o.category === this.sahishnaCat);
        cardsHtml = outfits
          .map((o) => {
            const worn = cur.outfitId === o.id;
            const suggested = Boolean(this.activeWorldKey && o.worldTags?.includes(this.activeWorldKey));
            return `
              <button type="button" class="interactive" data-sahishna-outfit="${o.id}" style="padding:10px;border-radius:14px;border:1.5px solid ${worn ? '#ffe08a' : suggested ? 'rgba(136,238,200,0.55)' : 'rgba(255,255,255,0.14)'};background:${worn ? 'rgba(242,196,100,0.20)' : 'rgba(255,255,255,0.05)'};color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="width:34px;height:34px;border-radius:10px;overflow:hidden;border:1.5px solid rgba(255,255,255,0.4);flex-shrink:0;display:flex;flex-direction:column;">
                    <div style="flex:1;background:${o.topColor};border-bottom:2px solid ${o.topAccent};"></div>
                    <div style="flex:1;background:${o.bottomColor};"></div>
                  </div>
                  <div>
                    <div style="font-size:12px;font-weight:800;line-height:1.2;">${esc(o.name)}</div>
                    <div style="font-size:10px;color:#e6d0ec;">${esc(o.subtitle)}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;">
                  ${suggested ? '<span style="color:#8ef5be;font-weight:700;">★ World Match</span>' : '<span style="color:#dabce4;">Child Fit</span>'}
                  <span style="font-weight:800;color:${worn ? '#ffe08a' : '#ffe4f2'};">${worn ? '✓ Wearing' : 'Select / Wear'}</span>
                </div>
              </button>
            `;
          })
          .join('');
      }

      bodyHtml = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;">${catTabs}</div>
        <div style="flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding-right:2px;">
          ${cardsHtml}
        </div>
      `;
    }

    root.innerHTML = `
      <div id="universal-wardrobe-stage" style="position:fixed;inset:0;pointer-events:none;display:flex;justify-content:space-between;">
        <!-- Left Live 3D Character Preview Drag Area & Camera Controls -->
        <div
          id="uwd-preview-drag-zone"
          class="interactive"
          style="flex:1;position:relative;pointer-events:auto;cursor:grab;display:flex;flex-direction:column;justify-content:space-between;padding:max(14px,env(safe-area-inset-top,14px)) 14px max(16px,env(safe-area-inset-bottom,16px)) max(14px,env(safe-area-inset-left,14px));"
        >
          <div style="display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(16,14,34,0.78);border:1px solid rgba(242,196,100,0.45);color:#fff3d6;font-size:12px;font-weight:800;align-self:flex-start;">
            <span>👗 IN-WORLD WARDROBE</span>
            <span style="color:#9cf5be;font-weight:700;">· Location Preserved</span>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;align-self:center;padding:8px 12px;border-radius:16px;background:rgba(16,14,34,0.82);border:1px solid rgba(242,196,100,0.42);backdrop-filter:blur(8px);">
            <button type="button" class="interactive" data-uwd-cam="front" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Front</button>
            <button type="button" class="interactive" data-uwd-cam="side" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Side</button>
            <button type="button" class="interactive" data-uwd-cam="back" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Back</button>
            <button type="button" class="interactive" data-uwd-cam="rot_l" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">⟲</button>
            <button type="button" class="interactive" data-uwd-cam="rot_r" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">⟳</button>
            <button type="button" class="interactive" data-uwd-cam="zoom_in" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">＋</button>
            <button type="button" class="interactive" data-uwd-cam="zoom_out" style="min-height:34px;padding:5px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">－</button>
          </div>
        </div>

        <!-- Right Wardrobe Drawer -->
        <div
          id="uwd-drawer-panel"
          class="interactive"
          style="width:min(460px,54vw);height:100dvh;pointer-events:auto;display:flex;flex-direction:column;gap:10px;padding:max(14px,env(safe-area-inset-top,14px)) max(14px,env(safe-area-inset-right,14px)) max(14px,env(safe-area-inset-bottom,14px)) 16px;background:linear-gradient(168deg,rgba(26,20,52,0.95),rgba(14,12,30,0.97));backdrop-filter:blur(16px);border-left:1.5px solid rgba(242,196,100,0.45);box-shadow:-16px 0 44px rgba(0,0,0,0.62);color:#fff8ee;"
        >
          <!-- Header & Close -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;">UNIVERSAL 3-CHARACTER WARDROBE</div>
              <div style="font-family:'SishnaDisplay',Georgia,serif;font-size:19px;font-weight:700;color:#fff;">Style &amp; Outfits</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="uwd-reset-default" class="interactive" style="min-height:38px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,210,140,0.45);background:rgba(255,255,255,0.08);color:#ffe4b0;font-size:11px;font-weight:700;cursor:pointer;">↺ Default</button>
              <button type="button" id="uwd-close-btn" class="interactive" style="min-height:38px;padding:6px 14px;border-radius:10px;border:1.5px solid #ffe08a;background:linear-gradient(135deg,#c93d80,#9a38b0);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">✕ Done</button>
            </div>
          </div>

          <!-- 3 Character Tabs: SISHNA | ASWIN | SAHISHNA -->
          <div style="display:flex;gap:7px;">
            ${topTabsHtml}
          </div>

          ${
            suggestion
              ? `<div style="padding:7px 10px;border-radius:10px;background:rgba(136,238,200,0.12);border:1px solid rgba(136,238,200,0.34);color:#c2ffe6;font-size:11px;line-height:1.35;">💡 ${esc(suggestion)}</div>`
              : ''
          }

          <!-- Dynamic Category & Outfit Grid -->
          <div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;">
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;

    // Drag to rotate 360° in preview area
    const dragZone = root.querySelector('#uwd-preview-drag-zone') as HTMLElement | null;
    if (dragZone) {
      dragZone.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        this.isDraggingPreview = true;
        this.dragLastX = e.clientX;
        dragZone.setPointerCapture?.(e.pointerId);
      });
      dragZone.addEventListener('pointermove', (e) => {
        if (!this.isDraggingPreview) return;
        const dx = e.clientX - this.dragLastX;
        this.dragLastX = e.clientX;
        this.previewYaw -= dx * 0.012;
      });
      dragZone.addEventListener('pointerup', () => {
        this.isDraggingPreview = false;
      });
      dragZone.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.previewDist = THREE.MathUtils.clamp(this.previewDist + e.deltaY * 0.002, 1.4, 4.6);
      });
    }

    // Camera view presets
    root.querySelectorAll<HTMLButtonElement>('[data-uwd-cam]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.uwdCam;
        if (act === 'front') this.previewYaw = 0;
        else if (act === 'side') this.previewYaw = Math.PI * 0.5;
        else if (act === 'back') this.previewYaw = Math.PI;
        else if (act === 'rot_l') this.previewYaw -= Math.PI / 4;
        else if (act === 'rot_r') this.previewYaw += Math.PI / 4;
        else if (act === 'zoom_in') this.previewDist = Math.max(1.4, this.previewDist - 0.45);
        else if (act === 'zoom_out') this.previewDist = Math.min(4.6, this.previewDist + 0.45);
      });
    });

    // Character tabs
    root.querySelectorAll<HTMLButtonElement>('[data-uwd-char]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tab = btn.dataset.uwdChar as WardrobeCharacterTab | undefined;
        if (tab) this.setTab(tab);
      });
    });

    // Close & Reset
    root.querySelector('#uwd-close-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    root.querySelector('#uwd-reset-default')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.activeTab === 'sishna') {
        this.callbacks.onUpdateSishnaWardrobe({
          ...LOBBY_DEFAULT_OUTFIT,
          hairAccessories: [...LOBBY_DEFAULT_OUTFIT.hairAccessories],
          accessories: [...LOBBY_DEFAULT_OUTFIT.accessories],
          beauty: cloneBeautyState(DEFAULT_BEAUTY_STATE),
        });
        this.callbacks.onFeedback('✨ Sishna reset to her approved default outfit.');
      } else if (this.activeTab === 'aswin') {
        this.callbacks.onUpdateAswinWardrobe({ ...DEFAULT_ASWIN_WARDROBE, accessories: [] });
        getSharedAswinAvatar().applyWardrobe({ ...DEFAULT_ASWIN_WARDROBE, accessories: [] });
        this.callbacks.onFeedback('✨ Aswin reset to his approved default outfit.');
      } else {
        this.callbacks.onUpdateSahishnaWardrobe({ ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] });
        getSharedSahishnaAvatar().applySahishnaWardrobe({ ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] });
        this.callbacks.onFeedback('✨ Sahishna reset to her approved default outfit.');
      }
      this.renderOverlay();
    });

    // Sishna bindings
    root.querySelectorAll<HTMLButtonElement>('[data-sishna-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = btn.dataset.sishnaCat as WardrobeMainCategoryId | undefined;
        if (c) {
          this.sishnaMainCat = c;
          const subs = getSubcategoriesForMain(c);
          if (subs.length > 0) this.sishnaSubCat = subs[0].id;
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sishna-sub]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const s = btn.dataset.sishnaSub;
        if (s) {
          this.sishnaSubCat = s;
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sishna-haircolor]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const hc = btn.dataset.sishnaHaircolor;
        if (hc) {
          const cur = this.callbacks.getSishnaWardrobe();
          this.callbacks.onUpdateSishnaWardrobe({ ...cur, hairColor: hc });
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sishna-item]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.sishnaItem;
        const item = id ? UNIFIED_WARDROBE_BY_ID.get(id) : undefined;
        if (item) this.handleSelectSishnaItem(item);
      });
    });

    // Aswin bindings
    root.querySelectorAll<HTMLButtonElement>('[data-aswin-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = btn.dataset.aswinCat as AswinCategoryId | undefined;
        if (c) {
          this.aswinCat = c;
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-aswin-outfit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.aswinOutfit;
        if (id) {
          const cur = this.callbacks.getAswinWardrobe();
          const next: AswinWardrobeState = { ...cur, outfitId: id };
          this.callbacks.onUpdateAswinWardrobe(next);
          getSharedAswinAvatar().applyWardrobe(next);
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-aswin-acc]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.aswinAcc;
        if (id) {
          const cur = this.callbacks.getAswinWardrobe();
          const nextAccs = [...cur.accessories];
          const idx = nextAccs.indexOf(id);
          if (idx >= 0) {
            nextAccs.splice(idx, 1);
          } else {
            // Replace same-slot accessory cleanly
            const def = ASWIN_ACCESSORIES.find((a) => a.id === id);
            if (def) {
              for (let i = nextAccs.length - 1; i >= 0; i--) {
                const other = ASWIN_ACCESSORIES.find((a) => a.id === nextAccs[i]);
                if (other && other.slot === def.slot) nextAccs.splice(i, 1);
              }
            }
            nextAccs.push(id);
          }
          const next: AswinWardrobeState = { ...cur, accessories: nextAccs };
          this.callbacks.onUpdateAswinWardrobe(next);
          getSharedAswinAvatar().applyWardrobe(next);
          this.renderOverlay();
        }
      });
    });

    // Sahishna bindings
    root.querySelectorAll<HTMLButtonElement>('[data-sahishna-cat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = btn.dataset.sahishnaCat as SahishnaCategoryId | undefined;
        if (c) {
          this.sahishnaCat = c;
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sahishna-outfit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.sahishnaOutfit;
        if (id) {
          const cur = this.callbacks.getSahishnaWardrobe();
          const next: SahishnaWardrobeState = { ...cur, outfitId: id };
          this.callbacks.onUpdateSahishnaWardrobe(next);
          getSharedSahishnaAvatar().applySahishnaWardrobe(next);
          this.renderOverlay();
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sahishna-acc]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.sahishnaAcc;
        if (id) {
          const cur = this.callbacks.getSahishnaWardrobe();
          const nextAccs = [...cur.accessories];
          const idx = nextAccs.indexOf(id);
          if (idx >= 0) {
            nextAccs.splice(idx, 1);
          } else {
            const def = SAHISHNA_ACCESSORIES.find((a) => a.id === id);
            if (def) {
              for (let i = nextAccs.length - 1; i >= 0; i--) {
                const other = SAHISHNA_ACCESSORIES.find((a) => a.id === nextAccs[i]);
                if (other && other.slot === def.slot) nextAccs.splice(i, 1);
              }
            }
            nextAccs.push(id);
          }
          const next: SahishnaWardrobeState = { ...cur, accessories: nextAccs };
          this.callbacks.onUpdateSahishnaWardrobe(next);
          getSharedSahishnaAvatar().applySahishnaWardrobe(next);
          this.renderOverlay();
        }
      });
    });
  }
}
