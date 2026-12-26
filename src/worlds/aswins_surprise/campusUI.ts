import {
  getCampusZones,
  type CampusHUDState,
  type CampusZoneDef,
  type CompanionCommand,
} from './campusTypes';
import {
  bindAswinCompanionPanelEvents,
  buildAswinCompanionPanelHtml,
} from './aswinCompanionUI';
import {
  bindEceStudentDialogueEvents,
  buildEceStudentDialogueHtml,
} from './eceStudentDialogueUI';
import {
  bindGectFacultyDialogueEvents,
  buildGectFacultyDialogueHtml,
} from './gectFacultyDialogueUI';

export interface CampusUICallbacks {
  onReturnToSurpriseMap(): void;
  onTriggerInteract(): void;
  onToggleCompanion(): void;
  onCompanionCommand?: (cmd: CompanionCommand) => void;
  onCompanionDialogueTopic?: (topicIndex: number) => void;
  onCompanionDialogueClose?: () => void;
  onEceDialogueTopic?: (topicIndex: number) => void;
  onEceDialogueClose?: () => void;
  onFacultyDialogueTopic?: (topicIndex: number) => void;
  onFacultyDialogueClose?: () => void;
  onToggleNpcLabels?: () => void;
  onOpenDirectory(): void;
  onCloseModal(): void;
  onSelectDirectoryZone(zoneId: string): void;
  onWalkToZone(zoneId: string): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(zoneId: string): void;
  onAerialWalkToDest(zoneId: string): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildDirectoryModalHtml(state: CampusHUDState): string {
  const zones = getCampusZones(state.campusId);
  const active: CampusZoneDef =
    zones.find((z) => z.id === state.selectedDirectoryZoneId) ?? zones[0];
  const refImg =
    state.campusId === 'jyothi_engineering_college'
      ? 'assets/explore/aswins_special_surprise/jyothi_collage_ref.png'
      : state.campusId === 'gec_thrissur'
        ? 'assets/explore/aswins_special_surprise/gec_collage_ref.png'
        : state.campusId === 'huggamug_cafe'
          ? 'assets/explore/aswins_special_surprise/huggamug_front_ref.png'
          : 'assets/explore/aswins_special_surprise/rapid_tech_main.png';
  const dirIcon =
    state.campusId === 'huggamug_cafe' ? '🍋' : state.campusId === 'rapid_tech' ? '🤖' : '🏛️';
  const dirLabel =
    state.campusId === 'huggamug_cafe'
      ? 'CAFE GUIDE'
      : state.campusId === 'rapid_tech'
        ? 'PROJECT CENTRE GUIDE'
        : 'CAMPUS DIRECTORY';

  const tabsHtml = zones
    .map(
      (z) => `
      <button
        class="mi-room-tab interactive ${z.id === active.id ? 'active' : ''}"
        data-campus-dir-zone="${z.id}"
        style="--room-accent:#f6d27a;"
      >
        <span class="mi-room-ico">${z.index}</span>
        <span class="mi-room-tab-text">
          <span class="mi-room-tab-name">${escapeHtml(z.label)}</span>
          <span class="mi-room-tab-floor">${escapeHtml(z.category)}</span>
        </span>
      </button>`
    )
    .join('');

  return `
    <div class="wm-enter-backdrop mi-backdrop interactive" id="campus-directory-modal">
      <div class="mi-card interactive">
        <div class="mi-top">
          <div class="wm-enter-title-group">
            <span class="wm-enter-num" style="--accent:#ff9b54;">${dirIcon}</span>
            <div>
              <div class="wm-enter-kicker">${escapeHtml(state.campusName)} · ${dirLabel} (${zones.length} AREAS)</div>
              <h2 class="wm-enter-title">${escapeHtml(active.label)}</h2>
              <div class="wm-enter-sub">${escapeHtml(active.category)}</div>
            </div>
          </div>
          <button class="close-btn interactive" id="campus-modal-close" aria-label="Close">✕</button>
        </div>

        <div class="mi-body">
          <nav class="mi-sidebar interactive">${tabsHtml}</nav>
          <section class="mi-stage">
            <div class="mi-preview-wrap">
              <img class="mi-preview-img" src="${refImg}" alt="${escapeHtml(state.campusName)} Reference" />
              <div class="mi-preview-gradient"></div>
              <div class="mi-preview-badges">
                <span class="mi-floor-badge">${escapeHtml(active.category)}</span>
                <span class="mi-room-count-badge">Area ${active.index} of ${zones.length}</span>
              </div>
              <div class="mi-preview-caption">
                <div class="mi-room-kicker">${escapeHtml(active.title)}</div>
                <h3 class="mi-room-heading">${escapeHtml(active.label)}</h3>
              </div>
            </div>

            <div class="mi-details">
              <p class="mi-room-desc">${escapeHtml(active.description)}</p>
              <div class="mi-meta-block">
                <div class="mi-meta-label">Highlights &amp; Interactive Features</div>
                <div class="mi-chip-row">
                  ${active.equipmentHighlights.map((h) => `<span class="mi-chip">✦ ${escapeHtml(h)}</span>`).join('')}
                </div>
              </div>
              <div class="mi-action-row">
                <button class="mi-wardrobe-btn interactive" id="campus-dir-walk-btn" data-walk-zone="${active.id}">
                  <span>🚶 WALK SISHNA HERE</span>
                  <span class="exp-dc-arrow">→</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        <div class="mi-footer">
          <button class="exp-mp-back-btn interactive" id="campus-modal-done">← Return to 3D View</button>
        </div>
      </div>
    </div>
  `;
}

function getContextPromptText(state: CampusHUDState, isAerial: boolean): string {
  if (isAerial || state.activeModal || state.eceDialogue || state.facultyDialogue) return '';
  if (state.isSeated) return `Stand Up (${state.seatedLabel})`;
  if (state.nearestInteractable) {
    return `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`;
  }
  return '';
}

export function buildCampusHUDHtml(state: CampusHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;
  const promptText = getContextPromptText(state, isAerial);

  const companionBtnLabel = state.companionStatusLabel || (
    state.companionMode === 'off' ? '🤝 Call Aswin' : '🤝 Aswin'
  );
  const resetAerialLabel =
    state.campusId === 'huggamug_cafe'
      ? '⟲ Full Courtyard'
      : state.campusId === 'rapid_tech'
        ? '⟲ Full Centre'
        : '⟲ Full Campus';

  const npcLabelsOn = state.npcLabelsEnabled !== false;
  const npcLabelsBtnHtml =
    state.campusId === 'gec_thrissur' || state.campusId === 'jyothi_engineering_college'
      ? `<button class="harbour-back-btn interactive" id="campus-npc-labels-btn" title="Toggle Floating NPC Name Labels">
           <span id="campus-npc-labels-text">${npcLabelsOn ? '🏷️ Names: ON' : '🏷️ Names: OFF'}</span>
         </button>`
      : '';

  return `
    <div id="campus-hud">
      <!-- AERIAL VIEW OVERLAY -->
      <div id="campus-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="campus-aerial-pin-${m.id}"
            data-campus-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(232,126,56,0.96),rgba(196,64,78,0.95))' : 'rgba(18,24,42,0.90)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff6d6' : 'rgba(246,210,122,0.75)'};color:#ffffff;font-size:11px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(246,210,122,0.24);color:#ffe8a4;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="campus-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff6fa8,#6b48e8);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(107,72,232,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(16,20,38,0.92);backdrop-filter:blur(10px);border:1px solid rgba(246,210,122,0.55);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="campus-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="campus-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="campus-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(246,210,122,0.52);background:rgba(82,62,24,0.55);color:#fff4d4;font-weight:700;font-size:12px;cursor:pointer;">${resetAerialLabel}</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="campus-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.85);background:linear-gradient(135deg,rgba(232,126,56,0.95),rgba(196,64,78,0.95));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="campus-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar" id="campus-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="campus-back-map" title="Return to Aswin's Special Surprise">
            <span>←</span>
            <span>Surprise Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="campus-title-main">${escapeHtml(state.campusName)}</span>
            <span class="harbour-zone-sub" id="campus-zone-label">📍 ${escapeHtml(state.zoneName)} · ${state.discoveredCount}/${state.totalZones} Areas${state.campusId === 'huggamug_cafe' && state.lemonTeaOrdered ? ' · 🍋 Lemon Tea Ready' : ''}</span>
          </div>
          <button class="harbour-back-btn interactive" id="campus-cam-toggle" title="Toggle Aerial View (V)">
            <span id="campus-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View'}</span>
          </button>
          <button class="harbour-back-btn interactive" id="campus-dir-open" title="Open Area Guide">
            <span>🗺️ Guide</span>
          </button>
          ${npcLabelsBtnHtml}
          <button class="harbour-back-btn interactive" id="campus-companion-btn" title="Call / Toggle Aswin Companion (C)">
            <span id="campus-companion-label">${companionBtnLabel}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="campus-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any pin · Drag to orbit · +/- to zoom'
                : 'Click any pin · Drag: Orbit · WASD: Pan · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap walkways or labs · Drag to orbit'
                : 'Click walkways/labs · WASD: Move · Drag: Orbit · V: Aerial · C: Aswin'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="campus-nav-feedback" style="position:fixed;bottom:${state.companionMode !== 'off' ? '186px' : '132px'};left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(16,22,42,0.90);border:1px solid rgba(246,210,122,0.62);color:#fff5d8;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION PROMPT -->
      <div class="harbour-prompt-wrap ${promptText ? '' : 'hidden'}" id="campus-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;bottom:${state.companionMode !== 'off' ? '132px' : '28px'};">
        <button class="harbour-prompt-btn interactive" id="campus-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="campus-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildAswinCompanionPanelHtml(state.companionMode, state.companionDialogue, isAerial || Boolean(state.activeModal) || Boolean(state.eceDialogue) || Boolean(state.facultyDialogue))}
      ${buildEceStudentDialogueHtml(state.eceDialogue ?? null, isAerial || Boolean(state.activeModal) || Boolean(state.facultyDialogue))}
      ${buildGectFacultyDialogueHtml(state.facultyDialogue ?? null, isAerial || Boolean(state.activeModal))}
      ${state.activeModal === 'directory' ? buildDirectoryModalHtml(state) : ''}
    </div>
  `;
}

export function updateCampusHUDLive(root: HTMLElement, state: CampusHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.activeModal;

  const aerialOverlay = root.querySelector('#campus-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#campus-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const selected = state.selectedAerialDest === m.id;
          pin.style.background = selected
            ? 'linear-gradient(135deg,rgba(232,126,56,0.96),rgba(196,64,78,0.95))'
            : 'rgba(18,24,42,0.90)';
          pin.style.borderColor = selected ? '#fff6d6' : 'rgba(246,210,122,0.75)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#campus-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLElement>('#campus-aerial-walk-btn');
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

  const zoneLbl = root.querySelector('#campus-zone-label');
  if (zoneLbl) {
    const teaTag =
      state.campusId === 'huggamug_cafe' && state.lemonTeaOrdered ? ' · 🍋 Lemon Tea Ready' : '';
    zoneLbl.textContent = `📍 ${state.zoneName} · ${state.discoveredCount}/${state.totalZones} Areas${teaTag}`;
  }

  const camLbl = root.querySelector('#campus-cam-toggle-label');
  if (camLbl) {
    camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View';
  }

  const compLbl = root.querySelector('#campus-companion-label');
  if (compLbl) {
    compLbl.textContent = state.companionStatusLabel || (
      state.companionMode === 'off' ? '🤝 Call Aswin' : '🤝 Aswin'
    );
  }

  const npcLblText = root.querySelector('#campus-npc-labels-text');
  if (npcLblText) {
    npcLblText.textContent = state.npcLabelsEnabled !== false ? '🏷️ Names: ON' : '🏷️ Names: OFF';
  }

  const fb = root.querySelector('#campus-nav-feedback');
  if (fb) {
    fb.textContent = state.navFeedback;
    fb.classList.toggle('hidden', !state.navFeedback);
  }

  const promptWrap = root.querySelector('#campus-prompt-wrap');
  const promptTextEl = root.querySelector('#campus-prompt-text');
  const text = getContextPromptText(state, isAerial);
  if (promptWrap) promptWrap.classList.toggle('hidden', !text);
  if (promptTextEl && text) promptTextEl.textContent = text;
}

export function bindCampusHUDEvents(root: HTMLElement, cb: CampusUICallbacks): void {
  root.querySelector('#campus-back-map')?.addEventListener('click', () => cb.onReturnToSurpriseMap());
  root.querySelector('#campus-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#campus-companion-btn')?.addEventListener('click', () => cb.onToggleCompanion());
  root.querySelector('#campus-npc-labels-btn')?.addEventListener('click', () => cb.onToggleNpcLabels?.());
  if (cb.onCompanionCommand) {
    bindAswinCompanionPanelEvents(root, {
      onCompanionCommand: cb.onCompanionCommand,
      onCompanionDialogueTopic: (idx) => cb.onCompanionDialogueTopic?.(idx),
      onCompanionDialogueClose: () => cb.onCompanionDialogueClose?.(),
    });
  }
  bindEceStudentDialogueEvents(root, {
    onSelectTopic: (idx) => cb.onEceDialogueTopic?.(idx),
    onClose: () => cb.onEceDialogueClose?.(),
  });
  bindGectFacultyDialogueEvents(root, {
    onSelectTopic: (idx) => cb.onFacultyDialogueTopic?.(idx),
    onClose: () => cb.onFacultyDialogueClose?.(),
  });
  root.querySelector('#campus-dir-open')?.addEventListener('click', () => cb.onOpenDirectory());
  root.querySelector('#campus-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#campus-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-140));
  root.querySelector('#campus-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(140));
  root.querySelector('#campus-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#campus-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());

  root.querySelectorAll<HTMLButtonElement>('[data-campus-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.campusAerialDest;
      if (id) cb.onAerialFocusDest(id);
    });
  });

  root.querySelector('#campus-aerial-walk-btn')?.addEventListener('click', (e) => {
    const id = (e.currentTarget as HTMLElement).dataset.walkDest;
    if (id) cb.onAerialWalkToDest(id);
  });

  root.querySelector('#campus-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#campus-modal-done')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelectorAll<HTMLButtonElement>('[data-campus-dir-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.campusDirZone;
      if (id) cb.onSelectDirectoryZone(id);
    });
  });
  root.querySelector('#campus-dir-walk-btn')?.addEventListener('click', (e) => {
    const id = (e.currentTarget as HTMLElement).dataset.walkZone;
    if (id) cb.onWalkToZone(id);
  });
}
