import type {
  UnderwaterHUDState,
  UnderwaterModalKind,
  UnderwaterSpawnLocation,
} from './underwaterTypes';

export interface UnderwaterWorldUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onExitVista(): void;
  onDisembarkSubmarine(): void;
  onSubmarineAutopilot(destId: UnderwaterSpawnLocation): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: UnderwaterSpawnLocation): void;
  onAerialWalkToDest(destId: UnderwaterSpawnLocation): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDepthLabel(state: UnderwaterHUDState): string {
  if (state.isAboveWater) {
    return `🏝️ Surface +${Math.max(0, state.depthMeters).toFixed(1)}m`;
  }
  return `🌊 Depth ${Math.abs(state.depthMeters).toFixed(1)}m`;
}

function buildUnderwaterModalHtml(state: UnderwaterHUDState): string {
  const modal: UnderwaterModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'info_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="uw-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">SUBMARINE STATION · SURFACE ISLAND GATEWAY</div>
              <h2 class="harbour-modal-title">Welcome to Underwater World, Sishna!</h2>
            </div>
            <button class="close-btn interactive" id="uw-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              <strong>Location 07 — Submarine Station</strong> is the sole above-water island gateway. Walk down the transparent glass transport tubes or board a <strong>Passenger Submarine / Travel Pod</strong> at the pier to dive beneath the waves into all <strong>9 underwater destinations</strong>!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🫧 01 Arrival Station &amp; 03 Underwater City</strong><span>Geodesic crystal domes linked by glowing underwater tubes</span></div>
              <div class="harbour-info-chip"><strong>👑 02 Coral Kingdom &amp; 04 Pearl Palace</strong><span>Golden coral spires, giant glowing pearl dome &amp; waterfalls</span></div>
              <div class="harbour-info-chip"><strong>🐋 05 Marine Sanctuary &amp; 06 Deep Ocean Zone</strong><span>Whales, sea turtles, manta rays &amp; bioluminescent abyss</span></div>
              <div class="harbour-info-chip"><strong>🔱 08 Coral Garden, 09 Ruins &amp; 10 Observatory</strong><span>Radiant coral fountain, Sea-God statue &amp; glass sphere core</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="uw-modal-done">Begin Diving</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'statue_inspect') {
    return `
      <div class="harbour-modal-backdrop interactive" id="uw-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">09 · SUNKEN RUINS · ANCIENT MONUMENT</div>
              <h2 class="harbour-modal-title">🔱 Giant Sea-God Statue</h2>
            </div>
            <button class="close-btn interactive" id="uw-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Towering above the moss-covered arches and fallen temple columns of the <strong>Sunken Ruins</strong>, the ancient Sea-God grips a gleaming golden trident, guarding the passage between the sunlit Coral Garden and the dark Deep Ocean Zone.
            </p>
            <div class="harbour-pass-banner">✨ Ancient trident carvings and warm underwater lanterns still illuminate the sacred stone plaza.</div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="uw-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="harbour-modal-backdrop interactive" id="uw-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">UNDERWATER WORLD · OCEAN PEARL RESONANCE</div>
            <h2 class="harbour-modal-title">🫧 Luminous Ocean Pearl Attuned</h2>
          </div>
          <button class="close-btn interactive" id="uw-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            A gentle aquatic chime resonates across the reef as Sishna attunes to an ancient Ocean Pearl.
            <br/><strong>Pearls Attuned:</strong> 🫧 ${state.pearlsDiscovered} / ${state.totalPearls}
          </p>
          <div class="harbour-pass-banner">🌊 Discover Ocean Pearls at Coral Kingdom, Pearl Palace, Marine Life Sanctuary &amp; Ocean Observatory!</div>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="uw-modal-done">Continue Journey</button>
        </div>
      </div>
    </div>
  `;
}

export function buildUnderwaterWorldHUDHtml(state: UnderwaterHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  const promptText = state.isViewingVista || isAerial || state.isPilotingSub
    ? ''
    : state.isSeated
      ? `Stand Up (${state.seatedLabel})`
      : state.nearestInteractable
        ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
        : '';

  return `
    <div id="uw-hud">
      <!-- AERIAL VIEW OVERLAY (ALL 10 MAPPED UNDERWATER WORLD DESTINATIONS) -->
      <div id="uw-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="uw-aerial-pin-${m.id}"
            data-uw-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(28,176,232,0.96),rgba(68,94,236,0.95))' : m.isAboveWater ? 'rgba(28,58,42,0.92)' : 'rgba(6,24,48,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : m.isAboveWater ? '#ffd87a' : 'rgba(78,242,255,0.72)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.52);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:${m.isAboveWater ? 'rgba(255,216,122,0.28)' : 'rgba(78,242,255,0.24)'};color:${m.isAboveWater ? '#ffe8a2' : '#9cf8ff'};font-size:10px;font-weight:800;">${m.index}</span>
            <span>${m.isAboveWater ? '🏝️ ' : ''}${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="uw-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#34b8ff);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(42,168,255,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(6,20,42,0.92);backdrop-filter:blur(10px);border:1px solid rgba(78,242,255,0.52);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="uw-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="uw-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="uw-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(78,242,255,0.52);background:rgba(16,74,118,0.56);color:#e8faff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Ocean</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="uw-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,216,122,0.75);background:linear-gradient(135deg,rgba(24,158,224,0.94),rgba(78,86,216,0.94));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">${state.isPilotingSub ? '🚤 Cruise to' : '🚶 Travel to'} ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="uw-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- OCEAN OBSERVATORY PANORAMIC VISTA OVERLAY -->
      <div id="uw-vista-overlay" class="${state.isViewingVista ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(6,20,42,0.90);border:1px solid rgba(78,242,255,0.65);color:#e8fbff;font-size:13px;font-weight:700;">
          🔭 Ocean Observatory Sphere · Drag to Gaze Across the Reefs &amp; Deep Ocean
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="uw-vista-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(78,242,255,0.78);background:rgba(14,48,82,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit Observatory View (E / Esc)
          </button>
        </div>
      </div>

      <!-- SUBMARINE PILOTING BAR -->
      <div id="uw-sub-bar" class="${state.isPilotingSub && !isAerial ? '' : 'hidden'}" style="position:fixed;bottom:22px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:9px 14px;border-radius:16px;background:rgba(6,22,46,0.92);backdrop-filter:blur(10px);border:1px solid rgba(78,242,255,0.62);box-shadow:0 10px 28px rgba(0,0,0,0.55);pointer-events:auto;z-index:22;">
        <span id="uw-sub-status" style="color:#b8f8ff;font-size:12px;font-weight:700;padding:0 6px;">🚤 ${escapeHtml(state.activeSubLabel)} · ${state.subSpeedKnots.toFixed(1)} kn</span>
        <button class="interactive" id="uw-sub-dive-arrival" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(78,242,255,0.65);background:linear-gradient(135deg,rgba(18,128,196,0.92),rgba(34,76,178,0.92));color:#fff;font-weight:700;font-size:12px;cursor:pointer;">⬇️ Dive to 01 Arrival Station</button>
        <button class="interactive" id="uw-sub-dive-sanctuary" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(70,245,210,0.6);background:rgba(16,96,112,0.86);color:#e6fff8;font-weight:700;font-size:12px;cursor:pointer;">🐋 05 Sanctuary</button>
        <button class="interactive" id="uw-sub-surface-island" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,216,122,0.68);background:rgba(116,84,26,0.82);color:#fff6d8;font-weight:700;font-size:12px;cursor:pointer;">🏝️ Surface at 07 Island</button>
        <button class="interactive" id="uw-sub-disembark" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,150,150,0.62);background:rgba(168,46,60,0.72);color:#fff;font-weight:700;font-size:12px;cursor:pointer;">⚓ Disembark (E)</button>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isViewingVista ? 'hidden' : ''}" id="uw-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="uw-back-map" title="Return to Underwater World Map">
            <span>←</span>
            <span>Underwater Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="uw-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="uw-zone-label">${formatDepthLabel(state)} · ${escapeHtml(state.zoneName)} · 🫧 ${state.pearlsDiscovered}/${state.totalPearls}</span>
          </div>
          <button class="harbour-back-btn interactive" id="uw-cam-toggle" title="Toggle Aerial View (V)">
            <span id="uw-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="uw-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any pin · Drag to orbit · +/- to zoom'
                : 'Click any pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
              : state.isPilotingSub
                ? 'WASD: Pilot Submarine · Space/C: Ascend/Dive · Drag: Orbit · E: Disembark'
                : isCoarse
                  ? 'Tap glass tubes, reefs, or submarines · Drag to orbit'
                  : 'Click paths, glass tubes, or submarines · WASD: Move · Drag: Orbit · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="uw-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(6,22,46,0.92);border:1px solid rgba(78,242,255,0.62);color:#e8fbff;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="uw-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="uw-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="uw-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildUnderwaterModalHtml(state)}
    </div>
  `;
}

export function updateUnderwaterWorldHUDLive(root: HTMLElement, state: UnderwaterHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal;
  const aerialOverlay = root.querySelector('#uw-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#uw-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(28,176,232,0.96),rgba(68,94,236,0.95))'
            : m.isAboveWater
              ? 'rgba(28,58,42,0.92)'
              : 'rgba(6,24,48,0.90)';
          pin.style.borderColor = active ? '#fff2c2' : m.isAboveWater ? '#ffd87a' : 'rgba(78,242,255,0.72)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#uw-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#uw-aerial-walk-btn');
      if (walkBtn) {
        const sel = state.selectedAerialDest
          ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
          : null;
        walkBtn.classList.toggle('hidden', !sel);
        if (sel) {
          walkBtn.dataset.walkDest = sel.id;
          walkBtn.textContent = `${state.isPilotingSub ? '🚤 Cruise to' : '🚶 Travel to'} ${sel.label}`;
        }
      }
    }
  }

  const vistaOverlay = root.querySelector('#uw-vista-overlay');
  if (vistaOverlay) vistaOverlay.classList.toggle('hidden', !state.isViewingVista);
  const topBar = root.querySelector('#uw-top-bar');
  if (topBar) topBar.classList.toggle('hidden', state.isViewingVista);

  const subBar = root.querySelector('#uw-sub-bar');
  if (subBar) {
    subBar.classList.toggle('hidden', !state.isPilotingSub || isAerial);
    const st = root.querySelector('#uw-sub-status');
    if (st && state.isPilotingSub) {
      st.textContent = `🚤 ${state.activeSubLabel} · ${state.subSpeedKnots.toFixed(1)} kn${state.isDivingAutopilot ? ' · Autopilot' : ''}`;
    }
  }

  const titleEl = root.querySelector('#uw-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#uw-zone-label');
  if (zoneEl) {
    zoneEl.textContent = `${formatDepthLabel(state)} · ${state.zoneName} · 🫧 ${state.pearlsDiscovered}/${state.totalPearls}`;
  }
  const camLbl = root.querySelector('#uw-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const fbEl = root.querySelector('#uw-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#uw-prompt-wrap');
  const promptTextEl = root.querySelector('#uw-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = state.isViewingVista || isAerial || state.isPilotingSub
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

export function bindUnderwaterWorldHUDEvents(root: HTMLElement, cb: UnderwaterWorldUICallbacks): void {
  root.querySelector('#uw-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#uw-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#uw-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#uw-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#uw-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#uw-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#uw-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as UnderwaterSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-uw-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.uwAerialDest as UnderwaterSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#uw-sub-dive-arrival')?.addEventListener('click', () =>
    cb.onSubmarineAutopilot('underwater_arrival_station')
  );
  root.querySelector('#uw-sub-dive-sanctuary')?.addEventListener('click', () =>
    cb.onSubmarineAutopilot('marine_life_sanctuary')
  );
  root.querySelector('#uw-sub-surface-island')?.addEventListener('click', () =>
    cb.onSubmarineAutopilot('submarine_station')
  );
  root.querySelector('#uw-sub-disembark')?.addEventListener('click', () => cb.onDisembarkSubmarine());

  root.querySelector('#uw-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#uw-vista-exit-btn')?.addEventListener('click', () => cb.onExitVista());
  root.querySelector('#uw-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#uw-modal-done')?.addEventListener('click', () => cb.onCloseModal());
}
