import {
  SISHNAS_MANSION_INTERIOR_ROOMS,
  type MansionInteriorRoomDef,
} from '../sishnasMansionData';
import type {
  MansionHUDState,
  MansionLightingMood,
  MansionSpawnLocation,
} from './mansionTypes';

export interface MansionUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onSelectInteriorRoom(roomId: string): void;
  onOpenWardrobe(): void;
  onDisembarkYacht(): void;
  onReturnYachtToDock(): void;
  onSetLightingMood(mood: MansionLightingMood): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: MansionSpawnLocation): void;
  onAerialWalkToDest(destId: MansionSpawnLocation): void;
  onSelectFamilyTopic?: (topicIndex: number) => void;
  onCloseFamilyDialogue?: () => void;
  onOpenCompanionPhone?: () => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInteriorModalHtml(activeRoomId: string): string {
  const rooms = SISHNAS_MANSION_INTERIOR_ROOMS;
  const active: MansionInteriorRoomDef =
    rooms.find((r) => r.id === activeRoomId) ?? rooms[0];

  const tabsHtml = rooms
    .map(
      (r) => `
      <button
        class="mi-room-tab interactive ${r.id === active.id ? 'active' : ''}"
        data-mansion-room="${r.id}"
        style="--room-accent:${r.accentHex};"
      >
        <span class="mi-room-ico">${r.icon}</span>
        <span class="mi-room-tab-text">
          <span class="mi-room-tab-name">${escapeHtml(r.name)}</span>
          <span class="mi-room-tab-floor">${escapeHtml(r.floor)}${r.connectsToWardrobe ? ' · Wardrobe' : ''}</span>
        </span>
      </button>`
    )
    .join('');

  return `
    <div class="wm-enter-backdrop mi-backdrop interactive" id="mansion-live-interior-modal">
      <div class="mi-card interactive">
        <div class="mi-top">
          <div class="wm-enter-title-group">
            <span class="wm-enter-num" style="--accent:#f6d27a;">🏡</span>
            <div>
              <div class="wm-enter-kicker">02 · MAIN MANSION · 7 PRIVATE INTERIOR ROOMS</div>
              <h2 class="wm-enter-title">${escapeHtml(active.name)}</h2>
              <div class="wm-enter-sub">${escapeHtml(active.tagline)}</div>
            </div>
          </div>
          <button class="close-btn interactive" id="mansion-modal-close" aria-label="Close">✕</button>
        </div>

        <div class="mi-body">
          <nav class="mi-sidebar interactive">${tabsHtml}</nav>
          <section class="mi-stage">
            <div class="mi-preview-wrap">
              <img class="mi-preview-img" src="${active.previewImage}" alt="${escapeHtml(active.name)}" />
              <div class="mi-preview-gradient"></div>
              <div class="mi-preview-badges">
                <span class="mi-floor-badge">${escapeHtml(active.floor)}</span>
                <span class="mi-room-count-badge">Room ${active.index} of ${rooms.length}</span>
              </div>
              <div class="mi-preview-caption">
                <div class="mi-room-kicker">${active.icon} ${escapeHtml(active.tagline)}</div>
                <h3 class="mi-room-heading">${escapeHtml(active.name)}</h3>
              </div>
            </div>

            <div class="mi-details">
              <p class="mi-room-desc">${escapeHtml(active.description)}</p>
              <div class="mi-action-row">
                ${
                  active.connectsToWardrobe
                    ? `<button class="mi-wardrobe-btn interactive" id="mansion-open-wardrobe-btn"><span>👗 OPEN SISHNA'S WARDROBE</span><span class="exp-dc-arrow">→</span></button>`
                    : ''
                }
              </div>
            </div>
          </section>
        </div>

        <div class="mi-footer">
          <button class="exp-mp-back-btn interactive" id="mansion-modal-done">← Return to 3D Mansion</button>
          <div class="mi-footer-right">
            <button class="exp-mp-lobby-btn interactive" id="mansion-quick-wardrobe-btn">👗 Wardrobe</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function getContextPromptText(state: MansionHUDState, isAerial: boolean): string {
  if (isAerial || state.activeModal) return '';
  if (state.isDrivingCar) {
    return `Exit Luxury Car (${Math.round(state.carSpeedKmh)} km/h)`;
  }
  if (state.isAboardYacht) {
    return `Disembark Yacht (${state.yachtSpeedKnots.toFixed(1)} kn)`;
  }
  if (state.isSeated) {
    return `Stand Up (${state.seatedLabel})`;
  }
  if (state.nearestInteractable) {
    return `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`;
  }
  return '';
}

export function buildMansionHUDHtml(state: MansionHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  const promptText = getContextPromptText(state, isAerial);

  return `
    <div id="mansion-hud">
      <!-- AERIAL VIEW OVERLAY (ALL 10 MAPPED MANSION DESTINATIONS) -->
      <div id="mansion-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="mansion-aerial-pin-${m.id}"
            data-mansion-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(232,174,64,0.96),rgba(176,84,142,0.95))' : 'rgba(18,16,36,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff6d6' : 'rgba(246,210,122,0.75)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(246,210,122,0.24);color:#ffe8a4;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="mansion-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#6b48e8);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(107,72,232,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(16,16,34,0.90);backdrop-filter:blur(10px);border:1px solid rgba(246,210,122,0.55);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="mansion-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="mansion-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="mansion-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(246,210,122,0.52);background:rgba(82,62,24,0.55);color:#fff4d4;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Estate</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="mansion-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.85);background:linear-gradient(135deg,rgba(222,162,56,0.95),rgba(176,78,136,0.95));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="mansion-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- CLEAN MINIMAL TOP BAR (MATCHING PARADISE ISLAND) -->
      <header class="harbour-top-bar" id="mansion-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="mansion-back-map" title="Return to Sishna's Mansion Map">
            <span>←</span>
            <span>Mansion Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="mansion-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="mansion-zone-label">📍 ${escapeHtml(state.zoneName)}</span>
          </div>
          <button class="harbour-back-btn interactive" id="mansion-cam-toggle" title="Toggle Estate Aerial View (V)">
            <span id="mansion-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View'}</span>
          </button>
          <button class="harbour-back-btn interactive" id="mansion-companion-phone-btn" title="Open Companion Phone (P)">
            <span>📱 Companions</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="mansion-controls-hint">
          ${
            state.isDrivingCar
              ? isCoarse
                ? 'Steer with D-pad · Tap Exit to park'
                : 'WASD / Arrows: Drive · Drag: Orbit · E: Exit Car'
              : state.isAboardYacht
                ? isCoarse
                  ? 'Steer Yacht with D-pad · Tap Disembark'
                  : 'WASD / Arrows: Steer Yacht · Drag: Orbit · E: Disembark'
                : state.cameraMode === 'aerial'
                  ? isCoarse
                    ? 'Tap any pin · Drag to orbit · +/- to zoom'
                    : 'Click any pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
                  : isCoarse
                    ? 'Tap paths, family, gates or dock · Drag to orbit'
                    : 'Click paths or family · WASD: Move · Drag: Orbit · V: Aerial View · P: Phone'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="mansion-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(18,16,38,0.88);border:1px solid rgba(246,210,122,0.58);color:#fff5d8;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION PROMPT (ONLY WHEN NEAR AN OBJECT/FAMILY OR IN A VEHICLE/SEAT) -->
      <div class="harbour-prompt-wrap ${promptText && !state.familyDialogue ? '' : 'hidden'}" id="mansion-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button class="harbour-prompt-btn interactive" id="mansion-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="mansion-prompt-text">${escapeHtml(promptText)}</span>
        </button>
        <button
          class="harbour-prompt-btn interactive ${state.isAboardYacht && !state.yachtNearDock && !isAerial && !state.activeModal ? '' : 'hidden'}"
          id="mansion-yacht-return-dock"
          style="border-color:rgba(124,228,255,0.68);background:rgba(16,58,98,0.88);"
        >
          <span>⚓</span>
          <span>Return to Dock</span>
        </button>
      </div>

      <!-- MANSION FAMILY DIALOGUE CARD (SWAPNA, MOHANAN, SAHISHNA) -->
      ${
        state.familyDialogue && !isAerial && !state.activeModal
          ? `
      <div
        id="mansion-family-dialogue"
        class="interactive"
        style="position:fixed;bottom:22px;left:50%;transform:translateX(-50%);width:min(560px,93vw);padding:15px 17px;border-radius:20px;background:rgba(18,16,40,0.95);backdrop-filter:blur(12px);border:1.5px solid rgba(246,210,122,0.68);box-shadow:0 14px 38px rgba(0,0,0,0.62);color:#f5f7ff;pointer-events:auto;z-index:28;"
      >
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="${state.familyDialogue.portraitPath}" alt="${escapeHtml(state.familyDialogue.speaker)}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #f6d27a;" />
            <div>
              <div style="font-weight:800;font-size:14px;color:#ffe6a3;">${escapeHtml(state.familyDialogue.speaker)}</div>
              <div style="font-size:11px;font-weight:600;color:#cbd5f5;">${escapeHtml(state.familyDialogue.roleLabel)}</div>
            </div>
          </div>
          <button
            class="interactive"
            id="mansion-family-dialogue-close"
            style="min-width:34px;min-height:34px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-size:13px;font-weight:700;cursor:pointer;"
          >✕</button>
        </div>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.48;color:#f0f4ff;">
          "${escapeHtml(state.familyDialogue.text)}"
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:7px;">
          ${state.familyDialogue.topics
            .map(
              (t, idx) => `
            <button
              class="interactive"
              data-mansion-family-topic="${idx}"
              style="min-height:38px;padding:6px 13px;border-radius:12px;border:1px solid ${t.isCompleteIntro ? '#ffe7a8' : state.familyDialogue?.activeTopicIndex === idx ? '#ffe7a8' : 'rgba(182,150,255,0.48)'};background:${t.isCompleteIntro ? 'linear-gradient(135deg,rgba(166,86,236,0.94),rgba(232,126,64,0.92))' : state.familyDialogue?.activeTopicIndex === idx ? 'rgba(232,144,64,0.38)' : 'rgba(72,56,128,0.42)'};color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;"
            >${t.isCompleteIntro ? '' : '✦ '}${escapeHtml(t.label)}</button>`
            )
            .join('')}
        </div>
      </div>`
          : ''
      }

      ${state.activeModal === 'mansion_interior' ? buildInteriorModalHtml(state.activeInteriorRoomId) : ''}
    </div>
  `;
}

export function updateMansionHUDLive(root: HTMLElement, state: MansionHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.activeModal;

  const aerialOverlay = root.querySelector('#mansion-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#mansion-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(232,174,64,0.96),rgba(176,84,142,0.95))'
            : 'rgba(18,16,36,0.90)';
          pin.style.borderColor = active ? '#fff6d6' : 'rgba(246,210,122,0.75)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#mansion-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#mansion-aerial-walk-btn');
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

  const titleEl = root.querySelector('#mansion-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#mansion-zone-label');
  if (zoneEl) {
    zoneEl.textContent = `📍 ${state.zoneName}`;
  }

  const camLbl = root.querySelector('#mansion-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View';

  const hintEl = root.querySelector('#mansion-controls-hint');
  if (hintEl) {
    const isCoarse =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);
    hintEl.textContent = state.isDrivingCar
      ? isCoarse
        ? 'Steer with D-pad · Tap Exit to park'
        : 'WASD / Arrows: Drive · Drag: Orbit · E: Exit Car'
      : state.isAboardYacht
        ? isCoarse
          ? 'Steer Yacht with D-pad · Tap Disembark'
          : 'WASD / Arrows: Steer Yacht · Drag: Orbit · E: Disembark'
        : state.cameraMode === 'aerial'
          ? isCoarse
            ? 'Tap any pin · Drag to orbit · +/- to zoom'
            : 'Click any pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
          : isCoarse
            ? 'Tap paths, gates, car or dock · Drag to orbit'
            : 'Click paths or objects · WASD: Move · Drag: Orbit · V: Aerial View';
  }

  const fbEl = root.querySelector('#mansion-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#mansion-prompt-wrap');
  const promptTextEl = root.querySelector('#mansion-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = getContextPromptText(state, isAerial);
    promptWrap.classList.toggle('hidden', !promptText);
    promptTextEl.textContent = promptText;
  }

  const returnDockBtn = root.querySelector('#mansion-yacht-return-dock');
  if (returnDockBtn) {
    returnDockBtn.classList.toggle(
      'hidden',
      !state.isAboardYacht || state.yachtNearDock || isAerial || state.activeModal !== null
    );
  }
}

export function bindMansionHUDEvents(root: HTMLElement, cb: MansionUICallbacks): void {
  root.querySelector('#mansion-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#mansion-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#mansion-companion-phone-btn')?.addEventListener('click', () => cb.onOpenCompanionPhone?.());
  root.querySelector('#mansion-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#mansion-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#mansion-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#mansion-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#mansion-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as MansionSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mansion-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.mansionAerialDest as MansionSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#mansion-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#mansion-yacht-return-dock')?.addEventListener('click', () => cb.onReturnYachtToDock());
  root.querySelector('#mansion-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#mansion-modal-done')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#mansion-open-wardrobe-btn')?.addEventListener('click', () => cb.onOpenWardrobe());
  root.querySelector('#mansion-quick-wardrobe-btn')?.addEventListener('click', () => cb.onOpenWardrobe());
  root.querySelectorAll<HTMLButtonElement>('[data-mansion-room]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rid = btn.dataset.mansionRoom;
      if (rid) cb.onSelectInteriorRoom(rid);
    });
  });

  root.querySelector('#mansion-family-dialogue-close')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onCloseFamilyDialogue?.();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mansion-family-topic]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.mansionFamilyTopic);
      if (Number.isFinite(idx)) cb.onSelectFamilyTopic?.(idx);
    });
  });
}
