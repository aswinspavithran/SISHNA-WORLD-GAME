/**
 * Landscape Orientation Enforcement & Fullscreen Gameplay Controller for SISHNA-WORLD.
 * - Detects portrait orientation and shows a full-screen "PLEASE ROTATE YOUR DEVICE" overlay
 *   until the player rotates to landscape, safely pausing active gameplay while in portrait.
 * - Provides a clear "START IN FULLSCREEN" CTA on the initial entry screen using the
 *   Fullscreen API and `screen.orientation.lock('landscape')` where supported, with an
 *   honest graceful fallback if the browser blocks or doesn't support fullscreen.
 * - Shows a compact "FULLSCREEN" re-entry button if the player exits fullscreen mid-game.
 */

const ROTATE_PHONE_SVG = `<svg width="92" height="92" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="26" y="14" width="32" height="54" rx="6" stroke="#f6d27a" stroke-width="3" fill="rgba(246,210,122,0.12)" stroke-dasharray="4 3"/>
  <circle cx="42" cy="60" r="2.2" fill="#f6d27a"/>
  <rect x="36" y="42" width="50" height="32" rx="6" stroke="#fff3d2" stroke-width="3.2" fill="rgba(42,30,78,0.86)"/>
  <circle cx="78" cy="58" r="2.4" fill="#ffe08a"/>
  <path d="M62 20c10 2 17 9 19 18" stroke="#ff96cb" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M75 33l6 6 5-7" stroke="#ff96cb" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const FULLSCREEN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="15 3 21 3 21 9"/>
  <polyline points="9 21 3 21 3 15"/>
  <line x1="21" y1="3" x2="14" y2="10"/>
  <line x1="3" y1="21" x2="10" y2="14"/>
</svg>`;

import { clearHudSlot, getHudSlot } from './hudLayoutManager';

export interface OrientationFullscreenState {
  isPortrait: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  fullscreenAttempted: boolean;
  fallbackNotice: string | null;
}

export class OrientationFullscreenController {
  private rotateRoot: HTMLDivElement | null = null;
  private fsPromptRoot: HTMLDivElement | null = null;

  private isPortrait = false;
  private isFullscreen = false;
  private fullscreenAttempted = false;
  private fallbackNotice: string | null = null;
  private currentScreen: 'login' | 'lobby' = 'login';
  private onPortraitChange: ((portrait: boolean) => void) | null = null;
  private onResizeCallback: (() => void) | null = null;

  constructor(opts?: {
    onPortraitChange?: (portrait: boolean) => void;
    onResize?: () => void;
  }) {
    this.onPortraitChange = opts?.onPortraitChange ?? null;
    this.onResizeCallback = opts?.onResize ?? null;

    this.checkOrientation();
    this.syncFullscreenState();

    window.addEventListener('resize', () => {
      this.checkOrientation();
      this.onResizeCallback?.();
    });
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => {
        this.checkOrientation();
        this.onResizeCallback?.();
      }, 120);
    });
    const onFsChange = () => {
      this.syncFullscreenState();
      this.onResizeCallback?.();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('mozfullscreenchange', onFsChange);
    document.addEventListener('MSFullscreenChange', onFsChange);
  }

  private isFullscreenSupported(): boolean {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      mozRequestFullScreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };
    return Boolean(
      docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.mozRequestFullScreen ||
        docEl.msRequestFullscreen
    );
  }

  private getFullscreenElement(): Element | null {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      mozFullScreenElement?: Element | null;
      msFullscreenElement?: Element | null;
    };
    return (
      doc.fullscreenElement ??
      doc.webkitFullscreenElement ??
      doc.mozFullScreenElement ??
      doc.msFullscreenElement ??
      null
    );
  }

  /** Re-checks actual browser fullscreen state (safe to call on Restore UI or world switch). */
  syncFromBrowser(): void {
    this.syncFullscreenState();
  }

  private ensureRoot(id: string, zIndex: number): HTMLDivElement {
    let el = document.getElementById(id) as HTMLDivElement | null;
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${zIndex};`;
      document.body.appendChild(el);
    }
    return el;
  }

  setScreen(screen: 'login' | 'lobby'): void {
    this.currentScreen = screen;
    this.render();
  }

  getState(): OrientationFullscreenState {
    return {
      isPortrait: this.isPortrait,
      isFullscreen: this.isFullscreen,
      fullscreenSupported: this.isFullscreenSupported(),
      fullscreenAttempted: this.fullscreenAttempted,
      fallbackNotice: this.fallbackNotice,
    };
  }

  isInPortrait(): boolean {
    return this.isPortrait;
  }

  private checkOrientation(): void {
    const nextPortrait = window.innerHeight > window.innerWidth + 16;
    const changed = nextPortrait !== this.isPortrait;
    this.isPortrait = nextPortrait;
    document.body.classList.toggle('portrait-blocked', nextPortrait);
    if (changed) {
      this.onPortraitChange?.(nextPortrait);
    }
    this.render();
  }

  private syncFullscreenState(): void {
    this.isFullscreen = this.getFullscreenElement() !== null;
    if (this.isFullscreen) {
      this.fallbackNotice = null;
    }
    this.render();
  }

  async requestFullscreenAndLandscape(): Promise<{ ok: boolean; reason?: string }> {
    this.fullscreenAttempted = true;
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      mozRequestFullScreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await Promise.resolve(docEl.webkitRequestFullscreen());
      } else if (docEl.mozRequestFullScreen) {
        await Promise.resolve(docEl.mozRequestFullScreen());
      } else if (docEl.msRequestFullscreen) {
        await Promise.resolve(docEl.msRequestFullscreen());
      } else {
        this.fallbackNotice =
          'Fullscreen mode is not supported by this browser. You can continue playing in full-viewport landscape mode.';
        this.render();
        return { ok: false, reason: this.fallbackNotice };
      }
    } catch {
      this.fallbackNotice =
        'Your browser blocked automatic fullscreen. You can continue playing in landscape mode or tap Fullscreen anytime.';
      this.render();
      return { ok: false, reason: this.fallbackNotice };
    }

    // Best-effort landscape orientation lock where supported (never fail if unsupported)
    try {
      const ori = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (ori && typeof ori.lock === 'function') {
        await ori.lock('landscape');
      }
    } catch {
      // Orientation lock is optional on desktop / iOS Safari
    }

    this.syncFullscreenState();
    if (!this.isFullscreen) {
      this.fallbackNotice =
        'Fullscreen was not granted by the browser. Continuing in landscape viewport.';
      this.render();
      return { ok: false, reason: this.fallbackNotice };
    }

    return { ok: true };
  }

  private render(): void {
    // 1. Portrait Orientation Lock Overlay
    if (!this.rotateRoot) {
      this.rotateRoot = this.ensureRoot('portrait-rotate-overlay-root', 2000);
    }
    if (this.isPortrait) {
      this.rotateRoot.innerHTML = `
        <div
          id="portrait-rotate-overlay"
          class="interactive"
          role="alertdialog"
          aria-modal="true"
          aria-label="Please Rotate Your Device"
          style="position:fixed;inset:0;pointer-events:auto;background:radial-gradient(circle at 50% 35%,rgba(40,26,76,0.98),rgba(12,10,28,0.99));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:28px;text-align:center;color:#fff7ea;"
        >
          <div style="animation:rotateHintPulse 2.2s ease-in-out infinite;">${ROTATE_PHONE_SVG}</div>
          <h2 style="margin:0;font-family:'SishnaDisplay',Georgia,serif;font-size:clamp(22px,6vw,32px);letter-spacing:0.08em;color:#ffe296;text-shadow:0 4px 18px rgba(0,0,0,0.6);">
            PLEASE ROTATE YOUR DEVICE
          </h2>
          <p style="margin:0;max-width:340px;font-size:15px;line-height:1.55;color:rgba(246,238,224,0.9);">
            Turn your device sideways to enjoy SISHNA-WORLD in landscape mode.
          </p>
          <div style="padding:8px 16px;border-radius:999px;border:1px solid rgba(246,210,122,0.45);background:rgba(255,255,255,0.07);font-size:12px;color:#ffdca0;letter-spacing:0.06em;">
            LANDSCAPE ORIENTATION REQUIRED
          </div>
        </div>
      `;
    } else {
      this.rotateRoot.innerHTML = '';
    }

    // 2. Initial Entry Screen "START IN FULLSCREEN" Banner (non-blocking, landscape only, hidden when already fullscreen)
    if (!this.fsPromptRoot) {
      this.fsPromptRoot = this.ensureRoot('fullscreen-entry-root', 45);
    }
    if (!this.isPortrait && this.currentScreen === 'login' && !this.isFullscreen && this.isFullscreenSupported()) {
      this.fsPromptRoot.innerHTML = `
        <div
          id="fullscreen-entry-bar"
          class="interactive"
          style="position:fixed;left:max(14px,env(safe-area-inset-left,14px));bottom:max(14px,env(safe-area-inset-bottom,14px));pointer-events:auto;display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:min(360px,62vw);"
        >
          ${
            this.fallbackNotice
              ? `<div style="padding:7px 12px;border-radius:12px;background:rgba(24,18,48,0.92);border:1px solid rgba(255,196,120,0.55);color:#ffe4ba;font-size:11.5px;line-height:1.35;">${this.fallbackNotice}</div>`
              : ''
          }
          <button
            type="button"
            id="btn-start-fullscreen"
            class="hud-util-btn interactive"
            title="Enter Fullscreen"
            aria-label="Enter Fullscreen"
          >
            ${FULLSCREEN_SVG}
            <span>START IN FULLSCREEN</span>
          </button>
        </div>
      `;
      this.fsPromptRoot.querySelector('#btn-start-fullscreen')?.addEventListener('click', (e) => {
        e.stopPropagation();
        void this.requestFullscreenAndLandscape();
      });
    } else {
      this.fsPromptRoot.innerHTML = '';
    }

    // 3. Top-Right Utility Fullscreen Button during Lobby & Playable Worlds
    //    Shown ONLY when NOT in actual browser fullscreen; hidden with zero empty space while fullscreen.
    if (!this.isPortrait && this.currentScreen === 'lobby' && !this.isFullscreen && this.isFullscreenSupported()) {
      const slot = getHudSlot('hud-slot-fullscreen');
      slot.innerHTML = `
        <button
          type="button"
          id="btn-return-fullscreen"
          class="hud-util-btn hud-util-btn--fs interactive"
          title="Enter Fullscreen"
          aria-label="Enter Fullscreen"
        >
          ${FULLSCREEN_SVG}
          <span class="hud-util-label">FULLSCREEN</span>
        </button>
      `;
      slot.querySelector('#btn-return-fullscreen')?.addEventListener('click', (e) => {
        e.stopPropagation();
        void this.requestFullscreenAndLandscape();
      });
    } else {
      clearHudSlot('hud-slot-fullscreen');
    }
  }
}
