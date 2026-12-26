/**
 * Immersive Hide UI / Restore UI Controller for SISHNA-WORLD.
 * - Shows a clear "HIDE CONTROLS" eye-off button during active 3D gameplay.
 * - When hidden, hides ALL ordinary gameplay HUD (minimap, navigation arrow,
 *   Auto Mode, Personal Vehicle, Companion Phone, interaction prompts, world HUD,
 *   and NPC labels) leaving ONLY ONE small unobtrusive "RESTORE UI" button.
 * - Never resets Sishna's position, camera, destination, companion state, or activity.
 */

const EYE_OPEN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

export class ImmersiveHudController {
  private rootEl: HTMLDivElement | null = null;
  private hidden = false;
  private playableActive = false;
  private onToggleCallback: ((hidden: boolean) => void) | null = null;

  constructor(onToggle?: (hidden: boolean) => void) {
    this.onToggleCallback = onToggle ?? null;
  }

  private ensureRoot(): HTMLDivElement {
    if (this.rootEl && document.body.contains(this.rootEl)) {
      return this.rootEl;
    }
    const el = document.createElement('div');
    el.id = 'immersive-hud-toggle-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:125;';
    document.body.appendChild(el);
    this.rootEl = el;
    return el;
  }

  isHidden(): boolean {
    return this.hidden;
  }

  setPlayableActive(active: boolean): void {
    if (this.playableActive === active) return;
    this.playableActive = active;
    if (!active && this.hidden) {
      this.setHidden(false);
    } else {
      this.render();
    }
  }

  setHidden(hidden: boolean): void {
    if (this.hidden === hidden) return;
    this.hidden = hidden;
    document.body.classList.toggle('immersive-hud-hidden', hidden);
    this.onToggleCallback?.(hidden);
    this.render();
  }

  toggle(): boolean {
    this.setHidden(!this.hidden);
    return this.hidden;
  }

  private render(): void {
    const root = this.ensureRoot();
    if (!this.playableActive) {
      root.innerHTML = '';
      return;
    }

    if (this.hidden) {
      // ONLY ONE unobtrusive RESTORE UI button visible in the top-right corner
      root.innerHTML = `
        <button
          type="button"
          id="btn-restore-immersive-ui"
          class="hud-util-btn hud-util-btn--restore interactive"
          title="Restore UI"
          aria-label="Restore UI Controls"
        >
          ${EYE_OPEN_SVG}
          <span>RESTORE UI</span>
        </button>
      `;
      root.querySelector('#btn-restore-immersive-ui')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setHidden(false);
      });
    } else {
      // Clear HIDE CONTROLS button positioned neatly along the bottom-right edge
      root.innerHTML = `
        <button
          type="button"
          id="btn-hide-immersive-ui"
          class="hud-util-btn hud-util-btn--hide interactive"
          title="Hide UI Controls"
          aria-label="Hide Gameplay Controls"
        >
          ${EYE_OFF_SVG}
          <span class="hud-util-label">HIDE UI</span>
        </button>
      `;
      root.querySelector('#btn-hide-immersive-ui')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setHidden(true);
      });
    }
  }
}
