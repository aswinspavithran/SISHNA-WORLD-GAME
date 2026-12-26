export interface InteractionOption {
  id: string;
  label: string;
  icon?: string;
  primary?: boolean;
  danger?: boolean;
  onConfirm: () => void;
}

export interface InteractionTarget {
  id: string;
  title: string;
  subtitle?: string;
  categoryIcon?: string;
  options: InteractionOption[];
  onCancel?: () => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Universal Two-Step Interaction System for SISHNA-WORLD.
 *
 * Step 1: Selecting any interactable object, furniture, door, vehicle, pool, or NPC
 *         calls `open(target)` and renders a clean contextual interaction card.
 *         NO action executes on selection.
 * Step 2: Only when the player clicks an action button does `option.onConfirm()` run.
 *         Clicking Cancel, pressing Escape, or tapping outside cancels safely.
 */
class UniversalInteractionController {
  private container: HTMLDivElement | null = null;
  private activeTarget: InteractionTarget | null = null;
  private listeners: Array<(target: InteractionTarget | null) => void> = [];

  private ensureContainer(): HTMLDivElement {
    if (this.container && document.body.contains(this.container)) {
      return this.container;
    }
    const el = document.createElement('div');
    el.id = 'universal-interaction-root';
    el.style.cssText = [
      'position:fixed',
      'inset:0',
      'pointer-events:none',
      'z-index:55',
      'display:flex',
      'align-items:flex-end',
      'justify-content:center',
      'padding:16px 16px max(22px, env(safe-area-inset-bottom, 22px))',
    ].join(';');
    document.body.appendChild(el);
    this.container = el;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeTarget) {
        this.cancel();
      }
    });

    return el;
  }

  getActiveTarget(): InteractionTarget | null {
    return this.activeTarget;
  }

  isOpen(): boolean {
    return this.activeTarget !== null;
  }

  subscribe(fn: (target: InteractionTarget | null) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      fn(this.activeTarget);
    }
  }

  open(target: InteractionTarget): void {
    if (!target.options || target.options.length === 0) return;
    this.activeTarget = target;
    this.render();
    this.emit();
  }

  confirmOption(optionId: string): boolean {
    if (!this.activeTarget) return false;
    const opt = this.activeTarget.options.find((o) => o.id === optionId);
    if (!opt) return false;
    const cb = opt.onConfirm;
    this.activeTarget = null;
    this.render();
    this.emit();
    cb();
    return true;
  }

  confirmPrimary(): boolean {
    if (!this.activeTarget || this.activeTarget.options.length === 0) return false;
    const primary = this.activeTarget.options.find((o) => o.primary) ?? this.activeTarget.options[0];
    return this.confirmOption(primary.id);
  }

  cancel(): void {
    if (!this.activeTarget) return;
    const onCancel = this.activeTarget.onCancel;
    this.activeTarget = null;
    this.render();
    this.emit();
    onCancel?.();
  }

  clear(): void {
    if (!this.activeTarget) return;
    this.activeTarget = null;
    this.render();
    this.emit();
  }

  private render(): void {
    const root = this.ensureContainer();
    const target = this.activeTarget;
    if (!target) {
      root.innerHTML = '';
      return;
    }

    const icon = target.categoryIcon ?? '✨';
    const buttonsHtml = target.options
      .map((opt, idx) => {
        const isPrimary = opt.primary ?? idx === 0;
        const bg = opt.danger
          ? 'linear-gradient(135deg,rgba(186,48,68,0.92),rgba(136,28,48,0.92))'
          : isPrimary
            ? 'linear-gradient(135deg,rgba(164,86,232,0.95),rgba(232,126,64,0.94))'
            : 'rgba(255,255,255,0.10)';
        const border = opt.danger
          ? 'rgba(255,155,165,0.68)'
          : isPrimary
            ? '#ffe7a8'
            : 'rgba(246,210,122,0.42)';
        return `
          <button
            type="button"
            class="interactive ui-two-step-action"
            data-action-id="${escapeHtml(opt.id)}"
            style="min-height:44px;padding:9px 16px;border-radius:12px;border:1px solid ${border};background:${bg};color:#ffffff;font-size:13.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:${isPrimary ? '0 6px 18px rgba(164,86,232,0.35)' : 'none'};white-space:nowrap;flex:1 1 auto;"
          >
            ${opt.icon ? `<span>${opt.icon}</span>` : ''}
            <span>${escapeHtml(opt.label)}</span>
          </button>`;
      })
      .join('');

    root.innerHTML = `
      <div
        id="universal-interaction-card"
        class="interactive"
        data-target-id="${escapeHtml(target.id)}"
        style="pointer-events:auto;width:min(440px,92vw);border-radius:20px;background:linear-gradient(165deg,rgba(18,20,44,0.95),rgba(10,12,28,0.96));backdrop-filter:blur(14px);border:1.5px solid rgba(246,210,122,0.68);box-shadow:0 18px 46px rgba(0,0,0,0.65);color:#f5f7ff;padding:14px 16px;animation:fadeIn 0.14s ease-out;"
      >
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:12px;background:rgba(246,210,122,0.16);border:1px solid rgba(246,210,122,0.45);font-size:18px;flex-shrink:0;">${icon}</span>
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;text-transform:uppercase;">CONFIRM ACTION</div>
              <div id="universal-interaction-title" style="font-size:15.5px;font-weight:800;color:#ffffff;line-height:1.25;overflow-wrap:break-word;">${escapeHtml(target.title)}</div>
              ${
                target.subtitle
                  ? `<div style="font-size:12px;color:#c7d2f2;margin-top:2px;line-height:1.3;">${escapeHtml(target.subtitle)}</div>`
                  : ''
              }
            </div>
          </div>
          <button
            type="button"
            class="interactive"
            id="universal-interaction-cancel"
            aria-label="Cancel interaction"
            style="min-width:38px;min-height:38px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;flex-shrink:0;"
          >✕</button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          ${buttonsHtml}
          <button
            type="button"
            class="interactive"
            id="universal-interaction-cancel-btn"
            style="min-height:44px;padding:9px 14px;border-radius:12px;border:1px solid rgba(255,255,255,0.20);background:rgba(255,255,255,0.08);color:#d8e0fa;font-size:13px;font-weight:700;cursor:pointer;"
          >Cancel</button>
        </div>
      </div>
    `;

    root.querySelector('#universal-interaction-cancel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
    });
    root.querySelector('#universal-interaction-cancel-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
    });
    root.querySelectorAll<HTMLButtonElement>('.ui-two-step-action').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const actionId = btn.dataset.actionId;
        if (actionId) this.confirmOption(actionId);
      });
    });
  }
}

export const universalInteraction = new UniversalInteractionController();
