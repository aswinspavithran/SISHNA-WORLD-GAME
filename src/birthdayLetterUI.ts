/**
 * Birthday Introduction Letter System for SISHNA-WORLD.
 * - Armed only after successful login into the Lobby when the letter has not yet been shown.
 * - Opens automatically on Sishna's very first tap/click in the Lobby, consuming that tap so
 *   she doesn't accidentally move or trigger another lobby action.
 * - Renders an elegant warm-parchment birthday letter overlay over the live 3D lobby/world.
 * - Persists the first-display state in SavedGameState so it does not auto-reopen on every visit.
 * - Provides a persistent right-side `BIRTHDAY LETTER` button in the Lobby and across all worlds
 *   (included in Hide UI / Restore UI without closing an actively open letter).
 */

import { clearHudSlot, getHudSlot } from './hudLayoutManager';

const ENVELOPE_SVG = `<svg width="20" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="2" y="2" width="20" height="16" rx="3" fill="rgba(255,220,150,0.18)"/>
  <path d="M2.5 4l9.5 7.2L21.5 4"/>
  <path d="M12 13.5c.8-1 2.2-.8 2.2.3 0 1-1.3 1.7-2.2 2.4-.9-.7-2.2-1.4-2.2-2.4 0-1.1 1.4-1.3 2.2-.3z" fill="#ff7ca8" stroke="none"/>
</svg>`;

export interface BirthdayLetterCallbacks {
  isAlreadyShown(): boolean;
  markShown(): void;
  isLobbyInteractive(): boolean;
  onLetterOpenChange?(open: boolean): void;
}

export class BirthdayLetterController {
  private btnRoot: HTMLDivElement | null = null;
  private modalRoot: HTMLDivElement | null = null;

  private loggedIn = false;
  private armedFirstTap = false;
  private letterOpen = false;
  private openedAsFirstIntro = false;
  private inPlayableWorld = false;
  private lastBtnHash = '';
  private callbacks: BirthdayLetterCallbacks;

  private boundCaptureTap: (e: Event) => void;

  constructor(callbacks: BirthdayLetterCallbacks) {
    this.callbacks = callbacks;
    this.boundCaptureTap = (e: Event) => this.handleFirstLobbyTap(e);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.letterOpen) {
        this.closeLetter();
      }
    });
  }

  private ensureBtnRoot(): HTMLDivElement {
    if (this.btnRoot && document.body.contains(this.btnRoot)) return this.btnRoot;
    const el = document.createElement('div');
    el.id = 'birthday-letter-btn-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:54;';
    document.body.appendChild(el);
    this.btnRoot = el;
    return el;
  }

  private ensureModalRoot(): HTMLDivElement {
    if (this.modalRoot && document.body.contains(this.modalRoot)) return this.modalRoot;
    const el = document.createElement('div');
    el.id = 'birthday-letter-modal-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:118;';
    document.body.appendChild(el);
    this.modalRoot = el;
    return el;
  }

  isOpen(): boolean {
    return this.letterOpen;
  }

  isArmed(): boolean {
    return this.armedFirstTap;
  }

  onLoginSuccess(): void {
    this.loggedIn = true;
    this.inPlayableWorld = false;
    if (!this.callbacks.isAlreadyShown()) {
      this.armFirstTap();
    } else {
      this.disarmFirstTap();
    }
    this.renderButton();
  }

  onLogout(): void {
    this.loggedIn = false;
    this.inPlayableWorld = false;
    this.disarmFirstTap();
    if (this.letterOpen) {
      this.closeLetter();
    }
    this.renderButton();
  }

  setContext(opts: { loggedIn: boolean; inPlayableWorld: boolean; hideShortcut?: boolean }): void {
    this.loggedIn = opts.loggedIn;
    this.inPlayableWorld = opts.inPlayableWorld;
    this.renderButton(opts.hideShortcut);
  }

  /** Developer-only helper to re-arm first-tap letter testing */
  resetFirstDisplayForDev(): void {
    if (this.loggedIn && !this.inPlayableWorld) {
      this.armFirstTap();
    }
    this.renderButton();
  }

  private armFirstTap(): void {
    if (this.armedFirstTap) return;
    this.armedFirstTap = true;
    window.addEventListener('pointerdown', this.boundCaptureTap, true);
    window.addEventListener('click', this.boundCaptureTap, true);
  }

  private disarmFirstTap(): void {
    if (!this.armedFirstTap) return;
    this.armedFirstTap = false;
    window.removeEventListener('pointerdown', this.boundCaptureTap, true);
    window.removeEventListener('click', this.boundCaptureTap, true);
  }

  private handleFirstLobbyTap(e: Event): void {
    if (!this.armedFirstTap || !this.loggedIn || this.letterOpen) return;
    // Do not intercept while portrait overlay or loading overlay is active
    if (document.body.classList.contains('portrait-blocked')) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('#portrait-rotate-overlay') || target?.closest('#loading-overlay')) return;
    if (!this.callbacks.isLobbyInteractive()) return;

    // Consume the very first tap/click in the lobby so Sishna doesn't move or click a button
    e.preventDefault();
    e.stopImmediatePropagation();
    this.disarmFirstTap();
    this.openLetter(true);
  }

  openLetter(isFirstIntro = false): void {
    if (!this.loggedIn) return;
    this.disarmFirstTap();
    this.letterOpen = true;
    this.openedAsFirstIntro = isFirstIntro;
    if (!this.callbacks.isAlreadyShown()) {
      this.callbacks.markShown();
    }
    this.callbacks.onLetterOpenChange?.(true);
    this.renderModal();
    this.renderButton();
  }

  closeLetter(): void {
    if (!this.letterOpen) return;
    this.letterOpen = false;
    if (this.modalRoot) {
      this.modalRoot.innerHTML = '';
    }
    this.callbacks.onLetterOpenChange?.(false);
    this.renderButton();
  }

  private renderButton(hideShortcut = false): void {
    const slot = getHudSlot('hud-slot-birthday-letter');
    const show = this.loggedIn && !this.letterOpen && !hideShortcut;
    const hash = `${show}`;
    if (hash === this.lastBtnHash) return;
    this.lastBtnHash = hash;

    if (!show) {
      clearHudSlot('hud-slot-birthday-letter');
      return;
    }

    // Persistent right-side BIRTHDAY LETTER button aligned inside #hud-right-rail
    slot.innerHTML = `
      <button
        type="button"
        id="btn-birthday-letter-hud"
        class="hud-rail-btn hud-rail-btn--right hud-rail-btn--accent interactive"
        aria-label="Open Birthday Letter"
        title="Read Birthday Introduction Letter"
      >
        <span class="hud-rail-icon" aria-hidden="true">${ENVELOPE_SVG}</span>
        <span class="hud-rail-copy">
          <span class="hud-rail-label">BIRTHDAY LETTER</span>
          <span class="hud-rail-sub">Special Note</span>
        </span>
      </button>
    `;

    slot.querySelector('#btn-birthday-letter-hud')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openLetter(false);
    });
  }

  private renderModal(): void {
    const root = this.ensureModalRoot();
    if (!this.letterOpen) {
      root.innerHTML = '';
      return;
    }

    const ctaLabel = this.openedAsFirstIntro ? '✨ ENTER MY WORLD' : 'CLOSE LETTER';

    root.innerHTML = `
      <div
        id="birthday-letter-backdrop"
        class="interactive"
        role="dialog"
        aria-modal="true"
        aria-label="Birthday Letter to Sishna"
        style="position:fixed;inset:0;pointer-events:auto;background:radial-gradient(circle at 50% 42%,rgba(46,22,58,0.78),rgba(10,8,22,0.86));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:max(14px,env(safe-area-inset-top,14px)) max(14px,env(safe-area-inset-right,14px)) max(14px,env(safe-area-inset-bottom,14px)) max(14px,env(safe-area-inset-left,14px));animation:bdayLetterFadeIn 0.38s ease;"
      >
        <div
          id="birthday-letter-card"
          class="interactive"
          style="position:relative;width:min(650px,94vw);max-height:88dvh;display:flex;flex-direction:column;border-radius:26px;background:linear-gradient(168deg,#fffaf0 0%,#fdf2dc 52%,#f8e6c8 100%);border:2.5px solid #d9a74a;box-shadow:0 28px 80px rgba(0,0,0,0.72),0 0 42px rgba(246,196,104,0.34),inset 0 0 0 6px rgba(217,167,74,0.14);color:#3a241c;overflow:hidden;animation:bdayLetterRise 0.45s cubic-bezier(0.22,1,0.36,1);"
        >
          <!-- Decorative Sparkles & Warm Top Ribbon -->
          <div style="position:relative;padding:18px 24px 12px;border-bottom:1px solid rgba(196,144,58,0.32);background:linear-gradient(180deg,rgba(255,228,176,0.45),rgba(255,248,234,0));display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:22px;">🎂</span>
              <div>
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.16em;color:#a86824;">A BIRTHDAY SURPRISE LETTER</div>
                <div style="font-family:'SishnaDisplay',Georgia,serif;font-size:18px;font-weight:700;color:#6c243c;">For Sishna</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:16px;animation:bdaySparkleFloat 2.4s ease-in-out infinite;">✨</span>
              <button
                type="button"
                id="btn-birthday-letter-x"
                class="interactive"
                aria-label="Close Letter"
                style="width:36px;height:36px;border-radius:50%;border:1px solid rgba(154,102,42,0.36);background:rgba(255,255,255,0.72);color:#5c2e22;font-size:16px;font-weight:700;cursor:pointer;"
              >✕</button>
            </div>
          </div>

          <!-- Scrollable Letter Body -->
          <div style="flex:1;overflow-y:auto;padding:20px 28px 16px;font-family:'SishnaSans',Georgia,serif;font-size:clamp(13.5px,1.75vw,15.5px);line-height:1.68;color:#3f261e;">
            <p style="margin:0 0 8px;font-family:'SishnaDisplay',Georgia,serif;font-size:clamp(19px,2.4vw,24px);font-weight:700;color:#7a1f3e;">To Sishna,</p>
            <p style="margin:0 0 14px;font-family:'SishnaDisplay',Georgia,serif;font-size:clamp(20px,2.6vw,26px);font-weight:700;color:#b82858;">Happy Birthday! ❤️</p>

            <p style="margin:0 0 11px;">I created this special little world as a birthday surprise for you.</p>
            <p style="margin:0 0 11px;">This isn't just a game. It's a world filled with places to explore, memories to discover, activities to enjoy and little surprises waiting around every corner.</p>
            <p style="margin:0 0 11px;">You can visit different worlds, explore beautiful places, choose your own outfits, travel with your companions, play games, celebrate special moments and make your own adventures.</p>
            <p style="margin:0 0 11px;">You are the one in control here. Explore at your own pace, decide where to go, choose who joins you and enjoy every little moment.</p>
            <p style="margin:0 0 11px;">There are familiar places, imaginary worlds, fun activities and many surprises waiting for you. Some places may bring back memories, while others are completely new adventures created just for this experience.</p>
            <p style="margin:0 0 11px;">I hope this world makes you smile, gives you moments of happiness and becomes a special part of your birthday.</p>
            <p style="margin:0 0 14px;">Explore freely, have fun and make this world your own.</p>

            <p style="margin:0 0 8px;font-weight:800;color:#6c1f3c;">This entire world was created especially for you.</p>
            <p style="margin:0 0 16px;font-family:'SishnaDisplay',Georgia,serif;font-size:clamp(17px,2.2vw,21px);font-weight:700;color:#b82858;">Happy Birthday, Sishna!</p>

            <div style="margin-top:10px;padding-top:12px;border-top:1px dashed rgba(186,132,52,0.42);text-align:right;">
              <div style="font-style:italic;color:#6b4432;font-size:14px;">The world created for you, with love,</div>
              <div style="font-family:'SishnaDisplay',Georgia,serif;font-size:20px;font-weight:700;color:#7a1f3e;margin-top:2px;">Aswin ❤️</div>
            </div>
          </div>

          <!-- Footer CTA -->
          <div style="padding:14px 24px 18px;border-top:1px solid rgba(196,144,58,0.28);background:linear-gradient(0deg,rgba(246,216,162,0.34),rgba(255,248,234,0));display:flex;justify-content:center;">
            <button
              type="button"
              id="btn-birthday-letter-enter"
              class="interactive"
              style="min-height:46px;padding:11px 30px;border-radius:999px;border:1.5px solid #ffe4a8;background:linear-gradient(135deg,#c93672 0%,#e07446 54%,#d8a238 100%);color:#ffffff;font-family:'SishnaSans',sans-serif;font-size:14px;font-weight:800;letter-spacing:0.1em;cursor:pointer;box-shadow:0 10px 26px rgba(164,48,96,0.42);"
            >${ctaLabel}</button>
          </div>
        </div>
      </div>
    `;

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.closeLetter();
    };
    root.querySelector('#btn-birthday-letter-x')?.addEventListener('click', closeFn);
    root.querySelector('#btn-birthday-letter-enter')?.addEventListener('click', closeFn);
  }
}
