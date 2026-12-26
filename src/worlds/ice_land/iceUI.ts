import type {
  IceLandHUDState,
  IceLandSpawnLocation,
  IceModalKind,
} from './iceTypes';

export interface IceLandUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onExitVista(): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: IceLandSpawnLocation): void;
  onAerialWalkToDest(destId: IceLandSpawnLocation): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildIceModalHtml(state: IceLandHUDState): string {
  const modal: IceModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'info_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="ice-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">ICE LAND · KINGDOM DIRECTORY</div>
              <h2 class="harbour-modal-title">Welcome to Ice Land, Sishna!</h2>
            </div>
            <button class="close-btn interactive" id="ice-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Explore all <strong>10 mapped destinations</strong> across this continuous frozen kingdom—linked by the monumental <strong>Glacier Bridge</strong>, arched ice bridges, frozen lake walkways, and mountain staircases. Press <strong>V</strong> anytime for <strong>Aerial View</strong>!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏰 02 Ice Castle &amp; 04 Crystal Palace (N/NE)</strong><span>Monumental translucent ice fortress &amp; giant glowing crystal dome</span></div>
              <div class="harbour-info-chip"><strong>❄️ 03 Frozen Lake (Center)</strong><span>Walk across cracked blue ice to the central wooden pavilion</span></div>
              <div class="harbour-info-chip"><strong>🐴 06 Ice Sculpture Garden (E)</strong><span>Admire the Grand Ice Pegasus, ornate ice arches &amp; carved figures</span></div>
              <div class="harbour-info-chip"><strong>🌌 10 Northern Lights Viewpoint (NW)</strong><span>Climb Snow Mountain Trail to watch the Aurora Borealis overhead</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="ice-modal-done">Explore Ice Land</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'sculpture_inspect') {
    return `
      <div class="harbour-modal-backdrop interactive" id="ice-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">ICE SCULPTURE GARDEN · MASTERPIECE</div>
              <h2 class="harbour-modal-title">❄️ Grand Ice Pegasus</h2>
            </div>
            <button class="close-btn interactive" id="ice-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Carved from crystal-clear glacier ice, the <strong>Grand Ice Pegasus</strong> rears gracefully atop the central illuminated ice fountain, flanked by ornate snowflake ice arches, the Arctic Wolf, and the Ice Dancer.
            </p>
            <div class="harbour-pass-banner">✨ Every sculpture reflects the northern moonlight with polished translucent ice contours.</div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="ice-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="harbour-modal-backdrop interactive" id="ice-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">ICE LAND · FROST CRYSTAL RESONANCE</div>
            <h2 class="harbour-modal-title">💎 Frost Crystal Attuned</h2>
          </div>
          <button class="close-btn interactive" id="ice-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            A crystalline chime rings across the snowy valleys as Sishna attunes to Ice Land's glowing frost crystals.
            <br/><strong>Crystals Attuned:</strong> 💎 ${state.crystalsDiscovered} / ${state.totalCrystals}
          </p>
          <div class="harbour-pass-banner">❄️ Discover frost crystals at Frozen Lake, Ice Castle, Crystal Ice Palace &amp; Frozen Waterfall!</div>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="ice-modal-done">Continue Journey</button>
        </div>
      </div>
    </div>
  `;
}

export function buildIceLandHUDHtml(state: IceLandHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  const promptText = state.isViewingVista || isAerial
    ? ''
    : state.isSeated
      ? `Stand Up (${state.seatedLabel})`
      : state.nearestInteractable
        ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
        : '';

  return `
    <div id="ice-hud">
      <!-- AERIAL VIEW OVERLAY (ALL 10 MAPPED ICE LAND DESTINATIONS) -->
      <div id="ice-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="ice-aerial-pin-${m.id}"
            data-ice-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(46,164,238,0.96),rgba(116,74,232,0.95))' : 'rgba(10,22,44,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : 'rgba(124,228,255,0.72)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(124,228,255,0.24);color:#b6f4ff;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="ice-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#6b48e8);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(107,72,232,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(10,20,42,0.90);backdrop-filter:blur(10px);border:1px solid rgba(124,228,255,0.52);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="ice-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="ice-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="ice-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(124,228,255,0.52);background:rgba(24,78,128,0.52);color:#e8faff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Ice Land</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="ice-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(42,156,226,0.94),rgba(116,58,208,0.94));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="ice-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- AURORA BOREALIS PANORAMIC VISTA OVERLAY -->
      <div id="ice-vista-overlay" class="${state.isViewingVista ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(10,20,42,0.88);border:1px solid rgba(94,255,200,0.65);color:#e8fff8;font-size:13px;font-weight:700;">
          🌌 Northern Lights Viewpoint · Drag to Gaze Across Ice Land &amp; the Aurora Borealis
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="ice-vista-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(124,228,255,0.78);background:rgba(20,48,82,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit Vista (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isViewingVista ? 'hidden' : ''}" id="ice-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="ice-back-map" title="Return to Ice Land World Map">
            <span>←</span>
            <span>Ice Land Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="ice-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="ice-zone-label">❄️ ${escapeHtml(state.zoneName)} · ⛰️ ${state.elevationMeters.toFixed(1)}m · 💎 ${state.crystalsDiscovered}/${state.totalCrystals}</span>
          </div>
          <button class="harbour-back-btn interactive" id="ice-cam-toggle" title="Toggle Ice Land Aerial View (V)">
            <span id="ice-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="ice-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any Ice Land pin · Drag to orbit · +/- to zoom'
                : 'Click any Ice Land pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap paths, bridges, lake ice or benches · Drag to orbit'
                : 'Click paths, bridges, lake ice or benches · WASD: Move · Drag: Orbit · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="ice-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(10,22,44,0.90);border:1px solid rgba(124,228,255,0.58);color:#e8faff;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION / STAND UP PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="ice-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="ice-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="ice-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildIceModalHtml(state)}
    </div>
  `;
}

export function updateIceLandHUDLive(root: HTMLElement, state: IceLandHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal;
  const aerialOverlay = root.querySelector('#ice-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#ice-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(46,164,238,0.96),rgba(116,74,232,0.95))'
            : 'rgba(10,22,44,0.90)';
          pin.style.borderColor = active ? '#fff2c2' : 'rgba(124,228,255,0.72)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#ice-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#ice-aerial-walk-btn');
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

  const vistaOverlay = root.querySelector('#ice-vista-overlay');
  if (vistaOverlay) vistaOverlay.classList.toggle('hidden', !state.isViewingVista);
  const topBar = root.querySelector('#ice-top-bar');
  if (topBar) topBar.classList.toggle('hidden', state.isViewingVista);

  const titleEl = root.querySelector('#ice-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#ice-zone-label');
  if (zoneEl) {
    zoneEl.textContent = `❄️ ${state.zoneName} · ⛰️ ${state.elevationMeters.toFixed(1)}m · 💎 ${state.crystalsDiscovered}/${state.totalCrystals}`;
  }
  const camLbl = root.querySelector('#ice-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const fbEl = root.querySelector('#ice-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#ice-prompt-wrap');
  const promptTextEl = root.querySelector('#ice-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = state.isViewingVista || isAerial
      ? ''
      : state.isSeated
        ? `Stand Up (${state.seatedLabel})`
        : state.nearestInteractable
          ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
          : '';
    promptWrap.classList.toggle('hidden', !promptText || state.activeModal !== null);
    promptTextEl.textContent = promptText;
  }
}

export function bindIceLandHUDEvents(root: HTMLElement, cb: IceLandUICallbacks): void {
  root.querySelector('#ice-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#ice-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#ice-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#ice-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#ice-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#ice-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#ice-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as IceLandSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-ice-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.iceAerialDest as IceLandSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#ice-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#ice-vista-exit-btn')?.addEventListener('click', () => cb.onExitVista());
  root.querySelector('#ice-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#ice-modal-done')?.addEventListener('click', () => cb.onCloseModal());
}
