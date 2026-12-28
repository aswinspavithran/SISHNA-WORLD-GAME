/**
 * On-screen Drive Controls for SISHNA-WORLD.
 *
 * Shows a compact glassy D-pad on the lower-left of the screen (just right of
 * the permanent left HUD rail) whenever Sishna is actively driving or riding
 * anything:
 *   - worldVehicleSystem vehicles (bicycles, motorcycles, cars, scooters,
 *     snowmobiles, horse carts, submarines, spacecraft, maglev trains, ...)
 *   - Island Arrival Harbour horse riding
 *   - Sishna's Mansion luxury car
 *   - Neon City race car & pedal boats
 *
 * The buttons synthesize REAL keyboard events on `window` (keydown on press,
 * keyup on release), so every existing control scheme responds identically —
 * whether a scene reads `e.key` (worldVehicleSystem, mansion) or `e.code`
 * (neon, harbour, ice, underwater, realms). W/A/S/D are hold-to-drive,
 * Space & Shift cover rise/dive for flying, swimming and underwater mounts,
 * and E exits/dismounts exactly like the physical key.
 */

const MOMENTARY_RELEASE_MS = 90;

const VEHICLE_EMOJI_RULES: Array<[RegExp, string]> = [
  [/horse|pony|mare|steed/i, '🐎'],
  [/train|maglev|tram/i, '🚆'],
  [/spacecraft|rocket|shuttle|space pod|interplanetary|rover|space taxi|alien hover/i, '🚀'],
  [/yacht|boat|ship|jetski|jetski|speedboat|scooter.*sub|sub.*scooter|turtle|dolphin/i, '🌊'],
  [/submarine|underwater|dive/i, '🤿'],
  [/bicycle|tandem/i, '🚲'],
  [/moto/i, '🏍️'],
  [/scooter/i, '🛴'],
  [/snowmobile|sled|ski/i, '🛷'],
  [/buggy|golf|cart/i, '🚙'],
  [/suv|sedan|hatchback|van|car|taxi/i, '🚗'],
  [/hoverboard/i, '🛹'],
];

function emojiForVehicle(label: string): string {
  for (const [pattern, emoji] of VEHICLE_EMOJI_RULES) {
    if (pattern.test(label)) return emoji;
  }
  return '🚗';
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

const KEY_BINDINGS: Array<{ key: string; code: string }> = [
  { key: 'w', code: 'KeyW' },
  { key: 'a', code: 'KeyA' },
  { key: 's', code: 'KeyS' },
  { key: 'd', code: 'KeyD' },
  { key: ' ', code: 'Space' },
  { key: 'shift', code: 'ShiftLeft' },
  { key: 'e', code: 'KeyE' },
];

export class DriveControlsController {
  private rootEl: HTMLDivElement | null = null;
  private visible = false;
  private lastLabel = '';
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly probe: () => string | null) {}

  /** Starts the lightweight polling loop that shows/hides the pad. */
  start(): void {
    if (this.pollTimer !== null) return;
    this.pollTimer = setInterval(() => this.sync(), 400);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.sync();
  }

  dispose(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.releaseAllKeys();
    this.visible = false;
    this.lastLabel = '';
    if (this.rootEl) this.rootEl.innerHTML = '';
  }

  private onVisibilityChange = (): void => {
    // Never leave a drive key stuck down when the tab is hidden.
    if (document.hidden) this.releaseAllKeys();
  };

  private sync(): void {
    const label = this.probe();
    const shouldShow = Boolean(label) && !document.body.classList.contains('immersive-hud-hidden');
    const nextLabel = label ?? '';
    if (shouldShow === this.visible && nextLabel === this.lastLabel) return;
    if (this.visible && (!shouldShow || nextLabel !== this.lastLabel)) {
      // Vehicle changed or exited: release anything still held down.
      this.releaseAllKeys();
    }
    this.visible = shouldShow;
    this.lastLabel = nextLabel;
    this.render();
  }

  private ensureRoot(): HTMLDivElement {
    if (this.rootEl && document.body.contains(this.rootEl)) {
      return this.rootEl;
    }
    const el = document.createElement('div');
    el.id = 'drive-controls-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:56;';
    document.body.appendChild(el);
    this.rootEl = el;
    return el;
  }

  private render(): void {
    const root = this.ensureRoot();
    if (!this.visible || !this.lastLabel) {
      root.innerHTML = '';
      return;
    }

    const emoji = emojiForVehicle(this.lastLabel);
    const label = escapeHtml(this.lastLabel);

    root.innerHTML = `
      <div class="drive-pad" role="group" aria-label="Vehicle drive controls">
        <div class="drive-pad__title">${emoji} ${label}</div>
        <div class="drive-pad__cross">
          <button type="button" class="drive-btn drive-btn--up interactive" data-key="w" data-code="KeyW" title="Accelerate — hold (W)" aria-label="Accelerate">▲</button>
          <button type="button" class="drive-btn drive-btn--left interactive" data-key="a" data-code="KeyA" title="Steer left — hold (A)" aria-label="Steer left">◀</button>
          <button type="button" class="drive-btn drive-btn--down interactive" data-key="s" data-code="KeyS" title="Brake / Reverse — hold (S)" aria-label="Brake or reverse">▼</button>
          <button type="button" class="drive-btn drive-btn--right interactive" data-key="d" data-code="KeyD" title="Steer right — hold (D)" aria-label="Steer right">▶</button>
        </div>
        <div class="drive-pad__row">
          <button type="button" class="drive-btn drive-btn--mini interactive" data-key=" " data-code="Space" title="Rise / Jump — hold (Space)" aria-label="Rise or jump">⬆</button>
          <button type="button" class="drive-btn drive-btn--mini interactive" data-key="shift" data-code="ShiftLeft" title="Dive / Descend — hold (Shift)" aria-label="Dive or descend">⬇</button>
          <button type="button" class="drive-btn drive-btn--exit interactive" data-key="e" data-code="KeyE" title="Exit vehicle (E)" aria-label="Exit vehicle">🚪 Exit (E)</button>
        </div>
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('.drive-btn').forEach((btn) => this.wireButton(btn));
  }

  private wireButton(btn: HTMLButtonElement): void {
    const key = btn.dataset.key ?? '';
    const code = btn.dataset.code ?? '';
    const isMomentary = key === 'e';
    let releaseTimer: ReturnType<typeof setTimeout> | null = null;

    const press = (event: PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();
      try {
        btn.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture is best-effort */
      }
      btn.classList.add('drive-btn--pressed');
      this.dispatchKey('keydown', key, code);
      if (isMomentary) {
        if (releaseTimer !== null) clearTimeout(releaseTimer);
        releaseTimer = setTimeout(() => {
          releaseTimer = null;
          this.dispatchKey('keyup', key, code);
          btn.classList.remove('drive-btn--pressed');
        }, MOMENTARY_RELEASE_MS);
      }
    };

    const release = (event?: PointerEvent) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (releaseTimer !== null) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
      }
      btn.classList.remove('drive-btn--pressed');
      this.dispatchKey('keyup', key, code);
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', () => release());
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private dispatchKey(type: 'keydown' | 'keyup', key: string, code: string): void {
    window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
  }

  private releaseAllKeys(): void {
    for (const binding of KEY_BINDINGS) {
      this.dispatchKey('keyup', binding.key, binding.code);
    }
  }
}
