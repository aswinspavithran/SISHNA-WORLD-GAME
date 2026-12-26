import { FINAL_REALMS_BY_ID, type FinalRealmHUDState } from './realmTypes';
import type { CompanionCommand } from '../aswins_surprise/campusTypes';
import {
  bindAswinCompanionPanelEvents,
  buildAswinCompanionPanelHtml,
} from '../aswins_surprise/aswinCompanionUI';

export interface FinalRealmUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onOrderDish(dishName: string): void;
  onInspectMarketItem(itemName: string): void;
  onExitSpecialActivity(): void;
  onToggleCompanion(): void;
  onCompanionCommand?: (cmd: CompanionCommand) => void;
  onCompanionDialogueTopic?: (topicIndex: number) => void;
  onCompanionDialogueClose?: () => void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: string): void;
  onAerialWalkToDest(destId: string): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildRealmModalHtml(state: FinalRealmHUDState): string {
  if (!state.activeModal) return '';
  const cfg = FINAL_REALMS_BY_ID[state.realmId];

  if (state.activeModal === 'dine' && cfg.diningMenu) {
    return `
      <div class="harbour-modal-backdrop interactive" id="frealm-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">${escapeHtml(cfg.name.toUpperCase())} · ORDER &amp; DINE</div>
              <h2 class="harbour-modal-title">🍽️ Signature Evening Menu</h2>
            </div>
            <button class="close-btn interactive" id="frealm-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">Select a freshly prepared dish to enjoy at ${escapeHtml(cfg.name)}:</p>
            <div class="harbour-info-grid">
              ${cfg.diningMenu
                .map(
                  (dish) => `
                <button class="harbour-info-chip interactive" data-frealm-dish="${escapeHtml(dish.name)}" style="text-align:left;cursor:pointer;border:1px solid rgba(${cfg.accentRgba},0.48);">
                  <strong>${dish.icon} ${escapeHtml(dish.name)}</strong>
                  <span>${escapeHtml(dish.desc)}</span>
                </button>`
                )
                .join('')}
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="frealm-modal-done">Close Menu</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'market_browse' && cfg.marketItems) {
    const items = cfg.marketItems[state.activeMarketCategory] ?? Object.values(cfg.marketItems)[0] ?? [];
    const catTitle =
      state.activeMarketCategory === 'jewellery'
        ? 'Jewellery Market Showrooms'
        : state.activeMarketCategory === 'textiles'
          ? 'Traditional Silk & Saree Market'
          : state.activeMarketCategory === 'carpets'
            ? 'Carpet Street Artisan Tapestries'
            : 'Royal Shopping Arcade Boutiques';
    return `
      <div class="harbour-modal-backdrop interactive" id="frealm-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">GRAND NIGHT BAZAAR · ARTISAN SHOWCASE</div>
              <h2 class="harbour-modal-title">🏮 ${escapeHtml(catTitle)}</h2>
            </div>
            <button class="close-btn interactive" id="frealm-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">Tap any handcrafted treasure to inspect it up close:</p>
            <div class="harbour-info-grid">
              ${items
                .map(
                  (it) => `
                <button class="harbour-info-chip interactive" data-frealm-item="${escapeHtml(it.name)}" style="text-align:left;cursor:pointer;border:1px solid rgba(${cfg.accentRgba},0.48);">
                  <strong>${it.icon} ${escapeHtml(it.name)}</strong>
                  <span>${escapeHtml(it.desc)}</span>
                </button>`
                )
                .join('')}
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="frealm-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="harbour-modal-backdrop interactive" id="frealm-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">${escapeHtml(cfg.name.toUpperCase())} · REALM DIRECTORY</div>
            <h2 class="harbour-modal-title">${cfg.icon} Welcome to ${escapeHtml(cfg.name)}, Sishna!</h2>
          </div>
          <button class="close-btn interactive" id="frealm-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            ${escapeHtml(cfg.tagline)} — Explore all <strong>10 seamlessly connected 3D destinations</strong>. Tap anywhere to walk, press <strong>V</strong> for <strong>Aerial View</strong>, or press <strong>C</strong> to invite Aswin!
          </p>
          <div class="harbour-info-grid">
            ${cfg.zones
              .slice(0, 6)
              .map(
                (z) => `
              <div class="harbour-info-chip">
                <strong>${z.index}. ${escapeHtml(z.label)}</strong>
                <span>Connected via scenic open-world paths &amp; Aerial View</span>
              </div>`
              )
              .join('')}
          </div>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="frealm-modal-done">Explore ${escapeHtml(cfg.name)}</button>
        </div>
      </div>
    </div>
  `;
}

export function buildFinalRealmHUDHtml(state: FinalRealmHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isSpecialView = state.isViewingVista || Boolean(state.activeRide);
  const isAerial = state.cameraMode === 'aerial' && !isSpecialView && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  const promptText =
    isSpecialView || isAerial
      ? ''
      : state.isSeated
        ? `Stand Up (${state.seatedLabel})`
        : state.isDancing
          ? 'Stop Dancing'
          : state.nearestInteractable
            ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
            : '';

  const compLabel =
    state.companionMode === 'off'
      ? '🤝 Invite Aswin (C)'
      : state.companionMode === 'follow'
        ? '🤝 Aswin: Following'
        : '⏳ Aswin: Waiting';

  return `
    <div id="frealm-hud">
      <!-- AERIAL VIEW OVERLAY (ALL 10 DESTINATIONS) -->
      <div id="frealm-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="frealm-aerial-pin-${m.id}"
            data-frealm-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? `linear-gradient(135deg,rgba(${state.accentRgba},0.94),rgba(116,58,208,0.94))` : 'rgba(12,18,32,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : `rgba(${state.accentRgba},0.72)`};color:#ffffff;font-size:11px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(${state.accentRgba},0.26);color:${state.accentHex};font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="frealm-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#8a3be2);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(138,59,226,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(12,18,32,0.92);backdrop-filter:blur(10px);border:1px solid rgba(${state.accentRgba},0.55);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="frealm-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="frealm-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="frealm-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(${state.accentRgba},0.52);background:rgba(24,42,74,0.56);color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full ${escapeHtml(state.realmName)}</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="frealm-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(${state.accentRgba},0.9),rgba(116,58,208,0.92));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="frealm-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- RIDE / PANORAMIC VISTA OVERLAY -->
      <div id="frealm-special-overlay" class="${isSpecialView ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div id="frealm-special-banner" style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(12,18,34,0.90);border:1px solid rgba(${state.accentRgba},0.72);color:#fff5dc;font-size:13px;font-weight:700;">
          ${escapeHtml(state.isViewingVista ? `🔭 ${state.vistaLabel} · Drag to Look Around` : `✨ Riding ${state.rideLabel} · Drag to Enjoy the View`)}
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="frealm-special-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(${state.accentRgba},0.78);background:rgba(24,32,58,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${isSpecialView ? 'hidden' : ''}" id="frealm-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="frealm-back-map" title="Return to World Map">
            <span>←</span>
            <span>${escapeHtml(state.realmName)} Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="frealm-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="frealm-zone-label">${state.icon} ${escapeHtml(state.zoneName)} · ⛰️ ${state.elevationMeters.toFixed(1)}m</span>
          </div>
          <button class="harbour-back-btn interactive" id="frealm-cam-toggle" title="Toggle Aerial View (V)">
            <span id="frealm-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
          <button class="harbour-back-btn interactive" id="frealm-companion-btn" title="Toggle Companion Aswin (C)">
            <span id="frealm-companion-label">${compLabel}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="frealm-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any pin · Drag to orbit · +/- to zoom'
                : 'Click any pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap paths, benches, stalls or landmarks · Drag to orbit'
                : 'Click paths or landmarks · WASD: Move · Drag: Orbit · E: Interact · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="frealm-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(12,18,32,0.92);border:1px solid rgba(${state.accentRgba},0.58);color:#fff8ea;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION / STAND UP PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="frealm-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;bottom:${state.companionMode !== 'off' ? '82px' : '28px'};">
        <button class="harbour-prompt-btn interactive" id="frealm-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="frealm-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildAswinCompanionPanelHtml(state.companionMode, state.companionDialogue, isSpecialView || isAerial || Boolean(state.activeModal))}
      ${buildRealmModalHtml(state)}
    </div>
  `;
}

export function updateFinalRealmHUDLive(root: HTMLElement, state: FinalRealmHUDState): void {
  const isSpecialView = state.isViewingVista || Boolean(state.activeRide);
  const isAerial = state.cameraMode === 'aerial' && !isSpecialView && !state.activeModal;

  const aerialOverlay = root.querySelector('#frealm-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#frealm-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? `linear-gradient(135deg,rgba(${state.accentRgba},0.94),rgba(116,58,208,0.94))`
            : 'rgba(12,18,32,0.90)';
          pin.style.borderColor = active ? '#fff2c2' : `rgba(${state.accentRgba},0.72)`;
        }
      }
      const pPin = root.querySelector<HTMLElement>('#frealm-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#frealm-aerial-walk-btn');
      if (walkBtn) {
        const sel = state.selectedAerialDest
          ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
          : null;
        walkBtn.classList.toggle('hidden', !sel);
        if (sel) {
          walkBtn.dataset.walkDest = sel.id;
          walkBtn.textContent = `🚶 Walk to ${sel.label}`;
        }
      }
    }
  }

  const spOverlay = root.querySelector('#frealm-special-overlay');
  if (spOverlay) spOverlay.classList.toggle('hidden', !isSpecialView);
  const spBanner = root.querySelector('#frealm-special-banner');
  if (spBanner && isSpecialView) {
    spBanner.textContent = state.isViewingVista
      ? `🔭 ${state.vistaLabel} · Drag to Look Around`
      : `✨ Riding ${state.rideLabel} · Drag to Enjoy the View`;
  }
  const topBar = root.querySelector('#frealm-top-bar');
  if (topBar) topBar.classList.toggle('hidden', isSpecialView);

  const titleEl = root.querySelector('#frealm-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#frealm-zone-label');
  if (zoneEl) zoneEl.textContent = `${state.icon} ${state.zoneName} · ⛰️ ${state.elevationMeters.toFixed(1)}m`;

  const camLbl = root.querySelector('#frealm-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const compLbl = root.querySelector('#frealm-companion-label');
  if (compLbl) {
    compLbl.textContent = state.companionStatusLabel || (
      state.companionMode === 'off' ? '🤝 Call Aswin (C)' : '🤝 Aswin'
    );
  }

  const fbEl = root.querySelector('#frealm-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptText =
    isSpecialView || isAerial
      ? ''
      : state.isSeated
        ? `Stand Up (${state.seatedLabel})`
        : state.isDancing
          ? 'Stop Dancing'
          : state.nearestInteractable
            ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
            : '';

  const promptWrap = root.querySelector('#frealm-prompt-wrap');
  if (promptWrap) promptWrap.classList.toggle('hidden', !promptText || Boolean(state.activeModal));
  const promptTextEl = root.querySelector('#frealm-prompt-text');
  if (promptTextEl && promptText) promptTextEl.textContent = promptText;
}

export function bindFinalRealmHUDEvents(root: HTMLElement, cb: FinalRealmUICallbacks): void {
  root.querySelector('#frealm-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#frealm-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#frealm-companion-btn')?.addEventListener('click', () => cb.onToggleCompanion());
  if (cb.onCompanionCommand) {
    bindAswinCompanionPanelEvents(root, {
      onCompanionCommand: cb.onCompanionCommand,
      onCompanionDialogueTopic: (idx) => cb.onCompanionDialogueTopic?.(idx),
      onCompanionDialogueClose: () => cb.onCompanionDialogueClose?.(),
    });
  }
  root.querySelector('#frealm-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#frealm-special-exit-btn')?.addEventListener('click', () => cb.onExitSpecialActivity());
  root.querySelector('#frealm-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#frealm-modal-done')?.addEventListener('click', () => cb.onCloseModal());

  root.querySelector('#frealm-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-140));
  root.querySelector('#frealm-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(140));
  root.querySelector('#frealm-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#frealm-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());

  root.querySelectorAll<HTMLElement>('[data-frealm-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.frealmAerialDest;
      if (id) cb.onAerialFocusDest(id);
    });
  });

  const walkBtn = root.querySelector<HTMLButtonElement>('#frealm-aerial-walk-btn');
  walkBtn?.addEventListener('click', () => {
    const dest = walkBtn.dataset.walkDest;
    if (dest) cb.onAerialWalkToDest(dest);
  });

  root.querySelectorAll<HTMLElement>('[data-frealm-dish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dish = btn.dataset.frealmDish;
      if (dish) cb.onOrderDish(dish);
    });
  });

  root.querySelectorAll<HTMLElement>('[data-frealm-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.dataset.frealmItem;
      if (item) cb.onInspectMarketItem(item);
    });
  });
}
