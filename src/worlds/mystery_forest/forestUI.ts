import type {
  ForestModalKind,
  MysteryForestHUDState,
  MysteryForestSpawnLocation,
} from './forestTypes';

export interface MysteryForestUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onExitVista(): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: MysteryForestSpawnLocation): void;
  onAerialWalkToDest(destId: MysteryForestSpawnLocation): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildForestModalHtml(state: MysteryForestHUDState): string {
  const modal: ForestModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'info_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="forest-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">MYSTERY FOREST · REALM DIRECTORY</div>
              <h2 class="harbour-modal-title">Welcome to Mystery Forest, Sishna!</h2>
            </div>
            <button class="close-btn interactive" id="forest-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Explore all <strong>10 vertically layered destinations</strong> linked by <strong>9 lantern-lit bridges</strong>, winding staircases, and a continuous multi-level waterfall &amp; river network. Press <strong>V</strong> anytime for <strong>Aerial View</strong>!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🌳 02 Ancient Tree Sanctuary (N)</strong><span>Climb the winding wooden stairs around the colossal heart tree</span></div>
              <div class="harbour-info-chip"><strong>💧 04 Hidden Waterfall (NW)</strong><span>Multi-tiered mossy cascades feeding the forest rivers &amp; lakes</span></div>
              <div class="harbour-info-chip"><strong>🌉 07 Enchanted Bridge (E)</strong><span>Cross the grand arched bridge high above the misty waterfall gorge</span></div>
              <div class="harbour-info-chip"><strong>🌅 10 Forest Viewpoint (NE)</strong><span>Climb the cliffside summit stairs for golden sunset panoramas</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="forest-modal-done">Explore Mystery Forest</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="harbour-modal-backdrop interactive" id="forest-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">MYSTERY FOREST · CRYSTAL RESONANCE</div>
            <h2 class="harbour-modal-title">✨ Enchanted Crystal Attuned</h2>
          </div>
          <button class="close-btn interactive" id="forest-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            A soft chime echoes across the valleys as Sishna attunes to the glowing forest crystals.
            <br/><strong>Crystals Attuned:</strong> 💎 ${state.crystalsDiscovered} / ${state.totalCrystals}
          </p>
          <div class="harbour-pass-banner">🌿 Discover glowing crystal formations at Glowing Flower Garden, Crystal Lake, Mushroom Valley &amp; Secret Cave!</div>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="forest-modal-done">Continue Journey</button>
        </div>
      </div>
    </div>
  `;
}

export function buildMysteryForestHUDHtml(state: MysteryForestHUDState): string {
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
    <div id="forest-hud">
      <!-- AERIAL VIEW OVERLAY (ALL 10 MAPPED DESTINATIONS) -->
      <div id="forest-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="forest-aerial-pin-${m.id}"
            data-forest-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(46,184,126,0.96),rgba(136,78,224,0.95))' : 'rgba(12,26,28,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : 'rgba(92,242,174,0.68)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(92,242,174,0.24);color:#98ffd0;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="forest-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#8a3be2);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(138,59,226,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(12,24,28,0.90);backdrop-filter:blur(10px);border:1px solid rgba(92,242,174,0.50);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="forest-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="forest-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="forest-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(92,242,174,0.52);background:rgba(24,98,74,0.48);color:#e8fff5;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Mystery Forest</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="forest-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(42,172,126,0.94),rgba(116,58,208,0.94));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="forest-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- PANORAMIC VISTA OVERLAY -->
      <div id="forest-vista-overlay" class="${state.isViewingVista ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(14,24,30,0.88);border:1px solid rgba(255,204,112,0.62);color:#fff5dc;font-size:13px;font-weight:700;">
          🌅 Forest Viewpoint Summit · Drag to Gaze Across Mystery Forest
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="forest-vista-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(255,204,112,0.78);background:rgba(32,58,48,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit Vista (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isViewingVista ? 'hidden' : ''}" id="forest-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="forest-back-map" title="Return to Mystery Forest World Map">
            <span>←</span>
            <span>Mystery Forest Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="forest-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="forest-zone-label">🌿 ${escapeHtml(state.zoneName)} · ⛰️ ${state.elevationMeters.toFixed(1)}m · 💎 ${state.crystalsDiscovered}/${state.totalCrystals}</span>
          </div>
          <button class="harbour-back-btn interactive" id="forest-cam-toggle" title="Toggle Mystery Forest Aerial View (V)">
            <span id="forest-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="forest-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any forest pin · Drag to orbit · +/- to zoom'
                : 'Click any forest pin · Drag: Orbit · WASD: Pan Forest · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap paths, bridges, stairs or benches · Drag to orbit'
                : 'Click paths, bridges, stairs or benches · WASD: Move · Drag: Orbit · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="forest-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(12,26,28,0.90);border:1px solid rgba(92,242,174,0.55);color:#e8fff5;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION / STAND UP PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="forest-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="forest-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="forest-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildForestModalHtml(state)}
    </div>
  `;
}

export function updateMysteryForestHUDLive(root: HTMLElement, state: MysteryForestHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal;
  const aerialOverlay = root.querySelector('#forest-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#forest-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(46,184,126,0.96),rgba(136,78,224,0.95))'
            : 'rgba(12,26,28,0.90)';
          pin.style.borderColor = active ? '#fff2c2' : 'rgba(92,242,174,0.68)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#forest-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#forest-aerial-walk-btn');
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

  const vistaOverlay = root.querySelector('#forest-vista-overlay');
  if (vistaOverlay) vistaOverlay.classList.toggle('hidden', !state.isViewingVista);
  const topBar = root.querySelector('#forest-top-bar');
  if (topBar) topBar.classList.toggle('hidden', state.isViewingVista);

  const titleEl = root.querySelector('#forest-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#forest-zone-label');
  if (zoneEl) {
    zoneEl.textContent = `🌿 ${state.zoneName} · ⛰️ ${state.elevationMeters.toFixed(1)}m · 💎 ${state.crystalsDiscovered}/${state.totalCrystals}`;
  }
  const camLbl = root.querySelector('#forest-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const fbEl = root.querySelector('#forest-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#forest-prompt-wrap');
  const promptTextEl = root.querySelector('#forest-prompt-text');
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

export function bindMysteryForestHUDEvents(root: HTMLElement, cb: MysteryForestUICallbacks): void {
  root.querySelector('#forest-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#forest-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#forest-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#forest-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#forest-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#forest-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#forest-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as MysteryForestSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-forest-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.forestAerialDest as MysteryForestSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#forest-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#forest-vista-exit-btn')?.addEventListener('click', () => cb.onExitVista());
  root.querySelector('#forest-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#forest-modal-done')?.addEventListener('click', () => cb.onCloseModal());
}
