import {
  COMPANION_ANIMATIONS_BY_MODE,
  PARTICIPANT_MODES,
  type CompanionAnimationDef,
  type ParticipantModeId,
} from './companionAnimationsCatalog';
import type {
  ActiveCompanionAnimationState,
  CompanionAvailability,
} from './companionAnimationsController';
import { clearHudSlot, getHudSlot } from './hudLayoutManager';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TWO_CHAR_INTERACTION_SVG = `<svg width="24" height="22" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="9" cy="6.5" r="3.2" fill="rgba(255,220,150,0.28)"/>
  <path d="M3.5 20.5c0-3.5 2.4-6 5.5-6s5.5 2.5 5.5 6"/>
  <circle cx="19.5" cy="7" r="3" fill="rgba(140,224,255,0.28)"/>
  <path d="M14.5 20.5c0-3.2 2.2-5.6 5-5.6s5 2.4 5 5.6"/>
  <path d="M13 11.5l2.5-1.5" stroke="#ffd87a" stroke-width="2.2"/>
</svg>`;

export interface CompanionAnimationsUICallbacks {
  onPlayAnimation(animationId: string): void;
  onStopAnimation(): void;
  onOpenCompanionPhone(): void;
  checkCanPlay(def: CompanionAnimationDef): { ok: boolean; reason?: string };
}

export interface CompanionAnimationsButtonState {
  visible: boolean;
  worldKey: string | null;
  availability: CompanionAvailability;
  playback: ActiveCompanionAnimationState;
}

/**
 * Permanent Left-Side `COMPANION ANIMATIONS` Button + 7-Mode Universal Animation Hub Modal
 * + Unobtrusive Active Playback Stop/Cancel Bar.
 */
export class CompanionAnimationsUIController {
  private btnRoot: HTMLDivElement | null = null;
  private modalRoot: HTMLDivElement | null = null;
  private barRoot: HTMLDivElement | null = null;

  private panelOpen = false;
  private activeMode: ParticipantModeId = 'sishna_aswin';
  private lastBtnHash = '';
  private lastBarHash = '';
  private lastState: CompanionAnimationsButtonState | null = null;
  private callbacks: CompanionAnimationsUICallbacks;

  constructor(callbacks: CompanionAnimationsUICallbacks) {
    this.callbacks = callbacks;
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.panelOpen) {
          this.closePanel();
        }
      });
    }
  }

  private ensureBtnRoot(): HTMLDivElement {
    if (this.btnRoot && document.body.contains(this.btnRoot)) return this.btnRoot;
    const el = document.createElement('div');
    el.id = 'companion-animations-btn-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:52;';
    document.body.appendChild(el);
    this.btnRoot = el;
    return el;
  }

  private ensureModalRoot(): HTMLDivElement {
    if (this.modalRoot && document.body.contains(this.modalRoot)) return this.modalRoot;
    const el = document.createElement('div');
    el.id = 'companion-animations-modal-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:84;';
    document.body.appendChild(el);
    this.modalRoot = el;
    return el;
  }

  private ensureBarRoot(): HTMLDivElement {
    if (this.barRoot && document.body.contains(this.barRoot)) return this.barRoot;
    const el = document.createElement('div');
    el.id = 'companion-animations-bar-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:56;';
    document.body.appendChild(el);
    this.barRoot = el;
    return el;
  }

  isPanelOpen(): boolean {
    return this.panelOpen;
  }

  openPanel(preferredMode?: ParticipantModeId): void {
    if (preferredMode) {
      this.activeMode = preferredMode;
    } else if (this.lastState) {
      // Auto-focus a currently available companion mode without forcing anything
      const av = this.lastState.availability;
      if (av.aswin && av.sahishna) this.activeMode = 'sishna_aswin';
      else if (av.aswin) this.activeMode = 'sishna_aswin';
      else if (av.sahishna) this.activeMode = 'sishna_sahishna';
      else this.activeMode = 'sishna_only';
    }
    this.panelOpen = true;
    this.renderModal();
  }

  closePanel(): void {
    this.panelOpen = false;
    if (this.modalRoot) this.modalRoot.innerHTML = '';
  }

  setMode(mode: ParticipantModeId): void {
    this.activeMode = mode;
    if (this.panelOpen) this.renderModal();
  }

  sync(state: CompanionAnimationsButtonState): void {
    this.lastState = state;
    if (!state.visible && this.panelOpen) {
      this.closePanel();
    }

    // 1. Left-Side COMPANION ANIMATIONS Button (Slot 2)
    const slot = getHudSlot('hud-slot-companion-animations');
    const showBtn = state.visible && !this.panelOpen;
    const availCount = 1 + (state.availability.aswin ? 1 : 0) + (state.availability.sahishna ? 1 : 0);
    const btnHash = `${showBtn}|${availCount}|${state.playback.active}`;
    if (btnHash !== this.lastBtnHash) {
      this.lastBtnHash = btnHash;
      if (!showBtn) {
        clearHudSlot('hud-slot-companion-animations');
      } else {
        const badgeText = state.playback.active
          ? '● Playing'
          : availCount === 3
            ? '3 Ready'
            : availCount === 2
              ? '2 Ready'
              : 'Solo';
        slot.innerHTML = `
          <button
            type="button"
            id="btn-companion-animations-hud"
            class="hud-rail-btn interactive ${state.playback.active ? 'hud-rail-btn--active' : ''}"
            aria-label="Open Companion Animations Hub"
            title="Companion Animations — 7 Participant Modes"
          >
            <span class="hud-rail-icon" aria-hidden="true">${TWO_CHAR_INTERACTION_SVG}</span>
            <span class="hud-rail-copy">
              <span class="hud-rail-label">COMPANION ANIMATIONS</span>
              <span class="hud-rail-sub">${badgeText}</span>
            </span>
          </button>
        `;
        slot.querySelector('#btn-companion-animations-hud')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openPanel();
        });
      }
    }

    // 2. Unobtrusive Active Playback Stop/Cancel Bar
    const barRoot = this.ensureBarRoot();
    const pb = state.playback;
    const pct = Math.round(pb.progress * 100);
    const barHash = `${state.visible && pb.active}|${pb.animationId ?? ''}|${Math.floor(pct / 4)}|${pb.statusCaption}`;
    if (barHash !== this.lastBarHash) {
      this.lastBarHash = barHash;
      if (!state.visible || !pb.active) {
        barRoot.innerHTML = '';
      } else {
        barRoot.innerHTML = `
          <div
            id="companion-anim-playback-bar"
            class="interactive"
            style="position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom,22px));transform:translateX(-50%);pointer-events:auto;display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:18px;border:1.5px solid rgba(255,212,140,0.72);background:linear-gradient(160deg,rgba(24,18,52,0.92),rgba(12,10,30,0.94));backdrop-filter:blur(10px);color:#fff8ee;box-shadow:0 12px 32px rgba(0,0,0,0.6);max-width:min(520px,92vw);"
          >
            <span style="font-size:20px;flex-shrink:0;">${esc(pb.icon)}</span>
            <div style="min-width:140px;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(pb.name)}</div>
              <div style="font-size:11px;color:#ffdca8;margin-top:2px;">${esc(pb.statusCaption)}</div>
              <div style="height:4px;border-radius:99px;background:rgba(255,255,255,0.16);margin-top:5px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#f6c86e,#ff8ac8);border-radius:99px;"></div>
              </div>
            </div>
            <button
              type="button"
              id="btn-stop-companion-anim"
              class="interactive"
              style="min-width:74px;min-height:40px;padding:7px 13px;border-radius:12px;border:1px solid rgba(255,155,155,0.75);background:rgba(194,48,74,0.85);color:#fff;font-size:12px;font-weight:800;cursor:pointer;flex-shrink:0;"
            >⏹ STOP</button>
          </div>
        `;
        barRoot.querySelector('#btn-stop-companion-anim')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onStopAnimation();
        });
      }
    }
  }

  private renderModal(): void {
    const root = this.ensureModalRoot();
    if (!this.panelOpen || !this.lastState) {
      root.innerHTML = '';
      return;
    }

    const av = this.lastState.availability;
    const modeMeta = PARTICIPANT_MODES.find((m) => m.id === this.activeMode) ?? PARTICIPANT_MODES[0];
    const anims = COMPANION_ANIMATIONS_BY_MODE[this.activeMode] ?? [];

    const tabsHtml = PARTICIPANT_MODES.map((m) => {
      const isSelected = m.id === this.activeMode;
      const modeAvailable =
        (!m.participants.includes('aswin') || av.aswin) &&
        (!m.participants.includes('sahishna') || av.sahishna);
      return `
        <button
          type="button"
          class="interactive"
          data-anim-mode="${m.id}"
          style="min-height:40px;padding:6px 9px;border-radius:11px;border:1.5px solid ${isSelected ? m.accentColor : 'rgba(255,255,255,0.16)'};background:${isSelected ? 'linear-gradient(135deg,rgba(156,78,228,0.44),rgba(232,126,74,0.34))' : 'rgba(255,255,255,0.06)'};color:${isSelected ? '#fff' : modeAvailable ? '#dbe4ff' : '#96a0bd'};font-size:11px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;"
        >
          <span>${m.icon}</span>
          <span>${esc(m.shortLabel)}</span>
          ${modeAvailable ? '' : `<span style="font-size:9px;opacity:0.8;">🔒</span>`}
        </button>
      `;
    }).join('');

    const cardsHtml = anims
      .map((a) => {
        const check = this.callbacks.checkCanPlay(a);
        const countLabel =
          a.participants.length === 1
            ? '1 Character'
            : a.participants.length === 2
              ? '2 Characters'
              : '3 Characters';
        return `
          <div
            data-anim-card="${a.id}"
            style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:12px;border-radius:16px;border:1px solid ${check.ok ? `${a.accentColor}66` : 'rgba(255,255,255,0.12)'};background:${check.ok ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)'};opacity:${check.ok ? '1' : '0.72'};"
          >
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span style="width:36px;height:36px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-size:19px;background:rgba(255,255,255,0.09);border:1px solid ${a.accentColor}55;flex-shrink:0;">${a.icon}</span>
                  <div>
                    <div style="font-size:13.5px;font-weight:800;color:#fff;line-height:1.2;">
                      ${esc(a.name)}
                      ${a.isNew ? `<span style="margin-left:5px;font-size:9px;font-weight:900;padding:2px 6px;border-radius:999px;background:#ff5ea8;color:#fff;vertical-align:middle;">NEW</span>` : ''}
                    </div>
                    <div style="font-size:10.5px;color:#cdd8fa;margin-top:2px;">
                      ${countLabel}${a.envLabel ? ` · ${esc(a.envLabel)}` : ''}${a.propKit !== 'none' ? ' · Auto Props' : ''}
                    </div>
                  </div>
                </div>
              </div>
              <p style="margin:8px 0 0;font-size:12px;line-height:1.4;color:#e4eaff;">${esc(a.description)}</p>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
              ${
                check.ok
                  ? `<button
                      type="button"
                      class="interactive"
                      data-play-anim="${a.id}"
                      style="width:100%;min-height:40px;padding:8px 12px;border-radius:11px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(164,84,234,0.95),rgba(232,126,64,0.92));color:#fff;font-size:12px;font-weight:800;cursor:pointer;"
                    >▶ PLAY ANIMATION</button>`
                  : `<div style="width:100%;font-size:11px;line-height:1.35;color:#ffd096;padding:6px 9px;border-radius:10px;background:rgba(255,190,110,0.12);border:1px solid rgba(255,190,110,0.3);">🔒 ${esc(check.reason ?? 'Unavailable here')}</div>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    root.innerHTML = `
      <div
        id="companion-animations-backdrop"
        class="interactive"
        style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(8,10,24,0.74);backdrop-filter:blur(10px);pointer-events:auto;"
      >
        <div
          id="companion-animations-panel"
          class="interactive"
          style="width:min(820px,96vw);max-height:88dvh;display:flex;flex-direction:column;border-radius:24px;background:linear-gradient(165deg,rgba(22,20,52,0.98),rgba(12,13,34,0.98));border:2px solid rgba(246,210,122,0.62);box-shadow:0 24px 64px rgba(0,0,0,0.72);color:#f6f8ff;overflow:hidden;"
        >
          <!-- Header -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px 12px;border-bottom:1px solid rgba(255,255,255,0.12);">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;">✨ UNIVERSAL ANIMATION HUB · 7 PARTICIPANT MODES</div>
              <div style="font-size:19px;font-weight:800;color:#fff;margin-top:2px;">Companion Animations</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button
                type="button"
                class="interactive"
                id="anim-hub-open-phone"
                style="min-height:40px;padding:7px 12px;border-radius:11px;border:1px solid rgba(186,150,255,0.65);background:rgba(126,72,216,0.34);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;"
              >📱 Invite Companions</button>
              <button
                type="button"
                class="interactive"
                id="anim-hub-close"
                style="min-width:42px;min-height:42px;border-radius:50%;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.10);color:#fff;font-size:15px;font-weight:700;cursor:pointer;"
              >✕</button>
            </div>
          </div>

          <!-- Nearby Availability Strip -->
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:9px 18px;background:rgba(255,255,255,0.04);border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="color:#c8d4f4;font-weight:700;">Nearby:</span>
              <span style="padding:3px 9px;border-radius:999px;background:rgba(46,184,114,0.22);border:1px solid rgba(132,245,180,0.55);color:#a6f7c8;font-weight:800;">✓ Sishna</span>
              <span style="padding:3px 9px;border-radius:999px;background:${av.aswin ? 'rgba(46,184,114,0.22)' : 'rgba(255,255,255,0.07)'};border:1px solid ${av.aswin ? 'rgba(132,245,180,0.55)' : 'rgba(255,255,255,0.18)'};color:${av.aswin ? '#a6f7c8' : '#b2bcd6'};font-weight:800;">${av.aswin ? '✓ Aswin' : '○ Aswin (Not Invited)'}</span>
              <span style="padding:3px 9px;border-radius:999px;background:${av.sahishna ? 'rgba(46,184,114,0.22)' : 'rgba(255,255,255,0.07)'};border:1px solid ${av.sahishna ? 'rgba(132,245,180,0.55)' : 'rgba(255,255,255,0.18)'};color:${av.sahishna ? '#a6f7c8' : '#b2bcd6'};font-weight:800;">${av.sahishna ? '✓ Sahishna' : '○ Sahishna (Not Invited)'}</span>
            </div>
            <span style="font-size:11px;color:#ffd8a0;">Auto Props spawn &amp; clean up automatically</span>
          </div>

          <!-- 7 Participant Mode Tabs -->
          <div style="display:flex;align-items:center;gap:7px;padding:12px 18px 10px;overflow-x:auto;border-bottom:1px solid rgba(255,255,255,0.08);flex-shrink:0;">
            ${tabsHtml}
          </div>

          <!-- Active Mode Title -->
          <div style="padding:10px 18px 4px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <span style="font-size:15px;font-weight:800;color:${modeMeta.accentColor};">${modeMeta.icon} ${esc(modeMeta.label)}</span>
              <span style="margin-left:8px;font-size:12px;color:#cbd6f5;">${esc(modeMeta.subtitle)}</span>
            </div>
            <span style="font-size:11px;color:#a8b4d8;">${anims.length} animations</span>
          </div>

          <!-- Scrollable Animation Cards Grid -->
          <div style="flex:1;overflow-y:auto;padding:10px 18px 18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;">
            ${cardsHtml}
          </div>
        </div>
      </div>
    `;

    root.querySelector('#anim-hub-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePanel();
    });
    root.querySelector('#companion-animations-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closePanel();
    });
    root.querySelector('#anim-hub-open-phone')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePanel();
      this.callbacks.onOpenCompanionPhone();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-anim-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = btn.dataset.animMode as ParticipantModeId | undefined;
        if (m) this.setMode(m);
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-play-anim]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.playAnim;
        if (id) {
          this.closePanel();
          this.callbacks.onPlayAnimation(id);
        }
      });
    });
  }
}
